"use strict";
// Freestanding joinery for the South Quay houses. All measurements are
// metres from the centre of the footprint. The public face looks along +Z.
Art.furnishings = (() => {
  const { Form, pi, tau } = Art;
  const { sin, cos } = Math;
  const { post, oak, pine, char, cream, bronze, trim, iron, dark, linen, ember } = Art.townKit;
  const both = [-1, 1];
  const ivory = 0xffe6b9, wine = 0x862d2b;
  const honey = { ...oak, tint: 0xebae62 }, cherry = { ...oak, tint: 0xb66441 };
  const silver = { ...trim, tint: 0xabb6b7 }, wax = { ...ember, tint: 0xffefae };

  // The top and bottom cuts let even a narrow moulding catch side-light.
  // Retain a short patch of the plank grain on each mitre.
  function board(f, m, x, y, z, w, h, d, cut = 0.009) {
    const bevel = Math.min(cut, 0.38 * h, 0.21 * w, 0.21 * d);
    const ring = (v, b) => [[-1, 1], [1, 1], [1, -1], [-1, -1]]
      .map(([i, j]) => [x + i * (w / 2 - b), y + v, z + j * (d / 2 - b)]);
    const base = ring(-h / 2, bevel), top = ring(h / 2, bevel);
    f.box(m, x, y, z, w, h - 2 * bevel, d);
    for (const s of both) {
      const outer = ring(s * (h / 2 - bevel), 0);
      const inner = s > 0 ? top : base;
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        const a = s > 0 ? outer : inner, b = s > 0 ? inner : outer;
        const l = 0.17 + k * 0.107, r = l + (k % 2 ? d : w) * 0.26;
        const v = 0.5 + 0.39 * sin(y * 27 + k);
        f.face(m, [a[k], a[j], b[j], b[k]], [[l, v], [r, v], [r, v + 0.011], [l, v + 0.011]],
          s > 0 ? [1.19, 1.19, 1.37, 1.37] : [0.53, 0.53, 0.94, 0.94]);
      }
      const [u, v] = [0.48 + 0.117 * cos(41 * z), 0.42 + 0.26 * sin(17 * x + 23 * y)];
      const face = s > 0 ? inner : inner.slice().reverse();
      f.face(m, face, face.map(([a, , b]) => [u + (a - x) * 0.31, v + (b - z) * 0.31]));
    }
  }
  // Small square-headed studs, with a point of light on the upper bevel.
  function pin(f, m, x, y, z, r, h = r) {
    const rim = [[x + r, y, z], [x, y + h, z], [x - r, y, z], [x, y - h, z]];
    for (let k = 0; k < 4; k++)
      f.face(m, [rim[k], rim[(k + 1) % 4], [x, y, z + r * 0.57]], undefined, [0.77, 1.04, 1.32]);
  }
  function inlay(f, kit, x, y, z, w, h) {
    const step = Math.min(w, h) * 0.091;
    const at = (i, r, lift) => [x + w * r * cos(i * pi / 2), y + h * r * sin(i * pi / 2), z + lift * step];
    for (let i = 0; i < 4; i++) {
      const j = i + 1;
      f.face(bronze, [at(i, 1, -0.22), at(j, 1, -0.22), at(j, 0.95, 0.52), at(i, 0.95, 0.52)]);
      f.face(trim, [at(i, 0.95, 0.52), at(j, 0.95, 0.52), at(j, 0.77, 1), at(i, 0.77, 1)]);
      f.face(kit.enamel, [at(i, 0.77, 1), at(j, 0.77, 1), at(0, 0, 1.5)], undefined, [0.93, 0.62, 1.42]);
      f.face(linen, [at(i, 0.62, 1.24), at(i + 0.22, 0.261, 1.41),
        at(i, 0.066, 1.51), at(i - 0.22, 0.261, 1.41)]);
    }
    pin(f, trim, x, y, z + step * 1.43, w * 0.135, h * 0.135);
  }
  function drop(f, x, y, z) {
    pin(f, bronze, x, y, z, 0.05);
    f.box(trim, x, y + 0.01, z + 0.024, 0.023, 0.027, 0.036);
    f.hoop(trim, x, y - 0.022, z + 0.036, 0.034, 0.0065, -0.097, 0, 0, 12);
  }
  function leg(f, x, z, h, radius = 0.052) {
    const rows = [[0, 0.75], [0.112, 0.877], [0.16, 0.55], [0.509, 0.433],
      [0.636, 0.866], [0.715, 0.876], [0.81, 0.59], [0.854, 0.81], [1, 0.81]];
    f.turn(oak, x, 0, z, rows.map(([v, r]) => [h * v, radius * r]), 1, 8);
    f.box(post, x, h * 0.919, z, radius * 1.67, h * 0.17, radius * 1.67);
    f.turn(bronze, x, 0, z,
      [[0.112 * h, 0.882 * radius], [0.131 * h, 0.908 * radius], [0.16 * h, 0.661 * radius]], 1, 8);
  }
  function finial(f, x, y, z) {
    f.turn(honey, x, y, z,
      [[0, 0.031], [0.028, 0.04], [0.057, 0.051], [0.083, 0.036], [0.097, 0.015]], 1, 8);
    f.rock(trim, x, y + 0.108, z, 0.041, 0.058, 0.041);
  }
  // Soft bolster. A superelliptic outline, pinched at the welt, and
  // rippled seams keep the fabric distinct from a panel of timber.
  function cushion(f, cloth, x, y, z, w, h, d, piping = linen) {
    const n = 28;
    const round = (v) => Math.sign(v) * Math.abs(v) ** 0.39;
    const ring = (r, a, slope) => Array.from({ length: n }, (_, i) => {
      const u = round(sin((i * tau) / n)), v = round(cos((i * tau) / n));
      const dx = u ** 3 / w, dz = v ** 3 / d;
      const scale = Math.sqrt(1 - slope * slope) / Math.hypot(dx, dz);
      const p = [x + w * u * r * 0.5, y + h * (a - 0.026 * cos(4.2 * i) * r), z + d * v * r * 0.5];
      return { p, uv: [0.5 + 0.49 * u * r, 0.5 + 0.49 * v * r], normal: [scale * dx, slope, scale * dz] };
    });
    const quilt = (m, pts, ao) => f.face(m, pts.map(q => q.p), pts.map(q => q.uv), ao, pts.map(q => q.normal));
    let low = ring(0.813, 0, -0.88);
    for (const [r, a, m, light, slope] of [[0.977, 0.22, cloth, 0.65, -0.456], [1, 0.39, cloth, 0.94, 0],
      [1, 0.462, piping, 1.14, 0.05], [0.984, 0.619, cloth, 0.8, 0.342],
      [0.889, 0.846, cloth, 1.08, 0.847], [0.59, 0.97, cloth, 1.03, 0.996]]) {
      const next = ring(r, a, slope);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quilt(m, [low[i], low[j], next[j], next[i]], [light * 0.91, light * 0.91, light, light]);
      }
      low = next;
    }
    const top = { p: [x, y + h, z], uv: [0.5, 0.5], normal: [0, 1, 0] };
    for (let i = 0; i < n; i++)
      quilt(cloth, [low[i], low[(i + 1) % n], top], [1.03, 1.03, 1.11]);
  }
  function book(f, x, y, z, w, h, d, cover) {
    f.box(linen, x, y + h / 2, z, w - 0.018, h * 0.912, d - 0.014);
    for (const side of both) f.box(cover, x + side * (w / 2 - 0.005), y + h / 2, z, 0.01, h, d);
    const front = z + d / 2;
    f.box(cover, x, y + h / 2, front - 0.004, w, h, 0.016);
    for (const b of [0.142, 0.833]) f.box(trim, x, y + b * h, front + 0.005, w + 0.002, 0.01, 0.006);
    if (h > 0.287) pin(f, trim, x, y + h * 0.65, front + 0.005, w * 0.176);
  }

  function chair(f, kit) {
    for (const s of both) {
      for (const z of [-0.218, 0.221]) leg(f, 0.224 * s, z, 0.371);
      f.box(post, s * 0.225, 0.321, 0, 0.053, 0.077, 0.426);
      f.box(oak, s * 0.225, 0.155, 0, 0.025, 0.028, 0.45);
      f.box(post, 0, 0.322, 0.223 * s, 0.419, 0.067, 0.052);
      f.box(oak, 0.222 * s, 0.752, -0.234, 0.067, 0.866, 0.068, -0.052);
      pin(f, trim, 0.222 * s, 0.776, -0.197, 0.025, 0.053);
      f.box(bronze, 0.222 * s, 1.168, -0.256, 0.079, 0.026, 0.08);
      finial(f, 0.222 * s, 1.176, -0.256);
    }
    f.box(post, 0, 0.155, 0, 0.453, 0.022, 0.028);
    board(f, oak, 0, 0.382, 0, 0.566, 0.064, 0.565);
    cushion(f, kit.cloth, 0, 0.405, 0.028, 0.517, 0.069, 0.49);
    board(f, honey, 0, 0.69, -0.231, 0.428, 0.06, 0.065);
    f.box(post, 0, 0.883, -0.251, 0.397, 0.351, 0.05);
    f.box(kit.cloth, 0, 0.892, -0.222, 0.35, 0.326, 0.038);
    for (const s of both) {
      for (let i = 0; i < 6; i++) pin(f, trim, 0.161 * s, 0.752 + i * 0.056, -0.203, 0.008);
      f.beam(oak, [0.002 * s, 1.176, -0.248], [0.218 * s, 1.079, -0.248], 0.06, 0.082);
      f.beam(pine, [0, 1.209, -0.211], [0.191 * s, 1.124, -0.211], 0.016);
    }
    f.box(bronze, 0, 1.18, -0.245, 0.044, 0.082, 0.101);
    pin(f, trim, 0, 1.18, -0.195, 0.016, 0.024);
    board(f, honey, 0, 1.063, -0.25, 0.406, 0.046, 0.074);
    inlay(f, kit, 0, 0.89, -0.202, 0.079, 0.113);
  }

  function stool(f, kit) {
    const points = [];
    for (let i = 0; i < 3; i++) {
      const a = tau * i / 3, at = (r, h) => [sin(a) * r, h, cos(a) * r];
      points.push(at(0.171, 0.143));
      f.beam(oak, at(0.204, 0.031), at(0.122, 0.379), 0.056, 0.056, true);
      f.turn(bronze, ...at(0.204, 0), [[0, 0.037], [0.011, 0.038], [0.051, 0.031]], 1, 8);
      f.rock(honey, ...at(0.14, 0.299), 0.103, 0.125, 0.103);
    }
    for (let i = 0; i < 3; i++) f.beam(post, points[i], points[(i + 1) % 3], 0.029, 0.027);
    f.turn(oak, 0, 0, 0, [[0.332, 0.186], [0.35, 0.23], [0.384, 0.23], [0.399, 0.204]], 1, 20);
    f.turn(kit.cloth, 0, 0, 0, [[0.393, 0.201], [0.416, 0.217], [0.451, 0.193], [0.467, 0.114],
      [0.472, 0.053], [0.464, 0.011]], 1, 20);
    f.rod(bronze, 0, 0.464, 0, 0.034, 0.008, 0.034);
    f.hoop(kit.hem, 0, 0.443, 0, 0.2, 0.004, pi / 2, 0, 0, 20);
    f.hoop(trim, 0, 0.392, 0, 0.217, 0.006, pi / 2);
    for (let i = 0; i < 12; i++) {
      const a = i * pi / 6;
      f.rock(trim, 0.23 * sin(a), 0.367, 0.23 * cos(a), 0.017, 0.017, 0.017);
    }
  }

  function bench(f, kit) {
    for (const s of both) {
      const x = s * 0.726;
      for (const z of [-0.21, 0.21]) {
        leg(f, x, z, 0.358, 0.067);
        f.box(post, x, 0.47, z, 0.069, 0.324, 0.069);
        f.box(trim, x, 0.591, z, 0.079, 0.027, 0.081);
      }
      board(f, oak, x, 0.633, 0, 0.126, 0.069, 0.565);
      f.box(oak, x, 0.168, 0, 0.068, 0.048, 0.415);
      f.box(post, 0, 0.319, s * 0.214, 1.428, 0.082, 0.058);
      for (const z of [-0.201, 0.201])
        f.beam(honey, [x, 0.169, z], [x * 0.73, 0.311, z], 0.032, 0.031);
    }
    f.box(oak, 0, 0.171, 0, 1.503, 0.05, 0.054);
    board(f, oak, 0, 0.371, 0, 1.579, 0.068, 0.529);
    for (let i = -2; i <= 2; i++) pin(f, trim, i * 0.276, 0.319, 0.243, 0.025, 0.027);
    for (const s of both) cushion(f, kit.cloth, s * 0.344, 0.398, 0, 0.678, 0.083, 0.49);
  }

  function coffer(f, kit) {
    for (const x of [-0.307, 0.307]) for (const z of [-0.169, 0.169]) {
      f.box(char, x, 0.047, z, 0.105, 0.094, 0.102);
      f.box(bronze, x, 0.035, z, 0.111, 0.038, 0.105);
    }
    board(f, post, 0, 0.093, 0, 0.782, 0.055, 0.48);
    f.box(char, 0, 0.237, 0, 0.724, 0.252, 0.416);
    for (const s of both) {
      for (let j = -1; j <= 1; j++)
        f.box(j ? cherry : oak, 0, 0.23 + j * 0.073, 0.212 * s, 0.747, 0.07, 0.027);
      f.box(post, 0.358 * s, 0.241, 0, 0.036, 0.245, 0.438);
      f.box(bronze, 0.379 * s, 0.258, 0, 0.02, 0.066, 0.159);
      f.hoop(iron, 0.393 * s, 0.218, 0, 0.063, 0.009, 0, pi / 2, 0, 14);
    }
    board(f, iron, 0, 0.365, 0, 0.77, 0.04, 0.465);
    // A barrel vault. Each curved strap follows the staves around to
    // the rear hinges. The lock and swinging bails are separate fittings.
    const point = (x, i, r) => [x, 0.384 + (0.142 + r) * sin(i * pi / 12), (0.23 + r) * cos(i * pi / 12)];
    const arcs = [[0, 0.751, 0, kit.cloth]];
    for (const s of both) {
      arcs.push([0.243 * s, 0.056, 0.005, bronze], [0.362 * s, 0.043, 0.006, iron]);
      f.box(bronze, 0.243 * s, 0.247, 0, 0.056, 0.284, 0.474);
      for (const h of [0.149, 0.301, 0.359]) pin(f, trim, 0.243 * s, h, 0.238, 0.013);
      for (const z of both) f.box(iron, s * 0.36, 0.23, z * 0.222, 0.049, 0.253, 0.025);
    }
    for (let i = 0; i < 12; i++) {
      for (const [x, w, r, m] of arcs) {
        const a = x - w / 2, b = x + w / 2;
        f.face(m, [point(a, i, r), point(b, i, r), point(b, i + 1, r), point(a, i + 1, r)],
          [[0, i / 12], [1, i / 12], [1, (i + 1) / 12], [0, (i + 1) / 12]], [0.79, 0.79, 1.099, 1.099]);
      }
      for (const s of both) {
        const x = s * 0.376;
        const pair = [point(x, i, 0.003), point(x, i + 1, 0.003)];
        if (s > 0) pair.reverse();
        const panel = [[x, 0.374, 0], ...pair];
        f.face(oak, panel, panel.map(([, h, z]) => [0.5 + 0.73 * z, 0.27 + 0.73 * h]));
        const rim = x + s * 0.002;
        const border = [point(rim, i, 0.006), point(rim, i + 1, 0.006), point(rim, i + 1, -0.014), point(rim, i, -0.014)];
        f.face(iron, s < 0 ? border : border.reverse());
        if (i % 2) f.rock(trim, ...point(0.243 * s, i, 0.006), 0.023, 0.023, 0.023);
      }
    }
    f.box(trim, 0, 0.354, 0.238, 0.129, 0.11, 0.023);
    pin(f, bronze, 0, 0.341, 0.251, 0.046, 0.068);
    f.rod(dark, 0, 0.351, 0.277, 0.023, 0.009, 0.023, pi / 2);
    f.box(dark, 0, 0.334, 0.278, 0.011, 0.025, 0.003);
  }

  function cask(f, kit) {
    const n = 16, dy = 0.811;
    const radius = (h) => 0.292 + 0.053 * sin(pi * h / dy);
    const at = (k, h, b) => [sin(tau * k / n) * (radius(h) + b), h, cos(tau * k / n) * (radius(h) + b)];
    f.turn(char, 0, 0, 0, Array.from({ length: 9 }, (_, i) => [dy * i / 8, radius(dy * i / 8) - 0.011]), 1, n);
    for (let j = 0; j < n; j++) {
      const a = j + 0.012, b = j + 0.988;
      const m = [oak, cherry, honey, oak, post][(j * 7) % 5];
      const u = (j % 5) / 5;
      for (let i = 0; i < 8; i++) {
        const lo = dy * i / 8, hi = dy * (i + 1) / 8;
        f.face(m, [at(a, lo, 0), at(b, lo, 0), at(b, hi, 0), at(a, hi, 0)],
          [[i / 16, u], [i / 16, u + 0.08], [(i + 1) / 16, u + 0.08], [(i + 1) / 16, u]],
          [0.89, 0.59, 0.87, 1.15]);
      }
      f.face(m, [at(a, dy, 0), at(b, dy, 0), at(b, dy, -0.032), at(a, dy, -0.032)]);
    }
    for (const h of [0.056, 0.192, 0.611, 0.761]) {
      f.turn(iron, 0, 0, 0, [-0.031, -0.025, 0.025, 0.031].map((e, i) =>
        [h + e, radius(h + e) + (i % 3 ? 0.01 : -0.008)]), 1, n);
      for (let i = 0; i < n; i += 2) f.rock(bronze, ...at(i, h, 0.01), 0.023, 0.025, 0.023);
    }
    f.rod(oak, 0, 0.77, 0, 0.555, 0.05, 0.555);
    for (let j = -2; j <= 2; j++)
      f.box(char, 0, 0.795, j * 0.094, Math.sqrt(0.27 ** 2 - (j * 0.094) ** 2) * 2, 0.002, 0.004);
    f.rod(post, 0.126, 0.806, -0.092, 0.067, 0.026, 0.067);
    f.rod(bronze, 0, 0.336, 0.347, 0.105, 0.052, 0.105, pi / 2);
    f.rod(trim, 0, 0.336, 0.389, 0.042, 0.079, 0.042, pi / 2);
    f.rod(bronze, 0, 0.317, 0.407, 0.036, 0.094, 0.036);
    f.rod(trim, 0, 0.39, 0.383, 0.018, 0.071, 0.018);
    f.box(kit.enamel, 0, 0.423, 0.383, 0.142, 0.027, 0.028);
    // The brewer's enamel brand is keyed to the household colours.
    f.box(post, 0, 0.517, 0.333, 0.228, 0.134, 0.032);
    inlay(f, kit, 0, 0.517, 0.35, 0.107, 0.065);
    for (const x of [-0.102, 0.102]) for (const y of [0.466, 0.566]) pin(f, trim, x, y, 0.349, 0.009);
  }

  function flowers(f, kit) {
    const rng = Art.random(953);
    f.turn(kit.enamel, 0, 0, 0,
      [[0, 0.178], [0.039, 0.181], [0.058, 0.163], [0.133, 0.208], [0.263, 0.24], [0.309, 0.219],
        [0.354, 0.191], [0.384, 0.208], [0.411, 0.208], [0.413, 0.185], [0.357, 0.166]], 1, 18);
    for (const [h, r] of [[0.056, 0.17], [0.162, 0.219], [0.284, 0.233], [0.384, 0.21]])
      f.hoop(trim, 0, h, 0, r, 0.007, pi / 2, 0, 0, 18);
    for (let i = 0; i < 18; i++) {
      const at = (j, y, r) => [r * sin(j * tau / 18), y, r * cos(j * tau / 18)];
      const a = [at(i + 0.5, 0.181, 0.227), at(i + 0.96, 0.221, 0.241),
        at(i + 0.5, 0.262, 0.241), at(i + 0.04, 0.221, 0.241)];
      f.face(linen, a, undefined, [0.56, 0.94, 1.41, 0.8]);
    }
    f.rod(char, 0, 0.362, 0, 0.349, 0.033, 0.349);
    const tree = [[0, 0.37, 0, 0.057], [0.053, 0.627, -0.041, 0.043], [-0.047, 0.881, -0.05, 0.032],
      [0.032, 1.054, 0.026, 0.025], [-0.027, 1.29, 0, 0.006]];
    f.sweep(post, tree, 8);
    const colors = [0x325737, 0x638246, 0x8a993d, 0x468750];
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4, r = 0.281 - j * 0.014;
      const x = r * cos(a), z = r * sin(a), y = 0.809 + j * 0.057 + rng() * 0.122;
      const base = tree[1 + Math.floor(j / 4)];
      const tip = [x, y, z, 0.004];
      f.sweep(oak, [[...base.slice(0, 3), 0.018], [x * 0.81, y - 0.159, z * 0.81, 0.013], tip], 5);
      for (let i = 0; i < 11; i++) {
        const yaw = a + i * 2.411;
        const w = 0.035 + rng() * 0.019, len = 0.087 + rng() * 0.071;
        const u = sin(yaw), v = cos(yaw), h = rng() * 0.093 - 0.037;
        const b = y - 0.089 + 0.009 * i;
        const root = 1 - 0.19 * (y - b) / 0.159;
        const p = [x * root, b, z * root], q = [x + u * len, b + h, z + v * len];
        const mid = [x + u * len * 0.5, b + h * 0.5 + 0.033, z + v * len * 0.5];
        const side = (s) => [mid[0] + s * v * w, mid[1] - 0.021, mid[2] - s * u * w];
        f.face(colors[i % 4], [p, side(-1), mid], undefined, [0.42, 1.07, 1.42]);
        f.face(colors[i % 4], [q, mid, side(-1)], undefined, [1.19, 0.97, 0.72]);
        f.face(colors[(i + 1) % 4], [p, mid, side(1)], undefined, [0.36, 1.37, 0.91]);
        f.face(colors[(i + 1) % 4], [q, side(1), mid], undefined, [1.37, 0.85, 1.15]);
      }
      for (let k = 0; k < 3; k++) {
        const px = x + 0.067 * sin(k * 2.1), pz = z + 0.064 * cos(k * 2.1);
        f.beam(oak, tip, [px, y + 0.035, pz], 0.006);
        for (let n = 0; n < 5; n++) {
          const t = n * tau / 5;
          const petal = (r, d, h) => [px + r * sin(t) + d * cos(t), y + h, pz + r * cos(t) - d * sin(t)];
          const base = petal(0, 0, 0.034), lip = petal(0.048, 0, 0.074);
          for (const s of both) {
            const arc = [base, petal(0.029, s * 0.019, 0.052), petal(0.043, s * 0.013, 0.071), lip];
            f.face(k ? kit.tint : ivory, s < 0 ? arc : arc.reverse(), undefined,
              s < 0 ? [0.63, 1.26, 1.31, 1.74] : [1.59, 1.04, 0.94, 0.52]);
          }
        }
        f.rock(0xf1af41, px, y + 0.063, pz, 0.032, 0.043, 0.032);
      }
    }
  }

  function candles(f, kit) {
    f.turn(bronze, 0, 0, 0, [[0, 0.216], [0.023, 0.233], [0.057, 0.231], [0.076, 0.18],
      [0.109, 0.122], [0.152, 0.078], [0.246, 0.044], [0.71, 0.029], [0.868, 0.058],
      [0.94, 0.039], [1.272, 0.022]], 1, 12);
    for (const h of [0.167, 0.72, 1.025]) {
      f.turn(kit.enamel, 0, h, 0, [[0, 0.045], [0.042, 0.077], [0.088, 0.057], [0.115, 0.035]], 1, 10);
      f.hoop(trim, 0, h + 0.037, 0, 0.077, 0.006, pi / 2, 0, 0, 10);
    }
    for (let s = -1; s <= 1; s++) {
      const x = s * 0.269, h = s ? 1.077 : 1.266, height = s ? 0.152 - s * 0.024 : 0.193;
      if (s) {
        f.sweep(trim, [[0, 0.841, 0, 0.019], [s * 0.144, 0.841, 0, 0.018],
          [s * 0.222, 0.882, 0, 0.015], [x, 0.964, 0, 0.018], [x, h, 0, 0.02]], 8);
        f.hoop(bronze, s * 0.113, 0.946, 0, 0.103, 0.012, 0, 0, 0, 18);
      }
      f.turn(trim, x, h, 0, [[-0.046, 0.021], [-0.016, 0.054], [0, 0.094],
        [0.017, 0.097], [0.022, 0.091], [0.007, 0.031]], 1, 14);
      f.turn(ivory, x, h, 0, [[0, 0.032], [height, 0.03], [height + 0.003, 0.025], [height - 0.011, 0.001]], 1, 12);
      const y = h + height;
      for (const t of both) f.rock(linen, x + 0.018 * t, y - 0.028, 0.024, 0.023, 0.061 + t * 0.011, 0.021);
      f.rod(dark, x, y + 0.004, 0, 0.006, 0.031, 0.006);
      f.sweep(ember, [[x, y + 0.013, 0, 0.002], [x, y + 0.04, 0, 0.021],
        [x + 0.003, y + 0.062, 0, 0.018], [x + 0.015, y + 0.112, 0, 0.001]], 9);
      f.orb(wax, x, y + 0.043, 0, 0.029, 0.052, 0.044);
    }
  }

  function lute(f, kit) {
    board(f, post, 0, 0.044, 0, 0.573, 0.088, 0.47);
    f.box(oak, 0, 0.455, -0.158, 0.071, 0.793, 0.071);
    f.box(post, 0, 0.831, -0.055, 0.136, 0.061, 0.233);
    finial(f, 0, 0.849, -0.143);
    for (const s of both) {
      f.beam(honey, [0, 0.462, -0.156], [0.211 * s, 0.08, -0.156], 0.038);
      f.box(oak, 0.123 * s, 0.131, 0.041, 0.066, 0.111, 0.293);
      f.box(kit.cloth, 0.123 * s, 0.201, 0.157, 0.069, 0.121, 0.051);
      f.box(bronze, 0.071 * s, 0.821, 0.073, 0.019, 0.051, 0.168);
    }
    // Pear-shaped soundboard and nine staves bent round the bowl.
    const courses = [[0.149, 0.013], [0.156, 0.073], [0.176, 0.121], [0.218, 0.17],
      [0.281, 0.201], [0.356, 0.209], [0.439, 0.194], [0.536, 0.161],
      [0.606, 0.118], [0.667, 0.074], [0.689, 0.047]];
    let prev;
    for (const [y, w] of courses) {
      const rib = Array.from({ length: 10 }, (_, j) => {
        const a = j * pi / 9;
        return [w * cos(a), y, 0.129 - w * sin(a)];
      });
      if (prev) {
        const front = [prev[9], prev[0], rib[0], rib[9]];
        f.face(honey, front, front.map(([u, v]) => [0.39 + v * 0.4, 0.3 + u * 0.48]), [0.89, 1.18, 1.12, 0.91]);
        for (let i = 0; i < 9; i++)
          f.face(i % 2 ? post : cherry, [prev[i], prev[i + 1], rib[i + 1], rib[i]], undefined, [0.79, 1.23, 1.15, 0.89]);
      }
      if (!prev || y === courses.at(-1)[0]) for (let i = 0; i < 9; i++) {
        const end = [rib[i], rib[i + 1], [0, y, 0.129]];
        f.face(post, prev ? end : end.reverse());
      }
      prev = rib;
    }
    for (const s of both)
      f.sweep(kit.enamel, courses.map(([y, w]) => [w * s, y, 0.128, 0.007]), 6);
    f.box(post, 0, 0.855, 0.097, 0.097, 0.396, 0.057);
    f.box(char, 0, 0.842, 0.127, 0.087, 0.423, 0.017);
    for (let i = 0; i < 9; i++) f.box(linen, 0, 0.677 + i * 0.039 + i * i * 0.0007, 0.136, 0.085, 0.004, 0.004);
    f.box(post, 0, 1.119, 0.05, 0.089, 0.187, 0.052, -0.672);
    for (let i = 0; i < 3; i++) {
      const y = 1.085 + i * 0.043, z = 0.078 - i * 0.034;
      f.rod(bronze, 0, y, z, 0.015, 0.153, 0.015, 0, 0, pi / 2);
      for (const s of both) f.rock(kit.enamel, 0.076 * s, y, z, 0.023, 0.04, 0.037);
    }
    f.rod(dark, 0, 0.463, 0.13, 0.146, 0.006, 0.146, pi / 2);
    f.hoop(kit.enamel, 0, 0.463, 0.134, 0.072, 0.009);
    f.hoop(trim, 0, 0.463, 0.137, 0.058, 0.003);
    for (let j = 0; j < 8; j++) {
      const point = (i) => [sin(i * pi / 4) * 0.059, 0.463 + cos(i * pi / 4) * 0.059, 0.136 + 0.00052 * j];
      f.beam(trim, point(j), point(j + 3), 0.004);
    }
    f.box(char, 0, 0.262, 0.14, 0.214, 0.023, 0.022);
    f.box(ivory, 0, 1.048, 0.14, 0.098, 0.012, 0.013);
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 0.014;
      f.beam(silver, [x * 1.57, 0.262, 0.152], [x, 1.048, 0.146], 0.0019);
      pin(f, trim, 1.57 * x, 0.262, 0.152, 0.005);
    }
  }

  function jug(f, kit, x, y, z, size = 1, side = 1) {
    const profile = (m, rows) => f.turn(m, x, y, z, rows.map(([h, r]) => [h * size, r * size]), 1, 14);
    profile(ivory, [[0, 0.071], [0.018, 0.078], [0.047, 0.086], [0.099, 0.105], [0.161, 0.108],
      [0.191, 0.094], [0.243, 0.049], [0.278, 0.044], [0.313, 0.057], [0.317, 0.051], [0.285, 0.033]]);
    profile(kit.enamel, [[0.063, 0.094], [0.1, 0.107], [0.16, 0.109], [0.173, 0.105]]);
    profile(kit.enamel, [[0.293, 0.051], [0.311, 0.059], [0.317, 0.058]]);
    f.sweep(kit.enamel, [[0.089, 0.177], [0.129, 0.187], [0.153, 0.219], [0.149, 0.259], [0.127, 0.275], [0.04, 0.257]]
      .map(([u, v]) => [x + side * u * size, y + v * size, z, 0.013 * size]), 7);
    f.rod(dark, x, y + 0.286 * size, z, 0.088 * size, 0.008, 0.088 * size);
  }
  function plate(f, kit, x, y, z, up = false) {
    // A shallow foot, flared wall and a contrasting rim. The upright
    // pieces rest on the gallery rail and lean against the backboard.
    const a = up ? 1.32 : 0;
    f.turn(ivory, x, y, z, [[0, 0.078], [0.009, 0.089], [0.026, 0.145], [0.04, 0.158],
      [0.046, 0.157], [0.045, 0.143], [0.018, 0.091], [0.017, 0.001]], 1, 16, a);
    f.turn(kit.enamel, x, y, z, [[0.048, 0.155], [0.048, 0.142]], 1, 16, a);
    f.turn(kit.enamel, x, y, z, [[0.026, 0.099], [0.021, 0.087]], 1, 16, a);
    if (up) {
      for (let i = 0; i < 6; i++) {
        const point = (j, r) => [x + r * sin(j * pi / 3), y + r * cos(j * pi / 3) * sin(a) + 0.024 * cos(a),
          z - r * cos(j * pi / 3) * cos(a) + 0.024 * sin(a)];
        f.face(kit.tint, [point(i, 0.017), point(i + 0.31, 0.05), point(i, 0.078), point(i - 0.31, 0.05)]);
      }
    }
  }
  function stem(f, x, y, z) {
    f.turn(bronze, x, y, z, [[0, 0.049], [0.009, 0.051], [0.024, 0.016], [0.077, 0.013],
      [0.101, 0.036], [0.133, 0.059], [0.179, 0.061], [0.184, 0.056], [0.12, 0.043]], 1, 12);
    f.turn(trim, x, y, z, [[0.172, 0.062], [0.181, 0.063], [0.184, 0.056]], 1, 12);
    f.rod(wine, x, y + 0.151, z, 0.105, 0.004, 0.105);
  }
  function deskBase(f, kit, short) {
    const w = short ? 0.764 : 1.532, h = short ? 0.733 : 0.643, z = 0.224;
    for (const x of both) for (const side of both)
      f.turn(post, x * (w * 0.5 - 0.087), 0, side * 0.191, [[0, 0.044], [0.039, 0.062], [0.074, 0.051], [0.1, 0.031]], 1, 8);
    f.box(char, 0, (h + 0.084) / 2, -0.012, w - 0.045, h - 0.084, 0.462);
    board(f, oak, 0, 0.108, 0, w + 0.017, 0.068, 0.539);
    board(f, honey, 0, h - 0.02, 0, w + 0.027, 0.028, 0.514);
    board(f, oak, 0, h + 0.018, 0, w + 0.059, 0.059, 0.609);
    for (const s of both) {
      const x = s * (w / 2 - 0.025);
      f.box(oak, x, h / 2 + 0.052, 0, 0.05, h - 0.117, 0.509);
      f.box(honey, x, h / 2 + 0.052, 0.26, 0.015, h - 0.173, 0.014);
    }
    if (short) {
      for (let i = 0; i < 3; i++) {
        const y = 0.233 + i * 0.184;
        board(f, i === 2 ? cherry : oak, 0, y, z, 0.647, 0.172, 0.058);
        f.box(kit.cloth, 0, y, z + 0.034, 0.59, 0.114, 0.014);
        for (const x of [-0.178, 0.178]) drop(f, x, y + 0.008, z + 0.043);
      }
      const top = h + 0.047;
      jug(f, kit, 0.202, top, -0.074, 0.897, -1);
      for (let i = 0; i < 2; i++) {
        const x = -0.179 + i * 0.026, y = top + 0.03 + i * 0.062;
        const c = i ? kit.cloth : post;
        f.box(linen, x, y, 0.034, 0.257, 0.048, 0.295);
        for (const s of both) f.box(c, x, y + s * 0.026, 0.034, 0.278, 0.01, 0.316);
        f.box(c, x - 0.132, y, 0.034, 0.021, 0.054, 0.312);
        pin(f, trim, x, y, 0.181, 0.024, 0.012);
      }
    } else {
      for (const s of both) {
        const x = 0.352 * s;
        f.box(post, x, 0.375, z, 0.689, 0.448, 0.06);
        f.box(oak, x, 0.375, z + 0.033, 0.618, 0.39, 0.018);
        f.box(kit.cloth, x, 0.375, z + 0.046, 0.538, 0.315, 0.018);
        inlay(f, kit, x, 0.375, z + 0.056, 0.136, 0.122);
        drop(f, 0.147 * s, 0.449, z + 0.056);
        for (const h of [0.244, 0.508]) {
          f.box(bronze, 0.633 * s, h, 0.282, 0.18, 0.038, 0.021);
          pin(f, trim, 0.546 * s, h, 0.292, 0.029);
        }
      }
    }
    return h + 0.0475;
  }
  function library(f, kit, dining = false) {
    const base = deskBase(f, kit, false), top = dining ? 1.629 : 1.982;
    f.box(char, 0, (base + top) / 2, -0.234, 1.416, top - base, 0.039);
    for (const s of both) {
      f.box(oak, s * 0.705, (base + top) / 2, -0.073, 0.058, top - base, 0.371);
      f.box(honey, s * 0.705, (base + top) / 2, 0.121, 0.034, top - base, 0.027);
      pin(f, trim, s * 0.705, top - 0.13, 0.134, 0.027, 0.091);
    }
    board(f, oak, 0, top - 0.019, -0.053, 1.538, 0.079, 0.458);
    board(f, post, 0, top + 0.033, -0.053, 1.607, 0.055, 0.493);
    board(f, honey, 0, top + 0.067, -0.053, 1.673, 0.036, 0.526);
    const interval = dining ? 0.447 : 0.411;
    const palette = [kit.cloth, wine, 0x4d684e, 0xb68855, post, kit.cloth, 0x33456c];
    for (let i = 0; i < (dining ? 2 : 3); i++) {
      const h = base + i * interval;
      if (i) board(f, oak, 0, h - 0.022, -0.037, 1.401, 0.044, 0.408);
      if (dining) {
        for (let j = 0; j < 4; j++) plate(f, kit, (j - 1.5) * 0.328, h + 0.151, -0.134, true);
        f.box(oak, 0, h + 0.032, -0.048, 1.393, 0.061, 0.032);
        if (i) {
          f.box(honey, 0, h + 0.115, 0.119, 1.378, 0.034, 0.029);
          for (const x of [-0.567, -0.311, 0, 0.311, 0.567]) stem(f, x, h, 0.039);
        } else {
          jug(f, kit, -0.418, h, 0.105, 0.863, -1);
          jug(f, kit, 0.411, h, 0.1, 0.948);
          plate(f, kit, 0, h, 0.124);
        }
      } else {
        let left = -0.657;
        // A small stack of folios breaks the line of spines. On the
        // middle shelf a bundle of tied parchment sits on the covers.
        const turn = i === 1, end = turn ? 0.319 : 0.659;
        const rng = Art.random(77 + i * 202);
        for (let j = 0; j < 16; j++) {
          const w = 0.058 + rng() * 0.051, v = 0.227 + rng() * 0.129;
          if (left + w > end) break;
          book(f, left + w / 2, h, -0.025, w, v, 0.216 + rng() * 0.073,
            palette[(j * 5 + i + (j % 4)) % palette.length]);
          left += w + 0.004;
        }
        if (turn) {
          for (let j = 0; j < 3; j++) {
            const x = 0.481 + (j === 1 ? 0.016 : 0), y = h + 0.04 + 0.08 * j;
            const bound = [kit.cloth, wine, 0x47654e][j];
            f.box(linen, x, y, -0.047, 0.262, 0.064, 0.268);
            f.box(bound, x, y, 0.091, 0.275, 0.077, 0.027);
            for (const d of both) {
              f.box(bound, x, y + d * 0.035, -0.036, 0.281, 0.01, 0.288);
              f.box(trim, x + d * 0.104, y, 0.106, 0.008, 0.079, 0.006);
            }
          }
          for (const z of [-0.087, 0.012]) {
            f.rod(ivory, 0.477, h + 0.279, z, 0.079, 0.296, 0.079, 0, 0, pi / 2);
            f.rod(kit.cloth, 0.477, h + 0.279, z, 0.082, 0.032, 0.082, 0, 0, pi / 2);
          }
        }
      }
    }
  }

  // Overhangs fold around the front rail. Woven selvedges, a rolled
  // return and a scalloped hem follow the folds without a second skin.
  function spread(f, kit, lo, hi, bed) {
    const profile = bed
      ? [[-0.391, 0.472], [-0.36, 0.535], [-0.29, 0.566], [-0.122, 0.584], [0.077, 0.579],
        [0.22, 0.57], [0.31, 0.561], [0.356, 0.543], [0.397, 0.485],
        [0.417, 0.428], [0.424, 0.325], [0.424, 0.302], [0.422, 0.281], [0.421, 0.263]]
      : [[-0.417, 0.626], [-0.416, 0.737], [-0.406, 0.786], [-0.399, 0.814], [-0.362, 0.817],
        [0, 0.817], [0.362, 0.817], [0.399, 0.814], [0.406, 0.786], [0.416, 0.722],
        [0.419, 0.622], [0.417, 0.614], [0.418, 0.596], [0.418, 0.58]];
    const cols = bed ? 26 : 13;
    let prev;
    for (let j = 0; j < profile.length; j++) {
      const [z, y] = profile[j];
      const row = Array.from({ length: cols + 1 }, (_, i) => {
        const u = i / cols, x = lo + (hi - lo) * u;
        const r = sin(i * 1.729 + j * 0.17) + 0.427 * sin(i * 2.594 + j * 0.341);
        return [x, y + (bed ? 0.0072 : 0.0012) * r + (j > 9 ? 0.008 * r : 0),
          z + (j > 8 ? 0.009 : 0.0013) * r];
      });
      if (prev) for (let i = 0; i < cols; i++) {
        const end = Math.min(i, cols - 1 - i);
        const m = end === 1 || j === 11 ? linen : end === 0 || j === 13 ? kit.hem : end === 2 ? kit.trim : kit.cloth;
        const a = i / cols, b = (i + 1) / cols, v = (j - 1) / 13, w = j / 13;
        f.face(m, [prev[i], row[i], row[i + 1], prev[i + 1]], [[a, v], [a, w], [b, w], [b, v]],
          [0.811, 0.981, 1.17, 1.042]);
      }
      prev = row;
    }
  }
  function bedstead(f, kit) {
    board(f, oak, 0, 0.341, 0, 1.664, 0.142, 0.799);
    for (const s of both) {
      const x = 0.823 * s, h = s < 0 ? 0.989 : 0.651;
      for (const z of [-0.371, 0.371]) {
        leg(f, x, z, 0.311, 0.061);
        f.box(post, x, (h + 0.27) / 2, z, 0.09, h - 0.27, 0.091);
        for (const y of [0.311, h - 0.039])
          f.box(bronze, x, y, z, 0.093, 0.033, 0.101);
        finial(f, x, h, z);
      }
      const base = 0.357;
      f.box(char, x, (h + base - 0.006) / 2, 0, 0.061, h - base - 0.019, 0.663);
      for (let i = -3; i <= 3; i++) {
        const rise = s < 0 ? (3 - Math.abs(i)) * 0.033 : 0;
        f.box(i % 2 ? oak : cherry, x, (h + base + rise) / 2, 0.092 * i, 0.068, h - base + rise, 0.088);
        f.box(honey, x, h + rise, 0.092 * i, 0.084, 0.04, 0.092);
        if (s < 0) f.rock(trim, x + 0.035, h + rise - 0.099, i * 0.092, 0.024, 0.056, 0.031);
      }
      f.box(honey, 0, 0.289, 0.398 * s, 1.585, 0.029, 0.013);
    }
    cushion(f, ivory, 0, 0.406, 0, 1.603, 0.131, 0.775, kit.hem);
    cushion(f, 0xffefcd, -0.571, 0.511, 0, 0.396, 0.144, 0.623, kit.trim);
    spread(f, kit, -0.391, 0.778, true);
    // The folded lip is heavier than the coverlet underneath.
    f.sweep(kit.hem, [[-0.348, 0.534, -0.365, 0.019], [-0.345, 0.57, -0.275, 0.034],
      [-0.357, 0.583, 0, 0.037], [-0.338, 0.572, 0.271, 0.032], [-0.333, 0.533, 0.363, 0.016]], 9);
  }

  function trestles(f, kit, forge) {
    for (const s of both) {
      const x = 0.577 * s;
      board(f, post, x, 0.045, 0, 0.161, 0.09, 0.698);
      board(f, oak, x, 0.657, 0, 0.104, 0.096, 0.708);
      for (const d of both) {
        f.beam(oak, [x, 0.067, d * 0.228], [x, 0.632, d * 0.087], 0.087, 0.093);
        f.beam(honey, [x, 0.354, 0.144 * d], [x, 0.627, 0.288 * d], 0.051, 0.049);
      }
      f.box(post, x, 0.182, 0, 0.134, 0.118, 0.438);
      f.box(post, 0, 0.671, 0.307 * s, 1.475, 0.066, 0.071);
      f.box(bronze, 0.719 * s, 0.191, 0, 0.033, 0.169, 0.091);
    }
    f.box(oak, 0, 0.19, 0, 1.529, 0.087, 0.106);
    f.box(char, 0, 0.734, 0, 1.621, 0.074, 0.768);
    for (let i = -2; i <= 2; i++)
      board(f, i % 2 ? oak : honey, 0, 0.76, i * 0.158, 1.653, 0.099, 0.155, 0.007);
    for (const x of [-0.746, 0.746]) for (const z of [-0.324, 0.324])
      f.rod(bronze, x, 0.808, z, 0.023, 0.008, 0.023);
    if (forge) workbench(f, kit);
    else feast(f, kit);
  }
  function feast(f, kit) {
    f.box(kit.hem, 0, 0.81, 0, 0.37, 0.008, 0.768);
    spread(f, kit, -0.187, 0.187, false);
    jug(f, kit, -0.037, 0.815, -0.19, 1.109);
    for (const s of both) {
      plate(f, kit, s * 0.421, 0.81, 0.057);
      stem(f, s * 0.594, 0.81, -0.21);
      f.box(post, s * 0.638, 0.818, 0.184, 0.029, 0.017, 0.132);
      f.box(silver, s * 0.641, 0.812, 0.015, 0.031, 0.005, 0.218);
      for (const z of [0.145, 0.221]) f.rod(trim, s * 0.638, 0.827, z, 0.009, 0.004, 0.009);
    }
    const bread = 0xc98835;
    plate(f, kit, 0, 0.817, 0.125);
    f.orb(bread, 0, 0.871, 0.125, 0.19, 0.106, 0.233);
    for (let i = -1; i <= 1; i++)
      f.sweep(0xf8cf75, [[-0.067, 0.899, 0.153 + i * 0.048, 0.002],
        [-0.012, 0.924 - Math.abs(i) * 0.004, 0.125 + i * 0.048, 0.007],
        [0.054, 0.903, 0.098 + i * 0.048, 0.002]], 6);
    for (let i = 0; i < 5; i++) {
      const x = -0.41 + 0.069 * cos(i * 2.4), z = 0.062 + 0.078 * sin(i * 2.4);
      const y = 0.879 + 0.008 * sin(i);
      f.orb([0xcb422a, 0x9ca34e, 0xdb7434][i % 3], x, y, z, 0.083, 0.078, 0.091);
      f.beam(post, [x, y + 0.036, z], [x + 0.016, y + 0.063, z], 0.006);
    }
    const wedge = [[0.346, 0.012], [0.505, 0.025], [0.492, 0.093], [0.456, 0.142]];
    const slice = (k, y) => [wedge[k][0], y, wedge[k][1]];
    f.face(0xe8ad4a, [3, 2, 1, 0].map(i => slice(i, 0.91)));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      f.face(i === 0 || i === 3 ? 0xffdd88 : bread,
        [slice(i, 0.826), slice(i, 0.91), slice(j, 0.91), slice(j, 0.826)]);
    }
    for (const [x, z] of [[0.469, 0.062], [0.431, 0.051], [0.466, 0.11]])
      f.rod(0xc18333, x, 0.91, z, 0.017, 0.002, 0.018);
  }
  function workbench(f, kit) {
    // An oak vice with projecting screw, a workpiece and several curled
    // shavings. Keep the sliding T handle inside the board's envelope.
    f.box(post, -0.54, 0.719, 0.39, 0.365, 0.182, 0.072);
    f.box(kit.enamel, -0.54, 0.72, 0.426, 0.126, 0.101, 0.012);
    f.rod(trim, -0.54, 0.72, 0.428, 0.071, 0.019, 0.071, pi / 2);
    f.box(iron, -0.511, 0.711, 0.438, 0.241, 0.013, 0.016, 0, 0, -0.321);
    board(f, pine, 0.062, 0.843, 0.196, 1.107, 0.067, 0.192);
    f.box(post, 0.234, 0.921, 0.19, 0.296, 0.09, 0.119);
    f.box(silver, 0.197, 0.961, 0.19, 0.024, 0.153, 0.077, 0, 0, -0.48);
    f.hoop(oak, 0.318, 0.988, 0.19, 0.051, 0.018);
    f.rock(oak, 0.133, 0.986, 0.19, 0.046, 0.086, 0.057);
    for (let j = 0; j < 4; j++) {
      const x = -0.251 + j * 0.068, z = 0.192 + sin(j * 4) * 0.041;
      for (let i = 0; i < 12; i++) {
        const point = (k, side) => {
          const r = 0.023 - 0.00113 * k;
          return [x + r * cos(k * 0.695), 0.891 + r * sin(k * 0.695), z + side * 0.011];
        };
        f.face(linen, [point(i, -1), point(i, 1), point(i + 1, 1), point(i + 1, -1)]);
      }
    }
    for (const x of [-0.681, 0.681]) {
      f.box(post, x, 1.179, -0.316, 0.076, 0.811, 0.089);
      f.box(bronze, x, 1.56, -0.316, 0.084, 0.038, 0.096);
    }
    f.box(kit.cloth, 0, 1.209, -0.343, 1.313, 0.603, 0.033);
    for (const y of [0.907, 1.41, 1.54]) board(f, oak, 0, y, -0.287, 1.364, 0.057, 0.076);
    for (let i = 0; i < 4; i++) {
      const x = 0.078 + i * 0.14, h = 1.05 + (i % 2) * 0.081;
      f.box(silver, x, (1.43 + h) / 2, -0.201, 0.023 + i * 0.009, 1.43 - h, 0.017);
      f.rod(honey, x, 1.419, -0.201, 0.051, 0.171, 0.051);
      f.rod(bronze, x, 1.341, -0.201, 0.058, 0.037, 0.058);
      for (const s of both) f.rod(iron, x + s * 0.027, 1.393, -0.231, 0.011, 0.108, 0.011, pi / 2);
    }
    f.box(oak, -0.359, 1.223, -0.21, 0.041, 0.533, 0.044);
    f.box(bronze, -0.359, 1.39, -0.219, 0.073, 0.16, 0.065);
    f.box(iron, -0.359, 1.445, -0.219, 0.317, 0.093, 0.084);
    for (const s of both) {
      const x = -0.359 + 0.152 * s;
      f.box(silver, x, 1.445, -0.219, 0.029, 0.109, 0.099);
      f.rod(trim, -0.359 + s * 0.069, 1.378, -0.228, 0.023, 0.118, 0.023, pi / 2);
    }
  }

  const items = [
    null, chair, stool, (f, k) => deskBase(f, k, true), coffer, flowers, cask, candles, lute,
    bedstead, trestles, (f, k) => trestles(f, k, true), library, (f, k) => library(f, k, true), bench,
  ];
  function build(id, dye = 0) {
    const f = new Form(), colors = FrostBorough.colors;
    const tint = colors[dye] ?? colors[0], cloth = { ...cream, tint };
    const props = {
      tint,
      cloth,
      trim: { ...cloth, scale: 1.73 },
      hem: { ...cloth, scale: 0.42 },
      enamel: { ...trim, tint },
    };
    items[id]?.(f, props);
    return f.bake();
  }
  return { build };
})();
