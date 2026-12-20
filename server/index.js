// Boot: config -> db -> mailer -> app -> listen. Graceful shutdown closes the DB.
import { serve } from "@hono/node-server";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "./config.js";
import { openDb } from "./db/index.js";
import { createMailer } from "./mail/index.js";
import { createApp } from "./app.js";
import { createLogger } from "./log.js";

async function boot() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  if (!process.env.IP_HASH_SALT) logger.warn("IP_HASH_SALT not set; using an insecure dev salt.");
  if (config.serveStatic && !existsSync(resolve(config.staticDir))) {
    logger.warn(`Static serving is on but ${config.staticDir}/ does not exist. Run \`npm run build\` first.`);
  }

  const db = openDb({ path: config.databasePath });
  const mailer = await createMailer(config, logger);
  const app = createApp({ db, mailer, config, logger });

  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, info => {
    logger.info(`api listening on http://${info.address}:${info.port} (db=${config.databasePath}, mail=${mailer.name}, static=${config.serveStatic ? config.staticDir : "off"})`);
  });

  let closing = false;
  function shutdown(signal) {
    if (closing) return;
    closing = true;
    logger.info(`${signal} received, shutting down`);
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
    // Let idle keep-alive sockets go so close() can finish.
    server.closeIdleConnections?.();
  }
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

await boot();
