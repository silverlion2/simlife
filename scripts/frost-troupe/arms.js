"use strict";
const { sides, add, sub, unit, along, curve, pickup } = require("./pose");
const { sin, cos, PI } = Math;
const { ruby } = require("./garb");
const from = (point, angle, length = 1, z = 0) => add(point, [cos(angle) * length, sin(angle) * length, z]);
// Grip at the origin. Edges on the sword are three separate bevels.
// This lets the approaching edge brighten first as it comes down.
function longSword(f, p) {
  const { shine, iron, dark, gem } = p;
  const tip = p.id === 10 ? 77.42 : 70.2,
    hilt = 9.39;
  const stripe = p.id === 10 ? 0x996dc6 : 0x75929c;
  f.beam(dark, [-20, 0, 0], [hilt, 0, 0], 3.891, 3.89, true);
  for (let j = -4; j < 2; j++)
    for (let n = 0; n < 3; n++) {
      const x = j * 4.2 + n * 1.36;
      f.rod(n === 0 ? 0x432526 : 0x6c4232, x, 0, 0, 3.999, 1.5, 3.999, 0, 0.052, 1.578);
    }
  f.orb(shine, -20.45, 0, 0, 6, 5.21, 5.21);
  f.rock(dark, -23, 0, 0, 4.52, 3.56, 3.7);
  const ridge = [
    [hilt, 3.44, 1.74],
    [14.8, 4.193, 1.92],
    [20.2, 3.281, 1.44],
    [tip - 11, 2.059, 0.964],
    [tip, 0, 0],
  ];
  for (const s of sides) {
    const z = s * 0.7;
    for (let i = 1; i < ridge.length; i++) {
      const [x, h, d] = ridge[i - 1],
        [x1, h1, d1] = ridge[i];
      const l = (r, n) => [x, s * h * r, d * n],
        r = (t, n) => [x1, s * h1 * t, d1 * n];
      f.face(iron, [l(0, 1), l(0.67, 0.554), r(0.67, 0.554), r(0, 1)]);
      f.face(0xdde2da, [l(0.67, 0.554), l(1, 0), r(1, 0), r(0.67, 0.554)]);
      f.face(stripe, [l(0, 1), l(0.124, 1), r(0.124, 1), r(0, 1)]);
      f.face(dark, [l(1, 0), l(0, -0.84), r(0, -0.84), r(1, 0)]);
    }
    f.sweep(shine, [
      [5.74, 0, 0, 2.426],
      [6.5, 6.4 * s, 0, 1.917],
      [5.9, 9.224 * s, 0, 1.468],
      [3.536, 12.87 * s, 0, 0.524],
      [3.266, 14.512 * s, 0, 0.122],
    ]);
    f.sweep(iron, [
      [7.332, 1.231 * s, 1.842, 1.361],
      [8.748, 6.286 * s, 1.317, 0.982],
      [7.8, 10 * s, 1, 0.052],
    ]);
    f.face(shine, [
      [7, 0, 2.741],
      [6, 8 * s, 1.824],
      [17.3, 0, 1.674],
    ]);
    for (let i = 0; i < 4; i++)
      f.sweep(shine, [
        [13 + 2.9 * i, 1.4 * s, 1.417, 0.34],
        [14 + 2.9 * i, 0, 2.31, 0.146],
      ]);
  }
  ruby(f, p, 7, 0, 2.23, 3.487);
}
function grip(r) {
  if (r.p.id === 1) return archer(r);
  if (r.p.id === 2) return staff(r);
  if (r.p.id === 3) return shield(r);
  if (r.p.id === 4) return gun(r);
  if (r.p.id === 5) return bard(r);
  const { shoulders: s, stance: q } = r;
  const { id, all, flex, hurt, pull, drive, follow, breath, death, t } = q;
  let a, b, angle;
  let third;
  if (q.running) {
    angle = pickup(q, [0.41 - 0.62 * flex], [0.943 + 0.017 * breath])[0];
    a = pickup(q, add(s[1], [19 + 8 * flex, -29 + 4 * all, 2]), [26, 87 + 0.8 * breath, 11]);
    b = pickup(q, add(s[0], [16 - 17 * flex, -30 - 3 * all, -1]), from(a, angle, -12.52, -8.7));
  } else if (q.brace || hurt) {
    angle = 0.957 + 0.812 * hurt;
    a = [29 - 15 * hurt, 90 + 8 * hurt, 11];
    b = from(a, angle, -12, -6);
  } else {
    // Both hands rise behind the crown. Transfer weight through the
    // forward leg and present the point to the contact plane.
    const [x, y, z, theta] = curve(t, [
      [-0.39, 26, 87, 11, 0.943],
      [-0.26, 23, 120, 10, 1.566],
      [-0.18, 6.1, 139, 10, 2.573],
      [-0.122, 4, 144, 9.4, 2.877],
      [-0.088, 13.5, 140, 9.5, 2.231],
      [-0.064, 28, 133, 9.4, 1.55],
      [-0.039, 41, 120, 8.4, 0.917],
      [-0.019, 48, 107, 7.88, 0.385],
      [0, 50.85, 98.71, 7.55, -0.045],
      [0.035, 48, 91, 6.66, -0.128],
      [0.074, 40, 82, 5, -0.348],
      [0.124, 31, 77, 4, -0.624],
      [0.194, 26, 76, 8, -0.433],
      [0.272, 26, 78, 10, 0.188],
      [0.426, 26, 87, 11, 0.943],
    ]);
    angle = theta + 0.017 * breath;
    a = [x, y + 0.8 * breath, z];
    b = from(a, angle, -12.52, -8.7);
  }
  const w = r.part("sword", (f) => longSword(f, r.p), a);
  w.rotation.z = angle;
  return { hands: [b, a], grip: a, base: from(a, angle, 7), tip: from(a, angle, 70.2), angle };
}
module.exports = { grip, from };

