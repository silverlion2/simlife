"use strict";
// The bell hangs forward of the mantle at striking height. The octopus and
// its two armed tentacles are three distinct rigs, hit targets and lifetimes.
Art.leviathan = (() => {
  const { T, Form, pi, tau, lit, alloy, random } = Art;
  const { sin, cos } = Math;
  const { attach, skin, brass, scale, lip, arm, paintsSea, clamp, sides, bake } = Art.brine;
  const { mount, chain, brooch, leaf, crest } = Art.craft;
  const { pin, palette } = Art.plates;
  const shadow = skin(0x112636),
    deep = skin(0x1b4e5a),
    jade = skin(0x4b9287),
    bright = skin(0x6ba79d);
  const shell = lip(0xf3d596),
    rose = lip(0xd98659),
    mollusk = lip(0x98524a);
  const copper = brass(0x9b683f),
    bronze = brass(0xcd9043),
    gold = brass(0xffc577),
    rim = alloy(0xefbd65);
  const dark = alloy(0x322935),
    steel = alloy(0x435669),
    black = 0x110e18;
  const shine = lit(0xffbe42),
    hot = lit(0xff631c),
    pale = lit(0xfff5ae);
  const hues = [0xffbf63, 0xff7b3b, 0x87ffdb, 0x8bdfff];
  // Fixed to the wreck, the neck and shoulders cannot spin around to
  // stare astern. Let the gaze return to the centre as the target
  // crosses behind the monster, including at the signed angle seam.
  function gazeAngle(bearing, limit) {
    const angle = Art.animalMotion.wrap(bearing);
    const f = clamp((pi - Math.abs(angle)) / (pi - limit));
    return clamp(angle, -limit, limit) * f * f * (3 - 2 * f);
  }
  function clasps(hinge) {
    const bands = [];
    const light = lit(0x71f4ff);
    for (const s of sides) {
      const f = new Form();
      const path = (t) => [
        s * (1 - 2 * t) * 1.133,
        -0.369 - 1.772 * t,
        1.003 - 0.482 * Math.pow(1 - 2 * t, 2) + 0.047 * s,
      ];
      for (let i = 0; i < 14; i++) {
        const t = (i + 0.5) / 14;
        const [x, y, z] = path(t);
        f.hoop(
          i % 2 ? steel : s > 0 ? brass(0x60433b) : dark,
          x,
          y,
          z,
          0.129,
          0.053,
          0.21,
          i % 2 ? 1.216 : 0.104,
          -0.821 * s,
          11,
        );
        if (i % 3 === 1) f.rock(light, x, y, z + 0.116, 0.083, 0.098, 0.103);
      }
      const [x, y, z] = path(0.286);
      f.rock(steel, x, y, z, 0.434, 0.442, 0.221);
      f.hoop(gold, x, y, z + 0.081, 0.168, 0.037);
      f.rock(light, x, y, z + 0.091, 0.221, 0.244, 0.144);
      f.glow(x, y, z + 0.204, 0x53ceff, 1.168, 0.477);
      bands.push(mount(hinge, f));
    }
    return (u) => {
      for (const [i, b] of bands.entries()) {
        const visible = !!u.shield && ((u.clasps ?? 3) & (1 << i)) !== 0;
        b.scale.setScalar(visible ? 1 : 0.001);
        b.visible = visible;
      }
    };
  }
  function chime(actor, body, tone) {
    const hinge = attach(body, 0, 3.153, 0.666);
    const f = new Form();
    f.hoop(steel, 0, -0.102, 0, 0.171, 0.075);
    f.hoop(gold, 0, -0.272, 0, 0.169, 0.077, 0, 0.5 * pi);
    f.turn(
      bronze,
      0,
      0,
      0,
      [
        [-1.974, 0.87],
        [-1.963, 1.009],
        [-1.87, 1.022],
        [-1.758, 0.942],
        [-1.667, 0.817],
        [-1.517, 0.751],
        [-1.154, 0.671],
        [-0.851, 0.647],
        [-0.723, 0.628],
        [-0.595, 0.548],
        [-0.49, 0.334],
        [-0.442, 0.177],
        [-0.404, 0.145],
        [-0.396, 0],
      ],
      1,
      52,
    );
    f.turn(
      copper,
      0,
      0,
      0,
      [
        [-1.976, 0.872],
        [-1.798, 0.802],
        [-1.59, 0.668],
        [-1.261, 0.588],
        [-1.118, 0],
      ],
      1,
      40,
    );
    for (const [height, r, w] of [
      [-0.543, 0.434, 0.04],
      [-0.756, 0.651, 0.046],
      [-0.866, 0.654, 0.033],
      [-1.489, 0.751, 0.026],
      [-1.555, 0.766, 0.034],
      [-1.774, 0.964, 0.024],
      [-1.942, 1.018, 0.057],
    ]) {
      f.hoop(gold, 0, height, 0, r, w, pi / 2, 0, 0, 40);
    }
    f.hoop(hot, 0, -1.96, 0, 0.861, 0.047, pi / 2, 0, 0, 42);
    f.hoop(shine, 0, -1.773, 0, 0.756, 0.087, pi / 2);
    f.turn(
      shine,
      0,
      0,
      0,
      [
        [-1.823, 0.57],
        [-1.657, 0.672],
        [-1.49, 0.379],
        [-1.31, 0.017],
      ],
      1,
      24,
    );
    const tap = new Form();
    tap.rod(copper, 0, -0.281, 0, 0.113, 0.746, 0.113);
    tap.orb(gold, 0, -0.767, 0, 0.389, 0.456, 0.389);
    tap.hoop(hot, 0, -0.759, 0, 0.191, 0.019, pi / 2);
    tap.tip(steel, 0, -1.028, 0, 0.221, 0.27, 0.221, pi);
    tap.glow(0, -0.613, 0.158, 0xff7e28, 2.27, 0.629);
    const clapper = mount(hinge, tap, 0, -1.448, 0);
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24;
      const q = [sin(a), cos(a)];
      f.rock(rim, q[0] * 0.966, -1.833, q[1] * 0.966, 0.092, 0.117, 0.092, 0, a);
      f.sweep(
        i % 3 ? copper : gold,
        [
          [q[0] * 0.631, -0.876, q[1] * 0.631, 0.019],
          [q[0] * 0.675, -1.157, q[1] * 0.675, 0.032],
          [q[0] * 0.734, -1.462, q[1] * 0.734, 0.018],
          [q[0] * 0.832, -1.659, q[1] * 0.832, 0.008],
        ],
        5,
      );
      if (i % 2 === 0) {
        f.rock(gold, q[0] * 0.546, -0.602, q[1] * 0.546, 0.14, 0.153, 0.129, 0, a);
        f.rock(steel, q[0] * 0.61, -0.61, q[1] * 0.61, 0.078, 0.088, 0.086, 0, a);
      }
    }
    f.rod(steel, 0, -1.177, 0.679, 0.62, 0.082, 0.62, pi / 2);
    f.hoop(gold, 0, -1.177, 0.732, 0.308, 0.037);
    crest(f, bronze, gold, hues[tone], 0, -1.172, 0.764, 0.313, 8);
    mount(hinge, f);
    const color = palette(3, hues[tone], 2);
    for (const s of sides) pin(actor, hinge, color, s, [s * 0.607, -1.236, 0.393], [0.17, s * 0.96, 0], 1.14);
    pin(actor, hinge, color, 0, [0, -1.174, 0.777], [-0.038, 0, 0], 1.21);
    const padlock = clasps(hinge);
    return (t, u, m, bite) => {
      padlock(u);
      const fall = m.fall;
      const strike = u.fired?.id === 4 ? bite : 0;
      hinge.rotation.z = 0.127 * sin(2.319 * t) + m.twist * 0.372 + strike * 0.509 + fall * 0.984;
      hinge.rotation.x = 0.122 + 0.137 * sin(1.638 * t + 0.627) + m.along * 0.379 - 0.667 * strike;
      clapper.rotation.z = -0.147 * cos(2.319 * t) + m.side * 0.741 - strike * 0.804;
      clapper.rotation.x = 0.245 * sin(1.714 * t) + m.along * 0.864 + strike;
    };
  }
  function coral(f, x, y, z, r, d, ink, level, rng) {
    const ex = x + (d * 0.382 + rng() * 0.36 - 0.18) * r,
      ey = y + r * (0.58 + 0.42 * rng()),
      ez = z + (rng() - 0.45) * r * 0.59;
    f.sweep(
      ink,
      [
        [x, y, z, 0.145 * r],
        [x + 0.07 * r * d, y + 0.366 * r, z, 0.137 * r],
        [ex, ey - 0.12 * r, ez, 0.09 * r],
        [ex, ey, ez, 0.072 * r],
      ],
      6,
    );
    f.rock(level ? ink : rose, ex, ey, ez, r * 0.17, r * 0.189, r * 0.17);
    if (!level) return;
    coral(f, ex, ey, ez, r * 0.748, -d, ink, level - 1, rng);
    coral(f, x + 0.062 * d * r, y + 0.397 * r, z, r * 0.718, d * 1.669, ink, level - 1, rng);
    if (level === 2) coral(f, ex, ey, ez, r * 0.563, d * 1.89, ink, 0, rng);
  }
  function crown(body, fine) {
    const f = new Form(),
      rng = random(71594);
    // Broken pipes follow the vault of the head. Cut open ends are inset
    // and their gilt rims catch the moon light.
    for (let j = 0; j < 17; j++) {
      const a = (j * tau) / 17,
        x = 1.599 * sin(a),
        z = -2.712 + 1.154 * cos(a);
      const h = 0.953 + 1.242 * rng() + 0.542 * Math.pow(cos(a * 3), 2);
      const y = 5.816 - 0.154 * cos(a),
        r = 0.152 + 0.146 * rng();
      const lean = -0.313 * sin(a);
      const ox = x - sin(lean) * h * 0.87;
      f.turn(
        j % 3 === 2 ? copper : bronze,
        x,
        y,
        z,
        [
          [0, r * 1.13],
          [h * 0.811, r],
          [h * 0.976, r * 0.946],
          [h, r * 1.09],
          [h, r * 0.848],
          [h - 0.262, r * 0.876],
        ],
        1,
        12,
        -0.269 * cos(a),
        0,
        lean,
      );
      const Y = y + h * cos(lean) * cos(0.269 * cos(a)),
        Z = z - h * sin(0.269 * cos(a)) * cos(lean);
      const X = x - sin(lean) * h;
      f.rod(black, X + 0.025 * sin(lean), Y - 0.066, Z, 1.77 * r, 0.026, 1.77 * r, -0.269 * cos(a), 0, lean);
      f.hoop(rim, X, Y, Z, r, 0.029, pi / 2 - 0.269 * cos(a), 0, lean, 14);
      f.hoop(
        steel,
        x - (h - 0.37) * sin(lean),
        Y - 0.351,
        Z + 0.078 * cos(a),
        r * 1.017,
        0.032,
        pi / 2 - 0.269 * cos(a),
        0,
        lean,
        14,
      );
      if (j % 2 === 1) f.rock(j % 3 ? gold : hot, ox, Y - 0.268, Z + r, 0.129, 0.16, 0.11);
    }
    for (const s of sides) {
      const red = lip(0xe14a30),
        tint = lip(0x9e2d2b);
      for (let j = 0; j < (fine ? 4 : 3); j++)
        coral(
          f,
          (1.268 + j * 0.198) * s,
          5.175,
          -1.73 - j * 0.446,
          0.784 + 0.298 * rng(),
          s,
          j % 2 ? red : tint,
          3,
          rng,
        );
      chain(f, bronze, [s * 0.474, 6.194, -0.738], [s * 1.886, 5.148, -0.77], 0.157, 0.079, 13);
      // A pair of splintered masts and the remnants of their sails.
      const post = [s * 2.018, 4.638, -3.089],
        tip = [s * 3.063, 7.62 + s * 0.357, -3.653];
      f.beam(copper, post, tip, 0.15, 0.16, true);
      f.beam(steel, [s * 2.342, 6.3, -3.225], [s * 4.02, 7.33 + s * 0.36, -3.37], 0.115, 0.124, true);
      const redCloth = [0x6e2024, 0x8a2727, 0x9f342e];
      for (let j = 0; j < 10; j++) {
        const u = j / 10,
          v = (j + 1) / 10;
        const top = (a) => [
          s * (2.849 + a * 1.151),
          6.741 + s * 0.369 + a * 0.555,
          -3.38 + 0.196 * sin(a * pi),
        ];
        const base = (a) => [
          s * (2.596 + a * 1.51),
          5.19 + s * 0.499 + a * 1.19 - 0.45 * sin(pi * a) - 0.479 * rng(),
          -3.05 + 0.554 * sin(a * 2.68),
        ];
        f.face(redCloth[j % 3], [top(u), top(v), base(v), base(u)]);
      }
      f.beam(0x714b2c, [s * 4, 7.33 + s * 0.36, -3.37], tip, 0.029);
      f.beam(0x714b2c, [s * 3.44, 4.617, -3.36], tip, 0.037);
      f.rock(gold, ...tip, 0.193, 0.262, 0.192);
    }
    f.turn(
      copper,
      0,
      5.662,
      -2.537,
      [
        [-0.177, 1.804],
        [0.123, 2.062],
        [0.365, 1.802],
        [0.431, 1.824],
      ],
      0.837,
      33,
    );
    f.hoop(gold, 0, 5.888, -2.537, 1.832, 0.061, pi / 2);
    return mount(body, f);
  }
  function colony(f, x, y, z, r, rng, normal = 0) {
    const w = r * 1.63;
    f.turn(
      shell,
      x,
      y,
      z,
      [
        [0, r * 1.11],
        [w * 0.28, r],
        [w * 0.658, r * 0.604],
        [w * 0.88, r * 0.536],
        [w * 0.91, r * 0.428],
        [w * 0.56, r * 0.372],
      ],
      1,
      7,
      0.593,
      0,
      normal,
    );
    f.rock(
      0x4b3830,
      x - sin(normal) * w * 0.71,
      y + cos(normal) * w * 0.573,
      z + w * 0.401,
      r * 0.749,
      r * 0.47,
      r * 0.65,
      0.611,
    );
    for (let j = 0; j < 2; j++) {
      const angle = rng() * tau;
      f.rock(
        j ? shell : rose,
        x + r * sin(angle) * 0.977,
        y + 0.228 * r,
        z + r * cos(angle) * 1.14,
        r * 0.943,
        r * 0.854,
        r * 1.056,
        0.234,
      );
    }
  }
  // A ring of sclera sits just below two independently closing lids.
  function eye(body, s, port) {
    const pivot = attach(body, s * 1.134, 4.342, -0.152);
    pivot.rotation.set(-0.066, s * 0.292, s * 0.253, "YXZ");
    const iris = new Form(),
      casework = new Form();
    casework.orb(shadow, 0, 0, -0.128, 1.308, 0.938, 0.937);
    casework.orb(black, 0, 0, 0.141, 1.149, 0.811, 0.64);
    for (const k of sides) {
      const rim = [];
      for (let j = 0; j <= 9; j++) {
        const t = j / 9;
        rim.push([
          s * (t - 0.5) * 1.176,
          k * 0.324 * sin(pi * t),
          0.315 + 0.121 * sin(pi * t),
          0.031 + (0.039 + 0.027 * k) * sin(pi * t),
        ]);
      }
      casework.sweep(k > 0 ? bright : mollusk, rim, 9);
    }
    mount(pivot, casework);
    const o = attach(pivot, 0, -0.018, 0.137);
    const color = hues[port];
    iris.orb(brass(0xd77925), 0, 0, 0.125, 0.923, 0.693, 0.553);
    iris.orb(lit(color), 0, 0, 0.213, 0.823, 0.603, 0.411);
    for (let j = 0; j < 21; j++) {
      const a = (tau * j) / 21;
      iris.beam(
        j % 3 ? copper : gold,
        [sin(a) * 0.189, cos(a) * 0.159, 0.409],
        [sin(a) * 0.358, cos(a) * 0.289, 0.309],
        0.019,
        0.027,
      );
    }
    iris.orb(0x170e13, 0, 0, 0.407, 0.427, 0.123, 0.082);
    iris.rock(0x110917, 0.003, 0, 0.441, 0.182, 0.541, 0.089);
    iris.orb(pale, -0.098, 0.117, 0.471, 0.121, 0.109, 0.034);
    iris.rock(lit(0xffffff), -0.022, 0.056, 0.492, 0.047, 0.038, 0.039);
    iris.glow(0, 0, 0.437, color, 1.45, 0.357);
    const oculus = mount(o, iris);
    const lid = new Form();
    lid.sweep(
      deep,
      [
        [-0.607, 0, 0.237, 0.012],
        [-0.353, 0.223, 0.351, 0.079],
        [0, 0.319, 0.409, 0.085],
        [0.317, 0.226, 0.338, 0.084],
        [0.612, -0.025, 0.192, 0.025],
      ],
      10,
    );
    const top = mount(pivot, lid);
    return (t, m, threat, look) => {
      const blink = clamp(Math.pow(Math.max(0, cos(t * 1.927 + 0.099 * s)), 109) + 0.182 * m.k);
      o.rotation.y = -0.179 * s + look * 0.726;
      oculus.scale.y = clamp(1 - blink - 0.22 * threat - m.fall, 0.038);
      top.position.y = -0.439 * blink - 0.193 * threat;
      top.rotation.z = s * 0.146 * threat;
    };
  }
  function mantle(body, port, fine) {
    const f = new Form(),
      rng = random(6410785),
      tone = paintsSea[port];
    f.turn(
      tone,
      0,
      0,
      -2.668,
      [
        [-1.033, 0.021],
        [-0.276, 1.88],
        [0.59, 2.418],
        [1.793, 2.483],
        [2.368, 2.636],
        [3.561, 2.782],
        [4.414, 2.612],
        [5.152, 2.438],
        [5.874, 1.999],
        [6.222, 1.16],
        [6.531, 0.068],
      ],
      0.923,
      39,
    );
    f.orb(deep, 0, 4.221, -1.609, 4.881, 2.696, 2.889);
    f.orb(shadow, 0, 3.402, -0.616, 2.363, 2.257, 1.865);
    f.orb(0x351823, 0, 3.154, -0.127, 1.851, 1.497, 1.588);
    const gaze = [];
    for (const s of sides) {
      // Eye bags, iridescent ridges, and the leathery supraorbital horn.
      f.orb(deep, s * 1.731, 3.621, -1.081, 1.484, 1.872, 1.65);
      f.orb(tone, s * 1.436, 4.432, -0.882, 2.088, 2.154, 1.488);
      f.sweep(
        tone,
        [
          [s * 0.097, 4.211, -0.098, 0.182],
          [s * 0.55, 4.611, 0.041, 0.268],
          [s * 1.37, 4.968, -0.119, 0.439],
          [s * 1.94, 5.174, -0.351, 0.351],
          [s * 2.286, 5.315, -0.608, 0.251],
          [s * 2.602, 5.821, -0.818, 0.031],
        ],
        15,
      );
      f.sweep(
        jade,
        [
          [s * 0.231, 4.289, 0.13, 0.086],
          [s * 0.609, 4.561, 0.268, 0.124],
          [s * 1.267, 4.863, 0.257, 0.129],
          [s * 1.798, 5.052, 0.057, 0.187],
          [s * 2.304, 5.389, -0.437, 0.056],
        ],
        10,
      );
      for (let i = 0; i < 4; i++) {
        const y = i * 0.109;
        f.sweep(
          i % 2 ? deep : jade,
          [
            [s * 0.664, 4.062 - y, 0.189 - y, 0.038],
            [s * 1.161, 3.979 - y, 0.107 - y, 0.071],
            [s * 1.819, 4.24 - y, -0.089 - y, 0.093],
            [s * 2.151, 4.453 - y, -0.398, 0.072],
            [s * 2.632, 4.673 - y, -1.462, 0.011],
          ],
          7,
        );
      }
      // A ridge of folded flesh and irregular calcified spines.
      for (let j = 0; j < 6; j++) {
        const x = 0.147 + j * 0.233;
        f.sweep(
          j % 2 ? deep : jade,
          [
            [s * x * 0.28, 4.367, -0.107, 0.052],
            [s * x * 0.693, 4.807, 0.012, 0.116],
            [s * x * 1.237, 5.211, -0.081 - x * 0.28, 0.134],
            [s * x * 1.432, 5.727, -0.73 - x * 0.221, 0.089],
            [s * x, 6.011, -1.88, 0.033],
          ],
          8,
        );
        const h = 0.131 + 0.264 * rng();
        f.tip(
          shell,
          s * (1.989 + rng() * 0.375),
          4.518 + j * 0.176,
          -1.136 - rng() * 0.194,
          0.223,
          h * 2,
          0.247,
          0.407,
          0,
          -s * 0.979,
        );
      }
      for (let i = 0; i < (fine ? 46 : 21); i++) {
        const a = 0.447 + rng() * 1.958;
        const y = 4.944 + rng() * 1.191;
        const r = (1 - (y - 5.197) * 0.167) * 2.579;
        const x = r * sin(a),
          z = -2.247 + r * 0.939 * cos(a),
          w = 0.049 + 0.136 * rng();
        colony(f, s * x, y, z, w, rng, -s * a * 0.729);
      }
      // Large facets below the cheek turn into the neck of each tendril.
      f.sweep(
        tone,
        [
          [s * 0.442, 3.892, -0.176, 0.283],
          [s * 1.127, 3.602, -0.19, 0.447],
          [s * 1.574, 2.811, -0.338, 0.555],
          [s * 1.381, 1.992, -0.639, 0.577],
          [s * 0.937, 1.206, -1.496, 0.901],
        ],
        16,
      );
      for (let i = 0; i < 6; i++) {
        const x = 0.821 + i * 0.16;
        f.tip(shell, s * x, 3.618 - 0.16 * i, -0.071, 0.171, 0.561, 0.169, pi - 0.6, -s * 0.374, s * 0.351);
      }
      gaze.push(eye(body, s, port));
    }
    // Upper and lower halves of the hooked beak.
    f.turn(
      dark,
      0,
      0,
      0.301,
      [
        [3.13, 0.013],
        [3.238, 0.209],
        [3.504, 0.396],
        [3.998, 0.516],
        [4.309, 0.263],
        [4.611, 0.021],
      ],
      1.421,
      19,
    );
    f.sweep(
      alloy(0x647285),
      [
        [0, 4.423, 0.4, 0.112],
        [0, 4.099, 0.875, 0.151],
        [0, 3.806, 1.021, 0.142],
        [0, 3.443, 1.011, 0.106],
        [0, 3.113, 0.919, 0.071],
        [0, 3.026, 0.663, 0.014],
      ],
      9,
    );
    for (const s of sides) {
      f.sweep(
        steel,
        [
          [s * 0.131, 4.374, 0.434, 0.024],
          [s * 0.396, 3.91, 0.743, 0.058],
          [s * 0.277, 3.56, 0.759, 0.041],
          [s * 0.181, 3.298, 0.661, 0.016],
        ],
        7,
      );
      chain(f, steel, [s * 1.226, 3.42, -0.128], [s * 0.068, 3.034, 0.67], 0.283, 0.119, 8);
    }
    f.turn(
      mollusk,
      0,
      2.833,
      0.138,
      [
        [-0.228, 0.118],
        [0, 0.489],
        [0.165, 0.458],
        [0.246, 0.446],
      ],
      1.073,
      22,
    );
    mount(body, f);
    const jaw = new Form();
    jaw.sweep(
      dark,
      [
        [0, -0.137, -0.42, 0.407],
        [0, -0.163, 0.034, 0.351],
        [0, -0.015, 0.422, 0.186],
        [0, 0.152, 0.506, 0.016],
      ],
      11,
    );
    for (const s of sides)
      for (let k = 0; k < 3; k++) jaw.tip(shell, s * 0.276, 0.021, -0.16 + 0.146 * k, 0.076, 0.238, 0.115);
    const lower = mount(body, jaw, 0, 3.011, 0.229);
    return (t, m, threat, look, bite) => {
      for (const blink of gaze) blink(t, m, threat, look);
      lower.rotation.x = 0.087 + 0.581 * threat + 0.63 * m.k - 0.157 * bite;
    };
  }
  function monarch(actor, port, fine) {
    const body = attach(actor);
    const expression = mantle(body, port, fine),
      bell = chime(actor, body, port);
    const pipes = crown(body, fine),
      arms = [];
    const fire = new Form();
    for (let i = 0; i < 17; i++) {
      const a = (i * tau) / 17,
        x = 1.887 * sin(a),
        z = -2.751 + 1.157 * cos(a);
      fire.rock(hot, x, 6.917, z, 0.136, 0.28, 0.159);
      if (i % 5 === 0) fire.glow(x, 7.218, z, 0xff4912, 3.711, 0.732);
    }
    const burn = mount(body, fire);
    for (const s of sides) {
      // Each pair has its own length, taper and phase. The far pair
      // fans above the water. The inner pair cradle the vulnerable bell.
      const wrap = arm(body, 6.42, 0.624, { side: s, fine, shade: port });
      const middle = arm(body, 8.81, 0.944, { side: s, fine, shade: (port + 1) % 4 });
      const rear = arm(body, 10.83, 0.841, { side: s, fine, shade: port });
      const target = new T.Vector3(),
        inverse = new T.Quaternion();
      arms.push((t, p, m, b, action, shock) => {
        const wave = sin(t * 1.486 + s * 1.507),
          q = sin(t * 2.108 - 0.72 * s),
          j = sin(t * 1.332 + 0.327 * s);
        const n = 0.246 * wave + 0.276 * m.k - 0.553 * b;
        wrap.link(
          [
            [s * 0.791, 3.706, -0.385],
            [s * 1.211, 3.371, 0.212],
            [s * 1.538, 2.733 + n * 0.447, 0.326],
            [s * (1.608 + n * 0.563), 2.064 + n, 0.628],
            [s * (1.594 + 0.214 * q + 0.377 * p), 1.529 + n, 0.852],
            [s * (1.912 + 0.439 * q + 0.471 * p), 1.011 + n * 0.693, 0.941],
            [s * (2.446 + 0.373 * q + 0.443 * p), 0.881 + n, 0.894],
            [s * (2.872 + 0.323 * q + 0.432 * p), 1.319 + n + p * 0.681, 0.636],
            [s * (2.687 + 0.313 * q + 0.619 * p), 1.653 + n + p * 0.702, 0.447],
            [s * (2.367 + 0.273 * q + 0.704 * p), 1.517 + n + p * 0.673, 0.377],
          ],
          [s * 0.781, 0.553, -1],
          -s * 0.728,
          actor.userData,
        );
        const curve = [
          [s * 1.847, 2.119, -1.3],
          [s * 2.791, 2.244 + n, -0.776],
          [s * 3.28, 1.923 + n, 0.214],
          [s * (3.478 + n * 0.69), 1.028 + n, 0.933],
          [s * 3.936, 0.578 + n, 1.191],
          [s * (4.712 + n * 0.331), 0.719 + n, 1.146],
          [s * 5.477, 1.16 + n + 0.527 * p, 0.782],
          [s * (5.882 + j * 0.392), 2.394 + n + 0.637 * p, 0.428],
          [s * (5.576 + j * 0.683), 3.163 + n + 0.637 * p, 0.311 + q * 0.256],
          [s * (4.901 + j * 0.848), 3.141 + n + 0.968 * p, 0.007 + q * 0.319],
          [s * (4.716 + j * 0.726), 2.59 + n + 1.017 * p, 0.011 + q * 0.407],
        ];
        // Snap the near-side arm along the exact locked line. All points
        // are transformed back into the moving and recoiling head's space.
        if (shock) {
          const a = shock.arms[s < 0 ? 0 : 1];
          // Excite the free curl before the directed slam overrides
          // its trajectory. The submerged root stays on the mantle.
          for (let i = 1; i < curve.length; i++) {
            const k = i / (curve.length - 1);
            const swell = sin(pi * k);
            curve[i][0] += swell * 1.37 * a.roll + 0.74 * k * a.tilt;
            curve[i][1] += swell * 0.82 * a.pitch - 0.51 * k * a.flex;
            curve[i][2] -= k * k * 1.14 * a.wrist;
          }
        }
        const c = action.lane;
        if (c?.id === 5 && s === (sin(c.angle) < 0 ? -1 : 1)) {
          const force = action.slam;
          inverse.copy(body.quaternion).invert();
          for (let i = 1; i < curve.length; i++) {
            const k = i / (curve.length - 1),
              v = curve[i];
            const bend = 1.601 * s * (1 - k) ** 2,
              dist = c.length * k;
            target.set(
              sin(c.angle) * dist + bend,
              0.491 + 1.821 * (1 - k) ** 4 + 0.973 * sin(pi * k) * (1 - force),
              cos(c.angle) * dist - 0.389 * (1 - k),
            );
            target.sub(body.position).applyQuaternion(inverse);
            v[0] += (target.x - v[0]) * force;
            v[1] += (target.y - v[1]) * force;
            v[2] += (target.z - v[2]) * force;
          }
        }
        middle.link(curve, [s * 0.426, 1, -0.861], s * 0.474, actor.userData);
        rear.link(
          [
            [s * 1.757, 2.443, -3.593],
            [s * 2.657, 2.562, -3.843],
            [s * 3.672, 3.067, -3.513],
            [s * 4.477, 4.197 + j * 0.298, -3.005],
            [s * (5.017 + j * 0.267), 5.008 + j * 0.272, -2.726],
            [s * (5.949 + j * 0.264), 5.213 + q * 0.427 + p * 0.616, -2.53],
            [s * (6.816 + j * 0.326), 4.579 + q * 0.467 + p, -2.396],
            [s * (7.167 + j * 0.329), 3.683 + q * 0.56 + p * 1.493, -2.5],
            [s * (7.056 + j * 0.496), 2.668 + q * 0.651 + p * 1.612, -2.781],
            [s * (6.42 + j * 0.58), 2.217 + q * 0.732 + p * 1.794, -3.025],
            [s * (5.927 + j * 0.534), 2.913 + q * 0.824 + p * 1.82, -3.314],
          ],
          [-s * 0.32, 1, -1],
          s * 1.086,
          actor.userData,
        );
      });
    }
    return (u, t, m, p, b, action) => {
      const look = gazeAngle(u.gaze || 0, 1.22);
      // Losing the second clasp opens the shield immediately. The bell
      // keeps its height at release and sinks under its own weight.
      const drop = u.shield ? 0 : clamp((3.94 - (u.breach || 0)) / 0.247);
      const h = 0.273 - 0.395 * drop * drop * (3 - 2 * drop);
      body.position.y = h + 0.109 * sin(t * 1.916) + p * 0.46 - b * 0.43 - 0.628 * m.k - 1.3 * m.collapse;
      body.position.z = 0.088 * cos(t * 2.673) - p * 0.31 + b * 0.217 + m.along * 0.376;
      body.position.x = m.side * 0.281;
      body.rotation.set(
        -0.087 - 0.023 * sin(1.28 * t) + p * 0.086 - b * 0.093 + m.along * 0.086 - 0.327 * m.collapse,
        look * 0.123 + m.twist * 0.127,
        0.035 * sin(t * 1.616) - m.side * 0.181 + 0.373 * m.fall,
      );
      const salvo = action.lane?.id === 3 ? p + (1 - p) * b : 0;
      const fireU = u.red ? 0.819 + 0.103 * cos(t * 4.817) : salvo;
      burn.visible = !!fireU;
      burn.scale.setScalar(Math.max(0.001, (0.921 + fireU * 0.079) * clamp(fireU * 6)));
      pipes.rotation.x = 0.012 * sin(2.89 * t) + p * 0.021 - m.along * 0.061 - 0.062 * salvo;
      bell(t, u, m, b);
      expression(t, m, p, look, b);
      const shock = FrostLimbs.sample(u);
      if (shock) {
        body.rotation.z += shock.bank * 0.44;
        pipes.rotation.x += shock.nod;
      }
      for (const sway of arms) sway(t, p, m, b, action, shock);
    };
  }
  // Each fluke is forged around a recessed bronze channel. The links
  // leave the winch in pairs as the hook travels down the marked lane.
  function flukes(actor, wrist, port, fine) {
    const f = new Form();
    f.hoop(steel, 0, -0.03, 0, 0.343, 0.113);
    f.hoop(gold, 0, -0.03, 0.046, 0.347, 0.049);
    f.hoop(copper, 0, -0.03, -0.046, 0.347, 0.049);
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [-2.686, 0.059],
        [-2.476, 0.221],
        [-2.203, 0.169],
        [-1.959, 0.199],
        [-0.747, 0.152],
        [-0.54, 0.198],
        [-0.383, 0.191],
        [-0.266, 0.134],
      ],
      0.924,
      12,
    );
    f.beam(bronze, [0, -2.304, 0.176], [0, -0.441, 0.134], 0.091, 0.06);
    f.box(dark, 0, -0.686, 0, 1.822, 0.246, 0.326);
    f.box(bronze, 0, -0.686, 0.167, 1.881, 0.062, 0.043);
    for (const y of [-0.389, -0.89, -2.006, -2.224, -2.43])
      f.hoop(gold, 0, y, 0, y < -2 ? 0.205 : 0.179, 0.042, pi / 2);
    const rng = random(907);
    for (const s of sides) {
      f.tip(bronze, s * 1.009, -0.686, 0, 0.492, 0.411, 0.466, 0, 0, (-s * pi) / 2);
      f.rod(gold, s * 0.798, -0.686, 0, 0.432, 0.096, 0.422, 0, 0, (-s * pi) / 2);
      f.rock(rim, s * 0.559, -0.686, 0.18, 0.13, 0.143, 0.113);
      f.sweep(
        steel,
        [
          [0, -2.293, 0, 0.227],
          [s * 0.317, -2.302, 0, 0.217],
          [s * 0.716, -2.189, 0, 0.186],
          [s * 1.028, -1.945, 0, 0.16],
          [s * 1.265, -1.56, 0, 0.133],
          [s * 1.34, -1.257, 0, 0.068],
        ],
        11,
      );
      f.sweep(
        bronze,
        [
          [s * 0.06, -2.309, 0.188, 0.044],
          [s * 0.482, -2.266, 0.196, 0.041],
          [s * 0.956, -1.998, 0.151, 0.047],
          [s * 1.277, -1.584, 0.131, 0.036],
        ],
        6,
      );
      f.turn(
        steel,
        s * 1.326,
        -1.318,
        0,
        [
          [-0.357, 0.032],
          [-0.181, 0.326],
          [-0.166, 0.287],
          [0.161, 0.167],
          [0.547, 0.004],
        ],
        0.656,
        6,
        0,
        0,
        -s * 0.292,
      );
      f.sweep(
        rim,
        [
          [s * 1.027, -1.561, 0.08, 0.028],
          [s * 1.197, -1.41, 0.14, 0.054],
          [s * 1.456, -0.815, 0.004, 0.01],
        ],
        6,
      );
      f.sweep(
        bronze,
        [
          [s * 1.064, -1.617, 0, 0.034],
          [s * 1.014, -1.39, 0, 0.089],
          [s * 1.044, -1.252, 0, 0.016],
        ],
        6,
      );
      for (let j = 0; j < (fine ? 9 : 5); j++) {
        const x = s * (0.063 + rng() * 0.937);
        const y = -2.338 + 0.227 * x * x;
        if (j % 3 === 1) colony(f, x, y + 0.065, 0.077, 0.087, rng, -s * 0.332);
        else
          f.sweep(
            scale(j % 2 ? 0x2d493b : 0x496142),
            [
              [x, y, 0, 0.062],
              [x + 0.037, y - 0.219, 0, 0.045],
              [x + 0.097, y - 0.193 - rng() * 0.467, 0.117, 0.01],
            ],
            5,
          );
      }
    }
    const gem = hues[port];
    f.rod(copper, 0, -0.694, 0.203, 0.64, 0.173, 0.64, pi / 2);
    crest(f, bronze, gold, gem, 0, -0.694, 0.328, 0.287, 8);
    f.rock(lit(gem), 0, -2.264, 0.207, 0.202, 0.267, 0.179);
    const head = mount(actor, f),
      drum = new Form();
    head.scale.setScalar(1.219);
    drum.rod(dark, 0, 0, 0.246, 1.04, 1.048, 1.04, 0, 0, pi / 2);
    for (const s of sides) {
      drum.rod(copper, s * 0.538, 0, 0.246, 1.369, 0.179, 1.369, 0, 0, pi / 2);
      drum.hoop(gold, s * 0.59, 0, 0.246, 0.651, 0.058, 0, pi / 2);
      drum.rock(steel, s * 0.71, 0, 0.227, 0.329, 0.63, 0.63);
    }
    for (let j = 0; j < 6; j++)
      drum.hoop(j === 3 ? rim : steel, j * 0.161 - 0.4, 0, 0.241, 0.513, 0.081, 0, pi / 2, 0, 14);
    const roller = mount(wrist, drum);
    const links = Array.from({ length: fine ? 32 : 24 }, (_, j) => {
      const f = new Form();
      f.hoop(j % 4 === 3 ? bronze : steel, 0, 0, 0, 0.153, 0.051, 0, 0, 0, fine ? 11 : 8);
      return mount(actor, f);
    });
    const from = new T.Vector3(),
      to = new T.Vector3(),
      d = new T.Vector3(),
      up = new T.Vector3(0, 1, 0);
    const axis = new T.Quaternion(), tangent = new T.Vector3();
    return (t, u, m, p, b, yaw, action) => {
      const c = action.lane;
      const release = action.reach;
      const reach = (c?.length || 1) * release;
      const pitch = 0.041 + 0.119 * sin(t * 2.76) - p * 0.854 + 1.167 * release + 1.11 * m.fall;
      const depth = 1.497 + reach * 0.788;
      const spin = 0.122 + 0.146 * sin(t * 1.64) + m.twist * 0.463 - 0.623 * p + release * 0.337;
      roller.rotation.x = -reach * 0.86 - p * 1.72;
      wrist.updateMatrix();
      from.set(0, 0.044, 0.714).applyMatrix4(wrist.matrix);
      to.set(from.x + sin(yaw) * depth, from.y - 0.286 - 0.639 * release, from.z + cos(yaw) * depth);
      to.y = Math.max(0.228, to.y + (2.068 - to.y) * release);
      head.position.copy(to);
      head.rotation.set(pitch, yaw, spin + m.fall * 1.936, "YXZ");
      d.subVectors(to, from);
      // Lay out links from the hook. The last partial link emerges
      // from the drum without redistributing every ring along the line.
      const span = d.length(), gap = Math.max(0.368, span / links.length);
      const sag = 0.122 + 0.227 * (1 - release);
      for (let j = 0; j < links.length; j++) {
        const a = links[j], length = Math.max(0, Math.min(gap, span - j * gap));
        const fraction = Math.max(0, 1 - (j * gap + 0.5 * length) / span);
        const reveal = Math.max(0.001, length / gap);
        a.position.lerpVectors(from, to, fraction);
        a.position.y -= sin(fraction * pi) * sag;
        tangent.copy(d);
        tangent.y -= pi * cos(fraction * pi) * sag;
        a.quaternion.copy(axis.setFromUnitVectors(up, tangent.normalize()));
        a.rotateY(((j % 2) * pi) / 2 + 0.426 * t);
        a.scale.set(reveal, reveal * gap * 4.123, reveal);
      }
    };
  }
  function mortar(actor, wrist, port, fine) {
    const rack = new Form();
    const rng = random(8242),
      gem = hues[port];
    for (const s of sides) {
      rack.box(brass(0x624333), s * 0.741, -0.529, 0.178, 0.244, 0.497, 2.087, -0.108);
      rack.box(bronze, s * 0.741, -0.714, 0.178, 0.269, 0.093, 2.157, -0.108);
      for (let j = 0; j < 6; j++) {
        const z = j * 0.349 - 0.72;
        rack.rock(rim, s * 0.862, -0.503 + z * 0.127, z, 0.079, 0.111, 0.118);
      }
      rack.rod(steel, s * 0.671, 0, 0, 0.726, 0.576, 0.716, 0, 0, pi / 2);
      rack.hoop(gold, s * 0.947, 0, 0, 0.287, 0.071, 0, pi / 2);
      rack.rock(lit(gem), s * 0.985, 0, 0, 0.169, 0.268, 0.268);
      rack.sweep(
        copper,
        [
          [s * 0.697, 0.227, 0.324, 0.067],
          [s * 0.731, 0.279, 0.661, 0.094],
          [s * 0.711, 0.086, 1.075, 0.074],
          [s * 0.675, -0.34, 1.209, 0.103],
        ],
        8,
      );
      chain(rack, rim, [s * 0.793, -0.339, -0.866], [s * 0.811, -0.188, 1.029], 0.637, 0.064, 10);
    }
    mount(wrist, rack);
    const axle = attach(wrist);
    axle.scale.setScalar(1.137);
    const f = new Form();
    const gong = (z, r, w, ink = gold) => f.hoop(ink, 0, 0, z, r, w, 0, 0, 0, 27);
    f.turn(
      bronze,
      0,
      0,
      0,
      [
        [-1.34, 0.02],
        [-1.298, 0.34],
        [-1.117, 0.653],
        [-0.914, 0.712],
        [-0.476, 0.765],
        [0.096, 0.681],
        [0.381, 0.693],
        [1.302, 0.548],
        [1.662, 0.57],
        [1.844, 0.693],
        [2.014, 0.714],
        [2.158, 0.667],
        [2.157, 0.486],
        [1.948, 0.453],
        [1.341, 0.451],
        [1.233, 0],
      ],
      1,
      fine ? 36 : 24,
      pi / 2,
    );
    f.turn(
      dark,
      0,
      0,
      0,
      [
        [2.133, 0.499],
        [2.071, 0.449],
        [1.763, 0.402],
        [1.233, 0.374],
        [1.229, 0.01],
      ],
      1,
      22,
      pi / 2,
    );
    f.rod(copper, 0, 0, -1.361, 0.47, 0.247, 0.469, pi / 2);
    f.orb(rim, 0, 0, -1.536, 0.336, 0.337, 0.335);
    f.hoop(steel, 0, 0.576, -0.588, 0.286, 0.089, 0, pi / 2);
    f.hoop(steel, 0, 0.527, 0.542, 0.227, 0.078, 0, pi / 2);
    for (const [z, r, v] of [
      [-1, 0.693, 0.067],
      [-0.736, 0.741, 0.048],
      [-0.484, 0.755, 0.063],
      [0.247, 0.698, 0.061],
      [0.432, 0.679, 0.051],
      [1.297, 0.559, 0.048],
      [1.689, 0.575, 0.064],
      [1.886, 0.708, 0.045],
      [2.106, 0.692, 0.045],
      [2.147, 0.491, 0.041],
    ])
      gong(z, r, v);
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16,
        x = sin(a),
        y = cos(a);
      f.rock(j % 4 ? steel : lit(gem), x * 0.706, y * 0.706, 1.989, 0.096, 0.123, 0.129, 0, 0, -a);
      f.rock(steel, x * 0.735, y * 0.735, -0.845, 0.119, 0.133, 0.127, 0, 0, -a);
      f.sweep(
        j % 2 ? copper : rim,
        [
          [x * 0.687, y * 0.687, 0.411, 0.037],
          [x * 0.644, y * 0.644, 0.709, 0.067],
          [x * 0.558, y * 0.558, 1.298, 0.029],
        ],
        7,
      );
      if (j % 2)
        f.sweep(
          steel,
          [
            [x * 0.467, y * 0.467, 2.067, 0.024],
            [x * 0.431, y * 0.413, 1.835, 0.023],
            [x * 0.373, y * 0.373, 1.336, 0.019],
          ],
          6,
        );
    }
    for (let i = 0; i < (fine ? 21 : 12); i++) {
      const a = (rng() - 0.5) * 1.717;
      colony(f, sin(a) * 0.738, cos(a) * 0.74, -1.042 + rng() * 0.653, 0.048 + rng() * 0.063, rng, -a);
    }
    f.sweep(
      0x9d7654,
      [
        [0, 0.637, -0.882, 0.047],
        [0, 0.853, -1.153, 0.05],
        [0.22, 0.967, -1.199, 0.042],
        [0.297, 1.109, -1.343, 0.04],
      ],
      7,
    );
    const muzzle = mount(axle, f);
    const pulse = new Form();
    pulse.rod(hot, 0, 0, 0, 0.787, 0.052, 0.791, pi / 2);
    pulse.rod(shine, 0, 0, 0.034, 0.469, 0.049, 0.473, pi / 2);
    pulse.hoop(lit(gem), 0, 0, 0.26, 0.403, 0.049);
    pulse.glow(0, 0, 0.509, 0xff7a21, 3.66, 0.943);
    const ember = mount(muzzle, pulse, 0, 0, 1.549);
    const fuze = new Form();
    for (let j = 0; j < 11; j++) {
      const a = tau * rng(),
        y = 0.011 + rng() * 0.13;
      fuze.beam(
        j % 3 ? shine : pale,
        [0.017, y, 0.016],
        [0.276 * sin(a), y + rng() * 0.377, 0.242 * cos(a)],
        0.037,
      );
    }
    fuze.rock(pale, 0, 0, 0, 0.161, 0.168, 0.166);
    fuze.glow(0, 0, 0.049, 0xff991c, 0.999, 0.821);
    const spark = mount(muzzle, fuze, 0.297, 1.109, -1.343);
    return (t, u, m, p, b) => {
      muzzle.position.z = -b * 0.799 + p * 0.17;
      axle.rotation.x = -0.269 - 0.133 * sin(t * 1.807) - 0.362 * p - b * 0.483 + 0.745 * m.fall;
      ember.scale.setScalar(Math.min(1, 0.421 * p + p * p * 0.571 + 1.066 * b) + 0.013);
      spark.rotation.y = 17 * t;
      spark.scale.setScalar(0.019 + (1 + 0.162 * sin(t * 43)) * Math.min(1, p * 4));
    };
  }
  function weapon(actor, id, port, fine, single) {
    const s = id === 2 ? -1 : 1;
    const tentacle = arm(actor, 16.42, 1.159, { side: s, fine, shade: port, short: true });
    const cuff = attach(actor),
      wrist = attach(actor);
    const f = new Form();
    const armor = palette(3, hues[port], 2);
    f.orb(paintsSea[port], 0, 0, 0, 1.663, 2.12, 1.784);
    f.turn(
      copper,
      0,
      0,
      0,
      [
        [-0.598, 0.879],
        [-0.48, 0.958],
        [-0.264, 0.873],
        [0.279, 0.839],
        [0.598, 0.897],
        [0.667, 0.854],
      ],
      1.029,
      24,
    );
    for (const y of [-0.536, -0.411, 0.438, 0.616])
      f.hoop(gold, 0, y, 0, y < 0 ? 0.93 : 0.886, 0.068, pi / 2);
    for (let j = 0; j < 16; j++) {
      const x = sin((tau * j) / 16),
        z = cos((tau * j) / 16);
      f.tip(j % 2 ? steel : bronze, x * 0.976, 0.017, z * 0.976, 0.289, 0.422, 0.292, pi / 2, (tau * j) / 16);
      for (const y of [-0.427, 0.498]) f.rock(steel, x * 0.967, y, z * 0.967, 0.125, 0.124, 0.135);
    }
    mount(cuff, f);
    pin(actor, cuff, armor, 0, [0, -0.163, 1.001], [-0.148, 0, 0], 1.517);
    for (const d of sides)
      pin(actor, cuff, armor, d, [0.813 * d, 0.089, 0.506], [0.121, d * 1.077, d * 0.073], 1.437);
    const operate = (s < 0 ? flukes : mortar)(actor, wrist, port, fine);
    const vec = new T.Vector3();
    let lane, aim = 0;
    return (u, t, m, p, b, action) => {
      const wave = sin(t * 1.727 + s * 1.887),
        q = sin(2.461 * t - s * 0.936);
      const a = u.gaze ?? -s * 0.43;
      const resting = gazeAngle(a, 1.69) * (s < 0 ? 0.381 : 0.752);
      const bearing = action.lane?.angle ?? u.angle ?? 0;
      // Pick one route around the shoulder for the whole cast. A player
      // dodging behind the wrist must not flip the hook midway through.
      if (action.reset || lane !== bearing || !action.lane) {
        aim = resting + Art.animalMotion.wrap(bearing - resting);
        lane = action.lane ? bearing : undefined;
      }
      const yaw = resting + (aim - resting) * action.aim;
      const cut = action.cutoff;
      const fall = m.fall;
      const reach = 0.162 * q - 0.047 - 0.388 * p + (s > 0 ? -0.337 : 0.813) * b + 0.537 * m.along;
      const x = 0.243 * wave + sin(yaw) * reach + 0.479 * m.side + s * 0.966 * fall;
      const y =
        (s > 0 ? 2.426 : 3.613) +
        0.191 * q +
        0.921 * p -
        0.312 * b -
        0.547 * m.k -
        0.501 * cut -
        1.996 * m.collapse;
      const z = 0.111 * wave - 0.211 + cos(yaw) * reach - 2.172 * fall;
      wrist.position.set(x, y + 0.269, z);
      wrist.rotation.set(
        0.109 - 0.083 * wave - 0.067 * p - 0.242 * m.along + 0.571 * fall,
        yaw + m.twist * 0.276,
        0.105 * q + 0.063 * s - 0.464 * m.side - 0.981 * s * fall,
        "YXZ",
      );
      const base = y - (s < 0 ? 1.266 : 0.752);
      cuff.position.set(x, base, z);
      cuff.rotation.set(
        0.081 * q + 0.317 * m.along,
        0.356 * sin(yaw) + 0.283 * m.twist,
        0.187 * wave - 0.32 * m.side + s * 0.967 * fall,
      );
      const shock = FrostLimbs.sample(u);
      if (shock) {
        const weight = 1 - 0.83 * clamp(p + b);
        const a = shock.arms[s < 0 ? 0 : 1],
          other = shock.arms[s < 0 ? 1 : 0];
        cuff.rotation.z += (a.roll + other.roll) * weight * 0.84;
        cuff.rotation.x += (a.pitch + other.pitch) * weight * 0.63;
        wrist.rotation.z += (a.tilt + other.tilt) * weight * 0.76;
        wrist.rotation.x += (a.flex + other.flex) * weight * 0.57;
      }
      const contact = [];
      for (const [x, y, z] of [
        [s * 0.517, -0.943, -0.266],
        [s * 0.996, -0.536, -0.233],
        [s * 0.986, 0.171, -0.076],
        [s * 0.723, 0.54, 0.303],
        [s * 0.04, 0.532, 0.644],
        [-s * 0.569, 0.194, 0.803],
        [-s * 0.596, -0.199, 0.852],
        [-s * 0.301, -0.229, 0.911],
        [-s * 0.236, 0.016, 0.928],
      ]) {
        vec.set(x, y, z).applyQuaternion(wrist.quaternion).add(wrist.position);
        contact.push([vec.x, vec.y, vec.z]);
      }
      // A detached display sample coils down into the stand. In the
      // arena the muscle continues rearward to the monster's mantle.
      const basePath = single
        ? [
            [-s * 0.71, -1.373, -1.201],
            [-s * 0.697, -0.619, -1.267],
            [-s * 0.367, 0.143, -1.811],
            [s * 0.452, 0.443, -2.232],
            [s * 1.558, 0.641 + 0.133 * q, -2.43],
          ]
        : [
            [-s * 3.937, 1.793, -4.962],
            [-s * 2.781, 1.069, -4.779],
            [-s * 1.421, 0.536, -4.341],
            [s * 0.236, 0.339, -3.961],
            [s * 1.649, 0.597 + 0.133 * q, -3.24],
          ];
      tentacle.link(
        [
          ...basePath,
          [s * (2.36 + 0.269 * wave), 1.083 + 0.61 * p - 0.651 * fall, -2.538],
          [s * (2.579 + 0.339 * wave), 1.036 + 0.679 * p - 0.616 * fall, -1.721],
          [s * (2.193 + 0.309 * q), 0.557 + 0.523 * p - 0.813 * fall, -0.971],
          [x + s * 1.406, 0.448 + 0.301 * p - fall, z * 0.437 - 0.413],
          [x + s * 0.373, 0.336 + 0.357 * p - fall, z - 0.133],
          [x, base - 0.539, z],
          [x, base + 0.018, z],
          ...contact,
        ],
        [0, 0.638, -1],
        -s * 1.018,
        actor.userData,
      );
      operate(t, u, m, p, b, yaw, action);
    };
  }
  function make(id, studio = false, port = 0, single = studio) {
    const actor = new T.Group();
    const fine = studio || Art.detail !== "fast";
    const move = id === 4 ? monarch(actor, port, fine) : weapon(actor, id, port, fine, single);
    const footprint = id === 4 ? Art.shadow(8.89, 5.61, 0.863) : Art.shadow(4.6, 3.978, 0.844);
    footprint.position.set(0, 0.032, -0.71);
    actor.add(footprint);
    actor.userData.champion = true;
    const bakePose = bake(actor, studio, id === 2 ? 19 : 13, 3.2);
    const windup = Art.brine.castMotion(id);
    actor.userData.pose = (u, t) => {
      const m = Art.motion.sample(actor, u, id === 4 ? 1.933 : 1.561, 0.042);
      const action = windup(u, t);
      const rise = u.rise ?? 1;
      actor.position.set(u.x || 0, -m.sink * 8.73 - (1 - rise) * (1 - rise) * 8.771, u.z || 0);
      move(u, t, m, action.load, action.strike, action);
      Art.plates.pose(actor, u);
      bakePose();
    };
    actor.userData.pose({ walk: 0 }, 0);
    return actor;
  }
  // The bestiary assembles all three limb rigs at their actual positions.
  Art.bellTrio = (id = 4, studio = true, port = 0) => {
    const o = new T.Group();
    const parts = [2, 3, 4].map((i) => make(i, studio, port, false));
    o.add(...parts);
    o.userData.pose = (u, t) =>
      parts.forEach((a, j) =>
        a.userData.pose(
          {
            ...u,
            x: j < 2 ? (j * 2 - 1) * 5.09 : 0,
            z: j < 2 ? 1.933 : -1.837,
            gaze: [0.554, -0.514, 0][j],
            angle: [0.522, -0.399, 0][j],
            cast: u.cast && u.cast.id === j + 2 ? u.cast : null,
            swing: u.fired?.id === j + 2 ? u.swing : 0,
          },
          t,
        ),
      );
    return o;
  };
  return make;
})();
