// `npm run dev`: the API (server/, port 8787) and the site (Vite, port 5173) together. Vite proxies /api.
import { spawn } from "node:child_process";
const run = (name, args) => {
  const p = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  const tag = s => s.toString().split("\n").filter(Boolean).map(l => `[${name}] ${l}`).join("\n") + "\n";
  p.stdout.on("data", d => process.stdout.write(tag(d))); p.stderr.on("data", d => process.stderr.write(tag(d)));
  p.on("exit", code => { console.log(`[${name}] exited ${code}`); shutdown(code || 0); });
  return p;
};
const procs = [
  run("api", ["--watch", "--env-file-if-exists=.env", "server/index.js"]),
  run("web", ["node_modules/vite/bin/vite.js"])
];
let down = false;
function shutdown(code) { if (down) return; down = true; procs.forEach(p => p.kill("SIGTERM")); setTimeout(() => process.exit(code), 300); }
process.on("SIGINT", () => shutdown(0)); process.on("SIGTERM", () => shutdown(0));