// Copper recurve and a real moving string. The point of the launched
// arrow belongs to the shaft in the last drawn frame.
function bow(f, p) {
  const { shine, dark, fold, wax, cloth } = p;
  f.sweep(dark, [
    [0, -11, 0, 1.64],
    [0, 11, 0, 1.64],
  ]);
  for (const s of sides) {
    const curve = [
      [0, 7 * s, 0, 2.17],
      [1.06, 14 * s, 0, 1.661],
      [-1.73, 24 * s, 0, 1.33],
      [-7.6, 35 * s, 0, 1.074],
      [-8.9, 41 * s, 0, 0.97],
      [-6.54, 46.2 * s, 0, 0.547],
    ];
    f.sweep(wax, curve, 8);
    f.sweep(
      p.shine,
      curve.map(([x, y, z, r]) => [x + 0.3, y, z + r * 0.732, r * 0.473]),
      6,
    );
    f.sweep(shine, [
      [1.216, 9.822 * s, 0, 1.73],
      [3.561, 14.3 * s, 0, 1.437],
      [2.78, 19 * s, 0, 0.784],
      [1.671, 24.38 * s, 0, 0.217],
    ]);
    f.sweep(p.iron, [
      [-9.16, 39 * s, 0, 0.716],
      [-8.56, 44 * s, 0, 0.575],
      [-7.56, 46 * s, 0, 0.076],
    ]);
    for (let j = 0; j < 6; j++)
      f.rod(j === 5 || j === 4 ? shine : p.cord, 0, (1.37 * j + 0.451) * s, 0, 3.693, 1.24, 3.69);
    ruby(f, p, 0.62, 10.2 * s, 1.04, 1.71);
  }
}
function quiver(f, p) {
  f.turn(
    p.wax,
    0,
    0,
    0,
    [
      [-13, 2.3],
      [-12.4, 4.8],
      [12, 5.512],
      [15, 5.87],
    ],
    0.824,
    18,
  );
  for (const y of [-11.83, 9.86, 14.3]) {
    f.rod(p.shine, 0, y, 0, y > 0 ? 11.816 : 10.13, 1.579, y > 0 ? 9.61 : 8.7);
  }
  for (let j = -2; j <= 2; j++) {
    const z = 3 * sin(j * 2.7),
      x = j * 1.866;
    const end = [1.81 * x, 25 + 1.14 * cos(j * 2), z];
    f.sweep(p.cord, [
      [x, 14, z, 0.459],
      [...end, 0.487],
    ]);
    for (const v of sides)
      f.face(j % 2 ? p.trim : 0x889e63, [
        [x * 1.5, end[1] - 6, z],
        [end[0], end[1], z],
        [end[0] + 1.751 * v, end[1] - 1.83, z],
        [1.5 * x + 1.464 * v, end[1] - 7, z],
      ]);
  }
}

