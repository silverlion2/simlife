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
  return { mount, leaf, brooch, chain, crest };
})();
