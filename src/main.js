/*
  Home page entry. The HTML and its interactions work first; the 3D world (three.js) loads lazily
  after the page is idle, so it never blocks the first paint. ?no3d forces the plain page.
*/
import "./styles/site.css";
import { brand } from "./brand.js";
import { reduceMotion } from "./site/dom.js";
import { initNav } from "./site/nav.js";
import { initWaitlist } from "./site/waitlist.js";
import { initHome } from "./site/home.js";

let world = null;
const root = document.documentElement;
initNav();
const home = initHome({ getWorld: () => world });
initWaitlist({ onJoined: source => home.celebrate(source) });

function fallback(err) {
  if (err) console.warn("3D world off:", err);
  if (world) { try { world.dispose(); } catch { /* already gone */ } }
  world = null;
  root.classList.remove("has3d"); root.classList.add("no3d");
}

async function bootWorld() {
  if (new URLSearchParams(location.search).has("no3d")) return fallback();
  try {
    if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
    const { startWorld } = await import("./world/index.js");
    const w = startWorld(document.getElementById("world"), { reduceMotion: reduceMotion(), brandName: brand.name, onContextLost: () => fallback("WebGL context lost") });
    if (!w) return fallback("WebGL unavailable");
    w.onPick = home.onPick;
    w.onDrive = home.onDrive;
    world = w;
    if (import.meta.env.DEV) window.__opsWorld = w; // dev-only handle for debugging
    root.classList.add("has3d");
    home.worldReady();
    document.addEventListener("visibilitychange", () => world && world.setRunning(!document.hidden));
  } catch (e) { fallback(e); }
}

const idle = window.requestIdleCallback || (fn => setTimeout(fn, 200));
if (document.readyState === "complete") idle(bootWorld, { timeout: 1500 });
else addEventListener("load", () => idle(bootWorld, { timeout: 1500 }), { once: true });
