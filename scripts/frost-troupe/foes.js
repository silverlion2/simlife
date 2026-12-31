"use strict";
const { sides, add, sub, unit, along, curve, clamp, ease, pickup } = require("./pose");
const { ruby } = require("./garb");
const { lantern, yoke, kiln, aureole } = require("./foundry");
const { sin, cos, PI, abs, max, min, sqrt } = Math;
// Carry speed through the middle of a fall, stopping at a change of
// direction (the shoulder or hammer striking the ground). Harmonic
// tangents preserve monotone intervals without overshooting the floor.
function tumble(t, keys) {
  const j = keys.findIndex((key) => key[0] >= t);
  if (j <= 0 || keys[j][0] === t) return curve(t, keys);
  const a = keys[j - 1], b = keys[j];
  const span = b[0] - a[0], f = (t - a[0]) / span;
  return b.slice(1).map((v, col) => {
    const k = col + 1;
    const slope = (i) => (keys[i][k] - keys[i-1][k]) / (keys[i][0] - keys[i-1][0]);
    const tangent = (i) => {
      if (i === 0 || i === keys.length - 1) return 0;
      const left = slope(i), right = slope(i + 1);
      return left * right > 0 ? (2 * left * right) / (left + right) : 0;
    };
    const flow = (1 - f) * tangent(j - 1) - f * tangent(j);
    return a[k] + (v - a[k]) * ease(f) + span * f * (1 - f) * flow;
  });
}
// The sooner a heavy figure lands on a knee the longer the shoulder
// can take to lose the rest of its momentum. There is no extra enemy
// tick when the replay scrubs across this fall.
function weight(q) {
  const { heavy, death: d, from } = q;
  if (q.fall) {
    const start = from
      ? [[0, from.seat[0], from.seat[1], from.pitch, from.feet[0].x, from.feet[1].x]]
      : [
          [0, 0, 68.19, 0.131 + (heavy ? 0.079 : 0), 12.02, -20.02],
          [0.116, -2.31, 65.11, -0.17, 12.46, -19.787],
        ];
    const [x, y, tilt, left, right] = tumble(d, [
      ...start,
      [0.237, -9.73, 54.11, -0.328, 14, -20.1],
      [0.39, -18.53, 38.51, -0.56, 17.45, -21],
      [0.535, -27.1, 18.779, -0.963, 21.9, -18.15],
      [0.683, -30.19, 12.81, -1.465, 26.24, -2.79],
      [0.825, -31.8, 12.08, -1.404, 29.9, 15.2],
      [0.975, -33, 11.19, -1.506, 29.8, 25.8],
    ]);
    q.seat = [x, y, 0];
    q.pitch = tilt;
    q.twist = 0.38 * (1 - ease(d)) + 0.063 * ease(d);
    if (from) q.twist += (from.twist - q.twist) * (1 - ease(d / 0.237));
    q.feet.forEach((o, j) => {
      o.x = j ? right : left;
      o.pitch = ease((d - 0.29) / 0.74) * (j ? 0.83 : 1.116);
      o.y = 0.772 * o.pitch;
    });
  }
  return q;
}
module.exports = { weight };

