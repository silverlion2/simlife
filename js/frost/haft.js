"use strict";
// Shape a one-handed blow about its leading edge. The offset from the
// grip to either face is rigid. Lifting the shaft alone would send the
// far cheek of the tool through the other fighter, or through the guard.
Art.haft = (() => {
  const { T } = Art;
  const { min, max, cos, sin, sqrt, abs } = Math;
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const up = v().set(0, 1, 0),
    arm = v(),
    line = v(),
    across = v(),
    above = v(),
    drive = v(),
    hand = v(),
    point = v(),
    side = v(),
    lateral = v(),
    binormal = v(),
    rod = v(),
    north = v(),
    toward = v(),
    sep = v();
  const head = v(),
    heart = v(),
    shield = v(),
    elbow = v(),
    shoulder = v(),
    wanted = v(),
    hip = v(),
    leadKnee = v(),
    axis = v(),
    bend = v(),
    forearm = v();
  const plane = new T.Matrix4(),
    pose = q(),
    chest = new T.Euler();
  const sat = (x) => min(1, max(0, x));
  const ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
  // Two orthogonal segments cover the haft and either blade or anvil.
  function piece(at, width, tool) {
    sep.subVectors(at, hand);
    const along = max(0.208, min(tool.shaft, sep.dot(rod)));
    sep.addScaledVector(rod, -along);
    let cost = max(0, width + 0.05 - sep.length()) ** 2;
    sep.subVectors(at, point);
    sep.addScaledVector(side, min(2 * tool.x, max(0, -sep.dot(side))));
    cost += max(0, width + 0.168 * tool.depth - sep.length()) ** 2;
    return cost;
  }
  // Project the scanned defence into the two axes of a proposed
  // orientation. The octagonal hammer has a broad flat poll. The axe
  // has a much thinner crescent and the same central shaft.
  function testFit(cloud, tool, hammer, cost, maxCost) {
    const { y: height, x: half, shaft: length, breadth, gauge, depth: thickness } = tool;
    if (!cloud) return cost;
    let deepest = 0;
    for (let i = 0; i < cloud.length; i += 3) {
      const x = cloud[i],
        y = cloud[i + 1],
        z = cloud[i + 2];
      const out = x * side.x + y * side.y + z * side.z;
      if (out > 0.048 || out < -2 * half - 0.092) continue;
      const along = x * rod.x + y * rod.y + z * rod.z;
      if (along + height < 0.161 || along > 0.626) continue;
      const flat2 = max(0, x * x + y * y + z * z - out * out - along * along);
      if (flat2 > 0.145) continue;
      const lateral = abs(half + out);
      const shaft = 0.096 - sqrt(lateral * lateral + flat2 + max(0, along + height - length) ** 2);
      let depth;
      if (hammer) {
        const w = lateral > 0.525 * breadth ? 0.261 : lateral < 0.16 * breadth ? 0.345 : 0.302;
        depth = min(0.594 * breadth - lateral, w * gauge - sqrt(flat2 + along * along));
      } else {
        const span = lateral / breadth;
        const width = 0.239 + 0.471 * span;
        const h = along / gauge + 0.207 * span ** 2;
        depth = min((width - abs(h)) * gauge, (0.587 - span - 0.444 * h * h) * breadth, 0.112 * thickness - sqrt(flat2));
      }
      if (max(shaft, depth) <= deepest) continue;
      deepest = max(depth, shaft);
      if (cost + 6.8 * deepest * deepest >= maxCost) return Infinity;
    }
    return cost + 6.8 * deepest * deepest;
  }
  function obstruction(tool) {
    return (
      piece(shoulder, 0.261, tool) +
      piece(heart, 0.369, tool) +
      piece(head, 0.298, tool) +
      piece(shield, 0.294, tool) +
      piece(elbow, 0.365, tool) +
      piece(hip, 0.292, tool) +
      piece(leadKnee, 0.185, tool) +
      piece(bend, 0.148, tool) +
      piece(forearm, 0.118, tool)
    );
  }
  function plan(c, aim, face, room, close) {
    const f = FrostMelee.sample(c, aim.at, null);
    const drop = f.drop;
    const turn = f.turn * (1 - 0.45 * room);
    pose.setFromEuler(
      chest.set(0.199 - 0.219 * room - 0.139 * close, 0.082 + turn, c.sign * 0.055 - 0.129 * f.turn),
    );
    arm.set(0, -0.016, f.shift - 0.097 * room - 0.111 * close);
    shoulder.set(-0.39, 1.646, 0).applyQuaternion(pose).add(arm);
    heart.set(0, 1.308, 0.023).applyQuaternion(pose).add(arm);
    head.set(0, 1.955, 0.04).applyQuaternion(pose).add(arm);
    shield.set(0.663, 1.117, 0.039);
    hip.set(0.151, 0.936, 0.059).applyQuaternion(pose).add(arm);
    // The greave moves ahead of the hip as the thigh bends. The rear
    // cheek of a rising backhand has to pass on the outside of it.
    const leg = 0.273 + 0.34 * (c.sign > 0 ? 1 : 0.51);
    leadKnee.set(-0.243, 1.097 - 0.475 * cos(leg), 0.475 * sin(leg));
    elbow.set(0.41, 1.64, 0).applyQuaternion(pose).add(arm);
    point.set(aim.x, aim.y + 0.017 + f.dip, aim.z);
    line.subVectors(point, shoulder);
    const d = max(1e-5, line.length());
    line.multiplyScalar(1 / d);
    const radius = face.length(),
      half = abs(face.x),
      reach = 0.834;
    const maxAngle = Math.acos(max(-1, min(1, (d * d + radius * radius - reach * reach) / (2 * radius * d))));
    across.crossVectors(up, line);
    if (across.lengthSq() < 1e-5) across.set(1, 0, 0);
    across.normalize();
    above.crossVectors(line, across);
    const sign = Math.sign(face.x);
    // A downswing looks down the face. In close quarters the hand leads
    // away from the body, opening a slot between the two breastplates.
    wanted.set(-0.858 - 0.318 * room, drop ? 2.054 : 1.308, 0.626);
    toward.set(0.387 * sign, drop ? -1.12 : -0.17, 1).normalize();
    let cost = Infinity;
    const result = { grip: v(), side: v(), rod: v(), frame: q() };
    const leadElbow = v(),
      leadForearm = v();
    const tool = Art.armaments.faces[c.id];
    const length = tool.shaft;
    for (let i = 0; i <= 3; i++) {
      const angle = (maxAngle * i) / 3,
        count = i ? 20 : 1;
      for (let j = 0; j < count; j++) {
        const theta = (2 * Math.PI * j) / count;
        drive
          .copy(line)
          .multiplyScalar(cos(angle))
          .addScaledVector(across, sin(angle) * cos(theta))
          .addScaledVector(above, sin(angle) * sin(theta));
        hand.copy(point).addScaledVector(drive, -radius);
        // Resolve the elbow in the same outward plane as the wrist.
        axis.subVectors(hand, shoulder);
        const span = max(0.157, min(0.842, axis.length())),
          along = (0.416 ** 2 - 0.428 ** 2 + span ** 2) / (2 * span);
        axis.normalize();
        bend
          .set(-1, -0.73, -0.53)
          .projectOnPlane(axis)
          .setLength(sqrt(max(0, 0.416 ** 2 - along ** 2)))
          .addScaledVector(axis, along)
          .add(shoulder);
        forearm.lerpVectors(bend, hand, 0.33);
        const base = 0.36 * hand.distanceToSquared(wanted) + 3 * max(0, hand.x + 0.339) ** 2;
        lateral.copy(toward).projectOnPlane(drive);
        if (lateral.lengthSq() < 1e-5) lateral.copy(above).projectOnPlane(drive);
        lateral.normalize();
        binormal.crossVectors(drive, lateral);
        for (let k = 0; k < 16; k++) {
          const roll = (k * Math.PI) / 8;
          side
            .copy(drive)
            .multiplyScalar(half / radius)
            .addScaledVector(lateral, (face.y * cos(roll)) / radius)
            .addScaledVector(binormal, (face.y * sin(roll)) / radius);
          rod
            .copy(drive)
            .multiplyScalar(radius / face.y)
            .addScaledVector(side, -half / face.y);
          const own = obstruction(tool);
          let guess =
            base +
            102 * own +
            0.35 * (1 - side.dot(toward)) +
            (aim.normal ? 4.72 * max(0, 0.458 + aim.normal.dot(side)) ** 2 : 0) +
            0.21 * max(0, 0.342 - hand.z) ** 2 +
            0.41 * max(0, 0.138 - side.z) ** 2;
          if (guess >= cost) continue;
          guess = testFit(aim.skin?.cloud, tool, c.id === 2, guess, cost);
          if (guess >= cost) continue;
          // The cutting face can clear the temple while the point
          // behind it catches on the visor. Compare both axes before
          // transporting the chosen grip through the windup.
          if (aim.skin) {
            const from = sep.subVectors(hand, point).addScaledVector(rod, 0.201);
            if (!Art.glance.clearLine(aim.skin, from, rod, length - 0.201)) guess += 1.82;
            if (guess >= cost) continue;
            if (!Art.glance.clearLine(aim.skin, sep.copy(side).multiplyScalar(0.011 - 2*half), side, 2*half - 0.04))
              guess += 1.18;
            if (guess >= cost) continue;
          }
          leadElbow.copy(bend);
          leadForearm.copy(forearm);
          result.grip.copy(hand);
          result.side.copy(side);
          result.rod.copy(rod);
          cost = guess;
        }
      }
    }
    // A blade between two facets can be clear of every sampled corner.
    // Try the nearest clear twist about the contact-to-grip axis, which
    // leaves the grip and both arm links stationary.
    if (aim.skin) {
      hand.copy(result.grip);
      bend.copy(leadElbow);
      forearm.copy(leadForearm);
      drive.subVectors(point, hand).normalize();
      side.copy(result.side);
      const start = 0.018 - 2 * half;
      if (!Art.glance.clearLine(aim.skin, sep.copy(side).multiplyScalar(start), side, -start - 0.017)) {
        for (let k = 1; k <= 8; k++) {
          const roll = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.117;
          side.copy(result.side).applyAxisAngle(drive, roll);
          rod
            .copy(drive)
            .multiplyScalar(radius / face.y)
            .addScaledVector(side, -half / face.y);
          if (obstruction(tool) > 0.0017) continue;
          if (!Art.glance.clearLine(aim.skin, sep.copy(side).multiplyScalar(start), side, -start - 0.017))
            continue;
          const from = sep.subVectors(hand, point).addScaledVector(rod, 0.215);
          if (!Art.glance.clearLine(aim.skin, from, rod, length - 0.215)) continue;
          result.side.copy(side);
          result.rod.copy(rod);
          break;
        }
      }
    }
    side.copy(result.side).multiplyScalar(sign);
    north.crossVectors(side, result.rod);
    result.frame.setFromRotationMatrix(plane.makeBasis(side, result.rod, north));
    return result;
  }
  const lift = v(),
    rotation = q(),
    follow = q(),
    socket = v(),
    pivot = v(),
    target = v();
  // Cached presentation data never attaches to the simulation's bite.
  const plans = new WeakMap(),
    contacts = new WeakMap();
  function prepare(c, aim, forecast, room, close, face, body, upper, main, spot, constrain) {
    const ref = forecast || aim;
    let link = plans.get(ref);
    if (!link) {
      link = plan(c, ref, face, room, close);
      plans.set(ref, link);
    }
    const drop = c.overhead;
    socket.set(aim.x, aim.y - body.position.y, aim.z);
    const u = sat((c.age / aim.at - 0.179) / 0.821);
    const withdraw = ease((c.age - aim.at - 0.009) / (drop ? 0.14 : 0.115));
    const f = ease(u) * (1 - withdraw);
    hand.copy(link.grip).sub(socket).setLength(face.length()).add(socket);
    const locked = contacts.get(aim);
    if (locked) hand.copy(locked);
    else {
      // The steel is not on the contact sphere yet. A moving shoulder
      // can cross its edge during a downswing, reversing the projected
      // elbow. Ease into this constraint only as the face closes.
      const lock = drop ? ease((u - 0.79) / 0.21) : 1;
      if (lock > 0) {
        target.copy(hand);
        constrain(hand, upper, main, socket, face.length());
        hand.lerp(target, 1 - lock);
      }
      if (c.age >= aim.at && aim !== forecast) contacts.set(aim, hand.clone());
    }
    const high = drop ? 1.986 : 1.519;
    spot.set(-0.692 - 0.132 * c.sign, high, 0.59 - 0.251 * room).lerp(hand, f);
    if (drop && c.id === 2 && aim === forecast) {
      // Keep the heavy head in a bent-arm guard until the surface is
      // known. A fully extended elbow folds sharply on a closer hit.
      // The measured strike keeps the full reach of both arm links.
      pivot.copy(main.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
      target.subVectors(spot, pivot);
      const limit = -main.lower.position.y - main.fist.position.y - 0.129;
      const reach = target.length();
      if (reach > limit) {
        const bent = limit + 0.043 * Math.tanh((reach - limit) / 0.043);
        spot.addScaledVector(target, (bent / reach - 1) * (1 - withdraw));
      }
    }
    const push = Art.longarms.recoil(c.age - aim.at, c.id === 2 ? 0.124 : 0.105);
    spot.z += (0.094 * room + (drop ? -0.094 : 0.039) + 0.071 * room * (1 - room) * 4) * push;
    spot.x -= (0.043 + 0.128 * room * (drop ? 1 : 0)) * push;
    // Transport the contact frame back along an arcing windup. The tool
    // bounces back on the striking side rather than finishing inside a foe.
    lift.set(drop ? -0.262 : -0.953 * c.sign, drop ? 1.42 : 0.738, 0.029).normalize();
    lift.lerp(target.set(-0.384, 1.204, 0.128).normalize(), withdraw);
    rod.lerpVectors(lift, link.rod, f);
    rod.y += 0.387 * Math.sin(f * Math.PI);
    rod.z -=
      (0.223 - 0.177 * room) * Math.sin(f * Math.PI) +
      (0.139 - 0.144 * room - (drop ? 0.139 : 0) * room) * push;
    // As the wrist rolls out of the contact, the poll travels across
    // the high rim of the helm. Keep the haft ahead of that arc.
    if (!drop && withdraw > 0) rod.z += .423 * (1-room) * push * ease((withdraw - .026)/.3) * (1-withdraw);
    if (c.age < aim.at) {
      rod.z += 0.152 * (1 - room) * Math.sin(Math.PI * f);
      socket.z -= 0.436 * Math.sin(Math.PI * u);
    }
    // Turn past a close guard in a shorter, higher chamber. As the
    // weapon shoulder comes round, the grip is furthest out at a
    // quarter turn. The regular hand and edge solve resumes on line.
    if (aim === forecast && c.age < aim.at && body.parent.rotation.y !== c.angle) {
      const flank = max(0, sin(body.parent.rotation.y - c.angle)) ** 2;
      spot.x += flank * 0.18;
      spot.y += flank * 0.42;
      rod.lerp(up, flank * 0.7);
    }
    rod.normalize();
    rotation.setFromUnitVectors(link.rod, rod).multiply(link.frame);
    return f;
  }
  // Project the tip out of the local supporting plane as it approaches
  // and rebounds from the shoulder. Stay on the grip-to-face sphere.
  function skim(grip, face, f, ready, body, aim, normal) {
    if (!normal || abs(normal.x) < 0.697 || f < 0.641) return;
    target.copy(face).applyQuaternion(ready);
    const radius = face.length();
    const limit = -sep
      .copy(grip)
      .add(body.position)
      .sub(point.set(aim.x, aim.y, aim.z))
      .dot(normal);
    const depth = limit - target.dot(normal);
    if (depth <= 0.0001 || limit >= radius) return;
    const lateral2 = radius * radius - limit * limit;
    pivot.copy(target).projectOnPlane(normal);
    if (pivot.lengthSq() < 1e-7) return;
    pivot.setLength(sqrt(lateral2)).addScaledVector(normal, limit).normalize();
    follow.setFromUnitVectors(target.normalize(), pivot);
    const ramp = ease((f - 0.641) / 0.305) * ease((abs(normal.x) - 0.697) / 0.269);
    ready.premultiply(pose.identity().slerp(follow, ramp));
  }
  const touch = { actor: null, pick: new T.Matrix4() };
  const tilt = q(),
    proposed = q(),
    start = v();
  // Follow the animated defender and the solved elbow, not just the
  // opening stance. A twist about grip → striking face preserves both.
  function deflect(grip, face, f, ready, body, actor, length) {
    if (f < 0.642 || !actor?.userData.hitSurface) return;
    body.updateWorldMatrix(true, false);
    touch.actor = actor;
    touch.pick.copy(actor.matrixWorld).invert().multiply(body.matrixWorld);
    pivot.copy(face).normalize().applyQuaternion(ready);
    const span = abs(face.x);
    for (let i = 0; i <= 24; i++) {
      const twist = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.048;
      proposed.copy(ready).premultiply(tilt.setFromAxisAngle(pivot, twist));
      rod.copy(up).applyQuaternion(proposed);
      side.set(Math.sign(face.x), 0, 0).applyQuaternion(proposed);
      start
        .copy(grip)
        .addScaledVector(rod, face.y)
        .addScaledVector(side, 0.01 - span);
      if (!Art.glance.clearLine(touch, start, side, 2 * span - 0.039)) continue;
      // A narrow head clears the opponent before the top of its
      // longer haft does. Check both even in the zero-twist pose.
      if (!Art.glance.clearLine(touch, start.copy(grip).addScaledVector(rod, 0.212), rod, length - 0.212))
        continue;
      ready.copy(proposed);
      break;
    }
    touch.actor = null;
  }
  function apply(grip, face, f, ready, body, aim, forecast, id) {
    pivot.subVectors(socket, grip).normalize();
    target.copy(face).normalize().applyQuaternion(rotation);
    follow.setFromUnitVectors(target, pivot);
    ready.copy(rotation).premultiply(pose.identity().slerp(follow, f ** 5));
    skim(grip, face, f, ready, body, aim, aim.normal || forecast?.normal);
    deflect(
      grip,
      face,
      f,
      ready,
      body,
      aim.skin?.actor || forecast?.skin?.actor,
      Art.armaments.faces[id].shaft,
    );
  }
  function orient(ready, axis, resting, b, ref) {
    const from = Art.glance.roll(resting);
    const to = Art.glance.roll(ready);
    const center = Art.glance.roll(plans.get(ref).frame);
    const end = to + Math.round((center - to) / (2 * Math.PI)) * 2 * Math.PI;
    ready.setFromUnitVectors(up, axis).multiply(pose.setFromAxisAngle(up, from + (end - from) * b));
  }
  // The rear cheek of the head can cross a raised visor even while
  // the cutting edge clears the enemy. Turn about the grip–edge line.
  // Keep the grip fixed. A committed blow also retains its exact contact point.
  const poll = [v(), v()], handle = [v(), v()];
  const wrist = v(), brow = v(), bearing = q(), candidate = q(), parent = q();
  function guard(actor, weapon, head, edge, shaft, opponent, turning = false) {
    weapon.getWorldPosition(wrist);
    weapon.getWorldQuaternion(bearing);
    head.getWorldPosition(brow);
    handle[0].set(0,.247,0);
    handle[1].set(0,shaft,0);
    poll[0].set(-edge.x, edge.y, 0);
    poll[1].copy(edge);
    // Only plan a correction while the face is near the actor's head.
    const here = target.set(0,edge.y,0).applyQuaternion(bearing).add(wrist);
    let armour = here.distanceToSquared(brow) <= 1.12 ? Art.clearance.shell(actor) : null;
    touch.actor = opponent?.userData.hitSurface ? opponent : null;
    if (touch.actor) touch.pick.copy(opponent.matrixWorld).invert();
    else if (!armour) return;
    // Verify the blended, planted pose on the moving opponent too.
    // Binding the wrist can move the shaft after the original solve.
    pivot.copy(edge).normalize().applyQuaternion(bearing);
    for (let i = 0; i <= 26; i++) {
      // While turning past an opposing blade the handle itself can
      // catch. A roll barely moves it near the fist. Spend the last
      // probes tilting the free blade in two rings around that fist.
      // An aligned or committed stroke only rolls about its edge.
      let twist = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.034;
      if (turning && touch.actor && i > 10) {
        if (i === 11) {
          axis.copy(up).applyQuaternion(bearing);
          pivot.crossVectors(axis, up);
          if (pivot.lengthSq() < 1e-6) pivot.set(1, 0, 0);
          pivot.normalize();
          armour ??= Art.clearance.shell(actor);
        } else pivot.applyAxisAngle(axis, Math.PI / 4);
        twist = i <= 18 ? 0.11 : 0.22;
      }
      candidate.copy(bearing).premultiply(tilt.setFromAxisAngle(pivot, twist));
      if (armour && (!Art.clearance.clear(armour, wrist, candidate, poll) ||
          !Art.clearance.clear(armour, wrist, candidate, handle))) continue;
      if (touch.actor) {
        rod.copy(up).applyQuaternion(candidate);
        side.set(Math.sign(edge.x), 0, 0).applyQuaternion(candidate);
        start.copy(wrist).addScaledVector(rod, edge.y).addScaledVector(side, 0.008 - abs(edge.x));
        if (!Art.glance.clearLine(touch, start, side, 2*abs(edge.x) - 0.037) ||
            !Art.glance.clearLine(touch, start.copy(wrist).addScaledVector(rod, 0.212), rod, shaft - 0.212)) continue;
      }
      if (!i) break;
      weapon.parent.getWorldQuaternion(parent);
      weapon.quaternion.copy(parent.invert()).multiply(candidate);
      touch.actor = null;
      return true;
    }
    touch.actor = null;
  }
  return { prepare, apply, orient, guard };
})();
