// In-memory sliding-window rate limiter, keyed by client IP. Fine for one instance;
// move to Redis/DynamoDB when running several.

export function createRateLimiter({ max, windowMs, now = () => Date.now() }) {
  const hits = new Map(); // key -> timestamps (ascending)
  let lastSweep = now();

  function sweep(t) {
    if (t - lastSweep < windowMs) return;
    lastSweep = t;
    for (const [key, arr] of hits) {
      if (!arr.length || arr[arr.length - 1] <= t - windowMs) hits.delete(key);
    }
  }

  return {
    /** Record a hit. @returns {{ ok: boolean, retryAfterSec: number }} */
    hit(key) {
      const t = now();
      sweep(t);
      const arr = (hits.get(key) || []).filter(ts => ts > t - windowMs);
      if (arr.length >= max) {
        hits.set(key, arr);
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((arr[0] + windowMs - t) / 1000)) };
      }
      arr.push(t);
      hits.set(key, arr);
      return { ok: true, retryAfterSec: 0 };
    },
    reset() { hits.clear(); },
  };
}

/**
 * Client IP. With trustProxy = N > 0, take the Nth address from the right of X-Forwarded-For
 * (the one your N trusted proxies saw); otherwise the socket address.
 */
export function clientIp(c, trustProxy) {
  if (trustProxy > 0) {
    const xff = c.req.header("x-forwarded-for");
    if (xff) {
      const parts = xff.split(",").map(s => s.trim()).filter(Boolean);
      const ip = parts[Math.max(0, parts.length - trustProxy)];
      if (ip) return ip;
    }
  }
  return c.env?.incoming?.socket?.remoteAddress || "unknown";
}
