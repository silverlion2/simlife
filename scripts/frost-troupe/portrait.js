"use strict";
// One eye line and one crown line for profile, turned and bowed poses.
// The side key runs along the brow, bridge of the nose, lips and chin.
const { sides } = require("./pose");
const { ruby } = require("./garb");
const { PI, cos, sin } = Math;
function head(f, p) {
  const { id, skin, enemy, hair, shade, woman, dark, scarf, shine } = p;
  const beard = id === 4 || id === 0;
  const shadow = woman ? 0x854834 : 0x6c392b;
  const lighter = [0x67342b, 0xb65b29, 0xffefda, 0xefce7b, 0xde8843, 0x604338][id] ?? 0x777066;
  // Horizontal loops are centred behind the cheekbone on an adult skull.
  f.turn(
    skin,
    0,
    0,
    0,
    [
      [-8.7, 0.2],
      [-8.51, 3.45],
      [-7, 5.3],
      [-4.5, 6.18],
      [-1.6, 6.66],
      [1.45, 6.67],
      [4.51, 6.48],
      [6.47, 5.56],
      [8.17, 3.69],
      [8.93, 0],
    ],
    0.885,
    21,
  );
  f.orb(skin, 4.12, -4.1, 0, 6.491, 7.72, 8.296, 0.1, 0, 0.022);
  f.orb(skin, 5.209, -7.13, 0, 4.451, 3.216, 5.482, 0, 0, -0.212);
  f.orb(shadow, 6.813, -4.957, 0, 2, 1.138, 4.556);
  f.orb(0x301c18, 6.961, -5.023, 0, 1.958, 0.45, 4.645);
  f.orb(woman ? 0xd18269 : 0xb07957, 7.119, -5.497, 0, 1.737, 0.664, 3.48);
  for (const s of sides) {
    f.orb(skin, 3.388, -2.408, s * 3.03, 5.059, 4.073, 3.371, -0.111 * s, 0.18 * s, -0.092);
    f.orb(shadow, -0.904, -0.974, 5.781 * s, 2.713, 4.743, 1.332, 0.161, 0, -0.217);
    f.sweep(skin, [
      [-0.267, -2.565, 6.18 * s, 0.53],
      [-1.466, -0.224, 6.457 * s, 0.62],
      [-1.36, 0.846, 6.252 * s, 0.532],
      [0.231, 0.891, 6.083 * s, 0.418],
    ]);
    // The orbital shadow stays narrow enough for eyes to read at scale.
    f.orb(0x543025, 5.518, -0.08, 2.91 * s, 2.106, 1.888, 3.364, -s * 0.091, -s * 0.31, 0.05);
    f.orb(0xe4cdb0, 5.925, -0.183, 2.866 * s, 1.96, 1.055, 2.775, s * 0.008, -0.348 * s, 0.04);
    f.orb(0x171418, 6.633, -0.175, 2.924 * s, 1.028, 1.074, 1.086);
    f.orb(0xffebcf, 7.034, 0.052, 3.125 * s, 0.418, 0.526, 0.562);
    // A fine dark lash and a brighter brow plane remain separate at
    // the 2x bake, including underneath a hood or the silver circlet.
    f.sweep(0x362222, [
      [6.667, 0.18, 1.918 * s, 0.092],
      [6.93, 0.363, 2.979 * s, 0.221],
      [6.361, 0.192, 3.981 * s, 0.278],
      [5.24, 0.25, 4.68 * s, 0.066],
    ]);
    f.sweep(id === 2 || id === 3 ? 0x845745 : hair, [
      [6.847, 0.762, 1.09 * s, 0.275],
      [6.326, 1.149, 2.884 * s, 0.565],
      [5.645, 1.48, 4.09 * s, 0.519],
      [4.567, 1.27, 4.819 * s, 0.127],
    ]);
    f.face(skin, [
      [6.386, 1.502, s * 0.612],
      [8.384, -2.531, s * 0.514],
      [7.196, -2.937, s * 1.427],
      [6.2, -2.108, s * 1.918],
    ]);
    f.orb(shadow, 7.598, -3.21, s * 1.103, 1.334, 0.551, 1.043);
  }
  f.sweep(skin, [
    [6.27, 1.836, 0, 0.68],
    [7.423, -0.974, 0, 0.72],
    [7.984, -2.514, 0, 0.704],
    [7.098, -3.212, 0, 0.485],
  ]);
  for (let n = -4; n <= 4; n++) {
    if (!beard) break;
    const z = n * 1.111;
    const l = id === 4 ? 6.641 : 1.042;
    f.sweep(n % 2 ? p.hair : lighter, [
      [6.56 - 0.128 * z * z, -4.562 - Math.abs(n) * 0.216, z, 0.544],
      [7.354 - z * z * 0.138, -7.336, z, 1.081],
      [7.34 - z * z * 0.144, -8.875 - l * 0.687, z, 0.885],
      [8.162 - z * z * 0.12, -8.654 - l + Math.abs(n) * 0.361, z * 0.73, 0.03],
    ]);
  }
  if (beard) {
    for (const s of sides)
      f.sweep(hair, [
        [7.509, -3.762, s * 0.341, 0.651],
        [7.615, -4.271, s * 2.165, 0.798],
        [6.77, -5.318, s * 3, 0.687],
        [5.327, -6.54, 4.561 * s, 0.48],
      ]);
  }
  if (enemy) return;
  if (id === 4) flint(f, p);
  if (id === 2) {
    f.hoop(p.shine, 0, 3.84, 0, 7.83, 0.56, PI / 2, 0.1, 0.092);
    for (const s of sides) {
      for (let j = 0; j < 3; j++)
        f.sweep(p.shine, [
          [-(2.11 + j), 3.33, s * 7.42, 0.713],
          [1.643, 5.437 + j * 0.92, s * 7.66, 0.956],
          [-1.11 - j, 9.83 + j * 2.73, s * 7.46, 0.341],
          [-3 - j, 10.39 + j * 2.661, s * 7.35, 0.031],
        ]);
      f.rock(p.gem, 0.586, 5.3, s * 8.33, 2.903, 4.861, 1.883, 0, 0, -0.316);
      f.orb(p.shine, -0.22, 0.814, s * 7.89, 1.739, 1.483, 1.976);
      f.sweep(hair, [
        [2.923, 3.89, s * 6.84, 0.643],
        [2.5, -4.5, s * 7.16, 1.236],
        [3.97, -9.49, 6.72 * s, 1.013],
        [4.93, -15.72, 7.97 * s, 0.216],
      ]);
    }
  }
  if (id === 1) {
    hood(f, p);
    for (const s of sides)
      for (let j = 0; j < 6; j++) {
        const h = Math.sin(j * 3.744),
          w = (4.981 + 0.224 * j) * s;
        f.sweep(j % 2 ? hair : lighter, [
          [4, 3, w * 0.93, 1.13],
          [4.441, -4, w, 1.036],
          [4.761 + h, -9, w, 0.701],
          [3.21 + 2 * h, -12.56 - 2 * j, w - 1.6, 0.161],
        ]);
      }
    return;
  }
  if (id === 0 || id === 4)
    f.turn(
      hair,
      1,
      0,
      0,
      [
        [-8.86, 0.11],
        [-7.88, 5.49],
        [-6.655, 6.178],
        [-5.41, 5.724],
      ],
      0.978,
      19,
    );
  f.orb(hair, -1, 4.576, 0, 13.91, 9.94, 13.812);
  f.orb(hair, -1.929, 2.369, 0, 14.495, 14.76, 13.828, 0, -0.042, 0.22);
  const length = id === 2 ? 31 : id === 3 ? 10 : id === 1 ? 8 : 4;
  for (let j = 0; j < 58; j++) {
    const a = j * 2.4;
    const x = cos(a),
      z = sin(a),
      dog = sin(j * 0.847);
    const wave = j % 3;
    const stripe = j % 5 === 0 || j % 7 === 4 ? lighter : hair;
    const m = sin(j * 6.57),
      b = 1 + 0.149 * dog;
    // Wind lifts the outer locks. Recessed roots and much finer ends
    // break up specular streaks in oblique light.
    const path = [
      [1 + 2 * wave, 8.08, z, 0.938],
      [0.341 + 5 * x, 8.971 + dog, z * 3.91, 0.987],
      [-1.767 + 7.533 * x, 6.56 + dog, z * 6.708, 0.812],
    ];
    if (x > 0.44)
      path.push(
        [3.166 + 1.91 * x, 5.81 + wave * 0.531, 5.262 * z, 0.794],
        [3.96 + 1.64 * x + dog, 4.443 + dog * 0.931, 6.641 * z, 0.76],
        [2.913 + 2.2 * x, 1.661 + wave + dog, 6.89 * z, 0.51],
        [1.381 + 3 * x, -0.941 + wave + dog, 6.962 * z, 0.06],
      );
    else
      path.push(
        [-1.296 + 7.54 * x + dog, 2.227, z * 6.978 * b, 1.13],
        [-4.6 + 6.74 * x, -0.658, z * 6.74, 0.941],
        [-5.24 + 6.1 * x + 1.17 * dog, -2.68 - wave, z * 6.642 * b, 0.896],
        [
          -7.76 + 5.68 * x + 1.167 * m - length * 0.316,
          -4.733 + 0.995 * wave - length * 0.31,
          z * 6.366,
          0.793,
        ],
        [
          -9.479 + 5.847 * x + 1.16 * dog - length * 0.719,
          -2.477 + 2.086 * m - length * 0.74,
          z * 4.631,
          0.584,
        ],
        [-12.234 + 5.404 * x - length * 0.829, -2.432 + wave + 3.139 * m - length * 0.731, z * 6.128, 0.041],
      );
    f.sweep(stripe, path, 5);
  }
}
module.exports = { head };