// Local X runs from the nape to the visor. A recessed slit breaks up
// the glow under the brow. The paired horns belong to working hinges.
function visor(f, p) {
  const { id, shell, steel, dark, scarf, shine, fold, trim, cloth, gem, iron } = p;
  const shade = id === 9,
    fire = id === 7 || id === 11,
    crown = id === 10 || id === 11;
  const stock = shade ? cloth : shell;
  f.turn(
    dark,
    0,
    0,
    0,
    [
      [-10, 1.96],
      [-8.05, 7.61],
      [-2.3, 8.21],
      [2.7, 8.3],
      [8.65, 6.46],
      [10.88, 0],
    ],
    0.884,
    18,
  );
  f.turn(
    stock,
    -1.2,
    0,
    0,
    [
      [0.26, 7.948],
      [1.04, 9.642],
      [3.56, 9.322],
      [6.771, 8.831],
      [10.63, 5.462],
      [12.11, 0.677],
    ],
    0.892,
    16,
  );
  f.turn(
    stock,
    1.6,
    0,
    0,
    [
      [-9.9, 2.624],
      [-7.68, 6.038],
      [-4.41, 7.87],
      [-2.16, 7.928],
      [-1.912, 6.692],
    ],
    0.904,
    16,
  );
  for (const s of sides) {
    f.sweep(shine, [
      [-7.126, 2, s * 4.816, 0.912],
      [-2.914, 1.786, s * 8.25, 0.862],
      [3.576, 2, s * 7.657, 0.749],
      [8.66, 1.54, s * 4.145, 0.778],
      [10.265, 1.047, 0, 0.678],
    ]);
    f.sweep(gem, [
      [7.36, -0.611, s * 4.696, 0.879],
      [8.6, -0.986, s * 2.783, 0.714],
      [8.365, -1.252, s * 1.7, 0.579],
    ]);
    f.sweep(stock, [
      [5, 1.44, s * 5.691, 1.259],
      [7.833, 1.7, s * 4.26, 1.766],
      [10.539, 0.152, s * 0.187, 1.266],
    ]);
    f.face(stock, [
      [3, 0.831, s * 7.62],
      [8.343, -2.27, s * 5.146],
      [7.35, -8.96, s * 5.725],
      [0, -11.62, s * 8.13],
    ]);
    f.rod(shine, 0.424, -2.23, 8.17 * s, 4.05, 2.53, 4.05, PI / 2);
    if (shade) {
      f.face(cloth, [
        [-5.441, 9.732, 7 * s],
        [1.77, 0, 8.718 * s],
        [-6, -16.67, 9.21 * s],
        [-17.34, -10.97, 5.266 * s],
      ]);
      f.sweep(fold, [
        [5.72, 7.67, 5 * s, 1.654],
        [-0.62, 2.34, 7.733 * s, 2.842],
        [-3, -9.62, 9.62 * s, 1.54],
        [-8, -17.2, 9 * s, 0.296],
      ]);
    } else if (id !== 7 && id !== 10) {
      const base = [-0.343, 4.182, 7.733 * s, 3.662];
      const point = [-7.8, 10.555, 13.12 * s, 2.426];
      const end = [crown ? -5.86 : -13, crown ? 19.53 : 12.22, 16.692 * s, 0.102];
      f.sweep(crown ? shine : iron, [base, point, end], 9);
      f.sweep(shine, [base.slice(0, 3).concat(3.71), [-2.241, 6.282, 9.839 * s, 3.671]], 9);
    }
  }
  if (id === 7) lantern(f, p);
  else if (shade) {
    f.turn(
      cloth,
      -2.11,
      0,
      0,
      [
        [0.46, 9.973],
        [6.736, 10.492],
        [11, 8.369],
        [14.693, 2.825],
        [14.954, 0],
      ],
      0.918,
      19,
      0.168,
      -0.084,
      0.251,
    );
    f.sweep(fold, [
      [-0.01, 11.221, -6, 0.86],
      [4.226, 12.3, 0, 1.2],
      [10.774, 6.885, 0, 1.875],
      [12.781, 1.542, 0, 0.258],
    ]);
  } else {
    for (let j = -2; j < 3; j++) {
      const x = 9.432 - j * j * 0.363;
      f.sweep(j % 2 || !fire ? dark : gem, [
        [x, -3.104, 1.671 * j, 0.544],
        [x - 1.049, -6.58 + j * j * 0.165, 1.663 * j, 0.361],
      ]);
    }
    f.sweep(shine, [
      [0.46, 12.326, 0, 0.156],
      [6, 9, 0, 1.26],
      [9.281, 2.53, 0, 1.23],
      [10.27, -2, 0, 0.61],
    ]);
    if (crown) {
      for (let j = 0; j < 7; j++) {
        const a = (2 * j * PI) / 7,
          x = cos(a),
          z = sin(a);
        f.sweep(fire ? shine : 0x95c0d8, [
          [x * 7, 5, z * 6, 2.344],
          [x * 7.9, 10, z * 7.2, 1.59],
          [x * 8.81 - 3.117, 18.765 + 3.861 * cos(3 * a), z * 9, 0.068],
        ]);
        f.rock(gem, x * 8.652, 9, z * 7.663, 2.248, 6.459, 2.644);
      }
    }
  }
}
module.exports.visor = visor;

