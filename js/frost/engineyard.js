"use strict";
// All dimensions use local metres. Forward (+Z) is the public work bay.
// Only the timber engine moves. Its turntable bears on the upper deck.
Art.engineyard = (() => {
  const { Form, pi, tile, alloy } = Art,
    B = FrostBorough;
  const { block, ashlar, granite, cut, post, oak, pine, char, iron, trim, bronze, dark, canvas, red, glass } =
    Art.townKit;
  const both = [-1, 1],
    deck = 3.21;
  const metal = alloy(0x465468),
    green = alloy(0x3c7770),
    tin = alloy(0xabb0b4);
  const clinker = tile(2, 0x854d3a),
    sill = tile(4, 0x70675f);
  const timber = tile(0, 0xce9364),
    soot = tile(4, 0x473f3b);

  // Hammered heads have four bevels, not a separate sphere per nail.
  function rivet(f, m, x, y, z, r) {
    const rim = [
      [x - r, y, z],
      [x, y - r, z],
      [x + r, y, z],
      [x, y + r, z],
    ];
    for (let i = 0; i < 4; i++)
      f.face(m, [rim[i], rim[(i + 1) % 4], [x, y, z + r * 0.567]], undefined, [0.712, 0.791, 1.186]);
  }
  function strap(f, x, y, z, w, h, m = metal) {
    f.box(m, x, y, z, w, h, 0.056);
    const dx = w > h ? w * 0.363 : 0,
      dy = w > h ? 0 : h * 0.351;
    for (const side of both) rivet(f, trim, x + dx * side, y + dy * side, z + 0.03, 0.031);
  }
  function chain(f, x, y, z, links) {
    // Every other link turns through the previous one. Leave a real
    // opening rather than painting chain on the stonework behind it.
    for (let k = 0; k < links; k++) {
      const a = k % 2 ? 0.967 : -0.48,
        u = Math.cos(a),
        v = Math.sin(a);
      const pt = (i, r) => {
        const b = (i * pi) / 4,
          w = r * Math.cos(b);
        return [x + u * w, y - 0.117 * k + Math.sin(b) * (r + 0.027), z + v * w];
      };
      for (let j = 0; j < 8; j++)
        f.face(j > 3 ? metal : bronze, [pt(j, 0.029), pt(j, 0.052), pt(j + 1, 0.052), pt(j + 1, 0.029)]);
    }
  }
  function medallion(f, x, y, z, dye, scale = 1) {
    const shield = canvas(dye);
    const ring = (i, r, depth) => [
      x + Math.sin((i * pi) / 4) * r * scale,
      y + Math.cos((i * pi) / 4) * r * scale,
      z + depth * scale,
    ];
    const m = scale;
    for (let i = 0; i < 8; i++) {
      f.face(iron, [ring(i, 0.411, 0), ring(i, 0.384, 0.081), ring(i + 1, 0.384, 0.081), ring(i + 1, 0.411, 0)]);
      f.face(trim, [
        ring(i, 0.384, 0.081),
        ring(i, 0.331, 0.095),
        ring(i + 1, 0.331, 0.095),
        ring(i + 1, 0.384, 0.081),
      ]);
      f.face(shield, [ring(i, 0.331, 0.095), [x, y, z + 0.133 * m], ring(i + 1, 0.331, 0.095)]);
    }
    // Twin sledges against the enamel badge.
    for (const d of both) {
      f.beam(
        pine,
        [x - 0.154 * d * m, y - 0.194 * m, z + 0.15 * m],
        [x + 0.136 * d * m, y + 0.143 * m, z + 0.158 * m],
        0.038 * m,
      );
      f.box(
        trim,
        x + 0.128 * d * m,
        y + 0.124 * m,
        z + 0.166 * m,
        0.214 * m,
        0.094 * m,
        0.063 * m,
        0,
        0,
        -d * 0.709,
      );
      rivet(f, iron, x + 0.128 * d * m, y + 0.124 * m, z + 0.201 * m, 0.024 * m);
    }
    rivet(f, trim, x, y - 0.019 * m, z + 0.179 * m, 0.049 * m);
  }
  function turntable(f, tier, paint) {
    // A deep under-deck blocks daylight between adjacent planks.
    f.box(char, 0, 3.145, 0, 4.088, 0.114, 4.088);
    f.box(char, 0, 3.145, 0, 4.946, 0.114, 3.189);
    f.box(char, 0, 3.145, 0, 3.189, 0.114, 4.946);
    const rr = 2.49;
    const rim = (x) => Math.min(rr, 2 * rr - 0.883 - Math.abs(x));
    for (let j = -9; j <= 9; j++) {
      const a = ((j - 0.493) * rr) / 9.5,
        b = ((j + 0.493) * rr) / 9.5;
      f.face(
        [timber, oak, pine, oak][(j + 11) % 4],
        [
          [a, deck, rim(a)],
          [b, deck, rim(b)],
          [b, deck, -rim(b)],
          [a, deck, -rim(a)],
        ],
        undefined,
        [0.701, 0.882, 0.865, 0.637],
      );
    }
    const axle = (i, r, h) => [r * Math.sin((i * pi) / 16), deck + h, r * Math.cos((i * pi) / 16)];
    // The iron circle and its tapered cleats surround the 1.64 m bed.
    for (let i = 0; i < 32; i++) {
      f.face(iron, [
        axle(i, 1.841, 0.037),
        axle(i, 1.841, -0.038),
        axle(i + 1, 1.841, -0.038),
        axle(i + 1, 1.841, 0.037),
      ]);
      f.face(metal, [
        axle(i, 1.642, 0.037),
        axle(i, 1.841, 0.037),
        axle(i + 1, 1.841, 0.037),
        axle(i + 1, 1.642, 0.037),
      ]);
      f.face(tier > 1 ? trim : bronze, [
        axle(i, 1.692, 0.041),
        axle(i, 1.733, 0.041),
        axle(i + 1, 1.733, 0.041),
        axle(i + 1, 1.692, 0.041),
      ]);
      if (i % 2 === 0) {
        const [x, y, z] = axle(i, 1.932, 0.042);
        f.box(tier === 3 ? paint : iron, x, y, z, 0.227, 0.078, 0.434, 0, (i * pi) / 16);
        f.box(trim, x * 1.025, y + 0.042, z * 1.025, 0.067, 0.052, 0.076, 0, (i * pi) / 16);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4,
        axis = i % 2 ? (rr * 2 - 0.883) * 0.7071068 : rr;
      const length = i % 2 ? 1.25 : (rr - 0.883) * 2;
      const x = Math.sin(a),
        z = Math.cos(a);
      f.box(tier === 1 ? char : metal, x * axis, 3.061, z * axis, length + 0.033, 0.313, 0.124, 0, a);
      f.box(tier === 3 ? bronze : iron, x * axis, 3.207, z * axis, length + 0.045, 0.056, 0.202, 0, a);
      f.box(paint, x * axis, 3.229, z * axis, length - 0.126, 0.029, 0.132, 0, a);
      for (const d of both) {
        const end = (length * 0.5 - 0.092) * d;
        f.box(
          tier === 3 ? trim : bronze,
          x * axis + end * z,
          3.246,
          z * axis - end * x,
          0.102,
          0.052,
          0.215,
          0,
          a,
        );
      }
      // Surveyors align the resting arm with the forge's public front.
      // Only that pair of sight marks has the longer, split arrowhead.
      const tip = tier === 3 ? trim : bronze;
      const mark = (u, r) => [x * r + u * z, deck + 0.011, z * r - u * x];
      const base = axis - 0.352;
      for (const d of both) {
        f.face(tip, [mark(d * 0.137, base), mark(0, base + 0.078), mark(0, base + 0.205)]);
        if (i === 0)
          f.face(trim, [
            mark(d * 0.264, base - 0.055),
            mark(d * 0.114, base + 0.077),
            mark(d * 0.248, base + 0.037),
          ]);
      }
    }
  }

  // The two occupations share this aperture. Keep the bed clear for
  // the stoker's coals and the end of the bellows at (-2.53,1.065,1.48).
  function hearth(f) {
    const x = -1.64;
    f.box(soot, x, 1.314, 0.809, 1.726, 2.453, 0.493);
    f.box(clinker, x, 0.548, 1.206, 1.628, 0.925, 0.495);
    f.box(sill, x, 0.21, 1.228, 1.701, 0.262, 0.549);
    f.box(iron, x, 0.914, 1.215, 1.707, 0.202, 0.508);
    f.box(dark, x, 1.281, 1.066, 1.07, 0.632, 0.032);
    f.box(sill, x, 0.739, 1.459, 1.593, 0.143, 0.083);
    f.box(iron, x, 0.547, 1.464, 0.66, 0.34, 0.062);
    for (let j = -3; j <= 3; j++) f.box(metal, x + j * 0.071, 0.545, 1.502, 0.028, 0.223, 0.033);
    for (const d of both) {
      for (let j = 0; j < 4; j++) {
        f.box(
          j === 3 ? granite : j % 2 ? clinker : red,
          x + 0.621 * d,
          1.089 + j * 0.164,
          1.218,
          0.312,
          0.157,
          0.485,
        );
      }
      f.box(sill, x + d * 0.723, 0.487, 1.373, 0.157, 0.367, 0.245);
      rivet(f, bronze, x + 0.754 * d, 0.922, 1.473, 0.047);
      strap(f, x + 0.611 * d, 1.267, 1.483, 0.117, 0.439);
    }
    for (let j = 0; j <= 10; j++) {
      const crown = j === 5;
      const pt = (i, outer, z) => [
        x + (outer ? 0.829 : 0.471) * Math.cos((i * pi) / 11),
        1.603 + (outer ? 0.465 : 0.203) * Math.sin((i * pi) / 11),
        z,
      ];
      const a = j + 0.018,
        b = j + 0.982,
        lip = crown ? 1.513 : 1.468;
      const m = crown ? cut : j % 2 ? red : clinker;
      f.face(m, [pt(a, 0, lip), pt(a, 1, lip), pt(b, 1, lip), pt(b, 0, lip)]);
      f.face(soot, [pt(a, 0, 1.02), pt(a, 0, lip), pt(b, 0, lip), pt(b, 0, 1.02)]);
      f.face(granite, [pt(a, 1, lip), pt(a, 1, 1.025), pt(b, 1, 1.025), pt(b, 1, lip)]);
    }
    f.box(iron, x, 2.069, 1.229, 1.768, 0.114, 0.644);
    const hood = (u, k) => [x + u * (k ? 0.476 : 0.883), k ? 2.531 : 2.125, k ? 1.059 : 1.545];
    for (let i = -3; i < 3; i++) {
      const a = i / 3,
        b = (i + 1) / 3;
      f.face(
        i % 2 ? metal : green,
        [hood(a, 0), hood(b, 0), hood(b, 1), hood(a, 1)],
        undefined,
        [0.567, 0.559, 0.993, 0.871],
      );
      f.beam(bronze, hood(a, 0), hood(a, 1), 0.033);
    }
    f.beam(bronze, hood(1, 0), hood(1, 1), 0.033);
    f.box(iron, -2.447, 1.063, 1.351, 0.167, 0.104, 0.251);
    f.rod(bronze, -2.49, 1.065, 1.468, 0.144, 0.137, 0.144, 0, 0, pi / 2);
  }
  function tools(f, tier) {
    // Slatted tool wall, spare dog tongs and hand hammers. The working
    // stock stays out in the bay so its motion reads against this wood.
    for (let j = 0; j < 11; j++) f.box(j % 3 ? post : oak, 0.613 + j * 0.194, 1.36, 0.817, 0.187, 2.316, 0.092);
    for (const h of [0.43, 0.597, 1.316, 2.116, 2.361])
      f.box(h > 2 ? char : oak, 1.566, h, 0.917, 2.221, 0.098, 0.128);
    for (let j = 0; j < 5; j++) {
      const x = 0.781 + j * 0.393,
        y = 1.942 + 0.068 * (j % 2);
      f.box(bronze, x, 2.074, 1.051, 0.06, 0.109, 0.262);
      if (j % 2) {
        for (const d of both) {
          f.beam(iron, [x + 0.074 * d, 1.408, 1.057], [x - 0.059 * d, 2.037, 1.065], 0.041);
          f.box(tin, x + 0.06 * d, 2.047, 1.067, 0.042, 0.144, 0.052, 0, 0, d * 0.38);
        }
        rivet(f, trim, x, 1.842, 1.082, 0.041);
      } else {
        f.box(timber, x, y - 0.206, 1.08, 0.049, 0.508, 0.055, 0, 0, 0.038);
        f.box(j === 2 ? tin : metal, x, y + 0.044, 1.08, 0.283, 0.121, 0.125);
        f.box(iron, x + 0.074, y + 0.044, 1.08, 0.042, 0.142, 0.139);
      }
    }
    f.box(iron, 1.691, 0.943, 0.956, 1.681, 0.518, 0.311);
    for (let j = 0; j < 4; j++) {
      const x = 1.117 + j * 0.358;
      f.box(j % 2 ? oak : post, x, 0.944, 1.123, 0.339, 0.441, 0.061);
      f.box(trim, x, 0.994, 1.172, 0.104, 0.079, 0.044);
    }
    f.box(timber, 1.694, 1.208, 0.993, 1.797, 0.111, 0.473);
    if (tier > 1) {
      for (const x of [-0.474, 0.261]) chain(f, x, 2.434, 0.81, 6);
      f.box(char, -0.111, 0.983, 0.862, 0.619, 1.789, 0.123);
      f.box(bronze, -0.111, 1.122, 0.939, 0.603, 0.055, 0.032);
    }
  }

  function archway(f, tier, dye) {
    const paint = alloy(dye);
    // Laminated joists over the open apron, with the riveted arch hung
    // from its keystone. No supports pass through the workers' reach.
    f.box(post, 0, 2.81, 3.117, 6.423, 0.426, 0.353);
    f.box(iron, 0, 2.922, 3.292, 6.47, 0.111, 0.122);
    f.box(bronze, 0, 3.031, 3.317, 6.532, 0.072, 0.071);
    f.box(paint, 0, 3.122, 3.175, 6.592, 0.116, 0.464);
    const arc = (u, z) => [u * 3.158, 2.579 + (1 - u * u) * 0.424, z];
    for (let j = -6; j < 6; j++) {
      const a = j / 6,
        b = (j + 1) / 6;
      const p = arc(a, 3.336),
        q = arc(b, 3.336);
      const h = [q[0], 3.041, q[2]];
      f.face(tier > 1 ? metal : char, [p, q, h, [p[0], h[1], h[2]]]);
      f.beam(tier === 3 ? trim : bronze, p, q, 0.1, 0.108);
      rivet(f, tier > 1 ? trim : tin, p[0], p[1] + 0.006, 3.397, 0.048);
    }
    for (const s of both) {
      const x = s * 3.113;
      f.box(char, x, 1.447, 3.074, 0.278, 2.727, 0.347);
      f.box(sill, x, 0.354, 3.079, 0.372, 0.586, 0.437);
      f.box(ashlar, x, 0.654, 3.079, 0.381, 0.122, 0.444);
      f.box(iron, x, 2.461, 3.079, 0.363, 0.202, 0.403);
      for (const h of [0.943, 1.916, 2.31]) strap(f, x, h, 3.282, 0.316, 0.106, iron);
      f.beam(timber, [x, 1.927, 3.041], [x, 2.79, 2.022], 0.163, 0.154);
      if (tier > 1) {
        f.box(paint, x, 2.616, 3.126, 0.378, 0.412, 0.422);
        strap(f, x, 2.578, 3.346, 0.397, 0.112, trim);
      }
      for (let j = 0; j < 3; j++) {
        const u = s * (1.001 + j * 0.556);
        f.box(canvas(dye), u, 2.746, 3.306, 0.419, 0.192, 0.047);
        f.box(trim, u, 2.654, 3.316, 0.389, 0.024, 0.053);
      }
    }
    medallion(f, 0, 2.938, 3.404, dye, 0.967);
  }
  function piling(f) {
    // Split beams and billets under the crane, ready for replacement.
    for (const x of both) f.box(char, x * 0.755, 0.279, 0, 0.204, 0.367, 0.926);
    for (let j = 0; j < 3; j++)
      for (const s of both)
        f.box(j % 2 ? oak : timber, 0.023 * j, 0.51 + j * 0.193, s * 0.19, 1.943 - j * 0.063, 0.174, 0.347);
    for (const x of both) {
      f.box(iron, x * 0.769, 0.99, 0.007, 0.133, 0.051, 0.846);
      f.box(iron, x * 0.769, 0.703, 0.403, 0.127, 0.591, 0.045);
      rivet(f, bronze, x * 0.769, 0.52, 0.427, 0.044);
    }
  }
  function casework(f, tier) {
    // Band saw box with a pair of hinged clasps. A wedge of fresh
    // ammunition in the open tray separates it from the market crates.
    f.box(char, 0, 0.429, 0, 1.413, 0.669, 0.673);
    for (let j = 0; j < 4; j++) f.box(oak, 0, 0.211 + j * 0.155, 0.342, 1.358, 0.145, 0.027);
    for (const x of [-0.599, -0.274, 0.274, 0.599]) {
      f.box(iron, x, 0.435, 0.369, 0.088, 0.722, 0.04);
      f.box(iron, x, 0.773, 0, 0.088, 0.042, 0.778);
      rivet(f, trim, x, 0.683, 0.394, 0.036);
    }
    for (let j = -2; j <= 2; j++) {
      f.rock(j % 2 ? granite : sill, 0.253 * j, 0.843, 0.071, 0.253, 0.264, 0.258);
      if (tier > 1 && j < 2) f.rock(granite, 0.121 + 0.239 * j, 1.017, 0.037, 0.242, 0.266, 0.261);
    }
    f.box(metal, 0, 0.583, 0.386, 0.228, 0.243, 0.053);
    f.box(trim, 0, 0.568, 0.416, 0.143, 0.097, 0.017);
  }
  function frame(f, t, kit) {
    // Ashlar box behind the forge. Side and rear galleries can all
    // face a public street, including a lot built against the seawall.
    const tier = t.l;
    f.box(sill, 0, 1.271, -1.003, 5.377, 2.406, 3.437);
    f.box(block, 0, 0.453, -1.003, 5.681, 0.691, 3.616);
    f.box(granite, 0, 0.888, -1.003, 5.552, 0.187, 3.543);
    for (let j = 0; j < 4; j++) {
      const wall = new Form(),
        front = j === 0,
        end = j === 2;
      const count = front || end ? 3 : 2,
        span = front || end ? 5.28 : 3.416;
      for (let i = 0; i <= count; i++) {
        const x = (i / count - 0.5) * span;
        wall.box(post, x, 1.708, 0, 0.155, 1.936, 0.158);
        if (i === count || front) continue;
        const m = x + (span / count) * 0.5;
        wall.box(iron, m, 1.723, 0.101, 1.002, 1.359, 0.074);
        if (end && i === 1) {
          wall.box(timber, m, 1.175, 0.24, 1.331, 2.173, 0.183);
          for (const d of both) {
            wall.box(char, m + d * 0.624, 1.23, 0.36, 0.172, 2.24, 0.17);
            strap(wall, m + d * 0.519, 1.13, 0.394, 0.377, 0.099);
          }
          wall.box(iron, m, 1.123, 0.344, 0.049, 2.041, 0.083);
          for (const h of [0.479, 1.577, 2.104]) strap(wall, m, h, 0.369, 1.39, 0.089);
        } else {
          wall.box(dark, m, 1.642, 0.163, 0.862, 1.067, 0.072);
          for (let n = -1; n <= 1; n++) {
            const u = m + n * 0.254;
            wall.box(n === 0 ? glass : bronze, u, 1.671, 0.209, 0.133, 0.813, 0.047);
            wall.box(iron, u, 1.61, 0.258, 0.061, 1.059, 0.058);
          }
          wall.box(cut, m, 1.115, 0.211, 1.121, 0.135, 0.268);
          wall.box(iron, m, 1.879, 0.261, 1.104, 0.086, 0.069);
          wall.box(tier > 1 ? green : iron, m, 2.219, 0.156, 1.391, 0.149, 0.313);
        }
      }
      wall.box(char, 0, 2.444, 0, span + 0.193, 0.232, 0.234);
      kit.append(f, wall, [0, 2.692, 0, -2.692][j], 0, [0.729, -1.003, -2.735, -1.003][j], j);
    }
    f.box(char, 0, 2.731, -0.053, 6.254, 0.354, 6.047);
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.577;
      f.box(i % 2 ? oak : timber, x, 2.652, 1.916, 0.13, 0.217, 2.551);
    }
    f.box(granite, 0, 2.943, -0.086, 6.119, 0.174, 5.925);
    f.box(iron, 0, 3.041, -0.064, 5.935, 0.126, 5.857);
    for (const d of both) {
      const side = new Form();
      side.box(char, 0, 2.854, 0, 5.88, 0.311, 0.364);
      side.box(iron, 0, 3.032, 0.01, 5.926, 0.084, 0.381);
      side.box(alloy(B.colors[t.c]), 0, 3.142, 0.011, 5.936, 0.132, 0.409);
      for (let j = -3; j <= 3; j++) {
        side.box(oak, j * 0.817, 2.624, 0.072, 0.211, 0.249, 0.207);
        strap(side, j * 0.817, 2.827, 0.197, 0.137, 0.379, tier === 1 ? iron : bronze);
      }
      kit.append(f, side, 3.082 * d, 0, 0, d);
      const fixture = new Form();
      if (d === 1) casework(fixture, tier);
      else piling(fixture);
      kit.append(f, fixture, 3.289 * d, 0, 1.748, d, 0.67);
    }
    const rear = new Form();
    rear.box(iron, 0, 2.701, 0.114, 5.87, 0.51, 0.399);
    rear.box(tier === 3 ? trim : oak, 0, 3.029, 0.195, 5.884, 0.177, 0.432);
    for (let i = -5; i <= 5; i++) strap(rear, i * 0.521, 2.746, 0.329, 0.123, 0.318, bronze);
    kit.append(f, rear, 0, 0, -3.012, 2);
  }

  const stackX = -2.944,
    stackZ = -2.928;
  const capHeight = (tier) => 4.017 + (tier - 1) * 0.259;
  const cowl = (x) => 0.672 + (x < 0 ? 0.224 : 0);
  const mouths = (tier) =>
    tier === 1
      ? [[0, 0, 0.427]]
      : tier === 2
        ? [
            [-0.302, -0.123, 0.269],
            [0.298, 0.133, 0.269],
          ]
        : [
            [-0.301, -0.301, 0.258],
            [0.301, -0.301, 0.258],
            [-0.301, 0.301, 0.258],
            [0.301, 0.301, 0.258],
          ];
  function vent(tier) {
    // The chimney faces the back of the lot. Use its highest cowl
    // for the hearth draft, just below the inside of the copper ring.
    const [x, z] = mouths(tier)[0];
    return [stackX - x, capHeight(tier) + cowl(x) + 0.145, stackZ - z];
  }
  function flue(f, tier) {
    // The masonry flue narrows above the armour belt, then fans out
    // into separate copper-lined cowls as the foundry is enlarged.
    f.box(sill, 0, 1.512, 0, 1.34, 2.88, 1.316);
    f.box(clinker, 0, 2.147, 0, 1.161, 3.771, 1.16);
    for (let i = 0; i < 8; i++) {
      const h = 0.312 + 0.413 * i;
      f.box(i % 2 ? red : clinker, 0, h, 0, 1.372, 0.388, 1.362);
      for (const d of both) {
        if (i % 2) f.box(block, d * 0.632, h, 0.469, 0.154, 0.34, 0.418);
        else f.box(granite, d * 0.517, h, 0.605, 0.344, 0.34, 0.167);
      }
    }
    for (const h of [0.528, 2.18, 3.358, 3.694]) f.box(iron, 0, h, 0, 1.372, 0.096, 1.355);
    const cap = capHeight(tier);
    f.box(clinker, 0, 0.5 * (cap + 3.732), 0, 1.123, cap - 3.732, 1.134);
    f.box(iron, 0, cap - 0.142, 0, 1.182, 0.11, 1.198);
    f.box(tier > 1 ? green : sill, 0, cap + 0.023, 0, 1.308, 0.183, 1.286);
    for (const [x, z, r] of mouths(tier)) {
      const h = cowl(x);
      f.turn(
        metal,
        x,
        cap + 0.105,
        z,
        [
          [0, r],
          [0.22, r * 0.824],
          [h - 0.107, r * 0.721],
          [h, r],
        ],
        1,
        8,
      );
      f.turn(
        bronze,
        x,
        cap + 0.105,
        z,
        [
          [h - 0.088, r * 1.029],
          [h + 0.05, r * 1.061],
          [h + 0.087, r * 0.792],
          [h - 0.092, r * 0.696],
        ],
        1,
        8,
      );
      f.rod(dark, x, cap + h - 0.093, z, 1.369 * r, 0.066, 1.369 * r);
    }
  }
  function corner(f, t, kit, upper = false) {
    const tier = t.l;
    // Corbelled defensive windows, with an unmistakable coloured
    // cap on the outside corners of the level-three casting gallery.
    if (!upper) {
      f.box(sill, 0, 1.321, 0, 0.935, 2.523, 1.086);
      f.box(cut, 0, 0.225, 0, 0.998, 0.269, 1.128);
      f.box(granite, 0, 0.48, 0, 0.952, 0.252, 1.079);
      for (const side of both) {
        f.box(post, side * 0.386, 1.698, 0.537, 0.172, 2.353, 0.131);
        f.box(iron, side * 0.386, 1.275, 0.604, 0.126, 0.831, 0.064);
        for (const y of [1.024, 1.555]) rivet(f, bronze, side * 0.386, y, 0.641, 0.036);
      }
      f.box(dark, 0, 1.647, 0.557, 0.487, 1.04, 0.042);
      for (const d of both) f.box(glass, 0.071 * d, 1.709, 0.591, 0.073, 0.809, 0.029);
      f.box(metal, 0, 1.883, 0.621, 0.573, 0.091, 0.071);
      f.box(cut, 0, 1.074, 0.576, 0.637, 0.123, 0.164);
      f.box(metal, 0, 2.212, 0.592, 0.786, 0.138, 0.184);
      for (const h of [2.398, 2.855, 3.142]) f.box(h > 3 ? bronze : iron, 0, h, 0, 1.011, 0.112, 1.161);
      f.box(post, 0, 2.72, 0, 0.932, 0.677, 1.119);
    }
    if (tier === 3) {
      f.box(sill, 0, 3.583, 0, 0.911, 0.822, 0.961);
      for (let i = 0; i < 4; i++) {
        const face = new Form();
        face.box(dark, 0, 3.637, 0.497, 0.345, 0.566, 0.035);
        face.box(glass, 0, 3.639, 0.52, 0.106, 0.456, 0.028);
        face.box(iron, 0, 3.506, 0.545, 0.251, 0.047, 0.033);
        for (const side of both) face.box(oak, side * 0.387, 3.534, 0.486, 0.095, 0.767, 0.067);
        kit.append(f, face, 0, 0, 0, i);
      }
      f.box(iron, 0, 4.006, 0, 1.197, 0.152, 1.208);
      f.turn(
        kit.slates[t.c],
        0,
        4.061,
        0,
        [
          [0, 0.847],
          [0.179, 0.571],
          [0.736, 0.145],
          [0.865, 0.059],
        ],
        1,
        4,
        0,
        pi * 0.25,
      );
      for (const s of both)
        for (const u of both) f.beam(bronze, [s * 0.589, 4.069, u * 0.589], [s * 0.057, 4.821, u * 0.057], 0.058);
      f.box(trim, 0, 4.93, 0, 0.157, 0.141, 0.157, 0, 0.193);
    } else {
      f.box(iron, 0, 3.302, 0, 0.937, 0.271, 1.025);
      for (const s of both) f.box(tier > 1 ? green : granite, s * 0.301, 3.559, 0, 0.347, 0.331, 1.009);
      f.box(bronze, 0, 3.439, 0, 1.001, 0.092, 1.077);
    }
  }
  function derrick(f) {
    // A short winch for hauling weights from the yard. A sling can
    // descend down the ocean side without passing through the launcher.
    f.box(post, 0, 3.766, 0, 0.234, 1.545, 0.25);
    for (const d of both) {
      f.beam(oak, [0, 4.484, 0.214 * d], [0, 3.216, 0.408 * d], 0.129, 0.14);
      f.beam(oak, [0.349 * d, 3.227, 0], [0.061 * d, 4.279, 0], 0.12, 0.131);
    }
    f.box(iron, 0, 4.452, 0, 0.151, 0.143, 0.687);
    f.rod(metal, 0, 3.74, 0, 0.241, 0.695, 0.239, 0, 0, pi * 0.5);
    for (const d of both) {
      f.rod(bronze, d * 0.299, 3.74, 0, 0.464, 0.103, 0.464, 0, 0, pi * 0.5);
      f.rod(tin, d * 0.387, 3.74, 0, 0.13, 0.094, 0.13, 0, 0, pi * 0.5);
    }
    f.box(oak, 0, 4.618, -0.176, 0.212, 0.218, 0.933);
    f.box(bronze, 0, 4.582, -0.596, 0.261, 0.284, 0.084);
    chain(f, 0, 4.498, -0.593, 9);
    f.box(iron, 0, 3.493, -0.588, 0.189, 0.205, 0.097);
  }
  function build(f, t, kit) {
    const tier = t.l;
    frame(f, t, kit);
    hearth(f);
    tools(f, tier);
    archway(f, tier, B.colors[t.c]);
    turntable(f, tier, alloy(B.colors[t.c]));
    const flume = new Form();
    flue(flume, tier);
    kit.append(f, flume, stackX, 0, stackZ, 2);
    const magazine = new Form();
    corner(magazine, t, kit);
    kit.append(f, magazine, 2.906, 0, -2.928, 2);
    if (tier === 2) {
      const winch = new Form();
      derrick(winch);
      kit.append(f, winch, 2.906, 0.279, -2.928);
    }
    if (tier === 3) {
      for (const s of both) {
        const watch = new Form();
        corner(watch, t, kit, true);
        f.box(green, 3.041 * s, 3.121, 2.813, 0.979, 0.247, 0.983);
        f.box(trim, 3.041 * s, 3.234, 2.813, 0.907, 0.069, 0.952);
        kit.append(f, watch, 3.041 * s, 0.784, 2.813, 0, 0.774);
      }
    }
  }
  return { build, deck, vent };
})();
