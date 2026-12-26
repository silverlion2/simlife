"use strict";
// Portrait-specific street rigs. Local +Z faces the visitor. Cloth, hair and
// tools are attached to the same bones as the walk and greeting animations.
Art.neighbor = (() => {
  const { T, pi, tau, Form, alloy, chased, lit } = Art;
  const { leaf, brooch, chain, mount, crest } = Art.craft;
  const gold = alloy(0xbd9152),
    bronze = chased(0x8e592e),
    pearl = alloy(0xd0b379),
    // Broad working surfaces are blackened steel. Keep the leaf inlay
    // on the rolled edges, where the engraved strip has a real scale.
    steel = alloy(0x35414c),
    leather = Art.hide(0x321e19),
    saddle = Art.hide(0x603522),
    black = 0x201820,
    paper = 0xc2a57c,
    ink = 0x2c191b;
  const both = [-1, 1];
  // Skin, mane, highlights, coat, trim, lining, iris, stature, shoulder breadth.
  const styles = [
    [0xbd7957, 0x2e221f, 0x7f6b5c, 0x1f334b, 0xb99055, 0x101925, 0x48311b, 1.046, 1.018],
    [0x985335, 0x211412, 0x523223, 0x773721, 0xc59359, 0x40191a, 0x301c12, 0.947, 1],
    [0xe0a07a, 0x211719, 0x48301e, 0x243f37, 0x9f844c, 0x152821, 0x42271c, 0.979, 0.981],
    [0xd68e65, 0x682b19, 0xb65528, 0x742a17, 0xc89c64, 0x421917, 0x365558, 1.021, 0.985],
    [0xb5774e, 0x716256, 0xc4ad91, 0x54232c, 0x9e743b, 0x311719, 0x3b291e, 0.956, 0.995],
    [0xc88660, 0x402620, 0x8d532d, 0x193b40, 0xb48850, 0x101f26, 0x412219, 0.983, 0.977],
  ];
  styles.forEach((style) => {
    style[0] = Art.complexion(style[0]);
  });
  // One metre is a world unit. The six sets of measurements share leg
  // length and wrist pivots, but not posture, shoulder span or waist ease.
  // A coat is cut in pattern space before baking. No per-frame rescaling
  // of the skeleton, its animation or the trolley shafts is required.
  const cuts = [
    // Deltoid, chest, waist, depth, sleeve, head, cranial width.
    [0.186, 0.819, 0.777, 0.804, 0.734, 0.742, 0.938],
    [0.172, 0.791, 0.751, 0.789, 0.689, 0.748, 0.918],
    [0.166, 0.758, 0.706, 0.764, 0.639, 0.736, 0.924],
    [0.174, 0.782, 0.717, 0.796, 0.671, 0.733, 0.911],
    [0.176, 0.789, 0.761, 0.781, 0.684, 0.756, 0.925],
    [0.163, 0.747, 0.684, 0.771, 0.627, 0.735, 0.904],
  ];
  const hip = 0.928;
  const stepReach = [0.971, 0.814, 0.942, 1, 0.891, 0.959];
  const collar = (i, worker = false) => (worker ? 1.569 + [0.061, 0.022, 0.011, 0.038, 0.042, 0][i] : 1.637);
  const shoulder = (i, worker = false) => (worker ? collar(i, true) - 0.248 : 1.414);
  function placeHead(head, i, worker = false) {
    const h = cuts[i][5] * (worker ? collar(i, true) / collar(i) : 1);
    head.position.set(0, collar(i, worker), worker ? 0.008 : 0.004);
    head.scale.set(h * cuts[i][6], h, h * 1.021);
    head.name = "resident-head";
  }
  // A full normal transform matters on chased plate. Multiplying normals
  // by the position matrix flattens the rim highlights along longer bones.
  function cut(f, width, height, depth = width, line = null) {
    for (const { p, n } of f.parts.values()) {
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        let sx = width,
          sy = height,
          sz = depth,
          y0 = 0,
          dx = 0,
          dz = 0;
        if (line) {
          let k = 1;
          while (k < line.length - 1 && y > line[k][0]) k++;
          const a = line[k - 1],
            b = line[k],
            f = 1 / (b[0] - a[0]);
          sy = f * (b[1] - a[1]);
          y0 = a[1] - sy * a[0];
          dx = f * (b[2] - a[2]);
          dz = f * (b[3] - a[3]);
          sx = a[2] + (y - a[0]) * dx;
          sz = a[3] + (y - a[0]) * dz;
        }
        p[j] = x * sx;
        p[j + 1] = y0 + y * sy;
        p[j + 2] = z * sz;
        const nx = n[j] / sx,
          nz = n[j + 2] / sz;
        const ny = (n[j + 1] - nx * dx * x - nz * dz * z) / sy;
        const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        n[j] = nx * inv;
        n[j + 1] = ny * inv;
        n[j + 2] = nz * inv;
      }
    }
    return f;
  }
  function fit(f, i, worker = false) {
    const [, chest, waist, depth] = cuts[i];
    const delta = collar(i, true) - 1.59;
    const width = chest * (worker ? 0.931 : 1);
    // Shoulders, high waist, hips and flared coat tails are graded
    // independently. Loose skirt cloth needs room even on the slim baker.
    const line = worker
      ? [
          [0.363, 0.421, 0.825, 0.85],
          [0.59, 0.692, 0.829, 0.811],
          [0.77, 0.898, 0.846, 0.869],
          [0.864, 1.006, waist, 0.757],
          [0.956, 1.108, waist, 0.746],
          [1.157, shoulder(i, true), width, depth],
          [1.249, 1.434 + delta, width, depth],
          [1.392, 1.546 + delta, 0.746, 0.751],
        ]
      : [
          [0.204, 0.257, 0.887, 0.88],
          [0.54, 0.61, 0.862, 0.879],
          [0.796, 0.914, 0.854, 0.882],
          [0.893, 1.006, waist, 0.753],
          [0.97, 1.085, waist, 0.751],
          [1.129, 1.261, chest, depth],
          [1.266, shoulder(i), chest, depth],
          [1.364, 1.498, chest * 0.947, depth],
          [1.511, 1.599, 0.752, 0.756],
        ];
    return cut(f, 1, 1, 1, line);
  }
  function braid(f, p, hair, shine, s) {
    let pre = p;
    for (let j = 0; j < 10; j++) {
      const t = (j + 1) * 0.1;
      const a = [
        p[0] + s * (0.056 * Math.sin(t * pi) + 0.014 * (j % 2 ? 1 : -1)),
        p[1] - t * 0.413,
        p[2] + Math.sin(t * 1.69) * 0.337,
      ];
      const size = 0.092 - 0.028 * t;
      f.beam(hair, pre, a, size, size, true);
      f.rock(hair, ...a, size * 1.16, 0.112, size * 1.27, 0.43, j * 1.218, s * (j % 2 ? 0.53 : -0.53));
      f.rock(
        shine,
        a[0] + 0.018 * (j % 2 ? 1 : -1),
        a[1],
        a[2] + size * 0.47,
        0.036,
        0.075,
        0.024,
        0.24,
        0,
        s * (j % 2 ? 0.56 : -0.56),
      );
      pre = a;
    }
    f.rod(gold, ...pre, 0.074, 0.04, 0.079);
    f.sweep(hair, [
      [...pre, 0.029],
      [pre[0], pre[1] - 0.058, pre[2], 0.039],
      [pre[0] - 0.027 * s, pre[1] - 0.118, pre[2] + 0.017, 0.002],
    ]);
  }
  // Elliptical plate sections with a dropped point over the sternum and
  // a longer lip behind the neck. The seam follows the same surface as
  // the rolled edge and studs. Faces are shared around the full ring.
  function plate(f, metal, profile, sections) {
    function point(index, angle, offset = 0) {
      const [y, w, l, cusp = 0, nape = 0, keel = 0] = profile[index];
      const s = Math.sin(angle),
        c = Math.cos(angle);
      const front = Math.max(0, c),
        rear = Math.max(0, -c);
      return [
        (w + offset) * s,
        y - cusp * front ** 8 - nape * rear ** 2,
        (l + offset) * c + keel * front ** 27,
      ];
    }
    const mesh = new T.BufferGeometry(),
      xyz = [],
      indices = [];
    for (let k = 0; k < profile.length; k++) {
      for (let j = 0; j < sections; j++) {
        const angle = (tau * j) / sections;
        xyz.push(...point(k, angle));
        if (!k) continue;
        const a = k * sections + j,
          b = k * sections + ((j + 1) % sections);
        indices.push(a - sections, b - sections, b, a - sections, b, a);
      }
    }
    mesh.setIndex(indices);
    mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    mesh.computeVertexNormals();
    f.mesh(mesh, metal, 0, 0, 0);
    mesh.dispose();
    function edge(index, material, radius, start = -pi, end = pi) {
      const path = [];
      for (let j = 0; j <= sections; j++)
        path.push([...point(index, start + ((end - start) * j) / sections, 0.001), radius]);
      f.sweep(material, path, 5);
    }
    return { point, edge };
  }
  function warhelm(f, i, portrait) {
    const guard = i === 0;
    const iron = alloy(guard ? 0x3c444a : 0x53453b);
    const rim = guard ? alloy(0xa38d6d) : alloy(0xb48649);
    const peak = guard ? 0.27 : 0.252;
    const rings = [
      [0.054, 0.167, 0.167, 0.004, 0.096, 0.016],
      [0.073, 0.169, 0.165, 0.006, 0.078, 0.012],
      [0.099, 0.152, 0.154, 0.005, 0.051, 0.011],
      [0.142, 0.138, 0.133, 0.004, 0.014, 0.007],
      [0.191, 0.104, 0.105],
      [peak - 0.03, 0.04, 0.064],
      [peak, 0.001, 0.001],
    ];
    const helm = plate(f, iron, rings, portrait ? 30 : 16);
    helm.edge(0, rim, 0.0052);
    helm.edge(1, bronze, 0.0026);
    f.sweep(
      rim,
      [
        ...rings.map((_, j) => [...helm.point(j, 0, 0.003), 0.005]),
        [0, peak - 0.032, -0.066, 0.005],
        [0, 0.191, -0.108, 0.003],
      ],
      6,
    );
    for (const d of both) {
      const path = rings.map((_, j) => [...helm.point(j, d * 0.941, 0.002), j === 6 ? 0.0016 : 0.0042]);
      f.sweep(guard ? steel : bronze, path, 5);
      // The cheek leaves are hinged independently from the brow,
      // leaving the eyes and the moving mouth unobstructed.
      const p = (x, y, z) => [d * x, y, z];
      const a = p(0.153, 0.077, 0.072),
        b = p(0.163, 0.059, -0.038);
      const c = p(0.132, -0.091, -0.008),
        e = p(0.098, -0.126, 0.074);
      const h = p(0.117, -0.021, 0.099),
        boss = p(0.158, -0.007, 0.057);
      const ring = [a, b, c, e, h, a];
      for (let k = 1; k < ring.length; k++) {
        const band = [boss, ring[k], ring[k - 1]];
        f.face(k === 3 ? steel : iron, d > 0 ? band : band.reverse());
      }
      f.sweep(
        bronze,
        [c, e, h, a].map((q) => [...q, 0.004]),
        5,
      );
      f.rock(rim, ...p(0.155, 0.038, 0.071), 0.031, 0.036, 0.031);
      f.rock(iron, ...p(0.162, 0.038, 0.076), 0.017, 0.019, 0.016);
      for (let j = 0; j < (portrait ? 7 : 3); j++) {
        const angle = d * (0.218 + j * (portrait ? 0.243 : 0.481));
        const q = helm.point(1, angle, 0.002);
        f.rock(rim, q[0], q[1] - 0.009, q[2], 0.009, 0.009, 0.009);
      }
      if (!portrait) continue;
      // Small brass feathers flank the central keel. Short scratches
      // break up the light on the skull without enlarging the silhouette.
      for (let k = 0; k < 3; k++) {
        const angle = 0.189 + 0.097 * k;
        leaf(
          f,
          rim,
          bronze,
          helm.point(2, d * 0.031, 0.014),
          helm.point(k === 2 ? 2 : 3, d * angle, 0.012),
          0.0064,
        );
        const mark = helm.point(3, d * (0.59 + k * 0.037), 0.0018);
        const nick = helm.point(4, d * (0.756 + k * 0.059), 0.0019);
        f.beam(steel, mark, nick, 0.0017, 0.0021, true);
      }
    }
    const count = guard ? 3 : 4;
    for (let k = 0; k < count; k++) {
      const root = [-0.135, 0.124, -0.033];
      const end = [-0.173 - 0.024 * k, 0.237 - 0.018 * k, -0.147 - 0.041 * k];
      const line = [];
      const dye = Art.quill(guard ? 0xa59579 : 0x73221d);
      const turns = portrait ? 10 : 5;
      for (let j = 0; j <= turns; j++) {
        const t = j / turns,
          bend = Math.sin(pi * t);
        const x = root[0] + (end[0] - root[0]) * t - 0.041 * bend;
        const y = root[1] + (end[1] - root[1]) * t + 0.036 * bend;
        const z = root[2] + (end[2] - root[2]) * t;
        const q = 0.016 * bend + 0.002;
        line.push([x, y, z, 0.0018]);
        if (!j) continue;
        const prior = line[j - 1].slice(0, 3);
        for (const d of both) {
          const old = 0.016 * Math.sin((pi * (j - 1)) / turns) + 0.002;
          const edge = [x + 0.37 * q * d, y + q * d, z + q * 0.79 * d];
          const before = [prior[0] + 0.37 * old * d, prior[1] + old * d, prior[2] + old * 0.79 * d];
          const blade = [[x, y, z], prior, before, edge];
          f.face(dye, blade);
          f.face(dye, blade.reverse());
        }
      }
      f.sweep(guard ? bronze : leather, line, 4);
    }
    brooch(f, rim, guard ? 0x44565e : 0x7d3021, -0.148, 0.121, -0.018, 0.024);
  }
  function eyeLine(f, i, d, w, iris) {
    // An eight-strip almond follows the socket. It reads at street
    // scale with a fraction of the former overlapping sphere count.
    const y = [0.008, 0.011, 0.009, 0.01, 0.017, 0.009][i];
    const half = i === 4 ? 0.022 : 0.0242;
    const aperture = i === 2 || i === 4 ? 0.0067 : 0.0078;
    function pt(u, level) {
      const x = 0.046 * w + half * u;
      const z = 0.01 + (w > 1 ? 0.984 : 1.032) * Math.sqrt((0.117 * w) ** 2 - x * x);
      const tilt = i === 2 ? 0.0034 : i === 4 ? -0.0021 : 0.0016;
      const arch = Math.max(0, 1 - u * u) ** 0.712;
      return [d * x, y + u * tilt + level * aperture * arch, z + 0.004 * arch];
    }
    const points = [-1, -0.719, -0.414, -0.196, 0, 0.188, 0.412, 0.713, 1],
      lash = [];
    for (let j = 0; j < points.length; j++) {
      const b = points[j];
      lash.push([...pt(b, 1.017), 0.00041 + 0.00137 * (1 - b * b)]);
      if (!j) continue;
      const a = points[j - 1];
      const corners = [pt(a, -0.709), pt(b, -0.709), pt(b, 1), pt(a, 1)];
      const t = Math.abs(a + b) * 0.5;
      f.face(t < 0.189 ? black : t < 0.431 ? iris : 0xb9a892, d > 0 ? corners : corners.reverse());
    }
    f.sweep(ink, lash, 4);
    const q = pt(-d * 0.147, 0.46);
    f.rock(lit(0xe8d4bd), q[0], q[1], q[2] + 0.0017, 0.0038, 0.0031, 0.0022);
  }
  function face(i, palette = null, duty = -1, features = null) {
    const [skin, hair, shine, coat, trim, lining, iris] = palette || styles[i];
    const old = i === 4,
      guard = i === 0 || i === 3,
      wide = i === 0 || i === 1 || old,
      woman = i === 1 || i === 3 || i === 5 || duty === 1;
    const f = new Form(),
      tone = Art.complexion(old ? 0x8c4c35 : i === 1 ? 0x673222 : 0xc47b58);
    const w = wide ? 1.071 : 1;
    if (features?.portrait) {
      Art.visage.face(f, i, palette, features);
    } else {
      // A jaw narrower than the brow and a continuous cheek from ear to mouth.
      const cheek = new T.LatheGeometry(
        [
          [-0.147, 0.021],
          [-0.139, 0.055],
          [-0.11, 0.091 * w],
          [-0.061, 0.107 * w],
          [-0.019, 0.119 * w],
          [0.025, 0.115 * w],
          [0.057, 0.12 * w],
          [0.106, 0.107 * w],
          [0.161, 0.072],
          [0.173, 0],
        ].map(([h, r]) => new T.Vector2(r, h)),
        24,
      );
      const verts = cheek.attributes.position;
      for (let n = 0; n < verts.count; n++) {
        const u = Math.max(0, -verts.getY(n) * 7.1);
        verts.setZ(n, verts.getZ(n) + u * u * 0.026);
      }
      cheek.computeVertexNormals();
      f.mesh(cheek, skin, 0, 0, 0.008, 1, 1, wide ? 0.984 : 1.032);
      for (const d of both) {
        f.orb(skin, d * 0.116 * w, -0.026, -0.005, 0.044, 0.081, 0.041, -0.18, 0, -d * 0.18);
        f.rock(tone, d * 0.126 * w, -0.023, 0.014, 0.019, 0.048, 0.018);
        const x = d * 0.049 * w;
        const ex = old ? 0.007 : 0;
        eyeLine(features?.eyes ?? f, i, d, w, iris);
        const tip = guard ? 0.043 : 0.029;
        f.sweep(
          hair,
          [
            [d * 0.017, (guard ? 0.033 : 0.041) + ex, 0.139, woman ? 0.003 : 0.006],
            [x, 0.048 + ex, 0.127, woman ? 0.006 : 0.01],
            [d * 0.077 * w, tip + 0.006 + ex, 0.108, 0.008],
            [d * 0.093 * w, 0.034 + ex, 0.093, 0.002],
          ],
          6,
        );
        // Raised cheekbones, dimples and weathered creases on older faces.
        f.rock(skin, d * 0.057, -0.028, 0.059, 0.082, 0.058, 0.059, 0, d * 0.51);
        if (i === 0 || old) {
          f.sweep(
            tone,
            [
              [x, -0.01, 0.122, 0.001],
              [d * 0.077, -0.016, 0.113, 0.0025],
              [d * 0.094, -0.009, 0.096, 0.0006],
            ],
            5,
          );
          f.beam(tone, [d * 0.029, -0.05, 0.129], [d * 0.065, -0.078, 0.103], 0.004);
        }
        if (woman) {
          f.hoop(gold, d * 0.138, -0.083, 0.013, i === 3 ? 0.012 : 0.021, 0.0035, 0, d * 0.26, 0, 12);
          f.rock(pearl, d * 0.138, -0.065, 0.014, 0.013, 0.012, 0.012);
          if (i === 3) f.rock(gold, d * 0.138, -0.12, 0.014, 0.017, 0.038, 0.019);
        }
      }
      const bridge = old ? 0.151 : 0.144;
      f.sweep(skin, [
        [0, 0.047, 0.127, 0.009],
        [0, -0.017, 0.131, 0.012],
        [0, -0.035, bridge, 0.019],
        [0, -0.046, 0.132, 0.025],
      ]);
      f.orb(skin, 0, -0.038, bridge, old ? 0.066 : 0.036, 0.033, 0.035);
      for (const d of both) f.rock(tone, 0.016 * d, -0.049, bridge + 0.002, 0.013, 0.006, 0.012);
      const smile = old || i === 1 ? 0.014 : i === 3 ? -0.004 : 0.004;
      f.sweep(
        woman ? 0x823e32 : 0x78402b,
        [
          [-0.045, -0.081 + smile, 0.106, 0.002],
          [-0.017, -0.074, 0.12, 0.006],
          [0, -0.076, 0.12, 0.005],
          [0.017, -0.074, 0.12, 0.006],
          [0.045, -0.081 + smile, 0.106, 0.002],
        ],
        6,
      );
      (features?.mouth ?? f).sweep(
        ink,
        [
          [-0.046, -0.081 + smile, 0.108, 0.002],
          [0, -0.081, 0.124, 0.003],
          [0.046, -0.081 + smile, 0.108, 0.002],
        ],
        5,
      );
      (features?.chin ?? f).orb(tone, 0, -0.086, 0.11, 0.061, 0.019, 0.027);
    }
    // Salt caught in the guard's beard. Clumps bend towards the chin
    // and finish at different lengths, with finer hairs at portrait LOD.
    if (i === 0) {
      const thick = features?.portrait;
      const count = thick ? 42 : 18;
      f.orb(Art.pelt(hair), 0, -0.122, 0.002, 0.241, 0.141, 0.256);
      const random = Art.random(2944);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.32) / count,
          a = (t - 0.5) * 3.152,
          x = 0.11 * Math.sin(a),
          c = Math.cos(a);
        const z = 0.12 * c,
          mid = 0.124 + random() * 0.016;
        const y = -0.137 - c * (0.052 + random() * 0.026);
        const bend = 0.006 * Math.sin(27 * t);
        const width = (thick ? 0.0096 : 0.019) * (0.84 + 0.51 * random());
        const ends = [
          [x, -0.061 - 0.012 * c, z - 0.009, width * 0.69],
          [x * 1.042, -0.089, z + 0.009, width],
          [x * 1.112 + bend, -mid, z + 0.015, width * 0.961],
          [x * 0.91 + bend * 1.34, y + 0.018, z - 0.003, width * 0.481],
          [x * 0.76 + bend, y, z - 0.022, 0.00058],
        ];
        f.sweep(Art.pelt(k % 5 === 0 ? 0x4d3c32 : hair), ends, thick ? 6 : 5);
        if (thick && k % 3 !== 0) {
          const strands = ends.map(([x, y, z, r]) => [
            x + bend * 0.396,
            y + 0.006,
            z + 0.949 * r,
            0.0012 + r * 0.078,
          ]);
          f.sweep(k % 3 === 1 ? 0x634d42 : shine, strands, 4);
        }
      }
    }
    if (i === 0 || old)
      for (const d of both) {
        f.sweep(hair, [
          [0, -0.062, 0.13, 0.01],
          [d * 0.034, -0.065, 0.137, 0.021],
          [d * 0.061, -0.081, 0.119, 0.015],
          [d * 0.093, -0.08, 0.078, 0.008],
          [d * 0.102, -0.052, 0.067, 0.001],
        ]);
        f.sweep(
          shine,
          [
            [d * 0.008, -0.063, 0.147, 0.002],
            [d * 0.04, -0.067, 0.151, 0.003],
            [d * 0.073, -0.082, 0.114, 0.001],
          ],
          5,
        );
      }
    f.orb(hair, 0, 0.047, -0.054, 0.273, 0.31, 0.219);
    const waves = old || i === 5 || i === 1;
    for (const d of both) {
      for (let j = 0; j < (waves ? 8 : 5); j++) {
        const a = 0.086 + 0.202 * j,
          x = 0.117 * Math.cos(a) * w * d,
          z = -0.107 * Math.sin(a) + 0.011;
        const len = waves ? 0.075 + 0.031 * (j % 4) : i === 2 ? 0.37 : 0.146;
        if (waves) f.rock(hair, x, 0.022 - 0.013 * j, z, 0.078, 0.11, 0.105, 0.24, j * 0.43);
        f.sweep(
          hair,
          [
            [x * 0.765, guard ? 0.079 : 0.142, z + 0.057, 0.022],
            [x * 1.02, guard ? 0.039 : 0.066, z + 0.064, 0.026],
            [x * 1.141, 0.013, z + 0.041, 0.022],
            [x, -len * 0.53, z, 0.026],
            [x * 1.23, -len * 0.926, z - 0.039, 0.028],
            [x, -len, z - 0.076, 0.005],
          ],
          6,
        );
        if (j % 2 === 0)
          f.sweep(
            shine,
            [
              [x, 0.093, z + 0.077, 0.005],
              [x * 1.2, 0.023, z + 0.05, 0.004],
              [x, -len * 0.54, z + 0.014, 0.001],
            ],
            5,
          );
      }
    }
    if (i === 2 || i === 5 || i === 1) {
      if (i === 2) f.orb(hair, 0, 0.133, 0.029, 0.242, 0.131, 0.177);
      for (const d of both)
        for (let j = 0; j < 5; j++) {
          const x = j * 0.013;
          f.sweep(
            j % 4 === 0 ? shine : hair,
            [
              [x * d - 0.036, 0.106, 0.057, 0.018],
              [x * d, 0.091, 0.106, 0.023],
              [d * (0.071 + x * 0.43), 0.085 - 0.005 * j, 0.112, 0.013],
              [d * (0.1 + x * 0.423), 0.066 - j * 0.013, 0.073, 0.01],
              [d * 0.112, 0.049 - j * 0.024, 0.088, 0.002],
            ],
            6,
          );
        }
    }
    // Helm, doctor's hood, flour-dusted kerchief, soft beret and sailor's badge.
    if (guard) {
      if (duty !== 0) {
        warhelm(f, i, features?.portrait);
        return f;
      }
      const armor = chased(0x884527),
        crown = alloy(0xc29259);
      f.turn(
        armor,
        0,
        0,
        0,
        [
          [0.049, 0.181],
          [0.062, 0.18],
          [0.106, 0.147],
          [0.155, 0.131],
          [0.203, 0.08],
          [0.219, 0.03],
          [0.22, 0],
        ],
        1.059,
        22,
        -0.093,
      );
      f.hoop(crown, 0, 0.056, 0, 0.181, 0.007, pi * 0.5 - 0.093);
      f.sweep(
        crown,
        [
          [0, 0.073, 0.188, 0.011],
          [0, 0.144, 0.127, 0.01],
          [0, 0.206, 0.052, 0.008],
          [0, 0.22, -0.011, 0.009],
          [0, 0.192, -0.081, 0.006],
        ],
        7,
      );
      crest(f, gold, pearl, 0xffbe5d, 0, 0.125, 0.157, 0.033, 8);
      {
        f.sweep(
          gold,
          [
            [0, 0.118, 0.147, 0.009],
            [0, 0.248, 0.086, 0.027],
            [0, 0.255, -0.046, 0.028],
            [0, 0.148, -0.137, 0.012],
          ],
          8,
        );
        f.hoop(gold, 0, 0.089, 0, 0.161, 0.006, pi * 0.5 - 0.093);
        return f;
      }
    } else if (i === 2) {
      f.turn(
        coat,
        0,
        0,
        -0.079,
        [
          [-0.202, 0.174],
          [-0.102, 0.149],
          [0.093, 0.156],
          [0.15, 0.142],
          [0.215, 0.053],
          [0.232, 0],
        ],
        0.712,
        14,
      );
      for (const d of both) {
        const points = [
          [0, 0.211, 0.071],
          [d * 0.109, 0.168, 0.089],
          [d * 0.171, 0.064, 0.08],
          [d * 0.19, -0.076, 0.053],
          [d * 0.176, -0.162, 0.093],
          [d * 0.211, -0.282, 0.012],
        ];
        f.sweep(
          trim,
          points.map((p) => [...p, 0.008]),
        );
        for (let j = 1; j < points.length; j++) {
          const a = points[j - 1],
            b = points[j];
          f.face(coat, [a, b, [b[0] * 0.95, b[1] - 0.035, -0.151], [a[0] * 0.95, a[1] - 0.035, -0.151]]);
        }
      }
    } else {
      const cap = i === 1 && !palette ? 0xbc4a1b : coat;
      if (features?.portrait) Art.visage.headcloth(f, i, palette);
      else {
        f.turn(
          cap,
          0,
          0.085,
          -0.018,
          [
            [0, 0.143],
            [0.042, 0.149],
            [0.066, old ? 0.211 : 0.175],
            [0.107, 0.157],
            [0.131, 0.067],
            [0.132, 0],
          ],
          1.067,
          16,
          -0.17,
          0,
          i === 5 ? -0.139 : 0.128,
        );
        f.hoop(
          i === 1 && !palette ? 0xffb45b : lining,
          0,
          0.109,
          -0.021,
          0.158,
          0.013,
          pi * 0.5 - 0.176,
          i === 5 ? 0.09 : -0.131,
        );
      }
      if (i === 5) {
        brooch(f, gold, 0xffce7b, 0.062, 0.133, 0.148, 0.028);
        f.hoop(pearl, 0.113, 0.137, 0.119, 0.008, 0.003);
        f.beam(gold, [0.113, 0.129, 0.122], [0.113, 0.101, 0.122], 0.007);
        f.sweep(gold, [
          [0.092, 0.116, 0.131, 0.004],
          [0.113, 0.098, 0.123, 0.005],
          [0.132, 0.118, 0.095, 0.004],
        ]);
      } else {
        f.rock(lining, -0.13, 0.096, -0.128, 0.119, 0.105, 0.104);
        f.sweep(cap, [
          [-0.119, 0.095, -0.15, 0.046],
          [-0.163, -0.013, -0.115, 0.055],
          [-0.155, -0.138, -0.136, 0.048],
          [-0.217, -0.242, -0.155, 0.009],
        ]);
      }
    }
    if (old) {
      for (const d of both) {
        f.hoop(gold, d * 0.061, 0.013, 0.157, 0.041, 0.0035, 0.11, 0.131 * d, 0, 20);
        f.beam(bronze, [d * 0.106, 0.008, 0.149], [d * 0.136, 0.013, 0.004], 0.006);
      }
      f.beam(gold, [-0.017, 0.012, 0.157], [0.017, 0.012, 0.157], 0.006);
    }
    return f;
  }
  function apron(f, portrait) {
    // Keep the pocket, wear patch and side bindings on the same
    // pleats as the flour-stained linen, down to its uneven lower edge.
    const profile = [
      [1.216, 0.122, 0.182],
      [0.965, 0.135, 0.195],
      [0.876, 0.151, 0.218],
      [0.793, 0.162, 0.248],
      [0.719, 0.175, 0.259],
      [0.643, 0.185, 0.263],
      [0.573, 0.193, 0.283],
      [0.493, 0.204, 0.296],
      [0.437, 0.211, 0.304],
      [0.402, 0.218, 0.309],
      [0.369, 0.22, 0.31],
    ];
    const F = (k, t, lift = 0) => {
      const [y, w, z] = profile[k],
        drape = Math.min(1, k * 0.417);
      const a = t * 9.134 + k * 0.173;
      return [
        t * w,
        y + drape * 0.008 * Math.sin(a),
        z + drape * (0.007 * Math.cos(1.56 * a) - t * t * 0.067) + lift,
      ];
    };
    const n = portrait ? 14 : 7;
    for (let k = 0; k < profile.length - 1; k++) {
      for (let j = 0; j < n; j++) {
        const t = (2 * j) / n - 1,
          r = t + 2 / n;
        const fabric = k >= 9 ? 0x72482c : k === 8 ? 0x9a7046 : k === 7 ? 0xa78963 : 0xba9e77;
        f.face(fabric, [F(k + 1, t), F(k + 1, r), F(k, r), F(k, t)]);
      }
      for (const d of both) f.beam(0x95633c, F(k, d), F(k + 1, d), 0.012);
    }
    f.face(0x8b6245, [F(5, -0.55, 0.026), F(5, 0.55, 0.026), F(3, 0.55, 0.034), F(3, -0.55, 0.034)]);
    for (const d of both) f.beam(0x674126, F(3, d * 0.55, 0.035), F(5, d * 0.55, 0.027), 0.011);
    f.beam(paper, F(3, -0.55, 0.034), F(3, 0.55, 0.034), 0.016);
    if (!portrait) return;
    for (let n = 0; n < 3; n++) {
      const t = -0.39 + n * 0.145;
      f.beam(saddle, F(3, t, 0.017), F(2, t - 0.071, 0.022), 0.019);
      f.rock(n === 1 ? gold : steel, ...F(2, t - 0.071, 0.022), 0.024, 0.038, 0.021);
    }
    for (const d of both) {
      if (d === 1)
        for (let j = 0; j < 10; j++) {
          const a = -0.89 + j * 0.179;
          f.beam(0xc5a574, F(9, a, 0.012), F(9, a + 0.116, 0.011), 0.004);
        }
      f.beam(saddle, F(8, d * 0.716, 0.011), F(7, d * 0.83, 0.013), 0.006);
      leaf(f, 0xba9967, 0x81562c, F(8, d * 0.716, 0.012), F(7, d * 0.615, 0.012), 0.021);
    }
  }
  function watchcoat(f, i, portrait) {
    const guard = i === 0;
    const rim = alloy(guard ? 0x9a8262 : 0xaa814c);
    const under = alloy(guard ? 0x252d34 : 0x342c29);
    const plateColor = guard ? steel : alloy(0x54463e);
    const n = portrait ? 26 : 14;
    const chest = plate(
      f,
      plateColor,
      [
        [0.987, 0.19, 0.147, 0.036, 0, 0.017],
        [1.062, 0.204, 0.168, 0.033, 0, 0.016],
        [1.168, 0.231, 0.192, 0.024, 0, 0.019],
        [1.226, 0.241, 0.191, 0.011, 0, 0.017],
        [1.288, 0.224, 0.169, 0.006, 0, 0.013],
        [1.342, 0.142, 0.122, 0.013],
      ],
      n,
    );
    const keel = [];
    for (let j = 0; j <= 5; j++) keel.push([...chest.point(j, 0, 0.002), 0.0047]);
    f.sweep(rim, keel, 5);
    // Three fitted lames slide under the gorget. The oldest set has
    // three pairs of harness rivets, the harbour officer wears two.
    for (let k = 0; k < 3; k++) {
      const a = 1.043 + k * 0.073,
        h = 0.047 - 0.005 * k;
      const w = 0.209 + 0.015 * k,
        r = 0.169 + 0.012 * k;
      const layer = plate(
        f,
        k === 1 ? under : plateColor,
        [
          [a, w, r, h, 0.011, 0.015],
          [a + 0.023, w - 0.005, r - 0.003, h, 0.013, 0.014],
          [a + 0.075, w - 0.009, r - 0.006, h, 0.011, 0.016],
        ],
        n,
      );
      layer.edge(0, k === 1 ? bronze : rim, 0.0042);
      for (const d of both) {
        const t = d * 0.795;
        f.rock(rim, ...layer.point(1, t, 0.002), 0.016, 0.016, 0.016);
        if (portrait) {
          f.beam(bronze, layer.point(1, d * 0.132, 0.002), layer.point(2, d * 0.523, 0.016), 0.0049);
          if (guard || k < 2) f.rock(gold, ...layer.point(1, d * 1.073, 0.006), 0.012, 0.012, 0.015);
        }
      }
    }
    const gorget = plate(
      f,
      under,
      [
        [1.31, 0.238, 0.193, 0.109, 0.072, 0.014],
        [1.327, 0.223, 0.189, 0.086, 0.046, 0.014],
        [1.342, 0.178, 0.166, 0.047, 0.036, 0.012],
        [1.385, 0.132, 0.133, 0.024, 0.026, 0.004],
        [1.408, 0.134, 0.131, 0.031, 0.038, 0.003],
      ],
      n,
    );
    gorget.edge(0, rim, 0.0057);
    gorget.edge(4, bronze, 0.0053);
    f.turn(
      Art.links(0x394049),
      0,
      0,
      0,
      [
        [1.338, 0.137],
        [1.401, 0.129],
        [1.421, 0.109],
      ],
      0.947,
      14,
    );
    for (const d of both) {
      const l = gorget.point(1, d * 0.428, 0.003);
      const r = gorget.point(2, d * 0.093, 0.002);
      leaf(f, rim, bronze, l, r, 0.008);
      f.rock(rim, ...gorget.point(1, d * 0.81, 0.005), 0.017, 0.017, 0.017);
      const a = d * 0.194;
      f.sweep(
        leather,
        [
          [a, 1.348, -0.122, 0.021],
          [a, 1.372, 0.025, 0.023],
          [d * 0.151, 1.302, 0.159, 0.028],
          [d * 0.112, 1.209, 0.197, 0.019],
        ],
        6,
      );
      f.rock(rim, d * 0.113, 1.218, 0.214, 0.023, 0.025, 0.017);
      if (portrait) {
        for (let k = 0; k < 3; k++)
          f.beam(
            k === 1 ? rim : bronze,
            [d * (0.136 + 0.007 * k), 1.281 - 0.017 * k, 0.19 + 0.009 * k],
            [d * (0.171 - 0.001 * k), 1.265 - 0.017 * k, 0.172 + 0.009 * k],
            0.007,
            0.003,
          );
      }
    }
    brooch(f, rim, guard ? 0x375264 : 0x772716, -0.116, 1.272, 0.187, 0.039);
    // Three pointed, leather-backed faulds emphasize the break at the
    // waist. Their skirt follows the existing moving coat in a stride.
    f.turn(
      Art.links(0x46505b),
      0,
      0,
      0,
      [
        [0.565, 0.234],
        [0.738, 0.226],
      ],
      0.782,
      14,
    );
    for (const d of both) {
      for (let k = 0; k < 2; k++) {
        const y = 0.704 + 0.101 * k,
          r = 0.252 - 0.027 * k;
        const p = (a, h, z) => [d * r * Math.sin(a), y + h, 0.79 * r * Math.cos(a) + z];
        const a = p(0.154, -0.02, 0.019),
          b = p(1.14, 0.01, 0.019),
          c = p(1.081, 0.124, 0.006),
          e = p(0.172, 0.113, 0.003);
        const m = p(0.661, 0.041, 0.027);
        const boundary = [a, p(0.661, -0.051, 0.024), b, c, p(0.661, 0.118, 0.014), e, a];
        for (let j = 0; j < boundary.length - 1; j++) {
          const side = [m, boundary[j], boundary[j + 1]];
          f.face(j % 2 ? under : plateColor, d > 0 ? side : side.reverse());
        }
        f.sweep(
          rim,
          [a, p(0.661, -0.051, 0.024), b].map((q) => [...q, 0.0045]),
          4,
        );
        f.rock(gold, ...m, 0.014, 0.014, 0.013);
      }
    }
  }
  function spaulders(f, i, d, portrait) {
    const rim = alloy(i === 0 ? 0xa78f6a : 0xb18656);
    const backing = alloy(0x252d34),
      face = i === 0 ? steel : alloy(0x50443e);
    const n = portrait ? 20 : 12;
    for (let k = 0; k < 3; k++) {
      const y = -0.159 + 0.058 * k,
        r = 0.112 + 0.013 * k;
      const panel = plate(
        f,
        k === 1 ? backing : face,
        k === 2
          ? [
              [y, r, 0.147, 0.017],
              [0.013, 0.129, 0.134, 0.009],
              [0.067, 0.094, 0.101],
              [0.089, 0.044, 0.057],
              [0.093, 0, 0],
            ]
          : [
              [y, r, r + 0.009, 0.021],
              [y + 0.014, r - 0.004, r + 0.006, 0.021],
              [y + 0.078, r - 0.012, r - 0.007, 0.017],
            ],
        n,
      );
      panel.edge(0, k === 1 ? bronze : rim, 0.0045);
      f.rock(rim, ...panel.point(1, d * 1.278, 0.002), 0.018, 0.023, 0.02);
      if (portrait) {
        for (const a of [0.298, 0.592, 2.274])
          f.rock(rim, ...panel.point(1, d * a, 0.002), 0.011, 0.011, 0.011);
        if (k === 2)
          for (let a = 0; a < 3; a++) {
            const t = d * (0.57 + a * 0.416);
            f.sweep(
              a === 1 ? rim : backing,
              [0, 1, 2, 3, 4].map((j) => [...panel.point(j, t, 0.002), 0.003]),
              5,
            );
          }
      }
    }
  }
  // Dock work calls for a short, split coat, the apothecary and the
  // tailor wear longer walking gowns, the baker has a heavy wool skirt.
  function tails(f, i, style, portrait) {
    const [, , , coat, trim, lining] = style;
    const skirt = i === 1,
      armor = i === 0 || i === 3;
    const cut = [0.618, 0.231, 0.464, 0.621, 0.517, 0.649][i];
    const w = [0.25, 0.276, 0.267, 0.25, 0.262, 0.253][i];
    const ratio = skirt ? 0.925 : armor ? 0.751 : 0.791;
    const pattern = [
      [cut, w - 0.002, 0.66],
      [cut + 0.034, w, 0.881],
      [cut + 0.072, w - 0.003, 1.115],
      ...(skirt
        ? [
            [0.438, 0.268, 1.267],
            [0.631, 0.251, 1.093],
          ]
        : cut < 0.5
          ? [[0.619, 0.26, 1.098]]
          : []),
      [0.769, 0.239, 0.687],
      [0.839, 0.218, 0.77],
      [0.913, 0.183, 0.337],
      [0.968, 0.166, 0.014],
    ];
    if (portrait) Art.visage.fabric(f, Art.pelt(coat), pattern, 0, 0, 0, 0, 0, 14, 0, ratio);
    else f.turn(coat, 0, 0, 0, pattern, ratio, 14);
    const hem = portrait ? 31 : 14;
    const path = (y, z, r) => {
      const line = [];
      for (let k = 0; k <= hem; k++) {
        const a = (tau * k) / hem;
        const t = w + 0.003 + 0.004 * Math.cos(7 * a);
        line.push([t * Math.sin(a), cut + y + 0.004 * Math.cos(7 * a), (t * ratio + z) * Math.cos(a), r]);
      }
      return line;
    };
    f.sweep(armor ? leather : lining, path(0.009, 0.004, 0.013), 5);
    f.sweep(armor ? bronze : trim, path(0.023, 0.003, 0.0047), 5);
    if (portrait && !armor) {
      for (const d of both) {
        const seam = [
          [d * 0.17, 0.942, 0.058, 0.004],
          [d * 0.204, 0.839, 0.072, 0.007],
          [d * 0.216, 0.775, 0.096, 0.006],
          [d * w * 0.92, cut + 0.082, w * 0.362, 0.004],
        ];
        f.sweep(lining, seam, 5);
      }
      f.sweep(lining, path(0.047, 0.004, 0.0031), 5);
    }
    if (skirt || armor) return;
    for (const d of both) {
      const top = [d * 0.017, 0.931, 0.156],
        bottom = [d * 0.053, cut + 0.029, w * ratio + 0.013];
      const mid = [d * 0.035, 0.761, 0.202];
      f.sweep(
        lining,
        [
          [...top, 0.012],
          [...mid, 0.016],
          [...bottom, 0.009],
        ],
        5,
      );
      for (let j = 0; j < (portrait ? 5 : 2); j++) {
        const t = (j + 0.55) / (portrait ? 5 : 2);
        const p = [top[0] + d * 0.02 * t, 0.93 - 0.162 * t, 0.166 + 0.052 * t];
        f.rock(bronze, ...p, 0.014, 0.017, 0.014);
      }
    }
  }
  function coatPocket(f, portrait) {
    // Round the lower corners away from the wrist. Fastener, seam
    // and belt loops are attached to the flap instead of hovering in front.
    for (const x of [-0.172, -0.213]) {
      f.beam(leather, [x, 0.951, 0.083], [x, 0.831, 0.135], 0.026, 0.019);
    }
    const x = -0.189,
      z = 0.155;
    f.box(saddle, x, 0.832, 0.106, 0.131, 0.126, 0.087);
    f.turn(
      saddle,
      x,
      0.786,
      0.116,
      [
        [-0.036, 0.039],
        [0, 0.063],
        [0.058, 0.068],
      ],
      0.614,
      9,
    );
    const flap = [
      [x - 0.07, 0.889, z],
      [x - 0.061, 0.827, z + 0.009],
      [x, 0.803, z + 0.016],
      [x + 0.061, 0.827, z + 0.009],
      [x + 0.07, 0.889, z],
    ];
    const cap = [x, 0.912, z - 0.068];
    f.face(leather, flap, [
      [0, 1],
      [0.1, 0.18],
      [0.5, 0],
      [0.9, 0.18],
      [1, 1],
    ]);
    f.face(leather, [flap[0], flap[4], cap]);
    f.rock(bronze, x, 0.831, z + 0.021, 0.031, 0.035, 0.018);
    f.rock(gold, x, 0.832, z + 0.028, 0.015, 0.019, 0.013);
    if (portrait)
      f.sweep(
        saddle,
        flap.map((p) => [...p, 0.0035]),
        5,
      );
  }
  function satchel(f, i, portrait) {
    const map = i === 5;
    const fabric = Art.hide(map ? 0x70462b : 0x513221);
    // A waxed field case with curved flap and a pair of worn buckles.
    f.box(fabric, 0, 1.067, -0.207, 0.361, 0.398, 0.186);
    f.turn(
      leather,
      0,
      0.876,
      -0.219,
      [
        [-0.038, 0.142],
        [0.003, 0.184],
        [0.036, 0.192],
      ],
      0.489,
      12,
    );
    f.turn(
      saddle,
      0,
      1.241,
      -0.219,
      [
        [-0.042, 0.191],
        [0.029, 0.189],
        [0.083, 0.161],
      ],
      0.536,
      12,
    );
    const seam = [
      [-0.182, 1.258, -0.296],
      [-0.163, 1.147, -0.311],
      [0, 1.113, -0.324],
      [0.163, 1.147, -0.311],
      [0.182, 1.258, -0.296],
    ];
    for (let k = 1; k < seam.length; k++) f.face(leather, [seam[k], seam[k - 1], [0, 1.297, -0.326]]);
    f.sweep(
      fabric,
      seam.map((p) => [...p, 0.012]),
      5,
    );
    for (const d of both) {
      const x = 0.104 * d;
      const strap = [
        [x, 0.86, -0.281, 0.018],
        [x, 0.976, -0.311, 0.021],
        [x, 1.149, -0.323, 0.021],
        [x, 1.254, -0.321, 0.019],
        [x, 1.308, -0.269, 0.016],
      ];
      f.sweep(leather, strap, 5);
      f.box(bronze, x, 1.074, -0.322, 0.054, 0.053, 0.017);
      f.box(fabric, x, 1.073, -0.337, 0.026, 0.034, 0.014);
      if (portrait) {
        f.box(gold, x, 1.081, -0.348, 0.048, 0.005, 0.014);
        for (let k = 0; k < 4; k++) f.rock(ink, x, 1.022 - k * 0.026, -0.331, 0.009, 0.009, 0.011);
        f.rod(bronze, 0.177 * d, 1.156, -0.298, 0.013, 0.041, 0.014);
        f.sweep(
          fabric,
          [
            [d * 0.19, 0.991, -0.225, 0.009],
            [d * 0.14, 1.278, -0.173, 0.016],
            [d * 0.12, 1.361, -0.084, 0.021],
          ],
          6,
        );
      }
    }
    if (map && portrait) {
      f.sweep(
        Art.pelt(0x23393d),
        [
          [-0.19, 0.993, -0.338, 0.04],
          [0, 0.979, -0.332, 0.038],
          [0.187, 0.993, -0.338, 0.036],
        ],
        12,
      );
      for (const d of both) f.hoop(bronze, d * 0.103, 0.987, -0.334, 0.043, 0.005, 0, pi * 0.5, 0, 12);
    }
  }
  function lapels(f, i, style, portrait) {
    const [, , , coat, trim, lining] = style;
    const herbal = i === 2,
      tailor = i === 4;
    const wool = Art.pelt(herbal ? 0x364938 : tailor ? 0x491e27 : 0x1c3239);
    const highlights = herbal ? 0x626144 : tailor ? 0x63333c : 0x345052;
    if (herbal) {
      // A split, pointed storm cowl covers the satchel straps.
      const wrap = plate(
        f,
        wool,
        [
          [1.272, 0.241, 0.197, 0.137, 0.082, 0.026],
          [1.297, 0.238, 0.191, 0.105, 0.071, 0.021],
          [1.356, 0.17, 0.152, 0.034, 0.031, 0.009],
          [1.406, 0.134, 0.109, 0.019, 0.022, 0.007],
        ],
        portrait ? 30 : 14,
      );
      wrap.edge(0, highlights, 0.0087);
      wrap.edge(1, lining, 0.0056);
      wrap.edge(3, trim, 0.0041);
      for (const d of both) {
        for (let j = 0; j < (portrait ? 5 : 2); j++) {
          const a = d * (0.194 + j * 0.226);
          const seam = [0, 1, 2, 3].map((k) => [...wrap.point(k, a * (1 - 0.023 * k), 0.003), 0.0021]);
          f.sweep(j % 2 ? lining : highlights, seam, 4);
        }
        const a = wrap.point(0, d * 0.32, 0.007);
        leaf(f, bronze, trim, a, wrap.point(2, d * 0.077, 0.006), 0.009);
      }
      // Tarnished bronze stems. The tips follow the two folded
      // sections of the hood instead of projecting through the chin.
      f.sweep(
        bronze,
        [
          [0, 1.174, 0.231, 0.003],
          [-0.038, 1.219, 0.214, 0.005],
          [-0.061, 1.273, 0.188, 0.004],
        ],
        5,
      );
      for (let j = 0; j < 4; j++) {
        const x = -0.019 - 0.011 * j,
          y = 1.194 + 0.019 * j,
          z = 0.226 - 0.0081 * j;
        const d = j % 2 ? 1 : -1;
        leaf(
          f,
          Art.lacquer(0x406e53),
          alloy(0x938354),
          [x, y, z],
          [x + 0.051 * d, y + 0.03, z - 0.014],
          0.011,
        );
      }
    } else if (tailor) {
      f.turn(
        wool,
        0,
        0,
        -0.017,
        [
          [1.206, 0.218],
          [1.303, 0.233],
          [1.37, 0.151],
          [1.407, 0.124],
        ],
        0.756,
        16,
      );
      for (const d of both) {
        const a = [d * 0.129, 1.411, 0.036],
          b = [d * 0.192, 1.327, 0.112],
          c = [d * 0.056, 1.119, 0.158],
          e = [d * 0.091, 1.308, 0.153],
          g = [d * 0.076, 1.236, 0.164];
        f.face(lining, [a, b, e]);
        f.face(wool, [b, c, e]);
        f.face(highlights, [a, e, g]);
        f.sweep(
          highlights,
          [
            [...a, 0.013],
            [...e, 0.016],
            [...c, 0.009],
          ],
          5,
        );
        f.sweep(
          Art.pelt(0xa49375),
          [
            [d * 0.074, 1.396, 0.093, 0.019],
            [d * 0.063, 1.322, 0.155, 0.036],
            [d * 0.039, 1.263, 0.183, 0.028],
            [d * 0.016, 1.222, 0.174, 0.017],
          ],
          6,
        );
      }
      brooch(f, bronze, 0x682626, 0, 1.215, 0.201, 0.041);
      if (portrait) {
        // A steel needle and two differently wound spools in the loop.
        for (const d of both) {
          const x = d * 0.041;
          f.rod(d < 0 ? 0x744224 : 0x93383a, x, 0.852, 0.17, 0.056, 0.086, 0.054, 0, 0, 0.139 * d);
          for (const h of [-0.042, 0.042])
            f.rod(bronze, x - h * 0.139 * d, 0.852 + h, 0.17, 0.063, 0.009, 0.063, 0, 0, 0.139 * d);
        }
        f.beam(steel, [0.022, 0.834, 0.208], [0.051, 0.97, 0.242], 0.006);
      }
    } else {
      // Storm leather collar, raised behind the ear. The navigation
      // rose and the spyglass remain the only polished surfaces here.
      const coatEdge = plate(
        f,
        Art.hide(0x203536),
        [
          [1.239, 0.222, 0.176, 0.093, 0.036],
          [1.303, 0.246, 0.181, 0.064, 0.035],
          [1.371, 0.206, 0.152, 0.056, -0.042],
          [1.405, 0.203, 0.15, 0.064, -0.057],
        ],
        portrait ? 28 : 14,
      );
      coatEdge.edge(1, lining, 0.009);
      coatEdge.edge(3, leather, 0.009);
      f.sweep(
        0x967647,
        [
          [-0.179, 1.33, 0.087, 0.021],
          [-0.094, 1.293, 0.151, 0.022],
          [0.044, 1.321, 0.149, 0.018],
          [0.179, 1.351, 0.056, 0.013],
        ],
        7,
      );
    }
  }
  function torso(i, style = styles[i], portrait = false) {
    const [skin, hair, shine, coat, trim, lining] = style;
    const armor = i === 0 || i === 3;
    const f = new Form(),
      base = armor ? steel : i === 1 ? 0x98613a : coat;
    f.turn(
      base,
      0,
      0,
      0,
      [
        [0.704, 0.208],
        [0.803, 0.197],
        [0.912, 0.156],
        [1.067, 0.153],
        [1.235, 0.224],
        [1.308, 0.217],
        [1.338, 0.174],
        [1.385, 0.085],
      ],
      0.728,
      14,
    );
    f.turn(
      skin,
      0,
      0,
      0,
      [
        [1.311, 0.123],
        [1.368, 0.096],
        [1.446, 0.079],
        [1.535, 0.087],
      ],
      0.942,
      14,
    );
    tails(f, i, style, portrait);
    for (const d of both) {
      if (i === 1 || armor) continue;
      // Fitted lapels taper from the shoulder to the belt.
      f.sweep(lining, [
        [d * 0.211, 1.302, 0.06, 0.022],
        [d * 0.164, 1.268, 0.116, 0.027],
        [d * 0.089, 1.167, 0.161, 0.032],
        [d * 0.019, 1.06, 0.129, 0.024],
        [d * 0.014, 0.936, 0.125, 0.013],
      ]);
      for (let j = 0; j < 3; j++)
        f.rock(gold, d * (0.028 + 0.022 * j), 1.079 + j * 0.056, 0.16, 0.025, 0.025, 0.022);
    }
    if (armor) {
      watchcoat(f, i, portrait);
      // Slung sword and bronze scabbard mouth.
      f.beam(leather, [0.225, 1.008, 0.008], [0.23, 0.441, -0.392], 0.084, 0.061);
      f.beam(gold, [0.213, 0.51, -0.349], [0.23, 0.424, -0.394], 0.091, 0.064);
      f.beam(saddle, [0.222, 0.964, -0.028], [0.219, 1.114, 0.093], 0.047, 0.051, true);
      f.rock(gold, 0.219, 1.119, 0.1, 0.072, 0.067, 0.073);
      f.beam(bronze, [0.22, 0.897, 0.094], [0.218, 1.051, -0.114], 0.044);
    }
    if (i === 1) {
      // Linen straps run from the back seam to the bib.
      // The close apron carries fitted leather loops and buttonholes.
      if (!portrait) for (const d of both)
        f.beam(paper, [0.148 * d, 1.36, 0.063], [0.114 * d, 1.21, 0.184], 0.038, 0.02);
      apron(f, portrait);
    } else if (!armor) {
      f.turn(
        lining,
        0,
        0,
        -0.054,
        [
          [1.159, 0.227],
          [1.294, 0.239],
          [1.379, 0.131],
          [1.396, 0.111],
        ],
        0.718,
        12,
      );
      lapels(f, i, style, portrait);
      f.beam(leather, [-0.204, 1.334, 0.126], [0.172, 0.954, 0.132], 0.091, 0.062);
      for (const d of both)
        f.beam(
          saddle,
          [-0.179 + d * 0.029, 1.334 + d * 0.029, 0.161],
          [0.18 + d * 0.029, 0.964 + d * 0.029, 0.161],
          0.007,
        );
      brooch(f, bronze, i === 5 ? 0x397d76 : i === 4 ? 0x894431 : 0x96743b, -0.147, 1.296, 0.176, 0.04);
      if (i === 5) {
        f.hoop(pearl, 0, 1.203, 0.228, 0.069, 0.007);
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          leaf(
            f,
            pearl,
            bronze,
            [0, 1.203, 0.23],
            [Math.sin(a) * 0.078, 1.203 + Math.cos(a) * 0.078, 0.232],
            0.013,
          );
        }
        f.rock(lit(0xffd47e), 0, 1.203, 0.249, 0.027, 0.027, 0.027);
      }
    }
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [0.886, 0.201],
        [0.963, 0.196],
      ],
      0.832,
      16,
    );
    if (i !== 1) {
      f.box(bronze, 0, 0.926, 0.189, 0.116, 0.092, 0.045);
      f.box(leather, 0, 0.926, 0.214, 0.085, 0.068, 0.014);
      f.beam(gold, [0, 0.926, 0.228], [0.053, 0.926, 0.218], 0.014);
    }
    coatPocket(f, portrait);
    if (i === 1 || i === 3)
      (portrait ? Art.visage.plait : braid)(
        f,
        [i === 1 ? 0.138 : -0.143, 1.492, -0.114],
        hair,
        shine,
        i === 1 ? 1 : -1,
      );
    if (i === 2 || i === 5) {
      satchel(f, i, portrait);
      for (let j = 0; j < 3; j++) {
        const y = 1.328 + j * 0.084;
        const x = (j - 1) * 0.096;
        if (i === 2 && j > 0) {
          for (let k = 0; k < 3; k++) {
            const a = [x, 1.203, -0.247],
              b = [x - 0.09 + k * 0.088, y + k * 0.047, -0.328];
            f.beam(0x698243, a, b, 0.018);
            for (let z = 0; z < 5; z++) {
              const h = (z + 1) / 5;
              const p = [x + (b[0] - x) * h, 1.203 + (b[1] - a[1]) * h, -0.248 - 0.08 * h];
              if (z > 2) f.rock(0xbf8dde, ...p, 0.042, 0.078, 0.033);
              else
                leaf(
                  f,
                  0x8c9e53,
                  0x57713a,
                  p,
                  [p[0] + (z % 2 ? 0.056 : -0.056), p[1] + 0.051, p[2] - 0.031],
                  0.024,
                );
            }
          }
        } else {
          const twist = (j - 1) * -0.14;
          f.rod(paper, x, y - 0.08, -0.238, 0.104, 0.301, 0.111, 0, 0, twist);
          f.rod(saddle, x - 0.04 * twist, y - 0.032, -0.238, 0.109, 0.018, 0.119, 0, 0, twist);
          f.rod(0x915e36, x - 0.15 * twist, y + 0.071, -0.238, 0.064, 0.009, 0.067, 0, 0, twist);
        }
      }
      if (i === 2)
        for (const d of both) {
          f.turn(
            d < 0 ? 0x258069 : 0x8946a1,
            0.196 * d,
            0.811,
            0.163,
            [
              [-0.061, 0.014],
              [-0.031, 0.048],
              [0.019, 0.043],
              [0.038, 0.021],
              [0.062, 0.018],
            ],
            1,
            8,
          );
          f.rod(gold, 0.196 * d, 0.865, 0.163, 0.058, 0.021, 0.057);
        }
    } else if (i === 4) {
      for (const d of both) {
        f.beam(trim, [d * 0.167, 1.31, 0.178], [d * 0.152, 0.766, 0.201], 0.061, 0.014);
        for (let j = 0; j < 22; j++)
          f.box(
            ink,
            d * (0.166 - j * 0.000625),
            1.297 - j * 0.024,
            0.19 + j * 0.001,
            j % 4 ? 0.021 : 0.044,
            0.005,
            0.005,
          );
      }
      chain(f, gold, [0.04, 0.932, 0.199], [0.218, 0.912, 0.104], 0.128, 0.007, 11);
      for (let j = 0; j < 5; j++) {
        const x = 0.096 + 0.014 * j;
        f.beam(steel, [0.101, 1.071, 0.168], [x, 1.144, 0.208], 0.004);
        f.rock(j % 2 ? pearl : coat, x, 1.147, 0.208, 0.016, 0.017, 0.016);
      }
    } else if (armor) {
      // Gold-edged split mantle lies outside the breastplate at the back.
      for (const d of both) {
        const a = [d * 0.226, 1.287, -0.087],
          b = [d * 0.235, 0.483, -0.288],
          c = [d * 0.017, 0.517, -0.242],
          q = [0, 1.36, -0.151];
        f.face(coat, [a, b, c, q]);
        f.face(coat, [q, c, b, a]);
        f.beam(gold, b, c, 0.027);
        f.beam(lining, b, a, 0.017);
        leaf(f, bronze, gold, [0, 0.742, -0.239], [d * 0.13, 1.073, -0.222], 0.023);
      }
    }
    return f;
  }
  function arm(i, d, parent, style = styles[i], portrait = false, walking = false) {
    const [skin, , , coat, trim, lining] = style,
      guard = i === 0 || i === 3;
    const f = new Form(),
      lower = new Form();
    const base = i === 1 ? 0xb19267 : coat;
    f.beam(base, [0, 0.011, 0], [0.051 * d, -0.32, 0], 0.141, 0.138, true);
    if (portrait) Art.visage.sleeve(f, i, d, style, base);
    else
      f.turn(
        base,
        0,
        0,
        0,
        [
          [-0.199, 0.083],
          [-0.128, 0.109],
          [-0.048, 0.111],
          [0.035, 0.093],
          [0.073, 0.044],
          [0.081, 0],
        ],
        0.974,
        10,
        0,
        0,
        0.158 * d,
      );
    if (guard) spaulders(f, i, d, portrait);
    f.rod(trim, 0.035 * d, -0.192, 0, 0.172, 0.021, 0.173);
    lower.turn(
      guard ? steel : i === 1 ? skin : base,
      0,
      0,
      0,
      [
        [-0.244, 0.053],
        [-0.133, 0.063],
        [-0.055, 0.069],
        [0, 0.076],
        [0.051, 0.038],
      ],
      1,
      9,
    );
    for (const y of [-0.203, -0.056]) {
      lower.rod(guard ? bronze : leather, 0, y, 0, 0.141, 0.035, 0.145);
      lower.rod(trim, 0, y + 0.018, 0, 0.143, 0.009, 0.146);
    }
    const palm = i === 1 || i === 4 || i === 5 ? skin : leather;
    if (walking && portrait) Art.streetcraft.fingers(lower, i, d, palm);
    else {
      lower.orb(palm, 0, -0.29, 0.012, 0.106, 0.128, 0.142);
      lower.rock(palm, -0.039 * d, -0.29, 0.073, 0.047, 0.083, 0.056);
      for (let j = 0; j < 4; j++)
        lower.rod(palm, -0.016 * d, -0.336, -0.032 + j * 0.03, 0.045, 0.06, 0.036, 0.32, 0, -0.361 * d);
    }
    if (i === 0 && d === -1) {
      lower.beam(saddle, [0, walking ? -0.946 : -1.084, -0.097], [0, 0.843, 0.172], 0.036, 0.046, true);
      leaf(lower, steel, pearl, [0, 0.782, 0.16], [0, 1.069, 0.222], 0.047);
      for (const h of [0.731, 0.806, -0.218, -0.409])
        lower.rod(bronze, 0, h, 0.047 + 0.14 * h, 0.053, 0.04, 0.051, 0.14);
      const stream = [
        [-0.004, 0.775, 0.146],
        [-0.004, 0.623, 0.135],
        [-0.071, 0.572, 0.027],
        [-0.06, 0.699, 0.011],
      ];
      lower.face(coat, stream);
      lower.face(coat, stream.slice().reverse());
      for (const end of [
        [-0.139, 0.515, -0.139],
        [-0.149, 0.635, -0.116],
      ]) {
        lower.face(lining, [stream[2], end, stream[3]]);
        lower.beam(saddle, stream[2], end, 0.007);
      }
      lower.sweep(
        bronze,
        [
          [0, 0.613, 0.132, 0.004],
          [-0.074, 0.57, 0.026, 0.004],
          [-0.139, 0.512, -0.14, 0.003],
        ],
        5,
      );
    }
    if (i === 5 && d === 1) {
      lower.rod(saddle, 0, -0.312, 0.098, 0.067, 0.315, 0.064, pi / 2);
      lower.rod(bronze, 0, -0.312, 0.28, 0.077, 0.167, 0.081, pi / 2);
      for (let j = 0; j < 3; j++) lower.rod(gold, 0, -0.312, 0.23 + j * 0.061, 0.084, 0.018, 0.088, pi / 2);
      lower.rod(Art.lacquer(0x25495c), 0, -0.312, 0.373, 0.063, 0.008, 0.067, pi / 2);
    }
    const width = cuts[i][4];
    cut(f, width, 1.092, width * 1.054);
    cut(lower, 0.783, 1.109, 0.818);
    const arm = mount(parent, f, d * cuts[i][0], shoulder(i), 0);
    const hand = mount(arm, lower, d * 0.049 * width, -0.324, 0);
    arm.name = d < 0 ? "left-upper-arm" : "right-upper-arm";
    return { arm, hand };
  }
  function leg(i, d, parent) {
    const f = new Form(),
      shin = new Form();
    f.rod(0x39303a, 0, -0.172, 0, 0.159, 0.392, 0.165);
    shin.rock(0x493438, 0, 0.006, 0, 0.167, 0.192, 0.174);
    shin.turn(
      leather,
      0,
      -0.02,
      0,
      [
        [-0.294, 0.056],
        [-0.194, 0.068],
        [-0.128, 0.078],
        [-0.045, 0.082],
        [-0.025, 0.092],
        [0.021, 0.084],
      ],
      1,
      9,
    );
    shin.rod(saddle, 0, -0.052, 0, 0.184, 0.078, 0.177);
    shin.rod(gold, 0, -0.028, 0, 0.185, 0.011, 0.179);
    shin.box(gold, 0.082 * d, -0.06, 0, 0.027, 0.029, 0.048);
    shin.orb(leather, 0, -0.338, 0.055, 0.16, 0.127, 0.268);
    shin.box(black, 0, -0.39, 0.052, 0.146, 0.041, 0.26);
    shin.box(saddle, 0, -0.302, 0.036, 0.156, 0.029, 0.106, 0.378);
    const thigh = mount(parent, cut(f, 0.826, 1.124, 0.893), d * 0.089, 0.89, 0);
    const boot = mount(thigh, cut(shin, 0.769, 1.125, 0.951), 0, -0.438, 0);
    return { thigh, boot };
  }
  // Travellers on the north road kneel beside a wreck before boarding.
  // Fold their tabard over the leading thigh and bunch the hem instead
  // of pushing a rigid shin or the pavement through the cloth.
  function kneelingSkirt(g, body, legs) {
    const tails = [];
    for (const { p, n, joint } of g.userData.hitSurface.parts) {
      if (joint !== body) continue;
      const rows = [];
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        if (y > 1.013 || z < -0.33) continue;
        const panel = Math.max(0, Math.min(1, 0.57 + x * 3.4 + z * 3.4));
        const front = panel * Math.max(0, Math.min(1, 0.61 + z * 3.71));
        const fall = Math.max(0, Math.min(1, (1.013 - y) / 0.221));
        rows.push(j, y - 0.89, z, n[j + 1], n[j + 2], front * fall, Math.max(0, 0.45 - y));
      }
      if (rows.length) tails.push({ p, n, rows: new Float32Array(rows) });
    }
    return (amount) => {
      const pitch = amount > 0 ? -legs[1].thigh.rotation.x + body.rotation.x * amount : 0;
      for (const { p, n, rows: r } of tails) {
        for (let k = 0; k < r.length; k += 7) {
          const j = r[k],
            y = r[k + 1] + 0.83 * amount * r[k + 6],
            z = r[k + 2];
          const a = r[k + 5] * pitch,
            c = Math.cos(a),
            s = Math.sin(a);
          p[j + 1] = 0.89 + c * y + s * z;
          p[j + 2] = c * z - s * y;
          n[j + 1] = c * r[k + 3] + s * r[k + 4];
          n[j + 2] = c * r[k + 4] - s * r[k + 3];
        }
      }
    };
  }
  function neighbor(i, style = styles[i], portrait = false, walking = false) {
    const g = new T.Group(),
      hips = new T.Group();
    const features = {
      eyes: new Form(),
      mouth: new Form(),
      chin: new Form(),
      portrait,
      brows: portrait ? new Form() : null,
    };
    const chest = torso(i, style, portrait);
    if (portrait) Art.visage.tailoring(chest, i, style);
    const body = mount(hips, fit(chest, i)),
      head = mount(body, face(i, style, -1, features));
    placeHead(head, i);
    const eyes = mount(head, features.eyes),
      mouth = mount(head, features.mouth),
      chin = mount(head, features.chin);
    const brow = [0.008, 0.011, 0.009, 0.01, 0.017, 0.009][i];
    const brows = portrait ? mount(head, features.brows) : null;
    g.userData.expression = { head, eyes, mouth, chin, brows };
    g.userData.gaze = collar(i) + 0.024;
    const arms = both.map((d) => arm(i, d, body, style, portrait, walking));
    const feet = walking ? Art.streetcraft.walker(g, i, !portrait) : null;
    const legs = feet ? [] : both.map((d) => leg(i, d, hips));
    g.add(hips);
    if (!portrait) g.add(Art.shadow(1.164, 0.892, 0.922));
    const size = style[7];
    g.scale.set(size * Math.max(0.96, Math.min(1.026, style[8])), size, size);
    const skin = Art.articulate(g, false);
    const cloth = feet && Art.streetcraft.drape(g, body, feet.legs);
    let fold = null;
    g.userData.coat = body;
    g.userData.neighbor = i;
    const waist = new T.Vector3(0, hip, 0);
    g.userData.stride = (time, phase, strength = 1, look = 0, greet = 0, rests = 0, kneel = 0) => {
      // Keep the eyelid axis level with each character's own brow.
      const speak = g.userData.speak;
      const clock = (time + i * 0.783) % (3.14 + i * 0.203);
      const shut = Math.max(0.092, Math.min(1, Math.abs(clock - 0.127) * 10.9));
      eyes.scale.y = shut;
      eyes.position.y = brow * (1 - shut);
      const volume = speak?.open || 0;
      if (brows) {
        brows.position.y = 0.0073 * (speak?.emphasis || 0) - 0.0021 * (1 - shut);
        brows.rotation.z = (speak?.tilt || 0) * 0.19;
        eyes.position.x = 0.0018 * Math.sin(2.11 * time + i) * Math.cos(3 * time);
      }
      mouth.scale.y = 1 + volume * 1.45;
      mouth.position.y = 0.081 * (mouth.scale.y - 1) - 0.0037 * volume;
      chin.position.y = -volume * (portrait ? 0.0069 : 0.009);
      const step = Math.sin(phase) * strength * stepReach[i];
      hips.position.y = (Math.abs(step) * 0.028 - 0.027) * strength + 0.013;
      if (kneel && !feet) hips.position.y -= 0.389 * kneel;
      body.rotation.y = -step * 0.122 + Math.sin(time * 0.81 + i) * 0.047;
      body.rotation.z = Math.cos(phase) * 0.037 * strength;
      body.rotation.x = 0.017 * Math.sin(time * 2.74 + i) + 0.047 * strength + (i === 4 ? 0.049 : 0);
      head.rotation.y = 0.51 * look + Math.sin(time * 1.27 + i) * 0.124 + step * 0.049;
      head.rotation.x =
        -0.054 + Math.sin(phase * 2) * 0.017 * strength - greet * 0.079 + Math.sin(time * 1.98) * 0.04;
      feet?.(hips, phase, strength);
      for (let j = 0; j < 2; j++) {
        const d = both[j],
          { arm, hand } = arms[j],
          { thigh, boot } = legs[j] || {},
          carry = !j && i === 0;
        const wave = j === (i === 5 && (walking || kneel) ? 0 : 1) ? greet : 0;
        const bend = Math.max(0, Math.cos(phase) * d) * strength;
        if (!feet) {
          thigh.rotation.x = -step * 0.437 * d - 0.262 * bend;
          boot.rotation.x = bend * 0.559 + 0.104 * strength;
        }
        arm.rotation.x = carry
          ? -0.158
          : step * 0.318 * d - 0.038 - wave * (0.596 + Math.cos(7 * time) * 0.085);
        arm.rotation.z = d * (0.037 + wave * 0.386);
        hand.rotation.x = carry ? 0.294 : -0.211 - wave * 1.489 - (i === 5 && j ? 0.515 : 0);
        hand.rotation.z = wave * Math.sin(7 * time) * 0.229;
        if (wave && walking && !speak) {
          // The watch captain salutes with a free hand. The harbour
          // officer acknowledges orders at her breastplate. The tailor
          // adjusts his spectacles, the apothecary bows, the navigator keeps her
          // glass clear of her face and greets with the other hand.
          const bow = i === 2 || i === 3;
          if (i === 0 || i === 4 || bow) {
            const w = wave * wave * (3 - 2 * wave);
            const elbow = bow ? (i === 2 ? -0.183 : -0.358) : i === 0 ? -1.516 : -1.356;
            const turn = bow ? -2.348 : i === 0 ? -2.321 : -2.387;
            arm.rotation.x += (elbow - arm.rotation.x) * w;
            arm.rotation.z += ((bow ? 0.193 : i === 0 ? 0.205 : 0.337) - arm.rotation.z) * w;
            hand.rotation.x += (turn - hand.rotation.x) * w;
            hand.rotation.z += ((bow ? -0.731 : i === 0 ? -0.301 : -0.337) - hand.rotation.z) * w;
            if (bow || i === 4) {
              const pressure = 0.079 + 0.041 * Math.sin(4.17 * time);
              body.rotation.x += pressure * w;
              head.rotation.x += (pressure + 0.116) * w;
            }
          }
        }
        if (kneel && !feet) {
          // One knee on the ground, other boot staying under the raised knee.
          // Keep the leg bend in step with the lowering of the hips.
          const pitch = j ? 0 : Math.acos(1 - 1.241 * kneel);
          const c = Math.cos(pitch),
            s = Math.sin(pitch);
          // The leather toe of the rolled boot becomes the support
          // before the heel of the other shoe settles.
          const reach = Math.max(
            (0.39 + 0.0205) * 1.125 * c + (0.052 + 0.13) * 0.951 * s,
            0.338 * 1.125 * c + (0.055 + 0.134) * 0.951 * s,
          );
          const thighAngle = Math.acos(
            Math.min(1, Math.max(0, (hips.position.y + thigh.position.y - reach) / -boot.position.y)),
          );
          thigh.rotation.x = -thighAngle;
          boot.rotation.x = pitch + thighAngle;
          arm.rotation.x -= kneel * (i === 5 && j ? 0.11 : wave ? 0.633 : 0.39);
          hand.rotation.x -= kneel * (i === 5 && j ? 0.079 : wave ? 0.336 : 1.13);
        }
        if (rests) {
          arm.rotation.x -= 0.318 * rests;
          arm.rotation.z -= d * 0.338 * rests;
          hand.rotation.x -= 0.737 * rests;
          hand.rotation.z -= d * 0.279 * rests;
        }
      }
      if (speak) {
        const { nod, tilt, emphasis, armLift } = speak;
        head.rotation.x += nod;
        head.rotation.z = tilt;
        body.rotation.y += emphasis * 0.095;
        body.rotation.x += nod * 0.24;
        const gesture = arms[1];
        gesture.arm.rotation.x -= armLift * (i === 5 ? 0.18 : 0.314);
        gesture.arm.rotation.z += armLift * 0.19;
        gesture.hand.rotation.x -= armLift * (i === 5 ? 0.42 : 0.89);
        gesture.hand.rotation.z -= emphasis * 0.169;
      } else head.rotation.z = 0;
      if (kneel) {
        if (!feet && !fold) fold = kneelingSkirt(g, body, legs);
        body.rotation.x += 0.124 * kneel;
        head.rotation.x += 0.164 * kneel;
      }
      if (rests) {
        head.rotation.x += 0.311 * rests;
        body.rotation.x += 0.113 * rests;
      }
      // Turn about the pelvis so the coat follows the stepping hip
      // through a greeting, a glance over one shoulder or a kneel.
      body.position.copy(waist).applyQuaternion(body.quaternion).multiplyScalar(-1).add(waist);
      cloth?.();
      if (fold) {
        fold(kneel);
        if (!kneel) fold = null;
      }
      skin();
    };
    g.userData.stride(0, 0, 0);
    if (portrait) Art.visage.occlude(g);
    return g;
  }
  return Object.assign(neighbor, { face, leg, cut, fit, placeHead, cuts, collar, shoulder, hip, stepReach });
})();