// A dropped angular crescent has twin polished cutting edges. The
// centre ridge stays dark when the back edge catches the sky.
function edge(f, p, path, vein) {
  for (let i = 1; i < path.length; i++) {
    const [x, y, w] = path[i - 1],
      [u, v, h] = path[i];
    const a = [x, y, 0],
      b = [u, v, 0],
      m = [x + w * 0.34, y, 2.762],
      n = [u + h * 0.34, v, 2.767];
    f.face(vein || p.iron, [a, m, n, b]);
    f.face(p.shine, [m, [x + w, y, 0], [u + h, v, 0], n]);
    f.sweep(0xe7cb98, [
      [x, y, 0.184, 0.593],
      [u, v, 0.184, 0.526],
    ]);
  }
}
const binding = { spacing: 6.46, count: 4, width: 2.636 };
module.exports.binding = binding;
function longarm(f, p) {
  const { id, gem, iron, dark, shine, trim } = p;
  f.sweep(p.wax, [
    [-28, 0, 0, 2.541],
    [-11, 0, 0, 1.906],
    [12, 0, 0, 2.472],
    [39, 0, 0, 1.96],
  ]);
  for (let j = -binding.count; j <= binding.count; j++) {
    const x = j * binding.spacing;
    f.rod(j % 2 ? dark : shine, x, 0, 0, 5.442, j % 2 ? binding.width : 1.361, 5.44, 0, 0, PI / 2);
  }
  f.rock(p.iron, -29.44, 0, 0, 7.681, 6.848, 6.848);
  if (id === 6) {
    f.rod(iron, 35, 0, 0, 13.461, 7.573, 13.461, 0, 0, PI / 2);
    f.sweep(iron, [
      [35, -1, 0, 4.16],
      [37, -7, 0, 5.861],
      [32.105, -18, 0, 10.07],
    ]);
    f.rock(shine, 35, 7.97, 0, 8.25, 13.49, 5.271);
    edge(f, p, [
      [23, -12, 16],
      [22, -16, 21],
      [17, -20, 29],
      [26, -23, 16],
      [37, -26, 2],
    ]);
    f.face(0xefe1bd, [
      [17, -20, 0],
      [27, -24, 0],
      [38, -26, 0],
      [48, -19, 0],
    ]);
    ruby(f, p, 35, -2, 7.2, 3.609);
  } else if (id === 7) {
    // Wedge tail and a mushroomed face, as on the steel ore sledges.
    f.turn(
      iron,
      36,
      0,
      0,
      [
        [-17, 10.61],
        [-13, 10.65],
        [-11, 7.1],
        [-3, 6.21],
        [2, 8.46],
        [9, 7.65],
        [12, 4.4],
      ],
      0.92,
      8,
    );
    f.box(shine, 36, -15, 0, 16.49, 6.248, 14.913);
    f.box(iron, 36, -18, 0, 16.86, 4.03, 14.915);
    f.box(0x99654a, 36, -19.78, 0, 15.312, 2.05, 13.821);
    f.sweep(iron, [
      [36, 3, 0, 7.446],
      [39, 11, 0, 6.416],
      [42, 14, 0, 4.41],
      [52, 22, 0, 0.259],
    ]);
    f.sweep(shine, [
      [34, 3, 6, 1.872],
      [39, 11, 5, 1.414],
      [42, 14, 3, 1.329],
      [52, 22, 0, 0.259],
    ]);
    ruby(f, p, 36, 1, 7.65, 5.632);
  } else if (id === 11) {
    f.box(dark, 36, 0, 0, 22.47, 33.742, 16.873, 0, 0, -0.01);
    f.box(iron, 36, 0, 0, 20.413, 27.561, 19.419);
    f.box(p.wax, 36, 0, 9.821, 14.678, 23.319, 2.29);
    for (const s of sides) {
      f.turn(
        shine,
        36,
        s * 14.821,
        0,
        [
          [-3, 12],
          [-1, 13.7],
          [1, 13.7],
          [3, 12],
        ],
        0.837,
        8,
      );
      f.box(iron, 36, s * 18, 0, 17.64, 4.82, 17.641);
      f.box(gem, 36, s * 9.764, 10.843, 14.23, 1.631, 2.794);
      for (let j = 0; j < 5; j++) f.orb(shine, 36 + s * 9, (j - 2) * 6, 9.463, 1.8, 1.8, 1.8);
    }
    for (let n = 0; n < 5; n++)
      f.box(gem, 28.1 + n * 4, 0, 11, 1.416, n % 2 ? 12.27 : 7.62, 1.166, 0, 0, 0.21);
    for (let j = 0; j < 3; j++) f.rock(0xc68332, 50.6, 8.311 * (j - 1), 0, 11.046, 8.185, 7.135);
    f.rock(shine, 54, 0, 0, 19.12, 7.1, 8.026);
    f.rock(gem, 51.5, 0, 1, 5.64, 6.857, 8.731);
  } else if (id === 8) {
    f.sweep(0x4f3726, [
      [12, 0, 0, 2.661],
      [28, 1, 0, 6.69],
      [37, -2, 0, 12.187],
      [46, -3, 0, 10.1],
      [55, -3, 0, 4.129],
    ]);
    for (let j = 0; j < 13; j++) {
      const t = j * 2.4;
      const point = sin(t);
      f.rock(
        j % 3 === 0 ? 0x8a7d4e : 0x63563c,
        34 + j,
        11 * sin(t),
        10 * cos(t),
        22.331,
        13.679,
        10.1,
        0.17,
        t,
        0.226 * point,
      );
      f.sweep(j % 3 === 1 ? p.fold : p.cloth, [
        [15, 0, 0, 0.74],
        [26, 6 * sin(t - 0.43), 5 * cos(t), 1.44],
        [33, 14 * sin(t), 14 * cos(t), 1.286],
        [43, 16.86 * sin(t), 14.74 * cos(t), 1.381],
        [51, 4 * sin(t + 0.53), 7.21 * cos(t + 0.53), 0.242],
      ]);
    }
    f.rock(gem, 37, -13, 12, 6.91, 7.486, 7.21);
  } else if (id === 9) {
    f.sweep(shine, [
      [21, 0, 0, 1.4],
      [41, 0, 0, 2.62],
      [53, 2, 0, 1.812],
      [65.176, 3.64, 0, 0.27],
    ]);
    edge(
      f,
      p,
      [
        [44, 6.92, 8],
        [46, -1.47, 9.41],
        [50, -13, 8.87],
        [48, -24, 6.757],
        [40, -35, 5.65],
        [21, -45, 0.26],
      ],
      0x64798a,
    );
    f.sweep(gem, [
      [51, 4, 1.16, 0.67],
      [56, -11, 1.6, 0.69],
      [52.724, -21, 1.827, 0.76],
      [42, -36, 1.44, 0.427],
      [22, -45, 1.11, 0.066],
    ]);
    ruby(f, p, 46, 1, 4.62, 4.711);
  } else {
    for (const s of sides) {
      f.sweep(shine, [
        [11, 0, 0, 2.515],
        [11, 6.341 * s, 0, 2.136],
        [17, 11.63 * s, 0, 1.312],
        [22, 12.862 * s, 0, 0.14],
      ]);
      f.face(s > 0 ? p.iron : 0x8497aa, [
        [13, 0, 2.364],
        [27, 5.39 * s, 0],
        [69.261, 0, 0],
      ]);
      f.face(s > 0 ? 0x9183cb : 0xe8ecff, [
        [13, 0, 2.393],
        [24, 2.677 * s, 1.691],
        [69.25, 0, 0.132],
      ]);
      f.rock(gem, 19, 4.121 * s, 0, 14.116, 4.77, 4.219, 0, 0, 0.347 * s);
    }
    f.sweep(gem, [
      [9.153, 0, 2.426, 1.077],
      [33, 0, 1.946, 0.732],
      [69, 0, 0.24, 0.138],
    ]);
    ruby(f, p, 12.38, 0, 2.24, 4.965);
  }
}

