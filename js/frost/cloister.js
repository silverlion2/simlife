"use strict";
// The old hospice occupied the far side of the forest ring. Only the
// houses of prayer and a few fragments of the ambulatory remain. All
// dressed stone, leadwork, wax and timber go into the terrain's batches.
Art.cloister = (() => {
  const { sin, cos, atan2, PI, max } = Math;
  const { lit, tile, alloy, random } = Art;
  const ashlar = [0x898779, 0x888070, 0x8f887d, 0x7a7970, 0x82857d].map((c) => tile(2, c));
  const keystone = tile(2, 0xab9f84),
    basalt = tile(4, 0x544e47),
    mud = tile(4, 0x484741);
  const iron = alloy(0x2d2b29),
    bronze = alloy(0x836039);
  const wool = 0x461c18,
    ivory = 0xc7a877,
    beeswax = 0xb79769;
  const draught = lit(0xff8c31),
    fire = lit(0xffecae);
  const sides = [-1, 1],
    tau = PI * 2;
  // Each bay has a tangent, with local +Z towards the centre of the arena.
  function bay(f, a, dist, rand) {
    const u = sin(a),
      v = cos(a);
    const xyz = (x, y, z) => [v * x + u * (z - dist), y, -u * x + v * (z - dist)];
    const block = (c, x, y, z, w, h, d, pitch = 0) => f.box(c, ...xyz(x, y, z), w, h, d, pitch, a);
    const beam = (c, A, B, w, d = w) => f.beam(c, xyz(...A), xyz(...B), w, d);
    const chunk = () => ashlar[Math.floor(rand() * ashlar.length)];
    function voussoir(points, col, front, back) {
      const frontFace = points.map(([x, y]) => xyz(x, y, front));
      const backFace = points.map(([x, y]) => xyz(x, y, back));
      const uv = points.map(([x, y]) => [0.45 + x * 0.118, 0.07 + (y % 11) * 0.078]);
      f.face(col, frontFace, uv, [0.84, 0.92, 1, 0.97]);
      f.face(col, [...backFace].reverse(), [...uv].reverse());
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) & 3;
        f.face(
          col,
          [frontFace[i], backFace[i], backFace[j], frontFace[j]],
          [
            [0.1, 0.2],
            [0.1, 0.37],
            [0.31, 0.37],
            [0.31, 0.2],
          ],
          [0.82, 0.57, 0.59, 0.93],
        );
      }
    }
    // The two centres are chosen from the requested rise and span. Every
    // voussoir has its own intrados, extrados and worn bedding joint.
    function lancet(x, y, z, r, h, thick, depth, n, broken = [0, 0], stone = null) {
      const c = (h * h - r * r) / (2 * r),
        radius = r + c,
        angle = atan2(h, c);
      for (let i = 0; i < 2; i++) {
        const s = sides[i];
        for (let j = 0; j < n - broken[i]; j++) {
          const edge = (p, d) => {
            const u = (p * angle) / n;
            return [x + s * ((radius + d) * cos(u) - c), y + (radius + d) * sin(u)];
          };
          const gap = thick > 0.2 ? 0.009 : 0.0022;
          const a = j + gap,
            b = j + 1 - gap,
            extension = thick * (0.964 + rand() * 0.06);
          const path = [edge(a, 0), edge(a, extension), edge(b, extension), edge(b, 0)];
          if (s === -1) path.reverse();
          voussoir(path, stone || chunk(), z + depth * 0.5 + rand() * 0.018, z - depth * 0.5);
        }
      }
    }
    function cluster(x, y, z, n, s, halo = true) {
      const drift = rand() * tau;
      let tallest = 0;
      for (let i = 0; i < n; i++) {
        const d = i === 0 ? 0 : (0.12 + 0.048 * rand()) * s;
        const b = drift + (i * tau) / n;
        const w = (0.049 + rand() * 0.053) * s,
          h = (0.11 + 0.32 * rand()) * s;
        const X = x + d * sin(b),
          Z = z + d * cos(b),
          burn = rand() > 0.24 || i === 0;
        const p = (height) => xyz(X, y + height, Z);
        f.rod(0x8d7453, ...p(0.009), w * 1.45, 0.028, w * 1.65);
        f.rod(burn ? ivory : beeswax, ...p(h * 0.5), w, h, w);
        f.rod(0x281813, ...p(h + 0.019), 0.014, 0.048, 0.014);
        if (burn) {
          tallest = max(tallest, h);
          f.tip(draught, ...p(h + 0.07 * s), w * 0.78, 0.155 * s, w * 0.63, -0.13, a, -0.14);
          f.rock(fire, ...p(h + 0.044 * s), w * 0.59, 0.106 * s, w * 0.71);
        }
      }
      if (halo) f.glow(...xyz(x, y + tallest + 0.03, z + 0.086), 0xff8e32, s * 1.47, 0.491);
    }
    function pier(x, high, proud, cap = true) {
      const h = high - 0.92;
      block(basalt, x, 0.21, 0, 1.14, 0.5, 1.03);
      block(keystone, x, 0.514, 0, 0.987, 0.163, 0.86);
      block(mud, x, 0.745, 0, 0.883, 0.312, 0.717);
      for (let i = 0, n = Math.ceil(h / 0.667); i < n; i++) {
        block(chunk(), x, 0.91 + ((i + 0.5) * h) / n, 0.02, 0.689, h / n - 0.011, 0.598 + rand() * 0.039);
      }
      for (const dx of [-0.25, 0, 0.25]) {
        const r = dx ? 0.139 : 0.196;
        const z = dx ? 0.39 : 0.471;
        f.rod(dx ? chunk() : keystone, ...xyz(x + dx, 0.91 + h * 0.5, z), r, h, r);
        for (const level of [0.951, high - 0.13])
          f.rod(basalt, ...xyz(x + dx, level, z), r + 0.104, 0.193, r + 0.134);
      }
      for (const z of [0.61, -0.45]) {
        block(keystone, x, high - 0.061, z, 0.759, 0.079, 0.155);
        block(basalt, x, high - 0.155, z, 0.741, 0.048, 0.127);
      }
      block(keystone, x, high + 0.061, 0.07, 1.039, 0.214, 0.97);
      if (cap) {
        block(basalt, x, high + 0.344, 0, 0.677, 0.44, 0.641);
        f.tip(chunk(), ...xyz(x, high + 0.94, 0), 0.843, 1.474, 0.828, 0, a);
        f.rod(bronze, ...xyz(x, high + 1.421, 0), 0.127, 0.529, 0.127);
        f.tip(iron, ...xyz(x, high + 1.823, 0), 0.13, 0.487, 0.125);
      } else f.rock(chunk(), ...xyz(x, high + 0.199, 0), 0.818, 0.378, 0.694, 0.141, a);
      if (proud) {
        block(basalt, x, 1.41, 0.512, 0.824, 1.024, 0.539);
        block(keystone, x, 1.936, 0.555, 0.898, 0.126, 0.557);
        cluster(x, 2, 0.686, 5, 1.61);
      }
    }
    // A wheel of lead leaves an open centre. There is no translucent
    // billboard, so both the moonlight and the actual pines show through.
    function wheel(x, y, z, r, n) {
      for (const [ratio, width, c] of [
        [1, 0.112, keystone],
        [0.846, 0.034, bronze],
        [0.209, 0.039, bronze],
      ])
        f.hoop(c, ...xyz(x, y, z), ratio * r, width * r, 0, a, 0, n * 3);
      const at = (t, d) => [x + sin(t) * r * d, y + cos(t) * r * d, z];
      for (let j = 0; j < n; j++) {
        const v = (j * tau) / n;
        const joint = at(v, 0.718);
        for (const k of sides) {
          const b = at(v + (k * 0.38 * tau) / n, 0.508);
          beam(iron, at(v, 0.166), b, r * 0.055);
          beam(iron, b, joint, r * 0.071);
        }
        beam(bronze, joint, at(v, 1.06), r * 0.065);
        f.rock(keystone, ...xyz(...joint), r * 0.132, r * 0.133, r * 0.114, 0, a);
      }
    }
    // Tattered pieces of tabard are cut into uneven sewn panels. The
    // suggested ship's mast is the mark of the missing fleet.
    function hanging(x, y, z, h, w) {
      beam(iron, [x - w * 0.67, y, z], [x + w * 0.67, y, z], 0.058);
      for (const s of sides) {
        f.rock(bronze, ...xyz(x + w * 0.706 * s, y, z), 0.118, 0.118, 0.118);
        beam(iron, [x, y + 0.46, z - 0.12], [x + w * 0.58 * s, y, z], 0.024);
      }
      const p = (u, t) =>
        xyz(x + u * w + 0.07 * t * t, y - t * h, z + 0.038 * cos(13 * u) + 0.048 * sin(t * 6 + u * 3));
      for (let i = 0; i < 6; i++) {
        const u = i / 6 - 0.5,
          v = u + 1 / 6;
        let finish = 0.91 - rand() * 0.117 + (i === 2 ? 0.158 : 0);
        for (let j = 0; j < 4; j++) {
          const t = j * 0.202,
            k = j === 3 ? finish : t + 0.202;
          f.face(i % 2 ? 0x59211a : wool, [p(u, t), p(u, k), p(v, k - 0.022), p(v, t)]);
        }
        if (i === 0 || i === 5) {
          const x = i === 0 ? u + 0.027 : v - 0.027;
          for (let j = 0; j < 4; j++) f.beam(0xaa7a4c, p(x, j * 0.204), p(x, (j + 1) * 0.204), 0.021);
        }
      }
      beam(0xb58956, [x, y - 0.2 * h, z + 0.092], [x, y - 0.632 * h, z + 0.136], 0.038);
      for (const s of sides) {
        beam(0xb58956, [x, y - 0.624 * h, z + 0.125], [x + s * 0.28 * w, y - 0.452 * h, z + 0.133], 0.043);
        beam(
          0xb58956,
          [x + s * 0.28 * w, y - 0.452 * h, z + 0.133],
          [x + s * 0.168 * w, y - 0.285 * h, z + 0.124],
          0.031,
        );
      }
    }
    function doorway(index) {
      const j = Math.abs(index);
      const rise = j === 0 ? 4.939 : j === 1 ? 3.97 : 3.43;
      const span = 2.289;
      const h = j === 0 ? 3.831 : 3.39;
      const breakage = j < 2 ? [0, 0] : index < 0 ? [3, 2] : [1, 6];
      for (let k = 0; k < 2; k++) {
        const s = sides[k];
        pier((span + 0.21) * s, rise + 0.032, j === 0 || index === s, breakage[k] < 4);
        if (!j || s === Math.sign(index)) hanging(s * 1.816, rise - 0.41, 0.673, j ? 2 : 2.92, 0.735);
      }
      lancet(0, rise, 0, span, h, 0.586, 0.806, 13, breakage);
      lancet(0, rise, 0.314, span, h, 0.122, 0.313, 13, breakage, keystone);
      lancet(0, rise, 0.484, span + 0.153, h + 0.197, 0.073, 0.061, 13, breakage, basalt);
      if (j < 2) {
        for (const s of sides) {
          lancet(s * 1.129, rise, -0.17, 1.085, 1.389, 0.154, 0.211, 6);
          if (!j)
            for (const i of sides) lancet(s * 1.122 + i * 0.54, rise, -0.11, 0.488, 0.841, 0.083, 0.218, 5);
        }
        wheel(0, rise + h * 0.485, -0.172, j ? 0.771 : 0.969, 10);
        block(basalt, 0, rise + 0.039, -0.189, 0.233, 0.302, 0.261);
        if (!j) {
          for (let i = -6; i <= 6; i++) {
            const len = 1.305 + 0.708 * Math.abs(i / 6) + 0.393 * cos(i);
            f.rod(iron, ...xyz(i * 0.331, rise - len * 0.5, -0.16), 0.052, len, 0.052);
            f.tip(bronze, ...xyz(i * 0.331, rise - len - 0.116, -0.16), 0.117, 0.285, 0.117, PI, a);
          }
          block(basalt, 0, rise + 0.016, -0.086, 4.411, 0.148, 0.161);
          block(bronze, 0, rise - 0.501, -0.087, 4.41, 0.035, 0.088);
        }
      }
    }
    return { block, beam, xyz, pier, lancet, wheel, cluster, hanging, doorway };
  }
  function stonework(f, zone) {
    const rand = random(492362 + 389 * zone);
    if (zone === 0) {
      for (let i = -2; i < 3; i++) bay(f, i * 0.394, 14.031, rand).doorway(i);
      for (const s of sides) {
        const b = bay(f, s * 1.164, 13.657, rand);
        b.pier(0, 4.866, true, false);
        b.lancet(1.645 * s, 4.874, 0.003, 1.622, 2.62, 0.44, 0.612, 8, s === 1 ? [4, 8] : [8, 5]);
      }
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18;
      // Only low objects on the near lip: keep fighters visible at the
      // collision wall. Leave both entrance paths and the first light clear.
      const shrine = bay(f, a, 11.328, rand);
      const base = 0.55 + rand() * 0.222;
      const plates = i % 3 === 0 || i === 1 || i === 17;
      if (plates) {
        shrine.block(basalt, 0, base - 0.273, 0.057, 1.315, 0.544, 0.526);
        shrine.block(keystone, 0, base + 0.013, 0.068, 1.433, 0.099, 0.61);
        shrine.block(bronze, 0, base - 0.08, 0.303, 1.416, 0.02, 0.053);
        for (const d of sides) {
          shrine.cluster(d * 0.367, base + 0.066, 0.16, 5, i % 3 === 0 ? 1.244 : 0.88, d === 1);
        }
      } else {
        shrine.block(bronze, 0, 0.531, 0.147, 0.397, 0.034, 0.352);
        shrine.cluster(0, 0.548, 0.147, 4, 0.72, false);
      }
    }
  }
  return { stonework };
})();
