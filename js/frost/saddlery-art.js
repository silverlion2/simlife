"use strict";
// Three dished steel lames hang from the rolled seam of the pauldron.
// Their return is leather, pierced by a pair of pins on either side.
// The shoulder on the inspection stand passes through this same cut.
Art.saddlery = (() => {
  const { Form } = Art;
  const { cos, sin, abs, exp } = Math;
  const columns = [-1, -0.91, -0.66, -0.39, -0.16, 0, 0.16, 0.39, 0.66, 0.91, 1];
  const levels = [0, 0.19, 0.55, 0.73, 0.85, 0.94, 1];
  function scale(p, d, j) {
    const f = new Form();
    const point = (u, v, lap = 0) => {
      const crown = 1 - abs(u);
      const arc = u * (0.814 - 0.071 * j) * (1 - 0.179 * v - 0.13 * v * v);
      const r = 0.259 - 0.027 * j + 0.009 * v + 0.012 * sin(v * 2.14) +
        Math.max(0, 1 - 6.25 * abs(u)) * 0.013 * v + lap;
      const y = -0.032 - j * 0.076 - (0.078 + 0.035 * crown) * v - 0.015 * crown;
      return [d * r * cos(arc), y, r * 1.087 * sin(arc)];
    };
    const strip = (paint, verts, reverse, shade) => {
      if (reverse) { verts.reverse(); shade.reverse(); }
      f.face(paint, verts, undefined, shade);
    };
    // Share the lip and return vertices, including the central ridge.
    // Winding is mirrored explicitly, not by a negative bone scale.
    const lap = -0.013;
    for (let i = 1; i < columns.length; i++) {
      const u = columns[i - 1], w = columns[i];
      const mirror = d < 0;
      for (let k = 1; k < levels.length; k++) {
        const a = levels[k - 1], b = levels[k];
        const paint = i === 1 || i === columns.length - 1 || k === levels.length - 1
          ? p.edge : k === 4 ? p.panel : p.steel;
        const shade = k === 1 ? 0.48 : 0.89 + k * 0.041 - Math.abs(u) * 0.23;
        strip(paint, [point(u,a), point(w,a), point(w,b), point(u,b)], mirror,
          [shade, shade, shade + 0.091, shade + 0.091]);
        strip(p.hide, [point(u,a,lap), point(w,a,lap), point(w,b,lap), point(u,b,lap)], !mirror,
          [0.34, 0.34, 0.54, 0.54]);
        if (u === -1 || w === 1) {
          const x = u === -1 ? u : w;
          strip(p.welt, [point(x,a), point(x,b), point(x,b,lap), point(x,a,lap)], x < 0 ? mirror : !mirror,
            [0.87, 0.83, 0.41, 0.46]);
        }
      }
      for (const v of [0, 1])
        strip(p.edge, [point(u,v), point(w,v), point(w,v,lap), point(u,v,lap)], v ? mirror : !mirror,
          [1.05, 1.05, 0.49, 0.49]);
    }
    for (const s of [-1, 1]) {
      const u = s * 0.66;
      const [x, y, z] = point(u, 0.55, 0.003);
      f.rock(p.edge, x, y, z, 0.019, 0.025, 0.024);
      // Contrast stitching follows the curvature of each return.
      for (let k = 0; k < 3; k++) {
        const a = k * 0.155 + 0.31;
        f.beam(p.welt, point(s * 0.84, a, 0.003), point(s * 0.84, a + 0.08, 0.003), 0.0047);
      }
    }
    const ridge = levels.slice(1).map((v) => [...point(0, v), 0.001 + 0.005 * v]);
    f.sweep(p.edge, ridge, 5);
    const node = f.bake();
    node.name = "Riveted lame";
    node.userData.rivet = { side: d, row: j };
    return node;
  }
  function fit(f, p, d) {
    // Keep the two fixed straps inside the cap even at full rebound.
    for (const s of [-1, 1]) {
      const samples = [
        [0.161, 0.031, 0.099], [0.222, -0.027, 0.143], [0.213, -0.107, 0.126],
        [0.183, -0.192, 0.109], [0.148, -0.238, 0.081], [0.112, -0.266, 0.064],
      ];
      f.sweep(p.hide, samples.map(([x,y,z]) => [d*x, y, z*s, 0.017]), 6);
      f.rock(p.edge, d * 0.216, -0.023, 0.142 * s, 0.031, 0.029, 0.025);
    }
    const rows = [0, 1, 2].map((i) => scale(p, d, i));
    for (const node of rows) f.group.add(node);
    let last = null, start = 0;
    return (unit, t) => {
      const shot = unit.rivet?.side === d ? unit.rivet : null;
      if (!shot && !last) return;
      if (shot !== last) { last = shot; start = t; }
      const age = t - start;
      for (let i = 0; i < rows.length; i++) {
        const v = age - i * 0.012;
        const pulse = shot && v >= 0 && v < 0.28 ? exp(-18 * v) * sin(52 * v) : 0;
        rows[i].rotation.z = -d * (0.054 + i * 0.008) * pulse;
        rows[i].position.x = -d * 0.0038 * pulse;
      }
    };
  }
  return { fit };
})();
