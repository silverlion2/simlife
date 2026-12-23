"use strict";
// Handed short blades. Geometry, cutting edge constraints and light
// trails all sample this one section in the individual grip's frame.
Art.sabers = (() => {
  const { T } = Art;
  const { min, max, sin, cos, PI } = Math;
  const sections = [
    [-0.062, 0.149, 0.064, 0.148, 0.032],
    [-0.086, 0.291, 0.109, 0.284, 0.057],
    [-0.058, 0.383, 0.087, 0.405, 0.049],
    [-0.066, 0.533, 0.126, 0.558, 0.041],
    [-0.097, 0.731, 0.148, 0.736, 0.049],
    [-0.139, 0.841, 0.102, 0.947, 0.035],
    [-0.137, 1.013, -0.016, 1.086, 0.022],
    [-0.174, 1.187, -0.17, 1.189, 0.002],
  ];
  function edge(t, out) {
    const y = t * sections.at(-1)[3];
    let i = 1;
    while (i < sections.length - 1 && y > sections[i][3]) i++;
    const a = sections[i - 1],
      b = sections[i];
    return out.set(a[2] + ((b[2] - a[2]) * (y - a[3])) / (b[3] - a[3]), y, 0);
  }
  const marks = new WeakMap();
  function remember(cut, hand, at, actor, spot, preview = false) {
    const i = hand > 0 ? 1 : 0;
    let swings = marks.get(cut);
    if (!swings) marks.set(cut, (swings = []));
    const old = swings[i];
    if (old && !old.preview) return;
    swings[i] = {
      actor,
      spot,
      at,
      hand,
      preview,
      tip: null,
      previous: old?.tip,
      normal: spot.surface.clone().negate(),
    };
  }
  function contact(cut, hit, actor, spot) {
    if (
      cut?.id !== 6 ||
      cut.crossing ||
      cut.special ||
      cut.wide ||
      cut.fixture ||
      !(hit.source === "blade" || hit.source === "cross")
    )
      return;
    const hand = hit.yaw < 0 ? 1 : -1;
    if (cut.parts.some((p) => p.hand === hand)) remember(cut, hand, cut.age, actor, spot);
  }
  const V = () => new T.Vector3(),
    Q = () => new T.Quaternion();
  const up = V().set(0, 1, 0),
    shoulder = V(),
    grip = V(),
    aim = V(),
    wanted = V(),
    guide = V(),
    home = V();
  const original = Q(),
    inverse = new T.Matrix4(),
    basis = new T.Matrix4();
  const ease = (t) => ((t = min(1, max(0, t))), t * t * (3 - 2 * t));
  const reach = 0.838;
  const tilt = V(),
    flat = V(),
    aimY = V(),
    aimX = V(),
    aimZ = V(),
    delta = V(),
    result = Q();
  const norm = V(),
    radial = V(),
    swing = V(),
    start = V(),
    prior = Q();
  const contour = sections.slice(3).map((a) => V().set(a[2], a[3], 0));
  // Trace the neutral curve through the middle of the metal in
  // world space. Reject a pose if the arm would be driving the blade
  // through another shell behind the struck triangle.
  const probe = { actor: null, pick: new T.Matrix4() };
  const scanStart = V(),
    scanEnd = V(),
    alongBlade = V();
  const spine = sections.slice(1).map(([x, y, r, t]) => V().set((x + r) * 0.5, (y + t) * 0.5, 0));
  const core = [
    V().set(0, 0.296, 0),
    V().set(0.017, 0.735, 0),
    V().set(-0.064, 1.027, 0),
    V().set(-0.171, 1.186, 0),
  ];
  const flank = [-1, 1].map((s) => core.map((p, i) => p.clone().setX(p.x + s * [0.041, 0.056, 0.028, 0][i])));
  function inFront(grip, q) {
    return trace(core, grip, q) && trace(spine, grip, q);
  }
  function trace(spine, grip, q) {
    scanStart.copy(spine[0]).applyQuaternion(q).add(grip);
    for (let k = 1; k < spine.length; k++) {
      scanEnd.copy(spine[k]).applyQuaternion(q).add(grip);
      const ray = alongBlade.subVectors(scanEnd, scanStart);
      const l = ray.length() - (k === spine.length - 1 ? 0.015 : 0);
      if (!Art.glance.clearLine(probe, scanStart, ray.normalize(), l)) return false;
      scanStart.copy(scanEnd);
    }
    return true;
  }
  // Roll the curved edge about the incoming normal. For each roll,
  // choose the outermost point of the forged section, then test where
  // this would put the hilt, rather than aiming the tip through the target.
  const pitches = [0.199, 0.395, 0.686, 0.848, 1.029, 1.24, 1.477, 1.662, 1.851].map((t) => {
    const x = cos(t),
      y = sin(t);
    let contact,
      far = -Infinity;
    for (const p of contour) {
      const d = x * p.x + y * p.y;
      if (d > far) {
        far = d;
        contact = p;
      }
    }
    return { x, y, contact };
  });
  const family = [0, 0.531, -0.531, 1.028, -1.028, 1.82, -1.82, 2.418, -2.418, PI];
  const toward = V(),
    candidate = V(),
    roll = V(),
    centre = V();
  function fit(m) {
    const hand = m.hand;
    const direct = toward.subVectors(aim, shoulder).normalize();
    const distance = aim.distanceTo(shoulder);
    radial.subVectors(aim, home).setY(0).normalize();
    swing.set(-hand * radial.z, -0.203, hand * radial.x).normalize();
    wanted
      .copy(shoulder)
      .addScaledVector(radial, min(0.675, distance * 0.337))
      .addScaledVector(swing, -0.072);
    wanted.y -= 0.232;
    let penalty = Infinity,
      tries = 0;
    probe.actor = m.actor;
    probe.pick.copy(m.actor.matrixWorld).invert();
    const best = { rotation: Q(), point: null };
    const plan = m.previous;
    const path = plan && plan.point;
    if (path) roll.copy(path).applyQuaternion(plan.rotation).negate().add(aim);
    const outward = m.normal.dot(direct) > 0.12;
    for (let j = 0; j < 6; j++) {
      switch (j) {
        case 0:
          norm.copy(direct);
          break;
        case 1:
          norm.copy(radial).lerp(swing, 0.474);
          break;
        case 2:
          norm.copy(radial).lerp(swing, 0.16);
          break;
        case 3:
          norm.copy(radial).lerp(swing, 0.773);
          break;
        case 4:
          if (!outward) continue;
          norm.copy(m.normal);
          break;
        default:
          if (!outward) continue;
          norm.copy(m.normal).lerp(direct, 0.517);
      }
      norm.normalize();
      flat.subVectors(aim, wanted).projectOnPlane(norm);
      if (flat.lengthSq() < 0.00001) flat.copy(swing).negate().projectOnPlane(norm);
      flat.normalize();
      for (const turn of family) {
        tilt.copy(flat).applyAxisAngle(norm, turn);
        for (const { x, y, contact } of pitches) {
          aimX.copy(norm).multiplyScalar(x).addScaledVector(tilt, -y);
          aimY.copy(norm).multiplyScalar(y).addScaledVector(tilt, x);
          candidate.copy(aim).addScaledVector(aimX, -contact.x).addScaledVector(aimY, -contact.y);
          const r = candidate.distanceTo(shoulder);
          const loss = max(0, r - reach, 0.164 - r);
          let cost =
            154 * loss * loss +
            10 * loss +
            0.44 * (r - 0.707) ** 2 +
            0.715 * candidate.distanceToSquared(wanted) +
            0.133 * (1 - aimX.dot(swing)) +
            0.061 * (1 - aimY.dot(direct)) +
            0.121 * max(0, -aimX.dot(direct)) +
            (outward ? 0.083 * (1 - norm.dot(m.normal)) : 0);
          if (cost >= penalty) continue;
          // The projection at the grip and at the curved tip must stay
          // clear of the wielder's own trunk. Both arms can be active.
          centre.copy(candidate).addScaledVector(aimY, 0.413);
          const gap = (v) => Math.hypot(v.x - home.x, v.z - home.z);
          const guard = max(0, 0.371 - gap(candidate), 0.392 - gap(centre));
          cost += 53 * guard * guard;
          if (cost >= penalty) continue;
          aimZ.crossVectors(aimX, aimY);
          result.setFromRotationMatrix(basis.makeBasis(aimX, aimY, aimZ));
          const u = max(0, min(0.69, -aimY.dot(delta.subVectors(candidate, shoulder))));
          centre.copy(candidate).addScaledVector(aimY, u);
          cost += 80 * max(0, 0.393 - centre.distanceTo(shoulder)) ** 2;
          if (path)
            cost += 11 * (1 - Math.abs(result.dot(plan.rotation))) + 6 * candidate.distanceToSquared(roll);
          if (cost >= penalty) continue;
          if (tries++ > 85 || !inFront(candidate, result)) cost += 1.06;
          if (cost >= penalty) continue;
          penalty = cost;
          best.rotation.copy(result);
          best.point = contact;
        }
      }
    }
    return best;
  }
  const oldGrip = V(),
    oldPose = Q(),
    bodyRot = Q(),
    drawn = V();
  // Pick a continuous branch at a half turn. Re-selecting the
  // shortest path every frame can spin the wrist 180 degrees back.
  const twist = Q();
  function turn(m, old, goal, k, age) {
    twist.copy(old).invert().multiply(goal).normalize();
    const next = m.phase && m.age <= age && k < 0.9999;
    if ((next ? m.phase.dot(twist) : twist.w) < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
    (m.phase ??= Q()).copy(twist);
    m.age = age;
    const length = Math.hypot(twist.x, twist.y, twist.z);
    if (length < 0.000001) return original.copy(old);
    const t = Math.atan2(length, twist.w) * k;
    const v = sin(t) / length;
    return original.copy(old).multiply(twist.set(twist.x * v, twist.y * v, twist.z * v, cos(t)));
  }
  // Follow a close surface while drawing the hand back. The contact
  // pivot stays on the selected edge. Other poses can draw the elbow
  // out of a packed line or lift the point over the nearest obstacle.
  const steer = V(),
    bit = V(),
    right = V(),
    handoff = V(),
    testGrip = V();
  const sweepTurn = Q(),
    sampleQ = Q();
  const sweeps = [0, PI * 0.5, -PI * 0.5, PI, 0.76, -0.76, 2.38, -2.38];
  // Intersect the weapon sphere about the contact with the two-link
  // arm's reach. The same constraint applies to a pinned deflection.
  function anchor(q, point, dest) {
    const length = point.length();
    start.copy(point).applyQuaternion(q).normalize();
    const dist = max(0.001, shoulder.distanceTo(aim));
    toward.subVectors(aim, shoulder).normalize();
    const limit = (l) => (dist * dist + length * length - l * l) / (2 * dist * length);
    const cosine = start.dot(toward);
    const z = min(1, max(-1, limit(reach), min(limit(0.161), cosine)));
    if (Math.abs(z - cosine) > 1e-7) {
      delta.copy(start).projectOnPlane(toward);
      if (delta.lengthSq() < 1e-8) delta.copy(up).projectOnPlane(toward);
      if (delta.lengthSq() < 1e-8) delta.set(1, 0, 0).projectOnPlane(toward);
      delta.setLength(Math.sqrt(max(0, 1 - z * z))).addScaledVector(toward, z);
      q.premultiply(prior.setFromUnitVectors(start, delta));
    }
    dest.copy(point).applyQuaternion(q).negate().add(aim);
  }
  function bendAxes(q, hand) {
    steer.copy(up).applyQuaternion(q);
    right.crossVectors(up, steer).normalize().multiplyScalar(hand);
    if (right.lengthSq() < 0.001) right.set(hand, 0, 0);
    handoff.crossVectors(steer, right).normalize();
  }
  function bend(q, angle, slope) {
    bit.copy(right).multiplyScalar(cos(angle)).addScaledVector(handoff, sin(angle));
    sampleQ.copy(q).premultiply(sweepTurn.setFromAxisAngle(bit, slope));
  }
  function pull(q, grip, hand, plan, pin) {
    if (inFront(grip, q)) return;
    bendAxes(q, hand);
    for (const slope of [0.021, 0.044, 0.087, 0.135, 0.185, 0.249, 0.328, 0.407, 0.509, 0.632, 0.811]) {
      if (!pin) {
        testGrip.copy(grip).addScaledVector(radial, -slope * 0.618);
        if (testGrip.distanceTo(shoulder) < reach && inFront(testGrip, q)) {
          grip.copy(testGrip);
          return;
        }
      }
      for (const angle of sweeps) {
        bend(q, angle, slope);
        if (pin) anchor(sampleQ, plan.point, testGrip);
        else testGrip.copy(grip);
        const range = shoulder.distanceTo(testGrip);
        if (range < 0.157 || range > 0.842 || !inFront(testGrip, sampleQ)) continue;
        grip.copy(testGrip);
        q.copy(sampleQ);
        return;
      }
    }
  }
  // Work against the current joint transforms before the skin is
  // uploaded. The regular hit buffer still contains the preceding pose.
  const groups = new WeakMap(),
    beam = new T.Ray(),
    box = new T.Box3(),
    segment = new T.Box3();
  const rayFrom = V(),
    rayTo = V(),
    cornerA = V(),
    cornerB = V(),
    cornerC = V(),
    hitPoint = V(),
    wrist = V();
  const fromBlade = spine.map(() => V());
  function shell(actor) {
    const data = actor.userData.hitSurface;
    let list = groups.get(data);
    if (!list) {
      const { finish } = data.geom.attributes;
      const { hilt, secondBlade } = actor.userData;
      list = data.parts
        .filter((p) => p.joint !== hilt && p.joint !== secondBlade && finish.getX(p.offset / 3) !== 2)
        .map((p) => ({
          p,
          local: new T.Box3().setFromArray(p.p).expandByScalar(0.024),
          world: new T.Box3(),
          inverse: new T.Matrix4(),
        }));
      groups.set(data, list);
    }
    actor.updateWorldMatrix(true, true);
    for (const link of list) {
      link.world.copy(link.local).applyMatrix4(link.p.joint.matrixWorld);
      link.inverse.copy(link.p.joint.matrixWorld).invert();
    }
    return { list, index: data.geom.index.array };
  }
  function clear(body, start, q, curve) {
    box.makeEmpty();
    for (let k = 0; k < curve.length; k++)
      box.expandByPoint(fromBlade[k].copy(curve[k]).applyQuaternion(q).add(start));
    const idx = body.index;
    for (const link of body.list) {
      if (!link.world.intersectsBox(box)) continue;
      const { p, offset, indexStart, indexCount } = link.p;
      rayFrom.copy(fromBlade[0]).applyMatrix4(link.inverse);
      for (let k = 1; k < curve.length; k++) {
        rayTo.copy(fromBlade[k]).applyMatrix4(link.inverse);
        segment.min.copy(rayFrom).min(rayTo);
        segment.max.copy(rayFrom).max(rayTo);
        if (segment.intersectsBox(link.local)) {
          beam.origin.copy(rayFrom);
          beam.direction.subVectors(rayTo, rayFrom);
          const r = beam.direction.length();
          beam.direction.normalize();
          if (beam.intersectsBox(link.local))
            for (let i = indexStart; i < indexStart + indexCount; i += 3) {
              cornerA.fromArray(p, 3 * idx[i] - offset);
              cornerB.fromArray(p, 3 * idx[i + 1] - offset);
              cornerC.fromArray(p, 3 * idx[i + 2] - offset);
              if (
                beam.intersectTriangle(cornerA, cornerB, cornerC, false, hitPoint) &&
                hitPoint.distanceToSquared(rayFrom) < r * r
              )
                return false;
            }
        }
        rayFrom.copy(rayTo);
      }
    }
    return true;
  }
  const staged = Q(),
    localRotation = Q();
  const parked = V(),
    choice = Q();
  function separate(actor, chest, arms, c, list) {
    const armour = shell(actor);
    for (let i = 0; i < 2; i++) {
      const m = list[i];
      if (m && !m.preview && c.age === m.at) continue;
      const arm = arms[i];
      const other = m ?? list[1 - i];
      probe.actor = other.actor;
      probe.pick.copy(other.actor.matrixWorld).invert();
      arm.weapon.getWorldPosition(wrist);
      arm.weapon.getWorldQuaternion(staged);
      const clearOfBoth = (q) =>
        clear(armour, wrist, q, core) &&
        clear(armour, wrist, q, spine) &&
        inFront(wrist, q) &&
        flank.every((b) => clear(armour, wrist, q, b) && trace(b, wrist, q));
      // Retain the previous recovery bearing at a tight rim. First
      // try the reachable turn instead of skipping from one side of a
      // bracer to the other in a single step.
      const settle = (q) => {
        arm.weapon.parent.getWorldQuaternion(localRotation);
        arm.weapon.quaternion.copy(localRotation.invert()).multiply(q);
        arm.fist.quaternion.copy(arm.weapon.quaternion);
      };
      if (m && !m.preview && c.age > m.at && m.bearing && c.age >= m.bearingAge) {
        const budget = 59 * (c.age - m.bearingAge);
        const arc = m.bearing.angleTo(staged);
        if (arc > budget + 0.001) staged.slerp(m.bearing, 1 - budget / arc);
      }
      if (clearOfBoth(staged)) {
        settle(staged);
        continue;
      }
      bendAxes(staged, i ? 1 : -1);
      let best = Infinity;
      rotate: for (const slope of [0.031, 0.069, 0.121, 0.182, 0.238, 0.307, 0.398, 0.496]) {
        if (slope >= best) break rotate;
        for (const angle of sweeps) {
          bend(staged, angle, slope);
          if (!clearOfBoth(sampleQ)) continue;
          let score = slope;
          if (m?.bearing && c.age >= m.bearingAge) score += 0.97 * max(0, sampleQ.angleTo(m.bearing) - 0.45);
          if (score >= best) continue;
          best = score;
          choice.copy(sampleQ);
        }
      }
      if (best < Infinity) {
        settle(choice);
        continue;
      }
      parked.copy(wrist);
      arm.upper.getWorldPosition(shoulder);
      retract: for (const shift of [0.041, 0.088, 0.14, 0.224, 0.307]) {
        for (const yaw of [0, 1.12, -1.12, PI, -2.12, 2.12]) {
          wrist
            .copy(parked)
            .addScaledVector(right, shift * cos(yaw))
            .addScaledVector(handoff, shift * sin(yaw));
          const r = wrist.distanceTo(shoulder);
          if (r > 0.838) wrist.sub(shoulder).setLength(0.835).add(shoulder);
          if (r < 0.179 || !clearOfBoth(staged)) continue;
          grip.copy(wrist).applyMatrix4(inverse);
          guide.set(i ? 1.077 : -1.077, -0.891, -0.573);
          Art.longarms.grasp(arm, chest, grip, guide, arm.grip, arm.inverse);
          arm.weapon.quaternion.copy(arm.inverse).multiply(localRotation.copy(staged).premultiply(bodyRot));
          arm.fist.quaternion.copy(arm.weapon.quaternion);
          if (!i) shell(actor);
          break retract;
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      const m = list[i];
      if (!m || m.preview) continue;
      arms[i].weapon.getWorldQuaternion((m.bearing ??= Q()));
      m.bearingAge = c.age;
    }
    probe.actor = null;
  }
  function pose(c, actor, chest, arms) {
    const list = marks.get(c);
    if (!list || !actor?.userData.hitSurface) return;
    const body = chest.parent;
    body.updateWorldMatrix(true, false);
    inverse.copy(body.matrixWorld).invert();
    bodyRot.setFromRotationMatrix(inverse);
    home.setFromMatrixPosition(body.matrixWorld);
    // Finish a long reach with the chest while keeping both heels planted.
    let lean = 0;
    for (const m of list) {
      if (!m) continue;
      const arm = arms[m.hand > 0 ? 1 : 0];
      arm.upper.getWorldPosition(shoulder);
      const distance = shoulder.distanceTo(m.spot.world);
      lean = max(
        lean,
        min(0.285, max(0, distance - 1.965) * 1.1) *
          ease((c.age - m.at + 0.088) / 0.078) *
          (1 - ease((c.age - m.at - 0.023) / 0.11)),
      );
    }
    chest.position.z += lean;
    for (const m of list) {
      if (!m) continue;
      const age = c.age - m.at;
      const k = ease((c.age - max(0, m.at - 0.079)) / min(m.at, 0.079)) * (1 - ease((age - 0.017) / 0.103));
      if (!k) continue;
      const arm = arms[m.hand > 0 ? 1 : 0];
      const point = m.spot;
      aim.copy(point.world);
      if ((m.preview || age > 0) && point.joint?.scale.x > 0.1) {
        point.joint.updateWorldMatrix(true, false);
        drawn.copy(point.local).applyMatrix4(point.joint.matrixWorld);
        if (drawn.distanceToSquared(aim) < 0.353) aim.lerp(drawn, m.preview ? 1 : ease(age / 0.063));
      }
      arm.weapon.getWorldPosition(oldGrip);
      arm.weapon.getWorldQuaternion(oldPose);
      shoulder.setFromMatrixPosition(arm.upper.matrixWorld);
      if (!m.tip) {
        if (m.preview) {
          // Predict the shoulder at full extension, not at the first
          // wind-up pose, where it is still drawn back.
          shoulder.set(m.hand * 0.39, 1.595, 0.093).applyMatrix4(body.matrixWorld);
          const extra = max(0, shoulder.distanceTo(aim) - 1.96);
          shoulder.addScaledVector(delta.subVectors(aim, shoulder).normalize(), extra);
        }
        m.tip = fit(m);
        shoulder.setFromMatrixPosition(arm.upper.matrixWorld);
      }
      const plan = m.tip;
      if (!plan.point) continue;
      result.copy(plan.rotation);
      anchor(result, plan.point, grip);
      grip.lerp(oldGrip, 1 - k);
      turn(m, oldPose, result, k, c.age);
      probe.actor = m.actor;
      probe.pick.copy(m.actor.matrixWorld).invert();
      radial.subVectors(aim, home).setY(0).normalize();
      const pin = !m.preview && age === 0;
      const shift = max(0, min(1, (2.36 - aim.distanceTo(home)) / 0.85));
      const pullback = 4 * k * (1 - k) * shift;
      grip.addScaledVector(radial, -0.096 * pullback);
      grip.x += m.hand * 0.258 * cos(c.angle) * pullback;
      grip.z -= m.hand * 0.258 * sin(c.angle) * pullback;
      delta.subVectors(grip, shoulder);
      if (delta.length() > 0.842) grip.copy(shoulder).addScaledVector(delta, reach / delta.length());
      pull(original, grip, m.hand, plan, pin);
      grip.applyMatrix4(inverse);
      original.premultiply(bodyRot);
      guide.set(m.hand * 1.077, -0.891, -0.573);
      Art.longarms.grasp(arm, chest, grip, guide, arm.grip, arm.inverse);
      arm.weapon.quaternion.copy(arm.inverse).multiply(original);
      arm.fist.quaternion.copy(arm.weapon.quaternion);
    }
    separate(actor, chest, arms, c, list);
  }
  return { sections, edge, remember, contact, pose };
})();
