"use strict";
// A barracks displays the actual expedition line in its existing pike
// cradle. The five original shafts, plinth and sway envelope stay in the
// town hit map. The interchangeable arms all hang inside that envelope.
// No additional roster, loot or quest state lives on the building.
Art.picket = (() => {
  const { Form, pi, tau, alloy, lit } = Art;
  const Q = FrostCompany;
  const { post, oak, char, trim, iron, bronze, pine } = Art.townKit;
  const silver = alloy(0xceddec),
    steel = alloy(0x71859d),
    coal = alloy(0x243040);
  const brass = alloy(0xe7ad59),
    gold = alloy(0xffe5ac),
    umber = alloy(0x724026);
  const scarlet = alloy(0x982f22),
    sea = alloy(0x1e7071),
    night = alloy(0x202857);
  const sides = [-1, 1];
  const flash = [0xff984f, 0xb0ff99, 0x87ecff, 0xffd77a, 0xffad59, 0xec9aff].map((v) => lit(v));
  const lacquers = [0x581b1c, 0x103e32, 0x142746, 0x27476d, 0x471c1a, 0x312157].map((v) => alloy(v));
  const signals = [0xa3ffa7, 0xff9654, 0xc592ff, 0x63dcff];
  const baseX = -1.49,
    baseZ = 1.765 + 0.714,
    pitch = 0.46;
  const open = (s) => !!s.company?.wins.some((n) => n >= Q.goals[0]);
  // This is a transient scenery key. 0 always means the five pikes.
  // The clock, loot and lap number deliberately cannot trigger a bake.
  function stamp(s) {
    if (!open(s)) return 0;
    const a = s.company;
    let code = 1 + Frost.route(s) + (s.paused ? 4 : 0) + 8 * a.formation;
    for (let lane = 0; lane < 3; lane++) {
      const id = a.active[lane];
      code =
        code * 64 + (s.party < Q.unlock[lane] ? 0 : (id >= 3 ? 32 : 0) + 3 * a.rank[id] + Q.skill(s, id) + 1);
    }
    let sequence = 0;
    for (const c of Q.itinerary.trail(s)) sequence = sequence * 5 + Number(c) + 1;
    return code + sequence * 2 ** 24;
  }
  // All weapon dimensions below are in metres, facing +Z. A single Form
  // gangs the polished bevels, leather, illuminated glass and fittings
  // into material batches shared by the three individual positions.
  function station(f, x, id) {
    const point = (u, v, d = 0) => [x + u, v, 0.078 + d];
    const bar = (m, u, v, d, w, h, z, a = 0) => f.box(m, ...point(u, v, d), w, h, z, 0, 0, a);
    const bead = (m, u, v, d, w, h = w, l = w, a = 0) => f.rock(m, ...point(u, v, d), w, h, l, 0, 0, a);
    const disc = (m, u, v, d, r, w = 0.014) => f.rod(m, ...point(u, v, d), r * 2, w, r * 2, pi / 2);
    const link = (m, p, q, w, depth = w) => f.beam(m, point(...p), point(...q), w, depth);
    const face = (m, ...list) =>
      f.face(
        m,
        list.map((p) => point(...p)),
      );
    const cord = (m, p, w) => {
      for (let j = 1; j < p.length; j++) link(m, p[j - 1], p[j], w);
    };
    const gem = flash[id],
      lacquer = lacquers[id];
    return { point, bar, bead, disc, link, face, cord, gem, lacquer };
  }
  function blade({ bar, bead, link, face, gem }) {
    // The sword hangs point-down. Left and right bevels meet along a
    // raised central rib, blued steel on one side and a honed edge on both.
    for (const k of sides) {
      const top = [k * 0.068, 2.082],
        mid = [k * 0.047, 1.329],
        tip = [0, 1.093];
      face(k === 1 ? steel : silver, top, [0, 2.134, 0.035], [0, 1.35, 0.025], mid);
      face(k === 1 ? silver : steel, mid, [0, 1.35, 0.025], tip);
      link(silver, top, mid, 0.01);
      link(silver, mid, tip, 0.009);
      face(brass, [0, 2.085, 0.047], [k * 0.093, 2.099, 0.032], [0, 1.948, 0.039]);
      link(brass, [k * 0.019, 2.102, 0.027], [k * 0.17, 2.041, 0.032], 0.043, 0.063);
      link(gold, [k * 0.116, 2.084, 0.06], [k * 0.183, 2.071, 0.066], 0.017);
      bead(gold, k * 0.168, 2.044, 0.041, 0.045, 0.083, 0.034, -k * 0.416);
      link(umber, [k * 0.022, 2.118, 0.041], [k * 0.145, 2.09, 0.043], 0.016);
    }
    bar(coal, 0, 2.292, 0, 0.053, 0.392, 0.055);
    for (let j = 0; j < 7; j++)
      bar(j % 2 ? scarlet : umber, 0, 2.16 + j * 0.047, 0.025, 0.063, 0.042, 0.036, -0.227);
    for (const y of [2.146, 2.441]) bar(brass, 0, y, 0.008, 0.082, 0.036, 0.072);
    bead(brass, 0, 2.488, 0.011, 0.116, 0.111, 0.105);
    bead(gem, 0, 2.489, 0.055, 0.052, 0.058, 0.026);
    bead(gold, 0, 2.08, 0.039, 0.148, 0.151, 0.061);
    bead(scarlet, 0, 2.08, 0.06, 0.124, 0.113, 0.046);
    bead(gem, 0, 2.08, 0.08, 0.051, 0.087, 0.021);
    link(gem, [0, 1.98, 0.041], [0, 1.672, 0.039], 0.013);
  }
  function bow({ bar, bead, link, cord, face, gem }) {
    // Two arrows in a leather shoe, with opposed feathers and a separate
    // tensioned string. Riser and recurved limbs depart at the fades.
    for (const k of sides) {
      const v = (b) => 1.806 + b * k;
      const limb = [
        [0.158, v(0.088)],
        [0.173, v(0.227)],
        [0.121, v(0.384)],
        [-0.048, v(0.571)],
        [-0.08, v(0.642)],
        [-0.063, v(0.697)],
      ];
      cord(umber, limb, 0.041);
      cord(
        pine,
        limb.map(([x, y]) => [x - 0.006, y, 0.019]),
        0.016,
      );
      link(brass, [0.153, v(0.069), 0.024], [0.17, v(0.176), 0.026], 0.042);
      link(sea, [0.157, v(0.089), 0.047], [0.17, v(0.16), 0.047], 0.019);
      link(gold, [-0.072, v(0.642), 0.02], [-0.056, v(0.718), 0.024], 0.021);
      bead(gem, -0.062, v(0.697), 0.018, 0.041, 0.06, 0.03, k * 0.217);
      bead(gem, 0.152, v(0.109), 0.045, 0.043, 0.043, 0.029);
      const u = -0.15 + k * 0.031;
      const top = 2.014 + k * 0.069;
      link(pine, [u, 1.214, -0.019], [u, top, -0.018], 0.017);
      for (const d of sides)
        face(
          d < 0 ? sea : silver,
          [u, top - 0.181, 0.001],
          [u + d * 0.031, top - 0.126, 0.001],
          [u + d * 0.031, top - 0.031, 0.001],
          [u, top - 0.059, 0.001],
        );
      bar(brass, u, top - 0.05, 0.011, 0.032, 0.019, 0.018);
      bar(iron, -0.15, 1.403 + k * 0.127, 0.016, 0.136, 0.044, 0.049);
    }
    bar(char, 0.156, 1.804, 0, 0.053, 0.217, 0.049);
    for (let j = 0; j < 5; j++) bar(umber, 0.155, 1.735 + j * 0.035, 0.031, 0.057, 0.022, 0.013, -0.261);
    link(silver, [-0.073, 1.112, 0.004], [-0.073, 2.5, 0.004], 0.007);
    bar(umber, -0.15, 1.391, -0.002, 0.122, 0.347, 0.056);
    bar(sea, -0.149, 1.401, 0.03, 0.089, 0.192, 0.009);
    bead(brass, -0.148, 1.397, 0.051, 0.075, 0.095, 0.018);
  }

  function staff({ point, bar, bead, disc, link, cord, gem }) {
    // A fork encloses the blue cutting prism. Alternating links reach
    // into a fluted steel shaft. Small ice needles remain above the cuff.
    for (const k of sides) {
      const limb = [
        [k * 0.018, 1.981],
        [k * 0.121, 2.067],
        [k * 0.157, 2.231],
        [k * 0.142, 2.34],
        [k * 0.084, 2.432],
      ];
      cord(silver, limb, 0.028);
      cord(
        steel,
        limb.map(([x, y]) => [x * 0.879, y, 0.018]),
        0.016,
      );
      bead(brass, k * 0.152, 2.31, 0.006, 0.058, 0.091, 0.046);
      bead(gem, k * 0.149, 2.301, 0.024, 0.034, 0.04, 0.017);
      link(brass, [k * 0.022, 2.031, -0.014], [k * 0.108, 1.959, -0.01], 0.021);
      bead(silver, k * 0.119, 1.914, 0, 0.051, 0.161, 0.043, -k * 0.231);
    }
    bar(night, 0, 1.618, 0, 0.07, 1.02, 0.049);
    bar(steel, 0, 1.586, 0.025, 0.029, 0.935, 0.018);
    for (let j = 0; j < 5; j++) {
      const y = 1.247 + j * 0.138;
      link(brass, [-0.036, y, 0.033], [0.036, y + 0.055, 0.033], 0.021);
      if (j % 2 === 0) bead(gem, 0, y + 0.027, 0.043, 0.036, 0.058, 0.021);
    }
    bead(steel, 0, 1.169, 0.005, 0.092, 0.196, 0.061);
    bar(gold, 0, 1.984, 0.014, 0.155, 0.048, 0.087);
    disc(brass, 0, 2.052, 0.006, 0.067);
    bead(gem, 0, 2.057, 0.014, 0.084, 0.124, 0.041);
    bead(steel, 0, 2.262, 0.001, 0.238, 0.512, 0.109);
    bead(gem, 0, 2.262, 0.037, 0.163, 0.396, 0.077);
    bead(lit(0xe4feff), -0.017, 2.303, 0.074, 0.081, 0.191, 0.041, 0.07);
    link(gold, [-0.081, 2.231, 0.064], [0, 2.153, 0.069], 0.015);
    link(gold, [0.081, 2.231, 0.064], [0, 2.153, 0.069], 0.015);
  }
  function shield({ bar, bead, link, face, cord, gem }) {
    // Hilda's kite shield over a short boarding lance. All eight panels
    // are crowned around one boss, with a chased border and flared point.
    bar(post, 0, 1.704, -0.015, 0.046, 1.17, 0.048);
    bead(steel, 0, 2.352, 0, 0.151, 0.363, 0.066);
    bead(silver, 0, 2.363, 0.026, 0.096, 0.291, 0.044);
    bar(gold, 0, 2.202, 0.016, 0.086, 0.027, 0.068);
    bar(brass, 0, 1.143, 0.012, 0.078, 0.089, 0.061);
    const edge = [
      [0, 2.239],
      [0.196, 2.142],
      [0.208, 1.817],
      [0.139, 1.466],
      [0, 1.209],
      [-0.139, 1.466],
      [-0.208, 1.817],
      [-0.196, 2.142],
    ];
    const inside = ([u, v]) => [u * 0.819, 1.768 + (v - 1.768) * 0.846, 0.033];
    for (let n = 0; n < 8; n++) {
      const a = edge[n],
        b = edge[(n + 1) % 8];
      face(n % 2 ? brass : gold, a, b, inside(b), inside(a));
      face(n % 2 ? night : sea, inside(a), inside(b), [0, 1.819, 0.071]);
      bead(silver, a[0] * 0.951, 1.768 + (a[1] - 1.768) * 0.965, 0.023, 0.029);
    }
    for (const s of sides) {
      cord(
        brass,
        [
          [0, 2.193, 0.063],
          [s * 0.021, 2.052, 0.073],
          [s * 0.041, 1.914, 0.082],
          [s * 0.167, 1.83, 0.043],
        ],
        0.018,
      );
      cord(
        gold,
        [
          [0, 1.306, 0.041],
          [s * 0.069, 1.651, 0.061],
          [s * 0.18, 1.83, 0.045],
        ],
        0.016,
      );
      for (let n = 0; n < 3; n++)
        link(gold, [s * 0.069, 1.771 - 0.067 * n, 0.067], [s * 0.133, 1.826 - 0.067 * n, 0.043], 0.018);
    }
    bead(brass, 0, 1.825, 0.058, 0.221, 0.389, 0.061);
    bead(gold, 0, 1.823, 0.079, 0.153, 0.299, 0.041);
    bead(coal, 0, 1.823, 0.096, 0.096, 0.221, 0.023);
    bead(gem, 0, 1.825, 0.106, 0.049, 0.145, 0.014);
  }
  function gun({ bar, bead, link, disc, cord, face, gem }) {
    // A wrought flint lock, its pan and hammer visible on this side. The
    // butt plate bends around an oiled stock rather than floating below it.
    const stock = [
      [-0.19, 1.155],
      [-0.038, 1.141],
      [0.022, 1.431],
      [0.083, 1.517],
      [0.083, 1.863],
      [-0.058, 1.79],
      [-0.058, 1.522],
      [-0.169, 1.422],
    ];
    for (let n = 1; n < stock.length - 1; n++) face(n % 2 ? umber : post, stock[0], stock[n], stock[n + 1]);
    cord(bronze, [...stock, stock[0]], 0.032);
    link(brass, [-0.192, 1.146, 0.017], [-0.031, 1.135, 0.016], 0.053);
    link(pine, [-0.105, 1.228, 0.017], [-0.034, 1.494, 0.024], 0.019);
    for (const x of [-0.009, 0.061]) {
      bar(steel, x, 2.071, -0.012, 0.073, 0.723, 0.081);
      bar(coal, x, 2.066, 0.025, 0.045, 0.668, 0.025);
      bar(silver, x - 0.021, 2.079, 0.047, 0.011, 0.677, 0.016);
    }
    bar(iron, 0.014, 2.431, 0.014, 0.198, 0.117, 0.111);
    for (const y of [2.381, 2.472]) bar(brass, 0.014, y, 0.028, 0.208, 0.031, 0.109);
    for (const y of [1.824, 1.918, 2.197]) bar(brass, 0.019, y, 0.038, 0.186, 0.039, 0.071);
    bar(scarlet, 0.019, 1.871, 0.04, 0.177, 0.061, 0.069);
    bar(brass, 0, 1.634, 0.018, 0.25, 0.167, 0.032);
    disc(coal, -0.046, 1.624, 0.039, 0.086);
    disc(steel, -0.046, 1.624, 0.055, 0.064);
    disc(umber, -0.046, 1.624, 0.071, 0.031);
    bar(gold, -0.046, 1.624, 0.085, 0.048, 0.012, 0.009, 0.418);
    cord(
      steel,
      [
        [0.083, 1.61, 0.057],
        [0.149, 1.732, 0.054],
        [0.113, 1.798, 0.053],
      ],
      0.041,
    );
    bar(coal, 0.101, 1.803, 0.07, 0.078, 0.063, 0.057, -0.231);
    bead(gem, 0.094, 1.771, 0.099, 0.041, 0.027, 0.025);
    cord(
      gold,
      [
        [0.06, 1.55, 0.041],
        [0.117, 1.516, 0.037],
        [0.098, 1.419, 0.038],
        [0.008, 1.42, 0.04],
      ],
      0.016,
    );
    link(steel, [0.05, 1.552, 0.042], [0.077, 1.464, 0.049], 0.017);
    for (let j = 0; j < 3; j++) {
      const x = 0.094 + j * 0.046;
      bar(umber, x, 1.22, 0.009, 0.038, 0.153, 0.047);
      bar(brass, x, 1.267, 0.049, 0.036, 0.069, 0.042);
      bead(silver, x, 1.303, 0.049, 0.029, 0.083, 0.039);
    }
  }

  function lute({ bar, bead, disc, link, face, cord, gem }) {
    // A pear-shaped octave lute, with a hollow rosette and four visible
    // doubled courses. The tuning pegs sit on the bent-back headstock.
    const outline = [
      [0, 1.146],
      [0.114, 1.17],
      [0.192, 1.262],
      [0.208, 1.398],
      [0.176, 1.562],
      [0.088, 1.753],
      [0.039, 1.84],
    ];
    for (const k of sides) {
      const edge = outline.map(([x, y]) => [x * k, y, 0.007]);
      const hub = [0, 1.45, 0.031];
      for (let j = 0; j < edge.length - 1; j++) {
        face(
          umber,
          edge[j],
          edge[j + 1],
          [edge[j + 1][0] * 0.8, edge[j + 1][1], -0.046],
          [edge[j][0] * 0.8, edge[j][1], -0.046],
        );
        face((k > 0 ? j % 2 : 1 - (j % 2)) ? pine : oak, edge[j], edge[j + 1], hub);
      }
      face(pine, edge.at(-1), [0, 1.841, 0.017], hub);
      cord(
        brass,
        edge.map(([u, y]) => [u, y, 0.014]),
        0.019,
      );
      cord(umber, edge, 0.033);
      for (let n = 0; n < 3; n++) {
        const y = 2.264 + n * 0.082 + (k > 0 ? 0.032 : 0);
        link(steel, [0.012 * k, y, 0], [0.083 * k, y + 0.027, 0], 0.022);
        bead(brass, k * 0.093, y + 0.019, 0, 0.036, 0.065, 0.031, -k * 0.31);
      }
    }
    bar(umber, 0, 2.339, 0, 0.103, 0.329, 0.044);
    bar(coal, 0, 1.985, 0.018, 0.109, 0.517, 0.037);
    for (let i = 0; i < 8; i++) bar(silver, 0, 1.773 + i * 0.061, 0.041, 0.106, 0.009, 0.016);
    disc(umber, 0, 1.491, 0.031, 0.115);
    disc(iron, 0, 1.491, 0.041, 0.086);
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6;
      bead(brass, 0.082 * Math.sin(a), 1.491 + 0.082 * Math.cos(a), 0.054, 0.023, 0.062, 0.017, -a);
    }
    bead(gem, 0, 1.49, 0.051, 0.067, 0.068, 0.025);
    bar(umber, 0, 1.276, 0.026, 0.224, 0.077, 0.065);
    bar(brass, 0, 1.294, 0.062, 0.187, 0.017, 0.014);
    for (let j = 0; j < 4; j++) {
      const x = j - 1.5;
      link(j % 2 ? gold : silver, [x * 0.032, 1.246, 0.069], [x * 0.019, 2.419, 0.048], 0.0067);
    }
    bead(gem, 0, 2.458, 0.026, 0.062, 0.069, 0.043);
  }
  const weapons = [blade, bow, staff, shield, gun, lute];

  function fittings(f, lane, id, s) {
    const x = (lane - 1) * pitch,
      field = id !== undefined;
    const v = station(f, x, id);
    const { link, bar, gem, bead, face } = v;
    const leather = field ? v.lacquer : coal;
    // Per-station shadow cloth, fixed with an upper and lower cleat.
    // The five permanent poles sit 52 mm in front of the
    // centre line. The inlaid panels cover their leading edge.
    bar(leather, 0, 1.759, -0.038, 0.434, 1.565, 0.031);
    for (const side of sides) {
      bar(bronze, side * 0.215, 1.78, -0.026, 0.021, 1.635, 0.067);
      bar(trim, side * 0.199, 1.781, 0.003, 0.007, 1.506, 0.026);
      bar(iron, side * 0.115, 2.063, -0.035, 0.069, 0.021, 0.099);
      bar(brass, side * 0.116, 2.073, 0.022, 0.037, 0.057, 0.031);
    }
    for (const h of [1.034, 2.571]) bar(char, 0, h, 0.018, 0.447, 0.091, 0.094);
    if (!field) {
      link(bronze, [-0.131, 1.631], [0.125, 1.862], 0.026);
      link(bronze, [0.131, 1.631], [-0.125, 1.862], 0.026);
      bead(steel, 0, 1.743, 0.03, 0.062, 0.092, 0.042);
      return;
    }
    const skill = Q.skill(s, id),
      rank = s.company.rank[id];
    weapons[id](v);
    // The same eight rank marks used in the squad ledger. Redundancy in
    // count, silhouette and glow keeps them distinct in the night pass.
    for (let j = 0; j < Q.topRank; j++) {
      const u = (j - 3.5) * 0.046;
      bar(j < rank ? brass : iron, u, 1.031, 0.071, 0.029, 0.029, 0.024, 0.785);
      if (j < rank)
        face(gem, [u - 0.011, 1.031, 0.085], [u, 1.051, 0.085], [u + 0.011, 1.031, 0.085], [u, 1.013, 0.085]);
    }
    if (skill < 0) return;
    bar(bronze, 0, 2.576, 0.049, 0.279, 0.109, 0.059);
    if (skill === 0) {
      for (const k of [-1, 1]) {
        link(gold, [k * 0.031, 2.576, 0.083], [k * 0.111, 2.61, 0.088], 0.017);
        link(brass, [k * 0.019, 2.567, 0.083], [k * 0.081, 2.574, 0.088], 0.019);
      }
      bead(gem, 0, 2.575, 0.081, 0.053, 0.082, 0.027);
    } else {
      for (const k of [-1, 1]) {
        bar(gold, k * 0.063, 2.575, 0.084, 0.061, 0.061, 0.029, 0.785);
        bar(gem, k * 0.063, 2.575, 0.104, 0.038, 0.038, 0.013, 0.785);
      }
    }
  }
  function bunting(f, flags) {
    // This crossbar is under the old bronze rail, well inside the pike
    // cradle. The brass edge on the final flag marks the standing route.
    const shades = [0x1b5634, 0x903e1b, 0x53347a, 0x164c74];
    const rail = 0.859,
      depth = 0.113,
      width = 0.097;
    f.box(bronze, 0, 0.959, 0.083, 0.244 * flags.length, 0.032, 0.036);
    for (let n = 0; n < flags.length; n++) {
      const i = Number(flags[n]),
        x = (n - (flags.length - 1) * 0.5) * 0.24;
      const paint = alloy(shades[i]),
        stitch = lit(signals[i]);
      const face = (mat, path, z = 0) =>
        f.face(
          mat,
          path.map(([u, v]) => [x + u, rail + v, depth + z]),
        );
      face(paint, [
        [-width, 0.108],
        [-width, -0.121],
        [width, -0.121],
        [width, 0.108],
      ]);
      face(paint, [
        [-width, -0.121],
        [-width, -0.19],
        [0, -0.121],
      ]);
      face(paint, [
        [width, -0.19],
        [width, -0.121],
        [0, -0.121],
      ]);
      face(
        brass,
        [
          [-width, 0.117],
          [-width, 0.088],
          [width, 0.088],
          [width, 0.117],
        ],
        0.002,
      );
      if (n === flags.length - 1)
        face(
          gold,
          [
            [-width, -0.091],
            [-width, -0.109],
            [width, -0.109],
            [width, -0.091],
          ],
          0.003,
        );
      for (const [k, row] of Q.seals[i].entries()) {
        const pts = [];
        for (let j = 0; j < row.length; j += 2) pts.push([row[j] * 0.074, row[j + 1] * 0.074]);
        face(stitch, pts, 0.004 + k * 0.001);
      }
      for (const k of sides) f.box(trim, x + k * 0.068, 0.982, 0.106, 0.014, 0.067, 0.018);
    }
  }
  function canopy(f, s) {
    f.box(oak, 0, 2.678, -0.003, 1.418, 0.114, 0.231);
    f.box(trim, 0, 2.74, -0.008, 1.422, 0.029, 0.239);
    f.box(iron, 0, 2.635, 0.094, 1.411, 0.041, 0.078);
    f.box(bronze, 0, 1.014, 0.016, 1.388, 0.095, 0.116);
    // Brass shoes and diagonal braces below the original crosspiece.
    for (const k of sides) {
      f.beam(oak, [k * 0.523, 0.067, 0.012], [k * 0.208, 0.631, 0.012], 0.084, 0.093);
      f.beam(trim, [k * 0.522, 0.077, 0.063], [k * 0.207, 0.628, 0.063], 0.014, 0.007);
      f.box(iron, k * 0.51, 0.079, 0.022, 0.227, 0.156, 0.196);
      f.box(bronze, k * 0.51, 0.163, 0.022, 0.237, 0.035, 0.213);
      f.box(iron, k * 0.423, 0.536, 0.009, 0.463, 0.161, 0.191);
      for (const x of [0.312, 0.545]) f.rock(brass, k * x, 0.532, 0.111, 0.052, 0.052, 0.031);
    }
    f.box(post, 0, 0.297, 0.015, 0.097, 0.574, 0.098);
    f.box(iron, 0, 0.415, 0.015, 0.146, 0.051, 0.146);
    f.box(trim, 0, 0.5, 0.015, 0.113, 0.032, 0.124);
    // Compact route lamps, with the active order punched in the bridge
    // between them. Neither the signal nor the stamp consumes resources.
    const ink = s.paused ? steel : lit(signals[Frost.route(s)]);
    for (const k of sides) {
      const x = k * 0.615;
      f.box(post, k * 0.659, 1.739, 0, 0.067, 1.679, 0.103);
      for (const y of [1.11, 1.945, 2.53]) f.box(iron, k * 0.659, y, 0.041, 0.077, 0.046, 0.109);
      f.rod(iron, x, 2.791, 0, 0.169, 0.067, 0.167);
      f.rod(ink, x, 2.88, 0, 0.122, 0.179, 0.121);
      f.tip(bronze, x, 2.969, 0, 0.189, 0.123, 0.191);
      for (const dx of sides) f.rod(trim, x + dx * 0.057, 2.881, 0.032, 0.014, 0.16, 0.014);
      f.beam(trim, [k * 0.44, 2.743, 0.011], [k * 0.335, 2.834, 0.011], 0.052);
    }
    f.box(iron, 0, 2.827, 0.008, 0.689, 0.177, 0.107);
    f.box(brass, 0, 2.926, 0.005, 0.72, 0.024, 0.142);
    for (const k of sides) f.rock(gold, 0.295 * k, 2.827, 0.079, 0.049, 0.048, 0.041);
    const group = Q.orders[s.company.formation].offset;
    for (let lane = 0; lane < 3; lane++) {
      const x = (lane - 1) * 0.158;
      const y = 2.835 + (group[lane] - lane * -126) * 0.00109;
      f.box(bronze, x, y, 0.073, 0.063, 0.063, 0.042, 0.785);
      f.box(s.party >= Q.unlock[lane] ? ink : steel, x, y, 0.099, 0.039, 0.039, 0.021, 0.785);
    }
  }

  // The original five poles and solid plinth stay in Art.house. Only
  // these removable tips or tools occupy the interchangeable display.
  function display(b, s) {
    const f = b.joinery ? Art.joinery.form(b) : new Form();
    const line = open(s) ? Q.line(s) : null;
    if (line) {
      canopy(f, s);
      const flags = Q.itinerary.trail(s);
      if (flags) bunting(f, flags);
      for (let lane = 0; lane < 3; lane++) fittings(f, lane, line[lane], s);
    } else {
      for (let i = 0; i < 5; i++) f.rock(iron, -0.454 + 0.23 * i, 2.747, 0.024, 0.163, 0.581, 0.162);
    }
    const rack = f.bake();
    rack.position.set(baseX, 0, baseZ);
    rack.name = line ? "远征武器架" : "长枪架";
    rack.userData.picketDisplay = true;
    rack.userData.line = line;
    rack.userData.trail = line ? Q.itinerary.trail(s) : "";
    return rack;
  }
  const attached = new WeakMap(),
    books = new WeakMap();
  function install(house, b, s) {
    const rack = display(b, s);
    house.add(rack);
    const yaw = house.rotation.y,
      side = Math.cos(yaw),
      front = Math.sin(yaw),
      depth = baseZ + 0.147;
    // The near surface of the centre board in world coordinates.
    const x = house.position.x + baseX * side + depth * front;
    const z = house.position.z - baseX * front + depth * side;
    attached.set(house, { rack, b, house, x, z, side, front, code: stamp(s) });
  }
  function visit(view) {
    if (!view.houses) return null;
    let book = books.get(view.houses);
    if (!book) {
      const entries = view.houses.children.map((h) => attached.get(h)).filter(Boolean);
      book = { entries, code: entries[0]?.code ?? 0, checked: false };
      books.set(view.houses, book);
    }
    return book;
  }
  // Single cache invalidation for the new outfit. No street, tree, cart
  // or resident is rebuilt. A new town group starts a new registry.
  function refresh(view) {
    const book = visit(view);
    if (!book) return;
    const { s } = view.game;
    if (!book.checked) {
      book.checked = true;
      if (view.standard && view.standard.userData.badge !== Q.badge(s)) view.raiseStandard();
    }
    if (!book.entries.length) return;
    const key = stamp(s);
    if (book.code === key) return;
    for (const row of book.entries) {
      const rack = display(row.b, s);
      Art.release(row.rack);
      row.house.add(rack);
      row.rack = rack;
      row.code = key;
    }
    book.code = key;
    if (view.water) view.water.key = "";
    view.gl.shadowMap.needsUpdate = true;
  }
  function scenery(view) {
    const key = view.game.town && books.get(view.houses)?.code;
    const base = key ? view.planSignature + "/picket/" + key : view.planSignature;
    const winter = view.game.town && Art.laurels?.selected(view.game.s);
    return winter ? base + "/winter/" + winter : base;
  }

  function spot(row, u = 0, distance = 0) {
    return { x: row.x + u * row.side + distance * row.front, z: row.z - u * row.front + distance * row.side };
  }
  // Intersect the exact board the visitor is looking at. The building,
  // residents and delivery crews keep their normal prompts from the side,
  // behind walls or when the visitor looks away from these three slots.
  function pick(row, w) {
    const dx = w.x - row.x,
      dz = w.z - row.z;
    const fx = -Math.sin(w.yaw),
      fz = -Math.cos(w.yaw);
    const dot = fx * row.front + fz * row.side;
    if (dot >= -0.25) return -1;
    const distance = -(dx * row.front + dz * row.side) / dot;
    if (distance <= 0.228 || distance > 3.459) return -1;
    const height = 1.816 + FrostFootways.floor(w.x, w.z) + Math.tan(w.pitch ?? 0) * distance;
    if (height < 0.64 || height > 3.17) return -1;
    const along = (dx + fx * distance) * row.side - (dz + fz * distance) * row.front;
    return Math.abs(along) <= 0.716 ? Math.round(along / pitch) + 1 : -1;
  }
  function find(view, trySpot) {
    const book = visit(view);
    if (!book?.code) return;
    const { s } = view.game;
    for (const row of book.entries) {
      const lane = pick(row, view.stroll);
      if (lane < 0 || lane >= 3) continue;
      // A citizen passing between a stationary showcase and its camera
      // should not silently redirect E. Release priority on the first step
      // or drag. Manual exploration still favours nearby residents.
      trySpot(
        spot(row, (lane - 1) * pitch),
        { picket: s.company.active[lane], site: row.b.site },
        3.54,
        view.stroll.station ? -3 : -0.362,
        0.146,
      );
    }
  }
  function describe(view, id) {
    const { s } = view.game,
      a = s.company,
      lane = id % 3;
    const member = Q.party[id];
    const skill = Q.skill(s, id);
    const post = Q.itinerary.trail(s)[0];
    if (s.party < Q.unlock[lane])
      return [
        "哨兵营 · " + Q.lanes[lane] + "空位",
        "小队 " + Q.unlock[lane] + " 级开放 · " + Frost.jobs[Frost.route(s)].name,
        "查看队员",
      ];
    return [
      "哨兵营 · " + member.name + "　" + member.role,
      a.rank[id] +
        " 阶" +
        (skill >= 0 ? " · " + member.traits[skill].split(" ")[0] : "") +
        " · " +
        (s.paused ? "休整中" : Frost.jobs[Frost.route(s)].name) +
        (post ? " → " + Frost.jobs[Number(post)].name : ""),
      "编队",
    ];
  }
  // Try a straight-on view first. At a tight corner, find an oblique
  // clear angle on the same frontage. Never move the building or walls.
  function lookout(view, lane) {
    const w = view.stroll,
      book = visit(view);
    if (!book?.code || !w?.grid) return null;
    const P = FrostFootways,
      s = view.game.s;
    lane ??= s.party < Q.unlock[1] ? 0 : 1;
    const site = Q.headquarters(s)?.site;
    const rows = book.entries.slice().sort((a, b) => Number(b.b.site === site) - Number(a.b.site === site));
    for (const row of rows) {
      const board = [-pitch, 0, pitch].map((u) => spot(row, u));
      const target = board[lane];

      let best = null,
        price = Infinity;
      // Keep the central aim on the physical weapon, not a neighbour's
      // portrait. A small search over fixed candidate angles is needed
      // only for an explicit jump. P.clear still uses walking radius.
      for (const d of [2.632, 2.431, 2.277, 2.051, 1.883, 1.705, 2.853, 1.538, 1.326, 1.119, 3.037, 0.977]) {
        for (const u of [
          0, 0.31, -0.31, 0.594, -0.594, 0.954, -0.954, 1.281, -1.281, 1.733, -1.733, 2.14, -2.14,
        ]) {
          const eye = spot(row, u, d);
          if (!P.clear(w.grid, eye.x, eye.z) || !P.sight(w.grid, eye, target, 0.146)) continue;
          const yaw = Math.atan2(eye.x - target.x, eye.z - target.z);
          if (pick(row, { ...eye, yaw }) !== lane) continue;
          const range = Math.hypot(u - (lane - 1) * pitch, d);
          const rise = P.floor(eye.x, eye.z);
          const pitchAngle = Math.atan2(1.751 - 1.816 - rise, range);
          let score = Math.abs(range - 2.629) + Math.abs(u) * 0.291 + rise * 0.17;
          if (score >= price) continue;
          for (const [i, p] of board.entries()) {
            if (i === lane) continue;
            if (Math.hypot(eye.x - p.x, eye.z - p.z) > 3.414 || !P.sight(w.grid, eye, p, 0.146)) score += 10;
          }
          if (score >= price) continue;
          const fov = Math.round(Math.min(79, Math.max(54, (Math.atan2(1.284, range) * 360) / pi + 9)));
          best = ["哨兵营", eye.x, eye.z, yaw, pitchAngle, fov];
          if (score < 0.094) return best;
          price = score;
        }
      }
      if (best) return best;
    }
    return null;
  }
  return { stamp, display, install, refresh, scenery, find, describe, lookout };
})();
