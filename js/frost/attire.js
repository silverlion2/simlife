"use strict";
// All measurements are local to a named joint. A fitting never floats in
// camera space. Both the dressing room and the live hero use the same kit.
Art.attire = (() => {
  const { Form, alloy, lit, pi, tau } = Art;
  const { brooch, leaf, mount, chain, crest } = Art.craft;
  const A = FrostArsenal;
  const ink = 0x131825,
    bright = alloy(0xd6e2ea),
    leather = 0x47251c,
    black = alloy(0x252435);
  const both = [-1, 1];
  function parts(root, equip) {
    const ring = equip[2]?.imprint;
    return A.slots.map((_, i) => {
      const g = equip[i] || A.blank(i);
      const m = g.imprint;
      const dye = m?.dye || 0,
        skin = m?.skin || 0,
        polish = m?.polish || 0,
        tier = g.tier;
      const [, shade, rim, jewel, drape] = A.dyes[dye];
      const cloth = dye ? drape : root.cloth;
      const border = dye ? rim : root.crest || tier === 3 ? 0xffce82 : 0xe0af5c;
      const socket = m?.stones.at(-1);
      const gem =
        socket !== undefined
          ? Number.parseInt(A.stones[socket][4].slice(1), 16)
          : dye
            ? jewel
            : root.crest
              ? root.gem
              : [0x9cecff, 0x6bdbff, 0xc395ff, 0xffbe54][tier];
      const source = dye
        ? Art.chased(shade)
        : root.crest
          ? root.steel
          : tier
            ? Art.chased([0, 0x42698e, 0x443962, 0x31374f][tier])
            : Art.chased(0x677d91);
      const address = (i + 1) * 8 + polish;
      const tag = (paint) => ({ ...paint, polish: address });
      const steel = tag(source);
      return {
        ...root,
        soul: g.soul || 0,
        school: g.soul ? FrostHeritage.bySlot[i].school : 0,
        soulTint: g.soul ? FrostHeritage.colors[FrostHeritage.bySlot[i].school] : 0,
        skin,
        headType: i === 0 ? A.fletching.read(m) : 0,
        edging: i === 9 ? m?.edging : undefined,
        lining: i === 1 ? m?.lining : undefined,
        sole: i === 3 ? m?.sole : undefined,
        balance: i === 0 ? A.balance(skin, m?.weight) : null,
        dye,
        cloth,
        border,
        tier,
        grade: tier,
        polish,
        gem,
        steel,
        sigil: ring?.dye ? A.dyes[ring.dye][3] : root.sigil,
        edge: tag(alloy(border)),
        panel: tag(Art.lacquer(cloth)),
        runes: m?.stones || [],
        sabaton: i === 3 && dye ? steel : tag(root.sabaton),
        temper: g.plus,
        word: A.word(m),
      };
    });
  }
  // A chased collet, element-cut stone and one through five raised rank
  // marks. Dimensions stay in the space of each fitting. The same faces
  // are baked into the wardrobe piece and into the knight's moving rig.
  function seal(f, p, x, y, z, r, depth = r * 1.389) {
    if (!p.soul) return;
    const tone = p.soulTint,
      fire = lit(tone),
      luster = alloy(0xffe2a7);
    const school = p.school;
    const angle = school === 0 ? 0.163 : 0;
    const path = (a, h, d) => [x + Math.sin(a) * r * h, y + Math.cos(a) * r * h, z + r * d];
    const tube = (v, h, d, w) =>
      f.hoop(v, x, y, z + r * d, r * h, r * w, 0, 0, angle, school === 1 ? 10 : school === 2 ? 6 : 8);
    // Taper into solid metal even on an undercut helmet or curved shield.
    f.sweep(
      p.steel,
      [
        [x, y, z - depth, 0.56 * r],
        [x, y, z - 0.64 * r, 0.768 * r],
        [x, y, z - 0.144 * r, 0.972 * r],
      ],
      8,
    );
    f.sweep(
      p.edge,
      [
        [x, y, z - 0.664 * r, 0.771 * r],
        [x, y, z - 0.515 * r, 0.884 * r],
      ],
      8,
    );
    f.rock(black, x, y, z - 0.144 * r, r * 2.33, r * 2.19, r * 1.21);
    f.rock(p.panel, x, y, z + 0.17 * r, r * 2.21, r * 2.03, r * 0.481);
    tube(p.edge, 1, 0.219, 0.121);
    tube(fire, 0.77, 0.337, 0.044);
    // Long shards for frost, a fluted corona for flame, and alternating
    // rays for lightning. Physical seals carry a split pair of antlers.
    for (const d of both) {
      if (school === 0) {
        const a = path(d * 1.898, 0.681, 0.29),
          b = path(d * 1.376, 1.184, 0.47),
          c = path(d * 0.854, 1.725, 0.63);
        f.sweep(
          luster,
          [
            [...a, 0.117 * r],
            [...b, 0.151 * r],
            [...c, 0.033 * r],
          ],
          5,
        );
        leaf(f, p.edge, fire, b, path(d * 1.21, 1.737, 0.541), 0.13 * r);
      } else {
        for (let j = 0; j < (school === 3 ? 2 : 3); j++) {
          const a = (0.506 + 0.577 * j) * d;
          const radius = school === 1 ? 1.3 + 0.19 * (j % 2) : school === 2 ? 1.582 : j ? 1.116 : 1.64;
          leaf(
            f,
            p.edge,
            j % 2 ? luster : fire,
            path(a, 0.819, 0.161),
            path(a + (school === 3 ? 0.43 : 0), radius, 0.387),
            0.159 * r,
          );
        }
      }
    }
    const side = school === 3 ? 0.51 : 0;
    leaf(
      f,
      fire,
      luster,
      path(pi + side, 0.646, 0.594),
      path(side, school === 1 ? 0.878 : 0.716, 0.607),
      r * (school === 1 ? 0.384 : 0.546),
    );
    for (let i = 0; i < p.soul; i++) {
      const a = pi + (i - (p.soul - 1) * 0.5) * 0.433;
      leaf(f, luster, fire, path(a, 0.874, 0.42), path(a, 1.481, 0.551), r * 0.166);
    }
    if (p.soul >= 4) tube(luster, 0.646, 0.498, 0.052);
    if (p.soul === 5) leaf(f, fire, luster, path(0, 0.729, 0.473), path(0, 2.017, 0.534), r * 0.219);
  }
  function bindSeal(f, p, offhand) {
    if (!p.soul) return;
    if (offhand) return seal(f, p, 0, 0, p.honor ? 0.422 : p.skin ? 0.348 : 0.291, 0.119);
    const [y, z, r] = [
      [0.78, 0.079, 0.078],
      [1.282, 0.306, 0.114],
      [1.285, 0.458, 0.137],
      [0.3, 0.227, 0.076],
      [0.79, 0.111, 0.074],
      [2.384, 0.192, 0.092],
      [0.221, 0.098, 0.064],
    ][p.skin];
    seal(f, p, 0, y, z, r);
  }
  function socketMarks(f, p, x, y, z, vertical = true) {
    for (let i = 0; i < p.runes.length; i++) {
      const color = Number.parseInt(A.stones[p.runes[i]][4].slice(1), 16);
      const shift = i * 0.078;
      const px = x + (vertical ? 0 : shift),
        py = y + (vertical ? shift : 0);
      const seat =
        p.balance?.fitted && (p.skin === 1 || p.skin === 2) && Math.abs(py - p.balance.y) < 0.107 ? 0.13 : z;
      f.rock(black, px, py, seat, 0.065, 0.078, 0.042);
      f.rock(lit(color), px, py, seat + 0.017, 0.042, 0.057, 0.03);
    }
  }
  // The same detents that determine inertia place the smith's fittings.
  // Keep them on the flats or the haft. They never extend blade reach.
  function ballast(f, p, limb = /** @type {number[][]|null} */ (null), sign = 1) {
    const b = p.balance;
    if (!b?.fitted) return;
    const y = b.y,
      rim = p.edge,
      coal = alloy(0x242431),
      inlay = lit(p.gem);
    const brass = { ...alloy(0xf7c377), polish: p.steel.polish };
    if (limb) {
      // Mount to the actual sloping limb on each side of the grip.
      // The two cheeks sit outside the bowstring's plane of travel.
      const i = limb.findIndex(([u]) => u >= y);
      const [l, a, ra] = limb[i - 1],
        [r, z, rb] = limb[i];
      const t = (y - l) / (r - l);
      const h = a + t * (z - a),
        rad = ra + t * (rb - ra);
      const theta = Math.atan2(z - a, r - l) * sign;
      (f.group.userData.ballast ??= []).push([0, y * sign, h]);
      for (const s of both) {
        const x = s * (rad + 0.012);
        f.rock(rim, x, y * sign, h, 0.071, 0.197, 0.127, theta);
        f.rock(coal, x + s * 0.011, y * sign, h, 0.064, 0.153, 0.111, theta);
        f.rock(brass, x + s * 0.019, y * sign, h, 0.059, 0.112, 0.086, theta);
        f.rock(inlay, x + s * 0.038, y * sign, h, 0.032, 0.071, 0.057, theta);
      }
      return;
    }
    if (p.skin === 0 || p.skin === 6) {
      const curved = p.skin === 6,
        x = curved ? [0.002, 0.014, 0.018, 0.012, -0.021][b.band] : 0;
      const tilt = curved && b.band === 4 ? 0.341 : 0;
      f.group.userData.ballast = [[x, y, 0]];
      for (const face of both) {
        // Split the inset alongside the fuller and leave the sockets exposed.
        const z = face * (curved ? 0.043 : 0.041);
        f.rock(coal, x, y, z * 0.66, 0.108, 0.212, 0.05, 0, 0, tilt);
        for (const side of both) {
          const edge = side * (curved ? 0.054 : 0.042);
          const fillet = (v, w, depth, width) => [
            x + v * edge - w * Math.sin(tilt),
            y + w,
            depth * face,
            width,
          ];
          f.sweep(
            brass,
            [
              fillet(0.17, -0.111, 0.038, 0.003),
              fillet(1.05, -0.037, 0.035, 0.014),
              fillet(1.05, 0.037, 0.035, 0.014),
              fillet(0.17, 0.111, 0.038, 0.003),
            ],
            6,
          );
          f.rock(rim, x + edge, y, z, 0.052, 0.077, 0.04, 0, 0, tilt);
          f.rock(inlay, x + edge, y, z + face * 0.014, 0.03, 0.052, 0.025, 0, 0, tilt);
        }
      }
      return;
    }
    f.group.userData.ballast = [[0, y, 0]];
    const rad = p.skin === 5 ? 0.074 : p.skin === 4 && b.band !== 4 ? 0.079 : 0.1;
    f.turn(
      coal,
      0,
      y,
      0,
      [
        [-0.085, 0.038],
        [-0.081, rad * 0.92],
        [-0.05, rad * 1.069],
        [0.05, rad * 1.069],
        [0.081, rad * 0.92],
        [0.085, 0.038],
      ],
      1,
      12,
    );
    for (const d of both) {
      f.turn(
        brass,
        0,
        y + d * 0.055,
        0,
        [
          [-0.021, rad * 0.811],
          [-0.01, rad * 1.189],
          [0.01, rad * 1.189],
          [0.021, rad * 0.811],
        ],
        1,
        12,
      );
      for (const a of [0, pi / 2]) {
        const x = Math.sin(a) * d,
          z = Math.cos(a) * d;
        f.rock(rim, x * rad * 1.063, y, z * rad * 1.063, 0.09, 0.126, 0.048, 0, a);
        f.rock(inlay, x * rad * 1.211, y, z * rad * 1.211, 0.054, 0.078, 0.032, 0, a);
      }
    }
  }
  function haft(f, p) {
    const { steel, edge, gem, panel } = p;
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [-0.441, 0],
        [-0.375, 0.063],
        [-0.296, 0.04],
        [0.159, 0.053],
        [0.31, 0.068],
        [0.837, 0.055],
        [1.166, 0.081],
        [1.643, 0.059],
        [1.719, 0],
      ],
      1,
      10,
    );
    // The grip is a closed sleeve. The binding overlaps the leather at
    // the seam and seats under the two metal collars.
    const { collar, spiral } = Art.armaments;
    f.turn(
      Art.hide(0x291516),
      0,
      0,
      0,
      [
        [-0.281, 0.051],
        [-0.262, 0.059],
        [0.203, 0.061],
        [0.239, 0.06],
      ],
      1,
      12,
    );
    spiral(f, Art.hide(0x613123), 0.062, -0.235, 0.211, 9, 0.042);
    spiral(f, Art.hide(0x2e1714), 0.063, -0.217, 0.229, 9, 0.006);
    for (const y of [-0.276, 0.244]) {
      collar(f, edge, y, 0.072, 0.065);
      collar(f, panel, y, 0.073, 0.022);
    }
    for (const [y, r] of [
      [0.35, 0.069],
      [0.718, 0.064],
      [0.844, 0.077],
    ])
      collar(f, edge, y, r, 0.042);
    const length = 0.346;
    for (const dir of both) {
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6;
        const rail = (t, r) => [
          r * Math.sin(a + 0.361 * t * dir),
          0.363 + t * length,
          r * Math.cos(a + 0.361 * t * dir),
        ];
        f.beam(dir === 1 ? panel : edge, rail(0, 0.067), rail(1, 0.061), 0.008, 0.008);
      }
    }
    for (const s of both) {
      f.sweep(
        edge,
        [
          [0, 0.247, 0, 0.029],
          [s * 0.137, 0.331, -0.024, 0.036],
          [s * 0.213, 0.441, -0.044, 0.006],
        ],
        7,
      );
      f.sweep(
        edge,
        [
          [s * 0.022, 0.687, 0.034, 0.018],
          [s * 0.112, 0.928, 0.049, 0.022],
          [s * 0.215, 1.102, 0.044, 0.003],
        ],
        6,
      );
    }
    f.rock(edge, 0, -0.366, 0, 0.182, 0.251, 0.159);
    f.rock(lit(gem), 0, -0.366, 0.077, 0.077, 0.149, 0.04);
    brooch(f, edge, gem, 0, 0.284, 0.081, 0.083);
    socketMarks(f, p, 0, 0.444, 0.081);
    if (p.word >= 0) f.glow(0, 0.514, 0.131, gem, 0.813, 0.48);
  }
  function axe(f, p) {
    const { steel, edge, gem, panel } = p;
    haft(f, p);
    // A concave double crescent with a distinct spine, hollow faces,
    // polished bevel, sharpening edge and hooks swept back to the haft.
    for (const s of both) {
      const { x: reach, y: height } = Art.armaments.faces[1];
      const curve = (u, w, d) => {
        const t = u - 0.5;
        const x = reach - 0.128 * (1 - Math.sin(pi * u)) - 0.188 * t * t * t;
        return [s * x * w, height + t * (0.316 + 0.65 * w) + 0.066 * (Math.sin(pi * u) - 1), d];
      };
      const layers = [
        [0, 0.28, 0.065, 0.076, steel],
        [0.28, 0.52, 0.076, 0.054, edge],
        [0.52, 0.78, 0.054, 0.091, panel],
        [0.78, 0.837, 0.091, 0.067, edge],
        [0.837, 1, 0.067, 0, bright],
      ];
      for (const [r, k, d1, d2, material] of layers) {
        // Close the top and heel of the crescent. Previously the two
        // faces stopped at a raised bead, leaving an opening between them.
        for (const u of [0, 1]) {
          const cap = [curve(u, r, d1), curve(u, k, d2)];
          if (d2) cap.push(curve(u, k, -d2));
          cap.push(curve(u, r, -d1));
          f.face(material, s === (u ? 1 : -1) ? cap : cap.reverse());
        }
      }
      for (const side of both) {
        for (const [r, k, d1, d2, material] of layers) {
          for (let j = 0; j < 12; j++) {
            const a = j / 12,
              b = (j + 1) / 12;
            const panel = [
              curve(a, r, side * d1),
              curve(a, k, side * d2),
              curve(b, k, side * d2),
              curve(b, r, side * d1),
            ];
            f.face(material, s === side ? panel : panel.reverse());
          }
        }
        for (const u of [0, 1])
          f.sweep(
            edge,
            [
              [...curve(u, 0.05, side * 0.065), 0.026],
              [...curve(u, 0.54, side * 0.069), 0.024],
              [...curve(u, 1, 0), 0.004],
            ],
            5,
          );
        for (const u of [0.157, 0.36, 0.5, 0.64, 0.843]) {
          const v = curve(u, 0.689, side * 0.08);
          f.rock(lit(gem), ...v, 0.044, 0.079, 0.029, 0, 0, s * (u - 0.5) * 0.76);
        }
      }
    }
    f.rod(edge, 0, 1.279, 0, 0.201, 0.409, 0.219);
    crest(f, panel, edge, gem, 0, 1.282, 0.113, 0.287, 8);
    leaf(f, edge, bright, [0, 1.39, 0], [0, 1.874, 0.022], 0.096, lit(gem));
    f.glow(0, 1.284, 0.197, gem, 0.561, 0.48);
  }
  function hammer(f, p) {
    const { steel, edge, gem, panel } = p;
    haft(f, p);
    const { x: reach, y } = Art.armaments.faces[2];
    // Octagonal faces with a shoulder, recessed collar and tooth inlays.
    f.turn(
      steel,
      0,
      y,
      0,
      [
        [-reach, 0],
        [-reach, 0.106],
        [-0.562, 0.139],
        [-0.557, 0.191],
        [-0.533, 0.269],
        [-0.488, 0.296],
        [-0.406, 0.296],
        [-0.364, 0.241],
        [-0.255, 0.213],
        [0, 0.351],
        [0.255, 0.213],
        [0.364, 0.241],
        [0.406, 0.296],
        [0.488, 0.296],
        [0.533, 0.269],
        [0.557, 0.191],
        [0.562, 0.139],
        [reach, 0.106],
        [reach, 0],
      ],
      1,
      8,
      0,
      0,
      pi / 2,
    );
    for (const d of both) {
      for (const [x, rad, w, mat] of [
        [0.307, 0.254, 0.036, edge],
        [0.343, 0.238, 0.039, lit(gem)],
        [0.397, 0.286, 0.046, edge],
        [0.519, 0.278, 0.029, bright],
      ]) {
        f.turn(
          mat,
          d * x,
          y,
          0,
          [
            [-w / 2, rad],
            [w / 2, rad],
          ],
          1,
          8,
          0,
          0,
          pi / 2,
        );
      }
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) * pi) / 4;
        const h = Math.sin(a),
          z = Math.cos(a);
        f.box(panel, d * 0.456, y + h * 0.273, z * 0.273, 0.062, 0.163, 0.013, -a);
        f.rock(edge, d * 0.456, y + h * 0.279, z * 0.279, 0.048, 0.043, 0.043);
        // The teeth are seated in the recess around the flat poll.
        // Their tips are below the surface that actually stops the swing.
        f.tip(
          bright,
          d * (reach - 0.028),
          y + h * 0.218,
          z * 0.218,
          0.072,
          0.047,
          0.069,
          0,
          0,
          (-d * pi) / 2,
        );
      }
      f.sweep(
        edge,
        [
          [d * 0.208, 1.124, 0.186, 0.018],
          [d * 0.304, 1.108, 0.241, 0.048],
          [d * 0.324, 1.05, 0.191, 0.009],
        ],
        5,
      );
      f.sweep(
        edge,
        [
          [d * 0.181, 1.399, 0.176, 0.026],
          [d * 0.253, 1.528, 0.144, 0.042],
          [d * 0.227, 1.722, 0.124, 0.006],
        ],
        6,
      );
      f.hoop(edge, 0, y, d * 0.289, 0.18, 0.039, 0, 0, 0, 12);
      f.hoop(lit(gem), 0, y, d * 0.302, 0.141, 0.021, 0, 0, 0, 12);
    }
    crest(f, steel, edge, gem, 0, y, 0.337, 0.196, 6);
    f.glow(0, y, 0.45, gem, 0.839, 0.46);
    leaf(f, edge, steel, [0, 1.48, 0], [0, 1.839, 0], 0.079, lit(gem));
  }
  function edging(f, p) {
    const id = p.edging;
    const rim = FrostGuardFace.fitting(p.skin, id);
    if (!rim) return;
    const copper = alloy(0xb86838);
    const cord = Art.hide(0xad7641),
      hide = Art.hide(0x51251c);
    const rail = id === 2 ? copper : p.edge;
    const panel = id === 2 ? alloy(0x965035) : id === 1 ? bright : p.steel;
    const bands =
      id === 4
        ? [hide, cord, hide, hide, cord, hide, hide, hide]
        : [black, rail, panel, p.steel, rail, black, p.steel, rail];
    for (const { a, b, c, band } of rim.triangles) f.face(bands[band], [a, b, c]);
    // Each fluted plate follows its own bevel. Its ridge and the
    // dark rebate are embossed inside the rolled outer lip.
    const accent = id === 1 ? p.steel : id === 2 ? alloy(0xd08b57) : bright;
    for (const [a, b, c, d] of rim.panels) {
      const point = (s, t, h) => {
        const lerp = (l, r, k) => l + (r - l) * k;
        const at = (k) => lerp(lerp(a[k], b[k], s), lerp(c[k], d[k], s), t);
        return [at(0), at(1), at(2) + h];
      };
      const inner = point(0.5, 0.108, 0.003);
      const outer = point(0.5, 0.92, 0.003);
      const middle = point(0.5, id === 2 ? 0.62 : 0.36, 0.014);
      const left = point(0.162, 0.51, 0.004),
        right = point(0.838, 0.51, 0.004);
      f.face(black, [a, b, point(0.965, 0.099, 0.004), point(0.035, 0.099, 0.004)]);
      f.face(accent, [left, inner, middle]);
      f.face(panel, [inner, right, middle]);
      f.face(id === 3 ? p.edge : rail, [right, outer, middle]);
      f.face(p.steel, [outer, left, middle]);
      f.beam(black, a, c, 0.006);
      f.beam(accent, point(0.081, 0.12, 0.004), point(0.081, 0.93, 0.004), 0.004);
      f.rock(rail, ...point(0.5, 0.09, 0.004), 0.01, 0.01, 0.008);
    }
    for (const [x, y, z] of rim.studs) {
      f.rock(black, x, y, z, 0.023, 0.023, 0.012);
      f.rock(rail, x, y, z + 0.007, 0.016, 0.016, 0.013);
    }
    for (const [a, b] of rim.cords) f.beam(cord, a, b, 0.007);
  }
  function shield(f, p) {
    const { edge, gem, steel, skin, panel } = p;
    const tower = skin === 2;
    const sides = FrostGuardFace.outline(skin).length;
    const corner = (i, r, z) => FrostGuardFace.point(skin, i, r, z);
    const profile = [[1, -0.037], ...FrostGuardFace.rings];
    const material = [steel, edge, steel, edge, panel];
    for (let j = 0; j < sides; j++) {
      for (let l = 0; l < material.length; l++) {
        const [r, z] = profile[l],
          [s, q] = profile[l + 1],
          mat = material[l];
        f.face(mat, [corner(j, r, z), corner(j + 1, r, z), corner(j + 1, s, q), corner(j, s, q)]);
      }
      f.rock(edge, ...corner(j, 0.895, 0.132), 0.036, 0.037, 0.033);
      if (tower || j % 2 === 0) f.rock(lit(gem), ...corner(j, 0.893, 0.149), 0.017, 0.018, 0.012);
    }
    Art.craft.lining(
      f,
      p,
      Array.from({ length: sides }, (_, j) => corner(j, 1, -0.037)),
    );
    if (p.device) {
      socketMarks(f, p, -0.078, tower ? -0.321 : -0.344, 0.193, false);
      return;
    }
    f.hoop(edge, 0, 0, 0.208, 0.173, 0.022);
    if (tower) {
      for (const d of both) {
        leaf(f, bright, edge, [0, 0.046, 0.237], [0, d * 0.556, 0.186], 0.076, lit(gem));
        for (let j = 0; j < 3; j++) {
          const y = 0.048 - j * 0.103;
          leaf(f, edge, steel, [0, y, 0.201], [d * 0.294, y + 0.29, 0.186], 0.047, j === 0 ? lit(gem) : null);
        }
      }
      // The twelve buttresses support the ornament clear of the
      // running ribs. The narrow bevels catch light as the board turns.
      const { collar, rivet } = FrostGuardFace;
      const layers = [steel, edge, steel, steel, edge, steel];
      for (let i = 0; i < 12; i++) {
        for (let j = 1; j < collar.length; j++)
          f.face(layers[j - 1], [rivet(i, j - 1), rivet(i + 1, j - 1), rivet(i + 1, j), rivet(i, j)]);
        f.beam(edge, rivet(i, 3), rivet(i, 4), 0.0068);
      }
      brooch(f, edge, gem, 0, 0, 0.298, 0.104, 12);
    } else {
      crest(f, edge, steel, gem, 0, 0, 0.227, 0.364, 12);
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6;
        leaf(
          f,
          steel,
          edge,
          [Math.sin(a) * 0.418, Math.cos(a) * 0.418, 0.13],
          [Math.sin(a) * 0.533, Math.cos(a) * 0.533, 0.16],
          0.05,
        );
      }
    }
    socketMarks(f, p, -0.078, -0.321, 0.197, false);
    f.glow(0, 0, 0.337, gem, 0.491, 0.397);
  }

  function helmet(f, p) {
    seal(f, p, 0, p.honor ? 0.148 : 0.126, p.honor ? 0.337 : p.skin === 2 ? 0.258 : 0.213, 0.068, 0.151);
    if (p.honor) return Art.insignia.crown(f, p);
    const { skin, edge, gem, steel, panel } = p;
    if (skin === 1) {
      for (const s of both) {
        f.rock(panel, s * 0.208, 0.054, -0.062, 0.147, 0.254, 0.251);
        for (let j = 0; j < 5; j++) {
          const x = 0.376 + j * 0.046,
            y = 0.538 - 0.079 * j;
          leaf(
            f,
            j % 2 ? edge : bright,
            panel,
            [s * 0.19, 0.021, 0.056 - j * 0.033],
            [s * x, y, -0.273 - j * 0.036],
            0.073,
            j % 2 ? edge : lit(gem),
            0.438,
          );
          leaf(
            f,
            steel,
            edge,
            [s * 0.218, -0.033, 0.076 - j * 0.028],
            [s * (x - 0.059), y * 0.61, -0.191 - j * 0.041],
            0.046,
          );
        }
        f.hoop(edge, s * 0.257, 0.027, -0.041, 0.081, 0.016, 0, pi / 2, 0, 12);
        f.rock(lit(gem), s * 0.271, 0.03, -0.036, 0.057, 0.105, 0.094);
      }
      leaf(f, edge, bright, [0, 0.063, 0.257], [0, 0.361, 0.061], 0.067, lit(gem));
    } else if (skin === 2) {
      for (const d of both) {
        f.sweep(
          steel,
          [
            [d * 0.166, 0.074, 0.012, 0.071],
            [d * 0.31, 0.169, -0.055, 0.094],
            [d * 0.411, 0.281, -0.026, 0.077],
            [d * 0.416, 0.383, 0.069, 0.047],
            [d * 0.335, 0.451, 0.161, 0.008],
          ],
          9,
        );
        for (let j = 0; j < 4; j++) {
          const x = d * (0.202 + 0.04 * j),
            y = 0.103 + 0.037 * j;
          f.turn(
            j % 2 ? panel : edge,
            x,
            y,
            -0.041,
            [
              [0, 0.107 - j * 0.006],
              [0.026, 0.108 - j * 0.006],
            ],
            1.014,
            10,
            0,
            0,
            -d * 0.841,
          );
        }
        f.sweep(
          lit(gem),
          [
            [d * 0.262, 0.153, 0.021, 0.009],
            [d * 0.391, 0.281, 0.053, 0.013],
            [d * 0.405, 0.378, 0.109, 0.006],
            [d * 0.337, 0.445, 0.164, 0.002],
          ],
          5,
        );
        leaf(f, edge, panel, [d * 0.212, 0.019, 0.083], [d * 0.084, -0.247, 0.201], 0.077, steel, 0.451);
        f.sweep(
          edge,
          [
            [d * 0.201, 0.035, 0.148, 0.021],
            [d * 0.092, 0.007, 0.244, 0.027],
            [0, 0.016, 0.277, 0.018],
          ],
          6,
        );
        for (let j = 0; j < 3; j++)
          f.box(
            ink,
            d * (0.063 + 0.026 * j),
            -0.121,
            0.273 - j * 0.017,
            0.012,
            0.078,
            0.022,
            0,
            d * 0.487,
            0.077 * d,
          );
      }
      f.turn(
        steel,
        0,
        0.171,
        0,
        [
          [0, 0.166],
          [0.067, 0.154],
          [0.111, 0],
        ],
        1.143,
        13,
      );
      crest(f, steel, edge, gem, 0, 0.113, 0.223, 0.111, 6);
    }
    if (p.runes.length) socketMarks(f, p, -0.081, 0.119, 0.227, false);
  }
  // Spring leaves, nested plates and straps are attached to the same
  // five load paths that receive a player's hit. Each has its own joint.
  // Never bake the preview compression into either the item or the save.
  function padding(root, p) {
    const id = p.lining;
    if (!id) return null;
    const { edge, panel, steel } = p;
    const copper = alloy(0xb76233),
      iron = alloy(0x424c5c);
    const dark = Art.hide(0x38201a),
      tan = Art.hide(0x95502d);
    const plates = Array.from({ length: 5 }, () => new Form());
    const [, , front, yoke, back] = plates;
    const laminate = id === 1,
      collar = id === 2,
      scales = id === 3,
      spring = id === 4;
    const trim = spring ? copper : edge;
    const rivet = (f, x, y, z, r = 0.012) => {
      f.orb(iron, x, y, z, r * 2.6, r * 2.6, r * 1.6);
      f.orb(trim, x, y, z + 0.006, r * 1.85, r * 1.85, r * 1.56);
    };
    // Rolled, leather-padded gorget. Its wide lower rim spreads a
    // vertical blow out to both shoulders without surrounding the head.
    const lift = collar ? 0.046 : 0;
    yoke.turn(
      collar ? steel : dark,
      0,
      1.695,
      0,
      [
        [0, 0.34],
        [0.042, 0.386],
        [0.098 + lift, 0.312],
        [0.122 + lift, 0.247],
      ],
      0.832,
      24,
    );
    for (const [h, r] of [
      [0.033, 0.389],
      [0.093 + lift, 0.322],
    ]) {
      yoke.turn(
        trim,
        0,
        1.695 + h,
        0,
        [
          [0, r],
          [0.013, r - 0.004],
        ],
        0.838,
        24,
      );
    }
    if (collar) {
      yoke.turn(
        iron,
        0,
        1.789,
        0,
        [
          [0, 0.365],
          [0.028, 0.354],
          [0.033, 0.35],
        ],
        0.834,
        24,
      );
      for (let j = -4; j <= 4; j++) {
        const a = j * 0.262;
        rivet(yoke, 0.362 * Math.sin(a), 1.802, 0.298 * Math.cos(a), 0.014);
      }
    }
    // Twin retaining belts and the hinge on the back of the corslet.
    for (const d of both) {
      const flank = plates[d === 1 ? 0 : 1];
      const n = laminate ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const y = 1.172 + i * (laminate ? 0.087 : 0.227);
        const x = d * (0.322 + (i / (n - 1)) * 0.01);
        const points = [
          [0.091 * d, y + 0.049, 0.291],
          [0.226 * d, y + 0.003, 0.23],
          [x * 0.961, y - 0.016, 0.135],
          [x * 1.017, y - 0.027, 0.064],
          [x * 1.023, y - 0.035, -0.056],
          [x * 0.873, y - 0.031, -0.157],
          [x * 0.633, y - 0.019, -0.208],
          [d * 0.032, y + 0.052, -0.263],
        ];
        // Sweep a flat strip, including edges and the leather return.
        // A square beam twists as it bends round the ribs. Here both
        // long edges retain the chosen spacing on the curved part.
        const inner = laminate && i % 2 === 1;
        const w = laminate ? 0.076 : 0.044;
        const welt = inner ? edge : iron;
        const outer = inner ? steel : laminate ? tan : dark;
        const row = (h, depth) =>
          points.map(([x, y, z]) => [x * (1 + depth), y + h * w * 0.5, z * (1 + depth)]);
        const high = row(1, 0.042),
          low = row(-1, 0.042),
          under = row(-1, -0.06),
          over = row(1, -0.06);
        const strip = (paint, a, b) => {
          for (let j = 0; j < a.length - 1; j++) {
            const corners = [a[j], a[j + 1], b[j + 1], b[j]];
            flank.face(paint, d === 1 ? corners : corners.reverse());
          }
        };
        strip(outer, low, high);
        strip(dark, over, under);
        strip(welt, high, over);
        strip(welt, under, low);
        for (const rail of [high, low])
          flank.sweep(
            welt,
            rail.map((pt) => [...pt, 0.006]),
            6,
          );
        if (laminate) {
          const [a, b] = points;
          for (let j = 1; j < 4; j++) {
            const u = j / 4;
            const x = a[0] * (1 - u) + b[0] * u,
              y = a[1] * (1 - u) + b[1] * u,
              z = a[2] * (1 - u) + b[2] * u;
            if (j === 3) rivet(flank, x * 1.057, y, z * 1.063);
            else flank.orb(iron, x * 1.051, y, z * 1.055, 0.012, 0.012, 0.008);
          }
        }
      }
      back.beam(iron, [0.134 * d, 1.639, -0.286], [0.033 * d, 1.217, -0.287], 0.044, 0.034);
      front.beam(edge, [d * 0.098, 1.196, 0.299], [d * 0.135, 1.412, 0.31], 0.022, 0.031);
      front.beam(dark, [d * 0.088, 1.15, 0.298], [d * 0.121, 1.429, 0.307], 0.044, 0.033);
      if (collar) {
        for (let k = 0; k < 3; k++) {
          const x = 0.126 + k * 0.078;
          leaf(
            yoke,
            edge,
            steel,
            [x * d, 1.771, 0.334 - x * 0.42],
            [d * (x + 0.073), 1.615 + k * 0.035, 0.327 - x * 0.435],
            0.041,
            iron,
          );
        }
      }
      if (spring) {
        for (let j = 0; j < 3; j++) {
          const z = 0.293 + 0.017 * j;
          front.sweep(
            j === 0 ? iron : copper,
            [
              [d * 0.262, 1.524, 0.228, 0.018],
              [d * 0.217, 1.426, z - 0.031, 0.015],
              [d * (0.198 - j * 0.026), 1.314, z, 0.014],
              [d * (0.129 - j * 0.019), 1.222, z, 0.012],
              [d * 0.042, 1.166, 0.299, 0.01],
            ],
            6,
          );
        }
        for (let j = 0; j < 3; j++) {
          const top = 1.467 - j * 0.094;
          flank.sweep(
            copper,
            [
              [d * 0.198, top, 0.243, 0.013],
              [d * 0.296, top - 0.048, 0.18, 0.015],
              [d * 0.354, top - 0.109, 0.07, 0.011],
            ],
            6,
          );
        }
        rivet(front, 0.25 * d, 1.511, 0.254, 0.023);
      }
    }
    for (let k = 0; k < 4; k++) {
      back.box(k % 2 ? copper : iron, 0, 1.218 + k * 0.103, -0.291, 0.095, 0.09, 0.045);
      back.rod(edge, 0, 1.254 + k * 0.103, -0.312, 0.022, 0.135, 0.022, 0, 0, pi / 2);
    }
    if (scales) {
      for (let j = 0; j < 4; j++) {
        const y = 1.304 - j * 0.067;
        for (let k = -2; k <= 2; k++) {
          const x = k * 0.068,
            dz = 0.358 - 0.011 * k * k - 0.007 * j;
          const a = [x, y + 0.088 + 0.006 * k * k, dz - 0.022],
            b = [x, y - 0.033 + 0.006 * k * k, dz + 0.026];
          leaf(front, steel, (j + k) % 2 ? iron : bright, a, b, 0.05, edge, 0.43);
          front.sweep(
            trim,
            [
              [x - 0.05, y + 0.035 + 0.006 * k * k, dz, 0.004],
              [...b, 0.006],
              [x + 0.05, y + 0.035 + 0.006 * k * k, dz, 0.004],
            ],
            4,
          );
        }
      }
    } else {
      for (let j = 0; j < 2; j++) {
        const y = 1.211 + j * 0.172;
        front.box(iron, 0, y, 0.308, 0.241, 0.054, 0.039);
        front.box(laminate ? tan : spring ? copper : panel, 0, y, 0.33, 0.197, 0.036, 0.009);
        for (const d of both) rivet(front, d * 0.089, y, 0.34);
      }
      brooch(front, trim, p.gem, 0, 1.294, 0.332, 0.06);
    }
    const joints = plates.map((form, i) => {
      const part = mount(root, form);
      part.userData.pad = i;
      return part;
    });
    return (pad) => {
      const flex = FrostLining.flex;
      const left = flex(pad, 0),
        right = flex(pad, 1),
        chest = flex(pad, 2),
        top = flex(pad, 3),
        spine = flex(pad, 4);
      joints[0].position.x = -0.027 * left;
      joints[1].position.x = 0.027 * right;
      joints[2].position.z = -(spring ? 0.043 : 0.031) * chest - (left + right) * 0.004;
      joints[3].position.y = -(collar ? 0.049 : 0.027) * top;
      joints[4].position.z = 0.024 * spine;
    };
  }
  function chest(root, p) {
    const { edge, steel, skin, cloth, panel, gem } = p;
    const f = new Form();
    if (skin === 1) {
      for (let j = 0; j < 3; j++) {
        const y = 1.184 + 0.063 * j;
        f.turn(
          j % 2 ? panel : steel,
          0,
          y,
          0,
          [
            [0, 0.313],
            [0.036, 0.296],
            [0.062, 0.302],
          ],
          0.861,
          19,
        );
        f.turn(
          edge,
          0,
          y,
          0,
          [
            [0, 0.317],
            [0.018, 0.308],
          ],
          0.868,
          19,
        );
      }
      // Chased pectoral with a raised lion mask in two metals.
      for (const d of both) {
        for (let i = 0; i < 4; i++)
          leaf(
            f,
            edge,
            steel,
            [d * 0.056, 1.636 - i * 0.058, 0.323],
            [d * (0.352 - 0.044 * i), 1.729 - i * 0.154, 0.216],
            0.078,
            i % 2 ? edge : null,
          );
        f.rock(edge, d * 0.087, 1.567, 0.352, 0.131, 0.168, 0.097);
        f.rock(lit(gem), d * 0.062, 1.556, 0.402, 0.063, 0.027, 0.021, 0, 0, d * 0.447);
        f.tip(bright, d * 0.044, 1.391, 0.383, 0.036, 0.099, 0.031, 0, 0, pi);
        leaf(f, edge, panel, [d * 0.078, 1.613, 0.352], [d * 0.144, 1.741, 0.328], 0.039);
      }
      f.rock(edge, 0, 1.494, 0.371, 0.157, 0.211, 0.133);
      f.rock(black, 0, 1.487, 0.421, 0.089, 0.064, 0.043);
      f.rock(steel, 0, 1.413, 0.354, 0.14, 0.119, 0.111);
    } else if (skin === 2) {
      f.turn(
        Art.links(0x706461),
        0,
        1.11,
        0,
        [
          [0, 0.312],
          [0.193, 0.278],
          [0.472, 0.341],
        ],
        0.842,
        20,
      );
      for (const d of both) {
        const band = [
          [d * 0.316, 1.752, 0.168, 0.043],
          [d * 0.212, 1.641, 0.251, 0.049],
          [0, 1.413, 0.306, 0.045],
          [-d * 0.213, 1.203, 0.201, 0.044],
          [-d * 0.294, 1.149, 0.088, 0.039],
        ];
        f.sweep(leather, band, 7);
        for (const side of both)
          f.sweep(
            edge,
            band.map(([x, y, z]) => [x + 0.024 * side, y, z + 0.039, 0.007]),
            5,
          );
        for (let j = 0; j < 5; j++)
          f.rock(edge, d * (0.186 - 0.03 * j), 1.288 + 0.028 * j, 0.253 + 0.022 * j, 0.022, 0.022, 0.013);
        for (let j = 0; j < 4; j++)
          leaf(
            f,
            panel,
            steel,
            [d * 0.202, 1.117 - j * 0.084, 0.221],
            [d * (0.427 - 0.017 * j), 0.909 - j * 0.103, 0.236],
            0.083,
            edge,
          );
      }
      brooch(f, edge, gem, 0, 1.419, 0.348, 0.091);
    }
    for (const d of both) seal(f, p, d * 0.212, 1.558, 0.296, 0.06, 0.147);
    socketMarks(f, p, -0.078, 1.244, 0.294, false);
    if (p.honor) Art.insignia.coat(f, p);
    mount(root, f);
    return padding(root, p);
  }
  function shoulders(f, p, d) {
    seal(f, p, d * 0.171, 0.019, p.honor ? 0.308 : 0.267, 0.077, 0.173);
    if (p.honor) return Art.insignia.shoulder(f, p, d);
    const { edge, steel, skin, cloth, panel, gem } = p;
    if (skin === 0) return;
    if (skin === 1) {
      const x = d * 0.113;
      f.rock(steel, x, 0.027, 0, 0.48, 0.446, 0.557);
      for (const side of both) {
        const dx = x + side * 0.123;
        f.sweep(
          panel,
          [
            [dx, 0.039, 0.161, 0.062],
            [dx, 0.166, 0.084, 0.069],
            [x + side * 0.178, 0.341, -0.109, 0.002],
          ],
          6,
        );
        leaf(f, edge, steel, [dx, 0.049, 0.19], [x + side * 0.191, 0.31, -0.081], 0.041);
        f.sweep(
          edge,
          [
            [x, 0.08, 0.28, 0.027],
            [dx, 0.133, 0.229, 0.043],
            [x + side * 0.213, 0.167, 0.099, 0.003],
          ],
          6,
        );
        f.rock(lit(gem), x + side * 0.077, 0.046, 0.27, 0.067, 0.041, 0.047, 0, 0, side * 0.31);
        for (let j = 0; j < 3; j++) {
          const base = [dx, 0.077 - j * 0.074, 0.119 - j * 0.041];
          leaf(
            f,
            j === 1 ? panel : steel,
            edge,
            base,
            [dx + side * (0.164 - 0.021 * j), -0.24 - j * 0.052, -0.133],
            0.081,
            edge,
          );
        }
        f.tip(bright, x + side * 0.067, -0.093, 0.32, 0.047, 0.148, 0.046, 0, 0, pi + side * 0.12);
      }
      f.rock(edge, x, -0.011, 0.261, 0.172, 0.153, 0.23);
      f.rock(black, x, 0.007, 0.361, 0.111, 0.063, 0.055);
      f.rock(panel, x, -0.089, 0.286, 0.14, 0.116, 0.12);
    } else {
      for (let j = 0; j < 6; j++) {
        const y = 0.432 - j * 0.091,
          dx = 0.404 + j * 0.035;
        leaf(
          f,
          j % 2 ? steel : bright,
          panel,
          [d * 0.031, 0.086 - j * 0.037, 0.097],
          [d * dx, y, -0.241 - j * 0.044],
          0.076,
          j % 2 ? edge : lit(gem),
          0.46,
        );
        leaf(
          f,
          edge,
          panel,
          [0, 0.061 - j * 0.037, 0.174],
          [d * (dx - 0.127), y * 0.732, 0.091 - j * 0.053],
          0.051,
          null,
          0.646,
        );
      }
      crest(f, panel, edge, gem, d * 0.111, -0.029, 0.236, 0.141, 6);
    }
  }
  function hands(f, p) {
    seal(f, p, 0, -0.188, p.skin === 1 ? 0.207 : 0.162, 0.061);
    const { edge, steel, skin, gem, panel } = p;
    if (skin === 1) {
      for (let j = 0; j < 3; j++)
        leaf(
          f,
          steel,
          bright,
          [0, -0.346, 0.089],
          [0.089 - j * 0.089, -0.126 + j * 0.046, 0.269],
          0.047,
          edge,
          0.57,
        );
      leaf(f, steel, edge, [0, -0.287, 0.134], [0, 0.117, 0.218], 0.094, lit(gem));
      f.rock(lit(gem), 0, -0.247, 0.182, 0.046, 0.109, 0.032);
    } else if (skin === 2) {
      for (let j = 0; j < 5; j++) {
        const y = -0.333 + j * 0.057;
        f.hoop(j % 2 ? edge : steel, 0, y, 0, 0.133 + j * 0.005, 0.021, pi / 2, 0, 0.193, 10);
        f.rock(j % 2 ? panel : lit(gem), 0, y, 0.144 + j * 0.003, 0.074, 0.052, 0.048);
      }
    }
  }
  function ring(f, p, display = false) {
    // A seal on the sword-side index finger. Keep it readable under the
    // crossguard by extending the setting across the dorsal knuckle.
    const { edge, steel, skin, gem, panel } = p;
    const x = -0.086,
      y = -0.376,
      z = 0.117;
    // In the glass case the back of the ring stays visible. A broad shank
    // carries a darker enameled channel and two milled edges.
    if (display && skin !== 1) {
      f.turn(
        steel,
        x,
        y,
        0.01,
        [
          [-0.028, 0.092],
          [-0.024, 0.104],
          [0.024, 0.104],
          [0.028, 0.092],
          [0.021, 0.088],
          [-0.021, 0.088],
          [-0.028, 0.092],
        ],
        1,
        48,
      );
      for (const s of both) {
        f.hoop(edge, x, y + 0.023 * s, 0.01, 0.101, 0.005, pi / 2, 0, 0, 48);
        f.sweep(
          edge,
          [
            [x + s * 0.095, y, 0.049, 0.008],
            [x + s * 0.071, y, 0.096, 0.014],
            [x + s * 0.044, y, 0.134, 0.014],
            [x, y, 0.141, 0.009],
          ],
          9,
        );
        leaf(f, edge, panel, [x + s * 0.084, y, 0.083], [x + s * 0.043, y + 0.034, 0.147], 0.016);
      }
      for (let i = 0; i < 18; i++) {
        const a = (i * tau) / 18,
          dx = Math.sin(a),
          dz = Math.cos(a);
        f.rock(i % 2 ? edge : lit(gem), x + dx * 0.105, y, 0.01 + dz * 0.105, 0.015, 0.021, 0.013, 0, a, 0);
      }
    }
    if (skin === 1) {
      for (let i = -1; i <= 1; i++) {
        const y0 = y + 0.043 * i;
        f.hoop(edge, display ? x : -0.062, y0, 0.03, 0.099, 0.009, pi / 2, 0, 0, display ? 42 : 10);
        if (display) {
          f.hoop(steel, x, y0, 0.03, 0.106, 0.006, pi / 2, 0, 0, 42);
          for (let j = 0; j < 20; j++) {
            const a = (j * pi) / 10;
            f.rock(
              j % 4 ? edge : lit(gem),
              x + 0.11 * Math.sin(a),
              y0,
              0.03 + 0.11 * Math.cos(a),
              0.01,
              0.012,
              0.009,
              0,
              a,
              0,
            );
          }
          brooch(f, i ? steel : edge, gem, x, y0, z + 0.026, i ? 0.023 : 0.029, 12);
          for (const s of both)
            f.sweep(
              edge,
              [
                [x + s * 0.061, y0, z + 0.003, 0.009],
                [x + s * 0.031, y0, z + 0.023, 0.006],
                [x, y0, z + 0.031, 0.007],
              ],
              6,
            );
        } else f.rock(lit(gem), x - 0.015 * i, y0, z + 0.012, 0.038, 0.041, 0.024);
      }
    } else if (skin === 2) {
      for (const d of both)
        leaf(f, edge, steel, [x, y, z], [x + d * 0.095, y + 0.109, z + 0.041], 0.034, lit(gem));
      leaf(f, edge, bright, [x, y + 0.056, z], [x, y - 0.091, z + 0.066], 0.044);
      if (display) {
        for (const d of both) {
          for (let j = 0; j < 4; j++) {
            leaf(
              f,
              j % 2 ? edge : steel,
              bright,
              [x + d * 0.018, y + 0.019 - j * 0.009, z + 0.034],
              [x + d * (0.093 - j * 0.009), y + 0.084 - j * 0.028, z + 0.039],
              0.014,
              j === 1 ? lit(gem) : null,
            );
          }
          f.rock(edge, x + d * 0.015, y + 0.029, z + 0.057, 0.027, 0.048, 0.031, 0, 0, d * 0.66);
          f.rock(lit(gem), x + d * 0.017, y + 0.026, z + 0.074, 0.013, 0.01, 0.007);
        }
        brooch(f, steel, gem, x, y - 0.009, z + 0.059, 0.024, 10);
      } else f.rock(lit(gem), x, y + 0.011, z + 0.068, 0.037, 0.051, 0.021);
    } else {
      if (!display) f.hoop(edge, -0.066, y, 0.023, 0.103, 0.013, pi / 2, 0, 0, 13);
      if (display) {
        for (const s of both) {
          f.hoop(s > 0 ? steel : edge, x, y, z + 0.026 + s * 0.004, 0.049, 0.006, 0, 0, pi * 0.125, 8);
          for (let i = 0; i < 4; i++)
            f.rock(edge, x + s * (0.027 - 0.003 * i), y - 0.032 + i * 0.021, z + 0.053, 0.009, 0.01, 0.007);
        }
      }
      brooch(f, edge, gem, x, y, z + 0.029, 0.048, 7);
    }
    seal(f, p, x, y, z + 0.077, 0.035);
    if (p.tier || p.dye) f.glow(x, y, z + 0.062, gem, 0.23, display ? 0.183 : 0.482);
  }

  function belt(root, p) {
    const { skin, edge, gem, steel, cloth, panel } = p,
      f = new Form();
    f.turn(
      panel,
      0,
      1.034,
      0,
      [
        [0, 0.321],
        [0.078, 0.322],
        [0.133, 0.319],
      ],
      0.82,
      20,
    );
    for (const y of [1.036, 1.169])
      f.turn(
        edge,
        0,
        y,
        0,
        [
          [0, 0.321],
          [0.012, 0.322],
        ],
        0.82,
        20,
      );
    for (let i = 0; i < 28; i++) {
      if (i === 0) continue;
      const a = (i * tau) / 28,
        dx = Math.sin(a),
        dz = Math.cos(a);
      for (const y of [1.061, 1.15]) f.rock(edge, dx * 0.321, y, dz * 0.267, 0.012, 0.012, 0.014);
      if (i % 4 === 2) {
        f.box(steel, dx * 0.324, 1.106, dz * 0.267, 0.039, 0.154, 0.025, 0, a);
        f.rock(edge, dx * 0.335, 1.105, dz * 0.281, 0.033, 0.045, 0.021, 0, a);
      }
    }
    if (skin === 0) {
      for (const d of both)
        for (let j = 0; j < 3; j++) {
          leaf(
            f,
            edge,
            steel,
            [d * 0.027, 1.139 - 0.029 * j, 0.303],
            [d * (0.163 - 0.021 * j), 1.158 - 0.039 * j, 0.235 + 0.012 * j],
            0.017,
          );
        }
      f.hoop(edge, 0, 1.109, 0.278, 0.074, 0.012, 0, 0, 0, 10);
      brooch(f, edge, gem, 0, 1.109, 0.288, 0.048, 8);
    } else if (skin === 1) {
      for (const d of both) {
        for (let k = 0; k < 2; k++) {
          const x = d * (0.221 + 0.099 * k),
            z = 0.309 - 0.089 * k;
          const liquid = lit([gem, 0xff573d][k]);
          f.rock(liquid, x, 0.982, z, 0.1, 0.17, 0.096);
          f.rod(edge, x, 1.078, z, 0.064, 0.067, 0.059);
          f.rod(leather, x, 1.112, z, 0.044, 0.024, 0.039);
          for (const y of [0.936, 1.01]) f.hoop(steel, x, y, z, 0.048, 0.009, pi / 2, 0, 0, 9);
        }
        f.beam(edge, [d * 0.312, 1.094, 0.09], [d * 0.346, 1.098, 0.25], 0.024);
      }
      crest(f, panel, edge, gem, 0, 1.108, 0.287, 0.096, 4);
    } else {
      for (const d of both) {
        f.box(leather, d * 0.299, 0.969, 0.164, 0.193, 0.236, 0.142, 0, d * 0.551, 0.05 * d);
        f.box(panel, d * 0.314, 1.041, 0.224, 0.208, 0.123, 0.087, 0, d * 0.551, 0.05 * d);
        f.box(edge, d * 0.362, 1.01, 0.257, 0.063, 0.039, 0.018, 0, d * 0.551);
        chain(f, edge, [0, 1.114, 0.297], [0.308 * d, 1.043, 0.249], 0.172, 0.023, 14);
      }
      brooch(f, edge, gem, 0, 1.098, 0.281, 0.078);
    }
    seal(f, p, 0, 1.099, 0.351, 0.065);
    mount(root, f);
  }
  function pendant(root, p, display = false) {
    const { skin, edge, gem, steel, panel } = p,
      f = new Form();
    for (const d of both)
      f.sweep(
        edge,
        [
          [d * 0.207, 1.773, 0.234, 0.009],
          [d * 0.168, 1.672, 0.291, 0.012],
          [d * 0.093, 1.529, 0.331, 0.009],
          [0, 1.394, 0.368, 0.012],
        ],
        6,
      );
    const y = 1.346,
      z = 0.381;
    if (display) {
      for (const d of both) {
        chain(f, edge, [0, 1.395, 0.37], [d * 0.09, 1.529, 0.336], 0.001, 0.009, 11);
        chain(f, edge, [d * 0.09, 1.529, 0.336], [d * 0.173, 1.672, 0.292], 0.001, 0.009, 12);
        chain(f, edge, [d * 0.173, 1.672, 0.292], [d * 0.209, 1.776, 0.235], 0.001, 0.009, 8);
        brooch(f, edge, gem, d * 0.093, 1.529, 0.338, 0.021);
        f.sweep(
          edge,
          [
            [d * 0.209, 1.776, 0.235, 0.007],
            [d * 0.166, 1.811, 0.191, 0.007],
            [d * 0.071, 1.838, 0.167, 0.007],
            [0, 1.839, 0.166, 0.006],
          ],
          7,
        );
        f.hoop(edge, d * 0.045, 1.839, 0.164, 0.018, 0.004, pi / 2);
        f.hoop(edge, d * 0.107, 1.832, 0.178, 0.014, 0.003, pi / 2);
      }
      f.hoop(edge, 0, 1.429, 0.367, 0.023, 0.006, 0, 0, 0, 18);
      f.rock(lit(gem), 0, 1.429, 0.366, 0.017, 0.024, 0.018);
    }
    if (skin === 0) crest(f, panel, edge, gem, 0, y, z, 0.088, 6);
    if (skin === 1) {
      f.sweep(
        edge,
        [
          [-0.053, y + 0.081, z, 0.004],
          [-0.079, y + 0.014, z, 0.014],
          [-0.056, y - 0.047, z, 0.027],
          [0.006, y - 0.071, z, 0.024],
          [0.077, y - 0.027, z, 0.012],
          [0.079, y + 0.027, z, 0.003],
        ],
        7,
      );
      leaf(f, steel, lit(gem), [0, y - 0.049, z], [0, y + 0.074, z], 0.037);
    }
    if (skin === 2) {
      f.box(edge, 0, y, z, 0.051, 0.229, 0.036);
      f.box(edge, 0, y + 0.029, z, 0.152, 0.049, 0.038);
      brooch(f, steel, gem, 0, y + 0.039, z + 0.025, 0.041);
    }
    seal(f, p, 0, y, z + 0.094, 0.069);
    return mount(root, f);
  }
  // The sole is bound to the shoe below the ankle hinge. Model its
  // contact faces too: the supporting hull is extracted from these same
  // triangles in the yard and the complete pair can turn over at the bench.
  function outsole(f, p) {
    const id = p.sole,
      rim = p.edge,
      iron = Art.chased(0x444c5c),
      brass = alloy(0xe1a94e),
      silver = alloy(0xc3d9e1),
      blue = alloy(0x5ba3c6),
      lined = Art.hide(0x483026);
    const sole = id === 2 ? lined : iron;
    // Bevel the edge of the welt. Keep the instep clear of the floor.
    f.turn(
      sole,
      0,
      0,
      0.067,
      [
        [-0.629, 0],
        [-0.629, 0.119],
        [-0.616, 0.136],
        [-0.583, 0.139],
        [-0.574, 0.13],
      ],
      1.786,
      18,
    );
    f.turn(
      rim,
      0,
      0,
      0.067,
      [
        [-0.608, 0.134],
        [-0.602, 0.141],
        [-0.595, 0.141],
        [-0.59, 0.132],
      ],
      1.8,
      18,
    );
    const lug = (x, y, z, r) => {
      f.rod(iron, x, y, z, r * 1.49, 0.009, r * 1.49);
      f.rod(brass, x, y - 0.005, z, r, 0.008, r);
    };
    const stud = (x, y, z, r) => {
      f.rod(brass, x, y, z, r, 0.02, r, 0, 0, pi * 0.5);
    };
    if (id === 1) {
      // Open crampon rails with a pair of toe points, tapered heel
      // teeth and riveted blue cheeks. Leave a gap under the arch.
      for (const side of both) {
        const x = side * 0.091;
        f.beam(blue, [x * 0.69, -0.628, -0.127], [x, -0.626, 0.057], 0.047, 0.022);
        f.beam(silver, [x, -0.627, 0.057], [x * 0.783, -0.624, 0.256], 0.041, 0.024);
        for (const z of [-0.107, -0.044, 0.096, 0.166, 0.239]) {
          const r = x * (z < -0.06 || z > 0.2 ? 0.79 : 0.96);
          f.tip(silver, r, -0.645, z, 0.041, 0.051, 0.047, pi, 0, -side * 0.132);
        }
        f.sweep(
          blue,
          [
            [side * 0.041, -0.631, 0.236, 0.018],
            [side * 0.083, -0.581, 0.285, 0.016],
            [side * 0.126, -0.512, 0.175, 0.017],
            [side * 0.109, -0.447, 0.021, 0.018],
          ],
          6,
        );
        f.tip(silver, 0.084 * side, -0.606, 0.315, 0.038, 0.123, 0.061, pi * 0.599);
        for (const z of [-0.086, 0.097]) {
          f.beam(iron, [side * 0.087, -0.622, z], [side * 0.141, -0.541, z + 0.02], 0.027, 0.044);
          stud(side * 0.144, -0.548, z + 0.017, 0.029);
        }
      }
      for (const z of [-0.084, 0.139]) f.box(blue, 0, -0.631, z, 0.184, 0.013, 0.032);
    } else if (id === 2) {
      const cord = Art.hide(0xdbaa6b),
        hemp = Art.hide(0x965b32);
      // Two bundles cross the vamp. Angled strands run into the brass
      // ferrules and continue across the underside as draining channels.
      for (const side of both) {
        for (let j = 0; j < 9; j++) {
          const z = j * 0.045 - 0.108;
          const x = side * (0.122 - 0.059 * Math.abs((j - 4) * 0.25) ** 2);
          const y = -0.632 + (j === 2 ? 0.008 : 0);
          f.beam(j % 2 ? cord : hemp, [x, y, z], [0, y, z + 0.031], 0.031, 0.022);
          f.beam(j % 2 ? hemp : cord, [x, y - 0.002, z - 0.012], [0, y - 0.002, z + 0.019], 0.014, 0.011);
        }
        for (let j = 0; j < 3; j++) {
          const h = (j - 1) * 0.013;
          f.sweep(
            j === 1 ? hemp : cord,
            [
              [side * 0.112, -0.61, 0.187 + h, 0.009],
              [side * 0.145, -0.524, 0.157 + h, 0.008],
              [side * 0.089, -0.46, 0.149 + h, 0.008],
              [0, -0.436 + (side > 0 ? 0.018 : 0), 0.148 + h, 0.009],
              [-side * 0.094, -0.426, 0.082 + h, 0.008],
              [-side * 0.128, -0.453, 0.026 + h, 0.009],
            ],
            6,
          );
        }
        stud(side * 0.13, -0.454, 0.032, 0.043);
      }
    } else if (id === 3) {
      // Broad iron toe and heel plates with a centre channel.
      for (const [z, w, len] of [
        [-0.088, 0.178, 0.09],
        [0.068, 0.248, 0.099],
        [0.181, 0.217, 0.095],
        [0.253, 0.132, 0.041],
      ]) {
        f.box(iron, 0, -0.629, z, w, 0.046, len);
        for (const side of both) {
          f.box(silver, side * w * 0.284, -0.651, z, w * 0.396, 0.011, len * 0.82);
          lug(side * w * 0.292, -0.658, z, 0.024);
        }
      }
      f.turn(
        iron,
        0,
        0,
        -0.066,
        [
          [-0.633, 0.112],
          [-0.608, 0.144],
          [-0.522, 0.14],
          [-0.487, 0.094],
        ],
        0.864,
        12,
      );
      for (const side of both) {
        f.box(iron, side * 0.126, -0.567, 0.062, 0.033, 0.086, 0.228);
        f.box(brass, side * 0.145, -0.579, 0.061, 0.007, 0.032, 0.224);
        for (const z of [-0.076, 0.012, 0.077, 0.152]) stud(side * 0.151, -0.552, z, 0.03);
      }
      f.sweep(
        brass,
        [
          [-0.081, -0.489, -0.113, 0.009],
          [0, -0.498, -0.17, 0.014],
          [0.081, -0.489, -0.113, 0.009],
        ],
        6,
      );
    } else {
      // Twin curved leaf springs span the free arch. The heel pin,
      // leather spacer and forward rivets are carried by the same foot.
      for (const side of both) {
        const x = side * 0.119;
        for (let j = 0; j < 2; j++) {
          const y = -0.598 + 0.029 * j;
          const arc = [
            [x * 0.728, y + 0.093, -0.22],
            [x * 1.18, y + 0.005, -0.137],
            [x * 1.19, y - 0.049, -0.067],
            [x * 1.216, y - 0.013, 0.042],
            [x * 1.157, y - 0.051, 0.171],
            [x * 0.79, y - 0.016, 0.254],
          ];
          for (let k = 1; k < arc.length; k++) f.beam(j ? brass : blue, arc[k - 1], arc[k], 0.019, 0.024);
        }
        f.rod(iron, side * 0.128, -0.515, -0.095, 0.089, 0.051, 0.089, 0, 0, pi * 0.5);
        stud(side * 0.155, -0.515, -0.095, 0.057);
        f.beam(silver, [side * 0.136, -0.515, -0.077], [side * 0.114, -0.485, -0.224], 0.028);
        f.beam(rim, [side * 0.146, -0.598, 0.153], [side * 0.119, -0.481, 0.081], 0.02, 0.024);
      }
      for (const z of [-0.074, 0.159]) {
        f.box(iron, 0, -0.643, z, 0.265, 0.033, 0.076);
        f.box(blue, 0, -0.658, z, 0.201, 0.013, 0.031);
        for (const side of both) lug(side * 0.103, -0.656, z, 0.018);
      }
    }
  }
  function stride(f, p, d, boot, toe = f) {
    if (boot) seal(f, p, 0, -0.341, 0.147, 0.062);
    else seal(f, p, 0, -0.039, p.skin === 2 ? 0.273 : 0.215, 0.068);
    if (!boot && p.honor) Art.insignia.greaves(f, p, d);
    const { edge, steel, skin, gem, panel } = p;
    if (boot) {
      f.turn(
        steel,
        0,
        -0.468,
        0.008,
        [
          [-0.068, 0.12],
          [0.043, 0.109],
          [0.121, 0.102],
          [0.188, 0.125],
          [0.222, 0.118],
          [0.221, 0.096],
          [0.142, 0.084],
        ],
        1.051,
        16,
      );
      f.turn(
        panel,
        0,
        -0.326,
        0.009,
        [
          [0, 0.112],
          [0.01, 0.118],
          [0.058, 0.131],
          [0.072, 0.128],
        ],
        1.051,
        16,
      );
      f.rod(ink, 0, -0.281, 0.009, 0.184, 0.007, 0.195);
      for (const j of [-1, 1]) {
        f.hoop(edge, 0, -0.296 + j * 0.032, 0.012, 0.124 + j * 0.006, 0.008, pi / 2, 0, 0, 16);
        toe.sweep(
          edge,
          [
            [d * 0.016, -0.491, 0.236, 0.007],
            [d * 0.113, -0.459, 0.085, 0.008],
            [d * 0.103, -0.415, -0.032, 0.008],
            [d * 0.078, -0.383, -0.044, 0.006],
          ],
          5,
        );
      }
      for (let i = 0; i < 3; i++) {
        f.hoop(leather, 0, -0.396 - i * 0.033, 0.018, 0.109, 0.011, pi / 2 + 0.11, 0, 0, 14);
        f.rock(edge, 0.09 * d, -0.389 - i * 0.033, 0.082, 0.024, 0.022, 0.024);
      }
      brooch(f, edge, gem, 0, -0.287, 0.151, 0.035);
      f = toe;
      if (skin === 0) {
        leaf(f, steel, edge, [0, -0.469, 0.19], [0, -0.583, 0.396], 0.088);
      } else if (skin === 1) {
        for (let i = 0; i < 3; i++) {
          f.turn(
            steel,
            0,
            -0.557 + i * 0.023,
            0.192 + i * 0.039,
            [
              [0, 0.143 - i * 0.016],
              [0.039, 0.12 - i * 0.014],
              [0.061, 0],
            ],
            1.337,
            10,
            0.584,
          );
          f.rock(edge, 0.081 * d, -0.482 - i * 0.031, 0.203 + i * 0.042, 0.037, 0.033, 0.032);
        }
        f.rod(edge, 0, -0.589, 0.082, 0.294, 0.028, 0.487);
      } else {
        for (let j = 0; j < 4; j++)
          leaf(
            f,
            j % 2 ? steel : bright,
            edge,
            [d * 0.075, -0.538, 0.051],
            [d * (0.163 + 0.038 * j), -0.196 - j * 0.06, -0.231],
            0.041,
            j === 1 ? lit(gem) : null,
          );
        f.rock(lit(gem), d * 0.119, -0.471, 0.058, 0.048, 0.061, 0.047);
      }
    } else if (skin === 1) {
      for (let j = -1; j < 2; j++) {
        leaf(
          f,
          panel,
          edge,
          [j * 0.087, -0.18, 0.155],
          [j * 0.114, 0.139 - 0.06 * Math.abs(j), 0.171],
          0.066,
          lit(gem),
        );
        f.tip(bright, j * 0.071, -0.217, 0.173, 0.078, 0.233 - Math.abs(j) * 0.067, 0.051, 0, 0, pi);
      }
    } else if (skin === 2) {
      for (let i = 0; i < 4; i++) {
        leaf(
          f,
          panel,
          bright,
          [0, -0.146 - i * 0.069, 0.131],
          [d * (0.19 + i * 0.037), 0.115 - i * 0.097, 0.093],
          0.04,
          edge,
        );
      }
      brooch(f, edge, gem, 0, -0.036, 0.241, 0.069);
    } else leaf(f, steel, edge, [0, -0.396, 0.1], [0, 0.016, 0.218], 0.053, edge, 0.704);
  }
  function dress(parts, torso, arms, legs) {
    const compress = chest(torso, parts[1]);
    belt(torso, parts[7]);
    const pendantObject = pendant(torso, parts[10]);
    for (let j = 0; j < 2; j++) {
      const d = j ? 1 : -1;
      const a = arms[j];
      const shoulder = new Form(),
        forearm = new Form(),
        greaves = new Form(),
        boot = new Form();
      shoulders(shoulder, parts[5], d);
      hands(forearm, parts[6]);
      if (!j) {
        const seal = new Form();
        ring(seal, parts[2]);
        mount(a.fist, seal, 0, 0.428, 0);
      }
      stride(greaves, parts[11], d, false);
      const sabaton = new Form();
      stride(boot, parts[3], d, true, sabaton);
      mount(legs[j].shoe, sabaton);
      mount(a.upper, shoulder);
      mount(a.lower, forearm);
      mount(legs[j].shin, greaves);
      mount(legs[j].shin, boot);
    }
    return (unit, t) => {
      compress?.(unit.padding);
      pendantObject.position.z =
        unit.swing > 0 ? 0.014 * Math.sin((pi * unit.swing) / 0.32) : 0.004 * Math.sin(t * 2.3);
      pendantObject.rotation.y = 0.049 * Math.sin(t * 4.2);
    };
  }
  return {
    parts,
    helmet,
    axe,
    hammer,
    shield,
    edging,
    dress,
    socketMarks,
    ballast,
    bindSeal,
    ring,
    belt,
    pendant,
    chest,
    shoulders,
    hands,
    stride,
    outsole,
  };
})();
