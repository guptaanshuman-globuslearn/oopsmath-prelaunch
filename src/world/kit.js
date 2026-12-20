/* Shared building blocks for the world: rounded slabs, a material cache, canvas text textures, soft blob shadows. */
import * as THREE from "three";

export function makeKit(theme) {
  const T = THREE;
  const color = c => new T.Color(c);

  /* one material per (colour, options) pair; objects that need their own (hover glow, colour change) call own() */
  const matCache = new Map();
  function std(c, o) {
    const k = String(c) + Object.entries(o || {}).map(([n, v]) => n + "=" + (v && v.isTexture ? v.uuid : v && v.isColor ? v.getHexString() : String(v))).join(",");
    if (!matCache.has(k)) matCache.set(k, new T.MeshStandardMaterial(Object.assign({ color: color(c), roughness: .55, metalness: 0 }, o || {})));
    return matCache.get(k);
  }
  const own = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: color(c), roughness: .55, metalness: 0 }, o || {}));

  function roundedRect(w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  const geoCache = new Map();
  function slabGeo(w, d, h, r) {
    const k = [w, d, h, r].map(n => n.toFixed(3)).join("|");
    if (geoCache.has(k)) return geoCache.get(k);
    const bev = Math.min(.04, h / 3);
    const g = new T.ExtrudeGeometry(roundedRect(w, d, Math.max(.005, Math.min(r, w / 2 - .01, d / 2 - .01))), { depth: Math.max(.001, h - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); g.translate(0, bev, 0);
    geoCache.set(k, g); return g;
  }
  const slab = (w, d, h, r, mat) => new T.Mesh(slabGeo(w, d, h, r), mat);

  const texCache = new Map();
  function textTex(text, o) {
    o = Object.assign({ w: 512, h: 128, bg: null, fg: theme.ink, weight: 900, size: 88, font: "display", lines: null }, o);
    const k = text + JSON.stringify(o);
    if (texCache.has(k)) return texCache.get(k);
    const c = document.createElement("canvas"); c.width = o.w; c.height = o.h; const x = c.getContext("2d");
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, o.w, o.h); }
    x.fillStyle = o.fg; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = `${o.weight} ${o.size}px ${o.font === "display" ? theme.fontDisplay : theme.fontBody}`;
    const lines = String(text).split("|");
    const lh = o.size * 1.25, y0 = o.h / 2 - (lines.length - 1) * lh / 2 + 4;
    lines.forEach((line, n) => x.fillText(line, o.w / 2, y0 + n * lh));
    const t = new T.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = T.SRGBColorSpace;
    texCache.set(k, t); return t;
  }

  const blob = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(14,29,102,.38)"); g.addColorStop(1, "rgba(14,29,102,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const blobMat = new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  const planeGeo = new T.PlaneGeometry(1, 1);
  function shadowMesh(s, opacity) {
    const m = new T.Mesh(planeGeo, opacity == null ? blobMat : Object.assign(blobMat.clone(), { opacity }));
    m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.renderOrder = -1; return m;
  }
  const label = (text, w, h, o) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: textTex(text, o), transparent: true }));

  function dispose() {
    matCache.forEach(m => m.dispose()); geoCache.forEach(g => g.dispose()); texCache.forEach(t => t.dispose());
    blob.dispose(); blobMat.dispose(); planeGeo.dispose();
  }
  return { T, theme, color, std, own, slab, slabGeo, textTex, shadowMesh, label, dispose };
}
