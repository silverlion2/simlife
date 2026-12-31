"use strict";
// Carvings are built into the same atlases and mesh batches as the houses.
// A building can change its roof, trade, facing and windows independently.
Art.quarterwork = (() => {
  const { pi, tau, tile, alloy, lit } = Art;
  const { block, granite, cut, oak, post, char, iron, bronze, trim, glass } = Art.townKit;
  const flanks = [-1, 1];
  const lead = alloy(0x34363d),
    verdigris = alloy(0x487370),
    brass = alloy(0xe2b975),
    slate = tile(4, 0x576170),
    mortar = tile(4, 0x6f655e),
    frost = tile(4, 0xd6d1bf);
  // The first UV coordinate follows a single course. Mapping the whole
  // stone atlas onto each bevel makes the joints shimmer from the plaza.
  const bed = [
    [0.25, 0.29],
    [0.57, 0.29],
    [0.57, 0.53],
    [0.25, 0.53],
  ];
  const marks = new WeakMap();

  // Keep offsets during assembly, before patina creates private materials.
  // The weak keys let a replacement house and its old buffers leave together.
  const offset = (f, paint) => f.parts.get(paint.material)?.p.length ?? 0;
  function mark(f, cloth, start, x, z) {
    const end = offset(f, cloth ? block : glass);
    if (end === start) return;
    let record = marks.get(f.group);
    if (!record) {
      record = { flags: [], lights: [], last: -Infinity };
      marks.set(f.group, record);
    }
    const list = cloth ? record.flags : record.lights;
    list.push({ start, end, x, phase: x * 1.63 + z * 3.09 });
  }
  // Store the rest pose and two phase coefficients per moving axis.
  // Sampling a gust then takes four trig calls per piece, not per vertex.
  // The pinned edge and duplicate seam vertices share the same phase.
  function weights(piece, pos, cloth) {
    const { start, end, x, phase } = piece;
    const terms = new Float32Array((end - start) * 2);
    for (let i = start, j = 0; i < end; i += 3, j += 6) {
      const u = pos[i] - x;
      const h = cloth ? Math.max(0, u) : Math.max(0, pos[i + 1] - 0.779);
      const wave = cloth ? 7.64 * u + 1.48 * (pos[i + 1] - pos[start + 1]) + phase : u * 13.44;
      const a = cloth ? wave + 0.64 + pi / 2 : wave + h * 11.35;
      const b = cloth ? wave : wave * 1.53 - h * 4.59;
      const first = h * (cloth ? 0.049 : 0.139),
        second = h * (cloth ? 0.123 : 0.198);
      const k = cloth ? i + 1 : i;
      terms[j] = pos[k];
      terms[j + 1] = first * Math.sin(a);
      terms[j + 2] = first * Math.cos(a);
      terms[j + 3] = pos[k + 1];
      terms[j + 4] = second * Math.sin(b);
      terms[j + 5] = second * Math.cos(b);
    }
    return terms;
  }
  function ripple(piece, pos, cloth, t, seed) {
    const terms = (piece.terms ??= weights(piece, pos, cloth));
    const a = seed - t * (cloth ? 6.26 : 8.13),
      b = cloth ? a : a * 1.53;
    const breeze = cloth ? 0.79 + 0.21 * Math.sin(t * 2.04 + seed) : 1;
    const c = Math.cos(a) * breeze,
      s = Math.sin(a) * breeze;
    const v = cloth ? c : Math.cos(b),
      w = cloth ? s : Math.sin(b);
    for (let i = piece.start + (cloth ? 1 : 0), j = 0; j < terms.length; i += 3, j += 6) {
      pos[i] = terms[j] + terms[j + 1] * c + terms[j + 2] * s;
      pos[i + 1] = terms[j + 3] + terms[j + 4] * v + terms[j + 5] * w;
    }
  }
  function touch(record, node, cloth, t, seed) {
    if (!node?.visible) return;
    const attr = node.geometry.attributes[cloth ? "position" : "color"];
    const list = cloth ? record.flags : record.lights;
    attr.clearUpdateRanges();
    for (const piece of list) {
      const { start, end, phase } = piece;
      if (cloth) ripple(piece, attr.array, true, t, seed);
      else {
        const base = (piece.base ??= attr.array.slice(start, end));
        const key = seed + phase;
        const glow = 1 + 0.052 * Math.sin(t * 4.06 + key) + 0.031 * Math.sin(t * 9.61 - key * 2);
        for (let j = 0; j < base.length; j++) attr.array[start + j] = base[j] * glow;
      }
      attr.addUpdateRange(start, end - start);
    }
    attr.needsUpdate = true;
    if (!cloth && record.fire) {
      const { start, end } = record.fire;
      const pos = node.geometry.attributes.position;
      ripple(record.fire, pos.array, false, t, seed);
      pos.clearUpdateRanges();
      pos.addUpdateRange(start, end - start);
      pos.needsUpdate = true;
    }
  }
  function animate(group, t, step) {
    const record = marks.get(group);
    if (!record || !group.visible || (t >= record.last && t - record.last < step)) return;
    record.last = t;
    const seed = 0.43 * group.position.x - 0.72 * group.position.z;
    if (record.flags.length) {
      record.canvas ??= group.children.find(
        (o) => o.geometry?.attributes.sails || o.material === block.material
      );
      touch(record, record.canvas, true, t, seed);
    }
    if (record.lights.length) {
      record.lit ??= group.children.find(
        (o) => o.geometry?.attributes.pane || o.material === glass.material
      );
      touch(record, record.lit, false, t, seed);
    }
  }
  function update(v, t) {
    if (!v.feedback || v.frozen || v.south || v.stroll?.steady || v.landscape?.visible === false) return;
    if (v.software && !v.stroll) return;
    const step = v.quality === "fast" ? 1 / 16 : 1 / 28;
    animate(v.cityTerrain, t, step);
    if (v.houses?.visible) for (const g of v.houses.children) animate(g, t, step);
  }

  // One continuous vault. The outer coping and the lip of the inner
  // moulding follow the same radii on each dressed block. The old six
  // lantern hangers can dock in the bearings even before they are earned.
  const angle = pi / 19;
  function arch(f) {
    const p = (a, r, depth) => [Math.sin(a) * r, 3.34 + Math.cos(a) * r, -11.2 + depth];
    const start = offset(f, glass);
    for (let i = -9; i <= 9; i++) {
      const a = angle * i,
        left = a - angle * 0.5,
        right = a + angle * 0.5;
      const face = (paint, r, d, s, e, inset = 0, ao) =>
        f.face(
          paint,
          [p(left + inset, r, d), p(right - inset, r, d), p(right - inset, s, e), p(left + inset, s, e)],
          bed,
          ao
        );
      const sole = i ? 3.087 : 2.936;
      const crown = i ? 4.332 : 4.501;
      const tint = Math.abs(i) % 3;
      const slab = [cut, frost, granite][tint];
      // Back arch, coffered soffit and the shadow beneath the nosing.
      face(granite, 4.237, -0.679, 3.124, -0.679);
      face(cut, 3.124, -0.679, sole, -0.588);
      face(granite, sole, -0.588, sole, -0.369);
      face(mortar, sole, -0.369, sole + 0.034, -0.331);
      face(slate, sole + 0.034, -0.331, sole + 0.034, 0.318);
      face(bronze, sole + 0.034, 0.318, sole, 0.362);
      face(slab, sole, 0.362, sole, 0.63);
      face(granite, sole, 0.63, sole + 0.078, 0.747);
      face(mortar, sole + 0.078, 0.747, 3.294, 0.708);
      face(mortar, 3.294, 0.708, 4.084, 0.708);
      face(mortar, 4.084, 0.708, crown - 0.101, 0.747);
      face(slab, crown - 0.101, 0.747, crown, 0.631);
      face(granite, crown, 0.631, crown, -0.588);
      face(slab, crown, -0.588, 4.237, -0.679);
      // Separate chisel cuts leave a dark hairline at the radial joints.
      face(slab, sole + 0.079, 0.752, 3.245, 0.764, 0.0039, [0.64, 0.82, 1.13, 1.05]);
      face(brass, 3.245, 0.764, 3.286, 0.734);
      face(iron, 3.286, 0.734, 3.338, 0.717);
      face(slab, 3.334, 0.718, 4.036, 0.718, 0.0035, [0.62, 0.83, 1.03, 0.87]);
      face(iron, 4.036, 0.717, 4.085, 0.757);
      face(brass, 4.085, 0.757, 4.126, 0.77);
      face(slab, 4.126, 0.77, crown - 0.101, 0.751, 0.0038, [0.86, 0.94, 1.17, 1.02]);
      face(lead, crown - 0.077, 0.739, crown + 0.035, 0.639, 0.003);
      face(slate, crown + 0.035, 0.639, crown + 0.035, -0.593, 0.003);
      // A narrow raised rib runs underneath the arch. The cap overlaps
      // the two adjacent blocks, as does the matching bronze strap.
      if (i && Math.abs(i) < 9) f.box(iron, ...p(a, sole, 0), 0.062, 0.053, 0.83, 0, 0, -a);
      if (i && !(i % 2) && Math.abs(i) < 7) {
        face(slate, 3.316, 0.727, 4.056, 0.727, 0.018);
        f.box(iron, ...p(a, 3.691, 0.768), 0.162, 0.926, 0.119, 0, 0, -a);
        f.box(bronze, ...p(a, 3.694, 0.807), 0.356, 0.356, 0.083, 0, 0, pi / 4 - a);
        f.box(verdigris, ...p(a, 3.694, 0.844), 0.281, 0.281, 0.036, 0, 0, pi / 4 - a);
        f.rock(brass, ...p(a, 3.694, 0.864), 0.17, 0.17, 0.097);
        for (const r of [3.298, 4.086]) f.rock(brass, ...p(a, r, 0.831), 0.091, 0.098, 0.045);
      } else if (i) {
        // Weathered brass leaves pointing towards the keystone.
        const dir = Math.sign(i);
        for (const k of flanks) {
          const x = a + 0.057 * dir;
          const tip = p(a - 0.05 * dir, 3.68, 0.742);
          f.face(verdigris, [p(x, 3.68 + k * 0.249, 0.734), tip, p(a, 3.68 + k * 0.051, 0.769)]);
          f.face(bronze, [
            p(x, 3.68 + k * 0.249, 0.734),
            p(x, 3.68 + k * 0.172, 0.74),
            p(a, 3.68 + k * 0.051, 0.769),
          ]);
        }
      }
    }
    // The central stone is cut longer than its neighbours. A single
    // faceted drop remains visible until covered by the player's windrose.
    for (const k of flanks) {
      const a = (k * angle) / 2;
      f.face(
        granite,
        [p(a, 2.938, -0.587), p(a, 2.938, 0.631), p(a, 3.148, 0.69), p(a, 3.148, -0.656)],
        bed
      );
      f.face(
        granite,
        [p(a, 4.322, -0.596), p(a, 4.322, 0.731), p(a, 4.534, 0.638), p(a, 4.534, -0.593)],
        bed
      );
      f.box(iron, ...p(a, 3.049, 0), 0.069, 0.261, 1.284, 0, 0, -a);
    }
    f.box(lead, 0, 7.053, -10.409, 0.289, 1.378, 0.104);
    f.box(verdigris, 0, 7.05, -10.358, 0.562, 0.562, 0.09, 0, 0, pi / 4);
    for (const k of flanks) {
      f.face(brass, [
        [k * 0.348, 7.05, -10.3],
        [0, 7.673, -10.318],
        [0, 7.05, -10.2],
      ]);
      f.face(bronze, [
        [k * 0.348, 7.05, -10.3],
        [0, 6.504, -10.318],
        [0, 7.05, -10.2],
      ]);
    }
    for (const k of flanks) {
      const vertex = [0.117 * k, 7.05, -10.186];
      for (const j of flanks) {
        const point = [0, 7.05 + j * 0.243, -10.192];
        f.face(verdigris, [vertex, point, [0, 7.05 + j * 0.323, -10.258], [0.168 * k, 7.05, -10.259]]);
        f.face(lit(k === j ? 0x92f6de : 0x54c7ca), [vertex, point, [0, 7.05, -10.124]]);
      }
    }
    mark(f, false, start, 0, -10.179);
  }

  // Inlaid slate treads. The paired rails point towards the north road;
  // the middle of each stair stays clear for the hero's selection ring.
  function steps(f, k) {
    const y = 0.088 + k * 0.064,
      z = -8.1 - k * 0.39;
    for (const s of flanks) {
      const x = s * 2.322;
      const p = (u, v, lift = 0.01) => [x + u, y + lift, z + v];
      f.face(
        slate,
        [
          p(-0.231, 0.223, 0.005),
          p(0.231, 0.223, 0.005),
          p(0.231, -0.184, 0.005),
          p(-0.231, -0.184, 0.005),
        ],
        bed,
        [0.99, 1.18, 0.61, 0.51]
      );
      for (const d of flanks) {
        const a = 0.212 * d,
          b = 0.247 * d;
        f.face(bronze, [p(a, 0.226), p(b, 0.226), p(b, -0.172), p(a, -0.172)]);
        const c = p(0, -0.131);
        f.face(d > 0 ? trim : bronze, [p(0, 0.016), p(d * 0.162, 0.097), c]);
        f.face(verdigris, [p(0, 0.168), p(d * 0.074, 0.093), p(0, 0.061)]);
      }
    }
  }

  // The stone follows the original twelve facets exactly, including
  // waist height where the street camera measures walking clearance.
  function drum(f, x, y, z, r) {
    const rise = (y - 1.66 - 0.57) / 7;
    const palette = [block, granite, frost, granite, block, granite, mortar];
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12,
        b = ((j + 1) * tau) / 12;
      const p = (t, h) => [x + Math.sin(t) * r, h, z + Math.cos(t) * r];
      for (let i = 0; i < 7; i++) {
        const h = 0.57 + rise * i,
          top = h + rise;
        const m = palette[(j * 5 + i * 3 + j * i) % 7];
        const u = (j % 4) * 0.184,
          v = (i % 5) * 0.167;
        f.face(
          m,
          [p(a, h), p(b, h), p(b, top - 0.023), p(a, top - 0.023)],
          [
            [u, v],
            [u + 0.238, v],
            [u + 0.238, v + 0.183],
            [u, v + 0.183],
          ],
          [0.66, 0.59, 0.94, 1.07]
        );
        f.face(mortar, [p(a, top - 0.023), p(b, top - 0.023), p(b, top), p(a, top)], bed);
      }
    }
    f.turn(
      block,
      x,
      y,
      z,
      [
        [-1.66, r],
        [-0.51, r],
      ],
      1,
      12
    );
    f.turn(
      granite,
      x,
      y,
      z,
      [
        [-2.241, r],
        [-2.117, r * 1.089],
        [-1.76, r * 1.103],
      ],
      1,
      12
    );
    f.turn(
      verdigris,
      x,
      y,
      z,
      [
        [-1.765, r * 1.104],
        [-1.704, r * 1.16],
      ],
      1,
      12
    );
  }

  // Coal-black reveals and a two-colour glass light, set deep under
  // a peaked stone hood. Each bay sits tangent to the watch gallery.
  function watch(f, x, y, z, r, blue, port) {
    const start = offset(f, glass);
    const flame = blue ? lit(0x69e7f5) : glass;
    const spark = f.lights ? f.paneTint : lit(blue ? 0xdbfeff : 0xffdf90);
    for (let j = 0; j < 8; j++) {
      // At the two springings the arch itself supports the gallery.
      if (port && j === (x < 0 ? 2 : 6)) continue;
      const a = (j * tau) / 8,
        s = Math.sin(a),
        c = Math.cos(a);
      const p = (u, h, d) => [x + (s * d + c * u) * r, y + h, z + (c * d - s * u) * r];
      const box = (paint, u, h, d, w, height, depth) =>
        f.box(paint, ...p(u, h, d), w * r, height, depth * r, 0, a);
      const panel = (paint, w, h, t, d, shade) =>
        f.face(paint, [p(-w, h, d), p(w, h, d), p(w, t, d), p(-w, t, d)], undefined, shade);
      box(char, 0, -1.032, 1.008, 0.543, 0.893, 0.119);
      panel(iron, 0.214, -1.435, -0.651, 1.078);
      panel(flame, 0.151, -1.377, -0.829, 1.092, [0.62, 0.49, 1.16, 1.39]);
      f.face(
        flame,
        [p(-0.151, -0.819, 1.092), p(0.151, -0.819, 1.092), p(0, -0.604, 1.092)],
        [
          [0, 0.53],
          [1, 0.53],
          [0.5, 1],
        ],
        [1.39, 1.16, 0.52]
      );
      for (const side of flanks) {
        const u = side * 0.216;
        f.face(
          granite,
          [p(u, -1.373, 1.12), p(u * 0.75, -1.373, 1.077), p(u * 0.75, -0.824, 1.077), p(u, -0.771, 1.12)],
          bed
        );
        f.face(
          cut,
          [p(u, -1.373, 1.12), p(u * 1.22, -1.373, 1.12), p(u * 1.22, -0.769, 1.12), p(u, -0.771, 1.12)],
          bed
        );
        f.beam(cut, p(u * 1.21, -0.819, 1.111), p(0, -0.464, 1.111), 0.071, 0.079);
        f.face(bronze, [
          p(0, -0.866, 1.119),
          p(side * 0.154, -1.069, 1.119),
          p(side * 0.154, -1.115, 1.119),
          p(0, -0.915, 1.119),
        ]);
        f.face(iron, [
          p(0, -1.311, 1.121),
          p(side * 0.154, -1.069, 1.121),
          p(side * 0.154, -1.115, 1.121),
          p(0, -1.348, 1.121),
        ]);
      }
      panel(iron, 0.187, -0.894, -0.857, 1.125);
      f.face(spark, [
        p(0, -1.201, 1.106),
        p(0.091, -1.095, 1.106),
        p(0, -0.977, 1.106),
        p(-0.091, -1.095, 1.106),
      ]);
      box(cut, 0, -1.437, 1.092, 0.635, 0.104, 0.249);
      box(bronze, 0, -1.514, 1.097, 0.441, 0.057, 0.178);
      box(oak, 0, -0.178, 1.126, 0.186, 0.376, 0.199);
      f.beam(bronze, p(0, -0.388, 1.128), p(0, -0.084, 1.456), 0.095);
      if (port) {
        box(verdigris, 0, -1.841, 1.084, 0.325, 0.244, 0.114);
        f.face(iron, [p(-0.17, -1.946, 1.144), p(0.17, -1.946, 1.144), p(0, -2.133, 1.102)]);
        f.face(brass, [
          p(0, -2.014, 1.16),
          p(0.077, -1.903, 1.16),
          p(0, -1.77, 1.16),
          p(-0.077, -1.903, 1.16),
        ]);
      }
    }
    mark(f, false, start, x, z);
  }

  // Flat lead strips between panes, cut in the local plane of a window.
  // Their frames, caps and the stone around the opening have real depth.
  function line(f, paint, p, u, v, x, y, depth, width) {
    const scale = width / (2 * Math.hypot(x - u, y - v));
    const a = (y - v) * scale,
      b = (u - x) * scale;
    f.face(paint, [
      p(u + a, v + b, depth),
      p(x + a, y + b, depth),
      p(x - a, y - b, depth),
      p(u - a, v - b, depth),
    ]);
  }
  function rose(f, x, y, z, r) {
    const trade = f.quarter.type,
      guild = trade === 0,
      forge = trade === 1;
    const size = guild ? 1.104 : 1;
    const paint = f.lights ? f.paneTint : forge ? lit(0xff862c) : glass;
    const middle = f.lights ? f.paneTint : lit(guild ? 0x8bf0fa : 0xffe4a8);
    const start = offset(f, glass);
    const p = (u, v, d) => [x + u * r * size, y + v * r * size, z + d];
    const radial = (angle, radius, depth) => p(Math.sin(angle) * radius, Math.cos(angle) * radius, depth);
    const n = guild ? 8 : forge ? 10 : 6;
    f.rod(char, x, y, z, r * size * 2.37, 0.152, r * size * 2.37, pi / 2);
    f.rod(paint, x, y, z + 0.077, r * size * 1.945, 0.082, r * size * 1.945, pi / 2);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        b = ((j + 1) * tau) / n,
        mid = (a + b) / 2;
      for (const [left, right] of [
        [a, mid],
        [mid, b],
      ]) {
        const ring = (c, r0, d0, r1, d1) =>
          f.face(c, [
            radial(left, r0, d0),
            radial(right, r0, d0),
            radial(right, r1, d1),
            radial(left, r1, d1),
          ]);
        ring(forge ? iron : bronze, 0.88, 0.124, 0.989, 0.165);
        ring(forge ? bronze : trim, 0.989, 0.165, 1.042, 0.168);
        ring(forge ? iron : bronze, 1.042, 0.168, 1.147, 0.078);
      }
      if (forge) {
        // Cogs around a four-piece furnace light.
        f.box(iron, ...radial(a, 1.143, 0.083), 0.103, 0.131, 0.113, 0, 0, -a);
        f.rock(trim, ...radial(a, 1.104, 0.154), 0.046, 0.046, 0.033);
        f.face(bronze, [
          radial(mid - 0.106, 0.926, 0.128),
          radial(mid + 0.106, 0.926, 0.128),
          radial(mid, 0.707, 0.149),
        ]);
      } else if (guild) {
        const tip = radial(a, j % 2 ? 0.641 : 0.928, 0.165);
        f.face(trim, [p(0, 0, 0.178), radial(a - 0.456, 0.351, 0.148), tip]);
        f.face(iron, [p(0, 0, 0.178), tip, radial(a + 0.456, 0.351, 0.148)]);
        f.face(bronze, [
          radial(a + 0.151, 0.898, 0.13),
          radial(mid, 0.641, 0.135),
          radial(b - 0.151, 0.898, 0.13),
          radial(mid, 0.926, 0.13),
        ]);
        f.rock(bronze, ...radial(a, 1.106, 0.124), 0.071, 0.074, 0.058);
      } else {
        // Six lobes like a blossom. A fresh pane replaces the dark fan
        // of spokes while keeping the same joiner-selected glass colour.
        const point = radial(a, 0.219, 0.16);
        for (const k of flanks) {
          const b = a + k * 0.245;
          f.face(iron, [
            point,
            radial(b, 0.64, 0.138),
            radial(b + k * 0.116, 0.618, 0.138),
            radial(a + k * 0.17, 0.209, 0.148),
          ]);
          f.face(bronze, [
            radial(b, 0.64, 0.138),
            radial(a, 0.931, 0.136),
            radial(a + k * 0.16, 0.933, 0.136),
            radial(b + k * 0.116, 0.618, 0.138),
          ]);
        }
      }
    }
    if (forge) {
      // Branching wrought iron follows the contour of the central flame.
      const edges = [
        [-0.049, -0.82],
        [-0.465, -0.375],
        [-0.453, 0.341],
        [-0.279, 0.091],
        [0.022, 0.872],
        [0.331, 0.224],
        [0.492, -0.219],
        [0.245, -0.607],
        [-0.049, -0.82],
      ];
      for (let j = 1; j < edges.length; j++) line(f, iron, p, ...edges[j - 1], ...edges[j], 0.143, 0.116);
      f.face(middle, [
        p(-0.072, -0.647, 0.152),
        p(0.23, -0.218, 0.152),
        p(0.005, 0.264, 0.152),
        p(-0.174, -0.283, 0.152),
      ]);
    } else {
      f.rock(iron, x, y, z + 0.171, r * 0.638, r * 0.632, 0.124);
      f.rock(middle, x, y, z + 0.217, r * 0.343, r * 0.436, 0.095);
    }
    f.glow(x, y, z + 0.237, forge && !f.lights ? 0xff6e29 : 0xffae5f, 1.441, 0.42);
    mark(f, false, start, x, z);
  }

  function transom(f, x, z, r) {
    const trade = f.quarter.type,
      hall = trade === 0,
      forge = trade === 1;
    const start = offset(f, glass);
    const flame = f.lights ? f.paneTint : forge ? lit(0xff8c38) : glass;
    const p = (u, v, d) => [x + u * r, 1.488 + v * r, z + d];
    const radial = (a, length, d) => p(Math.cos(a) * length, Math.sin(a) * length, d);
    const n = hall ? 10 : forge ? 9 : 8;
    for (let i = 0; i < n; i++) {
      const a = (pi * i) / n,
        b = (pi * (i + 1)) / n;
      const u = a + 0.056,
        v = b - 0.056;
      f.face(iron, [p(0, 0, 0.168), radial(a, 0.42, 0.168), radial(b, 0.42, 0.168)]);
      f.face(iron, [
        radial(a, 0.42, 0.168),
        radial(a, 0.836, 0.168),
        radial(b, 0.836, 0.168),
        radial(b, 0.42, 0.168),
      ]);
      if (!forge)
        f.face(
          flame,
          [
            radial(u, 0.214, 0.177),
            radial(a + 0.022, 0.698, 0.177),
            radial(b - 0.022, 0.698, 0.177),
            radial(v, 0.214, 0.177),
          ],
          [
            [0.3, 0.22],
            [0.05, 0.83],
            [0.85, 0.83],
            [0.71, 0.24],
          ],
          [1.26, 0.78, 0.68, 0.94]
        );
      f.face(forge ? iron : bronze, [
        radial(a, 0.717, 0.179),
        radial(a, 0.844, 0.197),
        radial(b, 0.844, 0.197),
        radial(b, 0.717, 0.179),
      ]);
      if (hall || forge)
        f.face(hall ? trim : bronze, [
          radial(a, 0.836, 0.198),
          radial(b, 0.836, 0.198),
          radial((a + b) / 2, 0.886, 0.192),
        ]);
    }
    if (forge) {
      // A shuttered vent over the furnace door.
      for (let i = 0; i < 4; i++) {
        const h = 0.044 + 0.167 * i,
          left = Math.sqrt(0.711 ** 2 - h ** 2);
        const right = Math.sqrt(0.711 ** 2 - (h + 0.101) ** 2);
        const louvres =
          i === 3
            ? [
                [-1, 0],
                [0, 1],
              ]
            : [[-1, 1]];
        for (const [u, v] of louvres) {
          f.face(flame, [
            p(u * left, h, 0.177),
            p(v * left, h, 0.177),
            p(v * right, h + 0.101, 0.177),
            p(u * right, h + 0.101, 0.177),
          ]);
          f.box(
            bronze,
            ...p((u + v) * right * 0.5, h + 0.125, 0.188),
            (v - u) * right * r,
            0.021,
            0.049,
            0.226
          );
        }
      }
      f.box(iron, ...p(0, 0.386, 0.202), 0.058, 0.804 * r, 0.031);
    }
    mark(f, false, start, x, z);
    // A dark separation between the door leaves, strap hinges and
    // chamfering around the threshold. All within the original stiles.
    f.box(char, x, 0.91, z + 0.168, 0.035, 1.083, 0.017);
    f.box(bronze, x, 1.488, z + 0.184, r * 1.743, 0.033, 0.042);
    f.box(iron, x, 1.475, z + 0.194, 0.14, 0.14, 0.042, 0, 0, pi / 4);
    f.rock(trim, x, 1.488, z + 0.214, 0.081, 0.092, 0.039);
    for (const k of flanks) {
      for (const h of [0.618, 1.446]) {
        const a = x + k * r;
        f.box(iron, a, h, z + 0.172, 0.083, 0.194, 0.087);
        const b = h + (h < 1 ? 0.159 : -0.159);
        f.face(bronze, [
          [a, h, z + 0.199],
          [x + k * r * 0.767, h, z + 0.196],
          [x + k * r * 0.612, b, z + 0.189],
          [x + k * r * 0.741, b, z + 0.189],
        ]);
        f.rock(trim, x + k * r * 0.683, b, z + 0.196, 0.047, 0.049, 0.033);
      }
      if (hall) {
        const a = x + k * r * 0.424;
        f.box(iron, a, 1.071, z + 0.186, 0.198, 0.198, 0.044, 0, 0, pi / 4);
        if (k === -1) {
          f.hoop(trim, a, 1.073, z + 0.239, 0.074, 0.02, 0, 0, 0, 12);
          f.rod(bronze, a, 1.129, z + 0.224, 0.088, 0.132, 0.088, pi / 2);
        }
      }
    }
  }

  function casement(f, x, y, z, w, h, shutter) {
    const p = (u, v, d) => [x + w * u, y + h * v, z + d];
    const hall = f.quarter.type === 0;
    const rise = hall ? 0.264 : 0.203;
    for (const k of flanks) {
      const u = k * 0.249;
      for (const s of flanks) {
        // Two pointed lights, shaded at the corners of the reveal.
        const rim = u + s * 0.206;
        f.face(char, [p(rim, 0.484, 0.113), p(u, 0.484, 0.113), p(rim, rise, 0.113)], bed);
        line(f, bronze, p, rim, rise, u, 0.464, 0.128, 0.048);
        line(f, iron, p, rim, rise, u, 0.094, 0.126, 0.033);
        if (hall) line(f, bronze, p, rim, -0.29, u, -0.098, 0.119, 0.041);
      }
      f.face(trim, [
        p(u, 0.171, 0.141),
        p(u - 0.064, 0.267, 0.141),
        p(u, 0.35, 0.141),
        p(u + 0.064, 0.267, 0.141),
      ]);
      f.box(bronze, ...p(0.505 * k, -0.021, 0.144), 0.078, 0.086, 0.036);
      if (shutter) {
        for (let j = -2; j <= 2; j++)
          f.face(
            post,
            [
              p(0.989 * k, 0.104 * j, 0.089),
              p(0.628 * k, 0.104 * j, 0.089),
              p(0.628 * k, 0.104 * j - 0.046, 0.113),
              p(0.989 * k, 0.104 * j - 0.046, 0.113),
            ],
            bed,
            [0.58, 0.61, 1.11, 1.03]
          );
      }
    }
    f.box(iron, x, y - 0.021 * h, z + 0.117, w, 0.039, 0.044);
    f.box(oak, x, y + 0.524 * h, z + 0.151, w + 0.252, 0.065, 0.141, 0.242);
    f.box(bronze, x, y + 0.503 * h, z + 0.205, w + 0.298, 0.025, 0.051);
  }

  // The side windows are the most exposed in the overhead view. Fit
  // a sloped drip cap, splayed cheeks and a lozenge in the middle light.
  function sideLight(f, side, w, z) {
    const p = (u, h, d) => [side * (w + d), h, z - u * side];
    const start = offset(f, glass);
    f.light(0xf69e42, ...p(0, 1.352, 0.15), 0.024, 0.978, 0.667);
    mark(f, false, start, w * side, z);
    for (const k of flanks) {
      const u = k * 0.344;
      f.face(
        oak,
        [p(u, 0.861, 0.162), p(0.389 * k, 0.861, 0.204), p(0.389 * k, 1.878, 0.204), p(u, 1.878, 0.162)],
        bed
      );
      for (const sign of flanks) {
        // Split the sloping lead at its midpoint. A single diagonal can
        // overfill a whole 3x3 box in the conservative walkability raster.
        const mid = 1.361 + 0.1435 * sign;
        line(f, iron, p, 0, 1.361 + 0.287 * sign, u / 2, mid, 0.184, 0.031);
        line(f, iron, p, u / 2, mid, u, 1.361, 0.184, 0.031);
        f.face(bronze, [p(u, 1.361, 0.199), p(u, 1.361 + 0.116 * sign, 0.199), p(0.238 * k, 1.361, 0.199)]);
      }
    }
    f.box(post, ...p(0, 1.918, 0.123), 0.147, 0.092, 0.929, 0, 0, -side * 0.25);
    f.box(bronze, ...p(0, 1.886, 0.189), 0.044, 0.041, 0.952);
    f.face(trim, [p(0, 1.252, 0.206), p(0.071, 1.361, 0.206), p(0, 1.47, 0.206), p(-0.071, 1.361, 0.206)]);
  }

  function hearth(f, x, z) {
    const start = offset(f, glass);
    const hot = lit(0xffed94),
      red = lit(0xfa4518),
      coal = lit(0xf07627);
    for (let i = -4; i <= 4; i++) {
      const a = x + i * 0.097;
      const h = 0.493 - Math.abs(i) * 0.063 + 0.07 * Math.cos(i * 3.74);
      const lean = i % 2 ? 0.041 : -0.059;
      // Two interleaved briars of flame. A finer white core rises from
      // each coal and tapers away before the ochre outer tongue.
      f.sweep(
        red,
        [
          [a, 0.715, z + 0.799, 0.085],
          [a + lean, 0.721 + h * 0.46, z + 0.798, 0.073],
          [a - lean * 0.29, 0.732 + h * 0.82, z + 0.812, 0.036],
          [a - lean * 0.69, 0.728 + h, z + 0.825, 0.001],
        ],
        5
      );
      f.sweep(
        i % 2 ? coal : hot,
        [
          [a, 0.704, z + 0.844, 0.058],
          [a + lean, 0.711 + h * 0.341, z + 0.864, 0.042],
          [a - lean * 0.11, 0.721 + h * 0.672, z + 0.868, 0.001],
        ],
        5
      );
    }
    const end = offset(f, glass);
    mark(f, false, start, x, z);
    marks.get(f.group).fire = { start, end, x };
    // Heat in the bed is steady. Only the rising tips need uploads.
    for (let i = -4; i <= 4; i++) {
      const a = x + i * 0.101;
      f.rock(i % 2 ? coal : hot, a, 0.748, z + 0.881, 0.203, i % 2 ? 0.186 : 0.234, 0.141);
      f.rock(red, a + 0.021, 0.719, z + 0.938, 0.111, 0.079, 0.062);
    }
    for (const k of flanks) {
      f.box(iron, x + k * 0.376, 0.88, z + 0.948, 0.064, 0.403, 0.046);
      f.rock(bronze, x + k * 0.376, 1.071, z + 0.945, 0.107, 0.137, 0.059);
      f.box(iron, x + k * 0.721, 1.402, z + 0.696, 0.103, 0.514, 0.092);
      f.box(bronze, x + k * 0.721, 1.248, z + 0.712, 0.152, 0.059, 0.113);
    }
    f.box(iron, x, 1.542, z + 0.875, 0.212, 0.186, 0.058);
    f.box(bronze, x, 1.559, z + 0.904, 0.128, 0.128, 0.035, 0, 0, pi / 4);
    f.rock(trim, x, 1.554, z + 0.926, 0.074, 0.074, 0.054);
  }

  // A cut anvil in relief, including the heel, horn and hollowed waist.
  function sign(f, x, z) {
    const p = (u, v, d = 0.088) => [x + u, 1.934 + v, z + d];
    const course = (paint, a, b, c, d, h, y, lift = 0.091) =>
      f.face(paint, [p(a, h, lift), p(b, h, lift), p(d, y, lift), p(c, y, lift)]);
    for (const k of flanks) {
      course(bronze, -0.443, 0.443, -0.443, 0.443, k * 0.224, k * 0.249, 0.072);
      course(iron, k * 0.437, k * 0.461, k * 0.437, k * 0.461, -0.239, 0.238, 0.073);
      for (const j of flanks) {
        f.face(bronze, [p(k * 0.421, j * 0.221), p(k * 0.309, j * 0.221), p(k * 0.421, j * 0.133)]);
      }
      // Stitched hangers turn around the two original rods.
      course(iron, k * 0.274, k * 0.338, k * 0.274, k * 0.338, 0.199, 0.277, 0.079);
      f.face(trim, [p(k * 0.419, -0.017), p(k * 0.378, 0.061), p(k * 0.337, -0.017), p(k * 0.378, -0.095)]);
    }
    course(trim, -0.301, 0.175, -0.301, 0.175, 0.082, 0.149);
    course(bronze, -0.206, 0.146, -0.287, 0.175, 0.035, 0.081);
    course(trim, -0.139, 0.085, -0.232, 0.146, -0.027, 0.036);
    course(trim, -0.153, 0.086, -0.139, 0.085, -0.059, -0.027);
    course(bronze, -0.212, 0.151, -0.153, 0.086, -0.123, -0.059);
    course(trim, -0.251, 0.189, -0.224, 0.165, -0.163, -0.121);
    f.face(trim, [p(0.148, 0.036), p(0.249, 0.055), p(0.325, 0.14), p(0.148, 0.115)]);
    f.face(brass, [p(0.151, 0.092), p(0.324, 0.141), p(0.151, 0.12)]);
  }

  // A beaten brass swallow and a verdigris tail on the common ridge.
  // The vane never replaces a roof or a coat of arms chosen by the player.
  function vane(f, h) {
    const z = 0.957;
    const a = 0.115 * Math.sin(f.quarter.site * 1.683) + 0.352 * Math.sign(Frost.plots[f.quarter.site].x);
    const c = Math.cos(a),
      s = Math.sin(a);
    const p = (u, v, d = 0) => [c * u + d * s, h + v, z - s * u + d * c];
    f.turn(
      bronze,
      0,
      h,
      z,
      [
        [0.031, 0.136],
        [0.156, 0.135],
        [0.247, 0.052],
      ],
      1,
      8
    );
    f.box(iron, 0, h + 0.413, z, 0.043, 0.597, 0.043);
    f.rock(trim, 0, h + 0.341, z, 0.113, 0.154, 0.113);
    f.box(bronze, ...p(0, 0.413), 0.854, 0.048, 0.044, 0, a);
    f.face(trim, [p(0.371, 0.318), p(0.636, 0.416), p(0.371, 0.509), p(0.42, 0.412)]);
    for (const k of flanks) {
      f.face(verdigris, [
        p(-0.376, 0.409),
        p(-0.568, 0.413),
        p(-0.667, 0.413 + k * 0.122),
        p(-0.497, 0.413 + k * 0.122),
      ]);
      f.face(trim, [p(-0.087, 0.61), p(-0.071, 0.713), p(-0.383, 0.662 + k * 0.124)]);
      f.face(k < 0 ? bronze : trim, [
        p(-0.023, 0.69),
        p(-0.247, 0.826, k * 0.23),
        p(-0.348, 1.104, k * 0.438),
        p(0.141, 0.772),
      ]);
    }
    f.face(verdigris, [p(-0.223, 0.663), p(0.08, 0.583), p(0.26, 0.694), p(0.092, 0.784)]);
    f.face(trim, [p(0.093, 0.666), p(0.441, 0.713), p(0.219, 0.782), p(0.111, 0.748)]);
    f.rock(iron, ...p(0.202, 0.735), 0.044, 0.044, 0.056);
  }
  function frontage(f, b, y, d) {
    if (b.type === 1 && !f.roofline && f.roofTrade === 1) {
      // Copper rain caps over the two existing extraction hoods. A ring
      // of hot louvres sits below each lip, visible from the square.
      const top = y + 1.756;
      const start = offset(f, glass);
      for (const k of flanks) {
        const z = k * 1.157;
        f.turn(
          iron,
          0,
          top,
          z,
          [
            [0.331, 0.258],
            [0.511, 0.292],
          ],
          1,
          8
        );
        f.turn(
          bronze,
          0,
          top,
          z,
          [
            [0.499, 0.468],
            [0.529, 0.483],
            [0.562, 0.467],
          ],
          1,
          8
        );
        for (let j = 0; j < 8; j++) {
          const a = (tau * j) / 8,
            u = Math.sin(a),
            v = Math.cos(a);
          const p = (t, h) => [u * 0.283 + v * t, top + h, z + v * 0.283 - u * t];
          f.face(lit(0xff8737), [p(-0.062, 0.368), p(0.062, 0.368), p(0.062, 0.47), p(-0.062, 0.47)]);
          f.beam(trim, [u * 0.451, top + 0.575, z + v * 0.451], [0, top + 0.807, z], 0.021);
        }
      }
      mark(f, false, start, 0, d);
      return;
    }
    if (b.type === 2) {
      if (!f.roofline && !f.arms) vane(f, y + 2.064);
      // Gold couching follows the nine points of the awning.
      const edge = (u, h, depth) => [1.275 + u, 2.288 + h, d + depth];
      for (let i = -4; i <= 4; i++) {
        const u = 0.194 * i;
        for (const s of flanks) {
          line(f, bronze, edge, u + s * 0.087, -0.595, u, -0.678, 1.136, 0.016);
          if (i % 2 === 0)
            f.face(trim, [
              edge(u, -0.469, 1.139),
              edge(u + s * 0.034, -0.557, 1.139),
              edge(u, -0.616, 1.139),
            ]);
        }
      }
      if (f.roofline || f.arms) return;
      for (const k of flanks) {
        // A carved wooden valance fits between the upright and the gable.
        const p = (u, v, depth) => [u * k, y + v, d + depth];
        f.face(post, [p(1.207, 0.069, 0.134), p(0.687, 0.069, 0.134), p(0.687, 0.553, 0.134)], bed);
        line(f, bronze, p, 0.693, 0.473, 1.096, 0.098, 0.159, 0.044);
        f.face(verdigris, [
          p(0.751, 0.116, 0.16),
          p(0.854, 0.157, 0.16),
          p(0.919, 0.282, 0.16),
          p(0.772, 0.219, 0.16),
        ]);
        f.rock(trim, ...p(0.822, 0.185, 0.179), 0.079, 0.088, 0.054);
      }
    }
    if (b.type !== 0 || f.roofline || f.roofTrade !== 0) return;
    const start = offset(f, glass);
    for (const k of flanks) {
      const x = 1.116 * k;
      const p = (u, v, depth) => [x + u, y + v, d + depth];
      f.face(f.paneTint ?? glass, [p(-0.232, 1.039, 0.202), p(0.232, 1.039, 0.202), p(0, 1.35, 0.202)]);
      for (const s of flanks) {
        line(f, bronze, p, 0, 0.834, 0.228 * s, 1.016, 0.239, 0.028);
        line(f, iron, p, 0, 1.28, s * 0.219, 1.031, 0.237, 0.036);
        f.box(bronze, ...p(0.246 * s, 0.148, 0.254), 0.098, 0.141, 0.107);
      }
      f.box(cut, ...p(0, 0.174, 0.226), 0.816, 0.096, 0.22);
      f.box(bronze, ...p(0, 1.348, 0.255), 0.145, 0.145, 0.092, 0, 0, pi / 4);
      f.rock(trim, ...p(0, 1.348, 0.306), 0.071, 0.089, 0.05);
    }
    mark(f, false, start, 0, d);
  }

  // The two foot piers stay open at both ends. Hemp stays below the
  // walking slice and ties into the actual gunwale of each moored skiff.
  function mooring(f, x, z, direction, post, gunwale) {
    const hemp = 0xb18b61;
    for (let i = 0; i < 6; i++) {
      const a = z + i * direction;
      f.sweep(
        hemp,
        [
          [x, 0.699, a, 0.031],
          [x, 0.582 + (i % 3) * 0.024, a + direction * 0.5, 0.027],
          [x, 0.699, a + direction, 0.031],
        ],
        3
      );
    }
    const pin = z + post * direction;
    const [u, v, w] = gunwale;
    f.sweep(
      hemp,
      [
        [x, 0.689, pin, 0.037],
        [x * 0.712 + u * 0.288, 0.384, pin * 0.712 + w * 0.288, 0.032],
        [x * 0.413 + u * 0.587, 0.196, pin * 0.413 + w * 0.587, 0.028],
        [u, v, w, 0.029],
      ],
      3
    );
    f.rock(bronze, u, v + 0.031, w, 0.143, 0.127, 0.164);
  }

  return {
    arch,
    steps,
    drum,
    watch,
    rose,
    transom,
    casement,
    sideLight,
    mark,
    offset,
    update,
    hearth,
    sign,
    frontage,
    mooring,
  };
})();
