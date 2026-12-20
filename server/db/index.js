// Waitlist repository. All SQL lives here, behind small async functions, so the
// SQLite backend can be swapped for Postgres later without touching the service.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "migrations");

/** Apply numbered .sql files from migrations/ that are not yet in schema_migrations. */
export function migrate(sqlite, dir = MIGRATIONS_DIR) {
  sqlite.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);
  const applied = new Set(sqlite.prepare("SELECT version FROM schema_migrations").all().map(r => r.version));
  const files = readdirSync(dir).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
  const ran = [];
  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    if (applied.has(version)) continue;
    const sql = readFileSync(join(dir, file), "utf8");
    sqlite.exec("BEGIN");
    try {
      sqlite.exec(sql);
      sqlite.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(version, new Date().toISOString());
      sqlite.exec("COMMIT");
      ran.push(version);
    } catch (err) {
      sqlite.exec("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${err.message}`, { cause: err });
    }
  }
  return ran;
}

function toSignup(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    email: row.email,
    emailCanonical: row.email_canonical,
    referralCode: row.referral_code,
    unsubscribeToken: row.unsubscribe_token,
    referredBy: row.referred_by == null ? null : Number(row.referred_by),
    confirmedReferrals: Number(row.confirmed_referrals),
    ipHash: row.ip_hash,
    source: row.source,
    role: row.role,
    gradYear: row.grad_year == null ? null : Number(row.grad_year),
    createdAt: row.created_at,
    confirmSentAt: row.confirm_sent_at,
    confirmedAt: row.confirmed_at,
    referralCreditedAt: row.referral_credited_at,
    unsubscribedAt: row.unsubscribed_at,
  };
}

/**
 * Open the database and return the repository.
 * @param {{ path: string }} opts  path may be ":memory:"
 */
