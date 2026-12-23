"use strict";
// The three yard fixtures occupy exactly FrostPhysics.yard. All motion
// pivots at the hanging bolts or rear braces, leaving the footings still.
Art.buttress = (() => {
  const { T, tile, alloy, lit, Form, pi, tau } = Art;
  const black = alloy(0x232632),
    strap = alloy(0x4c5663),
    brass = alloy(0xb9782c),
    gold = alloy(0xedba58),
    light = lit(0xffe9ab),
    copper = alloy(0x995b39);
  const beam = tile(0, 0x7f4a32),
    split = tile(0, 0xae6937),
    knots = tile(0, 0x673b26);
  const pair = [-1, 1];
  function rail(ground, f) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.498;
      ground.box(black, x, 0.098, 0, 0.507, 0.203, 0.75);
      ground.box(strap, x, 0.224, 0, 0.434, 0.111, 0.623);
      ground.box(beam, x, 0.849, 0, 0.329, 1.245, 0.346);
      for (const y of [0.336, 0.971, 1.372]) {
        ground.box(black, x, y, 0, 0.414, 0.119, 0.436);
        ground.box(brass, x, y + 0.038, 0, 0.417, 0.019, 0.44);
      }
      ground.box(copper, x, 1.497, 0, 0.391, 0.122, 0.385);
      ground.tip(gold, x, 1.631, 0, 0.377, 0.236, 0.389, 0, pi / 4);
    }
    for (const side of pair) {
      for (let j = 0; j < 4; j++) {
        f.box(j % 2 ? beam : split, 0, 0.303 + j * 0.265, side * 0.226, 3.487, 0.249, 0.132);
        f.box(knots, 0, 0.303 + j * 0.265 + 0.101, side * 0.296, 3.486, 0.024, 0.018);
      }
      f.box(black, 0, 1.291, side * 0.249, 3.493, 0.115, 0.139);
      f.box(gold, 0, 1.331, side * 0.249, 3.502, 0.018, 0.159);
      for (const x of [-1.585, -0.833, 0, 0.833, 1.585]) {
        f.box(strap, x, 0.72, side * 0.307, 0.148, 1.213, 0.062);
        for (let i = 0; i < 4; i++)
          f.rod(brass, x, 0.319 + 0.261 * i, side * 0.344, 0.071, 0.066, 0.071, pi / 2);
      }
      for (const sign of pair) {
        const x = sign * 0.74;
        f.box(black, x, 0.746, side * 0.333, 0.487, 0.487, 0.061, 0, 0, pi / 4);
        f.box(brass, x, 0.746, side * 0.365, 0.397, 0.397, 0.043, 0, 0, pi / 4);
        f.box(copper, x, 0.746, side * 0.383, 0.316, 0.316, 0.049, 0, 0, pi / 4);
        f.rod(gold, x, 0.746, side * 0.424, 0.156, 0.072, 0.156, pi / 2);
      }
    }
  }
  function gong(ground, f) {
    for (const s of pair) {
      const x = s * 0.666;
      for (const t of pair) ground.beam(beam, [x, 0.151, t * 0.479], [x, 2.112, 0], 0.157, 0.167);
      ground.box(black, x, 0.114, 0, 0.32, 0.219, 1.318);
      for (const t of pair) ground.box(brass, x, 0.164, t * 0.523, 0.343, 0.147, 0.186);
      ground.box(black, x, 2.021, 0, 0.274, 0.478, 0.313);
      ground.box(brass, x, 2.133, 0, 0.291, 0.124, 0.327);
      ground.rod(gold, x, 1.958, 0.158, 0.124, 0.057, 0.124, pi / 2);
      for (let i = 0; i < 3; i++)
        f.hoop(i === 1 ? copper : gold, s * 0.251, -0.026 - i * 0.087, 0, 0.065, 0.011, 0, (i % 2) * 1.19);
    }
    ground.box(beam, 0, 2.204, 0, 1.942, 0.143, 0.262);
    ground.box(gold, 0, 2.28, 0, 1.961, 0.032, 0.293);
    const y = -0.862;
    f.turn(
      brass,
      0,
      y,
      0,
      [
        [-0.149, 0],
        [-0.139, 0.193],
        [-0.08, 0.307],
        [-0.066, 0.526],
        [-0.104, 0.584],
        [0.111, 0.584],
        [0.076, 0.519],
        [0.082, 0.303],
        [0.143, 0.187],
        [0.152, 0],
      ],
      1,
      32,
      pi / 2,
    );
    for (const s of pair) {
      for (const [r, t, m, z] of [
        [0.562, 0.028, gold, 0.114],
        [0.495, 0.017, black, 0.081],
        [0.461, 0.009, copper, 0.084],
        [0.289, 0.016, gold, 0.084],
        [0.17, 0.028, black, 0.145],
      ]) {
        f.hoop(m, 0, y, s * z, r, t, 0, 0, 0, 28);
      }
      f.orb(copper, 0, y, s * 0.146, 0.353, 0.357, 0.108);
      f.box(gold, 0, y, s * 0.216, 0.149, 0.149, 0.038, 0, 0, pi / 4);
      f.orb(light, 0, y, s * 0.245, 0.086, 0.086, 0.042);
      for (let j = 0; j < 16; j++) {
        const a = (tau * j) / 16;
        f.box(
          j % 2 ? gold : strap,
          Math.sin(a) * 0.375,
          y + Math.cos(a) * 0.375,
          s * 0.092,
          0.084,
          0.126,
          0.024,
          0,
          0,
          0.771 - a,
        );
      }
    }
  }
  function reflector(ground, face) {
    // Riveted bronze liners on the beam at the exact rehearsal plane.
    for (const s of pair) {
      ground.box(black, 1.49 * s, 0.093, 0, 0.523, 0.185, 0.758);
      ground.box(beam, 1.49 * s, 0.951, -0.123, 0.308, 1.654, 0.331);
      for (const h of [0.286, 1.597]) ground.box(brass, 1.49 * s, h, -0.126, 0.367, 0.137, 0.374);
      ground.tip(gold, s * 1.49, 1.879, -0.096, 0.322, 0.273, 0.331, 0, pi / 4);
    }
    face.box(black, 0, 0.955, 0.181, 3.501, 1.638, 0.233);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.485;
      face.box(i % 2 ? copper : brass, x, 0.954, 0.298, 0.467, 1.472, 0.124);
      for (const s of pair) {
        face.box(gold, x, 0.954 + s * 0.699, 0.363, 0.45, 0.022, 0.012);
        for (const u of pair)
          face.rod(black, x + 0.174 * u, 0.954 + s * 0.613, 0.369, 0.044, 0.02, 0.044, pi / 2);
      }
      if (i) {
        const side = Math.sign(i);
        for (const v of pair)
          face.beam(
            gold,
            [x + side * 0.1, 1.026 + v * 0.166, 0.368],
            [x - side * 0.073, 1.026, 0.368],
            0.027,
            0.016,
          );
      }
    }
    for (const y of [0.172, 1.742]) face.box(brass, 0, y, 0.269, 3.496, 0.073, 0.209);
    for (const [i, w, m] of [
      [0, 0.517, black],
      [1, 0.449, gold],
      [2, 0.367, copper],
      [3, 0.198, light],
    ])
      face.box(m, 0, 1.041, 0.368 + i * 0.008, w, w, 0.012, 0, 0, pi / 4);
  }
  function court(g) {
    const root = new T.Group(),
      fixtures = [];
    for (const b of FrostPhysics.posts(g)) {
      const ground = new Form(),
        face = new Form();
      const bell = b.material === "bronze" && !b.bank;
      if (b.bank) reflector(ground, face);
      else if (bell) gong(ground, face);
      else if (b.material === "wood") rail(ground, face);
      else {
        const hues = Art.canals.hues[g.zone];
        Art.canals.columnBase(ground, hues, 0, 0, 2.571, 1.027);
        for (let i = 0; i < 6; i++) {
          const a = (i * pi) / 3;
          ground.box(brass, 0.53 * Math.sin(a), 1.364, 0.53 * Math.cos(a), 0.216, 0.724, 0.089, 0, a);
          ground.box(black, 0.564 * Math.sin(a), 1.364, 0.564 * Math.cos(a), 0.174, 0.66, 0.081, 0, a);
          ground.box(
            lit(hues.light),
            0.606 * Math.sin(a),
            1.364,
            0.606 * Math.cos(a),
            0.049,
            0.396,
            0.013,
            0,
            a,
          );
        }
      }
      const node = ground.bake(),
        surface = face.bake();
      const height = bell ? 2.082 : 0;
      surface.position.set(b.x, height, b.z);
      node.position.set(b.x, 0, b.z);
      for (const m of [node, surface])
        m.traverse((o) => {
          if (o.isMesh) o.userData.fixture = b;
        });
      root.add(node, surface);
      const shade = Art.shadow(b.w * 3.27, b.d * 3.773, 0.667);
      shade.position.x = b.x;
      shade.position.z = b.z;
      root.add(shade);
      fixtures.push({ b, node, surface, bell, age: 2, weight: 0 });
    }
    root.userData.advance = (t) => {
      for (const q of fixtures) {
        const u = t - q.age;
        const amp = q.bell ? 0.374 : 0.064;
        q.surface.rotation.x =
          u >= 0
            ? amp * q.weight * Math.sin((q.bell ? 8.7 : 29) * u) * Math.exp(-(q.bell ? 1.73 : 9) * u)
            : 0;
      }
    };
    root.userData.bump = (p, t) => {
      for (const q of fixtures)
        if (Math.abs(p.x - q.b.x) < q.b.w + 0.4 && Math.abs(p.z - q.b.z) < q.b.d + 0.4) {
          q.age = t;
          q.weight = Math.sign(Math.cos(p.angle)) * Math.min(1.19, p.force);
        }
    };
    return root;
  }
  return court;
})();
