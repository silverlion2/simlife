"use strict";
// 马帮驮骡. The pack animal has no second simulation. The courier's road
// pose drives the feet. Wind can only affect the pennon, never the hoof
// placement, a save, a collision body or the player's tread trail.
Art.packMule = (() => {
  const { T, Form, pelt, hide, horn, quill, alloy, chased, lit, pi, tau } = Art;
  const { sin, cos, atan2, hypot, min, max, abs, sqrt, exp, floor } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const wrap = (a) => atan2(sin(a), cos(a));
  const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const sides = [-1, 1],
    rigs = new WeakMap();
  const dyes = [0xbd5940, 0x75aa6c, 0xd0933e, 0x69b6c9].map(pelt);
  const dark = hide(0x321c1c),
    ox = hide(0x78412c),
    tan = hide(0xad6335),
    cord = hide(0xdcb574);
  const gold = chased(0xefbb56),
    bronze = alloy(0xbd7633),
    iron = alloy(0x52616b);
  const black = horn(0x201c24),
    mane = quill(0x2b2020),
    hair = quill(0x503327);
  const flax = pelt(0xf4cd88),
    indigo = pelt(0x243643);
  const back = 1.06;
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const part = new T.Group();
    part.name = name;
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  // Each cross-section specifies height, advance, two radii, colour and
  // optionally its slope. Join the loops with smooth normals while keeping
  // the seam in the fur coordinates independent of the silhouette.
  function coat(f, rows, n = 12, slope = 0) {
    let length = 0;
    const circles = rows.map(([y, z, w, h, , a = slope]) => {
      const ring = [];
      for (let j = 0; j < n; j++) {
        const t = (tau * j) / n;
        ring.push(v(cos(t) * w, y + h * sin(t) * cos(a), z + h * sin(t) * sin(a)));
      }
      return ring;
    });
    const b = f.start(pelt(0xffffff)),
      offset = b.p.length / 3;
    const u = v(),
      normal = v();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i],
        ring = circles[i];
      if (i) length += hypot(row[0] - rows[i - 1][0], row[1] - rows[i - 1][1]);
      f.start(pelt(row[4]));
      for (let j = 0; j <= n; j++) {
        const k = j % n;
        u.subVectors(circles[min(i + 1, rows.length - 1)][k], circles[max(i - 1, 0)][k]);
        normal
          .subVectors(ring[(j + 1) % n], ring[(j + n - 1) % n])
          .cross(u)
          .normalize();
        f.vertex(b, ring[k], normal, (j * (n >= 16 ? 3 : 1)) / n, length * 2.35, 0.85 + 0.15 * normal.y);
        if (i && j) {
          const p = offset + i * (n + 1) + j;
          b.idx.push(p - n - 2, p - n - 1, p, p - n - 2, p, p - 1);
        }
      }
    }
  }
  function trunk(frame) {
    const f = new Form();
    // Deep ribs behind a narrow, high wither and a rounder croup.
    coat(
      f,
      [
        [1.128, -0.761, 0.018, 0.027, 0x33201e],
        [1.084, -0.721, 0.142, 0.179, 0x603325],
        [1.067, -0.647, 0.235, 0.262, 0x8f4f33],
        [1.06, -0.52, 0.279, 0.312, 0xb46d3d],
        [1.058, -0.383, 0.278, 0.302, 0xa25c30],
        [1.043, -0.237, 0.254, 0.3, 0x8b4a2b],
        [1.031, -0.042, 0.288, 0.326, 0x925734],
        [1.032, 0.131, 0.301, 0.341, 0xa36236],
        [1.052, 0.243, 0.296, 0.342, 0x955533],
        [1.075, 0.381, 0.267, 0.338, 0x89442b],
        [1.068, 0.508, 0.259, 0.32, 0x9e562e],
        [1.084, 0.614, 0.211, 0.268, 0x8f4628],
        [1.124, 0.697, 0.123, 0.19, 0x5c3026],
        [1.142, 0.74, 0.019, 0.036, 0x5c3026],
      ],
      20
    );
    // Breeching sits under the tail. The brass terrets anchor the two
    // adjustable hip straps to the wooden pack tree.
    for (const d of sides) {
      const hip = [
        [0.243, 1.233, -0.245],
        [0.292, 1.174, -0.438],
        [0.288, 1.044, -0.557],
      ];
      const band = [
        [0.263, 1.109, 0.33],
        [0.298, 1.069, 0.08],
        [0.282, 1.014, -0.286],
        [0.299, 1.008, -0.49],
        [0.261, 1.002, -0.634],
        [0.151, 1.012, -0.728],
        [0, 1.017, -0.763],
      ];
      for (const path of [hip, band]) {
        const welt = (dy, r) => path.map(([x, y, z]) => [x * d, y + dy, z, r]);
        f.sweep(dark, welt(0, 0.025), 7);
        f.sweep(tan, welt(0.019, 0.008), 5);
      }
      f.hoop(bronze, d * 0.311, 1.022, -0.521, 0.042, 0.008, 0, pi / 2, 0, 12);
      f.rock(gold, d * 0.299, 1.14, -0.476, 0.02, 0.036, 0.036);
    }
    frame.add(f.bake());
    const tail = joint(frame, "尾根", 0, 1.166, -0.703),
      brush = joint(tail, "尾穗", 0, -0.343, -0.16);
    const top = new Form(),
      end = new Form();
    top.sweep(
      mane,
      [
        [0, 0.041, 0.031, 0.059],
        [0, 0, -0.031, 0.069],
        [0, -0.096, -0.106, 0.055],
        [0, -0.241, -0.144, 0.035],
        [0, -0.377, -0.158, 0.039],
      ],
      11
    );
    for (let i = 0; i < 10; i++) {
      const a = i * 2.39996,
        x = sin(a) * 0.049,
        z = cos(a) * 0.042;
      end.sweep(
        i % 4 === 0 ? hair : mane,
        [
          [x * 0.46, 0.061, z * 0.48, 0.013],
          [x * 0.74, -0.024, z * 0.85, 0.024],
          [x, -0.242, z + 0.028, 0.026],
          [x * 1.3, -0.392, z + 0.017, 0.014],
          [x * 1.45, -0.486 + 0.052 * sin(a * 3.1), z - 0.015, 0.001],
        ],
        6
      );
    }
    brush.add(end.bake());
    tail.add(top.bake());
    return { tail, brush };
  }
  function ear(head, d) {
    const root = joint(head, "长耳", d * 0.071, 0.111, -0.036);
    const f = new Form();
    // Concave pinna, lighter rim, dark tips. All the colours join the
    // same section vertices so the inner skin cannot float above the ear.
    const levels = [
      [0, 0.032, 0.025, 0.007],
      [0.068, 0.04, 0.033, 0.016],
      [0.155, 0.056, 0.044, 0.018],
      [0.219, 0.051, 0.039, 0.016],
      [0.268, 0.032, 0.025, 0.01],
      [0.305, 0.003, 0.003, 0.001],
    ];
    const sections = levels.map(([y, w, h, q]) => [
      [-w * 0.96, y, 0],
      [-w * 0.64, y, h * 0.72],
      [0, y, h - q * 1.95],
      [w * 0.64, y, h * 0.72],
      [w * 0.96, y, 0],
      [w * 0.79, y, -h * 0.69],
      [0, y, -h],
      [-w * 0.79, y, -h * 0.69],
    ]);
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i];
      for (let k = 0; k < 8; k++) {
        const next = (k + 1) % 8;
        const coat = k >= 4 ? 0x744332 : k === 0 || k === 3 ? 0xdb9c5c : 0xa75c4c;
        f.face(pelt(i === 5 ? 0x342226 : coat), [a[k], a[next], b[next], b[k]]);
      }
    }
    root.add(f.bake());
    return root;
  }
  function visage(frame, tint) {
    const neck = joint(frame, "颈", 0, 1.216, 0.43),
      head = joint(neck, "额", 0, 0.43, 0.435);
    const n = new Form(),
      f = new Form(),
      iris = new Form();
    const eyes = joint(head, "眼睑", 0, -0.023, 0);
    coat(
      n,
      [
        [-0.125, 0.023, 0.201, 0.249, 0x713526],
        [0.015, 0.106, 0.211, 0.288, 0x884528],
        [0.129, 0.169, 0.182, 0.262, 0xa16034],
        [0.232, 0.236, 0.151, 0.231, 0xba753d],
        [0.33, 0.296, 0.131, 0.199, 0x965231],
        [0.398, 0.366, 0.119, 0.165, 0x86492d],
        [0.426, 0.423, 0.096, 0.115, 0x6b3826],
      ],
      16,
      -0.713
    );
    // A short, dark hogged mane along the top line of the neck.
    const crest = [
      [-0.086, 0.205],
      [-0.059, 0.258],
      [0.006, 0.321],
      [0.084, 0.402],
      [0.168, 0.474],
      [0.253, 0.514],
      [0.339, 0.512],
    ];
    n.sweep(
      mane,
      crest.map(([z, y]) => [0, y, z, 0.048]),
      9
    );
    for (let i = 0; i < crest.length - 1; i++) {
      const [z, y] = crest[i],
        [w, h] = crest[i + 1];
      for (const d of sides)
        for (let k = 0; k < 2; k++) {
          const u = 0.36 + 0.56 * k,
            base = mix(y, h, u),
            a = mix(z, w, u);
          const tip = 0.06 + 0.011 * cos(i * 5 + d * 2 + k);
          n.sweep(
            (i + k + d) % 3 ? mane : hair,
            [
              [d * 0.022, base - 0.036, a + 0.014, 0.032],
              [d * 0.025, base + 0.021, a - 0.038, 0.025],
              [d * 0.026, base + tip, a - 0.073 + 0.014 * k, 0.003],
            ],
            5
          );
        }
    }
    neck.add(n.bake());
    coat(
      f,
      [
        [0.019, -0.139, 0.03, 0.048, 0x49291f],
        [0.011, -0.094, 0.107, 0.123, 0x673725],
        [-0.008, -0.016, 0.142, 0.168, 0x96512e],
        [-0.046, 0.062, 0.153, 0.181, 0xae6538],
        [-0.087, 0.139, 0.132, 0.16, 0xac6336],
        [-0.143, 0.208, 0.112, 0.13, 0x9e5830],
        [-0.181, 0.263, 0.098, 0.114, 0xb47845],
        [-0.215, 0.305, 0.097, 0.099, 0xd99f69],
        [-0.247, 0.345, 0.104, 0.098, 0xe3be89],
        [-0.275, 0.386, 0.11, 0.096, 0xf2d6a7],
        [-0.305, 0.422, 0.096, 0.081, 0xdac5a1],
        [-0.316, 0.448, 0.058, 0.05, 0x9b8170],
        [-0.318, 0.46, 0.0001, 0.0001, 0x725850],
      ],
      16,
      0.573
    );
    // A piebald blaze from the forelock to the nose, interrupted by the
    // browband and noseband. Bands follow the changing skull section.
    const blaze = [
      [0.137, 0.077, 0.021],
      [0.109, 0.163, 0.039],
      [0.05, 0.229, 0.029],
      [-0.031, 0.281, 0.009],
      [-0.082, 0.328, 0.014],
      [-0.129, 0.362, 0.029],
      [-0.162, 0.401, 0.039],
    ];
    const pt = (i, d) => {
      const [y, z, w] = blaze[i];
      return [w * d, y - 0.18 * abs(d) * w, z - 0.121 * abs(d) * w];
    };
    for (let i = 1; i < blaze.length; i++)
      for (const d of sides) f.face(pelt(0xf2d7a9), [pt(i - 1, 0), pt(i, 0), pt(i, d), pt(i - 1, d)]);
    // Preserve a rounded silhouette even when the software preset
    // reduces the neighbouring brass rings to four segments.
    const lens = new T.OctahedronGeometry(0.5, 1);
    for (const d of sides) {
      // Orbital rim, amber iris, shaded pupil and a single catchlight.
      f.mesh(lens, pelt(0xd3935a), d * 0.137, -0.022, 0.118, 0.061, 0.085, 0.098, 0, d * 0.386);
      iris.mesh(lens, black, d * 0.151, 0.001, 0.124, 0.047, 0.053, 0.073, 0, d * 0.389);
      iris.mesh(lens, horn(0xa4582f), d * 0.163, -0.003, 0.134, 0.028, 0.038, 0.049, 0, d * 0.39);
      iris.mesh(lens, black, d * 0.171, -0.002, 0.141, 0.019, 0.023, 0.039, 0, d * 0.39);
      iris.rock(lit(0xfff0cd), d * 0.178, 0.01, 0.151, 0.009, 0.011, 0.01);
      f.sweep(
        pelt(0x753624),
        [
          [d * 0.155, -0.018, 0.066, 0.005],
          [d * 0.164, 0.004, 0.091, 0.01],
          [d * 0.164, 0.011, 0.119, 0.011],
          [d * 0.152, 0.005, 0.143, 0.008],
          [d * 0.141, -0.008, 0.168, 0.003],
        ],
        6
      );
      f.mesh(lens, horn(0x513632), d * 0.078, -0.245, 0.41, 0.049, 0.068, 0.078, -0.31, d * 0.544);
      f.mesh(lens, black, d * 0.085, -0.244, 0.426, 0.041, 0.052, 0.054, -0.33, d * 0.56);
      f.sweep(
        hide(0x583632),
        [
          [d * 0.094, -0.318, 0.352, 0.004],
          [d * 0.085, -0.345, 0.393, 0.006],
          [d * 0.055, -0.357, 0.425, 0.006],
          [0, -0.359, 0.438, 0.004],
        ],
        6
      );
      const cheek = [
        [0.113, 0.096, -0.062],
        [0.149, 0.018, -0.015],
        [0.163, -0.071, 0.041],
        [0.148, -0.131, 0.133],
        [0.122, -0.182, 0.228],
        [0.111, -0.225, 0.304],
      ];
      f.sweep(
        ox,
        cheek.map(([x, y, z]) => [x * d, y, z, 0.018]),
        8
      );
      f.sweep(
        tan,
        cheek.map(([x, y, z]) => [(x + 0.013) * d, y + 0.004, z, 0.006]),
        6
      );
      f.hoop(gold, d * 0.124, -0.237, 0.306, 0.038, 0.008, 0, pi / 2, 0, 14);
      f.rock(gold, d * 0.184, -0.071, 0.04, 0.017, 0.047, 0.044);
      f.rock(bronze, d * 0.157, -0.137, 0.149, 0.025, 0.033, 0.029);
      f.sweep(
        tint,
        [
          [d * 0.136, 0.066, -0.023, 0.018],
          [d * 0.127, 0.074, 0.056, 0.018],
          [d * 0.088, 0.084, 0.133, 0.02],
          [0, 0.079, 0.191, 0.021],
        ],
        8
      );
      f.sweep(
        cord,
        [
          [d * 0.139, 0.083, -0.023, 0.006],
          [d * 0.128, 0.091, 0.056, 0.006],
          [d * 0.088, 0.101, 0.133, 0.006],
          [0, 0.096, 0.191, 0.006],
        ],
        5
      );
      f.sweep(
        ox,
        [
          [0, -0.121, 0.365, 0.019],
          [d * 0.077, -0.143, 0.348, 0.019],
          [d * 0.106, -0.203, 0.312, 0.019],
          [d * 0.103, -0.263, 0.273, 0.019],
          [0, -0.31, 0.25, 0.019],
        ],
        8
      );
      f.rock(bronze, d * 0.084, -0.148, 0.359, 0.023, 0.028, 0.027);
    }
    for (let i = -2; i <= 2; i++)
      f.sweep(
        i % 2 ? mane : hair,
        [
          [i * 0.018, 0.133, -0.05, 0.024],
          [i * 0.023, 0.164, 0.045, 0.027],
          [i * 0.028 - 0.012, 0.116 + 0.017 * sin(i), 0.127, 0.002],
        ],
        6
      );
    f.box(gold, 0, 0.081, 0.211, 0.042, 0.042, 0.012, 0.702, 0, pi / 4);
    f.box(bronze, 0, -0.127, 0.378, 0.054, 0.047, 0.014, 0.583);
    eyes.add(iris.bake());
    head.add(f.bake());
    return { neck, eyes, head, ears: sides.map((d) => ear(head, d)) };
  }

  function goods(parent, zone) {
    const cargo = joint(parent, "归货", 0, -0.075, 0),
      f = new Form();
    // Kept inside a 22 x 43 cm opening. The actual load slides up from
    // the creel and down into it at the two ends of the route.
    if (zone === 0 || zone === 3) {
      const wood = zone === 0;
      for (let i = 0; i < 3; i++) {
        const x = i === 2 ? 0 : (i - 0.5) * 0.115,
          y = i === 2 ? 0.142 : 0.044;
        const h = wood ? 0.384 - 0.027 * i : 0.386;
        f.rod(wood ? ox : i === 1 ? indigo : flax, x, y, 0, 0.116, h, 0.116, pi / 2);
        for (const d of sides) {
          f.rod(wood ? cord : pelt(0xf7e7c9), x, y, d * h * 0.501, 0.103, 0.005, 0.103, pi / 2);
          f.rod(
            wood ? tan : dark,
            x,
            y,
            d * (h * 0.5 + 0.004),
            wood ? 0.061 : 0.034,
            0.005,
            wood ? 0.061 : 0.034,
            pi / 2
          );
          if (!wood) f.rod(pelt(0x508498), x, y, d * 0.162, 0.12, 0.021, 0.12, pi / 2);
        }
      }
      for (const z of [-0.102, 0.102])
        f.sweep(
          cord,
          [
            [-0.096, -0.02, z, 0.009],
            [-0.118, 0.062, z, 0.009],
            [-0.049, 0.186, z, 0.009],
            [0, 0.212, z, 0.009],
            [0.048, 0.184, z, 0.009],
            [0.119, 0.052, z, 0.009],
            [0.09, -0.02, z, 0.009],
          ],
          7
        );
    }
    if (zone === 1) {
      f.box(black, 0, 0.011, 0, 0.167, 0.049, 0.375);
      for (let i = 0; i < 19; i++) {
        const t = i * 2.39996,
          x = 0.063 * sin(t),
          z = 0.143 * cos(t);
        f.rock(
          i % 4 ? iron : alloy(0x99bcc3),
          x,
          0.035 + 0.066 * abs(sin(3.69 * i)),
          z,
          0.102,
          0.152,
          0.102,
          t,
          0.43,
          t * 0.52
        );
      }
      for (const z of [-0.11, 0.11])
        f.sweep(
          dark,
          [
            [-0.09, -0.021, z, 0.011],
            [-0.095, 0.138, z, 0.011],
            [0.012, 0.171, z, 0.011],
            [0.104, 0.12, z, 0.011],
            [0.096, -0.021, z, 0.011],
          ],
          6
        );
    }
    if (zone === 2) {
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 0.126,
          h = i === 1 ? 0.268 : 0.163;
        f.turn(
          horn(0x43697c),
          0,
          0,
          z,
          [
            [-0.04, 0.093],
            [0.006, 0.11],
            [h - 0.054, 0.086],
            [h, 0.018],
            [h, 0],
          ],
          0.54,
          7
        );
        f.turn(
          alloy(0x73aeb9),
          0,
          0,
          z,
          [
            [0.028, 0.111],
            [0.053, 0.108],
          ],
          0.54,
          7
        );
        const glow = lit(0x93fafa);
        for (const d of sides)
          f.sweep(
            glow,
            [
              [0.107, 0.062, z, 0.006],
              [0.097, h * 0.63, z + d * 0.022, 0.009],
              [0.083, h - 0.042, z, 0.006],
            ],
            5
          );
        f.rock(glow, 0, h - 0.004, z, 0.044, 0.026, 0.029);
      }
    }
    if (zone === 4) {
      f.box(hide(0x582c20), 0, 0.054, 0, 0.202, 0.157, 0.379);
      f.rod(ox, 0, 0.114, 0, 0.201, 0.381, 0.201, pi / 2);
      for (const z of [-0.159, 0.159]) {
        f.rod(gold, 0, 0.114, z, 0.214, 0.032, 0.214, pi / 2);
        for (const d of sides) f.box(bronze, d * 0.102, 0.065, z, 0.012, 0.127, 0.033);
      }
      f.box(bronze, 0, 0.109, 0, 0.213, 0.024, 0.388);
      f.box(gold, 0.109, 0.111, 0, 0.016, 0.086, 0.057);
      f.rock(dark, 0.118, 0.116, 0, 0.011, 0.029, 0.023);
      f.hoop(gold, 0, 0.224, 0, 0.036, 0.006, 0, pi / 2, 0, 10);
    }
    if (zone === 5) {
      for (let i = 0; i < 2; i++) {
        const z = (i - 0.5) * 0.188;
        f.turn(
          i ? flax : pelt(0xaf7134),
          0,
          0,
          z,
          [
            [-0.04, 0.085],
            [0.064, 0.108],
            [0.114, 0.09],
            [0.15, 0.038],
            [0.181, 0.024],
            [0.21, 0.067],
            [0.214, 0],
          ],
          0.912,
          11
        );
        f.rod(dark, 0, 0.17, z, 0.066, 0.021, 0.063);
        for (let j = -2; j <= 2; j++) {
          const x = 0.036 * j,
            y = 0.314 - 0.031 * abs(j);
          f.beam(cord, [0, 0.179, z], [x, y, z + x], 0.008);
          f.rock(gold, x, y, z + x, 0.041, 0.116, 0.036, 0.47 * j, 0, -0.24 * j);
        }
      }
    }
    cargo.add(f.bake());
    return cargo;
  }
  function pannier(yoke, d, tint, p) {
    const basket = joint(yoke, "藤筐", d * 0.421, 1.324, -0.057);
    // The left and right creels are mirrored about the pack tree, never
    // by a negative draw scale (the rigid finish needs a proper normal).
    const f = new Form();
    const point = (i, y, r) => {
      const a = (tau * i) / 12,
        x = cos(a),
        z = sin(a);
      return [r * 0.133 * Math.sign(x) * sqrt(abs(x)), y, r * 0.228 * Math.sign(z) * sqrt(abs(z))];
    };
    const wicker = [hide(0x7c4626), hide(0xab6c36), hide(0xc89653)];
    for (let k = 0; k < 10; k++) {
      const y = -0.473 + k * 0.0392,
        r = 0.773 + 0.024 * k;
      for (let i = 0; i < 12; i++)
        f.face(
          wicker[(i + k) % 3],
          [
            point(i, y, r),
            point(i, y + 0.0392, r + 0.024),
            point(i + 1, y + 0.0392, r + 0.024),
            point(i + 1, y, r),
          ],
          undefined,
          [0.64, 1, 0.98, 0.65]
        );
    }
    for (const [y, r] of [
      [-0.463, 0.8],
      [-0.095, 1.036],
    ]) {
      const ring = Array.from({ length: 13 }, (_, i) => [...point(i, y, r), 0.017]);
      f.sweep(dark, ring, 6);
      f.sweep(
        tan,
        ring.map(([x, h, z]) => [x, h + 0.014, z, 0.008]),
        5
      );
    }
    f.box(dark, 0, -0.103, 0, 0.2, 0.012, 0.406);
    for (const z of [-0.14, 0.14]) {
      f.beam(ox, [-0.188, 0.046, z], [-0.082, -0.103, z], 0.041, 0.039);
      f.beam(dark, [0.135, -0.088, z], [0.106, -0.463, z], 0.028, 0.05);
      f.box(bronze, 0.14, -0.219, z, 0.021, 0.076, 0.068);
      f.box(ox, 0.152, -0.219, z, 0.007, 0.051, 0.047);
      f.box(gold, 0.16, -0.215, z, 0.011, 0.045, 0.008);
      f.rock(gold, 0.142, -0.345, z, 0.026, 0.03, 0.03);
    }
    // The dyed panel and its two stitched hems sit on the outside of the
    // wickerwork. A hanging lozenge is visible from across the road.
    const panel = (k, y, z) => [0.153 + 0.078 * (y + 0.081) + k, y, z];
    const stripe = (r, paint, y0, y1, z0, z1) =>
      f.face(paint, [panel(r, y0, z0), panel(r, y1, z0), panel(r, y1, z1), panel(r, y0, z1)]);
    stripe(0, tint, -0.38, -0.086, -0.108, 0.108);
    f.face(tint, [panel(0, -0.38, -0.108), panel(0, -0.38, 0.108), panel(0, -0.448, 0)]);
    for (const z of [-0.096, 0.096]) stripe(0.002, flax, -0.38, -0.086, z - 0.006, z + 0.006);
    for (const dir of sides) f.beam(flax, panel(0.002, -0.38, dir * 0.099), panel(0.002, -0.438, 0), 0.011);
    for (const [size, k, paint] of [
      [0.078, 0.002, flax],
      [0.045, 0.004, indigo],
    ])
      f.face(paint, [
        panel(k, -0.25 + size * 1.495, 0),
        panel(k, -0.25, size),
        panel(k, -0.25 - size * 1.495, 0),
        panel(k, -0.25, -size),
      ]);
    f.rock(gold, ...panel(0.009, -0.25, 0), 0.023, 0.055, 0.044);
    if (p.tier > 0) for (const z of [-0.141, 0.141]) f.box(gold, 0.117, -0.448, z, 0.043, 0.041, 0.059);
    basket.add(f.bake());
    return { basket, cargo: goods(basket, p.zone), d };
  }
  function pattern(s, rig) {
    const staff = s.flagstaff,
      dots = staff?.level && !staff.hidden && s.stitch?.on && s.stitch.dots;
    if (!dots || dots === FrostStitch.blank) return "";
    if (rig?.dots === dots) return dots;
    return typeof dots === "string" && dots.length === FrostStitch.blank.length && !/[^0-7]/.test(dots)
      ? dots
      : "";
  }
  // The four central leaves form a 284 x 238 mm field. Lay one sample
  // of the town loom across them so a thread never restarts at a hinge.
  function weave(map, dots, tint) {
    const c = map.image.getContext("2d");
    c.fillStyle = "#" + tint.tint.toString(16).padStart(6, "0");
    c.fillRect(0, 0, 284, 238);
    c.save();
    c.translate(142, 119);
    for (const [r, color] of [[109, "#502925"], [107, "#ffd990"], [104, "#142332"]]) {
      c.fillStyle = color;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
    for (const d of sides) {
      c.save();
      c.translate(125 * d, 0);
      c.scale(0.55, 1);
      c.rotate(pi / 4);
      c.fillStyle = "#f7d896";
      c.fillRect(-13, -13, 26, 26);
      c.fillStyle = "#392421";
      c.fillRect(-6, -6, 12, 12);
      c.restore();
    }
    c.translate(-100, -100);
    FrostFlagstaffArt.stitches(c, dots, 8);
    c.restore();
    map.needsUpdate = true;
  }
  function pennon(yoke, tint, tier, silk) {
    const mount = joint(yoke, "路帜", -0.178, 1.38, -0.312),
      post = new Form();
    post.rod(ox, 0, 0.281, 0, 0.034, 0.698, 0.034);
    post.rod(gold, 0, 0.604, 0, 0.053, 0.04, 0.053);
    post.rock(tier === 2 ? lit(0xffd886) : bronze, 0, 0.665, 0, 0.066, 0.112, 0.066);
    for (const y of [0.288, 0.541]) post.rod(cord, 0, y, 0, 0.044, 0.041, 0.044);
    mount.add(post.bake());
    // Seven seams hinge along their sewn edge. The last two are split,
    // leaving a visible swallowtail against the sky and under the camera.
    let hinge = mount;
    const cloth = [],
      width = 0.071;
    for (let i = 0; i < 7; i++) {
      hinge = joint(hinge, "帜片", 0, 0, i ? -width : 0);
      const f = new Form();
      const at = (q, y, r = 0) => [r, 0.42 - 0.014 * (i + q) + y, -width * q];
      const strip = (paint, a, b, c, e, sewn = false) => {
        if (!silk) return f.face(paint, [at(0, a), at(1, b), at(1, c), at(0, e)]);
        // Keep one grain scale and winding through the fork and the
        // hoist. Opposed normals leave a dark half on the fast material.
        if (a > e) [a, b, c, e] = [e, c, b, a];
        // Wool stores UV in rest.xy. The grain repeats every unit, so
        // negative U marks only the four leaves carrying the embroidery.
        const u = sewn ? (i - 1) / 4 - 2 : ((i + 3) % 4) / 4;
        const uv = (q, y) => [u + q / 4, 0.5 + y / 0.238];
        f.face(paint, [at(0, a), at(1, b), at(1, c), at(0, e)], [uv(0, a), uv(1, b), uv(1, c), uv(0, e)]);
      };
      const field = i > 0 && i < 5;
      if (silk && field) strip(pelt(0xffffff), -0.119, -0.119, 0.119, 0.119, true);
      for (const d of sides) {
        strip(flax, 0.132 * d, 0.132 * d, 0.119 * d, 0.119 * d);
        if (!silk || !field)
          strip(tint, 0.119 * d, 0.119 * d, d * max(0, i - 4) * 0.033, d * max(0, i - 5) * 0.033);
        if (!silk && field) {
          const wt = (j) => 0.104 * max(0, 1 - abs(j - 3) / 2);
          const a = wt(i),
            b = wt(i + 1);
          for (const side of sides) {
            const p = [at(0, 0, side * 0.002), at(1, 0, side * 0.002)];
            if (b) p.push(at(1, d * b, side * 0.002));
            if (a) p.push(at(0, d * a, side * 0.002));
            f.face(flax, p);
          }
        }
        if (tier > 0) f.beam(gold, at(0, d * 0.132), at(1, d * 0.132), 0.006);
      }
      hinge.add(f.bake());
      cloth.push(hinge);
    }
    return cloth;
  }
  function saddle(frame, tint, p, silk) {
    const yoke = joint(frame, "驮鞍"),
      f = new Form();
    // Saddle blanket draped round the ribs, with an indigo welt and
    // piping left exposed behind the creels.
    const arc = (i, z, r = 1) => [
      0.321 * r * sin((i * pi) / 24),
      1.036 + 0.365 * r * cos((i * pi) / 24),
      z,
    ];
    for (let i = -14; i < 14; i++) {
      for (const [a, b, paint] of [
        [-0.436, -0.401, indigo],
        [-0.401, -0.376, flax],
        [-0.376, 0.277, tint],
        [0.277, 0.301, flax],
        [0.301, 0.332, indigo],
      ]) {
        const pt = (j, z) => arc(j, z, 1 + 0.012 * sin((j * pi) / 2));
        f.face(paint, [pt(i, a), pt(i, b), pt(i + 1, b), pt(i + 1, a)]);
      }
      // Broad belly girth; its lower half is visible between the legs.
      const girth = (j) => [0.321 * sin((pi * j) / 14), 1.032 + 0.36 * cos((pi * j) / 14)];
      f.face(dark, [
        [...girth(i), 0.191],
        [...girth(i), 0.271],
        [...girth(i + 1), 0.271],
        [...girth(i + 1), 0.191],
      ]);
    }
    for (const d of sides) {
      f.beam(ox, [d * 0.206, 1.337, -0.306], [d * 0.206, 1.337, 0.243], 0.081);
      for (const z of [-0.252, 0.168]) {
        f.beam(tan, [d * 0.295, 1.281, z], [-d * 0.093, 1.501, z], 0.07, 0.052);
        f.rock(bronze, -d * 0.094, 1.509, z, 0.074, 0.073, 0.073);
        f.hoop(bronze, d * 0.256, 1.32, z, 0.034, 0.008, 0, 0, 0, 12);
      }
      f.sweep(
        dark,
        [
          [d * 0.265, 1.32, 0.176, 0.019],
          [d * 0.312, 1.213, 0.392, 0.021],
          [d * 0.316, 1.166, 0.522, 0.022],
          [d * 0.277, 1.13, 0.654, 0.025],
          [d * 0.196, 1.105, 0.731, 0.026],
          [d * 0.107, 1.096, 0.772, 0.026],
          [0, 1.094, 0.786, 0.029],
        ],
        7
      );
      f.sweep(
        tan,
        [
          [d * 0.277, 1.326, 0.184, 0.011],
          [d * 0.329, 1.209, 0.394, 0.01],
          [d * 0.334, 1.164, 0.522, 0.01],
          [d * 0.294, 1.126, 0.664, 0.009],
          [d * 0.208, 1.102, 0.749, 0.009],
          [d * 0.114, 1.09, 0.793, 0.009],
          [0, 1.088, 0.81, 0.009],
        ],
        6
      );
      f.hoop(gold, d * 0.332, 1.212, 0.386, 0.036, 0.007, 0, pi / 2, 0, 12);
    }
    f.rock(bronze, 0, 1.093, 0.81, 0.088, 0.116, 0.046);
    f.rock(gold, 0, 1.093, 0.829, 0.049, 0.081, 0.022);
    const bell = joint(yoke, "驮铃", 0, 1.053, 0.816);
    if (p.tier > 0) {
      const bronzeBell = new Form();
      bronzeBell.hoop(gold, 0, -0.011, 0, 0.021, 0.006, 0, 0, 0, 10);
      bronzeBell.turn(
        bronze,
        0,
        0,
        0,
        [
          [-0.107, 0.052],
          [-0.088, 0.041],
          [-0.044, 0.029],
          [-0.028, 0.016],
          [-0.025, 0],
        ],
        1,
        10
      );
      bronzeBell.hoop(gold, 0, -0.106, 0, 0.051, 0.005, pi / 2, 0, 0, 11);
      bronzeBell.rock(dark, 0, -0.112, 0, 0.03, 0.046, 0.03);
      bell.add(bronzeBell.bake());
    }
    // Rolled spare blanket and two leather cinches lying across the top.
    f.rod(tint, 0, 1.47, -0.06, 0.196, 0.503, 0.196, 0, 0, pi / 2);
    for (const d of sides) {
      f.rod(indigo, d * 0.253, 1.47, -0.06, 0.169, 0.007, 0.169, 0, 0, pi / 2);
      f.hoop(flax, d * 0.258, 1.47, -0.06, 0.057, 0.008, 0, pi / 2, 0, 13);
      f.rod(ox, d * 0.168, 1.47, -0.06, 0.203, 0.047, 0.203, 0, 0, pi / 2);
      f.box(gold, d * 0.168, 1.573, -0.06, 0.059, 0.019, 0.046);
    }
    if (p.tier === 2) {
      f.beam(dark, [0.168, 1.364, -0.238], [0.22, 1.509, -0.29], 0.036);
      f.rod(lit(0xffc46d), 0.22, 1.579, -0.29, 0.105, 0.158, 0.105);
      for (const y of [1.504, 1.652]) f.rod(bronze, 0.22, y, -0.29, 0.134, 0.029, 0.134);
      for (const d of sides) f.rod(dark, 0.22 + d * 0.055, 1.578, -0.29, 0.016, 0.142, 0.016);
      f.tip(gold, 0.22, 1.687, -0.29, 0.136, 0.061, 0.136);
      f.hoop(gold, 0.22, 1.728, -0.29, 0.029, 0.006, 0, 0, 0, 10);
    }
    yoke.add(f.bake());
    return {
      yoke,
      bell,
      packs: sides.map((d) => pannier(yoke, d, tint, p)),
      cloth: pennon(yoke, tint, p.tier, silk),
    };
  }

  // The curved elbow and hock are opposed. Three sections keep the cannon
  // long and almost straight in stance, then fold neatly under the chest.
  const down = v(0, -1, 0);
  function limb(root, d, front) {
    const a = front ? 0.318 : 0.374,
      b = front ? 0.368 : 0.424,
      c = front ? 0.345 : 0.349;
    const upper = joint(root, front ? "肩" : "髋"),
      middle = joint(root, front ? "前臂" : "胫"),
      lower = joint(root, "管骨"),
      foot = joint(root, "蹄");
    const f = new Form(),
      m = new Form(),
      l = new Form(),
      shoe = new Form();
    const bay = front ? 0x99522e : 0xa86235;
    coat(
      f,
      [
        [0.186, 0, 0.024, 0.043, 0x7d4128],
        [0.112, 0, 0.111, 0.142, bay],
        [0.012, 0, 0.133, front ? 0.159 : 0.196, bay],
        [-0.146, 0, 0.115, 0.143, 0x9c5731],
        [-a + 0.018, 0, 0.082, 0.103, 0x864228],
        [-a - 0.039, 0, 0.021, 0.033, 0x6a3924],
      ],
      12,
      pi / 2
    );
    coat(
      m,
      [
        [0.075, 0, 0.046, 0.049, 0x844127],
        [0.02, 0, 0.082, 0.094, 0x85492a],
        [-0.081, 0, 0.078, 0.09, 0x8b4e32],
        [-b * 0.68, 0, 0.045, 0.052, 0x603528],
        [-b, 0, 0.055, 0.066, 0x4c2e25],
        [-b - 0.034, 0, 0.02, 0.031, 0x422624],
      ],
      10,
      pi / 2
    );
    const firstPair = front ? d < 0 : d > 0;
    const sock = firstPair ? 0xddbd94 : 0x402926;
    coat(
      l,
      [
        [0.041, 0, 0.037, 0.048, 0x5b3428],
        [-0.018, 0, 0.05, 0.058, 0x503126],
        [-0.125, 0, 0.034, 0.042, 0x362323],
        [-0.214, 0, 0.032, 0.039, sock],
        [-c + 0.014, 0, 0.047, 0.055, sock],
        [-c - 0.038, 0, 0.021, 0.028, sock],
      ],
      10,
      pi / 2
    );
    coat(
      shoe,
      [
        [0.169, -0.046, 0.036, 0.041, sock],
        [0.119, -0.04, 0.052, 0.057, sock],
        [0.077, -0.008, 0.043, 0.054, sock],
        [0.05, 0, 0.046, 0.055, 0x523a2f],
      ],
      10,
      pi / 2
    );
    shoe.turn(
      black,
      0,
      0,
      0,
      [
        [0, 0],
        [0, 0.059],
        [0.018, 0.061],
        [0.073, 0.05],
        [0.088, 0.042],
        [0.088, 0],
      ],
      1.27,
      11
    );
    shoe.turn(
      horn(0x796052),
      0,
      0,
      0,
      [
        [0.012, 0.062],
        [0.022, 0.062],
      ],
      1.27,
      11
    );
    upper.add(f.bake());
    middle.add(m.bake());
    lower.add(l.bake());
    foot.add(shoe.bake());
    return {
      upper,
      middle,
      lower,
      foot,
      a,
      b,
      c,
      front,
      d,
      firstPair,
      base: v(d * (front ? 0.152 : 0.163), 0, front ? 0.509 : -0.464),
      home: v(),
      start: v(),
      anchor: v(),
      elbow: v(),
      knee: v(),
      ankle: v(),
      axis: v(),
      bend: v(),
    };
  }
  function hinge(leg, from, to, a, b, sign, out) {
    const axis = leg.axis.subVectors(to, from);
    const distance = axis.length();
    axis.multiplyScalar(1 / distance);
    const stride = clamp((a * a - b * b + distance * distance) / (2 * distance), -a, a);
    const across = sqrt(max(0, a * a - stride * stride));
    leg.bend.set(0, axis.z, -axis.y).normalize();
    out
      .copy(from)
      .addScaledVector(axis, stride)
      .addScaledVector(leg.bend, sign * across);
  }
  function place(part, from, to, axis) {
    part.position.copy(from);
    part.quaternion.setFromUnitVectors(down, axis.subVectors(to, from).normalize());
  }
  function resolve(leg, body) {
    const { foot, base, front, d, anchor, elbow, knee, ankle, axis, a, b, c } = leg;
    const slide = clamp(foot.position.z - base.z, -0.49, 0.49);
    anchor
      .set(d * (front ? 0.142 : 0.166), 0.054, (front ? 0.492 : -0.492) + slide * (front ? 0.258 : 0.182))
      .applyQuaternion(body.quaternion)
      .add(body.position);
    ankle.set(0, 0.134, -0.043).applyQuaternion(foot.quaternion).add(foot.position);
    // The scapula glides a little on the ribcage at full reach. Never
    // lengthen the lower leg or drag a planted sole up to the haunch.
    const span = anchor.distanceTo(ankle),
      length = min(span, a + b + c - 0.003);
    if (span > length) anchor.lerp(ankle, 1 - length / span);
    const angle = (front ? 0.43 : 0.574) + leg.lift * (front ? 0.565 : 0.38);
    const reach = clamp(
      sqrt(length * length + a * a - 2 * length * a * cos(angle)),
      abs(b - c) + 0.002,
      b + c - 0.002
    );
    const sign = front ? -1 : 1;
    hinge(leg, anchor, ankle, a, reach, sign, elbow);
    hinge(leg, elbow, ankle, b, c, -sign, knee);
    place(leg.upper, anchor, elbow, axis);
    place(leg.middle, elbow, knee, axis);
    place(leg.lower, knee, ankle, axis);
  }
  function land(leg, state, angle = 0) {
    const { foot, home } = leg,
      { x, z } = foot.position;
    home.set(state.x + state.cos * x + state.sin * z, 0, state.z - state.sin * x + state.cos * z);
    leg.heading = state.angle + angle;
    leg.planted = true;
    foot.position.y = 0;
    leg.lift = 0;
    foot.rotation.set(0, angle, 0, "YXZ");
  }
  function raise(leg, since) {
    leg.start.copy(leg.foot.position);
    leg.yaw = leg.foot.rotation.y;
    leg.pitch = leg.foot.rotation.x;
    leg.since = since;
    leg.planted = false;
  }
  function settle(leg, s) {
    const { foot, firstPair, base } = leg;
    if (s.snap) {
      foot.position.copy(base);
      land(leg, s);
      return;
    }
    if (leg.planted && foot.position.distanceToSquared(base) < 0.00001 && abs(foot.rotation.y) < 0.005)
      return;
    const delay = leg.planted && !firstPair ? 0.155 : 0;
    if (s.rest < delay) return;
    if (!leg.settling) {
      raise(leg, s.rest);
      leg.settling = true;
    }
    const t = clamp((s.rest - leg.since) / 0.193),
      w = ease(t);
    foot.position.lerpVectors(leg.start, base, w);
    foot.position.y += 0.046 * sin(pi * t);
    foot.rotation.set(leg.pitch * (1 - w), leg.yaw * (1 - w), 0, "YXZ");
    leg.lift = foot.position.y * 4;
    if (t >= 1) land(leg, s);
  }
  function hoof(leg, s) {
    const { foot, front, d, base, home } = leg,
      p = foot.position;
    // Walk in four beats and close into diagonal pairs at the trot.
    // Advance the shift more slowly than the phase so no foot reverses.
    const offset = (d > 0 ? 0.5 : 0) + (front ? 0.25 + 0.232 * s.trot : 0);
    if (s.snap || !s.wasMoving) leg.shift = offset;
    else leg.shift += clamp(offset - leg.shift, -0.293 * s.step, 0.293 * s.step);
    const phase = s.cycle - leg.shift,
      k = phase - floor(phase);
    const turn = clamp(abs(s.turn) * 0.722);
    const duty = mix(0.613 - 0.162 * s.trot, 0.476, turn);
    const hold = (0.5 * duty) / s.rate;
    const planting = s.snap || (!leg.planted && k < leg.last);
    const lead = hold - (planting && k < duty ? k / s.rate : 0);
    const yaw = s.turn * lead;
    const advance = lead * s.speed;
    const x =
      d *
      clamp(d * (cos(yaw) * base.x + sin(yaw) * base.z + 0.5 * advance * yaw) + 0.044 * turn, 0.085, 0.323);
    const z =
      base.z + clamp(advance - sin(yaw) * base.x + (cos(yaw) - 1) * base.z, -0.411, front ? 0.412 : 0.381);
    if (s.snap && k >= duty) {
      p.set(d * clamp(d * (2 * base.x - x), 0.085, 0.323), 0, 2 * base.z - z);
      foot.rotation.set(0, -yaw, 0, "YXZ");
      raise(leg, duty);
    } else if (planting) {
      p.set(x, 0, z);
      land(leg, s, yaw);
    } else if (!s.wasMoving && !leg.planted) raise(leg, k);
    else if (leg.planted) {
      // Exact world contact across an arc, including a stationary pivot.
      const dx = home.x - s.x,
        dz = home.z - s.z;
      p.set(dx * s.cos - dz * s.sin, 0, dx * s.sin + dz * s.cos);
      foot.rotation.set(0, wrap(leg.heading - s.angle), 0, "YXZ");
      // On a switchback let the inside hoof break away early, before it
      // could cross its partner. Clamp only the new swing, never a lock.
      if (k >= duty || d * p.x < 0.085 || d * p.x > 0.32 || abs(p.z - base.z) > 0.394) {
        p.z = clamp(p.z, base.z - 0.4, base.z + 0.41);
        p.x = d * clamp(d * p.x, 0.078, 0.336);
        raise(leg, s.wasMoving ? min(k, duty) : k);
      }
    }
    if (!leg.planted) {
      const t = clamp((k - leg.since) / max(0.001, 1 - leg.since)),
        w = ease(t);
      const arc = sin(t * tau),
        up = sin(t * pi) ** 1.35;
      const h = (front ? 0.114 : 0.097) + s.trot * 0.048;
      leg.lift = up;
      p.x = mix(leg.start.x, x, w) + 0.026 * d * up;
      p.y = leg.start.y * (1 - w) + h * up;
      p.z = mix(leg.start.z, z, w) - 0.024 * arc;
      const pitch = up * ((front ? 0.51 : 0.37) + 0.39 * arc);
      foot.rotation.set(leg.pitch * (1 - w) + pitch, mix(leg.yaw, yaw, w), 0, "YXZ");
    }
    leg.last = k;
    leg.settling = false;
  }
  // One textured draw covers the long belly shadow and all four moving
  // contacts. Keep it independent of the articulated, shadow-casting mesh.
  function shadows(parent, legs) {
    const g = new T.BufferGeometry(),
      idx = [];
    const pos = new T.Float32BufferAttribute(60, 3).setUsage(T.DynamicDrawUsage),
      rgb = new T.Float32BufferAttribute(80, 4).setUsage(T.DynamicDrawUsage),
      uv = new T.Float32BufferAttribute(40, 2);
    for (let i = 0; i < 20; i++) {
      uv.setXY(i, i % 4 < 2 ? 0 : 1, i % 4 === 1 || i % 4 === 2 ? 1 : 0);
      if (i % 4 === 0) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    g.setAttribute("position", pos).setAttribute("color", rgb).setAttribute("uv", uv).setIndex(idx);
    g.boundingSphere = new T.Sphere(v(), 1.8);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        map: Art.contact,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      })
    );
    m.userData.floorContact = m.userData.ownShutter = true;
    parent.add(m);
    function pad(k, x, z, w, h, a) {
      pos.setXYZ(k, x - w, 0.022, z - h);
      pos.setXYZ(k + 1, x - w, 0.022, z + h);
      pos.setXYZ(k + 2, x + w, 0.022, z + h);
      pos.setXYZ(k + 3, x + w, 0.022, z - h);
      for (let j = 0; j < 4; j++) rgb.setXYZW(k + j, 1, 1, 1, a);
    }
    pad(0, 0, 0.023, 0.77, 1.397, 0.478);
    return () => {
      for (let i = 0; i < 4; i++) {
        const p = legs[i].foot.position;
        pad(4 * i + 4, p.x, p.z, 0.158, 0.192, max(0.11, 0.716 - 3.63 * p.y));
      }
      pos.needsUpdate = rgb.needsUpdate = true;
    };
  }

  // A passing courier should cross the whole road. Reveal only the part of
  // its silhouette that lies in front of the player. The shadow and the
  // outline of the ears, panniers and flag remain continuous across the cut.
  // Screen-door coverage writes real depth, with no extra transparency pass.
  function shutter(surface, silk) {
    const { draw, geom } = surface;
    const sources = new Map(),
      focus = { value: new T.Vector4() };
    const entry = /void\s+main\s*\(\s*\)\s*\{/;
    function select(source) {
      if (sources.has(source)) return sources.get(source);
      const m = source.isShaderMaterial
        ? new T.ShaderMaterial({
            side: source.side,
            vertexColors: source.vertexColors,
            defines: { ...source.defines },
            uniforms: { ...source.uniforms },
            vertexShader: source.vertexShader,
            fragmentShader: source.fragmentShader,
          })
        : source.clone();
      m.onBeforeRender = source.onBeforeRender;
      m.defaultAttributeValues = source.defaultAttributeValues;
      m.customProgramCacheKey = () => (silk ? "pack-silk:" : "pack-lens:") + source.customProgramCacheKey();
      m.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        if (silk) {
          // The fast vertex-lit pass normally only reads rest for ice.
          // The other two passes already sample the actor's local grain.
          const bind = source.isShaderMaterial && !source.uniforms.fibres ? "attribute vec3 rest;" : "";
          shader.uniforms.packSilk = { value: silk };
          shader.vertexShader = bind + "varying vec2 vPackUV;\n" +
            shader.vertexShader.replace(entry, `$&
              vPackUV=finish==-2. ? rest.xy : vec2(0.);
            `);
          shader.fragmentShader = "uniform sampler2D packSilk; varying vec2 vPackUV;\n" +
            shader.fragmentShader.replace("#include <colorspace_fragment>", `
              if(vPackUV.x<-.5)gl_FragColor.rgb*=texture2D(packSilk,vPackUV+vec2(2.,0.)).rgb;
              #include <colorspace_fragment>
            `);
        }
        shader.uniforms.packFocus = focus;
        shader.vertexShader =
          "uniform vec4 packFocus; varying vec4 vPackLens;\n" +
          shader.vertexShader.replace(
            entry,
            `$&
            // Vertex-to-avatar in camera metres, corrected for perspective.
            vec3 playerAt=(viewMatrix*vec4(packFocus.xyz,1.)).xyz;
            vec3 muleAt=(modelViewMatrix*vec4(position,1.)).xyz;
            float ratio=isOrthographic?1.:clamp(muleAt.z/min(-.01,playerAt.z),.08,3.);
            float gap=distance(packFocus.xz,modelMatrix[3].xz);
            vPackLens=vec4((muleAt.xy/ratio-playerAt.xy)*vec2(1.,.59),
                          muleAt.z-playerAt.z,gap);
          `
          );
        shader.fragmentShader =
          "uniform vec4 packFocus; varying vec4 vPackLens;\n" +
          shader.fragmentShader.replace(
            entry,
            `$&
            if(packFocus.w>0.){
              float center=1.-smoothstep(.31,.68,length(vPackLens.xy));
              float front=smoothstep(-.08,.28,vPackLens.z);
              float solid=smoothstep(.115,.638,vPackLens.w)*(1.-packFocus.w*front*center);
              if(solid<.999){
                float mask=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.0671106,.00583715))));
                if(solid<=mask)discard;
              }
            }
          `
          );
      };
      sources.set(source, m);
      sources.set(m, m);
      return m;
    }
    // All three material variants share the same loom. Release it once
    // with the full geometry, whichever detail is currently on screen.
    geom.addEventListener("dispose", () => {
      silk?.dispose();
      for (const [source, m] of sources) if (source !== m && draw.material !== m) m.dispose();
      sources.clear();
    });
    draw.userData.packMaterial = select;
    return (view) => {
      const { h, range: r } = view.game;
      focus.value.set(h.x, r.ride?.on ? 1.47 : 1.12, h.z, r.scout ? 0 : r.anger ? 0.97 : 0.847);
      focus.value.y += view.rangeGround?.userData.highlands?.altitude?.(h.x,h.z) || 0;
      draw.material = select(draw.material);
    };
  }
  function assemble(group, p, dots) {
    let silk = null;
    if (dots) {
      const field = document.createElement("canvas");
      field.width = 284;
      field.height = 238;
      silk = new T.CanvasTexture(field);
      silk.colorSpace = T.SRGBColorSpace;
      silk.anisotropy = Art.software ? 1 : 4;
    }
    const actor = joint(group, "驿骡"),
      body = joint(actor, "背脊"),
      frame = joint(body, "躯干", 0, -back, 0);
    const tint = dyes[p.dye],
      rig = {
        actor,
        body,
        silk,
        ...trunk(frame),
        ...visage(frame, tint),
        ...saddle(frame, tint, p, silk),
        legs: sides.flatMap((d) => [limb(actor, d, true), limb(actor, d, false)]),
      };
    rig.articulate = Art.articulate(actor, false, {
      local: true,
      rigid: true,
      bounds: new T.Sphere(v(0, 1.012, 0.094), 1.863),
    });
    actor.userData.hitSurface.draw.userData.ownShutter = true;
    rig.lens = shutter(actor.userData.hitSurface, silk);
    rig.contact = shadows(actor, rig.legs);
    return rig;
  }
  function motion(s, p, frameDt) {
    const t = p.time - s.time,
      dt = t > 0 ? t : max(0, frameDt);
    const travel = max(p.distance - s.distance, hypot(p.x - s.x, p.z - s.z));
    const delta = wrap(p.angle - s.angle);
    const snap =
      !s.ready ||
      !(dt > 0) ||
      dt > 0.193 ||
      p.distance < s.distance - 0.02 ||
      travel > max(0.176, dt * 4.9) ||
      abs(delta) > max(0.238, dt * 3.46);
    s.snap = snap;
    const flow = snap ? 1 : 1 - exp(-11.8 * dt);
    const turn = snap ? p.turn : mix(s.turn, p.turn, flow);
    const speed = p.speed;
    const stride = 0.941 + 0.242 * speed;
    const rate = max(0.678, hypot(speed / stride, turn / 1.24));
    s.wasMoving = s.moving;
    s.moving = snap ? speed > 0.001 || abs(turn) > 0.001 : travel > 0.00001 || abs(delta) > 0.00001;
    s.step = s.moving && !snap ? max(0.678 * dt, hypot(travel / stride, delta / 1.24)) : 0;
    s.cycle = snap ? p.distance / stride + 0.084 : s.cycle + s.step;
    s.rest = s.moving || snap ? 0 : s.rest + dt;
    const weight = Number(p.loaded),
      drive = clamp(hypot(speed, turn * 0.612) / 1.711);
    const trot = ease((speed - 1.707) / 1.095),
      idle = p.waiting ? clamp(1 - abs(turn)) : 0;
    s.drive = snap ? drive : mix(s.drive, drive, flow);
    s.trot = snap ? trot : mix(s.trot, trot, flow);
    s.idle = snap ? idle : mix(s.idle, idle, 1 - exp(-4.09 * dt));
    s.load = snap ? weight : s.load + clamp(weight - s.load, -2.524 * dt, 2.524 * dt);
    s.speed = speed;
    s.rate = rate;
    s.turn = turn;
    s.time = p.time;
    s.distance = p.distance;
    s.angle = p.angle;
    s.x = p.x;
    s.z = p.z;
    s.sin = sin(p.angle);
    s.cos = cos(p.angle);
    s.ready = true;
  }
  function posture(s, quiet, air) {
    const { body, neck, eyes, head, tail, brush, ears, cloth, packs, yoke, bell, turn, idle, time: t } = s;
    const step = tau * s.cycle,
      beat = 2 * step;
    const m = quiet ? 0.24 : 1,
      move = s.drive * m,
      bend = clamp(turn / 2.1, -1, 1);
    const load = ease(s.load),
      breathe = m * sin(2.216 * t);
    const dip = idle * m * (0.55 + 0.45 * sin(t * 1.451 + 0.266));
    const bob = (0.013 + 0.012 * s.trot) * move * cos(beat + 0.873);
    const lean = -bend * (0.013 + 0.028 * move);
    body.position.set(
      0.015 * move * sin(step) + 0.042 * bend,
      back + bob + 0.005 * breathe - 0.019 * load,
      0
    );
    body.rotation.set(
      0.009 * dip + 0.019 * move * sin(beat),
      0.032 * move * cos(step - 0.36),
      lean + 0.024 * move * sin(step + 0.514)
    );
    neck.rotation.set(
      0.045 * move * cos(beat - 0.041) + 0.149 * dip + 0.048 * load + 0.011 * breathe,
      0.173 * bend + 0.028 * move * sin(step + 0.32) + 0.043 * dip,
      0.026 * move * sin(step - 0.2)
    );
    head.rotation.set(
      0.037 * move * cos(beat - 0.716) + 0.138 * dip - 0.024 * load,
      0.114 * bend + 0.108 * idle * m * sin(0.819 * t),
      -0.032 * bend - 0.037 * dip
    );
    eyes.scale.y = 1 - 0.921 * max(0, cos(t * 1.422 + 0.247 * sin(0.86 * t) + 1.96)) ** 213;
    bell.rotation.set(
      -0.264 * move * sin(beat - 0.518) + 0.061 * breathe,
      0,
      0.291 * move * cos(step + 0.164) + 0.16 * bend
    );
    tail.rotation.set(
      0.139 * move + 0.057 * move * sin(beat),
      0.077 * bend,
      m * 0.138 * sin(2.673 * t) + 0.164 * move * cos(step)
    );
    brush.rotation.set(
      0.035 * breathe + 0.164 * move * cos(beat - 0.458),
      0,
      0.271 * move * cos(step - 0.851) + 0.444 * m * max(0, sin(t * 1.943)) ** 8
    );
    yoke.position.y = 0.007 * move * cos(beat - 0.146) * (1 - 0.48 * load);
    for (let i = 0; i < 2; i++) {
      const { basket, cargo, d } = packs[i];
      const flick = m * max(0, cos(2.11 * t + d * 1.81)) ** 14;
      ears[i].rotation.set(
        -0.117 + 0.066 * move * sin(beat + d * 0.206) - 0.247 * flick,
        d * (0.296 + 0.624 * flick),
        -d * (0.224 + 0.049 * breathe + 0.208 * flick) + 0.078 * bend
      );
      basket.rotation.set(
        0.074 * move * cos(beat - 0.422 + d * 0.522) * (1 - 0.61 * load),
        d < 0 ? pi : 0,
        0.037 + 0.038 * move * cos(step - 0.33) * d - 0.041 * d * bend,
        "YXZ"
      );
      // Conceal cargo beneath the basket lining on the outbound leg.
      cargo.position.y = -0.411 + 0.336 * load;
      cargo.scale.setScalar(0.727 + 0.273 * load);
    }
    // Project the sector's air onto the moving pack. The fork points
    // down -Z, so a gust to the right must turn it toward negative yaw.
    // Each link hinges about its stitching. Only relative yaw is applied,
    // preserving every seam and the length of the embroidered rectangle.
    const side = air ? air.x * m : 0;
    const aft = air ? -air.z * m : 0;
    const pull = clamp((0.908 - 0.31 * move) * side, -0.903, 0.903);
    const tension = clamp(1 - aft * 0.36, 0.66, 1.34);
    let last = 0;
    for (let i = 0; i < cloth.length; i++) {
      const wave = 0.164 * m * sin(t * 3.4 + step * 0.228 - 0.91 * i);
      const loose = 0.349 - 0.228 * move - 0.325 * bend + wave + 0.091 * m * sin(t * 2.782 - i * 0.553);
      const gust = 0.67 + i * 0.064 + 0.112 * sin(4.76 * t - 0.82 * i);
      const yaw = loose * tension - pull * gust;
      cloth[i].rotation.y = yaw - last;
      last = yaw;
    }
  }
  function inSight(view, p) {
    const { range, h } = view.game,
      scout = range.scout,
      at = scout || h;
    const coarse = view.quality === "fast" || (view.software && view.quality !== "fine");
    const reach = scout ? (coarse ? 54 : 68) : coarse ? 32 : 45;
    const x = p.x - at.x,
      z = p.z - at.z;
    const length = x * x + z * z + (scout?.y || 0) ** 2;
    if (length > reach * reach) return false;
    // When both centres coincide the cut already has zero coverage.
    return !!scout || !view.camera || length > 0.115 * 0.115;
  }
  function build() {
    const group = new T.Group();
    group.name = "驿路马帮";
    group.visible = false;
    return group;
  }
  function step(view, group, dt = 0) {
    const p = FrostPacktrain.pose(view.game);
    let rig = rigs.get(group);
    group.visible = !!p && inSight(view, p);
    if (!group.visible) {
      // A paused camera can cross the shutter and come back to the same
      // frame. Keep its stance until time advances or the contract ends.
      if (rig && !p) rig.ready = false;
      return;
    }
    // Keep both draws and the current gait when exchanging a pattern.
    // Only switching to or from the plain diamond changes the flag mesh.
    const style = (p.zone * 3 + p.tier) * dyes.length + p.dye;
    const dots = pattern(view.game.s, rig);
    if (!rig || rig.style !== style || !!rig.silk !== !!dots) {
      if (rig) Art.release(rig.actor);
      rig = Art.contours.actor(() => assemble(group, p, dots));
      rig.style = style;
      rigs.set(group, rig);
    }
    if (rig.silk && rig.dots !== dots) {
      weave(rig.silk, dots, dyes[p.dye]);
      rig.dots = dots;
    }
    group.position.set(p.x, 0.014, p.z);
    group.rotation.y = p.angle;
    const detail = Art.detail ?? view.quality;
    if (
      rig.ready &&
      rig.time === p.time &&
      rig.distance === p.distance &&
      rig.angle === p.angle &&
      rig.x === p.x &&
      rig.z === p.z &&
      rig.loaded === p.loaded
    ) {
      // An inspection or a detail switch while paused cannot advance gait.
      if (detail !== rig.detail) rig.articulate();
      rig.lens(view);
      rig.detail = detail;
      return;
    }
    motion(rig, p, dt);
    rig.detail = detail;
    rig.loaded = p.loaded;
    const breeze = FrostFlagstaffArt.breeze(view, p.angle, (rig.air ??= {}));
    posture(rig, view.feedback === false || view.feedback === 0, breeze);
    for (const leg of rig.legs) {
      if (rig.moving) hoof(leg, rig);
      else settle(leg, rig);
      leg.foot.userData.planted = leg.planted;
      resolve(leg, rig.body);
    }
    rig.contact();
    rig.articulate();
    rig.lens(view);
  }
  return { build, step };
})();
