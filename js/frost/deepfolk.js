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
  // The chain, lamp and maul start on a fixed combat frame. Keep the
  // planted boot in world space even when that order resets unit.walk.
  function ground(r) {
    const { actor, body, legs, scale } = r;
    const gait = FrostFootwork.create();
    actor.updateMatrixWorld(true);
    const soles = legs.map((leg) => ({
      leg,
      rim: Art.footing.rim(actor.userData.hitSurface.parts, leg.ankle),
      target: new T.Vector3(),
      l1: -leg.shin.position.y,
      l2: -leg.ankle.position.y,
      spread: leg.thigh.position.x,
      x: 0,
      z: 0,
      tilt: 0,
      clearance: 0,
      heading: 0,
      air: 0,
    }));
    const events = { freeze: true, steps: 0, feet: sides.map((d) => ({ d, strike: 0 })) };
    actor.userData.footsteps = { state: events, soles };
    const hip = new T.Vector3(),
      pose = {};
    const wrap = (a) => Math.atan2(sin(a), cos(a));
    const shift = (old, value, delta) => old + cap(value - old, -delta, delta);
    let yaw = 0,
      previous = -Infinity;

    // Pitch over the heel or toe before running out of reach. The rim
    // comes from the real boot vertices, including the metal toe caps.
    function solve(p, side, dt, reset) {
      const foot = p.target;
      const reach = (p.l1 + p.l2 - 0.0015) ** 2;
      const pitch = p.tilt;
      const set = () => Art.footing.fit(pose, p, 0.006 / scale);
      set();
      if (foot.distanceToSquared(hip) > reach && pose.clearance < 0.041) {
        const sign = (hip.z - foot.z) * cos(pose.turn) + (hip.x - foot.x) * sin(pose.turn) < 0 ? -1 : 1;
        const flat = pose.pitch;
        let limit = sign === 1 ? 0.465 : -0.267;
        if (!reset) limit = shift(pitch, limit, dt * 7.88);
        if ((limit - flat) * sign > 0) {
          pose.pitch = limit;
          set();
          if (foot.distanceToSquared(hip) < reach) {
            let low = flat,
              high = limit;
            for (let i = 0; i < 5; i++) {
              pose.pitch = (low + high) * 0.5;
              set();
              if (foot.distanceToSquared(hip) > reach) low = pose.pitch;
              else high = pose.pitch;
            }
            pose.pitch = high;
            set();
          }
        }
      }
      const flat = reach - (hip.y - foot.y) ** 2;
      const x = foot.x - hip.x,
        z = foot.z - hip.z,
        d = x * x + z * z;
      if (d > flat && d > 1e-8) {
        const k = Math.sqrt(Math.max(0, flat) / d);
        foot.x = hip.x + k * x;
        foot.z = hip.z + k * z;
        pose.x += (k - 1) * x;
        pose.z += (k - 1) * z;
      }
      const opening = cap(p.leg.thigh.rotation.z, -0.38, 0.38);
      Art.footing.bend(p, hip, foot, pose.turn + side * 0.071 + opening * 0.24);
    }

    function release() {
      events.freeze = true;
      for (const p of soles) {
        const a = p.leg.thigh.position;
        if (gait.t !== -Infinity) {
          const { thigh, shin, ankle } = p.leg;
          p.rest = {
            hip: a.clone(),
            upper: thigh.quaternion.clone(),
            lower: shin.quaternion.clone(),
            boot: ankle.quaternion.clone(),
          };
        }
        a.set(p.spread, a.y, 0);
        p.air = 0;
      }
      gait.t = previous = -Infinity;
      for (const c of events.feet) c.strike = 0;
    }
    function place(u, m) {
      // Let the last live pose yield to the authored knee buckle. The
      // final ground constraint is still the same one used by the corpse.
      if (u.fall) {
        const w = Math.max(0, 1 - u.fall / 0.173) ** 2;
        if (w)
          for (const { leg, rest } of soles) {
            if (!rest) continue;
            leg.thigh.position.lerp(rest.hip, w);
            leg.thigh.quaternion.slerp(rest.upper, w);
            leg.shin.quaternion.slerp(rest.lower, w);
            leg.ankle.quaternion.slerp(rest.boot, w);
          }
        return;
      }
      const { t, heavy } = m;
      const dt = t - gait.t;
      const dist = hypot(gait.x - u.x, gait.z - u.z) / scale;
      const reset = dt < 0 || dt > 0.261 || (dt === 0 && dist > 0.221) || dist > 4.69;
      const angle = actor.rotation.y,
        ca = cos(angle),
        sa = sin(angle);
      yaw = reset ? angle : yaw + cap(wrap(angle - yaw), -10.74 * dt, 10.74 * dt);
      const delta = wrap(yaw - angle),
        sn = sin(yaw),
        cs = cos(yaw),
        sd = sin(delta),
        cd = cos(delta);
      const unit =
        u.order || abs(delta) > 1e-5
          ? {
              x: u.x,
              z: u.z,
              walk: u.walk,
              angle: yaw,
              wind: u.order || u.wind,
              kind: u.kind,
              swing: u.swing,
              stun: u.stun,
              reaction: u.reaction,
            }
          : u;
      const step = FrostFootwork.advance(gait, unit, t, scale);
      const feet = step.feet;

      // At a stop, finish one step before releasing the other support.
      const transfer =
        Math.min(feet[0].clearance, feet[1].clearance) > 0.004 &&
        abs(soles[0].clearance - soles[1].clearance) > 0.012;
      const pair = transfer ? soles : feet;
      const support = pair[0].clearance < pair[1].clearance ? 0 : 1;
      const held = reset || u.stun > 0 || u.hp <= 0;
      events.freeze = held || step.freeze;
      if (reset) previous = -Infinity;
      for (const [i, p] of soles.entries()) {
        const f = feet[i],
          contact = events.feet[i];
        const oldX = (p.x - u.x) / scale,
          oldZ = (p.z - u.z) / scale;
        const x = oldX * cs - oldZ * sn,
          z = oldZ * cs + oldX * sn;
        const dx = f.x - x,
          dz = f.z - f.d * heavy * 0.116 - z,
          d = hypot(dx, dz);
        const down = i === support;
        const pivot = p.clearance < 0.017 && (down || f.clearance < 0.027);
        const pace = pivot ? 1.37 : step.active ? Math.max(2.92, 3.02 * step.pace) : 3.93;
        const ratio = reset || d < 1e-7 ? 1 : Math.min(1, (pace * dt) / d);
        const ax = x + ratio * dx;
        const az = z + ratio * dz;

        p.heading = reset ? yaw + f.turn : p.heading + cap(wrap(yaw + f.turn - p.heading), -7 * dt, 7 * dt);
        p.clearance = down ? 0 : reset ? f.clearance : shift(p.clearance, f.clearance, dt * 1.89);
        const anchor = p.leg.thigh.position;
        anchor.set(p.spread * cd, anchor.y, -p.spread * sd);
        hip.copy(anchor).add(body.position);
        pose.x = ax * cd + az * sd;
        pose.z = az * cd - ax * sd;
        pose.turn = wrap(p.heading - angle);
        pose.pitch = reset ? f.pitch : shift(p.tilt, f.pitch, dt * 5.5);
        pose.clearance = p.clearance;
        solve(p, f.d, dt, reset);
        p.x = u.x + scale * (pose.x * ca + pose.z * sa);
        p.z = u.z + scale * (pose.z * ca - pose.x * sa);
        // Touch only once, at the solved contact rather than at the
        // scheduled pose. A stun or frozen frame cannot bank a footfall.
        contact.clearance = p.clearance;
        contact.down = p.clearance <= 0.003 / scale;
        contact.strike = 0;
        if (held) p.air = 0;
        else if (step.freeze) continue;
        else if (!contact.down) p.air += dt;
        else {
          if (p.air > 0.052 && t - previous >= 0.093) {
            contact.strike = cap(0.324 + p.air * 1.89, 0.36, 0.973);
            contact.stampX = p.x;
            contact.stampZ = p.z;
            contact.heading = p.heading;
            contact.kind = step.active ? "step" : "plant";
            previous = t;
            events.steps++;
          }
          p.air = 0;
        }
      }
    }
    // A detached implement is already tumbling separately. Anything still
    // attached must roll on its own joint before lifting a forearm. Resolve
    // the metal toe caps last, including the first frame of the collapse.
    let cast;
    function settle(u) {
      const floor = (0.006 - 2.6 * actor.userData.resting.sink) * scale;
      const { hilt, hitSurface } = actor.userData;
      const roll = (joint) => Art.motion.stopAtGround(actor, joint, floor);
      if (!cast) {
        // Tip the suspended lamp and trailing hook onto their sides.
        // The keeper's maul instead lies flat across its long haft.
        const load = (node, x, y, z) => ({
          node,
          q: new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ")),
        });
        const hook = actor.userData.grapple?.parent;
        const lamp = hilt !== r.arms[0].weapon ? load(hilt, 0, -0.379, -1.816) : null;
        const items = lamp ? [lamp] : [];
        if (hook) items.push(load(hook, -0.181, r.boss ? 0.926 : -0.926, 0));
        if (r.boss) items.push(load(hilt, 1.529, -0.757, 0));
        cast = {
          items,
          lamp,
          frame: new T.Quaternion(),
          shoulder: new T.Vector3(),
          hand: new T.Vector3(),
          axis: new T.Vector3(),
          bearing: [0, 0],
          time: -Infinity,
        };
      }
      const { items, lamp, frame } = cast;
      const down = smooth((u.fall - 0.076) / 0.294);
      function lower({ node, q }) {
        if (node.scale.x < 0.045) return;
        node.parent.getWorldQuaternion(frame);
        frame.invert().multiply(actor.quaternion).multiply(q);
        node.quaternion.slerp(frame, down);
        roll(node);
      }
      function hand(a) {
        if (a.weapon.scale.x < 0.045) return;
        roll(a.weapon);
        if (a.fist) a.fist.quaternion.copy(a.weapon.quaternion);
      }
      for (const item of items) lower(item);
      for (const a of r.arms) {
        hand(a);
        roll(a.lower);
        roll(a.upper);
        hand(a);
        a.fist?.updateWorldMatrix(true, true);
      }
      if (lamp) lower(lamp);
      // At a near-vertical impact, an elbow has two valid sides on which
      // to fold. Keep the wrist on a continuous arc. A rotation about world
      // up changes no contact heights or bone lengths. Counterrotate the
      // wrist so the head of the tool keeps its solved world orientation.
      const dt = u.fall - cast.time;
      for (const [i, a] of r.arms.entries()) {
        a.weapon.getWorldPosition(cast.hand);
        a.upper.getWorldPosition(cast.shoulder);
        const radial = cast.hand.sub(cast.shoulder);
        const span = hypot(radial.x, radial.z) / scale;
        let direction = Math.atan2(radial.x, radial.z);
        if (span > 0.056 && dt >= 0 && dt < 0.122) {
          const gap = wrap(cast.bearing[i] - direction);
          const range = dt * Math.max(10.74, 6.3 / span);
          const turn = gap - cap(gap, -range, range);
          if (abs(turn) > 0.0001) {
            direction += turn;
            const swivel = (joint, delta) => {
              joint.parent.getWorldQuaternion(frame);
              cast.axis.set(0, 1, 0).applyQuaternion(frame.invert());
              joint.quaternion.premultiply(frame.setFromAxisAngle(cast.axis, delta));
            };
            swivel(a.upper, turn);
            swivel(a.weapon, -turn);
            if (a.fist) a.fist.quaternion.copy(a.weapon.quaternion);
            a.upper.updateWorldMatrix(true, true);
          }
        }
        cast.bearing[i] = direction;
      }
      cast.time = u.fall;
      const dip = floor - Art.motion.support(hitSurface.parts);
      if (dip > 0) {
        body.position.y += dip / scale;
        body.updateMatrixWorld(true);
      }
    }
    return { release, place, settle };
  }
  function bind(r, act, late = null, bounds = 4.117) {
    const { actor, body, upper, head, legs, arms, shade, boss, studio, parts, scale } = r;
    Art.foeTailor.deep(r);
    const rig = Art.articulate(actor, studio, {
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, 1.237, 0), bounds),
    });
    const planted = !parts.hover && !studio ? ground(r) : null;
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
      // Clear last frame's bend before applying this frame's recoil.
      if (u.fall) planted?.release();
      for (const [i, d] of sides.entries()) {
        legs[i].ankle.position.set(0, -0.515, 0);
        if (planted && !u.fall) {
          legs[i].thigh.rotation.set(0, 0, 0);
          legs[i].shin.rotation.set(0, 0, 0);
          continue;
        }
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
      if (planted) planted.place(u, motion);
      else if (!u.fall) {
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
        planted?.settle(u);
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