function hood(f, p) {
  const { sin, cos, PI } = Math;
  const arch = (a, t) => {
    // Crown to nape, then two long panels either side of the cheek.
    const phi = (a - 0.5) * 3.678;
    return [
      7.96 - t * 23.54 - 2.47 * Math.abs(sin(phi)) * (1 - t),
      -1.91 + (12.44 - 5.86 * t * t) * cos(phi) + 2.1 * sin(t * PI) - 3.46 * t * t,
      (8.31 - 5.12 * t ** 3 + 1.04 * sin(t * PI)) * sin(phi),
    ];
  };
  for (let j = 1; j <= 9; j++)
    for (let i = 1; i <= 18; i++) {
      const a = (i - 1) / 18,
        b = i / 18,
        u = (j - 1) / 9,
        v = j / 9;
      f.face(j === 1 ? p.fold : p.cloth, [arch(a, u), arch(b, u), arch(b, v), arch(a, v)]);
    }
  for (const h of [0, 0.109, 0.677])
    f.sweep(
      h ? p.trim : p.wax,
      Array.from({ length: 22 }, (_, j) => arch(j / 21, h).concat(h ? 0.232 : 0.456)),
    );
  for (const s of sides) {
    const t = (s + 1) / 2;
    const hem = (u) => [4.71 - 19 * u, -10.87 + 0.79 * sin(PI * u), s * (9.41 - 2.41 * u)];
    for (let j = 0; j < 9; j++) {
      const a = j / 9,
        b = (j + 1) / 9;
      f.face(p.cloth, [arch(t, a), arch(t, b), hem(b), hem(a)]);
    }
    f.sweep(p.trim, [arch(t, 0).concat(0.37), hem(0).concat(0.646), hem(0.37).concat(0.31)]);
    f.rod(p.shine, 0.25, -7.383, 9 * s, 2.67, 0.91, 2.67, PI / 2);
  }
}

