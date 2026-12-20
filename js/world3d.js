/*
  The 3D tile world: tiles, objects, the ball, the camera and how the ball moves.
  It draws from the same model as the blueprint (js/world.js + js/world-model.js).
  site.js drives it: setProgress() from page scroll, detour() for in-zone moves, and the effects below.
*/
(function () {
  "use strict";

  function create(canvas, model, opts) {
    const T = window.THREE;
    const reduce = !!opts.reduceMotion;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    const scene = new T.Scene();
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

    scene.add(new T.HemisphereLight(0xffffff, 0xcac5de, 1.0));
    const sun = new T.DirectionalLight(0xffffff, 0.7); sun.position.set(-5, 12, 7); scene.add(sun);
    const fill = new T.DirectionalLight(0xe9e4ff, 0.3); fill.position.set(9, 5, -6); scene.add(fill);

    const C = { ink: 0x0F1020, violet: 0x5B3DF5, violet7: 0x4A2FD6, violet3: 0xA898FF, lime: 0xD4F55A, white: 0xFFFFFF, lav: 0xE2DCFF, tile: 0xFDFCFF, road: 0xF3FCD0, side: 0xDAD6E8, ok: 0x2FA36B, bad: 0xE0554A, screen: 0x211A4D, stone: 0xC9C6D6 };
    const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: 0 }, o || {}));

    function roundedRect(w, h, r) {
      const s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    }
    function slabGeo(w, d, h, r) {
      const bev = Math.min(.04, h / 3);
      const g = new T.ExtrudeGeometry(roundedRect(w, d, Math.min(r, w / 2 - .01, d / 2 - .01)), { depth: Math.max(.001, h - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
      g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return g;
    }
    const slab = (w, d, h, r, mat) => new T.Mesh(slabGeo(w, d, h, r), mat);
    function textTex(text, o) {
      o = Object.assign({ w: 512, h: 128, bg: null, fg: "#0F1020", font: "900 88px Archivo, Inter, sans-serif" }, o);
      const c = document.createElement("canvas"); c.width = o.w; c.height = o.h; const x = c.getContext("2d");
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, o.w, o.h); }
      x.fillStyle = o.fg; x.font = o.font; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, o.w / 2, o.h / 2 + 4);
      const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
    }
    function blobTex() { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(42,26,106,.40)"); g.addColorStop(1, "rgba(42,26,106,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }
    const blob = blobTex();
    const shadowMesh = s => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };

    /* tiles */
    const TH = .12, TOP = TH + .002;
    const cellList = [...model.cells.values()];
    const tileGeo = slabGeo(.9, .9, TH, .2);
    const tiles = new T.InstancedMesh(tileGeo, std(0xffffff, { roughness: .75 }), cellList.length);
    const m4 = new T.Matrix4(), col = new T.Color();
    const tileIndex = new Map();
    cellList.forEach((c, k) => {
      m4.makeTranslation(c.i + .5, 0, c.j + .5); tiles.setMatrixAt(k, m4);
      tiles.setColorAt(k, col.setHex(c.zone ? C.tile : C.road)); tileIndex.set(c.i + "," + c.j, k);
    });
    scene.add(tiles);
    // a soft shade under each zone
    model.zones.forEach(zz => { const s = shadowMesh(model.world.zoneSize * 1.9); s.position.set(zz.i0 + model.world.zoneSize / 2, -.3, zz.j0 + model.world.zoneSize / 2); s.material.opacity = .6; scene.add(s); });

    /* objects */
    const objects = {};   // by zone id, then by label
    const brandName = opts.brandName || "OpsMath";
    function place(g, b) { g.position.set(b.gi + b.w / 2, TOP, b.gj + b.d / 2); scene.add(g); }
    const build = {
      wall(b, H) { const g = new T.Group(); g.add(slab(b.w * .86, b.d * .9, H, .08, std(C.white)));
        const tex = textTex(brandName, { w: 1024, h: 200, fg: "#5B3DF5", font: "900 150px Archivo, Inter, sans-serif" });
        const p = new T.Mesh(new T.PlaneGeometry(b.d * .82, b.d * .82 * 200 / 1024), new T.MeshBasicMaterial({ map: tex, transparent: true }));
        p.rotation.y = Math.PI / 2; p.position.set(b.w * .43 + .002, H * .52, 0); g.add(p); return g; },
      console(b, H) { const g = new T.Group(); g.add(slab(b.w * .86, b.d * .8, H, .08, std(C.violet, { roughness: .35 })));
        const s = new T.Mesh(new T.PlaneGeometry(b.w * .6, b.d * .5), std(C.screen, { roughness: .2, emissive: 0x000000 })); s.rotation.x = -Math.PI / 2; s.position.y = H + .002; g.add(s); g.userData.screen = s; return g; },
      pad(b, H, e) { const g = new T.Group(); const m = slab(b.w * .84, b.d * .84, Math.max(H, .05), .14, std(e.accent ? C.lime : C.lav, { roughness: .45 })); g.add(m); g.userData.pad = m;
        if (e.label.length === 1) { const t = new T.Mesh(new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ map: textTex(e.label, { w: 128, h: 128, font: "800 96px Inter, sans-serif" }), transparent: true })); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI / 4; t.position.y = Math.max(H, .05) + .003; g.add(t); }
        return g; },
      post(b, H, e) { const g = new T.Group(); const pole = new T.Mesh(new T.CylinderGeometry(.035, .035, H, 10), std(C.ink)); pole.position.y = H / 2; g.add(pole);
        const label = e.label.replace(/^Signpost to /, "").replace(/^Section signpost$/, "");
        const sp = new T.Sprite(new T.SpriteMaterial({ map: textTex(label || "OpsMath", { w: 512, h: 128, bg: "#0F1020", fg: "#D4F55A", font: "700 52px Inter, sans-serif" }) }));
        sp.scale.set(1.1, .275, 1); sp.position.y = H + .16; g.add(sp); return g; },
      card(b, H) { const g = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(.3, .34, .08, 24), std(C.violet)); base.position.y = .04; g.add(base);
        const pivot = new T.Group(); pivot.position.y = .08; g.add(pivot);
        const card = slab(b.w * .8, .1, H, .06, std(C.white)); pivot.add(card);
        const face = new T.Mesh(new T.PlaneGeometry(b.w * .66, H * .7), new T.MeshBasicMaterial({ map: textTex("2x = 8", { w: 512, h: 256, bg: "#D4F55A", font: "900 120px Archivo, Inter, sans-serif" }) }));
        face.position.set(0, H * .5, -.056); face.rotation.y = Math.PI; pivot.add(face);
        const back = new T.Mesh(new T.PlaneGeometry(b.w * .66, H * .7), new T.MeshBasicMaterial({ map: textTex("?", { w: 256, h: 256, bg: "#F1EEFF", fg: "#5B3DF5", font: "900 180px Archivo, Inter, sans-serif" }) }));
        back.position.set(0, H * .5, .056); pivot.add(back);
        g.rotation.y = Math.PI / 4; g.userData.pivot = pivot; return g; },
      tower(b, H) { const g = new T.Group(); g.add(slab(b.w * .6, b.d * .6, H, .1, std(C.white)));
        const ring = new T.Mesh(new T.TorusGeometry(.26, .05, 12, 32), std(C.violet)); ring.position.y = H + .02; ring.rotation.x = Math.PI / 2; g.add(ring);
        const face = new T.Mesh(new T.CircleGeometry(.22, 32), std(C.lime)); face.rotation.x = -Math.PI / 2; face.position.y = H + .021; g.add(face); return g; },
      belt(b, H) { return slab(b.w * .7, b.d * .95, Math.max(H, .06), .05, std(0x3A3550, { roughness: .4 })); },
      arch(b, H) { const g = new T.Group(); const m = std(C.violet, { roughness: .35 });
        const p1 = slab(b.w * .5, .3, H, .05, m); p1.position.z = -b.d * .4; g.add(p1);
        const p2 = slab(b.w * .5, .3, H, .05, m); p2.position.z = b.d * .4; g.add(p2);
        const top = slab(b.w * .6, b.d * .95, .22, .06, m); top.position.y = H - .1; g.add(top);
        const light = new T.Mesh(new T.PlaneGeometry(b.w * .4, b.d * .7), new T.MeshBasicMaterial({ color: C.lime, transparent: true, opacity: .0 })); light.rotation.x = Math.PI / 2; light.position.y = H - .11; g.add(light); g.userData.light = light; return g; },
      step(b, H, e) { const g = new T.Group(); g.add(slab(b.w * .8, b.d * .8, H, .1, std(C.white)));
        const n = e.label.match(/^\d/); if (n) { const t = new T.Mesh(new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ map: textTex(n[0], { w: 128, h: 128, fg: "#5B3DF5", font: "900 100px Archivo, Inter, sans-serif" }), transparent: true })); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI / 4; t.position.y = H + .003; g.add(t); }
        return g; },
      book(b, H) { const g = new T.Group(); const cv = std(C.violet, { roughness: .4 });
        g.add(slab(.78, .62, .06, .04, cv)); const pages = slab(.72, .56, H - .14, .02, std(C.white)); pages.position.y = .06; g.add(pages);
        const top = slab(.78, .62, .06, .04, cv); top.position.y = H - .08; g.add(top);
        const rib = new T.Mesh(new T.BoxGeometry(.1, .01, .34), std(C.lime)); rib.position.set(.18, H - .015, .2); g.add(rib); g.rotation.y = .3; return g; },
      pedestal(b, H) { const g = new T.Group(); const c = new T.Mesh(new T.CylinderGeometry(.32, .36, H, 28), std(C.white)); c.position.y = H / 2; g.add(c);
        const card = slab(.46, .06, .56, .05, std(C.violet, { roughness: .4 })); card.position.y = H; g.add(card);
        const ph = new T.Mesh(new T.CircleGeometry(.14, 24), std(C.lav)); ph.position.set(0, H + .34, .035); g.add(ph);
        g.rotation.y = Math.PI / 4; g.userData.card = card; return g; },
      house(b, H) { const g = new T.Group(); g.add(slab(b.w * .72, b.d * .72, H * .6, .08, std(C.white)));
        const roof = new T.Mesh(new T.ConeGeometry(b.w * .56, H * .5, 4), std(C.violet, { roughness: .4 })); roof.rotation.y = Math.PI / 4; roof.position.y = H * .6 + H * .25; g.add(roof);
        const door = new T.Mesh(new T.PlaneGeometry(.34, .5), std(C.lime)); door.position.set(b.w * .36 + .002, .25, 0); door.rotation.y = Math.PI / 2; g.add(door); return g; },
      pillar(b, H, e) { const g = new T.Group(); const c = new T.Mesh(new T.CylinderGeometry(.24, .26, H, 24), std(e.accent ? C.lime : C.white)); c.geometry.translate(0, H / 2, 0); g.add(c); g.userData.grow = c; c.scale.y = .15; return g; },
      cube(b, H) { const g = new T.Group(); const s = H; const box = slab(s * .95, s * .95, s, .1, std(C.ink, { roughness: .4 })); g.add(box);
        const tex = textTex("?", { w: 256, h: 256, fg: "#D4F55A", font: "900 200px Archivo, Inter, sans-serif" });
        const f1 = new T.Mesh(new T.PlaneGeometry(s * .6, s * .6), new T.MeshBasicMaterial({ map: tex, transparent: true })); f1.position.set(0, s * .5, s * .48); g.add(f1);
        const f2 = f1.clone(); f2.position.set(s * .48, s * .5, 0); f2.rotation.y = Math.PI / 2; g.add(f2); return g; },
      flag(b, H) { const g = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(.22, .26, .08, 24), std(C.ink)); base.position.y = .04; g.add(base);
        const pole = new T.Mesh(new T.CylinderGeometry(.03, .03, H, 10), std(C.ink)); pole.position.y = H / 2; g.add(pole);
        const fg = new T.PlaneGeometry(.75, .44, 10, 1); fg.translate(.375, 0, 0);
        const flag = new T.Mesh(fg, std(C.lime, { side: T.DoubleSide })); flag.position.set(.03, H * .35, 0); g.add(flag);
        const top = new T.Mesh(new T.SphereGeometry(.06, 12, 10), std(C.violet)); top.position.y = H; g.add(top);
        g.rotation.y = Math.PI / 4; g.userData.flag = flag; g.userData.flagTop = H - .25; g.userData.base = [...fg.attributes.position.array]; return g; },
      stone(b, H) { return slab(b.w * .8, b.d * .9, Math.max(H, .2), .1, std(C.stone, { roughness: .9 })); }
    };
    model.blocks.forEach(b => {
      const H = Math.max(.05, b.h / 40);
      const f = build[b.kind] || ((bb, h) => slab(bb.w * .8, bb.d * .8, h, .08, std(C.white)));
      const g = f(b, H, b); place(g, b);
      g.userData.block = b; g.userData.H = H;
      (objects[b.zone] = objects[b.zone] || {})[b.label] = g;
      const s = shadowMesh(Math.max(b.w, b.d) * 1.4); s.position.set(b.gi + b.w / 2, TOP + .003, b.gj + b.d / 2); scene.add(s);
    });

    /* the ball: a glass shell that rolls around an upright core */
    const R = .3;
    const ball = new T.Group(); scene.add(ball);
    const shell = new T.Group(); ball.add(shell);
    shell.add(new T.Mesh(new T.SphereGeometry(R, 40, 28), new T.MeshPhysicalMaterial({ color: C.violet, roughness: .12, clearcoat: 1, clearcoatRoughness: .08, transparent: true, opacity: .55, depthWrite: false })));
    { const dots = new T.InstancedMesh(new T.SphereGeometry(.014, 6, 5), std(C.white, { roughness: .3 }), 60); const v = new T.Vector3();
      for (let k = 0; k < 60; k++) { const y = 1 - (k + .5) / 60 * 2, rr = Math.sqrt(1 - y * y), a = k * 2.39996; v.set(Math.cos(a) * rr, y, Math.sin(a) * rr).multiplyScalar(R * 1.004); m4.makeTranslation(v.x, v.y, v.z); dots.setMatrixAt(k, m4); }
      shell.add(dots); }
    const core = new T.Group(); ball.add(core);
    core.add(new T.Mesh(new T.SphereGeometry(R * .62, 32, 24), std(C.white, { roughness: .35 })));
    core.add(new T.Mesh(new T.SphereGeometry(R * .63, 32, 16, Math.PI / 2 - .9, 1.8, 1.15, .6), std(C.ink, { roughness: .2 })));
    const eyeMat = new T.MeshBasicMaterial({ color: C.lime, transparent: true, opacity: reduce ? 1 : 0 });
    const eyes = [-1, 1].map(s => { const e = new T.Mesh(new T.TorusGeometry(R * .09, R * .028, 8, 20), eyeMat); e.position.set(s * R * .15, R * .15, R * .635); core.add(e); return e; });
    const ring = new T.Mesh(new T.TorusGeometry(R * .86, R * .036, 10, 48), std(C.lime, { roughness: .3, emissive: 0x2c3a00, transparent: true, opacity: reduce ? 1 : 0 }));
    ring.rotation.x = Math.PI / 2.4; core.add(ring);
    const ballShadow = shadowMesh(.9); scene.add(ballShadow);

    /* movement state */
    const road = model.roadPath, NR = road.length - 1;
    const cellPos = c => new T.Vector3(c[0] + .5, TOP + R, c[1] + .5);
    const roadAt = p => { p = Math.max(0, Math.min(NR, p)); const a = Math.floor(p), b = Math.min(NR, a + 1), t = p - a; return cellPos(road[a]).lerp(cellPos(road[b]), t); };
    let roadP = opts.startProgress || 0, roadTarget = roadP;
    let detour = null;       // { cells, i, done, returning, originP, onReach }
    let heading = Math.PI / 4, targetHeading = Math.PI / 4, lift = 0;
    const pos = roadAt(roadP); ball.position.copy(pos);
    let anchor = { x: .5, y: .5 }, anchorTarget = { x: .5, y: .5 };
    const camTarget = pos.clone();
    let intro = reduce ? null : { t: 0 };
    const tweens = [];
    const tween = (dur, fn, done) => { if (reduce) { fn(1); done && done(); return; } tweens.push({ t: 0, dur, fn, done }); };

    function setProgress(p) { roadTarget = Math.max(0, Math.min(NR, p)); }
    function detourTo(waypoints, onReach) {
      onReach = onReach || {};
      if (detour && (!detour.done || detour.returning)) { detour.pending = [waypoints, onReach]; return; }
      let from, trail, originP;
      if (detour && detour.done) { trail = detour.trail; from = trail[trail.length - 1]; originP = detour.originP; }
      else { originP = Math.round(roadP); from = road[originP]; trail = [from]; }
      const cells = [], cb = {};
      let cur = from;
      waypoints.forEach((w, k) => {
        const seg = (cur[0] === w[0] && cur[1] === w[1]) ? [] : model.route(cur, w);
        if (!seg.length && onReach[k]) { onReach[k](); return; }
        seg.forEach(c => cells.push(c));
        if (onReach[k]) cb[cells.length - 1] = onReach[k];
        cur = w;
      });
      detour = { cells, i: 0, done: !cells.length, returning: false, originP, trail, onReach: cb };
      if (reduce && cells.length) { cells.forEach((c, k) => { trail.push(c); cb[k] && cb[k](); }); ball.position.copy(cellPos(cells[cells.length - 1])); detour.i = cells.length; detour.done = true; }
    }
    function currentCell() { return [Math.floor(ball.position.x), Math.floor(ball.position.z)]; }
    function route(from, to) { return model.route(from, to); }
    function stopCellOf(zoneId) { return model.zones.find(z => z.z.id === zoneId).stop; }
    function local(zoneId, c) { const zz = model.zones.find(z => z.z.id === zoneId); return [zz.i0 + c[0], zz.j0 + c[1]]; }

    /* camera */
    let W = 1, H = 1, view = { vw: 18 };
    function resize() {
      W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 2));
      renderer.setSize(W, H, false);
      view.vw = W < 700 ? 9.6 : W < 1100 ? 15 : 17.5;
    }
    const camDir = new T.Vector3(Math.cos(.58) * Math.SQRT1_2, Math.sin(.58), Math.cos(.58) * Math.SQRT1_2).normalize();
    function placeCamera() {
      const vw = view.vw, vh = vw * H / W;
      cam.left = -vw / 2; cam.right = vw / 2; cam.top = vh / 2; cam.bottom = -vh / 2;
      cam.position.copy(camTarget).addScaledVector(camDir, 50); cam.lookAt(camTarget); cam.updateMatrixWorld();
      const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(right, -(anchor.x - .5) * vw).addScaledVector(up, (anchor.y - .5) * vh);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }

    /* loop */
    const clock = new T.Clock(), upV = new T.Vector3(0, 1, 0), q = new T.Quaternion(), tmp = new T.Vector3();
    let running = true, raf = 0;
    function rollBy(delta) {
      const d = delta.length(); if (d < 1e-6) return;
      const axis = new T.Vector3().crossVectors(upV, delta).normalize();
      q.setFromAxisAngle(axis, d / R); shell.quaternion.premultiply(q);
      targetHeading = Math.atan2(delta.x, delta.z);
    }
    function moveToward(target, maxStep) {
      tmp.subVectors(target, ball.position); tmp.y = 0;
      const d = tmp.length(); if (d < 1e-5) return true;
      const s = Math.min(d, maxStep); tmp.multiplyScalar(s / d);
      ball.position.add(tmp); rollBy(tmp); return d - s < 1e-4;
    }
    function step(dt) {
      let moving = false;
      if (detour && !detour.returning && Math.abs(roadTarget - detour.originP) > .6) {
        // the visitor scrolled away: go back the way we came, then follow the road
        detour.returning = true; detour.cells = detour.trail.slice(0, -1).reverse().concat([road[Math.round(roadP)]]); detour.i = 0; detour.done = false;
      }
      if (detour && !detour.done) {
        const tgt = cellPos(detour.cells[detour.i]);
        moving = true;
        if (reduce || moveToward(tgt, (detour.returning ? 9 : 4.5) * dt)) {
          if (reduce) ball.position.copy(tgt);
          if (!detour.returning) { detour.trail.push(detour.cells[detour.i]); const f = detour.onReach[detour.i]; f && f(); }
          detour.i++;
          if (detour.i >= detour.cells.length) { if (detour.returning) { const pend = detour.pending; detour = null; if (pend) detourTo(pend[0], pend[1]); } else { detour.done = true; const pend = detour.pending; if (pend) { detour.pending = null; detourTo(pend[0], pend[1]); } } }
        }
      } else if (!detour) {
        const gap = roadTarget - roadP;
        if (Math.abs(gap) > 1e-3) {
          moving = true;
          const speed = Math.max(8, Math.abs(gap) / 1.4);
          roadP = reduce ? roadTarget : roadP + Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
          const p = roadAt(roadP);
          if (reduce) ball.position.copy(p); else { tmp.subVectors(p, ball.position); tmp.y = 0; ball.position.x = p.x; ball.position.z = p.z; rollBy(tmp); }
        }
      }
      return moving;
    }
    function frame() {
      raf = 0; if (!running) return;
      const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
      const moving = step(dt);
      // intro: drop, squash, wake
      let sy = 1, sx = 1;
      if (intro) {
        intro.t += dt; const it = intro.t;
        if (it < .9) lift = 6; else if (it < 1.35) { const u = (it - .9) / .45; lift = 6 * (1 - u * u); } else if (it < 1.75) { const u = (it - 1.35) / .4; lift = Math.sin(u * Math.PI) * .22; const sq = Math.max(0, 1 - u * 3); sx = 1 + .2 * sq; sy = 1 - .2 * sq; } else lift = 0;
        const wake = Math.max(0, Math.min(1, (it - 1.9) / .4)); eyeMat.opacity = wake; ring.material.opacity = wake;
        if (it > 2.4) intro = null;
      }
      for (let k = tweens.length - 1; k >= 0; k--) { const w = tweens[k]; w.t += dt; const u = Math.min(1, w.t / w.dur); w.fn(u); if (u >= 1) { tweens.splice(k, 1); w.done && w.done(); } }
      // heading: face travel, else turn toward the camera
      if (!moving && !intro) targetHeading = Math.PI / 4;
      let dh = targetHeading - heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); heading += dh * Math.min(1, dt * 8);
      core.rotation.y = heading;
      const bob = reduce || intro ? 0 : Math.abs(Math.sin(t * (moving ? 9 : 2.2))) * (moving ? .03 : .018);
      ball.position.y = TOP + R * sy + lift + bob + hop.v;
      ball.scale.set(sx, sy, sx);
      if (!reduce) ring.rotation.z += dt * 1.3;
      ballShadow.position.set(ball.position.x, TOP + .004, ball.position.z); ballShadow.scale.setScalar(Math.max(.3, 1 - (lift + hop.v) / 3));
      // flag wave
      Object.values(objects).forEach(z => Object.values(z).forEach(g => { const f = g.userData.flag; if (f && !reduce) { const a = f.geometry.attributes.position, base = g.userData.base; for (let k = 0; k < a.count; k++) { const x = base[k * 3]; a.setZ(k, Math.sin(x * 7 - t * 4) * .05 * x); } a.needsUpdate = true; } }));
      // camera follows the ball
      const k = reduce ? 1 : 1 - Math.exp(-dt * 5);
      camTarget.lerp(tmp.set(ball.position.x, TOP, ball.position.z), k);
      anchor.x += (anchorTarget.x - anchor.x) * k; anchor.y += (anchorTarget.y - anchor.y) * k;
      placeCamera();
      renderer.render(scene, cam);
      raf = requestAnimationFrame(frame);
    }
    const hop = { v: 0 };
    function doHop() { tween(.5, u => { hop.v = Math.sin(u * Math.PI) * .45; }, () => { hop.v = 0; }); }

    /* effects used by the page */
    const fx = {
      padColor(zoneId, label, hex) { const g = objects[zoneId] && objects[zoneId][label]; if (g && g.userData.pad) g.userData.pad.material.color.setHex(hex); },
      flipCard() { const g = objects.trick && objects.trick["Trick card (flips)"]; if (!g) return; const p = g.userData.pivot; tween(.7, u => { p.rotation.y = Math.PI * (1 - Math.pow(1 - u, 3)); }); },
      consoleOn() { const g = objects.hero && objects.hero["Waitlist console"]; if (g) { g.userData.screen.material.color.setHex(C.lime); g.userData.screen.material.emissive.setHex(0x3a4a00); } },
      scanner(on) { const g = objects.snap && objects.snap["Scanner arch (camera)"]; if (g) g.userData.light.material.opacity = on ? .85 : 0; },
      pillars() { const z = objects.parents || {}; Object.values(z).forEach((g, n) => { const c = g.userData.grow; if (c && c.scale.y < .9) setTimeout(() => tween(.6, u => { c.scale.y = .15 + .85 * (1 - Math.pow(1 - u, 3)); }), reduce ? 0 : n * 180); }); },
      bounce(zoneId, label) { const g = objects[zoneId] && objects[zoneId][label]; if (!g) return; const y0 = TOP; tween(.45, u => { g.position.y = y0 + Math.sin(u * Math.PI) * .25; }); },
      raiseFlag() { const g = objects.footer && objects.footer["Waitlist flag"]; if (!g) return; const f = g.userData.flag, from = f.position.y, to = g.userData.flagTop; tween(1, u => { f.position.y = from + (to - from) * (1 - Math.pow(1 - u, 3)); }); },
      turnCard(label) { const g = objects.builders && objects.builders[label]; if (!g) return; tween(.6, u => { g.rotation.y = Math.PI / 4 + Math.PI * 2 * u; }); },
      hop: doHop
    };

    function start() { if (!raf && running) { clock.getDelta(); raf = requestAnimationFrame(frame); } }
    function setRunning(on) { running = on; if (on) start(); else { cancelAnimationFrame(raf); raf = 0; } }
    resize(); placeCamera();
    addEventListener("resize", resize);
    start();
    return { setProgress, setAnchor(x, y) { anchorTarget.x = x; anchorTarget.y = y; }, detour: detourTo, route, local, stopCellOf, fx, setRunning, get progress() { return roadP; }, roadStops: model.roadStops, roadLength: NR, objects };
  }

  window.OpsWorld3D = { create };
})();
