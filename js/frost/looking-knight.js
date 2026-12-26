"use strict";
// Distance-controlled, two-handed sword. The keeper never controls the
// player's facing, movement or hit test. The action already recorded by
// the game drives the edge, then the bound hands, elbows and shoulders.
(() => {
  const { T, pi, tau } = Art,
    { sin, cos, sqrt, abs, min, max, hypot } = Math;
  const { V, hinge, ease } = Art.boarding;
  const F = FrostFacets,
    P = FrostPrism;
  const { clamp, wrap } = F;
  const mix = (a, b, u) => a + (b - a) * u;
  const { thigh, shin, upper: arm, lower: fore, grip, socket } = Art.backlight.bones;
  const handReach = arm + fore - 0.004;
  function read(actor, kit, e, time, g) {
    if (g?.prism?.owner === e) {
      kit.live = g.prism;
      kit.when = g.prism.age;
    }
    const p = kit.live;
    const fall = clamp(e.fall || 0),
      down = ease((fall - 0.034) / 0.514);
    const t = (p ? kit.when : time) + fall * 1.269;
    const prev = p?.previous;
    const clear = p?.host ? 0 : prev ? ease((t - prev.finished) / prev.span) : 1;
    const a = p?.host || prev?.a;
    const active = a && clear < 1;
    const release = active ? (1 - clear) * (1 - ease(fall / 0.183)) : 0;
    const action = active ? a.i : -1;
    const fan = action === 0 || action === 2,
      pierce = action === 1;
    const prep = active ? clamp(a.t / a.wind) : 0;
    const wind = ease(prep / 0.739) * release;
    const swing = active ? P.progress(a) : 0;
    const draw = ease((prep - 0.638) / 0.362);
    const headway = fan ? draw : ease((prep - 0.677 + swing * 0.672) / 0.72);
    const rush = headway * release;
    const arc = fan ? a.shape.turn * (2 * swing - 1) * a.shape.half : 0;
    const drift = fan ? arc - -0.129 * a.shape.turn * sin(pi * prep) : 0;
    const m = Art.motion.sample(actor, e, 1.423);
    const turn = e.turned ? ease((e.opening || 0) / 0.361) : 0;
    const stun =
      max(turn, ease((e.stun || 0) / 0.214), Art.motion.stagger(e)) * (1 - 0.847 * release) * (1 - down);
    const state = actor.userData.footsteps.state;
    if (!fall) {
      const unit = active && prep < 1 ? { ...e, wind: { t: a.wind - a.t, max: a.wind } } : e;
      FrostFootwork.advance(state, unit, t);
    } else {
      state.freeze = true;
      for (const f of state.feet) f.strike = 0;
    }
    const { run, step, bank, lean, drop } = state;
    return {
      p,
      a,
      e,
      t,
      fall,
      down,
      release,
      wind,
      draw,
      rush,
      headway,
      swing,
      action,
      arc,
      fan,
      pierce,
      prep,
      m,
      stun,
      state,
      pace: (step || 0) * (1 - down),
      run: (run || 0) * (1 - down),
      bank: bank || 0,
      lean: lean || 0,
      drop: drop || 0,
      twist: fan
        ? drift * (action === 2 ? 0.718 : 0.841) * wind
        : pierce
          ? (headway - 0.548) * 0.977 * wind
          : -0.541 * wind,
    };
  }
  function plant(kit, q) {
    const { e, t, state, m, down, twist, stun, wind, pierce, rush, run, pace, bank, drop } = q;
    const { hip, legs } = kit;
    const sway = sin(2.87 * t);
    const heavy = q.action === 2 ? wind : 0;
    const advance = rush * (pierce ? 0.297 : heavy ? 0.157 : 0.086);
    const z = -0.013 - 0.062 * wind + advance + 0.019 * run + 0.055 * m.along;
    const x = -0.067 * stun - 0.056 * bank + 0.049 * m.side + 0.033 * pace;
    const y =
      1.281 +
      0.009 * sway -
      0.053 * run -
      0.057 * wind -
      0.052 * heavy -
      0.096 * stun -
      0.054 * m.k -
      0.126 * drop;
    hip.position.set(mix(x, -0.041, down), mix(y, 0.691, down), mix(z, 0.039, down));
    hip.rotation.set(
      0.019 + 0.03 * stun + 0.209 * down,
      -0.053 + 0.469 * twist + 0.083 * pace + 0.041 * m.twist,
      -0.037 * pace - 0.025 * bank - 0.078 * m.side - 0.039 * down,
      "YXZ",
    );
    const reach = thigh + shin - 0.003;
    for (let i = 0; i < 2; i++) {
      const leg = legs[i],
        d = leg.d,
        f = state.feet[i];
      const lead = d < 0;
      const x = mix((f.x || 0) * 0.937 + 0.007 * d, 0.207 * d, down);
      const z = mix(f.z || 0, lead ? 0.434 : -0.413, down);
      const turn = mix(f.turn || 0, d * 0.241, down);
      const pitch = mix(clamp(f.pitch || 0, -0.519, 1.193), lead ? 0.033 : 1.214, down);
      const clearance = (f.clearance || 0) * (1 - down);
      Art.footing.fit({ x, z, turn, pitch, clearance }, leg.sole, 0.006);
      leg.foot.rotation.set(pitch, turn, 0, "YXZ");
      leg.start.set(0.139 * d, -0.021, 0.011).applyQuaternion(hip.quaternion);
    }
    // First solve in the ground plane. Resolve extreme skids by following
    // the support foot, never by allowing the tip of a shoe to leave it.
    for (let step = 0; step < 2; step++)
      for (const l of legs) {
        const end = l.sole.target;
        const x = end.x - hip.position.x - l.start.x,
          z = end.z - hip.position.z - l.start.z;
        const len = hypot(x, z);
        if (len > 0.844) {
          hip.position.x += (x * (len - 0.844)) / len;
          hip.position.z += (z * (len - 0.844)) / len;
        }
      }
    for (const leg of legs) {
      const a = leg.start,
        b = leg.sole.target;
      const x = b.x - hip.position.x - a.x,
        z = b.z - hip.position.z - a.z;
      const height = sqrt(max(0.009, reach * reach - x * x - z * z));
      hip.position.y = min(hip.position.y, b.y + height - a.y);
    }
    for (const leg of legs) {
      const goal = leg.sole.target,
        d = leg.d,
        a = leg.start.add(hip.position);
      const s = leg.sole.turn + 0.107 * d + 0.237 * twist;
      const pole = V(0.074 * d + sin(s), 0.013, cos(s));
      // Pull the trail knee straight down on the last half of the
      // kneel. Keep the boot planted on its raised, curled toe.
      const b = hinge(leg, a, goal, pole, s, thigh, shin);
      leg.foot.position.copy(b);
    }
  }
  function lean(kit, q) {
    const { hip, body, head } = kit;
    const { t, twist, pace, bank, m, stun, wind, draw, down, rush, run, pierce } = q;
    const wave = sin(2.31 * t);
    const cast = q.action === 3 ? wind : 0,
      recoil = cast * sin(q.swing * pi);
    const y = 0.083 + 0.013 * wave - 0.035 * stun + 0.017 * m.k;
    body.position
      .copy(hip.position)
      .add(V(0.027 * m.side, y, 0.021 + 0.068 * rush - 0.057 * recoil + 0.044 * m.along));
    body.rotation.set(
      0.008 +
        0.025 * wave +
        0.113 * run +
        0.213 * stun +
        0.507 * down +
        0.171 * rush +
        0.111 * rush * Number(pierce) -
        0.132 * recoil +
        0.193 * m.along -
        0.077 * wind * (1 - draw),
      -0.147 + twist + 0.137 * pace + 0.041 * bank + 0.205 * m.twist + 0.15 * down,
      -0.034 - 0.071 * pace - 0.023 * bank - 0.107 * stun - 0.052 * down - 0.192 * m.side + 0.041 * twist,
      "YXZ",
    );
    head.position.set(
      0.011 * m.side,
      0.926 - 0.053 * stun - 0.048 * down,
      0.032 + 0.027 * run - 0.019 * m.along,
    );
    head.rotation.set(
      0.137 - 0.021 * wave + 0.184 * stun + 0.317 * down + 0.13 * m.along - 0.116 * rush,
      clamp(-body.rotation.y * 0.723, -0.779, 0.779) + 0.128 * m.twist + 0.039 * sin(t * 1.476),
      -0.011 + 0.143 * stun + 0.153 * m.side,
      "YXZ",
    );
  }
  function corona(kit, q) {
    const { p, t, m, stun, twist, run, wind, down } = q;
    const { carrier, axis, vanes } = kit;
    const shatter = ease((q.fall - 0.357) / 0.513);
    carrier.rotation.set(
      -0.137 + 0.063 * run + 0.204 * m.along - 0.221 * down,
      -0.297 * twist + 0.153 * m.twist,
      0.067 * m.side + 0.112 * stun,
      "YXZ",
    );
    carrier.position.y = 0.687 - 0.114 * stun - 0.182 * down + 0.013 * sin(3.712 * t);
    carrier.position.z = -0.467 - 0.04 * run - 0.091 * abs(twist);
    axis.rotation.z = 0.163 * sin(0.578 * t) - 0.224 * twist + 0.131 * m.twist;
    for (const { vane, a, chief, station } of vanes) {
      const lamp = p?.stations[station];
      const loose = lamp?.used ? ease((t - lamp.time - 0.031 * abs(cos(a * 2))) / 0.379) : 0;
      const progress = max(loose, shatter);
      const w = sin(3 * t + a * 3);
      const r = 0.647 + 0.016 * w + 0.051 * wind + 0.104 * progress;
      vane.position.set(sin(a) * r, cos(a) * r, 0.027 + 0.027 * w + 0.034 * wind);
      vane.rotation.set(
        0.162 * wind + 0.093 * w + progress * pi * 0.77,
        -0.33 * m.side + 0.1 * sin(a) + 0.577 * progress,
        -a - 0.079 * twist,
        "ZXY",
      );
      vane.scale.setScalar(1 - 0.9999 * progress);
      vane.visible = progress < 1;
    }
  }

  const vertical = V(0, 1, 0);
  // Return the shaft orientation *and* the blade length after compensating
  // for the bent point of the last pane. The hand line and cutting edge
  // coincide only on a straight weapon.
  function orient(kit, centre, tip, roll, low, high) {
    const axis = V().subVectors(tip, centre);
    const span = axis.length(),
      length = clamp(sqrt(max(0.1, span * span - kit.drift ** 2)), low, high);
    axis.normalize();
    const tangent = V().crossVectors(axis, vertical);
    if (tangent.lengthSq() < 0.0001) tangent.set(-1, 0, 0);
    tangent.normalize().applyAxisAngle(axis, roll);
    const normal = V().crossVectors(tangent, axis).normalize();
    const a = Math.atan2(kit.drift, length);
    const x = tangent.clone().multiplyScalar(cos(a)).addScaledVector(axis, sin(a));
    const y = axis.multiplyScalar(cos(a)).addScaledVector(tangent, -sin(a));
    kit.handle.quaternion.setFromRotationMatrix(kit.matrix.makeBasis(x, y, normal));
    kit.spine.copy(y);
    return length;
  }
  function gripAt(kit) {
    // Intersect the two reach balls in the space of the hilt midpoint.
    // No hand is posed independently. The two palms stay a fixed 306 mm
    // apart throughout an overhead cut, a parry and the final kneel.
    const centre = kit.handle.position;
    const offset = kit.temp;
    for (let j = 0; j < 5; j++) {
      let adjust = false;
      for (const a of kit.arms) {
        offset.subVectors(centre, a.socket).addScaledVector(kit.spine, -a.d * grip);
        const h = offset.length();
        const bounded = clamp(h, 0.187, handReach);
        if (abs(h - bounded) > 0.00002) {
          centre.addScaledVector(offset, (bounded - h) / max(h, 0.001));
          adjust = true;
        }
      }
      if (!adjust) break;
    }
  }
  // Rotate into guard before bringing the hand line level with the warning.
  // During an actual cut the last pane follows the same signed sweep as the
  // floor border. A thrust transfers its force outwards as a pulse.
  function sword(kit, q) {
    const { a, e, arc, pierce, wind, draw, swing, stun, m, down, headway, fan, t, rush, run, pace } = q;
    const { handle, body, tip } = kit;
    for (const r of kit.arms) {
      r.socket
        .set(socket * r.d, 0.585, 0.004)
        .applyQuaternion(body.quaternion)
        .add(body.position);
    }
    const shoulders = kit.collar.addVectors(kit.arms[0].socket, kit.arms[1].socket).multiplyScalar(0.5);
    const breathing = sin(t * 2.87),
      limp = 0.63 * stun;
    const arming = wind * (1 - draw);
    const bearing = fan
      ? arc - 0.141 * a.shape.turn * (1 - draw)
      : pierce
        ? -0.71 * (1 - headway)
        : 0.372 * (1 - headway);
    const extension = fan ? (q.action === 2 ? 0.756 : 0.619) : pierce ? 0.861 : 0.703;
    const lev = fan ? 0.383 - (q.action === 2 ? 0.172 : 0.637) * swing : pierce ? -0.41 : -0.056;
    let hold = -0.347 + 0.029 * breathing + 0.071 * run - 0.164 * limp + 0.031 * m.along;
    hold = mix(hold, lev * (1 - draw) - 0.362 * draw, wind);
    let yaw = mix(-0.319 + 0.111 * run - 0.266 * limp + 0.089 * pace + 0.031 * m.twist, bearing, wind);
    const dx = 0.128 * m.side + 0.024 * pace;
    const travel = mix(0.543 + 0.028 * breathing, 0.486, wind) - 0.061 * run + 0.032 * m.along;
    const centre = handle.position.set(
      dx + sin(yaw) * travel,
      shoulders.y + hold,
      shoulders.z * 0.27 + cos(yaw) * travel,
    );
    // Align to a fixed ground reference rather than following recoil.
    // On recovery the reference fades and the grip follows the chest.
    const pull = rush * (fan ? 1 : 0.751);
    const offX = fan ? 0.011 * sin(q.twist) : -0.094 * (1 - headway);
    const tall = fan ? 1.354 : pierce ? 1.161 : 1.584;
    const lifted = (1 - draw) * wind * (pierce ? 0.111 : fan ? 0.477 : 0.213);
    const end = V(sin(arc) * extension + offX, tall + lifted, cos(arc) * extension);
    centre.lerp(end, pull);
    centre.lerp(V(0.183, 0.634, 0.71), down);
    const edge = kit.path;
    const basePitch = mix(
      0.388 + 0.041 * breathing - 0.657 * limp - 0.156 * run + 0.094 * m.along,
      fan
        ? 0.623 * (1 - draw) - 0.041
        : pierce
          ? 0.107 * (1 - headway) - 0.077
          : 1.131 * (1 - headway) - 0.043,
      wind,
    );
    const rise = sin(basePitch),
      reach = cos(basePitch);
    const alpha = mix(-0.863 + 0.121 * pace - 0.154 * limp, bearing, wind);
    edge
      .set(sin(alpha) * reach, rise, cos(alpha) * reach)
      .multiplyScalar(kit.length)
      .add(centre);
    if (q.action !== -1) {
      const theta = fan ? arc : 0;
      const radius = fan ? a.shape.reach : pierce ? mix(2.817, 3.813, headway) : 3.343;
      const point = V(
        sin(theta) * radius,
        fan ? 1.481 - 0.32 * swing : pierce ? 1.063 : 1.365,
        cos(theta) * radius,
      );
      const lock = fan ? rush : wind * ease((q.prep - 0.721) / 0.279);
      edge.lerp(point, lock);
    }
    edge.y = max(0.267, edge.y);
    edge.lerp(V(-2.116, 0.162, 1.664), down);
    const roll = mix(mix(0.74, fan ? -0.098 * a.shape.turn : 1.073, wind) + 0.091 * m.twist, 0.122, down);
    const low = kit.length - 0.281 * wind,
      high = kit.length + 0.917 * wind;
    let length = kit.length;
    for (let j = 0; j < 3; j++) {
      length = orient(kit, centre, edge, roll, low, high);
      gripAt(kit);
    }
    for (const { pane, start, pivot, y } of kit.panels) {
      const motion = sin(pi * start);
      pane.position.x = sin(5.811 * t + 7.33 * start) * 0.009 * motion * arming;
      pane.position.z = (0.043 * arming + 0.037 * q.stun) * motion * cos(16.832 * start);
      pane.position.y = y + ((length - kit.length) * start) / 0.739;
      pane.rotation.set(0.011 * motion * arming, arming * 0.48 * motion, 0.092 * motion * arming);
      // The tip has a strict target during contact.
      if (start > 0.7) {
        pane.position.set(0, y + length - kit.length, 0);
        pane.rotation.set(0, 0, 0);
      }
    }
    kit.seamLight.scale.y = max(0.1, length - 0.487);
    kit.seamLight.rotation.z = (-0.067 * kit.length) / length;
    for (const r of kit.arms) {
      const { d, socket } = r;
      const wrist = kit.temp.copy(centre).addScaledVector(kit.spine, -d * grip);
      const rotation = body.rotation.y * 0.582 + 0.131 * d;
      const pole = V(0.761 * d, -0.687 - 0.146 * wind, -0.594);
      pole.applyAxisAngle(vertical, body.rotation.y * 0.643);
      const p = hinge(r, socket, wrist, pole, rotation, arm, fore);
      r.hand.position.copy(p);
      r.hand.quaternion.copy(handle.quaternion);
      r.pauldron.position.copy(socket);
      r.pauldron.position.y += 0.018 + 0.021 * arming;
      r.pauldron.quaternion.copy(body.quaternion).slerp(r.upper.quaternion, 0.198);
    }
  }
  function create(k = 0, studio = false) {
    const actor = new T.Group(),
      rig = actor.userData;
    const root = Art.boarding.joint(actor, "背灯人骨架");
    actor.name = P.boss;
    rig.champion = true;
    const kit = Art.backlight.build(actor, root, k);
    rig.backlight = kit;
    rig.footsteps = { state: FrostFootwork.create() };
    const bake = Art.articulate(actor, studio, { local: true, bounds: new T.Sphere(V(0, 1.413, 0), 4.127) });
    actor.updateMatrixWorld(true);
    for (const leg of kit.legs) {
      leg.start = V();
      leg.sole = { rim: Art.footing.rim(rig.hitSurface.parts, leg.foot), target: V() };
    }
    for (const arm of kit.arms) arm.socket = V();
    Object.assign(kit, { spine: V(), path: V(), collar: V(), temp: V(), matrix: new T.Matrix4() });
    const drape = Art.backlight.costume(root, kit);
    const shadow = Art.shadow(1.649, 1.296, 0.883);
    shadow.visible = !studio;
    shadow.raycast = () => {};
    actor.add(shadow);
    rig.covering = (spot, q) => {
      const tag = spot.part.joint.name;
      if (tag.includes("镜") || tag.startsWith("悬叶"))
        return {
          ...q,
          material: "crystal",
          coating: "镜晶",
          garment: tag,
          elastic: FrostPhysics.surfaces.crystal[0],
        };
      return Art.boarding.covering(actor, spot, q);
    };
    rig.pose = (e, time = 0, g = null) => {
      actor.position.set(e.x || 0, 0, e.z || 0);
      actor.rotation.y = e.angle || 0;
      const q = read(actor, kit, e, time, g);
      kit.pose = q;
      plant(kit, q);
      lean(kit, q);
      corona(kit, q);
      sword(kit, q);
      Art.plates.pose(actor, e);
      drape(q);
      shadow.position.set(kit.hip.position.x * 0.329, 0.015, kit.hip.position.z * 0.452);
      bake();
    };
    return actor;
  }
  Object.assign(Art.backlight, { create });
})();
