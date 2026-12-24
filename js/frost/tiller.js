"use strict";
// Bow deformation in weapon-local metres. The guide, both horn tips
// and every metal inlay are evaluated from a single section curve.
const FrostTiller = (() => {
  const limb = [
    [0.156, 0, 0.062],
    [0.219, 0.017, 0.079],
    [0.356, 0.048, 0.066],
    [0.483, 0.028, 0.053],
    [0.578, -0.053, 0.043],
    [0.694, -0.207, 0.035],
    [0.853, -0.345, 0.031],
    [0.951, -0.384, 0.029],
    [1.032, -0.37, 0.026],
    [1.103, -0.324, 0.012],
  ];
  const cordMarker = [0, 1.043, -0.361];
  // Short fibres between the decorative laminations share curvature.
  // Integrating rotations of the unloaded centreline keeps its length
  // while the distance between the two tips shrinks under tension.
  const spine = limb.slice(0, -1).concat([cordMarker.slice(1), limb[limb.length - 1], [1.155, -0.27]]);
  const sections = [spine[0]];
  for (let i = 1; i < spine.length; i++) {
    const [y, z] = spine[i - 1],
      [a, b] = spine[i];
    const n = Math.ceil((a - y) / 0.026);
    for (let k = 1; k <= n; k++) sections.push([y + ((a - y) * k) / n, z + ((b - z) * k) / n]);
  }
  const tie = sections.findIndex((q) => q[0] === cordMarker[1]);
  const curvature = (y) => {
    const u = Math.max(0, Math.min(1, (y - 0.18) / 0.844));
    return u * (2 - u);
  };
  function bendTable(angle) {
    let [y, z] = sections[0];
    const profile = sections.map(([h, d], i) => {
      if (i) {
        const [a, b] = sections[i - 1];
        const q = angle * curvature((h + a) / 2);
        y += (h - a) * Math.cos(q) + (d - b) * Math.sin(q);
        z += (d - b) * Math.cos(q) - (h - a) * Math.sin(q);
      }
      const t = angle * curvature(h);
      return [y, z, Math.cos(t), Math.sin(t)];
    });
    return { profile, tip: profile[tie] };
  }
  const samples = Array.from({ length: 49 }, (_, i) => bendTable(i * 0.01));
  // Solve for an inextensible string over the actual hand position.
  // Only the total length is fixed. The serving starts above the grip.
  const cord = 2 * cordMarker[1];
  function stretch(tip, p) {
    const [y, z] = tip,
      square = p.x * p.x + (z - p.z) * (z - p.z);
    return Math.sqrt(square + (y - p.y) * (y - p.y)) + Math.sqrt(square + (y + p.y) * (y + p.y)) - cord;
  }
  function ties(p) {
    let a = 0,
      b = samples.length - 1;
    if (stretch(samples[0].tip, p) <= 1e-10) return samples[0].tip;
    while (b - a > 1) {
      const k = (a + b) >> 1;
      if (stretch(samples[k].tip, p) > 0) a = k;
      else b = k;
    }
    const u = samples[a].tip,
      v = samples[b].tip;
    const lo = stretch(u, p),
      hi = stretch(v, p);
    let w = Math.min(1, lo / (lo - hi));
    const shape = [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w];
    w = Math.min(1, w + stretch(shape, p) / (lo - hi));
    shape[0] = u[0] + (v[0] - u[0]) * w;
    shape[1] = u[1] + (v[1] - u[1]) * w;
    return shape;
  }
  function attachment(part) {
    const p = part.p,
      n = part.n,
      bend = p.slice(),
      norm = n.slice();
    const points = [];
    // Store each vertex in the rest section frame once. The handle,
    // arrow rest and leather binding below the fade stay rigid.
    for (let j = 1; j < p.length; j += 3) {
      const h = Math.abs(p[j]);
      if (h <= 0.18) continue;
      let i = 0;
      while (i < sections.length - 2 && sections[i + 1][0] < h) i++;
      const [y, z] = sections[i],
        [a, b] = sections[i + 1];
      const v = (h - y) / (a - y);
      points.push(j, 4 * i, v, p[j + 1] - (z + v * (b - z)), Math.sign(p[j]));
    }
    if (!points.length) return null;
    const data = new Float32Array(points);
    return (map) => {
      if (!map) {
        part.p = p;
        part.n = n;
        return;
      }
      for (let a = 0; a < data.length; a += 5) {
        const j = data[a],
          i = data[a + 1],
          v = data[a + 2],
          u = 1 - v,
          h = data[a + 3],
          d = data[a + 4];
        const y = map[i] * u + map[i + 4] * v;
        const z = map[i + 1] * u + map[i + 5] * v;
        const c = map[i + 2] * u + map[i + 6] * v;
        const s = map[i + 3] * u + map[i + 7] * v;
        bend[j] = d * (y + s * h);
        bend[j + 1] = z + c * h;
        norm[j] = c * n[j] + d * s * n[j + 1];
        norm[j + 1] = c * n[j + 1] - d * s * n[j];
      }
      part.p = bend;
      part.n = norm;
    };
  }
  function bind(weapon, parts) {
    const mounts = parts
      .filter((q) => q.joint === weapon)
      .map(attachment)
      .filter(Boolean);
    const line = weapon.userData.lines[0],
      map = new Float64Array(sections.length * 4);
    let previous = cordMarker[2];
    return () => {
      // Limb load is fully encoded by a string joint. Scrubbing a pose
      // needs neither a new time step nor a per-vertex replay buffer.
      const z = line.position.z;
      if (z === previous) return;
      previous = z;
      if (z >= cordMarker[2] - 1e-7) {
        for (const move of mounts) move(null);
        return;
      }
      let a = 0,
        b = samples.length - 1;
      while (b - a > 1) {
        const k = (a + b) >> 1;
        if (samples[k].tip[1] > z) a = k;
        else b = k;
      }
      const lo = samples[a],
        hi = samples[b];
      const w = Math.min(1, (z - lo.tip[1]) / (hi.tip[1] - lo.tip[1]));
      for (let i = 0, k = 0; i < sections.length; i++)
        for (let j = 0; j < 4; j++) map[k++] = lo.profile[i][j] * (1 - w) + hi.profile[i][j] * w;
      for (const move of mounts) move(map);
    };
  }
  return { limb, cordMarker, ties, bind };
})();
if (typeof module !== "undefined") module.exports = FrostTiller;
