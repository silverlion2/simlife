"use strict";
// Vault candles and the veiled keeper of their cold flame.
Art.lamplighter = (() => {
  const { T, Form, tau, pi, alloy, chased, lit, hide } = Art;
  const { mount, brooch, leaf } = Art.craft;
  const { sin, cos, abs } = Math;
  const D = Art.deepfolk;
  const { sides, cap, smooth, chain, cable, bronze, gold, pale, cyan, iron, belt, black } = D;
  const wool = 0x35243e,
    shroud = 0x513455,
    velvet = 0x753342,
    cream = 0xe1c8a7,
    pearl = alloy(0xf4dabb);
  const veil = 0x211c30,
    inlay = chased(0x5e3432),
    ivory = Art.horn(0xcab3a2),
    wine = hide(0x681d2a);
  function candle(f, x, y, z, s = 1, k = 0xffb65b) {
    const h = 0.134 * s;
    f.rod(cream, x, y + 0.5 * h, z, 0.062 * s, h, 0.065 * s);
    f.rod(gold, x, y, z, 0.084 * s, 0.033 * s, 0.081 * s);
    f.rod(black, x, y + h, z, 0.019 * s, 0.026 * s, 0.019 * s);
    cable(
      f,
      lit(k),
      [
        [x, y + h, z, 0.01 * s],
        [x, y + h + 0.034 * s, z, 0.029 * s],
        [x + 0.011 * s, y + h + 0.073 * s, z, 0.015 * s],
        [x - 0.014 * s, y + h + 0.116 * s, z, 0.001],
      ],
      0.017,
      6,
    );
    f.orb(lit(0xfff3ae), x, y + h + 0.031 * s, z + 0.01 * s, 0.036 * s, 0.071 * s, 0.036 * s);
  }
  function cowl(gem) {
    const f = new Form();
    f.orb(veil, 0, 0.017, 0, 0.394, 0.516, 0.386);
    f.turn(
      wool,
      0,
      0,
      -0.055,
      [
        [-0.316, 0.389],
        [-0.238, 0.277],
        [-0.013, 0.235],
        [0.148, 0.229],
        [0.292, 0.146],
        [0.369, 0.031],
        [0.379, 0],
      ],
      0.836,
      16,
    );
    // A dull funerary mask, narrow eye slits and a hanging chin guard.
    f.orb(ivory, 0, 0.044, 0.139, 0.32, 0.436, 0.222);
    for (const d of sides) {
      f.rock(ivory, d * 0.072, -0.04, 0.209, 0.133, 0.147, 0.05);
      f.orb(black, d * 0.069, 0.052, 0.239, 0.142, 0.062, 0.033, 0, 0, d * 0.246);
      f.orb(lit(gem), d * 0.065, 0.049, 0.254, 0.091, 0.023, 0.01, 0, 0, d * 0.229);
      f.sweep(
        gold,
        [
          [d * 0.024, 0.027, 0.238, 0.01],
          [d * 0.076, -0.038, 0.243, 0.008],
          [d * 0.061, -0.101, 0.233, 0.004],
        ],
        6,
      );
      f.sweep(
        iron,
        [
          [d * 0.013, 0.094, 0.243, 0.024],
          [d * 0.083, 0.119, 0.237, 0.022],
          [d * 0.157, 0.148, 0.186, 0.01],
        ],
        7,
      );
      f.sweep(
        pearl,
        [
          [d * 0.099, 0.006, 0.227, 0.016],
          [d * 0.096, -0.075, 0.218, 0.014],
          [0, -0.159, 0.199, 0.006],
        ],
        6,
      );
      // Sewn gusset follows the face opening in side view too.
      const a = [
        [d * 0.009, 0.316, 0.127],
        [d * 0.132, 0.239, 0.184],
        [d * 0.205, 0.127, 0.156],
        [d * 0.212, -0.078, 0.113],
        [d * 0.244, -0.191, 0.162],
        [d * 0.291, -0.287, 0.248],
      ];
      const b = [
        [d * 0.04, 0.332, 0.073],
        [d * 0.186, 0.229, 0.124],
        [d * 0.234, 0.136, 0.024],
        [d * 0.238, -0.069, 0.024],
        [d * 0.282, -0.16, 0.026],
        [d * 0.337, -0.302, 0.039],
      ];
      for (let j = 1; j < a.length; j++) f.face(j % 2 ? wool : shroud, [a[j - 1], a[j], b[j], b[j - 1]]);
      cable(f, gold, a, 0.014, 8);
      cable(f, cream, b, 0.009, 7);
      f.hoop(gold, d * 0.199, -0.074, 0.164, 0.069, 0.009, 0, 0, 0, 16);
      f.rock(lit(gem), d * 0.199, -0.158, 0.164, 0.046, 0.091, 0.042);
      f.sweep(
        velvet,
        [
          [d * 0.136, 0.222, -0.108, 0.092],
          [d * 0.221, 0.058, -0.18, 0.114],
          [d * 0.202, -0.143, -0.264, 0.141],
          [d * 0.234, -0.467, -0.367, 0.165],
          [d * 0.323, -0.827, -0.436, 0.083],
          [d * 0.287, -1.114, -0.557, 0.011],
        ],
        7,
      );
    }
    f.sweep(
      pearl,
      [
        [0, 0.103, 0.24, 0.022],
        [0, -0.012, 0.274, 0.025],
        [0, -0.046, 0.251, 0.021],
      ],
      5,
    );
    f.sweep(
      black,
      [
        [-0.036, -0.072, 0.241, 0.006],
        [0, -0.068, 0.243, 0.01],
        [0.036, -0.072, 0.241, 0.005],
      ],
      5,
    );
    f.rod(gold, 0, 0.188, 0.082, 0.219, 0.077, 0.222);
    brooch(f, pale, gem, 0, 0.191, 0.218, 0.066);
    // An openwork reliquary arches around the silhouette.
    for (const [r, c] of [
      [0.371, bronze],
      [0.407, gold],
      [0.456, bronze],
    ])
      f.hoop(c, 0, 0.087, -0.218, r, 0.014, 0, 0, 0, 36);
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.216;
      const q = (r) => [sin(a) * r, 0.087 + cos(a) * r, -0.215];
      const long = j % 2 === 0;
      leaf(
        f,
        long ? gold : bronze,
        pearl,
        q(0.379),
        q((long ? 0.686 : 0.524) - abs(j) * 0.012),
        long ? 0.059 : 0.04,
        null,
        0.372,
      );
      f.rock(lit(gem), ...q(0.441), 0.052, 0.058, 0.048);
    }
    for (let j = -2; j <= 2; j++)
      candle(f, 0.128 * j, 0.513 - 0.014 * j * j, -0.211, j % 2 ? 0.731 : 1.1, gem);
    f.glow(0, 0.667, -0.236, gem, 0.982, 0.374);
    return f;
  }
  function habit(gem) {
    const f = new Form();
    f.turn(
      velvet,
      0,
      0,
      0,
      [
        [0.881, 0.266],
        [1.064, 0.258],
        [1.176, 0.191],
        [1.28, 0.193],
        [1.512, 0.292],
        [1.626, 0.307],
        [1.687, 0.201],
        [1.755, 0.113],
      ],
      0.827,
      20,
    );
    f.rod(veil, 0, 1.729, 0, 0.216, 0.264, 0.209);
    for (const d of sides) {
      const q = [
        [d * 0.122, 0.989, 0.209],
        [d * 0.093, 1.239, 0.157],
        [d * 0.12, 1.394, 0.189],
        [d * 0.167, 1.595, 0.226],
        [d * 0.208, 1.715, 0.141],
      ];
      const w = [
        [d * 0.234, 0.967, 0.139],
        [d * 0.153, 1.237, 0.118],
        [d * 0.228, 1.426, 0.137],
        [d * 0.259, 1.592, 0.137],
        [d * 0.338, 1.711, 0.072],
      ];
      for (let j = 1; j < q.length; j++) f.face(j > 2 ? wool : shroud, [q[j - 1], q[j], w[j], w[j - 1]]);
      cable(f, pearl, q, 0.015);
      cable(f, gold, w, 0.011);
      f.orb(veil, d * 0.264, 1.66, 0.003, 0.361, 0.259, 0.432);
      // Stacked feathered stole.
      for (let j = 0; j < 6; j++) {
        const x = d * (0.187 + 0.047 * j);
        leaf(
          f,
          cream,
          j % 2 ? pale : bronze,
          [x, 1.763, 0.054],
          [x + d * 0.116, 1.441 + 0.039 * j, 0.189],
          0.053,
          null,
          0.521,
        );
      }
      chain(f, [d * 0.279, 1.683, 0.173], [0, 1.516, 0.272], 0.007, gold, 0.052, 0.052);
      chain(f, [d * 0.211, 1.154, 0.085], [0, 1.159, 0.201], 0.006, bronze, 0.046, 0.097);
      for (let j = 0; j < 3; j++)
        f.hoop(bronze, d * 0.131, 1.093 - j * 0.048, 0.189, 0.033, 0.006, 0, (j % 2) * 1.427, 0, 9);
      f.rock(pale, d * 0.131, 0.956, 0.197, 0.044, 0.083, 0.045);
    }
    for (let j = 0; j < 3; j++)
      f.turn(
        belt,
        0,
        1.127 + j * 0.046,
        0,
        [
          [-0.031, 0.236 - j * 0.011],
          [0.028, 0.232 - j * 0.011],
        ],
        0.861,
        18,
      );
    brooch(f, gold, gem, 0, 1.184, 0.23, 0.078);
    for (let j = 0; j < 4; j++)
      f.hoop(j % 2 ? pearl : gold, 0, 1.713 + j * 0.024, 0, 0.195 - j * 0.025, 0.014, pi / 2, 0, 0, 18);
    return f;
  }
  function boot(d) {
    const f = new Form(),
      b = new Form(),
      foot = new Form();
    f.turn(
      wool,
      0,
      0,
      0,
      [
        [-0.451, 0.082],
        [0, 0.123],
      ],
      1,
      11,
    );
    b.turn(
      veil,
      0,
      0,
      0,
      [
        [-0.448, 0.071],
        [-0.189, 0.101],
        [-0.047, 0.097],
        [0.023, 0.061],
      ],
      1,
      12,
    );
    for (const y of [-0.151, -0.372]) b.rod(bronze, 0, y, 0, 0.192, 0.039, 0.199);
    foot.turn(
      wine,
      0,
      0,
      0.055,
      [
        [-0.132, 0],
        [-0.13, 0.101],
        [-0.031, 0.097],
        [0.061, 0.067],
      ],
      1.838,
      12,
    );
    foot.turn(
      black,
      0,
      0,
      0.061,
      [
        [-0.14, 0.106],
        [-0.107, 0.107],
      ],
      1.904,
      12,
    );
    foot.orb(gold, 0, -0.056, 0.182, 0.176, 0.084, 0.17);
    return D.leg(d, f, b, foot, 0.119);
  }
  // Cloth rings are pinned at the waist. Each leg carries a different
  // sector of the skirt through the stride. The bias continues to the hem
  // while the heavy front border lags the knee by about a quarter step.
  function gown() {
    const f = new Form(),
      h = 13,
      w = 60;
    const rows = [];
    for (let j = 0; j <= h; j++) {
      const y = [
        1.203, 1.094, 1.041, 0.96, 0.831, 0.737, 0.628, 0.523, 0.386, 0.327, 0.291, 0.231, 0.147, 0.114,
      ][j];
      const d = (1.203 - y) / 1.089;
      const row = [];
      for (let k = 0; k <= w; k++) {
        const a = (k * tau) / w;
        const fold = cos(a * 12 + 0.33 * d);
        const radius = 0.192 + 0.096 * (1 - (1 - d) ** 6) + 0.263 * d ** 2 + (0.018 + 0.041 * d) * fold;
        const r = radius + 0.033 * d * cos(a * 4);
        row.push([r * sin(a), y + 0.037 * d * d * sin(a * 5), r * cos(a) * 0.94 - d * d * 0.107]);
      }
      rows.push(row);
    }
    for (let j = 1; j <= h; j++)
      for (let i = 0; i < w; i++) {
        const k = Math.min(i, w - i - 1),
          tab = k < 4 || k >= 26;
        const band = k === 4 || k === 25;
        const edge = j === 10 || j === 13;
        const color = edge
          ? tab
            ? 0xe2b364
            : 0xb68a5c
          : band
            ? 0xd0a06a
            : tab
              ? velvet
              : j > 10
                ? shroud
                : i % 5 === 2
                  ? 0x281d31
                  : wool;
        f.face(color, [rows[j - 1][i], rows[j][i], rows[j][i + 1], rows[j - 1][i + 1]]);
      }
    // Sew the small brass lozenges onto the skirt vertices too.
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      const p = (r, y, b = 0) => [sin(a + b) * r, y, cos(a + b) * r * 0.94 - 0.087];
      f.face(0xd5ab66, [p(0.456, 0.431), p(0.501, 0.369, -0.061), p(0.541, 0.311), p(0.501, 0.369, 0.061)]);
    }
    const m = f.bake().children[0];
    m.removeFromParent();
    const mat = new T.MeshPhongMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      specular: 0x2a1b23,
      shininess: 11,
    });
    m.material = mat;
    const g = m.geometry,
      vert = g.attributes.position,
      rest = vert.array.slice(),
      v = new T.Vector3(),
      inv = new T.Matrix4();
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.686, 0), 1.5);
    m.userData.flow = (u, t, speed, cycle, casting) => {
      const effect = u.fall ? 0 : casting;
      for (let i = 0, k = 0; i < vert.count; i++, k += 3) {
        const x = rest[k],
          y = rest[k + 1],
          z = rest[k + 2];
        const d = cap(1.186 - y);
        const sign = cap(x * 3.47, -1, 1);
        const spread = 1 + d * (effect * 0.348 + speed * 0.11);
        const move = cos(cycle - 0.763 * d) * sign * speed * d * 0.206;
        const flutter = sin(t * 3.31 - 0.527 * y + x * 6.31) * (0.017 + 0.019 * speed) * d ** 2;
        vert.setXYZ(
          i,
          x * spread + flutter,
          y + abs(move) * 0.472 + 0.098 * d * d * effect,
          z * spread + 0.099 * d + move + flutter - 0.113 * speed * d * d,
        );
      }
      vert.needsUpdate = true;
      g.computeVertexNormals();
    };
    m.userData.drape = (floor, relax, scale) => {
      inv.copy(m.matrixWorld).invert();
      for (let i = 0; i < vert.count; i++) {
        v.fromBufferAttribute(vert, i).applyMatrix4(m.matrixWorld);
        v.y = Math.max(floor + 0.014 * (1 + sin(v.x * 38)), v.y - relax * scale * 0.129);
        v.applyMatrix4(inv);
        vert.setXYZ(i, v.x, v.y, v.z);
      }
      vert.needsUpdate = true;
      g.computeVertexNormals();
    };
    return m;
  }
  function lantern(gem) {
    const f = new Form();
    const core = lit(gem);
    // The handle is at the origin, swung around a pivot in the fingers.
    f.hoop(bronze, 0, -0.082, 0, 0.096, 0.016, 0, 0, 0, 16);
    f.rod(black, 0, -0.199, 0, 0.081, 0.073, 0.076);
    for (let k = 0; k < 3; k++)
      f.hoop(gold, 0, -0.179 - k * 0.046, 0, 0.039, 0.011, 0, (k % 2) * 1.51, 0, 10);
    f.turn(
      inlay,
      0,
      0,
      0,
      [
        [-0.417, 0.19],
        [-0.377, 0.211],
        [-0.348, 0.131],
        [-0.307, 0.064],
        [-0.293, 0.026],
      ],
      1,
      8,
    );
    f.turn(
      cyan,
      0,
      0,
      0,
      [
        [-0.854, 0.016],
        [-0.781, 0.129],
        [-0.718, 0.18],
        [-0.678, 0.184],
      ],
      1,
      8,
    );
    for (const y of [-0.417, -0.371, -0.711, -0.669]) f.hoop(gold, 0, y, 0, 0.18, 0.014, pi / 2, 0, 0, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * pi) / 4;
      const x = 0.166 * sin(a),
        z = 0.166 * cos(a);
      f.rod(bronze, x, -0.551, z, 0.031, 0.345, 0.031);
      f.rock(pearl, x, -0.55, z, 0.047, 0.121, 0.049);
      f.rock(gold, x, -0.719, z, 0.069, 0.098, 0.069);
      if (k % 2 === 0) leaf(f, bronze, pale, [x, -0.403, z], [1.261 * x, -0.216, 1.261 * z], 0.038, pearl);
    }
    f.rock(core, 0, -0.55, 0, 0.239, 0.377, 0.226);
    f.rod(black, 0, -0.846, 0, 0.066, 0.058, 0.071);
    f.rock(core, 0, -0.877, 0, 0.071, 0.143, 0.068);
    f.glow(0, -0.549, 0, gem, 1.03, 0.861);
    return f;
  }
  function sleeve(d, gem) {
    const f = new Form(),
      fore = new Form(),
      palm = new Form();
    f.turn(
      velvet,
      0,
      0,
      0,
      [
        [-0.4, 0.081],
        [-0.316, 0.132],
        [-0.148, 0.16],
        [-0.031, 0.134],
        [0.052, 0.116],
      ],
      1,
      15,
    );
    f.rod(gold, 0, -0.171, 0, 0.314, 0.018, 0.321);
    f.rod(veil, 0, -0.284, 0, 0.291, 0.069, 0.311);
    fore.orb(wool, 0, -0.015, 0, 0.204, 0.204, 0.207);
    fore.turn(
      shroud,
      0,
      0,
      0,
      [
        [-0.292, 0.177],
        [-0.257, 0.183],
        [-0.141, 0.099],
        [-0.031, 0.115],
        [0.021, 0.084],
      ],
      1,
      16,
    );
    fore.rod(inlay, 0, -0.279, 0, 0.366, 0.082, 0.33);
    fore.rod(wine, 0, -0.313, 0, 0.156, 0.147, 0.146);
    for (let j = 0; j < 2; j++) fore.hoop(gold, 0, -0.237 - 0.067 * j, 0, 0.18, 0.013, pi / 2, 0, 0, 16);
    for (let j = 0; j < 7; j++)
      f.sweep(
        j % 2 ? inlay : veil,
        [
          [d * 0.061, -0.003, 0.102 - j * 0.038, 0.048],
          [d * 0.181, -0.132, 0.149 - j * 0.051, 0.046],
          [d * 0.199, -0.274, 0.093 - j * 0.031, 0.009],
        ],
        6,
      );
    D.grip(palm, d, pearl, true, d > 0);
    if (d > 0) {
      // A pinched scroll seal in the open hand.
      palm.hoop(gold, 0, -0.17, 0.052, 0.132, 0.012, 0, 0, 0, 16);
      palm.rock(lit(gem), 0, -0.164, 0.052, 0.094, 0.21, 0.089);
    }
    return D.arm(d, f, fore, palm, 0.314, 1.648);
  }
  function keeper(studio = false, elite = 0) {
    const gem = elite ? D.dyes[elite] : 0x99f8ff;
    const parts = {
      torso: habit(gem),
      hat: cowl(gem),
      arms: sides.map((d) => sleeve(d, gem)),
      legs: sides.map(boot),
      cape: gown(),
      top: 1.973,
      front: 0.234,
      shoulder: 0.721,
      spine: 1.437,
      chest: 0.685,
      gem,
    };
    const r = D.core(parts, studio, elite, 0.972, 4);
    const { actor, upper, head, arms, body } = r;
    upper.add(parts.cape);
    const [carrier, free] = arms;
    const lamp = mount(carrier.weapon, lantern(gem), 0.033, -0.056, 0.093);
    actor.userData.hilt = lamp;
    const glow = lamp.children.find((o) => o.isSprite);
    const origin = new T.Group();
    origin.position.y = -0.548;
    lamp.add(origin);
    actor.userData.emitter = origin;
    function pose(u, m) {
      const { use, rock, speed, step, t } = m;
      const gather = use.id === 1 ? use.prepare : 0;
      const spill = use.release ? sin(pi * cap(use.recover * 1.62)) : 0;
      const hand = gather * smooth((use.age - 0.611) / 0.389);
      const recoil = spill * 0.34;
      // Draw the lantern across the chest, show the side an instant
      // before release and leave both hands separated as the fire flies.
      upper.rotation.x -= 0.014 + 0.083 * gather - 0.187 * hand + recoil * 0.566;
      upper.rotation.y += 0.111 - 0.46 * gather + 0.641 * hand - 0.172 * spill;
      head.rotation.y += -0.19 + 0.415 * gather - 0.561 * hand;
      head.rotation.x += 0.149 - 0.17 * gather + 0.149 * hand;
      body.position.y += 0.034 - 0.05 * hand + 0.042 * spill;
      body.position.z -= 0.126 * spill;
      carrier.upper.rotation.x = -0.57 - 0.059 * rock - 0.813 * gather - 0.318 * hand;
      carrier.upper.rotation.z = -0.446 - 0.311 * gather + 0.578 * hand;
      carrier.upper.rotation.y = -0.167 + 0.366 * gather + 0.321 * hand;
      carrier.lower.rotation.x = -0.926 - 0.826 * gather + 1.304 * hand;
      carrier.weapon.rotation.set(0.736 + 0.682 * gather - 0.219 * hand, -0.071, 0.147);
      free.upper.rotation.x -= 0.267 + 0.371 * gather + 0.711 * hand;
      free.upper.rotation.z += 0.398 + 1.047 * gather - 0.873 * hand;
      free.lower.rotation.x += -0.537 * gather + 0.43 * hand;
      free.weapon.rotation.set(-0.701 + 0.356 * gather, -0.184, 0.219);
      parts.cape.userData.flow(u, t, speed, step, gather);
    }
    // Integrate a short damped pendulum from changes in suspension
    // velocity. Large discontinuities (studio scrubbing or a respawn)
    // reset the pendulum instead of turning a teleport into a huge kick.
    const rest = new T.Vector3(),
      velocity = new T.Vector3(),
      where = new T.Vector3();
    const change = new T.Vector3(),
      accel = new T.Vector3(),
      axis = new T.Quaternion();
    const rotate = new T.Euler();
    let x = 0,
      z = 0,
      dx = 0,
      dz = 0,
      ready = false;
    function swing(u, m) {
      const { dt, use } = m;
      lamp.getWorldPosition(where);
      change.subVectors(where, rest);
      if (!ready || change.lengthSq() > 1.862) {
        dx = dz = x = z = 0;
        velocity.setScalar(0);
        ready = true;
      } else if (dt > 0.0001) {
        change.multiplyScalar(1 / dt);
        accel
          .subVectors(change, velocity)
          .multiplyScalar(1 / dt)
          .clampLength(0, 41.6);
        velocity.copy(change);
        const pieces = Math.ceil(dt * 90),
          step = dt / pieces;
        for (let k = 0; k < pieces; k++) {
          dx += (1.79 * accel.z - 17.849 * sin(x) - 3.838 * dx) * step;
          dz += (-1.79 * accel.x - 17.849 * sin(z) - 3.838 * dz) * step;
          x = cap(x + step * dx, -0.771, 0.771);
          z = cap(z + step * dz, -0.766, 0.766);
        }
      }
      rest.copy(where);
      lamp.parent.getWorldQuaternion(axis);
      rotate.set(x - 0.049 + sin(m.t * 2.11) * 0.052, u.angle + 0.19, z + 0.093 * cos(m.t * 2.21), "ZXY");
      lamp.quaternion.setFromEuler(rotate).premultiply(axis.invert());
      glow.scale.setScalar(1.014 + 0.092 * sin(m.t * 6.11) + use.prepare * 1.12);
      glow.material.opacity = 0.736 + 0.186 * use.prepare;
    }
    return D.bind(r, pose, swing);
  }
  return keeper;
})();
