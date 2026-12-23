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
  function hull(actor, axe, large = false) {
    const { hilt, hitSurface } = actor.userData;
    const parts = hitSurface.parts.filter((p) => p.joint === hilt);
    const profiles = [];
    for (let j = large ? -2 : 0; j <= 13; j++) {
      const turn = -0.042 + j * 0.115;
      for (let k = large ? -2 : 0; k <= 8; k++) {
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

  // The back of a double axe or a maul is wide enough to reach its
  // owner's ribs before the front edge meets a close guard. Rolling a
  // supporting plane about its normal changes the hold while preserving
  // its furthest point. Sample this family once per articulated weapon.
  const centre = v(),
    shaft = v(),
    crossbar = v(),
    root = v(),
    chest = q(),
    rollAxis = v().set(0, 0, 1);
  function rollPlanes(options, maul) {
    const planes = [];
    for (const nod of maul ? [0.957, -0.671, 1.41] : [0])
      for (const o of options) {
        for (const roll of [
          0, -0.392, 0.392, -0.785, 0.785, -1.178, 1.178, 1.57, -1.57, 2.07, -2.07, 2.61, -2.61,
        ]) {
          const orientation = q().setFromAxisAngle(rollAxis, roll).multiply(o.orientation);
          if (maul) orientation.premultiply(q().setFromAxisAngle(X.set(1, 0, 0), nod));
          const reach = o.edge.clone().applyQuaternion(orientation);
          planes.push({
            ...o,
            orientation,
            reach,
            roll,
            axis: v().set(0, 1, 0).applyQuaternion(orientation),
            cross: v().set(1, 0, 0).applyQuaternion(orientation),
          });
        }
      }
    return planes;
  }
  // Closest points on a bounded shaft and the upright chest capsule.
  // If the lateral minimum lies past the hips/helm, re-project onto
  // that end cap in 3D. Flat hammer strokes often use this second case.
  function ribs(base, axis, low, high) {
    const flat = base.x * axis.x + base.z * axis.z;
    let t = min(high, max(low, -flat / (axis.x * axis.x + axis.z * axis.z + 1e-8)));
    const y = base.y + axis.y * t;
    if (y < 0.724 || y > 2.087)
      t = min(high, max(low, -flat - (base.y - (y < 0.724 ? 0.724 : 2.087)) * axis.y));
    return (
      (base.x + axis.x * t) ** 2 +
      (base.z + axis.z * t) ** 2 +
      (min(0, base.y + axis.y * t - 0.724) + max(0, base.y + axis.y * t - 2.087)) ** 2
    );
  }
  function giant(options, tip, shoulder, upper, zone, prior, instrument) {
    const maul = zone === 1,
      sword = zone === 2;
    const radius = maul ? 0.682 : sword ? 0.335 : 0.538;
    const shaftTop = sword ? 1.901 : maul ? 1.514 : 1.346;
    const handle = maul ? -0.527 : sword ? (instrument ? -1.336 : -0.351) : -0.429;
    const thickness = maul ? 0.292 : sword ? 0.058 : 0.115;
    const h = sword ? 0.411 : maul ? 1.184 : 1.183;
    const stem = sword ? 0.441 : 0.461;
    root.copy(upper.position).applyQuaternion(swing);
    chest.copy(upper.quaternion).invert().multiply(facing);
    let score = Infinity,
      best = null;
    for (const o of options) {
      trial.subVectors(tip, o.reach);
      const l = trial.distanceTo(shoulder);
      const error = max(0, l - 0.832, 0.166 - l);
      let cost =
        error ** 2 * 12000 +
        (l - 0.654) ** 2 * 0.829 +
        (trial.x + 0.775) ** 2 * 0.83 +
        (trial.y - (sword ? 1.801 : 1.715)) ** 2 * 0.641 +
        (trial.z - 0.382) ** 2 * 0.65 +
        max(0, trial.x + 0.378) ** 2 * 6.81 +
        (o.tilt + 0.446) ** 2 * 0.107 +
        o.roll ** 2 * 0.013;
      if (cost >= score) continue;
      if (prior) {
        const turn = prior.orientation.dot(o.orientation);
        cost += 6.7 * (1 - turn * turn) + 2.81 * o.reach.distanceToSquared(prior.reach);
        if (cost >= score) continue;
      }
      const toe = trial.y + min(handle * o.axis.y, shaftTop * o.axis.y);
      const bottom = trial.y + h * o.axis.y - radius * Math.abs(o.cross.y) - thickness;
      cost += max(0, 0.108 - toe, 0.031 - bottom) ** 2 * 5800;
      if (cost >= score) continue;
      const base = centre.subVectors(trial, root).applyQuaternion(chest);
      shaft.copy(o.axis).applyQuaternion(chest);
      const bridge = ribs(base, shaft, handle, shaftTop);
      cost += max(0, stem * stem - bridge) ** 2 * 2080;
      if (cost >= score) continue;
      crossbar.copy(o.cross).applyQuaternion(chest);
      base.addScaledVector(shaft, h);
      const width = ribs(base, crossbar, -radius, radius);
      let wide = width;
      if (instrument && sword) {
        // The ward keeper carries a feathered lance with a long counter-tip.
        base.addScaledVector(shaft, 0.548);
        wide = min(wide, ribs(base, crossbar, -0.185, 0.308));
        base.addScaledVector(shaft, 0.568);
        wide = min(wide, ribs(base, crossbar, -0.192, 0.319));
      }
      if (!sword && !maul) {
        base.addScaledVector(shaft, -0.419);
        wide = min(wide, ribs(base, crossbar, -0.446, 0.446));
        base.addScaledVector(shaft, 0.722);
        wide = min(wide, ribs(base, crossbar, -0.434, 0.434));
      }
      cost += max(0, (0.387 + thickness) ** 2 - wide) ** 2 * 1883;
      if (sword) cost += max(0, 1.5 - o.edge.y) ** 2 * 17;
      if (cost < score) {
        score = cost;
        best = o;
      }
    }
    return best;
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
  const drawBack = 0.131;
  function finish(view, p) {
    if (!p.wind?.move) return;
    const m = p.mark;
    for (const [e, actor] of view.units) {
      if (e.x !== p.x || e.z !== p.z || !(e.swing > 0) || !actor.userData.canBind) continue;
      actor.userData.bind = {
        hit: v().set(e.x + m.x, m.y, e.z + m.z),
        angle: m.a,
        miss: !p.struck && !p.blocked,
        style: p.wind.id,
        caught: p.blocked,
        wind: p.wind,
      };
      break;
    }
  }
  // Drive the edge through the same world-space profile as the combat
  // simulation. Do not rotate the swing if the knight steps behind it.
  function pursue(view, actor, e, wind) {
    const b = FrostThreat.blade(wind);
    const hit = v().set(e.x + b.x * b.l, b.y, e.z + b.z * b.l);
    const lock = (actor.userData.bind = { hit, angle: b.a, wind, style: wind.id, caught: false });
    const g = view.game,
      h = g.h;
    if (!view.hero || wind.t > wind.span + (wind.lord ? 0.193 : 0.103)) return;
    const forecast = FrostThreat.forecast(g, e, wind);
    if (!forecast || forecast.eta > (wind.lord ? 0.287 : 0.117)) return;
    const { edge, eta, normal, mark } = forecast;
    // Shorten the last inches of the stroke towards the receiving
    // surface. Never alter the arc for an out-of-range defender.
    const block = g.art.guard > eta && FrostFencing.incomingGuard(g, e);
    const surface = view.hero.userData.hitSurface;
    let contact = null;
    if (block && surface) {
      const spot = surface.spot;
      contact = FrostFX.surface.intercept(view.hero, { block, angle: h.angle })?.world;
      surface.spot = spot;
    }
    // The shield can be raised part-way through a giant's sweep. Bring
    // the new stop forward from the torso as the forearm extends.
    const raised =
      wind.lord && block && contact
        ? smooth(max((FrostFencing.brace - g.art.guard) / 0.079, 1 - eta / 0.057))
        : 1;
    if (!contact || raised < 1) {
      const plate = contact;
      const [radius, , , cap, width] = FrostPhysics.profile(g, h);
      contact = v().set(
        h.x - min(radius, width) * sin(normal),
        min(cap + 0.266, mark.y),
        h.z - min(radius, width) * cos(normal),
      );
      if (plate) contact.lerp(plate, raised);
    }
    if (wind.lord && !block && eta < 0.132 && surface) {
      const spot = FrostFX.surface.find(
        view.hero,
        {
          x: contact.x,
          y: contact.y,
          z: contact.z,
          normal,
          vertical: wind.id === 1 ? -1.588 : wind.id === 0 ? -0.347 : 0.143,
          mass: 1,
        },
        null,
        false,
        true,
      );
      if (spot) contact.lerp(spot.world, smooth((0.132 - eta) / 0.07));
    }
    const blend = smooth(1 - eta / (wind.lord ? 0.262 : 0.112));
    if (wind.lord) {
      lock.eta = eta;
      if (wind.id === 1) lock.floor = contact.y;
      const x = contact.x - e.x,
        z = contact.z - e.z;
      const delta = (a) => Math.atan2(sin(a), cos(a));
      const angle = b.a + blend * delta(Math.atan2(x, z) - edge.a);
      const length = max(0.217, b.l + blend * (Math.hypot(x, z) - edge.l));
      hit.set(e.x + sin(angle) * length, b.y + blend * (contact.y - edge.y), e.z + cos(angle) * length);
      lock.angle += blend * delta(Math.atan2(h.x - e.x, h.z - e.z) - edge.a);
      return;
    }
    hit.x += blend * (contact.x - e.x - edge.x * edge.l);
    hit.y += blend * (contact.y - edge.y);
    hit.z += blend * (contact.z - e.z - edge.z * edge.l);
    const shift = Math.atan2(h.x - e.x, h.z - e.z) - edge.a;
    lock.angle += blend * Math.atan2(sin(shift), cos(shift));
  }
  function approach(view, e, actor) {
    const wind = e.wind;
    if (!wind?.move || wind.ranged || e.stun > 0) return;
    if (wind.t < wind.span + (wind.lord ? 0.312 : drawBack)) pursue(view, actor, e, wind);
  }
  // Moving the three joints separately can flip the steel halfway
  // through the return. Blend the wrist and the held orientation in
  // the same body frame before solving for the elbow.
  const carried = q(),
    carrying = v(),
    fold = v(),
    rest = v(),
    hinge = q(),
    identity = q();
  function gather(arm, upper) {
    carried.copy(upper.quaternion).multiply(arm.upper.quaternion);
    fold.copy(arm.lower.position).applyQuaternion(carried).normalize();
    carrying
      .copy(arm.upper.position)
      .applyQuaternion(upper.quaternion)
      .add(upper.position)
      .addScaledVector(fold, 0.416);
    carried.multiply(arm.lower.quaternion);
    rest.copy(arm.weapon.position).applyQuaternion(carried);
    carrying.add(rest);
    carried.multiply(arm.weapon.quaternion);
  }
  function settle(data, arm, upper, t, lock, age, w) {
    const old = data.carry;
    const hold = old ?? (data.carry = { pos: v(), rotation: q(), time: -1, plane: null });
    const dt = t - hold.time;
    point.lerp(carrying, 1 - w);
    // Capture a single return arc at impact. Choosing a shortest arc
    // again during a recoil can reverse the maul as it passes 180°.
    if (age === 0) lock.landing = orient.clone();
    if (age > 0 && lock.landing) {
      const twist = hinge.copy(orient).multiply(facing.copy(lock.landing).invert());
      twist.slerp(identity, 1 - w);
      orient
        .copy(lock.landing)
        .slerp(carried, 1 - w)
        .premultiply(twist);
    } else orient.slerp(carried, 1 - w);
    guide
      .set(-1, -0.643, -0.128)
      .normalize()
      .lerp(fold, 1 - w);
    if (age !== 0 && old && dt >= 0 && dt < 0.097 && w > 0.032) {
      const end = lock.eta == null ? (age < 0 ? 0 : 1 - w) : dt / (max(0.0001, dt) + lock.eta);
      const angle = hold.rotation.angleTo(orient);
      const allowance = max(18.89 * dt, angle * end);
      if (angle > allowance) orient.slerp(hold.rotation, 1 - allowance / angle);
      const stride = point.distanceTo(hold.pos);
      const reach = max(9.52 * dt, stride * end);
      if (stride > reach) point.lerp(hold.pos, 1 - reach / stride);
    }
    Art.longarms.grasp(arm, upper, point, guide, wrist, hand);
    arm.weapon.quaternion.copy(hand).multiply(orient);
    hold.time = t;
    hold.pos.copy(wrist);
    hold.rotation.copy(orient);
    hold.plane = lock.solution;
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
      data.carry = null;
      return;
    }
    const b = lock.caught,
      arm = arms[0],
      other = arms[1];
    const w = preparing
      ? smooth(1 - max(0, unit.wind.t - lock.wind.span) / (p.boss ? 0.312 : drawBack))
      : 1 - smooth((age - (p.boss ? 0.049 : 0.097)) / (p.boss ? 0.25 : 0.2));
    if (p.boss) gather(arm, upper);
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
    const close = p.boss ? smooth((1.261 - point.z) / 0.952) : smooth((1.19 - point.z) / 0.774);
    upper.rotation.x +=
      (-0.086 + 0.269 * lean - (p.boss ? (p.zone === 1 ? 0.527 : 0.438) : 0.153) * close - upper.rotation.x) *
      w;
    upper.rotation.z += (0.041 + (p.boss && p.zone === 1 ? 0.096 : 0.083) * close - upper.rotation.z) * w;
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
      const edges = (data.hull ??= hull(actor, p.zone === 0, p.boss));
      // Choose the grip for the descending face a few frames early.
      // The wrist still follows the current height, even on a miss.
      const altitude = point.y;
      if (p.boss && preparing && lock.floor != null) {
        const delta = (lock.floor - actor.position.y) / actor.scale.y - body.position.y - altitude;
        point.y += delta * smooth(1 - lock.eta / 0.174);
      }
      lock.solution = p.boss
        ? giant(
            (data.planes ??= rollPlanes(edges, p.zone === 1)),
            point,
            shoulder,
            upper,
            p.zone,
            t - data.carry?.time < 0.096 ? data.carry.plane : null,
            p.vault,
          )
        : choose(edges, point, shoulder);
      point.y = altitude;
      if (!lock.solution) {
        data.bind = null;
        return;
      }
    }
    const o = lock.solution;
    // An edge caught by a successful parry recoils laterally. Otherwise
    // let it scrape a short distance and roll off the contact plane.
    const jab = lock.miss && lock.style === 2;
    const chop = lock.miss && lock.style === 1;
    const recoil = (b ? 0.648 : jab ? 0.39 : 0.224) * time;
    const slip = (b ? -0.293 : jab || chop ? 0.097 : 0.411) * time;
    const rise = (b ? 0.427 : jab ? 0.203 : chop ? 0.046 : -0.298) * time;
    const bounce = preparing ? 0 : (b ? 0.104 : 0.035) * sin(age * 65) * Math.exp(-age * 16);
    const turn = incident + (b ? 0.563 : 0.22) * time;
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
    if (p.boss) return settle(data, arm, upper, t, lock, age, w);
    oldUpper.copy(arm.upper.quaternion);
    oldLower.copy(arm.lower.quaternion);
    oldHilt.copy(arm.weapon.quaternion);
    Art.longarms.grasp(arm, upper, point, guide.set(-1, -0.643, -0.128), wrist, hand);
    arm.weapon.quaternion.copy(hand).multiply(orient);
    arm.upper.quaternion.slerp(oldUpper, 1 - w);
    arm.lower.quaternion.slerp(oldLower, 1 - w);
    arm.weapon.quaternion.slerp(oldHilt, 1 - w);
  }
  const saved = [0, 1].map(() => ({
    shoulder: q(),
    elbow: q(),
    hand: q(),
    wrist: v(),
    local: q(),
    palm: v(),
  }));
  const hold = v(),
    tilted = v(),
    fore = v(),
    arc = q(),
    hGrip = v(),
    hFist = v();
  const down = v().set(0, -1, 0);
  // One-handed arms roll the blade across the cut. A two-handed weapon
  // catches with the steel collar of the shaft between both palms.
  function receive(c, upper, arms, legs, body, head) {
    const r = FrostDuel.pose(c);
    if (!r.blend) return;
    const pole = c.id === 5,
      pair = c.id === 6;
    const high = r.high,
      b = r.blend;
    // Preserve the old wrist and blade basis before rotating the torso.
    for (let i = 0; i < 2; i++) {
      const s = saved[i],
        a = arms[i];
      s.shoulder.copy(a.upper.quaternion);
      s.elbow.copy(a.lower.quaternion);
      arc.copy(upper.quaternion).multiply(s.shoulder);
      s.wrist.copy(a.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
      s.wrist.addScaledVector(hold.copy(down).applyQuaternion(arc), 0.416);
      arc.multiply(s.elbow);
      s.wrist.addScaledVector(hold.copy(down).applyQuaternion(arc), 0.428);
      s.hand.copy(arc).multiply(a.weapon.quaternion);
    }
    const lean = high ? -0.035 : 0.017;
    body.position.y -= b * (high ? 0.013 : 0.089 + r.kick * 0.15);
    legs[0].thigh.rotation.x -= 0.461 * b;
    legs[0].shin.rotation.x += 0.513 * b;
    legs[1].thigh.rotation.x -= 0.14 * b;
    legs[1].shin.rotation.x += 0.25 * b;
    upper.rotation.x += (lean - upper.rotation.x) * b;
    upper.rotation.y += ((pole ? 0.025 : high ? 0.092 : 0.157) - upper.rotation.y) * b;
    upper.rotation.z += ((high ? -0.104 : 0.043) - upper.rotation.z) * b;
    upper.position.z += ((high ? 0.037 : -0.019) - upper.position.z) * b;
    head.rotation.x -= (lean + 0.088) * b;
    head.rotation.y -= 0.187 * b;
    if (!pole && !pair) {
      // Keep the shield away from the haft and the short backswing.
      arms[1].upper.rotation.z += 0.434 * b;
      arms[1].lower.rotation.x += 0.349 * b;
      arms[1].weapon.rotation.x -= 0.713 * b;
      arms[1].weapon.rotation.y += 0.956 * b;
    }
    Y.set(r.dx, r.dy, r.dz).normalize();
    // Present the flat of the sword without driving the long crossguard
    // into the cuirass. The shorter axe and hammer guards turn edge-on.
    X.set(0, high ? 1 : c.id === 0 ? 0.932 : 0.142, high ? 0.183 : c.id === 0 ? 0.365 : 1);
    Z.crossVectors(X, Y).normalize();
    X.crossVectors(Y, Z);
    orient.setFromRotationMatrix(m.makeBasis(X, Y, Z));
    hGrip.set(r.x, r.y - body.position.y, r.z);
    if (pole) hFist.copy(hGrip).addScaledVector(Y, -0.607);
    else if (pair) hFist.set(0.631, high ? 1.273 : 1.139, 0.397);
    for (let i = 0; i < (pole || pair ? 2 : 1); i++) {
      const a = arms[i],
        s = saved[i];
      desired.copy(i ? hFist : hGrip);
      if (pole) desired.lerp(s.wrist, 1 - b);
      guide.set(i ? 1.34 : -1.34, high ? -0.468 : -0.851, -0.789);
      Art.longarms.grasp(a, upper, desired, guide, s.palm, s.local);
      if (!pole) {
        a.upper.quaternion.slerp(s.shoulder, 1 - b);
        a.lower.quaternion.slerp(s.elbow, 1 - b);
        arc.copy(upper.quaternion).multiply(a.upper.quaternion).multiply(a.lower.quaternion).invert();
        swing.copy(i ? hand.setFromUnitVectors(up, fore.set(0.553, 0.319, 0.772).normalize()) : orient);
        fore.copy(up).applyQuaternion(s.hand);
        hold.copy(up).applyQuaternion(swing);
        fore.lerp(hold, b);
        fore.z += 1.673 * b * (1 - b);
        fore.normalize();
        swing.slerp(s.hand, 1 - b);
        hold.copy(up).applyQuaternion(swing);
        swing.premultiply(hand.setFromUnitVectors(hold, fore));
        a.weapon.quaternion.copy(arc).multiply(swing);
      }
    }
    if (pole) {
      tilted.subVectors(saved[0].palm, saved[1].palm).normalize();
      orient.slerp(saved[0].hand, 1 - b);
      fore.copy(up).applyQuaternion(orient);
      orient.premultiply(hand.setFromUnitVectors(fore, tilted));
      for (let i = 0; i < 2; i++) arms[i].weapon.quaternion.copy(saved[i].local).multiply(orient);
    }
  }
  const pivot = new T.Euler();
  // The knuckles clasp the handle 201 mm behind the metal boss. Solve the
  // hand first, then rotate the shield around that grip. A strike away
  // from the centre also twists the wrist before the shoulder settles.
  function brace(unit, body, upper, head, arms, crowded = 0) {
    const a = unit.buckler;
    const off = arms[1],
      main = arms[0];
    off.weapon.scale.setScalar(a.hp > 0 ? 1 : 0.0001);
    if (unit.fall) return;
    const w = smooth(a.lift),
      t = a.age;
    const kick = a.back * Math.exp(-13 * t) * sin(t * 41.8);
    if (a.hp <= 0) {
      const spring = smooth(t / 0.189) * (1 - smooth((t - 0.215) / 0.4));
      off.upper.rotation.x += 0.342 * spring;
      off.upper.rotation.z += 0.64 * spring;
      off.lower.rotation.x += 0.274 * spring;
      upper.rotation.x -= 0.124 * spring;
      head.rotation.x += 0.105 * spring;
      return;
    }
    if (!w) return;
    const k = w * kick;
    const yaw = a.twist * k;
    upper.rotation.y += 0.26 * w + 0.177 * yaw;
    upper.rotation.x += 0.062 * w - 0.108 * k;
    head.rotation.y -= 0.234 * w + 0.128 * yaw;
    head.rotation.x += 0.049 * w + 0.082 * k;
    // Keep the weapon to the free side when the shield crosses the chest.
    oldUpper.copy(main.upper.quaternion);
    oldLower.copy(main.lower.quaternion);
    oldHilt.copy(main.weapon.quaternion);
    const spread = a.zone === 0 ? -0.536 : a.zone === 1 ? -0.385 : -0.306;
    const rake = a.zone === 2 ? 0.736 : 0.483;
    desired.set(spread, 0.713 - 0.144 * k, rake).normalize();
    // Fold the free weapon behind the plane before the elbow and
    // the blade pass through a nearby opponent's guard.
    desired.lerp(guide.set(-0.241, 1, 0.059).normalize(), crowded).normalize();
    orient.setFromUnitVectors(up, desired);
    point.set(-0.619 - 0.068 * crowded, 1.196 - 0.06 * k, 0.527 - 0.424 * crowded);
    Art.longarms.grasp(main, upper, point, guide.set(-0.82, -0.54, -0.472), wrist, hand);
    main.weapon.quaternion.copy(hand).multiply(orient);
    main.upper.quaternion.slerp(oldUpper, 1 - w);
    main.lower.quaternion.slerp(oldLower, 1 - w);
    main.weapon.quaternion.slerp(oldHilt, 1 - w);
    oldUpper.copy(off.upper.quaternion);
    oldLower.copy(off.lower.quaternion);
    oldHilt.copy(off.weapon.quaternion);
    const centre = FrostBulwark.centre(unit);
    const inv = 1 / FrostBulwark.scale(unit);
    facing.copy(body.quaternion).invert();
    orient.setFromEuler(pivot.set(-0.062 - 0.146 * k, 0.355 * yaw, -0.072 - 0.216 * yaw, "YXZ"));
    // Place the actual crown of the shield, then solve backwards to
    // the knuckles. A twisting wrist should not translate the boss by
    // a second lever arm or lift the intercept off the simulated plane.
    point.set(centre.x * inv + 0.047 * yaw, centre.y * inv - 0.04 * k, centre.z * inv - 0.134 * k);
    point.sub(
      desired.set(0, 0, Art.craft.gripDepth + FrostBulwark.styles[a.zone].depth).applyQuaternion(orient),
    );
    point.sub(body.position).applyQuaternion(facing);
    orient.premultiply(facing);
    Art.longarms.grasp(off, upper, point, guide.set(0.862, -0.84, -0.51), wrist, hand);
    off.weapon.quaternion.copy(hand).multiply(orient);
    off.upper.quaternion.slerp(oldUpper, 1 - w);
    off.lower.quaternion.slerp(oldLower, 1 - w);
    off.weapon.quaternion.slerp(oldHilt, 1 - w);
  }
  // The same finite staff socket launches both a level shot and a
  // falling shot. Lift the heel of the staff outside the hip before
  // aiming the luminous head over the knuckles.
  function project(unit, body, upper, head, arms) {
    const w = unit.wind;
    const orb = w?.orb || (unit.swing > 0 ? unit.arcCast : null);
    if (!orb || unit.fall || unit.stun > 0) return;
    const t = w ? 1 - w.t / w.max : 1;
    const age = w ? 0 : 0.32 - unit.swing;
    const b = smooth(t / 0.692) * (1 - smooth((age - 0.044) / 0.253));
    if (b <= 0.0001) return;
    const raise = smooth((t - 0.151) / 0.71);
    const settle = smooth((t - 0.586) / 0.405);
    const rise = (1 - settle) * Math.sin(Math.PI * raise);
    const kick = Math.sin(age * 32.21) * Math.exp(-age * 14.632);
    const handoff = b * (0.58 + 0.42 * settle);
    // Open the channeling hand while the other fist points the staff.
    const carry = 0.212 + 0.114 * rise + 0.091 * kick;
    upper.rotation.y += b * (carry - upper.rotation.y);
    upper.rotation.x += b * ((orb.high ? -0.021 : 0.073) - 0.082 * kick - upper.rotation.x);
    head.rotation.y += b * (-0.92 * carry - head.rotation.y);
    head.rotation.x += b * ((orb.high ? -0.286 : -0.142) - 0.074 * rise - head.rotation.x);
    const off = arms[1];
    off.upper.rotation.x -= 0.528 * handoff;
    off.upper.rotation.z += 0.446 * handoff;
    off.lower.rotation.x -= 0.38 * handoff;
    const arm = arms[0];
    oldUpper.copy(arm.upper.quaternion);
    oldLower.copy(arm.lower.quaternion);
    oldHilt.copy(arm.weapon.quaternion);
    const lean = min(1, max(0, (orb.z0 - 0.937) / 0.493));
    const dx = orb.high ? 0.443 : 0.557 - 0.093 * lean;
    const dz = orb.high ? 0.501 : 0.483 + 0.251 * lean;
    desired
      .set(dx - 0.26 * rise, Math.sqrt(1 - dx * dx - dz * dz) + rise * 0.157, dz - rise * 0.155)
      .normalize();
    orient.setFromUnitVectors(up, desired);
    facing.copy(body.quaternion).invert();
    point.set(-0.368 * rise, orb.y - 0.038 * kick + 0.273 * rise, orb.z0 - 0.131 * kick - 0.244 * rise);
    point.addScaledVector(desired, -FrostMissiles.gem).sub(body.position).applyQuaternion(facing);
    orient.premultiply(facing);
    Art.longarms.grasp(arm, upper, point, guide.set(-0.871, -0.76, -0.389), wrist, hand);
    arm.weapon.quaternion.copy(hand).multiply(orient);
    arm.upper.quaternion.slerp(oldUpper, 1 - b);
    arm.lower.quaternion.slerp(oldLower, 1 - b);
    arm.weapon.quaternion.slerp(oldHilt, 1 - b);
  }
  return { intercept, approach, resolve, finish, receive, brace, project };
})();
