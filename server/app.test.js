import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./app.js";
import { openDb } from "./db/index.js";
import { createMemoryMailer } from "./mail/index.js";
import { loadConfig } from "./config.js";
import { canonicalEmail, checkEmail } from "./waitlist/validate.js";
import { maskEmail } from "./log.js";

function setup(env = {}) {
  const config = loadConfig({ TRUST_PROXY: "1", RATE_LIMIT_MAX: "1000", SITE_URL: "https://oopsmath.test", ...env });
  const db = openDb({ path: ":memory:" });
  const mailer = createMemoryMailer();
  const app = createApp({ db, mailer, config });
  let ipCounter = 0;
  const post = (path, body, ip = `10.0.0.${++ipCounter % 250}`) =>
    app.request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const get = path => app.request(path);
  const signup = async (email, extra = {}, ip) => {
    const res = await post("/api/waitlist", { email, ...extra }, ip);
    return { res, body: await res.json() };
  };
  /** Pull the confirm token out of the last email sent to `to`. */
  const confirmTokenFor = to => {
    const msg = [...mailer.sent].reverse().find(m => m.to === to);
    assert.ok(msg, `no email to ${to}`);
    return new URL(msg.text.match(/https?:\/\/\S+\/api\/waitlist\/confirm\?token=\S+/)[0]).searchParams.get("token");
  };
  const confirm = async to => get(`/api/waitlist/confirm?token=${encodeURIComponent(confirmTokenFor(to))}`);
  return { app, db, mailer, config, post, get, signup, confirm, confirmTokenFor };
}

let t;
beforeEach(() => { t = setup(); });
afterEach(async () => { await t.db.close(); });

