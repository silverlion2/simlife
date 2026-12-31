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
  function ribs(base, axis, low, high, top = 2.087) {
    const flat = base.x * axis.x + base.z * axis.z;
    let t = min(high, max(low, -flat / (axis.x * axis.x + axis.z * axis.z + 1e-8)));
    const y = base.y + axis.y * t;
    if (y < 0.724 || y > top) t = min(high, max(low, -flat - (base.y - (y < 0.724 ? 0.724 : top)) * axis.y));
    return (
      (base.x + axis.x * t) ** 2 +
      (base.z + axis.z * t) ** 2 +
      (min(0, base.y + axis.y * t - 0.724) + max(0, base.y + axis.y * t - top)) ** 2
    );
  }
  function giant(options, tip, shoulder, upper, zone, prior, instrument, turning) {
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
      trial.subVectors(tip, turning ? desired.copy(o.reach).applyQuaternion(turning) : o.reach);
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
      shaft.copy(o.axis);
      crossbar.copy(o.cross);
      if (turning) {
        shaft.applyQuaternion(turning);
        crossbar.applyQuaternion(turning);
      }
      const toe = trial.y + min(handle * shaft.y, shaftTop * shaft.y);
      const bottom = trial.y + h * shaft.y - radius * Math.abs(crossbar.y) - thickness;
      cost += max(0, 0.108 - toe, 0.031 - bottom) ** 2 * 5800;
      if (cost >= score) continue;
      const base = centre.subVectors(trial, root).applyQuaternion(chest);
      shaft.applyQuaternion(chest);
      const bridge = ribs(base, shaft, handle, shaftTop);
      cost += max(0, stem * stem - bridge) ** 2 * 2080;
      if (cost >= score) continue;
      crossbar.applyQuaternion(chest);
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
    if (best && turning) return { ...best, orientation: turning.multiply(best.orientation) };
    return best;
  }
  // The blade is expressed along +Z of its swing. Turn the supporting
  // point to oppose the local face, including a glancing axe hit. Do
  // this after sampling the rolls so every option remains reusable.
  function deflection(lock, scale) {
    const d = trial.copy(lock.normal).negate().applyAxisAngle(up, -lock.angle);
    return q()
      .setFromUnitVectors(rollAxis, d)
      .slerp(identity, 1 - scale);
  }
  // The axe is reversed in the second and third districts. Check the
  // broad cheek and both swept horns, first against the leaning chest
  // and then against the upright hips. The cutting edge can catch
  // a pauldron even when the shaft is clear of the chest.
  function bit(base, axis, cross, zone, top) {
    const axe = zone === 0;
    base.addScaledVector(axis, Art.belfry.eye[zone]);
    let width = ribs(base, cross, axe ? -0.38 : -0.231, axe ? 0.231 : 0.38, top);
    base.addScaledVector(axis, -0.276);
    width = min(width, ribs(base, cross, axe ? -0.351 : 0.224, axe ? -0.224 : 0.351, top));
    base.addScaledVector(axis, 0.534);
    return min(width, ribs(base, cross, axe ? -0.348 : 0, axe ? 0 : 0.348, top));
  }
  function choose(options, tip, shoulder, turning, zone, bell, prior, thrust) {
    const axe = zone === 0;
    if (turning) chest.copy(landingRig.quaternion).invert().multiply(facing);
    let score = Infinity,
      best = null;
    for (const o of options) {
      trial.subVectors(tip, turning ? desired.copy(o.reach).applyQuaternion(turning) : o.reach);
      const length = trial.distanceTo(shoulder);
      const error = max(0, length - (turning ? 0.823 : 0.825), 0.204 - length);
      // Prefer a loaded forearm rather than a locked elbow. Keep
      // the crossguard clear of the cheek and swing across the body.
      let cost =
        error * error * (turning ? 8300 : 392) +
        (length - 0.686) ** 2 * 0.71 +
        (trial.y - 1.67) ** 2 * 0.43 +
        (trial.x + 0.793) ** 2 * 0.527 +
        (trial.z - 0.334) ** 2 * 0.971 +
        max(0, 0.118 - trial.z) ** 2 * 4 +
        max(0, trial.x + 0.413) ** 2 * 2.31 +
        (o.tilt + 0.208) ** 2 * 0.236 +
        (turning ? o.roll ** 2 * 0.159 : 0);
      // Adjacent facets can present almost identical edges on an open
      // swing. Prefer to keep the same grip when reach allows it.
      // A thrust needs a forward edge from the start. Following a
      // quillon until the elbow locks makes it jump to the point.
      if (thrust) cost += 1.4 * max(0, 1.087 - o.edge.y) ** 2;
      if (prior) cost += (thrust ? 0.64 : 1.46) * o.reach.distanceToSquared(prior.reach);
      if (cost >= score) continue;
      if (turning) {
        const base = centre.copy(trial).applyQuaternion(chest);
        shaft.copy(o.axis).applyQuaternion(turning).applyQuaternion(chest);
        crossbar.copy(o.cross).applyQuaternion(turning).applyQuaternion(chest);
        // Keep the grip on the wielding side of the cuirass. A wrist
        // that reaches across the spine can fit the final edge yet
        // have no clear route there from the carried position.
        cost +=
          max(0, base.x + 0.352) ** 2 * 386 +
          max(0, -0.592 - shaft.y) ** 2 * 201 +
          (axe ? 0 : max(0, 0.823 - o.edge.y) ** 2 * 4.48);
        const stem = ribs(base, shaft, -0.471, axe ? 1.14 : 1.291);
        cost += max(0, 0.467 ** 2 - stem) ** 2 * 2890;
        if (cost >= score) continue;
        let width = Infinity;
        if (bell) {
          width = bit(base, shaft, crossbar, zone);
          shaft.copy(o.axis).applyQuaternion(turning);
          crossbar.copy(o.cross).applyQuaternion(turning);
          const leg = min(
            ribs(trial, shaft, -0.427, 1.219, 1.314),
            bit(centre.copy(trial), shaft, crossbar, zone, 1.314),
          );
          cost += max(0, 0.423 ** 2 - leg) ** 2 * 4144;
          // A low stop leaves the blade beside the leading knee. A full
          // quarter roll here catches the rim of its cuisse.
          cost += max(0, o.roll - 1.17) ** 2 * smooth((1.31 - tip.y) / 0.233) * 127;
        } else if (axe) {
          base.addScaledVector(shaft, 0.813);
          width = ribs(base, crossbar, -0.531, 0.212);
          base.addScaledVector(shaft, -0.383);
          width = min(width, ribs(base, crossbar, -0.428, -0.321));
          base.addScaledVector(shaft, 0.688);
          width = min(width, ribs(base, crossbar, -0.426, 0.184));
        } else {
          base.addScaledVector(shaft, 0.415);
          width = ribs(base, crossbar, -0.328, 0.328);
          base.addScaledVector(shaft, -0.168);
          width = min(width, ribs(base, crossbar, -0.238, 0.238));
        }
        cost += max(0, 0.446 ** 2 - width) ** 2 * 2574;
      }
      if (cost < score) {
        score = cost;
        best = o;
      }
    }
    return turning && best ? { ...best, orientation: turning.multiply(best.orientation) } : best;
  }
  // Presentation only, stored with the current rig. No target references
  // in the world, damage log or save. Invalidated at the next wind-up.
  function incomingPlane(view, stop) {
    if (stop?.stroke == null) return null;
    const board = view.hero.userData.buckler;
    const normal = v().set(stop.nx, stop.ny, stop.nz);
    if (!(normal.lengthSq() > 0.000003) || normal.z < -0.001) normal.set(0, 0, 1);

    // The closest point can land exactly on a raised seam. Keep the
    // broad axe blade outside of adjacent facets as well as that seam.
    if (stop.stroke === 0 || (stop.stroke === 2 && stop.skin === 2)) {
      const radius = Math.hypot(stop.x, stop.y);
      const slope = Math.min(
        0.885,
        Math.max(0.312, (FrostShieldRush.face(stop.skin).cap - stop.z) / Math.max(0.059, radius)),
      );
      const radial = v().set(stop.x, stop.y, 0).setLength(slope);
      radial.z = 1;
      normal.normalize();
      if (normal.dot(radial.normalize()) < 0.902) normal.copy(radial);
    }
    return normal.normalize().transformDirection(board.matrixWorld);
  }
  // Use the broad normal of the receiving armour for the wrist. The
  // facet normal still governs the mark and sparks. Adjacent links in
  // a mail shirt must not send a rigid weapon into opposite rolls.
  function woundPlane(angle, stroke, normal) {
    const graze = stroke === 0 ? 0.274 : 0.038;
    const a = angle + graze * Math.atan2(sin(normal - angle), cos(normal - angle));
    return v()
      .set(-sin(a), stroke === 1 ? 0.776 : 0.117, -cos(a))
      .normalize();
  }
  function intercept(view, x, z, hit, incoming, caught, stop, wound) {
    for (const [e, actor] of view.units) {
      if (e.x !== x || e.z !== z || !(e.swing > 0) || !actor.userData.canBind) continue;
      // A short parry can be a weapon catch with no shield plane.
      // Retain the approaching edge and broad wrist angle in that case.
      const action = e.knell && actor.userData.bind;
      const stroke = action && !stop && !wound ? action.style : undefined;
      actor.userData.bind = {
        hit: hit.clone(),
        angle: incoming,
        normal: wound
          ? woundPlane(incoming, wound.id, wound.normal)
          : stroke != null
            ? woundPlane(incoming, stroke, incoming)
            : incomingPlane(view, stop),
        stroke: wound?.id ?? stop?.stroke ?? stroke,
        wound: !!wound,
        caught,
        solution: null,
      };
      if (action) actor.userData.bind.wind = action.wind;
      break;
    }
  }
  const drawBack = 0.131;
  const lead = (wind) => (wind.lord ? 0.441 : 0.259);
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
    const prior = actor.userData.bind;
    const lock = (actor.userData.bind = { hit, angle: b.a, wind, style: wind.id, caught: false });
    const g = view.game,
      h = g.h;
    if (!view.hero) return;
    const forecast = FrostThreat.forecast(g, e, wind);
    if (!forecast || forecast.eta > (wind.lord ? 0.431 : 0.248)) return;
    const { edge, eta, normal } = forecast;
    // Shorten the last inches of the stroke towards the receiving
    // surface. Never alter the arc for an out-of-range defender.
    const block =
      (g.art.guard > eta || g.art.brace?.raised) && FrostFencing.incomingGuard(g, e, forecast.board);
    const surface = view.hero.userData.hitSurface;
    let contact = null;
    if (block && surface) {
      const spot = surface.spot;
      contact = FrostFX.surface.intercept(view.hero, { block, angle: h.angle })?.world;
      surface.spot = spot;
      lock.normal = incomingPlane(view, block.stop);
      if (e.knell && contact && !block.stop) {
        const a = Math.atan2(h.x - e.x, h.z - e.z);
        lock.normal = woundPlane(a, wind.id, a);
      }
      if (contact && lock.normal) {
        lock.angle = Math.atan2(h.x - e.x, h.z - e.z);
        lock.eta = eta;
        lock.stroke = wind.id;
        hit.copy(contact);
        return;
      }
    }
    // The shield can be raised part-way through a giant's sweep. Bring
    // the new stop forward from the torso as the forearm extends.
    const raised =
      wind.lord && block && contact
        ? smooth(max((FrostFencing.brace - g.art.guard) / 0.079, 1 - eta / 0.057))
        : 1;
    const landing = FrostThreat.landing(g, wind, edge, normal);
    if (!contact || raised < 1) {
      const plate = contact;
      contact = v().copy(landing);
      if (plate) contact.lerp(plate, raised);
    }
    if (!block && surface) {
      const spot = FrostFX.surface.worn(view.hero, {
        ...landing,
        normal,
        vertical: wind.id === 1 ? -1.588 : wind.id === 0 ? -0.347 : 0.143,
        mass: 1,
      });
      if (spot) {
        lock.angle = Math.atan2(h.x - e.x, h.z - e.z);
        lock.eta = eta;
        lock.stroke = wind.id;
        lock.normal = woundPlane(lock.angle, wind.id, normal);
        lock.wound = true;
        hit.copy(spot.world);
        return;
      }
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
      // When a parry begins late the receiving surface moves from the
      // breastplate to the weapon. Redirect from the last fitted point,
      // not from the free swing behind it. Existing parries that had no
      // wound forecast continue along the unmodified arc.
      if (block && prior?.wind === wind) {
        const pivot = prior.pivot || (prior.wound && prior.eta > eta ? prior : null);
        if (pivot) {
          lock.pivot = pivot;
          hit.lerp(pivot.hit, smooth(eta / pivot.eta));
        }
      }
      return;
    }
    // A weapon parry can redirect an incoming blow before the
    // receiving hand has a definite supporting plane.
    if (block) lock.eta = eta;
    hit.x += blend * (contact.x - e.x - edge.x * edge.l);
    hit.y += blend * (contact.y - edge.y);
    hit.z += blend * (contact.z - e.z - edge.z * edge.l);
    const shift = Math.atan2(h.x - e.x, h.z - e.z) - edge.a;
    lock.angle += blend * Math.atan2(sin(shift), cos(shift));
    if (block && prior?.wind === wind) {
      const pivot = prior.pivot || (prior.wound && prior.eta > eta ? prior : null);
      if (pivot) {
        lock.pivot = pivot;
        const follow = smooth(eta / pivot.eta);
        hit.lerp(pivot.hit, follow);
        const turn = pivot.angle - lock.angle;
        lock.angle += follow * Math.atan2(sin(turn), cos(turn));
      }
    }
  }
  function approach(view, e, actor) {
    const wind = e.wind;
    if (!wind?.move || wind.ranged || e.stun > 0) return;
    const extra = lead(wind);
    if (wind.t < wind.span + extra) pursue(view, actor, e, wind);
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
    fold.copy(arm.lower.position).applyQuaternion(carried);
    carrying
      .copy(arm.upper.position)
      .applyQuaternion(upper.quaternion)
      .add(upper.position)
      .add(fold);
    carried.multiply(arm.lower.quaternion);
    rest.copy(arm.weapon.position).applyQuaternion(carried);
    carrying.add(rest);
    carried.multiply(arm.weapon.quaternion);
  }
  // Project the full tool, including the short counterweight, while
  // the hand turns the blade around the chest on either side of a stop.
  const brims = [];
  for (let j = -6; j <= 6; j++) {
    const yaw = (j * Math.PI) / 12;
    for (let k = -3; k <= 4; k++) {
      const pitch = (k * Math.PI) / 10;
      brims.push(v().set(-cos(yaw) * cos(pitch), sin(pitch), sin(yaw) * cos(pitch)));
    }
  }
  function silhouette(data) {
    const cloud = [];
    const parts = data.hitSurface.parts.filter((a) => a.joint === data.hilt);
    for (let i = -3; i <= 3; i++)
      for (let j = 0; j < (Math.abs(i) === 3 ? 1 : 16); j++) {
        const yaw = (j * Math.PI) / 8,
          tilt = (i * Math.PI) / 6;
        const x = cos(yaw) * cos(tilt),
          y = sin(tilt),
          z = sin(yaw) * cos(tilt);
        let far = -Infinity;
        for (const { p } of parts)
          for (let k = 0; k < p.length; k += 3) {
            const d = x * p[k] + y * p[k + 1] + z * p[k + 2];
            if (d > far) {
              far = d;
              trial.fromArray(p, k);
            }
          }
        if (!cloud.some((a) => a.distanceToSquared(trial) < 0.00081)) cloud.push(trial.clone());
      }
    return cloud;
  }
  const piece = q(),
    shade = [],
    correction = v(),
    gapVector = v(),
    elbowBase = v(),
    candidate = v(),
    carryTarget = v(),
    hip = v();
  // Each candidate is a tangent plane of the chest capsule. Project the
  // wrist along its normal, then clamp the in-plane part of the arm to
  // the circle left by the two bone lengths. The back of a lord's broad
  // axe needs extra room to roll past the side of the helmet.
  function outside(data, arm, upper, lock, age, large, bell) {
    const points = (data.toolProfile ??= silhouette(data));
    chest.copy(upper.quaternion).invert();
    piece.copy(chest).multiply(orient);
    for (let i = 0; i < points.length; i++) (shade[i] ??= v()).copy(points[i]).applyQuaternion(piece);
    centre.subVectors(point, upper.position).applyQuaternion(chest);
    elbowBase.copy(arm.upper.position);
    gapVector.subVectors(centre, elbowBase).clampLength(0.158, 0.84);
    centre.copy(elbowBase).add(gapVector);
    if (bell) hip.set(0, 0.986, 0).sub(upper.position).applyQuaternion(chest);
    let best = Infinity;
    for (const a of brims) {
      if (bell && (a.z < -0.001 || a.y > 0.617 || a.y < -0.617)) continue;
      const broad = (large && lock.stroke === 0 ? 0.419 : 0.381) + Math.max(0.781 * a.y, 2.08 * a.y);
      const need = (bell ? max(broad, 0.404 + hip.dot(a)) : broad) - centre.dot(a);
      let lower = -Infinity;
      for (let i = 0; i < points.length; i++) lower = max(lower, need - shade[i].dot(a));
      if (lower <= 0) return;
      if (lower * lower >= best) continue;
      candidate.copy(centre).addScaledVector(a, lower);
      gapVector.subVectors(candidate, elbowBase);
      const radius = gapVector.dot(a);
      if (radius > 0.84) continue;
      const free = Math.sqrt(0.84 ** 2 - radius ** 2);
      if (gapVector.lengthSq() > 0.84 ** 2) {
        gapVector.addScaledVector(a, -radius).setLength(free);
        candidate.copy(elbowBase).add(gapVector).addScaledVector(a, radius);
      }
      correction.subVectors(candidate, centre);
      const cost = correction.lengthSq() + 2.51 * max(0, correction.z) ** 2 + (a.z < -0.4 ? 2.51 : 0);
      if (cost < best) {
        best = cost;
        carryTarget.copy(candidate);
      }
    }
    if (best < Infinity) {
      const x =
        lock.eta != null
          ? bell
            ? smooth(lock.eta / 0.022)
            : smooth((lock.eta - 0.013) / 0.03)
          : bell && age < 0
            ? 1
            : smooth((age - 0.001) / 0.021);
      point.lerp(carryTarget.applyQuaternion(upper.quaternion).add(upper.position), x);
    }
  }
  // A guard lets go at the last live pose. The mainland lords keep
  // both weapons and can lose their preparation halfway through a cut.
  // Sample after placing the feet, elbows and steel. A repeated draw at
  // the same time must not advance the sample.
  function handover(body, upper, head, arms, lord = false) {
    const joints = [body, upper, head, ...arms.flatMap((a) => [a.upper, a.lower, a.weapon])];
    const frame = () => ({ pose: joints.map(q), hip: v(), chest: v() });
    let last, prior, owner, stopped;
    let at = -1, dt = 0, winding = false, cancel = -1;
    function rotate(target, sample, i, weight, carry) {
      const a = sample.pose[i];
      if (!carry) return target.slerp(a, weight);
      const turn = min(carry, 0.131 / max(0.001, a.angleTo(prior.pose[i])));
      target.slerp(piece.copy(a).slerp(prior.pose[i], -turn), weight);
    }
    function blend(sample, trunk, hands, carry = 0) {
      // Only a dead unit has yielded its stance. Keep the foot solver
      // authoritative while a living attacker reels from a hit.
      if (sample === last) {
        body.position.lerp(sample.hip, trunk);
        rotate(body.quaternion, sample, 0, trunk, carry);
      }
      upper.position.lerp(sample.chest, trunk);
      rotate(upper.quaternion, sample, 1, trunk, carry);
      rotate(head.quaternion, sample, 2, trunk, carry);
      for (let i = 3; i < joints.length; i += 3) {
        const shoulder = joints[i].quaternion, elbow = joints[i + 1].quaternion, hilt = joints[i + 2].quaternion;
        // Take a single arc relative to the chest. Adding the shoulder,
        // elbow and wrist arcs can flip a long haft over the head.
        if (lord) oldHilt.copy(shoulder).multiply(elbow).multiply(hilt);
        rotate(shoulder, sample, i, hands, carry);
        rotate(elbow, sample, i + 1, hands, carry);
        rotate(lord ? oldHilt : hilt, sample, i + 2, hands, carry);
        if (lord) hilt.copy(shoulder).multiply(elbow).invert().multiply(oldHilt);
      }
    }
    return (u, t, active) => {
      // If a parry kills the attacker, show its measured stop before
      // yielding to the fall. The killing blow may precede the first
      // falling pose by a full display frame.
      const dying = u.hp <= 0 && (u.fall != null || (lord && !(active && u.swing > 0)));
      if (!dying) {
        if (!lord && !active && !u.wind && !(u.swing > 0 || u.buckler?.lift > 0)) {
          owner = null;
          return;
        }
        if (!last) {
          last = frame();
          prior = frame();
        }
        const fresh = owner !== u || t < at || t - at > 0.1;
        let caught = false;
        if (lord) {
          if (fresh || u.wind || active || u.swing > 0) cancel = -1;
          else if (winding) {
            // An interrupted preparation has no follow-through. Keep
            // the chest and hands continuous as the hit takes over.
            stopped ??= frame();
            for (let i = 1; i < joints.length; i++) stopped.pose[i].copy(last.pose[i]);
            stopped.chest.copy(last.chest);
            cancel = t;
          }
          winding = !!u.wind?.lord;
          if (cancel >= 0 && t - cancel < 0.205) {
            const age = t - cancel;
            blend(stopped, 1 - smooth(age / 0.143), 1 - smooth(age / 0.205));
            caught = true;
          }
        }
        if (fresh) {
          dt = 0;
          owner = u;
        } else if (t > at) {
          dt = t - at;
          const swap = prior;
          prior = last;
          last = swap;
        }
        at = t;
        for (let i = 0; i < joints.length; i++) last.pose[i].copy(joints[i].quaternion);
        if (lord) {
          for (let i = 3; i < joints.length; i += 3)
            last.pose[i + 2].premultiply(last.pose[i + 1]).premultiply(last.pose[i]);
        }
        last.hip.copy(body.position);
        last.chest.copy(upper.position);
        return caught;
      }
      const fall = u.fall || 0;
      // A deployed mechanism already owns the release of its rig.
      if (!owner || fall >= 0.206 || (lord && FrostRegalia.read(owner))) return;
      // Use the fall clock, not the time since the last draw. A pause,
      // a skipped render or a held inspection cannot change the arc.
      const carry = dt > 0 ? min(0.57, (fall * 0.921) / dt) * (1 - smooth(fall / 0.072)) : 0;
      const trunk = 1 - smooth(fall / 0.164),
        hands = 1 - smooth(fall / 0.206);
      blend(last, trunk, hands, carry);
      return true;
    };
  }
  const hingeAxis = v(), bend = v(), swivel = v();
  // Carry the elbow's plane along the changing shoulder-to-wrist line.
  // A folded grip can cross the pole while the point barely moves.
  // Bound only the swivel, leaving the wrist and blade fully constrained.
  function bendPlane(hold, dt, arm, upper, w) {
    shoulder.copy(arm.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    hingeAxis.subVectors(point, shoulder).normalize();
    const axis = hold.axis, elbow = hold.elbow;
    if (axis && dt >= 0 && dt < 0.097 && w > 0) {
      bend.copy(elbow).applyQuaternion(hinge.setFromUnitVectors(axis, hingeAxis));
      guide.projectOnPlane(hingeAxis).normalize();
      const turn = Math.atan2(swivel.crossVectors(bend, guide).dot(hingeAxis), bend.dot(guide));
      const limit = dt ? max(15 * dt, Math.abs(turn) * (1 - smooth(w / 0.42))) : 0;
      guide.copy(bend).applyAxisAngle(hingeAxis, min(limit, max(-limit, turn)));
    }
    (hold.axis ??= v()).copy(hingeAxis);
    (hold.elbow ??= v()).copy(guide).projectOnPlane(hingeAxis).normalize();
  }
  // Near a vertical upper arm the shortest rotation from "down" can
  // jump by half a turn. Carry the old roll about the new bone axis.
  // This does not move either endpoint or turn the equipped weapon.
  const forePose = q(), parallel = q();
  function untwist(rotation, previous, dt, w, release) {
    if (dt >= 0 && dt < 0.097 && w > 0) {
      X.copy(up).applyQuaternion(previous);
      Y.copy(up).applyQuaternion(rotation);
      parallel.setFromUnitVectors(X, Y).multiply(previous);
      const angle = parallel.angleTo(rotation);
      const limit = dt ? max(17 * dt, angle * release) : 0;
      if (angle > limit) rotation.slerp(parallel, 1 - limit / angle);
    }
    previous.copy(rotation);
  }
  function settle(data, arm, upper, t, lock, age, w, large, bell, yaw, anvil) {
    const old = data.carry;
    const hold = old ?? (data.carry = { pos: v(), rotation: q(), time: -1, plane: null });
    const dt = t - hold.time;
    // Blend in the direction of the original stroke, then return to
    // the current heading. Never chase a target with a spent blade.
    if (yaw) {
      const pivot = hinge.setFromAxisAngle(up, -yaw);
      point.applyQuaternion(pivot);
      orient.premultiply(pivot);
    }
    point.lerp(carrying, 1 - w);
    // Clear the collar when a giant draws the point back to thrust.
    // A straight interpolation can take the hand through the shoulder.
    if (large && !bell && age < 0 && lock.style === 2 && !lock.normal) {
      point.z += 1.79 * w * (1 - w);
      point.x -= 0.46 * w * (1 - w);
    }
    // A short sword returns above the outside elbow. Steer its axis
    // separately from the twist so the guard travels in front of the
    // helmet at the midpoint of the turn.
    const chop = bell && (lock.style ?? lock.stroke) === 1;
    const tuck = (lock.normal && lock.stroke === 2 && !large) || (bell && lock.style === 2) || chop;
    if (tuck) {
      crossbar.copy(up).applyQuaternion(orient).multiplyScalar(w);
      crossbar.addScaledVector(shaft.copy(up).applyQuaternion(carried), 1 - w);
      crossbar.z += (chop ? 1.532 : age > 0 ? 0.566 : 1.689) * w * (1 - w);
      if (age > 0) {
        crossbar.y += 1.273 * w * (1 - w);
        crossbar.x -= 0.674 * w * (1 - w);
      }
      crossbar.normalize();
    }
    // Capture a single return arc at impact. Choosing a shortest arc
    // again during a recoil can reverse the maul as it passes 180°.
    if (age === 0) lock.landing = orient.clone();
    if (age > 0 && lock.caught && !lock.normal && !large && w < 1 && hold.weight >= w && hold.weight > 0) {
      // The recoiling hand can pass the half-turn seam relative to
      // today's rest pose. Consume the remaining arc from the last grip.
      orient.copy(hold.rotation).slerp(carried, 1 - w / hold.weight);
    } else if (age > 0 && lock.landing) {
      const twist = hinge.copy(orient).multiply(facing.copy(lock.landing).invert());
      twist.slerp(identity, 1 - w);
      orient
        .copy(lock.landing)
        .slerp(carried, 1 - w)
        .premultiply(twist);
    } else orient.slerp(carried, 1 - w);
    if (tuck) orient.premultiply(hinge.setFromUnitVectors(shaft.copy(up).applyQuaternion(orient), crossbar));
    if (yaw) {
      const pivot = hinge.setFromAxisAngle(up, yaw * w);
      point.applyQuaternion(pivot);
      orient.premultiply(pivot);
    }
    guide
      .set(-1, -0.643, -0.128)
      .normalize()
      .lerp(fold, 1 - w);
    if (age !== 0 && old && dt >= 0 && dt < 0.097 && (bell || w > 0.032 || (lock.normal && age > 0))) {
      let end = 0;
      if (lock.eta != null) end = dt / (max(0.0001, dt) + lock.eta);
      else if (anvil && age < 0) {
        end = dt / (max(0.0001, dt) - age);
        // The predicted hand angle can change as an edge switches
        // support facets. Ease over them until the last tick, when
        // the measured point still owns the entire pose.
        const lag = min(Math.exp(-dt * 31), 1 - end);
        point.lerp(hold.pos, lag);
        orient.slerp(hold.rotation, lag);
      } else if (age >= 0) {
        end = lock.normal || bell || lock.caught ? dt / (max(0.001, 0.297 - age) + dt) : 1 - w;
      } else if (!large && !bell) {
        // Get to the first sample of the authored free swing on time.
        // Once active, follow every point of the real edge exactly.
        const left = lock.wind.t - lock.wind.span;
        end = left <= 0 ? 1 : dt / (dt + left);
      }
      // A paused free swing must not consume another fraction of the
      // return arc each time the renderer samples it.
      if (!dt && age >= 0) end = 0;
      const angle = hold.rotation.angleTo(orient);
      const allowance = max(18.89 * dt, angle * end);
      if (angle > allowance) orient.slerp(hold.rotation, 1 - allowance / angle);
      // Roll the axe's counterweight around the breastplate, even when
      // the blade met only air. Start after the committed cut has ended.
      if (lock.normal || bell || (!large && lock.miss && lock.style === 0 && age > 0 && w < 1))
        outside(data, arm, upper, lock, age, large, bell);
      const stride = point.distanceTo(hold.pos);
      const reach = max((age > 0 ? 15.1 : 13.51) * dt, stride * end);
      if (stride > reach) point.lerp(hold.pos, 1 - reach / stride);
    }
    if (!bell) bendPlane(hold, dt, arm, upper, w);
    Art.longarms.grasp(arm, upper, point, guide, wrist, hand);
    if (!bell) {
      forePose.copy(arm.upper.quaternion).multiply(arm.lower.quaternion);
      // Consume the accumulated roll throughout the withdrawal. Waiting
      // for the last few degrees of elbow flexion whips the bracer back.
      const release = age > 0
        ? min(1, (1.4 * dt) / max(0.001, 0.297 - age))
        : 1 - smooth(w / 0.37);
      untwist(arm.upper.quaternion, hold.upper ??= q(), dt, w, release);
      untwist(forePose, hold.forePose ??= q(), dt, w, release);
      arm.lower.quaternion.copy(arm.upper.quaternion).invert().multiply(forePose);
      hand.copy(upper.quaternion).multiply(forePose).invert();
    }
    arm.weapon.quaternion.copy(hand).multiply(orient);
    hold.weight = w;
    hold.time = t;
    hold.pos.copy(wrist);
    hold.rotation.copy(orient);
    hold.plane = lock.solution;
  }
  // Aim using the torso at contact. A shoulder still rising from
  // the wind-up can otherwise select the opposite face of a blade.
  const landingRig = { position: v(), quaternion: q() },
    landTilt = new T.Euler();
  function plant(upper, p, incident, w, block) {
    const lean = smooth((point.z - 0.74) / 1.32);
    const close = p.boss ? smooth((1.261 - point.z) / 0.952) : smooth((1.19 - point.z) / 0.774);
    const narrow = block && !p.boss;
    const brace = p.boss ? (p.zone === 1 ? 0.527 : 0.438) : narrow ? 0.286 : 0.153;
    landTilt.set(
      -0.086 + 0.269 * lean - brace * close,
      -0.196 + 0.343 * lean,
      0.041 + (narrow ? -0.036 : p.boss && p.zone === 1 ? 0.096 : 0.083) * close,
    );
    const r = upper.rotation;
    r.set(r.x + (landTilt.x - r.x) * w, r.y + (landTilt.y - r.y) * w, r.z + (landTilt.z - r.z) * w);
    const turnBody = Math.atan2(sin(incident), cos(incident));
    upper.quaternion.premultiply(orient.setFromAxisAngle(up, w * turnBody));
  }
  // Preserve the fitted facet while successive forecasts meet the same
  // part of the shield. At a warden's final stop a moving parry can
  // displace the target by the width of a forearm. Keep the chosen
  // wrist angle in that case and refit the elbow to the real point.
  function sameGrip(at, lock, t, preparing, bell) {
    return (
      at &&
      t >= at.t &&
      t - at.t < 0.096 &&
      at.point.distanceToSquared(point) < (bell && !preparing && !lock.wound ? 0.235 : 0.038) ** 2 &&
      at.normal.dot(lock.normal) > 0.997 &&
      Math.cos(lock.angle - at.angle) > 0.998 &&
      !!at.wound === !!lock.wound &&
      at.stroke === lock.stroke &&
      (!preparing || lock.wind === at.wind)
    );
  }
  // When the blade commits, draw the idle board alongside the ribs.
  // The forearm turns the shield out. Arc the elbow around the hip
  // as the hand rises and falls. Counter-rotating at the wrist
  // alone would pull the inside of the rim right through the elbow.
  function foldBoard(arm, w) {
    const arc = w * (1 - w);
    const a = arm.upper.rotation,
      b = arm.lower.rotation,
      c = arm.weapon.rotation;
    a.set(a.x + (0.842 - a.x) * w, a.y + (0.43 - a.y) * w, a.z + (0.616 - a.z) * w + 0.44 * arc);
    b.set(b.x + (-0.42 - b.x) * w, b.y + (0.61 - b.y) * w, b.z + (-0.43 - b.z) * w);
    c.set(c.x + (0.06 - c.x) * w, c.y + (0.362 - c.y) * w, c.z + (-0.072 - c.z) * w);
  }
  // Against a close shield the long edge must pass the forward knee.
  // Rock back into the stance, lowering the hips only as much as the
  // planted legs require. Keep the contact in the same world position.
  function braceHips(data, body, unit, lock, age, preparing) {
    const space = Math.hypot(lock.wind?.x, lock.wind?.z) || 2;
    const gain = preparing
      ? smooth((unit.wind.span + 0.258 - unit.wind.t) / 0.185)
      : 1 - smooth((age - 0.021) / 0.25);
    const brace = min(0.302, max(0, (1.668 - space) * 0.621)) * gain;
    body.position.z -= brace;
    point.z += brace;
    const sit = brace ? Art.knell.plant(data, body) : 0;
    point.y += sit;

    return sit;
  }
  // Expire the bind before facing and the base pose read it. Clearing
  // it halfway through posing makes a repeated draw take another path.
  function expire(data, unit, t, p) {
    const lock = data.bind;
    if (!lock) return;
    const preparing = unit.wind && unit.wind === lock.wind;
    const elapsed = t - lock.first;
    const span = p.boss || p.knell ? 0.304 : 0.32;
    if (unit.fall || (!preparing && (unit.wind || !(unit.swing > 0) || elapsed >= span))) {
      data.bind = null;
      data.carry = null;
      data.stand = null;
    }
  }
  function resolve(actor, unit, t, body, upper, arms, p, spentCut = false) {
    const data = actor.userData,
      lock = data.bind;
    if (!lock) return;
    // Render the exact stop once, including frames on which the game
    // integrated several substeps before a single WebGL draw.
    const preparing = unit.wind && unit.wind === lock.wind;
    const age = preparing ? -unit.wind.t : max(0, t - (lock.first ??= t));
    // A sentry still has a few milliseconds left on the swing clock.
    // Keep the base attack suppressed until the grip has settled.
    if (age >= 0.304) return;
    const b = lock.caught,
      arm = arms[0],
      other = arms[1];
    const arcWeight = preparing
      ? smooth(1 - max(0, unit.wind.t - lock.wind.span) / (p.boss ? 0.312 : drawBack))
      : p.knell
        ? lock.miss
          ? 1 - smooth((age - 0.011) / 0.286)
          : 1 - smooth((age - 0.06) / 0.237)
        : 1 - smooth((age - (p.boss ? 0.049 : 0.097)) / (p.boss ? 0.25 : 0.2));
    const w =
      preparing && (lock.normal || (!p.boss && lock.eta != null))
        ? max(arcWeight, 1 - smooth((lock.eta - (p.boss ? 0.13 : 0.071)) / (p.boss ? 0.261 : 0.169)))
        : arcWeight;
    // Keep a missed weapon on one arc through the follow-through.
    // Rotating the three joints back independently reverses the broad bit
    // or point as the grip rolls through a half turn.
    // The forge order can strike the planks well short of the hero.
    // Guide the grip until release, then use the ordinary return.
    const anvil =
      preparing &&
      !lock.normal &&
      !p.boss &&
      p.zone === 1 &&
      lock.style === 1 &&
      lock.wind &&
      FrostWarband.role(unit)?.edge === lock.wind;
    const free = !p.boss && !p.knell && !lock.crossed && (preparing || lock.miss || lock.caught);
    const whole = p.boss || lock.normal || spentCut || p.knell || anvil || free;
    if (whole) gather(arm, upper);
    // Clear the defender's space as the weapon arm comes forward.
    const follow = p.knell && lock.miss && age >= 0 ? lock.wind.angle - actor.rotation.y : 0;
    const incident = lock.angle - (p.knell || lock.miss ? actor.rotation.y : unit.angle);
    facing.setFromAxisAngle(up, incident);
    point.copy(lock.hit);
    actor.worldToLocal(point);
    point.sub(body.position);
    const sit = p.knell ? braceHips(data, body, unit, lock, age, preparing) : 0;
    swing.copy(facing).invert();
    point.applyQuaternion(swing);
    if (p.knell && preparing && !lock.normal && lock.style === 2) {
      const tuck = max(0, 0.943 - point.z);
      point.x -= 0.515 * tuck;
      point.z += 0.875 * tuck;
    }
    plant(upper, p, incident, w, !!lock.normal);
    const guard = unit.buckler;
    if (data.guardPlate && !p.night && !p.vault && (!guard || (guard.hp > 0 && !guard.lift))) {
      foldBoard(other, w);
    } else {
      other.upper.rotation.x += 1.09 * w;
      other.upper.rotation.z += 0.153 * w;
      other.lower.rotation.x += 0.151 * w;
      other.weapon.rotation.x -= 1.13 * w;
    }
    const time = smooth(age / (b ? 0.165 : 0.201));
    const currentHeight = point.y;
    if (lock.normal) {
      // The landing stance has unloaded the wind-up crouch.
      point.y += body.position.y + 0.017 + sit;
      landingRig.quaternion.setFromEuler(landTilt).premultiply(facing);
      if (!lock.solution && sameGrip(data.stand, lock, t, preparing, p.knell))
        lock.solution = data.stand.solution;
    }
    const aimed = lock.normal ? landingRig : upper;
    if (!lock.solution) {
      data.stand = null;
      shoulder
        .copy(arm.upper.position)
        .applyQuaternion(aimed.quaternion)
        .add(aimed.position)
        .applyQuaternion(swing);
      const edges = (data.hull ??= hull(actor, p.zone === 0, p.boss));
      // Choose the grip for the descending face a few frames early.
      // The wrist still follows the current height, even on a miss.
      const altitude = point.y;
      if (p.boss && preparing && lock.floor != null) {
        const delta = (lock.floor - actor.position.y) / actor.scale.y - body.position.y - altitude;
        point.y += delta * smooth(1 - lock.eta / 0.174);
      }
      // An axe can turn its full cheek to the board. A short point
      // follows only part of a steep change in the surface normal.
      let face = null;
      if (lock.normal) {
        if (p.zone === 0) face = deflection(lock, p.boss ? 0.975 : 1);
        else if (p.zone === 2 && !p.boss) face = deflection(lock, 0.521);
        else if (p.knell) face = deflection(lock, 0.417);
      }
      const planes = p.boss || face ? (data.planes ??= rollPlanes(edges, p.zone === 1 && !p.knell)) : edges;
      const open = preparing && !p.knell && !lock.normal && lock.eta == null;
      lock.solution = p.boss
        ? giant(
            planes,
            point,
            shoulder,
            aimed,
            p.zone,
            !lock.normal && t - data.carry?.time < 0.096 ? data.carry.plane : null,
            p.vault,
            face,
          )
        : choose(
            planes, point, shoulder, face, p.zone, p.knell,
            open && t - data.carry?.time < 0.096 ? data.carry.plane : null,
            open && lock.style === 2,
          );
      point.y = altitude;
      if (!lock.solution) {
        data.bind = null;
        return;
      }
    }
    if (lock.normal && preparing && lock.eta < (p.boss ? 0.304 : 0.198)) {
      if (data.stand?.solution !== lock.solution)
        data.stand = {
          solution: lock.solution,
          normal: lock.normal,
          angle: lock.angle,
          stroke: lock.stroke,
          wound: lock.wound,
          point: point.clone(),
          wind: lock.wind,
        };
      data.stand.t = t;
    } else data.stand = null;
    point.y = currentHeight;
    const o = lock.solution;
    // An edge caught by a successful parry recoils laterally. Otherwise
    // let it scrape a short distance and roll off the contact plane.
    if (!lock.normal) {
      const jab = lock.miss && lock.style === 2;
      const chop = lock.miss && lock.style === 1;
      const bounce = preparing ? 0 : (b ? 0.104 : 0.035) * sin(age * 65) * Math.exp(-age * 16);
      point.x += (b ? -0.293 : jab || chop ? 0.097 : 0.411) * time;
      point.y += (b ? 0.427 : jab ? 0.203 : chop ? 0.046 : -0.298) * time;
      point.z -= (b ? 0.648 : jab ? 0.39 : 0.224) * time + bounce;
      const turn = incident + (b ? 0.563 : 0.22) * time;
      orient.setFromAxisAngle(up, turn).multiply(o.orientation);
    } else if (preparing) {
      // Retrace the last piece of the trajectory from the stop.
      // A thrust enters flat, a chop from overhead, a cut from the side.
      const across = lock.stroke === 0,
        drop = lock.stroke === 1,
        k = Math.min(1, lock.eta / (p.boss ? 0.231 : 0.119));
      const back = k * (1.124 - 0.124 * k);
      point.z -= (drop ? 0.197 : across ? 0.431 : p.boss ? 0.485 : 0.539) * back;
      point.y += (drop ? 0.921 : across ? 0.127 : 0.034) * back;
      // A sword comes around the new, narrower shoulder. Carry its
      // point outside the guard while turning the edge into the stop.
      const reach = p.boss ? 0.161 : lock.wound ? 0.568 : 0.742;
      point.x -= (across ? 0.752 : drop ? 0.078 : reach) * back;
      orient.setFromAxisAngle(up, incident - (across ? 0.797 : 0.092) * back).multiply(o.orientation);
    } else {
      // The first elastic bounce follows the actual contact normal.
      // The later motion is a controlled withdrawal by the attacker.
      const across = lock.stroke === 0,
        drop = lock.stroke === 1;
      const outward = trial.copy(lock.normal).applyAxisAngle(up, -lock.angle);
      const kick = across ? 0.155 : drop ? 0.135 : 0.081;
      const spring = sin(age * 61) * Math.exp(-age * 19);
      const step = kick * time + 0.066 * spring;
      const side = across ? -0.714 : drop ? -0.246 : p.boss ? -0.221 : -0.701;
      const upstroke = drop ? 0.552 : across ? 0.129 : 0.094;
      point.x += side * time + outward.x * step;
      point.y += upstroke * time + outward.y * step;
      point.z -= (drop ? 0.139 : across ? 0.131 : p.boss ? 0.412 : 0.154) * time - outward.z * step;
      orient
        .setFromAxisAngle(up, incident + (across ? -0.146 : drop ? -0.081 : 0.045) * time)
        .multiply(o.orientation);
    }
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
    if (whole) {
      // A sidestep can clear the forecast mid-sweep. Return the
      // shoulders to the free arc at the same rate as the edge.
      // Leave enough rotation for a late block to meet on time.
      if (preparing && (p.knell || lock.eta != null || (free && w < 1))) {
        const prior = data.carry?.shoulders,
          dt = t - data.carry?.time;
        if (prior && dt >= 0 && dt < 0.097) {
          const target = upper.quaternion,
            arc = prior.angleTo(target);
          const maxArc = max(
            (lock.normal ? 11.347 : 18.89) * dt,
            (arc * dt) / max(0.001, dt + (lock.eta ?? (free ? unit.wind.t - unit.wind.span : unit.wind.t))),
          );
          if (arc > maxArc) target.slerp(prior, 1 - maxArc / arc);
        }
      }
      if ((p.knell || lock.miss) && data.carry?.bearing != null && age > 0) {
        const turn = hinge.setFromAxisAngle(up, data.carry.bearing - actor.rotation.y);
        data.carry.pos.applyQuaternion(turn);
        data.carry.rotation.premultiply(turn);
      }
      settle(data, arm, upper, t, lock, age, w, p.boss, p.knell, follow, anvil);
      if (p.knell || free || p.boss) {
        data.carry.bearing = actor.rotation.y;
        if (preparing) (data.carry.shoulders ??= q()).copy(upper.quaternion);
      }
      return;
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
      s.wrist.addScaledVector(hold.copy(down).applyQuaternion(arc), -a.lower.position.y);
      arc.multiply(s.elbow);
      s.wrist.addScaledVector(hold.copy(down).applyQuaternion(arc), -a.fist.position.y);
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
    if (a.hp <= 0) {
      const spring = smooth(t / 0.189) * (1 - smooth((t - 0.215) / 0.4));
      off.upper.rotation.x += 0.342 * spring;
      off.upper.rotation.z += 0.64 * spring;
      off.lower.rotation.x += 0.274 * spring;
      upper.rotation.x -= 0.124 * spring;
      head.rotation.x += 0.105 * spring;
      return;
    }
    // At close range the foundry shield is tucked against the hip.
    // As the elbow swings forward, roll the upper grip boss away from
    // the deep vambrace and let the raised shield take over below.
    if (a.zone === 1 && crowded && w < 1) {
      const roll = off.weapon.rotation;
      const tucked = smooth(crowded / 0.72) * smooth((-roll.z - 0.077) / 0.164);
      const room = 0.18 - roll.x;
      roll.x += tucked * (room + Math.hypot(room, 0.041)) * 0.5;
    }
    if (!w) return;
    const centre = FrostBulwark.centre(unit);
    const k = w * centre.bend;
    const yaw = w * centre.turn;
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
    const inv = 1 / FrostBulwark.scale(unit);
    facing.copy(body.quaternion).invert();
    orient.setFromEuler(pivot.set(-0.062 - 0.146 * k, w * centre.yaw, -0.072 - 0.216 * yaw, "YXZ"));
    // Place the actual crown of the shield, then solve backwards to
    // the knuckles. A twisting wrist should not translate the boss by
    // a second lever arm or lift the intercept off the simulated plane.
    point.set(centre.x * inv, centre.y * inv, centre.z * inv);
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
    point.set(-0.368 * rise, orb.y - 0.038 * kick + 0.273 * rise, orb.z0 - 0.131 * kick - 0.244 * rise);
    // A close shot can pull the hand beyond the elbow's reach. Rotate
    // the staff about the gem until the grip lies on the shoulder's
    // reach sphere, keeping the nearest direction on the tangent cone.
    shoulder.copy(arm.upper.position).applyQuaternion(upper.quaternion).add(upper.position)
      .applyQuaternion(body.quaternion).add(body.position);
    shaft.subVectors(point, shoulder);
    const span = FrostMissiles.gem;
    const reach = -arm.lower.position.y - arm.weapon.position.y - 0.004;
    const distance = shaft.length();
    if (distance > 0.001) {
      shaft.divideScalar(distance);
      const limit = min(1, (distance * distance + span * span - reach * reach) / (2 * span * distance));
      const dot = desired.dot(shaft);
      if (dot < limit) {
        desired.addScaledVector(shaft, -dot).normalize();
        desired.multiplyScalar(Math.sqrt(1 - limit * limit)).addScaledVector(shaft, limit);
      }
    }
    orient.setFromUnitVectors(up, desired);
    facing.copy(body.quaternion).invert();
    point.addScaledVector(desired, -span).sub(body.position).applyQuaternion(facing);
    orient.premultiply(facing);
    Art.longarms.grasp(arm, upper, point, guide.set(-0.871, -0.76, -0.389), wrist, hand);
    arm.weapon.quaternion.copy(hand).multiply(orient);
    arm.upper.quaternion.slerp(oldUpper, 1 - b);
    arm.lower.quaternion.slerp(oldLower, 1 - b);
    arm.weapon.quaternion.slerp(oldHilt, 1 - b);
  }
  return { handover, intercept, approach, expire, resolve, finish, receive, brace, project };
})();
