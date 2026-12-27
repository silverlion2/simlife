"use strict";
// A bronze bell, cast in one piece with a hollow skirt. The same mould
// returns to the dock after the hunt. Only the suspended tongue can swing
// inside the cup. The rings and Gothic tracery are part of the casting.
Art.knell = (() => {
  const { T, Form, pi, tau, alloy, chased, lit, hide } = Art;
  const { sin, cos, abs, max, min, exp } = Math;
  const K = FrostKnell,
    sides = [-1, 1];
  const soot = alloy(0x12141a),
    iron = chased(0x40383b),
    old = chased(0x87502d),
    bronze = chased(0xc5904c),
    bright = alloy(0xffde8d),
    gold = alloy(0xf5c27b);
  const ease = (t) => {
    const u = min(1, max(0, t));
    return u * u * (3 - 2 * u);
  };
  const picks = [
    [0x605e53, 0xbb9f6d, 0x445537, 0xe4e990, 0x56534a],
    [0x5f5050, 0xb18461, 0x78291f, 0xff6d3a, 0x47454a],
    [0x6f7b8e, 0xb5bccc, 0x2c365c, 0xaecfff, 0x606576],
  ];
  function palette(p) {
    const [steel, edge, cloth, gem, boot] = picks[p.zone];
    p.cloth = cloth;
    p.gem = p.sigil = gem;
    p.steel = alloy(steel);
    p.sabaton = alloy(boot);
    p.edge = alloy(edge);
  }
  const line = (f, c, r, ...q) =>
    f.sweep(
      c,
      q.map((t) => [...t, r]),
      5,
    );
  function link(f, c, x, y, z, w = 1, yaw = 0, tilt = 0) {
    const points = [];
    for (let i = 0; i <= 10; i++) {
      const a = (tau * i) / 10,
        u = 0.022 * w * sin(a),
        v = 0.035 * w * cos(a);
      const dx = u * cos(tilt) - v * sin(tilt);
      points.push([x + dx * cos(yaw), y + u * sin(tilt) + v * cos(tilt), z + dx * sin(yaw), 0.0067 * w]);
    }
    f.sweep(c, points, 5);
  }
  function casting(f, z, field) {
    const accent = alloy([0xd7b873, 0xffb05c, 0xe4d8ae][z]);
    const skin = chased([0xb3824c, 0xb96839, 0xb09672][z]);
    const N = field ? 24 : 16;
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.198, 0],
        [-0.198, 0.055],
        [-0.23, 0.093],
        [-0.304, 0.103],
        [-0.397, 0.12],
        [-0.467, 0.144],
        [-0.512, 0.178],
      ],
      1,
      N,
    );
    f.turn(
      skin,
      0,
      0,
      0,
      [
        [-0.512, 0.178],
        [-0.513, 0.202],
        [-0.498, 0.203],
        [-0.466, 0.17],
        [-0.434, 0.152],
        [-0.401, 0.144],
        [-0.325, 0.133],
        [-0.248, 0.125],
        [-0.213, 0.117],
        [-0.188, 0.096],
        [-0.172, 0.062],
        [-0.168, 0],
      ],
      1,
      N,
    );
    f.turn(
      accent,
      0,
      0,
      0,
      [
        [-0.209, 0.109],
        [-0.201, 0.115],
        [-0.18, 0.103],
        [-0.163, 0.062],
        [-0.157, 0.068],
        [-0.145, 0.065],
        [-0.141, 0.039],
        [-0.128, 0.044],
        [-0.121, 0.035],
        [-0.074, 0.025],
      ],
      1,
      N,
    );
    for (const [y, r] of [
      [-0.5, 0.199],
      [-0.448, 0.162],
      [-0.417, 0.151],
      [-0.263, 0.128],
      [-0.228, 0.123],
    ])
      f.hoop(accent, 0, y, 0, r, 0.0065, pi / 2, 0, 0, N);
    const lobes = 6 + z;
    for (let i = 0; i < lobes; i++) {
      const a = (tau * i) / lobes;
      const p = (d, y, r) => [sin(a + d) * r, y, cos(a + d) * r];
      for (const s of sides) {
        const d = (s * 2.35) / lobes;
        line(
          f,
          accent,
          0.0064,
          p(d, -0.414, 0.147),
          p(d * 0.97, -0.357, 0.14),
          p(d * 0.73, -0.311, 0.133),
          p(0, -0.271, 0.13),
        );
        if (field)
          line(f, bronze, 0.004, p(d * 0.67, -0.411, 0.148), p(d * 0.59, -0.338, 0.138), p(0, -0.304, 0.135));
      }
      if (field) {
        f.rock(old, ...p(0, -0.361, 0.137), 0.023, 0.059, 0.018, 0, a);
        f.rock(accent, ...p(0, -0.361, 0.145), 0.013, 0.041, 0.012, 0, a);
        f.rock(soot, ...p(0, -0.47, 0.175), 0.023, 0.034, 0.016, 0, a);
      }
    }
  }
  function hand(p, field = true) {
    const f = new Form(),
      t = new Form();
    casting(f, p.zone, field);
    f.turn(
      hide(0x532d24),
      0,
      0,
      0,
      [
        [-0.112, 0.032],
        [-0.076, 0.031],
        [0.041, 0.026],
        [0.102, 0.032],
      ],
      1,
      12,
    );
    f.turn(
      bronze,
      0,
      0,
      0,
      [
        [0.066, 0.028],
        [0.086, 0.047],
        [0.097, 0.049],
        [0.102, 0.039],
        [0.124, 0.022],
        [0.13, 0],
      ],
      1,
      12,
    );
    f.hoop(gold, 0, 0.144, 0, 0.035, 0.008, 0, 0, 0, 14);
    t.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.311, 0.007],
        [-0.267, 0.023],
        [-0.219, 0.012],
        [0, 0.016],
      ],
      1,
      9,
    );
    t.orb(gold, 0, -0.29, 0, 0.08, 0.094, 0.08);
    t.turn(
      bronze,
      0,
      0,
      0,
      [
        [-0.367, 0.002],
        [-0.354, 0.019],
        [-0.32, 0.011],
      ],
      1,
      8,
    );
    const out = f.bake(),
      tongue = t.bake();
    tongue.position.y = -0.2;
    out.userData.tongue = tongue;
    out.add(tongue);
    return out;
  }
  function pair(f, c, ...pts) {
    f.face(c, pts);
    f.face(c, pts.reverse());
  }
  function thorns(f, p) {
    for (const s of sides) {
      const a = (x, y, z, w) => [s * x, y, z, w];
      const r = s > 0 ? 0.052 : 0;
      f.sweep(
        old,
        [
          a(0.153, 0.033, -0.056, 0.022),
          a(0.227, 0.12, -0.156, 0.027),
          a(0.206, 0.26, -0.21, 0.02),
          a(0.293, 0.336 + r, -0.22, 0.012),
          a(0.303, 0.45 + r, -0.32, 0.001),
        ],
        6,
      );
      f.sweep(
        p.edge,
        [a(0.219, 0.127, -0.166, 0.014), a(0.325, 0.173, -0.123, 0.009), a(0.34, 0.24, -0.072, 0.001)],
        5,
      );
      f.sweep(
        bronze,
        [a(0.2, 0.247, -0.209, 0.019), a(0.15, 0.31, -0.164, 0.011), a(0.166, 0.384, -0.118, 0.001)],
        5,
      );
      f.sweep(old, [a(0.287, 0.344 + r, -0.231, 0.01), a(0.371, 0.412, -0.202, 0.001)], 5);
      for (let j = 0; j < 3; j++)
        f.rock(
          hide(0x6c6c39),
          s * (0.221 + j * 0.031),
          0.119 + 0.02 * j,
          -0.192,
          0.03,
          0.083,
          0.026,
          0.23,
          0.46,
          s * 0.63,
        );
    }
  }
  function quills(f) {
    for (let i = 0; i < 5; i++) {
      const k = (i - 2) / 2;
      const q = (u, d, h) => [
        k * 0.075 + (0.247 * k + 0.102) * u + 0.671 * d,
        0.186 + (0.461 - 0.134 * k * k + 0.042 * sin(6 * k)) * u - 0.221 * u * u + 0.485 * d,
        0.016 - (0.515 + 0.059 * k) * u * u + 0.445 * d + h,
      ];
      line(f, gold, 0.0054, q(0, 0, 0), q(0.38, 0, 0), q(0.69, 0, 0), q(0.88, 0, 0), q(1, 0, 0));
      const n = 8;
      for (let j = 0; j < n; j++) {
        const a = j / n,
          b = (j + 1) / n;
        for (const d of sides) {
          const barb = (t, g) => q(t + g, d * (0.007 + 0.049 * sin(pi * t)), -0.009);
          pair(
            f,
            (j + i + d) % 3 === 0 ? 0x9caaae : 0xe7e1d5,
            q(a, 0, 0),
            q(b, 0, 0),
            barb(b, b === 1 ? 0 : 0.08),
            barb(a, 0.099),
          );
        }
      }
    }
    f.turn(
      gold,
      0,
      0.19,
      0,
      [
        [-0.025, 0.053],
        [0.02, 0.051],
        [0.041, 0.041],
      ],
      1,
      10,
    );
  }
  function helm(f, p) {
    const z = p.zone;
    // Cheek plates close around a pointed bevor. The black void below
    // the brow is backed with a second shell behind both eye openings.
    f.turn(
      soot,
      0,
      0,
      -0.005,
      [
        [-0.228, 0.108],
        [-0.16, 0.156],
        [0.018, 0.176],
        [0.095, 0.156],
        [0.151, 0.099],
      ],
      1.1,
      16,
    );
    f.turn(
      p.steel,
      0,
      0,
      -0.017,
      [
        [-0.195, 0.167],
        [-0.173, 0.171],
        [-0.073, 0.168],
        [0.029, 0.181],
        [0.051, 0.2],
        [0.131, 0.17],
        [0.21, 0.09],
        [0.261, 0.009],
        [0.264, 0],
      ],
      1.034,
      16,
    );
    // Long ridge in place of a round visor, with recessed vertical vents.
    for (const s of sides) {
      const r = (x, y, z) => [s * x, y, z];
      const a = r(0.006, 0.014, 0.271),
        b = r(0.095, 0.028, 0.227),
        c = r(0.187, 0.048, 0.074),
        d = r(0.17, -0.131, 0.038),
        e = r(0.102, -0.19, 0.143),
        h = r(0.004, -0.236, 0.172);
      pair(f, p.steel, h, a, b, e);
      pair(f, p.steel, b, c, d, e);
      pair(f, p.edge, a, b, c);
      line(f, p.edge, 0.009, a, b, c);
      line(f, bronze, 0.008, h, e, d);
      for (let i = 0; i < (z === 1 ? 4 : 3); i++) {
        const t = (i + 0.52) / (z === 1 ? 4 : 3);
        const vent = r(0.106 * t, -0.185 + 0.044 * t, 0.192 - 0.045 * t);
        const mark = r(0.011 + 0.09 * t, -0.012 + 0.017 * t, 0.264 - 0.043 * t);
        line(f, soot, z === 1 ? 0.0098 : 0.007, vent, mark);
        if (z === 1)
          line(
            f,
            bronze,
            0.0034,
            [vent[0] + 0.01 * s, vent[1], vent[2]],
            [mark[0] + 0.01 * s, mark[1], mark[2]],
          );
      }
      pair(f, soot, a, b, c, r(0.182, 0.078, 0.092));
      pair(f, soot, a, r(0.182, 0.078, 0.092), r(0.001, 0.07, 0.242));
      line(f, lit(p.gem), 0.0108, r(0.023, 0.04, 0.272), r(0.093, 0.052, 0.241), r(0.157, 0.063, 0.16));
      const brow = r(0.003, 0.061, 0.27);
      pair(f, p.steel, brow, r(0.193, 0.095, 0.074), r(0.113, 0.207, 0.052), r(0.008, 0.243, 0.049));
      pair(f, p.edge, r(0.005, 0.051, 0.266), r(0.183, 0.072, 0.091), r(0.197, 0.094, 0.074), brow);
      line(f, p.edge, 0.007, r(0, 0.249, 0.032), r(0.111, 0.186, 0.088), r(0.169, 0.105, 0.109));
      f.orb(bronze, ...r(0.181, 0.063, 0.085), 0.051, 0.052, 0.041);
      f.rock(p.edge, ...r(0.197, 0.06, 0.103), 0.032, 0.032, 0.035);
      if (z === 1) {
        f.sweep(
          iron,
          [
            [s * 0.105, 0.16, -0.073, 0.044],
            [s * 0.141, 0.255, -0.18, 0.025],
            [s * 0.105, 0.368, -0.271, 0.001],
          ],
          6,
        );
        for (let i = 0; i < 5; i++)
          link(
            f,
            i % 2 ? old : bronze,
            s * 0.18,
            0.041 - i * 0.019,
            -0.067 - i * 0.028,
            0.8,
            pi * 0.34 + (i % 2) * 0.888,
            -s * 0.29,
          );
      }
    }
    line(
      f,
      p.edge,
      0.009,
      [0, -0.229, 0.172],
      [0, 0.022, 0.274],
      [0, 0.062, 0.265],
      [0, 0.161, 0.167],
      [0, 0.262, 0.018],
      [0, 0.21, -0.125],
      [0, 0.071, -0.224],
    );
    f.rock(p.edge, 0, 0.092, 0.242, 0.057, 0.076, 0.031, -0.7);
    f.rock(lit(p.gem), 0, 0.092, 0.256, 0.029, 0.045, 0.019, -0.7);
    if (z === 0) thorns(f, p);
    if (z === 2) quills(f);
  }
  // The two tails share a belt. Each is pushed forward by its own knee.
  function banner(upper, p, d) {
    const f = new Form(),
      z = p.zone;
    const cloth = hide(p.cloth),
      ink = hide([0x262f20, 0x3c1513, 0x171833][z]);
    const rows = [
      [0, 0.086, 0],
      [0.133, 0.091, 0.021],
      [0.318, 0.079, 0.046],
      [0.467, 0.073, 0.052],
      [0.594, 0.061, 0.039],
      [0.692, 0.045, 0.016],
    ];
    const point = (i, v) => {
      const [y, w, a] = rows[i];
      const tail = i === 5;
      const wear = tail ? 0.047 - 0.146 * abs(sin(3.31 * z + 6.11 * ((1 + v) * 0.5) + d * 1.61)) : 0;
      return [d * (0.029 * y + w * v), -y + wear, a + 0.016 * (1 - v * v) + 0.006 * sin(v * 11 + i)];
    };
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 6; j++) {
        const l = j / 3 - 1,
          r = l + 1 / 3;
        pair(f, j === 1 || j === 5 ? ink : cloth, point(i, l), point(i + 1, l), point(i + 1, r), point(i, r));
      }
    }
    const mark = (i, u) => {
      const a = point(i, u);
      a[2] += 0.013;
      return a;
    };
    line(f, p.edge, 0.0049, mark(0, 0.61), mark(1, 0.63), mark(2, 0.58), mark(3, 0.63), mark(4, 0.54));
    for (const s of sides)
      line(
        f,
        bronze,
        0.0056,
        mark(0, -0.22),
        mark(1, s * 0.386 - 0.19),
        mark(2, -0.152),
        mark(3, s * 0.313 - 0.21),
        mark(4, -0.19),
      );
    for (let i = 0; i < 4; i++) f.rock(p.edge, ...mark(i, 0.691), 0.015, 0.023, 0.011);
    const tail = f.bake();
    tail.position.set(d * 0.087, 1.157, 0.197);
    upper.add(tail);
    return tail;
  }
  function livery(upper, p) {
    const f = new Form(),
      z = p.zone;
    const fabric = hide(p.cloth);
    f.turn(
      fabric,
      0,
      0,
      0,
      [
        [1.775, 0.201],
        [1.836, 0.236],
        [1.897, 0.19],
        [1.932, 0.17],
        [1.961, 0.143],
      ],
      0.893,
      20,
    );
    for (const s of sides) {
      const point = (x, y, w) => [x * s, y, w];
      const collar = (j, h) =>
        point(
          0.198 * (1 - h),
          1.859 - 0.151 * h - 0.078 * sin(pi * h) + 0.031 * j,
          0.107 + 0.141 * h + 0.016 * j,
        );
      for (let j = 0; j < 3; j++) {
        const path = Array.from({ length: 7 }, (_, i) => collar(j, i / 6));
        line(f, fabric, 0.025, ...path);
        line(f, j === 0 ? p.edge : old, 0.006, ...path.map(([x, y, w]) => [x, y - 0.013, w + 0.021]));
      }
      // Alternating link planes, following the curved cuirass.
      const chain = (u) =>
        point(0.188 - 0.293 * u, 1.809 - 0.534 * u, 0.152 + 0.149 * sin(pi * u) + 0.047 * u);
      for (let j = 0; j <= 11; j++)
        link(
          f,
          j % 2 ? old : bronze,
          ...chain(j / 11),
          z === 1 ? 1.16 : 0.864,
          (j % 2) * 1.231 + s * 0.19,
          -s * 0.545,
        );
      if (z !== 1) {
        for (let j = 0; j < 4; j++) {
          const y = 1.804 - 0.038 * j;
          f.sweep(
            p.edge,
            [
              [s * 0.173, y + 0.045, 0.127, 0.012],
              [s * 0.203, y, 0.174, 0.013],
              [s * 0.218, y - 0.078, 0.237, 0.001],
            ],
            5,
          );
        }
      }
    }
    upper.add(f.bake());
  }
  function gorget(p, upper, s) {
    const f = new Form(),
      z = p.zone;
    const at = (v, h, t = 0) => [
      s * (0.126 * (1 - v) - 0.109),
      -0.324 * h,
      0.047 * sin(pi * h) - 0.037 * (1 - v) + t,
    ];
    for (let i = 0; i < 4; i++) {
      const a = i / 4,
        b = (i + 1) / 4;
      pair(f, i === 2 ? iron : p.steel, at(0, a), at(1, a), at(1, b), at(0, b));
      line(f, p.edge, 0.0047, at(0, b), at(0.79, b, 0.012), at(1, b));
    }
    line(f, bright, 0.007, at(1, 0.005), at(1, 0.344), at(1, 0.577), at(1, 0.846), at(1, 1));
    f.rock(p.edge, ...at(0.85, 0.464, 0.017), 0.048, 0.126, 0.043);
    f.rock(lit(K.regions[z].tint), ...at(0.857, 0.46, 0.036), 0.031, 0.088, 0.023);
    const panel = f.bake();
    panel.position.set(s * 0.116, 1.781, 0.258);
    upper.add(panel);
    return panel;
  }
  const ringing = (world) => world?.trail?.night?.waves.some((w) => !w.index && w.age - w.wind < 0.37);
  function lowerAxe(actor, upper, arm, u, waves, grip) {
    // Dip the axe outboard while the bell rises. It never crosses
    // the chest. The weapon arm stays free during a real melee hit.
    const w = waves?.find((w) => !w.index);
    if (!w || u.fall || u.wind || actor.userData.bind?.normal) return;
    const k =
      ease(w.age / 0.501) *
      (1 - ease((w.age - w.wind - 0.312) / 0.485)) *
      (1 - ease((u.reaction?.life || 0) / 0.295));
    if (k < 0.001) return;
    arm.upper.rotation.z -= 0.164 * k;
    arm.lower.rotation.x += 0.398 * k;
    grip
      .copy(upper.parent.quaternion)
      .multiply(upper.quaternion)
      .multiply(arm.upper.quaternion)
      .multiply(arm.lower.quaternion)
      .invert()
      .multiply(turned);
    arm.weapon.quaternion.slerp(grip, k);
    arm.fist.quaternion.copy(arm.weapon.quaternion);
    Art.motion.stopAtGround(actor, arm.lower, 0.028);
  }
  const turned = new T.Quaternion().setFromEuler(new T.Euler(-2.209, 0.239, -0.257));
  function dress(actor, p, upper, head, arms, legs) {
    livery(upper, p);
    const panels = sides.map((s) => gorget(p, upper, s));
    const tails = sides.map((s) => banner(upper, p, s));
    const a = arms[1],
      bell = a.weapon,
      tongue = bell.userData.tongue;
    actor.userData.knell = { bell, tongue, panels, tails, head, arms, legs };
    const compensation = new T.Quaternion(),
      angle = new T.Euler();
    return (u, t, world) => {
      lowerAxe(actor, upper, arms[0], u, world?.trail?.night?.waves, compensation);
      const stagger = ease((u.reaction?.life || 0) / 0.21),
        walk = sin(u.walk || 0);
      const fallen = ease((u.fall || 0) / 0.489);
      const open = u.bellArmor ? 0 : ease((1.86 - (u.breach || 0)) / 0.32);
      let lift = 0,
        impulse = 0,
        clack = 0;
      for (const w of world?.trail?.night?.waves || []) {
        const h = w.age - w.wind;
        if (h < -0.982 || h > 0.654) continue;
        const amp = (w.index ? 0.61 : 1) * (1 - stagger * 0.728);
        lift += amp * ease((h + 0.982) / 0.826) * (1 - ease((h + 0.064) / 0.446));
        // Wind the wrist back then strike. At h=0 the clapper reaches
        // the inside of the lip before swinging back the other way.
        impulse +=
          amp *
          (0.644 * ease((h + 0.57) / 0.377) - 1.03 * ease((h + 0.132) / 0.161)) *
          (1 - ease((h - 0.017) / 0.42));
        clack += amp * ease((h + 0.289) / 0.214) * cos(21 * h) * exp(-max(0, h) * 4.73);
      }
      for (let i = 0; i < 2; i++) {
        const s = sides[i],
          tail = tails[i];
        const advance = Art.footing.tasset(upper, legs, i);
        tail.rotation.set(
          -0.101 - 0.75 * advance - 0.05 * sin(t * 2.864 + i) - 0.54 * max(0, upper.rotation.x),
          s * 0.116,
          s * (0.047 + 0.115 * advance) + 0.028 * sin(2.63 * t),
        );
        if (!u.fall && (upper.rotation.x > 0.234 || upper.parent.position.y < -0.135))
          Art.motion.stopAtGround(actor, tail, 0.044);
        panels[i].rotation.set(-0.067 - 0.204 * open, -s * open * 1.441, -s * (0.066 + 0.302 * open));
      }
      a.upper.rotation.x -= 0.104 + lift * 0.915;
      a.upper.rotation.z += 0.068 + 0.163 * stagger - 0.118 * lift + 0.255 * ease((u.swing || 0) / 0.197);
      a.lower.rotation.x -= 0.114 + 0.392 * lift;
      head.rotation.x += 0.145 * lift + 0.135 * stagger;
      compensation
        .copy(upper.parent.quaternion)
        .multiply(upper.quaternion)
        .multiply(a.upper.quaternion)
        .multiply(a.lower.quaternion)
        .invert();
      angle.set(
        0.061 + 0.047 * sin(t * 2.4) + 0.103 * walk + impulse - 0.877 * fallen,
        -0.206,
        -0.13 * walk + 0.141 + 0.239 * stagger + 0.684 * fallen,
      );
      bell.quaternion.setFromEuler(angle).premultiply(compensation);
      a.fist.quaternion.copy(bell.quaternion);
      tongue.rotation.set(
        max(-0.347, min(0.347, 0.338 * clack - 0.068 * walk - 0.028 * sin(2.46 * t))),
        0,
        0.031 * walk - 0.171 * stagger,
      );
      if (!u.fall) Art.motion.stopAtGround(actor, a.lower, 0.022);
    };
  }
  // The last blow releases the rigged bell at this frame's grip. Take
  // its real profile (including the clapper) through the swept stone and
  // deck contacts. The hidden source remains attached for the death pose.
  function drop(view, unit, actor) {
    const rig = actor.userData.knell;
    if (!rig) return;
    const piece = FrostFX.surface.weapon(actor, rig.bell);
    if (!piece) return;
    const hit = unit.reaction?.hit;
    const power = min(3, hit?.point?.speed || 0);
    const side = hit?.yaw > 0 ? -1 : 1;
    return FrostFX.loose.throwPiece(view, piece, unit, {
      angle: (hit?.point?.push ?? unit.angle) + side * 1.14,
      speed: 1.18 + power * 0.76,
      lift: 0.63 + power * 0.67,
      spin: (4.38 + 1.64 * power) * side,
      side,
      material: "bronze",
    });
  }
  return { palette, helm, hand, dress, drop, ringing };
})();
