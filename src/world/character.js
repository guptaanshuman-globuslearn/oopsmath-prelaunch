/*
  The OpsMath character (brand kit, "The character"): a glossy violet glass shell with white speckles that
  rolls, around an upright white core with an ink visor, two lime ring eyes and a slow lime orbit ring.
  The shell rolls; the face looks where it is going, or at what the visitor points at.

  Life: gaze follows the pointer or a hovered object, blinks, idle glances, moods (happy, sad, surprised),
  squash and stretch on start/stop/landing, hop, spin and a head shake. Reduce motion: no idle life.
*/
export function createCharacter(kit, opts) {
  const { T, theme: C, std } = kit;
  const reduce = !!opts.reduceMotion;
  const R = .3;
  const FACE_CAMERA = Math.PI / 4;

  const root = new T.Group();            // positioned by the world
  const body = new T.Group(); root.add(body); // squash/stretch + hop live here
  body.position.y = R;

  /* shell */
  const shell = new T.Group(); body.add(shell);
  const glass = new T.MeshPhysicalMaterial({ color: new T.Color(C.brand), roughness: .1, clearcoat: 1, clearcoatRoughness: .06, transparent: true, opacity: .55, depthWrite: false, envMap: opts.envMap || null, envMapIntensity: .9 });
  shell.add(new T.Mesh(new T.SphereGeometry(R, 48, 32), glass));
  {
    const dots = new T.InstancedMesh(new T.SphereGeometry(.014, 6, 5), std(C.white, { roughness: .3 }), 70);
    const v = new T.Vector3(), m4 = new T.Matrix4();
    for (let k = 0; k < 70; k++) { const y = 1 - (k + .5) / 70 * 2, rr = Math.sqrt(1 - y * y), a = k * 2.39996; v.set(Math.cos(a) * rr, y, Math.sin(a) * rr).multiplyScalar(R * 1.004); m4.makeTranslation(v.x, v.y, v.z); dots.setMatrixAt(k, m4); }
    shell.add(dots);
  }

  /* core: stays upright, turns to face */
  const core = new T.Group(); body.add(core);
  const head = new T.Group(); core.add(head);
  head.add(new T.Mesh(new T.SphereGeometry(R * .62, 32, 24), std(C.white, { roughness: .35, envMap: opts.envMap || null, envMapIntensity: .5 })));
  head.add(new T.Mesh(new T.SphereGeometry(R * .63, 32, 16, Math.PI / 2 - .9, 1.8, 1.15, .6), std(C.ink, { roughness: .18, envMap: opts.envMap || null, envMapIntensity: 1 })));
  const eyeMat = new T.MeshBasicMaterial({ color: new T.Color(C.trick), transparent: true, opacity: reduce ? 1 : 0 });
  const eyeGroup = new T.Group(); eyeGroup.position.set(0, R * .15, R * .6); head.add(eyeGroup);
  const ringGeo = new T.TorusGeometry(R * .09, R * .028, 8, 20);
  const arcGeo = new T.TorusGeometry(R * .09, R * .03, 8, 16, Math.PI); // ^ shape for happy, upside-down for sad
  const eyes = [-1, 1].map(s => {
    const e = new T.Group(); e.position.x = s * R * .15; eyeGroup.add(e);
    const ring = new T.Mesh(ringGeo, eyeMat); e.add(ring);
    const arc = new T.Mesh(arcGeo, eyeMat); arc.visible = false; e.add(arc);
    return { g: e, ring, arc };
  });
  const orbitMat = std(C.trick, { roughness: .3, emissive: new T.Color(C.trick).multiplyScalar(.18), transparent: true, opacity: reduce ? 1 : 0 });
  const orbit = new T.Mesh(new T.TorusGeometry(R * .86, R * .036, 10, 48), orbitMat);
  orbit.rotation.x = Math.PI / 2.4; core.add(orbit);

  /* state */
  let heading = FACE_CAMERA, targetHeading = FACE_CAMERA;
  let tilt = 0, targetTilt = 0;
  const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
  let lookPoint = null, lastLookAt = 0, wander = null, nextWander = 3;
  let blink = 0, nextBlink = 2 + Math.random() * 3;
  let mood = "normal", moodUntil = 0;
  const sq = { v: 0, vel: 0 };     // squash spring: +squash, -stretch
  let hopV = 0, hopT = -1, spinT = -1, shakeT = -1, wake = reduce ? 1 : 0;
  let wasMoving = false;
  const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), tmp = new T.Vector3();

  function rollBy(delta) {
    const d = delta.length(); if (d < 1e-6) return;
    axis.crossVectors(up, delta).normalize();
    q.setFromAxisAngle(axis, d / R); shell.quaternion.premultiply(q);
    targetHeading = Math.atan2(delta.x, delta.z);
  }
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  function update(dt, t, s) {
    // s: { moving, lift }
    const moving = s.moving;
    if (moving && !wasMoving) kick(-.12);           // stretch as it sets off
    if (!moving && wasMoving) kick(.22);            // squash as it stops
    wasMoving = moving;

    // where to look
    if (!moving) {
      let target = null;
      if (lookPoint && t - lastLookAt < 4) target = lookPoint;
      else if (!reduce) {
        if (!wander || t > nextWander) { wander = Math.random() < .5 ? null : new T.Vector3(root.position.x + (Math.random() - .5) * 6, 0, root.position.z + (Math.random() - .5) * 6); nextWander = t + 2.5 + Math.random() * 3; }
        target = wander;
      }
      if (target) {
        tmp.subVectors(target, root.position);
        const want = Math.atan2(tmp.x, tmp.z);
        targetHeading = FACE_CAMERA + Math.max(-1.15, Math.min(1.15, angDiff(want, FACE_CAMERA)));
        const dist = Math.hypot(tmp.x, tmp.z);
        targetTilt = Math.max(-.25, Math.min(.3, (2.2 - dist) * .08)); // looks down at near things
        gaze.tx = Math.max(-1, Math.min(1, angDiff(want, targetHeading) * 1.5));
        gaze.ty = targetTilt > .1 ? -.6 : 0;
      } else { targetHeading = FACE_CAMERA; targetTilt = 0; gaze.tx = 0; gaze.ty = 0; }
    } else { targetTilt = .08; gaze.tx = 0; gaze.ty = 0; }

    const k = reduce ? 1 : Math.min(1, dt * 8);
    heading += angDiff(targetHeading, heading) * k;
    tilt += (targetTilt - tilt) * k;
    core.rotation.y = heading;
    head.rotation.x = tilt;
    gaze.x += (gaze.tx - gaze.x) * k; gaze.y += (gaze.ty - gaze.y) * k;
    eyeGroup.position.x = gaze.x * R * .07; eyeGroup.position.y = R * .15 + gaze.y * R * .06;

    // blink
    if (!reduce) {
      nextBlink -= dt;
      if (nextBlink <= 0) { blink = .14; nextBlink = 2.2 + Math.random() * 3.5; if (Math.random() < .2) nextBlink = .25; }
      if (blink > 0) blink = Math.max(0, blink - dt);
    }
    const open = blink > 0 ? Math.abs(blink / .14 - .5) * 2 : 1;
    const surprised = mood === "surprised" ? 1.35 : 1;
    eyes.forEach(e => { e.g.scale.set(surprised, Math.max(.08, open) * surprised, 1); });

    // mood shapes
    if (mood !== "normal" && t > moodUntil) setMood("normal");

    // squash spring
    if (!reduce) { for (let n = Math.ceil(dt / .016), h = dt / n; n > 0; n--) { const acc = -sq.v * 180 - sq.vel * 14; sq.vel += acc * h; sq.v += sq.vel * h; } } else sq.v = 0;
    // hop
    let hopY = 0;
    if (hopT >= 0) { hopT += dt; const u = hopT / .5; if (u >= 1) { hopT = -1; kick(.2); } else hopY = Math.sin(u * Math.PI) * .45; }
    hopV = hopY;
    // spin
    if (spinT >= 0) { spinT += dt; const u = Math.min(1, spinT / .7); core.rotation.y = heading + (1 - Math.pow(1 - u, 3)) * Math.PI * 2; if (u >= 1) spinT = -1; }
    // head shake
    if (shakeT >= 0) { shakeT += dt; const u = shakeT / .6; if (u >= 1) shakeT = -1; else core.rotation.y = heading + Math.sin(u * Math.PI * 4) * .45 * (1 - u); }

    const bob = reduce || !wake ? 0 : Math.abs(Math.sin(t * (moving ? 9 : 2.2))) * (moving ? .03 : .018);
    const sy = 1 - sq.v, sx = 1 + sq.v * .5;
    body.scale.set(sx * (s.sx || 1), sy * (s.sy || 1), sx * (s.sx || 1));
    body.position.y = R * sy * (s.sy || 1) + (s.lift || 0) + bob + hopY;
    if (!reduce) orbit.rotation.z += dt * 1.3;
    eyeMat.opacity = wake; orbitMat.opacity = wake;

    // still animating? (lets the loop drop to idle rate)
    return Math.abs(sq.v) > .002 || Math.abs(sq.vel) > .01 || hopT >= 0 || spinT >= 0 || shakeT >= 0 || blink > 0 || Math.abs(angDiff(targetHeading, heading)) > .002;
  }

  function kick(v) { if (!reduce) sq.vel += v * 9; }
  function setMood(m) {
    mood = m;
    eyes.forEach(e => {
      const arc = m === "happy" || m === "sad";
      e.ring.visible = !arc; e.arc.visible = arc;
      e.arc.rotation.z = m === "sad" ? Math.PI : 0;
    });
  }
  // moods last d seconds on the world's clock
  const wallClockMood = (m, d) => { setMood(m); moodUntil = clockNow + (d || 1.6); };
  let clockNow = 0;

  return {
    root, R,
    rollBy,
    update(dt, t, s) { clockNow = t; return update(dt, t, s); },
    lookAt(p) { lookPoint = p ? p.clone() : null; lastLookAt = clockNow; },
    setWake(v) { wake = Math.max(0, Math.min(1, v)); },
    mood: wallClockMood,
    hop() { if (reduce) return; hopT = 0; kick(.15); },
    spin() { if (reduce) return; spinT = 0; },
    shake() { if (reduce) return; shakeT = 0; },
    squash(v) { kick(v == null ? .25 : v); },
    get hopY() { return hopV; },
    get heading() { return heading; }
  };
}