describe("POST /api/waitlist", () => {
  test("creates a signup and sends the confirm email", async () => {
    const { res, body } = await t.signup("  Jordan.Lee@Example.com ", { source: "hero" });
    assert.equal(res.status, 201);
    assert.equal(body.position, 1);
    assert.match(body.referralCode, /^[A-Za-z0-9]{8}$/);
    assert.equal(typeof body.manageToken, "string");
    assert.ok(body.manageToken.length >= 40);
    assert.equal(body.referrals, 0);
    assert.equal(body.confirmed, false);
    assert.deepEqual(body.tiers, [
      { at: 1, reward: "The trick sheet", unlocked: false },
      { at: 3, reward: "Early access", unlocked: false },
      { at: 5, reward: "A free month", unlocked: false },
    ]);

    assert.equal(t.mailer.sent.length, 1);
    const mail = t.mailer.sent[0];
    assert.equal(mail.to, "jordan.lee@example.com");
    assert.match(mail.text, /https:\/\/oopsmath\.test\/api\/waitlist\/confirm\?token=/);
    assert.ok(mail.text.includes(`https://oopsmath.test/?ref=${body.referralCode}`));
    assert.match(mail.text, /\/api\/waitlist\/unsubscribe\?token=/);
    assert.ok(mail.text.includes("SAT® is a trademark registered by the College Board"));
    assert.ok(mail.html.includes("Confirm my email"));
    assert.match(mail.headers["List-Unsubscribe"], /^<https:\/\/oopsmath\.test\/api\/waitlist\/unsubscribe\?token=/);

    const row = await t.db.findByEmail("jordan.lee@example.com");
    assert.equal(row.source, "hero");
    assert.ok(row.ipHash && row.ipHash.length === 64, "ip stored as hmac");
    assert.ok(!row.ipHash.includes("10.0.0"));
  });

  test("positions increase in signup order", async () => {
    assert.equal((await t.signup("a@example.com")).body.position, 1);
    assert.equal((await t.signup("b@example.com")).body.position, 2);
    assert.equal((await t.signup("c@example.com")).body.position, 3);
  });

  test("duplicate email -> 409 without manageToken", async () => {
    const first = await t.signup("dup@example.com");
    const { res, body } = await t.signup("DUP@example.com ");
    assert.equal(res.status, 409);
    assert.deepEqual(body, { position: 1, referralCode: first.body.referralCode });
    assert.equal(body.manageToken, undefined);
    assert.equal(t.mailer.sent.length, 1, "no resend inside cooldown");
  });

  test("duplicate after cooldown re-sends a fresh confirm link", async () => {
    t = setup({ CONFIRM_RESEND_COOLDOWN_MS: "0" });
    await t.signup("again@example.com");
    const oldToken = t.confirmTokenFor("again@example.com");
    await t.signup("again@example.com");
    assert.equal(t.mailer.sent.length, 2);
    const newToken = t.confirmTokenFor("again@example.com");
    assert.notEqual(oldToken, newToken);
    const res = await t.confirm("again@example.com");
    assert.equal(res.headers.get("location"), "/waitlist/confirmed/?status=ok");
  });

  test("invalid email -> 400 invalid_email", async () => {
    for (const email of ["", "nope", "a@b", "a@@b.com", "a b@c.com", "x".repeat(65) + "@example.com", null, 42]) {
      const { res, body } = await t.signup(email);
      assert.equal(res.status, 400, String(email));
      assert.deepEqual(body, { error: "invalid_email" });
    }
    assert.equal(t.mailer.sent.length, 0);
  });

  test("disposable domain -> 400 disposable_email (incl. subdomains)", async () => {
    for (const email of ["x@mailinator.com", "x@YOPMAIL.com", "x@sub.guerrillamail.com"]) {
      const { res, body } = await t.signup(email);
      assert.equal(res.status, 400);
      assert.deepEqual(body, { error: "disposable_email" });
    }
    assert.equal(await t.db.countSignups(), 0);
  });

  test("honeypot -> fake 201, nothing stored or sent", async () => {
    const { res, body } = await t.signup("bot@example.com", { website: "http://spam" });
    assert.equal(res.status, 201);
    assert.equal(typeof body.position, "number");
    assert.equal(typeof body.referralCode, "string");
    assert.equal(typeof body.manageToken, "string");
    assert.equal(await t.db.countSignups(), 0);
    assert.equal(t.mailer.sent.length, 0);
  });

  test("bad JSON -> 400 invalid_body; oversize body -> 413", async () => {
    const bad = await t.post("/api/waitlist", "{nope");
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), { error: "invalid_body" });
    const big = await t.post("/api/waitlist", { email: "a@example.com", source: "x".repeat(5000) });
    assert.equal(big.status, 413);
  });

  test("unknown or malformed ref is ignored", async () => {
    const a = await t.signup("a@example.com", { ref: "NOPE1234" });
    const b = await t.signup("b@example.com", { ref: "../../etc" });
    assert.equal(a.res.status, 201);
    assert.equal(b.res.status, 201);
    assert.equal((await t.db.findByEmail("a@example.com")).referredBy, null);
    assert.equal((await t.db.findByEmail("b@example.com")).referredBy, null);
  });

  test("mail failure does not fail the signup", async () => {
    const config = loadConfig({ TRUST_PROXY: "1" });
    const db = openDb({ path: ":memory:" });
    const app = createApp({ db, config, mailer: { async send() { throw new Error("smtp down"); } }, logger: { info() {}, warn() {}, error() {} } });
    const res = await app.request("/api/waitlist", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "ok@example.com" }),
    });
    assert.equal(res.status, 201);
    await db.close();
  });
});