function grip(r) {
  const { p, stance: q, part, shoulders } = r;
  const { t, id, breath, flex, running, hurt, all, death: d } = q;
  // These wrist inclinations meet the same chest-high block after the
  // individual height scales are applied. Long weapons can break the
  // silhouette without changing the time or height of the counter.
  const aim = [0.3685, 0.2362, -0.392, 0.1455, -0.3035, -0.2624][id - 6];
  // Keep the same haft angle and hand as the last recoil. Gravity
  // takes over before the supporting hand opens.
  const gripAt = (load) => [19 - 5 * load, 91 + 13 * load, 1.11 + 0.734 * load];
  const rest = [26, 84, 0.941];
  const deflected = q.mode === "settle"
    ? gripAt(0).map((v, i) => v + 0.45 * (rest[i] - v))
    : hurt && !q.fall ? gripAt(hurt) : null;
  const [x, y, raw] = running
    ? pickup(q, [16 + 7 * flex, 80 + 4 * all, 0.626 - 0.31 * flex], rest)
    : deflected
      ? deflected
      : q.fall
        ? tumble(d, [
            ...(q.from ? [[0, ...gripAt(q.from.hurt)]] : [[0, ...rest], [0.116, 20, 98, 1.244]]),
            [0.237, 10, 76, 1.623],
            [0.39, -13, 59, 1.021],
            [0.535, -24, 29, 0.753],
            [0.683, -33, 13, 0.131],
            [0.825, -40, 11, 0.105],
            [0.975, -46, 7.65, 0.028],
          ])
        : curve(t, [
            [-0.39, ...rest],
            [-0.247, 11, 127, 1.94],
            [-0.188, 1, 137, 2.716],
            [-0.143, -6, 138, 2.947],
            [-0.084, 8, 137, 2.519],
            [-0.062, 19, 128, 1.935],
            [-0.039, 30, 112, 1.046],
            [-0.019, 39, 101, 0.54],
            [0, 44.12, 96.423, aim],
            [0.045, 40, 83, aim - 0.313],
            [0.125, 30, 73, -0.542],
            [0.239, 24, 80, -0.031],
            [0.42, ...rest],
          ]);
  const towards = (1 - q.drive - q.follow * 0.372) * (1 - q.pull) * (1 - d) * (1 - hurt);
  const accent = (running ? q.rest || 0 : 1) * towards * [0.196, -0.143, 0.142, -0.335, 0.231, 0.161][id - 6];
  const a = [x - 5.18 * accent, y + breath * 0.37 + 11 * accent, 11.731 + d * 9.792];
  const angle = raw + accent;
  const weapon = part("longarm", (f) => longarm(f, p), a);
  const roll = 1.55 * ease((d - 0.32) / 0.531);
  weapon.rotation.set(roll, 0, angle, "ZYX");
  if (q.fall) {
    const ground = floor(weapon);
    if (ground < 0) {
      a[1] -= ground;
      weapon.position.y = a[1];
    }
  }
  const b = add(a, [-14.76 * cos(angle), -14.76 * sin(angle), -9.11]);
  // The left hand parts from the grip when the knee yields.
  if (q.fall) {
    const base = shoulders[0];
    const reach = add(base, [17, 0.221, -6.38]);
    reach[1] = max(8, base[1] - 25);
    const u = ease(d * 1.65);
    for (let j = 0; j < 3; j++) b[j] = b[j] + (reach[j] - b[j]) * u;
  }
  const length = [36, 36, 42, 52, 68, 36][id - 6],
    weight = [-20, -19, -7, -19, 0, -13][id - 6];
  const edge = add(a, [
    length * cos(angle) - weight * cos(roll) * sin(angle),
    length * sin(angle) + weight * cos(roll) * cos(angle),
    weight * sin(roll),
  ]);
  return { hands: [b, a], tip: edge, base: a, angle };
}
module.exports.grip = grip;

