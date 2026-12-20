/*
  Camera choreography. Each zone in layout.js has cam { zoom, pitch }; between two stops the framing blends
  by how far the ball is along that stretch of road. Every value moves on a critically damped spring, so the
  camera eases in and settles without overshoot. The anchor puts the ball beside the HTML panel, not under it.
*/
import * as THREE from "three";

function spring(v, omega) { return { v, x: v, vel: 0, omega }; }
function stepSpring(s, target, dt) {
  // critically damped: x'' = w^2 (target - x) - 2 w x'
  const w = s.omega, f = 1 + 2 * dt * w, oo = w * w, hoo = dt * oo, hhoo = dt * hoo, det = 1 / (f + hhoo);
  const x = (f * s.x + dt * s.vel + hhoo * target) * det;
  s.vel = (s.vel + hoo * (target - s.x)) * det; s.x = x;
  return Math.abs(target - s.x) > 1e-4 || Math.abs(s.vel) > 1e-4;
}

export function createCamera(model, opts) {
  const reduce = !!opts.reduceMotion;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const zoneCam = model.zones.map(z => Object.assign({ zoom: 1, pitch: .58 }, z.z.cam || {}));
  const stops = model.roadStops;

  let W = 1, H = 1, baseVw = 17.5;
  const sp = {
    x: spring(0, 6), z: spring(0, 6),
    zoom: spring(1, 3.2), pitch: spring(.58, 3.2),
    ax: spring(.5, 5), ay: spring(.5, 9) // ay is quicker: on phones it follows the gap beside the panel as you scroll
  };
  let anchor = { x: .5, y: .5 };
  let introZoom = reduce ? 1 : .55, introT = reduce ? -1 : 0;
  const right = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3();

  function resize(w, h) { W = w; H = h; baseVw = W < 500 ? 8.8 : W < 700 ? 9.6 : W < 1100 ? 15 : 17.5; }

  function framingAt(p) {
    if (p <= stops[0]) return zoneCam[0];
    for (let k = 0; k < stops.length - 1; k++) {
      if (p <= stops[k + 1]) {
        const t = (p - stops[k]) / Math.max(1e-6, stops[k + 1] - stops[k]);
        const e = t * t * (3 - 2 * t), a = zoneCam[k], b = zoneCam[k + 1];
        // while travelling between zones, pull back a little so the road ahead is visible
        const travel = Math.sin(t * Math.PI) * .12;
        return { zoom: a.zoom + (b.zoom - a.zoom) * e + travel, pitch: a.pitch + (b.pitch - a.pitch) * e };
      }
    }
    return zoneCam[zoneCam.length - 1];
  }

  function snapTo(target) { sp.x.x = target.x; sp.z.x = target.z; }

  function update(dt, target, progress) {
    const f = framingAt(progress);
    if (introT >= 0) {
      introT += dt; const u = Math.max(0, Math.min(1, (introT - 1.6) / 1.6));
      introZoom = .55 + .45 * (1 - Math.pow(1 - u, 3)); if (u >= 1) introT = -1;
    }
    let moving = introT >= 0;
    if (reduce) {
      sp.x.x = target.x; sp.z.x = target.z; sp.zoom.x = f.zoom; sp.pitch.x = f.pitch; sp.ax.x = anchor.x; sp.ay.x = anchor.y;
    } else {
      moving = stepSpring(sp.x, target.x, dt) | moving; moving = stepSpring(sp.z, target.z, dt) | moving;
      moving = stepSpring(sp.zoom, f.zoom, dt) | moving; moving = stepSpring(sp.pitch, f.pitch, dt) | moving;
      moving = stepSpring(sp.ax, anchor.x, dt) | moving; moving = stepSpring(sp.ay, anchor.y, dt) | moving;
    }
    const vw = baseVw * sp.zoom.x * introZoom, vh = vw * H / W;
    cam.left = -vw / 2; cam.right = vw / 2; cam.top = vh / 2; cam.bottom = -vh / 2;
    const p = sp.pitch.x;
    dir.set(Math.cos(p) * Math.SQRT1_2, Math.sin(p), Math.cos(p) * Math.SQRT1_2);
    cam.position.set(sp.x.x, target.y, sp.z.x).addScaledVector(dir, 50);
    cam.lookAt(sp.x.x, target.y, sp.z.x); cam.updateMatrixWorld();
    right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
    cam.position.addScaledVector(right, -(sp.ax.x - .5) * vw).addScaledVector(up, (sp.ay.x - .5) * vh);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return !!moving;
  }

  return {
    cam, resize, update, snapTo,
    setAnchor(x, y) { anchor = { x, y }; },
    get introDone() { return introT < 0; }
  };
}