export function openDb({ path }) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const sqlite = new DatabaseSync(path);
  sqlite.exec("PRAGMA foreign_keys = ON");
  if (path !== ":memory:") {
    sqlite.exec("PRAGMA journal_mode = WAL");
    sqlite.exec("PRAGMA busy_timeout = 5000");
  }
  migrate(sqlite);

  const q = {
    insert: sqlite.prepare(`INSERT INTO signups
      (email, email_canonical, referral_code, manage_token_hash, confirm_token_hash, unsubscribe_token,
       referred_by, ip_hash, source, created_at, confirm_sent_at)
      VALUES (:email, :emailCanonical, :referralCode, :manageTokenHash, :confirmTokenHash, :unsubscribeToken,
       :referredBy, :ipHash, :source, :createdAt, :confirmSentAt)`),
    byId: sqlite.prepare("SELECT * FROM signups WHERE id = ?"),
    byEmail: sqlite.prepare("SELECT * FROM signups WHERE email = ?"),
    byCode: sqlite.prepare("SELECT * FROM signups WHERE referral_code = ?"),
    byManage: sqlite.prepare("SELECT * FROM signups WHERE manage_token_hash = ?"),
    byConfirm: sqlite.prepare("SELECT * FROM signups WHERE confirm_token_hash = ?"),
    byUnsub: sqlite.prepare("SELECT * FROM signups WHERE unsubscribe_token = ?"),
    codeExists: sqlite.prepare("SELECT 1 AS x FROM signups WHERE referral_code = ?"),
    ahead: sqlite.prepare(`SELECT COUNT(*) AS n FROM signups s
      WHERE s.unsubscribed_at IS NULL AND s.id <> :id AND (
        (s.id - :boost * s.confirmed_referrals) < :score OR
        ((s.id - :boost * s.confirmed_referrals) = :score AND s.id < :id))`),
    count: sqlite.prepare("SELECT COUNT(*) AS n FROM signups"),
    profile: sqlite.prepare(`UPDATE signups SET role = COALESCE(:role, role), grad_year = COALESCE(:gradYear, grad_year)
      WHERE id = :id`),
    rotateConfirm: sqlite.prepare("UPDATE signups SET confirm_token_hash = ?, confirm_sent_at = ? WHERE id = ?"),
    setConfirmed: sqlite.prepare("UPDATE signups SET confirmed_at = ? WHERE id = ? AND confirmed_at IS NULL"),
    creditedFromIp: sqlite.prepare(`SELECT COUNT(*) AS n FROM signups
      WHERE referred_by = ? AND referral_credited_at IS NOT NULL AND ip_hash IS ?`),
    markCredited: sqlite.prepare("UPDATE signups SET referral_credited_at = ? WHERE id = ?"),
    bumpReferrer: sqlite.prepare("UPDATE signups SET confirmed_referrals = confirmed_referrals + 1 WHERE id = ?"),
    unsubscribe: sqlite.prepare("UPDATE signups SET unsubscribed_at = ? WHERE id = ? AND unsubscribed_at IS NULL"),
  };

  function tx(fn) {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const out = fn();
      sqlite.exec("COMMIT");
      return out;
    } catch (err) {
      sqlite.exec("ROLLBACK");
      throw err;
    }
  }

  return {
    /** Insert a signup. Throws an error with code "DUPLICATE_EMAIL" or "DUPLICATE_CODE" on unique conflicts. */
    async createSignup(s) {
      try {
        const res = q.insert.run({
          email: s.email,
          emailCanonical: s.emailCanonical,
          referralCode: s.referralCode,
          manageTokenHash: s.manageTokenHash,
          confirmTokenHash: s.confirmTokenHash,
          unsubscribeToken: s.unsubscribeToken,
          referredBy: s.referredBy ?? null,
          ipHash: s.ipHash ?? null,
          source: s.source ?? null,
          createdAt: s.createdAt ?? new Date().toISOString(),
          confirmSentAt: s.confirmSentAt ?? null,
        });
        return toSignup(q.byId.get(res.lastInsertRowid));
      } catch (err) {
        const msg = String(err.message);
        if (/UNIQUE/.test(msg) && /signups\.email/.test(msg)) err.code = "DUPLICATE_EMAIL";
        else if (/UNIQUE/.test(msg) && /referral_code/.test(msg)) err.code = "DUPLICATE_CODE";
        throw err;
      }
    },
    async findById(id) { return toSignup(q.byId.get(id)); },
    async findByEmail(email) { return toSignup(q.byEmail.get(email)); },
    async findByReferralCode(code) { return toSignup(q.byCode.get(code)); },
    async findByManageTokenHash(hash) { return toSignup(q.byManage.get(hash)); },
    async findByUnsubscribeToken(token) { return toSignup(q.byUnsub.get(token)); },
    async referralCodeExists(code) { return !!q.codeExists.get(code); },

    /** 1-based position among non-unsubscribed signups, ranked by id - boost * confirmedReferrals, ties by id. */
    async getPosition(id, boost) {
      const row = q.byId.get(id);
      if (!row) return null;
      const score = Number(row.id) - boost * Number(row.confirmed_referrals);
      return 1 + Number(q.ahead.get({ id: Number(row.id), boost, score }).n);
    },
    async countSignups() { return Number(q.count.get().n); },

    async updateProfile(id, { role = null, gradYear = null }) {
      q.profile.run({ id, role, gradYear });
      return toSignup(q.byId.get(id));
    },

    async rotateConfirmToken(id, confirmTokenHash, sentAt = new Date().toISOString()) {
      q.rotateConfirm.run(confirmTokenHash, sentAt, id);
    },

    /**
     * Confirm the signup holding this confirm-token hash (idempotent), and credit its referrer
     * if not yet credited and the referrer has fewer than maxReferralsPerIp credits from the same IP hash.
     * @returns {Promise<null | { signup, newlyConfirmed: boolean, credited: boolean }>}
     */
    async confirmSignup(confirmTokenHash, { maxReferralsPerIp }) {
      return tx(() => {
        const row = q.byConfirm.get(confirmTokenHash);
        if (!row) return null;
        const now = new Date().toISOString();
        const newlyConfirmed = q.setConfirmed.run(now, row.id).changes > 0;
        let credited = false;
        if (row.referred_by != null && row.referral_credited_at == null && Number(row.referred_by) !== Number(row.id)) {
          const fromIp = Number(q.creditedFromIp.get(row.referred_by, row.ip_hash).n);
          if (fromIp < maxReferralsPerIp) {
            q.markCredited.run(now, row.id);
            q.bumpReferrer.run(row.referred_by);
            credited = true;
          }
        }
        return { signup: toSignup(q.byId.get(row.id)), newlyConfirmed, credited };
      });
    },

    async unsubscribe(id) {
      return q.unsubscribe.run(new Date().toISOString(), id).changes > 0;
    },

    async close() {
      if (sqlite.isOpen) sqlite.close();
    },
  };
}
