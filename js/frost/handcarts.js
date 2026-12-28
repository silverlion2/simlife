"use strict";
// Full-scale tools seen in a street inspection. The fixed frame, sprung
// cargo and bearing wheels share the same centre and grip coordinates as
// the distant service carts in traffic.js. No state or clock is advanced.
Art.handcarts = (() => {
  const { T, Form, pi, tau, lit, alloy, hide, pelt, chased, verdigris, lacquer } = Art;
  const { mount, leaf } = Art.craft;
  const { oak, pine, post } = Art.townKit;
  const { sin, cos } = Math,
    sides = [-1, 1],
    half = pi / 2;
  const gold = alloy(0xeab663),
    brass = chased(0xd38a35),
    brushed = alloy(0x855237),
    steel = alloy(0x393a40),
    gun = alloy(0x24242b);
  const copper = verdigris(0xc76235),
    pipe = chased(0xb45124),
    light = alloy(0xffdf98);
  const saddle = hide(0x6c3921),
    cord = hide(0xbb8955),
    rubber = hide(0x261f24),
    leather = hide(0x3b231c);
  const thread = 0xd3b280;
  const group = (parent) => {
    const g = new T.Group();
    parent.add(g);
    return g;
  };
  const band = (f, m, x, y, z, r, w, h, n = 20) =>
    f.turn(
      m,
      x,
      y,
      z,
      [
        [-h * 0.5, r - w],
        [-h * 0.5, r - w * 0.2],
        [-h * 0.32, r],
        [h * 0.32, r],
        [h * 0.5, r - w * 0.2],
        [h * 0.5, r - w],
      ],
      1,
      n,
    );
  function wheel(parent, side) {
    const f = new Form();
    // Curved iron tyre, ash felloes and hub washers lie on one axis.
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [-0.042, 0.303],
        [-0.042, 0.326],
        [-0.033, 0.338],
        [0.033, 0.338],
        [0.042, 0.326],
        [0.042, 0.303],
      ],
      1,
      34,
      0,
      0,
      half,
    );
    f.turn(
      oak,
      0,
      0,
      0,
      [
        [-0.037, 0.263],
        [-0.037, 0.306],
        [0.037, 0.306],
        [0.037, 0.263],
        [-0.037, 0.263],
      ],
      1,
      28,
      0,
      0,
      half,
    );
    f.hoop(brass, 0.039 * side, 0, 0, 0.301, 0.006, 0, half, 0, 26);
    for (let n = 0; n < 12; n++) {
      const a = (n * pi) / 6,
        y = cos(a),
        z = sin(a);
      f.beam(n % 2 ? post : oak, [0, 0.059 * y, 0.059 * z], [0, 0.271 * y, 0.271 * z], 0.036, 0.027);
      f.beam(brushed, [0, 0.235 * y, 0.235 * z], [0, 0.254 * y, 0.254 * z], 0.041, 0.032);
      f.rock(gold, 0.041 * side, 0.282 * y, 0.282 * z, 0.012, 0.016, 0.016);
      if (!(n % 2)) f.rock(gun, 0.032 * side, 0.059 * y, 0.059 * z, 0.017, 0.019, 0.019);
    }
    // Recess the linchpin into its bronze washer. The old projecting
    // pin would scrape the parapet at the lantern opening.
    f.rod(brushed, -0.016 * side, 0, 0, 0.169, 0.092, 0.169, 0, 0, half);
    f.rod(brass, 0.032 * side, 0, 0, 0.113, 0.013, 0.113, 0, 0, half);
    f.rod(gun, 0.038 * side, 0, 0, 0.069, 0.011, 0.069, 0, 0, half);
    f.box(gold, 0.044 * side, 0, 0, 0.009, 0.044, 0.044, 0.27);
    return mount(parent, f, 0.426 * side, 0.339, 0.078);
  }
  function chassis(root, coat) {
    const fixed = new Form(),
      sprung = new Form();
    fixed.rod(steel, 0, 0.339, 0.078, 0.071, 0.917, 0.071, 0, 0, half);
    for (const d of sides) {
      const x = 0.234 * d;
      fixed.beam(oak, [x, 0.359, -0.421], [x, 0.794, -0.819], 0.072, 0.069);
      fixed.beam(brushed, [x, 0.492, -0.538], [x, 0.589, -0.632], 0.081, 0.078);
      fixed.beam(steel, [x, 0.34, 0.442], [x, 0.345, -0.461], 0.081, 0.068);
      fixed.rod(brass, x, 0.795, -0.919, 0.041, 0.233, 0.041, half);
      fixed.rod(saddle, x, 0.795, -0.925, 0.046, 0.195, 0.046, half);
      for (let k = 0; k < 7; k++) fixed.rod(leather, x, 0.795, -1.005 + k * 0.025, 0.047, 0.007, 0.047, half);
      for (const z of [-1.032, -0.812]) {
        fixed.rod(gold, x, 0.795, z, 0.057, 0.021, 0.057, half);
        fixed.rod(brushed, x, 0.795, z - 0.008, 0.062, 0.008, 0.062, half);
      }
      fixed.rod(gun, d * 0.344, 0.339, 0.078, 0.116, 0.064, 0.116, 0, 0, half);
      fixed.rod(brass, d * 0.372, 0.339, 0.078, 0.094, 0.015, 0.094, 0, 0, half);
      for (let j = 0; j < 3; j++) {
        const r = 0.189 - j * 0.048,
          off = 0.016 * j;
        fixed.sweep(
          j === 1 ? steel : gun,
          [
            [d * 0.311, 0.397 - off, 0.078 - r, 0.014],
            [d * 0.311, 0.354 - off, 0.078 - r * 0.49, 0.014],
            [d * 0.311, 0.342 - off, 0.078, 0.014],
            [d * 0.311, 0.354 - off, 0.078 + r * 0.49, 0.014],
            [d * 0.311, 0.397 - off, 0.078 + r, 0.014],
          ],
          5,
        );
      }
      fixed.box(brushed, d * 0.315, 0.335, 0.076, 0.057, 0.085, 0.061);
      for (const z of [-0.299, 0.397]) {
        fixed.rod(steel, d * 0.301, 0.343, z, 0.032, 0.141, 0.032);
        fixed.rod(brass, d * 0.301, 0.375, z, 0.066, 0.051, 0.066);
      }
      sprung.box(lacquer(coat), d * 0.347, 0.486, 0.056, 0.048, 0.163, 0.922);
      sprung.box(gun, d * 0.347, 0.412, 0.056, 0.069, 0.049, 0.945);
      sprung.box(brass, d * 0.347, 0.556, 0.056, 0.073, 0.026, 0.945);
      for (let k = 0; k < 9; k++) {
        const z = -0.365 + 0.105 * k;
        sprung.rock(k % 2 ? gold : brushed, 0.376 * d, 0.487, z, 0.02, 0.027, 0.027);
        if (!(k % 4)) sprung.box(brushed, 0.373 * d, 0.469, z, 0.019, 0.149, 0.051);
      }
    }
    for (let j = -2; j <= 2; j++)
      sprung.box(j % 2 ? oak : pine, 0.139 * j, 0.418, 0.056, 0.136, 0.051, 0.908);
    for (const z of [-0.383, 0.496]) {
      sprung.box(post, 0, 0.489, z, 0.694, 0.128, 0.049);
      sprung.box(brass, 0, 0.541, z, 0.693, 0.023, 0.059);
      for (const d of sides) {
        sprung.box(gun, 0.303 * d, 0.486, z, 0.062, 0.163, 0.067);
        sprung.rock(gold, 0.303 * d, 0.489, z + 0.033, 0.028, 0.031, 0.02);
      }
    }
    mount(root, fixed);
    return mount(root, sprung);
  }
  function lantern(body, side, tint) {
    const f = new Form(),
      hook = new Form();
    const x = 0.33 * side,
      y = 0.846,
      z = 0.458;
    hook.rod(steel, x, 0.666, z, 0.023, 0.35, 0.023);
    hook.sweep(
      brass,
      [
        [x, 0.789, z, 0.011],
        [x, 0.847, z, 0.011],
        [x, 0.867, z + 0.046, 0.011],
        [x, 0.853, z + 0.093, 0.009],
        [x, 0.815, z + 0.097, 0.009],
      ],
      6,
    );
    mount(body, hook);
    f.hoop(gold, 0, -0.024, 0, 0.025, 0.005, 0, 0, 0, 10);
    f.turn(
      lit(tint),
      0,
      0,
      0,
      [
        [-0.156, 0.029],
        [-0.133, 0.046],
        [-0.079, 0.046],
        [-0.061, 0.035],
      ],
      1,
      8,
    );
    f.turn(
      gun,
      0,
      0,
      0,
      [
        [-0.069, 0.061],
        [-0.058, 0.061],
        [-0.032, 0.019],
        [-0.024, 0.011],
      ],
      1,
      9,
    );
    for (const a of [0, half, pi, 3 * half])
      f.rod(brushed, 0.044 * cos(a), -0.109, 0.044 * sin(a), 0.008, 0.099, 0.008);
    f.rod(brass, 0, -0.157, 0, 0.093, 0.023, 0.093);
    return mount(body, f, x, 0.834, z + 0.102);
  }
  function drum(f) {
    const rose = alloy(0xf58954);
    f.turn(
      copper,
      0,
      0.412,
      0.036,
      [
        [0, 0.137],
        [0.021, 0.196],
        [0.065, 0.242],
        [0.125, 0.274],
        [0.185, 0.282],
        [0.53, 0.282],
        [0.571, 0.276],
        [0.603, 0.26],
        [0.682, 0.173],
        [0.7, 0.116],
        [0.752, 0.106],
        [0.762, 0.073],
      ],
      1,
      32,
    );
    // Four seams, broad felt liner, copper snap-head rivets.
    for (const [y, r] of [
      [0.579, 0.291],
      [0.915, 0.291],
      [1.022, 0.267],
      [1.125, 0.125],
    ]) {
      band(f, brass, 0, y, 0.036, r, 0.023, 0.031);
      band(f, light, 0, y + 0.012, 0.036, r + 0.002, 0.01, 0.006);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      for (const y of [0.625, 0.875])
        f.rock(i % 3 ? rose : brushed, 0.283 * sin(a), y, 0.036 + 0.283 * cos(a), 0.019, 0.019, 0.019);
    }
    for (const d of sides) {
      f.sweep(
        pipe,
        [
          [d * 0.177, 0.495, -0.148, 0.022],
          [d * 0.25, 0.507, -0.193, 0.022],
          [d * 0.294, 0.56, -0.196, 0.022],
          [d * 0.301, 0.686, -0.196, 0.023],
          [d * 0.295, 0.737, -0.196, 0.023],
          [d * 0.191, 0.763, -0.186, 0.022],
        ],
        10,
      );
      f.rod(brass, d * 0.299, 0.628, -0.196, 0.064, 0.065, 0.064);
      f.rod(gold, d * 0.298, 0.625, -0.196, 0.069, 0.012, 0.069);
    }
  }
  function gear(parent, side, x, y, z, r, count) {
    const f = new Form(),
      depth = 0.026;
    f.hoop(brass, 0, 0, 0, r * 0.847, r * 0.095, 0, half, 0, count);
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count;
      f.box(gold, 0, r * 0.949 * cos(a), r * 0.949 * sin(a), depth, r * 0.177, r * 0.136, a);
      if (i % (count / 4) === 0)
        f.beam(brushed, [0, 0, 0], [0, r * 0.83 * cos(a), r * 0.83 * sin(a)], depth, 0.017);
    }
    f.rod(brass, 0, 0, 0, r * 0.467, 0.052, r * 0.467, 0, 0, half);
    f.rod(gun, 0.037 * side, 0, 0, r * 0.284, 0.033, r * 0.284, 0, 0, half);
    return mount(parent, f, side * x, y, z);
  }
  const pressure = (t, m) =>
    0.68 * sin(2.17 * t) + 0.25 * sin(3.217 * t + 0.42) + 0.07 * sin(m.distance * 14);
  function pump(frame) {
    const f = new Form(),
      oil = alloy(0x564632);
    drum(f);
    // Three turns of waxed hose under a leather keeper. It ends in the
    // brass branch pipe on the off side, clear of the pressure dials.
    const hose = [];
    for (let i = 0; i <= 66; i++) {
      const u = i / 66,
        a = u * 3 * tau;
      hose.push([0.208 * cos(a), 0.846 + 0.208 * sin(a), 0.331 + 0.125 * u, 0.027]);
    }
    f.sweep(hide(0x583229), hose, 9);
    for (const d of sides) {
      f.box(saddle, d * 0.209, 0.845, 0.393, 0.081, 0.094, 0.179);
      f.box(brass, d * 0.209, 0.845, 0.483, 0.058, 0.036, 0.011);
      f.rod(gun, d * 0.209, 0.845, 0.491, 0.014, 0.013, 0.014, half);
    }
    f.turn(
      gold,
      0.348,
      0.648,
      -0.283,
      [
        [0, 0.055],
        [0.027, 0.066],
        [0.063, 0.062],
        [0.163, 0.039],
        [0.19, 0.05],
        [0.354, 0.025],
        [0.363, 0.029],
        [0.397, 0.027],
      ],
      1,
      14,
      half,
    );
    f.rod(steel, 0.348, 0.648, 0.114, 0.042, 0.01, 0.042, half);
    f.rod(gun, 0.348, 0.648, -0.283, 0.099, 0.011, 0.099, half);
    for (const z of [-0.235, 0.012]) {
      f.box(brushed, 0.319, 0.582, z, 0.089, 0.094, 0.044);
      f.hoop(brass, 0.348, 0.648, z, z < 0 ? 0.067 : 0.042, 0.007, 0, 0, 0, 12);
      f.box(gold, 0.389, 0.613, z, 0.018, 0.021, 0.027);
    }
    // Two opposing dials share a shaft. Indices on the brass bezel remain
    // fixed while the pointer moves with the pressure stroke.
    const gauges = [];
    for (const d of sides) {
      f.rod(oil, d * 0.29, 0.758, 0.03, 0.208, 0.073, 0.208, 0, 0, half);
      f.rod(0xf1d8a5, d * 0.332, 0.758, 0.03, 0.176, 0.016, 0.176, 0, 0, half);
      f.hoop(gold, d * 0.338, 0.758, 0.03, 0.093, 0.011, 0, half, 0, 18);
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.391;
        f.box(
          i * d > 3 ? 0xb82e21 : 0x433635,
          d * 0.342,
          0.758 + 0.071 * cos(a),
          0.03 + 0.071 * sin(a),
          0.008,
          i % 2 ? 0.012 : 0.019,
          0.005,
          a,
        );
      }
      const needle = new Form();
      needle.box(0x9e211b, 0, 0.021, 0, 0.009, 0.087, 0.008);
      needle.rod(steel, 0, 0, 0, 0.027, 0.025, 0.027, 0, 0, half);
      gauges.push(mount(frame, needle, d * 0.35, 0.758, 0.03));
    }
    // One travelling cross-head drives the two return cylinders.
    f.rod(brushed, 0, 1.198, 0.036, 0.134, 0.084, 0.128);
    for (const d of sides) {
      const x = 0.154 * d;
      f.rod(copper, x, 1.142, 0.036, 0.081, 0.193, 0.081);
      f.rod(gold, x, 1.218, 0.036, 0.103, 0.039, 0.103);
      f.rod(gun, x, 1.238, 0.036, 0.066, 0.012, 0.066);
      f.beam(brushed, [x, 0.997, 0.082], [x, 0.997, 0.287], 0.044, 0.044, true);
    }
    mount(frame, f);
    const bar = new Form();
    bar.box(brass, 0, 0, 0, 0.69, 0.047, 0.05);
    for (const d of sides) {
      bar.rod(saddle, d * 0.312, 0, 0, 0.065, 0.152, 0.065, 0, 0, half);
      bar.rod(gold, d * 0.391, 0, 0, 0.066, 0.016, 0.066, 0, 0, half);
      bar.box(gun, d * 0.154, 0, 0, 0.036, 0.071, 0.054);
      bar.rod(gold, d * 0.154, 0, 0.033, 0.03, 0.018, 0.03, half);
      bar.beam(gold, [0, 0, 0], [d * 0.164, 0.012, 0], 0.025);
    }
    bar.rod(gold, 0, 0, 0, 0.114, 0.086, 0.114, half);
    bar.rod(steel, 0, 0, 0.046, 0.071, 0.034, 0.071, half);
    bar.box(light, 0, 0, 0.066, 0.028, 0.028, 0.01, 0, 0, 0.693);
    const lever = mount(frame, bar, 0, 1.324, 0.036);
    const rods = sides.map((d) => {
      const stem = new Form();
      stem.rod(light, 0, -0.083, 0, 0.033, 0.166, 0.033);
      stem.rod(gun, 0, -0.033, 0, 0.047, 0.017, 0.047);
      return mount(frame, stem, d * 0.154, 1.324, 0.036);
    });
    const post = new Form();
    post.rod(steel, 0, 1.26, 0.036, 0.05, 0.125, 0.05);
    mount(frame, post);
    return (time, m) => {
      const q = pressure(time, m);
      lever.rotation.z = 0.146 * q;
      for (let i = 0; i < 2; i++) {
        const d = sides[i];
        rods[i].position.y = 1.324 + d * 0.154 * sin(lever.rotation.z);
        gauges[i].rotation.x = d * (0.36 + q * 0.88 + 0.09 * sin(12.5 * time));
      }
    };
  }
  function pharmacy(frame) {
    const f = new Form(),
      emerald = lacquer(0x286344);
    const glass = [0x56bf85, 0xf5a93d, 0xc9623b, 0x6da2c6, 0x965c99, 0x54ada5];
    const label = 0xf1d497;
    for (const d of sides)
      for (const z of [-0.304, 0.346]) {
        f.rod(oak, d * 0.286, 0.831, z, 0.044, 0.799, 0.044);
        f.rod(brass, d * 0.286, 1.107, z, 0.075, 0.049, 0.075);
      }
    for (const j of [0, 1]) {
      const y = 0.479 + j * 0.304;
      f.box(post, 0, y, 0.027, 0.642, 0.042, 0.717);
      for (const d of sides) {
        f.box(emerald, d * 0.317, y + 0.032, 0.027, 0.036, 0.078, 0.719);
        f.box(gold, d * 0.318, y + 0.067, 0.027, 0.037, 0.014, 0.733);
        f.box(emerald, 0, y + 0.021, 0.027 + d * 0.354, 0.669, 0.065, 0.025);
        f.box(gold, 0, y + 0.052, 0.027 + d * 0.356, 0.669, 0.014, 0.025);
        f.rod(brass, 0, y + 0.118, 0.027 + d * 0.319, 0.014, 0.577, 0.014, 0, 0, half);
        f.rod(brass, d * 0.291, y + 0.119, 0.02, 0.013, 0.641, 0.013, half);
      }
      for (const d of sides)
        for (let k = 0; k < 3; k++) {
          const x = (k - 1) * 0.176,
            z = 0.023 + d * 0.19;
          const tint = glass[(j * 3 + k + (d > 0 ? 2 : 0)) % 6],
            metal = lacquer(tint);
          const high = (k + j) % 2 ? 0.219 : 0.243;
          f.turn(
            metal,
            x,
            y + 0.022,
            z,
            [
              [0, 0.05],
              [0.02, 0.071],
              [0.108, 0.069],
              [high - 0.083, 0.065],
              [high - 0.053, 0.03],
              [high - 0.028, 0.029],
            ],
            1,
            10,
          );
          band(f, label, x, y + 0.095, z, 0.073, 0.011, 0.048, 10);
          f.rod(brass, x, y + high - 0.008, z, 0.082, 0.042, 0.082);
          f.rod(oak, x, y + high + 0.012, z, 0.054, 0.043, 0.054);
          f.rock(lit(tint), x, y + 0.157, z + d * 0.059, 0.02, 0.034, 0.016);
          f.box(brushed, x, y + 0.096, z + d * 0.074, 0.027, 0.018, 0.006, 0, 0, 0.68);
        }
    }
    // An arched awning cut from eight stitched strips. Each hangs over
    // the side with its own scalloped lower edge.
    const cloth = pelt(0x245e38),
      lining = pelt(0x40935c);
    const ridge = (x, z) => [x, 1.318 - 0.184 * (x / 0.376) ** 2, z];
    for (let j = 0; j <= 8; j++) {
      const z = -0.397 + j * 0.107;
      const seam = [];
      for (let n = -6; n <= 6; n++) {
        const x = n * 0.062;
        seam.push([...ridge(x, z), j % 2 ? 0.003 : 0.007]);
        if (j && n < 6) {
          const pts = [ridge(x, z), ridge(x + 0.062, z), ridge(x + 0.062, z - 0.107), ridge(x, z - 0.107)];
          f.face(j % 2 ? cloth : lining, pts);
        }
      }
      f.sweep(j % 2 ? thread : brass, seam, 5);
      if (!j) continue;
      for (const d of sides) {
        const X = 0.372 * d;
        const edge = [
          [X, 1.139, z],
          [X, 1.082, z - 0.007],
          [X, 1.067, z - 0.034],
          [X, 1.067, z - 0.073],
          [X, 1.082, z - 0.1],
          [X, 1.139, z - 0.107],
        ];
        for (let n = 1; n < edge.length - 1; n++) {
          f.face(
            j % 2 ? cloth : lining,
            d > 0 ? [edge[0], edge[n], edge[n + 1]] : [edge[0], edge[n + 1], edge[n]],
          );
        }
        f.sweep(
          thread,
          edge.map(([x, y, z]) => [x, y, z, 0.005]),
          5,
        );
      }
    }
    // A tagged bunch of lavender, parsley and sage hangs beside each
    // shelf, with the roots wrapped tightly in a jute cord.
    for (const d of sides) {
      for (let j = -2; j <= 2; j++) {
        const z = j * 0.044 + 0.021;
        const a = [d * 0.319, 1.146, z],
          b = [d * 0.397, 0.891 + 0.047 * cos(3 * j), z + 0.021 * sin(j)];
        f.beam(0x6d7736, a, b, 0.009);
        for (const i of [1, 2, 3, 4]) {
          const t = i / 5;
          const pt = a.map((q, k) => q + (b[k] - q) * t);
          const end = [pt[0] + d * 0.047, pt[1] - 0.087, pt[2] + (i % 2 ? -0.043 : 0.043)];
          leaf(f, 0x3e682b, 0x9ba247, pt, end, 0.019);
        }
        f.rock(j % 2 ? 0x936ccd : 0xe1cd88, ...b, 0.027, 0.057, 0.028);
      }
      f.rod(cord, d * 0.334, 1.078, 0.03, 0.035, 0.241, 0.035, half);
    }
    // The scales have their own pivot and two freely hanging pans.
    f.rod(brass, 0, 0.513, 0.419, 0.08, 0.14, 0.08);
    f.rod(brushed, 0, 0.9, 0.419, 0.039, 0.779, 0.039);
    f.beam(brass, [0, 1.216, 0.416], [0, 1.216, 0.513], 0.037);
    f.rod(gold, 0, 1.274, 0.416, 0.071, 0.102, 0.071);
    f.rock(light, 0, 1.346, 0.416, 0.077, 0.077, 0.077);
    mount(frame, f);
    const cross = new Form();
    cross.box(brass, 0, 0, 0, 0.46, 0.025, 0.027);
    cross.rod(light, 0, 0, 0.024, 0.061, 0.044, 0.061, half);
    for (const d of sides) cross.hoop(gold, d * 0.203, -0.013, 0, 0.021, 0.006, 0, 0, 0, 8);
    const arm = mount(frame, cross, 0, 1.216, 0.502);
    const pans = sides.map((d) => {
      const pan = new Form();
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3;
        pan.beam(brass, [0, 0, 0], [0.091 * sin(a), -0.171, 0.091 * cos(a)], 0.006);
      }
      pan.turn(
        brass,
        0,
        -0.193,
        0,
        [
          [0, 0.009],
          [0.004, 0.044],
          [0.027, 0.095],
          [0.039, 0.094],
          [0.012, 0.043],
          [0.009, 0.01],
        ],
        1,
        14,
      );
      pan.hoop(light, 0, -0.156, 0, 0.094, 0.005, half, 0, 0, 14);
      return mount(arm, pan, d * 0.203, -0.029, 0);
    });
    return (time, m) => {
      arm.rotation.z = 0.081 * sin(time * 2.519) + 0.036 * cos(m.phase);
      for (const pan of pans) {
        pan.rotation.z = -arm.rotation.z + 0.051 * cos(time * 3.04);
        pan.rotation.x = 0.107 * sin(time * 2.18) + 0.061 * sin(m.phase);
      }
    };
  }
  function winch(frame) {
    const f = new Form(),
      blue = lacquer(0x2d537a),
      paper = 0xf0d196;
    // Mortised oak A-frames support a worm drum. A lantern-blue steel
    // cheek strap transfers the load to the spring mounts.
    for (const d of sides) {
      const x = 0.266 * d;
      for (const z of [-0.287, 0.371]) {
        f.beam(oak, [x, 0.477, z], [x, 1.289, 0.064], 0.085, 0.075);
        f.beam(blue, [x + 0.049 * d, 0.552, z * 0.87], [x + 0.049 * d, 1.289, 0.064], 0.043, 0.024);
        f.beam(steel, [x + 0.045 * d, 0.72, z * 0.741], [x + 0.045 * d, 0.93, 0.02], 0.028, 0.016);
        for (let n = 0; n < 3; n++) {
          const u = 0.142 + n * 0.361;
          f.rock(gold, d * 0.336, 0.477 + 0.812 * u, z + (0.064 - z) * u, 0.021, 0.035, 0.035);
        }
      }
      f.box(brushed, d * 0.284, 0.919, 0.038, 0.103, 0.209, 0.247);
      f.rod(gun, d * 0.339, 0.946, 0.029, 0.153, 0.039, 0.153, 0, 0, half);
      f.rod(light, d * 0.362, 0.946, 0.029, 0.091, 0.026, 0.091, 0, 0, half);
      f.rod(gun, d * 0.337, 1.263, 0.063, 0.099, 0.044, 0.099, 0, 0, half);
      f.rod(gold, d * 0.362, 1.263, 0.063, 0.057, 0.017, 0.057, 0, 0, half);
    }
    f.rod(steel, 0, 0.946, 0.029, 0.061, 0.794, 0.061, 0, 0, half);
    f.box(oak, 0, 1.261, 0.068, 0.647, 0.095, 0.083);
    f.beam(blue, [0, 1.255, -0.097], [0, 1.367, 0.497], 0.081, 0.096);
    f.beam(brass, [0, 1.19, 0.067], [0, 1.341, 0.432], 0.038, 0.067);
    f.rod(gun, 0, 1.34, 0.483, 0.131, 0.133, 0.131, 0, 0, half);
    for (const d of sides) f.rod(gold, d * 0.071, 1.34, 0.483, 0.066, 0.021, 0.066, 0, 0, half);
    f.sweep(
      cord,
      [
        [0.084, 0.966, 0.112, 0.013],
        [0.082, 1.298, 0.123, 0.013],
        [0.032, 1.378, 0.224, 0.013],
        [0, 1.397, 0.47, 0.013],
        [0, 1.372, 0.535, 0.013],
        [0, 1.317, 0.542, 0.013],
      ],
      7,
    );
    // A toothed rack, folded plan and leather strap around the mallet.
    f.box(blue, 0, 0.572, -0.221, 0.482, 0.229, 0.214);
    f.box(post, 0, 0.581, 0.338, 0.476, 0.209, 0.112);
    f.box(brass, 0, 0.676, 0.339, 0.479, 0.033, 0.158);
    f.box(brushed, 0, 0.614, 0.409, 0.119, 0.108, 0.02);
    for (const d of sides) {
      f.rod(paper, d * 0.149, 0.716, -0.202, 0.094, 0.279, 0.093, 0.373);
      f.rod(saddle, d * 0.149, 0.77, -0.184, 0.099, 0.041, 0.099, 0.373);
      f.rod(0x79533f, d * 0.149, 0.847, -0.153, 0.058, 0.017, 0.058, 0.373);
    }
    f.beam(oak, [-0.207, 0.73, 0.201], [0.163, 0.781, 0.204], 0.043, 0.043, true);
    f.box(brushed, 0.142, 0.764, 0.201, 0.092, 0.152, 0.092, 0, 0, -0.119);
    f.box(steel, 0.15, 0.841, 0.201, 0.109, 0.041, 0.116, 0, 0, -0.119);
    for (let j = 0; j < 5; j++) f.box(light, -0.193 + 0.071 * j, 0.594, 0.403, 0.016, 0.022, 0.015);
    mount(frame, f);
    const cylinder = new Form();
    cylinder.rod(oak, 0, 0, 0, 0.221, 0.408, 0.221, 0, 0, half);
    for (let j = -5; j <= 5; j++) cylinder.hoop(cord, j * 0.032, 0, 0, 0.126, 0.017, 0, half, 0, 14);
    for (const d of sides) {
      cylinder.rod(steel, 0.203 * d, 0, 0, 0.334, 0.044, 0.334, 0, 0, half);
      cylinder.hoop(gold, 0.228 * d, 0, 0, 0.141, 0.012, 0, half, 0, 18);
    }
    const rope = mount(frame, cylinder, 0, 0.946, 0.029);
    const sideWheels = sides.map((d) => [
      gear(frame, d, 0.385, 0.946, 0.029, 0.147, 20),
      gear(frame, d, 0.385, 0.737, 0.029, 0.0735, 12),
    ]);
    const load = new Form();
    const string = new Form();
    string.rod(cord, 0, -0.5, 0, 0.021, 1, 0.021);
    const cable = mount(frame, string, 0, 1.337, 0.539);
    load.turn(
      brass,
      0,
      0,
      0,
      [
        [-0.038, 0.036],
        [0.016, 0.056],
        [0.052, 0.055],
        [0.094, 0.026],
        [0.098, 0.015],
      ],
      1,
      10,
    );
    load.sweep(
      steel,
      [
        [0, -0.021, 0, 0.018],
        [0, -0.091, 0, 0.018],
        [0.026, -0.117, 0, 0.015],
        [0.057, -0.104, 0, 0.013],
        [0.063, -0.074, 0, 0.004],
      ],
      7,
    );
    const plummet = mount(frame, load, 0, 1.027, 0.539);
    return (time, m) => {
      const lift = 0.54 * sin(time * 1.982) + 0.132 * sin(m.distance * 1.83);
      rope.rotation.x = lift;
      for (const [wheel, pinion] of sideWheels) {
        wheel.rotation.x = lift;
        pinion.rotation.x = -lift * 2 + pi / 12;
      }
      plummet.position.y = 1.018 + lift * 0.123;
      plummet.position.x = 0.022 * sin(time * 2.791);
      const height = 1.337 - plummet.position.y;
      cable.scale.y = Math.hypot(height, plummet.position.x);
      cable.rotation.z = plummet.rotation.z = Math.atan2(plummet.position.x, height);
    };
  }
  function gauge(f, root) {
    // The line on the brass register follows the very same piston as
    // the needles on the large vessel.
    const paper = 0xffefc2;
    f.rod(brushed, 0, 0.063, 0.089, 0.139, 0.043, 0.139, half);
    f.rod(brass, 0, 0.063, 0.109, 0.141, 0.013, 0.141, half);
    f.rod(paper, 0, 0.063, 0.116, 0.123, 0.006, 0.123, half);
    f.hoop(gold, 0, 0.063, 0.12, 0.064, 0.0045, 0, 0, 0, 18);
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.389;
      const y = 0.063 + 0.051 * cos(a);
      f.box(
        i > 3 ? lacquer(0x942621) : steel,
        0.051 * sin(a),
        y,
        0.121,
        i % 2 ? 0.003 : 0.006,
        i % 2 ? 0.009 : 0.012,
        0.003,
        0,
        0,
        -a,
      );
    }
    f.rod(brass, 0, 0.063, 0.128, 0.017, 0.016, 0.017, half);
    f.rod(gold, 0, 0.063, 0.137, 0.009, 0.006, 0.009, half);
    const arrow = new Form();
    arrow.face(lacquer(0xb62219), [
      [-0.004, -0.014, 0],
      [0.004, -0.014, 0],
      [0, 0.05, 0],
    ]);
    arrow.rock(steel, 0, -0.013, 0, 0.009, 0.016, 0.006);
    const pointer = mount(root, arrow, 0, 0.063, 0.125);
    return (t, m) => {
      pointer.rotation.z = -pressure(t, m);
    };
  }
  function tincture(f, root) {
    const glass = lacquer(0x1e7a68);
    f.turn(
      glass,
      0,
      0,
      0.125,
      [
        [-0.051, 0.027],
        [-0.041, 0.049],
        [-0.029, 0.054],
        [0.046, 0.054],
        [0.062, 0.047],
        [0.079, 0.025],
        [0.102, 0.023],
      ],
      1,
      14,
    );
    f.turn(
      light,
      0,
      0,
      0.125,
      [
        [-0.043, 0.047],
        [-0.039, 0.054],
        [-0.034, 0.054],
      ],
      1,
      14,
    );
    f.rod(0xebe0b9, 0, 0.012, 0.125, 0.115, 0.073, 0.115);
    f.rod(brass, 0, 0.098, 0.125, 0.064, 0.019, 0.064);
    f.rod(cord, 0, 0.113, 0.125, 0.047, 0.019, 0.047);
    f.hoop(gold, 0, 0.137, 0.125, 0.014, 0.003, 0, 0, 0, 9);
    f.box(0x167052, 0, 0.012, 0.186, 0.016, 0.056, 0.009);
    f.box(0x167052, 0, 0.012, 0.186, 0.053, 0.015, 0.009);
    f.sweep(
      lit(0x9fdfcc),
      [
        [-0.033, 0.05, 0.166, 0.003],
        [-0.032, 0.058, 0.159, 0.002],
        [-0.023, 0.065, 0.153, 0.001],
      ],
      5,
    );
    const label = new Form();
    label.beam(brass, [0, 0, 0], [0.036, -0.033, 0], 0.004);
    label.rock(lacquer(0x9e2527), 0.036, -0.039, 0, 0.023, 0.029, 0.011);
    label.rock(gold, 0.036, -0.039, 0.006, 0.011, 0.012, 0.006);
    const seal = mount(root, label, 0, 0.094, 0.16);
    return (time, m, show) => {
      seal.rotation.set(
        0.19 * sin(4.69 * time),
        0,
        -0.231 + 0.408 * show + 0.148 * sin(3.38 * time) + 0.067 * cos(m.phase),
      );
    };
  }
  function dividers(f, root) {
    f.rod(brass, 0, 0.008, 0.091, 0.049, 0.051, 0.049, half);
    f.rod(gold, 0, 0.008, 0.12, 0.028, 0.015, 0.028, half);
    f.rock(gun, 0, 0.008, 0.13, 0.012, 0.013, 0.008);
    f.rod(steel, 0, 0.07, 0.117, 0.007, 0.128, 0.007, 0, 0, half);
    for (const d of sides) {
      f.rod(brass, 0.06 * d, 0.07, 0.117, 0.02, 0.009, 0.02, 0, 0, half);
      f.rod(gold, 0.063 * d, 0.07, 0.117, 0.024, 0.004, 0.024, 0, 0, half);
    }
    const jaws = sides.map((d) => {
      const beam = new Form();
      beam.box(brass, 0, 0.069, 0, 0.019, 0.129, 0.018);
      beam.box(steel, 0, 0.132, 0, 0.019, 0.054, 0.015);
      beam.beam(light, [0, 0.151, 0], [-0.019 * d, 0.159, 0], 0.011, 0.015);
      for (let i = 0; i < 7; i++)
        beam.box(gun, 0.003 * d, 0.019 + i * 0.011, 0.01, i % 2 ? 0.009 : 0.005, 0.003, 0.004);
      return mount(root, beam, 0, 0.008, 0.094);
    });
    return (time, m, show) => {
      const spread = 0.166 + (0.193 + 0.151 * sin(4.74 * time)) * show;
      for (let i = 0; i < 2; i++) jaws[i].rotation.z = -sides[i] * spread;
    };
  }
  function instrument(root, id) {
    if (id == null) return null;
    const tool = group(root);
    const handle = new Form();
    handle.rod(leather, 0, 0, 0, 0.042, 0.16, 0.042, half);
    for (const z of [-0.07, 0.069]) handle.rod(brass, 0, 0, z, 0.05, 0.016, 0.05, half);
    handle.rod(brushed, 0, 0, 0.088, 0.033, 0.067, 0.033, half);
    const tick = [gauge, tincture, dividers][id](handle, tool);
    mount(tool, handle);
    return { tool, tick };
  }
  function contact(wheels) {
    // One translucent draw for the broad shadow of the bed and two denser
    // contact patches. On light paving the old central oval left both iron
    // tyres apparently suspended just clear of the stones.
    const floor = Art.shadow(1, 1, 0.715);
    const p = [],
      uv = [],
      n = [],
      indices = [];
    function oval(x, z, width, depth) {
      const i = p.length / 3;
      for (const b of [1, 0])
        for (const a of [0, 1]) {
          p.push(x + width * (a - 0.5), -z + depth * (b - 0.5), 0);
          uv.push(a, b);
          n.push(0, 0, 1);
        }
      indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1);
    }
    oval(0, 0, 1.195, 1.423);
    for (const tyre of wheels) oval(tyre.position.x, tyre.position.z, 0.255, 0.464);
    const g = floor.geometry;
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    return floor;
  }
  function make(root, delivery, coat) {
    const base = group(root),
      id = delivery.ward;
    base.position.z = 1.177;
    const deck = chassis(base, coat);
    const wheels = sides.map((d) => wheel(base, d));
    const cargo = new Form();
    let action = null,
      light = null,
      hold = null;
    if (id != null) {
      const tone = Art.patrol.colors[id];
      cargo.box(lacquer(coat), 0, 0.63, 0.5, 0.428, 0.183, 0.054);
      Art.patrol.seal(cargo, id, 0, 0.641, 0.534, 0.111);
      action = [pump, pharmacy, winch][id](deck);
      light = lantern(deck, -1, tone);
    } else if (delivery.cargo != null) hold = Art.traffic.stow(deck, delivery.portion ?? delivery.cargo, true);
    else Art.traffic.payload(deck, cargo, delivery.kind);
    mount(deck, cargo);

    base.add(contact(wheels));
    return {
      base,
      deck,
      wheels,
      pose(time, m) {
        const r = m.distance / 0.338;
        for (const wheel of wheels) wheel.rotation.x = (m.distance - wheel.position.x * m.heading) / 0.338;
        deck.position.y = 0.0033 * cos(6 * r) + 0.0028 * sin(10 * r);
        deck.rotation.x = 0.007 * sin(5 * r);
        deck.rotation.z = 0.004 * sin(7 * r);
        hold?.(m.load);
        if (light) {
          light.rotation.z = 0.083 * sin(2.419 * time) + 0.08 * cos(m.phase);
          light.rotation.x = 0.102 * sin(2.071 * time) + 0.136 * sin(m.phase);
        }
        action?.(time, m);
      },
    };
  }
  return { make, instrument };
})();
