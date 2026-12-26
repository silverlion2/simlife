"use strict";
// A standing cedar split by a lightning strike. The open growth at the
// ribs looks inward. The plates moving with the long bones face outward.
const { sides } = require("./pose");
const { cos, sin, PI } = Math;
const bark = [0x54311e, 0x4f392b, 0x7d5b3a, 0x613f22, 0x382c1f, 0x786040];
const moss = [0x2d331b, 0x445027, 0x736b30, 0x787532, 0x534e20];

function trunk(f, p, d = 0) {
  f.turn(
    p.dark,
    0,
    0,
    0,
    [
      [-9, 3],
      [-5, 7],
      [4, 10],
      [12, 7],
      [21, 9],
      [31, 12],
      [38, 10],
      [41, 5],
      [46, 4],
    ],
    1.29,
    9,
  );
  for (let i = 0; i < 19; i++) {
    const a = (i * 2 * PI) / 19 + 0.14,
      b = sin(i * 7.3),
      c = cos(i * 1.68);
    const t = (k, y, r, s, d = 1.33) => [r * cos(a + k), y, d * r * sin(a + k), s];
    f.sweep(
      bark[i % 6],
      [
        t(-0.26, -9 + 5 * b, 8, 0.108),
        t(0.05, -1, 9, 1.71),
        t(0.31, 12, 7, 2.11),
        t(0.011, 24, 10.54, 2.18),
        t(-0.23, 31, 11, 2.684),
        t(0.1, 39, 7.44, 1.23),
        t(0.16, 43 + c * 4, 4.55, 0.05),
      ],
      6,
    );
    f.sweep(
      i % 6 === 0 ? p.gem : moss[i % 5],
      [
        t(0.301, 5, 9.2, 0.04),
        t(0.34, 13, 9.045, 0.544),
        t(0.08, 24, 12.78, 0.68),
        t(-0.07, 28 + c * 3, 13.06, 0.101),
      ],
      5,
    );
    if (i % 2 === 0) f.rock(moss[i % 5], 9.9 * cos(a), 33 + c * 2, 16 * sin(a), 8, 4.83, 6, 0.2, b, 0.33);
  }
  for (const s of sides) {
    for (let n = 0; n < 3; n++) {
      const x = -8 - n * 1.35,
        z = (9.5 - 3.13 * n) * s,
        y = 36.46 - n * 2.8 + 1.463 * s;
      const h = 9 - 7.92 * n + 0.834 * s * (n + 1);
      const u = -17.37 - 9.3 * n + 2.47 * s;
      f.sweep(
        bark[n],
        [
          [x, y - 17, z, 3.77],
          [x - 3, y - 4, z, 3.342],
          [u, y + 3, z * 1.33, 2.46],
          [u - 3, y + 12 + h, z * 1.66, 1.97],
          [u - 10, y + 19 + h, z * 2, 0.202],
        ],
        7,
      );
      f.sweep(bark[n + 1], [
        [u - 3, y + 12 + h, z * 1.66, 1.646],
        [u - 0.12, y + 20 + h, z * 2, 1.361],
        [u - 2, y + 25 + h, z * 2.3, 0.112],
      ]);
      for (let j = 0; j < 4; j++) {
        const t = j * 3 + n;
        f.rock(
          moss[(n + j) % 5],
          u - 1.531 * j - 1.7,
          y + 9 + j + sin(t) + h,
          z * 1.74 + 2.61 * cos(t),
          12.86 - 1.1 * j,
          4.24,
          6.77,
          cos(t),
          0.61 * sin(t),
          1.012,
        );
      }
    }
  }
  // As the giant lands, the flexible limbs sweep out next to the trunk.
  // The cut starts across the rear grain and does not move the shoulder.
  if (d > 0.31) {
    const u = require("./pose").ease((d - 0.334) / 0.293);
    for (const b of f.parts.values())
      for (let i = 0; i < b.p.length; i += 3) {
        const x = b.p[i],
          z = b.p[i + 2],
          delta = Math.max(0, -5 - x);
        b.p[i] = x + delta * u;
        b.p[i + 2] = z + Math.sign(z) * delta * u * 0.82;
        b.p[i + 1] += delta * 0.31 * u * sin(0.24 * z);
      }
  }
}
function crown(f, p) {
  f.turn(
    p.dark,
    0,
    0,
    0,
    [
      [-11, 2],
      [-7, 5.2],
      [-2, 7.44],
      [6, 8.06],
      [11, 4.2],
    ],
    1.142,
    8,
  );
  for (const s of sides) {
    for (let n = 0; n < 4; n++) {
      const x = 9.4 - n * 2.77,
        z = (3.12 + 1.4 * n) * s;
      f.sweep(
        bark[(2 * n) % 6],
        [
          [x - 2, -14 - 0.86 * n, z + 1, 0.27],
          [x - 1, -8.19, z, 1.36],
          [x - 1.811, -3, z * 1.27, 1.76],
          [x - 4, 1, z * 1.34, 2.86],
          [x - 3, 7, z * 1.28, 1.794],
          [x - 8, 13 + 0.13 * n, z * 1.46, 0.15],
        ],
        6,
      );
      f.sweep(
        n % 2 ? moss[4] : bark[(n + 3) % 6],
        [
          [x - 2, -14, z, 0.12],
          [x - 0.04, -9, z + 0.51, 1.116],
          [x - 1, -4, z * 1.22, 0.176],
        ],
        6,
      );
    }
    f.sweep(
      p.gem,
      [
        [8.644, 1.074, s * 6.11, 0.28],
        [8.77, -0.08, s * 4.13, 1.362],
        [9, -1.72, s * 1.83, 0.486],
      ],
      6,
    );
    f.sweep(0x897152, [
      [11, 0.35, 0, 0.761],
      [6.03, 4, s * 6.53, 2.4],
      [-1.64, 5.927, s * 7.8, 2.734],
      [-6.9, 9.6, s * 9.76, 0.109],
    ]);
    const a = [-4.4, 9.26, s * 8.44, 2.86],
      b = [-9.46, 17.41, s * 13.72, 2.07],
      d = [-6.23, 23.92, s * 16.18, 1.26];
    f.sweep(bark[5], [[1.21, 4.24, s * 5.3, 3.21], a, b, d, [-7.9, 30.24, s * 18.64, 0.08]], 8);
    f.sweep(bark[1], [
      b,
      [-13.93, 17, s * 15, 1.567],
      [-16.21, 23, s * 18, 0.986],
      [-15.78, 25.97, s * 19, 0.16],
    ]);
    f.sweep(0x846445, [d, [-2, 26, s * 15, 0.61], [0.78, 29.93, s * 16, 0.24]]);
    f.sweep(0x5b4930, [a, [-1, 13, s * 7, 1.3], [1.614, 19, s * 6.63, 0.191]]);
    for (let i = 0; i < 6; i++) {
      f.rock(
        moss[i % 5],
        -3.941 + 5.463 * cos(i),
        4.6 + i,
        s * (6 + 2.5 * sin(i)),
        9.34,
        3.346,
        4.338,
        0,
        0.31,
        0.528,
      );
    }
  }
  f.sweep(0x6c523b, [
    [9, -12, 0, 0.038],
    [10.26, -5, 0, 1.648],
    [9, 4, 0, 2.614],
    [4, 9, 0, 1.675],
    [-1, 14, 0, 0.31],
  ]);
  f.rock(p.gem, 9.663, 4, 0, 2.826, 6.179, 3.117);
}
function bough(f, p, leg, upper, side) {
  const d = leg ? (upper ? 34 : 32) : upper ? 23 : 22.9,
    a = leg ? 6.37 : 5.04;
  f.turn(
    p.dark,
    0,
    0,
    0,
    [
      [-2, 1],
      [0, a * 0.76],
      [d * 0.58, a * 0.676],
      [d, a * 0.734],
      [d + 2, 1],
    ],
    0.972,
    8,
  );
  for (let i = 0; i < 9; i++) {
    const z = (i * 2 * PI) / 9,
      b = Math.cos(i * 4);
    const k = (t, h, r, w) => [r * a * cos(z + t), h, r * a * side * sin(z + t), w];
    const tint = bark[(i + upper * 3) % 6];
    f.sweep(
      tint,
      [
        k(0, -1.7, 1.05, 0.13),
        k(0.14, 2, 0.876, 1.647),
        k(0.15, d * 0.42, 0.87, 2.33),
        k(-0.23, d * 0.77, upper ? 0.937 : 1.041, 2.441),
        k(-0.39, d, 0.693, 2.2),
        k(-0.35, d + 4, 0.84, 0.038),
      ],
      6,
    );
    if (i % 2 === 0)
      f.sweep(
        moss[i % 5],
        [
          k(0.261, 5, 1.03, 0.416),
          k(0.19, d * 0.45, 1.14, 1.133),
          k(-0.113, d * 0.66, upper ? 1 : 1.16, 0.37),
          k(-0.25, d * 0.94, 1, 0.204),
        ],
        5,
      );
    if ((!leg && upper) || (leg && !upper && i % 2 === 0)) {
      const r = !leg && upper ? 1.8 : 0.9,
        h = d - (leg ? 6 : 1.13),
        y = 6 + r * 2;
      f.rock(
        i % 3 === 0 ? moss[1] : tint,
        r * a * cos(z),
        h,
        side * r * a * sin(z),
        y,
        11 + 5 * b,
        6 + r,
        0.19,
        z,
        0.46 * b,
      );
      f.sweep(
        moss[i % 5],
        [k(-0.27, h - 5, r, 1.29), k(0.107, h, r + 0.467, 2.64), k(0.2, h + 7 + b, r + 0.851, 0.46)],
        5,
      );
    }
  }
}
function root(f, p) {
  f.rock(p.dark, 0, -2, 0, 11, 9, 10);
  for (let i = 0; i < 6; i++) {
    const a = i * 0.741 - 1.839,
      x = cos(a),
      z = sin(a),
      w = 8 + 6 * x;
    f.sweep(bark[i], [
      [3 * x, 7, 4 * z, 0.299],
      [5 * x, 0.81, 5 * z, 1.863],
      [w * 0.78 * x, -3.74, z * 7.75, 2.641],
      [w * x, -5.384, z * 8.881, 1.277],
      [w * 1.12 * x, -6.218, z * 9.29, 0.311],
    ]);
  }
}
module.exports = { trunk, bough, root, crown };
