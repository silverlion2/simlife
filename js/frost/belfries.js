"use strict";
// The old port has three skylines. Work in the same district form so
// the entire shoreline can share its material and occlusion batches.
Art.belfries = (() => {
  const { alloy, lit, tile, random, tau } = Art;
  const iron = alloy(0x394453),
    bronze = alloy(0xa07952),
    copper = alloy(0x884336),
    gold = alloy(0xd5a95e),
    oak = tile(0, 0x5e4037),
    shadow = tile(4, 0x211e21),
    eaves = tile(4, 0x526072),
    rust = tile(4, 0x795458),
    stone = tile(2, 0x636478),
    chalk = tile(2, 0xada58e),
    sill = tile(2, 0x89898e),
    sides = [-1, 1];
  const glass = (material, cell, tint) => ({ material, cell, cols: 2, tint });
  const quad = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const tri = [
    [0, 0],
    [1, 0],
    [0.5, 1],
  ];
  const ribs = [0.54, 0.54, 1, 1];
  const blue = [0x7091ad, 0x7b86af, 0x526478, 0x647593, 0x738795];
  const green = [0x698080, 0x687979, 0x607580, 0x70798c, 0x718899];
  // Open sections are joined by a real returned lip. Closing the hidden
  // bottom of each course can otherwise double the cost of a distant tower.
  const ring = (x, y, z, a, b) => [
    [x - a, y, z + b],
    [x + a, y, z + b],
    [x + a, y, z - b],
    [x - a, y, z - b],
  ];
  function skin(f, paint, lower, upper, ao = ribs) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      f.face(paint, [lower[i], lower[j], upper[j], upper[i]], quad, ao);
    }
  }
  function peak(f, paint, base, top) {
    for (let i = 0; i < base.length; i++)
      f.face(paint, [base[i], base[(i + 1) % base.length], top], tri, [0.69, 0.69, 1]);
  }
  function finial(f, x, y, z, rise) {
    const shoulder = ring(x, y, z, 0.087, 0.087);
    peak(f, bronze, shoulder, [x, y + rise * 0.84, z]);
    const knot = ring(x, y + rise * 0.544, z, 0.105, 0.105);
    peak(f, gold, knot, [x, y + rise, z]);
    peak(f, bronze, knot.slice().reverse(), [x, y + rise * 0.302, z]);
  }
  function cornice(f, paint, x, y, z, w, d, rise) {
    const upper = ring(x, y + rise, z, w * 0.5, d * 0.5);
    skin(f, paint, ring(x, y, z, w * 0.5 - 0.069, d * 0.5 - 0.069), upper);
    f.face(paint, upper);
  }
  // A single tapered buttress, with a sloping, rain-shedding stone cap.
  function pier(f, x, z, h, r, body, sill) {
    const base = ring(x, 0.31, z, r, r);
    const ledge = ring(x, h * 0.817, z, r * 0.8, r * 0.8);
    skin(f, body, base, ledge);
    peak(f, sill, ledge, [x, h, z]);
  }
  // Timbered market lofts look down on the flooded customs lanes.
  // Individual shutters and gable windows can remain dark.
  function shutters(f, x, z, w, y, h, glow, shut) {
    const l = x - w / 2,
      r = x + w / 2,
      a = y - h / 2,
      b = y + h / 2;
    f.box(oak, x, y, z + 0.028, w * 1.15, h * 1.1, 0.119);
    f.face(
      glow ? lit(0xe89b4b) : shadow,
      [
        [l, a, z + 0.091],
        [r, a, z + 0.091],
        [r, b, z + 0.091],
        [l, b, z + 0.091],
      ],
      quad,
      [0.338, 0.482, 1, 0.794],
    );
    if (shut) {
      f.box(oak, x + w * 0.241, y, z + 0.124, w * 0.51, h, 0.055);
      f.box(iron, x + w * 0.234, y + h * 0.279, z + 0.157, w * 0.515, 0.069, 0.043);
    } else {
      f.box(oak, x, y, z + 0.119, 0.083, h, 0.052);
    }
    f.box(oak, x, y + h * 0.053, z + 0.126, w, 0.072, 0.054);
    f.box(sill, x, a - 0.056, z + 0.132, w * 1.38, 0.126, 0.292);
  }
  function warehouse(f, x, z, w, d, h, edge, base, wall, slate, hip, roll) {
    const [a, b, c, u] = base;
    const rise = h - edge;
    const q = [x, h, u[2] + hip],
      v = [x, h, a[2] - hip];
    f.face(
      slate,
      [a, v, q, u],
      [
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
      [0.706, 1, 1, 0.706],
    );
    f.face(
      slate,
      [v, b, c, q],
      [
        [0, 1],
        [0, 0],
        [1, 0],
        [1, 1],
      ],
      [1, 0.706, 0.706, 1],
    );
    f.face(hip ? slate : wall, [a, b, v], tri);
    f.face(hip ? slate : wall, [c, u, q], tri);
    for (const t of [a, b]) f.beam(oak, t, v, 0.122);
    f.beam(oak, q, v, 0.144);
    if (!hip) {
      const end = a[2] + 0.015;
      f.box(oak, x, edge + 0.053, end, w * 0.99, 0.146, 0.126);
      f.beam(oak, [x, edge, end], v, 0.134);
      const gap = w * 0.191;
      for (const sign of sides)
        f.beam(oak, [x + gap * sign, edge + 0.077, end], [x, edge + rise * 0.61, end], 0.097);
      if (w > 3.7) {
        const y = edge + rise * 0.76;
        const tip = [x, y, end + 0.064];
        const half = w * 0.038;
        const n = [x + half, y - rise * 0.113, end + 0.064],
          s = [x - half, y - rise * 0.113, end + 0.064];
        f.face(roll() < 0.5 ? lit(0xffb971) : iron, [s, [x, y - rise * 0.226, end + 0.064], n, tip]);
      }
    }
    const stack = x + w * 0.259 * (roll() > 0.5 ? 1 : -1);
    const back = z - d * 0.19;
    const chimneyTop = h + 0.04 + roll() * 0.432;
    f.box(stone, stack, (chimneyTop + edge) * 0.5, back, 0.482, chimneyTop - edge, 0.57);
    cornice(f, rust, stack, chimneyTop - 0.034, back, 0.672, 0.721, 0.153);
  }
  // A belfry is pierced on all four sides. The dark chamber behind the
  // carved openings catches light from the sky through the shutters.
  function lantern(f, x, z, w, d, edge, h, base, window, slate, metal) {
    const lift = h - edge;
    const neck = edge + lift * 0.344;
    const hood = edge + lift * 0.605;
    const a = Math.min(w * 0.254, d * 0.31),
      b = Math.min(d * 0.26, w * 0.318);
    const stem = ring(x, neck, z, a, b);
    skin(f, slate, base, stem);
    for (let i = 0; i < 4; i++) f.beam(metal, base[i], stem[i], 0.068);
    cornice(f, eaves, x, neck - 0.109, z, a * 2 + 0.167, b * 2 + 0.167, 0.122);
    const cap = ring(x, hood, z, a, b);
    skin(f, window, stem, cap);
    for (let i = 0; i < 4; i++) f.beam(stone, stem[i], cap[i], 0.122);
    cornice(f, metal, x, hood - 0.033, z, a * 2 + 0.318, b * 2 + 0.317, 0.106);
    peak(f, slate, ring(x, hood + 0.06, z, a + 0.122, b + 0.123), [x, h, z]);
    finial(f, x, h - 0.095, z, 0.679);
  }
  function spire(f, x, z, h, edge, base, slate, metal, steep) {
    const tip = [x, h, z];
    if (steep) {
      const j = ring(x, edge + 0.146 * (h - edge), z, (base[1][0] - x) * 0.697, (base[0][2] - z) * 0.697);
      skin(f, slate, base, j);
      peak(f, slate, j, tip);
      for (let i = 0; i < 4; i++) f.beam(metal, j[i], tip, 0.081);
    } else {
      peak(f, slate, base, tip);
      for (const v of base) f.beam(metal, v, tip, 0.08);
    }
    finial(f, x, h - 0.107, z, 0.643);
  }
  // A high nave with a short transverse ridge and two smaller pinnacles.
  // Keep the tip below the district's visibility ceiling.
  function transept(f, x, z, w, d, h, edge, base, slate, metal) {
    const [a, b, c, u] = base;
    const q = [x - w * 0.296, h - 0.185, z],
      v = [x + w * 0.296, h - 0.185, z];
    f.face(slate, [a, b, v, q], quad, ribs);
    f.face(slate, [c, u, q, v], quad, ribs);
    f.face(slate, [u, a, q], tri);
    f.face(slate, [b, c, v], tri);
    f.beam(metal, q, v, 0.136);
    for (const t of [q, v]) finial(f, t[0], t[1] - 0.022, z, 0.652);
    for (const corner of base) f.beam(metal, corner, corner[0] < x ? q : v, 0.078);
  }
  // Ragged chimney heights make it possible to read the flue clusters
  // in silhouette. Use frusta rather than stacks of capped cylinders.
  function flue(f, x, z, r, edge, h, litTop) {
    const band = (y, d) =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (tau * i) / 9;
        return [x + r * d * Math.cos(a), y, z - r * d * Math.sin(a)];
      });
    const base = band(edge, 0.99),
      neck = band(h - (h - edge) * 0.167, 0.722);
    const lip = band(h, 0.879),
      opening = band(h, 0.668),
      pit = band(h - 0.141, 0.64);
    skin(f, rust, base, neck);
    skin(f, iron, neck, lip);
    skin(f, bronze, lip, opening);
    skin(f, shadow, opening, pit);
    const uv = pit.map(([u, , v]) => [0.5 + (u - x) / (r * 2), 0.5 + (v - z) / (r * 2)]);
    f.face(litTop ? lit(0xbc4f18) : shadow, pit, uv);
    const a = band(edge + (h - edge) * 0.233, 0.999);
    const b = band(edge + (h - edge) * 0.31, 0.982);
    skin(f, copper, a, b);
  }
  function foundry(f, x, z, w, d, edge, h, roll) {
    const count = w > 4.5 && roll() > 0.456 ? 3 : roll() > 0.32 ? 2 : 1;
    const radius = Math.min(w / (count * 3.1), 0.725);
    const front = z + d * 0.5;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * w * (count === 2 ? 0.387 : 0.307);
      const y = edge + (h - edge) * (i === 0 ? 1 : 0.539 + roll() * 0.455);
      const shaft = x + offset;
      flue(f, shaft, z - d * (0.085 + roll() * 0.147), radius, edge + 0.035, y, i === 0 || roll() > 0.533);
      // Cooling intakes feed through the retaining wall into the canal.
      f.beam(copper, [shaft, edge - 0.368, front + 0.151], [shaft, -1.482, front + 0.151], 0.194);
      for (const band of [0.76, edge - 0.483]) f.box(bronze, shaft, band, front + 0.147, 0.277, 0.151, 0.261);
    }
    const y = edge + (h - edge) * 0.136;
    const length = w * 0.823;
    // The steep shed roof and the slot beneath its lip glow at night.
    const stack = z + d * 0.246;
    f.box(iron, x, y, stack, length, 0.445, d * 0.278);
    f.box(lit(0xdb6121), x, y, stack + d * 0.14, length * 0.82, 0.086, 0.035);
    f.box(copper, x, y + 0.26, stack, length + 0.143, 0.124, d * 0.318, 0.19);
    for (const level of [0.97, edge - 0.32]) f.box(bronze, x, level, front + 0.196, w + 0.144, 0.12, 0.303);
  }
  // The high water line still reaches the old canal entrances. Return
  // each stone surround into the dark opening, tapering towards the door.
  function archway(f, x, front, w, h, turret, gate, trim) {
    const a = Math.min(0.828, w * 0.214);
    // The canal surface is at -1.436 m, below the stone sill.
    const base = -1.476;
    const tip = Math.min(h - 0.14, 2.141);
    const door = (half, top, z) => {
      const spring = top - (turret ? 0.723 : 0.37) * half;
      return [
        [x - half, base, z],
        [x + half, base, z],
        [x + half, spring, z],
        [x, top, z],
        [x - half, spring, z],
      ];
    };
    const lintel = door(a, tip, front + 0.196);
    const throat = door(a * 0.8, tip - 0.102, front + 0.196);
    const chamber = door(a * 0.734, tip - 0.161, front + 0.135);
    skin(f, trim, lintel, throat, [0.5, 0.9, 0.95, 0.64]);
    skin(f, shadow, throat, chamber);
    f.face(
      gate,
      chamber,
      [
        [0, 0],
        [1, 0],
        [1, 0.774],
        [0.5, 1],
        [0, 0.774],
      ],
      [0.19, 0.19, 0.46, 0.29, 0.46],
    );
    const height = (tip - base) * 0.52;
    const y = base + height;
    f.face(iron, [
      [x - 0.033, base, front + 0.142],
      [x + 0.033, base, front + 0.142],
      [x + 0.033, y + 0.65 * height, front + 0.142],
      [x - 0.033, y + 0.65 * height, front + 0.142],
    ]);
    f.face(bronze, [
      [x - a * 0.728, y, front + 0.144],
      [x + a * 0.728, y, front + 0.144],
      [x + a * 0.728, y + 0.068, front + 0.144],
      [x - a * 0.728, y + 0.068, front + 0.144],
    ]);
  }
  function buttress(f, x, z, w, foot, edge, material) {
    // Tracery in the texture is divided into three bays. Tuck the backs
    // of the dividing shafts into the two stone mullions.
    for (const sign of sides) {
      const c = x + (sign * w) / 6;
      const base = ring(c, foot, z + 0.069, 0.089, 0.09);
      const head = ring(c, edge - 0.115, z + 0.048, 0.063, 0.074);
      skin(f, material, base, head, [0.57, 0.815, 0.804, 0.481]);
    }
  }
  function house(f, p, m, x, z, lotW, lotD, h, n, rng) {
    // The layout stream is also consumed by the next lot and the walkable
    // bridges. Shape details must not move a neighbour or toggle an arch.
    const gable = n !== 1 && rng() < 0.59;
    const church = n === 2 || rng() < 0.117;
    const works = n === 1;
    const layers = h * (works ? 0.81 : church ? 0.671 : 0.628) > 6 ? 2 : 1;
    const shuttersLit = [];
    if (!works && !church) for (let i = 0; i < layers * 2; i++) shuttersLit.push(rng() < 0.586);
    const patina = !works && rng() < 0.212;
    const seed = Math.imul(Math.round(x * 371), 0x1f123bb5) ^ Math.imul(Math.round(z * 313), 0x4f1bbcdc);
    const roll = random(seed ^ Math.round(h * 934));
    const form = roll();
    const turret = church && !works;
    const tower = turret && form < 0.324 && h > 5;
    const long = turret && !tower && (lotW > lotD + 0.57 || form > 0.78);
    // The city grid leaves 186mm between a wall and its neighbouring
    // street. Recess each body so the sill, return or flue also fits.
    const w = lotW - 0.175,
      d = lotD - (turret ? 0.615 : 0.506);
    const front = z + d * 0.5;
    const edge =
      h * (works ? 0.642 + roll() * 0.114 : turret ? 0.53 + roll() * 0.167 : 0.608 + roll() * 0.067);
    const trim = works ? iron : turret ? stone : oak;
    const footing = glass(m.walls, 0, p.mortar);
    const chamber = glass(m.walls, 3, [0xc4b6ad, 0xafa69e, 0x948a8a][Math.floor(roll() * 3)]);
    const body = works ? glass(m.walls, 2, 0xbca090) : turret ? chamber : glass(m.walls, 1, 0xc0ae99);
    const roofTone = n === 0 ? green : blue;
    const slate = tile(
      3,
      patina ? (turret ? 0x876e81 : 0x9e6048) : roofTone[Math.floor(roll() * roofTone.length)],
      1.192,
    );
    const collar = patina ? bronze : iron;
    const base = ring(x, edge + 0.089, z, w * 0.5 + 0.194, d * 0.5 + 0.232);
    f.box(footing, x, -0.617, z, w + 0.182, 2.449, d + 0.131);
    cornice(f, eaves, x, 0.49, z, w + 0.302, d + 0.264, 0.222);
    // Keep the lit lancets high up. Alternate blank stone bays so the
    // water line reads as a wall even when seen in silhouette.
    const plinth = turret ? edge * (0.372 + roll() * 0.099) : 0.661;
    if (turret) {
      skin(f, footing, ring(x, 0.587, z, w * 0.5, d * 0.5), ring(x, plinth, z, w * 0.5, d * 0.5));
      cornice(f, sill, x, plinth - 0.105, z, w + 0.212, d + 0.246, 0.142);
    }
    if (!works) archway(f, x, front, w, Math.max(0.62, plinth), turret, oak, turret ? chalk : sill);
    if (turret && w > 3.15) buttress(f, x, front, w, plinth, edge, stone);
    const count = turret ? (edge > 7.88 ? 2 : 1) : layers;
    const span = (edge - plinth) / count;
    for (let j = 0; j < count; j++) {
      const step = plinth + j * span;
      const texture = turret && j === 0 && count > 1 && roll() < 0.567 ? footing : body;
      skin(f, texture, ring(x, step, z, w * 0.5, d * 0.5), ring(x, step + span, z, w * 0.5, d * 0.5));
      if (j || !turret) cornice(f, trim, x, step - 0.022, z, w + 0.207, d + 0.221, 0.142);
      if (!works && !turret)
        for (const side of sides) {
          const X = x + side * w * 0.233;
          shutters(
            f,
            X,
            front,
            w * 0.193,
            step + span * 0.531,
            span * 0.508,
            shuttersLit[j * 2 + (side > 0 ? 1 : 0)],
            roll() < 0.32,
          );
        }
    }
    for (const a of sides)
      for (const b of sides) {
        const side = x + a * (w * 0.5 - 0.039);
        const end = z + b * (d * 0.5 - 0.038);
        if (turret) {
          pier(f, side, end + b * 0.111, edge + 0.246, 0.179, footing, chalk);
          if ((!long && tower) || (long && b === 1))
            finial(f, side, edge + 0.086, end + b * 0.111, Math.min(0.91, (h - edge) * 0.315));
        } else {
          f.box(trim, side, edge * 0.5, end, 0.153, edge + 0.095, 0.146);
        }
      }
    cornice(f, eaves, x, edge - 0.143, z, w + 0.39, d + 0.468, 0.235);
    if (works) return foundry(f, x, z, w, d, edge, h, roll);
    if (tower) return lantern(f, x, z, w, d, edge, h, base, chamber, slate, collar);
    if (long) return transept(f, x, z, w, d, h, edge, base, slate, collar);
    if (!turret && gable) return warehouse(f, x, z, w, d, h, edge, base, body, slate, 0, roll);
    if (!turret && roll() < 0.611)
      return warehouse(f, x, z, w, d, h, edge, base, body, slate, d * 0.309, roll);
    spire(f, x, z, h, edge, base, slate, collar, form < 0.57);
  }
  return { house };
})();