function floor(o) {
  o.updateMatrix();
  const m = o.matrix.elements;
  let bottom = Infinity;
  for (const c of o.children) {
    const a = c.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3)
      bottom = min(bottom, m[1] * a[i] + m[5] * a[i + 1] + m[9] * a[i + 2] + m[13]);
  }
  return bottom;
}
function fold(f, q) {
  for (const b of f.parts.values()) {
    for (let i = 0; i < b.p.length; i += 3) {
      const y = b.p[i + 1],
        u = b.p[i],
        v = b.p[i + 2];
      if (y >= 5.314) continue;
      const gap = 5.314 - y;
      const tension = 1 - ease(y / 5.314);
      const skirt = u > q.seat[0] - 18;
      b.p[i] += gap * (skirt ? 0.613 : -0.806);
      b.p[i + 1] =
        5.314 / (1 + 0.32 * gap) + tension * (1.361 + 1.251 * sin(0.68 * gap - 0.322 * u + 0.153 * v));
      b.p[i + 2] += tension * (0.077 * gap + 1.511 * sin(0.138 * gap + 0.11 * v)) * (skirt ? 0.5 : 1);
      b.n[i + 1] = max(0.44 * tension, b.n[i + 1]);
    }
  }
}
module.exports.fold = fold;
module.exports.floor = floor;

function regalia(r, turn) {
  const { part, stance: q, p, body } = r;
  const { id, pitch, twist, flex, drive, death } = q;
  if (id === 6 || id === 8) return;
  const miner = id === 7,
    gear = miner ? yoke : id === 11 ? kiln : aureole;
  const yieldToBlow = ease((death - 0.251) / 0.452);
  // Resolve backpack cylinders out to the far side of the body
  // when the shoulder starts turning over, before they touch earth.
  const anchor = miner ? [-15 + 10 * yieldToBlow, 26, -21 * yieldToBlow] : [0, 0, -8 * yieldToBlow];
  const back = part("carriage", (f) => gear(f, p), body(anchor));
  turn(back, pitch, twist + yieldToBlow * (miner ? 1.41 : 1.29), 0.023 * flex - 0.076 * drive);
  if (q.fall) back.position.y += max(0, -floor(back));
}
module.exports.regalia = regalia;