describe("referrals", () => {
  test("credit only on confirm, and the referrer moves up", async () => {
    for (let i = 0; i < 15; i++) await t.signup(`early${i}@example.com`);
    const ref = await t.signup("referrer@example.com");
    assert.equal(ref.body.position, 16);
    const code = ref.body.referralCode;

    const friend = await t.signup("friend@example.com", { ref: code }, "10.9.9.1");
    assert.equal(friend.res.status, 201);

    let status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 0, "not credited before confirm");
    assert.equal(status.position, 16);

    const res = await t.confirm("friend@example.com");
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/waitlist/confirmed/?status=ok");

    status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 1);
    // score 16 - 10 = 6 -> ahead of ids 6..15 (tie with id 6 broken by id: id 6 is ahead)
    assert.equal(status.position, 7);
    assert.equal(status.tiers[0].unlocked, true);
    assert.equal(status.tiers[1].unlocked, false);

    // Idempotent: confirming again changes nothing.
    const again = await t.confirm("friend@example.com");
    assert.equal(again.headers.get("location"), "/waitlist/confirmed/?status=ok");
    status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 1);

    const row = await t.db.findByEmail("friend@example.com");
    assert.ok(row.confirmedAt);
  });

  test("invalid confirm token -> status=invalid", async () => {
    const res = await t.get("/api/waitlist/confirm?token=not-a-real-token-at-all-xxxxxxxx");
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/waitlist/confirmed/?status=invalid");
    const none = await t.get("/api/waitlist/confirm");
    assert.equal(none.headers.get("location"), "/waitlist/confirmed/?status=invalid");
  });

  test("at most MAX_REFERRALS_PER_IP credits from one IP to one referrer", async () => {
    const code = (await t.signup("boss@example.com")).body.referralCode;
    for (let i = 0; i < 5; i++) {
      await t.signup(`sock${i}@example.com`, { ref: code }, "203.0.113.7");
      await t.confirm(`sock${i}@example.com`);
    }
    let status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 3);

    // A different IP still counts.
    await t.signup("real.friend@example.com", { ref: code }, "198.51.100.4");
    await t.confirm("real.friend@example.com");
    status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 4);
  });

  test("self-referral via an alias is ignored", async () => {
    const code = (await t.signup("sam.smith@gmail.com")).body.referralCode;
    await t.signup("samsmith+2@gmail.com", { ref: code });
    await t.signup("Sam.Smith+x@googlemail.com", { ref: code });
    await t.confirm("samsmith+2@gmail.com");
    await t.confirm("sam.smith+x@googlemail.com");
    const status = await (await t.get(`/api/waitlist/status?code=${code}`)).json();
    assert.equal(status.referrals, 0);
    assert.equal((await t.db.findByEmail("samsmith+2@gmail.com")).referredBy, null);
  });

  test("status 404 for unknown code", async () => {
    assert.equal((await t.get("/api/waitlist/status?code=zzzzzzzz")).status, 404);
    assert.equal((await t.get("/api/waitlist/status")).status, 404);
  });
});

describe("profile", () => {
  test("updates role and grad year with the manage token", async () => {
    const { body } = await t.signup("p@example.com");
    const res = await t.post("/api/waitlist/profile", { manageToken: body.manageToken, role: "parent", gradYear: 2028 });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    let row = await t.db.findByEmail("p@example.com");
    assert.equal(row.role, "parent");
    assert.equal(row.gradYear, 2028);

    // Partial update keeps the other field.
    await t.post("/api/waitlist/profile", { manageToken: body.manageToken, role: "student" });
    row = await t.db.findByEmail("p@example.com");
    assert.equal(row.role, "student");
    assert.equal(row.gradYear, 2028);
  });

  test("validation and unknown token", async () => {
    const { body } = await t.signup("q@example.com");
    const cases = [
      [{ role: "student" }, 400, "invalid_token"],
      [{ manageToken: body.manageToken, role: "teacher" }, 400, "invalid_role"],
      [{ manageToken: body.manageToken, gradYear: 2040 }, 400, "invalid_grad_year"],
      [{ manageToken: body.manageToken, gradYear: "2027" }, 400, "invalid_grad_year"],
      [{ manageToken: "x".repeat(43), role: "student" }, 404, "not_found"],
    ];
    for (const [payload, status, error] of cases) {
      const res = await t.post("/api/waitlist/profile", payload);
      assert.equal(res.status, status, JSON.stringify(payload));
      assert.deepEqual(await res.json(), { error });
    }
  });
});

describe("unsubscribe", () => {
  test("marks unsubscribed, redirects, and drops out of the line", async () => {
    await t.signup("first@example.com");
    const second = await t.signup("second@example.com");
    assert.equal(second.body.position, 2);
    const link = t.mailer.sent[0].text.match(/https?:\/\/\S+\/api\/waitlist\/unsubscribe\?token=\S+/)[0];
    const url = new URL(link);
    const res = await t.get(url.pathname + url.search);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/waitlist/unsubscribed/");
    assert.ok((await t.db.findByEmail("first@example.com")).unsubscribedAt);
    const status = await (await t.get(`/api/waitlist/status?code=${second.body.referralCode}`)).json();
    assert.equal(status.position, 1);
    // Unknown token still redirects (no oracle).
    const bad = await t.get("/api/waitlist/unsubscribe?token=bogus");
    assert.equal(bad.headers.get("location"), "/waitlist/unsubscribed/");
  });

  test("one-click POST works", async () => {
    await t.signup("oc@example.com");
    const token = new URL(t.mailer.sent[0].headers["List-Unsubscribe"].slice(1, -1)).searchParams.get("token");
    const res = await t.post(`/api/waitlist/unsubscribe?token=${encodeURIComponent(token)}`, "List-Unsubscribe=One-Click");
    assert.equal(res.status, 200);
    assert.ok((await t.db.findByEmail("oc@example.com")).unsubscribedAt);
  });
});

