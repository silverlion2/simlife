"use strict";
// The five collision circles in FrostBoardPath are the sole source of
// mounting coordinates. Low fittings stay in the cached ship. The upper
// mast, flag and trunnions can move in the live pass above the deck.
(() => {
  const B = Art.boarding,
    D = FrostBoardPath,
    S = FrostBoardSteel;
  const { T, Form, alloy, horn, lit } = Art;
  const { V, ease, joint, pin, seam, sides } = B;
  const { lead, ink, band, frost, steel, brass, gold, leaf, teal, rope, oak, tar } = B.val;
  const { min, max, atan2, cos, sin, PI } = Math,
    tau = PI * 2;
  const { mix } = S;
  const twine = horn(0xb28450),
    tallow = horn(0xd9ad73),
    soot = horn(0x31221f),
    worn = horn(0x754631);
  const green = alloy(0x28565c),
    rim = alloy(0x5f7181),
    salt = 0xb6c9ca;
  function hoop(f, c, y, r, h, n = 22) {
    f.turn(
      c,
      0,
      y,
      0,
      [
        [-h * 0.5, r - 0.02],
        [-h * 0.271, r],
        [h * 0.291, r],
        [h * 0.5, r - 0.019],
      ],
      1,
      n,
    );
  }
  function bolt(f, c, x, y, z, r = 0.027, h = 0.038) {
    f.turn(
      c,
      x,
      y,
      z,
      [
        [0, r],
        [h * 0.641, r],
        [h, r * 0.73],
        [h + 0.002, 0],
      ],
      1,
      6,
    );
  }
  function studs(f, c, y, r, n, shift = 0, w = 0.024) {
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n + shift;
      bolt(f, c, r * sin(a), y, r * cos(a), w);
    }
  }
  function lash(f, x, y, z, r, loops, width, c = rope, shift = 0) {
    const strands = [];
    const N = 21;
    for (let j = 0; j <= N * loops; j++) {
      const a = (tau * j) / N + shift;
      const size = r + 0.002 * sin(5 * a);
      strands.push([x + sin(a) * size, y + (j * width) / N, z + cos(a) * size, width * 0.532]);
    }
    f.sweep(c, strands, 7);
  }
  function ice(f, x, y, z, w, d, n = 3) {
    for (let i = 0; i < n; i++) {
      const h = 0.013 + 0.023 * (0.5 + 0.5 * cos(i * 9.157 + x));
      f.rock(
        i % 2 ? salt : 0xe6e6db,
        x + w * (i / n - 0.5),
        y + h * 0.283,
        z + 0.019 * sin(i * 4.167),
        w * 0.569,
        h,
        d,
        -0.06,
        0.342 * i,
        -0.074,
      );
    }
  }
  function plinth(f, post) {
    const r = post.r;
    f.turn(
      ink,
      0,
      0.066,
      0,
      [
        [-0.066, 0.01],
        [-0.063, r - 0.012],
        [-0.023, r],
        [0.025, r - 0.014],
        [0.045, r - 0.027],
        [0.053, r - 0.042],
        [0.053, 0.013],
      ],
      1,
      24,
    );
    hoop(f, teal, 0.073, r - 0.009, 0.054, 24);
    hoop(f, brass, 0.122, r - 0.063, 0.046);
    f.rod(post.i < 3 ? worn : lead, 0, 0.137, 0, r * 1.86, 0.072, r * 1.86);
    studs(f, brass, 0.172, r - 0.093, 10, 0.167);
    f.hoop(rim, 0, 0.169, 0, r - 0.138, 0.013, PI / 2, 0, 0, 21);
  }
  function anchorPost(f) {
    // Scarf joints bound with tarred rope. Flat cut grain closes the
    // lower cylinder when the camera has to hide the rising timber.
    f.turn(
      oak,
      0,
      0,
      0,
      [
        [0.147, 0.431],
        [0.99, 0.389],
        [1.326, 0.369],
        [1.332, 0],
      ],
      1,
      16,
    );
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12;
      f.beam(
        j % 3 === 0 ? worn : tar,
        [0.416 * sin(a), 0.199, 0.416 * cos(a)],
        [0.382 * sin(a), 1.279, 0.382 * cos(a)],
        0.012,
        0.012,
      );
    }
    for (const y of [0.246, 0.69, 1.201]) {
      const r = 0.461 - 0.042 * y;
      hoop(f, lead, y, r, 0.122);
      f.hoop(gold, 0, y + 0.041, 0, r, 0.008, PI / 2, 0, 0, 22);
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9;
        f.rock(brass, r * sin(a), y - 0.011, r * cos(a), 0.046, 0.052, 0.046);
      }
    }
    lash(f, 0, 0.791, 0, 0.422, 5, 0.066, rope);
    seam(f, twine, 0.035, [0.149, 0.762, 0.397], [0.084, 0.94, 0.442], [0.041, 1.127, 0.416]);
    for (const d of sides) {
      f.box(lead, d * 0.427, 0.467, 0.041, 0.084, 0.31, 0.104, 0.13);
      f.hoop(brass, d * 0.474, 0.439, 0.021, 0.088, 0.023, 0.187, 0.91 * d, 0, 15);
    }
    f.hoop(tar, 0, 1.329, 0, 0.197, 0.009, PI / 2, 0, 0, 16);
    ice(f, -0.206, 0.185, 0.394, 0.331, 0.146);
  }
  function mast() {
    const f = new Form();
    const notch = [
      5.922, 6.329, 6.033, 6.484, 6.307, 6.251, 5.876, 6.223, 6.73, 6.411, 6.324, 6.543, 6.122, 6.196, 5.908,
      6.288,
    ];
    const bark = [0x613c30, 0x794631, 0x644232, 0x784f38];
    const point = (j, y, scale = 1) => {
      const a = (tau * j) / notch.length,
        r = (0.393 - y * 0.035) * scale;
      return [r * sin(a), y, r * cos(a)];
    };
    for (let j = 0; j < notch.length; j++) {
      const k = (j + 1) % notch.length,
        y = notch[j],
        h = notch[k],
        a = point(j, y),
        b = point(k, h);
      f.face(horn(bark[j % 4]), [point(j, 1.227), point(k, 1.227), point(k, 5.491), point(j, 5.491)]);
      f.face(soot, [point(j, 5.491), point(k, 5.491), b, a]);
      f.face(j % 3 ? worn : tar, [a, b, point(k, 5.891, 0.497), point(j, 5.891, 0.497)]);
      f.face(soot, [point(j, 5.891, 0.497), point(k, 5.891, 0.497), [0, 5.671, 0]]);
      const u = point(j, 1.321);
      f.sweep(
        j % 2 ? tar : worn,
        [
          [...u, 0.013],
          [...point(j, 3.389), 0.012],
          [...point(j, 5.872), 0.006],
        ],
        5,
      );
    }
    for (const y of [1.457, 2.029, 3.563, 4.445, 5.451]) {
      const r = 0.418 - y * 0.035;
      hoop(f, lead, y, r, 0.113);
      f.hoop(y === 2.029 ? gold : brass, 0, y + 0.058, 0, r - 0.008, 0.011, PI / 2, 0, 0, 23);
      hoop(f, teal, y - 0.041, r + 0.007, 0.029);
    }
    lash(f, 0, 2.174, 0, 0.346, 6, 0.049, twine, 0.24);
    lash(f, 0, 4.263, 0, 0.262, 3, 0.044, tallow, 0.17);
    // A stowed yard and the remaining block and tackle. Its rigging
    // ends aloft, never across the playable route behind the post.
    f.beam(soot, [-1.629, 4.803, 0.19], [1.41, 4.681, 0.221], 0.206, 0.192, true);
    f.beam(worn, [-1.587, 4.842, 0.217], [1.387, 4.718, 0.245], 0.17, 0.161, true);
    for (const d of sides) {
      const x = d < 0 ? -1.494 : 1.291;
      f.hoop(brass, x, 4.808 - x * 0.059, 0.221, 0.111, 0.018, 0, PI / 2, 0, 13);
      seam(f, tar, 0.021, [x, 4.759 - x * 0.05, 0.203], [x * 0.613, 5.148, 0.14], [d * 0.162, 5.681, 0.063]);
      seam(
        f,
        rope,
        0.012,
        [x, 4.819 - x * 0.06, 0.211],
        [x * 0.521, 5.228, 0.142],
        [d * 0.111, 5.611, 0.157],
      );
      const z = d < 0 ? 0.32 : 0.228;
      const X = x * 0.742,
        h = 4.368 + d * 0.08;
      f.hoop(lead, X, h, z, 0.132, 0.036, 0.014, d * 0.256, 0.031, 16);
      f.rod(brass, X, h, z, 0.209, 0.125, 0.209, PI / 2, 0.255 * d, 0);
      pin(f, lead, X, h, z + 0.07, 0.047, 0.042);
      seam(
        f,
        twine,
        0.023,
        [X - 0.018, 4.777, z],
        [X - 0.122, h + 0.079, z],
        [X - 0.128, h - 0.097, z],
        [X, h - 0.168, z],
        [X + 0.116, h - 0.102, z],
        [X + 0.129, h + 0.092, z],
        [X + 0.019, 4.774, z],
      );
    }
    for (let j = 0; j < 5; j++) {
      const x = -1.373 + j * 0.534;
      ice(f, x, 4.905 - x * 0.047, 0.24, 0.33, 0.116);
      const l = 0.061 + (sin(j * 9.84) + 1) * 0.137;
      f.sweep(
        frost,
        [
          [x, 4.887 - x * 0.045, 0.312, 0.026],
          [x + 0.025, 4.862 - x * 0.045 - l, 0.329, 0.002],
        ],
        6,
      );
    }
    // Remnants of the old pennant on the broken side of the spar.
    f.face(0x872739, [
      [0.086, 5.214, 0.119],
      [0.971, 5.042, 0.128],
      [0.761, 5.304, 0.189],
      [0.141, 5.419, 0.191],
    ]);
    f.face(0x4e1c2c, [
      [0.786, 5.311, 0.193],
      [1.108, 5.263, 0.327],
      [0.905, 5.107, 0.231],
    ]);
    seam(f, brass, 0.013, [0.139, 5.422, 0.197], [0.782, 5.317, 0.197], [1.107, 5.265, 0.332]);
    seam(f, twine, 0.018, [0.19, 1.421, 0.199], [0.37, 4.463, 0.093], [0.353, 5.367, 0.14]);
    const o = f.bake();
    o.name = "断帆桅";
    o.position.set(D.posts[0].x, 0, D.posts[0].z);
    o.userData.champion = true;
    Art.articulate(o, false, { local: true, bounds: new T.Sphere(V(0, 4, 0), 4.311) })();
    return o;
  }
  function capstan(f, d) {
    // Narrow-waisted drum with oak whelps and a crown of pawls.
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [0.163, 0.547],
        [0.193, 0.548],
        [0.254, 0.557],
        [0.369, 0.532],
        [0.468, 0.423],
        [0.5, 0.358],
        [0.91, 0.344],
        [1.023, 0.386],
        [1.14, 0.505],
        [1.219, 0.584],
        [1.257, 0.584],
        [1.289, 0.561],
        [1.297, 0.429],
        [1.307, 0.266],
        [1.311, 0],
      ],
      1,
      27,
    );
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      const pos = (r, y) => [r * sin(a), y, r * cos(a)];
      f.box(i % 3 ? worn : oak, ...pos(0.473, 0.382), 0.151, 0.279, 0.091, 0, a);
      f.box(i % 2 ? teal : brass, ...pos(0.443, 1.063), 0.111, 0.146, 0.091, 0, a);
      f.box(i % 2 ? steel : lead, ...pos(0.545, 0.208), 0.097, 0.091, 0.085, 0, a);
    }
    f.hoop(gold, 0, 0.234, 0, 0.537, 0.012, PI / 2, 0, 0, 26);
    f.hoop(teal, 0, 0.481, 0, 0.426, 0.025, PI / 2, 0, 0, 22);
    lash(f, 0, 0.543, 0, 0.409, 6, 0.068, twine, 0.678 * d);
    // The free end drops from the last wrap and is tucked into a cleat.
    f.sweep(
      tallow,
      [
        [0.241 * d, 0.936, 0.349, 0.034],
        [0.189 * d, 0.859, 0.393, 0.035],
        [0.039 * d, 0.669, 0.471, 0.035],
        [-0.061 * d, 0.511, 0.458, 0.034],
        [-0.041 * d, 0.406, 0.517, 0.035],
        [0.017 * d, 0.323, 0.539, 0.036],
        [0.252 * d, 0.341, 0.473, 0.025],
      ],
      7,
    );
    f.box(brass, 0, 0.356, 0.545, 0.262, 0.041, 0.041, 0.174, 0, 0.04);
    for (const k of sides) f.box(lead, k * 0.102, 0.36, 0.537, 0.037, 0.119, 0.084, 0.208, 0, 0.181 * k);
    hoop(f, brass, 1.207, 0.598, 0.068);
    hoop(f, teal, 1.278, 0.564, 0.047);
    studs(f, brass, 1.306, 0.47, 12, 0, 0.023);
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6,
        point = (r, y) => [r * sin(a), y, r * cos(a)];
      f.box(ink, ...point(0.483, 1.297), 0.123, 0.059, 0.188, 0, a);
      f.box(band, ...point(0.533, 1.326), 0.082, 0.036, 0.148, -0.094, a);
      f.box(brass, ...point(0.393, 1.328), 0.121, 0.034, 0.088, 0.081, a);
    }
    f.turn(
      leaf,
      0,
      1.317,
      0,
      [
        [0, 0.318],
        [0.017, 0.33],
        [0.042, 0.293],
        [0.051, 0.256],
        [0.052, 0],
      ],
      1,
      23,
    );
    f.hoop(gold, 0, 1.368, 0, 0.244, 0.01, PI / 2, 0, 0, 21);
    f.rod(ink, 0, 1.371, 0, 0.371, 0.013, 0.372);
    for (let j = 0; j < 4; j++) {
      const a = (tau * j) / 4 + 0.381 * d;
      const p = (u, r) => [r * sin(u), 1.382, r * cos(u)];
      f.face(j % 2 ? brass : gold, [p(a - PI / 4, 0.032), p(a, 0.161), p(a + PI / 4, 0.033)]);
    }
    bolt(f, teal, 0, 1.369, 0, 0.059, 0.021);
    ice(f, -0.069, 0.19, -0.493, 0.562, 0.116);
  }
  function bed(f, d) {
    // Pinion teeth are visible between two layers of the bearing.
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [0.163, 0.559],
        [0.299, 0.528],
        [0.372, 0.446],
        [0.498, 0.316],
        [0.542, 0.326],
        [0.605, 0.452],
        [0.66, 0.457],
        [0.679, 0],
      ],
      1,
      20,
    );
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      f.box(i % 2 ? steel : brass, 0.521 * sin(a), 0.251, 0.521 * cos(a), 0.085, 0.112, 0.094, 0, a);
    }
    hoop(f, brass, 0.178, 0.564, 0.053);
    hoop(f, teal, 0.348, 0.482, 0.053);
    hoop(f, band, 0.557, 0.421, 0.088);
    hoop(f, brass, 0.633, 0.486, 0.062);
    studs(f, lead, 0.682, 0.374, 9, d * 0.239, 0.036);
    ice(f, d * 0.472, 0.173, 0.373, 0.167, 0.146, 2);
  }
  function fittings() {
    const root = new T.Group();
    root.name = "桅座与锚机";
    for (const p of D.posts) {
      const f = new Form();
      plinth(f, p);
      if (!p.i) anchorPost(f);
      else if (p.i < 3) capstan(f, Math.sign(p.x));
      else bed(f, Math.sign(p.x));
      joint(root, ["桅座", "左绞盘", "右绞盘", "右旋炮床", "左旋炮床"][p.i], p.x, 0, p.z, f);
    }
    root.userData.champion = true;
    Art.articulate(root, false, { local: true, bounds: new T.Sphere(V(), 9.54) })();
    for (const p of D.posts) {
      const w = p.r * 3.23;
      const shadow = Art.shadow(w, w, 0.911);
      shadow.position.set(p.x, 0.042, p.z);
      shadow.raycast = () => {};
      root.add(shadow);
    }
    return root;
  }
  function cheek(f, d) {
    const x = 0.34 * d;
    const edge = [
      [0.739, -0.412],
      [0.841, -0.469],
      [1.157, -0.266],
      [1.274, -0.197],
      [1.272, 0.089],
      [1.043, 0.246],
      [0.846, 0.367],
      [0.74, 0.314],
    ];
    const at = (u, [y, z]) => [x + u * d, y, z];
    const center = at(0.042, [0.976, -0.033]);
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length;
      const a = at(0.041, edge[i]),
        b = at(0.041, edge[j]),
        c = at(-0.048, edge[i]),
        e = at(-0.048, edge[j]);
      f.face(i % 3 === 0 ? leaf : worn, [a, b, center]);
      f.face(tar, [c, e, at(-0.048, [0.957, -0.038])]);
      f.face(i < 4 ? brass : lead, [a, b, e, c]);
    }
    f.box(lead, x, 0.854, -0.038, 0.131, 0.101, 0.581, -0.012);
    f.box(leaf, x + d * 0.049, 0.98, -0.092, 0.049, 0.383, 0.122, -0.15);
    f.box(brass, x, 0.96, 0.176, 0.131, 0.049, 0.236, -0.949);
    f.hoop(lead, d * 0.404, 1.118, -0.099, 0.133, 0.031, 0.021, PI / 2, 0, 17);
    f.rod(teal, d * 0.423, 1.123, -0.088, 0.236, 0.061, 0.235, 0, 0, PI / 2);
    f.rod(brass, d * 0.459, 1.124, -0.088, 0.113, 0.039, 0.114, 0, 0, PI / 2);
    f.rod(ink, d * 0.482, 1.121, -0.088, 0.052, 0.019, 0.047, 0, 0, PI / 2);
  }
  function swivel() {
    const f = new Form();
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [0.649, 0.386],
        [0.694, 0.409],
        [0.735, 0.418],
        [0.766, 0.327],
        [0.774, 0],
      ],
      1,
      18,
    );
    hoop(f, brass, 0.725, 0.427, 0.036, 21);
    for (const d of sides) cheek(f, d);
    // Rear hand wheel for traversing the gun.
    f.box(lead, 0, 0.799, -0.404, 0.337, 0.104, 0.161);
    f.rod(steel, 0, 0.808, -0.499, 0.084, 0.237, 0.086, PI / 2);
    f.hoop(brass, 0, 0.812, -0.608, 0.129, 0.021, 0, 0, 0, 16);
    for (let j = 0; j < 4; j++)
      f.beam(
        lead,
        [0, 0.812, -0.609],
        [0.132 * cos((j * PI) / 2), 0.811 + 0.132 * sin((j * PI) / 2), -0.609],
        0.022,
        0.018,
      );
    f.rod(oak, 0, 0.931, -0.635, 0.048, 0.087, 0.048, PI / 2);
    return f;
  }
  function barrel() {
    const f = new Form();
    // Trunnion sits on the bearing. The final barrel ring and recessed
    // dark bore share the solver's exact muzzle length and launch axis.
    const m = S.muzzle;
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [-0.635, 0.054],
        [-0.606, 0.181],
        [-0.533, 0.245],
        [-0.477, 0.278],
        [-0.273, 0.279],
        [-0.208, 0.262],
        [0.202, 0.245],
        [0.552, 0.224],
        [0.947, 0.214],
        [1.037, 0.235],
        [1.062, 0.265],
        [m - 0.032, 0.263],
        [m, 0.253],
        [m, 0.212],
      ],
      1,
      24,
      PI / 2,
    );
    f.turn(
      ink,
      0,
      0,
      0,
      [
        [m, 0.212],
        [m - 0.037, 0.199],
        [m - 0.231, 0.188],
        [m - 0.247, 0],
      ],
      1,
      22,
      PI / 2,
    );
    f.turn(
      leaf,
      0,
      0,
      0,
      [
        [-0.568, 0.196],
        [-0.552, 0.229],
        [-0.486, 0.283],
        [-0.47, 0.289],
      ],
      1,
      22,
      PI / 2,
    );
    f.rod(brass, 0, 0, -0.637, 0.142, 0.149, 0.141, PI / 2);
    f.orb(lead, 0, 0, -0.72, 0.209, 0.207, 0.179);
    for (const [z, r, w] of [
      [-0.423, 0.289, 0.076],
      [-0.241, 0.279, 0.033],
      [0.193, 0.256, 0.091],
      [0.371, 0.246, 0.042],
      [0.877, 0.232, 0.037],
      [0.968, 0.228, 0.036],
      [1.07, 0.272, 0.041],
    ]) {
      f.turn(
        z > 0.4 ? brass : teal,
        0,
        0,
        z,
        [
          [-w * 0.51, r - 0.011],
          [-w * 0.297, r],
          [w * 0.347, r],
          [w * 0.5, r - 0.009],
        ],
        1,
        23,
        PI / 2,
      );
      f.hoop(z < 0.8 ? brass : gold, 0, 0, z + w * 0.416, r - 0.004, 0.008, 0, 0, 0, 20);
    }
    f.hoop(gold, 0, 0, m - 0.004, 0.238, 0.009, 0, 0, 0, 22);
    for (const d of sides) {
      f.rod(green, d * 0.275, -0.019, -0.119, 0.19, 0.217, 0.19, 0, 0, PI / 2);
      f.sweep(
        leaf,
        [
          [d * 0.188, 0.142, 0.234, 0.027],
          [d * 0.147, 0.173, 0.462, 0.024],
          [d * 0.11, 0.184, 0.693, 0.021],
          [d * 0.021, 0.217, 0.866, 0.017],
        ],
        6,
      );
      f.sweep(
        brass,
        [
          [d * 0.083, 0.218, 0.325, 0.019],
          [d * 0.014, 0.233, 0.389, 0.021],
          [d * 0.068, 0.216, 0.485, 0.011],
        ],
        6,
      );
    }
    f.rod(lead, 0, 0.26, -0.339, 0.168, 0.12, 0.169);
    f.rod(brass, 0, 0.328, -0.339, 0.139, 0.056, 0.136);
    f.rod(ink, 0, 0.354, -0.339, 0.074, 0.024, 0.073);
    f.sweep(
      twine,
      [
        [0, 0.367, -0.339, 0.019],
        [-0.051, 0.396, -0.357, 0.019],
        [-0.187, 0.369, -0.369, 0.018],
        [-0.239, 0.373, -0.419, 0.016],
      ],
      7,
    );
    f.box(leaf, 0, 0.223, 0.971, 0.049, 0.074, 0.081);
    return f;
  }
  function swivelGun(parent, gun) {
    const root = joint(parent, "霜膛炮", gun.post.x, 0, gun.post.z, swivel());
    root.userData.champion = true;
    const tube = joint(root, "旋膛", 0, S.muzzleY, 0, barrel());
    const seed = new Form();
    seed.rock(lit(0xffc357), 0, 0, 0, 0.093, 0.057, 0.063, 0.42);
    seed.rock(lit(0xfff7ac), 0, 0.023, 0.014, 0.047, 0.054, 0.041, 0.67);
    const spark = joint(tube, "火捻", -0.239, 0.375, -0.418, seed);
    const bake = Art.articulate(root, false, { local: true, bounds: new T.Sphere(V(0, 1, 0), 2.006) });
    const glow = Art.halo(0xf98b28, 0.557, 0.794);
    spark.add(glow);
    let oldTilt = 0.033,
      stamp = "";
    return {
      root,
      tube,
      gun,
      update(g, t) {
        const { angle, heat, smoke, post } = gun;
        const rival = g.boarding.gunner;
        const q = FrostBoarding.read(rival)?.a;
        const firing = smoke > 0;
        let tilt = 0.037;
        if (heat > 0.001 && q?.post === post) {
          const p = S.shot(post, angle, q.mark);
          tilt = atan2(p.vy, S.ballSpeed);
          oldTilt = tilt;
        } else if (firing) {
          const ball = g.boarding.rounds.find((p) => p.skip === post.i && !p.returning);
          if (ball) oldTilt = atan2(ball.vy, S.ballSpeed);
          tilt = mix(tilt, oldTilt, ease(smoke / 0.268));
        }
        const time = 0.968 - smoke;
        const recoil = firing
          ? 0.167 *
            sin(PI * 0.81 * ease(time / 0.073) + PI * 0.19 * ease(time / 0.378)) *
            (1 - ease(time / 0.307))
          : 0;
        const key = [angle, tilt, heat, smoke].join("/");
        if (key === stamp) return;
        stamp = key;
        // Pitch about the muzzle. Recoil travels down the bore, not along
        // the horizontal deck and not along a rotating world axis.
        root.rotation.y = angle;
        tube.rotation.x = -tilt;
        tube.position.set(
          0,
          S.muzzleY - (S.muzzle + recoil) * sin(tilt),
          S.muzzle - (S.muzzle + recoil) * cos(tilt),
        );
        const fire = ease((heat - 0.108) / 0.354);
        spark.scale.setScalar(max(0.0001, fire * (0.934 + 0.193 * sin(t * 45.22))));
        glow.visible = fire > 0.043;
        glow.material.opacity = 0.478 + 0.42 * heat;
        bake();
      },
    };
  }
  // Cast from the focus towards the eye, retaining the finite ray length.
  // In the overhead view all rays are parallel. A view nearly parallel to
  // the mast must still respect its cut-off height.
  const axis = V(),
    ray = new T.Ray(V(), axis),
    cross = V(),
    ndc = V();
  function sight(cam, target, focus) {
    ray.origin.set(target.x, focus, target.z);
    if (cam.isOrthographicCamera) axis.set(0, 0, 1).applyQuaternion(cam.quaternion).multiplyScalar(60);
    else axis.subVectors(cam.position, ray.origin);
  }
  function column(x, z, r, low, high) {
    const p = ray.origin;
    let start = 0,
      end = 1;
    if (Math.abs(axis.y) > 1e-8) {
      const a = (low - p.y) / axis.y,
        b = (high - p.y) / axis.y;
      start = max(start, min(a, b));
      end = min(end, max(a, b));
      if (start > end) return false;
    } else if (p.y < low || p.y > high) return false;
    const dx = p.x - x,
      dz = p.z - z,
      d = axis.x * axis.x + axis.z * axis.z;
    const t = d > 1e-10 ? max(start, min(end, -(dx * axis.x + dz * axis.z) / d)) : start;
    return (dx + t * axis.x) ** 2 + (dz + t * axis.z) ** 2 <= r * r;
  }
  function blocks(cam, target, x, z, r, low, high, focus = 1.209) {
    if (!target || !Number.isFinite(target.x + target.z)) return false;
    sight(cam, target, focus);
    return column(x, z, r, low, high);
  }
  const post = D.posts[0];
  const box = (x, y, z, a, b, c) => new T.Box3(V(post.x + x, y, post.z + z), V(post.x + a, b, post.z + c));
  // The stowed yard and its two hanging blocks protrude past the mast.
  // Check these spans independently so an off-centre pulley can never
  // swing across a face while the main column stays clear.
  const tackle = [
    box(-1.787, 4.518, -0.021, 1.587, 5.011, 0.489),
    box(-1.451, 3.907, 0.077, -0.862, 4.764, 0.557),
    box(0.737, 3.907, -0.051, 1.497, 4.997, 0.569),
    box(-1.551, 4.77, -0.04, 1.448, 5.797, 0.437),
  ];
  function cuts() {
    if (column(post.x, post.z, 0.813, 1.21, 7.397)) return true;
    if (!column(post.x, post.z, 1.889, 3.906, 5.798)) return false;
    const span = axis.lengthSq();
    axis.normalize();
    for (const bounds of tackle) {
      if (ray.intersectBox(bounds, cross) && cross.distanceToSquared(ray.origin) <= span) return true;
    }
    return false;
  }
  function framed(cam, p, y) {
    ndc.set(p.x, y, p.z).project(cam);
    return Math.abs(ndc.z) <= 1 && max(Math.abs(ndc.x), Math.abs(ndc.y)) <= 1.047;
  }
  function deck(view, terrain = null) {
    const g = view.game,
      b = g.boarding;
    const live = new T.Group();
    live.name = "甲板机括";
    const spar = mast();
    live.add(spar);
    const guns = b.guns.map((p) => swivelGun(live, p));
    // The mast is broken. Hoist on a spare spar lashed to the
    // windward side, high enough to clear the last splinter.
    const hoist = new Form();
    hoist.beam(oak, [0.289, 4.593, 0.171], [0.32, 7.336, 0.132], 0.073, 0.071, true);
    for (const y of [4.853, 5.311, 5.593])
      seam(hoist, twine, 0.016, [0.103, y, 0.19], [0.337, y, 0.18], [0.354, y, 0.103], [0.152, y, 0.028]);
    hoist.hoop(brass, 0.343, 7.288, 0.181, 0.054, 0.011, 0, 0, 0, 12);
    seam(
      hoist,
      rope,
      0.011,
      [0.367, 1.632, 0.173],
      [0.402, 7.307, 0.164],
      [0.298, 7.304, 0.162],
      [0.285, 2.076, 0.202],
    );
    const stay = joint(spar, "升旗杆", 0, 0, 0, hoist);
    const halyard = joint(stay, "白旗索", 0.383, 1.457, 0.169);
    halyard.rotation.y = -0.46;
    const surrender = B.flag(halyard, true);
    const lanes = FrostFX.boarding.field(view, live);
    view.scene.add(live);
    const boat = terrain?.userData?.mooredBoat;
    function mask(cam, target = null) {
      let hide = false,
        land = false;
      // Keep the ship in a portrait's background when the actor on
      // the far side of a mast is out of frame or behind the camera.
      const heroes = target ? [target, g.h] : [g.h, ...g.enemies];
      for (const p of heroes) {
        const captain = p.kind === 2,
          torso = captain ? 1.883 : 1.349,
          eye = captain ? 2.553 : p.boarder === 1 ? 1.858 : 1.804;
        if (!framed(cam, p, torso) && !framed(cam, p, eye)) continue;
        if (!hide && (!b.retreat || target)) {
          sight(cam, p, torso);
          hide = cuts();
          if (!hide) {
            sight(cam, p, eye);
            hide = cuts();
          }
        }
        if (boat && !land) {
          for (const k of [-2.523, 0, 2.362]) {
            if (blocks(cam, p, -12.72, 6.66 + k, 2.114, -0.88, 10.962)) {
              land = true;
              break;
            }
          }
        }
      }
      if (spar.visible === hide || (boat && boat.visible === land)) {
        if (view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
      }
      spar.visible = !hide;
      if (boat) boat.visible = !land;
    }
    function update(_t, dt) {
      for (const turret of guns) turret.update(g, b.t);
      const flown = b.retreat ? ease((1.317 - b.finishTime) / 0.843) : 0;
      halyard.position.y = 1.611 + flown * 5.687;
      surrender(b.t, flown * 1.32);
      lanes(b.t, dt);
    }
    update(0, 0);
    return { update, mask, guns, spar, live };
  }
  // Layout dimensions are in CSS pixels, including on a high DPI panel.
  // Reserve the crown, camera keys and stance bar before fitting a subject.
  const { clamp } = S;
  const title = (h) => clamp(0.069 * h + 67, 114, 136);
  const toolbar = (w) => clamp(0.041 * w + 97, 142, 169);
  const flank = (w, h) => (w <= 1040 || h <= 700 ? 283 : 338);
  const retain = (v, lo, hi, span) => {
    const nearest = lo <= hi ? clamp(v, lo, hi) : 0.5 * (lo + hi);
    return v + clamp(nearest - v, -span, span);
  };
  function frame(g, p, x, z, span, w, h) {
    // Invert the orthographic projection used in View.cameraStep.
    const unit = span / h,
      across = w * unit;
    const pitch = Math.hypot(18.23, 23),
      up = 23 / pitch,
      depth = 18.23 / pitch;
    const right = (w * 0.5 - flank(w, h) - 4) * unit - 0.61;
    const left = (w * 0.5 - clamp(w * 0.25, 237, 316)) * unit - 0.65;
    const head = (y) => ((h * 0.5 - title(h)) * unit - (y - 0.77) * up - 0.441) / depth;
    const feet = ((h * 0.5 - toolbar(w)) * unit - 0.914) / depth;
    // Fit the fixed loading stations when there is room. Tracking their
    // operator directly would pull the camera sideways on every reload.
    const post = g.boarding.guns[0].stand;
    const edge = (clamp(w * 0.156, 156, 226) + 33) * unit;
    x = retain(x, max(post.x - right, edge - post.x), across * 0.388 - post.x, span * 0.217);
    z = retain(z, -post.z - feet, post.z + head(1.858), span * 0.221);
    // The primary target has priority over the guns. If it must rise
    // above the header's lower edge, slide towards the open left lane.
    const crown = head(p.boarder === 1 ? 1.858 : 2.553);
    const hero = g.h;
    const low = hero.z - min(feet - 0.194, (span * 0.234 - 0.596) / depth);
    const high = hero.z + min(head(1.804), span * 0.314);
    const pressure = clamp(0.76 + (low - p.z - crown) / 1.06);
    const side = clamp(w * 0.168, 162, 245) * unit + 0.674;
    x += clamp(p.x + side - x, 0, span * 0.205) * pressure;
    // Preserve the player's central field of view along all four rails.
    x = clamp(
      clamp(x, p.x - right, p.x + left),
      hero.x - min(right, across * 0.181),
      hero.x + min(left, across * 0.181),
    );
    z = clamp(clamp(z, p.z - feet, p.z + crown), low, high);
    return [x, clamp(z, -11.891, 11.891)];
  }
  function follow(g, c, p, w, h, fov, dt) {
    // Rotate the view ray in the camera plane. Do not move the actors
    // or change the player's zoom, and give free orbit full control.
    const length = Math.hypot(p.tx - p.x, p.tz - p.z);
    const dx = (p.tx - p.x) / length,
      dz = (p.tz - p.z) / length;
    const focal = (h * 0.5) / Math.tan((fov * PI) / 360);
    const { captain, gunner } = g.boarding;
    const k = c.deckLens ? 1 - Math.exp(-14 * dt) : 1;
    const lens = (c.deckLens ??= { turn: 0, pitch: 0, pull: 0 });
    let turn = 0;
    if (!c.free && c.follow === captain && gunner.hp > 0) {
      const u = gunner.x - p.x,
        v = gunner.z - p.z;
      const side = v * dx - u * dz,
        depth = u * dx + v * dz;
      const read = clamp((depth - 6.81) / 6.78) * clamp((S.distance(captain, g.h) - 3.31) / 4.91);
      const panel = h <= 700 ? 250 : clamp(0.21 * w, 249, 303);
      const safe = w * 0.5 - max(flank(w, h), panel + min(24, w * 0.02)) - 26;
      turn = clamp(atan2(side, depth) - atan2(safe, focal), 0, 0.232) * read;
    }
    lens.turn = mix(lens.turn, turn, k);
    const a = cos(lens.turn),
      b = sin(lens.turn);
    const x = dx * a - dz * b,
      z = dz * a + dx * b;
    const base = atan2(p.y - p.ty, length);
    let pitch = base,
      pull = 0;
    if (!c.free && c.follow) {
      const lower = max(60, h * 0.5 - toolbar(w) - 13);
      const upper = max(60, h * 0.5 - title(h) - 9);
      const along = (g.h.x - p.x) * x + (g.h.z - p.z) * z;
      const at = (c.follow.x - p.x) * x + (c.follow.z - p.z) * z;
      const floor = p.y + 0.307,
        crown = p.y - (c.follow === captain ? 3.095 : 2.339);
      const foot = atan2(floor, along) - atan2(lower, focal);
      const head = atan2(crown, at) + atan2(upper, focal);
      pitch = max(base, foot);
      if (at > 0 && pitch > head) {
        pitch = head;
        if (foot > head) {
          // A tilt alone would trade the knight's feet for the enemy's
          // head. Extend the boom just enough to keep both in frame.
          pitch = mix(foot, head, at / (along + at));
          const s = sin(pitch),
            q = cos(pitch);
          const soles = ((floor * q - along * s) * focal) / lower - along * q - floor * s;
          const hat = ((at * s - crown * q) * focal) / upper - at * q - crown * s;
          pull = clamp(max(soles, hat), 0, 3.07);
        }
      }
    }
    lens.pitch = mix(lens.pitch, pitch - base, k);
    lens.pull = mix(lens.pull, pull, k);
    const tilt = base + lens.pitch;
    p.tx = p.x + length * x;
    p.tz = p.z + length * z;
    p.ty = p.y - length * Math.tan(tilt);
    p.x -= x * lens.pull * cos(tilt);
    p.z -= z * lens.pull * cos(tilt);
    p.y += lens.pull * sin(tilt);
    // Keyboard movement, off-screen pointers and guard facing must use
    // the displayed bearing, including while the correction eases out.
    c.azimuth = atan2(-x, -z);
  }
  // At arm's length the captain can stand outside the frame while the
  // flukes fill the lens. Read the other officer's actual folded iron
  // and the knight's guard from the same posed frame as the photograph.
  function foreground(view, subject) {
    const shapes = [];
    const point = V();
    const add = (x, y, z, w, joint) => {
      point.set(x, y, z).applyMatrix4(joint.matrixWorld);
      shapes.push({ x: point.x, z: point.z, w, h: point.y + w });
    };
    if (view.hero?.visible) {
      add(0, 1.726, 0.23, 1.167, view.hero);
      // A long halberd can reach beyond the shield even when held back.
      // Sample its actual local extent along the longest dimension once
      // on focus change. No camera proxies are added to the scene.
      const { hilt, secondBlade, hitSurface } = view.hero.userData;
      const bounds = new T.Box3(), section = new T.Box3();
      const centre = V(), size = V();
      for (const grip of [hilt, secondBlade]) {
        if (!grip || grip.scale.x < 0.05 || !hitSurface) continue;
        bounds.makeEmpty();
        for (const part of hitSurface.parts)
          if (part.joint === grip) bounds.union(section.setFromArray(part.p));
        if (bounds.isEmpty()) continue;
        bounds.getSize(size);
        bounds.getCenter(centre);
        const axis = size.y > max(size.x, size.z) ? "y" : size.x > size.z ? "x" : "z";
        const length = size[axis];
        const samples = max(1, Math.ceil(length / 0.539));
        size[axis] = length / samples;
        const radius = max(0.203, size.length() * 0.5);
        for (let i = 0; i < samples; i++) {
          centre[axis] = bounds.min[axis] + (i + 0.5) * size[axis];
          add(centre.x, centre.y, centre.z, radius, grip);
        }
      }
    }
    for (const [enemy, actor] of view.units) {
      if (enemy === subject || !actor.visible) continue;
      const gear = actor.userData.officer?.gear;
      if (!gear?.root.visible) continue;
      const { tool, wings, grip } = gear.kit;
      add(0, 0, 0, wings ? 0.385 : 0.245, tool);
      if (wings) {
        for (let i = 0; i < 2; i++) add(sides[i] * 0.398, 0, -0.282, 0.357, wings[i]);
        add(0, 0, 0, 0.24, grip);
      }
      add(0, 0, -0.493, 0.247, tool);
    }
    return shapes;
  }
  // The captain raises the anchor higher than his hat. A fixed head
  // target also leaves a foreshortened fluke outside the frame. On Tab
  // and R only, project the current head, boots and iron into the chosen
  // sightline. Never advance the rig or change a player's manual orbit.
  function portrait(view, e, p) {
    const actor = view.units.get(e),
      kit = actor?.userData.officer;
    if (!kit) return;
    const f = Math.tan((view.camera.fov * PI) / 360),
      ratio = view.w / view.h,
      above = f * 0.914,
      below = f * max(0.52, 1 - 213 / view.h),
      side = f * ratio * 0.903;
    const s = sin(p.yaw),
      c = cos(p.yaw),
      tilt = sin(p.pitch),
      level = cos(p.pitch);
    const eye = V();
    let top = 0,
      bottom = 0,
      across = 0;
    function include(o) {
      const a = o.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        eye.fromArray(a, i).applyMatrix4(o.matrixWorld);
        const x = eye.x - p.x,
          y = eye.y - p.y,
          z = eye.z - p.z;
        const front = x * s + z * c;
        const depth = front * level + tilt * y;
        const up = level * y - tilt * front;
        top = max(top, depth + up / above);
        bottom = max(bottom, depth - up / below);
        across = max(across, depth + Math.abs(x * c - z * s) / side);
      }
    }
    include(actor.userData.hitSurface.draw);
    const gear = kit.gear;
    // A launched hook may be several metres out at sea. Give the
    // attached stroke a full silhouette and keep the thrower readable
    // once the anchor leaves his hand.
    eye.setFromMatrixPosition(gear.kit.tool.matrixWorld);
    if (Math.hypot(eye.x - e.x, eye.z - e.z) <= 3.147) include(gear.root.userData.hitSurface.draw);
    // Shifting the focus vertically raises the lower distance bound at
    // the feet and lowers it at the head. Balance both constraints.
    const head = tilt + level / above,
      foot = level / below - tilt;
    const rise = clamp((top - bottom) / (head + foot), -0.384, 0.743);
    p.y += rise;
    p.radius = max(
      p.radius,
      top - head * rise + 0.043,
      bottom + foot * rise + 0.043,
      across - tilt * rise + 0.043,
    );
  }
  // A single board fitting for the field guide, in the same deck
  // coordinates as the hook or muzzle. The spar ends above the high
  // catch so it can turn on the portrait stand without hiding the crew.
  function exhibit(parent, gun) {
    const post = gun ? gun.post : D.posts[0];
    const assembly = new T.Group();
    parent.add(assembly);
    const f = new Form();
    plinth(f, post);
    if (gun) bed(f, Math.sign(post.x));
    else {
      anchorPost(f);
      f.turn(oak, 0, 0, 0, [[1.311, 0.37], [2.437, 0.349], [2.452, 0]], 1, 16);
      lash(f, 0, 1.59, 0, 0.368, 4, 0.053, rope);
      hoop(f, lead, 2.266, 0.363, 0.112);
      hoop(f, brass, 2.306, 0.366, 0.017);
    }
    joint(assembly, gun ? "旋炮床" : "挂钩桅座", post.x, 0, post.z, f);
    const swivel = gun ? swivelGun(assembly, gun) : null;
    return { assembly, swivel };
  }
  Object.assign(B, { fittings, deck, blocks, frame, follow, foreground, portrait, exhibit });
})();
