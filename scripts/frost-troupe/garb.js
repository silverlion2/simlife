"use strict";
const { sides } = require("./pose");
const { PI, sin, cos } = Math;
// Old wool, sash light, burnished plate, recesses, binding, hair and scarf.
const colours = [
  [0x781428, 0xbd221c, 0x56616e, 0x1d2026, 0xc89454, 0x341c17, 0xb01d1d],
  [0x213e2e, 0x73934a, 0x60432a, 0x281e1a, 0xb59048, 0x652a15, 0x6b8536],
  [0x182f70, 0x3b7ac1, 0x9aadc4, 0x36354a, 0xc9d9e7, 0xdad5c8, 0x449ac2],
  [0x422431, 0xa8222d, 0xa1927b, 0x353344, 0xe3b358, 0xc9ac70, 0x20606b],
  [0x372519, 0xa7622b, 0x6d4d31, 0x352520, 0xbc853d, 0x933e17, 0x722219],
  [0x422449, 0x924863, 0x75472c, 0x39202b, 0xc08f52, 0x342318, 0x623270],
  [0x352043, 0x812f5c, 0x65596a, 0x28212c, 0xb79066, 0x1b1314, 0x75263c],
  [0x432523, 0x99402a, 0x483c35, 0x221e23, 0x996331, 0x1e1818, 0xbf4527],
  [0x31341a, 0x969045, 0x706147, 0x302823, 0x9c873d, 0x585234, 0x718642],
  [0x162239, 0x3b6277, 0x5b6d7a, 0x16212d, 0x93b5bc, 0x192433, 0x2c506e],
  [0x301f45, 0x724473, 0x766888, 0x282539, 0xc2916c, 0x1a1820, 0x675085],
  [0x3f1d18, 0xb95421, 0x544139, 0x1d191b, 0xb96c34, 0x201915, 0xb34519],
];
function dye(A, id) {
  const [cloth, fold, steel, dark, trim, hair, scarf] = colours[id];
  const woman = id >= 1 && id <= 3;
  const enemy = id >= 6,
    hide = [1, 4, 5].includes(id),
    robe = [2, 5, 9, 10].includes(id);
  const plated = !hide && id !== 2 && id !== 8 && id !== 9;
  const thick = id === 4 ? 1.065 : id === 7 ? 1.185 : id === 8 ? 1.27 : id === 11 ? 1.139 : 1;
  const width = thick * (woman ? (id === 3 ? 0.966 : 0.903) : id === 5 ? 0.941 : 1);
  const skin = [0xc48b65, 0xe6b086, 0xe4b499, 0xd09a76, 0xc18358, 0xcf9369][id] ?? 0x45383b;
  return {
    id,
    cloth,
    fold,
    scarf,
    steel,
    dark,
    trim,
    hair,
    skin,
    enemy,
    hide,
    robe,
    plated,
    thick,
    width,
    woman,
    shell: plated ? A.alloy(steel) : A.hide(steel),
    shine: A.alloy(trim),
    iron: A.alloy(0x60626b),
    dusk: 0x291e21,
    wax: 0x583725,
    cord: 0x90643a,
    piping: 0xc89355,
    gem: A.lit(
      [
        0xff8a2d, 0xacea72, 0x85e1ff, 0xffcc65, 0xf79625, 0xe36eaa, 0xff5020, 0xff7812, 0x9acf47, 0x66cce5,
        0xb56bff, 0xff9631,
      ][id],
    ),
  };
}
const tau = PI * 2;
// Fan the surface out at creases. These rings taper to the next plate
// rather than stacking rigid cylinders around the body.
function band(f, c, y, r, h, k = 1, dl = 0.42) {
  f.turn(
    c,
    0,
    0,
    0,
    [
      [y - h * 0.5, r - dl],
      [y - h * 0.29, r],
      [y + h * 0.29, r],
      [y + h * 0.5, r - dl],
    ],
    k,
    19,
  );
}
function studs(f, c, y, r, k = 1, n = 12, jump = 0, diam = 1) {
  for (let j = 0; j < n; j++) {
    const a = (tau * (j + jump)) / n;
    f.orb(c, r * cos(a), y, k * r * sin(a), diam, diam, diam);
  }
}
function ruby(f, p, x, y, z, r) {
  f.orb(p.dusk, x, y, z, 2 * r, 2 * r, 0.83 * r);
  f.hoop(p.shine, x, y, z + 0.37 * r, r * 0.73, r * 0.206);
  f.rock(p.gem, x, y, z + 0.397 * r, r * 1.04, r * 1.43, r * 0.72);
}
function torso(f, p) {
  const { id, plated, dark, shell, shine, cloth, scarf, width } = p;
  const leather = p.hide,
    trim = leather ? p.cord : shine;
  // Pelvis sits inside the crossed belt. The tabard goes over this layer.
  f.turn(
    dark,
    0,
    0,
    0,
    [
      [-7.4, 3],
      [-4, 9.14],
      [3, 9.63],
      [9, 8.03],
      [17, 7.774],
      [26, 11.06],
      [32, 10.52],
      [37, 9.23],
      [39.6, 5.5],
    ],
    1.296,
    19,
  );
  f.turn(
    plated ? shell : id === 2 ? cloth : p.steel,
    0,
    0,
    0,
    [
      [9.8, 8.4],
      [12.7, 8.5],
      [15.8, 8.33],
      [22.5, 10.4],
      [27, 11.561],
      [30.2, 11.98],
      [33, 11.59],
      [37.7, 8.69],
      [39.83, 4.87],
    ],
    1.322,
    22,
  );
  for (let j = 0; j < 3; j++) {
    const r = 8.88 + j * 0.76;
    band(f, j === 0 ? dark : plated ? shell : cloth, 13.8 + j * 3.45, r, 3.44, 1.38, 0.77);
    band(f, j === 0 ? scarf : trim, 13 + j * 3.45, r + 0.07, 0.72, 1.376, 0.35);
  }
  for (const side of sides) {
    // Roll the edge of each armhole.
    const z = side * width;
    f.sweep(dark, [
      [-6, 36, z * 10, 2.5],
      [0, 35, z * 13, 4.2],
      [7, 31, z * 11, 3.32],
      [6, 23.4, z * 10.4, 2.52],
      [2, 21.5, z * 12.6, 0.7],
    ]);
    f.sweep(trim, [
      [-6, 37, z * 10, 0.42],
      [0, 36, z * 12.7, 0.54],
      [8, 32.2, z * 11, 0.69],
      [7, 24, z * 9.7, 0.625],
      [1, 21.5, z * 12.8, 0.27],
    ]);
  }
  // Narrow ridge, two engraved lyres and a separate diagonal baldric.
  if (plated) {
    const ridge = [
      [10, 20, 0, 0.25],
      [12, 25, 0, 1.1],
      [12.6, 29, 0, 1.23],
      [10.9, 34, 0, 1.01],
      [8.76, 36.56, 0, 0.46],
    ];
    f.sweep(shine, ridge);
    for (const s of sides)
      for (let j = 0; j < 2; j++) {
        f.sweep(j ? shine : dark, [
          [12, 29 + j, 0, 0.36],
          [11.37, 28 + j, s * 5.19, 0.56],
          [9.65, 30 + j, s * 9.53, 0.55],
          [8, 34 + j, s * 9, 0.67],
          [8, 36.2 + j, s * 7.3, 0.26],
        ]);
      }
  }
  for (const side of sides) {
    let path = [];
    for (let j = 0; j <= 13; j++) {
      const t = j / 13,
        a = t * 1.48 - 0.45,
        r = 8.81 + sin(t * PI) * 3.8;
      path.push([side * r * cos(a), 12.44 + 25 * t, -r * 1.367 * sin(a), 1.4]);
    }
    f.sweep(p.wax, path, 6);
    f.sweep(
      p.cord,
      path.map(([x, y, z]) => [x * 1.09, y + 0.56, z * 1.045, 0.31]),
      5,
    );
  }
  // Wide sash under a buckled hide belt, loose studded end on the hip.
  band(f, cloth, 6.77, 10.6, 8.4, 1.326, 1.37);
  band(f, scarf, 9.64, 10.05, 2.6, 1.328, 0.6);
  band(f, 0x211618, 6.36, 11, 4.72, 1.342);
  band(f, p.wax, 6.62, 11.26, 3.65, 1.343);
  studs(f, shine, 6.64, 11.3, 1.35, 16, 0.44, 1.19);
  f.box(trim, 11, 6.36, 0, 2.19, 5.4, 7.81);
  f.box(dark, 12, 6.36, 0, 0.74, 3.27, 5.4);
  f.box(trim, 12.7, 6.36, -1, 0.91, 0.83, 4.42);
  f.box(p.wax, -6, 2.52, 13, 7, 8, 4, 0, -0.3, -0.11);
  f.box(p.cord, -5.86, 4.2, 13.9, 7.4, 3.88, 3.67, 0, -0.3, -0.11);
  f.rod(shine, -6, 3.36, 15.62, 1.5, 0.51, 1.5, PI / 2);
  // The scarf deliberately leaves the jaw and neck readable.
  f.turn(
    p.skin,
    1,
    0,
    0,
    [
      [35, 5],
      [42.2, 4.13],
      [46, 4.71],
    ],
    1.04,
    14,
  );
  for (let j = 0; j < 3; j++) {
    const r = 9.8 - j * 0.95,
      y = 37.68 + j * 1.8;
    f.turn(
      j === 1 ? scarf : cloth,
      -0.86,
      y,
      0,
      [
        [-2.3, r - 1.5],
        [-1, r],
        [0.92, r + 1],
        [2.44, r - 1.2],
      ],
      1.18,
      19,
      0.135 - j * 0.05,
      0.4,
      0.12 * (j + 1),
    );
  }
  ruby(f, p, -3.1, 37.16, 12.7, 2.74);
}

