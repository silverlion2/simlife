"use strict";
// The three squares share a footprint and keystones. Their mechanisms
// live outside the baked street so the clockwork doesn't stop on PC.
Art.precinct = (() => {
  const C = FrostCatacomb;
  const { T, Form, pi, tau, alloy, lit, tile } = Art;
  const { mount, leaf, chain } = Art.craft;
  const { flare, wash, light, columnBase, surface } = Art.canals;
  const { sin, cos, abs, min, max } = Math;
  const signs = [-1, 1];
  const slate = tile(2, 0x434a5b),
    mason = tile(2, 0x837b77),
    bone = tile(2, 0xcabcd0);
  const green = alloy(0x457b7e),
    sable = alloy(0x212635),
    steel = alloy(0x3d4856),
    bronze = alloy(0x945639),
    brass = alloy(0xc68b4c),
    gold = alloy(0xecc97b);
  const palette = [0x68c5b2, 0xff8628, 0x82b7ff];
  function inlay(m, n) {
    const top = new T.MeshPhongMaterial({
      map: Art.maps[12],
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x2a2726,
      shininess: 42,
      bumpScale: 0.076,
      bumpMap: Art.maps[12],
    });
    top.onBeforeCompile = (shader) => {
      shader.uniforms.sparkTint = { value: new T.Color(palette[n]) };
      shader.fragmentShader =
        "uniform vec3 sparkTint;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec3 tile=sampledDiffuseColor.rgb;
          float glint=pow(clamp(tile.r+tile.b*.672,0.,1.),1.621);
          float glaze=smoothstep(.11,.82,max(tile.b,tile.g)-.465*tile.r);
          float rise=1.-step(.5,vMapUv.y);
          outgoingLight+=glint*tile*mix(.074,.655,rise);
          outgoingLight+=glaze*sparkTint*mix(.058,.32,rise);
          #include <opaque_fragment>`,
        );
    };
    m.sigil = top;
    // A patina in world metres, independent of how narrow each of the
    // thousands of radial wedges becomes. Keep bright reads for hazards.
    const grime = new T.MeshPhongMaterial({
      map: Art.maps[11],
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x151718,
      shininess: 21,
      bumpScale: 0.068,
      bumpMap: Art.maps[11],
    });
    grime.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
          #include <uv_vertex>
          vec2 screenEtch = position.xz*.349;
          vec2 hammered=vec2(.342,.511)+abs(fract(screenEtch*.5)*2.-1.)*vec2(.315,.479);
          vMapUv=hammered;
          vBumpMapUv=hammered;
       `,
      );
    };
    m.grime = grime;
  }
  // Lay the joints, keyways and ribs into the flags. Offsets stay below
  // the contact shadows, loot, telegraphs and the feet of animated rigs.
  const radial = (a, r, y) => [sin(a) * r, y, cos(a) * r];
  function dent(f, m, a, b, r, R, y, shade) {
    f.face(m, [radial(a, r, y), radial(a, R, y), radial(b, R, y), radial(b, r, y)], undefined, shade);
  }
  function rim(f, m, r, R, y, steps = 96) {
    for (let i = 0; i < steps; i++) dent(f, m, (tau * i) / steps, (tau * (i + 1)) / steps, r, R, y);
  }
  function pavement(f, s, m, p) {
    const n = s.floor,
      r0 = 4.611,
      steps = [12, 16, 12][n];
    const plate = surface(m.sigil, n, n === 2 ? 0xc4c4d3 : n === 1 ? 0xdeb391 : 0xbed9c6, 0.79);
    plate.cols = 3;
    const ring = surface(m.floor, n === 1 ? 2 : 0, n === 1 ? 0xdcb398 : n === 0 ? 0xadc6b7 : 0xb4adbb, 0.66);
    const patina = (tint, scale = 1) => ({ material: m.grime, tint, scale });
    const trim = patina(n === 1 ? 0xffb992 : n === 2 ? 0xb2c6fd : 0xf6dcad, 1.38);
    const bronze = patina(0xde9778, 0.626),
      steel = patina(0x889aac, 0.711),
      sable = patina(0x607c92, 0.264),
      brass = patina(0xffdaa5, 1.69);
    const c = patina(n === 2 ? 0x8faeff : n === 0 ? 0x4ef7da : 0xff7c36, 1.77);
    // Slots for runoff pass under the raised lip of the dais.
    const stripe = (m, x, z, w, d, y) => {
      f.face(m, [
        [x - w, y, z + d],
        [x + w, y, z + d],
        [x + w, y, z - d],
        [x - w, y, z - d],
      ]);
    };
    for (const i of signs) {
      for (const j of signs) {
        const X = i * 9.14,
          Z = j * 5.87;
        stripe(steel, X, Z, 3.911, 0.251, 0.012);
        stripe(sable, X, Z, 3.891, 0.199, 0.014);
        for (let k = -21; k <= 21; k++) stripe(k % 7 ? steel : brass, X + k * 0.178, Z, 0.033, 0.204, 0.018);
        for (const a of signs) stripe(trim, X, Z + a * 0.27, 3.971, 0.037, 0.013);
      }
      stripe(sable, 9.864 * i, 0, 3.523, 0.93, 0.012);
      for (let k = 1; k < 9; k++) {
        const x = (6.038 + k * 0.847) * i;
        stripe(ring, x, 0, 0.39, 0.802, 0.014);
        for (const j of signs) {
          stripe(trim, x, 0.717 * j, 0.399, 0.036, 0.017);
          if (k % 2 === 0) stripe(brass, x, 0.582 * j, 0.044, 0.05, 0.018);
        }
      }
      for (let z = -1; z <= 1; z++) {
        const Z = z * 0.371;
        stripe(steel, 9.948 * i, Z, 3.356, 0.134, 0.019);
        stripe(trim, 9.948 * i, Z, 3.356, 0.056, 0.022);
      }
    }
    rim(f, sable, 4.1, 6.334, 0.016);
    rim(f, trim, 4.469, 4.55, 0.025);
    rim(f, trim, 4.631, 4.765, 0.021);
    rim(f, steel, 4.767, 4.821, 0.022);
    rim(f, trim, 6.004, 6.091, 0.022);
    rim(f, trim, 6.211, 6.261, 0.022);
    for (let i = 0; i < 96; i++) {
      const a = (tau * i) / 96,
        b = (tau * (i + 1)) / 96;
      f.face(
        plate,
        [[0, 0.018, 0], radial(a, r0, 0.018), radial(b, r0, 0.018)],
        [
          [0.5, 0.5],
          [0.5 + 0.486 * sin(a), 0.5 - 0.486 * cos(a)],
          [0.5 + 0.486 * sin(b), 0.5 - 0.486 * cos(b)],
        ],
      );
    }
    const shade = [0.622, 0.946, 1, 0.75];
    for (let i = 0; i < steps * 4; i++) {
      const l = tau / (steps * 4),
        a = i * l;
      dent(f, ring, a + 0.004, a + l - 0.004, 4.872, 5.95, 0.019, shade);
      if (i % 4 === 0) continue;
      if (n === 1) {
        dent(f, sable, a + 0.021, a + l - 0.021, 5.043, 5.772, 0.022);
        dent(f, lit(0xae4123), a + 0.031, a + l - 0.031, 5.114, 5.661, 0.024);
        for (let j = 0; j < 4; j++) {
          const r = 5.172 + j * 0.15;
          dent(f, steel, a + 0.016, a + l - 0.016, r, r + 0.086, 0.026);
        }
      } else {
        const rad = a + l * 0.5,
          w = 0.021;
        const m = patina(n === 2 ? 0x6f86ca : 0x65aa9f, 0.758);
        f.face(m, [
          radial(rad, 5, 0.024),
          radial(rad - w, 5.42, 0.024),
          radial(rad, 5.841, 0.024),
          radial(rad + w, 5.42, 0.024),
        ]);
        dent(f, trim, rad - 0.007, rad + 0.007, 5.36, 5.474, 0.027);
      }
    }
    for (let i = 0; i < steps; i++) {
      const a = ((i + 0.125) * tau) / steps,
        w = (pi / steps) * 0.38;
      const narrow = n === 2 ? 0.37 : 0.054;
      const inner = 4.78,
        outer = i % (steps / 4) ? 6.11 + narrow : 6.291;
      const hub = radial(a, 5.62, 0.028);
      for (const side of signs) {
        const q = radial(a + side * w, 5.394, 0.024);
        f.face(
          side === 1 ? brass : bronze,
          [radial(a, inner, 0.023), hub, q],
          undefined,
          [0.371, 0.977, 0.795],
        );
        f.face(side === 1 ? bronze : brass, [hub, radial(a, outer, 0.024), q], undefined, [1, 0.473, 0.701]);
      }
      dent(f, sable, a - 0.024, a + 0.024, 5.282, 5.676, 0.029);
      dent(f, c, a - 0.016, a + 0.016, 5.309, 5.603, 0.03);
    }
  }
  // The vanishing point of the approach is the central split of the door.
  // Heavy overhangs have hand-darkened undersides, even at low settings.
  function portal(f, m, n, x, z, w, y, h, offset = 0, gain = 1) {
    const ink = { material: m.sigil, cell: n + 3, cols: 3, tint: n === 2 ? 0xf3eeff : 0xfff2e5, scale: gain };
    for (const d of signs) {
      const a = x + offset * d,
        b = a + w * 0.5 * d;
      const l = min(a, b),
        r = max(a, b),
        u = d === 1 ? 0.502 : 0.002;
      f.face(
        ink,
        [
          [l, y, z],
          [r, y, z],
          [r, y + h, z],
          [l, y + h, z],
        ],
        [
          [u, 0],
          [u + 0.496, 0],
          [u + 0.496, 1],
          [u, 1],
        ],
        [0.698, 0.831, 1, 0.84],
      );
      f.box(n === 2 ? gold : brass, b, y + h * 0.5, z + 0.027, 0.125, h + 0.041, 0.148);
      f.box(bronze, a, y + h * 0.5, z + 0.016, 0.04, h, 0.067);
      for (const Y of [y, y + h]) f.box(brass, (a + b) * 0.5, Y, z + 0.018, r - l + 0.079, 0.102, 0.127);
    }
  }
  // Recessed voussoirs. Two profiles, a segmental arch and a lance.
  function crown(f, x, y, z, w, h, d, pointed, trim = brass) {
    for (const side of signs) {
      const at = (j, push = 0, depth = 0) => {
        const a = (pi * 0.5 * j) / 13,
          k = pointed ? 0.55 : 0;
        return [
          x + side * (w + push) * (cos(a) * (1 - k) + (1 - j / 13) * k),
          y + (h + push) * (sin(a) * (1 - k) + (k * j) / 13),
          z + depth,
        ];
      };
      for (let j = 0; j < 13; j++) {
        const a = at(j),
          b = at(j + 1);
        f.beam(j % 2 ? mason : slate, a, b, d, d * 1.44);
        f.beam(trim, at(j, -d * 0.364, d * 0.714), at(j + 1, -d * 0.364, d * 0.714), d * 0.113, d * 0.184);
        f.beam(mason, at(j, d * 0.591), at(j + 1, d * 0.591), d * 0.24, d * 1.632);
      }
      f.box(brass, x + side * w, y, z, d * 1.225, d * 0.237, d * 1.75);
    }
    f.box(mason, x, y + h, z, d * 1.113, d * 1.705, d * 2);
    f.box(trim, x, y + h, z + d, d * 0.677, d * 0.677, d * 0.413, 0, 0, pi * 0.25);
  }
  function spire(f, p, x, y, z, w, h) {
    const roof = tile(1, p.spire, 1.13);
    f.rod(slate, x, y + 0.113, z, w * 1.106, 0.234, w * 1.106);
    f.rod(brass, x, y + 0.286, z, w * 0.969, 0.119, w * 0.969);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8,
        b = (tau * (j + 1)) / 8;
      const pt = (t) => [x + sin(t) * w * 0.5, y + 0.32, z + cos(t) * w * 0.5];
      const top = [x, y + h, z];
      f.face(
        roof,
        [pt(a), pt(b), top],
        [
          [0, 0],
          [1, 0],
          [0.5, 1],
        ],
      );
      f.beam(j % 2 ? steel : brass, pt(a), top, 0.085, 0.097);
    }
    f.rod(brass, x, y + h + 0.258, z, 0.121, 1.057, 0.121);
    f.orb(gold, x, y + h + 0.578, z, 0.362, 0.538, 0.361);
    f.tip(gold, x, y + h + 1.115, z, 0.236, 0.626, 0.234);
  }
  function nave(f, n, m, p, z) {
    const high = [10.76, 9.724, 14.067][n];
    const trim = n === 1 ? bronze : n === 2 ? gold : green;
    const stone = surface(m.walls, 0, n === 0 ? 0x9cafad : n === 2 ? 0xc2bed7 : 0xa97f6a);
    f.box(slate, 0, 3.6, z - 2.15, 26, 10.93, 3.81);
    for (let i = -2; i <= 2; i++) {
      const rise = abs(i) === 1 ? high + 0.895 : high - abs(i) * 1.257;
      const x = i * 5.12;
      for (let j = 0; j < 4; j++)
        f.box(stone, x, ((j + 0.5) * (rise + 1.5)) / 4 - 1.5, z - 1.885, 5.14, (rise + 1.5) / 4, 3.564);
      for (const [y, d, w, paint] of [
        [-0.212, 0.761, 0.57, slate],
        [0.156, 0.364, 0.802, mason],
        [0.427, 0.132, 0.981, brass],
        [rise - 0.57, 0.44, 0.77, slate],
        [rise - 0.237, 0.203, 0.628, mason],
        [rise, 0.191, 1.164, trim],
      ]) {
        f.box(paint, x, y, z - 1.52, 5.17, d, w + 3.136);
      }
      if (n !== 1) spire(f, p, x, rise + 0.126, z - 1.739, 5.628, abs(i) === 1 ? 6.961 : 3.718);
    }
    // A full-height arch and a smaller tracery plate in the tympanum.
    f.box(sable, 0, 4, z + 0.076, 7.437, 8.145, 0.58);
    portal(f, m, n, 0, z + 0.374, 6.922, 0.764, n === 2 ? 8.89 : 6.997, 0.024, 1.082);
    crown(f, 0, n === 2 ? 6.434 : 4.384, z + 0.767, 3.737, n === 2 ? 5.572 : 3.86, 0.704, n === 2, trim);
    for (let i = 0; i < 5; i++) {
      const w = 9.933 - i * 0.411;
      f.box(i % 2 ? slate : mason, 0, i * 0.166 - 0.05, z + 1.138 - i * 0.372, w, 0.268, 2.013);
      f.box(i % 2 ? trim : steel, 0, i * 0.166 + 0.039, z + 2.17 - i * 0.372, w, 0.066, 0.059);
    }
    for (const side of signs) {
      for (const [dx, w, rise] of [
        [3.881, 0.915, n === 2 ? 6.429 : 4.35],
        [5.288, 1.316, high - 0.181],
        [9.655, 1.125, high - 2.652],
        [12.433, 0.935, high - 2.52],
      ]) {
        const x = dx * side,
          b = z + (dx < 4 ? 0.842 : 1.126);
        f.box(stone, x, rise * 0.5, b - 0.928, w * 1.383, rise + 2.12, 2.04);
        columnBase(f, p, x, b, rise, w);
        f.box(slate, x, -0.639, b, w * 1.664, 1.522, 1.793 * w);
        if (dx > 4) {
          f.box(mason, x, rise + 0.56, b, w, 0.953, w);
          if (n !== 1) spire(f, p, x, rise + 0.881, b, w * 1.494, w * 2.8);
        }
        if (dx < 6) {
          f.rod(brass, x, 1.624, b + w * 0.65, 0.229, 1.784, 0.244);
          f.rod(steel, x, 1.018, b + w * 0.65, 0.36, 0.551, 0.362);
          light(f, x, 2.597, b + w * 0.65, n === 0 ? 0xffce69 : p.light, 0.57);
        }
      }
      const x = 7.49 * side;
      if (n !== 1) {
        f.box(slate, x, 3.61, z + 0.221, 3.25, 7.331, 0.511);
        portal(f, m, n === 2 ? 2 : 0, x, z + 0.49, 2.938, 0.814, n === 2 ? 6.963 : 4.68, 0, 0.807);
        crown(f, x, n === 2 ? 5.471 : 4.011, z + 0.64, 1.637, n === 2 ? 3.396 : 1.748, 0.431, n === 2);
        for (const d of signs) f.box(mason, x + d * 1.632, 2.677, z + 0.631, 0.243, 5.326, 0.561);
        f.box(mason, x, 0.619, z + 0.783, 3.563, 0.375, 1.871);
        f.box(brass, x, 0.812, z + 0.944, 3.376, 0.083, 1.652);
      }
      for (const x of [3.831, 8.291]) {
        const a = x * side;
        // Torch pools reflect onto the wet outer stones of the quay.
        wash(f, a, z + 2.761, n === 2 ? p.light : 0xfcb566, n === 1 ? 4.124 : 3.47);
      }
    }
  }
  function kiln(f, p, m, z) {
    const brick = surface(m.walls, 2, 0xae6756);
    for (const d of signs) {
      const x = 7.481 * d;
      f.box(brick, x, 3.852, z + 0.126, 4.332, 8.035, 0.817);
      // Stacked fireboxes, grating, elbows, collars and an elevated
      // pipe on both sides of the main pressure relief.
      for (const dx of [-1.447, 1.447]) {
        const a = x + d * dx;
        f.sweep(
          bronze,
          [
            [a, -0.81, z + 1.647, 0.241],
            [a, 6.47, z + 1.647, 0.241],
            [a, 6.84, z + 1.477, 0.241],
            [a, 7.032, z + 1.09, 0.241],
            [a, 7.032, z - 0.461, 0.238],
          ],
          9,
        );
        for (const y of [0.833, 2.102, 4.76, 5.157, 6.364]) {
          f.rod(steel, a, y, z + 1.647, 0.617, 0.179, 0.617);
          f.rod(brass, a, y + 0.041, z + 1.647, 0.638, 0.072, 0.639);
        }
      }
      f.box(sable, x, 1.856, z + 0.942, 2.476, 2.466, 0.467);
      for (let i = -3; i <= 3; i++) {
        const high = 1.81 - 0.091 * abs(i);
        const a = x + i * 0.328;
        f.light(0xd64213, a, 1.611, z + 1.23, 0.218, high, 0.151);
        f.light(0xffac2d, a, 1.429, z + 1.334, 0.158, high * 0.691, 0.057);
        f.light(0xffe2a2, a, 1.248, z + 1.382, 0.092, high * 0.434, 0.054);
      }
      for (let j = 0; j < 4; j++)
        f.box(j % 2 ? steel : bronze, x, 0.792 + j * 0.549, z + 1.45, 2.542, 0.13, 0.221);
      flare(f, x, 1.582, z + 1.68, 0xff6814, 3.678, 0.76);
      for (let i = 0; i < 3; i++) {
        const u = (8.876 + i * 1.731) * d,
          high = 10.615 + 2.213 * i;
        f.turn(
          brick,
          u,
          0,
          z - 1.7,
          [
            [6.062, 1.244],
            [7.85, 0.98],
            [high - 1.285, 0.756],
            [high, 0.743],
          ],
          1,
          10,
        );
        for (const y of [8.48, high - 1, high]) {
          f.rod(steel, u, y, z - 1.7, 1.891, 0.381, 1.891);
          f.rod(brass, u, y - 0.221, z - 1.7, 1.824, 0.166, 1.824);
        }
        f.rod(lit(0xf4591b), u, high - 0.675, z - 1.7, 1.654, 0.202, 1.654);
      }
      const a = 11.122 * d;
      f.rod(bronze, a, 4.621, z + 1.163, 1.309, 10.736, 1.311);
      f.rod(brass, a, 1.234, z + 1.163, 1.481, 2.624, 1.481);
      for (let i = 0; i < 9; i++) f.rod(steel, a, 2.751 + i * 0.427, z + 1.163, 1.472, 0.181, 1.475);
      for (let i = 0; i < 6; i++) {
        const y = 6.812 + i * 0.469;
        f.rod(lit(0xff7925), a, y, z + 1.163, 1.327, 0.089, 1.327);
      }
      f.sweep(
        bronze,
        [
          [d * 4.261, 8.842, z + 1.429, 0.349],
          [d * 4.261, 10.928, z + 1.429, 0.349],
          [d * 3.849, 11.436, z + 1.429, 0.349],
          [d * 0.061, 11.436, z + 1.429, 0.349],
          [0, 10.937, z + 1.429, 0.349],
          [0, 8.38, z + 1.429, 0.349],
        ],
        10,
      );
      for (let i = 1; i <= 3; i++) f.rod(brass, i * d, 11.436, z + 1.429, 0.847, 0.229, 0.847, 0, 0, pi / 2);
    }
  }
  function clockwork(parent, x, y, z, r, num) {
    const h = new Form();
    const core = r * 0.64;
    for (const [a, t, m] of [
      [r * 0.864, r * 0.115, steel],
      [r * 0.782, r * 0.039, brass],
      [r * 0.963, r * 0.042, bronze],
      [r * 0.316, r * 0.048, brass],
    ]) {
      h.hoop(m, 0, 0, 0, a, t, 0, 0, 0, num * 2);
    }
    for (let i = 0; i < num; i++) {
      const a = (tau * i) / num;
      h.box(bronze, sin(a) * r, cos(a) * r, 0, (r * 2.977) / num, r * 0.214, r * 0.161, 0, 0, -a);
      if (i % 2 === 0) {
        h.rock(brass, sin(a) * r * 0.888, cos(a) * r * 0.888, 0.131 * r, 0.095 * r, 0.09 * r, 0.065 * r);
        h.beam(
          bronze,
          [sin(a) * r * 0.15, cos(a) * r * 0.15, 0],
          [sin(a + 0.239) * core * 1.22, cos(a + 0.239) * core * 1.22, 0],
          0.093 * r,
          0.124 * r,
        );
      }
    }
    h.rod(steel, 0, 0, 0, r * 0.616, r * 0.412, r * 0.616, pi / 2);
    h.rod(brass, 0, 0, 0.173 * r, r * 0.461, r * 0.169, r * 0.461, pi / 2);
    h.hoop(lit(0xff8432), 0, 0, 0.284 * r, r * 0.172, 0.018 * r);
    h.rod(sable, 0, 0, 0.268 * r, 0.249 * r, 0.094 * r, 0.249 * r, pi / 2);
    return mount(parent, h, x, y, z);
  }
  function furnace(root, z, animate) {
    for (const d of signs) {
      const gear = clockwork(root, d * 7.481, 4.503, z + 1.586, 1.24, 20);
      const pinion = clockwork(root, d * 7.481, 6.436, z + 1.581, 0.691, 12);
      const r = clockwork(root, d * 1.613, 4.148, z + 0.735, 0.691, 14);
      const shaft = new Form();
      shaft.rod(brass, 0, 0, 0, 0.743, 2.819, 0.746);
      for (const y of [-1, 0, 1]) shaft.rod(steel, 0, y, 0, 0.854, 0.212, 0.864);
      const plunger = mount(root, shaft, d * 11.11, 9.711, z + 1.163);
      animate.push((t) => {
        const a = t * 0.349 * d;
        gear.rotation.z = a;
        pinion.rotation.z = pi / 12 - (a * 20) / 12;
        r.rotation.z = a * 1.8 - 0.43;
        plunger.position.y = 10.45 + sin(t * 0.918 + d * 2.12) * 1.016;
      });
    }
  }
  function treasury(f, p, z) {
    for (const s of signs) {
      const a = s * 7.435;
      for (let i = 0; i < 3; i++) {
        const x = s * (6.848 + i * 0.577);
        f.rod(bronze, x, 6.633, z + 0.673, 0.481, 2.368, 0.485);
        f.rod(gold, x, 6.7, z + 0.673, 0.52, 1.896, 0.526);
        f.rod(green, x, 6.71, z + 0.673, 0.555, 1.486, 0.556);
      }
      for (let i = 0; i < 3; i++) {
        const x = a + s * (i - 1) * 0.921;
        f.rod(green, x, 2.468, z + 1.414, 0.219, 3.411, 0.219);
        f.rod(brass, x, 0.987, z + 1.414, 0.364, 0.721, 0.365);
        f.tip(gold, x, 4.351, z + 1.414, 0.362, 0.573, 0.365);
        f.box(steel, x, 1.826, z + 1.413, 1.067, 0.098, 0.193);
      }
      f.box(brass, a, 4.411, z + 1.451, 3.022, 0.074, 0.154);
      const y = 5.86;
      chain(f, brass, [s * 5.29, y + 0.971, z + 1.911], [s * 10, y + 1.545, z + 1.911], 1.007, 0.124, 26);
      f.box(mason, 10.886 * s, 2.243, z, 2.888, 4.888, 1.743);
      f.box(brass, 10.886 * s, 4.588, z, 2.991, 0.413, 1.943);
      spire(f, p, 10.886 * s, 4.881, z, 3.052, 3.815);
      for (let i = 0; i < 3; i++)
        light(f, 10.86 * s + (i - 1) * 0.592, 2.247 + 0.711 * cos(i - 1), z + 1.069, p.light, 0.37);
    }
    f.rod(bronze, 0, 6.97, z + 1.222, 0.343, 3.565, 0.351);
    f.rod(brass, 0, 7.507, z + 1.226, 0.479, 2.56, 0.479);
    for (const y of [6.212, 6.575, 8.481]) {
      f.rod(green, 0, y, z + 1.226, 0.716, 0.131, 0.716);
    }
    f.tip(gold, 0, 9.041, z + 1.226, 0.493, 0.867, 0.493);
  }
  // A single pivot with vertical suspension chains. The pans follow the
  // endpoints of the beam without inheriting its roll.
  function weigh(root, z, animate) {
    const f = new Form();
    f.beam(gold, [-4, 0, 0], [4, 0, 0], 0.12, 0.182);
    for (const s of signs) {
      f.sweep(
        brass,
        [
          [0, 0.541, 0, 0.146],
          [s * 1.26, 0.341, 0, 0.163],
          [s * 2.446, 0.396, 0, 0.123],
          [s * 3.648, 0.217, 0, 0.087],
          [s * 4, 0, 0, 0.132],
        ],
        8,
      );
      leaf(f, green, brass, [0, 0, 0.086], [s * 2.339, 0.113, 0.057], 0.228);
      f.hoop(brass, s * 4, 0, 0, 0.167, 0.067);
    }
    Art.craft.crest(f, green, gold, 0xaaffe0, 0, 0, 0.181, 0.881);
    const beam = mount(root, f, 0, 6.83, z + 2.071);
    animate.push((t) => {
      beam.rotation.z = sin(t * 0.384) * 0.097 - 0.046;
    });
    for (const side of signs) {
      const tray = new Form();
      tray.turn(
        brass,
        0,
        -2.855,
        0,
        [
          [-0.437, 0.013],
          [-0.388, 0.412],
          [-0.154, 0.822],
          [0, 0.912],
          [0.068, 0.94],
          [0.11, 0.793],
        ],
        1,
        16,
      );
      tray.rod(green, 0, -2.781, 0, 1.621, 0.101, 1.628);
      for (let i = 0; i < 3; i++) {
        const a = (tau * i) / 3;
        const q = [sin(a) * 0.811, -2.773, cos(a) * 0.811];
        chain(tray, gold, [0, -0.059, 0], q, 0.019, 0.084, 21);
      }
      for (let j = 0; j < 7; j++) {
        const a = (tau * j) / 7,
          x = sin(a) * 0.462,
          b = cos(a) * 0.462;
        tray.rod(brass, x, -2.695, b, 0.427, 0.189, 0.427);
        tray.rod(gold, x, -2.59, b, 0.44, 0.03, 0.44);
      }
      light(tray, 0, -2.24, 0, 0xfed365, 0.545);
      const pan = mount(root, tray);
      animate.push((t) => {
        const a = beam.rotation.z;
        pan.position.set(4 * side * cos(a), 6.83 + 4 * side * sin(a), z + 2.071);
        pan.rotation.x = sin(t * 0.861 + side * 0.946) * 0.042;
      });
    }
  }
  function choir(f, m, p, z) {
    const blue = lit(0x558dff),
      violet = lit(0x5346ab),
      glass = lit(0x6cc8f5);
    const y = 10.63,
      b = z + 1.082;
    f.rod(sable, 0, y, b, 5.42, 0.418, 5.42, pi / 2);
    for (const s of signs) {
      const x = s * 10.896;
      portal(f, m, 2, x, z + 0.711, 2.462, 0.517, 8.423, 0.02, 0.817);
      spire(f, p, x, 9.483, z, 2.814, 5.815);
      for (let i = 0; i < 3; i++) {
        const Y = 5.685 + i * 1.921;
        f.beam(bone, [s * 12.348, Y, z + 0.893], [s * 9.823, Y + 1.711, z + 0.94], 0.307, 0.359);
      }
      for (const dx of [5.91, 9.131]) {
        const a = s * dx;
        for (let k = 1; k <= 4; k++) {
          f.rod(brass, a, 1.156 + 0.479 * k, z + 1.407, 0.311, 0.112, 0.316);
          f.rod(lit(0xffdd95), a, 1.313 + 0.479 * k, z + 1.407, 0.151, 0.421, 0.149);
        }
      }
      f.beam(brass, [s * 3.42, 6.509, z + 1.891], [s * 11.697, 7.252, z + 1.891], 0.075, 0.096);
      for (let i = 0; i <= 10; i++) {
        const x = (3.652 + i * 0.769) * s;
        const h = 2.5 + abs(i - 5) * 0.655 + sin(i * 0.98) * 0.726;
        f.beam(brass, [x, 6.561 + i * 0.076, z + 1.891], [x, h, z + 1.891], 0.036, 0.039);
        f.rod(steel, x, h - 0.163, z + 1.891, 0.309, 0.413, 0.301);
        f.rod(lit(i % 3 ? 0xffcf7b : 0xaffaff), x, h - 0.179, z + 1.891, 0.331, 0.239, 0.337);
        f.tip(brass, x, h - 0.517, z + 1.891, 0.316, 0.345, 0.315, pi);
        flare(f, x, h - 0.179, z + 1.9, i % 3 ? 0xffbb5d : p.light, 0.954, 0.645);
      }
    }
    const a = (t, r) => [sin(t) * r, y + cos(t) * r, b + 0.231];
    for (let j = 0; j < 12; j++) {
      const m = (tau * j) / 12,
        l = m - pi / 12,
        h = m + pi / 12;
      f.face(j % 2 ? blue : violet, [a(m, 0.153), a(l, 1.611), a(m, 2.594), a(h, 1.611)]);
      f.face(glass, [a(m, 2.612), a(h, 1.632), a(h, 2.417)]);
      f.beam(brass, a(m, 0.1), a(m, 2.641), 0.067, 0.133);
      f.hoop(brass, ...a(m, 1.936), 0.463, 0.068, 0, 0, 0, 12);
      f.rock(lit(0xffcd6e), ...a(m, 1.936), 0.201, 0.366, 0.373, 0, 0, -m);
    }
    for (const r of [0.77, 1.41, 2.461, 2.666]) f.hoop(gold, 0, y, b + 0.285, r, 0.073, 0, 0, 0, 36);
    Art.craft.crest(f, brass, gold, 0xeeffff, 0, y, b + 0.56, 1.023, 12);
    flare(f, 0, y, b + 0.835, p.light, 5.237, 0.896);
  }
  function square(s, m, p) {
    const n = s.floor,
      z = -(s.rooms[C.keep].rz + 0.5) * C.world - 2.27;
    inlay(m, n);
    const f = new Form(),
      room = s.rooms[C.keep];
    pavement(f, s, m, p);
    nave(f, n, m, p, z);
    if (n === 0) treasury(f, p, z);
    else if (n === 1) kiln(f, p, m, z);
    else choir(f, m, p, z);
    const court = f.bake();
    court.position.set(room.x, 0, room.z);
    return court;
  }
  function moving(root, s, animate) {
    const q = s.rooms[C.keep],
      piece = new T.Group();
    piece.position.set(q.x, 0, q.z);
    root.add(piece);
    const z = -(q.rz + 0.5) * C.world - 2.27;
    const steps = [];
    if (!s.floor) weigh(piece, z, steps);
    if (s.floor === 1) furnace(piece, z, steps);
    animate.push((t, h, camera) => {
      piece.visible = abs(h.x - q.x) < (camera ? 39 : 24) && abs(h.z - q.z) < (camera ? 45 : 21);
      if (piece.visible) for (const fn of steps) fn(t);
    });
  }
  return { square, moving, clockwork, portal, crown };
})();
