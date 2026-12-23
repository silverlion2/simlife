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
  function sample(actor, u, mass = 1) {
    const impact = u.reaction;
    const fall = u.fall || 0;
    const dead = fall > 0;
    const age = dead ? Math.min(1, fall * 2.94) : impact ? 1 - impact.life / impact.span : 1;
    const peak = Math.pow(Math.max(0, 1 - age), 1.39);
    const force = (impact?.hit.force || 0.71) / mass;
    // Metal snaps back quickly and rebounds once. Cloth, hair, jaw and
    // the end of the weapon travel further than the centre of mass.
    const recoil = peak * (0.63 + 0.89 * Math.sin(age * 6.87)) * force;
    actor.userData.lightPulse = impact ? peak * peak * Math.min(0.76, 0.381 * impact.hit.force) : 0;
    if (!impact && !dead) return rest;
    const h = impact?.hit;
    actor.userData.flashHue = h?.defender ? [1, 0.156, 0.079] : hues[h?.school || 0];
    return {
      along: recoil * (h?.forward ?? -1),
      side: recoil * (h?.side || 0),
      twist: recoil * (h?.yaw || 1),
      k: recoil,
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
    const exposed = 0.133 * smooth(u.breach / 0.31);
    return exposed + (1 - exposed) * lift * brace;
  }
  function person(actor, u, body, upper, head, legs, arms, p) {
    const m = sample(actor, u, p.boss ? 1.68 : p.hero ? 1.51 : 1);
    if (u.wind) {
      const q = smooth((1 - u.wind.t / u.wind.max) * 1.41);
      upper.rotation.y -= 0.576 * q;
      upper.rotation.x -= 0.119 * q;
      head.rotation.y += 0.42 * q;
      arms[0].upper.rotation.x -= q * 1.266;
      arms[0].upper.rotation.z -= q * 0.65;
      arms[0].lower.rotation.x -= q * 0.417;
      arms[0].weapon.rotation.z += q * 0.541;
      arms[1].upper.rotation.x -= q * 0.32;
      body.position.y -= q * 0.1;
      for (const l of legs) {
        l.thigh.rotation.x -= 0.214 * q;
        l.shin.rotation.x += 0.412 * q;
      }
    }
    if (u.action && u.action.id < 3) technique(u.action, body, upper, head, legs, arms);
    if (m === rest && !(u.breach > 0)) return;
    const buckle = stagger(u) * (p.boss ? 0.32 : 0.79);
    const { along, side, twist, k, collapse, fall, sink } = m;
    upper.rotation.x += along * 0.214 + buckle * 0.484;
    upper.rotation.z += -side * 0.341 + twist * 0.101 + buckle * 0.105;
    upper.rotation.y += twist * 0.378;
    head.rotation.y += twist * 0.257;
    head.rotation.x += along * 0.235 + buckle * 0.329;
    head.rotation.z = -side * 0.142;
    body.position.y -= 0.075 * k + 0.146 * buckle;
    for (let j = 0; j < 2; j++) {
      const d = j ? 1 : -1,
        { thigh, shin } = legs[j],
        arm = arms[j];
      if (!p.pole) {
        arm.upper.rotation.z += d * (k * 0.359 + buckle * 0.18);
        arm.upper.rotation.x += along * 0.253 + twist * d * 0.298 + buckle * 0.42;
        arm.lower.rotation.x += k * 0.335 + buckle * 0.43;
        arm.weapon.rotation.z += d * 0.137 * k;
      }
      thigh.rotation.x -= k * (0.111 + d * 0.113) + buckle * 0.391;
      shin.rotation.x += k * (0.194 + d * 0.153) + buckle * 0.54;
    }
    if (!u.fall) return;
    const h = u.reaction?.hit;
    const tilt = Math.max(-1, Math.min(1, h?.side || 0.22));
    const backwards = (h?.forward ?? -1) <= 0;
    // First one knee gives, then the hips drop. The upper body finally
    // rolls against the ground. The body settles before sinking into ash.
    const angle = (backwards ? -1 : 1) * (1.316 - 0.391 * Math.abs(tilt));
    const restOnGround = 0.172 * Math.sin(Math.PI * fall);
    const sinkHeight = 2.6 * sink;
    body.position.y -= collapse * 0.374 + fall * 0.126 + sinkHeight;
    body.position.z = (backwards ? -1 : 1) * (0.37 * collapse + 0.16 * fall);
    body.rotation.x = angle * fall;
    body.rotation.z = -tilt * 0.978 * fall;
    upper.rotation.x += (backwards ? 0.68 : 0.143) * (collapse - fall) + angle * fall * 0.133;
    upper.rotation.z += 0.173 * collapse;
    upper.rotation.y -= 0.291 * collapse;
    head.rotation.x += 0.317 * collapse;
    legs.forEach((l, i) => {
      const side = i ? 1 : -1;
      l.thigh.rotation.x -= collapse * (i ? 0.973 : 0.48) - (backwards ? -0.56 : 0.46) * fall;
      l.shin.rotation.x += collapse * (i ? 1.73 : 0.891) - fall * (i ? 0.79 : 0.41);
      l.thigh.rotation.z += side * (0.29 * fall + 0.095 * collapse);
      if (p.pole) return;
      const arm = arms[i];
      arm.upper.rotation.z += side * (0.816 * collapse - 0.579 * fall);
      arm.upper.rotation.x += collapse * 0.4 + restOnGround;
      arm.lower.rotation.x += fall * 0.814;
    });
    body.position.y += 0.699 * fall + 0.151 * restOnGround;
    const shade = actor.children.find((o) => o.material?.map === Art.contact);
    if (shade) shade.material.opacity = 0.73 * (1 - sink);
  }
  const { Vector3, Quaternion } = Art.T;
  const up = new Vector3(0, 1, 0),
    point = new Vector3(),
    orient = new Quaternion(),
    correction = new Quaternion();
  // Brace through the left leg and shoulder. The shield stays vertical as
  // the elbow bends. During a wind-up the point tracks a fixed direction in
  // actor space, independent of chest twist, run cycle and weapon finish.
  function technique(a, body, upper, head, legs, arms) {
    const [main, off] = arms;
    const brace =
      a.recoil > 0
        ? smooth(a.recoil * 1.46)
        : Math.min(smooth(a.guard * 4.31), 0.39 + 0.61 * smooth((1 - a.guard) * 8.1));
    const recover = smooth(a.strike * 2);
    const draw = a.held ? 0.18 + 0.82 * smooth(a.weight * 1.48) : 0;
    const slam = a.id === 2;
    const cut = a.id === 1;
    const impact = a.strike > 0 ? Math.sin(Math.PI * smooth((1 - a.strike) * 1.8)) : 0;
    const load = (slam ? 0.64 : 0.78) * draw + (slam ? 0.43 : 0.24) * recover + 0.83 * brace;
    const turn = -(cut ? 1.04 : slam ? 0.33 : 0.67) * draw - 0.64 * brace + impact * (cut ? 0.86 : 0.321);
    body.position.y -= 0.119 * load + 0.082 * impact;
    upper.rotation.y += turn;
    upper.rotation.x += (slam ? -0.241 : 0.141) * draw + 0.16 * brace - 0.337 * (a.recoil || 0) ** 3;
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
    if (draw) {
      main.upper.rotation.x += (slam ? -2.095 : cut ? 0.198 : 0.459) * draw;
      main.upper.rotation.z -= (slam ? 0.184 : cut ? 1.09 : 0.576) * draw;
      main.lower.rotation.x -= (slam ? 0.081 : 0.4) * draw;
      off.upper.rotation.x -= 0.56 * draw;
      off.weapon.rotation.x += 0.53 * draw;
      off.upper.rotation.z += 0.14 * draw;
      if (slam) point.set(-0.216, 0.417, -0.955);
      else if (cut) point.set(-0.89, 0.26, -0.603);
      else point.set(0.138, 0.189, 0.992);
      orient.setFromUnitVectors(up, point.normalize());
      correction
        .copy(upper.quaternion)
        .multiply(main.upper.quaternion)
        .multiply(main.lower.quaternion)
        .invert()
        .multiply(orient);
      main.weapon.quaternion.slerp(correction, draw);
    }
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
  return { sample, person, arc, stagger };
})();
