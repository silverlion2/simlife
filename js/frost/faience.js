"use strict";
// The kiln fires a copy of a picture into an ordinary plot. No per-building
// textures, shader program, live flag or draw object survives a plotted tile.
// Coordinates are read left-to-right looking at the front of the unrotated lot.
Art.faience = (() => {
  const { alloy } = Art,
    A = FrostBorough.architect,
    W = FrostStitch;
  const { oak, bronze, trim, iron, granite } = Art.townKit;
  const field = alloy(0x142e45),
    rim = alloy(0xb47643),
    ivory = alloy(0xfad999);
  const paints = W.colors.map((c, i) => (i ? alloy(parseInt(c.slice(1), 16)) : field));
  const sides = [-1, 1];
  const ink = 0.026;
  const cache = new Map();
  // Join a row of like colours and extend identical runs downwards.
  // A completely filled design bakes as one piece, a checkerboard as 625.
  function plates(dots) {
    let prior = new Map();
    const out = [],
      size = W.size;
    for (let y = 0; y < size; y++) {
      const row = new Map();
      for (let i = 0; i < size; ) {
        const x = i,
          k = Number(dots[y * size + i++]);
        while (i < size && Number(dots[y * size + i]) === k) i++;
        if (!k) continue;
        const id = (x * (size + 1) + i) * 8 + k;
        const last = prior.get(id);
        const cell = last || { x, y, w: i - x, h: 1, k };
        if (last) last.h++;
        else out.push(cell);
        row.set(id, cell);
      }
      prior = row;
    }
    return out;
  }
  // Position between the existing steps, wares and gateposts. The second
  // coordinate is measured back from the local front edge (before rotation).
  // A raised threshold sits on the planking or the first stone tread.
  const thresholds = {
    5: [0, 0.427, 0.39],        // oven door
    6: [0, 0.557, 0.45, 0.334], // fishery deck
    7: [0, 0.463, 0.45, 0.19],  // watchtower step
    8: [0, 0.413, 0.335],       // bath lip
    9: [2.389, 0.447, 0.42],    // school arcade
    11: [-1.6, 0.428, 0.39],    // beside the fabric stall
    12: [-2, 0.426, 0.4],       // beside the kiln
    14: [0, 0.344, 0.28, 0.217], // opera steps
    15: [0, 0.452, 0.44, 0.18], // slipway
    19: [0, 0.39, 0.33],        // clear of the siege engine
    20: [0.48, 0.353, 0.29],    // storehouse awning and tie
  };
  const defaultStep = [0, 0.5, 0.54];
  // A single local frame for the district, construction ghost and detail
  // lens. Ground mosaics face +Y, hanging signs face the +Z frontage.
  function aim(t) {
    const family = A.family(t.k);
    if (family === "house") return { x: 1.36, y: 1.186, z: 1.58, w: 0.662, tilt: Math.PI / 2 };
    if (family === "yard") {
      const front = FrostBorough.types[t.k].d * FrostBorough.cell * 0.5;
      const [x, gap, w, y = 0.128] = thresholds[t.k] || defaultStep;
      return { x, y, z: front - gap, w, tilt: 0 };
    }
    if (family === "street") return { x: 0, y: 0.051, z: 0, w: 1.912, tilt: 0 };
    if (family !== "court" || !t.craft) return null;
    if (!slab(t)) return { x: -0.599, y: 0.184, z: 1.626, w: 0.38, tilt: 0.425 };
    const roomy = !/[1-7]/.test(t.craft.slice(3, 9));
    return { x: 0, y: 0.035, z: 0, w: roomy ? 2.762 : 1.387, tilt: 0 };
  }
  const framed = (f, t, { x, y, z, w: width, tilt }) => {
    const dots = A.pattern(t.craft);
    if (!dots) return;
    if (!cache.has(dots)) {
      if (cache.size >= 32) cache.delete(cache.keys().next().value);
      cache.set(dots, plates(dots));
    }
    const col = alloy(FrostBorough.colors[t.c || 0]);
    const rise = Math.sin(tilt),
      run = Math.cos(tilt);
    const point = (u, v, h = 0) => [
      x + u * width,
      y + (h * run - v * rise) * width,
      z + (v * run + h * rise) * width,
    ];
    const plane = (mat, l, b, r, a, h, light) => {
      f.face(mat, [point(l, b, h), point(r, b, h), point(r, a, h), point(l, a, h)], undefined, light);
    };
    // Orient +Z to the front on a street, or downwards on a facade.
    const square = (m, e, h, shade) => plane(m, -e, e, e, -e, h, shade);
    // Give inset paving a real edge down to the substrate. The standing
    // signs and thresholds already have their own backing.
    if (!tilt && z === 0) f.box(bronze, x, y - 0.012, z, width, 0.024, width);
    else square(bronze, 0.5, 0);
    square(trim, 0.48, 0.0026, [0.63, 0.88, 1.31, 0.98]);
    square(col, 0.453, 0.0049);
    square(ivory, 0.415, 0.0078, [0.77, 0.83, 1.1, 1.04]);
    square(field, 0.405, 0.0098, [0.54, 1.12, 0.77, 1.16]);
    const u = 0.75 / W.size;
    for (const p of cache.get(dots)) {
      const left = (p.x - W.size / 2) * u,
        top = (p.y - W.size / 2) * u;
      plane(
        paints[p.k],
        left + u * ink,
        top + u * (p.h - ink),
        left + u * (p.w - ink),
        top + u * ink,
        0.012,
        [0.802, 0.981, 1.186, 1.017]
      );
    }
    const lozenge = (a, b, rx, ry, m, h) => {
      f.face(
        m,
        [point(a - rx, b, h), point(a, b + ry, h), point(a + rx, b, h), point(a, b - ry, h)],
        undefined,
        [0.81, 0.69, 1.24, 0.95]
      );
    };
    for (const d of sides) {
      for (const side of sides) {
        lozenge(side * 0.451, d * 0.451, 0.044, 0.044, rim, 0.01);
        lozenge(side * 0.451, d * 0.451, 0.024, 0.024, ivory, 0.014);
      }
      for (let j = -2; j <= 2; j++) {
        lozenge(j * 0.157, d * 0.435, 0.056, 0.013, ivory, 0.0078);
        lozenge(d * 0.435, j * 0.157, 0.013, 0.056, ivory, 0.0078);
      }
    }
  };
  function house(f, t) {
    // Opposite the permanent left-hand deed, clear of the growing roof,
    // opening, hanging shutters and the right-hand annex.
    const plate = aim(t), { x, y, w } = plate, z = plate.z - 0.035;
    const wall = 0.972;
    f.box(iron, 1.137, 1.54, wall + 0.036, 0.078, 0.314, 0.163);
    f.beam(iron, [1.134, 1.695, wall], [x, 1.695, z], 0.071);
    f.beam(bronze, [1.134, 1.413, wall + 0.082], [x, 1.691, z - 0.051], 0.046);
    f.box(iron, x, 1.695, z, 0.784, 0.049, 0.061);
    f.box(oak, x, y, z, w + 0.026, w + 0.026, 0.064);
    for (const d of sides) {
      f.rod(bronze, x + d * 0.236, 1.597, z, 0.019, 0.197, 0.019);
      f.rock(trim, x + d * 0.342, 1.695, z, 0.061, 0.083, 0.072);
      f.box(rim, x + d * 0.326, y, z, 0.02, w, 0.082);
    }
    framed(f, t, plate);
  }
  function yard(f, t, plate = aim(t)) {
    const { x, y, z, w } = plate;
    // Overlaid on the front threshold, inside the curb. Preserve the
    // player's two side medallions and any carpet on which the tile rests.
    const floor = t.k === 6 ? 0.318 : t.k === 14 ? 0.195 : 0.061;
    f.box(granite, x, (y + floor - 0.003) / 2, z, w + 0.016, y - floor - 0.003, w + 0.016);
    framed(f, t, plate);
  }
  function street(f, t) {
    framed(f, t, aim(t));
  }
  function slab(t) {
    return t.craft[0] !== "4" && t.craft[1] === "0";
  }
  function court(f, t, plate = aim(t)) {
    if (!slab(t)) {
      // Occupied centre or pond. Small inclined nameplate on the left
      // bank, opposite the public plaque. Nothing across the pond seam.
      const { x, w, tilt: a } = plate;
      const y = plate.y - 0.014 * Math.cos(a), z = plate.z - 0.014 * Math.sin(a);
      for (const d of sides) f.box(iron, x + d * 0.136, y / 2, z, 0.046, y, 0.05);
      f.box(oak, x, y, z, w + 0.023, 0.021, w + 0.023, a);
    }
    framed(f, t, plate);
  }
  return { aim, plates, house, yard, street, court, slab };
})();
