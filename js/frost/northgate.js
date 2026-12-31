"use strict";
// The north arch faces the market. A seal hangs from every second
// voussoir, leaving the keystone for a final wind rose. All fittings
// share the town's materials and are baked together, even the lamplight.
Art.northgate = (() => {
  const { T, Form, alloy, lit, tau } = Art;
  const { sin, cos, abs } = Math;
  const iron = alloy(0x322d34),
    bronze = alloy(0xae6334),
    gold = alloy(0xf1be65),
    pearl = lit(0xffe7ae),
    honey = lit(0xffbd58);
  const flanks = [-1, 1];
  // West to east in the same order as the six seals in FrostWaypost.
  // Wool, vitreous enamel, coloured glass.
  const regions = [
    [0x20865c, 0x085443, 0x7affbd],
    [0xc63830, 0x8d2126, 0xff8144],
    [0x6f9dd3, 0x285080, 0xa3deff],
    [0x168a9f, 0x0b485a, 0x62e2f6],
    [0x8f4780, 0x532544, 0xffabb7],
    [0xd18924, 0x80401c, 0xffd259],
  ];

  // A dark lip catches the relief on the underside of each raised device.
  // Slightly cant the faces down so the designs read from the stairs.
  const tilt = 0.145,
    c = cos(tilt),
    s = sin(tilt);
  function medal(f, x, y, z, r, enamel) {
    const place = (a, b, h) => [x + a * r, y + (b * c - h * s) * r, z + (b * s + h * c) * r];
    const ring = (paint, profile) =>
      f.turn(
        paint,
        x,
        y,
        z,
        profile.map(([h, m]) => [h * r, m * r]),
        1,
        28,
        tau * 0.25 + tilt
      );
    ring(iron, [
      [-0.086, 0],
      [-0.086, 0.94],
      [-0.012, 1],
      [0.116, 0.982],
      [0.139, 0.8],
    ]);
    ring(bronze, [
      [0.048, 1],
      [0.157, 0.991],
      [0.205, 0.9],
      [0.16, 0.797],
    ]);
    ring(gold, [
      [0.139, 0.999],
      [0.185, 0.974],
      [0.204, 0.939],
      [0.203, 0.917],
    ]);
    ring(gold, [
      [0.192, 0.853],
      [0.221, 0.812],
      [0.203, 0.771],
    ]);
    ring(enamel, [
      [0.166, 0.808],
      [0.193, 0.751],
      [0.212, 0],
    ]);
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      f.rock(gold, ...place(0.888 * cos(a), 0.888 * sin(a), 0.204), r * 0.067, r * 0.07, r * 0.084);
    }
    // Small concave silhouettes, triangulated once when returning home.
    function emboss(points, paint = pearl, lift = 0) {
      const contour = points.map(([a, b]) => new T.Vector2(a, b));
      if (T.ShapeUtils.isClockWise(contour)) contour.reverse();
      const face = contour.map((p) => place(p.x * 0.75, p.y * 0.75, 0.263 + lift));
      for (const indices of T.ShapeUtils.triangulateShape(contour, []))
        f.face(
          paint,
          indices.map((i) => face[i])
        );
      const rim = contour.map((p) => place(p.x * 0.75, p.y * 0.75, 0.193 + lift));
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        f.face(bronze, [rim[i], rim[j], face[j], face[i]]);
      }
    }
    return emboss;
  }
  function emblem(draw, id) {
    // Tapered antlers and the two facets of the stag's long nose.
    if (id === 0) {
      for (const d of flanks) {
        const mirror = (ps) => ps.map(([x, y]) => [x * d, y]);
        draw(
          mirror([
            [0.09, 0.13],
            [0.24, 0.43],
            [0.25, 0.77],
            [0.37, 0.55],
            [0.53, 0.78],
            [0.51, 0.47],
            [0.72, 0.55],
            [0.59, 0.3],
            [0.32, 0.25],
            [0.16, 0.056],
          ])
        );
        draw(
          mirror([
            [0.16, 0.058],
            [0.67, 0.199],
            [0.45, -0.07],
            [0.23, -0.12],
          ]),
          honey
        );
        draw(
          mirror([
            [0, 0.22],
            [0.26, 0.08],
            [0.21, -0.33],
            [0.114, -0.69],
            [0, -0.81],
          ]),
          d > 0 ? honey : pearl,
          0.032
        );
        draw(
          mirror([
            [0.069, -0.153],
            [0.223, -0.108],
            [0.118, -0.256],
          ]),
          iron,
          0.068
        );
      }
    } else if (id === 1) {
      // Coals in a brazier, with a hotter inner tongue.
      draw([
        [-0.64, -0.19],
        [-0.19, -0.23],
        [0.67, -0.19],
        [0.45, -0.46],
        [0.14, -0.5],
        [0.12, -0.63],
        [0.41, -0.72],
        [-0.41, -0.72],
        [-0.12, -0.63],
        [-0.14, -0.5],
        [-0.45, -0.46],
      ]);
      draw(
        [
          [-0.43, -0.091],
          [-0.55, 0.129],
          [-0.411, 0.48],
          [-0.282, 0.21],
          [-0.02, 0.84],
          [0.28, 0.39],
          [0.3, 0.16],
          [0.519, 0.396],
          [0.52, 0.059],
          [0.37, -0.091],
        ],
        honey
      );
      draw(
        [
          [-0.203, -0.08],
          [-0.079, 0.207],
          [0.012, 0.43],
          [0.21, -0.08],
        ],
        pearl,
        0.04
      );
    } else if (id === 2) {
      // A split quill with a snow crystal above the left barb.
      draw([
        [-0.56, -0.72],
        [-0.37, -0.306],
        [-0.412, 0.08],
        [-0.177, -0.032],
        [-0.248, 0.314],
        [0.119, 0.62],
        [0.529, 0.696],
        [0.514, 0.297],
        [0.349, 0.05],
        [0.119, 0.018],
        [0.25, -0.087],
        [-0.008, -0.289],
        [-0.27, -0.327],
        [-0.454, -0.77],
      ]);
      draw(
        [
          [-0.31, -0.305],
          [0.036, 0.23],
          [0.354, 0.537],
          [0.012, 0.093],
        ],
        iron,
        0.029
      );
      draw(
        [
          [-0.614, 0.268],
          [-0.538, 0.45],
          [-0.61, 0.636],
          [-0.446, 0.55],
          [-0.27, 0.624],
          [-0.35, 0.45],
          [-0.261, 0.28],
          [-0.434, 0.377],
        ],
        honey
      );
    } else if (id === 3) {
      draw([
        [-0.763, -0.297],
        [0.778, -0.248],
        [0.534, -0.502],
        [0.148, -0.65],
        [-0.44, -0.568],
      ]);
      draw(
        [
          [-0.069, -0.123],
          [-0.069, 0.817],
          [0.03, 0.817],
          [0.276, 0.672],
          [0.03, 0.574],
          [0.03, -0.12],
        ],
        honey
      );
      draw([
        [0.121, 0.556],
        [0.59, 0.074],
        [0.718, -0.134],
        [0.128, -0.147],
      ]);
      draw(
        [
          [-0.17, 0.411],
          [-0.18, -0.14],
          [-0.698, -0.188],
          [-0.36, 0.107],
        ],
        honey
      );
    } else if (id === 4) {
      // Harbour light, roof, gallery, and spreading beams.
      draw([
        [-0.347, 0.37],
        [0, 0.79],
        [0.35, 0.37],
      ]);
      draw(
        [
          [-0.232, 0.253],
          [0.23, 0.253],
          [0.23, -0.094],
          [-0.232, -0.094],
        ],
        honey
      );
      draw([
        [-0.442, -0.178],
        [0.448, -0.178],
        [0.241, -0.33],
        [0.38, -0.756],
        [-0.37, -0.756],
        [-0.217, -0.335],
      ]);
      for (const d of flanks)
        draw([
          [d * 0.352, 0.134],
          [d * 0.778, 0.379],
          [d * 0.88, 0.072],
          [d * 0.354, 0.012],
        ]);
    } else {
      draw([
        [-0.062, -0.844],
        [0, 0.675],
        [0.056, -0.844],
      ]);
      draw(
        [
          [0, 0.339],
          [-0.126, 0.604],
          [0, 0.875],
          [0.127, 0.604],
        ],
        honey
      );
      for (const d of flanks)
        for (let j = 0; j < 3; j++) {
          const h = 0.164 - 0.281 * j;
          draw(
            [
              [d * 0.061, h],
              [d * 0.167, h + 0.222],
              [d * 0.457, h + 0.38],
              [d * 0.368, h + 0.096],
              [d * 0.184, h - 0.056],
            ],
            d > 0 ? honey : pearl
          );
        }
    }
  }

  // The rolled edge stays at the yard. Lower folds open into a pair
  // of weighted points, leaving room for the suspended lamp to swing.
  function silk(f, x, y, z, id) {
    const [wool] = regions[id];
    const point = (u, v) => {
      const wave = sin(8 * u + 0.7 * id + 3 * v);
      const hem = 1.68 - 0.481 * Math.max(0, 1 - abs(u) * 1.48) - 0.089 * abs(u);
      const ripple = 0.016 * wave + 0.014 * cos(15 * u - v);
      return [
        x + 0.328 * u + v * v * 0.042 * sin(id * 7 + 0.37),
        y + 0.399 - v * hem + 0.054 * v * v * wave,
        z - 0.129 + v * (ripple + 0.03 * sin(3 * v + id) + 0.055 * v),
      ];
    };
    const across = [
      -1, -0.933, -0.856, -0.749, -0.632, -0.472, -0.247, 0, 0.247, 0.472, 0.632, 0.749, 0.856, 0.933, 1,
    ];
    const rows = [0, 0.043, 0.146, 0.302, 0.469, 0.621, 0.737, 0.842, 0.897, 0.937, 0.968, 1];
    for (let i = 1; i < across.length; i++)
      for (let j = 1; j < rows.length; j++) {
        const a = across[i - 1],
          b = across[i],
          h = rows[j - 1],
          k = rows[j];
        const band = i === 2 || i === across.length - 2 || j === 9 || j === 11;
        const stitch = band ? gold : wool;
        const occlusion = j < 4 ? 0.71 : 0.96;
        f.face(stitch, [point(a, h), point(a, k), point(b, k), point(b, h)], undefined, [
          occlusion,
          1.06,
          1,
          occlusion,
        ]);
      }
    for (const d of flanks) {
      const tip = point(0.632 * d, 1);
      f.rock(gold, ...tip, 0.058, 0.099, 0.049);
      f.tip(wool, tip[0], tip[1] - 0.085, tip[2], 0.061, 0.132, 0.058);
    }
  }
  function halo(f, x, y, z, tint, r) {
    f.face({ material: Art.spill, tint }, [
      [x - r, y - r, z],
      [x + r, y - r, z],
      [x + r, y + r, z],
      [x - r, y + r, z],
    ]);
  }
  function lantern(f, x, y, z, glass) {
    f.hoop(gold, x, y - 0.411, z, 0.08, 0.018, 0, 0, 0, 12);
    f.hoop(iron, x, y - 0.52, z, 0.059, 0.017, 0, tau / 4, 0, 10);
    f.turn(
      bronze,
      x,
      y,
      z,
      [
        [-0.704, 0.187],
        [-0.664, 0.199],
        [-0.612, 0.107],
        [-0.569, 0.065],
        [-0.547, 0.028],
      ],
      1,
      8
    );
    f.rod(gold, x, y - 0.689, z, 0.408, 0.032, 0.408);
    // Chamfered glass with bright candlelight in the middle panes.
    const shade = [-0.703, -0.758, -0.861, -0.995, -1.04],
      radius = [0.107, 0.145, 0.153, 0.106, 0.068];
    const pane = (i, j) => [
      x + radius[j] * sin((tau * i) / 8),
      y + shade[j],
      z + radius[j] * cos((tau * i) / 8),
    ];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 8; i++) {
        const tint = j === 0 || j === 3 ? glass : j === 1 ? 0xffba58 : 0xffeeab;
        f.face(lit(tint), [pane(i, j), pane(i, j + 1), pane(i + 1, j + 1), pane(i + 1, j)]);
      }
    for (let i = 1; i < 8; i += 2) {
      f.sweep(
        iron,
        shade.map((_, j) => [...pane(i, j), 0.014]),
        5
      );
    }
    f.rod(bronze, x, y - 0.758, z, 0.306, 0.022, 0.306);
    f.turn(
      gold,
      x,
      y,
      z,
      [
        [-1.139, 0.016],
        [-1.076, 0.089],
        [-1.044, 0.102],
        [-0.999, 0.151],
        [-0.983, 0.101],
      ],
      1,
      8
    );
    f.rock(lit(glass), x, y - 1.148, z, 0.069, 0.135, 0.078);
    halo(f, x, y - 0.879, z + 0.169, 0xff9545, 0.544);
  }
  function pennant(f, id) {
    const step = [-6, -4, -2, 2, 4, 6][id],
      a = (tau * step) / 38;
    const x = sin(a) * 3.69,
      y = 3.34 + cos(a) * 3.69,
      z = -9.797;
    const [, enamel, glass] = regions[id];
    // The wall plates follow the bronze rib. The hanging yards stay level.
    f.rod(bronze, x, y, -10.391, 0.329, 0.089, 0.329, tau * 0.25);
    f.beam(iron, [x, y, -10.387], [x, y, z - 0.011], 0.108);
    f.beam(bronze, [x, y, -10.374], [x, y + 0.396, z - 0.142], 0.067);
    f.rod(gold, x, y + 0.396, z - 0.132, 0.067, 0.772, 0.067, 0, 0, tau * 0.25);
    for (const d of flanks) f.rock(bronze, x + d * 0.38, y + 0.396, z - 0.132, 0.089, 0.111, 0.096);
    silk(f, x, y, z, id);
    lantern(f, x, y, z + 0.023, glass);
    emblem(medal(f, x, y, z, 0.379, enamel), id);
  }

  // Six lit lenses around a mariner's rose. The wings follow the curve
  // above the existing stonework, between the two tower pennants.
  function windrose(f) {
    const y = 7.03,
      z = -9.801;
    f.rod(iron, 0, y, -10.112, 0.384, 0.648, 0.384, tau * 0.25);
    const scale = 0.61;
    const draw = medal(f, 0, y, z, scale, 0x093f4d);
    for (let i = 0; i < 8; i++) {
      const angle = (i * tau) / 8,
        reach = i % 2 ? 0.671 : 0.954;
      const p = (a, r) => [sin(angle + a) * r, cos(angle + a) * r];
      draw([p(0, 0), p(-tau / 16, 0.329), p(0, reach)], i % 2 ? gold : pearl);
      draw([p(0, 0), p(tau / 16, 0.329), p(0, reach)], i % 2 ? bronze : honey);
    }
    f.rock(gold, 0, y - 0.022, z + 0.156, 0.295, 0.295, 0.159);
    f.rock(lit(0x9bffef), 0, y - 0.026, z + 0.225, 0.186, 0.189, 0.093);
    halo(f, 0, y, z + 0.29, 0x83e2f4, 0.416);
    for (let i = 0; i < 6; i++) {
      const a = (tau * (i + 0.5)) / 6,
        x = cos(a) * 0.524,
        dy = sin(a) * 0.524;
      f.rock(lit(regions[i][2]), x, y + c * dy - 0.017, z + s * dy + 0.134, 0.104, 0.109, 0.078);
    }
    for (const d of flanks) {
      const place = (x, h, offset = 0) => [x * d, y + h, z + offset];
      // Share the swept spine's stations with the roots of the quills.
      // From directly below, even a small offset shows against the sky.
      const spine = Array.from({ length: 6 }, (_, i) => [
        0.435 + 0.214 * i,
        0.275 + 0.063 * i + 0.009 * i * i,
      ]);
      f.sweep(
        bronze,
        spine.map(([x, h], i) => [...place(x, h), 0.054 - 0.0074 * i]),
        6
      );
      for (let i = 0; i + 1 < spine.length; i++) {
        const [x, h] = spine[i],
          [next, rise] = spine[i + 1];
        const left = place(x, h),
          right = place(next, rise);
        const root = place(0.5 * (x + next), 0.5 * (h + rise), 0.056);
        const end = place(x + 0.225 + 0.03 * i, h + 0.421 - 0.026 * i, -0.024);
        f.face(gold, [left, root, end]);
        f.face(bronze, [right, end, root]);
        if (i < 4) f.face(gold, [root, right, place(x + 0.286, h - 0.047, 0.024)]);
      }
      f.rock(gold, ...place(0, 0.682 * d), 0.26, 0.456, 0.168);
      f.rock(honey, ...place(0, 0.784 * d, 0.074), 0.114, 0.315, 0.067);
    }
  }
  function build(view) {
    const stamps = (view.game.s.lanes?.stamps || 0) & 63;
    const f = new Form();
    for (let i = 0; i < regions.length; i++) if (stamps & (1 << i)) pennant(f, i);
    if (stamps === 63) windrose(f);
    const group = f.bake();
    group.name = "North gate · road seals";
    return group;
  }
  return { build };
})();
