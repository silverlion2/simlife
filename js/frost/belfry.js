"use strict";
// Fitted steel for the bridge wardens. All three axe heads use the same
// shaft frame as melee contact. The wrist solver reads the outer bevel
// directly, so an added crest never extends the cutting distance.
Art.belfry = (() => {
  const { Form, pi, tau, alloy, chased, hide, lit } = Art;
  const { sin, cos, min, max, abs } = Math;
  const iron = alloy(0x3f424a),
    bright = alloy(0xd3d2c2),
    bronze = chased(0xa86b3b),
    brass = alloy(0xc59b65),
    leather = hide(0x472822),
    dark = alloy(0x211d25);
  const sides = [-1, 1];
  const wire = (f, c, r, ...v) =>
    f.sweep(
      c,
      v.map((a) => [...a, r]),
      5,
    );
  const cuff = (f, c, y, r, h, ratio = 1, n = 12, x = 0, z = 0) =>
    f.turn(
      c,
      x,
      y,
      z,
      [
        [-h * 0.5, r - 0.009],
        [-h * 0.265, r],
        [h * 0.245, r],
        [h * 0.5, r - 0.009],
      ],
      ratio,
      n,
    );
  function edge(f, rows, steel, gilt, d) {
    // Hollow-ground faces meeting at a thin silver edge. A second,
    // smaller bevel carries the light around the far side of the blade.
    const creases = [
      [0, 0],
      [0.069, 0.202],
      [0.108, 0.324],
      [0.23, 0.59],
      [0.326, 0.62],
      [0.371, 0.613],
      [0.64, 0.873],
      [0.85, 1],
      [1, 0.627],
    ];
    const material = [bright, steel, dark, steel, gilt, steel, chased(0x605556), iron];
    for (const side of sides) {
      let prev;
      for (const [y, l, r, w] of rows) {
        const row = creases.map(([u, a]) => [(l + (r - l) * u) * d, y, w * a * side * d]);
        if (prev) {
          for (let j = 0; j < row.length - 1; j++) {
            const p = [prev[j], prev[j + 1], row[j + 1], row[j]];
            f.face(material[j], side > 0 ? p : p.reverse());
          }
          const rim = [
            prev.at(-1),
            [...prev.at(-1).slice(0, 2), 0],
            [...row.at(-1).slice(0, 2), 0],
            row.at(-1),
          ];
          f.face(iron, side > 0 ? rim : rim.reverse());
        }
        prev = row;
      }
    }
  }
  function weapon(f, p) {
    const z = p.zone,
      gilt = [bronze, brass, bright][z],
      plate = chased([0x847762, 0x8e7064, 0x8c949a][z]);
    const d = z === 0 ? 1 : -1;
    const height = z === 0 ? 0.883 : z === 1 ? 0.982 : 0.948;
    const thick = z === 1 ? 1.094 : 1;
    f.turn(
      hide(0x42291e),
      0,
      0,
      0,
      [
        [-0.358, 0],
        [-0.34, 0.028],
        [-0.223, 0.031],
        [-0.115, 0.026],
        [0.103, 0.027],
        [0.274, 0.034],
        [height, 0.028],
        [height + 0.042, 0],
      ],
      1,
      16,
    );
    for (const y of [
      -0.31,
      -0.158,
      -0.137,
      0.134,
      0.155,
      0.267,
      height - 0.192,
      height - 0.161,
      height + 0.067,
    ])
      cuff(f, gilt, y, 0.043, 0.026);
    f.turn(
      plate,
      0,
      height,
      0,
      [
        [-0.171, 0.031],
        [-0.153, 0.041],
        [-0.132, 0.045],
        [-0.092, 0.047],
        [-0.087, 0.062],
        [0.059, 0.064],
        [0.084, 0.046],
        [0.111, 0.033],
        [0.231, 0],
      ],
      1.18,
      14,
    );
    f.turn(
      plate,
      0,
      -0.321,
      0,
      [
        [-0.096, 0.003],
        [-0.033, 0.041],
        [-0.021, 0.047],
        [-0.011, 0.046],
        [0.019, 0.031],
      ],
      1,
      10,
    );
    const coil = [];
    for (let i = 0; i <= 93; i++) {
      const a = (i * pi) / 6;
      coil.push([0.029 * sin(a), -0.121 + 0.002616 * i, 0.029 * cos(a), 0.0038]);
    }
    f.sweep(leather, coil, 4);
    for (const s of sides) {
      wire(
        f,
        brass,
        0.004,
        [0.012 * s, 0.171, 0.03],
        [s * 0.027, 0.343, 0.021],
        [s * 0.033, height - 0.192, 0.011],
      );
      f.sweep(
        dark,
        [
          [s * 0.021, 0.442, 0.013, 0.004],
          [s * 0.026, 0.516, 0.013, 0.005],
          [s * 0.028, height - 0.096, 0.023, 0.008],
        ],
        5,
      );
    }
    const profile = [
      [-0.345, -0.279, -0.276, 0.0012],
      [-0.313, -0.312, -0.267, 0.015],
      [-0.253, -0.344, -0.242, 0.021],
      [-0.19, -0.366, -0.212, 0.025],
      [-0.129, -0.382, -0.154, 0.029],
      [-0.079, -0.39, 0.018, 0.037],
      [-0.014, -0.393, 0.034, 0.041],
      [0.041, -0.389, 0.046, 0.04],
      [0.074, -0.381, 0.033, 0.037],
      [0.124, -0.368, -0.173, 0.033],
      [0.184, -0.349, -0.235, 0.026],
      [0.236, -0.322, -0.257, 0.019],
      [0.27, -0.298, -0.268, 0.013],
      [0.302, -0.273, -0.27, 0.001],
    ];
    const xScale = z === 2 ? 0.864 : 0.958;
    const rows = profile.map(([y, l, r, w]) => [
      height + y * (z === 1 ? 1.078 : 1),
      l * xScale,
      r * xScale,
      w * thick,
    ]);
    edge(f, rows, plate, gilt, d);
    for (const s of sides) {
      for (let j = 0; j < 3; j++)
        f.rock(gilt, d * (-0.088 - 0.028 * j), height - 0.006, 0.04 * s, 0.021, 0.021, 0.017);
      wire(
        f,
        gilt,
        0.0041,
        [-0.23 * d, height - 0.168, 0.025 * s],
        [-0.273 * d, height - 0.027, 0.035 * s],
        [-0.247 * d, height + 0.132, 0.029 * s],
      );
    }
    f.sweep(
      plate,
      [
        [0, height - 0.011, 0, 0.057],
        [d * 0.081, height + 0.013, 0, 0.046],
        [d * 0.175, height + 0.026, 0, 0.024],
        [d * 0.229, height + 0.019, 0, 0.001],
      ],
      7,
    );
    f.orb(gilt, 0, height, 0.068, 0.076, 0.084, 0.034);
    f.rock(p.edge, 0, height, 0.087, 0.039, 0.057, 0.021);
  }
  // Each component is cut in its own joint space by foeTailor. The
  // ridges, rivets, lames and hose therefore keep the same knee and
  // wrist clearance at every camera distance.
  function tasset(f, p, d) {
    const a = (u, i, added = 0) => {
      const t = i / 4;
      return [
        d * (0.074 + 0.021 * t + u * (0.227 - 0.021 * t)),
        1.074 - 0.302 * t - 0.086 * u * t,
        0.249 + 0.063 * t - 0.12 * u * u + added,
      ];
    };
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 5; j++) {
        const l = j / 5,
          r = (j + 1) / 5;
        const plate = [a(l, i), a(l, i + 1, 0.019), a(r, i + 1, 0.019), a(r, i)];
        f.face(p.steel, d > 0 ? plate : plate.reverse());
      }
      wire(
        f,
        i === 3 ? p.edge : iron,
        0.0065,
        a(0, i + 1, 0.018),
        a(0.36, i + 1, 0.018),
        a(0.72, i + 1, 0.018),
        a(1, i + 1, 0.018),
      );
      f.rock(brass, ...a(0.859, i, 0.012), 0.023, 0.026, 0.021);
    }
  }
  function greaves(foot, boot, thigh, p, d) {
    // Flaring, pointed shoe with four overlapping iron strips.
    const strip = [
      [-0.125, 0.084, -0.48],
      [-0.056, 0.119, -0.444],
      [0.031, 0.128, -0.418],
      [0.091, 0.129, -0.438],
      [0.174, 0.141, -0.466],
      [0.239, 0.128, -0.48],
      [0.299, 0.093, -0.509],
      [0.347, 0.057, -0.554],
      [0.409, 0.012, -0.574],
    ];
    const v = (i, u, lift = 0) => {
      const [z, w, y] = strip[i];
      return [u * w, -0.602 + (y + 0.602) * Math.sqrt(max(0, 1 - u * u)) + lift, z];
    };
    for (let i = 0; i < strip.length - 1; i++) {
      for (let j = 0; j < 8; j++) {
        const l = (j - 4) / 4,
          r = l + 0.25;
        fwd(foot, j === 3 ? iron : p.sabaton, v(i, l), v(i + 1, l, 0.013), v(i + 1, r, 0.013), v(i, r));
      }
      if (i > 1 && i < 7) {
        const outline = Array.from({ length: 9 }, (_, j) => v(i + 1, (j - 4) / 4, 0.013));
        wire(foot, i === 6 ? p.edge : brass, 0.006, ...outline);
      }
      if (i > 2) {
        for (const s of sides) {
          foot.rock(brass, ...v(i, s * 0.75, 0.018), 0.021, 0.014, 0.021);
          wire(foot, dark, 0.009, v(i, s), v(i + 1, s));
        }
      }
    }
    wire(foot, bright, 0.007, ...[2, 3, 4, 5, 6, 7, 8].map((i) => v(i, 0, 0.017)));
    cuff(boot, iron, -0.369, 0.108, 0.036, 1.16);
    for (const s of sides) {
      const shape = (x, y, z) => [s * x, y, z];
      const crown = shape(0.011, 0.133, 0.096),
        wing = shape(0.149, 0.042, 0.086),
        base = shape(0.11, -0.138, 0.103);
      const centre = shape(0, -0.029, 0.227),
        tip = shape(0.003, -0.229, 0.134);
      const panel = (a, b, c) => fwd(boot, p.steel, ...(s > 0 ? [a, b, c] : [c, b, a]));
      panel(centre, wing, crown);
      panel(centre, base, wing);
      panel(centre, tip, base);
      wire(boot, p.edge, 0.007, tip, base, wing, crown);
      boot.rock(brass, ...shape(0.101, -0.025, 0.139), 0.036, 0.037, 0.031);
      wire(
        boot,
        iron,
        0.008,
        shape(0.09, -0.133, 0.107),
        shape(0.041, -0.248, 0.116),
        shape(0.009, -0.412, 0.103),
      );
      wire(
        thigh,
        p.edge,
        0.006,
        shape(0.115, -0.11, 0.092),
        shape(0.079, -0.201, 0.146),
        shape(0.058, -0.333, 0.131),
      );
    }
    wire(boot, bright, 0.006, [0, 0.135, 0.096], [0, -0.029, 0.234], [0, -0.229, 0.134], [0, -0.417, 0.11]);
    cuff(thigh, leather, -0.255, 0.145, 0.052, 1.165);
    thigh.rock(brass, d * 0.135, -0.254, 0.062, 0.045, 0.063, 0.055);
  }
  // Triangulate nonplanar faces along one diagonal, keeping the
  // normals on the upper curve of a dished field plate.
  function fwd(f, c, a, b, r, h) {
    f.face(c, [a, b, r]);
    if (h) f.face(c, [a, r, h]);
  }
  function sleeve(f, fore, p, d) {
    cuff(f, p.steel, -0.177, 0.173, 0.074, 1.099);
    cuff(f, iron, -0.227, 0.158, 0.041, 1.1);
    cuff(f, brass, -0.242, 0.158, 0.016, 1.105);
    cuff(f, iron, -0.343, 0.11, 0.047, 1.089);
    for (let j = 0; j < 7; j++) {
      const a = 0.4 * j - 0.208;
      const point = (r, y) => [0.021 * d + d * r * sin(a), y, r * 1.217 * cos(a)];
      wire(
        f,
        j === 3 ? p.edge : iron,
        0.0085,
        point(0.193, -0.076),
        point(0.201, 0.013),
        point(0.169, 0.081),
        point(0.097, 0.139),
        point(0.027, 0.153),
      );
      f.rock(p.edge, ...point(0.214, -0.057), 0.022, 0.025, 0.024);
    }
    const mark = (x, y, z) => [d * x, y, z];
    for (let j = 0; j < 3; j++) {
      wire(
        f,
        p.edge,
        0.006,
        mark(0.116, -0.249, -0.073 + 0.048 * j),
        mark(0.138, -0.161, -0.074 + 0.041 * j),
        mark(0.162, -0.096, -0.047 + 0.019 * j),
      );
    }
    cuff(fore, dark, -0.064, 0.121, 0.047, 1.096);
    cuff(fore, bronze, -0.091, 0.129, 0.021, 1.081);
    cuff(fore, leather, -0.282, 0.109, 0.038, 1.151);
    for (let j = 0; j < 5; j++) {
      const a = 0.623 * j;
      const ridge = (r, y) => [d * r * sin(a), y, r * cos(a) * 1.126];
      wire(
        fore,
        j === 2 ? bright : iron,
        0.0067,
        ridge(0.091, -0.338),
        ridge(0.125, -0.166),
        ridge(0.132, -0.081),
      );
    }
    fore.rock(iron, d * 0.109, -0.019, 0.021, 0.104, 0.156, 0.15);
    fore.rock(brass, d * 0.147, -0.027, 0.021, 0.062, 0.067, 0.081);
    for (let i = 0; i < 3; i++)
      cuff(fore, i === 2 ? p.edge : p.steel, -0.312 - i * 0.023, 0.096 + i * 0.009, 0.027, 1.112);
  }
  return { weapon, greaves, sleeve, tasset };
})();
