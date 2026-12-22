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
  function chain(f, paint, a, b, slack, width = 0.018, links = 9) {
    for (let j = 0; j <= links; j++) {
      const u = j / links;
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
      ornate = p.hero || p.boss || p.elite;
    const iron = alloy(0x382d2b),
      clasp = alloy(0x90603b),
      fine = alloy(0xd7ae72);
    const wrap = Art.hide(0x3b231f),
      buff = Art.hide(0x89563a),
      raw = 0xb18358;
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
        f.beam(buff, sample(i, 0.746, -0.023), sample(i, 0.41, -0.014), 0.009);
        const b = sample(i, 0.801, -0.019),
          c = sample(i + 1, 0.801, -0.019);
        for (let j = 0; j < 4; j++) {
          const q = (u) => b.map((v, k) => v + u * (c[k] - v));
          f.beam(raw, q((j + 0.08) / 4), q((j + 0.61) / 4), 0.005);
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
      f.hoop(ornate ? edge : clasp, 0, y, -0.063, 0.058, 0.011, 0, 0, 0, 12);
      f.rod(steel, 0, y, -0.126, 0.079, 0.157, 0.079, pi / 2);
      f.rock(clasp, 0, y, -gripDepth, 0.104, 0.09, 0.097);
      f.rock(ornate ? edge : steel, 0, y, -gripDepth - 0.044, 0.046, 0.054, 0.021);
      f.hoop(ornate ? edge : clasp, 0, d * 0.139, -gripDepth, 0.044, 0.009, pi / 2, 0, 0, 12);
    }
    if (!ornate) return;
    const cord = Array.from({ length: 49 }, (_, j) => {
      const a = (j * tau) / 8;
      return [0.044 * Math.sin(a), -0.137 + (0.274 * j) / 48, 0.044 * Math.cos(a) - gripDepth, 0.006];
    });
    f.sweep(buff, cord, 4);
    // Leather carrying loop with a brass roller buckle on the free end.
    const strap = [
      [-0.142, 0.226, -0.033],
      [-0.179, 0.171, -0.096],
      [-0.202, 0.118, -0.156],
      [-0.218, 0.013, -0.201],
      [-0.197, -0.096, -0.188],
      [-0.166, -0.136, -0.113],
      [-0.121, -0.209, -0.031],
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
      f.beam(edge, [-0.213 + d * 0.047, 0.09, -0.168], [-0.218 + d * 0.047, 0.021, -0.201], 0.012);
      f.beam(
        fine,
        [-0.263, 0.055 + d * 0.035, -0.186 + d * 0.016],
        [-0.167, 0.055 + d * 0.035, -0.186 + d * 0.016],
        0.012,
      );
    }
    f.beam(fine, [-0.216, 0.083, -0.177], [-0.218, 0.009, -0.211], 0.012);
    // Maker's mark set into the reinforced outer panel.
    f.rod(wrap, 0.172, 0, -0.035, 0.161, 0.044, 0.161, pi / 2);
    f.hoop(clasp, 0.172, 0, -0.061, 0.073, 0.007);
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
  return { mount, leaf, brooch, chain, crest, lining, gripDepth };
})();
