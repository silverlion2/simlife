"use strict";
// The officer at the table is the same full-size figure that takes a
// watch above the tide gates. Local +Z faces out to sea. Positions and
// launch angles come from the simulation, including the end of the bolt.
Art.parapet = (() => {
  const { T, Form, alloy, chased, links, hide, complexion, lacquer, lit, tile, pi } = Art;
  const { mount, leaf } = Art.craft;
  const M = FrostGatewatch, { platform, timber } = M;
  const { cos, sin, min, max } = Math;
  const sides = [-1, 1], tau = pi * 2;
  const steel = alloy(0xafbec2), dark = alloy(0x273245), blue = chased(0x526984);
  const brass = alloy(0xdeaa56), edge = alloy(0xffda87), leather = hide(0x523526);
  const chains = links(0x566078), lining = hide(0x211c1c);
  const livery = [0x126461, 0x8e3922, 0x1c4179];
  const oak = 0x894523;
  const up = new T.Vector3(0, 1, 0);
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const ease = (x) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k); };
  // The foot is one piece with the welt. The five plates above it ride
  // over the next one. Leave a waist at the ankle, fullness on the calf
  // and a higher back to the greave than to the hinged knee cup.
  const rise = 0.125, crown = 0.309, chin = -0.035, cheek = 0.112, headScale = 0.725;
  function boots(base, walking = null, parent = null) {
    for (const d of sides) {
      const x = d * 0.137, z = -d * 0.071;
      const thigh = walking ? new Form() : base, shoe = walking ? new Form() : base;
      const shin = walking ? new Form() : base;
      let f = shoe;
      const hose = [
        [d * 0.093, 0.934, 0, 0.104], [d * 0.112, 0.724, z, 0.099],
        [x, 0.539, z + 0.045, 0.076], [x, 0.484, z + 0.058, 0.074],
        [x, 0.412, z + 0.046, 0.068], [x, 0.137, z, 0.047],
      ];
      if (walking) {
        // The two ends overlap under the articulated knee cup.
        thigh.sweep(hide(0x342933), hose.slice(0, 5), 14);
        shin.sweep(hide(0x342933), hose.slice(2), 14);
      } else base.sweep(hide(0x342933), hose, 14);
      f.turn(lining, x, 0, z + 0.043, [[0, 0.062], [0.009, 0.079], [0.034, 0.079],
        [0.047, 0.073]], 2.041, 18);
      f.orb(leather, x, 0.077, z + 0.033, 0.151, 0.121, 0.276);
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        f.orb(i === 3 ? blue : dark, x, 0.109 - 0.043 * t, z + 0.065 + 0.091 * t,
          0.151 - 0.021 * t, 0.087 - 0.018 * t, 0.107, 0.296);
      }
      f.turn(leather, x, 0, z, [[0.069, 0.069], [0.11, 0.071], [0.151, 0.053], [0.184, 0.052]], 1.21, 14);
      f = shin;
      const shell = [[0, 0.059], [0.017, 0.067], [0.05, 0.056], [0.103, 0.06],
        [0.16, 0.076], [0.203, 0.084], [0.238, 0.081], [0.267, 0.074], [0.307, 0.064]];
      f.turn(blue, x, 0.122, z, shell, 1.162, 16, 0.139);
      const rib = (side) => shell.map(([y, r], i) =>
        [x + side * r, 0.122 + y - r * 0.147, z + 0.139 * y + 1.15 * Math.sqrt(1 - side * side) * r, i === 5 ? 0.009 : 0.004]);
      f.sweep(steel, rib(0), 6);
      for (const side of sides) f.sweep(dark, rib(side * 0.479), 6);
      for (const [y, r, color] of [[0.016, 0.069, brass], [0.231, 0.086, leather], [0.286, 0.072, brass]]) {
        const w = color === leather ? 0.012 : 0.005;
        f.turn(color, x, 0.122, z, [[y - w, r], [y, r + 0.002], [y + w, r]], 1.171, 16, 0.139);
        f.orb(brass, x + d * r, 0.122 + y, z + 0.133 * y, 0.018, 0.021, 0.024);
      }
      f.turn(chains, x, 0.444, z + 0.052,
        [[-0.048, 0.066], [-0.016, 0.078], [0.068, 0.076], [0.144, 0.085]], 1.069, 14);
      f.orb(dark, x, 0.478, z + 0.081, 0.178, 0.179, 0.151);
      f.orb(chased(0x71869a), x, 0.479, z + 0.109, 0.151, 0.134, 0.131);
      leaf(f, brass, edge, [x, 0.424, z + 0.15], [x, 0.542, z + 0.147], 0.021);
      f.orb(brass, x + d * 0.077, 0.478, z + 0.112, 0.026, 0.03, 0.035);
      thigh.turn(leather, x, 0.574, z + 0.041, [[-0.016, 0.086], [0.016, 0.088]], 1.126, 14);
      if (walking) walking.leg(parent, d, x, z, thigh.bake(), shin.bake(), shoe.bake(), 1 + rise / 0.934);
    }
  }
  function coat(role) {
    const f = new Form(), cloth = livery[role];
    f.turn(chains, 0, 0, 0, [[0.679, 0.253], [0.731, 0.251], [0.949, 0.19],
      [1.143, 0.162], [1.347, 0.219], [1.42, 0.151], [1.464, 0.082]], 0.727, 16);
    f.turn(cloth, 0, 0, 0, [[0.759, 0.25], [0.824, 0.24], [1.148, 0.183],
      [1.358, 0.232], [1.429, 0.153], [1.458, 0.071]], 0.798, 16);
    f.turn(brass, 0, 0, 0, [[0.766, 0.253], [0.788, 0.251]], 0.801, 16);
    for (const d of sides) {
      const a = [0, 1.01, 0.162], b = [d * 0.14, 1.01, 0.127];
      const c = [d * 0.172, 0.676, 0.177], tail = [d * 0.039, 0.616, 0.231];
      const fold = [d * 0.088, 0.82, 0.223];
      const outer = [a, b, c, tail];
      for (let k = 0; k < 4; k++) {
        const points = [fold, outer[k], outer[(k + 1) % 4]];
        f.face(cloth, d > 0 ? points.reverse() : points);
      }
      f.beam(cloth, a, fold, 0.006);
      f.beam(brass, [d * 0.079, 0.727, 0.217], [d * 0.116, 0.698, 0.207], 0.01);
      f.beam(brass, [d * 0.079, 0.727, 0.217], [d * 0.074, 0.673, 0.219], 0.01);
      f.beam(brass, tail, c, 0.013);
      f.beam(leather, b, c, 0.013);
      f.beam(brass, a, tail, 0.008);
      for (let i = 0; i < 3; i++) {
        const x = 0.184 + i * 0.019;
        const h = 0.961 - 0.057 * i;
        f.turn(i ? blue : steel, x * d, h, 0,
          [[-0.073, 0.035], [-0.059, 0.051], [0, 0.056], [0.047, 0.041]], 1.943, 14, 0, 0, 0.12 * d);
        f.turn(brass, x * d, h, 0, [[-0.061, 0.053], [-0.051, 0.055]], 1.95, 14, 0, 0, 0.12 * d);
        f.orb(brass, (x + 0.044) * d, h - 0.029, 0.061, 0.021, 0.023, 0.027);
      }
    }
    f.turn(leather, 0, 0, 0, [[0.974, 0.218], [1.027, 0.21]], 0.852, 18);
    f.box(brass, 0, 1.004, 0.186, 0.103, 0.072, 0.023);
    f.box(lining, 0, 1.004, 0.201, 0.077, 0.049, 0.012);
    f.box(brass, 0.021, 1.004, 0.212, 0.076, 0.012, 0.012);
    const pouch = new Form();
    pouch.turn(leather, 0, 0, 0, [[-0.071, 0.014], [-0.061, 0.054], [-0.037, 0.066],
      [0.021, 0.067], [0.047, 0.053], [0.056, 0.004]], 0.687, 13);
    pouch.turn(lining, 0, 0, 0, [[0.009, 0.071], [0.039, 0.067], [0.062, 0.041],
      [0.069, 0.014]], 0.708, 13);
    pouch.sweep(hide(0x795444), [[0, 0.073, -0.003, 0.013], [0, 0.056, 0.039, 0.012],
      [0, 0.024, 0.049, 0.012], [0, -0.017, 0.048, 0.012]], 6);
    pouch.orb(brass, 0, 0.001, 0.057, 0.021, 0.021, 0.015);
    for (const side of sides) {
      for (let i = 1; i <= 5; i++) {
        const a = side * 0.257 * i;
        pouch.beam(0xc29977, [sin(a) * 0.071, 0.015, cos(a) * 0.049],
          [sin(a + 0.116) * 0.071, 0.015, cos(a + 0.116) * 0.049], 0.0038);
      }
      const x = side * 0.097;
      f.sweep(leather, [[x, 1.034, 0.144, 0.013], [x, 1.023, 0.161, 0.016],
        [x, 0.985, 0.169, 0.016], [x, 0.972, 0.152, 0.013]], 6);
    }
    mount(f.group, pouch, -0.151, 0.966, 0.165).rotation.y = -0.487;
    if (role === 1) {
      f.turn(hide(0x754532), 0, 0, 0, [[1.042, 0.206], [1.26, 0.24], [1.376, 0.225]], 0.836, 16);
      for (const d of sides) for (let i = 0; i < 4; i++) {
        const x = d * (0.027 + i * 0.043);
        f.beam(leather, [x, 1.088, 0.171 - 1.9 * x * x], [x, 1.32, 0.201 - 1.79 * x * x], 0.028);
        f.rock(brass, x, 1.304, 0.217 - 1.78 * x * x, 0.016, 0.017, 0.014);
      }
    } else {
      const shell = role === 2 ? chased(0x7793b2) : blue;
      f.turn(shell, 0, 0, 0, [[1.05, 0.195], [1.156, 0.206], [1.268, 0.24],
        [1.345, 0.247], [1.411, 0.168], [1.462, 0.113]], 0.835, 16);
      for (const [h, r] of [[1.059, 0.201], [1.11, 0.209], [1.157, 0.213]])
        f.turn(brass, 0, 0, 0, [[h, r], [h + 0.012, r - 0.006]], 0.831, 16);
      for (const d of sides)
        f.sweep(brass, [[d * 0.165, 1.364, 0.142, 0.014], [d * 0.101, 1.301, 0.189, 0.008],
          [0, 1.19, 0.181, 0.012]], 6);
      leaf(f, edge, brass, [0, 1.221, 0.206], [0, 1.406, 0.174], 0.047);
    }
    f.rod(chains, 0, 1.482, 0, 0.139, 0.184, 0.147);
    f.turn(cloth, 0, 0, 0, [[1.387, 0.182], [1.419, 0.169], [1.463, 0.112], [1.484, 0.083]], 0.871, 16);
    for (const d of sides) {
      f.sweep(cloth, [[0, 1.431, 0.149, 0.019], [d * 0.109, 1.449, 0.084, 0.026],
        [d * 0.17, 1.431, -0.029, 0.032], [d * 0.107, 1.404, -0.128, 0.044],
        [0, 1.399, -0.161, 0.042]], 8);
      f.orb(brass, d * 0.131, 1.403, 0.123, 0.062, 0.064, 0.036);
      f.orb(blue, d * 0.131, 1.403, 0.139, 0.043, 0.043, 0.027);
      f.sweep(leather, [[d * 0.117, 1.409, 0.123, 0.009], [d * 0.074, 1.367, 0.203, 0.008],
        [0, 1.338, 0.208, 0.009]], 5);
    }
    if (!role) {
      f.sweep(leather, [[-0.02, 0.961, -0.198, 0.076], [0.211, 1.411, -0.227, 0.09]], 10);
      for (const d of [-1, 0, 1]) {
        f.beam(oak, [0.2 + d * 0.045, 1.398, -0.227], [0.277 + d * 0.045, 1.563, -0.227], 0.011);
        f.rock(0xf2d7a6, 0.263 + d * 0.046, 1.536, -0.227, 0.053, 0.099, 0.036, 0, 0, -0.431);
      }
    }
    return f.bake();
  }
  // Six townsfolk serve at their own posts. Changing equipment keeps
  // their complexion, brow, age and aperture, including under a visor.
  const faces = [
    [0xc58561, 0x2f2926, 0x917254, 0x473526],
    [0xa05d41, 0x271a18, 0x7c4c42, 0x422b19],
    [0xd79678, 0x452319, 0x8a4a30, 0x465c51],
    [0xd98a67, 0x683829, 0xbb6c4a, 0x405266],
    [0xad6d45, 0x6e6359, 0xb9a489, 0x57422a],
    [0xc38856, 0x342522, 0x7b4c3b, 0x39352a],
  ];
  function helmet(role, id) {
    const f = new Form(), face = new Form(), [skin, hair, shine, iris] = faces[id];
    const palette = [complexion(skin), hair, shine, livery[role], 0xbb905b, 0x211c1c, iris];
    const sculpture = Art.visage.sculpture(id);
    Art.visage.face(face, id, palette, { eyes: face, brows: face, mouth: face, chin: face });
    mount(f.group, face, 0, cheek, 0);
    if ((id === 0 || id === 4) && role !== 2) {
      for (const d of sides) {
        f.sweep(Art.pelt(hair), [[d * 0.005, 0.058, 0.134, 0.007], [d * 0.032, 0.05, 0.124, 0.01],
          [d * 0.053, 0.039, 0.114, 0.008], [d * 0.071, 0.026, 0.092, 0.002]], 6);
        for (let i = 0; i < 10; i++) {
          const t = (i + 0.5) / 10, x = d * t * 0.092;
          const z = Math.sqrt(1 - t * t * 0.741) * 0.119;
          f.sweep(Art.pelt(i % 3 ? hair : shine), [
            [x, 0.009 + t * t * 0.037, z - 0.008, 0.009],
            [x * 0.93, -0.008 + t * t * 0.028, z + 0.004, 0.011],
            [x * 0.79, -0.032 + t * t * 0.026, z - 0.003, 0.009],
            [x * 0.66, -0.047 + t * t * 0.036, z - 0.019, 0.001],
          ], 5);
        }
      }
    }
    for (const d of sides) {
      // The cheek guard turns away below the eye and clasps behind
      // the ear. The rolled edge and rivets follow the same curvature.
      f.orb(blue, d * 0.121, 0.074, 0.011, 0.054, 0.197, 0.154, -0.214);
      f.sweep(brass, [[d * 0.133, 0.139, 0.047, 0.005], [d * 0.135, 0.083, 0.075, 0.005],
        [d * 0.126, 0.029, 0.082, 0.006], [d * 0.12, -0.01, 0.065, 0.004]], 6);
      f.orb(brass, d * 0.146, 0.114, 0.012, 0.015, 0.028, 0.028);
      f.orb(brass, d * 0.145, 0.048, 0.023, 0.013, 0.021, 0.021);
    }
    const brim = [0.151, 0.206, 0.155][role];
    f.turn(blue, 0, 0, 0, [[0.154, brim], [0.169, 0.145], [0.211, 0.136], [0.245, 0.121],
      [0.274, 0.093], [0.297, 0.056], [0.307, 0.022], [crown, 0.001]], 1.102, 24);
    f.turn(brass, 0, 0, 0, [[0.148, brim - 0.004], [0.151, brim + 0.002],
      [0.158, brim + 0.003], [0.161, brim - 0.006]], 1.102, 24);
    f.turn(dark, 0, 0, 0, [[0.165, 0.147], [0.178, 0.145]], 1.102, 24);
    for (const d of sides) {
      f.sweep(brass, [[0, 0.307, 0, 0.009], [d * 0.081, 0.28, 0.036, 0.007],
        [d * 0.126, 0.219, 0.051, 0.006], [d * 0.134, 0.17, 0.06, 0.005]], 6);
      for (let k = 0; k < 6; k++) {
        const a = d * (0.173 + k * 0.472);
        f.orb(brass, sin(a) * 0.146, 0.171, cos(a) * 0.161, 0.012, 0.012, 0.012);
      }
    }
    if (role === 2) {
      f.turn(blue, 0, 0, 0, [[-0.013, 0.082], [0.011, 0.108], [0.057, 0.126],
        [0.088, 0.131], [0.097, 0.128]], 1.234, 22);
      f.sweep(brass, [[0, 0.175, 0.161, 0.009], [0, 0.079, 0.162, 0.012],
        [0, 0.028, 0.148, 0.009], [0, -0.009, 0.108, 0.003]], 6);
      for (const d of sides) for (let j = 1; j <= 4; j++) {
        const a = d * 0.185 * j;
        f.sweep(lining, [[0.13 * sin(a), 0.082, 0.16 * cos(a), 0.004],
          [0.126 * sin(a), 0.057, 0.156 * cos(a), 0.006],
          [0.119 * sin(a), 0.029, 0.147 * cos(a), 0.003]], 6);
      }
    }
    f.group.userData.eyeline = cheek + sculpture.eyes;
    if (role !== 1) {
      f.rod(brass, 0, 0.313, 0, 0.046, 0.059, 0.046);
      for (const d of sides)
        f.sweep(livery[role], [[0, 0.331, 0, 0.014], [d * 0.019, 0.377, -0.071, 0.026],
          [d * 0.031, 0.368, -0.139, 0.029], [d * 0.047, 0.273, -0.227, 0.02],
          [d * 0.037, 0.174, -0.254, 0.003]], 7);
    }
    return f.bake();
  }
  // Each elbow is solved for the authored grip. Turning to follow an
  // off-axis gunner must not pull a wrist through the stock or shield.
  function arm(root, role, d) {
    const p = new Form(), upper = new Form(), lower = new Form(), hand = new Form();
    const face = role === 1 ? hide(0x764630) : role === 2 ? chased(0x7a94a9) : chased(0x56718e);
    // Two sliding lames over the mail sleeve. The rolled top and rim
    // catch the edge light even when the guard has his back to camera.
    p.turn(face, d * 0.012, 0, 0, [[-0.041, 0.105], [0.017, 0.106],
      [0.044, 0.1], [0.067, 0.089], [0.086, 0.069], [0.099, 0.037], [0.103, 0.002]], 1.287, 18);
    p.turn(dark, d * 0.019, 0, 0, [[-0.103, 0.091], [-0.077, 0.101], [-0.026, 0.092]], 1.242, 16);
    for (const [z, radius, offset] of [[-0.039, 0.105, 0.012], [-0.098, 0.096, 0.019]]) {
      p.turn(brass, d * offset, z, 0, [[-0.009, radius - 0.003], [-0.006, radius + 0.003],
        [0, radius + 0.005], [0.006, radius + 0.002], [0.009, radius - 0.004]], 1.289, 18);
      for (const h of [-1, 0, 1])
        p.orb(brass, d * (offset + radius * cos(h)), z + 0.024, radius * 1.27 * sin(h), 0.017, 0.017, 0.017);
    }
    p.sweep(steel, [[-d * 0.061, 0.067, 0, 0.005], [-d * 0.023, 0.097, 0, 0.007],
      [d * 0.018, 0.105, 0, 0.009], [d * 0.075, 0.091, 0, 0.008],
      [d * 0.104, 0.062, 0, 0.006], [d * 0.119, 0.024, 0, 0.005]], 6);
    for (const k of sides)
      p.sweep(brass, [[d * 0.118, 0, k * 0.012, 0.004], [d * 0.105, 0.029, k * 0.051, 0.004],
        [d * 0.081, 0.019, k * 0.096, 0.004], [d * 0.065, 0.002, k * 0.119, 0.003]], 6);
    upper.turn(chains, 0, 0, 0, [[0, 0.061], [0.137, 0.076], [0.231, 0.063], [0.317, 0.054]], 1.068, 14);
    upper.turn(livery[role], 0, 0, 0, [[0.059, 0.073], [0.125, 0.081], [0.14, 0.076], [0.16, 0.08]], 1.083, 14);
    upper.turn(brass, 0, 0, 0, [[0.153, 0.08], [0.166, 0.081]], 1.082, 14);
    upper.orb(dark, 0, 0.303, 0, 0.134, 0.158, 0.146);
    lower.turn(face, 0, 0, 0, [[0, 0.057], [0.056, 0.071], [0.104, 0.072],
      [0.149, 0.067], [0.213, 0.051], [0.276, 0.044]], 1.06, 14);
    for (const [y, r] of [[0.047, 0.071], [0.086, 0.075], [0.232, 0.052]])
      lower.turn(y === 0.086 ? leather : brass, 0, y, 0, [[-0.009, r - 0.002], [0, r + 0.002],
        [0.008, r - 0.002]], 1.069, 16);
    for (let j = 0; j < 4; j++) {
      const a = pi * (j * 0.5 + 0.25);
      lower.sweep(role === 1 ? lining : steel, [[cos(a) * 0.072, 0.098, sin(a) * 0.077, 0.004],
        [cos(a) * 0.068, 0.152, sin(a) * 0.071, 0.005], [cos(a) * 0.051, 0.219, sin(a) * 0.054, 0.002]], 6);
    }
    hand.orb(leather, d * 0.015, 0, -0.022, 0.094, 0.131, 0.114);
    for (let i = 0; i < 4; i++) {
      const y = 0.044 - i * 0.0277, length = 0.039 - Math.max(0, i - 1) * 0.004;
      hand.sweep(leather, [[d * 0.039, y, -0.026, 0.018], [d * 0.047, y, 0.011, 0.017],
        [d * 0.031, y, 0.044, 0.016], [-d * 0.014, y, 0.048, 0.014],
        [-d * length, y, 0.019, 0.013], [-d * length, y, -0.014, 0.009]], 7);
      hand.sweep(blue, [[d * 0.047, y, -0.021, 0.014], [d * 0.057, y, 0.014, 0.014],
        [d * 0.042, y, 0.045, 0.015], [d * 0.009, y, 0.058, 0.01]], 6);
      hand.rock(brass, d * 0.049, y, 0.055, 0.014, 0.014, 0.013);
    }
    hand.sweep(leather, [[-d * 0.009, 0.021, -0.043, 0.027], [-d * 0.04, 0.041, -0.018, 0.023],
      [-d * 0.053, 0.03, 0.012, 0.019], [-d * 0.041, 0.005, 0.028, 0.012]], 8);
    const pad = mount(root, p), bicep = mount(root, upper), cuff = mount(root, lower), glove = mount(root, hand);
    const elbow = V(), line = V(), a = V(), b = V();
    return (shoulder, grip, tool) => {
      const len = max(0.001, line.subVectors(grip, shoulder).length());
      line.multiplyScalar(1 / len);
      // The outward pole keeps the lower arm below a heavy arbalest.
      a.set(d * 0.68, -0.89, -0.813).projectOnPlane(line).normalize();
      const k = (len * len + 0.316 ** 2 - 0.299 ** 2) / (2 * len);
      const h = Math.sqrt(max(0, 0.316 ** 2 - k * k));
      elbow.copy(shoulder).addScaledVector(line, k).addScaledVector(a, h);
      pad.position.copy(shoulder);
      pad.rotation.z = -d * (0.039 + 0.26 * (elbow.y - shoulder.y));
      bicep.position.copy(shoulder);
      bicep.scale.y = b.subVectors(elbow, shoulder).length() / 0.316;
      bicep.quaternion.setFromUnitVectors(up, b.normalize());
      cuff.position.copy(elbow);
      cuff.scale.y = a.subVectors(grip, elbow).length() / 0.299;
      cuff.quaternion.setFromUnitVectors(up, a.normalize());
      glove.position.copy(grip);
      glove.quaternion.copy(tool.quaternion);
      glove.rotateZ(-0.107 * d);
      if (!role) glove.rotateX(pi / 2);
    };
  }
  function shaft(f, z = 0) {
    f.rod(oak, 0, 0, z - 0.311, 0.023, 0.592, 0.023, pi / 2);
    f.rod(brass, 0, 0, z - 0.061, 0.031, 0.081, 0.031, pi / 2);
    f.tip(steel, 0, 0, z - 0.043, 0.064, 0.087, 0.064, pi / 2);
    for (const d of sides)
      f.rock(0xd8d0aa, d * 0.018, 0, z - 0.546, 0.059, 0.013, 0.138, 0, -d * 0.147);
  }
  function crossbow(root) {
    const f = new Form(), arrow = new Form();
    f.sweep(oak, [[0, -0.103, 0.034, 0.038], [0, -0.041, 0.183, 0.047],
      [0, -0.027, 0.505, 0.037], [0, -0.024, 0.785, 0.028]], 8);
    f.rock(steel, 0, -0.037, 0.229, 0.117, 0.105, 0.079);
    f.hoop(brass, 0, -0.092, 0.224, 0.049, 0.008, 0, pi / 2);
    f.box(brass, 0, -0.007, 0.495, 0.088, 0.015, 0.542);
    f.box(dark, 0, 0.001, 0.495, 0.051, 0.018, 0.542);
    f.hoop(dark, 0, -0.016, 0.791, 0.069, 0.014, pi / 2);
    const strings = [];
    for (const d of sides) {
      for (const z of [0.287, 0.446, 0.598, 0.705])
        f.box(brass, d * 0.029, -0.046, z, 0.024, 0.071, 0.021);
      f.sweep(blue, [[0, 0, 0.676, 0.043], [d * 0.184, 0.007, 0.694, 0.034],
        [d * 0.342, 0.012, 0.631, 0.024], [d * 0.455, 0.016, 0.63, 0.013]], 7);
      f.sweep(brass, [[0, 0.044, 0.674, 0.01], [d * 0.193, 0.041, 0.694, 0.009],
        [d * 0.347, 0.034, 0.631, 0.006]], 6);
      f.rock(brass, d * 0.449, 0.018, 0.625, 0.054, 0.057, 0.051);
      const tie = new Form();
      tie.rod(0xe1c189, 0, 0.5, 0, 0.009, 1, 0.009);
      strings.push(mount(f.group, tie, d * 0.455, 0.016, 0.63));
    }
    shaft(arrow, platform.stock);
    const pivot = new T.Group(), muzzle = new T.Object3D();
    root.add(pivot);
    // Offset the trough below the flight axis. The tip in the channel
    // and the first world-space ballistic sample now coincide.
    mount(pivot, f, 0, -0.021, 0);
    const bolt = mount(pivot, arrow, 0, 0, 0);
    pivot.add(muzzle);
    muzzle.position.z = platform.stock;
    root.userData.muzzle = muzzle;
    const line = V(), grips = [pivot, pivot];
    return (u, yaw, kick, right, left) => {
      pivot.rotation.set(-u.pitch - kick * 0.12, yaw, 0, "YXZ");
      const slip = 0.083 * kick;
      pivot.position.set(-sin(yaw) * slip, platform.axle, -cos(yaw) * slip);
      right.set(-0.027, -0.079, 0.179).applyQuaternion(pivot.quaternion).add(pivot.position);
      left.set(0.019, -0.072, 0.451).applyQuaternion(pivot.quaternion).add(pivot.position);
      bolt.scale.setScalar(u.recovery > 0.77 || u.recoil ? 0.0001 : 1);
      for (const cord of strings) {
        line.set(0, 0.016, 0.309 + ease((u.recovery - 0.84) / 1.58) * 0.319).sub(cord.position);
        cord.scale.y = line.length();
        cord.quaternion.setFromUnitVectors(up, line.normalize());
      }
      return grips;
    };
  }
  function handTools(root, role) {
    const f = new Form(), a = new Form(), guard = role === 2;
    f.rod(leather, 0, 0, 0, 0.047, 0.271, 0.047);
    f.rock(brass, 0, -0.154, 0, 0.079, 0.081, 0.074);
    if (guard) {
      f.rod(brass, 0, 0.136, 0, 0.066, 0.071, 0.066);
      f.turn(dark, 0, 0.134, 0, [[-0.013, 0.026], [0.004, 0.041], [0.037, 0.038], [0.047, 0.031]], 0.701, 14);
      const fuller = [[0.161, 0.032], [0.224, 0.034], [0.281, 0.028], [0.687, 0.021], [0.781, 0.018]];
      for (const d of sides) {
        f.sweep(brass, [[0, 0.146, 0, 0.023], [d * 0.054, 0.148, 0, 0.018],
          [d * 0.108, 0.171, 0, 0.013], [d * 0.131, 0.159, 0, 0.009]], 8);
        f.orb(blue, d * 0.129, 0.158, 0, 0.027, 0.032, 0.029);
        for (const k of sides) {
          for (let i = 1; i < fuller.length; i++) {
            const [y, a] = fuller[i - 1], [h, b] = fuller[i];
            const points = [[d * a, y, 0], [d * b, h, 0], [0, h, k * b * 0.531], [0, y, k * a * 0.531]];
            f.face(d * k > 0 ? steel : alloy(0x7092ac), d * k > 0 ? points : points.reverse());
          }
          f.face(steel, [[d * 0.018, 0.781, 0], [0, 0.87, 0], [0, 0.781, k * 0.0095]]);
        }
      }
      f.sweep(dark, [[0, 0.181, 0.017, 0.002], [0, 0.252, 0.016, 0.005],
        [0, 0.658, 0.011, 0.003], [0, 0.734, 0.01, 0.001]], 5);
      leaf(f, edge, brass, [0, 0.139, 0.027], [0, 0.253, 0.017], 0.023);
      a.rod(oak, 0, 0, 0, 0.043, 0.224, 0.043);
      a.box(leather, 0, 0, 0.071, 0.078, 0.205, 0.051);
      const panel = [[-0.527, 0.009, 0.169], [-0.329, 0.201, 0.107], [0.279, 0.289, 0.089], [0.387, 0.018, 0.166]];
      a.sweep(brass, [[0, -0.535, 0.169, 0.006], [0, -0.329, 0.175, 0.011],
        [0, 0.297, 0.175, 0.013], [0, 0.388, 0.166, 0.019]], 7);
      leaf(a, edge, brass, [0, 0.313, 0.18], [0, 0.418, 0.166], 0.037);
      for (const d of sides) {
        for (let i = 1; i < panel.length; i++) {
          const [y, x] = panel[i - 1], [h, w] = panel[i];
          const left = [d * x, y, panel[i - 1][2]], right = [d * w, h, panel[i][2]];
          a.face(lacquer(livery[2]), [[0, y, 0.173], left, right, [0, h, 0.173]]);
          a.beam(brass, left, right, 0.031);
          a.rock(brass, left[0], y, left[2], 0.037, 0.036, 0.038);
          if (i === panel.length - 1) a.rock(brass, right[0], h, right[2], 0.037, 0.037, 0.038);
        }
        a.beam(edge, [0, -0.174, 0.181], [d * 0.17, 0.133, 0.121], 0.029);
        a.beam(edge, [d * 0.17, 0.133, 0.121], [d * 0.079, 0.105, 0.149], 0.026);
        for (let j = 0; j < 5; j++)
          a.rock(brass, d * (0.228 - j * 0.015), 0.19 - 0.107 * j, 0.111 + j * 0.004, 0.016, 0.016, 0.012);
      }
      a.rod(brass, 0, -0.038, 0.181, 0.162, 0.055, 0.162, pi / 2);
      a.rock(blue, 0, -0.038, 0.224, 0.142, 0.146, 0.097);
      a.rock(edge, 0, -0.038, 0.271, 0.043, 0.043, 0.029);
    } else {
      f.rod(oak, 0, 0.203, 0, 0.053, 0.248, 0.053);
      f.rod(brass, 0, 0.246, 0, 0.066, 0.058, 0.066);
      f.box(dark, 0, 0.309, 0, 0.134, 0.116, 0.231);
      f.rod(steel, 0, 0.311, 0.127, 0.171, 0.055, 0.171, pi / 2);
      f.box(brass, 0, 0.316, -0.016, 0.148, 0.127, 0.084);
      f.rod(brass, 0, 0.311, -0.127, 0.15, 0.035, 0.15, pi / 2);
      a.rod(dark, 0, -0.101, 0, 0.042, 0.626, 0.042);
      for (const y of [-0.398, 0.216]) a.rock(brass, 0, y, 0, 0.053, 0.046, 0.063);
      a.sweep(steel, [[0, 0.21, 0, 0.024], [0, 0.298, 0.061, 0.026],
        [0, 0.279, 0.127, 0.023], [0, 0.223, 0.144, 0.004]], 7);
    }
    const sword = mount(root, f), board = mount(root, a), grips = [sword, board];
    return (u, yaw, kick, right, left) => {
      const effort = u.lift;
      right.set(-0.269, rise + 1.003 + (guard ? 0.094 : 0.321) * effort, 0.289 + effort * 0.054);
      left.set(0.271 - 0.103 * effort, rise + 1.043 + (guard ? 0.185 : -0.154) * effort,
        0.307 + effort * 0.09 - kick * 0.068);
      sword.position.copy(right);
      sword.rotation.set(guard ? 0.744 - 0.193 * effort : 0.876 - 1.177 * effort + kick, 0, 0.213);
      board.position.copy(left);
      board.rotation.set((guard ? -0.182 : -0.42) + effort * 0.186 + kick * 0.199, guard ? 0.458 - effort * 0.439 : 0, 0);
      return grips;
    };
  }
  function soldier(u, walking = null) {
    const { role } = u;
    const base = new Form(), joints = walking ? new T.Group() : null;
    boots(base, walking, joints);
    const body = new T.Group(), legs = joints ?? base.bake(), spine = coat(role), head = helmet(role, u.id);
    if (!walking) legs.scale.y = 1 + rise / 0.934;
    spine.scale.set(0.918, 1, 0.965);
    head.scale.setScalar(headScale);
    body.name = "闸卫 · " + M.roles[role].name;
    body.add(legs, spine);
    spine.add(head);
    head.position.set(0, 1.501, 0.008);
    body.userData.head = { head, crown, cheek: head.userData.eyeline, chin };
    const arms = sides.map((d) => arm(body, role, d));
    const pose = role ? handTools(body, role) : crossbow(body);
    const bake = Art.articulate(body, !walking);
    const shoulder = V(), right = V(), left = V();
    body.userData.pose = (t) => {
      const breathing = sin(t * 2.914 + u.id * 3.5);
      const yaw = Math.atan2(sin(u.yaw - pi), cos(u.yaw - pi));
      const kick = u.recoil ? sin(u.recoil / 0.341 * pi) * u.recoil * 2.91 : 0;
      spine.rotation.set(0.021 * u.lift - kick * 0.033, yaw * 0.586, 0);
      spine.position.y = rise + breathing * 0.005;
      head.rotation.set(-u.pitch * 0.537 + breathing * 0.026, yaw * 0.38 + 0.058 * breathing, 0);
      let grips = pose(u, yaw, kick, right, left);
      if (walking) grips = walking.pose(spine, head, grips, right, left);
      for (let i = 0; i < 2; i++) {
        shoulder.set(sides[i] * 0.207, 1.348, 0).applyQuaternion(spine.quaternion).add(spine.position);
        arms[i](shoulder, i ? left : right, grips[i]);
      }
      bake();
    };
    body.userData.pose(0);
    return body;
  }
  function preview(post) {
    const root = new T.Group();
    const guard = soldier({ ...post, yaw: pi, pitch: 0.126, lift: post.role === 2 ? 0.57 : 0.38, recoil: 0, recovery: 0 });
    const deck = new Form();
    for (let i = -3; i <= 3; i++) {
      const depth = Math.sqrt(0.28 - (0.137 * i) ** 2);
      deck.box(tile(0, i % 2 ? 0xbc7852 : 0x976046), i * 0.137, -0.045, 0, 0.133, 0.09, depth * 2);
      for (const d of sides) deck.rod(brass, i * 0.137, 0, d * (depth - 0.099), 0.019, 0.008, 0.019);
    }
    deck.rod(dark, 0, -0.113, 0, 1.091, 0.122, 1.091);
    deck.rod(brass, 0, -0.143, 0, 1.111, 0.026, 1.111);
    const shade = Art.shadow(0.987, 0.893, 0.837);
    shade.position.y = 0.009;
    root.add(guard, deck.bake(), shade);
    root.userData.lens = { x: 0, y: 0.933, z: 0.046, radius: 1.159 };
    return root;
  }
  function log(half) {
    const f = new Form(), { radius } = timber;
    f.rod(tile(0, 0xc47b48), 0, 0, 0, 0.375, half * 2, 0.375, 0, 0, pi / 2);
    for (let i = 0; i < 9; i++) {
      const a = tau * i / 9, y = 0.182 * cos(a), z = 0.182 * sin(a);
      f.beam(i % 3 ? 0x552b16 : 0xefaf68, [-half, y, z], [half, y, z], 0.02, 0.023);
    }
    for (const d of sides) {
      f.rod(oak, d * half, 0, 0, 0.353, 0.013, 0.353, 0, 0, pi / 2);
      f.rod(brass, d * half, 0, 0, 0.092, 0.046, 0.092, 0, 0, pi / 2);
      for (const x of [d * half * 0.326, d * (half - 0.106)]) {
        f.rod(dark, x, 0, 0, radius * 2, 0.107, radius * 2, 0, 0, pi / 2);
        f.rod(brass, x, 0, 0, radius * 2.02, 0.036, radius * 2.02, 0, 0, pi / 2);
        for (let j = 0; j < 6; j++) {
          const a = pi * j / 3;
          f.rock(steel, x, 0.206 * cos(a), 0.206 * sin(a), 0.028, 0.032, 0.032);
        }
      }
    }
    return f.bake();
  }
  function shot(p) {
    const f = new Form();
    if (!p.log) {
      shaft(f);
      f.sweep(lit(0xfde296), [[0, 0, -1.28, 0.001], [0, 0, -0.22, 0.014], [0, 0, -0.071, 0.006]], 6);
    }
    const mesh = p.log ? log(p.u.half) : f.bake();
    mesh.name = p.log ? "铁箍滚木" : "弩卫短矢";
    mesh.userData.advance = () => {
      const point = M.at(p);
      mesh.position.set(point.x, point.y, point.z);
      if (p.log) {
        mesh.rotation.x = (point.z - p.sz) / timber.radius;
        mesh.scale.setScalar(0.001 + 0.999 * ease((p.life - p.age) / 0.147));
      } else {
        const rise = p.vy - M.gravity * p.age;
        mesh.rotation.set(-Math.atan2(rise, Math.hypot(p.vx, p.vz)), Math.atan2(p.vx, p.vz), 7 * p.age, "YXZ");
      }
    };
    mesh.userData.advance();
    return mesh;
  }
  function platformBeam(f, u, x, z) {
    const timber = tile(0, 0xab7149);
    const floor = platform.y;
    // Vertical supports stay inside the existing gate footprint. The
    // deck rests on two projecting corbels high above a passing hero.
    for (const d of sides) {
      const bx = u.d * (1.19 + d * 0.123);
      f.box(timber, bx, 1.397, z + 0.239, 0.139, 1.671, 0.181);
      f.beam(timber, [bx, 1.482, z + 0.239], [x + u.d * 0.287, 2.196, z + d * 0.289], 0.114);
      f.box(dark, bx, 1.646, z + 0.239, 0.152, 0.082, 0.207);
      f.box(timber, x, floor - 0.167, z + d * 0.321, 1.074, 0.137, 0.166);
      f.rock(brass, x + u.d * 0.541, floor - 0.163, z + d * 0.321, 0.049, 0.083, 0.066);
    }
    for (let j = -2; j <= 2; j++) {
      const dx = x + j * 0.19;
      f.box(timber, dx, floor - 0.044, z, 0.183, 0.087, 0.972);
      for (const d of sides) f.rod(brass, dx, floor, z + d * 0.306, 0.032, 0.006, 0.032);
    }
    const lip = x + u.d * 0.439;
    for (const d of sides) {
      const h = z + d * 0.436;
      f.box(timber, lip, floor + 0.247, h, 0.081, 0.692, 0.082);
      for (const y of [0.067, 0.452]) {
        f.box(dark, lip, floor + y, h, 0.108, 0.093, 0.11);
        f.orb(brass, lip + u.d * 0.051, floor + y, h, 0.029, 0.04, 0.035);
        f.orb(brass, lip, floor + y, h - 0.054, 0.033, 0.035, 0.02);
      }
      f.turn(brass, lip, floor + 0.574, h, [[-0.021, 0.056], [0, 0.061], [0.027, 0.054],
        [0.041, 0.036], [0.067, 0.024], [0.084, 0.001]], 1, 12);
      f.beam(timber, [lip, floor + 0.076, h], [lip, floor + 0.439, z + d * 0.178], 0.043);
      f.box(dark, x + d * 0.416, floor - 0.011, z - 0.445, 0.084, 0.232, 0.084);
      f.orb(brass, x + d * 0.416, floor + 0.033, z - 0.493, 0.039, 0.041, 0.029);
    }
    f.box(timber, lip, floor + 0.487, z, 0.097, 0.099, 0.967);
    f.box(dark, x, floor + 0.018, z - 0.443, 0.963, 0.126, 0.077);
    f.box(brass, x, floor + 0.076, z - 0.445, 0.965, 0.012, 0.081);
    // Thick dyed leather over a timber rail. A fluted heraldic drop
    // makes the post readable from the opposite end of the causeway.
    const tab = [x, floor - 0.403, z - 0.517];
    for (const d of sides) {
      const h = [x + d * 0.338, floor + 0.046, z - 0.492];
      const bottom = [h[0], floor - 0.272, z - 0.523];
      const center = [x, floor + 0.046, z - 0.518];
      f.face(livery[u.role], [tab, center, h, bottom]);
      f.beam(brass, h, bottom, 0.023);
      f.beam(brass, bottom, tab, 0.023);
      f.beam(brass, center, h, 0.018);
      for (let k = 0; k < 3; k++)
        f.rock(brass, x + d * 0.279, floor - 0.029 - k * 0.096, z - 0.515 - k * 0.008, 0.032, 0.031, 0.03);
      f.sweep(brass, [[x + d * 0.197, floor - 0.022, z - 0.523, 0.007],
        [x + d * 0.114, floor - 0.099, z - 0.538, 0.012],
        [x + d * 0.193, floor - 0.233, z - 0.535, 0.006]], 5);
    }
    f.rod(dark, x, floor - 0.137, z - 0.523, 0.214, 0.046, 0.214, pi / 2);
    f.hoop(brass, x, floor - 0.137, z - 0.55, 0.098, 0.012);
    f.rock(brass, x, floor - 0.137, z - 0.573, 0.145, 0.247, 0.063);
    f.rock(lit([0x87fbd8, 0xffae59, 0x81beff][u.role]), x, floor - 0.137, z - 0.592, 0.083, 0.146, 0.043);
  }
  // A backed shutter distributes the impulse over the two iron
  // straps rather than raising a second collider in front of the hero.
  function brace(root, setback) {
    const f = new Form();
    for (let i = -3; i <= 3; i++) {
      f.box(blue, 0.301 * i, 0.68, 0, 0.261, 1.228, 0.061);
      f.box(steel, 0.301 * i, 1.211, 0, 0.274, 0.061, 0.092);
      for (const y of [0.23, 0.984]) f.rock(brass, 0.301 * i, y, -0.076, 0.043, 0.041, 0.057);
    }
    for (const y of [0.23, 0.984]) f.box(brass, 0, y, -0.044, 2.144, 0.077, 0.038);
    for (const d of sides) f.beam(steel, [d * 0.921, 0.977, -0.05], [0, 0.253, -0.05], 0.056);
    f.rock(brass, 0, 0.571, -0.109, 0.422, 0.382, 0.176);
    f.rock(lit(0x89dfff), 0, 0.571, -0.171, 0.172, 0.297, 0.128);
    return mount(root, f, 0, 0, -setback - 0.154);
  }
  // The signal travels from the mast to two free tails. Each horizontal
  // seam has a fixed length. Integrate the tangent of the cloth from
  // that pinned seam so gusts cannot stretch the fabric like rubber.
  function pennant(pole, u) {
    const fabric = new Form(), rows = 12, columns = 17, width = 0.789;
    const pattern = (i, j) => {
      const edge = Math.abs(j / rows - 0.5) * 2;
      const cut = 0.577 + 0.423 * edge;
      // Follow the diagonal of the pointing stripe with the weave.
      // A colour change on square cells would leave a staircase.
      const band = 0.221 + 0.332 * edge;
      const s = i <= 2 ? i * 0.041
        : i < 9 ? 0.082 + (band - 0.104) * (i - 2) / 7
        : i <= 12 ? band - 0.022 + (i - 9) * 0.024
        : i < 15 ? band + 0.05 + (cut - 0.102 - band) * (i - 12) / 3
        : cut - 0.026 * (columns - i);
      return [u.d * width * s, 0.212 + 0.513 * j / rows, 0];
    };
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const y = min(j, rows - j - 1);
        const gold = i === 0 || y === 0 || i === 10 || i === 11 || i === 15;
        const hue = gold ? 0xecbd65 : i === 1 || y === 1 || i === 9 ? 0x722015 : 0xb12519;
        const points = [pattern(i, j), pattern(i + 1, j), pattern(i + 1, j + 1), pattern(i, j + 1)];
        fabric.face(hue, u.d > 0 ? points : points.reverse());
      }
    }
    const flag = mount(pole, fabric), geom = flag.children[0].geometry;
    const position = geom.attributes.position, ref = position.array.slice();
    position.setUsage(T.DynamicDrawUsage);
    geom.attributes.normal.setUsage(T.DynamicDrawUsage);
    geom.boundingSphere = new T.Sphere(V(0, 0.47, 0), 1);
    const n = 32, xs = new Float32Array(n + 1), zs = new Float32Array(n + 1);
    flag.userData.wave = (t) => {
      const turn = t * 8.38 + u.id * 0.83;
      const gust = 0.648 + 0.102 * sin(t * 4.234);
      for (let i = 1; i <= n; i++) {
        const a = 0.215 + gust * sin((i * 9.9) / n - turn);
        xs[i] = xs[i - 1] + width / n * cos(a);
        zs[i] = zs[i - 1] + width / n * sin(a);
      }
      for (let k = 0; k < position.count; k++) {
        const y = ref[k * 3 + 1], r = min(1, Math.abs(ref[k * 3]) / width);
        const a = r * n, j = min(n - 1, Math.floor(a));
        const bend = (0.46 - y) * r * 0.481 * sin(6.842 * r - turn);
        position.setXYZ(k,
          u.d * (xs[j] + (xs[j + 1] - xs[j]) * (a - j)),
          y - 0.072 * r * r + 0.031 * r * sin(r * 5.64 - turn * 0.773),
          zs[j] + (zs[j + 1] - zs[j]) * (a - j) + bend);
      }
      position.needsUpdate = true;
      geom.computeVertexNormals();
    };
    return flag;
  }
  function install(root, lane, setback) {
    if (!lane?.crew.length) return null;
    const base = new Form();
    const keeper = lane.crew.some((u) => u.role === 2) ? brace(root, setback) : null;
    const posts = lane.crew.map((u) => {
      const body = soldier(u), dx = u.x - lane.gate.x, z = platform.z - setback;
      platformBeam(base, u, dx, z);
      body.position.set(dx, platform.y, z);
      body.rotation.y = pi;
      root.add(body);
      let timberRack = null;
      if (u.role === 1) {
        timberRack = log(u.half);
        timberRack.position.set(u.timberX - lane.gate.x, timber.y, timber.z - setback);
        root.add(timberRack);
        for (const d of sides) {
          const x = timberRack.position.x + d * (u.half - 0.106);
          base.beam(dark, [x, 1.311, -setback - 0.083], [x, 1.676, timberRack.position.z - 0.139], 0.087);
          base.box(brass, x, 1.628, timberRack.position.z, 0.117, 0.067, 0.411);
        }
      }
      const standard = new Form();
      standard.rod(oak, 0, 0.026, 0, 0.051, 1.573, 0.051);
      standard.turn(brass, 0, 0, 0, [[0.709, 0.031], [0.762, 0.031], [0.769, 0.049],
        [0.781, 0.052], [0.798, 0.034], [0.823, 0.019]], 1, 12);
      leaf(standard, edge, brass, [0, 0.803, 0], [0, 1.035, 0], 0.057, null, 0.379);
      for (const y of [-0.193, 0.231, 0.458, 0.693])
        standard.rod(brass, 0, y, 0, 0.063, 0.043, 0.063);
      const pole = mount(root, standard, dx + u.d * 0.438, platform.y + 0.791, z + 0.447);
      const flag = pennant(pole, u);
      return { u, body, flag, timberRack };
    });
    root.add(base.bake());
    const update = (t) => {
      let raised = 0, kick = 0;
      for (const { u, body, flag, timberRack } of posts) {
        body.userData.pose(t);
        flag.visible = lane.flag > 0;
        if (flag.visible) flag.userData.wave(t);
        if (timberRack) {
          timberRack.visible = u.recovery < 0.716 && !u.recoil;
          timberRack.position.y = timber.y - 0.337 * ease(u.recovery / 0.716);
        }
        if (u.role === 2) {
          raised = max(raised, u.lift);
          kick = max(kick, u.recoil);
        }
      }
      if (keeper) {
        keeper.visible = !!raised;
        keeper.position.y = -1.298 * (1 - ease(raised));
        keeper.rotation.x = kick * 0.163 * sin(24 * kick);
      }
    };
    update(0);
    return update;
  }
  return { preview, install, shot, shaft, soldier };
})();
