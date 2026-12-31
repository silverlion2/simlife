"use strict";
// A moored cog and the western light. Ship space has its origin on the
// waterline amidships, +Z towards the bowsprit, +X towards the quay.
Art.harborvessels = (() => {
  const { T, pi, tau, tile, lit, alloy, random } = Art;
  const { abs, sin, cos, max, min, hypot, sqrt } = Math;
  const sides = [-1, 1], sea = -0.4, yaw = -pi / 2;
  const timber = tile(0, 0x9e684a, 1.21),
    walnut = tile(0, 0x634335, 1.14),
    tar = tile(0, 0x423039),
    cedar = tile(0, 0xcd8f53, 1.17),
    teak = tile(0, 0xd9ac7c, 1.38),
    keel = tile(0, 0x38242b),
    teal = tile(0, 0x296878, 1.35),
    scarlet = tile(0, 0xa43e2b, 1.32),
    pitch = tile(1, 0x302b33),
    hemp = tile(1, 0xae895b, 1.27),
    shroud = tile(1, 0x4a3932),
    flax = tile(1, 0xd2b686, 1.26),
    stone = tile(2, 0x969292),
    chalk = tile(2, 0xebdbc7, 1.44),
    wave = tile(1, 0x1b6875, 1.44),
    roof = tile(3, 0x47918e, 1.39),
    rock = tile(4, 0x62606b),
    ember = lit(0xf78d40),
    lamp = lit(0xffdd95);
  const mix = (a, b, k) => a + (b - a) * k;
  const along = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

  // All standing rigging stays in the same batches as the planking.
  class Yard extends Art.waystones.Work {
    constructor(fast) {
      super();
      this.fast = fast;
      const finish = (tint) => fast ? tile(1, tint, 1.32) : alloy(tint);
      this.brass = finish(0xe5a85e);
      this.gold = finish(0xfad38b);
      this.iron = finish(0x47505a);
      this.copper = finish(0xb86741);
      this.bronze = finish(0x47887f);
    }
    line(a, b, r = 0.014, paint = shroud, n = 4) {
      this.sweep(paint, [[...a, r], [...b, r]], n);
    }
    post(paint, a, b, w, d = w) {
      this.beam(paint, a, b, w, d);
    }
  }
  // The deck has sheer, and the hull narrows again below the turn of
  // the bilge. Each station supplies the matching rail, chine and deck.
  const stations = [
    [-4.74, 0.946, 1.927], [-4.19, 1.117, 1.769], [-3.58, 1.276, 1.575],
    [-2.817, 1.413, 1.418], [-1.714, 1.526, 1.332], [-0.57, 1.557, 1.294],
    [0.587, 1.544, 1.298], [1.765, 1.45, 1.334], [2.681, 1.281, 1.424],
    [3.485, 1.012, 1.558], [4.146, 0.596, 1.747], [4.737, 0.061, 1.999],
  ];
  // Relative deck height, half beam, outer coat.
  const planks = [
    [-0.67, 0.28, keel], [-0.31, 0.695, tar], [-0.065, 0.874, scarlet],
    [0.112, 0.951, scarlet], [0.184, 0.976, keel],
    [0.325, 1.003, walnut], [0.444, 1.017, timber], [0.57, 1.024, walnut],
    [0.639, 1.026, tar], [0.76, 1.011, timber], [0.868, 1, teal], [1, 0.982, teal],
  ];
  function shell(f) {
    const rng = random(893);
    for (let i = 0; i < stations.length; i++) {
      const [z, w, h] = stations[i];
      const edge = (j, d, k, n = 0) => {
        const [u, x, y] = stations[j], [v, r] = planks[k];
        return [d * (x * r + n), v * y, u];
      };
      if (i) {
        const [u, x, y] = stations[i - 1], count = f.fast ? 7 : 11;
        for (let k = 0; k < count; k++) {
          const a = 2 * k / count - 1, b = 2 * (k + 1) / count - 1;
          f.face(k % 3 ? teak : cedar, [
            [a * x, y, u], [a * w, h, z], [b * w, h, z], [b * x, y, u],
          ], [[0.124, 0.24], [0.729, 0.24], [0.729, 0.33], [0.124, 0.33]], [0.7, 0.72, 1, 1]);
        }
      }
      for (const d of sides) {
        const rail = (j, lift) => {
          const [t, b, a] = stations[j];
          return [d * b * 0.965, a + lift, t];
        };
        const cap = i < 3 ? 0.162 : 0.341;
        f.post(walnut, rail(i, -0.077), rail(i, cap), 0.093);
        f.rock(f.brass, ...rail(i, cap + 0.024), 0.108, 0.112, 0.107);
        if (i) {
          const last = i <= 3 ? 0.162 : 0.341;
          f.post(cedar, rail(i - 1, last), rail(i, cap), 0.092);
          f.post(tar, rail(i - 1, 0.017), rail(i, 0.017), 0.114);
          if (i > 3) {
            f.post(teal, rail(i - 1, 0.184), rail(i, 0.184), 0.056);
            f.post(timber, along(rail(i - 1, 0), rail(i, 0), 0.5),
              along(rail(i - 1, last), rail(i, cap), 0.5), 0.059);
          }
          for (let k = 1; k < planks.length; k++) {
            const v = rng() * 0.794;
            f.face(planks[k][2], [
              edge(i - 1, d, k - 1), edge(i, d, k - 1), edge(i, d, k), edge(i - 1, d, k),
            ], [[0.18, v], [0.661, v], [0.661, v + 0.117], [0.18, v + 0.117]],
              [0.721, 0.76, 1.245, 1.24]);
          }
        }
        for (const k of [4, 7, 9, 11]) {
          const r = k === 7 ? 0.048 : 0.028;
          const paint = k === 7 ? tar : k === 11 ? cedar : f.brass;
          if (i) f.line(edge(i - 1, d, k), edge(i, d, k), r, paint, 5);
          if (i > 0 && i < 11 && k === 7) {
            const point = edge(i, d, k, r);
            f.rock(f.brass, ...point, 0.056, 0.091, 0.093);
          }
        }
        if (i > 1 && i < 10) {
          const [xx, yy, zz] = edge(i, d, 10, 0.023);
          f.box(f.brass, xx, yy, zz, 0.045, 0.119, 0.113, pi / 4);
          f.box(tar, xx + d * 0.019, yy, zz, 0.028, 0.073, 0.067, pi / 4);
        }
      }
      if (i === 0 || i === stations.length - 1) {
        for (let k = 1; k < planks.length; k++) {
          f.face(planks[k][2], [edge(i, -1, k - 1), edge(i, 1, k - 1), edge(i, 1, k), edge(i, -1, k)]);
        }
      }
    }
    // Counter-hung rudder, iron pintles and a curved stem.
    f.box(walnut, 0, 0.303, -4.971, 0.138, 1.863, 0.42, -0.168);
    f.box(tar, 0, 0.99, -4.819, 0.191, 2.249, 0.174);
    for (const h of [0.477, 0.985, 1.451]) f.box(f.iron, 0, h, -4.874, 0.226, 0.075, 0.415);
    f.sweep(tar, [[0, -0.6, 4.72, 0.076], [0, 0.72, 4.747, 0.094],
      [0, 1.916, 4.76, 0.121], [0, 2.211, 5.052, 0.094], [0, 2.368, 5.32, 0.067]], 7);
    f.sweep(cedar, [[0, 1.626, 3.26, 0.11], [0, 2.203, 4.747, 0.083], [0, 2.881, 6.214, 0.046]], 8);
    for (const d of sides) {
      f.line([0, 2.851, 6.171], [d * 0.996, 1.116, 3.468], 0.018);
      f.line([0, 2.817, 6.122], [d * 0.073, 0.433, 4.764], 0.021, hemp);
      f.sweep(f.brass, [[0, 1.348, 4.786, 0.026], [d * 0.097, 1.925, 4.827, 0.038],
        [d * 0.149, 2.129, 5.062, 0.03], [0, 2.294, 5.328, 0.022]], 5);
    }
    f.rock(f.gold, 0, 2.388, 5.316, 0.203, 0.289, 0.151);
    f.rock(f.gold, 0, 2.881, 6.221, 0.117, 0.162, 0.143);
  }
  function cabin(f) {
    // The sterncastle extends down inside the sheer. Its raised roof is
    // the afterdeck and shares its outer posts with the stern lanterns.
    f.box(walnut, 0, 2.078, -3.844, 1.848, 1.383, 1.799);
    f.box(tar, 0, 2.729, -3.853, 2.127, 0.131, 2.145);
    for (let i = -4; i <= 4; i++) f.box(i % 2 ? teak : cedar, i * 0.231, 2.808, -3.853, 0.229, 0.046, 2.103);
    const pane = (cx, z, dx, dz, r) => {
      const block = (p, x, h, a, b, off, thick) =>
        f.box(p, cx + dx * x + dz * off, h, z + dz * x - dx * off,
          dx ? a : thick, b, dz ? a : thick);
      block(tar, 0, 2.34, 2 * r + 0.108, 0.605, 0, 0.083);
      block(lamp, 0, 2.396, 2 * r, 0.394, 0.033, 0.052);
      block(ember, 0, 2.167, 2 * r, 0.073, 0.039, 0.052);
      for (const k of [-1, 0, 1]) block(walnut, k * r, 2.351, 0.037, 0.534, 0.071, 0.028);
      block(timber, 0, 2.308, 2 * r, 0.041, 0.078, 0.028);
      block(f.brass, 0, 2.053, 2 * r + 0.091, 0.034, 0.08, 0.053);
    };
    for (let i = -1; i <= 1; i++) pane(i * 0.567, -4.746, 1, 0, 0.206);
    for (const d of sides) {
      for (let i = -1; i <= 1; i++) pane(d * 0.939, -3.874 + i * 0.546, 0, d, 0.192);
      for (const z of [-4.81, -4.217, -3.617, -2.971]) {
        f.box(walnut, d * 0.946, 2.983, z, 0.079, 0.384, 0.079);
      }
      f.box(cedar, d * 0.946, 3.177, -3.895, 0.086, 0.082, 1.916);
      f.box(f.brass, d * 1.074, 2.731, -3.854, 0.026, 0.042, 2.134);
      f.box(tar, d * 0.916, 2.261, -2.928, 0.082, 0.939, 0.081);
      f.box(f.copper, d * 0.946, 3.243, -4.814, 0.212, 0.082, 0.201);
      f.rod(lamp, d * 0.946, 3.357, -4.814, 0.184, 0.202, 0.184);
      f.tip(f.iron, d * 0.946, 3.512, -4.814, 0.264, 0.145, 0.264);
      for (const i of sides) f.box(tar, d * 0.946 + i * 0.083, 3.368, -4.814, 0.033, 0.21, 0.026);
      // Running board up the forward bulkhead.
      f.post(walnut, [d * 0.655, 1.367, -2.369], [d * 0.655, 2.789, -2.868], 0.109);
      f.post(tar, [d * 0.258, 1.394, -2.379], [d * 0.258, 2.81, -2.854], 0.073);
      for (let k = 1; k <= 6; k++) f.box(timber, d * 0.457, 1.385 + k * 0.217, -2.36 - k * 0.077, 0.414, 0.067, 0.149);
    }
    for (let i = -2; i <= 2; i++) f.box(tar, i * 0.296, 2.99, -4.822, 0.069, 0.377, 0.063);
    f.box(cedar, 0, 3.174, -4.817, 1.898, 0.082, 0.079);
    f.box(teal, 0, 2.737, -4.932, 2.136, 0.137, 0.055);
    f.box(f.brass, 0, 2.741, -4.967, 2.173, 0.033, 0.025);
    f.box(walnut, 0, 3.031, -3.255, 0.133, 0.551, 0.221);
    f.hoop(cedar, 0, 3.296, -3.117, 0.264, 0.031);
    f.hoop(f.brass, 0, 3.296, -3.09, 0.247, 0.012);
    for (let j = 0; j < 8; j++) {
      const a = j * tau / 8;
      f.line([0, 3.296, -3.108], [sin(a) * 0.362, 3.296 + cos(a) * 0.362, -3.108], 0.019, timber, 5);
    }
    f.rod(f.gold, 0, 3.296, -3.11, 0.109, 0.219, 0.109, pi / 2);
  }
  function cargo(f) {
    f.box(keel, 0, 1.369, 0.482, 1.264, 0.171, 1.395);
    for (const d of sides) {
      f.box(cedar, d * 0.617, 1.458, 0.48, 0.098, 0.085, 1.411);
      f.box(timber, 0, 1.461, 0.48 + d * 0.667, 1.289, 0.086, 0.084);
    }
    for (let k = -4; k <= 4; k++) {
      f.box(walnut, k * 0.132, 1.466, 0.485, 0.042, 0.057, 1.271);
      f.box(timber, 0, 1.467, 0.481 + k * 0.135, 1.175, 0.039, 0.054);
    }
    for (const [x, y, z] of [[0.941, 1.266, 0.259], [0.924, 1.28, 0.861], [-0.836, 1.334, -1.526]]) {
      f.turn(timber, x, y, z, [[0, 0.204], [0.37, 0.251], [0.711, 0.218], [0.711, 0]], 1, 10);
      for (const k of [0.132, 0.554]) f.rod(f.iron, x, y + k, z, 0.481, 0.069, 0.481);
      f.hoop(tar, x, y + 0.717, z, 0.213, 0.016, pi / 2);
    }
    for (const [x, y, z] of [[-0.916, 1.573, 0.01], [-0.957, 1.574, 0.657], [0.617, 1.692, -1.735]]) {
      f.box(cedar, x, y, z, 0.51, 0.573, 0.602);
      for (const d of sides) {
        f.box(walnut, x, y, z + d * 0.211, 0.554, 0.612, 0.059);
        f.box(timber, x + d * 0.26, y, z, 0.035, 0.723, 0.069, 0.751);
      }
    }
    // Fisherman's anchor suspended from its cathead.
    const x = -1.235, z = 3.381;
    f.box(cedar, -0.996, 1.739, z, 0.611, 0.112, 0.143);
    f.line([x, 1.766, z], [x, 1.424, z], 0.034, hemp);
    f.hoop(f.iron, x, 1.392, z, 0.111, 0.035, 0, pi / 2);
    f.rod(f.iron, x, 0.967, z, 0.087, 0.761, 0.087);
    f.box(timber, x, 1.239, z, 0.119, 0.078, 0.561, -0.183);
    for (const d of sides) {
      const at = (v, h) => [x, h, z + v * d];
      f.sweep(f.iron, [[...at(0, 0.594), 0.054], [...at(0.151, 0.625), 0.048],
        [...at(0.289, 0.748), 0.039], [...at(0.327, 0.864), 0.029]], 6);
      f.tip(f.iron, ...at(0.32, 0.883), 0.131, 0.232, 0.159, d * -0.222);
    }
    for (let i = 0; i < 4; i++) f.hoop(hemp, 0.587, 1.487, 2.832, 0.115 + 0.031 * i, 0.021, pi / 2, 0, 0, 10);
  }
  const spars = [
    { z: -1.175, height: 9.636, yard: 7.814, foot: 4.153, width: 1.961, reach: 1.587, a: 0.838 },
    { z: 2.168, height: 7.278, yard: 6.251, foot: 3.44, width: 1.626, reach: 1.266, a: 0.891 },
  ];
  // Each bolt rope follows the yard, never the camera. Leave the
  // shrouds to leeward of the stretched canvas on both masts.
  function yardarm(m, side, lower = 0, extension = 0) {
    const w = side * (mix(m.width, m.reach, lower) + extension);
    return [w * cos(m.a) - 0.202 * sin(m.a), mix(m.yard, m.foot, lower),
      m.z + w * sin(m.a) + 0.202 * cos(m.a)];
  }
  function gunwale(z, d) {
    let i = 1;
    while (i + 1 < stations.length && z > stations[i][0]) i++;
    const [a, b, c] = stations[i - 1], [u, v, w] = stations[i];
    const t = (z - a) / (u - a);
    return [d * mix(b, v, t), mix(c, w, t), z];
  }
  function rigging(f, m, main) {
    const { z, height, yard } = m;
    f.sweep(timber, [[0, 1.23, z, 0.137], [0, 2.223, z, 0.115], [0, yard, z, 0.089],
      [0, height, z, 0.039]], 9);
    for (const y of [1.546, 2.121, yard - 0.323, yard, yard + 0.238, height - 0.067]) {
      const r = y > yard ? 0.092 : 0.136;
      f.rod(y > yard ? f.brass : tar, 0, y, z, 2 * r, 0.117, 2 * r);
    }
    f.rock(f.gold, 0, height, z, 0.129, 0.2, 0.129);
    const center = yardarm(m, 0);
    f.line([0, yard, z], center, 0.077, f.iron);
    f.sweep(cedar, [[...yardarm(m, -1, 0, 0.17), 0.038], [...center, 0.087],
      [...yardarm(m, 1, 0, 0.17), 0.038]], 8);
    for (let i = -4; i <= 4; i++) {
      const edge = i * 0.226;
      const end = (k) => yardarm(m, edge + k / m.width);
      const r = 0.099 - abs(i) * 0.01;
      f.line(end(-0.031), end(0.031), r, i === 0 ? f.brass : shroud, 7);
      f.line(end(-0.036), end(-0.022), r + 0.006, hemp, 7);
    }
    for (const d of sides) f.rock(f.brass, ...yardarm(m, d, 0, 0.17), 0.109, 0.115, 0.127);
    if (main) {
      for (const k of [0, 0.5, 1]) {
        f.rod(f.brass, 0, 9.532 - 0.892 * k, z, 0.131, 0.042, 0.131);
      }
      f.turn(walnut, 0, yard, z, [[0.156, 0.101], [0.245, 0.368], [0.379, 0.425],
        [0.419, 0.43], [0.419, 0.023]], 1, 12);
      f.hoop(f.brass, 0, yard + 0.393, z, 0.432, 0.032, pi / 2);
      f.hoop(timber, 0, yard + 0.577, z, 0.419, 0.027, pi / 2);
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8;
        f.box(tar, 0.413 * sin(a), yard + 0.49, z + 0.413 * cos(a), 0.043, 0.213, 0.043);
      }
    }
    for (const d of sides) {
      const head = [0, yard + 0.689, z];
      f.line(head, yardarm(m, d, 0, 0.118), 0.014, hemp);
      const clew = yardarm(m, d, 1);
      const [w, h, p] = gunwale(clew[2], d);
      f.box(walnut, w * 0.983, h + 0.258, p, 0.107, 0.178, 0.121);
      f.rock(f.brass, w, h + 0.318, p, 0.116, 0.119, 0.102);
      f.line([w, h + 0.318, p], clew, 0.017, hemp);
      f.rock(walnut, ...clew, 0.092, 0.147, 0.101);
      const points = [], top = [d * 0.076, yard - 0.205, z];
      for (let i = 0; i < 4; i++) {
        const aft = d < 0 ? (main ? 2.141 : 2.811) : 1.014;
        const [x, y, u] = gunwale(z - aft + 0.239 * i, d);
        const start = [x + d * 0.102, y + 0.233, u];
        points.push(start);
        f.post(tar, [x * 0.991, y - 0.274, u], [start[0], y + 0.103, u], 0.073);
        f.post(walnut, [x * 0.94, y + 0.077, u], [start[0], y + 0.088, u], 0.066, 0.236);
        f.rock(f.iron, start[0], y + 0.162, u, 0.141, 0.218, 0.113);
        f.line(start, top, 0.019);
        if (!f.fast) f.line(along(start, top, 0.023), start, 0.029, flax);
      }
      const n = main ? 18 : 13;
      for (let j = 1; j < n; j++) {
        const h = 0.917 * j / n;
        f.line(along(points[0], top, h), along(points[3], top, h), 0.012, hemp);
      }
      if (main) f.line([0, yard + 0.251, z], [d * 0.912, 3.117, -4.789], 0.019);
    }
  }
  // The jib is sewn along the inner edge of the headstay.
  const stay = (z) => [0, mix(7.21, 2.861, (z - 2.168) / 4.014) - 0.012, z];
  const throat = stay(3.102), tack = stay(5.917), heel = [0, 3.224, 3.248];
  function standing(f) {
    rigging(f, spars[0], true);
    rigging(f, spars[1], false);
    f.line([0, 8.466, spars[0].z], [0, 7.124, spars[1].z], 0.019, shroud);
    f.line([0, 7.21, spars[1].z], [0, 2.861, 6.182], 0.019);
    f.line(throat, heel, 0.012, flax);
    f.line(heel, [0, 2.267, 4.819], 0.015, hemp);
  }
  function lightStation(f) {
    const rng = random(4986), n = f.fast ? 14 : 18;
    const point = (a, y, r) => [sin(a) * r, y, cos(a) * r];
    const band = (p, y, r, h, bevel = 0.076) => {
      f.turn(p, 0, y, 0, [[0, r - bevel], [h * 0.248, r],
        [h * 0.751, r], [h, r - bevel]], 1, n);
    };
    f.turn(rock, 0, 0, 0, [[-1.16, 2.026], [0.41, 2.045], [1.33, 1.851],
      [1.485, 1.834], [1.49, 0.66]], 1, n);
    for (let i = 0; i < 19; i++) {
      const a = (i + rng() * 0.731) * tau / 19;
      f.rock(rock, ...point(a, 0.103, 1.937), 0.611, 0.493 + rng() * 0.701, 0.317, 0.226, a, 0.246);
    }
    // The neighbouring sea wall stops 2.18 m either side of this round
    // foot. Return a short stone landing to its coping behind the tower.
    f.box(rock, 0, 0.426, 1.241, 4.352, 1.838, 1.845);
    for (const d of sides) {
      for (let i = 0; i < 3; i++) {
        f.box(stone, d * (1.807 - i * 0.727), 1.343, 1.206, 0.719, 0.209, 1.917);
      }
      f.box(stone, d * 2.034, 0.563, 0.304, 0.273, 1.517, 0.241);
    }
    // Raked outer courses, staggered joints and a sloping drip edge.
    function course(y, h, r, s, count, twist, paint) {
      for (let k = 0; k < count; k++) {
        const a = (k + twist) * tau / count, b = a + tau / count - 0.009;
        const bottom = y + 0.013, top = y + h - 0.007;
        const q = 0.781 + 0.369 * rng();
        const u = point(a, bottom, r), v = point(b, bottom, r),
          x = point(b, top, s), z = point(a, top, s);
        f.face(paint, [u, v, x, z], [[0.08, 0.17], [0.784, 0.17], [0.784, 0.594], [0.08, 0.594]],
          [q * 0.736, q * 0.87, q * 1.131, q]);
        f.face(paint, [z, x, point(b, top + 0.018, s - 0.046), point(a, top + 0.018, s - 0.046)],
          undefined, [1, 1, 0.59, 0.62]);
        f.face(paint, [u, z, point(a - 0.005, top, s - 0.049), point(a - 0.005, bottom, r - 0.049)],
          undefined, [0.82, 0.92, 0.28, 0.33]);
      }
    }
    for (let i = 0; i < 4; i++) course(i * 0.339, 0.339, 2.136 - 0.049 * i,
      2.087 - 0.049 * i, n, 0.5 * (i % 2), stone);
    band(f.iron, 1.319, 1.991, 0.162);
    f.turn(stone, 0, 0, 0, [[1.338, 1.536], [1.591, 1.512], [6.811, 0.861], [6.902, 0]], 1, n);
    for (let j = 0; j < 15; j++) {
      const r = 1.578 - j * 0.04365;
      course(1.505 + j * 0.351, 0.351, r, r - 0.04365, n, 0.5 * (j % 2),
        j === 0 ? stone : j === 6 || j === 7 || j === 11 ? wave : chalk);
    }
    for (const y of [3.608, 4.321, 5.371, 5.715]) {
      band(y > 5 ? f.copper : f.brass, y - 0.047, 1.638 - (y - 1.548) * 0.124, 0.097, 0.084);
    }
    // The sea door and its narrow upper lights face the approaching boat.
    function recess(a, base, h, w, r, door) {
      const block = (p, dx, dy, dz, sx, sy, sz) => {
        const x = sin(a) * (r + dz) + cos(a) * dx, z = cos(a) * (r + dz) - sin(a) * dx;
        f.box(p, x, base + dy, z, sx, sy, sz, 0, a);
      };
      block(pitch, 0, h * 0.45, -0.133, w, h * 0.901, 0.248);
      block(door ? timber : wave, 0, h * 0.45, 0.009, w * 0.82, h * 0.87, 0.049);
      for (const d of sides) block(stone, d * w * 0.516, h * 0.43, -0.076, 0.132, h * 0.893, 0.317);
      block(cedar, 0, h * 0.864, -0.064, w * 1.236, 0.101, 0.376);
      block(stone, 0, -0.028, 0.006, w + 0.251, 0.112, 0.382);
      if (door) {
        for (const y of [0.331, 1.233]) block(f.iron, 0, y, 0.048, 0.606, 0.091, 0.032);
        block(f.brass, 0.231, 0.673, 0.116, 0.059, 0.152, 0.081);
        const x = sin(a) * r, z = cos(a) * r;
        f.rod(tar, x, base + h, z, 0.453, 0.518, 0.453, pi / 2, 0, -a);
        f.hoop(f.brass, x + 0.259 * sin(a), base + h, z + 0.259 * cos(a), 0.219, 0.033, 0, a);
        const point = (t, length, relief) => {
          const reach = 0.262 + relief, west = sin(t) * length;
          return [x + sin(a) * reach + cos(a) * west, base + h + cos(t) * length,
            z + cos(a) * reach - sin(a) * west];
        };
        for (let i = 0; i < 8; i++) {
          const t = i * pi / 4;
          for (const d of sides) f.face(d < 0 ? f.copper : f.gold, [
            point(0, 0, 0.038), point(t, i % 2 ? 0.119 : 0.18, 0), point(t + d * pi / 8, 0.061, 0),
          ]);
        }
      } else {
        block(f.brass, 0, h * 0.453, 0.042, 0.043, h * 0.83, 0.031);
        block(f.brass, 0, h * 0.482, 0.041, w * 0.852, 0.046, 0.035);
      }
    }
    recess(2.408, 1.55, 1.781, 0.809, 1.587, true);
    for (let i = 0; i < 5; i++) recess(2.417 + i * tau / 5, 4.491, 0.835, 0.327, 1.211, false);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10;
      f.post(walnut, point(a, 6.078, 0.982), point(a, 6.739, 1.382), 0.136);
      f.post(f.bronze, point(a, 6.118, 1.013), point(a, 6.727, 1.456), 0.054);
    }
    f.turn(tar, 0, 0, 0, [[6.434, 0.931], [6.772, 1.476], [6.911, 1.476], [6.934, 0]], 1, 20);
    band(f.brass, 6.743, 1.501, 0.104);
    f.turn(wave, 0, 0, 0, [[6.914, 0.884], [7.322, 0.856], [7.386, 0]], 1, 12);
    band(f.iron, 7.211, 0.972, 0.187, 0.12);
    for (const y of [7.177, 7.47]) f.hoop(y > 7.2 ? f.brass : tar, 0, y, 0, 1.399, 0.031, pi / 2);
    for (let i = 0; i < 20; i++) {
      const a = i * tau / 20;
      f.box(tar, ...point(a, 7.205, 1.399), 0.048, 0.624, 0.049, 0, a);
      if (!(i % 2)) f.rock(f.brass, ...point(a, 7.517, 1.399), 0.078, 0.114, 0.076);
    }
    // A fixed cage surrounds the revolving bull's-eye lens. Only the
    // luminous batch turns. All opaque hardware stays with the tower.
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * tau / 8;
      f.box(tar, ...point(a, 7.988, 0.812), 0.085, 1.332, 0.089, 0, a);
      f.box(f.brass, ...point(a, 8.017, 0.862), 0.043, 1.298, 0.031, 0, a);
    }
    // The rotating Fresnel drum has stepped radial prisms. Alternating
    // lips retain their amber gradient when the sky falls dark.
    const prism = (a, j, v) => {
      const t = j + v - 5;
      const radius = 0.457 - 0.017 * abs(t) + 0.094 * v;
      return point(a, 7.991 + 0.118 * t, radius);
    };
    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16, next = a + tau / 16;
      for (let j = 0; j < 10; j++) {
        const power = 1.013 - 0.091 * abs(j - 4.511) - 0.167 * abs(sin(a));
        f.face(j === 0 || j === 9 ? ember : lamp, [prism(a, j, 0), prism(next, j, 0),
          prism(next, j, 1), prism(a, j, 1)], undefined, [0.709 * power, 0.652 * power, 1.329 * power, 1.347 * power]);
        f.face(ember, [prism(a, j, 1), prism(next, j, 1), prism(next, j + 1, 0), prism(a, j + 1, 0)]);
      }
    }
    for (const d of sides) {
      const c = 7.996;
      f.rod(lit(0xffc66c), 0, c, d * 0.477, 0.674, 0.217, 0.674, pi / 2);
      f.hoop(lit(0xad5e25), 0, c, d * 0.532, 0.364, 0.064);
      f.hoop(ember, 0, c, d * 0.566, 0.364, 0.042);
      f.rod(lit(0xfffce3), 0, c, d * 0.64, 0.446, 0.131, 0.446, pi / 2);
      for (let i = 0; i < 3; i++) {
        f.hoop(i === 2 ? lamp : lit(0xffedb1), 0, c, d * (0.683 - i * 0.031), 0.213 + 0.047 * i, 0.026);
      }
    }
    for (const y of [7.401, 8.564]) f.hoop(f.brass, 0, y, 0, 0.497, 0.051, pi / 2);
    band(f.bronze, 8.541, 0.962, 0.183, 0.158);
    f.turn(tar, 0, 0, 0, [[8.61, 0.817], [8.691, 1.218], [8.762, 1.204]], 1, 16);
    f.turn(roof, 0, 0, 0, [[8.744, 1.211], [8.917, 0.889], [9.288, 0.441],
      [9.724, 0.154], [9.795, 0]], 1, 16);
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      f.rock(f.brass, ...point(a, 8.749, 1.225), 0.117, 0.113, 0.113);
      f.sweep(f.bronze, [[...point(a, 8.749, 1.227), 0.046], [...point(a, 8.94, 0.893), 0.041],
        [...point(a, 9.313, 0.447), 0.032], [...point(a, 9.739, 0.166), 0.026]], 5);
    }
    f.turn(f.brass, 0, 0, 0, [[9.702, 0.175], [9.781, 0.141], [9.867, 0.063],
      [10.063, 0.049], [10.529, 0]], 1, 9);
    f.rock(f.gold, 0, 10.039, 0, 0.218, 0.239, 0.218);
    const root = f.bake();
    root.name = "Harbor light";
    root.position.set(-24.4, sea, 118.53);
    const beam = root.children.find((m) => m.material === lamp.material);
    beam.name = "Revolving glass";
    const glow = f.fast ? null : Art.halo(0xffbe67, 4.24, 0.303);
    if (glow) {
      glow.position.set(0, 7.985, 0);
      root.add(glow);
    }
    return { root, beam, glow };
  }
  // One private sailcloth atlas holds both square sails, the jib and
  // the player's ensign. A change of stitching repaints only the fly.
  const cloth = [[6, 6, 401, 454], [422, 6, 339, 407], [422, 432, 339, 324], [6, 482, 399, 270]];
  function star(c, r, dark, light) {
    const place = (a, l) => [r * sin(a) * l, r * cos(a) * l];
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4;
      for (const d of sides) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(...place(a, i % 2 ? 0.714 : 1));
        c.lineTo(...place(a + d * pi / 8, 0.329));
        c.closePath();
        c.fillStyle = d > 0 ? light : dark;
        c.fill();
      }
    }
  }
  function sailcloth(c, i) {
    const [x, y, w, h] = cloth[i];
    const navy = i === 1 ? "#8a3729" : "#285464";
    c.save();
    c.translate(x, y);
    const weave = c.createLinearGradient(0, 0, 0, h);
    weave.addColorStop(0, "#bc9164");
    weave.addColorStop(0.29, "#f6ddb1");
    weave.addColorStop(0.66, "#ead1a5");
    weave.addColorStop(1, "#bb895d");
    c.fillStyle = weave;
    c.fillRect(-4, -4, w + 8, h + 8);
    const strips = i === 2 ? 6 : 9;
    for (let j = 0; j < strips; j++) {
      const u = w * j / strips, b = w / strips;
      c.fillStyle = j % 2 ? "#562a1a0f" : "#fff3c50f";
      c.fillRect(u, 0, b, h);
      c.fillStyle = "#5d321553";
      c.fillRect(u, 0, 2, h);
      c.fillStyle = "#fff8d97f";
      c.fillRect(u + 2, 0, 1, h);
      for (let k = 0; k < h; k += 8) {
        c.fillStyle = "#3f1f1843";
        c.fillRect(u + 4, k, 1, 4);
      }
    }
    if (i === 2) {
      c.strokeStyle = "#a4432e";
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(12, 0); c.lineTo(12, h - 13); c.lineTo(w, h - 13); c.stroke();
      c.strokeStyle = "#955238";
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(4, 11); c.lineTo(w - 11, h - 4); c.stroke();
    } else {
      for (const [inset, line, tint] of [[3, 6, "#714431"], [15, 19, navy], [26, 4, "#c9974d"], [35, 2, navy]]) {
        c.strokeStyle = tint;
        c.lineWidth = line;
        c.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
      }
      c.save();
      c.translate(w / 2, h * 0.459);
      for (const [r, stroke, tint] of [[0.282, 3, navy], [0.245, 13, navy], [0.199, 2, "#9f602f"]]) {
        c.beginPath();
        c.arc(0, 0, r * w, 0, tau);
        c.strokeStyle = tint;
        c.lineWidth = stroke;
        c.stroke();
      }
      if (!i) star(c, w * 0.358, "#103845", "#4e878e");
      else {
        c.strokeStyle = "#833020"; c.lineWidth = 19;
        c.beginPath();
        c.arc(0, -w * 0.204, w * 0.065, 0, tau); c.stroke();
        c.beginPath();
        c.moveTo(0, -w * 0.159); c.lineTo(0, w * 0.236);
        c.moveTo(-w * 0.145, -w * 0.07); c.lineTo(w * 0.145, -w * 0.07);
        c.moveTo(-w * 0.183, w * 0.067);
        c.quadraticCurveTo(0, w * 0.342, w * 0.183, w * 0.067); c.stroke();
      }
      c.restore();
      for (let j = 0; j < 10; j++) {
        const u = w * (j + 0.5) / 10;
        c.fillStyle = "#e8c17d";
        c.fillRect(u - 2, h - 20, 4, 9);
        c.fillStyle = "#493224";
        c.fillRect(u - 2, 4, 4, 8);
        c.fillRect(u - 2, h * 0.789, 4, 5);
        c.fillRect(u - 1, h * 0.79, 2, 19);
      }
    }
    c.fillStyle = "#3b211320";
    for (let j = 0; j < h; j += 3) c.fillRect(0, j, w, 1);
    c.restore();
  }
  function heraldry(map, s, data) {
    const staff = s?.flagstaff;
    const ink = staff?.level && !staff.hidden && s.stitch?.on ? s.stitch.dots : null;
    if (data.ink === ink && data.edge === s?.stitch?.edge && data.dye === staff?.dye && data.painted) return;
    data.ink = ink;
    data.edge = s?.stitch?.edge;
    data.dye = staff?.dye;
    data.painted = true;
    const sewn = typeof ink === "string" && ink.length === 625 && ink !== FrostStitch.blank && !/[^0-7]/.test(ink);
    const [x, y, w, h] = cloth[3], c = map.image.getContext("2d");
    const color = sewn ? FrostFlagstaff.colors[data.dye] ?? 0x225fb1 : 0xac3428;
    const gold = (sewn && ["#f0bd6b", "#91e3af", "#ff9361", "#b4ecff", "#ffe492"][data.edge]) || "#ffd487";
    c.save(); c.translate(x, y);
    c.fillStyle = "#" + color.toString(16).padStart(6, "0");
    c.fillRect(-4, -4, w + 8, h + 8);
    for (const [gap, line] of [[8, 12], [23, 3]]) {
      c.strokeStyle = gold;
      c.lineWidth = line;
      c.beginPath(); c.moveTo(w - gap, gap); c.lineTo(gap, gap); c.lineTo(gap, h - gap);
      c.lineTo(w - gap, h - gap); c.lineTo(293 - gap, h * 0.5); c.closePath(); c.stroke();
    }
    c.translate(153, 135);
    if (sewn) {
      c.fillStyle = "#162033"; c.fillRect(-104, -104, 208, 208);
      c.strokeStyle = gold; c.lineWidth = 3; c.strokeRect(-105, -105, 210, 210);
      c.translate(-100, -100);
      FrostFlagstaffArt.stitches(c, ink, 8);
    } else star(c, 102, "#e39a4b", "#fff1bc");
    c.restore();
    map.needsUpdate = true;
  }
  function fabric() {
    const map = Art.texture(768, (c) => {
      c.fillStyle = "#fff3db";
      c.fillRect(0, 0, 768, 768);
      for (let i = 0; i < 3; i++) sailcloth(c, i);
    });
    map.anisotropy = 4;
    // Backlight through flax is intentionally weaker than sunlight.
    const material = new T.MeshPhongMaterial({
      map, emissiveMap: map, emissive: 0x666058, shininess: 6, specular: 0x171310,
      side: T.DoubleSide, vertexColors: true,
    });
    return { material, tint: 0xffffff };
  }
  const start = [2.25, sea, 115.86];
  // The shore end wraps a real 105 mm radius bollard. Interpolate each
  // vertex between the floating bitt and a fixed point on the quay.
  function warp(f, fabric, from, shore, bind) {
    const b = f.start(fabric), first = b.p.length / 3;
    const line = [], weight = [], n = f.fast ? 4 : 6;
    const to = [119.25 - start[2], 1.49 - sea, start[0] - shore];
    const angle = Math.atan2(from[2] - to[2], to[0] - from[0]);
    const eye = [to[0] + 0.128 * sin(angle), to[1] - 0.033, to[2] + 0.128 * cos(angle)];
    for (let i = 0; i < 10; i++) {
      const t = i / 10, p = along(from, eye, t);
      p[1] -= 0.879 * t * (1 - t);
      line.push([...p, 0.026]);
      weight.push(t);
    }
    for (let i = 0; i < 15; i++) {
      const a = angle + i * tau / 12;
      line.push([to[0] + 0.128 * sin(a), eye[1] - i * 0.0045, to[2] + 0.128 * cos(a), 0.025]);
      weight.push(1);
    }
    f.sweep({ material: fabric.material, tint: 0x94704c }, line, n);
    for (let i = first; i < b.p.length / 3; i++) {
      b.uv[2 * i] = 0.923;
      b.uv[2 * i + 1] = 0.446;
      bind.push({ i, weight: weight[Math.floor((i - first) / (n + 1))],
        world: new T.Vector3(start[0] - b.p[3 * i + 2], start[1] + b.p[3 * i + 1], start[2] + b.p[3 * i]) });
    }
  }
  function running(ship, fast) {
    const f = new Yard(fast), paint = fabric(), b = f.start(paint);
    const unit = new T.Vector3(0, 1, 0), point = new T.Vector3();
    const rig = { map: paint.material.map, wind: {}, inverse: new T.Matrix4(), point,
      sheets: [], flying: [], bind: [], stamp: {} };
    function clothGrid(id, nx, ny, shape) {
      const [x, y, w, h] = cloth[id];
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const k = b.p.length / 3, u = i / nx, v = j / ny;
          const [a, d, ao] = shape(k, u, v);
          f.vertex(b, point, unit, (x + a * w) / 768, 1 - (y + d * h) / 768, ao);
          if (i && j) b.idx.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
        }
      }
    }
    spars.forEach((m, index) => {
      const x = -sin(m.a), z = cos(m.a);
      clothGrid(index, fast ? 14 : 24, fast ? 12 : 19, (i, u, v) => {
        const across = sin(pi * u), down = sin(pi * v), fold = cos(18 * pi * u + 0.31 * sin(13 * v));
        const p = yardarm(m, (2 * u - 1) * (1 - 0.027 * down), v);
        const hem = 0.5 + 0.5 * cos(10 * pi * u);
        p[1] += v * v * across * (0.084 + 0.075 * hem);
        point.fromArray(p);
        rig.sheets.push({ i, x, z, u, v, crease: 0.016 * fold * min(1, 7 * v) * across,
          free: across * (0.709 * down + 0.211 * v) + 0.084 * down, phase: 8.733 * u - 5.41 * v });
        return [u, v, 0.974 + 0.052 * fold - 0.117 * (1 - across)];
      });
    });
    clothGrid(2, fast ? 9 : 15, fast ? 7 : 11, (i, u, v) => {
      u *= 0.997;
      const p = along(along(throat, heel, v), tack, u);
      point.fromArray(p);
      rig.sheets.push({ i, x: -1, z: 0, u, v, crease: 0,
        free: (0.651 * sin(pi * v) + 0.145 * v) * sin(pi * u), phase: 5.51 * v - 2.3 * u });
      return [u, v * (1 - u) + u, 1 - 0.15 * v];
    });
    clothGrid(3, fast ? 15 : 22, fast ? 10 : 14, (i, u, v) => {
      u *= 1 - 0.251 * (1 - abs(2 * v - 1));
      rig.flying.push({ i, u, v });
      point.set(0, 9.532 - v * 0.892, spars[0].z);
      return [u, v, 1.077];
    });
    for (const d of sides) {
      const [x, y, z] = gunwale(d > 0 ? 4.031 : -3.864, 1);
      warp(f, paint, [x, y + 0.366, z], d > 0 ? -2.7 : 7.2, rig.bind);
    }
    const mesh = f.bake().children[0], g = mesh.geometry;
    rig.mesh = mesh;
    rig.rest = g.attributes.position.array.slice();
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 5.213, 0), 7.713);
    mesh.name = "Canvas and moorings";
    ship.add(mesh);
    return rig;
  }
  function setSail(rig, ship, t, air) {
    const g = rig.mesh.geometry, p = g.attributes.position;
    const x = air?.x ?? -0.299, z = air?.z ?? -0.496;
    const pressure = air?.strength ?? 0.571;
    const flutter = t * 3.513;
    const base = rig.rest;
    for (const s of rig.sheets) {
      const i = s.i, normal = x * s.x + z * s.z;
      const swell = 0.241 + 0.151 * normal + 0.029 * sin(flutter + s.phase) * pressure;
      const lift = s.free * swell + s.crease;
      p.setXYZ(i, base[3 * i] + s.x * lift, base[3 * i + 1] + 0.218 * lift * lift, base[3 * i + 2] + s.z * lift);
    }
    // At a dead calm the ensign hangs closer to the mast. Its broad
    // face and the split tips turn together when the crosswind changes.
    const length = hypot(x, z), a = length < 0.001 ? -0.6 : x / length;
    const b = length < 0.001 ? -0.8 : z / length;
    for (const s of rig.flying) {
      const { i, u, v } = s;
      const wave = 5.412 * t - 9.742 * u + 1.407 * v;
      const reach = 0.039 + u * (1.105 + pressure * 0.316);
      const sway = u * ((0.064 + 0.121 * pressure) * sin(wave) + 0.035 * sin(1.776 * wave));
      const rise = u * (0.047 * sin(wave) - (1 - pressure) * 0.157);
      p.setXYZ(i, a * reach - b * sway, base[3 * i + 1] + rise, spars[0].z + b * reach + a * sway);
    }
    rig.inverse.copy(ship.matrix).invert();
    for (const knot of rig.bind) {
      const v = rig.point.copy(knot.world).applyMatrix4(rig.inverse), i = knot.i, q = knot.weight;
      p.setXYZ(i, mix(base[3 * i], v.x, q), mix(base[3 * i + 1], v.y, q), mix(base[3 * i + 2], v.z, q));
    }
    p.needsUpdate = true;
    // Same area weighting as indexed BufferGeometry. Keep the reusable
    // vectors of the static mesh builder out of the per-frame path.
    areaNormals(g.index.array, p.array, g.attributes.normal);
  }
  function areaNormals(index, p, normal) {
    const n = normal.array;
    n.fill(0);
    for (let i = 0; i < index.length; i += 3) {
      const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z;
      n[b] += x; n[b + 1] += y; n[b + 2] += z;
      n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let i = 0; i < n.length; i += 3) {
      const x = n[i], y = n[i + 1], z = n[i + 2];
      const k = 1 / sqrt(x * x + y * y + z * z || 1);
      n[i] *= k; n[i + 1] *= k; n[i + 2] *= k;
    }
    normal.needsUpdate = true;
  }
  const fitting = new WeakMap();
  function build(view) {
    const group = new T.Group();
    const fast = (Art.detail ?? view.quality) === "fast";
    const f = new Yard(fast);
    shell(f);
    cabin(f);
    cargo(f);
    standing(f);
    for (const z of [4.031, -3.864]) {
      const [x, y] = gunwale(z, 1);
      f.box(tar, x, y + 0.21, z, 0.136, 0.506, 0.151);
      f.box(f.brass, x, y + 0.447, z, 0.175, 0.091, 0.298);
      for (const k of [-1, 0, 1]) f.hoop(hemp, x, y + 0.354 + k * 0.032, z, 0.091, 0.02, pi / 2);
    }
    const ship = f.bake();
    ship.name = "Harbor merchant";
    ship.position.fromArray(start);
    ship.rotation.order = "YXZ";
    const light = lightStation(new Yard(fast));
    const rig = running(ship, fast);
    group.name = "Quayside fittings";
    group.userData.ship = ship;
    group.userData.light = light.root;
    group.add(ship, light.root);
    group.traverse((o) => {
      // Like the market and distant houses these lie beyond the
      // travelling warrior's shadow bounds. No extra shadow pass.
      if (o.isMesh) o.castShadow = o.receiveShadow = false;
      o.updateMatrix();
      if (o !== light.beam && !o.isSprite) o.matrixAutoUpdate = false;
    });
    fitting.set(group, { rig, ship, light, fast });
    step(view, group, 0);
    return group;
  }

  // Sampling absolute weather time keeps paused photographs, skipped
  // frames and travel away from the harbour independent of frame rate.
  function step(view, group, dt) {
    const data = fitting.get(group);
    const { rig, ship, light, fast } = data;
    if (view.frozen && data.t !== undefined) return;
    const quiet = view.feedback === 0 || view.feedback === false;
    const air = quiet ? null : FrostFlagstaffArt.breeze(view, yaw, rig.wind);
    const time = quiet ? 0 : (air?.time ?? view.game.range?.time ?? view.game.time ?? 0);
    const t = fast ? Math.floor(30 * time) / 30 : time;
    heraldry(rig.map, view.game.s, rig.stamp);
    if (data.t === t && data.x === air?.x && data.z === air?.z && data.quiet === quiet) return;
    data.t = t;
    data.x = air?.x;
    data.z = air?.z;
    data.quiet = quiet;
    const swell = quiet ? 0 : 0.781 + 0.477 * (air?.strength ?? 0.53);
    const lift = 0.056 * sin(1.191 * t) + 0.021 * sin(2.142 * t + 0.32);
    ship.position.y = sea + swell * lift;
    ship.rotation.set(swell * 0.009 * sin(1.093 * t + 0.391), yaw,
      swell * (0.019 * sin(1.519 * t) + 0.007 * sin(0.831 * t + 0.809)), "YXZ");
    ship.updateMatrix();
    setSail(rig, ship, t, air);
    const a = light.beam.rotation.y = 2.294 + 0.413 * t;
    if (light.glow) {
      const eye = view.camera?.position;
      const dusk = view.rangeGround?.userData.highlands?.lanes?.lamp?.value ?? 0.37;
      const dx = (eye?.x ?? -9) - light.root.position.x, dz = (eye?.z ?? 101) - light.root.position.z;
      const sight = (sin(a) * dx + cos(a) * dz) / max(0.01, hypot(dx, dz));
      light.glow.material.opacity = (0.181 + 0.438 * dusk) * (0.683 + 0.712 * sight ** 6);
    }
  }
  return { build, step };
})();
