"use strict";
// Greaves, tassets and harness are fitted to the same joints that
// carry the fighter's weight. A toe plate follows the ankle, the knee
// slides with the shin and the split apron rides over the thigh.
Art.panoply = (() => {
  const { pi, tau, alloy, hide, horn, lit, links, chased } = Art;
  const { leaf } = Art.craft;
  const { sin, cos } = Math;
  const both = [-1, 1],
    soot = alloy(0x201e29),
    sole = hide(0x26191c);
  const ironGrey = alloy(0x4c4a54),
    bone = horn(0xe6cda4);
  const palette = (p) => (p.armour ??= Art.armaments.kit(p));
  function ring(f, paint, y, r, h, q = 1.09, n = 10) {
    f.turn(
      paint,
      0,
      y,
      0,
      [
        [-h * 0.51, r * 0.957],
        [-h * 0.39, r],
        [h * 0.35, r],
        [h * 0.5, r * 0.944],
      ],
      q,
      n,
    );
  }
  // All courses, from the welt to the top edge, share the exact
  // section at each joint. The collar sweeps down behind the knee.
  function greave(f, p, d, t) {
    const wood = p.zone === 0,
      kiln = p.zone === 1;
    const n = 12,
      angle = (i) => (i * tau) / n;
    // Height at back, height at crest, radius, projection, tone.
    // Leave enough room behind the hinge for the crushed mail.
    const plan = [
      [-498, -492, 96, 101, 0.57],
      [-431, -433, 99, 105, 0.82],
      [-418, -414, 112, 123, 0.84],
      [-409, -402, 119, 132, 1.11],
      [-393, -389, 118, 131, 0.73],
      [-344, -343, 113, 127, 0.82],
      [-332, -328, 121, 137, 1.13],
      [-316, -312, 119, 138, 0.94],
      [-303, -302, 108, 128, 0.72],
      [-253, -238, 117, 151, 0.92],
      [-157, -171, 132, 163, 1.06],
      [-121, -143, 135, 175, 0.92],
      [-108, -116, 131, 193, 0.91],
      [-86, -52, 137, kiln ? 242 : 226, 1.02],
      [-73, 4, 132, 213, 1.15],
      [-58, 48, 123, 178, 0.95],
      [-51, kiln ? 72 : wood ? 64 : 98, 116, 141, 0.88],
      [-53, kiln ? 75 : wood ? 67 : 101, 111, 133, 1.12],
      [-64, 53, 103, 103, 0.64],
    ];
    const field = plan.map(([back, front, r, tip, light]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = angle(i - n / 2),
          c = cos(a),
          side = sin(a);
        const face = Math.max(0, c),
          peak = face ** (kiln ? 2 : 4);
        return [
          side * r,
          back + (front - back) * face ** (kiln ? 1.34 : 2.26),
          c * r * 1.08 + peak * (tip - r * 1.08),
          light * (0.982 + 0.27 * peak - 0.208 * cos(a * 4.0) + 0.126 * cos(a * 6)),
        ];
      }),
    );
    const body = ([x, y, z]) => new Art.T.Vector3(x * 0.001, y * 0.001, z * 0.001);
    function course(paint, lo, hi) {
      const m = hi - lo;
      Art.craft.relief(body, f, paint, n, m, (i, j) => field[lo + j][i], {
        wrap: true,
        // Keep columns 1, 2, 4 and 5 on both sides. The two that may
        // collapse sit directly beneath the round knee pivots.
        fast: [10, m],
      });
    }
    course(t.dark, 0, 1);
    course(t.skin, 1, 2);
    course(t.band, 2, 4);
    course(t.skin, 4, 5);
    course(t.band, 5, 8);
    course(p.steel, 8, 11);
    course(t.dark, 11, 12);
    course(t.steel, 12, 16);
    course(t.band, 16, 18);
    // Interpolate on the same diagonal as the hit surface. Rivets and
    // raised seams then sit on the curved steel even where it flares.
    function on(x, y, r = 0) {
      const a = Math.floor(x),
        b = Math.floor(y),
        u = x - a,
        v = y - b,
        i = a + n / 2;
      const start = field[b][i],
        end = field[b + 1][i + 1];
      const mid = u > v ? field[b][i + 1] : field[b + 1][i];
      const value = (k) =>
        start[k] * (1 - Math.max(u, v)) + mid[k] * Math.abs(u - v) + end[k] * Math.min(u, v);
      return [
        (value(0) + r * sin(angle(x))) * 0.001,
        value(1) * 0.001,
        (value(2) + r * cos(angle(x))) * 0.001,
      ];
    }
    // A peened head seats against the metal, leaving no hidden sphere
    // behind it. The ring vertices share the smooth convex normal.
    const T = Art.T;
    function stud(paint, x, y, h) {
      const point = new T.Vector3(),
        normal = new T.Vector3();
      const axis = new T.Vector3(sin(angle(x)), 0, cos(angle(x)));
      const side = new T.Vector3(axis.z, 0, -axis.x);
      const base = new T.Vector3(...on(x, y, -1.4));
      const bucket = f.start(paint),
        first = bucket.p.length / 3;
      f.vertex(bucket, point.set(...on(x, y, h)), axis, 0.5, 0.5, 1.139);
      for (let j = 0; j < 8; j++) {
        const a = j * pi * 0.25,
          u = cos(a),
          v = sin(a);
        point.copy(base).addScaledVector(side, 0.0146 * u);
        point.y += 0.015 * v;
        normal.copy(axis).multiplyScalar(0.47).addScaledVector(side, u);
        normal.y += v;
        f.vertex(bucket, point, normal.normalize(), 0.5 + 0.5 * u, 0.5 + 0.5 * v, 0.736);
        bucket.idx.push(first, first + 1 + j, first + 1 + ((j + 1) % 8));
      }
    }
    const ridge = (paint, r, ...points) =>
      f.sweep(
        paint,
        points.map(([x, y, h = 1]) => [...on(x, y, h), r * 0.001]),
        r < 6 ? 4 : 5,
      );
    // A fitted lower stud and the outer pin of the poleyn.
    f.rock(t.trim, ...on(2.7 * d, 4.52, 3), 0.039, 0.052, 0.047);
    f.rock(soot, ...on(2.7 * d, 4.52, 15), 0.024, 0.036, 0.03);
    f.rod(t.dark, d * 0.131, -0.068, 0.003, 0.135, 0.044, 0.135, 0, 0, pi / 2);
    f.rod(t.band, d * 0.155, -0.068, 0.003, 0.099, 0.019, 0.099, 0, 0, pi / 2);
    f.rock(t.paint, d * 0.168, -0.068, 0.003, 0.027, 0.06, 0.063);
    // A ridge over the tendon and two rear catches, cast into the rim.
    ridge(soot, 8, [-5, 6], [-5, 8], [-5, 9], [-5, 10], [-5, 12]);
    ridge(soot, 8, [5, 6], [5, 8], [5, 9], [5, 10], [5, 12]);
    for (const i of [9.86, 11.39]) stud(t.band, 4 * d, i, 13);
    const crest = wood
      ? [0.042, 0.51, 0.774, 0.436, 0.052]
      : kiln
        ? [0.421, 0.725, 0.729, 0.616, 0.369]
        : [0.061, 0.443, 0.83, 0.388, 0.035];
    const pos = ([x, y, z]) => new Art.T.Vector3(x, y, z);
    Art.craft.relief(
      pos,
      f,
      t.paint,
      4,
      4,
      (i, j) => {
        const x = ((i - 2) * crest[j]) / 2;
        return [...on(x, j + 12, i === 2 ? 6 : i % 2 ? 3 : -1), i === 2 ? 1.11 : 0.863];
      },
      { normal: [4, 4], fast: [2, 4] },
    );
    ridge(t.trim, 4, [0, 12, 7], [0, 13, 7], [0, 14, 7], [0, 15, 7], [0, 16, 7]);
    if (wood) {
      for (let j = 0; j < 3; j++) {
        const y = 11.616 - j * 1.16;
        ridge(j % 2 ? t.skin : t.band, 7, ...[-2, -1, 0, 1, 2].map((k) => [k * d, y - 0.265 * k, 2]));
        stud(bone, 2 * d, y - 0.53, 19);
      }
    } else if (kiln) {
      for (const s of both) {
        ridge(
          t.band,
          8,
          [s * 0.77, 7],
          [s, 8],
          [s * 1.31, 9],
          [s * 1.529, 10],
          [s * 1.65, 11],
          [s * 1.75, 12],
          [s * 1.88, 13],
          [s * 1.78, 14],
        );
        for (const [x, y] of [
          [1.31, 9],
          [1.65, 11],
          [1.88, 13],
        ])
          stud(t.border, s * x, y, 21);
      }
      for (let i = -1; i <= 1; i++) ridge(soot, 5, [i * 0.424, 9.333], [i * 0.424, 10], [i * 0.424, 10.47]);
    } else {
      for (const s of both) {
        ridge(
          t.trim,
          6,
          [0, 7],
          [s * 0.42, 8],
          [s * 0.77, 9],
          [s * 1.151, 10],
          [s * 1.531, 11],
          [s * 1.872, 12],
          [s * 2, 13],
        );
        leaf(f, t.steel, t.border, on(s * 0.792, 9), on(s * 1.464, 11, 0.6), 0.024, t.seed);
      }
      leaf(f, t.band, t.trim, on(d * 3.2, 12), [d * 0.161, 0.097, -0.118], 0.037);
    }
  }

  function sabatons(foot, boot, thigh, p, d) {
    if (p.hero) return;
    const t = palette(p),
      wood = p.zone === 0,
      kiln = p.zone === 1;
    const bronze = t.band;
    const plate = wood ? t.skin : kiln ? chased(0x3a3038) : chased(0x495d78);
    Art.legArmor.march(foot, p.zone, d, t, sole);
    // Rear heel decorations are side-specific and clear the opposite
    // boot during a crossing step.
    if (wood) {
      for (const s of [-1, 0, 1]) {
        const x = s * 0.077 - d * 0.014;
        const edge = Math.abs(s);
        foot.sweep(
          bone,
          [
            [x, -0.505 - 0.022 * edge, 0.272, 0.021],
            [x, -0.468 - 0.026 * edge, 0.324 - 0.021 * edge, 0.03],
            [x, -0.494 - 0.022 * edge, 0.39 - 0.029 * edge, 0.022],
            [x, -0.543 - 0.01 * edge, 0.42 - 0.026 * edge, 0.013],
            [x, -0.592, 0.427 - 0.026 * edge, 0.001],
          ],
          6,
        );
      }
      foot.rock(t.skin, d * 0.109, -0.501, 0.013, 0.071, 0.147, 0.169);
      foot.rock(bronze, d * 0.141, -0.493, 0.017, 0.024, 0.069, 0.069);
    } else if (kiln) {
      foot.rock(t.steel, d * 0.119, -0.487, -0.014, 0.094, 0.159, 0.156);
      foot.rod(bronze, d * 0.17, -0.487, -0.014, 0.101, 0.026, 0.101, 0, 0, pi / 2);
      foot.rod(t.seed, d * 0.186, -0.487, -0.014, 0.041, 0.011, 0.041, 0, 0, pi / 2);
    } else {
      leaf(foot, t.steel, t.border, [0.061 * d, -0.47, -0.066], [0.141 * d, -0.359, -0.254], 0.033);
      foot.sweep(
        t.trim,
        [
          [d * 0.09, -0.471, -0.064, 0.024],
          [d * 0.098, -0.474, -0.174, 0.023],
          [d * 0.082, -0.428, -0.266, 0.003],
        ],
        6,
      );
    }
    if (p.mage) return;
    greave(boot, p, d, t);
    thigh.turn(
      links(0x605967),
      0,
      0,
      0,
      [
        [-0.437, 0.101],
        [-0.424, 0.118],
        [-0.37, 0.13],
        [-0.329, 0.127],
      ],
      1.066,
      12,
    );
    ring(thigh, t.band, -0.344, 0.151, 0.03, 1.092, 12);
    for (let j = 0; j < 2; j++) {
      const y = -0.219 + j * 0.111;
      thigh.box(plate, d * 0.146, y, 0.013, 0.039, 0.128, 0.203, 0, d * 0.063, 0.086 * d);
      thigh.rock(t.border, d * 0.168, y - 0.019, 0.064, 0.031, 0.031, 0.031);
    }
  }
  function tasset(f, p, d) {
    const t = palette(p);
    const kiln = p.zone === 1,
      grove = p.zone === 0;
    const point = (u, v, r) => {
      const width = 0.139 + 0.052 * v;
      return [
        d * (0.014 + 0.015 * v + width * u),
        1.067 - (0.481 - 0.084 * u) * v + 0.012 * sin(pi * u) * v,
        0.251 + 0.091 * v - 0.023 * u * v - 0.006 * u + 0.013 * sin(u * pi) + r,
      ];
    };
    function surface(paint, x0, x1, y0, y1, depth, lip = 0) {
      const a = point(x0, y0, depth),
        b = point(x1, y0, depth),
        c = point(x0, y1, depth + lip),
        e = point(x1, y1, depth + lip);
      f.face(paint, d > 0 ? [a, c, e, b] : [b, e, c, a]);
    }
    // Strips across the fabric make it catch the light in a shallow fold.
    for (let j = 0; j < 5; j++) surface(p.cloth, j * 0.2, (j + 1) * 0.2, 0, 1, 0);
    for (const u of [0.024, 0.899]) {
      surface(t.band, u, u + 0.052, 0.01, 0.984, 0.002);
      surface(t.trim, u + 0.016, u + 0.036, 0.337, 0.944, 0.004);
    }
    surface(t.trim, 0.031, 0.964, 0.956, 0.997, 0.009);
    surface(t.paint, 0.101, 0.91, 0.897, 0.929, 0.012);
    const n = p.mage ? 1 : kiln ? 4 : 3;
    for (let j = 0; j < n; j++) {
      const start = 0.036 + 0.143 * j;
      for (const [u, v] of [
        [0.057, 0.415],
        [0.415, 0.629],
        [0.629, 0.961],
      ]) {
        surface(j % 2 ? t.dark : t.steel, u, v, start, start + 0.131, 0.004, 0.013);
        surface(j === n - 1 ? t.trim : t.band, u, v, start + 0.129, start + 0.157, 0.017, -0.001);
      }
      for (const u of [0.174, 0.829]) {
        const pos = point(u, start + 0.082, 0.017);
        f.rock(t.border, ...pos, 0.012, 0.014, 0.011);
      }
      surface(soot, 0.359, 0.673, start + 0.054, start + 0.097, 0.018);
      if (kiln) surface(t.seed, 0.389, 0.611, start + 0.061, start + 0.079, 0.019);
    }
    const end = 0.184 + (n - 1) * 0.143;
    leaf(
      f,
      grove ? bone : t.band,
      t.border,
      point(0.5, end, 0.021),
      point(0.51, 0.919, 0.026),
      0.034,
      t.seed,
      0.327,
    );
    // The rounded leather tab loops back over the metal band.
    for (const u of [0.292, 0.761]) {
      f.sweep(
        t.skin,
        [
          [...point(u, -0.031, 0.014), 0.014],
          [...point(u, 0.028, 0.018), 0.016],
          [...point(u, 0.094, 0.022), 0.014],
        ],
        5,
      );
      f.rock(t.trim, ...point(u, 0.083, 0.041), 0.019, 0.016, 0.014);
    }
  }
  function habit(f, p, t) {
    // Deep box pleats break into a fan below the belt. A broken
    // highlight on the nap follows every fold down to the weighted hem.
    const rows = [0, 0.074, 0.169, 0.278, 0.479, 0.738, 1];
    const radial = [-0.016, -0.007, 0.003, 0.002],
      tone = [0.511, 0.783, 1.126, 0.944];
    Art.craft.relief(
      (v) => new Art.T.Vector3().fromArray(v),
      f,
      p.cloth,
      72,
      6,
      (i, j) => {
        const v = rows[j],
          x = (i * tau) / 72;
        const a = x + 0.032 * Math.sin(x * 3 + 0.547) * v;
        const r = 0.402 - 0.116 * v + radial[i % 4] + 0.005 * Math.sin(5 * a + 2 * v);
        const skirt = 0.179 + v * 0.927 - 0.014 * cos(a * 6);
        return [
          sin(a) * r,
          skirt,
          0.891 * r * cos(a),
          tone[i % 4] * (0.912 + 0.122 * Math.cos(v * 4.35 - 2.44)),
        ];
      },
      { wrap: true, normal: [54, 5], fast: [36, 3] },
    );
    for (let i = 0; i < 18; i++) {
      const a0 = (tau * i) / 18,
        a1 = a0 + tau / 18;

      if (i % 2 === 0) {
        const a = (a0 + a1) * 0.5;
        const x = sin(a) * 0.377,
          z = cos(a) * 0.338;
        f.rock(t.band, x, 0.408, z, 0.049, 0.118, 0.026, 0, a);
        f.rock(t.seed, sin(a) * 0.385, 0.419, cos(a) * 0.349, 0.023, 0.045, 0.019, 0, a);
      }
    }
    for (const y of [0.194, 0.221, 0.317]) {
      const r = 0.411 - 0.142 * (y - 0.19);
      f.turn(
        y === 0.221 ? t.paint : t.trim,
        0,
        y,
        0,
        [
          [-0.011, r],
          [0, r + 0.004],
          [0.011, r],
        ],
        0.886,
        22,
      );
    }
  }
  // A single catenary connects the two pouch buckles. Lean its plane
  // over the tassets and sample in arc length so the spacing stays
  // uniform, including the lowest link. The whole chain rides the belt.
  function pendant() {
    const { Vector3, Quaternion, Matrix4, BufferGeometry, TorusGeometry } = Art.T;
    const half = 0.218,
      slack = 0.168,
      tilt = 0.88;
    const out = new Vector3(0, sin(tilt), cos(tilt));
    const length = slack * Math.sinh(half / slack);
    const seats = Array.from({ length: 11 }, (_, i) => {
      const arc = length * (i / 5 - 1);
      const sag = Math.hypot(slack, length) - Math.hypot(slack, arc);
      return new Vector3(slack * Math.asinh(arc / slack), 1.087 - cos(tilt) * sag, 0.31 + sin(tilt) * sag);
    });
    // Extend both straight shanks without stretching the wire. Keep all
    // six corners even in the software renderer or the end hole closes.
    const link = new BufferGeometry().copy(new TorusGeometry(0.017, 0.005, 3, 6));
    const p = link.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setX(i, x + Math.sign(x) * 0.0209);
    }
    const path = seats.slice(1).map((v, i) => v.clone().sub(seats[i]).normalize());
    const links = seats.map((pos, i) => {
      const x = new Vector3().addVectors(path[i - 1] || path[i], path[i] || path[i - 1]).normalize();
      const y = new Vector3().crossVectors(out, x).normalize();
      y.applyAxisAngle(x, i % 2 ? -pi / 4 : pi / 4);
      const z = new Vector3().crossVectors(x, y);
      const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
      return { pos, q };
    });
    return (f, paint) => {
      for (const { pos, q } of links) f.mesh(link, paint, pos.x, pos.y, pos.z, 1, 1, 1, q);
    };
  }
  const beltChain = pendant();
  const nail = new Art.T.OctahedronGeometry(0.5, 0);
  const pin = new Art.T.CylinderGeometry(0.5, 0.5, 1, 6);

  function harness(f, p, gown) {
    const t = palette(p);
    if (gown) habit(gown, p, t);
    for (const y of [1.051, 1.158]) {
      f.turn(
        t.band,
        0,
        y,
        0,
        [
          [-0.009, 0.317],
          [0.002, 0.326],
          [0.012, 0.313],
        ],
        0.811,
        18,
      );
    }
    for (const d of both) {
      // Round punch holes and an overstitched leather strap behind the buckle.
      f.box(t.skin, d * 0.193, 1.076, 0.226, 0.118, 0.111, 0.043, 0, d * 0.672);
      f.box(t.paint, d * 0.207, 1.108, 0.242, 0.134, 0.057, 0.029, 0, d * 0.714);
      if (p.boss || p.elite || p.mage) f.rock(t.trim, d * 0.218, 1.087, 0.291, 0.028, 0.026, 0.095);
      else f.rock(t.trim, d * 0.218, 1.087, 0.261, 0.038, 0.035, 0.026);
      for (let k = 0; k < 5; k++) {
        // The pouch covers one punch. The furnace belt also has a flask.
        if (p.crowned && (k === 1 || (p.zone === 1 && k === 3))) continue;
        const a = d * (0.335 + 0.257 * k);
        f.mesh(
          nail,
          k === 3 ? t.trim : t.band,
          0.328 * sin(a),
          1.113,
          0.256 * cos(a),
          0.021,
          0.036,
          0.026,
          0,
          a,
        );
      }
      for (let k = 0; k < 3; k++) {
        const start = [0.059 * d, 1.211 + 0.087 * k, 0.243 + 0.016 * k];
        f.sweep(
          k === 0 ? t.trim : t.band,
          [
            [...start, 0.009],
            [0.169 * d, 1.211 + 0.087 * k, 0.207 + 0.015 * k, 0.009],
            [0.248 * d, 1.219 + 0.09 * k, 0.117 + 0.016 * k, 0.006],
            [0.287 * d, 1.218 + 0.088 * k, 0.013, 0.006],
          ],
          5,
        );
        f.mesh(nail, t.border, 0.156 * d, 1.223 + 0.088 * k, 0.226 + 0.013 * k, 0.022, 0.027, 0.02);
      }
    }
    f.box(t.dark, 0, 1.108, 0.279, 0.134, 0.091, 0.016);
    f.rock(t.band, 0, 1.101, 0.298, 0.112, 0.115, 0.029);
    f.rock(t.border, 0, 1.104, 0.314, 0.067, 0.069, 0.024);
    f.rock(t.paint, 0, 1.106, 0.329, 0.05, 0.054, 0.022);
    for (const d of both) f.mesh(nail, t.border, 0.07 * d, 1.108, 0.293, 0.021, 0.041, 0.02);
    if (p.boss || p.elite || p.mage) beltChain(f, t.trim);
    if (p.zone === 0) {
      f.box(t.skin, -0.295, 0.978, 0.136, 0.151, 0.213, 0.133, 0.196, -0.941, 0.068);
      f.box(t.paint, -0.333, 1.034, 0.168, 0.174, 0.1, 0.056, 0.078, -0.781, 0.067);
      f.rock(t.trim, -0.361, 1.047, 0.189, 0.047, 0.046, 0.041);
      for (let i = 0; i < 3; i++) {
        const x = 0.26 + 0.037 * i;
        f.sweep(
          i === 1 ? t.band : bone,
          [
            [x, 1.092, 0.154, 0.028],
            [x, 0.997, 0.177, 0.022],
            [x - 0.013, 0.89 + 0.038 * i, 0.201, 0.003],
          ],
          6,
        );
      }
    } else if (p.zone === 1) {
      for (const d of both) {
        const x = d * 0.31;
        f.rod(soot, x, 1.017, 0.146, 0.092, 0.243, 0.096);
        for (const y of [0.943, 1.014, 1.092]) f.rod(t.band, x, y, 0.146, 0.099, 0.021, 0.102);
        f.box(t.paint, x, 1.048, 0.193, 0.046, 0.045, 0.009);
        f.box(t.seed, x, 1.048, 0.2, 0.019, 0.035, 0.008);
        f.rod(t.trim, x, 1.151, 0.146, 0.047, 0.029, 0.042);
      }
    } else {
      for (const d of both) {
        f.sweep(
          t.trim,
          [
            [0.24 * d, 1.164, 0.181, 0.016],
            [0.333 * d, 1.084, 0.214, 0.019],
            [0.294 * d, 0.942, 0.234, 0.011],
          ],
          6,
        );
        leaf(f, t.steel, t.trim, [0.287 * d, 1.039, 0.191], [0.418 * d, 0.838, 0.152], 0.061);
        leaf(f, t.paint, t.border, [0.324 * d, 1.037, 0.195], [0.312 * d, 0.807, 0.224], 0.042, t.seed);
      }
    }
  }
  const sat = (x) => Math.min(1, Math.max(0, x));
  // A narrow aperture over a moving light. The pupil, shutter and jaw
  // continue to use the same gaze and impact joints as a crowned lord.
  function fieldEye(eye, p, d, t) {
    const s = (x, y, z) => [x * d, y, z];
    eye.rock(soot, 0, 0, -0.004, 0.125, 0.076, 0.044, 0, 0, d * 0.245);
    if (p.zone === 0) {
      // A cracked horn rim over a cat's iris.
      const inside = s(-0.041, -0.009, 0.01),
        corner = s(0.046, 0.015, 0.004);
      const arc = s(0.009, 0.013, 0.017),
        lower = s(0.001, -0.012, 0.018);
      eye.face(t.seed, [inside, lower, corner, arc], undefined, [0.29, 0.73, 0.53, 1]);
      eye.rock(lit(0xd1ef9b), -0.004 * d, 0, 0.016, 0.039, 0.022, 0.01, 0, 0, 0.182 * d);
      eye.rock(soot, -0.003 * d, 0, 0.024, 0.007, 0.026, 0.007, 0, 0, -0.087 * d);
      eye.sweep(
        bone,
        [
          [...inside, 0.003],
          [d * 0.006, 0.021, 0.014, 0.005],
          [...corner, 0.003],
        ],
        5,
      );
      eye.rock(lit(0xfff8ca), -0.011, 0.006, 0.025, 0.009, 0.008, 0.006);
    } else if (p.zone === 1) {
      // Two hot seams behind the smith's heavy filter. Keep the inner
      // leaves clear of the curved iron socket as the slit opens.
      for (const j of [-1, 1]) {
        const y = j * 0.0046;
        eye.face(
          j > 0 ? lit(0xffbc65) : t.seed,
          [
            s(-0.039, -0.011 + y, 0.0165),
            s(0.015, -0.002 + y, 0.024),
            s(0.046, 0.012 + y, 0.007),
            s(0.005, 0.005 + y, 0.021),
          ],
          undefined,
          [0.41, 0.97, 0.36, 0.89],
        );
      }
      eye.box(t.band, d * 0.017, 0.002, 0.026, 0.006, 0.022, 0.006, 0, 0, d * 0.225);
      eye.rock(lit(0xffdc84), -0.003 * d, 0, 0.025, 0.017, 0.01, 0.008);
    } else {
      // A long polished fissure in dark silver.
      eye.sweep(
        t.seed,
        [
          [d * -0.044, -0.011, 0.011, 0.002],
          [d * -0.017, -0.004, 0.018, 0.008],
          [d * 0.019, 0.005, 0.013, 0.006],
          [d * 0.055, 0.027, 0.001, 0.001],
        ],
        5,
      );
      leaf(eye, t.border, lit(0xe0fcff), s(-0.009, -0.012, 0.02), s(0.004, 0.009, 0.019), 0.006);
      eye.rock(t.band, d * 0.026, 0.013, 0.017, 0.011, 0.014, 0.009);
    }
  }
  // The dark socket and luminous iris share one moving joint. Only
  // the front 240 degrees of the iris emerge from the socket.
  const insetIris = new Art.T.SphereGeometry(0.5, 8, 8, -pi / 6, (4 * pi) / 3);
  function visor(mask, head, p, z, y, width, loops) {
    const t = palette(p),
      grove = p.zone === 0,
      forge = p.zone === 1;
    const iris = [],
      lids = [];
    const ivory = alloy(0xe5dec1),
      obsidian = alloy(0x100e1a);
    for (const d of both) {
      const x = d * width;
      mask.rock(obsidian, x, y, z, 0.167, 0.104, 0.069, 0, -d * 0.35, d * 0.189);
      const eye = new Art.Form();
      // A dark socket behind an inset luminous iris. The pupil and two
      // differently sized glints survive at the short follow distance.
      if (!p.boss) fieldEye(eye, p, d, t);
      else {
        eye.rock(t.band, 0, 0, -0.007, 0.098, 0.077, 0.035, 0, 0, d * 0.141);
        if (p.crowned) eye.mesh(insetIris, t.seed, 0, 0, 0.004, 0.077, 0.046, 0.038, 0, 0, d * 0.329);
        else eye.orb(t.seed, 0, 0, 0.004, 0.077, 0.046, 0.038, 0, 0, d * 0.329);
        eye.rock(lit(forge ? 0xffe38c : 0xc4ffe9), 0, 0.003, 0.019, 0.032, 0.039, 0.011);
        eye.rock(soot, 0, 0.001, 0.025, grove ? 0.009 : 0.016, 0.031, 0.006, 0, 0, d * 0.124);
        eye.rock(lit(0xffffff), -0.011, 0.013, 0.029, 0.012, 0.011, 0.006);
        eye.rock(t.seed, 0.014, -0.006, 0.028, 0.007, 0.008, 0.006);
      }
      const node = Art.craft.mount(head, eye, x, y + 0.002, z + 0.028);
      node.rotation.y = d * 0.153;
      iris.push(node);
      const brow = new Art.Form();
      brow.sweep(
        grove ? bone : t.steel,
        [
          [d * -0.043, -0.009, 0, 0.008],
          [0.017 * d, 0.006, 0.008, 0.014],
          [0.064 * d, 0.016, -0.016, 0.019],
          [0.101 * d, 0.047, -0.07, 0.013],
        ],
        5,
      );
      brow.sweep(
        t.band,
        [
          [-0.039 * d, -0.016, 0.006, 0.004],
          [0.027 * d, -0.004, 0.011, 0.006],
          [0.069 * d, 0.009, -0.007, 0.004],
        ],
        5,
      );
      lids.push(Art.craft.mount(head, brow, x, y + 0.031, z + 0.041));
      mask.sweep(
        grove ? bone : t.band,
        [
          [0.026 * d, y - 0.023, z + 0.021, 0.006],
          [x, y - 0.039, z + 0.033, 0.012],
          [0.149 * d, y - 0.027, z, 0.013],
          [0.19 * d, y - 0.009, z - 0.079, 0.005],
        ],
        6,
      );
      mask.rock(t.trim, 0.137 * d, y - 0.034, z + 0.014, 0.021, 0.02, 0.017);
      mask.rock(t.trim, 0.152 * d, y - 0.029, z - 0.007, 0.016, 0.017, 0.019);
    }
    const jaw = new Art.Form();
    const hinge = -0.108,
      forward = z - 0.138;
    if (grove) {
      for (const d of both) {
        jaw.sweep(
          horn(0x956843),
          [
            [d * 0.163, 0.057, 0.003, 0.043],
            [d * 0.133, -0.041, 0.106, 0.037],
            [d * 0.074, -0.109, 0.173, 0.033],
            [0, -0.116, 0.209, 0.028],
          ],
          7,
        );
        for (let i = 0; i < 4; i++) {
          const x = (0.04 + 0.024 * i) * d;
          jaw.tip(
            i === 3 ? t.trim : bone,
            x,
            -0.099 + 0.023 * i,
            0.193 - 0.023 * i,
            0.021,
            i === 3 ? 0.087 : 0.053,
            0.024,
            -0.132,
            0,
            -d * 0.13,
          );
        }
        jaw.sweep(
          bone,
          [
            [d * 0.121, -0.081, 0.127, 0.023],
            [d * 0.154, -0.092, 0.179, 0.027],
            [d * 0.158, -0.068, 0.224, 0.021],
            [d * 0.152, -0.023, 0.241, 0.003],
          ],
          6,
        );
        mask.rock(ironGrey, d * 0.162, -0.09, z - 0.112, 0.066, 0.083, 0.074);
      }
      jaw.rock(t.trim, 0, -0.119, 0.214, 0.061, 0.041, 0.033);
      if (!p.mage) jaw.hoop(t.band, 0, -0.143, 0.224, 0.037, 0.007, 0, 0, 0, 9);
    } else if (forge) {
      // The lower grate travels on hinge pins. Bellows contract on the
      // struck side. The rails across the slits stay on the skull.
      for (const d of both) {
        jaw.sweep(
          t.band,
          [
            [0.163 * d, 0.031, 0.027, 0.031],
            [0.151 * d, -0.04, 0.096, 0.033],
            [0.124 * d, -0.091, 0.129, 0.034],
            [0.066 * d, -0.11, 0.152, 0.019],
            [0, -0.117, 0.167, 0.017],
          ],
          6,
        );
        jaw.rod(soot, 0.148 * d, -0.027, 0.047, 0.073, 0.071, 0.073, 0, 0, pi / 2);
        for (let k = 0; k < 3; k++) {
          jaw.box(
            k === 2 ? t.trim : t.steel,
            0.113 * d,
            -0.024 - 0.027 * k,
            0.119,
            0.047,
            0.022,
            0.021,
            0,
            d * 0.321,
          );
        }
        mask.hoop(t.trim, d * 0.169, -0.128, z + 0.006, 0.027, 0.006, 0, 0, 0, 9);
        mask.sweep(
          t.trim,
          [
            [d * 0.145, -0.177, z - 0.011, 0.011],
            [d * 0.211, -0.171, z - 0.042, 0.012],
            [d * 0.247, -0.124, z - 0.134, 0.012],
            [d * 0.251, -0.102, z - 0.209, 0.011],
          ],
          5,
        );
        for (let i = 0; i < 3; i++) {
          const x = 0.143 - 0.015 * i;
          mask.rock(t.border, d * x, 0.059 + i * 0.029, z - 0.068 - i * 0.043, 0.031, 0.032, 0.023);
        }
      }
      jaw.box(t.dark, 0, -0.093, 0.135, 0.195, 0.051, 0.057);
      for (let i = -2; i <= 2; i++) {
        jaw.box(
          i === 0 ? t.trim : t.band,
          i * 0.035,
          -0.082 + 0.005 * Math.abs(i),
          0.161,
          0.026,
          0.035,
          0.016,
        );
        jaw.rock(t.border, i * 0.036, -0.096 + 0.004 * Math.abs(i), 0.173, 0.014, 0.012, 0.009);
      }
      for (let i = -2; i <= 2; i++) mask.box(soot, i * 0.034, -0.143, z + 0.065, 0.021, 0.008, 0.011);
    } else {
      for (const d of both) {
        jaw.sweep(
          t.paint,
          [
            [d * 0.136, 0.042, 0.018, 0.049],
            [d * 0.124, -0.055, 0.087, 0.047],
            [d * 0.056, -0.115, 0.134, 0.027],
            [0, -0.125, 0.144, 0.021],
          ],
          7,
        );
        for (let i = 0; i < 4; i++) {
          const x = d * (0.152 - 0.031 * i);
          leaf(
            jaw,
            i % 2 ? t.steel : t.paint,
            t.trim,
            [x, 0.018 - 0.018 * i, 0.089 + 0.021 * i],
            [x + d * 0.043, -0.096 - 0.029 * i, 0.103 + 0.017 * i],
            0.019,
            i === 1 ? t.seed : null,
          );
        }
        leaf(
          mask,
          t.band,
          ivory,
          [d * 0.168, -0.002, z - 0.068],
          [d * 0.222, -0.144, z - 0.105],
          0.028,
          t.seed,
        );
        mask.sweep(
          t.border,
          [
            [d * 0.041, 0.052, z + 0.011, 0.006],
            [d * 0.111, 0.076, z - 0.007, 0.011],
            [d * 0.209, 0.153, z - 0.117, 0.004],
          ],
          5,
        );
      }
      jaw.rock(t.seed, 0, -0.118, 0.157, 0.03, 0.064, 0.013);
    }
    const gate = Art.craft.mount(head, jaw, 0, hinge, forward);
    head.userData.expression = { iris, lids, gate };
    loops.push((u, time) => {
      const dead = sat((u.fall || 0) * 3.86);
      const icy = FrostConditions.ice(u) > 0;
      const warm = icy ? 0 : u.wind ? sat(1 - u.wind.t / u.wind.max) : 0;
      const attack = icy ? 0 : sin(pi * sat((u.swing || 0) / (p.boss ? 0.55 : 0.32)));
      const pain = u.reaction;
      const age = pain ? sat(1 - pain.life / pain.span) : 1;
      const wince = !icy && !dead ? head.userData.expression.wince : null;
      const shock = wince
        ? Math.max(...wince.blink)
        : pain
          ? sat((pain.hit.force || 1) * (1 - age) ** 1.42)
          : 0;
      const knock = wince?.knock ?? shock * (0.44 + 0.761 * sin(age * 6.217));
      const gasp = warm * 0.843 + attack * 0.638;
      const side = wince?.side ?? pain?.hit.side ?? 0;
      const idle = icy ? 0 : 0.022 * (1 + sin(time * 2.421 + p.zone));
      const gaze = icy ? 0 : (u.squad?.gaze || 0) * (1 - dead) * (1 - shock);
      const slack = icy ? 0.067 : sat((u.staggered || 0) * 3) * 0.451;
      gate.rotation.x =
        (grove ? 0.417 : forge ? 0.231 : 0.29) * sat(knock + idle + gasp + slack + 0.687 * dead);
      gate.rotation.z = knock * side * 0.139;
      gate.rotation.y = -knock * side * 0.212;
      for (let i = 0; i < 2; i++) {
        const d = 2 * i - 1;
        const pinch = wince?.blink[i] ?? shock * (0.871 + 0.644 * side * d);
        const blink = sat(pinch + dead + slack * 0.594);
        const h = sat(1 - blink);
        const lid = lids[i],
          eye = iris[i];
        lid.position.y = y + 0.028 - 0.032 * blink - 0.012 * warm + 0.006 * attack;
        lid.rotation.z = d * (0.012 + 0.245 * warm - 0.123 * dead);
        eye.scale.y = 0.039 + h * (0.963 + 0.301 * warm + 0.148 * attack);
        eye.scale.x = 0.219 + h * (0.781 + 0.153 * warm);
        eye.position.y = y + 0.004 - 0.007 * blink;
        eye.position.x = d * width + 0.009 * knock * side - 0.005 * d * warm + 0.0113 * gaze;
        eye.rotation.y = d * 0.153 + 0.258 * gaze + 0.134 * (wince?.gaze || 0);
        eye.position.z = z + 0.028 - 0.046 * dead;
      }
    });
  }
  // Build a high mail collar on the chest. The front dips under the
  // animated chin, while the wide track carries the side closures.
  function throat(f, p, t) {
    const kiln = p.zone === 1;
    const stations = [
      [1.711, 0.234, 0.501],
      [1.79, 0.253, 0.651],
      [1.836, 0.23, 0.91],
      [1.86, 0.218, 0.774],
      [1.88, 0.224, 1.094],
      [1.898, 0.212, 0.598],
      [1.939, 0.186, 1.271],
      [1.955, 0.193, 0.889],
      [2.019, 0.151, 0.293],
    ];
    const point = (a, j, h = 0) => {
      const [y, r, shade] = stations[j],
        x = sin(a),
        z = cos(a);
      const front = Math.max(z, 0),
        back = Math.max(-z, 0);
      const joint = (back - 0.827 * front) * (0.009 + j * 0.005);
      const line = 1 - 0.118 * cos(8 * a) + 0.109 * sin(a * 4 + 0.312);
      return [(r + h) * x, y + joint, (r + h) * z * 0.944 - 0.007, shade * line];
    };
    const loops = 24;
    Art.craft.relief(
      (v) => new Art.T.Vector3().fromArray(v),
      f,
      links(0x4d5159),
      loops,
      stations.length - 1,
      (i, j) => point((tau * i) / loops, j),
      { wrap: true, normal: [16, 6], fast: [12, 4] },
    );
    const top = kiln ? t.band : t.skin;
    const pos = (a, j, h) => point(a, j, h).slice(0, 3);
    for (const j of kiln ? [3, 7] : [4, 7]) {
      // A folded welt sewn into the mail. Its two exposed slopes meet
      // on the original centreline. Both lips tuck under the backing.
      const half = j === 7 ? 0.009 : 0.014;
      Art.craft.relief(
        (v) => new Art.T.Vector3().fromArray(v),
        f,
        j === 7 ? t.trim : top,
        16,
        2,
        (i, k) => {
          const [x, y, z, tone] = point((i * tau) / 16, j, k === 1 ? 0.004 + half : -0.005);
          return [x, y + (k - 1) * half, z, [0.455, 1.178, 0.748][k] * (0.81 + 0.19 * tone)];
        },
        { wrap: true, normal: [16, 2], fast: [12, 2] },
      );
    }
    if (kiln) {
      // The steel throat protector is slotted like the furnace visor.
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.226;
        const slot = (c, j) => pos(a + c, j, 0.022);
        f.face(
          i % 2 ? t.steel : t.dark,
          [slot(-0.092, 3), slot(0.092, 3), slot(0.092, 7), slot(-0.092, 7)],
          undefined,
          [0.418, 0.499, 1.048, 1.319],
        );
        if (i % 2 === 0) {
          const port = (c, j) => pos(a + c, j, 0.029);
          f.face(
            t.seed,
            [port(-0.031, 5), port(0.031, 5), port(0.039, 6), port(-0.039, 6)],
            undefined,
            [0.39, 0.61, 1, 0.979],
          );
        }
      }
    } else {
      for (const d of both) {
        const clasp = [
          pos(d * 0.29, 3, 0.019),
          pos(d * 0.491, 5, 0.027),
          pos(d * 0.891, 6, 0.022),
          pos(d * 1.25, 7, 0.013),
        ];
        f.sweep(
          top,
          clasp.map((q) => [...q, 0.015]),
          5,
        );
        f.rock(t.border, ...clasp[1], 0.046, 0.061, 0.036);
      }
    }
  }
  // Wind combs the locks back around the jaw. Grove sables split
  // into longer points. Snow coverts are broader with a pale shaft.
  function ruff(f, p, grove) {
    const flecks = grove
      ? [0x683b27, 0x885337, 0x9e693a, 0xd4a362]
      : [0x3d5471, 0x547a90, 0x92b1cb, 0xc5e1ef];
    const rand = Art.random(grove ? 284 : 138);
    for (let row = 0; row < 2; row++) {
      const n = row ? 29 : 21;
      for (let j = 0; j < n; j++) {
        const a = (tau * (j + row * 0.392)) / n;
        const dx = sin(a),
          dz = cos(a),
          front = Math.max(0, dz),
          back = 1 - front;
        const width = (row ? 0.061 : 0.083) * (grove ? 0.969 : 1.088);
        const root = 1.767 + row * 0.069 + 0.067 * back;
        const rise = 0.147 * back - 0.057 * front + 0.062 * (rand() - 0.5);
        const r = (p.boss ? 0.389 : 0.346) + 0.066 * back;
        const tip = (grove ? 0.088 : 0.118) * (1 + 0.408 * rand());
        const shade = flecks[Math.floor(rand() * 3) + row];
        const paint = grove ? Art.pelt(shade) : Art.quill(shade);
        const swing = sin(j * 31.188) * 0.021;
        const pattern = grove ? [0.289, 0.919, 1, 0.572, 0.023] : [0.22, 0.712, 1, 0.917, 0.172];
        Art.craft.relief(
          (v) => new Art.T.Vector3().fromArray(v),
          f,
          paint,
          4,
          row ? 4 : 3,
          (i, station) => {
            // The inner row emerges from beneath the outer guard hairs.
            const k = row || !station ? station : station + 1;
            const along = k / 4,
              cross = i * 0.5 - 1;
            const ridge = (1 - cross * cross) * pattern[k];
            const arc = 4 * along * (1 - along);
            const span = pattern[k] * width * cross + swing * arc;
            const radius = 0.193 + (r + tip - 0.193) * along + 0.057 * arc + 0.012 * ridge;
            const y = root + rise * along + 0.031 * ridge + 0.029 * arc;
            const side = span - 0.057 * along * along * dx;
            return [
              dx * radius + dz * side,
              y,
              dz * radius * 0.762 - 0.048 - dx * side,
              0.317 + 0.674 * along + 0.207 * ridge + (i === 2 && !grove ? 0.392 : 0),
            ];
          },
          { normal: [4, 3], fast: [2, 3], reverse: true },
        );
      }
    }
  }
  function mantle(f, p) {
    const t = palette(p);
    throat(f, p, t);
    const kiln = p.zone === 1,
      grove = p.zone === 0;

    if (!kiln) {
      // The wool undercoat and two interleaved rows of guard hairs sit
      // higher behind the skull, leaving the eyes clear at a low angle.
      f.turn(
        Art.pelt(grove ? 0x533524 : 0x476784),
        0,
        0,
        -0.035,
        [
          [1.682, 0.289],
          [1.762, 0.393],
          [1.828, 0.323],
          [1.863, 0.204],
        ],
        0.869,
        16,
      );
      // Keep the throat clear for oblique sword cuts over a moving
      // shield. Each lock sits just above the mail over the heart.
      ruff(f, p, grove);
    } else {
      for (let j = 0; j < 3; j++) {
        for (const d of both) {
          const y = 1.688 + 0.045 * j;
          f.sweep(
            j === 2 ? t.trim : t.band,
            [
              [0, y, 0.254 + j * 0.011, 0.016],
              [0.163 * d, y + 0.021, 0.237 + j * 0.013, 0.019],
              [0.272 * d, y + 0.066, 0.139 + j * 0.021, 0.022],
              [0.247 * d, y + 0.137, -0.103, 0.017],
              [0.122 * d, y + 0.132, -0.239, 0.024],
            ],
            6,
          );
        }
      }
      for (const d of both) {
        f.sweep(
          ironGrey,
          [
            [d * 0.074, 1.671, 0.262, 0.028],
            [d * 0.236, 1.721, 0.222, 0.028],
            [d * 0.31, 1.795, 0.13, 0.027],
            [d * 0.295, 1.927, 0.041, 0.024],
            [d * 0.21, 1.942, -0.066, 0.022],
          ],
          7,
        );
        for (let j = 0; j < 4; j++)
          f.mesh(
            pin,
            t.trim,
            d * (0.286 + 0.014 * j),
            1.763 + 0.021 * j,
            0.178 - j * 0.029,
            0.061,
            0.012,
            0.064,
            -0.816,
            0,
            -d * 0.173,
          );
        f.rock(t.paint, d * 0.197, 1.751, 0.249, 0.067, 0.118, 0.049, 0.044, 0, -d * 0.342);
        f.rock(t.trim, d * 0.197, 1.753, 0.269, 0.048, 0.057, 0.025);
      }
    }
    if (p.boss || p.elite)
      for (const d of both) {
        f.sweep(
          t.band,
          [
            [0.12 * d, 1.74, 0.288, 0.014],
            [0.338 * d, 1.811, 0.211, 0.023],
            [0.367 * d, 1.984, -0.212, 0.027],
            [0.194 * d, 2.101, -0.374, 0.013],
          ],
          6,
        );
      }
  }
  // A guard's outer sleeve overlaps the elbow and clears the grip hand.
  // Keeping all three sections on one arc preserves the bend in silhouette.
  function rerebrace(f, p, d, t) {
    const grove = p.zone === 0,
      kiln = p.zone === 1;
    for (let row = 0; row < 3; row++) {
      const y = -0.265 + row * 0.088,
        r = 0.153 + 0.016 * row;
      const start = (grove ? -0.326 : kiln ? 0 : 0.269) * (row + 1) * 0.184;
      const at = (i, j) => {
        const k = i / 5 - 1;
        const a = k * 1.271 + start;
        const radius = r + [-0.011, 0.023, 0.025, 0.013, -0.025][j];
        const y0 = y + [0, 0.009, 0.033, 0.097, 0.131][j];
        const folds = grove ? 0.022 : 0.033;
        const point = kiln ? 0.012 * Math.abs(k) : folds * (k * k - 0.66);
        const crease = i % 5 === 0 ? 0.008 : i % 2 ? 0.002 : 0.005;
        const shade = [0.593, 1.329, 1.193, 0.788, 0.354][j];
        return [
          d * (radius + crease) * cos(a),
          y0 + point,
          (radius + 0.006) * sin(a),
          shade * (0.974 + 0.239 * sin(a * 3) + 4 * crease),
        ];
      };
      const plate = grove
        ? row === 1
          ? t.paint
          : t.skin
        : kiln
          ? row % 2
            ? t.band
            : t.steel
          : row === 1
            ? t.paint
            : t.steel;
      Art.craft.relief((v) => new Art.T.Vector3().fromArray(v), f, plate, 10, 4, at, {
        reverse: d > 0,
        normal: [8, 4],
        fast: [6, 3],
      });
      const rim = Array.from({ length: 11 }, (_, i) => [...at(i, 1).slice(0, 3), 0.0067]);
      f.sweep(grove ? bone : t.trim, rim, 4);
      if (kiln) {
        for (let j = 1; j < 10; j += 2) {
          const [x, y, z] = at(j, 2);
          const corner = (a, h) => [x + d * 0.012 * cos(a), y + h, z + 0.012 * sin(a)];
          const hi = corner(0, 0.018),
            lo = corner(0, -0.018);
          const left = corner(-1.62, 0),
            right = corner(1.62, 0);
          f.face(j % 4 === 1 ? t.trim : t.band, [hi, left, lo], undefined, [1.451, 0.859, 0.51]);
          f.face(t.band, [hi, lo, right], undefined, [0.813, 0.513, 0.417]);
        }
      } else {
        for (const i of [3, 5, 7]) {
          const root = at(i, 3).slice(0, 3);
          const tip = at(i, 1).slice(0, 3);
          tip[1] -= grove ? 0.041 : 0.056;
          tip[0] += d * 0.019;
          const point = at(i, 2).slice(0, 3);
          point[0] += d * 0.025;
          f.face(grove ? t.trim : t.border, [root, at(i - 1, 2).slice(0, 3), tip, point]);
          f.face(t.paint, [root, point, tip, at(i + 1, 2).slice(0, 3)]);
        }
      }
    }
  }
  function arms(upper, fore, p, d) {
    const t = palette(p),
      kiln = p.zone === 1,
      grove = p.zone === 0;
    if (!p.boss && !p.night) rerebrace(upper, p, d, t);
    ring(upper, t.skin, -0.322, 0.127, 0.073);
    ring(upper, links(0x635666), -0.381, 0.118, 0.048);
    ring(upper, t.band, -0.305, 0.136, 0.019);
    const scale = p.boss ? 1.054 : 1;
    for (const s of both) {
      upper.sweep(
        t.trim,
        [
          [d * 0.123, -0.289, 0.056 * s, 0.011],
          [d * 0.147, -0.221, 0.061 * s, 0.009],
          [d * 0.173, -0.102, 0.082 * s, 0.012],
          [d * 0.159, 0.026, 0.086 * s, 0.006],
        ],
        5,
      );
      fore.rock(t.border, d * 0.111, -0.307, s * 0.061, 0.021, 0.019, 0.022);
    }
    fore.rock(t.dark, d * 0.12, -0.029, 0.013, 0.109, 0.161, 0.169);
    fore.rod(t.band, d * 0.152, -0.033, 0.019, 0.139, 0.044, 0.139, 0, 0, pi / 2);
    fore.rock(t.trim, d * 0.18, -0.037, 0.02, 0.029, 0.079, 0.077);
    if (kiln) {
      // Put small flats and bolts on the outside of each brass cylinder.
      for (let j = 0; j < 5; j++) {
        const a = j * 0.713 - 0.098;
        const r = 0.164 * scale;
        const x = d * (0.021 + r * sin(a)),
          z = 0.024 + r * cos(a);
        fore.box(j % 2 ? soot : t.band, x, -0.212, z, 0.028, 0.233, 0.029, 0, d * a);
        for (const y of [-0.297, -0.119])
          fore.rock(t.border, x + d * 0.009 * sin(a), y, z + 0.009 * cos(a), 0.027, 0.027, 0.026);
        if (j % 2)
          fore.box(
            t.seed,
            x + d * 0.014 * sin(a),
            -0.216,
            z + 0.014 * cos(a),
            0.011,
            0.076,
            0.013,
            0,
            d * a,
          );
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const y = -0.294 + j * 0.076;
        const r = 0.118 + 0.011 * j;
        fore.sweep(
          grove ? t.skin : t.band,
          [
            [-0.056 * d, y - 0.011, r * 0.71, 0.012],
            [0.059 * d, y, r * 0.931, 0.014],
            [r * d, y + 0.013, 0.038, 0.019],
            [r * d, y + 0.025, -0.041, 0.019],
            [d * 0.059, y + 0.06, -0.089, 0.012],
          ],
          5,
        );
        fore.rock(t.border, d * 0.076, y, 0.094, 0.023, 0.026, 0.029);
      }
      if (grove)
        for (const s of [-1, 0, 1]) {
          fore.sweep(
            s ? bone : t.band,
            [
              [d * 0.101, -0.314, s * 0.047, 0.016],
              [d * 0.135, -0.211, s * 0.055, 0.028],
              [d * 0.154, -0.106, s * 0.059, 0.024],
              [d * 0.184, -0.021 + s * 0.031, s * 0.065, 0.002],
            ],
            5,
          );
        }
    }
    ring(fore, soot, -0.369, 0.103, 0.044);
    ring(fore, t.trim, -0.382, 0.108, 0.012);
    fore.rock(t.steel, 0.085 * d, -0.389, 0.023, 0.067, 0.103, 0.123, 0.371);
    for (const s of both) fore.rock(t.border, 0.117 * d, -0.382, 0.024 + s * 0.027, 0.017, 0.014, 0.017);
  }
  return { sabatons, tasset, harness, visor, mantle, arms };
})();