function flint(f, p) {
  // A scorched leather cap. A split brim is pinned on the powder side.
  const { PI, cos, sin } = Math;
  f.turn(
    p.wax,
    -1.774,
    4.162,
    0,
    [
      [-2.347, 8.137],
      [-1.996, 12.61],
      [-1.38, 13.641],
      [-0.38, 9.1],
      [0, 8.871],
      [4.4, 8.311],
      [7.05, 5.73],
      [7.92, 0],
    ],
    0.917,
    20,
    0.044,
    -0.161,
    -0.094,
  );
  f.turn(
    0x631f17,
    -1.774,
    4.12,
    0,
    [
      [-0.46, 9.151],
      [2.732, 8.711],
    ],
    0.96,
    24,
    0.044,
    -0.161,
    -0.094,
  );
  for (let j = 0; j < 2; j++) {
    f.hoop(p.shine, -1.774, 4.026 + j * 2.9, 0, 9 - j * 0.42, 0.38, PI / 2, -0.161, -0.094);
  }
  ruby(f, p, 1.4, 6, 9.172, 2.767);
  for (let j = 0; j < 5; j++) {
    const a = j * 0.821;
    f.sweep(j === 0 ? p.trim : j % 2 ? 0x983521 : 0x5f1e19, [
      [1, 6, 9, 0.516],
      [-6, 10 + j, 10, 0.744],
      [-14, 13 + j * 0.95, 10.46, 1.48],
      [-22.1, 10.5 + j * 1.01, 10.69 + a, 1.028],
      [-31.12 + a, 8.9 + j, 11.1 + a * 0.61, 0.13],
    ]);
  }
}
