"use strict";
// The three orders carry recognisably different forged tools. Each
// surface here lives on the weapon joint, including the wrapped grip,
// the two sides of a bevel and the recess under a polished fuller.
Art.armaments = (() => {
  const { pi, tau, alloy, chased, lit, horn, hide, verdigris } = Art;
  const { sin, cos } = Math;
  const { leaf, brooch } = Art.craft;
  const sides = [-1, 1];
  const iron = alloy(0x302d35),
    silver = alloy(0xe1e8e7),
    black = alloy(0x171822);
  const bone = horn(0xe9cd9c);
  function kit(p) {
    const z = p.zone;
    return {
      dark: alloy([0x29302a, 0x2c1d27, 0x162c45][z]),
      paint: Art.lacquer([0x214436, 0x69251e, 0x244f79][z]),
      trim: alloy([0xd9b470, 0xe79448, 0xb1deff][z]),
      border: alloy([0xf3dba3, 0xffce81, 0xefffff][z]),
      steel: chased([0x627770, 0x565261, 0x7393b3][z]),
      band: verdigris([0x86603b, 0x915332, 0x58728e][z]),
      skin: hide([0x673520, 0x432324, 0x263757][z]),
      seed: lit(p.gem),
    };
  }
  function collar(f, paint, y, r, h, count = 10) {
    f.turn(
      paint,
      0,
      y,
      0,
      [
        [-h * 0.5, r * 0.86],
        [-h * 0.337, r],
        [h * 0.286, r],
        [h * 0.5, r * 0.846],
      ],
      1,
      count,
    );
  }
  function spiral(f, paint, r, start, end, turns, band, phase = 0) {
    const n = turns * 8;
    let prev;
    for (let i = 0; i <= n; i++) {
      const a = phase + (i * tau) / 8;
      const y = start + ((end - start) * i) / n;
      const x = r * sin(a),
        z = r * cos(a);
      const pt = [
        [x, y - band * 0.5, z],
        [x, y + band * 0.5, z],
      ];
      if (prev) f.face(paint, [prev[0], pt[0], pt[1], prev[1]]);
      prev = pt;
    }
  }
  function grip(f, t, lo, hi, power = false) {
    const r = power ? 0.052 : 0.043;
    f.turn(
      t.skin,
      0,
      0,
      0,
      [
        [lo, 0.768 * r],
        [lo + 0.031, r],
        [hi - 0.039, r],
        [hi, 0.84 * r],
      ],
      1,
      10,
    );
    const h = Math.min(hi, 0.222);
    spiral(f, hide(0x20191a), r * 1.043, -0.235, h - 0.031, 7, 0.043);
    spiral(f, t.band, r * 1.056, -0.232, h - 0.028, 7, 0.005);
    for (const y of [lo + 0.027, -0.259, h]) {
      collar(f, y < -0.24 ? t.band : t.trim, y, r * 1.47, 0.047);
      collar(f, t.border, y + 0.019, r * 1.361, 0.009, 8);
    }
    if (hi > 0.544) {
      const y = hi - 0.183;
      for (const s of sides)
        f.sweep(
          t.band,
          [
            [s * r, 0.219, 0, 0.005],
            [s * (r + 0.006), 0.373, 0, 0.011],
            [s * r, y + 0.054, 0, 0.014],
          ],
          5,
        );
      collar(f, t.trim, y, r * 1.31, 0.037, 8);
      collar(f, t.dark, y + 0.044, r * 1.167, 0.027, 8);
    }
  }
  // Each cross section lists height, two edge positions and thickness
  // at the spine. The edge is shared between front and rear faces.
  function grind(f, profiles, flutes, paints) {
    for (const side of sides) {
      let prev;
      for (let i = 0; i < profiles.length; i++) {
        const [y, l, r, t] = profiles[i];
        const row = flutes.map(([u, h]) => [l + (r - l) * u, y, h * t * side]);
        if (prev) {
          for (let j = 0; j < row.length - 1; j++) {
            const quad = [prev[j], prev[j + 1], row[j + 1], row[j]];
            f.face(paints[j], side === 1 ? quad : quad.reverse());
          }
        }
        if (i === 0 || i === profiles.length - 1) {
          for (let j = 0; j < row.length - 1; j++) {
            const a = row[j],
              b = row[j + 1],
              az = [a[0], a[1], 0],
              bz = [b[0], b[1], 0];
            const panel = !a[2] ? [a, b, bz] : !b[2] ? [a, b, az] : [a, b, bz, az];
            f.face(iron, i > 0 === (side === 1) ? panel : panel.reverse());
          }
        }
        prev = row;
      }
    }
  }
  function axe(f, p, t) {
    const { boss } = p,
      h = boss ? 1.16 : 0.812;
    grip(f, t, -0.421, h + 0.1, boss);
    collar(f, t.steel, h, 0.093, 0.287);
    for (const y of [h - 0.142, h + 0.142]) collar(f, t.trim, y, 0.105, 0.043);
    for (const s of boss ? sides : [-1]) {
      const blade = [
        [-0.398, 0.407, 0.411, 0.003],
        [-0.302, 0.313, 0.451, 0.034],
        [-0.245, 0.263, 0.491, 0.048],
        [-0.188, 0.223, 0.509, 0.055],
        [-0.163, 0.171, 0.501, 0.057],
        [-0.136, 0.12, 0.514, 0.06],
        [-0.086, 0.006, 0.523, 0.066],
        [0.037, 0.002, 0.516, 0.071],
        [0.14, 0.041, 0.488, 0.062],
        [0.213, 0.168, 0.457, 0.046],
        [0.306, 0.397, 0.419, 0.01],
      ].map(([y, a, b, t]) => [h + y, s < 0 ? -b : a, s < 0 ? -a : b, t]);
      const cuts = [
        [0, 0],
        [0.09, 0.451],
        [0.13, 0.54],
        [0.181, 0.62],
        [0.39, 0.53],
        [0.42, 0.762],
        [0.679, 1],
        [0.829, 0.713],
        [1, 0],
      ];
      const paints = [silver, t.border, t.band, t.steel, iron, t.steel, t.paint, t.trim];
      grind(
        f,
        blade,
        s < 0 ? cuts : cuts.map(([x, y]) => [1 - x, y]).reverse(),
        s < 0 ? paints : paints.reverse(),
      );
      for (const d of sides) {
        // A little gilded yew branch lies on the cheek of the head.
        f.sweep(
          t.trim,
          [
            [s * 0.056, h + 0.028, d * 0.058, 0.034],
            [s * 0.16, h + 0.016, d * 0.076, 0.042],
            [s * 0.274, h + 0.011, d * 0.066, 0.017],
            [s * 0.378, h + 0.099, d * 0.051, 0.003],
          ],
          6,
        );
        for (const sign of sides) {
          leaf(
            f,
            t.paint,
            t.border,
            [s * 0.171, h + 0.017, d * 0.084],
            [s * 0.32, h + 0.044 + sign * 0.137, d * 0.052],
            0.033,
            t.seed,
          );
          f.rock(t.border, s * 0.149, h + sign * 0.09, d * 0.066, 0.035, 0.034, 0.024);
        }
        f.rock(black, s * 0.169, h + 0.02, d * 0.097, 0.119, 0.147, 0.027, 0, 0, s * 0.152);
        f.rock(t.seed, s * 0.169, h + 0.02, d * 0.116, 0.058, 0.086, 0.019);
      }
    }
    if (!boss)
      f.sweep(
        bone,
        [
          [0.019, h, 0, 0.078],
          [0.119, h + 0.027, 0, 0.067],
          [0.192, h + 0.104, 0, 0.049],
          [0.203, h + 0.24, 0, 0.007],
        ],
        8,
      );
    f.sweep(
      t.trim,
      [
        [0, h + 0.151, 0, 0.083],
        [0, h + 0.267, 0, 0.054],
        [0.018, h + 0.353, 0, 0.003],
      ],
      7,
    );
    f.hoop(t.band, 0, -0.421, 0, 0.068, 0.016, 0, 0, 0, 10);
  }
  function cleaver(f, p, t) {
    grip(f, t, -0.392, 0.395);
    const spine = [
      [0.236, -0.089, 0.091, 0.042],
      [0.329, -0.136, 0.172, 0.081],
      [0.39, -0.124, 0.103, 0.062],
      [0.456, -0.115, 0.067, 0.052],
      [0.634, -0.112, 0.064, 0.052],
      [0.761, -0.127, 0.087, 0.061],
      [0.912, -0.147, 0.123, 0.069],
      [1.044, -0.172, 0.186, 0.073],
      [1.131, -0.188, 0.236, 0.079],
      [1.168, -0.185, 0.271, 0.075],
      [1.192, -0.119, 0.298, 0.066],
      [1.227, 0.023, 0.338, 0.053],
      [1.271, 0.208, 0.361, 0.037],
      [1.338, 0.39, 0.396, 0.001],
    ];
    grind(
      f,
      spine,
      [
        [0, 0],
        [0.103, 0.714],
        [0.166, 0.879],
        [0.242, 1],
        [0.315, 0.756],
        [0.419, 0.771],
        [0.466, 0.9],
        [0.758, 0.601],
        [0.814, 0.463],
        [1, 0],
      ],
      [t.band, t.trim, t.dark, iron, t.paint, t.dark, t.steel, t.trim, silver],
    );
    for (const d of sides) {
      const strip = spine
        .slice(2, -2)
        .map(([y, a, b, w], i) => [
          a + 0.363 * (b - a),
          y,
          (w * 0.783 + 0.003) * d,
          i === 0 ? 0.002 : i > 7 ? 0.004 : 0.009,
        ]);
      f.sweep(t.seed, strip, 5);
      // Inset vents become wider toward the heavy toe of the blade.
      for (let i = 0; i < 4; i++) {
        const y = 0.99 + i * 0.051,
          x = 0.015 + i * 0.026,
          z = 0.048 + i * 0.003;
        f.box(black, x, y, z * d, 0.027, 0.064, 0.015, 0, d * 0.148, -0.498);
        f.box(t.seed, x + 0.002, y, (z + 0.008) * d, 0.011, 0.052, 0.007, 0, d * 0.148, -0.498);
      }
      f.rock(t.border, -0.067, 0.409, 0.061 * d, 0.043, 0.044, 0.022);
      f.rock(t.border, -0.111, 1.119, 0.083 * d, 0.038, 0.037, 0.021);
      f.sweep(
        t.band,
        [
          [0, 0.301, 0.048 * d, 0.058],
          [0.134, 0.301, 0.059 * d, 0.039],
          [0.204, 0.234, 0.031 * d, 0.018],
          [0.183, 0.188, 0.028 * d, 0.006],
        ],
        6,
      );
      f.rock(t.trim, -0.056, 0.324, d * 0.08, 0.144, 0.102, 0.038);
      f.rock(iron, -0.056, 0.321, d * 0.101, 0.074, 0.071, 0.028);
      f.rock(t.seed, -0.056, 0.321, d * 0.12, 0.038, 0.038, 0.011);
    }
    f.sweep(
      t.steel,
      [
        [-0.038, 0.302, 0, 0.076],
        [-0.193, 0.276, 0, 0.052],
        [-0.206, 0.043, 0, 0.029],
        [-0.169, -0.187, 0, 0.027],
        [-0.084, -0.295, 0, 0.044],
        [-0.039, -0.317, 0, 0.042],
      ],
      7,
    );
    for (let i = 0; i < 4; i++)
      f.rock(t.trim, -0.181 - 0.011 * i, 0.02 + i * 0.059, 0.018, 0.039, 0.041, 0.044);
    collar(f, t.dark, -0.322, 0.077, 0.075, 8);
  }
  function sword(f, p, t) {
    const h = p.boss ? 1.901 : 1.299;
    grip(f, t, -0.348, 0.263, p.boss);
    const profile = [
      [0.195, 0.078, 0.04],
      [0.318, 0.147, 0.068],
      [0.387, 0.106, 0.056],
      [0.488, 0.077, 0.047],
      [h * 0.66, 0.089, 0.05],
      [h * 0.769, 0.086, 0.046],
      [h * 0.881, 0.076, 0.043],
      [h * 0.931, 0.043, 0.027],
      [h, 0.002, 0.003],
    ];
    const w = p.boss ? 1.323 : 1;
    grind(
      f,
      profile.map(([y, x, z]) => [y, -w * x, w * x, w * z]),
      [
        [0, 0],
        [0.167, 0.532],
        [0.333, 0.89],
        [0.407, 1],
        [0.45, 0.671],
        [0.55, 0.671],
        [0.593, 1],
        [0.667, 0.89],
        [0.833, 0.532],
        [1, 0],
      ],
      [silver, t.steel, t.band, t.dark, t.seed, t.dark, t.band, t.steel, silver],
    );
    for (const sign of sides) {
      f.sweep(
        t.band,
        [
          [0, 0.221, 0, 0.071],
          [sign * 0.143, 0.243, 0, 0.05],
          [sign * 0.223, 0.288, 0, 0.037],
          [sign * 0.299, 0.428, 0, 0.018],
          [sign * 0.246, 0.469, 0, 0.001],
        ],
        7,
      );
      leaf(f, t.steel, t.trim, [sign * 0.072, 0.212, 0.022], [sign * 0.25, 0.341, 0.007], 0.052, t.seed);
      for (const d of sides) {
        f.sweep(
          t.border,
          [
            [sign * 0.091, 0.219, d * 0.041, 0.019],
            [sign * 0.198, 0.258, d * 0.043, 0.011],
            [sign * 0.277, 0.396, d * 0.017, 0.004],
          ],
          5,
        );
        leaf(f, t.trim, t.band, [0, 0.176, d * 0.087], [sign * 0.114, 0.332, d * 0.056], 0.032);
        f.rock(t.trim, sign * 0.171, 0.259, d * 0.055, 0.047, 0.044, 0.034);
      }
      leaf(f, t.steel, t.trim, [0, 0.171, sign * 0.064], [0, 0.409, sign * 0.061], 0.058, t.seed);
      brooch(f, t.band, p.gem, 0, 0.258, sign * 0.075, 0.063, 6);
    }
    f.rock(t.steel, 0, -0.344, 0, 0.148, 0.189, 0.133);
    f.rock(t.seed, 0, -0.353, 0.062, 0.055, 0.095, 0.019);
  }
  function ram(f, p, t) {
    grip(f, t, -0.527, 1.232, true);
    const y = 1.184;
    f.turn(
      t.steel,
      0,
      y,
      0,
      [
        [-0.562, 0.186],
        [-0.519, 0.27],
        [-0.47, 0.287],
        [-0.39, 0.267],
        [-0.211, 0.212],
        [-0.127, 0.314],
        [0.127, 0.314],
        [0.211, 0.212],
        [0.39, 0.267],
        [0.47, 0.287],
        [0.519, 0.27],
        [0.562, 0.186],
      ],
      1,
      12,
      0,
      0,
      pi / 2,
    );
    for (const d of sides) {
      for (const x of [0.143, 0.311, 0.466])
        f.rod(
          t.trim,
          d * x,
          y,
          0,
          x === 0.143 ? 0.636 : 0.579,
          0.052,
          x === 0.143 ? 0.636 : 0.579,
          0,
          0,
          pi / 2,
        );
      for (let k = 0; k < 10; k++) {
        const a = (k * tau) / 10,
          c = cos(a),
          s = sin(a);
        f.box(t.dark, d * 0.542, y + 0.161 * c, 0.161 * s, 0.086, 0.156, 0.096, a);
        if (k % 2 === 0)
          f.tip(iron, d * 0.589, y + 0.208 * c, 0.208 * s, 0.079, 0.132, 0.082, 0, 0, (-d * pi) / 2);
        f.rock(t.border, d * 0.585, y + 0.175 * c, 0.175 * s, 0.024, 0.044, 0.042, a);
        f.box(t.dark, d * 0.233, y + 0.233 * c, 0.233 * s, 0.139, 0.071, 0.098, a);
        f.box(t.seed, d * 0.233, y + 0.272 * c, 0.272 * s, 0.122, 0.012, 0.036, a);
        f.box(t.band, d * 0.411, y + 0.263 * c, 0.263 * s, 0.127, 0.074, 0.114, a);
        f.rock(t.border, d * 0.416, y + 0.307 * c, 0.307 * s, 0.049, 0.043, 0.051);
      }
      f.rod(t.band, d * 0.535, y, 0, 0.208, 0.114, 0.208, 0, 0, pi / 2);
      f.rod(black, 0, y, d * 0.301, 0.339, 0.066, 0.339, pi / 2);
      f.hoop(t.trim, 0, y, d * 0.347, 0.155, 0.022, 0, 0, 0, 14);
      for (let i = -1; i <= 1; i++) f.box(t.seed, 0.077 * i, y, d * 0.342, 0.041, i ? 0.154 : 0.227, 0.026);
    }
    collar(f, t.trim, 1.512, 0.103, 0.139);
    collar(f, t.steel, 0.894, 0.09, 0.09);
    f.glow(0, y, 0.361, p.gem, 1, 0.527);
  }
  function staff(f, p) {
    const t = kit(p);
    grip(f, t, -1.042, 1.042);
    for (const y of [-0.921, -0.434, 0.426, 0.817, 0.927])
      collar(f, y === 0.927 ? t.paint : t.band, y, 0.058, 0.043);
    f.tip(t.trim, 0, -1.097, 0, 0.101, 0.136, 0.101, pi);
    f.rock(t.seed, 0, 1.279, 0, 0.193, 0.352, 0.198);
    f.glow(0, 1.283, 0, p.gem, 0.81, 0.691);
    if (p.zone === 0) {
      for (const s of sides) {
        f.sweep(
          horn(0x946441),
          [
            [0, 0.89, 0, 0.059],
            [s * 0.149, 1.072, -0.04, 0.064],
            [s * 0.216, 1.277, 0, 0.031],
            [s * 0.185, 1.457, 0.054, 0.019],
            [s * 0.084, 1.592, 0.093, 0.002],
          ],
          7,
        );
        f.sweep(
          bone,
          [
            [s * 0.185, 1.214, 0.01, 0.028],
            [s * 0.314, 1.354, 0.046, 0.021],
            [s * 0.331, 1.52, 0.006, 0.001],
          ],
          6,
        );
        for (let k = 0; k < 4; k++) {
          const y = 0.927 + k * 0.054;
          leaf(
            f,
            t.paint,
            t.border,
            [s * 0.061, y, 0.044],
            [s * (0.189 + 0.039 * k), y + 0.154, 0.083],
            0.034,
            k === 2 ? t.seed : null,
          );
        }
      }
      brooch(f, t.band, p.gem, 0, 1.025, 0.069, 0.068);
    } else if (p.zone === 1) {
      for (let k = 0; k < 6; k++) {
        const x = sin((k * tau) / 6),
          z = cos((k * tau) / 6);
        f.sweep(
          t.band,
          [
            [0, 0.963, 0, 0.037],
            [0.141 * x, 1.182, 0.141 * z, 0.029],
            [0.152 * x, 1.372, 0.152 * z, 0.024],
            [0, 1.525, 0, 0.018],
          ],
          6,
        );
        f.rock(t.trim, 0.164 * x, 1.099, 0.164 * z, 0.047, 0.044, 0.044);
      }
      for (const y of [1.107, 1.186, 1.373, 1.431])
        f.hoop(t.trim, 0, y, 0, y === 1.107 ? 0.16 : 0.154, 0.016, pi / 2, 0, 0, 12);
      collar(f, t.steel, 1.521, 0.093, 0.045);
      f.hoop(t.band, 0, 1.586, 0, 0.066, 0.013, 0, 0, 0, 10);
    } else {
      f.hoop(t.band, 0, 1.266, 0, 0.226, 0.027, 0, 0, 0, 16);
      f.hoop(t.trim, 0, 1.266, 0, 0.187, 0.011, 0, 0, 0, 14);
      for (let i = 0; i < 8; i++) {
        const x = sin((i * tau) / 8),
          y = cos((i * tau) / 8),
          r = i % 2 ? 0.286 : 0.337;
        leaf(
          f,
          t.steel,
          t.trim,
          [x * 0.161, 1.266 + y * 0.161, 0.014],
          [x * r, 1.266 + y * r, 0.004],
          0.047,
          t.seed,
        );
      }
      f.sweep(
        t.trim,
        [
          [0, 1.092, 0, 0.041],
          [0, 1.156, 0.061, 0.026],
          [0, 1.207, 0.039, 0.008],
        ],
        6,
      );
    }
  }
  function weapon(f, p) {
    const t = kit(p);
    if (p.zone === 0) axe(f, p, t);
    else if (p.zone === 1) (p.boss ? ram : cleaver)(f, p, t);
    else sword(f, p, t);
  }
  // Loft each bevel separately. The cutting edge and the spine meet
  // at one point, including on the reverse face. Width follows the
  // clearance profile used by the grip solver.
  function quillons(f, p) {
    // The forged cross guard bends away from the hand. Carry the tang
    // through a steel web, with mirrored bevels and a separate brass lip.
    const arc = [
      [0, 0.23, 0.062, 0.06],
      [0.059, 0.23, 0.059, 0.056],
      [0.086, 0.231, 0.054, 0.048],
      [0.162, 0.233, 0.047, 0.043],
      [0.191, 0.236, 0.046, 0.041],
      [0.218, 0.246, 0.041, 0.038],
      [0.29, 0.289, 0.038, 0.032],
      [0.34, 0.32, 0.031, 0.028],
      [0.377, 0.415, 0.001, 0.001],
    ];
    const bevels = [[-1, 0], [-0.81, 0.49], [-0.54, 0.89], [-0.11, 1], [0.42, 0.866], [0.805, 0.66], [1, 0]];
    const paints = [p.edge, p.edge, p.steel, p.steel, p.edge, silver];
    for (const s of sides) for (const d of sides) {
      const at = ([x, y, r, w], [h, k]) => [x * s, y + h * r, d * w * k];
      for (let i = 1; i < arc.length; i++) {
        const a = arc[i - 1], b = arc[i];
        for (let k = 0; k < paints.length; k++) {
          const l = bevels[k], h = bevels[k + 1];
          const quad = [at(a, l), at(b, l), at(b, h), at(a, h)];
          const collar = i === 2 || i === 5 || i === 8;
          const paint = collar && k !== 5 ? p.edge : paints[k];
          f.face(paint, s === d ? quad : quad.reverse(), undefined, [0.758, 0.851, 1.131, 1.146]);
        }
      }
      f.rock(black, s * 0.19, 0.236, d * 0.041, 0.046, 0.046, 0.012);
      f.rock(p.edge, s * 0.19, 0.236, d * 0.046, 0.031, 0.031, 0.011);
      // Shield the root of the fuller on both faces. The old flat piece
      // left the rear of the sword unworked and the tips off the steel.
      const point = (x, y, z) => [s * x, y, d * z];
      const shoe = [
        point(0.012, 0.262, 0.038), point(0.077, 0.274, 0.043),
        point(0.131, 0.36, 0.011), point(0.038, 0.489, 0.028),
        point(0.026, 0.383, 0.036),
      ];
      const peak = point(0.078, 0.357, 0.061);
      const base = point(0.069, 0.366, 0.012);
      for (let i = 0; i < shoe.length; i++) {
        const a = shoe[i], b = shoe[(i+1) % shoe.length];
        f.face(i === 2 ? p.edge : p.steel, s === d ? [a,b,peak] : [b,a,peak]);
        f.face(iron, s === d ? [b,a,base] : [a,b,base]);
      }
      f.sweep(p.edge, [
        [...shoe[0], 0.006], [...peak, 0.009], [...shoe[3], 0.002],
      ], 5);
    }
    for (const d of sides) Art.attire.collet(f, p, 0, 0.253, d * 0.102, 0.073, 0.084, 0.092);
  }
  function longsword(f, p) {
    const { steel, edge } = p;
    const crowned = p.tier === 3;
    const blade = crowned
      ? [
          [0.23, 0.088, 0.031],
          [0.36, 0.155, 0.036],
          [0.524, 0.084, 0.032],
          [0.767, 0.115, 0.031],
          [0.89, 0.085, 0.028],
          [1.39, 0.083, 0.024],
          [1.57, 0.083, 0.022],
          [1.716, 0.113, 0.019],
          [1.856, 0.0354, 0.008],
          [1.92, 0, 0],
        ]
      : [
          [0.23, 0.088, 0.031],
          [0.36, 0.133, 0.036],
          [0.49, 0.081, 0.032],
          [0.92, 0.071, 0.028],
          [1.37, 0.062, 0.024],
          [1.68, 0.054, 0.019],
          [1.816, 0.026, 0.011],
          [1.92, 0, 0],
        ];
    const metal = (t) => ({ ...alloy(t), polish: steel.polish });
    const sharp = alloy(0xe2eef4),
      bright = metal(0xa7bed1),
      seam = metal(0x33435b),
      spine = metal(0x5b7286);
    // The channel floor, a polished rim and the reflected shoulder of
    // the bevel stay continuous through the flare of a crowned blade.
    const cuts = [
      [1, 0],
      [0.926, 0.196],
      [0.784, 0.48],
      [0.403, 1],
      [0.343, 0.978],
      [0.227, 0.697],
      [0, 0.697],
    ];
    for (const d of sides)
      for (const s of sides) {
        const paints = [sharp, bright, s === d ? steel : metal(0xb8c9d2), bright, seam, spine];
        const point = ([y, width, depth], k) => [s * cuts[k][0] * width, y, d * cuts[k][1] * depth];
        const facet = (paint, points) => f.face(paint, d * s === 1 ? points : points.reverse());
        for (let i = 1; i < blade.length; i++) {
          const a = blade[i - 1],
            b = blade[i];
          for (let k = 0; k < paints.length; k++) {
            const pts = [point(a, k), point(b, k)];
            if (b[1]) pts.push(point(b, k + 1));
            pts.push(point(a, k + 1));
            facet(i === 1 && k === 2 ? edge : paints[k], pts);
            if (k === 2 && p.temper && a[0] >= 0.89 && b[0] <= 1.716) {
              // Start near the tip, clear of the grip, seal and sockets.
              // Each row is an actual flat on this blade, including the
              // flare at the top of the rare crowned form.
              const [start, count] = crowned
                ? (i === 7 ? [0, 3] : i === 6 ? [3, 3] : [6, 6])
                : (i === 5 ? [0, 5] : [5, 7]);
              for (let j = 0; j < count; j++)
                Art.attire.strike(f, p, start + j, pts, 1 - (j + 1) / count, 1 - j / count);
            }
          }
          const groove = ([y, w, h], r) => [r * w * s, y, d * (h * 0.697 + 0.0006)];
          if (a[0] >= 0.49 && b[0] <= 1.82) {
            const fade = b[0] > 1.8 ? 0.013 : 0.103;
            facet(p.inlay, [groove(a, 0.103), groove(b, fade), groove(b, 0), groove(a, 0)]);
            facet(edge, [groove(a, 0.195), groove(b, fade * 1.79), groove(b, fade * 1.53), groove(a, 0.158)]);
          }
        }
        // Short chased marks cut into the flats on both faces.
        for (let i = 0; i < 5; i++) {
          const y = 0.575 + i * 0.071;
          const at = (h, r) => {
            const j = blade.findIndex((b) => b[0] >= h),
              a = blade[j - 1],
              b = blade[j];
            const m = (h - a[0]) / (b[0] - a[0]);
            const w = a[1] + m * (b[1] - a[1]),
              z = a[2] + m * (b[2] - a[2]);
            const v = 1 - (r - 0.403) * (0.52 / 0.381);
            return [w * s * r, h, (v * z + 0.00078) * d];
          };
          facet(i === 0 ? edge : sharp, [
            at(y + 0.038, 0.712),
            at(y + 0.05, 0.712),
            at(y + 0.009, 0.463),
            at(y, 0.463),
          ]);
        }
      }
    spiral(f, hide(0x2b1815), 0.0459, -0.222, 0.162, 8, 0.038);
    spiral(f, edge, 0.0464, -0.211, 0.173, 8, 0.0041);
    for (const y of [-0.248, 0.176]) collar(f, edge, y, 0.057, 0.037, 12);
    for (const d of sides) {
      f.rock(edge, 0, -0.31, d * 0.053, 0.108, 0.129, 0.052);
      f.rock(p.inlay, 0, -0.306, d * 0.076, 0.039, 0.069, 0.021);
    }
    quillons(f, p);
  }
  // Model and grip solver share the centre of each striking face.
  // The gripped radius of a blow is invariant. A narrower bit rides
  // farther up its handle, keeping the wrist, striking distance and tip.
  // Each register is [blank height, fitted height, breadth, thickness].
  // Use the same registers for every inlay, worn finish and spindle.
  function head(x, y, shaft, width, gauge, depth, crown, heel) {
    const rise = Math.sqrt(y * y + x * x - width * width);
    const breadth = width / x;
    const low = y - heel;
    const high = y + 0.428;
    const guide = [
      [-0.65, -0.65, 0.685, 0.685],
      [-0.243, -0.243, 0.791, 0.791],
      [0.231, 0.231, 0.791, 0.791],
      [0.361, 0.381, 0.676, 0.676],
      [low, rise + (low - y) * gauge, breadth, depth],
      [high, rise + (high - y) * gauge, breadth, depth],
      [crown, crown, 0.621, 0.665],
    ];
    return { blank: { x, y }, x: width, y: rise, shaft, guide, breadth, gauge, depth };
  }
  const faces = {
    1: head(0.571, 1.327, 1.87, 0.286, 0.523, 0.599, 1.874, 0.552),
    2: head(0.576, 1.285, 1.53, 0.242, 0.418, 0.418, 1.839, 0.363),
  };
  // Keep the two ends and every cutting radius on the pole. The bottom
  // of the blade draws up to leave a visible ferrule above the forward fist.
  const span = 0.519;
  const section = (x, y, width) => [span * width, Math.sqrt(y * y + x * x - (width * span) ** 2)];
  const bill = [
    [0.513, 2.418, 0.513], [0.488, 2.554, 0.488], [0.437, 2.688, 0.437],
    [0.321, 2.818, 0.423], [0.256, 2.886, 0.603],
  ];
  const edges = bill.map(([x, y, width]) => section(x, y, width));
  const hook = [0.459 * span, 2.233];
  const pole = {
    edges, hook,
    guide: [
      [-1.072, -1.072, 0.746, 0.746],
      [-0.812, -0.812, 0.781, 0.781],
      [1.405, 1.405, 0.781, 0.781],
      [1.62, 1.62, 0.687, 0.687],
      [1.915, 2.132, span, 0.611],
      [2.063, hook[1], span, 0.611],
      ...bill.map(([, y], i) => [y, edges[i][1], span, 0.611]),
      [3.246, 3.246, 0.597, 0.635],
    ],
  };
  return { staff, weapon, kit, longsword, spiral, collar, faces, pole };
})();
