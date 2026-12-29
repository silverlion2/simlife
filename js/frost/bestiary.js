"use strict";
// Three armor traditions share joints but no interchangeable silhouettes.
// The trail wardens carry their stolen navigational instruments.
Art.bestiary = (() => {
  const { Form, alloy, lit, pi, tau } = Art;
  const { mount, leaf, brooch, chain, crest } = Art.craft;
  const both = [-1, 1];
  const soot = 0x151520,
    iron = alloy(0x2a2a31),
    gold = alloy(0xdba655);
  function grove(p, head, torso, arms, legs, loops) {
    const { boss, edge, gem, mage, vault } = p;
    const bark = alloy(0x64422c),
      bone = alloy(vault ? 0xc9aa79 : 0xc9c395);
    const bronze = alloy(0x89622d),
      petals = [0x225441, 0x457649, 0x708941, 0x98ab52];
    const mask = new Form(),
      coat = new Form();
    // The pale owl mask on the chanter has a long hooked bill. The shield
    // guard has a longer muzzle and two independently forked antlers.
    const z = mage ? 0.309 : 0.28;
    Art.panoply.visor(mask, head, p, z, -0.023, 0.078, loops);
    for (const d of both) {
      leaf(mask, bone, bronze, [0, 0.027, z + 0.012], [d * 0.211, 0.198, z - 0.152], 0.052, bark, 0.52);
      leaf(mask, bone, bark, [d * 0.138, 0.076, z - 0.076], [d * 0.114, -0.232, z - 0.012], 0.052, edge);
      mask.sweep(
        bone,
        [
          [0, 0.012, z + 0.019, 0.023],
          [d * 0.077, 0.054, z + 0.047, 0.029],
          [d * 0.153, 0.054, z - 0.012, 0.021],
          [d * 0.183, -0.059, z - 0.076, 0.011],
        ],
        6,
      );
      if (mage) {
        for (let k = 0; k < 4; k++) {
          const x = 0.236 + 0.039 * k;
          leaf(
            mask,
            petals[k],
            bark,
            [d * 0.146, 0.026, 0.031],
            [d * x, 0.419 - k * 0.084, -0.249 - k * 0.056],
            0.057,
            bone,
          );
          leaf(
            mask,
            bone,
            bark,
            [d * 0.144, -0.032, 0.24],
            [d * (0.227 - 0.029 * k), -0.199 - 0.021 * k, 0.158 + 0.042 * k],
            0.028,
          );
        }
      } else {
        // Branch joints end in small buds rather than uniform spikes.
        mask.sweep(
          bark,
          [
            [d * 0.133, 0.005, 0.046, 0.074],
            [d * 0.262, 0.158, -0.036, 0.061],
            [d * 0.343, 0.257, -0.14, 0.044],
            [d * (boss ? 0.62 : 0.406), 0.416, -0.18, 0.022],
            [d * (boss ? 0.73 : 0.39), 0.588, -0.213, 0.002],
          ],
          7,
        );
        mask.sweep(
          bone,
          [
            [d * 0.302, 0.207, -0.092, 0.04],
            [d * 0.429, 0.287, -0.04, 0.028],
            [d * 0.522, 0.382, 0.09, 0.003],
          ],
          6,
        );
        mask.sweep(
          bone,
          [
            [d * 0.327, 0.231, -0.11, 0.031],
            [d * 0.284, 0.424, 0.033, 0.015],
            [d * 0.304, 0.482, 0.115, 0.002],
          ],
          5,
        );
        mask.sweep(
          edge,
          [
            [d * 0.208, 0.09, 0.002, 0.069],
            [d * 0.245, 0.132, -0.021, 0.067],
          ],
          7,
        );
        for (let i = 0; i < 2; i++)
          leaf(
            mask,
            petals[i + 1],
            bronze,
            [d * 0.364, 0.333, -0.15],
            [d * (0.537 + 0.034 * i), 0.436 - i * 0.138, -0.171],
            0.036,
          );
        mask.rock(lit(gem), d * 0.403, 0.322, -0.129, 0.042, 0.065, 0.044);
      }
      const a = new Form();
      for (let k = 0; k < 5; k++) {
        const w = 0.278 + 0.043 * Math.sin(k);
        const t = mage ? 0.11 : 0.01;
        const flare = boss ? 0.13 : 0.012;
        leaf(
          a,
          petals[(k + 1) % 4],
          k % 2 ? bark : petals[0],
          [d * 0.006, 0.059, k * 0.064 - 0.141],
          [d * (w + t + flare), 0.22 - 0.11 * k, -0.23 + 0.108 * k],
          0.076,
          k % 2 ? bronze : edge,
        );
        if (!boss && !mage && k < 2) continue;
        leaf(
          a,
          petals[0],
          bark,
          [d * 0.092, 0.081, -0.124],
          [d * (w + 0.198 + t + flare - k * 0.032), 0.336 - 0.098 * k, -0.256 - 0.048 * k],
          0.071,
          bone,
        );
      }
      if (!mage) {
        if (!boss) Art.hostArmor.fork(a, d);
        else
          a.sweep(
            bark,
            [
              [d * 0.028, 0.122, 0.058, 0.056],
              [d * 0.217, 0.146, -0.1, 0.052],
              [d * 0.297, 0.289, -0.186, 0.009],
            ],
            6,
          );
        const shin = new Form();
        for (let i = -1; i < 2; i++)
          leaf(
            shin,
            i ? bark : bronze,
            petals[0],
            [i * 0.058, -0.296, 0.116],
            [i * 0.085, 0.067 - 0.084 * Math.abs(i), 0.141],
            0.047,
            bone,
          );
        mount(legs[d === 1 ? 1 : 0].shin, shin);
      }
      Art.hostArmor.shoulder(p, arms[d === 1 ? 1 : 0], a, loops, d);
      for (let k = 0; k < 4; k++) {
        leaf(
          coat,
          k % 2 ? bark : bronze,
          petals[0],
          [d * (0.301 - k * 0.038), 1.724 - k * 0.094, 0.161],
          [d * 0.026, 1.492 - k * 0.081, 0.297],
          0.054,
          k % 2 ? edge : null,
        );
        if (mage)
          leaf(
            coat,
            petals[2 - (k % 3)],
            petals[0],
            [d * 0.158, 1.13 - k * 0.105, 0.245],
            [d * (0.349 - 0.024 * k), 0.654 - k * 0.109, 0.266],
            0.061,
            bronze,
          );
      }
      if (p.boss || mage)
        chain(coat, bronze, [d * 0.231, 1.686, 0.246], [d * 0.029, 1.525, 0.326], 0.117, 0.023, 10);
    }
    const snout = mage ? 0.436 : 0.411;
    mask.sweep(
      bone,
      [
        [0, 0.105, z - 0.045, 0.034],
        [0, 0.011, z + 0.019, 0.057],
        [0, -0.107, snout, 0.052],
        [0, mage ? -0.262 : -0.196, snout - 0.046, 0.014],
      ],
      6,
    );
    if (!mage) {
      mask.rock(soot, 0, -0.123, snout + 0.015, 0.099, 0.062, 0.043);
      for (const d of both)
        mask.tip(bone, d * 0.058, -0.166, snout - 0.029, 0.048, 0.153, 0.038, 0, 0, pi + 0.152 * d);
    }
    if (!boss) {
      // The old antler base is pinned through the temple. The concave
      // nose is cut away on both sides of a narrow bridge.
      const walnut = Art.horn(0x4d3022),
        old = Art.horn(0xab926f);
      for (const d of both) {
        const q = (x, y, r) => [d * x, y, r];
        const lip = q(0.057, -0.076, snout - 0.042);
        mask.face(old, [
          q(0.018, 0.012, z + 0.038),
          lip,
          q(0.1, -0.103, z + 0.012),
          q(0.117, -0.06, z - 0.013),
        ]);
        mask.face(walnut, [q(0.089, -0.135, z + 0.054), q(0.104, -0.097, z + 0.038), lip]);
        mask.rock(soot, ...q(0.043, -0.084, snout - 0.027), 0.023, 0.044, 0.023, 0.43, d * 0.457, d * 0.243);
        mask.sweep(
          old,
          [
            [d * 0.162, 0.08, 0.169, 0.011],
            [d * 0.139, 0.019, 0.249, 0.015],
            [d * 0.116, -0.061, z + 0.016, 0.016],
            [d * 0.087, -0.133, z + 0.052, 0.005],
          ],
          5,
        );
        mask.sweep(
          walnut,
          [
            [d * 0.135, -0.017, z - 0.033, 0.006],
            [d * 0.116, -0.041, z + 0.01, 0.004],
            [d * 0.104, -0.098, z + 0.031, 0.002],
          ],
          4,
        );
        if (!mage) {
          for (const j of [0, 1, 2]) {
            const x = 0.246 + j * 0.026,
              y = 0.139 + j * 0.029;
            mask.sweep(
              j === 1 ? bronze : walnut,
              [
                [d * x, y, -0.025 - 0.03 * j, 0.069 - 0.005 * j],
                [d * (x + 0.013), y + 0.015, -0.039 - 0.03 * j, 0.068 - 0.005 * j],
              ],
              7,
            );
          }
        }
      }
    }
    leaf(mask, bone, bronze, [0, 0.031, z + 0.026], [0, 0.309, 0.112], 0.091, edge);
    brooch(mask, bronze, gem, 0, 0.116, z - 0.008, boss ? 0.046 : 0.032, 6);
    mount(head, mask);
    const weapon = new Form();
    if (mage) {
      for (const d of both) {
        weapon.sweep(
          bark,
          [
            [0, 0.576, 0, 0.046],
            [d * 0.127, 0.977, 0.022, 0.044],
            [d * 0.221, 1.287, 0, 0.042],
            [d * 0.162, 1.509, -0.071, 0.009],
          ],
          6,
        );
        for (let j = 0; j < 4; j++)
          leaf(
            weapon,
            petals[j],
            bronze,
            [d * 0.145, 1.141 + j * 0.052, 0],
            [d * (0.409 - 0.041 * j), 1.124 + j * 0.142, -0.051],
            0.043,
            edge,
          );
      }
      chain(weapon, bronze, [0.144, 1.147, 0.032], [0.223, 0.88, 0.126], 0.034, 0.02, 9);
      weapon.rock(lit(gem), 0.221, 0.852, 0.124, 0.068, 0.117, 0.059);
      mount(arms[0].weapon, weapon);
    } else if (!boss) {
      const shield = new Form();
      for (let j = 0; j < 12; j++) {
        const u = (j * tau) / 12,
          dx = Math.sin(u),
          dy = Math.cos(u);
        leaf(
          shield,
          bark,
          petals[j % 4],
          [dx * 0.287, dy * 0.287, 0.141],
          [dx * 0.482, dy * 0.482, 0.163],
          0.059,
          edge,
        );
      }
      mount(arms[1].weapon, shield);
    }
    mount(torso, coat);
  }
  // Both ends of each glowing separator sit inside the adjoining
  // copper bands. Keep the same twelve visible facets of its wall.
  const spacer = new Art.T.CylinderGeometry(0.5, 0.5, 1, 12, 1, true);
  function furnace(p, head, torso, arms, legs, loops) {
    const { gem, steel, edge, boss, mage, vault } = p;
    const bright = lit(gem),
      copper = Art.chased(0xa15025),
      brass = alloy(0xc08841);
    const mask = new Form(),
      coat = new Form();
    const z = mage ? 0.296 : 0.266;
    // Riveted furnace grate. Warm slits stay visible deep inside the cage.
    mask.rock(iron, 0, -0.076, z - 0.01, 0.351, 0.348, 0.187);
    mask.sweep(
      brass,
      [
        [-0.192, 0.012, 0.159, 0.031],
        [-0.127, 0.044, z + 0.061, 0.039],
        [0, 0.013, z + 0.089, 0.025],
        [0.127, 0.044, z + 0.061, 0.039],
        [0.192, 0.012, 0.159, 0.031],
      ],
      6,
    );
    Art.panoply.visor(mask, head, p, z + 0.062, -0.017, 0.081, loops);
    mask.box(soot, 0, -0.121, z + 0.049, 0.196, 0.118, 0.073);
    for (let i = -2; i <= 2; i++) {
      mask.light(
        boss ? (i % 2 ? gem : 0xffbd43) : i % 2 ? 0xb64420 : 0xe68a49,
        i * 0.034,
        -0.126,
        z + 0.088,
        0.017,
        0.113 - 0.019 * Math.abs(i),
        0.012,
      );
      mask.box(brass, i * 0.034, -0.06, z + 0.09, 0.026, 0.018, 0.019);
    }
    for (const d of both) {
      mask.rod(steel, d * 0.166, -0.133, z - 0.013, 0.116, 0.213, 0.123, 0.251, 0, d * 0.121);
      mask.rod(brass, d * 0.166, -0.126, z - 0.008, 0.139, 0.093, 0.145, 0.251, 0, d * 0.121);
      mask.sweep(
        iron,
        [
          [d * 0.161, -0.149, z + 0.051, 0.029],
          [d * 0.227, -0.166, 0.202, 0.032],
          [d * 0.251, -0.12, -0.021, 0.035],
          [d * 0.223, -0.048, -0.102, 0.033],
        ],
        6,
      );
      if (!boss) {
        const plate = Art.chased(0x503625);
        const p = (x, y, f) => [d * x, y, z + f];
        mask.face(
          plate,
          [p(0.119, -0.05, 0.068), p(0.149, -0.085, 0.087), p(0.213, -0.133, 0.047), p(0.202, -0.014, 0.022)],
          undefined,
          [0.39, 0.78, 0.92, 0.64],
        );
        mask.sweep(
          copper,
          [
            [...p(0.101, -0.038, 0.071), 0.009],
            [...p(0.119, -0.093, 0.091), 0.013],
            [...p(0.143, -0.158, 0.073), 0.011],
            [...p(0.169, -0.189, 0.034), 0.003],
          ],
          5,
        );
        for (const i of [0, 1, 2]) {
          mask.rock(
            brass,
            ...p(0.133 + i * 0.027, -0.036 - i * 0.022, 0.067 - i * 0.008),
            0.016,
            0.019,
            0.012,
          );
        }
        // Soot cakes the lower edge of the air intake, leaving an
        // uneven glint on the rubbed rim.
        mask.beam(iron, p(0.016, -0.057, 0.099), p(0.103, -0.062, 0.096), 0.009, 0.007);
        mask.beam(brass, p(0.009, -0.19, 0.089), p(0.092, -0.163, 0.093), 0.008, 0.008);
      }
      mask.rock(bright, d * 0.167, -0.126, z + 0.069, 0.037, 0.039, 0.029);
      if (!mage) {
        mask.sweep(
          copper,
          [
            [d * 0.133, 0.054, 0, 0.086],
            [d * 0.246, 0.112, -0.038, 0.108],
            [d * 0.415, 0.206, -0.103, 0.076],
            [d * 0.43, 0.332, -0.061, 0.043],
            [d * 0.399, 0.399, 0.033, 0.004],
          ],
          8,
        );
        for (let k = 0; k < 3; k++)
          mask.rod(
            k === 1 ? bright : iron,
            d * (0.381 + 0.019 * k),
            0.193 + 0.029 * k,
            -0.088,
            0.171 - 0.006 * k,
            0.027,
            0.179 - 0.016 * k,
            0,
            0,
            -d * 0.623,
          );
      }
      const a = new Form(),
        fore = new Form(),
        shin = new Form();
      const slot = d === 1 ? 1 : 0;
      const size = boss ? 0.393 : 0.286;
      if (mage) {
        for (let k = 0; k < 4; k++) {
          const y = -0.164 + 0.078 * k;
          leaf(
            a,
            iron,
            copper,
            [0, y, 0.143],
            [d * (0.358 - 0.016 * k), y + 0.145 + k * 0.021, -0.118],
            0.068,
            bright,
          );
        }
      } else {
        // The hammer-side rim rides high when the guard swings. Cant
        // all three rolled bands in the same plane as the shell.
        const cant = boss ? 0 : d < 0 ? -0.196 : -0.137;
        const axis = (boss ? 0.086 : 0.075) * d;
        const back = boss ? 0 : -0.052;
        const milled = Art.hostArmor.furnace(p);
        const roll = (paint, height, profile, face) => {
          if (milled) Art.hostArmor.billet(a, paint, axis, height, profile, face);
          else
            a.turn(
              paint,
              axis - height * Math.sin(cant),
              height * Math.cos(cant),
              back,
              profile,
              1,
              9,
              0,
              0,
              cant,
            );
        };
        roll(
          iron,
          0,
          [
            [-0.139, size * 0.774],
            [-0.076, size],
            [0.09, size * 0.971],
            [0.199, size * 0.66],
            [0.222, 0],
          ],
          0.266,
        );
        for (let k = 0; k < 3; k++) {
          const r = (size + 0.013) * (k === 2 ? 0.74 : 1);
          roll(
            k === 1 ? copper : brass,
            -0.088 + k * 0.127,
            [
              [-0.026, r],
              [0.01, r],
              [0.022, r * 0.97],
            ],
            0.275,
          );
        }
        if (milled) Art.hostArmor.flange(a, axis);
        else
          for (let i = -1; i <= 1; i++) {
            const slide = (boss ? 0.137 : 0.123) * i;
            const x = axis + d * 0.003 + slide * Math.cos(cant),
              y = slide * Math.sin(cant),
              z = back + size * (i ? 0.872 : 1);
            if (!boss) {
              a.box(Art.verdigris(0x5d3826), x, y - 0.011, z, 0.081, 0.084, 0.023, 0, i * 0.36, cant);
              const yaw = i * 0.36;
              a.light(
                i === d ? 0xd17136 : 0xb54322,
                x + 0.018 * Math.sin(yaw),
                y - 0.007,
                z + 0.013,
                0.049,
                0.058,
                0.007,
                0,
                yaw,
                cant,
              );
            } else a.light(gem, x, -0.011, z, 0.081, 0.084, 0.023, 0, i * 0.36);
            a.rock(brass, x, y + 0.053, z + 0.017, 0.034, 0.038, 0.031);
            a.box(iron, x, y - 0.01, z + 0.013, 0.018, 0.111, 0.017, 0, i * 0.36, cant);
          }
        if (!boss) Art.hostArmor.stop(a, d);
        else
          for (let i = -1; i <= 1; i++)
            a.tip(
              i ? iron : copper,
              d * (0.159 + 0.052 * i),
              0.234,
              0.11 * i,
              0.14,
              0.311 - i * 0.046,
              0.135,
              -0.141,
              0,
              -d * 0.512,
            );
        for (let j = 0; j < 3; j++) {
          shin.box(iron, 0, -0.082 - 0.088 * j, 0.132, 0.238 - 0.017 * j, 0.078, 0.052, 0.141);
          shin.box(j === 0 ? bright : brass, 0, -0.078 - 0.088 * j, 0.159, 0.155 - 0.01 * j, 0.025, 0.01);
        }
        mount(legs[slot].shin, shin);
      }
      const ring = p.crowned ? fore.mesh.bind(fore, spacer) : fore.rod.bind(fore);
      for (let i = 0; i < 4; i++) {
        fore.rod(
          i % 2 ? copper : brass,
          d * 0.021,
          -0.319 + 0.068 * i,
          0.024,
          0.268 + i * 0.015,
          0.047,
          0.287 + i * 0.015,
        );
        if (i < 3)
          ring(
            boss ? bright : i === 1 ? lit(0xbf5f29) : iron,
            d * 0.021,
            -0.283 + 0.068 * i,
            0.024,
            0.251 + i * 0.015,
            0.027,
            0.272 + i * 0.015,
          );
      }
      Art.hostArmor.shoulder(p, arms[slot], a, loops, d);
      mount(arms[slot].lower, fore);
      // Hot gas escapes through a blackened cage above the copper flue.
      // Keep the firebox below the rim, clear of the helmet's horns.
      const x = (mage ? 0.38 : 0.273) * d,
        h = (mage ? 2.195 : boss ? 2.228 : 1.986) + d * 0.016,
        back = -0.419;
      coat.sweep(
        Art.verdigris(0x673c28),
        [
          [x, 1.3, -0.268, 0.102],
          [x, 1.675, -0.426, 0.132],
          [x, h, back, 0.112],
        ],
        8,
      );
      coat.rod(brass, x, h - 0.326, back, 0.271, 0.043, 0.271);
      coat.turn(
        iron,
        x,
        h,
        back,
        [
          [-0.111, 0.108],
          [-0.096, 0.141],
          [-0.033, 0.132],
          [-0.017, 0.116],
          [0.003, 0.117],
          [0.011, 0.079],
        ],
        1,
        8,
      );
      coat.rod(copper, x, h - 0.062, back, 0.286, 0.029, 0.286);
      const ember = lit(vault ? gem : 0xd75b28);
      coat.turn(
        ember,
        x,
        h,
        back,
        [
          [0, 0.073],
          [0.119, 0.061],
          [0.086, 0.001],
        ],
        1,
        8,
      );
      const point = (a, y, r) => [x + r * Math.sin(a), h + y, back + r * Math.cos(a)];
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8 + 0.17 * d;
        const l = a - 0.255,
          r = a + 0.255;
        const b = point(l, 0, 0.114),
          c = point(r, 0, 0.114);
        const u = point(r, 0.124, 0.103),
          v = point(l, 0.124, 0.103);
        coat.face(j % 2 ? iron : copper, [b, c, u, v], undefined, [0.51, 0.79, 1, 0.71]);
        coat.face(iron, [v, point(l, 0.124, 0.071), point(l, 0, 0.077), b]);
        coat.face(iron, [c, point(r, 0, 0.077), point(r, 0.124, 0.071), u]);
      }
      coat.turn(
        brass,
        x,
        h,
        back,
        [
          [0.108, 0.078],
          [0.112, 0.123],
          [0.14, 0.122],
          [0.153, 0.089],
          [0.142, 0.066],
          [0.109, 0.066],
        ],
        1,
        8,
      );
      coat.sweep(
        copper,
        [
          [x, 1.506, -0.37, 0.043],
          [d * 0.359, 1.382, -0.136, 0.044],
          [d * 0.311, 1.352, 0.12, 0.043],
          [d * 0.13, 1.449, 0.284, 0.038],
        ],
        7,
      );
    }
    const size = mage ? 0.156 : 0.182;
    coat.rod(iron, 0, 1.502, 0.281, size * 2.36, 0.12, size * 2.36, pi / 2);
    coat.hoop(copper, 0, 1.502, 0.336, size, 0.027, 0, 0, 0, 14);
    coat.rock(bright, 0, 1.502, 0.321, size * 1.896, size * 1.81, 0.131);
    for (let k = 0; k < 10; k++) {
      const a = (k * tau) / 10;
      coat.box(brass, Math.sin(a) * size, 1.502 + Math.cos(a) * size, 0.381, 0.037, 0.063, 0.048, 0, 0, -a);
    }
    for (let j = -2; j < 3; j++)
      coat.box(iron, j * 0.053, 1.502, 0.388, 0.023, size * 1.918 - 0.036 * Math.abs(j), 0.029);
    if (mage) {
      // The outer flywheel and the suspended iron meteor turn in opposite directions.
      const gear = new Form();
      gear.hoop(copper, 0, 0, 0, 0.528, 0.041, 0, 0, 0, 20);
      gear.hoop(bright, 0, 0, 0, 0.483, 0.012, 0, 0, 0, 20);
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16;
        gear.box(
          i % 2 ? iron : brass,
          0.56 * Math.sin(a),
          0.56 * Math.cos(a),
          0,
          0.094,
          0.129,
          0.082,
          0,
          0,
          -a,
        );
        gear.rock(bright, 0.552 * Math.sin(a), 0.552 * Math.cos(a), 0.046, 0.043, 0.043, 0.029);
      }
      const orbit = mount(torso, gear, 0, 2.091, -0.233);
      loops.push((u, t) => {
        orbit.rotation.z = t * 0.476;
      });
    }
    mount(head, mask);
    mount(torso, coat);
  }
  function court(p, head, torso, arms, legs, loops) {
    const { edge, gem, boss, mage } = p;
    const frost = alloy(0x95d9eb),
      blue = Art.chased(0x2c5382),
      violet = alloy(0x4d4497);
    const pearl = alloy(0xdcefff),
      light = lit(gem),
      mask = new Form(),
      coat = new Form();
    const z = mage ? 0.285 : 0.267;
    const iceWire = boss ? light : lit(0x59bbce);
    Art.panoply.visor(mask, head, p, z, -0.028, 0.079, loops);
    leaf(mask, pearl, frost, [0, 0.17, 0.174], [0, -0.245, z + 0.046], 0.049, edge, 0.452);
    for (const d of both) {
      mask.sweep(
        blue,
        [
          [0, 0.02, z + 0.009, 0.019],
          [d * 0.118, 0.033, z, 0.036],
          [d * 0.221, 0.107, 0.137, 0.013],
        ],
        6,
      );
      if (!boss) {
        // Pierced sabre-shaped cheek guard. The enamel feathers and the
        // white cutting edge follow the sill of the eye socket.
        const p = (x, y, v) => [d * x, y, z + v];
        const enamel = Art.lacquer(0x153043);
        for (let j = 0; j < 3; j++) {
          const a = p(0.047 + 0.038 * j, -0.069 + 0.008 * j, 0.024 - 0.008 * j);
          const b = p(0.019 + 0.031 * j, -0.217 + 0.033 * j, 0.036 - 0.016 * j);
          leaf(mask, blue, enamel, a, b, 0.023, j === 0 ? frost : edge, 0.239);
        }
        mask.sweep(
          blue,
          [
            [...p(0.023, -0.086, 0.011), 0.011],
            [...p(0.093, -0.071, 0.039), 0.013],
            [...p(0.145, -0.058, 0.021), 0.009],
            [...p(0.187, -0.026, -0.054), 0.005],
          ],
          5,
        );
      }
      leaf(mask, frost, pearl, [d * 0.168, 0.082, z - 0.093], [d * 0.059, -0.205, z], 0.039, iceWire, 0.47);
      for (let i = 0; i < 4; i++)
        leaf(
          mask,
          blue,
          pearl,
          [d * (0.039 + 0.021 * i), 0.039, 0.209],
          [d * (0.198 + 0.052 * i), 0.357 - i * 0.079, -0.112 - 0.052 * i],
          0.045,
          i % 2 ? iceWire : edge,
        );
      if (!boss) {
        const len = mage ? 0.68 : 0.49;
        leaf(mask, violet, pearl, [d * 0.161, 0.057, 0.047], [d * 0.264, len, -0.232], 0.074, iceWire, 0.478);
        if (mage) {
          mask.hoop(edge, d * 0.191, -0.154, 0.189, 0.048, 0.011, 0, 0, 0, 9);
          leaf(mask, pearl, blue, [d * 0.191, -0.154, 0.189], [d * 0.187, -0.347, 0.177], 0.039, light);
        }
      }
      const slot = d > 0 ? 1 : 0,
        pauldron = new Form(),
        cuff = new Form();
      for (let i = 0; i < 5; i++) {
        const wing = !mage && !boss;
        const spread = wing
          ? d < 0
            ? 0.303 + 0.039 * i
            : 0.421 + 0.019 * i
          : (mage ? 0.509 : 0.399) + 0.043 * i;
        const h = wing ? (d < 0 ? 0.34 - 0.102 * i : 0.537 - 0.107 * i) : (boss ? 0.544 : 0.266) - 0.132 * i;
        leaf(
          pauldron,
          i % 2 ? blue : frost,
          i % 2 ? pearl : violet,
          [d * (wing ? 0.084 : 0.011), 0.036 - i * 0.05, wing ? 0.04 : 0.094],
          [d * spread, h, (wing ? -0.338 : -0.301) + i * 0.044],
          wing ? (i % 2 ? 0.039 : 0.068) : 0.088,
          i % 2 ? edge : light,
          wing ? 0.626 : 0.57,
        );
        if (!mage && (!wing || !(i % 2)))
          leaf(
            pauldron,
            blue,
            frost,
            [0, 0.059, 0.179],
            [d * (spread - 0.144), h * (wing ? 0.636 : 0.741), 0.08 + i * 0.021],
            0.046,
            edge,
            0.6,
          );
      }
      crest(pauldron, blue, edge, gem, d * 0.081, -0.018, 0.251, 0.153, 6);
      for (let i = 0; i < 3; i++)
        leaf(
          cuff,
          i % 2 ? violet : blue,
          frost,
          [d * 0.091, -0.37, 0.063],
          [d * (0.133 + 0.062 * i), 0.004 - i * 0.031, 0.187 - i * 0.119],
          0.053,
          light,
        );
      Art.hostArmor.shoulder(p, arms[slot], pauldron, loops, d);
      mount(arms[slot].lower, cuff);
      for (let j = 0; j < 4; j++) {
        const a = [d * 0.041, 1.563 - 0.083 * j, 0.293],
          b = [d * 0.296, 1.752 - 0.096 * j, 0.157];
        leaf(coat, j % 2 ? blue : frost, j % 2 ? pearl : violet, a, b, 0.041, j % 2 ? edge : light, 0.44);
      }
      if (mage || boss)
        chain(coat, edge, [d * 0.252, 1.675, 0.223], [d * 0.036, 1.239, 0.278], 0.046, 0.022, 14);
      const ruff = new Form();
      for (let j = 0; j < 6; j++) {
        const x = d * (0.048 + j * 0.072);
        leaf(
          ruff,
          j % 3 ? pearl : frost,
          blue,
          [x * 0.659, 1.634, -0.162],
          [x * (mage ? 1.76 : 1.43), 2.115 - 0.084 * j, -0.41 + j * 0.072],
          0.096,
        );
      }
      mount(torso, ruff);
      if (!mage) {
        const shin = new Form();
        for (let i = -1; i <= 1; i++)
          leaf(
            shin,
            blue,
            i ? pearl : frost,
            [0.048 * i, -0.387, 0.121],
            [i * 0.139, 0.119 - Math.abs(i) * 0.079, 0.144],
            0.065,
            i ? edge : light,
            0.723,
          );
        mount(legs[slot].shin, shin);
      }
    }
    if (mage || boss) {
      const rings = [];
      for (let k = 0; k < (boss ? 5 : 3); k++) {
        const shard = new Form();
        const length = k % 2 ? 0.128 : 0.183;
        leaf(shard, pearl, blue, [0, -length, 0], [0, length, 0], 0.061, light);
        shard.hoop(edge, 0, 0, 0, 0.097, 0.011, 0.432, 0, 0, 8);
        const crystal = mount(torso, shard);
        rings.push(crystal);
      }
      loops.push((u, t) => {
        // Draw orbiting spell shards into the crown on a killing blow.
        // They cannot prop a fallen mage up like a physical shoulder.
        const spell = Math.max(0.0001, 1 - Math.min(1, (u.fall || 0) * 2.97) ** 2);
        for (let k = 0; k < rings.length; k++) {
          const a = (k * tau) / rings.length + t * 0.963,
            r = u.wind ? 0.983 : 0.869;
          const o = rings[k];
          o.position.set(
            Math.sin(a) * r,
            (boss ? 2.56 : 2.33) + 0.233 * Math.cos(a) + 0.041 * Math.sin(t * 3.53 + k),
            Math.cos(a) * 0.514 - 0.224,
          );
          o.scale.setScalar(spell);
          o.position.multiplyScalar(spell);
          o.position.y += (1 - spell) * 2.133;
          o.rotation.y = a * 2;
          o.rotation.z = -0.393 * Math.sin(a);
        }
      });
    }
    if (mage) {
      const staff = new Form();
      for (const d of both) {
        staff.sweep(
          pearl,
          [
            [d * 0.066, 1.041, 0, 0.022],
            [d * 0.254, 1.22, -0.049, 0.031],
            [d * 0.178, 1.388, -0.04, 0.031],
            [d * 0.075, 1.446, 0.021, 0.012],
          ],
          6,
        );
        leaf(staff, blue, pearl, [d * 0.222, 1.263, -0.039], [d * 0.465, 1.549, 0], 0.052, light);
      }
      mount(arms[0].weapon, staff);
    } else if (!p.vault) {
      const shield = new Form();
      for (const d of both)
        for (let j = 0; j < 3; j++)
          leaf(
            shield,
            blue,
            pearl,
            [d * 0.166, 0.174 - j * 0.118, 0.142],
            [d * (0.413 - 0.043 * j), 0.447 - j * 0.203, 0.103],
            0.066,
            light,
          );
      crest(shield, blue, frost, gem, 0, 0, 0.256, 0.268, 6);
      mount(arms[1].weapon, shield);
    }
    mount(head, mask);
    mount(torso, coat);
  }
  // The field colours are sewn hide. The crest on the other arm of
  // the standard is pinned through its axle, so a runner can rock it
  // without detaching it from the shoulder frame.
  function standard(frame, p, corner) {
    const [a, b, c, d] = corner,
      patch = Art.hide(p.cloth),
      dark = Art.hide(0x332322);
    const edge = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    const rows = [];
    for (let j = 0; j <= 5; j++) {
      const y = j * 0.2,
        row = [];
      for (let k = 0; k <= 6; k++) {
        const x = k / 6,
          point = edge(edge(a, b, x), edge(d, c, x), y);
        const fold = Math.sin(y * 4.6 + x * 6.4) * x;
        point[2] += 0.035 * fold;
        if (j === 5 && k === 5) point[1] += 0.046;
        if (k === 6 && j === 3) point[0] += 0.038;
        row.push(point);
      }
      rows.push(row);
    }
    for (let j = 1; j < rows.length; j++) {
      const u = rows[j - 1],
        v = rows[j];
      for (let k = 1; k < u.length; k++) {
        frame.face(
          k === 1 ? dark : patch,
          [u[k - 1], u[k], v[k], v[k - 1]],
          undefined,
          [0.87, 0.87, 0.72, 0.68],
        );
        if (j === 1 || j === 5)
          frame.beam(j === 1 ? gold : iron, (j === 1 ? u : v)[k - 1], (j === 1 ? u : v)[k], 0.011, 0.013);
      }
      frame.beam(iron, u[0], v[0], 0.015, 0.014);
      frame.rock(gold, v[0][0] - 0.017, v[0][1] + 0.009, v[0][2] + 0.006, 0.026, 0.028, 0.023);
      frame.beam(Art.hide(0x815535), u[6], v[6], 0.011, 0.009);
    }
    const pivot = [0, 2.719, -0.471],
      brace = [-0.191, 2.655, -0.493];
    frame.sweep(
      iron,
      [
        [-0.507, 2.494, -0.483, 0.031],
        [-0.304, 2.633, -0.509, 0.026],
        [...brace, 0.022],
        [...pivot, 0.016],
      ],
      6,
    );
    // Buckle the lower corner to the slanted shaft. A through-pin
    // carries the rosette in front of the folded leather.
    const shoe = [-0.422, 2.224, -0.406];
    frame.beam(Art.hide(0x815535), shoe, d, 0.026, 0.024);
    frame.beam(Art.chased(0x8d5838), shoe, brace, 0.025, 0.026);
    frame.rod(iron, -0.661, 2.31, -0.478, 0.032, 0.104, 0.032, pi * 0.5);
    frame.rod(gold, 0, 2.719, -0.476, 0.083, 0.087, 0.084, pi * 0.5);
  }
  function trophies(p, torso, loops) {
    if (!p.elite && !p.vault) return;
    const frame = new Form(),
      seal = new Form();
    const n = p.elite || p.zone + 1,
      jewel = [0xffbc45, 0xff7472, 0xb2ff73][n - 1];
    const count = p.vault ? 2 : 1;
    for (let j = 0; j < count; j++) {
      const d = j === 0 ? -1 : 1,
        x = 0.507 * d;
      frame.beam(iron, [0.214 * d, 1.246, -0.218], [x, 2.621, -0.483], 0.041);
      for (let k = 0; k < 3; k++)
        frame.rod(gold, x, 2.483 + 0.069 * k, -0.483, 0.101, 0.031, 0.101, 0, 0, -d * 0.182);
      frame.tip(gold, x, 2.689, -0.483, 0.132, 0.267, 0.132);
      const corners = [
        [x, 2.51, -0.474],
        [x + 0.356 * d, 2.398, -0.503],
        [x + 0.296 * d, 2.071, -0.521],
        [x - 0.02 * d, 2.198, -0.451],
      ];
      if (p.vault) {
        frame.face(Art.lacquer(p.cloth), corners);
        for (let k = 0; k < 4; k++) frame.beam(gold, corners[k], corners[(k + 1) % 4], 0.016);
      } else standard(frame, p, corners);
      crest(frame, iron, gold, jewel, x + 0.154 * d, 2.31, -0.434, 0.113, 2 + n * 2);
      if (p.vault) chain(frame, gold, [x, 2.459, -0.482], [0, 2.584, -0.477], 0.288, 0.026, 17);
    }
    const r = p.vault ? 0.301 : 0.187;
    seal.hoop(gold, 0, 0, 0, r, 0.026, 0, 0, 0, 20);
    if (p.vault) {
      if (p.zone === 0) {
        seal.turn(
          gold,
          0,
          0,
          0,
          [
            [-0.184, 0.18],
            [-0.126, 0.131],
            [-0.046, 0.093],
            [0.102, 0.062],
            [0.127, 0.016],
          ],
          1,
          12,
        );
        seal.hoop(gold, 0, 0.167, 0, 0.046, 0.014, 0, 0, 0, 8);
        seal.rock(lit(jewel), 0, -0.197, 0, 0.071, 0.093, 0.071);
      } else if (p.zone === 1) {
        seal.rod(gold, 0, 0, 0, 0.077, 0.421, 0.077);
        seal.rod(gold, 0, 0.067, 0, 0.187, 0.417, 0.187, 0, 0, pi / 2);
        seal.box(lit(jewel), 0, 0.07, 0.102, 0.103, 0.123, 0.041);
      } else {
        for (let j = 0; j < 13; j++) {
          const a = (tau * j) / 13;
          seal.box(gold, 0.183 * Math.sin(a), 0.183 * Math.cos(a), 0, 0.039, 0.079, 0.046, 0, 0, -a);
        }
        seal.hoop(gold, 0, 0, 0, 0.156, 0.024);
        crest(seal, iron, gold, jewel, 0, 0, 0, 0.142, 6);
      }
    } else crest(seal, iron, gold, jewel, 0, 0, 0, 0.164, n * 2 + 2);
    const emblem = mount(torso, seal, 0, p.vault ? 2.929 : 2.719, -0.471);
    loops.push((u, t) => {
      if (p.vault) {
        emblem.position.y = 2.929 + 0.031 * Math.cos(t * 2);
        emblem.rotation.z = Math.sin(t * 2.29) * 0.084;
      } else {
        const hit = u.reaction;
        const recoil = hit && hit.span ? (hit.life / hit.span) * (hit.hit?.side || 1) : 0;
        const load = u.fall
          ? 0.369
          : FrostConditions.ice(u) > 0
            ? 0
            : 0.056 * Math.sin(t * 2.29) + 0.096 * Math.sin(u.walk || 0) + 0.32 * recoil;
        emblem.rotation.z = load;
      }
    });
    mount(torso, frame);
  }
  function dress(p, head, torso, arms, legs) {
    const loops = [];
    [grove, furnace, court][p.zone](p, head, torso, arms, legs, loops);
    if (p.boss && !p.vault) loops.push(Art.diadem.fit(p, head));
    Art.hostArmor.dress(p, arms, loops);
    trophies(p, torso, loops);
    return (u, t) => {
      for (const move of loops) move(u, t);
    };
  }
  function heirloom(f, p, d) {
    const { gem, steel, edge, zone } = p;
    if (zone === 0 && d > 0) {
      // The hunter parries with a toothed wheel in place of the second axe.
      for (let k = 0; k < 12; k++) {
        const a = (k * tau) / 12;
        const point = (r, h, z) => [Math.cos(a + h) * r, Math.sin(a + h) * r, z];
        leaf(f, steel, gold, point(0.311, 0, 0.086), point(0.615, 0.242, 0.171), 0.087, edge);
        f.beam(gold, point(0.04, 0, 0.1), point(0.366, 0, 0.1), 0.034);
      }
      f.hoop(edge, 0, 0, 0.082, 0.396, 0.041);
      f.hoop(steel, 0, 0, 0.082, 0.295, 0.044);
      crest(f, gold, steel, gem, 0, 0, 0.131, 0.236, 5);
    } else if (zone === 1 && d > 0) {
      // Separate counterweight for the forge master's chain attack.
      f.rod(iron, 0, 0.13, 0, 0.106, 0.719, 0.106);
      f.rod(gold, 0, 0.482, 0, 0.211, 0.043, 0.211);
      for (let j = 0; j < 10; j++)
        f.hoop(gold, 0.042 * j, 0.484 - 0.047 * j, 0.044 * j, 0.057, 0.014, 0, j % 2 ? 1.441 : 0, 0.823, 9);
      f.rock(iron, 0.415, 0, 0.444, 0.72, 0.747, 0.736);
      const center = [0.415, 0, 0.444];
      for (let k = 0; k < 10; k++) {
        const a = (k * tau) / 10;
        const pt = [center[0] + Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.44];
        f.sweep(
          steel,
          [
            [...center, 0.142],
            [...pt, 0.003],
          ],
          6,
        );
      }
      f.hoop(gold, 0.415, 0, 0.633, 0.257, 0.049);
      f.hoop(lit(gem), 0.415, 0, 0.713, 0.187, 0.026);
      brooch(f, edge, gem, 0.415, 0, 0.73, 0.113);
    } else if (zone === 2 && d > 0) {
      const midnight = Art.lacquer(0x152443);
      f.box(midnight, 0, 0, 0.121, 0.724, 0.81, 0.158);
      for (let j = 0; j < 7; j++) f.box(0xe8c685, 0, -0.37, 0.089 + 0.017 * j, 0.656, 0.107, 0.009);
      f.box(midnight, 0, 0, 0.209, 0.757, 0.89, 0.023);
      for (const s of both) {
        f.box(edge, s * 0.341, 0, 0.228, 0.027, 0.841, 0.031);
        f.box(edge, 0, s * 0.407, 0.228, 0.718, 0.023, 0.021);
        for (const a of both) brooch(f, edge, gem, s * 0.311, a * 0.388, 0.231, 0.042);
      }
      f.hoop(edge, 0, 0, 0.242, 0.228, 0.014);
      crest(f, steel, edge, gem, 0, 0, 0.241, 0.319, 8);
    } else if (zone === 2) {
      f.rod(steel, 0, 0.217, 0, 0.081, 2.451, 0.079);
      for (let j = 0; j < 12; j++) {
        const y = 0.667 + 0.081 * j,
          r = 0.183 + 0.119 * Math.sin((pi * j) / 11);
        for (const s of both)
          leaf(
            f,
            alloy(0x8da9cd),
            edge,
            [0, y, 0],
            [s * (s > 0 ? r : r * 0.563), y + 0.227, 0.087],
            0.039,
            j % 2 ? null : lit(gem),
            0.624,
          );
      }
      f.tip(edge, 0, -1.058, 0, 0.098, 0.276, 0.098, 0, 0, pi);
      f.rod(lit(gem), 0, 1.146, 0, 0.046, 1.444, 0.046);
    } else return false;
    return true;
  }
  return { dress, heirloom };
})();
