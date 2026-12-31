"use strict";
// Three independent skeletons. A rigid palette merges the hide, etched trim,
// eyes and moving limbs into one actor draw. Local coordinates face +Z.
Art.creature = (() => {
  const { T, Form, alloy, chased, lacquer, lit, pi, tau } = Art,
    { mount, leaf, chain, brooch } = Art.craft;
  const sides = [-1, 1],
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const black = 0x100f17,
    ivory = 0xffe9be;
  const bronze = alloy(0x92613a),
    gold = alloy(0xe4ad57),
    pale = alloy(0xffdf98);
  const attach = (parent, x = 0, y = 0, z = 0) => {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };
  const furMat = Art.pelt(0).material,
    wingMat = Art.quill(0).material;
  const color = (paint) => new T.Color(paint.tint ?? paint);
  const mix = (a, b, t) => a + (b - a) * t;
  // Combine a continuous dye field and the common rig's comb coordinates.
  // The lower detail passes collapse indices over the very same surface.
  function surface(f, material, columns, rows, sample, options) {
    const white = { material, tint: 0xffffff },
      bucket = f.start(white),
      first = bucket.c.length;
    const pigment = [];
    Art.craft.relief(
      (point) => new T.Vector3().fromArray(point),
      f,
      white,
      columns,
      rows,
      (i, j) => {
        const point = sample(i, j);
        const tint = point[4];
        pigment.push(tint.r, tint.g, tint.b);
        return point;
      },
      options,
    );
    for (let i = 0; i < pigment.length; i++) bucket.c[first + i] *= pigment[i];
  }
  // Locks and feathers grow along an arc. Fur has a closed, springy
  // section. The two vanes of a feather share a stem and cup the air.
  function vane(f, dark, light, a, b, side, normal, width, rise, k) {
    const fur = dark.material === furMat;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const long = !fur && length > 0.565;
    const cols = fur ? 6 : 4,
      rows = long ? 6 : 4;
    const shades = [color(dark), color(light)],
      tone = new T.Color();
    const seed = 139.27 * a[0] + 66.77 * b[2] + 211.61 * b[1];
    const s = Math.sin(seed),
      w = Math.cos(seed * 3.579);
    const profile = fur
      ? [0.218, 0.829, 1, 0.602, 0.016]
      : long
        ? [0.19, 0.64, 0.873, 0.972, 1, 0.838, 0.12]
        : [0.207, 0.782, 1, 0.84, 0.097];
    const along = long ? [0, 0.21, 0.412, 0.591, 0.755, 0.907, 1] : [0, k * 0.521, k, 0.611 + 0.389 * k, 1];
    const point = (u, q, r) => [
      mix(a[0], b[0], u) + width * (side.x * q + normal.x * r),
      mix(a[1], b[1], u) + width * (side.y * q + normal.y * r),
      mix(a[2], b[2], u) + width * (side.z * q + normal.z * r),
    ];
    const envelope = (u) => 4 * u * (1 - u);
    surface(
      f,
      dark.material,
      cols,
      rows,
      (i, j) => {
        const u = along[j],
          v = profile[j],
          arc = envelope(u);
        const around = (i * tau) / cols,
          t = (i / cols) * 2 - 1;
        let q, r, grain, blend;
        if (fur) {
          q = v * Math.cos(around) + arc * 0.246 * s;
          r = rise * (v * Math.sin(around) * 0.784 + arc * 0.36 * w);
          grain = 0.654 + 0.385 * u + 0.114 * Math.cos(around * 2.0 + s) + 0.051 * Math.sin(around + seed);
          blend = clamp(u * (0.759 + 0.101 * w) + Math.sin(around + s) * 0.103);
        } else {
          q = t * v * (1 + 0.108 * s * t) + arc * (long ? 0.083 : 0.167) * s;
          r = rise * (arc * 0.486 + v * (0.373 - 0.779 * t * t) + 0.231 * t * u * w);
          const shaft = i === cols / 2;
          grain = 0.723 + 0.214 * u + (shaft ? 0.189 : 0) + 0.067 * t + 0.071 * w;
          if (long) grain *= j === 2 ? 0.818 : j === 4 ? 1.23 : 1;
          blend = clamp(0.082 + u * 0.782 + 0.127 * s * t + (shaft ? 0.08 : 0));
        }
        tone.copy(shades[0]).lerp(shades[1], blend);
        const p = point(u, q, r);
        p.push(grain, tone);
        return p;
      },
      {
        wrap: fur,
        normal: fur ? [4, 3] : [4, long ? 4 : 3],
        fast: fur ? [4, width > 0.091 ? 3 : 2] : [2, long ? 4 : 3],
      },
    );
    // Lift split guard hairs clear of the main locks. A few long notches
    // along the primaries break up their outline during the bank.
    if (width < 0.058 || length < 0.228) return;
    for (const d of sides) {
      const mark = 0.54 + 0.078 * d * w,
        bow = envelope(mark);
      const outer = d + bow * 0.21 * s;
      const ridge = rise * (fur ? 0.282 * w : -0.026);
      const tip = fur ? 0.936 + 0.086 * s * d : 0.863 + 0.053 * s * d;
      const paint = d * w > 0.36 ? light : dark;
      f.face(
        paint,
        [
          point(mark - 0.172, outer * 0.732, ridge),
          point(mark + 0.056, outer * 0.94, ridge),
          point(tip, outer * (fur ? 0.81 : 1.03), ridge * (fur ? 1.17 : 0.37)),
        ],
        [
          [0.53, 0.363],
          [0.39, 0.578],
          [0.5, 1],
        ],
        [0.634, 0.875, 1.091],
      );
    }
  }
  // A tapered, keeled tuft/feather in an arbitrary plane. The root shares a
  // shadow, while the two halves of the blade reflect different directions.
  function tuft(f, dark, light, a, b, spread, width, rise = 0.38, k = 0.46) {
    const line = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const side = new T.Vector3().fromArray(spread);
    side.addScaledVector(line, -side.dot(line)).normalize();
    const normal = line.clone().cross(side).normalize();
    if (dark?.material === furMat || dark?.material === wingMat)
      return vane(f, dark, light, a, b, side, normal, width, rise, k);
    const mid = new T.Vector3().fromArray(a).lerp(new T.Vector3().fromArray(b), k);
    const left = mid.clone().addScaledVector(side, width).toArray();
    const right = mid.clone().addScaledVector(side, -width).toArray();
    const ridge = mid
      .clone()
      .addScaledVector(normal, width * rise)
      .toArray();
    const back = mid
      .clone()
      .addScaledVector(normal, -width * rise * 0.681)
      .toArray();
    const root = [0.5, 0],
      apex = [0.5, 1],
      spine = [0.5, k],
      lo = [0, k],
      hi = [1, k];
    for (const [center, l, r] of [
      [ridge, left, right],
      [back, right, left],
    ]) {
      f.face(dark, [a, center, l], [root, spine, lo], [0.54, 0.93, 0.82]);
      f.face(light, [b, l, center], [apex, lo, spine], [1, 0.87, 1]);
      f.face(light, [a, r, center], [root, hi, spine], [0.43, 0.89, 0.96]);
      f.face(dark, [b, center, r], [apex, spine, hi], [1, 0.92, 0.87]);
    }
  }
  const smooth = (v) => {
    const k = clamp(v);
    return k * k * (3 - 2 * k);
  };
  const { spring, rebound, wrap, steer } = Art.animalMotion;
  // Travel is measured at the root, including the scaled, parented rig of
  // a companion. Never rotate the unit or move the root away from its
  // combat bearing. Only the skeleton feels the acceleration and turn.
  function travel(actor, id) {
    const speed = { p: 0, v: 0 },
      yaw = { p: 0, v: 0 },
      side = { p: 0, v: 0 };
    const drag = { p: 0, v: 0 },
      roll = { p: 0, v: 0 },
      recoil = { p: 0, v: 0 };
    const load = { p: 0, v: 0 },
      shock = { p: 0, v: 0 };
    const axes = [speed, yaw, side, drag, roll, recoil, load, shock];
    const turn = steer(id === 1 ? 8.4 : id === 2 ? 5.5 : 12.8);
    const response = id === 1 ? 19 : id === 2 ? 28 : 22;
    const state = {
      x: 0,
      z: 0,
      c: 1,
      s: 0,
      size: 1,
      reset: true,
      counter: 0,
      angle: 0,
      stride: 0,
      support: 0.5,
      length: 0,
      width: 0,
      vx: 0,
      vz: 0,
      spin: 0,
      run: 0,
      push: 0,
      bank: 0,
      turn: 0,
      trail: 0,
      shake: 0,
      check: 0,
      crush: 0,
      landing: 0,
      lag: 0,
    };
    let then = -Infinity,
      walk = 0,
      touchdown = -Infinity;
    return (unit, t, m, hunt, range) => {
      const dt = t - then;
      const p = unit.footOrigin || actor.position,
        a = actor.rotation.y;
      const scale = Math.max(0.01, actor.scale.y),
        path = unit.walk || 0;
      const dx = (p.x - state.x) / scale,
        dz = (p.z - state.z) / scale;
      const distance = Math.hypot(dx, dz),
        step = path - walk;
      const reset =
        dt < 0 ||
        dt > 0.315 ||
        distance > 4.4 ||
        scale !== state.size ||
        (!unit.hunt && distance > Math.max(0.42, dt * 26));
      then = t;
      walk = path;
      state.x = p.x;
      state.z = p.z;
      state.size = scale;
      const lock = hunt?.fired || unit.landingBite;
      const align = hunt ? smooth(FrostWild.charge(hunt) / (id === 2 ? 0.38 : 0.91)) : 0;
      const facing = turn(a, t, lock ? 1 : Math.max(align, 1 - range), reset);
      state.lag = facing.lag;
      state.angle = facing.angle;
      state.c = Math.cos(facing.angle);
      state.s = Math.sin(facing.angle);
      if (reset) {
        for (const axis of axes) axis.p = axis.v = 0;
        state.stride = state.width = state.vx = state.vz = state.spin = state.length = state.counter = 0;
        state.support = 0.5;
        state.run = state.push = state.bank = state.turn = state.trail = state.shake = state.check = 0;
        state.crush = state.landing = 0;
        touchdown = -Infinity;
        state.reset = true;
        return state;
      }
      // Surface queries, hit stop and a still photograph all re-pose the
      // same timestamp. Never integrate twice or clear a planted toe.
      if (dt <= 0) return state;
      state.reset = false;
      const backing = id === 1 && hunt && !hunt.fired && (hunt.coil > 0 || step < 0);
      const walking = (step > 0 || backing) && !unit.fall && !(unit.stun > 0) && !lock;
      const turning = !lock && !unit.fall && !(unit.stun > 0);
      const spin = turning ? clamp(facing.spin, -8, 8) : 0;
      const carry = Math.exp(-dt * 22);
      state.counter = clamp(state.counter * carry + (spin * (1 - carry)) / 22, -0.33, 0.33);
      const lateral = walking ? (dx * state.c - dz * state.s) / dt : 0;
      const fore = walking ? (dx * state.s + dz * state.c) / dt : 0;
      const pace = walking ? distance / dt : 0;
      const effort = clamp(pace / (id === 1 ? 3.17 : id === 2 ? 1.93 : 2.18));
      spring(speed, effort, dt, 23);
      spring(load, effort, dt, 12);
      spring(yaw, clamp(spin * 0.414, -1, 1), dt, 22);
      spring(side, clamp(lateral * 0.417, -1, 1), dt, 16);
      spring(drag, yaw.p + 0.45 * side.p, dt, 11);
      rebound(roll, m.side, dt, response, 13.7);
      rebound(recoil, m.along, dt, response, 13.7);
      rebound(shock, m.k, dt, response, 13.7);
      state.run = speed.p;
      state.push = clamp((speed.p - load.p) * 3.06, -1, 1);
      state.turn = yaw.p;
      state.bank = clamp(0.86 * yaw.p + 0.61 * side.p, -1, 1);
      state.trail = drag.p;
      state.shake = roll.p;
      state.check = recoil.p;
      state.crush = shock.p;
      // A clean miss has no landingBite event. Remember the authored
      // touchdown while airborne, so the forequarters can absorb the
      // weight after the simulation has already closed the attack.
      if (id === 1) {
        if (unit.landingBite || unit.fall || unit.stun > 0 || (hunt && !hunt.fired)) touchdown = -Infinity;
        else if (hunt?.fired) touchdown = t + hunt.span - hunt.active;
        const age = t - touchdown;
        state.landing =
          !hunt && age >= 0 && age < 0.35
            ? 1.76 * Math.sin(25 * age) * Math.exp(-10 * age) * (1 - smooth((age - 0.2) / 0.15))
            : 0;
      }
      if (id === 3) return state;

      // Include the distance around a pivot, not just forward motion.
      // Carry a stopped stride to the next support pair instead of slowly
      // sliding the foot back under the hip as the run weight decays.
      const radius = id === 1 ? 0.59 : 1.3;
      const paceAtFoot = pace + Math.abs(spin) * radius;
      // Short steps on a tight pivot keep the loaded wolf paw on
      // its own side of the spine until the other diagonal is down.
      const pivoting = smooth((Math.abs(spin) * radius - pace) / 2.3);
      const strideLength = id === 1 ? 1.047 - 0.426 * pivoting : 1.158;
      // A familiar is much smaller than its wild counterpart. At a
      // sprint, shorten the time in stance rather than stretching the
      // bones or leaving a planted leg behind the moving trunk.
      const rate = Math.min(id === 1 ? 5.63 + 1.38 * pivoting : 6.83, paceAtFoot / strideLength);
      const length = rate > 0 ? paceAtFoot / rate : strideLength;
      state.length = Math.max(length, state.length - dt * 18);
      state.support = clamp((id === 1 ? 0.588 : 0.657) / state.length, 0.168, 0.5);
      state.width = Math.max(state.width - dt * 7.7, clamp(paceAtFoot / (id === 1 ? 1.61 : 1.18)));
      if (paceAtFoot > 0.036) {
        state.vx = lateral / paceAtFoot;
        state.vz = fore / paceAtFoot;
        state.spin = spin / paceAtFoot;
        state.stride = (state.stride + Math.min(0.35, rate * dt)) % 1;
      } else {
        const at = state.stride % 0.5;
        if (at > 1e-6) state.stride = (state.stride + Math.min(0.5 - at, dt * 3.43)) % 1;
      }
      return state;
    };
  }
  const seats = new WeakMap();
  // Mammalian forms have a rising line at the waist and full volume
  // through the shoulders. Sections are measured along the bone, with
  // their second transverse axis following the rib or the thigh.
  function muscle(f, sections, standing, coat, under) {
    const n = standing ? 12 : 20;
    const top = color(coat),
      low = color(under),
      silver = color(0x786a5d),
      buff = color(0xd4b187),
      tone = new T.Color();
    surface(
      f,
      furMat,
      n,
      sections.length - 1,
      (i, j) => {
        const a = (i * tau) / n,
          dx = Math.cos(a),
          dy = Math.sin(a);
        const [along, center, w, h] = sections[j];
        const edge = Math.abs(dx);
        const fade = standing
          ? smooth(0.16 + (0.51 * j) / (sections.length - 1) + 0.327 * dy)
          : smooth(0.276 - 0.716 * dy + 0.079 * Math.sin(along * 8));
        tone.copy(top).lerp(low, fade);
        if (!standing) {
          tone.lerp(silver, 0.236 * smooth(dy * 1.5) * smooth((-along - 0.28) * 4));
          tone.lerp(buff, smooth(-dy * 2 - 1) * smooth(1.06 + along));
        }
        const shade = 0.881 + 0.087 * edge - 0.172 * Math.pow(edge, 4) * Math.sin(16 * along + dy * 1.7);
        const p = w * dx,
          q = center + h * dy;
        return standing ? [p, along, q, shade, tone] : [p, q, along, shade, tone];
      },
      {
        wrap: true,
        normal: [standing ? 10 : 14, sections.length - 1],
        fast: [standing ? 7 : 10, standing ? 5 : 8],
      },
    );
  }
  function rack(f, path, base, tips) {
    const points = path.map((p) => new T.Vector3().fromArray(p)),
      u = new T.Vector3(1, 0, 0),
      v = new T.Vector3();
    const pigment = color(base),
      apex = color(tips),
      tone = new T.Color();
    const length = path.length - 1;
    // Transport the flute around curved tines. The root stays stained
    // while the worn tips pick up the pale colour of polished horn.
    surface(
      f,
      Art.horn(0).material,
      12,
      length,
      (i, j) => {
        if (!i) {
          const t = points[Math.min(j + 1, length)]
            .clone()
            .sub(points[Math.max(j - 1, 0)])
            .normalize();
          v.crossVectors(t, u).normalize();
          u.crossVectors(v, t).normalize();
        }
        const a = (i * tau) / 12,
          f = j / length;
        const r = path[j][3] * (1 + 0.076 * (1 - f) * Math.cos(a * 5));
        const p = points[j]
          .clone()
          .addScaledVector(u, r * Math.cos(a))
          .addScaledVector(v, r * Math.sin(a));
        tone.copy(pigment).lerp(apex, smooth(0.116 + f));
        return [p.x, p.y, p.z, 0.955 + 0.135 * (1 - f) * Math.cos(a * 5), tone];
      },
      { wrap: true, normal: [9, length], fast: [6, length] },
    );
  }
  function scales(f, d, j, z) {
    const y = 0.503 - 0.026 * j,
      w = 0.411 - 0.009 * j;
    const edge = color(0x83b2a1),
      base = color(0x22433f),
      tone = new T.Color();
    const point = (q, t, r = 0) => {
      const a = t * 1.43 + 0.087,
        h = 0.023 * (1 - Math.abs(q)) + r;
      return [
        d * (w + h) * Math.sin(a),
        y - 0.388 + (0.388 + h) * Math.cos(a),
        z + 0.132 - 0.329 * t + 0.144 * q * (1 - 0.943 * t ** 3),
      ];
    };
    surface(
      f,
      chased(0).material,
      4,
      6,
      (i, j) => {
        const q = i / 2 - 1,
          t = j / 6;
        const shade = smooth((t - 0.139) * 1.3);
        tone.copy(base).lerp(edge, 0.37 * shade + 0.147 * (i === 2));
        return [...point(q, t), 0.736 + 0.48 * t + 0.24 * (i === 2), tone];
      },
      { normal: [4, 4], fast: [2, 4] },
    );
    const path = [];
    for (let k = 0; k <= 6; k++) path.push([...point(0, k / 6, 0.008), 0.016 - (0.009 * k) / 6]);
    f.sweep(gold, path, 6);
    f.rock(pale, ...point(0, 0.811, 0.02), 0.044, 0.061, 0.051);
  }
  function canine(actor, studio) {
    const body = attach(actor),
      spine = new Form(),
      neck = new Form(),
      face = new Form(),
      jaw = new Form();
    const coat = Art.pelt(0x403b36),
      coal = Art.pelt(0x23222a),
      rust = Art.pelt(0x875438),
      mink = Art.pelt(0xb18457),
      cream = Art.pelt(0xead7ac),
      bone = Art.horn(0xe7c287),
      moss = 0x42725a,
      wild = 0x9dff70;
    const collar = chased(0x937035),
      bark = Art.pelt(0x60402e);
    muscle(
      spine,
      [
        [-0.843, 0.014, 0.014, 0.027],
        [-0.762, 0.018, 0.243, 0.289],
        [-0.646, 0.026, 0.332, 0.384],
        [-0.516, 0.054, 0.367, 0.412],
        [-0.371, 0.076, 0.344, 0.386],
        [-0.228, 0.084, 0.309, 0.344],
        [-0.141, 0.073, 0.294, 0.332],
        [-0.021, 0.047, 0.317, 0.374],
        [0.122, 0.019, 0.361, 0.451],
        [0.287, 0.004, 0.379, 0.484],
        [0.432, 0.008, 0.389, 0.497],
        [0.55, 0.014, 0.36, 0.483],
        [0.66, 0.061, 0.325, 0.398],
        [0.754, 0.092, 0.243, 0.299],
        [0.84, 0.137, 0.05, 0.061],
      ],
      false,
      coal,
      bark,
    );
    for (const d of sides) {
      for (let j = 0; j < 4; j++) scales(spine, d, j, 0.278 - 0.196 * j);
      for (let i = 0; i < 12; i++) {
        const q = i / 11,
          z = 0.42 - 0.971 * q;
        const m = 0.332 + 0.034 * Math.cos(7 * q);
        tuft(
          spine,
          i % 3 ? coat : bark,
          i % 4 ? rust : mink,
          [d * m * 0.922, 0.087 + 0.063 * q, z + 0.112],
          [d * (m + 0.042 * Math.sin(i * 3.774)), -0.253 + 0.16 * q + 0.038 * Math.cos(i * 2.3), z - 0.19],
          [0, 0.363, 1],
          0.101,
          0.437,
        );
      }
    }
    mount(body, spine);
    const ridge = new Form();
    for (let j = 0; j < 13; j++) {
      const z = 0.511 - 0.096 * j,
        y = 0.126 - 0.011 * j;
      tuft(
        ridge,
        coal,
        j % 3 ? coat : bark,
        [0, y - 0.071, z + 0.033],
        [0.044 * Math.cos(j * 4.2), y + 0.173 - 0.016 * j + 0.032 * Math.sin(j * 2.71), z - 0.239],
        [1, 0, 0],
        0.119,
        0.643,
      );
    }
    const hackles = mount(body, ridge, 0, 0.377, 0);
    neck.orb(coat, 0, 0.018, 0.046, 0.836, 0.981, 0.841, -0.351);
    const rand = Art.random(79);
    for (let layer = 0; layer < 3; layer++) {
      const n = layer === 1 ? 19 : 16;
      for (let j = 0; j < n; j++) {
        const a = ((j + layer * 0.417) * tau) / n,
          x = Math.sin(a),
          y = Math.cos(a);
        const r = 0.535 - 0.034 * layer + rand() * 0.102;
        const snowy = y < -0.467,
          fur = snowy ? mink : y > 0.36 ? coal : rust;
        tuft(
          neck,
          fur,
          snowy ? cream : j % 3 ? (y > 0.53 ? bark : mink) : coat,
          [x * 0.263, y * 0.332, 0.317 + layer * 0.083],
          [x * r, y * (r + 0.038) + (layer - 1) * 0.082, -0.352 + layer * 0.214 - rand() * 0.137],
          [y, -x, 0],
          0.136 - layer * 0.011,
          0.78,
          0.54,
        );
      }
    }
    const throat = mount(body, neck, 0, ...FrostPounce.neck);
    const armor = new Form();
    armor.hoop(collar, 0, 0.011, 0.066, 0.501, 0.059, -0.568, 0, 0, 24);
    for (const q of [-1, 1])
      armor.hoop(pale, 0, 0.011 + q * 0.024, 0.066 + q * 0.041, 0.533, 0.014, -0.568, 0, 0, 24);
    for (const d of sides) {
      for (let j = 0; j < 4; j++) {
        const a = 0.283 + 0.381 * j;
        const x = d * Math.sin(a) * 0.559,
          y = 0.011 - Math.cos(a) * 0.462,
          z = 0.066 + Math.cos(a) * 0.293;
        armor.rock(gold, x, y, z, 0.094, 0.12, 0.088, 0.18, 0, 0.33);
      }
      chain(armor, gold, [d * 0.509, 0.124, 0.081], [0, -0.427, 0.462], 0.15, 0.018, 9);
    }
    brooch(armor, bronze, wild, 0, -0.427, 0.462, 0.118);
    mount(throat, armor).name = "颈环";
    Art.plates.wolf(actor, throat);
    actor.userData.tack = body;
    face.orb(coat, 0, 0.051, 0.019, 0.714, 0.679, 0.667, -0.079);
    face.orb(rust, 0, 0.038, 0.076, 0.58, 0.496, 0.692, -0.231);
    const muzzle = [
      [0.193, -0.05, 0.228, 0.166],
      [0.268, -0.052, 0.192, 0.149],
      [0.359, -0.055, 0.174, 0.132],
      [0.447, -0.079, 0.178, 0.119],
      [0.535, -0.091, 0.163, 0.105],
      [0.602, -0.09, 0.13, 0.091],
      [0.648, -0.08, 0.106, 0.072],
      [0.665, -0.068, 0.074, 0.054],
      [0.672, -0.046, 0.046, 0.036],
    ];
    const soot = color(coal),
      mealy = color(cream),
      chestnut = color(rust),
      fur = new T.Color();
    surface(
      face,
      furMat,
      20,
      muzzle.length - 1,
      (i, j) => {
        const [z, y, w, h] = muzzle[j],
          a = (i * tau) / 20;
        const q = Math.sin(a),
          l = Math.cos(a);
        const fleck = smooth(0.426 - q * 1.54 + (j - 3) * 0.091);
        fur
          .copy(soot)
          .lerp(chestnut, q > 0.355 ? 0.596 : 0.116)
          .lerp(mealy, fleck);
        // Fold the muzzle into the nose pad. The dark lip and the
        // shadow on the chin leave only the actual teeth ivory.
        fur.lerp(soot, smooth((j - 4) * 0.239) * 0.482 + 0.411 * smooth((-q - 0.57) * 2.62));
        return [w * l, y + h * q, z, 0.872 + 0.104 * q, fur];
      },
      { wrap: true, normal: [16, 6], fast: [12, 5] },
    );
    face.sweep(
      Art.hide(0x301b1f),
      [
        [-0.129, -0.151, 0.537, 0.02],
        [-0.073, -0.168, 0.581, 0.014],
        [0, -0.161, 0.626, 0.023],
        [0.073, -0.168, 0.581, 0.014],
        [0.129, -0.151, 0.537, 0.02],
      ],
      7,
    );
    const ears = [],
      lids = [];
    const leather = Art.hide(0x231c20);
    const round = new T.IcosahedronGeometry(0.5, 1);
    face.mesh(round, leather, 0, -0.031, 0.651, 0.271, 0.142, 0.139);
    face.mesh(round, Art.hide(0x382c2f), 0, -0.016, 0.634, 0.235, 0.104, 0.156);
    face.sweep(
      black,
      [
        [0, -0.009, 0.708, 0.007],
        [0, -0.063, 0.707, 0.006],
        [0, -0.111, 0.659, 0.004],
        [0, -0.157, 0.628, 0.005],
      ],
      5,
    );
    // Fur grows up and out from the bridge, passing under the brow plates.
    for (let row = 0; row < 3; row++)
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.044 + 0.009 * Math.sin(row * 2 + i * 4);
        const baseY = 0.156 + row * 0.04 - 0.033 * Math.abs(i);
        const baseZ = 0.372 - row * 0.029 - x * x * 1.8;
        tuft(
          face,
          Math.abs(i) > 1 ? coat : Art.pelt(0x633724),
          i === 0 ? mink : rust,
          [x, baseY, baseZ - 0.068],
          [x * 1.73, baseY + 0.166 - 0.025 * Math.cos(row + i * 8), baseZ - 0.084 - 0.064 * row],
          [1, 0, 0],
          0.053,
          0.493,
          0.42,
        );
      }
    for (const d of sides) {
      face.mesh(round, 0x100c13, d * 0.064, -0.041, 0.702, 0.073, 0.047, 0.034, 0.037, d * 0.46, d * 0.28);
      face.sweep(
        Art.hide(0x51403d),
        [
          [d * 0.035, -0.051, 0.713, 0.004],
          [d * 0.046, -0.026, 0.717, 0.008],
          [d * 0.086, -0.019, 0.705, 0.008],
          [d * 0.111, -0.018, 0.688, 0.002],
        ],
        5,
      );
      face.sweep(
        0x341d1f,
        [
          [d * 0.032, -0.169, 0.602, 0.016],
          [d * 0.118, -0.183, 0.537, 0.027],
          [d * 0.146, -0.154, 0.405, 0.032],
          [d * 0.127, -0.136, 0.254, 0.011],
        ],
        7,
      );
      // Two rows of follicles along the curved sides of the muzzle.
      for (let j = 0; j < 6; j++) {
        const z = 0.431 + 0.023 * j;
        const x = 0.175 * Math.sqrt(1 - ((z - 0.436) / 0.226) ** 2);
        const y = -0.102 + (j % 2 ? 0.026 : -0.006);
        face.rock(leather, d * x, y, z, 0.014, 0.013, 0.014);
        const tilt = (j - 3) * 0.013;
        face.sweep(
          j % 3 ? 0xe4c89b : 0x9d795b,
          [
            [d * (x - 0.007), y, z, 0.0038],
            [d * (x + 0.082), y + 0.012 + tilt * 0.48, z + 0.034, 0.0032],
            [d * (x + 0.138), y + 0.004 + tilt, z + 0.041, 0.0021],
            [d * (x + 0.212 - j * 0.005), y - 0.033 + tilt * 1.8, z + 0.043 - 0.01 * j, 0.0005],
          ],
          3,
        );
      }
      for (let j = 0; j < 5; j++) {
        const x = d * (0.115 + 0.026 * j),
          y = -0.112 - 0.024 * j;
        tuft(
          face,
          cream,
          j % 2 ? mink : cream,
          [x, y + 0.026, 0.321],
          [d * (0.306 + 0.013 * j), y - 0.116, 0.11 + j * 0.01],
          [0, 1, 0],
          0.041,
          0.72,
        );
      }
      for (let i = 0; i < 3; i++) {
        const span = 0.046 + 0.014 * i;
        face.sweep(
          0xd6b888,
          [
            [d * (0.226 + i * 0.019), 0.129, 0.308, 0.004],
            [d * (0.309 + span), 0.212 - i * 0.011, 0.266, 0.00006],
          ],
          3,
        );
      }
      const eye = new Form();
      const shadow = color(0x17202b),
        leafGreen = color(0x55c04a),
        firefly = color(0xe2ff8e);
      // A convex almond set back into the orbital fur, with a darker
      // limbal ring. Only the narrow inner iris catches light at night.
      surface(
        eye,
        lit(0).material,
        12,
        6,
        (i, j) => {
          const u = i / 6 - 1,
            v = j / 3 - 1,
            arc = Math.sqrt(Math.max(0.004, 1 - u * u));
          const w = clamp(1 - u * u - (v * arc) ** 2);
          const f = smooth((w - 0.153) * 2.661);
          const dye = new T.Color()
            .copy(shadow)
            .lerp(leafGreen, f)
            .lerp(firefly, f * (0.44 + 0.27 * Math.cos(31 * u) - 0.23 * v));
          return [0.092 * u, 0.039 * v * arc, 0.019 + 0.028 * w, 0.942, dye];
        },
        { normal: [10, 5], fast: [8, 4] },
      );
      eye.mesh(round, black, -d * 0.012, 0, 0.047, 0.03, 0.062, 0.017);
      eye.rock(lit(0xfbffe0), -d * 0.026, 0.015, 0.056, 0.016, 0.014, 0.009);
      const socket = mount(face.group, eye, d * 0.167, 0.065, 0.355);
      socket.rotation.set(-0.19, d * 0.484, d * 0.303);
      lids.push(socket);
      face.sweep(
        black,
        [
          [d * 0.07, 0.051, 0.387, 0.008],
          [d * 0.149, 0.094, 0.385, 0.013],
          [d * 0.235, 0.111, 0.321, 0.019],
          [d * 0.307, 0.15, 0.264, 0.003],
        ],
        6,
      );
    }
    jaw.orb(0x361d22, 0, 0, 0.219, 0.299, 0.104, 0.497);
    jaw.orb(Art.pelt(0x886446), 0, -0.049, 0.194, 0.287, 0.113, 0.521);
    jaw.orb(0xa54c42, 0, 0.044, 0.248, 0.211, 0.044, 0.27);
    for (const d of sides) {
      // Broad cheeks, a swept eye, fluted ears and a bifurcated antler rack.
      for (let j = 0; j < 4; j++) {
        const x = d * (0.121 + j * 0.037);
        tuft(
          face,
          j < 1 ? cream : rust,
          j < 1 ? ivory : j === 3 ? coat : mink,
          [x, -0.095 + j * 0.067, 0.309 - j * 0.021],
          [d * (0.306 + j * 0.063), -0.324 + j * 0.107, -0.061 - j * 0.034],
          [0, 1, 0],
          0.108,
          0.8,
        );
      }
      face.orb(coal, d * 0.16, 0.071, 0.309, 0.238, 0.132, 0.128, -0.23, d * 0.52, d * 0.313);
      face.sweep(
        cream,
        [
          [d * 0.065, 0.079, 0.4, 0.029],
          [d * 0.161, 0.129, 0.357, 0.041],
          [d * 0.294, 0.171, 0.274, 0.001],
        ],
        6,
      );
      face.sweep(
        coal,
        [
          [d * 0.153, 0.036, 0.366, 0.021],
          [d * 0.25, -0.045, 0.331, 0.021],
          [d * 0.321, -0.081, 0.186, 0.006],
        ],
        6,
      );

      for (let j = 0; j < 4; j++) {
        face.tip(
          ivory,
          d * (0.128 - 0.011 * j),
          -0.181,
          0.331 + 0.067 * j,
          0.045,
          j === 3 ? 0.207 : 0.086,
          0.051,
          pi - 0.131,
        );
        jaw.tip(bone, d * 0.105, 0.045, 0.193 + 0.065 * j, 0.03, j === 3 ? 0.091 : 0.063, 0.036, 0.17);
      }
      const ear = new Form();
      tuft(
        ear,
        coal,
        coat,
        [-d * 0.041, -0.174, 0.043],
        [d * 0.218, 0.406, -0.125],
        [1, 0, 0],
        0.151,
        0.749,
        0.401,
      );
      tuft(ear, rust, mink, [0, -0.098, 0.123], [d * 0.2, 0.362, -0.074], [1, 0, 0], 0.093, 0.55, 0.444);
      ear.hoop(gold, d * 0.135, 0.13, 0.018, 0.066, 0.012, 0.051, pi / 3, 0, 10);
      for (let j = -2; j <= 2; j++) {
        tuft(
          ear,
          mink,
          j % 2 ? cream : rust,
          [d * 0.047 + j * 0.019, 0.013, 0.112],
          [d * (0.104 + 0.02 * j) + j * 0.031, 0.222 - 0.036 * Math.abs(j), 0.046],
          [1, 0, 0],
          0.027,
          0.39,
        );
      }
      ear.sweep(
        coat,
        [
          [d * 0.061, 0.021, 0.042, 0.052],
          [d * 0.205, 0.174, -0.039, 0.048],
          [d * 0.239, 0.446, -0.076, 0.001],
        ],
        6,
      );
      ears.push([d, mount(face.group, ear, d * 0.236, 0.222, -0.103)]);
      const horn = [
        [d * 0.126, 0.213, 0.012, 0.083],
        [d * 0.2, 0.353, 0.053, 0.069],
        [d * 0.377, 0.516, 0.003, 0.048],
        [d * 0.531, 0.703, -0.151, 0.037],
        [d * 0.681, 0.862, -0.19, 0.001],
      ];
      rack(face, horn, 0x76401f, 0xf9e2ae);
      rack(
        face,
        [
          [d * 0.289, 0.44, 0.027, 0.049],
          [d * 0.268, 0.536, 0.102, 0.042],
          [d * 0.27, 0.616, 0.129, 0.029],
          [d * 0.29, 0.72, 0.123, 0.017],
          [d * 0.304, 0.815, 0.099, 0.002],
        ],
        0x9f6a34,
        0xffefc7,
      );
      rack(
        face,
        [
          [d * 0.44, 0.589, -0.059, 0.044],
          [d * 0.547, 0.564, 0.006, 0.039],
          [d * 0.638, 0.58, 0.047, 0.028],
          [d * 0.716, 0.611, 0.084, 0.015],
          [d * 0.766, 0.659, 0.097, 0.003],
        ],
        0x80522c,
        0xf4c58a,
      );
      rack(
        face,
        [
          [d * 0.551, 0.729, -0.155, 0.033],
          [d * 0.517, 0.797, -0.154, 0.027],
          [d * 0.515, 0.829, -0.162, 0.024],
          [d * 0.54, 0.903, -0.194, 0.014],
          [d * 0.568, 0.963, -0.223, 0.001],
        ],
        0xac7943,
        0xfde1a9,
      );
      for (let j = 1; j < 4; j++) {
        const [x, y, z, r] = horn[j];
        face.hoop(j === 2 ? gold : bronze, x, y, z, r + 0.004, 0.011, pi / 2, 0.03, -d * 0.716, 10);
        if (j > 1) {
          const end = [x + d * 0.132, y + 0.118, z + 0.135];
          leaf(face, moss, 0x94bc64, [x, y, z], end, 0.054, lit(0x86dc5b));
          face.rock(lit(wild), ...end, 0.023, 0.032, 0.024);
        }
      }
      leaf(face, bronze, gold, [d * 0.301, 0.161, 0.25], [d * 0.017, 0.163, 0.367], 0.05);
      leaf(face, alloy(0x294841), gold, [d * 0.196, 0.332, 0.057], [d * 0.016, 0.151, 0.341], 0.084);
      for (let j = 0; j < 3; j++)
        face.rock(pale, d * (0.154 + j * 0.043), 0.18 + j * 0.009, 0.335 - j * 0.029, 0.026, 0.032, 0.027);
    }
    brooch(face, gold, wild, 0, 0.198, 0.334, 0.064);
    face.sweep(
      gold,
      [
        [0, 0.23, 0.317, 0.036],
        [0, 0.131, 0.36, 0.021],
        [0, 0.01, 0.521, 0.006],
      ],
      7,
    );
    for (const eye of lids) {
      const glint = Art.halo(wild, 0.207, 0.387);
      glint.position.z = 0.066;
      eye.add(glint);
    }
    for (const i of [-2, -1, 0, 1, 2]) {
      face.tip(
        Art.horn(ivory),
        i * 0.032,
        -0.183,
        0.581 - 0.007 * Math.abs(i),
        0.035,
        0.061,
        0.039,
        pi - 0.13,
      );
      jaw.tip(Art.horn(ivory), i * 0.029, 0.032, 0.412 - 0.008 * Math.abs(i), 0.031, 0.059, 0.039, 0.14);
    }
    // Canines taper from the dark socket, curving back towards the
    // opposite row. The tooth tips also serve as the visual stop points.
    const points = [];
    for (const d of sides) {
      face.orb(0x552123, d * 0.108, -0.161, 0.546, 0.094, 0.064, 0.113);
      const top = FrostPounce.tips[d > 0 ? 1 : 0];
      const lower = FrostPounce.tips[d > 0 ? 3 : 2];
      face.sweep(
        Art.horn(0xffdfa6),
        [
          [d * 0.11, -0.147, 0.531, 0.039],
          [d * 0.119, -0.176, 0.574, 0.032],
          [d * 0.121, -0.206, 0.612, 0.019],
          [...top, 0.0035],
        ],
        8,
      );
      jaw.sweep(
        bone,
        [
          [d * 0.099, 0.019, 0.355, 0.031],
          [d * 0.116, 0.072, 0.405, 0.023],
          [d * 0.114, 0.098, 0.428, 0.013],
          [...lower, 0.004],
        ],
        7,
      );
      for (let j = 0; j < 3; j++) {
        const f = 0.009 * j;
        face.sweep(
          cream,
          [
            [d * 0.153, -0.107 + f, 0.402 + 4 * f, 0.005],
            [d * 0.201, -0.115 + f, 0.467 + 5 * f, 0.0036],
            [d * (0.258 + f), -0.134 + f, 0.509 + 6 * f, 0.001],
          ],
          4,
        );
      }
      points[d > 0 ? 1 : 0] = new T.Vector3(...top);
      points[d > 0 ? 3 : 2] = new T.Vector3(...lower);
    }
    const head = mount(throat, face, 0, ...FrostPounce.skull);
    const mouth = mount(head, jaw, 0, ...FrostPounce.hinge);
    body.name = "躯干";
    throat.name = "颈侧";
    head.name = "狼首";
    mouth.name = "下颌";
    const nodeOf = (i) => (i < 2 ? head : mouth);
    const anchor = new T.Vector3(),
      offset = new T.Vector3(),
      nod = new T.Quaternion(),
      aim = new T.Quaternion(),
      look = new T.Euler();
    actor.userData.fangs = {
      body,
      throat,
      head,
      mouth,
      points,
      tip: (i) => nodeOf(i).localToWorld(points[i].clone()),
    };

    const tail = [];
    let node = body;
    for (let j = 0; j < 5; j++) {
      const f = new Form(),
        w = [0.137, 0.17, 0.188, 0.129, 0.063][j],
        tip = j === 4;
      f.sweep(
        tip ? cream : coal,
        [
          [0, 0, 0.058, w * 0.76],
          [0, 0, -0.126, w],
          [0, 0, -0.266, w * (tip ? 0.02 : 0.79)],
        ],
        9,
      );
      for (let i = 0; i < 9; i++) {
        const a = ((i + j * 0.439) * tau) / 9,
          x = Math.sin(a),
          y = Math.cos(a);
        const q = j <= 1 ? 1.35 : j === 2 ? 1.16 : j === 3 ? 0.86 : 0.58;
        const length = 0.319 + 0.074 * Math.sin(1.934 * i + 2.21 * j);
        tuft(
          f,
          tip ? mink : j % 2 ? coat : coal,
          tip ? cream : y < -0.34 ? mink : i % 3 ? bark : rust,
          [x * w * 0.794, y * w * 0.79, 0.048],
          [x * w * q, y * w * q - 0.035, -length],
          [y, -x, 0],
          w * 0.501,
          0.619,
          0.375,
        );
      }
      node = mount(node, f, 0, j ? 0 : 0.067, j ? -0.219 : -0.649);
      node.name = "狼尾";
      tail.push(node);
    }
    const legs = [];
    actor.userData.paws = legs;
    for (const front of [true, false])
      for (const d of sides) {
        const upper = new Form(),
          lower = new Form(),
          paw = new Form();
        const high = front ? 0.456 : 0.481,
          low = front ? 0.406 : 0.382,
          ankle = front ? 0.142 : 0.191;
        muscle(
          upper,
          [
            [0.185, -0.033, 0.027, 0.044],
            [0.121, -0.024, 0.122, front ? 0.112 : 0.159],
            [0.005, 0, 0.164, front ? 0.169 : 0.223],
            [-0.105, 0.014, 0.158, front ? 0.151 : 0.219],
            [-0.211, 0.036, 0.144, front ? 0.14 : 0.185],
            [-high * 0.688, 0.021, 0.12, 0.128],
            [-high + 0.044, 0.003, 0.097, 0.113],
            [-high, 0, 0.083, 0.089],
            [-high - 0.042, 0, 0.036, 0.048],
          ],
          true,
          front ? bark : coal,
          front ? mink : rust,
        );
        if (!front)
          for (let i = 0; i < 6; i++) {
            const z = -0.163 + 0.058 * i;
            tuft(
              upper,
              i % 2 ? coal : coat,
              i < 3 ? coat : bark,
              [d * 0.105, 0.108, z * 0.67],
              [d * (0.143 + 0.012 * Math.cos(i * 3)), -0.216 - 0.08 * Math.sin(i * 0.583), z - 0.09],
              [0, 0, 1],
              0.071,
              0.542,
            );
          }
        lower.sweep(
          front ? mink : rust,
          [
            [0, 0, 0, 0.09],
            [0, -low * 0.39, 0, 0.092],
            [0, -low * 0.81, 0, 0.051],
            [0, -low, 0, 0.067],
          ],
          9,
        );
        lower.turn(
          chased(0x875831),
          0,
          -low * 0.526,
          0,
          [
            [-0.097, 0.078],
            [-0.091, 0.085],
            [0.081, 0.103],
            [0.112, 0.105],
          ],
          1,
          9,
        );
        const cuff = new Form();
        cuff.sweep(
          coat,
          [
            [0, 0.08, 0, 0.084],
            [0, -0.017, 0, 0.086],
            [0, -ankle, 0, 0.067],
          ],
          8,
        );
        cuff.sweep(
          cream,
          [
            [0, -ankle * 0.642, 0, 0.079],
            [0, -ankle, 0, 0.076],
          ],
          8,
        );
        for (let i = 0; i < 3; i++) {
          const y = -0.06 * i;
          tuft(lower, mink, cream, [0, y, -0.062], [0.022, y - 0.131, -0.202], [1, 0, 0], 0.066, 0.66);
          lower.rock(gold, d * 0.089, -low * 0.31 + y, 0.031, 0.042, 0.044, 0.044);
        }
        for (const y of [-0.098, 0.076])
          lower.hoop(gold, 0, -low * 0.566 + y, 0, 0.095, 0.012, pi / 2, 0, 0, 10);
        if (front) {
          upper.orb(chased(0x315046), d * 0.115, 0.025, 0, 0.276, 0.399, 0.471);
          upper.hoop(bronze, d * 0.21, 0.055, 0, 0.146, 0.033, 0, pi / 2, 0, 12);
          upper.rock(lit(0x8edc67), d * 0.264, 0.051, 0, 0.056, 0.112, 0.112);
        }
        // Four weight-bearing toes. The pads and dewclaw become visible
        // when the leg leaves the ground during a lunge or a fall.
        const pads = Art.hide(0x352028);
        paw.orb(cream, 0, -0.012, 0.044, 0.237, 0.155, 0.25);
        paw.rock(pads, 0, -0.071, 0.036, 0.153, 0.042, 0.135);
        if (front) {
          cuff.sweep(
            Art.horn(0x483632),
            [
              [-d * 0.056, -0.052, 0.012, 0.017],
              [-d * 0.085, -0.078, 0.026, 0.014],
              [-d * 0.086, -0.097, 0.057, 0.002],
            ],
            5,
          );
        }
        for (const j of [-1.5, -0.5, 0.5, 1.5]) {
          const x = j * 0.059,
            t = Math.abs(j) < 1 ? 0.151 : 0.12;
          paw.orb(j * d < 0 ? mink : cream, x, -0.039, t, 0.079, 0.096, 0.115, 0, j * 0.126);
          paw.rock(pads, x, -0.078, t, 0.069, 0.036, 0.083);
          paw.sweep(
            Art.horn(0x312327),
            [
              [x, -0.027, t + 0.022, 0.025],
              [x * 1.045, -0.035, t + 0.063, 0.02],
              [x * 1.082, -0.057, t + 0.084, 0.012],
              [x * 1.15, -0.084, t + 0.094, 0.001],
            ],
            6,
          );
        }
        for (const j of [-2, -1, 0, 1, 2]) {
          tuft(
            cuff,
            coat,
            mink,
            [0.023 * j, -ankle * 0.8, 0.049],
            [0.034 * j, -ankle - 0.018, 0.121],
            [1, 0, 0],
            0.026,
            0.37,
            0.32,
          );
        }
        const a = mount(actor, upper, d * (front ? 0.263 : 0.228), 0, front ? 0.433 : -0.505),
          b = mount(a, lower, 0, -high, 0),
          c = mount(b, cuff, 0, -low, 0),
          foot = mount(c, paw, 0, -ankle, 0);
        a.name = front ? "前腿" : "后腿";
        foot.name = front ? "前爪" : "后爪";
        legs.push({ d, front, high, low, ankle, a, b, c, foot });
      }
    return ({
      unit,
      t,
      pre,
      burst,
      progress,
      wave,
      m,
      buckle,
      run,
      fall,
      side,
      track,
      flow,
      free,
      speed,
      focus,
      attack,
      release,
    }) => {
      // The incoming teeth follow the combat pose exactly. A checked
      // lunge keeps its current phase at contact, folds the neck and
      // plants the forepaws before the hindquarters sink under the load.
      const bite = unit.landingBite;
      const stopped = bite && !fall;
      const time = stopped ? clamp(bite.age / FrostPounce.clip) : 0;
      const stroke = stopped || (attack?.id === 1 && attack.fired && !fall);
      const u = stopped ? bite.phase : progress;
      const low = stopped ? bite.low : attack?.low;
      const action = stroke ? FrostPounce.pose(u, low) : null;
      // Commanding a moving companion is allowed mid-stride. Foot
      // cadence blends out through the crouch, before the sweep begins.
      if (action) run = 0;
      else if (unit.footOrigin) run *= 1 - pre;
      const ease = (x) => {
        const a = clamp(x);
        return a * a * (3 - 2 * a);
      };
      const fade = stopped ? FrostPounce.unload(bite) : release;
      const check = stopped
        ? Math.sin(pi * clamp(time / 0.77)) * (bite.held ? 1 : 0.64) * ease(bite.age / 0.043)
        : 0;
      const squat = stopped ? Math.sin(pi * clamp((time - 0.26) / 0.74)) : 0;
      if (action) {
        pre = action.pre * fade;
        burst = action.lift * fade;
      }
      const leap = burst,
        steps = unit.walk || 0,
        gait = tau * flow.stride;
      const charge = attack && !fall && !action ? FrostWild.charge(attack) : 0;
      const retreat = charge && (unit.footOrigin || attack.coil > 0) ? 1 - smooth((charge - 0.72) / 0.22) : 0;
      const feetFree = Math.max(free, retreat);
      const trot = run * ((1 - free) * Math.sin(steps) + free * Math.sin(gait));
      const breath = (1 - run) * free * Math.sin(t * 3.41);
      // The shoulder line rolls over the loaded diagonal. The head
      // anticipates a corner while the ears and tail follow behind it.
      const reach = flow.width * feetFree;
      const gallop = smooth((0.5 - flow.support) / 0.264);
      const settle = flow.landing;
      const brace = free * clamp(flow.crush, -0.3, 1);
      const shift = free * clamp(flow.shake, -1, 1);
      const press = Math.cos(2 * gait - 1.087);
      const drive =
        0.008 * breath +
        0.132 * settle +
        free *
          (0.112 * flow.push +
            0.032 * run * press +
            0.059 * flow.check +
            0.079 * gallop * Math.sin(gait - 0.519));
      const balance = free * (0.139 * flow.bank + 0.042 * run * Math.sin(gait) + 0.114 * flow.shake);
      const h =
        (action ? 1.034 + (action.h - 1.034) * fade : 1.034 - 0.266 * pre + 0.36 * leap) -
        0.326 * buckle +
        run * (0.051 * Math.sin(steps * 2) * (1 - free) - free * (0.038 * press + 0.064)) -
        0.127 * settle -
        0.079 * brace -
        0.01 * breath -
        0.626 * fall -
        squat * 0.176;
      const nose =
        (action ? action.pitch * fade : 0.147 * pre) +
        0.162 * m.along +
        0.277 * buckle -
        0.136 * check +
        0.127 * squat +
        drive;
      body.position.set(0.222 * balance + 0.059 * shift, h, -0.088 * pre + 0.076 * burst - check * 0.11);

      body.rotation.set(
        nose,
        0.076 * trot + 0.164 * m.twist - free * (0.106 * flow.turn + 0.66 * flow.counter),
        side * 1.132 * fall - 0.226 * m.side - balance,
      );
      throat.rotation.set(
        -0.163 * pre + 0.121 * trot - 0.141 * leap + 0.193 * m.along + 0.24 * buckle + 0.49 * fall,
        m.twist * 0.318,
        0.213 * m.side,
      );
      // Finish sighting before the first tooth sample. An idle head
      // swivel disappearing at takeoff otherwise moves all four tips.
      const scan = 1 - release * smooth((charge - 0.28) / 0.63);
      head.rotation.set(
        0.132 + scan * 0.041 * Math.sin(t * 3.91) - 0.351 * burst + 0.104 * m.along,
        -scan * 0.089 * Math.sin(t * 1.61) + 0.317 * m.twist,
        -0.159 * m.side,
      );
      // A circling wolf sights the knight along its muzzle. Absorb
      // shoulder roll at the neck so the head keeps its combat line,
      // even while the paws and spine counterbalance a loaded turn.
      const sight = free * focus,
        loose = 1 - sight;
      throat.rotation.y += loose * free * (0.226 * flow.turn - 0.046 * flow.trail - 0.072 * shift);
      throat.rotation.x -= loose * 0.409 * drive;
      head.rotation.x -= loose * (0.356 * drive + free * 0.079 * run * Math.sin(gait - 0.126));
      head.rotation.y += loose * free * (0.121 * flow.turn - 0.064 * flow.shake + 0.41 * flow.counter);
      head.rotation.z += loose * balance * 0.617;
      if (wave) {
        throat.rotation.y += wave.yaw * 0.58;
        head.rotation.z += wave.bank;
        head.rotation.x += wave.nod;
      }
      // The guard hairs rise with the warning snarl and flatten into
      // the leap. No socket or attack point inherits this extra motion.
      hackles.rotation.set(
        0.314 * pre - 0.213 * burst + 0.069 * run * Math.sin(2 * gait) - 0.138 * m.k,
        0.051 * flow.turn,
        0.074 * flow.shake,
      );
      const blink = Math.max(0, 1 - Math.abs((t % 4.59) - 3.28) * 13);
      const flinch = clamp(buckle * 0.7 + 0.86 * Math.abs(m.k) + fall);
      for (const eye of lids) {
        eye.scale.y = Math.max(0.042, 1 - Math.max(flinch, blink));
        eye.children.at(-1).visible = eye.scale.y > 0.24;
      }
      for (const [d, joint] of ears) {
        const alert = Math.max(0, Math.sin(t * 2.43 + d * 0.58)) ** 12;
        joint.rotation.set(
          -0.197 - 0.25 * pre - 0.53 * flinch + 0.19 * alert,
          d * (0.22 - 0.38 * alert - 0.35 * pre),
          -d * (0.22 + 0.24 * burst + 0.57 * flinch),
        );
        // Ear cartilage folds in the rush of air, then springs
        // forward as the jaws stop. The tooth joints remain untouched.
        joint.rotation.x += -0.212 * leap + 0.158 * check - 0.076 * squat + 0.215 * settle;
        joint.rotation.x +=
          free * (0.091 * flow.push - 0.072 * flow.check + 0.043 * run * Math.sin(2 * gait - 1.07));
        joint.rotation.y -= free * 0.138 * flow.turn;
        joint.rotation.z -= free * (0.132 * flow.shake + 0.068 * flow.trail);
        if (wave) {
          const j = wave.arms[d < 0 ? 0 : 1];
          joint.rotation.x -= Math.abs(j.flex) * 0.87;
          joint.rotation.z -= d * Math.abs(j.tilt) * 0.74;
        }
      }
      mouth.rotation.x = action
        ? 0.066 + (action.mouth - 0.066) * fade * (1 - ease(time / 0.344))
        : 0.066 + scan * 0.019 * Math.cos(t * 5.28) + 0.266 * pre + 0.147 * m.k;
      if (wave) mouth.rotation.x += 0.44 * Math.max(...wave.arms.map((a) => Math.abs(a.wrist)));
      throat.position.set(0, ...FrostPounce.neck);
      if (sight > 0) {
        const pace = speed * Math.sin(steps);
        const rise = 1.034 - 0.266 * pre + 0.36 * leap - 0.326 * buckle + 0.051 * Math.sin(steps * 2) * speed;
        look.set(nose - drive, 0.076 * pace + 0.164 * m.twist, body.rotation.z + balance);
        nod.copy(body.quaternion).invert();
        offset.set(-body.position.x, rise - h, 0).applyQuaternion(nod);
        nod.multiply(aim.setFromEuler(look));
        throat.position.lerp(anchor.copy(throat.position).applyQuaternion(nod).add(offset), sight);
        throat.rotation.x += 0.121 * sight * (pace - trot);
        throat.quaternion.premultiply(aim.identity().slerp(nod, sight));
      }
      if (action) {
        const idle = 1 - fade;
        throat.rotation.x =
          action.throat * fade - 0.219 * check + 0.133 * squat + idle * (0.193 * m.along + 0.24 * buckle);
        throat.rotation.y *= idle;
        throat.rotation.z *= idle;
        head.rotation.x =
          0.132 +
          (action.head - 0.132) * fade +
          0.227 * check +
          idle * (0.041 * Math.sin(t * 3.91) + 0.104 * m.along);
        head.rotation.y =
          idle * (-0.089 * Math.sin(t * 1.61) + 0.317 * m.twist) + (bite?.across || 0) * check * 0.262;
        head.rotation.z *= idle;
        if (stopped) {
          // Follow the point on the actual moving surface during tooth
          // compression. The arm yields first and the neck follows it.
          // Limit the extra excursion and release before the jaws close.
          const pin = seats.get(bite);
          if (pin && bite.age < 0.103) {
            if (!pin.local) {
              const v = body.worldToLocal(anchor.copy(pin.world));
              const tooth = nodeOf(bite.part).localToWorld(offset.copy(points[bite.part]));
              body.worldToLocal(tooth);
              // An unguarded flank can recess behind the shoulder. Turn
              // the neck to face that triangle, then carry the shoulders
              // into the bite. The leg solver below keeps the pads planted.
              if (!unit.bonded && !bite.held) {
                const aim = v.clone().sub(throat.position);
                const ray = tooth.sub(throat.position);
                const turn = Math.min(0.86, 0.224 / ray.angleTo(aim));
                nod.setFromUnitVectors(ray.clone().normalize(), aim.normalize());
                pin.nod = new T.Quaternion().slerp(nod, turn);
                tooth.applyQuaternion(pin.nod).add(throat.position);
                const drive = v.clone().sub(tooth).applyQuaternion(body.quaternion);
                pin.lean = clamp(drive.z * 0.38, -0.073, 0.106);
                tooth.add(drive.set(0, 0, pin.lean).applyQuaternion(body.quaternion.clone().invert()));
              }
              pin.local = v.sub(tooth).clone().clampLength(0, 0.278);
            }
            const correction = 1 - ease(bite.age / 0.103);
            if (pin.nod) {
              throat.quaternion.premultiply(nod.identity().slerp(pin.nod, correction));
              body.position.z += pin.lean * correction;
            }
            if (bite.age < 0.053) {
              const v = pin.joint.localToWorld(anchor.copy(pin.at));
              body.worldToLocal(v);
              const tooth = nodeOf(bite.part).localToWorld(offset.copy(points[bite.part]));
              body.worldToLocal(tooth);
              v.sub(tooth).addScaledVector(pin.local, -correction).clampLength(0, 0.172);
              throat.position.addScaledVector(v, 1 - ease((bite.age - 0.012) / 0.041));
            }
            throat.position.addScaledVector(pin.local, correction);
          }
        }
      }

      tail.forEach((joint, j) => {
        const late = j * 0.25,
          delay = (1 - late) * flow.turn + late * flow.trail;
        const whip =
          0.107 * leap * Math.sin(tau * u - j * 0.527) +
          0.088 * check * Math.cos(pi * time - j * 0.496) -
          0.056 * squat +
          (0.093 - 0.17 * late) * settle;
        joint.rotation.set(
          (j ? -0.112 + 0.154 * Math.cos(t * 4 + j) : -0.42 + 0.654 * pre + 0.25 * leap) +
            whip +
            free * (0.043 * run * Math.cos(2 * gait - j * 0.738) + 0.076 * flow.push - 0.048 * flow.check),
          0.211 * Math.sin(t * 2.01 - j * 0.536) +
            0.13 * run * ((1 - free) * Math.sin(steps - j * 0.61) + free * Math.sin(gait - j * 0.61)) +
            0.139 * m.side +
            free * (0.163 * delay + (0.14 - 0.063 * late) * flow.shake),
          free * 0.071 * flow.trail,
        );
      });
      // Two-link inverse kinematics. Keep the diagonal pair in stance planted
      // while the opposite paws clear the ground and advance to the next step.
      for (const [i, l] of legs.entries()) {
        const { a, b, c, foot, front, d, high, low, ankle } = l;
        const f = front ? 1 : -1;
        const phase = steps + (f * d > 0 ? pi : 0);
        // Move the left pair out of phase at a gallop. The rear
        // paws catch the trunk, then the forepaws take the load.
        const cycle = (1 + flow.stride + (f * d > 0 ? 0.5 : 0) - (d < 0 ? 0.321 * gallop : 0)) % 1;
        const swing = clamp((cycle - flow.support) / (1 - flow.support));
        // Stance travels back relative to the trunk, then the toe
        // recovers forward in air. Include lateral and tangential
        // velocity so a circling wolf does not run straight ahead.
        const heel = Math.sin(pi * swing);
        // In the stationary crouch step the hocks out one at a time.
        // Backing out of close range uses the actual receding floor.
        const place = front || retreat ? 0 : Math.sin(pi * clamp((charge - (d > 0 ? 0.378 : 0.057)) / 0.293));
        const lift =
          (1 - feetFree) * Math.max(0, Math.sin(phase)) * run +
          feetFree * heel * (0.46 + 0.54 * heel) * Math.max(flow.width * 0.88, flow.run) +
          0.384 * place * place * release;
        const stride =
          reach * (cycle < flow.support ? 1 - (2 * cycle) / flow.support : 2 * smooth(swing) - 1) * 0.26;
        const across = stride * (flow.vx + flow.spin * (front ? 0.542 : -0.569));
        const offset = (front ? 0.263 : 0.228) * d;
        const ahead = stride * (flow.vz - flow.spin * offset);
        const weight = wave?.arms[d < 0 ? 0 : 1];
        const bend = weight ? Math.abs(front ? weight.pitch : weight.flex) * (front ? 0.164 : 0.07) : 0;
        const y = h - bend - 0.153 * f * nose + (front ? 0 : -0.026) + side * fall * d * 0.117;
        // Transfer the trunk to the planted diagonal while the free
        // scapula slides forward. Keep the toes under the IK solver.
        a.position.x = offset + 0.68 * body.position.x;
        // Reach the shoulder down before the trunk lands. Otherwise an
        // extended elbow can immediately pull a fresh toe off the ground.
        const extend = front && action ? ease((u - 0.605) / 0.241) * (1 - ease((u - 0.866) / 0.134)) : 0;
        a.position.y = y - offset * (balance + 0.19 * m.side) + (front ? 0.026 : 0.012) * lift;
        a.position.y -= (low ? 0.054 : 0.151) * extend * fade;
        a.position.z = (front ? 0.433 : -0.505) + body.position.z;
        a.position.z += (front ? 0.194 : 0.086) * ahead - f * 0.041 * settle;
        const tilt = front ? -0.083 : -0.319;
        const z =
          (front ? 0.097 : -0.067) +
          0.229 * Math.cos(phase) * run * (1 - feetFree) +
          ahead +
          f * 0.448 * leap * (front ? 1 - ease(time / 0.51) : 1) +
          (front ? 0.147 : 0.028) * squat +
          f * 0.133 * pre +
          f * (front ? 0.283 : 0.095) * buckle -
          0.138 * fall;
        if (!fall) {
          // Forepaws spread under the shoulder before the rear pair
          // drops. A glancing blow loads the leading side first.
          const flight = front ? 1 - ease((u - 0.672 + d * 0.012) / 0.238) : ease((u - 0.046) / 0.164);
          const arc =
            leap *
            (low ? 0.618 : 1) *
            flight *
            (front ? 1 - ease((time - 0.012 + 0.025 * d * (bite?.across || 0)) / 0.504) : 1);
          const roll = d * (0.027 + 0.125 * pre + 0.196 * buckle) + clamp(across / 0.87, -0.182, 0.182);
          track.place(i, l, z, roll, lift, arc, !!action, bite?.load || 1, squat);
          continue;
        }
        const down =
          y -
          0.091 -
          ankle * Math.cos(tilt) -
          0.185 * lift -
          0.512 * leap * (front ? 1 - ease(time / 0.52) : 1) -
          0.128 * fall;
        const dist = clamp(Math.hypot(z, down), 0.193, high + low - 0.005);
        const flex = Math.acos(clamp((high * high + low * low - dist * dist) / (2 * high * low), -1, 1));
        const shoulder = Math.acos(clamp((dist * dist + high * high - low * low) / (2 * high * dist), -1, 1));
        a.rotation.set(
          -Math.atan2(z, down) + f * shoulder,
          0,
          d * (0.027 + 0.125 * pre + 0.196 * buckle) + side * 1.055 * fall,
        );
        b.rotation.x = -f * (pi - flex);
        c.rotation.x = -a.rotation.x - b.rotation.x + tilt - 0.715 * leap * f;
        foot.rotation.x = -tilt + 0.391 * lift + 0.517 * leap;
      }
    };
  }
  // Read the finish of the triangle selected by the blade or projectile.
  // The part and its moving joint survive batching, folding and recoil.
  // Armour strain, penetration and damage keep the simulation's material.
  function covering(actor, id, spot, q) {
    const data = actor.userData;
    const tag = Math.round(data.hitSurface.geom.attributes.finish.getX(spot.match / 3) * 1000);
    let joint = spot.joint;
    while (joint && !joint.name && joint !== actor) joint = joint.parent;
    let garment = joint?.name || "躯干";
    function face(material, coating = null) {
      return { ...q, garment, material, coating, elastic: FrostPhysics.surfaces[material][0] };
    }
    if (tag === 911) return face("bronze", id === 2 ? "赤铜" : "黄铜");
    if (tag === 816) return face("bronze", "铜锈");
    if (tag === 1120) return id === 3 ? face("plate", "錾纹钢") : face("bronze", "錾铜");
    if (tag === 1380) return face("plate", "珐琅");
    if (tag === 1000) return face("plate");
    if (tag === 2000) return id === 2 ? face("bronze", "熔铜") : face("crystal");
    if (tag === -3000 || tag === -2000) {
      const soft = tag === -3000 ? face("cloth", "翎羽") : face("hide", "绒毛");
      // Carry just the original pigment, never the draw or its hit flash.
      soft.fibre = new T.Color().fromArray(data.hitSurface.base, spot.match).getHex();
      return soft;
    }
    if (id === 1 && tag === -4000) {
      // Teeth and branching horns share the skull pivot. Joint-local
      // height distinguishes them even at the bottom of a lunge.
      if (joint === data.fangs.head) garment = spot.local.y > 0.1 ? "枝角" : "狼牙";
      else if (joint === data.fangs.mouth) garment = "狼牙";
      else garment = "爪尖";
      return face("bone", "角质");
    }
    if (id === 2) return tag === -4000 ? face("bone", "骨刻盘") : face("bronze");
    if (id === 3 && (tag === -4000 || tag === 0)) {
      if (joint === data.pinion[1]) {
        if (spot.joint !== joint || spot.local.z < 0.39 || Math.abs(spot.local.x) > 0.116) return face("hide");
        garment = "钩喙";
      }
      return face("bone", "角质");
    }
    return face("hide");
  }
  function create(id, studio = false, tack = null) {
    const actor = new T.Group();
    const routine = [canine, automaton, raptor][id - 1](actor, studio);
    // Tack registers its launch sockets on the original root.
    const tackPose = tack?.(actor.userData.tack);
    // The common pivot carries the entire skeleton. Keep the combat
    // root and the batched draw in the authoritative world frame.
    const skeleton = new T.Group();
    skeleton.add(...actor.children);
    actor.add(skeleton);
    const footprint = Art.shadow(
      ...[
        [1.96, 3.19, 0.875],
        [3.28, 2.68, 0.78],
        [1.93, 1.45, 0.711],
      ][id - 1],
    );
    actor.add(footprint);
    const skin = Art.articulate(actor, studio, { local: true, rigid: true });
    if (!studio) {
      for (const [side, { node }] of actor.userData.plates) {
        node.parent.name = "甲扣";
        node.name = side
          ? (side > 0 ? "左" : "右") + ["肩甲", "腹甲", "翼甲"][id - 1]
          : id === 2 ? "额甲" : "胸甲";
      }
      actor.userData.hitSurface.skipDetached = true;
      actor.userData.covering = (spot, q) => covering(actor, id, spot, q);
    }
    const track = actor.userData.paws ? Art.paws.bind(actor, actor.userData.paws) : null;
    const follow = travel(actor, id);
    let step = 0,
      speed = 0,
      clock = 0,
      attack = null,
      brokenAt = null,
      floor = null;
    actor.userData.pose = (unit, t, game) => {
      const dead = (unit.fall || 0) > 0;
      // An interruption removes the move before resolving the impact
      // surface. Retain only its last visual sample during hit stop and
      // lower the limbs from that pose. Never advance a cancelled attack.
      if (unit.hunt || dead || unit.landingBite || t < clock || t - clock > 0.315) {
        attack = dead || unit.landingBite ? null : unit.hunt;
        brokenAt = null;
      } else if (attack && brokenAt === null) {
        if (unit.stun > 0 || unit.reaction?.hit.broken) brokenAt = t;
        else attack = null;
      }
      const relax = id === 1 ? 0.181 : id === 2 ? 0.227 : 0.239;
      const release = brokenAt === null ? 1 : 1 - smooth((t - brokenAt) / relax);
      if (release === 0) {
        attack = null;
        brokenAt = null;
      }
      const p = attack;
      const progress = dead || !p || p.time > 0 ? 0 : FrostWild.progress(p);
      const pre = !p ? 0 : release * Math.sin(pi * 0.5 * FrostWild.charge(p)) * (1 - clamp(progress * 3.61));
      const burst = release * Math.sin(progress * pi);
      const m = Art.motion.sample(actor, unit, id === 2 ? 1.45 : 0.971);
      const buckle = Art.motion.stagger(unit);
      const x = unit.x || 0,
        z = unit.z || 0;
      const still = x === actor.position.x && z === actor.position.z;
      actor.position.set(x, -m.sink * 1.72, z);
      actor.rotation.y = unit.angle || 0;
      const walking = unit.walk && unit.walk !== step && !(unit.stun > 0) && !dead;
      // A turntable can supply a stride clock without translating the
      // model. Move only its virtual floor, in the same units as the wild
      // gait. Live enemies and parented familiars always use real travel,
      // even when a blocked move increments the walk counter.
      if (
        game ||
        unit.footOrigin ||
        unit.bonded ||
        !still ||
        p ||
        unit.landingBite ||
        dead ||
        t < clock ||
        t - clock > 0.315
      )
        floor = null;
      else if (walking && unit.walk > step && t > clock) {
        floor ??= { x, z };
        const stride = (unit.walk - step) / (id === 2 ? 4.11 : 3.71);
        floor.x += Math.sin(actor.rotation.y) * stride;
        floor.z += Math.cos(actor.rotation.y) * stride;
      }
      const target = walking && (!game || !still || p) ? 1 : 0;
      speed += (target - speed) * (1 - Math.exp(-clamp(t - clock, 0, 0.12) * 23));
      step = unit.walk;
      clock = t;
      const side = (unit.reaction?.hit.side ?? 1) < 0 ? -1 : 1;
      const wave = FrostLimbs.sample(unit);
      const motion = floor ? { ...unit, footOrigin: floor } : unit;
      // The press presents its original plate and pincer surfaces in
      // sword reach. Both contact prediction and the rendered pose read
      // the same range, independent of a hit being accepted or rejected.
      const hero = !unit.bonded && game?.h;
      const gap =
        hero && Number.isFinite(hero.x) && Number.isFinite(hero.z)
          ? Math.hypot(hero.x - x, hero.z - z)
          : Infinity;
      const focus = id === 1 ? smooth((4.89 - gap) / 0.68) : smooth(gap - 1.12) * smooth(4.34 - gap);
      const range = id === 2 ? smooth((gap - 2.06) / 1.1) : 1;
      const flow = follow(motion, t, m, attack, range);
      skeleton.rotation.y = flow.lag;
      track?.begin(motion, t, flow.angle, flow.reset);
      let free = dead || unit.landingBite ? 0 : range;
      if (p) {
        const aim = p.fired
          ? id === 3
            ? 1 - smooth((progress - 0.58) / 0.42)
            : 1
          : smooth(FrostWild.charge(p) * 3.7);
        free *= 1 - release * aim;
      }
      const run = speed + (flow.run - speed) * free;
      routine({
        t,
        unit,
        wave,
        progress,
        pre,
        burst,
        m,
        buckle,
        run,
        side,
        fall: m.fall,
        track,
        flow,
        free,
        speed,
        focus,
        range,
        attack,
        release,
      });
      const bite = unit.landingBite;
      const air = bite && !dead ? Math.sin(pi * bite.phase) * FrostPounce.unload(bite) : burst;
      if (id === 1) footprint.scale.set(1 + air * 0.172, 1 + air * 0.117, 1);
      footprint.material.opacity =
        (id === 3 ? 0.52 : 0.817) * (1 - air * (id === 1 ? 0.473 : 0.327)) * (1 - m.sink);
      if (actor.userData.altitude || footprint.userData.onHill)
        Art.footing.shade(actor, footprint, unit.footOrigin);
      Art.plates.pose(actor, unit);
      tackPose?.(t, run, burst, unit);
      skin();
    };
    actor.userData.pose({ x: 0, z: 0, angle: 0, walk: 0, hp: 1, max: 1 }, 0);
    return actor;
  }
  // A six-footed press advances one tripod at a time. Store stance
  // points on the ground, not relative to the moving chassis. Recompute
  // their polar offsets for the existing piston solver each frame.
  function tread(leg, flow, hunt, fall, lift, tilt, radius, reverse, release) {
    const { d, n, hip } = leg;
    const { x, z, c, s, size } = flow;
    const foot = leg.contact;
    if (hunt || fall) {
      if (hunt && foot.ready && !flow.reset) {
        lift = foot.lift;
        tilt = foot.tilt;
        radius = foot.radius;
      }
      foot.ready = false;
      if (fall || flow.reset) foot.twist = 0;
      const pose = Art.hydraulics.plant(leg, hunt, lift, tilt, radius, reverse);
      // A stunned press lets each lifted leg settle in place before
      // the ground solver takes over the same contact patch.
      if (release < 1) {
        pose.lift *= release;
        foot.tilt = pose.tilt;
        foot.radius = pose.radius;
        foot.settling = true;
      }
      return pose;
    }
    leg.brace = null;
    if (foot.settling && !flow.reset) {
      const u = hip.position.x + d * foot.radius * Math.cos(foot.tilt);
      const v = hip.position.z - d * foot.radius * Math.sin(foot.tilt);
      foot.x = x + size * (c * u + s * v);
      foot.z = z + size * (c * v - s * u);
      foot.bearing = flow.angle + foot.tilt + foot.twist;
      foot.ready = true;
      foot.air = false;
    }
    foot.settling = false;
    const a = hip.position.x + d * radius * Math.cos(tilt);
    const b = hip.position.z - d * radius * Math.sin(tilt);
    // The three legs in each tripod take shorter, staggered turns
    // carrying the load when the press races to catch up.
    const tripod = n === 0 ? d > 0 : d < 0;
    const k = (1 + flow.stride + (tripod ? 0.5 : 0) + n * (0.5 - flow.support) * 0.5) % 1;
    const swing = clamp((k - flow.support) / (1 - flow.support));
    // Forecast the ground patch at touchdown. Reduce the lead across
    // the swing so the toe is already braking before it lands.
    const step = k < flow.support ? -k : 1 - k;
    const reach = (0.5 * flow.support * flow.length + Math.min(0.394, step * flow.length)) * flow.width;
    const yawAhead = reach * flow.spin,
      ca = Math.cos(yawAhead),
      sa = Math.sin(yawAhead);
    const u = ca * a + sa * b + reach * (flow.vx + flow.vz * yawAhead * 0.5);
    const v = ca * b - sa * a + reach * (flow.vz - flow.vx * yawAhead * 0.5);
    const tx = x + size * (c * u + s * v),
      tz = z + size * (c * v - s * u);
    const bearing = flow.angle + tilt + yawAhead;
    if (flow.reset || !foot.ready || (!swing && foot.air)) {
      foot.x = tx;
      foot.z = tz;
      foot.bearing = bearing;
      foot.ready = true;
    }
    foot.air = swing > 0;
    const transfer = smooth(swing);
    const dx = (foot.x + (tx - foot.x) * transfer - x) / size;
    const dz = (foot.z + (tz - foot.z) * transfer - z) / size;
    // A sudden change of facing must not drag a knee across its
    // opposite hip while the tripod is still in the air.
    const rx = d * Math.max(0.252, d * (c * dx - s * dz - hip.position.x));
    const rz = s * dx + c * dz - hip.position.z;
    const yaw = Math.atan2(-d * rz, d * rx);
    const turn = bearing - foot.bearing;
    const carry = foot.bearing + transfer * Math.atan2(Math.sin(turn), Math.cos(turn)) - flow.angle - yaw;
    foot.twist = clamp(Math.atan2(Math.sin(carry), Math.cos(carry)), -0.68, 0.68);
    foot.radius = clamp(Math.hypot(rx, rz), 0.496, 1.389);
    foot.tilt = yaw;
    const toe = Math.sin(pi * swing);
    foot.lift = 0.251 * toe * (0.46 + 0.54 * toe);
    return foot;
  }
  // The forelegs carry the longest guards. Their keel runs along local
  // +Y on both sides, away from the boiler even as the knee folds.
  function legCast(shin, d, n, iron, copper, heat) {
    const length = 1 + 0.081 * n;
    const mold = [
      [0.029, 0.02, 0.121, 0.111, 0x39232a],
      [0.112, 0.039, 0.171, 0.166, 0x592d24],
      [0.138, 0.046, 0.186, 0.192, 0xecaf68],
      [0.155, 0.046, 0.192, 0.194, 0x944323],
      [0.198, 0.046, 0.191, 0.187, 0x392e30],
      [0.216, 0.049, 0.202, 0.186, 0x651c1b],
      [0.302, 0.056, 0.181, 0.168, 0xb0492a],
      [0.452, 0.036, 0.144, 0.143, 0x812821],
      [0.568, 0.018, 0.115, 0.099, 0x42202a],
      [0.587, 0.014, 0.123, 0.1, 0xb37b48],
      [0.611, 0.018, 0.108, 0.093, 0x603d2a],
      [0.749, 0.013, 0.048, 0.033, 0x262731],
    ];
    const steps = 14;
    surface(
      shin,
      Art.verdigris(0).material,
      steps,
      mold.length - 1,
      (i, j) => {
        const a = (tau * i) / steps,
          [x, y, ry, rz, pigment] = mold[j];
        const f = Math.cos(a),
          r = Math.sin(a),
          flute = Math.max(0, f);
        const end = x * length + flute * (j > 7 ? 0.038 : 0);
        const basis = 0.827 + 0.429 * f + 0.126 * Math.cos(4 * a) - 0.183 * Math.cos(6 * a);
        return [d * end, y + f * ry * (1 + 0.141 * flute), r * rz, basis, color(pigment)];
      },
      { wrap: true, reverse: d < 0, normal: [10, 10], fast: [8, 7] },
    );
    const upper = [
      [0.112, 0.195, 0.051],
      [0.152, 0.289, 0.069],
      [0.216, 0.318, 0.086],
      [0.301, 0.306, 0.083],
      [0.446, 0.249, 0.067],
      [0.592, 0.176, 0.043],
      [0.78, 0.081, 0.009],
    ];
    surface(
      shin,
      iron.material,
      6,
      6,
      (i, j) => {
        const [x, y, w] = upper[j],
          a = (tau * i) / 6,
          k = Math.cos(a);
        const c = i === 0 || i === 6 ? 0xffd589 : i === 2 || i === 4 ? 0x63331f : 0xb56d2a;
        return [d * x * length, y + w * (k * 0.634 - 0.511), w * Math.sin(a), 0.86 + 0.343 * k, color(c)];
      },
      { wrap: true, reverse: d < 0, normal: [6, 5], fast: [4, 4] },
    );
    // Steel crest, cooling ports, and a copper supply tube running down
    // the back of the greave. The chrome ram keeps its full travel.
    for (const k of sides) {
      const p = (x, y, z) => [x * d * length, y, k * z];
      shin.beam(copper, [d * 0.344, -0.025, k * 0.13], [d * 0.983, 0.002, k * 0.063], 0.034, 0.031);
      for (let i = 0; i < 3; i++) {
        const x = 0.225 + 0.087 * i,
          y = 0.04 - 0.011 * i,
          r = 0.191 - 0.013 * i;
        const a = p(x, y - 0.068, r - 0.007),
          b = p(x + 0.063, y + 0.081, r + 0.003),
          c = p(x + 0.114, y + 0.084, r - 0.004),
          e = p(x + 0.023, y - 0.072, r - 0.001);
        shin.face(iron, [
          p(x - 0.023, y - 0.091, r - 0.021),
          p(x + 0.045, y + 0.104, r - 0.015),
          p(x + 0.139, y + 0.104, r - 0.018),
          p(x + 0.037, y - 0.092, r - 0.012),
        ]);
        shin.face(heat, [a, b, c, e], undefined, [0.24, 1.198, 0.831, 0.391]);
        shin.face(bronze, [b, p(x + 0.084, y + 0.117, r - 0.011), p(x + 0.121, y + 0.111, r - 0.02), c]);
      }
    }
    shin.rod(iron, 1.074 * d, 0, 0, 0.19, 0.106, 0.19, 0, 0, pi / 2);
    shin.rod(copper, 1.053 * d, 0, 0, 0.228, 0.048, 0.228, 0, 0, pi / 2);
    shin.rod(gold, 1.096 * d, 0, 0, 0.201, 0.018, 0.201, 0, 0, pi / 2);
  }
  function automaton(actor, studio) {
    const iron = alloy(0x303444),
      carbon = alloy(0x171b29),
      copper = chased(0xb66330),
      carmine = lacquer(0x942b22),
      silk = alloy(0x678191),
      heat = lit(0xff571f),
      core = lit(0xffcf5e);
    const caps = [];
    const frame = attach(actor),
      boiler = new Form(),
      engine = new Form(),
      visor = new Form();
    const base = new Form();
    base.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.407, 0.226],
        [-0.276, 0.432],
        [-0.097, 0.514],
        [0.134, 0.495],
        [0.238, 0.307],
      ],
      1.419,
      14,
    );
    for (const [y, r] of [
      [-0.282, 0.463],
      [-0.156, 0.528],
      [0.109, 0.522],
    ]) {
      base.turn(
        y === -0.156 ? bronze : copper,
        0,
        y,
        0,
        [
          [-0.059, r * 0.912],
          [-0.044, r],
          [0.035, r],
          [0.056, r * 0.943],
        ],
        1.426,
        14,
      );
    }
    mount(frame, base);
    // The vessel is hottest in the middle. Soot at the foot of each
    // casting, cold shoulders and exposed edges break up the broad shell.
    const bowl = [
      [-0.411, 0.213, 0x242331],
      [-0.356, 0.406, 0x362931],
      [-0.278, 0.504, 0x773423],
      [-0.204, 0.537, 0xad381b],
      [-0.116, 0.567, 0x591916],
      [-0.073, 0.585, 0x842517],
      [0.051, 0.621, 0xc85b29],
      [0.132, 0.609, 0x832f1f],
      [0.191, 0.59, 0x2e2126],
      [0.293, 0.526, 0x411924],
      [0.37, 0.463, 0x933620],
      [0.43, 0.39, 0xb56339],
      [0.48, 0.275, 0x5b312a],
      [0.51, 0.209, 0x172435],
    ];
    surface(
      boiler,
      carmine.material,
      42,
      bowl.length - 1,
      (i, j) => {
        const [y, r, tint] = bowl[j],
          a = (i * tau) / 42;
        const basis = i % 3 === 0 ? 0.54 : i % 3 === 1 ? 1.065 : 0.862;
        return [r * Math.sin(a), y, r * 1.143 * Math.cos(a), basis, color(tint)];
      },
      { wrap: true, normal: [28, 10], fast: [14, 8] },
    );
    for (let j = 0; j < 14; j++) {
      const a = (tau * j) / 14;
      const rib = (r, y, w) => [Math.sin(a) * r, y, Math.cos(a) * r * 1.154, w];
      boiler.sweep(
        j % 2 ? iron : copper,
        [
          rib(0.4, -0.329, 0.039),
          rib(0.574, -0.133, 0.051),
          rib(0.604, 0.127, 0.06),
          rib(0.443, 0.411, 0.048),
          rib(0.197, 0.531, 0.034),
        ],
        6,
      );
      if (j % 2) {
        boiler.sweep(heat, [rib(0.586, -0.136, 0.021), rib(0.627, 0.123, 0.022), rib(0.466, 0.42, 0.017)], 5);
      }
      const [x, y, z] = rib(0.446, 0.421, 0.029);
      boiler.rock(pale, x, y, z, 0.086, 0.064, 0.082);
    }
    for (const y of [-0.092, 0.152, 0.186]) {
      boiler.turn(
        y === 0.152 ? heat : bronze,
        0,
        y,
        0,
        [
          [-0.039, 0.587],
          [-0.021, 0.622],
          [0.023, 0.622],
          [0.041, 0.594],
        ],
        1.152,
        18,
      );
    }
    boiler.rod(iron, 0, 0.52, 0, 0.57, 0.158, 0.57);
    boiler.rod(heat, 0, 0.604, 0, 0.44, 0.026, 0.44);
    for (const d of sides) {
      // Stacks open into the central heat exchanger through curved pipes.
      const x = 0.396 * d;
      boiler.turn(
        iron,
        x,
        0.326,
        -0.262,
        [
          [-0.345, 0.143],
          [-0.202, 0.189],
          [-0.133, 0.212],
          [-0.036, 0.128],
          [0.219, 0.118],
          [0.431, 0.148],
          [0.491, 0.176],
          [0.527, 0.151],
          [0.527, 0.101],
          [0.443, 0.098],
        ],
        1,
        12,
        0,
        0,
        -d * 0.173,
      );
      for (let i = 0; i < 4; i++) {
        const y = 0.297 + i * 0.118;
        boiler.rod(
          i % 2 ? copper : heat,
          x + d * (y - 0.311) * 0.188,
          y,
          -0.262,
          i % 2 ? 0.294 : 0.257,
          i % 2 ? 0.046 : 0.023,
          i % 2 ? 0.294 : 0.257,
          0,
          0,
          -d * 0.173,
        );
      }
      boiler.hoop(gold, x + d * 0.084, 0.816, -0.262, 0.147, 0.024, pi / 2, 0, -d * 0.173, 14);
      boiler.rod(core, x + d * 0.077, 0.788, -0.262, 0.224, 0.027, 0.224, 0, 0, -d * 0.173);
      boiler.glow(x + d * 0.102, 0.874, -0.262, 0xff4c10, 0.549, 0.76);
      // A sprung plate lifts off each stack on the vent beat. The
      // moving gap catches the glow from the mouth below the plate.
      const cap = new Form();
      cap.beam(iron, [0, 0, 0], [0, 0.02, 0.247], 0.071, 0.033);
      cap.turn(
        iron,
        0,
        0.036,
        0.159,
        [
          [-0.032, 0.127],
          [-0.016, 0.171],
          [0.017, 0.169],
          [0.054, 0.086],
          [0.059, 0.018],
        ],
        1,
        14,
      );
      cap.hoop(bronze, 0, 0.049, 0.159, 0.153, 0.016, pi / 2, 0, 0, 14);
      cap.rod(gold, 0, 0.092, 0.159, 0.098, 0.021, 0.098);
      cap.rod(heat, 0, 0.005, 0.159, 0.281, 0.022, 0.281);
      cap.rod(copper, 0, 0, 0, 0.069, 0.147, 0.069, 0, 0, pi / 2);
      boiler.beam(iron, [x + d * 0.084, 0.746, -0.392], [x + d * 0.089, 0.831, -0.423], 0.126, 0.061);
      const hinge = attach(boiler.group, x + d * 0.089, 0.831, -0.423);
      hinge.rotation.z = -d * 0.173;
      caps.push([d, mount(hinge, cap)]);
      for (const q of [-1, 1]) {
        boiler.sweep(
          q === 1 ? gold : copper,
          [
            [x, 0.361, -0.31, 0.038],
            [x + d * 0.196, 0.326, -0.18, 0.046],
            [x + d * 0.303, 0.142, 0.087 + q * 0.097, 0.037],
            [x + d * 0.244, 0.016, 0.297 + q * 0.071, 0.049],
            [x, -0.016, 0.414 + q * 0.024, 0.044],
          ],
          8,
        );
      }
    }
    // A live steam gauge sits on the crown. Its red sector and the
    // slide valves follow the actual pressure cycle of the shockwave.
    const dial = new Form(),
      needle = new Form(),
      piston = new Form();
    dial.rod(carbon, 0, 0, 0, 0.348, 0.096, 0.348, pi / 2);
    dial.hoop(copper, 0, 0, 0.063, 0.153, 0.027, 0, 0, 0, 18);
    dial.rod(Art.horn(0xe3cfac), 0, 0, 0.063, 0.268, 0.019, 0.268, pi / 2);
    for (let i = 0; i < 19; i++) {
      const angle = -2.28 + i * (4.56 / 18),
        ink = i > 13 ? 0xba3520 : 0x1a171b;
      const pt = (r) => [r * Math.sin(angle), r * Math.cos(angle), 0.079];
      dial.beam(ink, pt(i % 3 ? 0.107 : 0.089), pt(0.128), i % 3 ? 0.006 : 0.012);
    }
    dial.rock(iron, 0, 0, 0.091, 0.053, 0.053, 0.036);
    needle.box(0xb12718, 0, 0.039, 0, 0.013, 0.149, 0.012);
    needle.rock(copper, 0, -0.036, 0, 0.031, 0.045, 0.019);
    const arm = mount(dial.group, needle, 0, 0, 0.094);
    const gauge = mount(boiler.group, dial, 0, 0.383, 0.581);
    gauge.name = "压力表";
    gauge.rotation.x = -0.4;
    boiler.rod(iron, 0, 0.353, 0.512, 0.233, 0.124, 0.233, pi / 2 - 0.4);
    for (const d of sides) {
      boiler.sweep(
        gold,
        [
          [d * 0.071, 0.413, 0.603, 0.014],
          [d * 0.154, 0.367, 0.581, 0.011],
          [d * 0.244, 0.302, 0.519, 0.013],
          [d * 0.281, 0.203, 0.524, 0.024],
        ],
        6,
      );
      piston.rod(iron, d * 0.487, 0.322, -0.255, 0.117, 0.368, 0.117);
      for (let j = 0; j < 3; j++)
        piston.rod(j === 1 ? core : copper, d * 0.487, 0.478 + j * 0.042, -0.255, 0.199, 0.035, 0.199);
      piston.rock(pale, d * 0.487, 0.583, -0.255, 0.121, 0.111, 0.111);
    }
    const valves = mount(boiler.group, piston);
    const chamber = mount(frame, boiler, 0, 0.262, -0.314);
    engine.hoop(gold, 0, 0, 0, 0.258, 0.041, pi / 2, 0, 0, 21);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      if (i % 2) engine.beam(bronze, [0, 0, 0], [0.241 * Math.sin(a), 0, 0.241 * Math.cos(a)], 0.042);
      engine.box(
        i % 2 ? gold : copper,
        0.266 * Math.sin(a),
        0,
        0.266 * Math.cos(a),
        0.077,
        0.062,
        0.074,
        0,
        a,
        0,
      );
    }
    engine.rod(copper, 0, 0, 0, 0.177, 0.116, 0.177);
    engine.rod(core, 0, 0.067, 0, 0.109, 0.031, 0.109);
    const rotor = mount(chamber, engine, 0, 0.667, 0);
    visor.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.418, 0.228],
        [-0.266, 0.372],
        [0.115, 0.446],
        [0.241, 0.389],
        [0.318, 0.278],
        [0.327, 0.021],
      ],
      0.862,
      14,
      pi / 2,
    );
    visor.turn(
      copper,
      0,
      0.022,
      0.291,
      [
        [-0.056, 0.289],
        [0, 0.321],
        [0.038, 0.31],
        [0.076, 0.282],
      ],
      1.04,
      16,
      pi / 2,
    );
    visor.hoop(pale, 0, 0.021, 0.357, 0.246, 0.022, 0, 0, 0, 17);
    visor.rod(carbon, 0, 0.018, 0.363, 0.441, 0.061, 0.441, pi / 2);
    visor.orb(heat, 0, 0.017, 0.398, 0.379, 0.382, 0.183);
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10;
      visor.rock(iron, Math.sin(a) * 0.285, 0.016 + Math.cos(a) * 0.285, 0.355, 0.054, 0.054, 0.066);
    }
    // Counter-rotating shutter. The brass leaves open during the
    // telegraph and snap shut when the frame buckles.
    const shutters = [];
    for (let j = 0; j < 12; j++) {
      const angle = (tau * j) / 12;
      const blade = new Form();
      const metal = j % 2 ? alloy(0x774234) : iron;
      const pt = (x, y, h) => [x, y, h];
      const a = pt(-0.041, 0.013, 0.009),
        b = pt(0.044, 0.029, 0),
        c = pt(0.122, -0.112, 0.032),
        d = pt(0.057, -0.156, 0.061);
      blade.face(metal, [a, b, c, d], undefined, [0.94, 0.76, 0.8, 1.25]);
      blade.face(gold, [d, c, pt(0.109, -0.119, 0.043)]);
      blade.rock(pale, -0.003, 0.005, 0.021, 0.026, 0.026, 0.023);
      const pivot = mount(
        visor.group,
        blade,
        0.215 * Math.sin(angle),
        0.018 + 0.215 * Math.cos(angle),
        0.433,
      );
      shutters.push([angle, pivot]);
      const stem = new Form();
      stem.box(j % 3 ? bronze : gold, 0, 0.219, 0, 0.019, 0.037, 0.052);
      const cap = mount(visor.group, stem, 0, 0.018, 0.39);
      cap.rotation.z = -angle;
    }
    visor.turn(
      iron,
      0,
      0.018,
      0.362,
      [
        [0, 0.246],
        [0.074, 0.254],
        [0.079, 0.216],
        [0.057, 0.197],
        [0, 0.197],
      ],
      1,
      16,
      pi / 2,
    );
    visor.hoop(iron, 0, 0.018, 0.451, 0.221, 0.013, 0, 0, 0, 23);
    visor.hoop(gold, 0, 0.018, 0.453, 0.234, 0.006, 0, 0, 0, 23);
    const pupil = new Form();
    // Layer a convex, radially striated glass lens over the moving
    // diaphragm. The charge contracts the slit and exposes its hot rim.
    const lensTints = [0xfffbcd, 0xfff286, 0xffd44e, 0xff7915, 0xfa4814, 0x851311, 0x351319].map(color);
    surface(
      pupil,
      heat.material,
      30,
      6,
      (i, j) => {
        const a = (tau * i) / 30,
          r = 0.006 + j / 6;
        const glint = 0.942 + 0.149 * Math.cos(a * 9) + 0.175 * Math.sin(a * 14);
        return [
          0.136 * r * Math.cos(a),
          0.018 + 0.158 * r * Math.sin(a),
          0.073 - 0.066 * r * r,
          glint,
          lensTints[j],
        ];
      },
      { wrap: true, reverse: true, normal: [24, 6], fast: [15, 4] },
    );
    pupil.rock(lit(0x4e1117), 0, 0.016, 0.069, 0.091, 0.208, 0.032);
    pupil.rock(lit(0xffffc4), 0, 0.021, 0.084, 0.032, 0.178, 0.021);
    pupil.rock(lit(0xffffff), -0.037, 0.076, 0.062, 0.043, 0.031, 0.013);
    pupil.glow(0, 0, 0.089, 0xff370f, 0.666, 0.617);
    const lens = mount(visor.group, pupil, 0, 0, 0.464);
    const mandibles = [];
    for (const d of sides) {
      // The upper plates close over a recess in the optics. Their flares
      // project above the face of the gauge without covering the needle.
      const ridge = [
        [0.019, 0.189, 0.342, 0.044, 0.071],
        [0.116, 0.235, 0.319, 0.079, 0.143],
        [0.242, 0.253, 0.226, 0.102, 0.218],
        [0.349, 0.257, 0.145, 0.132, 0.216],
        [0.414, 0.313, 0.069, 0.089, 0.143],
        [0.494, 0.416, -0.014, 0.057, 0.102],
        [0.563, 0.499, -0.137, 0.021, 0.043],
        [0.587, 0.536, -0.192, 0.002, 0.003],
      ];
      const finish = [0xbf854c, 0x6a3222, 0x152033, 0x405662, 0x315064, 0x657e88, 0xbf8047, 0xe9c076].map(
        color,
      );
      surface(
        visor,
        iron.material,
        10,
        ridge.length - 1,
        (i, j) => {
          const [x, y, z, ry, rz] = ridge[j],
            a = (tau * i) / 10;
          const t = Math.cos(a),
            bright = i === 2 || i === 8 ? 1.502 : 0.68 + 0.32 * t;
          return [x * d, y + ry * t, z + rz * Math.sin(a), bright, finish[j]];
        },
        { wrap: true, reverse: d < 0, normal: [8, 6], fast: [6, 5] },
      );
      const lip = [
        [0.031, 0.192, 0.411, 0.019],
        [0.111, 0.234, 0.46, 0.026],
        [0.221, 0.26, 0.455, 0.028],
        [0.367, 0.228, 0.348, 0.021],
        [0.492, 0.411, 0.099, 0.013],
        [0.531, 0.471, -0.029, 0.004],
      ];
      visor.sweep(
        bronze,
        lip.map(([x, y, z, r]) => [x * d, y, z, r]),
        6,
      );
      visor.sweep(
        heat,
        lip.map(([x, y, z, r]) => [x * d, y - r, z + 0.003, r * 0.48]),
        5,
      );
      visor.sweep(
        copper,
        [
          [d * 0.15, 0.291, 0.374, 0.017],
          [d * 0.278, 0.334, 0.313, 0.029],
          [d * 0.397, 0.386, 0.148, 0.019],
          [d * 0.538, 0.478, -0.037, 0.006],
        ],
        6,
      );
      visor.rock(iron, d * 0.383, 0.16, 0.082, 0.253, 0.287, 0.347);
      for (let i = 0; i < 2; i++) {
        const x = d * (0.339 + 0.05 * i),
          y = 0.064 - 0.139 * i;
        visor.rod(bronze, x, y, 0.258, 0.121, 0.186, 0.121, pi / 2, d * 0.127, 0);
        visor.rock(core, x + d * 0.011, y, 0.356, 0.096, 0.104, 0.081);
      }
      const tooth = new Form();
      tooth.rock(copper, 0, 0, 0, 0.211, 0.193, 0.232);
      const tine = [
        [0, 0, 0, 0.073, 0.066, 0xa56535],
        [0.04, -0.061, 0.11, 0.102, 0.081, 0x452727],
        [0.064, -0.099, 0.171, 0.114, 0.092, 0xbc8448],
        [0.066, -0.12, 0.217, 0.11, 0.092, 0x452d27],
        [0.058, -0.148, 0.263, 0.095, 0.083, 0x1d2433],
        [0.018, -0.171, 0.357, 0.082, 0.057, 0x597586],
        [-0.024, -0.158, 0.435, 0.068, 0.042, 0x526979],
        [-0.078, -0.132, 0.493, 0.05, 0.037, 0x7892a0],
        [-0.148, -0.068, 0.522, 0.029, 0.027, 0xc6d6d1],
        [-0.188, -0.021, 0.526, 0.003, 0.003, 0xe5f0ea],
      ];
      surface(
        tooth,
        iron.material,
        9,
        tine.length - 1,
        (i, j) => {
          const [x, y, z, r, h, tint] = tine[j],
            a = (tau * i) / 9;
          const shine = i === 3 ? 1.539 : i === 4 ? 0.513 : 0.862 + 0.376 * Math.sin(a);
          return [d * (x + r * Math.cos(a)), y + h * Math.sin(a), z, shine, color(tint)];
        },
        { wrap: true, reverse: d < 0, normal: [8, 8], fast: [6, 5] },
      );
      tooth.sweep(
        heat,
        [
          [d * 0.033, -0.01, 0.095, 0.011],
          [d * 0.087, -0.032, 0.189, 0.021],
          [d * 0.057, -0.061, 0.262, 0.021],
          [d * 0.017, -0.117, 0.341, 0.016],
          [-d * 0.024, -0.109, 0.434, 0.014],
          [-d * 0.147, -0.041, 0.522, 0.003],
        ],
        5,
      );
      for (let j = 0; j < 3; j++) {
        const [x, y, z, r, h] = tine[j + 5];
        const high = [d * (x - 0.524 * r), y + h * 0.752, z];
        const low = [d * (x - 0.45 * r), y - h * 0.797, z];
        const root = [d * (x - 0.466 * r), y, z + 0.056];
        const cutter = [d * (x - r - 0.04), y + 0.025, z - 0.049];
        tooth.face(silk, [high, root, cutter], undefined, [0.369, 0.51, 1.641]);
        tooth.face(iron, [low, cutter, root], undefined, [0.319, 0.83, 0.919]);
        tooth.face(gold, [cutter, low, high], undefined, [1.119, 0.386, 0.647]);
      }
      tooth.sweep(
        copper,
        [
          [d * 0.118, -0.119, 0.103, 0.015],
          [d * 0.182, -0.098, 0.181, 0.023],
          [d * 0.146, -0.15, 0.286, 0.02],
          [d * 0.08, -0.189, 0.391, 0.013],
          [-d * 0.065, -0.119, 0.497, 0.008],
        ],
        6,
      );
      mandibles.push([d, mount(visor.group, tooth, d * 0.263, -0.218, 0.176)]);
    }
    const head = mount(frame, visor, 0, 0.089, 0.514);
    frame.name = "底盘";
    chamber.name = "炉腹";
    rotor.name = "炉盖";
    head.name = "面甲";
    for (const [, tooth] of mandibles) tooth.name = "颚钳";
    Art.plates.spider(actor, chamber, head);
    const press = (actor.userData.press = Art.hydraulics.install(actor, frame));
    press.punch.name = "震锤";
    press.rod.name = "活塞";
    actor.userData.tack = chamber;
    const legs = [];
    for (const d of sides)
      for (const n of [-1, 0, 1]) {
        const hip = attach(actor),
          humerus = new Form(),
          shin = new Form(),
          pincer = new Form();
        const femur = 0.616,
          tibia = 1.184;
        for (const q of [-1, 1]) {
          humerus.beam(q > 0 ? bronze : iron, [0, q * 0.071, 0], [d * femur, q * 0.071, 0], 0.118, 0.156);
          humerus.beam(
            q > 0 ? gold : silk,
            [d * 0.219, q * 0.139, -0.011],
            [d * 0.46, q * 0.139, -0.011],
            0.044,
            0.071,
          );
        }
        for (const x of [0, d * femur]) {
          humerus.rod(carbon, x, 0, 0, 0.331, 0.317, 0.33, pi / 2);
          humerus.rod(copper, x, 0, 0, 0.238, 0.348, 0.238, pi / 2);
          humerus.rod(gold, x, 0, 0, 0.137, 0.365, 0.137, pi / 2);
          humerus.rod(iron, x, 0, 0, 0.087, 0.377, 0.087, pi / 2);
        }
        humerus.sweep(
          heat,
          [
            [d * 0.063, 0.154, 0, 0.026],
            [d * 0.158, 0.21, 0, 0.019],
            [d * 0.433, 0.221, 0, 0.026],
            [d * 0.582, 0.162, 0, 0.021],
          ],
          5,
        );
        // A telescoping rod links a pin on the humerus to the moving
        // shin. Its endpoints stay attached through every IK solution.
        const barrel = new Form(),
          slide = new Form(),
          plane = (n < 0 ? -1 : 1) * 0.203;
        const back = d * (femur - 0.278);
        humerus.rod(iron, back, 0.116, plane * 0.5, 0.093, 0.226, 0.093, pi / 2);
        shin.rod(copper, d * 0.492, 0.016, plane * 0.5, 0.092, 0.233, 0.092, pi / 2);
        for (const [form, x, y] of [
          [humerus, back, 0.116],
          [shin, d * 0.492, 0.016],
        ]) {
          form.rock(copper, x, y, plane, 0.104, 0.104, 0.113);
          form.rock(iron, x, y, plane * 1.26, 0.069, 0.068, 0.037);
          form.box(pale, x, y, plane * 1.332, 0.037, 0.009, 0.008, 0, 0, d * 0.457);
        }
        barrel.rod(copper, 0, 0.093, 0, 0.085, 0.186, 0.085);
        for (const y of [0.042, 0.076, 0.173])
          barrel.rod(y === 0.076 ? heat : iron, 0, y, 0, 0.093, 0.021, 0.093);
        slide.rod(silk, 0, 0.5, 0, 0.047, 1, 0.047);
        const ram = mount(humerus.group, barrel, back, 0.116, plane);
        const rod = mount(ram, slide);
        for (let j = 0; j < 10; j++) {
          const t = (tau * j) / 10;
          const x = d * femur + 0.135 * Math.sin(t),
            y = 0.135 * Math.cos(t);
          humerus.box(j % 2 ? copper : iron, x, y, plane * 0.784, 0.046, 0.074, 0.053, 0, 0, -t);
          if (j % 2) humerus.rock(pale, x, y, plane * 0.912, 0.023, 0.027, 0.016);
        }
        shin.sweep(
          iron,
          [
            [0, 0, 0, 0.116],
            [d * 0.171, 0, 0, 0.131],
            [d * 0.657, 0, 0, 0.089],
            [d * 0.911, 0, 0, 0.055],
            [d * tibia, 0, 0, 0.088],
          ],
          8,
        );
        legCast(shin, d, n, iron, copper, heat);
        pincer.rock(carbon, 0, 0, 0, 0.185, 0.172, 0.197);
        pincer.sweep(
          bronze,
          [
            [0, 0, 0.003, 0.075],
            [d * 0.087, -0.094, 0.009, 0.06],
            [d * 0.168, -0.127, 0.057, 0.003],
          ],
          6,
        );
        pincer.sweep(
          iron,
          [
            [0, 0, 0.003, 0.08],
            [-d * 0.043, -0.074, 0.046, 0.064],
            [-d * 0.1, -0.125, 0.114, 0.002],
          ],
          6,
        );
        Art.hydraulics.toe(pincer, d);
        const a = mount(hip, humerus),
          b = mount(a, shin, d * femur),
          foot = mount(b, pincer, d * tibia);
        hip.name = (d > 0 ? "左" : "右") + ["后足", "中足", "前足"][n + 1];
        const contact = {
          ready: false,
          settling: false,
          air: false,
          x: 0,
          z: 0,
          bearing: 0,
          twist: 0,
          lift: 0,
          tilt: 0,
          radius: 0,
        };
        legs.push({ d, n, femur, tibia, hip, a, b, foot, ram, rod, contact });
      }
    press.legs = legs;
    const toe = new T.Vector3(),
      parent = new T.Quaternion(),
      plane = new T.Euler();
    return ({
      unit,
      t,
      progress,
      pre,
      burst,
      wave,
      m,
      buckle,
      run,
      fall,
      side,
      flow,
      free,
      range,
      attack,
      release,
    }) => {
      const hunt = !fall && attack?.id === 2 ? attack : null;
      const gait = unit.walk || 0;
      const rolling = free;
      const walk = flow.stride * tau;
      const moving = free * flow.width;
      const sideLoad = 0.239 * m.side + range * 0.129 * flow.shake;
      const bank = free * 0.079 * flow.bank + 0.037 * moving * Math.cos(walk - 0.48);
      const pitchLoad = free * (0.088 * flow.push + 0.047 * flow.check);
      const data = FrostQuake.ram(hunt ? FrostWild.charge(hunt) : 0, hunt?.active || 0);
      if (hunt && release < 1) {
        data.gap = 0.376 + (data.gap - 0.376) * release;
        data.body *= release;
        data.charge *= release;
        data.compression *= release;
        data.ring *= release;
        data.vent *= release;
      }
      const crush = range * clamp(flow.crush, -0.26, 1) * (1 - fall);
      // Prefer the group that already has the higher toes. Sample all
      // six before the first invocation of plant changes the contacts.
      let raised = 0;
      if (hunt && !flow.reset)
        for (const l of legs) {
          if (l.contact.ready) raised += ((l.n === 0) !== l.d < 0 ? 1 : -1) * l.contact.lift;
        }
      pre = data.charge;
      const y =
        0.833 +
        0.023 * Math.cos(4 * t) +
        0.046 * (1 - rolling) * Math.sin(2 * gait) * run -
        0.04 * moving * Math.cos(2 * walk - 1.17) -
        0.046 * crush +
        data.body -
        0.284 * buckle -
        0.592 * fall;
      const pitch =
        0.146 * m.along +
        0.043 * run * ((1 - rolling) * Math.sin(gait) + rolling * Math.sin(walk)) +
        0.22 * buckle +
        pitchLoad;
      frame.position.y = y;
      press.pose(data, y, fall);
      frame.rotation.set(
        pitch,
        0.19 * m.twist - free * (0.055 * flow.turn + 0.5 * flow.counter),
        -sideLoad + side * 0.544 * fall - bank,
      );
      chamber.position.y =
        0.294 +
        0.053 * Math.sin(5.8 * t) +
        pre * 0.165 +
        0.133 * burst +
        0.029 * moving * Math.cos(2 * walk - 2.12) -
        0.086 * data.ring -
        0.036 * crush;
      chamber.rotation.z =
        0.062 * Math.sin(t * 3) +
        pre * Math.sin(t * 34.7) * 0.043 +
        0.084 * free * flow.trail +
        0.174 * flow.shake;
      // The pressure vessel rebounds inside the frame. The striking
      // shoe and its return spring still use the exact ram schedule.
      chamber.rotation.x = -0.517 * pitchLoad + 0.166 * data.ring + 0.075 * flow.check;
      rotor.rotation.y = 1.67 * t + pre * 2.69 + tau * progress - (1 - release) * wrap(tau * progress);
      const pressure = clamp(
        (0.196 + 0.063 * Math.sin(t * 4.61) + pre * 0.871) * (1 - fall) - burst * 0.131 - 0.19 * buckle,
      );
      for (const [d, cap] of caps) {
        const breath = 0.171 + 0.104 * Math.sin(4.91 * t + 0.44 * d);
        cap.rotation.x = -clamp(
          (breath + 0.524 * pressure + 0.767 * data.vent - 0.291 * data.compression) * (1 - fall),
          0.024,
          1.395,
        );
      }
      const wince = clamp(0.831 * Math.abs(m.k) + 0.76 * buckle + fall);
      arm.rotation.z = 2.28 - 4.56 * pressure + data.ring * 0.549;
      valves.position.y = -0.147 + 0.215 * pressure - 0.073 * burst + 0.192 * data.vent + 0.058 * data.ring;
      for (const [angle, j] of shutters) j.rotation.z = -angle - 0.26 + 0.913 * pressure - 0.463 * wince;
      lens.scale.x = 0.951 - 0.536 * pre + 0.327 * burst;
      lens.scale.y = Math.max(0.123, 0.98 - 0.868 * wince);
      lens.position.z = 0.462 + 0.021 * pre - 0.052 * wince;
      lens.position.x = Math.sin(t * 3.33) * 0.033 * (1 - pre);
      head.rotation.y =
        0.096 * Math.sin(t * 2.114) +
        m.twist * 0.542 +
        free * (0.194 * flow.turn - 0.043 * flow.trail + 0.418 * flow.counter);
      head.rotation.z = 0.431 * bank + 0.092 * flow.shake;
      head.rotation.x =
        0.057 * run * ((1 - rolling) * Math.cos(gait) + rolling * Math.cos(walk)) -
        0.277 * pre +
        0.183 * burst +
        0.341 * buckle +
        0.423 * fall;
      head.rotation.x -= pitchLoad * 0.82 + data.ring * 0.102;
      if (wave) {
        head.rotation.x += wave.nod;
        head.rotation.y += wave.yaw;
        chamber.rotation.z += wave.bank;
        rotor.rotation.y += wave.yaw * 1.47;
        // Valve and pointer follow the short ring of the brass bell.
        arm.rotation.z += 0.46 * (wave.arms[0].tilt - wave.arms[1].tilt);
        valves.position.y -= 0.035 * Math.abs(wave.arms[0].flex + wave.arms[1].flex);
      }
      for (const [d, j] of mandibles) {
        const a = wave?.arms[d < 0 ? 0 : 1];
        j.rotation.y = d * (0.061 + 0.09 * Math.sin(t * 6.94) + 0.645 * pre - 0.237 * burst);
        j.rotation.x = -0.182 * data.ring - 0.099 * flow.check;
        j.rotation.y += 0.132 * flow.shake + d * 0.113 * data.ring;
        if (a) j.rotation.y += d * Math.abs(a.flex) * 0.66 + a.tilt * 0.44;
      }
      for (const l of legs) {
        const { d, n, hip, a, b, foot, femur, tibia } = l;
        const phase = gait + (d > 0 ? 0 : pi) + pi * n;
        const up = run * 0.311 * Math.max(0, Math.sin(phase));
        const aSide = wave?.arms[d < 0 ? 0 : 1];
        const compress = aSide ? Math.abs(n > 0 ? aSide.pitch : n < 0 ? aSide.wrist : aSide.flex) * 0.24 : 0;
        // Each leg yields at the shoulder above its locked toe. Rear
        // pistons brake the rise, then the front catches the returning
        // chassis. The central striking shoe follows only the ram clock.
        const give = (0.031 + n * 0.022) * data.ring + (0.014 - n * 0.012) * data.compression;
        const h =
          y -
          compress -
          give -
          0.069 * n -
          pitch * n * 0.44 +
          d * side * fall * 0.131 -
          d * 0.328 * (bank + sideLoad * (n > 0 ? range : 1));
        hip.position.set((n ? 0.311 : 0.389) * d, h, n * 0.459);
        const angle = -d * (n * 0.734 + 0.271 * run * Math.cos(phase));
        const span =
          0.912 + Math.abs(n) * 0.033 + 0.115 * run * Math.sin(phase) + 0.229 * buckle + 0.251 * fall;
        const brace = tread(
          l,
          flow,
          hunt,
          fall,
          up,
          hunt || fall ? angle : -d * n * 0.734,
          hunt || fall ? span : 0.912 + Math.abs(n) * 0.033 + 0.229 * buckle,
          raised > 0,
          release,
        );
        if (n > 0 && (!hunt || release < 1) && !fall && range < 1) {
          // The forward outriggers double as weapon guards. Draw just
          // these two into the authored contact line. Keep support
          // under the other four legs as the player moves past.
          const close = (1 - range) * (hunt ? 1 - release : 1);
          brace.tilt += close * (angle - brace.tilt);
          brace.radius += close * (span - brace.radius);
          brace.lift += close * (up - brace.lift);
          l.contact.twist *= 1 - close;
        }
        const { tilt, lift, radius } = brace;
        hip.rotation.y = tilt;
        // Adjust the actual toe after guard reach and tripod transfer.
        // Leave the stored lift independent of the local hillside.
        let vertical = 0.16 + lift - h,
          slope = null;
        if (!fall && actor.userData.altitude) {
          toe.set(
            hip.position.x + d * radius * Math.cos(tilt),
            0.16 + lift,
            hip.position.z - d * radius * Math.sin(tilt),
          );
          slope = Art.footing.grade(actor, toe, flow.s, flow.c, lift, flow);
          vertical = toe.y - h;
        }
        const distance = clamp(Math.hypot(radius, vertical), tibia - femur + 0.001, tibia + femur - 0.001);
        const rise = Math.acos(
          clamp((femur * femur + distance * distance - tibia * tibia) / (2 * femur * distance), -1, 1),
        );
        const bend = Math.acos(
          clamp((distance * distance - femur * femur - tibia * tibia) / (2 * femur * tibia), -1, 1),
        );
        a.rotation.z = d * (Math.atan2(vertical, radius) + rise) - side * fall * 0.166;
        b.rotation.z = -d * bend;
        const dx = d * (0.278 + 0.492 * Math.cos(bend) + 0.016 * Math.sin(bend));
        const dy = -0.492 * Math.sin(bend) + 0.016 * Math.cos(bend) - 0.116;
        l.ram.rotation.z = Math.atan2(-dx, dy);
        l.rod.scale.y = Math.hypot(dx, dy);
        foot.rotation.set(0, l.contact.twist, -a.rotation.z - b.rotation.z - 0.236 * lift, "ZYX");
        if (slope) {
          parent.setFromEuler(plane.set(0, tilt, a.rotation.z + b.rotation.z, "YXZ"));
          // Apply terrain bank around the foot rather than around the
          // shin axis. The piston keeps its authored length.
          foot.quaternion.premultiply(parent).premultiply(slope).premultiply(parent.invert());
        }
      }
    };
  }
  function raptor(actor, studio) {
    const navy = Art.quill(0x172b42),
      sky = Art.quill(0x387790),
      dusk = Art.quill(0x475d74),
      white = Art.quill(0xf9f4d9),
      snow = Art.quill(0xbbdbec),
      teal = 0x83fff6,
      steel = chased(0x295380),
      rim = alloy(0x95d6f4),
      jewel = lit(teal);
    const breast = new Form(),
      mask = new Form(),
      body = attach(actor),
      fan = new Form();
    // Rounded torso and a scalloped mantle. Coverts overlap the feather roots
    // at the shoulders so neither wing exposes a crack during the downstroke.
    breast.orb(navy, 0, 0, 0, 0.86, 1.305, 0.847, 0.359);
    breast.orb(snow, 0, 0.01, 0.145, 0.811, 1.117, 0.735, 0.346);
    for (let row = 0; row < 5; row++) {
      const count = 10 + row;
      for (let j = 0; j < count; j++) {
        const a = (tau * (j + 0.28 * row)) / count,
          x = Math.sin(a),
          z = Math.cos(a);
        const y = 0.263 - 0.137 * row,
          r = 0.393 - 0.016 * row;
        const chest = z > 0.33;
        const dark = chest ? (j % 2 ? snow : dusk) : j % 3 ? navy : sky,
          light = chest ? white : j % 3 ? dusk : sky;
        tuft(
          breast,
          dark,
          light,
          [x * r, y, z * r + y * 0.289 + 0.054],
          [x * (r + 0.087), y - 0.339, z * (r + 0.073) + y * 0.361 - 0.033],
          [z, 0, -x],
          0.156 - 0.012 * row,
          0.62,
          0.47,
        );
        if (chest && j % 2 === 0)
          tuft(
            breast,
            dusk,
            sky,
            [x * r, y - 0.121, z * (r + 0.095) + y * 0.289 + 0.04],
            [x * (r + 0.071), y - 0.268, z * (r + 0.123) + y * 0.288 + 0.013],
            [z, 0, -x],
            0.039,
            0.24,
          );
      }
    }
    for (const d of sides) {
      chain(breast, gold, [d * 0.421, 0.226, 0.174], [0, -0.094, 0.624], 0.09, 0.014, 8);
      for (let i = 0; i < 4; i++) {
        const x = (0.164 + 0.092 * i) * d;
        tuft(
          breast,
          steel,
          rim,
          [d * 0.173, 0.276, 0.196],
          [x, 0.115 - 0.089 * i, 0.536 - 0.069 * i],
          [0.758, 1, -0.34],
          0.117,
          0.62,
        );
      }
    }
    brooch(breast, rim, teal, 0, -0.067, 0.592, 0.091);
    leaf(breast, steel, rim, [0, -0.085, 0.557], [0, -0.378, 0.496], 0.078, jewel);
    mount(body, breast);
    Art.plates.owl(actor, body);
    actor.userData.tack = body;
    // Concave facial disks, nested irises, ear tufts and a hooked brass beak.
    const eyes = [];
    mask.orb(Art.pelt(0x182240), 0, 0, 0, 0.921, 0.869, 0.826);
    for (let row = 0; row < 5; row++) {
      const y = 0.418 - 0.129 * row,
        n = 11 + row;
      const r = Math.sqrt(1 - ((y - 0.092) / 0.489) ** 2);
      for (let j = 0; j < n; j++) {
        const a = (j / (n - 1) - 0.5) * 3.14 + Math.sin(row * 3 + j * 4) * 0.051;
        const x = Math.sin(a),
          z = -Math.cos(a);
        const root = [x * r * 0.318, y, z * r * 0.279];
        const tip = [x * (0.465 * r + 0.041), y - 0.207 + 0.041 * Math.cos(a * 6), z * (0.458 * r + 0.066)];
        tuft(
          mask,
          navy,
          (j + row) % 4 === 0 ? sky : row % 2 ? dusk : navy,
          root,
          tip,
          [z, 0, -x],
          0.087,
          0.71,
          0.636,
        );
      }
    }
    for (const d of sides) {
      mask.orb(
        Art.pelt(0xbbdbec),
        d * 0.172,
        -0.024,
        0.183,
        0.551,
        0.681,
        0.464,
        0.03,
        d * 0.2,
        -d * 0.061,
      );
      for (let j = 0; j < 15; j++) {
        const a = (j * tau) / 15,
          x = Math.sin(a),
          y = Math.cos(a);
        const radial = 0.296 + 0.021 * Math.sin(3 * a);
        tuft(
          mask,
          j % 3 ? white : snow,
          j % 3 ? snow : dusk,
          [(0.201 + 0.108 * x) * d, y * 0.14, 0.361],
          [(0.224 + radial * x) * d, -0.017 + 0.389 * y, 0.226 - 0.068 * Math.abs(x)],
          [d * y, -x, 0],
          0.103,
          0.51,
          0.65,
        );
      }
      // Recess the globe into a dark facial disc. The narrow, graded
      // iris and its shadowed upper edge stay curved at playing distance.
      const round = new T.IcosahedronGeometry(0.5, 1);
      mask.mesh(round, Art.horn(0x14202b), d * 0.187, -0.014, 0.368, 0.352, 0.318, 0.171, 0, d * 0.135, 0);
      const lid = [];
      for (let i = 0; i <= 14; i++) {
        const a = -0.115 + i * 0.242;
        lid.push([
          d * (0.191 + 0.141 * Math.cos(a)),
          -0.116 * Math.sin(a) - 0.019 + 0.036 * Math.cos(a),
          0.428 - 0.016 * Math.cos(a),
          0.009 + 0.013 * Math.sin(a),
        ]);
      }
      mask.sweep(Art.quill(0x263344), lid, 6);
      const iris = new Form(),
        shade = color(0x0f384b),
        light = color(0x81ffeb),
        tint = new T.Color();
      surface(
        iris,
        lit(0).material,
        26,
        5,
        (i, j) => {
          const a = (i * tau) / 26,
            r = j / 5,
            x = Math.cos(a),
            y = Math.sin(a);
          const ray = 0.819 + 0.116 * Math.cos(i * 8.7) + 0.074 * Math.sin(i * 2.31);
          tint.copy(shade).lerp(light, clamp(ray * (0.895 - 0.474 * y) * Math.sin(pi * r) ** 0.67));
          return [x * (0.003 + 0.118 * r), y * (0.003 + 0.109 * r), 0.041 - 0.037 * r * r, 1, tint];
        },
        { wrap: true, reverse: true, normal: [20, 4], fast: [16, 3] },
      );
      const socket = mount(mask.group, iris, d * 0.19, -0.018, 0.442);
      socket.rotation.set(0, d * 0.14, d * 0.228);
      const focus = new Form();
      focus.mesh(round, Art.horn(0x091225), 0, 0, 0, 0.083, 0.158, 0.031);
      focus.rock(lit(0xdff8ff), -0.018, 0.028, 0.017, 0.022, 0.017, 0.012);
      focus.rock(lit(0x6fbfce), 0.015, -0.033, 0.016, 0.012, 0.011, 0.008);
      const pupil = mount(socket, focus, 0, 0.001, 0.043);
      const ring = Art.halo(teal, 0.225, 0.236);
      ring.position.z = 0.061;
      socket.add(ring);
      eyes.push({ socket, pupil, ring });
      // The dark, swept brow cuts across the luminous disk. Overlapping
      // lappets leave a bright rim clear even with both wings folded.
      mask.sweep(
        Art.quill(0x14213c),
        [
          [d * 0.036, 0.013, 0.503, 0.023],
          [d * 0.138, 0.032, 0.505, 0.045],
          [d * 0.301, 0.095, 0.445, 0.048],
          [d * 0.461, 0.205, 0.317, 0.029],
          [d * 0.562, 0.324, 0.169, 0.0002],
        ],
        8,
      );
      mask.sweep(
        rim,
        [
          [d * 0.079, 0.037, 0.524, 0.006],
          [d * 0.163, 0.062, 0.529, 0.009],
          [d * 0.301, 0.108, 0.49, 0.012],
          [d * 0.437, 0.214, 0.354, 0.005],
        ],
        6,
      );
      for (let i = 0; i < 6; i++) {
        const top = 0.042 + 0.017 * i;
        const x = 0.114 + 0.032 * i;
        tuft(
          mask,
          dusk,
          i % 2 ? sky : navy,
          [d * x, top, 0.504 - 0.017 * i],
          [d * (x + 0.193), top + 0.119 + 0.018 * i, 0.422 - 0.043 * i],
          [1, -d * 0.53, 0.12],
          0.049,
          0.38,
          0.62,
        );
      }
      for (let j = 0; j < 4; j++) {
        const root = [d * (0.211 - 0.052 * j), 0.064 + 0.051 * j, 0.201 + 0.023 * j];
        const tip = [d * (0.727 - 0.065 * j), 0.213 + 0.149 * j, -0.184 - j * 0.019];
        tuft(mask, navy, sky, root, tip, [1, -d * 0.934, 0], 0.163 - 0.015 * j, 0.46, 0.57);
        const b = tip.map((x, i) => root[i] + (x - root[i]) * 0.702);
        tuft(
          mask,
          steel,
          rim,
          b,
          [tip[0], tip[1] + 0.043, tip[2]],
          [1, -d * 0.593, 0],
          0.092 - 0.01 * j,
          0.44,
        );
      }
      leaf(mask, navy, steel, [d * 0.028, 0.081, 0.488], [d * 0.531, 0.341, 0.187], 0.119);
      leaf(mask, gold, rim, [d * 0.045, 0.052, 0.501], [d * 0.417, 0.242, 0.309], 0.045);
      leaf(mask, snow, rim, [d * 0.102, -0.109, 0.37], [d * 0.394, -0.369, 0.207], 0.051);
      mask.sweep(
        rim,
        [
          [d * 0.14, -0.168, 0.392, 0.021],
          [d * 0.366, -0.104, 0.321, 0.013],
          [d * 0.463, 0.053, 0.194, 0.007],
        ],
        6,
      );
    }
    // A broad cere narrows into a hooked keratin point.
    const bill = [
      [0.068, 0.388, 0.057, 0.066, 0x946035],
      [0.029, 0.447, 0.093, 0.086, 0xffcd74],
      [-0.039, 0.491, 0.094, 0.093, 0xf6a548],
      [-0.106, 0.513, 0.074, 0.083, 0xd17b35],
      [-0.164, 0.52, 0.049, 0.059, 0x805136],
      [-0.208, 0.508, 0.031, 0.034, 0x412f29],
      [-0.264, 0.46, 0.003, 0.003, 0x181727],
    ];
    surface(
      mask,
      Art.horn(0).material,
      14,
      bill.length - 1,
      (i, j) => {
        const a = (tau * i) / 14,
          [y, z, w, h, tint] = bill[j],
          crest = Math.sin(a);
        return [w * Math.cos(a), y, z + h * crest, 0.832 + 0.241 * crest, color(tint)];
      },
      { wrap: true, normal: [12, 6], fast: [9, 6] },
    );
    for (const d of sides) {
      mask.orb(
        Art.hide(0x412b25),
        d * 0.071,
        -0.038,
        0.546,
        0.023,
        0.044,
        0.023,
        0.327,
        d * 0.4,
        -0.25 * d,
      );
      mask.sweep(
        Art.quill(0xe4dac0),
        [
          [d * 0.081, 0.017, 0.465, 0.028],
          [d * 0.115, -0.085, 0.435, 0.037],
          [d * 0.195, -0.156, 0.411, 0.023],
          [d * 0.268, -0.186, 0.353, 0.002],
        ],
        7,
      );
    }
    mask.sweep(
      0xb67733,
      [
        [0, -0.098, 0.406, 0.061],
        [0, -0.182, 0.463, 0.044],
        [0, -0.204, 0.473, 0.007],
      ],
      7,
    );
    leaf(mask, steel, gold, [0, 0.067, 0.418], [0, 0.557, 0.157], 0.113);
    brooch(mask, gold, teal, 0, 0.251, 0.371, 0.071);
    mask.sweep(
      jewel,
      [
        [0, 0.301, 0.358, 0.026],
        [0, 0.477, 0.266, 0.021],
        [0, 0.603, 0.189, 0.001],
      ],
      6,
    );
    const face = mount(body, mask, 0, 0.422, 0.138);
    body.name = "躯干";
    face.name = "枭首";
    for (let i = -5; i <= 5; i++) {
      const root = [i * 0.026, 0, 0],
        end = [i * 0.132, -0.297, -0.933 + Math.abs(i) * 0.069];
      tuft(fan, navy, i % 2 ? sky : dusk, root, end, [1, 0, 0], 0.113, 0.46, 0.611);
      const a = end.map((v) => v * 0.62);
      tuft(
        fan,
        snow,
        i % 2 ? white : rim,
        a,
        [end[0], end[1] - 0.026, end[2] - 0.033],
        [1, 0, 0],
        0.072,
        0.46,
        0.48,
      );
    }
    const tail = mount(body, fan, 0, -0.303, -0.304);
    tail.name = "尾羽";
    const feet = [],
      wings = [];
    for (const d of sides) {
      const foot = new Form();
      foot.orb(snow, 0, 0.013, 0, 0.21, 0.41, 0.281, -0.447);
      foot.sweep(
        bronze,
        [
          [0, 0, 0, 0.067],
          [0, -0.191, 0.073, 0.054],
          [0, -0.291, 0.196, 0.041],
        ],
        7,
      );
      foot.hoop(rim, 0, -0.184, 0.086, 0.064, 0.021, pi / 2 - 0.381, 0, 0, 11);
      if (d < 0) {
        foot.hoop(bronze, -0.067, -0.177, 0.069, 0.036, 0.009, 0, 0, 0, 8);
        foot.rod(Art.hide(0x805b46), -0.106, -0.16, 0.042, 0.064, 0.262, 0.065, -0.63);
        for (const q of [-1, 1])
          foot.rod(rim, -0.106, -0.16 + 0.094 * q, 0.042 - 0.064 * q, 0.082, 0.039, 0.082, -0.63);
        foot.rock(0xa53020, -0.135, -0.18, 0.063, 0.044, 0.067, 0.061);
      }
      foot.sweep(
        Art.horn(0x4b3634),
        [
          [0, -0.222, 0.078, 0.034],
          [0, -0.244, -0.061, 0.026],
          [0, -0.299, -0.121, 0.014],
          [0, -0.346, -0.087, 0.001],
        ],
        6,
      );
      for (let j = 0; j < 5; j++) {
        const t = j / 4;
        tuft(
          foot,
          snow,
          j % 2 ? dusk : white,
          [d * 0.061, 0.072, 0.122 - 0.155 * t],
          [d * (0.151 - 0.037 * t), -0.203 + 0.036 * t, 0.091 - 0.18 * t],
          [0, 0, 1],
          0.057,
          0.431,
        );
      }
      const claws = new Form();
      for (const j of [-1, 0, 1]) {
        const tip = 0.156 - 0.039 * Math.abs(j),
          x = 0.081 * j;
        claws.sweep(
          Art.horn(0xc38944),
          [
            [0, 0.013, -0.011, 0.042],
            [x * 0.76, 0.012, tip * 0.661, 0.032],
            [x, 0, tip, 0.031],
          ],
          7,
        );
        claws.sweep(
          Art.horn(0x412e28),
          [
            [x, 0, tip, 0.032],
            [1.22 * x, -0.035, tip + 0.035, 0.024],
            [1.35 * x, -0.086, tip + 0.045, 0.015],
            [1.411 * x, -0.128, tip + 0.016, 0.009],
            [1.31 * x, -0.139, tip - 0.011, 0.001],
          ],
          7,
        );
      }
      const ankle = mount(body, foot, 0.203 * d, -0.354, 0.128);
      ankle.name = d > 0 ? "左爪" : "右爪";
      feet.push([d, ankle, mount(ankle, claws, 0, -0.271, 0.163)]);
      const arm = new Form(),
        wing = new Form(),
        primaries = [];
      arm.sweep(
        navy,
        [
          [0, 0, 0, 0.171],
          [d * 0.372, 0.106, 0.046, 0.137],
          [d * 0.728, 0.058, 0.093, 0.079],
        ],
        8,
      );
      wing.sweep(
        steel,
        [
          [0, 0, 0, 0.083],
          [d * 0.333, 0.013, 0.063, 0.058],
          [d * 0.673, 0.082, 0.066, 0.021],
        ],
        7,
      );
      for (let j = 0; j < 10; j++) {
        const t = j / 9;
        const base = [d * (0.067 + 0.614 * t), 0.044, 0.068],
          end = [
            d * (0.131 + t * 0.991),
            -0.093 - 0.132 * Math.sin(t * pi),
            -0.746 - 0.192 * Math.sin(t * pi * 0.911) + 0.018 * Math.cos(j * 2.36),
          ];
        tuft(arm, navy, j % 2 ? sky : dusk, base, end, [1, 0, 0], 0.131, 0.435, 0.721);
        tuft(
          arm,
          white,
          rim,
          end.map((v, i) => base[i] + (v - base[i]) * 0.701),
          [end[0] + d * 0.033, end[1] - 0.009, end[2] - 0.061],
          [1, 0, 0],
          0.081,
          0.39,
          0.47,
        );
        tuft(
          arm,
          sky,
          j % 2 ? steel : snow,
          [d * (0.107 + 0.543 * t), 0.146, 0.054],
          [d * (0.307 + 0.539 * t), 0.079 - 0.051 * Math.sin(t * pi), -0.431 - 0.169 * Math.sin(t * pi)],
          [1, 0, 0],
          0.118,
          0.521,
          0.569,
        );
      }
      for (let j = 0; j < 11; j++) {
        const q = j / 10;
        const a = [d * (0.03 + 0.41 * q), 0, 0.074 * q];
        const b = [d * (0.438 + 0.849 * Math.sin(q * 1.385)), -0.186 + 0.162 * q, -0.934 + 0.925 * q * q];
        const spread = [1 - q * 0.56, 0.287, q];
        // Each primary pivots at its own socket on the flight bone.
        // Keep the barbs, quill, gem and gold tip on the same pivot.
        const feather = new Form();
        tuft(feather, navy, j % 2 ? sky : dusk, a, b, spread, 0.131, 0.411, 0.71);
        const end = b.map((x, i) => x + (x - a[i]) * 0.106);
        const tip = new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(a));
        primaries.push({ a, feather, q, tip });
        const top = b.map((x, i) => a[i] + 0.611 * (x - a[i]));
        tuft(feather, rim, j % 2 ? snow : white, top, end, spread, 0.084, 0.69, 0.539);
        feather.sweep(
          j % 2 ? rim : gold,
          [...[a, top, end].map((p, i) => [p[0], p[1] + 0.045 - i * 0.011, p[2], i === 2 ? 0.003 : 0.012])],
          4,
        );
        if (j % 2 === 0) feather.rock(jewel, b[0], b[1] + 0.043, b[2], 0.046, 0.049, 0.093, 0.03, -d * q, 0);
        if (j < 9)
          tuft(
            feather,
            steel,
            rim,
            [a[0], 0.088, a[2]],
            [top[0], top[1] + 0.069, top[2]],
            spread,
            0.108,
            0.46,
            0.541,
          );
      }
      for (let j = 0; j < 5; j++) {
        const x = d * (0.182 + 0.111 * j);
        tuft(
          arm,
          steel,
          rim,
          [0, 0.101, 0],
          [x, 0.234 - 0.019 * j, 0.241 - j * 0.14],
          [0.21, 0.19, 1],
          0.113,
          0.39,
        );
      }
      arm.sweep(
        gold,
        [
          [d * 0.019, 0.113, 0.146, 0.039],
          [d * 0.376, 0.211, 0.186, 0.031],
          [d * 0.741, 0.128, 0.116, 0.017],
        ],
        7,
      );
      wing.hoop(gold, 0, 0.049, 0.045, 0.141, 0.023, pi / 2, 0, 0, 13);
      wing.rock(jewel, 0, 0.057, 0.034, 0.198, 0.116, 0.207);
      const shoulder = mount(body, arm, d * 0.309, 0.172, -0.042);
      const wrist = mount(shoulder, wing, d * 0.717, 0.064, 0.072);
      shoulder.name = d > 0 ? "左翼" : "右翼";
      const feathers = primaries.map(({ a, feather, q, tip }) => {
        const pivot = attach(wrist, a[0], a[1], a[2]);
        mount(pivot, feather, -a[0], -a[1], -a[2]);
        return { pivot, q, tip };
      });
      wings.push([d, shoulder, wrist, feathers]);
    }
    actor.userData.pinion = [wings[0][2], face, wings[1][2]];
    // A bank or a glancing hit can swing the long outside primaries
    // into the paving. Project the actual gold tips onto local up, then
    // share a soft correction between wrist and shoulder in proportion
    // to their lever arms. No extra scene traversal or root translation.
    const shoulderUp = new T.Vector3(),
      wristUp = new T.Vector3(),
      point = new T.Vector3(),
      limit = new T.Vector3(),
      inverse = new T.Quaternion();
    function clearFloor(d, upper, lower, feathers) {
      for (let i = 0; i < 2; i++) {
        shoulderUp.set(0, 1, 0).applyQuaternion(inverse.copy(body.quaternion).invert());
        const y = body.position.y + upper.position.dot(shoulderUp);
        shoulderUp.applyQuaternion(inverse.copy(upper.quaternion).invert());
        const h = y + lower.position.dot(shoulderUp);
        wristUp.copy(shoulderUp).applyQuaternion(inverse.copy(lower.quaternion).invert());
        let low = 0.217;
        for (const { tip, pivot } of feathers) {
          point.copy(tip).applyQuaternion(pivot.quaternion).add(pivot.position);
          const height = h + point.dot(wristUp);
          if (height >= low) continue;
          low = height;
          limit.copy(point);
        }
        const need = 0.217 - low;
        if (need < 0.001) break;
        const rise = need < 0.148 ? (need * need) / 0.296 : need - 0.074;
        const hand = Math.max(0, d * (limit.x * wristUp.y - limit.y * wristUp.x));
        limit.applyQuaternion(lower.quaternion).add(lower.position);
        const arm = Math.max(0.41, d * (limit.x * shoulderUp.y - limit.y * shoulderUp.x));
        const move = rise / (arm * arm + hand * hand);
        upper.rotation.z += d * Math.min(0.37, arm * move);
        lower.rotation.z += d * Math.min(0.36, hand * move);
        if (need < 0.148) break;
      }
    }
    let hovering = 1,
      clock = -1;
    return ({
      t,
      unit,
      pre,
      progress,
      burst,
      wave,
      m,
      buckle,
      run,
      side,
      fall,
      flow,
      free,
      focus,
      release,
    }) => {
      const shock = m.k;
      // Fold the wings over several beats. A stun is applied after
      // contact, so a second pose at that same instant cannot yank
      // an embedded quill off its original surface.
      const elapsed = clock < 0 ? 0 : clamp(t - clock, 0, 0.15);
      clock = t;
      hovering +=
        ((unit.stun > 0 ? 0.15 : 1) - hovering) * (1 - Math.exp(-elapsed * (unit.stun > 0 ? 21 : 12)));
      const hover = hovering * (1 - fall);
      // In level flight the chest banks into a turn, the head holds
      // the horizon and the tail steers with a delay. Yield all extra
      // motion to the authored quill launch well before release.
      const air = hover * free;
      // Pitch into the attack run before crossing the knight. Flare
      // at point-blank range. Keep the shoulders free to bank and the
      // head level across the transition, even on a slow strafe.
      const lean = run + 0.62 * focus * air * (1 - run);
      // A short, extended power stroke and a slower recovery with
      // folded wrists. The sternum follows the pressure on the wings.
      const cycle = t * 5.663 + 0.426 * run * air;
      const phase = cycle - 0.243 * Math.sin(cycle);
      const beat = Math.sin(phase),
        lag = Math.sin(phase - 0.794);
      const upstroke = smooth((Math.cos(phase - 0.271) + 0.27) / 1.27);
      const bank = air * (0.307 * flow.bank + 0.135 * flow.shake);
      const brake = air * (0.061 * flow.push + 0.061 * flow.check);
      const flinch = hover * clamp(flow.crush, -0.37, 1);
      // Hold the high draw until release. The shoulder drives first,
      // the wrist follows, then the chest and feet brake the descent.
      if (progress > 0) pre = release * (1 - smooth(progress / 0.427));
      const stroke = release * smooth(progress / 0.427) * (1 - smooth((progress - 0.427) / 0.573));
      const wrist = release * smooth((progress - 0.076) / 0.417) * (1 - smooth((progress - 0.493) / 0.507));
      const dive = release * smooth((progress - 0.123) / 0.451) * (1 - smooth((progress - 0.574) / 0.426));
      burst = stroke;
      const squint = clamp(
        0.241 * pre +
          Math.max(0, 1 - Math.abs((t % 3.643) - 1.782) * 15) +
          0.73 * Math.abs(shock) +
          0.54 * buckle +
          fall,
      );
      for (const { socket, pupil, ring } of eyes) {
        socket.scale.y = Math.max(0.043, 0.773 - 0.883 * squint);
        pupil.position.x = 0.019 * bank + 0.009 * Math.sin(t * 1.391) * air;
        const aperture = 1.04 - 0.424 * pre - 0.259 * burst + 0.053 * lag;
        pupil.scale.set(aperture, aperture, 1);
        ring.visible = squint < 0.731;
      }
      const lift = 1.398 + 0.089 * lag * hover + 0.309 * pre - 0.216 * dive - 0.627 * buckle - 1.028 * fall;
      body.position.set(
        0.073 * Math.sin(t * 1.91) * hover + 0.241 * bank + 0.073 * hover * flow.shake,
        lift + 0.139 * Math.abs(bank) - 0.493 * brake - 0.127 * flinch,
        0.172 * wrist - 0.423 * brake,
      );
      body.rotation.set(
        0.247 +
          0.078 * lag * hover +
          0.271 * lean +
          0.414 * burst -
          0.218 * pre +
          0.34 * m.along +
          0.416 * buckle +
          0.364 * brake,
        0.089 * Math.sin(t * 1.732) + 0.216 * m.twist - air * (0.091 * flow.turn + 0.711 * flow.counter),
        0.078 * Math.sin(t * 2.068) - 0.443 * m.side + side * 1.16 * fall - bank,
      );
      face.rotation.set(
        -0.198 - 0.217 * lean - 0.211 * burst + 0.212 * pre - 0.117 * m.along - 0.018 * beat - 0.41 * brake,
        0.162 * Math.sin(t * 2.7) -
          0.326 * m.twist +
          air * (0.284 * flow.turn - 0.065 * flow.trail + 0.481 * flow.counter),
        0.047 * beat + 0.12 * m.side + 0.761 * bank - 0.087 * hover * flow.shake,
      );
      tail.rotation.set(
        -0.39 + 0.194 * lag - 0.323 * pre + 0.454 * dive + 0.36 * buckle + 2.8 * brake - 0.121 * air * run,
        -0.139 * beat + air * (0.172 * flow.turn + 0.214 * flow.trail - 0.173 * flow.shake),
        0.267 * m.twist - 0.619 * bank + 0.127 * air * flow.trail,
      );
      for (const [d, j, talons] of feet) {
        j.rotation.set(
          0.148 - 0.534 * pre - 0.591 * dive + 0.1 * lag + 0.291 * run * air + 0.246 * flinch,
          d * 0.14 + 0.338 * bank,
          d * (0.128 + 0.194 * pre) - 0.226 * bank,
        );
        talons.rotation.set(
          0.228 + 0.114 * lag * hover - 0.323 * pre + 0.242 * dive + 0.159 * flinch,
          d * (0.242 * pre - 0.196 * stroke),
          -0.139 * bank,
        );
      }
      if (wave) {
        face.rotation.z += wave.bank;
        face.rotation.x += wave.nod;
        face.rotation.y += wave.yaw;
      }
      for (const [d, upper, lower, feathers] of wings) {
        const active = hover * (1 - clamp(pre + stroke)) * (1 - buckle);
        const fold = 0.917 * buckle + 0.931 * fall;
        const response = wave?.arms[d < 0 ? 0 : 1];
        const flick = (0.111 * Math.abs(shock) - 0.282 * d * m.side) * (response ? 0.42 : 1);
        // The inside wrist rises on the low part of a turn. The
        // feather fan yields after that wrist instead of moving as
        // one plane with the shoulder.
        const inside = Math.max(0, d * bank);
        const low = clamp(0.5 - 0.5 * lag);
        const sweep = air * active * (0.092 * run - 0.115 * flow.push);
        const foldBack = active * upstroke * (0.21 + 0.115 * run);
        const downstroke =
          0.512 * beat * active +
          0.771 * pre -
          0.843 * burst +
          inside * (0.247 + 0.508 * low) +
          0.049 * sweep * Math.cos(2 * phase);
        upper.rotation.set(
          -0.144 + 0.179 * lag * active + shock * 0.114 + 0.617 * sweep + 0.19 * inside + 0.292 * foldBack,
          d *
            (0.176 +
              0.144 * lag * active +
              0.33 * fold -
              0.266 * pre +
              sweep +
              0.391 * inside +
              0.41 * foldBack),
          d * (0.13 + downstroke + 0.197 * buckle + flick - 0.184 * fall) + 0.293 * m.side,
        );
        lower.rotation.set(
          0.093 - 0.254 * beat * active + 0.334 * wrist - 0.613 * foldBack,
          d *
            (0.139 + 0.687 * fold - 0.154 * pre - 0.471 * wrist + 0.483 * sweep + 0.246 * inside + foldBack),
          d *
            (-0.237 +
              0.497 * lag * active -
              1.087 * fold +
              0.096 * pre +
              0.29 * wrist -
              0.343 * foldBack +
              0.519 * inside * low) +
            0.253 * m.side -
            0.187 * hover * flow.shake,
        );
        if (response) {
          upper.rotation.x += 0.46 * response.pitch;
          upper.rotation.z += 0.74 * response.roll;
          lower.rotation.x += 0.59 * response.flex;
          lower.rotation.y += 0.52 * response.forearm;
          lower.rotation.z -= d * 0.51 * response.flex;
        }
        // Outer primaries lag the joint and splay on the upstroke.
        for (const { pivot, q } of feathers) {
          const lift = active * Math.cos(phase - 0.881 - 0.71 * q - inside * q);
          // Let the outer vanes flex through the dive without ever
          // disturbing a loaded quill on either wrist.
          const snap = wrist ? 0.142 * wrist * Math.sin(tau * progress - q * 0.963) : 0;
          const drag =
            (0.257 + 0.743 * q) *
            (0.151 * lift + 0.086 * wrist + snap + 0.24 * sweep + 0.158 * hover * d * flow.shake);
          const flutter = response ? response.tilt * d * q + response.wrist * (1 - q) : 0;
          pivot.rotation.set(
            -drag * (1 - q) - 0.53 * flutter,
            d * (0.093 * q * drag + (0.5 - q) * (0.065 * lift + 0.21 * Math.abs(flutter))),
            d * (drag * q + 0.68 * q * flutter),
          );
        }
        if (!fall) clearFloor(d, upper, lower, feathers);
      }
    };
  }
  create.seat = (bite, spot) =>
    seats.set(bite, { world: spot.world.clone(), joint: spot.joint, at: spot.local.clone(), local: null });
  create.pin = (bite) => seats.get(bite);
  return create;
})();
