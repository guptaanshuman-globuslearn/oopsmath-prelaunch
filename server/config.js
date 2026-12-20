// Reads environment variables into one config object. See .env.example for docs.

function int(v, def) {
  if (v === undefined || v === "") return def;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}
function bool(v, def = false) {
  if (v === undefined || v === "") return def;
  return /^(1|true|yes|on)$/i.test(v);
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  const ipHashSalt = env.IP_HASH_SALT || "";
  if (production && !ipHashSalt) {
    throw new Error("IP_HASH_SALT must be set in production (any long random string, e.g. `openssl rand -hex 32`).");
  }
  return {
    production,
    port: int(env.PORT, 8787),
    host: env.HOST || (production ? "0.0.0.0" : "127.0.0.1"),
    databasePath: env.DATABASE_PATH || ".data/oopsmath.db",
    siteUrl: (env.SITE_URL || "http://localhost:5173").replace(/\/+$/, ""),
    brandName: env.BRAND_NAME || "OopsMath",
    referralBoost: int(env.REFERRAL_BOOST, 10),
    maxReferralsPerIp: int(env.MAX_REFERRALS_PER_IP, 3),
    showCountFrom: int(env.SHOW_COUNT_FROM, 500),
    ipHashSalt: ipHashSalt || "dev-only-insecure-salt",
    // Number of trusted proxy hops in front of the app (0 = ignore X-Forwarded-For).
    trustProxy: int(env.TRUST_PROXY, 0),
    rateLimitMax: int(env.RATE_LIMIT_MAX, 10),
    rateLimitWindowMs: int(env.RATE_LIMIT_WINDOW_MS, 60_000),
    confirmResendCooldownMs: int(env.CONFIRM_RESEND_COOLDOWN_MS, 15 * 60_000),
    bodyLimitBytes: 4 * 1024,
    corsOrigin: env.CORS_ORIGIN || "",
    mailProvider: env.MAIL_PROVIDER || "console",
    mailFrom: env.MAIL_FROM || "OopsMath <hello@oopsmath.com>",
    mailReplyTo: env.MAIL_REPLY_TO || "",
    outboxDir: env.OUTBOX_DIR || ".data/outbox",
    awsRegion: env.AWS_REGION || "us-east-1",
    sesConfigurationSet: env.SES_CONFIGURATION_SET || "",
    serveStatic: production || bool(env.SERVE_STATIC),
    staticDir: env.STATIC_DIR || "dist",
    logLevel: env.LOG_LEVEL || "info",
  };
}
