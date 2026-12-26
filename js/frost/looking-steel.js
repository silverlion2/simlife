"use strict";
// The keeper's harness. The blade is made of five individually suspended
// panes. Grip, guard and tang are one rigid assembly, separate from the
// breakable shoulder clasps on the body.
Art.backlight = (() => {
  const { T, Form, alloy, lit, links, chased, lacquer, hide, pi, tau } = Art;
  const { cos, sin, hypot, abs, min, max } = Math;
  const B = Art.boarding,
    { joint, sides, lantern, pin, seam, V } = B;
  const tarnish = Art.verdigris(0x465651),
    steel = alloy(0x4b5662),
    edge = alloy(0xa9b0b3),
    pearl = alloy(0xede4ce),
    coal = alloy(0x19242d),
    glass = lacquer(0x1e3345),
    ebony = lacquer(0x0f1323),
    brass = alloy(0xc89356),
    bronze = chased(0x965530),
    gold = alloy(0xeec484),
    black = hide(0x2c202b),
    cord = hide(0x704032),
    strip = hide(0xb47b55),
    chain = links(0x616775);
  const halls = [
    [0x9bfff4, 0x2b4e44, 0x1e2e29, 0x829c8b, 0x293638],
    [0xffaf46, 0x68212a, 0x391d23, 0xc97642, 0x361c2a],
    [0xbfe6ff, 0x263660, 0x191d2c, 0x859bb8, 0x2f303b],
  ];
  function palette(k) {
    const [flare, coat, velvet, shine, lining] = halls[k];
    return {
      k,
      flare,
      coat,
      velvet,
      shine,
      lining,
      glow: lit(flare),
      lac: lacquer(coat),
      sash: hide(velvet),
      umber: alloy(shine),
      warm: k === 2 ? edge : brass,
      bright: k === 2 ? pearl : gold,
    };
  }
  function lozenge(f, m, n, x, y, z, dx, dy, b = 0) {
    const s = sin(b),
      c = cos(b);
    const o = (u, v, w) => [x + u * c + v * s, y + v * c - u * s, z + w];
    const points = [o(0, dy, 0), o(-dx, 0, 0), o(0, -dy, 0), o(dx, 0, 0)],
      peak = o(0, 0.071 * dy, 0.543 * dx);
    for (let i = 0; i < 4; i++) f.face(i % 2 ? n : m, [points[i], points[(i + 1) % 4], peak]);
  }
  function chainwork(f, colour, mid, width, depth, layers, drop, shift, count = 25) {
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count;
      const y = mid - 0.044 * sin(2 * a) - drop * (cos(a) + 1) * 0.5;
      const x = sin(a) * width,
        z = shift + cos(a) * depth;
      f.box(i % 2 ? colour : bronze, x, y, z, 0.081, 0.072, 0.042, 0, a, -0.13 * cos(a));
      if (i % layers === 0) f.rock(gold, x * 1.09, y, z * 1.09, 0.028, 0.031, 0.036);
    }
  }
  // Sizes are specified in the keeper's own bind pose. Resizing a joint
  // after articulation would move the clasp, wound and blade samples apart.
  const bones = Object.freeze({
    thigh: 0.609,
    shin: 0.595,
    upper: 0.479,
    lower: 0.462,
    socket: 0.308,
    grip: 0.153,
  });
  function fit(f, x, y, z) {
    for (const { p, n } of f.parts.values()) {
      for (let j = 0; j < p.length; j += 3) {
        p[j] *= x;
        p[j + 1] *= y;
        p[j + 2] *= z;
        const a = n[j] / x,
          b = n[j + 1] / y,
          c = n[j + 2] / z;
        const length = hypot(a, b, c) || 1;
        n[j] = a / length;
        n[j + 1] = b / length;
        n[j + 2] = c / length;
      }
    }
    return f;
  }
  function visor(q) {
    const f = new Form();
    // Rolled rim with a prominent, angled beak. Two deliberately unmatched
    // eye slits continue the break through the diagonal silvered channel.
    lantern(
      f,
      coal,
      [
        [-0.224, 0.051, 0.09, 0.076],
        [-0.144, 0.143, 0.178, 0.026],
        [-0.031, 0.186, 0.206, 0.014],
        [0.088, 0.185, 0.223],
        [0.166, 0.163, 0.202, -0.017],
        [0.213, 0.098, 0.142, -0.027],
        [0.234, 0, 0, -0.037],
      ],
      20,
    );
    lantern(
      f,
      chain,
      [
        [-0.211, 0.174, 0.168, -0.029],
        [-0.166, 0.182, 0.182, -0.033],
        [0.118, 0.171, 0.173, -0.041],
        [0.158, 0.148, 0.164, -0.02],
      ],
      16,
    );
    // Faceted lower mask, cheek and brow panels rather than a closed sphere.
    for (const d of sides) {
      const p = (x, y, z) => [d * x, y, z];
      const inside = p(0.011, -0.012, 0.279),
        chin = p(0.004, -0.237, 0.191),
        horn = p(0.181, 0.168, 0.13),
        ear = p(0.192, -0.083, 0.073),
        brow = p(0.102, 0.018, 0.244),
        frown = p(0.178, 0.067, 0.165),
        lip = p(0.143, -0.091, 0.202),
        tip = p(0.037, -0.119, 0.264);
      f.face(d < 0 ? glass : ebony, [chin, tip, inside]);
      f.face(d < 0 ? ebony : glass, [tip, inside, brow, lip]);
      f.face(d < 0 ? steel : glass, [lip, brow, frown, ear]);
      f.face(d < 0 ? glass : ebony, [chin, tip, lip, ear]);
      f.face(ebony, [inside, p(0.009, 0.211, 0.171), horn, brow]);
      f.face(steel, [brow, horn, frown]);
      f.face(bronze, [ear, frown, horn]);
      f.sweep(
        q.warm,
        [
          [...chin, 0.011],
          [...p(0.082, -0.177, 0.186), 0.012],
          [...lip, 0.007],
          [...ear, 0.023],
        ],
        6,
      );
      f.sweep(
        coal,
        [
          [...p(0.009, 0.015, 0.275), 0.028],
          [...p(0.091, 0.039, 0.248), 0.031],
          [...p(0.169, 0.086, 0.17), 0.023],
        ],
        7,
      );
      f.sweep(
        q.glow,
        [
          [...p(0.016, 0.015, 0.299), 0.004],
          [...p(0.078, 0.036, 0.28), d < 0 ? 0.012 : 0.008],
          [...p(0.149, 0.071, 0.213), 0.003],
        ],
        6,
      );
      f.sweep(
        q.bright,
        [
          [...p(0.012, 0.063, 0.276), 0.009],
          [...p(0.097, 0.09, 0.235), 0.013],
          [...p(0.176, 0.113, 0.158), 0.011],
          [...p(0.191, 0.184, 0.107), 0.002],
        ],
        5,
      );
      for (let j = 0; j < 4; j++) {
        const h = -0.018 - j * 0.022;
        f.beam(
          j === 0 ? bronze : steel,
          p(0.064, h, 0.267 - j * 0.008),
          p(0.102 + j * 0.008, h + 0.022, 0.241 - j * 0.009),
          0.008,
        );
      }
      f.rod(bronze, d * 0.181, 0.01, -0.027, 0.164, 0.057, 0.164, 0, 0, pi / 2);
      f.rod(q.lac, d * 0.214, 0.01, -0.027, 0.132, 0.017, 0.132, 0, 0, pi / 2);
      f.rod(q.warm, d * 0.227, 0.01, -0.027, 0.067, 0.02, 0.067, 0, 0, pi / 2);
      // Three swept temple fins, secured beneath the cheek rivet.
      for (let j = 0; j < 3; j++) {
        const x = 0.157 + 0.021 * j;
        const a = p(x, 0.028, -0.049 * j),
          b = p(x + 0.039, 0.096, -0.102 - 0.049 * j);
        const w = p(x + 0.074 - 0.011 * j, 0.337 - 0.064 * j, -0.139 - 0.132 * j);
        const c = p(x + 0.011, 0.137, -0.226 - 0.06 * j);
        f.face(j === 0 ? q.warm : bronze, [a, b, w]);
        f.face(j === 0 ? q.lac : steel, [a, c, w]);
        f.beam(q.bright, b, w, 0.011);
      }
      seam(
        f,
        brass,
        0.009,
        p(0.18, 0.14, 0.146),
        p(0.157, 0.189, 0.093),
        p(0.121, 0.231, -0.019),
        p(0.084, 0.202, -0.166),
      );
      f.hoop(q.warm, d * 0.199, -0.096, -0.063, 0.039, 0.006, 0.168, 0.473 * d, 0, 14);
      f.rock(q.bright, d * 0.202, -0.143, -0.064, 0.038, 0.072, 0.041);
    }
    // A luminous tear cut in two planes. Keep the ridge forward of the
    // visor, including the tip, at a grazing camera angle.
    const line = [
      [-0.085, 0.182, 0.211],
      [-0.067, 0.126, 0.238],
      [-0.011, 0.084, 0.275],
      [-0.031, 0.051, 0.294],
      [0.016, 0.017, 0.308],
      [0.023, -0.058, 0.297],
      [0.055, -0.093, 0.279],
      [0.031, -0.142, 0.259],
      [0.068, -0.183, 0.209],
    ];
    seam(f, edge, 0.009, ...line);
    seam(f, q.glow, 0.005, ...line.map(([x, y, z]) => [x, y, z + 0.009]));
    seam(
      f,
      brass,
      0.007,
      [0.018, 0.022, 0.273],
      [0.013, -0.048, 0.288],
      [-0.005, -0.124, 0.269],
      [0, -0.227, 0.206],
    );
    lozenge(f, bronze, q.warm, 0.001, 0.138, 0.233, 0.052, 0.081, -0.152);
    lozenge(f, pearl, q.glow, 0.004, 0.138, 0.257, 0.024, 0.051, -0.152);
    // Crest set into a spine of chased metal.
    for (let i = 0; i < 9; i++) {
      const a = i * 0.183;
      const z = 0.155 - 0.34 * sin(a);
      f.rock(i % 2 ? bronze : q.warm, 0, 0.194 + 0.072 * cos(1.96 * a - 1), z, 0.061, 0.06, 0.081, a, 0, 0);
    }
    return f;
  }

  function cuirass(q) {
    const f = new Form();
    // The gorget overlaps the leather neck roll. The silver ribs make the
    // turn of the spine visible beneath the suspended plate and mantle.
    lantern(f, chain, [
      [-0.103, 0.199, 0.144],
      [-0.021, 0.257, 0.173],
      [0.282, 0.297, 0.217],
      [0.479, 0.362, 0.248],
      [0.611, 0.339, 0.201],
      [0.686, 0.224, 0.162],
      [0.801, 0.149, 0.153],
    ]);
    lantern(f, q.sash, [
      [0.649, 0.224, 0.187],
      [0.706, 0.218, 0.17],
      [0.758, 0.179, 0.154],
      [0.833, 0.156, 0.127],
    ]);
    lantern(
      f,
      glass,
      [
        [0.224, 0.289, 0.211],
        [0.249, 0.302, 0.231],
        [0.358, 0.345, 0.257, 0.014],
        [0.466, 0.394, 0.267, 0.016],
        [0.586, 0.389, 0.23, 0.014],
        [0.666, 0.313, 0.206, 0.009],
        [0.697, 0.251, 0.176],
      ],
      22,
    );
    for (let j = 0; j < 4; j++) {
      const w = 0.247 + 0.022 * j,
        y = 0.002 + 0.071 * j,
        d = 0.198 + 0.017 * j;
      lantern(f, j === 3 ? bronze : steel, [
        [y - 0.042, w - 0.014, d - 0.014],
        [y - 0.039, w + 0.013, d + 0.009],
        [y + 0.006, w + 0.006, d + 0.002],
        [y + 0.019, w, d],
        [y + 0.096, w - 0.001, d - 0.003],
      ]);
      for (const s of sides) {
        const ridge = (x, h, z) => [x * s, y + h, z];
        f.face(j === 2 ? q.lac : coal, [
          ridge(0.014, 0.01, d + 0.002),
          ridge(w * 0.568, -0.025, d * 0.878),
          ridge(w * 0.681, 0.021, d * 0.752),
          ridge(0.059, 0.072, d - 0.01),
        ]);
        seam(
          f,
          j === 2 ? q.warm : edge,
          0.006,
          ridge(0.003, 0.003, d + 0.008),
          ridge(0.121, -0.019, d - 0.009),
          ridge(w * 0.624, -0.023, d * 0.807),
        );
      }
    }
    for (const s of sides) {
      const p = (x, y, z) => [x * s, y, z];
      for (let j = 0; j < 4; j++) {
        const x = 0.161 + j * 0.054,
          y = 0.201 + j * 0.066,
          v = 0.249 - 0.021 * j;
        const left = p(0.069, y, v + 0.028),
          right = p(x, y + 0.079, v - 0.013);
        const shoulder = p(0.349, y + 0.214, v - 0.127);
        f.face(j === 1 ? q.lac : glass, [left, right, shoulder, p(x - 0.117, y + 0.075, v + 0.026)]);
        f.sweep(
          j === 0 ? q.warm : j === 2 ? bronze : edge,
          [
            [...left, 0.006],
            [...right, 0.014],
            [...shoulder, 0.004],
          ],
          6,
        );
        f.rock(q.bright, ...p(x, y + 0.094, v), 0.031, 0.032, 0.027);
      }
      seam(
        f,
        q.warm,
        0.024,
        p(0.041, 0.491, 0.296),
        p(0.218, 0.553, 0.234),
        p(0.296, 0.688, 0.113),
        p(0.285, 0.71, -0.059),
        p(0.217, 0.537, -0.199),
        p(0.057, 0.419, -0.269),
      );
      seam(
        f,
        bronze,
        0.037,
        p(0.022, 0.569, 0.267),
        p(0.112, 0.619, 0.246),
        p(0.179, 0.673, 0.181),
        p(0.245, 0.705, 0.137),
      );
      seam(
        f,
        q.bright,
        0.008,
        p(0.006, 0.587, 0.271),
        p(0.127, 0.643, 0.246),
        p(0.183, 0.696, 0.179),
        p(0.254, 0.736, 0.146),
      );
      const pa = p(0.232, 0.62, 0.218);
      f.rod(bronze, ...pa, 0.128, 0.053, 0.128, pi / 2);
      f.rod(q.warm, ...p(0.232, 0.62, 0.246), 0.103, 0.021, 0.103, pi / 2);
      pin(f, q.lac, ...p(0.232, 0.62, 0.257), 0.041, 0.014);
      pin(f, q.bright, ...p(0.232, 0.62, 0.274), 0.017, 0.007);
      for (let j = 0; j < 3; j++) {
        const y = 0.497 - j * 0.082;
        f.rock(bronze, ...p(0.233, y, -0.193), 0.09, 0.19, 0.106, 0.084, 0, s * 0.501);
        f.beam(steel, p(0.286, y, -0.17), p(0.054, y - 0.129, -0.264), 0.062, 0.041);
      }
      seam(
        f,
        black,
        0.043,
        p(0.307, 0.523, -0.182),
        p(0.339, 0.305, -0.077),
        p(0.281, 0.191, 0.082),
        p(0.22, 0.023, 0.132),
      );
      pin(f, brass, ...p(0.263, 0.248, 0.169));
    }
    for (let j = 0; j < 3; j++) {
      const r = 0.297 - 0.017 * j,
        d = 0.233 - 0.014 * j,
        y = 0.623 + 0.033 * j;
      lantern(f, j === 2 ? q.warm : coal, [
        [y, r, d],
        [y + 0.016, r + 0.007, d + 0.006],
        [y + 0.04, r - 0.006, d],
      ]);
    }
    return f;
  }
  function waist(q) {
    const f = new Form();
    lantern(f, q.sash, [
      [-0.189, 0.26, 0.148],
      [-0.137, 0.327, 0.184],
      [-0.022, 0.317, 0.21],
      [0.141, 0.241, 0.167],
    ]);
    lantern(f, black, [
      [-0.04, 0.289, 0.223],
      [-0.023, 0.329, 0.258],
      [0.093, 0.302, 0.249],
      [0.111, 0.287, 0.233],
    ]);
    chainwork(f, q.warm, 0.086, 0.312, 0.254, 3, 0.068, 0.011);
    for (const s of sides) {
      f.box(steel, s * 0.2, 0.061, 0.201, 0.132, 0.096, 0.047, 0, 0.659 * s, -0.059 * s);
      pin(f, q.bright, 0.163 * s, 0.065, 0.263);
      pin(f, q.bright, 0.219 * s, 0.064, 0.218);
      // Articulated faulds cover the outside of the hip, leaving a
      // split for the lead knee to rise through.
      for (let j = 0; j < 4; j++) {
        const h = 0.013 - 0.077 * j,
          d = 0.209 + j * 0.013,
          a = 0.323 + j * 0.018;
        const p = (angle, y, dr = 0) => [s * (a + dr) * sin(angle), h + y, (d + dr) * cos(angle)];
        const u = p(0.818, 0),
          v = p(1.539, 0.009, 0.011),
          w = p(2.571, 0.003);
        const l = p(0.748, -0.074, 0.016),
          m = p(1.57, -0.137, 0.037),
          n = p(2.683, -0.091, 0.023);
        f.face(j === 2 ? q.lac : glass, [u, v, m, l]);
        f.face(j === 2 ? ebony : coal, [v, w, n, m]);
        seam(f, j === 0 || j === 3 ? q.warm : steel, 0.012, l, m, n);
        f.rock(brass, ...p(1.132, -0.044, 0.044), 0.024, 0.028, 0.026);
      }
      f.hoop(brass, s * 0.266, 0.061, -0.14, 0.064, 0.01, 0.263, 0.91 * s, 0, 14);
      f.box(cord, s * 0.243, -0.034, -0.169, 0.139, 0.167, 0.099, 0, 0.641 * s, -0.091 * s);
    }
    f.box(bronze, 0, 0.013, 0.272, 0.157, 0.135, 0.063, 0, 0, 0.785);
    f.box(q.warm, 0, 0.013, 0.297, 0.129, 0.115, 0.037, 0, 0, 0.785);
    lozenge(f, glass, q.lac, 0, 0.012, 0.317, 0.07, 0.079);
    f.rock(q.glow, 0, 0.012, 0.354, 0.036, 0.063, 0.038);
    return f;
  }

  function leg(root, d, q) {
    const f = new Form(),
      g = new Form(),
      h = new Form();
    lantern(
      f,
      q.sash,
      [
        [-0.521, 0.111, 0.113],
        [-0.473, 0.112, 0.139, 0.014],
        [-0.392, 0.116, 0.133, 0.016],
        [-0.314, 0.128, 0.147, 0.016],
        [-0.159, 0.144, 0.179, 0.003],
        [-0.066, 0.15, 0.184],
        [0.048, 0.093, 0.112],
      ],
      16,
    );
    for (const [i, r] of [0.132, 0.136, 0.147].entries()) {
      const y = -0.457 + i * 0.082;
      lantern(f, i === 2 ? cord : black, [
        [y, r, 0.156],
        [y + 0.011, r + 0.004, 0.161],
        [y + 0.059, r, 0.159],
      ]);
      f.box(i === 0 ? steel : bronze, d * r, y + 0.034, 0.016, 0.036, 0.061, 0.182, 0, 0, -0.032 * d);
    }
    f.rock(lacquer(q.velvet), 0, -0.33, 0.132, 0.234, 0.232, 0.071, 0.137, 0.026, 0.782);
    seam(f, steel, 0.012, [-0.096, -0.298, 0.161], [0, -0.336, 0.191], [0.096, -0.308, 0.159]);
    // Leg axes are shared with the analytic linkage. The knee cap sits
    // on the shin and the leg roll is relieved behind it.
    lantern(
      g,
      black,
      [
        [-0.528, 0.098, 0.097],
        [-0.476, 0.088, 0.103],
        [-0.347, 0.114, 0.126, -0.022],
        [-0.208, 0.13, 0.153, -0.019],
        [-0.111, 0.122, 0.137],
        [0, 0.107, 0.116],
        [0.06, 0.068, 0.087],
      ],
      14,
    );
    lantern(
      g,
      glass,
      [
        [-0.49, 0.117, 0.111, 0.011],
        [-0.454, 0.111, 0.127, 0.017],
        [-0.377, 0.104, 0.128, 0.023],
        [-0.264, 0.14, 0.158, 0.011],
        [-0.167, 0.138, 0.164],
        [-0.097, 0.142, 0.144],
        [-0.062, 0.136, 0.144],
      ],
      14,
    );
    for (const [y, w, t] of [
      [-0.481, 0.117, 0.128],
      [-0.404, 0.111, 0.141],
      [-0.136, 0.139, 0.16],
    ]) {
      lantern(g, t > 0.149 ? q.warm : bronze, [
        [y, w, t],
        [y + 0.006, w + 0.009, t + 0.008],
        [y + 0.026, w + 0.01, t + 0.006],
        [y + 0.031, w, t],
      ]);
    }
    g.rod(coal, 0, 0, 0.021, 0.226, 0.27, 0.226, 0, 0, pi / 2);
    g.rod(q.warm, 0.132 * d, 0.008, 0.021, 0.133, 0.047, 0.133, 0, 0, pi / 2);
    g.rock(bronze, 0, -0.019, 0.141, 0.297, 0.316, 0.188, 0.14, 0.038 * d, -0.063 * d);
    lozenge(g, steel, q.lac, 0, -0.008, 0.197, 0.127, 0.167, 0.139 * d);
    lozenge(g, q.warm, q.bright, 0, 0, 0.26, 0.041, 0.072, 0.128 * d);
    for (const s of sides) {
      const p = (x, y, z) => [s * x, y, z];
      g.face(steel, [
        p(0.126, -0.133, 0.11),
        p(0.034, -0.192, 0.18),
        p(0.001, -0.419, 0.153),
        p(0.098, -0.249, 0.123),
      ]);
      g.sweep(
        q.warm,
        [
          [...p(0.123, -0.114, 0.132), 0.012],
          [...p(0.033, -0.193, 0.18), 0.009],
          [...p(0.006, -0.363, 0.16), 0.003],
        ],
        5,
      );
      pin(g, brass, ...p(0.09, -0.169, 0.149), 0.016);
      g.box(cord, 0.128 * s, -0.277, -0.05, 0.024, 0.073, 0.136, 0.23, 0, 0);
    }
    // Two welt planes, curled toe, overlapping lames. The solver uses
    // the hull of these actual vertices including the copper toe cap.
    h.box(black, 0, -0.118, 0.037, 0.227, 0.077, 0.356);
    h.box(cord, 0, -0.108, 0.223, 0.207, 0.072, 0.166, -0.082);
    h.box(black, 0, -0.149, -0.071, 0.212, 0.038, 0.137);
    h.rock(black, 0, -0.031, 0.009, 0.264, 0.295, 0.312, 0.103);
    for (let j = -2; j <= 3; j++) h.box(coal, 0, -0.152, j * 0.061 + 0.049, 0.221 - 0.003 * j, 0.019, 0.036);
    for (let j = 0; j < 5; j++) {
      const z = 0.033 + 0.056 * j,
        y = 0.023 - 0.021 * j,
        w = 0.247 - 0.011 * j;
      const m = j === 0 ? q.warm : j === 4 ? bronze : glass;
      h.box(m, 0, y - 0.037, z, w, 0.119, 0.111, 0.268, 0, 0);
      h.box(j === 4 ? q.bright : steel, 0, y + 0.009, z + 0.043, w + 0.004, 0.021, 0.018, 0.268);
      for (const s of sides)
        h.rod(q.warm, s * w * 0.494, y - 0.028, z + 0.026, 0.028, 0.014, 0.028, 0, 0, pi / 2);
    }
    h.rock(steel, 0, -0.084, 0.311, 0.181, 0.12, 0.162, -0.06);
    h.sweep(
      q.warm,
      [
        [0, -0.036, 0.318, 0.031],
        [0, -0.051, 0.367, 0.019],
        [0, -0.063, 0.391, 0.003],
      ],
      5,
    );
    return {
      d,
      upper: joint(root, "腿甲", 0, 0, 0, fit(f, 0.778, bones.thigh / 0.534, 0.867)),
      lower: joint(root, "覆膝", 0, 0, 0, fit(g, 0.784, bones.shin / 0.527, 0.853)),
      foot: joint(root, "钢靴", 0, 0, 0, fit(h, 0.801, 0.935, 0.886)),
    };
  }

  function arm(root, d, q) {
    const shoulder = new Form(),
      f = new Form(),
      g = new Form(),
      h = new Form();
    shoulder.orb(glass, 0.032 * d, 0.006, 0, 0.511, 0.428, 0.464);
    for (let j = 0; j < 4; j++) {
      const x = d * (0.039 + j * 0.039),
        y = -0.124 + j * 0.068,
        r = 0.216 + 0.014 * j;
      const roll = d * (0.039 + j * 0.084);
      shoulder.turn(
        j === 1 ? q.lac : coal,
        x,
        y,
        -0.02,
        [
          [0, r],
          [0.041, r - 0.005],
          [0.076, r * 0.902],
          [0.12, r * 0.828],
          [0.156, r * 0.622],
          [0.2, 0],
        ],
        0.926,
        13,
        0,
        0,
        roll,
      );
      shoulder.turn(
        j % 2 === 0 ? q.warm : steel,
        x,
        y,
        -0.02,
        [
          [0, r - 0.003],
          [0.007, r + 0.008],
          [0.021, r + 0.006],
          [0.032, r - 0.002],
        ],
        0.926,
        13,
        0,
        0,
        roll,
      );
    }
    for (let j = 0; j < 3; j++) {
      const u = (0.219 - 0.076 * j) * d;
      const point = (x, y, z) => [u + x * d, y, z - 0.068 * j];
      const edge = point(0.149, 0.29 + 0.049 * j, -0.162);
      const b = point(-0.014, 0.109, 0.041),
        c = point(0.119, 0.147, 0.071),
        e = point(0.161, 0.111, -0.047);
      shoulder.face(bronze, [edge, b, c]);
      shoulder.face(steel, [edge, c, e]);
      shoulder.face(glass, [edge, e, b]);
      shoulder.sweep(
        q.bright,
        [
          [...c, 0.017],
          [...edge, 0.002],
        ],
        5,
      );
      shoulder.rock(q.lac, ...point(0.12, 0.147, 0.064), 0.056, 0.082, 0.063, 0.517, 0, 0.187 * d);
    }
    seam(
      shoulder,
      bronze,
      0.018,
      [0.176 * d, -0.111, 0.173],
      [0.279 * d, -0.133, 0.034],
      [0.29 * d, -0.123, -0.132],
      [0.21 * d, -0.016, -0.221],
    );
    lantern(
      f,
      chain,
      [
        [-0.463, 0.094, 0.093],
        [-0.381, 0.103, 0.117],
        [-0.307, 0.127, 0.15, 0.014],
        [-0.126, 0.145, 0.159, 0.011],
        [-0.053, 0.152, 0.172],
        [0.044, 0.083, 0.106],
      ],
      13,
    );
    for (let j = 0; j < 3; j++) {
      const y = -0.388 + 0.073 * j,
        r = 0.127 + 0.014 * j;
      f.turn(
        j > 1 ? cord : glass,
        0,
        y,
        0,
        [
          [0, r],
          [0.014, r + 0.013],
          [0.043, r + 0.009],
          [0.081, r - 0.003],
        ],
        1.056,
        13,
      );
      f.hoop(j === 0 ? q.warm : steel, 0, y + 0.009, 0, r + 0.009, 0.009, pi * 0.5, 0, 0, 13);
    }
    g.rock(black, 0, 0.001, 0, 0.272, 0.259, 0.277);
    g.rock(steel, d * 0.083, 0, -0.048, 0.2, 0.243, 0.319, 0.121);
    g.rod(q.warm, d * 0.174, 0.003, -0.036, 0.147, 0.043, 0.147, 0, 0, pi * 0.5);
    g.rock(glass, d * 0.081, -0.013, -0.187, 0.164, 0.166, 0.268, 0.168);
    lantern(
      g,
      glass,
      [
        [-0.429, 0.086, 0.101],
        [-0.369, 0.095, 0.114],
        [-0.278, 0.125, 0.124],
        [-0.154, 0.137, 0.131],
        [-0.088, 0.131, 0.129],
        [-0.042, 0.107, 0.106],
      ],
      14,
    );
    for (let j = 0; j < 3; j++) {
      const y = -0.41 + 0.113 * j,
        r = 0.105 + 0.023 * j;
      g.turn(
        j === 2 ? bronze : steel,
        0,
        y,
        0,
        [
          [0, r],
          [0.009, r + 0.009],
          [0.03, r + 0.011],
          [0.044, r],
        ],
        1.04,
        13,
      );
      if (j !== 1) g.hoop(q.warm, 0, y + 0.031, 0, r + 0.008, 0.006, pi / 2, 0, 0, 13);
    }
    const a = [d * 0.131, -0.083, 0.089],
      b = [d * 0.108, -0.392, 0.02],
      c = [d * 0.169, -0.164, -0.011];
    g.face(q.lac, [a, c, b]);
    g.face(bronze, [[d * 0.127, -0.13, -0.092], b, c]);
    g.beam(q.bright, c, b, 0.018);
    for (let j = 0; j < 3; j++) pin(g, q.warm, d * (0.094 - 0.009 * j), -0.157 - 0.076 * j, 0.096);
    // Grip and blade share a single local Y axis. The fingers wrap the
    // oval haft and never need to be re-parented during recovery.
    h.orb(black, 0.043 * d, 0, -0.02, 0.161, 0.214, 0.172);
    h.box(glass, 0.101 * d, 0.007, -0.017, 0.055, 0.161, 0.142, 0.089, 0.29 * d, 0.111 * d);
    for (let j = 0; j < 4; j++) {
      const y = -0.071 + 0.043 * j;
      h.sweep(
        j % 2 === 0 ? steel : q.lac,
        [
          [0.066 * d, y, -0.027, 0.033],
          [0.048 * d, y, 0.037, 0.031],
          [-0.021 * d, y, 0.058, 0.024],
          [-0.061 * d, y, 0.026, 0.02],
          [-0.053 * d, y, -0.013, 0.019],
        ],
        7,
      );
      h.rock(bronze, 0.063 * d, y, 0.033, 0.032, 0.033, 0.039);
    }
    h.sweep(
      cord,
      [
        [d * 0.076, d * 0.067, -0.031, 0.043],
        [-0.023 * d, d * 0.087, -0.063, 0.029],
        [-0.064 * d, 0.038 * d, -0.033, 0.024],
      ],
      6,
    );
    return {
      d,
      upper: joint(root, "臂甲", 0, 0, 0, fit(f, 0.769, bones.upper / 0.456, 0.817)),
      lower: joint(root, "护腕", 0, 0, 0, fit(g, 0.743, bones.lower / 0.451, 0.846)),
      hand: joint(root, "指铠", 0, 0, 0, fit(h, 0.819, 0.914, 0.849)),
      pauldron: joint(root, "叠肩", 0, 0, 0, fit(shoulder, 0.687, 0.791, 0.811)),
    };
  }

  // The longitudinal origin is the midpoint between the two grips.
  // A short tongue along the spine overlaps the next pane at rest.
  const tang = 0.457,
    end = 2.447;
  function sabre(root, q) {
    const h = new Form(),
      rib = new Form();
    h.turn(
      coal,
      0,
      0,
      0,
      [
        [-0.493, 0],
        [-0.441, 0.059],
        [-0.317, 0.038],
        [0.287, 0.039],
        [0.338, 0.066],
        [0.39, 0.059],
        [0.432, 0.081],
        [0.464, 0],
      ],
      0.94,
      12,
    );
    h.turn(
      bronze,
      0,
      0,
      0,
      [
        [-0.502, 0],
        [-0.459, 0.057],
        [-0.447, 0.079],
        [-0.398, 0.078],
        [-0.362, 0.044],
        [-0.336, 0.038],
      ],
      1,
      11,
    );
    h.rod(q.warm, 0, -0.457, 0, 0.117, 0.033, 0.111);
    h.rock(q.lac, 0, -0.483, 0, 0.089, 0.106, 0.093, 0.071, 0.841);
    for (let j = 0; j < 18; j++)
      h.rod(j % 3 ? cord : q.warm, 0, -0.314 + j * 0.036, 0, 0.082, 0.022, 0.081, 0.11, 0, -0.21);
    for (const s of sides) {
      const p = (x, y, z) => [x * s, y, z];
      const left = p(0.081, 0.291, 0),
        prong = p(0.336, 0.521, 0),
        right = p(0.122, 0.405, 0);
      h.sweep(
        q.warm,
        [
          [0, 0.324, 0, 0.061],
          [...left, 0.057],
          [...p(0.217, 0.358, 0), 0.038],
          [...p(0.281, 0.468, 0), 0.027],
          [...prong, 0.005],
        ],
        8,
      );
      h.face(q.lac, [left, prong, right]);
      h.face(steel, [right, p(0.147, 0.622, 0), p(0.112, 0.582, 0.046)]);
      h.sweep(
        bronze,
        [
          [0, 0.406, 0.013, 0.044],
          [...p(0.088, 0.518, 0.038), 0.027],
          [...p(0.147, 0.622, 0), 0.003],
        ],
        5,
      );
      for (const z of sides) {
        h.rock(bronze, 0.087 * s, 0.352, 0.037 * z, 0.109, 0.164, 0.087, 0.04, 0.144, -0.614 * s);
        h.rock(q.glow, 0.108 * s, 0.354, 0.076 * z, 0.021, 0.039, 0.017);
        h.sweep(
          edge,
          [
            [...p(0.161, 0.334, 0.033 * z), 0.008],
            [...p(0.227, 0.381, 0.036 * z), 0.013],
            [...prong, 0.001],
          ],
          5,
        );
      }
      lozenge(h, q.bright, q.warm, 0, 0.392, 0.081 * s, 0.099, 0.166);
      h.rock(ebony, 0, 0.391, 0.11 * s, 0.103, 0.127, 0.039, 0, 0, 0.783);
      h.rock(q.glow, 0, 0.391, 0.13 * s, 0.046, 0.071, 0.031);
    }
    const handle = joint(root, "月牙隔手", 0, 0, 0, h);
    // The narrow light channel spans the gaps when the blade opens.
    rib.turn(
      q.glow,
      0,
      0,
      0,
      [
        [0, 0.015],
        [0.093, 0.027],
        [0.807, 0.021],
        [1, 0],
      ],
      0.571,
      6,
    );
    const seamLight = joint(handle, "引光丝", 0, tang, 0, rib);
    const panels = [];
    const line = (y) => 0.181 * y * y - 0.043 * y;
    const breaks = [0, 0.173, 0.378, 0.543, 0.739, 1];
    for (let j = 0; j < 5; j++) {
      const f = new Form(),
        start = breaks[j],
        endAt = breaks[j + 1];
      const h = (endAt - start) * (end - tang);
      const width = 0.152 - j * 0.011,
        r = j === 4 ? 0.003 : width * 0.885;
      const back = -width * 0.844;
      const narrow = j === 4;
      const m = line(start),
        n = line(endAt);
      const x0 = narrow ? n : n + r,
        x1 = narrow ? n : n - r * 0.802;
      const low = 0.013 + (j % 2) * 0.071,
        high = narrow ? h : h + (0.058 - (j % 2) * 0.037);
      const a = [m + width, low, 0],
        b = [m + back, -0.024, 0],
        c = [x0, high, 0],
        e = [x1, h - 0.032, 0];
      for (const s of sides) {
        const l0 = [m, low - 0.009, 0.047 * s],
          l1 = [n, h + 0.011, (narrow ? 0.002 : 0.038) * s];
        const a0 = [m + width * 0.737, low - 0.003, 0.021 * s],
          a1 = [n + r * 0.739, high - 0.006, 0.021 * s * (narrow ? 0.097 : 1)];
        f.face(pearl, [a, c, a1, a0]);
        f.face(j % 2 ? q.umber : edge, [a0, a1, l0]);
        f.face(j % 2 ? edge : steel, [a1, l1, l0]);
        f.face(steel, [l0, l1, b]);
        f.face(j % 2 ? glass : q.lac, [b, l1, e]);
        f.face(bronze, [a, l0, b]);
        f.face(coal, [e, l1, c]);
        seam(f, q.glow, 0.006, a0, a1);
        f.beam(gold, b, e, 0.017, 0.012);
        if (!narrow) {
          const w = 0.054 * s;
          const u = [m + 0.001, low + 0.071, w],
            v = [n - 0.011, h - 0.083, w];
          f.beam(bronze, u, v, 0.021, 0.009);
          f.beam(q.glow, [u[0], u[1], w * 1.124], [v[0], v[1], w * 1.124], 0.007);
          f.rock(q.bright, m, 0.118, w, 0.049, 0.09, 0.023);
        }
      }
      const pane = joint(handle, "刃镜" + (j + 1), 0, tang + start * (end - tang), 0, f);
      panels.push({ pane, start, pivot: line(start), y: pane.position.y });
    }
    // A drop of reflected light delineates the very end, even in edge view.
    const tip = joint(panels[4].pane, "锋端", line(1), end - panels[4].y, 0);
    return { handle, panels, tip, seamLight, drift: line(1), length: end };
  }

  function reverseLight(body, q) {
    // The blackened carrier stays on the spine. Three parts of the
    // mirror lift away from it as the corresponding brazier takes light.
    const f = new Form();
    for (const d of sides) {
      f.beam(steel, [0.146 * d, 0.188, 0.211], [0.086 * d, -0.186, 0.119], 0.089, 0.067);
      f.beam(bronze, [0.155 * d, 0.119, 0.117], [0.341 * d, -0.043, 0.064], 0.079, 0.039);
      f.sweep(q.warm, [
        [0.107 * d, 0.048, 0.146, 0.041],
        [0.433 * d, 0.081, 0.066, 0.019],
        [0.614 * d, 0.152, 0.004, 0.011],
      ]);
    }
    f.hoop(ebony, 0, 0, 0, 0.598, 0.048, 0, 0, 0, 47);
    f.hoop(q.warm, 0, 0, 0.037, 0.621, 0.013, 0, 0, 0, 47);
    f.hoop(bronze, 0, 0, -0.038, 0.551, 0.013, 0, 0, 0, 47);
    for (let i = 0; i < 45; i++) {
      const a = (i * tau) / 45;
      f.box(
        i % 3 ? q.warm : bronze,
        0.592 * sin(a),
        0.592 * cos(a),
        0.021,
        0.024,
        i % 3 ? 0.074 : 0.128,
        0.058,
        0,
        0,
        -a,
      );
    }
    f.rod(coal, 0, 0, 0.046, 0.399, 0.174, 0.399, pi / 2);
    f.hoop(brass, 0, 0, -0.042, 0.183, 0.033);
    f.hoop(steel, 0, 0, -0.042, 0.128, 0.013);
    f.rock(q.glow, 0, 0, -0.061, 0.163, 0.326, 0.162, 0, 0, 0.03);
    const carrier = joint(body, "背光骨架", 0, 0.706, -0.439, f);
    const axis = joint(carrier, "游针");
    const vanes = [];
    for (let i = 0; i < 15; i++) {
      const a = ((i - 7) * tau) / 15;
      const leaf = new Form();
      const chief = i % 5 === 2,
        u = chief ? 0.291 : 0.163 + 0.045 * cos(5 * a),
        w = chief ? 0.128 : 0.083;
      const peak = [0, u, 0],
        low = [0, -0.11, 0.004],
        ridge = [0, 0.059, 0.079];
      for (const d of sides) {
        const wide = [d * w, 0.029, 0.003],
          narrow = [d * w * 0.719, 0.018, -0.019],
          back = [0, 0.026, -0.059];
        leaf.face(d < 0 ? steel : q.lac, [low, wide, ridge]);
        leaf.face(d < 0 ? glass : q.umber, [wide, peak, ridge]);
        leaf.face(chief ? q.warm : steel, [wide, peak, back]);
        leaf.face(bronze, [wide, back, low]);
        leaf.sweep(
          chief ? q.bright : q.warm,
          [
            [...low, 0.006],
            [...wide, 0.014],
            [...peak, 0.003],
          ],
          5,
        );
        leaf.beam(q.glow, narrow, back, 0.013);
      }
      if (chief) {
        lozenge(leaf, pearl, q.glow, 0, 0.078, 0.085, 0.034, 0.108);
        seam(leaf, q.glow, 0.007, [0, -0.036, -0.036], [0, 0.034, -0.069], [0, 0.232, -0.016]);
        leaf.hoop(q.warm, 0, 0.069, 0.014, 0.147, 0.009, 0, 0, 0, 21);
      }
      const vane = joint(axis, "悬叶" + i, 0, 0, 0, leaf);
      // Viewer's left is the west station (i=2), then south and east.
      vanes.push({ a, vane, chief, station: [0, 1, 2][Math.floor(i / 5)] });
    }
    return { carrier, axis, vanes };
  }
  function build(actor, root, k) {
    const q = palette(k);
    const hip = joint(root, "束带", 0, 1.277, 0, fit(waist(q), 0.731, 1, 0.805));
    const body = joint(root, "镜铠", 0, 1.365, 0, fit(cuirass(q), 0.771, 1, 0.847));
    const head = joint(body, "断镜面", 0, 0.913, 0.032, fit(visor(q), 0.729, 0.779, 0.782));
    const arms = sides.map((d) => arm(root, d, q));
    const legs = sides.map((d) => leg(root, d, q));
    const rig = { q, k, hip, body, head, arms, legs, ...sabre(root, q), ...reverseLight(body, q) };
    const p = {
      ...Art.plates.palette([3, 1, 2][k], q.flare, 2),
      inlay: q.lac,
      trim: q.warm,
      gold: q.bright,
      dark: coal,
    };
    for (const { d, pauldron } of arms)
      Art.plates.pin(actor, pauldron, p, d, [0.069 * d, 0.013, 0.155], [-0.137, 0.364 * d, -0.09 * d], 0.534);
    Art.plates.pin(actor, body, p, 0, [0, 0.422, 0.259], [0.106, 0, 0.023], 0.718);
    for (const [part, v] of actor.userData.plates) v.node.name = ["西肩镜扣", "胸镜", "东肩镜扣"][part + 1];
    return rig;
  }
  return { build, bones };
})();