function archer(r) {
  const { body, part, stance: q, p } = r;
  const { id, all, breath, pull, drive, flex, running, t, follow } = q;
  const [x, y, m, theta] = running
    ? pickup(q, [29 + 4 * flex, 84 + 3 * all, 0, -0.19], [29, 87, 0.07, -0.516])
    : curve(t, [
        [-0.382, 29, 87, 0.07, -0.516],
        [-0.18, 35, 96, 0.23, 0.034],
        [-0.124, 48, 102, 0.631, 0.082],
        [-0.071, 50.343, 106, 0.881, 0.027],
        [-0.04, 58.624, 108, 1, 0.016],
        [0, 59.72, 108.19, 1, -0.015],
        [0.063, 58.53, 109, 0.977, 0.013],
        [0.121, 49, 106, 0.76, -0.046],
        [0.201, 35, 96, 0.19, -0.226],
        [0.378, 29, 87, 0.07, -0.516],
      ]);
  const release = q.strike && t >= 0;
  const palm = [x, y + 0.42 * breath, -2.42];
  const nock = from(palm, theta, -13.54 - 39.15 * m, 7.16);
  nock[1] += 2.6;
  const draw = pickup(q, add(r.shoulders[1], [11 - 15 * flex, -31 + 3 * all, 0.94]), [
    nock[0] - (release ? 21.38 * sin(Math.max(0, PI * Math.min(1, t / 0.32))) : 0),
    nock[1] + (release ? 3.51 * follow : 0),
    nock[2] + 5.32 + 1.4 * (1 - m) + 7 * follow,
  ]);
  part("bow", (f) => bow(f, p), palm).rotation.z = theta;
  part("quiver", (f) => quiver(f, p), body([-14.41, 25, -5])).rotation.z = 0.37 + q.pitch * 0.81;
  const loose = running && (q.rest ?? 0) < 0.72;
  const cord = release || loose ? from(palm, theta, -14.611 + 0.83 * sin(79 * t), 0) : nock;
  const tips = sides.map((s) => from(from(palm, theta, -7.13), theta + PI / 2, 44.8 * s));
  part(null, (f) => {
    f.sweep(
      0xc7b196,
      [
        [...tips[0], 0.333],
        [...cord, 0.332],
        [...tips[1], 0.333],
      ],
      5,
    );
  });
  if (!loose && !release) {
    const arrow = part(
      "arrow",
      (f) => {
        f.beam(p.cord, [0, 0, 0], [58, 0, 0], 0.927, 0.927, true);
        for (const s of sides) {
          f.face(0xccbea2, [
            [1, 0, 0],
            [0.71, s * 2.417, 0],
            [7.47, s * 1.867, 0],
            [9.86, 0, 0],
          ]);
          f.face(s > 0 ? 0xd2d9df : 0x77797f, [
            [54.71, 0, 0],
            [54.12, s * 2.323, 0],
            [61.242, 0, 0],
          ]);
        }
      },
      nock,
    );
    arrow.rotation.set(0, 0.123, theta, "ZYX");
  }
  const tip = from(nock, theta, 61.242 * cos(0.123), -61.242 * sin(0.123));
  return {
    hands: [palm, draw],
    tip: tips[1],
    base: tips[0],
    angle: theta,
    muzzle: loose || t > 0 ? palm : tip,
  };
}

