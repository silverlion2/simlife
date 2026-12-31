"use strict";
// Quiet wildlife on the Reach. All state is presentation-local: no game RNG,
// damage targets, loot, collision bodies or extra entries in the save.
Art.wildlife = (() => {
  const { T, pi, tau, random } = Art;
  const { min, max, sin, cos, sqrt, hypot, atan2, acos, abs, floor } = Math;
  const clamp = (x, l = 0, h = 1) => min(h, max(l, x));
  const blend = (a, b, x) => a + (b - a) * x;
  const ease = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const wrap = (x) => atan2(sin(x), cos(x));
  const sq = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const sides = [-1, 1];

  // Short anatomical sections, in joint space. X is breadth and the last
  // radius is perpendicular to the local line of the spine. Colour across the
  // belly and back is interpolated over the same skin as the axial curve.
  function bone(parent, x = 0, y = 0, z = 0) {
    const b = new T.Object3D();
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    b.skin = { p: [], n: [], c: [], i: [], uv: [], far: [] };
    return b;
  }
  function section(b, back, belly, rings, count = 8) {
    const { p, n, c, i, uv, far } = b.skin;
    const across = max(1, Math.round(tau * 3.15 * max(...rings.map((r) => r[3]))));
    let along = 0;
    const dorsal = new T.Color(back),
      ventral = new T.Color(belly ?? back);
    for (let k = 0; k < rings.length; k++) {
      const [x, y, z, w, d = w] = rings[k];
      const a = rings[max(k - 1, 0)],
        h = rings[min(k + 1, rings.length - 1)];
      const pitch = atan2(h[1] - a[1], h[2] - a[2]),
        cy = cos(pitch),
        sy = sin(pitch);
      const offset = p.length / 3;
      along += hypot(a[1] - y, a[2] - z) * 2.93;
      for (let j = 0; j <= count; j++) {
        uv.push((j / count) * across, along);
        const u = cos((j * tau) / count),
          v = sin((j * tau) / count),
          shade = ease((-0.15 - v) * 1.61);
        const nx = u * d,
          ny = v * w,
          axis = (a[3] - h[3]) * 0.82;
        const inv = 1 / max(0.00001, hypot(nx, ny, axis));
        p.push(x + u * w, y + v * d * cy, z - v * d * sy);
        n.push(nx * inv, (ny * cy + axis * sy) * inv, (-ny * sy + axis * cy) * inv);
        c.push(
          blend(dorsal.r, ventral.r, shade),
          blend(dorsal.g, ventral.g, shade),
          blend(dorsal.b, ventral.b, shade)
        );
        if (!k || !j) continue;
        const v0 = offset + j,
          v1 = v0 - count - 1;
        i.push(v1 - 1, v1, v0, v1 - 1, v0, v0 - 1);
        // Reuse the exact joint poses for small silhouettes across the
        // road. Tiny eye catchlights and coat stipples disappear first.
        if (count > 5 && (j === count || !(j % 2))) {
          const step = j % 2 ? 1 : 2;
          far.push(v1 - step, v1, v0, v1 - step, v0, v0 - step);
        }
      }
    }
  }
  function bead(b, tint, x, y, z, w, d = w, h = w, detail = 6) {
    const start = b.skin.far.length;
    section(
      b,
      tint,
      null,
      [
        [x, y, z - d, 0.0002],
        [x, y, z - d * 0.67, w * 0.78, h * 0.78],
        [x, y, z, w, h],
        [x, y, z + d * 0.67, w * 0.78, h * 0.78],
        [x, y, z + d, 0.0002],
      ],
      detail
    );
    if (w < 0.032) b.skin.far.length = start;
  }
  function finish(root, controls) {
    const bindings = [],
      index = [],
      far = [],
      color = [],
      uv = [];
    root.traverse((b) => {
      const raw = b.skin;
      if (!raw.p.length) return;
      const offset = color.length / 3;
      for (const j of raw.i) index.push(offset + j);
      for (const j of raw.far) far.push(offset + j);
      color.push(...raw.c);
      uv.push(...raw.uv);
      bindings.push({ b, p: new Float32Array(raw.p), n: new Float32Array(raw.n), offset });
      delete b.skin;
    });
    return {
      root,
      bindings,
      color: new Float32Array(color),
      uv: new Float32Array(uv),
      index,
      far,
      vertices: color.length / 3,
      ...controls,
    };
  }

  function grazer(hare) {
    const root = bone(),
      trunk = bone(root);
    const coat = hare ? 0xa47654 : 0xb16a37,
      dark = hare ? 0x65402b : 0x773a21,
      belly = 0xffebc2;
    const neck = bone(trunk, 0, hare ? 0.032 : 0.045, hare ? 0.132 : 0.35);
    const head = bone(neck, 0, 0, hare ? 0.128 : 0.556);
    const tail = bone(trunk, 0, hare ? 0.055 : 0.097, hare ? -0.211 : -0.485);
    if (hare) {
      section(
        trunk,
        coat,
        belly,
        [
          [0, 0.012, -0.254, 0.01],
          [0, 0.017, -0.212, 0.104, 0.123],
          [0, 0.036, -0.123, 0.137, 0.158],
          [0, 0.01, 0.054, 0.115, 0.124],
          [0, 0.016, 0.146, 0.085, 0.096],
          [0, 0.01, 0.197, 0.006],
        ],
        10
      );
      section(neck, coat, belly, [
        [0, 0, -0.067, 0.03],
        [0, 0, 0, 0.092],
        [0, 0, 0.107, 0.069],
        [0, 0, 0.16, 0.035],
      ]);
      section(
        head,
        coat,
        belly,
        [
          [0, 0.023, -0.091, 0.014],
          [0, 0.027, -0.035, 0.09, 0.103],
          [0, 0.025, 0.035, 0.098, 0.107],
          [0, 0.004, 0.091, 0.077, 0.069],
          [0, -0.004, 0.161, 0.032],
          [0, 0, 0.174, 0.002],
        ],
        10
      );
      bead(tail, belly, 0, 0.026, -0.034, 0.053, 0.068, 0.053);
      bead(head, 0x492c26, 0, 0.011, 0.164, 0.018, 0.014, 0.012);
    } else {
      section(
        trunk,
        coat,
        belly,
        [
          [0, 0.035, -0.537, 0.019],
          [0, 0.05, -0.467, 0.163, 0.185],
          [0, 0.017, -0.336, 0.213, 0.225],
          [0, 0.032, -0.191, 0.183, 0.18],
          [0, -0.011, 0.028, 0.189, 0.221],
          [0, -0.005, 0.21, 0.204, 0.252],
          [0, 0.019, 0.339, 0.167, 0.225],
          [0, 0.031, 0.467, 0.074, 0.124],
          [0, 0.049, 0.491, 0.015],
        ],
        12
      );
      section(
        neck,
        dark,
        0xe2b47d,
        [
          [0, 0.013, -0.133, 0.077],
          [0, -0.009, 0.015, 0.17, 0.19],
          [0, -0.012, 0.175, 0.119, 0.154],
          [0, -0.007, 0.398, 0.087, 0.103],
          [0, -0.016, 0.536, 0.082, 0.097],
          [0, 0, 0.607, 0.035],
        ],
        10
      );
      section(
        head,
        coat,
        0xf7daab,
        [
          [0, 0.017, -0.108, 0.005],
          [0, 0.022, -0.058, 0.081, 0.114],
          [0, 0.018, 0.027, 0.097, 0.126],
          [0, -0.006, 0.113, 0.083, 0.093],
          [0, -0.019, 0.211, 0.056, 0.066],
          [0, -0.023, 0.287, 0.048, 0.047],
          [0, -0.022, 0.313, 0.014, 0.028],
        ],
        10
      );
      section(
        tail,
        0x5d2b1b,
        belly,
        [
          [0, 0, 0.012, 0.037],
          [0, 0, -0.073, 0.051, 0.034],
          [0, 0, -0.167, 0.003],
        ],
        7
      );
      section(
        head,
        0x221a18,
        0x352920,
        [
          [0, 0.009, 0.242, 0.037, 0.016],
          [0, 0.001, 0.284, 0.053, 0.033],
          [0, -0.009, 0.313, 0.044, 0.026],
          [0, -0.01, 0.323, 0.017, 0.012],
        ],
        10
      );
    }
    const ears = [],
      legs = [];
    for (const s of sides) {
      const eyeX = s * (hare ? 0.086 : 0.079),
        eyeZ = hare ? 0.047 : 0.069;
      bead(head, 0x512b21, eyeX - s * 0.004, 0.053, eyeZ, 0.011, 0.031, 0.024, 7);
      bead(head, 0x170f0c, eyeX, 0.054, eyeZ, 0.012, 0.025, 0.021, 8);
      bead(head, 0xe1deca, eyeX + s * 0.011, 0.062, eyeZ + 0.006, 0.003, 0.004, 0.003, 5);
      const ear = bone(head, s * 0.044, hare ? 0.098 : 0.103, hare ? 0.002 : -0.035);
      const height = hare ? 0.213 : 0.158;
      section(
        ear,
        dark,
        null,
        [
          [0, 0, 0, 0.016],
          [s * 0.016, height * 0.44, -0.016, 0.043, 0.023],
          [s * 0.024, height * 0.78, -0.022, 0.035, 0.016],
          [s * 0.019, height, -0.022, 0.002],
        ],
        7
      );
      section(
        ear,
        hare ? 0xda9e8d : 0xf7d3ad,
        null,
        [
          [s * 0.008, height * 0.13, 0.012, 0.006],
          [s * 0.013, height * 0.44, 0.004, 0.031, 0.005],
          [s * 0.023, height * 0.81, -0.009, 0.006],
        ],
        6
      );
      ears.push({ ear, s });
      if (!hare) {
        // Small cream dapples at the rump, as on a fallow doe.
        for (let k = 0; k < 6; k++) {
          const y = 0.089 + (k % 2) * 0.082,
            z = -0.352 + k * 0.058;
          const w = (k < 3 ? 0.211 : 0.183) * sqrt(1 - ((y - 0.018) / (k < 3 ? 0.224 : 0.193)) ** 2);
          bead(trunk, 0xcf9d69, s * (w - 0.011), y, z, 0.016, 0.024, 0.017, 6);
        }
      }
      for (const fore of [false, true]) {
        const x = s * (hare ? 0.084 : 0.117),
          z = fore ? (hare ? 0.117 : 0.302) : hare ? -0.126 : -0.329;
        const upper = bone(trunk, x, 0, z);
        const thigh = hare ? (fore ? 0.128 : 0.178) : fore ? 0.467 : 0.544;
        const cannon = hare ? (fore ? 0.117 : 0.154) : fore ? 0.368 : 0.337;
        const lower = bone(upper, 0, -thigh, 0),
          foot = bone(lower, 0, -cannon, 0);
        const w = hare ? (fore ? 0.044 : 0.075) : fore ? 0.083 : 0.108;
        section(
          upper,
          coat,
          null,
          [
            [0, 0.066, 0, 0.014],
            [0, 0.009, 0, w, w * 1.2],
            [0, -thigh * 0.37, fore ? -w * 0.27 : w * 0.9, w * 0.87, w * 1.12],
            [0, -thigh * 0.73, fore ? -w * 0.18 : -w * 0.12, w * 0.47, w * 0.51],
            [0, -thigh, 0, w * 0.31],
            [0, -thigh - 0.012, 0, 0.002],
          ],
          7
        );
        const width = hare ? 0.019 : 0.026;
        section(
          lower,
          fore ? coat : dark,
          null,
          [
            [0, 0.013, 0, width],
            [0, 0, 0, width * 1.25],
            [0, -cannon * 0.65, 0.012, width * 0.78],
            [0, -cannon, 0, width],
            [0, -cannon - 0.008, 0.013, 0.004],
          ],
          6
        );
        const hoof = hare ? 0xce9b77 : 0x36241c;
        section(
          foot,
          hoof,
          null,
          [
            [0, 0, -0.034, 0.008],
            [0, -0.009, -0.012, width * 1.3],
            [0, -0.014, hare && !fore ? 0.107 : 0.054, width * 1.31, width * 0.77],
            [0, -0.019, hare && !fore ? 0.14 : 0.071, 0.007],
          ],
          6
        );
        legs.push({ fore, s, upper, lower, foot, thigh, cannon, z });
      }
    }
    return finish(root, { trunk, neck, head, tail, legs, ears });
  }

  // Cambered inner wing and separated primaries. The outer pinions hinge
  // behind the wrist on the recovery stroke and trail the body at rest.
  function fan(joint, tint, s, x0, x1, z0, z1, root, tip, kink = 0) {
    const { p, n, c, i, uv, far } = joint.skin,
      col = new T.Color(tint);
    const start = p.length / 3;
    for (let k = 0; k <= 2; k++) {
      const t = k * 0.5;
      for (let j = 0; j < 2; j++) {
        const width = blend(root, tip, j);
        p.push(s * blend(x0, x1, j), (k === 1 ? 0.018 : 0) + j * kink, blend(z0, z1, j) - width * t);
        n.push(-s * kink, 0.96, 0.33 - 0.66 * t);
        uv.push(t * width * 3.61, blend(x0, x1, j) * 3.61);
        const shade = 0.78 + 0.22 * (1 - t);
        c.push(shade * col.r, shade * col.g, shade * col.b);
      }
    }
    if (s === 1) far.push(start, start + 1, start + 5, start, start + 5, start + 4);
    else far.push(start, start + 5, start + 1, start, start + 4, start + 5);
    for (let j = start; j < start + 4; j += 2) {
      if (s === 1) i.push(j, j + 1, j + 3, j, j + 3, j + 2);
      else i.push(j, j + 3, j + 1, j, j + 2, j + 3);
    }
  }
  function bird(gull) {
    const root = bone(),
      trunk = bone(root),
      head = bone(trunk, 0, 0.047, 0.156),
      tail = bone(trunk, 0, 0, -0.151);
    const white = gull ? 0xfff7dc : 0x273442,
      grey = gull ? 0xa9b8c3 : 0x182030,
      ink = 0x101721,
      gold = gull ? 0xe3a737 : ink;
    section(trunk, grey, white, [
      [0, 0, -0.23, 0.012],
      [0, 0.003, -0.128, 0.063, 0.067],
      [0, 0.004, 0.014, 0.088, 0.096],
      [0, 0.011, 0.092, 0.077, 0.091],
      [0, 0.038, 0.165, 0.051],
      [0, 0.05, 0.186, 0.017],
    ]);
    section(
      head,
      white,
      gull ? white : ink,
      [
        [0, 0, -0.059, 0.027],
        [0, 0.006, 0, 0.068],
        [0, 0.007, 0.041, 0.058],
        [0, 0, 0.074, 0.032],
      ],
      7
    );
    section(
      head,
      gold,
      null,
      [
        [0, -0.003, 0.045, 0.026],
        [0, -0.008, 0.133, 0.014],
        [0, -0.019, 0.166, 0.002],
      ],
      6
    );
    const wings = [];
    for (const s of sides) {
      bead(head, ink, 0.052 * s, 0.023, 0.035, 0.011, 0.014, 0.012, 5);
      bead(head, 0xe3c795, 0.061 * s, 0.027, 0.041, 0.003, 0.004, 0.004, 4);
      const arm = bone(trunk, s * 0.055, 0.027, 0.049);
      const hand = bone(arm, s * 0.327, 0, 0.044);
      fan(arm, grey, s, 0, 0.327, 0.057, 0.101, 0.258, 0.19);
      fan(arm, white, s, 0, 0.327, -0.129, -0.049, 0.099, 0.064);
      fan(hand, grey, s, 0, 0.183, 0.057, -0.002, 0.197, 0.144, -0.012);
      for (let k = 0; k < 5; k++) {
        const x = 0.073 + 0.027 * k;
        fan(
          hand,
          k === 4 ? ink : k > 2 ? 0x243245 : grey,
          s,
          x,
          0.235 + (0.101 * k) / 4,
          -0.063 + 0.02 * k,
          -0.24 + 0.047 * k,
          0.091,
          0.007,
          -0.031 - 0.005 * k
        );
      }
      fan(tail, gull ? white : ink, s, 0, 0.093, 0, -0.021, 0.199, 0.145);
      const foot = bone(trunk, 0.036 * s, -0.042, -0.031);
      section(
        foot,
        gold,
        null,
        [
          [0, 0, 0, 0.011],
          [0, -0.066, -0.024, 0.008],
          [0, -0.128, 0.004, 0.007],
        ],
        5
      );
      fan(foot, gold, s, -0.018, 0.032, 0.046, 0.057, 0.065, 0.051);
      // Webbed or splayed foot stays below the breast before tucking back.
      for (let k = foot.skin.p.length - 17; k < foot.skin.p.length; k += 3) foot.skin.p[k] -= 0.127;
      wings.push({ s, arm, hand, foot });
    }
    return finish(root, { trunk, head, tail, wings });
  }

  // Two streaming draws for the entire island. One rig per species is posed
  // and copied into fixed vertex slots. Only the visible slots go to the GPU.
  let models;
  // A small seamless pelt mask follows the lay of each coat or feather.
  // Smooth down the runs in the growth direction before building the mips.
  function coatMaterial(focus) {
    const n = 128,
      rand = random(826108),
      noise = Float32Array.from({ length: n * n }, () => rand() - 0.5);
    const pixels = new Uint8Array(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const index = y * n + x;
        let fine = 0,
          cloud = 0;
        for (let k = -4; k <= 4; k++) {
          const bend = Math.round(0.41 * k * sin((tau * x * 5) / n + sin((tau * y * 3) / n)));
          const row = ((y + k + n) % n) * n;
          fine += noise[row + ((x + bend + n) % n)] * (5 - abs(k));
          cloud += noise[((y + (k >> 1) + n) % n) * n + ((x + k + n) % n)];
        }
        pixels[index] = clamp(127 + fine * 21 + cloud * 14 + noise[index] * 49, 0, 255);
      }
    const map = new T.DataTexture(pixels, n, n, T.RedFormat);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    const mat = new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.traveller = focus;
      shader.fragmentShader =
        "uniform vec4 traveller;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          // A high bird may cross the third-person lens even when its
          // feet are metres from the player. Reserve head and shoulders.
          vec3 p=-vViewPosition;
          if(traveller.z<-.1&&p.z>traveller.z-.22){
            float scale=traveller.w>.5?p.z/traveller.z:1.;
            vec2 delta=(p.xy-traveller.xy*scale)*vec2(1.37,.83);
            float visible=smoothstep(.617,.978,length(delta)/max(.04,scale));
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(visible<=grain)discard;
          }
          diffuseColor.rgb*=.561+.88*texture2D(map,vMapUv).r;
        `
        );
    };
    return mat;
  }
  function stream(group, animals, shade, focus) {
    const g = new T.BufferGeometry();
    const verts = shade ? animals.length * 4 : animals.reduce((n, a) => n + a.model.vertices, 0);
    const position = new T.BufferAttribute(new Float32Array(3 * verts), 3).setUsage(T.DynamicDrawUsage);
    const normal = shade
      ? null
      : new T.BufferAttribute(new Float32Array(3 * verts), 3).setUsage(T.DynamicDrawUsage);
    const colors = new T.BufferAttribute(new Float32Array((shade ? 4 : 3) * verts), shade ? 4 : 3);
    const uv = new T.BufferAttribute(new Float32Array(2 * verts), 2);
    const tris = [],
      far = [],
      name = shade ? "shade" : "skin";
    let first = 0;
    for (const a of animals) {
      const model = a.model;
      const start = tris.length;
      if (shade) uv.array.set([0, 0, 1, 0, 1, 1, 0, 1], 2 * first);
      else {
        colors.array.set(model.color, 3 * first);
        uv.array.set(model.uv, 2 * first);
        for (let i = 0; i < model.color.length; i++) colors.array[3 * first + i] *= a.tint;
      }
      for (const index of shade ? [0, 1, 2, 2, 3, 0] : model.index) tris.push(first + index);
      const before = far.length;
      if (!shade) for (const i of model.far) far.push(first + i);
      a[name] = { start, end: tris.length, first, before, after: far.length };
      first += shade ? 4 : model.vertices;
    }
    g.setAttribute("position", position);
    g.setAttribute("color", colors);
    g.setAttribute("uv", uv);
    if (shade) colors.setUsage(T.DynamicDrawUsage);
    else g.setAttribute("normal", normal);
    const Type = verts > 65534 ? Uint32Array : Uint16Array;
    const full = new Type(tris),
      sparse = new Type(far),
      index = new T.BufferAttribute(new Type(full.length), 1).setUsage(T.DynamicDrawUsage);
    g.setIndex(index);
    const mat = shade
      ? new T.MeshBasicMaterial({
          map: Art.contact,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
        })
      : coatMaterial(focus);
    const mesh = new T.Mesh(g, mat);
    mesh.name = shade ? "Wildlife contact" : "Birds, hares and deer";
    mesh.frustumCulled = false;
    mesh.receiveShadow = !shade;
    mesh.userData.ownShutter = true;
    mesh.userData.floorContact = shade;
    mesh.raycast = () => {};
    group.add(mesh);
    let count = 0;
    const extra = shade ? colors : normal;
    return {
      position: position.array,
      normal: normal?.array,
      colors: colors.array,
      clear() {
        position.clearUpdateRanges();
        extra.clearUpdateRanges();
        index.clearUpdateRanges();
        count = 0;
      },
      add(a) {
        const { start, end, first, before, after } = a[name];
        const len = shade ? 4 : a.model.vertices;
        position.addUpdateRange(3 * first, len * 3);
        extra.addUpdateRange(extra.itemSize * first, len * extra.itemSize);
        if (!shade && a.far) {
          for (let j = before; j < after; j++) index.array[count++] = sparse[j];
        } else for (let j = start; j < end; j++) index.array[count++] = full[j];
      },
      submit() {
        mesh.visible = count > 0;
        g.setDrawRange(0, count);
        if (!count) return;
        index.addUpdateRange(0, count);
        position.needsUpdate = extra.needsUpdate = index.needsUpdate = true;
      },
    };
  }
  function paint(u, a) {
    const { root, bindings } = a.model;
    root.position.set(a.x, a.y, a.z);
    root.rotation.y = a.yaw;
    root.scale.setScalar(a.size);
    root.updateMatrixWorld(true);
    const { position, normal } = u.skin;
    for (const { b, p, n, offset } of bindings) {
      const m = b.matrixWorld.elements;
      let out = 3 * (a.skin.first + offset);
      for (let j = 0; j < p.length; j += 3, out += 3) {
        let x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        position[out] = m[0] * x + m[4] * y + m[8] * z + m[12];
        position[out + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        position[out + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        x = n[j];
        y = n[j + 1];
        z = n[j + 2];
        normal[out] = m[0] * x + m[4] * y + m[8] * z;
        normal[out + 1] = m[1] * x + m[5] * y + m[9] * z;
        normal[out + 2] = m[2] * x + m[6] * y + m[10] * z;
      }
    }
    u.skin.add(a);
    if (a.y > 1.66) return;
    const { position: shadows, colors } = u.shade;
    const dim = a.species === "deer" ? 1.26 : a.bird ? 0.387 : 0.566;
    const right = cos(a.yaw) * a.size * dim,
      forward = sin(a.yaw) * a.size * dim;
    for (let j = 0; j < 4; j++) {
      const k = a.shade.first + j;
      const x = j === 0 || j === 3 ? -0.56 : 0.56,
        z = j < 2 ? 0.94 : -0.94;
      shadows[3 * k] = a.x + right * x + forward * z;
      shadows[3 * k + 1] = 0.023;
      shadows[3 * k + 2] = a.z + right * z - forward * x;
      colors[4 * k] = colors[4 * k + 1] = colors[4 * k + 2] = 1;
      colors[4 * k + 3] = 0.84 * (1 - ease(a.y / 1.62));
    }
    u.shade.add(a);
  }

  // Solve a two-link reach from shoulder to toe. During stance the local
  // toe travels back by the exact distance the animal moves forwards.
  function stride(a, t) {
    const { trunk, neck, head, ears, tail, legs } = a.model,
      hare = a.species === "hare";
    const cycle = t + a.phase,
      gallop = a.run,
      step = a.stride * tau;
    const stride = hare ? 1.56 : 2.73;
    const graze = (1 - a.alert) * (1 - gallop) * ease(0.58 + 1.01 * sin(cycle * 0.91));
    const chew = (0.5 + 0.5 * sin(cycle * 9.6)) * graze;
    const look = sin(cycle * 0.86) * 0.28 + sin(cycle * 1.93) * 0.11;
    const height =
      (hare ? 0.181 : 0.865) -
      (hare ? 0.052 : 0.044) * cos(2 * step - 1.52) * gallop +
      (hare ? 0.052 : -0.069) * gallop -
      (hare ? 0.019 : 0.098) * graze;
    trunk.position.y = height + 0.005 * sin(cycle * 3);
    trunk.rotation.x = (hare ? 0.23 : 0.146) * gallop * sin(step - 1.18) + 0.071 * graze;
    trunk.rotation.z = sin(step - 0.68) * gallop * 0.047;
    neck.rotation.x =
      blend(hare ? -0.79 : -0.93, hare ? 0.31 : 0.893, graze) +
      0.045 * sin(cycle * 2.7) +
      gallop * ((hare ? 0.4 : 0.46) - 0.073 * sin(step + 0.5)) -
      0.11 * a.alert;
    head.rotation.x = blend(hare ? 1.06 : 1.51, hare ? 0.42 : 0.21, graze) - 0.036 * chew - 0.39 * gallop;
    neck.rotation.y = look * (1 - 0.9 * gallop);
    head.rotation.y = (1 - gallop) * a.listen * 0.47;
    tail.rotation.x =
      (hare ? 0.57 : -0.71) + gallop * 0.88 + 0.18 * sin(cycle * 4.3) + 0.15 * sin(step) * gallop;
    tail.rotation.y = sin(cycle * 5.13) * (0.04 + 0.39 * ease(3 * cos(cycle * 1.14)));
    for (const { ear, s } of ears) {
      const flick = ease(3.3 * sin(cycle * 1.93 + s * 1.79) - 2.26);
      ear.rotation.z = -s * (0.43 + 0.33 * flick - 0.19 * a.alert);
      ear.rotation.x = (hare ? -0.26 : 0.16) - 0.37 * flick - 0.92 * gallop - head.rotation.x * 0.28;
    }
    const pitch = trunk.rotation.x,
      ax = sin(pitch),
      ay = cos(pitch);
    for (const { fore, s, upper, lower, foot, thigh, cannon, z } of legs) {
      const r = a.stride + (fore ? 0.52 : 0) + (s > 0 ? (hare ? 0.046 : 0.106) : 0);
      const f = r - floor(r),
        hold = hare ? 0.197 : 0.277;
      const swing = clamp((f - hold) / (1 - hold));
      const arc = sin(pi * swing);
      const advance = stride * hold * (0.5 - min(f / hold, 1) + ease(swing));
      const offset = hare ? (fore ? 0.014 : 0.037) : (fore ? 0.034 : -0.043) - 0.035 * s;
      const target = blend(offset, advance, gallop);
      const drop = height - ax * z - (hare ? 0.031 : 0.04) - (hare ? 0.105 : 0.252) * arc * gallop;
      const down = drop * ay - target * ax,
        forward = target * ay + drop * ax;
      const reach = clamp(hypot(down, forward), abs(thigh - cannon) + 0.00001, thigh + cannon - 0.00001);
      const elbow =
        (fore ? 1 : -1) *
        acos(clamp((thigh * thigh + reach * reach - cannon * cannon) / (2 * thigh * reach), -1, 1));
      const bend =
        (fore ? 1 : -1) *
        acos(clamp((reach * reach - thigh * thigh - cannon * cannon) / (2 * thigh * cannon), -1, 1));
      upper.rotation.x = atan2(-forward, down) - elbow;
      lower.rotation.x = bend;
      foot.rotation.x = -pitch - upper.rotation.x - bend + 0.94 * arc * gallop;
    }
  }
  function flutter(a, t) {
    const { trunk, head, tail, wings } = a.model;
    const clock = t + a.phase;
    const unfold = a.spread,
      gull = a.species === "gull",
      climbing = a.lift > 0;
    const beat = a.beats;
    const push = climbing ? 1 : ease(0.66 + 1.15 * cos(clock * (gull ? 1.81 : 2.23)));
    const peck = ease(2.7 * sin(clock * 2.67) - 1.27) * (1 - unfold) * (1 - a.alert);
    trunk.position.y = 0.172 + 0.009 * cos(4 * clock) + unfold * push * 0.032 * sin(beat - 1.2);
    trunk.rotation.x =
      -0.15 + 0.51 * peck + unfold * 0.145 - a.lift * 0.52 + push * 0.071 * unfold * cos(beat - 0.49);
    trunk.rotation.z = a.bank * unfold;
    head.rotation.x = 0.91 * peck - 0.5 * trunk.rotation.x;
    head.rotation.y = 0.57 * sin(clock * 3.3) * (1 - unfold) + a.bank * 0.42;
    tail.rotation.x = 0.12 + 0.094 * sin(clock * 3.31) + 0.21 * unfold * cos(beat - 0.83) * push;
    for (const { arm, hand, foot, s } of wings) {
      arm.rotation.order = "YXZ";
      arm.rotation.y = s * blend(1.56, 0.063, unfold);
      arm.rotation.x = blend(-0.81, 0.12, unfold);
      arm.rotation.z = s * blend(-0.089, 0.165 + push * 0.946 * sin(beat), unfold);
      arm.scale.x = blend(0.58, 1, unfold);
      arm.scale.z = blend(0.444, 1, unfold);
      arm.position.x = blend(0.089, 0.055, unfold) * s;
      arm.position.z = blend(0.085, 0.049, unfold);
      hand.rotation.z = s * unfold * (-0.17 + push * (0.54 * sin(beat - 1.27) - 0.077));
      hand.rotation.y = s * (0.095 + 0.24 * push * ease(-cos(beat)));
      foot.rotation.x = unfold * 1.42;
      foot.scale.y = 1 - 0.52 * unfold;
    }
  }

  // Wildlife homes favour the verge of tracks. Reject landings in roads,
  // buildings, the river, combat camps and the footprint of the camera owner.
  function footpath(R, x, z, r) {
    if (R.water(x, z) < r + 0.69 || R.contact(x, z, r + 0.16) || R.bridge(x, z)) return false;
    for (const p of R.camps) if ((x - p.x) ** 2 + (z - p.z) ** 2 < 25) return false;
    return true;
  }
  function habitat(view) {
    const R = FrostReach,
      rng = random(12087493),
      animals = [];
    function add(species, x, z, yaw, orbit = null) {
      const bird = species === "gull" || species === "raven",
        hare = species === "hare";
      const a = {
        species,
        model: models[species],
        x,
        y: 0,
        z,
        yaw,
        home: { x, z },
        bird,
        orbit,
        phase: tau * rng(),
        size: (bird ? 1.05 : hare ? 1.26 : 1) * (0.87 + 0.24 * rng()),
        tint: 0.78 + 0.31 * rng(),
        radius: bird ? 0.38 : hare ? 0.39 : 0.89,
        alert: 0,
        listen: 0,
        run: 0,
        stride: rng(),
        speed: 0,
        target: null,
        delay: 0,
        ready: 0,
        spooked: false,
        beats: rng() * tau,
        spread: 0,
        bank: 0,
        lift: 0,
        flight: null,
      };
      animals.push(a);
      return a;
    }
    function settle(species, x, z, n = 1, heading = 1.52) {
      const deer = species === "deer",
        bird = species === "gull" || species === "raven";
      const r = deer ? 1.03 : bird ? 0.6 : 0.47;
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 108; k++) {
          const t = rng() * tau,
            d = (i ? 1.1 : 0) + rng() * (0.5 + k * 0.068);
          const p = { x: x + d * sin(t), z: z + d * cos(t) };
          if (
            R.road(p.x, p.z) < (bird ? 1.42 : 2.12) ||
            !footpath(R, p.x, p.z, r) ||
            (bird && R.contact(p.x, p.z, 1.85))
          )
            continue;
          if (sq(p, view.game.h) < 25 || sq(p, R.spawn) < 42) continue;
          if (animals.some((b) => !b.orbit && sq(b, p) < (b.radius + r + 0.27) ** 2)) continue;
          if (R.sites.some((b) => sq(p, b) < (b.r + r + 1.98) ** 2)) continue;
          if (R.trees.some((b) => sq(p, b) < (b.r + r + (bird ? 1.89 : 0.75)) ** 2)) continue;
          add(species, p.x, p.z, heading + 0.97 * (rng() - 0.5));
          break;
        }
      }
    }
    // One still patch is always left between encounters, particularly
    // around the three approaches to the inn forecourts.
    for (const [x, z, count] of [
      [-5, 44, 1],
      [8, 25, 2],
      [-12, 16, 1],
      [-28, -12, 2],
      [-59, -4, 1],
      [-74, 18, 2],
      [-60, 32, 2],
      [-49, 50, 1],
      [72, 37, 2],
    ])
      settle("deer", x, z, count, x < 0 ? 1.36 : -1.23);
    for (const [x, z] of [
      [4, 36],
      [-23, 48],
      [-22, 10],
      [7, 6],
      [-7, -23],
      [-21, -39],
      [-12, -69],
      [-57, -38],
      [-73, 3],
      [-79, 36],
      [-58, 53],
      [17, 53],
      [62, 24],
      [54, 49],
    ])
      settle("hare", x, z);
    for (const [x, z] of [
      [3, 46],
      [-21, 23],
      [24, -1],
      [-29, -39],
      [-65, -48],
      [-7, -72],
      [52, -40],
      [69, -19],
      [69, -41],
    ])
      settle("raven", x, z, 3);
    for (const [x, z] of [
      [-9, 72],
      [30, 60],
      [78, 41],
      [57, 56],
    ])
      settle("gull", x, z, 3);
    // Long sweeps above the outer water and around the light on the cape.
    for (const [x, z, w, d, h, n] of [
      [87, 37, 18, 11, 10.51, 4],
      [85, 64, 23, 9, 8.41, 3],
      [-2, 82, 17, 9, 8.74, 3],
      [35, 85, 20, 11, 8.83, 2],
      [101, -16, 12, 28, 10.3, 2],
    ]) {
      for (let k = 0; k < n; k++) {
        const spread = rng() * 2.7;
        add("gull", x, z, 0, {
          x,
          z,
          w: w + spread,
          d: d + spread,
          h: h + rng() * 2.27,
          phase: k * 0.61 + x,
          speed: ((0.91 + 0.13 * rng()) * 7.82) / max(w, d),
        });
      }
    }
    return animals;
  }

  // Choose an unobstructed escape lane at the moment of alarm. Longer
  // sweeping runs win over a sharp turn towards the nearest cover.
  function depart(a, h) {
    const deer = a.species === "deer",
      range = deer ? 13.5 : 8.4,
      R = FrostReach;
    const heading = atan2(a.x - h.x, a.z - h.z);
    let score = -Infinity,
      goal = null;
    const bias = sin(a.phase) > 0 ? 1 : -1;
    for (let i = 0; i <= 16; i++) {
      const angle = heading + (i % 2 ? 1 : -1) * bias * floor((i + 1) / 2) * 0.269;
      const sx = sin(angle),
        cz = cos(angle);
      let distance = 0;
      for (let d = 0.32; d <= range; d += 0.32) {
        const x = a.x + sx * d,
          z = a.z + cz * d;
        if (!footpath(R, x, z, a.radius)) break;
        distance = d;
      }
      if (distance <= 0.63) continue;
      const cost = distance * (0.69 + 0.31 * cos(angle - heading)) + 0.74 * cos(angle - a.yaw) - 0.113 * i;
      if (cost > score) {
        score = cost;
        goal = { x: a.x + sx * distance, z: a.z + cz * distance, yaw: angle };
      }
      if (cost > range - 0.65) break;
    }
    a.target = goal;
    a.ready = 0.22;
  }
  function forage(a, h, dist, dt) {
    const deer = a.species === "deer",
      run = deer ? 6.34 : 4.78;
    const startled = dist < (deer ? 7.46 : 5.82);
    const cautious = dist < (deer ? 11.64 : 8.51);
    const angle = wrap(atan2(h.x - a.x, h.z - a.z) - a.yaw);
    a.listen += (clamp(angle, -1.16, 1.16) * Number(cautious) - a.listen) * min(1, dt * 6.7);
    a.alert += (Number(cautious || !!a.target) - a.alert) * min(1, dt * (cautious ? 9.61 : 2.19));
    a.ready = max(0, a.ready - dt);
    if (startled && !a.target && !a.ready) {
      if (!a.spooked) {
        a.delay = dist < 2.7 ? 0 : 0.067 + 0.097 * (0.5 + 0.5 * sin(a.phase));
        a.spooked = true;
      }
      a.delay -= dt;
      if (a.delay <= 0) depart(a, h);
    } else if (!cautious) a.spooked = false;

    let wanted = 0,
      d = 0;
    if (a.target) {
      const g = a.target;
      d = hypot(g.x - a.x, g.z - a.z);
      const turn = wrap(g.yaw - a.yaw);
      const pivot = dt * (deer ? 9.84 : 13.31);
      a.yaw += clamp(turn, -pivot, pivot);
      if (abs(turn) < 0.59) wanted = min(run, sqrt(2 * 17 * d));
    }
    const prior = a.speed;
    a.speed += clamp(wanted - a.speed, -dt * 18.1, dt * 21.6);
    if (a.target && a.speed > 0) {
      const length = min(d, (a.speed + prior) * dt * 0.5);
      a.x += sin(a.target.yaw) * length;
      a.z += cos(a.target.yaw) * length;
      a.stride += length / (deer ? 2.73 : 1.56) / a.size;
      if (d - length < 0.0001) {
        a.target = null;
        a.speed = 0;
      }
    }
    a.run += (min(1, a.speed / (run * 0.68)) - a.run) * min(1, dt * 16);
  }

  // Both ends of a take-off circuit are checked. The bird can remain in
  // the air another lap if the traveller is still standing in its roost.
  function loopPoint(p, r, age) {
    // In a tight copse, climb nearly vertically for the first few
    // beats. The offset also eases to zero on arrival at the same perch.
    const angle = age * r.omega - r.steep * sin(age * r.omega);
    const x = r.r * sin(angle),
      z = r.r * (1 - cos(angle));
    p.x = r.x + x * r.s + z * r.c;
    p.z = r.z + x * r.c - z * r.s;
    const lift = clamp(min(age, r.until - age) / 1.83);
    p.y = r.height * sin(pi * 0.5 * lift) + 0.33 * sin(angle * 2.4) * lift;
    p.yaw = r.yaw + angle;
    p.lift = lift < 1 ? (1 - lift) * (age < 1.84 ? 1 : -0.47) : 0;
    p.bank = -0.31 * min(1, 2 * lift);
  }
  function releaseBird(a, h) {
    const R = FrostReach,
      sense = atan2(a.z - h.z, a.x - h.x);
    const yaw = pi / 2 - sense + 0.28 * cos(a.phase);
    const radius = 6.7 + 1.66 * sin(a.phase),
      omega = (6.4 + 0.71 * sin(3 * a.phase)) / radius;
    const temp = {};
    let flight;
    for (let j = 0; j < 54; j++) {
      const k = j % 18;
      const speed = j >= 36 ? 0.46 : omega;
      const angle = yaw + (k % 2 ? 1 : -1) * floor((k + 1) / 2) * 0.349;
      const r = {
        x: a.x,
        z: a.z,
        yaw: angle,
        s: sin(angle),
        c: cos(angle),
        r: radius,
        omega: speed,
        height: 11.85 + 0.65 * cos(a.phase),
        steep: j < 18 ? 0.21 : 0.84,
        age: 0,
        lap: tau / speed,
        until: tau / speed,
      };
      let safe = true;
      for (let t = 0.03; t < r.lap; t += 0.081) {
        loopPoint(temp, r, t);
        if (
          (temp.y < 9.7 && R.contact(temp.x, temp.z, 1.78)) ||
          R.sites.some((b) => b.kind === "cape" && sq(b, temp) < (b.r + 1) ** 2)
        ) {
          safe = false;
          break;
        }
      }
      if (safe) {
        flight = r;
        break;
      }
    }
    a.flight = flight;
    a.ready = flight ? 0 : 1;
  }
  function flight(a, h, dist, t, dt) {
    const r = a.orbit;
    if (r) {
      const p = t * r.speed + r.phase;
      a.x = r.x + cos(p) * r.w;
      a.z = r.z + sin(p) * r.d;
      a.y = r.h + 0.77 * sin(p * 1.3 + r.phase);
      a.yaw = atan2(-r.w * sin(p), r.d * cos(p));
      a.bank = 0.19 + 0.15 * cos(2 * p);
      a.spread = 1;
    } else {
      a.ready = max(0, a.ready - dt);
      if (!a.flight && !a.ready && dist < 6.65) {
        if (!a.spooked) {
          a.spooked = true;
          a.delay = 0.035 + 0.166 * (1 + sin(a.phase));
        }
        a.delay -= dt;
        a.alert = 1;
        if (a.delay < 0) releaseBird(a, h);
      }
      const f = a.flight;
      if (f) {
        f.age += dt;
        if (f.until - f.age < 2.21 && f.until - f.age + dt >= 2.21 && sq(a.home, h) < 156) f.until += f.lap;
        if (f.age >= f.until) {
          a.x = f.x;
          a.z = f.z;
          a.y = a.lift = a.bank = a.spread = a.alert = 0;
          a.flight = null;
          a.spooked = false;
        } else {
          loopPoint(a, f, f.age);
          a.spread = ease(min(f.age, f.until - f.age) / 0.143);
        }
      } else if (dist > 8) {
        a.spooked = false;
        a.alert = 0;
      }
    }
    a.beats += dt * ((a.species === "gull" ? 17.7 : 22.42) + 1.22 * cos(a.phase) + 6.6 * max(a.lift, 0));
  }

  function build(view) {
    models ??= { deer: grazer(false), hare: grazer(true), gull: bird(true), raven: bird(false) };
    const group = new T.Group();
    group.name = "The wood and the shore";
    const animals = habitat(view),
      focus = { value: new T.Vector4() };
    group.userData.wildlife = {
      animals,
      focus,
      skin: stream(group, animals, false, focus),
      shade: stream(group, animals, true),
      clock: 0,
      matrix: new T.Matrix4(),
      frustum: new T.Frustum(),
      bound: new T.Sphere(),
    };
    const land = view.rangeGround?.userData.highlands?.landHeight;
    if (land) for (const mesh of group.children) Art.hills.drape(mesh.material, land);
    step(view, group, 0);
    return group;
  }
  function step(view, group, dt) {
    const u = group.userData.wildlife,
      { camera, game } = view;
    const { skin, shade, frustum, bound, matrix } = u;
    const h = game.h,
      scout = game.range?.scout,
      focus = scout || h;
    skin.clear();
    shade.clear();
    const marker = u.focus.value;
    marker.set(focus.x, scout?.y ?? 1.19, focus.z, 1).applyMatrix4(camera.matrixWorldInverse);
    marker.w = camera.isPerspectiveCamera ? 1 : 0;
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    );
    dt = clamp(dt || 0, 0, 0.13);
    u.clock += dt;
    const t = u.clock;
    const reach = scout
      ? min(66, view.scene?.fog?.far || 82)
      : camera.isPerspectiveCamera
        ? (view.scene.fog?.far || 64) + 8
        : Math.hypot(camera.right, 2 * camera.top) + 21;
    for (const a of u.animals) {
      // The rolling sound of a passing cart carries a shorter distance
      // than the player. A parked trader need never keep a flock aloft.
      let threat = h,
        danger = sq(h, a);
      const carts = game.range?.convoy?.actors;
      if (!a.orbit && carts)
        for (const p of carts) {
          if (!p.haul || p.speed < 0.13) continue;
          const r = min(sq(a, p), sq(a, p.haul));
          if (r < 20 && r < danger) {
            danger = r;
            threat = p;
          }
        }
      if (a.bird) flight(a, threat, sqrt(danger), t, dt);
      else if (danger < 196 || a.run > 0.001 || a.target || a.alert > 0.0001)
        forage(a, threat, sqrt(danger), dt);
      // A scouting pass changes the view and silhouette detail, never
      // the threat that makes a resting herd or flock take flight.
      const d = sq(focus, a) + (scout ? (scout.y - a.y) ** 2 : 0);
      if (d > reach * reach) continue;
      bound.radius = a.bird ? 0.86 : a.species === "deer" ? 1.34 : 0.59;
      bound.center.set(a.x, a.y + (a.bird ? 0.2 : a.species === "deer" ? 0.81 : 0.28), a.z);
      if (view.rangeGround?.userData.highlands?.altitude) bound.center.y += Art.hills.offset(view, a);
      if (!frustum.intersectsSphere(bound)) continue;
      a.far = d > (a.bird ? 96 : 209);
      if (a.bird) flutter(a, t);
      else stride(a, t);
      paint(u, a);
    }
    skin.submit();
    shade.submit();
  }
  return { build, step };
})();
