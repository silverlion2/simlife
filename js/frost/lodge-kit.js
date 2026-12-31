"use strict";
// One local room, facing the fire from the threshold. The open model and
// the walk-through use the same meshes. Walls come away one at a time.
Art.lodgeKit = (() => {
  const { T, Form, tile, alloy, lit, pi, tau } = Art;
  const { oak, post, iron, granite, char, pine, cut, ashlar, trim, bronze, cream } = Art.townKit;
  const { sin, cos, abs, min, max, sqrt } = Math;
  const L = FrostLodge,
    B = FrostBorough;
  // The dado and curtain ties occupy a narrow border beyond the usable
  // plan, even when a full-width cupboard abuts the edge of the grid.
  const W = L.width * L.cell + 0.62,
    D = L.depth * L.cell + 0.62,
    H = 3.24;
  const half = W / 2,
    back = D / 2,
    wood = (c) => tile(0, c);
  const sides = [-1, 1],
    chalk = tile(1, 0xf3daa7);
  const gilt = alloy(0xe5b459),
    black = tile(0, 0x251e21);
  const blueSteel = alloy(0x303543);
  const cloth = (color, v = 1) => tile(1, color, v);
  const varnish = wood(0x884b31);
  const dye = (t, v = 1) => cloth(B.colors[t.c], v);
  function nail(f, x, y, z, r = 0.021, m = bronze) {
    f.rod(m, x, y, z, r * 2, 0.019, r * 2, pi / 2);
  }
  function diamond(f, x, y, z, r, m) {
    f.box(m, x, y, z, r, r, 0.007, 0, 0, pi / 4);
  }
  // Keep the district's worn grain in the more severe glancing light.
  const bake = (f) => Art.patina.bake(f, true);
  function floor(plan) {
    const f = new Form();
    const tone = plan.look[0];
    const seam = tone === 3 ? tile(4, 0x473739) : black;
    f.box(seam, 0, -0.217, 0, W + 0.192, 0.39, D + 0.192);
    f.box(post, 0, -0.25, 0, W + 0.346, 0.137, D + 0.346);
    f.box(gilt, 0, -0.319, 0, W + 0.35, 0.016, D + 0.35);
    f.box(bronze, 0, -0.178, 0, W + 0.37, 0.026, D + 0.37);
    const pave = [0xd59e63, 0x9bb2b3, 0xb86039, 0xdccbb8];
    const rows = [36, 12, 15, 14][tone],
      cols = [6, 14, 19, 18][tone];
    const h = D / rows,
      w = W / cols;
    for (let j = 0; j < rows; j++) {
      const z = (j + 0.5) * h - back;
      const stagger = tone === 3 ? 0 : tone === 0 ? ((j * 3) % 7) / 7 : (j % 2) * 0.5;
      for (let i = 0; i < cols + 1; i++) {
        const l = max(-half, (i - stagger) * w - half),
          r = min(half, (i + 1 - stagger) * w - half);
        if (r - l < 0.01) continue;
        const x = (r + l) / 2,
          scale = 0.77 + 0.077 * ((i * i * 13 + j * 3 + i * j) % 5);
        const color = tone === 3 && (i + j) % 2 ? 0x32465a : pave[tone];
        const paint = tile(tone === 0 ? 0 : 4, color, scale);
        const groove = tone === 0 ? 0.005 : 0.009;
        f.box(paint, x, -0.017, z, r - l - groove, 0.034, h - groove, 0, (i + j) % 2 ? pi : 0);
        if (!tone && r - l > 0.6)
          for (const sign of sides)
            f.box(iron, x + sign * ((r - l) * 0.5 - 0.044), 0.0007, z + 0.029, 0.012, 0.002, 0.012);
      }
    }
    for (const d of sides) {
      f.box(varnish, 0, 0.003, back * d - 0.154 * d, W, 0.014, 0.308);
      f.box(varnish, (half - 0.154) * d, 0.003, 0, 0.308, 0.014, D);
      for (const edge of [0.127, 0.267, 0.298]) {
        f.box(bronze, 0, 0.012, d * (back - edge), W - 0.22, 0.006, 0.012);
        f.box(bronze, d * (half - edge), 0.012, 0, 0.012, 0.006, D - 0.22);
      }
    }
    for (const x of sides)
      for (const z of sides) {
        f.box(bronze, x * (half - 0.256), 0.007, z * (back - 0.256), 0.129, 0.012, 0.129, 0, pi / 4);
        f.box(iron, x * (half - 0.256), 0.016, z * (back - 0.256), 0.082, 0.009, 0.082, 0, pi / 4);
      }
    return bake(f);
  }
  function rafters() {
    const f = new Form();
    f.box(black, 0, H + 0.094, 0, W + 0.28, 0.14, D + 0.28);
    for (let n = 0; n < 26; n++)
      f.box(
        tile(0, 0x935f40, 0.85 + ((n * 31) % 5) * 0.06),
        0,
        H + 0.055,
        ((n + 0.5) * D) / 26 - back,
        W,
        0.108,
        D / 26 - 0.006
      );
    for (let i = -2; i <= 2; i++) {
      const z = i * 1.422;
      f.box(post, 0, H - 0.092, z, W, 0.252, 0.183);
      f.box(oak, 0, H - 0.208, z, W, 0.047, 0.206);
      f.box(bronze, 0, H - 0.233, z, W, 0.012, 0.165);
      for (const d of sides) {
        const x = d * half;
        f.beam(post, [x - d * 0.069, H - 0.684, z], [x - d * 0.626, H - 0.16, z], 0.13, 0.15);
        f.box(bronze, x - d * 0.67, H - 0.143, z, 0.058, 0.199, 0.21);
      }
    }
    for (const d of [-3, -1, 1, 3]) f.box(post, d * 0.956, H - 0.043, 0, 0.113, 0.104, D);
    return bake(f);
  }
  function wainscot(f, w, tone, rich) {
    const num = Math.round(w / 0.565),
      length = w / num;
    f.box(wood(0x583629), 0, 0.474, 0.007, w, 1.02, 0.03);
    for (let i = 0; i < num; i++) {
      const x = (i + 0.5) * length - w / 2;
      f.box(wood(tone === 1 ? 0x365055 : 0x935c3c), x, 0.488, 0.022, length - 0.042, 0.606, 0.042);
      f.box(oak, x, 0.488, 0.044, length - 0.089, 0.563, 0.029);
      f.box(wood(tone === 1 ? 0x1d3c45 : 0x754533), x, 0.49, 0.061, length - 0.125, 0.51, 0.025);
      for (const d of sides) f.box(oak, x + d * (length - 0.076) * 0.5, 0.49, 0.078, 0.02, 0.638, 0.049);
      if (rich) {
        diamond(f, x, 0.509, 0.078, 0.093, gilt);
        diamond(f, x, 0.509, 0.084, 0.06, char);
      }
    }
    for (const [y, h, z, m] of [
      [0.119, 0.133, 0.143, post],
      [0.17, 0.052, 0.128, pine],
      [0.814, 0.107, 0.119, oak],
      [0.876, 0.025, 0.128, bronze],
      [0.917, 0.062, 0.145, post],
    ])
      f.box(m, 0, y, 0.023, w, h, z);
  }
  // A segmented portiere over a real opening, viewed from the warm side.
  function drape(f, cx, s, t) {
    const folds = 14,
      rows = 11;
    function edge(i, j) {
      const a = j / rows,
        v = i / folds;
      const fold = 0.048 * cos(v * pi * 7 + a * 0.6);
      const bulge = 1 - 0.64 * Math.pow(sin(a * pi * 0.98), 2);
      const x = cx + s * (0.692 - (v - 0.22) * 0.415 * bulge + 0.045 * sin(a * pi));
      const y = 2.76 - a * 1.81 + 0.038 * sin(v * pi * 3.5) * Math.pow(a, 6);
      return [x, y, 0.184 + fold + 0.045 * sin(a * pi)];
    }
    const tint = dye(t, 1.28);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < folds; i++) {
        const pts = [edge(i, j), edge(i + 1, j), edge(i + 1, j + 1), edge(i, j + 1)];
        f.face(tint, s === 1 ? pts : pts.reverse(), undefined, [0.83, 0.71, 1.05, 1.068]);
      }
    for (let i = 0; i < folds; i++) {
      f.beam(gilt, edge(i, rows), edge(i + 1, rows), 0.013);
      if (!(i % 2)) f.hoop(bronze, ...edge(i, 0), 0.049, 0.009, 0, pi / 2, 0, 9);
    }
    for (let i = 0; i < rows; i++) f.beam(gilt, edge(folds, i), edge(folds, i + 1), 0.011);
    const x = cx + s * 0.666;
    f.rod(trim, x, 1.742, 0.19, 0.237, 0.059, 0.175);
    f.beam(trim, [x, 1.736, 0.287], [x - s * 0.06, 1.545, 0.278], 0.016);
    f.tip(gilt, x - s * 0.06, 1.514, 0.278, 0.05, 0.103, 0.05);
  }

  function sash(f, g, cx, t, light, side) {
    const pair = +(t.craft || "000000000")[5];
    const night = light === 2,
      noon = light === 1;
    // Three layers behind the mullions, so slate, treetops and distant
    // chimneys separate in parallax on the way past the window.
    const upper = night ? 0x405986 : noon ? 0x68b9e5 : 0xcc8892;
    const lower = night ? 0x96bde0 : noon ? 0xffffec : 0xffefb6;
    const sky = new T.Color(upper);
    const low = new T.Color(lower);
    for (let i = 0; i < 14; i++) {
      const tint = sky.clone().lerp(low, min(1, i / 9));
      g.box(lit(tint.getHex()), cx, 3.14 - i * 0.19, -0.72, 2.4, 0.197, 0.019);
    }
    for (let i = -3; i <= 3; i++) {
      const x = cx + i * 0.28,
        y = 1.22 + sin(i + cx + side) * 0.09;
      const top = night ? 0x273f54 : noon ? 0x506977 : 0x70606b;
      g.box(lit(top), x, y - 0.2, -0.57, 0.285, 0.64, 0.115);
      g.box(lit(top), x, y + 0.09, -0.55, 0.211, 0.228, 0.148, 0, 0, pi * 0.25);
      g.box(lit(top), x - 0.06, y + 0.228, -0.54, 0.045, 0.168, 0.065);
      for (const j of sides)
        g.box(lit(night ? 0xffb047 : 0x97b4b0), x + j * 0.069, y + 0.032, -0.505, 0.039, 0.065, 0.012);
    }
    const haze = lit(night ? 0x162d3b : noon ? 0x315d4d : 0x5b4849);
    for (const d of sides) {
      const x = cx + d * 0.529;
      const tall = (d === 1 ? 1.95 : 1.674) + 0.08 * sin(cx);
      g.box(haze, x, 1.31, -0.286, 0.038, 0.68, 0.039);
      for (let k = 0; k < 5; k++) g.tip(haze, x, tall - k * 0.136, -0.28, 0.206 + k * 0.085, 0.487, 0.22);
    }
    const glass = pair === 2;
    f.box(post, cx, 0.923, 0.025, 1.492, 0.145, 0.27);
    f.box(pine, cx, 0.996, 0.096, 1.593, 0.044, 0.278);
    f.box(post, cx, 2.618, 0.026, 1.476, 0.145, 0.216);
    for (const d of sides) {
      f.box(oak, cx + d * 0.637, 1.799, 0.007, 0.11, 1.662, 0.208);
      f.box(trim, cx + d * 0.573, 1.799, 0.089, 0.013, 1.632, 0.013);
      for (let n = 0; n < 5; n++) f.box(post, cx + d * 0.498, 1.026 + n * 0.376, 0.04, 0.078, 0.03, 0.056);
    }
    f.box(varnish, cx, 1.766, 0.052, 0.061, 1.576, 0.103);
    f.box(post, cx, 1.927, 0.06, 1.17, 0.064, 0.117);
    f.box(trim, cx, 1.94, 0.124, 1.158, 0.009, 0.009);
    if (glass) {
      for (const d of sides)
        for (let i = 0; i < 5; i++) {
          const x = cx + 0.111 * d * (i + 0.48);
          f.box(
            lit([0xffcb62, 0x9cc6e7, 0xc2f3d4, 0xa7cbe9, 0xda6762][i]),
            x,
            2.494,
            0.033,
            0.105,
            0.101,
            0.02,
            0,
            0,
            pi / 4
          );
        }
    }
    for (let i = 0; i <= 8; i++) {
      const y = 1.025 + 0.19 * i;
      for (let j = 0; j < 8; j++) {
        if (i !== 8) {
          const start = cx - 0.558 + 0.1395 * j;
          const v = (j + i) % 2 ? 0.1395 : 0;
          f.beam(blueSteel, [start + v, y, 0.052], [start + 0.1395 - v, y + 0.19, 0.052], 0.012);
          if ((i + j) % 2) diamond(f, start, y, 0.061, 0.019, trim);
        }
      }
    }
    if (!noon) {
      const glow = g.glow(cx, 1.8, 0.101, night ? 0x96caff : 0xffca82, 1.46, night ? 0.12 : 0.145);
      glow.renderOrder = 4;
    }
    f.rod(bronze, cx, 2.769, 0.199, 0.038, 1.932, 0.038, 0, 0, pi * 0.5);
    for (const d of sides) {
      f.rock(gilt, cx + d * 0.972, 2.77, 0.199, 0.156, 0.099, 0.097);
      drape(f, cx, d, t);
    }
  }
  function door(f, t) {
    f.box(black, 0, 1.259, 0.029, 1.796, 2.521, 0.089);
    for (let i = -4; i <= 4; i++) {
      const top = 2.293 - 0.261 * ((i * i) / 16);
      f.box(wood(i % 2 ? 0x7e5135 : 0x8e5e3f), i * 0.154, top / 2, 0.095, 0.148, top, 0.092);
    }
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.5) * pi) / 14;
      f.box(oak, 0.763 * cos(a), 1.95 + 0.426 * sin(a), 0.156, 0.202, 0.153, 0.155, 0, 0, a - pi / 2);
    }
    for (const d of sides) {
      f.box(post, d * 0.775, 1.001, 0.126, 0.178, 2.05, 0.209);
      f.box(pine, d * 0.847, 1.008, 0.234, 0.024, 2.017, 0.025);
      for (const y of [0.113, 1.902]) {
        f.box(oak, d * 0.775, y, 0.121, 0.269, 0.181, 0.233);
        f.box(gilt, d * 0.775, y + 0.061, 0.124, 0.271, 0.022, 0.245);
      }
    }
    for (const y of [0.4, 1.78]) {
      f.box(iron, 0, y, 0.168, 1.433, 0.074, 0.061);
      for (let x = -3; x <= 3; x++) nail(f, x * 0.2, y, 0.203, 0.022, gilt);
    }
    f.box(iron, 0.46, 1.062, 0.192, 0.11, 0.245, 0.03);
    f.hoop(gilt, 0.46, 1.031, 0.247, 0.083, 0.016);
    f.orb(trim, 0.46, 1.118, 0.218, 0.054, 0.063, 0.076);
    diamond(f, 0, 1.186, 0.172, 0.479, post);
    diamond(f, 0, 1.186, 0.183, 0.435, dye(t));
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      f.box(
        trim,
        0.127 * cos(a),
        1.186 + 0.127 * sin(a),
        0.205,
        i % 2 ? 0.15 : 0.195,
        0.038,
        0.04,
        0,
        0,
        a
      );
    }
    nail(f, 0, 1.186, 0.234, 0.078, gilt);
  }
  function wall(t, plan, dir, mood) {
    const f = new Form(),
      g = new Form(),
      style = plan.look[1];
    const halfspan = dir % 2 ? back : half,
      w = halfspan * 2;
    const panel = [cream, wood(0x52777a), cloth(0x87383c, 1.47), tile(2, 0xad9f8c)][style];
    const panes = dir % 2 ? [-1.441, 1.441] : dir === 0 ? [-2.56, 2.56] : [];
    let x = -halfspan;
    const fill = (left, right) => {
      const spans = Math.ceil((right - left) / 1.35),
        len = (right - left) / spans;
      for (let i = 0; i < spans; i++)
        f.box(panel, left + (i + 0.5) * len, 1.603, -0.128, len + 0.001, H, 0.256);
    };
    for (const c of panes) {
      fill(x, c - 0.639);
      x = c + 0.639;
      f.box(panel, c, 0.466, -0.128, 1.28, 0.936, 0.256);
      f.box(panel, c, 2.906, -0.128, 1.28, 0.668, 0.256);
      sash(f, g, c, t, mood, dir);
    }
    fill(x, halfspan);
    wainscot(f, w, style, (t.l || 1) >= 2);
    if (dir === 2) door(f, t);
    const posts = dir % 2 ? [-halfspan, 0, halfspan] : [-halfspan, -1.511, 1.511, halfspan];
    for (const x of posts) {
      f.box(post, x, H / 2, 0.031, 0.187, H, 0.206);
      f.box(oak, x, H / 2, 0.134, 0.086, H, 0.015);
      for (const y of [0.178, 0.902, 2.852, 3.08]) {
        f.box(oak, x, y, 0.053, 0.284, 0.149, 0.216);
        f.box(iron, x, y, 0.061, 0.287, 0.067, 0.227);
        nail(f, x, y, 0.175, 0.025, gilt);
      }
      for (const d of sides) {
        if (abs(x + 0.535 * d) > halfspan) continue;
        f.beam(post, [x, 2.44, 0.04], [x + d * 0.58, 2.984, 0.04], 0.106, 0.097);
        nail(f, x + 0.186 * d, 2.606, 0.094);
      }
    }
    for (const [y, h, m, z] of [
      [0.083, 0.175, post, 0.174],
      [2.927, 0.127, oak, 0.144],
      [3.006, 0.041, gilt, 0.089],
      [3.133, 0.208, char, 0.158],
      [3.236, 0.061, bronze, 0.169],
    ])
      f.box(m, 0, y, 0.009, w + 0.173, h, z);
    const out = bake(f),
      outside = g.bake();
    outside.traverse((o) => {
      o.castShadow = o.receiveShadow = false;
    });
    const blue = new Form();
    for (const c of panes) {
      blue.box(
        lit(mood === 1 ? 0xd2dce5 : mood === 2 ? 0x5b8cb0 : 0xffbf8c),
        c,
        1.746,
        -0.099,
        1.285,
        1.68,
        0.026
      );
    }
    const glazing = blue.bake();
    glazing.userData.glazing = true;
    outside.userData.outside = true;
    out.add(outside, glazing);
    out.rotation.y = (dir * pi) / 2;
    out.position.set(
      -sin(out.rotation.y) * (dir % 2 ? half : back),
      0,
      -cos(out.rotation.y) * (dir % 2 ? half : back)
    );
    return out;
  }

  const velvet = 0x861f32;
  function textile(t, plan) {
    const f = new Form(),
      style = plan.look[2];
    if (style === 0) return f.group;
    const base = [0, velvet, 0x123c63, 0x31624e][style];
    const outline = cloth(0xeab66b, 1.29),
      edge = cloth(0x663427),
      inner = cloth(base, 1.26);
    const xw = 2.036,
      zh = 1.624;
    f.box(edge, 0, 0.011, 0.06, xw * 2, 0.02, zh * 2);
    f.box(inner, 0, 0.021, 0.06, xw * 2 - 0.056, 0.016, zh * 2 - 0.064);
    const strip = (x, z, w, h, v = 0) => f.box(outline, x, 0.032, z, w, 0.006, h, 0, v);
    for (const d of sides) {
      for (let i = 0; i < 39; i++) {
        const z = 0.06 + (i - 19) * 0.08;
        f.box(cream, d * (xw + 0.047), 0.015, z, 0.151, 0.009, 0.036);
      }
      for (const e of [0.077, 0.11, 0.274]) {
        strip(0, 0.06 + d * (zh - e), 2 * (xw - e), 0.018);
        strip(d * (xw - e), 0.06, 0.016, 2 * (zh - e));
      }
      for (let j = -11; j <= 11; j++)
        f.box(
          j % 2 ? outline : chalk,
          0.153 * j,
          0.034,
          0.06 + d * (zh - 0.19),
          0.083,
          0.006,
          0.083,
          0,
          pi / 4
        );
      for (let j = -9; j <= 9; j++)
        f.box(
          j % 2 ? outline : chalk,
          d * (xw - 0.19),
          0.034,
          0.06 + j * 0.145,
          0.072,
          0.006,
          0.072,
          0,
          pi / 4
        );
    }
    for (let j = -2; j <= 2; j++)
      for (let i = -3; i <= 3; i++) {
        if (abs(i) + abs(j) < 3) continue;
        const x = i * 0.477,
          z = j * 0.462 + 0.06;
        strip(x, z, 0.066, 0.066, pi / 4);
        for (const d of sides) strip(x + d * 0.117, z, 0.023, 0.18, (pi / 4) * d);
      }
    if (style === 3) {
      for (let i = -1; i <= 1; i++) {
        strip(i * 0.753, 0.06, 0.622, 0.622, pi / 4);
        f.box(inner, i * 0.753, 0.037, 0.06, 0.55, 0.004, 0.55, 0, pi / 4);
        f.box(outline, i * 0.753, 0.04, 0.06, 0.098, 0.003, 0.098, 0, pi / 4);
      }
    } else {
      const pt = (a, r) => [r * cos(a), 0.035, 0.06 + r * sin(a)];
      for (let i = 0; i < 16; i++) {
        const a = (i * pi) / 8;
        const r = i % 2 ? 0.636 : style === 2 ? 1.103 : 0.902;
        const pts = [pt(a - 0.19, 0.358), pt(a, 0.22), pt(a + 0.19, 0.358), pt(a, r)];
        f.face(i % 2 ? chalk : outline, pts, undefined, [0.75, 0.92, 1.17, 0.79]);
      }
      f.hoop(outline, 0, 0.035, 0.06, 0.184, 0.023, pi / 2);
    }
    return bake(f);
  }
  function hearth(plan) {
    const f = new Form(),
      stone = [granite, tile(2, 0xdf7c48), tile(4, 0xfff1d8), iron][plan.look[3]];
    const light = [cut, tile(2, 0xe29361), ashlar, blueSteel][plan.look[3]];
    const cap = [oak, post, cut, blueSteel][plan.look[3]];
    const cinder = tile(4, 0x2c2024);
    f.box(black, 0, 0.053, 0.414, 2.533, 0.124, 0.868);
    for (let i = -2; i <= 2; i++) f.box(stone, i * 0.493, 0.124, 0.477, 0.488, 0.036, 0.765);
    f.box(cinder, 0, 0.81, 0.122, 2.221, 1.392, 0.384);
    for (let j = 0; j < 7; j++)
      for (let i = -2; i <= 2; i++)
        f.box(
          tile(2, 0x6d3f38, 0.85 + ((i * i + j) % 4) * 0.1),
          i * 0.343 + (j % 2) * 0.148,
          0.227 + j * 0.167,
          0.33,
          0.335,
          0.16,
          0.076
        );
    for (const d of sides) {
      for (let j = 0; j < 6; j++) {
        f.box(j % 2 ? light : stone, d * 0.901, 0.253 + j * 0.212, 0.368, 0.431, 0.206, 0.692);
        f.box(j % 2 ? stone : light, d * 1.077, 0.284 + j * 0.206, 0.564, 0.09, 0.189, 0.408);
      }
      for (const y of [0.205, 1.085, 1.371]) {
        f.box(light, d * 0.899, y, 0.456, 0.534, 0.092, 0.704);
        f.box(bronze, d * 0.899, y + 0.063, 0.46, 0.525, 0.022, 0.685);
      }
      f.rod(cap, d * 0.94, 0.675, 0.75, 0.157, 0.793, 0.145);
      for (const y of [0.309, 0.438, 0.926, 1.014]) f.rod(bronze, d * 0.94, y, 0.75, 0.179, 0.029, 0.179);
      f.box(iron, d * 0.449, 0.194, 0.7, 0.081, 0.175, 0.123);
      f.rod(gilt, d * 0.449, 0.336, 0.7, 0.047, 0.305, 0.047);
      f.orb(trim, d * 0.449, 0.535, 0.7, 0.123, 0.115, 0.123);
      f.beam(iron, [d * 0.604, 0.303, 0.673], [d * 0.126, 0.273, 0.64], 0.041);
    }
    for (let i = 0; i <= 14; i++) {
      const a = (i * pi) / 14,
        top = i === 7;
      f.box(
        top ? light : stone,
        0.81 * cos(a),
        0.885 + 0.427 * sin(a),
        top ? 0.504 : 0.443,
        0.189,
        top ? 0.389 : 0.302,
        0.581,
        0,
        0,
        a - pi / 2
      );
    }
    f.box(stone, 0, 1.411, 0.321, 2.326, 0.176, 0.536);
    f.box(cap, 0, 1.483, 0.431, 2.518, 0.13, 0.779);
    f.box(trim, 0, 1.536, 0.43, 2.545, 0.029, 0.794);
    f.box(cap, 0, 1.605, 0.423, 2.614, 0.124, 0.852);
    f.box(tile(2, 0xab8174), 0, 2.377, 0.265, 1.766, 1.776, 0.527);
    for (let j = 0; j < 6; j++)
      for (let i = -1; i <= 1; i++)
        f.box((i + j) % 2 ? light : stone, i * 0.586, 1.768 + j * 0.24, 0.506, 0.58, 0.232, 0.082);
    for (const d of sides) {
      f.box(post, d * 0.884, 2.485, 0.323, 0.093, 1.783, 0.598);
      for (const y of [1.826, 2.823]) nail(f, d * 0.875, y, 0.632, 0.054, trim);
      for (let i = 0; i < 3; i++) {
        const x = d * (0.803 + i * 0.122),
          h = 0.173 + i * 0.077;
        f.rod(i === 1 ? trim : bronze, x, 1.67, 0.668, 0.134, 0.023, 0.134);
        f.rod(chalk, x, 1.677 + h / 2, 0.67, 0.084, h, 0.084);
        f.rod(black, x, 1.693 + h, 0.67, 0.009, 0.033, 0.009);
        f.orb(lit(0xffd193), x, 1.727 + h, 0.669, 0.043, 0.107, 0.044);
        f.glow(x, 1.734 + h, 0.669, 0xff7823, 0.374, 0.42);
      }
    }
    f.box(iron, 0, 0.233, 0.704, 1.44, 0.061, 0.071);
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.115;
      f.rod(cinder, a, 0.251 + (i % 2) * 0.06, 0.534, 0.148, 0.517, 0.15, pi / 2, a, 0);
      f.box(
        lit(i % 2 ? 0xff4d0e : 0xf97028),
        a,
        0.307 + (i % 2) * 0.033,
        0.607,
        0.108,
        0.03,
        0.131,
        0,
        0,
        a
      );
    }
    const group = bake(f);
    group.position.z = -back;
    return group;
  }
  // The drawing names an album slot, never an image. Each house can
  // display a different miniature and a copied plan remains small.
  function painting(work) {
    const f = new Form();
    const profiles = [
      [wood(0x63371e), wood(0x96542b), alloy(0xd89a49)],
      [alloy(0x734022), alloy(0xb97933), alloy(0xf6cb75)],
      [wood(0x273038), alloy(0x728795), alloy(0xdbdecf)],
    ];
    const [base, rim, edge] = profiles[work.frame];
    const w = 1.44,
      h = 0.81;
    function rail(m, r, z, t, d) {
      const width = w + 2 * r,
        height = h + 2 * r;
      for (const side of sides) {
        f.box(m, 0, (side * (height - t)) / 2, z, width, t, d);
        f.box(m, (side * (width - t)) / 2, 0, z, t, height - 2 * t, d);
      }
    }
    // Two pegs seat into the masonry. Keep all visible ledges and studs
    // in front of the painting but away from the candles on the sill.
    for (const side of sides) f.box(post, side * 0.47, 0.177, 0.017, 0.085, 0.213, 0.111);
    f.box(base, 0, 0, 0.064, w + 0.161, h + 0.161, 0.057);
    rail(base, 0.084, 0.094, 0.084, 0.034);
    rail(edge, 0.085, 0.111, 0.009, 0.023);
    rail(rim, 0.073, 0.113, 0.032, 0.029);
    rail(base, 0.039, 0.115, 0.013, 0.016);
    rail(edge, 0.023, 0.117, 0.016, 0.024);
    rail(rim, 0.009, 0.108, 0.012, 0.018);
    for (const sx of sides)
      for (const sy of sides) {
        const x = (w / 2 + 0.053) * sx,
          y = (h / 2 + 0.053) * sy;
        diamond(f, x, y, 0.132, 0.067, base);
        diamond(f, x, y, 0.137, 0.049, edge);
        nail(f, x, y, 0.146, 0.011, rim);
        for (let j = 1; j <= 3; j++) {
          const d = 0.028 / (1 + j * 0.25);
          diamond(f, x - j * 0.046 * sx, y, 0.133, d, edge);
          diamond(f, x, y - j * 0.046 * sy, 0.133, d, edge);
        }
      }
    for (const side of sides) {
      const y = (h / 2 + 0.053) * side;
      for (let i = -8; i <= 8; i++) diamond(f, i * 0.063, y, 0.132, i % 2 ? 0.009 : 0.016, edge);
    }
    const node = bake(f);
    const map = new T.CanvasTexture(FrostPigment.paint(work));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const print = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        color: 0xdad2c7,
        map,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: 0.55,
        roughness: 0.89,
      })
    );
    print.name = "Harbor miniature";
    print.position.z = 0.101;
    node.add(print);
    node.position.set(0, 2.498, -back + 0.546);
    return node;
  }
  function standard(t, s, plan) {
    if (plan.look[4] >= 10) {
      const id = plan.look[4] - 10;
      return Art.dialView.clock(id, FrostClockwork.running(s, id));
    }
    if (plan.look[4] >= 4) {
      const work = FrostGallery.get(s, plan.look[4] - 4);
      if (work) return painting(work);
    }
    const f = new Form();
    const shade = dye(t, 0.81),
      thread = cloth(0xf9df9c, 1.072);
    const choice = plan.look[4];
    const pic =
      choice === 0
        ? B.architect.pattern(t.craft)
        : choice === 2
          ? FrostStitch.samples[1]
          : choice === 3
            ? s.stitch?.dots
            : null;
    f.rod(bronze, 0, 2.993, 0.647, 0.043, 1.45, 0.043, 0, 0, pi / 2);
    for (const d of sides) {
      f.orb(gilt, d * 0.738, 2.993, 0.647, 0.135, 0.097, 0.098);
      f.hoop(gilt, d * 0.521, 2.992, 0.649, 0.068, 0.016, 0, pi / 2);
    }
    const pos = (a, b, offset) => [
      a,
      2.398 - b,
      0.647 + 0.029 * cos(a * 14 - 0.231) + 0.017 * sin(a * 7 + b * 2) + offset,
    ];
    // Left-to-right in the viewer's coordinates, with a pointed lower hem.
    function piece(m, x0, y0, x1, y1, h = 0) {
      f.face(
        m,
        [pos(x0, y1, h), pos(x1, y1, h), pos(x1, y0, h), pos(x0, y0, h)],
        undefined,
        [0.72, 0.964, 1.225, 1.044]
      );
    }
    for (let i = 0; i < 40; i++) {
      const l = -0.56 + 0.028 * i,
        r = l + 0.028,
        b = 0.431 + 0.189 * (1 - abs((l + r) / 1.12));
      piece(shade, l, -0.569, r, b);
      piece(thread, l, b - 0.041, r, b - 0.021, 0.004);
      piece(thread, l, -0.522, r, -0.501, 0.004);
    }
    for (const d of sides) {
      piece(thread, d * 0.518 - 0.012, -0.518, d * 0.518 + 0.012, 0.401, 0.007);
      piece(gilt, d * 0.444 - 0.004, -0.49, d * 0.444 + 0.004, 0.415, 0.008);
    }
    if (pic && pic !== FrostStitch.blank) {
      const paint = FrostStitch.colors.map((hex, i) => (i ? cloth(parseInt(hex.slice(1), 16), 1.97) : 0));
      for (let j = 0; j < 25; j++)
        for (let i = 0; i < 25; i++) {
          const k = +pic[j * 25 + i];
          if (k)
            piece(
              paint[k],
              (i - 12.5) * 0.033,
              (j - 13.5) * 0.033,
              (i - 11.5) * 0.033,
              (j - 12.5) * 0.033,
              0.01
            );
        }
    } else {
      const star = (a, r) => pos(r * cos(a), r * sin(a) - 0.045, 0.021);
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4,
          r = i % 2 ? 0.268 : 0.384;
        f.face(thread, [star(a - 0.39, 0.107), star(a, 0.035), star(a + 0.39, 0.107), star(a, r)]);
      }
      f.hoop(gilt, 0, 2.444, 0.716, 0.247, 0.008);
      f.rod(gilt, 0, 2.444, 0.732, 0.065, 0.035, 0.065, pi / 2);
    }
    const group = bake(f);
    group.position.z = -back;
    return group;
  }

  // Volumes of fire bent by an upward draught. Only a small position
  // buffer changes. Even seen directly from the side, no flame is a card.
  function coals() {
    const group = new T.Group();
    const streams = 19,
      steps = 6,
      around = 6;
    const g = new T.BufferGeometry();
    const vertices = new T.BufferAttribute(new Float32Array(streams * steps * around * 3), 3);
    vertices.setUsage(T.DynamicDrawUsage);
    const indices = [],
      colors = [];
    const tone = new T.Color();
    const palette = [0xff7a1a, 0xffefac, 0xffe760, 0xffa016, 0xff500a, 0xcc3012];
    const c = new T.Color(0xff2506);
    for (let q = 0; q < streams; q++)
      for (let j = 0; j < steps; j++) {
        const first = (q * steps + j) * around;
        for (let i = 0; i < around; i++) {
          tone.setHex(palette[j]).lerp(c, cos((i * pi) / 3) * 0.17 + 0.17 + (q % 2) * 0.17);
          colors.push(tone.r, tone.g, tone.b);
          if (j === steps - 1) continue;
          const a = first + i,
            b = first + ((i + 1) % around);
          indices.push(a, a + around, b, b, a + around, b + around);
        }
      }
    g.setAttribute("position", vertices);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    const flame = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    flame.frustumCulled = false;
    group.add(flame);
    const glow = Art.halo(0xff610b, 2.69, 0.58);
    glow.position.set(0, 0.493, 0.697);
    group.add(glow);
    const ash = new T.BufferGeometry();
    const fireflies = new T.BufferAttribute(new Float32Array(18 * 3), 3);
    fireflies.setUsage(T.DynamicDrawUsage);
    ash.setAttribute("position", fireflies);
    const sparks = new T.Points(
      ash,
      new T.PointsMaterial({
        color: 0xffdc63,
        size: 0.014,
        transparent: true,
        opacity: 0.89,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    sparks.frustumCulled = false;
    group.add(sparks);
    function update(time) {
      const wave = 0.144 * sin(time * 2.797) + 0.057 * sin(time * 8.402 - 0.44);
      for (let q = 0; q < streams; q++) {
        const beat = q * 6.17 + time * (6.7 + (q % 4) * 0.823),
          x = 0.461 * cos(q * 2.4);
        const z = 0.497 + sin(2.4 * q) * 0.138;
        const top = (0.645 - abs(x) * 0.416) * (0.771 + 0.236 * sin(beat + q * 92) + wave);
        for (let j = 0; j < steps; j++) {
          const v = j / (steps - 1),
            t = beat - v * 2.719;
          const r = Math.pow(1 - v, 0.64) * (0.05 + 0.058 * sin(v * pi)) * (0.956 + 0.113 * sin(t));
          for (let i = 0; i < around; i++) {
            const a = (tau * i) / around + 0.312 * j;
            vertices.setXYZ(
              (q * steps + j) * around + i,
              x * (1 - 0.32 * v) + v * 0.113 * sin(t) + r * cos(a),
              0.314 + v * top + 0.007 * cos(a),
              z + 0.057 * v * cos(t) + r * sin(a)
            );
          }
        }
      }
      for (let i = 0; i < fireflies.count; i++) {
        const v = (time * (0.382 + (i % 5) * 0.141) + i * 0.53413) % 1;
        fireflies.setXYZ(
          i,
          0.396 * sin(i * 3.922) + 0.092 * sin(i * 2 + v * 8),
          0.356 + v * 0.892,
          0.497 + 0.081 * sin(v * 4 + i * 0.949)
        );
      }
      fireflies.needsUpdate = vertices.needsUpdate = true;
      glow.material.opacity = 0.52 + wave * 0.36;
      return wave;
    }
    update(0);
    group.position.z = -back;
    return { group, update };
  }
  return { W, D, H, bake, dye, wall, floor, rafters, textile, hearth, standard, coals };
})();
