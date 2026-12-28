"use strict";
// The quartermaster's paid roll is the sole authority for these figures.
// Their boots, faces and armour are the very same fittings worn at the
// breakwater, with a spanning winch and sea coat for this high walk.
Art.raidPosts = (() => {
  const { T, Form, pi, tau, alloy, chased, hide, lacquer, lit, tile } = Art;
  const { mount } = Art.craft;
  const { sin, cos, atan2, sqrt, abs, max, min, floor } = Math;
  const V = (...args) => new T.Vector3(...args),
    sides = [-1, 1];
  const clamp = (x) => min(1, max(0, x)),
    ease = (x) => {
      const u = clamp(x);
      return u * u * (3 - 2 * u);
    };
  const mix = (x, y, u) => x + (y - x) * u,
    arc = (x) => atan2(sin(x), cos(x));
  const iron = alloy(0x253849),
    bright = alloy(0xffe6a7),
    brass = chased(0xcf8638),
    steel = alloy(0x98bcb8),
    sea = lacquer(0x1c8b8c),
    cuff = hide(0x58331e);
  const floorY = 6.246,
    axle = 1.445,
    radius = 1.432,
    setback = 0.307;
  const bow = FrostGatewatch.roles[0];

  // This is the raid's private copy of the town. Strike the flag and
  // cover the basket with an iron lid before bringing up the bow. Lower
  // only the high mast; nothing else on a tower reaches this plane.
  function furl(mesh, begin, end) {
    const geom = mesh.geometry,
      p = geom.attributes.position;
    for (let j = begin; j < end; j++) {
      const i = geom.index.array[j];
      if (p.getY(i) > 6.263) p.setY(i, 5.653);
    }
  }
  function gallery(u) {
    const f = new Form(),
      timber = tile(0, 0xc99968),
      oak = tile(0, 0x896044);
    // Twelve brackets sit on the caps of the actual twelve merlons.
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6;
      const dx = sin(a),
        dz = cos(a);
      f.box(i % 2 ? oak : timber, dx * 1.273, 6.042, dz * 1.273, 0.24, 0.157, 0.284, 0, a);
      f.box(iron, dx * 1.419, 6.025, dz * 1.419, 0.093, 0.265, 0.073, 0, a);
      f.rock(brass, dx * 1.472, 5.974, dz * 1.472, 0.061, 0.061, 0.057);
    }
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [6.04, 1.124],
        [6.077, 1.464],
        [6.171, 1.496],
        [6.218, 1.463],
        [6.218, 0],
      ],
      1,
      24,
    );
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [6.117, 1.488],
        [6.131, 1.499],
        [6.148, 1.493],
      ],
      1,
      24,
    );
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.171,
        z = sqrt(1.462 ** 2 - (abs(x) + 0.031) ** 2);
      f.box(j % 3 ? timber : oak, x, 6.219, 0, 0.165, 0.054, 2 * z);
      for (const d of sides) f.rod(iron, x, 6.243, d * (z - 0.139), 0.032, 0.011, 0.032);
    }
    for (const r of [0.532, 1.375]) {
      f.hoop(iron, 0, 6.239, 0, r, 0.017, pi / 2, 0, 0, 32);
      f.hoop(brass, 0, 6.246, 0, r - 0.029, 0.009, pi / 2, 0, 0, 32);
    }
    // An inlaid hatch where the signal basket stood. Keep its straps,
    // handle and dogs clear of the guard's entire circular footpath.
    const elm = tile(0, 0x71442f);
    f.rod(iron, 0, 6.239, 0, 1.017, 0.03, 1.017);
    for (let j = -3; j <= 3; j++)
      f.box(j % 2 ? elm : oak, 0, 6.253, 0.135 * j, 2 * sqrt(0.466 ** 2 - (0.135 * j) ** 2), 0.026, 0.129);
    f.hoop(steel, 0, 6.253, 0, 0.476, 0.024, pi / 2, 0, 0, 32);
    for (const d of sides) {
      f.box(iron, 0, 6.273, d * 0.231, 0.748, 0.024, 0.063);
      f.rod(brass, -0.428, 6.283, d * 0.231, 0.047, 0.112, 0.047, pi / 2);
      for (let i = -2; i <= 2; i++) f.rock(steel, i * 0.163, 6.285, d * 0.231, 0.032, 0.017, 0.032);
    }
    f.box(iron, 0.267, 6.263, 0, 0.215, 0.021, 0.199, 0, pi / 4);
    f.hoop(brass, 0.254, 6.296, 0, 0.079, 0.015, pi / 2);
    f.box(brass, 0.348, 6.296, 0, 0.081, 0.049, 0.047);
    for (let i = 0; i < 32; i++) {
      const a = (i * pi) / 16;
      f.box(
        i % 4 ? steel : bright,
        0.587 * sin(a),
        6.246,
        0.587 * cos(a),
        i % 4 ? 0.016 : 0.038,
        0.009,
        i % 4 ? 0.047 : 0.109,
        0,
        a,
      );
    }
    // Gold and green canvas distinguishes a paid firing post from the
    // black kettle of an unstaffed signal tower at the high camera.
    for (let i = 0; i < 4; i++) {
      const a = (pi * i) / 2,
        s = sin(a),
        c = cos(a);
      const at = (x, y, z) => [z * s + x * c, y, z * c - x * s];
      const pt = (x, y, r = 0) => at(x, y, 1.529 + 0.019 * cos(x * 18) + r);
      for (let n = -4; n < 4; n++) {
        const l = n * 0.069,
          h = l + 0.069;
        const foot = (x) => 5.366 + abs(x) * 0.729;
        f.face(n % 2 ? 0x208786 : 0x147573, [pt(l, 6.129), pt(l, foot(l)), pt(h, foot(h)), pt(h, 6.129)]);
        f.beam(bright, pt(l, foot(l), 0.01), pt(h, foot(h), 0.01), 0.022);
      }
      f.beam(brass, pt(-0.301, 6.103), pt(0.301, 6.103), 0.047);
      for (const d of sides) {
        f.beam(bright, pt(d * 0.248, 6.112), pt(d * 0.248, 5.543), 0.019);
        f.beam(bright, pt(d * 0.142, 5.897, 0.052), pt(0, 5.749, 0.052), 0.037);
        f.beam(bright, pt(d * 0.142, 5.728, 0.052), pt(0, 5.587, 0.052), 0.037);
      }
      f.rock(lit(0x8cefdc), ...pt(0, 5.909, 0.041), 0.065, 0.148, 0.065, 0, a);
    }
    const deck = Art.patina.bake(f, true);
    deck.position.set(u.x, Art.parcels.worldY, FrostBorough.point(u.i).z);
    deck.name = "Bow walk · " + FrostBorough.address(u.i);
    return deck;
  }

  // Bind the original upper and lower mail to a pair of working knees.
  // Each boot bears on its own tread. Drop the pelvis a little when
  // the stock comes up, without moving either ankle through the boards.
  function leg(parent, d, x, z, thigh, shin, boot, scale) {
    const a = V(d * 0.093, 0.934 * scale, 0),
      b = V(x, 0.484 * scale, z + 0.058),
      c = V(x, 0.137 * scale, z);
    const femur = b.clone().sub(a),
      tibia = c.clone().sub(b);
    const high = femur.length(),
      low = tibia.length();
    femur.normalize();
    tibia.normalize();
    const hip = V(),
      ankle = V(),
      knee = V(),
      line = V(),
      pole = V();
    parent.add(thigh, shin, boot);
    for (const part of [thigh, shin, boot]) part.scale.y = scale;
    function bind(part, joint, p) {
      part.position.copy(joint).applyQuaternion(part.quaternion).negate().add(p);
    }
    return (spine, turn, load) => {
      // Right foot trails the bow; the two feet lift in succession.
      const phase = clamp(turn * 2 - (d < 0 ? 0 : 1));
      const step = sin(phase * pi) * 0.081;
      hip.set(a.x, 0.934, 0).applyQuaternion(spine.quaternion).add(spine.position);
      ankle.set(d * (0.153 + 0.007 * load), c.y + step, d * 0.096);
      const len = max(0.001, line.subVectors(ankle, hip).length());
      line.multiplyScalar(1 / len);
      const run = (high * high - low * low + len * len) / (2 * len);
      pole
        .set(d * 0.244, 0, 1)
        .projectOnPlane(line)
        .normalize();
      knee
        .copy(hip)
        .addScaledVector(line, run)
        .addScaledVector(pole, sqrt(max(0, high * high - run * run)));
      thigh.quaternion.setFromUnitVectors(femur, line.subVectors(knee, hip).normalize());
      shin.quaternion.setFromUnitVectors(tibia, line.subVectors(ankle, knee).normalize());
      boot.rotation.set(0, d * 0.188, 0);
      bind(thigh, a, hip);
      bind(shin, b, knee);
      bind(boot, c, ankle);
    };
  }

  // A hooded split mantle rather than an enemy's tall red horsehair
  // crest. Brass edging on the shoulder stays readable from above.
  function mantle(parent, id) {
    const f = new Form(),
      blue = hide(0x15616a),
      teal = hide(0x239491);
    const pt = (u, v, eps = 0) => [
      u * (0.231 + v * 0.074) - v * 0.064,
      1.422 - 0.873 * v - 0.046 * u * u - 0.099 * v * abs(u) - 0.056 * v * cos(u * 7.3),
      -0.163 - 0.152 * v + 0.064 * u * u - 0.041 * cos(10.8 * u + 0.51 * v) - eps,
    ];
    for (let j = -6; j < 6; j++) {
      const a = j / 6,
        b = (j + 1) / 6;
      for (let k = 0; k < 4; k++) {
        const c = k / 4,
          e = c + 0.25;
        f.face(j % 3 ? teal : blue, [pt(a, c), pt(b, c), pt(b, e), pt(a, e)]);
      }
      f.beam(brass, pt(a, 1), pt(b, 1), 0.017);
      f.beam(bright, pt(a, 0.941), pt(b, 0.941), 0.008);
    }
    for (const d of sides) {
      f.beam(brass, pt(d, 0), pt(d, 1), 0.018);
      // Follow the folds along the hem. A flat floating badge would
      // leave a gap when seen side-on in a magnified portrait.
      for (let i = 0; i < 6; i++)
        f.beam(bright, pt((d * i) / 6, 0.888, 0.005), pt((d * (i + 1)) / 6, 0.888, 0.005), 0.009);
    }
    // One small officer's punched mark for each place on the roster.
    for (let j = 0; j <= id; j++) f.rock(brass, ...pt((j - id * 0.5) * 0.093, 0.837, 0.028), 0.022, 0.032, 0.025);
    const cloth = mount(parent, f);
    const q = new Form();
    q.turn(
      cuff,
      0,
      0,
      0,
      [
        [0.715, 0.038],
        [0.776, 0.068],
        [1.069, 0.079],
        [1.106, 0.083],
        [1.128, 0.072],
      ],
      0.897,
      12,
    );
    for (const y of [0.752, 1.067, 1.116])
      q.rod(brass, 0, y, 0, y === 0.752 ? 0.103 : 0.179, 0.026, y === 0.752 ? 0.106 : 0.15);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.034,
        y = 1.237 + 0.048 * (i % 2);
      q.rod(0xb97d38, x, y - 0.073, 0, 0.016, 0.219, 0.016);
      q.rock(i % 2 ? bright : sea, x, y, 0, 0.034, 0.087, 0.048, 0, 0, 0.138);
    }
    const casework = mount(parent, q, -0.277, 0, 0.036);
    casework.rotation.z = 0.036;
    return (spine, wind) => {
      cloth.position.copy(spine.position);
      cloth.quaternion.copy(spine.quaternion);
      cloth.rotateX(0.059 * wind);
      casework.position.y = spine.position.y - 0.125;
    };
  }

  // The handle, its two pinions, the travelling hook and the spare
  // quarrel all live in the skeleton. Their local vertices share the
  // sentry's single draw instead of each adding a call to the renderer.
  function windlass(parent) {
    const f = new Form(),
      wheel = new Form(),
      hook = new Form(),
      shaft = new Form();
    const axis = V(-0.117, -0.02, 0.217),
      handle = V(-0.077, 0, 0.084);
    f.beam(iron, [-0.031, -0.068, 0.198], [-0.124, -0.022, 0.216], 0.043);
    f.rod(brass, -0.089, -0.02, 0.217, 0.138, 0.066, 0.138, 0, 0, pi / 2);
    f.hoop(iron, -0.118, -0.02, 0.217, 0.067, 0.008, 0, pi / 2, 0, 16);
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      wheel.box(brass, 0, 0.056 * sin(a), 0.056 * cos(a), 0.011, 0.022, 0.027, -a);
    }
    wheel.rod(steel, -0.009, 0, 0, 0.052, 0.036, 0.052, 0, 0, pi / 2);
    wheel.beam(iron, [-0.019, 0, 0], [-0.033, 0, 0.084], 0.026);
    wheel.rod(cuff, ...handle.toArray(), 0.035, 0.093, 0.035, 0, 0, pi / 2);
    wheel.rock(bright, -0.129, 0, 0.084, 0.026, 0.05, 0.05);
    for (const side of sides) {
      f.beam(steel, [side * 0.036, -0.008, 0.254], [side * 0.036, -0.008, 0.582], 0.013);
      hook.sweep(
        brass,
        [
          [side * 0.037, -0.019, 0, 0.011],
          [side * 0.036, 0.014, -0.009, 0.011],
          [side * 0.019, 0.027, 0.014, 0.006],
        ],
        6,
      );
    }
    hook.box(iron, 0, -0.021, 0, 0.09, 0.026, 0.043);
    Art.parapet.shaft(shaft, 0.607);
    for (const d of sides) shaft.rock(sea, d * 0.019, 0, 0.044, 0.051, 0.021, 0.084, 0, d * 0.14);
    const stock = mount(parent, f),
      gear = mount(parent, wheel),
      claw = mount(parent, hook),
      spare = mount(parent, shaft);
    gear.name = "Windlass · wheel";
    spare.name = "Windlass · carried quarrel";
    const wrist = V(),
      shaftTip = V(),
      rotation = new T.Quaternion(),
      pick = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), pi / 2);
    return (pivot, right, m) => {
      stock.position.copy(pivot.position);
      stock.quaternion.copy(pivot.quaternion);
      gear.position.copy(axis).applyQuaternion(stock.quaternion).add(stock.position);
      gear.quaternion.copy(stock.quaternion);
      gear.rotateX(m.wind * tau * 2);
      claw.position
        .set(0, -0.009, 0.628 - 0.319 * m.wind)
        .applyQuaternion(stock.quaternion)
        .add(stock.position);
      claw.quaternion.copy(stock.quaternion);
      wrist.copy(handle).applyQuaternion(gear.quaternion).add(gear.position);
      right.lerp(wrist, m.grip);
      const carrying = m.carry;
      spare.scale.setScalar(carrying ? 0.999 : 0.0001);
      if (m.feed > 0) {
        // The new bolt travels from the leather case, clear of the
        // bowstring, into the groove. Its nock meets the dry latch.
        const q = m.feed;
        wrist.set(-0.315, 1.226, 0.038);
        shaftTip.set(0, 0, 0.309).applyQuaternion(stock.quaternion).add(stock.position);
        spare.position.copy(wrist).lerp(shaftTip, q);
        spare.position.x -= 0.119 * sin(q * pi);
        spare.position.y += 0.273 * sin(q * pi);
        spare.position.z += 0.132 * sin(q * pi);
        spare.quaternion.copy(pick).slerp(stock.quaternion, ease(q * 1.23));
        rotation.copy(spare.quaternion);
        wrist.set(-0.028, 0.032, 0.043).applyQuaternion(rotation).add(spare.position);
        right.lerp(wrist, m.fetch);
      } else if (m.fetch > 0) {
        right.lerp(wrist.set(-0.316, 1.221, 0.073), m.fetch);
      }
    };
  }

  // Derive the whole motion from the watch clock. The quiver hand can
  // only release its bolt after the hook has spanned the string. This is
  // also a complete pose when a skipped frame resumes in mid-reload.
  function cycle(m, u, t, flight, quiet) {
    const age = u.last >= 0 ? (flight ? flight.age : max(0, t - u.last)) : Infinity;
    const rising = u.draw > 0;
    const after = age < bow.period;
    const aim = rising ? ease(u.draw / (bow.wind * 0.813)) : 1 - ease((age - 0.122) / 0.357);
    const turn = rising ? ease(u.draw / (bow.wind * 0.742)) : 1;
    if (rising && m.target !== u.target) {
      m.target = u.target;
      m.start = m.bearing;
      m.swing = m.turn;
    } else if (!rising) m.target = null;
    if (rising || after) {
      const to = atan2(u.ax - u.x, u.az - u.z);
      m.bearing = m.start + arc(to - m.start) * turn;
      m.turn = m.swing + arc(u.yaw - m.swing) * turn;
      if (turn === 1) {
        m.bearing = to;
        m.turn = u.yaw;
      }
    }
    const work = ease((age - 0.171) / 0.216) * (1 - ease((age - 2.528) / 0.494));
    const kick = quiet ? 0 : ease(age / 0.049) * (1 - ease((age - 0.049) / 0.191));
    m.wind = ease((age - 0.451) / 1.159);
    m.grip = ease((age - 0.228) / 0.216) * (1 - ease((age - 1.62) / 0.206));
    m.fetch = ease((age - 1.661) / 0.211) * (1 - ease((age - 2.471) / 0.257));
    m.feed = ease((age - 1.897) / 0.568);
    m.carry = age >= 1.887 && age < 2.465;
    m.step = quiet || !rising ? 0 : turn;
    m.aim = aim;
    m.work = work;
    m.kick = kick;
    m.gust = quiet ? 0 : sin(t * 4.73 + u.id * 2.38) * 0.71 + 0.28 * sin(t * 8.231);
    const model = m.model;
    model.recovery = age >= 2.465 ? 0 : 0.84 + 1.58 * (1 - clamp((age - 0.451) / 1.159));
    model.pitch = mix(-0.237 - 0.156 * work + 0.027 * m.gust, u.pitch, aim) + kick * 0.102;
    model.lift = aim;
  }
  function movement(m) {
    const legs = [];
    let coat, load;
    return {
      leg(parent, ...args) {
        if (!legs.length) {
          coat = mantle(parent, m.model.id);
          load = windlass(parent);
        }
        legs.push(leg(parent, ...args));
      },
      pose(spine, head, grips, right, left) {
        const k = m.kick,
          s = m.aim,
          w = m.work;
        const bend = 0.057 + 0.091 * s + 0.133 * w + 0.138 * s * max(0, -m.model.pitch) - 0.045 * k;
        spine.rotation.set(bend, -0.128 - 0.081 * s, 0.021 * w);
        spine.position.set(
          -0.024,
          1.026 - 0.934 * cos(bend) - 0.013 * s - 0.031 * w,
          0.067 - 0.934 * sin(bend) - 0.055 * k,
        );
        head.rotation.y = 0.149 + 0.046 * s + 0.042 * m.gust;
        head.rotation.x -= 0.056 * s - 0.299 * w;
        for (const f of legs) f(spine, m.step, s);
        coat(spine, m.gust * 0.43 + w);
        const pivot = grips[0];
        pivot.position.set(0, axle - 0.181 * w - 0.051 * k, setback - 0.071 * k - 0.072 * w);
        right.set(-0.027, -0.079, 0.179).applyQuaternion(pivot.quaternion).add(pivot.position);
        left.set(0.019, -0.072, 0.359).applyQuaternion(pivot.quaternion).add(pivot.position);
        load(pivot, right, m);
        return grips;
      },
    };
  }
  function initial(r, u) {
    let d = Infinity,
      a = 0;
    for (const i of r.route) {
      const p = FrostBorough.point(i),
        x = p.x - u.x,
        z = p.z - FrostBorough.point(FrostBorough.gate).z - u.z;
      const near = x * x + z * z;
      if (near < d) {
        d = near;
        a = atan2(x, z);
      }
    }
    return a;
  }
  function archer(root, v, u) {
    const g = v.game,
      r = g.raid;
    const a = initial(r, u);
    const m = {
      model: { id: u.id, role: 0, pitch: -0.19, yaw: pi, lift: 0, recovery: 0, recoil: 0 },
      bearing: a,
      start: a,
      turn: a,
      swing: a,
      target: null,
    };
    cycle(m, u, g.time ?? 0, null, !v.feedback);
    const body = Art.contours.actor(() => Art.parapet.soldier(m.model, movement(m)));
    const mesh = body.userData.hitSurface.draw;
    const shade = Art.shadow(0.782, 0.758, 0.757);
    shade.position.set(0, 0.022, 0);
    body.add(shade);
    body.name = "Tower arbalest · " + FrostBorough.address(u.i);
    body.userData.officer = u.id;
    root.add(body);
    const sphere = new T.Sphere(V(u.x, u.y - 0.381, u.z), 2.572);
    let previous = -1,
      switched,
      previousPhoto,
      quiet;
    function paint(hidden, frustum, photo) {
      const visible = !hidden && (!frustum || frustum.intersectsSphere(sphere));
      if (!visible) {
        body.visible = false;
        return;
      }
      // A pre-battle street survey has a paid roster but no live clock
      // or attack queue. Never invent patrol shots in this state.
      const t = g.time ?? 0;
      const flight = r.watch?.flights.find((q) => q.u === u);
      const active = u.draw > 0 || !!flight || t - u.last < 2.839;
      // No per-vertex work for covered or off-screen posts. At rest
      // only a breathing cycle remains, sampled at a lower frequency.
      const calm = v.feedback === 0;
      const tick = active || photo ? t : calm ? 0 : floor(t * (Art.software ? 8 : 14));
      if (body.visible && tick === previous && active === switched && photo === previousPhoto && calm === quiet)
        return;
      previous = tick;
      switched = active;
      previousPhoto = photo;
      quiet = calm;
      body.visible = true;
      cycle(m, u, t, flight, calm);
      const bx = u.x + radius * sin(m.bearing),
        bz = u.z + radius * cos(m.bearing);
      body.position.set(bx - setback * sin(m.turn), floorY, bz - setback * cos(m.turn));
      body.rotation.y = m.turn;
      const surface = mesh.material;
      body.userData.pose(calm ? 0 : t);
      // Articulation sets the combat shader. Keep the studio's metal
      // and cloth finish while turning a frozen camera around the post.
      if (photo) mesh.material = surface;
      if (Art.software) Art.contours.choose(mesh, photo ? "fine" : "fast");
    }
    paint(false, null, false);
    return { body, paint, u };
  }

  function duty(root, v) {
    const r = v.game.raid;
    const posts = (r.stations || []).map((u) => archer(root, v, u));
    return (bits, frustum) => {
      for (const { u, paint } of posts) paint(bits[u.i + 1] > 0.36, frustum, !!v.frozen);
    };
  }

  // The shieldmen work from the inside of the granary. Each man has
  // a dedicated shoe bolted to the coping. A ready shield sits high
  // with its blue boss lit. After a real catch the keeper withdraws it
  // behind the sill for the rest of that man's personal recovery.
  function pavise(leaf, raid, id, index, count) {
    const w = min(0.94, 3.24 / count);
    const x = count === 1 ? 0.597 : (index - (count - 1) * 0.5) * min(1.143, 1.898 / (count - 1));
    const sill = 1.847 - 0.033 * floor(abs(x) / 0.229) ** 2;
    const plate = new Form(),
      anchor = new Form(),
      light = new Form();
    const blue = alloy(0x20528a),
      leather = alloy(0x704633);
    const corners = [
      [0, -0.482],
      [0.177, -0.309],
      [0.244, 0.229],
      [0.168, 0.284],
      [0, 0.346],
    ];
    const crest = (d, px, py) => [d * px, py, 0.208 - 0.362 * px];
    for (const d of sides) {
      // Curved ash board, fold-over edging, hand-sewn strap and paired
      // haft stops, with the same navy enamel as the breakwater shield.
      for (let i = 1; i < corners.length; i++) {
        const [a, b] = corners[i - 1],
          [c, e] = corners[i];
        const p = crest(d, a, b),
          q = crest(d, c, e);
        const r = p.slice(),
          s = q.slice();
        r[2] -= 0.046;
        s[2] -= 0.046;
        const panel = [p, q];
        if (a > 0) panel.unshift(crest(0, 0, b));
        if (c > 0) panel.push(crest(0, 0, e));
        if (d < 0) panel.reverse();
        plate.face(blue, panel);
        plate.face(
          iron,
          panel
            .slice()
            .reverse()
            .map(([x, y, z]) => [x, y, z - 0.046]),
        );
        plate.face(iron, [r, p, q, s]);
        plate.beam(brass, p, q, 0.025);
        plate.rock(steel, ...p, 0.035, 0.039, 0.041);
      }
      plate.beam(bright, [0, -0.211, 0.219], [d * 0.165, 0.135, 0.155], 0.022);
      plate.beam(bright, [d * 0.165, 0.135, 0.155], [d * 0.064, 0.089, 0.19], 0.022);
      for (let j = 0; j < 4; j++)
        plate.rock(brass, d * (0.198 - 0.013 * j), 0.162 - 0.114 * j, 0.139 + 0.005 * j, 0.021, 0.021, 0.023);
      const px = d * 0.097;
      anchor.box(iron, px, -0.146, 0.096, 0.042, 0.454, 0.063);
      for (const y of [-0.231, -0.049]) {
        anchor.box(brass, px, y, 0.119, 0.081, 0.041, 0.067);
        anchor.rock(steel, px, y, 0.151, 0.029, 0.029, 0.029);
      }
      plate.box(leather, px, -0.089, 0.065, 0.051, 0.43, 0.036);
      plate.box(brass, px, -0.058, 0.081, 0.067, 0.041, 0.027);
    }
    plate.rod(iron, 0, -0.013, 0.212, 0.196, 0.066, 0.196, pi / 2);
    plate.hoop(brass, 0, -0.013, 0.25, 0.103, 0.019);
    plate.rock(alloy(0x182332), 0, -0.013, 0.253, 0.177, 0.177, 0.081);
    const ready = lit(0x65daff);
    light.rock(ready, 0, -0.013, 0.267, 0.154, 0.153, 0.09);
    for (const d of sides) light.beam(ready, [0, 0.267, 0.216], [d * 0.134, 0.196, 0.166], 0.019);
    plate.box(brass, 0, 0.274, 0.136, 0.313, 0.041, 0.048);
    plate.box(iron, 0, 0.117, 0.105, 0.081, 0.326, 0.073);
    // A rolled leather grip is visible over the coping from the rear.
    plate.rod(leather, 0, 0.164, 0.052, 0.051, 0.204, 0.051, 0, 0, pi / 2);
    for (let j = -1; j <= 1; j++) plate.hoop(brass, j * 0.042, 0.164, 0.052, 0.027, 0.006, 0, pi / 2);
    const socket = anchor.bake(),
      board = plate.bake(),
      gem = light.bake();
    board.name = "Shield catch · " + id;
    gem.name = "Shield boss · " + id;
    board.userData.officer = id;
    socket.position.set(x, sill, -0.123);
    // Narrow the row for a full shield watch. Keep its depth fixed so
    // even the smallest rim travels clear of the oak and hinge straps.
    socket.scale.set(w, w, 1);
    board.add(gem);
    socket.add(board);
    leaf.add(socket);
    return (t, calm, whole) => {
      socket.visible = whole;
      if (!whole) return;
      const wait = max(0, (raid.watch?.shields[index] ?? 0) - t);
      const age = FrostGatewatch.roles[2].period - wait;
      const struck = wait > 0 && age < 0.454;
      const kick = calm ? 0 : ease(age / 0.081) * (1 - ease((age - 0.081) / 0.371));
      const held = 1 - ease(wait / 0.482);
      const rise = calm ? held : max(held, 1 - ease((age - 0.119) / 0.392));
      board.position.y = -0.086 + 0.232 * rise + 0.136 * kick;
      board.rotation.x = 0.091 * kick;
      board.rotation.z = (index % 2 ? 1 : -1) * 0.094 * kick;
      gem.visible = !wait || struck;
      gem.scale.set(1 + 0.099 * kick, 1 + 0.099 * kick, 1);
    };
  }
  function shields(leaf, raid) {
    const roster = raid.crew?.[2] || [];
    const crew = roster.map((id, i) => pavise(leaf, raid, id, i, roster.length));
    return (t, calm, whole) => {
      for (const move of crew) move(t, calm, whole);
    };
  }
  // Extra joiners really add a pair of through-bolts to the repair.
  // The handle and collar turn as one; the screw itself advances
  // through the keyed guide until its foot bites the timber.
  function clamps(wood, at, n, crew = []) {
    const work = crew.slice(0, 2).map((id, i) => {
      const k = i ? (n ? 0.672 : 0.74) : 0.267;
      const [x, y, z] = at(k, 1, 0, 0.072);
      const tilt = n ? -0.704 : 0;
      for (const d of sides) {
        wood.box(iron, ...at(k, d, 0, 0.041), 0.113, 0.264, 0.036, 0, 0, tilt);
        wood.rod(brass, ...at(k, d, 0, 0.069), 0.166, 0.067, 0.166, pi / 2);
        wood.rod(iron, ...at(k, d, 0, 0.103), 0.106, 0.04, 0.106, pi / 2);
      }
      const dog = new Form(),
        mark = new Form();
      dog.rod(steel, 0, 0, -0.036, 0.054, 0.143, 0.054, pi / 2);
      dog.rod(brass, 0, 0, 0.016, 0.117, 0.068, 0.117, pi / 2);
      dog.rod(iron, 0, 0, 0.062, 0.041, 0.284, 0.041, 0, 0, pi / 2);
      for (const d of sides) {
        dog.rock(brass, d * 0.139, 0, 0.062, 0.068, 0.066, 0.067);
        dog.rod(brass, d * 0.087, 0, 0.062, 0.055, 0.02, 0.055, 0, 0, pi / 2);
      }
      mark.box(lit(0xffc37a), 0, 0, 0.083, 0.197, 0.022, 0.014);
      mark.rock(lit(0xffefac), 0, 0, 0.087, 0.051, 0.051, 0.025);
      const handle = dog.bake(),
        warming = mark.bake();
      handle.add(warming);
      handle.name = "Joiner screw · " + n + " · " + id;
      handle.userData.officer = id;
      wood.group.add(handle);
      return (age, calm) => {
        const t = clamp((age - 0.311 - 0.165 * i) / 3.562);
        const turn = (floor(t * 4) + ease((t * 4) % 1)) * 0.25;
        handle.position.set(x, y, z + 0.099 - 0.057 * turn);
        handle.rotation.z = tilt + (i ? -1 : 1) * pi * (2.5 * turn - 0.5);
        warming.visible = !calm && t < 1;
      };
    });
    return (age, calm) => {
      for (const advance of work) advance(age, calm);
    };
  }
  return { gallery, furl, duty, shields, clamps };
})();
