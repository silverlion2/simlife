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
      incoming: old?.latest?.frame,
      seen: old?.latest?.age,
      from: old?.latest?.point,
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
  const { humerus, forearm } = Art.physique.body;
  const extension = humerus + forearm,
    reach = extension - 0.006;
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
        if (range < 0.157 || range > extension - 0.002 || !inFront(testGrip, sampleQ)) continue;
        grip.copy(testGrip);
        q.copy(sampleQ);
        return;
      }
    }
  }
  // A parrying weapon can get between the blade and the originally
  // anticipated target. The same impact must then land near the guard,
  // or further down the curved edge. Try reachable poses in order of
  // motion, doing the expensive surface checks only for the best ones.
  const blocks = Array.from({ length: 19 }, (_, j) => edge(1 - j / 22, V()));
  const narrowTurn = Q(),
    arcPool = [];
  function redirect(m, i, age, arm, armour) {
    const { clear } = Art.clearance;
    if (!m.from || !m.incoming || !m.tip?.point) return false;
    const dt = age - m.seen;
    if (
      m.from.distanceTo(wrist) <= max(0.397, 39 * dt) &&
      m.incoming.angleTo(staged) <= max(0.683, 68 * dt) &&
      trace(core, wrist, staged)
    )
      return false;
    aim.copy(m.spot.world);
    arm.upper.getWorldPosition(shoulder);
    bendAxes(m.incoming, i ? 1 : -1);
    const options = [];
    // When the other blade is already against the knuckles, prefer
    // bearing it on the strong of our blade, just above the quillons.
    const inside = m.from.distanceToSquared(aim) < 0.35 * 0.35;
    for (const arc of [0, 0.093, 0.193, 0.351, 0.486, 0.644]) {
      for (const angle of sweeps) {
        if (!arc && angle) break;
        bend(m.incoming, angle, arc);
        narrowTurn.copy(sampleQ);
        for (const point of blocks) {
          sampleQ.copy(narrowTurn);
          anchor(sampleQ, point, testGrip);
          const radius = testGrip.distanceToSquared(shoulder);
          if (radius < 0.157 ** 2 || radius > reach * reach + 1e-6) continue;
          const step = m.from.distanceToSquared(testGrip);
          if (step > 0.391 * 0.391) continue;
          const turn = m.incoming.angleTo(sampleQ);
          if (turn > 0.67) continue;
          const option = (arcPool[options.length] ??= { pos: V(), frame: Q(), point, cost: 0 });
          option.pos.copy(testGrip);
          option.frame.copy(sampleQ);
          option.point = point;
          option.cost = step + 0.18 * turn * turn + (inside && point.y > 0.295 ? 0.23 : 0);
          options.push(option);
        }
      }
    }
    options.sort((a, b) => a.cost - b.cost);
    for (const { pos, frame, point } of options) {
      if (!trace(core, pos, frame) || !clear(armour, pos, frame, core)) continue;
      m.tip.rotation.copy(frame);
      m.tip.point = point;
      testGrip.copy(pos);
      return true;
    }
    return false;
  }
  const wrist = V();
  const staged = Q(),
    localRotation = Q();
  const parked = V(),
    choice = Q();
  // Derive constraints from the preceding simulation sample. A redraw
  // at the same stroke age must reuse that sample, including the slide
  // of a hand over a shield rim. Alternate two records per active edge.
  function record(holder, item, age) {
    if (holder.latest?.age !== age) {
      const spare = holder.previousGrip;
      holder.previousGrip = holder.latest;
      holder.latest = spare || { point: V(), frame: Q() };
    }
    holder.latest.age = age;
    item.getWorldQuaternion(holder.latest.frame);
    item.getWorldPosition(holder.latest.point);
  }
  function separate(actor, chest, arms, c, list) {
    const { shell, clear } = Art.clearance;
    const armour = shell(actor);
    hands: for (let i = 0; i < 2; i++) {
      const m = list[i];
      const pinned = m && !m.preview && c.age === m.at;
      const arm = arms[i];
      const holder = m ?? list;
      const last = holder.latest?.age === c.age ? holder.previousGrip : holder.latest;
      const prior = last?.frame, from = last?.point;
      const dt = last ? c.age - last.age : -1;
      const guided = m && prior && dt >= 0;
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
      const translate = (p, q) => {
        grip.copy(p).applyMatrix4(inverse);
        guide.set(i ? 1.077 : -1.077, -0.891, -0.573);
        Art.longarms.grasp(arm, chest, grip, guide, arm.grip, arm.inverse);
        arm.weapon.quaternion.copy(arm.inverse).multiply(localRotation.copy(q).premultiply(bodyRot));
        arm.fist.quaternion.copy(arm.weapon.quaternion);
        if (!i || !pinned) shell(actor);
        if (pinned) return;
        // A withdrawal shifts the elbow as well as the hilt. Test the
        // final vambrace against the strong of the blade before settling.
        arm.weapon.getWorldPosition(wrist);
        arm.weapon.getWorldQuaternion(staged);
        if (clear(armour, wrist, staged, core)) return;
        bendAxes(staged, i ? 1 : -1);
        for (const slope of [0.022, 0.046, 0.081, 0.138, 0.206, 0.294, 0.369]) {
          for (const angle of sweeps) {
            bend(staged, angle, slope);
            if (guided && sampleQ.angleTo(prior) > 78 * dt)
              continue;
            if (!clearOfBoth(sampleQ)) continue;
            settle(sampleQ);
            return;
          }
        }
      };
      // At a bind, pivot about the exact point on the curved edge.
      // A small change of elbow angle lifts the metal over a bent knee
      // without moving a spark or the target vertex.
      if (pinned) {
        if (redirect(m, i, c.age, arm, armour)) {
          translate(testGrip, m.tip.rotation);
          continue;
        }
        if (!clear(armour, wrist, staged, core) && m.tip?.point) {
          aim.copy(m.tip.point).applyQuaternion(staged).add(wrist);
          arm.upper.getWorldPosition(shoulder);
          bendAxes(staged, i ? 1 : -1);
          lift: for (const slope of [0.022, 0.046, 0.081, 0.138, 0.206, 0.294]) {
            for (const angle of sweeps) {
              bend(staged, angle, slope);
              anchor(sampleQ, m.tip.point, testGrip);
              if (!clear(armour, testGrip, sampleQ, core) || !inFront(testGrip, sampleQ)) continue;
              translate(testGrip, sampleQ);
              break lift;
            }
          }
        }
        continue;
      }
      if (guided && (m.preview || c.age > m.at)) {
        // Constrain the approach as well as the recovery. Under the
        // opponent's arm a change of clear side can otherwise whip the
        // wrist through more than fifty degrees before contact.
        const budget = (m.preview ? 69 : 59) * dt;
        const arc = prior.angleTo(staged);
        if (arc > budget + 0.001) staged.slerp(prior, 1 - budget / arc);
      }
      // A turn can carry the idle blade round the outside of a raised
      // shield, or do the same with the second edge of a paired attack.
      // Keep that hand close to its last clear arc. The leading edge
      // has a separate deadline and must be free to finish its stroke.
      const waiting = !m || (m.preview && c.parts[0].hand !== m.hand && c.age < c.wind);
      if (list.pivot && waiting && prior && from && dt >= 0 && c.age <= c.wind + 0.083) {
        const arc = prior.angleTo(staged);
        const limit = 60 * dt, travel = 41 * dt;
        if (arc > limit + 0.001) staged.slerp(prior, 1 - limit / arc);
        if (wrist.distanceTo(from) > travel + 0.001 || !clearOfBoth(staged)) {
          arm.upper.getWorldPosition(shoulder);
          parked.copy(wrist);
          for (const step of [1, 0.74, 0.5, 0.25, 0]) {
            wrist.subVectors(parked, from).clampLength(0, travel).multiplyScalar(step).add(from);
            const span = wrist.distanceTo(shoulder);
            if (span < 0.174) continue;
            if (span > reach) wrist.sub(shoulder).setLength(reach - 0.003).add(shoulder);
            if (wrist.distanceTo(from) > travel + 0.012) continue;
            for (const back of [0, 0.35, 0.68, 1]) {
              choice.copy(staged).slerp(prior, back);
              if (!clearOfBoth(choice)) continue;
              translate(wrist, choice);
              continue hands;
            }
          }
          wrist.copy(parked);
        }
      }
      const drawing = list.pivot && m?.preview && dt > 0;
      if (drawing && wrist.distanceTo(from) > 46 * dt) {
        arm.upper.getWorldPosition(shoulder);
        parked.copy(wrist);
        wrist.sub(from).setLength(46 * dt).add(from);
        if (wrist.distanceTo(shoulder) < reach && clearOfBoth(staged)) {
          translate(wrist, staged);
          continue;
        }
        wrist.copy(parked);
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
          if (guided) score += 2.7 * max(0, sampleQ.angleTo(prior) - 0.45);
          if (score >= best) continue;
          best = score;
          choice.copy(sampleQ);
        }
      }
      // One hand may still be free when the other catches a weapon.
      // If the shortest clear route switches sides, turn the free
      // blade around its last bearing instead of flipping the wrist.
      if (
        !m &&
        prior &&
        dt > 0 &&
        best < Infinity &&
        choice.angleTo(prior) > 69 * dt
      ) {
        bendAxes(prior, i ? 1 : -1);
        follow: for (const slope of [0.014, 0.027, 0.055, 0.091, 0.139, 0.248, 0.357]) {
          for (const angle of sweeps) {
            bend(prior, angle, slope);
            if (!clearOfBoth(sampleQ)) continue;
            choice.copy(sampleQ);
            break follow;
          }
        }
      }
      if (best < Infinity && (!guided || choice.angleTo(prior) < 78 * dt)) {
        settle(choice);
        continue;
      }
      parked.copy(wrist);
      arm.upper.getWorldPosition(shoulder);
      retract: for (const shift of [
        0.025, 0.041, 0.058, 0.074, 0.088, 0.101, 0.116, 0.13, 0.14, 0.155, 0.17, 0.183, 0.19, 0.203, 0.212,
        0.224, 0.235, 0.247, 0.259, 0.27, 0.282, 0.298, 0.314,
      ]) {
        for (const yaw of [0, 1.12, -1.12, PI, -2.12, 2.12]) {
          wrist
            .copy(parked)
            .addScaledVector(right, shift * cos(yaw))
            .addScaledVector(handoff, shift * sin(yaw));
          const r = wrist.distanceTo(shoulder);
          if (r > reach)
            wrist
              .sub(shoulder)
              .setLength(reach - 0.003)
              .add(shoulder);
          if (r < 0.179 || !clearOfBoth(staged)) continue;
          // When a new gap opens past the rim, lift or bank the
          // elbow a little before crossing to its far side. Fall back
          // to the clear point if the arm cannot follow that path.
          if (drawing && wrist.distanceTo(from) > 45 * dt) {
            testGrip.copy(wrist);
            for (const rise of [0, 0.027, -0.027, 0.055, -0.055, 0.09, -0.09, 0.144, -0.144]) {
              for (const side of [0, 0.044, -0.044, 0.1, -0.1]) {
                wrist.copy(testGrip).addScaledVector(up, rise).addScaledVector(right, side);
                wrist.sub(from).clampLength(0, 45 * dt).add(from);
                const span = wrist.distanceTo(shoulder);
                if (span < 0.18 || span > reach || !clearOfBoth(staged)) continue;
                translate(wrist, staged);
                continue hands;
              }
            }
            wrist.copy(testGrip);
          }
          translate(wrist, staged);
          break retract;
        }
      }
    }
    for (let i = 0; i < 2; i++) record(list[i] ?? list, arms[i].weapon, c.age);
    probe.actor = null;
  }
  // During a charge the original cut is gone. Pass only a weak sight
  // of the actual opponent into recovery, never the cut, actor or mark.
  function witness(cut) {
    const list = marks.get(cut);
    if (!list || typeof WeakRef !== "function") return null;
    // The last ordinary combo has two strokes. Prefer actual contact
    // over a forecast, then the more recent strike if both connected.
    const [first, second] = list;
    const later = second && (!first || (!second.preview && (first.preview || second.at > first.at)));
    const m = later ? second : first;
    if (!m?.actor?.userData?.hitSurface) return null;
    return m.sight ??= new WeakRef(m.actor);
  }
  const lift = [0.009, 0.016, 0.026, 0.042, 0.066, 0.097, 0.138, 0.19, 0.253, 0.331];
  function retract(sight, w, actor, arms) {
    // The shoulder can follow the blade into its withdrawal. Recheck
    // just this transition against the opponent's current moving mesh.
    // Leave both the last contact pose and the new guard untouched.
    if (!sight || !(w > 0 && w < 1)) return;
    const foe = sight.deref();
    if (
      !foe?.visible ||
      foe.parent !== actor.parent ||
      !foe.userData?.hitSurface?.parts?.length ||
      !actor.userData?.hitSurface?.parts?.length ||
      actor.position.distanceToSquared(foe.position) > 16
    ) return;
    const { clear, shell } = Art.clearance;
    const rival = shell(foe), armour = shell(actor);
    // The same easing envelope as the main withdrawal bounds the
    // correction at either end, even for sub-frame retargets.
    const limit = PI * Math.sqrt(w * (1 - w));
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i], blade = arm.weapon;
      blade.getWorldPosition(wrist);
      blade.getWorldQuaternion(staged);
      // The other wrist can cross the knight's raised vambrace even
      // after both points have cleared the opponent.
      if (clear(rival, wrist, staged, core) && clear(armour, wrist, staged, core)) continue;
      bendAxes(staged, i ? 1 : -1);
      // Choose the smallest clear change of bearing. Pivot at the grip
      // and keep the palm and blade locked together. No frame history
      // or model contact is written by this display-only adjustment.
      turn: for (const slope of lift) {
        if (slope > limit) break;
        for (const angle of sweeps) {
          bend(staged, angle, slope);
          if (
            !clear(rival, wrist, sampleQ, core) ||
            !clear(rival, wrist, sampleQ, spine) ||
            !clear(armour, wrist, sampleQ, core) ||
            !clear(armour, wrist, sampleQ, spine)
          ) continue;
          blade.parent.getWorldQuaternion(localRotation);
          blade.quaternion.copy(localRotation.invert()).multiply(sampleQ);
          arm.fist.quaternion.copy(blade.quaternion);
          break turn;
        }
      }
    }
  }
  function pose(c, actor, chest, arms, heading) {
    const list = marks.get(c);
    if (!list || !actor?.userData.hitSurface) return;
    const body = chest.parent;
    const bearing = actor.rotation.y;
    const wind = c.age < c.wind && bearing !== heading;
    // Predict both shoulders on the line of the strike, even when
    // the target is behind us and the hips are still turning.
    if (wind) {
      actor.rotation.y = heading;
      list.pivot = true;
    }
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
      const k = ease((c.age - max(0, m.at - 0.095)) / min(m.at, 0.095)) * (1 - ease((age - 0.017) / 0.103));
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
          shoulder
            .set(arm.upper.position.x, arm.upper.position.y - 0.051, 0.093)
            .applyMatrix4(body.matrixWorld);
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
      grip.x += m.hand * 0.226 * cos(c.angle) * pullback;
      grip.z -= m.hand * 0.226 * sin(c.angle) * pullback;
      delta.subVectors(grip, shoulder);
      if (delta.length() > extension - 0.002)
        grip.copy(shoulder).addScaledVector(delta, reach / delta.length());
      pull(original, grip, m.hand, plan, pin);
      grip.applyMatrix4(inverse);
      original.premultiply(bodyRot);
      if (wind) {
        // Fold the inside wrist behind the leading elbow until the
        // blade can pass the opponent's arm. Open fully for contact.
        const inside = ease((m.hand * sin(heading - bearing) + 0.032) / 0.242);
        const tuck = inside * shift * ease(k / 0.46) * (1 - ease((k - 0.75) / 0.25));
        grip.z -= 0.261 * tuck;
        grip.y += 0.053 * tuck;
        grip.x *= 1 - 0.08 * tuck;
      }
      guide.set(m.hand * 1.077, -0.891, -0.573);
      Art.longarms.grasp(arm, chest, grip, guide, arm.grip, arm.inverse);
      arm.weapon.quaternion.copy(arm.inverse).multiply(original);
      arm.fist.quaternion.copy(arm.weapon.quaternion);
    }
    if (wind) {
      // Clear both blades at their actual wrist positions. The
      // trailing hand can pass a shield before the leading one.
      actor.rotation.y = bearing;
      body.updateWorldMatrix(true, false);
      inverse.copy(body.matrixWorld).invert();
      bodyRot.setFromRotationMatrix(inverse);
    }
    separate(actor, chest, arms, c, list);
  }
  return { sections, edge, remember, contact, pose, witness, retract, tracked: (cut) => marks.has(cut) };
})();
