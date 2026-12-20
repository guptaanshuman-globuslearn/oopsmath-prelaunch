/*
  Pointer and keyboard input for the 3D world.
  - The HTML sections let pointer events through where there is no panel (site.css), so the canvas gets them.
  - Hover: objects glow and lift, the cursor becomes a pointer, a small label follows the object, and the
    character looks at it. Walkable tiles in the active zone show a marker.
  - Tap/click (a short press without a drag) reports a pick: { type: "object" | "tile" | "ball", ... }.
  - Drive mode: after a click on the world, arrow keys move the character one tile and Enter uses the
    object beside it; Escape, or a click on the page, ends it. Keyboard users without a pointer keep
    every action through the HTML controls, which do the same things.
*/
import * as THREE from "three";

export function createInteraction(ctx) {
  const { canvas, camera, tiles, cellOfInstance, objects, ball, kit, onPick, onDrive, getActiveZone, zoneName } = ctx;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickables = []; // { group, block }
  Object.values(objects).forEach(z => Object.values(z).forEach(g => { if (g.userData.block.action || g.userData.block.tip) pickables.push(g); }));
  const pickMeshes = []; pickables.forEach(g => g.traverse(o => { if (o.isMesh) { o.userData.owner = g; pickMeshes.push(o); } }));

  /* tooltip */
  const tip = document.createElement("div"); tip.className = "world-tip"; tip.setAttribute("aria-hidden", "true"); document.body.appendChild(tip);
  /* tile marker */
  const marker = new THREE.Mesh(new THREE.RingGeometry(.3, .4, 4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(kit.theme.brand), transparent: true, opacity: .55, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2; marker.rotation.z = Math.PI / 4; marker.visible = false; ctx.scene.add(marker);

  let pointer = null, dirty = false, hovered = null, hoveredTile = null, down = null, driving = false;
  const glowColor = new THREE.Color(kit.theme.brand);

  function setGlow(g, on) {
    g.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      if (!o.userData.ownMat) { o.material = o.material.clone(); o.userData.ownMat = true; o.userData.emissive0 = o.material.emissive.clone(); }
      if (on) o.material.emissive.copy(glowColor).multiplyScalar(.22); else o.material.emissive.copy(o.userData.emissive0);
    });
    g.userData.hoverTarget = on ? .07 : 0;
  }

  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera.cam);
    // the character first: it sits on top of everything
    const bp = ball.root.position.clone(); bp.y += ball.R;
    if (ray.ray.distanceSqToPoint(bp) < (ball.R * 1.15) ** 2) return { type: "ball" };
    const hitO = ray.intersectObjects(pickMeshes, false)[0];
    const hitT = ray.intersectObject(tiles, false)[0];
    if (hitO && (!hitT || hitO.distance <= hitT.distance + .05)) {
      const g = hitO.object.userData.owner; return { type: "object", group: g, block: g.userData.block, zone: g.userData.block.zone };
    }
    if (hitT && hitT.instanceId != null) { const cell = cellOfInstance(hitT.instanceId); return { type: "tile", cell: cell.slice(), zone: ctx.model.zoneOf(cell) }; }
    return null;
  }

  function onMove(e) { pointer = { x: e.clientX, y: e.clientY, onCanvas: e.target === canvas, touch: e.pointerType === "touch" }; dirty = true; ctx.invalidate && ctx.invalidate(); }
  function onDown(e) { if (e.target !== canvas) { if (driving) setDriving(false); return; } down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; }
  function onUp(e) {
    if (!down || e.pointerId !== down.id) return;
    const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (e.target !== canvas || d > 10 || dt > 650) return;
    const touch = e.pointerType !== "mouse";
    const p = touch ? pickNear(e.clientX, e.clientY) : pick(e.clientX, e.clientY);
    if (!p) return;
    if (!touch) setDriving(true);
    else showTap(p);
    onPick(p);
  }
  // fingers are less precise than a cursor: if the exact point hits only floor, look around it for an object
  function pickNear(x, y) {
    const p = pick(x, y);
    if (p && p.type !== "tile") return p;
    for (const r of [16, 30]) for (let a = 0; a < 8; a++) {
      const q = pick(x + Math.cos(a * Math.PI / 4) * r, y + Math.sin(a * Math.PI / 4) * r);
      if (q && q.type !== "tile") return q;
    }
    return p;
  }
  // touch has no hover, so a tap briefly shows what was tapped: glow + label, or the tile marker
  let flash = null;
  function showTap(p) {
    if (flash && flash.g && flash.g !== hovered) setGlow(flash.g, false);
    const active = getActiveZone();
    flash = { until: performance.now() + 1300, g: p.type === "object" ? p.group : null };
    if (flash.g) {
      setGlow(flash.g, true);
      const b = flash.g.userData.block;
      tip.textContent = b.zone === active ? (b.tip || b.label) : "Go to " + zoneName(b.zone);
      tip.classList.add("on");
    } else if (p.type === "ball") { tip.textContent = "Hi!"; tip.classList.add("on"); }
    else if (p.type === "tile" && p.zone === active && ctx.model.walkable(p.cell)) { marker.visible = true; marker.position.set(p.cell[0] + .5, .125, p.cell[1] + .5); flash.until = performance.now() + 600; }
    ctx.invalidate && ctx.invalidate();
  }
  function onLeave() { pointer = null; dirty = true; ctx.invalidate && ctx.invalidate(); }

  function setDriving(on) {
    if (driving === on) return; driving = on;
    document.documentElement.classList.toggle("world-driving", on);
    ctx.onDriveMode && ctx.onDriveMode(on);
  }
  const KEYS = { ArrowUp: [-1, 0], ArrowRight: [0, -1], ArrowDown: [1, 0], ArrowLeft: [0, 1] }; // screen directions on the iso grid
  function onKey(e) {
    if (!driving) return;
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key === "Escape") { setDriving(false); return; }
    if (KEYS[e.key]) { e.preventDefault(); onDrive({ step: KEYS[e.key] }); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onDrive({ use: true }); }
  }

  addEventListener("pointermove", onMove, { passive: true });
  addEventListener("pointerdown", onDown, { passive: true });
  addEventListener("pointerup", onUp, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  addEventListener("keydown", onKey);
  addEventListener("scroll", () => { if (pointer) dirty = true; }, { passive: true });

  const v = new THREE.Vector3();
  function placeTip(g) {
    const H = g.userData.H || .5;
    v.set(g.position.x, g.position.y + H + .25, g.position.z).project(camera.cam);
    const r = canvas.getBoundingClientRect();
    tip.style.transform = `translate(${(v.x + 1) / 2 * r.width + r.left}px, ${(1 - v.y) / 2 * r.height + r.top}px) translate(-50%, -100%)`;
  }

  /* called once per frame by the world loop; returns true while hover animations are moving */
  function update(dt) {
    let busy = false;
    if (flash && performance.now() > flash.until) {
      if (flash.g && flash.g !== hovered) setGlow(flash.g, false);
      if (!hovered) { tip.classList.remove("on"); marker.visible = false; }
      flash = null; busy = true;
    }
    if (dirty && !flash) { // a tap flash (touch only) owns the label until it ends
      dirty = false;
      const p = pointer && pointer.onCanvas && !pointer.touch ? pick(pointer.x, pointer.y) : null;
      const active = getActiveZone();
      const g = p && p.type === "object" ? p.group : null;
      if (g !== hovered) { if (hovered) setGlow(hovered, false); hovered = g; if (g) setGlow(g, true); }
      hoveredTile = p && p.type === "tile" && p.zone === active && ctx.model.walkable(p.cell) ? p.cell : null;
      canvas.style.cursor = p && (p.type !== "tile" || hoveredTile || (p.zone && p.zone !== active)) ? "pointer" : "";
      if (g) {
        const b = g.userData.block;
        tip.textContent = b.zone === active ? (b.tip || b.label) : "Go to " + zoneName(b.zone);
        tip.classList.add("on"); ball.lookAt(g.position);
      } else if (p && p.type === "ball") { tip.textContent = "Say hi"; tip.classList.add("on"); }
      else tip.classList.remove("on");
      if (hoveredTile) { marker.visible = true; marker.position.set(hoveredTile[0] + .5, .125, hoveredTile[1] + .5); ball.lookAt(marker.position); }
      else marker.visible = false;
      ctx.onHoverBall && ctx.onHoverBall(p && p.type === "ball");
      busy = true;
    }
    if (hovered) placeTip(hovered);
    else if (flash && flash.g) { placeTip(flash.g); busy = true; }
    else if (tip.classList.contains("on")) { v.copy(ball.root.position); v.y += ball.R * 2.4; v.project(camera.cam); const r = canvas.getBoundingClientRect(); tip.style.transform = `translate(${(v.x + 1) / 2 * r.width}px, ${(1 - v.y) / 2 * r.height}px) translate(-50%, -100%)`; }
    // hover lift
    pickables.forEach(g => {
      const tgt = g.userData.hoverTarget || 0, cur = g.userData.hoverLift || 0;
      if (Math.abs(tgt - cur) > 1e-4) { const n = cur + (tgt - cur) * Math.min(1, dt * 14); g.userData.hoverLift = n; g.position.y = g.userData.baseY + n + (g.userData.fxY || 0); busy = true; }
    });
    return busy;
  }

  function dispose() {
    removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown); removeEventListener("pointerup", onUp);
    document.removeEventListener("pointerleave", onLeave); removeEventListener("keydown", onKey); tip.remove();
  }
  return { update, dispose, get driving() { return driving; }, setDriving, refresh() { dirty = true; } };
}
