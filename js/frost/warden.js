"use strict";
// The Keeper of Hours. Its brass escapement, pendulum, linked wrist and
// vanes share rigid joints. Only local matrices are animated each tick.
(() => {
  const { T, pi, tau, Form, alloy, lit, chased, lacquer, halo } = Art;
  const gilt = alloy(0xe8af59),
    sun = alloy(0xffdf96),
    umber = alloy(0x875326),
    ink = alloy(0x1d1930),
    graphite = alloy(0x383051),
    cloak = lacquer(0x332655),
    steel = alloy(0x8b84a5),
    pearl = alloy(0xece1c3),
    violet = lit(0xbc78ff),
    blue = lit(0x87f7ff),
    candle = lit(0xffe6a6);
  function joint(parent, f, x, y, z) {
    const obj = f ? f.bake() : new T.Group();
    parent.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  // Curved, folded metal sheets. The ridge is raised from the outlined
  // perimeter and carries alternating engraved inlays towards a sharp tip.
  function vane(f, points, paint, edge = gilt, relief = 0.098, bevel = 0.028) {
    let previous;
    const edges = [[], []];
    const rib = [];
    for (let j = 0; j < points.length; j++) {
      const [x, y, z, width] = points[j],
        p = points[Math.max(0, j - 1)],
        q = points[Math.min(points.length - 1, j + 1)];
      const k = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const profile = [-1, -0.76, 0, 0.76, 1].map((v) => [
        x - Math.sin(k) * width * v,
        y + Math.cos(k) * width * v,
        z + (1 - Math.abs(v)) * Math.min(relief, width * 0.81),
      ]);
      if (previous)
        for (let i = 0; i < 4; i++) {
          f.face(
            i === 0 || i === 3 ? edge : paint,
            [previous[i], profile[i], profile[i + 1], previous[i + 1]],
            undefined,
            [0.8, 0.92, i % 2 ? 1.15 : 0.91, 1],
          );
        }
      for (let i = 0; i < 2; i++) edges[i].push([...profile[i * 4], Math.min(bevel, width * 0.42)]);
      rib.push([...profile[2], Math.min(bevel * 0.6, width * 0.27)]);
      previous = profile;
    }
    if (bevel > 0) {
      for (const pts of edges) f.sweep(edge, pts, 4);
      f.sweep(edge, rib, 4);
    }
  }
  function star(f, x, y, z, r, tone, edge, bold = false) {
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.5,
        l = r * (i % 2 ? 0.76 : 1),
        width = r * (bold ? 0.32 : 0.2);
      const pt = (d, w = 0, dz = 0) => [
        x + Math.sin(a) * d + Math.cos(a) * w,
        y + Math.cos(a) * d - Math.sin(a) * w,
        z + dz,
      ];
      f.face(tone, [pt(0, 0, r * 0.17), pt(width * 0.3, width), pt(l)]);
      f.face(edge, [pt(0, 0, r * 0.17), pt(l), pt(width * 0.3, -width)]);
    }
  }
  function wheel(f, r, z, teeth, detail = true, band = gilt) {
    f.hoop(umber, 0, 0, z - 0.025, r, r * 0.074, 0, 0, 0, teeth * 2);
    f.hoop(band, 0, 0, z, r * 0.94, r * 0.035, 0, 0, 0, teeth * 2);
    if (detail) f.hoop(sun, 0, 0, z + 0.02, r * 1.042, r * 0.013, 0, 0, 0, teeth * 2);
    for (let i = 0; i < teeth; i++) {
      const a = (i * tau) / teeth;
      const at = (d, w = 0) => [Math.sin(a) * d + Math.cos(a) * w, Math.cos(a) * d - Math.sin(a) * w, z];
      const [x, y] = at(r * 1.047);
      f.box(band, x, y, z, (r * 2.68) / teeth, r * 0.146, r * 0.092, 0, 0, -a);
      if (i % 3 === 0) {
        f.beam(band, at(r * 0.24), at(r * 0.96), r * 0.075, r * 0.039);
        if (detail) f.beam(sun, at(r * 0.68), at(r * 0.93, r * 0.16), r * 0.026);
      }
    }
    f.hoop(umber, 0, 0, z, r * 0.222, r * 0.039);
    f.rod(ink, 0, 0, z, r * 0.41, r * 0.1, r * 0.41, pi / 2);
    f.rock(candle, 0, 0, z + r * 0.08, r * 0.24, r * 0.23, r * 0.18);
  }
  function dial(parent, mini) {
    const arm = new Form();
    const d = mini ? 0.93 : 1.76;
    for (const [r, w, mat] of [
      [1, 0.05, umber],
      [1, 0.027, sun],
      [0.944, 0.013, violet],
      [0.895, 0.019, gilt],
      [0.77, 0.041, ink],
      [0.77, 0.026, gilt],
    ])
      arm.hoop(mat, 0, 0, r === 1 && mat === sun ? 0.043 : 0, d * r, d * w, 0, 0, 0, 84);
    for (let i = 0; i < 60; i++) {
      const a = (tau * i) / 60;
      const pt = (r, off = 0, z = 0) => [
        d * (r * Math.sin(a) + off * Math.cos(a)),
        d * (r * Math.cos(a) - off * Math.sin(a)),
        z,
      ];
      const cardinal = i % 5 === 0;
      if (cardinal) {
        arm.face(gilt, [pt(0.8), pt(0.99, -0.065), pt(1.18), pt(0.99, 0.065)]);
        arm.face(umber, [pt(0.85), pt(0.99, -0.04), pt(1.15), pt(0.99, 0, 0.084)]);
        arm.face(sun, [pt(0.85), pt(0.99, 0.04), pt(1.15), pt(0.99, 0, 0.084)]);
        arm.rock(i % 15 === 0 ? blue : violet, ...pt(1, 0, 0.07), d * 0.093, d * 0.118, 0.105, 0, 0, -a);
        arm.beam(gilt, pt(0.776), pt(0.879, -0.107), d * 0.012);
        arm.beam(gilt, pt(0.776), pt(0.879, 0.107), d * 0.012);
        if (!mini) {
          arm.face(graphite, [pt(0.79, -0.164), pt(0.81, 0, 0.012), pt(0.5), pt(0.74, -0.164)]);
          arm.beam(sun, pt(0.779, -0.174), pt(0.506), 0.026);
        }
      } else {
        arm.beam(i % 2 ? candle : sun, pt(0.92), pt(0.874), d * 0.017, d * 0.03);
        arm.box(gilt, ...pt(0.77), d * 0.043, d * 0.072, d * 0.047, 0, 0, -a);
      }
    }
    return joint(parent, arm, 0, mini ? 0 : 0.41, mini ? -0.22 : -0.69);
  }
  function core(parent) {
    const f = new Form();
    f.turn(
      chased(0x393354),
      0,
      0,
      0,
      [
        [-0.84, 0.28],
        [-0.63, 0.39],
        [-0.3, 0.49],
        [0.24, 0.79],
        [0.54, 0.66],
        [0.57, 0.44],
      ],
      0.73,
      20,
    );
    for (let i = 0; i < 4; i++) {
      const y = -0.83 + 0.145 * i;
      f.turn(
        i % 2 ? gilt : ink,
        0,
        y,
        0,
        [
          [0, 0.39 + i * 0.044],
          [0.076, 0.41 + i * 0.046],
          [0.108, 0.37 + i * 0.041],
        ],
        0.84,
        14,
      );
    }
    f.turn(
      gilt,
      0,
      0.53,
      0,
      [
        [0, 0.47],
        [0.08, 0.64],
        [0.164, 0.66],
        [0.19, 0.43],
      ],
      0.83,
      18,
    );
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const y = 0.36 - j * 0.205;
        vane(
          f,
          [
            [side * 0.16, y - 0.12, 0.579, 0.079],
            [side * 0.5, y - 0.035, 0.442, 0.135],
            [side * (0.91 - 0.09 * j), y + 0.17, 0.23, 0.094],
            [side * (0.959 - 0.095 * j), y + 0.27, 0.11, 0.004],
          ],
          j % 2 ? graphite : chased(0x454673),
          gilt,
          0.058,
          0.014,
        );
      }
      vane(
        f,
        [
          [0, 0.322, 0.507, 0.076],
          [side * 0.36, 0.495, 0.467, 0.137],
          [side * 0.713, 0.613, 0.238, 0.165],
          [side * 0.91, 0.87, 0.015, 0.016],
        ],
        pearl,
        sun,
        0.073,
        0.024,
      );
      for (let j = 0; j < 5; j++) {
        const a = (0.22 + j * 0.383) * side;
        const at = (d, y, w) => [Math.sin(a) * d, y, Math.cos(a) * d, w];
        vane(
          f,
          [
            at(0.45, -0.71, 0.136),
            at(0.64, -0.99, 0.238),
            at(0.78, -1.3, 0.204),
            at(0.82, -1.49 + 0.07 * j, 0.159),
            at(0.91, -1.75 + 0.064 * j, 0.003),
          ],
          j % 2 ? ink : cloak,
          gilt,
          0.054,
          0.016,
        );
      }
    }
    // The open chronometer and bright, rotating hour mark.
    f.rod(ink, 0, 0.06, 0.544, 0.943, 0.179, 0.943, pi / 2);
    for (const [r, mat] of [
      [0.479, gilt],
      [0.404, umber],
      [0.356, blue],
    ])
      f.hoop(mat, 0, 0.06, 0.626, r, 0.027);
    f.orb(lit(0x226779), 0, 0.06, 0.651, 0.562, 0.562, 0.228);
    f.rock(blue, 0, 0.06, 0.696, 0.417, 0.529, 0.24);
    star(f, 0, 0.06, 0.824, 0.29, candle, sun);
    f.glow(0, 0.06, 0.85, 0x61e7ff, 1.48, 0.62);
    f.rock(gilt, 0, -0.8, 0.457, 0.38, 0.49, 0.17);
    f.rock(violet, 0, -0.8, 0.55, 0.234, 0.338, 0.109);
    // Lower interlocking petal plates and a pointed, floating counterweight.
    f.turn(
      graphite,
      0,
      0,
      0,
      [
        [-2.41, 0.012],
        [-2.06, 0.24],
        [-1.42, 0.446],
        [-1.05, 0.31],
      ],
      0.88,
      12,
    );
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9,
        dx = Math.sin(a),
        dz = Math.cos(a);
      f.sweep(
        i % 2 ? gilt : umber,
        [
          [0.39 * dx, -1.35, 0.39 * dz, 0.072],
          [0.32 * dx, -1.82, 0.32 * dz, 0.066],
          [0.19 * dx, -2.17, 0.19 * dz, 0.04],
          [0, -2.51, 0, 0.006],
        ],
        5,
      );
    }
    f.hoop(gilt, 0, -1.98, 0, 0.278, 0.054, pi / 2);
    f.hoop(violet, 0, -2.04, 0, 0.273, 0.029, pi / 2);
    f.rock(violet, 0, -2.53, 0, 0.124, 0.3, 0.125);
    joint(parent, f, 0, 0, 0);
    const center = new Form();
    wheel(center, 0.382, 0, 18, false);
    // Keep the four-point star visible in front of the moving escapement.
    return joint(parent, center, 0, 0.06, 0.663);
  }
  function mask(parent) {
    const f = new Form();
    f.turn(
      ink,
      0,
      0,
      0,
      [
        [-0.27, 0.222],
        [0.18, 0.401],
        [0.53, 0.336],
        [0.63, 0.137],
      ],
      1.06,
      14,
    );
    f.rock(ink, 0, 0.17, 0.27, 0.72, 0.853, 0.44);
    for (let i = 0; i < 5; i++) {
      const s = (i - 2) * 0.108;
      f.sweep(
        i === 2 ? gilt : umber,
        [
          [s, 0.37, 0.37, 0.028],
          [s, 0.561, 0.251, 0.037],
          [s, 0.596, -0.203, 0.021],
          [s, 0.346, -0.384, 0.018],
        ],
        5,
      );
    }
    for (const s of [-1, 1]) {
      const a = (x, y, z) => [x * s, y, z];
      // Oblique visor, split crest and a receding cheek guard.
      f.face(lit(0x66ffff), [a(0.03, 0.22, 0.546), a(0.323, 0.337, 0.387), a(0.068, 0.124, 0.53)]);
      f.face(sun, [
        a(0.014, 0.245, 0.567),
        a(0.125, 0.56, 0.426),
        a(0.39, 0.458, 0.332),
        a(0.225, 0.367, 0.446),
      ]);
      vane(
        f,
        [
          [0.067 * s, -0.247, 0.36, 0.028],
          [0.255 * s, -0.069, 0.455, 0.092],
          [0.33 * s, 0.233, 0.365, 0.082],
          [0.47 * s, 0.51, 0.157, 0.125],
          [s * 0.494, 0.758, 0.042, 0.009],
        ],
        steel,
        gilt,
        0.077,
        0.016,
      );
      vane(
        f,
        [
          [s * 0.24, 0.413, 0.408, 0.056],
          [s * 0.403, 0.584, 0.383, 0.091],
          [s * 0.541, 0.787, 0.306, 0.061],
          [s * 0.687, 1.11, 0.124, 0.003],
        ],
        pearl,
        sun,
        0.051,
        0.02,
      );
      vane(
        f,
        [
          [s * 0.34, 0.283, 0.27, 0.085],
          [s * 0.47, 0.44, 0.14, 0.091],
          [s * 0.76, 0.69, 0.026, 0.047],
          [s * 0.896, 0.88, -0.128, 0.006],
        ],
        gilt,
        umber,
        0.041,
        0.017,
      );
      f.hoop(sun, s * 0.392, 0.127, 0.097, 0.141, 0.029, 0, pi / 2);
      f.rock(violet, s * 0.419, 0.114, 0.097, 0.12, 0.226, 0.182);
      for (let i = 0; i < 3; i++) {
        const x = 0.229 - i * 0.061;
        f.beam(
          i === 0 ? sun : steel,
          a(x, 0.118 - i * 0.025, 0.408 + 0.042 * i),
          a(0.036, -0.22 - 0.054 * i, 0.413),
          0.039,
        );
      }
    }
    vane(
      f,
      [
        [0, -0.38, 0.426, 0.001],
        [0, -0.014, 0.637, 0.086],
        [0, 0.23, 0.572, 0.061],
        [0, 0.493, 0.45, 0.157],
        [0, 0.756, 0.265, 0.097],
        [0, 1.307, 0.088, 0.008],
      ],
      pearl,
      gilt,
      0.083,
      0.029,
    );
    f.rock(violet, 0, 0.57, 0.526, 0.178, 0.296, 0.121);
    f.glow(0, 0.182, 0.614, 0x55e2ff, 0.73, 0.61);
    return joint(parent, f, 0, 0.87, 0.018);
  }
  function wing(parent, s, detail) {
    const f = new Form();
    const p = (x, y, z) => [s * x, y, z];
    f.sweep(
      gilt,
      [
        [0, 0, 0, 0.129],
        [s * 0.851, 0.461, -0.162, 0.136],
        [s * 1.48, 0.771, -0.356, 0.076],
        [s * 2.244, 1.252, -0.579, 0.047],
      ],
      8,
    );
    for (let i = 0; i < 7; i++) {
      const u = i / 6,
        x = 1.15 + 1.214 * Math.sin((0.32 + u * 0.64) * pi),
        y = 1.82 - u * 3.45;
      const c = (k, b, h, w) => [
        s * (0.087 + x * k + b),
        y * k + 0.21 * (1 - k) + h,
        -0.228 - k * 0.586 - i * 0.042,
        w,
      ];
      const sheet = [
        c(0.034, 0, 0, 0.041),
        c(0.333, 0.066, 0.256, 0.21),
        c(0.536, 0.13, 0.244, 0.224),
        c(0.77, 0.167, 0.092, 0.167),
        c(1, 0.35, 0, 0.008),
      ];
      vane(f, sheet, i % 2 ? chased(0x4d4679) : pearl, gilt, 0.094, detail ? 0.026 : 0.015);
      if (detail) {
        vane(
          f,
          [
            c(0.17, 0.026, 0.255, 0.031),
            c(0.34, 0.082, 0.298, 0.106),
            c(0.58, 0.13, 0.286, 0.111),
            c(0.79, 0.24, 0.11, 0.008),
          ].map(([x, y, z, w]) => [x, y, z + 0.141, w]),
          i % 2 ? pearl : cloak,
          sun,
          0.047,
          0.008,
        );
        const [x1, y1, z1] = sheet[2];
        f.rock(i % 2 ? violet : blue, x1, y1, z1 + 0.213, 0.123, 0.101, 0.134, 0, 0, i * 0.2 * s);
      }
    }
    for (let i = 0; i < 4; i++) {
      const p1 = p(0.356 + i * 0.137, 0.373 - 0.17 * i, 0.007),
        p2 = p(1.71 + i * 0.13, 1.598 - 0.556 * i, -0.26),
        p3 = p(2.74 - i * 0.116, 2.422 - 0.739 * i, -0.49);
      vane(
        f,
        [
          [...p1, 0.083],
          [...p2, 0.062],
          [...p3, 0.005],
        ],
        i % 2 ? violet : candle,
        gilt,
        0.034,
        0.013,
      );
    }
    // The pinion rotates behind the porcelain flight vanes.
    f.hoop(gilt, ...p(1.173, 0.4, -0.345), 0.622, 0.067);
    const jointA = joint(parent, f, s * 0.86, 0.36, -0.61);
    const cog = new Form();
    wheel(cog, 0.521, 0, 18, detail);
    const wheelJoint = joint(jointA, cog, 1.173 * s, 0.4, -0.193);
    return { jointA, wheelJoint, s };
  }
  function arm(parent, s, detail) {
    const f = new Form();
    f.orb(ink, 0, 0, 0, 0.734, 0.734, 0.7);
    for (let i = 0; i < 3; i++) {
      const d = 0.293 + 0.088 * i;
      f.turn(
        i === 1 ? pearl : chased(0x544976),
        0,
        0.136 - i * 0.124,
        0,
        [
          [-0.14, d + 0.061],
          [-0.048, d + 0.065],
          [0.089, d],
          [0.235, d * 0.21],
        ],
        1.07,
        12,
      );
      f.hoop(gilt, 0, 0.012 - 0.124 * i, 0, d + 0.068, 0.029, pi / 2);
    }
    f.rock(violet, 0, 0.01, 0.542, 0.319, 0.398, 0.136);
    f.hoop(sun, 0, 0.016, 0.524, 0.224, 0.029);
    for (let i = 0; i < 3; i++) {
      vane(
        f,
        [
          [s * 0.14, 0.17, -0.263 + i * 0.173, 0.042],
          [s * 0.452, 0.31, -0.284 + i * 0.184, 0.126],
          [s * (0.64 + i * 0.157), 0.849 - i * 0.119, -0.265 + i * 0.192, 0.016],
        ],
        graphite,
        gilt,
        0.087,
        0.018,
      );
    }
    for (const x of [-0.124, 0.111]) {
      f.rod(x > 0 ? gilt : steel, x, -0.688, 0, 0.163, 0.76, 0.163);
      f.rod(umber, x, -0.672, 0, 0.22, 0.127, 0.205);
    }
    f.orb(ink, 0, -0.995, 0, 0.475, 0.47, 0.476);
    f.rod(gilt, 0, -1, 0, 0.334, 0.579, 0.334, 0, 0, pi / 2);
    const upper = joint(parent, f, 0.936 * s, 0.36, 0);
    const p = new Form();
    p.turn(
      cloak,
      0,
      0,
      0,
      [
        [-0.892, 0.188],
        [-0.57, 0.237],
        [-0.21, 0.301],
        [-0.117, 0.22],
      ],
      1,
      10,
    );
    for (let i = 0; i < 4; i++) {
      const r = 0.285 - i * 0.026;
      p.hoop(i === 1 ? violet : gilt, 0, -0.257 - i * 0.178, 0, r, 0.038, pi / 2);
      if (detail)
        for (let j = 0; j < 6; j++)
          p.rock(
            sun,
            r * Math.sin((j * pi) / 3),
            -0.267 - i * 0.178,
            r * Math.cos((j * pi) / 3),
            0.079,
            0.094,
            0.079,
          );
    }
    vane(
      p,
      [
        [0, -0.901, 0.19, 0.009],
        [s * 0.136, -0.61, 0.218, 0.176],
        [s * 0.281, -0.336, 0.206, 0.184],
        [s * 0.592, 0.218, 0.081, 0.009],
      ],
      steel,
      gilt,
      0.066,
      0.021,
    );
    p.orb(ink, 0, -0.997, 0, 0.473, 0.42, 0.472);
    for (let i = 0; i < 4; i++) {
      const y = -1.025 - 0.076 * i,
        grip = s < 0;
      p.sweep(
        gilt,
        [
          [s * 0.131, y, 0.142, 0.069],
          [s * 0.068, y, grip ? 0.312 : 0.326, 0.066],
          [-s * 0.106, y, grip ? 0.329 : 0.483, 0.05],
          [-s * 0.156, y + (grip ? 0 : 0.104), grip ? 0.21 : 0.711, 0.013],
        ],
        6,
      );
    }
    const lower = joint(upper, p, 0, -0.989, 0.016);
    return { upper, lower, s };
  }
  function key(parent, detail) {
    const f = new Form();
    f.rod(ink, 0, 0.137, 0, 0.109, 3.147, 0.113);
    for (let i = 0; i < 3; i++) {
      const path = [];
      for (let j = 0; j < 17; j++) {
        const a = (j * pi) / 6 + (i * tau) / 3;
        path.push([Math.sin(a) * 0.068, -1.36 + j * 0.175, Math.cos(a) * 0.068, 0.022]);
      }
      f.sweep(i === 1 ? violet : gilt, path, 5);
    }
    for (const y of [-1.49, -1.29, -0.315, 0.31, 1.21, 1.37]) {
      f.turn(
        gilt,
        0,
        y,
        0,
        [
          [-0.13, 0.071],
          [-0.038, 0.132],
          [0, 0.137],
          [0.034, 0.131],
          [0.092, 0.071],
        ],
        1,
        10,
      );
    }
    f.tip(gilt, 0, -1.87, 0, 0.244, 0.718, 0.241, pi);
    f.rock(violet, 0, -1.523, 0, 0.202, 0.345, 0.191);
    for (let i = 0; i < 3; i++) f.box(sun, -0.148, -1.34 + i * 0.161, 0, 0.318, 0.08, 0.089);
    f.hoop(sun, 0, 1.972, 0, 0.49, 0.043);
    for (const s of [-1, 1]) {
      vane(
        f,
        [
          [s * 0.052, 1.22, 0.03, 0.066],
          [s * 0.326, 1.485, 0.066, 0.104],
          [s * 0.558, 1.89, 0.054, 0.133],
          [s * 0.48, 2.24, 0, 0.086],
          [s * 0.332, 2.822, -0.02, 0.008],
        ],
        pearl,
        gilt,
        0.061,
      );
    }
    star(f, 0, 1.997, 0.155, 0.343, candle, violet);
    f.rock(blue, 0, 2, 0.182, 0.256, 0.451, 0.218);
    f.glow(0, 2, 0.3, 0x9978ff, 1.12, 0.59);
    const weapon = joint(parent, f, 0, -1.14, 0.186);
    const cog = new Form();
    wheel(cog, 0.371, 0.002, 18, detail);
    const cogJoint = joint(weapon, cog, 0, 1.971, 0.063);
    return { weapon, cogJoint };
  }
  // The shell and the spell clock belong to combat. The escapement, wing
  // hinges and suspended body take different amounts of time to follow.
  function suspension(studio) {
    const { steer, spring, rebound } = Art.animalMotion;
    const face = steer(11.7);
    const axis = () => ({ p: 0, v: 0 });
    const fold = axis(), sink = axis(), elbow = axis(), flinch = axis(), bank = axis();
    const pose = { wind: 0, swing: 0, dial: 0, sweep: 0, eclipse: 0, fold, sink, elbow, flinch, bank };
    const channel = axis();
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    return (e, t, first) => {
      const turn = face(e.angle || 0, t, 0, studio || first);
      const { reset, dt } = turn;
      const attack = e.intent;
      const freeze = e.stun > 0 ? 1 : 0, shield = e.shield ? 1 : 0;
      const hit = e.flash > 0 ? 1 : 0;
      // Start the downstroke *before* the hazard expires. At the cast the
      // key and upper arm already reach their original contact angles.
      const strike = attack && !studio ? ease(1 - attack.t / 0.196) : 0;
      const lift = attack ? Math.sin(pi * Math.min(0.5, 1 - attack.t / attack.max)) : 0;
      const swing = (Math.max(0, e.swing || 0) + 0.54 * strike) / 0.55;
      if (reset) {
        channel.v = channel.p = 0;
        pose.eclipse = 0;
        fold.p = shield;
        elbow.p = sink.p = freeze;
        flinch.p = hit;
        bank.p = bank.v = fold.v = sink.v = elbow.v = flinch.v = 0;
        pose.dial = t * (shield ? 0.72 : 0.148);
      } else if (dt) {
        // Follow the sweep of the hands once the crossing starts.
        const direction = attack?.shape === "hands" && attack.struck ? Math.sign(attack.arc) : 0;
        spring(channel, direction, dt, 11.3);
        const previous = fold.p;
        spring(fold, shield, dt, 22.6);
        rebound(sink, freeze, dt, 15.8, 14.2);
        spring(elbow, sink.p, dt, 30.2);
        rebound(flinch, hit * (e.reaction ? 0.43 : 1), dt, 38.1, 26.9);
        spring(bank, Math.max(-1, Math.min(1, turn.spin / 2.35)), dt, 19.2);
        // Integrate the rate. Changing the gear ratio must never rewind
        // the dial, even if the barrier closes late in a long fight.
        pose.dial += dt * (0.148 + 0.286 * (previous + fold.p));
      }
      const keep = reset ? 0 : Math.exp(-dt * 17.4);
      pose.wind = attack || swing ? lift * (1 - strike) : pose.wind * keep;
      pose.sweep = pose.wind * channel.p;
      if (attack) pose.eclipse = !studio && attack.shape === "eclipse" ? 1 : 0;
      pose.swing = attack || swing ? swing : pose.swing * keep;
      pose.lag = turn.lag;
      return pose;
    };
  }
  Art.keeper = (studio = false) => {
    const actor = new T.Group();
    const body = joint(actor, null, 0, 3.01, 0);
    const detail = studio || (!Art.software && Art.detail !== "fast") || Art.detail === "fine";
    const center = core(body),
      clock = dial(body, false),
      head = mask(body);
    const wings = [wing(body, -1, detail), wing(body, 1, detail)];
    const arms = [arm(body, -1, detail), arm(body, 1, detail)];
    const { weapon, cogJoint } = key(arms[0].lower, detail);
    const gyre = new Form();
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3;
      gyre.rock(violet, 1.03 * Math.sin(a), 0, 1.03 * Math.cos(a), 0.175, 0.47, 0.164);
    }
    for (const r of [1.02, 1.12]) gyre.hoop(r === 1.02 ? gilt : violet, 0, 0, 0, r, 0.022, pi / 2, 0, 0, 48);
    const belt = joint(body, gyre, 0, -1.47, 0);
    actor.add(Art.shadow(5.2, 3.61, 0.89));
    actor.userData.champion = true;
    Art.plates.clock(actor, body, arms);
    const update = Art.articulate(actor, studio);
    const shell = new T.Mesh(
      new T.IcosahedronGeometry(3.41, 1),
      new T.MeshBasicMaterial({
        color: 0xbb92ff,
        transparent: true,
        opacity: 0.26,
        wireframe: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    shell.position.y = 2.89;
    shell.scale.set(1.09, 0.89, 1.04);
    actor.add(shell);
    actor.traverse((o) => {
      if (o.isMesh && o.castShadow) o.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 3.15, 0), 5.06);
    });
    const suspended = suspension(studio);
    let first = true, supports;
    actor.userData.pose = (e, t) => {
      const { wind, swing, dial, lag, bank, fold, flinch, sink, elbow, sweep, eclipse } =
        suspended(e, t, first);
      first = false;
      const returning = 1 - Math.min(1, (0.55 * swing) / 0.54);
      const lean = bank.p * returning;
      actor.position.set(e.x || 0, 0, e.z || 0);
      actor.rotation.y = e.angle || 0;
      body.position.y =
        3.12 + Math.sin(t * 2.6) * 0.109 + wind * 0.162 + fold.p * 0.22 - sink.p * 0.324;
      const pitch = 0.128 + Math.sin(t * 1.61) * 0.027 + 0.188 * swing - flinch.p * 0.115;
      body.rotation.x = pitch + (0.343 - pitch) * sink.p;
      head.rotation.x = -0.32 + 0.069 * Math.sin(t * 2.24) + 0.157 * (sink.p - elbow.p);
      head.rotation.y = 0.117 * Math.sin(t * 0.922) + 0.17 * lean - 0.11 * sweep;
      clock.rotation.z = dial;
      center.rotation.z = -t * 2.07;
      belt.rotation.set(0.151 * Math.sin(t), -t * 1.074, 0.22 * Math.cos(t));
      shell.visible = !!e.shield;
      shell.rotation.y = -t * 0.75;
      shell.material.opacity = 0.21 + 0.061 * Math.sin(t * 5);
      for (const { jointA, wheelJoint, s } of wings) {
        const fan = 0.155 + 0.12 * Math.cos(t * 2.81) + 0.32 * swing + fold.p * 0.89;
        const flare = (0.18 + eclipse * 0.143) * wind - sink.p * 0.23;
        jointA.rotation.y = s * fan - lean * 0.093;
        jointA.rotation.z = s * (0.062 + 0.073 * Math.sin(t * 2.11) + flare) - lean * 0.082 + 0.135 * sweep;
        wheelJoint.rotation.z = s * t * 1.54;
      }
      // Counterbalance the long key at the shoulder. A stunned keeper
      // turns the point outboard instead of driving it through the deck.
      const carry = studio ? 0 : (1 - wind) * returning;
      for (const { upper, lower, s } of arms) {
        const beat = Math.cos(t * 2.15 + s * 0.72);
        upper.rotation.z = s * (0.38 + 0.071 * beat + 0.48 * wind + fold.p * 0.52);
        upper.rotation.x = -0.29 - 0.6 * swing - 0.107 * beat - (s < 0 ? carry * 0.189 : 0);
        lower.rotation.x = -(s > 0 ? 0.92 : 0.61) - 0.159 * beat - 0.281 * wind + elbow.p * 0.448;
        lower.rotation.z = s * 0.082;
      }
      weapon.rotation.set(
        -arms[0].lower.rotation.x + 0.34 - swing * 0.78 - carry * (0.524 + sink.p * 0.481),
        0,
        0.51 + wind * 0.27,
      );
      cogJoint.rotation.z = t * 2.15;
      const m = Art.motion.sample(actor, e, 2.09);
      body.rotation.z = -m.side * 0.141 - 0.214 * m.fall - lean * 0.115;
      body.rotation.y = lag + m.twist * 0.132 - 0.062 * lean + 0.173 * sweep;
      body.rotation.x += m.along * 0.161 + m.collapse * 0.499;
      body.position.y -= m.collapse * 1.59 + m.fall * 0.35 + m.sink * 4.61;
      head.rotation.y += m.twist * 0.269;
      head.rotation.x += m.k * 0.091 + m.collapse * 0.37;
      for (const { jointA, s } of wings) jointA.rotation.z += s * (m.k * 0.165 - m.fall * 0.752);
      const shock = FrostLimbs.sample(e);
      if (shock) {
        const free = 1 - 0.77 * Math.min(1, wind + swing);
        head.rotation.y += shock.yaw;
        head.rotation.x += shock.nod;
        clock.rotation.z -= shock.bank * 0.86;
        for (const { jointA, wheelJoint, s } of wings) {
          const a = shock.arms[s < 0 ? 0 : 1];
          jointA.rotation.z += a.roll * 0.81;
          wheelJoint.rotation.z += a.tilt * 1.56;
        }
        for (const { upper, lower, s } of arms) {
          const a = shock.arms[s < 0 ? 0 : 1];
          upper.rotation.x += a.pitch * free;
          upper.rotation.z += a.roll * free;
          lower.rotation.x += a.flex * free;
          lower.rotation.z += a.forearm * free;
        }
        const a = shock.arms[arms[0].s < 0 ? 0 : 1];
        weapon.rotation.x += a.wrist * free;
        weapon.rotation.z += a.tilt * free;
      }
      if (!studio) {
        // Seat the lower case and forearms first. The key can still
        // swivel in the hand and must not support the whole mechanism.
        const floor = 0.046 - m.sink * 4.61;
        if (m.collapse) {
          weapon.rotation.x -= 0.534 * m.collapse;
          supports ??= actor.userData.hitSurface.parts.filter(
            ({ joint }) => joint !== weapon && joint !== cogJoint,
          );
          actor.updateMatrixWorld(true);
          body.position.y += Math.max(0, floor - Art.motion.support(supports));
        }
        Art.motion.stopAtGround(actor, weapon, floor);
      }
      Art.plates.pose(actor, e);
      update();
    };
    actor.userData.pose({}, 0.87);
    first = true;
    return actor;
  };
  Art.clockAnchor = () => {
    const obj = new T.Group(),
      p = new Form(),
      c = new Form(),
      orb = new Form();
    for (const s of [-1, 1]) {
      p.turn(
        chased(0x655677),
        0,
        s * 0.51,
        0,
        [
          [-0.12, 0.31],
          [0, 0.42],
          [0.11, 0.32],
        ],
        1,
        9,
      );
      p.hoop(gilt, 0, s * 0.52, 0, 0.437, 0.055, pi / 2);
      p.tip(gilt, 0, s * 0.769, 0, 0.385, 0.431, 0.378, 0, 0, s === 1 ? 0 : pi);
      for (let i = 0; i < 4; i++) {
        const a = (tau * i) / 4;
        p.beam(
          gilt,
          [0.34 * Math.sin(a), s * 0.49, 0.34 * Math.cos(a)],
          [0.071 * Math.sin(a), 0, 0.072 * Math.cos(a)],
          0.058,
        );
      }
    }
    p.rock(violet, 0, 0, 0, 0.52, 1.03, 0.52);
    p.glow(0, 0, 0, 0xe86eff, 1.53, 0.61);
    const crystal = joint(obj, p, 0, 1.37, 0);
    const rim = dial(obj, true);
    c.hoop(gilt, 0, 0, 0, 0.681, 0.062, pi / 2);
    c.hoop(violet, 0, 0.05, 0, 0.812, 0.023, pi / 2);
    c.rod(ink, 0, -0.06, 0, 1.43, 0.16, 1.43);
    joint(obj, c, 0, 0.132, 0);
    wheel(orb, 0.745, 0, 18, false);
    const back = joint(obj, orb, 0, 1.35, -0.369);
    obj.add(Art.shadow(2.4));
    const update = Art.articulate(obj, false);
    obj.userData.pose = (e, t) => {
      obj.position.set(e.x, 0.02, e.z);
      rim.position.y = crystal.position.y = 1.35 + 0.084 * Math.sin(t * 2.4);
      rim.rotation.z = t * 0.66;
      rim.rotation.x = back.rotation.x = -0.43;
      back.rotation.z = -t * 0.85;
      crystal.rotation.y = t;
      crystal.rotation.z = e.flash > 0 ? 0.21 : 0;
      update();
    };
    return obj;
  };
})();
