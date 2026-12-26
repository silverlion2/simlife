"use strict";
// A late watch on the east quay. All fittings share one local space.
// The compass rose is let into the planks, level with the knight's feet.
Art.landing = (() => {
  const { Form, T, tile, lit, alloy, tau, pi } = Art;
  const { sin, cos, sqrt, abs, max, min, hypot } = Math;
  const bronze = alloy(0x856245),
    trim = alloy(0xc59a60),
    burnt = alloy(0x46392f),
    verdigris = alloy(0x3c5654),
    iron = alloy(0x242932),
    slate = tile(4, 0x776962),
    bark = tile(0, 0x63463b),
    oak = tile(0, 0x796254),
    char = tile(0, 0x302421);
  const stove = { x: 1.682, y: 0.993, z: -1.493 };
  const sides = [-1, 1];
  const at = (x, y, z, r, a) => [x + r * sin(a), y, z + r * cos(a)];
  // Model-space film on the planking, nails and castings. Larger vessels
  // catch the last amber light, while seams and wet grain stay dark.
  function weather(group) {
    for (const m of group.children) {
      if (!m.isMesh || m.material === lit(0).material) continue;
      const original = m.material;
      const forged = original === alloy(0).material;
      const stock = original === tile(0).material;
      const coated = original.clone();
      m.material = coated;
      if (coated.specular) coated.specular.setHex(forged ? 0x675747 : 0x2e2924);
      if (forged) coated.shininess = 18;
      else if (stock) coated.roughness = 0.756;
      coated.defines = { ...coated.defines, PIER_METAL: forged ? 1 : 0, PIER_WOOD: stock ? 1 : 0 };
      coated.onBeforeCompile = (s) => {
        // Use the ordinary Three shadow and lighting chunks. Install the
        // grain before light integration, with no additional texture maps.
        s.vertexShader =
          "varying vec3 berth;\n" +
          s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nberth=position;");
        s.fragmentShader =
          `
         varying vec3 berth;
         float sand(vec2 st) {
            vec3 p=fract(st.xyx*vec3(.1031,.1030,.0973));
            p+=dot(p,p.yzx+33.33);
            return fract((p.x+p.y)*p.z);
         }
         float slag(vec2 u){
            vec2 p=floor(u),f=fract(u);
            f=f*f*(3.-2.*f);
            return mix(mix(sand(p),sand(p+vec2(1.,0.)),f.x),
                       mix(sand(p+vec2(0.,1.)),sand(p+1.),f.x),f.y);
         }
       ` + s.fragmentShader;
        s.fragmentShader = s.fragmentShader.replace(
          "#include <color_fragment>",
          `
          #include <color_fragment>
          vec2 local=berth.xy+berth.z*vec2(.63,1.11);
          float sampling=length(fwidth(berth));
          float fine=1.-smoothstep(.004,.026,sampling);
          float erosion=slag(local*11.36);
          float spots=slag(local*54.7);
          float grit=mix(.49,sand(floor(local*356.)),fine);
          float rust=.542*erosion+.332*spots+.126*grit;
          #if PIER_METAL == 1
             vec3 scaleTint=mix(vec3(.32,.42,.38),vec3(1.1,.96,.82),smoothstep(.24,.72,rust));
             float good=smoothstep(.53,.89,rust);
             diffuseColor.rgb=diffuseColor.rgb*scaleTint*(.74+.4*grit)+vec3(.092,.068,.05)*good;
          #elif PIER_WOOD == 1
             vec2 grain=local.xy*vec2(4.6,94.);
             float rings=slag(grain+vec2(1.2,2.9)*erosion);
             vec3 dry=diffuseColor.rgb*(.441+.537*rust+.49*rings);
             diffuseColor.rgb=mix(dry,dry*vec3(1.24,1.42,1.54),smoothstep(.25,.81,spots+grit*.28)*.51);
          #else
             diffuseColor.rgb*=.486+.761*spots+.322*grit;
          #endif
       `,
        );
        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          float heightFade=smoothstep(-.043,.776,berth.y);
          float patina=.684+.263*rust+.053*heightFade;
          float dotEye=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float edge=pow(1.-dotEye,3.);
          float horizon=1.-smoothstep(.026,.318,abs(reflect(-normalize(vViewPosition),normal).y-.25));
          #if PIER_METAL == 1
             outgoingLight*=patina*.79;
             outgoingLight+=vec3(.092,.118,.152)*edge*(.5+spots)+diffuseColor.rgb*horizon*.366;
          #else
             outgoingLight*=patina;
          #endif
          #include <opaque_fragment>
       `,
        );
      };
    }
    return group;
  }
  function rose(f) {
    const arc = (material, r, R, a, b, y = 0.001) =>
      f.face(material, [at(0, y, 0, r, a), at(0, y, 0, R, a), at(0, y, 0, R, b), at(0, y, 0, r, b)]);
    for (let j = 0; j < 96; j++) {
      const a = (j * tau) / 96,
        b = a + tau / 96;
      arc(j % 12 ? burnt : verdigris, 1.021, 1.151, a + 0.0004, b - 0.0004);
      arc(iron, 0.807, 0.862, a, b, -0.002);
      arc(j % 3 ? bronze : trim, 1.116 - (j % 6 ? 0.018 : 0.056), 1.119, a - 0.004, a + 0.004, 0.004);
      if (j % 6 === 0) {
        const R = j % 24 ? 1.009 : 0.991,
          t = j % 12 ? 0.895 : 0.704;
        const x = a + (b - a) * 0.14;
        const u = at(0, 0.003, 0, R, x),
          v = at(0, 0.003, 0, t, x);
        for (const side of sides)
          f.face(side === 1 ? bronze : trim, [u, at(0, 0.003, 0, 0.945, x + side * 0.042), v]);
      }
      if (j % 12 === 3 || j % 12 === 9) f.rod(verdigris, ...at(0, 0.004, 0, 1.065, a), 0.041, 0.013, 0.041);
    }
    for (const [r, d, m] of [
      [1.157, 0.013, iron],
      [1.139, 0.009, trim],
      [1.022, 0.008, bronze],
      [0.873, 0.006, bronze],
      [0.81, 0.005, trim],
    ])
      f.hoop(m, 0, 0.0, 0, r, d, pi / 2, 0, 0, 92);
  }
  function boards(f, r) {
    // Stagger butt joints. Deck spikes are dark until a turned head
    // happens to catch light. Long joints tend to the perspective centre.
    f.box(char, -1, -0.261, 0.971, 12, 0.231, 6.17);
    for (let i = -19; i <= 13; i++) {
      const x = i * 0.294;
      let z = -2.19;
      for (let j = 0; z < 4.19; j++) {
        const size = j ? 1.97 + r() * 1.277 : 0.861 + r() * 2.241;
        const top = -0.009 - 0.0032 * r();
        f.box(
          [oak, bark, oak, tile(0, 0x614943), tile(0, 0x755647)][(i + 20 + j * 3) % 5],
          x,
          top - 0.092,
          z + size / 2,
          0.29,
          0.184,
          size - 0.009,
        );
        if (abs(x) < 3.141) {
          for (const s of sides) {
            f.rod(iron, x + s * 0.092, top + 0.0013, z + 0.073, 0.03, 0.009, 0.028);
            const long = 0.187 + r() * 0.411;
            f.box(
              char,
              x + s * (0.079 + 0.043 * r()),
              top + 0.0011,
              z + 0.134 + long * 0.5,
              0.004,
              0.001,
              long,
              0,
              r() * 0.02 - 0.01,
            );
          }
        }
        z += size;
      }
    }
    for (let row = -1; row < 3; row++) {
      const x = 1.617 + row * 2.947;
      f.box(iron, x, -0.016, 0.88, 0.069, 0.041, 5.766);
      for (let j = 0; j < 17; j++)
        f.rod(j % 5 ? burnt : bronze, x, 0.009, j * 0.322 - 1.742, 0.035, 0.016, 0.034);
    }
    rose(f);
  }

  // Fibre hawsers. Twist three thinner strands along the tangent of the
  // sagging line. The main span hangs slack. The hauling end is taut.
  const fibre = [0x83684b, 0x6a4d38, 0x8e7456],
    tar = 0x442f24;
  function line(f, from, to, slack = 0.213, weight = 0.029) {
    const [x, y, z] = from,
      dx = to[0] - x,
      dy = to[1] - y,
      dz = to[2] - z;
    const span = hypot(dx, dy, dz),
      count = Math.ceil(span * 51);
    const knots = (t) => [x + dx * t, y + dy * t - slack * 4 * t * (1 - t), z + dz * t];
    for (let j = 0; j < 3; j++) {
      const trace = Array.from({ length: count + 1 }, (_, k) => {
        const t = k / count,
          a = t * span * 38.4 + (j * tau) / 3,
          offset = weight * 0.437;
        const [px, py, pz] = knots(t);
        const theta = Math.atan2(dy - 4 * slack * (1 - 2 * t), dx);
        return [
          px - sin(theta) * sin(a) * offset,
          py + cos(theta) * sin(a) * offset,
          pz + cos(a) * offset,
          weight * 0.592,
        ];
      });
      f.sweep(fibre[j], trace, 5);
    }
    for (const side of sides) {
      for (let k = 1; k <= 6; k++) {
        const t = (0.112 + k * 0.011) / span;
        const [u, v, w] = knots(side > 0 ? 1 - t : t);
        f.hoop(k % 2 ? tar : fibre[1], u, v, w, weight, 0.005, 0, pi * 0.5, 0, 9);
      }
    }
  }
  function cleat(f, x, h, z, r) {
    f.box(iron, x, 0.026, z, 0.406, 0.062, 0.368);
    f.turn(
      bark,
      x,
      0,
      z,
      [
        [-0.182, 0.149],
        [0.121, 0.15],
        [0.264, 0.133],
        [h * 0.663, 0.137],
        [h, 0.123],
      ],
      0.918,
      11,
    );
    for (let j = 0; j < 11; j++) {
      const a = (tau * (j + 0.433)) / 11;
      const [u, , w] = at(x, 0, z, 0.131, a);
      const L = h * 0.64 + 0.163 * r();
      f.box(j % 2 ? oak : char, u, L / 2 + 0.053, w, 0.053, L, 0.014, 0.014, a);
    }
    for (const [y, R, d] of [
      [0.083, 0.161, 0.077],
      [h - 0.082, 0.146, 0.071],
      [h - 0.352, 0.141, 0.029],
    ]) {
      f.turn(
        iron,
        x,
        y,
        z,
        [
          [0, R],
          [0.007, R + 0.005],
          [d - 0.008, R + 0.005],
          [d, R],
        ],
        1,
        10,
      );
      f.hoop(burnt, x, y + 0.003, z, R, 0.009, pi * 0.5, 0, 0, 12);
      for (let i = -2; i <= 2; i++) {
        const [a, b, c] = at(x, y + d * 0.487, z, R + 0.004, i * 0.603);
        f.rock(bronze, a, b, c, 0.026, 0.029, 0.019, 0, i * 0.603);
      }
    }
    f.turn(
      iron,
      x,
      h,
      z,
      [
        [-0.026, 0.141],
        [0.028, 0.132],
        [0.039, 0.083],
        [0.045, 0.0],
      ],
      1,
      10,
    );
    f.hoop(bronze, x, h + 0.014, z, 0.136, 0.008, pi / 2, 0, 0, 12);
    // Snowmelt breaks at the worn rim and leaves a crescent of exposed iron.
    for (let i = 0; i < 7; i++) {
      const rad = 0.073 * sqrt(r());
      f.rock(
        tile(5, i % 2 ? 0x87abba : 0xadc1c8),
        x - 0.021 + rad * cos(i),
        h + 0.037 + 0.006 * r(),
        z + rad * sin(i),
        0.141,
        0.025 + r() * 0.033,
        0.081,
        0,
        r() * 2,
        0,
      );
    }
    const v = h - 0.234;
    f.rod(iron, x, v, z + 0.131, 0.069, 0.123, 0.069, pi / 2);
    f.hoop(iron, x, v - 0.068, z + 0.186, 0.076, 0.015, 0.234, -0.113, 0, 17);
    f.rock(bronze, x, v, z + 0.206, 0.057, 0.059, 0.043);
    for (let j = 0; j < 3; j++) {
      const row = Array.from({ length: 29 }, (_, i) => {
        const a = (i * tau) / 25;
        return [
          x + 0.152 * sin(a),
          v + 0.062 - 0.046 * j + 0.017 * sin(a * 1.041 - 0.4),
          z + 0.151 * cos(a),
          0.023,
        ];
      });
      f.sweep(fibre[j], row, 6);
    }
    return [x, v + 0.018, z + 0.151];
  }
  function hawser(f, r) {
    const start = [-5.24, -2.94, -1.433, 0.763, 2.625];
    const anchors = start.map((u, j) => cleat(f, u, [0.668, 0.64, 0.703, 0.642, 0.755][j], -1.927, r));
    for (let j = 1; j < start.length; j++)
      line(f, anchors[j - 1], anchors[j], j === 3 ? 0.173 : 0.131, 0.031);
    f.sweep(
      fibre[1],
      Array.from({ length: 242 }, (_, i) => {
        const u = i * 0.208,
          L = 0.094 + i * 0.00133;
        return [-1.91 + L * sin(u), 0.023 - 0.004 * cos(u * 0.12), -1.103 + L * cos(u), 0.021];
      }),
      6,
    );
    f.sweep(fibre[0], [
      [-1.91, 0.041, -0.692, 0.024],
      [-2.36, 0.034, -0.701, 0.024],
      [-2.71, 0.028, -1.07, 0.024],
      [-2.91, 0.093, -1.532, 0.025],
      [-2.941, 0.33, -1.773, 0.027],
    ]);
    f.sweep(tar, [
      [-1.924, 0.032, -1.076, 0.017],
      [-1.664, 0.067, -1.21, 0.017],
      [-1.385, 0.041, -1.131, 0.016],
      [-1.238, 0.064, -1.099, 0.003],
    ]);
  }
  // Three wrought scrolls support a split iron basket. The ceramic belly
  // has narrow vents between raised ribs. Only the actual coals emit.
  function cresset(f, r) {
    const { x, y, z } = stove;
    const ring = (mat, h, R, d) => f.hoop(mat, x, h, z, R, d, pi / 2, 0, 0, 31);
    f.turn(
      iron,
      x,
      0,
      z,
      [
        [-0.02, 0.305],
        [0.036, 0.302],
        [0.093, 0.244],
        [0.112, 0.177],
        [0.138, 0.141],
        [0.267, 0.091],
        [0.342, 0.089],
        [0.388, 0.079],
        [0.516, 0.093],
        [0.594, 0.104],
        [0.632, 0.141],
        [0.689, 0.226],
        [0.725, 0.243],
        [0.76, 0.264],
      ],
      1,
      14,
    );
    for (const [h, u, w] of [
      [0.043, 0.296, 0.011],
      [0.103, 0.197, 0.011],
      [0.284, 0.091, 0.018],
      [0.487, 0.095, 0.007],
      [0.541, 0.104, 0.015],
      [0.648, 0.187, 0.018],
      [0.712, 0.245, 0.01],
    ])
      ring(bronze, h, u, w);
    for (let i = 0; i < 5; i++) {
      const a = (tau * (i + 0.5)) / 5;
      const P = (L, h, w, t = a) => [...at(x, h, z, L, t), w];
      f.sweep(
        iron,
        [
          P(0.307, 0.042, 0.031),
          P(0.228, 0.125, 0.023),
          P(0.153, 0.263, 0.021),
          P(0.124, 0.401, 0.014),
          P(0.153, 0.563, 0.016),
          P(0.23, 0.677, 0.032),
          P(0.249, 0.754, 0.048),
        ],
        7,
      );
      f.sweep(
        bronze,
        [
          P(0.093, 0.342, 0.013),
          P(0.166, 0.429, 0.016),
          P(0.198, 0.486, 0.011),
          P(0.207, 0.431, 0.009),
          P(0.178, 0.422, 0.003),
        ],
        5,
      );
      f.rock(burnt, ...at(x, 0.22, z, 0.192, a), 0.051, 0.154, 0.061, 0, a, 0.11);
    }
    f.turn(
      burnt,
      x,
      0,
      z,
      [
        [0.649, 0.163],
        [0.729, 0.235],
        [0.8, 0.267],
        [0.85, 0.289],
        [0.923, 0.312],
        [0.946, 0.293],
        [0.809, 0.244],
        [0.811, 0.001],
      ],
      1,
      17,
    );
    ring(iron, 0.812, 0.274, 0.029);
    ring(iron, 0.948, 0.327, 0.022);
    ring(bronze, 0.924, 0.324, 0.006);
    for (let i = 0; i < 13; i++) {
      const a = (i * tau) / 13;
      const P = (R, h, d, t = a) => [...at(x, h, z, R, t), d];
      f.sweep(
        iron,
        [
          P(0.204, 0.677, 0.027),
          P(0.3, 0.824, 0.019),
          P(0.333, 0.954, 0.03),
          P(0.346, 1.092, 0.017),
          P(0.366, 1.157 + 0.026 * sin(a * 5), 0.008),
          P(0.387, 1.186 + 0.043 * sin(a * 5), 0.003),
        ],
        6,
      );
      f.sweep(bronze, [P(0.252, 0.714, 0.006), P(0.324, 0.865, 0.008), P(0.351, 0.947, 0.013)], 5);
      f.rock(bronze, ...at(x, 0.952, z, 0.36, a), 0.047, 0.074, 0.021, 0, a, 0);
      // Narrow slots remain dark round the rim of the fire.
      f.rock(
        lit(i % 3 ? 0xa53411 : 0xca4d22),
        ...at(x, 0.876, z, 0.307, a + 0.24),
        0.027,
        0.06,
        0.021,
        0,
        a + 0.24,
      );
    }
    f.rod(lit(0xca3f0e), x, 0.931, z, 0.597, 0.021, 0.59);
    for (let i = 0; i < 93; i++) {
      const a = i * 2.41,
        L = 0.293 * sqrt(r()),
        h = y - 0.01 + r() * 0.06 - 0.17 * L;
      const [u, , w] = at(x, h, z, L, a);
      f.rock(
        i % 3 ? (i % 2 ? char : iron) : lit(i % 2 ? 0xf92c07 : 0xb84114),
        u,
        h,
        w,
        0.044 + r() * 0.092,
        0.053,
        0.064 + r() * 0.041,
        r(),
        a,
        r(),
      );
      if (i % 5 === 0) f.rock(lit(0xff8c26), u, h + 0.029, w, 0.061, 0.016, 0.027, r() * 0.213, a);
    }
    f.glow(x, 1.22, z, 0xff6624, 1.818, 0.422);
    f.glow(x, 1.07, z, 0xff922f, 0.876, 0.657);
  }

  function drift(f, r) {
    // Loose pieces stop at the scraped circle. Vary edge height without
    // displacing the walking surface or the test pose of the actor.
    for (let j = 0; j < 174; j++) {
      const x = -5 + r() * 8.37,
        z = -1.944 + r() * 2.14;
      if ((z > -0.952 && abs(x) < 1.924) || hypot(x, z) < 1.334 || hypot(x - stove.x, z - stove.z) < 0.566)
        continue;
      const m = tile(5, j % 2 ? 0x8bacc4 : 0x8090a6);
      f.rock(
        m,
        x,
        -0.018,
        z,
        0.039 + 0.627 * r(),
        0.038 + 0.112 * r(),
        0.232 + r() * 0.16,
        0.023 * r(),
        r() * 0.411,
        r() * 0.04,
      );
    }
  }
  function stage() {
    const f = new Form(),
      r = Art.random(19951);
    boards(f, r);
    hawser(f, r);
    cresset(f, r);
    drift(f, r);
    const root = weather(f.bake());
    // Shadow footprints remain in software mode when shadow maps are off.
    for (const [x, z, w, d, alpha] of [
      [stove.x, stove.z, 0.948, 0.853, 0.86],
      [-1.948, -1.109, 1.221, 0.958, 0.62],
      [0, -0.06, 1.844, 1.147, 0.43],
    ]) {
      const shadow = Art.shadow(w, d, alpha);
      shadow.position.set(x, 0.007, z);
      root.add(shadow);
    }
    return root;
  }
  return { stage, stove };
})();
