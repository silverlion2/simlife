"use strict";
// Keeper of the iron contracts. Brass seals, tally cuts and a balancing
// yoke. The polearm has a curved edge on one side, a stamp on the other.
Art.treasurer = (() => {
  const { T, Form, pi, alloy, chased, lit, hide, links, verdigris } = Art;
  const { mount, brooch, leaf, crest } = Art.craft;
  const { sin, cos, hypot } = Math;
  const D = Art.deepfolk;
  const {
    sides,
    cap,
    smooth,
    chain,
    buckle,
    cable,
    collar,
    rivets,
    bezel,
    bronze,
    gold,
    pale,
    iron,
    silver,
    belt,
    black,
  } = D;
  const purple = hide(0x66224b),
    blackberry = hide(0x35132d),
    pewter = alloy(0x6d6769);
  const oxide = verdigris(0x2b544a),
    parcel = chased(0x253744),
    chainmail = links(0x55444e);
  const garnet = chased(0x8e2639),
    wax = 0xa73229,
    vellum = 0xc8aa73;
  const gem = 0xffad43,
    fire = lit(gem),
    eye = lit(0xffefba);
  function key(f, x, y, z, k) {
    const p = (a, b, h = 0) => [x + k * a, y + k * b, z + k * h];
    f.hoop(gold, ...p(0, 0.096), 0.067 * k, 0.018 * k, 0, 0, 0, 16);
    f.box(pale, ...p(0, -0.069), 0.036 * k, 0.257 * k, 0.037 * k);
    for (const j of [0, 1]) f.box(gold, ...p(0.037, -0.106 - 0.072 * j), 0.095 * k, 0.033 * k, 0.041 * k);
    f.rock(fire, ...p(0, 0.096), 0.079 * k, 0.079 * k, 0.074 * k);
  }
  function seal(f, x, y, z, s) {
    for (const d of sides) {
      const p = (a, b, c = 0) => [x + d * a * s, y + b * s, z + c * s];
      f.face(vellum, [p(0, 0), p(0.048, -0.139, 0.004), p(0.092, -0.284, 0.011), p(0.014, -0.212, 0.022)]);
      f.sweep(
        belt,
        [
          [...p(0.022, -0.076, 0.022), 0.004 * s],
          [...p(0.045, -0.173, 0.021), 0.002 * s],
        ],
        4,
      );
    }
    f.rod(wax, x, y, z, 0.182 * s, 0.051 * s, 0.186 * s, pi * 0.5);
    f.hoop(garnet, x, y, z + 0.031 * s, 0.073 * s, 0.011 * s, 0, 0, 0, 13);
    f.box(pale, x, y, z + 0.034 * s, 0.074 * s, 0.021 * s, 0.011 * s, 0, 0, 0.74);
    f.box(pale, x, y, z + 0.034 * s, 0.021 * s, 0.086 * s, 0.011 * s, 0, 0, 0.74);
  }
  // Hinged bevor. The two cheeks share an axle through the helmet's
  // brass ear bosses. Each tall slit is open to the dark mail beneath.
  function bevor(head) {
    const f = new Form();
    for (const d of sides) {
      const p = (x, y, z) => [d * x, y - 0.036, z - 0.017];
      const teeth = [0, 0.15, 0.249, 0.39, 0.482, 0.618, 0.698, 0.836, 1];
      const high = [],
        low = [];
      for (const t of teeth) {
        high.push(p(0.014 + 0.203 * t, -0.057 + 0.052 * t + 0.03 * t * t, 0.332 - 0.05 * t - 0.115 * t * t));
        low.push(p(0.008 + 0.171 * t, -0.24 + 0.093 * t + 0.027 * t * t, 0.281 - 0.047 * t - 0.056 * t * t));
      }
      for (let i = 1; i < teeth.length; i++) {
        if (i % 2 === 0 && i !== 8) continue;
        const line = [high[i - 1], low[i - 1], low[i], high[i]];
        if (d < 0) line.reverse();
        f.face(i % 3 ? parcel : bronze, line, undefined, [0.58, 0.87, 0.98, 0.86]);
        if (i !== 8) {
          f.beam(bronze, high[i], low[i], 0.009, 0.019);
          f.rock(gold, ...high[i], 0.013, 0.017, 0.016);
        }
      }
      const end = p(0.242, 0.034, 0.086);
      cable(f, gold, [...high, end], 0.009, 5);
      cable(f, bronze, [...low, end], 0.012, 6);
      f.face(oxide, [low[8], end, high[8]]);
      f.beam(pewter, high[0], low[0], 0.015, 0.025);
      // The keeper has scratched the last tally into only one cheek.
      if (d > 0) {
        // Follow the diagonal shared by the two triangles. Three straight
        // strokes drawn in helmet coordinates would float above this fold.
        const notch = (u, v) =>
          high[7].map(
            (a, k) =>
              (1 - Math.max(u, v)) * a +
              Math.min(u, v) * low[8][k] +
              (u < v ? low[7][k] : high[8][k]) * Math.abs(u - v) +
              (k === 1 ? 0 : 0.001),
          );
        for (const v of [0.32, 0.5, 0.68]) {
          const bend = notch(v, v);
          f.beam(pale, notch(0.16, v + 0.043), bend, 0.003, 0.004);
          f.beam(pale, bend, notch(0.84, v - 0.043), 0.003, 0.004);
        }
      }
    }
    return mount(head, f, 0, 0.036, 0.017);
  }
  function helmet() {
    const f = new Form();
    f.turn(
      black,
      0,
      0,
      0,
      [
        [-0.323, 0.151],
        [-0.156, 0.186],
        [-0.072, 0.209],
        [0.103, 0.243],
        [0.211, 0.214],
        [0.284, 0.138],
        [0.31, 0],
      ],
      1.092,
      18,
    );
    f.orb(blackberry, 0, 0.173, -0.022, 0.521, 0.308, 0.524);
    for (const d of sides) {
      const p = (x, y, z) => [x * d, y, z];
      // The tally slits of the moving bevor reveal this blackened
      // lining, lit at the centre where the two plates part.
      f.sweep(
        chainmail,
        [
          [...p(0.025, -0.083, 0.226), 0.019],
          [...p(0.085, -0.105, 0.198), 0.026],
          [...p(0.159, -0.102, 0.126), 0.02],
        ],
        7,
      );
      f.beam(garnet, p(0.011, -0.07, 0.277), p(0.007, -0.184, 0.238), 0.01, 0.017);
      // Deep, unbroken shadow behind the split visor.
      f.sweep(
        black,
        [
          [...p(0.018, 0.026, 0.254), 0.069],
          [...p(0.096, 0.048, 0.219), 0.071],
          [...p(0.197, 0.093, 0.168), 0.05],
        ],
        9,
      );
      f.sweep(
        fire,
        [
          [...p(0.011, -0.021, 0.292), 0.003],
          [...p(0.086, 0.015, 0.291), 0.022],
          [...p(0.177, 0.074, 0.221), 0.012],
          [...p(0.204, 0.105, 0.191), 0.002],
        ],
        7,
      );
      f.rock(eye, ...p(0.094, 0.022, 0.305), 0.046, 0.019, 0.017, 0, 0, d * 0.33);
      cable(
        f,
        gold,
        [
          p(0.002, 0.014, 0.335),
          p(0.097, 0.073, 0.286),
          p(0.204, 0.117, 0.163),
          p(0.239, 0.139, 0.081),
          p(0.211, 0.121, -0.149),
        ],
        0.034,
        7,
      );
      f.rod(oxide, ...p(0.23, 0.036, 0.017), 0.249, 0.122, 0.254, 0, 0, pi * 0.5);
      for (let j = 0; j < 2; j++)
        f.rod(
          j ? pale : gold,
          ...p(0.278 + j * 0.032, 0.046, 0.019),
          0.201 - j * 0.061,
          0.039,
          0.21 - j * 0.069,
          0,
          0,
          pi * 0.5,
        );
      // Plug the ear boss with an offset key, so the hinge stays
      // legible from the flank when he turns to use the sickle.
      f.rod(iron, ...p(0.325, 0.046, 0.019), 0.104, 0.009, 0.102, 0, 0, pi * 0.5);
      f.box(bronze, ...p(0.331, 0.046, 0.019), 0.009, 0.066, 0.026, d * 0.452);
      // Stacks of guarded ledgers form the hinged wings of the helmet.
      for (let j = 0; j < 3; j++) {
        const r = 0.194 + j * 0.047,
          a = 0.596 - 0.091 * j;
        const b = p(r, 0.104, -j * 0.051);
        const c = p(0.296 + 0.124 * j, a, -0.124 - 0.059 * j);
        leaf(f, j % 2 ? parcel : bronze, pale, b, c, 0.063 - 0.007 * j, fire, 0.421);
      }
      const line = [
        p(0.246, 0.153, 0.107),
        p(0.232, 0.359, 0.042),
        p(0.29, 0.492, -0.023),
        p(0.102, 0.431, 0.114),
        p(0, 0.517, 0.114),
      ];
      const point = p(0, 0.143, 0.247);
      for (let j = 0; j < 4; j++) f.face(j % 2 ? parcel : garnet, [line[j], line[j + 1], point]);
      cable(f, gold, line, 0.018, 7);
      f.beam(pale, p(0.137, 0.193, 0.179), p(0.19, 0.409, 0.071), 0.023);
      f.hoop(gold, ...p(0.238, -0.097, 0.069), 0.061, 0.012, 0, 0, 0, 16);
      f.rock(fire, ...p(0.24, -0.176, 0.069), 0.048, 0.083, 0.049);
    }
    f.sweep(
      gold,
      [
        [0, -0.057, 0.331, 0.018],
        [0, 0.131, 0.269, 0.073],
        [0, 0.309, 0.214, 0.061],
        [0, 0.547, 0.131, 0.023],
        [0, 0.689, 0.1, 0.001],
      ],
      6,
    );
    brooch(f, iron, gem, 0, 0.18, 0.294, 0.061);
    return f;
  }
  function harness() {
    const f = new Form();
    f.turn(
      purple,
      0,
      0,
      0,
      [
        [0.698, 0.33],
        [0.869, 0.402],
        [1.142, 0.339],
        [1.334, 0.424],
        [1.563, 0.496],
        [1.693, 0.509],
        [1.821, 0.294],
        [1.857, 0.211],
      ],
      0.821,
      20,
    );
    f.turn(
      parcel,
      0,
      0,
      0.026,
      [
        [1.017, 0.357],
        [1.241, 0.363],
        [1.451, 0.467],
        [1.566, 0.529],
        [1.687, 0.503],
        [1.81, 0.286],
      ],
      0.804,
      18,
    );
    for (let i = 0; i < 4; i++) {
      const r = 0.338 + 0.025 * i;
      f.turn(
        i % 2 ? oxide : black,
        0,
        0.89 + i * 0.096,
        0.029,
        [
          [-0.061, r + 0.047],
          [-0.028, r + 0.043],
          [0.054, r + 0.025],
        ],
        0.87,
        20,
      );
      if (i === 1 || i === 3)
        f.turn(
          bronze,
          0,
          0.847 + i * 0.096,
          0.03,
          [
            [0, r + 0.058],
            [0.026, r + 0.049],
          ],
          0.87,
          20,
        );
    }
    f.rod(belt, 0, 1.092, 0.027, 0.866, 0.147, 0.713);
    buckle(f, 0, 1.097, 0.389, 0.282, 0.147);
    key(f, -0.016, 0.896, 0.419, 0.709);
    // Double gorget, the notary's collar is open in front.
    f.turn(
      chainmail,
      0,
      0,
      0,
      [
        [1.674, 0.366],
        [1.714, 0.422],
        [1.821, 0.355],
        [1.895, 0.311],
        [1.93, 0.254],
      ],
      0.987,
      18,
    );
    collar(f, 0, 1.832, 0, 0.356, 0.171, bronze, gold, 0.97);
    rivets(f, 1.827, 0.389, 0, 18, 0.971, pale, 0.029);
    for (const d of sides) {
      const s = (x, y, z) => [d * x, y, z];
      for (let i = 0; i < 4; i++) {
        const x = 0.069 * i + 0.133;
        const a = s(x, 1.227 + i * 0.052, 0.377 - 0.048 * i);
        const b = s(0.392 + 0.019 * i, 1.675 + 0.041 * i, 0.273 - 0.048 * i);
        leaf(f, oxide, bronze, a, b, 0.067, pale);
      }
      cable(f, gold, [s(0.026, 1.388, 0.437), s(0.306, 1.51, 0.364), s(0.414, 1.701, 0.229)], 0.022, 7);
      chain(f, s(0.042, 1.423, 0.469), s(0.416, 1.693, 0.267), 0.011, gold, 0.094, 0.113);
      seal(f, ...s(0.27, 1.229, 0.354), 0.787);
      // Stolen writs and the keys to the iron shutters.
      f.box(blackberry, ...s(0.394, 1.052, 0), 0.121, 0.237, 0.314);
      f.box(belt, ...s(0.413, 1.134, 0.027), 0.077, 0.093, 0.318);
      chain(f, s(0.346, 1.166, 0.184), s(0.416, 0.876, 0.184), 0.012, bronze, 0.103);
      f.hoop(pale, ...s(0.379, 0.86, 0.221), 0.088, 0.012, 0, 0, 0, 16);
      key(f, ...s(0.368, 0.747, 0.267), 0.718);
      for (let j = 0; j < 4; j++) {
        const y = 1.276 + j * 0.078;
        f.box(j % 2 ? black : oxide, ...s(0.161, y, -0.323), 0.229, 0.057, 0.069);
      }
    }
    f.box(black, 0, 1.673, -0.393, 0.381, 0.697, 0.114);
    f.box(gold, 0, 1.721, -0.453, 0.057, 0.816, 0.043);
    return f;
  }
  function sabaton(d) {
    const a = new Form(),
      b = new Form(),
      c = new Form();
    a.turn(
      chainmail,
      0,
      0,
      0,
      [
        [-0.468, 0.136],
        [-0.383, 0.187],
        [-0.161, 0.196],
        [-0.021, 0.233],
        [0.069, 0.188],
      ],
      0.98,
      14,
    );
    for (let j = 0; j < 4; j++) {
      const y = -0.376 + 0.091 * j,
        r = 0.194 - j * 0.006;
      a.turn(
        j % 2 ? parcel : black,
        d * 0.027,
        y,
        0.034,
        [
          [-0.07, r],
          [-0.035, r + 0.028],
          [0.057, r + 0.012],
        ],
        0.913,
        14,
      );
      a.hoop(bronze, d * 0.027, y - 0.034, 0.034, r + 0.018, 0.014, pi / 2, 0, 0, 18);
    }
    // Two overlapping tassets move with the hips.
    for (let j = 0; j < 2; j++) {
      const x = d * (0.105 - 0.019 * j),
        y = -0.163 + j * 0.145;
      a.box(garnet, x, y, 0.147, 0.26, 0.251, 0.147, -0.187, 0.531 * d, 0.111 * d);
      leaf(a, gold, bronze, [x, y + 0.143, 0.211], [x, y - 0.159, 0.276], 0.111, black);
    }
    b.turn(
      black,
      0,
      0,
      0,
      [
        [-0.442, 0.137],
        [-0.35, 0.147],
        [-0.201, 0.188],
        [-0.083, 0.162],
        [0.031, 0.192],
      ],
      0.985,
      14,
    );
    for (const s of sides) {
      leaf(b, pewter, iron, [s * 0.129, 0.036, 0.089], [s * 0.072, -0.411, 0.149], 0.076, gold);
    }
    b.rock(oxide, 0, -0.051, 0.128, 0.344, 0.386, 0.238);
    bezel(b, 0, -0.069, 0.224, 0.127, bronze, black, 7);
    key(b, 0, -0.051, 0.269, 0.491);
    for (const y of [-0.37, -0.237]) b.rod(bronze, 0, y, 0, 0.341, 0.031, 0.367);
    c.turn(
      black,
      0,
      0,
      0.092,
      [
        [-0.146, 0.186],
        [-0.091, 0.192],
        [-0.038, 0.192],
        [0.119, 0.138],
      ],
      1.824,
      16,
    );
    for (let i = 0; i < 4; i++) {
      const y = 0.076 - 0.03 * i,
        z = 0.093 + 0.076 * i,
        w = 0.352 - 0.026 * i;
      c.orb(i % 2 ? parcel : oxide, 0, y - 0.052, z, w, 0.203 - 0.029 * i, 0.247);
      c.beam(gold, [-w * 0.44, y, z], [w * 0.44, y, z], 0.029, 0.026);
    }
    c.rock(bronze, 0, -0.079, 0.396, 0.191, 0.137, 0.19);
    return D.leg(d, a, b, c, 0.224);
  }
  function pole(ghost = false) {
    const f = new Form();
    const base = ghost ? fire : parcel,
      edge = ghost ? eye : pale;
    if (!ghost) {
      f.rod(black, 0, 0.413, 0, 0.095, 1.861, 0.099);
      for (let j = 0; j < 13; j++) {
        const y = -0.45 + j * 0.144;
        f.rod(j < 5 ? belt : j % 2 ? pewter : oxide, 0, y, 0, 0.116, 0.123, 0.114);
        f.rod(j % 4 ? bronze : gold, 0, y - 0.064, 0, 0.124, 0.022, 0.121);
      }
      collar(f, 0, -0.531, 0, 0.094, 0.199, bronze, gold);
      f.tip(pale, 0, -0.729, 0, 0.151, 0.256, 0.143, pi);
      f.turn(
        bronze,
        0,
        0,
        0,
        [
          [0.853, 0.067],
          [1.104, 0.103],
          [1.169, 0.154],
          [1.251, 0.164],
        ],
        1,
        10,
      );
      for (const d of sides) leaf(f, oxide, gold, [d * 0.05, 0.647, 0], [d * 0.22, 1.179, 0], 0.065, fire);
    }
    for (const d of sides) {
      f.box(edge, 0, 1.293 + d * 0.166, 0, 0.448, 0.047, 0.353);
      f.box(gold, -0.349, 1.298 + d * 0.178, 0, 0.184, 0.047, 0.414);
    }
    f.box(base, -0.074, 1.302, 0, 0.674, 0.321, 0.324);
    f.box(gold, -0.223, 1.311, 0, 0.071, 0.398, 0.374);
    f.box(ghost ? fire : oxide, -0.462, 1.31, 0, 0.184, 0.444, 0.442);
    f.box(ghost ? eye : pewter, -0.569, 1.308, 0, 0.076, 0.391, 0.379);
    f.box(edge, -0.598, 1.307, 0, 0.074, 0.298, 0.279);
    for (const d of sides) {
      bezel(f, 0, 1.294, d * 0.187, 0.147, gold, black, 9);
      crest(f, edge, bronze, gem, 0, 1.294, d * 0.245, 0.132, 8);
    }
    f.turn(
      oxide,
      0,
      0,
      0,
      [
        [1.488, 0.144],
        [1.558, 0.093],
        [1.71, 0.043],
        [1.837, 0.004],
      ],
      1,
      8,
    );
    f.rod(edge, 0, 1.559, 0, 0.216, 0.039, 0.207);
    // Convex crescent: two bevels meeting a colder cutting edge.
    const arc = (a, k, z) => {
      const r = 0.558 - 0.244 * k * (1.041 - a * a);
      return [
        r * cos(a * 1.064) + 0.101 + 0.087 * a,
        1.338 + sin(a * 1.152) * 0.74,
        z * (1.084 - 0.932 * a * a),
      ];
    };
    for (const d of sides) {
      const strip = [
        [-0.034, 0.001, edge],
        [0.004, 0.034, ghost ? eye : silver],
        [0.283, 0.074, base],
        [0.714, 0.085, ghost ? fire : oxide],
        [0.926, 0.063, gold],
        [1, 0, edge],
      ];
      for (let j = 0; j < 18; j++) {
        const t = j / 9 - 1,
          q = (j + 1) / 9 - 1;
        for (let k = 1; k < strip.length; k++) {
          const [x, y, paint] = strip[k - 1],
            [a, b] = strip[k];
          f.face(paint, [arc(t, x, y * d), arc(q, x, y * d), arc(q, a, b * d), arc(t, a, b * d)]);
        }
        if (j % 2) f.beam(gold, arc(t, 0.52, 0.082 * d), arc(q, 0.637, 0.091 * d), 0.017);
      }
      for (const j of [-1, 1])
        leaf(
          f,
          bronze,
          gold,
          [0.042, 1.298 + j * 0.137, 0.037 * d],
          arc(j * 0.606, 0.764, 0.049 * d),
          0.054,
          fire,
        );
    }
    return f;
  }
  function sleeve(d) {
    const a = new Form(),
      b = new Form(),
      hand = new Form(),
      fist = new Form();
    a.turn(
      purple,
      0,
      0,
      0,
      [
        [-0.464, 0.161],
        [-0.28, 0.195],
        [-0.17, 0.219],
        [0.022, 0.221],
      ],
      1,
      14,
    );
    for (let j = 0; j < 3; j++) {
      const y = -0.296 + 0.081 * j;
      a.turn(
        j === 1 ? bronze : parcel,
        0,
        y,
        0,
        [
          [-0.061, 0.224],
          [-0.043, 0.229],
          [0.061, 0.189],
        ],
        0.977,
        14,
      );
    }
    a.turn(
      oxide,
      d * 0.052,
      0,
      0,
      [
        [-0.148, 0.274],
        [-0.081, 0.297],
        [0.041, 0.283],
        [0.142, 0.239],
        [0.213, 0.117],
        [0.22, 0],
      ],
      1.039,
      20,
    );
    for (let i = 0; i < 3; i++) {
      const y = -0.108 + 0.125 * i,
        r = 0.295 - 0.026 * i;
      a.hoop(i === 1 ? bronze : gold, d * 0.052, y, 0, r, 0.019, pi / 2, 0, 0, 22);
    }
    for (let j = 0; j < 3; j++) {
      leaf(
        a,
        parcel,
        pale,
        [d * (0.091 + 0.053 * j), 0.04, -0.166 + j * 0.123],
        [d * (0.213 + 0.099 * j), 0.351 - j * 0.052, -0.261 + j * 0.162],
        0.083,
        gold,
      );
    }
    rivets(a, -0.073, 0.288, 0, 16, 1.047, gold, 0.037);
    a.rod(black, d * 0.253, -0.036, 0, 0.238, 0.177, 0.256, 0, 0, pi / 2);
    a.rod(gold, d * 0.347, -0.036, 0, 0.21, 0.042, 0.197, 0, 0, pi / 2);
    b.orb(chainmail, 0, -0.021, 0, 0.351, 0.307, 0.346);
    b.turn(
      parcel,
      0,
      0,
      0,
      [
        [-0.413, 0.143],
        [-0.351, 0.159],
        [-0.164, 0.211],
        [-0.066, 0.196],
        [0.016, 0.162],
      ],
      1.031,
      14,
    );
    for (const j of [0, 1, 2]) {
      const h = -0.148 - j * 0.117,
        r = 0.209 - j * 0.021;
      b.rod(j === 1 ? bronze : gold, 0, h, 0, r * 2.16, 0.033, r * 2.16);
      b.rod(black, 0, h + 0.047, 0, r * 2.14, 0.026, r * 2.14);
    }
    seal(b, 0, -0.136, 0.201, 0.732);
    D.grip(fist, d, pewter);
    if (d > 0) {
      b.rod(black, 0.15, -0.221, 0, 0.34, 0.196, 0.302, 0, 0, pi / 2);
      b.rod(bronze, 0.261, -0.221, 0, 0.298, 0.035, 0.297, 0, 0, pi / 2);
      hand.rod(gold, 0, 0.033, 0.214, 0.189, 0.276, 0.197, pi / 2);
      hand.rod(black, 0, 0.031, 0.297, 0.209, 0.047, 0.211, pi / 2);
      hand.box(belt, 0, 0, 0, 0.081, 0.356, 0.093);
    }
    const limb = D.arm(d, a, b, d < 0 ? pole() : hand, 0.548, 1.668, d > 0);
    limb.fist = mount(limb.lower, fist, 0, -0.426, 0);
    return limb;
  }
  function balance(gem) {
    const f = new Form();
    for (const d of sides) {
      f.sweep(
        bronze,
        [
          [0, 0, 0, 0.076],
          [d * 0.479, 0.036, 0, 0.047],
          [d * 0.869, 0.124, -0.038, 0.062],
          [d * 1.031, 0.143, -0.045, 0.019],
        ],
        8,
      );
      f.sweep(
        pale,
        [
          [d * 0.148, -0.071, 0, 0.022],
          [d * 0.481, -0.119, 0, 0.021],
          [d * 0.691, -0.032, -0.015, 0.018],
          [d * 0.883, 0.124, -0.034, 0.017],
        ],
        6,
      );
      f.hoop(gold, d * 0.887, 0.126, -0.037, 0.103, 0.017, 0, 0, 0, 18);
      f.rock(fire, d * 0.887, 0.126, -0.034, 0.072, 0.091, 0.074);
      leaf(f, bronze, pale, [d * 0.745, 0.098, -0.036], [d * 1.148, 0.34, -0.05], 0.06, fire);
    }
    bezel(f, 0, 0, 0.017, 0.162, bronze, garnet);
    crest(f, pale, gold, gem, 0, 0.006, 0.061, 0.172, 7);
    const scale = f.bake();
    const weights = sides.map((d) => {
      const p = new Form();
      const pendulum = d > 0 ? 0.63 : 0.532;
      chain(p, [0, 0, 0], [0, -pendulum * 0.624, 0], 0.009, gold, 0.071);
      for (const e of sides)
        cable(
          p,
          bronze,
          [
            [0, -pendulum * 0.481, 0],
            [e * 0.131, -pendulum + 0.031, 0],
          ],
          0.009,
          6,
        );
      p.turn(
        black,
        0,
        -pendulum,
        0,
        [
          [-0.082, 0.036],
          [-0.041, 0.109],
          [0.038, 0.152],
          [0.048, 0.128],
        ],
        1,
        14,
      );
      p.hoop(pale, 0, -pendulum + 0.038, 0, 0.141, 0.009, pi * 0.5, 0, 0, 16);
      p.rock(lit(gem), 0, -pendulum + 0.049, 0, 0.124, 0.163, 0.134);
      p.tip(gold, 0, -pendulum - 0.112, 0, 0.084, 0.127, 0.088, pi);
      const g = mount(scale, p, d * 0.887, 0.126, -0.037);
      const shine = Art.halo(gem, 0.611, 0.65);
      shine.position.y = -pendulum + 0.049;
      g.add(shine);
      return { g, shine };
    });
    return { scale, weights };
  }
  function judge(studio = false) {
    const parts = {
      torso: harness(),
      hat: helmet(),
      arms: sides.map(sleeve),
      legs: sides.map(sabaton),
      gem,
      top: 2.087,
      front: 0.438,
      shoulder: 1.201,
      spine: 1.536,
      chest: 1.017,
      cape: Art.mantle(0x5b1832, 0xd79a51, false, true, 2, 0),
    };
    const rig = D.core(parts, studio, 0, 1.358, 4);
    const { actor, body, upper, head, arms } = rig;
    const chin = bevor(head);
    const { scale, weights } = balance(gem);
    scale.position.set(0, 2.192, -0.463);
    upper.add(scale, parts.cape);
    const [a, b] = arms,
      hammer = a.weapon;
    const tether = Art.dredger.tether(rig, b.weapon);
    const headPoint = new T.Group();
    headPoint.position.set(0.656, 1.338, 0);
    hammer.add(headPoint);
    actor.userData.emitter = headPoint;
    const axis = new T.Quaternion(),
      rot = new T.Euler();
    const measure = new T.Quaternion();
    const inverse = new T.Quaternion();
    const desired = new T.Quaternion();
    const blend = (n0, n1, w) => n0 + (n1 - n0) * w;
    function aim(arm, pitch, yaw, roll, parent, weight) {
      measure.copy(parent.quaternion).invert();
      desired.setFromEuler(rot.set(pitch, yaw, roll, "YXZ"));
      arm.quaternion.slerp(measure.multiply(desired), weight);
    }
    // Re-aim the centre of the curved edge at the live bearing. Its
    // contact point is offset from the haft, not on the centre line.
    const frame = new T.Matrix4(),
      right = new T.Vector3(),
      axisY = new T.Vector3(0, 1, 0);
    const normal = new T.Vector3(),
      long = new T.Vector3(),
      grip = new T.Vector3();
    const axisZ = new T.Vector3(0, 0, 1);
    const haft = 1.266;
    const hookAngle = new T.Quaternion().setFromAxisAngle(axisZ, Math.atan2(0.656, 1.338 * haft));
    let swing = 0,
      staff = 0,
      roll = 0,
      pressure = 0,
      bearing = 0,
      slice = 0;
    function partialOpen(u, effort, follow, t) {
      if (u.fall) return 0.13;
      const pain = u.reaction;
      const impulse = pain ? cap(pain.life / pain.span) : 0;
      return cap(0.063 + 0.043 * cos(t * 2.74) + 0.72 * effort + 0.306 * follow + 0.52 * impulse);
    }
    function act(u, m) {
      const { t, speed, rock, use } = m;
      const { id, prepare: q, age, release, recover } = use;
      // Brace at the edge of the sector until the windup ends. Then
      // the rigid blade and the simulation advance on one angular clock.
      const step = release ? 1 : smooth((age - 0.753) / 0.247);
      const follow = release ? sin(pi * cap(recover * 1.51)) : 0;
      const arc = id === 3 ? (release ? 1 - smooth((recover - 0.49) / 0.51) : q) : 0;
      const stamp = id === 4 ? q : 0,
        sear = id === 5 ? q : 0;
      const track = use.order?.marks[0];
      slice = arc;
      bearing = id === 3 ? FrostHollows.blade(track, use.order.progress || 0) - track.angle : 0;
      if (id === 3 && use.order.checked != null) bearing -= 0.226 * sin(pi * cap((recover - 0.153) * 1.73));
      const hook = id === 0 ? q : 0;
      const cross = (arc * bearing) / 1.716;
      const heave = stamp * (1 - step);
      const strike = stamp * step;
      const jolt = follow * (id === 4 || id === 5 ? 1 : 0);
      const pull = hook * smooth((age - 0.583) / 0.291);
      const catchUp = id === 0 && release ? sin(pi * recover) : 0;
      const frenzy = u.phase || 0;
      const clench = partialOpen(u, q, follow, t);
      chin.rotation.x = 0.197 * clench;
      upper.rotation.x += 0.049 - 0.153 * heave + 0.224 * strike + 0.092 * arc - 0.16 * sear + 0.047 * hook;
      upper.rotation.y +=
        -0.223 + 0.63 * cross - 0.337 * heave + 0.297 * strike + 0.351 * (hook - pull) - 0.167 * pull;
      upper.rotation.z += 0.024 + 0.114 * arc + 0.14 * heave - 0.175 * strike - 0.115 * pull + 0.079 * sear;
      head.rotation.x += 0.113 - 0.09 * stamp + 0.035 * arc - 0.217 * sear + 0.16 * strike;
      head.rotation.y += 0.176 - 0.478 * cross + 0.123 * heave - 0.319 * (hook - pull) + 0.25 * pull;
      upper.rotation.y = blend(upper.rotation.y, bearing + 1.093, arc);
      upper.rotation.z *= 1 - 0.91 * arc;
      upper.rotation.x *= 1 - 0.61 * arc;
      head.rotation.y = blend(head.rotation.y, -1.049 - 0.294 * cross, arc);
      body.position.z += -0.116 * heave + 0.166 * strike - 0.133 * catchUp + 0.081 * arc;
      body.position.y += 0.081 * heave - 0.094 * strike + 0.081 * jolt + 0.061 * sear;
      a.upper.rotation.set(-0.324 - 0.118 * rock, 0.184, -0.346 - 0.079 * speed);
      a.lower.rotation.x = -0.822 + 0.129 * rock;
      pressure = Math.max(arc, stamp, sear);
      a.lower.rotation.x = blend(a.lower.rotation.x, -0.163 - 0.462 * heave - 0.244 * sear, pressure);
      const reach = -1.461 - 0.965 * heave + 0.469 * strike - 0.832 * sear;
      const turn = id === 3 ? bearing + 0.162 : -0.209 + 0.254 * strike;
      aim(a.upper, reach, turn, -0.334 + 0.258 * strike, upper, pressure);
      const idle = 0.422 + 0.081 * rock + 0.09 * sin(t * 2.27) - 0.304 * hook;
      swing = blend(-1.376, turn, stamp + sear);
      staff = blend(idle, 1.562 - 2.269 * heave + 0.371 * strike - 1.797 * sear, stamp + sear);
      roll = blend(-1.32 + 0.137 * sin(1.861 * t), -4.712, stamp + sear);
      b.upper.rotation.x +=
        -0.069 -
        0.644 * arc -
        0.671 * heave +
        0.341 * (hook - pull) -
        1.671 * pull +
        0.461 * catchUp -
        0.938 * sear;
      b.upper.rotation.z +=
        0.145 + 0.387 * arc + 0.323 * heave + 0.346 * (hook - pull) - 0.066 * pull + 0.352 * sear;
      b.upper.rotation.y += -0.343 * arc - 0.412 * pull;
      b.lower.rotation.x += -0.381 * (hook - pull) + 0.641 * pull + 0.26 * arc - 0.301 * sear;
      scale.rotation.z = 0.079 * sin(t * 2.061) + 0.14 * rock + 0.325 * cross + 0.279 * stamp - 0.342 * sear;
      scale.position.set(0, 0, -0.463);
      scale.position.y = 2.194 + 0.076 * sin(t * 1.39) + 0.227 * frenzy + 0.161 * sear;
      parts.cape.userData.fly(
        t,
        speed,
        arc * 0.596 + strike * 0.679 + sear * 0.94 + Math.min(0.729, (u.reaction?.life || 0) * 3),
      );
    }
    function late(u, m) {
      tether(u, m.use, m);
      actor.getWorldQuaternion(axis);
      hammer.parent.getWorldQuaternion(inverse);
      hammer.scale.y = hammer.scale.x * haft;
      desired.setFromEuler(rot.set(staff, swing, 0, "YXZ"));
      desired.multiply(measure.setFromAxisAngle(axisY, roll));
      if (slice > 0) {
        hammer.getWorldPosition(grip);
        actor.worldToLocal(grip);
        const r = m.use.order.marks[0].r / rig.scale;
        long.set(r * sin(bearing), 0.924 - 0.105 * sin(bearing), r * cos(bearing)).sub(grip);
        // A small lean through the waist closes reach; preserve the
        // handle length and keep both sabatons planted through the turn.
        const slack = long.length() - hypot(0.656, 1.338 * haft);
        long.normalize();
        upper.position.addScaledVector(long, slice * cap(slack, -0.118, 0.151));
        right.set(cos(bearing), 0, -sin(bearing));
        normal.crossVectors(right, long).normalize();
        right.crossVectors(long, normal).normalize();
        frame.makeBasis(right, long, normal);
        desired.slerp(measure.setFromRotationMatrix(frame).multiply(hookAngle), slice);
      }
      hammer.quaternion.copy(inverse.invert()).multiply(axis).multiply(desired);
      if (u.reaction || u.fall) hammer.rotation.z += 0.173 * (u.reaction?.hit.side || 0);
      if (!u.fall && hammer.scale.x > 0.4) {
        Art.motion.stopAtGround(actor, hammer);
      }
      for (const a of arms) a.fist.quaternion.copy(a.weapon.quaternion);
      const w = weights;
      scale.getWorldQuaternion(inverse).invert();
      for (const [i, d] of sides.entries()) {
        const { g, shine } = w[i];
        const over = u.phase || 0;
        const swing = 0.119 * sin(m.t * 3.871 + d) + 0.369 * pressure + 0.197 * m.rock;
        desired.setFromEuler(rot.set(swing * 0.4, u.angle, swing * d, "YXZ"));
        g.quaternion.copy(inverse).multiply(desired);
        shine.scale.setScalar(0.611 + 0.313 * pressure + 0.262 * over);
        shine.material.opacity = 0.46 + pressure * 0.266 + over * 0.191;
      }
    }
    // The pans swing under gravity independently of the beam. During a
    // side fall one touches down before its pivot. Let it turn on the
    // hanging ring instead of propping up an entire suit of armour.
    const back = new T.Vector3();
    parts.ground = () => {
      const low = (0.017 - 2.6 * actor.userData.resting.sink) * rig.scale;
      const beam = (scale.userData.sole ??= actor.userData.hitSurface.parts.filter((p) => p.joint === scale));
      scale.updateWorldMatrix(true, true);
      Art.motion.stopAtGround(actor, scale, low + 0.026);
      scale.updateWorldMatrix(true, true);
      const y = Art.motion.support(beam);
      if (y < low) {
        scale.getWorldPosition(back);
        back.y += low - y;
        scale.position.copy(upper.worldToLocal(back));
      }
      for (const [i, { g }] of weights.entries()) {
        // A nearly vertical chain has no stable horizontal hinge axis.
        // Choose the outside of the balance so it cannot flip sides.
        const span = (i ? 0.63 : 0.532) + 0.176;
        const y = (g.getWorldPosition(back).y - low) / rig.scale;
        if (y < span) {
          const len = hypot(span, 0.148);
          const angle = Math.atan2(0.148, span) + Math.acos(cap(y / len, -0.84, 1));
          scale.getWorldQuaternion(inverse).invert();
          desired.setFromEuler(rot.set(0, 0, sides[i] * angle, "YXZ"));
          g.quaternion.copy(inverse).multiply(axis).multiply(desired);
        }
        Art.motion.stopAtGround(actor, g, low);
      }
    };
    return D.bind(rig, act, late, 9.432);
  }
  judge.pole = pole;
  return judge;
})();
