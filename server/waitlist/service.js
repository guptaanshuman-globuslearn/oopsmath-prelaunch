// Waitlist business rules. Talks to the repository (db) and the mailer; knows nothing about HTTP.
import { canonicalEmail, checkEmail, cleanRef, cleanSource, normalizeEmail, ROLES, GRAD_YEAR_MIN, GRAD_YEAR_MAX } from "./validate.js";
import { hashIp, newReferralCode, newToken, sha256 } from "./tokens.js";
import { tiersFor } from "./tiers.js";
import { welcomeEmail } from "../mail/templates/welcome.js";
import { maskEmail } from "../log.js";

export function createWaitlistService({ db, mailer, config, logger }) {
  const links = {
    referral: code => `${config.siteUrl}/?ref=${encodeURIComponent(code)}`,
    confirm: token => `${config.siteUrl}/api/waitlist/confirm?token=${encodeURIComponent(token)}`,
    unsubscribe: token => `${config.siteUrl}/api/waitlist/unsubscribe?token=${encodeURIComponent(token)}`,
  };

  async function uniqueCode() {
    for (let i = 0; i < 10; i++) {
      const code = newReferralCode();
      if (!(await db.referralCodeExists(code))) return code;
    }
    throw new Error("Could not generate a unique referral code");
  }

  async function sendConfirmEmail(signup, confirmToken, { position, resend = false }) {
    const unsubscribeUrl = links.unsubscribe(signup.unsubscribeToken);
    const mail = welcomeEmail({
      brandName: config.brandName,
      position,
      confirmUrl: links.confirm(confirmToken),
      referralUrl: links.referral(signup.referralCode),
      unsubscribeUrl,
      resend,
    });
    try {
      await mailer.send({
        to: signup.email,
        ...mail,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
    } catch (err) {
      // Never fail a signup because email is down.
      logger?.error(`mail send failed to=${maskEmail(signup.email)}: ${err?.message || err}`);
    }
  }

  const position = s => db.getPosition(s.id, config.referralBoost);

  return {
    links,

    /**
     * @returns {Promise<{ status: number, body: object }>}
     */
    async signup({ email: rawEmail, ref, source, website, ip }) {
      // Honeypot: look successful, store nothing.
      if (typeof website === "string" && website.trim() !== "") {
        logger?.info("waitlist honeypot hit");
        return {
          status: 201,
          body: {
            position: 300 + Math.floor(Math.random() * 400),
            referralCode: newReferralCode(),
            manageToken: newToken(),
            referrals: 0,
            confirmed: false,
            tiers: tiersFor(0),
          },
        };
      }

      const email = normalizeEmail(rawEmail);
      const problem = checkEmail(email);
      if (problem) return { status: 400, body: { error: problem } };

      const existing = await db.findByEmail(email);
      if (existing) return this.duplicate(existing);

      const emailCanonical = canonicalEmail(email);
      const ipHash = hashIp(ip, config.ipHashSalt);

      let referredBy = null;
      const code = cleanRef(ref);
      if (code) {
        const referrer = await db.findByReferralCode(code);
        // Unknown codes are ignored; aliases of the referrer's own address are self-referral.
        if (referrer && referrer.emailCanonical !== emailCanonical) referredBy = referrer.id;
      }

      const manageToken = newToken();
      const confirmToken = newToken();
      let signup;
      for (let attempt = 0; ; attempt++) {
        try {
          signup = await db.createSignup({
            email,
            emailCanonical,
            referralCode: await uniqueCode(),
            manageTokenHash: sha256(manageToken),
            confirmTokenHash: sha256(confirmToken),
            unsubscribeToken: newToken(),
            referredBy,
            ipHash,
            source: cleanSource(source),
            confirmSentAt: new Date().toISOString(),
          });
          break;
        } catch (err) {
          if (err.code === "DUPLICATE_EMAIL") {
            const dupe = await db.findByEmail(email);
            if (dupe) return this.duplicate(dupe);
          }
          if (err.code === "DUPLICATE_CODE" && attempt < 3) continue;
          throw err;
        }
      }

      const pos = await position(signup);
      logger?.info(`waitlist signup id=${signup.id} email=${maskEmail(email)} referred=${referredBy != null}`);
      await sendConfirmEmail(signup, confirmToken, { position: pos });

      return {
        status: 201,
        body: {
          position: pos,
          referralCode: signup.referralCode,
          manageToken,
          referrals: 0,
          confirmed: false,
          tiers: tiersFor(0),
        },
      };
    },

    /** 409 for an existing email. Re-sends the confirm link if unconfirmed and the cooldown has passed. */
    async duplicate(existing) {
      const pos = await position(existing);
      if (!existing.confirmedAt && !existing.unsubscribedAt) {
        const last = existing.confirmSentAt ? Date.parse(existing.confirmSentAt) : 0;
        if (Date.now() - last >= config.confirmResendCooldownMs) {
          const confirmToken = newToken();
          await db.rotateConfirmToken(existing.id, sha256(confirmToken));
          await sendConfirmEmail(existing, confirmToken, { position: pos, resend: true });
        }
      }
      return { status: 409, body: { position: pos, referralCode: existing.referralCode } };
    },

    async updateProfile({ manageToken, role, gradYear }) {
      if (typeof manageToken !== "string" || manageToken.length < 16 || manageToken.length > 128) {
        return { status: 400, body: { error: "invalid_token" } };
      }
      if (role !== undefined && role !== null && !ROLES.has(role)) {
        return { status: 400, body: { error: "invalid_role" } };
      }
      if (gradYear !== undefined && gradYear !== null &&
          !(Number.isInteger(gradYear) && gradYear >= GRAD_YEAR_MIN && gradYear <= GRAD_YEAR_MAX)) {
        return { status: 400, body: { error: "invalid_grad_year" } };
      }
      const signup = await db.findByManageTokenHash(sha256(manageToken));
      if (!signup) return { status: 404, body: { error: "not_found" } };
      await db.updateProfile(signup.id, { role: role ?? null, gradYear: gradYear ?? null });
      return { status: 200, body: { ok: true } };
    },

    /** @returns {Promise<boolean>} true if the token matched a signup */
    async confirm(token) {
      if (typeof token !== "string" || token.length < 16 || token.length > 128) return false;
      const res = await db.confirmSignup(sha256(token), { maxReferralsPerIp: config.maxReferralsPerIp });
      if (!res) return false;
      if (res.newlyConfirmed) {
        logger?.info(`waitlist confirmed id=${res.signup.id} credited=${res.credited}`);
      }
      return true;
    },

    async unsubscribe(token) {
      if (typeof token !== "string" || token.length < 16 || token.length > 128) return false;
      const signup = await db.findByUnsubscribeToken(token);
      if (!signup) return false;
      if (await db.unsubscribe(signup.id)) logger?.info(`waitlist unsubscribed id=${signup.id}`);
      return true;
    },

    async status(code) {
      const clean = cleanRef(code);
      if (!clean) return null;
      const signup = await db.findByReferralCode(clean);
      if (!signup) return null;
      return {
        position: await position(signup),
        referrals: signup.confirmedReferrals,
        tiers: tiersFor(signup.confirmedReferrals),
      };
    },

    async stats() {
      const total = await db.countSignups();
      return { count: total >= config.showCountFrom ? total : null };
    },
  };
}
