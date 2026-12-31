"use strict";
// A courier peregrine and a black-sail raven. Lengths are metres, Y up,
// the bill towards +Z. The route owns the root transform and the clock.
const FrostFalcon = (() => {
  const { T, Form, tau, quill, horn, alloy, hide, chased, lit, lacquer } = Art;
  const { sin, cos, min, max, abs, sqrt, PI, floor } = Math;
  const sides = [-1, 1];
  const limit = (x, a = 0, b = 1) => max(a, min(b, x));
  const mix = (a, b, u) => a + (b - a) * u;
  function ease(x, a = 0, b = 1) {
    const u = limit((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  const V = (...a) => new T.Vector3(...a);
  const Q = () => new T.Quaternion();
  const colors = new Map();
  function tint(i) {
    if (!colors.has(i)) colors.set(i, new T.Color(i));
    return colors.get(i);
  }
  // Crown, mantle, coverts, breast, wing flash, cheek, carved plate, enamel.
  const plumage = [
    [0x16233b, 0x425975, 0x849ab0, 0xf3e2c2, 0xdeb379, 0xfff6da, 0xb77f3f, 0x38587c],
    [0x562822, 0x9b482a, 0xc9773a, 0xf0c88c, 0xeab760, 0xffebbc, 0xb89147, 0x30755b],
    [0x26232e, 0x4a525f, 0xb9babc, 0xe7e1cf, 0xe57035, 0xf5d3a1, 0x834437, 0xb23317],
    [0x384777, 0x94b4cc, 0xd3e2e9, 0xf6f2de, 0x6f97ad, 0xfff9df, 0xb28a54, 0x167585],
    [0x12111e, 0x252135, 0x484164, 0x282133, 0x854955, 0x7c6c8a, 0x7c5350, 0xab232a],
  ];
  const bone = horn(0xe6cca2),
    iron = alloy(0x393138),
    ink = horn(0x131523);
  const honey = horn(0xf4b847),
    gilt = chased(0xf6c36f),
    lamp = lit(0xffedb0);
  const strap = hide(0x57312a),
    stitching = hide(0xedb15e);
  const orbs = [new T.SphereGeometry(0.5, 7, 4), new T.SphereGeometry(0.5, 13, 8)];

  function mount(parent, node, name, x = 0, y = 0, z = 0) {
    node.name = name;
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  const joint = (p, name, ...xyz) => mount(p, new T.Bone(), name, ...xyz);
  const bake = (p, f, name, ...xyz) => mount(p, f.bake(), name, ...xyz);

  class Detail extends Form {
    constructor(r) {
      super();
      this.low = r.low;
    }
    orb(paint, x, y, z, w, h, l, rx, ry, rz) {
      const rich = !this.low && max(w, h, l) > 0.03;
      this.mesh(orbs[+rich], paint, x, y, z, w, h, l, rx, ry, rz);
    }
    sweep(paint, line, n = 6) {
      super.sweep(paint, line, this.low ? min(n, 4) : n);
    }
    stud(paint, x, y, z, r) {
      this.rock(paint, x, y, z, 2 * r, 2 * r, 2 * r);
    }
  }

  // A series of transverse elliptical stations. Front and rear lofts
  // share a normal at the belly seam, with pigment flowing around it.
  const vector = V(),
    tangent = V(),
    normal = V(),
    color = new T.Color();
  function loft(f, paint, sections, n, pigment) {
    if (f.low) n = max(6, floor(n * 0.57));
    const b = f.start(paint),
      start = b.p.length / 3;
    const row = n + 1;
    const at = (v, j, az) => {
      const [z, y, w, h] = sections[j];
      return v.set(w * sin(az), y - h * cos(az), z);
    };
    for (const [j, station] of sections.entries()) {
      const lo = max(0, j - 1),
        hi = min(sections.length - 1, j + 1);
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          az = tau * u;
        at(tangent, hi, az).sub(at(vector, lo, az));
        normal
          .set(station[2] * cos(az), station[3] * sin(az), 0)
          .cross(tangent)
          .normalize();
        f.vertex(b, at(vector, j, az), normal, u, j / (sections.length - 1));
        if (pigment) {
          pigment(color, -cos(az), vector, j);
          color.toArray(b.c, b.c.length - 3);
        }
        if (!j || !i) continue;
        const k = start + j * row + i;
        b.idx.push(k - row - 1, k - row, k, k - row - 1, k, k - 1);
      }
    }
  }

  // A curved vane with an asymmetric rachis, a nick in its trailing
  // edge, transverse bars and a fine tip. The long axis is local -Z.
  // Shorter rows on the same joint make the greater and lesser coverts.
  const profiles = [
    [
      [0, 0.26],
      [0.45, 0.99],
      [0.81, 0.86],
      [1, 0.045],
    ],
    [
      [0, 0.19],
      [0.19, 0.83],
      [0.47, 1],
      [0.67, 0.963],
      [0.71, 0.938],
      [0.78, 0.842],
      [0.929, 0.424],
      [1, 0.024],
    ],
    [
      [0, 0.26],
      [0.4, 0.956],
      [0.71, 1],
      [0.924, 0.67],
      [1, 0.091],
    ],
  ];
  function vane(f, r, length, width, paint, options = {}) {
    const {
      main = false,
      d = 1,
      y = 0,
      x = 0,
      z = 0,
      bend = 0,
      curve = 0,
      band,
      tip,
      shaft = false,
      slot = 0,
    } = options;
    const profile = profiles[f.low ? 0 : main ? 1 : 2];
    const b = f.start(quill(paint)),
      start = b.p.length / 3;
    const n = main && !f.low ? 4 : 2,
      row = n + 1;
    const marks = band && tint(band);
    for (const [j, [u, w]] of profile.entries()) {
      const camber = sin(u * PI) * bend - 0.038 * length * u * u;
      const slope = (PI * cos(u * PI) * bend) / length - 0.076 * u;
      const edge = r.enemy ? 1 - 0.674 * ease(u, 0.564, 0.955) : 1 - 0.256 * ease(u, 0.79, 1);
      for (let i = 0; i <= n; i++) {
        const k = (i * 2) / n - 1,
          v = abs(k),
          trailing = d * k < 0;
        const weight = trailing ? 1.134 : 0.866;
        const notch = main && !f.low && j === 4 && trailing && v > 0.9 ? 0.24 + slot * 0.41 : 1;
        const lateral = width * w * k * weight * edge * notch;
        const bar = marks && ((j === 2 && main) || (u > 0.65 && u < 0.77));
        vector.set(
          x + lateral + curve * u * u,
          y + camber - width * (0.175 * v + 0.087 * v * v) * w,
          z - length * u - (trailing ? 0.22 : 0.085) * abs(lateral)
        );
        normal.set(0.31 * k, 1, slope).normalize();
        f.vertex(b, vector, normal, i / n, u);
        color.copy(tint(paint));
        if (bar) color.lerp(marks, j === 2 ? 0.288 : 0.796);
        if (tip && u > 0.85) color.lerp(tint(tip), 0.832);
        color.multiplyScalar((0.63 + 0.46 * ease(u, 0, 0.623)) * (1 - 0.21 * v + 0.055 * k));
        color.toArray(b.c, b.c.length - 3);
        if (!j || !i) continue;
        const g = start + j * row + i;
        b.idx.push(g - row - 1, g - row, g, g - row - 1, g, g - 1);
      }
    }
    if (shaft && !f.low) {
      const rib = [];
      for (const u of [0.215, 0.462, 0.735, 0.969])
        rib.push([
          x + curve * u * u,
          y + sin(PI * u) * bend - 0.038 * length * u * u + 0.00036,
          z - length * u,
          (1.14 - u) * width * 0.041,
        ]);
      f.sweep(horn(r.palette[2]), rib, 3);
    }
  }

  // Short contour feathers and shaped armour scales share a curved
  // keel, but carry different UVs and surface treatments.
  function scale(f, paint, base, end, across, width, prominence, tip = null) {
    const a = V(...base),
      b = V(...end);
    const line = b.clone().sub(a).normalize(),
      side = V(...across);
    side.addScaledVector(line, -line.dot(side)).normalize();
    const out = line.clone().cross(side).normalize();
    const centre = a.clone().lerp(b, 0.519),
      left = centre.clone().addScaledVector(side, -width);
    const right = centre.clone().addScaledVector(side, width),
      ridge = centre.clone().addScaledVector(out, prominence);
    const p = [a, left, b, right].map((q) => q.toArray());
    const uv = [
      [0.5, 0],
      [0, 0.51],
      [0.5, 1],
      [1, 0.51],
    ];
    for (let j = 0; j < 4; j++) {
      const near = j === 1 || j === 2;
      f.face(
        near && tip ? tip : paint,
        [p[j], p[(j + 1) % 4], ridge.toArray()],
        [uv[j], uv[(j + 1) % 4], [0.5, 0.51]],
        [j ? 0.942 : 0.56, j === 3 ? 0.56 : 0.935, 1.106]
      );
    }
  }

  function torso(r) {
    const { palette: p, body, enemy, style, low } = r;
    const f = new Detail(r);
    const sky = tint(p[1]),
      breast = tint(p[3]),
      shadow = tint(p[0]);
    loft(
      f,
      quill(p[1]),
      [
        [-0.322, 0.026, 0.016, 0.011],
        [-0.276, 0.017, 0.059, 0.044],
        [-0.219, 0.008, 0.082, 0.073],
        [-0.137, 0.005, 0.101, 0.098],
        [-0.042, 0.002, 0.122, 0.118],
        [0.056, 0.003, 0.13, 0.134],
        [0.121, 0.008, 0.125, 0.137],
        [0.167, 0.019, 0.112, 0.118],
        [0.202, 0.034, 0.096, 0.098],
        [0.233, 0.061, 0.081, 0.079],
        [0.262, 0.072, 0.058, 0.062],
        [0.276, 0.082, 0.024, 0.031],
      ],
      22,
      (c, t, a, j) => {
        const light = ease(-t + 0.055 * sin(79 * a.z + 7 * t), -0.176, 0.291);
        c.copy(sky)
          .lerp(breast, light)
          .lerp(shadow, 0.17 * (1 - light) + 0.21 * (1 - ease(j, 0, 3)));
        c.multiplyScalar(0.97 + 0.088 * sin(j * 3.7 + 57 * abs(a.x)));
      }
    );
    // A barred breast, graduated from broad bars to fine spear marks.
    const rows = low ? 3 : 6;
    for (let i = 0; i < rows; i++) {
      const u = i / (rows - 1),
        z = mix(-0.189, 0.127, u),
        n = low ? 3 : 7;
      const w = 0.093 + 0.037 * ease(u, 0, 0.74);
      for (let j = 0; j < n; j++) {
        const az = ((j + 0.21 * (i % 2)) / (n - 1) - 0.5) * 1.82;
        const x = w * sin(az),
          y = 0.009 - (w + 0.008) * cos(az);
        const start = [x * 1.04, y + 0.007, z + 0.034],
          end = [x * 0.925, y + 0.01, z - 0.051];
        scale(f, quill(p[3]), start, end, [cos(az), sin(az), 0], low ? 0.033 : 0.023, 0.009);
        if (!low || i > 0) {
          const line = (u) => [x + u * cos(az), y + u * sin(az) - 0.001, z - 0.024 + 0.6 * abs(u)];
          f.face(quill(enemy ? p[2] : style === 1 ? p[1] : p[0]), [
            line(-0.011),
            [x, y - 0.005, z - 0.029],
            line(0.011),
            [x, y - 0.005, z - (style === 1 ? 0.002 : 0.022)],
          ]);
        }
      }
    }
    for (const d of sides) {
      const count = low ? 4 : 9;
      for (let j = 0; j < count; j++) {
        const u = j / (count - 1),
          z = 0.073 - 0.302 * u;
        const x = 0.109 - 0.034 * u,
          h = 0.049 - 0.041 * u;
        scale(
          f,
          quill(j % 2 ? p[1] : p[2]),
          [x * d, h, z + 0.012],
          [(x - 0.003) * d, h - 0.039, z - 0.102],
          [0, d, -0.14],
          0.033,
          0.017,
          quill(p[1])
        );
        if (!low)
          scale(
            f,
            quill(p[2]),
            [0.043 * d, h + 0.07, z + 0.015],
            [0.067 * d, h + 0.026, z - 0.114],
            [-1, 0, 0],
            0.036,
            0.009,
            quill(p[1])
          );
      }
      // Deep trousers hiding the upper leg in a fast stoop.
      f.orb(quill(p[3]), 0.058 * d, -0.063, -0.035, 0.11, 0.118, 0.185, 0.12, 0, d * 0.13);
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const a = j * 0.69;
        scale(
          f,
          quill(p[3]),
          [d * (0.073 + 0.026 * cos(a)), -0.079, -0.005 - 0.022 * j],
          [d * (0.086 + 0.016 * cos(a)), -0.123, -0.128 - 0.013 * j],
          [0, d, 0],
          0.018,
          0.012,
          quill(j % 2 ? p[4] : p[3])
        );
      }
    }
    bake(body, f, "Mantle and breast");
  }

  function skull(r) {
    const { body, palette: p, enemy, low, style, trim } = r;
    const head = joint(body, "Atlas", 0, 0.065, 0.191);
    const f = new Detail(r),
      hood = style === 3 && !enemy ? p[2] : p[0];
    const crown = tint(hood),
      throat = tint(enemy ? p[1] : p[5]);
    loft(
      f,
      quill(hood),
      [
        [-0.079, 0.016, 0.031, 0.023],
        [-0.039, 0.023, 0.069, 0.067],
        [0.005, 0.036, 0.091, 0.084],
        [0.054, 0.041, 0.099, 0.097],
        [0.092, 0.042, 0.095, 0.094],
        [0.131, 0.036, 0.081, 0.078],
        [0.159, 0.024, 0.059, 0.053],
        [0.173, 0.017, 0.031, 0.033],
      ],
      22,
      (c, t, v) => {
        const hoodEdge = ease(-t, -0.065, -0.065 + 0.332);
        c.copy(crown)
          .lerp(tint(p[1]), 0.379 * ease(t, 0.51, 0.971))
          .lerp(throat, hoodEdge)
          .multiplyScalar(0.92 + 0.104 * cos(v.z * 77));
      }
    );
    const eyes = [];
    for (const d of sides) {
      // Pale cheek, dark malar stripe, a raised orbital ridge that
      // casts a wedge over the living eye without hiding the pupil.
      const cheek = [
        [0.094, 0.041, 0.071],
        [0.091, 0.022, 0.112],
        [0.058, -0.011, 0.14],
        [0.051, -0.046, 0.106],
        [0.055, -0.063, 0.042],
        [0.071, -0.032, 0.002],
        [0.093, 0.017, 0.012],
      ].map(([x, y, z]) => [d * x, y, z]);
      for (let i = 0; i < cheek.length; i++)
        f.face(
          quill(enemy ? p[1] : p[5]),
          [cheek[i], cheek[(i + 1) % cheek.length], [d * 0.105, -0.004, 0.07]],
          [
            [0, 0],
            [0.97, 0.13],
            [0.16, 1],
          ],
          [0.921, 0.86, 1.05]
        );
      if (!enemy) {
        const tear = [
          [0.093, 0.047, 0.107, 0.009],
          [0.104, 0.024, 0.096, 0.017],
          [0.108, -0.006, 0.08, 0.021],
          [0.09, -0.038, 0.067, 0.016],
          [0.062, -0.071, 0.052, 0.003],
        ];
        const line = tear.map(([x, y, z, w]) => [
          [d * x, y, z - w],
          [d * x, y, z + w],
        ]);
        for (let i = 1; i < line.length; i++) f.face(quill(p[0]), [...line[i - 1], line[i][1], line[i][0]]);
      }
      f.sweep(quill(p[0]), [
        [d * 0.078, 0.087, 0.024, 0.014],
        [d * 0.092, 0.074, 0.086, 0.014],
        [d * 0.086, 0.069, 0.117, 0.011],
        [d * 0.057, 0.055, 0.146, 0.011],
        [d * 0.027, 0.049, 0.163, 0.007],
      ]);
      f.sweep(
        quill(enemy ? p[4] : p[5]),
        [
          [d * 0.087, 0.094, 0.018, 0.001],
          [d * 0.096, 0.087, 0.079, 0.004],
          [d * 0.082, 0.079, 0.123, 0.002],
        ],
        5
      );
      if (!low)
        for (let i = 0; i < 5; i++) {
          const h = 0.074 - 0.019 * i;
          scale(
            f,
            quill(i < 2 ? hood : p[1]),
            [0.094 * d, h, 0.052],
            [0.08 * d, h - 0.046, -0.073],
            [0, d, -0.1],
            0.021,
            0.013,
            quill(p[2])
          );
        }
      const eye = new Detail(r),
        iris = enemy ? lit(0xe63f1e) : horn(0xdb9435);
      const socket = enemy ? iron : honey;
      if (!low) eye.orb(socket, 0, 0, 0, 0.062, 0.052, 0.021);
      eye.orb(iris, 0, 0, 0.004, 0.055, 0.048, 0.022);
      eye.orb(ink, 0, 0, 0.01, 0.045, 0.042, 0.021);
      if (!low) eye.orb(enemy ? lit(0xff4c1d) : horn(0x67371a), 0, 0, 0.015, 0.034, 0.035, 0.019);
      eye.orb(enemy ? ink : horn(0x0a0a11), 0, 0, 0.022, 0.023, 0.026, 0.009);
      eye.stud(enemy ? lit(0xff9460) : lamp, -0.004 * d, 0.007, 0.027, 0.0039);
      if (!low) eye.stud(lamp, 0.006 * d, 0.003, 0.026, 0.0016);
      const lens = bake(head, eye, "Eye", 0.0805 * d, 0.044, 0.107);
      lens.rotation.y = d * 1.064;
      lens.scale.z = 0.736;
      eyes.push(lens);
      const crownFeathers = enemy ? 5 : style === 1 ? 4 : 3;
      for (let j = 0; j < crownFeathers; j++) {
        const reach = enemy ? 0.116 : style === 1 ? 0.094 : 0.056;
        const x = d * (0.015 + 0.017 * j),
          y = 0.133 - 0.006 * j;
        const height = enemy ? 0.037 : style === 1 ? 0.021 : style === 2 ? 0 : -0.027;
        scale(
          f,
          quill(hood),
          [x, y, 0.092],
          [x * 1.28, y + height - j * 0.008, -reach - 0.009 * j],
          [-1, 0, 0],
          0.021,
          0.014,
          quill(style === 1 && j % 2 ? p[4] : hood)
        );
      }
      if (enemy) {
        // Scavenged ivory across the temples and a ragged throat ruff.
        scale(
          f,
          bone,
          [d * 0.032, 0.082, 0.142],
          [d * 0.127, 0.094, -0.081],
          [0, d, 0],
          0.021,
          0.014,
          iron
        );
        for (let i = 0; i < 4; i++)
          scale(
            f,
            quill(p[2]),
            [d * 0.059, -0.027, 0.131 - i * 0.021],
            [d * (0.097 - 0.014 * i), -0.142, 0.046 - i * 0.037],
            [0, 0, -d],
            0.03,
            0.013,
            quill(p[0])
          );
      } else if (style === 2) {
        // A forged brow with heated rivets and a split black visor.
        const a = [d * 0.015, 0.118, 0.127],
          b = [d * 0.063, 0.136, 0.043];
        const c = [d * 0.095, 0.091, 0.023],
          e = [d * 0.091, 0.078, 0.115],
          k = [d * 0.059, 0.061, 0.158];
        const ridge = [d * 0.073, 0.112, 0.099];
        for (const [l, h] of [
          [a, b],
          [b, c],
          [c, e],
          [e, k],
          [k, a],
        ])
          f.face(
            iron,
            [l, h, ridge],
            [
              [0, 0],
              [1, 0],
              [0.5, 1],
            ],
            [0.884, 0.807, 1.41]
          );
        f.sweep(
          r.plate,
          [
            [...c, 0.005],
            [...e, 0.008],
            [...k, 0.004],
          ],
          5
        );
        f.sweep(
          trim,
          [
            [...c, 0.005],
            [...b, 0.006],
            [...a, 0.003],
          ],
          5
        );
        f.stud(lit(0xff7c2d), ...ridge, 0.008);
        if (!low) f.stud(lit(0xff9c44), ...e, 0.005);
      }
    }
    const cere = enemy ? iron : honey;
    const upper = enemy
      ? [
          [0.115, 0.024, 0.042, 0.033],
          [0.149, 0.021, 0.048, 0.036],
          [0.21, 0.015, 0.037, 0.032],
          [0.277, 0.004, 0.024, 0.023],
          [0.299, -0.012, 0.012, 0.019],
          [0.31, -0.029, 0.002, 0.006],
        ]
      : [
          [0.117, 0.014, 0.041, 0.035],
          [0.157, 0.015, 0.045, 0.037],
          [0.193, 0.01, 0.036, 0.035],
          [0.216, -0.007, 0.027, 0.036],
          [0.228, -0.031, 0.017, 0.029],
          [0.232, -0.054, 0.003, 0.004],
        ];
    loft(f, ink, upper, 14, (c, t, a, j) => {
      c.copy(tint(enemy ? 0x4b4254 : 0x68849b))
        .lerp(tint(0x13111d), ease(j, 1, 5))
        .multiplyScalar(0.78 + 0.296 * t);
      if (j <= 1) c.copy(tint(enemy ? 0x372b36 : 0xf7b146));
    });
    for (const d of sides) {
      f.orb(cere, d * 0.034, 0.019, 0.161, 0.029, 0.039, 0.053, 0, -0.18 * d);
      f.orb(ink, d * 0.046, 0.025, 0.172, 0.007, 0.009, 0.016, -0.216);
      if (!low)
        f.sweep(
          cere,
          [
            [0.081 * d, 0.007, 0.114, 0.002],
            [0.051 * d, -0.011, 0.151, 0.007],
            [0.029 * d, -0.018, 0.186, 0.002],
          ],
          5
        );
    }
    if (!enemy && (style === 2 || style === 3)) {
      scale(f, r.plate, [0, 0.122, 0.097], [0, 0.05, 0.169], [1, 0, 0], 0.021, 0.012, trim);
      f.sweep(
        trim,
        [
          [0, 0.123, 0.099, 0.008],
          [0, 0.102, 0.132, 0.011],
          [0, 0.064, 0.16, 0.004],
        ],
        6
      );
      f.stud(r.enamel, 0, 0.101, 0.139, 0.009);
    }
    bake(head, f, "Hood, cere and bill");
    const jaw = new Detail(r),
      l = enemy ? 0.158 : 0.079;
    loft(
      jaw,
      enemy ? ink : horn(0x4a3b33),
      [
        [-0.014, -0.002, 0.027, 0.013],
        [0.024, -0.001, 0.038, 0.018],
        [l * 0.8, -0.001, 0.024, 0.013],
        [l, 0.002, 0.008, 0.006],
      ],
      10
    );
    if (!low) jaw.orb(hide(0x89332a), 0, 0.011, l * 0.511, 0.047, 0.012, l * 0.92);
    const beak = bake(head, jaw, "Lower bill", 0, -0.021, 0.131);
    return { head, eyes, beak };
  }

  // A tether caught between the mandibles, with its own pendulum below
  // the jaw. Turn the parchment towards the square on the guest's perch.
  function letter(r) {
    const jess = new Detail(r),
      page = new Detail(r);
    const cord = hide(0xab2623),
      paper = lit(0xffdf99),
      gold = lit(0xffbf48);
    jess.sweep(cord, [
      [0, -0.023, 0.166, 0.006],
      [0, -0.052, 0.205, 0.007],
      [0, -0.073, 0.23, 0.007],
      [0, -0.082, 0.242, 0.008],
    ]);
    bake(r.head, jess, "Silk loop");
    page.face(horn(0x9e632d), [
      [-0.118, 0.004, 0],
      [0.121, 0.004, 0],
      [0.121, -0.151, 0],
      [-0.118, -0.151, 0],
    ]);
    for (const d of sides) {
      const z = 0.003 * d;
      page.face(paper, [
        [-0.109, 0, z],
        [0.109, 0, z],
        [0.109, -0.141, z],
        [-0.109, -0.141, z],
      ]);
      for (const k of sides) page.beam(cord, [0, -0.052, z * 2], [k * 0.107, -0.01, z * 2], 0.011);
      page.rock(lit(0xf12b19), 0, -0.074, z * 3, 0.097, 0.096, 0.025);
      page.rock(gold, 0, -0.074, z * 7, 0.032, 0.04, 0.012);
      page.face(cord, [
        [0, -0.087, z * 2],
        [d * 0.049, -0.179, z * 2],
        [d * 0.016, -0.161, z * 2],
      ]);
    }
    page.sweep(paper, [
      [-0.133, 0, 0, 0.023],
      [0.133, 0, 0, 0.023],
    ]);
    for (const d of sides) {
      page.sweep(cord, [
        [0.067 * d, 0, 0, 0.025],
        [0.081 * d, 0, 0, 0.025],
      ]);
      page.stud(gold, d * 0.134, 0, 0, 0.026);
    }
    return bake(r.head, page, "Invitation", 0, -0.082, 0.242);
  }

  // The bearer has a waxed brass-capped scroll case, a double bridle
  // and a little coloured knot. The bird keeps the player's flag dye.
  function harness(r) {
    const { enemy, style, body, low, trim, enamel, plate, cloth } = r;
    const f = new Detail(r);
    for (const d of sides) {
      const path = [
        [0, 0.136, 0.121, 0.017],
        [d * 0.062, 0.132, 0.128, 0.02],
        [d * 0.096, 0.092, 0.164, 0.018],
        [d * 0.108, 0.041, 0.193, 0.02],
        [d * 0.088, -0.014, 0.197, 0.018],
        [d * 0.058, -0.072, 0.183, 0.017],
        [0, -0.104, 0.151, 0.016],
      ];
      f.sweep(enemy ? iron : cloth, path, 7);
      if (!low) {
        f.sweep(
          trim,
          path.map(([x, y, z]) => [x + d * 0.009, y, z + 0.015, 0.0033]),
          5
        );
        f.sweep(
          stitching,
          path.slice(1, 6).map(([x, y, z]) => [x + d * 0.011, y + 0.002, z + 0.011, 0.0016]),
          4
        );
        for (const j of [1, 2, 4, 5]) {
          const [x, y, z] = path[j];
          f.stud(trim, x * 1.045, y + 0.004, z + 0.016, 0.005);
        }
      }
      const count = enemy || style === 1 || style === 3 ? 3 : 2;
      if (!enemy && style === 2) {
        const a = [d * 0.078, 0.128, 0.139],
          b = [d * 0.149, 0.104, 0.075];
        const c = [d * 0.134, 0.113, -0.098],
          dorsal = [d * 0.055, 0.143, -0.037];
        const ridge = [d * 0.112, 0.151, 0.014];
        for (const [l, h] of [
          [a, b],
          [b, c],
          [c, dorsal],
          [dorsal, a],
        ])
          f.face(iron, [l, h, ridge]);
        f.sweep(
          plate,
          [
            [...a, 0.006],
            [...b, 0.009],
            [...c, 0.004],
          ],
          5
        );
        f.sweep(
          enamel,
          [
            [...a, 0.005],
            [...ridge, 0.009],
            [...c, 0.005],
          ],
          5
        );
        f.stud(lit(0xff8134), ...ridge, 0.012);
        f.stud(trim, ...b, 0.008);
      }
      for (let i = 0; i < count; i++) {
        const k = d * (0.067 + 0.018 * i),
          y = 0.133 - 0.011 * i;
        const a = [k * 0.79, y, 0.152 - 0.032 * i],
          b = [k * 1.432, y - 0.022, 0.044 - 0.058 * i];
        if (!low)
          f.sweep(
            plate,
            [
              [...a, 0.007],
              [k * 1.176, y + 0.002, 0.095 - i * 0.046, 0.013],
              [...b, 0.003],
            ],
            6
          );
        scale(f, i === 1 ? enamel : plate, a, b, [-1, 0, 0], 0.043, 0.022, trim);
        if (style === 2 || enemy)
          f.sweep(
            iron,
            [
              [k, y + 0.011, 0.081 - 0.058 * i, 0.019],
              [1.45 * k, y + 0.066, 0.027 - 0.058 * i, 0.002],
            ],
            5
          );
        if (!low) {
          f.stud(
            style === 2 || enemy ? lit(0xfc7133) : enamel,
            k * 1.2,
            y + 0.011,
            0.095 - i * 0.046,
            0.0085
          );
          f.sweep(
            trim,
            [
              [...a, 0.003],
              [k * 0.841, y + 0.01, 0.077 - 0.045 * i, 0.0032],
              [...b, 0.001],
            ],
            4
          );
        }
      }
      if (!enemy) {
        const cargo = [
          [0, 0.132, 0.014, 0.013],
          [0.071 * d, 0.111, 0.015, 0.012],
          [0.119 * d, 0.051, 0.006, 0.015],
          [0.126 * d, -0.031, -0.009, 0.013],
          [0.118 * d, -0.072, -0.009, 0.014],
          [0.101 * d, -0.105, -0.009, 0.015],
        ];
        f.sweep(strap, cargo);
        f.sweep(
          cloth,
          [
            [0.091 * d, 0.041, 0.177, 0.014],
            [0.126 * d, -0.011, 0.139, 0.014],
            [0.125 * d, -0.047, 0.09, 0.016],
            [0.117 * d, -0.076, 0.003, 0.014],
          ],
          6
        );
        if (d < 0) {
          f.sweep(strap, [
            [-0.107, 0.014, 0.15, 0.014],
            [-0.126, -0.024, 0.114, 0.015],
            [-0.125, -0.05, 0.09, 0.016],
            [-0.116, -0.079, 0.09, 0.015],
            [-0.102, -0.109, 0.089, 0.014],
          ]);
          f.face(strap, [
            [-0.129, -0.051, 0.091],
            [-0.118, -0.071, -0.014],
            [-0.107, -0.101, -0.008],
            [-0.108, -0.099, 0.088],
          ]);
        } else {
          f.sweep(strap, [
            [0.101, -0.104, -0.009, 0.014],
            [0.041, -0.128, -0.009, 0.014],
            [-0.075, -0.121, -0.009, 0.015],
          ]);
        }
        if (!low) {
          f.sweep(
            stitching,
            cargo.slice(1, 5).map(([x, y, z]) => [x + 0.012 * d, y, z, 0.002]),
            4
          );
          f.turn(
            trim,
            d * 0.13,
            -0.048,
            0.09,
            [
              [-0.01, 0.023],
              [0, 0.026],
              [0.01, 0.021],
            ],
            1,
            9,
            0,
            0,
            PI / 2
          );
          f.stud(enamel, d * 0.14, -0.048, 0.09, 0.013);
        }
      }
    }
    f.turn(
      trim,
      0,
      -0.094,
      0.17,
      [
        [-0.015, 0.036],
        [0, 0.041],
        [0.011, 0.03],
        [0.012, 0],
      ],
      1,
      low ? 7 : 12,
      PI / 2 + 0.507
    );
    f.stud(enamel, 0, -0.1, 0.184, 0.024);
    if (!low) {
      f.sweep(
        trim,
        [
          [0, 0.121, 0.136, 0.008],
          [0, 0.144, 0.022, 0.011],
          [0, 0.123, -0.115, 0.006],
        ],
        6
      );
      for (let i = 0; i < 3; i++)
        scale(
          f,
          i === 1 ? trim : enamel,
          [0, 0.134, 0.128 - i * 0.045],
          [0, 0.15 - i * 0.005, 0.026 - 0.06 * i],
          [-1, 0, 0],
          0.039 - i * 0.004,
          0.021
        );
    }
    bake(body, f, "Hunting bridle");
    if (!enemy) {
      const box = new Detail(r);
      box.turn(
        cloth,
        0,
        0,
        0,
        [
          [-0.102, 0.026],
          [-0.087, 0.036],
          [0.078, 0.036],
          [0.112, 0.028],
        ],
        1,
        low ? 7 : 13,
        PI / 2
      );
      for (const d of sides) {
        box.turn(
          plate,
          0,
          0,
          0,
          [
            [0.076, 0.036],
            [0.095, 0.041],
            [0.111, 0.037],
            [0.112, 0],
          ],
          1,
          low ? 7 : 12,
          (d * PI) / 2
        );
        if (!low) {
          box.turn(
            trim,
            0,
            0,
            0,
            [
              [0.081, 0.04],
              [0.087, 0.041],
            ],
            1,
            12,
            (d * PI) / 2
          );
          box.turn(
            strap,
            0,
            0,
            0,
            [
              [0.039, 0.037],
              [0.059, 0.039],
            ],
            1,
            13,
            (d * PI) / 2
          );
          box.stud(trim, -0.041, 0, 0.05 * d, 0.005);
          box.hoop(trim, 0, 0, d * 0.113, 0.027, 0.0027, 0, 0, 0, 10);
          box.stud(enamel, 0, 0, d * 0.114, 0.012);
        }
      }
      box.turn(
        trim,
        -0.031,
        0,
        0,
        [
          [-0.003, 0.019],
          [0.011, 0.02],
          [0.012, 0],
        ],
        1,
        low ? 6 : 10,
        0,
        0,
        PI / 2
      );
      box.stud(hide(0xb72424), -0.044, 0, 0, 0.016);
      box.stud(lit(0xf9be5d), -0.057, 0, 0, 0.006);
      r.case = bake(body, box, "Sealed dispatch", -0.089, -0.122, 0.04);
    }
    const ribbons = [];
    for (const d of sides) {
      const start = joint(body, "Ribbon loop", d * 0.042, 0.116, -0.103);
      const links = [],
        count = low ? 3 : 6,
        length = (style === 3 ? 0.402 : enemy ? 0.286 : 0.339) / count;
      const width = enemy ? 0.029 : style === 3 ? 0.016 : 0.022;
      for (let i = 0; i < count; i++) {
        const a = width * (1 - (0.474 * i) / count),
          b = width * (1 - (0.474 * (i + 1)) / count);
        const l = new Detail(r);
        const torn = i === count - 1;
        l.face(cloth, [
          [-a, 0, 0],
          [a, 0, 0],
          [b, 0, -length - (torn ? 0.019 : 0)],
          [-b, 0, -length],
        ]);
        if (!low) {
          l.face(trim, [
            [0.74 * a, 0.001, 0],
            [a, 0.001, 0],
            [b, 0.001, -length],
            [0.74 * b, 0.001, -length],
          ]);
          if (torn)
            l.face(trim, [
              [-b, 0.001, -length],
              [b, 0.001, -length],
              [0, 0.001, -length - 0.021],
            ]);
        }
        links[i] = bake(i ? links[i - 1] : start, l, "Silk pennon", 0, 0, i ? -length : 0);
      }
      ribbons.push({ d, start, links });
    }
    r.ribbons = ribbons;
  }

  // Elbow and wrist turn independently around rigid upper and lower
  // links. The triangular propatagium spans all three points when the
  // leading edge changes length. Each remex has its own bending plane.
  const upperLength = 0.207,
    lowerLength = 0.267,
    handLength = 0.13;
  function remex(r, parent, d, primary, i, count) {
    const { low, enemy, palette: p, style } = r;
    const u = i / (count - 1),
      f = new Detail(r);
    const distance = primary ? mix(0.017, handLength, u) : lowerLength * mix(0.015, 0.963, u);
    const length = primary
      ? enemy
        ? 0.382 + 0.108 * sin(PI * 0.77 * u) + 0.028 * cos(6 * u * PI)
        : 0.355 + 0.031 * sin(PI * u) + 0.083 * u * u + 0.008 * (style === 2 && i % 2)
      : (enemy ? 0.297 : 0.247) + 0.139 * u + 0.034 * sin(PI * u);
    const width = (primary ? (enemy ? 0.049 : 0.055) : 0.058) * (low ? 1.32 : 1);
    const shaft = primary ? (style === 3 && !enemy ? p[1] : p[0]) : p[1];
    const bar = enemy
      ? primary
        ? 0x975e6d
        : p[2]
      : style === 2
        ? 0xd26539
        : primary && u > 0.61 && style === 0
          ? 0xead4b1
          : u < 0.91
            ? p[2]
            : p[4];
    vane(f, r, length, width, shaft, {
      main: true,
      d,
      bend: 0.017,
      curve: d * (primary ? -0.011 - 0.009 * u : 0.008),
      slot: enemy ? 0.86 : 0.38,
      band: bar,
      tip: enemy || style === 3 ? p[0] : style === 2 ? p[4] : primary && u > 0.66 ? p[5] : p[2],
      shaft: true,
    });
    // A raised row of overlapping greater coverts fans with each vane.
    if (!low || i % 2 === 0 || (primary && i === count - 1))
      vane(
        f,
        r,
        length * (primary ? 0.571 : 0.784),
        width * (low ? 1.22 : 1.044),
        style === 2 && !enemy ? (i % 3 ? p[0] : p[2]) : i % 3 ? p[1] : p[2],
        { d, y: 0.017, bend: 0.022, tip: enemy ? (primary ? 0xa52f34 : p[1]) : p[4] }
      );
    if (!low) {
      vane(f, r, length * (primary ? 0.383 : 0.562), width * 1.012, p[2], {
        d,
        y: 0.026,
        bend: 0.016,
        tip: p[1],
        curve: 0.011 * d,
      });
      if (!primary || u < 0.673)
        vane(f, r, length * 0.516, width * 0.977, enemy ? p[1] : p[3], {
          d,
          y: -0.014,
          bend: -0.008,
          tip: p[2],
          curve: 0.014 * d,
        });
    }
    // Leave a small shingle pitch between neighbouring blades. Never
    // duplicate a transparent surface or rely on draw order for overlap.
    const feather = bake(parent, f, primary ? "Primary" : "Secondary", 0, 0.0026 * (u - 0.5), -distance);
    const axis = joint(feather, "Remex tip", 0, -0.038 * length, -length);
    return { primary, u, feather, axis, length };
  }
  function wing(r, d) {
    const { body, low, enemy, palette: p } = r;
    const base = joint(body, "Scapula", d * 0.082, 0.049, 0.117);
    const shoulder = joint(base, "Humerus");
    const elbow = joint(shoulder, "Radius and ulna", 0, 0, -upperLength);
    const wrist = joint(elbow, "Carpometacarpus", 0, 0, -lowerLength);
    const knuckle = joint(wrist, "Outer socket", 0, 0, -handLength);
    const upper = new Detail(r),
      lower = new Detail(r),
      hand = new Detail(r);
    upper.sweep(
      quill(p[1]),
      [
        [0, 0, 0.023, 0.042],
        [0, 0, -0.089, 0.048],
        [0, 0, -upperLength, 0.032],
      ],
      9
    );
    lower.sweep(
      quill(p[2]),
      [
        [0, 0, 0.024, 0.032],
        [0, 0, -0.136, 0.034],
        [0, 0, -lowerLength, 0.021],
      ],
      8
    );
    hand.sweep(
      quill(p[1]),
      [
        [0, 0, 0.021, 0.029],
        [0, 0, -0.058, 0.023],
        [0, 0, -handLength, 0.009],
      ],
      7
    );
    bake(shoulder, upper, "Scapulars");
    bake(elbow, lower, "Coverts");
    bake(wrist, hand, "Alula base");
    const web = new Detail(r);
    web.face(
      quill(p[1]),
      [
        [0, 0, 0],
        [0, 0, 1],
        [1, 0, 0],
      ],
      [
        [0, 0],
        [1, 0],
        [0.5, 1],
      ],
      [0.9, 1.1, 0.61]
    );
    web.face(quill(p[2]), [
      [0, 0.002, 0],
      [0, 0.002, 1],
      [0.302, 0.002, 0.591],
      [0.41, 0.002, 0.067],
    ]);
    // The shorter coverts bridge the changing area between the elbow
    // and leading edge. X and Z are barycentric in this little triangle.
    for (const dorsal of sides) {
      const count = low ? 6 : 11;
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5) / count;
        const start = [0, dorsal * (0.036 - 0.014 * u), u];
        const end = [0.679 - 0.439 * u, dorsal * 0.034, u * 0.743 - 0.032];
        const backing = dorsal > 0 ? p[2] : enemy ? p[1] : p[3];
        scale(
          web,
          quill(backing),
          start,
          end,
          [0, 0, -dorsal],
          0.938 / count,
          0.013,
          quill(dorsal > 0 ? p[1] : backing)
        );
        if (!low)
          scale(
            web,
            quill(j % 3 ? p[1] : p[2]),
            [-0.068, dorsal * (0.052 - 0.015 * u), u],
            [0.323 - 0.123 * u, dorsal * 0.043, u * 0.829],
            [0, 0, -dorsal],
            0.79 / count,
            0.008,
            quill(backing)
          );
      }
    }
    // Mirror the bind frame, not the final transform. A negative
    // determinant in the rigid palette would invert one wing's light.
    if (d < 0)
      for (const { p, n } of web.parts.values()) {
        for (let i = 0; i < p.length; i += 3) {
          p[i] *= -1;
          n[i + 1] *= -1;
          n[i + 2] *= -1;
        }
      }
    const membrane = bake(base, web, "Propatagium");
    membrane.matrixAutoUpdate = false;
    const rim = new Detail(r);
    rim.sweep(
      quill(p[2]),
      [
        [0, 0, 0.014, 0.041],
        [0, 0.024, -0.128, 0.036],
        [0, 0.019, -0.277, 0.029],
        [0, 0, -0.384, 0.018],
      ],
      7
    );
    const edge = bake(base, rim, "Leading edge");
    const alula = new Detail(r);
    vane(alula, r, 0.163, 0.034, p[0], { d, bend: 0.017, tip: p[4], shaft: true });
    if (!low) vane(alula, r, 0.134, 0.029, p[2], { d, y: 0.009, x: 0.016, tip: p[4] });
    const thumb = bake(wrist, alula, "Alula", 0, 0.008, 0.002);
    const fan = [];
    for (const primary of [false, true]) {
      const n = primary ? (low ? 7 : 10) : low ? 6 : 10;
      for (let i = 0; i < n; i++) fan.push(remex(r, primary ? wrist : elbow, d, primary, i, n));
    }
    // Tertials sit above the shoulder and seal the inner edge of the fan.
    const skirts = [];
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const f = new Detail(r),
        u = i / (low ? 1 : 3);
      vane(f, r, 0.374 - 0.021 * u, 0.054, p[1], { d, main: !low, tip: p[2], bend: 0.038 });
      if (!low) vane(f, r, 0.225, 0.059, p[2], { d, y: 0.016, tip: p[4], bend: 0.032 });
      skirts.push({ u, node: bake(shoulder, f, "Tertial", 0, 0.028, -0.021 - 0.084 * u) });
    }
    return { d, enemy, base, shoulder, elbow, wrist, knuckle, membrane, edge, thumb, fan, skirts };
  }

  function rectrices(r) {
    const { body, palette: p, enemy, low, style } = r;
    const fan = joint(body, "Pygostyle", 0, 0.019, -0.231),
      feathers = [];
    const n = low ? 7 : 11;
    for (let i = 0; i < n; i++) {
      const f = new Detail(r),
        k = (2 * i) / (n - 1) - 1;
      const length = enemy ? 0.453 - 0.126 * abs(k) : 0.354 - 0.018 * k * k;
      const width = low ? 0.043 : 0.036;
      vane(f, r, length, width, i % 3 ? p[1] : p[0], {
        main: true,
        d: k < 0 ? -1 : 1,
        shaft: true,
        bend: 0.016,
        curve: k * 0.019,
        band: p[2],
        tip: enemy ? p[2] : style === 3 ? p[0] : p[5],
      });
      if (!low || !(i % 2))
        vane(f, r, length * 0.45, width * 1.116, p[2], { y: 0.019, tip: p[1], bend: 0.042 });
      const tail = bake(fan, f, "Rectrix", k * 0.056, 0.004 * (1 - abs(k)));
      const tip = joint(tail, "Tail tip", 0, -length * 0.038, -length);
      feathers.push({ k, tail, tip });
    }
    return { fan, feathers };
  }

  function talon(r, d) {
    const { body, palette: p, low, enemy } = r;
    const hip = joint(body, "Knee", d * 0.063, -0.085, 0.021);
    const hock = joint(hip, "Hock", 0, 0, -0.122);
    const foot = joint(hock, "Foot", 0, 0, -0.129);
    const femur = new Detail(r),
      shank = new Detail(r),
      pad = new Detail(r);
    const ankle = enemy ? horn(0x564551) : honey;
    femur.sweep(
      quill(p[3]),
      [
        [0, 0, 0, 0.036],
        [0, 0, -0.081, 0.026],
        [0, 0, -0.129, 0.018],
      ],
      7
    );
    shank.sweep(ankle, [
      [0, 0, 0.013, 0.014],
      [0, 0, -0.029, 0.017],
      [0, 0, -0.089, 0.011],
      [0, 0, -0.132, 0.015],
    ]);
    shank.turn(
      r.cloth,
      0,
      0,
      -0.044,
      [
        [-0.02, 0.018],
        [0.022, 0.018],
      ],
      1,
      low ? 5 : 8,
      PI / 2
    );
    if (!low) {
      for (const k of sides)
        shank.turn(
          r.trim,
          0,
          0,
          -0.044 + 0.019 * k,
          [
            [-0.003, 0.019],
            [0.003, 0.019],
          ],
          1,
          8,
          PI / 2
        );
      shank.stud(r.enamel, 0, 0.018, -0.044, 0.006);
      for (let i = 0; i < 3; i++)
        shank.turn(
          horn(0x8d5e41),
          0,
          0,
          -0.088 - 0.01 * i,
          [
            [0, 0.012],
            [0.003, 0.012],
          ],
          1,
          7,
          PI / 2
        );
    }
    bake(hip, femur, "Breeches");
    bake(hock, shank, "Jesses");
    pad.orb(ankle, 0, 0, 0, 0.043, 0.031, 0.045);
    bake(foot, pad, "Pad");
    const toes = [];
    for (let i = 0; i < 4; i++) {
      const hallux = i === 3,
        s = hallux ? -1 : 1;
      const reach = hallux ? 0.039 : i === 1 ? 0.052 : 0.046;
      const x = hallux ? 0 : (i - 1) * 0.014;
      const first = new Detail(r),
        claw = new Detail(r);
      first.sweep(
        ankle,
        [
          [0, 0, 0, 0.0074],
          [0, 0.003, s * 0.017, 0.0081],
          [0, -0.005, s * reach, 0.0068],
        ],
        5
      );
      claw.sweep(ankle, [
        [0, 0, -s * 0.008, 0.0068],
        [0, 0, s * 0.012, 0.0075],
      ]);
      claw.sweep(
        ink,
        [
          [0, 0, s * 0.011, 0.0065],
          [0, -0.005, s * 0.024, 0.0058],
          [0, -0.016, s * 0.029, 0.0038],
          [0, -0.029, s * 0.022, 0.0005],
        ],
        5
      );
      const digit = bake(foot, first, "Digit", x, -0.003, s * 0.006);
      const hook = bake(digit, claw, "Hook", 0, -0.005, s * reach);
      toes.push({ digit, hook, i, s });
    }
    return { d, hip, hock, foot, toes, railYaw: r.railYaw };
  }

  const xAxis = V(),
    yAxis = V(),
    zAxis = V(),
    matrix = new T.Matrix4(),
    absolute = Q();
  const S = V(),
    E = V(),
    W = V(),
    ray = V(),
    up = V(),
    armQ = Q(),
    wristQ = Q(),
    handQ = Q();
  // The long local -Z axes are carried by a moving span/chord frame.
  // Solve the local rotations against the actual parent, not last frame.
  function align(node, direction, dorsal, parent = null, result = absolute) {
    zAxis.copy(direction).normalize().negate();
    xAxis.crossVectors(dorsal, zAxis).normalize();
    yAxis.crossVectors(zAxis, xAxis);
    result.setFromRotationMatrix(matrix.makeBasis(xAxis, yAxis, zAxis));
    if (parent) node.quaternion.copy(parent).invert().multiply(result);
    else node.quaternion.copy(result);
  }
  function spar(d, sweep, tilt, direction) {
    direction.set(d * cos(sweep) * cos(tilt), sin(tilt), -sin(sweep) * cos(tilt));
    up.set(-d * cos(sweep) * sin(tilt), cos(tilt), sin(sweep) * sin(tilt));
  }
  function fan(node, d, sweep, beat, twist, fold, dx, dy, basis) {
    // Pitch the chord in the pressure plane, feather the trailing edge
    // on recovery, and finally roll each vane onto the flank to stow it.
    const a = cos(beat),
      b = sin(beat),
      h = sin(twist),
      k = cos(twist),
      u = cos(sweep),
      v = sin(sweep);
    ray.set(d * (a * u - b * h * v), b * u + a * h * v, -k * v);
    up.set(-d * b * k, a * k, h);
    ray.lerp(S.set(d * dx, dy, -sqrt(1 - dx * dx - dy * dy)), fold).normalize();
    up.lerp(S.set(d, 0.135, 0), fold);
    align(node, ray, up, basis);
  }
  function flyWing(w, a) {
    const { d, shoulder, elbow, wrist, edge, membrane } = w;
    const { time, phase, bank, hit, boost, fold, drive, perch } = a;
    const t = phase + 0.082 * d * bank + 0.054 * d * sin(time * 1.74);
    const stroke = drive * (1 + 0.116 * d * bank);
    const rise = (0.5 + 0.5 * cos(t)) ** 2;
    const lift = rise * stroke;
    const gust = stroke * 0.085 * d * bank + hit * (0.17 * d + 0.21);
    const shrug = 0.032 * sin(time * 3.173 + d * 0.278) * perch;
    const h1 = mix(0.105 + stroke * 0.737 * sin(t + 0.18) + gust, -0.251 + shrug, fold);
    const h2 = mix(0.073 + stroke * 0.941 * sin(t - 0.207) + gust, 0.208 - shrug, fold);
    const h3 = mix(0.082 + stroke * 1.129 * sin(t - 0.49) + gust, -0.243, fold);
    spar(d, mix(0.632 + 0.42 * lift, 1.368, fold), h1, E);
    align(shoulder, E, up, null, armQ);
    spar(d, mix(-0.577 - 0.204 * lift, -1.513, fold), h2, W);
    align(elbow, W, up, armQ, wristQ);
    spar(d, mix(0.078 + 0.351 * lift, 1.464, fold), h3, ray);
    align(wrist, ray, up, wristQ, handQ);
    E.multiplyScalar(upperLength);
    W.multiplyScalar(lowerLength).add(E);
    up.crossVectors(W, E).normalize().multiplyScalar(d);
    membrane.matrix.makeBasis(E.multiplyScalar(d), up, W);
    membrane.matrixWorldNeedsUpdate = true;
    align(edge, W, up);
    edge.scale.z = W.length() / 0.384;
    // The distal primaries lag the wrist, especially under load. The
    // alula peels away from the leading edge at low speed.
    const drag = -0.132 * stroke * cos(t - 0.24) + 0.074 * stroke + 0.035 * boost;
    const flip = 0.38 * lift;
    const banked = 0.792 * ease(fold, 0, 0.966) + 0.208 * fold;
    for (const { primary, u, feather } of w.fan) {
      const alpha = primary
        ? mix(1.512, w.enemy ? 0.061 : 0.307, u) + flip * (0.13 + u)
        : mix(1.966, 1.414, u) + flip * 0.131;
      const pressure = primary
        ? 0.086 + stroke * (0.892 + 0.231 * u) * sin(t - 0.42 - 0.31 * u) + gust
        : 0.091 + stroke * (0.79 + 0.157 * u) * sin(t - 0.149 - 0.214 * u) + gust;
      const finger = primary && w.enemy ? 0.072 * u * sin(PI * 6 * u + phase * 0.271) : 0;
      const camber = drag + stroke * (0.041 + 0.039 * u) * sin(1.7 * t + u * 1.7) + finger;
      fan(
        feather,
        d,
        alpha,
        pressure,
        camber,
        banked,
        primary ? -0.048 - 0.037 * u : 0.065 - 0.028 * u,
        primary ? 0.113 - 0.386 * u : 0.183 - 0.17 * u,
        primary ? handQ : wristQ
      );
    }
    for (const { u, node } of w.skirts)
      fan(
        node,
        d,
        1.618 - 0.203 * u,
        h1,
        drag * 0.791,
        banked,
        -0.059 + 0.077 * u,
        -0.06 + 0.183 * u,
        armQ
      );
    fan(w.thumb, d, -0.047 - 0.259 * lift, h3 + 0.108 * lift, drag, banked, 0.102, -0.321, handQ);
  }
  function steerTail(tail, a) {
    const { glide, boost, perch, bank, climb, phase, time, flight, drive, hit, fold } = a;
    const open = mix(
      0.294 + 0.117 * glide - 0.131 * boost + 0.172 * abs(bank) + 0.137 * abs(climb) + 0.194 * hit,
      0.057 + 0.014 * sin(2.74 * time),
      fold
    );
    tail.fan.rotation.set(
      mix(0.092 * drive * sin(phase - 0.946) + 0.128 * climb, 0.212 + 0.021 * sin(time * 3.31), perch),
      -0.171 * bank + 0.028 * perch * cos(2.73 * time),
      -0.235 * bank + 0.104 * hit,
      "YXZ"
    );
    for (const { k, tail: quill } of tail.feathers)
      quill.rotation.set(
        0.032 * flight * sin(phase - 1.221 + k * 0.197) - 0.089 * k * k,
        -open * k,
        -0.171 * k - 0.067 * bank,
        "YXZ"
      );
  }
  const foot = V(),
    pole = V(),
    axis = V(),
    down = V(),
    goal = Q(),
    rotation = new T.Euler();
  function grip(leg, body, a) {
    const { d, hip, hock, toes, railYaw } = leg;
    const { perch, bank, hit, time, phase, flight, boost, drive } = a;
    const shift = 0.016 * d * bank + 0.014 * drive * sin(phase - 0.85);
    // A moving standard needs the same toe lock as a perch while both
    // wings are still bearing weight. Fold and contact stay independent.
    const grab = max(ease(perch, 0.16, 0.955), a.grip);
    const toe = 0.653 + 0.082 * sin(4.37 * time + 1.47 * d);
    const flex = flight * (0.193 * hit + 0.075 * boost);
    // Maintain the perch in root space while the body breathes. The
    // hock points back, unlike a mammal's forward-facing knee.
    goal.copy(body.quaternion).invert();
    // The pad, not the nail, bears the load at y=-0.285. Distal
    // phalanges reach around both sides of the perch below this plane.
    foot
      .set(0.064 * d * cos(railYaw), -0.2695, 0.029 - 0.064 * d * sin(railYaw))
      .sub(body.position)
      .applyQuaternion(goal);
    goal.multiply(absolute.setFromEuler(rotation.set(0, railYaw, 0)));
    foot.lerp(
      S.set(d * (0.063 + 0.022 * hit), -0.101 + shift - flex * 0.143, -0.201 - 0.025 * boost + 0.019 * hit),
      1 - grab
    );
    axis.subVectors(foot, hip.position);
    const dist = limit(axis.length(), 0.008, 0.2506);
    const along = (dist * dist + 0.122 ** 2 - 0.129 ** 2) / (2 * dist);
    axis.normalize();
    pole
      .set(0.147 * d, 0, -1)
      .projectOnPlane(axis)
      .normalize();
    ray
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(pole, sqrt(max(0, 0.122 ** 2 - along ** 2)));
    down.set(d, 0, 0);
    align(hip, ray, down, null, armQ);
    ray.negate().addScaledVector(axis, dist);
    align(hock, ray, down, armQ, wristQ);
    absolute.setFromEuler(rotation.set(-0.061 - 0.128 * boost, d * 0.191 + PI, 0, "YXZ"));
    absolute.slerp(goal, grab);
    leg.foot.quaternion.copy(wristQ).invert().multiply(absolute);
    for (const { digit, hook, i, s } of toes) {
      const turn = (i === 3 ? d * 0.046 : i - 1) * (0.276 + 0.113 * grab);
      const standing = i === 3 ? 0.206 : 0.111;
      digit.rotation.set(
        s * mix(0.219 + 0.056 * sin(3.971 * time + i) + flex, standing, grab),
        turn,
        0,
        "YXZ"
      );
      hook.rotation.x = s * mix(toe + 0.123 * sin(time * 2.415 + i) + flex, i === 3 ? 0.641 : 0.667, grab);
    }
  }

  function signal(r, a) {
    const { time, drive, phase, boost, bank, hit, perch } = a;
    const flap = 0.089 * drive * sin(phase - 0.779);
    if (r.case) r.case.rotation.x = 0.074 + 0.091 * hit + flap * 0.41;
    for (const { d, start, links } of r.ribbons) {
      start.rotation.set(0.112 + flap, -d * 0.184, 0.09 * d);
      for (let j = 0; j < links.length; j++) {
        const u = (j + 1) / links.length,
          w = 5.82 * time - 4.891 * u + d * 0.43;
        const q = 0.135 + 0.043 * boost;
        const flex = sin(w) * q + 0.059 * drive * sin(phase - 1.162 - u * 2.41);
        const pitch = flex - 0.187 * u * perch + 0.17 * (1 - u) * perch;
        links[j].rotation.set(
          pitch,
          0.117 * cos(w * 0.762) - 0.072 * bank,
          -0.101 * d + 0.119 * sin(w + d * 0.276)
        );
      }
    }
    // The two ends of a broad strip belong to successive hinges.
    // Transport the width of the next link back to the upstream edge,
    // keeping the seam closed on a twist or a gust, also after seeking.
    for (const { next, p, rest, ends } of r.seams) {
      for (const i of ends)
        S.fromArray(rest, i)
          .sub(next.position)
          .applyQuaternion(next.quaternion)
          .add(next.position)
          .toArray(p, i);
    }
  }

  function seamBindings(r, parts) {
    const links = new Map();
    for (const ribbon of r.ribbons)
      for (let i = 1; i < ribbon.links.length; i++) links.set(ribbon.links[i - 1], ribbon.links[i]);
    const seams = [];
    for (const { joint, p } of parts) {
      const next = links.get(joint);
      if (!next) continue;
      const ends = [];
      for (let i = 0; i < p.length; i += 3) if (p[i + 2] < next.position.z * 0.5) ends.push(i);
      seams.push({ next, p, rest: p.slice(), ends });
    }
    return seams;
  }
  function action(r, u) {
    const time = u.time || 0,
      t = time + (u.beat || 0);
    const perch = ease(u.perch || 0),
      flight = 1 - perch;
    const dive = limit(u.dive || 0) * flight,
      hit = limit(u.hit || 0),
      boost = limit(u.boost || 0) * flight;
    const climb = limit(u.climb || 0, -1, 1) * flight,
      bank = limit(u.bank || 0, -1, 1) * flight;
    const phase = PI + 0.231 + tau * t * (r.enemy ? 2.118 : 2.734) + 0.271 * sin(t * 3.23);
    const glide = ease(sin(t * 1.938 - 0.21), 0.574, 0.947) * (1 - boost);
    const fold = perch + 0.927 * dive;
    const drive = (1 - 0.722 * glide) * (1 - fold) * (0.845 + 0.216 * boost + 0.061 * climb + 0.095 * hit);
    return { time, phase, flight, perch, fold, dive, hit, boost, climb, bank, glide, drive };
  }
  function carry(r, a) {
    const { body, head, eyes, beak } = r;
    const { time: t, phase, drive, flight, perch, dive, hit, boost, climb, bank, squat } = a;
    const breath = sin(4.761 * t);
    const look = 0.53 * sin(1.469 * t) + 0.179 * sin(3.674 * t);
    const flinch = hit * (0.523 + 0.277 * sin(39 * t));
    body.position.set(
      0.0031 * bank,
      0.0037 * breath - 0.023 * drive * sin(phase - 0.446) - 0.023 * hit - 0.051 * squat,
      0.006 * drive * cos(phase) - 0.025 * hit
    );
    const pitch =
      -0.457 * perch -
      0.377 * climb +
      0.412 * dive +
      0.091 * boost -
      0.069 * drive * cos(phase - 0.273) -
      0.118 * hit -
      0.012 * breath +
      0.15 * squat;
    const lean = 0.617 * bank + flinch * 0.361 + 0.024 * sin(2.158 * t) * flight;
    body.rotation.set(pitch, -0.165 * bank + 0.041 * hit, lean, "YXZ");
    // The head stabilises the gaze while the wings roll underneath it.
    head.rotation.set(
      -pitch * 0.687 - 0.018 - 0.092 * hit + 0.035 * sin(2.241 * t),
      perch * look - 0.113 * bank + 0.032 * sin(4.327 * t),
      -0.727 * lean - 0.126 * perch * cos(1.983 * t),
      "ZXY"
    );
    head.position.y = 0.064 + 0.007 * breath + 0.012 * perch;
    head.position.z = 0.191 + 0.014 * boost - 0.013 * hit;
    beak.rotation.x = 0.009 + 0.264 * hit + 0.057 * boost + 0.19 * perch * ease(sin(3.505 * t), 0.944, 1);
    if (r.note) {
      head.rotation.y *= 0.562;
      beak.rotation.x = 0.093;
      r.note.rotation.set(
        0.113 * sin(3.65 * t) - 0.682 * flight,
        1.03 + 0.09 * sin(3 * t),
        -0.164 + 0.12 * sin(2.596 * t) + 0.492 * flight + 0.08 * drive * cos(phase),
        "XZY"
      );
    }
    const blink = ease(cos(2.185 * t + 1.669), 0.994, 1);
    for (const eye of eyes) eye.scale.y = 1 - 0.94 * blink;
    for (const w of r.wings) flyWing(w, a);
    steerTail(r.tail, a);
    for (const leg of r.legs) grip(leg, body, a);
    signal(r, a);
  }

  const birds = new WeakMap();
  function create({
    enemy = false,
    style = 0,
    dye = 0,
    low = false,
    railYaw = 0,
    invitation = false,
  } = {}) {
    const root = new T.Group(),
      palette = plumage[enemy ? 4 : style] || plumage[0];
    root.name = enemy ? "黑帆巨鸦" : "信隼";
    const body = joint(root, "Keel");
    const r = {
      body,
      palette,
      style,
      enemy,
      low,
      railYaw,
      plate: alloy(palette[6]),
      enamel: lacquer(palette[7]),
      trim: enemy ? alloy(0x92878b) : style === 2 ? chased(0xb6c6d2) : gilt,
      cloth: hide(enemy ? 0x922532 : FrostFlagstaff.colors[dye] || FrostFlagstaff.colors[0]),
    };
    torso(r);
    Object.assign(r, skull(r));
    if (invitation && !enemy) r.note = letter(r);
    harness(r);
    r.wings = sides.map((d) => wing(r, d));
    r.tail = rectrices(r);
    r.legs = sides.map((d) => talon(r, d));
    const paint = Art.articulate(root, false, {
      local: true,
      rigid: true,
      bounds: new T.Sphere(V(), 1.476),
    });
    r.seams = seamBindings(r, root.userData.hitSurface.parts);
    root.userData.hitSurface.draw.castShadow = false;
    birds.set(root, { r, paint });
    pose(root);
    return root;
  }
  function pose(group, u = {}) {
    const bird = birds.get(group);
    if (!bird) return;
    const { r, paint } = bird,
      a = action(r, u);
    a.squat = limit(u.squat || 0) * a.perch;
    a.grip = limit(u.grip || 0);
    carry(r, a);
    group.userData.lightPulse = 0.574 * a.hit;
    paint();
    return a;
  }
  function dispose(group) {
    if (birds.delete(group)) Art.release(group);
  }
  return { create, pose, dispose };
})();
