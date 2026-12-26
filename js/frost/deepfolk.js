"use strict";
// Common fittings and articulated stance of the three upright inhabitants.
// Each one supplies its own body, joints, weapon and acting. Dimensions here
// are anatomical metres before uniform scaling at the root of the model.
Art.deepfolk = (() => {
  const { T, tau, pi, alloy, lit, hide, verdigris } = Art;
  const { leaf } = Art.craft;
  const { sin, cos, abs, hypot } = Math;
  const sides = [-1, 1],
    cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (x) => cap(x) ** 2 * (3 - 2 * cap(x));
  const dark = hide(0x241d21),
    belt = hide(0x623327),
    rope = hide(0xb99166),
    black = alloy(0x242831);
  const bronze = alloy(0x995125),
    gold = alloy(0xe4a354),
    pale = alloy(0xf3d79b);
  const cyan = verdigris(0x3a7773),
    iron = alloy(0x4c6069),
    silver = alloy(0xb8cad1);
  const dyes = [0x71ffcb, 0x86d8ff, 0xff862e, 0xe54d7d];
  // A revolving bezel catches a second highlight on the raised lip.
  function bezel(f, x, y, z, r, paint, center, studs = 8) {
    f.rod(black, x, y, z, r * 2.27, r * 0.28, r * 2.178, pi / 2);
    f.rod(center, x, y, z + r * 0.131, r * 1.923, r * 0.171, r * 1.946, pi / 2);
    f.hoop(paint, x, y, z + r * 0.211, r, r * 0.135, 0, 0, 0, 20);
    if (r > 0.12) f.hoop(black, x, y, z + r * 0.226, r * 0.824, r * 0.061, 0, 0, 0, 18);
    for (let i = 0; i < studs; i++) {
      const a = (i * tau) / studs;
      f.rock(pale, x + sin(a) * r, y + cos(a) * r, z + r * 0.339, r * 0.166, r * 0.166, r * 0.17);
    }
  }
  function collar(f, x, y, z, r, height, coat, band, ratio = 1) {
    f.turn(
      coat,
      x,
      y,
      z,
      [
        [-height / 2, r * 0.76],
        [-height * 0.394, r],
        [-height * 0.205, r * 1.071],
        [height * 0.227, r * 1.054],
        [height / 2, r * 0.786],
      ],
      ratio,
      16,
    );
    f.rod(band, x, y + height * 0.243, z, r * 2.27, height * 0.13, r * 2.188);
  }
  function rivets(f, y, r, z, n = 14, oval = 1, paint = gold, k = 0.024) {
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n;
      f.rock(paint, r * sin(a), y, z + oval * r * cos(a), k, k, k);
    }
  }
  function buckle(f, x, y, z, w, h) {
    f.box(belt, x, y, z, w * 1.04, h, 0.038);
    for (const d of sides) {
      f.box(gold, x, y + d * h * 0.434, z + 0.026, w, h * 0.145, 0.03);
      f.box(bronze, x + d * w * 0.452, y, z + 0.03, w * 0.089, h * 0.89, 0.035);
    }
    f.box(pale, x - w * 0.215, y, z + 0.038, w * 0.681, h * 0.127, 0.024);
  }
  function cable(f, metal, path, r = 0.018, count = 7) {
    f.sweep(
      metal,
      path.map(([x, y, z, w]) => [x, y, z, w || r]),
      count,
    );
  }
  // The connected oval links are actual holes, visible from either side.
  function chain(f, a, b, thickness = 0.011, color = bronze, span = 0.102, drop = 0) {
    const pa = new T.Vector3().fromArray(a),
      pb = new T.Vector3().fromArray(b);
    const up = new T.Vector3(0, 1, 0),
      q = new T.Quaternion(),
      twist = new T.Quaternion();
    const n = Math.max(1, Math.round(pa.distanceTo(pb) / span));
    const pt = (t) => new T.Vector3().lerpVectors(pa, pb, t).addScaledVector(up, -sin(t * pi) * drop);
    for (let i = 0; i < n; i++) {
      const left = pt(i / n),
        right = pt((i + 1) / n);
      const mid = left.clone().lerp(right, 0.5);
      const len = left.distanceTo(right);
      q.setFromUnitVectors(up, right.sub(left).normalize());
      q.multiply(twist.setFromAxisAngle(up, i % 2 ? 1.047 : -0.37));
      const loop = [];
      for (let k = 0; k <= 12; k++) {
        const w = (k * tau) / 12;
        const p = new T.Vector3(sin(w) * span * 0.302, cos(w) * len * 0.651, 0).applyQuaternion(q).add(mid);
        loop.push([p.x, p.y, p.z, thickness]);
      }
      f.sweep(i % 3 ? color : iron, loop, 5);
    }
  }
  function grip(f, d, paint = iron, thin = false, open = false) {
    const w = thin ? 0.81 : 1;
    f.orb(dark, 0, 0, 0, 0.225 * w, 0.227, 0.221 * w);
    f.orb(paint, d * 0.082 * w, 0, -0.016, 0.093, 0.173, 0.223 * w);
    for (const j of [-1, 0, 1])
      f.box(j ? bronze : gold, d * 0.128 * w, -0.006, j * 0.042, 0.017, 0.092, 0.013, 0, 0, 0.241 * d);
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 0.05 * w;
      const length = 0.086 * (j === 0 ? 0.81 : 1);
      f.sweep(
        j === 0 ? bronze : paint,
        [
          [d * 0.071 * w, -0.033, z, 0.033 * w],
          [d * 0.054 * w, -length - 0.022, z, 0.032 * w],
          [d * (open ? 0.021 : -0.028) * w, -length - (open ? 0.097 : 0.034), z + 0.006, 0.028 * w],
          [d * (open ? -0.005 : -0.081) * w, -(open ? 0.225 : 0.056), z + 0.017, 0.02 * w],
        ],
        6,
      );
      f.orb(gold, d * 0.078 * w, -0.062, z, 0.042 * w, 0.051, 0.045 * w);
      f.box(black, d * 0.073 * w, -0.093, z, 0.022, 0.012, 0.043);
    }
    f.sweep(
      belt,
      [
        [-0.054 * d, 0.065, 0.047, 0.042],
        [-d * 0.103, -0.018, 0.068, 0.046],
        [-d * 0.097, -0.069, 0.012, 0.031],
      ],
      7,
    );
  }
  function arm(d, upper, lower, weapon, spread = 0.418, y = 1.666, brace = false) {
    const shoulder = upper.bake(),
      elbow = lower.bake(),
      hand = weapon.bake();
    shoulder.position.set(d * spread, y, 0);
    elbow.position.set(0, -0.416, 0);
    hand.position.set(0, -0.426, 0);
    shoulder.add(elbow);
    elbow.add(hand);
    return { upper: shoulder, lower: elbow, weapon: hand, hasShield: brace };
  }
  function leg(d, leg, boot, foot, spread = 0.174) {
    const thigh = leg.bake(),
      shin = boot.bake(),
      ankle = foot.bake();
    thigh.position.set(d * spread, 1.168, 0);
    shin.position.y = -0.527;
    ankle.position.y = -0.515;
    thigh.add(shin);
    shin.add(ankle);
    return { thigh, shin, ankle, stamp: null };
  }
  // A two-bone leg reaches a temporary planted world-space heel. Turning
  // or sliding too far breaks the plant. Knee angle and toe roll are solved
  // afterwards to avoid moonwalking backwards through a turn.
  function stance(l, d, phase, run, drop, unit, scale, yaw, thrust, forward = 0) {
    const f = (phase / tau + (d > 0 ? 0.5 : 0) + 32) % 1;
    const support = f < 0.562,
      swing = cap((f - 0.562) / 0.438);
    const lift = sin(swing * pi) * run;
    const foot = support ? 0.5 - f / 0.562 : smooth(swing) - 0.5;
    const left = l.thigh.position.x;
    let x = d * 0.088,
      z = run * foot * 1.027 + (1 - run) * (0.048 - d * 0.126) - d * thrust;
    if (!support || run < 0.49 || unit.fall || unit.stun > 0 || unit.flex || unit.order) {
      l.stamp = null;
    } else {
      const sn = sin(yaw),
        cs = cos(yaw);
      if (l.stamp) {
        const X = (l.stamp.x - unit.x) / scale,
          Z = (l.stamp.z - unit.z) / scale;
        const front = Z * cs + X * sn,
          across = X * cs - Z * sn - left;
        if (abs(front - z) < 0.27 && abs(across - x) < 0.232) {
          x = across;
          z = front;
        } else l.stamp = null;
      }
      if (!l.stamp)
        l.stamp = {
          x: unit.x + scale * ((left + x) * cs + z * sn),
          z: unit.z + scale * (z * cs - (left + x) * sn),
        };
    }
    z -= forward;
    const high = 0.136 + 0.156 * lift + 0.041 * lift ** 2;
    const y = l.thigh.position.y - drop - high;
    const femur = -l.shin.position.y, tibia = -l.ankle.position.y;
    const reach = cap(hypot(x, z, y), 0.315, femur + tibia - 0.00002);
    const flex = Math.acos(cap((femur ** 2 + tibia ** 2 - reach ** 2) / (2 * tibia * femur), -1, 1));
    const knee = pi - flex;
    const pitch = -Math.atan2(z, y) - Math.atan2(tibia * sin(knee), femur + tibia * cos(knee));
    l.thigh.rotation.set(pitch, d * 0.047, Math.atan2(x, y), "ZXY");
    l.shin.rotation.set(knee, 0, 0);
    l.ankle.rotation.set(-pitch - knee + lift * 0.403, d * 0.097, -l.thigh.rotation.z * 0.923);
  }
  // Stamp the three temper types onto the silhouette instead of depending
  // on the floating health bar. Frames live behind the equipment.
  function heraldry(f, elite, halo, salt = false) {
    if (!elite && !salt) return;
    const haloLight = lit(halo);
    const plate = [bronze, silver, bronze, gold][elite];
    for (const side of sides) {
      for (let j = 0; j < (salt ? 5 : 3); j++) {
        const a = side * (0.407 + j * 0.163);
        const r = 0.283 + j * 0.047;
        const pt = (h) => [sin(a) * h, 1.944 + cos(a) * h, -0.311 - 0.039 * j];
        // Tarnished panels with an inset luminous seam. Do not wash
        // out the face when the crest lines up behind a casting arm.
        leaf(f, plate, j%2 ? iron : bronze, pt(r), pt(r + 0.417), 0.076, haloLight);
        f.hoop(plate, ...pt(r + 0.279), 0.054, 0.008, 0, 0, 0, 10);
        f.rock(haloLight, ...pt(r + 0.279), 0.053, 0.066, 0.054);
      }
    }
    f.hoop(plate, 0, 1.937, -0.394, 0.497, 0.022, 0, 0, 0, 44);
    f.hoop(haloLight, 0, 1.937, -0.395, 0.46, 0.008, 0, 0, 0, 44);
  }
  function core(parts, studio = false, elite = 0, scale = 1, rank = 3) {
    const { torso, hat, arms, legs, shoulder = 0.99, spine = 1.442, gem = 0x59ffdb } = parts;
    const boss = scale > 1.2;
    const actor = new T.Group(),
      body = new T.Group();
    const glow = dyes[elite] || gem;
    heraldry(torso, elite, glow);
    const upper = torso.bake(),
      head = hat.bake();
    head.position.set(0, parts.top ?? 2.011, 0.012);
    upper.add(head, ...arms.map((a) => a.upper));
    body.add(upper, ...legs.map((l) => l.thigh));
    const shade = Art.shadow(2.196, 1.582, 0.817);
    actor.add(body, shade);
    actor.scale.setScalar(scale * (elite ? 1.106 : 1));
    actor.userData.hilt = arms[0].weapon;
    actor.userData.champion = boss || elite !== 0;
    const palette = Art.plates.palette(rank, elite ? glow : gem, boss ? 3 : elite ? 1 : 0);
    for (const [i, d] of sides.entries()) {
      Art.plates.pin(
        actor,
        arms[i].upper,
        palette,
        d,
        [d * 0.086, -0.078, 0.201 * shoulder],
        [-0.324, d * 0.631, -d * 0.118],
        shoulder,
      );
    }
    Art.plates.pin(
      actor,
      upper,
      palette,
      0,
      [0, spine, parts.front ?? 0.285],
      [-0.079, 0, 0],
      parts.chest ?? 0.824,
    );
    return { actor, body, upper, head, legs, arms, shade, boss, studio, scale: actor.scale.x, parts, elite };
  }
  function command(u) {
    if (u.fall || u.stun > 0) return null;
    if (u.order)
      return {
        id: u.order.id,
        prepare: smooth((1 - u.order.t / u.order.max) * 1.671),
        age: cap(1 - u.order.t / u.order.max),
        recover: 0,
        order: u.order,
        release: false,
      };
    if (u.last && u.recover > 0) {
      const t = cap(1 - u.recover / (u.kind === 2 ? 0.63 : 0.417));
      return {
        id: u.last.id,
        prepare: 1 - smooth(t * 1.452),
        age: 1,
        recover: t,
        order: u.last,
        release: true,
      };
    }
    return null;
  }
  function bind(r, act, late = null, bounds = 4.117) {
    const { actor, body, upper, head, legs, arms, shade, boss, studio, parts, scale } = r;
    Art.foeTailor.deep(r);
    const rig = Art.articulate(actor, studio, {
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, 1.237, 0), bounds),
    });
    const lift = new T.Vector3(),
      inverse = new T.Quaternion();
    const settleCloth = studio ? null : Art.drape.bind(parts.cape, legs, arms, boss ? 1.156 : 0.926);
    const soles = legs.map(({ ankle }) =>
      actor.userData.hitSurface.parts.filter(({ joint }) => joint === ankle),
    );
    let last = 0,
      speed = 0,
      now = 0;
    const pose = { boss };
    const idle = { id: -1, prepare: 0, age: 0, recover: 0, release: false };
    actor.userData.pose = (u, t, game) => {
      const dt = cap(t - now, 0, 0.127);
      now = t;
      const step = u.walk || 0;
      const use = command(u) || idle;
      const stride = step > 0 && last !== step && !u.fall && !u.order && !u.rush && !(u.stun > 0);
      last = step;
      speed += ((stride ? 1 : 0) - speed) * (1 - Math.exp(-dt * 23.18));
      if (u.fall) speed = 0;
      const cycle = (step * 1.091) / scale;
      const jog = sin(cycle) * speed,
        rock = cos(cycle) * speed;
      const breath = cos(t * 2.342 + 1.47) * 0.014;
      const heavy = u.wind ? 1 : use.prepare,
        load = heavy * 0.102;
      const drop = 0.022 + speed * (0.062 + 0.081 * cos(cycle) ** 2) + load;
      const smash = u.wind ? 0 : use.id < 0 ? sin(pi * cap((u.swing || 0) / 0.32)) : 0;
      actor.position.set(u.x, 0, u.z);
      actor.rotation.y = u.angle || 0;
      if (actor.userData.resting) {
        shade.position.x = shade.position.z = 0;
        shade.scale.setScalar(1);
        shade.material.opacity = 0.817;
        shade.rotation.z = 0;
        actor.userData.resting = null;
      }
      body.rotation.set(0, 0, 0);
      body.position.set(0, -drop, 0);
      upper.position.set(0, breath * 0.417, 0);
      upper.rotation.set(
        0.023 + breath + 0.08 * speed + 0.159 * smash,
        0.162 * jog + 0.063 - 0.256 * smash,
        -0.035 * rock,
      );
      head.rotation.set(
        -0.122 - breath - 0.041 * speed,
        -upper.rotation.y * 0.889 + 0.082 * sin(t * 1.347),
        -0.024 * rock,
      );
      for (const [i, d] of sides.entries()) {
        const a = arms[i];
        a.upper.rotation.set(
          -0.031 - d * rock * 0.483 - (i ? 0.136 : 0.844) * smash,
          -d * 0.087,
          d * (0.231 + 0.067 * speed),
        );
        a.lower.rotation.set(-0.628 - d * 0.181 - 0.264 * heavy, 0, 0);
        a.weapon.rotation.set(0, 0, 0);
      }
      const motion = { step: cycle, jog, rock, speed, drop, heavy, breath, dt, smash, t, use, game };
      act(u, motion);
      // After the cast has shifted the hips, bend the knee against the
      // original foothold. The shin must follow any extra vertical travel.
      for (const [i, d] of sides.entries()) {
        legs[i].ankle.position.set(0, -0.515, 0);
        stance(
          legs[i],
          d,
          cycle,
          speed,
          -body.position.y,
          u,
          scale,
          actor.rotation.y,
          heavy * 0.121,
          body.position.z,
        );
      }
      // A hovering creature can now blend out the foot plant. Do this
      // before hit, knockdown and ground contact adjust the same joints.
      parts.hover?.(u, motion);
      const shock = Art.motion.person(actor, u, body, upper, head, legs, arms, pose);
      Art.motion.transfer(actor, u, arms, pose, shock);
      Art.plates.pose(actor, u);
      if (late) late(u, motion, shock);
      if (!u.fall) {
        for (let i = 0; i < 2; i++) {
          const { ankle, shin } = legs[i];
          ankle.updateWorldMatrix(true, false);
          const y = Art.motion.support(soles[i]);
          if (y < 0.006) {
            shin.getWorldQuaternion(inverse);
            lift.set(0, Math.min(0.146, (0.006 - y) / scale), 0).applyQuaternion(inverse.invert());
            ankle.position.add(lift);
          }
        }
      }
      parts.cape?.userData.flow?.(u, motion, actor, legs);
      if (u.fall) {
        Art.motion.settle(actor, u, body, upper, head, legs, arms, shade, parts.cape);
        parts.ground?.(u, motion);
      }
      rig();
      settleCloth?.(u, t);
    };
    return actor;
  }
  return {
    arm,
    leg,
    grip,
    collar,
    core,
    command,
    bind,
    chain,
    cable,
    buckle,
    rivets,
    bezel,
    sides,
    cap,
    smooth,
    heraldry,
    dyes,
    dark,
    belt,
    rope,
    black,
    bronze,
    gold,
    pale,
    cyan,
    iron,
    silver,
  };
})();

// Combat and the archive use the very same rigs, scale and plate sockets.
Art.hollow = (id, studio = false, elite = 0) => {
  const make = [Art.dredger, Art.lamplighter, Art.grub, Art.treasurer, Art.founder, Art.seraph][id];
  return make(studio, elite);
};
