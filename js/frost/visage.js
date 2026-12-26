"use strict";
// The close camera reveals the eyes, expressions and clothes that were a
// handful of pixels in the town. Use the same proportions, dyes and bones.
// All dimensions below the neck and above it are still in world metres.
Art.visage = (() => {
  const { T, pi, tau, alloy, lit, complexion } = Art;
  const { sin, cos, abs, exp, sqrt, min, max, pow } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const soft = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const hump = (a, b, c) => exp(-(((a - b) / c) ** 2));
  const sides = [-1, 1];
  const gold = alloy(0xe9b860),
    pearl = alloy(0xf9e3b2),
    brass = alloy(0xb87738);
  const tint = (color, w) => new T.Color(color.tint ?? color).multiplyScalar(w).getHex();
  const blend = (a, b, r) => new T.Color(a.tint ?? a).lerp(new T.Color(b.tint ?? b), r).getHex();
  // Width, chin breadth, cheek projection, brow, eye width, nose base,
  // length of bridge, corners of the mouth, youthful/aged.
  const heads = [
    [1.046, 1.31, 0.0087, 0.0092, 0.0231, 0.0188, 1.17, -0.0008, 0.827],
    [1.073, 1.067, 0.0112, 0.0041, 0.0244, 0.0207, 0.926, 0.0038, 0.318],
    [0.979, 0.964, 0.0079, 0.0061, 0.0231, 0.015, 0.994, 0.0015, 0.197],
    [1.005, 1.099, 0.0096, 0.0068, 0.0229, 0.0148, 1.122, -0.0027, 0.442],
    [1.014, 1.168, 0.0101, 0.0073, 0.0219, 0.0223, 1.154, 0.0056, 1],
    [0.974, 0.968, 0.0088, 0.0049, 0.0241, 0.016, 1.047, 0.0004, 0.148],
  ];
  const ratios = [
    [-0.147, 0.008, 0.009, 0.062],
    [-0.144, 0.031, 0.051, 0.045],
    [-0.139, 0.043, 0.072, 0.029],
    [-0.127, 0.058, 0.084, 0.023],
    [-0.108, 0.076, 0.091, 0.018],
    [-0.084, 0.092, 0.102, 0.012],
    [-0.048, 0.107, 0.114, 0.008],
    [-0.021, 0.113, 0.118, 0.006],
    [0.011, 0.111, 0.115, 0.005],
    [0.043, 0.114, 0.119, 0.005],
    [0.079, 0.116, 0.117, 0.003],
    [0.111, 0.106, 0.108, -0.004],
    [0.151, 0.073, 0.084, -0.018],
    [0.161, 0.048, 0.056, -0.016],
    [0.171, 0.008, 0.011, -0.011],
  ];
  // Smooth interpolation along the jaw and temples, avoiding any foldover
  // at the top of the skull. Local +Z looks along the actor's gaze.
  function profile(y, field) {
    let j = 1;
    while (j < ratios.length - 1 && ratios[j][0] < y) j++;
    const p = ratios[Math.max(0, j - 2)],
      a = ratios[j - 1],
      b = ratios[j],
      q = ratios[Math.min(ratios.length - 1, j + 1)];
    const r = b[0] - a[0],
      t = clamp((y - a[0]) / r);
    const u = (b[field] - p[field]) / (b[0] - p[0]);
    const v = (q[field] - a[field]) / (q[0] - a[0]);
    return a[field] + (b[field] - a[field]) * soft(t) + r * t * (1 - t) * ((1 - t) * u - t * v);
  }
  function sculpture(i) {
    const [size, jaw, cheeks, brows, , nose, reach, smile, age] = heads[i];
    const eyes = [0.008, 0.011, 0.009, 0.01, 0.017, 0.009][i];
    const center = 0.046 * size;
    const bridge = -0.037 * reach;
    const width = (y) => profile(y, 1) * size * (1 + (jaw - 1) * hump(y, -0.106, 0.041));
    function depth(x, y) {
      const w = width(y),
        u = abs(x),
        front = sqrt(max(0, 1 - (x / w) ** 2));
      // Malar volume, socket, brow, nasolabial fold, bridge, nostril and tip.
      const cheekbone =
        cheeks * hump(u, 0.058, 0.033) * hump(y, -0.025, 0.028) -
        (0.0024 + 0.0057 * age) * hump(u, 0.071, 0.029) * hump(y, -0.077, 0.026);
      const ridge = brows * hump(u, 0.043, 0.036) * hump(y, eyes + 0.027, 0.0129);
      const socket = -0.0097 * hump(u, center, 0.022) * hump(y, eyes, 0.012);
      const bridgeHeight = 0.0237 * reach * hump(x, 0, 0.0121) * hump(y, -0.012, 0.042);
      const tip = 0.0327 * reach * hump(x, 0, nose * 0.85) * hump(y, bridge, 0.0137);
      const wing = 0.0153 * hump(u, 0.92 * nose, 0.0075) * hump(y, bridge - 0.004, 0.0087);
      const fold =
        -0.0042 * (age + 0.14) * hump(u, 0.028 - (y + 0.045) * 0.646, 0.0047) * hump(y, -0.065, 0.021);
      const lip = 0.0061 * hump(x, 0, 0.042) * hump(y, -0.077, 0.019);
      const philtrum = 0.0028 * hump(u, 0.005, 0.004) * hump(y, -0.061, 0.009);
      const chin = 0.008 * hump(x, 0, 0.033) * hump(y, -0.116, 0.013);
      const swell = cheekbone + ridge + socket + bridgeHeight + tip + wing + fold + lip + philtrum + chin;
      return profile(y, 3) + profile(y, 2) * front + soft(front * 2.2) * swell;
    }
    function skin(form, skin) {
      const mesh = new T.BufferGeometry(),
        xyz = [],
        idx = [],
        tints = [];
      // More samples on the bridge, lips and eyelids than in the hairline.
      const n = 112,
        m = 79;
      for (let j = 0; j <= m; j++) {
        const y = -0.147 + 0.317 * ((0.82 * j) / m + 0.18 * (j / m) ** 3);
        const w = width(y),
          z = profile(y, 3);
        for (let k = 0; k <= n; k++) {
          const a = k / n - 0.5,
            angle = pi * (a * 0.996 + a ** 3 * 4.016);
          const x = w * sin(angle),
            u = abs(x),
            front = cos(angle);
          const zz = front > 0 ? depth(x, y) : z + front * profile(y, 2);
          xyz.push(x, y, zz);
          if (j && k) {
            const q = j * (n + 1) + k;
            idx.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1);
          }
          const shade = soft(front * 2.1);
          const eye = hump(u, center, 0.032) * hump(y, eyes + 0.002, 0.013) * shade;
          const fold = hump(u, 0.028 - (y + 0.045) * 0.646, 0.0031) * hump(y, -0.067, 0.026) * age * shade;
          const nostril = hump(u, 0.71 * nose, 0.006) * hump(y, bridge - 0.009, 0.0049);
          const ruddiness =
            (0.169 * hump(x, 0, nose * 1.6) * hump(y, bridge, 0.018) +
              0.238 * hump(u, 0.064, 0.031) * hump(y, -0.028, 0.024)) *
            shade;
          const shadow =
            1 -
            0.41 * eye -
            0.294 * fold -
            0.56 * nostril * shade -
            0.219 * hump(y, -0.1, 0.007) * hump(u, 0, 0.027) -
            0.153 * hump(y, 0.089, 0.026) -
            0.157 * hump(y, -0.136, 0.026);
          const warm = 0.056 * hump(u, 0.056, 0.036) * shade;
          const pores = 0.976 + 0.037 * sin(621 * x + 92 * y) * cos(119 * x + 718 * y);
          const weather = shade * (0.063 + 0.156 * age) * hump(u, 0.063, 0.032) * hump(y, -0.052, 0.024);
          const s = pores * (shadow - weather);
          tints.push(
            s * (1 + 0.778 * ruddiness + warm),
            s * (1 - 0.731 * ruddiness),
            s * (1 - 0.632 * ruddiness),
          );
        }
      }
      mesh.setIndex(idx);
      mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      mesh.computeVertexNormals();
      form.mesh(mesh, skin, 0, 0, 0);
      const buffer = form.parts.get(skin.material).c;
      const start = buffer.length - tints.length;
      for (let k = 0; k < tints.length; k++) buffer[start + k] *= tints[k];
      mesh.dispose();
    }
    return { skin, width, depth, center, eyes, bridge, age, smile, nose };
  }
  function glance(i, d, m, f, p, parts) {
    const [skin, hair, , , , , iris] = p;
    const { eyes, depth, center, age } = m;
    const crease = complexion(tint(skin, 0.492));
    const h = eyes,
      half = heads[i][4],
      tilt = i === 2 ? 0.0039 : i === 4 ? -0.0032 : 0.0016;
    const point = (u) => [d * (center + half * u), h + tilt * u + 0.001];
    const lower = depth(d * center, h);
    const base = (u, x, y) => 0.55 * depth(x, y) + 0.45 * (lower - 0.0097 * u + 0.0036);
    const curve = (n, kind, offset, reach) => {
      const line = [];
      for (let j = 0; j <= n; j++) {
        const u = (2 * j) / n - 1,
          bulge = pow(max(0, 1 - u * u), 0.777);
        const [x, k] = point(u);
        const y = k + offset + bulge * kind;
        line.push([x, y, max(base(u, x, y), depth(x, y)) + reach, 0.00037 + 0.00159 * bulge]);
      }
      return line;
    };
    const aperture = [0.0068, 0.0076, 0.0064, 0.0072, 0.0059, 0.0081][i];
    const eye = parts.eyes;
    // Build a continuous patch between the lids. Iris, radial fibres and
    // corneal highlight are bounded by the opening. Turning away or
    // squinting cannot expose a round pupil protruding through the cheek.
    const socket = eye.start(0xffffff);
    const baseVertex = socket.p.length / 3;
    const xyz = new T.Vector3(),
      normal = new T.Vector3();
    const sclera = new T.Color(0xd3bfaa),
      pigment = new T.Color(iris);
    const limbus = new T.Color(0x2b1d1a),
      pupil = new T.Color(0x160e0d),
      mix = new T.Color();
    const slices = 32,
      rows = 10;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      for (let k = 0; k <= slices; k++) {
        const r = (k / slices) * 2 - 1;
        const u = d * r,
          fall = pow(max(0, 1 - u * u), 0.777);
        const x = d * center + r * half;
        const y = h + tilt * u + 0.001 + (0.72 * -1 + 1.72 * v) * aperture * fall;
        const z = max(base(u, x, y), depth(x, y)) + 0.00094 + 0.0079 * fall * (1 - 1.38 * (v - 0.48) ** 2);
        const dx = x - d * (center - 0.0008),
          dy = y - h - 0.00153;
        const radius = Math.sqrt(dx * dx + dy * dy) / 0.00914;
        const fibres = 0.931 + 0.178 * cos(27 * Math.atan2(dy, dx) + 0.36 * radius);
        mix.copy(pigment).multiplyScalar((1.678 - 0.93 * v) * fibres);
        mix.lerp(limbus, 0.9 * soft((radius - 0.624) / 0.364));
        mix.lerp(pupil, 1 - soft((radius - 0.403) / 0.147));
        mix.lerp(sclera, soft((radius - 0.933) / 0.141));
        mix.multiplyScalar(0.843 - 0.304 * v * v - 0.387 * u * u);
        // Keep the small sky reflection inside the corneal patch, even
        // when the distant pass omits the pin-point piece of geometry.
        const shine = 1.064 * Math.exp(-(((dx + 0.0031) / 0.00192) ** 2 + ((dy - 0.00194) / 0.00158) ** 2));
        mix.r += shine;
        mix.g += shine * 0.912;
        mix.b += shine * 0.803;
        normal.set(0.368 * d + 0.592 * r, 0.691 * (v - 0.5), 1).normalize();
        eye.vertex(socket, xyz.set(x, y, z), normal, k / slices, v);
        const j = socket.c.length - 3;
        socket.c[j] = mix.r;
        socket.c[j + 1] = mix.g;
        socket.c[j + 2] = mix.b;
        if (row && k) {
          const id = baseVertex + row * (slices + 1) + k;
          socket.idx.push(id - slices - 2, id - slices - 1, id, id - slices - 2, id, id - 1);
        }
      }
    }
    const glintX = d * (center - 0.0011) - 0.00317;
    const glintY = h + 0.00361;
    const glintZ =
      max(base((d * (glintX - d * center)) / half, glintX, glintY), depth(glintX, glintY)) + 0.00938;
    eye.rock(lit(0xebd7bb), glintX, glintY, glintZ, 0.0034, 0.0027, 0.0028);
    eye.sweep(0x311b17, curve(14, aperture, 0.0004, 0.0038), 6);
    eye.sweep(crease, curve(14, -0.77 * aperture, -0.00036, 0.0029), 6);
    f.sweep(crease, curve(14, aperture * 1.16, 0.0064, 0.00141), 5);
    const eyebrow = parts.brows;
    const line = [],
      rng = Art.random(9568 + i * 21 + d);
    for (let k = 0; k <= 12; k++) {
      const r = k / 12;
      const arc = sin(pi * (0.79 * r + 0.14));
      const x = d * (0.016 + 0.074 * r);
      const y =
        h +
        0.022 +
        (0.0094 - 0.0049 * age) * arc -
        0.002 * r +
        0.0044 * sin(r * pi - 0.45) +
        (i === 3 ? 0.0047 * d : i === 2 ? 0.0031 : 0);
      const z = depth(x, y);
      line.push([x, y, z + 0.0024, (0.0046 + 0.0037 * age) * (0.31 + 0.69 * arc) * (1 - 0.73 * r)]);
      if (k && k < 10)
        eyebrow.sweep(
          tint(hair, 0.976 + 0.91 * rng()),
          [
            [x - 0.003 * d, y - 0.0048, z + 0.0021, 0.00037],
            [x + 0.0011 * d, y + 0.0016, z + 0.006, 0.00123],
            [x + 0.0078 * d, y + 0.0045, z - 0.0002, 0.0002],
          ],
          5,
        );
    }
    eyebrow.sweep(tint(hair, 0.645), line, 8);
  }

  function speak(i, m, f, p, parts) {
    const [skin] = p;
    const rose = blend(skin, [0x61251d, 0x731d24, 0x8e423c, 0x8c291b, 0x62291a, 0x9e2721][i], 0.796);
    const { depth, smile, age } = m;
    const inside = [],
      low = [],
      lip = [],
      shadow = [],
      teeth = [];
    for (let j = -11; j <= 11; j++) {
      const u = j / 11;
      const r = abs(u),
        x = u * (0.041 + 0.002 * age),
        y = -0.081 + smile * u * u + 0.0011 * sin(r * pi);
      const z = depth(x, y);
      const h = 1 - r ** 2;
      inside.push([x, y, z + 0.0043, 0.00034 + 0.0021 * h]);
      if (j >= -6 && j <= 6) teeth.push([x, y + 0.0014, z + 0.0067, 0.00081 * h * h + 0.00002]);
      low.push([x, y - 0.0053 * h, z + 0.004, 0.0063 * h + 0.00043]);
      lip.push([x, y + 0.0052 * h + 0.0016 * hump(r, 0.317, 0.15), z + 0.0043, 0.001 + 0.0042 * h]);
      shadow.push([x, y - 0.015 * h, z, 0.00017 + 0.00061 * h]);
    }
    parts.mouth.sweep(0x280f10, inside, 9);
    parts.mouth.sweep(0xab7460, teeth, 6);
    parts.chin.sweep(complexion(tint(rose, 1.32)), low, 9);
    f.sweep(complexion(rose), lip, 10);
    f.sweep(complexion(tint(skin, 0.65)), shadow, 5);
  }
  function weather(f, i, p, m) {
    const [skin, hair, highlight] = p;
    const { depth, age } = m;
    const wrinkle = complexion(tint(skin, 0.553));
    const scar = complexion(blend(skin, 0xe5aa87, 0.338));
    const mark = complexion(blend(skin, 0x802e26, 0.494));
    if (i === 0 || i === 3) {
      const d = i === 0 ? -1 : 1;
      const high = i === 0 ? 0.055 : -0.012;
      const lines = [[], []];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10,
          x = d * (0.093 - t * 0.031 + 0.0023 * sin(10 * t)),
          y = high - 0.035 * t;
        const z = depth(x, y);
        const radius = 0.0014 * sin(pi * t) + 0.000117;
        lines[0].push([x, y, z + 0.0014, radius * 0.81]);
        lines[1].push([x + 0.0026 * d, y - 0.0017, z + 0.00096, radius]);
      }
      f.sweep(scar, lines[0], 5);
      f.sweep(mark, lines[1], 4);
    }
    if (i !== 4 && i !== 0) return;
    for (const d of sides) {
      for (let l = 0; l < 2; l++) {
        const fold = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12,
            x = d * (0.033 + 0.027 * t + 0.003 * sin(3.11 * t) + 0.005 * l);
          const y = -0.043 - 0.055 * t - 0.006 * l;
          fold.push([x, y, depth(x, y) + 0.00042, 0.00074 * sin(pi * t) * age + 0.000065]);
        }
        f.sweep(wrinkle, fold, 4);
      }
      // Fine guard hairs follow the two curled tips of the moustache.
      for (let k = 0; k < 12; k++) {
        const t = k / 11;
        const z = 0.143 + 0.009 * sin(pi * t);
        const a = 0.074 - t * 0.014;
        f.sweep(
          k % 3 ? hair : highlight,
          [
            [d * 0.003, -0.059, z - 0.009, 0.00047],
            [d * 0.037, -a, z, 0.00176],
            [d * 0.061, -a - 0.017, 0.13, 0.00168],
            [d * 0.092, -a - 0.008, 0.087, 0.00123],
            [d * (0.098 + 0.006 * t), -a + 0.009, 0.079, 0.00013],
          ],
          5,
        );
      }
    }
  }
  function face(f, i, p, parts) {
    const m = sculpture(i);
    const [skin, hair, highlight] = p;
    m.skin(f, skin);
    const dark = complexion(tint(skin, 0.29));
    const blush = complexion(blend(skin, 0xa44734, 0.45));
    const { depth, nose, bridge, age, eyes } = m;
    const rng = Art.random(31176 + i * 7311);
    for (const d of sides) {
      glance(i, d, m, f, p, parts);
      const x = d * nose * 0.679,
        y = bridge - 0.0092;
      f.orb(dark, x, y, depth(x, y) + 0.00045, nose * 0.533, 0.0041, 0.006, -0.796, 0.147 * d, -0.082 * d);
      const ear = m.width(-0.024) * d;
      f.orb(skin, ear, -0.019, 0.002, 0.052, 0.079, 0.047, -0.234, 0, -d * 0.31);
      f.orb(blush, ear + 0.008 * d, -0.016, 0.018, 0.023, 0.051, 0.018, -0.31, 0, -d * 0.24);
      f.orb(blush, ear + 0.001 * d, -0.052, 0.009, 0.029, 0.029, 0.033);
      // Catchlights and wear on older skin, a scattering of freckles for
      // the watch captain, the gunner and the navigator.
      for (let k = 0; k < (i === 3 ? 57 : 18); k++) {
        const x = d * (0.023 + 0.075 * rng()),
          y = -0.016 - rng() * 0.025 + 0.007 * sin(k);
        const z = depth(x, y);
        const scale = 0.0004 + 0.0027 * rng();
        f.rock(complexion(tint(skin, 0.447 + 0.418 * rng())), x, y, z + 0.00071, scale, scale * 0.83, 0.0015);
      }
      if (i === 4 || i === 0 || i === 3) {
        for (let k = 0; k < 3; k++) {
          const path = [];
          for (let l = 0; l < 10; l++) {
            const t = l / 9;
            const x = d * (0.071 + 0.029 * t);
            const y = eyes - 0.0043 - k * 0.0031 + t * (0.013 - k * 0.0091) - 0.003 * sin(pi * t);
            path.push([x, y, depth(x, y) + 0.00035, 0.00009 + (0.00033 + 0.00039 * age) * sin(pi * t)]);
          }
          f.sweep(complexion(tint(skin, 0.476)), path, 4);
        }
        // Wrinkles follow the actual raised brow.
        for (let k = 0; k < 2; k++) {
          const path = [];
          for (let l = 0; l <= 15; l++) {
            const t = l / 15,
              x = d * (0.005 + 0.062 * t),
              y = 0.054 + 0.008 * k + 0.0035 * sin(4 * t + d);
            path.push([x, y, depth(x, y) + 0.0003, 0.00008 + 0.00069 * age * sin(pi * t)]);
          }
          f.sweep(complexion(tint(skin, 0.56)), path, 5);
        }
      }
      if (i === 1 || i === 3 || i === 5) {
        const x = ear + 0.012 * d;
        f.rock(gold, x, -0.056, 0.024, 0.012, 0.012, 0.014);
        f.hoop(gold, x, -0.079, 0.021, i === 3 ? 0.014 : 0.021, 0.0029, 0.08, d * 0.24, 0, 24);
        if (i === 3) f.rock(gold, x, -0.103, 0.019, 0.014, 0.033, 0.013);
        else f.orb(pearl, x, -0.101, 0.021, 0.008, 0.01, 0.008);
      }
      // Fine, irregular locks at the temples break up the line of the
      // cap and soften the silhouette without transparency sorting.
      const curl = tint(blend(hair, highlight, 0.33), i === 4 ? 0.926 : 0.71);
      for (let k = 0; k < 12; k++) {
        const path = [];
        const root = 0.064 + 0.014 * rng(),
          dx = 0.065 + 0.042 * rng(),
          shift = 0.7 * rng(),
          z = 0.089 + 0.014 * rng();
        const length = (i === 5 ? 0.17 : 0.104) * (0.62 + 0.49 * rng());
        for (let l = 0; l <= 16; l++) {
          const t = l / 16;
          const x0 = dx + (0.12 - dx) * t + 0.006 * sin(8 * t + shift * pi);
          const w = 0.00013 + 0.0021 * (1 - t ** 1.7);
          path.push([d * x0, root - t * length, z - 0.075 * t + 0.018 * sin(t * 7 + shift), w]);
        }
        f.sweep(k % 5 ? hair : curl, path, 5);
      }
    }
    weather(f, i, p, m);
    speak(i, m, f, p, parts);
  }
  // Individually dressed necklines and fasteners. The opening at the
  // right shoulder (local +X) is reserved for the current season's pin.
  function tailoring(f, i, p) {
    const [, hair, shine, coat, trim, lining] = p;
    const guard = i === 0 || i === 3;
    const linen = [0x29384e, 0xb59563, 0x85775a, 0x91502f, 0xa38964, 0x1c3435][i];
    const border = [0xaa864e, 0x93522f, 0xa08a57, 0xbc823e, 0x866235, 0xae7e4a][i];
    const mid = i === 1 ? 1.294 : i === 4 ? 1.284 : 1.258;
    for (const d of sides) {
      const neck = [];
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const a = t * pi * 0.72;
        neck.push([
          d * 0.139 * sin(a),
          mid + 0.096 * sin(a * 0.81),
          0.154 * cos(a) + 0.012,
          0.016 + 0.009 * sin(a + 0.37),
        ]);
      }
      f.sweep(linen, neck, 12);
      for (let r = 0; r < 3; r++)
        f.sweep(
          r === 2 ? border : tint(linen, 0.619 + 1.12 * r),
          neck.map(([x, y, z, w], j) => [
            x * 1.022,
            y + w * (0.62 * r - 0.73),
            z + 0.019 - 0.0057 * abs(r - 1),
            0.0015 + 0.002 * hump(j, 4, 6),
          ]),
          6,
        );
    }
    if (i === 1) {
      // A lace-neck blouse and a heavy apron with a hand-sewn ear of wheat.
      for (let r = 0; r < 3; r++)
        for (let j = 0; j < 28; j++) {
          const x = -0.12 + j * 0.0086;
          const y = 1.212 - 0.006 * r;
          f.beam(r === 1 ? 0xaa5738 : 0xc19663, [x, y, 0.1846], [x + 0.0045, y + 0.002, 0.185], 0.0021);
        }
      for (const d of sides) {
        f.sweep(0xa44927, [
          [d * 0.14, 1.348, 0.078, 0.023],
          [d * 0.124, 1.286, 0.157, 0.023],
          [d * 0.111, 1.223, 0.184, 0.018],
          [d * 0.112, 1.209, 0.186, 0.013],
        ]);
        f.rod(brass, d * 0.116, 1.242, 0.192, 0.037, 0.012, 0.037, pi / 2);
        f.rod(gold, d * 0.116, 1.242, 0.199, 0.023, 0.008, 0.023, pi / 2);
        f.rod(0x652711, d * 0.116, 1.242, 0.204, 0.012, 0.005, 0.012, pi / 2);
        for (let k = 0; k < 5; k++) {
          const x = d * 0.076,
            y = 1.119 + k * 0.011;
          f.sweep(
            0xb26637,
            [
              [x, y, 0.19, 0.002],
              [x - 0.012 * d, y + 0.012, 0.19, 0.0028],
              [x - 0.013 * d, y + 0.014, 0.19, 0.0005],
            ],
            5,
          );
          f.sweep(
            0xc5843e,
            [
              [x, y + 0.006, 0.19, 0.002],
              [x + 0.012 * d, y + 0.018, 0.19, 0.0028],
              [x + 0.013 * d, y + 0.02, 0.19, 0.0005],
            ],
            5,
          );
        }
      }
      f.sweep(0xb26637, [
        [-0.076, 1.158, 0.191, 0.0008],
        [-0.076, 1.106, 0.191, 0.0015],
        [0, 1.076, 0.193, 0.0025],
        [0.076, 1.106, 0.191, 0.0015],
        [0.076, 1.158, 0.191, 0.0008],
      ]);
    }
    if (i === 4) {
      for (const d of sides) {
        f.sweep(
          linen,
          [
            [d * 0.092, 1.374, 0.139, 0.027],
            [d * 0.012, 1.296, 0.175, 0.04],
            [d * 0.016, 1.243, 0.182, 0.022],
            [d * 0.031, 1.174, 0.194, 0.024],
            [d * 0.022, 1.134, 0.188, 0.002],
          ],
          9,
        );
      }
    }
    if (i === 5) {
      for (let j = 0; j < 2; j++) {
        const scarf = [];
        for (let k = 0; k <= 23; k++) {
          const t = k / 23;
          scarf.push([
            0.419 * (t - 0.5),
            1.311 + 0.019 * j + 0.089 * t - 0.057 * sin(pi * t),
            0.009 + 0.163 * sin(pi * t) ** 0.723,
            0.027 - 0.0013 * j,
          ]);
        }
        f.sweep(tint(linen, 0.734 + 0.25 * j), scarf, 12);
        f.sweep(
          j ? border : tint(linen, 0.638),
          scarf.map(([x, y, z]) => [x, y - 0.022, z + 0.016, 0.0023]),
          7,
        );
      }
      Art.craft.brooch(f, brass, 0x76d4c7, -0.114, 1.26, 0.177, 0.035);
    }
  }
  // Software WebGL: shade the portrait vertices and retain local wear on
  // cloth and armour. The grain stays attached when a speaker turns.
  function lighting(mood) {
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      uniforms: {
        sunlight: {
          value: [
            new T.Vector3(1.02, 0.83, 0.744),
            new T.Vector3(1.06, 1, 0.94),
            new T.Vector3(0.879, 0.852, 1),
          ][mood],
        },
        sky: {
          value: [
            new T.Vector3(0.365, 0.311, 0.313),
            new T.Vector3(0.326, 0.379, 0.453),
            new T.Vector3(0.222, 0.265, 0.368),
          ][mood],
        },
      },
      vertexShader: `
        uniform vec3 sunlight,sky;
        attribute float finish;
        attribute vec3 rest;
        varying vec3 tint;
        varying vec3 warp;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          vec3 light=normalize(vec3(-.59,.561,.64));
          float key=max(dot(n,light),0.);
          float bounce=max(dot(n,normalize(vec3(.752,.327,-.551))),0.);
          float edge=pow(1.-min(1.,abs(n.z)),3.);
          float lobe=max(0.,dot(n,normalize(light+vec3(0.,0.,1.))));
          float reflectance=pow(lobe,19.);
          vec3 fill=sky+vec3(.447,.541,.688)*bounce;
          vec3 warm=key*sunlight;
          tint=color*(fill+warm);
          if(finish>1.5)tint=color;
          else if(finish>.5){
            float glint=pow(lobe,45.);
            float band=smoothstep(.08,.143,abs(n.y-.144));
            tint=color*(fill+.94*warm+.659*reflectance+.24*(1.-band)+.164*edge)
              +.433*glint+.093*edge*vec3(.86,.89,1.);
          }else if(finish<-.5){
            vec3 soft=vec3(.759,.315,.216)*(.087+.218*edge);
            tint=color*(fill+warm*1.034+soft)+.044*reflectance+.017*edge;
          }
          warp=vec3(rest.xy+vec2(.49,-.43)*rest.z,finish);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying vec3 warp;
        void main(){
          vec3 dye=tint;
          if(abs(warp.z)<.5){
            float thread=sin(warp.x*928.)*sin(warp.y*1172.);
            float fold=sin(169.*warp.y+44.*warp.x+sin(73.*warp.x));
            dye*=1.+.106*thread+.042*fold;
          }else if(warp.z>.5&&warp.z<1.5){
            vec2 q=mat2(.853,.522,-.522,.853)*warp.xy;
            vec3 v=fract(floor(q.xyx*vec3(19.,257.,19.))*vec3(.1031,.11369,.13787));
            v+=dot(v,v.yzx+19.19);
            float nick=fract((v.x+v.y)*v.z);
            float scar=1.-smoothstep(.027,.29,abs(fract(q.y*257.)-.5));
            float ends=1.-smoothstep(.162,.471,abs(fract(q.x*19.)-.5));
            float mark=smoothstep(.746,.909,nick)*ends*scar;
            float grind=sin(q.y*1118.7+2.74*sin(q.x*29.)+sin(q.x*137.));
            dye*=.938+.103*grind+.126*nick;
            dye+=vec3(.066,.079,.094)*mark;
          }
          gl_FragColor=vec4(dye,1.);
          #include <colorspace_fragment>
        }`,
    });
  }
  // A handful of object-space depth fields in the neutral pose. This
  // shades the gap under a brim, the folds of a collar and the underside
  // of each braid without baking light or the camera into a texture.
  function occlude(person) {
    const { base, geom } = person.userData.hitSurface;
    const { position, normal, color, finish } = geom.attributes;
    const xyz = position.array,
      ns = normal.array;
    const size = 196;
    const n = position.count;
    const sum = new Float32Array(n),
      mass = new Float32Array(n);
    const key = new Int32Array(n),
      z = new Float32Array(n);
    const depth = new Float32Array(size * size);
    const ray = [
      [-0.345, 0.893, 0.28],
      [0.382, 0.847, 0.379],
      [-0.078, 0.58, 0.8],
      [0.83, 0.194, 0.526],
      [-0.83, 0.194, 0.526],
      [0.035, 0.77, -0.636],
      [-0.469, 0.652, -0.577],
      [0.453, 0.731, -0.503],
    ];
    for (const row of ray) {
      const d = new T.Vector3(...row).normalize();
      const bx = new T.Vector3(0, 1, 0).cross(d).normalize(),
        by = new T.Vector3().crossVectors(d, bx);
      depth.fill(-100);
      for (let j = 0; j < n; j++) {
        key[j] = -1;
        const i = j * 3,
          X = xyz[i],
          Y = xyz[i + 1] - 1.36,
          Z = xyz[i + 2];
        if (Y < -0.51) continue;
        const u = Math.floor(143 * (X * bx.x + Y * bx.y + Z * bx.z) + 98);
        const v = Math.floor(143 * (X * by.x + Y * by.y + Z * by.z) + 98);
        if (u <= 1 || u >= size - 2 || v <= 1 || v >= size - 2) continue;
        const k = (key[j] = u + size * v);
        const h = (z[j] = X * d.x + Y * d.y + Z * d.z);
        if (depth[k] < h) depth[k] = h;
      }
      for (let j = 0; j < n; j++) {
        const i = j * 3,
          k = key[j];
        if (k < 0) continue;
        const incidence = d.x * ns[i] + d.y * ns[i + 1] + d.z * ns[i + 2];
        if (incidence < -0.13) continue;
        const w = incidence + 0.19;
        const bias = 0.008 + 0.005 * (1 - incidence);
        let cover = 0;
        for (let ix = -1; ix <= 1; ix++)
          for (let iy = -size; iy <= size; iy += size) {
            const delta = depth[k + ix + iy] - z[j] - bias;
            if (delta > 0 && delta < 0.277) cover += min(1, delta * 94) * min(1, 1.51 - 5.42 * delta);
          }
        sum[j] += cover * w;
        mass[j] += 9 * w;
      }
    }
    for (let j = 0; j < n; j++) {
      if (finish.array[j] > 1.5 || mass[j] < 1) continue;
      const occlusion = sum[j] / (mass[j] + 2);
      const r = 1 - occlusion * (finish.array[j] < -0.5 ? 0.504 : 0.642);
      for (let c = 0; c < 3; c++) {
        const k = j * 3 + c;
        color.array[k] = base[k] *= r;
      }
    }
    color.needsUpdate = true;
  }
  function plait(f, root, hair, shine, sign) {
    const cord = new T.CatmullRomCurve3([
      new T.Vector3(...root),
      new T.Vector3(0.157 * sign, 1.454, -0.025),
      new T.Vector3(0.188 * sign, 1.406, 0.12),
      new T.Vector3(0.188 * sign, 1.323, 0.18),
      new T.Vector3(0.162 * sign, 1.224, 0.207),
      new T.Vector3(0.146 * sign, 1.116, 0.221),
      new T.Vector3(0.124 * sign, 1.058, 0.216),
    ]);
    const frame = cord.computeFrenetFrames(78, false);
    // Three strands pass alternately above and below one another.
    const P = new T.Vector3();
    let end;
    for (let q = 0; q < 3; q++) {
      const locks = [],
        strand = [],
        edge = [];
      for (let j = 0; j <= 78; j++) {
        const t = j / 78,
          r = 0.035 * (1 - 0.331 * t);
        cord.getPointAt(t, P);
        const a = 5.46 * pi * t + (q * tau) / 3;
        const x = sin(a),
          z = sin(2 * a);
        const n = frame.normals[j],
          b = frame.binormals[j];
        const point = (u, v, w) => [
          P.x + r * (u * n.x + v * b.x),
          P.y + r * (u * n.y + v * b.y),
          P.z + r * (u * n.z + v * b.z),
          w * r,
        ];
        locks.push(point(x, 0.667 * z, 0.851));
        strand.push(point(x + 0.524, 0.667 * z + 0.638, 0.104));
        edge.push(point(x - 0.318, 0.667 * z - 0.737, 0.069));
        if (j === 78) end = P.toArray();
      }
      f.sweep(tint(hair, 0.761 + 0.45 * q), locks, 9);
      f.sweep(blend(hair, shine, 0.618), strand, 5);
      f.sweep(blend(hair, shine, 0.441), edge, 5);
    }
    const [x, y, z] = end;
    f.rod(brass, x, y, z, 0.094, 0.041, 0.092);
    for (const d of sides) f.hoop(gold, x, y + 0.018 * d, z, 0.047, 0.003, pi / 2);
    for (let j = -2; j <= 2; j++) {
      f.sweep(
        j % 2 ? hair : blend(hair, shine, 0.28),
        [
          [x + 0.011 * j, y - 0.01, z, 0.014],
          [x + 0.014 * j, y - 0.053, z + 0.002 * j, 0.018],
          [x + 0.021 * j - 0.013 * sign, y - 0.101 + 0.007 * abs(j), z - 0.01 * j, 0.009],
          [x + 0.018 * j - 0.021 * sign, y - 0.127 + 0.017 * abs(j), z + 0.004 * j, 0.0005],
        ],
        6,
      );
    }
  }
  // Radially pleated garments retain their seam as the arm rises or the
  // brim tilts. The pleats are actual surface normals on the fitted cloth.
  function fabric(f, color, rows, x, y, z, rx, rz, pattern, tip, ratio = 1) {
    const n = 72;
    const geometry = new T.LatheGeometry(
      rows.map(([h, r]) => new T.Vector2(r, h)),
      n,
    );
    const vertex = geometry.attributes.position;
    const shade = [];
    for (let k = 0; k < vertex.count; k++) {
      const j = Math.floor(k / rows.length),
        q = k % rows.length,
        u = (tau * j) / n;
      const [h, r, scale] = rows[q];
      const p = q / (rows.length - 1);
      const wave = cos(pattern * u + 1.84 * p + 0.308 * sin(7 * u + 0.93 * p));
      const crinkle =
        (0.018 * wave + 0.027 * cos(pattern * 0.5 * u - 4.049 * p) + 0.009 * sin(29 * u + 3.48 * p)) * scale;
      const size = r * (1 + crinkle);
      vertex.setXYZ(k, sin(u) * size + tip * p, h + 0.0023 * wave * scale, cos(u) * size * ratio);
      shade.push(1 + min(crinkle, 0) * 4.383 + 0.019 * wave);
    }
    geometry.computeVertexNormals();
    // Share normals across the UV seam on the front.
    const norm = geometry.attributes.normal,
      off = n * rows.length;
    for (let k = 0; k < rows.length; k++) {
      const a = new T.Vector3()
        .fromBufferAttribute(norm, k)
        .add(new T.Vector3().fromBufferAttribute(norm, k + off))
        .normalize();
      norm.setXYZ(k, a.x, a.y, a.z);
      norm.setXYZ(k + off, a.x, a.y, a.z);
    }
    f.mesh(geometry, color, x, y, z, 1, 1, 1, rx, 0, rz);
    const buffer = f.start(color).c;
    const at = buffer.length - shade.length * 3;
    for (let j = 0; j < shade.length; j++) for (let k = 0; k < 3; k++) buffer[at + 3 * j + k] *= shade[j];
    geometry.dispose();
  }
  function sleeve(f, i, d, p, base) {
    const [, , , coat, trim, lining] = p;
    fabric(
      f,
      base,
      [
        [-0.204, 0.079, 0.11],
        [-0.191, 0.085, 0.21],
        [-0.171, 0.085, 0.81],
        [-0.147, 0.098, 0.93],
        [-0.112, 0.103, 1.19],
        [-0.066, 0.105, 1.085],
        [-0.028, 0.098, 1.1],
        [0, 0.094, 0.967],
        [0.026, 0.085, 0.64],
        [0.057, 0.068, 0.53],
        [0.071, 0.042, 0.217],
        [0.078, 0.012, 0],
        [0.078, 0, 0],
      ],
      0,
      0,
      0,
      0,
      0.158 * d,
      16,
      -0.017 * d,
      0.953,
    );
    if (i === 0 || i === 3) return;
    const edge = i === 1 ? 0xa84d2e : lining;
    for (const [r, h, s] of [
      [0.084, -0.18, 0.006],
      [0.101, -0.133, 0.004],
      [0.098, -0.143, 0.0019],
    ]) {
      f.hoop(edge, -d * h * 0.158, h, 0, r, s, pi / 2, 0, 0, 32);
    }
    // A small stitched pattern, offset so the facing arm shows half of
    // the motif and the silhouette follows the sleeve.
    for (let j = 0; j < 22; j++) {
      const a = (tau * j) / 22;
      const pt = (u, y, r) => [sin(u) * r - 0.158 * d * y, y, cos(u) * r * 0.954];
      f.beam(edge, pt(a, -0.152, 0.098), pt(a + 0.102, -0.166, 0.094), 0.0026);
      f.beam(trim, pt(a + 0.102, -0.166, 0.094), pt(a + 0.212, -0.15, 0.098), 0.0028);
    }
  }
  function headcloth(f, i, p) {
    const [, hair, shine, coat, trim, lining] = p;
    const tilt = i === 5 ? -0.139 : 0.128;
    fabric(
      f,
      coat,
      [
        [-0.019, 0.136, 0.1],
        [-0.007, 0.146, 0.19],
        [0.007, 0.15, 0.31],
        [0.039, 0.159, 0.62],
        [0.052, 0.163, 1.164],
        [0.068, i === 4 ? 0.208 : 0.171, 0.961],
        [0.089, 0.161, 1.28],
        [0.117, 0.121, 1.33],
        [0.132, 0.072, 0.718],
        [0.142, 0, 0],
      ],
      0,
      0.085,
      -0.018,
      -0.17,
      tilt,
      16,
      -0.022,
      1.067,
    );
    for (let k = 0; k < 5; k++) {
      const path = [];
      const band = k === 0 || k === 4;
      for (let j = 0; j <= 44; j++) {
        const u = (tau * j) / 44,
          x = 0.158 * sin(u),
          z = 0.165 * cos(u);
        path.push([
          x,
          0.088 + k * 0.007 + 0.17 * z + tilt * x + 0.002 * cos(5 * u),
          z - 0.022,
          band ? 0.0032 : 0.0053,
        ]);
      }
      f.sweep(band ? blend(coat, trim, 0.479) : tint(lining, 1.326 - 0.141 * k), path, 8);
    }
    for (const d of sides)
      for (let k = 0; k < 7; k++) {
        const strand = [];
        for (let j = 0; j <= 14; j++) {
          const u = j / 14,
            off = 0.0016 * k;
          const x = d * (0.122 * u - 0.012);
          const y = 0.093 - 0.049 * u + 0.012 * sin(u * 5.934) - off;
          const z = 0.126 + 0.009 * sin(5 * u + off) - 0.046 * u * u;
          strand.push([x, y, z, 0.0072 * (1 - u * 0.81) + 0.00025]);
        }
        f.sweep(k === 3 ? blend(hair, shine, 0.381) : tint(hair, 1.414 - 0.077 * k), strand, 6);
      }
  }
  return { face, tailoring, sculpture, lighting, occlude, plait, sleeve, headcloth, fabric };
})();
