"use strict";
// Three open roofs above the harbor. The collision rim ends just before
// the bronze parapet. Keep the entrance low on the side facing the player.
Art.mirrorCourt = (() => {
  const { T, pi, tau, Form, lit, alloy, tile, random } = Art;
  const { sin, cos, hypot, max, min } = Math;
  const signs = [-1, 1];
  const seal = Art.meridian.floors;
  const air = [
    [0x04141f, 0x115360, 0xf9e7a9, 0x96ffd9, 0x122e39, 0x376b72, 0x10222f, 0x77bac9, 0x254952],
    [0x1c142d, 0x603460, 0xf9b06b, 0xfea865, 0x251220, 0xa25241, 0x31172a, 0xda8463, 0x67404c],
    [0x030928, 0x153971, 0x95dfff, 0xe4efff, 0x191b3b, 0x39417d, 0x181e3b, 0x98c7ee, 0x344561],
  ];
  const brass = alloy(0xc98947),
    gold = alloy(0xf2bc62),
    pearl = alloy(0xcceaf3),
    dark = alloy(0x1e2535),
    iron = alloy(0x364256),
    old = alloy(0x745141),
    copper = alloy(0xa35b38),
    turquoise = alloy(0x277972),
    amber = lit(0xffb34e),
    hot = lit(0xffe7a0);
  const coal = tile(2, 0x413d43),
    black = tile(2, 0x293441),
    snow = tile(2, 0xc6e6f2),
    granite = tile(4, 0x65697c),
    mint = tile(4, 0x5a8588),
    ice = alloy(0x82caf2),
    spruce = tile(0, 0x6f5148),
    slate = tile(3, 0x254864),
    quartz = tile(4, 0xa9b4b9);
  const stone = [mint, coal, granite],
    tint = [turquoise, copper, pearl],
    accent = [gold, brass, pearl],
    plinth = [tile(4, 0x3b555b), tile(4, 0x59404a), tile(4, 0x52637e)];
  const at = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r];
  const offset = (a, r, u, y) => [r * sin(a) + u * cos(a), y, r * cos(a) - u * sin(a)];
  const clock = (a, r, z, y = 0) => [sin(a) * r, cos(a) * r + y, z];
  function frieze(f, k) {
    const pale = lit(seal[k][3]),
      gem = lit(seal[k][2]),
      rim = accent[k],
      masonry = stone[k];
    // The cylindrical wall lies beneath the lip. Give every voussoir a
    // separate cap and weathered keystone rather than a painted railing.
    const drum = new T.CylinderGeometry(10.862, 10.04, 2.31, 96, 1, false);
    f.mesh(drum, plinth[k], 0, -1.277, 0);
    drum.dispose();
    for (const [r, y, pipe, c] of [
      [10.71, -0.392, 0.166, iron],
      [10.63, -0.581, 0.028, rim],
      [10.49, -0.684, 0.074, brass],
      [10.02, -2.236, 0.1, iron],
      [10.446, 0.012, 0.011, rim],
      [10.53, 0.017, 0.028, old],
    ]) {
      f.hoop(c, 0, y, 0, r, pipe, pi / 2, 0, 0, 128);
    }
    for (let i = 0; i < 64; i++) {
      const a = (tau * i) / 64;
      f.box(i % 2 ? masonry : plinth[k], ...at(a, 10.841, -0.146), 1.0711, 0.286, 0.641, 0, a);
      if (i % 4 === 0) continue;
      const [x, y, z] = at(a, 10.93, 0.084);
      f.box(old, x, y, z, 0.431, 0.19, 0.39, 0, a);
      f.box(iron, x, y + 0.114, z, 0.373, 0.071, 0.37, 0, a);
      f.box(rim, x, y + 0.167, z, 0.271, 0.079, 0.277, 0, a);
      f.rock(i % 2 ? brass : pale, x, y + 0.255, z, 0.15, 0.244, 0.154, 0, a);
    }
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        b = a + pi / 8,
        low = cos(a) > 0.271;
      const [x, , z] = at(a, 10.994);
      f.box(black, x, -1.104, z, 0.86, 2.64, 0.78, 0, a);
      f.box(masonry, x, -0.72, z, 0.756, 2.08, 0.831, 0, a);
      f.box(rim, x, 0.347, z, 0.812, 0.089, 0.894, 0, a);
      f.box(plinth[k], x, 0.466, z, 0.76, 0.114, 0.86, 0, a);
      f.rod(iron, x, 0.584, z, 0.58, 0.135, 0.58);
      f.rod(rim, x, 0.71, z, 0.47, 0.127, 0.47);
      if (!low && i !== 8) {
        f.rod(dark, x, 0.755, z, 0.346, 0.086, 0.346);
        f.rod(gem, x, 0.958, z, 0.316, 0.369, 0.316);
        // A pierced lamp cage with a weathervane cap.
        f.rod(gold, x, 0.953, z, 0.365, 0.056, 0.365);
        f.rod(iron, x, 1.14, z, 0.496, 0.128, 0.496);
        f.tip(tint[k], x, 1.382, z, 0.558, 0.421, 0.557);
        f.rock(rim, x, 1.631, z, 0.194, 0.244, 0.194);
        for (let j = 0; j < 5; j++) {
          const t = (tau * j) / 5;
          f.box(brass, x + 0.185 * sin(t), 0.955, z + 0.185 * cos(t), 0.041, 0.453, 0.052, 0, t);
        }
        f.glow(x, 1.012, z, seal[k][2], 1.141, 0.398);
      } else f.rock(rim, x, 0.853, z, 0.213, 0.238, 0.213);
      const front = cos(a + 0.2) > 0.271;
      const h = front ? 0.42 : 0.636;
      if (i === 0 || i === 15 || i === 7 || i === 8) continue;
      const base = at(a, 10.98, 0.095),
        end = at(b, 10.98, 0.095);
      const p = (u, y) => [base[0] + u * (end[0] - base[0]), y, base[2] + u * (end[2] - base[2])];
      f.beam(iron, base, end, 0.093, 0.12);
      f.beam(rim, p(0.024, h), p(0.976, h), 0.062, 0.067);
      f.beam(dark, p(0.024, h - 0.088), p(0.976, h - 0.088), 0.094);
      for (let j = 1; j <= 8; j++) {
        const u = j / 9;
        f.beam(j % 3 ? brass : tint[k], p(u, 0.116), p(u, h - 0.069), 0.051, 0.059);
        f.beam(dark, p(u, 0.121), p(u + 0.109, h - 0.13), 0.034, 0.044);
      }
    }
  }
  function landing(f, k) {
    for (let i = 0; i < 11; i++) {
      f.box(
        i % 2 ? stone[k] : plinth[k],
        0,
        0.077 * i - 0.075,
        -10.78 - 0.323 * i,
        5.343 + 0.116 * i,
        0.157,
        0.342,
      );
      f.box(i % 2 ? iron : brass, 0, 0.077 * i - 0.042, -10.618 - 0.323 * i, 5.347 + 0.116 * i, 0.044, 0.012);
    }
    f.box(black, 0, 0.609, -14.127, 9, 0.38, 2.34);
    for (const d of signs) {
      f.box(plinth[k], d * 3.097, 0.046, -12.33, 0.651, 0.801, 3.237, 0.226);
      f.box(iron, d * 3.097, 0.511, -12.3, 0.731, 0.139, 3.27, 0.226);
      f.box(accent[k], d * 3.098, 0.571, -12.286, 0.735, 0.063, 3.26, 0.226);
      for (const side of signs) {
        const x = d * (3.664 + side * 0.54),
          z = -13.34 + side * 0.4;
        const h = side === 1 ? 2.78 : 2.141;
        f.box(black, x, 0.42, z, 1.09, 1.059, 1.09);
        f.box(stone[k], x, h * 0.5 + 0.47, z, 0.59, h + 0.71, 0.59);
        for (let j = 0; j < 5; j++) {
          f.rod(
            [iron, accent[k], iron, brass, dark][j],
            x,
            1 + j * 0.101,
            z,
            0.914 - j * 0.052,
            0.104,
            0.914 - j * 0.052,
          );
          f.rod(
            [iron, accent[k], iron, brass, dark][j],
            x,
            h + 0.689 + j * 0.068,
            z,
            0.751 + j * 0.046,
            0.077,
            0.751 + j * 0.046,
          );
        }
        f.tip(tint[k], x, h + 1.51, z, 1.031, 1.363, 1.031);
        f.rock(gold, x, h + 2.124, z, 0.176, 0.293, 0.176);
        f.rock(lit(seal[k][3]), x, h + 0.83, z + 0.483, 0.175, 0.296, 0.164);
        f.glow(x, h + 0.83, z + 0.507, seal[k][2], 1.66, 0.484);
        for (const sx of signs) {
          f.rod(iron, x + 0.214 * sx, h * 0.5 + 0.609, z + 0.32, 0.12, h, 0.12);
          f.rod(accent[k], x + 0.214 * sx, h * 0.5 + 0.612, z + 0.373, 0.037, h, 0.037);
        }
      }
      // Staggered landings on the two sides of the mirror carry lamps.
      for (let j = 0; j < 4; j++) {
        const x = d * (2.48 + 0.131 * j),
          y = 0.84 + 0.136 * j,
          z = -11.228 - 0.417 * j;
        f.rod(brass, x, y - 0.4, z, 0.18, 0.801, 0.18);
        f.rod(tint[k], x, y, z, 0.361, 0.108, 0.361);
        f.rock(hot, x, y + 0.132, z, 0.234, 0.361, 0.234);
        f.glow(x, y + 0.206, z, 0xff963c, 0.793, 0.513);
      }
    }
    // The shallow, seaward dock remains low enough to see over in the
    // fixed camera. The hall is sealed for the duration of the duel.
    for (let i = 0; i < 24; i++) {
      const z = 10.261 + 0.341 * i;
      f.box(spruce, 0, -0.237 - i * 0.051, z, 3.241, 0.206, 0.33);
      for (const d of signs) {
        f.rod(brass, d * 1.36, -0.124 - i * 0.051, z, 0.087, 0.043, 0.087);
        if (i % 5 === 3) {
          const x = d * 1.633,
            y = -0.19 - i * 0.051;
          f.rod(iron, x, y - 0.439, z, 0.253, 1.566, 0.253);
          f.rod(accent[k], x, y + 0.31, z, 0.289, 0.174, 0.289);
          f.rock(k === 2 ? pearl : gold, x, y + 0.434, z, 0.216, 0.22, 0.216);
        }
      }
    }
  }

  const hub = 3.49,
    zGate = -13.741;
  // Deer tines from the west meadow, keyed to the first recovered light.
  function hart(f, k) {
    const ivory = alloy(0xe7cd99),
      horn = alloy(0xa6793e);
    for (const s of signs) {
      const trail = (p, w = 0.781, paint = ivory) => {
        f.sweep(
          paint,
          p.map(([x, y, z, r]) => [s * x, hub + y, zGate + z, r * w]),
          8,
        );
      };
      trail(
        [
          [0.073, 2.62, 0.86, 0.141],
          [0.66, 2.53, 0.661, 0.168],
          [1.28, 2.34, 0.498, 0.187],
          [2.027, 2.07, 0.387, 0.179],
          [2.68, 2.16, 0.169, 0.124],
          [3.13, 2.68, 0.165, 0.082],
          [3.331, 3.33, 0.064, 0.031],
          [3.236, 3.912, 0.038, 0.006],
        ],
        1.01,
        horn,
      );
      trail([
        [0.411, 2.57, 0.681, 0.116],
        [1.233, 2.412, 0.551, 0.116],
        [1.859, 2.55, 0.526, 0.103],
        [2.337, 3.068, 0.456, 0.071],
        [2.42, 3.76, 0.435, 0.008],
      ]);
      trail([
        [1.694, 2.572, 0.509, 0.093],
        [1.632, 2.974, 0.53, 0.069],
        [1.781, 3.559, 0.561, 0.013],
      ]);
      trail([
        [0.69, 2.56, 0.677, 0.102],
        [0.876, 2.88, 0.751, 0.091],
        [0.742, 3.181, 0.735, 0.013],
      ]);
      trail([
        [2.75, 2.237, 0.217, 0.113],
        [3.61, 2.43, 0.204, 0.078],
        [3.997, 2.887, 0.18, 0.023],
        [4.012, 3.205, 0.115, 0.009],
      ]);
      trail([
        [3.056, 2.568, 0.183, 0.071],
        [2.923, 3.149, 0.217, 0.054],
        [2.971, 3.462, 0.164, 0.009],
      ]);
      trail(
        [
          [0.139, 2.366, 0.828, 0.146],
          [0.402, 2.48, 0.84, 0.149],
          [0.661, 2.628, 0.891, 0.013],
        ],
        0.94,
        brass,
      );
      trail(
        [
          [0.082, 1.723, 0.894, 0.058],
          [0.27, 2.1, 0.696, 0.103],
          [0.142, 2.356, 0.609, 0.062],
        ],
        1,
        gold,
      );
      f.rock(gold, 0.162 * s, hub + 2.188, zGate + 0.852, 0.27, 0.415, 0.23, 0.27, 0, -0.37 * s);
      f.rock(
        lit(seal[k][3]),
        0.191 * s,
        hub + 2.093,
        zGate + 0.977,
        0.087,
        0.176,
        0.104,
        0.311,
        0,
        -0.577 * s,
      );
      f.rod(brass, s * 2.887, hub + 0.613, zGate + 0.265, 0.026, 3.22, 0.026);
      for (let j = 0; j < 4; j++) {
        const y = hub + 0.374 + 0.521 * j;
        f.rock(j % 2 ? gold : lit(seal[k][2]), s * 2.887, y, zGate + 0.265, 0.117, 0.236, 0.121);
      }
    }
    f.rock(iron, 0, hub + 2.23, zGate + 0.66, 0.525, 0.763, 0.519);
    f.rock(gold, 0, hub + 2.308, zGate + 0.833, 0.309, 0.687, 0.313);
    f.rock(brass, 0, hub + 1.983, zGate + 0.927, 0.268, 0.76, 0.285, -0.382);
    f.rock(dark, 0, hub + 1.681, zGate + 1.043, 0.221, 0.15, 0.201);
    f.rock(lit(0x8fffcb), 0, hub + 2.306, zGate + 1.015, 0.107, 0.246, 0.113);
    f.glow(0, hub + 2.28, zGate + 1.118, 0x4affbc, 0.93, 0.33);
  }
  function lunarium(f) {
    f.hoop(copper, 0, hub, zGate, 3.371, 0.127, 0, 0, 0, 79);
    f.hoop(brass, 0, hub, zGate, 3.521, 0.059, 0, 0, 0, 79);
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      f.box(
        i % 4 ? brass : gold,
        ...clock(a, 3.287, zGate + 0.019, hub),
        i % 4 ? 0.076 : 0.187,
        i % 4 ? 0.539 : 0.728,
        0.239,
        0,
        0,
        -a,
      );
      if (i % 4 === 0)
        f.rock(lit(0xff9e29), ...clock(a, 3.45, zGate + 0.141, hub), 0.141, 0.155, 0.112, 0, 0, -a);
    }
    for (const s of signs) {
      f.hoop(gold, 0, hub, zGate, 2.722, 0.034, 1.215 * s, 0.128, 0.46 * s, 72);
      f.hoop(old, 0, hub, zGate, 2.841, 0.057, 1.229 * s, 0.13, 0.47 * s, 72);
      f.hoop(brass, 0, hub, zGate, 2.773, 0.065, 0.186, 0.971 * s, 0.253 * s, 72);
      f.rod(copper, s * 2.611, hub, zGate, 0.561, 1.549, 0.561, 0, 0, pi / 2);
      f.rod(gold, s * 3.374, hub, zGate, 0.477, 0.162, 0.477, 0, 0, pi / 2);
      f.rock(amber, s * 2.46, hub + 0.691 * s, zGate + 0.541, 0.27, 0.293, 0.265);
    }
    f.rod(iron, 0, hub, zGate - 0.59, 0.113, 6.717, 0.11, 0, 0, pi * 0.132);
    // A crescent cut from layered sheet. Inner and outer arcs meet
    // exactly at the horns rather than leaving the ends of a torus.
    const point = (a, u, d) => {
      const b = tau * 0.737 * (a - 0.5),
        r = 0.886 - (1 - u) * 0.329 * sin(a * pi) ** 1.43;
      return [r * sin(b + 0.537), hub - r * cos(b + 0.537), zGate + 0.792 + d];
    };
    const bound = [];
    for (let j = 0; j < 38; j++) {
      const u = j / 38,
        v = (j + 1) / 38;
      for (const d of [0, -0.093]) {
        const face = [point(u, 1, d), point(v, 1, d)];
        if (v < 1) face.push(point(v, 0, d));
        if (u > 0) face.push(point(u, 0, d));
        f.face(d ? gold : hot, d ? face.reverse() : face);
      }
      f.face(brass, [point(u, 1, 0), point(u, 1, -0.093), point(v, 1, -0.093), point(v, 1, 0)]);
      bound.push([...point(u, 1, 0.021), 0.029]);
    }
    f.sweep(amber, bound, 6);
    f.glow(-0.349, hub - 0.318, zGate + 0.932, 0xff6132, 2.291, 0.628);
  }
  function frostflower(f, k) {
    const circle = (a, r, z = 0) => clock(a, r, zGate + z, hub);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      f.beam(pearl, circle(a, 3.17), circle(a + pi / 4, 3.17), 0.112, 0.208);
      f.beam(iron, circle(a, 3.28, -0.08), circle(a + pi / 4, 3.28, -0.08), 0.139, 0.227);
      f.beam(tint[k], circle(a, 2.343, 0.19), circle(a, 3.71, 0.237), 0.096, 0.111);
      for (const s of signs) {
        const j = circle(a + 0.079 * s, 2.998, 0.163),
          p = circle(a, 3.91, 0.164);
        f.beam(pearl, circle(a, 2.324, 0.282), j, 0.083, 0.167);
        f.beam(pearl, j, p, 0.076, 0.129);
        f.beam(iron, j, circle(a + 0.172 * s, 3.548, 0.126), 0.094, 0.073);
        f.beam(pearl, circle(a + 0.114 * s, 3.174, 0.169), circle(a + 0.124 * s, 3.351, 0.171), 0.054, 0.051);
        f.face(ice, [circle(a, 2.58, -0.111), j, p]);
        f.beam(lit(seal[k][3]), circle(a, 2.644, 0.279), circle(a + 0.044 * s, 3.101, 0.237), 0.019, 0.022);
      }
      f.rock(lit(seal[k][3]), ...circle(a, 3.159, 0.246), 0.139, 0.352, 0.124, 0, 0, -a);
      f.glow(...circle(a, 2.67, 0.21), 0x6fabff, 1.017, 0.52);
      f.rock(ice, ...circle(a + 0.38, 2.78, 0.03), 0.27, 0.704, 0.51, 0, 0.12, -a - 0.38);
    }
  }
  function portal(f, k) {
    const metal = accent[k],
      gem = lit(seal[k][2]),
      round = k === 2 ? 8 : 83;
    for (const [r, w, z, c] of [
      [2.697, 0.23, -0.23, iron],
      [2.351, 0.093, 0.128, metal],
      [2.46, 0.066, 0.211, old],
      [2.68, 0.123, 0.074, tint[k]],
      [2.761, 0.053, 0.217, metal],
      [2.901, 0.06, -0.16, brass],
      [2.293, 0.018, 0.185, gem],
    ])
      f.hoop(c, 0, hub, zGate + z, r, w, 0, 0, 0, round);
    for (let j = 0; j < 64; j++) {
      const a = (j * tau) / 64,
        scale = j % 4 === 0 ? 0.59 : 0.274;
      const r = 2.614 * (k === 2 ? cos(pi / 8) / cos((a % (pi / 4)) - pi / 8) : 1);
      f.box(j % 4 ? old : dark, ...clock(a, r, zGate + 0.083, hub), 0.246, scale, 0.283, 0, 0, -a);
      f.box(
        j % 2 ? metal : gold,
        ...clock(a, r, zGate + 0.251, hub),
        j % 4 ? 0.073 : 0.131,
        scale * 0.735,
        0.093,
        0,
        0,
        -a,
      );
      if (j % 4) continue;
      f.rock(gem, ...clock(a, r, zGate + 0.384, hub), 0.151, 0.271, 0.171, 0.117, 0, -a);
    }
    for (const d of signs) {
      f.rod(dark, d * 1.521, 1.279, zGate, 0.521, 1.179, 0.521);
      f.rod(metal, d * 1.521, 0.981, zGate, 0.728, 0.224, 0.728);
      f.rock(tint[k], d * 1.518, 1.572, zGate + 0.212, 0.626, 0.791, 0.553, 0.23, 0, 0.831 * d);
    }
    if (k === 0) hart(f, k);
    else if (k === 1) lunarium(f);
    else frostflower(f, k);
  }

  function glass(k) {
    const uniforms = {
      ink: { value: new T.Color(seal[k][2]) },
      flare: { value: new T.Color(seal[k][3]) },
      deep: { value: new T.Color(air[k][1]) },
      track: { value: new T.Vector3() },
      fractured: { value: 0 },
      clock: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: `
       varying vec2 local;
       varying vec3 eye;
       void main(){
         local=position.xy/2.33;
         vec4 p=modelMatrix*vec4(position,1.);
         eye=cameraPosition-p.xyz;
         gl_Position=projectionMatrix*viewMatrix*p;
       }
     `,
      fragmentShader: `
      varying vec2 local;
      varying vec3 eye;
      uniform vec3 ink,flare,deep,track;
      uniform float clock,fractured;
      float h2(vec2 p){
        vec3 q=fract(p.xyx*vec3(.153,.109,.159));
        q+=dot(q,q.yxz+34.31);
        return fract((q.x+q.z)*q.y);
      }
      float noise(vec2 v){
        vec2 i=floor(v),p=fract(v);
        p=p*p*(3.-2.*p);
        return mix(mix(h2(i),h2(i+vec2(1,0)),p.x),
                   mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),p.x),p.y);
      }
      float cloud(vec2 p){
        float sum=0.;
        const mat2 rotor=mat2(.693,-.721,.721,.693);
        for(int i=0;i<4;i++){
          sum+=noise(p)*exp2(-float(i)-1.);
          p=rotor*(2.07*p)+.382;
        }
        return sum;
      }
      // The three orbits match the bearings of the found lamps. Each one
      // cuts its own hairline from the edge as it turns its first stroke.
      vec3 split(vec2 p,float light,vec3 dye){
        float vein=abs(p.x+.072*noise(p*17.)-.044+.047*sin(15.3*p.y));
        float q=smoothstep(.013,.071,p.y)*(1.-smoothstep(.69,.914,p.y));
        float width=max(fwidth(vein)*.7,.003);
        float rim=1.-smoothstep(width,2.*width,vein);
        float r=length(p-vec2(0.,.7));
        float halo=exp2(-15.*r);
        float dial=1.-smoothstep(.007,.015,abs(r-.074));
        float gem=1.-smoothstep(.009,.057,r);
        return dye*(dial*.7+(.44+2.4*light)*halo+gem*1.62+rim*q*light*.84);
      }
      void main(){
        float t=.17*clock;
        vec3 e=normalize(eye);
        vec2 p=local;
        float r=length(p),a=atan(p.y,p.x);
        vec2 lens=p+e.xy*.23;
        float v=cloud(lens*2.73+t*.31);
        float veil=cloud(lens*4.52+t*.15+v-.4);
        float filigree=abs(2.*fract(8.*(v+.03*veil)) - 1.);
        vec3 haze=mix(deep,ink,smoothstep(.29,.77,veil));
        float edge=pow(1.-abs(e.z),2.7);
        float ref=pow(max(0.,sin(5.*a+1.2*t+5.*veil)),14.);
        vec3 mirror=haze*(.13+.66*veil*veil)+
           (.47*ref*ref+.25*pow(1.-filigree,6.))*ink*smoothstep(.44,1.03,r);
        float tide=cos(r*41.-13.*v+5.*t);
        mirror+=ink*(.16+veil)*pow(max(0.,tide),17.)*smoothstep(.76,1.,r);
        float fire=.013+.75*pow(r,12.);
        float mote=h2(floor(lens*78.));
        mirror+=flare*(fire+.081*veil+step(.9974,mote)*smoothstep(.31,.9,veil)+.31*edge);
        // The lower orbit faces the harbor. The other two flank it.
        const mat2 turn=mat2(-.5,.8660254,-.8660254,-.5);
        vec2 down=vec2(p.x,-p.y);
        mirror+=split(down,track.y,vec3(1.,.41,.092));
        mirror+=split(turn*down,track.z,vec3(.14,.59,1.));
        mirror+=split(down*turn,track.x,vec3(.058,1.,.58));
        mirror+=flare*fractured*exp2(-12.*abs(r-.35));
        gl_FragColor=vec4(mirror,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
     `,
    });
    const lens = new T.Mesh(new T.CircleGeometry(2.368, k === 2 ? 8 : 90), material);
    lens.name = "Three bearings in the silver";
    lens.position.set(0, hub, zGate + 0.037);
    return lens;
  }
  // Narrow houses sit outside the radius of the duelling floor. Each bay
  // has a roof truss, window reveals, projecting gables and a slate spine.
  function town(f, k) {
    const rng = random(23561 + k),
      cold = lit(seal[k][3]);
    for (let j = 0; j < 32; j++) {
      const a = (tau * (j + 0.31)) / 32;
      if (cos(a) > 0.39 || j === 15 || j === 16) continue;
      const r = 21.592 + 9.2 * rng(),
        width = 2.646 + 1.659 * rng(),
        length = 3.47 + 2.7 * rng();
      const north = max(0, -cos(a));
      const y = -3.95 + north * (3.219 + 5.82 * rng());
      const walls = rng() < 0.52 ? stone[k] : plinth[k],
        roof = k === 2 ? snow : k === 1 ? tile(3, 0x733f3d) : slate;
      const x = sin(a) * r,
        z = cos(a) * r;
      f.box(walls, x, (y - 9.62) * 0.5, z, width, y + 9.62, length, 0, a);
      const front = r - length * 0.5 - 0.04,
        ledge = width * 0.54;
      // Half-timbered gable ends looking onto the water.
      const p = (u, h, d = front) => offset(a, d, u, h);
      const h = y + 0.71 * width;
      f.face(walls, [p(-ledge, y), p(0, h), p(ledge, y)]);
      f.beam(dark, p(-ledge, y), p(ledge, y), 0.142, 0.064);
      f.beam(spruce, p(0, h), p(0, y - 1.773), 0.11, 0.127);
      f.beam(dark, p(0, h, front - 0.267), p(0, h, r + length * 0.53), 0.17, 0.216);
      for (const s of signs) {
        const e = s * ledge;
        f.beam(dark, p(e, y - 0.145, front - 0.133), p(0, h + 0.11, front - 0.133), 0.194, 0.178);
        f.box(roof, ...p(e * 0.5, (h + y) * 0.5, r), ledge * 1.71, 0.182, length + 0.419, 0, a, -s * 0.939);
        f.beam(spruce, p(e * 0.879, y - 0.038), p(e * 0.879, y - 3), 0.091, 0.092);
        f.beam(spruce, p(e * 0.879, y - 1.83), p(0, y - 2.917), 0.088, 0.114);
      }
      for (let u = -1; u <= 1; u++) {
        for (let v = 0; v <= 1; v++) {
          const px = u * width * 0.244,
            py = y - 0.87 - 1.56 * v;
          f.box(iron, ...p(px, py), 0.491, 0.832, 0.168, 0, a);
          if (rng() < 0.228) continue;
          f.box(rng() > 0.217 ? amber : cold, ...p(px, py, front - 0.093), 0.328, 0.57, 0.117, 0, a);
          f.box(iron, ...p(px, py, front - 0.156), 0.05, 0.661, 0.03, 0, a);
        }
      }
      if (j % 3 !== 0) {
        f.box(coal, ...p(-width * 0.27, h + 0.101, r + 1), 0.439, 2.471, 0.541, 0, a);
        f.box(iron, ...p(-width * 0.27, h + 1.381, r + 1), 0.612, 0.231, 0.646, 0, a);
      }
    }
  }

  // A cut basalt airway and copper pressure cage. There is a separate
  // channel for each exhaust, including the small off-axis vents.
  function furnace(f, x, z, y, h, a, r, chutes, i) {
    const soot = tile(4, 0x4a3f45),
      fire = lit(0xff712c);
    const u = y + h,
      cap = u - 0.33;
    const point = (j, level, d, side = 0) => {
      const p = offset(a + j, d, side, level);
      p[0] += x;
      p[2] += z;
      return p;
    };
    f.turn(
      soot,
      x,
      y,
      z,
      [
        [-0.89, 1.017],
        [0.263, 1.091],
        [0.374, 0.911],
        [h * 0.66, 0.667],
        [h - 0.621, 0.747],
        [h - 0.446, 0.791],
        [h - 0.442, 0],
      ],
      1,
      12,
    );
    f.turn(
      copper,
      x,
      u,
      z,
      [
        [-0.812, 0.708],
        [-0.764, 0.818],
        [-0.607, 0.876],
        [-0.548, 0.76],
        [-0.454, 0.779],
        [-0.452, 0.661],
      ],
      1,
      12,
    );
    f.turn(
      iron,
      x,
      u,
      z,
      [
        [-0.439, 0.699],
        [-0.071, 0.784],
        [-0.038, 0.812],
        [0.093, 0.817],
        [0.117, 0.741],
        [0.124, 0.639],
        [-0.191, 0.573],
        [-0.317, 0.349],
      ],
      1,
      12,
    );
    f.rod(fire, x, u - 0.079, z, 1.269, 0.062, 1.269);
    f.hoop(brass, x, u - 0.058, z, 0.798, 0.032, pi * 0.5, 0, 0, 12);
    for (let j = 0; j < 4; j++) {
      const radius = (1.031 - j * 0.103) * 2,
        level = y + 0.218 + ((h - 1.257) * j) / 3;
      f.rod(j % 2 ? dark : copper, x, level, z, radius, 0.127, radius);
    }
    for (let j = 0; j < 6; j++) {
      const theta = (tau * j) / 6;
      f.beam(dark, point(theta, y, 0.937), point(theta, cap - 0.379, 0.706), 0.138, 0.121);
      f.beam(brass, point(theta, cap - 0.577, 0.769), point(theta, u + 0.152, 0.775), 0.086, 0.065);
      f.box(fire, ...point(theta, u - 0.98, 0.739), 0.09, 0.251, 0.039, 0, a + theta);
      if (h > 5) {
        const b = pi / 6 + theta;
        f.beam(iron, point(b, y + 0.422, 0.972), point(b, u - 0.642, 0.716), 0.173, 0.133);
        f.beam(brass, point(b, u - 2.14, 0.891), point(b, u - 0.824, 0.779), 0.067, 0.03);
      }
    }
    if (h > 3.57 && i % 3 !== 1) {
      const mid = u - 0.697;
      f.rod(iron, x, mid, z, 2.287, 0.143, 2.287);
      f.hoop(copper, x, mid + 0.515, z, 1.079, 0.042, pi * 0.5, 0, 0, 12);
      for (let j = 0; j < 12; j++) {
        const t = (tau * j) / 12;
        f.beam(dark, point(t, mid - 0.064, 1.079), point(t, mid + 0.561, 1.079), 0.062, 0.057);
        if (!(j % 2)) f.beam(iron, point(t, mid - 0.146, 1.087), point(t, mid - 0.692, 0.658), 0.085, 0.072);
      }
    }
    if (h > 2.32) {
      const s = i % 2 ? pi * 0.683 : -pi * 0.623;
      f.sweep(
        copper,
        [
          [...point(s, y - 1.2, 1.17), 0.204],
          [...point(s, y + h * 0.47 - 0.141, 1.17), 0.204],
          [...point(s, y + h * 0.47 + 0.027, 1.087), 0.182],
          [...point(s, y + h * 0.47 + 0.083, 0.911), 0.165],
          [...point(s, y + h * 0.47 + 0.091, 0.71), 0.164],
        ],
        9,
      );
      for (let j = 0; j < 3; j++) f.rod(brass, ...point(s, y + h * 0.145 * j, 1.17), 0.454, 0.077, 0.454);
    }
    chutes.push([x, u + 0.012, z, 0.742 + 0.036 * h, 3.11 + 0.48 * h, r()]);
  }

  function quartzSpire(f, x, y, z, height, w, a, r) {
    const l = w * (0.49 + r() * 0.63),
      bend = 0.086 + r() * 0.28;
    const side = 0.946 * sin(a);
    const theta = r() * pi;
    const q = (j, h, m) => {
      const b = theta + (j * pi) / 3;
      return [
        x + m * l * sin(b) + h * height * bend * side,
        y + h * height,
        z + m * l * cos(b) + h * height * bend * cos(a),
      ];
    };
    const point = q(0, 1, 0),
      ring = [],
      low = [],
      base = [];
    for (let j = 0; j < 6; j++) {
      ring.push(q(j, 0.651 + r() * 0.235, 0.676));
      low.push(q(j, 0.217 + r() * 0.136, 0.951));
      base.push(q(j, -0.161, 1.17));
    }
    const jade = [0x387194, 0x5a91bf, 0x88ccdf, 0x2f588d, 0x23366a, 0x39669e];
    const reverse = [0, 1, 3, 2, 5, 4];
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6,
        c = jade[j];
      f.face(c, [base[j], base[k], low[k], low[j]], undefined, [0.157, 0.182, 0.64, 0.53]);
      f.face(c, [low[j], low[k], ring[k], ring[j]], undefined, [0.53, 0.63, 1.16, 0.949]);
      f.face(j % 2 ? pearl : jade[reverse[j]], [ring[j], ring[k], point], undefined, [0.517, 0.837, 1.37]);
      if (j === 0 || j === 2 || j === 5) f.beam(ice, ring[j], point, 0.022, 0.027);
    }
    if (height > 3.48) {
      f.beam(ice, low[1], ring[1], 0.022);
      f.beam(lit(0xcefaff), ring[2], ring[1], 0.018);
    }
  }
  function environment(f, k) {
    const rng = random(915 + k),
      detail = random(48974),
      chutes = [];
    for (let i = 0; i < 58; i++) {
      const a = (i * tau) / 58;
      if (cos(a) > 0.81) continue;
      const r = 15.499 + rng() * 5.079;
      const x = r * sin(a),
        z = r * cos(a),
        size = 0.8 + rng() * 0.58;
      const q = cos(a) > 0.27 ? 0.312 : cos(a) < -0.741 ? 1.52 : 1;
      const y = -4 + (1.69 + rng() * 1.42) * q + (k === 1 ? 0.284 : 0);
      f.rock(
        black,
        x,
        y - 3.342 * size,
        z,
        4.918 * size,
        7.421 * size,
        4.377 * size,
        0.371 * rng(),
        a,
        0.129,
      );
      f.rock(stone[k], x, y - 1.322, z, 3.51 * size, 4.132, 2.959, 0.27, a, 0.09);
      if (k === 0) {
        Art.pine(f, x, z, (2.973 + 3.619 * rng()) * q, i % 7 === 0, detail, y - 0.093, true);
        Art.pine(f, x + 0.95, z + 0.54, (2.434 + 1.93 * rng()) * q, false, detail, y - 0.063, true);
        for (let j = 0; j < 4; j++) {
          const [u, , v] = at(a - 0.052 + j * 0.031, r - 0.74);
          Art.bush(f, u, v, 0.641 + detail() * 0.734, 0.619 + detail() * 0.473, 2, a + detail(), y + 0.147);
        }
      } else if (k === 2) {
        f.rock(snow, x, y + 0.527, z, 3.097, 0.986, 2.427, -0.176, a, -0.141);
        const h = (1.74 + 3.483 * rng()) * q;
        for (let j = 0; j < 5; j++) {
          const [u, , v] = at(a + 0.019 * j - 0.051, r - 1.301);
          f.rock(snow, u, y + 0.349 - 0.026 * j, v, 1.331, 0.949, 0.841, 0.27, j * 0.416, 0.169);
        }
        if (i % 3 === 0) Art.pine(f, x + 0.693, z, h * 1.243, true, detail, y + 0.129, true);
        for (let j = 0; j < 6; j++) {
          const [x, , z] = at(a - 0.06 + 0.026 * j, r - 0.944 + detail());
          quartzSpire(
            f,
            x,
            y - 0.219,
            z,
            max(1.1, h * (0.428 + detail() * 0.913)),
            0.172 + detail() * 0.473,
            a - 0.628 + detail(),
            detail,
          );
        }
      } else if (i % 3 !== 0) {
        const h = max(1.639, (2.913 + 4.611 * rng()) * q);
        furnace(f, x, z, y, h, a, detail, chutes, i);
      }
    }
    // The water must meet a shore even at the low, seaward camera.
    for (let i = 0; i < 124; i++) {
      const a = (tau * i) / 124,
        r = 31 + detail() * 1.73;
      const [x, , z] = at(a, r),
        h = 2.16 + detail() * 2.49;
      f.rock(stone[k], x, -2.27, z, 3.98, h, 5.124, 0.39 * detail(), a, 0.221);
      if (k === 2) f.rock(snow, x, -2.249 + h * 0.325, z, 3.447, h * 0.325, 3.97, 0.196 * detail(), a, 0.12);
      if (i % 4 === 1) f.rock(black, x, -2.611, z, 5.436, 2.781, 9.23, -0.13, a, 0.071);
    }
    return chutes;
  }
  function caldera(k) {
    const dark = air[k][6],
      light = seal[k][2];
    const geo = new T.PlaneGeometry(221, 221);
    const m = new T.ShaderMaterial({
      defines: { HALL: k },
      uniforms: {
        ink: { value: new T.Color(dark) },
        hue: { value: new T.Color(light) },
        skyTint: { value: new T.Color(air[k][8]) },
        phase: { value: 0 },
        foils: { value: Art.maps[1] },
      },
      vertexShader: `varying vec3 eye;
       varying vec3 stage;
       void main(){
         vec4 p=modelMatrix*vec4(position,1.);
         stage=p.xyz;
         eye=cameraPosition-p.xyz;
         gl_Position=projectionMatrix*viewMatrix*p;
       }`,
      fragmentShader: `varying vec3 eye,stage;
        uniform vec3 ink,hue,skyTint;
        uniform float phase;
        uniform sampler2D foils;
        void main(){
          vec2 p=stage.xz;
          float t=phase*.126;
          vec2 chip=abs(fract(p*.047)-.5)*.474+.013;
          vec2 chip2=abs(fract(mat2(.087,-.076,.076,.087)*p)-.5)*.475+.013;
          float slab=texture2D(foils,chip+vec2(0.,.5)).g;
          float grain=texture2D(foils,chip2+vec2(.5,0.)).r;
          float w=sin(6.3*p.y+.71*p.x+5.*slab+1.33*sin(p.x*1.12-.31*t)+4.4*t);
          float v=.5+.5*sin(1.93*p.y+sin(.6*p.x+1.71*t)+1.84*t);
          float shine=pow(v*max(0.,w),4.1);
          float d=length(p);
          #if HALL==0
            vec3 paint=ink*(.9+.4*w+.81*v)+hue*(.004+.085*shine+.035*grain);
            paint+=vec3(.18,.093,.004)*shine*pow(max(.01,cos(.816*p.x+v*.51)),7.);
          #elif HALL==1
            float height=grain*.27+slab*.43+.117*v+.089*w;
            vec3 paint=mix(ink,vec3(.621,.111,.019),smoothstep(.339,.513,height));
            paint+=vec3(.473,.207,.021)*smoothstep(.519,.577,height);
          #else
            float thick=.621*grain+.27*v+.327*slab+.13*sin(.801*p.x+t);
            vec3 paint=mix(ink,skyTint*2.1,smoothstep(.05,.76,thick));
          #endif
          paint*=smoothstep(7.,17.,d);
          gl_FragColor=vec4(mix(paint,skyTint,smoothstep(28.,64.,d)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const surface = new T.Mesh(geo, m);
    surface.name = ["Antler sound", "Kiln outfall", "Below the cloud crown"][k];
    surface.rotation.x = -pi / 2;
    surface.position.y = [-2.189, -2.027, -2.081][k];
    surface.userData.solidGround = true;
    return surface;
  }
  function scene(g) {
    const root = new T.Group(),
      k = g.prism.level;
    root.name = "The roof of returned light";
    const ledger = new Form(),
      village = new Form();
    const road = Art.meridian.plate(k),
      disc = glass(k),
      sea = caldera(k);
    frieze(ledger, k);
    landing(ledger, k);
    portal(ledger, k);
    town(village, k);
    const chutes = environment(village, k);
    const wall = ledger.bake(),
      far = village.bake();
    far.traverse((n) => (n.castShadow = n.receiveShadow = false));
    wall.name = "Silver north arch";
    far.name = "West and east banks";
    road.userData.excludeFromMirror = [sea];
    root.add(road, wall, disc, sea, far);
    root.userData.paving = Art.paving.attach(road);
    root.userData.fresco = disc.material.uniforms;
    root.userData.seaTime = sea.material.uniforms.phase;
    if (chutes.length) {
      const r = random(351);
      const tex = new T.DataTexture(
        Uint8Array.from({ length: 256 * 256 * 2 }, () => Math.floor(r() * 256)),
        256,
        256,
        T.RGFormat,
      );
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.magFilter = tex.minFilter = T.LinearFilter;
      tex.needsUpdate = true;
      const plume = Art.citadel.plumes(chutes, {
        clock: root.userData.seaTime,
        grain: { value: tex },
        fogColor: { value: new T.Color(air[k][8]) },
      });
      plume.material.addEventListener("dispose", () => tex.dispose());
      root.add(plume);
    }
    return root;
  }
  function light(view, add) {
    const k = view.game.prism.level;
    view.planSignature = "mirror/" + k;
    view.scene.fog.color.setHex(air[k][8]);
    view.scene.background.setHex(air[k][8]);
    view.sky.color.set([0xb6d6fa, 0xffded1, 0xcedcfe][k]);
    view.sky.groundColor.set([0x345869, 0x96665e, 0x4b5486][k]);
    view.sky.intensity = 1.47;
    view.rim.color.set(seal[k][2]);
    view.rim.intensity = 1.963;
    view.rim.position.set(-4, 4.966, -6);
    view.sun.position.set(-8, 16, 5.11);
    view.sun.color.set([0xffedd1, 0xffdbad, 0xf1f4ff][k]);
    view.sun.intensity = 2.03;
    add(0, 3.628, -10.243, seal[k][2], 46.713, 8.13);
    for (const s of signs) {
      add(7.916 * s, 2.84, -6.167, k === 1 ? 0x6dbbd4 : 0xff9456, 22.51, 6.93);
      add(7.929 * s, 2.42, 6.041, seal[k][2], 21.181, 7.43);
    }
  }
  function backdrop(g) {
    const k = g.prism.level,
      sky = Art.fjord(air[k]);
    sky.add(Art.citadel.create(sky, k === 1 ? 1 : k === 0 ? 4 : 2, 35));
    sky.userData.advance(0, k === 1 ? 0 : 2);
    return sky;
  }
  function advance(view, t) {
    const p = view.game.prism,
      k = p.level;
    const { fresco: h, seaTime } = view.court.userData;
    const drift = !view.feedback ? 0 : t;
    h.clock.value = drift;
    h.fractured.value = 1 - max(0, p.owner.hp) / p.owner.max;
    seaTime.value = drift;
    for (const a of p.stations)
      h.track.value.setComponent(a.index, a.used ? min(1, (p.age - a.time) * 4) : 0);
  }
  return { scene, backdrop, light, advance };
})();
