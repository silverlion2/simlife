"use strict";
// Seen from the sound, the east facades of Old Town are on the right
// and the South Embankment is on the left. Turn both shores through a
// single quarter-turn so all the player's roads, lots and doors line up.
Art.soundfront = (() => {
  const { T, Form, pi, tile, lit } = Art;
  const { sin, cos, abs, max, min, hypot, exp } = Math;
  const B = FrostBorough, scale = 0.42, cell = scale * B.cell;
  const across = (z) => -9 + (z - 31.8) * scale, inland = (x) => 134.7 - x * scale;
  const sides = [-1, 1];
  const salt = tile(2, 0xd1c2a7, 1.32), sill = tile(2, 0x938578), reef = tile(4, 0x605c57);
  const wood = tile(0, 0x936136), pine = tile(0, 0xca9056), oak = tile(0, 0x583c31);
  const chalk = tile(1, 0xe9d6b5), copper = tile(3, 0x4b9591, 1.43), blue = tile(3, 0x4d719a, 1.21);
  const gilt = tile(1, 0xf7b75b, 1.45), iron = tile(0, 0x384451), brick = tile(2, 0xbb6441);
  const canvas = tile(1, 0x9e3b26), pale = tile(1, 0xe7d6a4), earth = tile(4, 0x9c916c);
  const leaf = [0x526239, 0x436445, 0x748144, 0x987132, 0x396451].map((c) => tile(1, c));
  const walls = [chalk, tile(2, 0xd4a266), brick, tile(1, 0x8bb9ad), salt, wood];
  const hearth = lit(0xffbc60), amber = lit(0xff9242), flame = lit(0xffecac);
  const lanterns = [hearth, amber, flame];
  const cone = new T.ConeGeometry(0.5, 1, 6);
  const post = new T.CylinderGeometry(0.5, 0.5, 1, 7);
  const oct = new T.OctahedronGeometry(0.5);
  function tree(f, x, y, z, h, n) {
    const hue = leaf[n % 5];
    f.box(oak, x, y + h * 0.24, z, 0.09, h * 0.48, 0.09);
    if (n % 3) {
      f.mesh(cone, hue, x, y + h * 0.51, z, h * 0.51, h * 0.57, h * 0.51);
      f.mesh(cone, leaf[(n + 1) % 5], x, y + h * 0.749, z, h * 0.369, h * 0.531, h * 0.369);
    } else {
      f.rock(hue, x, y + h * 0.65, z, h * 0.74, h * 0.78, h * 0.71, 0.3, n, 0.2);
      f.mesh(oct, leaf[(n + 2) % 5], x + h * 0.16, y + h * 0.64, z, h * 0.62, h * 0.63, h * 0.61);
    }
  }
  // Local +Z is the front. Bake transformed vertices directly into the
  // same two buffers, even when every single lot has a different plan.
  function plot(f, x, y, z, a) {
    const dx = sin(a), dz = cos(a);
    const point = (u, v, w) => [x + dz * u + dx * w, y + v, z - dx * u + dz * w];
    function box(c, u, v, w, width, height, depth) {
      f.box(c, ...point(u, v, w), width, height, depth, 0, a);
    }
    function face(c, ...verts) {
      f.face(c, verts.map((p) => point(...p)));
    }
    // Interior faces are never seen through opaque storeys. Keep just
    // the four facades, and shade the sills against the course below.
    function floor(c, w, d, lo, hi, rim = false) {
      for (const s of sides) {
        const u = s * w, v = s * d;
        f.face(c, [point(-u, lo, v), point(u, lo, v), point(u, hi, v), point(-u, hi, v)],
          undefined, rim ? undefined : [0.603, 0.603, 1, 1]);
        f.face(c, [point(u, lo, v), point(u, lo, -v), point(u, hi, -v), point(u, hi, v)],
          undefined, rim ? undefined : [0.603, 0.603, 1, 1]);
      }
    }
    function beam(c, p, q, size) {
      f.beam(c, point(...p), point(...q), size);
    }
    function pane(c, u, v, w, width, height, side = 0) {
      const s = side ? 0 : w > 0 ? 1 : -1;
      const l = (i, j) => [u + i * s, v + j, w - i * side];
      const r = width / 2, t = height / 2;
      if (width < 0.19 && height > 0.17) {
        const y = (i, j) => [u + i * s - 0.007 * side, v + j, w - i * side - 0.007 * s];
        face(oak, y(-r - 0.051, -t - 0.04), y(r + 0.051, -t - 0.04),
          y(r + 0.051, t + 0.04), y(-r - 0.051, t + 0.04));
      }
      face(c, l(-r, -t), l(r, -t), l(r, t), l(-r, t));
    }
    // Two equal gables, a short hipped ridge or a four-sided spire.
    function roof(c, w, d, h, rise, span, trim) {
      const t = h + rise;
      for (const s of sides) {
        const l = [-w * s, h, d * s], r = [w * s, h, d * s];
        const end = [w * s, h, -d * s], peak = [span * s, t, 0];
        if (span) face(c, l, r, peak, [-span * s, t, 0]);
        else face(c, l, r, peak);
        face(span >= w ? chalk : c, r, end, peak);
        if (trim) {
          beam(trim, l, [-span * s, t, 0], 0.058);
          beam(trim, r, peak, 0.058);
        }
      }
      if (span) box(trim || oak, 0, t, 0, span * 2 + 0.06, 0.079, 0.078);
      else f.mesh(oct, gilt, ...point(0, t + 0.045, 0), 0.15, 0.243, 0.15);
    }
    return { point, box, face, floor, beam, pane, roof };
  }
  function house(f, x, y, z, angle, w, d, h, color, plaster, style) {
    const { point, box, pane, roof, face, floor } = plot(f, x, y, z, angle);
    const { floors, shape, type, ridge, trim, old, seed } = style;
    const paint = tile(3, color, 1.72);
    const tall = shape === 4;
    floor(sill, w + 0.018, d + 0.018, 0, 0.221, true);
    floor(plaster, w, d, 0.207, h);
    const door = min(0.426, w * 0.56);
    box(oak, 0, 0.32, d, door, 0.635, 0.069);
    pane(style.shut ? iron : amber, 0, 0.518, d + 0.04, door * 0.68, 0.101);
    if (old || style.porch >= 2) {
      box(style.porch === 3 ? canvas : paint, 0, 0.69, d + 0.107, w * 1.15, 0.09, 0.29);
      for (const s of sides) box(wood, w * s * 0.472, 0.348, d + 0.208, 0.055, 0.69, 0.055);
    }
    for (let i = 0; i < floors; i++) {
      const level = (h / floors) * (i + 0.556);
      for (const s of sides) {
        const light = style.shut ? iron : lanterns[(seed + s + 2 + i) % 3];
        pane(light, s * w * 0.631, level, d + 0.012, 0.164, 0.274);
        pane(light, s * w * 0.526, level, -d - 0.012, 0.165, 0.268);
        for (const end of sides)
          pane(end === s || style.shut ? light : hearth, s * (w + 0.012), level, d * 0.5 * end, 0.177, 0.241, s);
        if (trim >= 2) {
          const u = s * (w + 0.007), lo = max(0.213, i * h / floors), hi = h * (i + 1) / floors - 0.08;
          face(oak, [u, lo, -0.026 * s], [u, lo, 0.026 * s], [u, hi, 0.026 * s], [u, hi, -0.026 * s]);
          for (const end of sides) {
            const edge = d * 0.96 * end;
            face(oak, [u, hi, edge], [u, hi - 0.074, edge], [u, hi - 0.271, 0.014 * end], [u, hi - 0.209, 0.014 * end]);
          }
        }
      }
      const y = h * (i + 1) / floors;
      floor(trim === 3 ? pine : oak, w + 0.032, d + 0.033, y - 0.101, y, true);
    }
    if (trim || old) for (const s of sides) for (const end of sides) {
      const u = s * (w + 0.011), v = end * (d + 0.011);
      const l = u - 0.076 * s, r = v - 0.076 * end;
      face(oak, [l, 0.217, v], [u, 0.217, v], [u, h, v], [l, h, v]);
      face(oak, [u, 0.217, v], [u, 0.217, r], [u, h, r], [u, h, v]);
    }
    const span = shape === 2 ? w * 0.46 : tall ? 0 : w + 0.11;
    const rise = (tall ? 1.61 : shape === 1 ? 1.35 : 0.934) * min(w, d) + 0.19;
    roof(paint, w + 0.11, d + 0.096, h, rise, span, old ? oak : null);
    if (shape === 3) {
      const p = plot(f, x, y, z, angle + pi / 2);
      p.roof(paint, d + 0.102, w * 0.671, h + 0.012, rise * 0.873, d + 0.102, null);
    }
    if (ridge === 2 && !old) for (const end of sides) {
      box(plaster, end * w * 0.5, h + rise * 0.374, d * 0.619, 0.26, 0.328, 0.234);
      pane(style.shut ? iron : hearth, end * w * 0.5, h + rise * 0.393, d * 0.619 + 0.128, 0.14, 0.21);
      box(paint, end * w * 0.5, h + rise * 0.374 + 0.171, d * 0.619, 0.348, 0.085, 0.326);
    }
    if (ridge === 1 || (ridge === 2 && old)) for (const end of ridge === 1 ? [-1] : sides) {
      const u = end * w * 0.58, w0 = d * 0.205;
      box(brick, u, h + rise * 0.595, w0, 0.195, rise * 1.193 + 0.14, 0.187);
      box(salt, u, h + rise * 1.192 + 0.065, w0, 0.246, 0.14, 0.223);
    }
    if (ridge === 3 || tall) box(gilt, 0, h + rise + 0.229, 0, 0.048, 0.53, 0.048);
    if (ridge === 4) {
      const b = h + rise * 0.94;
      box(chalk, 0, b, 0, w * 0.89, 1.06, d * 0.952);
      box(style.shut ? iron : hearth, 0, b + 0.39, 0, w * 0.894, 0.342, d * 0.96);
      roof(paint, w * 0.608, d * 0.66, b + 0.578, 0.753, 0, oak);
    }
    if (old && type === 8) {
      const center = point(0, h * 0.947, d + 0.39);
      for (let i = 0; i < 4; i++) {
        const a = 0.49 + i * pi / 2;
        f.beam(pale, center, point(cos(a) * 1.4, h * 0.947 + sin(a) * 1.4, d + 0.39), 0.177);
      }
      f.mesh(oct, gilt, ...center, 0.4, 0.42, 0.419);
    }
  }
  const ground = 1.94;
  function oldTown(f, s) {
    const left = across(-30), right = across(27.5);
    const mid = 0.5 * (left + right), width = right - left;
    f.box(reef, mid, 0.534, 134.7, width, 2.749, 20.83);
    // Cast short segments from the shared street atlas. A single slab
    // would stretch individual cobbles into ten-metre bands in a dive.
    const slab = (c, x, z, w, d, h) => f.face(c, [
      [x - w, h, z + d], [x + w, h, z + d], [x + w, h, z - d], [x - w, h, z - d],
    ]);
    for (let i = 0; i < 16; i++) {
      const x = left + width * (i + 0.5) / 16;
      for (let j = -6; j <= 6; j++) {
        const grass = (i < 3 || abs(j) > 5) && (i + j) % 3;
        slab(grass ? leaf[1] : earth, x, 134.7 + j * 1.6, width / 32, 0.8, ground);
      }
      slab(salt, x, 134.7, width / 32 - 0.004, 0.752, ground + 0.019);
      for (const side of sides) {
        slab(side > 0 ? salt : sill, x, 134.7 + side * 4.788, width / 32, 0.232, ground + 0.012);
        slab(sill, x, 134.7 + side * 8.032, width / 32, 0.291, ground + 0.014);
        const z = 134.7 + 10.38 * side;
        f.box(sill, x, 0.574, z, width / 16 - 0.021, 2.736, 0.262);
        f.box(salt, x, 1.987, z, width / 16, 0.163, 0.301);
        f.box(oak, x, 1.581, z + 0.11 * side, 0.18, 1.137, 0.212);
        if (i % 3 === 0) {
          f.box(iron, x, 2.451, z, 0.075, 0.84, 0.073);
          f.box(amber, x, 2.881, z, 0.189, 0.236, 0.184);
          f.mesh(cone, copper, x, 3.082, z, 0.314, 0.201, 0.315);
        }
      }
    }
    for (let i = 0; i <= 5; i++) {
      const x = across(-17.05 + i * 7.5);
      for (let j = 0; j < 10; j++)
        slab(salt, x, 126.6 + j * 1.8, 0.246, 0.9, ground + 0.016);
    }
    for (const [i, p] of Frost.plots.entries())
      if (s.civic?.paving?.[i]) slab(salt, across(p.z), inland(p.x), 1.324, 1.32, ground + 0.022);
    const built = new Set();
    for (const b of s.buildings) {
      const p = Frost.plots[b.site], m = Frost.townPaths.house(b);
      const guild = b.type === 5 || b.type === 7;
      built.add(b.site);
      const h = (b.type === 0 ? 2.429 : guild ? 3.36 : b.type === 8 ? 2.176 : 1.536) + 0.356 * (b.level - 1);
      house(f, across(p.z), ground, inland(p.x), m.angle + pi / 2, m.w * scale, m.d * scale,
        h, Art.roofs[b.skin], b.style === 1 ? salt : b.style === 2 ? brick : chalk, {
          floors: guild || h > 2.7 ? 3 : 2,
          shape: guild ? 4 : b.type === 0 ? 2 : b.style,
          ridge: !b.type ? 4 : guild ? 3 : b.type === 1 || b.type === 9 ? 2 : 1,
          old: true, type: b.type, seed: b.site, trim: 2
        });
    }
    for (const [i, p] of Frost.plots.entries())
      if (!built.has(i)) tree(f, across(p.z) + sin(i * 2) * 0.45, ground, inland(p.x), 1.62 + cos(i) * 0.61, i + 1);
    // Windbreaks follow the cliff edge above the western sea wall.
    for (let i = 0; i < 17; i++) {
      const x = left + 0.84 + cos(i * 5) * 0.59, z = 125.4 + 1.13 * i;
      tree(f, x, ground, z, 2.776 + 1.79 * sin(i * 1.082), i + 3);
      f.rock(reef, left - 0.1, 0.25, z, 2.7, 3.1 - 0.52 * cos(i), 2.98, -0.57, i);
    }
    const center = across((27.5 + B.shore) / 2), length = (B.shore - 27.5) * scale;
    for (let j = 0; j < 13; j++)
      f.box(j % 4 ? wood : pine, center + length * (j - 6) / 13, 1.791, 134.7, length / 13 - 0.009, 0.27, 1.634);
    for (const side of sides) {
      f.box(pine, center, 2.16, 134.7 + side * 0.82, length, 0.07, 0.059);
      for (let j = -2; j <= 2; j++) {
        const x = center + length * j / 4.19;
        f.box(oak, x, 0.791, 134.7 + side * 0.82, 0.16, 2.87, 0.18);
        f.box(hearth, x, 2.228, 134.7 + side * 0.82, 0.168, 0.144, 0.172);
      }
    }
  }
  function quayLot(f, t, x, z) {
    const type = t.k, spec = B.types[type], color = B.colors[t.c];
    const w = spec.w * cell / 2 - 0.212, d = spec.d * cell / 2 - 0.237;
    const a = (1 + t.r) * pi / 2, { point, box, roof } = plot(f, x, ground, z, a);
    const craft = t.craft || "", slate = tile(3, color, 1.74);
    const trade = type >= 11 || type === 2 || type === 5 || type === 6;
    const trim = B.deeds.building(t);
    if (!type || type === 17) {
      const lamp = +craft[2] || 0;
      const paving = [t.l === 1 ? wood : salt, sill, brick, copper, reef, pine][+craft[0] || 0];
      box(paving, 0, 0.012, 0, cell - 0.018, 0.045, cell - 0.018);
      if (lamp >= 2 || (!lamp && t.at % 5 === 2)) {
        for (let i = lamp === 6 ? 1 : 0; i >= 0; i--) {
          const u = (lamp % 2 === i ? -1 : 1) * 0.62, v = (lamp < 4 || i ? -1 : 1) * 0.62;
          box(iron, u, 0.46, v, 0.054, 0.838, 0.052);
          box(hearth, u, 0.95, v, 0.131, 0.177, 0.132);
        }
      }
      if (!type) return;
    }
    if (type === 10 || type === 21) {
      const plant = type === 10 || !craft ? 1 : +craft[1];
      box([leaf[0], salt, sill, brick, copper, reef][+craft[0] || 0], 0, 0.032, 0, cell - 0.02, 0.071, cell - 0.02);
      if (plant === 1) tree(f, x, ground + 0.066, z, 1.683, t.at);
      else if (plant === 2 || plant === 5) {
        for (const s of sides) {
          box(wood, s * 0.37, 0.485, 0, 0.11, 0.84, 0.11);
          box(amber, s * 0.37, 0.916, 0, 0.114, 0.107, 0.114);
        }
        roof(plant === 5 ? slate : leaf[0], 0.575, 0.428, 0.97, 0.551, 0, null);
      } else if (plant) {
        const radius = plant === 6 ? 0.07 : 0.36;
        f.mesh(post, plant === 4 ? salt : iron, x, ground + 0.49, z, radius, 0.863, radius);
        f.rock(plant === 6 ? hearth : plant === 3 ? copper : salt, x, ground + 1, z, 0.432, 0.365, 0.425);
      }
      if (+craft[2]) box(+craft[2] === 2 ? leaf[1] : oak, 0, 0.227, -0.704, 1.45, 0.421, 0.076);
      return;
    }
    const u = w + 0.169, v = d + 0.199;
    f.face(type === 4 ? earth : sill, [
      point(-u, 0.026, v), point(u, 0.026, v), point(u, 0.026, -v), point(-u, 0.026, -v),
    ]);
    if (type === 4) {
      for (let j = -3; j <= 3; j++) box(j % 3 ? pine : gilt, j * 0.4, 0.184, 0, 0.296, 0.272, 2.64);
      return;
    }
    if (type === 16 || type === 17) {
      for (const s of sides) box(sill, s * 0.56, 0.636, 0, 0.446, 1.26, 0.57);
      if (type === 16) box(sill, 0, 0.557, 0, 0.678, 1.092, 0.55);
      box(type === 17 ? slate : salt, 0, 1.254, 0, 1.547, 0.27, 0.738);
      return;
    }
    if (type === 2 || type === 3) {
      for (const s of sides) for (const end of sides)
        box(oak, s * 0.41, 0.537, end * 0.372, 0.063, 1.013, 0.069);
      box(type === 2 ? salt : pine, 0, 0.229, 0, 0.839, 0.366, 0.753);
      box(hearth, 0, 0.88, 0, 0.21, 0.308, 0.225);
      roof(slate, 0.631, 0.617, 1.04, type === 2 ? 0.876 : 0.445, type === 2 ? 0 : 0.626, null);
      return;
    }
    const tower = type === 7 || type === 18;
    const home = type === 1, atelier = home && !!craft;
    const floors = home ? (+craft[1] || 1 + trim) : tower ? 4 : (type === 14 ? 3 : 2);
    const h = home ? (1.913 + (floors - 1) * 1.301) * scale :
      (tower ? 2.87 : type === 14 ? 2.468 : spec.w === 3 ? 1.951 : 1.384) + trim * 0.294;
    house(f, x, ground, z, a, w, d, h, color,
      atelier ? walls[+craft[2]] : trade ? salt : chalk, {
        floors, seed: t.at, type, shut: home && !t.h,
        trim: atelier ? +craft[3] : min(2, trim),
        shape: atelier ? +craft[0] : tower ? 4 : home ? (trim > 1 ? 2 : 0) : 2,
        ridge: atelier ? +craft[6] : (type === 14 || type === 13 ? 4 : trade && type !== 18 ? 1 : 0),
        porch: atelier ? +craft[4] : 0,
      });
  }
  function embankment(f, s) {
    const tiles = (s.civic?.south || B.initial()).tiles;
    const taken = B.ownerMap(tiles);
    // Build the island out of exact runs of land. In particular its
    // harbour indentations must stay open beside waterfront businesses.
    for (let row = 0; row < B.height; row++) {
      let start = -1;
      const x = across(B.shore + (row + 0.5) * B.cell);
      for (let i = 0; i <= B.width; i++) {
        const at = row * B.width + i;
        if (i < B.width && B.land(at)) {
          if (start < 0) start = i;
          if (!taken?.[at]) {
            const z = inland(B.point(at).x);
            if (sin(at * 541.72) > 0.258) tree(f, x + 0.122 * cos(at), ground, z, 0.979 + abs(sin(at * 432.6)) * 1.468, at);
            else if (at % 4 === 0) f.rock(leaf[at % 4], x, ground, z, 0.928, 0.836, 0.867, 0, at);
          }
          continue;
        }
        if (start < 0) continue;
        const x0 = inland(B.point(row * B.width + start).x) + cell / 2;
        const end = x0 - (i - start) * cell;
        f.box(reef, x, 0.465, (end + x0) / 2, cell, 2.776, x0 - end);
        for (let j = start; j < i; j++) {
          const z = x0 - (j - start + 0.5) * cell, k = row * B.width + j;
          const h = cell / 2;
          f.face(leaf[k % 3], [[x - h, ground, z + h], [x + h, ground, z + h],
            [x + h, ground, z - h], [x - h, ground, z - h]]);
        }
        for (const s of sides) {
          const z = s < 0 ? end : x0;
          f.box(sill, x, 0.89, z, cell, 1.985, 0.131);
          f.box(salt, x, 1.858, z + s * 0.046, cell, 0.139, 0.125);
          f.box(wood, x + 0.656, 0.878, z + s * 0.096, 0.181, 2.163, 0.161);
        }
        start = -1;
      }
    }
    for (const t of tiles) {
      const p = B.point(t.at), [width, depth] = B.sizeOf(t.k, t.r);
      quayLot(f, t, across(p.z + B.cell * (depth - 1) / 2), inland(p.x + B.cell * (width - 1) / 2));
    }
  }
  function light(f, x, y, z, size) {
    const h = size * 1.45;
    f.mesh(post, iron, x, y - h * 0.504, z, size * 1.23, 0.078, size * 1.23);
    f.mesh(post, flame, x, y, z, size, h, size);
    f.mesh(cone, copper, x, y + h * 0.73, z, size * 1.51, h * 0.62, size * 1.51);
    f.mesh(oct, gilt, x, y + h * 1.025, z, 0.073, 0.152, 0.073);
    for (const s of sides) f.box(iron, x + size * s * 0.43, y, z, 0.04, h, 0.046);
    f.glints.push(x, y, z - size * 0.61);
  }
  function landing(f, side) {
    const x = -9 + side * 3.2;
    for (const s of sides) {
      const edge = x + s * 0.754;
      f.box(oak, edge, 0.153, 113.797, 0.123, 0.218, 9.995);
      for (let i = 0; i <= 4; i++) {
        const z = 108.936 + i * 2.337, height = i ? 0.869 : 1.43;
        f.mesh(post, wood, edge, (height - 0.923) / 2, z, 0.218, height + 0.923, 0.218, 0, i);
        f.mesh(post, iron, edge, height - 0.156, z, 0.231, 0.12, 0.231);
        f.mesh(post, pine, edge, height - 0.045, z, 0.232, 0.073, 0.232);
        if (i === 0 && side !== s) light(f, edge, height + 0.235, z, 0.309);
        if (i > 1 && i <= 3) {
          f.beam(oak, [edge, -0.189, z], [edge, 0.181, z - 0.779], 0.115);
          // Hemp lifeline on the outboard rail, a clear gap to unload.
          if (side === s) {
            const mid = [edge + s * 0.016, 0.52, z - 1.166];
            f.beam(pine, [edge, 0.749, z], mid, 0.042);
            f.beam(pine, mid, [edge, 0.749, z - 2.337], 0.042);
          }
        }
      }
    }
    // Tar at the tide line, knees supporting the doubled edge girders,
    // and a cross bearer on each pair of piles.
    for (let i = 0; i <= 4; i++) {
      const z = 108.936 + i * 2.337;
      f.box(wood, x, 0.113, z, 1.772, 0.201, 0.141);
      for (const s of sides) {
        const edge = x + 0.754 * s;
        f.mesh(post, iron, edge, -0.321, z, 0.253, 0.255, 0.253);
        f.beam(oak, [edge, -0.312, z], [x + s * 0.179, 0.129, z], 0.104);
        if (!i) {
          f.beam(pine, [edge, -0.333, z + 0.08], [edge, 0.149, z + 0.871], 0.141);
          for (const y of [0.413, 0.47, 0.528])
            f.mesh(post, pine, edge, y, z, 0.235, 0.047, 0.235);
        }
      }
    }
    for (let i = 0; i < 24; i++)
      f.box(i % 3 === 0 ? pine : wood, x + sin(i * 9) * 0.024, 0.306, 108.922 + i * 0.35, 1.66, 0.118, 0.338);
    for (let i = 0; i < 5; i++)
      f.box(sill, x, 0.31 + i * 0.135, 117.32 + i * 0.326, 1.64, 0.37, 0.32);
    for (let i = 0; i < 2; i++) {
      const u = x + side * (i ? 0.28 : 0.34), z = 115.84 - i * 0.591;
      f.box(pine, u, 0.627, z, 0.56, 0.521, 0.525);
      for (const c of sides) f.box(oak, u + 0.207 * c, 0.629, z, 0.05, 0.544, 0.546);
      f.beam(oak, [u - 0.201, 0.401, z - 0.277], [u + 0.201, 0.84, z - 0.277], 0.05);
    }
  }
  function sentry(f, s) {
    const x = -9 + s * 2.216, z = 120.381;
    f.rod(sill, x, 2.579, z, 1.59, 3.113, 1.59);
    f.rod(salt, x, 1.262, z, 1.794, 0.424, 1.794);
    for (const h of [1.538, 3.314, 3.997])
      f.rod(salt, x, h, z, 1.737, 0.135, 1.737);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      const p = plot(f, x, 0, z, a);
      p.box(oak, 0, 2.653, 0.752, 0.241, 0.892, 0.115);
      p.pane(hearth, 0, 2.657, 0.82, 0.148, 0.697);
      p.box(iron, 0, 2.731, 0.836, 0.174, 0.043, 0.026);
      p.beam(oak, [0, 3.489, 0.774], [0, 4.109, 0.989], 0.094);
      p.box(oak, 0, 4.564, 0.769, 0.104, 0.939, 0.107);
    }
    f.rod(wood, x, 4.127, z, 2.05, 0.173, 2.05);
    f.rod(amber, x, 4.582, z, 1.417, 0.763, 1.417);
    f.rod(gilt, x, 4.903, z, 1.972, 0.099, 1.972);
    f.tip(copper, x, 5.465, z, 2.404, 1.148, 2.404);
    f.tip(blue, x, 5.851, z, 1.269, 1.786, 1.269);
    f.mesh(post, gilt, x, 6.609, z, 0.062, 1.128, 0.062);
    f.mesh(oct, gilt, x, 6.55, z, 0.265, 0.44, 0.265);
    f.mesh(oct, flame, x, 7.139, z, 0.102, 0.247, 0.102);
    f.glints.push(x, 4.57, z - 0.771);
    const anchor = x + s * 0.805;
    f.beam(iron, [x + s * 0.225, 3.76, z - 0.59], [anchor, 3.76, 119.236], 0.055);
    f.box(iron, anchor, 3.687, 119.236, 0.073, 0.172, 0.072);
    f.box(iron, anchor, 3.639, 119.236, 0.85, 0.062, 0.062);
    f.box(canvas, anchor, 2.77, 119.236, 0.737, 1.696, 0.058);
    f.box(gilt, anchor, 2.774, 119.199, 0.363, 0.363, 0.033, 0, 0, pi / 4);
    f.box(gilt, anchor, 2.774, 119.196, 0.098, 1.081, 0.026);
    for (const side of sides)
      f.box(gilt, anchor + side * 0.312, 2.779, 119.201, 0.021, 1.672, 0.019);
  }
  function gate(f) {
    // Paired copper lantern towers flank a navigable-looking stone arch.
    const z = 120.226;
    for (const s of sides) {
      sentry(f, s);
      landing(f, s);
      const x = -9 + s * 1.384;
      f.box(salt, x, 1.764, z, 0.321, 1.457, 1.293);
      f.box(salt, x, 2.426, z, 0.479, 0.196, 1.412);
      f.box(sill, x, 1.382, z - 0.756, 0.455, 0.709, 0.505);
      f.box(salt, x, 1.728, z - 0.756, 0.53, 0.152, 0.56);
      light(f, x, 2.034, z - 0.795, 0.296);
    }
    for (let j = -7; j <= 7; j++) {
      const a = j * pi / 15;
      f.box(!j ? gilt : j % 3 ? salt : sill, -9 + sin(a) * 1.378, 2.51 + cos(a) * 1.378, z,
        0.283, j ? 0.323 : 0.481, 1.292, 0, 0, -a);
    }
    // The eight-point pilot's rose over the keystone repeats the seal
    // on the ketch's sail, so it can still be recognised in silhouette.
    const center = -9, y = 4.105, back = 119.49;
    f.rod(iron, center, y, back, 0.888, 0.22, 0.888, pi / 2);
    f.rod(gilt, center, y, back - 0.118, 0.791, 0.061, 0.791, pi / 2);
    f.rod(copper, center, y, back - 0.149, 0.666, 0.062, 0.666, pi / 2);
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4, r = i % 2 ? 0.344 : 0.585;
      const point = (u, h) => [center + cos(a) * u + sin(a) * h, y + cos(a) * h - sin(a) * u, back - 0.193];
      f.face(gilt, [point(-0.086, 0.113), point(0, r), point(0.086, 0.113), point(0, 0)]);
    }
    f.mesh(oct, flame, center, y, back - 0.216, 0.288, 0.308, 0.239);
    // Sloped timber causeway to the player's existing crossing.
    const rise = ground - 1.04, length = 133.886 - 121.152;
    const top = 133.886;
    for (let j = 0; j < 31; j++) {
      const t = (j + 0.5) / 31;
      f.box(j % 4 ? wood : pine, -9, 0.933 + rise * t, 121.152 + length * t, 1.842, 0.209,
        hypot(rise, length) / 31 - 0.008, -Math.atan2(rise, length));
    }
    for (const s of sides) {
      const x = -9 + s * 0.867;
      f.beam(pine, [x, 1.494, 121.178], [x, ground + 0.451, top], 0.087);
      for (let i = 0; i < 6; i++) {
        const y = ground + 0.473 - i * rise / 5, z = top - 0.113 - i * (length - 0.27) / 5;
        f.box(oak, x, (y - 0.78) / 2, z, 0.132, y + 0.78, 0.139);
        f.box(hearth, x, y + 0.069, z, 0.161, 0.159, 0.164);
      }
    }
  }
  function stalls(f, x, z, color) {
    const p = plot(f, x, 1.04, z, pi);
    const shop = tile(1, color);
    p.box(oak, 0, 0.436, 0, 2.551, 0.859, 1.034);
    p.box(pine, 0, 0.893, 0, 2.656, 0.096, 1.127);
    for (const s of sides) {
      p.box(wood, s * 1.147, 1.078, -0.26, 0.147, 2.15, 0.147);
      p.beam(oak, [s * 1.147, 1.517, -0.26], [s * 1.147, 1.92, 0.606], 0.067);
      p.box(amber, s * 1.147, 1.629, 0.593, 0.107, 0.195, 0.106);
    }
    p.box(oak, 0, 2.139, -0.243, 2.77, 0.096, 0.14);
    for (let i = -3; i <= 3; i++) {
      const dye = i % 2 ? shop : pale;
      f.box(dye, x + i * 0.409, 3.071, z - 0.133, 0.409, 0.065, 1.284, -0.318);
      p.box(dye, i * 0.409, 1.742, 0.742, 0.409, 0.207, 0.059);
      f.mesh(oct, i % 2 ? gilt : canvas, x - i * 0.334, 2.052, z - 0.16, 0.384, 0.276, 0.339);
    }
  }
  function stonework(f, start, end) {
    const width = end - start, x = (start + end) * 0.5;
    const n = Math.ceil(width / 1.24);
    f.box(reef, x, -0.067, 120.027, width, 1.975, 2.342);
    for (let i = 0; i < n; i++)
      f.box(i % 4 ? sill : salt, start + width * (i + 0.5) / n, 0.94, 120.003, width / n - 0.01, 0.202, 2.498);
    for (let i = 0; i < n; i++) {
      const t = start + (i + 0.5) * width / n;
      f.box(salt, t, 0.904, 118.853, width / n - 0.021, 0.273, 0.349);
      if (i % 3 === 0) f.box(sill, t, 0.07, 118.827, 0.364, 1.451, 0.239);
      for (let j = 0; j < 3; j++)
        f.box((i + 2 * j) % 5 ? sill : reef, t, 0.575 - 0.391 * j, 118.868, width / n - 0.025, 0.353, 0.112);
    }
  }
  function fishmarket(f) {
    // The light on the western reef and the merchant ketch occupy their
    // own rig. Leave precisely its rock footprint and two hawser eyes.
    stonework(f, -29, -26.58);
    stonework(f, -22.22, 11);
    gate(f);
    for (const x of [-2.7, 7.2]) {
      f.rod(oak, x, 1.313, 119.25, 0.21, 0.567, 0.21);
      f.rod(iron, x, 1.412, 119.25, 0.226, 0.17, 0.226);
      f.rod(gilt, x, 1.552, 119.25, 0.259, 0.071, 0.259);
    }
    for (const x of [-28.2, -21.52, -14.07, -3.93, 10.219]) {
      f.box(salt, x, 1.271, 119.186, 0.321, 0.46, 0.321);
      f.mesh(post, iron, x, 1.723, 119.186, 0.104, 0.615, 0.104);
      light(f, x, 2.186, 119.186, 0.276);
    }
    stalls(f, -19.616, 120.153, 0xb04d2b);
    stalls(f, -16.413, 120.153, 0x237a74);
    stalls(f, -1.489, 120.367, 0x385c80);
    stalls(f, 1.792, 120.367, 0x9a4827);
    stalls(f, 5.082, 120.367, 0x287477);
    stalls(f, 8.36, 120.367, 0x88527d);
  }
  // Salt foam hugs the foundations even when the renderer omits the
  // reflection pass. Local ribbons cover only the occupied patches of sea.
  // Their crest and warm slivers move with the river's own paused clock.
  function waterline() {
    const points = [], edge = [], width = [], indices = [];
    function add(x, z, u, v, kind, strength, w, h) {
      points.push(x, -0.392, z);
      edge.push(u, v, kind, strength);
      width.push(w, h);
    }
    function connect(i) {
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
    const wall = 0, pile = 1, hull = 2, ray = 3, shade = 4;
    function patch(kind, x, z, w, h, strength, fade) {
      const i = points.length / 3;
      for (const a of sides) for (const b of sides) {
        const u = kind === ray ? a : a * (w + fade), v = kind === ray ? b : b * (h + fade);
        if (kind === ray) add(x, z, u, v, kind, strength, w, h);
        else add(x + u, z + v, u, v, kind, strength, w, h);
      }
      connect(i);
    }
    for (const s of sides) {
      const x = -9 + s * 3.2;
      patch(shade, x, 113.817, 0.847, 4.986, 0.781, 0.799);
      for (const e of sides) for (let i = 0; i <= 4; i++)
        patch(pile, x + e * 0.754, 108.936 + i * 2.337, 0.118, 0.118, 1, 0.673);
    }
    patch(shade, -9, 127.596, 0.918, 6.218, 0.554, 0.72);
    patch(wall, -9, 119.96, 20, 1.103, 0.776, 1.31);
    patch(wall, -22.832, 134.7, 12.039, 10.462, 0.632, 1.344);
    patch(pile, -24.4, 118.53, 2.05, 2.05, 1, 1.298);
    // Half-breadth stations at the ketch's loaded waterline. The maximum
    // movement under roll is 82 mm, well inside the wet band.
    const stations = [
      [-2.674, 0], [-2.487, 0.055], [-1.896, 0.538], [-1.235, 0.913], [-0.431, 1.156],
      [0.485, 1.308], [1.663, 1.393], [2.82, 1.405], [3.964, 1.377], [5.067, 1.275],
      [5.83, 1.151], [6.44, 1.008], [6.99, 0.854], [7.23, 0],
    ];
    for (const s of sides) {
      for (let i = 0; i < stations.length; i++) {
        const [x, w] = stations[i];
        add(x, 115.86 + s * max(0, w - 0.143), -0.143, 0, hull, 1, 0.42, 0);
        const end = i === 0 ? -1 : i === stations.length - 1 ? 1 : 0;
        add(x + end * 1.36, 115.86 + s * (w + 1.334 * (1 - abs(end))), 1.334, 0, hull, 1, 0.42, 0);
        if (i) connect(points.length / 3 - 4);
      }
    }
    // Position each return at the reflection of the lamp in the water
    // plane. This puts it in the same place as the full-quality mirror.
    for (const s of sides) {
      patch(ray, -9 + s * 2.446, 108.936, 1.665, 0.61, 0.839, 0);
      patch(ray, -9 + s * 2.216, 119.61, 4.58, 0.82, 0.766, 0);
      patch(ray, -9 + s * 1.384, 119.41, 2.034, 0.547, 0.781, 0);
    }
    for (const x of [-28.2, -21.52, -14.07, -3.93, 10.219])
      patch(ray, x, 119.18, 2.186, 0.617, 0.675, 0);
    patch(ray, -24.4, 118.53, 7.59, 1.224, 1.042, 0);
    patch(ray, 6.27, 114.86, 1.96, 0.735, 0.667, 0);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("wash", new T.Float32BufferAttribute(edge, 4));
    geo.setAttribute("extent", new T.Float32BufferAttribute(width, 2));
    geo.setIndex(indices);
    const m = new T.ShaderMaterial({
      depthWrite: false, transparent: true, side: T.DoubleSide, forceSinglePass: true,
      uniforms: {
        tide: { value: new T.Vector4() },
        visibleRig: { value: new T.Vector2(1, 1) },
      },
      vertexShader: `
        attribute vec4 wash;
        attribute vec2 extent;
        varying vec4 belt;
        varying vec3 here;
        varying vec2 shape;
        uniform vec2 visibleRig;
        void main(){
          vec3 p = position;
          belt = wash;
          shape = extent;
          if(wash.z == 3.) {
            vec2 d = cameraPosition.xz-p.xz;
            float height = max(.22, cameraPosition.y+.4);
            float drop = extent.x+.4;
            vec2 dir = d/max(.1,length(d));
            float reach = drop*length(d)/(height+drop);
            float stretch = min(reach*.81,2.5+extent.y);
            p.xz += dir*(reach+wash.y*stretch) + vec2(dir.y,-dir.x)*wash.x*extent.y;
            belt.w *= smoothstep(.3,1.12,reach);
          }
          if(wash.z == 2. || (wash.z == 3. && position.z < 116. && position.x > 0.)) belt.w *= visibleRig.x;
          if((wash.z == 1. && extent.x > 1.) || (wash.z == 3. && extent.x > 6.)) belt.w *= visibleRig.y;
          vec4 eye=modelViewMatrix * vec4(p,1.);
          here=vec3(p.xz,-eye.z);
          gl_Position=projectionMatrix * eye;
        }`,
      fragmentShader: `
        varying vec4 belt;
        varying vec3 here;
        varying vec2 shape;
        uniform vec4 tide;
        void main(){
          if(cameraPosition.y<-.39 || belt.w<=.001) discard;
          float clock=tide.x, night=tide.y;
          float mist = 1.-smoothstep(tide.z*.52,tide.z,here.z);
          vec2 p = here.xy;
          float swell = sin(p.x*2.38+p.y*1.15+clock*1.13);
          float wake = sin(p.y*9.72-p.x*3.4+clock*1.927+.54*swell);
          float ripple = sin(p.y*19.34+p.x*6.27+clock*2.085+.72*wake);
          vec3 tone;
          float alpha;
          float kind=floor(belt.z+.5);
          if(kind==3.) {
            float span = abs(belt.x + .159*wake + .131*ripple);
            float chop = sin(31.43*p.y-7.18*p.x+1.08*swell-1.114*clock+.89*ripple);
            float streak = smoothstep(.204,.98,.48 + .371*ripple + .32*wake + .253*chop + .143*swell);
            float mirror = tide.w*(1.-smoothstep(14.8,23.,length(p-cameraPosition.xz)));
            float light = (1.-smoothstep(.07,.87,span)) * (1.-smoothstep(.06,.96,abs(belt.y)));
            tone=vec3(1.168,.472,.101);
            alpha = light * streak * (.008+.483*night) * (1.-.943*mirror);
          } else {
            vec2 q = abs(belt.xy)-shape;
            float d = length(max(q,0.)) + min(max(q.x,q.y),0.);
            if(kind == 1.) d=length(belt.xy)-shape.x;
            if(kind == 2.) d=belt.x;
            float width = smoothstep(.12,.61,shape.x);
            float wet = d + (.064*swell+.041*wake+.019*ripple) * (.68+.32*width);
            float shadow = 1.-smoothstep(-.18,.657+.426*width,wet);
            float froth = smoothstep(-.035,.136,.053 + .043*wake + .046*ripple + .04*swell);
            float line = 1.-smoothstep(.0,.121+.099*width,abs(wet-.103));
            float crest = kind>3. ? 0. : froth*line;
            float dark = shadow*(kind > 3. ? .705 : .712);
            float foam = crest*.694;
            tone = mix(vec3(.006,.024,.035)*(1.-.61*night),
              mix(vec3(.446,.73,.778),vec3(.048,.132,.197),night), foam);
            alpha = max(dark,.82*foam);
          }
          gl_FragColor = vec4(tone,alpha*mist*belt.w);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sea = new T.Mesh(geo, m);
    sea.name = "Tidal wash";
    sea.frustumCulled = false;
    sea.renderOrder = 4;
    return sea;
  }
  function bake(f, name) {
    const group = f.bake();
    group.name = name;
    for (const part of group.children) {
      // Outside the hero's shadow box. Use the live light rig and fog,
      // but never issue a shadow pass or tint the shared town materials.
      part.castShadow = part.receiveShadow = false;
      if (part.material === hearth.material) {
        part.material = new T.MeshBasicMaterial({ vertexColors: true });
        part.name = "Windows";
      } else {
        part.material = new T.MeshLambertMaterial({
          map: Art.maps[0], vertexColors: true, side: T.DoubleSide,
        });
        part.material.userData.sharedMap = true;
        part.name = "Masonry";
      }
    }
    if (f.glints) {
      const dots = new T.BufferGeometry();
      dots.setAttribute("position", new T.Float32BufferAttribute(f.glints, 3));
      const lamps = new T.Points(dots, new T.PointsMaterial({
        map: Art.haze, color: 0xffac50, transparent: true, blending: T.AdditiveBlending,
        size: 3.3, depthWrite: false, fog: false,
      }));
      lamps.material.userData.sharedMap = true;
      lamps.name = "Harbor beacons";
      group.add(lamps);
    }
    return group;
  }
  function lightUp(group, dusk, distance) {
    for (const m of group.children) {
      if (m.isPoints) {
        m.material.opacity = distance * dusk * 0.91;
        m.visible = m.material.opacity > 0.003;
      } else if (m.material.isMeshBasicMaterial) {
        m.material.color.setRGB(0.286 + 1.67 * dusk, 0.339 + 1.48 * dusk, 0.508 + 0.737 * dusk);
      }
    }
  }
  function box(x0, x1, z0, z1, height) {
    return new T.Box3(new T.Vector3(x0, -1.13, z0), new T.Vector3(x1, height, z1));
  }
  const harbor = box(-38, 16.5, 108.6, 149.2, 10.5);
  const houses = box(-38, 16.5, 121.12, 149.2, 10.4);
  const market = box(-29.25, 11.2, 108.6, 133.98, 7.4);
  const shipping = box(-26.63, 9.5, 113.32, 120.87, 10.5);
  const atlas = new WeakMap(), aim = new WeakMap();
  const frustum = new T.Frustum(), pv = new T.Matrix4();
  function build(view) {
    const root = new T.Group();
    root.name = "Frost Harbor";
    root.visible = false;
    root.matrixAutoUpdate = false;
    // All batches share absolute marine coordinates. Mark one true sea
    // point, so Art.hills never lifts them onto the ridge at world (0,0).
    root.userData.terrainPin = { x: -9, z: 118.8 };
    atlas.set(root, {});
    return root;
  }
  function step(view, group, dt) {
    const g = view.game, cam = view.camera, u = atlas.get(group);
    const fog = view.scene.fog, far = fog?.far || 92;
    group.visible = false;
    if (!g.range) return;
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (!frustum.intersectsBox(harbor)) return;
    // The far plane here is atmospheric depth along the lens, not
    // Euclidean distance: leave the corners of ultra-wide views intact.
    const m = cam.matrixWorld.elements, eye = cam.position;
    const nearDepth = (b) => (eye.x - (m[8] < 0 ? b.min.x : b.max.x)) * m[8] +
      (eye.y - (m[9] < 0 ? b.min.y : b.max.y)) * m[9] +
      (eye.z - (m[10] < 0 ? b.min.z : b.max.z)) * m[10];
    if (nearDepth(harbor) > far) return;
    const night = view.rangeGround?.userData.highlands?.lanes?.lamp.value || 0;
    const drawMarket = frustum.intersectsBox(market) && nearDepth(market) < far;
    if (drawMarket && !u.market) {
      const f = new Form();
      f.glints = [];
      fishmarket(f);
      group.add(u.market = bake(f, "Fish market"));
      u.market.add(u.sea = waterline());
    }
    if (u.market) {
      u.market.visible = drawMarket;
      if (drawMarket) lightUp(u.market, night, max(0, min(1, (far - nearDepth(market)) / 18)));
    }
    const town = g.s.civic?.south, revision = town?.revision ?? -1;
    const drawCity = frustum.intersectsBox(houses) && nearDepth(houses) < far;
    if (drawCity && (!u.city || u.version !== revision || u.lots !== g.s.buildings)) {
      if (u.city) Art.release(u.city);
      const f = new Form();
      oldTown(f, g.s);
      embankment(f, g.s);
      group.add(u.city = bake(f, "Two shores"));
      u.version = revision;
      u.lots = g.s.buildings;
    }
    if (u.city) {
      u.city.visible = drawCity;
      if (drawCity) lightUp(u.city, night, 1);
    }
    // A reverse chase orbit at minimum zoom can put the camera behind
    // the ship. Keep the low piers while skipping only the occluder.
    const reverse = eye.z > 112.9 && eye.y < 10.47 && m[10] > 0.19;
    const drawFleet = !!Art.harborvessels && frustum.intersectsBox(shipping) && nearDepth(shipping) < far;
    if (drawFleet) {
      if (!u.fleet) group.add(u.fleet = Art.harborvessels.build(view));
      const { ship, light } = u.fleet.userData;
      if (ship) ship.visible = !reverse || eye.x < -5.1 || eye.x > 10.16;
      if (light) light.visible = !reverse || eye.x < -27.38 || eye.x > -21.24;
      Art.harborvessels.step(view, u.fleet, dt);
    }
    if (u.fleet) u.fleet.visible = drawFleet;
    if (drawMarket) {
      const { tide, visibleRig } = u.sea.material.uniforms;
      const clock = view.rangeGround?.userData.highlands?.clock?.value ?? g.time;
      const still = view.feedback === 0 || view.feedback === false;
      const mirror = view.gl?.extensions && Art.lighting?.enabled(view);
      tide.value.set(still ? 0 : clock || 0, night, far, mirror ? 1 : 0);
      visibleRig.value.set(drawFleet && u.fleet.userData.ship?.visible ? 1 : 0,
        drawFleet && u.fleet.userData.light?.visible ? 1 : 0);
    }
    group.visible = drawCity || drawMarket || drawFleet;
  }
  function fade(x) {
    const n = max(0, min(1, x));
    return n * n * (3 - 2 * n);
  }
  function focus(view, p, dt) {
    // Apply this to the temporary camera pose only. Never feed it back
    // into mouse orbit, skiff steering, targeting or saved zoom.
    const g = view.game, h = g.h, vessel = g.range?.skiff, orbit = view.chase || view;
    if (!vessel) {
      aim.delete(orbit);
      return;
    }
    const dx = h.x - p.x, dz = h.z - p.z, arm = hypot(dx, dz);
    if (arm < 0.1) return;
    const ux = -9 - h.x, uz = 120 - h.z;
    const head = (dx * ux + dz * uz) / (arm * max(1, hypot(ux, uz)));
    const manual = view.chase?.free || view.chase?.drag || g.range.angling;
    const goal = manual ? 0 : fade((h.z - 80) / 16.4) * fade((30 - abs(ux)) / 20) * fade((head - 0.51) / 0.42);
    let a = aim.get(orbit);
    if (!a || a.vessel !== vessel) {
      a = { vessel, weight: goal, x: h.x, z: h.z };
      aim.set(orbit, a);
    }
    if (hypot(h.x - a.x, h.z - a.z) > 4.5) a.weight = goal;
    a.x = h.x;
    a.z = h.z;
    if (dt > 0 && !view.frozen) {
      a.weight += (goal - a.weight) * (1 - exp(-(manual ? 8.2 : 5.43) * min(0.1, dt)));
      if (abs(goal - a.weight) < 0.0001) a.weight = goal;
    }
    const k = a.weight;
    if (!k) return;
    const pull = (2.179 + max(0, 7.82 - arm) * 0.371) * k / arm;
    p.x -= dx * pull;
    p.z -= dz * pull;
    const front = fade((head - 0.898) / 0.096);
    p.tx += k * front * (h.x - p.tx + (ux + 0.7) * 0.204);
    p.y += k * (1.81 + 0.298 * arm - p.y);
    p.ty += k * (1.88 + 0.081 * arm - p.ty);
  }
  function lens(h, aspect, company = true) {
    const x = company ? h.x : -8.18, z = company ? h.z : 121.396;
    const d = company ? 10.67 : 29.17, height = company ? 4.049 : 9.714;
    const yaw = company ? Math.atan2(h.x + 8.18, h.z - 119.198) : pi;
    const pitch = company ? 0.142 : 0.211, radius = d / cos(pitch);
    const half = max(company ? 0.464 : 0.374, (company ? 23.48 : 21.161) / (max(0.72, aspect) * (119.16 - z + d)));
    const fov = Math.atan(half) * 360 / pi;
    return {
      x, y: height - radius * sin(pitch), z, yaw, pitch, radius, fov,
      roll: 0, panX: 0, panY: 0, r: radius / 5.27,
    };
  }
  return { build, step, focus, lens };
})();