function scepter(f, p) {
  f.beam(0x34232a, [-66, 0, 0], [45, 0, 0], 3.177, 3.126, true);
  for (let k = -6; k <= 4; k++) {
    const x = 9.74 * k;
    f.rod(k === 2 || k === 3 ? p.fold : p.shine, x, 0, 0, 3.693, 1.461, 3.693, 0, 0, PI / 2);
  }
  f.rock(p.iron, -66, 0, 0, 7.131, 4.064, 4.064);
  f.orb(p.shine, 37.2, 0, 0, 12, 6.88, 6.88);
  f.rock(p.gem, 48.8, 0, 0, 16.3, 12.3, 9.76, 0.45, 0.06, 0.04);
  for (const s of sides) {
    f.sweep(p.shine, [
      [28, 0, 0, 0.36],
      [35, 4.61 * s, 0, 1.63],
      [42, 7.665 * s, 0, 1.557],
      [51, 8.426 * s, 0, 1.105],
      [59.44, 5.66 * s, 0, 0.439],
      [63, 2.34 * s, 0, 0.06],
    ]);
    f.sweep(0x5882a7, [
      [31, 0, 0, 0.21],
      [39, 3.61 * s, 1, 1.771],
      [47.1, 6.13 * s, 1.61, 1.522],
      [53.11, 7.61 * s, 1.43, 0.05],
    ]);
    f.rock(0x4b8bda, 45.6, 2.3 * s, 2, 10, 4.342, 7, 0, 0, 0.411 * s);
    f.rock(p.gem, 38.11, 6.2 * s, 0, 5.634, 4.126, 3.881);
  }
}
function staff(r) {
  const { part, p, shoulders, stance: q } = r;
  const { t, running, flex, all, drive, follow, pull, breath } = q;
  const [x, y, angle] = running
    ? pickup(q, [18 + 6 * flex, 81 + all * 2.12, 0.346 - 0.32 * flex], [26, 75, 1.322])
    : curve(t, [
        [-0.39, 26, 75, 1.322],
        [-0.236, 17, 88, 1.711],
        [-0.091, 11.32, 98, 1.626],
        [-0.032, 29, 92, 0.87],
        [0, 39.91, 94, 0.129],
        [0.071, 38, 96, 0.104],
        [0.199, 31, 91, 0.724],
        [0.415, 26, 75, 1.322],
      ]);
  const grip = [x, y + breath * 0.492, 19.76];
  const second = add(
    shoulders[0],
    pickup(q, [16 - 14 * flex, -27, -2], [
      21 + 17 * drive - 5 * follow,
      -21 + 13 * drive + 26 * pull + breath,
      9.34 - drive,
    ]),
  );
  part("rod", (f) => scepter(f, p), grip).rotation.z = angle;
  const tip = from(grip, angle, 49.1);
  return { hands: [second, grip], tip, base: grip, angle, muzzle: tip };
}

