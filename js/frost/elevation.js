"use strict";
// Signed distances to the coast and bridges are shared with boat travel.
// Simulation heights (sword offsets, leap and projectile curves) are local
// to the soil. Ground placement, lighting, camera and picking use metres
// relative to sea level. A tilted lens never changes the survey.
const FrostElevation = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { abs, min, max, floor, hypot, exp, sin, cos } = Math;
  const width = 257,
    height = 225,
    x0 = 128,
    z0 = 112;
  const ramp = (x, a, b) => {
    const u = min(1, max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const hills = [
    // Centre, east/west and north/south extent, rise.
    [-12, -52, 21, 20, 4.97],
    [-1, -66, 16, 26, 3.04],
    [20, -31, 30, 16, 1.39],
    [-70, -52, 27, 25, 4.82],
    [-88, -13, 22, 30, 3.36],
    [-59, 7, 24, 19, 1.65],
    [-77, 42, 23, 20, 3.03],
    [-52, 61, 20, 14, 1.65],
    [-8, -8, 22, 16, 2.06],
    [-21, 15, 15, 31, 1.78],
    [11, 32, 14, 14, 2.64],
    [14, 64, 24, 17, 1.61],
    [-10, 50, 15, 13, 1.25],
    [72, -30, 28, 24, 4.33],
    [87, -11, 27, 23, 2.85],
    [56, -3, 9, 21, 1.73],
    [76, 33, 19, 21, 2.55],
    [57, 58, 11, 20, 1.72],
  ];
  function bed(x, z) {
    const bank = R.water(x, z);
    if (bank <= 2.91) return 0;
    let ceiling = (bank - 2.91) * 0.215;
    for (const p of R.bridges) {
      const across = abs(x - p.x) - p.len / 2,
        north = abs(z - p.z) - p.width / 2;
      if (across < 24 && north < 24)
        ceiling = min(ceiling, 0.185 * max(0, hypot(max(0, across), max(0, north)) - 3.63));
    }
    let y =
      0.283 +
      0.223 * sin(0.19 * x + 0.125 * z) * cos(0.051 * x - 0.187 * z) +
      0.173 * sin(0.166 * z + 0.2 * x);
    for (const h of hills) y += h[4] * exp(-(((x - h[0]) / h[2]) ** 2 + ((z - h[1]) / h[3]) ** 2));
    return max(0, min(ceiling, y));
  }
  // Leave level house pads, the foot of the portcullis, the 3 guardian
  // arenas and a clear apron for stepping off each bridge.
  function generate() {
    const a = new Float32Array(width * height),
      b = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) a[i] = bed((i % width) - x0, floor(i / width) - z0);
    b.set(a);
    for (const p of [...R.sites, ...R.clearings]) {
      const x = p.x + x0,
        z = p.z + z0,
        d = p.r ?? 7.54;
      const r = d + (p.kind === "harbor" ? 3.42 : p.r > 2 ? 2.18 : p.r ? 0.49 : 0.79);
      const apron = r + 6.5;
      let alt = a[x + width * z];
      for (let j = Math.ceil(z - r); j <= z + r; j++) {
        for (let i = Math.ceil(x - r); i <= x + r; i++) {
          const dist = hypot(i - x, j - z);
          if (dist <= r) alt = min(alt, a[i + j * width] + 0.095);
        }
      }
      if (p.kind === "harbor") alt = 0;
      for (let j = Math.ceil(z - apron); j <= z + apron; j++) {
        for (let i = Math.ceil(x - apron); i <= x + apron; i++) {
          const dist = hypot(i - x, j - z);
          if (dist > apron) continue;
          const k = i + j * width;
          a[k] += (alt - a[k]) * (1 - ramp(dist, r, apron));
        }
      }
    }
    // Never let an apron spill over the water or a bridge deck.
    for (let i = 0; i < a.length; i++) if (b[i] === 0) a[i] = 0;
    // A pair of chamfer sweeps limits the grade before the final filter.
    const slope = 0.19,
      diagonal = slope * Math.SQRT2;
    for (const sign of [1, -1]) {
      for (let n = width + 1; n < a.length - width - 1; n++) {
        const i = sign > 0 ? n : a.length - 1 - n;
        const up = i - sign * width;
        a[i] = min(a[i], min(a[i - sign], a[up]) + slope, min(a[up - 1], a[up + 1]) + diagonal);
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < a.length - 1; i++) b[i] = 0.5 * a[i] + 0.25 * (a[i - 1] + a[i + 1]);
      for (let i = width; i < a.length - width; i++)
        a[i] = 0.5 * b[i] + 0.25 * (b[i - width] + b[i + width]);
    }
    for (let i = 0; i < a.length; i++) a[i] = max(0, a[i] - 0.078);
    return a;
  }
  let data;
  function y(x, z) {
    if (!(x > -x0 && z > -z0 && x < x0 && z < z0)) return 0;
    const a = (data ??= generate());
    const i = floor(x),
      j = floor(z),
      u = x - i,
      v = z - j,
      t = i + x0 + (j + z0) * width;
    return a[t] * (1 - max(u, v)) + a[t + width + 1] * min(u, v) + a[t + (u > v ? 1 : width)] * abs(u - v);
  }
  // Each square is cut from north-west to south-east. The ray changes
  // supporting triangle only when x, z or x-z crosses an integer. Merging
  // these three walks handles grazing rays, a skyline and an overhead
  // cursor exactly, without stepping across an unseen near bank.
  function crossing(x, d) {
    if (abs(d) < 1e-11) return Infinity;
    return (d > 0 ? floor(x) + 1 - x : Math.ceil(x) - 1 - x) / d;
  }
  function cast(origin, direction, datum = 0, end = 128) {
    const { x, z } = origin;
    const { x: dx, y: dy, z: dz } = direction;
    const diagonal = dx - dz;
    let a = crossing(x, dx),
      b = crossing(z, dz),
      c = crossing(x - z, diagonal);
    const ax = 1 / abs(dx),
      bz = 1 / abs(dz),
      cd = 1 / abs(diagonal);
    let t = 0,
      h = origin.y + datum - y(x, z);
    if (!(h >= 0) || !Number.isFinite(h) || !Number.isFinite(dx + dy + dz) || !(end > 0)) return null;
    for (let i = 0; i < 640; i++) {
      const next = min(a, b, c, end);
      const v = origin.y + datum + dy * next - y(x + dx * next, z + dz * next);
      if (v <= 0) {
        const at = h === v ? t : t + ((next - t) * h) / (h - v);
        return { x: x + dx * at, z: z + dz * at };
      }
      if (next >= end) return null;
      if (next === a) a += ax;
      if (next === b) b += bz;
      if (next === c) c += cd;
      h = v;
      t = next;
    }
    return null;
  }
  function field() {
    return { width, height, x0, z0, values: (data ??= generate()) };
  }
  return { y, cast, field };
})();
if (typeof module !== "undefined") module.exports = FrostElevation;
