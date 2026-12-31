"use strict";
// One movable overnight stop. The +Z door and opposite exit stay clear
// of the bedding, fire and supplies. Every peg stays inside 2.5 metres.
Art.bivouac = (() => {
  const { T, pi, tau, alloy, tile } = Art;
  const { Work, lamp, fire, shutter } = Art.waystones;
  const { post, oak, pine, char, iron, bronze, trim, granite } = Art.townKit;
  const { sin, cos, max } = Math;
  const both = [-1, 1];
  const hide = tile(0, 0x905234),
    bark = tile(0, 0x765144),
    cord = 0xc09a63;
  const gold = alloy(0xe2ba6f),
    cup = alloy(0xb87137),
    coal = 0x251d21;
  const canvas = Art.patina.canvas;
  const dyes = [
    [0xb42b35, 0x692134, 0xffdab0, 0xffbf6d],
    [0x187e68, 0x1b483b, 0xebdaab, 0xe8c669],
    [0xcb5424, 0x6b291d, 0xf7c980, 0xffda83],
    [0x355da0, 0x1a355f, 0xe8f6ff, 0xbcdffc],
  ];
  const names = ["风帆帐", "松枝棚", "行商篷"];
  function palette(index) {
    const [main, shade, snow, seam] = dyes[index];
    return {
      main: canvas(main),
      deep: canvas(shade),
      light: canvas(snow),
      seam: canvas(seam),
      metal: alloy(seam),
    };
  }
  // A continuous UV field along each sewn panel helps the seams follow
  // the curved cloth. UV seams are allowed only at the actual joins.
  function panel(f, paint, point, cols, rows) {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const u = i / cols,
          v = j / rows,
          x = (i + 1) / cols,
          y = (j + 1) / rows;
        const uv = [
          [u, v],
          [x, v],
          [x, y],
          [u, y],
        ];
        f.face(paint, [point(u, v), point(x, v), point(x, y), point(u, y)], uv);
      }
  }
  function finial(f, x, y, z, s) {
    f.turn(
      trim,
      x,
      y,
      z,
      [
        [-0.176 * s, 0.067 * s],
        [0, 0.072 * s],
        [0.049 * s, 0.132 * s],
        [0.087 * s, 0.128 * s],
        [0.132 * s, 0.071 * s],
        [0.167 * s, 0.077 * s],
        [0.353 * s, 0.008],
      ],
      1,
      8,
    );
    f.rock(gold, x, y + 0.107 * s, z, 0.19 * s, 0.15 * s, 0.19 * s);
  }
  function upright(f, c, x, z, high, r = 0.062) {
    f.rod(post, x, high * 0.5, z, r * 2, high + 0.08, r * 2);
    for (const y of [0.189, high - 0.171]) {
      f.rod(c.metal, x, y, z, r * 2.49, 0.125, r * 2.49);
      f.rod(iron, x, y - 0.071, z, r * 2.666, 0.037, r * 2.666);
    }
  }
  function line(f, from, x, z) {
    const to = [x, 0.133, z];
    f.beam(cord, from, to, 0.019);
    f.rod(iron, x, 0.127, z, 0.071, 0.272, 0.071, 0.188);
    f.rod(trim, x, 0.241, z + 0.025, 0.102, 0.064, 0.101, 0.188);
  }
  function tassel(f, c, x, y, z, length = 0.221) {
    f.rod(cord, x, y - 0.28 * length, z, 0.019, 0.56 * length, 0.019);
    f.rock(c.metal, x, y - 0.592 * length, z, 0.091, 0.097, 0.093);
    f.tip(c.deep, x, y - 0.827 * length, z, 0.108, 0.523 * length, 0.105);
    f.rod(c.seam, x, y - 0.728 * length, z, 0.057, 0.022, 0.057);
  }
  // Two fitted wings of canvas gathered around each entrance post.
  function curtain(f, c, x, z, h, d, front, width) {
    const p = (u, v) => {
      const k = 2 * u - 1;
      const waist = Math.min(1, 0.139 + 4.42 * (v - 0.568) ** 2);
      const fold = (0.032 + 0.065 * waist) * sin((u + v * 0.013) * 6 * pi);
      return [
        x + d * (fold + width * 0.141 * waist * k),
        h - v * (h - 0.133),
        z + front * (width * k * waist + 0.109 * sin(v * pi * 2)),
      ];
    };
    panel(f, c.main, p, 14, 8);
    for (const i of [0, 1]) {
      const trim = Array.from({ length: 9 }, (_, j) => [...p(i, j / 8), 0.019]);
      f.sweep(c.seam, trim, 5);
    }
    const [a, b, k] = p(0.5, 0.57);
    f.rod(c.metal, a, b, k, 0.233, 0.073, 0.227);
    f.rod(c.deep, a, b + 0.077, k, 0.242, 0.073, 0.236);
    tassel(f, c, a - d * 0.088, b, k + front * 0.088);
  }

  function pavilion(f, c) {
    const n = 12,
      center = -0.157;
    // Fulled alternating gores with a higher lintel on both clear aisles.
    const seam = (k, v) => {
      const t = (k * tau) / n,
        fold = sin(pi * k) ** 2;
      const r = 0.081 + 1.656 * v - 0.069 * fold * v;
      return [
        r * sin(t),
        3.887 - 1.55 * v ** 0.736 + 0.054 * fold * sin(pi * v) + 0.752 * cos(t) ** 4 * v ** 2,
        center + r * cos(t),
      ];
    };
    for (let i = 0; i < n; i++) {
      panel(f, i % 3 === 1 ? c.light : c.main, (u, v) => seam(i + u, v), 4, 6);
      f.sweep(
        c.seam,
        Array.from({ length: 7 }, (_, j) => [...seam(i, j / 6), 0.014]),
        4,
      );
      const edge = (u, v) => {
        const [x, h, z] = seam(i + u, 1);
        return [x, h - v * (0.112 + 0.128 * sin(pi * u)), z];
      };
      panel(f, c.deep, edge, 6, 1);
      f.sweep(
        c.seam,
        Array.from({ length: 7 }, (_, j) => [...edge(j / 6, 1), 0.019]),
        4,
      );
      const [x, h, z] = seam(i, 1);
      if (i % 6 !== 0 && i % 6 !== 5) {
        if (i % 3 === 0) line(f, [x, h, z], x * 1.295, z);
        tassel(f, c, ...edge(0.5, 1), 0.179);
      }
      if ([2, 4, 8, 10].includes(i)) {
        upright(f, c, x, z, h);
        curtain(f, c, x, z, h, Math.sign(x), Math.sign(z - center), 0.402);
        line(f, [x, h - 0.143, z], x * 1.28, (z - center) * 1.243 + center);
      }
    }
    f.rod(c.deep, 0, 3.875, center, 0.321, 0.107, 0.321);
    finial(f, 0, 3.94, center, 1.225);
    for (const d of both) {
      const [x, y, z] = seam(d * 2, 1);
      f.beam(post, [x, y - 0.085, z], [x * 0.724, y - 0.107, z + 0.057], 0.051);
      lamp(f, x * 0.724, y - 0.518, z + 0.057);
    }
  }

  function spray(f, x, y, z, d, a) {
    // A short, drooping spruce bough with several overlapping fans of
    // needles. Its bent silhouette also breaks up the straight timber eave.
    const tip = (u, v = 0, h = 0) => [
      x + d * (u * 0.223 + v),
      y - 0.311 * u * u + h,
      z + a * u - v * d * 0.16,
    ];
    f.beam(bark, tip(0), tip(1), 0.033);
    for (let j = 1; j <= 6; j++)
      for (const side of both) {
        const u = j / 7,
          k = side * (1 - 0.673 * u);
        const col = j % 2 ? 0x264536 : 0x39543b;
        const p = tip(u - 0.214, 0, 0.029),
          branch = tip(u, 0.167 * k, 0.071);
        const leaf = tip(u + 0.196, 0.269 * k, -0.036);
        f.face(col, [p, branch, leaf], undefined, [0.64, 1, 1.574]);
        f.face(
          j % 3 ? 0x4b6946 : 0x304e3e,
          [p, leaf, tip(u + 0.193, 0.051 * k, -0.017)],
          undefined,
          [0.51, 1.222, 0.881],
        );
      }
  }
  function shelter(f, c) {
    const roof = (x) => 2.959 - 0.492 * x;
    const lean = -Math.atan(0.492);
    for (const d of both) {
      const x = d * 1.355,
        y = roof(x);
      const z = d * 1.134;
      for (const a of both) {
        const x = a * 1.355,
          h = roof(x);
        upright(f, c, x, z, h, 0.084);
        f.beam(oak, [x, h - 0.882, z], [x - 0.419 * a, roof(x - 0.419 * a) - 0.134, z], 0.108);
        f.beam(oak, [x, h - 0.771, z], [x, h - 0.163, z - 0.462 * d], 0.087);
        line(f, [x, h - 0.31, z], a * 1.761, d * 1.567);
        for (let j = 0; j < 4; j++) f.rod(cord, x, h - 0.381 + j * 0.044, z, 0.202, 0.029, 0.201);
      }
      f.beam(post, [-1.621, roof(-1.621) - 0.126, z], [1.651, roof(1.651) - 0.126, z], 0.168);
      f.rod(post, x, y - 0.136, 0, 0.164, 2.856, 0.164, pi / 2);
      // Half wall of notched logs leaves the middle open in both directions.
      for (let j = 0; j < (d === 1 ? 6 : 2); j++) {
        const top = 0.177 + 0.181 * j;
        f.rod(j % 2 ? post : oak, x, top, 0, 0.217, 2.619, 0.214, pi / 2);
        f.rod(pine, x, top, 1.311, 0.152, 0.018, 0.158, pi / 2);
        f.rod(bark, x, top, 1.325, 0.056, 0.016, 0.054, pi / 2);
      }
      for (let j = 0; j < 6; j++) {
        const z = -1.147 + 0.433 * j;
        spray(f, d * 1.482, roof(1.536 * d) + 0.162, z, d, j < 3 ? 0.504 : -0.504);
        spray(f, d * 1.368, roof(1.391 * d) + 0.19, z, d, j < 3 ? 0.571 : -0.571);
      }
    }
    for (let j = 0; j < 11; j++) {
      const x = (j - 5) * 0.303;
      f.box(
        j % 3 ? bark : post,
        x,
        roof(x),
        0.019 * cos(j * 11),
        0.433,
        0.143,
        2.862 + 0.133 * sin(j * 4),
        0,
        0,
        lean - 0.107,
      );
    }
    // Weatherproof cloth across the windward planks, tied down at each end.
    for (const d of [-1, 0, 1]) {
      const z = 0.674 * d;
      f.box(d ? c.main : c.deep, 0.016, 3.099, z, 3.681, 0.048, 0.672, 0, 0, lean);
      for (const side of both) f.box(c.seam, 0.025, 3.129, z + side * 0.298, 3.693, 0.017, 0.033, 0, 0, lean);
      f.beam(cord, [-1.604, 3.888, z], [1.612, 2.383, z], 0.03);
    }
    for (const x of [-1.376, -0.86, -0.34, 0.231, 0.744, 1.271]) {
      for (const d of both) {
        spray(f, x, roof(x) + 0.151, d * 1.184, 1, -d * 0.524);
        spray(f, x, roof(x) + 0.143, d * 1.267, 1, d * 0.192);
      }
    }
    // A triangular dyed fly at the high end doubles as a windbreak.
    panel(
      f,
      c.main,
      (u, v) => [
        -1.379 - 0.101 * sin(7 * u) * sin(v * pi),
        3.414 - v * (0.73 + 1.519 * (1 - u)),
        (u - 0.5) * 2.253,
      ],
      12,
      4,
    );
    f.beam(c.seam, [-1.425, 1.165, -1.129], [-1.425, 2.68, 1.126], 0.052);
    f.beam(post, [-1.268, 2.772, 1.111], [-0.859, 2.772, 1.111], 0.071);
    lamp(f, -0.931, 2.352, 1.101);
    const log = [
      [-1.191, -1.473],
      [-0.878, -1.523],
      [-1.041, -1.511],
    ];
    for (const [i, [x, z]] of log.entries()) {
      const y = i === 2 ? 0.404 : 0.147;
      f.rod(bark, x, y, z, 0.276, 0.607, 0.276, pi / 2);
      f.rod(pine, x, y, z - 0.31, 0.227, 0.019, 0.227, pi / 2);
    }
  }

  function canopy(f, c) {
    const fabric = (u, v) => {
      const x = 2 * u - 1,
        z = 2 * v - 1;
      const sag = 0.058 * (1 - x * x) + 0.129 * (1 - z * z);
      const ripple = 0.047 * cos(u * 18 * pi) * (0.724 + 0.276 * sin(v * pi));
      return [x * 1.641, 3.063 - sag + ripple + 0.351 * (1 - z * z), z * 1.373 - 0.044];
    };
    for (let i = 0; i < 9; i++) {
      const color = i % 2 ? c.light : c.main;
      panel(f, color, (u, v) => fabric((i + u) / 9, v), 4, 8);
      for (const d of both) {
        const edge = (u, v) => {
          const [x, y, z] = fabric((i + u) / 9, d === 1 ? 1 : 0);
          return [x, y - v * (0.114 + 0.213 * sin(u * pi)), z + d * 0.046 * v];
        };
        panel(f, color, edge, 7, 1);
        f.sweep(
          c.seam,
          Array.from({ length: 8 }, (_, j) => [...edge(j / 7, 1), 0.018]),
          4,
        );
        if ((i === 0 || i === 2 || i === 6 || i === 8) && d === 1) tassel(f, c, ...edge(0.5, 1), 0.243);
      }
    }
    for (const d of both) {
      const x = d * 1.479;
      for (const front of both) {
        const z = front * 1.209 - 0.044;
        upright(f, c, x, z, 3.115);
        finial(f, x, 3.108, z, 0.934);
        line(f, [x, 2.872, z], d * 1.781, front * 1.577);
      }
      f.rod(post, x, 3.051, -0.044, 0.092, 2.839, 0.092, pi / 2);
      panel(
        f,
        c.deep,
        (u, v) => {
          const [, y, z] = fabric(d === 1 ? 1 : 0, u);
          return [d * 1.643, y - 0.162 * v, z];
        },
        10,
        1,
      );
      for (let j = 0; j < 6; j++) tassel(f, c, d * 1.643, 2.973, -1.19 + j * 0.46, 0.246);
      lamp(f, d * 1.038, 2.367, 0.985);
      f.beam(trim, [x, 2.927, 1.113], [d * 1.038, 2.766, 0.985], 0.043);
      // Knotted cords and a belt of coloured glass beads.
      f.sweep(
        cord,
        [
          [x, 2.726, -1.214, 0.017],
          [x, 2.314, -0.461, 0.017],
          [x, 2.274, 0.313, 0.017],
          [x, 2.642, 1.167, 0.017],
        ],
        5,
      );
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        f.rock(
          j % 2 ? c.metal : c.main,
          x,
          2.672 - 1.671 * u * (1 - u),
          u * 2.337 - 1.193,
          0.08,
          0.171,
          0.08,
        );
      }
    }
    // Two open shelves, set against the side rather than across the aisle.
    for (const d of both) f.box(post, 1.443, 0.458, -0.173 + d * 0.762, 0.104, 0.883, 0.083);
    for (let i = 0; i < 2; i++) {
      f.box(oak, 1.421, 0.224 + i * 0.61, -0.173, 0.421, 0.076, 1.719);
      for (let j = 0; j < 4; j++) {
        const h = 0.309 + 0.052 * sin(3.942 * j + i),
          z = -0.788 + j * 0.394;
        f.turn(
          [cup, c.main, c.deep, c.light][(j + i) % 4],
          1.423,
          0.26 + i * 0.61,
          z,
          [
            [0, 0.102],
            [0.101, 0.151],
            [0.172, 0.144],
            [h - 0.078, 0.072],
            [h, 0.071],
          ],
          1,
          9,
        );
        f.rod(gold, 1.423, 0.257 + i * 0.61 + h, z, 0.167, 0.032, 0.177);
      }
    }
  }

  function bedding(f, c) {
    // A low woven groundsheet stays under the boots. The loom bands
    // run all the way around the rug, visible from the rear door too.
    f.box(c.deep, 0, 0.018, -0.087, 2.526, 0.039, 2.612);
    for (const d of both) {
      f.box(c.main, 0, 0.041, d * 1.19 - 0.087, 2.41, 0.013, 0.146);
      f.box(c.seam, d * 1.211, 0.042, -0.087, 0.032, 0.011, 2.526);
      for (const k of [-1, 1]) f.box(c.seam, 0, 0.049, d * 1.19 - 0.087 + 0.075 * k, 2.39, 0.011, 0.026);
      for (let i = -8; i <= 8; i++) {
        f.box(c.light, 0.134 * i, 0.047, d * 1.346 - 0.087, 0.046, 0.019, 0.153, 0, 0.076 * cos(4.57 * i));
        f.box(i % 2 ? c.deep : c.seam, 0.131 * i, 0.054, d * 1.19 - 0.087, 0.072, 0.012, 0.072, 0, 0.785);
      }
    }
    const x = -0.897;
    f.box(c.light, x, 0.102, -0.176, 0.659, 0.109, 1.861);
    f.box(c.main, x, 0.176, 0.027, 0.681, 0.073, 1.433);
    f.orb(c.light, x, 0.186, -0.914, 0.644, 0.152, 0.343);
    for (const z of [-0.512, -0.46, 0.371, 0.443]) f.box(c.seam, x, 0.206, z, 0.69, 0.026, 0.033);
    for (let i = -1; i <= 1; i++) {
      f.box(c.deep, x, 0.218, i * 0.261, 0.156, 0.015, 0.156, 0, pi / 4);
      f.box(c.seam, x, 0.226, i * 0.261, 0.094, 0.011, 0.094, 0, pi / 4);
    }
    // Roll the foot of the quilt around a reed and cinch it twice.
    f.rod(c.main, x, 0.283, 0.675, 0.251, 0.698, 0.248, 0, 0, pi / 2);
    for (const d of both) {
      f.rod(hide, x + 0.21 * d, 0.283, 0.675, 0.26, 0.066, 0.26, 0, 0, pi / 2);
      f.box(trim, x + 0.21 * d, 0.301, 0.803, 0.048, 0.077, 0.017);
      f.rod(c.deep, x + 0.352 * d, 0.283, 0.675, 0.134, 0.016, 0.132, 0, 0, pi / 2);
    }
  }

  function provisions(f, c) {
    const x = 0.942,
      z = -0.757;
    f.box(hide, x, 0.364, z, 0.567, 0.576, 0.437);
    f.rod(c.deep, x, 0.62, z, 0.398, 0.592, 0.401, 0, 0, pi / 2);
    f.box(c.main, x, 0.506, z + 0.226, 0.548, 0.244, 0.051);
    for (const d of both) {
      f.box(char, x + 0.17 * d, 0.443, z + 0.254, 0.06, 0.518, 0.047);
      f.hoop(trim, x + 0.17 * d, 0.377, z + 0.287, 0.049, 0.012);
      f.rod(c.main, x + 0.272 * d, 0.628, z, 0.43, 0.07, 0.423, 0, 0, pi / 2);
      f.rod(oak, x + 0.314 * d, 0.628, z, 0.171, 0.025, 0.171, 0, 0, pi / 2);
    }
    f.beam(oak, [0.932, 0.309, -0.863], [1.061, 0.978, -0.909], 0.077);
    f.hoop(cup, 1.051, 1.039, -0.914, 0.087, 0.024);
    // A leather bottle and two hammered cups stand at the near foot.
    f.orb(hide, 0.866, 0.261, -0.201, 0.31, 0.361, 0.196);
    f.rod(gold, 0.866, 0.452, -0.201, 0.119, 0.084, 0.116);
    f.rod(oak, 0.866, 0.52, -0.201, 0.069, 0.071, 0.071);
    for (let j = 0; j < 2; j++) {
      const x = 0.999 + j * 0.144,
        z = 0.281 + j * 0.183;
      f.turn(
        cup,
        x,
        0.043,
        z,
        [
          [0, 0.083],
          [0.164, 0.102],
          [0.167, 0.092],
          [0.021, 0.071],
          [0.019, 0],
        ],
        1,
        9,
      );
      f.hoop(trim, x, 0.211, z, 0.101, 0.009, pi / 2);
      f.hoop(cup, x - 0.122, 0.124, z, 0.055, 0.012);
    }
  }

  const pan = [1.07, 0.627, 1.551];
  function hearth(a, f) {
    const [x, y, z] = pan;
    for (let j = 0; j < 11; j++) {
      const t = (j * tau) / 11;
      f.rock(
        granite,
        x + 0.368 * sin(t),
        0.064,
        z + 0.368 * cos(t),
        0.278,
        0.196,
        0.212,
        0,
        t,
        0.273 * cos(j),
      );
    }
    for (let j = 0; j < 3; j++) {
      const u = sin((j * tau) / 3),
        v = cos((j * tau) / 3);
      f.beam(iron, [x + u * 0.262, 0.041, z + v * 0.262], [x + u * 0.135, y - 0.223, z + v * 0.135], 0.063);
    }
    f.rod(iron, x, 0.221, z, 0.34, 0.069, 0.348);
    f.hoop(trim, x, 0.217, z, 0.183, 0.016, pi / 2);
    fire(a, f, x, y, z, 0.748);
    // The bowl and spark guard sit outside the open aisle.
    for (let j = 0; j < 8; j++) {
      const t = j * pi * 0.25,
        u = sin(t),
        v = cos(t);
      f.beam(bronze, [x + 0.342 * u, y, z + 0.342 * v], [x + 0.311 * u, y + 0.348, z + 0.311 * v], 0.028);
      f.rock(coal, x + 0.197 * u, y - 0.006, z + 0.197 * v, 0.131, 0.098, 0.154);
    }
    f.hoop(trim, x, y + 0.348, z, 0.318, 0.017, pi / 2);
    f.hoop(cup, x, y + 0.269, z, 0.326, 0.012, pi / 2);
  }

  // Shade the actual coloured cloth and metal by distance to the brazier
  // and lanterns. Reusing these two uniforms avoids an extra scene light
  // and shader changes across every tree and character at each move.
  function reflect(material, heat) {
    const compile = material.onBeforeCompile.bind(material),
      key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => "bivouac/" + key;
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.uniforms.campWarmth = heat;
      shader.vertexShader =
        "varying vec3 campPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncampPoint=position;",
        );
      shader.fragmentShader =
        "uniform vec2 campWarmth;varying vec3 campPoint;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
         vec3 lampDelta=vec3(abs(campPoint.x)-1.04,campPoint.y-2.154,campPoint.z-.89);
         vec3 flameDelta=campPoint-vec3(1.07,.773,1.551);
         float bounce=campWarmth.x/(.31+dot(flameDelta,flameDelta))+
           campWarmth.y/(.19+dot(lampDelta,lampDelta));
         outgoingLight+=vec3(1.,.371,.082)*(.061+.74*diffuseColor.rgb)*bounce;
         #include <opaque_fragment>`,
        );
    };
  }

  function furnish(style, dye) {
    const c = palette(dye),
      f = new Work(),
      root = new T.Group();
    const a = { root, style, dye, parts: [], sprites: [], heat: { value: new T.Vector2() } };
    root.name = names[style];
    [pavilion, shelter, canopy][style](f, c);
    bedding(f, c);
    provisions(f, c);
    hearth(a, f);
    const sources = new Set(f.parts.keys()),
      owned = new Set();
    const fittings = Art.patina.bake(f, true);
    for (const m of fittings.children)
      if (m.isMesh && !sources.has(m.material)) {
        owned.add(m.material);
        if (!m.material.isMeshBasicMaterial) reflect(m.material, a.heat);
      }
    const shade = Art.shadow(4.753, 4.414, 0.61);
    const radiance = Art.shadow(2.512, 2.487, 0.782);
    radiance.name = "Warm floor";
    radiance.position.set(pan[0], 0.061, pan[2]);
    radiance.material.map = Art.haze;
    radiance.material.color.setHex(0xff721d);
    radiance.material.blending = T.AdditiveBlending;
    a.light = radiance.material;
    root.add(shade, fittings, radiance);
    root.traverse((o) => {
      if (o.isSprite) a.sprites.push(o);
    });
    a.cut = shutter(root, owned, true);
    return a;
  }

  // Keep the personal stitched texture even when trying another tent.
  // Rebuild it independently on an actual change of cloth or embroidery.
  function colours(state, group, s) {
    const f = s.flagstaff,
      stitch = s.stitch?.on ? s.stitch : null;
    const code = f?.level && !f.hidden ? 1 + (((f.metal * 6 + f.dye) * 6 + f.crest) * 4 + f.cut) : 0;
    if (state.code === code && (!code || (state.dots === stitch?.dots && state.edge === stitch?.edge)))
      return;
    if (state.banner) Art.release(state.banner);
    state.banner = null;
    state.code = code;
    state.dots = stitch?.dots;
    state.edge = stitch?.edge;
    if (!code) return;
    const flag = (state.banner = FrostFlagstaffArt.banner(s));
    flag.position.set(-1.244, 0.023, 1.421);
    flag.scale.setScalar(0.756);
    flag.rotation.y = 0.197;
    group.add(flag);
    state.cut = shutter(flag, new Set(), true);
  }
  const stores = new WeakMap();
  function build(view) {
    const group = new T.Group();
    group.name = "Wilderness camp";
    stores.set(group, {});
    step(view, group, 0);
    return group;
  }
  function step(view, group, dt) {
    const state = stores.get(group),
      g = view.game,
      s = g.s;
    const camp = g.range && (g.range.pitch ?? s.range?.tent);
    if (!camp) {
      if (state.fit) {
        Art.release(state.fit.root);
        if (state.banner) Art.release(state.banner);
        stores.set(group, {});
        if (view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
      }
      group.visible = false;
      return;
    }
    const { x, z, angle, style, dye } = camp;
    const change = !state.fit || state.fit.style !== style || state.fit.dye !== dye;
    const move = group.position.x !== x || group.position.z !== z || group.rotation.y !== angle;
    if (change) {
      if (state.fit) Art.release(state.fit.root);
      state.fit = furnish(style, dye);
      group.add(state.fit.root);
    }
    if ((change || move) && view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
    colours(state, group, s);
    group.position.set(x, 0, z);
    group.rotation.y = angle;
    const scout = g.range.scout,
      focus = scout || g.h;
    const d2 = (focus.x - x) ** 2 + (focus.z - z) ** 2;
    const camera = view.camera;
    // This is a landmark, visible through the same haze as the inns.
    const reach = scout ? (view.scene?.fog?.far || 82) + 4 : camera.isPerspectiveCamera ? 68 : 33;
    group.visible = d2 < reach * reach;
    if (!group.visible) return;
    const a = state.fit;
    a.air = FrostFlagstaffArt.breeze(view, angle, a.local ??= {});
    const t = view.feedback === 0 ? 0 : g.time;
    const night = max(0, sin((g.range.sun || 0) * tau));
    const glow = 0.85 + 0.063 * sin(10.47 * t) + 0.041 * cos(15.161 * t);
    a.heat.value.set(glow * (0.177 + 0.851 * night), 0.074 + 0.29 * night);
    a.light.opacity = glow * (0.394 + 0.417 * night);
    const target = g.range.pitch || g.range.scout ? null : g.h;
    const altitude = view.rangeGround?.userData.highlands?.altitude;
    a.cut.update(camera, target, g.range.ride, altitude?.(g.h.x,g.h.z));
    for (const advance of a.parts) advance(t, dt);
    for (const sprite of a.sprites) a.cut.clear(sprite, altitude?.(x,z));
    if (state.banner) {
      const pole = angle + state.banner.rotation.y;
      state.banner.userData.wind(t, FrostFlagstaffArt.breeze(view, pole, state.wind ??= {}));
      state.cut.update(camera, target, g.range.ride, altitude?.(g.h.x,g.h.z));
    }
  }
  return { build, step };
})();
