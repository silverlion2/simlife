"use strict";
// Brace a real two-handed stave against a moving surface. Coordinates in
// this solver are in the planted body's frame, metres along local +Y of
// the stave. Gripping higher moves the whole weapon back through the palm.
Art.staffwork = (() => {
  const { T } = Art;
  // The lead and rear arms share the hero's joint lengths. Keep the
  // clearance at each stage, including the last millimetres before lock.
  const { humerus, forearm } = Art.physique.body;
  const armSpan = humerus + forearm;
  const { min, max, sin, cos, sqrt, abs, hypot, atan2, PI } = Math;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    Q = () => new T.Quaternion();
  const clamp = (v, a, b) => max(a, min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t));
  const marks = new WeakMap();
  function remember(c, at, actor, spot, preview = false, hit = null) {
    const old = marks.get(c);
    if (old && !old.preview) return;
    marks.set(c, {
      at,
      actor,
      spot,
      preview,
      animal: hit?.creature,
      press: hit?.pommel,
      closing: hit?.closing ?? 0,
      previous: old?.actor === actor ? old.plan : null,
    });
  }
  function contact(c, hit, actor, spot) {
    if (c?.id !== 5 || hit.source !== "blade" || c.crossing || c.special || c.wide || c.fixture) return;
    remember(c, c.age, actor, spot, false, hit);
    // A sweep may hit several guards on one tick. The hands follow
    // the first bearing, while every flash belongs to its own facet.
    marks.get(c).spark = { age: c.age, x: hit.x, z: hit.z, spot };
  }
  function spark(c, p) {
    const last = marks.get(c)?.spark;
    return last && last.age === c.age && last.x === p.x && last.z === p.z ? last.spot : null;
  }
  const anchor = V(),
    station = V(),
    advance = V(),
    face = V(),
    normal = V(),
    axis = V();
  const up = V(0, 1, 0),
    fore = V(),
    rear = V(),
    frontShoulder = V(),
    rearShoulder = V();
  const forecast = new T.Matrix4(),
    inverse = new T.Matrix4(),
    basis = new T.Matrix4(),
    rotation = Q();
  const probe = { actor: null, pick: new T.Matrix4() },
    ray = V(),
    along = V(),
    socket = V();
  const desiredFore = V(),
    desiredRear = V(),
    nudge = V(),
    roll = Q(),
    test = V();
  const point = V(0, 3.246, 0),
    cap = V(0, -1.072, 0);
  const { edges, hook } = Art.armaments.pole;
  const edge = edges.map(([x, y]) => V(-x, y));
  const spike = V(hook[0], hook[1]);
  // The intersection of the straight shaft with the reachable sphere
  // of each shoulder gives the intervals where a hand may close on it.
  const front = {},
    back = {};
  function interval(holder, at, dir, from, to, range = armSpan - 0.013) {
    nudge.subVectors(holder, at);
    const proj = dir.dot(nudge);
    const r = range * range + proj * proj - nudge.lengthSq();
    if (r < 0) return false;
    to.min = max(from[0], proj - sqrt(r));
    to.max = min(from[1], proj + sqrt(r));
    return to.max >= to.min;
  }
  const leadRange = [-0.262, 1.604],
    trailRange = [-0.827, 1.067];
  function gripRoom(at, dir, range = armSpan - 0.013) {
    if (
      !interval(frontShoulder, at, dir, leadRange, front, range) ||
      !interval(rearShoulder, at, dir, trailRange, back, range)
    )
      return false;
    front.min = max(front.min, back.min + 0.422);
    front.max = min(front.max, back.max + 0.864);
    return front.max >= front.min;
  }
  function gap(x, y) {
    return clamp(x, max(back.min, y - 0.864), min(back.max, y - 0.422));
  }
  function gripScore(at, dir, f, b) {
    fore.copy(at).addScaledVector(dir, f);
    rear.copy(at).addScaledVector(dir, b);
    return (
      0.64 * fore.distanceToSquared(desiredFore) +
      rear.distanceToSquared(desiredRear) +
      1.4 * (f - b - 0.614) ** 2 +
      20 * max(0, 0.281 - fore.distanceTo(frontShoulder), 0.255 - rear.distanceTo(rearShoulder)) ** 2
    );
  }
  const mask = [cap, spike, point, ...edge];
  function low(at, dir, blade) {
    let limit = Infinity;
    for (const v of mask) limit = min(limit, at.y + dir.y * v.y + blade.y * v.x);
    return limit;
  }
  function strikeClear(at, dir, blade) {
    ray.copy(at).addScaledVector(dir, -1.049);
    if (!Art.glance.clearLine(probe, ray, dir, 4.251)) return false;
    ray.copy(at).addScaledVector(dir, edge[0].y).addScaledVector(blade, -0.012);
    along.copy(blade).multiplyScalar(-1);
    if (!Art.glance.clearLine(probe, ray, along, -edge[0].x - 0.053)) return false;
    ray.copy(at).addScaledVector(dir, spike.y + 0.084);
    return Art.glance.clearLine(probe, ray, blade, spike.x * 0.768);
  }
  function trunk(at, dir, limit) {
    const n = dir.x * dir.x + dir.z * dir.z;
    const t = clamp(-(at.x * dir.x + at.z * dir.z) / max(0.00001, n), -1.061, 2.137);
    test.copy(at).addScaledVector(dir, t);
    return max(0, limit - hypot(test.x, test.z));
  }
  function shoulderGap(at, dir, p) {
    const distance = clamp(nudge.subVectors(p, at).dot(dir), -1.066, 2.267);
    return nudge.addScaledVector(dir, -distance).length();
  }
  // A nearly straight wrist and shaft leave too little room for a
  // forearm. Estimate the best angle reachable around the elbow circle
  // and favour the extra wrap farther up the stave before committing.
  function armSpace(shoulder, hand, dir) {
    unit.subVectors(hand, shoulder);
    const d = max(0.157, unit.length());
    const along = (d * d + forearm ** 2 - humerus ** 2) / (2 * d);
    const radius = sqrt(max(0, forearm ** 2 - along * along));
    const axial = min(1, abs(unit.dot(dir)) / d);
    const cosMin = (axial * along - sqrt(1 - axial * axial) * radius) / forearm;
    return 5.41 * max(0, cosMin - 0.473) ** 2;
  }
  const lifts = [0, -0.059, 0.071, 0.151, -0.137, 0.217, -0.226, 0.307, -0.327];
  const shifts = [
    0, -0.068, 0.079, -0.142, 0.165, -0.258, 0.277, -0.389, 0.427, -0.579, 0.627, -0.827, 0.893,
  ];
  const heelYaw = [
    -1.73, -1.93, -2.112, -2.317, -2.497, -2.609, -2.711, -2.801, -2.893, -3.009, -3.141, -1.511, -1.326,
  ];
  const thrust = [point],
    butt = [cap],
    blades = [...edge, point];
  function choose(m, lowGrip, mode, cant = 0) {
    const best = { rotation: Q(), point: null, price: Infinity };
    const cutting = mode !== "jab";
    const targets = lowGrip ? butt : cant ? edge : cutting ? blades : thrust;
    const planted = lowGrip && m.actor?.userData.guardPieces?.includes(m.spot.part);
    const prior = m.previous;
    const yaw = atan2(anchor.x - desiredRear.x, anchor.z - desiredRear.z);
    const pitch = atan2(anchor.y - desiredFore.y, max(0.51, anchor.z - 0.61));
    for (const turn of lowGrip ? heelYaw : shifts) {
      const t = lowGrip ? turn : turn + yaw;
      for (const lift of lifts) {
        const tilt = lowGrip ? lift + 0.093 : pitch + lift;
        axis.set(sin(t) * cos(tilt), sin(tilt), cos(t) * cos(tilt));
        if (lowGrip) face.set(0, 0, 1);
        else if (mode === "cleave") face.copy(up);
        else face.set(-1, mode === "jab" ? 0.19 : 0, 0);
        face.projectOnPlane(axis).normalize();
        if (cant) face.applyAxisAngle(axis, cant);
        normal.crossVectors(face, axis);
        rotation.setFromRotationMatrix(basis.makeBasis(face, axis, normal));
        for (const mark of targets) {
          station.copy(anchor).addScaledVector(axis, -mark.y).addScaledVector(face, -mark.x);
          if (!gripRoom(station, axis)) continue;
          if (!lowGrip) {
            front.min = max(front.min, -0.108);
            if (front.max < front.min) continue;
          }
          const f = clamp(nudge.subVectors(desiredFore, station).dot(axis), front.min, front.max);
          const b = gap(0.58 * nudge.subVectors(desiredRear, station).dot(axis) + 0.42 * (f - 0.61), f);
          let cost =
            gripScore(station, axis, f, b) +
            armSpace(frontShoulder, fore, axis) +
            armSpace(rearShoulder, rear, axis) +
            (cutting && mark === point ? 0.33 : 0) +
            (m.animal && !lowGrip ? 28 * max(0, -b - 0.64) ** 2 : 0) +
            0.018 * lift * lift +
            (planted ? 470 : 68) * trunk(station, axis, 0.491) ** 2 +
            64 *
              max(
                0,
                0.338 - shoulderGap(station, axis, frontShoulder),
                0.307 - shoulderGap(station, axis, rearShoulder),
              ) **
                2 +
            80 * max(0, 0.075 - low(station, axis, face)) ** 2;
          if (prior)
            cost +=
              9.4 * (1 - abs(rotation.dot(prior.rotation))) +
              0.83 * (f - prior.front) ** 2 +
              6 * (fore.distanceToSquared(oldFront) + rear.distanceToSquared(oldBack));
          if (cost >= best.price) continue;
          if (!strikeClear(station, axis, face)) cost += 23;
          if (cost >= best.price) continue;
          best.price = cost;
          best.rotation.copy(rotation);
          best.point = mark;
          best.front = f;
          best.back = b;
        }
      }
    }
    // A broad animal can stop the long point before a vertical cut
    // reaches the flank. A small roll presents the upper horn first.
    if (best.point && m.animal && !cant && cutting && best.point === point && !prior) {
      for (const angle of [0.631, -0.631]) {
        const angled = choose(m, false, mode, angle);
        if (angled && angled.price + 0.078 < best.price) return angled;
      }
    }
    return best.point ? best : null;
  }
  // A few millimetres of plate recoil must not switch a hand to
  // another edge of the axe. Slide along the previous bearing first.
  const oldFront = V(),
    oldBack = V();
  function follow(prior) {
    axis.copy(up).applyQuaternion(prior.rotation);
    face.set(1, 0, 0).applyQuaternion(prior.rotation);
    station.copy(prior.point).applyQuaternion(prior.rotation).negate().add(anchor);
    oldFront.copy(station).addScaledVector(axis, prior.front);
    oldBack.copy(station).addScaledVector(axis, prior.back);
    if (
      !gripRoom(station, axis, armSpan - 0.005) ||
      !strikeClear(station, axis, face) ||
      trunk(station, axis, 0.393) > 0 ||
      low(station, axis, face) < 0.05 ||
      shoulderGap(station, axis, frontShoulder) < 0.241 ||
      shoulderGap(station, axis, rearShoulder) < 0.213
    )
      return null;
    const f = clamp(prior.front, front.min, front.max);
    const b = gap(prior.back, f);
    if (abs(f - prior.front) > 0.24 || abs(b - prior.back) > 0.24) return null;
    return { rotation: prior.rotation, point: prior.point, front: f, back: b };
  }
  // A close thrust uses the ferrule. Moving the contact by only a
  // centimetre as a plate turns can invalidate a preview tangent. Try
  // small arcs about that contact before changing both the grip and
  // the bearing of the stave. Keep each hand inside its own reach.
  function easeFerrule(prior) {
    const turn = atan2(axis.x,axis.z);
    const rise = Math.asin(clamp(axis.y,-1,1));
    for(const step of [.025,.052,.097,.146,.203]) {
      for(let i=0;i<8;i++){
        const angle = i*PI/4;
        const bearing = turn+sin(angle)*step;
        const pitch = rise+cos(angle)*step;
        axis.set(sin(bearing)*cos(pitch),sin(pitch),cos(bearing)*cos(pitch));
        face.set(0,0,1).projectOnPlane(axis).normalize();
        station.copy(anchor).addScaledVector(axis,-cap.y);
        if (!gripRoom(station,axis) || trunk(station,axis,.335)>0 ||
            low(station,axis,face)<.05 || shoulderGap(station,axis,frontShoulder)<.201 ||
            shoulderGap(station,axis,rearShoulder)<.183 || !strikeClear(station,axis,face)) continue;
        const f=clamp(prior.front,front.min,front.max);
        const b=gap(prior.back,f);
        if (abs(f-prior.front)>.107 || abs(b-prior.back)>.107) continue;
        normal.crossVectors(face,axis);
        return {rotation:Q().setFromRotationMatrix(basis.makeBasis(face,axis,normal)),point:cap,front:f,back:b};
      }
    }
    return null;
  }
  // As an angled shoulder turns, a long sweep can suddenly switch
  // from horn to spear point. Try a small turn about the same contact
  // first, preserving the two palm positions and both reach limits.
  function easeEdge(prior) {
    const trial = { ...prior, rotation: Q() };
    for (const step of [0.024, 0.049, 0.076, 0.107]) {
      for (let i = 0; i < 8; i++) {
        const angle = i * PI / 4;
        const tilt = nudge.set(cos(angle), 0, sin(angle));
        trial.rotation.setFromAxisAngle(tilt, step).premultiply(prior.rotation);
        const next = follow(trial);
        if (next) return next;
      }
    }
    return null;
  }
  function chooseGrip(m, mode, choice) {
    if (m.previous) {
      const steady = follow(m.previous) || (m.previous.point===cap && easeFerrule(m.previous));
      if (steady) return steady;
    }
    const chosen = choose(m, choice, mode) ?? choose(m, !choice, mode);
    const prior = m.previous;
    if (prior && chosen && prior.point !== cap && chosen.point !== cap &&
        prior.point.distanceTo(chosen.point) > 0.317)
      return easeEdge(prior) || chosen;
    return chosen;
  }
  const grip = V(),
    guide = V(),
    solved = V(),
    rearAt = V();
  const held = Q(),
    planned = Q();
  // Rotate the elbow about the line from shoulder to palm. When both
  // arms share a straight haft, a fixed downwards pole vector can put a
  // vambrace directly over the end of the wood.
  const armAxis = V(),
    arc = V(),
    third = V(),
    elbow = V(),
    projection = V(),
    slideLine = V(),
    rib = V(),
    unit = V();
  const increments = [
    0,
    0.17,
    -0.17,
    0.331,
    -0.331,
    0.498,
    -0.498,
    0.68,
    -0.68,
    0.886,
    -0.886,
    1.13,
    -1.13,
    1.508,
    -1.508,
    1.893,
    -1.893,
    2.333,
    -2.333,
    2.73,
    -2.73,
    PI,
  ];
  const turns = [
    0,
    0.327,
    -0.327,
    0.617,
    -0.617,
    0.929,
    -0.929,
    1.241,
    -1.241,
    1.571,
    -1.571,
    1.89,
    -1.89,
    2.207,
    -2.207,
    2.537,
    -2.537,
    2.85,
    -2.85,
    PI,
  ];
  // Remember both elbows in the planted body's frame. At a straight
  // arm, down and out can swap order about the hand axis. Bias the
  // next bend toward the preceding one, including the frame on which
  // a forecast is replaced by a confirmed strike.
  const bendHistory = new WeakMap(),
    down = V(0, -humerus, 0),
    prevElbow = V(),
    prevArc = V(),
    projPrev = V();
  let previous = null,
    drag = 0;
  function track(c, chest, arms) {
    // A photo or contact probe can pose the same instant twice. Keep
    // the last distinct sample separate so an extra pose cannot feed
    // its own elbow back into the solver. Neither buffer owns a joint.
    const history = bendHistory.get(c) ?? { prior: null, now: null };
    if (history.now && history.now.age !== c.age) {
      const spare = history.prior;
      history.prior = history.now.age < c.age ? history.now : null;
      history.now = spare;
    }
    const h = (history.now ??= { first: V(), last: V(), front: Q(), rear: Q(), hand: V(), origin: V() });
    const a = arms[0];
    h.slide = nudge.subVectors(a.fist.position, a.weapon.position)
      .dot(probePoint.copy(up).applyQuaternion(a.weapon.quaternion));
    h.origin.copy(a.grip).addScaledVector(solved, -h.slide);
    h.hand.copy(a.grip);
    h.first.copy(down).applyQuaternion(arms[0].upper.quaternion).applyQuaternion(chest.quaternion);
    h.last.copy(down).applyQuaternion(arms[1].upper.quaternion).applyQuaternion(chest.quaternion);
    h.front.copy(chest.quaternion).multiply(arms[0].upper.quaternion).multiply(arms[0].lower.quaternion);
    h.rear.copy(chest.quaternion).multiply(arms[1].upper.quaternion).multiply(arms[1].lower.quaternion);
    h.age = c.age;
    bendHistory.set(c, history);
    previous = null;
  }
  function elbowGuide(arm, chest, hand, rod, ref, history) {
    const shoulder = unit.copy(arm.upper.position).applyQuaternion(chest.quaternion).add(chest.position);
    const distance = clamp(armAxis.subVectors(hand, shoulder).length(), 0.157, armSpan - 0.002);
    const centre = (humerus ** 2 - forearm ** 2 + distance ** 2) / (2 * distance);
    const radius = sqrt(max(0, humerus ** 2 - centre ** 2));
    armAxis.normalize();
    arc.copy(ref).projectOnPlane(armAxis).normalize();
    third.crossVectors(armAxis, arc);
    projection.subVectors(shoulder, hand).projectOnPlane(rod);
    let best = Infinity;
    prevArc.copy(arc);
    let maximum = Infinity;
    if (history) {
      prevElbow.copy(shoulder).add(history);
      projPrev.copy(history).projectOnPlane(armAxis);
      if (projPrev.lengthSq() > 0.0001) arc.copy(projPrev).normalize();
      third.crossVectors(armAxis, arc);
      maximum = max(0.127, 1.743 / drag) ** 2;
    }
    for (const t of history ? increments : turns) {
      nudge.copy(arc).multiplyScalar(cos(t)).addScaledVector(third, sin(t));
      elbow.copy(shoulder).addScaledVector(armAxis, centre).addScaledVector(nudge, radius);
      slideLine.subVectors(elbow, shoulder).projectOnPlane(rod);
      const u = clamp(-slideLine.dot(projection) / max(0.00001, slideLine.lengthSq()), 0, 1);
      const tricep = rib.copy(projection).addScaledVector(slideLine, u).length();
      const angle = abs(rib.subVectors(elbow, hand).dot(rod)) / forearm;
      const shift = history ? prevElbow.distanceToSquared(elbow) : 0;
      if (history && !t) maximum = max(maximum, shift + 0.0031);
      if (shift > maximum) continue;
      const cost =
        0.108 * (1 - nudge.dot(prevArc)) +
        drag * shift +
        18.1 * max(0, angle - 0.468) ** 2 +
        32 * max(0, 0.343 - hypot(elbow.x, elbow.z), 0.258 - tricep) ** 2 +
        1.64 * max(0, elbow.y - 1.691) ** 2;
      if (cost >= best) continue;
      best = cost;
      ref.copy(nudge);
      if (cost === 0) break;
    }
  }
  const desiredTwist = Q(),
    residual = Q();
  function turnForearm(chest, arm, history, regular) {
    let angle = regular;
    if (history) {
      desiredTwist.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion);
      residual.copy(desiredTwist).invert().multiply(history);
      const sign = residual.w < 0 ? -1 : 1;
      const delta = 2 * atan2(sign * residual.y, sign * residual.w) - regular;
      const d = atan2(sin(delta), cos(delta));
      const limit = drag > 0 ? min(PI, 1.788 / drag) : PI;
      angle += d - clamp(d, -limit, limit);
    }
    roll.setFromAxisAngle(up, angle);
    arm.lower.quaternion.multiply(roll);
    arm.inverse.premultiply(roll.invert());
  }
  function solve(upper, arms, centre, rot, slide, span) {
    const [a, b] = arms;
    axis.copy(up).applyQuaternion(rot);
    guide.set(-1.231, -0.737, -0.326);
    elbowGuide(a, upper, centre, axis, guide, previous?.first);
    Art.longarms.grasp(a, upper, centre, guide, a.grip, a.inverse);
    rearAt.copy(a.grip).addScaledVector(axis, -span);
    guide.set(0.177, -1.521, 0.367);
    elbowGuide(b, upper, rearAt, axis, guide, previous?.last);
    Art.longarms.grasp(b, upper, rearAt, guide, b.grip, b.inverse);
    // Re-project the shaft onto the two solved palms. A moving shoulder
    // can shorten the gap, never detach the rear hand from the stave.
    solved.subVectors(a.grip, b.grip).normalize();
    held.copy(rot).premultiply(roll.setFromUnitVectors(axis, solved));
    turnForearm(upper, a, previous?.front, 0);
    turnForearm(upper, b, previous?.rear, -1.342);
    for (const arm of arms) {
      arm.weapon.quaternion.copy(arm.inverse).multiply(held);
      arm.fist.quaternion.copy(arm.weapon.quaternion);
    }
    a.weapon.position.set(0, -slide, 0).applyQuaternion(a.weapon.quaternion).add(a.fist.position);
  }
  const neutral = V(),
    restAxis = V(),
    rest = Q(),
    slew = Q(),
    swing = Q(),
    brace = V();
  let restSpan = 0.619;
  function ready(arms, upper, world, unit) {
    const y = upper.position.y;
    const rise = world?.enemies ? Art.measure.crowded(world, unit, false) : 1;
    const tight = Art.measure.clearance(world, unit);
    neutral.set(-0.145 + 0.043 * rise, 1.478 + y + 0.177 * rise, 0.515 - 0.059 * rise);
    restAxis.set(-0.838 + 0.422 * rise, 0.513 + 0.396 * rise, 0.156 - 0.148 * rise).normalize();
    neutral.lerp(brace.set(-0.522, 1.787 + y, 0.326), tight);
    restAxis.lerp(brace.set(-0.372, 0.904, -0.117), tight).normalize();
    restSpan = mix(0.619, 0.528, tight);
    rest.setFromUnitVectors(up, restAxis).multiply(roll.setFromAxisAngle(up, 0.243));
    // Carry both wrists with the moving torso, including the first and
    // last frame of a measured swing. Tight guard uses the original gap.
    neutral.z += clamp(upper.rotation.x * 0.817, 0, 0.14) * (1 - tight) * (1 - rise);
    if (arms) {
      solve(upper, arms, neutral, rest, 0, restSpan);
      Art.polearms.rollGuard(arms[1]);
    }
  }
  function swivel(hand, weapon, p, k, slide, short, mode, { animal, preview }) {
    const heading = atan2(axis.x, axis.z);
    const from = atan2(restAxis.x, restAxis.z);
    const yaw = short && heading > 0 ? heading - 2 * PI : heading;
    const rollIn = mode === "cleave" && !short;
    const step = k * (1 - k);
    const offset = rollIn ? 0.397 : short ? -0.254 : mode === "sweep" ? -0.613 : 0.101;
    const tilt0 = Math.asin(restAxis.y);
    const rise = Math.asin(clamp(axis.y, -1, 1));
    const pitch = mix(tilt0, rise, k) + step * (rollIn ? 1.585 : short ? -0.852 : -0.913);
    const t = mix(from, yaw, k) + offset * step;
    advance.set(sin(t) * cos(pitch), sin(pitch), cos(t) * cos(pitch));
    // Transport the roll along a fixed arc. A per-frame shortest-path
    // choice can flip halfway through the sweep when the palms turn over.
    slew.setFromUnitVectors(restAxis, axis).multiply(rest);
    swing.copy(slew).invert().multiply(p.rotation);
    const winding = atan2(swing.y, swing.w);
    p.roll ??= winding > PI * 0.5 ? winding - PI : winding < -PI * 0.5 ? winding + PI : winding;
    weapon
      .setFromUnitVectors(restAxis, advance)
      .multiply(rest)
      .multiply(roll.setFromAxisAngle(up, 2 * p.roll * k));
    hand.lerp(neutral, 1 - k);
    // Circle the cuirass as the shaft comes across the leading shoulder.
    brace.set(cos(t), 0, -sin(t));
    const gap = (animal && !short ? 0.607 : 0.547) - hand.dot(brace);
    if (gap > 0) hand.addScaledVector(brace, min(1, step * 24) * gap);
    hand.y += step * (rollIn ? 0.746 : short ? 0.144 : 0.282);
    const limit =
      advance.y > 0.01 ? (hand.y - (animal && !short ? 0.218 : 0.087)) / advance.y - 1.072 : 1.603;
    // Slide both grips up the wrap before lowering the point. A
    // braced foreleg or an opponent's leading arm can catch the shaft
    // in mid-turn. Use the full planned grip at contact either way.
    if (!short && slide > 0 && (animal || (preview && mode === "jab"))) {
      const catchUp = 1 - (1 - k) ** 2.72;
      return min(catchUp * slide, limit);
    }
    return min(k * slide, limit);
  }
  const saveRotation = Q(),
    baseHand = V(),
    shifted = V(),
    distal = V(),
    direction = V();
  function open(at, dir, slide) {
    ray.copy(at).addScaledVector(dir, -1.048 - slide);
    return Art.glance.clearLine(probe, ray, dir, 4.258);
  }
  const pullSteps = [0.026, 0.057, 0.094, 0.126,0.144,0.169,0.185,0.208,0.219,0.232,0.239,0.246,0.251,0.257,0.274,0.286,0.296,0.304,0.311,0.32,0.362,0.442],
    swerve = [0, -.436,.436,-0.721,0.721,-.961,.961,-1.22,1.22];
  function clearPath(m, body, chest, arms, slide) {
    probe.actor = m.actor;
    probe.pick.copy(m.actor.matrixWorld).invert().multiply(body.matrixWorld);
    const [f, b] = arms;
    if (open(f.grip, solved, slide)) return;
    frontShoulder.copy(f.upper.position).applyQuaternion(chest.quaternion).add(chest.position);
    rearShoulder.copy(b.upper.position).applyQuaternion(chest.quaternion).add(chest.position);
    const gap = f.grip.distanceTo(b.grip);
    const short = m.plan.point === cap;
    saveRotation.copy(held);
    baseHand.copy(f.grip);
    direction.copy(solved);
    // Against a closing snout or when lifting out of a sweep, use
    // the sliding wrap before sidestepping the full width of a guard.
    if (!short && (m.animal ? m.preview : !m.preview)) {
      for (const step of pullSteps) {
        // Over a handspan, try moving both elbows before dragging
        // the entire shaft through the palms on a single beat.
        if (step > 0.32) break;
        if (slide + step > 1.626 || !open(baseHand, direction, slide + step)) continue;
        f.weapon.position
          .set(0, -slide - step, 0)
          .applyQuaternion(f.weapon.quaternion)
          .add(f.fist.position);
        return;
      }
    }
    for (const step of pullSteps) {
      const offset = slide + (short ? -step : step);
      if (offset >= gap - armSpan + 0.001 && offset <= 1.628 && open(baseHand, direction, offset)) {
        f.weapon.position.set(0, -offset, 0).applyQuaternion(f.weapon.quaternion).add(f.fist.position);
        return;
      }
      for (const side of swerve) {
        shifted.copy(baseHand);
        shifted.z -= step * cos(side);
        shifted.x += step * sin(side);
        const A = shifted.distanceTo(frontShoulder),
          B = distal.copy(shifted).addScaledVector(direction, -gap).distanceTo(rearShoulder);
        if (min(A, B) < 0.184 || max(A, B) > armSpan - .007) continue;
        let wrap = slide;
        if (!open(shifted, direction, wrap)) {
          // Leaving a fully extended thrust, the hands can both slide
          // toward the blade while the elbows steer around the guard.
          // This avoids releasing a whole handspan in a single frame.
          if (short || slide>=0) continue;
          wrap += min(.147,step*.697);
          if (!open(shifted,direction,wrap)) continue;
        }
        solve(chest, arms, shifted, saveRotation, wrap, gap);
        return;
      }
    }
  }
  // Two sides of a guard can yield valid clearances on successive
  // frames. Carry the hand and the sliding wrap together on the way
  // out. Any candidate still has to clear the opponent and both elbows.
  const lastHold = V();
  function carryBack(chest, arms, c) {
    if (!previous || previous.age >= c.age) return;
    const [a, b] = arms;
    const slide = nudge.subVectors(a.fist.position, a.weapon.position)
      .dot(probePoint.copy(up).applyQuaternion(a.weapon.quaternion));
    const travel = lastHold.copy(a.grip).addScaledVector(solved, -slide);
    const limit = max(0.19, 25 * (c.age - previous.age));
    if (a.grip.distanceTo(previous.hand) <= limit && travel.distanceTo(previous.origin) <= limit) return;
    const span = a.grip.distanceTo(b.grip);
    frontShoulder.copy(a.upper.position).applyQuaternion(chest.quaternion).add(chest.position);
    rearShoulder.copy(b.upper.position).applyQuaternion(chest.quaternion).add(chest.position);
    for (const carry of [0.55, 0.37, 0.723, 0.891, 0.223]) {
      shifted.lerpVectors(a.grip, previous.hand, carry);
      const next = mix(slide, previous.slide, carry);
      const A = shifted.distanceTo(frontShoulder);
      const B = distal.copy(shifted).addScaledVector(solved, -span).distanceTo(rearShoulder);
      if (min(A, B) < 0.166 || max(A, B) > armSpan - 0.006) continue;
      for (const release of [0, 0.076, 0.143, 0.216, 0.293, 0.368]) {
        const wrap = next + release;
        if (wrap - span < -0.874 || wrap > 1.627) continue;
        const step = lastHold.copy(shifted).addScaledVector(solved, -wrap);
        if (step.distanceTo(previous.origin) > 0.36 || !open(shifted, solved, wrap)) continue;
        solve(chest, arms, shifted, saveRotation.copy(held), wrap, span);
        return;
      }
    }
  }
  const source = V(),
    atGrip = V(),
    probePoint = V(),
    handleFrame = Q(),
    endpoints = [V(), V()];
  function obstruction(actor, arms) {
    const { shell, clear } = Art.clearance;
    const armour = shell(actor),
      [a, b] = arms;
    const pole = a.weapon;
    pole.getWorldPosition(source);
    pole.getWorldQuaternion(handleFrame);
    const f = a.fist
      .getWorldPosition(atGrip)
      .sub(source)
      .dot(probePoint.copy(up).applyQuaternion(handleFrame));
    const r = f - a.grip.distanceTo(b.grip);
    function free(low, high) {
      endpoints[0].y = low;
      endpoints[1].y = high;
      return high - low < 0.001 || clear(armour, source, handleFrame, endpoints);
    }
    const palms = 0.155;
    if (free(-1.053, r - palms) && free(r + palms, f - palms) && free(f + palms, 3.221)) return null;
    return armour.obstacle;
  }
  const beforeArm = Q(),
    beforeFist = Q(),
    beforeGrip = Q();
  const rotations = [0.197, -0.197, 0.364, -0.364, 0.553, -0.553, 0.78, -0.78, 1.104, -1.104, 1.418, -1.418];
  function uncross(actor, arms) {
    // Turn the vambrace around its own long axis. Counter-rotate the
    // fingers by the same amount, keeping the closed hand on the wrap.
    const b = arms[1];
    beforeArm.copy(b.lower.quaternion);
    beforeFist.copy(b.fist.quaternion);
    beforeGrip.copy(b.weapon.quaternion);
    for (const t of rotations) {
      b.lower.quaternion.copy(beforeArm).multiply(roll.setFromAxisAngle(up, t));
      b.fist.quaternion.copy(beforeFist).premultiply(roll.invert());
      b.weapon.quaternion.copy(beforeGrip).premultiply(roll);
      if (!obstruction(actor, arms)) return true;
    }
    b.lower.quaternion.copy(beforeArm);
    b.fist.quaternion.copy(beforeFist);
    b.weapon.quaternion.copy(beforeGrip);
    return false;
  }
  const centreAt = V(),
    elbowA = V(),
    elbowB = V();
  const slideSteps = [0.028, -0.028, 0.061, -0.061, 0.094, -0.094, 0.139, -0.139, 0.176, -0.176];
  const leanSteps = [0.031, 0.061, 0.098, 0.14],
    leanAxes = [0, -0.821, 0.821, -1.517, 1.517];
  function braceAgainst(actor, upper, arms) {
    const joint = obstruction(actor, arms);
    if (!joint) return;
    const shield = actor.userData.buckler;
    if ((joint === shield || joint === arms[1].lower) && uncross(actor, arms)) return;
    const [f, b] = arms;
    const span = f.grip.distanceTo(b.grip);
    const slide = nudge
      .subVectors(f.fist.position, f.weapon.position)
      .dot(probePoint.copy(up).applyQuaternion(f.weapon.quaternion));
    baseHand.copy(f.grip);
    saveRotation.copy(held);
    // With a long reach, sliding one palm a thumb's width can move
    // the elbow clear while the ferrule and blade stay on the same line.
    const leadArm = joint === f.upper || joint === f.lower;
    const rearArm = joint === b.upper || joint === b.lower || joint === shield;
    if (leadArm || rearArm) {
      direction.copy(up).applyQuaternion(saveRotation);
      frontShoulder.copy(f.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
      rearShoulder.copy(b.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
      for (const change of slideSteps) {
        const length = span + (leadArm ? change : -change);
        const offset = slide + (leadArm ? change : 0);
        if (length < 0.37 || length > 0.891 || offset > 1.64 || offset - length < -0.874) continue;
        shifted.copy(baseHand).addScaledVector(direction, leadArm ? change : 0);
        const lf = shifted.distanceTo(frontShoulder),
          lb = distal.copy(shifted).addScaledVector(direction, -length).distanceTo(rearShoulder);
        if (max(lf, lb) > armSpan - .0025 || min(lf, lb) < 0.159) continue;
        solve(upper, arms, shifted, saveRotation, offset, length);
        const against = obstruction(actor, arms);
        if (!against || (against === shield && uncross(actor, arms))) return;
      }
      solve(upper, arms, baseHand, saveRotation, slide, span);
    }
    centreAt.copy(upper.position);
    for (const step of leanSteps) {
      for (const yaw of leanAxes) {
        upper.position.copy(centreAt);
        upper.position.z -= step * cos(yaw);
        upper.position.x += step * sin(yaw);
        const x = elbowA
          .copy(f.upper.position)
          .applyQuaternion(upper.quaternion)
          .add(upper.position)
          .distanceTo(baseHand);
        const y = elbowB
          .copy(b.upper.position)
          .applyQuaternion(upper.quaternion)
          .add(upper.position)
          .distanceTo(b.grip);
        if (max(x, y) > armSpan - .003 || min(x, y) < 0.159) continue;
        solve(upper, arms, baseHand, saveRotation, slide, span);
        const caught = obstruction(actor, arms);
        if (!caught || (caught === shield && uncross(actor, arms))) return;
      }
    }
    upper.position.copy(centreAt);
    solve(upper, arms, baseHand, saveRotation, slide, span);
  }
  // Wrist extension can tilt the final line away from the planned
  // shaft. Slip the wrap a few centimetres through both closed palms
  // if that tilt would put either end below the actual stone surface.
  function liftClear(arms) {
    const [a, b] = arms,
      haft = a.weapon;
    haft.updateWorldMatrix(true, false);
    const M = haft.matrixWorld.elements;
    if (abs(M[5]) < 0.08) return;
    let y = Infinity;
    for (const p of mask) y = min(y, M[13] + p.x * M[1] + p.y * M[5]);
    if (y >= 0.047) return;
    const slide = nudge
      .subVectors(a.fist.position, haft.position)
      .dot(probePoint.copy(up).applyQuaternion(haft.quaternion));
    const next = clamp(slide - (0.047 - y) / M[5], a.grip.distanceTo(b.grip) - 0.874, 1.628);
    haft.position.set(0, -next, 0).applyQuaternion(haft.quaternion).add(a.fist.position);
  }
  const originalChest = Q();
  function extension(c, m) {
    const age = c.age - m.at;
    return (
      ease((c.age - max(0, m.at - 0.153)) / max(0.001, min(m.at, 0.153))) *
      (1 - ease((age - 0.021) / max(0.05, c.life - m.at - 0.024)))
    );
  }
  // Leave room for the long ferrule between the greaves and the
  // opposing boss. Move from the hips before the feet are planted.
  function load(body, world, unit) {
    const c = unit.cut,
      m = marks.get(c);
    const primed = unit.action?.held || c?.special;
    if (
      (((c && !m) || unit.action) && !primed) ||
      unit.dash > 0 ||
      unit.showCut ||
      unit.castTime > 0 ||
      unit.change
    )
      return;
    const space = Art.measure.clearance(world, unit.poleFacing ?? unit);
    const weight = space * (primed ? Art.polearms.returning(unit) : m ? 1 - extension(c, m) : 1);
    body.position.z -= 0.237 * weight;
    body.position.y -= 0.083 * weight;
  }
  function pose(c, actor, upper, head, arms, world, unit) {
    const m = marks.get(c);
    if (!m) return false;
    const body = upper.parent,
      [a, b] = arms;
    const age = c.age - m.at;
    const k = extension(c, m);

    body.updateWorldMatrix(true, false);
    // Plan the reach in the stance we'll have at contact. Keep the
    // actual shoulders and ferrule in their current world frame for
    // clearPath, even for a small correction against a closing snout.
    const wind = c.age < c.wind && actor.rotation.y !== unit.angle;
    const aim = wind
      ? forecast.copy(actor.matrixWorld).multiply(basis.makeRotationY(unit.angle - actor.rotation.y)).multiply(body.matrix)
      : body.matrixWorld;
    inverse.copy(aim).invert();
    anchor.copy(m.spot.world);
    if ((age > 0 || m.preview) && m.spot.joint?.scale.x > 0.1) {
      m.spot.joint.updateWorldMatrix(true, false);
      socket.copy(m.spot.local).applyMatrix4(m.spot.joint.matrixWorld);
      // Follow the beginning of a recoil, then let the target go.
      // A hard distance cutoff makes the hands snap backwards when a
      // ferrule launches a light creature past that cutoff in one beat.
      socket.sub(anchor);
      if (m.preview && m.animal === 1 && m.press) {
        const dx = sin(c.angle),
          dz = cos(c.angle);
        const side = socket.x * dz - socket.z * dx;
        socket.x -= side * dz * 0.829;
        socket.z += side * dx * 0.829;
        socket.y *= 0.234;
      }
      if (m.preview && m.animal === 2) {
        // A walking automaton closes several hand widths during the
        // lift. Reserve that space when choosing the initial grip.
        const drift = m.closing * max(0, 1 - c.age / max(m.at, 0.001));
        anchor.x -= sin(c.angle) * drift;
        anchor.z -= cos(c.angle) * drift;
      }
      const bind = m.preview ? 1 : ease(age / 0.071) * (1 - ease((age - 0.047) / 0.107));
      anchor.addScaledVector(
        socket,
        bind * min(1, (m.preview ? 0.543 : 0.262) / max(0.001, socket.length())),
      );
    }
    anchor.applyMatrix4(inverse);
    ready(null, upper, world, unit);
    const d = hypot(anchor.x, anchor.z);
    const saved = m.plan ?? m.previous;
    const center = test.setFromMatrixPosition(m.actor.matrixWorld).applyMatrix4(inverse);
    const short = saved
      ? saved.point === cap
      : m.animal
        ? m.press || d < 1.771
        : d < 1.96 || hypot(center.x, center.z) < FrostTechniques.pommelRange;
    const yaw = short ? -0.654 : 0.933;
    const chestZ = upper.position.z,
      look = head.rotation.y;
    originalChest.copy(upper.quaternion);
    upper.rotation.y = mix(-0.187, yaw, k);
    upper.rotation.x *= 1 - k;
    upper.rotation.z *= 1 - k;
    upper.position.z += k * (d > 3.66 ? min(0.211, (d - 3.66) * 0.82) : 0.019);
    head.rotation.y = -upper.rotation.y * 0.762;
    frontShoulder.copy(a.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    rearShoulder.copy(b.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    if (!m.plan) {
      probe.actor = m.actor;
      probe.pick.copy(m.actor.matrixWorld).invert().multiply(aim);
      if (m.preview) {
        frontShoulder.set(a.upper.position.x * cos(yaw), a.upper.position.y, -a.upper.position.x * sin(yaw) + 0.047);
        rearShoulder.set(b.upper.position.x * cos(yaw), b.upper.position.y, -b.upper.position.x * sin(yaw) + 0.047);
      }
      desiredFore.set(short ? -0.658 : 0.316, 1.421, short ? 0.329 : 0.667);
      desiredRear.set(short ? -0.083 : 0.619, 1.364, short ? 0.588 : 0.031);
      m.plan = chooseGrip(m, c.parts[0].mode, short);
      probe.actor = null;
    }
    const p = m.plan;
    if (!p) {
      // The target can lunge out of reach after the forecast. Restore
      // the free swing unchanged before handing it to the regular rig.
      upper.quaternion.copy(originalChest);
      upper.position.z = chestZ;
      head.rotation.y = look;
      return false;
    }
    axis.copy(up).applyQuaternion(p.rotation);
    station.copy(p.point).applyQuaternion(p.rotation).negate().add(anchor);
    let slide = p.front,
      trail = p.back;
    if (gripRoom(station, axis, armSpan - 0.004)) {
      slide = clamp(slide, front.min, front.max);
      trail = gap(trail, slide);
    }
    grip.copy(station).addScaledVector(axis, slide);
    const offset = swivel(grip, planned, p, k, slide, short, c.parts[0].mode, m);
    const history = bendHistory.get(c);
    previous = history?.now.age === c.age ? history.prior : history?.now;
    if (previous?.age > c.age) previous = null;
    drag = previous ? min(18, 0.107 / max(0.002, c.age - previous.age)) : 0;
    solve(upper, arms, grip, planned, offset, mix(restSpan, slide - trail, k));
    if (m.preview || age) clearPath(m, body, upper, arms, offset);
    if (age > 0) carryBack(upper, arms, c);
    // Let the rear vambrace turn away from the ribs as the point comes
    // down. Keep the palm fixed and leave room for the collision solve.
    if (k < 0.472) Art.polearms.rollGuard(b, 1 - ease(k / 0.472));
    braceAgainst(actor, upper, arms);
    if (m.preview || age) liftClear(arms);
    track(c, upper, arms);
    probe.actor = null;
    return true;
  }
  // Track which part of the stave is moving into the blow. A short
  // strike must not leave a streak behind the opponent at the far tip.
  function active(c) {
    return marks.get(c)?.plan?.point ?? point;
  }
  function trail(p, t, v) {
    const k = 1 - t;
    if (p === cap) return v.set(0.058 * sin(PI * t), p.y + 0.237 * k, 0);
    if (p === point) return v.set(-0.103 * sin(PI * t), p.y - 0.523 * k, 0);
    return v.set(p.x * (1 - 0.76 * k), p.y - 0.271 * k, 0);
  }
  return { remember, contact, spark, pose, ready, load, active, trail, tracked: (cut) => marks.has(cut) };
})();
