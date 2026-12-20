/*
  Entry for the 3D world, loaded lazily by the home page after the HTML is up.
  Returns null when WebGL is missing or fails; the page is a plain, readable site without it.
*/
import { WORLD } from "./layout.js";
import { buildModel } from "./model.js";
import { readTheme } from "./theme.js";
import { createWorld } from "./world3d.js";

export { WORLD };

export function webglAvailable() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

export function startWorld(canvas, opts = {}) {
  if (!webglAvailable()) return null;
  const model = buildModel(WORLD);
  const world = createWorld(canvas, model, readTheme(), opts);
  world.model = model;
  return world;
}