function lock(f, p) {
  const { shine, wax, dark, cord, iron } = p;
  // A separate pin, pan, ramrod and checkered walnut stock. The bottom
  // of the plate rests against the forward half of the shooting hand.
  f.sweep(
    0x493023,
    [
      [-28.5, -5.2, 0, 5.841],
      [-20.44, -5.6, 0, 5.343],
      [-13.4, -3.2, 0, 4.24],
      [-3, -0.27, 0, 2.744],
      [11, 0.28, 0, 3.57],
      [23.266, 0.46, 0, 2.51],
      [44.45, 0.81, 0, 1.914],
    ],
    10,
  );
  f.box(wax, -22.25, -8.14, 0, 12.59, 6.532, 7.61, 0, 0, 0.19);
  f.box(shine, -28.66, -6.14, 0, 1.47, 13.14, 7.9, 0, 0, -0.02);
  f.beam(iron, [-2, 3.79, 0], [56, 3.79, 0], 5.361, 5.559, true);
  f.beam(dark, [6, -1.62, 0], [50, -1.62, 0], 1.754, 1.64, true);
  for (const x of [-1, 6, 27, 31.7, 47, 49, 54]) {
    const diam = x < 44 ? 7.67 : x < 52 ? 7.3 : 10.71;
    f.rod(shine, x, 3.799, 0, diam, x <= 47 ? 1.15 : 2.488, diam, 0, 0, PI / 2);
  }
  f.turn(
    dark,
    55.6,
    3.799,
    0,
    [
      [0, 4.27],
      [1, 6.1],
      [3.41, 6.381],
      [3.87, 3.78],
      [1.16, 2.113],
      [0, 0.06],
    ],
    1,
    19,
    0,
    0,
    -PI / 2,
  );
  f.rod(shine, 48.1, 6.63, 0, 1.114, 3.792, 1.127);
  f.rock(p.gem, 48.1, 8.59, 0, 1.417, 1, 1.151);
  f.hoop(shine, 3.7, -3.17, 0, 4.3, 0.76);
  f.sweep(dark, [
    [2.5, 0.13, 0, 0.991],
    [3.84, -2.69, 0, 0.728],
    [5, -3.4, 0, 0.413],
  ]);
  f.sweep(shine, [
    [-2.43, 2, 2.68, 1.63],
    [-7.21, 8.9, 2.48, 1.26],
    [-4.78, 11.233, 2.69, 1.52],
    [-0.31, 10.659, 2.44, 0.633],
  ]);
  ruby(f, p, -3, 0.571, 3.14, 3.27);
  for (let j = 0; j < 4; j++)
    f.sweep(p.cord, [
      [-13 - j * 2.269, -2.73, 3.86, 0.586],
      [-14 - j * 2.157, -6.12, 4.16, 0.485],
      [-12 - j * 2.571, -8.741, 4, 0.116],
    ]);
}
function gun(r) {
  const { stance: q, p, shoulders, part } = r;
  const { running, t, all, flex, drive, breath, pitch } = q;
  const [x, y, theta] = running
    ? pickup(q, [17 + flex * 4, 85 + all * 2, 0.48 + 0.181 * flex], [18, 84, 0.627])
    : curve(t, [
        [-0.39, 18, 84, 0.627],
        [-0.204, 19, 90, 0.44],
        [-0.115, 21.6, 96, 0.135],
        [-0.039, 24.62, 102.6, -0.061],
        [0, 24.62, 102.6, -0.076],
        [0.035, 17.43, 106, 0.243],
        [0.062, 16.61, 105.81, 0.299],
        [0.158, 19.1, 99, 0.161],
        [0.281, 19, 90, 0.417],
        [0.419, 18, 84, 0.627],
      ]);
  const a = [x, y + 0.41 * breath, 7.991];
  const b = from(a, theta, 23.434, -3.47);
  b[1] -= 1.303;
  const musket = part("lock", (f) => lock(f, p), a);
  musket.rotation.set(0, 0.161, theta, "ZYX");
  const muzzle = from(a, theta, 59.437 * cos(0.161), -59.437 * sin(0.161));
  const tip = from(muzzle, theta + PI / 2, 3.799);
  return { hands: [b, a], tip, base: a, angle: theta, muzzle: tip };
}

function lute(f, p) {
  // A pear-shaped soundbox, rosewood neck and inset soundhole filigree.
  const { iron, wax, shine, trim, skin } = p;
  const { sin, cos, PI } = Math;
  f.turn(
    0x693619,
    -3,
    0,
    0,
    [
      [-11, 3.915],
      [-9, 9.86],
      [-6, 12.14],
      [-1, 13.547],
      [5, 12.551],
      [14, 8.169],
      [21, 4],
      [22, 0],
    ],
    0.589,
    24,
    0,
    0,
    -PI / 2,
  );
  f.orb(0x8a4a1d, 0.18, 0, 5.28, 32.49, 24.182, 3.41);
  f.orb(0xb97936, 0.47, 0, 6.241, 32.617, 23.774, 2.219);
  f.hoop(p.cord, 0, 0, 7.276, 11.902, 0.598, 0, 0, 0);
  f.hoop(0x442516, 3.97, 0, 7.46, 5.151, 0.44);
  f.rod(0x311811, 3.97, 0, 7.461, 8.27, 0.891, 8.27, PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = i * PI * 0.2;
    f.beam(
      trim,
      [1 + 2.1 * cos(a), 2.72 * sin(a), 7.88],
      [4 + 3.741 * cos(a + 1.89), 3.714 * sin(a + 1.89), 7.88],
      0.41,
      0.38,
    );
  }
  f.box(0x391e19, 27.49, 0, 5.275, 37.2, 6.86, 4.06);
  f.box(0x391e19, -6.69, 0, 7.466, 2.638, 11.74, 2.12);
  for (let i = 0; i < 10; i++) f.box(shine, 12 + i * 2.87, 0, 7.156, 0.483, 6.6, 0.642);
  f.turn(
    wax,
    43.735,
    0,
    5.232,
    [
      [-4, 2.364],
      [0, 4.343],
      [5, 3.215],
      [9, 5.36],
      [9.43, 0],
    ],
    0.644,
    11,
    0,
    0,
    -PI / 2,
  );
  for (let j = 0; j < 6; j++) {
    const y = j * 0.81 - 2.021;
    f.beam(j % 2 ? 0xcca47a : 0xf3dbaa, [-7, y, 8.26], [46, y, 8.1], 0.232, 0.227);
    f.rod(shine, 44 + 1.29 * j, 0, 6.176, 1.108, 12.311, 1.179);
    f.orb(p.trim, 44 + 1.29 * j, 5.731 * (j % 2 ? 1 : -1), 6.176, 2.37, 2.981, 1.774);
  }
}

