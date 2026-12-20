/*
  One builder per object kind in layout.js. Each returns a THREE.Group placed on its tiles.
  Hooks in group.userData:
    update(t, dt)  per-frame idle animation (flag wave, stopwatch hand); the loop only calls these
    grow           a mesh whose scale.y animates in (pillars, numerals)
    pad / screen / light / pivot / flag  parts that effects (fx in world3d.js) change
*/
export function makeBuilders(kit, opts) {
  const { T, theme: C, std, own, slab, textTex, label } = kit;
  const accentColor = e => e.status ? C[e.status] : e.accent === "trick" ? C.trick : e.accent === "brand" ? C.brandSoft : null;

  return {
    wall(b, H) {
      const g = new T.Group(); g.add(slab(b.w * .86, b.d * .9, H, .08, std(C.white)));
      const p = label(opts.brandName || "OopsMath", b.d * .82, b.d * .82 * 200 / 1024, { w: 1024, h: 200, fg: C.brand, size: 150 });
      p.rotation.y = Math.PI / 2; p.position.set(b.w * .43 + .045, H * .52, 0); g.add(p); return g;
    },
    board(b, H, e) {
      const g = new T.Group(); g.add(slab(b.w * .7, b.d * .92, H, .08, std(C.ink, { roughness: .45 })));
      const p = label(e.text || "", b.d * .78, b.d * .78 * 300 / 1024, { w: 1024, h: 300, fg: C.white, size: 104, weight: 700, font: "body" });
      p.rotation.y = Math.PI / 2; p.position.set(b.w * .35 + .045, H * .6, 0); g.add(p); return g;
    },
    console(b, H) {
      const g = new T.Group(); g.add(slab(b.w * .86, b.d * .8, H, .08, std(C.brand, { roughness: .35 })));
      const s = new T.Mesh(new T.PlaneGeometry(b.w * .6, b.d * .5), own(C.screen, { roughness: .2 }));
      s.rotation.x = -Math.PI / 2; s.position.y = H + .002; g.add(s); g.userData.screen = s; return g;
    },
    pad(b, H, e) {
      const g = new T.Group(); const h = Math.max(H, .05);
      const base = accentColor(e) || C.brandTint;
      const m = slab(b.w * .84, b.d * .84, h, .14, own(base, { roughness: .45 })); g.add(m);
      g.userData.pad = m; g.userData.baseColor = base;
      const txt = e.text || (e.label.length === 1 ? e.label : "");
      if (txt) { const t = label(txt, .5, .5, { w: 128, h: 128, size: 96, weight: 800, font: "body", fg: e.status ? C.white : C.ink }); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI / 4; t.position.y = h + .003; g.add(t); }
      return g;
    },
    post(b, H, e) {
      const g = new T.Group(); const pole = new T.Mesh(new T.CylinderGeometry(.035, .035, H, 10), std(C.ink)); pole.position.y = H / 2; g.add(pole);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: textTex(e.text || opts.brandName || "OopsMath", { w: 512, h: 128, bg: C.ink, fg: C.trick, size: 52, weight: 700, font: "body" }) }));
      sp.scale.set(1.1, .275, 1); sp.position.y = H + .16; g.add(sp); return g;
    },
    card(b, H) {
      const g = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(.3, .34, .08, 24), std(C.brand)); base.position.y = .04; g.add(base);
      const pivot = new T.Group(); pivot.position.y = .08; g.add(pivot);
      pivot.add(slab(b.w * .8, .1, H, .06, std(C.white)));
      const face = new T.Mesh(new T.PlaneGeometry(b.w * .66, H * .7), new T.MeshBasicMaterial({ map: textTex("2x = 8", { w: 512, h: 256, bg: C.trick, size: 120 }) }));
      face.position.set(0, H * .5, -.056); face.rotation.y = Math.PI; pivot.add(face);
      const back = new T.Mesh(new T.PlaneGeometry(b.w * .66, H * .7), new T.MeshBasicMaterial({ map: textTex("?", { w: 256, h: 256, bg: C.brandPale, fg: C.brand, size: 180 }) }));
      back.position.set(0, H * .5, .056); pivot.add(back);
      g.rotation.y = Math.PI / 4; g.userData.pivot = pivot; return g;
    },
    tower(b, H) {
      const g = new T.Group(); g.add(slab(b.w * .6, b.d * .6, H, .1, std(C.white)));
      const ring = new T.Mesh(new T.TorusGeometry(.26, .05, 12, 32), std(C.brand)); ring.position.y = H + .02; ring.rotation.x = Math.PI / 2; g.add(ring);
      const face = new T.Mesh(new T.CircleGeometry(.22, 32), std(C.trick)); face.rotation.x = -Math.PI / 2; face.position.y = H + .021; g.add(face); return g;
    },
    stopwatch(b, H) {
      const g = new T.Group(), r = Math.min(b.w, b.d) * .4;
      const stand = slab(r * 1.3, r * .7, .12, .06, std(C.ink)); g.add(stand);
      const body = new T.Group(); body.position.y = .12 + r; g.add(body);
      const disc = new T.Mesh(new T.CylinderGeometry(r, r, .22, 48), std(C.white, { roughness: .4 })); disc.rotation.x = Math.PI / 2; body.add(disc);
      const rim = new T.Mesh(new T.TorusGeometry(r, .06, 12, 48), std(C.brand, { roughness: .35 })); body.add(rim);
      const face = new T.Mesh(new T.CircleGeometry(r * .86, 48), std(C.brandPale)); face.position.z = .112; body.add(face);
      for (let k = 0; k < 12; k++) { const tick = new T.Mesh(new T.BoxGeometry(.03, k % 3 ? .07 : .13, .01), std(C.ink)); const a = k / 12 * Math.PI * 2; tick.position.set(Math.sin(a) * r * .72, Math.cos(a) * r * .72, .115); tick.rotation.z = -a; body.add(tick); }
      const hand = new T.Group(); hand.position.z = .12; body.add(hand);
      const needle = new T.Mesh(new T.BoxGeometry(.04, r * .7, .012), std(C.brand)); needle.position.y = r * .3; hand.add(needle);
      const hub = new T.Mesh(new T.CylinderGeometry(.06, .06, .03, 16), std(C.ink)); hub.rotation.x = Math.PI / 2; hand.add(hub);
      const crown = new T.Mesh(new T.CylinderGeometry(.08, .08, .14, 16), std(C.ink)); crown.position.y = r + .1; body.add(crown);
      body.rotation.y = Math.PI / 4;
      g.userData.hand = hand; g.userData.sweep = 0;
      g.userData.update = (t, dt) => { if (g.userData.sweep > 0) { g.userData.sweep = Math.max(0, g.userData.sweep - dt); hand.rotation.z = -(1 - g.userData.sweep / 3) * Math.PI * 2; return true; } return false; };
      return g;
    },
    numeral(b, H, e) {
      const g = new T.Group();
      const col = new T.Group(); g.add(col);
      col.add(slab(b.w * .7, b.d * .7, H, .1, std(accentColor(e) || C.white, { roughness: .45 })));
      const t = label(e.text || "", .62, .62, { w: 256, h: 256, size: 150, fg: e.accent ? C.ink : C.brand }); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI / 4; t.position.y = H + .004; col.add(t);
      col.scale.y = .25; g.userData.grow = col; return g;
    },
    belt(b, H) { return slab(b.w * .7, b.d * .95, Math.max(H, .06), .05, std(C.belt, { roughness: .4 })); },
    arch(b, H) {
      const g = new T.Group(); const m = std(C.brand, { roughness: .35 });
      const p1 = slab(b.w * .5, .3, H, .05, m); p1.position.z = -b.d * .4; g.add(p1);
      const p2 = slab(b.w * .5, .3, H, .05, m); p2.position.z = b.d * .4; g.add(p2);
      const top = slab(b.w * .6, b.d * .95, .22, .06, m); top.position.y = H - .1; g.add(top);
      const light = new T.Mesh(new T.PlaneGeometry(b.w * .4, b.d * .7), new T.MeshBasicMaterial({ color: new T.Color(C.trick), transparent: true, opacity: 0 }));
      light.rotation.x = Math.PI / 2; light.position.y = H - .11; g.add(light); g.userData.light = light; return g;
    },
    step(b, H, e) {
      const g = new T.Group(); g.add(slab(b.w * .8, b.d * .8, H, .1, std(C.white)));
      const n = e.label.match(/^\d/); if (n) { const t = label(n[0], .5, .5, { w: 128, h: 128, fg: C.brand, size: 100 }); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI / 4; t.position.y = H + .003; g.add(t); }
      return g;
    },
    book(b, H) {
      const g = new T.Group(); const cv = std(C.brand, { roughness: .4 }); const s = Math.min(b.w, b.d);
      const W = .78 * s, D = .62 * s;
      g.add(slab(W, D, .06, .04, cv)); const pages = slab(W * .92, D * .9, H - .14, .02, std(C.white)); pages.position.y = .06; g.add(pages);
      const top = slab(W, D, .06, .04, cv); top.position.y = H - .08; g.add(top); g.userData.cover = top;
      const rib = new T.Mesh(new T.BoxGeometry(.1 * s, .01, .34 * s), std(C.trick)); rib.position.set(.18 * s, H - .015, .2 * s); g.add(rib);
      g.rotation.y = .3; return g;
    },
    pedestal(b, H) {
      const g = new T.Group(); const c = new T.Mesh(new T.CylinderGeometry(.32, .36, H, 28), std(C.white)); c.position.y = H / 2; g.add(c);
      const card = slab(.46, .06, .56, .05, std(C.brand, { roughness: .4 })); card.position.y = H; g.add(card);
      const ph = new T.Mesh(new T.CircleGeometry(.14, 24), std(C.brandTint)); ph.position.set(0, H + .34, .035); g.add(ph);
      g.rotation.y = Math.PI / 4; g.userData.card = card; return g;
    },
    house(b, H) {
      const g = new T.Group(); g.add(slab(b.w * .72, b.d * .72, H * .6, .08, std(C.white)));
      const roof = new T.Mesh(new T.ConeGeometry(b.w * .56, H * .5, 4), std(C.brand, { roughness: .4 })); roof.rotation.y = Math.PI / 4; roof.position.y = H * .6 + H * .25; g.add(roof);
      const door = new T.Mesh(new T.PlaneGeometry(.34, .5), std(C.brandSoft)); door.position.set(b.w * .36 + .002, .25, 0); door.rotation.y = Math.PI / 2; g.add(door); return g;
    },
    pillar(b, H, e) {
      const g = new T.Group(); const c = new T.Mesh(new T.CylinderGeometry(.24, .26, H, 24), std(accentColor(e) || C.white));
      c.geometry.translate(0, H / 2, 0); g.add(c); g.userData.grow = c; c.scale.y = .15; return g;
    },
    cube(b, H) {
      const g = new T.Group(); const s = H; g.add(slab(s * .95, s * .95, s, .1, std(C.ink, { roughness: .4 })));
      const tex = textTex("?", { w: 256, h: 256, fg: C.brandSoft, size: 200 });
      const f1 = new T.Mesh(new T.PlaneGeometry(s * .6, s * .6), new T.MeshBasicMaterial({ map: tex, transparent: true })); f1.position.set(0, s * .5, s * .52); g.add(f1);
      const f2 = f1.clone(); f2.position.set(s * .52, s * .5, 0); f2.rotation.y = Math.PI / 2; g.add(f2); return g;
    },
    flag(b, H) {
      const g = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(.22, .26, .08, 24), std(C.ink)); base.position.y = .04; g.add(base);
      const pole = new T.Mesh(new T.CylinderGeometry(.03, .03, H, 10), std(C.ink)); pole.position.y = H / 2; g.add(pole);
      const fg = new T.PlaneGeometry(.75, .44, 10, 1); fg.translate(.375, 0, 0);
      const flag = new T.Mesh(fg, std(C.trick, { side: T.DoubleSide, emissive: new T.Color(C.trick), emissiveIntensity: .45, roughness: .35, metalness: .25 })); flag.position.set(.03, H * .35, 0); g.add(flag);
      const top = new T.Mesh(new T.SphereGeometry(.06, 12, 10), std(C.brand)); top.position.y = H; g.add(top);
      g.rotation.y = Math.PI / 4; g.userData.flag = flag; g.userData.flagTop = H - .25;
      const base0 = [...fg.attributes.position.array];
      g.userData.update = (t) => { if (opts.reduceMotion) return false; const a = fg.attributes.position; for (let k = 0; k < a.count; k++) { const x = base0[k * 3]; a.setZ(k, Math.sin(x * 7 - t * 4) * .05 * x); } a.needsUpdate = true; return false; };
      return g;
    },
    stone(b, H) { return slab(b.w * .8, b.d * .9, Math.max(H, .2), .1, std(C.stone, { roughness: .9 })); }
  };
}
