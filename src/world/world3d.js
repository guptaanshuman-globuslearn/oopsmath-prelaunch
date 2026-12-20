/*
  The 3D tile world: tiles, objects, the character, the camera, movement and effects.
  The page (src/site/home.js) drives it: setProgress() from page scroll, detour()/walkTo() for in-zone moves,
  fx.* for each zone's reactions, and onPick for clicks in the world.

  Rendering is on demand: full frame rate while anything moves, about 30 fps for idle life, nothing when the
  tab is hidden. Pixel ratio steps down on slow devices.
*/
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeKit } from "./kit.js";
import { makeBuilders } from "./objects.js";
import { createCharacter } from "./character.js";
import { createCamera } from "./camera.js";
import { createInteraction } from "./interaction.js";

export function createWorld(canvas, model, theme, opts) {
  const T = THREE;
  const reduce = !!opts.reduceMotion;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene();
  const kit = makeKit(theme);
  const { std, shadowMesh } = kit;

  /* light: soft and even; intensities are for three's physically based lighting */
  scene.add(new T.HemisphereLight(0xffffff, new T.Color(theme.ground), 2.3));
  const sun = new T.DirectionalLight(0xffffff, 1.9); sun.position.set(-5, 12, 7); scene.add(sun);
  const fill = new T.DirectionalLight(new T.Color(theme.brandPale), .8); fill.position.set(9, 5, -6); scene.add(fill);
  const pmrem = new T.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  /* tiles: thin glossy slabs. The top is a soft gradient (deeper colour in the middle, paler toward the edge),
     the sides are bright white with a faint shimmer, and a fine light line traces each edge.
     Colours: zone tiles light blue, bridges (road between zones) aqua, blended over a few tiles where a
     bridge meets a zone; the tile under the ball turns deeper blue and the colour follows it smoothly. */
  const TH = .07, TOP = TH + .002;
  const cellList = [...model.cells.values()];
  const tileMat = new T.MeshPhysicalMaterial({
    color: 0xffffff, roughness: .28, metalness: 0, clearcoat: 1, clearcoatRoughness: .08,
    envMap, envMapIntensity: .7
  });
  const glass = {
    uHalf: { value: .47 }, uRadius: { value: .07 }, uTop: { value: TH },  // tile shape
    uPale: { value: .5 },        // how much paler the top gets toward its edge (0..1)
    uEdge: { value: .55 },        // the fine light line along the top edge
    uShimmer: { value: .22 },     // colour shimmer on the white sides
    uGloss: { value: .1 }         // the soft gloss streak across the top
  };
  tileMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, glass);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTileLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTileLocal = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vTileLocal;
