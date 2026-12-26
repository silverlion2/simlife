"use strict";
// Scale model of the eastern wharf. The same lines plan is used in the
// outfitting studio and at anchor, with the pier facing the port side.
(() => {
  const { T, pi, tau, Form, alloy, tile, lit } = Art;
  const charcoal = tile(0, 0x413438),
    keel = tile(0, 0x533621),
    wood = tile(0, 0xb47748),
    maple = tile(0, 0xf1ce95);
  const rope = 0x6b513b,
    wire = 0x44393b;
  const pitch = alloy(0x292832),
    gunmetal = alloy(0x555461),
    brass = alloy(0xbb8242),
    gild = alloy(0xffca66);
  const ivory = tile(1, 0xffedcc),
    gold = alloy(0xffce61);
  const colors = [0xb72e1d, 0x137a80, 0xeddfb7, 0x713b87];
  const accents = [0x571924, 0x103650, 0x204578, 0x2c2148];
  function lines(rank) {
    const L = 2.63 + rank * 0.514,
      W = 1.066 + 0.121 * rank;
    // Longitudinal station, beam, freeboard. Narrow stem and cut transom.
    const form = [
      [-0.93, 0.641, 1.38],
      [-0.824, 0.831, 1.28],
      [-0.59, 0.935, 1.037],
      [-0.38, 0.988, 0.917],
      [-0.132, 1, 0.89],
      [0.23, 0.98, 0.891],
      [0.45, 0.93, 0.938],
      [0.63, 0.782, 1.01],
      [0.812, 0.485, 1.23],
      [0.93, 0.247, 1.46],
      [1, 0.012, 1.694],
    ];
    return { L, W, stations: form.map(([z, w, y]) => [z * L, w * W, y]) };
  }
  function hull(f, d) {
    const { L, W, stations, trim, color, rank } = d;
    const chine = (s, t, [z, x, y]) => {
      const run = 0.958 + 0.042 * t;
      const width = [0.108, 0.465, 0.694, 0.917, 1.022, 1.05, 1.036, 1.014, 0.982, 0.965, 0.961];
      const i = Math.min(9, Math.floor(t * 10)),
        k = t * 10 - i;
      return [s * x * (width[i] + (width[i + 1] - width[i]) * k), -1.04 + (y + 1.04) * t, z * run];
    };
    const paints = [pitch, keel, charcoal, keel, brass, charcoal, trim, color, brass, wood, keel, trim, gild];
    const levels = [0, 0.12, 0.25, 0.36, 0.461, 0.508, 0.62, 0.721, 0.79, 0.818, 0.906, 0.93, 0.972, 1];
    for (let j = 0; j < stations.length - 1; j++) {
      const a = stations[j],
        b = stations[j + 1];
      // Lay planks across the camber and add stringers in relief.
      for (const s of [-1, 1]) {
        const edge = (p, t) => chine(s, t, p);
        for (let k = 0; k < paints.length; k++) {
          const v = levels[k],
            u = levels[k + 1];
          f.face(paints[k], [edge(a, v), edge(b, v), edge(b, u), edge(a, u)]);
          if ([4, 8, 10, 12].includes(k))
            f.beam(
              k === 4 ? brass : k === 10 ? keel : gild,
              edge(a, u),
              edge(b, u),
              k === 12 ? 0.065 : 0.047,
              0.067,
            );
        }
        for (let k = 0; k < 4; k++) {
          const p = (station, w) => [s * w * station[1] * 0.955, station[2] - 0.018, station[0]];
          f.face(k % 2 ? maple : wood, [p(a, k / 4), p(a, (k + 1) / 4), p(b, (k + 1) / 4), p(b, k / 4)]);
        }
        if (j < 3 || j >= 6) {
          const top = (o, dy) => [s * o[1] * 0.95, o[2] + dy, o[0]];
          f.beam(keel, top(a, 0), top(a, 0.36), 0.088);
          f.beam(brass, top(a, 0.158), top(b, 0.158), 0.047);
          f.beam(wood, top(a, 0.34), top(b, 0.34), 0.076);
          f.orb(gild, ...top(a, 0.37), 0.116, 0.114, 0.113);
        }
        if (j < 8) {
          const p = edge(a, 0.512),
            q = edge(a, 0.991);
          f.beam(brass, p, q, 0.068, 0.041);
          f.rock(gild, ...edge(a, 0.853), 0.14, 0.14, 0.14);
        }
      }
    }
    const back = stations[0];
    for (let k = 0; k < paints.length; k++) {
      const a = levels[k],
        b = levels[k + 1];
      f.face(paints[k], [chine(1, a, back), chine(-1, a, back), chine(-1, b, back), chine(1, b, back)]);
    }
    f.box(keel, 0, -0.09, -0.92 * L, 0.173, 1.84, 0.68, 0.156);
    f.box(brass, 0, 0.371, -0.918 * L, 0.209, 0.127, 0.675, 0.156);
    // Bow stem, bowsprit, golden swan figurehead.
    f.beam(keel, [0, -0.81, 0.94 * L], [0, 2.09, L + 0.092], 0.122, 0.19);
    f.beam(wood, [0, 1.19, 0.645 * L], [0, 2.23, L + 1.57], 0.152, 0.146, true);
    f.sweep(gild, [
      [0, 1.42, L, 0.16],
      [0, 1.62, L + 0.32, 0.143],
      [0, 2.03, L + 0.4, 0.077],
      [0, 2.19, L + 0.53, 0.099],
      [0, 2.125, L + 0.74, 0.023],
    ]);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        f.sweep(
          j % 2 ? gold : gild,
          [
            [0, 1.52, L + 0.16, 0.067],
            [s * 0.29, 1.54 + j * 0.084, L + 0.164, 0.09],
            [s * (0.48 + 0.078 * j), 1.5 + 0.118 * j, L + 0.03, 0.009],
          ],
          5,
        );
      f.beam(rope, [0, 2.21, L + 1.52], [s * 0.54, 0.92, L * 0.811], 0.033, 0.045);
    }
    for (let k = 0; k < 3; k++)
      f.beam(
        brass,
        [0, 1.911 + k * 0.107, L + 0.61 + k * 0.312],
        [0, 1.938 + k * 0.107, L + 0.691 + k * 0.312],
        0.198,
        0.202,
        true,
      );
    // Side ports; active hulls acquire visibly heavier batteries.
    for (const s of [-1, 1]) {
      for (let j = 0; j < 2 + rank; j++) {
        const z = (j / (rank + 1) - 0.5) * L * 0.813;
        const x = s * W * (1.015 - (0.074 * Math.abs(z)) / L);
        f.box(keel, x, 0.521, z, 0.122, 0.403, 0.427);
        f.box(0x1e1c26, x + s * 0.074, 0.508, z, 0.048, 0.342, 0.343);
        f.rod(gunmetal, x + s * 0.209, 0.491, z, 0.208, 0.546, 0.208, 0, 0, pi / 2);
        f.rod(brass, x + s * 0.448, 0.491, z, 0.236, 0.058, 0.236, 0, 0, pi / 2);
        f.rod(0x21191c, x + s * 0.483, 0.491, z, 0.145, 0.027, 0.145, 0, 0, pi / 2);
        f.box(trim, x + s * 0.113, 0.791, z, 0.342, 0.054, 0.396, 0, 0, 0.27 * s);
      }
      // Anchor, cathead and stock.
      const z = 0.61 * L,
        x = s * 0.92 * W;
      f.beam(wood, [x * 0.4, 1.11, z], [x + s * 0.464, 1.25, z], 0.123);
      f.hoop(pitch, x + s * 0.212, 1.23, z, 0.142, 0.039, 0, pi / 2);
      f.rod(pitch, x + s * 0.212, 0.73, z, 0.112, 0.891, 0.112);
      f.box(pitch, x + s * 0.212, 0.34, z, 0.12, 0.118, 0.749);
      f.box(wood, x + s * 0.212, 0.963, z, 0.168, 0.123, 0.63);
      for (const k of [-1, 1])
        f.tip(pitch, x + s * 0.212, 0.451, z + 0.354 * k, 0.206, 0.364, 0.272, 0.314 * k);
    }
  }
  function cabin(f, d) {
    const { L, W, trim, color, rank } = d;
    const x = W * 0.699,
      z = -L * 0.739;
    const height = rank === 1 ? 0.515 : 0.816;
    f.box(keel, 0, 1.25 + height * 0.5, z, x * 2, height, 0.457 * L);
    f.box(trim, 0, 1.26, z, x * 2.14, 0.192, 0.49 * L);
    for (const y of [0, height]) {
      f.box(brass, 0, 1.31 + y, z, 2.21 * x, 0.096, 0.515 * L);
      f.box(wood, 0, 1.39 + y, z, 2.23 * x, 0.109, 0.52 * L);
    }
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) * x * 0.261;
      f.box(lit(0xffb34c), u, 1.377 + 0.47 * height, -L * 0.974, 0.198, 0.47 * height, 0.093);
      f.box(brass, u + 0.116, 1.377 + 0.47 * height, -L * 0.989, 0.044, 0.52 * height, 0.155);
    }
    f.box(brass, 0, 1.371 + 0.47 * height, -L * 0.991, 1.91 * x, 0.037, 0.158);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const v = z + (j - 1.5) * L * 0.101;
        f.box(lit(0xffc460), side * x, 1.376 + height * 0.47, v, 0.194, 0.449 * height, 0.079 * L);
        f.rod(gild, side * x * 1.103, 1.357 + height * 0.47, v - 0.051 * L, 0.078, height, 0.078);
      }
      f.box(brass, x * 1.1 * side, 1.411 + height * 0.41, z, 0.061, 0.036, 0.41 * L);
      const top = height + 1.471;
      if (!d.lamp) {
      f.rod(brass, side * x, top + 0.14, -L * 0.956, 0.127, 0.818, 0.127);
      f.orb(lit(0xffdc74), side * x, top + 0.54, -L * 0.956, 0.334, 0.428, 0.334);
      f.tip(gild, side * x, top + 0.815, -L * 0.956, 0.443, 0.282, 0.451);
      f.glow(side * x, top + 0.55, -L * 0.956, 0xff811c, 1.157, 0.74);
      }
      for (let j = 0; j < 7; j++) {
        f.box(brass, side * x, top + 0.098, z + (j - 3) * L * 0.078, 0.057, 0.32, 0.057);
      }
      f.box(color, side * x, top + 0.294, z, 0.098, 0.071, 0.511 * L);
      for (let i = 0; i < 4; i++) {
        f.box(wood, side * x * 0.67, 1.081 + i * 0.098, -L * 0.398 - i * 0.12, 0.416, 0.071, 0.173);
      }
    }
    // Wheel with eight spokes, coaming, capstan and cargo grates.
    f.rod(wood, 0, 1.64 + height, -L * 0.56, 0.12, 0.62, 0.12);
    f.hoop(brass, 0, 1.92 + height, -L * 0.56, 0.292, 0.035);
    for (let i = 0; i < 4; i++)
      f.box(wood, 0, 1.92 + height, -L * 0.56, 0.056, 0.858, 0.068, 0, 0, (i * tau) / 8);
    f.rod(brass, 0, 1.92 + height, -L * 0.56, 0.14, 0.21, 0.14, pi / 2);
    for (const [y, r] of [
      [1.11, 0.22],
      [1.246, 0.26],
      [1.36, 0.12],
    ])
      f.rod(y > 1.2 ? brass : keel, 0, y, L * 0.574, r * 2, 0.154, r * 2);
    f.box(charcoal, 0, 0.927, L * 0.19, 1.24, 0.096, 0.78);
    for (let i = -4; i < 5; i++) f.box(wood, i * 0.139, 0.997, L * 0.19, 0.054, 0.044, 0.78);
    for (let i = -2; i < 3; i++) f.box(wood, 0, 1.006, L * 0.19 + i * 0.161, 1.23, 0.031, 0.062);
  }
  // Appliqué follows the billow on both sides. Coordinates are in the
  // local tangent plane of the fabric, independent of the yard's rotation.
  function blazon(f, crest, mark, paint, trim) {
    const disc = (inner, outer, shade, N = 34) => {
      for (let i = 0; i < N; i++) {
        const a = (tau * i) / N,
          b = (tau * (i + 1)) / N;
        const p = (r, t) => mark(r * Math.sin(t), r * Math.cos(t));
        f.face(shade, [p(inner, a), p(outer, a), p(outer, b), p(inner, b)]);
      }
    };
    if (crest === 1 || crest === 3) {
      const rows = [
        [0.18, 0.89, 0.48],
        [0.02, 0.816, 0.25],
        [-0.131, 0.72, 0.028],
        [-0.31, 0.612, -0.196],
      ];
      for (const s of [-1, 1])
        for (const [y, x, b] of rows) {
          const n = 7;
          const pt = (i, h) => {
            const k = i / n;
            return mark(
              s * (0.09 + x * k),
              y + (b + 0.17 - y) * (k * k * 0.55 + k * 0.45) + h * (1 - k ** 3) * 0.155,
            );
          };
          for (let i = 0; i < n; i++) f.face(paint, [pt(i, 0), pt(i, 1), pt(i + 1, 1), pt(i + 1, 0)]);
        }
      f.face(paint, [mark(0, 0.48), mark(0.167, -0.19), mark(0, -0.81), mark(-0.167, -0.19)]);
      disc(0.192, 0.233, trim, 24);
      if (crest===3) for(const s of [-1,1]){
        f.face(paint,[mark(0,-.84),mark(.566*s,-.486),mark(.434*s,-.432),mark(.04*s,-.603)]);
        f.face(paint,[mark(.569*s,-.542),mark(.592*s,-.302),mark(.329*s,-.406)]);
      }
    } else {
      const sun = crest === 2;
      disc(sun ? 0.013 : 0.26, sun ? 0.35 : 0.316, paint);
      disc(0.394, 0.426, paint);
      const num = sun ? 16 : 8;
      for (let i = 0; i < num; i++) {
        const a = (tau * i) / num;
        const p = (r, w) => mark(Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w);
        const h = i % 2 ? 0.653 : sun ? 0.82 : 0.944;
        const tip = sun ? 0.047 : 0;
        f.face(paint, [p(0.251, 0), p(0.452, -0.117), p(h, tip), p(0.453, 0.129)]);
        if (!sun) f.face(trim, [p(0.327, 0), p(0.47, -0.021), p(h - 0.11, 0)]);
      }
      if (!sun) f.face(paint, [mark(0, 0.24), mark(0.175, 0), mark(0, -0.24), mark(-0.175, 0)]);
    }
  }
  function canvas(f, d, z, y, w, h, tilt, index, fore = false) {
    const { trim, color, flag, crest } = d;
    const angle = 0.739 + tilt,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const badge = index === 0;
    const material = index === 1 ? (crest===3?tile(1,0x526182):ivory) : color;
    const stripe = index === 1 ? color : trim;
    const emblem = flag === 2 ? trim : gold;
    const at = (u, v, t = 0.014) => {
      const width = u * w * (1 - 0.122 * v - 0.046 * Math.sin(v * pi));
      const fold = (0.234 + 0.883 * Math.sin(v * pi)) * (0.71 - 0.13 * u * u) * (0.56 + (0.47 * h) / 2);
      const puff = fold + 0.031 * Math.sin(u * 6 * pi + v * 1.6) * Math.sin(pi * v) + t;
      return [
        width * c + puff * s,
        y + h * v + 0.142 * u * u * (1 - v) + 0.066 * u * v,
        z + puff * c - width * s,
      ];
    };
    const reef = d.rig?.canvas(f,"square",z,y,h,angle);
    const cols = 24,
      rows = 15;
    for (let j = 0; j < rows; j++) {
      const a = j / rows,
        b = (j + 1) / rows;
      for (let i = 0; i < cols; i++) {
        const u = (i * 2) / cols - 1,
          v = ((i + 1) * 2) / cols - 1;
        const border = i === 0 || i === cols - 1 || j === 0;
        const m = border ? stripe : !badge && index === 2 && i % 6 < 2 ? ivory : material;
        f.face(
          m,
          [at(u, a), at(v, a), at(v, b), at(u, b)],
          [
            [i / cols, a],
            [(i + 1) / cols, a],
            [(i + 1) / cols, b],
            [i / cols, b],
          ],
        );
        if (i % 3 === 0) f.beam(badge ? trim : 0xb7986f, at(u, a, 0.023), at(u, b, 0.023), 0.0061);
      }
    }
    for (const k of [-1, 1]) {
      const x0 = k === -1 ? -0.923 : 0.91;
      for (let j = 0; j < rows; j++) {
        const a = j / rows,
          b = (j + 1) / rows;
        f.face(gold, [
          at(x0, a, 0.026),
          at(x0 + 0.013, a, 0.026),
          at(x0 + 0.013, b, 0.026),
          at(x0, b, 0.026),
        ]);
      }
      for (const dy of [0, 0.029]) {
        for (let j = 0; j < cols; j++) {
          const a = (j * 2) / cols - 1,
            b = ((j + 1) * 2) / cols - 1;
          const v = 0.071 + dy;
          f.face(gold, [at(a, v, 0.026), at(b, v, 0.026), at(b, v + 0.008, 0.026), at(a, v + 0.008, 0.026)]);
        }
      }
    }
    if (badge)
      for (const k of [-1, 1]) {
        const ratio = Math.min(h * 0.416, w * 0.519);
        const uv = (x, b) => at(0.047 + (x * ratio) / w, 0.557 + (b * ratio) / h, 0.014 + 0.061 * k);
        blazon(f, crest, uv, emblem, flag === 2 ? gold : trim);
      }
    reef?.();
    const yard = at(0, 1, -0.04);
    const pos = (u) => [u * w * c, yard[1] + 0.071 * u, yard[2] - u * w * s];
    f.beam(wood, pos(-1.07), pos(1.07), 0.091, 0.099, true);
    for (const k of [-1, 1]) {
      f.beam(brass, pos(k * 1.043), pos(k * 1.094), 0.13, 0.14, true);
      f.beam(rope, pos(k * 1.058), [0, y + h + 0.49, z], 0.023, 0.019, true);
      f.beam(wire, at(k, 0), pos(k * 1.02), 0.02, 0.021);
      if (!fore) f.beam(rope, at(k, 0), [k * d.W * 0.95, 1.04, z - 0.58], 0.023, 0.025);
    }
  }
  function mast(f, d, z, height, scale, fore, small) {
    const { W, color, trim, rank } = d;
    const base = small ? 1.87 : 0.853;
    f.sweep(
      wood,
      [
        [0, base, z, 0.161],
        [0, height * 0.671, z, 0.116],
        [0, height - 0.41, z, 0.068],
        [0, height + 0.446, z, 0.054],
      ],
      10,
    );
    for (let i = 0; i < 7; i++) {
      const y = base + 0.136 + (height - base) * 0.151 * i,
        r = 0.361 - 0.028 * i;
      f.rod(i % 2 ? rope : brass, 0, y, z, r, 0.082, r);
    }
    const crow = height * 0.686;
    f.turn(
      keel,
      0,
      crow,
      z,
      [
        [0, 0.16],
        [0.26, 0.471],
        [0.31, 0.481],
        [0.3, 0.349],
      ],
      1,
      12,
    );
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      f.rod(wood, 0.416 * Math.sin(a), crow + 0.47, z + 0.416 * Math.cos(a), 0.051, 0.422, 0.051);
    }
    f.hoop(gild, 0, crow + 0.62, z, 0.43, 0.035, pi / 2);
    for (const s of [-1, 1]) {
      const p = (k, t) => [
        s * ((small ? 0.692 : 0.944) * W * (1 - t) + 0.257 * t),
        base + 0.119 + t * (crow + 0.21 - base),
        z + k * (1 - t) * 0.413,
      ];
      for (const u of [-1, -0.333, 0.333, 1]) f.beam(wire, p(u, 0), p(u, 1), 0.029, 0.028, true);
      for (let k = 0; k < 16; k++)
        f.beam(rope, p(-1, 0.044 + 0.05 * k), p(1, 0.044 + 0.05 * k), 0.021, 0.022);
      f.beam(wire, p(s, 0), [s * 0.058, height - 0.179, z], 0.024);
    }
    const foot = small ? 2.99 : fore ? 2.14 : 2.13;
    const w = 2.344 * scale;
    canvas(f, d, z, foot, w, crow + 0.109 - foot, small ? -0.09 : fore ? 0.17 : 0.044, fore ? 2 : 0, true);
    if (!small || rank === 3)
      canvas(f, d, z, crow + 0.854, w * 0.707, height - crow - 1.09, fore ? -0.069 : 0.051, 1, true);
    // Split pennant. A row of brass rings holds the luff to the mast.
    const loose = d.rig?.canvas(f,"pennant",z,height,0,0);
    const pennant = (u, v) => {
      const k = u * (1 - 0.213 * (1 - Math.abs(v - 0.5) * 2));
      return [
        k * 1.36,
        height + 0.347 + Math.sin(k * 4.7) * 0.116 - v * 0.457,
        z - k * 0.82 + Math.sin(k * 8) * 0.14,
      ];
    };
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 4; j++) {
        f.face(j === 0 || j === 3 ? trim : color, [
          pennant(i / 14, j / 4),
          pennant((i + 1) / 14, j / 4),
          pennant((i + 1) / 14, (j + 1) / 4),
          pennant(i / 14, (j + 1) / 4),
        ]);
      }
    loose?.();
    f.orb(gild, 0, height + 0.453, z, 0.187, 0.21, 0.185);
  }
  function flagship(rank, flag, crest, studio = false, options = {}) {
    const f = new Form();
    const d = {
      ...lines(rank),
      rig: options.rig,
      lamp: options.lamp,
      rank,
      flag,
      crest,
      color: tile(1, options.indigo?0x1c3572:colors[flag], 1.26),
      trim: tile(1, options.indigo?0x0e1b34:accents[flag]),
    };
    const { L, W } = d;
    // Alongside, the hull must stay in the water even when a camera
    // cuts away the sails to follow a fighter on the other vessel.
    const base = options.splitRig ? new Form() : f;
    hull(base, d);
    cabin(base, d);
    const h = 6.23 + rank * 0.714;
    const primary = -0.104 * L;
    mast(f, d, primary, h, 0.835 + rank * 0.07, false, false);
    if (rank >= 2) {
      mast(f, d, 0.476 * L, h * 0.817, 0.734, true, false);
      f.beam(wire, [0, h - 0.16, primary], [0, h * 0.817, L * 0.476], 0.03);
    }
    if (rank === 3) {
      mast(f, d, -0.728 * L, h * 0.746, 0.64, true, true);
      f.beam(wire, [0, h - 0.11, primary], [0, h * 0.746, -L * 0.728], 0.029);
    }
    const front = rank > 1 ? 0.476 * L : primary,
      top = rank > 1 ? h * 0.817 : h;
    f.beam(wire, [0, top - 0.049, front], [0, 2.18, L + 1.483], 0.039);
    f.beam(wire, [0, h - 0.167, primary], [0, 2.1, -L * 0.867], 0.028);
    // A scalloped foresail. Decreasing strips fan out from the clew.
    const release = d.rig?.canvas(f,"jib",front,2.232,top-2.232,0);
    const tip = [0, 2.232, L + 1.328];
    const jib = (u, v) => [
      0.31 * Math.sin(u * pi) * (1 - v) * (0.89 + Math.sin(v * 3)),
      (1 - v) * (top - 0.761 - u * (top - 3.28)) + tip[1] * v,
      (1 - v) * (front + 0.46 + u * 0.36) + tip[2] * v,
    ];
    for (let j = 0; j < 11; j++) {
      const a = j / 11,
        b = (j + 1) / 11;
      for (let i = 0; i < 13; i++) {
        const u = i / 13,
          v = (i + 1) / 13;
        f.face(i === 0 || i === 12 ? d.color : i === 1 ? gold : ivory, [
          jib(u, a),
          jib(v, a),
          jib(v, b),
          jib(u, b),
        ]);
      }
    }
    release?.();
    if (options.proa) Art.crosswind.figure(base,options.proa,L);
    if (options.lamp) Art.crosswind.lantern(base,L,W,options.lamp,rank);
    if (!studio) {
      for (const s of [-1, 1])
        f.sweep(
          rope,
          [
            [-W * 0.969, 1.03, L * 0.46 * s, 0.036],
            [-1.53, 0.571, L * 0.25 * s, 0.033],
            [-2.23, 0.762, s * 0.961, 0.041],
          ],
          6,
        );
    }
    const ship=f.bake();
    d.rig?.hoist(ship);
    if (options.splitRig) {
      const launch = base.bake();
      launch.add(ship);
      launch.userData.topside = ship;
      launch.userData.stations = d.stations;
      return launch;
    }
    return ship;
  }
  function flotilla(saga,options={}) {
    const fleet = new T.Group();
    const lead = flagship(saga.ship, saga.flag, saga.crest,false,options);
    lead.position.set(26.49, -0.031, 0.614);
    fleet.add(lead);
    if (saga.ending) {
      const f = new Form();
      // Six escort vessels and the player's ship, seven lights in all.
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const craft = new Form();
          Art.ship(craft, 0, 0, side, (j + 2) % 3);
          const ship = craft.bake();
          ship.position.set(34.1 + 0.89 * j, 0, side * (3.86 + 7.92 * j));
          ship.scale.setScalar(0.807 + 0.057 * j);
          ship.rotation.y = side * 0.251;
          fleet.add(ship);
        }
      for (let i = 0; i < 7; i++) {
        const z = (i - 3) * 5;
        for (const s of [-1, 1]) {
          const x = 18.52 * s;
          f.rod(wood, x, 2.062, z, 0.102, 3.512, 0.102);
          f.orb(gild, x, 3.86, z, 0.271, 0.312, 0.271);
          f.box(tile(1, colors[saga.flag]), x - 0.653 * s, 2.91, z, 1.209, 1.41, 0.068);
          f.box(tile(1, accents[saga.flag]), x - 0.653 * s, 2.22, z, 1.213, 0.117, 0.085);
          for (let k = 0; k < 4; k++)
            f.rock(gold, x - 0.653 * s, 2.94, z, 0.21, 1.06, 0.112, 0, 0, (k * pi) / 4);
          f.glow(x, 3.82, z, 0xffbf55, 1.8, 0.81);
        }
      }
      fleet.add(f.bake());
    }
    return fleet;
  }
  Object.assign(Art, { flagship, flotilla });
})();