function shoulderRadius(p) {
  const mass = [1.12, 0.91, 0.86, 1.19, 1.16, 0.94][p.id];
  return (p.plated ? 7.19 : 5.89) * p.width * mass;
}
const clasp = (p) => [0, 21.5, 1 + shoulderRadius(p) * 1.437];
// Rolled edges, enamel and inset stones follow the actual limb.
function harness(f, p, a, leg, upper) {
  const { id, dark, shine, shell, plated } = p;
  const lining = [0x85151b, 0x405831, 0x2a4678, 0x1b555c, 0x743827, 0x632846][id];
  const piping = [0xe1ae61, 0xafbd74, 0x94d1ec, 0xf0d185, 0xd78030, 0xe99b8d][id];
  if (leg && upper) {
    // Round the outer hinge independently from the kneecap.
    f.orb(plated ? shell : p.wax, a * 0.23, 0, a * 0.58, a * 2.14, a * 1.83, a * 1.18);
    f.orb(dark, 0, 0, a, 1.42 * a, 1.65 * a, 0.49 * a);
    f.orb(plated ? shell : lining, 0, 0, a * 1.123, 1.31 * a, 1.51 * a, 0.43 * a);
    for (const s of sides)
      f.sweep(shine, [
        [-0.488 * a, s * 0.38 * a, a * 1.196, 0.372],
        [0, s * 0.717 * a, a * 1.21, 0.554],
        [0.55 * a, s * 0.492 * a, a * 1.14, 0.518],
        [1.064 * a, s * 0.227 * a, a * 0.87, 0.133],
      ]);
    f.rod(shine, 0, 0, a * 1.35, 2.36, 0.694, 2.36, PI / 2);
    return;
  }
  if (!leg && upper) {
    const r = shoulderRadius(p);
    f.orb(plated ? shell : p.wax, 0, 21.8, 1.24, r * 2.31, r * 2.04, r * 2.39);
    for (const s of sides) {
      f.sweep(shine, [
        [s * r * 1.108, 21.5, 1.14, 0.31],
        [s * r * 0.79, 21.5 + r * 0.721, 2, 0.713],
        [s * r * 0.331, 21.5 + r, 1.941, 0.46],
        [0, 21.5 + r * 1.062, 1.63, 0.26],
      ]);
    }
    f.orb(lining, 0, 21.38, 1 + r * 0.94, r * 1.848, r * 1.67, r * 0.919);
    for (const s of sides) {
      f.sweep(shine, [
        [0, 21.4 + r * 0.841, 1 + r, 0.423],
        [s * r * 0.603, 21.4 + r * 0.607, 1 + r * 1.141, 0.587],
        [s * r * 0.898, 21.4, 1 + r * 1.094, 0.53],
        [s * r * 0.733, 21.4 - r * 0.462, 1 + r * 1.038, 0.633],
        [s * r * 0.271, 21.4 - r * 0.768, 1 + r * 1.076, 0.397],
        [0, 21.4 - r * 0.97, 1 + r, 0.29],
      ]);
      f.sweep(piping, [
        [s * r * 0.129, 20.6, 1 + r * 1.404, 0.666],
        [s * r * 0.631, 22.2, 1 + r * 1.282, 0.533],
        [s * r * 0.694, 21.4 + r * 0.377, 1 + r * 1.156, 0.176],
      ]);
    }
    ruby(f, p, ...clasp(p), r * 0.42);
    return;
  }
  if (!upper) {
    // The taper stops short of the cuff on either side.
    const h = leg ? 16.8 : 12.2, span = leg ? 9.4 : 5.4;
    const pts = [[-0.77, 0.77], [0, 1.14], [0.77, 0.71], [0.54, -0.41], [0, -1.07], [-0.54, -0.41]];
    const edge = pts.map(([x, y]) => [a * x, h + span * y, a * (1.072 - 0.334 * Math.abs(x))]);
    for (let i = 0; i < edge.length; i++) {
      const b = edge[(i + 1) % edge.length];
      f.face(lining, [edge[i], b, [0, h, a * 1.275]]);
      f.sweep(shine, [[...edge[i], 0.37], [...b, 0.437]], 5);
    }
    f.sweep(piping, [
      [0, h + span, a * 1.126, 0.19],
      [0, h, a * 1.312, 0.56],
      [0, h - span, a * 1.078, 0.14],
    ]);
  }
}

