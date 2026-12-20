/*
  Zone 1, Hero: a close-up of what the camera shows, in the real look (light world, glossy ball),
  with the HTML layer on top and the ball's intro and interactions as a playable storyboard.
  Layout data comes from WORLD (js/world.js); timings live in HERO below.
*/
(function () {
  "use strict";
  /* tabs: World map and the zone close-ups, kept in the address as #map or #hero */
  const tabs = [...document.querySelectorAll("[data-tab]")];
  function showTab(name) {
    if (!document.getElementById("view-" + name)) name = "map";
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    document.querySelectorAll(".view").forEach(v => { v.hidden = v.id !== "view-" + name; });
    if (name === "hero" && window.OpsHero) window.OpsHero.intro();
  }
  tabs.forEach(t => t.addEventListener("click", () => { if (location.hash !== "#" + t.dataset.tab) location.hash = t.dataset.tab; else showTab(t.dataset.tab); }));
  addEventListener("hashchange", () => showTab(location.hash.slice(1)));

  const root = document.getElementById("hero-view");
  if (!root || !window.WORLD) return;
  const zone = window.WORLD.zones.find(z => z.id === "hero");
  const S = window.WORLD.zoneSize;
  const NS = "http://www.w3.org/2000/svg";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const HERO = {
    frames: {
      desktop: { w: 1280, h: 720, tw: 92, th: 46, cx: 850, cy: 400 },
      mobile: { w: 390, h: 844, tw: 50, th: 25, cx: 195, cy: 610 }
    },
    timing: { tilesIn: 700, dropAt: 900, drop: 650, eyesAt: 1650, roll: 170 },
    ctaPad: [5, 4], console: [2, 5], consoleStand: [3, 4], exit: [6, 3]
  };

  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  function rounded(pts, r) {
    let d = ""; const n = pts.length;
    for (let k = 0; k < n; k++) {
      const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n];
      const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
      const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2), rr = Math.min(r, l1 / 2, l2 / 2);
      const a = [p1[0] + v1[0] / l1 * rr, p1[1] + v1[1] / l1 * rr], b = [p1[0] + v2[0] / l2 * rr, p1[1] + v2[1] / l2 * rr];
      d += (k ? "L" : "M") + a[0].toFixed(1) + " " + a[1].toFixed(1) + "Q" + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " " + b[0].toFixed(1) + " " + b[1].toFixed(1);
    }
    return d + "Z";
  }

  const svg = root.querySelector("svg.cam");
  const stageEl = root.querySelector(".camera");
  const steps = [...root.querySelectorAll("[data-step]")];
  let view = "desktop", ball = null, cur = zone.stop.slice(), timers = [], consoleTop = null, ctaTop = null, eyes = [], raf = 0;

  function iso(F, a, b) { return [F.cx + (a - b) * F.tw / 2, F.cy + (a + b - S) * F.th / 2]; }
  function center(F, c) { return iso(F, c[0] + .5, c[1] + .5); }

  function draw() {
    clear();
    const F = HERO.frames[view];
    svg.setAttribute("viewBox", `0 0 ${F.w} ${F.h}`);
    stageEl.dataset.view = view;
    svg.replaceChildren();
    const defs = mk("defs", {}, svg);
    const g1 = mk("radialGradient", { id: "glass", cx: "35%", cy: "30%", r: "75%" }, defs);
    mk("stop", { offset: "0", "stop-color": "#C9BEFF" }, g1); mk("stop", { offset: ".55", "stop-color": "#6A4EF7" }, g1); mk("stop", { offset: "1", "stop-color": "#3A22B8" }, g1);
    const g2 = mk("radialGradient", { id: "soft", cx: "50%", cy: "50%", r: "50%" }, defs);
    mk("stop", { offset: "0", "stop-color": "#2A1A6A", "stop-opacity": ".35" }, g2); mk("stop", { offset: "1", "stop-color": "#2A1A6A", "stop-opacity": "0" }, g2);
    const bg = mk("linearGradient", { id: "sky", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    mk("stop", { offset: "0", "stop-color": "#F7F6FB" }, bg); mk("stop", { offset: "1", "stop-color": "#DEDBEA" }, bg);
    mk("rect", { width: F.w, height: F.h, fill: "url(#sky)" }, svg);

    const tilesG = mk("g", { class: "tiles" }, svg);
    const occupied = new Set();
    zone.elements.forEach(e => { if (e.kind !== "pad") for (let a = 0; a < e.size[0]; a++) for (let b = 0; b < e.size[1]; b++) occupied.add((e.at[0] + a) + "," + (e.at[1] + b)); });
    // road tiles leaving the zone toward Try a trick
    const roadCells = [[7, 3], [8, 3], [9, 3]];
    const all = [];
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) all.push([a, b, false]);
    roadCells.forEach(c => all.push([c[0], c[1], true]));
    all.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
    all.forEach(([a, b, road], n) => {
      const T = 14;
      const t = iso(F, a, b), r = iso(F, a + 1, b), bt = iso(F, a + 1, b + 1), l = iso(F, a, b + 1);
      const c = iso(F, a + .5, b + .5), k = .9;
      const ins = p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
      const tg = mk("g", { class: "tile", style: `--d:${(a + b) * 40}ms` }, tilesG);
      const R = ins(r), B = ins(bt), L = ins(l), Tt = ins(t);
      const th = F.th * .28;
      mk("path", { d: `M${R} L${B} L${B[0]},${B[1] + th} L${R[0]},${R[1] + th}Z`, fill: "#CFCADF" }, tg);
      mk("path", { d: `M${B} L${L} L${L[0]},${L[1] + th} L${B[0]},${B[1] + th}Z`, fill: "#E2DEEC" }, tg);
      mk("path", { d: rounded([Tt, R, B, L], F.tw * .12), fill: road ? "#F3FCD0" : "#FFFFFF", stroke: road ? "#C9E86A" : "#ECE9F4", "stroke-width": 1 }, tg);
    });

    const objs = mk("g", {}, svg);
    const list = zone.elements.slice().sort((p, q) => (p.at[0] + p.at[1] + p.size[0] + p.size[1]) - (q.at[0] + q.at[1] + q.size[0] + q.size[1]));
    list.forEach(e => {
      const H = e.h * (F.th / 32) * 1.15;
      const t = iso(F, e.at[0], e.at[1]), r = iso(F, e.at[0] + e.size[0], e.at[1]), b = iso(F, e.at[0] + e.size[0], e.at[1] + e.size[1]), l = iso(F, e.at[0], e.at[1] + e.size[1]);
      const c = [(t[0] + b[0]) / 2, (t[1] + b[1]) / 2], k = .88;
      const ins = p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
      const T = ins(t), R = ins(r), B = ins(b), L = ins(l), up = p => [p[0], p[1] - H];
      const g = mk("g", { class: "obj o-" + e.kind }, objs);
      const top = e.accent ? "#D4F55A" : e.kind === "console" ? "#5B3DF5" : "#FFFFFF";
      const sideR = e.accent ? "#A9C93A" : e.kind === "console" ? "#3D25C2" : "#D3CFE3";
      const sideL = e.accent ? "#BFDF4C" : e.kind === "console" ? "#4A2FD6" : "#E8E5F2";
      if (H > 2) {
        mk("path", { d: `M${R} L${B} L${up(B)} L${up(R)}Z`, fill: sideR }, g);
        mk("path", { d: `M${B} L${L} L${up(L)} L${up(B)}Z`, fill: sideL }, g);
      }
      const topP = mk("path", { d: rounded([up(T), up(R), up(B), up(L)], 5), fill: top }, g);
      if (e.kind === "pad") ctaTop = topP;
      if (e.kind === "console") consoleTop = topP;
      if (e.kind === "wall") {
        // the wordmark, set on the wall's front-right face
        const len = Math.hypot(R[0] - B[0], R[1] - B[1]);
        const ux = (R[0] - B[0]) / len, uy = (R[1] - B[1]) / len;
        const fs = Math.min(H * .5, len / 6.2);
        const tx = mk("text", { transform: `matrix(${ux.toFixed(4)},${uy.toFixed(4)},0,1,${B[0].toFixed(1)},${(B[1] - H * .22).toFixed(1)})`, x: len * .1, y: 0, "font-family": "Archivo, Inter, sans-serif", "font-weight": 900, "font-size": fs.toFixed(1), fill: "#5B3DF5", "font-stretch": "118%", class: "bn" }, g);
        tx.textContent = "OopsMath";
      }
      if (e.kind === "console") {
        const s = mk("path", { d: rounded([up(T), up(R), up(B), up(L)].map(p => [p[0] + (c[0] - p[0]) * .25, p[1] - 1 + (c[1] - H - p[1]) * .25]), 3), fill: "#211A4D", class: "screen" }, g);
        consoleTop = s;
      }
      if (e.kind === "post") {
        const p = up([(T[0] + B[0]) / 2, (T[1] + B[1]) / 2]);
        mk("rect", { x: p[0] - F.tw * .35, y: p[1] - F.th * .9, width: F.tw * .7, height: F.th * .55, rx: 6, fill: "#0F1020" }, g);
        const st = mk("text", { x: p[0], y: p[1] - F.th * .53, "text-anchor": "middle", "font-family": "Inter, sans-serif", "font-weight": 700, "font-size": (F.th * .26).toFixed(1), fill: "#D4F55A" }, g);
        st.textContent = "2 Try a trick";
      }
    });

    // the ball
    const R = F.tw * .3;
    ball = { F, R, g: mk("g", { class: "ball" }, svg) };
    ball.shadow = mk("ellipse", { rx: R * 1.05, ry: R * .42, fill: "url(#soft)" }, ball.g);
    ball.body = mk("g", {}, ball.g);
    const shell = mk("g", {}, ball.body);
    mk("circle", { r: R, fill: "url(#glass)" }, shell);
    ball.speck = mk("g", {}, shell);
    for (let k = 0; k < 14; k++) { const a = k * 2.39996, rr = R * (.2 + (k % 5) * .15); mk("circle", { cx: (Math.cos(a) * rr).toFixed(1), cy: (Math.sin(a) * rr).toFixed(1), r: (R * .045).toFixed(2), fill: "#fff", "fill-opacity": ".85" }, ball.speck); }
    mk("ellipse", { cx: -R * .35, cy: -R * .45, rx: R * .28, ry: R * .16, fill: "#fff", "fill-opacity": ".55", transform: "rotate(-30)" }, shell);
    mk("rect", { x: -R * .55, y: -R * .32, width: R * 1.1, height: R * .5, rx: R * .25, fill: "#0F1020" }, ball.body);
    eyes = [-1, 1].map(s => mk("circle", { cx: s * R * .22, cy: -R * .07, r: R * .11, fill: "none", stroke: "#D4F55A", "stroke-width": R * .06, class: "eye" }, ball.body));
    ball.ring = mk("ellipse", { rx: R * 1.3, ry: R * .38, fill: "none", stroke: "#D4F55A", "stroke-width": R * .07, "stroke-opacity": ".95" }, ball.body);
    cur = zone.stop.slice();
    place(center(F, cur), 0, 1, 1);
  }

  let roll = 0;
  function place(p, lift, sx, sy) {
    const F = ball.F, R = ball.R;
    ball.shadow.setAttribute("cx", p[0].toFixed(1)); ball.shadow.setAttribute("cy", (p[1] + 2).toFixed(1));
    const sc = Math.max(.35, 1 - lift / 420);
    ball.shadow.setAttribute("transform", `translate(${p[0]} ${p[1]}) scale(${sc}) translate(${-p[0]} ${-p[1]})`);
    ball.body.setAttribute("transform", `translate(${p[0].toFixed(1)} ${(p[1] - R * sy - lift).toFixed(1)}) scale(${sx} ${sy})`);
    ball.speck.setAttribute("transform", `rotate(${roll.toFixed(1)})`);
  }
  function setEyes(on) { eyes.forEach(e => e.setAttribute("stroke-opacity", on ? "1" : "0")); ball.ring.setAttribute("stroke-opacity", on ? ".95" : "0"); }
  function clear() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); }
  const later = (ms, f) => timers.push(setTimeout(f, reduce ? 0 : ms));
  function mark(n) { steps.forEach(s => s.classList.toggle("on", s.dataset.step === String(n))); }

  function tween(ms, f, done) {
    if (reduce) { f(1); done && done(); return; }
    const t0 = performance.now();
    const fr = now => { const t = Math.min(1, (now - t0) / ms); f(t); if (t < 1) raf = requestAnimationFrame(fr); else done && done(); };
    raf = requestAnimationFrame(fr);
  }
  function rollPath(cells, done) {
    const F = ball.F;
    const go = k => {
      if (k >= cells.length) { done && done(); return; }
      const a = center(F, cur), b = center(F, cells[k]);
      const dir = Math.sign((b[0] - a[0]) || 1);
      tween(HERO.timing.roll, t => { roll += dir * 6; place([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], Math.abs(Math.sin(t * Math.PI)) * 3, 1, 1); }, () => { cur = cells[k]; go(k + 1); });
    };
    go(0);
  }
  const manhattan = (from, to) => { const out = []; let [a, b] = from; while (a !== to[0]) { a += Math.sign(to[0] - a); out.push([a, b]); } while (b !== to[1]) { b += Math.sign(to[1] - b); out.push([a, b]); } return out; };

  /* storyboard */
  function intro() {
    draw();
    const F = ball.F, home = center(F, cur);
    stageEl.classList.remove("in"); void stageEl.offsetWidth; stageEl.classList.add("in");
    mark(1); setEyes(false); place(home, 900, 1, 1);
    later(HERO.timing.dropAt, () => {
      mark(2);
      tween(HERO.timing.drop, t => {
        const e = t < .72 ? Math.pow(t / .72, 2) : 1;
        let lift = 900 * (1 - e), sx = 1, sy = 1;
        if (t >= .72) { const u = (t - .72) / .28; lift = Math.sin(u * Math.PI) * 26; const sq = Math.max(0, 1 - u * 3); sx = 1 + .18 * sq; sy = 1 - .18 * sq; }
        place(home, lift, sx, sy);
      }, () => later(250, () => { mark(3); setEyes(true); idle(); }));
    });
  }
  function idle() {
    if (reduce) return;
    const F = ball.F, home = center(F, cur), t0 = performance.now();
    const fr = now => { const t = (now - t0) / 1000; place(home, Math.abs(Math.sin(t * 2.2)) * 4, 1, 1); ball.ring.setAttribute("transform", `rotate(${Math.sin(t * .8) * 8})`); raf = requestAnimationFrame(fr); };
    raf = requestAnimationFrame(fr);
  }
  function stopIdle() { cancelAnimationFrame(raf); }
  function toCta() { clear(); mark(4); ctaTop && ctaTop.setAttribute("fill", "#C6EE3A"); rollPath(manhattan(cur, HERO.ctaPad), () => idle()); }
  function backHome() { if (cur[0] === zone.stop[0] && cur[1] === zone.stop[1]) return; clear(); ctaTop && ctaTop.setAttribute("fill", "#D4F55A"); mark(3); rollPath(manhattan(cur, zone.stop).length ? reverseHome() : [], () => idle()); }
  function reverseHome() { const p = []; let [a, b] = cur; while (b !== zone.stop[1]) { b += Math.sign(zone.stop[1] - b); p.push([a, b]); } while (a !== zone.stop[0]) { a += Math.sign(zone.stop[0] - a); p.push([a, b]); } return p; }
  function leave() { clear(); mark(5); const path = manhattan(cur, HERO.exit).concat([[7, 3], [8, 3], [9, 3]]); rollPath(path, () => { const n = root.querySelector(".next-note"); n.hidden = false; }); }
  function join() {
    clear(); mark(6);
    const p = reverseHome().concat(manhattan(zone.stop, HERO.consoleStand));
    cur = cur.slice();
    rollPath(p, () => {
      consoleTop && consoleTop.setAttribute("fill", "#D4F55A");
      const F = ball.F, home = center(F, cur);
      tween(520, t => place(home, Math.sin(t * Math.PI) * 30, 1, 1), () => idle());
    });
  }

  // pointer: eyes follow the cursor on desktop
  stageEl.addEventListener("pointermove", ev => {
    if (!ball || ev.pointerType !== "mouse") return;
    const r = svg.getBoundingClientRect(), F = ball.F;
    const bx = r.left + center(F, cur)[0] / F.w * r.width, by = r.top + (center(F, cur)[1] - ball.R) / F.h * r.height;
    const a = Math.atan2(ev.clientY - by, ev.clientX - bx), d = ball.R * .05;
    eyes.forEach((e, k) => e.setAttribute("transform", `translate(${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)})`));
  });

  // controls inside the camera mock
  const cta = root.querySelector(".m-cta");
  cta.addEventListener("pointerenter", toCta); cta.addEventListener("focus", toCta);
  cta.addEventListener("pointerleave", backHome); cta.addEventListener("blur", backHome);
  cta.addEventListener("click", leave);
  root.querySelector(".m-form").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.currentTarget, inp = f.querySelector("input"), out = root.querySelector(".m-joined");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim())) { f.querySelector(".m-err").textContent = "That email looks incomplete."; inp.focus(); return; }
    f.querySelector(".m-err").textContent = ""; f.hidden = true; out.hidden = false; join();
  });
  root.querySelector("#replay").addEventListener("click", () => {
    root.querySelector(".m-form").hidden = false; root.querySelector(".m-joined").hidden = true; root.querySelector(".next-note").hidden = true; intro();
  });
  root.querySelectorAll("[name=hview]").forEach(r => r.addEventListener("change", () => { view = r.value; intro(); }));
  steps.forEach(s => s.addEventListener("click", () => {
    const n = s.dataset.step;
    if (n === "1" || n === "2" || n === "3") intro(); else if (n === "4") toCta(); else if (n === "5") leave(); else if (n === "6") join();
  }));

  window.OpsHero = { intro };
  showTab(location.hash.slice(1) || "map");
})();
