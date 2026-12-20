// HTTP layer. createApp() is pure wiring so tests can drive it with app.request().
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { createWaitlistService } from "./waitlist/service.js";
import { createRateLimiter, clientIp } from "./rate-limit.js";
import { createStaticHandler } from "./static.js";

/**
 * @param {{ db: object, mailer: { send: Function }, config: object, logger?: object, rateLimiter?: object }} deps
 */
export function createApp({ db, mailer, config, logger, rateLimiter }) {
  const app = new Hono();
  const waitlist = createWaitlistService({ db, mailer, config, logger });
  const limiter = rateLimiter || createRateLimiter({ max: config.rateLimitMax, windowMs: config.rateLimitWindowMs });

  // Security headers on every response.
  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("X-Frame-Options", "DENY");
    if (config.production) c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  });

  if (config.corsOrigin) {
    const origins = config.corsOrigin.split(",").map(s => s.trim()).filter(Boolean);
    app.use("/api/*", cors({ origin: origins, allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Content-Type"], maxAge: 600 }));
  }

  app.use("/api/*", async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });

  app.use("/api/*", bodyLimit({
    maxSize: config.bodyLimitBytes,
    onError: c => c.json({ error: "payload_too_large" }, 413),
  }));

  // Per-IP sliding window on POSTs.
  app.use("/api/*", async (c, next) => {
    if (c.req.method !== "POST") return next();
    const r = limiter.hit(clientIp(c, config.trustProxy));
    if (!r.ok) return c.json({ error: "rate_limited" }, 429, { "Retry-After": String(r.retryAfterSec) });
    return next();
  });

  async function readJson(c) {
    try {
      const body = await c.req.json();
      return body && typeof body === "object" && !Array.isArray(body) ? body : null;
    } catch {
      return null;
    }
  }

  app.get("/api/health", c => c.json({ ok: true }));

  app.post("/api/waitlist", async c => {
    const body = await readJson(c);
    if (!body) return c.json({ error: "invalid_body" }, 400);
    const { status, body: out } = await waitlist.signup({
      email: body.email,
      ref: body.ref,
      source: body.source,
      website: body.website,
      ip: clientIp(c, config.trustProxy),
    });
    return c.json(out, status);
  });

  app.post("/api/waitlist/profile", async c => {
    const body = await readJson(c);
    if (!body) return c.json({ error: "invalid_body" }, 400);
    const { status, body: out } = await waitlist.updateProfile(body);
    return c.json(out, status);
  });

  app.get("/api/waitlist/confirm", async c => {
    const ok = await waitlist.confirm(c.req.query("token"));
    return c.redirect(`/waitlist/confirmed/?status=${ok ? "ok" : "invalid"}`, 302);
  });

  // GET from the email link; POST for RFC 8058 one-click (List-Unsubscribe-Post).
  app.get("/api/waitlist/unsubscribe", async c => {
    await waitlist.unsubscribe(c.req.query("token"));
    return c.redirect("/waitlist/unsubscribed/", 302);
  });
  app.post("/api/waitlist/unsubscribe", async c => {
    const ok = await waitlist.unsubscribe(c.req.query("token"));
    return ok ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
  });

  app.get("/api/waitlist/status", async c => {
    const s = await waitlist.status(c.req.query("code"));
    return s ? c.json(s) : c.json({ error: "not_found" }, 404);
  });

  app.get("/api/waitlist/stats", async c => c.json(await waitlist.stats()));

  app.all("/api/*", c => c.json({ error: "not_found" }, 404));

  if (config.serveStatic) {
    const serveStatic = createStaticHandler({ root: config.staticDir });
    app.all("*", serveStatic);
  } else {
    app.notFound(c => c.json({ error: "not_found" }, 404));
  }

  app.onError((err, c) => {
    logger?.error(`unhandled ${c.req.method} ${c.req.path}: ${err?.stack || err}`);
    return c.json({ error: "server_error" }, 500);
  });

  return app;
}
