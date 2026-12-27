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
  // Fold the metal over its raised spine. The ridge and the shorter foot
  // can follow different radii as the piece wraps behind the cap.
  function ridge(f, d, edge, steel, path) {
    let row;
    for (const [y, z, w, by, bz] of path) {
      const next = [
        [0, y, z],
        [d * w * 0.64, y + (by - y) * 0.34, z + (bz - z) * 0.34],
        [d * w, by, bz],
      ];
      if (row)
        for (let i = 0; i < 2; i++) {
          const pts = [row[i], row[i + 1], next[i + 1], next[i]];
          if (d < 0) [pts[0], pts[2]] = [pts[2], pts[0]];
          f.face(i ? steel : edge, pts);
        }
      row = next;
    }
  }
  // Fold two solid faces around each leaf vein. The upper facet
  // catches the sky while the underside remains in shade.
  function leaf(f, c, b, foot, outer, inner, cap, vein) {
    pair(f, c, foot, outer, vein);
    pair(f, c, outer, cap, vein);
    pair(f, b, foot, vein, inner);
    pair(f, b, inner, vein, cap);
  }
  function alder(f, p, d) {
    const r = (x, y, z) => [x * d, y, z];
    const bark = Art.verdigris(0x634331),
      leafage = Art.verdigris(0x81713b),
      shade = alloy(0x424b34);
    ridge(f, d, p.edge, bark, [
      [-0.153, 0.208, 0.003, -0.154, 0.183],
      [-0.047, 0.266, 0.031, -0.047, 0.23],
      [0.042, 0.282, 0.016, 0.042, 0.234],
      [0.127, 0.236, 0.032, 0.109, 0.185],
      [0.219, 0.143, 0.022, 0.177, 0.094],
      [0.257, 0.007, 0.011, 0.209, 0.018],
      [0.151, -0.168, 0.003, 0.13, -0.135],
    ]);
    // A raised vein follows each eye and carries a thin etched cheek.
    leaf(
      f,
      leafage,
      shade,
      r(0.008, 0.095, 0.231),
      r(0.088, 0.147, 0.19),
      r(0.094, 0.078, 0.214),
      r(0.162, 0.113, 0.098),
      r(0.098, 0.115, 0.209),
    );
    line(f, p.edge, 0.0043, r(0.021, 0.104, 0.229), r(0.098, 0.115, 0.21), r(0.161, 0.113, 0.099));
    leaf(
      f,
      p.steel,
      leafage,
      r(0.041, -0.182, 0.161),
      r(0.152, -0.096, 0.124),
      r(0.08, -0.1, 0.183),
      r(0.164, 0.021, 0.122),
      r(0.12, -0.066, 0.168),
    );
    line(f, p.edge, 0.004, r(0.041, -0.182, 0.167), r(0.12, -0.066, 0.168), r(0.164, 0.021, 0.12));
    // The two tips sit low against the domed skull. Each stem meets a
    // temple rivet, with the small branch behind the edge of the mask.
    const a = (x, y, z, w) => [d * x, y, z, w];
    const off = d > 0 ? 0.023 : 0;
    f.sweep(
      bark,
      [
        a(0.143, 0.048, 0.049, 0.021),
        a(0.187, 0.126, 0.002, 0.023),
        a(0.146, 0.204, -0.096, 0.017),
        a(0.139, 0.268, -0.136, 0.011),
        a(0.087, 0.328 + off, -0.185, 0.002),
      ],
      6,
    );
    f.sweep(
      old,
      [a(0.149, 0.203, -0.096, 0.013), a(0.193, 0.249, -0.129, 0.008), a(0.216, 0.289, -0.132, 0.001)],
      5,
    );
    f.sweep(
      bark,
      [a(0.182, 0.123, 0.002, 0.012), a(0.21, 0.167, -0.006, 0.009), a(0.216, 0.219, 0.034, 0.001)],
      5,
    );
    leaf(
      f,
      shade,
      leafage,
      r(0.164, 0.153, -0.042),
      r(0.205, 0.187, 0.021),
      r(0.171, 0.223, -0.107),
      r(0.197, 0.254, -0.093),
      r(0.202, 0.208, -0.058),
    );
    leaf(
      f,
      leafage,
      shade,
      r(0.142, 0.251, -0.126),
      r(0.126, 0.244, -0.063),
      r(0.067, 0.259, -0.153),
      r(0.049, 0.301, -0.11),
      r(0.109, 0.279, -0.112),
    );
    leaf(
      f,
      p.edge,
      bark,
      r(0.181, 0.097, 0.011),
      r(0.195, 0.129, 0.109),
      r(0.172, 0.155, 0.062),
      r(0.152, 0.192, 0.108),
      r(0.186, 0.147, 0.088),
    );

    // A last folded leaf fastens over the side of the nape guard.
    const stem = r(0.18, 0.041, 0.045),
      vein = r(0.197, -0.017, -0.039),
      tip = r(0.154, -0.069, -0.154);
    leaf(f, shade, leafage, stem, r(0.193, 0.017, -0.076), r(0.189, -0.055, -0.044), tip, vein);
    line(f, p.edge, 0.0043, stem, vein, tip);
    pair(f, bark, r(0.175, -0.061, -0.036), r(0.184, -0.079, -0.099), vein);
  }
  const shackle = new T.TorusGeometry(1, 0.21, 4, 8);
  function furnace(f, p, d) {
    const r = (x, y, z) => [d * x, y, z],
      cast = Art.verdigris(0x4b3029);
    ridge(f, d, cast, iron, [
      [-0.176, 0.197, 0.015, -0.177, 0.167],
      [-0.027, 0.268, 0.027, -0.031, 0.219],
      [0.056, 0.277, 0.027, 0.052, 0.206],
      [0.143, 0.212, 0.074, 0.128, 0.157],
      [0.238, 0.158, 0.081, 0.173, 0.069],
      [0.284, 0.076, 0.079, 0.19, 0.026],
      [0.257, -0.095, 0.059, 0.153, -0.098],
      [0.181, -0.212, 0.053, 0.087, -0.154],
      [0.02, -0.202, 0.019, 0.033, -0.167],
    ]);
    line(
      f,
      old,
      0.006,
      r(0.013, 0.134, 0.226),
      r(0.037, 0.219, 0.152),
      r(0.038, 0.264, 0.066),
      r(0.031, 0.236, -0.091),
      r(0.024, 0.155, -0.192),
    );
    // The split comb and forward cheek flange echo the ribbed axe head.
    for (let i = 0; i < 3; i++) {
      const u = 0.047 - i * 0.048;
      const a = r(0.031, 0.252, u),
        b = r(0.076, 0.181, u),
        v = r(0.069, 0.221, u - 0.064);
      f.face(cast, d > 0 ? [a, b, v] : [a, v, b]);
      f.face(old, d > 0 ? [a, v, r(0.024, 0.252, u - 0.046)] : [a, r(0.024, 0.252, u - 0.046), v]);
    }
    pair(
      f,
      cast,
      r(0.017, 0.066, 0.272),
      r(0.134, 0.073, 0.2),
      r(0.162, 0.111, 0.126),
      r(0.071, 0.146, 0.197),
    );
    line(f, old, 0.009, r(0.018, 0.062, 0.272), r(0.11, 0.069, 0.239), r(0.17, 0.091, 0.112));
    leaf(
      f,
      cast,
      iron,
      r(0.116, -0.149, 0.168),
      r(0.176, -0.07, 0.13),
      r(0.11, -0.04, 0.203),
      r(0.182, 0.039, 0.091),
      r(0.15, -0.031, 0.176),
    );
    for (let i = 0; i < 2; i++) {
      f.turn(
        bronze,
        ...r(0.119 + i * 0.028, 0.001 - i * 0.069, 0.198 - i * 0.028),
        [
          [0, 0.01],
          [0.007, 0.01],
          [0.01, 0.001],
        ],
        1,
        5,
        0.69,
        0,
        -d * 0.85,
      );
    }
    // Each link shares the chain axis with its neighbours, twisted
    // a quarter turn. The pitch leaves the two inner edges touching.
    const lean = (-2 * pi) / 3;
    const pitch = 2 * 0.031 * (1 - shackle.parameters.tube);
    for (let i = 0; i < 5; i++) {
      const y = 0.037 + i * pitch * cos(lean),
        z = 0.028 + i * pitch * sin(lean);
      f.mesh(
        shackle,
        i % 2 ? old : bronze,
        d * 0.1963,
        y,
        z,
        0.015,
        0.031,
        0.02,
        lean,
        (d * (i % 2 ? 1 : -1) * pi) / 4,
      );
    }
    f.turn(
      bronze,
      ...r(0.148, -0.071, -0.155),
      [
        [-0.006, 0.023],
        [0.022, 0.02],
        [0.044, 0.016],
        [0.051, 0.001],
      ],
      1,
      6,
      0,
      0,
      (-d * pi) / 2,
    );
    // Small oxidised stays run below the vented brow.
    pair(f, iron, r(0.051, 0.083, 0.225), r(0.156, 0.119, 0.104), r(0.131, 0.147, 0.085));
  }
  function pages(f, p, d) {
    const r = (x, y, z) => [d * x, y, z],
      blue = Art.lacquer(0x253958),
      dark = alloy(0x3d4b5e);
    const silver = chased(0xbcc9cf);
    ridge(f, d, silver, p.steel, [
      [-0.226, 0.185, 0.002, -0.228, 0.161],
      [-0.037, 0.245, 0.014, -0.03, 0.208],
      [0.024, 0.268, 0.016, 0.023, 0.214],
      [0.132, 0.227, 0.031, 0.102, 0.169],
      [0.276, 0.106, 0.047, 0.226, 0.045],
      [0.331, -0.056, 0.044, 0.229, -0.056],
      [0.269, -0.168, 0.023, 0.169, -0.115],
      [0.103, -0.209, 0.009, 0.099, -0.17],
    ]);
    // A narrow lancet with a blue enamel reveal, folded over silver fins.
    const lancet = [
      r(0.181, 0.055, 0.065),
      r(0.122, 0.094, 0.188),
      r(0.078, 0.176, 0.165),
      r(0, 0.308, 0.044),
    ];
    const inner = [r(0.169, 0.053, 0.057), r(0.11, 0.083, 0.194), r(0.062, 0.169, 0.183), r(0, 0.275, 0.114)];
    for (let i = 0; i < 3; i++) pair(f, blue, inner[i], lancet[i], lancet[i + 1], inner[i + 1]);
    line(f, silver, 0.008, ...lancet);
    line(f, p.edge, 0.004, ...inner);
    line(f, dark, 0.008, r(0.085, -0.18, 0.166), r(0.118, -0.02, 0.203), r(0.152, 0.035, 0.149));
    line(f, silver, 0.004, r(0.088, -0.18, 0.167), r(0.123, -0.02, 0.205), r(0.155, 0.035, 0.148));
    for (let i = 0; i < 3; i++) {
      const h = 0.04 + 0.056 * i;
      const root = r(0.181 - 0.009 * i, h, 0.064 - 0.036 * i);
      const tip = r(0.173 - 0.049 * i, h + 0.119 + 0.024 * i, -0.254 - 0.01 * i);
      const spine = r(0.205 - 0.034 * i, h + 0.093, -0.113);
      const lo = r(0.169 - 0.034 * i, h + 0.025, -0.156);
      const hi = r(0.156 - 0.034 * i, h + 0.143, -0.058);
      leaf(f, i % 2 ? p.edge : p.steel, dark, root, hi, lo, tip, spine);
      line(f, silver, 0.0043, root, spine, tip);
      line(f, blue, 0.0042, root, lo, tip);
      line(f, dark, 0.003, spine, hi);
    }
    // An engraved silver border returns under the temple. The separate
    // blue tongue darkens in the shadow cast by the folded vanes.
    const stem = r(0.176, 0.045, 0.051),
      base = r(0.129, -0.102, -0.19),
      mid = r(0.19, -0.025, -0.074);
    leaf(f, blue, dark, stem, r(0.158, -0.005, -0.132), r(0.191, -0.057, -0.066), base, mid);
    line(f, silver, 0.0039, stem, mid, base);
    line(f, p.edge, 0.0057, r(0.175, 0.045, 0.065), r(0.186, 0.107, 0.004), r(0.137, 0.167, -0.059));
    for (let i = 0; i < 3; i++) {
      const u = 0.056 * i;
      line(
        f,
        silver,
        0.0033,
        r(0.188 - 0.038 * i, 0.071 + u, 0.016 - 0.028 * i),
        r(0.202 - 0.034 * i, 0.129 + u, -0.103),
      );
    }
  }
  function helm(f, p) {
    const z = p.zone;
    f.turn(
      soot,
      0,
      0,
      -0.011,
      [
        [-0.211, 0.112],
        [-0.11, 0.156],
        [0.012, 0.173],
        [0.087, 0.159],
      ],
      1.086,
      12,
    );
    const dome = [
      [
        [-0.167, 0.131],
        [-0.038, 0.158],
        [0.046, 0.179],
        [0.107, 0.169],
        [0.171, 0.128],
        [0.224, 0.061],
        [0.239, 0.005],
      ],
      [
        [-0.157, 0.151],
        [-0.074, 0.164],
        [0.047, 0.179],
        [0.137, 0.168],
        [0.188, 0.135],
        [0.206, 0.09],
        [0.21, 0.001],
      ],
      [
        [-0.174, 0.134],
        [-0.111, 0.161],
        [0.052, 0.174],
        [0.141, 0.153],
        [0.209, 0.108],
        [0.263, 0.047],
        [0.282, 0.002],
      ],
    ];
    f.turn(p.steel, 0, 0, -0.021, dome[z], 1.097, 14);
    for (const d of sides) {
      Art.belfry.visor(f, p, d);
      if (z === 0) alder(f, p, d);
      else if (z === 1) furnace(f, p, d);
      else pages(f, p, d);
    }
    // The same tear-shaped enamel in a brass setting identifies the order.
    const [y, z0, pitch] = [
      [0.099, 0.254, 0.55],
      [0.107, 0.245, 0.747],
      [0.128, 0.227, 0.455],
    ][z];
    const drop = [
      [0, -0.035],
      [0.027, 0],
      [0, 0.041],
      [-0.027, 0],
    ];
    const inset = drop.map(([x, h]) => [x * 0.53, y + h * 0.52, z0 - h * pitch * 0.52 + 0.01]);
    const edge = drop.map(([x, h]) => [x, y + h, z0 - h * pitch - 0.004]);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      f.face(p.edge, [edge[j], edge[k], inset[k], inset[j]]);
    }
    f.face(lit(p.gem), inset);
  }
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
  // The shoulders carry the scarf. Its folds run up to the paired
  // suspension points and sag under the chains at the front, leaving
  // room for the flared mail below the hinged visor.
  function scarf(f, p) {
    const n = 32,
      z = p.zone;
    const paint = hide(p.cloth),
      cord = hide([0x887653, 0x975533, 0x5e6480][z]);
    const chain = Art.links([0x302e24, 0x3c302c, 0x343540][z]);
    const throat = [
      [1.801, 0.153, 0.158, 0.29],
      [1.898, 0.118, 0.119, 0.41],
      [1.943, 0.096, 0.107, 0.79],
      [1.976, 0.088, 0.097, 0.91],
      [1.992, 0.084, 0.092, 0.72],
      [2.027, 0.079, 0.087, 0.54],
      [2.072, 0.076, 0.079, 0.25],
      [2.123, 0.071, 0.076, 0.21],
    ];
    const folds = [
      // height, width, depth, shade in the crease, weight at breast
      [1.728, 0.201, 0.195, 0.326, 0.073],
      [1.762, 0.225, 0.222, 0.511, 0.083],
      [1.805, 0.257, 0.241, 0.873, 0.105],
      [1.816, 0.258, 0.253, 1.186, 0.114],
      [1.824, 0.253, 0.253, 0.796, 0.115],
      [1.829, 0.245, 0.238, 0.436, 0.112],
      [1.837, 0.231, 0.214, 0.544, 0.109],
      [1.847, 0.225, 0.232, 1.038, 0.104],
      [1.856, 0.219, 0.235, 1.331, 0.101],
      [1.863, 0.204, 0.226, 1.088, 0.097],
      [1.868, 0.193, 0.204, 0.548, 0.095],
      [1.871, 0.187, 0.198, 0.396, 0.09],
      [1.876, 0.184, 0.209, 0.934, 0.084],
      [1.883, 0.18, 0.213, 1.418, 0.079],
      [1.894, 0.167, 0.198, 0.973, 0.073],
      [1.904, 0.163, 0.173, 0.49, 0.067],
      [1.909, 0.151, 0.169, 0.341, 0.061],
      [1.916, 0.158, 0.177, 1.101, 0.049],
      [1.923, 0.148, 0.163, 1.214, 0.037],
      [1.926, 0.133, 0.142, 0.683, 0.029],
      [1.932, 0.127, 0.139, 0.464, 0.018],
      [1.941, 0.126, 0.141, 1.113, 0.014],
      [1.946, 0.12, 0.134, 1.313, 0.013],
      [1.948, 0.103, 0.116, 0.648, 0.013],
      [1.936, 0.09, 0.094, 0.263, 0.013],
    ];
    function roll(paint, rows, fold) {
      const b = f.start(paint),
        k = b.p.length / 3;
      const rings = rows.map(([y, w, d, shade, drag], j) =>
        Array.from({ length: n }, (_, i) => {
          const a = (i * tau) / n;
          const x = sin(a),
            c = cos(a),
            front = max(0, c);
          if (!fold) return new T.Vector3(w * x, y + 0.004 * sin(3 * a), 0.004 + c * d);
          const t = j / (rows.length - 1);
          // The upper turn tucks into the return on the right breast.
          const lean = 0.017 * sin(a - 0.318) * sin(j * 0.194 + 0.23);
          const wrinkle = sin(7 * a + 0.36 * j) * 0.0034 + sin(4 * a - 0.24 * j) * 0.0046;
          const crossed = front * front * (0.47 + 0.53 * front);
          const draw = 0.016 * x * front * sin(j * 0.291 + 0.23 * z);
          const reach = 1 + 0.014 * sin(3 * a - 0.127 * j) + 0.029 * sin(6 * a - 0.112 * j) * t;
          // Fold the back flat below the embroidered edge of the cloak.
          // Leave the front loose enough to bear the weight of the chain.
          const tuck = 1 - 0.309 * max(0, -c) * (1 - t * t * 0.582);
          return new T.Vector3(
            x * w * reach,
            y - drag * crossed + draw + lean + wrinkle * (0.67 + 0.33 * x),
            c * d * reach * tuck + 0.003 + crossed * (0.029 - 0.019 * t),
          );
        }),
      );
      const u = new T.Vector3(),
        v = new T.Vector3();
      for (let j = 0; j < rings.length; j++) {
        const row = rings[j];
        for (let i = 0; i <= n; i++) {
          const a = i % n;
          u.subVectors(row[(a + 1) % n], row[(a - 1 + n) % n]);
          v.subVectors(rings[min(rings.length - 1, j + 1)][a], rings[max(0, j - 1)][a]);
          f.vertex(b, row[a], u.cross(v).normalize(), (3 * i) / n, j * 0.041, rows[j][3]);
          if (!j || !i) continue;
          const r = k + j * (n + 1) + i;
          b.idx.push(r - n - 2, r - n - 1, r, r - n - 2, r, r - 1);
        }
      }
      return rings;
    }
    roll(chain, throat, false);
    const rows = roll(paint, folds, true);
    function hem(i, j, depth = 0.002) {
      const q = rows[j][(i + n) % n],
        a = (i * tau) / n;
      return [q.x + sin(a) * depth, q.y, q.z + cos(a) * depth];
    }
    for (const j of [3, 13, 22]) {
      const length = j === 3 ? 9 : j === 13 ? 8 : 11;
      const seam = [];
      for (let i = -length; i <= length; i++) seam.push([...hem(i, j), j === 3 ? 0.0041 : 0.0026]);
      f.sweep(j === 3 ? p.edge : cord, seam, 5);
    }
    // A pin passes through the rolled hem at each end of the sling.
    // The front setting distinguishes a leaf, a wheel and a compass.
    for (const s of sides) {
      const [x, y, h] = hem(s * 4, 8, 0.008);
      const at = (r, a, w) => [
        x + r * cos(a) * 0.821 + w * 0.56 * s,
        y + sin(a) * r,
        h - 0.56 * s * r * cos(a) + w * 0.821,
      ];
      const ring = (r, tube, w, material, parts = 12) => {
        const path = Array.from({ length: parts + 1 }, (_, i) => [...at(r, (tau * i) / parts, w), tube]);
        f.sweep(material, path, 5);
      };
      f.beam(old, [s * 0.188, 1.809, 0.152], [x, y, h], 0.014);
      ring(0.028, 0.006, 0.004, old);
      ring(0.022, 0.0037, 0.008, p.edge);
      const count = [3, 8, 4][z];
      for (let i = 0; i < count; i++) {
        const a = pi / 2 + (i * tau) / count,
          t = 0.031 + (z === 0 && i === 0 ? 0.011 : 0);
        const l = at(0.014, a - 0.354, 0.009),
          r = at(0.014, a + 0.354, 0.009);
        const tip = at(t, a, 0.012),
          knot = at(0.018, a, 0.018);
        f.face(p.edge, [l, tip, knot]);
        f.face(old, [tip, r, knot]);
      }
      f.rock(p.edge, ...at(0, 0, 0.008), 0.034, 0.042, 0.031);
      f.rock(lit(p.gem), ...at(0, 0, 0.022), 0.013, 0.018, 0.011);
    }
  }
  function livery(upper, p) {
    const f = new Form(),
      z = p.zone;
    scarf(f, p);
    for (const s of sides) {
      const point = (x, y, w) => [x * s, y, w];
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
  // AI can reacquire a sidestepping defender the instant the sweep
  // misses. Bring both hips and boots around from the committed cut,
  // leaving the simulation's facing and the next attack untouched.
  function stance(unit, t, lock) {
    if (!lock?.miss || unit.wind || !(unit.swing > 0) || unit.hp <= 0) return unit;
    const from = lock.wind.angle;
    const yaw = Math.atan2(sin(unit.angle - from), cos(unit.angle - from));
    const age = t - (lock.first ?? t);
    return { ...unit, angle: from + yaw * ease((age - 0.013) / 0.224) };
  }
  const ringing = (world) => world?.trail?.night?.waves.some((w) => !w.index && w.age - w.wind < 0.37);
  function lowerAxe(actor, upper, arm, u, waves, grip) {
    // Dip the axe outboard while the bell rises. It never crosses
    // the chest. The weapon arm stays free during a real melee hit.
    const w = waves?.find((w) => !w.index);
    if (!w || u.fall || u.wind || actor.userData.bind?.normal) return;
    const hit = u.reaction;
    const flinch = hit?.span > 0 ? ease((hit.span - hit.life) / 0.088) * ease(hit.life / 0.133) : 0;
    const k = ease(w.age / 0.501) * (1 - ease((w.age - w.wind - 0.312) / 0.485)) * (1 - 0.093 * flinch);
    if (k < 0.001) return;
    // The counterweight swings towards the advancing knee as the
    // axe turns. Open the elbow until the haft has tipped away.
    arm.upper.rotation.z -= k * (0.164 + 0.507 * (1 - k));
    arm.lower.rotation.x += 0.398 * k;
    // A stride or an arrow can put the free grip on either side of
    // 180 degrees from the lowered axe. Draw one arc outside the knee.
    carry(upper, arm, grip);
    bend.copy(grip).multiply(arm.weapon.quaternion).slerp(flank, k);
    bend.slerp(steer.copy(flank).slerp(turned, k), k);
    arm.weapon.quaternion.copy(grip).invert().multiply(bend);
    arm.fist.quaternion.copy(arm.weapon.quaternion);
    Art.motion.stopAtGround(actor, arm.lower, 0.028);
  }
  const bend = new T.Quaternion(),
    steer = new T.Quaternion();
  const flank = new T.Quaternion().setFromEuler(new T.Euler(-1.1, 0.241, 1.045));
  const turned = new T.Quaternion().setFromEuler(new T.Euler(-2.209, 0.239, -0.257));
  // Maximum elevation given the actual knee lengths and planted ankle
  // positions. During a close guard the pelvis also moves backward.
  function plant(data, body) {
    let sit = 0;
    if (data.footsteps) {
      const { state, soles } = data.footsteps;
      for (let i = 0; i < 2; i++) {
        const foot = soles[i];
        Art.footing.fit(state.feet[i], foot);
        const a = foot.leg.thigh.position;
        const dx = foot.target.x - a.x - body.position.x,
          dz = foot.target.z - a.z - body.position.z;
        const rise = Math.sqrt(max(0.0176, (foot.l1 + foot.l2 - 0.002) ** 2 - dx * dx - dz * dz));
        sit = max(sit, body.position.y + a.y - foot.target.y - rise);
      }
    }
    body.position.y -= sit;

    return sit;
  }
  // Clearing a lamp cancels a blow or a peal immediately. Only the
  // physical return of the arms and shoulders has a follow-through.
  // Recover the hips before the leg solve so both boots stay planted.
  function recover(actor, u, t, world) {
    const rig = actor.userData.knell;
    const action = u.wind || u.calling || actor.userData.bind || ringing(world);
    const at = rig.cancel;
    if (!at) return;
    at.weight = 0;
    if (action || u.hp <= 0 || u.fall > 0 || !(u.stun > 0 || u.breach > 0)) {
      at.time = null;
      if (!action) at.live = null;
      return;
    }
    if (at.time == null) {
      if (at.live == null || t < at.live || t - at.live > 0.157) return;
      at.time = t;
      at.live = null;
    }
    const elapsed = t - at.time;
    if (elapsed < 0 || elapsed >= 0.28) return;
    at.weight = 1 - ease(elapsed / 0.28);
    const upper = rig.arms[0].upper.parent;
    const shoulder = 1 - ease(elapsed / 0.174);
    upper.parent.position.lerp(at.hip, shoulder);
    upper.parent.quaternion.slerp(at.body, shoulder);
    plant(actor.userData, upper.parent);
    upper.position.lerp(at.chest, shoulder);
    upper.quaternion.slerp(at.tilt, shoulder);
  }
  function carry(upper, a, target) {
    return target
      .copy(upper.parent.quaternion)
      .multiply(upper.quaternion)
      .multiply(a.upper.quaternion)
      .multiply(a.lower.quaternion);
  }
  const pivot = new T.Quaternion(),
    neutral = new T.Quaternion();
  const rim = new T.Vector3(),
    out = new T.Vector3(),
    forward = new T.Vector3();
  // Allocate these local poses on the first wind-up. Nothing on the
  // actor is copied to the world or kept between passages.
  function snapshot(arms) {
    const q = () => new T.Quaternion(),
      v = () => new T.Vector3();
    return {
      live: null,
      time: null,
      weight: 0,
      cut: -1,
      hip: v(),
      body: q(),
      chest: v(),
      tilt: q(),
      head: q(),
      tongue: q(),
      arms: arms.map(() => ({ shoulder: q(), elbow: q(), wrist: q(), target: q(), finish: q() })),
    };
  }
  function momentum(actor, t, u, active) {
    const rig = actor.userData.knell;
    if (u.hp <= 0 || u.fall > 0 || (!active && !rig.cancel?.weight)) return 0;
    const at = (rig.cancel ??= snapshot(rig.arms));
    const upper = rig.arms[0].upper.parent;
    if (!at.weight) {
      at.time = null;
      at.live = t;
      at.cut = u.wind?.id ?? -1;
      at.hip.copy(upper.parent.position);
      at.body.copy(upper.parent.quaternion);
      at.chest.copy(upper.position);
      at.tilt.copy(upper.quaternion);
      at.head.copy(rig.head.quaternion);
      at.tongue.copy(rig.tongue.quaternion);
      for (let i = 0; i < 2; i++) {
        const arm = rig.arms[i],
          m = at.arms[i];
        m.shoulder.copy(arm.upper.quaternion);
        m.elbow.copy(arm.lower.quaternion);
        carry(upper, arm, m.wrist).multiply(arm.weapon.quaternion);
      }
      return 0;
    }
    rig.head.quaternion.slerp(at.head, at.weight);
    rig.tongue.quaternion.slerp(at.tongue, at.weight);
    for (let i = 0; i < 2; i++) {
      const arm = rig.arms[i],
        m = at.arms[i];
      carry(upper, arm, m.target).multiply(arm.weapon.quaternion);
      // When the released axe points almost directly down the shorter
      // arc can change sign as the chest recoils. Only choose it once.
      if (at.weight === 1) m.finish.copy(m.target);
      pivot.copy(m.finish).invert().premultiply(m.target).slerp(neutral, at.weight);
      m.target
        .copy(m.wrist)
        .slerp(m.finish, 1 - at.weight)
        .premultiply(pivot);
      if (!i && at.cut >= 0) {
        // Guide the long edge forward past the cheek as the shoulders
        // recoil from a close block.
        forward.set(0, 0, 1).applyQuaternion(upper.quaternion).applyQuaternion(upper.parent.quaternion);
        rim.set(0, 1, 0).applyQuaternion(m.target);
        out
          .copy(rim)
          .addScaledVector(forward, 2.287 * at.weight * (1 - at.weight))
          .normalize();
        m.target.premultiply(pivot.setFromUnitVectors(rim, out));
      }
      // A foreshortened thrust ends with the lower horn pointing
      // back at the pauldron. Keep the elbow forward until the heel
      // of the long bit has cleared the shoulder.
      const reach = !i && at.cut === 2 ? at.weight * (2 - at.weight) : at.weight;
      arm.upper.quaternion.slerp(m.shoulder, reach);
      arm.lower.quaternion.slerp(m.elbow, reach);
      carry(upper, arm, arm.weapon.quaternion).invert().multiply(m.target);
      arm.fist.quaternion.copy(arm.weapon.quaternion);
      Art.motion.stopAtGround(actor, arm.lower, 0.022);
    }
    return at.weight;
  }
  // If an arrow catches the warden during an axe bind, the free
  // shoulder reacts first. Ease the weapon arm into the same recoil
  // when it becomes free, keeping the hit and the aimed edge fixed.
  function recoil(actor, arm) {
    let hit = null,
      at = -1;
    const shoulder = new T.Quaternion(),
      forearm = new T.Quaternion(),
      grip = new T.Quaternion();
    return (u, t) => {
      if (!u.reaction || u.wind || u.stun > 0 || u.fall > 0 || u.hp <= 0) {
        hit = null;
        return;
      }
      if (u.swing > 0) {
        hit = u.reaction;
        at = t;
        shoulder.copy(arm.upper.quaternion);
        forearm.copy(arm.lower.quaternion);
        grip.copy(arm.weapon.quaternion);
      } else if (hit === u.reaction && t >= at && t - at < 0.052) {
        const k = 1 - ease((t - at) / 0.052);
        arm.upper.quaternion.slerp(shoulder, k);
        arm.lower.quaternion.slerp(forearm, k);
        arm.weapon.quaternion.slerp(grip, k);
        arm.fist.quaternion.copy(arm.weapon.quaternion);
        Art.motion.stopAtGround(actor, arm.lower, 0.023);
      }
    };
  }
  function dress(actor, p, upper, head, arms, legs) {
    livery(upper, p);
    const panels = sides.map((s) => gorget(p, upper, s));
    const tails = sides.map((s) => banner(upper, p, s));
    const a = arms[1],
      bell = a.weapon,
      tongue = bell.userData.tongue;
    actor.userData.knell = { bell, tongue, panels, tails, head, arms, legs };
    // The bell and axe detach at their last live grips. Take the pose
    // after the clapper, bell hand and weapon wrist have all been seated.
    const release = Art.bindSteel.handover(upper.parent, upper, head, arms);
    const deflect = recoil(actor, arms[0]);
    let trailing = 0;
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
      deflect(u, t);
      const active = u.wind || u.calling || actor.userData.bind || ringing(world);
      const cancel = momentum(actor, t, u, active);
      if (release(u, t, active || cancel)) {
        actor.rotation.y += trailing * (1 - ease(u.fall / 0.206));
        for (const arm of arms) arm.fist.quaternion.copy(arm.weapon.quaternion);
      } else if (u.hp > 0) {
        const yaw = actor.rotation.y - u.angle;
        trailing = Math.atan2(sin(yaw), cos(yaw));
      }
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
  return { palette, helm, hand, dress, drop, ringing, stance, recover, plant };
})();
