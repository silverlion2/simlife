"use strict";
// Seven fires for the missing ships. The other bays have a rain-blackened
// tablet or a broken shaft. Keep the copings below the battle sight line.
// Geometry is added directly to the masonry, iron and coal batches.
Art.churchyard = (({ tile, alloy, lit, random, tau }) => {
  const { sin, cos, PI } = Math;
  const ash = [0x878578, 0x89857b, 0x77786d, 0x70726a, 0x99998d].map((c) => tile(4, c)),
    shale = tile(5, 0x66645c),
    lime = tile(4, 0xc9b590),
    grey = tile(4, 0xa79f86),
    peat = tile(4, 0x494236),
    char = tile(5, 0x392e2a),
    worn = alloy(0x8b663d),
    edge = alloy(0xaf8045),
    collar = alloy(0x4b3e35),
    iron = alloy(0x25242a),
    coal = lit(0xe54113),
    glow = lit(0xffad41);
  const bark = [0x775542, 0x765e49, 0x635143, 0x664636].map((c) => tile(0, c));
  const sedge = [0x94824e, 0xb38442, 0xa05526, 0xba984e];
  const briar = [0x707c44, 0x6a804f, 0x98a055, 0x72753b];
  const pick = (r, items) => items[Math.floor(r() * items.length)];
  const bay =
    (a, r) =>
    (u, h, inward = 0) => [sin(a) * (r - inward) + cos(a) * u, h, cos(a) * (r - inward) - sin(a) * u];
  const east = (x, y, z, a, d) => [x + sin(a) * d, y, z + cos(a) * d];
  // Fold each blade along its rib. Both tips stay attached when seen
  // edge-on. No intersecting cards or matte around the dying grass.
  function leaf(f, origin, a, d, h, w, c, twist = 0) {
    const [x, y, z] = origin;
    const at = (s, v, t = 0) => [
      x + sin(a) * s * d + cos(a) * t * w,
      y + v * h + twist * t,
      z + cos(a) * s * d - sin(a) * t * w,
    ];
    const l = at(0.393, 0.718, -1),
      r = at(0.455, 0.691, 1),
      k = at(0.392, 0.774),
      t = at(1, 1);
    f.face(c, [origin, k, l], undefined, [0.211, 0.95, 0.646]);
    f.face(c, [origin, r, k], undefined, [0.208, 0.761, 1]);
    f.face(c, [l, k, t], undefined, [0.646, 0.95, 0.812]);
    f.face(c, [r, t, k], undefined, [0.761, 0.829, 1]);
  }
  function tuft(f, x, y, z, size, r, n = 9, dry = false) {
    const tint = dry ? sedge : briar;
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n + r() * 0.41;
      const base = east(x, y, z, a, r() * 0.061);
      const h = size * (0.176 + 0.762 * r());
      leaf(
        f,
        base,
        a,
        size * (0.287 + 0.671 * r()),
        h,
        (dry ? 0.028 : 0.058) * size * (1.256 + r() * 0.39),
        pick(r, tint),
        (r() - 0.5) * 0.04 * size,
      );
    }
  }
  // The arch carries paired pinnae. The lateral curl changes sign at the
  // summit, so the leaflets overlap instead of forming a feather fan.
  function fern(f, p, r, size) {
    const a0 = r() * tau,
      stem = 0x826738;
    for (let i = 0; i < 4; i++) {
      const a = a0 + (tau * i) / 4 + r() * 0.44,
        len = (0.549 + r() * 0.508) * size,
        high = (0.702 + 0.496 * r()) * len,
        c = pick(r, briar);
      const mid = (t) =>
        east(p[0], p[1] + high * t * (1.592 - 1.161 * t), p[2], a, len * t * (0.48 + t * 0.53));
      let last = p;
      for (let j = 1; j <= 6; j++) {
        const t = j / 6,
          next = mid(t);
        const start = east(last[0], last[1], last[2], a + PI * 0.5, 0.0082 * len),
          end = east(next[0], next[1], next[2], a + PI * 0.5, 0.0082 * len);
        f.face(stem, [last, next, end, start]);
        if (j > 1) {
          for (const s of [-1, 1]) {
            const spread = len * (0.082 + 0.153 * sin(PI * t));
            const root = mid(t - 0.097 + (s === 1 ? 0.03 : 0));
            const endA = a + s * (1.247 - 0.351 * t),
              tip = east(root[0], root[1] + (0.096 - 0.18 * t) * spread, root[2], endA, spread);
            const fork = east(root[0], root[1] + spread * 0.094, root[2], endA, spread * 0.443);
            const l = east(fork[0], fork[1], fork[2], a, 0.141 * spread),
              b = east(fork[0], fork[1] - 0.147 * spread, fork[2], a, -0.144 * spread);
            f.face(c, [root, b, tip, l], undefined, [0.46, 0.782, 0.614, 1]);
          }
        }
        last = next;
      }
      leaf(f, last, a, 0.147 * len, -0.079 * len, 0.028 * len, c);
    }
  }
  // A damp lower course and an individually chipped cap. The front of
  // the masonry is wider at the root. Mortar shows between broken caps.
  function coping(f, a, i, r) {
    const v = bay(a, 11.21);
    const h = 0.527 + (r() - 0.5) * 0.009;
    f.box(shale, ...v(0, 0.198), 0.738, 0.407, 0.638, 0, a);
    const face = pick(r, ash);
    const w = 0.344 + r() * 0.014;
    const flag = pick(r, ash);
    const dent = Math.pow(r(), 3) * 0.081;
    const side = [v(-w, -0.012, 0.359), v(w, -0.012, 0.359), v(w, 0.389, 0.333), v(-w, 0.389, 0.333)];

    f.face(face, side, undefined, [0.63, 0.53, 0.93, 1]);
    const outline = [
      [-w + 0.036, 0.392],
      [w - 0.048, 0.39],
      [w, 0.321 - dent],
      [w, -0.306],
      [w - 0.061, -0.37],
      [-w + 0.044, -0.37],
      [-w, -0.33],
      [-w, 0.31],
    ];
    const rim = outline.map(([x, z], k) => v(x, h - 0.023 - (k === 1 ? dent * 0.32 : 0), z));
    const base = outline.map(([x, z]) => v(x, 0.39, z * 0.965));
    const crown = outline.map(([x, z], k) => v(x * 0.928, h - (k === 0 ? dent * 0.19 : 0), z * 0.92));
    for (let k = 0; k < 8; k++) {
      const next = (k + 1) % 8;
      const low = k === 0 || k === 4 ? 0.94 : 0.69;
      f.face(flag, [base[k], base[next], rim[next], rim[k]], undefined, [0.312, 0.46, low, 0.87]);
      f.face(grey, [rim[k], rim[next], crown[next], crown[k]], undefined, [low, 0.86, 1, 0.86]);
      f.face(flag, [crown[k], crown[next], v(0, h + 0.003)], undefined, [0.79, 0.84, 1]);
    }
    if (i % 6 !== 0) {
      const p = v((r() - 0.5) * 0.309, h - 0.008, -0.189);
      if (i % 4 === 2 || i % 19 === 1) fern(f, p, r, 0.563 + r() * 0.521);
      else if (r() < 0.641) tuft(f, ...p, 0.19 + r() * 0.42, r, 10, r() < 0.35);
      f.rock(
        peat,
        ...v(r() * 0.455 - 0.26, h - 0.006, -0.231),
        0.115 + r() * 0.163,
        0.053 + r() * 0.042,
        0.238,
        0,
        a,
      );
    }
  }

  // A root hangs over the lip before entering the soil. Each strand has
  // its own thickness, shadow at the base and a few shoots in the joints.
  function root(f, a, i, r) {
    const v = bay(a, 11.21),
      s = i % 2 ? 1 : -1;
    const run = 0.23 + r() * 0.46;
    const wood = pick(r, bark);
    const path = [
      [-0.31, 1.048, -0.992, 0.183],
      [-0.114, 0.853, -0.652, 0.157],
      [0.035, 0.662, -0.354, 0.134],
      [run * 0.51, 0.597, -0.091, 0.086],
      [run * 0.73, 0.587, 0.214, 0.061],
      [run * 0.82, 0.567, 0.377, 0.069],
      [run * 0.81, 0.436, 0.452, 0.088],
      [run * 0.972, 0.217, 0.418, 0.072],
      [run, 0.028, 0.588, 0.049],
      [run + 0.239, 0.019, 0.797, 0.029],
      [run + 0.516, -0.007, 0.95, 0.003],
    ];
    const story = path.map(([u, y, z, w]) => [...v(s * u, y, z), w]);
    f.sweep(wood, story, 7);
    for (const n of [0, 1]) {
      const thin = story.slice(1, 10 - n).map(([x, y, z, w], j) => {
        const b = a + 2.267 * j + n * PI;
        return [x + w * sin(b), y + w * cos(b) * 0.314, z + w * cos(b), w * 0.276];
      });
      f.sweep(n ? bark[0] : bark[2], thin, 4);
    }
    f.sweep(
      wood,
      [
        story[6].slice(0, 3).concat(0.058),
        [...v(s * run * 0.462, 0.352, 0.41), 0.048],
        [...v(-0.243 * s, 0.213, 0.377), 0.038],
        [...v(-0.45 * s, 0.051, 0.552), 0.03],
        [...v(-0.778 * s, -0.002, 0.647), 0.008],
      ],
      5,
    );
    tuft(f, ...v(0.29, 0.013, 0.381), 0.51, r, 7, false);
  }
  function loose(f, x, z, w, r) {
    const p = [x, 0.008, z];
    if (w > 0.21 && r() < 0.45) fern(f, p, r, 0.272 + 1.176 * w);
    else tuft(f, ...p, 0.238 + w * 0.77, r, 11, r() < 0.502);
    for (let j = 0; j < 5; j++) {
      const a = tau * r(),
        u = r();
      const q = east(x, 0.023 + 0.009 * r(), z, a, u * 0.261);
      const size = 0.074 + r() * 0.184;
      leaf(f, q, a + 2.71 * r(), size, 0.018 + 0.021 * r(), size * 0.213, pick(r, sedge));
    }
  }
  function shoots(f, x, y, z, len, width, seed) {
    const r = random(seed);
    const size = 0.49 * len + 0.32 * width;
    const dry = r() < 0.29;
    for (let j = 0; j < 3; j++) {
      const b = (j * tau) / 3 + 1.162 * r();
      const base = [x, y, z],
        tip = east(x, y + 0.85 * size, z, b, size * 0.38),
        w = size * 0.113;
      f.face(
        pick(r, dry ? sedge : briar),
        [base, east(x, y + size * 0.49, z, b + 0.4, w), tip, east(x, y + size * 0.38, z, b + 1.85, w)],
        undefined,
        [0.302, 0.743, 0.904, 0.612],
      );
    }
    if (r() < 0.064) {
      for (let j = 0; j < 3; j++) {
        const a = (j * tau) / 3;
        f.rock(0x9a3629, ...east(x, y + size * 0.232, z, a, 0.039), 0.049, 0.068, 0.054, 0, a, -0.184);
      }
    }
  }
  const fires = new Map([
    // bay, height of shaft, relative size of the iron basket
    [1, [1.131, 0.713]],
    [3, [2.113, 1.056]],
    [5, [1.294, 0.728]],
    [7, [2.476, 0.984]],
    [11, [1.754, 0.854]],
    [13, [2.212, 0.949]],
    [17, [1.12, 0.858]],
  ]);
  function column(f, x, z, h, a, r) {
    f.turn(
      shale,
      x,
      0,
      z,
      [
        [0, 0.762],
        [0.35, 0.713],
        [0.452, 0.573],
        [0.539, 0.555],
        [h - 0.176, 0.334],
        [h - 0.089, 0.474],
        [h, 0.346],
      ],
      1,
      8,
      0,
      a,
    );
    f.turn(
      collar,
      x,
      0,
      z,
      [
        [h - 0.17, 0.412],
        [h - 0.133, 0.487],
        [h - 0.099, 0.495],
        [h - 0.06, 0.467],
        [h + 0.017, 0.426],
        [h + 0.139, 0.247],
      ],
      1,
      10,
    );
    f.turn(
      worn,
      x,
      0,
      z,
      [
        [h - 0.095, 0.499],
        [h - 0.072, 0.497],
        [h - 0.069, 0.49],
      ],
      1,
      10,
    );
    for (let j = 0; j < 8; j++) {
      const b = a + ((j + 0.5) * tau) / 8;
      f.beam(pick(r, ash), east(x, 0.377, z, b, 0.514), east(x, h - 0.162, z, b, 0.326), 0.191, 0.133);
    }
  }
  // Curved cage with a split fire bowl, seven tines and hot fuel visible
  // through the rim. Width follows flame size, right down to the embers.
  function cresset(f, x, z, h, k, a, r) {
    column(f, x, z, h, a, r);
    const Y = (v) => h + k * v;
    const at = (d, t, b) => east(x, Y(t), z, b, k * d);
    const turn = (c, profile) =>
      f.turn(
        c,
        x,
        h,
        z,
        profile.map(([t, d]) => [t * k, d * k]),
        1,
        14,
      );
    turn(iron, [
      [0.034, 0.219],
      [0.16, 0.423],
      [0.25, 0.543],
      [0.379, 0.605],
      [0.415, 0.589],
      [0.379, 0.528],
      [0.323, 0.436],
      [0.281, 0.001],
    ]);
    turn(collar, [
      [0.346, 0.597],
      [0.372, 0.654],
      [0.413, 0.653],
      [0.432, 0.634],
      [0.428, 0.563],
    ]);
    turn(edge, [
      [0.405, 0.66],
      [0.416, 0.641],
    ]);
    turn(char, [
      [0.28, 0.077],
      [0.341, 0.48],
      [0.36, 0.457],
      [0.384, 0.001],
    ]);
    for (let j = 0; j < 14; j++) {
      const b = a + (tau * j) / 14;
      const tine = (j & 1) === 0;
      const q = (d, t, radius) => [...at(d, t, b), k * radius];
      const end = (tine ? 0.857 : 0.519) + 0.118 * r();
      f.sweep(
        iron,
        [
          q(0.224, 0.081, 0.079),
          q(0.531, 0.165, 0.049),
          q(0.664, 0.361, 0.064),
          q(0.681, 0.454, 0.036),
          q(tine ? 0.756 : 0.69, end, 0.003),
        ],
        5,
      );
      if (tine) f.rock(worn, ...at(0.722, 0.398, b), 0.083 * k, 0.117 * k, 0.104 * k, 0, b, 0.179);
      const d = r() * 0.29 + 0.137;
      if (!tine)
        f.rock(j % 4 === 3 ? char : coal, ...at(d, 0.392, b), 0.23 * k, 0.14 * k, 0.241 * k, 0.25, b);
      if (tine) f.rock(j % 3 ? coal : glow, ...at(0.451, 0.417, b), 0.11 * k, 0.042 * k, 0.056 * k, 0.16, b);
      if (!tine)
        f.beam(iron, at(0.716, 0.545, b - tau / 14), at(0.716, 0.545, b + tau / 14), 0.047 * k, 0.041 * k);
    }
    const y = Y(0.58);
    f.glow(x, Y(0.557), z, 0xff8729, 3.172 * k, 0.588);
    f.group.userData.firepots.push({ x, y, z, k });
  }

  // A blade mounted point-down against a trefoil niche. Only two window
  // reveals are repeated on each stone. Damage follows the roof line.
  function memorial(f, j, a, h, r) {
    const p = bay(a, 11.976);
    const high = (h > 2 ? 1.93 : 1.034) + 0.214 * r();
    f.box(shale, ...p(0, 0.227), 1.426, 0.458, 0.95, 0, a);
    f.box(grey, ...p(0, 0.489), 1.257, 0.122, 0.924, 0, a);
    f.box(ash[2], ...p(0, high * 0.5 + 0.225), 1.027, high - 0.47, 0.588, 0, a);
    const P = (x, y) => p(x, y, 0.326);
    f.box(peat, ...p(0, (high + 0.546) / 2, 0.303), 0.823, high - 0.544, 0.027, 0, a);
    const chipped = j === 19 || j === 15;
    for (const s of [-1, 1]) {
      const side = s * (0.501 + r() * 0.034);
      const h1 = high + (s === 1 && chipped ? -0.12 : 0);
      f.beam(grey, p(side, 0.421, 0.266), p(side, h1, 0.266), 0.113);
      const l = p(side * 1.12, h1 - 0.039, 0.006),
        b = p(s * 0.272, high + 0.37, 0.006),
        t = p(0, high + 0.524, 0.006);
      f.beam(pick(r, ash), l, b, 0.23, 0.644);
      if (!chipped || s === -1) f.beam(ash[3], b, t, 0.18, 0.597);
      const u = P(side * 0.912, h1 - 0.024),
        w = P(0, high + 0.442);
      f.face(shale, [P(0, h1), u, w]);
      f.beam(lime, P(side, h1 - 0.084), P(0.233 * s, high + 0.313), 0.075);
      f.beam(grey, P(0.233 * s, high + 0.313), P(0, high + 0.499), 0.063);
    }
    const pivot = high - 0.117,
      at = (x, y) => p(x, y, 0.36);
    const tip = at(0, 0.62),
      ridge = p(0, pivot, 0.414);
    for (const s of [-1, 1]) {
      f.face(s < 0 ? collar : worn, [tip, at(s * 0.088, pivot), ridge]);
      f.beam(worn, at(s * 0.256, pivot - 0.09), at(s * 0.074, pivot), 0.063);
      f.beam(collar, at(s * 0.074, pivot), ridge, 0.073);
      f.rock(edge, ...at(s * 0.278, pivot - 0.1), 0.104, 0.107, 0.062, 0, a, 0.46);
    }
    f.beam(iron, at(0, pivot - 0.017), at(0, pivot + 0.305), 0.061);
    f.rock(worn, ...at(0, pivot + 0.294), 0.132, 0.113, 0.119, 0, a, 0.532);
    f.rock(edge, ...p(0, pivot, 0.436), 0.114, 0.145, 0.097, 0, a, 0.537);
    f.rock(peat, ...p(0.475, high - 0.054), 0.187, 0.229, 0.697, 0, a);
    // Salt-pitted bronze and a short run of incised epitaphs.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const root = s * 0.311,
          mid = 0.665 + k * (high - 0.869) * 0.149;
        const mark = (r() * 0.123 + 0.041) * s;
        f.beam(
          k % 2 === 0 ? collar : worn,
          p(root, 0.016 + mid, 0.327),
          p(root - mark, mid, 0.332),
          0.017,
          0.022,
        );
      }
      f.rock(edge, ...p(s * 0.448, 0.763, 0.332), 0.051, 0.069, 0.047, 0, a);
    }
    for (let i = 0; i < 3; i++)
      tuft(f, ...p((r() - 0.5) * 0.798, 0.499, 0.357), r() * 0.42 + 0.181, r, 6, true);
  }
  function beacon(f, j, a) {
    const dim = fires.get(j),
      r = random(30691 + 417 * j);
    if (!dim) return memorial(f, j, a, cos(a) > 0.666 ? 1.17 : 2.7, r);
    cresset(f, sin(a) * 11.94, cos(a) * 11.94, dim[0], dim[1], a, r);
  }
  function perimeter(f) {
    const r = random(8641281);
    for (let i = 0; i < 96; i++) coping(f, (tau * i) / 96, i, r);
    for (let i = 2; i < 20; i += 2) {
      if (i === 18) continue;
      const a = (tau * (i + 0.5)) / 20;
      root(f, a, i / 2, r);
    }
  }
  // Shade the existing masonry batch. Project a second sample of its
  // granite onto the world to break tiled UVs at the ends of the blocks.
  // The same damp line that deepens the colour tightens the reflection.
  function weather(shader) {
    shader.vertexShader =
      "varying vec3 dressed, grainFace;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       dressed=position;
       grainFace=normal;`,
      );
    shader.fragmentShader =
      "varying vec3 dressed, grainFace;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        vec3 axis = abs(grainFace);
        vec2 plane = axis.y>max(axis.x,axis.z) ? dressed.xz : vec2(axis.z>axis.x ? dressed.x : dressed.z,dressed.y);
        // Tile 4 in the common masonry atlas. Mirror inside its gutters.
        vec2 flux = plane*vec2(.533,.666)+vec2(.153,.21);
        vec2 soil = (vec2(1.,0.)+.026+.948*abs(fract(flux)*2.-1.))/vec2(3.,2.);
        vec3 silt = texture2D(map,soil).rgb;
        float grit = clamp(dot(silt,vec3(.595,1.523,.662)),0.,1.);
        float lip = (1.-smoothstep(.612,1.822,dressed.y))*smoothstep(9.76,10.75,length(dressed.xz));
        float joint = 1.-smoothstep(.073,.233,abs(.331-dressed.y+.143*grit));
        float lichen = lip*smoothstep(.47,.861,grit+.218*joint+.047*axis.y);
        float wet = clamp((.23+.44*lip+.114*joint+.08*axis.y)-grit*.109,0.,.87);
        diffuseColor.rgb *= (.895+.782*grit)*mix(vec3(1.),vec3(.723,.901,.667),lichen);
        diffuseColor.rgb += vec3(.018,.024,.007)*lichen;
        diffuseColor.rgb *= mix(1.,.73,joint*lip);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.507,wet);
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        vec3 heightSample = sampledDiffuseColor.rgb*.682 + silt*.318;
        float height = dot(heightSample,vec3(.237,.556,.207));
        // Estimate a surface gradient in the two view-space tangents.
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 tx = cross(dy,normal), ty = cross(normal,dx);
        float vol = dot(tx,dx);
        vec3 slope = sign(vol)*(tx*dFdx(height)+ty*dFdy(height))/max(abs(vol),1.0e-7);
        normal = normalize(normal - clamp(slope*.016,vec3(-.313),vec3(.313)));
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        // The sky is still visible from between the ruined arches.
        outgoingLight+=diffuseColor.rgb*vec3(.096,.118,.137)*(.578+.693*wet);
        #include <opaque_fragment>
      `,
        );
  }
  function washed(group) {
    const stone = group.children.find((m) => m.material === shale.material);
    if (!stone) return;
    const m = stone.material.clone();
    m.onBeforeCompile = weather;
    stone.material = m;
  }
  return { beacon, perimeter, loose, shoots, washed };
})(Art);
