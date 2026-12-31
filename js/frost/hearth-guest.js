"use strict";
// The three seats use the same +Z facing and a ground-level pivot. The
// bench is measured from the centre of either cushion, not the centre seam.
Art.hearthGuest = (() => {
  const { T, pi, tau, Form, pelt, alloy, hide } = Art;
  const { sin, cos, sqrt, abs, min, max } = Math;
  const { mount, leaf } = Art.craft;
  const both = [-1, 1];
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const mix = (a, b, k) => a + (b - a) * k;
  const blend = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k).getHex();
  const tone = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
  const brass = alloy(0xc28e4d), light = alloy(0xf7ce84), silver = alloy(0xe3e2c9);
  const sole = hide(0x231b19), seam = hide(0x80512d);
  // Skin, hair, highlights, wool, facing, iris, shoulder, height, pitch.
  const cuts = [
    [0xba7754, 0x37231e, 0xa88670, 0x1f3944, 0x934729, 0x34656a, 0.195, 1.03, 0.064],
    [0x965638, 0x201618, 0x6c4230, 0x692937, 0xc4632b, 0x57351d, 0.176, 0.975, 0.092],
    [0xe4a782, 0x241a1f, 0x6c4844, 0x1e4636, 0x8a9c59, 0x583321, 0.168, 0.994, 0.127],
    [0xd8885b, 0x6d2819, 0xd87236, 0x2f394d, 0xa34425, 0x256a72, 0.181, 1.02, 0.058],
    [0xb47854, 0x6e6863, 0xe3c9a7, 0x522633, 0x8e6237, 0x5f4828, 0.181, 0.963, 0.163],
    [0xc98256, 0x44201d, 0xab5c34, 0x1c3a58, 0x227479, 0x453021, 0.166, 0.986, 0.104],
  ];
  function tailor(i, dye) {
    const [skin, hair, shine, wool, trim, iris, width, height, lean] = cuts[i];
    const house = FrostBorough.colors[dye];
    const coat = blend(wool, tone(house, 0.38), 0.24);
    const band = blend(trim, house, 0.52);
    const leather = hide([0x39221d, 0x582e1f, 0x634126, 0x321c19, 0x552e1f, 0x47271a][i]);
    const linen = i === 0 ? 0xa49275 : i === 4 ? 0xd2b68d : 0xe2ccaa;
    return { i, skin: Art.complexion(skin), hair, shine, iris, coat, band, linen, leather, width, height, lean };
  }
  function joint(parent, f, name, x = 0, y = 0, z = 0) {
    const node = mount(parent, f, x, y, z);
    node.name = name;
    return node;
  }

  // Smooth, closed sections allow a flattened seat, bent knees and
  // fitted sleeves. Adjacent panels share the tangent across their seam.
  function panels(f, paint, cols, rows, point, closed = true) {
    const n = cols + 1, points = [], shade = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, ao = 1] = point(i / cols, j / rows, j);
        points.push(vec(x, y, z));
        shade.push(ao);
      }
    const b = f.start(paint), first = b.p.length / 3;
    const tx = vec(), ty = vec();
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const k = j * n + i;
        const a = i ? k - 1 : closed ? k + cols - 1 : k;
        const c = i < cols ? k + 1 : closed ? k - cols + 1 : k;
        tx.subVectors(points[c], points[a]);
        ty.subVectors(points[j < rows ? k + n : k], points[j ? k - n : k]);
        f.vertex(b, points[k], tx.cross(ty).normalize(), 3 * i / cols, 1.791 * j / rows, shade[k]);
        if (i && j) {
          const h = first + k;
          b.idx.push(h - n - 1, h - n, h, h - n - 1, h, h - 1);
        }
      }
    }
  }
  // Height, half-width, half-depth, forward and lateral offset.
  function rings(f, paint, rows, count = 18) {
    panels(f, paint, count, rows.length - 1, (u, v, j) => {
      const [y, w, r, z = 0, x = 0] = rows[j];
      return [x + w * sin(tau * u), y, z + r * cos(tau * u)];
    });
  }
  function leg(parent, p, d, seat) {
    const { i, coat, leather, band } = p, f = new Form();
    const trousers = pelt(blend(0x231e27, coat, 0.36));
    const spread = [0.149, 0.117, 0.098, 0.127, 0.138, 0.111][i];
    const offset = d * sin(1.69 * i + 0.92);
    const x = d * (spread + 0.011 * offset);
    const z = 0.411 + 0.026 * offset;
    const knee = 0.552 + (p.height - 1) * 0.231 + 0.009 * offset;
    const ankle = 0.416 + 0.047 * offset;
    const rows = [
      [-0.112, seat + 0.082, 0.048, 0.046], [-0.069, seat + 0.092, 0.089, 0.088],
      [0.029, seat + 0.101, 0.101, 0.103], [0.105, seat + 0.099, 0.096, 0.099],
      [0.193, seat + 0.094, 0.091, 0.092], [0.239, seat + 0.091, 0.086, 0.089],
      [z - 0.106, knee + 0.009, 0.078, 0.086], [z - 0.071, knee, 0.076, 0.081],
      [z - 0.057, knee, 0.078, 0.083], [z - 0.041, knee, 0.072, 0.071],
      [z - 0.026, knee, 0.074, 0.076], [z, knee, 0.073, 0.074],
      [z + 0.041, knee, 0.066, 0.067], [z + 0.068, knee, 0.049, 0.053],
      [z + 0.082, knee, 0.022, 0.032], [z + 0.086, knee, 0.002, 0.003],
    ];
    const thigh = (u, v, j) => {
      const [at, y, w, r] = rows[j], t = tau * u;
      const tuck = 0.0024 * sin(t * 7 + v * 11) * sin(v * pi);
      const hip = mix(d * 0.094, x, min(1, max(0, (at + 0.035) / z)));
      return [hip - (w + tuck) * sin(t), y + (r + tuck) * cos(t), at, 0.871 + 0.14 * cos(t)];
    };
    panels(f, trousers, 18, rows.length - 1, thigh);
    f.sweep(pelt(tone(coat, 1.22)), rows.slice(2, 13).map((_, j) => {
      const [x, y, z] = thigh(d > 0 ? 0.756 : 0.244, (j + 2) / (rows.length - 1), j + 2);
      return [x + d * 0.0013, y, z, 0.0027];
    }), 5);
    rings(f, trousers, [
      [0.306, 0.056, 0.071, ankle, x], [knee - 0.132, 0.065, 0.079, z, x],
      [knee - 0.109, 0.07, 0.073, z, x], [knee - 0.091, 0.068, 0.067, z, x],
      [knee - 0.063, 0.075, 0.074, z, x], [knee - 0.046, 0.068, 0.074, z, x],
      [knee, 0.068, 0.077, z, x],
    ]);
    joint(parent, f, "seated-leg");
    const boot = new Form();
    for (const [mat, h, scale] of [[sole, 0, 1], [seam, 0.021, 0.98]]) {
      rings(boot, mat, [
        [h, 0.058 * scale, 0.132, 0.052], [h + 0.004, 0.062 * scale, 0.137, 0.053],
        [h + 0.016, 0.063 * scale, 0.138, 0.053], [h + 0.022, 0.06 * scale, 0.135, 0.053],
      ], 24);
    }
    rings(boot, leather, [
      [0.037, 0.059, 0.135, 0.053], [0.06, 0.059, 0.132, 0.054],
      [0.074, 0.057, 0.119, 0.049], [0.086, 0.054, 0.101, 0.035],
      [0.105, 0.052, 0.083, 0.018], [0.134, 0.052, 0.069, 0.002],
      [0.159, 0.056, 0.067], [0.185, 0.052, 0.061], [0.211, 0.057, 0.062],
      [0.27, 0.07, 0.079], [0.32, 0.074, 0.086], [0.359, 0.073, 0.083],
      [0.364, 0.068, 0.08],
    ], 24);
    for (const y of [0.164, 0.299, 0.337]) {
      const r = y < 0.25 ? 0.055 : 0.074;
      boot.turn(y === 0.337 ? pelt(band) : seam, 0, y, 0,
        [[-0.014, r], [-0.011, r + 0.006], [0.011, r + 0.006], [0.014, r]], 1.187, 18);
      boot.box(brass, 0.036 * d, y, r + 0.006, 0.021, 0.021, 0.011, 0, d * 0.48);
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.092 + j * 0.017, depth = [0.126, 0.093, 0.076, 0.067];
      for (const s of both)
        boot.beam(seam, [s * 0.023, y, depth[j]], [-s * 0.023, y + 0.017, depth[j + 1]], 0.005);
    }
    joint(parent, boot, "seated-boot", x, 0, ankle).rotation.y = d * (0.108 + 0.061 * offset);
    // Evaluate the upper arc of the same trouser sections as the mesh,
    // once at the heel of the hand and again under the index knuckle.
    // Supporting both points prevents the fingers hovering on a short leg.
    function support(side, at) {
      const height = (j) => {
        const [z, y, w, r] = rows[j];
        const center = thigh(0, 0, j)[0];
        return y + r * sqrt(max(0, 1 - ((center - side) / w) ** 2));
      };
      const j = rows.findIndex(row => row[0] >= at);
      const mixAt = (at - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0]);
      return mix(height(j - 1), height(j), mixAt);
    }
    const at = [0.236, 0.211, 0.239, 0.252, 0.212, 0.222][i] + 0.019 * offset;
    const side = d * (spread + 0.006 * offset);
    const level = support(side, at) + 0.024;
    const slope = Math.atan((level - 0.021 - support(side - d * 0.018, at + 0.147)) / 0.147);
    return { rest: vec(side, level, at), slope };
  }
  function lap(parent, p, seat) {
    const { i, linen, coat, band } = p;
    const f = new Form();
    const leather = i === 0 || i === 4;
    const hue = [0x613c25, 0x1b5180, 0x315538, coat, 0x45291f, 0x214466][i];
    const colour = leather ? hide(hue) : pelt(hue);
    // The divided coat falls down around the thighs. At the front the
    // cloth bridges the knees and recedes underneath both wrists.
    const depth = [0.316, 0.348, 0.298, 0.265, 0.329, 0.296][i];
    function point(u, v) {
      const t = u * 2 - 1, span = p.width * 0.778 + 0.074;
      const hem = mix(depth, 0.16, min(1, (abs(t) * 3.68) ** 2));
      const z = mix(-0.037, hem + abs(t) ** 6 * 0.087, v);
      const ripple = 0.013 * sin(12 * t + 0.822 * v) + 0.009 * sin(23 * t - 0.716 * v);
      const side = t * (span + 0.009 * sin(v * pi)) + 0.004 * sin(t * 9 + 0.793 * v);
      const tuck = 0.036 * (1 - t * t) ** 11 * v * v;
      const y = 0.222 - tuck - 0.014 * v - 0.028 * (1 - v) ** 3 - 0.123 * abs(t) ** 8;
      return [-side, y + ripple * (0.362 + 0.638 * abs(t)), z, 0.926 + 9.4 * ripple];
    }
    panels(f, colour, 36, 7, point, false);
    const trim = Array.from({ length: 41 }, (_, k) => [...point(k / 40, 1).slice(0, 3), 0.0041]);
    f.sweep(leather ? seam : pelt(band), trim, 6);
    const lace = Array.from({ length: 41 }, (_, k) => [...point(k / 40, 0.954).slice(0, 3), 0.0019]);
    f.sweep(leather ? brass : pelt(linen), lace, 4);
    joint(parent, f, "seated-apron", 0, seat);
  }
  // The belt sits above the fold of the hip. The flattened bottom and
  // weight-bearing part of the thigh stay on the cushion as the coat turns.
  function coat(parent, p, seat) {
    const { i, leather, height: h, width: w, linen, band } = p;
    const hip = new Form(), f = new Form(), size = w / 0.181;
    const felt = pelt(p.coat), braid = pelt(band);
    rings(hip, pelt(blend(0x231e27, p.coat, 0.36)), [
      [-0.002, 0.002, 0.002], [-0.002, 0.139 * size, 0.109],
      [0.012, 0.169 * size, 0.13], [0.068, 0.178 * size, 0.141],
      [0.127, 0.159 * size, 0.123], [0.163, 0.143 * size, 0.114],
    ], 28);
    joint(parent, hip, "seated-hips", 0, seat);
    const torso = [
      [-0.043, 0.161, 0.117], [0.001, 0.166, 0.124], [0.044, 0.155, 0.124],
      [0.1, 0.142, 0.11], [0.124, 0.145, 0.116], [0.139, 0.152, 0.112],
      [0.165, 0.147, 0.111], [0.192, 0.152, 0.119], [0.216, 0.155, 0.118],
      [0.259, 0.161, 0.128], [0.303, 0.172, 0.134], [0.344, 0.176, 0.134],
      [0.386, 0.172, 0.126], [0.413, 0.182, 0.115], [0.448, 0.198, 0.102],
      [0.471, 0.198, 0.096], [0.492, 0.164, 0.086], [0.513, 0.104, 0.077],
      [0.525, 0.069, 0.065],
    ];
    function dress(t, j, off = 0) {
      const [y, width, r] = torso[j];
      const wave = sin(11 * t + y * 5) + 0.47 * sin(23 * t - y * 11);
      const fold = off + (0.0027 + 0.002 * cos(35 * y)) * wave;
      const pleat = sin(t * 4 + 0.8) * sin(y * pi * 2);
      return [(width * size + fold) * sin(t), y * h + 0.009 * pleat,
        (r + fold) * cos(t) + y * 0.027, 0.91 + 0.091 * wave];
    }
    panels(f, felt, 40, torso.length - 1, (u, v, j) => dress(u * tau, j));
    const stitch = (t, off, j, rad) => [...dress(t, j, off).slice(0, 3), rad];
    const placket = Array.from({ length: 13 }, (_, j) => stitch(0, 0.002, j + 1, 0.006));
    f.sweep(leather, placket, 6);
    for (const j of [6, 8, 9, 10, 11, 12]) {
      const [x, y, z] = stitch(0, 0.007, j);
      f.rock(brass, x, y, z, 0.015, 0.015, 0.01);
      f.rock(light, x, y, z + 0.004, 0.006, 0.006, 0.004);
    }
    for (const d of both) {
      const point = (u, v, j) => {
        const t = (d > 0 ? u : 1 - u) * 0.203 + 0.105 + 0.363 * v * v;
        return dress(t * d, j + 2, 0.0043);
      };
      panels(f, braid, 7, 13, point, false);
      for (const s of [0.07, 0.92]) {
        const path = Array.from({ length: 14 }, (_, j) => [...point(s, j / 13, j).slice(0, 3), 0.0017]);
        f.sweep(pelt(linen), path, 4);
      }
    }
    if (i === 0 || i === 1 || i === 3) {
      const marine = i === 3;
      const leather = i !== 1;
      const cloth = marine ? hide(0x36201f) : leather ? hide(0x693f27) : pelt(0x1c5182);
      const overlap = (u, v, j) => {
        const angle = marine ? mix(-0.632, 0.854, v) + 0.318 * (u - 0.5)
          : (u - 0.5) * (1.493 - 0.503 * v);
        return dress(angle, j + 4, 0.015);
      };
      const n = marine ? 12 : 9;
      panels(f, cloth, 12, n, overlap, false);
      for (const s of [0.023, 0.977]) {
        const path = Array.from({ length: n + 1 }, (_, j) => [...overlap(s, j / n, j).slice(0, 3), 0.004]);
        f.sweep(leather ? seam : pelt(linen), path, 5);
        for (const j of [3, 6, 8]) {
          const [x, y, z] = path[j];
          f.rock(brass, x, y, z + 0.004, 0.011, 0.012, 0.007);
        }
      }
      if (!marine) {
        f.sweep(leather ? seam : pelt(band), Array.from({ length: 13 }, (_, j) =>
          [...overlap(j / 12, 1, n).slice(0, 3), 0.006]), 6);
      }
    }
    if (i === 4 || i === 5) {
      const chain = (t, high = 0) => {
        const x = mix(-0.109, 0.088, t);
        return [x, (0.286 - 0.099 * sin(pi * t) + 0.064 * t) * h + high,
          0.151 - 2.1 * x * x, 0.0025];
      };
      const cord = i === 4 ? brass : silver;
      f.sweep(cord, Array.from({ length: 21 }, (_, j) => chain(j / 20)), 5);
      for (let j = 0; j <= 12; j++) {
        const [x, y, z] = chain(j / 12);
        f.rock(light, x, y, z, 0.008, 0.008, 0.009);
      }
      if (i === 4) {
        const [x, y, z] = chain(0.431, -0.019);
        f.hoop(brass, x, y, z, 0.023, 0.005);
        f.rock(pelt(linen), x, y, z, 0.048, 0.048, 0.012);
        for (const [u, v] of [[0.008, 0.006], [-0.004, 0.016]])
          f.beam(sole, [x, y, z + 0.007], [x + u, y + v, z + 0.007], 0.0027);
      }
    }
    rings(f, leather, [
      [0.105, 0.164 * size, 0.131], [0.108, 0.168 * size, 0.134],
      [0.151, 0.158 * size, 0.126], [0.154, 0.154 * size, 0.124],
    ], 32);
    for (const d of both) {
      f.box(brass, 0.039 * d, 0.129, 0.134, 0.009, 0.05, 0.013);
      f.box(light, 0, 0.129 + d * 0.023, 0.134, 0.079, 0.007, 0.013);
      f.box(seam, d * 0.095 * size, 0.129, 0.106, 0.02, 0.072, 0.012, 0, d * 0.51);
      f.rock(brass, d * 0.096 * size, 0.139, 0.113, 0.01, 0.011, 0.009);
    }
    f.box(brass, -0.02, 0.129, 0.142, 0.055, 0.008, 0.007);
    rings(f, p.skin, [
      [0.485 * h, 0.073, 0.065, 0.019], [0.54 * h, 0.059, 0.058, 0.025],
      [0.59 * h, 0.054, 0.056, 0.026], [0.645 * h, 0.058, 0.059, 0.022],
    ]);
    cowl(f, p);
    return joint(parent, f, "seated-coat", 0, seat + 0.102, -0.01);
  }
  function cowl(f, p) {
    const { i, linen, band, coat, height: h, width: w } = p;
    const shawl = i === 2 || i === 5, lace = i === 1 || i === 5;
    const cloak = i === 2 ? 0x295d41 : i === 1 ? 0x973d1d : i === 5 ? 0x205777 : tone(coat, 1.65);
    const colour = pelt(cloak);
    const edge = pelt(lace ? linen : band);
    const drop = [0.043, 0.124, 0.162, 0.072, 0.056, 0.148][i];
    const rows = [
      [0.447, shawl ? 1.219 : 1.057, 0.139, 1],
      [0.452, shawl ? 1.224 : 1.062, 0.141, 0.94],
      [0.477, 1.105, 0.135, 0.73], [0.482, 1.083, 0.137, 0.62],
      [0.486, 1.072, 0.134, 0.57], [0.494, 1.037, 0.126, 0.47],
      [0.505, 0.929, 0.116, 0.358], [0.513, 0.834, 0.112, 0.33],
      [0.524, 0.726, 0.103, 0.243], [0.527, 0.57, 0.089, 0.174],
      [0.531, 0.476, 0.078, 0.099], [0.537, 0.406, 0.067, 0.048],
    ];
    function collar(t, j) {
      const [y, span, r, ease] = rows[j];
      const fold = sin(13 * t + 0.42 * j) + 0.66 * sin(21 * t + 0.213 * j);
      const point = max(0, cos(t + (lace ? -0.09 : 0.148)));
      const fall = drop * ease * point ** (i === 3 ? 6 : 2.4);
      const curve = sin(t * 3 - i + 0.597 * j) * ease * 0.012;
      const hem = 0.0029 * fold * (0.3 + 0.7 * ease);
      const shape = (i === 0 ? 0.82 : i === 4 ? 0.89 : 1) * span;
      return [(shape * w + hem) * sin(t), (y - fall + curve) * h,
        0.018 + (r + hem + 0.013 * ease * point) * cos(t), 0.94 + 0.128 * fold];
    }
    panels(f, colour, 60, rows.length - 1, (u, v, j) => collar(u * tau, j));
    for (const j of [0, 2, 7]) {
      const path = Array.from({ length: 61 }, (_, k) => [...collar(k * tau / 60, j).slice(0, 3),
        j < 1 ? 0.0053 : 0.0027]);
      f.sweep(j === 7 ? pelt(tone(cloak, 1.59)) : edge, path, 6);
    }
    // Blanket stitches and a second row of running stitches stay legible
    // on the software renderer as well as the high-detail wool shader.
    const stitch = (angle, row, lift, radius) => {
      const [x, y, z] = collar(angle, row);
      return [x + lift * sin(angle), y, z + lift * cos(angle), radius];
    };
    const count = shawl ? 37 : 31;
    const edging = i === 2 ? pelt(0xb93626) : pelt(tone(linen, 0.831));
    for (let j = 0; j < count; j++) {
      const t = 3.32 * ((j + 0.5) / count - 0.5);
      const q = j % 2 ? 1 : -1;
      f.sweep(j % 4 ? edging : light, [
        stitch(t, 0, 0.0044, 0.0012),
        stitch(t + 0.026 * q, 1, 0.0053, 0.00176),
        stitch(t + 0.043 * q, 1, -0.001, 0.0013),
      ], 4);
      if (j % 2 && i !== 0)
        f.sweep(pelt(linen), [stitch(t, 6, 0.002, 0.0013), stitch(t + 0.061, 6, 0.002, 0.0013)], 4);
    }
    if (i === 2) {
      for (let k = 0; k < 8; k++) {
        const t = 0.374 + 0.099 * k;
        const a = stitch(t, 3, 0.005, 0.002), b = stitch(t + 0.119, k % 2 ? 5 : 1, 0.008, 0.002);
        leaf(f, pelt(0x92b957), pelt(0x56793c), a, b, 0.0057, brass);
      }
    }
    const tight = i === 0 || i === 3;
    const cuff = tight ? band : linen;
    rings(f, pelt(cuff), [
      [0.507 * h, 0.079, 0.069, 0.022], [0.529 * h, 0.086, 0.078, 0.022],
      [0.536 * h, 0.081, 0.07, 0.022], [0.543 * h, 0.083, 0.074, 0.022],
      [0.551 * h, 0.073, 0.066, 0.022], [0.552 * h, 0.06, 0.057, 0.022],
    ], 24);
    const [x, y, z] = collar([0.42, 0.065, -0.47, -0.41, 0.23, 0.51][i], 3);
    const socket = i === 3 || i === 5 ? silver : brass;
    const glass = Art.alloy([0x226f71, 0x7e2224, 0x3f9361, 0x217785, 0xa43320, 0x247d9a][i]);
    const r = i === 0 || i === 4 ? 0.028 : 0.021;
    for (const side of both) {
      const a = [x, y, z + 0.007], b = [x + side * r * 1.64, y + r, z + 0.008];
      leaf(f, socket, light, a, b, 0.0078);
      leaf(f, light, socket, a, [b[0], y - r * 0.38, b[2]], 0.0054);
    }
    Art.craft.brooch(f, socket, glass, x, y, z + 0.011, r, i + 6);
    if (lace || i === 2) {
      f.hoop(light, x, y - r * 1.072, z + 0.012, 0.007, 0.0017);
      leaf(f, socket, glass, [x, y - r * 1.25, z + 0.014], [x, y - r * 2.43, z + 0.011], 0.009);
    }
  }
  // Local locks flow from the sculpted hairline towards a shared crown.
  // A few raised plaits catch the light above the combed underlayer.
  function hairline(f, p) {
    const { i, hair, shine, band } = p;
    const thick = i === 1 || i === 3 || i === 5;
    const peak = [0.188, 0.193, 0.191, 0.202, 0.18, 0.196][i];
    function lock(t, v, lift = 0) {
      const y0 = 0.015 + 0.076 * cos(t) + 0.013 * sin(3 * t + i)
        + (i === 4 ? 0.037 : i === 0 ? 0.016 : 0.009) * max(0, cos(t))
        + 0.0057 * cos(11 * t + i);
      const y = mix(y0, peak, sin(v * pi / 2));
      const a = t + sin(v * 2.22) * [0.65, 0.13, -0.15, -0.38, 0.29, 0.34][i] + sin(t) * v * 0.58;
      const wave = sin(24 * t + 2 * v) + 0.54 * sin(47 * t + 0.871 * v);
      const pad = min(1, v * 11) * (1 - v ** 4);
      const tip = sqrt(max(1e-6, 1 - (max(0, y - 0.066) / (peak - 0.066)) ** 2));
      const r = (0.124 + 0.009 * pad + lift + 0.0032 * pad * wave - 0.008 * (1 - pad)) * tip;
      return [sin(a) * r, y + lift * (1 - tip), (r * 1.061) * cos(a) - 0.014 * v - 0.002,
        0.918 + 0.16 * wave];
    }
    panels(f, pelt(hair), 68, 15, (u, v) => lock(u * tau, v));
    const count = i === 1 ? 12 : 28;
    for (let k = 0; k < count; k++) {
      const t = tau * (k + 0.134 * sin(13 * k)) / count;
      const curl = (j, shift, lift) => {
        const v = j / 12, s = 0.012 * sin(v * 9.41 + k) + shift;
        return lock(t + s, v * (0.862 + 0.11 * sin(k)), lift).slice(0, 3);
      };
      const outer = thick ? 0.0094 : 0.006;
      const tint = blend(tone(hair, 0.974 + 0.28 * sin(k)), shine, 0.032 + 0.031 * sin(t * 9));
      f.sweep(pelt(tint), Array.from({ length: 13 }, (_, j) =>
        [...curl(j, 0, 0.0018), 0.0019 + outer * sin(pi * j / 12)]), 6);
      f.sweep(pelt(blend(hair, shine, 0.18 + 0.12 * sin(k))), Array.from({ length: 13 }, (_, j) =>
        [...curl(j, 0.018, 0.0031 + outer * sin(pi * j / 12)), 0.00083]), 4);
    }
    // The temple locks run into the swept hair above each ear. No cap
    // or helmet is needed to conceal the cropped ends of the city cut.
    if (i === 0 || i === 3 || i === 4) {
      for (const d of both) {
        for (let j = 0; j < 6; j++) {
          const q = j / 5;
          const strand = (v, high) => {
            const temple = (1 - q) * sin(pi * v);
            const sweep = 0.351 + q * 0.36 + v * (1.173 - 0.235 * q) - 0.11 * temple;
            const y = 0.106 + q * 0.038 - v * (0.091 + 0.04 * q)
              + 0.007 * sin(v * tau + q + i) - 0.029 * temple;
            const side = (0.122 + 0.012 * sin(pi * v)) * sqrt(max(0.03, 1 - (max(0, y - 0.069) / 0.131) ** 2));
            return [d * (side * sin(sweep) + 0.003 * sin(v * 12 + i)),
              y, side * cos(sweep) + 0.003 + high + 0.012 * temple];
          };
          const shade = blend(hair, shine, i === 4 ? 0.172 + q * 0.28 : 0.062 * q);
          const raised = v => 0.0011 + (0.0134 - 0.004 * q) * sin(v * pi);
          f.sweep(pelt(shade), Array.from({ length: 15 }, (_, j) =>
            [...strand(j / 14, 0), raised(j / 14)]), 7);
          f.sweep(pelt(blend(shade, shine, 0.17)), Array.from({ length: 15 }, (_, j) =>
            [...strand(j / 14, 0.97 * raised(j / 14)), 0.00083]), 4);
        }
      }
    }
    if (i === 4) {
      // Thin, open spectacle rims keep the small iris glints unobscured.
      const copper = alloy(0xa46c35);
      f.sweep(copper, [[-0.017, 0.004, 0.146, 0.0024], [0, 0.018, 0.148, 0.0029],
        [0.017, 0.004, 0.146, 0.0024]], 7);
      for (const d of both) {
        f.hoop(copper, d * 0.058, 0.002, 0.13, 0.043, 0.00264, -0.082, d * 0.33, 0, 32);
        f.hoop(light, d * 0.058, 0.002, 0.131, 0.043, 0.00141, -0.082, d * 0.33, 0, 32);
        f.rock(brass, d * 0.098, 0.008, 0.117, 0.014, 0.012, 0.012);
        f.sweep(copper, [[d * 0.097, 0.008, 0.117, 0.003], [d * 0.121, 0.009, 0.081, 0.003],
          [d * 0.129, 0.014, 0.017, 0.0031], [d * 0.123, 0.006, -0.009, 0.0031]], 6);
      }
    }
    if (i === 1) {
      const scarf = (t, v) => {
        const fold = sin(17 * v + 0.51 * sin(t * 5)) + 0.54 * sin(33 * v + t * 2);
        const y = mix(0.034 + 0.08 * cos(t), 0.214, sin(v * pi * 0.5));
        const r = (0.172 + 0.0034 * fold) * sqrt(max(1e-6, 1 - (max(0, y - 0.075) / 0.139) ** 2));
        return [sin(t) * r, y + 0.013 * sin(t * 2 + 0.65) * (1 - v), cos(t) * r * 1.074 - 0.014,
          0.947 + 0.08 * fold];
      };
      panels(f, pelt(0xa84021), 42, 24, (u, v) => scarf(u * tau, v));
      for (const v of [0, 0.096, 0.14])
        f.sweep(v ? pelt(p.linen) : pelt(band), Array.from({ length: 43 }, (_, k) =>
          [...scarf(k * tau / 42, v).slice(0, 3), v ? 0.0028 : 0.008]), 6);
      f.orb(pelt(0xca5527), -0.083, 0.013, -0.139, 0.104, 0.076, 0.105, 0.6);
    }
    if (i === 2 || i === 5) {
      for (let j = 0; j < 3; j++) {
        const plait = Array.from({ length: 81 }, (_, k) => {
          const t = tau * k / 80, twist = t * 8 + j * tau / 3;
          const row = 0.192 + 0.038 * sin(twist) + 0.048 * sin(t + i);
          return [...lock(t, row, 0.012 + 0.008 * cos(twist * 2)).slice(0, 3), 0.0093];
        });
        f.sweep(pelt(i === 5 && j === 1 ? 0x20749c : blend(hair, shine, 0.08 * j)), plait, 6);
      }
      const [x, y, z] = lock(0.703, 0.216, 0.019);
      leaf(f, brass, light, [x - 0.012, y - 0.034, z + 0.022], [x, y + 0.032, z + 0.011], 0.016);
      f.rock(silver, x, y, z + 0.025, 0.016, 0.02, 0.015);
    }
    if (i === 3) {
      f.orb(pelt(hair), 0, 0.154, -0.148, 0.17, 0.137, 0.138, -0.32);
      for (let j = 0; j < 11; j++) {
        const t = j * tau / 11;
        f.sweep(pelt(blend(hair, shine, 0.104 + 0.081 * sin(t * 4))), Array.from({ length: 17 }, (_, k) => {
          const a = t + k * 0.148, r = sin(k * pi / 16);
          return [sin(a) * 0.078 * r, 0.154 + cos(a) * 0.063 * r, -0.146 - 0.063 * cos(k * pi / 16),
            0.006 + 0.012 * r];
        }), 7);
      }
      f.beam(brass, [-0.121, 0.128, -0.115], [0.114, 0.21, -0.128], 0.009, 0.008, true);
      f.rock(light, 0.114, 0.21, -0.128, 0.03, 0.036, 0.022);
    }
  }
  const saturate = (x) => min(1, max(0, x));
  function ease(x) {
    const t = saturate(x);
    return t * t * (3 - 2 * t);
  }
  const pulse = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  // Move the soft tissue from the neutral face, never the last rendered
  // frame. The nose, ears and hair stay anchored while the mandible drops.
  function tension(head, skin) {
    const mesh = head.children.find((o) => o.material === skin.material);
    const pos = mesh.geometry.attributes.position.array;
    const normal = mesh.geometry.attributes.normal.array;
    const data = [];
    const moving = new Uint8Array(pos.length / 3);
    for (const row of head.userData.motion)
      if (row.paint === mesh.material) {
        moving.fill(1, row.first / 3, (row.first + row.primary.length) / 3);
      }
    for (let k = 0; k < pos.length; k += 3) {
      const x = pos[k],
        y = pos[k + 1],
        z = pos[k + 2],
        a = abs(x);
      if (y > 0 || y < -0.195 || z < 0.041 || a > 0.102) continue;
      if (moving[k / 3]) continue;
      const lip = pulse(y, -0.104, -0.092, -0.075, -0.061) * ease((0.058 - a) / 0.019);
      const jaw = ease((-0.088 - y) / 0.043) * ease((z - 0.041) / 0.041) * ease((0.102 - a) / 0.039);
      const smile = Math.exp(-(((a - 0.052) / 0.023) ** 2 + ((y + 0.036) / 0.026) ** 2));
      if (max(lip, jaw, smile) < 0.025) continue;
      const roll = pulse(y, -0.12, -0.097, -0.09, -0.081) * ease((0.043 - a) / 0.03);
      data.push(k, x, y, z, lip, jaw, smile, roll, normal[k + 1], normal[k + 2]);
    }
    const points = new Float32Array(data);
    return (voice, width, purse, raise) => {
      for (let j = 0; j < points.length; j += 10) {
        const k = points[j],
          x = points[j + 1],
          y = points[j + 2],
          z = points[j + 3];
        const lip = points[j + 4],
          hinge = points[j + 5] * voice,
          lift = points[j + 6] * raise;
        pos[k] = x * (1 + width * lip + 0.009 * lift);
        const turn = 0.039 * hinge;
        pos[k + 1] = y + 0.00171 * lift - (z - 0.02) * turn - 0.00387 * voice * points[j + 7];
        pos[k + 2] = z + purse * lip + 0.00081 * lift + (y + 0.045) * turn;
        const ny = points[j + 8],
          nz = points[j + 9];
        normal[k + 1] = ny - turn * nz;
        normal[k + 2] = nz + turn * ny;
      }
    };
  }
  // The shared town sculpt already has a speaking jaw, a moving iris
  // and fitted lids. The close conversation adds vertical gaze and lets
  // the upper lid start its sweep ahead of the lower margin.
  function detail(head, eyes, chin, skin, eye) {
    const flex = tension(head, skin);
    const optics = eyes.children.find((o) => o.material === skin.material).geometry.attributes;
    const iris = optics.position.array,
      color = optics.color.array;
    const face = head.children.find((o) => o.material === skin.material).geometry.attributes.position.array;
    const pupils = eyes.userData.motion.filter((a) => a.motion === "gaze");
    const lids = head.userData.motion.filter((a) => a.motion === "lid");
    // Continue the roll of the lower lip into the cheek so it retains
    // its thickness when the jaw opens.
    for (const { primary, next } of chin.userData.motion) {
      for (let j = 0; j < primary.length; j += 3)
        next[j + 1] *= 1 - 0.569 * ease((0.043 - abs(primary[j])) / 0.03);
    }
    // A smaller hearth reflection sits below the skylight catchlight.
    // Both travel on the same corneal surface as the iris.
    for (const { first, primary } of pupils) {
      let left = Infinity,
        right = -Infinity;
      for (let j = 0; j < primary.length; j += 3) {
        left = min(left, primary[j]);
        right = max(right, primary[j]);
      }
      const center = (left + right) * 0.5,
        d = Math.sign(center);
      for (let j = 0; j < primary.length; j += 3) {
        const dx = primary[j] - center + d * 0.00054 + 0.00291;
        const dy = primary[j + 1] - eye.y - d * 0.00069 - 0.00414;
        const shine = 0.679 * Math.exp(-((dx / 0.00147) ** 2 + (dy / 0.00156) ** 2));
        color[first + j] += shine;
        color[first + j + 1] += 0.903 * shine;
        color[first + j + 2] += 0.711 * shine;
      }
    }
    const axis = eye.y - 0.0017;
    let previous = 0;
    return (shut, look, voice, width, purse, lift) => {
      if (shut !== previous) {
        for (const { first, primary, next } of lids) {
          for (let j = 1; j < next.length; j += 3) {
            const step = shut + shut * (1 - shut) * (next[j] < 0 ? 0.138 : -0.296);
            face[first + j] = primary[j] + step * next[j];
            face[first + j + 1] = primary[j + 1] + step * next[j + 1];
          }
        }
        previous = shut;
      }
      // Keep the iris round until it has actually passed under a lid.
      const globe = 1 + 0.88 * (1 / eyes.scale.y - 1);
      for (const { first, primary, next } of pupils) {
        for (let j = 0; j < next.length; j += 3)
          iris[first + j + 1] = axis + (primary[j + 1] + look * next[j] - axis) * globe;
      }
      flex(voice, width, purse, lift);
    };
  }
  // Brief closures, occasional double blinks and a longer reopening.
  // Each resident starts in a different part of the sequence.
  const blinkOffsets = [0, 3.12, 8.91, 5.82, 10.14, 2.07];
  function blink(time, id) {
    const t = (time * (1 + 0.019 * id) + blinkOffsets[id]) % 14.418;
    return (
      pulse(t, 1.18, 1.236, 1.254, 1.376) +
      pulse(t, 4.689, 4.75, 4.777, 4.912) +
      0.84 * pulse(t, 7.817, 7.869, 7.877, 7.962) +
      pulse(t, 8.192, 8.251, 8.269, 8.373) +
      pulse(t, 12.793, 12.862, 12.883, 13.024)
    );
  }
  function portrait(parent, p) {
    const { i, skin, hair, shine, coat, band, iris } = p;
    const parts = Art.neighbor.traits(true),
      f = new Form();
    Art.visage.face(f, i, [skin, hair, shine, coat, band, 0x221826, iris], parts);
    // A little reflected light reaches the incisors and tongue.
    // The lip surfaces themselves mask this band as the jaw closes.
    const oral = parts.mouth.parts.get(skin.material);
    const pigment = oral.c;
    const ivory = new T.Color(0xffebd8),
      rose = new T.Color(0xad5850);
    for (let k = 0; k < oral.p.length / 3; k++) {
      const x = oral.p[3 * k],
        v = oral.uv[2 * k + 1];
      const tip = 0.426 * ease((0.021 - abs(x)) / 0.008) * Math.exp(-(((v - 0.681) / 0.117) ** 2));
      const tongue = 0.216 * Math.exp(-((x / 0.025) ** 2 + ((v - 0.164) / 0.169) ** 2));
      pigment[3 * k] += tip * ivory.r + tongue * rose.r;
      pigment[3 * k + 1] += tip * ivory.g + tongue * rose.g;
      pigment[3 * k + 2] += tip * ivory.b + tongue * rose.b;
    }
    hairline(f, p);
    const head = joint(parent, f, "resident-head", 0, p.height * 0.669, 0.022);
    const h = Art.neighbor.cuts[i][5];
    head.scale.set(h * Art.neighbor.cuts[i][6], h, h * 1.021);
    const eyes = joint(head, parts.eyes, "resident-eyes");
    const brows = joint(head, parts.brows, "resident-brows");
    const mouth = joint(head, parts.mouth, "resident-mouth");
    const chin = joint(head, parts.chin, "resident-chin");
    const eye = vec(0, [0.008, 0.011, 0.009, 0.01, 0.017, 0.009][i], 0.117);
    const accents = detail(head, eyes, chin, skin, eye);
    const speak = Art.visage.expressions(head, eyes, chin, mouth);
    function pose(time, yaw, pitch, voice, greet, speech, vowel, breath, pause) {
      const t = time + i * 1.618;
      const urge = (time * (1 + 0.047 * i) + i * 1.219) % 6.294;
      const ask = pulse(urge, 0.21, 0.62, 0.841, 1.639) + 0.56 * pulse(urge, 3.31, 3.568, 3.83, 4.729);
      const beat =
        pulse(urge, 0.649, 1.063, 1.16, 1.696) +
        0.71 * pulse(urge, 2.377, 2.622, 2.699, 3.259) +
        0.56 * pulse(urge, 3.963, 4.314, 4.52, 5.243);
      const nod = speech * (0.067 * beat - 0.032 * ask + 0.012 * sin(t * 5.412)) + 0.032 * pause;
      const tilt =
        (i === 2 ? 0.038 : 0.017) * sin(t * 1.412) - 0.038 * greet + 0.019 * ask * speech * (i % 2 ? 1 : -1);
      const sway = 0.013 * breath + 0.008 * sin(t * 2.131);
      head.rotation.set(
        -0.898 * pitch - parent.rotation.x + nod + sway + 0.042 * greet,
        yaw * 0.739 + 0.011 * sin(t * 1.036) + speech * (0.028 * ask - 0.018 * beat),
        tilt,
        "YXZ",
      );
      // Short saccades interrupt quiet fixation. Counter-rotate the eyes
      // against a nod so the speaker keeps contact with the visitor.
      const cue = (time * (1 + 0.019 * i) + i * 1.326) % 10.47;
      const up = pulse(cue, 1.12, 1.181, 1.516, 1.611);
      const aside = pulse(cue, 4.327, 4.407, 5.113, 5.197);
      const down = pulse(cue, 7.89, 7.981, 8.347, 8.44);
      const dx = (i % 2 ? 1 : -1) * (0.177 * up - 0.516 * aside + 0.119 * down) + 0.034 * sin(t * 1.56);
      const gaze = 0.606 * yaw + dx - 0.215 * speech * (ask - beat);
      const vertical = 0.392 * pitch + 0.241 * up - 0.417 * down - 0.078 * aside + 3.279 * (nod + sway);
      const shut = 1 - (1 - blink(time, i)) * (1 - 0.083 * pause);
      const air = 0.024 * ease(0.57 + 0.51 * breath) * (1 - speech);
      const open = voice * (0.955 + 0.045 * cos(t * 9.8)) + air * (1 - voice);
      const width = -0.068 * vowel + 0.014 * open;
      const purse = 0.00196 * max(0, vowel) - 0.00061 * max(0, -vowel);
      Art.visage.slit(eyes, i, 1 - 0.924 * shut);
      speak(shut, max(-0.95, min(0.95, gaze)), open);
      mouth.scale.x = chin.scale.x = 1 + width;
      mouth.position.z = purse - 0.00062 * ease(1 - open / 0.251);
      chin.position.z = purse + 0.00029 * open;
      const lift = 0.697 * greet + 0.164 * open + speech * (0.244 * ask + 0.157 * beat) + 0.119 * shut;
      accents(shut, max(-0.61, min(0.61, vertical)), open, width, purse, lift);
      brows.position.y =
        -0.00083 * pause +
        0.0042 * speech * ask +
        0.00129 * voice +
        0.00316 * greet -
        0.00173 * shut +
        0.00054 * breath;
      brows.rotation.z = 0.022 * speech * (ask - beat) * (i % 2 ? 1 : -1) + 0.0064 * sin(t * 1.73);
    }
    return { head, eye, pose };
  }
  // Hands point along +Z in repose, with the thumb towards the seam of
  // the coat. They open at the wrist, showing the palm during a greeting.
  // Bend the fingers together with the nails and the two creases. Keep
  // the roots on the palm and the rings fixed around the first joint.
  function digits(palm, material, ranges) {
    const mesh = palm.children.find((o) => o.material === material);
    const { position, normal } = mesh.geometry.attributes;
    const p = position.array,
      n = normal.array;
    for (const range of ranges) {
      const { start, end } = range;
      range.bind = p.slice(start, end);
      range.light = n.slice(start, end);
    }
    let quiet = true;
    return (wave, accent, t) => {
      const rest = wave === 0 && accent === 0;
      if (rest && quiet) return;
      quiet = rest;
      for (let j = 0; j < ranges.length; j++) {
        const { start, end, bind, light, x } = ranges[j];
        if (rest) {
          p.set(bind, start);
          n.set(light, start);
          continue;
        }
        const bend =
          accent * (0.086 + 0.054 * j + 0.064 * sin(5.09 * t - j * 0.71)) -
          wave * (0.193 + 0.041 * cos(6.312 * t - j * 0.85));
        const fan = x * (wave * 3.18 + accent * 1.09);
        const cB = cos(bend),
          sB = sin(bend),
          cF = cos(fan),
          sF = sin(fan);
        for (let k = start, u = 0; k < end; k += 3, u += 3) {
          const z = bind[u + 2],
            w = ease((z - 0.077) / 0.029);
          const dx = bind[u] - x,
            dy = bind[u + 1] - 0.003,
            dz = z - 0.089;
          if (!w) continue;
          const co = w === 1 ? cB : cos(w * bend),
            si = w === 1 ? sB : sin(w * bend);
          const c = w === 1 ? cF : cos(w * fan),
            s = w === 1 ? sF : sin(w * fan);
          const depth = si * dy + co * dz;
          p[k] = x + c * dx + s * depth;
          p[k + 1] = 0.003 + co * dy - si * dz;
          p[k + 2] = 0.089 + c * depth - s * dx;
          const nx = light[u],
            ny = light[u + 1],
            nz = light[u + 2],
            nz1 = si * ny + co * nz;
          n[k] = c * nx + s * nz1;
          n[k + 1] = co * ny - si * nz;
          n[k + 2] = c * nz1 - s * nx;
        }
      }
    };
  }
  function hand(parent, p, d) {
    const f = new Form(), { skin } = p;
    const nails = Art.complexion(blend(skin.tint, 0xf2d1b9, 0.274));
    const ranges = [];
    const rows = [
      [-0.008, 0.028, 0.021], [0.008, 0.031, 0.022], [0.028, 0.039, 0.021],
      [0.056, 0.043, 0.02], [0.079, 0.041, 0.016], [0.089, 0.035, 0.014],
      [0.093, 0.013, 0.009], [0.094, 0.002, 0.001],
    ];
    panels(f, skin, 18, rows.length - 1, (u, v, j) => {
      const [z, w, r] = rows[j], a = u * tau;
      const palm = max(0, -cos(a));
      return [-w * sin(a), r * cos(a) + 0.003 * sin(v * pi), z,
        0.962 + 0.143 * palm * sin(pi * v) - 0.117 * abs(sin(a))];
    });
    const blush = Art.complexion(blend(skin.tint, 0xb34c37, 0.22));
    const vein = Art.complexion(tone(blend(skin.tint, 0x8f382e, 0.211), 0.768));
    f.orb(blush, -d * 0.018, -0.011, 0.037, 0.034, 0.023, 0.052, 0, -d * 0.29);
    f.orb(blush, d * 0.016, -0.009, 0.041, 0.029, 0.02, 0.061);
    for (const arc of [
      [[-0.031, 0.058], [-0.018, 0.052], [-0.005, 0.038], [0.003, 0.016]],
      [[0.035, 0.058], [0.019, 0.061], [-0.002, 0.059], [-0.018, 0.065]],
      [[0.032, 0.034], [0.021, 0.042], [0.006, 0.049], [-0.016, 0.053]],
    ]) {
      f.sweep(vein, arc.map(([x, z], j) => {
        const pad = x < -0.004 && z < 0.056 ? 0.022 : 0.018;
        const y = -pad + 0.0051 * (x / 0.031) ** 2;
        return [d * x, y, z, j === 1 || j === 2 ? 0.00108 : 0.0004];
      }), 4);
    }
    for (let j = 0; j < 4; j++) {
      const off = j - 1.5, x = d * off * 0.02, tip = x + d * off * 0.006;
      const start = f.parts.get(skin.material).p.length;
      const z = [0.164, 0.174, 0.165, 0.143][j], r = j === 3 ? 0.0081 : 0.0098;
      const y = -0.015 - 0.0031 * sin(p.i + j * 1.69) - (j === 0 ? 0.009 : 0);
      f.sweep(skin, [
        [x * 0.803, 0, 0.056, r], [x, 0.003, 0.075, 1.13 * r], [x, 0.003, 0.09, r],
        [mix(x, tip, 0.56), 0.002, z - 0.041, r], [tip, y * 0.45, z - 0.021, r * 0.863],
        [tip, y, z - 0.006, r * 0.829], [tip, y - 0.001, z - 0.002, r * 0.599],
        [tip, y - 0.002, z, 0.0003],
      ], 8);
      for (const [at, scale] of [[z - 0.04, 0.97], [z - 0.02, 0.84]]) {
        const x0 = mix(x, tip, scale < 0.9 ? 1 : 0.56);
        const y0 = scale < 0.9 ? 0.45 * y : 0.002;
        f.sweep(vein, [-0.91, 0, 0.91].map(a => [x0 + r * scale * sin(a),
          y0 - r * scale * cos(a), at, a ? 0.00041 : 0.00088]), 4);
      }
      f.rock(nails, tip, y + 0.0087, z - 0.012, r * 1.13, 0.0047, 0.014, 0.42);
      ranges.push({ start, end: f.parts.get(skin.material).p.length, x });
      if (j === 2 && p.i % 2 === 1 && d < 0)
        f.hoop(light, x, 0.003, 0.092, 0.01, 0.00187, 0.006, d * 0.136, 0, 12);
    }
    f.sweep(skin, [
      [-d * 0.011, -0.003, 0.009, 0.013], [-d * 0.024, -0.005, 0.027, 0.018],
      [-d * 0.042, -0.013, 0.045, 0.014], [-d * 0.055, -0.018, 0.067, 0.012],
      [-d * 0.061, -0.024, 0.084, 0.01], [-d * 0.062, -0.025, 0.09, 0.005],
      [-d * 0.061, -0.026, 0.092, 0.001],
    ], 9);
    f.rock(nails, -d * 0.066, -0.018, 0.079, 0.008, 0.007, 0.015, 0.33);
    const palm = joint(parent, f, "seated-hand");
    return { palm, move: digits(palm, skin.material, ranges) };
  }
  function sleeve(parent, p, length, upper) {
    const { linen, coat, band, leather } = p;
    const f = new Form(), hem = upper ? pelt(band) : leather;
    const wool = pelt(upper ? coat : p.i === 1 || p.i === 2 ? p.linen : tone(coat, 1.37));
    const profile = upper ? [
      [-0.038, 0.006], [-0.029, 0.04], [0.003, 0.054], [0.039, 0.053], [0.067, 0.06],
      [0.075, 0.056], [0.1, 0.058], [0.135, 0.062], [0.147, 0.066], [0.161, 0.063],
      [0.197, 0.066], [0.231, 0.073], [0.248, 0.073], [0.278, 0.068], [0.311, 0.061],
      [0.332, 0.047], [0.347, 0.03], [0.35, 0.003],
    ] : [
      [-0.002, 0.029], [0.017, 0.038], [0.035, 0.039], [0.06, 0.042], [0.079, 0.05],
      [0.096, 0.049], [0.117, 0.054], [0.14, 0.057], [0.154, 0.055], [0.18, 0.061],
      [0.193, 0.057], [0.217, 0.057], [0.245, 0.052], [0.268, 0.044], [0.286, 0.022],
      [0.291, 0.002],
    ];
    const factor = length / (upper ? 0.298 : 0.245);
    panels(f, wool, 18, profile.length - 1, (u, v, j) => {
      const [y, r] = profile[j], t = u * tau;
      const fold = sin(7 * t - v * 2.28) + 0.63 * sin(11 * t + 4.28 * v);
      const w = r * (1 + 0.057 * fold);
      return [w * sin(t), y * factor - length + 0.005 * sin(3 * t + j) * sin(v * pi),
        w * cos(t), 0.946 + 0.112 * fold];
    });
    const y = (upper ? 0.219 : 0.04) * factor - length, r = upper ? 0.08 : 0.047;
    f.turn(hem, 0, y, 0, [[-0.03, r * 0.89], [-0.026, r * 0.98], [0.023, r],
      [0.028, r * 0.94]], 1, 22);
    for (const s of both) {
      const plain = upper || p.i === 0 || p.i === 4;
      f.hoop(plain ? pelt(linen) : brass, 0, y + 0.021 * s, 0, r, 0.0027, pi / 2, 0, 0, 20);
    }
    for (let j = 0; j < 8; j++) {
      const a = pi * j / 4;
      f.rock(brass, r * sin(a), y, r * cos(a), 0.009, 0.015, 0.009);
    }
    for (let j = 0; j < 20; j++) {
      const t = j * pi * 0.1, q = j % 2 ? 1 : -1, hem = r + 0.001;
      const at = (a, h, radius) => [hem * sin(a), h + y, hem * cos(a), radius];
      f.sweep(upper ? pelt(tone(linen, 0.67)) : pelt(linen),
        [at(t, 0.022, 0.0011), at(t + 0.098 * q, 0.012, 0.0016), at(t, 0.004, 0.001)], 4);
    }
    if (!upper) {
      f.orb(p.skin, 0, -length, 0, 0.054, 0.051, 0.048);
      f.hoop(pelt(linen), 0, 0.006 - length, 0, 0.035, 0.0053, pi / 2);
    }
    return joint(parent, f, upper ? "seated-sleeve" : "seated-cuff");
  }
  // Solve shoulder / elbow / wrist in the fixed seat frame. A wrist at
  // rest is planted on the leg, even while the sitter leans into a word.
  function arm(parent, p, d, body, { rest, slope }) {
    const { i, height: h } = p,
      dominant = i === 1 || i === 3 ? d > 0 : d < 0;
    const upper = 0.298 * h,
      lower = 0.245 * h;
    const arm = sleeve(parent, p, upper, true),
      cuff = sleeve(parent, p, lower, false);
    const { palm, move } = hand(parent, p, d);
    const socket = vec(d * p.width, 0.452 * h, 0.018);
    const shoulder = arm.position,
      elbow = cuff.position,
      wrist = palm.position;
    const axis = vec(),
      bend = vec(),
      up = vec(),
      right = vec(),
      normal = vec();
    const frame = new T.Matrix4();
    // The forearm can point straight up in mid-greeting. A shortest
    // rotation from down would then spin the cuff around its long axis.
    function align(node, end) {
      up.subVectors(node.position, end).normalize();
      right.set(1, 0, 0).projectOnPlane(up).normalize();
      normal.crossVectors(right, up);
      node.quaternion.setFromRotationMatrix(frame.makeBasis(right, up, normal));
    }
    const angles = new T.Euler(0, 0, 0, "YXZ");
    const salute = new T.Quaternion();
    const lift = [0.61, 1, 0.786, 0.927, 0.643, 0.986][i];
    const weight = (dominant ? 1 : 0.384) * lift;
    return (time, speaking, greet, breath) => {
      const t = time * (1.014 + i * 0.047) + i * 2.761 + d;
      // A gesture has a preparation, a held stroke and a slower return.
      // The second hand answers late, independent of the jaw syllables.
      const phase = (time * (1 + 0.047 * i) + i * 1.219 + (dominant ? 0 : 5.813)) % 6.294;
      const accent =
        weight *
        speaking *
        (0.892 * pulse(phase, 0.184, 0.729, 0.975, 1.921) +
          0.543 * pulse(phase, 2.047, 2.546, 2.816, 3.387) +
          0.817 * pulse(phase, 3.472, 4.104, 4.437, 5.513));
      const wave = dominant ? greet : 0;
      shoulder.copy(socket).multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
      // Keep the palm beside the cheek and nearer the shoulder. A reach
      // toward the lens obscures the eyes and enlarges the hand.
      const sway = sin(t * 7.13 + sin(t * 0.739)) * wave;
      wrist.set(
        mix(rest.x + d * accent * 0.033, d * (0.219 + 0.013 * sway), wave),
        rest.y + mix(0.138 * accent, (0.253 + 0.129 * lift) * h + 0.009 * sway, wave),
        rest.z + mix(0.079 * accent, 0.018 + 0.011 * breath, wave) + 0.051 * sin(pi * wave),
      );
      axis.subVectors(wrist, shoulder);
      const reach = axis.length();
      axis.multiplyScalar(1 / reach);
      const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
      const depth = sqrt(max(0, upper * upper - along * along));
      bend
        .set(d * (0.222 - 0.194 * wave), -1, -0.809 + 0.517 * wave)
        .projectOnPlane(axis)
        .normalize();
      elbow.copy(shoulder).addScaledVector(axis, along).addScaledVector(bend, depth);
      align(arm, elbow);
      align(cuff, wrist);
      palm.quaternion.setFromEuler(
        angles.set(slope - 0.548 * accent, -d * (0.058 + 0.318 * accent), d * (0.025 + accent * 1.217)),
      );
      salute.setFromEuler(
        angles.set(-1.27 - 0.208 * lift + 0.081 * cos(9.19 * t), d * 0.172, d * (-0.058 + 0.177 * sway)),
      );
      palm.quaternion.slerp(salute, wave);
      move(wave, accent * (1 - wave), t);
    };
  }
  function create(id, dye, kind) {
    const g = new T.Group(), p = tailor(id, dye);
    const seat = kind === 1 ? 0.471 : kind === 14 ? 0.478 : 0.468;
    lap(g, p, seat);
    const torso = coat(g, p, seat), face = portrait(torso, p);
    const arms = both.map((d) => arm(g, p, d, torso, leg(g, p, d, seat)));
    const bake = Art.articulate(g, false, {
      local: true, bounds: new T.Sphere(vec(0, 0.743, 0.181), 0.988),
    });
    g.userData.pose = (
      time,
      yaw = 0,
      pitch = 0,
      voice = 0,
      greet = 0,
      speaking = voice,
      vowel = 0,
      pause = 0,
    ) => {
      const t = time + id * 0.94;
      const cycle = t * (1.671 + id * 0.072);
      const breath =
        0.258 * pause +
        (sin(cycle + 0.169 * sin(cycle)) + 0.178 * sin(0.928 * t + 0.49)) * (1 - 0.377 * speaking);
      torso.scale.set(1 + 0.004 * breath, 1 + 0.003 * breath, 1 + 0.018 * breath);
      torso.rotation.set(
        p.lean + 0.011 * breath + 0.019 * speaking * sin(4.7 * t) + 0.028 * greet,
        0.192 * yaw + 0.012 * sin(1.129 * t),
        0.013 * sin(t * 1.279) + 0.007 * speaking * cos(t * 4.71),
        "YXZ",
      );
      face.pose(time, yaw, pitch, voice, greet, speaking, vowel, breath, pause);
      for (const move of arms) move(time, speaking, greet, breath);
      bake();
    };
    g.userData.pose(0);
    const { x, y, z } = face.eye.applyMatrix4(face.head.matrixWorld);
    g.userData.eye = { x, y, z };
    Art.visage.occlude(g);
    return g;
  }
  return { create };
})();