uniform float uHalf, uRadius, uTop, uPale, uEdge, uShimmer, uGloss;
vec3 tileTopCol; float tileIsTop;
float tileDist() { // signed distance to the tile outline: about -uHalf in the middle, 0 at the top face's edge
  vec2 q = abs(vTileLocal.xz) - vec2(uHalf - uRadius);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float d = tileDist();
  float isTop = step(uTop - 0.004, vTileLocal.y);
  vec3 tint = diffuseColor.rgb;
  // a soft round cloud of colour in the middle, paling toward the edge
  float core = 1.0 - smoothstep(0.05, 1.0, length(vTileLocal.xz) / (uHalf * 1.3));
  core = min(core, smoothstep(0.0, -0.1, d) * 0.4 + 0.6);
  vec3 topCol = mix(mix(tint, vec3(1.0), uPale), tint, pow(core, 0.7));
  float k = (vTileLocal.x - vTileLocal.z) * 1.4;
  vec3 shimmer = 0.5 + 0.5 * cos(6.2832 * (k + vec3(0.0, 0.33, 0.67)));
  vec3 sideCol = mix(mix(vec3(1.0), tint, 0.18), shimmer, uShimmer);
  diffuseColor.rgb = mix(sideCol, topCol, isTop);
  tileTopCol = topCol; tileIsTop = isTop;
}`)
      .replace("#include <opaque_fragment>", `
{
  float d = tileDist();
  float isTop = tileIsTop;
  float edge = smoothstep(-0.035, -0.004, d) * isTop;
  // the top shows its colours as painted (the scene's bright light would wash pale tints to white),
  // plus a soft diagonal gloss streak
  float gloss = smoothstep(0.12, -0.5, vTileLocal.x + vTileLocal.z) * smoothstep(-0.95, -0.3, vTileLocal.x + vTileLocal.z);
  outgoingLight = mix(outgoingLight, tileTopCol * 1.02 + vec3(uGloss * gloss), isTop);
  float fres = pow(1.0 - saturate(abs(dot(normal, geometryViewDir))), 3.0);
  outgoingLight = mix(outgoingLight, vec3(1.0), edge * uEdge);
  outgoingLight += vec3(0.85, 0.92, 1.0) * fres * 0.25;
}
#include <opaque_fragment>`);
  };
  const tiles = new T.InstancedMesh(kit.slabGeo(.94, .94, TH, glass.uRadius.value), tileMat, cellList.length);
  tiles.renderOrder = -2;
  const m4 = new T.Matrix4(), col = new T.Color();
  const tileIndex = new Map();
  const zoneCol = new T.Color(theme.tile), bridgeCol = new T.Color(theme.road), underCol = new T.Color(theme.underBall);
  const half = model.world.zoneSize / 2;
  // how far each bridge tile is from the nearest zone tile, for the colour blend
  const zoneCells = cellList.filter(c => c.zone);
  const baseCol = cellList.map(c => {
    if (c.zone) return zoneCol.clone();
    let d = Infinity; for (const z of zoneCells) { const e = Math.hypot(z.i - c.i, z.j - c.j); if (e < d) d = e; }
    const t = Math.min(1, Math.max(0, (d - .5) / 3)); return zoneCol.clone().lerp(bridgeCol, t * t * (3 - 2 * t));
  });
  cellList.forEach((c, k) => {
    m4.makeTranslation(c.i + .5, 0, c.j + .5); tiles.setMatrixAt(k, m4);
    tiles.setColorAt(k, baseCol[k]); tileIndex.set(c.i + "," + c.j, k);
  });
  scene.add(tiles);
  // the tile under the ball: weight falls off with distance from the ball, so it changes smoothly as it rolls
  let lit = new Map(), lastBX = NaN, lastBZ = NaN;
  function lightUnderBall(x, z) {
    if (Math.abs(x - lastBX) + Math.abs(z - lastBZ) < 1e-4) return;
    lastBX = x; lastBZ = z;
    const next = new Map();
    for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) for (let j = Math.floor(z) - 1; j <= Math.floor(z) + 1; j++) {
      const k = tileIndex.get(i + "," + j); if (k == null) continue;
      const u = Math.min(1, Math.max(0, (Math.hypot(i + .5 - x, j + .5 - z) - .22) / .72));
      const w = 1 - u * u * (3 - 2 * u); if (w > .001) next.set(k, w);
    }
    lit.forEach((w, k) => { if (!next.has(k)) tiles.setColorAt(k, baseCol[k]); });
    next.forEach((w, k) => tiles.setColorAt(k, col.copy(baseCol[k]).lerp(underCol, w)));
    lit = next; tiles.instanceColor.needsUpdate = true;
  }
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    const g = x.createRadialGradient(128, 128, 6, 128, 128, 126);
    const a = new T.Color(theme.glow), b = new T.Color(theme.glow2), rgb = (cc, al) => `rgba(${Math.round(cc.r * 255)},${Math.round(cc.g * 255)},${Math.round(cc.b * 255)},${al})`;
    a.convertLinearToSRGB(); b.convertLinearToSRGB();
    g.addColorStop(0, rgb(a, .45)); g.addColorStop(.45, rgb(b, .2)); g.addColorStop(1, rgb(b, 0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const glowMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false });
  model.zones.forEach(zz => {
    const s = new T.Mesh(new T.PlaneGeometry(1, 1), glowMat); s.rotation.x = -Math.PI / 2;
    s.scale.set(model.world.zoneSize * 2, model.world.zoneSize * 2, 1);
    s.position.set(zz.i0 + half, -.35, zz.j0 + half); s.renderOrder = -3; scene.add(s);
  });

  /* objects */
  const objects = {};   // by zone id, then by label
  const animated = [];
  const build = makeBuilders(kit, { brandName: opts.brandName, reduceMotion: reduce });
  model.blocks.forEach(b => {
    const H = Math.max(.05, b.h / 40);
    const f = build[b.kind] || ((bb, h) => kit.slab(bb.w * .8, bb.d * .8, h, .08, std(theme.white)));
    const g = f(b, H, b);
    g.position.set(b.gi + b.w / 2, TOP, b.gj + b.d / 2); scene.add(g);
    Object.assign(g.userData, { block: b, H, baseY: TOP });
    (objects[b.zone] = objects[b.zone] || {})[b.label] = g;
    if (g.userData.update) animated.push(g);
    const s = shadowMesh(Math.max(b.w, b.d) * 1.4); s.position.set(b.gi + b.w / 2, TOP + .003, b.gj + b.d / 2); scene.add(s);
  });

  /* the character */
  const ch = createCharacter(kit, { reduceMotion: reduce, envMap });
  scene.add(ch.root);
  const ballShadow = shadowMesh(.9, 1); scene.add(ballShadow);

  /* movement */
  const road = model.roadPath, NR = road.length - 1;
  const cellPos = c => new T.Vector3(c[0] + .5, TOP, c[1] + .5);
  const roadAt = p => { p = Math.max(0, Math.min(NR, p)); const a = Math.floor(p), b = Math.min(NR, a + 1), t = p - a; return cellPos(road[a]).lerp(cellPos(road[b]), t); };
  let roadP = opts.startProgress || 0, roadTarget = roadP;
  let detour = null;       // { cells, i, done, returning, originP, trail, onReach, pending }
  ch.root.position.copy(roadAt(roadP));

  function setProgress(p) { roadTarget = Math.max(0, Math.min(NR, p)); invalidate(); }
  function detourTo(waypoints, onReach) {
    onReach = onReach || {};
    invalidate();
    if (detour && (!detour.done || detour.returning)) { detour.pending = [waypoints, onReach]; return; }
    let from, trail, originP;
    if (detour && detour.done) { trail = detour.trail; from = trail[trail.length - 1]; originP = detour.originP; }
    else { originP = Math.round(roadP); from = road[originP]; trail = [from]; }
    const cells = [], cb = {};
    let cur = from;
    waypoints.forEach((w, k) => {
      const seg = (cur[0] === w[0] && cur[1] === w[1]) ? [] : model.route(cur, w);
      if (!seg.length) { if (onReach[k]) onReach[k](); return; }
      seg.forEach(c => cells.push(c));
      if (onReach[k]) cb[cells.length - 1] = onReach[k];
      cur = w;
    });
    detour = { cells, i: 0, done: !cells.length, returning: false, originP, trail, onReach: cb };
    if (reduce && cells.length) { cells.forEach((c, k) => { trail.push(c); cb[k] && cb[k](); }); ch.root.position.copy(cellPos(cells[cells.length - 1])); detour.i = cells.length; detour.done = true; }
  }
  const ballCell = () => detour && detour.done ? detour.trail[detour.trail.length - 1].slice() : detour ? null : road[Math.round(roadP)].slice();
  const local = (zoneId, c) => { const zz = model.zones.find(z => z.z.id === zoneId); return [zz.i0 + c[0], zz.j0 + c[1]]; };
  const blockCell = (zoneId, label) => { const g = objects[zoneId] && objects[zoneId][label]; const b = g.userData.block; return [b.gi, b.gj]; };
  function standFor(cell, prefer) {
    // the free tile next to an object, preferring the side facing the camera
    const from = prefer || ballCell() || road[Math.round(roadP)];
    let best = null, bestD = Infinity;
    for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1]]) {
      const c = [cell[0] + di, cell[1] + dj]; if (!model.walkable(c)) continue;
      const d = (c[0] === from[0] && c[1] === from[1]) ? 0 : model.route(from, c).length || 999;
      if (d < bestD) { best = c; bestD = d; }
    }
    return best || cell;
  }

  /* camera */
  const camera = createCamera(model, { reduceMotion: reduce });
  let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, 2);
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 2, dpr || 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    camera.resize(W, H); invalidate();
  }
  camera.snapTo(ch.root.position);

  /* tweens */
  const tweens = [];
  const tween = (dur, fn, done) => { if (reduce) { fn(1); done && done(); return; } tweens.push({ t: 0, dur, fn, done }); invalidate(); };
  const ease = u => 1 - Math.pow(1 - u, 3);

  /* effects used by the page */
  const obj = (z, l) => objects[z] && objects[z][l];
  const fx = {
    padColor(zoneId, label, c) { const g = obj(zoneId, label); if (g && g.userData.pad) { g.userData.pad.material.color.set(c in theme ? theme[c] : c); invalidate(); } },
    padReset(zoneId, label) { const g = obj(zoneId, label); if (g && g.userData.pad) { g.userData.pad.material.color.set(g.userData.baseColor); invalidate(); } },
    flipCard() { const g = obj("trick", "Trick card (flips)"); if (!g) return; const p = g.userData.pivot; if (p.rotation.y > 1) return; tween(.7, u => { p.rotation.y = Math.PI * ease(u); }); },
    consoleOn() { const g = obj("hero", "Waitlist console"); if (g) { g.userData.screen.material.color.set(theme.trick); g.userData.screen.material.emissive.set(theme.trick).multiplyScalar(.25); invalidate(); } },
    scanner(on) { const g = obj("snap", "Scanner arch (camera)"); if (g) { g.userData.light.material.opacity = on ? .85 : 0; invalidate(); } },
    grow(zoneId, label) {
      const list = label ? [obj(zoneId, label)] : Object.values(objects[zoneId] || {});
      list.forEach((g, n) => { const c = g && g.userData.grow; if (c && c.scale.y < .9) { const from = c.scale.y; setTimeout(() => tween(.6, u => { c.scale.y = from + (1 - from) * ease(u); }), reduce ? 0 : n * 180); } });
    },
    bounce(zoneId, label) { const g = obj(zoneId, label); if (!g) return; tween(.45, u => { g.userData.fxY = Math.sin(u * Math.PI) * .25; g.position.y = g.userData.baseY + (g.userData.hoverLift || 0) + g.userData.fxY; }, () => { g.userData.fxY = 0; }); },
    raiseFlag() { const g = obj("footer", "Waitlist flag"); if (!g) return; const f = g.userData.flag, from = f.position.y, to = g.userData.flagTop; tween(1, u => { f.position.y = from + (to - from) * ease(u); }); },
    turnCard(label) { const g = obj("builders", label); if (!g) return; tween(.6, u => { g.rotation.y = Math.PI / 4 + Math.PI * 2 * ease(u); }); },
    stopwatch() { const g = obj("why", "Stopwatch"); if (g) { g.userData.sweep = reduce ? 0 : 3; if (reduce) g.userData.hand.rotation.z = 0; invalidate(); } },
    openBook(zoneId, label) { const g = obj(zoneId, label); if (!g || !g.userData.cover) return; const c = g.userData.cover, y0 = c.position.y; tween(.8, u => { c.position.y = y0 + Math.sin(u * Math.PI) * .18; c.rotation.z = Math.sin(u * Math.PI) * .5; }); },
    hop() { ch.hop(); invalidate(); },
    spin() { ch.spin(); invalidate(); },
    shake() { ch.shake(); invalidate(); },
    mood(m, d) { ch.mood(m, d); invalidate(); },
    lookAt(zoneId, label) { const g = obj(zoneId, label); if (g) { ch.lookAt(g.position); invalidate(); } }
  };

  /* input */
  let activeZone = model.zones[0].z.id;
  const api = {};
  const interaction = createInteraction({
    canvas, camera, scene, model, tiles, objects, ball: ch, kit,
    cellOfInstance: k => [cellList[k].i, cellList[k].j],
    getActiveZone: () => activeZone,
    zoneName: id => (model.zones.find(z => z.z.id === id) || { z: { name: id } }).z.name,
    onPick: p => { api.onPick && api.onPick(p); invalidate(); },
    onDrive: d => { api.onDrive && api.onDrive(d); invalidate(); },
    onDriveMode: on => { api.onDriveMode && api.onDriveMode(on); },
    onHoverBall: on => { if (on) ch.mood("happy", .8); },
    invalidate: () => invalidate()
  });

  /* loop */
  let running = true, raf = 0, needs = true, lastRender = 0, t = 0;
  let intro = reduce ? null : { t: 0 };
  let slow = 0, frameEma = 16;
  // idle life rate: ~30 fps, ~20 fps on touch devices to save battery
  const idleMs = matchMedia("(pointer: coarse)").matches ? 50 : 33;
  function invalidate() { needs = true; if (running && !raf) raf = requestAnimationFrame(frame); }
  const tmp = new T.Vector3(), camTarget = new T.Vector3();

  function step(dt) {
    let moving = false;
    if (detour && !detour.returning && Math.abs(roadTarget - detour.originP) > .6) {
      // the visitor scrolled away: go back the way we came, then follow the road
      detour.returning = true; detour.cells = detour.trail.slice(0, -1).reverse().concat([road[Math.round(roadP)]]); detour.i = 0; detour.done = false;
    }
    if (detour && !detour.done) {
      const tgt = cellPos(detour.cells[detour.i]);
      moving = true;
      let arrived;
      if (reduce) { ch.root.position.x = tgt.x; ch.root.position.z = tgt.z; arrived = true; }
      else {
        tmp.subVectors(tgt, ch.root.position); tmp.y = 0;
        const d = tmp.length(), s = Math.min(d, (detour.returning ? 9 : 4.5) * dt);
        if (d > 1e-5) { tmp.multiplyScalar(s / d); ch.root.position.add(tmp); ch.rollBy(tmp); }
        arrived = d - s < 1e-4;
      }
      if (arrived) {
        if (!detour.returning) { detour.trail.push(detour.cells[detour.i]); const f = detour.onReach[detour.i]; f && f(); }
        detour.i++;
        if (detour.i >= detour.cells.length) {
          if (detour.returning) { const pend = detour.pending; detour = null; if (pend) detourTo(pend[0], pend[1]); }
          else { detour.done = true; const pend = detour.pending; if (pend) { detour.pending = null; detourTo(pend[0], pend[1]); } }
        }
      }
    } else if (!detour) {
      const gap = roadTarget - roadP;
      if (Math.abs(gap) > 1e-3) {
        moving = true;
        const speed = Math.max(8, Math.abs(gap) / 1.4);
        roadP = reduce ? roadTarget : roadP + Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
        const p = roadAt(roadP);
        tmp.subVectors(p, ch.root.position); tmp.y = 0;
        ch.root.position.x = p.x; ch.root.position.z = p.z; if (!reduce) ch.rollBy(tmp);
      }
    }
    return moving;
  }

  function frame(now) {
    raf = 0; if (!running) return;
    // dt drives movement (capped so a stall doesn't teleport the ball); rdt drives timelines in wall-clock time
    const rdt = Math.min((now - (frame.last || now)) / 1000, .25), dt = Math.min(rdt, .1); frame.last = now; t += rdt;
    const moving = step(dt);
    // intro: drop, squash, wake
    let lift = 0, sx = 1, sy = 1;
    if (intro) {
      intro.t += rdt; const it = intro.t;
      if (it < .9) lift = 6; else if (it < 1.35) { const u = (it - .9) / .45; lift = 6 * (1 - u * u); } else if (it < 1.75) { const u = (it - 1.35) / .4; lift = Math.sin(u * Math.PI) * .22; const sq = Math.max(0, 1 - u * 3); sx = 1 + .2 * sq; sy = 1 - .2 * sq; }
      ch.setWake((it - 1.9) / .4);
      if (it > 2.4) { intro = null; ch.mood("happy", 1.2); }
    }
    for (let k = tweens.length - 1; k >= 0; k--) { const w = tweens[k]; w.t += rdt; const u = Math.min(1, w.t / w.dur); w.fn(u); if (u >= 1) { tweens.splice(k, 1); w.done && w.done(); } }
    const chBusy = ch.update(rdt, t, { moving, lift, sx, sy });
    lightUnderBall(ch.root.position.x, ch.root.position.z);
    ballShadow.position.set(ch.root.position.x, TOP + .004, ch.root.position.z); ballShadow.scale.setScalar(.9 * Math.max(.3, 1 - (lift + ch.hopY) / 3));
    let animBusy = false;
    animated.forEach(g => { if (g.userData.update(t, rdt)) animBusy = true; });
    const hoverBusy = interaction.update(dt);
    camTarget.set(ch.root.position.x, TOP, ch.root.position.z);
    const camBusy = camera.update(rdt, camTarget, detour ? detour.originP : roadP);

    const active = needs || moving || intro || tweens.length || chBusy || animBusy || hoverBusy || camBusy;
    needs = false;
    // idle life (bob, orbit ring, flag) at ~30 fps; nothing at all under reduce motion once settled
    const idleDue = !reduce && now - lastRender > idleMs;
    if (active || idleDue) {
      const r0 = performance.now();
      renderer.render(scene, camera.cam);
      lastRender = now;
      if (active) adapt(performance.now() - r0, dt);
    }
    if (active || !reduce) raf = requestAnimationFrame(frame);
  }
  // step the pixel ratio down if frames are slow for a couple of seconds
  function adapt(cpuMs, dt) {
    frameEma = frameEma * .95 + dt * 1000 * .05;
    if (frameEma > 26 && dpr > 1) { slow += dt; if (slow > 2) { dpr = Math.max(1, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); slow = 0; frameEma = 16; } }
    else slow = 0;
  }

  function setRunning(on) { running = on; if (on) { frame.last = performance.now(); invalidate(); } else { cancelAnimationFrame(raf); raf = 0; } }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); setRunning(false); opts.onContextLost && opts.onContextLost(); });

  resize();
  addEventListener("resize", resize);
  invalidate();

  function dispose() {
    setRunning(false); removeEventListener("resize", resize); interaction.dispose();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    kit.dispose(); envMap.dispose(); pmrem.dispose(); renderer.dispose();
  }

  Object.defineProperties(api, {
    progress: { get: () => roadP },   // getters must be defined, not copied by Object.assign
    busy: { get: () => !!detour && !detour.done }
  });
  return Object.assign(api, {
    setProgress, detour: detourTo, local, blockCell, standFor, ballCell, fx, setRunning, dispose, invalidate,
    setAnchor(x, y) { camera.setAnchor(x, y); invalidate(); },
    canvasHeight: () => H,
    setActiveZone(id) { activeZone = id; interaction.refresh(); },
    walkable: c => model.walkable(c),
    zoneOf: c => model.zoneOf(c),
    setDriving: on => interaction.setDriving(on),
    roadStops: model.roadStops, roadLength: NR, objects,
    debug: { scene, character: ch, camera, renderer }
  });
}