function bard(r) {
  const { p, part, stance: q } = r;
  const { running, t, all, flex, breath, drive, pull, follow } = q;
  const [x, y, angle, rake] = running
    ? pickup(q, [9 + 0.614 * all, 81 + all, 0.56 + 0.092 * flex, -3.981], [11, 81, 0.643, -1.96])
    : curve(t, [
        [-0.39, 11, 81, 0.643, -1.96],
        [-0.221, 8, 86, 0.795, 4.41],
        [-0.114, 12.1, 87, 0.937, 12.37],
        [-0.026, 13.1, 86, 0.88, 5.765],
        [0, 14.6, 86, 0.859, -1.124],
        [0.078, 16, 85, 0.592, -11.621],
        [0.132, 15, 81, 0.491, -4.113],
        [0.179, 14, 81, 0.532, 5.52],
        [0.277, 11.58, 80, 0.623, -3.13],
        [0.425, 11, 81, 0.643, -1.96],
      ]);
  const center = [x, y + breath * 0.44, 11.63];
  const instrument = part("lute", (f) => lute(f, p), center);
  instrument.rotation.set(0, 0.407, angle, "ZYX");
  const end = from(center, angle, 48, -16.65);
  const stop = from(center, angle, 31.46 - 2 * pull + 1.66 * drive, -9.79);
  const rakeHand = from(from(center, angle, -5.211), angle + PI / 2, rake, 10.411);
  const face = from(center, angle + PI / 2, 0, 6.29);
  return { hands: [stop, rakeHand], tip: end, base: face, angle, muzzle: face };
}

function rampart(f, p) {
  const { shine, scarf, iron, trim } = p;
  f.beam(p.wax, [0, -12, -1], [0, 12, -1], 3.977, 4, true);
  for (const s of sides) f.beam(p.iron, [0, s * 9, -2], [0, s * 9, 2], 4, 5);
  // Curved, planked kite. The metal rail traces the true outer board.
  const ring = [
    [0, 30],
    [-12.12, 22.52],
    [-17.98, 18],
    [-16.52, 1.5],
    [-13.11, -12],
    [-8.447, -23.51],
    [0, -35.5],
    [8.447, -23.51],
    [13.11, -12],
    [16.52, 1.5],
    [17.98, 18],
    [12.12, 22.52],
  ];
  const side = (a, scale) => [a[0] * scale, a[1] * scale, 7.5 - 4.23 * scale];
  for (let j = 0; j < ring.length; j++) {
    const a = ring[j],
      b = ring[(j + 1) % ring.length];
    f.face(j % 2 ? scarf : 0x223c47, [side(a, 1), side(b, 1), [0, 0, 7.87]]);
    f.face(j % 2 ? 0xb88441 : shine, [side(a, 1.03), side(b, 1.03), side(b, 0.88), side(a, 0.88)]);
    f.sweep(shine, [side(a, 0.91).concat(0.467), side(b, 0.91).concat(0.471)]);
    f.sweep(iron, [side(a, 1.018).concat(0.771), side(b, 1.018).concat(0.774)]);
    f.sweep(p.wax, [side(a, 1).concat(1.642), side(b, 1).concat(1.641)]);
    f.orb(p.trim, ...side(a, 0.953), 2.1, 2.076, 2.744);
    const length = j % 3 ? 12 : 19;
    f.face(0xd5a157, [
      [0, 0, 9],
      [cos((j * PI) / 6 - 0.212) * 5, sin((j * PI) / 6 - 0.212) * 5, 9],
      [cos((j * PI) / 6) * length * 0.749, sin((j * PI) / 6) * length, 6.49],
      [cos((j * PI) / 6 + 0.207) * 5, sin((j * PI) / 6 + 0.207) * 5, 9],
    ]);
  }
  ruby(f, p, 0, 0, 8.15, 5.951);
}

