"use strict";
// The copper founder is a walking cupola, not a man in a heavy suit.
// The foundry shell rides on four legs, two reciprocating rams and a
// toothed rotary manifold. Phase two opens the pilot burners to eight.
Art.founder = (() => {
  const { T, Form, tau, pi, alloy, chased, lit, hide, verdigris } = Art;
  const { mount, leaf } = Art.craft;
  const { sin, cos, abs, max } = Math;
  const D = Art.deepfolk;
  const { sides, cap, smooth, chain, rivets, bronze, gold, iron, silver, black } = D;
  const ochre = verdigris(0x945238),
    red = chased(0x643f32),
    brass = alloy(0xae7342),
    edge = alloy(0xd9ac71);
  const aged = verdigris(0x46493f),
    casing = verdigris(0x363938),
    slag = alloy(0x25242b),
    tube = hide(0x533930);
  const heat = 0xff6e21,
    white = lit(0xffe798),
    ember = lit(0xf4340c),
    flame = lit(heat);
  function ring(f, y, r, h, metal, k = 1, holes = 0) {
    f.turn(
      metal,
      0,
      y,
      0,
      [
        [-0.5 * h, r * 0.941],
        [-0.32 * h, r],
        [0.34 * h, r],
        [0.5 * h, r * 0.956],
      ],
      k,
      20,
    );
    if (holes) rivets(f, y, r, 0, holes, k, brass, 0.048);
  }
  function wheel(f, x, y, z, r, material, n) {
    f.hoop(material, x, y, z, r, 0.067 * r, 0, 0, 0, n * 2);
    f.hoop(bronze, x, y, z, r * 0.902, 0.067 * r, 0, 0, 0, n * 2);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n;
      f.box(
        j % 2 ? material : bronze,
        x + sin(a) * r,
        y + cos(a) * r,
        z,
        r * 0.211,
        r * 0.298,
        r * 0.214,
        0,
        0,
        -a,
      );
      if (j % 2) continue;
      f.box(
        material,
        x + sin(a) * r * 0.546,
        y + cos(a) * r * 0.546,
        z,
        r * 0.096,
        r * 0.793,
        r * 0.112,
        0,
        0,
        -a,
      );
      f.rock(
        edge,
        x + sin(a) * r * 0.948,
        y + cos(a) * r * 0.948,
        z + 0.102 * r,
        r * 0.123,
        r * 0.123,
        r * 0.127,
      );
    }
    f.rod(black, x, y, z, 0.53 * r, 0.221 * r, 0.53 * r, pi / 2);
    f.rod(gold, x, y, z + 0.12 * r, 0.406 * r, 0.134 * r, 0.408 * r, pi / 2);
    f.rock(white, x, y, z + 0.183 * r, 0.212 * r, 0.203 * r, 0.112 * r);
  }
  function frame() {
    const f = new Form();
    f.turn(
      slag,
      0,
      0,
      0,
      [
        [-0.697, 0],
        [-0.641, 0.594],
        [-0.437, 0.829],
        [0.08, 0.949],
        [0.397, 0.923],
        [0.725, 0.674],
        [0.751, 0],
      ],
      0.936,
      24,
    );
    for (let i = 0; i < 5; i++) {
      const r = 0.765 + 0.031 * i;
      ring(f, -0.586 + 0.136 * i, r, 0.081, i % 2 ? casing : ochre, 0.941, i % 2 ? 0 : 20);
      ring(f, -0.538 + 0.136 * i, r - 0.044, 0.041, i % 2 ? black : ember, 0.938);
    }
    for (let i = 0; i < 11; i++) {
      const t = (tau * i) / 11;
      const p = (w, y, r = 1) => [sin(t + w) * r, y, cos(t + w) * r * 0.933];
      // Curved cast panels are separated by deep expansion joints.
      for (let j = 0; j < 4; j++) {
        const a = -0.265 + 0.1325 * j,
          b = a + 0.1325;
        // Vertical ash streaks pick out the hotter lower casting. Keep
        // the edge buried next to each joint darker than the worn crown.
        const a0 = j ? 0.87 + 0.19 * cos(i * 11 + j * 3) : 0.41;
        const a1 = j < 3 ? 0.87 + 0.19 * cos(i * 11 + (j + 1) * 3) : 0.5;
        f.face(
          i % 3 ? ochre : red,
          [p(a, -0.107, 0.924), p(b, -0.107, 0.924), p(b, 0.387, 0.978), p(a, 0.387, 0.978)],
          undefined,
          [a0 * 0.64, a1 * 0.64, a1, a0],
        );
        f.face(
          i % 3 ? casing : aged,
          [p(a, 0.387, 0.978), p(b, 0.387, 0.978), p(b, 0.762, 0.762), p(a, 0.762, 0.762)],
          undefined,
          [a0 * 0.59, a1 * 0.59, a1 * 0.94, a0 * 0.94],
        );
      }
      f.beam(brass, p(-0.251, -0.124, 0.914), p(-0.251, 0.394, 0.988), 0.039, 0.049);
      f.rock(gold, ...p(0.19, 0.297, 0.982), 0.063, 0.081, 0.071);
    }
    ring(f, 0.356, 1.018, 0.114, brass, 0.939, 22);
    ring(f, 0.716, 0.812, 0.114, slag, 0.94, 18);
    for (const d of sides) {
      // Tubes bring exhaust around the cheeks. The pierced bronze
      // flanges are separate from the ribbing on the bends.
      const a = (x, y, z, r) => [d * x, y, z, r];
      f.sweep(
        aged,
        [
          a(0.636, -0.019, 0.386, 0.153),
          a(0.876, 0.296, 0.379, 0.142),
          a(1.031, 0.526, 0.266, 0.124),
          a(0.967, 0.701, 0.01, 0.126),
          a(0.571, 0.831, -0.169, 0.12),
        ],
        9,
      );
      for (let j = 0; j < 6; j++) {
        const a = j * 0.179;
        f.rock(
          ochre,
          d * (1.006 - 0.041 * a),
          0.496 + a * 0.22,
          0.298 - 0.27 * a,
          0.31,
          0.051,
          0.278,
          -0.641,
        );
      }
      f.sweep(
        black,
        [
          a(0.369, -0.516, 0.699, 0.086),
          a(0.697, -0.507, 0.727, 0.104),
          a(0.879, -0.437, 0.426, 0.121),
          a(0.8, 0.109, 0.319, 0.112),
        ],
        8,
      );
      f.hoop(brass, d * 0.819, -0.341, 0.501, 0.112, 0.028, pi / 2, 0, d * 0.199, 18);
      const q = (x, y, z) => [x * d, y, z];
      chain(f, q(0.564, -0.144, 0.769), q(0.383, -0.701, 0.606), 0.021, bronze, 0.138, 0.069);
    }
    // Heart of the boiler, relief grille and radiant core.
    f.rod(black, 0, 0.014, 0.821, 1.246, 0.317, 1.244, pi * 0.5);
    f.rod(ember, 0, 0.019, 1.003, 0.972, 0.064, 0.962, pi * 0.5);
    f.rod(flame, 0, 0.011, 1.037, 0.781, 0.017, 0.788, pi * 0.5);
    f.orb(white, 0, 0, 1.051, 0.47, 0.376, 0.094);
    for (let j = -4; j <= 4; j++) {
      const x = 0.103 * j;
      f.box(slag, x, 0.027, 1.109, 0.043, 0.967 - 0.021 * j * j, 0.063);
    }
    for (const [r, metal] of [
      [0.593, bronze],
      [0.556, brass],
      [0.491, slag],
    ])
      f.hoop(metal, 0, 0.017, 1.049, r, 0.046, 0, 0, 0, 32);
    for (let j = 0; j < 16; j++)
      f.rock(
        j % 2 ? edge : iron,
        0.55 * sin((j * pi) / 8),
        0.017 + 0.55 * cos((j * pi) / 8),
        1.107,
        0.091,
        0.094,
        0.059,
      );
    return f;
  }
  // The five dampers turn about their own pins to admit a blast of air.
  // The hot lining is continuous behind them. The grille can close
  // as pressure drops or the furnace is struck out of a cast.
  function damper(skull) {
    const slats = [];
    for (let j = -2; j <= 2; j++) {
      const y = j * 0.059;
      const span = 2 * Math.sqrt(0.17 * 0.17 - y * y);
      const f = new Form();
      f.box(slag, 0, 0, 0, span, 0.058, 0.009);
      f.box(j % 2 ? red : ochre, 0, 0.018, 0.005, span - 0.012, 0.014, 0.004);
      f.beam(brass, [-span * 0.46, 0.024, 0.008], [span * 0.46, 0.024, 0.008], 0.003, 0.003);
      for (const d of sides) f.rock(iron, d * span * 0.383, -0.003, 0.006, 0.013, 0.014, 0.009);
      slats.push(mount(skull, f, 0, -0.109 + y, 0.533));
    }
    // The heads of the pivot shaft are visible from the flanks even
    // when the front grille is eclipsed by a hammer or a raised leg.
    const cams = sides.map((d) => {
      const f = new Form();
      f.box(aged, d * 0.008, 0, 0, 0.019, 0.163, 0.047);
      f.box(brass, d * 0.018, 0, 0, 0.005, 0.127, 0.013);
      for (const k of sides) f.rock(edge, d * 0.009, k * 0.077, 0, 0.024, 0.039, 0.042);
      return mount(skull, f, d * 0.61, 0.063, 0.018);
    });
    return (power, live) => {
      for (let i = 0; i < slats.length; i++) {
        const lag = 0.12 * abs(i - 2);
        const open = smooth((power - lag) / (1 - lag));
        slats[i].rotation.x = (0.556 + 0.777 * open) * live;
      }
      for (const cam of cams) cam.rotation.x = slats[2].rotation.x - 0.18;
    };
  }
  function visor() {
    const f = new Form();
    f.turn(
      black,
      0,
      0,
      0,
      [
        [-0.401, 0.279],
        [-0.196, 0.426],
        [0.13, 0.447],
        [0.349, 0.312],
        [0.469, 0.061],
        [0.472, 0],
      ],
      0.852,
      16,
    );
    for (const d of sides) {
      f.sweep(
        aged,
        [
          [d * 0.032, 0.191, 0.411, 0.074],
          [d * 0.229, 0.243, 0.305, 0.111],
          [d * 0.428, 0.279, 0.096, 0.094],
          [d * 0.518, 0.431, -0.129, 0.007],
        ],
        8,
      );
      f.sweep(
        flame,
        [
          [d * 0.054, 0.052, 0.363, 0.025],
          [d * 0.191, 0.117, 0.346, 0.054],
          [d * 0.353, 0.182, 0.272, 0.039],
          [d * 0.449, 0.234, 0.179, 0.005],
        ],
        7,
      );
      f.rock(white, d * 0.174, 0.113, 0.38, 0.061, 0.057, 0.044);
      // The iron brow casts onto the narrow clinker slit. Two retaining
      // bolts stop the worn lower lip lifting under pressure.
      f.sweep(
        brass,
        [
          [d * 0.047, 0.141, 0.455, 0.011],
          [d * 0.188, 0.155, 0.41, 0.022],
          [d * 0.335, 0.192, 0.317, 0.012],
          [d * 0.433, 0.284, 0.17, 0.003],
        ],
        5,
      );
      f.sweep(
        red,
        [
          [d * 0.081, 0.031, 0.391, 0.012],
          [d * 0.224, 0.068, 0.36, 0.029],
          [d * 0.33, 0.112, 0.305, 0.013],
          [d * 0.411, 0.196, 0.223, 0.005],
        ],
        5,
      );
      for (const j of [0, 1])
        f.rock(edge, d * (0.232 + j * 0.099), 0.049 + j * 0.048, 0.374 - j * 0.06, 0.038, 0.037, 0.023);
      f.rock(ochre, d * 0.263, -0.111, 0.257, 0.318, 0.339, 0.192, 0, d * 0.277);
      f.rod(bronze, d * 0.4, 0.063, 0.018, 0.483, 0.277, 0.452, 0, 0, pi / 2);
      f.rod(edge, d * 0.546, 0.063, 0.018, 0.319, 0.051, 0.321, 0, 0, pi / 2);
      f.rod(slag, d * 0.579, 0.063, 0.018, 0.234, 0.069, 0.233, 0, 0, pi / 2);
      leaf(f, bronze, brass, [d * 0.112, 0.079, 0.362], [d * 0.266, 0.59, 0.087], 0.106, white);
    }
    f.sweep(
      brass,
      [
        [0, 0.11, 0.371, 0.126],
        [0, 0.347, 0.312, 0.131],
        [0, 0.471, 0.027, 0.056],
        [0, 0.729, -0.117, 0.003],
      ],
      8,
    );
    f.rod(ochre, 0, -0.109, 0.361, 0.406, 0.249, 0.422, pi * 0.5);
    f.rod(slag, 0, -0.109, 0.491, 0.362, 0.013, 0.356, pi * 0.5);
    f.rod(ember, 0, -0.109, 0.498, 0.316, 0.003, 0.312, pi * 0.5);
    f.rod(flame, 0, -0.109, 0.501, 0.192, 0.002, 0.188, pi * 0.5);
    for (const d of sides) {
      f.box(iron, d * 0.164, -0.109, 0.532, 0.019, 0.162, 0.031);
      f.rock(brass, d * 0.164, -0.11, 0.548, 0.019, 0.032, 0.017);
    }
    f.hoop(edge, 0, -0.109, 0.531, 0.191, 0.022, 0, 0, 0, 24);
    return f;
  }
  function chimney(d) {
    const f = new Form();
    const height = d > 0 ? 1.446 : 1.164;
    f.turn(
      casing,
      0,
      0,
      0,
      [
        [0, 0.239],
        [0.371, 0.284],
        [0.712, 0.207],
        [height - 0.165, 0.226],
        [height - 0.026, 0.327],
        [height, 0.321],
        [height, 0.239],
        [height - 0.173, 0.173],
      ],
      1,
      18,
    );
    const wall = f.parts.get(casing.material);
    for (let i = 0; i < wall.p.length; i += 3) {
      const x = wall.p[i],
        y = wall.p[i + 1],
        z = wall.p[i + 2];
      const grain = 0.811 + 0.169 * sin(x * 19 + z * 23 + y * 0.76 + d);
      const smoke = grain * (1 - 0.57 * smooth((y - height + 0.392) / 0.379));
      wall.c[i] *= smoke;
      wall.c[i + 1] *= smoke;
      wall.c[i + 2] *= smoke;
    }
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6;
      f.box(j % 2 ? brass : bronze, sin(a) * 0.235, 0.614, cos(a) * 0.235, 0.061, 0.853, 0.069, 0, a);
    }
    for (let j = 0; j < 4; j++)
      ring(f, 0.371 + 0.122 * j, 0.293 - j * 0.016, 0.073, j === 1 ? aged : ochre, 1, j === 2 ? 9 : 0);
    ring(f, height - 0.113, 0.281, 0.075, brass, 1, 10);
    f.hoop(brass, 0, height, 0, 0.298, 0.033, pi / 2, 0, 0, 20);
    f.rod(black, 0, height - 0.081, 0, 0.45, 0.069, 0.449);
    f.rod(ember, 0, height - 0.054, 0, 0.365, 0.04, 0.359);
    for (let i = 0; i < 4; i++) {
      const a = i * 0.5 * pi;
      f.sweep(
        ochre,
        [
          [sin(a) * 0.242, height - 0.163, cos(a) * 0.242, 0.077],
          [sin(a) * 0.331, height + 0.023, cos(a) * 0.331, 0.066],
          [sin(a) * 0.386, height + 0.207, cos(a) * 0.386, 0.001],
        ],
        6,
      );
    }
    const flare = f.glow(0, height + 0.016, 0, heat, 1.156, 0.677);
    return { f, flare, height };
  }
  function pump(a, d, z) {
    const f = new Form(),
      shaft = new Form();
    f.rod(aged, 0, 0.281, 0, 0.217, 0.571, 0.219);
    for (const y of [0.067, 0.381, 0.443, 0.522])
      f.rod(y < 0.1 ? black : bronze, 0, y, 0, 0.264, 0.049, 0.262);
    shaft.rod(silver, 0, -0.263, 0, 0.123, 0.531, 0.125);
    shaft.orb(black, 0, 0, 0, 0.232, 0.222, 0.236);
    shaft.rod(gold, 0, 0, 0, 0.149, 0.271, 0.149, 0, 0, pi / 2);
    const cylinder = mount(a, f),
      piston = mount(a, shaft);
    const axis = new T.Vector3(0, 1, 0),
      line = new T.Vector3();
    return (leg, anchor) => {
      // Fixed-length barrel and polished rod slide independently. Leave
      // the pin near the outside edge of the knee on the compression stroke.
      cylinder.position.copy(anchor);
      cylinder.position.x += d * 0.044;
      cylinder.position.y += 0.374;
      piston.position.copy(leg.knee);
      piston.position.z += z * 0.069;
      line.subVectors(piston.position, cylinder.position);
      const length = line.length();
      cylinder.quaternion.setFromUnitVectors(axis, line.normalize());
      piston.quaternion.copy(cylinder.quaternion);
      cylinder.scale.y = cap(length / 0.697, 0.318, 1);
      piston.scale.y = cap((length - 0.429 * cylinder.scale.y) / 0.531, 0.067, 2.427);
    };
  }
  function leg() {
    const a = new Form(),
      b = new Form(),
      c = new Form();
    a.orb(black, 0, 0, 0, 0.514, 0.488, 0.538);
    a.turn(
      slag,
      0,
      0,
      0,
      [
        [0.117, 0.232],
        [0.253, 0.17],
        [0.671, 0.163],
        [0.818, 0.21],
        [1.012, 0.18],
      ],
      1,
      12,
    );
    for (let i = 1; i <= 3; i++) {
      const y = 0.152 + i * 0.178;
      a.box(i % 2 ? aged : bronze, 0, y, 0, 0.317, 0.151, 0.321);
      a.rod(black, 0, y + 0.086, 0, 0.412, 0.028, 0.416);
    }
    a.rod(bronze, 0, 0.843, 0, 0.467, 0.209, 0.453);
    b.orb(black, 0, 0, 0, 0.603, 0.628, 0.598);
    for (const d of sides) {
      b.rod(ochre, d * 0.21, 0, 0, 0.482, 0.201, 0.491, 0, 0, pi / 2);
      b.rod(brass, d * 0.301, 0, 0, 0.369, 0.062, 0.371, 0, 0, pi / 2);
      b.rod(black, d * 0.334, 0, 0, 0.242, 0.066, 0.274, 0, 0, pi / 2);
      b.rod(ember, d * 0.364, 0.011, 0, 0.141, 0.037, 0.143, 0, 0, pi / 2);
    }
    b.turn(
      casing,
      0,
      0,
      0,
      [
        [0.098, 0.198],
        [0.31, 0.266],
        [0.716, 0.207],
        [1.149, 0.153],
        [1.318, 0.123],
      ],
      1,
      12,
    );
    for (let j = 1; j <= 3; j++) {
      const r = 0.321 - 0.021 * j;
      const y = 0.159 + 0.175 * j;
      ring(b, y, r, 0.103, j === 1 ? brass : ochre, 1, 7);
    }
    for (let i = 0; i < 4; i++) {
      const x = sin((i * pi) / 2),
        z = cos((i * pi) / 2);
      b.sweep(
        iron,
        [
          [x * 0.259, 0.478, z * 0.259, 0.038],
          [x * 0.244, 0.791, z * 0.244, 0.059],
          [x * 0.097, 1.269, z * 0.097, 0.037],
        ],
        6,
      );
    }
    ring(b, 1.139, 0.196, 0.105, brass);
    ring(b, 1.222, 0.191, 0.047, black);
    c.turn(
      slag,
      0,
      0,
      0,
      [
        [-0.187, 0.276],
        [-0.153, 0.352],
        [-0.106, 0.349],
        [-0.051, 0.305],
        [0.094, 0.236],
        [0.171, 0.123],
      ],
      1.393,
      14,
    );
    ring(c, -0.088, 0.314, 0.067, aged, 1.38, 9);
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.176;
      c.box(ochre, x, -0.073, 0.261 - 0.036 * abs(j), 0.169, 0.16, 0.381, 0, j * 0.225);
      c.box(bronze, x * 1.22, -0.109, 0.416 - 0.042 * abs(j), 0.151, 0.159, 0.126, 0.022, j * 0.183);
      c.rock(gold, x, 0.014, 0.262 - 0.036 * abs(j), 0.072, 0.051, 0.086);
    }
    return [a, b, c];
  }
  function lance() {
    const f = new Form();
    f.turn(
      black,
      0,
      0,
      0,
      [
        [0, 0.159],
        [0.163, 0.149],
        [0.352, 0.117],
        [0.477, 0.174],
        [0.559, 0.192],
        [0.561, 0.142],
        [0.5, 0.074],
      ],
      1,
      12,
      pi / 2,
    );
    for (const z of [0.054, 0.239, 0.448, 0.541]) {
      f.rod(
        z > 0.49 ? brass : ochre,
        0,
        0,
        z,
        z > 0.35 ? 0.41 : 0.359,
        0.049,
        z > 0.35 ? 0.407 : 0.348,
        pi / 2,
      );
    }
    f.rod(slag, 0, 0, 0.571, 0.332, 0.032, 0.33, pi / 2);
    f.rod(ember, 0, 0, 0.587, 0.231, 0.031, 0.237, pi / 2);
    f.rod(white, 0, 0, 0.612, 0.124, 0.027, 0.119, pi / 2);
    for (const i of sides) f.beam(bronze, [i * 0.143, 0, 0.051], [i * 0.105, 0.096, 0.317], 0.051, 0.059);
    return f;
  }
  function arm(body, d) {
    const a = new Form(),
      b = new Form(),
      r = new Form();
    a.orb(casing, 0, 0, 0, 0.861, 0.782, 0.844);
    a.rod(black, d * 0.19, 0, 0, 0.763, 0.496, 0.761, 0, 0, pi / 2);
    a.rod(ochre, d * 0.417, 0, 0, 0.718, 0.184, 0.713, 0, 0, pi / 2);
    a.rod(slag, d * 0.499, 0, 0, 0.584, 0.091, 0.591, 0, 0, pi / 2);
    for (let i = 0; i < 3; i++)
      a.rod(i === 1 ? brass : bronze, d * (0.13 + 0.148 * i), 0, 0, 0.804, 0.041, 0.801, 0, 0, pi / 2);
    for (const i of sides) {
      a.rod(silver, i * 0.138, -0.396, 0, 0.113, 0.682, 0.115);
      a.rod(aged, i * 0.138, -0.573, 0, 0.198, 0.411, 0.199);
      a.rod(gold, i * 0.138, -0.457, 0, 0.212, 0.076, 0.211);
    }
    a.rod(black, 0, -0.433, 0, 0.214, 0.695, 0.21);
    a.sweep(
      tube,
      [
        [0, 0.101, -0.266, 0.109],
        [d * 0.174, 0.023, -0.539, 0.107],
        [d * 0.231, -0.419, -0.487, 0.084],
        [d * 0.094, -0.688, -0.202, 0.067],
      ],
      9,
    );
    b.rod(ochre, 0, 0, 0, 0.522, 0.687, 0.529, 0, 0, pi / 2);
    b.orb(black, 0, 0, 0, 0.768, 0.53, 0.524);
    for (const i of sides) {
      b.rod(black, i * 0.328, 0, 0, 0.497, 0.146, 0.494, 0, 0, pi / 2);
      b.rod(brass, i * 0.409, 0, 0, 0.274, 0.077, 0.279, 0, 0, pi / 2);
    }
    b.turn(
      casing,
      0,
      0,
      0,
      [
        [-0.952, 0.214],
        [-0.824, 0.288],
        [-0.669, 0.356],
        [-0.148, 0.347],
        [-0.064, 0.284],
      ],
      1.05,
      14,
    );
    for (const [i, y] of [-0.697, -0.611, -0.263, -0.169].entries())
      ring(b, y, 0.388, 0.073, i % 2 ? brass : ochre, 1.031, i % 2 ? 8 : 0);
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      b.box(i % 2 ? aged : slag, sin(a) * 0.36, -0.427, cos(a) * 0.36, 0.177, 0.293, 0.058, 0, a, 0);
      if (i % 2 === 0) b.box(flame, sin(a) * 0.396, -0.427, cos(a) * 0.396, 0.064, 0.24, 0.024, 0, a, 0);
    }
    // Retracting split mould in front of the hydraulic punch.
    r.rod(silver, 0, 0.231, 0, 0.417, 0.503, 0.424);
    r.rod(black, 0, 0.091, 0, 0.667, 0.136, 0.658);
    ring(r, 0.019, 0.369, 0.166, ochre, 1, 11);
    r.rod(brass, 0, -0.092, 0, 0.761, 0.077, 0.756);
    r.rod(slag, 0, -0.146, 0, 0.709, 0.061, 0.691);
    r.rod(flame, 0, -0.178, 0, 0.591, 0.024, 0.592);
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 2;
      r.box(casing, 0.178 * sin(a), -0.194, 0.178 * cos(a), 0.207, 0.081, 0.198, 0, a, 0);
      r.rock(brass, 0.176 * sin(a), -0.247, 0.176 * cos(a), 0.097, 0.054, 0.103);
    }
    const shoulder = mount(body, a, d * 1.027, 0.191, 0.06);
    const elbow = mount(shoulder, b, 0, -0.829, 0);
    const punch = mount(elbow, r, 0, -0.984, 0);
    const gear = new Form();
    wheel(gear, 0, 0, 0, 0.274, brass, 14);
    const flank = mount(shoulder, gear, d * 0.551, 0, 0);
    flank.rotation.y = (d * pi) / 2;
    return { shoulder, elbow, punch, flank, d };
  }
  // Emit into world space so a cloud stays behind during a lunge. Smoke
  // and hot fragments share a single indexed strip of billboard quads.
  function exhaust(actor, stacks) {
    const n = 80,
      rand = Art.random(19747),
      geo = new T.BufferGeometry(),
      index = [];
    const buffer = (attribute, size) => {
      const p = new T.BufferAttribute(new Float32Array(n * 4 * size), size).setUsage(T.DynamicDrawUsage);
      geo.setAttribute(attribute, p);
      return p;
    };
    const pos = buffer("position", 3),
      cloud = buffer("cloud", 4),
      uv = buffer("uv", 2),
      width = buffer("width", 1);
    const particles = [];
    let next = 0,
      clock = 0;
    for (let i = 0; i < n; i++) {
      const a = 4 * i;
      uv.setXY(a, 0, 0);
      uv.setXY(a + 1, 1, 0);
      uv.setXY(a + 2, 1, 1);
      uv.setXY(a + 3, 0, 1);
      index.push(a, a + 1, a + 2, a, a + 2, a + 3);
      particles.push({ p: new T.Vector3(), v: new T.Vector3(), age: 2, life: 0 });
    }
    geo.setIndex(index);
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 3.771, 0), 4.21);
    const shader = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { smoke: { value: Art.haze } },
      vertexShader: `
         attribute vec4 cloud;
         attribute float width;
         varying vec4 fogTint;
         varying vec2 sampleUV;
         void main(){
           sampleUV=uv;
           fogTint=cloud;
           vec4 p=modelViewMatrix*vec4(position,1.);
           p.xy+=(uv-vec2(.5))*width;
           gl_Position=projectionMatrix*p;
         }`,
      fragmentShader: `
         uniform sampler2D smoke;
         varying vec4 fogTint;
         varying vec2 sampleUV;
         void main(){
           float density=texture2D(smoke,sampleUV).a;
           gl_FragColor=vec4(fogTint.rgb,density*fogTint.a);
           #include <colorspace_fragment>
         }`,
    });
    actor.add(new T.Mesh(geo, shader));
    const inv = new T.Matrix4(),
      local = new T.Vector3();
    return (t, dt, heat, active) => {
      actor.updateMatrixWorld(true);
      inv.copy(actor.matrixWorld).invert();
      clock += dt * active * (17.1 + heat * 9.213);
      while (clock >= 1) {
        clock--;
        for (const { stack, d, h } of stacks) {
          const p = particles[next++ % n];
          const spark = rand() < 0.24 + heat * 0.11;
          p.spark = spark;
          p.age = 0;
          p.life = spark ? 0.414 + rand() * 0.311 : 0.762 + rand() * 0.279;
          p.p.set((rand() - 0.5) * 0.183, h + 0.037, (rand() - 0.5) * 0.193).applyMatrix4(stack.matrixWorld);
          p.v
            .set(d * (0.197 + rand() * 0.366), 0.737 + rand() * 0.722 + 0.455 * heat, rand() * 0.416 - 0.319)
            .transformDirection(actor.matrixWorld);
          p.v.multiplyScalar(spark ? 3.837 + rand() * 1.561 : 0.688 + rand() * 0.571 + heat * 0.691);
          p.size = rand() * 0.421 + 0.827;
        }
      }
      for (const [i, p] of particles.entries()) {
        p.age += dt;
        if (p.age >= p.life) {
          for (let j = 0; j < 4; j++) width.setX(i * 4 + j, 0);
          continue;
        }
        const v = p.age / p.life;
        p.p.addScaledVector(p.v, dt);
        p.v.y += dt * (p.spark ? -7.281 : 0.164);
        p.v.x += dt * 0.282;
        local.copy(p.p).applyMatrix4(inv);
        const alpha = p.spark ? 1 - v * v : 0.562 * sin(pi * v) ** 0.521;
        const glow = p.spark ? 1 : Math.max(0, 1 - v * 3.187) ** 2;
        const w = p.size * (p.spark ? 0.143 : 0.447 + v * 1.24);
        for (let j = 0; j < 4; j++) {
          const a = 4 * i + j;
          pos.setXYZ(a, local.x, local.y, local.z);
          cloud.setXYZW(a, 0.061 + 1.17 * glow, 0.051 + 0.307 * glow, 0.056 + 0.019 * glow, alpha);
          width.setX(a, w);
        }
      }
      pos.needsUpdate = cloud.needsUpdate = width.needsUpdate = true;
    };
  }
  // A ram already under load keeps its compression on the frame that
  // breaks an order. The two cylinders then vent over a short stroke.
  function cylinders() {
    const load = { pulse: 0, jet: 0, drive: 0, stroke: 0, burst: 0, id: -1 };
    let vent = 0, settle = 0, stopped = false;
    return (u, command, dt, reset, studio) => {
      if (!dt && !reset) return load;
      // A wall crash extends recovery past the stun. The remaining time
      // is a lockout, not a second release of the previous order.
      if (reset || u.order || !(u.recover > 0)) stopped = false;
      if (!studio && u.stun > 0 && u.recover > 0) stopped = true;
      if (stopped) command = null;
      const id = command?.id ?? -1;
      const prep = command?.prepare || 0;
      const rush = u.rush;
      const age = rush ? rush.age / rush.life : 0;
      if (reset) {
        vent = settle = 0;
        load.stroke = 0;
      }
      if (id >= 0 || rush || reset) {
        vent = 0;
        load.id = id;
        load.pulse = id === 6 ? prep : 0;
        load.jet = id === 7 ? prep : 0;
        load.drive = id === 8 ? prep : 0;
        load.burst = command?.release ? sin(pi * cap(command.recover * 1.849)) : 0;
        // Pull the rear feet in as the valve opens. The first position
        // of a rush is identical to the last position of the wind-up.
        if (rush || studio) {
          const fire = studio ? 1 : 0.16 + 0.84 * smooth(age / 0.368);
          load.stroke = rush ? fire * (1 - smooth((age - 0.553) / 0.447)) : 0;
          settle = 0;
        } else if (id === 8 && !command.release) {
          load.stroke = 0.16 * smooth((command.age - 0.802) / 0.198);
          settle = 0;
        } else if (load.stroke) {
          // The wall test can end a charge at any fraction of its travel.
          const left = 1 - smooth(settle / 0.184);
          settle += dt;
          load.stroke *= left ? (1 - smooth(settle / 0.184)) / left : 0;
        }
      } else if (vent < 0.241) {
        const left = 1 - smooth(vent / 0.241);
        vent += dt;
        const hold = left ? (1 - smooth(vent / 0.241)) / left : 0;
        load.pulse *= hold;
        load.jet *= hold;
        load.drive *= hold;
        load.stroke *= hold;
        load.burst *= hold;
      }
      return load;
    };
  }
  // A change of route can reset the AI walk clock or reverse the heading
  // in one step. Use distance and the turn of the undercarriage instead.
  // Keep the combat bearing at the root, including during a hard pivot.
  function undercarriage(studio) {
    const { spring, rebound, steer } = Art.animalMotion;
    const face = steer(5.16);
    const bank = { p: 0, v: 0 }, pace = { p: 0, v: 0 }, thrust = { p: 0, v: 0 };
    const feet = { turn: 0, angle: 0, across: 0, along: 0, release: 1, reset: true };
    const load = { p: 0, v: 0 };
    const frame = { cycle: 0, pace, bank, load, thrust, feet, dt: 0, reset: false, lag: 0, floor: null };
    let prev = 0, last = 0, lock = 0;
    return (u, t, dx, dz, command, k, game) => {
      const step = u.walk || 0;
      const distance = Math.hypot(dx, dz);
      const travel = step - last;
      const walk = travel > 0 && !(u.stun > 0) && !u.order && !u.rush && !u.fall && (!game || distance > 0);
      last = step;
      if (command) lock = smooth((command.age - 0.22) / 0.605);
      else if (!u.stun) lock = 0;
      const turn = face(u.angle || 0, t, u.rush ? 1 : lock, studio || (!u.rush && distance > 2.41));
      frame.reset = feet.reset = turn.reset;
      if (frame.floor && (turn.reset || game || distance)) {
        frame.floor = null;
        feet.reset = true;
      }
      feet.angle = turn.angle;
      frame.lag = turn.lag;
      frame.dt = studio ? cap(t - prev, 0, 0.137) : turn.dt;
      prev = t;
      const dt = frame.dt;
      // Boss armour can break without a timed stagger. Ease the full
      // breach onto the supports instead of moving on the hit-stop frame.
      if (turn.reset) {
        load.p = Art.motion.stagger(u);
        load.v = 0;
      } else if (dt) spring(load, Art.motion.stagger(u), dt, 22.1);
      if (studio) {
        frame.cycle = step * 0.928;
        pace.p += ((walk ? 1 : 0) - pace.p) * (1 - Math.exp(-14.862 * dt));
      } else if (turn.reset) {
        frame.cycle = feet.turn = feet.across = feet.along = 0;
        bank.p = bank.v = pace.p = pace.v = thrust.p = thrust.v = 0;
      } else if (dt) {
        // Only a turntable advances the floor beneath an anchored model.
        // Combat can keep ticking walk while a wall holds all four pins.
        const preview = walk && !game && !distance ? travel / 3.376 : 0;
        if (preview) {
          frame.floor ??= { x: u.x, z: u.z };
          dx = sin(turn.angle) * preview;
          dz = cos(turn.angle) * preview;
          frame.floor.x += dx;
          frame.floor.z += dz;
        }
        const spin = u.rush || u.fall ? 0 : turn.spin;
        const speed = (walk ? (distance || preview) / dt : 0) + abs(spin) * 1.64;
        spring(pace, cap(speed / 1.83), dt, 28.4);
        spring(bank, cap(spin / 3.19, -1, 1), dt, 18.7);
        rebound(thrust, k, dt, 17.4, 12.7);
        if (speed > 0.06) {
          // One stride spans both diagonals. The inner leg needs a
          // shorter target than its mate on an outside arc.
          const rate = Math.min(4.25, speed / 2.02);
          const c = cos(turn.angle), s = sin(turn.angle);
          const adjust = 1 - Math.exp(-dt * 24.7);
          const scale = walk ? 1 / (dt * rate) : 0;
          feet.across += ((dx * c - dz * s) * scale - feet.across) * adjust;
          feet.along += ((dx * s + dz * c) * scale - feet.along) * adjust;
          feet.turn += (cap(spin / rate, -1.27, 1.27) - feet.turn) * adjust;
          frame.cycle = (frame.cycle + tau * rate * dt) % tau;
        } else {
          feet.turn = feet.across = feet.along = 0;
          const remaining = frame.cycle % pi;
          if (remaining) frame.cycle += Math.min(pi - remaining, 14.2 * dt);
        }
      }
      return frame;
    };
  }
  function founder(studio = false) {
    const actor = new T.Group(), chassis = new T.Group();
    actor.add(chassis);
    const body = mount(chassis, frame());
    const skull = mount(body, visor(), 0, 0.776, 0.638);
    const draught = damper(skull);
    const shade = Art.shadow(5.138, 4.372, 0.917);
    actor.add(shade);
    const pair = sides.map((d) => arm(body, d));
    actor.userData.champion = true;
    const palette = Art.plates.palette(1, heat, 3);
    const pins = [],
      stacks = [];
    for (const [i, d] of sides.entries()) {
      const chimneyPart = chimney(d);
      const stack = mount(body, chimneyPart.f, d * 0.636, 0.364, -0.532);
      stack.rotation.z = -0.219 * d;
      stacks.push({ stack, glow: chimneyPart.flare, h: chimneyPart.height, d });
      for (const z of sides) {
        const phase = d === z ? 0.5 : 0;
        const active = Art.striders.leg(chassis, leg(), d, phase, 1.014, 1.298, true);
        pins.push({ active, d, z, anchor: new T.Vector3(), rod: pump(chassis, d, z) });
      }
      Art.plates.pin(
        actor,
        pair[i].shoulder,
        palette,
        d,
        [d * 0.088, 0.037, 0.381],
        [-0.316, d * 0.374, 0],
        1.339,
      );
    }
    const gear = new Form();
    wheel(gear, 0, 0, 0, 0.391, brass, 18);
    const turbine = mount(body, gear, 0, 0.018, 1.176);
    const core = Art.halo(heat, 2.891, 0.82);
    core.position.set(0, 0.051, 1.21);
    body.add(core);
    Art.plates.pin(actor, body, palette, 0, [0, -0.007, 1.253], [0, 0, 0], 1.082);
    const nozzles = [];
    // Limit the apparent width of the mechanism when it is retracted.
    for (let i = 0; i < 8; i++) nozzles.push(mount(chassis, lance()));
    actor.userData.vents = nozzles;
    const origin = new T.Group();
    origin.position.set(0, 0, 1.144);
    body.add(origin);
    actor.userData.emitter = origin;
    const rig = Art.articulate(actor, studio, {
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, 2.147, 0), 4.182),
    });
    const bed = Art.striders.floor(actor, [body]);
    const imprints = Art.striders.imprints(
      chassis,
      pins.map((p) => p.active),
      1.527,
      1.566,
    );
    const smoke = exhaust(actor, stacks);
    const track = undercarriage(studio), pumpLoad = cylinders();
    let rpm = 0, pressure = 0, ports = 0;
    actor.userData.pose = (u, t, game) => {
      const { along, side, twist, k, collapse, fall, sink } = Art.motion.sample(actor, u, 2.174);
      const command = D.command(u);
      const { dt, cycle, pace, lag, reset, bank, load, thrust, feet, floor } =
        track(u, t, u.x - actor.position.x, u.z - actor.position.z, command, k, game);
      const { pulse, jet, drive, stroke, burst, id } = pumpLoad(u, command, dt, reset, studio);
      const prep = pulse + jet + drive;
      const buckle = load.p;
      const phase = u.phase || 0,
        power = phase * 1.31;
      const tilt = (u.reaction?.hit.side || u.reaction?.hit.yaw || 1) < 0 ? -1 : 1;
      const active = 1 - collapse,
        walk = active * pace.p,
        roll = sin(cycle) * walk;
      const recoil = burst * (id === 6 ? 1 : 0.177);
      const lean = bank.p * active * (1 - prep);
      // The hit shakes the casing first. A ram under pressure follows
      // through its suspension after the struck plate has already moved.
      const compression = studio ? k : 0.092 * k + 0.908 * thrust.p;
      if (reset && !studio) rpm = pressure = 0;
      pressure += (pulse * 0.89 + jet + 0.33 * drive + burst * 0.246 - pressure) * (1 - Math.exp(-dt * 11.8));
      rpm +=
        dt * (0.682 + 1.327 * power + 9.163 * pressure + 3.13 * burst) * active * (u.stun > 0 ? 0.014 : 1);
      actor.position.set(u.x, 0, u.z);
      actor.rotation.y = u.angle || 0;
      chassis.rotation.y = lag;
      // Four feet support the engine on the diagonals. Roll shifts to
      // the loaded pair before the boiler starts rising off its springs.
      const drop =
        0.491 * pulse +
        0.371 * drive +
        0.29 * stroke +
        0.261 * buckle +
        0.171 * (studio ? k : 0.55 * k + 0.45 * thrust.p) +
        0.078 * cos(cycle * 2) * walk;
      const lift = 0.173 * jet + 0.042 * sin(t * 2.56) + 0.239 * recoil;
      body.position.set(
        0.065 * roll + 0.124 * side + tilt * 0.288 * collapse + 0.116 * lean,
        (2.141 + lift - drop) * active + 1.109 * collapse - 3.916 * sink,
        0.13 * along - 0.182 * drive + 0.181 * stroke - 0.083 * burst - 0.115 * collapse,
      );
      body.rotation.set(
        0.016 +
          0.079 * walk +
          0.149 * drive +
          0.182 * stroke -
          0.081 * jet +
          0.191 * along +
          0.286 * buckle -
          0.412 * fall,
        0.071 * roll + 0.106 * twist + 0.031 * sin(t * 1.532) - 0.126 * lean,
        -0.173 * side + 0.052 * roll - tilt * fall * 0.598 - 0.113 * lean,
      );
      skull.rotation.set(
        0.073 * sin(t * 3.118) -
          0.074 * jet +
          0.172 * drive -
          0.179 * recoil +
          0.194 * along +
          0.143 * buckle,
        0.099 * sin(t * 1.848) - 0.068 * roll + 0.14 * twist + 0.291 * lean,
        0.11 * side - 0.052 * roll,
      );
      const shock = FrostLimbs.sample(u);
      if (shock) {
        skull.rotation.z += shock.bank;
        skull.rotation.x += shock.nod;
        skull.rotation.y += shock.yaw;
      }
      turbine.rotation.z = rpm;
      draught(pressure + 0.32 * drive + 0.21 * burst + 0.086 * phase, active * (1 - buckle * 0.57));
      core.scale.setScalar(1.81 + 0.23 * sin(t * 5.716) + 1.26 * pressure + 0.847 * burst + 0.485 * phase);
      core.material.opacity = (0.54 + 0.102 * sin(t * 9.061) + 0.216 * pressure) * (1 - sink);
      for (const p of pair) {
        const { shoulder, elbow, punch, flank, d } = p;
        const brace = drive + stroke * (1 - drive);
        shoulder.rotation.set(
          -0.498 +
            0.141 * roll * d -
            0.719 * pulse -
            0.711 * jet -
            1.211 * brace +
            0.113 * recoil -
            0.317 * buckle +
            0.181 * compression +
            0.496 * collapse,
          -d * (0.25 + 0.373 * jet + 0.186 * recoil) + d * 0.448 * brace,
          d *
            (0.331 + 0.688 * pulse + 0.414 * jet + 0.489 * recoil - 0.424 * brace + 0.418 * compression + 0.782 * fall),
        );
        elbow.rotation.set(
          -1.139 -
            0.124 * d * roll -
            0.843 * pulse +
            0.736 * jet +
            0.945 * brace +
            0.394 * burst +
            0.33 * compression +
            0.893 * collapse,
          0,
          0,
        );
        punch.position.y = -0.894 + 0.127 * prep - 0.319 * burst - 0.381 * stroke;
        punch.rotation.y = d * (0.12 * sin(rpm * 1.278) + 1.005 * burst + 0.916 * stroke);
        flank.rotation.z = d * rpm * 0.61;
        if (shock) {
          const a = shock.arms[d < 0 ? 0 : 1];
          const free = 1 - 0.79 * brace;
          shoulder.rotation.x += a.pitch * free;
          shoulder.rotation.z += a.roll * free;
          elbow.rotation.x += a.flex * free;
          punch.position.y += 0.241 * Math.abs(a.wrist);
          punch.rotation.y += a.tilt;
          flank.rotation.z -= a.tilt;
        }
      }
      for (const { glow, stack, d } of stacks) {
        stack.position.y = 0.377 + pressure * 0.191 - 0.21 * collapse + 0.019 * cos(t * 7.24 + d);
        stack.rotation.z = -d * (0.219 + 0.241 * pulse + 0.363 * recoil + 0.103 * k);
        glow.material.opacity =
          (0.411 + 0.161 * sin(t * 9.61 + d) + 0.237 * pressure + 0.164 * phase) * (1 - sink);
        glow.scale.setScalar(0.834 + 0.761 * prep + 1.331 * burst + 0.481 * power);
      }
      Art.plates.pose(actor, u);
      if (drop > 0.287 || collapse || k || stroke || shock) bed(0.021 - 3.916 * sink, 0.864 * fall);
      feet.release = max(1 - smooth(walk / 0.681), collapse, buckle, stroke);
      for (const { active: l, d, z, anchor, rod } of pins) {
        anchor
          .set(d * 0.557, -0.669, z * 0.457)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        // Spread one diagonal at a time to brace. Keep the rear pair on
        // the floor until the actual rush begins, then fold it under.
        const stance = pulse + drive;
        const reach = studio ? stance : smooth((stance - (d === z ? 0.016 : 0.509)) / 0.47);
        const pickup = studio ? 0 : 0.106 * sin(pi * reach) * (1 - stroke) * (1 - smooth(walk / 0.018));
        const flight = !studio && z < 0 ? cap((stroke - 0.16) / 0.84) : stroke;
        const width = (id === 6 ? 0.21 : 0.233) * reach;
        const x = d * (1.163 + width - 0.217 * flight + 0.314 * buckle + 0.513 * collapse);
        const span = (1.246 + (id === 6 ? 0.198 * reach : 0) + 0.119 * collapse) * z;
        l.place(
          floor || u,
          1,
          cycle,
          1.151,
          0.278,
          studio ? 0.573 : 0.515,
          walk,
          anchor,
          x,
          0.192 + pickup + 0.172 * flight - 3.916 * sink,
          span - 0.13 - 0.362 * flight,
          z * 1.197,
          collapse,
          studio ? null : feet,
        );
        rod(l, anchor);
      }
      // Space the original six pipes apart before lifting the last two.
      // Fully seat all eight on their warning rays before ignition.
      ports = reset || (jet && command?.age > 0.85) ? phase : cap(ports + (phase ? dt : -dt) / 0.344);
      const spacing = smooth(ports);
      const deploy = jet + 0.51 * recoil;
      const sparks = id === 7 ? burst : 0;
      for (const [i, p] of nozzles.entries()) {
        const yaw = i * tau * (1 / 6 - spacing / 24);
        const reach = 0.584 + 0.542 * deploy + 0.396 * sparks;
        p.position.set(sin(yaw) * reach, body.position.y - 0.455 + deploy * 0.17, cos(yaw) * reach);
        p.rotation.set(0.416 * (1 - jet) - 0.124 * sparks, yaw, 0, "YXZ");
        const open = i < 6 ? 1 : smooth((ports - 0.597) / 0.403);
        p.scale.setScalar(max(0.0001, (0.613 + 0.427 * deploy + 0.261 * sparks) * active * open));
      }
      imprints(0.832 * (1 - sink));
      smoke(t, dt, pressure + burst + 0.51 * phase, active);
      shade.scale.set(1 + 0.194 * collapse, 1 + 0.214 * collapse, 1);
      shade.material.opacity = 0.917 * (1 - sink);
      rig();
    };
    return actor;
  }
  return founder;
})();
