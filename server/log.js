// Tiny leveled logger. Never pass full emails to info logs: use maskEmail().
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

export function createLogger(level = "info") {
  const min = LEVELS[level] ?? LEVELS.info;
  const out = (lvl, fn) => (msg, extra) => {
    if (LEVELS[lvl] < min) return;
    const line = `[${new Date().toISOString()}] ${lvl.toUpperCase()} ${msg}`;
    extra === undefined ? fn(line) : fn(line, extra);
  };
  return {
    debug: out("debug", console.debug),
    info: out("info", console.log),
    warn: out("warn", console.warn),
    error: out("error", console.error),
  };
}

/** "jordan.lee@gmail.com" -> "jo***@gmail.com" */
export function maskEmail(email) {
  const s = String(email || "");
  const at = s.lastIndexOf("@");
  if (at < 1) return "***";
  return `${s.slice(0, Math.min(2, at))}***${s.slice(at)}`;
}
