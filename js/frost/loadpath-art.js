"use strict";
// Interruption on the shared humanoid rig. Keep the last *shown* windup,
// including any late blade or orb constraint. Resolve the next pose from
// the interruption clock rather than chasing it over render frames.
Art.loadpath = (() => {
  const { T } = Art;
  const q = () => new T.Quaternion();
  const v = () => new T.Vector3();
  const ease = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
  function limb(x = 0, y = 0, z = 0) {
    return { old: q(), reference: q().setFromEuler(new T.Euler(x, y, z)) };
  }
  function frame(caster) {
    return {
      upper: limb(),
      head: limb(),
      hips: v(),
      chest: v(),
      // Rest axes put the arc on the same side of the shoulder even
      // when a slow draw misses several ticks of the initial impulse.
      arms: [-1, 1].map((d) => ({
        shoulder: limb(0.13 - (caster && d < 0 ? 0.341 : 0), 0.082 - d * 0.067, d * 0.163),
        elbow: limb(-1.074),
        edge: limb(caster ? 0.12 : d > 0 ? -0.08 : 1.32, d > 0 ? 0.26 : 0.073),
      })),
    };
  }
  const relative = q(),
    active = q(),
    hand = q(),
    delta = q();
  // Interpolate through the hemisphere of the low guard. Using the
  // instantaneous target as reference can reverse the arc as a half
  // turn changes sign during a heavy recoil.
  function turn(source, target, at) {
    if (at >= 1) return;
    if (at <= 0) {
      target.copy(source.old);
      return;
    }
    relative.copy(source.old).invert().multiply(target);
    const sign = target.dot(source.reference) * source.old.dot(source.reference) < 0 ? -1 : 1;
    const s = Math.hypot(relative.x, relative.y, relative.z);
    if (s < 1e-7) return;
    const t = Math.atan2(s, sign * relative.w) * at;
    const k = (sign * Math.sin(t)) / s;
    delta.set(relative.x * k, relative.y * k, relative.z * k, Math.cos(t));
    target.copy(source.old).multiply(delta);
  }
  const sourceAxis = v(),
    targetAxis = v();
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const shaftBasis = q(),
    tiltBasis = q(),
    rollBasis = q();
  const yAxis = new T.Vector3(0, 1, 0),
    xAxis = new T.Vector3(1, 0, 0);
  function basis(yaw, tilt) {
    return shaftBasis.setFromAxisAngle(yAxis, yaw).multiply(tiltBasis.setFromAxisAngle(xAxis, tilt));
  }
  function twist(hand, yaw, tilt) {
    const spin = basis(yaw, tilt).invert().multiply(hand);
    return 2 * Math.atan2(spin.y, spin.w);
  }
  function carryShaft(link, rotation, progress, first, caster) {
    sourceAxis.copy(yAxis).applyQuaternion(link.old);
    targetAxis.copy(yAxis).applyQuaternion(rotation);
    const from = Math.hypot(sourceAxis.x, sourceAxis.z);
    const to = Math.hypot(targetAxis.x, targetAxis.z);
    if (first) link.shaft = from > 0.214;
    if (!link.shaft) {
      turn(link, rotation, progress);
      return;
    }
    // Going around the shoulder keeps the lower end clear. Resolve
    // wrist roll separately so a wide swing does not twist the grip
    // through a half turn as the pole passes the outside of the body.
    const a = Math.atan2(sourceAxis.x, sourceAxis.z);
    const b = 0.173 + wrap(Math.atan2(targetAxis.x, targetAxis.z) - 0.173) * ease(to / 0.468);
    const i = Math.atan2(from, sourceAxis.y),
      j = Math.atan2(to, targetAxis.y);
    const u = twist(link.old, a, i),
      v = twist(rotation, b, j);
    if (first) {
      // Choose the side around the authored low guard. The destination
      // already moves when the first draw follows several physics ticks.
      link.yaw = wrap((caster ? 0.07 : -0.64) - a);
      link.roll = wrap((caster ? 0.08 : 0.47) - u);
    }
    if (progress <= 0) {
      rotation.copy(link.old);
      return;
    }
    if (progress >= 1) return;
    const yaw = a + (link.yaw + wrap(b - a - link.yaw)) * progress;
    const tilt = i + (j - i) * progress;
    const roll = u + (link.roll + wrap(v - u - link.roll)) * progress;
    rotation.copy(basis(yaw, tilt)).multiply(rollBasis.setFromAxisAngle(yAxis, roll));
  }
  function wind(state, age, body, upper, head, arms) {
    const start = state.start;
    const first = !state.hit;
    state.hit = true;
    const chest = ease(age / 0.214);
    const reach = ease((age - 0.003) / 0.253);
    const release = ease((age - 0.007) / 0.292);
    body.position.lerp(start.hips, 1 - chest);
    upper.position.lerp(start.chest, 1 - chest);
    active.copy(upper.quaternion);
    turn(start.upper, upper.quaternion, chest);
    turn(start.head, head.quaternion, ease(age / 0.138));
    for (let i = 0; i < 2; i++) {
      const joint = start.arms[i],
        arm = arms[i];
      const shoulder = arm.upper.quaternion,
        elbow = arm.lower.quaternion,
        grip = arm.weapon.quaternion;
      // Blend the carried steel in the chest's parent space. The wrist
      // must counter-rotate as the shoulder folds and elbow opens.
      hand.copy(active).multiply(shoulder).multiply(elbow).multiply(grip);
      if (i === 0) carryShaft(joint.edge, hand, release, first, state.caster);
      else turn(joint.edge, hand, release);
      shoulder.premultiply(active);
      turn(joint.shoulder, shoulder, reach);
      shoulder.premultiply(delta.copy(upper.quaternion).invert());
      turn(joint.elbow, elbow, ease((age - 0.009) / 0.229));
      grip.copy(upper.quaternion).multiply(shoulder).multiply(elbow).invert().multiply(hand);
    }
  }
  const tip = v(),
    shaft = v(),
    wrist = v(),
    hinge = q(),
    elbow = v(),
    parent = q(),
    palm = v();
  // Fit the two ends of the staff to the floor before the generic
  // elbow constraint. Keep room for the crown first, then roll the
  // staff away from vertical as the ferrule takes up its weight.
  function braceStaff(actor, arm, a, age) {
    const weapon = arm.weapon;
    weapon.getWorldPosition(wrist);
    weapon.getWorldQuaternion(hand);
    const scale = actor.scale.y;
    shaft.copy(yAxis).applyQuaternion(hand);
    const clearance = 0.026 + Math.max(0.367 - 1.6 * shaft.y, 1.165 * shaft.y) * scale;
    const floor = Math.max(0.399 * scale, Math.min(clearance, wrist.y + 0.129 * scale));
    if (wrist.y < floor) {
      arm.lower.getWorldPosition(elbow);
      palm.subVectors(wrist, elbow);
      const distance = palm.length();
      const y = Math.min(0.99, (floor - elbow.y) / distance);
      const h = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = Math.atan2(palm.x, palm.z);
      tip.set(h * Math.sin(angle), y, h * Math.cos(angle));
      delta.setFromUnitVectors(palm.normalize(), tip);
      arm.upper.getWorldQuaternion(parent);
      arm.lower.getWorldQuaternion(hinge);
      arm.lower.quaternion.copy(parent).invert().multiply(delta).multiply(hinge);
      arm.lower.getWorldQuaternion(hinge);
      weapon.quaternion.copy(hinge).invert().multiply(hand);
      weapon.getWorldPosition(wrist);
    }
    // The ferrule is 1.165 m below the grip. The furthest antler
    // sits within 0.367 m of the shaft, up to 1.6 m above the grip.
    const ceiling = (wrist.y - 0.026) / (1.165 * scale);
    const margin = 0.296 * ease(age / 0.066);
    const curve = Math.max(0, margin - Math.abs(ceiling - shaft.y));
    const adjust = (curve * curve) / (4 * margin || 1);
    const y = Math.max(
      (0.367 * scale + 0.027 - wrist.y) / (1.6 * scale),
      Math.min(shaft.y, ceiling) - adjust,
    );
    if (Math.abs(shaft.y - y) < 1e-6) return;
    const x = shaft.x,
      z = shaft.z;
    const h = Math.hypot(x, z),
      n = Math.sqrt(Math.max(0, 1 - y * y));
    const prefer = a + 0.336;
    const follow = Math.min(1, h / Math.max(n, 0.001));
    const yaw = prefer + wrap(Math.atan2(x, z) - prefer) * follow;
    tip.set(n * Math.sin(yaw), y, n * Math.cos(yaw));
    delta.setFromUnitVectors(shaft, tip);
    arm.lower.getWorldQuaternion(hinge);
    weapon.quaternion.copy(hinge).invert().multiply(delta).multiply(hand);
  }
  function bind(actor, body, upper, head, arms, p) {
    let state = null,
      stunned = null;
    // A second strike during a stun replaces the old response. Preserve
    // the last visible torso and arm pose at that contact, then yield to
    // the new impulse by its own age. No render-time filter or changes
    // to the spring velocity, foot targets or the damage clock.
    function restPose(joints) {
      return { body: v(), chest: v(), rotation: joints.map(q) };
    }
    function follow(u, remaining) {
      const hit = u.reaction;
      const age = hit ? hit.span - hit.life : 0;
      if (stunned?.owner !== u) {
        const joints = [upper, head, ...arms.flatMap((a) => [a.upper, a.lower, a.weapon])];
        stunned = { owner: u, hit, span: 0, joints, from: null, last: restPose(joints) };
      }
      const r = stunned;
      if (r.hit !== hit) {
        r.hit = hit;
        r.span = hit ? Math.min(0.112, remaining + age) : 0;
        if (age < r.span) {
          const source = r.last;
          r.last = r.from || restPose(r.joints);
          r.from = source;
        }
      }
      if (age < r.span) {
        const k = 1 - ease(age / r.span);
        body.position.lerp(r.from.body, k);
        upper.position.lerp(r.from.chest, k);
        for (let i = 0; i < r.joints.length; i++) r.joints[i].quaternion.slerp(r.from.rotation[i], k);
      }
      r.last.body.copy(body.position);
      r.last.chest.copy(upper.position);
      for (let i = 0; i < r.joints.length; i++) r.last.rotation[i].copy(r.joints[i].quaternion);
    }
    function keep(u) {
      // Render-only cache per actor. A previously killed, hidden or
      // replaced actor cannot transfer its wind to a new opponent.
      if (p.hero || p.boss || u.fall || u.hp <= 0) return;
      // Breaking the herald's guard stops the axe at a distance.
      // Remember the active order even when its leader received no hit.
      const band = u.charging && FrostWarband.role(u);
      const command = band?.leader === u && (band.phase === "run" || band.phase === "hammer");
      if (!u.wind && !command) return;
      state ??= { start: frame(p.mage), caster: p.mage };
      state.owner = u;
      state.command = command;
      state.hit = false;
      const r = state.start;
      r.hips.copy(body.position);
      r.chest.copy(upper.position);
      r.upper.old.copy(upper.quaternion);
      r.head.old.copy(head.quaternion);
      for (let i = 0; i < 2; i++) {
        const arm = arms[i],
          link = r.arms[i];
        link.shoulder.old.copy(upper.quaternion).multiply(arm.upper.quaternion);
        link.elbow.old.copy(arm.lower.quaternion);
        link.edge.old.copy(link.shoulder.old).multiply(link.elbow.old).multiply(arm.weapon.quaternion);
      }
    }
    function take(u, fixed) {
      // An order fixes the orb or weapon to a telegraphed lane. The
      // three lords also have mechanisms with their own world targets.
      if (u.wind || u.charging) {
        if (u.fall || u.hp <= 0) state = null;
        stunned = null;
        return;
      }
      if (p.boss && typeof FrostRegalia !== "undefined" && FrostRegalia.running(FrostRegalia.read(u))) return;
      const free =
        !fixed &&
        !actor.userData.bind &&
        !u.fall &&
        !u.spell &&
        !u.cut &&
        !u.change &&
        !u.action &&
        !(u.castTime > 0 || u.swing > 0 || u.dash > 0 || u.buckler?.lift > 0);
      let interrupted = 0;
      if (state) {
        // A breach owns a 510 ms timer. A deflection or friendly shot
        // can also stop a windup before the guard is actually broken.
        // In that case fit the recovery to the remaining stun instead.
        const cancelled = state.command && FrostWarband.role(u)?.phase === "broken";
        if (!state.hit) {
          state.broken = u.staggered > 0 && (cancelled || !!u.reaction?.hit?.broken);
          state.span = state.broken ? 0.51 : u.stun + (u.reaction ? u.reaction.span - u.reaction.life : 0);
        }
        const age = state.span - (state.broken ? u.staggered : u.stun);
        const phase = (age * 0.299) / Math.min(0.299, state.span);
        if (
          free &&
          state.owner === u &&
          u.stun > 0 &&
          phase >= 0 &&
          phase < 0.299 &&
          (state.hit || u.reaction?.hit || cancelled)
        ) {
          wind(state, phase, body, upper, head, arms);
          interrupted = phase;
        } else state = null;
      }
      if (!free) {
        stunned = null;
        return;
      }
      if (u.flex && u.reaction) carry(u);
      if (p.mage && u.stun > 0 && u.hp > 0 && (!state || interrupted > 0))
        braceStaff(actor, arms[0], u.angle, state ? interrupted : 0.51);
      // The herald may be struck again in the middle of lowering the
      // staff. Preserve the preceding recoil only until the return ends.
      const left =
        !p.hero && !p.boss && !p.knell && u.hp > 0 ? Math.max(u.stun || 0, FrostWarband.recovery(u)) : 0;
      if (left > 0) follow(u, left);
      else stunned = null;
    }
    function carry(u) {
      const mark = actor.userData.contactMarks?.get(u.reaction.hit?.point);
      const hit = FrostLoadpath.support(u.reaction, u.angle || 0, actor.scale.y, mark);
      if (!hit) return;
      body.position.x += hit.x;
      body.position.y += hit.y;
      body.position.z += hit.z;
      // Bring the hip over the supporting leg. Let the existing ankle
      // solver keep each planted sole on the floor as the pelvis drops.
      let support = null;
      let farthest = 0;
      for (const foot of actor.userData.footsteps.state.feet) {
        if (!foot.down) continue;
        // Do not put weight back on a struck leg. Only a planted
        // opposite boot can take it. Never drag a raised one down.
        if (hit.unload) {
          if (foot.d !== hit.unload) {
            support = foot;
            farthest = 0.496;
          }
          continue;
        }
        const along = foot.x * hit.side + foot.z * hit.ahead;
        if (along > farthest) {
          farthest = along;
          support = foot;
        }
      }
      if (support) {
        const transfer = Math.min(0.194, hit.brace * farthest * 0.443);
        body.position.x += (support.x - body.position.x) * transfer;
        body.position.z += (support.z - body.position.z) * transfer;
      }
      upper.rotation.x += hit.pitch;
      upper.rotation.y += hit.yaw;
      upper.rotation.z += hit.roll;
      head.rotation.x -= 0.453 * hit.pitch;
      head.rotation.y -= 0.316 * hit.yaw;
      head.rotation.z -= 0.549 * hit.roll;
    }
    return { take, keep };
  }
  return { bind };
})();
