"use strict";
const { sides, add, sub, unit, along } = require("./pose");
const { cos, sin, PI, abs, max, min, sqrt } = Math;
const tau = 2 * PI;
const power = (v, k) => Math.sign(v) * abs(v) ** k;
function stitch(f, c, a, b, d = 0.285) {
  f.sweep(c, [a.concat(d), b.concat(d)], 4);
}
function surface(f, w, h, point, material) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i / w,
        y = j / h,
        u = (i + 1) / w,
        v = (j + 1) / h;
      f.face(material((x + u) / 2, (y + v) / 2, i, j), [point(x, y), point(u, y), point(u, v), point(x, v)]);
    }
}
// A couched braid along the visible selvage. Each accent is attached to
// a local fold. No floating coat of arms when the cape whips round.
function blazon(f, p, point, edge) {
  const { id } = p;
  const cord = [0xd3884b, 0xc9ab56, 0x77bde1, 0xedb966, 0xd98d38, 0xd48265][id];
  const light = [0xffcb76, 0xd1e483, 0xb9eeff, 0x96dbde, 0xfcc472, 0xf9acc3][id];
  function stitch(dye, knots, radius) {
    const thread = [];
    for (let i = 1; i < knots.length; i++) {
      const [a, b] = knots[i - 1], [x, y] = knots[i];
      const n = Math.ceil(32 * Math.hypot(x - a, y - b));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const q = point(a + (x - a) * j / n, b + (y - b) * j / n);
        // Tuck the embroidery in at the outermost fold. The stitch
        // may ride over the fabric but must never extend its silhouette.
        q[0] = max(q[0], edge + radius);
        q[2] += 0.74;
        thread.push([...q, radius]);
      }
    }
    thread[0][3] *= 0.37;
    thread.at(-1)[3] *= 0.37;
    f.sweep(dye, thread, 5);
  }
  stitch(cord, [[0.88, 0.18], [0.88, 0.88], [0.13, 0.88]], 0.48);
  stitch(light, [[0.927, 0.36], [0.927, 0.925], [0.1, 0.925]], 0.32);
  const panels = [0.84, 0.72, 0.59, 0.47, 0.345, 0.216];
  const start = [0.53, 0.68, 0.37, 0.71, 0.61, 0.676][id];
  for (const [i, u] of panels.entries()) {
    const v = start + (i % 2) * 0.085;
    stitch(i % 2 ? cord : light, [[u - 0.041, 0.87], [u, v], [u + 0.041, 0.87]], i % 2 ? 0.54 : 0.71);
    if (!(i % 2)) stitch(light, [[u, 0.91], [u, v + 0.065]], 0.43);
  }
}
function cloak(f, r) {
  const { body, stance: q, p } = r;
  const { id, scarf, cloth, fold, shine, trim, robe } = p;
  const { wind, follow, drive, flex, breath, pitch, time, death } = q;
  // The first two rows attach at the actual gorget, then the folded hem
  // trails in world space. Different layers do not slide over the clasp.
  if (id === 7) return;
  const length = [79, 64, 88, 67, 39, 60, 78, 0, 0, 94, 86, 66][id];
  const twist = sin(time * 0.919),
    down = cos(time * 1.177),
    b = sin(time * 0.51);
  const windBack = min(0.84, 0.122 + 0.52 * wind);
  const ySpan = sqrt(1 - windBack * windBack);
  function point(a, v) {
    const u = a * 2 - 1;
    const p0 = body([-4.08 - 3.9 * (1 - u * u), 37.8 - 3.77 * u * u, 12.13 * u]);
    const crease = sin(14.7 * u + 2.18 * v + twist * 0.617) + 0.48 * sin(6.71 * u - 4.86 * v + down);
    const scallop =
      (1 - 0.158 * abs(u) ** 3.1 + 0.081 * sin(8 * u - 4 * v) + 0.026 * power(cos(19 * u), 3)) * v;
    const curl = sin(v * 5.68 - 1.7 * u - 1.65 * wind + time);
    const torn =
      id === 9
        ? 1 - 0.218 * Math.pow(0.5 + 0.5 * sin(27.887 * u + 0.084), 2) * v * v
        : id === 6
          ? 1 - 0.153 * Math.pow(0.5 + 0.5 * sin(31.41 * u + 0.717), 3) * v * v
          : 1;
    const len = scallop * length * torn;
    const bow = sin(v * PI);
    const fl = sin(2 * PI * v + time - 1.135 * u);
    const drift = (3.04 * drive + 2.6 * flex + 2.45 * twist) * v;
    const fan = sin(v * 2.28) * u;
    const roll = 8.44 * power(sin(v * 4.6 + time), 1.34) * sin(v * PI);
    const back =
      len * windBack +
      9.81 * bow +
      8.34 * v +
      9.15 * sqrt(v) +
      3.04 * curl * v -
      19.61 * fan +
      7.46 * wind * v;
    return [
      p0[0] - back + 5.48 * crease * (0.09 + 0.71 * v) + roll * 0.57,
      p0[1] -
        len * ySpan +
        (-9 * bow + 2.44 * fl + 2 * follow) * v +
        2.36 * u * v -
        6.18 * curl * v +
        crease * v * 4.39 -
        22.18 * windBack * fan -
        6.51 * windBack * bow +
        roll * windBack,
      p0[2] +
        u * (3.17 * bow + 7.22 * v) +
        drift +
        10.42 * creaseWave(crease, v) +
        3.4 * v * curl +
        3.11 * crease * (0.22 + v),
    ];
  }
  function creaseWave(fold, v) {
    return fold * (0.124 * v + 0.066) * sin(v * 1.856);
  }
  let edge = Infinity;
  const fabric = (u, v) => {
    const xyz = point(u, v);
    edge = min(edge, xyz[0]);
    return xyz;
  };
  surface(f, 38, 25, fabric, (u, v, i, j) => {
    if (i === 0 || i === 37 || j === 24) return fold;
    if (i === 1 || i === 36 || j === 23) return cloth;
    const ridge = 0.5 + 0.5 * sin(14.7 * (u * 2 - 1) + 2.18 * v + twist * 0.617);
    return {
      tint: id === 0 || id === 1 || id === 9 ? scarf : cloth,
      scale: (0.241 + 0.994 * ridge * ridge) * (1.02 - 0.422 * v),
    };
  });
  if (id < 6) blazon(f, p, point, edge);
  for (let k = 0; k < 2; k++) {
    const inset = 0.048 * k;
    for (const side of sides) {
      const u = side === 1 ? 0.99 - inset : 0.01 + inset;
      f.sweep(
        k ? fold : trim,
        Array.from({ length: 24 }, (_, j) => point(u, j / 23).concat(k ? 0.45 : 0.26)),
        5,
      );
    }
    f.sweep(
      k ? fold : trim,
      Array.from({ length: 28 }, (_, i) => point(i / 27, 0.99 - inset).concat(k ? 0.37 : 0.24)),
      5,
    );
  }
  for (let h = 0; h < 7; h++) {
    const u = 0.071 + h * 0.143;
    const base = point(u, 0.93);
    stitch(f, trim, base, point(u + 0.023, 0.894));
    stitch(f, trim, base, point(u - 0.023, 0.894));
  }
  // An independent narrow stole flutters behind the shoulder.
  const silk = (u, v) => {
    const a = body([-3.86, 38 + u * 3, 6.67 + u * 3.2]);
    const flutter = sin(9.1 * v + time * 1.42 + u);
    return add(a, [
      -(42 + 11 * wind) * v,
      5.8 * flutter * v + 2.81 * twist * v + 9.1 * v * wind - 18.45 * v * v - 3 * u * v,
      5.21 * sqrt(v) + 4 * flutter * v,
    ]);
  };
  surface(f, 3, 18, silk, (u, v) => (u > 0.8 ? fold : scarf));
}
function skirts(f, r) {
  const { p, stance: q, body } = r;
  const { plated, robe, shell, dark, cloth, shine, scarf, trim, fold } = p;
  if (robe) gown(f, r);
  const { seat, time, drive, follow, wind } = q;
  for (const side of sides) {
    const front = side < 0;
    const len = robe ? (front ? 37 : 54) : front ? 25.48 : 34;
    const tab = (a, t) => {
      const u = a * 2 - 1;
      const x0 = body([-side * (9.66 - 3.16 * u * u), 4, 10 * u]);
      const air = -sin(6.4 * t + 3.46 * u + time);
      const flare = 3.6 + sin(time) * 2 + drive * 5;
      const x = front
        ? max(0, 1.08 * (r.knees[0][0] - seat[0])) * min((t * len) / 34, 1) + 3.45 * t + 1.333 * air * t
        : (4.72 + len * 0.46 * wind + flare * 0.8) * -t;
      return add(x0, [
        x,
        -t * len * (1 - 0.144 * u * u) + t * t * air * 1.246 + 2 * drive * t,
        front ? u * 3.24 * t : 5 * u * t,
      ]);
    };
    surface(f, 12, 11, tab, (a, t, i, j) => (i === 0 || i === 11 || j === 10 ? fold : front ? scarf : cloth));
    for (const u of [0.044, 0.956])
      f.sweep(
        trim,
        Array.from({ length: 12 }, (_, j) => tab(u, j / 11).concat(0.317)),
        5,
      );
    // Lapped tassets wrap toward the front seam. Their hinges rise
    // independently with the corresponding knee.
    const z = side * 13.44,
      knee = r.knees[side > 0 ? 1 : 0],
      kx = knee[0] - seat[0];
    for (let h = 0; h < 3; h++) {
      const edge = (a, t) => {
        const u = a * 2 - 1,
          drop = h * 5.4 + t * 7.7;
        return add(seat, [
          1.77 + u * 9 + (kx * drop) / 38 - 2.792 * t,
          3.016 - drop + 1.86 * u * u + 0.14 * kx * t,
          z + side * (1.567 - 3.16 * u * u + 0.681 * t + 0.244 * h),
        ]);
      };
      surface(f, 9, 3, edge, (u, v, i, j) => (plated ? (h === 0 ? dark : shell) : h === 2 ? cloth : p.wax));
      f.sweep(
        plated ? shine : trim,
        Array.from({ length: 10 }, (_, i) => edge(i / 9, 0.96).concat(0.46)),
        6,
      );
      for (const u of [0.165, 0.788]) {
        const [x, y, z] = edge(u, 0.491);
        f.orb(shine, x, y, z, 1.083, 1.083, 1.083);
      }
    }
  }
}
module.exports = { cloak, skirts };

