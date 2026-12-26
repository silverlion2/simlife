"use strict";
// The model on the knight, the expedition engraving and the inspection
// model all share these castings. Local +Z is the decorated front face.
Art.trinket = (() => {
  const { T, Form, tau, pi, lit, alloy, chased, lacquer } = Art;
  const { leaf } = Art.craft;
  const sides = [-1, 1];
  const { sin, cos } = Math;
  const tint = [0x44ff9c, 0xff8123, 0xab78ff, 0x47defd];
  const dark = [0x0f443c, 0x672c1c, 0x31234b, 0x124465];
  function palette(id, tier, form) {
    const a = [0xdd8b49, 0xc4d3df, 0xf4b953][tier - 1];
    return {
      tier,
      form,
      metal: chased(a),
      rim: alloy([0xffce84, 0xecfffa, 0xffe49b][tier - 1]),
      dark: alloy([0x533225, 0x3d4b62, 0x724324][tier - 1]),
      shade: lacquer(dark[id]),
      shadow: alloy(0x20192a),
      light: lit(tint[id]),
      core: lit([0xd6ff8f, 0xffe76a, 0xffcafa, 0xdbffff][id]),
      accent: form ? lit([0xffc350, 0xff3a1c, 0x66ffff, 0xfa9aff][id]) : alloy(tint[id]),
    };
  }
  function drop(f, p, x, y, z, k = 1) {
    f.hoop(p.rim, x, y, z, 0.007 * k, 0.0021 * k, 0, 0, 0, 9);
    f.rock(p.metal, x, y - 0.017 * k, z, 0.014 * k, 0.027 * k, 0.015 * k);
    f.rock(p.accent, x, y - 0.016 * k, z + 0.004 * k, 0.008 * k, 0.019 * k, 0.01 * k);
  }
  function thread(f, p, x, y, z, r, w = 0.0021) {
    f.hoop(p.rim, x, y, z, r, w, pi / 2, 0, 0, 16);
  }
  function core(f, p, x, y, z, r) {
    f.rock(p.dark, x, y, z, r * 2.25, r * 2.61, r);
    f.rock(p.rim, x, y, z + 0.24 * r, r * 2.16, r * 2.35, r);
    leaf(f, p.light, p.accent, [x, y - r, z + 0.6 * r], [x, y + r, z + 0.6 * r], r * 0.74);
    f.rock(p.core, x - r * 0.1, y + r * 0.17, z + 1.03 * r, r * 0.38, r * 0.69, r * 0.27);
  }
  // Branches grow through the copper ribs, curving back around a
  // six-sided lamp with a separate, breathing flame.
  function lantern(f, heart, p) {
    const { tier, form, metal, rim, dark, shade, light, core: fire, accent } = p;
    for (const d of sides) {
      f.turn(
        shade,
        0,
        0,
        0,
        [
          [-0.106, 0.014],
          [-0.095, 0.028],
          [-0.079, 0.032],
          [-0.063, 0.063],
          [-0.057, 0.063],
          [-0.055, 0.021],
        ],
        1,
        8,
        d > 0 ? pi : 0,
      );
      thread(f, p, 0, d * 0.059, 0, 0.061, 0.004);
      thread(f, p, 0, d * 0.087, 0, 0.032, 0.0034);
      f.rod(metal, 0, d * 0.099, 0, 0.041, 0.013, 0.041);
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) * tau) / 8;
        f.beam(
          metal,
          [0.026 * sin(a), d * 0.092, 0.026 * cos(a)],
          [0.063 * sin(a), d * 0.058, 0.063 * cos(a)],
          0.0053,
          0.007,
        );
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (tau * (i + 0.5)) / 6;
      f.sweep(
        i % 3 ? metal : rim,
        [
          [-0.067, 0.047],
          [-0.033, 0.061],
          [0.035, 0.061],
          [0.063, 0.05],
        ].map(([y, r]) => [sin(a) * r, y, cos(a) * r, 0.0047]),
        5,
      );
    }
    for (const d of sides) {
      f.sweep(
        metal,
        [
          [d * 0.022, -0.082, 0.032, 0.011],
          [d * 0.066, -0.052, 0.012, 0.009],
          [d * 0.081, -0.013, 0, 0.006],
          [d * 0.081, 0.037, 0, 0.005],
          [d * 0.102, 0.072, 0, 0.001],
        ],
        6,
      );
      if (tier >= 2) {
        for (let k = 0; k < 3; k++) {
          const y = k * 0.03 - 0.047;
          leaf(
            f,
            shade,
            accent,
            [d * (0.066 + k * 0.006), y, 0.01],
            [d * (0.114 - k * 0.006), y + 0.056, 0.007],
            0.012,
            rim,
          );
        }
        f.sweep(
          rim,
          [
            [d * 0.033, 0.068, 0.006, 0.007],
            [d * 0.069, 0.077, 0, 0.006],
            [d * 0.085, 0.097, 0, 0.004],
            [d * 0.083, 0.123, 0, 0.0005],
          ],
          5,
        );
        f.sweep(
          metal,
          [
            [d * 0.073, 0.081, 0, 0.004],
            [d * 0.057, 0.105, 0.006, 0.0008],
          ],
          5,
        );
      }
      if (tier >= 3) {
        drop(f, p, d * 0.067, -0.057, 0.01, 0.91);
        leaf(f, rim, metal, [0, -0.091, 0.036], [d * 0.042, -0.026, 0.061], 0.011);
        leaf(f, metal, shade, [d * 0.012, 0.089, 0.033], [d * 0.06, 0.119, 0.002], 0.011, rim);
      }
    }
    core(f, p, 0, 0.063, 0.058, 0.014);
    if (form) {
      f.hoop(metal, 0, 0.016, -0.01, 0.093, 0.003, 0, 0.1, 0, 32);
      for (const d of sides)
        leaf(f, rim, accent, [d * 0.005, -0.024, 0.058], [d * 0.065, 0.026, 0.046], 0.008);
      leaf(f, rim, accent, [0, -0.108, 0.004], [0, -0.034, 0.07], 0.009);
    }
    heart.turn(
      light,
      0,
      0,
      0,
      [
        [-0.05, 0.011],
        [-0.033, 0.034],
        [0.002, 0.028],
        [0.025, 0.018],
        [0.05, 0.002],
      ],
      1,
      6,
    );
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3;
      heart.sweep(
        fire,
        [
          [0, -0.049, 0, 0.017],
          [sin(a) * 0.026, -0.025, cos(a) * 0.026, 0.015],
          [sin(a) * 0.031, 0.006, cos(a) * 0.031, 0.008],
          [sin(a) * 0.023, 0.032, cos(a) * 0.023, 0.0001],
        ],
        5,
      );
    }
  }
  // The flared mouth is modelled inside and out so the clapper is visible
  // from below. The cheeks, brows and tusks form a ram's mask on the bell.
  function bell(f, heart, p) {
    const { tier, form, metal, rim, shade, dark, shadow, light, core: fire, accent } = p;
    f.turn(
      shade,
      0,
      0,
      0,
      [
        [-0.068, 0.027],
        [-0.059, 0.069],
        [-0.077, 0.087],
        [-0.073, 0.093],
        [-0.048, 0.073],
        [-0.016, 0.062],
        [0.037, 0.058],
        [0.071, 0.052],
        [0.094, 0.026],
        [0.104, 0.001],
      ],
      1,
      16,
    );
    f.turn(
      metal,
      0,
      0,
      0,
      [
        [-0.08, 0.078],
        [-0.077, 0.096],
        [-0.066, 0.096],
        [-0.061, 0.085],
        [-0.054, 0.08],
        [-0.059, 0.073],
      ],
      1,
      16,
    );
    f.rod(metal, 0, 0.086, 0, 0.073, 0.032, 0.073);
    for (const [y, r, h] of [
      [0.097, 0.037, 0.003],
      [0.067, 0.054, 0.005],
      [0.048, 0.059, 0.003],
      [-0.044, 0.073, 0.004],
      [-0.071, 0.094, 0.0029],
    ])
      thread(f, p, 0, y, 0, r, h);
    f.hoop(light, 0, -0.05, 0, 0.074, 0.002, pi / 2, 0, 0, 24);
    for (let j = 0; j < 14; j++) {
      const a = ((j + 0.5) * tau) / 14;
      f.rock(dark, 0.091 * sin(a), -0.066, 0.091 * cos(a), 0.017, 0.01, 0.008, 0, a);
      f.rock(rim, 0.093 * sin(a), -0.065, 0.093 * cos(a), 0.007, 0.007, 0.007);
      if (cos(a) < 0.59)
        f.sweep(
          metal,
          [
            [0.071 * sin(a), -0.046, 0.071 * cos(a), 0.006],
            [0.061 * sin(a), -0.015, 0.061 * cos(a), 0.004],
            [0.057 * sin(a), 0.051, 0.057 * cos(a), 0.005],
          ],
          4,
        );
    }
    f.rock(metal, 0, 0, 0.052, 0.096, 0.09, 0.054);
    f.rock(shadow, 0, 0.002, 0.069, 0.084, 0.045, 0.027);
    for (const d of sides) {
      f.rock(fire, d * 0.019, 0.007, 0.081, 0.026, 0.011, 0.009, 0, 0, d * 0.23);
      leaf(f, metal, rim, [0, 0.011, 0.086], [d * 0.059, 0.043, 0.043], 0.013);
      leaf(f, tier === 3 ? rim : metal, metal, [d * 0.051, 0.01, 0.043], [d * 0.013, -0.037, 0.079], 0.013);
      f.sweep(
        rim,
        [
          [d * 0.024, -0.009, 0.075, 0.006],
          [d * 0.02, -0.022, 0.081, 0.004],
          [d * 0.009, -0.028, 0.096, 0.0005],
        ],
        6,
      );
      if (tier >= 2) {
        f.sweep(
          metal,
          [
            [d * 0.034, 0.025, 0.05, 0.02],
            [d * 0.072, 0.044, 0.023, 0.016],
            [d * 0.089, 0.018, 0.007, 0.013],
            [d * 0.077, -0.009, 0.018, 0.01],
            [d * 0.06, 0.002, 0.028, 0.006],
            [d * 0.07, 0.011, 0.023, 0.001],
          ],
          7,
        );
        leaf(f, rim, shade, [d * 0.028, 0.041, 0.031], [d * 0.072, 0.088, 0.004], 0.013);
      }
      if (tier >= 3) {
        for (let i = 0; i < 3; i++) {
          const b = d * (0.1 + 0.003 * i);
          leaf(
            f,
            metal,
            rim,
            [d * 0.064, 0.037 - i * 0.014, -0.005],
            [b, 0.098 - i * 0.034, -0.03],
            0.011,
            shade,
          );
        }
        drop(f, p, d * 0.068, -0.072, 0.029, 0.99);
      }
      if (form)
        f.sweep(
          accent,
          [
            [d * 0.02, 0.028, 0.062, 0.007],
            [d * 0.046, 0.063, 0.047, 0.008],
            [d * 0.054, 0.096, 0.022, 0.001],
          ],
          5,
        );
    }
    leaf(f, dark, metal, [0, -0.026, 0.09], [0, 0.036, 0.077], 0.012, rim);
    f.rock(shadow, 0, -0.014, 0.088, 0.019, 0.016, 0.011);
    core(f, p, 0, 0.057, 0.06, 0.013);
    const chain = heart;
    chain.rod(dark, 0, -0.079, 0, 0.012, 0.067, 0.012);
    if (form) leaf(chain, metal, fire, [0, -0.139, 0], [0, -0.081, 0], 0.023);
    else chain.rock(metal, 0, -0.108, 0, 0.046, 0.041, 0.046);
    chain.rock(light, 0, -0.109, 0.014, 0.017, 0.02, 0.022);
  }
  function star(f, heart, p) {
    const { tier, form, metal, rim, shade, dark, shadow, light, core: fire, accent } = p;
    f.hoop(metal, 0, 0, 0, 0.104, 0.009, 0, 0, 0, 32);
    f.hoop(rim, 0, 0, 0.006, 0.11, 0.002, 0, 0, 0, 32);
    f.hoop(shade, 0, 0, 0.003, 0.097, 0.005, 0, 0, 0, 32);
    for (let j = 0; j < 32; j++) {
      const a = (j * tau) / 32;
      const r = j % 4 ? 0.089 : 0.083;
      f.beam(
        j % 4 ? rim : light,
        [sin(a) * 0.109, cos(a) * 0.109, 0.011],
        [sin(a) * r, cos(a) * r, 0.011],
        0.0036,
        0.004,
      );
      if (j % 8 === 4 && tier >= 2) {
        f.rock(metal, 0.104 * sin(a), 0.104 * cos(a), 0.01, 0.029, 0.047, 0.012, 0, 0, -a);
        f.rock(accent, 0.104 * sin(a), 0.104 * cos(a), 0.017, 0.014, 0.029, 0.009, 0, 0, -a);
      }
    }
    for (const d of sides) {
      f.rock(metal, 0, d * 0.104, 0, 0.041, 0.049, 0.031);
      core(f, p, d * 0.101, 0, 0.011, 0.012);
      if (tier === 3) {
        f.sweep(
          rim,
          [
            [d * 0.008, 0.106, 0, 0.006],
            [d * 0.047, 0.12, 0, 0.004],
            [d * 0.082, 0.099, 0.012, 0.001],
          ],
          5,
        );
        f.sweep(
          metal,
          [
            [d * 0.083, -0.058, -0.011, 0.006],
            [d * 0.073, -0.099, -0.004, 0.004],
            [d * 0.042, -0.116, 0, 0.0006],
          ],
          5,
        );
        drop(f, p, d * 0.042, -0.113, 0, 0.63);
      }
    }
    f.hoop(rim, 0, 0, 0, 0.078, 0.003, 0.51, 0.81, 0, 24);
    f.hoop(shadow, 0, 0, 0, 0.069, 0.005, -0.88, 0.3, 0.51, 24);
    heart.hoop(metal, 0, 0, 0, 0.084, 0.0035, 0.85, -0.54, 0, 24);
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8;
      const r = j % 2 ? 0.053 : form ? 0.087 : 0.076;
      leaf(
        heart,
        j % 2 ? shade : rim,
        j % 2 ? dark : metal,
        [0, 0, 0.01],
        [sin(a) * r, cos(a) * r, 0.012],
        j % 2 ? 0.012 : 0.015,
      );
      if (form && j % 2 === 0)
        leaf(
          heart,
          fire,
          accent,
          [sin(a) * 0.017, cos(a) * 0.017, 0.023],
          [sin(a) * 0.068, cos(a) * 0.068, 0.018],
          0.004,
        );
    }
    heart.hoop(light, 0, 0, 0.026, 0.029, 0.003);
    core(heart, p, 0, 0, 0.022, 0.021);
    heart.rock(accent, -0.053, 0.042, 0.041, 0.015, 0.015, 0.015);
  }
  // Split sand chambers with an open waist, a turning cradle and two
  // suspended grains. Spiral seahorses support the pivot on both sides.
  function tide(f, heart, p) {
    const { tier, form, metal, rim, shade, dark, light, core: fire, accent } = p;
    f.hoop(metal, 0, 0, -0.016, 0.099, 0.006);
    for (const d of sides) {
      f.beam(metal, [-0.017, d * 0.092, 0], [0.017, d * 0.092, 0], 0.026, 0.04, true);
      f.sweep(
        metal,
        [
          [d * 0.027, -0.093, 0, 0.009],
          [d * 0.061, -0.073, 0, 0.007],
          [d * 0.083, -0.036, 0, 0.006],
          [d * 0.077, 0.012, 0, 0.007],
          [d * 0.09, 0.061, 0, 0.007],
          [d * 0.07, 0.086, 0, 0.003],
          [d * 0.058, 0.08, 0, 0.001],
        ],
        6,
      );
      core(f, p, d * 0.081, 0, 0.01, 0.014);
      if (tier >= 2) {
        for (let j = 0; j < 3; j++) {
          const y = 0.027 - j * 0.023;
          leaf(
            f,
            metal,
            j === 1 ? accent : shade,
            [d * 0.08, y - 0.027, 0],
            [d * (0.123 - j * 0.004), y + 0.037, -0.012],
            0.011,
            rim,
          );
        }
        f.sweep(
          rim,
          [
            [d * 0.013, 0.09, 0, 0.006],
            [d * 0.03, 0.116, -0.002, 0.003],
            [d * 0.059, 0.121, 0, 0.0008],
          ],
          5,
        );
      }
      if (tier === 3) {
        f.hoop(rim, d * 0.074, -0.068, 0, 0.016, 0.003);
        drop(f, p, d * 0.074, -0.085, 0, 0.87);
        f.sweep(
          accent,
          [
            [d * 0.052, -0.083, 0, 0.003],
            [d * 0.029, -0.099, 0, 0.003],
            [d * 0.028, -0.121, 0, 0.0008],
          ],
          5,
        );
      }
      heart.turn(
        metal,
        0,
        0,
        0,
        [
          [-0.089, 0.015],
          [-0.079, 0.042],
          [-0.072, 0.059],
          [-0.064, 0.059],
          [-0.062, 0.047],
        ],
        1,
        12,
        d > 0 ? pi : 0,
      );
      thread(heart, p, 0, d * 0.068, 0, 0.058);
      heart.turn(
        shade,
        0,
        0,
        -0.003,
        [
          [-0.064, 0.045],
          [-0.046, 0.045],
          [-0.033, 0.036],
          [-0.012, 0.01],
          [-0.003, 0.006],
        ],
        0.78,
        8,
        d > 0 ? pi : 0,
      );
      heart.turn(
        form ? accent : light,
        0,
        0,
        0.009,
        [
          [-0.059, 0.041],
          [-0.045, 0.041],
          [-0.034, 0.033],
          [-0.014, 0.008],
          [-0.01, 0.004],
        ],
        0.79,
        8,
        d > 0 ? pi : 0,
      );
      for (let j = 0; j < 3; j++)
        heart.rock(
          fire,
          d * (0.008 + j * 0.007),
          d * (0.032 + j * 0.007),
          0.037 - 0.0015 * j,
          0.004,
          0.005,
          0.004,
        );
      heart.rod(metal, d * 0.054, 0, 0, 0.007, 0.131, 0.007);
      heart.rod(rim, d * 0.054, 0, 0, 0.014, 0.027, 0.014);
      if (form) leaf(heart, metal, accent, [-0.027, d * 0.073, 0.055], [0.027, d * 0.073, 0.055], 0.009);
    }
    heart.rod(fire, 0, 0, 0.01, 0.006, 0.036, 0.006);
    heart.rock(rim, 0, 0, -0.001, 0.023, 0.013, 0.023);
  }
  const builders = [lantern, bell, star, tide];
  function model({ id, tier = 1, form = 0 }, single = true) {
    const f = new Form(),
      heart = new Form(),
      p = palette(id, tier, form);
    const tip = id === 2 ? 0.12 : 0.105;
    f.hoop(p.rim, 0, tip + 0.011, 0, 0.016, 0.004, 0, 0, 0, 14);
    f.rock(p.metal, 0, tip, 0, 0.028, 0.023, 0.029);
    if (id !== 1) drop(f, p, 0, -tip + 0.001, 0, id === 2 ? 0.8 : 1);
    builders[id](f, heart, p);
    const body = f.bake(),
      move = heart.bake();
    body.add(move);
    const update = single ? Art.articulate(body, true) : null;
    const motion = [
      (t, k) => {
        move.rotation.y = t * 1.44;
        move.scale.setScalar(0.94 + 0.06 * sin(t * 3.4) + k * 0.13);
      },
      (t, k, x) => {
        move.rotation.z = 0.128 * sin(t * 2.09) - x * 0.89 + k * sin(t * 24) * 0.36;
      },
      (t, k) => {
        move.rotation.z = t * (form ? -0.37 : 0.235) + k * 0.443;
        move.rotation.y = 0.186 * sin(t * 1.372);
      },
      (t, k) => {
        move.rotation.z =
          0.083 * sin(t * 1.08) +
          pi * Math.min(1, Math.max(0, (t % 7.6) - 6.6) ** 2 * (3 - 2 * Math.max(0, (t % 7.6) - 6.6))) +
          k * 0.112;
      },
    ][id];
    body.userData.pose = (_u, t, k = 0, x = 0) => {
      motion(t, k, x);
      update?.();
    };
    body.userData.tip = tip;
    body.userData.pose(null, 0);
    return body;
  }
  function bind(upper, look, studio, belt = 0) {
    if (!look) return null;
    const jewel = model(look, false),
      p = palette(look.id, look.tier, look.form);
    const hook = new Form(),
      links = new Form();
    // Fit the bracket over the buckle. The double flask belt needs a
    // deeper offset, otherwise a glass bottle would intersect the chain.
    const height = 1.06,
      depth = belt === 1 ? 0.463 : belt === 2 ? 0.438 : 0.411;
    hook.rock(p.metal, 0.109, 1.11, 0.274, 0.052, 0.069, 0.063, 0, 0.24);
    hook.sweep(
      p.rim,
      [
        [0.109, 1.107, 0.262, 0.014],
        [0.124, 1.119, 0.33, 0.015],
        [0.123, 1.101, depth - 0.021, 0.011],
        [0.121, 1.084, depth, 0.008],
        [0.121, 1.071, depth, 0.007],
      ],
      6,
    );
    hook.hoop(p.dark, 0.121, 1.072, depth, 0.016, 0.005, 0, 0.186, 0, 12);
    for (let i = 0; i < 2; i++)
      links.hoop(i ? p.dark : p.rim, 0, -0.017 * i, 0, 0.013, 0.0038, 0, (i * pi) / 2, 0, 10);
    const base = hook.bake(),
      pivot = links.bake();
    const rise = Art.physique.body.belt - 1.11;
    // Match the leather girdle and the moving tasset pivots. Leave the
    // pendulum in chest coordinates so the spring still sees gravity.
    base.scale.set(.708,1,.751);
    base.position.y = rise;
    upper.add(base, pivot);
    pivot.position.set(.121*base.scale.x, height + rise, depth*base.scale.z);
    pivot.rotation.order = "YXZ";
    const scale = look.tier === 3 ? .797 : .752;
    jewel.scale.setScalar(scale);
    jewel.position.y = -0.032 - (jewel.userData.tip + 0.011) * scale;
    pivot.add(jewel);
    let roll = 0,
      rSpeed = 0,
      lean = 0.178,
      lSpeed = 0,
      last = 0,
      yaw = 0,
      flare = 0;
    // The collision envelope is a stack of elliptical sections measured
    // from the same centre and scale as the casting. Approximate the wide
    // mouth of the bell separately from its narrow clapper.
    const profile =
      look.id === 1
        ? [
            [0.061, 0.111, 0.061],
            [0.006, 0.094, 0.067],
            [-0.068, 0.097, 0.097],
            [-0.104, 0.041, 0.029],
          ]
        : [
            [0.082, 0.101, 0.044],
            [0.028, 0.125, 0.066],
            [-0.064, 0.117, 0.063],
            [-0.119, 0.077, 0.035],
          ];
    const normal = new T.Vector3(),
      delta = new T.Vector3();
    function clearance(flap, tilt, heading) {
      normal.set(0, 0.214, 1).applyQuaternion(flap.quaternion);
      const distance = delta.subVectors(pivot.position, flap.position).dot(normal);
      // Project the plane normal back into the YXZ hinge frame.
      const x = normal.x * cos(heading) - normal.z * sin(heading);
      const z = normal.x * sin(heading) + normal.z * cos(heading);
      const y = normal.y * cos(tilt) - z * sin(tilt);
      const nz = normal.y * sin(tilt) + z * cos(tilt);
      const nx = x * cos(roll) + y * sin(roll),
        ny = -x * sin(roll) + y * cos(roll);
      let minimum = distance;
      for (const [offset, wide, deep] of profile) {
        minimum = Math.min(
          minimum,
          distance + (jewel.position.y + offset * scale) * ny - Math.hypot(wide * nx, deep * nz) * scale,
        );
      }
      return minimum;
    }
    function separate(flap, heading) {
      if (clearance(flap, lean, heading) > 0.016) return;
      let lo = lean,
        hi = 1.825;
      for (let i = 0; i < 8; i++) {
        const tilt = (lo + hi) * 0.5;
        if (clearance(flap, tilt, heading) > 0.016) hi = tilt;
        else lo = tilt;
      }
      lean = hi;
      lSpeed = Math.max(0, lSpeed) * 0.34;
    }
    function animate(u, t, step = 0) {
      const dt = Math.max(0, t - last);
      const turn = upper.rotation.y + (u.angle || 0);
      const change = Math.atan2(sin(turn - yaw), cos(turn - yaw));
      if (!last || dt > 0.22 || t < last) {
        roll = rSpeed = lSpeed = 0;
        lean = 0.18;
        flare = 0;
      } else if (dt) {
        const stride = studio ? 0 : step;
        const torque = studio ? 0 : Math.max(-1.4, Math.min(1.4, change / dt)) * 0.17;
        const target = 0.029 * sin(2.47 * t) + 0.324 * stride + torque + upper.rotation.z * 0.583;
        const lift =
          0.184 + Math.max(0, upper.rotation.x) * 0.75 + (u.dash > 0 ? 0.31 : 0) + Math.abs(stride) * 0.123;
        // Damp in bounded time steps and project out of the tassets.
        const n = Math.ceil(dt * 120),
          h = dt / n;
        for (let j = 0; j < n; j++) {
          rSpeed += ((target - roll) * 99 - 9 * rSpeed) * h;
          lSpeed += ((lift - lean) * 112 - 10 * lSpeed) * h;
          const r = roll + rSpeed * h,
            s = lean + lSpeed * h;
          roll = Math.max(-0.56, Math.min(0.63, r));
          lean = Math.max(0.094, Math.min(1.825, s));
          if (roll !== r) rSpeed *= -0.29;
          if (lean !== s) lSpeed *= -0.28;
        }
        flare = Math.max(0, flare - dt * 2.16);
      }
      last = t;
      yaw = turn;
      // Each front plate is already posed from the corresponding knee.
      // The pendant must clear the moving one on the side it swings into.
      const plates = upper.userData.flaps;
      const heading = 0.122 + roll * 0.322;
      separate(plates[1], heading);
      if (roll < 0.086) separate(plates[0], heading);
      pivot.rotation.set(-lean, heading, roll);
      jewel.userData.pose(u, t, flare, roll);
    }
    function pulse() {
      flare = 1;
      rSpeed += roll > 0 ? -2.34 : 2.34;
      lSpeed += 2.07;
    }
    return { animate, pulse, jewel, pivot };
  }
  return { model, bind, tint };
})();
