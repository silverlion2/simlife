"use strict";
// Secondary motion lives entirely on the skeleton. Camera impulses, hit
// hold and the final fall do not move the true position of a dead unit.
Art.motion = (() => {
  const smooth = (x) => Math.max(0, Math.min(1, x)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, x)));
  const hues = [
    [1, 0.49, 0.2],
    [1, 0.207, 0.036],
    [0.22, 0.81, 1],
    [0.71, 0.33, 1],
  ];
  const rest = { along: 0, side: 0, twist: 0, k: 0, collapse: 0, fall: 0, sink: 0 };
  function sample(actor, u, mass = 1, takeUp = 0) {
    const impact = u.reaction;
    const fall = u.fall || 0;
    const dead = fall > 0;
    const age = dead ? Math.min(1, fall * 2.94) : impact ? 1 - impact.life / impact.span : 1;
    const peak = Math.pow(Math.max(0, 1 - age), 1.39);
    const force = (impact?.hit.force || 0.71) / mass;
    // Metal snaps back quickly and rebounds once. Cloth, hair, jaw and
    // the end of the weapon travel further than the centre of mass.
    const recoil = peak * (0.63 + 0.89 * Math.sin(age * 6.87)) * force;
    const incoming = impact?.hit.defender;
    actor.userData.lightPulse = impact
      ? peak * peak * (incoming ? Math.min(0.291, 0.156 * impact.hit.force) : Math.min(0.76, 0.381 * impact.hit.force))
      : 0;
    const spring = !dead && u.flex;
    if (!impact && !dead && !spring) return rest;
    const h = impact?.hit;
    actor.userData.flashHue = h?.defender ? [1, 0.24, 0.094] : hues[h?.school || 0];
    // A hit briefly compresses the struck side, then the whole trunk
    // catches up. Resolve the live spring in the *current* body frame.
    const a = u.angle || 0,
      sn = Math.sin(a),
      cs = Math.cos(a);
    const x = spring ? spring.x : 0,
      z = spring ? spring.z : 0;
    const pitch = x * sn + z * cs,
      roll = x * cs - z * sn;
    const twist = spring ? spring.r : 0;
    const thrust = spring ? Math.max(-0.144, Math.min(0.122, spring.y)) : 0;
    // Contact changes velocity immediately, not position. Let the
    // animated part of a spring-loaded reaction catch up to the impulse
    // over its first few milliseconds, leaving the contacted facet in
    // place during hit stop.
    // A rig may request the same gradual onset for previews that have
    // a contact clock but no spring. Keep the live spring's response.
    const ramp = spring ? 0.029 : takeUp;
    const onset = ramp && impact && !dead ? smooth((impact.span - impact.life) / ramp) : 1;
    const impulse = spring ? recoil * 0.581 * onset : recoil * onset;
    const rise = spring ? Math.min(0.675, Math.hypot(x, z) * 2.34 + Math.abs(thrust) * 1.16) : 0;
    const close = (q) => Math.max(-1.68, Math.min(1.68, q));
    return {
      along: close(impulse * (h?.forward ?? -1) + pitch * 3.77),
      side: close(impulse * (h?.side || 0) + roll * 3.24),
      twist: close(impulse * (h?.yaw || 1) + twist * 3.41),
      k: Math.min(1.68, impulse + rise),
      thrust,
      pitch,
      roll,
      collapse: smooth((fall - 0.061) / 0.384),
      fall: smooth((fall - 0.174) / 0.38),
      sink: smooth((fall - 0.715) / 0.29),
    };
  }
  // Breach outlasts the interruption. Travel with the initial shove,
  // brace at the end of the skid, then recover before acting again.
  // Mannequins can pass just the desired bend in breach.
  function stagger(u) {
    if (!(u.breach > 0) || u.fall) return 0;
    if (u.staggered == null) return smooth(u.breach * 2.88);
    const lift = smooth((0.51 - u.staggered) / 0.124);
    const brace = smooth(u.staggered / 0.19);
    const exposed = 0.133 * smooth(u.breach / 0.31) * smooth((0.51 - u.staggered) / 0.073);
    return exposed + (1 - exposed) * lift * brace;
  }
  function follow(arm, a, weight) {
    arm.upper.rotation.x += a.pitch * weight;
    arm.upper.rotation.y += a.turn * weight;
    arm.upper.rotation.z += a.roll * weight;
    const x = arm.lower.rotation.x;
    // Add only the available flexion, leaving an authored end pose or
    // a previously constrained elbow untouched at either joint limit.
    const room = a.flex > 0 ? -0.048 - x : x + 2.495;
    arm.lower.rotation.x += Math.sign(a.flex) * Math.min(Math.max(0, room), weight * Math.abs(a.flex));
    arm.lower.rotation.y += a.forearm * weight;
    arm.weapon.rotation.x += a.wrist * weight;
    arm.weapon.rotation.z += a.tilt * weight;
  }
  function compliance(u, p, arm, i, bind) {
    // The active grip, charged shot and shield surface are constraints.
    // Keep both hands planted through the bind. Pose solvers follow.
    if (
      p.pole ||
      p.bow ||
      bind?.crossed ||
      u.change ||
      u.dash > 0 ||
      u.castTime > 0 ||
      (p.boss && (bind || u.wind || u.swing > 0))
    )
      return 0;
    if (i && (u.buckler?.lift > 0 || u.action?.guard || u.action?.recoil || u.action?.press)) return 0;
    if (!i && (bind || u.cut || u.wind || u.swing > 0 || u.spell || u.action?.held || u.action?.strike))
      return 0;
    return arm.hasShield ? 0.59 : 1;
  }
  // Ready poses for the great weapons use a final two-link hand solve.
  // Apply free joint offsets afterwards, before the final contact and
  // terrain constraints. This also lets the same response drive enemies
  // whose arms do not use the soldier's ready pose.
  function transfer(actor, u, arms, p, shock) {
    if (!shock) return;
    for (let i = 0; i < 2; i++) {
      const weight = compliance(u, p, arms[i], i, actor.userData.bind);
      if (weight) follow(arms[i], shock.arms[i], weight);
    }
  }
  function handShock(actor, u, body, upper, head, legs, arms, p, coil = null) {
    if (!u.grip || u.fall || u.stun > 0 || u.dash > 0) return;
    if (coil && u.action.fading) {
      const age = (1 - u.action.strike) * 0.425;
      if (u.action.fading.t + age < 0.324) rebound(u.action.fading, body, upper, head, arms, legs, p, age);
    }
    const answer = actor.userData.hiltImpact?.get(u.grip);
    rebound(u.grip, body, upper, head, arms, legs, p, 0, answer);
  }
  function person(actor, u, body, upper, head, legs, arms, p, coil = null, world = null, deferGrip = false) {
    const m = sample(actor, u, p.boss ? 1.68 : p.hero ? 1.51 : 1);
    if (u.wind) {
      const giant = u.wind.lord;
      const stop = actor.userData.bind;
      const transfer =
        stop?.wind === u.wind && stop.normal
          ? smooth((stop.eta - (giant ? 0.099 : 0.052)) / (giant ? 0.194 : 0.113))
          : 1;
      // The boot loads first. The weapon-side shoulder winds into a
      // quicker chop, a lateral sweep or the shorter draw of a thrust.
      // Release the crouch before a missed stroke loses its wind record.
      const wind = u.wind;
      const armed = wind.move && !wind.ranged && !p.knell;
      const thrust = wind.id === 2;
      const chop = wind.id === 1;
      const left = stop?.wind === wind ? stop.eta ?? wind.t : wind.t;
      const release = armed ? Math.min(transfer, smooth(left / (giant ? 0.19 : 0.104))) : transfer;
      const draw = armed ? (wind.max - wind.t) / (wind.max - wind.span) : 0;
      const q = armed ? smooth(draw * 1.16) * release : smooth((1 - wind.t / wind.max) * 1.41) * transfer;
      const load = armed ? smooth(draw * 1.53) * release : q;
      const lift = armed ? smooth((draw - 0.06) * 1.12) * release : q;
      const grip = armed ? smooth((draw - 0.15) * 1.18) * release : q;
      const yaw = giant ? [-0.662, 0.137, -0.416][u.wind.id] : -0.576;
      upper.rotation.y += yaw * q;
      upper.rotation.x += (giant ? [0.051, -0.192, 0.113][u.wind.id] : -0.119) * q;
      head.rotation.y += (giant ? -yaw * 0.73 : 0.42) * q;
      if (giant) {
        const counter = [-0.073, -0.024, 0.132][u.wind.id] * q;
        upper.rotation.z += counter;
        head.rotation.z -= counter * 0.79;
        head.rotation.x += q * (u.wind.id === 1 ? 0.148 : -0.047);
        legs[0].thigh.rotation.z -= q * 0.117;
        legs[1].thigh.rotation.z += q * 0.047;
      }
      arms[0].upper.rotation.x -= lift * (armed && thrust ? 0.796 : 1.266);
      arms[0].upper.rotation.z -= lift * (armed && chop ? 0.38 : 0.65);
      arms[0].lower.rotation.x -= grip * (armed && thrust ? 0.624 : 0.417);
      arms[0].weapon.rotation.z += grip * 0.541;
      arms[1].upper.rotation.x -= load * 0.32;
      body.position.y -= load * 0.1;
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i];
        const support = armed && thrust ? (i ? 1.19 : 0.81) : 1;
        leg.thigh.rotation.x -= 0.214 * load * support;
        leg.shin.rotation.x += 0.412 * load * support;
      }
    }
    if (u.action && u.action.id < 3) {
      technique(u.action, body, upper, head, legs, arms, coil);
      // Open the loaded guard before allowing a surviving wrist impulse
      // to move it. A fresh cut inherits that same impulse, not a new one.
      if (coil && world) Art.measure.ready(u, world, upper, arms, u.action.id, false, coil);
    }
    if (u.action && !u.fall) {
      const a = u.action;
      if (a.block && a.recoil > 0) receive(a, body, upper, head, legs, arms);
      if (a.press || a.block?.press || a.block?.support) pressShield(a, body, upper, head, legs, arms);
      else if (a.id !== 3 && a.id < 5 && (a.guard || a.recoil || a.ease)) braceShield(a, upper, arms[1]);
    }
    if (!deferGrip && u.grip) handShock(actor, u, body, upper, head, legs, arms, p, coil);
    const shock = FrostLimbs.sample(u, actor.userData.contactMarks);
    if (m === rest && !(u.breach > 0) && !shock) return;
    let buckle = stagger(u) * (p.boss ? 0.32 : 0.79);
    if (head.userData?.crowned && !u.fall) buckle = Art.diadem.brace(u, body, m, shock, buckle);
    const { along, side, twist, k, collapse, fall, sink } = m;
    upper.rotation.x += along * 0.214 + buckle * 0.484;
    upper.rotation.z += -side * 0.341 + twist * 0.101 + buckle * 0.105;
    upper.rotation.y += twist * 0.378;
    head.rotation.y += twist * 0.257;
    head.rotation.x += along * 0.235 + buckle * 0.329;
    // Keep the neck's counter-roll from the load transfer. The head
    // is reset at the start of each pose, before the recoil layer.
    head.rotation.z -= side * 0.142;
    if (shock) {
      head.rotation.x += shock.nod;
      head.rotation.y += shock.yaw;
      head.rotation.z += shock.bank;
    }
    // Moving feet resist a skid before replanting. The far leg can
    // straighten, the near knee folds, shoulders recover before the jaw.
    if (u.flex && !u.fall) {
      const impulse = u.flex;
      const sn = Math.sin(u.angle),
        cs = Math.cos(u.angle);
      const coupling = smooth(impulse.age / 0.023);
      const velocity = (impulse.vx * sn + impulse.vz * cs) * coupling;
      const slip = (u.knockX || 0) * cs - (u.knockZ || 0) * sn;
      const shift = Math.max(-0.189, Math.min(0.189, m.roll * 1.22 + slip * 0.018));
      head.rotation.x -= velocity * 0.017;
      head.rotation.z += (impulse.vx * cs - impulse.vz * sn) * 0.016 * coupling;
      head.rotation.y -= impulse.vr * 0.015 * coupling;
      body.position.y += m.thrust * 0.53;
      upper.position.z += m.pitch * 0.334;
      for (let i = 0; i < 2; i++) {
        const leg = legs[i],
          sign = i === 0 ? -1 : 1;
        const push = Math.max(0, sign * shift);
        leg.thigh.rotation.z += 0.52 * shift + sign * push * 0.47;
        leg.thigh.rotation.x += 0.5 * m.pitch - 0.76 * push;
        leg.shin.rotation.x += push * 1.46;
      }
    }
    body.position.y -= 0.075 * k + 0.146 * buckle;
    for (let j = 0; j < 2; j++) {
      const d = j ? 1 : -1,
        { thigh, shin } = legs[j],
        arm = arms[j];
      if (!p.pole && (!p.bow || u.fall)) {
        const weight = shock ? compliance(u, p, arm, j, actor.userData.bind) : 1;
        const sway = shock ? 0.202 * weight : 1;
        arm.upper.rotation.z += d * (sway * k * 0.359 + buckle * 0.18);
        arm.upper.rotation.x += (along * 0.253 + twist * d * 0.298) * sway + buckle * 0.42;
        arm.lower.rotation.x += sway * k * 0.335 + buckle * 0.43;
        arm.weapon.rotation.z += sway * d * 0.137 * k;
      }
      thigh.rotation.x -= k * (0.111 + d * 0.113) + buckle * 0.391;
      shin.rotation.x += k * (0.194 + d * 0.153) + buckle * 0.54;
    }
    if (!u.fall) return shock;
    const h = u.reaction?.hit;
    const tilt = Math.max(-1, Math.min(1, h?.side ?? 0.22));
    const backwards = (h?.forward ?? -1) <= 0;
    // First one knee gives, then the hips drop. The upper body finally
    // rolls against the ground. The body settles before sinking into ash.
    const brace = u.pressure || 0;
    const alongFall = (backwards ? -1 : 1) * Math.sqrt(1 - tilt * tilt);
    const angle = (1.451 - 0.326 * Math.abs(tilt) ** 2) * (1 - 0.79 * brace) * fall;
    const restOnGround = 0.172 * Math.sin(Math.PI * fall);
    const sinkHeight = 2.6 * sink;
    body.position.y -= collapse * 0.374 + fall * 0.126 + sinkHeight;
    // Roll around a horizontal axis perpendicular to the shove. Sequential
    // x/z rotations leave a side-struck body balancing on one elbow.
    const slide = (0.37 * collapse + 0.193 * fall) * (1 - brace);
    body.position.z = alongFall * slide;
    body.position.x = tilt * slide;
    body.quaternion.setFromAxisAngle(supportPoint.set(alongFall, 0, -tilt), angle);
    upper.rotation.x += (backwards ? 0.68 : 0.143) * (collapse - fall) + alongFall * angle * 0.091;
    upper.rotation.z += 0.173 * (collapse - fall) + (0.049 - 0.043 * tilt) * fall;
    upper.rotation.y -= 0.291 * collapse;
    head.rotation.x += 0.317 * collapse;
    const settle = smooth((u.fall - 0.349) / 0.246) * (1 - brace);
    legs.forEach((l, i) => {
      const side = i ? 1 : -1;
      l.thigh.rotation.x -= collapse * (i ? 0.973 : 0.48) - (backwards ? -0.56 : 0.46) * fall;
      l.shin.rotation.x += collapse * (i ? 1.73 : 0.891) - fall * (i ? 0.79 : 0.41);
      l.thigh.rotation.z += side * (0.29 * fall + 0.095 * collapse);
      // Flexion is transient. Let each leg open at a different rate
      // when the shoulders land instead of freezing both knees in air.
      const loose = Math.min(1, settle * (i ? 1.049 : 1.165));
      const bend = backwards ? (i ? -0.295 : -0.118) : i ? 0.062 : -0.114;
      l.thigh.rotation.x += (bend - l.thigh.rotation.x) * loose;
      l.shin.rotation.x += ((i ? 0.493 : 0.212) - l.shin.rotation.x) * loose;
      l.thigh.rotation.z -= side * loose * 0.197;
      if (p.pole) return;
      const arm = arms[i];
      arm.upper.rotation.z += side * (0.816 * collapse - 0.579 * fall);
      arm.upper.rotation.x += collapse * 0.4 + restOnGround;
      arm.lower.rotation.x += fall * 0.814;
      arm.upper.rotation.z += side * settle * (i ? 0.325 : 0.514);
      arm.upper.rotation.x -= settle * (backwards ? 0.274 : 0.337);
    });
    body.position.y += (0.699 - 0.839 * brace) * fall + 0.151 * restOnGround;
    upper.rotation.x += 0.36 * brace * fall;
    head.rotation.x += 0.174 * brace * fall;
    legs[0].thigh.rotation.x -= 0.564 * brace * fall;
    legs[1].shin.rotation.x += 0.451 * brace * fall;
    actor.userData.resting = { fall, collapse, sink, backwards, brace, alongFall, tilt };
  }
  // The returned load is carried by the wrist, shoulder and front
  // knee. With a two-handed haft we preserve both solved hand positions
  // relative to the chest. The impulse is shared by both arms.
  function rebound(g, body, upper, head, arms, legs, p, previous = 0, answer = 0) {
    const t = g.t + previous,
      gain = previous ? 1 - smooth(previous / 0.072) : 1,
      force = g.force * gain * Math.exp(-t * 15.69) * (g.drop ? 0.34 : 1);
    const compression = force * Math.sin(t * 44) * (1 + 0.31 * answer);
    const ring = answer ? answer * Math.exp(-t * 19.5) * Math.sin(t * 74) : 0;
    const kick = force * (Math.sin(t * 63) + ring);
    const angle = g.thrust ? 0.16 : g.drop ? 0.31 : 1;
    const arm = arms[g.arm === 6 && g.dir < 0 ? 1 : 0];
    upper.rotation.y -= g.dir * compression * 0.181 * angle;
    upper.rotation.x -= compression * (g.drop ? 0.136 : 0.069);
    upper.position.z -= compression * (g.thrust ? 0.197 : 0.047);
    head.rotation.y += g.dir * kick * 0.086 * angle;
    head.rotation.x += compression * 0.081;
    body.position.y -= Math.max(0, compression) * 0.041;
    legs[0].thigh.rotation.x -= compression * 0.063;
    legs[0].shin.rotation.x += compression * 0.095;
    if (p.pole) return;
    arm.upper.rotation.x -= kick * (g.drop ? 0.19 : 0.044);
    arm.upper.rotation.y -= g.dir * kick * 0.178 * angle;
    arm.lower.rotation.x -= compression * 0.146;
    arm.weapon.rotation.z -= g.dir * kick * 0.128 * angle;
    arm.weapon.rotation.x -= kick * (g.drop ? 0.199 : 0.065);
  }
  const supportPoint = new Art.T.Vector3();
  const pivot = new Art.T.Vector3(),
    radius = new Art.T.Vector3(),
    axis = new Art.T.Vector3(),
    liftQ = new Art.T.Quaternion();
  // Gravity releases the hip or shoulder until the distal contact touches
  // the ground. The toe and heel exchange support as the boot rolls.
  // Use the parent frame so a rotated body gets the same result.
  function hinge(bone, contact, target, weight, limit) {
    pivot.setFromMatrixPosition(bone.matrixWorld);
    radius.subVectors(contact, pivot);
    const len = radius.length();
    if (len < 0.012) return;
    const initial = Math.atan2(radius.y, Math.hypot(radius.x, radius.z));
    const final = Math.asin(Math.max(-1, Math.min(1, (target - pivot.y) / len)));
    const angle = Math.max(-limit, Math.min(limit, (initial - final) * weight));
    if (Math.abs(angle) < 0.001) return;
    axis.set(radius.z, 0, -radius.x);
    if (axis.lengthSq() < 0.0001) return;
    bone.parent.getWorldQuaternion(liftQ);
    axis.applyQuaternion(liftQ.invert()).normalize();
    bone.quaternion.premultiply(liftQ.setFromAxisAngle(axis, angle));
    bone.updateMatrixWorld(true);
  }
  // Keep the batched bind positions. Taking the minimum dot product
  // with world up fits a toe cap, buckler or gauntlet regardless of skin.
  // Only a falling actor touches these buffers.
  const lowest = new Art.T.Vector3();
  function support(parts) {
    let y = Infinity;
    for (const { joint, p } of parts) {
      const m = joint.matrixWorld.elements;
      let best = -1;
      for (let i = 0; i < p.length; i += 3) {
        const h = p[i] * m[1] + p[i + 1] * m[5] + p[i + 2] * m[9] + m[13];
        if (h < y) {
          best = i;
          y = h;
        }
      }
      if (best >= 0) lowest.fromArray(p, best).applyMatrix4(joint.matrixWorld);
    }
    return y;
  }
  // Locate the actual striking surface, including attachments on the hilt.
  // MatrixWorld is already current after posing the arms.
  function edge(actor) {
    const grip = actor.userData.hilt;
    if (!grip) return null;
    const pieces = (actor.userData.groundParts ??= descendants(actor, grip));
    grip.updateWorldMatrix(true, true);
    return support(pieces) < 0.222 ? lowest.clone() : null;
  }
  function contacts(actor, arms, legs) {
    const list = { core: [], arms: [[], []], feet: [[], []] };
    for (const part of actor.userData.hitSurface.parts) {
      let dst = list.core;
      for (let n = part.joint; n; n = n.parent) {
        // The detached weapon follows its own trajectory.
        if (n === arms[0].weapon || (n === arms[1].weapon && !arms[1].hasShield)) {
          dst = null;
          break;
        }
        if (n === arms[0].lower) {
          dst = list.arms[0];
          break;
        }
        if (n === arms[1].lower) {
          dst = list.arms[1];
          break;
        }
        if (n === legs[0].shin) {
          dst = list.feet[0];
          break;
        }
        if (n === legs[1].shin) {
          dst = list.feet[1];
          break;
        }
      }
      dst?.push(part);
    }
    return list;
  }
  function restLimb(bone, parts, ground, ease) {
    // Recheck after rotating. An initially higher toe can become the
    // supporting toe before the heel reaches the floor. A shield can
    // roll from forearm to rim to boss, changing the low point again.
    for (let j = 0; j < 6; j++) {
      const y = support(parts);
      if (!Number.isFinite(y) || (j && y >= ground - 0.003)) break;
      hinge(bone, lowest, ground, ease, j ? 0.518 : 1.212);
    }
  }
  // Collision spheres follow the pelvis, shoulder girdle, skull, elbows,
  // palms, knees, heels and toes. Solve vertically after articulation so
  // a wider stance, a side hit and a wall brace have different supports.
  function settle(actor, u, body, upper, head, legs, arms, shade, cape) {
    const { fall, collapse, sink, alongFall, tilt, brace } = actor.userData.resting;
    const relax = smooth((u.fall - 0.317) / 0.216) * (1 - 0.789 * brace);
    const scale = actor.scale.y;
    actor.updateMatrixWorld(true);
    let floor = 2.87;
    const sample = (joint, x, y, z, r) => {
      supportPoint.set(x, y, z).applyMatrix4(joint.matrixWorld);
      floor = Math.min(floor, (supportPoint.y - actor.position.y) / scale - r);
    };
    sample(upper, 0, 1.082, 0, 0.227);
    sample(upper, 0, 1.499, 0.018, 0.363);
    sample(head, 0, 0.008, 0, 0.291);
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1;
      sample(upper, d * 0.426, 1.68, 0, 0.293);
    }
    let trunk = floor;
    const parts = relax || u.landing ? (actor.userData.support ??= contacts(actor, arms, legs)) : null;
    if (parts) {
      // The shoulder can rest on a protruding backpack. Limit its lift
      // so a single horn cannot suspend the rest of the body.
      const shell = (support(parts.core) - actor.position.y) / scale;
      trunk = Math.max(trunk - 0.251, Math.min(trunk + 0.072, shell));
    }
    for (let i = 0; i < 2; i++) {
      sample(arms[i].lower, 0, -0.056, 0, 0.119);
      sample(arms[i].lower, 0, -0.393, 0, 0.139);
      sample(legs[i].shin, 0, 0, 0, 0.139);
      sample(legs[i].shin, 0, -0.482, 0, 0.136);
      sample(legs[i].shin, 0, -0.529, 0.198, 0.088);
    }
    const lower = 2.6 * sink;
    const landing = smooth(u.fall / 0.14);
    const correction = (-floor + (floor - trunk) * relax + 0.009 - lower) * landing;
    body.position.y += correction + (u.height || 0) / scale;
    body.updateMatrixWorld(true);
    const ground = (0.006 - lower) * scale + (u.height || 0);
    if (u.landing) {
      // The lords' pauldrons and back plates project well beyond the
      // general torso proxies. Fit those before laying the hands and feet.
      const edge = support(parts.core);
      if(edge<ground){
        body.position.y+=(ground-edge)*smooth(u.fall/.116)/scale;
        body.updateMatrixWorld(true);
      }
    }
    if (relax > 0) {
      for (let i = 0; i < 2; i++) {
        const l = legs[i],
          a = arms[i];
        restLimb(l.thigh, parts.feet[i], ground, relax);
        restLimb(a.upper, parts.arms[i], ground, relax);
      }
    }
    const shift = supportPoint.set(0, 1.033, 0).applyMatrix4(body.matrix);
    shade.position.x = shift.x + 0.113 * fall * tilt;
    shade.position.z = shift.z + 0.113 * fall * alongFall;
    shade.rotation.z = fall * Math.atan2(tilt, alongFall);
    shade.scale.set(1 + 0.389 * fall, 1 + 0.51 * collapse + 1.31 * fall * (1 - brace), 1);
    shade.material.opacity = (0.74 - 0.42 * (u.height || 0)) * (1 - sink);
    if(u.landing){
      // Sample the actual plated surfaces once their joints have settled.
      // A trapped shoulder can stay clear of the ground. In that case the
      // braced greaves, rather than a floating shoulder, carry the load.
      const rim=u.landing;
      const pads=parts??(actor.userData.support??=contacts(actor,arms,legs));
      function sole(point,patches){
        point.y=Infinity;
        for(const patch of patches)if(support(patch)<point.y)point.copy(lowest);
      }
      sole(rim.knee,pads.feet);
      sole(rim.shoulder,[pads.core,...pads.arms]);
      const residual=(ground-Math.min(rim.knee.y,rim.shoulder.y))*smooth(u.fall/.138);
      if(residual>0){
        body.position.y+=residual/scale;
        body.updateMatrixWorld(true);
        rim.knee.y+=residual;
        rim.shoulder.y+=residual;
      }
    }
    cape?.userData.drape((0.019 - lower) * scale, relax, scale, u.fall);
  }
  const { Vector3, Quaternion } = Art.T;
  const up = new Vector3(0, 1, 0),
    right = new Vector3(1, 0, 0),
    point = new Vector3(),
    orient = new Quaternion(),
    correction = new Quaternion();
  // Brace through the left leg and shoulder. The shield stays vertical as
  // the elbow bends. During a wind-up the point tracks a fixed direction in
  // actor space, independent of chest twist, run cycle and weapon finish.
  // A released guard is no longer protective. Let the weight settle
  // through the forearm rather than jumping straight back to idle.
  function shieldWeight(a, rate) {
    if (a.ease) return smooth(a.ease);
    if (a.recoil > 0) return a.guard ? 1 : a.block?.endure ? smooth(a.recoil) : smooth(a.recoil * rate);
    return Math.min(smooth(a.guard * 4.31), 0.39 + 0.61 * smooth((1 - a.guard) * 8.1));
  }
  function technique(a, body, upper, head, legs, arms, coil) {
    const [main, off] = arms;
    const brace = shieldWeight(a, 1.46);
    const recover = coil?.drive ?? smooth(a.strike * 2);
    const draw = coil?.draw ?? (a.held ? 0.18 + 0.82 * smooth(a.weight * 1.48) : 0);
    const slam = a.id === 2;
    const cut = a.id === 1;
    const impact = coil?.drive ?? (a.strike > 0 ? Math.sin(Math.PI * smooth((1 - a.strike) * 1.8)) : 0);
    const load = (slam ? 0.64 : 0.78) * draw + (slam ? 0.43 : 0.24) * recover + 0.83 * brace;
    const turn = -(cut ? 1.04 : slam ? 0.33 : 0.67) * draw - 0.64 * brace + impact * (cut ? 0.86 : 0.321);
    body.position.y -= 0.119 * load + 0.082 * impact;
    upper.rotation.y += turn;
    upper.rotation.x += (slam ? -0.241 : 0.141) * draw + 0.16 * brace;
    upper.rotation.z -= (slam ? 0.182 : 0.073) * draw;
    head.rotation.y -= 0.735 * turn;
    head.rotation.x += 0.132 * draw;
    for (let i = 0; i < 2; i++) {
      legs[i].thigh.rotation.x -= load * (i ? 0.55 : 0.21);
      legs[i].shin.rotation.x += load * (i ? 0.73 : 0.46);
    }
    if (brace > 0) {
      off.upper.rotation.x -= 1.238 * brace;
      off.upper.rotation.z -= 0.216 * brace;
      off.upper.rotation.y += 0.18 * brace;
      off.lower.rotation.x += 0.295 * brace;
      off.weapon.rotation.x += 0.918 * brace;
      off.weapon.rotation.y += 0.246 * brace;
      main.upper.rotation.x -= 0.46 * brace;
      main.upper.rotation.z -= 0.57 * brace;
      main.lower.rotation.x -= 0.332 * brace;
      main.weapon.rotation.z -= 0.31 * brace;
    }
    // The blade and the striking face have different paths. Extend the
    // sword along its line, turn the shoulder behind a lateral axe and
    // transfer the overhead load of the maul through the forward knee.
    const drive = coil?.drive ?? 0;
    if (drive) {
      upper.rotation.x += (slam ? 0.365 : cut ? 0.089 : 0.205) * drive;
      upper.rotation.y += (cut ? 0.221 : slam ? -0.131 : 0.202) * drive;
      main.upper.rotation.x -= (slam ? 0.936 : cut ? 1.067 : 1.27) * drive;
      main.upper.rotation.z += (slam ? -0.108 : cut ? -0.174 : 0.155) * drive;
      main.lower.rotation.x += (slam ? 0.456 : 0.694) * drive;
      off.upper.rotation.x -= (cut ? 0.319 : 0.47) * drive;
      off.lower.rotation.x += 0.159 * drive;
      off.weapon.rotation.x += 0.312 * drive;
    }
    if (draw || drive) {
      main.upper.rotation.x += (slam ? -2.095 : cut ? 0.198 : 0.459) * draw;
      main.upper.rotation.z -= (slam ? 0.184 : cut ? 1.09 : 0.576) * draw;
      main.lower.rotation.x -= (slam ? 0.081 : 0.4) * draw;
      off.upper.rotation.x -= 0.56 * draw;
      off.weapon.rotation.x += 0.53 * draw;
      off.upper.rotation.z += 0.14 * draw;
      const phase = coil?.phase ?? 0;
      if (slam) point.set(-0.216 + 0.13 * phase, 0.417, -0.955).applyAxisAngle(right, 2.986 * phase);
      else if (cut) point.set(-0.89, 0.26 - 0.416 * phase, -0.603).applyAxisAngle(up, 3.38 * phase);
      else point.set(0.138 - 0.105 * phase, 0.189 - 0.105 * phase, 0.992);
      orient.setFromUnitVectors(up, point.normalize());
      correction
        .copy(upper.quaternion)
        .multiply(main.upper.quaternion)
        .multiply(main.lower.quaternion)
        .invert()
        .multiply(orient);
      main.weapon.quaternion.slerp(correction, draw + drive);
    }
  }
  const bracePoint = new Vector3(),
    leftGuide = new Vector3(),
    heldAt = new Vector3();
  const uRest = new Quaternion(),
    lRest = new Quaternion(),
    wRest = new Quaternion();
  const fromHand = new Quaternion(),
    handAngle = new Art.T.Euler();
  const plateInverse = new Quaternion();
  // Opposed shields have a contact point in the fighter's local frame.
  // Move the weight onto the lead leg first and keep both the elbow and
  // the boss in world space as the ribs turn past the grip.
  function pressShield(a, body, upper, head, legs, arms) {
    const b = a.block,
      r = a.press || b?.support;
    const s = r?.front || b.press;
    const off = arms[1];
    const t = r && !b?.support ? r.stroke : (1 - a.recoil) * 0.238;
    const held = b?.support ? shieldWeight(a, 1.84) : r ? 1 : smooth(a.recoil * 1.84);
    const sink = r ? smooth(r.age / 0.039) : 1;
    const wind = r && !b?.support && t >= 0 ? smooth(t / 0.042) * (1 - smooth((t - 0.047) / 0.047)) : 0;
    const drive = b?.support ? 0 : r ? (t >= 0 ? smooth((t - 0.043) / 0.061) : 0) : 1 - smooth(t / 0.127);
    const k = r && !b?.support ? 0 : b.load * Math.exp(-17 * t) * Math.sin(53 * t);
    const yaw = r ? 0 : b.angle * held * 0.34;
    const side = r ? 0 : b.side;
    const forward = 0.049 * sink - 0.085 * wind + 0.137 * drive;
    body.position.z += held * forward;
    body.position.y -= held * (0.045 * sink + 0.036 * wind + 0.041 * drive);
    upper.rotation.x += held * (0.041 + 0.115 * drive - 0.132 * wind);
    upper.rotation.y += held * (0.124 + 0.188 * wind - 0.222 * drive);
    head.rotation.x -= held * (0.07 + 0.053 * drive);
    legs[1].thigh.rotation.x -= held * (0.133 * sink + 0.129 * drive);
    legs[1].shin.rotation.x += held * (0.234 * sink + 0.184 * drive);
    legs[0].shin.rotation.x += held * 0.103 * wind;
    Art.measure.withdraw(arms[0], upper, a.id, held);
    handAngle.set(
      -0.062 + 0.096 * k,
      yaw - 0.254 * k * side - 0.396 * s.fold,
      0.031 - 0.104 * k * side,
      "YXZ",
    );
    orient.setFromEuler(handAngle);
    plateInverse.copy(body.quaternion).invert();
    const at = s.z - 0.119 * k - s.back;
    bracePoint.set(s.x + 0.4 * s.fold + 0.053 * (1 - sink), s.y - 0.055 * wind + 0.023 * k, at);
    bracePoint.sub(leftGuide.set(0, 0, Art.craft.gripDepth + s.cap).applyQuaternion(orient));
    bracePoint.sub(body.position).applyQuaternion(plateInverse);
    orient.premultiply(plateInverse);
    uRest.copy(off.upper.quaternion);
    lRest.copy(off.lower.quaternion);
    wRest.copy(off.weapon.quaternion);
    Art.longarms.grasp(off, upper, bracePoint, leftGuide.set(0.81, -0.694, -0.484), heldAt, fromHand);
    off.weapon.quaternion.copy(fromHand).multiply(orient);
    off.upper.quaternion.slerp(uRest, 1 - held);
    off.lower.quaternion.slerp(lRest, 1 - held);
    off.weapon.quaternion.slerp(wRest, 1 - held);
  }
  // The guard must fit *between* the two bodies, including the boss
  // and the grip on its underside. Solve the elbow rather than scaling
  // the arm. Socket ornaments and alternate rims stay on that mount.
  function braceShield(a, upper, off) {
    // A planted shield is already in the path of the strike. Do not
    // teleport the wrist towards the attacker when contact is confirmed.
    // Let the angled load build during the first 46 ms of compression.
    const t = Math.max(0, (1 - a.recoil) * 0.238);
    const blend = a.block?.endure
      ? 0.323 * smooth(t / 0.046) * smooth(a.recoil * 1.72)
      : a.guard && a.block
        ? smooth(a.recoil * 1.56)
        : 1;
    const w = shieldWeight(a, 1.62);
    if (w <= 0) return;
    const b = a.block;
    const yaw = b ? b.angle * 0.622 * blend : 0;
    const spring = b ? b.load * Math.sin(49 * t) * Math.exp(-18 * t) : 0;
    const delay = b ? b.load * Math.sin(89 * t) * Math.exp(-23 * t) : 0;
    const swing = (b?.side || 0) * blend;
    const reach =
      1.001 +
      ((b?.space ?? 1.001) - 1.001) * blend -
      Art.craft.gripDepth -
      (b?.shield === 2 ? 0.236 + 0.047 * blend : 0.236) -
      0.147 * spring;
    const height = 1.418 + (b?.rise || 0) * 0.496 * blend + 0.068 * spring;
    const k = a.elevation || 0,
      high = FrostBrace.high;
    const tilt = -0.071 + high.pitch * k;
    // A change of pitch rotates the grip towards the rim. Keep the top
    // of the board on the defensive arc by solving back to the knuckles.
    bracePoint.set(
      Math.sin(yaw) * reach + 0.073 + high.x * k,
      height + high.y * k + Art.craft.gripDepth * (Math.sin(tilt) - Math.sin(-0.071)),
      Math.cos(yaw) * reach + high.z * k + Art.craft.gripDepth * (Math.cos(-0.071) - Math.cos(tilt)),
    );
    uRest.copy(off.upper.quaternion);
    lRest.copy(off.lower.quaternion);
    wRest.copy(off.weapon.quaternion);
    Art.longarms.grasp(off, upper, bracePoint, leftGuide.set(0.841, -0.683, -0.621), heldAt, fromHand);
    orient.setFromEuler(
      handAngle.set(
        tilt + 0.095 * delay,
        yaw + 0.146 * swing - 0.359 * swing * spring,
        0.051 + high.roll * k - 0.136 * delay * swing,
        "YXZ",
      ),
    );
    off.weapon.quaternion.copy(fromHand).multiply(orient);
    off.upper.quaternion.slerp(uRest, 1 - w);
    off.lower.quaternion.slerp(lRest, 1 - w);
    off.weapon.quaternion.slerp(wRest, 1 - w);
  }
  // A small torsional load in the wrist arrives before the shoulders
  // and knees yield. Keep both hands coupled for a stave or bow.
  function receive(a, body, upper, head, legs, arms) {
    const { side, angle, rise, load, strong } = a.block;
    const t = (1 - a.recoil) * 0.238;
    const hold = smooth(a.recoil * 1.84);
    const take = a.block.endure ? hold * smooth(t / 0.064) * 0.563 : hold;
    const twist = angle * 0.513 * take;
    const wave = (lag, frequency, damping) => {
      const age = Math.max(0, t - lag);
      return load * Math.sin(frequency * age) * Math.exp(-age * damping) * hold;
    };
    const snap = wave(0, 62, 19.6);
    const bend = wave(0.012, 34, 13.4);
    const foot = wave(0.036, 25, 13.75);
    const drop = a.block.stop?.stroke === 1;
    const lift = rise * take;
    const recoil = bend * 0.223 + snap * 0.064;
    const sweep = strong ? Math.sin(Math.PI * smooth((t - 0.037) / 0.18)) : 0;
    upper.rotation.y += twist + side * (0.19 * snap + 0.23 * bend - 0.191 * sweep);
    upper.rotation.x -= recoil + lift * 0.361;
    upper.rotation.z += side * (0.136 * bend - 0.076 * snap);
    head.rotation.y += 0.291 * twist - side * 0.181 * bend;
    head.rotation.x += recoil * 0.598 - 0.079 * foot;
    head.rotation.z -= side * 0.184 * snap;
    body.position.z -= 0.117 * foot;
    body.position.x -= side * 0.068 * foot;
    // A loaded high guard sinks into the knees after the wrists.
    if (drop) {
      upper.rotation.x += 0.167 * bend;
      head.rotation.x -= 0.133 * snap;
      body.position.y -= 0.058 * bend;
    }
    body.position.y -= (drop ? 0.123 : 0.072) * foot;
    for (let i = 0; i < 2; i++) {
      const push = (drop ? 1.48 : 1) * foot * (1 + side * (i ? -0.38 : 0.38));
      legs[i].thigh.rotation.x -= 0.205 * push;
      legs[i].shin.rotation.x += 0.361 * push;
      legs[i].thigh.rotation.z += side * 0.08 * foot;
    }
    // A two-handed haft and the crossing blades already form a rigid
    // span. A bare shield hand can turn further and return the edge.
    if (a.id >= 5) return;
    const [main, off] = arms;
    if (a.id !== 3) {
      off.upper.rotation.y += angle * 0.143 * take + 0.162 * snap * side;
      off.upper.rotation.x += 0.103 * snap;
      off.lower.rotation.x -= 0.327 * snap;
      off.weapon.rotation.x += 0.333 * snap - 0.064 * sweep;
      main.upper.rotation.x -= 0.292 * sweep;
      main.upper.rotation.z += 0.425 * sweep;
      main.weapon.rotation.z += 0.43 * sweep;
    }
    off.weapon.rotation.y += 0.192 * angle * take - 0.247 * side * snap;
    off.weapon.rotation.z -= side * (0.17 * snap + 0.061 * bend);
  }
  // Solve the hand orientation in chest space. In the first few frames the
  // point travels through the target line. Follow-through and recovery take
  // longer. A second attack reverses the cutting edge, the third drops it.
  function arc(unit, upper, arm, p, progress) {
    if (p.mage || p.boss || progress >= 1 || unit.cast > 0 || unit.fall) return;
    const reverse = p.hero && unit.combo === 1 ? -1 : 1,
      heavy = p.hero && unit.combo === 2;
    const push = 1 - smooth((progress - 0.49) / 0.51);
    const sweep = smooth((progress + 0.113) / 0.607);
    const yaw = heavy ? 0.106 + (sweep - 0.381) * 0.746 : (sweep - 0.234) * 2.88 * reverse + 0.132;
    const elevation = heavy ? 0.7 - 1.48 * sweep : 0.206 * reverse - 0.485 * sweep * reverse;
    // Advance the sword shoulder before bringing the arm across the body.
    upper.rotation.y += push * (0.16 + (sweep - 0.27) * (heavy ? 0.17 : 0.459) * reverse);
    upper.rotation.x += push * (heavy ? 0.29 : 0.089);
    arm.upper.rotation.x -= push * (heavy ? 0.629 : 0.548);
    arm.upper.rotation.z += push * (0.11 + (sweep - 0.24) * 0.767 * reverse);
    arm.lower.rotation.x += push * (0.291 - 0.12 * sweep);
    point.set(Math.sin(yaw), Math.tan(elevation), Math.cos(yaw)).normalize();
    orient.setFromUnitVectors(up, point);
    correction
      .copy(upper.quaternion)
      .multiply(arm.upper.quaternion)
      .multiply(arm.lower.quaternion)
      .invert()
      .multiply(orient);
    arm.weapon.quaternion.slerp(correction, push);
  }
  function descendants(actor, bone) {
    return actor.userData.hitSurface.parts.filter(({ joint }) => {
      for (let n = joint; n; n = n.parent) if (n === bone) return true;
      return false;
    });
  }
  // Project a conservative box first for the rigid arms and greaves
  // of ordinary guards. Flexible bows, dents, cloth and other actors
  // still use the full contact scan without a cache.
  const boxes = new WeakMap();
  function above(parts, ground) {
    for (const { joint, p } of parts) {
      let box = boxes.get(p);
      if (!box) boxes.set(p, (box = new Art.T.Box3().setFromArray(p)));
      const m = joint.matrixWorld.elements;
      const x = m[1] < 0 ? box.max.x : box.min.x,
        y = m[5] < 0 ? box.max.y : box.min.y,
        z = m[9] < 0 ? box.max.z : box.min.z;
      if (x * m[1] + y * m[5] + z * m[9] + m[13] < ground + 1e-6) return false;
    }
    return true;
  }
  function stopAtGround(actor, bone, ground = 0.009) {
    const parts = (bone.userData.sole ??= descendants(actor, bone));
    bone.updateWorldMatrix(true, true);
    const u = actor.userData;
    if (u.champion === false && u.hilt && !u.hitSurface.wear && !u.hitSurface.flexBow && above(parts, ground))
      return;
    if (support(parts) < ground) restLimb(bone, parts, ground, 1);
  }
  return { sample, person, handShock, transfer, arc, stagger, settle, support, edge, hinge, stopAtGround };
})();
