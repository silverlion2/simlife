"use strict";
// Articulated figures. All figures face +Z in bind pose, with the blade in their right hand.
Art.warrior = (() => {
  const { T, pi, tau, Form, lit, alloy } = Art;
  const black = 0x141520,
    leather = Art.hide(0x422721),
    link = alloy(0x40404a);
  Art.mantle = mantle;
  function mantle(
    cloth,
    border,
    ice,
    royal,
    cut = 0,
    soul = 0,
    harness = false,
    device = 0,
    polish = 0,
    hem = 0,
    marks = 0,
    fitted = false,
    vented = fitted,
  ) {
    const w = royal ? 24 : 10,
      h = royal ? 10 : 5;
    const geometry = new T.PlaneGeometry(1, 1, w, h);
    const vent = vented ? Art.drape.vent(geometry, cut) : null;
    const mat = Art.brocade.material(
      cloth,
      border,
      ice,
      cut,
      soul,
      royal,
      device,
      polish,
      hem,
      marks,
      vented,
    );
    if (fitted) {
      // Colour follows the weft, including the two independent panels
      // below the vent. Under the neck the lining shades the red wool.
      const tint = new T.Float32BufferAttribute((w + 1) * (h + 1) * 3, 3);
      for (let j = 0; j <= h; j++)
        for (let i = 0; i <= w; i++) {
          const k = vent && j > vent.row ? vent.pattern[i] : (2 * i) / w - 1;
          const depth = j / h;
          const braid = Math.abs(k) > 0.942;
          const ribs = Math.sin(k * 13);
          const fold = 1.102 - 0.174 * ribs - 0.108 * ribs * ribs;
          const nap = 1 - 0.424 * Math.exp(-13 * depth) + 0.047 * Math.sin(k * 27 + depth);
          const lip = j === h || braid ? 1.149 : 1;
          const shade = fold * nap * lip;
          tint.setXYZ(i + j * (w + 1), shade, shade, shade * (1 + 0.083 * depth));
        }
      geometry.setAttribute("color", tint);
      mat.vertexColors = true;
    }
    const m = new T.Mesh(geometry, mat);
    m.castShadow = true;
    const a = geometry.attributes.position;
    m.userData.harness = harness;
    if (vent) m.userData.vent = vent;
    m.userData.device = device;
    m.userData.fly = (t, run, wind) => {
      const width = fitted ? (cut === 2 ? .493 : .431) : royal ? (cut === 2 ? 0.687 : 0.58) : 0.45;
      for (let j = 0; j <= h; j++) {
        const d = j / h,
          amt = d * d,
          travel = run * 0.43 + wind * 0.74;
        for (let i = 0; i <= w; i++) {
          const k = vent && j > vent.row ? vent.pattern[i] : (2 * i) / w - 1;
          const fold = Math.sin(k * 13 + Math.sin(2 * t - 4 * d) * 0.45) * (0.04 + d * 0.035);
          const edge = Math.abs(k);
          const trim = vent
            ? vent.hem[j * (w + 1) + i]
            : cut === 1
              ? Math.max(0, 0.59 - 1.51 * edge)
              : cut === 2
                ? 0.112 + 0.141 * (i % 3 === 0 ? 0 : 1) + 0.076 * edge
                : 0;
          const shoulder = Math.max(0, 1 - 2 * d),
            shell = Math.min(1, 6 * d);
          const collarY = fitted ? 1.998-d*(1.867-.128*edge-.115*amt*edge) : 1.752 - d * (1.412 - 0.17 * edge - 0.14 * amt * edge);
          const collarZ = (fitted ? -.212-.068*shell+.105*edge*edge : -0.283 - 0.078 * shell + 0.132 * edge * edge) + shell * fold * 0.273;
          const fullness = harness ? Math.min(1, Math.max(0, (d - 0.392) * 3.486)) : 1 - shoulder * shoulder;
          const looseZ =
            (fitted ? -0.204 : -0.218) -
            0.11 * Math.sin(pi * d) -
            d * ((fitted ? 0.355 : 0.422) + travel) +
            fold +
            (0.06 + 0.06 * amt) * edge * edge;
          a.setXYZ(
            i + j * (w + 1),
            k * width * (0.55 + 0.53 * Math.sqrt(d)) + 0.09 * amt * Math.sin(3 * t - 2 * d),
            collarY + fullness * amount(t, k, amt, travel) + amt * trim,
            collarZ + (looseZ - collarZ) * fullness,
          );
        }
      }
      vent?.hang(a.array, t, run, wind);
      a.needsUpdate = true;
      if (!m.userData.inertia) geometry.computeVertexNormals();
    };
    function amount(t, k, d, v) {
      return d * (v * 0.55 + Math.sin(k * 5 + 4 * t) * (0.025 + v * 0.09));
    }
    const corner = new T.Vector3(),
      inverse = new T.Matrix4();
    m.userData.drape = (floor, relax, scale, fall = 1) => {
      const f = m.userData.inertia;
      if (f && m.userData.worn) {
        // Start the fall in the last live fold. Ease into the resting
        // silhouette as the shoulders and arms meet the ground.
        const u = Math.min(1, Math.max(0, fall / 0.379));
        const carry = 1 - u * u * (3 - 2 * u);
        for (let i = f.first; i < a.array.length; i++) a.array[i] += (f.points[i] - a.array[i]) * carry;
      }
      m.userData.beltGuide?.(a.array);
      inverse.copy(m.matrixWorld).invert();
      for (let i = 0; i < a.count; i++) {
        corner.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
        const v = Math.floor(i / (w + 1)) / h,
          s = ((i % (w + 1)) / w) * 2 - 1;
        // After the back lands, let the free hem fold around the legs
        // under its own weight. The top row stays pinned to the collar.
        corner.y -= Math.min(Math.max(0, corner.y - floor), relax * scale * v * v * (0.52 + 0.17 * s * s));
        if (corner.y >= floor) {
          corner.applyMatrix4(inverse);
          a.setXYZ(i, corner.x, corner.y, corner.z);
          continue;
        }
        // Let the hem spread out and lie in small folds under the torso.
        const excess = Math.min(0.356, floor - corner.y);
        corner.y = floor + 0.011 * (1 + Math.sin(13.4 * s + 4 * v));
        corner.applyMatrix4(inverse);
        corner.x += excess * s * v * 0.59;
        a.setXYZ(i, corner.x, corner.y, corner.z);
      }
      a.needsUpdate = true;
      geometry.computeVertexNormals();
    };
    m.userData.fly(0, 0, 0);
    geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1, -0.7), 1.7);
    return m;
  }
  // Each rank keeps its earlier fittings. Twin reef hooks, webbed pauldrons
  // and an outer crown are visible in combat as well as in the wardrobe.
  // The sea crest grows down the back of the helmet. A rising centre
  // ridge catches the rim light; each step leaves the visor slit clear.
  // Use shorter flukes beneath a spiral crown instead of doubling its span.
  function gorget(f, p) {
    const { gem, edge, steel, crest } = p,
      enamel = Art.lacquer(p.cloth);
    for (const d of [-1, 1]) {
      for (let j = 0; j <= crest; j++) {
        const y = 0.166 + 0.049 * j;
        const base = [d * (0.183 + 0.002 * j), 0.015 - 0.018 * j, 0.058 - 0.047 * j];
        const outer = [d * (0.221 + 0.019 * j), y - 0.134, -0.041 - 0.051 * j];
        const mid = [d * (0.229 + 0.021 * j), y - 0.091, -0.093 - 0.057 * j];
        const back = [d * (0.174 + 0.009 * j), 0.066 - 0.017 * j, -0.16 - 0.03 * j];
        const tip = [d * (0.26 + 0.023 * j), y + (p.honor ? 0.079 : 0.176), -0.187 - 0.073 * j];
        f.face(steel, [base, outer, mid, back]);
        f.face(j % 2 ? steel : enamel, [outer, tip, mid]);
        f.face(j % 2 ? enamel : steel, [mid, tip, back]);
        f.sweep(
          edge,
          [
            [...base, 0.012],
            [...outer, 0.018],
            [...tip, 0.0015],
          ],
          7,
        );
        f.sweep(
          edge,
          [
            [...back, 0.007],
            [...tip, 0.0015],
          ],
          6,
        );
        f.sweep(
          j === crest ? lit(gem) : edge,
          [
            [...mid, 0.007],
            [...tip, 0.0008],
          ],
          5,
        );
        f.rock(edge, outer[0] + d * 0.015, outer[1], outer[2], 0.013, 0.021, 0.021);
      }
      const cheek = d * 0.208;
      f.rod(edge, cheek, 0.004, 0.018, 0.083, 0.05, 0.083, 0, 0, pi / 2);
      f.rock(lit(gem), d * 0.237, 0.004, 0.016, 0.026, 0.049, 0.052);
      f.glow(d * 0.224, 0.007, 0.048, gem, 0.102, 0.221);
    }
    for (let i = 0; i < crest; i++) {
      const y = 0.151 + i * 0.041;
      f.rock(edge, 0, y, 0.185 - i * 0.037, 0.048, 0.067, 0.069);
      f.rock(lit(gem), 0, y, 0.211 - i * 0.037, 0.023, 0.043, 0.039);
    }
  }
  // Laminate each fin to the outside of the existing shoulder cap.
  // Hide a second set of spikes below the insignia by replacing them
  // with a row of cabochons where the award and cap meet.
  function fins(f, p, d) {
    const enamel = Art.lacquer(p.cloth);
    for (let i = 0; i <= p.crest; i++) {
      const b = [d * (0.17 + 0.019 * i), 0.067 - 0.034 * i, 0.143 - 0.043 * i];
      if (!p.honor) {
        const low = [d * (0.102 + 0.023 * i), -0.124 - 0.039 * i, 0.186 - 0.013 * i];
        const high = [d * (0.22 + 0.022 * i), 0.241 - 0.053 * i, -0.197 - 0.045 * i];
        const far = [d * (0.14 + 0.033 * i), -0.061 - 0.023 * i, -0.193];
        const elbow = [d * (0.177 + 0.026 * i), 0.098 - 0.036 * i, -0.154];
        const fold = [d * (0.218 + 0.02 * i), 0.091 - i * 0.037, 0.014];
        f.face(p.steel, [low, b, fold, far]);
        f.face(p.steel, [fold, high, elbow, far]);
        f.face(enamel, [b, high, fold]);
        f.sweep(
          p.edge,
          [
            [...low, 0.012],
            [...b, 0.018],
            [...high, 0.001],
          ],
          6,
        );
        f.sweep(
          p.edge,
          [
            [...far, 0.008],
            [...elbow, 0.011],
            [...high, 0.001],
          ],
          6,
        );
        f.sweep(
          i === 0 ? p.edge : p.steel,
          [
            [...low, 0.009],
            [...fold, 0.014],
            [...high, 0.0008],
          ],
          5,
        );
      }
      const x = d * (0.195 + 0.011 * i),
        y = 0.051 - i * 0.046,
        z = p.honor ? 0.306 : 0.161 - i * 0.043;
      f.rock(p.edge, x, y, z, 0.039, 0.042, 0.035);
      f.rock(lit(p.gem), x + d * 0.012, y, z + 0.008, 0.027, 0.032, 0.025);
    }
  }
  function tideSword(f, p, len) {
    const { edge, gem, steel, crest } = p;
    const silver = alloy(0xc8f3ee);
    for (const side of [-1, 1]) {
      for (let j = 0; j < crest; j++) {
        const x = side * (0.192 + 0.073 * j);
        const y = 0.814 + 0.182 * j;
        const a = [side * 0.062, 0.295, 0.021],
          b = [x, 0.489 + 0.091 * j, 0.023],
          tip = [x - side * 0.092, y, 0.029],
          back = [x - side * 0.058, 0.495 + 0.094 * j, 0.021];
        f.face(steel, [a, b, tip, back]);
        f.sweep(
          edge,
          [
            [...a, 0.021],
            [...b, 0.027],
            [x - side * 0.027, y - 0.119, 0.029, 0.014],
            [...tip, 0.0001],
          ],
          6,
        );
        f.sweep(
          lit(gem),
          [
            [side * 0.061, 0.346, 0.05, 0.011],
            [x - side * 0.029, 0.504 + 0.115 * j, 0.037, 0.012],
            [...tip, 0.001],
          ],
          5,
        );
      }
      const t = len + 0.263;
      f.sweep(
        silver,
        [
          [side * 0.071, 0.519, 0, 0.017],
          [side * 0.069, t - 0.339, 0, 0.013],
          [0, t + 0.033, 0, 0.001],
        ],
        6,
      );
      f.sweep(
        lit(gem),
        [
          [side * 0.039, 0.472, 0.038, 0.011],
          [side * 0.041, 1.348, 0.038, 0.008],
          [0, t, 0.003, 0.001],
        ],
        6,
      );
      f.sweep(
        edge,
        [
          [side * 0.104, 0.239, 0.035, 0.022],
          [side * 0.339, 0.216, 0.017, 0.037],
          [side * 0.42, 0.306, 0.039, 0.026],
          [side * 0.438, 0.461, 0.048, 0.002],
        ],
        7,
      );
      f.hoop(silver, side * 0.284, 0.238, 0.016, 0.051, 0.01, 0, 0, 0, 12);
      f.rock(lit(gem), side * 0.285, 0.239, 0.018, 0.072, 0.073, 0.064);
      f.rock(edge, side * 0.062, 1.41, 0.026, 0.073, 0.149, 0.038);
      for (let j = 0; j < 5; j++) {
        const a = 0.841 + j * 0.109;
        f.beam(edge, [side * 0.01, a, 0.042], [side * 0.04, a + 0.027, 0.043], 0.0068);
        f.beam(edge, [side * 0.04, a + 0.027, 0.043], [side * 0.017, a + 0.046, 0.044], 0.0068);
      }
    }
    f.glow(0, 0.321, 0.107, gem, 0.52, 0.702);
    f.glow(0, len - 0.512, 0.048, gem, 0.378, 0.436);
  }
  function tideBuckler(f, p) {
    for (const s of [-1, 1]) {
      const left = [s * 0.081, 0.084, 0.253],
        mid = [s * 0.189, 0.184, 0.179],
        tip = [s * 0.197, 0.341, 0.106];
      f.sweep(
        p.edge,
        [
          [...left, 0.013],
          [...mid, 0.023],
          [s * 0.221, 0.239, 0.151, 0.012],
          [...tip, 0.001],
        ],
        7,
      );
      f.sweep(
        lit(p.gem),
        [
          [s * 0.081, 0.106, 0.249, 0.007],
          [s * 0.179, 0.189, 0.181, 0.01],
          [...tip, 0.002],
        ],
        6,
      );
      f.sweep(
        p.edge,
        [
          [s * 0.068, -0.091, 0.239, 0.011],
          [s * 0.163, -0.163, 0.17, 0.019],
          [s * 0.103, -0.289, 0.146, 0.011],
          [s * 0.013, -0.394, 0.12, 0],
        ],
        6,
      );
      for (let j = 0; j < p.crest; j++) {
        const x = s * (0.276 - 0.021 * j);
        f.rock(lit(p.gem), x, 0.237 - 0.102 * j, 0.142 + 0.009 * j, 0.044, 0.072, 0.031, 0.117, 0.211 * s);
      }
    }
  }
  function blade(f, p) {
    const { edge, gem, tier } = p;
    const len = 1.62;
    Art.armaments.longsword(f, p);
    if (p.crest) tideSword(f, p, len);
    f.turn(
      p.tailored ? p.panel : leather,
      0,
      0,
      0,
      [
        [-0.33, 0.039],
        [-0.28, 0.045],
        [0.19, 0.043],
        [0.22, 0.06],
      ],
      1,
      8,
    );
    // A fluted, peened pommel leaves space for the raised chest rivets
    // when the wrist folds back over a high guard.
    const courses = [
      [-0.388, 0.001, 1],
      [-0.384, 0.017, 0.738],
      [-0.376, 0.023, 1.281],
      [-0.361, 0.043, 0.872],
      [-0.349, 0.055, 1.381],
      [-0.336, 0.057, 1.12],
      [-0.303, 0.052, 0.876],
      [-0.281, 0.045, 0.34],
      [-0.272, 0.05, 0.79],
      [-0.263, 0.051, 1.49],
      [-0.257, 0.044, 0.882],
      [-0.256, 0.04, 0.381],
    ];
    Art.craft.relief(
      (v) => new T.Vector3().fromArray(v),
      f,
      edge,
      16,
      courses.length - 1,
      (i, j) => {
        const a = (i * tau) / 16,
          [y, r, light] = courses[j];
        const ridge = j > 1 && j < 8 ? (i % 2 ? 0.861 : 1) : 1;
        return [r * ridge * Math.sin(a), y, r * ridge * Math.cos(a), light * ridge * ridge * ridge];
      },
      { wrap: true, normal: [16, 9], fast: [8, 6] },
    );
    f.rod(p.tailored ? p.panel : edge, 0, 0.21, 0, 0.125, 0.09, 0.13);
    if (tier > 1)
      for (const s of [-1, 1])
        f.sweep(
          edge,
          [
            [s * 0.025, 0.28, 0.01, 0.024],
            [s * 0.18, 0.44, 0.01, 0.01],
            [s * 0.094, 0.65, 0.01, 0.001],
          ],
          5,
        );
    if (tier > 0) {
      for (const s of [-1, 1]) {
        f.beam(edge, [s * 0.029, 0.383, 0.041], [s * 0.063, 0.654, 0.02], 0.018);
        if (tier === 3) {
          f.sweep(
            edge,
            [
              [s * 0.098, 0.513, 0.019, 0.014],
              [s * 0.123, 0.742, 0.012, 0.021],
              [s * 0.164, 0.891, 0.013, 0.001],
            ],
            5,
          );
          f.sweep(
            edge,
            [
              [s * 0.21, 0.248, 0.014, 0.021],
              [s * 0.291, 0.16, 0.012, 0.038],
              [s * 0.354, 0.15, 0.008, 0.001],
            ],
            5,
          );
          f.rock(lit(gem), s * 0.247, 0.268, 0.05, 0.049, 0.061, 0.035);
        }
      }
    }
    if (!p.field) f.glow(0, len - 0.11, 0.04, gem, 0.58 + p.temper * 0.048, 0.51);
  }
  function roundShield(f, p) {
    const { edge, steel, gem, cloth } = p;
    const pt = (i, r, z) => [r * Math.cos((tau * i) / 18), r * Math.sin((tau * i) / 18), z];
    for (let i = 0; i < 18; i++) {
      const a = pt(i, 0.389, 0.126),
        b = pt(i + 1, 0.389, 0.126);
      f.face(i % 2 ? cloth : 0x44372a, [a, b, [0, 0, 0.201]]);
      f.face(steel, [a, b, pt(i + 1, 0.386, -0.02), pt(i, 0.386, -0.02)]);
      if (i % 2 === 0) f.rock(edge, ...pt(i, 0.322, 0.144), 0.048, 0.048, 0.038);
    }
    Art.craft.lining(
      f,
      p,
      Array.from({ length: 18 }, (_, i) => pt(i, 0.386, -0.02)),
    );
    f.hoop(edge, 0, 0, 0.125, 0.391, 0.029, 0, 0, 0, 18);
    f.hoop(edge, 0, 0, 0.186, 0.174, 0.021, 0, 0, 0, 16);
    f.rock(steel, 0, 0, 0.176, 0.298, 0.277, 0.207);
    f.rock(lit(gem), 0, 0, 0.277, 0.103, 0.204, 0.044);
    for (const s of [-1, 1]) {
      f.sweep(
        edge,
        [
          [s * 0.029, 0.023, 0.233, 0.032],
          [s * 0.193, 0.133, 0.197, 0.029],
          [s * 0.267, 0.222, 0.177, 0.013],
          [s * 0.267, 0.329, 0.146, 0.001],
        ],
        5,
      );
      f.sweep(
        edge,
        [
          [s * 0.138, 0.104, 0.218, 0.026],
          [s * 0.167, 0.312, 0.168, 0.002],
        ],
        5,
      );
    }
  }
  function heater(f, p) {
    const { edge, steel, gem, boss } = p;
    const wide = boss ? 0.427 : 0.341,
      tall = boss ? 0.63 : 0.518;
    const pts = [
      [-0.72, 1],
      [0.72, 1],
      [1, 0.82],
      [0.88, -0.62],
      [0.51, -0.867],
      [0, -1],
      [-0.51, -0.867],
      [-0.88, -0.62],
      [-1, 0.82],
    ];
    const v = ([x, y], u, z) => [wide * x * u, tall * y * u, z - 0.114 * Math.abs(x) * u];
    Art.craft.lining(
      f,
      p,
      pts.map((q) => v(q, 1, 0.041)),
    );
    if (Art.hostArmor.gate(f, p, pts, v)) return;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length];
      f.face(steel, [v(a, 1, 0.14), v(b, 1, 0.14), v(b, 1, 0.041), v(a, 1, 0.041)]);
      f.face(edge, [v(a, 1, 0.14), v(b, 1, 0.14), v(b, 0.84, 0.143), v(a, 0.84, 0.143)]);
      f.face(black, [v(a, 0.84, 0.143), v(b, 0.84, 0.143), [0, 0, 0.136]]);
      f.rock(steel, ...v(a, 0.909, 0.141), 0.077, 0.074, 0.071);
    }
    for (let i = -2; i <= 2; i++) {
      const y = tall * (0.468 - 0.085 * Math.abs(i));
      const x = i * wide * 0.266;
      f.light(i === 0 ? 0xffbc3d : gem, x, 0, 0.157 - 0.031 * Math.abs(i), wide * 0.137, y * 2, 0.036);
    }
    for (const s of [-1, 1]) {
      f.sweep(
        steel,
        [
          [s * wide * 0.827, 0.173, 0.078, 0.043],
          [s * wide * 0.376, tall * 0.537, 0.139, 0.047],
          [0, tall * 0.483, 0.171, 0.04],
        ],
        6,
      );
      f.sweep(
        edge,
        [
          [s * wide * 0.82, -0.174, 0.066, 0.039],
          [s * wide * 0.41, -tall * 0.583, 0.126, 0.046],
          [0, -tall * 0.649, 0.187, 0.027],
        ],
        6,
      );
      if (boss)
        f.sweep(
          edge,
          [
            [s * wide * 0.77, tall * 0.76, 0.081, 0.097],
            [s * wide * 0.94, tall * 1.26, 0.17, 0.003],
          ],
          6,
        );
    }
    f.rock(steel, 0, tall * 0.543, 0.152, 0.22, 0.231, 0.135);
    f.rock(lit(gem), 0, tall * 0.543, 0.222, 0.09, 0.123, 0.071);
    if (boss) f.glow(0, 0.02, 0.201, gem, 1.146, 0.67);
  }
  function crest(f, p) {
    const { zone, mage, boss, steel, edge, gem } = p;
    for (const s of [-1, 1]) {
      if (zone === 0) {
        // Curved leaf blades flank the warden's mask. The keeper has a spreading rack.
        if (!boss)
          f.sweep(
            edge,
            [
              [s * 0.154, 0.013, 0.04, 0.041],
              [s * 0.254, 0.251, -0.063, 0.047],
              [s * 0.233, 0.438, -0.189, 0.006],
            ],
            5,
          );
        if (mage)
          f.sweep(
            steel,
            [
              [s * 0.187, 0.127, 0.036, 0.026],
              [s * 0.35, 0.314, 0.002, 0.018],
              [s * 0.391, 0.454, -0.079, 0.003],
            ],
            6,
          );
        f.face(edge, [
          [s * 0.09, -0.064, 0.228],
          [s * 0.182, -0.115, 0.132],
          [s * 0.073, -0.247, 0.147],
        ]);
        if (boss && p.vault) {
          f.sweep(
            edge,
            [
              [s * 0.266, 0.175, -0.028, 0.058],
              [s * 0.43, 0.358, -0.117, 0.043],
              [s * 0.636, 0.469, -0.06, 0.041],
              [s * 0.759, 0.642, 0.03, 0.018],
              [s * 0.741, 0.769, 0.06, 0.001],
            ],
            7,
          );
          f.sweep(
            lit(gem),
            [
              [s * 0.573, 0.435, -0.065, 0.022],
              [s * 0.603, 0.714, -0.099, 0.003],
            ],
            5,
          );
        }
        if (boss) {
          for (let j = 0; j < 4; j++) {
            const u = s * (0.058 + 0.033 * j);
            f.sweep(
              edge,
              [
                [u, -0.036, 0.257 - j * 0.017, 0.015],
                [u * 0.75, -0.19 - j * 0.016, 0.221 - j * 0.022, 0.007],
              ],
              5,
            );
          }
        }
      } else if (zone === 1) {
        if (boss && p.vault) {
          f.sweep(
            edge,
            [
              [s * 0.133, 0.006, -0.076, 0.095],
              [s * 0.364, 0.126, -0.109, 0.103],
              [s * 0.514, 0.28, -0.113, 0.086],
              [s * 0.524, 0.447, -0.01, 0.061],
              [s * 0.391, 0.575, 0.164, 0.026],
              [s * 0.291, 0.576, 0.234, 0.001],
            ],
            8,
          );
          f.sweep(
            lit(gem),
            [
              [s * 0.239, 0.152, -0.073, 0.016],
              [s * 0.387, 0.206, -0.005, 0.025],
              [s * 0.467, 0.41, 0.085, 0.011],
            ],
            5,
          );
        }
        f.sweep(
          steel,
          [
            [s * 0.087, 0.062, 0.234, 0.026],
            [s * 0.157, 0.161, 0.168, 0.047],
            [s * 0.106, 0.35, 0.019, 0.009],
          ],
          6,
        );
        for (let i = 0; i < 3; i++) {
          f.light(
            gem,
            s * (0.025 + 0.039 * i),
            -0.119,
            0.256 - 0.019 * i,
            0.014,
            0.103 - 0.017 * i,
            0.021,
            0,
            s * 0.42,
          );
        }
      } else {
        // A split visor and an asymmetric crest distinguish the frost retainers.
        f.face(edge, [
          [s * 0.16, -0.07, 0.156],
          [s * 0.07, 0.149, 0.192],
          [s * 0.32, 0.299, 0.035],
        ]);
        f.face(steel, [
          [s * 0.16, -0.071, 0.154],
          [s * 0.32, 0.299, 0.035],
          [s * 0.251, 0.028, -0.046],
        ]);
        f.face(lit(gem), [
          [s * 0.178, 0.038, 0.149],
          [s * 0.129, 0.127, 0.178],
          [s * 0.292, 0.267, 0.074],
        ]);
        if (!boss)
          f.sweep(edge, [
            [0, 0.012, 0.246, 0.028],
            [0, 0.176, 0.225, 0.024],
            [0, 0.289, 0.059, 0.023],
            [0, 0.288, -0.219, 0.002],
          ]);
      }
    }
  }
  function regalia(f, p, gown) {
    const { zone, boss, mage, steel, edge, gem } = p;
    if (mage) {
      for (let j = 0; j < 3; j++) {
        const y = 0.286 + j * 0.086;
        gown.turn(
          j === 2 ? edge : steel,
          0,
          y,
          0,
          [
            [0, 0.405 - j * 0.01],
            [0.04, 0.404 - j * 0.01],
          ],
          0.888,
          11,
        );
      }
      for (const s of [-1, 1]) {
        f.sweep(
          edge,
          [
            [s * 0.204, 1.756, 0.162, 0.028],
            [s * 0.091, 1.494, 0.247, 0.019],
            [s * 0.079, 1.11, 0.274, 0.016],
          ],
          6,
        );
        gown.sweep(
          edge,
          [
            [s * 0.079, 1.11, 0.274, 0.016],
            [s * 0.165, 0.226, 0.349, 0.019],
          ],
          6,
        );
      }
      f.hoop(edge, 0, 1.568, 0.239, 0.144, 0.019);
      f.rock(lit(gem), 0, 1.543, 0.299, 0.117, 0.21, 0.073);
    }
    if (!boss) return;
    for (const d of [-1, 1]) {
      if (zone === 0) {
        // Bark scales and a mantle of raised leaves.
        for (let k = 0; k < 6; k++) {
          const t = 0.25 + k * 0.229;
          const x = d * (0.22 + 0.26 * Math.sin(t)),
            y = 1.847 + 0.212 * Math.cos(t);
          f.sweep(
            k % 2 ? 0x47764e : 0x355049,
            [
              [d * 0.211, 1.678, -0.168, 0.04],
              [x, y, -0.214, 0.086],
              [x + d * 0.063, y + 0.13, -0.228, 0.003],
            ],
            5,
          );
        }
        for (let j = 0; j < 3; j++)
          f.sweep(
            edge,
            [
              [d * 0.2, 1.446 + j * 0.091, 0.211, 0.029],
              [d * 0.052, 1.257 + j * 0.067, 0.236, 0.031],
              [0, 1.163 + j * 0.067, 0.241, 0.004],
            ],
            6,
          );
      } else if (zone === 1) {
        f.sweep(
          steel,
          [
            [d * 0.261, 1.733, -0.131, 0.14],
            [d * 0.338, 2.044, -0.245, 0.123],
            [d * 0.486, 2.163, -0.314, 0.088],
            [d * 0.511, 2.377, -0.267, 0.005],
          ],
          8,
        );
        for (let k = 0; k < 4; k++) {
          const y = 1.21 + k * 0.124;
          f.sweep(
            lit(gem),
            [
              [d * 0.036, y - 0.03, 0.252, 0.022],
              [d * 0.154, y - 0.033, 0.232, 0.025],
              [d * 0.3, y + 0.046, 0.092, 0.009],
            ],
            5,
          );
        }
      } else {
        for (let j = 0; j < 5; j++) {
          const x = d * (0.223 + j * 0.134),
            y = 2.56 - j * 0.183;
          f.sweep(
            j % 2 ? edge : steel,
            [
              [d * 0.172, 1.556, -0.192, 0.044],
              [x * 0.89, y - 0.23, -0.322, 0.102],
              [x, y, -0.324, 0.002],
            ],
            6,
          );
          f.sweep(
            lit(gem),
            [
              [x * 0.89, y - 0.224, -0.231, 0.014],
              [x, y, -0.314, 0.004],
            ],
            5,
          );
        }
        f.sweep(
          edge,
          [
            [d * 0.298, 1.71, 0.17, 0.027],
            [d * 0.207, 1.51, 0.238, 0.025],
            [d * 0.04, 1.21, 0.236, 0.009],
          ],
          6,
        );
      }
      f.rock(edge, d * 0.234, 1.773, 0.156, 0.167, 0.201, 0.117);
      f.rock(lit(gem), d * 0.24, 1.783, 0.214, 0.074, 0.096, 0.039);
    }
    if (zone === 1) f.glow(0, 1.438, 0.32, gem, 1.28, 0.637);
  }
  function shield(f, p) {
    if (p.zone === 0) return roundShield(f, p);
    if (!p.hero && !p.boss && (p.zone === 1 || p.zone === 2)) return Art.craft.ward(f, p);
    if (p.zone === 1) return heater(f, p);
    const { steel, edge, cloth, gem, boss, hero } = p;
    const outline = FrostGuardFace.outline(0);
    const vert = ([x, y], k) => [x * k, y * k, FrostGuardFace.crown(k)];
    Art.craft.lining(
      f,
      p,
      outline.map(([x, y]) => [x, y, -0.026]),
    );
    for (let i = 0; i < 8; i++) {
      const a = outline[i],
        b = outline[(i + 1) % 8];
      if (hero) Art.attire.board(f, p, a, b);
      else f.face(steel, [[a[0], a[1], -0.026], [b[0], b[1], -0.026], vert(b, 1), vert(a, 1)]);
      for (const [r, s, c] of [
        [1, 0.89, edge],
        [0.89, 0.8, steel],
        [0.8, 0.75, edge],
        [0.75, 0, hero ? Art.lacquer(p.crest || p.dye ? cloth : 0x751923) : cloth],
      ]) {
        const shade =
          hero && r === 1
            ? [0.518, 0.781, 1.657, 1.368]
            : hero && r === 0.89
              ? [0.72, 0.483, 0.99, 1.168]
              : hero && r === 0.8
                ? [0.553, 0.711, 1.236, 1.475]
                : hero
                  ? [0.648, 0.723, 1.263, 1.182]
                  : undefined;
        f.face(c, [vert(a, r), vert(b, r), vert(b, s), vert(a, s)], undefined, shade);
      }
      if (hero || boss)
        f.rock(p.tailored && !(i % 2) ? lit(gem) : edge, ...vert(a, 0.943), 0.045, 0.045, 0.045);
    }

    if (p.crest) tideBuckler(f, p);
    if (hero) {
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i],
          b = outline[(i + 1) % outline.length];
        f.beam(edge, vert(a, 0.674), vert(b, 0.674), 0.0065);
        const center = vert([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5], 0.942);
        f.rock(link, ...center, 0.03, 0.03, 0.029);
        f.rock(edge, center[0], center[1], center[2] + 0.013, 0.015, 0.015, 0.011);
      }
      if (p.device) return;
      f.hoop(link, 0, 0, 0.207, 0.126, 0.013, 0, 0, 0, 20);
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) * pi) / 4;
        f.rock(edge, 0.125 * Math.sin(a), 0.125 * Math.cos(a), 0.22, 0.023, 0.022, 0.019);
      }
      return Art.attire.compass(f, p, outline);
    }
    f.hoop(edge, 0, 0, 0.222, 0.108, 0.016, 0, 0, 0, 18);
    f.rock(lit(p.sigil), 0, 0, 0.244, 0.123, 0.166, 0.066);
    for (const d of [-1, 1]) {
      f.face(edge, [
        [-0.04, d * 0.058, 0.26],
        [0.04, d * 0.058, 0.26],
        [0, d * 0.371, 0.109],
      ]);
      f.face(edge, [
        [d * 0.06, -0.04, 0.26],
        [d * 0.06, 0.04, 0.26],
        [d * 0.263, 0.03, 0.134],
      ]);
    }
  }
  function helm(f, p, likeness = null, studio = false, expression = null) {
    const { steel, edge, gem, hero, boss, mage, zone } = p;
    const open = hero && !!likeness?.helm;
    if (open) {
      Art.likeness.sculpt(f, likeness, studio, expression);
      if (likeness.helm === 2) return;
      Art.likeness.openFrame(f, p);
    } else if (hero) {
      Art.attire.sallet(f, p);
    } else if (mage) {
      f.turn(
        p.cloth,
        0,
        0,
        -0.026,
        [
          [-0.22, 0.27],
          [-0.06, 0.224],
          [0.142, 0.213],
          [0.242, 0.147],
          [0.306, 0.023],
        ],
        1.21,
        10,
        -0.14,
      );
      f.orb(black, 0, -0.04, 0.12, 0.325, 0.382, 0.283);
      for (const d of [-1, 1])
        f.sweep(
          edge,
          [
            [d * 0.19, -0.219, 0.21, 0.025],
            [d * 0.16, 0.013, 0.235, 0.016],
            [d * 0.098, 0.133, 0.2, 0.019],
            [0, 0.204, 0.138, 0.011],
          ],
          5,
        );
    } else {
      // A patrol uses three light sections for the visor, slit and bevor.
      f.turn(
        steel,
        0,
        0,
        0,
        [
          [-0.068, 0.177],
          [0.012, 0.198],
          [0.083, 0.19],
          [0.14, 0.163],
          [0.19, 0.114],
          [0.22, 0.023],
          [0.22, 0],
        ],
        1.18,
        boss ? 18 : 9,
      );
      f.turn(
        black,
        0,
        0,
        0.01,
        [
          [-0.161, 0.155],
          [-0.08, 0.19],
          [0.036, 0.191],
        ],
        1.28,
        10,
      );
      f.turn(
        steel,
        0,
        0,
        0.016,
        [
          [-0.211, 0.063],
          [-0.157, 0.151],
          [-0.066, 0.185],
          [-0.043, 0.184],
        ],
        1.37,
        12,
      );
      f.turn(
        edge,
        0,
        0,
        0.011,
        [
          [0.008, 0.203],
          [0.025, 0.207],
          [0.044, 0.199],
        ],
        1.23,
        13,
      );
      f.sweep(
        edge,
        [
          [0, -0.144, 0.216, 0.009],
          [0, -0.025, 0.272, 0.023],
          [0, 0.094, 0.219, 0.024],
          [0, 0.193, 0.119, 0.025],
          [0, 0.234, 0, 0.016],
          [0, 0.157, -0.158, 0.004],
        ],
        6,
      );
      if (boss) {
        for (const s of [-1, 1]) {
          f.sweep(
            edge,
            [
              [s * 0.16, -0.071, 0.132, 0.021],
              [s * 0.13, 0.009, 0.216, 0.013],
              [0, -0.008, 0.277, 0.011],
            ],
            6,
          );
          for (let k = 0; k < 3; k++)
            f.box(
              black,
              s * (0.038 + k * 0.031),
              -0.116,
              0.248 - k * 0.014,
              0.011,
              0.08 - k * 0.009,
              0.013,
              0,
              s * 0.35,
              -s * 0.27,
            );
          f.rod(edge, s * 0.193, -0.014, 0.008, 0.092, 0.041, 0.092, 0, 0, pi / 2);
        }
      }
    }
    for (const s of [-1, 1]) {
      if (hero && !open) Art.attire.visor(f, p, s);
      else if (!open) f.face(lit(gem), [
        [s * 0.018, -0.03, 0.266],
        [s * 0.124, -0.004, 0.215],
        [s * 0.105, -0.04, 0.223],
        [s * 0.032, -0.045, 0.263],
      ]);
      if (boss && zone === 0) {
        f.sweep(edge, [
          [s * 0.152, 0.084, 0, 0.061],
          [s * 0.289, 0.218, -0.036, 0.058],
          [s * 0.414, 0.296, -0.11, 0.036],
          [s * 0.492, 0.511, -0.213, 0.024],
          [s * 0.458, 0.696, -0.133, 0.002],
        ]);
        f.sweep(edge, [
          [s * 0.314, 0.224, -0.045, 0.03],
          [s * 0.368, 0.425, 0.03, 0.021],
          [s * 0.335, 0.562, 0.136, 0.002],
        ]);
        f.sweep(edge, [
          [s * 0.429, 0.373, -0.14, 0.025],
          [s * 0.592, 0.426, -0.141, 0.018],
          [s * 0.663, 0.528, -0.15, 0.002],
        ]);
      } else if (!hero && !mage && zone === 1 && !boss) {
        f.sweep(edge, [
          [s * 0.142, 0.052, 0.022, 0.076],
          [s * 0.245, 0.081, 0, 0.058],
          [s * 0.302, 0.179, -0.02, 0.04],
          [s * 0.299, 0.312, -0.088, 0.001],
        ]);
      }
    }
    if (hero && !p.skin) Art.attire.plume(f, p);
    if (hero) Art.attire.helmet(f, p, open);
    if (p.crest && !p.skin) gorget(f, p);
    else if (hero && !p.skin && !p.honor && p.grade > 1) {
      // Tiered wing plates follow the sallet on turns.
      for (const d of [-1, 1])
        for (let i = 0; i < (p.grade === 3 ? 4 : 2); i++) {
          const x = d * (0.227 + 0.016 * i),
            y = 0.152 + 0.03 * i;
          f.sweep(
            edge,
            [
              [d * 0.179, -0.009, 0.087 - i * 0.041, 0.016],
              [d * 0.214, 0.059, 0.059 - i * 0.053, 0.021],
              [x, y, -0.062 * i, 0.011],
              [x + d * 0.016, y + 0.068, -0.062 * i - 0.027, 0.001],
            ],
            5,
          );
        }
    }
    if (boss && zone === 2) {
      if (p.vault)
        for (let j = 0; j < 10; j++) {
          const a = (j * tau) / 10,
            x = 0.206 * Math.sin(a),
            z = 0.23 * Math.cos(a);
          f.sweep(
            edge,
            [
              [x, 0.031, z, 0.04],
              [x * 1.06, 0.176, z * 1.06, 0.056],
              [x * 1.21, j % 2 ? 0.32 : 0.52, z * 1.22, 0.003],
            ],
            6,
          );
          f.rock(lit(gem), x * 1.21, 0.167, z * 1.21, 0.036, 0.149, 0.048);
        }
      f.turn(
        edge,
        0,
        0,
        0,
        [
          [0.06, 0.207],
          [0.139, 0.234],
          [0.164, 0.21],
        ],
        1.14,
        16,
      );
    }
    if (!hero) crest(f, p);
    if (!open && !p.field) f.glow(0, -0.016, 0.27, gem, 0.38, hero ? 0.285 : 0.84);
  }
  // Rigid tassets use the belt as their pivot. The mage's long skirt
  // hangs from the same belt but can gather when its owner crouches.
  function suspended(root, panel, x, y, z) {
    const pivot = new T.Group(),
      mesh = panel.bake();
    pivot.position.set(x, y, z);
    mesh.position.set(-x, -y, -z);
    pivot.add(mesh);
    root.add(pivot);
    return pivot;
  }
  function skirt(actor, upper, legs, u, t, run, wind) {
    if (u.fall) return;
    const hem = upper.userData.hem;
    if (hem) {
      // Counter-rotate the collar independently from a rotating chest.
      hem.quaternion.copy(upper.quaternion).invert();
      hem.rotateX(0.081 * run + 0.027 * Math.sin(2.14 * t));
      hem.rotateZ(0.031 * Math.sin(u.walk || 0) * run);
      hem.scale.y = 1;
      hem.updateWorldMatrix(true, false);
      const m = hem.matrixWorld.elements;
      const scale = actor.scale.y;
      const dip = 0.418 * Math.hypot(m[1], m[9]);
      hem.scale.y = Math.max(0.17, Math.min(1, (m[13] - 0.069 * scale - dip) / Math.max(0.06, m[5] * (hem.userData.drop ?? 0.944))));
    }
    if (wind) {
      upper.updateWorldMatrix(true, false);
      wind.project(upper.matrixWorld);
    }
    for (let i = 0; i < 2; i++) {
      const plate = upper.userData.flaps[i];
      const leg = legs[i],
        s = i ? 1 : -1;
      // The thigh raises the plate. The free side drops away from its
      // counterpart while the knee on the other side is in extension.
      const stride = Art.footing.tasset(upper, legs, i);
      plate.rotation.set(
        -0.057 - 0.67 * stride - 0.318 * Math.max(0, upper.rotation.x),
        -s * 0.087,
        s * (0.044 + 0.127 * stride) + 0.051 * Math.sin(2.45 * t),
      );
      if (wind) {
        // The bound panels catch air from below. Leave the thigh as
        // the inward stop and keep both fastenings fixed at the belt.
        const loose = (1 - 0.59 * run) * (1 - 0.57 * stride);
        const ripple = wind.speed * Math.sin(wind.phase + 0.73 * s);
        plate.rotation.x -= loose * (0.113 * Math.max(0, wind.z) + 0.032 * Math.abs(wind.x));
        plate.rotation.z += loose * (0.137 * wind.x + 0.019 * ripple);
      }
      if (upper.rotation.x > 0.289 || upper.parent.position.y < -0.17)
        Art.motion.stopAtGround(actor, plate, 0.071);
    }
  }
  function breastplate(p, display = false, bare = false) {
    const f = new Form(),
      { hero, boss, steel, edge, cloth, gem, mage } = p;
    const n = hero ? 24 : boss ? 17 : p.knell ? 16 : 8;
    const flaps = (f.group.userData.flaps = []);
    if (!hero) f.turn(
      mage ? cloth : leather,
      0,
      0,
      0,
      [
        [0.77, 0.35],
        [1.06, 0.295],
        [1.4, 0.231],
        [1.72, 0.357],
        [1.79, 0.089],
      ],
      0.74,
      n,
    );
    if (!hero) f.turn(
      mage ? cloth : steel,
      0,
      0,
      0,
      [
        [1.246, 0.249],
        [1.47, 0.297],
        [1.638, 0.367],
        [1.72, 0.326],
        [1.796, 0.151],
      ],
      0.731,
      n,
    );
    const gown = mage ? new Form() : null;
    if (hero) Art.attire.cuirass(f, p);
    else if (mage) {
      gown.turn(
        cloth,
        0,
        0,
        0,
        [
          [0.18, 0.394],
          [0.65, 0.346],
          [1.12, 0.266],
        ],
        0.87,
        11,
      );
      for (const y of [0.212, 0.28]) gown.rod(edge, 0, y, 0, 0.8, 0.033, 0.71);
    } else {
      for (let i = 0; i < 3; i++) {
        const r = 0.274 + i * 0.021;
        f.turn(
          steel,
          0,
          1.189 + i * 0.092,
          0.013,
          [
            [0, r],
            [0.024, r + 0.008],
            [0.108, r - 0.022],
          ],
          0.784,
          n,
        );
      }
      for (const s of [-1, 1]) {
        f.sweep(
          edge,
          [
            [s * 0.31, 1.7, 0.106, 0.022],
            [s * 0.201, 1.593, 0.246, 0.018],
            [0, 1.484, 0.248, 0.012],
          ],
          6,
        );
        f.sweep(
          edge,
          [
            [s * 0.27, 1.526, 0.11, 0.016],
            [s * 0.181, 1.421, 0.174, 0.012],
            [0, 1.364, 0.23, 0.008],
          ],
          5,
        );
        const pad = new T.LatheGeometry([new T.Vector2(0.175, 0.0), new T.Vector2(0.116, 0.28)], 8);
        f.mesh(pad, steel, s * 0.273, 0.846, 0.015, 0.91, 1, 1.27, 0, 0, s * 0.24);
      }
      f.rock(edge, 0, 1.572, 0.267, 0.182, 0.292, 0.066);
      f.rock(lit(gem), 0, 1.578, 0.299, 0.084, 0.151, 0.026);
    }
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [1.047, 0.315],
        [1.098, 0.315],
        [1.169, 0.306],
      ],
      0.792,
      n,
    );
    f.box(edge, 0, 1.106, 0.248, 0.161, 0.116, 0.039);
    f.box(black, 0, 1.106, 0.272, 0.096, 0.065, 0.016);
    for (const d of [-1, 1]) {
      f.box(leather, d * 0.207, 1.058, 0.211, 0.124, 0.141, 0.093, 0, d * 0.69);
      f.rock(edge, d * 0.217, 1.071, 0.259, 0.034, 0.035, 0.022);
      const flap = new Form();
      if (p.knell) Art.belfry.tasset(flap, p, d);
      else if (!hero) Art.panoply.tasset(flap, p, d);
      else {
        flap.face(cloth, [
          [d * 0.014, 1.04, 0.252],
          [d * 0.15, 1.04, 0.245],
          [d * 0.206, 0.691, 0.304],
          [d * 0.03, 0.58, 0.336],
        ]);
        flap.beam(edge, [d * 0.03, 0.59, 0.338], [d * 0.146, 0.668, 0.319], 0.026);
        const a = d;
        flap.beam(edge, [a * 0.034, 1.032, 0.256], [a * 0.045, 0.632, 0.336], 0.012);
        flap.beam(edge, [a * 0.128, 1.032, 0.25], [a * 0.187, 0.702, 0.31], 0.012);
        flap.beam(edge, [a * 0.045, 0.632, 0.337], [a * 0.187, 0.702, 0.311], 0.012);
        for (const s of [-1, 1]) {
          flap.beam(edge, [a * 0.093, 0.885, 0.285], [a * (0.095 + s * 0.042), 0.799, 0.306], 0.012);
          flap.beam(edge, [a * 0.104, 0.714, 0.321], [a * (0.095 + s * 0.042), 0.799, 0.306], 0.01);
        }
      }
      flaps.push(suspended(f.group, flap, d * 0.083, 1.04, 0.246));
    }
    if (hero) Art.attire.scarf(f, p, bare);
    else if (!p.knell) f.turn(cloth, 0, 0, 0, [
      [1.69, 0.29],
      [1.752, 0.365],
      [1.785, 0.296],
      [bare ? 1.801 : 1.848, 0.239],
      [bare ? 1.808 : 1.86, 0.132],
    ], 0.82, n);
    if (hero) {
      // The clasps, belt fittings and paired panels of the surcoat
      // stay attached to the moving upper body.
      for (const side of [-1, 1]) {
        const a = side;
        Art.attire.collet(f, p, a * 0.292, 1.753, 0.227, 0.044, 0.042, 0.117, true, a * 0.54);
        f.box(edge, a * 0.12, 1.11, 0.235, 0.017, 0.118, 0.019, 0, a * 0.3);
      }
      f.rock(edge, 0, 1.107, 0.285, 0.051, 0.064, 0.022);
    }
    if (display) {
      f.turn(
        edge,
        0,
        1.86,
        0,
        [
          [-0.009, 0.157],
          [0.008, 0.154],
          [0.017, 0.151],
          [0.015, 0.136],
          [0.008, 0.132],
          [-0.008, 0.131],
        ],
        0.863,
        24,
      );
      f.turn(
        leather,
        0,
        1.86,
        0,
        [
          [-0.079, 0.085],
          [-0.077, 0.126],
          [0.007, 0.134],
        ],
        0.863,
        24,
      );
      f.rod(black, 0, 1.805, 0, 0.247, 0.023, 0.237);
    } else if (bare) {
      Art.likeness.collar(f, p);
      f.rod(black, 0, 1.793, 0, 0.316, 0.026, 0.329);
    } else if (hero) {
      f.turn(Art.links(0x3e3939),0,0,-.005,[
        [1.795,.191],[1.832,.165],[1.884,.153],[1.925,.148],[1.977,.161]
      ],1.069,28);
      for(const y of [1.884,1.892,1.944])f.hoop(leather,0,y,-.005,.154,.006,pi/2,0,0,28);
    } else if (!p.knell) f.rod(black, 0, 1.865, 0, 0.284, 0.22, 0.294);
    if (hero || boss) {
      f.sweep(
        edge,
        [
          [-0.316, 1.787, 0.147, 0.011],
          [-0.195, 1.702, 0.229, 0.013],
          [0, 1.667, 0.278, 0.012],
          [0.195, 1.702, 0.229, 0.013],
          [0.316, 1.787, 0.147, 0.011],
        ],
        6,
      );
      for (const d of [-1, 1]) f.rock(edge, d * 0.293, 1.754, 0.151, 0.127, 0.132, 0.068);
    }
    if (!hero && !p.knell) {
      regalia(f, p, gown);
      Art.panoply.harness(f, p, gown);
      Art.panoply.mantle(f, p);
    }
    if (mage) f.group.userData.hem = suspended(f.group, gown, 0, 1.12, 0);
    return f.bake();
  }
  function leg(p, d, bootPart = p, stand = -1) {
    const f = new Form(),
      boot = new Form(),
      { hero, boss, steel, edge } = p;
    const n = p.knell ? 14 : hero || boss ? 10 : 7;
    f.turn(
      hero ? Art.links(0x4c5164) : leather,
      0,
      0,
      0,
      [
        [-0.5, 0.094],
        [-0.267, hero ? 0.14 : 0.129],
        [0, 0.147],
      ],
      1.02,
      n,
    );
    f.turn(
      steel,
      0,
      0,
      0.012,
      [
        [-0.35, hero ? 0.113 : 0.127],
        [-0.28, 0.143],
        [-0.115, 0.155],
      ],
      1.09,
      n,
    );
    if (hero) Art.attire.poleyn(f, boot, p, d);
    else {
      // Cut the mail around the knee pivot, clear of the rotating thigh
      // cuff. The two last folds turn under the poleyn on a deep step.
      boot.turn(
        Art.links(0x434046),
        0,
        0,
        0,
        [
          [-0.066, 0.11],
          [-0.03, 0.118],
          [-0.009, 0.113],
          [0.019, 0.115],
          [0.057, 0.091],
          [0.082, 0],
        ],
        1.079,
        p.knell ? n : 8,
      );
      if (p.knell || p.mage) {
        boot.turn(
          p.steel,
          0,
          0,
          0,
          [
            [-0.486, 0.102],
            [-0.395, 0.085],
            [-0.141, 0.132],
            [-0.038, 0.118],
          ],
          1.04,
          n,
        );
      }
      if (p.mage) {
        boot.turn(
          edge,
          0,
          0,
          0,
          [
            [-0.142, 0.127],
            [-0.138, 0.14],
            [-0.11, 0.137],
            [-0.106, 0.122],
          ],
          1.079,
          n,
        );
        boot.rod(edge, 0, -0.397, 0, 0.202, 0.034, 0.22);
        boot.rock(steel, 0, -0.045, 0.086, 0.268, 0.304, 0.249);
        boot.rock(edge, 0, -0.036, 0.205, 0.107, 0.167, 0.052);
      }
    }
    const foot = new Form();
    if (hero) Art.legArmor.forge(foot, bootPart, d);
    if (hero || boss) {
      // Segmented soles and recessed hobnails under the moving foot.
      // Leave the arch unsupported between heel and forefoot.
      if (hero && bootPart.sole) Art.attire.outsole(foot, bootPart);
      else {
        const tread = Art.hide(0x352525);
        for (const side of [-1, 1]) {
          for (const z of [-0.112, -0.07, 0.034, 0.083, 0.132, 0.181, 0.224]) {
            const width = 0.105 - Math.max(0, Math.abs(z - 0.061) - 0.088) * 0.314;
            foot.box(tread, side * width * 0.57, -0.616, z, width, 0.022, 0.035, 0, side * 0.213, 0);
          }
          for (const z of [-0.097, 0.038, 0.135, 0.209]) {
            if (boss) Art.hostArmor.hobnail(foot, bootPart.edge, side * 0.061, z);
            else foot.rod(bootPart.edge, side * 0.061, -0.625, z, 0.023, 0.007, 0.023);
          }
        }
      }
    }
    if (stand === 3) {
      const cuff = new Form();
      Art.attire.stride(cuff, bootPart, d, true);
      const band = cuff.bake(), shoe = foot.bake();
      Art.physique.boot(band, shoe);
      band.add(shoe);
      return band;
    }
    if (stand === 11) {
      const plate = boot;
      Art.attire.stride(plate, p, d, false);
      plate.rod(edge, 0, -0.447, 0, 0.217, 0.036, 0.216);
      // The mail gusset is continuous with the articulated knee.
      // On a stand only the lining inside the top course is exposed.
      plate.turn(
        leather,
        0,
        0,
        0,
        [
          [-0.05, 0.084],
          [0.059, 0.096],
          [0.075, 0.098],
          [0.08, 0.095],
          [0.073, 0.081],
          [0.025, 0.067],
        ],
        1.061,
        16,
      );
      plate.rod(black, 0, 0.021, 0, 0.143, 0.018, 0.151);
      const guard = plate.bake();
      Art.physique.boot(guard);
      return guard;
    }
    if (p.knell) Art.belfry.greaves(foot, boot, f, p, d);
    else if (!hero) Art.panoply.sabatons(foot, boot, f, p, d);
    const thigh = f.bake(),
      shin = boot.bake();
    thigh.position.set(d * 0.169, 1.097, 0);
    shin.position.y = -0.475;
    thigh.add(shin);
    // The sabaton can now roll through a heel strike without bending
    // the greave. Preserve the existing bind coordinates of ornaments.
    const ankle = new T.Group(),
      shoe = foot.bake();
    ankle.position.y = -0.475;
    shoe.position.y = 0.475;
    ankle.add(shoe);
    shin.add(ankle);
    return { thigh, shin, ankle, shoe };
  }
  // The inner half of the palm lining is enclosed by the leather pad.
  // Keep the same six exposed meridians and the original hide grain.
  const palmLining = new T.SphereGeometry(0.5, 6, 8, pi, pi);
  const liningUV = palmLining.attributes.uv;
  for (let i = 0; i < liningUV.count; i++) liningUV.setX(i, (1 + liningUV.getX(i)) * 0.5);

  // The four curled fingers share the weapon's grip frame. Riveted caps
  // sit on the proximal joints. The leather thumb wraps over from the
  // other side. A caster instead opens the off hand around its light.
  function glove(p, d, casting, archer) {
    const f = new Form();
    const plated = p.hero || p.boss || p.elite || p.knell;
    const metal = p.steel,
      edge = p.edge;
    const padding = Art.hide(p.hero ? 0x412526 : p.mage ? 0x291921 : 0x38271d);
    const skin = Art.hide(p.hero ? 0x765143 : p.mage ? 0x55424a : 0x735543);
    f.rock(padding, d * 0.068, -0.003, -0.014, 0.119, 0.221, 0.156);
    f.rock(padding, 0, 0, -0.056, 0.169, 0.214, 0.11);
    if (plated) {
      // Gusset of oiled leather over the palm. Two crossed stays join
      // the side seam under the heel where the guard cannot catch.
      f.orb(skin, d * 0.018, -0.009, -0.078, 0.186, 0.191, 0.104);
      if (p.crowned) f.mesh(palmLining, padding, d * 0.014, -0.009, -0.097, 0.158, 0.162, 0.081);
      else f.orb(padding, d * 0.014, -0.009, -0.097, 0.158, 0.162, 0.081);
      // Lay the welt against the same oval as the lining on both
      // hands. Each stitch passes into it at both ends.
      const seam = (a, z) => [d * (0.014 + 0.058 * Math.cos(a)), -0.009 + 0.059 * Math.sin(a), z];
      // Mirroring the winding places a different arc inside each lining.
      const buried = p.crowned ? [3, d < 0 ? 5 : 4] : null;
      f.sweep(skin, Array.from({ length: 21 }, (_, i) => [...seam((i * pi) / 10, -0.122), 0.004]), 5, buried);
      for (let i = 0; i < 16; i++) {
        const a = (i * pi) / 8;
        f.beam(0xc2976d, seam(a - 0.081, -0.125), seam(a + 0.081, -0.125), 0.0036);
      }
      for (const k of [-1, 1]) {
        f.sweep(
          skin,
          [
            [...seam(pi - k * 0.79, -0.122), 0.006],
            [d * 0.014, -0.009, -0.137, 0.008],
            [...seam(-k * 0.79, -0.122), 0.006],
          ],
          4,
        );
      }
      f.rock(edge, d * 0.014, -0.009, -0.139, 0.032, 0.033, 0.017);
    }
    if (p.hero) Art.vambrace.hand(f, p, d);
    else if (plated) {
      f.rock(metal, d * 0.104, 0, -0.018, 0.061, 0.211, 0.152);
      f.beam(edge, [d * 0.124, -0.08, -0.024], [d * 0.133, 0.084, -0.029], 0.011);
    }
    if (casting && Art.hostArmor.gauntlet(f, p, padding, skin)) return f;
    for (let j = 0; j < 4; j++) {
      const y = 0.068 - j * 0.046;
      const r = j === 3 ? 0.018 : 0.0215;
      const q = j === 3 ? 0.78 : j === 0 ? 0.93 : 1;
      const loose = casting ? 1 : archer && j < 2 ? 0.399 : 0;
      const joint = 0.071 + 0.024 * loose;
      const z = (0.091 + 0.059 * loose) * q;
      const x = d * (-0.038 + 0.125 * loose);
      const end = (0.015 + 0.166 * loose) * q;
      const tip = d * (-0.073 + 0.118 * loose);
      const gap = (1.62 - j) * loose * 0.022;
      f.sweep(
        padding,
        [
          [d * 0.083, y, -0.028, r * 1.18],
          [d * 0.081, y, 0.045, r * 1.16],
          [d * 0.056, y + gap * 0.38, joint, r * 1.09],
          [d * 0.015, y + gap * 0.54, z, r],
          [x, y + gap, z - 0.012, r * 0.94],
          [tip, y + gap * 1.3, end, r * 0.73],
        ],
        6,
      );
      f.rock(skin, tip, y + gap * 1.3, end, 0.032, 0.035, 0.029);
      f.sweep(
        plated ? metal : skin,
        [
          [d * 0.109, y, 0.009, 0.018],
          [d * 0.102, y, 0.057, 0.022],
          [d * 0.068, y + gap * 0.38, joint + 0.02, 0.021],
          // A continuous cap rolls over the last knuckle. The same
          // contour extends along the open casting or drawing hand.
          [d * 0.035, y + gap * 0.54, z + 0.016, 0.017],
          [d * 0.016 + 0.54 * x, y + gap * 0.79, z + 0.019, 0.018],
          [x, y + gap, z + 0.009, 0.017],
          [0.36 * x + 0.64 * tip, y + gap * 1.15, 0.75 * (z - 0.011) + 0.25 * end, 0.014],
        ],
        6,
      );
      if (plated) {
        f.rock(edge, d * 0.093, y, joint + 0.012, 0.018, 0.016, 0.016);
        f.rock(edge, d * 0.055, y + gap * 0.42, joint + 0.034, 0.013, 0.015, 0.01);
        f.rock(edge, x, y + gap, z + 0.023, 0.014, 0.016, 0.009);
      }
    }
    const top = casting ? 0.143 : 0.096;
    f.sweep(
      padding,
      [
        [d * 0.023, 0.02, -0.073, 0.035],
        [-d * 0.063, 0.043, -0.048, 0.038],
        [-d * 0.093, top, -0.017, 0.033],
        [-d * 0.086, top, 0.05, 0.029],
        [-d * 0.058, 0.056, 0.086, 0.018],
      ],
      7,
    );
    f.rock(plated ? metal : skin, -d * 0.096, top, 0.035, 0.056, 0.055, 0.076, 0.086, d * 0.338);
    f.rock(skin, -d * 0.061, 0.058, 0.086, 0.043, 0.057, 0.036);
    return f;
  }
  function grip(arm, vault) {
    arm.fist.quaternion.copy(arm.weapon.quaternion);
    if (arm.hasShield && !vault) {
      // Rotate around the centre of the wrapped grip, rather than
      // rotating the plate through the fingers during a block.
      arm.weapon.position
        .set(0, 0, Art.craft.gripDepth)
        .applyQuaternion(arm.weapon.quaternion)
        .add(arm.fist.position);
    }
  }
  // A dropped weapon and a cased weapon share the same grip, alloy,
  // sockets and maker's mark. Neither needs a discarded arm and glove.
  function handpiece(p, d, held, stand, hasShield, field = false) {
    if (p.knell && d > 0) return Art.knell.hand(p);
    const { hero, mage, gem } = p;
    const item = new Form();
    if (mage) {
      if (d < 0) Art.armaments.staff(item, p);
      else if (!Art.hostArmor.grip(item, p)) {
        item.rock(lit(gem), 0, 0.1, 0.11, 0.172, 0.218, 0.18);
        item.glow(0, 0.13, 0.11, gem, 0.81, 0.8);
      }
    } else if (hero) {
      if (hasShield) {
        if (held.skin) Art.attire.shield(item, held);
        else {
          shield(item, held);
          Art.attire.socketMarks(item, held, -0.078, -0.191, 0.201, false);
        }
      } else if (held.skin === 1) Art.attire.axe(item, held);
      else if (held.skin === 2) Art.attire.hammer(item, held);
      else if (held.skin === 3) Art.longarms.bow(item, held, stand === 0);
      else if (held.skin === 4) Art.longarms.staff(item, held);
      else if (held.skin === 5) Art.polearms.halberd(item, held);
      else if (held.skin === 6) Art.polearms.twins(item, held, stand === 0, field);
      else {
        blade(item, held);
        Art.attire.socketMarks(item, held, 0, 0.471, 0.076);
      }
    } else if (p.vault && Art.bestiary.heirloom(item, p, d)) {
      // The keeper carries the weapon shown on the seal.
    } else if (p.knell) Art.belfry.weapon(item, p);
    else if (hasShield) shield(item, p);
    else Art.armaments.weapon(item, p);
    if (hero && hasShield && held.edging) Art.attire.edging(item, held);
    if (hasShield && held.honor) Art.insignia.shield(item, held);
    if (hasShield && held.device) Art.emblems.relief(item, held);
    if (hero && !hasShield && held.skin !== 6 && held.skin !== 3) Art.attire.ballast(item, held);
    if (hero && (hasShield || held.skin !== 6 || stand !== 0)) Art.attire.bindSeal(item, held, hasShield);
    const weapon = item.bake();
    if (hero && !hasShield) Art.physique.reforge(weapon, held.skin);
    return weapon;
  }
  function arm(p, d, palm = p, held = p, stand = -1, field = false) {
    const { hero, boss, steel, edge, gem, mage, zone } = p;
    const hasShield = d > 0 && !mage && !p.knell && (!(boss && zone === 0) || p.vault);
    if (stand === 0 || stand === 9) return handpiece(p, d, held, stand, hasShield, field);
    const f = new Form(),
      fore = new Form();
    const n = hero ? 20 : boss ? 16 : p.knell ? 14 : 7;
    if (p.crest && !p.skin) fins(f, p, d);
    if (hero) {
      // Compressed mail at the elbow opens over the biceps. Give the
      // exposed rings a rounded shoulder and darken under each lame.
      const courses = [
        [-0.405, 0.094, 0.55],
        [-0.374, 0.103, 0.62],
        [-0.338, 0.11, 0.82],
        [-0.313, 0.119, 1.094],
        [-0.291, 0.115, 0.696],
        [-0.27, 0.122, 1.066],
        [-0.232, 0.128, 0.713],
        [-0.206, 0.126, 0.489],
        [-0.124, 0.13, 0.667],
        [0.032, 0.13, 0.368],
      ];
      Art.craft.relief(
        (v) => new T.Vector3().fromArray(v),
        f,
        p.mail,
        n,
        courses.length - 1,
        (i, j) => {
          const a = (i * tau) / n,
            [y, r, shadow] = courses[j];
          const seam = Math.sin(a * 4 + 0.618 * j);
          return [r * Math.sin(a), y + 0.006 * seam, r * Math.cos(a), shadow * (0.9 + 0.16 * seam)];
        },
        { wrap: true, normal: [16, 7], fast: [10, 5] },
      );
    } else
      f.turn(
        leather,
        0,
        0,
        0,
        [
          [-0.405, 0.095],
          [-0.124, 0.13],
          [0.032, 0.132],
        ],
        1,
        n,
      );
    for (let i = 0; i < 3; i++) {
      const y = -0.244 + 0.095 * i,
        r = 0.145 + i * 0.019;
      f.turn(
        steel,
        0,
        y,
        0,
        [
          [0, r],
          [0.026, r + 0.012],
          [0.14, r - 0.021],
        ],
        1.082,
        n,
      );
    }
    // The pauldrons are built in dished layers, with a separate rolled gilded rim.
    f.turn(
      mage ? p.cloth : steel,
      0.023 * d,
      0,
      0,
      [
        [-0.08, 0.205],
        [-0.016, 0.209],
        [0.083, 0.176],
        [0.14, 0.102],
        [0.156, 0],
      ],
      1.225,
      n,
    );
    f.turn(
      edge,
      d * 0.023,
      0,
      0,
      hero
        ? [
            [-0.071, 0.21],
            [-0.062, 0.218],
            [-0.054, 0.218],
            [-0.041, 0.211],
          ]
        : [
            [-0.079, 0.209],
            [-0.063, 0.218],
            [-0.032, 0.212],
          ],
      1.24,
      n,
    );
    if (hero || boss) {
      for (let i = -1; i <= 1; i++)
        f.rock(
          p.tailored && !p.skin ? lit(gem) : edge,
          0.158 * i + (hero ? 0.023 * d : 0),
          -0.051,
          (hero ? 0.265 : 0.259) - 0.085 * Math.abs(i),
          0.039,
          0.044,
          0.044,
        );
      if (hero) Art.attire.pauldron(f, p, d);
      else f.sweep(
        edge,
        [
          [0, -0.041, 0.256, 0.018],
          [0, 0.118, 0.132, 0.019],
          [0, 0.174, -0.004, 0.021],
          [0, 0.106, -0.15, 0.012],
        ],
        6,
      );
      if (hero) {
        // Roll the edge of the two exposed lames using the same
        // elliptical profile and segment angles as the steel beneath.
        for (let i = 0; i < 2; i++) {
          const y = -0.244 + 0.095 * i,
            r = 0.145 + i * 0.019;
          f.turn(
            edge,
            0,
            y,
            0,
            [
              [0.016, r + 0.007],
              [0.022, r + 0.016],
              [0.026, r + 0.016],
              [0.032, r + 0.011],
            ],
            1.082,
            n,
          );
          for (let k = -1; k < 4; k++) {
            const a = (k * tau) / n;
            const x = d * (r + 0.007) * Math.sin(a),
              z = (r + 0.007) * 1.082 * Math.cos(a);
            f.rock(link, x, y + 0.049, z, 0.021, 0.019, 0.021);
            f.rock(
              edge,
              x + d * 0.004 * Math.sin(a),
              y + 0.049,
              z + 0.004 * Math.cos(a),
              0.012,
              0.012,
              0.012,
            );
          }
        }

        // Flush studs on the rolled edge.
        for (const flank of [-1, 1]) {
          const a = d * 0.023;
          for (let i = 0; i < 3; i++) {
            const u = 0.21 + i * 0.276;
            f.rock(link, a + flank * 0.218 * Math.sin(u), -0.051, 0.267 * Math.cos(u), 0.018, 0.018, 0.018);
          }
        }
        if (p.grade > 0 && !p.skin && !p.crest && !p.honor) {
          for (let j = 0; j < p.grade; j++) {
            const z = 0.199 - 0.121 * j;
            const high = 0.073 + 0.061 * j;
            f.sweep(
              edge,
              [
                [d * 0.098, 0.012, z, 0.026],
                [d * 0.181, 0.079, z - 0.025, 0.036],
                [d * (0.229 + 0.014 * j), high + 0.079, z - 0.094, 0.001],
              ],
              6,
            );
          }
        }
      }
      if (boss)
        for (let i = -1; i <= 1; i++) {
          const x = d * (0.13 + 0.05 * i);
          f.sweep(
            i === 0 ? edge : steel,
            [
              [x, 0.067, i * 0.108, 0.065],
              [x + 0.096 * d, 0.198, i * 0.145, 0.044],
              [x + 0.175 * d, 0.284 - i * 0.064, i * 0.184, 0.002],
            ],
            6,
          );
        }
    }
    if (hero) Art.attire.sleeveEnd(f, p);
    if (stand === 5) {
      // The elbow belongs to the arm, not to the detached shoulder.
      Art.attire.shoulders(f, p, d);
      return f.bake();
    }
    if (hero) Art.vambrace.collar(f, p, d);
    else f.rock(steel, 0, -0.423, 0, 0.231, 0.231, 0.238);
    fore.turn(
      hero && palm.skin === 2 ? palm.mail : palm.steel,
      0,
      0,
      0,
      [
        [-0.34, 0.087],
        [-0.278, 0.104],
        [-0.129, 0.126],
        [-0.067, 0.115],
        [-0.045, 0.096],
      ],
      1,
      n,
    );
    if (hero) Art.attire.bracer(fore, palm, d);
    else {
      fore.rod(palm.edge, 0, -0.303, 0, 0.215, 0.049, 0.213);
      fore.rod(palm.tailored ? palm.panel : palm.edge, 0, -0.108, 0, 0.252, 0.034, 0.25);
    }
    if (hero) Art.vambrace.wrist(fore, palm);
    else fore.rod(leather, 0, -0.36, 0, 0.157, 0.134, 0.16);
    fore.rod(palm.edge, 0, -0.348, 0, 0.189, 0.019, 0.188);
    if (!hero && stand !== 6) fore.rock(leather, 0, -0.379, 0, 0.175, 0.154, 0.168);
    if (hero || boss) {
      for (const k of [-1, 1]) {
        fore.sweep(
          palm.edge,
          [
            [k * 0.069, -0.307, 0.081, 0.007],
            [k * 0.076, -0.212, 0.084, 0.007],
            [k * 0.086, -0.091, 0.091, 0.007],
          ],
          5,
        );
        for (let i = 0; i < 3; i++)
          fore.rock(
            palm.tailored ? lit(palm.gem) : palm.edge,
            k * (0.086 + 0.011 * i),
            -0.267 + i * 0.069,
            -0.063,
            0.022,
            0.02,
            0.025,
          );
      }
      fore.turn(
        leather,
        0,
        -0.34,
        0,
        [
          [0, 0.08],
          [-0.021, 0.093],
          [-0.028, 0.087],
          [-0.042, 0.087],
        ],
        1,
        14,
      );
    }
    if (p.knell) Art.belfry.sleeve(f, fore, p, d);
    else if (!hero) Art.panoply.arms(f, fore, p, d);
    const hand = glove(palm, d, mage && d > 0, hero && held.skin === 3 && d < 0);
    if (stand === 6) {
      Art.attire.hands(fore, palm);
      fore.rod(black, 0, -0.097, 0, 0.223, 0.015, 0.223);
      fore.turn(
        palm.edge,
        0,
        0,
        0,
        [
          [-0.063, 0.118],
          [-0.043, 0.108],
          [-0.039, 0.105],
          [-0.039, 0.092],
          [-0.052, 0.086],
        ],
        1,
        24,
      );
      fore.turn(
        leather,
        0,
        0,
        0,
        [
          [-0.041, 0.092],
          [-0.046, 0.088],
          [-0.097, 0.099],
        ],
        1,
        24,
      );
      fore.hoop(palm.edge, 0, -0.382, 0, 0.088, 0.004, pi / 2, 0, 0, 20);
      const fist = Art.craft.mount(fore.group, hand);
      const guard = fore.bake();
      Art.physique.gauntlet(guard, fist);
      return guard;
    }
    const weapon = handpiece(p, d, held, stand, hasShield);
    const upper = f.bake(),
      lower = fore.bake();
    upper.position.set(d * 0.39, 1.646, 0);
    lower.position.set(0, -0.416, 0);
    weapon.position.set(hasShield ? 0.066 : 0, -0.428, hasShield ? 0.028 : 0);
    upper.add(lower);
    lower.add(weapon);
    const fist = Art.craft.mount(lower, hand, 0, -0.428, 0);
    return { upper, lower, weapon, hasShield, fist };
  }
  function rigging(root, p) {
    const backplate = new T.Group();
    backplate.position.y = 0.43;
    backplate.scale.set(0.772, 0.864, 0.826);
    root.add(backplate);
    return Art.insignia.sails(backplate, p);
  }
  // The case reuses the actual bind-pose equipment. Keep a single part
  // centered on the spindle while orbiting, even for asymmetric shapes.
  function fitting(kit, i, flag, underside = false, field = false) {
    const p = kit[i],
      A = Art.attire;
    const model = new T.Group(),
      tray = new T.Group(),
      f = new Form();
    let compress = null,
      spring = null;
    let tilt = 0,
      twist = 0;
    switch (i) {
      case 0:
      case 5:
      case 6:
      case 9: {
        const piece = arm(kit[5], i === 9 ? 1 : -1, kit[6], p, i, field);
        if (i === 5) Art.physique.shoulder(piece, -1);
        model.add(piece);
        if (i === 0) twist = -0.31;
        if (i === 6) twist = -0.314;
        if (i === 6 && p.spring) spring = Art.mainspring.fit(piece, p, -1);
        break;
      }
      case 1: {
        const coat = breastplate(p, true);
        compress = A.chest(coat, p);
        Art.physique.chest(coat);
        model.add(coat);
        break;
      }
      case 2:
        A.ring(f, p, true);
        model.add(f.bake());
        tilt = -0.525;
        twist = 0.183;
        break;
      case 3:
      case 11: {
        for (const d of [-1, 1]) {
          const piece = leg(kit[11], d, kit[3], i);
          if (i === 3 && underside) {
            tilt = -1.286;
            twist = -0.143;
          }
          piece.position.set(0.153 * d, 0, -0.044 * d);
          piece.rotation.y = 0.158 * d;
          model.add(piece);
        }
        break;
      }
      case 4: {
        helm(f, p);
        const head = f.bake();
        Art.physique.helm(head);
        model.add(head);
        break;
      }
      case 7:
        A.belt(model, p);
        Art.physique.chest(model);
        break;
      case 8: {
        if (flag) {
          model.add(Art.emblems.banner(flag, false));
          break;
        }
        if (p.honor) rigging(model, p)(0.62, 0);
        const cape = mantle(p.cloth, p.border, false, true, p.skin, p.soul, false, p.device, p.polish, p.hem, 0, true);
        A.pinMark(cape, p);
        model.add(cape);
        model.rotation.y = pi;
        break;
      }
      case 10:
        A.pendant(model, p, true);
        break;
    }
    const actor = new T.Group();
    model.rotation.x = tilt;
    model.rotation.z = twist;
    tray.add(model);
    actor.add(tray);
    // Exclude additive halos from the size of the object on display.
    model.updateMatrixWorld(true);
    const bounds = new T.Box3();
    model.traverse((o) => {
      if (o.isMesh && o.castShadow) bounds.expandByObject(o, true);
    });
    const size = bounds.getSize(new T.Vector3());
    const scale = Math.min(2.098 / size.x, 2.317 / size.y, 2.181 / size.z);
    bounds.getCenter(model.position).negate();
    tray.scale.setScalar(scale);
    tray.position.y = 1.392;
    if (i === 9) actor.userData.grip = model;
    if (i !== 8) {
      const bake = Art.articulate(actor, !field);
      bake();
      if (compress || spring)
        actor.userData.pose = (unit) => {
          compress?.(unit.padding);
          spring?.(unit);
          bake();
        };
    }
    return actor;
  }
  // The tuft trails changes of bearing. Turn about the crimped end
  // of the feathers, so the brass keeper never slips on the sallet.
  function featherSpring(fan) {
    const pivot = new T.Vector3(0, 0.249, -0.024);
    let yaw = 0,
      velocity = 0,
      twist = 0,
      clock = -1;
    return (unit, t, bearing, run, dash, step) => {
      const dt = t - clock;
      const delta = Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw));
      if (clock < 0 || dt < 0 || dt > 0.24 || Math.abs(delta) > 1.4) {
        twist = velocity = 0;
      } else if (dt > 0) {
        const drag = Math.max(-0.147, Math.min(0.147, (-0.026 * delta) / dt));
        const spring = 13,
          damping = Math.exp(-spring * dt);
        const offset = twist - drag,
          slope = velocity + spring * offset;
        velocity = (velocity - spring * slope * dt) * damping;
        twist = drag + (offset + slope * dt) * damping;
      }
      clock = t;
      yaw = bearing;
      const pulse = Math.min(1, (unit.reaction?.life || 0) * 3);
      const live = unit.fall ? 0 : 1;
      fan.rotation.set(
        live *
          (0.016 * Math.sin(t * 3.7) +
            0.065 * run +
            0.081 * dash -
            0.067 * step +
            0.027 * pulse * Math.sin(29 * t)),
        live * (twist + 0.025 * Math.sin(t * 2.61) + 0.047 * step),
        live * (0.014 * Math.cos(t * 4.1) - 0.205 * twist),
      );
      fan.position.copy(pivot).applyQuaternion(fan.quaternion).negate().add(pivot);
    };
  }
  return function warrior(kind = -1, zone = -1, equip = [], studio = false, tide = null, variant = {}) {
    const hero = kind === -1,
      boss = kind === 2,
      mage = kind === 1;
    const tier = equip[0]?.tier || 0,
      grade = equip[1]?.tier || 0,
      temper = equip[0]?.plus || 0;
    const crestLevel = hero ? tide?.crest || 0 : 0;
    const sea = crestLevel ? Art.beaconFinishes[tide.style] : null;
    const plate = grade === 0 ? 0x677d91 : [0, 0x365575, 0x343657, 0x282d48][grade];
    let gem =
      sea?.light ??
      (hero
        ? [0x9eecff, 0x45beff, 0xd698ff, 0xffb74e][tier]
        : (boss && variant.vault ? [0xffc166, 0xff4643, 0xd295ff] : [0xa5ff86, 0xff711f, 0x75faff])[zone]);
    let cloth =
      sea?.cloth ??
      (hero
        ? 0xb41628
        : (boss && variant.vault ? [0x67402a, 0x632448, 0x543987] : [0x284b36, 0x912616, 0x214583])[zone]);
    const border = hero ? (sea ? 0xf2c577 : 0xe2b45f) : [0xb3a06e, 0xd68034, 0x97cdee][zone];
    const p = {
      hero,
      elite: variant.elite || 0,
      knell: kind === 0 && !!variant.knell,
      vault: boss && !!variant.vault,
      crowned: boss && !variant.vault && !variant.night,
      boss,
      mage,
      tier,
      grade,
      gem,
      cloth,
      zone,
      temper,
      crest: crestLevel,
      beacon: sea?.light,
      sabaton: hero ? alloy([0x637482, 0x537e93, 0x786385, 0x967141][equip[3]?.tier || 0]) : link,
      sigil: sea ? gem : hero ? [0x8eddfe, 0x36c6ff, 0xcf8dff, 0xff9b3c][equip[2]?.tier || 0] : gem,
      edge: alloy(grade === 3 ? 0xffce71 : border),
      steel: hero
        ? Art.chased(sea ? [0x183b52, 0x633640, 0x343061][tide.style] : plate)
        : boss
          ? Art.chased([0x324841, 0x44313b, 0x314d64][zone])
          : alloy([0x4a5148, 0x44373b, 0x4d657a][zone]),
    };
    if(!hero&&variant.night){
      Art.nightmask.palette(p,variant);
      gem=p.gem;
      cloth=p.cloth;
    }
    if (!hero) {
      Art.foeTailor.palette(p);
      if (p.knell) {
        Art.knell.palette(p);
        gem = p.gem;
      }
      cloth = p.cloth;
    }
    const kit = hero ? Art.attire.parts(p, equip) : null;
    if (kit && variant.regalia?.badges) Art.insignia.bind(kit, variant.regalia);
    if (kit && variant.regalia?.device) {
      const H = FrostHeraldry;
      kit[8].device = H.worn(variant.regalia.device, H.cloth);
      kit[9].device = H.worn(variant.regalia.device, H.shield);
    }
    if (kit && studio && variant.portrait)
      return Art.likeness.bust(kit, variant.likeness, helm, breastplate, arm, variant.audition, variant.badgeFast, variant.raidBadge);
    if (kit && studio && Number.isInteger(variant.part))
      return fitting(kit, variant.part, variant.deviceFlag, variant.underside, variant.field);
    const actor = new T.Group(),
      body = new T.Group(),
      hat = new Form();
    function forge() {
      return {
        upper: breastplate(kit?.[1] || p, false, hero && !!variant.likeness?.helm),
        legs: [-1, 1].map((d) => leg(kit?.[11] || p, d, kit?.[3] || p)),
        arms: [-1, 1].map((d) => arm(kit?.[5] || p, d, kit?.[6] || p, kit?.[d < 0 ? 0 : 9] || p)),
      };
    }
    const { upper, legs, arms } = variant.uniform ? variant.uniform(kind, forge) : forge();
    if (hero && variant.likeness) actor.userData.appearance = variant.likeness;
    // The live pier uses the studio's detail with the field rig's
    // expressions, cloth contacts and two planted feet.
    const fieldMotion = !studio || !!variant.pier;
    const channels = hero && fieldMotion && variant.likeness?.helm ? [] : null;
    if (p.knell) Art.knell.helm(hat, p);
    else if (variant.night && !hero) Art.nightmask.helm(hat, p);
    else helm(hat, kit?.[4] || p, actor.userData.appearance, studio, channels);
    const head = hat.bake();
    const plume = hero && head.getObjectByName("sallet-feathers");
    // Visor rays use the first piece on the head joint. Keep the plume
    // after the fixed shell in the articulated draw and the contact list.
    if (plume) head.add(plume);
    const flutter = plume ? featherSpring(plume) : null;
    const expression = channels ? Art.likeness.animate(head, channels) : null;
    if (expression) actor.userData.expression = expression;
    head.position.set(0, 2.021, 0);
    let armorMotion = hero
      ? Art.attire.dress(kit, upper, arms, legs, studio)
      : p.knell
        ? null
        : variant.night
          ? Art.nightmask.dress(p, head, upper, arms)
          : Art.bestiary.dress(p, head, upper, arms, legs);
    if (hero) Art.physique.fit(upper,arms,legs,head,actor.userData.appearance);
    if (hero && variant.raidBadge) Art.raidBadge?.pin(upper,variant.raidBadge);
    if (variant.pier) actor.userData.pierHead = head;
    const cape = mantle(
      kit?.[8].cloth ?? cloth,
      kit?.[8].border ?? border,
      zone === 2,
      hero || boss || p.knell,
      kit?.[8].skin ?? (p.knell ? 2 : undefined),
      kit?.[8].soul,
      kit?.[0].skin === 3,
      kit?.[8].device,
      kit?.[8].polish,
      kit?.[8].hem,
      kit ? Art.brocade.ranks(equip) : 0,
      hero,
    );
    if (kit) Art.attire.pinMark(cape, kit[8]);
    const gadget = hero && variant.gadget ? FrostFX.gadgets.bind(cape, variant.gadget, studio) : null;
    if (gadget) actor.userData.gadget = gadget;
    const sails = kit?.[8].honor ? rigging(upper, kit[8]) : null;
    const talisman =
      hero && variant.talisman ? Art.trinket.bind(upper, variant.talisman, studio, kit[7].skin) : null;
    if (talisman) actor.userData.talisman = talisman;
    const settleCloth = !fieldMotion
      ? null
      : Art.drape?.bind(cape, legs, arms, [1, 0.834, 1.23][kit?.[8].skin ?? 0], hero);
    const breeze = hero && !studio && settleCloth ? Art.drape.breeze() : null;
    upper.add(cape, head, ...arms.map((a) => a.upper));
    body.add(upper, ...legs.map((l) => l.thigh));
    const shade = fieldMotion ? Art.shadow(2.34, 2.48, 0.86) : Art.shadow(1.98, 1.41, 0.86);
    actor.add(body, shade);
    if (boss) actor.scale.setScalar(p.vault ? 1.746 : 1.68);
    else if (!hero) actor.scale.setScalar(p.knell ? 1.138 : p.elite ? 1.038 : 0.91);
    actor.userData.champion = hero || boss;
    // Capture the physical shield before fitting a two-hand grip or bow.
    if (hero) {
      actor.userData.buckler = arms[1].weapon;
      actor.userData.mantle = upper;
      if (FrostShieldRush.freeHand(kit[0].skin)) actor.userData.boardSkin = kit[9].skin;
    }
    const longarms =
      !hero || kit[0].skin < 3
        ? null
        : kit[0].skin < 5
          ? Art.longarms.rig(upper, arms, kit[0], studio)
          : Art.polearms.rig(upper, arms, kit[0], studio);
    if (!hero) {
      Art.plates.soldier(actor, upper, arms, p);
      Art.foeTailor.fit(actor, p, upper, head, arms, legs, cape);
      if (p.knell) armorMotion = Art.knell.dress(actor, p, upper, head, arms, legs);
    }
    actor.userData.hilt = arms[0].weapon;
    if (hero && kit[0].skin === 6) actor.userData.secondBlade = arms[1].weapon;
    if (!hero && !mage && !studio) actor.userData.canBind = true;
    // Paired grips remain rigid relative to the chest on recoil.
    p.pole = hero && kit[0].skin === 5;
    p.bow = hero && kit[0].skin === 3;
    const shadowAnchors = FrostDaylight.harness(upper, head, arms, legs);
    let updateMesh = Art.articulate(
      actor,
      studio,
      {
        local: true,
        rigid: true,
        expression: expression ? head : null,
        bounds: p.pole ? new T.Sphere(new T.Vector3(0, 1.31, 0), 4.91) : null,
      },
      shadowAnchors,
    );
    if (head.userData.throat) updateMesh = Art.likeness.support(actor, head, updateMesh);
    // Supply the mounted pose with the fitted joints and the same neck
    // support as the field rig. Scene clones must not serialise the graph.
    if (hero && !studio) actor.userData.saddleRig = () => ({ body, upper, head, arms, legs, cape, shade, updateMesh, breeze });
    const ornament = hero && variant.ornament ? Art.mirrors.bind(actor, cape, variant.ornament, studio) : null;
    // Keep the soft-tissue channels bound even when the surrounding
    // helmet takes a permanent dent for the rest of the encounter.
    expression?.bind(actor.userData.hitSurface);
    if (p.bow) {
      const surface = actor.userData.hitSurface;
      surface.flexBow = FrostTiller.bind(actor.userData.hilt, surface.parts);
    }
    // These names follow the joint owning the struck triangle. The
    // three breakable shell plates are a separate layer of protection.
    if (!hero && !studio) {
      const limbs = new Map();
      // Preserve anatomical sides even when the weapon crosses the
      // chest. A shield, its wrist and its elbow have distinct pivots.
      function site(node, region, joint, side = 0, pivot = node) {
        limbs.set(node, { region, joint, side, pivot });
      }
      site(head, "头部", "head");
      if (!boss && !p.knell) actor.userData.exposedCrown = head;
      site(upper, "躯干", "chest");
      site(body, "腰部", "waist");
      site(cape, "披肩", "chest");
      if (upper.userData.hem) site(upper.userData.hem, "袍摆", "waist");
      for (const plate of upper.userData.flaps || []) site(plate, "裙甲", "waist");
      for (let i = 0; i < 2; i++) {
        const d = i ? 1 : -1, a = arms[i], l = legs[i];
        site(a.upper, "上臂", "shoulder", d);
        site(a.lower, "前臂", "elbow", d);
        site(a.fist, "前臂", "wrist", d);
        const item = p.knell && i ? "铜铃" : a.hasShield ? "盾牌" : mage ? "法杖" : "兵刃";
        site(a.weapon, item, "wrist", d, a.fist);
        site(l.thigh, "大腿", "leg", d);
        site(l.shin, "小腿", "leg", d);
        site(l.shoe, "足部", "leg", d);
      }
      for (const [side, plate] of actor.userData.plates || []) {
        if (side) site(plate.node, "肩甲", "shoulder", side, arms[side < 0 ? 0 : 1].upper);
        else site(plate.node, "胸甲", "chest");
      }
      for (const part of actor.userData.hitSurface.parts) {
        for (let node = part.joint; node; node = node.parent)
          if (limbs.has(node)) {
            part.site = limbs.get(node);
            part.region = part.site.region;
            break;
          }
      }
    }
    if (hero && !studio) {
      const receiver =
        kit[0].skin === 5
          ? [arms[0].weapon]
          : kit[0].skin === 6
            ? arms.map((a) => a.weapon)
            : [actor.userData.buckler];
      // A confirmed wound is fitted to the knight's clothing, armour or
      // gauntlets. Both held items have a separate interception path.
      const regions = new Map([
        [head, 4],
        [upper, 1],
      ]);
      for (const a of arms) {
        regions.set(a.weapon, -1);
        regions.set(a.lower, 6);
        regions.set(a.upper, 5);
      }
      for (const leg of legs) {
        regions.set(leg.thigh, 11);
        regions.set(leg.shin, 11);
        regions.set(leg.shoe, 3);
      }
      actor.userData.outfit = kit.map((o) => o.skin);
      actor.userData.worn = actor.userData.hitSurface.parts.filter((part) => {
        for (let o = part.joint; o; o = o.parent) {
          const slot = regions.get(o);
          if (slot == null) continue;
          part.garment = slot;
          return slot >= 0;
        }
        return false;
      });
      actor.userData.catchers = actor.userData.hitSurface.parts.filter((part) => {
        for (let o = part.joint; o; o = o.parent) if (receiver.includes(o)) return true;
        return false;
      });
    }
    if (!hero && !boss && !mage && arms[1].hasShield) {
      const guard = arms[1].weapon;
      actor.userData.guardPlate = guard;
      actor.userData.boardZone = p.zone;
      actor.userData.guardPieces = actor.userData.hitSurface.parts.filter((part) => {
        for (let node = part.joint; node; node = node.parent) if (node === guard) return true;
        return false;
      });
    }
    // Raise each weapon in the studio so wide swings fit in the portrait.
    const salutes = studio
      ? [-1, 1].map((side) =>
          new T.Quaternion().setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            hero
              ? new T.Vector3(kit[0].skin ? -0.384 : -0.244, 0.919, kit[0].skin ? 0.169 : 0.292).normalize()
              : new T.Vector3(side * (zone === 0 ? 0.56 : 0.34), 0.83, 0.42).normalize(),
          ),
        )
      : null;
    const soles = Art.footing.bind(actor, body, legs, boss || p.knell ? null : upper, fieldMotion);
    const handover =
      (kind === 0 || boss) && !studio && !p.knell && !p.night && !p.vault
        ? Art.bindSteel.handover(body, upper, head, arms, boss)
        : null;
    const load = studio ? null : Art.loadpath.bind(actor, body, upper, head, arms, p);
    const attend = hero && !studio ? Art.watchful(head, kit[0].skin) : null;
    const leaving = hero && !studio ? Art.measure.leaving(actor, kit[0].skin, body, upper, head, legs, arms) : null;
    const momentum = !studio && !p.knell && !p.vault
      ? Art.momentum.bind(actor, p, hero ? kit[0].skin : -1, body, upper, head, arms)
      : null;
    let lastStep = 0,
      run = 0,
      clock = 0;
    actor.userData.pose = (unit, t, world, seatFollows = false) => {
      if (!studio && p.pole && unit.cut?.special) unit = Art.polearms.pivot(unit, world);
      if (studio && ornament && unit.trialMantle != null) return ornament.trial(unit.trialMantle);
      const stride = unit.walk !== lastStep && unit.walk !== 0;
      const release = leaving?.(unit, world, stride);
      const dt = Math.min(0.12, t - clock);
      clock = t;
      run += ((stride ? 1 : 0) - run) * (1 - Math.exp(-Math.max(0, dt) * 22));
      lastStep = unit.walk;
      if (actor.userData.bind) Art.bindSteel.expire(actor.userData, unit, t, p);
      const stance = p.knell ? Art.knell.stance(unit, t, actor.userData.bind) : unit;
      const bearing = momentum ? momentum.face(stance, t, world) : stance.angle;
      const gait = soles?.begin(stance, t, bearing);
      if (gait) run = gait.run;
      const step = gait ? gait.step : Math.sin(unit.walk) * run,
        dash = Art.momentum.dive(unit.dash);
      const spell = hero && !studio ? Art.invocation.sample(unit) : null;
      // The generic swing and a returning blade both turn the same wrist.
      // Use the committed path alone once a guard has actually missed.
      const bind = actor.userData.bind;
      const spentCut = !!(
        bind?.miss &&
        !p.knell &&
        actor.userData.guardPlate &&
        !p.night &&
        !p.vault &&
        !unit.wind &&
        unit.swing > 0
      );
      // The ice lance uses swing to time its return. Blending a second
      // sword cut underneath it flips the wrist midway through the turn.
      const lance =
        kind === 0 &&
        !studio &&
        !unit.fall &&
        unit.arcCast &&
        typeof FrostFX !== "undefined" &&
        FrostFX.warband?.returningLance(unit);
      // The warden has a separate bell hand and a rigid, fitted axe.
      // A parried blade recoils on its own contact path. Driving a
      // free swing underneath it would turn the wrist a second time.
      const parried = bind?.caught && !bind.crossed && !boss && !mage;
      const checked = !hero && (!!bind?.normal || spentCut || !!p.knell || !!lance || !!parried);
      const coil = hero && !studio && !unit.fall && !spell ? Art.measure.chamber(unit.action) : null;
      const time =
          checked || spell || coil || (boss && unit.spellDue)
            ? 0
            : Math.max(0, Math.min(1, unit.swing / (boss ? 0.55 : 0.32))),
        thrust = Math.sin(pi * time);
      // Three separate strokes: forehand, return and a high finishing blow.
      // The cast time and the rendered arc use the same combo index.
      const index = hero && unit.cast === 0 ? unit.combo : 0;
      const returnCut = index === 1,
        heavy = index === 2;
      const progress = 1 - time;
      const windup = Math.sin(time * pi);
      const cut = windup * (1.05 - 3.1 * time) * (returnCut ? -0.95 : heavy ? 0.341 : 1);
      const lift = heavy ? Math.sin(Math.min(1, progress * 1.57) * pi) * windup : 0;
      const breath = Math.sin(t * 2.48 + kind) * 0.012;
      actor.position.set(unit.x, 0, unit.z);
      actor.rotation.y = bearing;
      body.position.x = gait?.hip || 0;
      body.position.z = 0;
      if (actor.userData.resting) {
        body.rotation.set(0, 0, 0);
        shade.rotation.z = 0;
        shade.position.x = shade.position.z = 0;
        shade.scale.setScalar(1);
        shade.material.opacity = 0.86;
        actor.userData.resting = null;
      }
      body.position.y = -0.017 - (gait ? gait.drop : Math.abs(step) * 0.068) - 0.11 * dash;
      // A short two-handed strike can move the chest sideways. Start
      // from the same rib cage before the next grip or the next bout.
      upper.position.x = 0;
      upper.position.y = breath - 0.029 * thrust;
      upper.position.z = 0;
      upper.rotation.x =
        0.016 + 0.115 * run + 0.073 * thrust + 0.33 * dash + (heavy ? 0.262 * thrust - 0.414 * lift : 0);
      if (unit.stun > 0) {
        // Let the strike land before the trunk folds. An instantaneous
        // lean would move the helmet through a hammer still on the pad.
        const elapsed = unit.staggered != null ? 0.51 - unit.staggered : (unit.flex?.age ?? 0.1);
        const yieldToHit = Math.max(0, Math.min(1, elapsed / 0.098, unit.stun / 0.065));
        upper.rotation.x += (0.22 - upper.rotation.x) * yieldToHit ** 2 * (3 - 2 * yieldToHit);
      }
      upper.rotation.z = -step * 0.038 + (heavy ? -0.173 * thrust : -0.102 * cut);
      head.rotation.z = 0;
      upper.rotation.y = 0.082 + step * 0.14 - cut * 0.742;
      head.rotation.y = -upper.rotation.y * 0.63 + Math.sin(t * 1.55) * 0.052;
      head.rotation.x = (hero ? -0.006 : -0.094) + dash * 0.115 + 0.085 * thrust;
      if (boss && zone === 1 && !p.vault && !studio) Art.foeTailor.balance(unit, world, upper, head, arms);
      for (let i = 0; i < 2; i++) {
        const d = i * 2 - 1,
          leg = legs[i],
          arm = arms[i],
          bend = Math.max(0, -d * Math.cos(unit.walk)) * run;
        leg.thigh.rotation.set(
          -0.16 + d * 0.113 + d * step * 0.61 - bend * 0.48 - 0.394 * dash,
          d * 0.18,
          d * 0.103,
        );
        leg.shin.rotation.set(0.27 + bend * 0.95 + dash * 0.48, 0, 0);
        leg.ankle.quaternion.identity();
        arm.upper.rotation.set(
          0.13 + step * d * 0.38 - thrust * (d < 0 ? 0.75 : 0.23),
          -d * 0.067 + (d < 0 ? -0.47 * cut : 0.107 * cut),
          d * ((studio && hero ? 0.245 : 0.163) + 0.095 * run) + (d < 0 ? -0.35 * lift + 0.177 * cut : 0),
        );
        const flex = (studio && hero ? -1.139 + d*.062 : -1.074) - 0.088 * step * d + breath * 3 - (d < 0 ? 0.18 : 0.04) * thrust;
        // Reset all axes before a new IK solution. An elbow's lateral
        // bend from a previous frame must not alter its next rest pose.
        arm.lower.rotation.set(flex, 0, 0);
        if (hero && d < 0) {
          // Leave a palm-width for the sword pommel or the axe ferrule
          // between the idle wrist and the belt.
          if (!studio && !longarms && (!unit.action || coil)) arm.upper.rotation.z -= 0.374 * (coil?.rest ?? 1);
          if (studio && unit.cut?.id < 3 && unit.cut.overhead && !unit.cut.wide) {
            // On the way back up from a low strike the butt of the
            // handle passes the belt before the elbow comes in again.
            const stroke = unit.cut;
            const end = stroke.wind + stroke.half;
            const rest = (stroke.age - end) / (stroke.life - end);
            if (rest > 0 && rest < 1) arm.upper.rotation.z -= 0.249 * Math.sin(pi * rest) ** 2;
          }
          arm.upper.rotation.x -= lift * 1.36;
          arm.lower.rotation.x += lift * 0.24;
        }
        // The lower ferrule has to clear the ground when a wizard
        // leans on the front leg. Raise the elbow without rotating the shaft.
        if (mage && d < 0) arm.upper.rotation.x -= 0.341;
        if (arm.hasShield) arm.weapon.rotation.set(-flex - 0.21, d * 0.26 - 0.21 * cut, -0.043);
        else {
          if (salutes && (!unit.showCut || (unit.cut?.id < 3 && !unit.cut.wide))) {
            arm.weapon.quaternion
              .copy(arm.upper.quaternion)
              .multiply(arm.lower.quaternion)
              .invert()
              .multiply(salutes[i]);
            continue;
          }
          // The wrist counters elbow pitch and tracks through a horizontal cut.
          arm.weapon.rotation.order = "XYZ";
          arm.weapon.rotation.set(
            -flex +
              (mage ? (d < 0 ? 0.443 : 0.102) : 1.19) +
              thrust * 0.84 +
              (heavy ? 0.34 * thrust - 0.866 * lift : 0),
            returnCut ? -0.786 * windup : 0,
            (d < 0 ? 1 : -1) * (mage ? 0.131 : 0.791) +
              cut * 1.26 -
              (returnCut ? 1.146 : heavy ? 0.581 : 0) * windup,
          );
        }
      }
      momentum?.carry(unit, gait, t);
      if (!hero && !studio && !unit.fall && unit.squad) {
        const { yaw, gaze } = unit.squad;
        // The open hand and breastplate follow the eyes. Keep the
        // attacking grip independent of this pre-rotation.
        const free = unit.wind || unit.swing > 0 || unit.buckler?.lift > 0 ? 0 : 1;
        upper.rotation.y += free * (0.178 * yaw + 0.161 * gaze);
        upper.rotation.z -= free * 0.061 * yaw;
        head.rotation.y += gaze * (1 - 0.173 * free);
        head.rotation.x += 0.052 * Math.abs(gaze);
        head.rotation.z += 0.074 * yaw * free;
        arms[0].upper.rotation.z -= 0.088 * yaw * free;
        arms[1].upper.rotation.z -= 0.061 * yaw * free;
      }
      if (!hero && !boss && !studio) Art.foeTailor.poise(arms, mage, unit);
      // Leave room beside the leading thigh for the axe pommel.
      if (p.knell && !studio) arms[0].weapon.rotation.z -= 0.164;
      if (!studio && actor.userData.guardPlate) Art.hostArmor.carry(p, arms, unit, run);
      const crossing = hero && unit.cut?.crossing;
      if (longarms)
        longarms(crossing ? { ...unit, cut: null } : unit, t, run, step, legs, body, head, world, soles);
      const crowded =
        !hero && !boss && !p.vault && !studio && world
          ? Art.measure.sentry(unit, world, upper, arms, mage, actor.scale.x, checked)
          : 0;
      if (
        hero &&
        !studio &&
        unit.resistance &&
        !unit.cut &&
        !unit.action &&
        !unit.spell &&
        !unit.change &&
        !(unit.dash > 0 || unit.swing > 0 || unit.stun > 0 || unit.fall)
      ) {
        const push = unit.resistance;
        const s = Math.sin(unit.angle),
          c = Math.cos(unit.angle);
        const front = Math.max(0, s * push.x + c * push.z),
          side = c * push.x - s * push.z;
        const load = Math.hypot(front, side);
        // The hip settles behind the feet. Keep the eyes level, take
        // the remaining motion on the near shoulder and flex the knee.
        body.position.y -= 0.064 * load;
        body.position.z -= 0.053 * front;
        body.position.x -= 0.034 * side;
        upper.rotation.x += 0.129 * front;
        upper.rotation.z -= 0.103 * side;
        upper.rotation.y -= 0.123 * front;
        head.rotation.x -= 0.107 * front;
        head.rotation.z += 0.071 * side;
        head.rotation.y += 0.102 * front;
      }
      if (hero && !studio && world && !coil) Art.measure.ready(unit, world, upper, arms, kit[0].skin, !!spell);
      momentum?.follow(unit, t, world, gait);
      const studioGrip = studio && unit.preparation;
      // An incoming blow can rock the chest through an uninterrupted
      // strike. Solve the wrist from the displaced shoulder, then let
      // the weapon's own recoil travel back through the completed arm.
      const braceCut = hero && !longarms && !studio && !crossing && unit.cut?.id <= 2 &&
        !unit.cut.wide && !unit.cut.special && !unit.cut.bite?.solid &&
        !unit.fall && !unit.action && !!(unit.reaction || unit.flex);
      if (!longarms && hero && !crossing && (unit.cut || unit.showCut || studioGrip)) {
        const cut = studioGrip || unit.cut || FrostMelee.timeline(kit[0].skin, unit.combo);
        if (!studioGrip && !unit.cut) cut.age = progress * cut.life;
        if (!braceCut) Art.longarms.cut(cut, upper, arms, legs, body, head);
      } else if (!longarms && !studio && !crossing) Art.motion.arc(unit, upper, arms[0], p, progress);
      const surge = spell
        ? Art.invocation.gesture(spell, t, run, step, kit[0].skin, body, upper, head, arms, legs)
        : 0;
      if (hero && unit.change) Art.measure.change(unit, world, body, upper, head, legs, arms, kit[0].skin);
      if (gait?.flinch) {
        const k = gait.flinch;
        body.position.x -= 0.092 * k;
        body.position.y -= 0.084 * Math.abs(k);
        upper.rotation.z += 0.182 * k;
        upper.rotation.y -= 0.157 * k;
        head.rotation.z -= 0.123 * k;
        head.rotation.x += 0.208 * Math.abs(k);
        arms[k > 0 ? 1 : 0].upper.rotation.z += 0.263 * k;
      }
      const shock = Art.motion.person(actor, unit, body, upper, head, legs, arms, p, coil, world, braceCut);
      if (braceCut) {
        Art.longarms.cut(unit.cut, upper, arms, legs, body, head);
        if (unit.grip) Art.motion.handShock(actor, unit, body, upper, head, legs, arms, p, coil);
      }
      const spellGrip = mage && !studio && (unit.wind?.orb || (unit.arcCast && unit.swing > 0));
      const fixedGrip =
        !!actor.userData.bind?.crossed ||
        (boss && !!actor.userData.bind) ||
        (unit.buckler?.lift > 0 && unit.buckler.hp > 0) ||
        spellGrip;
      if (fixedGrip) soles?.place(stance);
      if (crossing) Art.bindSteel.receive(unit.cut, upper, arms, legs, body, head);
      if (boss && !studio) Art.measure.lord(unit, upper, arms[0], p, false, checked);
      if (actor.userData.bind) Art.bindSteel.resolve(actor, unit, t, body, upper, arms, p, spentCut);
      if (boss && !studio) Art.measure.lord(unit, upper, arms[1], p, true);
      Art.motion.transfer(actor, unit, arms, p, shock);
      cape.userData.fly(
        t,
        run,
        dash +
          surge * 0.319 +
          thrust * (heavy ? 0.514 : 0.21) +
          Math.min(0.67, (unit.reaction?.life || 0) * 3),
      );
      if (unit.castTime > 0 && !unit.fall && !p.pole) {
        const u = unit.castTime / unit.castLength;
        const q = Math.min(1, u * 3, (1 - u) * 6);
        upper.rotation.y += 0.582 * q;
        head.rotation.y -= 0.531 * q;
        arms[0].upper.rotation.x -= q * 0.897;
        arms[1].upper.rotation.z += q * 0.831;
        arms[0].weapon.rotation.z += q * (0.264 + 0.136 * Math.sin(t * 8.76));
        body.position.y += 0.036 * Math.sin(pi * u * 3) * q;
      }
      // Fit the necklace before the clearance probes. Their triangle
      // tests must see the links worn on this frame, even during a stop.
      if (hero && !studio) armorMotion?.(unit, t);
      if (hero && unit.cut?.id === 0 && !unit.cut.crossing && !unit.cut.wide && !unit.fall)
        Art.glance.bound(unit.cut, actor, upper, arms[0]);
      // A fallen herald can still carry the last frame of the signal.
      if (!hero && !studio && typeof FrostFX !== "undefined")
        FrostFX.warband?.pose(actor, unit, body, upper, head, arms, t);
      if (boss && !studio && typeof FrostFX !== "undefined")
        FrostFX.regalia?.pose(actor, unit, body, upper, head, arms, t, p);
      if (spellGrip) Art.bindSteel.project(unit, body, upper, head, arms);
      if (actor.userData.guardPlate && unit.buckler)
        Art.bindSteel.brace(unit, body, upper, head, arms, crowded);
      if (gait && !unit.cut && !unit.action && !fixedGrip) {
        // Let a hard stop catch the chest a moment after the heel.
        // A braced warden already fitted both shoulders to the contact.
        // Adding the braking lean now can move the edge off the shield.
        if (!p.knell || !bind) {
          upper.rotation.x += gait.lean + 0.386 * gait.compression;
          upper.rotation.z += gait.bank;
        }
        head.rotation.x -= 0.31 * gait.lean;
        head.rotation.z -= 0.453 * gait.bank;
      }
      load?.take(unit, fixedGrip);
      if (studio && hero && unit.pierRelax && variant.poise)
        variant.poise(unit, t, body, upper, head, arms, kit[0].skin);
      if (studio && hero && unit.atEase && variant.rest)
        variant.rest(arms, upper, kit[0].skin, unit.atEase, t);
      // The archer holds the bow in the left hand and hooks the string
      // with the right. The small shield remains strapped to the forearm.
      if (hero && kit[0].skin === 3) {
        arms[1].fist.quaternion.copy(arms[0].weapon.quaternion);
      } else {
        for (const arm of arms) grip(arm, p.vault);
      }
      if (p.pole && !unit.fall && !studio && !crossing) Art.staffwork.load(body, world, unit);
      if (p.knell && !studio) Art.knell.recover(actor, unit, t, world);
      const carry = hero && !studio && Art.measure.carryStep(unit, world, kit[0].skin, body, legs, gait, release);
      if (!fixedGrip) soles?.place(stance);
      // The pole and short blades test the current tassets. A knee can
      // lift one plate across the old grip between consecutive frames.
      const wind = breeze?.sample(unit.fall || (world && !world.range) ? null : actor.userData.breeze, t);
      if (!studio) skirt(actor, upper, legs, unit, t, run, wind);
      if (
        p.pole &&
        !unit.fall &&
        !studio &&
        !crossing &&
        !Art.staffwork.pose(unit.cut, actor, upper, head, arms, world, unit)
      )
        Art.polearms.setEdge(unit.cut, upper, arms);
      if (hero && unit.cut?.id === 6 && !unit.fall && !studio && !crossing)
        Art.sabers.pose(unit.cut, actor, upper, arms, unit.angle);
      // The saddle blends from this grip. Deferring the mesh bake must
      // not change the wrist or the string contact that drives the cape.
      if (p.bow && !studio && !unit.fall && !unit.spell && !unit.showCut)
        Art.longarms.carryBow(body, upper, arms);
      // Apply terrain clearance after planting the heels. Rotating at
      // the elbow keeps the wrist straps, grip and fingers in one frame.
      if (!unit.fall && fieldMotion && !p.pole) {
        Art.motion.stopAtGround(actor, arms[0].lower, 0.023);
        Art.motion.stopAtGround(actor, arms[1].lower, 0.023);
      }
      load?.keep(unit);
      attend?.(unit, t, world);
      if (handover?.(unit, t, bind)) for (const arm of arms) grip(arm, false);
      if (hero && !studio && !unit.fall && !crossing && (unit.cut?.id===1 || unit.cut?.id===2))
        Art.longarms.guard(unit.cut, actor, arms[0], head);
      if (release?.opening) {
        Art.measure.carryGrip(release, actor, upper, head, arms, world);
        Art.measure.clearBlade(release, actor, arms[0]);
      }
      if ((carry && Art.measure.carryGrip(carry, actor, upper, head, arms, world)) || release?.opening) {
        if (p.bow) arms[1].fist.quaternion.copy(arms[0].weapon.quaternion);
        else for (const arm of arms) grip(arm, false);
        if (carry?.board) Art.measure.clearBlade(carry, actor, arms[0]);
      }
      flutter?.(unit, t, bearing, run, dash, step);
      if (head.userData.expression) head.userData.expression.wince = shock?.face;
      if (!hero || studio) armorMotion?.(unit, t, world);
      expression?.pose(unit, t, Math.max(surge * 0.738, thrust * (heavy ? 0.923 : 0.583)), world);
      if (sails) sails(t, run, world?.art?.parriedAt >= 0 ? world.time - world.art.parriedAt : -1);
      talisman?.animate(unit, t, step);
      gadget?.animate(unit, t, step, world);
      if (!hero) Art.plates.pose(actor, unit);
      if (unit.fall) Art.motion.settle(actor, unit, body, upper, head, legs, arms, shade, cape);
      if (boss && unit.fall && typeof FrostFX !== "undefined") FrostFX.regalia?.settle(actor, unit, arms);
      Art.footing.shade(actor, shade);
      if (p.bow && unit.bowSnap) Art.longarms.carryString(actor, arms[0].weapon, unit.bowSnap);
      // A rider or rower will bake this same surface after fitting the seat.
      // Keep cloth contacts on the moving joints. Flash and damage colours
      // still sample the first pose, just as they do on foot.
      const defer =
        seatFollows &&
        !actor.userData.lightPulse &&
        !actor.userData.cinders &&
        !actor.userData.hitSurface.wear?.dirty &&
        !actor.userData.hitSurface.restored;
      if (cape.userData.pinMark) {
        // The articulated pin must be baked after cloth contacts, on this
        // very frame. Unmarked actors retain the cheaper original order.
        if (settleCloth) actor.updateMatrixWorld(true);
        settleCloth?.(unit, t, wind);
        cape.userData.pinMark();
        if (!defer) updateMesh();
      } else {
        if (defer) actor.updateMatrixWorld(true);
        else updateMesh();
        settleCloth?.(unit, t, wind);
      }
      ornament?.(unit, t, step, run, thrust);
    };
    return actor;
  };
})();
