/*
  2D blueprint of the OopsMath prelaunch world.
  buildModel() and buildSVG() are plain functions of WORLD, so they also run outside a browser.
  The rest wires up the page: the ball, the camera frame, scroll, clicks and the tour.
*/
(function (root) {
  "use strict";

  const buildModel = root.OpsWorldModel.buildModel;

  /* ---------- drawing ---------- */
  const PAD = { x: 90, top: 150, bottom: 80 };
  function projector(m) {
    const { w, h } = m.world.tile;
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    m.cells.forEach(c => {
      const x = (c.i - c.j) * w / 2, y = (c.i + c.j) * h / 2;
      minx = Math.min(minx, x - w / 2); maxx = Math.max(maxx, x + w / 2); miny = Math.min(miny, y); maxy = Math.max(maxy, y + h);
    });
    const ox = -minx + PAD.x, oy = -miny + PAD.top;
    const iso = (i, j) => [ox + (i - j) * w / 2, oy + (i + j) * h / 2];
    return { iso, width: maxx - minx + PAD.x * 2, height: maxy - miny + PAD.top + PAD.bottom };
  }

  function rounded(pts, r) {
    // a closed path with rounded corners through the given points
    let d = "";
    const n = pts.length;
    for (let k = 0; k < n; k++) {
      const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n];
      const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
      const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2), rr = Math.min(r, l1 / 2, l2 / 2);
      const a = [p1[0] + v1[0] / l1 * rr, p1[1] + v1[1] / l1 * rr], b = [p1[0] + v2[0] / l2 * rr, p1[1] + v2[1] / l2 * rr];
      d += (k ? "L" : "M") + a[0].toFixed(1) + " " + a[1].toFixed(1) + "Q" + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " " + b[0].toFixed(1) + " " + b[1].toFixed(1);
    }
    return d + "Z";
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
    return "rgb(" + ch(16) + "," + ch(8) + "," + ch(0) + ")";
  }

  function buildSVG(m) {
    const P = projector(m), iso = P.iso;
    const diamond = (i, j, w, d, inset) => {
      const t = iso(i, j), r = iso(i + w, j), b = iso(i + w, j + d), l = iso(i, j + d);
      const cx = (t[0] + b[0]) / 2, cy = (t[1] + b[1]) / 2, k = 1 - inset;
      return [t, r, b, l].map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
    };
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${P.width.toFixed(0)} ${P.height.toFixed(0)}" width="${P.width.toFixed(0)}" height="${P.height.toFixed(0)}" role="img" aria-label="Blueprint of the OopsMath prelaunch world: eight zones joined by a road">`);
    out.push(`<rect width="100%" height="100%" fill="#121212"/>`);

    // zone footprints
    m.zones.forEach(zz => {
      const pts = diamond(zz.i0, zz.j0, m.world.zoneSize, m.world.zoneSize, -0.02);
      out.push(`<path d="${rounded(pts, 22)}" fill="${zz.z.tint}" fill-opacity="0.10" stroke="${zz.z.tint}" stroke-opacity="0.55" stroke-width="2"/>`);
    });
    // tiles
    const tiles = [...m.cells.values()].sort((a, b) => (a.i + a.j) - (b.i + b.j));
    tiles.forEach(c => {
      const ck = m.key(c.i, c.j);
      const road = !c.zone || m.roadCells.has(ck) && !c.zone;
      const pts = diamond(c.i, c.j, 1, 1, 0.1);
      out.push(`<path d="${rounded(pts, 7)}" fill="${road ? "#1E2014" : "none"}" stroke="${road ? "#D4F55A" : "#E98A8A"}" stroke-opacity="${road ? 0.7 : 0.55}" stroke-width="1.2"/>`);
    });
    // stop markers
    m.zones.forEach(zz => {
      const [x, y] = iso(zz.stop[0] + 0.5, zz.stop[1] + 0.5);
      out.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="20" ry="10" fill="none" stroke="#FFFFFF" stroke-opacity=".8" stroke-width="1.5" stroke-dasharray="4 3"/>`);
    });
    // objects, back to front
    const order = m.blocks.slice().sort((a, b) => (a.gi + a.gj + a.w + a.d) - (b.gi + b.gj + b.w + b.d));
    order.forEach(bl => {
      const base = bl.accent ? "#D4F55A" : (bl.walk ? "#3A3550" : "#CFCBE0");
      const H = bl.h;
      const t = iso(bl.gi, bl.gj), r = iso(bl.gi + bl.w, bl.gj), b = iso(bl.gi + bl.w, bl.gj + bl.d), l = iso(bl.gi, bl.gj + bl.d);
      const up = p => [p[0], p[1] - H];
      const inset = 0.08, cx = (t[0] + b[0]) / 2, cy = (t[1] + b[1]) / 2;
      const ins = p => [cx + (p[0] - cx) * (1 - inset), cy + (p[1] - cy) * (1 - inset)];
      const T = ins(t), R = ins(r), B = ins(b), L = ins(l);
      out.push(`<g class="obj" data-zone="${bl.zone}">`);
      if (H > 2) {
        out.push(`<path d="M${R} L${B} L${up(B)} L${up(R)}Z" fill="${shade(base.length === 7 ? base : "#CFCBE0", 0.62)}"/>`);
        out.push(`<path d="M${B} L${L} L${up(L)} L${up(B)}Z" fill="${shade(base.length === 7 ? base : "#CFCBE0", 0.8)}"/>`);
      }
      out.push(`<path d="${rounded([up(T), up(R), up(B), up(L)], 4)}" fill="${base}" stroke="#121212" stroke-opacity=".35"/>`);
      const lx = (T[0] + B[0]) / 2, ly = (T[1] + B[1]) / 2 - H;
      const big = bl.label.length <= 2;
      out.push(`<text x="${lx.toFixed(1)}" y="${(ly + (big ? 5 : 3)).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="${big ? 15 : 10.5}" font-weight="${big ? 800 : 600}" fill="${bl.accent || !bl.walk ? "#0F1020" : "#F4F4F8"}" paint-order="stroke" stroke="${bl.accent || !bl.walk ? "rgba(255,255,255,.55)" : "rgba(18,18,18,.6)"}" stroke-width="2.5">${esc(big ? bl.label : bl.label)}</text>`);
      out.push(`</g>`);
    });
    // zone titles at each zone's back corner
    m.zones.forEach(zz => {
      const [x, y] = iso(zz.i0, zz.j0);
      out.push(`<g class="ztitle"><rect x="${(x - 78).toFixed(1)}" y="${(y - 46).toFixed(1)}" width="156" height="28" rx="14" fill="${zz.z.tint}"/><text x="${x.toFixed(1)}" y="${(y - 27).toFixed(1)}" text-anchor="middle" font-family="Archivo, Inter, system-ui, sans-serif" font-size="14" font-weight="800" fill="${["#2E54F2","#0A1024","#C23A3A"].includes(zz.z.tint) ? "#FFFFFF" : "#0A1024"}">${zz.z.n}  ${esc(zz.z.name)}</text></g>`);
    });
    out.push(`<g id="frame"></g><g id="ball"></g>`);
    out.push(`</svg>`);
    return { svg: out.join(""), proj: P };
  }

  root.OpsBlueprint = { buildModel, buildSVG };

  /* ---------- page ---------- */
  if (typeof document === "undefined") return;
  const $ = id => document.getElementById(id);
  const model = buildModel(root.WORLD);
  const drawn = buildSVG(model);
  const mapEl = $("map");
  mapEl.innerHTML = drawn.svg;
  const svg = mapEl.querySelector("svg");
  svg.removeAttribute("width"); svg.removeAttribute("height");
  const iso = drawn.proj.iso;
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };

  // ball
  const ballG = svg.querySelector("#ball");
  const shadow = mk("ellipse", { rx: 15, ry: 7, fill: "#000", "fill-opacity": ".45" }, ballG);
  const body = mk("g", {}, ballG);
  mk("circle", { r: 15, fill: "#5B3DF5", "fill-opacity": ".92", stroke: "#A898FF", "stroke-width": 1.5 }, body);
  const speck = mk("g", {}, body);
  for (let k = 0; k < 9; k++) { const a = k * 2.4, rr = 4 + (k % 3) * 3.4; mk("circle", { cx: (Math.cos(a) * rr).toFixed(1), cy: (Math.sin(a) * rr).toFixed(1), r: 1.3, fill: "#fff" }, speck); }
  mk("ellipse", { rx: 19, ry: 6, fill: "none", stroke: "#D4F55A", "stroke-width": 2 }, body);
  mk("rect", { x: -8, y: -6, width: 16, height: 8, rx: 4, fill: "#0F1020" }, body);
  mk("circle", { cx: -3.5, cy: -2, r: 1.8, fill: "none", stroke: "#D4F55A", "stroke-width": 1.2 }, body);
  mk("circle", { cx: 3.5, cy: -2, r: 1.8, fill: "none", stroke: "#D4F55A", "stroke-width": 1.2 }, body);

  // camera frame
  const frameG = svg.querySelector("#frame");
  const frame = mk("rect", { fill: "#3A7D44", "fill-opacity": ".12", stroke: "#4CAF50", "stroke-width": 3, rx: 14 }, frameG);
  const frameLabel = mk("text", { "font-family": "Inter, system-ui, sans-serif", "font-size": 12, "font-weight": 600, fill: "#7BD389" }, frameG);

  // state
  const path = model.path, N = path.length - 1;
  let pos = 0, view = "desktop", follow = true, anim = null;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const posXY = p => {
    const a = Math.floor(p), b = Math.min(N, a + 1), t = p - a;
    const A = iso(path[a][0] + .5, path[a][1] + .5), B = iso(path[b][0] + .5, path[b][1] + .5);
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  };
  const zoneIndexAt = p => { let k = 0; model.stopIndex.forEach((s, n) => { if (p >= s - 0.001) k = n; }); return k; };

  const slider = $("scroll"), scrollOut = $("scrollOut");
  slider.max = String(N * 10);
  const chips = [...document.querySelectorAll("[data-goto]")];
  let shownZone = -1;

  function render() {
    const [x, y] = posXY(pos);
    shadow.setAttribute("cx", x.toFixed(1)); shadow.setAttribute("cy", (y + 2).toFixed(1));
    body.setAttribute("transform", `translate(${x.toFixed(1)} ${(y - 14).toFixed(1)})`);
    speck.setAttribute("transform", `rotate(${(pos * 90) % 360})`);
    const cam = root.WORLD.camera[view];
    frame.setAttribute("x", (x - cam.w / 2).toFixed(1)); frame.setAttribute("y", (y - cam.h / 2).toFixed(1));
    frame.setAttribute("width", cam.w); frame.setAttribute("height", cam.h);
    frameLabel.setAttribute("x", (x - cam.w / 2 + 14).toFixed(1)); frameLabel.setAttribute("y", (y - cam.h / 2 + 22).toFixed(1));
    frameLabel.textContent = cam.label;
    slider.value = String(Math.round(pos * 10));
    const pct = Math.round(pos / N * 100);
    scrollOut.textContent = pct + "% down the page";
    const zi = zoneIndexAt(pos);
    if (zi !== shownZone) { shownZone = zi; showZone(zi); }
    if (follow) keepInView(x, y);
  }
  function keepInView(x, y) {
    const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, s = r.width / vb.width;
    const top = mapEl.scrollTop, h = mapEl.clientHeight, yy = y * s;
    if (yy < top + h * 0.3 || yy > top + h * 0.7) mapEl.scrollTop = yy - h / 2;
  }

  function showZone(k) {
    const z = model.zones[k].z;
    chips.forEach((c, n) => c.setAttribute("aria-current", String(n === k)));
    $("zn").textContent = z.n + ". " + z.name;
    const fill = (id, arr) => { const ul = $(id); ul.replaceChildren(...arr.map(t => { const li = document.createElement("li"); li.textContent = t; return li; })); };
    fill("zcontent", z.content);
    fill("zobjects", z.elements.map(e => e.label + (e.kind === "pad" ? " (floor tile)" : "")));
    $("zball").textContent = z.ball;
    $("zcamera").textContent = z.camera;
    $("zmobile").textContent = z.mobile;
    svg.querySelectorAll(".obj").forEach(o => o.style.opacity = o.dataset.zone === z.id ? "1" : ".55");
  }

  // animation along the path
  function animateTo(target, opts = {}) {
    cancelAnimationFrame(anim && anim.raf); anim = null;
    target = Math.max(0, Math.min(N, target));
    if (reduce) { pos = target; render(); opts.done && opts.done(); return; }
    const speed = root.WORLD.movement.rollSpeedTilesPerSec;
    let dur = Math.abs(target - pos) / speed;
    if (opts.capped) dur = Math.min(dur, root.WORLD.movement.maxRollSeconds);
    const from = pos, t0 = performance.now();
    anim = {};
    const step = now => {
      const t = dur ? Math.min(1, (now - t0) / (dur * 1000)) : 1;
      const e = opts.capped ? (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) : t;
      pos = from + (target - from) * e; render();
      if (t < 1) anim.raf = requestAnimationFrame(step); else { anim = null; opts.done && opts.done(); }
    };
    anim.raf = requestAnimationFrame(step);
  }
  function stopTour() { touring = false; $("play").textContent = "Play the tour"; $("play").setAttribute("aria-pressed", "false"); }
  let touring = false;
  function tour() {
    if (!touring) return;
    const next = model.stopIndex.find(s => s > pos + 0.01);
    const end = next === undefined ? N : next;
    // roll to the next stop, then through that zone's moves, then pause
    animateTo(end, { done: () => { if (!touring) return; if (end >= N) { stopTour(); return; } setTimeout(tour, reduce ? 1200 : 700); } });
  }

  // controls
  slider.addEventListener("input", () => { stopTour(); cancelAnimationFrame(anim && anim.raf); anim = null; pos = Number(slider.value) / 10; render(); });
  chips.forEach((c, k) => c.addEventListener("click", () => { stopTour(); animateTo(model.stopIndex[k], { capped: true }); }));
  $("play").addEventListener("click", () => {
    if (touring) { stopTour(); cancelAnimationFrame(anim && anim.raf); anim = null; return; }
    if (pos >= N - 0.01) pos = 0;
    touring = true; $("play").textContent = "Pause"; $("play").setAttribute("aria-pressed", "true"); tour();
  });
  $("prev").addEventListener("click", () => { stopTour(); const k = zoneIndexAt(pos - 0.01); const s = model.stopIndex[k]; animateTo(s < pos - 0.01 ? s : model.stopIndex[Math.max(0, k - 1)], { capped: true }); });
  $("next").addEventListener("click", () => { stopTour(); const s = model.stopIndex.find(x => x > pos + 0.01); animateTo(s === undefined ? N : s, { capped: true }); });
  document.querySelectorAll("[name=view]").forEach(r => r.addEventListener("change", () => { view = r.value; render(); }));
  $("follow").addEventListener("change", e => { follow = e.target.checked; render(); });
  new ResizeObserver(() => render()).observe(mapEl);
  render();
})(typeof window !== "undefined" ? window : globalThis);
