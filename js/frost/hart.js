"use strict";
// 赤麋. One articulated draw, including the bridle and all four legs.
// Optional trophies clip to the existing bones, one static draw per piece.
// The mount owns neither movement nor rewards. World-space stance points
// and the saddle pose live only as long as this particular ride.
Art.hart = (() => {
  const { T, Form, pelt, hide, horn, alloy, chased, lacquer, tau, pi } = Art;
  const { sin, cos, atan2, hypot, max, min, floor, abs, sqrt, exp } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const soft = (x) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };
  const damp = (a, b, k, t) => mix(a, b, 1 - exp(-k * t));
  const fract = (x) => x - floor(x);
  const wrap = (x) => atan2(sin(x), cos(x));
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const sides = [-1, 1],
    rigs = new WeakMap();
  const brass = alloy(0xd3974a),
    gold = chased(0xf7ca75),
    bronze = chased(0x955126),
    verde = lacquer(0x128986);
  const leather = hide(0x603321),
    edging = hide(0xae6734),
    dark = hide(0x2b1716),
    cord = hide(0xd7a66a);
  const wool = pelt(0x183e43),
    rug = pelt(0x206266),
    wine = pelt(0x812c28),
    flax = pelt(0xe3bb77);
  const ruff = pelt(0x683024),
    claret = pelt(0x813e23),
    velvet = pelt(0xbd6935),
    milk = pelt(0xf5d59e),
    shade = pelt(0x362425);
  const keratin = horn(0x422f28),
    hoof = horn(0x2a2020),
    ivory = horn(0xf2d092);
  const pigment = pelt(0xffffff),
    bone = horn(0xffffff);
  const height = 1.125;
  function node(parent, name, x = 0, y = 0, z = 0) {
    const a = new T.Group();
    a.name = name;
    a.position.set(x, y, z);
    parent.add(a);
    return a;
  }
  function bake(parent, f, name = "", pattern = "") {
    const m = f.bake();
    m.name = name;
    if (pattern) m.userData.hartPattern = pattern;
    parent.add(m);
    return m;
  }
  // A section carries the centre, the two radii and the local coat colour.
  // Transport its axes along the bone, allowing the grain to follow a
  // curved neck or antler without flipping at the most vertical section.
  function skin(f, paint, rows, n = 10, options = {}) {
    const ring = n + 1,
      basis = options.axis?.clone() || vec(1),
      pts = [],
      tints = [],
      lengths = [],
      v0 = vec(),
      v1 = vec();
    const centers = rows.map((row) => vec().fromArray(row));
    const b = f.start(paint),
      base = b.p.length / 3,
      span = rows.length - 1;
    let length = 0;
    for (let i = 0; i <= span; i++) {
      const row = rows[i],
        v = centers[i];
      const axis = v0.subVectors(centers[min(i + 1, span)], centers[max(i - 1, 0)]).normalize();
      const depth = options.fixed ? options.fixed : v1.crossVectors(axis, basis).normalize();
      if (!options.fixed) basis.crossVectors(depth, axis).normalize();
      if (i) length += v.distanceTo(centers[i - 1]);
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n,
          x = cos(a),
          y = sin(a);
        const p = v
          .clone()
          .addScaledVector(basis, row[3] * x)
          .addScaledVector(depth, (row[4] ?? row[3]) * y);
        const tint = new T.Color(row[5] ?? 0xffffff);
        if (options.tint) options.tint(tint, p, x, y, i);
        pts.push(p);
        tints.push(tint);
        lengths.push(length);
      }
    }
    const longitudinal = vec(),
      lateral = vec(),
      normal = vec();
    for (let i = 0; i <= span; i++)
      for (let j = 0; j <= n; j++) {
        const k = n * i + (j % n),
          from = pts[max(0, i - 1) * n + (j % n)],
          to = pts[min(i + 1, span) * n + (j % n)];
        lateral.subVectors(pts[i * n + ((j + 1) % n)], pts[i * n + ((j + n - 1) % n)]);
        normal.crossVectors(lateral, longitudinal.subVectors(to, from)).normalize();
        f.vertex(
          b,
          pts[k],
          normal,
          (j * (options.u ?? 1)) / n,
          lengths[k] * (options.v ?? 2.4),
          0.87 + 0.13 * normal.y,
        );
        const at = b.c.length;
        const c = tints[k];
        b.c[at - 3] *= c.r;
        b.c[at - 2] *= c.g;
        b.c[at - 1] *= c.b;
        if (i && j) {
          const a = base + i * ring + j;
          b.idx.push(a - ring - 1, a - ring, a, a - ring - 1, a, a - 1);
        }
      }
  }
  const along = vec(0, 1, 0);
  function ring(f, paint, x, y, z, r, tube = 0.008, axis = "x") {
    const path = [];
    for (let j = 0; j <= 14; j++) {
      const a = (tau * j) / 14,
        s = sin(a) * r,
        c = cos(a) * r;
      path.push(axis === "x" ? [x, y + s, z + c, tube] : [x + s, y + c, z, tube]);
    }
    f.sweep(paint, path, 6);
  }
  // A leather band with separate welts along its two exposed edges.
  function strap(f, rows, paint = leather, width = 0.043) {
    const edge = (i, s) => rows[i].map((q, k) => q + s * width * (k === 1 ? 0.5 : 0));
    for (let i = 1; i < rows.length; i++)
      f.face(paint, [edge(i - 1, -1), edge(i, -1), edge(i, 1), edge(i - 1, 1)]);
    for (const s of sides)
      f.sweep(
        edging,
        rows.map((p, i) => [...edge(i, s), 0.004]),
        5,
      );
  }
  function torso(body) {
    const f = new Form();
    const buff = new T.Color(0xeec68c),
      chest = new T.Color(0x50251f);
    skin(
      f,
      pigment,
      [
        [0, 1.088, -1.031, 0.012, 0.035, 0x774129],
        [0, 1.064, -0.987, 0.137, 0.173, 0x9e4b2b],
        [0, 1.058, -0.897, 0.252, 0.258, 0xc46c36],
        [0, 1.068, -0.783, 0.291, 0.302, 0xb35b2f],
        [0, 1.055, -0.629, 0.296, 0.322, 0xb55b30],
        [0, 1.046, -0.478, 0.265, 0.307, 0xb65928],
        [0, 1.041, -0.312, 0.248, 0.293, 0xbb5d2f],
        [0, 1.008, -0.179, 0.254, 0.309, 0xc06430],
        [0, 0.992, -0.024, 0.264, 0.338, 0xc66b32],
        [0, 1.006, 0.164, 0.283, 0.365, 0xbc5e32],
        [0, 1.025, 0.355, 0.288, 0.379, 0x994424],
        [0, 1.046, 0.545, 0.298, 0.398, 0x863d23],
        [0, 1.056, 0.685, 0.281, 0.396, 0x763722],
        [0, 1.067, 0.792, 0.251, 0.347, 0x622f21],
        [0, 1.05, 0.908, 0.192, 0.252, 0x51261f],
        [0, 1.034, 0.977, 0.088, 0.152, 0x48241c],
        [0, 1.031, 0.998, 0.007, 0.031, 0x48231c],
      ],
      24,
      {
        fixed: along,
        u: 4,
        v: 1.65,
        tint(c, p, x, y) {
          const haunch =
            soft((-p.z - 0.857 + (0.035 - y * 0.094) * abs(x)) / 0.143) * soft((1.268 - p.y) / 0.142);
          const belly = soft((-y - 0.62) / 0.36) * soft((0.49 - p.z) * 2.67);
          c.lerp(buff, 0.86 * max(haunch, belly)).lerp(chest, 0.47 * soft((y - 0.815) / 0.18));
        },
      },
    );
    for (const d of sides) {
      f.sweep(
        claret,
        [
          [0.178 * d, 1.301, -0.755, 0.009],
          [0.23 * d, 1.198, -0.884, 0.017],
          [0.205 * d, 1.123, -0.943, 0.012],
          [0.168 * d, 1.011, -0.976, 0.002],
        ],
        6,
      );
      for (let k = 0; k < 7; k++) {
        const x = d * (0.023 + 0.021 * k),
          y = 0.816 + 0.071 * cos(k * 0.775),
          z = 0.921 - 0.017 * k;
        f.sweep(
          k % 3 ? ruff : shade,
          [
            [x, y + 0.196, z, 0.056],
            [x, y + 0.05, z - 0.019, 0.034],
            [x * 0.92, y - 0.014, z - 0.085, 0.0015],
          ],
          6,
        );
      }
    }
    bake(body, f, "赤褐背毛与浅臀斑", "rump");
    const tail = node(body, "短尾", 0, 1.249, -0.949),
      brush = new Form();
    skin(
      brush,
      pigment,
      [
        [0, 0.01, 0.016, 0.038, 0.042, 0x683520],
        [0, -0.06, -0.058, 0.061, 0.054, 0xc26d36],
        [0, -0.128, -0.076, 0.048, 0.039, 0xe7c084],
        [0, -0.198, -0.07, 0.004, 0.006, 0xe9c082],
      ],
      9,
    );
    bake(tail, brush);
    return tail;
  }

  // Curved, lined saddlecloth. The shield-shaped fall on the haunch
  // is woven through the same surface as the stripes and piping.
  function saddle(body) {
    const f = new Form();
    const stirrups = [];
    for (const d of sides) {
      const cloth = (u, v, lap = 0) => {
        const a = 0.16 + 1.59 * v;
        const z = -0.562 + 0.909 * u + 0.063 * sin(pi * u) * v;
        const fall = 0.34 + 0.132 * (1 - abs(u * 2 - 1)) + 0.108 * max(0, 1 - abs(4 * u - 0.8));
        const radius = 0.274 + 0.04 * u + 0.018 * v + 0.026 * max(0, 0.57 - u);
        return [d * (sin(a) * radius + lap), 1.408 + 0.026 * u - (1 - cos(a)) * fall, z];
      };
      const steps = [0, 0.032, 0.085, 0.146, 0.2, 0.33, 0.442, 0.5, 0.62, 0.77, 0.884, 0.935, 0.968, 1],
        bands = [0, 0.16, 0.29, 0.43, 0.59, 0.71, 0.78, 0.807, 0.859, 0.901, 0.93, 0.965, 1];
      for (let i = 1; i < steps.length; i++)
        for (let j = 1; j < bands.length; j++) {
          const a = steps[i - 1],
            b = steps[i],
            c = bands[j - 1],
            e = bands[j];
          const paint =
            i === 1 || i === steps.length - 1 || j === 12
              ? dark
              : i === 2 || i === steps.length - 2 || j === 7 || j === 10
                ? flax
                : j === 8 || j === 9
                  ? wine
                  : j < 4
                    ? wool
                    : rug;
          const points = [cloth(a, c), cloth(b, c), cloth(b, e), cloth(a, e)];
          if (d < 0) points.reverse();
          f.face(paint, points);
        }
      for (const v of [0.816, 0.953])
        f.sweep(
          v === 0.816 ? gold : cord,
          steps.map((u) => [...cloth(u, v, 0.005), 0.005]),
          5,
        );
      for (let i = 1; i < 13; i++) {
        const u = i / 13;
        f.face(flax, [
          cloth(u - 0.021, 0.849, 0.007),
          cloth(u, 0.819, 0.007),
          cloth(u + 0.021, 0.859, 0.007),
          cloth(u, 0.898, 0.007),
        ]);
      }
      for (let i = 0; i < 4; i++) {
        const q = cloth(0.09 + i * 0.072, 0.995),
          [x, y, z] = q;
        f.sweep(
          i % 2 ? wine : flax,
          [
            [x, y, z, 0.011],
            [x, y - 0.027, z - 0.005, 0.016],
            [x, y - 0.068, z - 0.023, 0.002],
          ],
          5,
        );
      }
      // Buckskin skirts, the girth, and a rolled cantle.
      const skirt = [
        [0.119 * d, 1.378, -0.387],
        [0.26 * d, 1.253, -0.411],
        [0.312 * d, 1.117, -0.337],
        [0.317 * d, 1.09, -0.201],
        [0.318 * d, 1.105, 0.166],
        [0.289 * d, 1.287, 0.254],
        [0.116 * d, 1.421, 0.183],
      ];
      for (let j = 1; j < skirt.length - 1; j++) f.face(leather, [skirt[0], skirt[j], skirt[j + 1]]);
      f.sweep(
        edging,
        skirt.map((p) => [...p, 0.012]),
        6,
      );
      f.sweep(
        dark,
        [
          [0.119 * d, 1.357, 0.186, 0.049],
          [0.293 * d, 1.127, 0.18, 0.049],
          [0.264 * d, 0.876, 0.184, 0.047],
          [0.174 * d, 0.733, 0.185, 0.043],
          [0, 0.675, 0.17, 0.04],
        ],
        8,
      );
      f.sweep(
        leather,
        [
          [0.21 * d, 1.281, 0.27, 0.033],
          [0.314 * d, 1.186, 0.486, 0.038],
          [0.355 * d, 1.06, 0.691, 0.037],
          [0.257 * d, 0.954, 0.873, 0.036],
          [0, 0.919, 0.998, 0.039],
        ],
        8,
      );
      f.sweep(
        gold,
        [
          [0.272 * d, 1.242, 0.379, 0.007],
          [0.352 * d, 1.148, 0.551, 0.008],
          [0.386 * d, 1.048, 0.697, 0.009],
          [0.281 * d, 0.957, 0.893, 0.009],
          [0, 0.919, 1.035, 0.007],
        ],
        5,
      );
      // A hinged stirrup leather descends under the knee. The true floor
      // of this platform is exported to the rider rig, not the ankle.
      f.sweep(
        dark,
        [
          [0.144 * d, 1.409, 0.055, 0.033],
          [0.288 * d, 1.261, 0.09, 0.027],
          [0.331 * d, 1.097, 0.141, 0.025],
          [0.377 * d, 0.969, 0.151, 0.023],
          [0.425 * d, 0.906, 0.188, 0.021],
        ],
        7,
      );
      f.sweep(
        edging,
        [
          [0.165 * d, 1.415, 0.05, 0.013],
          [0.311 * d, 1.263, 0.093, 0.013],
          [0.353 * d, 1.093, 0.143, 0.011],
          [0.391 * d, 0.974, 0.15, 0.012],
          [0.429 * d, 0.915, 0.185, 0.009],
        ],
        5,
      );
      const stirrup = node(body, d < 0 ? "左镫" : "右镫", 0.425 * d, 0.658, 0.186);
      const plate = new Form();
      plate.box(bronze, 0, -0.012, 0, 0.258, 0.024, 0.121);
      plate.box(gold, 0, -0.006, 0.062, 0.254, 0.014, 0.008);
      for (const i of sides) {
        plate.sweep(
          brass,
          [
            [i * 0.123, -0.009, 0.016, 0.012],
            [i * 0.126, 0.048, 0.019, 0.012],
            [i * 0.123, 0.138, 0.019, 0.011],
            [i * 0.104, 0.182, 0.014, 0.012],
            [i * 0.043, 0.212, 0.011, 0.013],
            [0, 0.215, 0.005, 0.016],
          ],
          8,
        );
        plate.orb(gold, i * 0.127, 0.037, 0.021, 0.029, 0.03, 0.035);
      }
      ring(plate, brass, 0, 0.234, 0.005, 0.026, 0.007, "z");
      bake(stirrup, plate);
      stirrups.push(stirrup);
      for (const z of [-0.332, 0.224]) {
        f.orb(bronze, d * 0.292, 1.22, z, 0.057, 0.116, 0.115);
        f.rock(gold, d * 0.32, 1.223, z, 0.031, 0.071, 0.071);
        f.rock(verde, d * 0.339, 1.224, z, 0.022, 0.041, 0.041);
      }
      // Waxed pannier and a hand-braided closure on the far side.
      const x = 0.243 * d;
      f.orb(dark, x, 1.217, -0.518, 0.199, 0.274, 0.257);
      f.orb(leather, x + d * 0.016, 1.247, -0.531, 0.197, 0.205, 0.247);
      f.sweep(
        edging,
        [
          [x + 0.062 * d, 1.307, -0.622, 0.01],
          [x + 0.103 * d, 1.243, -0.606, 0.008],
          [x + 0.118 * d, 1.187, -0.536, 0.011],
          [x + 0.099 * d, 1.242, -0.462, 0.008],
          [x + 0.068 * d, 1.31, -0.433, 0.009],
        ],
        5,
      );
      f.sweep(
        dark,
        [
          [x, 1.352, -0.537, 0.027],
          [x + 0.075 * d, 1.318, -0.535, 0.028],
          [x + 0.117 * d, 1.239, -0.535, 0.028],
          [x + 0.121 * d, 1.167, -0.533, 0.023],
        ],
        6,
      );
      ring(f, brass, x + 0.148 * d, 1.211, -0.532, 0.023, 0.006);
      f.orb(gold, x + 0.152 * d, 1.188, -0.532, 0.011, 0.025, 0.016);
    }
    skin(
      f,
      hide(0x733a21),
      [
        [0, 1.415, -0.346, 0.149, 0.026],
        [0, 1.433, -0.314, 0.204, 0.104],
        [0, 1.39, -0.232, 0.195, 0.072],
        [0, 1.368, -0.043, 0.164, 0.062],
        [0, 1.384, 0.096, 0.131, 0.06],
        [0, 1.428, 0.178, 0.17, 0.076],
        [0, 1.431, 0.208, 0.151, 0.048],
      ],
      14,
      { fixed: along },
    );
    for (const z of [-0.308, 0.182]) {
      const h = z < 0 ? 1.527 : 1.506;
      const path = [
        [-0.192, h - 0.167, z, 0.026],
        [-0.184, h - 0.086, z, 0.018],
        [-0.127, h - 0.033, z, 0.016],
        [0, h, z, 0.018],
        [0.127, h - 0.033, z, 0.016],
        [0.184, h - 0.086, z, 0.018],
        [0.192, h - 0.167, z, 0.026],
      ];
      f.sweep(edging, path, 8);
      f.sweep(
        gold,
        path.map(([x, y, , r]) => [x, y + 0.003, z + (z < 0 ? -0.016 : 0.016), r * 0.37]),
        5,
      );
    }
    f.orb(dark, 0, 0.928, 0.99, 0.183, 0.186, 0.151);
    f.orb(bronze, 0, 0.93, 1.049, 0.157, 0.166, 0.049);
    ring(f, gold, 0, 0.93, 1.07, 0.066, 0.009, "z");
    f.rock(verde, 0, 0.932, 1.077, 0.061, 0.097, 0.03);
    bake(body, f, "织纹鞍毯、双鞍袋与胸带", "blanket");
    return stirrups;
  }

  // The stones, enamel and feather barbs carry the saddle colours. Keep
  // silver and hot copper identifiable even on the two warmest coats.
  const silver = alloy(0xdbedff),
    pewter = chased(0x7896ae),
    copper = chased(0xd56431),
    ember = alloy(0xffaf5a),
    enamel = lacquer(0xffffff),
    flight = Art.quill(0xffffff);
  // A stepped bezel and a faceted, separately polished centre. The local
  // surface may face forward, sideways or up the slope of the rump.
  function setting(f, at, w, h, rim, stone = enamel) {
    const edge = (i, r, z) => at(w * r * sin((tau * i) / 8), h * r * cos((tau * i) / 8), z);
    const dome = at(0, 0, w * 0.59);
    for (let i = 0; i < 8; i++) {
      const a = edge(i, 0.71, w * 0.26),
        b = edge(i + 1, 0.71, w * 0.26);
      f.face(rim, [edge(i, 1, 0), edge(i + 1, 1, 0), b, a]);
      f.face(stone, [a, b, dome], undefined, [0.57, 0.85, 1.26]);
    }
  }
  // Fold each leaf around a high midrib. The narrow return under the
  // cutting edge is darker than the two dished planes on its face.
  function leaf(f, start, end, w, face, inlay) {
    const root = vec(...start),
      axis = vec(...end).sub(root),
      side = axis
        .clone()
        .cross(vec(...face))
        .normalize(),
      high = side.clone().cross(axis).normalize();
    const at = (t, u, v) =>
      root
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(side, w * u)
        .addScaledVector(high, w * (v + 0.68 * sin(pi * t)))
        .toArray();
    const rib = at(0.44, 0, 0.48),
      fold = at(0.46, 0, -0.27);
    for (const d of sides) {
      const a = at(0.27, d * 0.83, -0.08),
        b = at(0.56, d, 0),
        c = at(0.78, d * 0.48, 0.05);
      f.face(pewter, [start, a, b, fold]);
      f.face(pewter, [fold, b, c, end]);
      f.face(d > 0 ? silver : pewter, [start, a, b, rib]);
      f.face(silver, [rib, b, c, end]);
      f.sweep(
        gold,
        [
          [...a, 0.001],
          [...b, 0.0026],
          [...c, 0.001],
        ],
        3,
      );
    }
    f.sweep(
      inlay,
      [
        [...start, w * 0.118],
        [...rib, w * 0.11],
        [...end, 0.001],
      ],
      5,
    );
  }
  function coronet(f, level) {
    // Pass the band above the brow's leather and close it on the front
    // of each pedicle. Leave the entire rotating pinna behind the band.
    for (const d of sides) {
      const arch = [
        [0, 0.152, 0.146, 0.021],
        [0.071 * d, 0.168, 0.108, 0.023],
        [0.104 * d, 0.183, 0.049, 0.018],
        [0.108 * d, 0.185, -0.036, 0.016],
      ];
      f.sweep(pewter, arch, 7);
      f.sweep(
        silver,
        arch.map(([x, y, z]) => [x + d * 0.008, y - 0.01, z + 0.012, 0.008]),
        5,
      );
      leaf(f, [0.023 * d, 0.148, 0.152], [0.145 * d, 0.326, 0.129], 0.034, [d * 0.35, 0, 1], gold);
      if (level >= 2) {
        // A split band is laid obliquely across the rising antler beam.
        const ring = [
          [d * 0.285, 0.38, -0.166, 0.04],
          [d * 0.301, 0.394, -0.179, 0.049],
          [d * 0.332, 0.417, -0.201, 0.049],
          [d * 0.35, 0.43, -0.215, 0.037],
        ];
        f.sweep(silver, ring, 9);
        f.sweep(
          enamel,
          [ring[1], ring[2]].map(([x, y, z]) => [x, y, z, 0.051]),
          9,
        );
        leaf(f, [d * 0.32, 0.405, -0.161], [d * 0.209, 0.588, -0.087], 0.044, [0, 0, 1], enamel);
        leaf(f, [d * 0.346, 0.408, -0.184], [d * 0.446, 0.584, -0.119], 0.038, [0, 0, 1], gold);
      }
      if (level === 3) {
        // Openwork on the inside of the rack leaves a window between
        // the outer laurel spray and the animal's own long crown tines.
        const branch = [
          [d * 0.331, 0.432, -0.176, 0.014],
          [d * 0.349, 0.573, -0.16, 0.014],
          [d * 0.396, 0.704, -0.204, 0.012],
          [d * 0.564, d > 0 ? 0.727 : 0.748, d > 0 ? -0.418 : -0.43, 0.009],
        ];
        f.sweep(gold, branch, 6);
        leaf(f, branch[1].slice(0, 3), [d * 0.212, 0.745, -0.134], 0.048, [-d * 0.37, 0, 1], gold);
        leaf(f, branch[2].slice(0, 3), [d * 0.344, 0.91, -0.253], 0.052, [-d * 0.55, 0, 1], enamel);
        setting(f, (x, y, z) => [d * (0.349 + x), 0.57 + y, -0.139 + z], 0.037, 0.057, gold);
      }
    }
    leaf(f, [0, 0.144, 0.157], [0, 0.357 + 0.062 * level, 0.085], 0.051, [0, 0, 1], gold);
    setting(f, (x, y, z) => [x, y + 0.19, 0.169 + z], 0.048, 0.061, level === 1 ? silver : gold);
  }

  function tassets(f, level) {
    for (const d of sides) {
      // The plates hang between the rear saddle stud and the brass ring
      // on each pannier. Run the back strap up the outside of the bag.
      const at = (z, y, h = 0) => [
        d * (0.327 + 0.048 * (1.12 - y) + 0.023 * soft((-z - 0.32) * 6) + h),
        y,
        z,
      ];
      const rail = [
        [0.303 * d, 1.218, -0.326, 0.024],
        [0.335 * d, 1.167, -0.229, 0.021],
        [0.334 * d, 1.119, -0.178, 0.022],
        [...at(-0.171, 1.075), 0.026],
        [...at(-0.334, 1.055), 0.032],
        [...at(-0.478, 1.037), 0.025],
        [d * 0.365, 1.092, -0.527, 0.021],
        [d * 0.38, 1.147, -0.531, 0.017],
        [d * 0.387, 1.188, -0.532, 0.011],
      ];
      f.sweep(dark, rail, 7);
      f.sweep(
        bronze,
        rail.map(([x, y, z, r]) => [x + 0.81 * r * d, y, z, 0.43 * r]),
        5,
      );
      function plate(z, y, w, length, lap) {
        const p = (u, v, h = 0) => at(z + u * w - 0.036 * v, y - length * v, lap + h);
        const top = p(0, 0, 0.008),
          keel = p(0, 0.64, 0.024),
          tip = p(0, 1, 0.009);
        for (const s of sides) {
          const a = p(0.82 * s, 0, -0.007),
            b = p(1.02 * s, 0.42, -0.002),
            c = p(0.78 * s, 0.78);
          f.face(level > 1 && lap > 0.02 ? dark : bronze, [top, a, b, keel]);
          f.face(copper, [keel, b, c, tip]);
          f.face(ember, [p(0, 0.83, 0.019), p(s * 0.84, 0.635, 0.007), c, tip]);
          f.face(dark, [a, c, tip, p(0, 0.39, -0.012)]);
        }
        f.sweep(
          ember,
          [
            [...top, 0.006],
            [...keel, 0.008],
            [...tip, 0.002],
          ],
          5,
        );
      }
      for (let i = 0; i < 4; i++) {
        const z = -0.17 - i * 0.111,
          length = i === 0 || i === 3 ? 0.216 : 0.269;
        plate(z, 1.075 - i * 0.011, 0.061, length + 0.028 * level, 0.003);
      }
      if (level >= 2) {
        for (let i = 0; i < 3; i++) {
          const z = -0.223 - i * 0.113;
          plate(z, 1.092 - 0.014 * i, 0.067, i === 1 ? 0.235 : 0.177, 0.031);
          if (level === 2)
            setting(f, (u, v, h) => at(z + u, 1.036 - 0.014 * i + v, 0.047 + h), 0.021, 0.021, gold);
        }
      }
      // Fold a lined leather binding over the plate heads. A separate
      // rolled seam catches light under the lip of the pannier.
      const binding = [];
      for (let i = 0; i < 6; i++) {
        const z = -0.119 - 0.089 * i;
        const y = 1.099 - 0.009 * i;
        const a = at(z, y + 0.014, 0.011),
          b = at(z, y - 0.007, level === 1 ? 0.026 : 0.05),
          c = at(z, y - 0.028, level === 1 ? 0.021 : 0.049);
        if (i) {
          const row = binding[i - 1];
          f.face(leather, [row[0], row[1], b, a]);
          f.face(dark, [row[1], row[2], c, b]);
        }
        binding.push([a, b, c]);
      }
      f.sweep(
        ember,
        binding.map((r) => [...r[1], 0.006]),
        5,
      );
      if (level !== 2) {
        for (const i of [0, 1]) {
          const z = -0.158 - 0.358 * i;
          const depth = level === 1 ? 0.025 : 0.048;
          setting(f, (u, v, h) => at(z + u, 1.09 - 0.038 * i + v, depth + h), 0.019, 0.021, gold);
        }
      }
      if (level === 3) {
        // The spider's eight bent legs form a repoussé cage over the
        // central lames. Tips terminate on the outer copper ridges.
        for (const s of sides)
          for (let i = 0; i < 4; i++) {
            const a = 0.055 - 0.037 * i;
            f.sweep(
              ember,
              [
                [...at(-0.36 + s * 0.032, 0.957 + a * 0.43, 0.065), 0.008],
                [...at(-0.36 + s * (0.071 + 0.013 * i), 0.967 + a * 1.38, 0.068), 0.009],
                [...at(-0.36 + s * (0.172 - 0.023 * i), 1.028 - 0.079 * i, i < 2 ? 0.041 : 0.021), 0.003],
              ],
              5,
            );
          }
        setting(f, (u, v, h) => at(-0.36 + u, 0.957 + v, 0.063 + h), 0.056, 0.079, gold);
      }
    }
  }

  // A folded silver owl clasps the two halves of the high mantle. Its
  // beak sits above the turning tail, between the innermost flight feathers.
  function owlClasp(f, d) {
    const tip = [0.113 * d, 1.488, -0.779],
      brow = [0, 1.444, -0.832],
      chin = [0, 1.356, -0.811],
      cheek = [0.091 * d, 1.404, -0.797],
      ridge = [0.048 * d, 1.386, -0.817];
    f.face(pewter, [brow, tip, cheek, ridge]);
    f.face(silver, [brow, ridge, chin]);
    f.face(pewter, [tip, brow, [0, 1.465, -0.73], [0.084 * d, 1.47, -0.74]]);
    f.face(dark, [tip, cheek, [0.061 * d, 1.387, -0.743], [0.084 * d, 1.47, -0.74]]);
    f.face(gold, [brow, [d * 0.017, 1.414, -0.828], [0, 1.367, -0.852]]);
    f.face(bronze, [[0, 1.367, -0.852], [d * 0.017, 1.414, -0.828], chin]);
    f.sweep(
      silver,
      [
        [...brow, 0.006],
        [0.043 * d, 1.464, -0.824, 0.011],
        [0.087 * d, 1.47, -0.8, 0.009],
        [...tip, 0.002],
      ],
      5,
    );
    const eye = (u, v, h) => [d * (0.046 + u), 1.43 + v, -0.819 + 0.28 * u - h];
    setting(f, eye, 0.035, 0.034, gold);
    f.face(shade, [eye(0, 0.015, 0.017), eye(0.009, 0, 0.019), eye(0, -0.015, 0.017), eye(-0.009, 0, 0.019)]);
  }
  // The two fans share a hinge behind the cantle. Each vane has a
  // cupped section, a split trailing edge, an owl bar and a pale tip.
  function mantle(f, level) {
    for (const d of sides) {
      const over = (a, h, z) => [d * sin(a) * (0.342 + h), 1.06 + cos(a) * (0.345 + h), z];
      const band = [];
      for (let i = 0; i <= 12; i++) {
        const a = i * 0.12,
          z = -0.664 - a * 0.038,
          lift = 0.042 + level * 0.021 - 0.034 * abs(a - 0.72);
        const row = [
          over(a, -0.019, z + 0.004),
          over(a, lift - 0.019, z - 0.033),
          over(a, lift, z - 0.079 - 0.013 * (i % 2)),
          over(a, 0.007, z - 0.078),
        ];
        if (i) {
          const p = band[i - 1];
          for (let k = 0; k < 3; k++) f.face(k === 1 ? pewter : dark, [p[k], row[k], row[k + 1], p[k + 1]]);
        }
        band.push(row);
      }
      f.sweep(
        gold,
        band.map((r) => [...r[1], 0.006]),
        5,
      );
      f.sweep(
        silver,
        band.map((r) => [...r[2], 0.006]),
        5,
      );
      f.sweep(
        leather,
        [
          [d * 0.086, 1.464, -0.327, 0.025],
          [d * 0.09, 1.422, -0.471, 0.024],
          [d * 0.088, 1.396, -0.695, 0.023],
        ],
        7,
      );
      function plume(a, length, drop, w, layer) {
        const [x, y, z] = over(a, 0.016 + layer * 0.023, -0.713 - a * 0.044);
        const lean = sin(a),
          rise = cos(a);
        const at = (t, u, h = 0) => {
          const bend = sin(t * pi),
            arch = (0.077 + layer * 0.017) * bend + h;
          return [
            x + d * (arch * lean + w * u * rise + (0.111 - 0.084 * lean) * t),
            y + arch * rise - w * u * lean - drop * t ** 1.39,
            z - length * t + 0.021 * u * lean,
          ];
        };
        const cuts = [0, 0.237, 0.451, 0.543, 0.57, 0.702, 0.786, 0.862, 0.946, 1];
        const widths = [0.41, 0.91, 1, 0.91, 0.9, 0.79, 0.68, 0.51, 0.29, 0.02];
        const tint = [0.14, 0.33, 1.12, 0.76, 0.72, 1.16, 0.26, 0.56, 0.91, 1.1];
        const shaft = cuts.map((t) => vec(...at(t, 0)));
        const along = vec(),
          normal = vec();
        for (const s of sides) {
          for (const [i, t] of cuts.entries()) {
            const u = s * (i === 3 && s === 1 ? 0.52 : widths[i]);
            const edge = vec(...at(t + 0.063 * sin(t * pi), u, -0.011 * widths[i]));
            // Smooth the length of the vane but retain the crease along
            // its shaft. Opposite barbs share neither normals nor UVs.
            along.subVectors(shaft[min(cuts.length - 1, i + 1)], shaft[max(0, i - 1)]);
            normal.subVectors(edge, shaft[i]).cross(along).normalize();
            const b = f.start(i >= 8 ? Art.quill(0xe8f6ff) : i === 5 ? Art.quill(0x90cdeb) : flight);
            const k = b.p.length / 3;
            f.vertex(b, shaft[i], normal, 0, t, tint[i]);
            f.vertex(b, edge, normal, 1, t, tint[i] * (s < 0 ? 0.64 : 0.92));
            if (i) b.idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
          }
        }
        f.sweep(
          Art.quill(0xa3c6eb),
          cuts.slice(1, 8).map((t) => [...at(t, 0), 0.004 * (1 - t)]),
          3,
        );
      }
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        plume(
          0.21 + 1.14 * t,
          0.397 + 0.114 * level - t * (0.217 + level * 0.074),
          0.298 + level * 0.071 - 0.128 * t,
          0.078,
          0,
        );
      }
      if (level >= 2) {
        for (let i = 0; i < 4; i++) plume(0.36 + 0.284 * i, 0.409 - i * 0.066, 0.239 - i * 0.027, 0.069, 1);
        // A crescent follows the curved collar over the short coverts.
        const arc = [];
        for (let i = 0; i <= 10; i++) {
          const a = (i - 5) * 0.445;
          arc.push([
            ...over(0.735 + sin(a) * 0.268, 0.134, -0.826 - 0.104 * cos(a)),
            0.025 - abs(i - 5) * 0.0045,
          ]);
        }
        f.sweep(silver, arc, 6);
        f.sweep(
          bronze,
          [
            [...over(0.735, 0.028, -0.783), 0.063],
            [...over(0.735, 0.107, -0.816), 0.061],
            [...over(0.735, 0.133, -0.82), 0.052],
          ],
          8,
        );
        setting(f, (u, v, h) => over(0.735 + u / 0.465, 0.131 + h, -0.82 + v), 0.059, 0.068, gold);
      }
      if (level === 3) {
        plume(0.563, 0.571, 0.449, 0.061, 2);
        plume(1.017, 0.405, 0.459, 0.059, 2);
        owlClasp(f, d);
      }
    }
  }

  function antlers(f, d) {
    // Brow tine, bez, trez, and a cupped crown on the main beam. The
    // beams are not mirrors: old bucks regrow the crown each spring.
    const k = d > 0 ? 0.982 : 1.013;
    const route = (rows, n = 8) => {
      const colors = [0x735036, 0xa17244, 0xc99961, 0xe7c080, 0xfbe0aa];
      skin(
        f,
        bone,
        rows.map(([x, y, z, r], i) => [
          d * x * (1 + 0.069 * y),
          y * k,
          z + (d > 0 ? 0.016 * y : 0),
          r,
          r,
          colors[floor((4 * i) / (rows.length - 1))],
        ]),
        n,
        { u: 1.5, v: 1.9 },
      );
    };
    const main = [
      [0.072, 0.112, -0.036, 0.041],
      [0.093, 0.166, -0.064, 0.049],
      [0.13, 0.22, -0.081, 0.039],
      [0.219, 0.315, -0.106, 0.039],
      [0.31, 0.396, -0.174, 0.038],
      [0.411, 0.461, -0.252, 0.036],
      [0.48, 0.538, -0.322, 0.032],
      [0.521, 0.628, -0.39, 0.032],
      [0.538, 0.738, -0.43, 0.029],
      [0.529, 0.839, -0.447, 0.024],
      [0.486, 0.931, -0.461, 0.014],
      [0.431, 0.998, -0.445, 0.002],
    ];
    route(main, 11);
    route([
      [0.116, 0.209, -0.079, 0.033],
      [0.157, 0.227, -0.009, 0.03],
      [0.196, 0.253, 0.089, 0.025],
      [0.221, 0.303, 0.184, 0.018],
      [0.231, 0.37, 0.241, 0.009],
      [0.227, 0.439, 0.267, 0.0018],
    ]);
    route([
      [0.225, 0.315, -0.118, 0.026],
      [0.271, 0.353, -0.051, 0.026],
      [0.299, 0.407, 0.032, 0.021],
      [0.311, 0.474, 0.093, 0.014],
      [0.295, 0.557, 0.138, 0.002],
    ]);
    route([
      [0.396, 0.453, -0.247, 0.032],
      [0.454, 0.501, -0.183, 0.03],
      [0.494, 0.583, -0.104, 0.025],
      [0.524, 0.676, -0.054, 0.019],
      [0.515, 0.767, -0.034, 0.012],
      [0.482, 0.842, -0.028, 0.002],
    ]);
    route([
      [0.49, 0.548, -0.331, 0.026],
      [0.569, 0.567, -0.347, 0.025],
      [0.652, 0.606, -0.364, 0.021],
      [0.716, 0.695, -0.375, 0.015],
      [0.741, 0.78, -0.386, 0.008],
      [0.741, 0.855, -0.371, 0.002],
    ]);
    route([
      [0.537, 0.705, -0.415, 0.027],
      [0.592, 0.751, -0.376, 0.024],
      [0.622, 0.822, -0.339, 0.021],
      [0.62, 0.907, -0.312, 0.014],
      [0.599, 0.993, -0.29, 0.002],
    ]);
    route([
      [0.536, 0.721, -0.428, 0.021],
      [0.542, 0.773, -0.519, 0.017],
      [0.555, 0.837, -0.573, 0.012],
      [0.582, 0.905, -0.587, 0.002],
    ]);
    if (d > 0)
      route([
        [0.612, 0.794, -0.362, 0.019],
        [0.67, 0.827, -0.309, 0.014],
        [0.711, 0.925, -0.245, 0.001],
      ]);
    // Longitudinal grooves and the knotted coronet above each pedicle.
    for (let j = 0; j < 4; j++) {
      const t = (j * tau) / 4;
      const ridge = main
        .slice(1, 8)
        .map(([x, y, z, r], i) => [
          d * (x * (1 + 0.069 * y) + r * cos(t) * 0.915),
          y * k - r * cos(t) * 0.36,
          z + sin(t) * r * 0.97 + (d > 0 ? 0.016 * y : 0),
          0.0057 - 0.00059 * i,
        ]);
      f.sweep(horn(j % 2 ? 0x946136 : 0xc49558), ridge, 5);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      f.rock(
        horn(j % 3 ? 0x90603c : 0xc6a270),
        d * (0.089 + 0.047 * cos(a)),
        0.153 - 0.017 * cos(a),
        -0.061 + 0.048 * sin(a),
        0.023,
        0.021,
        0.023,
      );
    }
  }
  function headRig(body) {
    const neck = node(body, "颈根", 0, 1.077, 0.631);
    const head = node(neck, "枕骨", 0, 0.933, 0.49);
    const f = new Form(),
      face = new Form(),
      chin = new Form(),
      ears = [],
      eyes = [],
      bits = [];
    const mane = new T.Color(0x301f20);
    skin(
      f,
      pigment,
      [
        [0, -0.065, -0.011, 0.237, 0.291, 0x743120],
        [0, 0.098, 0.035, 0.288, 0.347, 0x743120],
        [0, 0.234, 0.126, 0.269, 0.318, 0x793321],
        [0, 0.377, 0.21, 0.235, 0.283, 0x843e24],
        [0, 0.521, 0.272, 0.203, 0.244, 0x974927],
        [0, 0.665, 0.326, 0.172, 0.213, 0xa9572e],
        [0, 0.792, 0.392, 0.147, 0.171, 0xb05f34],
        [0, 0.889, 0.466, 0.127, 0.133, 0x974720],
        [0, 0.949, 0.522, 0.082, 0.112, 0x914120],
      ],
      17,
      {
        u: 3,
        tint(c, p, x, y) {
          c.lerp(mane, 0.72 * soft((y - 0.38) * 2.1) + 0.42 * soft((-y - 0.65) * 2.68));
        },
      },
    );
    // Layered coarse mane, white under-jaw and dark winter chest.
    for (const d of sides) {
      for (let i = 0; i < 8; i++) {
        const x = 0.036 * d,
          y = 0.388 + i * 0.059,
          z = -0.046 + i * 0.048;
        f.sweep(
          i % 3 ? ruff : shade,
          [
            [x, y - 0.063, z + 0.083, 0.058],
            [x * 1.33, y - 0.041, z, 0.042],
            [x * 0.71, y - 0.122, z - 0.071, 0.003],
          ],
          7,
        );
      }
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 6; i++) {
          const y = 0.275 + i * 0.07 + j * 0.034,
            x = d * (0.032 + j * 0.061) * (0.97 - i * 0.047),
            z = 0.366 + 0.032 * i - 0.034 * j;
          f.sweep(
            i % 2 ? claret : ruff,
            [
              [x, y + 0.07, z - 0.033, 0.046],
              [x, y, z + 0.009, 0.038],
              [x * 0.931, y - 0.118, z - 0.016, 0.003],
            ],
            6,
          );
        }
      f.sweep(
        milk,
        [
          [0.088 * d, 0.838, 0.57, 0.031],
          [0.059 * d, 0.785, 0.574, 0.051],
          [0.026 * d, 0.723, 0.547, 0.032],
          [0.012 * d, 0.652, 0.524, 0.002],
        ],
        7,
      );
    }
    bake(neck, f, "颈鬃", "neck");
    skin(
      face,
      pigment,
      [
        [0, 0.009, -0.169, 0.011, 0.027, 0x784127],
        [0, 0.011, -0.13, 0.082, 0.116, 0x97532c],
        [0, 0.014, -0.056, 0.128, 0.15, 0xa45b30],
        [0, 0.011, 0.039, 0.145, 0.151, 0xad6036],
        [0, -0.005, 0.121, 0.138, 0.151, 0xb36a3c],
        [0, -0.037, 0.193, 0.115, 0.119, 0xb76a39],
        [0, -0.077, 0.251, 0.09, 0.093, 0xbc7141],
        [0, -0.109, 0.353, 0.08, 0.082, 0xbf7a46],
        [0, -0.136, 0.439, 0.085, 0.073, 0xd09757],
        [0, -0.155, 0.48, 0.068, 0.054, 0x563427],
        [0, -0.159, 0.503, 0.019, 0.027, 0x312425],
      ],
      18,
      {
        fixed: along,
        u: 2,
        tint(c, p, x, y) {
          c.lerp(mane, 0.34 * soft((y - 0.44) * 2.13));
        },
      },
    );
    const muzzle = hide(0x282021);
    face.orb(muzzle, 0, -0.14, 0.468, 0.176, 0.121, 0.116, 0.319);
    const jaw = node(head, "下颌", 0, -0.102, 0.119);
    skin(
      chin,
      pigment,
      [
        [0, 0.011, -0.076, 0.071, 0.024, 0x894826],
        [0, -0.023, -0.01, 0.111, 0.075, 0xca8658],
        [0, -0.068, 0.126, 0.082, 0.059, 0xf3d39e],
        [0, -0.109, 0.251, 0.069, 0.043, 0xf1d6ab],
        [0, -0.115, 0.332, 0.067, 0.034, 0xc6a072],
        [0, -0.116, 0.367, 0.036, 0.011, 0x4a362f],
      ],
      11,
      { fixed: along },
    );
    for (const d of sides) {
      antlers(face, d);
      const ear = node(head, d < 0 ? "左耳" : "右耳", 0.088 * d, 0.075, -0.109),
        blade = new Form();
      const axis = vec(0, 0, 1);
      skin(
        blade,
        pigment,
        [
          [0, 0, 0, 0.023, 0.025, 0x754125],
          [0.059 * d, 0.039, -0.017, 0.034, 0.055, 0x8d4927],
          [0.135 * d, 0.097, -0.036, 0.043, 0.063, 0x9f5c35],
          [0.213 * d, 0.143, -0.039, 0.027, 0.046, 0xb97742],
          [0.271 * d, 0.164, -0.041, 0.004, 0.003, 0x412d26],
        ],
        10,
        { axis },
      );
      skin(
        blade,
        pigment,
        [
          [0.047 * d, 0.037, 0.017, 0.005, 0.009, 0xedd5a5],
          [0.116 * d, 0.081, 0.013, 0.01, 0.045, 0xc5846a],
          [0.187 * d, 0.129, 0.003, 0.009, 0.033, 0xeeb885],
          [0.245 * d, 0.151, -0.024, 0.002, 0.003, 0xeed099],
        ],
        8,
        { axis },
      );
      blade.sweep(
        milk,
        [
          [0.055 * d, 0.022, 0.008, 0.011],
          [0.116 * d, 0.043, 0.006, 0.015],
          [0.184 * d, 0.082, 0.002, 0.006],
          [0.251 * d, 0.14, -0.026, 0.001],
        ],
        5,
      );
      bake(ear, blade);
      ears.push(ear);
      const eye = node(head, d < 0 ? "左瞳" : "右瞳", 0.128 * d, 0.024, 0.113);
      const socket = new Form();
      face.orb(milk, d * 0.122, 0.018, 0.122, 0.058, 0.083, 0.139, 0.168, d * -0.231);
      socket.orb(shade, 0, 0, 0, 0.057, 0.063, 0.097, 0.215, d * -0.171);
      socket.orb(0x9c5527, 0.014 * d, 0, 0.009, 0.042, 0.045, 0.061, 0.233, -0.201 * d);
      socket.orb(0x0f0c0c, 0.029 * d, 0.003, 0.013, 0.018, 0.027, 0.052, 0.113, -0.145 * d);
      socket.orb(Art.lit(0xffecbc), 0.037 * d, 0.014, 0.021, 0.009, 0.011, 0.014);
      bake(eye, socket);
      eyes.push(eye);
      face.sweep(
        ruff,
        [
          [d * 0.11, 0.028, 0.184, 0.004],
          [d * 0.143, 0.044, 0.137, 0.015],
          [d * 0.147, 0.065, 0.089, 0.016],
          [d * 0.13, 0.057, 0.039, 0.005],
        ],
        7,
      );
      face.sweep(
        milk,
        [
          [0.137 * d, 0.075, 0.066, 0.008],
          [0.139 * d, 0.063, 0.126, 0.011],
          [0.099 * d, 0.047, 0.189, 0.003],
        ],
        6,
      );
      face.sweep(
        ruff,
        [
          [0.136 * d, 0.005, 0.155, 0.009],
          [0.114 * d, -0.038, 0.206, 0.011],
          [0.097 * d, -0.053, 0.235, 0.003],
        ],
        6,
      );
      face.orb(0x120f0e, 0.062 * d, -0.131, 0.496, 0.042, 0.038, 0.049, 0.257, 0.471 * d);
      face.sweep(
        milk,
        [
          [0.078 * d, -0.153, 0.456, 0.012],
          [0.079 * d, -0.18, 0.425, 0.018],
          [0.083 * d, -0.183, 0.357, 0.013],
          [0.097 * d, -0.133, 0.261, 0.003],
        ],
        6,
      );
      face.sweep(
        dark,
        [
          [0.072 * d, -0.191, 0.482, 0.006],
          [0.077 * d, -0.201, 0.426, 0.006],
          [0.079 * d, -0.191, 0.325, 0.004],
          [0.077 * d, -0.175, 0.281, 0.004],
        ],
        5,
      );
      // Cheek pieces meet the moving bit rings, not the throat.
      strap(
        face,
        [
          [0.123 * d, 0.11, -0.038],
          [0.151 * d, 0.011, 0.002],
          [0.151 * d, -0.073, 0.063],
          [0.106 * d, -0.111, 0.211],
          [0.094 * d, -0.136, 0.309],
          [0.114 * d, -0.148, 0.358],
        ],
        leather,
        0.026,
      );
      face.sweep(
        dark,
        [
          [d * 0.124, 0.123, 0.007, 0.018],
          [0.153 * d, 0.041, 0.009, 0.016],
          [0.143 * d, -0.05, 0.023, 0.016],
          [0.11 * d, -0.16, 0.078, 0.016],
          [0.061 * d, -0.191, 0.087, 0.013],
          [0, -0.199, 0.087, 0.013],
        ],
        7,
      );
      face.sweep(
        edging,
        [
          [d * 0.109, 0.115, 0.032, 0.011],
          [0.074 * d, 0.127, 0.103, 0.012],
          [0, 0.126, 0.137, 0.013],
        ],
        7,
      );
      face.sweep(
        leather,
        [
          [0, -0.046, 0.357, 0.014],
          [0.044 * d, -0.046, 0.351, 0.017],
          [0.079 * d, -0.084, 0.348, 0.017],
          [0.094 * d, -0.149, 0.345, 0.016],
          [0.08 * d, -0.204, 0.338, 0.016],
          [0, -0.244, 0.331, 0.015],
        ],
        8,
      );
      ring(face, brass, 0.153 * d, -0.027, 0.015, 0.028, 0.006);
      face.rock(gold, 0.16 * d, -0.026, 0.018, 0.024, 0.035, 0.031);
      ring(face, gold, 0.111 * d, -0.151, 0.338, 0.041, 0.008);
      bits.push(vec(0.114 * d, -0.163, 0.303));
    }
    face.rock(brass, 0, 0.11, 0.146, 0.076, 0.094, 0.031, 0.263);
    face.rock(verde, 0, 0.114, 0.162, 0.044, 0.069, 0.018, 0.264);
    bake(head, face, "棕角冠与皮辔");
    bake(jaw, chin);
    return { neck, head, jaw, eyes, ears, bits };
  }

  const down = vec(0, -1, 0);
  function lowerLeg(root, d, front) {
    const upper = node(root, front ? "肩胛" : "股骨"),
      middle = node(root, front ? "前臂" : "胫骨"),
      lower = node(root, front ? "掌骨" : "跖骨");
    const foot = node(root, "分趾蹄");
    const lengths = front ? [0.361, 0.381, 0.349] : [0.418, 0.425, 0.39];
    const [a, b, c] = lengths;
    const high = new Form(),
      shank = new Form(),
      cannon = new Form(),
      sole = new Form();
    const amber = front ? 0x803925 : 0xab5128;
    skin(
      high,
      pigment,
      [
        [0, 0.179, 0.018, 0.027, 0.052, amber],
        [0, 0.115, 0.003, 0.081, 0.157, amber],
        [0, 0.047, front ? 0.011 : -0.024, 0.113, front ? 0.182 : 0.225, amber],
        [0, -0.028, front ? 0.019 : -0.042, 0.133, front ? 0.198 : 0.237, amber],
        [0, -0.132, front ? 0.026 : -0.051, 0.131, front ? 0.199 : 0.236, amber],
        [0, -0.251, front ? 0.036 : -0.045, 0.118, front ? 0.157 : 0.212, amber],
        [0, -a + 0.053, front ? 0.018 : -0.038, 0.091, front ? 0.117 : 0.143, 0x994b25],
        [0, -a, 0.005, 0.076, 0.094, 0x884627],
        [0, -a - 0.061, 0.018, 0.033, 0.038, 0x784123],
      ],
      12,
      { fixed: vec(0, 0, 1), v: 2.1 },
    );
    high.sweep(
      front ? ruff : velvet,
      [
        [0.108 * d, 0.014, 0.133, 0.013],
        [0.114 * d, -0.087, 0.094, 0.014],
        [0.114 * d, -0.227, 0.095, 0.009],
        [0.077 * d, -a + 0.072, 0.039, 0.001],
      ],
      5,
    );
    skin(
      shank,
      pigment,
      [
        [0, 0.045, 0, 0.019, 0.038, 0x884624],
        [0, 0.016, 0.001, 0.076, 0.118, 0x864625],
        [0, -0.072, 0.003, 0.079, 0.111, 0x9c532f],
        [0, -b * 0.48, 0.009, 0.064, 0.077, 0xa65b31],
        [0, -b * 0.793, 0.003, 0.042, 0.051, 0x794229],
        [0, -b + 0.025, -0.003, 0.052, 0.059, 0x653622],
        [0, -b, 0, 0.053, 0.066, 0x593424],
        [0, -b - 0.038, 0, 0.032, 0.043, 0x633724],
      ],
      9,
      { fixed: vec(0, 0, 1) },
    );
    if (!front)
      shank.sweep(
        ruff,
        [
          [0, 0.002, -0.038, 0.022],
          [0, -0.118, -0.05, 0.03],
          [0, -0.32, -0.045, 0.018],
          [0, -b, -0.061, 0.011],
        ],
        6,
      );
    skin(
      cannon,
      pigment,
      [
        [0, 0.039, 0, 0.013, 0.021, 0x764428],
        [0, 0.016, 0.004, 0.038, 0.048, 0x74452b],
        [0, -0.04, 0.002, 0.041, 0.046, 0x72462a],
        [0, -c * 0.318, 0.002, 0.032, 0.035, 0x78452e],
        [0, -c * 0.752, 0, 0.028, 0.031, 0x603b29],
        [0, -c * 0.93, 0.002, 0.034, 0.041, 0x493022],
        [0, -c, 0, 0.035, 0.037, 0x412a22],
        [0, -c - 0.029, 0.001, 0.011, 0.014, 0x452e22],
      ],
      9,
      { fixed: vec(0, 0, 1) },
    );
    cannon.sweep(
      hide(0xa27243),
      [
        [d * 0.024, -0.051, 0.026, 0.007],
        [d * 0.022, -c * 0.452, 0.019, 0.006],
        [d * 0.021, -c + 0.043, 0.018, 0.002],
      ],
      5,
    );
    cannon.turn(
      dark,
      0,
      -0.081,
      0,
      [
        [-0.021, 0.034],
        [-0.018, 0.039],
        [0.019, 0.041],
        [0.022, 0.033],
      ],
      1.091,
      9,
    );
    cannon.turn(
      brass,
      0,
      -0.093,
      0,
      [
        [-0.004, 0.038],
        [0.004, 0.04],
      ],
      1.073,
      9,
    );
    // The pastern joins an ankle behind the two weight-bearing toes.
    // Foot origin is the centre of the sole, not the ankle.
    sole.sweep(
      pelt(0x4a3027),
      [
        [0, 0.157, -0.049, 0.032],
        [0, 0.104, -0.032, 0.035],
        [0, 0.068, -0.018, 0.043],
        [0, 0.047, -0.008, 0.045],
      ],
      8,
    );
    for (const i of sides) {
      sole.tip(keratin, i * 0.022, 0.088, -0.065, 0.028, 0.048, 0.025, pi + 0.29);
      const x = i * 0.025;
      sole.turn(
        hoof,
        x,
        0,
        0.014,
        [
          [0, 0.021],
          [0.006, 0.025],
          [0.026, 0.026],
          [0.052, 0.022],
          [0.058, 0.015],
        ],
        2.96,
        9,
      );
      sole.turn(
        keratin,
        x,
        0.044,
        0.004,
        [
          [-0.005, 0.024],
          [0.003, 0.024],
          [0.019, 0.021],
          [0.027, 0.016],
          [0.031, 0],
        ],
        2.29,
        9,
      );
      sole.sweep(
        horn(0x9f7958),
        [
          [x * 0.92, 0.047, 0.067, 0.004],
          [x, 0.029, 0.081, 0.003],
          [x, 0.008, 0.087, 0.002],
        ],
        5,
      );
    }
    bake(upper, high, "", "leg");
    bake(middle, shank);
    bake(lower, cannon).scale.set(1.29, 1, 1.23);
    bake(foot, sole).scale.set(1.226, 1, 1.171);
    const shadow = Art.shadow(0.355, 0.468, 0.63);
    root.add(shadow);
    const base = vec(d * 0.191, 0, (front ? 0.729 : -0.754) + d * (front ? 0.049 : -0.047));
    return {
      front,
      d,
      base,
      upper,
      middle,
      lower,
      foot,
      shadow,
      lengths,
      root: vec(),
      ankle: vec(),
      elbow: vec(),
      knee: vec(),
      axis: vec(),
      bend: vec(),
      dir: vec(),
      planted: true,
      last: 0,
      shift: null,
      lift: 0,
      heading: 0,
      home: vec(),
      start: vec(),
      lastYaw: 0,
      lastLift: 0,
      lastPitch: 0,
      clearance: null,
      pitch: 0,
      yaw: 0,
      since: 0,
      reset: 0,
    };
  }
  // Bend in the sagittal plane. The humerus points back from the shoulder,
  // the femur forward from the hip. Below them the carpus and hock fold
  // the opposite way. Both solutions share the very same fetlock target.
  function hinge(leg, a, b, length, reach, sign, out) {
    const v = leg.axis.subVectors(b, a);
    const distance = max(0.001, v.length());
    v.multiplyScalar(1 / distance);
    const along = clamp(
      (distance * distance + length * length - reach * reach) / (2 * distance),
      -length,
      length,
    );
    const bend = leg.bend.set(0, v.z, -v.y).normalize();
    return out
      .copy(a)
      .addScaledVector(v, along)
      .addScaledVector(bend, sign * sqrt(max(0, length * length - along * along)));
  }
  function bonePose(joint, from, to, dir, span) {
    joint.position.copy(from);
    dir.subVectors(to, from);
    joint.scale.y = dir.length() / span;
    joint.quaternion.setFromUnitVectors(down, dir.normalize());
  }
  function bodyPoint(dest, spine, x, y, z) {
    return dest
      .set(x, y - height, z)
      .applyQuaternion(spine.quaternion)
      .add(spine.position);
  }
  // Ease through the last few centimetres of extension. Once a knee
  // nearly locks, a tiny change in reach would otherwise flip the
  // bend angle through a large arc in one frame.
  function extension(length, limit, band) {
    if (length >= limit + band) return limit;
    const t = max(0, length - limit + band);
    return length - (t * t) / (4 * band);
  }
  function solve(leg, spine) {
    const { front, d, base, root, foot, elbow, knee, ankle, dir } = leg;
    const [a, b, c] = leg.lengths;
    ankle.set(0, 0.142, -0.053).applyQuaternion(foot.quaternion).add(foot.position);
    const slide = clamp(foot.position.z - base.z, -0.72, 0.72);
    bodyPoint(
      root,
      spine,
      d * (front ? 0.192 : 0.199),
      front ? 1.179 : 1.197,
      (front ? 0.612 : -0.706) + slide * (front ? 0.248 : 0.162),
    );
    // The scapula slides ahead as the foreleg reaches. Absorb the last
    // inches at the shoulder, keeping the skeleton attached to the sole.
    const full = root.distanceTo(ankle);
    const length = extension(full, a + b + c - 0.005, 0.057);
    if (full > length) root.lerp(ankle, 1 - length / full);
    const bend = (front ? 0.319 : 0.57) + leg.lift * (front ? 0.624 : 0.421);
    const reach = extension(
      max(abs(b - c) + 0.003, sqrt(max(0, length * length + a * a - 2 * length * a * cos(bend)))),
      b + c - 0.003,
      0.037,
    );
    const sign = front ? -1 : 1;
    hinge(leg, root, ankle, a, reach, sign, elbow);
    hinge(leg, elbow, ankle, b, c, -sign, knee);
    bonePose(leg.upper, root, elbow, dir, a);
    bonePose(leg.middle, elbow, knee, dir, b);
    bonePose(leg.lower, knee, ankle, dir, c);
  }

  // The rein vertices remain a bound range of the articulated draw. A pair
  // of cubic bows lead from the fists around the mane to the moving bit
  // rings. No per-frame TubeGeometry or extra material is needed.
  function newRein(root) {
    const f = new Form(),
      n = 13,
      points = Array.from({ length: n }, () => vec());
    f.sweep(
      leather,
      points.map((_, j) => [0, 0, j / (n - 1), 0.009]),
      6,
    );
    const joint = bake(root, f, "缰绳");
    return { n, points, joint, v: vec(), u: vec(), axis: vec(), end: vec() };
  }
  function bow(line, hand, anchor, d, pose, extra, width) {
    const { n, points, p, nor, v, u, axis } = line;
    const sag = 0.098 + 0.042 * (1 - pose.gallop) + extra;
    for (let j = 0; j < n; j++) {
      const k = j / (n - 1),
        a = sin(k * pi);
      const q = points[j].lerpVectors(hand, anchor, k);
      q.x += d * a * width;
      q.y -= sag * a;
    }
    u.set(1, 0, 0);
    for (let j = 0, i = 0; j < n; j++) {
      axis.subVectors(points[min(n - 1, j + 1)], points[max(0, j - 1)]).normalize();
      v.crossVectors(axis, u).normalize();
      u.crossVectors(v, axis).normalize();
      const centre = points[j];
      for (let k = 0; k <= 6; k++) {
        const s = sin((k * tau) / 6),
          c = cos((k * tau) / 6);
        const a = u.x * c + v.x * s,
          b = u.y * c + v.y * s,
          e = u.z * c + v.z * s;
        p[i] = centre.x + 0.01 * a;
        p[i + 1] = centre.y + 0.012 * b;
        p[i + 2] = centre.z + 0.01 * e;
        nor[i] = a;
        nor[i + 1] = b;
        nor[i + 2] = e;
        i += 3;
      }
    }
  }
  function inWorld(dest, local, root, s, c) {
    return dest.set(root.x + local.x * c + local.z * s, 0, root.z - local.x * s + local.z * c);
  }
  function stance(dest, world, root, s, c) {
    const x = world.x - root.x,
      z = world.z - root.z;
    return dest.set(x * c - z * s, 0, x * s + z * c);
  }
  // The terrain renderer raises the complete group by the elevation
  // under the rider. Sample around each footprint in world axes so a
  // planted sole keeps both its position and its normal through turns.
  const up = vec(0, 1, 0),
    normal = vec(),
    tileTilt = new T.Quaternion(),
    flat = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), -pi / 2);
  function slope(state, x, z, radius, shadow) {
    const { altitude, sin: s, cos: c } = state;
    const east = altitude(x + radius, z),
      west = altitude(x - radius, z),
      south = altitude(x, z + radius),
      north = altitude(x, z - radius);
    const dx = (east - west) / (2 * radius);
    const dz = (south - north) / (2 * radius);
    if (shadow) {
      // Keep the dark core of the long shadow above both sides of
      // a hollow without deforming the shadow geometry or its map.
      const dip = 0.5 * max(east + west, north + south) - state.level;
      shadow.position.y = state.shadeHeight + clamp(1.4 * dip, 0, 0.039);
    }
    normal.set(dz * s - dx * c, 1, -dx * s - dz * c).normalize();
    return tileTilt.setFromUnitVectors(up, normal);
  }
  function terrain(state, altitude) {
    if (!altitude && !state.altitude) return;
    state.altitude = altitude;
    if (altitude) {
      const { x, z } = state.at;
      state.level = altitude(x, z);
      state.shadow.quaternion.copy(slope(state, x, z, 0.865, state.shadow)).multiply(flat);
      // Let the long back follow the ascent. On a traverse the legs
      // absorb more of the grade than the shoulders and seated rider.
      // Brace nearer level while the full weight passes through the
      // mounting stirrup, then settle into the grade under both feet.
      const weight = 0.45 + 0.55 * soft((state.pose.mix - 0.56) / 0.34);
      state.incline = weight * 0.806 * atan2(normal.z, normal.y);
      state.cant = -weight * 0.437 * atan2(normal.x, normal.y);
    } else {
      state.incline = state.cant = 0;
      state.shadow.position.y = state.shadeHeight;
      state.shadow.quaternion.copy(flat);
    }
  }
  function support(leg, state) {
    const { foot, shadow } = leg;
    const p = foot.position;
    const x = state.at.x + p.x * state.cos + p.z * state.sin;
    const z = state.at.z - p.x * state.sin + p.z * state.cos;
    const y = state.altitude(x, z) - state.level;
    const q = slope(state, x, z, 0.148);
    // Leave all gait state in the level frame. The next swing must
    // never inherit a change of elevation as extra toe clearance.
    leg.clearance = p.y;
    leg.pitch = foot.rotation.x;
    leg.yaw = foot.rotation.y;
    p.y += y;
    foot.quaternion.premultiply(q);
    shadow.position.y += y;
    shadow.quaternion.copy(q).multiply(flat);
  }
  function resetLeg(leg, state) {
    const { foot, base } = leg;
    foot.position.copy(base);
    foot.rotation.set(0, 0, 0);
    inWorld(leg.home, base, state.at, state.sin, state.cos);
    leg.heading = state.angle;
    leg.planted = true;
    leg.lift = leg.reset = leg.last = leg.since = 0;
    leg.shift = null;
  }
  function settle(leg, state, dt) {
    const { foot, base, start } = leg,
      p = foot.position;
    if (!leg.reset) {
      const delay = leg.planted && leg.front === leg.d > 0 ? 0.104 : 0;
      if (state.rest < delay) return;
      if (leg.planted && p.distanceToSquared(base) < 0.00004 && abs(foot.rotation.y) < 0.03) return;
      start.copy(p);
      leg.lastYaw = foot.rotation.y;
      leg.lastPitch = foot.rotation.x;
      leg.lastLift = leg.lift;
      leg.planted = false;
      leg.reset = 0.00001;
    }
    leg.reset = min(1, leg.reset + dt * 5.9);
    const t = leg.reset,
      w = soft(t);
    p.lerpVectors(start, base, w);
    p.y += 0.061 * sin(t * pi);
    foot.rotation.set(leg.lastPitch * (1 - w), leg.lastYaw * (1 - w), 0, "YXZ");
    leg.lift = clamp(leg.lastLift * (1 - w) + 0.224 * sin(t * pi));
    if (t >= 1) resetLeg(leg, state);
  }
  // Keep each foot on its own side of a pivot. A sweep around a
  // stationary chest can carry a planted heel much further sideways
  // than a running stride. Lift early, rather than moving the contact.
  function release(leg, phase, later) {
    const { foot, base, d } = leg;
    leg.planted = false;
    const start = leg.start.copy(foot.position);
    start.x = d * clamp(d * start.x, 0.089, 0.428);
    start.z = base.z + clamp(start.z - base.z, -0.577, 0.584);
    leg.lastPitch = foot.rotation.x;
    leg.lastYaw = foot.rotation.y;
    leg.lastLift = leg.lift;
    // Rejoining a gait during a settling step must leave enough time
    // for the raised foot to come down. Feed the offset back gradually.
    if (phase > 0.59) {
      leg.shift += phase - 0.59;
      phase = 0.59;
    }
    leg.since = phase;
    leg.reset = 0;
    return phase + later;
  }
  function overstep(before, now, lo, hi) {
    const slip = now - clamp(now, lo, hi);
    return slip ? min(1, abs(slip / (now - before))) : -1;
  }
  // Freeze the full contact and heading in world space through stance.
  // Resolve the partial frame at both ends of stance so a long frame
  // cannot pull a loaded shoulder backwards by a whole gallop step.
  function paw(leg, state, view, dt) {
    const { angle, pose, at, sin: s, cos: c, cycle, delta, duty, period, walk, trot, gallop } = state;
    const { foot, home, base, d, front } = leg,
      p = foot.position;
    if (leg.clearance !== null) {
      p.y = leg.clearance;
      foot.rotation.set(leg.pitch, leg.yaw, 0, "YXZ");
      leg.clearance = null;
      if (!state.altitude) leg.shadow.quaternion.copy(flat);
    }
    if (state.reset) resetLeg(leg, state);
    else if (!walk) {
      if (state.rest > 0.028) settle(leg, state, dt);
    } else {
      // Four-beat walk -> diagonal trot -> leading forefoot last at a
      // gallop. Limit phase correction so no foot ever plays backward.
      const step = front ? (d > 0 ? mix(0.75, 0.987, trot) : mix(0.25, 0.487, trot)) : d > 0 ? 0.5 : 0;
      const lead = front ? (d > 0 ? 0.573 : 0.42) : d > 0 ? 0.154 : 0;
      const shift = mix(step, lead, gallop);
      if (leg.shift === null || (state.depart && leg.planted)) leg.shift = shift;
      const correction = clamp(shift - leg.shift, -delta * 0.39, delta * 0.39);
      leg.shift += correction;
      let k = fract(cycle - leg.shift);
      const advance = delta - correction;
      const hold = period * duty * 0.5;
      const vx = state.side + pose.turn * base.z,
        vz = state.forward - pose.turn * base.x;
      // Open the stance on tight turns. The inside and outside hind
      // feet travel in opposite arcs even on a pivot with no run-up.
      const cross = soft((abs(vx) - 0.914) * 0.34);
      const leadX = d * (0.191 + 0.065 * cross) + clamp(vx * hold, -0.146, 0.146),
        leadZ = base.z + clamp(vz * hold, -0.272, 0.489);
      const land = !leg.reset && !leg.planted && k < leg.last;
      if (land) {
        const rest = clamp(k / advance);
        const x = leadX - (state.dx + state.yaw * base.z) * rest;
        const z = leadZ - (state.dz - state.yaw * base.x) * rest;
        p.set(d * clamp(d * x, 0.089, 0.428), 0, clamp(z, base.z - 0.578, base.z + 0.578));
        leg.planted = true;
        leg.heading = angle + pose.turn * hold - state.yaw * rest;
        inWorld(home, p, at, s, c);
        if (pose.mix > 0.6 && pose.speed > 0.15 && state.wasWalking)
          view.treads?.hoof?.(home.x, home.z, d > 0, front);
      }
      if (leg.reset) k = release(leg, k, 0);
      else if (leg.planted) {
        const beforeX = p.x,
          beforeZ = p.z;
        stance(p, home, at, s, c);
        leg.lift = 0;
        foot.rotation.set(0, wrap(leg.heading - angle), 0, "YXZ");
        const slip = max(
          (k - duty) / advance,
          overstep(d * beforeX, d * p.x, 0.096, 0.411),
          overstep(beforeZ, p.z, base.z - 0.531, base.z + 0.531),
        );
        if (!land && slip >= 0) {
          const elapsed = min(slip, 1);
          p.x = mix(p.x, beforeX, elapsed);
          p.z = mix(p.z, beforeZ, elapsed);
          k = release(leg, k - elapsed * advance, elapsed * advance);
        }
      }
      if (!leg.planted) {
        const t = clamp((k - leg.since) / max(0.001, 1 - leg.since)),
          w = soft(t);
        const clearance = 0.57 + 0.43 * soft((pose.speed - 0.5) / 2.7);
        const lift = clearance * sin(pi * t) ** 1.41,
          arc = sin(t * tau);
        const amplitude = 0.118 + 0.062 * trot + 0.134 * gallop + (front ? 0.036 : 0);
        // Preserve the folding knee and ankle on a restart halfway
        // through a settling step, even while the sole is still high.
        const follow = 1 - leg.lastLift;
        leg.lift = leg.lastLift * (1 - w) + follow * lift;
        // Sweep the toes back under the moving body just before touch,
        // instead of striking the ground at the full forward speed.
        const hook = (1 - t) * t ** 9 - t * (1 - t) ** 9;
        const swing = period * (1 - leg.since) * hook;
        const x = mix(leg.start.x, leadX, w) + vx * swing;
        p.x = d * clamp(d * x + 0.042 * lift, 0.089, 0.475);
        p.z = mix(leg.start.z, leadZ, w) + vz * swing;
        const pitch = follow * lift * ((front ? 0.57 : 0.39) + 0.457 * arc + 0.32 * gallop);
        p.y = leg.start.y * (1 - w) + amplitude * follow * lift;
        foot.rotation.set(leg.lastPitch * (1 - w) + pitch, mix(leg.lastYaw, pose.turn * hold, w), 0, "YXZ");
      }
      leg.last = k;
    }
    foot.userData.planted = leg.planted;
    leg.shadow.position.set(p.x, 0.034, p.z);
    leg.shadow.material.opacity = pose.mix * 0.67 * max(0.08, 1 - p.y * 2.91);
    if (state.altitude) support(leg, state);
    solve(leg, state.spine);
  }
  function motion(state, g, ride, dt) {
    const { pose, at } = state,
      angle = ride.angle,
      h = g.h;
    const moved = hypot(h.x - at.x, h.z - at.z),
      travel = max(moved, ride.distance - state.distance);
    const yaw = wrap(angle - state.angle);
    const reset = !state.ready || dt > 0.19 || travel > max(0.5, dt * 19) || abs(yaw) > max(0.34, dt * 7.5);
    state.reset = reset;
    const ds = reset ? 0 : hypot(travel, 0.887 * yaw);
    state.wasWalking = state.walk;
    state.walk = ds > 0.00002;
    state.depart = state.rest > 0.22 || !state.time;
    state.sin = sin(angle);
    state.cos = cos(angle);
    const dx = h.x - at.x,
      dz = h.z - at.z;
    const inv = dt > 0 ? 1 / dt : 0;
    state.dx = dx * state.cos - dz * state.sin;
    state.dz = dz * state.cos + dx * state.sin;
    state.yaw = yaw;
    if (reset) state.forward = state.side = 0;
    else {
      state.side = damp(state.side, state.dx * inv, 22, dt);
      const forward = damp(state.forward, state.dz * inv, 22, dt);
      state.forward += clamp(forward - state.forward, -62 * dt, 62 * dt);
    }
    state.at.set(h.x, 0, h.z);
    state.angle = angle;
    state.distance = ride.distance;
    const speed = ride.speed,
      actual = dt ? ds / dt : 0;
    const stride = 1.408 + 0.286 * min(14, speed) + 0.025 * abs(ride.turn);
    const targetG = soft((speed - 4.19) / 4.16),
      targetT = soft((max(speed, actual) - 1.61) / 2.06);
    if (reset) {
      state.trot = targetT;
      state.gallop = targetG;
      state.cycle = 0.083;
      state.moving = state.load = state.lean = state.steer = 0;
      state.prevSpeed = speed;
      state.time = 0;
    }
    state.time += dt;
    state.rest = state.walk ? 0 : state.rest + dt;
    state.trot = damp(state.trot, targetT, 13, dt);
    state.gallop = damp(state.gallop, targetG, 10, dt);
    // A snap to the next waypoint can end a turn mid-swing. Use the
    // same damped speed and yaw for both the trajectory and its period.
    state.period = clamp(stride / max(0.01, hypot(speed, 0.887 * ride.turn)), 0.325, 1.12);
    state.duty = min(1.072 / stride, mix(mix(0.637, 0.416, state.trot), 0.19, state.gallop));
    state.delta = ds / stride;
    state.cycle = fract(state.cycle + state.delta);
    state.moving = damp(state.moving, state.walk ? 1 : 0, state.walk ? 14 : 10, dt);
    state.steer = damp(state.steer, ride.turn, 10, dt);
    state.lean = damp(state.lean, clamp(-0.0079 * ride.turn * max(2.2, speed), -0.192, 0.192), 6.48, dt);
    state.load = damp(state.load, dt ? clamp((speed - state.prevSpeed) / dt / 22, -1, 1) : 0, 9, dt);
    state.prevSpeed = speed;
    state.ready = true;
    pose.angle = angle;
    pose.mix = clamp(ride.mix);
    pose.speed = speed;
    pose.turn = ride.turn;
    pose.gallop = state.gallop;
    pose.phase = tau * state.cycle;
  }

  function carriage(rig) {
    const {
      pose,
      spine,
      neck,
      head,
      ears,
      eyes,
      jaw,
      tail,
      time: t,
      moving: m,
      load,
      lean,
      steer,
      trot,
    } = rig;
    const p = pose.phase,
      g = pose.gallop,
      breathe = sin(t * 2.345 + 0.419) * 0.0056;
    const cant = sin(p - 0.95);
    const heave = mix(
      -cos(2 * p - 2.09) * (0.021 + 0.015 * trot),
      0.062 * cos(p + 0.812) + 0.022 * cos(2 * p + 0.78),
      g,
    );
    const pitch = m * mix(cant * 0.034, sin(p - 1.466) * 0.103, g) - 0.057 * load + rig.incline;
    const roll = lean + 0.03 * sin(p - 0.221) * m * (1 - 0.58 * trot) + rig.cant;
    const settle = abs(load) * 0.03;
    spine.position.set(
      -0.322 * lean + 0.024 * m * cos(p),
      height + breathe + m * heave - settle,
      load * 0.032 + sin(p + 1.02) * m * g * 0.029,
    );
    spine.rotation.set(pitch, 0, roll);
    const glance = sin(t * 0.836) * soft((sin(t * 1.063) - 0.16) * 1.35) * (1 - m);
    const earsUp = 0.052 * sin(t * 1.72);
    neck.rotation.set(
      0.17 * m * g + cos(p + 0.9) * 0.066 * m + load * 0.048 - 0.043 * sin(t * 1.31) * (1 - m),
      0.079 * glance + steer * 0.028,
      -lean * 0.233 + 0.023 * sin(p) * m,
    );
    head.rotation.set(
      0.023 - 0.063 * m * g + sin(p + 0.396) * 0.084 * m - 0.14 * load + 0.064 * sin(t * 1.683) * (1 - m),
      0.164 * glance + steer * 0.021,
      0.037 * glance - 0.02 * m * steer,
    );
    jaw.rotation.x = 0.014 + 0.017 * (1 + sin(t * 4.04)) + 0.059 * m * g * (0.5 + 0.5 * cos(p));
    tail.rotation.set(
      0.203 * m + 0.18 * m * sin(p + 1.432),
      0,
      -lean + 0.16 * sin(t * 2.079) + 0.272 * sin(p) * m,
    );
    pose.pitch = pitch;
    pose.roll = roll;
    bodyPoint(pose.seat, spine, 0, 1.43, -0.04);
    pose.bob = pose.seat.y - 1.43;
    const blink = clamp(abs(fract(t * 0.26 + 0.436) - 0.5) * 86, 0.041, 1);
    const bend = Math.tanh(0.592 * steer);
    for (let i = 0; i < 2; i++) {
      const d = sides[i],
        joint = rig.stirrups[i],
        line = rig.lines[i];
      const alert = soft((sin(t * 2.081 + i * 2.53) - 0.865) * 8);
      ears[i].rotation.set(
        earsUp + 0.234 * m,
        d * (0.073 + 0.397 * g * m - 0.368 * alert),
        d * (0.16 * alert - 0.139 * m - 0.45 * lean * d),
      );
      eyes[i].scale.y = blink;
      joint.rotation.x = sin(p + 0.46) * m * 0.114 - 0.168 * load;
      bodyPoint(pose.stirrups[i], spine, 0.425 * d, 0.658, 0.186);
      // With no rider at camp, loop the loose ends onto the front pair
      // of brass saddle studs. Live mounts always use both hand targets.
      const grip = rig.preview
        ? bodyPoint(pose.reins[i], spine, 0.324 * d, 1.244, 0.233)
        : bodyPoint(
            pose.reins[i],
            spine,
            0.153 * d + 0.081 * bend,
            1.91 + 0.013 * m * cos(p),
            0.456 + 0.026 * m * g,
          );
      const bit = line.end
        .copy(rig.bits[i])
        .applyQuaternion(head.quaternion)
        .add(head.position)
        .applyQuaternion(neck.quaternion)
        .add(neck.position);
      bodyPoint(bit, spine, bit.x, bit.y, bit.z);
      bow(line, grip, bit, d, pose, 0.012 * sin(p * 2 + 0.47) * m, 0.149 + 0.059 * abs(bend));
    }
  }

  // Dye only the original pigment, never a previous finish. All coats
  // share the same geometry, rest coordinates, animation and draw call.
  const names = ["赤麋", "苔影", "铜焰", "霜华"];
  const dyes = [
    null,
    [0x1c1619, 0x38251f, 0x644428, 0xe3c195, 0x0b352d, 0x10734a, 0x583321, 0xe6bb75],
    [0x16171c, 0x28191d, 0x4a2421, 0xb76e48, 0x681c19, 0xc13e1a, 0x592622, 0xffc46a],
    [0x615b61, 0xb7b2ac, 0xece4da, 0xfffcf2, 0x142b52, 0x345eaa, 0x16929f, 0xe6f2fc],
  ].map((r) => r?.map((hex) => new T.Color(hex)));
  function flecks(data) {
    const { parts, geom } = data,
      finish = geom.attributes.finish;
    const marks = new Float32Array(geom.attributes.position.count * 3);
    // Coordinates on the unposed skin keep the white spots attached
    // through the shoulder slide and the bend at the hock.
    for (const { joint, p, offset } of parts) {
      if (finish.getX(offset / 3) !== -2) continue;
      const tag = joint.userData.hartPattern;
      const shoulder = tag === "leg",
        neck = tag === "neck",
        rump = tag === "rump";
      if (!shoulder && !neck && !rump) continue;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2],
          j = offset + i;
        const spread = shoulder
          ? soft((y + 0.327) * 7) * soft((abs(x) - 0.036) * 14)
          : neck
            ? soft((0.596 - y) * 5) * soft((y - 0.12) * 8) * 0.692
            : soft((-z - 0.54) * 5) * soft((z + 1.03) * 8);
        marks[j] = z * 8.57 + x * 1.87;
        marks[j + 1] = (y - z * 0.216) * 11.3;
        marks[j + 2] = spread;
      }
    }
    geom.setAttribute("hartSpots", new T.BufferAttribute(marks, 3));
  }
  function dress(group, rig, id) {
    if (rig.coat === id) return;
    const data = group.userData.hitSurface;
    group.name = names[id];
    rig.coat = id;
    rig.forest.value = id === 1;
    if (!id && !rig.original) return;
    const { color, finish } = data.geom.attributes;
    const palette = dyes[id],
      tint = new T.Color();
    const raw = (rig.original ??= data.base.slice());
    data.base.set(raw);
    if (id)
      for (const { joint, p, offset } of data.parts) {
        const blanket = joint.userData.hartPattern === "blanket";
        for (let i = offset; i < offset + p.length; i += 3) {
          const kind = finish.getX(i / 3);
          const r = raw[i],
            g = raw[i + 1],
            b = raw[i + 2];
          if (kind === -2) {
            if (blanket) {
              tint.copy(palette[b > r ? (g > 0.08 ? 5 : 4) : g > 0.17 ? 7 : 6]);
            } else {
              const t = sqrt(max(r, g, b)),
                k = t < 0.364 ? 0 : t < 0.693 ? 1 : 2;
              const a = k === 0 ? t / 0.364 : k === 1 ? (t - 0.364) / 0.329 : (t - 0.693) / 0.231;
              tint.copy(palette[k]).lerp(palette[k + 1], clamp(a));
            }
          } else if (kind === -5) {
            if (id === 1) tint.setRGB(r * 0.67, g * 0.87, b * 0.74);
            else if (id === 2) tint.setRGB(r * 0.84, g * 0.61, b * 0.54);
            else tint.setRGB(0.363 * r, 0.417 * r, 0.686 * r);
          } else if (kind > 0.5 && kind < 1.5) {
            if (g > r) {
              if (id === 1) tint.setRGB(0.068 * g, 1.57 * g, 0.61 * b);
              else if (id === 2) tint.setRGB(2.9 * g, 0.43 * g, 0.067 * b);
              else tint.setRGB(0.095 * g, 1.24 * g, 2.57 * b);
            } else if (id === 1) tint.setRGB(0.843 * r, 1.042 * g, 1.112 * b);
            else if (id === 2) tint.setRGB(1.152 * r, 0.924 * g, 0.754 * b);
            else tint.setRGB(0.732 * r, 0.862 * r, 1.026 * r);
          } else if (kind === -4 && id === 3) {
            tint.setRGB(0.642 * r + 0.094 * g, 0.688 * r + 0.155 * g, 0.824 * r + 0.243 * g);
          } else continue;
          data.base[i] = tint.r;
          data.base[i + 1] = tint.g;
          data.base[i + 2] = tint.b;
        }
      }
    color.array.set(data.base);
    color.needsUpdate = true;
  }
  // Keep the game's etched metal, coat and leather shaders. The handover
  // uses a single opaque cutout, so the distant side never shines through
  // the rider. The narrow amber edge follows the animated vertices.
  const appearing = `
          float edge=hartMix*1.93-.506-.224*vHart.y+.047*sin(vHart.z*17.+vHart.x*11.);
          float coat=smoothstep(-.402,.397,edge);
          float dotScreen=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(dotScreen>coat)discard;
`;
  // Trophies stay in bone space on the GPU. Only the handover needs
  // their coordinates in the same frame as the articulated coat.
  function handover(shader, joint) {
    if (!joint) return "position";
    shader.uniforms.hartJoint = joint;
    shader.vertexShader = "uniform mat4 hartJoint;\n" + shader.vertexShader;
    return "(hartJoint*vec4(position,1.)).xyz";
  }
  function cast(draw, appear, joint) {
    // Keep the shadow map in sync with the visible silhouette when the
    // rider is halfway into the saddle. Reuse this depth pass on remount.
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
    if (joint) depth.customProgramCacheKey = () => "hart/depth/tack";
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.hartMix = appear;
      const local = handover(shader, joint);
      shader.vertexShader =
        "varying vec3 vHart;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vHart=" + local + ";",
        );
      shader.fragmentShader =
        "varying vec3 vHart; uniform float hartMix;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\n if(hartMix<.99999){" + appearing + "}",
        );
    };
    draw.customDepthMaterial = depth;
    draw.geometry.addEventListener("dispose", () => depth.dispose());
  }
  function emergence(source, appear, forest, joint) {
    const mat = source.clone();
    if (source.isShaderMaterial) mat.uniforms = { ...source.uniforms };
    mat.defaultAttributeValues = source.defaultAttributeValues;
    mat.onBeforeRender = source.onBeforeRender;
    mat.customProgramCacheKey = () => (joint ? "hart/tack/" : "hart/1/") + source.customProgramCacheKey();
    mat.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader, renderer);
      shader.uniforms.hartMix = appear;
      shader.uniforms.hartForest = forest;
      const local = handover(shader, joint);
      const vary = "varying vec3 vHart; varying vec3 vFreckles;\n";
      shader.vertexShader =
        vary +
        (joint ? "" : "attribute vec3 hartSpots;\n") +
        shader.vertexShader.replace(
          /void main\s*\(\s*\)\s*\{/,
          (m) => m + " vHart=" + local + "; vFreckles=" + (joint ? "vec3(0.);" : "hartSpots;"),
        );
      shader.fragmentShader =
        vary +
        "uniform float hartMix; uniform bool hartForest;\n" +
        shader.fragmentShader.replace(
          "#include <colorspace_fragment>",
          `
        if(hartForest && vFreckles.z>.01){
          vec2 uv=vFreckles.xy;
          uv.y+=.158*sin(uv.x*2.2)+.061*cos(uv.y*3.17);
          uv.x+=.5*mod(floor(uv.y),2.)+.062*sin(uv.y*3.);
          vec2 cell=floor(uv);
          vec2 offset=fract(sin(vec2(dot(cell,vec2(73.79,9.134)),dot(cell,vec2(21.293,7.967))))*943.26);
          float radius=.116+.101*offset.x;
          float dist=length((fract(uv)-.5-.324*(offset-.5))*vec2(.977,1.073));
          float aa=max(.027,fwidth(dist)*.65);
          float spot=1.-smoothstep(radius-aa,radius+aa,dist);
          vec3 cream=vec3(.917,.746,.527)*min(1.,.428+2.3*gl_FragColor.r);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,cream,.838*spot*vFreckles.z*smoothstep(.231,.431,offset.y));
        }
        if(hartMix<.99999){
          ${appearing}
          gl_FragColor.rgb+=vec3(.56,.255,.055)*max(0.,1.-abs(edge+.03)*3.);
        }
        #include <colorspace_fragment>`,
        );
    };
    return mat;
  }
  const fittings = [coronet, tassets, mantle];
  const labels = ["银叶冠", "熔铜甲裙", "月光羽披"];
  const jewels = [0x12e0c8, 0x6beba0, 0xff6926, 0x32cdff].map((c) => new T.Color(c));
  const blues = [0x3875af, 0x238a85, 0x9f4868, 0x6578d6].map((c) => new T.Color(c));
  function enamelWork(piece, coat) {
    const { color, finish } = piece.draw.geometry.attributes;
    const raw = piece.base;
    for (let i = 0; i < finish.count; i++) {
      const kind = finish.getX(i),
        j = i * 3;
      // Only undyed vanes have neutral pigments. Keep the white tips.
      const dye =
        kind === -3 && raw[j] === raw[j + 1] ? blues[coat] : kind > 1.3 && kind < 1.5 ? jewels[coat] : null;
      if (dye) color.setXYZ(i, raw[j] * dye.r, raw[j + 1] * dye.g, raw[j + 2] * dye.b);
    }
    color.needsUpdate = true;
    piece.coat = coat;
  }
  function fitting(rig, slot, level) {
    const f = new Form();
    fittings[slot](f, level);
    // Pack all finishes once, then detach the mesh from its temporary
    // bind group. Nothing is added to the stag's contacts or hit surface.
    const local = f.bake();
    Art.articulate(local, true, { local: true })();
    const { draw, base } = local.userData.hitSurface;
    draw.name = labels[slot];
    draw.geometry.attributes.position.setUsage(T.StaticDrawUsage);
    draw.geometry.attributes.normal.setUsage(T.StaticDrawUsage);
    (slot ? rig.body : rig.head).add(draw);
    if (slot === 2) {
      draw.position.set(0, 1.396, -0.695);
      draw.geometry.translate(0, -1.396, 0.695);
    }
    draw.geometry.computeBoundingSphere();
    const joint = { value: new T.Matrix4() };
    cast(draw, rig.appear, joint);
    return { draw, level, joint, base };
  }
  function equip(rig, levels) {
    const array = Array.isArray(levels) && levels.length === 3;
    if (!array && !rig.tack) return;
    for (let i = 0; i < 3; i++) {
      const n = array && levels[i];
      const level = Number.isInteger(n) && n > 0 && n <= 3 ? n : 0;
      let piece = rig.tack?.[i];
      if (piece && level !== piece.level) {
        Art.release(piece.draw);
        rig.tack[i] = piece = null;
      }
      if (!level) continue;
      if (!piece) {
        rig.tack ??= [];
        rig.tack[i] = piece = fitting(rig, i, level);
      }
      const { draw, joint } = piece;
      if (piece.coat !== rig.coat) enamelWork(piece, rig.coat);
      if (piece.source !== rig.source) {
        if (piece.source) draw.material.dispose();
        piece.source = rig.source;
        draw.material = emergence(rig.source, rig.appear, rig.forest, joint);
      }
      if (i === 2) {
        // The free ends lift on the stride, a little behind the tail.
        draw.rotation.x =
          0.008 * sin(rig.time * 2.17) +
          rig.moving * (0.039 + rig.gallop * 0.102 + 0.032 * sin(rig.pose.phase + 0.41));
      }
      if (rig.appear.value < 1) {
        draw.updateMatrix();
        joint.value.copy(draw.matrix);
        for (let bone = draw.parent; bone !== rig.spine.parent; bone = bone.parent)
          joint.value.premultiply(bone.matrix);
      }
    }
  }
  function create(group, rig) {
    const spine = node(group, "鞍架"),
      body = node(spine, "背脊", 0, -height, 0);
    const tail = torso(body),
      stirrups = saddle(body),
      head = headRig(body);
    const legs = [],
      lines = [];
    for (const d of sides) {
      legs.push(lowerLeg(group, d, true), lowerLeg(group, d, false));
      lines.push(newRein(group));
    }
    const shadow = Art.shadow(1.967, 3.294, 0.47);
    group.add(shadow);
    group.userData.champion = true;
    const articulate = Art.articulate(group, false, {
      local: true,
      rigid: true,
      bounds: new T.Sphere(vec(0, 1.511, 0.164), 2.493),
    });
    const data = group.userData.hitSurface;
    const { draw } = data;
    // Obtain the final bind views after the optional SIMD stream has
    // placed the bones into shared storage. The JS fallback uses these too.
    for (const line of lines) {
      const part = data.parts.find((q) => q.joint === line.joint);
      line.p = part.p;
      line.nor = part.n;
    }
    flecks(data);
    draw.name = "鹿皮、铜饰与织物";
    Object.assign(rig, head, {
      spine,
      body,
      tail,
      stirrups,
      legs,
      lines,
      shadow,
      articulate,
      draw,
      incline: 0,
      cant: 0,
      shadeHeight: shadow.position.y,
      appear: { value: 0 },
      forest: { value: false },
    });
    cast(draw, rig.appear);
  }
  function build() {
    const group = new T.Group();
    group.name = "赤麋";
    group.visible = false;
    const pose = {
      seat: vec(0, 1.43, -0.04),
      stirrups: sides.map((d) => vec(0.425 * d, 0.658, 0.186)),
      reins: sides.map((d) => vec(0.153 * d, 1.91, 0.456)),
      pitch: 0,
      roll: 0,
      bob: 0,
      phase: 0,
      gallop: 0,
      speed: 0,
      turn: 0,
      mix: 0,
      angle: 0,
    };
    rigs.set(group, { pose, at: vec(), ready: false, walk: false, time: 0, angle: 0, distance: 0, rest: 0 });
    return group;
  }
  function step(view, group, dt) {
    const g = view.game,
      ride = g.range?.ride,
      rig = rigs.get(group);
    const pose = rig.pose;
    group.visible = !!ride && ride.mix > 0;
    if (!group.visible) {
      pose.mix = pose.speed = pose.gallop = pose.turn = 0;
      rig.ready = false;
      return pose;
    }
    if (!rig.articulate) create(group, rig);
    const coat = g.s?.range?.coat,
      tack = g.s?.storm?.tack;
    dress(group, rig, Number.isInteger(coat) && coat >= 0 && coat <= 3 ? coat : 0);
    group.position.set(g.h.x, 0, g.h.z);
    group.rotation.y = ride.angle;
    const altitude = view.rangeGround?.userData?.highlands?.altitude,
      preview = ride.preview === true;
    if (
      !(dt > 0) &&
      rig.ready &&
      rig.preview === preview &&
      altitude === rig.altitude &&
      ride.angle === rig.angle &&
      ride.distance === rig.distance &&
      pose.mix === ride.mix &&
      g.h.x === rig.at.x &&
      g.h.z === rig.at.z
    ) {
      equip(rig, tack);
      return pose;
    }
    dt = Number.isFinite(dt) ? max(0, dt) : 0;
    rig.preview = preview;
    motion(rig, g, ride, dt);
    terrain(rig, altitude);
    carriage(rig);
    for (const leg of rig.legs) paw(leg, rig, view, dt);
    rig.appear.value = pose.mix;
    rig.shadow.material.opacity = 0.482 * pose.mix;
    rig.articulate();
    const current = rig.draw.material;
    if (current !== rig.fading && rig.source !== current) {
      rig.fading?.dispose();
      rig.source = current;
      rig.fading = emergence(current, rig.appear, rig.forest);
    }
    rig.draw.material = rig.fading;
    equip(rig, tack);
    return pose;
  }
  return { build, step };
})();
