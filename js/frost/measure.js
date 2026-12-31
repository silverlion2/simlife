"use strict";
// Close-order ready poses. Test the idle blade's finite projection against
// nearby bodies before turning the wrist. A dash, attack, spell or guard
// always retains its own trajectory. This never moves a hit box.
Art.measure = (() => {
  const { T } = Art;
  const { cos, sin, max, min, hypot } = Math;
  const sat = (x) => min(1, max(0, x)),
    ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const down = v().set(0, -1, 0),
    up = v().set(0, 1, 0);
  const hand = v(),
    current = v(),
    axis = v(),
    rod = v(),
    elbow = v(),
    armLine = v(),
    grip = v(),
    next = v(),
    normal = v();
  const base = q(),
    start = q(),
    track = q(),
    inv = q(),
    turned = q();
  const ranges = [
    [-0.241, 1.691, 0.105],
    [-0.276, 1.457, 0.266],
    [-0.29, 1.476, 0.267],
    [-1.057, 1.001, 0.251],
    [-1.174, 1.586, 0.248],
    [-0.998, 2.9, 0.132],
    [-0.249, 1.14, 0.127],
  ];
  function project(a, upper, grasp, frame) {
    base.copy(upper.quaternion).multiply(a.upper.quaternion);
    grasp.copy(a.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    grasp.addScaledVector(armLine.copy(down).applyQuaternion(base), -a.lower.position.y);
    base.multiply(a.lower.quaternion);
    grasp.addScaledVector(armLine.copy(down).applyQuaternion(base), -a.fist.position.y);
    frame.copy(base).multiply(a.weapon.quaternion);
  }
  function near(g, unit, id, side) {
    const sn = sin(unit.angle),
      cs = cos(unit.angle);
    const [lo, hi, thick] = ranges[id];
    let gapAhead = 1;
    let pressure = 0,
      angle = 0,
      weight = 0;
    rod.copy(up).applyQuaternion(start);
    // A returning saber crosses the line to the opponent again. Base
    // idle clearance on its resting bearing, not that passing sweep.
    // Otherwise the hilt can tuck, reopen and tuck again in one beat.
    // The first 48 ms start in the same moving guard as key-down.
    // Switching projections on key-up would snap a partly drawn wrist.
    const rest =
      id === 6 && unit.cut?.parts && !unit.cut.crossing && (!unit.cut.special || unit.cut.age >= 0.048);
    const rx = rest ? side * sin(0.624) * cos(0.19) : rod.x,
      rz = rest ? cos(0.624) * cos(0.19) : rod.z;
    const d2 = max(1e-5, rx * rx + rz * rz);
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield) continue;
      const dx = e.x - unit.x,
        dz = e.z - unit.z;
      if (dx * dx + dz * dz > 23) continue;
      const x = dx * cs - dz * sn,
        z = dz * cs + dx * sn;
      const radius = FrostPhysics.profile(g, e)[0];
      if (x * side < -0.479 - radius || z < -0.539 - radius) continue;
      const u = x - (rest ? side * 0.522 : hand.x),
        w = z - (rest ? 0.402 : hand.z);
      const along = max(lo, min(hi, (rx * u + rz * w) / d2));
      const gap = hypot(u - rx * along, w - rz * along) - thick - radius;
      const yaw = Math.atan2(side * x, z);
      const lateral = ease((yaw + 0.154) / 0.494) * (1 - ease((yaw - 1.693) / 0.695));
      const distance = hypot(x, z) - radius;
      if (id <= 2 && z > 0)
        gapAhead = min(gapAhead, distance - (e.buckler?.hp > 0 ? 0.237 + 0.29 * (e.buckler.lift ?? 0) : 0));
      const extent = id === 5 ? 2.427 : id < 3 ? 1.95 : 1.481;
      const avoid = ease((extent + 0.534 - distance) / 0.691) * lateral;
      // A lowering ferrule may sweep through a distant sightline. Only
      // tuck a bow or wand if that opponent could reach the resting grip.
      const close =
        (id === 3 || id === 4) && unit.cast === 0 && unit.swing > 0
          ? ease((extent + 0.534 - distance) / 0.341)
          : 1;
      const level = max(avoid, ease((0.473 - gap) / 0.451) * close);
      pressure = max(pressure, level);
      const own = (level * level) / (0.2 + distance * distance);
      weight += own;
      angle += own * yaw;
    }
    return { pressure, angle: weight ? angle / weight : 0, gapAhead };
  }
  // Keep the belt and grip clear in a packed line. The shield rotates
  // around the knuckles. Its offset is applied after the final wrist pose.
  const pitch = new T.Euler();
  function tucked(arm, upper, f, plate, mage = false, brace = false) {
    if (f < 0.001) return;
    project(arm, upper, hand, start);
    if (plate) {
      next.set(0.659, 1.103, -0.102);
      turned.setFromEuler(pitch.set(-0.169, 0.464, -0.117, "YXZ"));
      elbow.set(1.041, -0.611, -1.34);
    } else {
      next.set(-0.666, mage ? 1.352 : 1.177, mage ? 0.153 : brace ? -0.074 : 0.041);
      normal.set(mage ? -0.169 : -0.264, 1, mage ? -0.035 : brace ? -0.065 : 0.065).normalize();
      turned.setFromUnitVectors(up, normal);
      turned.multiply(base.setFromAxisAngle(up, mage ? 0.191 : 0.059));
      elbow.set(-1.034, -0.579, -1.31);
    }
    Art.longarms.grasp(arm, upper, hand.lerp(next, f), elbow, grip, inv);
    arm.weapon.quaternion.copy(inv).multiply(start.slerp(turned, f));
  }
  function crowded(g, u, enemy, scale = 1) {
    const sn = sin(u.angle),
      cs = cos(u.angle);
    let weight = 0;
    const check = (e) => {
      if (!e || e === u || e.hp <= 0 || e.shield) return;
      const x = e.x - u.x,
        z = e.z - u.z;
      const d = x * x + z * z;
      if (d > 10.32) return;
      const forward = (x * sn + z * cs) / scale;
      if (forward < -0.343) return;
      const gap =
        ((e.creature ? FrostPhysics.distanceToBody(u, e) : Math.sqrt(d)) - FrostPhysics.profile(g, e)[0]) /
        scale;
      const clearance = e.buckler?.hp > 0 ? 0.116 * e.buckler.lift : 0;
      const w = ease((1.735 + clearance - gap) / 0.736) * ease((forward + 0.343) / 0.612);
      weight = max(weight, w);
    };
    if (enemy) check(g.h);
    for (const e of g.enemies) {
      if (weight >= 1) break;
      check(e);
    }
    return weight;
  }
  // A shield can occupy the space between the fighters long before the
  // mail touches. Bring the shaft upright outside the lead shoulder as
  // that gap closes. Reuse this rest pose at both ends of the swing.
  const mix = (a, b, k) => a + (b - a) * k;
  function clearance(world, unit) {
    if (!world?.enemies || !unit) return 0;
    const sn = sin(unit.angle),
      cs = cos(unit.angle);
    let pressure = 0;
    for (const e of world.enemies) {
      if (!e.buckler || e.buckler.hp <= 0 || e.hp <= 0 || e.shield) continue;
      const x = e.x - unit.x,
        z = e.z - unit.z,
        d = hypot(x, z);
      if (d > 2) continue;
      const front = ease((x * sn + z * cs - 0.221) / 0.517);
      if (!front) continue;
      const face = FrostPhysics.shieldFace(e);
      const facing = ease((-x * sin(e.angle) - z * cos(e.angle)) / max(0.001, d));
      const edge = mix(FrostPhysics.profile(world, e)[0], face.z, facing * e.buckler.lift);
      pressure = max(pressure, front * ease((0.836 + edge - d) / 0.375));
    }
    return pressure;
  }
  function sentry(u, g, upper, arms, mage, scale, checked = false) {
    if (!g || g.town || !g.enemies || u.fall || u.showCut || u.castTime > 0) return 0;
    let f = crowded(g, u, true, scale);
    // A raised board already occupies the lane where an extended
    // counterweight would normally hang. Gather the wrist sooner.
    if (g.art?.brace?.raised && !mage) {
      const reach = hypot(g.h.x - u.x, g.h.z - u.z) / scale;
      f = max(f, ease((2.56 - reach) / 0.488));
    }
    // A near sentry already holds the grip close. Preserve this until the
    // weapon solver takes over, even before it knows if a shield will rise.
    if (u.wind && !u.wind.move && !checked) f *= 1 - ease((u.wind.max - u.wind.t) / 0.173);
    if (u.swing > 0 && !checked) f *= 1 - ease(u.swing / 0.146);
    if (f < 0.001) return 0;
    tucked(arms[0], upper, f, false, mage);
    if (arms[1].hasShield) tucked(arms[1], upper, f, true);
    return f;
  }
  // Move the grip immediately. The wrist rolls more gradually. A held
  // attack has a shorter preparation than its complete charge.
  const liftTime = (id) => (id === 3 ? 0.086 : id === 4 ? 0.124 : 0.151);
  const prepare = (id, charge = 0) => sat((charge * FrostFencing.forms[id].wind) / liftTime(id));
  const raised = (id, action) =>
    max(sat((action.drawing ?? 0) / 0.786), action.held ? prepare(id, action.weight) : 0);
  // The attack cooldown can end before the 425 ms release. On a new
  // draw the grip and the closing roll inherit the remaining recovery.
  const resumed = (u) => u.action?.strike > 0 && u.swing > 0.425 * u.action.strike;
  const settled = (a) => 1 - ease(a.strike / 0.417);
  const atRest = (u, id) => (1 - raised(id, u.action)) * (resumed(u) ? settled(u.action) : 1);
  const opening = (well) => (well ? 1 - ease(well.t / 0.081) : 0);
  // The special strike sends its shock wave on key-up. At that instant
  // the joints still hold their load. Follow through with the leading
  // shoulder and rejoin the idle guard by the first legal basic attack.
  function chamber(a) {
    if (!a || a.id >= 3 || (!a.held && !a.strike) || a.guard || a.recoil || a.ease) return null;
    const charge = a.held ? a.weight : (a.drawn ?? 0);
    const age = a.held ? 0 : (1 - a.strike) * 0.425;
    const lift = ease(prepare(a.id, charge));
    const span = a.id === 1 ? 0.14 : a.id === 2 ? 0.154 : 0.119;
    const carry = 1 - ease(age / span);
    const finish = ease((age - span) / (0.286 - span));
    return {
      rest: (1 - lift) * carry + finish,
      drive: (1 - carry) * (1 - finish),
      phase: 1 - carry,
      draw: lift * (0.18 + 0.82 * ease(charge * 1.48)) * carry,
    };
  }
  // The first contact window starts 48 ms into the flurry.
  // At the first possible contact, the sampled blade has full control.
  function twinLift(u) {
    const a = u.action,
      c = u.cut;
    if (a?.held) return ease(prepare(6, a.weight));
    return c?.special ? ease(prepare(6, c.charge)) * (1 - ease(c.age / 0.048)) : 0;
  }
  // The chest turns through both shoulders during a flurry. Chamber each
  // saber until its own live window, even if the opener kills the last
  // nearby enemy. The original swing controls the entire active stroke.
  function coverBlade(u, upper, arm, index) {
    const age = u.cut?.special ? u.cut.age : 0;
    const stroke = u.cut?.parts?.[index];
    const remaining = stroke ? stroke.wind - stroke.half - age : 1;
    if (remaining <= 0) return;
    const drawn = (u.action?.weight ?? u.cut?.charge ?? 0) * FrostFencing.forms[6].wind;
    const lift = ease(drawn / 0.078);
    const take = lift + (1 - lift) * ease(age / (index ? 0.051 : 0.029));
    const cover = take * ease(remaining / (index ? 0.038 : 0.046));
    if (!cover) return;
    project(arm, upper, hand, start);
    if (index) {
      // Carry the return hand inside the first arc, then open the elbow.
      const sweep = ease((age - 0.076) / 0.087);
      const twist = sin(Math.PI * sat(age / 0.148));
      next.set(
        0.539 + 0.117 * sweep - 0.112 * twist,
        1.349 + 0.129 * sweep,
        0.353 - 0.341 * sweep + 0.054 * twist,
      );
      hand.lerp(next, cover);
      normal.set(0.052 + 0.123 * sweep, 1 - 0.13 * sweep, 0.067 - 0.382 * sweep).normalize();
    } else {
      // Pull the leading edge behind the shoulder before sweeping out.
      next.set(-0.492, 1.432, 0.046 - 0.203 * ease(age / 0.033));
      hand.lerp(next, cover);
      const draw = ease(age / 0.036) * ease(remaining / 0.01);
      hand.x += 0.087 * draw;
      hand.z -= 0.201 * draw;
      normal.set(-0.046, 1, -0.195).normalize();
    }
    elbow.set(index ? 1.234 : -1.234, -1.16, -0.787);
    Art.longarms.grasp(arm, upper, hand, elbow, grip, inv);
    axis.copy(up).applyQuaternion(start);
    track.setFromUnitVectors(axis, normal);
    turned.identity().slerp(track, cover);
    arm.weapon.quaternion.copy(inv).multiply(turned).multiply(start);
  }
  function leadGuard(u, upper, arms) {
    coverBlade(u, upper, arms[0], 0);
    coverBlade(u, upper, arms[1], 1);
  }
  // Let a quick mouse turn steer the actor immediately. Only the old
  // guard's local clearance still uses its initial bearing. This cache
  // holds scalars for one input, never a target, weapon or replay frame.
  const bearings = new WeakMap();
  function initialGuard(g, u, paired) {
    const a = g.art;
    const old = bearings.get(a);
    if (!paired) {
      const entry = old ?? {};
      entry.at = g.time;
      entry.angle = u.angle;
      entry.serial = a.serial;
      if (!old) bearings.set(a, entry);
      return u;
    }
    if (!old || old.serial + 1 !== a.serial || g.time < old.at || g.time - old.at > 0.227) return u;
    const loading = u.action?.held ? prepare(6, u.action.weight) < 1 : u.cut.age < 0.048;
    return loading ? { ...u, angle: old.angle } : u;
  }
  // Spell gestures blend from and return to this same guard. Skipping
  // it while casting would drop the wrist to the walking pose for a frame.
  function ready(u, g, upper, arms, id, casting = false, coil = null) {
    const a = u.action;
    const channel = (id === 3 || id === 4) && !casting && !u.cut;
    const ranged = channel && (a?.held || (u.cast === 0 && (u.swing > 0 || a?.strike > 0)));
    const lifting = ranged && a && !a.guard && !a.recoil && !a.ease && (id === 4 || a.strike > 0);
    const winding = (id === 5 || id === 6) && a?.held;
    const paired = id === 6 && (winding || (u.cut?.special && !u.cut.crossing));
    if (g?.art && id === 6) u = initialGuard(g, u, paired);
    const nextShot = ranged && resumed(u);
    if (nextShot && (id === 3 || g?.art?.volley?.draw?.id !== id)) return;
    // Ease back into close guard while the leading knee straightens.
    // The long shaft, in particular, can move through a full forearm
    // if its two grips change on the last frame of a roll.
    const readying = u.dash > 0 ? 1 - ease(u.dash / 0.074) : 1;
    if (
      !g ||
      g.town ||
      (!g.enemies?.length && !(paired && g.enemies)) ||
      u.showCut ||
      u.fall ||
      !readying ||
      u.castTime > 0 ||
      (a && !lifting && !winding && !coil) ||
      u.stun > 0 ||
      (!casting && (u.spell || (u.swing > 0 && !u.cut && !ranged && !coil)))
    )
      return;
    if (id === 5 && (winding || u.poleFacing || Art.polearms.lifting(u.cut))) {
      const rest = Art.polearms.returning(u);
      if (rest > 0.001) Art.invocation.foldPole(upper, arms, g, u.poleFacing ?? u, rest);
      return;
    }
    if (id === 5 && !u.cut) return Art.invocation.foldPole(upper, arms, g, u, readying);
    const twinFree = id === 6 ? 1 - twinLift(u) : 1;
    if (id === 6 && u.cut?.parts && !u.cut.crossing) {
      const contact = crowded(g, u, false);
      if (u.cut.special) {
        // Both arms travel with the chest through the last full circle.
        // Wait until it unwinds before tucking either wrist near a foe.
        let free = 1;
        for (let i = 0; i < u.cut.parts.length; i++) free *= 1 - FrostTechniques.sample(u.cut, i).blend;
        const last = u.cut.parts.at(-1);
        if (u.cut.age > last.wind + last.half) free = ease((free - 0.46) / 0.54);
        free *= twinFree;
        if (free > 0.001) for (let j = 0; j < 2; j++) settle(u, g, upper, arms, id, j, free, contact);
        leadGuard(u, upper, arms);
        return;
      }
      for (let j = 0; j < 2; j++) {
        let free = 1;
        for (let i = 0; i < u.cut.parts.length; i++) {
          const p = u.cut.parts[i];
          if (p.hand > 0 === j > 0) free *= 1 - FrostTechniques.sample(u.cut, i).blend;
        }
        if (free > 0.001) settle(u, g, upper, arms, id, j, free, contact);
      }
      return;
    }
    let free = coil?.rest ?? twinFree;
    if (lifting && a.strike > 0 && !nextShot) {
      const well = id === 4 && g.art?.volley?.wells?.at(-1);
      const pulse = opening(well);
      free = pulse ? (1 - prepare(id, well.charge)) * pulse : settled(a);
    } else if (lifting) free = atRest(u, id);
    else if (ranged) free = 1 - ease(u.swing / (0.135 * (g.attributes?.balance?.beat ?? 1)));
    if (u.cut?.parts && !u.cut.crossing) {
      for (let i = 0; i < u.cut.parts.length; i++) free *= 1 - FrostTechniques.sample(u.cut, i).blend;
    }
    free *= readying;
    if (free < 0.001) {
      if (paired) leadGuard(u, upper, arms);
      return;
    }
    // A measured hit has its own path. For a free stroke, open
    // from the same two-handed stance that follows the recovery.
    const c = u.cut;
    if (
      id === 5 &&
      c?.parts &&
      !c.crossing &&
      !c.fixture &&
      !c.special &&
      !c.wide &&
      !Art.staffwork.tracked(c)
    )
      return Art.invocation.foldPole(upper, arms, g, u, free);
    const old = id === 4 && drawGuard(u, g, id);
    const contact = old ? old.contact : crowded(g, u, false);
    if (id < 3 || id === 4) tucked(arms[1], upper, contact * free, true);
    const closed = old
      ? openGrip(old, upper, arms, free)
      : settle(u, g, upper, arms, id, 0, free, contact);
    if (channel && !a && !u.bowSnap && !u.swing && !u.change && g.art?.volley) {
      const volley = g.art.volley;
      let r = guards.get(volley);
      if (!r) guards.set(volley, (r = { point: v(), frame: q() }));
      r.id = id;
      r.at = g.time;
      r.serial = volley.serial;
      r.facing = u.angle;
      r.contact = contact;
      r.closed = !!closed;
      if (closed) {
        project(arms[id === 3 ? 1 : 0], upper, r.point, r.frame);
        if (id === 3) r.frame.copy(base).multiply(arms[0].weapon.quaternion);
      }
    }
    if (id === 6) {
      settle(u, g, upper, arms, id, 1, free, contact);
      if (winding) leadGuard(u, upper, arms);
    }
    if (id === 5 && c?.special) {
      const rest = Art.polearms.returning(u);
      if (rest > 0.001) Art.invocation.foldPole(upper, arms, g, u, rest);
    }
  }
  // Acquiring a target can change its clearance from our shoulder in
  // one tick. Start the draw from the last guard in body space.
  // Store only local transforms and the serial of this guard.
  const guards = new WeakMap();
  function drawGuard(u, g, id) {
    const volley = g.art?.volley;
    const draw = volley?.draw;
    const a = u.action;
    if (draw?.id !== id || a?.id !== id || a.held || a.strike || a.guard || a.recoil || u.bowSnap) return null;
    const r = guards.get(volley);
    if (!r || r.id !== id || r.serial + 1 !== draw.serial || g.time < r.at ||
        g.time - r.at > draw.span - draw.life + 0.153 || Math.abs(sin((r.facing - draw.yaw) / 2)) < 1e-5)
      return null;
    return r;
  }
  function openGrip(r, upper, arms, free) {
    if (!r.closed) return false;
    const bow = r.id === 3;
    const arm = arms[bow ? 1 : 0];
    const item = arms[0].weapon;
    project(arm, upper, hand, start);
    if (bow) start.copy(base).multiply(item.quaternion);
    elbow.set(bow ? 1.41 : -1.41, -0.474, -1.116);
    if (bow) armLine.set(1, -0.56, -0.37);
    else armLine.set(-1, -0.469, -0.57);
    Art.longarms.grasp(arm, upper, hand.lerp(r.point, free), elbow.lerp(armLine, 1 - free), grip, inv);
    turned.copy(r.frame);
    const pull = 1 - (bow ? mix(ease(free), free, 0.42) : ease(free));
    if (bow) {
      // At the flank, the moving flight line can cross a half turn from
      // the guard. Route the wrist through one fixed halfway orientation
      // above the bow shoulder. This keeps the wrist from reversing.
      const via = base.copy(r.frame).slerp(track.setFromAxisAngle(up, 0.36), 0.5);
      turned.slerp(via, pull);
      via.slerp(start, pull);
      turned.slerp(via, pull);
    } else turned.slerp(start, pull);
    item.quaternion.copy(inv).multiply(turned);
    return true;
  }
  // Close the elbow around the raised grip before solving the string.
  // By full draw the flight line has sole control of both hands.
  function nocking(u, g, upper, arms, position, rotation) {
    if (!g?.enemies?.length || g.town || u.fall || u.stun > 0 || u.dash > 0 || u.castTime > 0) return;
    const free = atRest(u, 3);
    if (free < 0.001) return;
    const old = drawGuard(u, g, 3);
    const closed = old
      ? openGrip(old, upper, arms, free)
      : settle(u, g, upper, arms, 3, 0, free, crowded(g, u, false));
    if (closed) {
      position.copy(grip);
      rotation.copy(inv).invert().multiply(arms[0].weapon.quaternion);
    }
    return !!old;
  }
  function settle(u, g, upper, arms, id, index, free, contact) {
    const a = arms[id === 3 ? 1 : index],
      side = id === 3 || index ? 1 : -1;
    const item = arms[index].weapon;
    project(a, upper, hand, start);
    if (id === 3) start.copy(base).multiply(item.quaternion);
    const { pressure, angle, gapAhead } = near(g, u, id, side);
    const f = free * max(pressure, contact);
    if (f <= 0.001) return;
    // Move the palm slightly behind the elbow. Keep the crossguard on
    // the far side of the bracer and project the haft away from the cheek.
    if (id === 5) return post(arms, upper, f, contact);
    current.copy(hand);
    const turn = ease((angle - 0.912) / 0.416);
    const a0 = 1.657 - 1.416 * turn;
    const dist = (id === 3 ? 0.509 : 0.539) + 0.035 * Math.abs(turn * 2 - 1);
    next.set(side * sin(a0) * dist, 1.266 + (id === 3 ? 0.112 : 0.037), cos(a0) * dist);
    // A foe on the flank needs the point tucked vertically. Keep
    // the broader counter stance for an opponent directly in front.
    const twin = id === 6 ? (1 - ease((angle - 0.18) / 0.49)) * (1 - clearance(g, u)) : 0;
    if (twin) next.lerp(armLine.set(side * (0.704 - 0.246 * turn), 1.178, 0.252 + 0.238 * turn), twin);
    // Leave the raised rim room to pass the crossguard in a shield line.
    const guard = (1 - ease((angle - 0.259) / 0.394)) * ease((gapAhead - 0.44) / 0.208);
    if (id === 1 || id === 2) {
      const tuck = 1 - ease((angle - 0.268) / 0.407);
      next.x -= 0.242 * tuck;
      next.z += 0.091 * guard;
    }
    if (id === 0) {
      next.x -= 0.143 * guard;
      next.z += 0.179 * guard;
    }
    current.lerp(next, f);
    elbow.set(side * 1.41, -0.474, -1.116);
    if (id === 3) elbow.lerp(armLine.set(1, -0.56, -0.37), 1 - free);
    if (id === 4) elbow.lerp(armLine.set(-1, -0.469, -0.57), 1 - free);
    Art.longarms.grasp(a, upper, current, elbow, grip, inv);
    normal.set(side * (0.039 - 0.09 * turn), 1, id === 4 ? 0.024 : -0.147 + 0.284 * turn).normalize();
    if (id === 1 || id === 2)
      normal.lerp(armLine.set(-0.189, 1, 0.018).normalize(), 1 - ease((angle - 0.268) / 0.407)).normalize();
    if (twin)
      normal
        .lerp(armLine.set(side * (0.321 - 0.546 * turn), 0.804, 0.227 + 0.224 * turn).normalize(), twin)
        .normalize();
    if (id === 0) normal.lerp(armLine.set(-0.249, 1, 0.122).normalize(), guard).normalize();
    turned.setFromUnitVectors(up, normal);
    if (id === 3) turned.multiply(base.setFromAxisAngle(up, angle + 1.442));
    else turned.multiply(base.setFromAxisAngle(up, id === 0 || id === 6 ? side * a0 : -angle));
    const roll = (id === 3 || id === 4) && u.action ? ease(free) * max(pressure, contact) : f;
    axis.copy(rod).lerp(normal, roll).normalize();
    turned.slerp(start, 1 - roll);
    armLine.copy(up).applyQuaternion(turned);
    track.setFromUnitVectors(armLine, axis);
    item.quaternion.copy(inv).multiply(track).multiply(turned);
    if (index && twin) {
      // A short saber held upright alongside the breastplate can rest
      // across the forearm shield. Roll the strap around the wrist
      // without moving the grip, the edge or the player's bearing.
      axis.copy(up).applyQuaternion(item.quaternion);
      const twist = min(1.24, max(0, 1.27 - Math.atan2(axis.z, axis.x)));
      track.setFromAxisAngle(up, twist * twin * ease(f / 0.68));
      a.lower.quaternion.multiply(track);
      item.quaternion.premultiply(track.invert());
    }
    return true;
  }
  const rear = q(),
    mate = v(),
    result = v();
  function post(arms, upper, f, contact) {
    project(arms[1], upper, mate, rear);
    // Slide the rear palm toward the lead hand as the shaft rises.
    // Keep the lower end outside the cuirass throughout the transition.
    const close = ease((contact - 0.395) / 0.605);
    next.set(
      -0.262 - 0.099 * close,
      1.692 + 0.047 * close,
      0.444 - 0.243 * close + 0.119 * close * (1 - close),
    );
    current.copy(hand).lerp(next, f);
    Art.longarms.grasp(arms[0], upper, current, elbow.set(-1.41, -0.47, -0.813), grip, inv);
    normal.set(-0.362 + 0.264 * close, 0.925 + 0.075 * close, 0.041 - 0.054 * close).normalize();
    next.addScaledVector(normal, -0.634 + 0.113 * close);
    mate.lerp(next, f);
    Art.longarms.grasp(arms[1], upper, mate, elbow.set(1.386, -0.816, -0.444), result, rear);
    axis.subVectors(grip, result).normalize();
    track.setFromUnitVectors(rod, axis).multiply(start);
    arms[0].weapon.quaternion.copy(inv).multiply(track);
    arms[1].weapon.quaternion.copy(rear).multiply(track);
  }
  // Clear the front of the plate when the off hand leads a shove.
  function withdraw(arm, upper, id, blend) {
    tucked(arm, upper, blend, false, id === 4, true);
  }
  // Stow weapons against the outside of the hip. Bow and pole grips
  // use the paired solver so the shaft and its two palms remain rigid.
  function change(u, g, body, upper, head, legs, arms, id) {
    const c = u.change;
    if (!c || u.fall || u.dash > 0 || !g) return;
    const t = c.taken ? 1 - (c.age - c.handover) / (c.span - c.handover) : c.age / c.handover;
    const f = ease(t),
      reach = ease((t - 0.111) / 0.839);
    const load = Math.sin(Math.PI * t) * 0.126 * (c.taken ? -1 : 1);
    const turn = id === 5 ? -0.282 : -0.554;
    upper.rotation.y += turn * f;
    upper.rotation.x += 0.085 * f + load;
    upper.rotation.z -= 0.074 * f;
    head.rotation.y -= turn * f * 0.811;
    head.rotation.x += 0.148 * f;
    body.position.y -= 0.038 * f;
    legs[1].thigh.rotation.x -= 0.073 * f;
    legs[1].shin.rotation.x += 0.129 * f;
    if (id === 3 || id === 5) {
      settle(u, g, upper, arms, id, 0, reach, 1);
      return;
    }
    const shift = (arm, side) => {
      project(arm, upper, hand, start);
      next.set(side * (0.657 + 0.056 * Math.sin(Math.PI * t)), id === 4 ? 1.46 : 1.122, -0.227 - 0.078 * f);
      elbow.set(side * 1.183, -0.482, -1.289);
      Art.longarms.grasp(arm, upper, hand.lerp(next, reach), elbow, grip, inv);
      normal.set(0.167 * side, 1, id === 4 ? -0.225 : -0.419).normalize();
      turned.setFromUnitVectors(up, normal).multiply(base.setFromAxisAngle(up, side * 1.316));
      arm.weapon.quaternion.copy(inv).multiply(start.slerp(turned, reach));
    };
    shift(arms[0], -1);
    if (id === 6) shift(arms[1], 1);
    else tucked(arms[1], upper, reach, true);
  }
  // A second axe, an iron counterweight and an illuminated book have
  // very different spans. Keep the off hand out of the attacking lane,
  // including when the torso turns after the shield has caught the blow.
  function lord(u, upper, arm, p, off, held = false) {
    if (u.fall || u.showCut || u.castTime > 0 || u.hp <= 0) return;
    const loaded = u.wind?.lord;
    const swinging = !loaded && !u.spellDue && u.swing > 0;
    // Ground spells use a separate, half-second clock. Lift the hands
    // out and turn the edges forward, starting and ending at the guard.
    // A measured melee stop still owns its complete approach and exit.
    const casting = p.crowned && swinging && !held && u.spellDue === false;
    const cast = casting ? ease((0.55 - u.swing) / 0.187) * ease(u.swing / 0.321) : 0;
    const amount = swinging && !held && !casting ? 1 - ease(u.swing / 0.152) : 1;
    if (amount < 0.001) return;
    const z = p.zone,
      coil = loaded ? ease((u.wind.max - u.wind.t) / max(0.201, u.wind.max - u.wind.span - 0.254)) : 0;
    const plume = p.vault && z === 2;
    project(arm, upper, hand, start);
    if (off) {
      const left = z === 0 && !p.vault;
      if (left) {
        next.set(0.773 + 0.102 * coil, 1.137 + 0.126 * coil, -0.197 - 0.171 * coil);
        normal.set(0.476 + 0.149 * coil, 0.821, -0.424 - 0.135 * coil).normalize();
        if (cast) {
          next.lerp(current.set(0.906, 1.51, 0.384), cast);
          normal.lerp(current.set(0.54, 0.735, 0.394), cast).normalize();
        }
        turned.setFromUnitVectors(up, normal).multiply(base.setFromAxisAngle(up, 1.09));
      } else {
        next.set(p.vault && z === 1 ? 0.652 : 0.781, 1.21 + 0.152 * coil, 0.117 - 0.266 * coil);
        if (cast) next.lerp(current.set(0.769, 1.552, 0.628), cast);
        turned.setFromEuler(pitch.set(-0.128 - 0.652 * cast, 0.651 + 0.214 * coil, 0.12 - 0.18 * cast, "YXZ"));
      }
      elbow.set(1.134, -0.621, -1.285);
    } else {
      const wrist = plume ? 1.54 : z === 2 ? 1.104 : 1.226;
      next.set(-0.804, wrist, 0.044);
      normal.set(-0.346, 0.85, 0.151);
      if (z === 0) {
        // Lead the horizontal sweep with a low outside elbow.
        next.lerp(current.set(-0.945, 1.406, -0.259), coil);
        normal.lerp(current.set(-0.806, 0.295, -0.483), coil);
      } else if (z === 1) {
        // Stack the wrist over the shoulder and lift the whole maul.
        next.lerp(current.set(-0.711, 2.054, 0.122), coil);
        normal.lerp(current.set(-0.094, 0.896, -0.491), coil);
      } else {
        // Draw the point back alongside the ribs before extending it.
        next.lerp(current.set(-0.875, 1.184, -0.486), coil);
        normal.lerp(current.set(-0.084, 0.141, 0.986), coil);
      }
      if (cast) {
        next.lerp(current.set(-0.902, z === 1 ? 1.796 : 1.565, 0.408), cast);
        normal.lerp(current.set(-0.487, z === 2 ? 0.476 : 0.719, z === 2 ? 0.805 : 0.488), cast);
      }
      turned.setFromUnitVectors(up, normal.normalize());
      turned.multiply(base.setFromAxisAngle(up, z === 2 ? 0.241 : 0.953 + coil * (z === 0 ? -0.676 : 0.527)));
      elbow.set(-1.123, -0.577, -1.346);
    }
    Art.longarms.grasp(arm, upper, hand.lerp(next, amount), elbow, grip, inv);
    arm.weapon.quaternion.copy(inv).multiply(start.slerp(turned, amount));
  }
  // A primary strike can be interrupted anywhere in its arc. Keep
  // only the rendered joints. The cut, defender and actor need not stay
  // alive to let this weapon join its next charge in the same encounter.
  const interrupted = new WeakMap();
  function carrier() {
    return {
      hips: v(),
      chest: v(),
      head: q(),
      waist: q(),
      hands: [0, 1].map(() => ({ humerus: q(), elbow: q(), tool: q() })),
    };
  }
  // An input can replace a stride, cut, bow draw, charge or spell before
  // the next render. Take the outgoing joints once, before the rig resets.
  // Use the incoming move's existing clock even on a repeated draw.
  function leaving(actor, id, body, chest, head, legs, arms) {
    let owner, actorUnit, zone, at, source = false, stroke = false, facing, snap, witness;
    let last, handoff, stepping = false;
    return (u, g, stride) => {
      const a = g?.art;
      if (!a || g.town || g.result || u.fall || u.showCut || u.stun > 0 ||
          u.change || a.press?.stroke >= 0) {
        owner = null;
        source = stepping = false;
        last = null;
        return null;
      }
      const gap = g.time - at;
      const live = owner === a && actorUnit === g.h && zone === g.zone && gap >= 0 && gap <= 0.127;
      let kind, elapsed, span;
      if (u.dash > 0) {
        kind = "roll";
        elapsed = 0.18 - u.dash;
        span = 0.154;
      } else if (u.action?.recoil) {
        kind = "impact";
        elapsed = 0.238 - a.recoil;
        span = 0.108;
      } else if (a.guard > 0) {
        kind = "guard";
        elapsed = FrostFencing.brace - a.guard;
        span = 0.12;
      } else if (stepping || last === "step") {
        // A cut can begin on the last running tick. Take the traveling
        // shoulders into the wind-up, leaving every live sample intact.
        const c = u.cut;
        const draw = a.volley?.draw;
        if (c && c === a.cut && c.id === id && !c.special && !c.wide &&
            !c.crossing && !c.fixture && !c.stopped && !c.bite && !c.wall && !c.taken?.size) {
          const first = c.parts?.[0] || c;
          kind = "step";
          elapsed = c.age;
          span = first.wind - first.half;
        } else if (draw && draw.id === id && !u.action?.held) {
          kind = "step";
          elapsed = draw.span - draw.life;
          span = draw.span * 0.64;
        }
      }
      // A parry can land during the first recovery. Take that impact
      // from the wrist the player can see at the moment of contact.
      const impact = kind === "impact" && last === "guard" && handoff.mix > 0;
      const opening = kind === "step";
      if (kind && (opening ? stepping : source || impact) && live && elapsed >= 0 && elapsed <= gap + 0.001) {
        const r = handoff ??= { ...carrier(), anchor: v(), cancel: true };
        r.at = at;
        r.id = id;
        r.mix = 0;
        r.stroke = stroke;
        r.foe = witness;
        r.snap = snap;
        r.yaw = facing;
        r.hips.copy(body.position);
        r.left = legs[0].thigh.rotation.y;
        r.right = legs[1].thigh.rotation.y;
        r.board = (kind === "guard" || kind === "impact") && FrostShieldRush.freeHand(id);
        r.opening = opening;
        r.correct = 0;
        if (r.board) project(arms[0], chest, r.anchor, start);
        carryGrip(r, actor, chest, head, arms, g);
        last = kind;
      }
      owner = a;
      actorUnit = g.h;
      zone = g.zone;
      at = g.time;
      stroke = !!u.cut;
      source = (!kind || opening) && (stroke || !!u.spell || !!u.bowSnap || !!u.action?.held || !!u.action?.strike ||
        !!a.volley?.draw || (u.cast === 0 && u.swing > 0));
      stepping = !kind && !source && !u.action && !u.reaction && !(u.castTime > 0) &&
        (stride || (live && !gap && stepping));
      if (id === 3) {
        facing = u.angle;
        snap = u.bowSnap && a.volley?.snap ? Object.assign(snap ?? {}, a.volley.snap) : null;
      }
      if (id === 6) witness = stroke ? Art.sabers.witness(u.cut) : null;
      const board = last === "guard" && handoff.board;
      if (kind && live && kind === last && elapsed >= 0 && elapsed < (board ? 0.256 : span)) {
        handoff.mix = opening ? (1 - elapsed / span) ** 2 : 1 - ease(elapsed / span);
        handoff.correct = board ? ease((elapsed - 0.039) / 0.029) * ease((0.256 - elapsed) / 0.05) : 0;
        return handoff;
      }
      last = null;
      return null;
    };
  }
  function withdrawing(a) {
    // Pose the opponent first while a returning saber still needs its
    // current armour. This includes the first frame after a cut ends.
    const r = interrupted.get(a);
    return !!(r?.foe && !a.change && (a.held || r.cancel || (r.stroke && !a.cut && !a.assault)) &&
      r.foe.deref()?.visible);
  }
  function carryStep(u, g, id, body, legs, gait, release) {
    const a = g?.art;
    if (!a) return null;
    // Record the last step as part of the new stroke. A charge can
    // interrupt that stroke before its initial wind-up has finished.
    if (release?.opening) {
      seat(release, body, legs);
      release = null;
    }
    let old = interrupted.get(a);
    if (old?.cancel && !release) {
      interrupted.delete(a);
      old = null;
    }
    if (
      g.town ||
      g.result ||
      u.fall ||
      u.showCut ||
      u.spell ||
      u.dash > 0 ||
      u.stun > 0 ||
      a.change?.ready ||
      a.guard || release
    ) {
      if (release?.foe) interrupted.set(a, release);
      else if (old) interrupted.delete(a);
      if (release) {
        if (!release.board) seat(release, body, legs);
        return release;
      }
      return null;
    }
    const cut = u.cut && u.cut === a.cut && !u.cut.special;
    const shot =
      (id === 3 || id === 4) && u.cast === 0 && !a.released && (a.volley?.draw || u.bowSnap || u.swing > 0);
    // A click outside reach can turn into a running approach. Catch
    // the lean of the stopping stride as well as an actual swing.
    const approach =
      !u.cut && !u.action && !u.castTime && gait && (gait.lean || gait.compression || gait.bank);
    if (cut || shot || approach) {
      const r = old ?? carrier();
      if (!old) interrupted.set(a, r);
      r.id = id;
      r.stroke = !!cut;
      r.foe = cut && id === 6 ? Art.sabers.witness(u.cut) : null;
      r.at = g.time;
      r.serial = a.serial;
      r.mix = 0;
      r.hips.copy(body.position);
      r.left = legs[0].thigh.rotation.y;
      r.right = legs[1].thigh.rotation.y;
      if (id === 3) {
        r.yaw = u.angle;
        r.snap = u.bowSnap && a.volley?.snap ? Object.assign(r.snap ?? {}, a.volley.snap) : null;
      }
      return r;
    }
    if (!old) return null;
    const held = u.action?.held;
    const special = u.cut?.special;
    const strike = u.action?.strike > 0 && id !== 3;
    if (old.id !== id || old.serial + 1 !== a.serial || !(held || special || strike)) {
      interrupted.delete(a);
      return null;
    }
    // Giving the key back quickly should keep the old grip, too. The
    // shaft and twin blades must be completely free on the first live
    // contact. The bow follows the actual arrow on the release frame.
    const charged = held ? a.elapsed : (u.cut?.charge ?? u.action?.drawn ?? 0) * FrostFencing.forms[id].wind;
    const released = held ? 0 : special ? u.cut.age : (1 - u.action.strike) * 0.425;
    const span = liftTime(id);
    const limit = special ? 0.048 : id === 4 ? 0.081 : 0.106;
    const w = (1 - ease((charged + released) / span)) * (1 - ease(released / limit));
    if (!(w > 0) || g.time < old.at || g.time - old.at > span + 0.086) {
      interrupted.delete(a);
      return null;
    }
    // Give the live foot solver the original seat and knee swivel.
    // Never move the planted boots or a walking target after IK.
    old.mix = w;
    seat(old, body, legs);
    return old;
  }
  function seat(r, body, legs) {
    body.position.lerp(r.hips, r.mix);
    legs[0].thigh.rotation.y += (r.left - legs[0].thigh.rotation.y) * r.mix;
    legs[1].thigh.rotation.y += (r.right - legs[1].thigh.rotation.y) * r.mix;
  }
  const boardPoint = v(), boardTurn = q(), shoulder = v(), tilt = q(), shift = v();
  const plate = v(), plateTurn = q(), plateAngles = new T.Euler();
  function supportBoard(r, chest, off, g) {
    // Keep the entire board at the bearing the contact solver sees.
    // Take only as much rib rotation as the shield elbow can absorb.
    project(off, chest, boardPoint, boardTurn);
    // A stopped attack can still be shaking the hips. Once the shield
    // is up, let the elbow absorb that movement at the actual rim.
    const mount = r.correct && FrostGuardFace.frame(g, true);
    if (mount) {
      plateTurn.setFromEuler(plateAngles.set(mount.pitch, mount.yaw, mount.roll, "YXZ"));
      plate.set(mount.x, mount.y, mount.z).sub(chest.parent.position)
        .sub(axis.set(0, 0, Art.craft.gripDepth).applyQuaternion(plateTurn));
      boardPoint.lerp(plate, r.correct);
      boardTurn.slerp(plateTurn, r.correct);
    }
    const reach = -off.lower.position.y - off.fist.position.y - 0.002;
    shift.copy(r.chest).add(r.hips).sub(chest.parent.position).sub(chest.position);
    let lo = 0, hi = r.mix;
    for (let i = 0; i < 8; i++) {
      const k = i ? (lo + hi) / 2 : hi;
      tilt.copy(chest.quaternion).slerp(r.waist, k);
      shoulder.copy(off.upper.position).applyQuaternion(tilt).add(chest.position).addScaledVector(shift, k);
      if (shoulder.distanceToSquared(boardPoint) > reach * reach) hi = k;
      else {
        lo = k;
        if (lo === hi) break;
      }
    }
    if (!lo && !mount) return;
    elbow.copy(down).applyQuaternion(off.upper.quaternion).applyQuaternion(chest.quaternion);
    chest.quaternion.slerp(r.waist, lo);
    chest.position.addScaledVector(shift, lo);
    Art.longarms.grasp(off, chest, boardPoint, elbow, grip, inv);
    off.weapon.quaternion.copy(inv).multiply(boardTurn);
  }
  function shaftGrip(arms, chest, slide) {
    const [front, back] = arms;
    // The pommel can slide through the hands. Align to both palms
    // again after the shoulders turn, while keeping the original roll.
    project(front, chest, hand, start);
    project(back, chest, current, turned);
    normal.subVectors(hand, current).normalize();
    axis.copy(up).applyQuaternion(start);
    start.premultiply(track.setFromUnitVectors(axis, normal));
    for (const a of arms)
      a.weapon.quaternion
        .copy(chest.quaternion)
        .multiply(a.upper.quaternion)
        .multiply(a.lower.quaternion)
        .invert()
        .multiply(start);
    front.weapon.position.set(0, -slide, 0).applyQuaternion(front.weapon.quaternion).add(front.fist.position);
  }
  function carryGrip(r, actor, chest, head, arms, g) {
    const w = r.mix;
    const [front, back] = arms;
    const bow = r.id === 3;
    const pole = r.id === 5;
    if (!w && r.board && r.correct) {
      supportBoard(r, chest, back, g);
      return true;
    }
    if (w && r.board) {
      // A real board already has a contact plane. Keep its facing and
      // origin as the sword moves around the incoming rim.
      const source = r.hands[0];
      project(front, chest, current, turned);
      turned.slerp(source.tool, w);
      supportBoard(r, chest, back, g);
      if (!r.id && r.stroke) {
        // A forehand points across the incoming shield. Sweep around
        // the near rim as it rises, before lowering the point.
        axis.copy(up).applyQuaternion(source.tool);
        const cross = ease((axis.x - 0.25) / 0.35) * ease((axis.z - 0.18) / 0.3);
        turned.premultiply(track.setFromAxisAngle(up, -0.69 * cross * ease((1 - w) / 0.14) * ease(w / 0.68)));
      }
      hand.copy(r.anchor).add(r.hips).sub(chest.parent.position);
      elbow.copy(down).applyQuaternion(source.humerus).applyQuaternion(r.waist);
      base.copy(front.upper.quaternion);
      start.copy(front.lower.quaternion);
      Art.longarms.grasp(front, chest, hand, elbow, grip, inv);
      front.upper.quaternion.slerp(base, 1 - w);
      front.lower.quaternion.slerp(start, 1 - w);
      front.weapon.quaternion.copy(chest.quaternion)
        .multiply(front.upper.quaternion).multiply(front.lower.quaternion)
        .invert().multiply(turned);
      return true;
    }
    const slide = pole && w && r.opening ?
      hand.subVectors(front.fist.position, front.weapon.position)
        .dot(axis.copy(up).applyQuaternion(front.weapon.quaternion)) : 0;
    if (!w) {
      r.chest.copy(chest.position);
      if (bow || r.id === 4) r.seat = chest.parent.position.y;
      r.waist.copy(chest.quaternion);
      r.head.copy(head.quaternion);
      if (pole)
        r.slide = hand
          .subVectors(front.fist.position, front.weapon.position)
          .dot(axis.copy(up).applyQuaternion(front.weapon.quaternion));
    } else {
      start.copy(chest.quaternion);
      chest.position.lerp(r.chest, w);
      // A retarget can lower the pelvis when the feet replant. Carry
      // the previous grip height through a draw interrupted on that tick.
      if (bow || r.id === 4) chest.position.y += (r.seat - chest.parent.position.y) * w;
      chest.quaternion.slerp(r.waist, w);
      head.quaternion.slerp(r.head, w);
    }
    for (let j = 0; j < 2; j++) {
      const a = arms[j],
        b = r.hands[j];
      // The bow is in the off hand. The other glove draws its string.
      const slot = bow ? (j === 0 ? front.fist : front.weapon) : a.weapon;
      // Solve the tool in actor space. Interpolating the wrist in
      // forearm space would add the whole elbow arc to the blade.
      turned
        .copy(w ? start : chest.quaternion)
        .multiply(a.upper.quaternion)
        .multiply(a.lower.quaternion)
        .multiply(slot.quaternion);
      if (!w) {
        b.humerus.copy(a.upper.quaternion);
        b.elbow.copy(a.lower.quaternion);
        b.tool.copy(turned);
        continue;
      }
      turned.slerp(b.tool, w);
      if (r.stroke && (r.id === 6 || (!j && (r.id === 1 || r.id === 2)))) {
        // Recover over the visor with an axe. For a forward saber,
        // clear the shield rim on the outside before drawing it back.
        // Both arcs retain the exact original and ending directions.
        const amount = 4 * w * (1 - w);
        normal.copy(up).applyQuaternion(turned);
        axis.copy(up).applyQuaternion(b.tool);
        if (r.id === 6) {
          // Continue a cut that has already crossed the centre line
          // up and over the rim. The outside glove can fold straight
          // back. Let the longer off-hand sweep settle a little later.
          const side = j ? 1 : -1;
          const open = ease((axis.z - 0.32) / 0.54) * Math.sqrt(amount) * w ** 0.25;
          const inside = ease((j ? -axis.x - 0.27 : axis.x + 0.5 * axis.y - 0.09) / 0.14);
          const kick = w ** 7;
          const fan = j ? w ** 4 : kick * w;
          const turn = mix(mix(0.23, j ? 1.55 : 0.85, fan), mix(-0.27, -1.41, kick), inside);
          const rise = mix(mix(0.44, j ? 0.62 : 1.1, fan), mix(0.71, 1.49, kick), inside);
          const yaw = Math.atan2(normal.x, normal.z) + side * open * turn;
          const tilt = Math.atan2(normal.y, hypot(normal.x, normal.z)) + open * rise;
          normal.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
        } else {
          const raise = ease((axis.x - 0.086) / 0.723) * amount;
          normal.y += 0.623 * raise;
          normal.z += 0.225 * raise;
        }
        axis.copy(up).applyQuaternion(turned);
        turned.premultiply(track.setFromUnitVectors(axis, normal.normalize()));
      }
      a.upper.quaternion.slerp(b.humerus, w);
      a.lower.quaternion.slerp(b.elbow, w);
      slot.quaternion
        .copy(chest.quaternion)
        .multiply(a.upper.quaternion)
        .multiply(a.lower.quaternion)
        .invert()
        .multiply(turned);
    }
    if (bow || r.id === 4) Art.longarms.bridgeDraw(actor, front, back, r, g);
    if (w && pole) shaftGrip(arms, chest, mix(slide, r.slide, w));
    if (r.foe) Art.sabers.retract(r.foe, w, actor, arms);
    return w > 0;
  }
  const shaft = [v().set(0, 0.245, 0), v()], poll = [v(), v()];
  function clearBlade(r, actor, front) {
    if (r.id >= 3 || (r.opening && r.id) || !actor.userData.hitSurface) return;
    const { shell, clear } = Art.clearance;
    const armour = shell(actor), hilt = front.weapon;
    hilt.getWorldPosition(hand);
    hilt.getWorldQuaternion(start);
    const edge = Art.armaments.faces[r.id];
    shaft[1].set(0, (edge?.shaft ?? 1.92) + 0.004, 0);
    if (edge) {
      poll[0].set(-edge.x, edge.y, 0);
      poll[1].set(edge.x, edge.y, 0);
    }
    // Lift an upright sword outside the vambrace after a run. A low
    // forehand needs a lateral sweep around the rising shield instead.
    if (r.opening) axis.set(0, 0, 1).applyQuaternion(actor.quaternion);
    else axis.copy(up);
    for (let i = 0; i < 24; i++) {
      const angle = -Math.ceil(i / 2) * 0.069 * (i % 2 ? 1 : -1);
      turned.setFromAxisAngle(axis, angle).multiply(start);
      if (!clear(armour, hand, turned, shaft) || (edge && !clear(armour, hand, turned, poll))) continue;
      if (i) {
        hilt.parent.getWorldQuaternion(inv);
        hilt.quaternion.copy(inv.invert()).multiply(turned);
        front.fist.quaternion.copy(hilt.quaternion);
      }
      return;
    }
  }
  return {
    clearBlade,
    leaving,
    carryStep,
    carryGrip,
    withdrawing,
    ready,
    prepare,
    chamber,
    twinLift,
    raised,
    resumed,
    opening,
    nocking,
    crowded,
    clearance,
    tucked,
    sentry,
    withdraw,
    change,
    lord,
  };
})();
