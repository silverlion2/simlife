"use strict";
// Architecture for the tidal extension. The frontage of each workshop is
// local +Z. Parcel geometry gets merged in blocks, including side walls,
// gutters and street furniture that remain visible when orbiting.
Art.parcels = (() => {
  const { T, pi, tau, Form, random, lit, alloy, tile } = Art,
    B = FrostBorough;
  const {
    block,
    ashlar,
    granite,
    cut,
    cream,
    post,
    oak,
    pine,
    char,
    iron,
    trim,
    bronze,
    dark,
    linen,
    crimson,
    red,
    glass,
    ember,
  } = Art.townKit;
  const both = [-1, 1],
    cell = B.cell,
    half = cell * 0.5;
  const worldY = 0.553;
  const water = alloy(0x419492),
    zinc = alloy(0x53717c),
    bright = lit(0xffcf72),
    lime = tile(1, 0xffeed0);
  const patch = (i, c = 0xffffff) => ({ material: Art.soil, cell: i, tint: c });
  const slates = [0xf27e4c, 0x52cebb, 0x6498d3, 0xd178a6, 0xffb656, 0x70aa71].map((c) => tile(3, c, 1.24));
  const center = (t) => {
    const [w, d] = B.sizeOf(t.k, t.r),
      p = B.point(t.at);
    return { x: p.x + half * (w - 1), z: p.z + half * (d - 1) };
  };
  function append(f, lot, x, y, z, turn = 0, scale = 1) {
    const angle = (turn * pi) / 2,
      co = Math.cos(angle),
      si = Math.sin(angle);
    for (const [material, b] of lot.parts) {
      const target = f.start({ material, tint: 0xffffff });
      const start = target.p.length / 3;
      for (let i = 0; i < b.p.length; i += 3) {
        const u = b.p[i],
          w = b.p[i + 2],
          a = b.n[i],
          c = b.n[i + 2];
        target.p.push(x + (co * u + si * w) * scale, y + b.p[i + 1] * scale, z + (co * w - si * u) * scale);
        target.n.push(co * a + si * c, b.n[i + 1], co * c - si * a);
        target.c.push(b.c[i], b.c[i + 1], b.c[i + 2]);
      }
      for (const n of b.uv) target.uv.push(n);
      for (const n of b.idx) target.idx.push(start + n);
    }
  }
  // Textured horizontal surfaces keep a narrow margin inside each cell
  // of the material atlas. Rotate the weave, never the direction of ruts.
  function slab(f, c, x, y, z, w, d, turn = 0, ao = null) {
    const corners = [
      [x - w * 0.5, y, z + d * 0.5],
      [x + w * 0.5, y, z + d * 0.5],
      [x + w * 0.5, y, z - d * 0.5],
      [x - w * 0.5, y, z - d * 0.5],
    ];
    f.face(c, corners.slice(turn).concat(corners.slice(0, turn)), undefined, ao);
  }
  function lamp(f, x, z, h = 1.93) {
    f.rod(cut, x, 0.165, z, 0.255, 0.313, 0.255);
    f.rod(iron, x, h * 0.49, z, 0.087, h, 0.087);
    f.rod(bronze, x, h - 0.249, z, 0.173, 0.136, 0.173);
    f.box(iron, x, h - 0.13, z, 0.307, 0.058, 0.307);
    f.box(glass, x, h, z, 0.211, 0.243, 0.211);
    for (const j of both) f.box(iron, x + j * 0.116, h, z, 0.026, 0.27, 0.216);
    f.tip(zinc, x, h + 0.245, z, 0.5, 0.259, 0.5);
    f.rock(trim, x, h + 0.379, z, 0.077, 0.138, 0.077);
    slab(f, { material: Art.spill, tint: 0xff902e }, x, 0.081, z, 2.65, 2.65);
    f.face({ material: Art.spill, tint: 0xffad58 }, [
      [x - 0.56, h - 0.56, z + 0.124],
      [x + 0.56, h - 0.56, z + 0.124],
      [x + 0.56, h + 0.56, z + 0.124],
      [x - 0.56, h + 0.56, z + 0.124],
    ]);
  }
  function cask(f, x, z, r = 0.208, y = 0) {
    f.turn(
      oak,
      x,
      y,
      z,
      [
        [0, r * 0.79],
        [r * 0.66, r],
        [1.94 * r, r],
        [2.54 * r, r * 0.77],
      ],
      1,
      8,
    );
    for (const k of [0.69, 1.97]) f.rod(iron, x, y + r * k, z, r * 2.088, r * 0.181, r * 2.088);
    f.rod(post, x, y + 2.51 * r, z, r * 1.677, r * 0.098, r * 1.677);
  }
  function crate(f, x, z, l = 0.408, y = 0) {
    f.box(oak, x, y + l * 0.5, z, l, l, l);
    for (const s of both) {
      f.box(pine, x + s * l * 0.412, y + l * 0.5, z, l * 0.109, l * 1.027, l * 1.043);
      f.box(post, x, y + l * (0.5 + s * 0.402), z, l * 1.063, l * 0.143, l * 1.088);
    }
    f.beam(
      char,
      [x - l * 0.41, y + 0.028, z + l * 0.523],
      [x + l * 0.41, y + l, z + l * 0.523],
      l * 0.141,
      0.052,
    );
  }
  function fence(f, x, z, u, w, n, h = 0.75, postColor = post) {
    for (let i = 0; i <= n; i++) {
      const p = x + ((u - x) * i) / n,
        q = z + ((w - z) * i) / n;
      f.box(postColor, p, h / 2, q, 0.106, h, 0.117);
      f.box(pine, p, h, q, 0.149, 0.062, 0.149);
    }
    for (const k of [0.292, 0.809]) f.beam(oak, [x, h * k, z], [u, h * k, w], 0.086, 0.076);
  }
  function arch(f, c, x, y, z, r, w, d) {
    for (let i = 0; i < 10; i++) {
      const a = (pi * (i + 0.5)) / 10;
      f.box(
        i === 4 || i === 5 ? cut : c,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        z,
        w,
        2 * r * Math.sin(pi / 20),
        d,
        0,
        0,
        a,
      );
    }
  }
  function flag(f, x, y, z, h = 1.5, color = crimson) {
    f.rod(post, x, y + h / 2, z, 0.059, h, 0.059);
    f.rock(trim, x, y + h + 0.008, z, 0.13, 0.177, 0.13);
    const q = (u, b) => [
      x + u * 0.776,
      y + h - 0.104 - 0.418 * b + 0.05 * Math.sin(u * 6.532) + u * 0.058,
      z + 0.115 * Math.sin(5.42 * u),
    ];
    for (let j = 0; j < 5; j++) {
      f.face(color, [q(j / 5, 1), q((j + 1) / 5, 1), q((j + 1) / 5, 0), q(j / 5, 0)]);
      f.face(
        linen,
        [q(j / 5, 0.61), q((j + 1) / 5, 0.61), q((j + 1) / 5, 0.46), q(j / 5, 0.46)].map(([x, y, z]) => [
          x,
          y,
          z + 0.01,
        ]),
      );
    }
  }
  function edge(f, idx, rand) {
    for (let j = -2; j <= 2; j++) {
      const u = cell / 5,
        x = u * j;
      f.box(j % 2 ? granite : block, x, -0.43, -half - 0.078, u - 0.009, 0.937, 0.554);
      f.box(cut, x, 0.077, -half - 0.099, u - 0.005, 0.11, 0.674);
      if (!(idx % 4)) {
        f.box(post, x, 0.096, -half - 0.013, u - 0.008, 0.085, 0.632);
      }
      const r = 0.46 + rand() * 0.59;
      f.rock(
        granite,
        x,
        -0.588 - rand() * 0.09,
        -half - 0.398 - rand() * 0.267,
        r * 1.44,
        r * 1.23,
        r,
        0.1,
        rand() * pi,
        0.114,
      );
      if (j % 2 === 0) {
        f.rod(char, x, -0.215, -half - 0.504, 0.22, 1.416, 0.216);
        f.rod(iron, x, 0.384, -half - 0.504, 0.252, 0.1, 0.25);
      }
    }
    if (idx % 4 === 1) lamp(f, 0.805, -half, 1.676);
    else if (idx % 4 === 3) {
      cask(f, -0.79, -half, 0.186, 0.11);
      crate(f, -0.31, -half, 0.427, 0.12);
    }
    f.beam(oak, [-1.802, 0.035, -half - 0.345], [1.81, 0.035, -half - 0.345], 0.123, 0.121);
    if (idx % 3)
      f.sweep(
        0x9f7851,
        [
          [-1.487, 0.387, -half - 0.533, 0.02],
          [-0.8, 0.171, -half - 0.54, 0.023],
          [0, 0.411, -half - 0.522, 0.02],
          [0.78, 0.223, -half - 0.54, 0.02],
          [1.487, 0.391, -half - 0.533, 0.02],
        ],
        5,
      );
  }
  function bridge(f) {
    // The existing southern pier ends at +27.9. Continue its planks over
    // three spans into the protected bridgehead at column I.
    const start = 27.87,
      len = B.shore - start,
      mid = start + len / 2;
    f.box(block, 0, -0.279, mid, 4.008, 0.329, len);
    for (let i = 0; i < 53; i++) {
      f.box(i % 4 ? oak : pine, 0, -0.097, start + ((i + 0.5) * len) / 53, 4.019, 0.132, len / 53 - 0.01);
      for (const d of both) f.rod(iron, 1.735 * d, -0.018, start + ((i + 0.5) * len) / 53, 0.05, 0.029, 0.05);
    }
    for (const d of both) {
      const x = 1.935 * d;
      for (let i = 0; i <= 24; i++) {
        const z = start + (i * len) / 24;
        f.box(
          i % 8 ? post : ashlar,
          x,
          0.037,
          z,
          i % 8 ? 0.117 : 0.611,
          i % 8 ? 1.17 : 1.61,
          i % 8 ? 0.133 : 1.02,
        );
        if (i % 8 === 0) {
          f.box(cut, x, 0.717, z, 0.86, 0.236, 1.041);
          lamp(f, x, z, 2.56);
        }
        if (i % 8 === 4) f.rock(trim, x, 0.692, z, 0.251, 0.298, 0.26);
      }
      for (let j = 0; j < 3; j++) {
        for (const s of both)
          f.beam(
            oak,
            [1.955 * d, -0.196, mid + ((j - 1) * len) / 3],
            [1.952 * d, -0.74, mid + ((j - 1 + s * 0.49) * len) / 3],
            0.225,
            0.215,
          );
      }
      f.box(iron, x, 0.594, mid, 0.224, 0.173, len);
      f.box(trim, x, 0.682, mid, 0.155, 0.036, len);
      f.box(post, x, 0.192, mid, 0.161, 0.117, len);
      const z = B.shore - 0.65;
      const tx = d * 2.14;
      for (let j = 0; j < 5; j++) f.box(j % 2 ? cut : ashlar, tx, 1.391 + j * 0.347, z, 0.76, 0.338, 0.84);
      f.box(cut, tx, 3.056, z, 0.986, 0.267, 1.134);
      f.turn(
        slates[2],
        tx,
        3.183,
        z,
        [
          [0, 0.882],
          [0.339, 0.45],
          [1.093, 0.072],
        ],
        1,
        4,
        0,
        pi * 0.25,
      );
      f.rock(trim, tx, 4.281, z, 0.216, 0.297, 0.215);
      f.box(glass, tx, 2.158, z + 0.429, 0.294, 0.614, 0.03);
      flag(f, tx, 4.26, z, 1.332, crimson);
    }
    f.box(char, 0, 2.865, B.shore - 0.65, 4.273, 0.44, 0.512);
    for (const dy of [-1, 1]) {
      f.box(trim, 0, 2.865 + dy * 0.203, B.shore - 0.65, 4.3, 0.043, 0.55);
      f.beam(oak, [dy * 2.072, 2.061, B.shore - 0.61], [dy * 1.203, 2.735, B.shore - 0.61], 0.194, 0.247);
    }
    f.box(crimson, 0, 2.942, B.shore - 0.331, 0.711, 0.941, 0.098);
    f.rock(trim, 0, 2.916, B.shore - 0.245, 0.492, 0.592, 0.11);
    f.rock(lit(0x8ce9e0), 0, 2.941, B.shore - 0.172, 0.188, 0.31, 0.098);
  }
  function island() {
    const f = new Form(),
      rand = random(210189);
    bridge(f);
    for (const i of B.ground) {
      const p = B.point(i);
      // One earth plinth per band sits below the individually textured lots.
      f.box(granite, p.x, -0.426, p.z, cell, 0.79, cell);
      for (let j = 0; j < 4; j++) {
        if (B.land(B.around[i][j]) || (i === B.gate && j === 0)) continue;
        const a = new Form();
        edge(a, i + j, rand);
        append(f, a, p.x, 0, p.z, -j);
      }
    }
    const group = f.bake();
    group.position.y = worldY;
    return group;
  }
  function lawn(f, i, season) {
    const rand = random(146 + 461 * i);
    const tint = [0xadcba0, 0xaacf99, 0xefbd81, 0xb8cde1][season];
    slab(f, patch(0, tint), 0, 0, 0, cell, cell, i % 4);
    const [u, v] = B.xy(i);
    const mix = (2 + Math.sin(u * 1.369 + v * 0.461) + Math.cos(v * 1.467 - u * 0.641)) * 0.25;
    const density = 0.142 + mix * 0.554 + (B.options[i].length < 4 ? 0.163 : 0);
    const dense = rand() < density;
    const spots = dense ? 2 + Math.floor(rand() * 6) : Math.floor(rand() * 2);
    const ox = (rand() - 0.5) * 1.876,
      oz = (rand() - 0.5) * 1.699;
    for (let j = 0; j < spots; j++) {
      const x = ox + (rand() - 0.5) * 1.395,
        z = oz + (rand() - 0.5) * 1.357,
        w = 0.216 + rand() * 0.653;
      if (j === 1 || (mix < 0.38 && rand() > 0.59))
        f.rock(granite, x, 0.019, z, w * 0.836, w * 0.641, w * 0.715, 0.121, rand() * pi);
      else if (mix > 0.553 && season !== 3) {
        const flower = j % 3 === 2 ? 2 : 0;
        for (let k = 0; k < 3; k++)
          frond(
            f,
            flower,
            x,
            0.04,
            z,
            w * (1.07 + mix * 0.471),
            w * 0.812,
            j * 1.673 + (k * tau) / 3,
            0.45,
            season === 2 ? 0xd3a077 : 0xc8d6a7,
          );
      } else {
        const twig = season > 1 && j % 2 === 0 ? 3 : 2;
        for (let k = 0; k < 3; k++) Art.bush(f, x, z, w, 0.111 + w * 0.448, twig, (k * pi) / 3);
      }
    }
    if (dense && mix > 0.421 && Math.abs(u - 8) + v > 2) {
      const h = 1.464 + rand() * 2.114;
      if (rand() > 0.372) Art.pine(f, ox, oz, h, season === 3, rand);
      else arbor(f, ox, oz, h * 0.922, season === 0 && i % 4 ? 1 : season, rand);
    }
  }
  function street(f, t, net) {
    const i = t.at,
      adj = B.around[i].map((n) => net.cells[n]?.k === 0),
      wide = t.l === 2;
    // Road approach shoulders form a real gutter and a continuous center
    // strip through bends. Paths are one width irrespective of their cost.
    slab(f, patch(0, 0x9bafa9), 0, 0, 0, cell, cell, i % 4);
    const material = patch(wide ? 2 : 1, net.bridge.cost[i] === 32767 ? 0xb99c92 : 0xe9efea);
    const span = wide ? 2.89 : 2.5;
    const size = span / 2;
    const north = adj[0] || i === B.gate;
    if (t.at === B.gate) adj[0] = true;
    const left = adj[3] ? half : size,
      right = adj[1] ? half : size;
    const back = north ? half : size,
      front = adj[2] ? half : size;
    slab(
      f,
      material,
      (right - left) / 2,
      0.03,
      (front - back) / 2,
      left + right,
      front + back,
      adj[1] || adj[3] ? 1 : 0,
    );
    for (let j = 0; j < 4; j++) {
      if (adj[j]) continue;
      const edge = new Form();
      const a = adj[(j + 3) % 4] ? half : size,
        b = adj[(j + 1) % 4] ? half : size;
      const n = wide ? 7 : 4;
      for (let k = 0; k < n; k++) {
        const w = (a + b) / n;
        edge.box(
          wide ? (k % 3 ? cut : granite) : post,
          -a + (k + 0.5) * w,
          0.046,
          -size - 0.056,
          w - 0.014,
          0.089,
          wide ? 0.187 : 0.113,
        );
      }
      append(f, edge, 0, 0, 0, -j);
    }
    if ((i % 5 === 1 || adj.filter(Boolean).length >= 3) && i !== B.gate)
      lamp(f, 1.641, 1.625, wide ? 2.287 : 1.88);
  }
  function pad(f, t) {
    const spec = B.types[t.k];
    const shop = t.k >= 11 || [3, 5, 6, 7].includes(t.k);
    for (let i = 0; i < spec.w; i++)
      for (let j = 0; j < spec.d; j++) {
        const x = (i - 0.5 * (spec.w - 1)) * cell,
          z = (j - 0.5 * (spec.d - 1)) * cell;
        const material = t.k === 4 || t.k === 10 ? 0 : shop ? 2 : 4;
        slab(
          f,
          patch(material, material === 4 ? 0xd5c1a3 : 0xc6c4bf),
          x,
          0.011,
          z,
          cell,
          cell,
          (i + j + t.at) % 4,
        );
      }
    if (t.k === 4 || t.k === 10) return;
    const w = spec.w * cell,
      d = spec.d * cell;
    f.box(block, 0, 0.036, 0, w - 0.248, 0.058, d - 0.264);
    slab(f, patch(t.k === 8 || t.k === 14 ? 4 : 2, 0xd8cabb), 0, 0.068, 0, w - 0.257, d - 0.266);
    for (const a of both) {
      f.box(cut, 0, 0.064, a * (d * 0.5 - 0.148), w - 0.217, 0.108, 0.136);
      f.box(cut, a * (w * 0.5 - 0.148), 0.064, 0, 0.138, 0.115, d - 0.167);
    }
  }
  function windowBox(f, x, y, z, w = 0.493, h = 0.731, shutters = 0, litPane = true) {
    const frame = 0.059;
    f.box(char, x, y, z, w + 0.086, h + 0.056, 0.084);
    f.box(litPane ? glass : 0x314551, x, y, z + 0.049, w - 0.061, h - 0.053, 0.035);
    f.box(post, x, y, z + 0.086, 0.049, h, 0.05);
    f.box(post, x, y + 0.125 * h, z + 0.086, w, 0.049, 0.047);
    for (const d of both) {
      f.box(d > 0 ? post : cut, x, y + (d * h) / 2, z + 0.053, w + 0.191, frame * (d > 0 ? 1 : 1.48), 0.152);
      if (shutters) {
        f.box(shutters, x + d * w * 0.79, y, z + 0.028, w * 0.428, h * 1.07, 0.061);
        for (const side of both)
          f.box(iron, x + d * w * 0.79, y + side * h * 0.292, z + 0.068, w * 0.296, 0.028, 0.026);
      }
    }
  }
  function door(f, x, z, h = 1.287, arched = true) {
    const hw = h * 0.317;
    f.box(char, x, h * 0.5, z, hw * 2.307, h, 0.116);
    f.box(oak, x, h * 0.461, z + 0.06, hw * 1.79, 0.915 * h, 0.084);
    for (const d of both) {
      f.box(iron, x, h * (0.46 + d * 0.237), z + 0.143, hw * 1.412, 0.058, 0.033);
      f.box(ashlar, x + d * hw * 1.136, h * 0.48, z + 0.056, 0.136, h, 0.19);
      f.box(trim, x + d * hw * 0.39, h * 0.504, z + 0.149, 0.049, 0.077, 0.053);
      if (arched) f.box(glass, x + d * hw * 0.36, h * 1.047, z + 0.024, hw * 0.577, h * 0.153, 0.048);
    }
    if (arched) arch(f, ashlar, x, h * 0.91, z + 0.046, hw * 1.122, 0.153, 0.177);
    else f.box(cut, x, h, z + 0.099, hw * 2.914, 0.166, 0.25);
    f.box(cut, x, 0.104, z + 0.206, hw * 2.728, 0.151, 0.511);
    f.box(post, x, h * 0.468, z + 0.135, 0.04, h * 0.836, 0.033);
  }
  function dormer(f, x, y, z, w, roof) {
    const h = w * 0.92;
    f.box(cream, x, y, z, w, h, 0.455);
    f.face(cream, [
      [x - w / 2, y + h * 0.5, z + 0.224],
      [x + w / 2, y + h * 0.5, z + 0.224],
      [x, y + h * 1.08, z + 0.225],
    ]);
    windowBox(f, x, y, z + 0.231, w * 0.595, h * 0.79, 0, true);
    for (const d of both) {
      f.box(roof, x + d * w * 0.269, y + h * 0.79, z, w * 0.883, 0.09, 0.686, 0, 0, -d * 0.776);
      f.beam(pine, [x + d * w * 0.571, y + h * 0.459, z + 0.331], [x, y + h * 1.184, z + 0.331], 0.067, 0.07);
    }
  }
  function chimney(f, x, y, z, w = 0.338, height = 1.174) {
    f.box(red, x, y, z, w, height, w * 1.078);
    for (const d of [0.364, 0.476])
      f.box(d > 0.4 ? block : cut, x, y + d * height, z, w + 0.094, 0.099, w + 0.145);
    f.box(dark, x, y + height * 0.504 + 0.048, z, w * 0.712, 0.022, w * 0.711);
  }
  // A roof rises from the eaves to a ridge along local X. Front and
  // reverse have the same number of courses and return around the ends.
  function roof(f, x, y, z, w, d, rise, material, dormers = 0, end = cream) {
    const dx = w * 0.5 + 0.157,
      dz = d * 0.5 + 0.18;
    for (const sign of both) {
      const v = z + sign * dz;
      const low = y - 0.044,
        high = y + rise;
      const sections = Math.max(1, Math.round(w / 2.65));
      for (let n = 0; n < sections; n++) {
        const a = x - dx + (2 * dx * n) / sections,
          b = x - dx + (2 * dx * (n + 1)) / sections;
        const u = sign < 0 ? b : a,
          w = sign < 0 ? a : b;
        f.face(
          material,
          [
            [u, low, v],
            [w, low, v],
            [w, high, z],
            [u, high, z],
          ],
          undefined,
          [0.73, 0.744, 1, 1],
        );
      }
      f.box(char, x, low - 0.054, v, dx * 2 + 0.061, 0.115, 0.138);
      f.box(zinc, x, low - 0.002, v + 0.061 * sign, dx * 2 + 0.108, 0.061, 0.079);
      const u = x + sign * w * 0.5;
      f.face(end, [
        [u, y, z + sign * dz],
        [u, y, z - sign * dz],
        [u, y + rise, z],
      ]);
      for (const j of both) {
        f.beam(post, [x + sign * dx, low, z + dz * j], [x + sign * dx, high, z], 0.132, 0.134);
        f.beam(char, [u, y, z + dz * j * 0.973], [u, high, z], 0.075, 0.094);
      }
      f.box(post, u, y + 0.445 * rise, z, 0.122, 0.896 * rise, 0.11);
      for (let j = 0; j < dormers; j++) {
        const px = x + ((j + 0.5 - 0.5 * dormers) * w) / dormers;
        const small = new Form();
        dormer(small, 0, 0, 0, Math.min(0.711, rise * 0.584), material);
        append(f, small, px, y + 0.398 * rise, z + 0.656 * dz * sign, sign < 0 ? 2 : 0);
      }
    }
    f.box(post, x, y + rise, z, dx * 2 + 0.16, 0.126, 0.104);
    f.box(material, x, y + rise + 0.067, z, dx * 2 + 0.17, 0.068, 0.152);
  }
  function porch(f, w, z, y, cloth) {
    f.box(oak, 0, y, z, w, 0.134, 0.516);
    for (const d of both)
      f.beam(
        post,
        [d * w * 0.403, y - 0.437, z - 0.242],
        [d * w * 0.403, y - 0.037, z + 0.181],
        0.097,
        0.105,
      );
    f.box(post, 0, y + 0.519, z + 0.252, w + 0.083, 0.075, 0.117);
    const count = Math.ceil(w / 0.202);
    for (let j = 0; j <= count; j++)
      f.box(j % 2 === 0 ? pine : post, w * (j / count - 0.5), y + 0.255, z + 0.247, 0.063, 0.505, 0.077);
    f.box(cloth, 0, y + 0.318, z + 0.294, w * 0.433, 0.417, 0.046);
    f.box(trim, 0, y + 0.148, z + 0.324, w * 0.443, 0.038, 0.052);
  }
  function upper(f, wall, y, x, z, width, height, panels = 2) {
    f.box(wall, x, y + height * 0.5, z, width, height, 0.076);
    for (const d of both) f.box(post, x, y + height * (0.5 + d * 0.5), z + 0.047, width + 0.063, 0.105, 0.13);
    for (let j = 0; j <= panels; j++)
      f.box(char, x + width * (j / panels - 0.5), y + height * 0.5, z + 0.046, 0.112, height + 0.089, 0.114);
    for (let j = 0; j < panels; j++) {
      const a = x + width * (j / panels - 0.5),
        b = a + width / panels;
      for (const d of both) {
        const u = (a + b) * 0.5 + (d * width) / (panels * 2);
        f.beam(post, [u, y + height * 0.373, z + 0.037], [u - d * 0.311, y + 0.035, z + 0.048], 0.069, 0.083);
      }
    }
  }
  function residence(f, t) {
    const l = B.grade(t.h),
      m = slates[t.c];
    const rand = random(t.at * 139 + 615);
    const wall = [cream, lime, tile(1, 0xe2cab1), red][t.at % 4];
    const w = 2.31 + 0.099 * l,
      d = 2.042 + 0.124 * l;
    const top = 1.581 + l * 1.074;
    f.box(block, 0, 0.239, -0.131, w + 0.154, 0.387, d + 0.1);
    f.box(l === 3 ? ashlar : wall, 0, 0.937, -0.131, w, 1.24, d);
    const face = d * 0.5 - 0.131;
    door(f, -0.441, face, 1.278, l >= 2);
    windowBox(f, 0.594, 0.927, face + 0.017, 0.53, 0.663, B.colors[t.c], !!t.h);
    f.box(ashlar, 0, 1.528, -0.131, w + 0.094, 0.142, d + 0.127);
    for (const s of both) {
      const side = new Form();
      windowBox(side, 0, 0.895, 0, 0.562, 0.72, char, rand() > 0.32 && !!t.h);
      append(f, side, s * w * 0.5, 0.009, -0.131, s);
      f.box(post, (s * w) / 2, 0.92, face, 0.123, 1.372, 0.117);
    }
    if (l > 0) {
      for (let j = 1; j <= l; j++) {
        const y = 1.596 + (j - 1) * 1.074;
        const fw = w + 0.089 * j,
          dw = d + 0.048 * j;
        f.box(wall, 0, y + 0.538, -0.131, fw, 1.052, dw);
        for (let side = 0; side < 4; side++) {
          const front = new Form(),
            length = side % 2 ? dw : fw;
          const panels = side % 2 ? 1 : 2;
          upper(front, wall, 0, 0, 0, length, 1.082, panels);
          for (let j = 0; j < panels; j++)
            windowBox(
              front,
              length * ((j + 0.5) / panels - 0.5),
              0.56,
              0.071,
              0.511,
              0.689,
              l === 3 ? B.colors[t.c] : 0,
              rand() > 0.286,
            );
          append(
            f,
            front,
            Math.sin(side * pi * 0.5) * fw * 0.5,
            y,
            Math.cos(side * pi * 0.5) * dw * 0.5 - 0.131,
            side,
          );
        }
      }
      if (l > 1) porch(f, 1.858, face + 0.221, 1.676, B.colors[t.c]);
      chimney(f, -0.862, top + 0.93, -0.503, 0.331, 1.48);
    }
    roof(f, 0, top, -0.131, w + 0.09 * l, d + 0.058 * l, 1.298 + 0.122 * l, m, l > 2 ? 2 : l ? 1 : 0, wall);
    if (l === 3) flag(f, 0.82, top + 1.559, -0.131, 1.147, B.colors[t.c]);
    if (t.at % 2) cask(f, 1.071, 1.252, 0.184, 0.061);
    for (let j = 0; j < 3; j++) Art.bush(f, -1.173, 1.2, 0.682, 0.47, 3, (pi * j) / 3, 0.071);
  }
  function well(f, t) {
    const l = t.l,
      roofing = slates[t.c];
    for (let j = 0; j < 11; j++) {
      const a = (tau * j) / 11,
        x = Math.sin(a),
        z = Math.cos(a);
      f.box(ashlar, x * 0.734, 0.328, z * 0.734, 0.421, 0.484, 0.226, 0, a);
      f.box(cut, x * 0.734, 0.586, z * 0.734, 0.429, 0.093, 0.277, 0, a);
    }
    f.rod(water, 0, 0.457, 0, 1.31, 0.044, 1.31);
    const y = 1.947 + 0.271 * l;
    for (const side of both) {
      f.box(oak, 0.764 * side, y * 0.51, 0, 0.126, y, 0.168);
      for (const h of [0.781, 1.362, y - 0.21]) f.box(iron, 0.764 * side, h, 0, 0.161, 0.097, 0.214);
      f.beam(char, [0.765 * side, y - 0.552, 0], [0.29 * side, y, 0], 0.113, 0.117);
    }
    f.rod(post, 0, 1.529, 0, 0.126, 1.932, 0.124, 0, 0, pi / 2);
    f.rod(pine, 0.11, 1.529, 0, 0.277, 0.644, 0.277, 0, 0, pi / 2);
    f.box(0xd5b370, 0.19, 1.25, 0.126, 0.033, 0.669, 0.033);
    cask(f, 0.19, 0.135, 0.141, 0.688);
    f.hoop(iron, 0.894, 1.542, 0, 0.331, 0.049, 0, pi / 2);
    for (const a of [0, 1, 2]) {
      const p = Math.cos((pi * a) / 3) * 0.321,
        q = Math.sin((pi * a) / 3) * 0.321;
      f.beam(iron, [0.896, 1.542 + p, q], [0.897, 1.542 - p, -q], 0.037, 0.031);
    }
    roof(f, 0, y, 0, 1.876, 1.659, 0.955, roofing);
    lamp(f, -1.28, -1.23, 1.637);
    for (let j = 0; j < l; j++) cask(f, 0.761 + j * 0.288, 1.059, 0.148, 0.073);
    if (l >= 2) flag(f, 0.617, y + 0.929, 0, 1.146, B.colors[t.c]);
  }

  function linenCanopy(f, x, y, z, w, drop, reach, n, cloth) {
    // Rounded ribs and scalloped serge. The front hem overhangs the counter.
    const hem = y - drop;
    for (let j = 0; j < n; j++) {
      const tint = j % 2 ? linen : cloth,
        u = x - w * 0.5 + (j * w) / n,
        v = u + w / n;
      let py = y,
        pz = z;
      for (let k = 1; k <= 4; k++) {
        const fy = y - drop * (k / 4) ** 1.8,
          fz = z + (reach * k) / 4;
        f.face(tint, [
          [u, py, pz],
          [u, fy, fz],
          [v, fy, fz],
          [v, py, pz],
        ]);
        py = fy;
        pz = fz;
      }
      const a = z + reach;
      f.face(tint, [
        [u, hem - 0.112, a],
        [v, hem - 0.112, a],
        [v, hem, a],
        [u, hem, a],
      ]);
      f.face(tint, [
        [u, hem - 0.109, a],
        [(u + v) * 0.5, hem - 0.219, a + 0.02],
        [v, hem - 0.109, a],
      ]);
      f.beam(trim, [u, hem - 0.113, a + 0.012], [(u + v) * 0.5, hem - 0.219, a + 0.029], 0.022);
      f.beam(trim, [(u + v) * 0.5, hem - 0.219, a + 0.029], [v, hem - 0.113, a + 0.012], 0.022);
    }
    for (const d of both) {
      const a = x + d * (w * 0.5 - 0.039);
      f.beam(post, [a, y - 0.881, z], [a, hem - 0.028, z + reach - 0.056], 0.049);
      f.beam(oak, [a, y - 0.031, z], [a, hem - 0.041, z + reach - 0.029], 0.052);
    }
    f.box(char, x, y - 0.014, z, w + 0.131, 0.078, 0.102);
  }
  function wheel(f, x, y, z, r, axle = true) {
    f.hoop(iron, x, y, z, r, 0.033, 0, axle ? pi / 2 : 0, 0, 14);
    f.hoop(pine, x, y, z, r - 0.044, 0.036, 0, axle ? pi / 2 : 0, 0, 14);
    for (let i = 0; i < 4; i++) {
      const u = Math.sin((pi * i) / 4) * r,
        v = Math.cos((pi * i) / 4) * r;
      f.beam(
        oak,
        [x - (axle ? 0 : u), y - v, z - (axle ? u : 0)],
        [x + (axle ? 0 : u), y + v, z + (axle ? u : 0)],
        0.044,
      );
    }
    f.rod(bronze, x, y, z, 0.132, 0.184, 0.132, axle ? 0 : pi / 2, 0, axle ? pi / 2 : 0);
  }
  function jar(f, x, y, z, scale = 1, color = red) {
    const r = scale * 0.228;
    f.turn(
      color,
      x,
      y,
      z,
      [
        [0, r * 0.648],
        [r * 0.674, r],
        [r * 1.523, r * 0.998],
        [r * 2.07, r * 0.471],
        [r * 2.29, r * 0.464],
        [r * 2.4, r * 0.602],
      ],
      1,
      10,
    );
    f.rod(dark, x, y + r * 2.32, z, r * 0.95, r * 0.034, r * 0.95);
    for (const h of [0.81, 0.989, 1.311])
      f.rod(h === 0.989 ? zinc : linen, x, y + h * r, z, 2.047 * r, 0.085 * r, r * 2.042);
    for (const u of both)
      f.hoop(color, x + u * r * 0.853, y + r * 1.896, z, r * 0.435, r * 0.088, 0, 0, 0, 8);
  }
  function goods(f, x, y, z, kind) {
    const palette = [0xb93724, 0x749e41, 0xec9e23, 0xc5acbf];
    f.box(pine, x, y, z, 0.564, 0.147, 0.442);
    f.box(post, x, y + 0.077, z, 0.513, 0.032, 0.414);
    for (const d of both) f.box(oak, x, y + 0.051, z + d * 0.222, 0.598, 0.142, 0.049);
    for (let j = 0; j < 8; j++)
      f.rock(
        palette[kind],
        x + 0.164 * ((j % 3) - 1) + (j >= 6 ? 0.08 : 0),
        y + (j >= 6 ? 0.275 : 0.167),
        z + (j < 3 ? -0.081 : j >= 6 ? 0 : 0.087),
        0.184,
        0.18,
        0.156,
        j * 0.8,
      );
  }
  function market(f, t) {
    const cloth = B.colors[t.c],
      l = t.l;
    const h = 2.329 + l * 0.103;
    f.box(ashlar, 0, 0.252, -0.149, 2.61, 0.393, 1.743);
    for (const a of both) {
      for (const d of both) {
        const x = a * 1.192,
          z = d * 0.757 - 0.125;
        f.box(post, x, h * 0.5, z, 0.105, h - 0.022, 0.127);
        for (const v of [0.394, h - 0.309]) f.box(bronze, x, v, z, 0.173, 0.138, 0.169);
        f.beam(pine, [x, h - 0.631, z], [x - a * 0.518, h - 0.051, z], 0.095);
      }
      f.box(oak, a * 1.187, h - 0.048, -0.141, 0.096, 0.129, 1.717);
      f.box(post, 0, h - 0.09, a * 0.757 - 0.125, 2.545, 0.142, 0.087);
    }
    f.box(oak, 0, 0.547, 0.651, 2.523, 0.653, 0.418);
    f.box(pine, 0, 0.873, 0.693, 2.656, 0.086, 0.692);
    f.box(oak, 0, 0.621, -0.735, 2.435, 0.447, 0.36);
    for (let j = 0; j < 4; j++) {
      goods(f, (j - 1.5) * 0.633, 0.99, 0.723, j);
      jar(f, (j - 1.5) * 0.522, 0.865, -0.755, 0.86 + (j % 2) * 0.17, j % 2 ? cream : water);
    }
    linenCanopy(f, 0, h + 0.468, -0.972, 2.939, 0.674, 2.204, 9, cloth);
    f.box(oak, 0, h + 0.443, -0.965, 3.029, 0.077, 0.157);
    for (const a of both) f.box(post, a * 1.193, h + 0.184, -0.878, 0.114, 0.583, 0.123);
    crate(f, -1.256, 1.241, 0.453, 0.071);
    f.box(cloth, 0.334, 0.695, 0.904, 1.097, 0.403, 0.031);
    f.box(trim, 0.334, 0.519, 0.927, 1.126, 0.044, 0.031);
    if (l > 1) {
      wheel(f, 0.991, 0.422, 1.32, 0.361, false);
      cask(f, 1.328, -1.241, 0.235, 0.079);
      lamp(f, -1.393, -1.304, 2.441);
    }
    if (l > 2) flag(f, 0.814, h + 0.478, -0.943, 1.16, cloth);
  }
  function fountain(f, x, z, r, y = 0.03) {
    f.turn(
      ashlar,
      x,
      y,
      z,
      [
        [0, r],
        [0.201, r * 0.895],
        [0.251, r * 0.939],
        [0.317, r * 0.937],
        [0.315, r * 0.801],
        [0.169, r * 0.702],
      ],
      1,
      12,
    );
    f.rod(water, x, y + 0.24, z, 1.532 * r, 0.036, 1.532 * r);
    f.turn(
      cut,
      x,
      y,
      z,
      [
        [0.21, 0.22],
        [0.34, 0.177],
        [0.57, 0.083],
        [0.693, 0.108],
        [0.71, 0.286],
        [0.838, 0.323],
        [0.86, 0.27],
      ],
      1,
      10,
    );
    f.rod(water, x, y + 0.817, z, 0.564, 0.024, 0.564);
    f.rock(bronze, x, y + 0.882, z, 0.179, 0.254, 0.183);
    for (let j = 0; j < 6; j++) {
      const a = (j * pi) / 3,
        u = Math.cos(a),
        v = Math.sin(a);
      f.sweep(
        0x95d9d1,
        [
          [x + 0.271 * u, y + 0.833, z + 0.271 * v, 0.023],
          [x + 0.362 * u, y + 0.773, z + 0.362 * v, 0.019],
          [x + r * 0.653 * u, y + 0.27, z + r * 0.653 * v, 0.015],
        ],
        4,
      );
    }
  }
  function arbor(f, x, z, h, season, rand) {
    f.rod(oak, x, h * 0.334, z, 0.128, 0.711 * h, 0.128);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.395,
        r = h * (j === 4 ? 0 : 0.196),
        u = r * Math.sin(a),
        v = r * Math.cos(a);
      f.beam(char, [x, h * 0.351, z], [x + u, 0.775 * h, z + v], 0.079);
      f.beam(oak, [x + u * 0.74, 0.629 * h, z + v * 0.74], [x + u * 1.276, h * 0.843, z + v * 1.276], 0.043);
      for (let k = 0; k < 4; k++) {
        const color = [0xffede7, 0xd1e7bb, 0xff8b40, 0x9bacc9][season];
        frond(
          f,
          season === 0 && j !== 2 ? 1 : 0,
          x + u * 0.955,
          h * (j === 4 ? 0.706 : 0.438 + rand() * 0.147),
          z + v * 0.947,
          h * 0.573,
          h * (season === 3 ? 0.299 : 0.544),
          a + k * pi * 0.5,
          0.35 + rand() * 0.491,
          color,
        );
      }
    }
  }
  function garden(f, t, season) {
    const rand = random(9876 + t.at);
    const color = season === 3 ? 0xa9bbe9 : 0xffffff;
    fountain(f, 0.093, 0.058, 0.93);
    for (const d of both) {
      slab(f, patch(4), d * 1.264, 0.024, 0.055, 0.957, 0.704);
      slab(f, patch(4), 0.093, 0.026, d * 1.262, 0.756, 0.939);
      for (const sign of both) {
        f.box(ashlar, d * 1.408, 0.092, sign * 1.091, 0.48, 0.164, 1.152);
        f.box(cut, d * 0.863, 0.114, sign * 1.482, 0.648, 0.169, 0.384);
        for (let j = 0; j < 4; j++) {
          const x = d * (j === 3 ? 0.746 : 1.421),
            z = sign * (j === 3 ? 1.493 : 0.704 + 0.38 * j);
          for (let k = 0; k < 4; k++)
            frond(
              f,
              season === 3 ? 0 : j % 2 ? 2 : 0,
              x,
              0.14,
              z,
              0.634,
              0.662,
              k * pi * 0.5 + j * 0.791,
              0.477,
              color,
            );
        }
      }
    }
    arbor(f, -1.035, -0.805, 2.106, season, rand);
    arbor(f, 1.002, -1.025, 1.73, season, rand);
    for (const d of both) {
      f.box(pine, d * 0.954, 0.388, 1.086, 0.633, 0.077, 0.247);
      for (const s of both) f.box(iron, d * 0.954 + s * 0.251, 0.211, 1.084, 0.048, 0.347, 0.16);
    }
    lamp(f, -1.451, 1.506, 1.786);
  }
  function bell(f, x, y, z, r) {
    f.turn(
      bronze,
      x,
      y,
      z,
      [
        [0, r],
        [r * 0.18, r * 1.05],
        [r * 0.496, r * 0.781],
        [r * 1.46, r * 0.613],
        [1.72 * r, 0.291 * r],
        [r * 1.7, 0],
      ],
      1,
      16,
    );
    f.hoop(trim, x, y + 0.173 * r, z, 0.992 * r, 0.059 * r, pi / 2);
    f.rod(iron, x, y + 1.173 * r, z, 0.254 * r, 2.66 * r, 0.253 * r);
    f.rock(bronze, x, y - 0.161 * r, z, 0.627 * r, 0.627 * r, 0.627 * r);
  }
  function watchtower(f, t) {
    const h = 3.27 + 0.873 * t.l,
      cloth = B.colors[t.c];
    f.box(block, 0, 0.411, 0, 2.244, 0.674, 2.298);
    f.box(ashlar, 0, h * 0.504, 0, 1.921, h - 0.176, 1.914);
    door(f, 0, 0.958, 1.414);
    for (let j = 0; j < 4; j++) {
      const face = new Form();
      for (let i = 0; i < t.l + 1; i++) {
        const y = 2.129 + 0.904 * i;
        const x = i % 2 ? -0.276 : 0.271;
        face.box(cut, x, y, 0.021, 0.331, 0.615, 0.111);
        face.box(char, x, y, 0.076, 0.191, 0.554, 0.047);
        face.box(glass, x, y, 0.103, 0.121, 0.48, 0.032);
        face.box(block, x, y - 0.339, 0.055, 0.384, 0.085, 0.148);
        if (!j && i === 0) continue;
        face.box(block, (i % 2 ? 1 : -1) * 0.813, y + 0.071, 0.009, 0.331, 0.278, 0.087);
      }
      for (const d of both) {
        face.box(post, d * 0.878, h * 0.542, 0.022, 0.123, h * 0.886, 0.134);
        face.beam(oak, [d * 0.791, h - 0.9, 0.025], [d * 1.248, h - 0.124, 0.301], 0.183);
      }
      face.box(oak, 0, h - 0.045, 0.369, 2.659, 0.15, 0.134);
      const s = new Form();
      append(s, face, 0, 0, 0.963);
      append(f, s, 0, 0, 0, j);
      const top = new Form();
      fence(top, -1.255, 1.281, 1.255, 1.281, 5, 0.773);
      top.box(cloth, 0, 0.397, 1.343, 0.886, 0.731, 0.044);
      top.rock(trim, 0, 0.408, 1.388, 0.421, 0.514, 0.055);
      top.rock(crimson, 0, 0.42, 1.415, 0.228, 0.351, 0.044);
      append(f, top, 0, h, 0, j);
    }
    f.box(oak, 0, h, 0, 2.711, 0.223, 2.713);
    for (const x of both)
      for (const z of both) {
        f.box(post, x * 0.919, h + 0.853, z * 0.911, 0.163, 1.863, 0.155);
        f.beam(pine, [x * 0.922, h + 1.118, z * 0.917], [x * 0.339, h + 1.65, z * 0.917], 0.09);
      }
    f.box(oak, 0, h + 1.689, 0, 2.232, 0.227, 0.206);
    bell(f, 0, h + 0.758, 0, 0.439);
    f.turn(
      slates[t.c],
      0,
      h + 1.692,
      0,
      [
        [0, 2.026],
        [0.236, 1.659],
        [1.66, 0.232],
        [1.973, 0.057],
      ],
      1,
      4,
      0,
      pi * 0.25,
    );
    f.turn(
      bronze,
      0,
      h + 1.639,
      0,
      [
        [0, 2.04],
        [0.112, 2.06],
        [0.154, 1.986],
      ],
      1,
      4,
      0,
      pi * 0.25,
    );
    flag(f, 0, h + 3.504, 0, 1.469, cloth);
    cask(f, 1.223, 1.226, 0.275, 0.078);
    f.hoop(iron, -1.274, 0.574, 1.278, 0.417, 0.066, 0, 0, 0.3);
    f.hoop(pine, -1.274, 0.574, 1.22, 0.397, 0.059);
    return h;
  }
  const rotorAt = { x: -1.388, y: 3.282, z: 0.182 };
  function rotor() {
    const f = new Form();
    f.rod(post, 0, 0, 0, 0.477, 0.28, 0.477, pi / 2);
    f.rod(bronze, 0, 0, 0.15, 0.278, 0.124, 0.278, pi / 2);
    f.rock(trim, 0, 0, 0.206, 0.187, 0.177, 0.146);
    for (let k = 0; k < 4; k++) {
      const a = k * pi * 0.5;
      const pt = (x, y, z) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
      f.beam(post, pt(0, 0.083, 0.022), pt(0, 2.367, 0.022), 0.091, 0.076);
      f.beam(pine, pt(0.24, 0.606, 0), pt(0.497, 2.313, 0), 0.061, 0.054);
      for (let j = 0; j < 5; j++) {
        const r = 0.615 + j * 0.334,
          w = 0.242 + 0.047 * j;
        f.beam(oak, pt(-0.059, r, 0.033), pt(w + 0.055, r, 0.033), 0.045, 0.047);
        f.face(j === 4 ? crimson : linen, [
          pt(0.028, r, -0.011),
          pt(w, r, -0.049),
          pt(w + 0.045, r + 0.337, -0.049),
          pt(0.028, r + 0.334, -0.011),
        ]);
      }
      f.beam(post, pt(-0.044, 2.29, 0.036), pt(0.553, 2.29, 0.036), 0.062, 0.047);
    }
    return f.bake();
  }
  function field(f, t, season) {
    const rand = random(t.at * 987 + 173);
    const crop = [0x91bf52, 0xe7d963, 0xf0b751, 0xa29d89][season],
      m = B.colors[t.c];
    const soil = patch(season === 3 ? 3 : 5, season === 3 ? 0xd8dbeb : crop);
    for (const a of both)
      for (const d of both) {
        slab(f, a === -1 && d === -1 ? patch(1) : soil, a * 1.752, 0.043, d * 1.746, 3.503, 3.49);
      }
    for (const a of both) {
      fence(f, -3.488, 3.489 * a, 3.468, 3.489 * a, 7, 0.605);
      fence(f, 3.486 * a, -3.476, 3.481 * a, a === 1 ? 3.438 : 1.981, 6, 0.602);
    }
    // Give each furrow a sawtooth canopy. Seed heads have a separate
    // color and height so the stubble still reads in winter.
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * 0.516;
      const start = j < 7 ? 0.397 : -3.17;
      f.box(0x593c29, x, 0.051, (start + 3.215) * 0.5, 0.147, 0.087, 3.28 - start);
      for (let k = start; k < 3.08; k += 0.391) {
        const u = x + rand() * 0.175 - 0.064,
          z = k + rand() * 0.147;
        const h = [0.423, 0.577, 0.806, 0.134][season] * (0.716 + rand() * 0.435);
        const p = season === 3 ? 0xbdc4be : j % 3 ? crop : season === 0 ? 0x61803b : 0xc99742;
        if (season === 3) {
          for (const d of both)
            f.face(p, [
              [u - 0.159, 0.09, z + 0.058 * d],
              [u + 0.155, 0.09, z - 0.073 * d],
              [u + 0.231, h * 0.738, z - 0.098 * d],
              [u - 0.083, h, z + 0.115 * d],
            ]);
        } else {
          const tint = [0x91e66d, 0xffebba, 0xffdbac][season];
          for (let m = 0; m < 3; m++)
            frond(f, 3, u, 0.041, z, 0.699, h + 0.131, m * pi * 0.667 + j * 0.109, 0.277, tint);
        }
      }
    }
    for (let j = 0; j < t.l; j++) {
      const x = -3.095 + j * 0.473;
      f.turn(
        0xc19354,
        x,
        0.066,
        0.022,
        [
          [0, 0.229],
          [0.272, 0.179],
          [0.363, 0.182],
          [0.741, 0.252],
          [0.834, 0.137],
          [0.852, 0],
        ],
        1,
        8,
      );
      f.rod(post, x, 0.422, 0.022, 0.396, 0.087, 0.394);
    }
    const mill = new Form();
    mill.turn(
      cream,
      0,
      0,
      0,
      [
        [0.059, 1.054],
        [0.726, 1.116],
        [2.417, 0.864],
        [3.633, 0.829],
      ],
      1,
      12,
    );
    for (const y of [0.167, 0.654, 2.146, 3.507])
      mill.rod(y < 1 ? ashlar : post, 0, y, 0, y < 1 ? 2.293 : 1.892, 0.173, y < 1 ? 2.293 : 1.892);
    mill.turn(
      slates[t.c],
      0,
      3.523,
      0,
      [
        [0, 1.148],
        [0.328, 0.768],
        [0.936, 0.433],
        [1.233, 0.167],
        [1.314, 0],
      ],
      1,
      12,
    );
    for (let j = 0; j < 8; j++) {
      const a = (pi * j) / 4;
      mill.beam(
        post,
        [Math.cos(a) * 1.064, 1.041, Math.sin(a) * 1.064],
        [Math.cos(a) * 0.811, 3.507, Math.sin(a) * 0.811],
        0.068,
      );
    }
    door(mill, 0, 1.029, 1.34, false);
    for (const d of both) {
      const p = new Form();
      windowBox(p, 0, 2.763, 0.816, 0.449, 0.65, m);
      append(mill, p, 0, 0, 0, d);
    }
    mill.rod(iron, 0, rotorAt.y, 1.105, 0.169, 0.947, 0.169, pi / 2);
    if (t.l > 1) flag(mill, 0, 4.661, 0, 1.45, m);
    append(f, mill, rotorAt.x, 0, rotorAt.z - 1.532);
    if (t.l >= 3) {
      crate(f, -2.985, -2.299, 0.578, 0.061);
      crate(f, -2.903, -1.578, 0.572, 0.051);
      cask(f, -3.008, -2.905, 0.25, 0.042);
    }
  }
  function shop(f, t, x, w, levels = 1, sign = 0, windows = 1) {
    const cloth = B.colors[t.c],
      wood = sign === 0;
    const z = -0.342,
      d = 2.174,
      top = 1.966 + (levels - 1) * 1.254;
    const paint = wood ? cream : lime;
    f.box(block, x, 0.258, z, w + 0.144, 0.386, d + 0.133);
    f.box(wood ? oak : ashlar, x, 1.143, z, w, 1.513, d);
    const front = z + d * 0.5;
    door(f, x - (windows ? w * 0.225 : 0), front, 1.421, !wood);
    if (windows) windowBox(f, x + w * 0.226, 1.062, front, 0.639, 0.823, cloth);
    for (const s of both) {
      f.box(wood ? iron : post, x + s * w * 0.475, 1.163, front + 0.038, 0.168, 1.678, 0.194);
      const side = new Form();
      windowBox(side, 0, 1.048, 0, 0.582, 0.677, cloth, false);
      const rear = new Form();
      windowBox(rear, -s * 0.584, 1.071, d * 0.5, 0.462, 0.684, 0, true);
      append(f, rear, x, 0, z, 2);
      append(f, side, x + s * w * 0.5, 0, z, s);
      f.box(post, x + s * (w * 0.5 - 0.075), 1.143, z - d * 0.5, 0.163, 1.66, 0.163);
    }
    f.box(char, x, 1.912, z, w + 0.153, 0.172, d + 0.133);
    if (levels > 1) f.box(paint, x, top - 0.636, z, w + 0.119, 1.269, d + 0.116);
    if (levels > 1)
      for (let j = 0; j < 4; j++) {
        const piece = new Form();
        const len = (j % 2 ? d : w) + 0.126,
          count = Math.ceil(len / 1.681);
        upper(piece, paint, 0, 0, 0, len, 1.197, count);
        for (let p = 0; p < count; p++)
          windowBox(piece, len * ((p + 0.5) / count - 0.5), 0.608, 0.067, 0.572, 0.692, 0, p % 2 === 0);
        const a = j * pi * 0.5;
        append(f, piece, x + Math.sin(a) * (w * 0.5 + 0.059), 1.996, z + Math.cos(a) * (d * 0.5 + 0.059), j);
      }
    roof(f, x, top, z, w + 0.148, d + 0.086, 1.358, slates[t.c], Math.floor(w / 1.583), paint);
  }
  function furnace(f, x, z, s = 1, c = red) {
    const body = new Form();
    body.turn(
      c,
      0,
      0,
      0,
      [
        [0.059, 1.026],
        [0.821, 1.073],
        [1.262, 0.925],
        [1.692, 0.667],
        [1.843, 0.489],
        [1.996, 0.396],
      ],
      1,
      16,
    );
    body.turn(
      iron,
      0,
      0,
      0,
      [
        [0.752, 1.097],
        [0.816, 1.098],
        [0.838, 1.076],
      ],
      1,
      16,
    );
    body.turn(
      iron,
      0,
      0,
      0,
      [
        [1.35, 0.897],
        [1.425, 0.858],
      ],
      1,
      16,
    );
    body.rod(ashlar, 0, 0.208, 0, 2.133, 0.291, 2.149);
    body.box(char, 0, 0.686, 1.037, 1.186, 1.058, 0.221);
    body.box(ember, 0, 0.63, 1.162, 0.893, 0.543, 0.042);
    body.rod(lit(0xec6724), 0, 0.927, 1.152, 0.891, 0.073, 0.827, pi / 2);
    body.box(bright, 0, 0.516, 1.191, 0.646, 0.22, 0.04);
    body.box(block, 0, 0.161, 1.222, 1.486, 0.198, 0.731);
    for (const d of both) body.box(ashlar, d * 0.569, 0.602, 1.207, 0.196, 0.666, 0.223);
    arch(body, ashlar, 0, 0.915, 1.186, 0.565, 0.213, 0.243);
    for (let j = 0; j < 7; j++) {
      const u = (j - 3) * 0.137;
      body.box(iron, u, 0.704, 1.253, 0.041, 0.733, 0.046);
      body.rock(
        j % 2 ? bright : lit(0xfacc57),
        u,
        0.719 + 0.126 * Math.sin(j),
        1.207,
        0.124,
        0.25 + 0.14 * Math.cos(j),
        0.081,
      );
    }
    body.box(iron, 0, 1.01, 1.269, 0.967, 0.07, 0.057);
    slab(body, { material: Art.spill, tint: 0xff630f }, 0, 0.272, 1.411, 3.112, 2.271);
    append(f, body, x, 0, z, 0, s);
  }
  function timber(f, x, z, r, l, n) {
    for (let k = 0; k < n; k++)
      for (let j = 0; j < n - k; j++) {
        const u = x + (2 * j + 1 - (n - k)) * r;
        const y = 0.072 + r * (1 + k * 1.75);
        f.rod(post, u, y, z, 2 * r, l, 2 * r, pi / 2);
        f.rod(pine, u, y, z + l * 0.5, r * 1.697, 0.018, r * 1.697, pi / 2);
      }
  }
  function bakery(f, t) {
    shop(f, t, 0.948, 3.518, t.l > 1 ? 2 : 1, 1);
    for (let j = 0; j < t.l; j++) {
      const w = 0.418 + 0.081 * j;
      const x = j === 0 ? -1.991 : j === 1 ? -0.336 : 1.482;
      chimney(f, x, j ? 3.882 : 2.445, j ? -0.826 : -0.53, w, j ? 1.993 : 2.126);
    }
    furnace(f, -1.991, -0.529, 1.093, red);
    timber(f, -2.795, 1.263, 0.123, 0.633, 4);
    linenCanopy(f, 1.949, 1.964, 0.786, 1.981, 0.257, 0.742, 7, B.colors[t.c]);
    f.box(post, 1.984, 0.437, 1.269, 2.045, 0.757, 0.503);
    f.box(pine, 1.978, 0.822, 1.27, 2.182, 0.118, 0.622);
    for (let j = 0; j < 6; j++) {
      const x = 1.152 + 0.327 * j;
      f.orb(0xd08435, x, 0.986, 1.284, 0.286, 0.287, 0.492, -0.097, 0.206);
      for (const a of both)
        f.rock(0xffdb89, x + a * 0.027, 1.118, 1.277 + a * 0.074, 0.196, 0.031, 0.052, 0, 0.384);
    }
    cask(f, 3.123, -0.798, 0.272, 0.088);
    lamp(f, 3.194, 0.947, 2.241);
  }
  function fish(f, x, y, z, h, a = 0) {
    f.rock(zinc, x, y, z, h * 0.243, h, h * 0.226, 0, 0, a);
    const p = (k, v) => [
      x + h * (k * Math.sin(a) + v * Math.cos(a)),
      y + h * (v * Math.sin(a) - k * Math.cos(a)),
      z,
    ];
    f.face(zinc, [p(0.351, 0), p(0.686, 0.176), p(0.694, -0.17)]);
    f.rock(linen, ...p(-0.253, 0.019).slice(0, 2), z + 0.078, 0.032, 0.033, 0.031);
  }
  function fishery(f, t) {
    const cloth = B.colors[t.c];
    f.box(oak, 0, 0.157, 0, 6.794, 0.207, 3.147);
    for (let j = -10; j <= 10; j++) f.box(j % 3 ? pine : oak, j * 0.321, 0.29, 0, 0.311, 0.071, 3.146);
    shop(f, t, 1.126, 3.342, 1 + (t.l >= 3), 0);
    for (const s of both) {
      const x = -1.926 + s * 1.009;
      f.rod(post, x, 1.31, -0.106, 0.152, 2.516, 0.16);
      f.rod(iron, x, 2.428, -0.112, 0.19, 0.108, 0.19);
      f.beam(oak, [x, 0.296, -0.873], [x, 1.472, -0.114], 0.082);
      f.rock(trim, x, 2.637, -0.117, 0.169, 0.163, 0.169);
    }
    f.box(oak, -1.955, 2.262, -0.112, 2.459, 0.135, 0.13);
    for (let k = 0; k < 6; k++) {
      const x = -2.728 + 0.315 * k,
        l = 0.542 + Math.sin(k) * 0.204;
      f.box(linen, x, 2.075, -0.106, 0.019, 0.437, 0.021);
      fish(f, x, 1.812 - l * 0.273, -0.093, l, -0.137);
    }
    f.hoop(linen, -2.957, 0.995, -0.06, 0.516, 0.066, 0, 0.313);
    f.hoop(crimson, -2.957, 0.998, -0.063, 0.395, 0.064, 0, 0.313);
    for (let j = 0; j < 3; j++) {
      crate(f, -2.855 + 0.612 * j, 1.153, 0.538, 0.33);
      fish(f, -2.862 + 0.612 * j, 0.962, 1.159, 0.436, 1.198);
      cask(f, -1.359 + j * 0.457, -0.947, 0.204, 0.34);
    }
    f.sweep(
      0x9c7546,
      [
        [-2.983, 2.391, -0.158, 0.027],
        [-2.295, 1.429, -0.882, 0.025],
        [-1.554, 1.48, -1.199, 0.028],
        [-0.848, 2.518, -0.169, 0.026],
      ],
      5,
    );
    flag(f, -2.94, 2.571, -0.118, 1.283, cloth);
    if (t.l >= 2) {
      lamp(f, 3.147, 1.377, 2.526);
      linenCanopy(f, 1.791, 1.995, 0.743, 2.194, 0.356, 0.754, 7, cloth);
      f.box(oak, 1.839, 0.646, 1.16, 1.953, 0.648, 0.442);
      for (let j = 0; j < 7; j++) fish(f, 1.038 + 0.263 * j, 1.046, 1.171, 0.376, 0.428);
    }
  }
  function frond(f, i, x, y, z, w, h, a, tilt, tint = 0xffffff) {
    const dx = 0.5 * w * Math.sin(a),
      dz = 0.5 * w * Math.cos(a),
      sx = h * tilt * Math.cos(a),
      sz = -h * tilt * Math.sin(a);
    f.face(
      { material: Art.orchard, cell: i, tint },
      [
        [x - dx, y, z - dz],
        [x + dx, y, z + dz],
        [x + dx + sx, y + h, z + dz + sz],
        [x - dx + sx, y + h, z - dz + sz],
      ],
      undefined,
      [0.663, 0.73, 1, 0.89],
    );
  }
  function tailor(f, t) {
    const cloth = B.colors[t.c];
    shop(f, t, -1.05, 3.586, 1 + (t.l > 1), 1);
    linenCanopy(f, 1.854, 2.488, -1.226, 2.998, 0.673, 2.358, 7, cloth);
    for (const d of both) {
      const x = 1.915 + d * 1.286;
      f.box(post, x, 1.301, -1.245, 0.132, 2.582, 0.118);
      f.box(oak, x, 0.938, 1.057, 0.119, 1.817, 0.116);
      f.beam(oak, [x, 0.656, 1.043], [x, 1.797, 0.314], 0.065);
    }
    f.box(post, 1.973, 0.436, 0.921, 2.536, 0.721, 0.638);
    f.box(pine, 1.973, 0.817, 0.912, 2.714, 0.078, 0.786);
    for (let j = 0; j < 6; j++) {
      const x = 0.986 + j * 0.391;
      const ink = B.colors[(t.c + j) % 6];
      f.rod(ink, x, 0.993, 0.952, 0.322, 0.523, 0.33, pi / 2);
      f.rod(linen, x, 0.993, 1.221, 0.082, 0.047, 0.091, pi / 2);
      f.box(ink, x, 0.641, 1.345, 0.341, 0.655, 0.06);
      f.box(trim, x, 0.412, 1.381, 0.318, 0.039, 0.014);
      for (const d of both) f.box(linen, x + d * 0.132, 0.623, 1.387, 0.025, 0.551, 0.029);
    }
    // Warp beam at the back and a finished garment on a dress stand.
    f.rod(oak, 1.932, 1.749, -0.886, 0.153, 2.24, 0.15, 0, 0, pi / 2);
    for (let j = 0; j < 3; j++) {
      const x = 1.255 + j * 0.669;
      f.box(j % 2 ? cloth : linen, x, 1.173, -0.804, 0.612, 1.14, 0.033);
      f.box(trim, x, 0.75, -0.773, 0.591, 0.048, 0.022);
    }
    f.rod(bronze, -2.937, 0.698, 1.092, 0.077, 1.261, 0.077);
    f.rod(oak, -2.937, 0.138, 1.092, 0.591, 0.116, 0.586);
    f.turn(
      cloth,
      -2.937,
      0,
      1.092,
      [
        [0.229, 0.426],
        [0.547, 0.282],
        [0.975, 0.185],
        [1.349, 0.321],
        [1.469, 0.112],
      ],
      0.864,
      10,
    );
    f.rod(trim, -2.937, 0.905, 1.092, 0.461, 0.094, 0.407);
    f.rock(linen, -2.937, 1.509, 1.092, 0.286, 0.421, 0.235);
    if (t.l > 1) flag(f, -1.791, 4.53, -0.347, 1.348, cloth);
    if (t.l >= 3) lamp(f, -0.037, 1.376, 2.471);
  }
  function ceramics(f, t) {
    const cloth = B.colors[t.c];
    shop(f, t, -1.271, 3.221, 1, 1);
    furnace(f, 1.691, -0.39, 1.025, tile(1, 0xc3846d));
    f.turn(
      red,
      1.691,
      1.629,
      -0.411,
      [
        [0, 0.663],
        [0.849, 0.501],
        [2.503, 0.369],
        [2.752, 0.389],
      ],
      1,
      12,
    );
    for (const y of [2.399, 3.721, 4.169, 4.419])
      f.rod(y < 4 ? iron : ashlar, 1.691, y, -0.411, y < 3 ? 1.071 : 0.941, 0.165, y < 3 ? 1.071 : 0.947);
    f.rod(dark, 1.691, 4.509, -0.411, 0.687, 0.036, 0.686);
    if (t.l >= 2) chimney(f, -2.062, 3.082, -0.809, 0.547, 2.974);
    if (t.l === 3) chimney(f, -0.905, 3.148, -0.786, 0.415, 2.713);
    timber(f, 3.006, 0.094, 0.132, 1.516, 4);
    f.box(post, -0.31, 0.326, 1.302, 2.003, 0.491, 0.531);
    f.box(pine, -0.31, 0.599, 1.333, 2.071, 0.083, 0.564);
    for (let j = 0; j < 4; j++)
      jar(f, -1.052 + j * 0.501, 0.617, 1.34, 0.874 + (j % 2) * 0.186, [zinc, cloth, cream, water][j]);
    for (let j = 0; j <= 1; j++) jar(f, 2.267 + j * 0.726, 0.084, 1.17, 1.266 - j * 0.17, j ? cream : cloth);
    jar(f, -2.942, 0.084, 1.125, 1.594, water);
    for (const d of both) f.box(oak, -0.373 + d * 0.986, 0.662, 1.052, 0.078, 1.396, 0.094);
    linenCanopy(f, -0.317, 1.504, 0.816, 2.194, 0.211, 0.707, 7, cloth);
  }
  function dial(f, x, y, z, r) {
    f.rod(post, x, y, z, r * 2.26, 0.174, r * 2.208, pi / 2);
    f.rod(linen, x, y, z + 0.106, r * 1.909, 0.084, r * 1.878, pi / 2);
    f.hoop(bronze, x, y, z + 0.138, r, 0.062);
    for (let j = 0; j < 12; j++) {
      const a = (j * pi) / 6,
        s = Math.sin(a),
        c = Math.cos(a);
      f.box(char, x + s * 0.814 * r, y + c * 0.811 * r, z + 0.153, 0.05, 0.168 * r, 0.042, 0, 0, -a);
    }
    f.beam(iron, [x, y, z + 0.181], [x - 0.51 * r, y + 0.426 * r, z + 0.186], 0.054);
    f.beam(post, [x, y, z + 0.183], [x + 0.289 * r, y + 0.635 * r, z + 0.185], 0.04);
    f.rock(bronze, x, y, z + 0.207, 0.096, 0.094, 0.088);
  }
  function study(f, t) {
    const cloth = B.colors[t.c];
    for (const d of both) {
      const x = 2.107 * d;
      f.box(ashlar, x, 1.322, -0.23, 2.094, 2.557, 2.266);
      f.box(cut, x, 0.274, -0.23, 2.119, 0.343, 2.367);
      roof(f, x, 2.568, -0.23, 2.118, 2.348, 1.121, slates[t.c], 1);
      for (let j = 0; j < 2; j++) {
        const front = new Form();
        for (const s of both) {
          const a = s * 0.501;
          windowBox(front, a, 1.358, 0, 0.519, 1.045, 0, true);
          front.rod(glass, a, 1.979, 0.012, 0.537, 0.041, 0.436, pi / 2);
          front.box(post, a, 1.913, 0.042, 0.044, 0.469, 0.033);
          arch(front, block, a, 1.972, 0.05, 0.341, 0.104, 0.117);
        }
        append(f, front, x, 0, j ? -1.328 : 0.916, j * 2);
      }
      const side = new Form();
      side.box(oak, 0, 1.289, 0, 0.854, 1.295, 0.072);
      side.box(cloth, 0, 1.286, 0.042, 0.71, 1.159, 0.042);
      side.box(trim, 0, 0.81, 0.073, 0.651, 0.042, 0.041);
      side.rock(linen, 0, 1.363, 0.079, 0.411, 0.611, 0.048);
      append(f, side, 3.141 * d, 0, -0.181, d);
      f.box(red, d * 2.986, 1.454, 0.976, 0.237, 2.577, 0.258);
    }
    const h = 3.476 + t.l * 0.447;
    f.box(lime, 0, h * 0.5, -0.012, 2.174, h, 2.596);
    for (const d of both) {
      f.box(ashlar, d * 0.962, h * 0.491, 1.326, 0.222, h - 0.111, 0.218);
      f.box(ashlar, d * 0.93, h * 0.5, -1.229, 0.267, h, 0.228);
    }
    door(f, 0, 1.281, 1.744);
    dial(f, 0, h - 0.835, 1.281, 0.614);
    f.box(block, 0, h + 0.047, -0.003, 2.386, 0.227, 2.836);
    f.turn(
      slates[t.c],
      0,
      h + 0.142,
      -0.011,
      [
        [0, 1.718],
        [0.338, 1.41],
        [1.072, 0.773],
      ],
      1.183,
      4,
      0,
      pi * 0.25,
    );
    f.rod(ashlar, 0, h + 1.203, -0.011, 1.249, 0.232, 1.292);
    for (const x of both)
      for (const z of both) f.box(post, x * 0.341, h + 1.727, z * 0.343, 0.091, 0.827, 0.092);
    bell(f, 0, h + 1.497, -0.01, 0.217);
    f.turn(
      zinc,
      0,
      h + 2.151,
      -0.009,
      [
        [0, 0.812],
        [0.47, 0.339],
        [1.209, 0.036],
      ],
      1,
      8,
    );
    f.rock(trim, 0, h + 3.336, -0.009, 0.233, 0.278, 0.219);
    flag(f, 0, h + 3.383, -0.012, 1.057, cloth);
    for (const s of both) {
      lamp(f, s * 2.94, 1.338, 2.146);
      for (let i = 0; i < 3; i++) frond(f, 2, s * 1.681, 0.097, 1.234, 0.994, 0.813, i * pi * 0.666, 0.45);
    }
  }
  function dome(f, x, y, z, r, h, paint, ribs = 10) {
    const profile = [
      [0, 0.982],
      [0.031, 1],
      [0.277, 0.967],
      [0.562, 0.84],
      [0.773, 0.63],
      [0.91, 0.369],
      [0.985, 0.157],
      [1, 0.011],
    ];
    f.turn(
      paint,
      x,
      y,
      z,
      profile.map(([u, v]) => [u * h, v * r]),
      1,
      ribs * 2,
    );
    f.rod(bronze, x, y + 0.016, z, r * 2.081, 0.162, 2.079 * r);
    for (let j = 0; j < ribs; j++) {
      const a = (j * tau) / ribs;
      f.sweep(
        bronze,
        profile
          .slice(0, -1)
          .map(([u, v]) => [x + Math.sin(a) * v * r, y + u * h, z + Math.cos(a) * v * r, 0.035 + 0.008 * r]),
        5,
      );
    }
    f.rod(trim, x, y + h, z, r * 0.304, 0.109, r * 0.311);
    f.rock(trim, x, y + h + 0.176, z, 0.187, 0.265, 0.196);
  }
  function pillar(f, x, z, y, h, r = 0.159) {
    f.turn(
      cream,
      x,
      y,
      z,
      [
        [0.03, r * 1.366],
        [0.2, r * 1.368],
        [0.37, r],
        [0.937 * h, r * 0.804],
        [h - 0.056, r * 1.403],
      ],
      1,
      10,
    );
    for (const d of [0, 1]) {
      f.box(cut, x, y + 0.09 + (h - 0.18) * d, z, r * 3.054, 0.18, r * 3.078);
      f.rod(bronze, x, y + 0.225 + (h - 0.45) * d, z, r * 2.489, 0.072, r * 2.493);
    }
  }
  function arcade(f, x, z, y, w, h, n = 3) {
    const dx = w / n,
      r = dx * 0.418;
    for (let j = 0; j <= n; j++) pillar(f, x - w * 0.5 + dx * j, z, y, h - r, 0.151);
    f.box(cut, x, y + h, z, w + 0.533, 0.175, 0.47);
    f.box(zinc, x, y + h + 0.096, z, w + 0.529, 0.091, 0.507);
    for (let j = 0; j < n; j++) {
      arch(f, ashlar, x - w * 0.5 + dx * (j + 0.5), y + h - r, z, r + 0.047, 0.229, 0.352);
      f.box(trim, x - w * 0.5 + dx * (j + 0.5), y + h - 0.041, z, 0.169, 0.24, 0.373);
    }
  }
  function bath(f, t, season) {
    const tint = B.colors[t.c];
    const copper = [alloy(0xbc7642), alloy(0x418e82), zinc, alloy(0x755975), bronze, alloy(0x4d7958)][t.c];
    const drum = 2.95 + t.l * 0.358;
    // A colonnade shields a sunken pool from the sea breeze.
    f.box(ashlar, 0, 1.536, -1.748, 5.973, 2.934, 3.134);
    f.box(cut, 0, 2.993, -1.747, 6.188, 0.229, 3.351);
    f.box(cream, 0, 1.018, -0.121, 4.199, 1.924, 0.295);
    f.rod(lime, 0, drum * 0.5, -1.316, 3.669, drum, 3.661);
    f.rod(cut, 0, drum, -1.316, 3.892, 0.218, 3.897);
    dome(f, 0, drum + 0.096, -1.316, 1.817, 1.718, copper);
    for (const d of both) {
      f.box(cream, 2.52 * d, 1.339, 0.586, 1.571, 2.549, 4.99);
      const side = new Form();
      for (let j = 0; j < 4; j++) windowBox(side, (j - 1.5) * 1.141, 1.418, 0, 0.492, 0.914);
      append(f, side, 3.3 * d, 0, 0.58, d);
      door(f, 2.514 * d, 3.071, 1.522);
      f.box(ashlar, 2.52 * d, 2.639, 0.566, 1.775, 0.156, 5.214);
      f.box(zinc, 2.52 * d, 2.779, 0.583, 1.831, 0.139, 5.251);
      for (const k of [-1, 1]) dome(f, 2.52 * d, 2.864, 1.211 + k * 0.927, 0.746, 0.925, copper, 6);
      chimney(f, 2.383 * d, 3.52, -2.546, 0.434, 1.652);
      f.box(tint, 2.507 * d, 2.174, 3.107, 0.814, 0.687, 0.082);
      f.rock(trim, 2.507 * d, 2.166, 3.182, 0.352, 0.403, 0.039);
      for (let j = 0; j < 4; j++)
        frond(f, season === 3 ? 0 : 2, 1.568 * d, 0.099, 2.815, 0.618, 0.602, pi * j * 0.5, 0.351);
    }
    for (let j = -1; j <= 1; j++)
      windowBox(f, j * 1.116, 1.46, 0.21 + 0.292 * (1 - Math.abs(j)), 0.58, 1.073);
    arcade(f, 0, 0.953, 0.079, 3.395, 2.132, 3);
    for (let j = 0; j < 2; j++) {
      f.box(j === 0 ? cut : ashlar, 0, 0.131 + j * 0.102, 2.232, 3.168 - j * 0.225, 0.174, 1.739 - j * 0.166);
    }
    f.box(water, 0, 0.338, 2.232, 2.704, 0.041, 1.186);
    for (let k = -2; k <= 2; k++)
      for (const d of both) {
        f.box(k % 2 ? zinc : cream, k * 0.525, 0.357, 2.232 + d * 0.538, 0.511, 0.034, 0.087);
      }
    for (const d of both) lamp(f, d * 1.797, 3.05, 2.332);
  }
  function crane(f, x, z, degrees, cloth, s = 1) {
    const a = new Form();
    a.rod(block, 0, 0.305, 0, 1.438, 0.506, 1.421);
    a.rod(iron, 0, 0.577, 0, 1.311, 0.157, 1.311);
    a.box(post, 0, 2.34, 0, 0.333, 3.414, 0.325);
    for (const j of [1.021, 2.757, 3.954]) a.box(iron, 0, j, 0, 0.379, 0.137, 0.397);
    for (const d of both) {
      const v = d * 0.249;
      a.beam(oak, [-0.751, 1.622, v], [2.814, 3.589, v], 0.162);
      a.beam(pine, [0, 0.607, v * 0.672], [1.865, 2.986, v], 0.143);
      a.beam(oak, [-0.847, 1.758, v], [0.008, 4.031, v * 0.545], 0.092);
      a.beam(post, [0, 4.017, v * 0.5], [2.811, 3.603, v], 0.089);
      a.beam(linen, [2.799, 3.519, v], [2.799, 1.734, d * 0.044], 0.028);
      a.beam(linen, [2.798, 1.734, 0.003], [2.798 + d * 0.363, 1.443, 0.01], 0.029);
      a.beam(iron, [2.758, 3.515, v], [2.819, 3.673, v], 0.081);
    }
    wheel(a, -0.592, 1.997, 0.319, 0.521, false);
    a.rod(bronze, 2.794, 3.563, 0.009, 0.303, 0.536, 0.317, pi / 2);
    a.rod(post, -0.589, 2.012, 0, 0.226, 0.852, 0.222, pi / 2);
    a.box(iron, -0.586, 1.44, 0, 0.443, 0.577, 0.486);
    crate(a, 2.783, 0, 0.739, 0.706);
    flag(a, 0, 4.041, 0, 1.087, cloth);
    append(f, a, x, 0.084, z, degrees / 90, s);
  }
  function shipframe(f, x, z, stage, cloth) {
    const vessel = new Form();
    // Each section rises from the keel to a cranked gunwale. At each
    // quarter of the order the entire yard visibly gains a new deck.
    const frame = [
      [-3.85, 0.062, 2.263],
      [-3.251, 0.691, 2.007],
      [-2.312, 1.03, 1.795],
      [-1.37, 1.236, 1.674],
      [-0.444, 1.263, 1.602],
      [0.527, 1.271, 1.627],
      [1.375, 1.228, 1.689],
      [2.233, 1.051, 1.826],
      [3.09, 0.988, 2.115],
    ];
    const keel = 0.321;
    const cross = ([u, r, h], d, k) => [u, keel + (h - keel) * k, d * r * (k * 0.591 + Math.sqrt(k) * 0.409)];
    for (const d of both) {
      for (let i = 0; i < frame.length; i++) {
        const q = frame[i];
        vessel.sweep(
          oak,
          Array.from({ length: 5 }, (_, j) => [...cross(q, d, j * 0.25), 0.079]),
          6,
        );
        if (!i) continue;
        const p = frame[i - 1];
        for (let j = 0; j < Math.min(8, 1 + stage * 4); j++) {
          const a = j / 8,
            b = a + 0.121;
          const q1 = cross(p, d, a),
            q2 = cross(q, d, a),
            q3 = cross(q, d, b),
            q4 = cross(p, d, b);
          vessel.face(j === 5 ? zinc : j === 7 ? bronze : j % 2 ? oak : post, [q1, q2, q3, q4]);
        }
        if (stage >= 2) {
          const r = cross(p, d, 1),
            s = cross(q, d, 1);
          vessel.face(pine, [[p[0], p[2], 0], r, s, [q[0], q[2], 0]]);
          vessel.beam(trim, r, s, 0.067);
          vessel.beam(post, [r[0], r[1] + 0.313, r[2]], [s[0], s[1] + 0.313, s[2]], 0.078);
          vessel.beam(char, r, [r[0], r[1] + 0.329, r[2]], 0.081);
          if (i >= 3 && i < 8) {
            const u = (p[0] + q[0]) * 0.5,
              y = (p[2] + q[2]) * 0.5 - 0.377,
              v = (p[1] + q[1]) * d * 0.442;
            vessel.rod(bronze, u, y, v, 0.279, 0.137, 0.274, pi * 0.5);
            vessel.rod(dark, u, y, v + d * 0.07, 0.171, 0.044, 0.181, pi * 0.5);
          }
        }
      }
    }
    vessel.beam(char, [-3.913, 2.483, 0], [-3.313, 0.236, 0], 0.145, 0.162);
    vessel.beam(oak, [-3.455, 0.318, 0], [3.163, 0.318, 0], 0.156, 0.193);
    if (stage >= 2) {
      vessel.box(oak, 3.011, 1.661, 0, 0.149, 0.889, 1.86);
      vessel.box(cloth, 3.096, 1.887, 0, 0.078, 0.286, 1.671);
      vessel.box(oak, 1.998, 2.035, 0, 1.774, 0.528, 1.593);
      vessel.box(post, 2.058, 2.333, 0, 1.898, 0.108, 1.836);
      vessel.box(cloth, 1.892, 2.077, 0, 1.472, 0.274, 1.622);
      for (const d of both)
        for (let j = 0; j < 3; j++)
          vessel.box(glass, 1.465 + 0.463 * j, 2.027, d * 0.818, 0.313, 0.258, 0.047);
    }
    if (stage >= 3) {
      vessel.rod(oak, -0.879, 3.941, 0.002, 0.174, 4.821, 0.174);
      vessel.rod(post, -0.892, 4.891, 0.004, 0.116, 3.118, 0.122, pi / 2);
      vessel.rod(linen, -0.983, 4.692, 0, 0.324, 3.083, 0.343, pi / 2);
      for (let j = -3; j <= 3; j++) vessel.rod(cloth, -0.979, 4.695, j * 0.456, 0.35, 0.128, 0.364, pi / 2);
      for (const side of both) {
        vessel.beam(linen, [-0.899, 5.784, 0], [0.332, 1.727, side * 1.16], 0.027);
        vessel.beam(linen, [-0.899, 5.773, 0], [-2.865, 1.995, side * 0.793], 0.026);
      }
      vessel.beam(oak, [-3.393, 1.951, 0.009], [-4.913, 2.736, 0], 0.103);
      vessel.beam(linen, [-4.849, 2.737, 0], [-0.871, 5.912, 0.015], 0.042);
      flag(vessel, -0.877, 5.921, 0, 1.164, cloth);
    }
    append(f, vessel, x, 0, z);
  }
  function shipyard(f, t, season, stage) {
    const tint = B.colors[t.c];
    for (let j = -16; j <= 16; j++) {
      f.box(j % 4 === 0 ? pine : oak, j * 0.317, 0.109, 1.145, 0.307, 0.112, 4.401);
    }
    for (const d of both) {
      f.box(post, 0, 0.178, 1.108 + d * 1.155, 10.144, 0.183, 0.221);
      f.box(iron, 0, 0.291, 1.108 + d * 1.166, 10.477, 0.053, 0.142);
      for (let j = -3; j <= 3; j++) {
        const x = j * 1.115;
        f.beam(post, [x, 0.112, 1.121 + d * 1.829], [x, 0.995, 1.121 + d * 0.656], 0.142);
        f.box(oak, x, 0.251, 1.108, 0.148, 0.193, 3.276);
      }
    }
    shipframe(f, -0.055, 1.121, stage, tint);
    const hut = new Form();
    shop(hut, t, 0, 3.321, t.l === 3 ? 2 : 1, 0);
    append(f, hut, -3.158, 0, -1.991, 0, 0.903);
    crane(f, 4.035, -1.721, -133, tint, 1.118);
    timber(f, 1.923, -2.359, 0.169, 1.728, 4);
    crate(f, 1.162, -2.338, 0.723, 0.074);
    crate(f, 0.418, -2.704, 0.615, 0.08);
    for (let j = 0; j < 4; j++) cask(f, 4.493, 0.215 + 0.553 * j, 0.267, 0.158);
    for (const d of both) lamp(f, d * 4.815, 2.937, 2.646);
    for (let j = 0; j < t.l; j++) flag(f, -3.988 + 0.876 * j, 2.051, -2.921, 1.947, tint);
    fence(f, -0.67, -3.274, 3.183, -3.276, 6);
    if (t.l >= 2) {
      wheel(f, -1.009, 0.683, -1.611, 0.577, false);
      wheel(f, -0.785, 0.551, -1.414, 0.44, false);
      cask(f, -4.99, -1.561, 0.249, 0.087);
    }
  }
  function guild(f, t) {
    const tint = B.colors[t.c];
    // Warehouses flank a counting room built on raised arcades.
    shop(f, t, -3.373, 2.919, t.l >= 2 ? 2 : 1, 0);
    shop(f, t, 3.364, 2.918, t.l >= 2 ? 2 : 1, 0);
    const hall = new Form();
    shop(hall, t, 0, 3.938, 2, 1);
    append(f, hall, 0, 1.66, -1.258);
    f.box(ashlar, 0, 0.963, -1.768, 4.257, 1.809, 2.282);
    f.box(cut, 0, 1.822, -1.029, 4.532, 0.219, 3.826);
    f.box(oak, 0, 2.034, 0.803, 4.313, 0.187, 0.431);
    for (let j = -1; j <= 1; j++) {
      const x = j * 1.313;
      f.box(char, x, 0.723, -0.625, 0.912, 1.299, 0.133);
      f.box(oak, x, 0.67, -0.51, 0.824, 1.112, 0.145);
      f.box(bronze, x, 0.915, -0.431, 0.83, 0.071, 0.043);
    }
    arcade(f, 0, 0.594, 0.071, 3.938, 1.679, 3);
    const rail = new Form();
    fence(rail, -2.105, 0, 2.096, 0, 11, 0.673);
    rail.box(tint, 0, 0.348, 0.069, 1.367, 0.651, 0.021);
    rail.box(trim, 0, 0.095, 0.087, 1.378, 0.061, 0.029);
    append(f, rail, 0, 2.071, 0.988);
    for (const d of both) {
      f.box(pine, d * 1.881, 2.371, 0.127, 0.103, 0.725, 1.222);
      flag(f, d * 1.926, 2.561, 0.83, 2.981, tint);
      f.box(oak, d * 3.395, 0.229, -2.381, 3.006, 0.256, 1.666);
      fence(f, d * 4.919, -3.107, d * 4.923, -1.69, 3);
      for (let j = 0; j < 3; j++) crate(f, d * (4.477 - j * 0.798), -2.558, 0.695, 0.379);
      if (t.l >= 2) crate(f, d * 4.471, -2.547, 0.596, 1.065);
    }
    const cupola = new Form();
    cupola.rod(ashlar, 0, 0, 0, 1.542, 0.526, 1.483);
    cupola.rod(glass, 0, 0.488, 0, 1.141, 0.636, 1.141);
    for (let j = 0; j < 8; j++) {
      const a = (pi * j) / 4;
      cupola.rod(iron, 0.583 * Math.cos(a), 0.511, 0.581 * Math.sin(a), 0.086, 0.63, 0.086);
    }
    dome(cupola, 0, 0.838, 0, 0.856, 1.04, zinc, 6);
    flag(cupola, 0, 1.984, 0, 1.334, tint);
    append(f, cupola, 0, 6.114, -1.589);
    if (t.l === 3) crane(f, 3.993, 2.36, -167, tint, 0.845);
    else {
      linenCanopy(f, 3.566, 2.373, 0.974, 2.598, 0.498, 1.761, 9, tint);
      for (const d of both) {
        f.box(oak, 3.529 + d * 1.127, 0.958, 2.67, 0.117, 1.896, 0.136);
        f.box(post, 3.529 + d * 1.127, 1.182, 1.15, 0.149, 2.323, 0.153);
      }
      f.box(oak, 3.647, 0.467, 2.554, 2.014, 0.698, 0.522);
      for (let j = 0; j < 4; j++) jar(f, 2.913 + j * 0.479, 0.821, 2.544, 0.805, j % 2 ? zinc : cream);
    }
    for (let j = 0; j < 4; j++) cask(f, -1.988 + j * 0.567, 1.981, 0.273, 0.079);
    crane(f, -4.036, 2.152, 13, tint, 0.935);
    for (const d of both) lamp(f, 2.289 * d, 3.176, 2.684);
  }
  function lyre(f, x, y, z, r) {
    const p = new Form();
    p.rock(trim, 0, -0.429, 0, 0.991, 0.428, 0.244);
    for (const d of both) {
      p.sweep(
        bronze,
        [
          [0, -0.447, 0, 0.111],
          [d * 0.53, -0.281, 0, 0.115],
          [d * 0.625, 0.09, 0, 0.089],
          [d * 0.411, 0.459, 0, 0.098],
          [d * 0.526, 0.868, 0, 0.069],
        ],
        6,
      );
      p.rock(trim, d * 0.511, 0.88, 0.018, 0.233, 0.232, 0.23);
    }
    p.box(trim, 0, 0.57, 0.012, 0.912, 0.107, 0.112);
    for (let j = -2; j <= 2; j++) p.box(linen, j * 0.128, 0.099, 0.035, 0.034, 0.996, 0.044);
    append(f, p, x, y, z, 0, r);
  }
  function theater(f, t) {
    const cloth = B.colors[t.c],
      roofing = slates[t.c],
      tier = t.l;
    f.box(ashlar, 0, 2.074, -1.023, 9.381, 3.971, 4.538);
    f.box(cut, 0, 0.262, -1.026, 9.662, 0.413, 4.729);
    f.box(cut, 0, 4.072, -1.036, 9.681, 0.298, 4.768);
    roof(f, 0, 4.219, -1.011, 8.972, 4.52, 1.648, roofing, 5);
    for (let j = 0; j < 5; j++) {
      const p = new Form();
      const x = (j - 2) * 1.802;
      p.box(post, 0, 1.913, 0, 1.097, 2.583, 0.129);
      windowBox(p, 0, 1.956, 0.103, 0.826, 2.169);
      arch(p, cut, 0, 3.031, 0.087, 0.536, 0.142, 0.229);
      append(f, p, x, 0, -3.301, 2);
    }
    // Lateral cupolas are visible above the arcades, even from the rear.
    for (const d of both) {
      const x = 4.013 * d,
        h = 3.801 + tier * 0.358;
      f.box(lime, x, h * 0.511, 0.558, 2.169, h, 4.576);
      const side = new Form();
      for (let j = 0; j < 4; j++) {
        windowBox(side, (j - 1.5) * 1.103, 2.03, 0, 0.611, 1.982);
        arch(side, cut, (j - 1.5) * 1.103, 3.004, 0, 0.389, 0.116, 0.204);
      }
      append(f, side, 5.085 * d, 0, 0.552, d);
      f.box(ashlar, x, h, 0.551, 2.341, 0.229, 4.802);
      f.box(bronze, x, h + 0.178, 0.565, 2.311, 0.194, 4.732);
      f.rod(ashlar, x, h + 0.435, 1.593, 2.119, 0.432, 2.117);
      dome(f, x, h + 0.64, 1.593, 1.115, 1.538, alloy(cloth), 8);
      flag(f, x, h + 2.306, 1.594, 1.513, cloth);
      f.box(cloth, x, 2.562, 2.879, 1.105, 2.556, 0.106);
      f.box(trim, x, 1.356, 2.941, 1.148, 0.113, 0.058);
      lyre(f, x, 2.374, 2.967, 0.691);
      for (const s of both) pillar(f, x + s * 0.843, 2.981, 0.114, h - 0.275, 0.179);
      pillar(f, x, 3.131, 0.114, 0.945, 0.246);
      f.rod(bronze, x, 1.104, 3.115, 0.695, 0.149, 0.691);
      f.turn(
        bronze,
        x,
        1.151,
        3.127,
        [
          [0, 0.154],
          [0.311, 0.409],
          [0.414, 0.419],
        ],
        1,
        10,
      );
      f.rock(ember, x, 1.648, 3.11, 0.674, 0.767, 0.537);
      f.rock(bright, x + 0.112 * d, 2.071, 3.119, 0.326, 0.607, 0.328);
    }
    for (let j = 0; j < 5; j++)
      f.box(
        j % 2 ? ashlar : cut,
        0,
        0.117 + j * 0.113,
        2.246 - j * 0.159,
        6.389 - j * 0.089,
        0.183,
        2.577 - j * 0.317,
      );
    for (let i = -1; i <= 1; i++) {
      const p = new Form();
      door(p, 0, 0, 1.886);
      append(f, p, i * 1.756, 0.622, 1.263);
    }
    for (let i = 0; i <= 6; i++) pillar(f, (i - 3) * 0.907, 2.788, 0.629, 3.37, 0.194);
    f.box(ashlar, 0, 3.963, 2.269, 6.187, 0.285, 2.092);
    f.box(bronze, 0, 4.127, 2.342, 6.247, 0.128, 2.142);
    for (let j = 0; j < 23; j++) f.box(cut, (j - 11) * 0.264, 3.874, 3.319, 0.166, 0.232, 0.227);
    for (const z of [2.144, 3.318]) {
      f.face(lime, [
        [-3.276, 4.182, z],
        [3.271, 4.182, z],
        [0, 5.879, z],
      ]);
      for (const d of both) {
        f.beam(cut, [d * 3.242, 4.151, z], [0, 5.886, z], 0.187, 0.224);
        f.beam(bronze, [d * 3.24, 4.242, z + 0.051], [0, 5.987, z + 0.051], 0.111, 0.161);
      }
    }
    for (const d of both) {
      const a = d * 3.224;
      f.face(roofing, [
        [a, 4.272, 1.261],
        [a, 4.27, 3.377],
        [0, 5.982, 3.376],
        [0, 5.982, 1.261],
      ]);
      for (let j = 0; j < 4; j++)
        f.rock(bronze, d * (1.149 + 0.294 * j), 4.459, 3.351, 0.183, 0.318, 0.117, 0, 0, d * 0.426);
    }
    f.rod(cloth, 0, 4.799, 3.343, 1.389, 0.135, 1.36, pi / 2);
    f.hoop(trim, 0, 4.799, 3.418, 0.683, 0.058);
    lyre(f, 0, 4.707, 3.496, 0.646);
    if (tier > 1) {
      f.rod(ashlar, 0, 5.559, -0.722, 3.413, 0.872, 3.41);
      f.rod(bronze, 0, 6.007, -0.722, 3.64, 0.162, 3.648);
      dome(f, 0, 6.042, -0.722, 1.751, tier === 3 ? 2.147 : 1.693, alloy(cloth), 12);
    }
    if (tier === 3) {
      f.rod(bronze, 0, 8.424, -0.72, 0.102, 0.879, 0.124);
      lyre(f, 0, 9.041, -0.72, 0.788);
    }
  }
  function fitting(t, season = 2, keels = 3) {
    const f = new Form();
    if (!t.k) {
      const line = [0, 1, 2].map((d) => ({ ...t, at: B.gate + d * B.width }));
      street(f, line[1], B.network(line));
      lamp(f, -1.468, -0.669, 1.928);
    } else {
      pad(f, t);
      fixture(f, t, season, keels);
    }
    const obj = f.bake();
    if (t.k === 4) {
      const sail = rotor();
      sail.position.copy(rotorAt);
      sail.rotation.z = 0.799;
      obj.add(sail);
    }
    return obj;
  }
  // Rebuild only blocks touched by construction. Risk and employment drive
  // moving parts separately. Road colors also change after a remote cut.
  const keyOf = (t) => [t.at, t.k, t.c, t.r, t.l, B.grade(t.h), +(t.h > 0)].join(".");
  function fixture(f, t, season, stage = 0) {
    const build = [
      null,
      residence,
      well,
      market,
      field,
      bakery,
      fishery,
      watchtower,
      bath,
      study,
      garden,
      tailor,
      ceramics,
      guild,
      theater,
      shipyard,
    ][t.k];
    build?.(f, t, season, stage);
  }
  function assemble(
    tiles,
    season = 0,
    prior = null,
    { compact = false, keels = 0, veil = null, network = null } = {},
  ) {
    const root = prior || new T.Group(),
      u = root.userData;
    if (!u.blocks) {
      u.mills = new Map();
      u.version = 0;
      u.blocks = new Map();
      root.add(island());
    }
    const net = network ?? B.network(tiles),
      cells = net.cells;
    const blocks = new Map();
    for (const i of B.ground) {
      const t = cells[i];
      const [a, b] = B.xy(i);
      const id = Math.floor(a / 5) + 4 * Math.floor(b / 5);
      let k = "-";
      if (t && t.at === i)
        k =
          keyOf(t) +
          (t.k
            ? ""
            : "/" +
              +!!(net.bridge.cost[i] < 32767) +
              B.around[i].map((j) => Number(cells[j]?.k === 0)).join(""));
      if (t?.k === 15 && t.at === i) k += ":" + keels;
      if (t?.k && t.at === i && veil?.has(t.at)) k += "v";
      if (!blocks.has(id)) blocks.set(id, { list: [], key: season + "." + Number(compact) });
      const segment = blocks.get(id);
      segment.key += "/" + (t ? k : "e");
      if (!t || t.at === i) segment.list.push(i);
    }
    for (const [id, b] of blocks) {
      const prev = u.blocks.get(id);
      if (prev && prev.key === b.key) continue;
      u.version++;
      const f = new Form();
      for (const i of b.list) {
        const t = cells[i],
          piece = new Form();
        if (!t) lawn(piece, i, season);
        else if (!t.k) street(piece, t, net);
        else {
          pad(piece, t);
          if (!veil?.has(t.at)) fixture(piece, t, season, keels);
        }
        const p = t ? center(t) : B.point(i);
        append(f, piece, p.x, 0, p.z, t?.r || 0);
        // Keep an owner per vertex for accurate ray picks on a projecting
        // roof, even though scores of frontage pieces share one draw call.
        for (const part of f.parts.values()) {
          const ids = (part.ids ??= []);
          while (ids.length < part.p.length / 3) ids.push(i);
        }
      }
      const owners = new Map([...f.parts].map(([m, p]) => [m, Uint8Array.from(p.ids)]));
      const group = f.bake();
      for (const mesh of group.children) mesh.userData.owners = owners.get(mesh.material);
      group.position.y = worldY;
      root.add(group);
      if (prev) Art.release(prev.group);
      u.blocks.set(id, { group, key: b.key });
    }
    for (const [i, obj] of u.mills) {
      if (cells[i]?.k !== 4 || cells[i]?.at !== i) {
        Art.release(obj);
        u.mills.delete(i);
      }
    }
    for (const t of tiles)
      if (t.k === 4) {
        if (!u.mills.has(t.at)) {
          const obj = new T.Group(),
            sail = rotor();
          sail.position.copy(rotorAt);
          sail.rotation.z = t.at * 1.795;
          sail.traverse((o) => {
            if (o.isMesh) o.userData.lot = t.at;
          });
          obj.add(sail);
          u.mills.set(t.at, obj);
          root.add(obj);
        }
        const p = center(t),
          obj = u.mills.get(t.at);
        obj.position.set(p.x, worldY, p.z);
        obj.rotation.y = t.r * pi * 0.5;
        obj.visible = !veil?.has(t.at);
      }
    u.network = net;
    return root;
  }
  return { assemble, center, worldY, fitting };
})();
