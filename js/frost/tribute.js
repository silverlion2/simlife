"use strict";
// The lift, valves, stalls and reliquaries all occupy the footprints
// used by Catacomb. They are unchanged by opening a map or moving the
// camera. Only their mechanics and inhabitants move after interaction.
Art.tribute = (() => {
  const { T, tau, pi, Form, tile, lit, alloy } = Art;
  const C = FrostCatacomb;
  const { sin, cos, abs, max, min, exp } = Math;
  const { mount, crest, leaf } = Art.craft;
  const { chain, smooth, cap } = Art.deepfolk;
  const { flare, wash, light, crate, barrel } = Art.canals;
  const signs = [-1, 1];
  const ash = tile(2, 0x37414f),
    stone = tile(2, 0x8b857b),
    marble = tile(2, 0xd3c298);
  const wood = tile(0, 0x7d462d),
    oak = tile(0, 0x462f2a),
    plank = tile(0, 0xb17b48);
  const black = alloy(0x1c212e),
    iron = alloy(0x475265),
    steel = alloy(0x859499),
    copper = alloy(0x9e6041);
  const gold = alloy(0xeabb68),
    bronze = alloy(0xaf7841),
    teal = alloy(0x457c75);
  const warm = 0xffaf53,
    cool = 0x64ffda,
    pale = 0xffefbc,
    blue = 0x68ccff;
  const sea = lit(cool),
    flame = lit(warm),
    cream = lit(pale);
  function arc(f, paint, x, y, z, r, w, n = 24) {
    f.hoop(paint, x, y, z, r, w, pi / 2, 0, 0, n);
  }
  function base(f, d, h) {
    const top = h * 0.71;
    f.box(ash, 0, top * 0.5, 0, d * 0.945, top, d * 0.873);
    f.box(stone, 0, 0.091, 0, d, 0.184, d * 0.943);
    f.box(bronze, 0, h * 0.367, 0, d * 0.972, 0.046, d * 0.931);
    f.box(iron, 0, top, 0, d * 0.973, h * 0.337, d * 0.925);
    f.box(marble, 0, h * 0.917, 0, d, h * 0.177, d * 0.979);
    f.box(gold, 0, h * 0.808, 0, d * 1.021, h * 0.074, d * 0.991);
    for (const x of signs)
      for (const z of signs) {
        const a = x * d * 0.397,
          b = z * d * 0.381;
        f.rod(copper, a, h * 0.532, b, d * 0.155, h * 0.726, d * 0.155);
        f.rod(bronze, a, h * 0.671, b, d * 0.18, h * 0.141, d * 0.18);
      }
  }
  function foot(q, w = 2.914, d = 2.347) {
    q.root.add(Art.shadow(w, d, 0.893));
  }
  function locket(f, x, y, z, r, tint) {
    f.rod(black, x, y, z, r * 2, r * 0.681, r * 2, pi / 2);
    f.hoop(bronze, x, y, z + r * 0.351, r * 0.897, r * 0.09);
    f.hoop(gold, x, y, z + r * 0.413, r * 0.674, r * 0.054);
    crest(f, teal, gold, tint, x, y, z + r * 0.491, r * 0.758, 7);
    flare(f, x, y, z + r * 0.697, tint, r * 2.957, 0.542);
  }
  function sparkle(root, x, y, z, tint, width) {
    const flare = Art.halo(tint, width, 0.862);
    flare.position.set(x, y, z);
    root.add(flare);
    return flare;
  }
  function bridge(q, f, d) {
    const g = new Form();
    const width = C.world * 1.5;
    const portals = Art.canals.hues[d.floor];
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.36;
      const w = i % 3 ? 0.118 : 0.196;
      g.box(i % 2 ? iron : black, x, 2.126, 0, w, 3.729, 0.18);
      g.tip(bronze, x, 0.229, 0, w * 1.71, 0.461, w * 1.71, pi);
      g.box(bronze, x, 0.552, 0, w * 1.36, 0.078, 0.254);
      g.box(steel, x, 3.443, 0, w * 1.321, 0.152, 0.245);
    }
    for (const y of [0.891, 1.373, 2.762, 3.543]) {
      g.box(black, 0, y, 0, width * 2.053, 0.166, 0.287);
      for (const s of signs) {
        g.box(bronze, 0, y + 0.053, s * 0.16, width * 2.08, 0.054, 0.035);
        for (let i = -6; i <= 6; i++) g.rock(gold, 0.36 * i, y, s * 0.175, 0.062, 0.064, 0.076);
      }
    }
    const seals = [];
    for (const s of signs) {
      for (const side of signs) {
        g.beam(copper, [0, 2.963, 0.146 * s], [side * 2.283, 0.98, 0.146 * s], 0.125, 0.156);
        g.beam(iron, [0, 1.235, 0.172 * s], [side * 2.283, 3.089, 0.172 * s], 0.181, 0.151);
      }
      const x = s * 1.041;
      g.rod(black, x, 2.08, 0.297, 0.981, 0.223, 0.983, pi * 0.5);
      g.hoop(bronze, x, 2.08, 0.417, 0.434, 0.105);
      g.hoop(gold, x, 2.08, 0.464, 0.314, 0.037);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        g.rock(steel, x + 0.45 * sin(a), 2.08 + 0.45 * cos(a), 0.519, 0.082, 0.082, 0.058);
      }
      const t = new Form();
      locket(t, 0, 0, 0, 0.31, cool);
      seals.push(mount(q.root, t, x, 2.08, 0.456));
      f.box(ash, s * (width + 0.141), 1.118, 0, 0.423, 2.226, 0.513);
      f.box(gold, s * (width + 0.128), 2.117, 0, 0.451, 0.051, 0.554);
    }
    chain(g, [-2.316, 3.434, 0.39], [0, 1.65, 0.394], 0.035, bronze, 0.151, 0.241);
    chain(g, [0, 1.65, 0.395], [2.316, 3.434, 0.391], 0.035, bronze, 0.151, 0.241);
    locket(g, 0, 1.617, 0.368, 0.366, portals.light);
    const hatch = mount(q.root, g);
    hatch.name = "portcullis";
    q.tick = (t, dt, h, k, elapsed) => {
      const u = smooth(elapsed * 2.384);
      hatch.visible = u < 1;
      hatch.position.y = u * 3.693;
      hatch.rotation.x = 0.054 * k;
      for (let i = 0; i < 2; i++) {
        const s = seals[i];
        s.visible = i < d.sluices && u < 1;
        s.position.y = 2.08 + hatch.position.y;
        s.rotation.z = 0.21 * sin(t * 1.126 + i);
      }
    };
  }
  function valve(q, f) {
    foot(q);
    base(f, 1.456, 0.49);
    f.rod(iron, 0, 0.947, -0.103, 0.738, 1.096, 0.696);
    f.rod(copper, 0, 1.394, -0.163, 1.316, 0.507, 1.324, pi / 2);
    f.rod(teal, 0, 1.394, 0.109, 1.176, 0.124, 1.181, pi / 2);
    f.hoop(gold, 0, 1.394, 0.163, 0.463, 0.034);
    f.rod(black, 0, 1.39, 0.301, 0.326, 0.637, 0.328, pi / 2);
    const wheel = new Form();
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        x = sin(a),
        y = cos(a);
      wheel.beam(i % 2 ? gold : bronze, [0, 0, 0], [x * 0.524, y * 0.524, 0], 0.061, 0.08);
      wheel.beam(wood, [x * 0.503, y * 0.503, 0], [x * 0.751, y * 0.751, 0], 0.103, 0.106, true);
      wheel.rock(gold, x * 0.738, y * 0.738, 0, 0.123, 0.132, 0.122);
      wheel.rock(steel, x * 0.54, y * 0.54, 0.067, 0.087, 0.089, 0.067);
    }
    wheel.hoop(copper, 0, 0, 0, 0.54, 0.075);
    wheel.hoop(gold, 0, 0, 0.043, 0.572, 0.026);
    locket(wheel, 0, 0, 0.012, 0.21, warm);
    const hand = mount(q.root, wheel, 0, 1.394, 0.54);
    hand.name = "wheel";
    let rims = [];
    for (const s of signs) {
      const a = s * 0.483;
      f.sweep(
        bronze,
        [
          [a, 0.432, -0.352, 0.121],
          [a, 1.926, -0.352, 0.136],
          [a, 2.169, -0.352, 0.123],
          [a * 0.57, 2.337, -0.352, 0.103],
          [0, 2.337, -0.352, 0.117],
        ],
        10,
      );
      for (const y of [0.634, 1.36, 1.972]) f.rod(steel, a, y, -0.352, 0.34, 0.114, 0.341);
      const t = new Form();
      for (let i = 0; i < 5; i++) t.box(sea, 0, 0.15 * i, 0, 0.071, 0.1, 0.033);
      rims.push(mount(q.root, t, a, 1.96, 0.016));
      f.rod(steel, a, 2.228, -0.008, 0.104, 0.94, 0.104);
    }
    f.rod(copper, 0, 2.326, -0.067, 0.552, 0.488, 0.552, pi / 2);
    f.rod(black, 0, 2.326, 0.228, 0.504, 0.142, 0.505, pi / 2);
    f.hoop(gold, 0, 2.326, 0.301, 0.238, 0.034);
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.457;
      f.box(
        i < 0 ? flame : sea,
        sin(a) * 0.196,
        2.326 + cos(a) * 0.196,
        0.302,
        0.013,
        0.049,
        0.038,
        0,
        0,
        -a,
      );
    }
    const pointer = new Form();
    pointer.box(cream, 0, 0.079, 0, 0.017, 0.181, 0.041);
    pointer.rock(gold, 0, 0, 0, 0.066, 0.069, 0.055);
    const needle = mount(q.root, pointer, 0, 2.326, 0.328);
    const beacon = sparkle(q.root, 0, 2.39, 0.469, cool, 1.481);
    wash(f, 0, 0.651, warm, 2.351);
    q.tick = (t, dt, h, k, u) => {
      hand.rotation.z = 6.271 * smooth(u) + 0.184 * k;
      needle.rotation.z = 1.652 - 0.048 * sin(t * 14.11) - 2.932 * smooth(u * 1.318) + 0.26 * k;
      for (const r of rims) r.scale.y = 0.001 + 0.999 * smooth(u * 0.857);
      beacon.material.opacity = 0.79 * smooth(u * 2);
    };
  }
  function coins(f, x, y, z, n = 8, r = 0.125) {
    for (let i = 0; i < n; i++) {
      const a = x + 0.017 * sin(i * 1.731),
        b = z + 0.017 * cos(i * 0.921);
      f.rod(i % 3 === 0 ? bronze : gold, a, y + 0.027 * i, b, r, 0.031, r);
    }
  }
  function vault(q, f) {
    foot(q, 2.683, 2.018);
    const oak = tile(0, 0x295357);
    f.box(black, 0, 0.331, 0, 1.397, 0.664, 1.031);
    for (let i = -3; i <= 3; i++) f.box(oak, i * 0.19, 0.331, 0, 0.185, 0.524, 1.046);
    const lid = new Form();
    for (const d of signs) {
      f.box(iron, d * 0.674, 0.368, 0, 0.093, 0.721, 1.166);
      f.box(bronze, d * 0.677, 0.409, 0, 0.093, 0.085, 1.204);
      for (const a of signs) {
        f.box(gold, d * 0.599, 0.336, a * 0.552, 0.056, 0.619, 0.045);
        f.box(copper, d * 0.411, 0.329, a * 0.543, 0.097, 0.689, 0.053);
        for (const y of [0.169, 0.462]) {
          f.rock(gold, d * 0.411, y, a * 0.589, 0.06, 0.063, 0.043);
        }
      }
    }
    for (const y of [0.08, 0.62]) {
      f.box(bronze, 0, y, 0, 1.483, 0.11, 1.143);
      f.box(gold, 0, y + 0.069, 0, 1.435, 0.029, 1.161);
    }
    f.box(wood, 0, 0.699, 0, 1.343, 0.067, 1.056);
    f.box(0x731c25, 0, 0.737, 0, 1.24, 0.023, 0.924);
    for (let i = -2; i <= 2; i++)
      for (let j = -1; j <= 1; j++)
        coins(f, i * 0.212, 0.758, j * 0.218, 1 + ((i * i + 3 * j + 4) % 6), 0.199);
    const arc = (t, x, r = 0.582) => [x, sin(t) * r, 0.561 + cos(t) * r];
    for (let i = 0; i < 12; i++) {
      const a = (pi * i) / 12,
        b = a + pi / 12;
      lid.face(i % 3 ? oak : wood, [arc(a, -0.671), arc(a, 0.671), arc(b, 0.671), arc(b, -0.671)]);
      for (const sign of signs) {
        const x = 0.671 * sign;
        lid.face(oak, [[x, 0, 0.561], arc(a, x), arc(b, x)]);
        lid.beam(bronze, arc(a, x), arc(b, x), 0.109, 0.133);
        lid.beam(gold, arc(a, x * 0.653), arc(b, x * 0.653), 0.081, 0.094);
      }
    }
    lid.box(bronze, 0, 0, 0.561, 1.451, 0.107, 1.191);
    lid.box(0x611b2b, 0, -0.045, 0.561, 1.308, 0.064, 0.946);
    lid.box(iron, 0, -0.081, 1.161, 0.32, 0.41, 0.067);
    locket(lid, 0, -0.068, 1.21, 0.143, warm);
    const top = mount(q.root, lid, 0, 0.726, -0.562);
    top.name = "lid";
    const glitter = sparkle(q.root, 0, 1.048, 0.092, 0xffce4c, 2.419);
    const coinsLight = sparkle(q.root, 0.284, 0.891, -0.116, 0xff7929, 1.833);
    q.tick = (t, dt, h, k, u) => {
      const lift = smooth(u * 1.951);
      top.rotation.x = -1.657 * lift - 0.187 * abs(k);
      glitter.material.opacity = lift * (0.648 + 0.112 * sin(t * 3.715));
      coinsLight.material.opacity = 0.719 * lift;
    };
  }
  function candles(f, x, y, z, height = 0.29) {
    const wick = y + height + 0.082;
    f.rod(bronze, x, y + 0.02, z, 0.142, 0.054, 0.141);
    f.rod(0xffe3a2, x, y + height * 0.5, z, 0.107, height, 0.105);
    f.tip(flame, x, wick, z, 0.066, 0.151, 0.078, 0.103);
    f.rock(cream, x, wick - 0.043, z, 0.065, 0.077, 0.053);
    flare(f, x, wick, z, warm, 0.624, 0.857);
  }
  function book(f, x, y, z, w = 1, shut = false) {
    const page = shut ? 0xc9b680 : 0xffebbe;
    const bound = shut ? 0x73332a : 0x432824;
    const mid = w * 0.192,
      angle = shut ? 0 : 0.138;
    for (const d of signs) {
      const a = x + d * mid;
      f.box(bound, a, y, z, 0.391 * w, 0.064, 0.524 * w, 0, 0, angle * d);
      f.box(page, a, y + 0.051, z, 0.364 * w, 0.099, 0.492 * w, 0, 0, angle * d);
      for (let j = -3; j <= 3; j++) {
        const length = w * (0.182 + 0.074 * abs(sin(j * 2.54)));
        f.box(
          j === -3 ? 0x7e2c23 : 0x594029,
          a,
          y + 0.102,
          z + j * 0.053 * w,
          length,
          0.004,
          0.012 * w,
          0,
          0,
          angle * d,
        );
      }
    }
    f.box(gold, x, y + 0.096, z, 0.023, 0.046, 0.488 * w);
    if (shut) f.box(0x6f263b, x, y + 0.119, z, 0.843 * w, 0.045, 0.533 * w);
    else f.box(0x972a29, x - 0.133, y + 0.116, z + 0.118 * w, 0.034, 0.012, 0.469 * w);
  }
  function memoir(q, f) {
    foot(q, 2.317, 2.158);
    for (const a of signs)
      for (const b of signs) f.box(wood, a * 0.466, 0.481, b * 0.364, 0.134, 0.973, 0.117);
    for (let j = 0; j < 2; j++) {
      const y = 0.274 + j * 0.675;
      f.box(oak, 0, y, 0, 1.21, 0.139, 0.971);
      f.box(plank, 0, y + 0.073, 0, 1.257, 0.081, 0.994);
      f.box(gold, 0, y + 0.123, 0, 1.266, 0.025, 1.002);
    }
    for (let i = 0; i < 3; i++) book(f, -0.118, 0.443 + 0.166 * i, 0.157, 0.824, true);
    for (let i = 0; i < 3; i++)
      candles(f, 0.414 + 0.129 * (i - 1), 1.09, -0.25 - i * 0.083, 0.216 + i * 0.146);
    f.turn(
      black,
      -0.431,
      1.087,
      -0.281,
      [
        [0, 0.071],
        [0.152, 0.086],
        [0.196, 0.056],
        [0.248, 0.044],
      ],
      1,
      8,
    );
    f.rod(gold, -0.431, 1.338, -0.281, 0.116, 0.031, 0.118);
    leaf(f, bronze, 0xfeecbd, [-0.431, 1.338, -0.281], [-0.763, 1.982, -0.287], 0.103, cream);
    const pages = new Form();
    book(pages, 0, 0, 0, 1.043);
    const diary = mount(q.root, pages, 0.012, 1.176, 0.131);
    diary.name = "diary";
    diary.rotation.x = 0.304;
    const glow = sparkle(q.root, 0, 1.453, 0.127, 0xffd76e, 1.615);
    q.tick = (t, dt, h, k, u) => {
      const rise = smooth(u * 1.638);
      diary.position.y = 1.243 + 0.048 * sin(t * 2.817) + rise * 0.759;
      diary.rotation.z = 0.041 * sin(t * 1.718) + k * 0.287;
      diary.scale.setScalar(max(0.001, 1 - rise ** 3));
      glow.material.opacity = (1 - rise) * (0.531 + 0.116 * sin(t * 2.618));
    };
  }
  function glass(f, x, y, z, c, t = 1) {
    const ink = alloy(c);
    f.turn(
      ink,
      x,
      y,
      z,
      [
        [0, 0.078 * t],
        [0.056 * t, 0.109 * t],
        [0.151 * t, 0.107 * t],
        [0.214 * t, 0.044 * t],
        [0.258 * t, 0.049 * t],
        [0.28 * t, 0.039 * t],
      ],
      1,
      9,
    );
    f.rod(wood, x, y + 0.301 * t, z, 0.087 * t, 0.061 * t, 0.083 * t);
    f.rod(gold, x, y + 0.242 * t, z, 0.124 * t, 0.018 * t, 0.127 * t);
    f.rod(0xffecbd, x, y + 0.117 * t, z, 0.216 * t, 0.046 * t, 0.217 * t);
    f.rock(lit(c), x, y + 0.181 * t, z + 0.098 * t, 0.064 * t, 0.074 * t, 0.034 * t);
  }
  function awning(f) {
    const a = 0x71383a,
      b = 0xd4ae72;
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.376;
      const c = i % 2 ? a : b;
      for (const s of signs) {
        const edge = (x, d, h) => [x, h, d * s];
        const l = x - 0.188,
          u = x + 0.188;
        f.face(c, [edge(l, 0.847, 2.32), edge(u, 0.847, 2.32), edge(u, 0, 2.913), edge(l, 0, 2.913)]);
        f.face(c, [edge(l, 0.847, 2.32), edge(x, 0.842, 2.022 - 0.026 * sin(2 * x)), edge(u, 0.847, 2.32)]);
        f.beam(bronze, edge(x, 0.847, 2.003), edge(u, 0.847, 2.327), 0.037);
      }
    }
    f.beam(wood, [-2.211, 2.921, 0], [2.211, 2.921, 0], 0.126, 0.161, true);
    for (const s of signs) {
      f.rod(wood, 1.979 * s, 1.472, 0, 0.146, 2.912, 0.148);
      f.rod(bronze, 1.979 * s, 1.246, 0, 0.169, 0.743, 0.169);
      f.box(oak, 1.979 * s, 2.3, 0, 0.178, 0.161, 1.884);
      f.tip(bronze, 1.979 * s, 3.128, 0, 0.244, 0.429, 0.241);
      f.beam(wood, [s * 2.013, 1.718, 0], [s * 1.139, 2.722, 0], 0.108);
      light(f, s * 1.841, 1.716, 0.542, warm, 0.262);
      f.rod(bronze, s * 1.841, 2.143, 0.542, 0.041, 0.513, 0.041);
    }
  }
  const wares = [0x47e6b4, 0xb63735, 0x6070d9, 0xffb74f];
  function trade(q, f) {
    foot(q, 6.654, 2.628);
    awning(f);
    f.box(oak, 0, 0.342, 0.414, 3.217, 0.672, 0.508);
    for (let i = -4; i <= 4; i++) {
      f.box(i % 3 ? wood : plank, i * 0.35, 0.357, 0.668, 0.327, 0.646, 0.152);
      for (const y of [0.114, 0.611]) f.rock(iron, i * 0.35, y, 0.744, 0.072, 0.075, 0.056);
    }
    f.box(plank, 0, 0.714, 0.406, 3.31, 0.111, 0.723);
    f.box(0x1b5063, 0.081, 0.782, 0.496, 1.163, 0.038, 0.56);
    f.box(0x1b5063, 0.081, 0.633, 0.774, 1.163, 0.342, 0.021);
    for (const a of signs) f.box(gold, 0.081 + a * 0.503, 0.636, 0.791, 0.056, 0.328, 0.025);
    for (let i = 0; i < 7; i++) {
      const x = -1.411 + i * 0.24;
      glass(f, x, 0.778, 0.43 + 0.126 * sin(i * 1.88), wares[i % 4], 1 + 0.267 * cos(i * 1.572));
    }
    coins(f, 0.522, 0.792, 0.549, 5, 0.159);
    coins(f, 0.357, 0.792, 0.466, 8, 0.142);
    book(f, 1.146, 0.831, 0.431, 0.832, false);
    barrel(f, -1.75, 0, -0.216, 1.061);
    crate(f, 1.527, 0.037, -0.269, 0.781);
    crate(f, 1.464, 0.823, -0.219, 0.543);
    for (let j = 0; j < 5; j++) {
      const p = 0.11 + j * 0.13;
      f.rod(iron, -1.149, p + 0.622, -0.324, 0.031, p + 0.983, 0.028, 0, 0, 0.19 * j);
      f.tip(steel, -1.149 - 0.13 * j, p + 1.287, -0.327, 0.117, 0.371, 0.117, 0, 0, 0.19 * j);
    }
    const merchant = Art.neighbor(4, [
      Art.complexion(0xb16a4b),
      0x3c3029,
      0x8a6456,
      0x1b536b,
      0xffbc69,
      0x612b27,
      0x2c1512,
      1.126,
      1.169,
    ]);
    q.root.add(merchant);
    merchant.position.set(0.04, 0.046, -0.299);
    const halo = sparkle(q.root, -1.213, 1.068, 0.411, 0x57ffaf, 1.329);
    q.tick = (t, dt, h, k, u) => {
      const distance = C.distance(h, q.p);
      const turn = cap((h.x - q.p.x) * 0.26, -1, 1);
      merchant.rotation.y = turn * 0.51;
      const greeting = (1 - smooth(u * 0.526)) * smooth((5.293 - distance) * 0.548);
      merchant.userData.stride(t, 0, 0, turn, greeting);
      halo.material.opacity = 0.462 * (1 - cap(u));
    };
  }
  function cartwheel(f, x, y, z) {
    f.rod(iron, x, y, z, 0.366, 0.134, 0.366, pi / 2);
    f.rod(bronze, x, y, z + 0.087, 0.211, 0.118, 0.214, pi / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      f.beam(plank, [x, y, z], [x + sin(a) * 0.409, y + cos(a) * 0.409, z], 0.072, 0.093);
      f.rock(gold, x + 0.355 * sin(a), y + 0.355 * cos(a), z + 0.055, 0.044, 0.046, 0.048);
    }
    f.hoop(wood, x, y, z, 0.396, 0.072);
    f.hoop(iron, x, y, z, 0.45, 0.033);
  }
  function prison(q, f) {
    foot(q, 6.355, 2.853);
    const floor = 0.579;
    f.box(oak, 0, 0.381, 0, 3.633, 0.211, 1.081);
    for (let j = -5; j <= 5; j++) f.box(j % 2 ? wood : plank, 0.329 * j, 0.491, 0, 0.312, 0.161, 1.15);
    f.box(iron, 0, 0.577, 0, 3.627, 0.07, 1.253);
    for (const s of signs) {
      cartwheel(f, s * 1.184, 0.477, 0.621);
      cartwheel(f, s * 1.184, 0.477, -0.589);
      f.box(iron, 0, 2.611, 0.581 * s, 3.752, 0.181, 0.183);
      for (const end of signs) {
        const x = end * 1.672,
          b = 0.53 * s;
        f.box(oak, x, 1.656, b, 0.184, 2.419, 0.169);
        for (const y of [0.594, 1.32, 2.21, 2.611]) {
          f.box(bronze, x, y, b, 0.226, 0.143, 0.251);
          f.rock(steel, x, y, b + 0.126, 0.086, 0.081, 0.044);
        }
        f.beam(steel, [x, 2.691, b], [x - end * 0.642, 2.183, b], 0.071, 0.097);
        f.tip(iron, x, 2.879, b, 0.218, 0.493, 0.219);
      }
      f.box(iron, s * 0.542, 1.61, 0.511, 0.089, 2.009, 0.129);
      for (const z of [-0.217, 0, 0.217]) f.rod(iron, s * 1.673, 1.651, z, 0.061, 2.048, 0.064);
      for (let i = 0; i < 5; i++) f.rod(steel, s * (0.653 + i * 0.202), 1.64, 0.506, 0.062, 2.031, 0.062);
      chain(f, [s * 0.546, 1.782, 0.603], [s * 1.715, 1.327, 0.64], 0.014, bronze, 0.127, 0.226);
    }
    for (let i = -7; i <= 7; i++) f.rod(iron, 0.213 * i, 1.638, -0.501, 0.065, 2.092, 0.065);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.408;
      f.box(wood, x, 2.726, 0, 0.391, 0.127, 1.25);
      f.box(bronze, x, 2.8, 0, 0.066, 0.037, 1.334);
    }
    light(f, -1.379, 2.181, 0.661, warm, 0.273);
    const door = new Form();
    for (let i = 0; i < 5; i++) door.rod(iron, 0.086 + 0.209 * i, 0, 0, 0.07, 1.935, 0.079);
    for (const y of [-0.868, -0.253, 0.87]) {
      door.box(black, 0.511, y, 0, 1.036, 0.123, 0.129);
      for (const x of [0.063, 0.313, 0.561, 0.94]) door.rock(bronze, x, y, 0.084, 0.057, 0.059, 0.051);
    }
    locket(door, 0.881, -0.164, 0.071, 0.139, warm);
    const gate = mount(q.root, door, -0.521, 1.608, 0.568);
    gate.name = "cage";
    const prisoner = Art.neighbor(2, [
      Art.complexion(0xe7b493),
      0x311c15,
      0x67382c,
      0x66564b,
      0xb9b18e,
      0x2a3037,
      0x464147,
      1.035,
      0.949,
    ]);
    prisoner.name = "prisoner";
    q.root.add(prisoner);
    prisoner.position.set(0, floor, -0.016);
    const glow = sparkle(q.root, 0.137, 1.597, 0.047, cool, 2.53);
    q.tick = (t, dt, h, k, u) => {
      // A quick wave as the freed sailor steps out, then the last
      // trace of the lantern. Keep the cart afterwards as cover.
      const walk = smooth((u - 0.239) * 0.892),
        fade = smooth((u - 1.297) * 1.361);
      gate.rotation.y = 0.117 * k - 1.92 * smooth(u * 2.129);
      prisoner.visible = fade < 1;
      if (prisoner.visible) {
        prisoner.position.set(
          -0.04 + walk * 0.209,
          floor - 0.529 * smooth((walk - 0.417) * 2.86),
          -0.049 + walk * 1.137,
        );
        const size = max(0.001, 1 - fade ** 2);
        prisoner.scale.set(size * 0.982, size * 1.035, size * 1.035);
        prisoner.userData.stride(
          t,
          walk * 9.418,
          sin(walk * pi),
          cap((h.x - q.p.x) * 0.373, -1, 1),
          smooth((u - 0.852) * 1.665),
          1 - smooth(u * 3.41),
        );
      }
      glow.position.copy(prisoner.position);
      glow.position.y += 0.947;
      glow.material.opacity = sin(pi * cap((u - 0.944) * 0.871)) * 0.977;
    };
  }
  function font(q, f) {
    foot(q, 2.892, 2.289);
    base(f, 1.418, 0.281);
    f.turn(
      stone,
      0,
      0.274,
      0,
      [
        [0, 0.513],
        [0.107, 0.486],
        [0.164, 0.266],
        [0.212, 0.219],
        [0.456, 0.347],
        [0.6, 0.617],
        [0.748, 0.746],
        [0.882, 0.743],
        [0.881, 0.57],
        [0.639, 0.311],
        [0.578, 0.069],
      ],
      1,
      16,
    );
    f.rod(iron, 0, 1.017, 0, 1.219, 0.137, 1.214);
    f.rod(lit(0x2788ae), 0, 1.089, 0, 1.239, 0.026, 1.237);
    arc(f, gold, 0, 0.624, 0, 0.344, 0.045);
    arc(f, marble, 0, 1.113, 0, 0.72, 0.057);
    arc(f, bronze, 0, 1.036, 0, 0.745, 0.043);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      const x = sin(a),
        z = cos(a);
      f.sweep(
        i % 2 ? teal : bronze,
        [
          [x * 0.326, 0.576, z * 0.326, 0.027],
          [x * 0.614, 0.872, z * 0.614, 0.034],
          [x * 0.713, 0.991, z * 0.713, 0.041],
        ],
        5,
      );
      f.rock(gold, x * 0.74, 1.029, z * 0.74, 0.093, 0.107, 0.093);
    }
    f.turn(
      teal,
      0,
      1.066,
      0,
      [
        [0, 0.164],
        [0.132, 0.097],
        [0.282, 0.086],
        [0.315, 0.147],
        [0.376, 0.12],
      ],
      1,
      10,
    );
    const jets = new Form();
    for (let i = 0; i < 7; i++) {
      const k = (i * tau) / 7,
        path = [];
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          r = 0.072 + u * 0.429;
        path.push([r * sin(k), 1.439 + u * 0.993 - u * u * 1.33, r * cos(k), 0.019 - 0.008 * u]);
      }
      jets.sweep(lit(0x64dce6), path, 6);
      jets.orb(sea, 0.506 * sin(k), 1.117, 0.506 * cos(k), 0.167, 0.033, 0.172);
    }
    const water = mount(q.root, jets);
    const glow = sparkle(q.root, 0, 1.313, 0, cool, 2.433);
    const splash = new Form();
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7;
      splash.rock(cream, 0.511 * sin(a), 0, 0.52 * cos(a), 0.036, 0.073, 0.039);
    }
    const drops = mount(q.root, splash);
    q.tick = (t, dt, h, k, u) => {
      const lift = smooth(min(u * 1.5, 1));
      water.scale.y = 1 - 0.018 * sin(t * 3.74) - lift * 0.308;
      water.visible = drops.visible = lift < 0.93;
      drops.rotation.y = t * 0.673;
      drops.position.y = 1.05 + abs(sin(t * 7.92)) * 0.209;
      glow.material.opacity = (0.812 + 0.119 * sin(t * 2.987)) * (1 - lift);
    };
  }
  function offering(q, f, d) {
    foot(q);
    base(f, 1.442, 0.587);
    f.turn(
      iron,
      0,
      0.574,
      0,
      [
        [0, 0.457],
        [0.14, 0.271],
        [0.615, 0.2],
        [0.773, 0.454],
        [0.881, 0.49],
      ],
      1,
      12,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      f.rod(copper, 0.261 * sin(a), 0.954, 0.263 * cos(a), 0.11, 0.645, 0.11, 0, a);
      f.rock(gold, 0.442 * sin(a), 1.343, 0.442 * cos(a), 0.136, 0.184, 0.154);
    }
    arc(f, bronze, 0, 0.686, 0, 0.432, 0.063);
    arc(f, gold, 0, 1.448, 0, 0.49, 0.044);
    for (const i of signs) {
      candles(f, i * 0.542, 0.606, 0.414, 0.301);
      candles(f, i * 0.431, 0.606, 0.557, 0.191);
      candles(f, i * 0.488, 0.606, 0.232, 0.447);
      f.sweep(
        gold,
        [
          [i * 0.409, 0.488, -0.317, 0.049],
          [i * 0.429, 1.158, -0.298, 0.044],
          [i * 0.613, 1.844, -0.241, 0.027],
          [i * 0.501, 2.127, -0.227, 0.001],
        ],
        8,
      );
      for (let j = 0; j < 4; j++) {
        const y = 1.116 + 0.198 * j;
        leaf(f, bronze, gold, [i * 0.417, y, -0.268], [i * (0.537 + 0.073 * j), y + 0.44, -0.266], 0.056);
      }
    }
    const form = new Form();
    const hue = Art.canals.hues[d.floor].light;
    light(form, 0, 0, 0, hue, 0.364);
    form.hoop(bronze, 0, 0.653, 0, 0.144, 0.026);
    const lantern = mount(q.root, form, 0, 1.946, 0);
    const hoop = new Form();
    for (const a of [0, pi / 2]) {
      hoop.hoop(gold, 0, 0, 0, 0.493, 0.015, 0, a, 0, 20);
      for (const i of signs)
        hoop.rock(lit(hue), i * sin(a) * 0.491, 0, i * cos(a) * 0.491, 0.114, 0.119, 0.119);
    }
    const ring = mount(q.root, hoop, 0, 1.983, 0);
    wash(f, 0, 0.79, hue, 2.634);
    q.tick = (t, dt, h, k, u) => {
      u = smooth(u * 1.41);
      lantern.position.y = 1.931 + 0.111 * sin(t * 2.626) + u * 1.586;
      lantern.rotation.z = k * 0.378;
      ring.position.y = lantern.position.y;
      ring.rotation.set(0.361 * cos(t), t * 0.792 + u * 7.277, 0.513 * sin(t));
      lantern.scale.setScalar(1 - u * 0.999);
      ring.scale.setScalar(1 - u * 0.999);
    };
  }
  // Three suspended signs echo the names and outlines on the chart.
  function seal(f, j, c) {
    const ink = lit(c);
    if (j === 0) {
      f.rock(ink, 0, 0, 0, 0.137, 0.275, 0.149, 0, 0, 0.303);
      f.rock(cream, 0.044, 0.138, 0.033, 0.131, 0.156, 0.167);
      f.tip(bronze, 0.146, 0.128, 0.038, 0.11, 0.181, 0.114, 0, 0, -pi / 2);
      for (const d of signs)
        for (let i = 0; i < 4; i++) {
          const a = [0.042 * d, 0.016 - 0.034 * i, 0];
          leaf(f, ink, gold, a, [d * (0.417 - 0.035 * i), 0.324 - 0.119 * i, 0], 0.053, cream, 0.637);
        }
    } else if (j === 1) {
      f.turn(
        ink,
        0,
        0,
        0,
        [
          [-0.204, 0.302],
          [-0.133, 0.24],
          [-0.01, 0.193],
          [0.145, 0.186],
          [0.214, 0.142],
          [0.278, 0.041],
        ],
        1,
        12,
      );
      f.rod(gold, 0, -0.16, 0, 0.631, 0.042, 0.631);
      f.orb(gold, 0, -0.287, 0, 0.163, 0.157, 0.159);
      f.hoop(gold, 0, 0.294, 0, 0.088, 0.029);
    } else {
      f.hoop(gold, 0, 0.325, 0, 0.113, 0.021);
      f.tip(gold, 0, 0.198, 0, 0.534, 0.219, 0.537);
      f.box(ink, 0, 0, 0, 0.326, 0.262, 0.321);
      for (const i of signs) for (const j of signs) f.box(iron, 0.166 * i, 0, 0.166 * j, 0.035, 0.344, 0.035);
      f.rod(gold, 0, -0.181, 0, 0.589, 0.087, 0.592);
      f.tip(ink, 0, -0.281, 0, 0.18, 0.231, 0.181, pi);
    }
  }
  function sanctum(q, f, d) {
    const items = [];
    for (const glyph of q.site.glyphs) {
      const a = glyph.x - q.p.x,
        b = glyph.z - q.p.z;
      f.rod(black, a, 0.038, b, 1.744, 0.079, 1.744);
      arc(f, copper, a, 0.083, b, 0.837, 0.037);
      arc(f, gold, a, 0.083, b, 0.674, 0.033);
      for (let i = 0; i < 10; i++) {
        const t = (tau * i) / 10;
        f.rock(i % 2 ? gold : bronze, a + 0.756 * sin(t), 0.098, b + 0.756 * cos(t), 0.11, 0.07, 0.116);
      }
      const g = new Form();
      g.hoop(bronze, 0, 0, 0, 0.551, 0.046);
      g.hoop(gold, 0, 0, 0, 0.637, 0.014);
      seal(g, glyph.id, [cool, warm, blue][glyph.id]);
      const icon = mount(q.root, g, a, 1.062, b);
      icon.name = "glyph-" + glyph.id;
      const halo = sparkle(q.root, a, 1, b, [cool, warm, blue][glyph.id], 2.033);
      const struck = new Form();
      arc(struck, sea, 0, 0.087, 0, 0.508, 0.024);
      for (let i = 0; i < 4; i++)
        struck.tip(sea, 0.68 * sin((i * pi) / 2), 0.136, 0.68 * cos((i * pi) / 2), 0.102, 0.256, 0.102);
      items.push({ glyph, icon, halo, light: mount(q.root, struck, a, 0.013, b) });
    }
    q.tick = (t, dt, h, k, u) => {
      const done = smooth(u * 1.421);
      for (const { glyph, icon, halo, light } of items) {
        const engaged = d.code.indexOf(glyph.id) < d.codeAt;
        const lift = 0.085 * sin(1.945 * t + glyph.id);
        const yaw = Math.atan2(h.x - glyph.x, h.z - glyph.z);
        icon.position.y = 1.162 + lift + 0.37 * engaged + done * 0.582;
        icon.rotation.y = sin(yaw) * 0.587;
        const obscured = abs(h.x - glyph.x) < 0.681 && h.z > glyph.z - 1.161 && h.z < glyph.z + 0.484;
        icon.scale.setScalar(max(0.001, (1 - done) * (obscured ? 0.37 : 1)));
        halo.material.opacity = (engaged ? 0.963 : 0.521) * (1 - done);
        halo.position.y = icon.position.y;
        light.visible = engaged;
      }
    };
  }
  function drain(f, x, z, r, lift = 0) {
    f.rod(black, x, lift + 0.011, z, r * 2, 0.026, r * 2);
    arc(f, copper, x, lift + 0.047, z, r * 0.955, 0.049, 20);
    arc(f, bronze, x, lift + 0.055, z, r * 0.783, 0.035, 20);
    for (let i = -5; i <= 5; i++) {
      const offset = i * 0.13;
      const h = r * Math.sqrt(0.571 - offset * offset);
      f.box(i % 2 ? iron : steel, x + offset * r, lift + 0.036, z, 0.069 * r, 0.057, h * 2);
      const a = (tau * (i + 5)) / 11;
      f.rock(gold, x + sin(a) * r * 0.862, lift + 0.065, z + cos(a) * r * 0.862, 0.084, 0.045, 0.092);
    }
  }
  function lift(q, f, d) {
    f.rod(black, 0, 0.019, 0, 5.157, 0.043, 5.156);
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.302;
      const z = Math.sqrt(5.497 - x * x);
      f.box(i % 3 ? wood : oak, x, 0.037, 0, 0.289, 0.04, z * 2);
      for (const side of signs) {
        f.rock(bronze, x, 0.081, side * (z - 0.094), 0.051, 0.047, 0.054);
      }
    }
    for (let j = 0; j < 4; j++) {
      const a = pi * j * 0.5;
      f.box(iron, 1.86 * sin(a), 0.061, 1.86 * cos(a), 2.754, 0.047, 0.109, 0, a);
      f.box(iron, 0.864 * sin(a), 0.06, 0.864 * cos(a), 1.873, 0.061, 0.091, 0, a);
      for (let i = 0; i < 3; i++) {
        const b = a + (i - 1) * 0.473;
        const x = 2.372 * sin(b),
          z = 2.372 * cos(b);
        f.rod(iron, x, 0.091, z, 0.367, 0.132, 0.363);
        f.rod(bronze, x, 0.163, z, 0.316, 0.047, 0.318);
        f.rod(lit(Art.canals.hues[d.floor].light), x, 0.194, z, 0.169, 0.019, 0.166);
        if (i === 1) flare(f, x, 0.192, z, cool, 0.916, 0.613);
      }
    }
    for (const [r, c] of [
      [0.826, bronze],
      [1.149, iron],
      [2.208, gold],
      [2.565, bronze],
    ])
      arc(f, c, 0, 0.071, 0, r, 0.042, 36);
    drain(f, 0, 0, 0.827, 0.063);
    wash(f, 0, 0, cool, 3.48);
  }
  const makers = { dock: lift, sluice: valve, prison, trade, font, offering, vault, memoir, sanctum };
  function rest(q, s) {
    const fixture = q.p.base != null ? C.furnishing(s, q.p.base) : q.gate ? { material: "bronze" } : null;
    q.root.traverse((node) => {
      if (!node.isMesh || node.userData.hitSurface || node.material?.transparent || node.isSkinnedMesh)
        return;
      if (fixture && !node.geometry?.attributes?.finish) node.userData.fixture = fixture;
    });
  }
  // In the fixed camera a whole awning can hide the hero. Clear a
  // soft-edged aperture in the obstructing faces only. All furniture
  // shares one focal point, leaving collision meshes and shadows intact.
  function aperture() {
    const focus = new T.Vector3(), mark = new T.Vector3();
    const styles = new Map();
    function fit(root) {
      root.traverse((o) => {
        const src = o.material;
        if (
          !o.isMesh ||
          o.isSkinnedMesh ||
          o.geometry?.attributes?.finish ||
          !src ||
          (src.transparent && src !== Art.spill) ||
          src.isShaderMaterial ||
          Array.isArray(src)
        )
          return;
        let m = styles.get(src);
        if (!m) {
          m = src.clone();
          m.userData.sharedMap = true;
          if (src.defines) m.defines = { ...src.defines };
          // A lantern casts a separate additive halo. Fade it at the
          // same depth as the post, preserving its pool on the paving.
          const glow = src === Art.spill;
          const hook = glow ? "#include <map_fragment>" : "#include <clipping_planes_fragment>";
          m.customProgramCacheKey = () => (glow ? "street-flare:" : "street-arch:") + src.customProgramCacheKey();
          m.onBeforeCompile = (shader, renderer) => {
            src.onBeforeCompile(shader, renderer);
            shader.uniforms.streetEye = { value: focus };
            shader.uniforms.streetMark = { value: mark };
            shader.vertexShader =
              "varying vec3 vParapet;\n" +
              shader.vertexShader.replace(
                "#include <project_vertex>",
                "#include <project_vertex>\nvParapet=(modelMatrix*vec4(transformed,1.)).xyz;",
              );
            shader.fragmentShader =
              "varying vec3 vParapet;uniform vec3 streetEye; uniform vec3 streetMark;\n" + Art.vespers.aperture +
              shader.fragmentShader.replace(
                hook,
                `
                    ${hook}
                    if(isOrthographic && streetEye.y>0. && vParapet.y>.119){
                        float cover=streetCover(vParapet,streetEye.xz,2.53);
                        if(streetMark.y>0.){
                            cover=max(cover,streetCover(vParapet,streetMark.xz,streetMark.y));
                        }
                        ${glow ? "diffuseColor.a*=1.-cover;" : "if(cover>streetGrain())discard;"}
                    }`,
              );
          };
          styles.set(src, m);
        }
        o.material = m;
      });
    }
    return { focus, mark, fit };
  }
  // Culling a component mustn't stop the state transition. If a valve
  // opens out of sight it stays open when the player returns to town.
  function tribute(g) {
    const d = g.delve,
      s = d.map;
    const root = new T.Group(),
      animate = [],
      pieces = [],
      locations = new Map();
    Art.precinct.moving(root, s, animate);
    const gate = { id: -1, ...C.point(s.door[1]), kind: "gate", room: {} };
    for (const site of [...d.stations, gate]) {
      const p = site.room.fixture || site;
      const fn = site === gate ? bridge : makers[site.kind];
      if (!fn) continue;
      const q = {
        site,
        root: new T.Group(),
        p,
        tick: null,
        gate: site === gate,
        shaken: -10,
        power: 0,
        time: null,
      };
      const f = new Form();
      fn(q, f, d);
      mount(q.root, f);
      q.root.position.set(p.x, 0, p.z);
      if (site.done || site.ambush || (q.gate && s.opened)) q.time = -60;
      rest(q, s);
      root.add(q.root);
      locations.set(site.id, q);
      pieces.push(q);
    }
    const vents = [];
    for (const p of d.vents) {
      const f = new Form();
      drain(f, 0, 0, 0.817);
      const grating = mount(root, f, p.x, 0, p.z);
      const glow = sparkle(grating, 0, 0.193, 0, warm, 1.679);
      vents.push({ p, glow, grating });
    }
    const { focus, mark, fit } = aperture();
    fit(root);
    root.userData.aperture = fit;
    root.userData.locations = locations;
    const near = (p) => {
      const id = C.index(p.x, p.z),
        f = C.furnishing(s, id);
      if (f) return locations.get(f.room);
      if (s.blocks[id] === 3) return locations.get(-1);
      return null;
    };
    root.userData.fixture = (p) => near(p)?.root;
    root.userData.bump = (p, t) => {
      const q = near(p);
      if (!q || !q.tick) return;
      q.power = Math.sign(cos(p.angle + 0.181)) * min(1.773, p.force);
      q.shaken = t;
    };
    let previous = 0;
    root.userData.advance = (t, h, camera) => {
      const dt = cap(t - previous, 0, 0.067);
      previous = t;
      focus.set(h.x, camera ? -1 : 1, h.z);
      // Reveal a selected foe only when the character has an open
      // line to it. Never give away a guard on the far side of a wall.
      const e = g.lock || g.sight || g.target;
      if (!camera && e?.hp > 0 && g.enemies.includes(e) && C.distance(h, e) < 13 && g.clearSight(h, e))
        mark.set(e.x, e.kind === 2 ? 3.49 : 2.38, e.z);
      else mark.y = 0;
      for (const fn of animate) fn(t, h, camera);
      const radius = camera ? 48 : 34;
      for (const q of pieces) {
        const { site, p } = q;
        if (q.time == null && (site.done || site.ambush || (q.gate && s.opened))) q.time = t;
        q.root.visible = abs(p.x - h.x) < radius && abs(p.z - h.z) < (camera ? radius : 23);
        if (!q.root.visible || !q.tick) continue;
        const age = max(0, t - q.shaken);
        const k = age < 1.529 ? q.power * sin(22.367 * age) * exp(-age * 6.713) : 0;
        const u = q.time == null ? 0 : t - q.time;
        q.tick(t, dt, h, k, u);
      }
      for (const q of vents) {
        const { p, glow, grating } = q;
        grating.visible = abs(p.x - h.x) < radius && abs(p.z - h.z) < radius;
        glow.material.opacity = 0.063 + 0.478 * (1 - smooth((p.t - 1.08) * 0.487));
      }
    };
    return root;
  }
  return tribute;
})();
