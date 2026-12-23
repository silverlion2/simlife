"use strict";
// A guard's swinging blade is rigid. The location of the stop belongs to
// the receiver. Fit the attacker's elbow to that location, without moving
// either fighter's feet or changing the result of the simulation.
Art.bindSteel = (() => {
  const { T } = Art;
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const { sin, cos, min, max } = Math;
  const smooth = (x) => {
    x = min(1, max(0, x));
    return x * x * (3 - 2 * x);
  };
  const X = v(),
    Y = v(),
    Z = v(),
    m = new T.Matrix4(),
    up = v().set(0, 1, 0);
  const trial = v(),
    point = v(),
    shoulder = v(),
    facing = q(),
    swing = q(),
    orient = q();
  const oldUpper = q(),
    oldLower = q(),
    oldHilt = q(),
    guide = v(),
    wrist = v(),
    hand = q(),
    desired = v();
  // Each entry is a supporting plane on the actual axe, cleaver or
  // sword. A tip is often the wrong answer for a broad, curved edge.
  function hull(actor, axe) {
    const { hilt, hitSurface } = actor.userData;
    const parts = hitSurface.parts.filter((p) => p.joint === hilt);
    const profiles = [];
    for (let j = 0; j <= 13; j++) {
      const turn = -0.042 + j * 0.115;
      for (let k = 0; k <= 8; k++) {
        const tilt = -1.12 + k * 0.176;
        const d = axe ? -1 : 1;
        X.set(-sin(turn) * d, 0, cos(turn) * d);
        Y.set(cos(turn) * cos(tilt), sin(tilt), sin(turn) * cos(tilt));
        Z.crossVectors(X, Y);
        const orientation = q().setFromRotationMatrix(m.makeBasis(X, Y, Z));
        let far = -Infinity;
        const edge = v();
        for (const { p } of parts) {
          for (let i = 0; i < p.length; i += 3) {
            const depth = p[i] * X.z + p[i + 1] * Y.z + p[i + 2] * Z.z;
            if (depth > far) {
              far = depth;
              edge.fromArray(p, i);
            }
          }
        }
        if (!Number.isFinite(far) || edge.y < 0.418) continue;
        profiles.push({ tilt, turn, orientation, edge, reach: edge.clone().applyQuaternion(orientation) });
      }
    }
    return profiles;
  }

  function choose(options, tip, shoulder) {
    let score = Infinity,
      best = null;
    for (const o of options) {
      trial.subVectors(tip, o.reach);
      const length = trial.distanceTo(shoulder);
      const error = max(0, length - 0.825, 0.204 - length);
      // Prefer a loaded forearm rather than a locked elbow. Keep
      // the crossguard clear of the cheek and swing across the body.
      const cost =
        error * error * 392 +
        (length - 0.686) ** 2 * 0.71 +
        (trial.y - 1.67) ** 2 * 0.43 +
        (trial.x + 0.793) ** 2 * 0.527 +
        (trial.z - 0.334) ** 2 * 0.971 +
        max(0, 0.118 - trial.z) ** 2 * 4 +
        max(0, trial.x + 0.413) ** 2 * 2.31 +
        (o.tilt + 0.208) ** 2 * 0.236;
      if (cost < score) {
        score = cost;
        best = o;
      }
    }
    return best;
  }
  // Presentation only, stored with the current rig. No target references
  // in the world, damage log or save. Invalidated at the next wind-up.
  function intercept(view, x, z, hit, incoming, caught) {
    for (const [e, actor] of view.units) {
      if (e.x !== x || e.z !== z || !(e.swing > 0) || !actor.userData.canBind) continue;
      actor.userData.bind = {
        hit: hit.clone(),
        angle: incoming,
        caught,
        solution: null,
      };
      break;
    }
  }
  const advance = 0.157;
  function approach(view, e, actor) {
    const data = actor.userData,
      g = view.game,
      h = g.h;
    const wind = e.wind;
    if (!wind || wind.ranged || wind.t > advance || e.stun > 0) return;
    const bearing = Math.atan2(h.x - e.x, h.z - e.z);
    const ahead = Math.cos(bearing - wind.angle) > 0.16;
    const range = Frost.distance(e, h);
    // After a dodge, continue into the space that was threatened.
    const miss = !ahead || range > wind.range;
    const angle = miss ? wind.angle : bearing;
    const block = !miss && FrostFencing.incomingGuard(g, e);
    let hit = null;
    if (block) {
      const surf = view.hero.userData.hitSurface;
      const spot = surf.spot;
      hit = FrostFX.surface.intercept(view.hero, { block, angle: h.angle })?.world;
      surf.spot = spot;
    }
    const distance = miss ? wind.range * 0.726 : range - 0.391;
    hit ??= v().set(e.x + sin(angle) * distance, 1.33, e.z + cos(angle) * distance);
    data.bind = { hit, angle, caught: !!block, wind, miss };
  }
  function resolve(actor, unit, t, body, upper, arms, p) {
    const data = actor.userData,
      lock = data.bind;
    if (!lock) return;
    // Render the exact stop once, including frames on which the game
    // integrated several substeps before a single WebGL draw.
    const preparing = unit.wind && unit.wind === lock.wind;
    const age = preparing ? -unit.wind.t : max(0, t - (lock.first ??= t));
    if (unit.fall || (!preparing && (unit.wind || !(unit.swing > 0) || age >= 0.304))) {
      data.bind = null;
      return;
    }
    const b = lock.caught,
      arm = arms[0],
      other = arms[1];
    const pull = max(0, -age / advance);
    const w = preparing ? smooth(1 - pull) : 1 - smooth((age - 0.097) / 0.2);
    // Clear the defender's space as the weapon arm comes forward.
    const incident = lock.angle - unit.angle;
    facing.setFromAxisAngle(up, incident);
    point.copy(lock.hit);
    actor.worldToLocal(point);
    point.sub(body.position);
    swing.copy(facing).invert();
    point.applyQuaternion(swing);
    // Lean from the hip to reach a glancing stop near the end of the
    // attack range. Stay back when the two fighters are chest to chest.
    const lean = smooth((point.z - 0.74) / 1.32);
    upper.rotation.y += (-0.196 + 0.343 * lean - upper.rotation.y) * w;
    const close = smooth((1.19 - point.z) / 0.774);
    upper.rotation.x += (-0.086 + 0.269 * lean - 0.153 * close - upper.rotation.x) * w;
    upper.rotation.z += (0.041 + 0.083 * close - upper.rotation.z) * w;
    const turnBody = Math.atan2(sin(incident), cos(incident));
    upper.quaternion.premultiply(orient.setFromAxisAngle(up, w * turnBody));
    other.upper.rotation.x += 1.09 * w;
    other.upper.rotation.z += 0.153 * w;
    other.lower.rotation.x += 0.151 * w;
    other.weapon.rotation.x -= 1.13 * w;
    const time = smooth(age / (b ? 0.165 : 0.201));
    if (!lock.solution) {
      shoulder
        .copy(arm.upper.position)
        .applyQuaternion(upper.quaternion)
        .add(upper.position)
        .applyQuaternion(swing);
      const edges = (data.hull ??= hull(actor, p.zone === 0));
      lock.solution = choose(edges, point, shoulder);
      if (!lock.solution) {
        data.bind = null;
        return;
      }
    }
    const o = lock.solution;
    // An edge caught by a successful parry recoils laterally. Otherwise
    // let it scrape a short distance and roll off the contact plane.
    const recoil = (b ? 0.648 : 0.224) * time + 0.652 * pull;
    const slip = (b ? -0.293 : 0.411) * time - 0.452 * pull;
    const rise = (b ? 0.427 : -0.298) * time + 0.671 * pull;
    const bounce = preparing ? 0 : (b ? 0.104 : 0.035) * sin(age * 65) * Math.exp(-age * 16);
    const turn = incident + (b ? 0.563 : 0.22) * time + pull * 0.723;
    orient.setFromAxisAngle(up, turn).multiply(o.orientation);
    point.x += slip;
    point.y += rise;
    point.z -= recoil + bounce;
    point.applyQuaternion(facing);
    desired.copy(o.edge).applyQuaternion(orient);
    point.sub(desired);
    // A wide opponent or very close guard can need another few
    // centimetres. Turn the shoulder about the sternum just far enough
    // to keep both arm lengths and the grip rigid.
    shoulder.copy(arm.upper.position).applyQuaternion(upper.quaternion);
    trial.subVectors(point, upper.position);
    const reach = shoulder.distanceTo(trial);
    if (reach > 0.831) {
      const a = shoulder.length(),
        d = trial.length();
      const cosA = (a * a + d * d - 0.831 * 0.831) / (2 * a * d);
      const turn = shoulder.angleTo(trial) - Math.acos(min(1, max(-1, cosA)));
      if (turn > 0) {
        X.crossVectors(shoulder, trial).normalize();
        if (X.lengthSq() > 0.99)
          upper.quaternion.premultiply(swing.setFromAxisAngle(X, min(0.201, turn) * w));
      }
    }
    oldUpper.copy(arm.upper.quaternion);
    oldLower.copy(arm.lower.quaternion);
    oldHilt.copy(arm.weapon.quaternion);
    Art.longarms.grasp(arm, upper, point, guide.set(-1, -0.643, -0.128), wrist, hand);
    arm.weapon.quaternion.copy(hand).multiply(orient);
    arm.upper.quaternion.slerp(oldUpper, 1 - w);
    arm.lower.quaternion.slerp(oldLower, 1 - w);
    arm.weapon.quaternion.slerp(oldHilt, 1 - w);
  }
  return { intercept, approach, resolve };
})();
