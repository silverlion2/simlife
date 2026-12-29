"use strict";
// Foreleg elbows fold back. The knees of the hind legs fold forward.
// Both connect to a short, pitched pastern and then a four-toed pad.
// Keep a loaded pad in world space during the landing and transfer of weight.
Art.paws = (() => {
  const { T, footing } = Art;
  const { max, min, cos, sin, sqrt, hypot, atan2, PI } = Math;
  const smooth = (n) => {
    const a = max(0, min(1, n));
    return a * a * (3 - 2 * a);
  };
  function bind(actor, legs) {
    actor.updateMatrixWorld(true);
    const feet = legs.map((l) => ({
      d: l.d,
      front: l.front,
      sole: {
        leg: { thigh: l.a, shin: l.b, ankle: l.c },
        l1: l.high,
        l2: l.low,
        rim: footing.rim(actor.userData.hitSurface.parts, l.foot),
        target: new T.Vector3(),
      },
      locked: false,
      stampX: 0,
      stampZ: 0,
      heading: 0,
      air: 0,
      strike: 0,
      kind: "",
      swing: 0,
      loaded: false,
      release: 1,
    }));
    const state = { feet, canine: true, steps: 0, freeze: false };
    actor.userData.footsteps = { state };
    let angle = 0,
      s = 0,
      c = 1,
      size = 1,
      x = 0,
      z = 0,
      t = -Infinity,
      dt = 0,
      reset = true;
    function begin(unit, now, heading = actor.rotation.y, restart = false) {
      dt = now - t;
      const p = unit.footOrigin ?? actor.position;
      reset = restart || dt < 0 || dt > 0.315 || hypot(p.x - x, p.z - z) > 3.31 || !!unit.fall;
      t = now;
      x = p.x;
      z = p.z;
      angle = heading;
      s = sin(angle);
      c = cos(angle);
      size = actor.scale.y;
      state.freeze = unit.iceTime > 0;
      for (const f of feet) {
        if (reset) {
          f.locked = false;
          f.air = 0;
          f.swing = 0;
          f.loaded = false;
          f.release = 1;
        }
        if (reset || dt > 0) f.strike = 0;
      }
    }
    function place(i, l, forward, roll, lift, arc, landing, load, weight) {
      const f = feet[i],
        sole = f.sole,
        hip = l.a.position;
      const { d, front, high, low, ankle } = l;
      const side = front ? 1 : -1;
      // A rolling paw unloads at the heel, leaving the toe last.
      const pitch = arc * (0.517 - side * 0.715) + 0.391 * lift;
      const tilt = (front ? -0.083 : -0.319) - 0.715 * arc * side;
      let u = hip.x + roll * 0.87,
        v = hip.z + forward - sin(tilt) * ankle;
      const height = 0.185 * lift + 0.512 * arc;
      let turn = d * (front ? 0.041 : 0.104);
      // A support must lift before crossing the other leg. The short
      // recovery step also handles pivots during the circling gait.
      if (f.locked && height > 0.006) {
        f.locked = false;
        f.swing = 0;
        f.release = 0;
        f.startX = f.x;
        f.startZ = f.z;
        f.startTurn = f.turn;
      }
      if (f.release < 1) {
        // Peel the pad off its own plant, then reach into the stride.
        // Crouching can leave a hind paw well ahead of the hip.
        f.release = min(1, f.release + max(0, dt) / (landing ? 0.084 : 0.112));
        const k = smooth(f.release);
        u = f.startX + (u - f.startX) * k;
        v = f.startZ + (v - f.startZ) * k;
        turn = f.startTurn + (turn - f.startTurn) * k;
      }
      if (f.locked) {
        const dx = (f.stampX - x) / size,
          dz = (f.stampZ - z) / size;
        const px = c * dx - s * dz,
          pz = s * dx + c * dz;
        const a = atan2(sin(f.heading - angle), cos(f.heading - angle));
        const distance = hypot(px - u, pz - v);
        const unsafe = px * d < 0.072 || Math.abs(a) > 0.68 || distance > 0.405;
        const step = hypot(px - hip.x, pz - hip.z + sin(tilt) * ankle);
        const span = hypot(step, hip.y - 0.099 - ankle * cos(tilt));
        if (!f.swing && (unsafe || span > high + low - 0.004)) f.swing = 0.001;
        if (f.swing) {
          const k = (f.swing = min(1, f.swing + max(dt, 0) / 0.143));
          const blend = smooth(k);
          u = px + (u - px) * blend;
          v = pz + (v - pz) * blend;
          turn = a + (turn - a) * blend;
          if (k === 1) {
            f.swing = 0;
            f.locked = false;
          }
        } else {
          u = px;
          v = pz;
          turn = a;
        }
      }
      f.turn = turn;
      f.pitch = pitch;
      f.clearance = height + 0.079 * sin(f.swing * PI);
      f.x = u;
      f.z = v;
      footing.fit(f, sole, 0.004);
      // Invert the final segment to obtain the wrist target, then solve
      // the two rigid bones above it. Only shorten the horizontal stride
      // if the fully extended leg would miss the floor.
      const target = sole.target;
      const offset = sin(tilt) * ankle;
      target.x += sin(turn) * offset;
      target.z += cos(turn) * offset;
      target.y += cos(tilt) * ankle;
      const dx = target.x - hip.x,
        dz = target.z - hip.z;
      const reach = high + low - 0.001;
      const flat = max(0, reach * reach - (target.y - hip.y) ** 2);
      const d2 = dx * dx + dz * dz;
      if (d2 > flat) {
        const w = sqrt(flat / d2);
        // In flight an extended elbow may lift the pad. The wrist
        // continues forward instead of snapping under the shoulder.
        const keep = smooth((f.clearance - 0.004) / 0.132);
        const k = w + (1 - w) * keep;
        target.x = hip.x + dx * k;
        target.z = hip.z + dz * k;
        f.x += dx * (k - 1);
        f.z += dz * (k - 1);
        target.y = max(target.y, hip.y - sqrt(max(0, reach * reach - k * k * d2)));
      }
      sole.tilt = tilt;
      footing.bend(sole, hip, target, turn + d * 0.097, front ? -1 : 1);
      l.foot.rotation.set(pitch - tilt, 0, 0);
      // Strike on the transition back to support. Re-posing a frame
      // for a contact query or a photograph cannot double the step.
      if (landing && arc > 0.027) f.loaded = true;
      if (f.clearance > 0.006) {
        f.air += max(0, min(dt, 0.12));
        return;
      }
      if (!f.locked) {
        f.stampX = x + size * (c * f.x + s * f.z);
        f.stampZ = z + size * (c * f.z - s * f.x);
        f.release = 1;
        f.heading = angle + turn;
        f.locked = true;
      }
      if (!reset && !state.freeze && (f.air > 0.049 || f.loaded) && !f.strike) {
        const land = f.loaded || weight > 0.28;
        f.kind = land ? "land" : "plant";
        f.strike = land ? (front ? 1.03 : 0.824) * load : min(0.847, 0.263 + f.air * 2.27);
        state.steps++;
      }
      f.loaded = false;
      f.air = 0;
    }
    return { begin, place };
  }
  return { bind };
})();