describe("stats, health, misc", () => {
  test("count is hidden below SHOW_COUNT_FROM", async () => {
    t = setup({ SHOW_COUNT_FROM: "3" });
    await t.signup("a@example.com");
    await t.signup("b@example.com");
    assert.deepEqual(await (await t.get("/api/waitlist/stats")).json(), { count: null });
    await t.signup("c@example.com");
    assert.deepEqual(await (await t.get("/api/waitlist/stats")).json(), { count: 3 });
  });

  test("health and security headers", async () => {
    const res = await t.get("/api/health");
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("cache-control"), "no-store");
  });

  test("unknown api route -> 404 json", async () => {
    const res = await t.get("/api/nope");
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: "not_found" });
  });

  test("CORS only when CORS_ORIGIN is set", async () => {
    const res = await t.app.request("/api/health", { headers: { Origin: "https://evil.test" } });
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    const t2 = setup({ CORS_ORIGIN: "https://oopsmath.com" });
    const ok = await t2.app.request("/api/health", { headers: { Origin: "https://oopsmath.com" } });
    assert.equal(ok.headers.get("access-control-allow-origin"), "https://oopsmath.com");
    await t2.db.close();
  });
});

describe("rate limit", () => {
  test("10 POSTs per minute per IP, then 429", async () => {
    t = setup({ RATE_LIMIT_MAX: "10" });
    for (let i = 0; i < 10; i++) {
      const res = await t.post("/api/waitlist", { email: `r${i}@example.com` }, "192.0.2.1");
      assert.equal(res.status, 201);
    }
    const res = await t.post("/api/waitlist", { email: "r10@example.com" }, "192.0.2.1");
    assert.equal(res.status, 429);
    assert.deepEqual(await res.json(), { error: "rate_limited" });
    assert.ok(Number(res.headers.get("retry-after")) >= 1);
    // Another IP is fine; GETs are not limited.
    assert.equal((await t.post("/api/waitlist", { email: "other@example.com" }, "192.0.2.2")).status, 201);
    assert.equal((await t.get("/api/health")).status, 200);
  });

  test("X-Forwarded-For ignored without TRUST_PROXY", async () => {
    t = setup({ RATE_LIMIT_MAX: "2", TRUST_PROXY: "0" });
    // All requests share the "unknown" socket address in app.request(), whatever XFF says.
    assert.equal((await t.post("/api/waitlist", { email: "x1@example.com" }, "1.1.1.1")).status, 201);
    assert.equal((await t.post("/api/waitlist", { email: "x2@example.com" }, "2.2.2.2")).status, 201);
    assert.equal((await t.post("/api/waitlist", { email: "x3@example.com" }, "3.3.3.3")).status, 429);
  });
});

describe("helpers", () => {
  test("canonicalEmail", () => {
    assert.equal(canonicalEmail("j.o.e+sat@gmail.com"), "joe@gmail.com");
    assert.equal(canonicalEmail("joe+x@googlemail.com"), "joe@gmail.com");
    assert.equal(canonicalEmail("j.o.e+x@school.edu"), "j.o.e@school.edu");
  });
  test("checkEmail", () => {
    assert.equal(checkEmail("student@school.k12.ca.us"), null);
    assert.equal(checkEmail("a..b@example.com"), "invalid_email");
  });
  test("maskEmail", () => {
    assert.equal(maskEmail("jordan@gmail.com"), "jo***@gmail.com");
    assert.equal(maskEmail("j@x.io"), "j***@x.io");
  });
});
