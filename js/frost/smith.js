"use strict";
// Silversmith's details. The keel makes reflected light travel down each
// brooch, pinion or icicle as the knight turns. Sizes refer to the bind pose.
Art.craft = (() => {
  const { Form, alloy, lit, pi, tau } = Art;
  function mount(parent, form, x = 0, y = 0, z = 0) {
    const o = form.bake();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function leaf(f, metal, facet, a, b, r, vein = null, tip = 0.56) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    const size = Math.hypot(dx, dy) || 0.001;
    const x = a[0] + dx * tip,
      y = a[1] + dy * tip,
      z = a[2] + dz * tip;
    const m = [x - (dy * r) / size, y + (dx * r) / size, z],
      n = [x + (dy * r) / size, y - (dx * r) / size, z];
    const peak = [x, y, z + r * 0.73],
      back = [x, y, z - r * 0.37];
    f.face(metal, [a, peak, m]);
    f.face(facet, [b, m, peak]);
    f.face(facet, [a, n, peak]);
    f.face(metal, [b, peak, n]);
    f.face(metal, [back, b, n]);
    f.face(facet, [back, n, a]);
    f.face(metal, [back, a, m]);
    f.face(facet, [back, m, b]);
    if (vein)
      f.sweep(
        vein,
        [
          [...a, 0.003],
          [...peak, Math.min(0.012, r * 0.114)],
          [...b, 0.002],
        ],
        4,
      );
  }
  function brooch(f, metal, gem, x, y, z, r, count = 8) {
    f.rock(metal, x, y, z, r * 1.9, r * 2, r * 0.94);
    for (let i = 0; i < count; i++) {
      const v = (i * tau) / count;
      f.rock(
        metal,
        x + r * 0.864 * Math.sin(v),
        y + r * 0.864 * Math.cos(v),
        z + r * 0.254,
        r * 0.233,
        r * 0.233,
        r * 0.24,
      );
    }
    f.rock(lit(gem), x, y, z + r * 0.409, r * 1.071, r * 1.46, r * 0.6);
  }
  function chain(f, paint, a, b, slack, width = 0.018, links = 9, buried = null) {
    for (let j = 0; j <= links; j++) {
      const u = j / links;
      if (buried && u > buried[0] && u < buried[1]) continue;
      f.hoop(
        paint,
        a[0] * (1 - u) + b[0] * u,
        a[1] * (1 - u) + b[1] * u - slack * Math.sin(u * pi),
        a[2] * (1 - u) + b[2] * u,
        width,
        width * 0.3,
        j % 2 ? 1.17 : 0.064,
        0.1,
        0,
        6,
      );
    }
  }
  function crest(f, metal, rim, gem, x, y, z, r, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      const d = i % 2 ? 0.812 : 1;
      leaf(
        f,
        metal,
        rim,
        [x, y, z],
        [x + Math.sin(a) * r * d, y + Math.cos(a) * r * d, z - 0.016],
        r * 0.129,
        null,
        0.581,
      );
    }
    brooch(f, rim, gem, x, y, z + 0.007, r * 0.271);
  }
  // Follow the forged rim itself, including the two swept-back cheeks of
  // the furnace guard. A fixed flat disk would leave gaps at the corners.
  const gripDepth = 0.201;
  function lining(f, p, rim) {
    const { edge, steel } = p,
      stamped = Art.hostArmor.furnace(p),
      ornate = p.hero || p.boss || p.elite;
    const iron = alloy(0x382d2b),
      clasp = alloy(0x90603b),
      fine = alloy(0xd7ae72);
    const wrap = Art.hide(0x3b231f),
      buff = Art.hide(0x89563a),
      raw = 0xb18358;
    // A raised stitch is a ridge with both hems sunk into the leather.
    // This avoids four hidden sides on each thread across the forge door.
    function stitch(paint, a, b, width) {
      if (!stamped) return f.beam(paint, a, b, width);
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        unit = width / (2 * Math.hypot(dx, dy));
      const at = ([x, y, z], d) => [x - d * dy * unit, y + d * dx * unit, z + (d ? 0.25 : -0.48) * width];
      f.face(paint, [at(a, 1), at(b, 1), at(b, 0), at(a, 0)]);
      f.face(paint, [at(a, 0), at(b, 0), at(b, -1), at(a, -1)]);
    }
    const n = rim.length;
    const sample = (i, r, shift) => {
      const [x, y, z] = rim[i % n];
      return [x * r, y * r, z * r + 0.009 * (1 - r) + shift];
    };
    for (let i = 0; i < n; i++) {
      const hide = Art.hide(i % 2 ? 0x53291d : 0x673625);
      for (const [r, s, z, q, mat] of [
        [1, 0.949, 0, -0.022, steel],
        [0.949, 0.882, -0.022, -0.022, iron],
        [0.882, 0.852, -0.022, -0.016, edge],
        [0.852, 0.749, -0.016, -0.021, wrap],
        [0.749, 0.397, -0.021, -0.007, hide],
        [0.397, 0.218, -0.007, -0.014, wrap],
      ])
        f.face(
          mat,
          [sample(i, r, z), sample(i + 1, r, z), sample(i + 1, s, q), sample(i, s, q)],
          undefined,
          [0.812, 0.833, 1, 0.975],
        );
      f.face(iron, [sample(i, 0.218, -0.014), sample(i + 1, 0.218, -0.014), [0, 0, -0.005]]);
      const a = sample(i, 0.912, -0.024);
      if (i % 2 === 0 || n < 14) f.rock(ornate ? edge : clasp, ...a, 0.033, 0.033, 0.024);
      if (ornate) {
        stitch(buff, sample(i, 0.746, -0.023), sample(i, 0.41, stamped ? -0.009 : -0.014), 0.009);
        const b = sample(i, 0.801, -0.019),
          c = sample(i + 1, 0.801, -0.019);
        for (let j = 0; j < 4; j++) {
          const q = (u) => b.map((v, k) => v + u * (c[k] - v));
          stitch(raw, q((j + 0.08) / 4), q((j + 0.61) / 4), 0.005);
        }
      }
    }
    // The wood core is wrapped all the way round. Both cast feet attach to
    // leather rosettes so the hand can rotate the shield about its grip.
    f.rod(iron, 0, 0, -gripDepth, 0.079, 0.384, 0.079);
    f.rod(wrap, 0, 0, -gripDepth, 0.088, 0.282, 0.088);
    for (const d of [-1, 1]) {
      const y = d * 0.179;
      f.rod(buff, 0, y, -0.033, 0.147, 0.046, 0.147, pi / 2);
      f.rod(iron, 0, y, -0.055, 0.109, 0.031, 0.109, pi / 2);
      f.hoop(ornate ? edge : clasp, 0, y, -0.063, 0.058, 0.011, 0, 0, 0, stamped ? 8 : 12);
      f.rod(steel, 0, y, -0.126, 0.079, 0.157, 0.079, pi / 2);
      f.rock(clasp, 0, y, -gripDepth, 0.104, 0.09, 0.097);
      f.rock(ornate ? edge : steel, 0, y, -gripDepth - 0.044, 0.046, 0.054, 0.021);
      f.hoop(ornate ? edge : clasp, 0, d * 0.139, -gripDepth, 0.044, 0.009, pi / 2, 0, 0, stamped ? 8 : 12);
    }
    if (!ornate) return;
    const cord = Array.from({ length: 49 }, (_, j) => {
      const a = (j * tau) / 8;
      return [0.044 * Math.sin(a), -0.137 + (0.274 * j) / 48, 0.044 * Math.cos(a) - gripDepth, 0.006];
    });
    f.sweep(buff, cord, stamped ? 3 : 4);
    // Leather carrying loop with a brass roller buckle on the free end.
    // A guard wears a deeper vambrace. Stitch the carrying loop closer
    // to the lining so its buckle clears the thigh during a low recovery.
    const fitted = p.elite && !p.hero && !p.boss && !p.night && !p.knell && !p.vault;
    const loop = (x, y, z) => [x, y, fitted ? -0.033 + (z + 0.033) * 0.49 : z];
    const strap = [
      loop(-0.142, 0.226, -0.033),
      loop(-0.179, 0.171, -0.096),
      loop(-0.202, 0.118, -0.156),
      loop(-0.218, 0.013, -0.201),
      loop(-0.197, -0.096, -0.188),
      loop(-0.166, -0.136, -0.113),
      loop(-0.121, -0.209, -0.031),
    ];
    for (let j = 1; j < strap.length; j++) {
      const a = strap[j - 1],
        b = strap[j];
      for (const [d, k, m] of [
        [-0.04, -0.029, buff],
        [-0.029, 0.029, wrap],
        [0.029, 0.04, buff],
      ]) {
        const shift = ([x, y, z], u) => [x + u, y, z];
        f.face(m, [shift(a, d), shift(a, k), shift(b, k), shift(b, d)]);
        if (k > 0 && d > 0) for (const u of [-d, d]) f.beam(raw, shift(a, u), shift(b, u), 0.004);
      }
    }
    for (const [x, y, z] of [strap[0], strap.at(-1)]) {
      f.box(wrap, x, y, z + 0.005, 0.097, 0.086, 0.042);
      f.rock(fine, x, y, z - 0.014, 0.035, 0.035, 0.027);
    }
    for (const d of [-1, 1]) {
      f.beam(edge, loop(-0.213 + d * 0.047, 0.09, -0.168), loop(-0.218 + d * 0.047, 0.021, -0.201), 0.012);
      f.beam(
        fine,
        loop(-0.263, 0.055 + d * 0.035, -0.186 + d * 0.016),
        loop(-0.167, 0.055 + d * 0.035, -0.186 + d * 0.016),
        0.012,
      );
    }
    f.beam(fine, loop(-0.216, 0.083, -0.177), loop(-0.218, 0.009, -0.211), 0.012);
    // Maker's mark set into the reinforced outer panel.
    f.rod(wrap, 0.172, 0, -0.035, 0.161, 0.044, 0.161, pi / 2);
    f.hoop(clasp, 0.172, 0, -0.061, 0.073, 0.007, 0, 0, 0, stamped ? 16 : 24);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      f.beam(
        fine,
        [0.172 + Math.sin(a) * 0.023, Math.cos(a) * 0.023, -0.062],
        [0.172 + Math.sin(a) * 0.059, Math.cos(a) * 0.059, -0.061],
        0.009,
      );
    }
    f.rock(fine, 0.172, 0, -0.063, 0.039, 0.046, 0.012);
  }
  // These two guards share their paraboloid, scale and edge coordinates
  // with the physical plate. A chased boss sits proud of the working face.
  function ward(f, p) {
    const cold = p.zone === 2;
    const { width: w, height: h, depth, curve } = FrostPhysics.shields[p.zone];
    const rim = FrostPhysics.guardRim(p.zone);
    // Each successive bead follows the same dish. The raised outer lip,
    // shadow reveal and bevel are part of the mesh even at low detail.
    const at = (u, v, d = 0) => [w * u, h * v, depth - curve * (u * u + v * v) + d];
    const vertex = ([u, v], r, z = 0) => at(r * u, r * v, z);
    const flank = cold ? alloy(0x355169) : Art.verdigris(0x764231);
    const dark = alloy(cold ? 0x19233e : 0x322328);
    const burnish = alloy(cold ? 0xe2eaff : 0xffcf86);
    const band = cold ? Art.chased(0x42729a) : Art.chased(0xb9602d);
    const panel = cold ? Art.lacquer(0x153865) : Art.verdigris(0x753b2b);
    const cap = cold ? alloy(0x509eba) : alloy(0xce723b);
    const rear = rim.map(([x, y]) => at(x, y, -0.11));
    lining(f, p, rear);
    // Centre the two grip bosses on their leather pads. The lining
    // rises toward the lip instead of filling a flat rectangular slab.
    for (const y of [-0.179, 0.179]) f.rod(p.steel, 0, y, 0.018, 0.104, 0.114, 0.104, pi / 2);
    const rings = [
      [1, -0.018, p.steel],
      [0.974, -0.002, burnish],
      [0.946, 0.006, p.edge],
      [0.868, 0.006, band],
      [0.851, -0.007, dark],
      [0.817, -0.006, cap],
      [0.799, 0.002, p.edge],
      [0.776, -0.009, dark],
      [0.55, -0.008, panel],
      [0.285, -0.004, panel],
    ];
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      const a = rim[i],
        b = rim[j];
      const A = (r, z) => vertex(a, r, z),
        B = (r, z) => vertex(b, r, z);
      f.face(dark, [rear[i], rear[j], B(1, -0.093), A(1, -0.093)]);
      f.face(flank, [A(1, -0.093), B(1, -0.093), B(1, -0.061), A(1, -0.061)]);
      f.face(p.edge, [A(1, -0.061), B(1, -0.061), B(1, -0.052), A(1, -0.052)]);
      f.face(p.steel, [A(1, -0.052), B(1, -0.052), B(1, -0.018), A(1, -0.018)]);
      for (let q = 1; q < rings.length; q++) {
        const [lo, z] = rings[q - 1],
          [hi, y, paint] = rings[q];
        f.face(paint, [A(lo, z), B(lo, z), B(hi, y), A(hi, y)]);
      }
      f.face(panel, [A(0.285, -0.004), B(0.285, -0.004), at(0, 0, -0.003)]);
      const stud = A(0.904, 0.009);
      f.rock(dark, ...stud, 0.039, 0.038, 0.013);
      f.rock(i % 2 ? p.edge : burnish, ...A(0.904, 0.017), 0.029, 0.029, 0.027);
      if (p.elite) {
        const m = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
        const lo = A(0.891, 0.009),
          hi = B(0.891, 0.009);
        f.face(cap, [lo, hi, vertex(m, 0.922, 0.011)]);
      }
    }
    // Build the crest from ridged lamellae. A thin contact shadow behind
    // each blade separates the polished leading edge from its return.
    const bar = (paint, points, size = 0.012) => {
      for (let j = 1; j < points.length; j++) f.beam(paint, at(...points[j - 1]), at(...points[j]), size);
    };
    const feather = (a, b, c, d, light, shadow) => {
      for (const [start, end] of [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
      ]) {
        const m = [(a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, 0.036];
        f.face(start[0] + end[0] > m[0] * 2 ? light : shadow, [at(...start), at(...end), at(...m)]);
      }
    };
    const bright = lit(cold ? 0x78dafa : 0xff822d);
    if (cold) {
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4,
          s = Math.sin(a),
          c = Math.cos(a);
        const x = i % 2 ? 0.504 : i % 4 ? 0.753 : 0.703;
        const point = (u, v, z) => [(s * u + c * v) * 1.066, (c * u - s * v) * 0.964, z];
        const tip = point(x, 0, 0.011);
        feather(
          point(0.105, 0, 0.029),
          point(0.357, -0.071, 0.009),
          tip,
          point(0.357, 0.071, 0.009),
          burnish,
          cap,
        );
        for (const d of [-1, 1]) {
          const fin = point(0.431, d * 0.123, 0.012);
          bar(p.edge, [point(0.282, 0, 0.026), fin, point(0.491, d * 0.146, 0.013)], 0.014);
          if (!(i % 2)) bar(bright, [point(0.368, 0, 0.031), point(0.604, 0, 0.022)], 0.009);
        }
      }
      for (let i = 0; i < 8; i++) {
        const q = (j, r, z) => at(r * Math.sin((pi * j) / 4), (r * Math.cos((pi * j) / 4) * w) / h, z);
        f.face(i % 2 ? cap : p.edge, [
          q(i, 0.356, 0.023),
          q(i + 1, 0.356, 0.023),
          q(i + 1, 0.252, 0.05),
          q(i, 0.252, 0.05),
        ]);
        f.face(i % 2 ? bright : Art.lacquer(0x49acce), [
          q(i, 0.252, 0.05),
          q(i + 1, 0.252, 0.05),
          at(0, 0, 0.077),
        ]);
      }
    } else {
      // The copper guard has an arched firebox with individual slats,
      // rolled hems and folded copper wings, dark at the trailing edge.
      for (const s of [-1, 1]) {
        const xy = (x, y, d = 0.011) => [s * x, y, d];
        for (let j = 0; j < 4; j++) {
          const y = 0.233 - 0.175 * j,
            reach = 0.742 - 0.026 * j;
          feather(
            xy(0.24, y - 0.178),
            xy(0.356, y + 0.025),
            xy(reach, y + 0.302),
            xy(0.561, y + 0.024),
            band,
            cap,
          );
          bar(
            burnish,
            [xy(0.301, y - 0.096, 0.03), xy(0.477, y + 0.063, 0.04), xy(reach, y + 0.302, 0.012)],
            0.009,
          );
        }
        bar(p.edge, [xy(0.259, -0.207), xy(0.378, -0.377), xy(0.106, -0.654), xy(0, -0.714)], 0.031);
        bar(cap, [xy(0.299, 0.255), xy(0.377, 0.437), xy(0, 0.71)], 0.037);
        bar(burnish, [xy(0.298, 0.244, 0.021), xy(0.365, 0.423, 0.027), xy(0, 0.69, 0.025)], 0.009);
        f.rock(p.edge, ...at(s * 0.198, 0.468, 0.019), 0.047, 0.047, 0.028);
      }
      const arch = [];
      for (let j = -5; j <= 5; j++) {
        const u = j / 5,
          x = u * 0.278,
          y = 0.127 + 0.24 * Math.sqrt(1 - u * u);
        arch.push([x, y, 0.018]);
        const q = at(x, y * 0.5 - 0.094, 0.007);
        f.light(j % 2 ? 0xf55c21 : 0xffb445, ...q, 0.023, (y + 0.225) * h, 0.011);
        if (j % 2)
          bar(
            dark,
            [
              [x, -0.229, 0.015],
              [x, 0.087, 0.019],
              [x, y, 0.018],
            ],
            0.016,
          );
      }
      bar(dark, arch, 0.054);
      bar(
        p.edge,
        arch.map(([x, y]) => [x, y, 0.039]),
        0.022,
      );
      for (const v of [-0.21, -0.133, 0.056]) {
        bar(
          v === -0.21 ? burnish : cap,
          [
            [-0.307, v, 0.009],
            [0, v, 0.022],
            [0.307, v, 0.009],
          ],
          v === -0.21 ? 0.033 : 0.019,
        );
      }
      for (const s of [-1, 1])
        bar(
          band,
          [
            [s * 0.302, -0.263, 0.014],
            [s * 0.298, 0.138, 0.014],
          ],
          0.045,
        );
      f.rock(burnish, ...at(0, -0.354, 0.016), 0.116, 0.111, 0.041);
      f.rock(bright, ...at(0, -0.354, 0.034), 0.077, 0.073, 0.04);
    }
  }
  // Indexed sheets share edge normals, contact topology and both
  // software detail levels. The caller maps its own pattern into joint space.
  function relief(
    xyz,
    f,
    paint,
    cols,
    rows,
    sample,
    { normal, fast, wrap = false, reverse = false, cap = false } = {},
  ) {
    const count = (cols + 1) * (rows + 1);
    const points = new Array(count),
      tones = new Array(count);
    const at = (j, i) => j * (cols + 1) + i;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const v = sample(i, j);
        points[at(j, i)] = xyz(v);
        tones[at(j, i)] = Math.max(0.055, v[3] ?? 1);
      }
    const bucket = f.start(paint),
      base = bucket.p.length / 3;
    Art.contours.relief(bucket, base, cols, rows, normal, fast);
    const triangle = reverse
      ? (i, j, k) => bucket.idx.push(base + i, base + k, base + j)
      : (i, j, k) => bucket.idx.push(base + i, base + j, base + k);
    const tangent = new Art.T.Vector3(),
      normalV = new Art.T.Vector3();
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const index = at(j, i);
        const left = i ? i - 1 : wrap ? cols - 1 : 0;
        const right = i < cols ? i + 1 : wrap ? 1 : cols;
        tangent.subVectors(points[at(j, right)], points[at(j, left)]);
        normalV.subVectors(points[at(Math.min(rows, j + 1), i)], points[at(Math.max(0, j - 1), i)]);
        tangent.cross(normalV).normalize();
        if (reverse) tangent.negate();
        f.vertex(bucket, points[index], tangent, i / cols, j / rows, tones[index]);
        if (i && j) {
          triangle(index - cols - 2, index - cols - 1, index);
          triangle(index - cols - 2, index, index - 1);
        }
      }
    if (cap) for (let i = 1; i < cols - 1; i++) triangle(at(rows, 0), at(rows, i), at(rows, i + 1));
  }
  return { mount, leaf, brooch, chain, crest, lining, gripDepth, ward, relief };
})();
