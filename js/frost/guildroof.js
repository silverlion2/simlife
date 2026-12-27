"use strict";
// Trade halls always sit on the original stone footings. Upper storeys
// distinguish each industry. Profiles run from the ridge outwards.
// The centre, sill and gable ends are shared with the joiner's ridge,
// shutters, escutcheon, leadwork and working signs.
Art.guildRoof = (() => {
  const { pi, tau, tile, lit, alloy } = Art;
  const { slate, block, cut, oak, post, char, iron, trim, bronze, glass, red } = Art.townKit;
  const scorched = tile(2, 0x634541), ash = tile(0, 0x69432f), sap = tile(0, 0xdcab73);
  const lead = alloy(0x464140), pewter = alloy(0x958671), green = alloy(0x4a7068);
  const sides = [-1, 1];
  // Local infill between the same load-bearing timbers. A finish chosen
  // by the player still covers the whole wall, including the gable end.
  const fills = {
    1: tile(2, 0xc28a6e), 3: tile(0, 0xd9ad84), 4: tile(4, 0xb3aba0),
    6: tile(2, 0xc5bcad), 13: tile(2, 0xd59d76), 14: tile(0, 0xd4b28c),
  };
  const infill = (f, b) => f.facing ? undefined : fills[b.type];

  // Hoists need a high loading door, kilns need draught. The loading gate
  // and the warm strakes take the place of two decorative upper windows.
  // Retain the lintel height and allow the maker to tint the new glass.
  function loading(f, b, w, d, y) {
    const t = b.type;
    if (![1, 3, 4, 13, 14].includes(t)) return false;
    const furnace = t === 1 || t === 13, pit = t === 4;
    const color = f.lights ? f.paneTint : furnace ? lit(0xee873c) : pit ? lit(0xefb667) : glass;
    const z = d + 0.14, top = y - 0.187;
    const base = Math.max(2.46, top - 1.206), mid = (base + top) * 0.5;
    const rise = top - base, edge = 0.354 * w;
    if (furnace) {
      f.box(scorched, 0, mid, z, 1.771, rise + 0.091, 0.172);
      f.box(lead, 0, mid, z + 0.091, 1.599, rise - 0.074, 0.073);
      f.box(color, 0, mid, z + 0.132, 1.429, rise - 0.166, 0.018);
      for (let j = 0; j < 5; j++)
        f.box(iron, 0, base + rise * (j + 1) / 6, z + 0.163, 1.491, rise * 0.084, 0.094, 0.473);
      for (const i of [-1, 0, 1])
        f.box(bronze, i * 0.541, mid, z + 0.227, 0.063, rise + 0.028, 0.064);
    } else {
      f.box(char, 0, mid, z, edge * 2.138, rise, 0.173);
      f.box(color, 0, top - 0.15, z + 0.099, edge * 1.904, 0.162, 0.039);
      for (const s of sides) {
        const x = s * edge;
        f.box(oak, x * 0.497, mid - 0.093, z + 0.104, edge * 0.949, rise - 0.26, 0.131);
        f.beam(pit ? iron : post, [x * 0.922, base + 0.103, z + 0.171],
          [x * 0.081, top - 0.286, z + 0.171], 0.094);
        f.box(iron, x, mid, z + 0.169, 0.092, rise, 0.052);
        if (pit) f.box(iron, x * 0.535, mid - 0.076, z + 0.211, 0.05, rise - 0.229, 0.082);
        f.box(iron, x * 0.423, top - 0.146, z + 0.129, 0.039, 0.188, 0.042);
        f.box(trim, x * 0.142, mid - 0.052, z + 0.204, 0.147, 0.079, 0.091);
      }
      f.box(bronze, 0, base + 0.043, z + 0.215, edge * 2.07, 0.072, 0.204);
    }
    f.box(iron, 0, top - 0.011, z + 0.193, 1.826, 0.091, 0.145);
    for (const s of sides) {
      const x = s * (w + 0.067);
      if (furnace) {
        // Annealing vents form a broken band under the hood.
        for (const k of sides) {
          const a = k * d * 0.418;
          f.box(scorched, x, mid, a, 0.159, rise - 0.162, 1.037);
          f.box(color, x + 0.091 * s, mid + 0.014, a, 0.049, 0.223, 0.891);
          for (const i of [-1, 0, 1])
            f.box(iron, x + s * 0.126, mid + i * 0.148, a, 0.107, 0.077, 0.955);
        }
      } else {
        for (const k of sides) {
          const a = k * d * 0.881;
          f.beam(pit ? iron : post, [x, base, a], [x, top - 0.064, k * 0.05], 0.204);
          f.box(bronze, x + s * 0.082, base + 0.111, a * 0.936, 0.081, 0.164, 0.226);
        }
        f.box(ash, x, top + 0.021, 0, 0.144, 0.166, d * 1.896);
      }
    }
    return true;
  }

  // Extra faces on the trail-side wheels sit within the old iron tyres.
  // The interlocking hub and spoke plates read in the close walking view.
  function ore(f, d) {
    for (const x of [0.946, 1.916]) {
      const z = d + 1.272;
      f.turn(bronze, x, 0.301, z, [[0, 0.234], [0.002, 0.185]], 1, 12, pi / 2);
      f.turn(pewter, x, 0.301, z, [[0, 0.076], [0.014, 0.053], [0.014, 0.001]], 1, 6, pi / 2);
      for (let i = 0; i < 6; i++) {
        const a = i * tau / 6;
        const p = (r, k) => [x + Math.sin(a) * r + Math.cos(a) * k, 0.301 + Math.cos(a) * r - Math.sin(a) * k, z + 0.001];
        f.face(bronze, [p(0.047, 0.028), p(0.187, 0.014), p(0.187, -0.014), p(0.047, -0.028)]);
      }
      f.box(iron, x, 0.592, d + 1.195, 0.085, 0.232, 0.02);
    }
    f.box(iron, 1.429, 0.697, d + 1.186, 1.378, 0.071, 0.036);
    f.box(bronze, 1.429, 0.586, d + 1.198, 0.196, 0.196, 0.026, 0, 0, pi / 4);
    // A second, close-fitted course on the weighing skip. The cage and
    // the working cable keep their original clearance at the waterline.
    f.turn(bronze, -1.28, 0.517, 3.25, [[0.115, 0.368], [0.181, 0.381]], 1, 8);
  }
  // A break marked "light" is a real clerestory, not one unbroken
  // bright face. The smith draws air through a dark louvred monitor.
  const roofs = {
    0: { high: 2.446, east: [[0.604, 0.832], [0.851, 0.032], [1, -0.044]] },
    1: { high: 1.756, east: [[0.349, 0.885], [0.356, 0.481, "air"],
      [2.184 * 0.71 / 2.61, (1.961 * 0.29 + 0.01) / 1.756], [1, -0.185 / 1.756]] },
    3: { high: 1.958, east: [[0.501, 0.229], [0.543, 0.757, "light"], [0.913, 0.062], [1, -0.041]] },
    4: { high: 1.821, east: [[0.211, 0.927], [0.211, 0.671, "air"], [0.92, 0.041], [1, -0.043]],
      west: [[0.36, 0.752], [0.36, 0.331, "light"], [0.954, 0.061], [1, -0.046]] },
    6: { high: 1.769, east: [[0.708, 0.338], [0.728, 0.216, "air"], [1, -0.052]] },
    9: { high: 1.919, east: [[0.27, 0.956], [0.547, 0.818], [0.756, 0.612], [0.914, 0.287], [1, -0.051]] },
    12: { high: 2.297, east: [[0.476, 0.684], [0.49, 0.367, "light"], [0.903, 0.048], [1, -0.054]] },
    13: { high: 1.859, east: [[0.202, 0.973], [0.572, 0.282], [0.886, 0.133], [1, -0.053]] },
    14: { high: 2.213, east: [[0.694, 0.633], [0.864, 0.032], [1, -0.046]] },
  };

  function lightwell(f, a, b, z, side, open, t) {
    const hi = Math.max(a[1], b[1]), lo = Math.min(a[1], b[1]);
    const x = Math.abs(a[0]) > Math.abs(b[0]) ? a[0] : b[0];
    const length = z * 2 + 0.12;
    f.box(char, x - 0.073 * side, (hi + lo) * 0.5, 0, 0.134, hi - lo + 0.021, length - 0.105);
    for (const y of [hi, lo]) f.box(post, x, y, 0, 0.164, 0.112, length);
    f.box(bronze, x + 0.084 * side, hi + 0.049, 0, 0.058, 0.05, length + 0.011);
    const gap = hi - lo - 0.098;
    if (open) {
      const n = t === 6 ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const y = lo + 0.057 + (i + 0.5) * gap / n;
        f.box(i === 1 ? ash : oak, x + 0.069 * side, y, 0, 0.187, 0.049, z * 2, 0, 0, -0.406 * side);
      }
      if (t === 1)
        for (const k of [-1, 0, 1]) f.box(lit(0xce622d), x + 0.015 * side, lo + 0.14, k * 1.237, 0.055, 0.059, 0.784);
    } else {
      const tint = f.paneTint ?? glass;
      const edge = (u, v) => [x + side * 0.038, lo + 0.036 + v * gap, z * u];
      const count = t === 3 ? 6 : 8;
      for (let i = 0; i < count; i++) {
        const u = (2 * i) / count - 1, v = u + 2 / count;
        const warm = (i % 4 === 0 ? 0.18 : i % 3 ? 0.379 : 0.533);
        f.face(tint, [edge(u, 0), edge(u, 1), edge(v, 1), edge(v, 0)], undefined,
          [warm, warm * 0.33, warm * 0.39, warm]);
        if (t === 3) f.beam(oak, edge(u, 0), edge(v, 1), 0.074);
      }
      if (t === 12) f.box(iron, x + 0.072 * side, lo + 0.066 + 0.512 * gap, 0, 0.039, 0.047, length);
    }
    const n = t === 12 ? 8 : t === 3 ? 6 : 4;
    for (let i = 0; i <= n; i++)
      f.box(i % 2 ? oak : post, x + 0.068 * side, (hi + lo) * 0.5, (i * 2 / n - 1) * z,
        0.107, gap + 0.156, 0.097);
  }


  function cover(f, profile, side, y, w, d, e, z, high, roof, wall, t) {
    let a = [0, y + high];
    let v0 = 1;
    const industry = [1, 3, 4, 13].includes(t);
    for (const [u, v, kind] of profile) {
      const b = [u * e * side, y + high * v];
      if (kind) lightwell(f, a, b, z, side, kind === "air", t);
      else {
        // Rows of shingles keep roughly the same scale over the separate
        // pitches. Reset at each break so every drip course is horizontal.
        const v1 = Math.max(0.003, v0 - Math.hypot(a[0] - b[0], a[1] - b[1]) / 3.442);
        const end = side * z;
        f.face(roof, [[a[0], a[1], -end], [a[0], a[1], end], [b[0], b[1], end], [b[0], b[1], -end]],
          [[0, v0], [1, v0], [1, v1], [0, v1]], [1, 1, 0.837, 0.837]);
        v0 = v1;
        if (industry || t === 9) {
          const arched = t === 9;
          for (const k of (arched ? [-0.765, -0.249, 0.249, 0.765] : [-0.5, 0, 0.5]))
            f.beam(arched ? bronze : lead, [a[0], a[1] + 0.02, z * k],
              [b[0], b[1] + 0.02, z * k], arched ? 0.067 : 0.049);
        }
        if (v > 0 && profile.length !== 5)
          f.box(t === 0 ? trim : bronze, b[0], b[1] + 0.015, 0, 0.097, 0.091, 2 * z + 0.073);
      }
      for (const end of sides) {
        const nose = z * end;
        if (t === 1 && u === 1)
          f.beam(post, [a[0], a[1] - 0.052, nose], [b[0], b[1] - 0.052, nose], 0.202, 0.185);
        else f.beam(industry ? iron : post, [a[0], a[1] - 0.036, nose], [b[0], b[1] - 0.036, nose], 0.144);
        f.beam(t === 0 ? trim : bronze, [a[0], a[1] + 0.029, nose + end * 0.087],
          [b[0], b[1] + 0.029, nose + end * 0.087], 0.056);
        if (Math.abs(a[0] - b[0]) < 0.001 || Math.abs(a[0]) >= w) continue;
        const dz = d * end, ax = a[0], bx = side * Math.min(w, Math.abs(b[0]));
        const by = a[1] + (b[1] - a[1]) * (bx - ax) / (b[0] - ax);
        const e0 = 0.5 + 0.5 * (ax / w), e1 = 0.5 + 0.5 * (bx / w);
        const height = (h) => Math.max(0.032, (h - y) / high);
        const pts = [[ax, y - 0.024, dz], [bx, y - 0.024, dz],
          [bx, Math.max(y + 0.034, by), dz], [ax, a[1], dz]];
        const uv = [[e0, 0], [e1, 0], [e1, height(by)], [e0, height(a[1])]];
        if (side !== end) {
          pts.reverse();
          uv.reverse();
        }
        f.face(wall, pts, uv);
        if (by > y + 0.357 && profile.length < 5)
          f.box(oak, bx, (y + by) * 0.5, dz + end * 0.028, 0.09, by - y, 0.09);
      }
      if (kind) v0 = 0.759;
      a = b;
    }
    // The low forge's purlins and pair of verge beams already lie in
    // the walking grid. Retain their exact profile and bearing.
    if (t === 1) {
      for (let i = 0; i < 10; i++)
        f.box(post, side * (w + 0.13), y - 0.211, (i - 4.5) * z * 0.197, 0.496, 0.159, 0.11, 0, 0, -side * 0.29);
    } else for (let i = -4; i <= 4; i++) {
      const u = z * i / 4.229;
      f.beam(post, [side * (w - 0.066), y - 0.188, u], [side * (e - 0.069), y - 0.123, u], 0.113);
    }
    f.box(char, side * e, y - 0.154, 0, 0.11, 0.151, z * 2 + 0.13);
    f.box(bronze, side * e, y - 0.092, 0, 0.078, 0.063, z * 2 + 0.166);
    f.box(ash, side * (e - 0.278), y - 0.124, 0, 0.551, 0.051, 2 * z + 0.047);
  }

  function endwall(f, b, y, d, w, high) {
    const t = b.type;
    for (const k of sides) {
      const z = k * (d + 0.052);
      f.box(oak, 0, y + high * 0.455, z, 0.142, high * 0.914, 0.132);
      f.box(post, 0, y + 0.043, z, w * 2 + 0.068, 0.122, 0.16);
      if (f.roofline === 1) continue;
      if (t === 0 || t === 9 || t === 14) {
        if (t === 0) {
          f.box(oak, 0, y + high * 0.716, z + 0.031 * k, 3.122, 0.109, 0.159);
          for (const s of sides) {
            f.beam(bronze, [0, y + high * 0.949, z + 0.088 * k],
              [s * 1.456, y + high * 0.741, z + 0.088 * k], 0.065);
            f.beam(oak, [0, y + high * 0.685, z + 0.088 * k],
              [s * 0.662, y + 0.944, z + 0.088 * k], 0.073);
            f.box(iron, s * 0.614, y + high * 0.739, z + 0.122 * k, 0.086, 0.583, 0.046);
          }
        }
        // Broad frontages retain the central opening. A warehouse loft
        // has braced loading shutters while civic halls have lancets.
        for (const s of sides) {
          const x = s * (t === 9 ? 0.969 : 1.116);
          const a = z + k * 0.068;
          f.box(post, x, y + 0.644, a, 0.689, 1.067, 0.129);
          if (t === 14) {
            f.box(ash, x, y + 0.661, a + k * 0.081, 0.534, 0.924, 0.056);
            for (const i of sides) f.beam(sap, [x + i * 0.249, y + 0.198, a + k * 0.117],
              [x - i * 0.249, y + 1.081, a + k * 0.117], 0.061);
          } else {
            f.box(f.paneTint ?? glass, x, y + 0.629, a + k * 0.079, 0.498, 0.822, 0.063);
            f.box(iron, x, y + 0.644, a + k * 0.118, 0.056, 0.893, 0.049);
            f.box(iron, x, y + 0.761, a + k * 0.118, 0.543, 0.055, 0.044);
            if (t === 0)
              for (const i of sides) f.beam(cut, [x + i * 0.311, y + 1.036, a + 0.066 * k],
                [x, y + 1.456, a + 0.066 * k], 0.103);
          }
        }
      } else {
        const n = t === 3 ? 0.947 : 0.801;
        for (const s of sides)
          f.beam(oak, [s * n, y + 0.068, z], [s * 0.081, y + high * 0.639, z], 0.117);
        if (t === 3)
          for (const s of sides)
            f.beam(char, [s * 2.032, y + 0.046, z], [s * 1.394, y + high * 0.648, z], 0.119);
      }
    }
    if (f.gableWindow) f.gableWindow(y, d);
    else Art.townKit.aperture(f, 0, y + 0.667, d + 0.127, 0.34);
  }


  function roofLight(f, s, y, z, roof) {
    // A small pitched quoin inset into a steep mansard. The copper hood
    // and jambs follow the slope instead of floating above a second roof.
    const x = 2.059 * s;
    f.box(post, 1.874 * s, y + 0.753, z, 0.626, 0.866, 0.683);
    f.box(f.paneTint ?? glass, x + s * 0.151, y + 0.753, z, 0.088, 0.628, 0.526);
    f.box(iron, x + s * 0.216, y + 0.754, z, 0.046, 0.651, 0.057);
    f.box(iron, x + s * 0.217, y + 0.887, z, 0.046, 0.625, 0.044);
    f.box(cut, x, y + 0.373, z, 0.698, 0.137, 0.836);
    for (const a of sides) {
      f.box(roof, 1.957 * s, y + 1.307, z + a * 0.209, 0.988, 0.123, 0.56, a * 0.654);
      f.beam(trim, [s * 2.468, y + 1.487, z], [s * 2.468, y + 1.139, z + 0.462 * a], 0.074);
    }
  }
  function hall(f, y, z, roof) {
    for (const s of sides) {
      roofLight(f, s, y, 1.294, roof);
      const x = s * 1.489;
      f.box(trim, x, y + 2.088, 0, 0.084, 0.074, 2 * z - 0.027);
      f.box(iron, x, y + 2.286, 0, 0.064, 0.051, 2 * z - 0.041);
      for (let i = -4; i <= 4; i++) {
        const u = z * i * 0.247;
        f.box(bronze, x, y + 2.222, u, 0.059, i % 2 ? 0.302 : 0.477, 0.061);
        if (!(i % 2)) f.rock(trim, x, y + 2.447, u, 0.129, 0.172, 0.137);
      }
    }
  }

  function pit(f, b, y) {
    const x = -1.28;
    const t = 5.876 + (Art.upworks?.lift(b.level) ?? 0);
    const mid = y + 1.117;
    // A low hoist house beneath the headframe. Its descending west roof
    // gives the girders and ore lift daylight even on the last floor.
    f.box(post, x, mid, 0.381, 1.571, 0.188, 2.505);
    for (const u of [-0.698, 1.398]) {
      for (const s of sides) {
        const a = x + 0.629 * s;
        f.beam(ash, [a, y + 0.121, u], [a, mid + 0.25, u], 0.168);
        f.beam(oak, [a, mid + 0.112, u], [x + s * 0.179, t - 0.063, 0.339], 0.159);
        f.beam(lead, [a, mid + 0.096, u], [x, t - 0.039, u > 0 ? 2.527 : -0.988], 0.088);
        f.box(bronze, a, mid + 0.163, u, 0.225, 0.157, 0.213);
      }
      f.box(iron, x, mid + 0.243, u, 1.412, 0.104, 0.176);
    }
    f.box(ash, x, t - 0.201, 0.373, 0.777, 0.137, 0.667);
    for (const s of sides)
      f.beam(iron, [x + 0.418 * s, mid + 0.097, -0.707], [x, t - 0.054, 2.413], 0.058);
  }

  function parapet(f, y, e, d) {
    for (const s of sides) {
      const x = s * (e - 0.338);
      f.box(block, x, y + 0.223, 0, 0.313, 0.493, d * 2 + 0.068);
      for (let j = -3; j <= 3; j++) f.box(cut, x, y + 0.56, d * j * 0.301, 0.317, 0.318, 0.354);
    }
  }

  function ridge(f, b, y, z, roof) {
    if (b.type === 1) {
      // A capped draft hood above the glowing louvres, kept apart from
      // the operational firebox stack and the plume's existing position.
      f.box(lead, 0, y + 0.026, 0, 0.704, 0.081, 2 * z + 0.144);
      for (const s of sides) {
        const d = s * 1.157;
        f.turn(scorched, 0, y, d, [[0.027, 0.354], [0.222, 0.308], [0.346, 0.228]], 1, 8);
        f.turn(bronze, 0, y, d, [[0.247, 0.314], [0.306, 0.315], [0.339, 0.213]], 1, 8);
        f.turn(iron, 0, y, d, [[0.498, 0.468], [0.588, 0.446], [0.772, 0.103]], 1, 8);
        f.rock(trim, 0, y + 0.783, d, 0.188, 0.162, 0.193);
        for (const k of sides) f.box(lead, k * 0.252, y + 0.411, d, 0.078, 0.367, 0.099);
        f.box(bronze, s * 0.437, y - 0.049, 0, 0.084, 0.113, 2 * z + 0.137);
      }
      return;
    }
    if (b.type === 3) {
      for (const s of sides) {
        const x = s * 1.346;
        f.box(iron, x, y - 0.458, 0, 0.094, 0.169, 2 * z + 0.144);
        for (const k of sides) f.rock(pewter, x, y - 0.44, z * k, 0.159, 0.229, 0.176);
      }
    }
    f.box(bronze, 0, y + 0.052, 0, 0.191, 0.144, z * 2 + 0.269);
    for (let i = -4; i <= 4; i++)
      f.box(iron, 0, y + 0.053, z * i * 0.236, 0.237, 0.184, 0.068);
    for (const s of sides) {
      f.rock(trim, 0, y + 0.117, (z + 0.107) * s, 0.227, 0.221, 0.229);
      if ([0, 6, 9, 14].includes(b.type))
        f.tip(bronze, 0, y + 0.324, (z + 0.109) * s, 0.166, 0.423, 0.178);
    }
  }


  function turret(f, x, y, z, r, c) {
    const t = f.roofTrade;
    if (![1, 3, 4, 6, 12, 13, 14].includes(t)) return false;
    if (t === 1 || t === 4 || t === 13) {
      // The existing stone drum now carries an industrial stack instead
      // of a residential turret. The same drum, door and courses remain.
      const top = t === 4 ? 1.311 : t === 13 ? 2.479 : 2.161;
      f.turn(t === 4 ? block : red, x, y, z, [
        [0, 1.08 * r], [0.246, 1.076 * r], [0.343, 0.907 * r], [top - 0.291, 0.569 * r],
        [top - 0.058, 0.676 * r], [top + 0.038, 0.664 * r], [top + 0.038, 0.474 * r], [top - 0.421, 0.421 * r],
      ], 1, 12);
      f.turn(char, x, y, z, [[top - 0.274, 0.458 * r], [top - 0.273, 0.001]], 1, 12);
      for (const [p, width] of [[0.119, 1.115], [0.398, 0.94], [top - 0.277, 0.626], [top - 0.035, 0.702]])
        f.turn(p < 0.231 || p > top - 0.063 ? bronze : iron, x, y + p, z,
          [[-0.06, width * r], [0.054, width * r], [0.062, (width - 0.108) * r]], 1, 12);
      return true;
    }
    if (t === 6) {
      f.turn(cut, x, y, z, [[-0.129, r], [0.174, r * 1.31], [0.363, r * 1.31], [0.366, 0.002]], 1, 12);
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10;
        f.box(block, x + 1.116 * r * Math.sin(a), y + 0.579, z + 1.116 * r * Math.cos(a),
          0.327, 0.501, 0.273, 0, a);
      }
      f.rod(iron, x, y + 1.096, z, 0.081, 1.52, 0.087);
      f.tip(trim, x, y + 1.995, z, 0.18, 0.354, 0.178);
      return true;
    }
    // Short louvred drums atop the grain, sail and freight stacks.
    f.turn(post, x, y, z, [[0, r * 1.134], [0.266, r * 1.114], [0.409, r], [1.031, r]], 1, 12);
    f.turn(slate(c), x, y, z, [[0.91, r * 1.357], [1.114, r * 1.261],
      [1.573, 0.363], [1.721, 0.026]], 1, 12);
    for (const h of [0.356, 0.598, 0.862])
      f.turn(h === 0.862 ? bronze : iron, x, y + h, z, [[0, r * 1.124], [0.074, r * 1.123]], 1, 12);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10;
      f.box(t === 14 ? f.paneTint ?? glass : ash, x + 0.989 * r * Math.sin(a), y + 0.657,
        z + 0.989 * r * Math.cos(a), 0.248, 0.421, 0.065, 0, a);
    }
    f.rock(green, x, y + 1.786, z, 0.253, 0.33, 0.247);
    return true;
  }

  function lay(f, b, w, d, y, c, wall) {
    const profile = roofs[b.type];
    if (!profile) return false;
    f.roofTrade = b.type;
    const e = w + 0.426, z = d + 0.407;
    const roof = slate(c), high = profile.high;
    cover(f, profile.west || profile.east, -1, y, w, d, e, z, high, roof, wall, b.type);
    cover(f, profile.east, 1, y, w, d, e, z, high, roof, wall, b.type);
    endwall(f, b, y, d, w, high);
    if (b.type === 0) hall(f, y, z, roof);
    if (b.type === 4) pit(f, b, y);
    if (b.type === 6) parapet(f, y, e, d);
    f.ridge?.(y, e, z, high, c, wall);
    if (!f.roofline) ridge(f, b, y + high, z, roof);
    return true;
  }
  function oven(f, h) {
    const p = f.group.userData.flue;
    f.box(red, p.x, h + 1.746, p.z, 0.488, 0.863, 0.523);
    f.box(cut, p.x, h + 1.841, p.z, 0.551, 0.093, 0.574);
    f.box(block, p.x, h + 2.116, p.z, 0.607, 0.163, 0.638);
    f.box(iron, p.x, h + 2.209, p.z, 0.396, 0.063, 0.417);
    p.y = h + 2.337;
  }
  // Each stall owns half a covered market. Shorten only the inward ribs
  // so the two fabric slopes terminate at a shared lead-lined gutter. The
  // finial posts and the dimensions out towards the street stay unchanged.
  function marketRib(x, span) {
    const reach = Math.abs(x) - 0.074;
    return x < 0 ? Math.min(reach, span) : Math.max(-reach, span);
  }
  function gutter(f, t, z, top) {
    f.box(post, 0, t - 0.108, z, 0.248, 0.196, 3.276);
    f.box(lead, 0, t + 0.011, z, 0.274, 0.047, 3.365);
    for (const side of sides) {
      f.box(bronze, side * 0.117, t + 0.049, z, 0.042, 0.071, 3.368);
      const brace = z + side * 1.298;
      f.box(iron, 0, t - 0.097, brace, 0.345, 0.317, 0.112);
      f.box(trim, 0, t + 0.079, brace, 0.329, 0.036, 0.115);
      const k = 0.574, at = k * Math.SQRT1_2;
      const y = t + (1 - k) * (top - 0.137) - 0.077 * k;
      for (const s of sides) {
        f.rock(pewter, s * 0.11, t + 0.098, brace, 0.051, 0.063, 0.051);
        f.beam(oak, [0, t - 0.134, brace], [s * (1.221 - 1.56 * at), y, z + side * 2.255 * at], 0.095);
      }
      f.box(lead, 0, t - 0.035, z + side * 1.691, 0.244, 0.088, 0.128, side * 0.321);
    }
  }
  return { lay, turret, oven, infill, loading, ore, marketRib, gutter };
})();
