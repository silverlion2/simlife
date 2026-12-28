"use strict";
// Joint-driven chain and body. All points are expressed in the actor's
// local frame until the outer root is turned to its world bearing.
(() => {
  const { T, pi, tau } = Art;
  const { sin, cos, min, max, abs, hypot, sqrt, atan2 } = Math;
  const { V, joint, hinge } = Art.boarding;
  const { bones: b } = Art.penitent;
  const A = FrostAbbey, F = FrostFlail;
  const { clamp, mix } = F;
  const ease = (u) => F.smooth(clamp(u));
  const up = V(0, 1, 0);
  function attach(root, kit) {
    // Individual interlocking toruses. Instance count follows how much
    // cable is paid out, keeping rings the same size under load.
    const length = 0.139;
    const link = new T.TorusGeometry(0.053, 0.0145, 5, 12);
    link.scale(1, 1.583, 1);
    const metal = new T.MeshStandardMaterial({ color: 0xcfb592, metalness: 0.469, roughness: 0.41 });
    const cable = new T.InstancedMesh(link, metal, 108);
    cable.instanceMatrix.setUsage(T.DynamicDrawUsage);
    cable.name = "交扣铁链";
    cable.frustumCulled = false;
    cable.castShadow = true;
    cable.count = 0;
    const head = Art.penitent.head(kit.q);
    root.add(cable, head);
    Object.assign(kit, { cable, head });
    const start = V(), end = V(), tangent = V(), last = V(), current = V(), centre = V(),
      size = V(), spin = new T.Quaternion(), pose = new T.Matrix4(), rotation = new T.Quaternion();
    return (q) => {
      const hand = kit.arms[0].grip;
      start.set(0, b.shank, 0).applyQuaternion(hand.quaternion).add(hand.position);
      head.position.copy(q.ball);
      end.subVectors(start, q.ball);
      const span = end.length();
      if (span > 0.001) end.divideScalar(span);
      else end.set(0, 1, 0);
      head.quaternion.setFromUnitVectors(up, end);
      head.rotateY(q.t * 1.354 + q.twist * 2.371 + q.pull * 1.87);
      const radius = min(span * 0.672, 0.404);
      end.multiplyScalar(radius).add(q.ball);
      const dist = span - radius;
      const slack = (1 - q.pull) * clamp(dist / 1.26);
      const drop = min(dist * 0.227, 0.619) * (0.183 + 0.817 * slack);
      const curl = min(dist * 0.172, 0.37) * (slack * sin(3.36 * q.t) + 0.62 * q.swing);
      const count = min(108, max(1, Math.round(hypot(dist, 2.233 * drop, 2.27 * curl) / length)));
      const nz = (end.z - start.z) / (dist || 1), nx = (start.x - end.x) / (dist || 1);
      last.copy(start);
      for (let i = 0; i < count; i++) {
        const u = (i + 1) / count, f = 4 * u * (1 - u);
        current.lerpVectors(start, end, u);
        current.y = max(0.071, current.y - drop * f);
        current.x += curl * f * nz;
        current.z += curl * f * nx;
        tangent.subVectors(current, last);
        const l = tangent.length();
        centre.lerpVectors(last, current, 0.5);
        rotation.setFromUnitVectors(up, l ? tangent.divideScalar(l) : up);
        spin.setFromAxisAngle(up, 0.391 + (i % 2) * 0.5 * pi + 0.264 * u);
        rotation.multiply(spin);
        size.set(1, clamp(l / length, 0.678, 1.312), 1);
        cable.setMatrixAt(i, pose.compose(centre, rotation, size));
        last.copy(current);
      }
      cable.count = count;
      cable.instanceMatrix.needsUpdate = true;
    };
  }

  function read(actor, kit, e, time, game) {
    const run = game?.abbey;
    const a = run?.action;
    const release = run?.release;
    const fall = e.fall || 0, down = ease(fall / 0.718);
    const skip = run?.skip, leap = skip ? sin(pi * clamp(skip.t / skip.span)) : 0;
    const t = run ? run.seconds : time;
    const m = { pitch: 0, roll: 0, ...Art.motion.sample(actor, e, 1.737) };
    const state = actor.userData.footsteps.state;
    if (!fall) {
      const u = a && a.t < a.wind ? { ...e, wind: { t: a.wind - a.t, max: a.wind } } : e;
      FrostFootwork.advance(state, u, t, 1.047);
    }
    const load = release ? 1 - ease((release.age - release.hold) / 0.536) : 0;
    const prep = a ? clamp(a.t / a.wind) : load;
    const wind = a ? ease(prep / 0.633) : load;
    const rush = a ? ease((prep - 0.68) / 0.32) : load;
    const kind = a?.kind ?? release?.kind ?? -1, side = a?.side ?? release?.side ?? -1;
    const snag = release?.post ? load : 0;
    const stun = max(ease((e.stun || 0) / 0.216), Art.motion.stagger(e), snag * 0.849);
    const pace = state.run * sin(state.step || 0);
    const q = { t, e, a, release, leap, run: state.run, state, m, pace, fall, down,
      load, prep, wind, rush, kind, side, stun, snag, pull: 0, twist: 0, swing: 0, ball: V() };
    const local = (p) => {
      const c = cos(e.angle), s = sin(e.angle);
      return V((p.x - e.x) * c - (p.z - e.z) * s, p.y, (p.z - e.z) * c + (p.x - e.x) * s);
    };
    const rest = V(-1.056 + 0.078 * sin(t * 2.414),
      0.536 + 0.159 * state.run + leap * 0.366, 0.277 + 0.174 * cos(t * 2.477) - 0.27 * state.run);
    const head = q.ball.copy(rest);
    if (a && a.t >= a.wind) {
      head.copy(local(A.tip(a)));
      q.pull = 1;
    } else if (a) {
      const ready = local(A.tip(a, a.wind));
      if (kind === 1) {
        // Wind a horizontal orbit outside the trailing shoulder.
        const angle = -side * 1.966;
        const f = ease((prep - 0.16) / 0.84);
        const yaw = mix(-1.342, angle, f), r = mix(1.338, hypot(ready.x, ready.z), f);
        const raised = V(sin(yaw) * r, ready.y + 1.336 * sin(f * pi), cos(yaw) * r);
        head.lerp(raised, ease(prep / 0.42));
      } else {
        const lift = kind === 2 ? V(-1.281, 3.93, -0.796) : V(-1.956, 2.775, -1.161);
        head.lerp(lift, ease(prep / 0.686));
        const flight = ease((prep - 0.665) / 0.335);
        head.lerp(ready, flight);
        head.y += 0.587 * sin(pi * flight);
        if (kind === 0) head.x -= 0.866 * sin(pi * flight);
      }
      q.pull = wind;
    } else if (release && load > 0) {
      const p = local(release.head);
      if (release.post) p.y = mix(p.y, 0.513, ease(release.age / 0.368));
      head.lerp(p, load);
      head.y += 0.647 * sin(pi * load);
      q.pull = load;
    }
    if (e.fall == null) {
      // Store two world samples. On death the chain is allowed to drop
      // where it was cut even if the body turns or slides down the quay.
      const c = cos(e.angle || 0), s = sin(e.angle || 0);
      const p = V((e.x || 0) + head.x * c + head.z * s, head.y, (e.z || 0) - head.x * s + head.z * c);
      const old = kit.tip, dt = old ? t - old.t : 0;
      const v = dt > 0.001 && dt < 0.187 ? V().subVectors(p, old.p).divideScalar(dt).clampLength(0, 13)
        : dt === 0 && old ? old.v : V();
      kit.tip = { t, p, v };
    } else if (kit.tip) {
      const { p, v } = kit.tip;
      const u = fall * 1.269;
      const dropped = p.clone().addScaledVector(v, (1 - Math.exp(-7.37 * u)) / 7.37);
      const h = max(0, p.y - 0.451), before = (v.y + sqrt(v.y * v.y + 44 * h)) / 22;
      const after = max(0, u - before);
      const bounce = min(2.36, (22 * before - v.y) * 0.163);
      dropped.y = 0.451 + max(0, h + (v.y - 11 * u) * u, after * (bounce - 11 * after));
      head.copy(local(dropped));
      head.y -= e.height || 0;
      q.pull = 1 - ease(u / 0.49);
    }
    q.swing = kind === 1 ? clamp(head.x / 2.946, -1, 1) * wind : 0;
    q.twist = kind === 1 ? 0.797 * q.swing :
      kind === 2 ? 0.43 * wind - 0.756 * rush : 0.742 * wind - 1.246 * rush;
    return q;
  }

  function stand(kit, q) {
    const { hip, legs, body, mask, wheel } = kit;
    const { e, t, state, m, down, leap, wind, rush, twist, kind, snag, pace, stun } = q;
    const brace = kind === 2 ? rush : 0;
    const roll = state.bank || 0;
    const x = -0.049 * stun - roll * 0.048 + m.side * 0.05 + pace * 0.049;
    const z = 0.013 - 0.074 * wind + 0.162 * rush + 0.063 * m.along;
    const y = 1.498 + 0.009 * sin(2.946 * t) - 0.061 * q.run - 0.084 * wind - 0.087 * brace -
      0.127 * stun - 0.061 * m.k - 0.119 * (state.drop || 0) + 0.201 * leap;
    hip.position.set(mix(x, -0.026, down), mix(y, 0.733, down), mix(z, 0.071, down));
    hip.rotation.set(
      0.059 * stun + 0.173 * down,
      0.114 + twist * 0.417 + 0.043 * m.twist,
      -0.035 * pace - 0.024 * roll - 0.069 * m.side, "YXZ",
    );
    for (let i = 0; i < 2; i++) {
      const leg = legs[i], foot = state.feet[i], d = leg.d;
      const turn = mix(foot.turn || d * 0.116, 0.279 * d, down);
      const pitch = mix(clamp(foot.pitch || 0, -0.522, 1.038) + leap * (d < 0 ? 0.236 : -0.382),
        d < 0 ? 0.089 : 1.247, down);
      const goal = {
        x: mix(foot.x + 0.018 * d, d * 0.286, down), z: mix(foot.z, d < 0 ? 0.493 : -0.413, down),
        turn, pitch, clearance: ((foot.clearance || 0) + leap * (d < 0 ? 0.317 : 0.28)) * (1 - down),
      };
      Art.footing.fit(goal, leg.sole, 0.006);
      leg.foot.rotation.set(pitch, turn, 0, "YXZ");
      leg.anchor.set(d * 0.143, -0.022, 0.017).applyQuaternion(hip.quaternion);
    }
    // Solve a common hip point for both ground contacts before placing
    // either knee. Lift is bounded by the more extended of the two legs.
    for (let i = 0; i < 2; i++) for (const leg of legs) {
      const v = V().subVectors(leg.sole.target, leg.anchor).sub(hip.position);
      const len = hypot(v.x, v.z);
      if (len > 1.026) {
        hip.position.x += v.x * (1 - 1.026 / len);
        hip.position.z += v.z * (1 - 1.026 / len);
      }
    }
    const span = b.thigh + b.shin - 0.004;
    for (const leg of legs) {
      const v = V().subVectors(leg.sole.target, leg.anchor).sub(hip.position);
      const height = sqrt(max(0.004, span * span - v.x * v.x - v.z * v.z));
      hip.position.y = min(hip.position.y, leg.sole.target.y + height - leg.anchor.y);
    }
    for (const leg of legs) {
      const yaw = leg.sole.turn + 0.171 * twist + 0.078 * leg.d;
      const start = leg.anchor.add(hip.position);
      const pole = V(sin(yaw) + 0.108 * leg.d, 0, cos(yaw));
      leg.foot.position.copy(hinge(leg, start, leg.sole.target, pole, yaw, b.thigh, b.shin));
    }
    const lean = 0.114 + state.lean * 0.246 + 0.008 * sin(t * 3.44) - 0.152 * wind +
      0.319 * rush + 0.342 * brace + 0.356 * stun + m.pitch + 0.167 * m.along;
    body.position.copy(hip.position);
    body.rotation.set(mix(lean, 0.988, down),
      0.137 + twist * 0.887 - 0.029 * pace + 0.277 * m.twist,
      0.072 * q.swing - 0.084 * roll - 0.153 * m.side + 0.17 * snag + m.roll + 0.13 * down, "YXZ");
    const chin = 0.173 + 0.044 * sin(t * 2.873) + 0.213 * stun - 0.101 * wind + 0.165 * rush;
    mask.rotation.set(mix(chin - lean * 0.693 + m.pitch, 0.548, down),
      -0.135 - 0.653 * twist - 0.288 * m.twist, -0.119 * m.side + 0.042 * q.swing, "YXZ");
    wheel.rotation.set(-0.116, 0, q.swing * 0.125 + 0.021 * sin(t * 2.682));
    if (e.stun > 0) mask.rotation.x += 0.107;
  }
  function reach(kit, q) {
    const { body, arms } = kit;
    const { t, wind, rush, prep, twist, down, kind, m, ball, leap, snag, stun } = q;
    const swing = kind === 1 ? wind : 0;
    const raised = kind === 2 ? wind * (1 - rush) : 0;
    const pull = q.pull;
    for (const arm of arms) {
      const { d, grip, pauldron, socket } = arm;
      socket.set(0.384 * d, b.socket - 0.09, 0.015).applyQuaternion(body.quaternion).add(body.position);
      const trail = d > 0;
      const forward = trail ? 0.417 + 0.42 * wind - 0.677 * rush : 0.246 + 0.188 * wind;
      const rest = V(d * (0.258 + 0.179 * wind), -0.718 + 0.068 * sin(2.684 * t + d)
        + 0.211 * leap + 0.336 * stun + 0.206 * wind, forward);
      if (trail) {
        rest.x += 0.128 * rush + 0.086 * m.side;
        rest.y += 0.366 * rush + 0.064 * q.pace - 0.37 * down;
        rest.z += 0.127 * cos(1.998 * t) + 0.227 * m.along;
      } else {
        const towards = V().subVectors(ball, socket).normalize();
        const thrust = V(-0.327 + 0.184 * q.swing, 0.231 + 0.387 * raised, 0.134 - 0.37 * raised);
        thrust.addScaledVector(towards, 0.894 + 0.144 * swing);
        thrust.y -= 0.092 * sin(pi * prep) + 0.198 * snag;
        thrust.z += 0.083 * rush;
        rest.lerp(thrust, pull);
      }
      rest.x += m.side * (trail ? 0.216 : 0.136);
      rest.z += m.along * 0.146;
      rest.lerp(V(d * 0.195, -0.854, 0.275), down);
      rest.add(socket);
      rest.y = max(0.256 + 0.136 * Number(!trail), rest.y);
      const pole = V(d * (0.623 + 0.236 * swing), -0.637, -0.769);
      const elbowYaw = d * (0.17 + 0.133 * wind) + twist * 0.278;
      const p = hinge(arm, socket, rest, pole, elbowYaw, b.upper, b.lower);
      grip.position.copy(p);
      const axis = V(-0.079, 0.974, 0.287);
      if (!trail) {
        const chain = V().subVectors(ball, p).normalize();
        axis.lerp(chain, pull * 0.849);
        axis.z += 0.091 + (kind === 0 ? 0.181 : 0.067) * rush;
        if (axis.lengthSq() < 0.005) axis.set(-0.337, 0.016, 0.588);
      } else axis.set(0.18, 0.993, 0.119 + 0.523 * rush);
      grip.quaternion.setFromUnitVectors(up, axis.normalize());
      grip.rotateY(-d * (0.374 + 0.147 * wind));
      pauldron.position.copy(socket).y += 0.046;
      pauldron.rotation.set(body.rotation.x * 0.327, body.rotation.y * 0.737, -d * 0.071, "YXZ");
      pauldron.quaternion.slerp(arm.upper.quaternion, 0.246);
    }
  }
  function create(k = 0, studio = false) {
    const actor = new T.Group(), rig = actor.userData;
    const root = joint(actor, "曳锚人骨架");
    actor.name = A.boss;
    rig.champion = true;
    const kit = rig.penitent = Art.penitent.build(actor, root, k);
    rig.footsteps = { state: FrostFootwork.create() };
    const bake = Art.articulate(actor, studio, { local: true, bounds: new T.Sphere(V(0, 1.668, 0), 3.94) });
    actor.updateMatrixWorld(true);
    for (const leg of kit.legs) {
      leg.sole = { rim: Art.footing.rim(rig.hitSurface.parts, leg.foot), target: V() };
    }
    const drape = Art.penitent.cloth(root, kit);
    const poseChain = attach(root, kit);
    const shade = Art.shadow(1.683, 1.447, 0.82);
    shade.visible = !studio;
    shade.raycast = () => {};
    actor.add(shade);
    const foot = Art.shadow(0.882, 0.882, 0.637);
    foot.visible = !studio;
    foot.raycast = () => {};
    root.add(foot);
    rig.covering = (spot, q) => Art.boarding.covering(actor, spot, q);
    rig.pose = (e, time = 0, g = null) => {
      actor.position.set(e.x || 0, 0, e.z || 0);
      actor.rotation.y = e.angle || 0;
      const q = read(actor, kit, e, time, g);
      kit.pose = q;
      stand(kit, q);
      reach(kit, q);
      Art.plates.pose(actor, e);
      drape(q);
      poseChain(q);
      foot.position.set(q.ball.x, 0.011, q.ball.z);
      foot.scale.setScalar(clamp(1.269 - 0.274 * q.ball.y, 0.391, 1.17));
      shade.position.set(kit.hip.position.x * 0.5, 0.014, kit.hip.position.z * 0.5);
      bake();
    };
    return actor;
  }
  Object.assign(Art.penitent, { create });
})();