function sunMace(f, p) {
  const { shine, iron, wax, dark, gem } = p;
  f.beam(wax, [-12.72, 0, 0], [34, 0, 0], 3.565, 3.715, true);
  f.orb(shine, -12.64, 0, 0, 5.754, 5.37, 5.36);
  for (let j = -2; j < 5; j++) f.rod(j % 2 ? shine : iron, j * 5, 0, 0, 4.252, 1.747, 4.252, 0, 0, PI / 2);
  f.turn(
    iron,
    27,
    0,
    0,
    [
      [-9, 2.1],
      [-5, 4.3],
      [-3, 4],
      [2, 4.22],
      [7, 4.1],
      [11, 2.66],
      [16, 0],
    ],
    1,
    13,
    0,
    0,
    -PI / 2,
  );
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4;
    const point = (x, r, k) => [x, r * cos(a + k), r * sin(a + k)];
    for (const k of sides) {
      const w = k * 0.134;
      f.face(k < 0 ? shine : iron, [
        point(20, 3, w),
        point(28, 8.931, 0),
        point(35, 8.432, 0),
        point(36, 3, w),
      ]);
      f.sweep(shine, [
        [...point(28, 8.931, 0), 0.629],
        [...point(35, 8.43, 0), 0.763],
      ]);
    }
    f.rock(shine, ...point(36, 4.17, 0), 5.135, 2.74, 2.739);
  }
  ruby(f, p, 31, 0, 7.57, 2.44);
}
function shield(r) {
  const { part, p, stance: q, shoulders } = r;
  const { running, all, breath, flex, hurt, brace, t, pull, drive, follow } = q;
  const [x, y, z, theta] = running
    ? pickup(q, [14 + 14 * flex, 78 + 4 * all, 18, -0.873 + 0.44 * flex], [11, 82, 18, -0.294])
    : q.mode === "brace" || hurt
      ? [14 - 12 * hurt, 74 + 7 * hurt, 14, -0.38 + 0.11 * hurt]
      : curve(t, [
          [-0.39, 11, 82, 18, -0.294],
          [-0.263, -8, 100, 18, 1.263],
          [-0.17, -14, 115, 19, 1.961],
          [-0.122, -17, 124, 18, 2.469],
          [-0.087, -6, 127, 20, 1.96],
          [-0.044, 23, 117, 21, 1.209],
          [-0.019, 39, 101, 21, 0.664],
          [0, 46.72, 94.6, 20, -0.101],
          [0.038, 46, 89, 19, -0.219],
          [0.084, 37, 77, 19, -0.677],
          [0.169, 28, 76, 19, -1.054],
          [0.283, 13, 74, 18, -0.894],
          [0.424, 11, 82, 18, -0.294],
        ]);
  const grip = [x, y + 0.47 * breath, z];
  const held = brace ? (q.catch ?? 1) : 0;
  const stop = add(
    shoulders[0],
    pickup(q, [28 - 5 * flex, -18 + 3 * all, 1], [
      26.85 + 5.91 * pull - 14.55 * drive - 2 * follow + 10 * held,
      -15.97 + 6.1 * pull - 7 * drive + 9.46 * held,
      7.85 + 6.91 * held,
    ]),
  );
  const turn = 0.826 + (brace ? -0.054 * held : -drive * 0.482) + hurt * 0.148;
  const plate = part("shield", (f) => rampart(f, p), stop);
  plate.rotation.set(0, turn, 0.12 - 0.14 * drive - 0.24 * hurt, "ZYX");
  part("mace", (f) => sunMace(f, p), grip).rotation.z = theta;
  return {
    hands: [stop, grip],
    tip: from(grip, theta, 31.47),
    base: add(stop, [8.12 * sin(turn), 0, 8.12 * cos(turn)]),
    angle: theta,
  };
}
