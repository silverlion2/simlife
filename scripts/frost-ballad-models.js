"use strict";
// Offline clockwork performers. Everything is modelled in three dimensions.
// The viewing plane is XY, the feet touch y=0, and +Z faces the reader.
// Silhouettes, balance and attachment points are evaluated for each pose.
module.exports = function create(Art, id) {
  const { T, Form, pi, tau, alloy: M, lit: L } = Art;
  const sides = [-1, 1],
    { sin, cos } = Math;
  const dark = M(0x222330),
    coal = M(0x343341),
    steel = M(0x7a7c8d),
    silver = M(0xdfe7dc);
  const bronze = M(0x85502c),
    gold = M(0xd39242),
    rim = M(0xffd883),
    brass = M(0xb7864b);
  const red = M(0xad352e),
    scarlet = M(0xf06c35),
    wood = 0x734433;
  const jade = M(0x247061),
    mint = M(0x75c398),
    green = 0x345637;
  const root = new T.Group();
  function piece(parent, x, y, z, draw) {
    const f = new Form();
    draw(f);
    const g = f.bake();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const disc = (f, m, x, y, z, r, t = 2) => f.rod(m, x, y, z, 2 * r, t, 2 * r, pi / 2);
  function bolt(f, x, y, z, r = 3) {
    disc(f, dark, x, y, z, r * 1.21, 2);
    disc(f, rim, x, y, z + 1, r, 2.4);
    f.box(bronze, x, y, z + 2.34, r * 1.38, r * 0.39, 0.74, 0, 0, 0.7);
  }
  function gear(f, x, y, z, r, light, n = 9, tone = gold) {
    disc(f, coal, x, y, z, r, 4);
    disc(f, tone, x, y, z + 1.9, r * 0.881);
    disc(f, dark, x, y, z + 3, r * 0.716);
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      f.box(i % 3 ? tone : rim, x + r * sin(a), y + r * cos(a), z + 1, 0.31 * r, 0.29 * r, 3.6, 0, 0, -a);
      f.box(
        i % 2 ? rim : brass,
        x + r * 0.53 * sin(a),
        y + r * 0.53 * cos(a),
        z + 4.4,
        r * 0.108,
        r * 0.346,
        0.91,
        0,
        0,
        -a,
      );
    }
    f.hoop(rim, x, y, z + 3.4, r * 0.819, Math.max(0.71, r * 0.069), 0, 0, 0, 18);
    f.hoop(bronze, x, y, z + 4, r * 0.437, Math.max(0.64, r * 0.082), 0, 0, 0, 14);
    // A dark, notched spindle around the hot glass keeps each moving
    // joint readable in silhouette, including the tiny camp portrait.
    disc(f, dark, x, y, z + 4.73, r * 0.356, 1.42);
    f.orb(light, x, y, z + 5.23, r * 0.573, r * 0.573, r * 0.421);
    f.hoop(tone, x, y, z + 5.12, r * 0.32, 0.73, 0, 0, 0, 11);
    for (let i = 0; i < 4; i++) {
      const a = pi * (i + 0.5) * 0.5;
      f.box(bronze, x + sin(a) * r * 0.3, y + cos(a) * r * 0.3, z + 5.817, 1.41, 0.231 * r, 1.371, 0, 0, -a);
    }
  }
  function strut(thick, coat, trim, bright) {
    const arm = piece(root, 0, 0, 0, (f) => {
      f.rod(dark, 0, 25, 0, 1.4 * thick, 50, thick * 1.424);
      f.turn(
        coat,
        0,
        0,
        0,
        [
          [5, thick],
          [11, thick * 1.17],
          [28, thick * 0.771],
          [36, thick * 0.694],
        ],
        1,
        10,
      );
      for (const t of [6, 13, 31, 37, 44])
        f.rod(
          t === 44 ? steel : trim,
          0,
          t,
          0,
          (t <= 13 ? 2.35 : 1.556) * thick,
          2.118,
          (t <= 13 ? 2.35 : 1.556) * thick,
        );
      f.beam(bright, [0, 9, thick * 1.136], [0, 29, thick * 0.764], 1.733);
      for (const d of sides)
        f.beam(bronze, [d * thick * 0.789, 0, 0.413 * thick], [d * thick * 0.624, 45, thick * 0.474], 1.437);
    });
    return (ax, ay, bx, by, z) => {
      const dx = bx - ax,
        dy = by - ay;
      arm.position.set(ax, ay, z);
      arm.rotation.z = Math.atan2(-dx, dy);
      arm.scale.y = Math.hypot(dx, dy) / 50;
    };
  }
  // Mechanical knees use the two-link solution. The contact shoe does
  // not drift during breath, recoil or wind-up. The piston takes up the
  // excess travel when a limb reaches its maximum extension.
  function leg(z, heel, bend, r, len, coat, shape) {
    const upper = strut(r, coat, brass, rim),
      lower = strut(r * 0.692, coal, gold, steel);
    const knee = piece(root, 0, 0, z, (f) => {
      f.rock(bronze, 0, 0, 0, r * 2.476, r * 2.481, r * 2.317);
      if (shape === 1) gear(f, 0, 0, r * 0.763, r * 1.058, L(0xff7f2d), 7);
      else bolt(f, 0, 0, r * 0.972, r * 0.641);
      if (shape === 2) f.tip(steel, 0, r * 0.912, 0, r * 1.174, r * 2.964, r * 1.282);
    });
    const foot = piece(root, 0, 0, z, (f) => {
      if (shape === 2) {
        f.tip(steel, -0.518, 6, 0, 10.626, 13.897, 10.015, 0, 0, pi + 0.154 * bend);
        f.rock(bronze, 0, 12, 0, 11.5, 8.847, 10.91);
      } else {
        const t = shape === 1 ? 1.789 : 1;
        f.box(dark, -1.927 * t, 2.826, 0, 15.482 * t, 5, 10.695 * t);
        f.rock(coat, -1.767 * t, 6.576, 0, 18.336 * t, 11.563, 13.312 * t);
        f.box(brass, -3.719 * t, 6.551, t * 4.469, 13.43 * t, 1.92, 3.81);
        f.box(steel, -8.336 * t, 4.263, 0, 4.262, 6.816, 9.593 * t, 0, 0, -0.167);
        if (shape === 1) {
          f.rod(brass, 0, 11.515, 0, 22.32, 4.255, 18.712);
          bolt(f, 5.223, 6.517, t * 6.242, 3.052);
        }
      }
    });
    return (x, y, step = 0, lift = 0) => {
      const x2 = heel + step,
        y2 = (shape === 2 ? 12 : 9) + lift;
      const dx = x2 - x,
        dy = y2 - y,
        d = Math.max(1, Math.hypot(dx, dy));
      const h = bend * Math.sqrt(Math.max(0, len * len - d * d * 0.25));
      const kx = (x + x2) * 0.5 - (dy * h) / d,
        ky = Math.max(7 + r, (y + y2) * 0.5 + (dx * h) / d);
      knee.position.set(kx, ky, z);
      upper(x, y, kx, ky, z);
      lower(kx, ky, x2, y2, z);
      foot.position.set(x2, lift, z);
      foot.rotation.z = lift > 0 ? -0.192 : 0;
    };
  }
  function chain(f, start, end, n) {
    const x = (end[0] - start[0]) / n,
      y = (end[1] - start[1]) / n,
      z = (end[2] - start[2]) / n;
    for (let j = 0; j <= n; j++)
      f.hoop(
        j % 2 ? brass : rim,
        start[0] + x * j,
        start[1] + y * j,
        start[2] + z * j,
        2.356,
        0.687,
        0,
        (j % 2) * 1.057,
        0,
        7,
      );
  }
  function bell(f, x, y, z, k) {
    f.turn(
      gold,
      x,
      y,
      z,
      [
        [0, 4 * k],
        [2 * k, 3.41 * k],
        [5 * k, 2.668 * k],
        [6.314 * k, k],
      ],
      1,
      9,
    );
    f.rod(bronze, x, y, z, 8.51 * k, 1.043 * k, 8.52 * k);
    f.rock(rim, x, y - 0.355 * k, z, 2.611 * k, 3.441 * k, 2.665 * k);
  }
  function stag() {
    const glow = L(0x96ffc4),
      bark = 0x542d1d,
      leaf = M(0x51915d);
    const body = piece(root, 0, 0, 0, (f) => {
      f.orb(bark, 9, 1, 0, 95, 48, 37);
      f.rock(jade, 8, 3, 0, 84, 49, 45);
      f.rock(wood, -21, -3, 0, 48, 61, 48);
      for (let i = 0; i < 5; i++) {
        const x = -16 + i * 14;
        f.rock(i % 2 ? leaf : jade, x, 15, 0, 38, 28, 48, 0, 0, 0.33);
        f.sweep(
          brass,
          [
            [x - 5, 25, 0, 2.7],
            [x + 2, 23, 14, 2.5],
            [x + 8, 14, 21, 2.069],
            [x + 11, 0, 20, 1.8],
          ],
          6,
        );
        f.tip(bronze, x + 6, 28, 0, 7, 18, 6, 0, 0, -0.411);
      }
      for (const d of sides) {
        f.rock(jade, -22, -1, d * 14, 43, 52, 27);
        f.rock(leaf, 42, 1, d * 12, 41, 50, 22);
        for (const x of [-22, 42]) gear(f, x, -3, d * 21, x < 0 ? 15 : 12, glow, 11);
        f.beam(bronze, [-21, 5, d * 21], [46, 5, d * 21], 3.6);
        f.beam(brass, [-21, -11, d * 18], [46, -11, d * 18], 2.492);
      }
      // A brass reliquary and the remaining bells on the saddle.
      for (let j = 0; j < 3; j++) {
        const x = -3 + j * 10;
        f.box(j % 2 ? gold : bronze, x, 1, 20, 4, 28, 2.8, 0, 0, 0.261);
        bolt(f, x, 1, 22, 1.731);
      }
      chain(f, [-12, -13, 19], [10, -28, 20], 6);
      chain(f, [10, -28, 20], [32, -12, 18], 6);
      bell(f, 9, -38, 21, 1.345);
      for (let j = 0; j < 5; j++) {
        const x = -15 + j * 14;
        f.sweep(
          dark,
          [
            [x - 3, 22, 17, 1.113],
            [x, 16, 23, 1.7],
            [x + 3, 9, 24, 1.281],
          ],
          6,
        );
        bolt(f, x + 6, 15, 23, 2.14);
        f.beam(mint, [x + 4, 18, 23], [x + 1, 22, 21], 1.48);
      }
      for (let j = 0; j < 3; j++)
        f.sweep(
          j % 2 ? gold : green,
          [
            [48, 10, 0, 3.7],
            [65, 19, j * 3 - 4, 3],
            [79, 21 - j * 3, j * 2 - 4, 3.318],
            [89, 14 - j * 5, j - 1, 0.14],
          ],
          7,
        );
    });
    const neck = piece(body, -23, 12, 0, (f) => {
      f.sweep(
        bark,
        [
          [8, -10, 0, 20],
          [-10, 9, 0, 17],
          [-14, 25, 0, 12],
          [-27, 32, 0, 12],
        ],
        12,
      );
      for (let j = 0; j < 4; j++) {
        const x = -4 - j * 5.1,
          y = j * 8.68;
        f.rock(j % 2 ? leaf : jade, x, y, 0, 38 - j * 2.59, 31, 36 - j * 2.57, 0, 0, 0.63);
        f.beam(gold, [x - 11, y - 1, 8], [x + 6, y + 7, 13], 2.245);
        f.tip(j % 2 ? jade : mint, x + 15, y + 11, 0, 9, 23, 7, 0, 0, -0.831);
      }
      f.rock(glow, -10, 12, 16, 6, 13, 6, 0, 0, 0.512);
      chain(f, [-25, 17, 4], [-30, 1, 5], 4);
      bell(f, -30, -8, 5, 1.303);
    });
    const head = piece(neck, -27, 31, 0, (f) => {
      f.rock(bronze, 1, 0, 0, 42, 34, 32);
      f.rock(jade, -7, -2, 0, 37, 26, 32, 0, 0, 0.32);
      f.rock(wood, -19, -11, 0, 33, 18, 20, 0, 0, 0.53);
      f.rock(coal, -31, -17, 0, 14, 10, 14, 0, 0, 0.539);
      f.beam(brass, [-28, -13, 6], [-12, 10, 10], 3.715);
      for (const d of sides) {
        f.rock(gold, 16, 10, d * 7, 32, 11, 14, 0, 0, 0.307);
        f.rock(green, 17, 11, d * 12, 23, 6, 6, 0, 0, 0.307);
        f.rock(dark, -8, 0, d * 14, 18, 11, 6, 0, 0, 0.21);
        f.rock(glow, -9, 0, d * 16, 11, 4.42, 3.81, 0, 0, 0.228);
        f.rock(dark, -10, 0.42, d * 18.1, 2.94, 4.37, 2.69);
        f.rock(coal, -26, -14, d * 8, 8, 4, 3, 0, 0, -0.21);
        f.sweep(
          coal,
          [
            [-33, -20, 5 * d, 1.384],
            [-24, -18, 7 * d, 1.161],
            [-13, -14, 10 * d, 0.956],
          ],
          5,
        );
        f.beam(bronze, [-8, -6, d * 17], [5, -14, d * 13], 2.057);
        f.beam(rim, [-17, 2, d * 14], [5, 9, d * 13], 3.42);
        f.beam(brass, [-15, -6, d * 11], [4, -11, d * 12], 2.614);
        bolt(f, 5, 0, d * 13, 3.605);
      }
      f.rock(rim, -12, 12, 0, 18, 16, 15);
      f.rock(glow, -17, 11, 5, 8, 8, 8);
      f.rock(wood, -22, -20, 0, 25, 7, 15, 0, 0, 0.392);
      for (let j = 0; j < 3; j++)
        f.tip(brass, -17 + j * 5, -26 + j, 3, 8, 16 - j * 1.521, 7, 0, 0, pi + 0.411);
    });
    function crown(side) {
      return piece(head, 2, 8, side * 8, (f) => {
        const u = side === 1 ? 1 : -0.791;
        const path = (m, ...pts) =>
          f.sweep(
            m,
            pts.map(([x, y, r], i) => [x * u, y, side * (i + 1) * 4, r]),
            8,
          );
        path(
          gold,
          [0, 0, 5],
          [2, 13, 5.12],
          [11, 22, 4.311],
          [24, 27, 3.53],
          [32, 44, 2.911],
          [31, 57, 0.21],
        );
        path(rim, [11, 21, 3.612], [7, 33, 3.09], [5, 46, 0.21]);
        path(brass, [25, 27, 3.3], [40, 29, 2.7], [51, 42, 0.32]);
        path(gold, [32, 43, 2.522], [42, 47, 1.624], [48, 59, 0.1]);
        path(rim, [2, 13, 3.4], [-5, 18, 2.39], [-10, 32, 0.221]);
        for (let j = 0; j < 4; j++) {
          const y = 9 + j * 5.73,
            x = [2, 4, 10, 24][j] * u;
          f.rod(
            j % 2 ? bronze : jade,
            x,
            y,
            side * (7 + j * 2.67),
            j < 2 ? 12 : 9.77,
            2.435,
            j < 2 ? 12 : 9.07,
            0,
            0,
            (j > 0 ? -0.53 : -0.117) * u,
          );
        }
        for (let i = 0; i < 4; i++) {
          const x = (7 + i * 11) * u,
            y = [31, 25, 42, 31][i];
          f.rock(
            i % 2 ? mint : leaf,
            x,
            y,
            side * (9 + i * 3),
            8.171,
            18,
            7.142,
            0,
            0,
            u * (i % 2 ? 0.73 : -0.63),
          );
        }
        f.rock(glow, 33 * u, 44, side * 20, 6, 7, 6);
      });
    }
    const horns = sides.map(crown);
    const legs = [
      leg(-13, -43, -1, 7, 42, jade, 0),
      leg(-13, 52, 1, 8, 43, leaf, 0),
      leg(14, -25, -1, 7, 41, jade, 0),
      leg(13, 36, 1, 9, 42, leaf, 0),
    ];
    return ({ wind, hit, ouch, fall, breath }) => {
      const x = 12 + 6 * wind - 14 * hit + 7 * ouch + 10 * fall;
      const y = 89 + breath * 1.61 + 6 * wind - 9 * hit + 5 * ouch - 46 * fall;
      body.position.set(x, y, 0);
      body.rotation.z = -0.109 * wind + 0.118 * hit - 0.118 * ouch + 0.319 * fall;
      neck.rotation.z = -0.174 * wind + 0.632 * hit - 0.327 * ouch + 0.615 * fall + 0.021 * breath;
      head.rotation.z = -0.091 * wind + 0.369 * hit - 0.21 * ouch + 0.371 * fall;
      horns.forEach((h, i) => (h.rotation.z = 0.034 * breath - (i ? 0.086 : 0.021) * wind + 0.148 * hit));
      legs[0](x - 22, y - 7, -16 * hit + 11 * wind, wind * 7);
      legs[1](x + 39, y - 6, 13 * fall);
      legs[2](x - 22, y - 5, 9 * wind - 17 * hit - 18 * fall, wind * 17);
      legs[3](x + 41, y - 6, 9 * hit);
    };
  }
  function furnace() {
    const fire = L(0xff8325),
      hot = L(0xffda76),
      cast = M(0x505266);
    const body = piece(root, 0, 0, 0, (f) => {
      f.turn(
        dark,
        0,
        0,
        0,
        [
          [-34, 27],
          [-22, 36],
          [13, 42],
          [32, 34],
          [39, 24],
          [39, 0.1],
        ],
        0.731,
        16,
      );
      for (let j = 0; j < 12; j++) {
        const a = (j * pi) / 6;
        const at = (r, y) => [sin(a) * r, y, cos(a) * r * 0.772];
        f.beam(j % 3 ? red : bronze, at(31, -27), at(43, 16), 9.51, 6.735);
        f.beam(gold, at(31, -26), at(43, 16), 2.711, 8.013);
        f.beam(fire, at(43, 18), at(34, 34), 4.982, 6.111);
      }
      for (const [j, r] of [
        [-30, 35],
        [-21, 39],
        [11, 44],
        [18, 43],
        [32, 37],
      ]) {
        f.rod(cast, 0, j, 0, 2 * r, 6.311, 1.614 * r);
        f.rod(j === 18 ? scarlet : brass, 0, j + 2.781, 0, 2 * r + 2.4, 1.714, 1.614 * r + 1.584);
      }
      // Open firebox. The orange heat under the bars is a separate
      // light-emitting material inside a broad cast-iron surround.
      disc(f, coal, -14, -4, 29, 20, 6);
      f.hoop(brass, -14, -4, 34, 17, 2.547);
      f.hoop(dark, -14, -4, 35, 14.429, 1.799);
      disc(f, fire, -14, -4, 35, 13, 1.4);
      for (let i = -2; i <= 2; i++) {
        const x = -14 + 5 * i;
        f.rock(hot, x, -9, 36, 4.211, 10 + 4 * cos(3 * i), 2);
        f.box(coal, x, -4, 37, 2.49, 30 - 3 * Math.abs(i), 2.71);
      }
      for (const j of [0, 1]) {
        const x = 19 + 20 * j,
          y = 27 - j * 14;
        f.rod(coal, x, y + 17, -6, 22, 58, 21);
        f.turn(
          cast,
          x,
          y + 30,
          -6,
          [
            [0, 10],
            [10, 13],
            [21, 14],
            [25, 15],
            [26, 10],
            [20, 10],
          ],
          1,
          10,
        );
        for (const a of [4, 13, 34, 43, 54])
          f.rod(a === 43 ? scarlet : brass, x, y + a, -6, a < 14 ? 25 : 29, 3.011, a < 14 ? 23.5 : 28);
        f.rod(fire, x, y + 55.137, -6, 21, 1.1, 21);
        for (let n = 0; n < 7; n++) {
          const a = (pi * n) / 6;
          f.rod(bronze, x + 11.5 * cos(a), y + 48.44, -6 + 11.781 * sin(a), 1.341, 8.9, 1.587);
          f.rock(dark, x + 9 * cos(a), y + 24, -6 + 9.42 * sin(a), 2.45, 13, 3.44);
        }
      }
      // Copper feed pipe curves around the housing.
      f.sweep(
        gold,
        [
          [11, 34, 9, 3.33],
          [25, 45, 12, 3.73],
          [47, 40, 14, 4.527],
          [52, 19, 13, 4.112],
          [49, -6, 16, 3.66],
          [31, -12, 16, 3.66],
        ],
        10,
      );
      for (let j = 0; j < 3; j++) f.rod(steel, 51, 18 - 6 * j, 13, 11, 2.089, 11);
      gear(f, 23, 1, 26, 18, fire, 11, steel);
      for (const s of sides) {
        f.rock(cast, 22 * s, -30, 0, 38, 27, 44);
        f.box(bronze, 22 * s, -31, 20, 31, 6, 6);
        bolt(f, 27 * s, -33, 22, 4.375);
      }
      f.rock(red, -34, 14, 0, 44, 37, 64);
      f.beam(brass, [-49, 21, 19], [-24, 26, 22], 4.089);
    });
    const head = piece(body, -23, 36, 5, (f) => {
      f.rock(coal, 0, 0, 0, 49, 46, 45);
      f.rod(bronze, 0, 4, 0, 43, 15, 47);
      f.rock(cast, 0, 12, 0, 48, 37, 42);
      f.rock(red, -4, 17, 0, 38, 27, 46);
      f.rod(brass, -3, 9, 0, 49, 4.67, 49);
      f.rock(dark, -17, 0, 6, 33, 23, 42);
      f.rock(hot, -19, 2, 13, 28, 6, 30);
      f.box(brass, -25, 7, 17, 25, 3.439, 11, 0, 0, 0.166);
      f.rock(cast, -17, -10, 7, 37, 19, 36);
      for (let j = 0; j < 5; j++) f.box(fire, -32 + j * 5, -11, 17 + 2.01 * j, 2.3, 8.5, 4.93, 0, 0, 0.27);
      gear(f, 7, 0, 21, 9.781, fire);
      for (const k of sides) {
        f.sweep(
          brass,
          [
            [4, 0, k * 17, 4.428],
            [17, 8, k * 28, 6.6],
            [26, 27, k * 26, 4.812],
            [24, 37, k * 21, 0.229],
          ],
          7,
        );
        f.tip(steel, -6, 29, k * 7, 8.429, 13.312, 9, 0, 0, 0.192);
      }
    });
    const arms = [strut(13, cast, brass, fire), strut(12, red, steel, fire)];
    const elbow = piece(root, 0, 0, 31, (f) => {
      f.rock(red, 0, 0, 0, 39, 41, 36);
      gear(f, 0, 0, 13, 14, fire, 10);
      for (let j = -1; j <= 1; j++) f.tip(steel, 14, j * 8, 0, 8, 19, 8, 0, 0, -1.047);
    });
    const weapon = piece(root, 0, 0, 36, (f) => {
      f.rod(bronze, 0, 18, 0, 9, 92, 9);
      for (const j of [-23, -16, 19, 43, 76]) f.rod(gold, 0, j, 0, 14, 4.314, 14);
      f.box(cast, 0, 59, 0, 46, 27, 25);
      for (const s of sides) {
        f.box(brass, s * 22, 59, 0, 4.671, 30.411, 28.7);
        f.box(coal, s * 28, 59, 0, 8.287, 34, 30);
        f.box(s < 0 ? fire : scarlet, s * 32.761, 59, 0, 3.664, 31.325, 26);
        f.box(gold, s * 13, 59, 0, 3.742, 30, 28);
      }
      for (const s of sides) {
        for (let j = 0; j < 4; j++) {
          f.box(steel, 28 * s, 46 + j * 8.53, 15.44, 5.11, 3.41, 1.8);
          f.box(bronze, 18 * s, 46 + j * 8, 13.64, 4.891, 2.8, 1.39);
        }
        f.box(brass, 15 * s, 44, 14.9, 7.74, 3.1, 1.75);
        f.box(brass, 15 * s, 74, 14.9, 7.74, 3.1, 1.75);
      }
      gear(f, 0, 59, 13, 10.581, hot, 8);
      f.box(dark, 0, 59, 20, 16.68, 12.669, 1.211);
      for (const [x, rot] of [
        [-5.3, 0.397],
        [-1.7, -0.397],
        [2.68, 0],
        [6.33, 0],
      ])
        f.box(hot, x, 59, 21, 1.491, 9.364, 1.618, 0, 0, rot);
      f.rock(dark, 0, 0, 0, 32, 29, 32);
      for (let i = -1; i <= 1; i++) f.box(steel, 0, i * 6, 11.091, 23, 5.515, 6.236);
      f.rod(scarlet, 0, -24.157, 0, 16, 4.265, 16);
    });
    const clampArm = piece(body, -24, 13, -20, (f) => {
      f.beam(steel, [0, 0, 0], [-27, -30, 0], 19, 18);
      f.rock(red, -27, -33, 0, 22, 23, 25);
      f.beam(cast, [-27, -33, 0], [-53, -37, 0], 15.7);
      for (const s of sides)
        f.sweep(
          brass,
          [
            [-53, -37, 0, 5.824],
            [-63, -37 + 12 * s, 0, 5.992],
            [-72, -37 + 16 * s, 0, 4.2],
            [-82, -37 + 8 * s, 0, 0.773],
          ],
          7,
        );
    });
    const legs = [leg(-9, -39, -1, 14, 38, cast, 1), leg(12, 34, 1, 14.552, 38, cast, 1)];
    return ({ wind, hit, ouch, fall, breath }) => {
      const x = 9 + 9 * wind - 15 * hit + 9 * ouch + 6 * fall,
        y = 95 + 2 * breath + 5 * wind - 9 * hit - 6 * ouch - 37 * fall;
      body.position.set(x, y, 0);
      body.rotation.z = -0.091 * wind + 0.084 * hit - 0.11 * ouch + 0.24 * fall;
      head.rotation.z = -0.113 * wind + 0.217 * hit - 0.18 * ouch + 0.23 * fall;
      clampArm.rotation.z = 0.229 * wind - 0.129 * hit - 0.23 * fall;
      const ex = x + 34 - 20 * wind - 28 * hit,
        ey = y - 2 + 19 * wind - 21 * hit;
      const wx = x - 34 + 12 * wind - 23 * hit - 2 * fall,
        wy = y + 9 + 25 * wind - 19 * hit - 3 * fall;
      arms[0](x + 11, y + 18, ex, ey, 31);
      arms[1](ex, ey, wx, wy, 33);
      elbow.position.set(ex, ey, 31);
      weapon.position.set(wx, wy, 36);
      weapon.rotation.z = 0.768 - 1.187 * wind + 1.462 * hit - 0.323 * ouch + 1.043 * fall + 0.027 * breath;
      legs[0](x - 19, y - 21, -9 * hit, 6 * wind);
      legs[1](x + 19, y - 21, 8 * fall);
    };
  }
  function orrery() {
    const sky = M(0x4562ab),
      night = M(0x2b294e),
      plum = M(0x65479b);
    const violet = L(0xdba2ff),
      ice = L(0x97ecff);
    const body = piece(root, 0, 0, 0, (f) => {
      f.rock(night, 0, -3, 0, 82, 86, 51);
      f.orb(plum, -1, 0, 3, 67, 62, 54);
      for (const s of sides) {
        f.sweep(
          bronze,
          [
            [s * 7, 37, -5, 5.11],
            [s * 31, 25, 0, 7.094],
            [s * 34, 0, 0, 8.49],
            [s * 28, -24, 0, 6.238],
            [s * 6, -49, -4, 4],
          ],
          9,
        );
        for (let j = 0; j < 3; j++) {
          f.rock(
            j % 2 ? sky : plum,
            s * (7 + j * 7),
            -41 + j * 4,
            -3,
            17,
            58,
            23,
            0,
            0,
            s * (0.17 + j * 0.153),
          );
          f.beam(gold, [s * (7 + j * 8), -31 + j * 4, 11], [s * (12 + j * 11), -66 + j * 7, 3], 2.133);
        }
        f.rock(silver, s * 10, 45, -7, 13, 41, 14, 0, 0, -s * 0.647);
        f.tip(gold, s * 25, 58, -6, 13, 37, 11, 0, 0, -s * 0.324);
      }
      f.rock(brass, 0, -53, 11, 22, 48, 16);
      f.rock(ice, 0, -53, 18, 11, 34, 7);
      f.rock(rim, 0, 44, 0, 29, 49, 18);
      f.rock(violet, 0, 45, 8, 15, 31, 11);
      f.hoop(brass, 0, 0, -9, 52.41, 4, 0, 0, 0, 46);
      f.hoop(rim, 0, 0, -6, 48.92, 1.268, 0, 0, 0, 42);
      for (let j = 0; j < 24; j++) {
        const a = (tau * j) / 24;
        f.box(j % 3 ? gold : ice, 52 * sin(a), 52 * cos(a), -3, 2.583, j % 3 ? 6 : 13, 3.462, 0, 0, -a);
        if (j % 6 === 0) f.rock(plum, 56 * sin(a), 56 * cos(a), -1, 14, 14, 11);
      }
    });
    const iris = piece(body, -5, 0, 28, (f) => {
      gear(f, 0, 0, 0, 27, violet, 16, silver);
      f.hoop(rim, 0, 0, 4, 25.492, 2.182, 0, 0, 0, 32);
      disc(f, plum, 0, 0, 6, 12.744);
      f.rock(ice, -3, 0, 10, 21.411, 22, 11);
      f.rock(dark, -6, 0, 15, 5.5, 15.635, 5.209);
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        f.rock(j % 2 ? violet : rim, sin(a) * 17, cos(a) * 17, 7, 4.715, 8.628, 4.593, 0, 0, -a);
      }
    });
    const orbit = piece(body, 0, 0, -15, (f) => {
      f.hoop(silver, 0, 0, 0, 70.57, 1.533, 0, 0, 0, 44);
      f.hoop(brass, 0, 0, 0, 74.63, 0.947, 0, 0, 0, 48);
      for (let i = 0; i < 6; i++) {
        const a = (i * pi) / 3,
          x = 72 * sin(a),
          y = 72 * cos(a);
        f.rock(i % 2 ? gold : sky, x, y, 0, 15, 21, 14, 0, 0, -a);
        f.rock(ice, x, y, 6, 6, 13, 6, 0, 0, -a);
      }
    });
    const second = piece(body, 0, 0, -12, (f) => {
      f.hoop(gold, 0, 0, 0, 61.79, 2.157, 0, 0, 0, 44);
      for (let j = 0; j < 4; j++) {
        const a = (pi * (j + 0.5)) / 2;
        const x = 61.88 * sin(a),
          y = 61.88 * cos(a);
        f.hoop(brass, x, y, 0, 11.862, 1.282, 0, 0, 0, 15);
        f.rock(violet, x, y, 0, 7, 19, 7, 0, 0, -a);
      }
    });
    const fans = [];
    for (const s of sides)
      for (let j = 0; j < 3; j++) {
        // Three independent engraved shutters on each side, each opening
        // from the hub like an old folding astrolabe.
        const g = piece(body, s * (30 + j * 5), 17 - j * 17, -2 + j * 6, (f) => {
          const l = 64 - j * 8;
          f.beam(steel, [0, 0, 0], [s * l, l * 0.103, 0], 9, 7);
          f.beam(bronze, [s * l, 0, 0], [s * (l + 17), 15, 0], 4.387);
          f.rock(j % 2 ? plum : sky, 0.67 * s * l, 3, 1, l, 24, 16, 0, 0, s * 0.139);
          f.sweep(
            gold,
            [
              [s * 6, 1, 7, 1.762],
              [s * l * 0.563, 12, 6, 2.74],
              [s * l, 8, 5, 2.256],
              [s * (l + 17), 15, 0, 0.1],
            ],
            6,
          );
          f.sweep(
            silver,
            [
              [s * 12, -2, 7, 1.723],
              [s * l * 0.583, -6, 5, 1.667],
              [s * (l + 6), 0, 2, 0.231],
            ],
            6,
          );
          f.rock(ice, s * l * 0.647, 4, 8, l * 0.411, 5.792, 5, 0, 0, s * 0.125);
          for (let k = 0; k < 4; k++) {
            const x = s * l * (0.353 + 0.174 * k);
            f.box(rim, x, -1 + k * 1.417, 9.13, 1.832, 7.359, 1.537, 0, 0, s * 0.73);
            f.rock(gold, x + s * 3, 7 + k * 1.15, 7.3, 3.22, 3.22, 2.964);
          }
          gear(f, 0, 0, 0, 9, j === 1 ? violet : ice, 7);
          if (j === 2) {
            chain(f, [s * 28, -6, 0], [s * 32, -26, 0], 5);
            f.rock(rim, s * 33, -32, 0, 13, 21, 10);
            f.rock(ice, s * 33, -32, 4, 5, 13, 4);
          }
        });
        fans.push({ g, s, j });
      }
    const base = piece(root, 0, 0, 0, (f) => {
      f.rod(night, 0, 4, 0, 51, 6, 46);
      f.rod(brass, 0, 7, 0, 44, 4.1, 39);
      f.rod(violet, 0, 9.463, 0, 41, 1.9, 36);
      f.tip(sky, 0, 19, 0, 39, 18, 31);
      f.tip(brass, 0, 26, 0, 22, 20, 17);
      f.rock(ice, 0, 34, 0, 12, 22, 12);
      for (let j = 0; j < 12; j++) {
        const a = (pi * j) / 11;
        f.beam(gold, [18.3 * cos(a), 9, 17.6 * sin(a)], [7 * cos(a), 22, 7 * sin(a)], 2.26);
      }
      for (const k of sides) f.tip(silver, k * 17, 15, 0, 9, 23, 8, 0, 0, -k * 0.453);
    });
    return ({ wind, hit, ouch, fall, breath, phase }) => {
      const t = sin(phase);
      body.position.set(
        4 + 7 * wind - 17 * hit + 13 * ouch + 6 * fall,
        113 + 4 * breath + 7 * wind - 6 * hit - 23 * fall,
        0,
      );
      body.rotation.z = 0.056 * t - 0.121 * wind + 0.152 * hit - 0.142 * ouch + 0.361 * fall;
      iris.rotation.z = -t * 0.198 + 0.46 * wind - 1.458 * hit - 0.251 * ouch + 0.526 * fall;
      orbit.rotation.set(
        0.251 + 0.237 * t + 0.879 * hit,
        -0.291 + wind * 0.477 - 0.567 * fall,
        phase * 0.333 + 1.842 * hit,
      );
      second.rotation.set(0.697 + 0.107 * t - 0.363 * hit, -0.61 - 0.549 * wind, -phase * 0.5 - 0.761 * hit);
      base.rotation.y = 0.391 * t;
      for (const { g, s, j } of fans)
        g.rotation.z =
          s * ((1 - j) * 0.573 + 0.072 * t + 0.263 * wind - 0.302 * hit - 0.19 * ouch - 0.687 * fall);
    };
  }
  function crab() {
    const beam = L(0x9efbff),
      flare = L(0xffe69e),
      coral = M(0xbb4930),
      teal = M(0x196e7a);
    const shell = piece(root, 0, 0, 0, (f) => {
      f.orb(dark, 0, -5, 0, 115, 48, 59);
      f.rock(teal, 2, 9, 0, 117, 71, 77);
      f.rock(jade, 16, 21, 0, 94, 56, 66);
      f.rock(coral, -29, 4, 0, 69, 47, 66);
      for (const s of sides) {
        for (let j = 0; j < 5; j++) {
          const x = -39 + j * 18;
          f.rock(j % 2 ? teal : jade, x, 6, s * 26, 33, 42, 31, 0, 0, -0.42);
          f.sweep(
            brass,
            [
              [x - 1, 23, s * 24, 3.422],
              [x, 9, s * 39, 2.76],
              [x + 5, -7, s * 37, 2.39],
              [x + 14, -12, s * 24, 1.68],
            ],
            7,
          );
          f.tip(coral, x + 5, 28, s * 25, 12, 26, 11, 0, 0, -0.461);
          bolt(f, x + 6, 5, s * 39, 2.761);
        }
        f.beam(brass, [-34, 11, s * 7], [-46, 28, s * 18], 7.596);
        f.orb(coal, -46, 27, s * 18, 21, 20, 20);
        f.orb(beam, -52, 29, s * 18 + 4, 11, 12, 11);
        f.hoop(gold, -48, 29, s * 21, 8.32, 1.773);
        f.beam(rim, [-57, 32, s * 22], [-39, 38, s * 20], 3.531);
        f.sweep(
          scarlet,
          [
            [-40, 0, s * 12, 5],
            [-62, -3, s * 21, 4.897],
            [-68, -11, s * 13, 3.34],
            [-59, -19, s * 6, 0.312],
          ],
          8,
        );
      }
      gear(f, -14, 3, 36, 15.31, beam, 11);
      chain(f, [-3, -7, 35], [7, -29, 37], 6);
      chain(f, [7, -29, 37], [40, -5, 27], 9);
      bell(f, 7, -39, 37, 1.286);
      for (let j = 0; j < 3; j++) {
        const x = 36 + j * 16;
        f.sweep(
          j % 2 ? coral : scarlet,
          [
            [x - 8, 10, -10, 4.711],
            [x - 4, 34, -11, 4.322],
            [x + 6, 45, -12, 2.88],
            [x + 4, 58 + 6 * j, -9, 1.462],
          ],
          7,
        );
        f.sweep(
          coral,
          [
            [x - 4, 37, -11, 3.283],
            [x - 13, 42, -11, 2.432],
            [x - 16, 61, -11, 0.627],
          ],
          6,
        );
      }
    });
    const lamp = piece(shell, 12, 33, 0, (f) => {
      f.rod(dark, 0, 2, 0, 61, 9.11, 53);
      f.turn(
        silver,
        0,
        0,
        0,
        [
          [4, 24],
          [43, 17.675],
          [64, 12],
          [69, 15],
        ],
        1,
        14,
      );
      f.turn(
        coral,
        0,
        0,
        0,
        [
          [18, 22.431],
          [27, 21.11],
          [36, 19.81],
        ],
        1,
        14,
      );
      for (let j = 0; j < 8; j++) {
        const a = (j * pi) / 4;
        f.beam(brass, [24 * sin(a), 7, 24 * cos(a)], [14 * sin(a), 64, 14 * cos(a)], 2.53);
        f.beam(steel, [26 * sin(a), 56, 26 * cos(a)], [26 * sin(a), 74, 26 * cos(a)], 1.725);
        f.beam(brass, [14 * sin(a), 68, 14 * cos(a)], [14 * sin(a), 93, 14 * cos(a)], 2.507);
      }
      for (const [y, r] of [
        [8, 25],
        [17, 23],
        [37, 21],
        [56, 29],
        [62, 26],
        [92, 23],
      ])
        f.rod(y === 56 ? coal : brass, 0, y, 0, r * 2, 3.967, r * 2);
      f.hoop(gold, 0, 74, 0, 26, 1.62, pi / 2, 0, 0, 20);
      f.rod(dark, 0, 94, 0, 49, 3.48, 49);
      f.tip(teal, 0, 102, 0, 48, 15.456, 48);
      f.rod(brass, 0, 110, 0, 3.716, 24.23, 3.716);
      f.rock(rim, 0, 121, 0, 8, 8, 8);
      f.face(coral, [
        [0, 121, 0],
        [24, 117, 0],
        [39, 121, 0],
        [25, 110, 0],
      ]);
      f.face(gold, [
        [0, 121, 0],
        [25, 110, 0],
        [0, 114, 0],
      ]);
      f.orb(flare, 0, 81, 0, 23.196, 29, 23.76);
      f.rock(dark, -8, 45, 14, 10, 15, 10);
      f.rock(beam, -9, 45, 16, 6.24, 10, 8);
      f.hoop(brass, -9, 45, 18.67, 5.312, 1.2, 0, 0, 0, 12);
      for (let j = 0; j < 4; j++) {
        f.rod(bronze, 0, 19.2 + j * 5, 0, 45.5 - j * 1.55, 1.17, 45.5 - j * 1.55);
        f.rod(steel, 0, 38.4 + j * 4.23, 0, 40.3 - j * 1.92, 0.964, 40.3 - j * 1.92);
      }
      for (let j = 0; j < 6; j++) {
        const a = (pi * j) / 5;
        f.beam(gold, [23.6 * cos(a), 95, 23.6 * sin(a)], [0, 110, 0], 1.781);
      }
    });
    const lens = piece(lamp, 0, 81, 0, (f) => {
      f.rock(beam, -3, 0, 13, 13, 22, 6);
      f.hoop(rim, -3, 0, 13.522, 9, 1.796);
    });
    function claw(s) {
      const upper = strut(9.946, coral, brass, scarlet),
        arm = strut(8.071, steel, brass, beam);
      const hand = piece(root, 0, 0, s < 0 ? 19 : -7, (f) => {
        f.rock(coral, -7, -1, 0, 47, 37, 30);
        f.sweep(
          scarlet,
          [
            [-7, 6, 0, 13.3],
            [-23, 14, 0, 11.519],
            [-34, 18, 0, 7.9],
            [-47, 12, 0, 2.072],
          ],
          9,
        );
        f.sweep(
          gold,
          [
            [-2, 11, 9, 2.418],
            [-22, 22, 7, 2.442],
            [-35, 23, 4, 2.2],
            [-47, 12, 0, 0.221],
          ],
          6,
        );
        f.tip(rim, -31, 9, 0, 8, 9, 7, 0, 0, pi);
        for (let j = 0; j < 4; j++) {
          const x = -19 - j * 6.19,
            y = 8 + j * 3;
          f.box(coral, x, y + 4, 10 - j, 2.167, 11 - j, 1.846, 0, 0, -0.356);
          f.rock(rim, x + 2, y + 6, 12 - j, 3.771, 3.771, 1.72);
        }
        gear(f, 0, 0, 11, 11.967, beam, 8);
      });
      const jaw = piece(hand, -11, -6, 0, (f) => {
        f.sweep(
          coral,
          [
            [0, 0, 0, 10.124],
            [-13, -5, 0, 9.232],
            [-29, -4, 0, 6.32],
            [-38, 6, 0, 0.482],
          ],
          9,
        );
        for (let j = 0; j < 3; j++) f.tip(brass, -12 - j * 7, 2, 0, 4.61, 9.4 - j * 1.08, 6.62, 0, 0, 0.133);
        f.sweep(
          brass,
          [
            [0, -7, 6, 2.612],
            [-15, -11, 5, 2.213],
            [-30, -8, 4, 1.675],
            [-38, 6, 0, 0.115],
          ],
          6,
        );
        for (let j = 0; j < 3; j++) f.tip(rim, -9 - j * 8, 1, 0, 7, 7.284, 7);
      });
      hand.scale.x = -s;
      return (x, y, wind, hit, ouch, fall, breath) => {
        const near = s < 0,
          z = near ? 19 : -7;
        const elbow = x + s * (58 - 6 * wind - 4 * fall),
          h = y - 11 + 8 * wind + 8 * fall;
        const X = x + s * (near ? 81 - 12 * wind + 13 * hit - 9 * fall : 67 - 5 * hit);
        const Y = y + (near ? 11 : 24) + 18 * wind - 8 * hit + 8 * ouch - 14 * fall + breath * 2;
        upper(x + 41 * s, y + 6, elbow, h, z);
        arm(elbow, h, X, Y, z);
        hand.position.set(X, Y, z);
        hand.rotation.z = -s * (-0.327 - 0.357 * wind + 0.459 * hit + 0.546 * fall);
        jaw.rotation.z = 0.313 + 0.446 * wind - 0.547 * hit + 0.216 * ouch - 0.27 * fall + 0.066 * breath;
      };
    }
    const claws = sides.map(claw);
    const legs = [];
    for (const z of [-24, 22])
      for (const i of [-1, 0, 1]) {
        const x = i * 38 + (z > 0 ? 6 : -6),
          direction = i || Math.sign(z);
        legs.push({ x, step: leg(z, x * 1.833, direction, 8.236, 41, coral, 2) });
      }
    return ({ wind, hit, ouch, fall, breath, phase }) => {
      const x = 8 + 5 * wind - 12 * hit + 5 * ouch,
        y = 73 + breath * 2.317 + 9 * wind - 10 * hit - 28 * fall;
      shell.position.set(x, y, 0);
      shell.rotation.z = -0.083 * wind + 0.085 * hit + 0.137 * fall;
      lamp.rotation.z = 0.036 * breath + 0.044 * wind - 0.071 * hit - 0.136 * ouch - 0.615 * fall;
      lens.rotation.y = sin(phase) * 0.622 - 0.41;
      for (const arm of claws) arm(x, y, wind, hit, ouch, fall, breath);
      for (const l of legs) l.step(x + l.x, y - 11, Math.sign(l.x) * 8 * fall);
    };
  }
  // Each cell is a new joint pose. The anticipation, attack, stagger and
  // fall strips are separate clips sampled by contact time during play.
  const animate = [stag, furnace, orrery, crab][id]();
  function pose(j) {
    const wind = j < 6 ? 0 : j <= 9 ? [0.21, 0.574, 0.913, 1][j - 6] : j === 10 ? 0.41 : 0;
    const hit = j >= 10 && j <= 14 ? [0.351, 1, 0.869, 0.497, 0.163][j - 10] : 0;
    const ouch = j >= 15 && j <= 18 ? [0.573, 1, 0.631, 0.243][j - 15] : 0;
    const fall = j >= 19 ? [0.142, 0.336, 0.661, 0.889, 1][j - 19] : 0;
    animate({ wind, hit, ouch, fall, breath: j < 6 ? sin((j * tau) / 6) : 0, phase: (tau * j) / 6 });
  }
  return { root, pose };
};