// All limb profiles start at the lower joint. Their local Y axis follows
// the long bone. Keep a small cuff at each hinge when it folds.
function limb(f, p, leg, upper, side) {
  const { shell, dark, plated, scarf, shine, id } = p;
  const high = leg ? (upper ? 34 : 32) : upper ? 23 : 22.9;
  const weight = leg ? (upper ? 6.24 : 5.36) : upper ? 4.53 : 3.99;
  // A gunner braces in a broad buff coat. The shield bearer uses
  // reinforced sleeves while the archer's cuffs stay narrow.
  const broad = p.enemy ? 1 : [1.06, 0.899, 0.912, 1.023, 1.127, 0.967][id];
  const a = weight * p.thick * broad;
  const leather = (leg && !upper) || (!plated && !p.robe && upper);
  if (!p.enemy && (side > 0 || (leg && !upper))) harness(f, p, a, leg, upper);
  const main = plated ? shell : id === 2 ? p.cloth : leather ? p.wax : upper ? p.cloth : p.steel;
  const r = high;
  f.turn(
    leg || plated ? dark : p.scarf,
    0,
    0,
    0,
    [
      [1 - r * 0.139, 0.16],
      [-1, a * 0.625],
      [0, a * 0.668],
      [r * 0.216, a * 0.698],
      [r * 0.53, a * 0.815],
      [r * 0.83, a * (upper ? 0.836 : 0.726)],
      [r, a * 0.81],
      [r + 1.84, a * 0.486],
    ],
    0.944,
    16,
  );
  const start = leg || !upper ? 1.71 : 4.16,
    loose = upper ? 1.08 : 0.905;
  const cuff = upper ? 0.758 : 0.84;
  f.turn(
    main,
    0,
    0,
    0,
    [
      [start - 0.86, a * 0.51],
      [start + 0.2, a * (leg ? 0.782 : 0.881)],
      [0.33 * r, a * 0.941],
      [0.595 * r, a * 1.062],
      [cuff * r - 0.62, a * loose],
      [cuff * r, a * (loose - 0.025)],
      [cuff * r + 0.42, a * (loose - 0.167)],
    ],
    0.987,
    17,
  );
  if (leg && upper) {
    for (let j = 0; j < 2; j++) {
      const h = 8.1 + j * 2.97,
        size = a * (0.982 + j * 0.032);
      band(f, plated ? shell : p.wax, h, size, 3.392, 1, 0.47);
      band(f, shine, h - 0.94, size + 0.08, 0.667, 0.995, 0.18);
      f.rod(shine, 0.28, h, side * size, 1.264, 0.51, 1.264, PI / 2);
    }
  }
  if (leg && !upper) {
    // Front ridge on the raised greave, hide fold at the heel.
    f.sweep(plated ? shell : p.cord, [
      [a * 0.706, 2, 0, 0.32],
      [a * 0.986, 12, 0, 0.71],
      [a * 1.057, 20, 0, 0.827],
      [a * 0.927, 27, 0, 0.13],
    ]);
    band(f, dark, 5.3, a * 0.908, 3, 1.035);
    band(f, p.cord, 5, a * 0.957, 0.875);
    f.turn(
      dark,
      0,
      0,
      0,
      [
        [14.8, a * 1.027],
        [15.2, a * 1.051],
        [16.4, a * 1.069],
        [16.6, a * 1.046],
      ],
      1,
      17,
      -0.19 * side,
    );
    f.rod(shine, 0, 15.38, side * 1.041 * a, 1.5, 0.39, 1.5, PI / 2);
    if (plated) {
      for (let k = 0; k < 2; k++) {
        const h = 20.2 + k * 2.94;
        band(f, shell, h, a * (1.13 - k * 0.034), 3.44, 0.97, 0.61);
        band(f, k ? shine : dark, h - 0.93, a * (1.118 - k * 0.019), 0.827, 1, 0.154);
      }
      f.sweep(shine, [
        [2.21, 23, side * 5.56, 0.834],
        [3.61, 18, side * 4.43, 0.594],
        [4.08, 8, side * 1.83, 0.484],
        [4.11, 6, 0.21, 0.24],
      ]);
    }
  }
  for (let i = 0; i < 2; i++) {
    const k = i ? cuff * r - 1.26 : start + 0.723;
    const size = (i ? loose + 0.062 : leg ? 0.901 : 0.968) * a;
    band(f, plated ? dark : p.wax, k, size, i ? 3.4 : 1.92, 1, 0.34);
    band(f, shine, k + (i ? 0.89 : 0.46), size + 0.042, 0.75, 1, 0.156);
    if (i) studs(f, plated ? shine : p.cord, k - 0.67, size, 1, 8, 0, 0.768);
  }
  if (!leg && !upper) {
    for (let i = 0; i < 3; i++) {
      band(f, plated ? shell : p.wax, 7.4 + i * 3.18, a * (1 + i * 0.061), 2.83, 1, 0.46);
      band(f, plated ? shine : dark, 8.2 + i * 3.18, a * (1.017 + i * 0.061), 0.49);
    }
  }
  if (upper) {
    f.orb(plated ? shell : p.wax, 0, -0.161, side * a * 0.24, a * 1.729, a * 1.87, a * 1.59);
    if (leg) {
      f.orb(plated ? shell : p.wax, a * 0.51, 0.592, 0, a * 1.47, a * 2.055, a * 1.876, 0, 0, 0.08);
      f.sweep(shine, [
        [a * 0.406, 4.7, side * a * 0.855, 0.362],
        [a * 0.996, 4.83, side * 2.5, 0.488],
        [a * 1.24, 5, 0, 0.351],
      ]);
      f.sweep(plated ? shine : dark, [
        [a * 0.897, a * 0.974, 0, 0.35],
        [a * 1.069, 0.225, 0, 0.58],
        [a, -a * 0.904, 0, 0.18],
      ]);
      f.rod(shine, 0, 0, a * side, 2.343, 0.664, 2.343, PI / 2);
    } else {
      f.rock(plated ? shine : scarf, -0.05, 0, side * a, 4.7, 5, 2.364);
    }
  }
  if (!leg && upper) {
    // Successive rounded lames. An engraved cap rests above them.
    const radius = (plated ? 7.19 : 5.89) * p.width;
    for (let i = 0; i < 3; i++) {
      const y = 14.7 + 3.01 * i,
        size = radius * (0.864 + 0.089 * i);
      f.turn(
        plated ? shell : p.robe ? p.fold : p.wax,
        0,
        y,
        side,
        [
          [-0.1, size - 0.2],
          [0.332, size],
          [1.18, size - 0.2],
          [4.73, size * 0.8],
          [5.45, size * 0.65],
        ],
        1.028,
        16,
      );
      f.turn(
        i === 1 && plated ? p.iron : shine,
        0,
        y,
        side,
        [
          [0, size - 0.1],
          [0.3, size + 0.13],
          [0.91, size - 0.23],
        ],
        1.032,
        16,
      );
    }
    f.orb(id === 2 ? p.cloth : main, 0, 22, side, radius * 2, radius * 1.79, radius * 2.19);
    for (const j of sides)
      f.sweep(shine, [
        [radius * j, 20.6, side, 0.291],
        [0.861 * radius * j, 25.9, side * 0.797, 0.47],
        [0.35 * radius * j, 27, side * 0.62, 0.297],
      ]);
    f.orb(shine, 0, 21.75, side * (radius + 1), 3.85, 4.4, 1.9);
  }
}
function boot(f, p) {
  const { plated, shell, dark, wax, shine } = p;
  f.turn(
    dark,
    0,
    -6.54,
    0,
    [
      [0, 3.96],
      [1, 5.451],
      [3.51, 5.355],
      [6.2, 4.416],
      [10, 3.69],
    ],
    0.794,
    14,
  );
  f.box(dark, -1.71, -5.77, 0, 7.5, 1.93, 7.5);
  f.box(0x17141b, 4.75, -5.64, 0, 17.11, 1.48, 7.8, 0, 0, -0.026);
  f.box(0x6b4033, 4.78, -4.74, 0, 17.28, 0.863, 7.632);
  f.orb(plated ? shell : wax, 5.47, -3.041, 0, 17.08, 5.22, 8.588, 0, 0, -0.143);
  for (let i = 0; i < 3; i++) {
    const x = 3.127 + i * 3.06;
    f.orb(
      plated ? shell : wax,
      x,
      -2.486 - i * 0.326,
      0,
      6.3,
      7.137 - i * 1.137,
      9.376 - i * 0.32,
      0,
      0,
      -0.362,
    );
    f.sweep(plated ? shine : dark, [
      [x, -4.415, -4, 0.367],
      [x, 0.206 - i * 0.461, -3.71, 0.407],
      [x, 1.335 - i * 0.876, 0, 0.511],
      [x, 0.206 - i * 0.461, 3.71, 0.48],
      [x, -4.415, 4, 0.338],
    ]);
  }
}
function fist(f, p, side) {
  if ((p.id === 2 && side < 0) || (p.id === 5 && side > 0)) {
    f.orb(p.wax, 0, 0, 0, 5.93, 7.39, 5.14);
    for (let j = -2; j <= 2; j++)
      f.sweep(p.skin, [
        [2, 1.3 * j, 0.81, 0.83],
        [4.5, 1.66 * j, 1.34, 0.79],
        [7.6 - Math.abs(j), j * 2.66, 1.71, 0.399],
      ]);
    f.rock(p.gem, 1.336, 0.32, 2.732, 2.977, 2.47, 1.1);
    return;
  }
  f.orb(p.wax, -0.56, 0, 0, 7.96, 8.326, 7.198);
  for (let j = 0; j < 4; j++) {
    f.orb(
      p.plated ? p.shell : 0x683d23,
      1 + j * 0.061,
      -2.64 + 1.71 * j,
      side * 2.128,
      5.704,
      2.111,
      3.682,
      0,
      0,
      -0.14,
    );
    f.orb(p.plated ? p.iron : p.dark, 3.081, -2.64 + 1.71 * j, side * 0.378, 2.45, 1.874, 3.653);
  }
  f.orb(p.plated ? p.shell : p.wax, 0.78, 2.917, -side * 1.66, 6.065, 3.04, 3.365, 0.222, 0.61 * side, 0);
}
module.exports = { dye, ruby, clasp, band, studs, torso, limb, boot, fist };