// Split riding gown. The outside gusset follows the leading knee, with
// pleats opening on the rear step. A shorter overcoat shares the waist.
function gown(f, r) {
  const { stance: q, p, body } = r;
  for (const side of sides) {
    const knee = r.knees[side > 0 ? 1 : 0];
    const seam = (a, t) => {
      const u = a * 2 - 1;
      const hinge = sin(PI * t);
      const pleat = sin(15 * u + q.time * 0.42 + t * 0.812);
      const top = body([10.62 * u, 5, side * (3.21 + 11.49 * cos(1.39 * u))]);
      const hem = t * (p.id === 5 ? 41 : 57);
      const trail = 8.4 * q.wind * t + 15.47 * t * t + 4.87 * u * t;
      return [
        top[0] + u * 12.4 * t + (knee[0] - q.seat[0]) * hinge * 0.77 - trail + 2.7 * pleat * t,
        top[1] - hem + 11.1 * t * u * u + 2 * pleat * t + 6.332 * q.wind * t,
        top[2] + side * (5.14 * t + 3.51 * hinge + (0.159 + t) * pleat * 3.157),
      ];
    };
    surface(f, 23, 14, seam, (a, t, i, j) =>
      i === 0 || i === 22 || j === 13
        ? p.trim
        : i === 1 || i === 21 || j === 12
          ? p.fold
          : { tint: p.cloth, scale: 1.099 + 0.77 * sin(29 * a - 1.66 * t) },
    );
    for (let j = 0; j < 3; j++) {
      const end = [0, 0.5, 1][j];
      f.sweep(
        p.shine,
        Array.from({ length: 17 }, (_, i) => seam(end, i / 16).concat(0.369)),
        5,
      );
    }
  }
}
