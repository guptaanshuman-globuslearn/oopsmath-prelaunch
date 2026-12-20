import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app.js";
import { openDb } from "./db/index.js";
import { createMemoryMailer } from "./mail/index.js";
import { loadConfig } from "./config.js";

let dir, app, db;
before(() => {
  dir = mkdtempSync(join(tmpdir(), "oopsmath-static-"));
  writeFileSync(join(dir, "index.html"), "<h1>home</h1>");
  writeFileSync(join(dir, "404.html"), "<h1>lost</h1>");
  writeFileSync(join(dir, "privacy.html"), "<h1>privacy</h1>");
  writeFileSync(join(dir, "robots.txt"), "User-agent: *");
  writeFileSync(join(dir, ".env"), "SECRET=1");
  mkdirSync(join(dir, "parents"));
  writeFileSync(join(dir, "parents", "index.html"), "<h1>parents</h1>");
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "assets", "app-abc123.js"), "console.log(1)");
  db = openDb({ path: ":memory:" });
  app = createApp({ db, mailer: createMemoryMailer(), config: loadConfig({ SERVE_STATIC: "1", STATIC_DIR: dir }) });
});
after(async () => { await db.close(); rmSync(dir, { recursive: true, force: true }); });

test("serves / and clean directory URLs with no-cache HTML", async () => {
  const home = await app.request("/");
  assert.equal(home.status, 200);
  assert.equal(await home.text(), "<h1>home</h1>");
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.equal(home.headers.get("cache-control"), "no-cache");
  assert.equal(home.headers.get("x-frame-options"), "DENY");

  const parents = await app.request("/parents/");
  assert.equal(await parents.text(), "<h1>parents</h1>");
});

test("/parents -> 301 /parents/ (query kept)", async () => {
  const res = await app.request("/parents?ref=abc");
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "/parents/?ref=abc");
});

test("assets are immutable", async () => {
  const res = await app.request("/assets/app-abc123.js");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.match(res.headers.get("content-type"), /javascript/);
});

test("extensionless .html fallback and plain files", async () => {
  assert.equal(await (await app.request("/privacy")).text(), "<h1>privacy</h1>");
  assert.equal(await (await app.request("/robots.txt")).text(), "User-agent: *");
});

test("unknown paths, dotfiles and traversal -> 404.html", async () => {
  for (const p of ["/nope/", "/nope", "/.env", "/%2e%2e/%2e%2e/etc/passwd", "/..%2fpackage.json"]) {
    const res = await app.request(p);
    assert.equal(res.status, 404, p);
    assert.equal(await res.text(), "<h1>lost</h1>", p);
  }
});

test("API still wins over static", async () => {
  const res = await app.request("/api/health");
  assert.deepEqual(await res.json(), { ok: true });
});
