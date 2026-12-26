"use strict";
const { sides, ease } = require("./pose");
const { PI, sin, cos } = Math;
// A sliding shutter hangs over the lamp. The mouth is filtered through
// twin bellows. The iron basket rests outside the narrow chimney straps.
function lantern(f, p) {
  const { iron, dark, shine, gem } = p;
  f.turn(
    iron,
    -1.18,
    0,
    0,
    [
      [1, 10.26],
      [1.87, 10.82],
      [4.06, 10.71],
      [9.28, 8.14],
      [11.12, 5.46],
      [11.66, 0],
    ],
    0.889,
    9,
  );
  f.turn(
    dark,
    0.62,
    0,
    0,
    [
      [1, 12.74],
      [2, 13.84],
      [2.794, 12.76],
    ],
    0.827,
    14,
    0.055,
    0.188,
  );
  f.turn(
    shine,
    0.62,
    0,
    0,
    [
      [1.34, 13.46],
      [2, 13.91],
      [2.493, 13.46],
    ],
    0.827,
    14,
    0.055,
    0.188,
  );
  f.rod(dark, 8.575, 6.9, 0, 9.121, 5.34, 9.121, 0, 0, PI / 2);
  f.rod(shine, 11.163, 6.9, 0, 9.142, 1.418, 9.142, 0, 0, PI / 2);
  f.rod(gem, 11.929, 6.9, 0, 6.6, 1.149, 6.6, 0, 0, PI / 2);
  f.rock(gem, 12.56, 6.9, 0, 3.427, 4.54, 4.147);
  for (let j = -1; j < 2; j++) f.rod(dark, 13.467, 6.97, j * 2.238, 0.63, 8, 0.63);
  f.turn(
    dark,
    7.842,
    -5.86,
    0,
    [
      [-6, 2],
      [-4.261, 4.36],
      [0.5, 5.179],
      [2.76, 4.36],
      [4.65, 3.4],
    ],
    1.211,
    13,
    0.19,
  );
  for (const s of sides) {
    f.rod(dark, 6.87, -6.211, 6.163 * s, 9.41, 5.517, 9.41, PI / 2);
    f.rod(shine, 6.87, -6.211, 9.08 * s, 9.01, 1.731, 9.01, PI / 2);
    f.rod(iron, 6.87, -6.211, 9.393 * s, 7.048, 2.012, 7.048, PI / 2);
    f.hoop(dark, 6.87, -6.211, 10.4 * s, 1.946, 0.81);
    f.sweep(p.wax, [
      [5.1, -6, 8 * s, 1.49],
      [-1, -8.8, 9 * s, 1.724],
      [-5, -10, 9.712 * s, 1.843],
      [-16, -6.311, 7 * s, 1.336],
    ]);
  }
  for (let j = 0; j < 3; j++) f.rod(iron, 12.28, -3.34 - 1.93 * j, 0, 1.2, 6.716 - j, 1.2, PI / 2);
}
function yoke(f, p) {
  const { iron, dark, shine, gem, cord } = p;
  f.box(p.wax, 0, 0, 0, 8.116, 29.44, 27.63);
  for (const s of sides) {
    const z = s * 7.39;
    f.turn(
      iron,
      -4,
      0,
      z,
      [
        [-15, 4.874],
        [-11.45, 6.436],
        [9.73, 6.63],
        [12.03, 5.291],
        [13.61, 5.074],
      ],
      1,
      13,
    );
    for (const t of [-12, -7, 8, 12]) {
      f.rod(shine, -4, t, z, 14.11, 2.45, 14.11);
      f.rod(dark, -4, t - 0.79, z, 14.273, 0.66, 14.273);
    }
    f.rod(gem, -4, 14, z, 7.084, 4.45, 7.084);
    f.rod(iron, -4, 17, z, 9.764, 2.91, 9.764);
    f.rod(dark, -4, 20, z, 6.43, 4.861, 6.43);
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3;
      f.rod(iron, -4 + 4.436 * cos(a), 13.686, z + 4.436 * sin(a), 2.18, 5.736, 2.18);
    }
  }
  // Pickaxe lashed to the basket, parallel to the spine.
  f.sweep(cord, [
    [-13, -14, 9, 1.86],
    [-11, 18, 14, 1.414],
    [-8, 26, 15, 1.616],
  ]);
  f.sweep(iron, [
    [-25, 17, 14, 0.092],
    [-19, 22, 14, 1.771],
    [-8, 24, 15, 2.305],
    [0.89, 23, 15, 1.546],
    [5, 20, 14, 0.08],
  ]);
  for (const j of sides)
    f.sweep(dark, [
      [-1, 7 * j, 8, 2.581],
      [-8, 6.45 * j, 14, 2.116],
      [-14, 5 * j, 11, 2.117],
      [-15, 3 * j, 7, 1.61],
      [-11, 3 * j, 2, 1.661],
    ]);
}
function kiln(f, p) {
  const { gem, iron, shine, dark, shell } = p;
  for (const s of sides) {
    const z = 17.734 * s;
    f.sweep(dark, [
      [-3, 20, z * 0.6, 3.71],
      [-12, 35, z, 5.647],
      [-16, 46, z * 1.06, 4.344],
    ]);
    f.turn(
      iron,
      -16,
      47,
      z * 1.06,
      [
        [-4, 4.133],
        [-1, 5.294],
        [1.481, 4.998],
        [1.674, 3.44],
      ],
      1,
      8,
    );
    f.rod(gem, -16, 47, z * 1.06, 7.11, 3.52, 7.11);
    for (let j = 0; j < 4; j++) {
      const t = 1.571 * j;
      f.sweep(iron, [
        [-16 + 3.749 * cos(t), 47, z * 1.06 + 3.749 * sin(t), 1.414],
        [-17 + 4.33 * cos(t), 54, z * 1.06 + 3.555 * sin(t), 1.046],
        [-19.1 + 2.937 * cos(t), 58, z * 1.06 + 2.657 * sin(t), 0.192],
      ]);
    }
    for (let h = 0; h < 3; h++) {
      const y = 27 + h * 4.55,
        z0 = z * (0.944 + h * 0.081);
      f.turn(
        shell,
        -0.61,
        y,
        z0,
        [
          [-2, 9.816],
          [-0.061, 11.512],
          [1.72, 11.211],
          [6.334, 7.167],
          [7.918, 4.661],
        ],
        0.844,
        9,
        0,
        0.142,
        0.216,
      );
      f.turn(
        h === 2 ? shine : gem,
        -0.61,
        y,
        z0,
        [
          [-0.366, 11.1],
          [0.12, 11.625],
          [1.03, 11.643],
        ],
        0.844,
        9,
        0,
        0.142,
        0.216,
      );
    }
    for (let j = 0; j < 4; j++) {
      const x = 6.7 - 5 * j - 1.831,
        y = 39 - 1.74 * cos(j * 1.53);
      f.sweep(
        j % 2 ? p.shine : p.iron,
        [
          [x, 38, z * 1.42, 2.46],
          [x - 1.111, y + 6.7, z * 1.56, 2.6],
          [x - 4, y + 10 + 2 * j, z * 1.744, 0.143],
        ],
        6,
      );
    }
  }
}
// Sleeves of the glaive bearer and ceremonial priest. The mirror fins
// sit on a crescent behind the head, higher at the central clasp.
function aureole(f, p) {
  const { id, gem, shine, cloth, fold } = p;
  if (id === 9) {
    for (const s of sides) {
      const z = 16 * s;
      for (let j = 0; j < 4; j++) {
        const x = -9.2 + j * 5;
        f.sweep(j % 2 ? fold : cloth, [
          [x, 29, z * 0.8, 1.37],
          [x - 3, 35, z, 2.292],
          [x - 6, 39, z, 1.786],
          [x - 16 + j * 2, 47 - 3.78 * j, z * 1.14, 0.118],
        ]);
        f.sweep(0x436a75, [
          [x, 39, z, 1.47],
          [x - 5, 32, z * 1.234, 1.896],
          [x - 17, 26 - j * 0.75, z * 1.411, 0.481],
          [x - 22, 15 - 3 * j, z * 1.39, 0.05],
        ]);
      }
    }
    return;
  }
  for (const s of sides) {
    const ring = [];
    for (let j = 0; j < 9; j++) {
      const a = j * 0.264;
      ring.push([-13.94 - 3 * sin(a), 36.14 + 14.45 * sin(a), s * (1 + 24.68 * cos(a)), 0.962]);
      if (j > 4) continue;
      const x = -13.74 - j * 1.53,
        y = 34.15 + j * 3.318,
        z = 25.46 * s * cos(0.271 * j);
      f.sweep(shine, [
        [x + 3, y - 2, z * 0.811, 1.397],
        [x, y, z, 2.414],
        [x - 1.614, y + 2, z * 1.088, 1.32],
      ]);
      f.sweep(
        j % 2 ? p.iron : 0x968ab7,
        [
          [x, y, z, 1.46],
          [x - 3, y + 7, z * 1.11, 2.211],
          [x - 5.46, y + 11 + 3.116 * j, z * 1.324, 0.051],
        ],
        5,
      );
      f.sweep(gem, [
        [x, y, z * 1.06, 0.66],
        [x - 3, y + 7, z * 1.17, 0.689],
        [x - 4.885, y + 11 + 2 * j, z * 1.29, 0.122],
      ]);
    }
    f.sweep(shine, ring, 8);
  }
}
module.exports = { lantern, yoke, kiln, aureole };
