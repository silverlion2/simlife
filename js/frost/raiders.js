"use strict";
// Comb-finned deck hunters. The eel coils in the bind space of its tail,
// while the six shellfish legs and the crusher all move independently.
Art.reefHunter = (() => {
  const { T, Form, lit, alloy, tau, pi, random } = Art;
  const { sin, cos } = Math;
  const { skin, brass, lip, scale, clamp, sides, flex, loft, bake, attach } = Art.brine;
  const { mount, chain, leaf, crest } = Art.craft;
  const { pin, palette } = Art.plates;
  const colors = [0x8dffd6, 0xff9235, 0xffda74, 0x85e9ff];
  const black = 0x0b101c,
    shadow = skin(0x151b32),
    ivory = lip(0xf5e9bb),
    saffron = lip(0xeaaa6f),
    blood = lip(0xbf4448),
    gum = lip(0x752335);
  const patina = brass(0x498382),
    brassDark = brass(0x916041),
    brassLight = brass(0xe4a549);
  const steel = alloy(0x394b5f),
    silver = alloy(0xb0cad2),
    gleam = lit(0xfffbe7);
  const back = scale(0x1c3b65),
    flank = scale(0x408da5),
    gill = scale(0x518c94),
    fin = scale(0x237f80),
    belly = lip(0xafc7bf);
  const shell = scale(0xab3824),
    amber = scale(0xd1612a),
    hide = skin(0x882c24),
    deco = lip(0xffd689);
  function plume(f, s, grade, glow) {
    const n = grade ? 14 : 9;
    const stone = (t, k) => {
      const u = sin(pi * t);
      return [
        s * (0.283 + (t * 0.164 + 0.376 + 0.279 * u) * k),
        0.04 + (0.446 - 0.45 * t + 0.293 * u) * k,
        0.186 - 0.276 * t - k * (0.192 + 0.626 * t + 0.328 * u),
      ];
    };
    for (let j = 0; j < n; j++) {
      const a = j / n,
        b = (j + 1) / n;
      const m = (k) => stone(k, k === 1 ? 1.04 : 0.882 - 0.064 * (j % 2));
      f.face(j % 2 ? flank : fin, [stone(a, 0), stone(b, 0), m(b), m(a)]);
      f.sweep(
        j % 3 === 0 ? ivory : back,
        [
          [...stone(a, 0), 0.033],
          [...stone(a, 0.478), 0.017],
          [...stone(a, 1.039), 0.003],
        ],
        5,
      );
      if (j % 2 === 0) f.rock(glow, ...stone(a, 0.917), 0.036, 0.035, 0.049);
    }
    return f;
  }
  function ribbon(o, fine, light) {
    const f = new Form(),
      span = 3.737;
    const dim = (u) => (1 - 0.208 * sin(pi * u * 2)) * (0.456 * Math.pow(1 - u, 0.876) + 0.017);
    function point(u, a) {
      const r = dim(u) * (1 + 0.06 * cos(a * 6) * sin(pi * u) + 0.038 * sin(51 * u));
      const b = sin(a);
      return [
        cos(a) * r * (1 - 0.31 * u),
        b * r * (1.068 + 0.084 * u),
        u * span,
        0.946 + 0.143 * b + 0.044 * sin(a * 5.6 - u),
      ];
    }
    loft(f, span, fine ? 42 : 22, fine ? 18 : 12, point, (u, a) =>
      sin(a) < -0.51 ? belly : sin(a) < 0.117 ? flank : sin(a) > 0.83 ? back : gill,
    );
    const n = fine ? 24 : 16;
    const edge = (u, k, side = 1) => {
      const h = side > 0 ? 0.478 : 0.218;
      const r = h * (0.521 + 0.873 * sin(u * pi * 2.583) ** 2) * (0.396 + 0.577 * Math.pow(1 - u, 0.471));
      return [0, side * (dim(u) * 0.91 + r * k), span * u + 0.226 * k];
    };
    for (const d of sides)
      for (let j = 0; j < n; j++) {
        const a = j / n,
          b = (j + 0.893) / n;
        const p = (k) => edge(a, k, d),
          q = (k) => edge(b, k, d);
        f.face(j % 2 ? flank : fin, [p(0), q(0), q(0.581), p(0.746)]);
        f.face(j % 2 ? back : gill, [p(0.746), q(0.581), q(0.728), p(0.938)]);
        f.sweep(
          d > 0 ? ivory : flank,
          [
            [...p(0.07), 0.026],
            [...p(0.74), 0.013],
            [...p(1.073), 0.002],
          ],
          5,
        );
        if (d > 0) f.rock(light, ...p(0.812), 0.042, 0.059, 0.068, -0.781);
      }
    const rng = random(619);
    for (const s of sides) {
      for (let j = 0; j < (fine ? 108 : 46); j++) {
        const u = 0.027 + rng() * 0.826,
          a = -0.471 + rng() * 1.667;
        const p = point(u, s > 0 ? a : pi - a),
          r = (rng() * 0.147 + 0.043) * dim(u);
        f.rock(
          j % 7 ? (j % 4 ? back : belly) : light,
          p[0],
          p[1],
          p[2],
          r,
          r * 0.873,
          r * 1.673,
          0.177,
          0,
          a,
        );
      }
      for (let j = 0; j < 10; j++) {
        const u = 0.056 + j * 0.081,
          r = dim(u);
        f.rock(light, r * s, 0.067, u * span, 0.088 * (1 - u), 0.094 * (1 - u), 0.144 * (1 - u));
        for (let k = 0; k < 2; k++)
          f.sweep(
            k ? belly : back,
            [
              [s * r * 0.767, r * 0.679, u * span, 0.018],
              [s * r * 0.969, r * 0.299, u * span + 0.117, 0.031],
              [s * r * 0.983, -r * 0.124, u * span + 0.03, 0.019],
            ].map(([x, y, z, w]) => [x, y, z + 0.03 * k, w * 0.766]),
            5,
          );
      }
    }
    return flex(o, f, span, fine ? 27 : 16);
  }
  function eye(f, s, gem, r, x, y, z) {
    f.orb(black, x, y, z, r * 2.51, r * 2.573, r * 2.169);
    f.orb(brassLight, x + s * r * 0.138, y, z + r * 0.354, r * 2.198, r * 2.174, r * 1.882);
    f.orb(lit(gem), x + s * r * 0.299, y, z + r * 0.586, r * 1.913, r * 1.877, r * 1.757);
    f.orb(
      black,
      x + s * r * 0.422,
      y,
      z + r * 1.374,
      r * 0.593,
      r * 1.617,
      r * 0.352,
      0,
      s * 0.266,
      s * 0.17,
    );
    f.rock(
      gleam,
      x + r * 0.412 * s - r * 0.254,
      y + r * 0.369,
      z + r * 1.575,
      r * 0.436,
      r * 0.419,
      r * 0.203,
    );
  }
  function jaws(parent, port, fine, light) {
    const top = new Form(),
      bottom = new Form(),
      wings = [];
    top.orb(back, 0, 0.024, 0.021, 0.99, 0.937, 1.064);
    top.orb(flank, 0, 0.017, 0.371, 0.916, 0.716, 1.219, -0.027);
    top.orb(gill, 0, 0.109, 0.723, 0.748, 0.386, 0.654);
    top.orb(shadow, 0, -0.086, 0.607, 0.859, 0.321, 0.891);
    top.orb(0x3c1c2e, 0, -0.168, 0.591, 0.814, 0.322, 0.871);
    top.orb(gum, 0, -0.161, 0.611, 0.788, 0.298, 0.879);
    top.rock(back, 0, 0.289, 0.713, 0.373, 0.334, 0.708, 0.147);
    bottom.orb(belly, 0, -0.206, 0.541, 0.74, 0.389, 1.108, -0.091);
    bottom.orb(gum, 0, -0.131, 0.575, 0.734, 0.23, 1.087, -0.076);
    bottom.orb(blood, 0, -0.081, 0.59, 0.556, 0.182, 0.984, -0.069);
    bottom.orb(lip(0xed6767), 0, -0.014, 0.429, 0.321, 0.111, 0.477, 0.443);
    bottom.sweep(
      belly,
      [
        [0, -0.221, 0.822, 0.179],
        [0, -0.123, 1.028, 0.127],
        [0, 0.038, 1.112, 0.039],
      ],
      8,
    );
    for (const s of sides) {
      eye(top, s, 0xff8c29, 0.115, s * 0.347, 0.169, 0.644);
      eye(top, s, colors[port], 0.047, s * 0.381, 0.229, 0.472);
      top.orb(black, s * 0.193, 0.216, 0.968, 0.094, 0.057, 0.073, 0.346);
      top.sweep(
        back,
        [
          [s * 0.184, 0.221, 0.929, 0.061],
          [s * 0.294, 0.287, 0.735, 0.093],
          [s * 0.402, 0.309, 0.574, 0.092],
          [s * 0.468, 0.343, 0.227, 0.068],
          [s * 0.563, 0.462, -0.091, 0.011],
        ],
        8,
      );
      top.sweep(
        belly,
        [
          [s * 0.247, 0.332, 0.741, 0.021],
          [s * 0.421, 0.388, 0.387, 0.027],
          [s * 0.536, 0.431, 0.015, 0.011],
        ],
        6,
      );
      for (let j = 0; j < 4; j++) {
        const z = 0.414 - j * 0.136;
        top.sweep(
          j % 2 ? gill : back,
          [
            [s * 0.325, 0.209, z, 0.042],
            [s * 0.477, 0.086, z - 0.146, 0.086],
            [s * 0.467, -0.113, z - 0.172, 0.081],
            [s * 0.422, -0.289, z - 0.266, 0.046],
            [s * 0.411, -0.261, z - 0.408, 0.009],
          ],
          8,
        );
        top.rock(light, s * 0.527, -0.019, z - 0.176, 0.041, 0.078, 0.044, -0.424);
      }
      top.sweep(
        gum,
        [
          [s * 0.293, -0.058, 0.28, 0.066],
          [s * 0.386, -0.091, 0.657, 0.056],
          [s * 0.241, -0.051, 0.948, 0.042],
          [0, -0.05, 1.03, 0.064],
        ],
        7,
      );
      bottom.sweep(
        blood,
        [
          [s * 0.28, -0.061, 0.142, 0.047],
          [s * 0.371, -0.121, 0.54, 0.059],
          [s * 0.272, -0.059, 0.903, 0.047],
          [0, -0.039, 1.051, 0.04],
        ],
        7,
      );
      for (let j = 0; j < (fine ? 15 : 10); j++) {
        const a = ((j + 0.481) / (fine ? 15 : 10)) * 1.952;
        const x = sin(a) * 0.361 * s,
          z = 0.569 + cos(a) * 0.453;
        const h = j === 3 ? 0.394 : j % 2 ? 0.179 : 0.246;
        top.sweep(
          ivory,
          [
            [x, -0.079, z, 0.043],
            [x * 1.023, -0.141, z - 0.021, 0.037],
            [x * 0.951, -0.109 - h * 0.74, z - 0.032, 0.021],
            [x * 0.799, -0.119 - h, z - 0.094, 0.003],
          ],
          6,
        );
        bottom.tip(
          j % 3 ? ivory : saffron,
          x * 0.866,
          0.002,
          z + 0.014,
          0.069,
          h * 0.953,
          0.079,
          0.163,
          0,
          -s * 0.277,
        );
        if (fine && j % 2) top.tip(saffron, x * 0.73, -0.207, z - 0.071, 0.046, 0.227, 0.041, pi - 0.132);
      }
      top.sweep(
        flank,
        [
          [s * 0.318, -0.021, 0.854, 0.04],
          [s * 0.496, 0.032, 0.927, 0.035],
          [s * 0.752, 0.112, 0.87, 0.028],
          [s * 0.939, 0.057, 0.588, 0.014],
          [s * 1.112, -0.137, 0.296, 0.004],
        ],
        6,
      );
      bottom.sweep(
        belly,
        [
          [s * 0.212, -0.196, 0.937, 0.048],
          [s * 0.396, -0.323, 1.184, 0.032],
          [s * 0.605, -0.445, 1.196, 0.018],
          [s * 0.806, -0.479, 1.09, 0.003],
        ],
        6,
      );
      const wing = mount(parent, plume(new Form(), s, fine, light), 0, -0.009, -0.045);
      wings.push(wing);
    }
    top.sweep(
      back,
      [
        [0, 0.036, 0.436, 0.127],
        [0, 0.398, 0.338, 0.117],
        [0, 0.677, 0.298, 0.076],
        [0, 0.776, 0.161, 0.032],
        [0, 0.859, -0.119, 0.004],
      ],
      9,
    );
    top.sweep(
      brassLight,
      [
        [0, 0.412, 0.458, 0.032],
        [0, 0.686, 0.347, 0.026],
        [0, 0.814, 0.155, 0.011],
      ],
      6,
    );
    mount(parent, top);
    const jaw = mount(parent, bottom, 0, -0.175, -0.099);
    return (t, m, p, b, shock) => {
      jaw.rotation.x =
        (0.198 + 0.099 * sin(t * 3.666) + 0.829 * p + 0.349 * m.k) * (1 - 0.99 * b) + 0.346 * m.fall;
      for (const [i, s] of sides.entries()) {
        wings[i].rotation.z = s * (0.09 * sin(t * 6.179 + s) + p * 0.398 - 0.667 * b - 0.326 * m.fall);
        wings[i].rotation.y = s * (0.231 + 0.097 * cos(t * 4.316 + s) - 0.367 * p + 0.423 * b);
        if (shock) {
          const a = shock.arms[s < 0 ? 0 : 1];
          wings[i].rotation.z += a.roll;
          wings[i].rotation.y += a.tilt;
          jaw.rotation.x += 0.39 * Math.abs(a.flex);
        }
      }
    };
  }
  function eel(actor, port, fine) {
    const gem = colors[port],
      light = lit(gem);
    const head = attach(actor);
    const tail = ribbon(actor, fine, light);
    const move = jaws(head, port, fine, light);
    const glyph = palette(2, gem, 1);
    pin(actor, head, glyph, 0, [0, 0.386, 0.325], [-0.91, 0, 0], 0.579);
    for (const s of sides)
      pin(actor, head, glyph, s, [0.451 * s, 0.056, 0.059], [-0.188, s * 1.234, -0.346 * s], 0.664);
    return (u, t, m, p, b, run, breakPose, bank, w) => {
      const q = sin(w + t * 2.841);
      const x = 0.113 * q + 0.321 * m.side;
      const y =
        (1.241 + 0.097 * sin(w * 0.46 + t * 2.63) + 0.394 * p - b * 0.496 - 0.261 * breakPose - 0.276 * m.k) *
        (1 - 0.777 * m.collapse);
      const z = 0.067 - 0.243 * p + 0.726 * b + 0.18 * m.along;
      head.position.set(x, y, z);
      head.rotation.set(
        0.117 + 0.099 * q - 0.279 * p - 0.203 * m.along + 0.169 * b + 0.332 * breakPose - 0.383 * m.collapse,
        -0.11 * q + 0.176 * sin(w) + 0.343 * m.twist + 0.294 * bank,
        0.071 * q - 0.213 * m.side + 1.764 * m.fall - 0.22 * bank,
      );
      const shock = FrostLimbs.sample(u);
      if (shock) {
        head.rotation.z += shock.bank;
        head.rotation.y += shock.yaw;
        head.rotation.x += shock.nod;
      }
      move(t, m, p, b, shock);
      const pts = [];
      for (let j = 0; j <= 12; j++) {
        const k = j / 12;
        const zed = z - k * (3.381 - 0.771 * p) + 0.21 * sin(w * 0.726 + 7 * k) * k;
        const wave = Math.sin(8.596 * k - 1.084 * t - w * 0.587);
        const wag = wave * (0.533 + 0.603 * run + 0.542 * p) * (k + 0.174);
        const yy =
          y * Math.pow(1 - k, 3.24) +
          0.452 * (1 - Math.pow(1 - k, 2)) -
          0.297 * k +
          0.098 * wave * k +
          0.289 * k * k * p;
        // Let the head lead a reversal and keep the long tail in the
        // previous current. Curve the spine without stretching it.
        const angle = 0.613 * bank * k * k;
        const dx = wag - 0.282 * k * m.side, dz = zed - z;
        pts.push([x + cos(angle) * dx - sin(angle) * dz, yy + 0.114 * k * (1 - k),
          z + sin(angle) * dx + cos(angle) * dz]);
      }
      tail.link(pts, [0, 1, 0.046], 0.438 * sin(t * 2.35) + m.fall * 1.65, actor.userData);
    };
  }
  function crusher(actor, o, s, port, fine) {
    const shoulder = attach(o, s * 0.531, 0.039, 0.363);
    const f = new Form();
    const thick = s === -1;
    f.sweep(
      hide,
      [
        [0, 0, 0, 0.173],
        [0.264 * s, -0.136, 0, 0.134],
        [s * 0.374, -0.079, 0.182, 0.101],
        [s * 0.403, -0.077, 0.463, 0.113],
      ],
      9,
    );
    f.rock(shell, 0.274 * s, -0.123, 0.063, 0.292, 0.339, 0.453, 0.722);
    f.rod(brassDark, s * 0.387, -0.086, 0.347, 0.327, 0.232, 0.342, pi / 2);
    f.hoop(brassLight, s * 0.387, -0.086, 0.411, 0.17, 0.027);
    mount(shoulder, f);
    const pincer = attach(shoulder, s * 0.393, -0.071, 0.417);
    pincer.scale.setScalar(thick ? 1.071 : 0.767);
    const c = new Form();
    c.orb(hide, 0, 0, 0.187, 0.567, 0.657, 0.694);
    c.orb(shell, s * 0.093, 0.066, 0.321, 0.645, 0.842, 0.812, -0.37);
    c.orb(amber, s * 0.117, 0.233, 0.359, 0.496, 0.584, 0.806, -0.083);
    c.sweep(
      shell,
      [
        [s * 0.087, 0.187, 0.477, 0.283],
        [s * 0.037, 0.306, 0.684, 0.187],
        [-s * 0.119, 0.307, 0.854, 0.138],
        [-s * 0.236, 0.283, 1.016, 0.092],
      ],
      12,
    );
    c.sweep(
      saffron,
      [
        [-s * 0.186, 0.294, 0.978, 0.109],
        [-s * 0.307, 0.233, 1.116, 0.068],
        [-s * 0.364, 0.076, 1.208, 0.008],
      ],
      8,
    );
    for (let j = 0; j < 5; j++) {
      c.tip(
        j % 2 ? hide : deco,
        s * (0.124 - 0.081 * j),
        0.119,
        0.529 + 0.132 * j,
        0.13,
        0.223,
        0.139,
        pi + 0.297,
        s * 0.207,
        0.153,
      );
      c.tip(
        j % 2 ? amber : deco,
        s * (0.24 - 0.061 * j),
        0.529,
        0.121 + 0.149 * j,
        0.176,
        0.327 - j * 0.026,
        0.142,
        0.46,
        0,
        -0.286 * s,
      );
    }

    const rng = random(thick ? 71 : 719);
    for (let i = 0; i < (fine ? 24 : 11); i++) {
      const a = rng() * tau,
        y = rng() * 0.54 - 0.197;
      c.rock(
        i % 2 ? saffron : amber,
        0.107 * s + cos(a) * 0.311,
        y,
        0.303 + sin(a) * 0.367,
        0.063,
        0.061,
        0.062,
      );
    }
    c.sweep(
      deco,
      [
        [s * 0.289, 0.203, 0.068, 0.014],
        [s * 0.377, 0.287, 0.21, 0.028],
        [s * 0.296, 0.37, 0.502, 0.018],
        [s * 0.021, 0.421, 0.777, 0.012],
      ],
      5,
    );
    mount(pincer, c);
    pin(
      actor,
      pincer,
      palette(1, colors[port], 1),
      s,
      [0.206 * s, 0.114, 0.674],
      [-0.329, s * 0.792, 0.205 * s],
      0.637,
    );
    const d = new Form();
    d.sweep(
      amber,
      [
        [0, 0, 0, 0.176],
        [s * 0.035, -0.103, 0.226, 0.167],
        [-s * 0.038, -0.143, 0.471, 0.124],
        [-s * 0.136, -0.122, 0.695, 0.086],
      ],
      11,
    );
    d.sweep(
      ivory,
      [
        [-s * 0.126, -0.133, 0.65, 0.099],
        [-s * 0.239, -0.079, 0.768, 0.058],
        [-s * 0.296, 0.071, 0.847, 0.011],
      ],
      8,
    );
    for (let j = 0; j < 5; j++) {
      d.tip(
        j % 2 ? hide : deco,
        s * (0.087 - 0.055 * j),
        0.012,
        0.217 + 0.113 * j,
        0.083,
        0.188,
        0.131,
        -0.27,
        0,
        s * 0.351,
      );
    }
    const lower = mount(pincer, d, -0.103 * s, -0.154, 0.32);
    return (t, p, b, m, shock) => {
      const breathe = sin(2.787 * t + s);
      shoulder.rotation.set(
        -0.066 + 0.116 * breathe - p * 0.821 + 0.452 * b + 0.274 * m.k,
        -s * 0.043 + 0.263 * p * s,
        s * (0.122 * breathe + 0.362 * m.k),
      );
      pincer.rotation.set(
        0.136 * sin(3.791 * t) - 0.079 - 0.579 * m.k + 0.493 * m.collapse,
        -0.052 * s + 0.129 * p * s,
        s * (0.346 + 0.19 * breathe) - m.twist * 0.557,
      );
      lower.rotation.x = 0.234 + 0.223 * sin(t * 4.69 + s * 0.919) + 0.317 * p + 0.184 * m.k - 0.37 * b;
      if (shock) {
        const a = shock.arms[s < 0 ? 0 : 1];
        shoulder.rotation.x += a.pitch;
        shoulder.rotation.z += a.roll;
        pincer.rotation.x += a.flex;
        pincer.rotation.y += a.forearm;
        lower.rotation.x += 0.711 * Math.abs(a.wrist);
      }
    };
  }
  const stance = 0.551;
  // Opposing tripods share one stride clock. Drive it from travel on
  // the deck, including a pivot in place. Complete the last step when
  // the caster stops so no toe hangs in mid-air through the windup.
  function scuttleClock() {
    let x = 0, z = 0, walk = 0, settling = 0;
    const feet = {
      phase: 0, turn: 0, dx: 0, dz: 0, dt: 0, reset: true,
      inverse: new T.Quaternion(), up: new T.Vector3(),
    };
    return (actor, body, u, direction) => {
      feet.inverse.copy(body.quaternion).invert();
      feet.up.set(0, 1, 0).applyQuaternion(feet.inverse);
      const pos = actor.position;
      const dx = pos.x - x, dz = pos.z - z;
      const travel = Math.hypot(dx, dz);
      const step = (u.walk || 0) - walk;
      const dt = direction.dt;
      feet.dt = dt;
      feet.reset = direction.reset || travel > 1.25;
      if (feet.reset) {
        feet.phase = feet.turn = feet.dx = feet.dz = settling = 0;
      } else if (dt > 0) {
        const advance = Math.max((travel + Math.abs(direction.pivot) * 0.85) / 0.82, step / tau);
        if (advance > dt * 0.83 && !u.fall) {
          const beat = Math.min(0.24, dt * 6.9, Math.max(dt * 1.2, advance));
          settling = -1;
          feet.phase = (feet.phase + beat) % 1;
          // A reversal can switch the sign of travel in a single
          // tick. Ease the landing prediction while the claw is up.
          const weight = 1 - Math.exp(-17 * dt);
          const turn = clamp(direction.pivot / beat, -1.06, 1.06);
          feet.turn += weight * (turn - feet.turn);
          feet.dx += weight * (dx / beat - feet.dx);
          feet.dz += weight * (dz / beat - feet.dz);
        } else {
          // Bring the trailing tripod back under the shell once as
          // the carrier slows. A cutback otherwise leaves the outside
          // leg tucked across the body through the next incoming blow.
          if (settling < 0) {
            const phase = feet.phase % 0.5;
            settling = phase < 0.24 ? 0.5 - phase : 1 - phase;
          }
          if (settling > 0) {
            const beat = Math.min(dt * 4.7, settling);
            feet.phase = (feet.phase + beat) % 1;
            settling -= beat;
          }
          const fade = Math.exp(-29 * dt);
          feet.turn *= fade;
          feet.dx *= fade;
          feet.dz *= fade;
        }
      }
      x = pos.x;
      z = pos.z;
      walk = u.walk || 0;
      return feet;
    };
  }
  function scuttle(o, s, i) {
    const x = s * (0.491 - 0.043 * i),
      z = 0.274 - 0.366 * i;
    const pivot = attach(o, x, -0.129, z);
    const f = new Form(),
      k = 0.487 + i * 0.047;
    f.sweep(
      hide,
      [
        [0, 0, 0, 0.135],
        [k * s * 0.52, -0.126, 0, 0.098],
        [k * s, 0.062, 0, 0.109],
      ],
      9,
    );
    f.sweep(
      shell,
      [
        [s * 0.04, 0, 0, 0.139],
        [k * s * 0.52, -0.134, 0, 0.098],
        [k * s, 0.083, 0, 0.112],
      ],
      8,
    );
    f.rock(amber, k * s, 0.111, 0, 0.264, 0.267, 0.234);
    f.tip(saffron, k * s, 0.283, 0, 0.134, 0.282, 0.139, 0, 0, -s * 0.241);
    mount(pivot, f);
    const h = new Form();
    h.sweep(
      amber,
      [
        [0, 0, 0, 0.133],
        [s * 0.132, -0.224, 0, 0.112],
        [s * 0.177, -0.398, 0, 0.081],
      ],
      10,
    );
    h.sweep(
      hide,
      [
        [s * 0.17, -0.368, 0, 0.103],
        [s * 0.155, -0.56, 0, 0.066],
        [s * 0.104, -0.674, 0, 0.056],
      ],
      7,
    );
    h.sweep(
      deco,
      [
        [s * 0.121, -0.599, 0, 0.069],
        [s * 0.101, -0.718, 0, 0.044],
        [-s * 0.014, -0.82, 0, 0.008],
      ],
      6,
    );
    for (let j = 0; j < 4; j++)
      h.tip(j % 2 ? hide : deco, s * 0.244, -0.117 - j * 0.073, 0, 0.077, 0.147, 0.076, 0, 0, -1.818 * s);
    const shin = mount(pivot, h, k * s, 0.072, 0);
    // Solve against the tip of the unscaled claw. Both links keep their
    // actual lengths, including the small offsets of the curved shell.
    const actor = o.parent, toe = new T.Vector3();
    const l1 = shin.position.length(), l2 = Math.hypot(0.014, 0.82);
    const thigh = Math.atan2(0.072, k), lower = Math.atan2(-0.82, -0.014);
    const outward = x + s * (i === 1 ? 0.658 : 0.571);
    const spread = z + (1 - i) * 0.313;
    const offset = (s > 0) === (i === 1) ? 0.5 : 0;
    let down = false, px = 0, pz = 0, localX = outward, localZ = spread;
    let lastX = 0, lastZ = 0, height = 0;
    return (feet, m) => {
      const tick = (feet.phase + offset) % 1;
      const swing = clamp((tick - stance) / (1 - stance));
      const air = sin(pi * swing) ** 2;
      const yaw = actor.rotation.y, root = actor.position;
      const sn = sin(yaw), cs = cos(yaw);
      // Aim for the middle of the next stance. Swing from the previous
      // world pin, settling the joint with zero speed at both ends.
      const ahead = stance * 0.5 - tick + (swing ? 1 : 0);
      const bearing = yaw + feet.turn * ahead;
      const wx = root.x + cos(bearing) * outward + sin(bearing) * spread + feet.dx * ahead;
      const wz = root.z + cos(bearing) * spread - sin(bearing) * outward + feet.dz * ahead;
      // A claw already skimming the boards commits to that spot.
      const landing = !down && !swing;
      if (!feet.reset && landing && height < 0.016) {
        px = lastX;
        pz = lastZ;
      } else if (feet.reset || landing) {
        px = wx;
        pz = wz;
      }
      const mix = swing * swing * (3 - 2 * swing);
      const dx = px + mix * (wx - px) - root.x;
      const dz = pz + mix * (wz - pz) - root.z;
      // The outside tripod sweeps a much longer arc in a U-turn.
      // Keep it within reach of its socket and let it scrub when the
      // deck passes faster than a raised claw can follow.
      const lx = dx * cs - dz * sn + air * s * 0.089;
      const lz = dx * sn + dz * cs;
      const reach = Math.hypot(lx - outward, lz - spread);
      const range = reach > 0.49 ? 0.49 / reach : 1;
      const mx = outward + (lx - outward) * range - localX;
      const mz = spread + (lz - spread) * range - localZ;
      const length = Math.hypot(mx, mz);
      const pace = feet.reset || length === 0 ? 1 : Math.min(1, feet.dt * 10 / length);
      localX += mx * pace;
      localZ += mz * pace;
      lastX = root.x + cs * localX + sn * localZ;
      lastZ = root.z + cs * localZ - sn * localX;
      if (landing) {
        px = lastX;
        pz = lastZ;
      }
      down = !swing;
      // A long stride can lag just short of the landing. Hold the toe
      // clear until the next stance or it visibly skates on touchdown.
      const gap = Math.hypot(lx - localX, lz - localZ);
      height = swing ? Math.max(0.194 * air, Math.min(gap * 0.56, 0.078)) : 0;
      toe.set(localX, 0.012 + height, localZ);
      toe.sub(o.position).applyQuaternion(feet.inverse).sub(pivot.position);
      // At a very tight turn keep each knee on its own side. A raised
      // body has less horizontal reach. Draw the claw in before it can
      // float above the planks or fully straighten a joint.
      const maxReach = l1 + l2 - 0.032;
      const along = Math.max(0.228, toe.x * s);
      const turn = Math.atan2(-s * toe.z, along);
      // In this leg's plane a level deck is a sloping line y = a*r + b.
      // Intersect it with the reach circle so even a rolled carapace
      // compresses the near knee without peeling up its opposite claw.
      const up = feet.up;
      const a = up.y > 0.4 ? s * (up.z * sin(turn) - up.x * cos(turn)) / up.y : 0;
      const b = up.y > 0.4 ? toe.y + (up.x * toe.x + up.z * toe.z) / up.y : toe.y;
      const q = 1 + a * a;
      const far = (Math.sqrt(Math.max(0, q * maxReach * maxReach - b * b)) - a * b) / q;
      const radial = Math.max(0.413, Math.min(Math.hypot(along, toe.z), far));
      const y = a * radial + b;
      const d = Math.hypot(radial, y);
      const knee = Math.acos(clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1));
      const hook = Math.acos(clamp((d * d + l2 * l2 - l1 * l1) / (2 * d * l2), -1, 1));
      const tilt = Math.atan2(y, radial);
      const fold = m.collapse;
      pivot.rotation.set(0, turn + (s * (i * 0.638 + 0.52) - turn) * fold,
        s * ((tilt + knee - thigh) * (1 - fold) + 0.065 * fold), "YXZ");
      shin.rotation.z = s * ((thigh - knee - hook - lower) * (1 - fold) + 1.791 * fold);
    };
  }
  function drum(o, port, fine) {
    const mountPoint = attach(o, 0, 0.089, -0.371);
    const cask = new Form(),
      rng = random(182);
    const hues = [0x70422a, 0x93412a, 0x844c34, 0x58372a, 0x80372b, 0x7b3826];
    const hoops = [
      [-0.45, 0.493],
      [-0.329, 0.534],
      [0.152, 0.671],
      [0.558, 0.716],
      [1.024, 0.676],
      [1.347, 0.607],
      [1.446, 0.547],
    ];
    const v = (a, j, r = 0) => {
      const [y, w] = hoops[j];
      return [sin(a) * (w + r), y, cos(a) * (w + r)];
    };
    // Individual staves follow the bulge of the keg, down to the shadow
    // gaps and the iron nails that hold each hoop in place.
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        b = a + tau / n;
      for (let j = 0; j < hoops.length - 1; j++) {
        const ink = hues[(i * 5 + 2) % 6];
        cask.face(ink, [v(a, j), v(b, j), v(b, j + 1), v(a, j + 1)]);
        cask.beam(0x2f2321, v(a, j), v(a, j + 1), 0.018);
        if (fine) {
          const p = a + 0.057 + rng() * 0.153;
          cask.beam(ink === hues[1] ? 0x633124 : 0x974a2f, v(p, j, 0.007), v(p + 0.017, j + 1, 0.011), 0.022);
        }
      }
      for (let j = 1; j <= 5; j++)
        cask.rock(j % 2 ? brassLight : brassDark, ...v(a + 0.088, j, 0.058), 0.066, 0.073, 0.074);
    }
    for (let j = 1; j <= 6; j++) {
      const [y, w] = hoops[j],
        r = w + 0.034;
      cask.rod(steel, 0, y, 0, 2 * r, 0.095, 2 * r, 0, 0, 0, 22);
      cask.hoop(brassLight, 0, y + 0.043, 0, r, 0.019, pi / 2);
      cask.hoop(brassDark, 0, y - 0.046, 0, r, 0.024, pi / 2);
    }
    // Metal vent and black powder cup. The fuse brightens as the prawn
    // braces, and the mortar jumps back on its trunnions.
    cask.turn(
      brassDark,
      0,
      0,
      0,
      [
        [1.444, 0.552],
        [1.512, 0.491],
        [1.581, 0.342],
        [1.673, 0.344],
        [1.749, 0.399],
        [1.795, 0.396],
        [1.801, 0.286],
      ],
      1,
      22,
    );
    cask.turn(
      black,
      0,
      0,
      0,
      [
        [1.801, 0.293],
        [1.532, 0.276],
        [1.474, 0.241],
        [1.469, 0.033],
      ],
      1,
      20,
    );
    cask.hoop(brassLight, 0, 1.767, 0, 0.399, 0.033, pi / 2);
    cask.hoop(brassLight, 0, 1.581, 0, 0.351, 0.041, pi / 2);
    cask.rod(lit(0xff661b), 0, 1.524, 0, 0.536, 0.014, 0.533);
    for (const d of sides) {
      cask.sweep(
        brassDark,
        [
          [0.327 * d, 1.493, -0.094, 0.052],
          [0.449 * d, 1.64, -0.323, 0.044],
          [0.592 * d, 1.759, -0.396, 0.039],
          [0.627 * d, 1.947, -0.379, 0.027],
        ],
        8,
      );
      cask.sweep(
        0xceb084,
        [
          [0.622 * d, 1.829, -0.369, 0.033],
          [0.688 * d, 1.966, -0.314, 0.029],
          [0.581 * d, 2.041, -0.256, 0.016],
        ],
        6,
      );
      cask.sweep(
        steel,
        [
          [0.237 * d, 0.126, 0.644, 0.036],
          [0.427 * d, 0.442, 0.593, 0.029],
          [0.669 * d, 0.72, 0.272, 0.033],
          [0.683 * d, 0.936, -0.08, 0.032],
        ],
        7,
      );
      chain(cask, brassLight, [d * 0.117, 1.373, 0.637], [d * 0.655, 0.583, 0.178], 0.306, 0.035, 11);
      const sideX = d * 0.713;
      cask.rod(steel, sideX, 0.619, 0, 0.792, 0.213, 0.799, 0, 0, pi / 2);
      cask.hoop(brassLight, d * 0.826, 0.619, 0, 0.347, 0.046, 0, pi / 2);
      cask.rock(brassDark, d * 0.858, 0.619, 0, 0.218, 0.563, 0.563);
      cask.rock(lit(colors[port]), d * 0.959, 0.619, 0, 0.099, 0.229, 0.229);
      for (let k = 0; k < 6; k++) {
        const a = (tau * k) / 6;
        cask.rock(brassLight, d * 0.854, 0.619 + sin(a) * 0.283, cos(a) * 0.283, 0.074, 0.079, 0.083);
      }
    }
    crest(cask, steel, brassLight, colors[port], 0, 1.113, 0.719, 0.303, 8);
    const barrel = mount(mountPoint, cask);
    const match = new Form();
    for (const s of sides) {
      match.rock(gleam, 0.589 * s, 2.047, -0.244, 0.097, 0.109, 0.092);
      match.glow(0.591 * s, 2.041, -0.251, 0xff8421, 0.841, 0.932);
    }
    const burn = mount(barrel, match);
    const flash = new Form();
    flash.rod(lit(0xffb52a), 0, 0, 0, 0.537, 0.025, 0.537);
    flash.glow(0, 0.2755, 0, 0xff8519, 2.21, 0.968);
    const fire = mount(barrel, flash, 0, 1.683, 0);
    return (t, m, p, b) => {
      mountPoint.rotation.set(
        -0.382 + 0.066 * sin(2.633 * t) + p * 0.982 - 0.186 * b + 0.233 * m.along,
        0.119 * sin(t * 1.821) + 0.143 * m.twist,
        0.046 * sin(t * 3.19) - 0.421 * m.side + 0.671 * m.fall,
      );
      barrel.position.y = -0.442 * b + 0.047 * p;
      fire.scale.setScalar(0.018 + Math.min(1, 0.17 + p * 0.823 + b * 0.714));
      burn.visible = p > 0.033;
    };
  }
  function prawn(actor, port, fine) {
    const body = attach(actor);
    const legs = [],
      claws = [],
      eyes = [];
    const f = new Form(),
      rng = random(593);
    f.orb(hide, 0, 0, 0, 1.336, 1.013, 1.609);
    f.orb(shell, 0, 0.09, 0.073, 1.569, 0.956, 1.438);
    f.orb(amber, 0, 0.168, 0.257, 1.419, 0.755, 1.37);
    f.orb(hide, 0, 0.007, 0.699, 0.989, 0.581, 0.642);
    f.orb(gum, 0, -0.124, 0.796, 0.566, 0.428, 0.513);
    f.rock(amber, 0, 0.27, 0.667, 0.474, 0.376, 0.707, 0.126);
    const powder = drum(body, port, fine), march = scuttleClock();
    for (const s of sides) {
      for (let i = 0; i < 3; i++) legs.push(scuttle(body, s, i));
      claws.push(crusher(actor, body, s, port, fine));
      for (let j = 0; j < 5; j++) {
        f.tip(
          j % 2 ? deco : amber,
          s * 0.717,
          0.286,
          0.447 - 0.177 * j,
          0.169,
          0.406,
          0.197,
          0.134,
          0,
          -s * (0.479 + 0.14 * j),
        );
        const dz = 0.961 - 0.032 * j;
        f.sweep(
          j % 2 ? ivory : saffron,
          [
            [s * 0.233, -0.047 * j, dz, 0.036],
            [s * 0.141, -0.087 - 0.037 * j, dz + 0.084, 0.031],
            [s * 0.041, -0.055 - j * 0.053, dz + 0.124, 0.007],
          ],
          5,
        );
      }
      const stalk = new Form();
      stalk.sweep(
        amber,
        [
          [0, 0, 0, 0.097],
          [s * 0.156, 0.286, 0.071, 0.071],
          [s * 0.211, 0.483, 0.073, 0.09],
        ],
        8,
      );
      stalk.rock(deco, s * 0.191, 0.448, 0.079, 0.24, 0.21, 0.237);
      eye(stalk, s, 0xffbf42, 0.144, s * 0.219, 0.552, 0.105);
      stalk.sweep(
        shell,
        [
          [s * 0.087, 0.613, 0.162, 0.043],
          [s * 0.23, 0.716, 0.117, 0.093],
          [s * 0.39, 0.702, 0.012, 0.038],
          [s * 0.453, 0.779, -0.087, 0.007],
        ],
        6,
      );
      eyes.push(mount(body, stalk, 0.124 * s, 0.186, 0.669));
      f.sweep(
        amber,
        [
          [s * 0.173, 0.216, 0.791, 0.037],
          [s * 0.237, 0.484, 0.996, 0.029],
          [s * 0.526, 0.806, 1.091, 0.016],
          [s * 0.921, 0.973, 1.088, 0.011],
          [s * 1.387, 0.978, 1.092, 0.004],
        ],
        7,
      );
      f.rock(lit(colors[port]), s * 1.386, 0.978, 1.092, 0.057, 0.058, 0.061);
      for (let j = 0; j < (fine ? 24 : 13); j++) {
        const a = rng() * 1.904;
        f.rock(
          j % 2 ? deco : shell,
          s * sin(a) * 0.629,
          0.238 + rng() * 0.158,
          0.289 + cos(a) * 0.614,
          0.071,
          0.058,
          0.068,
        );
      }
    }
    pin(actor, body, palette(1, colors[port], 1), 0, [0, 0.231, 1.019], [-0.289, 0, 0], 0.666);
    mount(body, f);
    return (u, t, m, p, b, run, breakPose, bank, w, direction) => {
      const bob = sin(t * 4.117) * 0.029 + 0.052 * run * Math.abs(sin(w));
      body.position.set(
        0.094 * run * cos(w * 0.73) + 0.239 * m.side,
        0.768 + bob - 0.104 * p + 0.221 * b - 0.149 * m.k - 0.137 * breakPose + 0.42 * m.collapse,
        -0.343 * b + 0.074 * m.along,
      );
      body.rotation.set(
        -0.039 + 0.037 * sin(t * 3.311) + 0.113 * p - 0.119 * b - 0.142 * m.along - 0.746 * m.fall,
        0.201 * m.twist,
        0.041 * run * sin(w) + 0.288 * m.side + 1.812 * m.fall - 0.04 * bank,
      );
      for (const [i, s] of sides.entries())
        eyes[i].rotation.z =
          s * (0.069 * sin(3.197 * t + s) + 0.364 * p - 0.462 * m.collapse) - 0.462 * m.side;
      const feet = march(actor, body, u, direction);
      for (const move of legs) move(feet, m);
      const shock = FrostLimbs.sample(u);
      for (const move of claws) move(t, p, b, m, shock);
      powder(t, m, p, b);
    };
  }
  function creature(id, studio = false, port = 0) {
    const actor = new T.Group(),
      fine = studio || Art.detail !== "fast";
    const rig = (id === 0 ? eel : prawn)(actor, port, fine);
    const shadow = Art.shadow(id ? 2.513 : 1.733, id ? 2.041 : 3.991, 0.834);
    shadow.position.set(0, 0.032, id ? -0.023 : -0.579);
    actor.add(shadow);
    actor.userData.champion = false;
    const bakePose = bake(actor, studio, id ? 2.919 : 4.927);
    const windup = Art.brine.castMotion(id);
    const steer = Art.animalMotion.steer(id ? 5.5 : 10.6);
    const turn = { p: 0, v: 0 };
    let stride = 0,
      speed = 0,
      crossing = null;
    actor.userData.pose = (u, t) => {
      let m = Art.motion.sample(actor, u, id ? 1.134 : 0.916, 0.037);
      const action = windup(u, t);
      // The eel crosses its telegraph in one simulation tick. Keep
      // the remaining crossing through contact. A remnant loses both
      // its swing and walk clocks on the first frame of a fall.
      let left = 0, load = action.load, strike = action.strike, step = u.walk || 0;
      const dead = u.fall > 0 || u.hp <= 0;
      if (action.reset) crossing = null;
      if (!id && !dead && (u.cast || (u.stroke && u.swing > 0.379))) {
        left = u.cast ? 0 : clamp(1 - (0.473 - u.swing) / 0.094);
        crossing = { cast: u.cast, stroke: u.stroke, t, left, load, strike, step, m };
      } else if (
        dead && crossing && !u.cast && u.stroke &&
        (crossing.cast ? u.fired === crossing.cast : u.stroke === crossing.stroke)
      ) {
        // Reflected damage may kill on the release tick before the
        // first swing draw. Only the matching fired cast can start it.
        if (crossing.cast) {
          crossing.cast = null;
          crossing.stroke = u.stroke;
          crossing.t = t;
          crossing.left = 1;
        }
        const age = t - crossing.t;
        left = Math.max(0, crossing.left - age / 0.094);
        const release = clamp(1 - age / 0.132);
        const weight = release * release * (3 - 2 * release);
        load = crossing.load * weight;
        strike = crossing.strike * weight;
        step = crossing.step;
        // Transfer the head and tail to the fall impulse during the
        // same take-up interval used for a living target.
        if (age < 0.037) {
          const blend = age / 0.037;
          m = { ...m };
          for (const key of ["along", "side", "twist", "k"])
            m[key] = crossing.m[key] + (m[key] - crossing.m[key]) * blend;
        }
      } else crossing = null;
      const target = left > 0 ? u.stroke.angle : u.angle || 0;
      const lock = studio || left > 0 ? 1 : u.cast ? action.aim : 0;
      const direction = steer(target, t, lock, action.reset);
      if (direction.reset) speed = turn.p = turn.v = 0;
      else if (direction.dt > 0) {
        const running = stride !== step && !(u.stun > 0) && !dead;
        speed += (Number(running) - speed) * (1 - Math.exp(-19 * Math.min(direction.dt, 0.113)));
        Art.animalMotion.spring(turn, Math.tanh(direction.spin * 0.103), direction.dt, id ? 13.7 : 19.2);
      }
      stride = step;
      const bank = turn.p * (1 - lock) * (1 - m.fall);
      actor.rotation.y = direction.angle;
      actor.position.set(u.x || 0, -m.sink * 2.51, u.z || 0);
      if (left > 0) {
        // The cutting wake is instantaneous. Follow that same segment
        // with the eel as the jaws close, using the actual (possibly
        // wall-clipped) endpoint. The simulation already owns the hit.
        const lag = left * left * (2 - left);
        actor.position.x += (u.stroke.x - u.x) * lag;
        actor.position.z += (u.stroke.z - u.z) * lag;
      }
      rig(u, t, m, load, strike, speed, Art.motion.stagger(u), bank, step, direction);
      Art.plates.pose(actor, u);
      bakePose();
    };
    actor.userData.pose({ walk: 0 }, 0);
    return actor;
  }
  return creature;
})();
