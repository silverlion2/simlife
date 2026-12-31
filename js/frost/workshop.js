"use strict";
// Additional trades share stone, wood and metal finishes with the old port.
// Positive Z is street-facing. The windshaft is a child of the mill so that
// a rotated building can keep its own moving blade assembly and shadow.
Art.workshop = (() => {
  const { T, Form, lit, alloy, tile, pi, tau } = Art;
  const {
    slate,
    harvest,
    barrel,
    crate,
    lantern,
    lamp,
    flag,
    tower,
    pane,
    arch,
    door,
    awning,
    planter,
    lodge,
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
  const wall = (b) => [cream, ashlar, red][b.style];
  const both = [-1, 1],
    pitch = 0x1b2633;
  const ceramic = [0x26656e, 0xbe5838, 0xe2b568, 0x1c3c68];
  const point = (a, r, y, z = 0) => [Math.sin(a) * r, y, z + Math.cos(a) * r];
  const link = (f, c, x, y, z, r, h, segments = 16) =>
    f.turn(
      c,
      x,
      y,
      z,
      [
        [0, r],
        [h, r],
      ],
      1,
      segments,
    );
  function jar(f, x, y, z, h, color) {
    const chart = [
      [0, 0.17],
      [0.1, 0.192],
      [0.39, 0.307],
      [0.629, 0.284],
      [0.78, 0.133],
      [0.879, 0.119],
      [0.898, 0.156],
      [0.969, 0.157],
      [0.978, 0.111],
      [0.865, 0.11],
    ];
    f.turn(
      color,
      x,
      y,
      z,
      chart.map(([u, k]) => [u * h, k * h]),
      1,
      10,
    );
    f.rod(pitch, x, y + 0.903 * h, z, 0.223 * h, h * 0.014, 0.223 * h);
    link(f, trim, x, y + 0.651 * h, z, 0.271 * h, h * 0.052, 10);
    link(f, trim, x, y + 0.912 * h, z, 0.16 * h, h * 0.035, 10);
    f.hoop(color, x + 0.189 * h, y + 0.7 * h, z, h * 0.129, 0.032 * h, 0, 0, 0, 9);
  }
  function sheaf(f, x, z, k = 1) {
    f.turn(
      0xba7533,
      x,
      0,
      z,
      [
        [0.017, 0.314 * k],
        [0.141, 0.269 * k],
        [0.462, 0.174 * k],
        [0.786, 0.271 * k],
        [0.823, 0.06 * k],
      ],
      1,
      12,
    );
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4;
      f.rock(
        j % 2 ? 0xd5a641 : 0xf2cb69,
        x + 0.194 * k * Math.sin(a),
        0.823 + 0.127 * Math.sin(j),
        z + 0.194 * k * Math.cos(a),
        0.137,
        0.516,
        0.109,
        0.24 * Math.cos(a),
        a,
        0.147 * Math.sin(a),
      );
    }
    for (const y of [0.372, 0.405, 0.436])
      f.hoop(post, x, y, z, k * (0.19 + (0.43 - y) * 0.48), 0.026, pi / 2);
  }
  function streetSign(f, kind, x, y, z, sc = 1) {
    // Keep the shop's medallion legible beside a custom guild shield.
    // The bakery hangs it over the left stall and the kiln shifts its
    // pottery toward the opposite eave from the chimney. Both remain
    // above eye height, outside the street's collision slice.
    if (f.arms && kind === "bread") {
      x = -1.112;
      y -= 0.218;
    }
    if (f.arms && kind === "kiln") x = -1.123;
    const p = new Form();
    p.box(char, 0, 0.597, -0.407, 0.104, 0.103, 1.039);
    p.beam(bronze, [0, 0.601, 0.09], [0, 0.181, -0.837], 0.053);
    p.rod(post, 0, 0, 0, 0.792, 0.087, 0.792, pi / 2);
    p.rod(0x14343a, 0, 0, 0, 0.699, 0.107, 0.701, pi / 2);
    for (const d of both) {
      p.hoop(trim, 0, 0, 0.051 * d, 0.362, 0.019, 0, 0, 0, 18);
      p.beam(iron, [d * 0.141, 0.287, 0], [d * 0.141, 0.597, 0], 0.031);
      if (kind === "bread") {
        p.hoop(0xf7bb56, d * 0.083, 0.029, 0.071, 0.128, 0.039, 0, 0, 0, 13);
        p.beam(0xf7bb56, [-d * 0.166, -0.135, 0.074], [d * 0.184, 0.124, 0.074], 0.056);
      } else if (kind === "weave") {
        p.box(trim, d * 0.102, 0, 0.081, 0.056, 0.342, 0.047, 0, 0, d * 0.538);
        p.rock(linen, 0.101 * d, -0.166, 0.074, 0.158, 0.092, 0.049);
      } else if (kind === "crate") {
        p.beam(trim, [0, -0.185, 0.082], [d * 0.177, 0.015, 0.082], 0.049);
        p.hoop(trim, 0, 0.126, 0.082, 0.072, 0.019);
        p.box(trim, 0, -0.04, 0.082, 0.043, 0.269, 0.035);
      } else if (d === 1) jar(p, 0, -0.227, 0.062, 0.491, 0xe9ae62);
    }
    const g = p.bake();
    g.position.set(x, y, z);
    g.scale.setScalar(sc);
    f.group.add(g);
  }
  function side(f, b, x, z, c) {
    // Round buildings use a small shop alcove to support the four upgrades.
    if (!b.ornament) return;
    for (const d of both) {
      const u = d * x;
      f.box(oak, u, 0.564, z, 0.139, 1.123, 0.141);
      f.box(pine, u, 1.227, z, 0.149, 1.137, 0.141);
      if (b.ornament === 1) {
        // Outside the plot wall, the freestanding alcove keeps its exact
        // casement footprint. Only its coloured glass changes.
        pane(f, u, 1.557, z, 0.693, 0.922, true, true, true);
        planter(f, u, 0.92, z + 0.092, 0.928);
      }
      if (b.ornament === 2) awning(f, u, 2.146, z, 1.408, c);
      if (b.ornament === 3) {
        // The cloth hangs *down* from y - 0.30. Lift the short shop
        // standard clear of eye level and retain the original post's
        // collision footprint. During a watch it is lowered as before.
        flag(f, u, z, f.shuttered ? 2.242 : 3.28, f.shuttered ? 1.494 : 0.672);
        lamp(f, u, 1.531, z + 0.14, 0.94);
      }
    }
  }
  // An actual growing bed, scaled to the old town. The same harvest
  // calendar as the southern fields controls the colour and head height.
  // The immutable design preview keeps its ripe golden sheaves.
  function bed(f, x, season, rng) {
    const frost = season === 3;
    const tint = [
      new T.Color(0.224, 0.896, 0.346),
      new T.Color(0.633, 1.169, 0.611),
      new T.Color(1.184, 0.896, 0.642),
    ][season];
    const paint = { material: Art.orchard, cell: 3, tint };
    const earth = [0x687f37, 0x97923e, 0xbe832e, 0x8c7763][season];
    const bud = [0x93c657, 0xe4dc68, 0xffca55, 0xd8e6e8][season];
    const height = [0.397, 0.619, 0.853, 0.143][season];
    for (let row = 0; row < 18; row++) {
      const z = -2.136 + 0.228 * row;
      f.box(earth, x, 0.136, z, 1.023, 0.136, 0.218);
      if (frost) {
        // A few broken stalks protrude from the winter furrows.
        for (let i = 0; i < 3; i++) {
          const u = x + (i - 1) * 0.355;
          f.rock(bud, u, 0.183, z, 0.536, 0.116 + 0.127 * rng(), 0.44, 0, rng());
          f.box(0xdbb371, u, 0.242, z, 0.043, 0.212, 0.037, 0.164, 0, (rng() - 0.5) * 0.39);
        }
        continue;
      }
      const h = height * (0.827 + 0.249 * rng());
      // Bent rows and crossing leaves give the furrow volume from both
      // the overhead planning view and a passer-by at the fence.
      for (let j = 0; j < 3; j++) {
        const angle = j === 0 ? (rng() - 0.5) * 0.177 : 1.462 + 0.309 * rng();
        const center = x + (j === 0 ? 0 : j === 1 ? -0.24 : 0.24);
        const w = j === 0 ? 0.547 : 0.231;
        const u = Math.cos(angle) * w,
          v = Math.sin(angle) * w;
        const shift = (rng() - 0.25) * 0.117;
        f.face(
          paint,
          [
            [center - u, 0.177, z - v],
            [center + u, 0.177, z + v],
            [center + u + shift, 0.177 + h, z + v + 0.073],
            [center - u + shift, 0.144 + h, z - v + 0.073],
          ],
          undefined,
          [0.43, 0.54, 1, 0.92],
        );
      }
      for (let i = 0; i < 3; i++) {
        const u = x - 0.397 + i * 0.335 + rng() * 0.109;
        const top = 0.167 + h * (0.772 + rng() * 0.204);
        f.rock(bud, u, top, z, 0.081, h * 0.37, 0.086, 0.103, 0, -0.184 - row * 0.014);
        f.beam(earth, [u - 0.068, top - 0.344 * h, z - 0.014], [u, top, z], 0.018);
      }
    }
  }
  function windrows(f, b) {
    // Recessed grain beds with a seeded height, ears and split-rail fence.
    const rng = Art.random(32015);
    for (const d of both) {
      const x = d * 2.242;
      f.box(tile(0, 0x613423), x, 0.058, -0.197, 1.069, 0.133, 4.219);
      if (b.harborQuarter != null) bed(f, x, b.harborQuarter, rng);
      else
        for (let j = 0; j < 18; j++) {
          const zz = -2.136 + 0.228 * j;
          f.box(j % 2 ? 0xb97930 : 0xcc903e, x, 0.251, zz, 1.056, 0.387, 0.226);
          for (let i = 0; i < 5; i++) {
            const xx = x - 0.426 + i * 0.208 + rng() * 0.048;
            const y = 0.415 + rng() * 0.292;
            f.rock(
              [0xe8a42e, 0xc6892c, 0xf7d477, 0xf1bd56][Math.floor(rng() * 4)],
              xx,
              y,
              zz,
              0.266,
              0.537 + rng() * 0.201,
              0.22,
              0,
              0.19,
              j * 0.022,
            );
          }
        }
      for (const u of [-2.288, -0.228, 1.933]) f.box(post, x + d * 0.572, 0.374, u, 0.086, 0.761, 0.082);
      for (const y of [0.257, 0.517]) f.box(oak, x + d * 0.561, y, -0.171, 0.063, 0.07, 4.321);
      f.box(oak, x, 0.282, 1.986, 1.19, 0.397, 0.094);
    }
    sheaf(f, 1.424, 2.147);
    sheaf(f, 2.054, 2.418, 0.854);
    barrel(f, -1.721, 2.331, 0, 0.292);
    crate(f, -1.054, 2.121, 0, 0.651);
  }
  function windmill(f, b, c) {
    const height = 3.573 + 0.377 * (b.level - 1);
    const z = -0.298;
    // Tapered brick drum, raised milling floor and wooden gallery.
    f.turn(
      block,
      0,
      0,
      z,
      [
        [0, 1.79],
        [0.293, 1.797],
        [0.493, 1.571],
        [1.611, 1.451],
        [1.785, 1.376],
      ],
      1,
      16,
    );
    f.turn(
      wall(b),
      0,
      0,
      z,
      [
        [1.722, 1.41],
        [height + 0.067, 1.038],
      ],
      1,
      16,
    );
    if (f.roofline) f.spire(height, z, 1.391, 1.349, c);
    else
      f.turn(
        slate(c),
        0,
        height,
        z,
        [
          [-0.075, 1.391],
          [0.085, 1.377],
          [0.293, 0.993],
          [1.046, 0.487],
          [1.241, 0.194],
          [1.349, 0.038],
        ],
        1,
        20,
      );
    for (const [y, r] of [
      [0.27, 1.806],
      [0.411, 1.673],
      [1.772, 1.819],
      [1.932, 1.729],
      [height, 1.406],
      [height + 0.294, 1.03],
    ]) {
      if (f.roofline && y >= height) continue;
      f.rod(y < 1 ? cut : y < height ? post : bronze, 0, y, z, r * 2, 0.081, r * 2);
    }
    f.rod(oak, 0, 1.841, z, 3.582, 0.116, 3.582);
    for (let j = 0; j < 16; j++) {
      const a = (j * pi) / 8,
        k = a + pi / 8;
      f.beam(post, point(a, 1.392, 1.853, z), point(a, 1.04, height, z), 0.087);
      f.beam(oak, point(a, 1.396, 1.964, z), point(k, 1.11, height - 0.16, z), 0.058);
      f.beam(post, point(a, 1.691, 1.871, z), point(a, 1.49, 1.132, z), 0.081);
      f.beam(pine, point(a, 1.715, 1.862, z), point(a, 1.715, 2.351, z), 0.056);
      f.beam(pine, point(a, 1.715, 2.361, z), point(k, 1.715, 2.361, z), 0.057);
      if (!f.roofline) f.beam(bronze, point(a, 1.379, height, z), point(a, 0.491, height + 1.054, z), 0.04);
      if (j % 2 === 1) {
        const y = (height + 2.25) / 2;
        f.box(char, ...point(a, 1.191, y, z), 0.363, 0.654, 0.128, 0, a);
        f.box(glass, ...point(a, 1.261, y, z), 0.277, 0.568, 0.016, 0, a);
        f.box(iron, ...point(a, 1.279, y, z), 0.041, 0.581, 0.026, 0, a);
        f.box(iron, ...point(a, 1.282, y, z), 0.304, 0.044, 0.026, 0, a);
      }
    }
    door(f, 0, 1.277, 0.463);
    if (!f.roofline) flag(f, 0, z, height + 1.021, 1.553);
    f.mill?.(height, z);
    if (b.style === 1) for (const d of both) f.rod(cut, 1.056 * d, 1.056, 0.958, 0.282, 1.671, 0.261);
    if (b.style === 2) for (const d of both) flag(f, d * 1.439, 0.593, 1.96, 1.561);
    if (!f.shuttered) windrows(f, b);
    side(f, b, 1.449, 1.409, c);
    const y = height + 0.143;
    if (f.shuttered) f.rod(post, 0, y, 0.452, 0.304, 1.939, 0.31, pi / 2);
    else f.rod(post, 0, y, 0.841, 0.304, 2.762, 0.31, pi / 2);
    const rotor = new Form();
    for (let j = 0; j < 4; j++) {
      const a = (j * pi) / 2;
      const p = (r, w, z = 0) => [r * Math.sin(a) + w * Math.cos(a), r * Math.cos(a) - w * Math.sin(a), z];
      rotor.beam(oak, p(0.057, 0), p(2.776, 0), 0.103);
      rotor.beam(post, p(0.741, 0.563), p(2.724, 0.712), 0.052);
      for (let k = 0; k < 9; k++) {
        const r = 0.794 + k * 0.243;
        rotor.beam(pine, p(r, -0.094, 0.017), p(r, 0.611 + k * 0.022, 0.017), 0.044);
      }
      for (let k = 0; k < 3; k++) {
        const u = k / 3;
        rotor.beam(char, p(0.748, u * 0.56, 0.063), p(2.707, u * 0.72, 0.063), 0.022);
      }
      const end = 0.111 + Math.min(1, b.level * 0.34);
      rotor.face(linen, [
        p(end + 0.465, 0.043, -0.037),
        p(2.724, 0.043, -0.037),
        p(2.724, 0.661, -0.037),
        p(end + 0.465, 0.513, -0.037),
      ]);
      rotor.face(c, [
        p(2.58, 0.031, 0.048),
        p(2.71, 0.031, 0.048),
        p(2.71, 0.708, 0.048),
        p(2.58, 0.708, 0.048),
      ]);
    }
    rotor.rod(iron, 0, 0, 0.092, 0.511, 0.294, 0.512, pi / 2);
    rotor.rod(trim, 0, 0, 0.231, 0.409, 0.131, 0.409, pi / 2);
    rotor.rock(post, 0, 0, 0.315, 0.233, 0.231, 0.199);
    const spin = rotor.bake();
    // Reef the sails close to the drum during the watch. The weather
    // vane is locked diagonally clear of the mill door and side galleries.
    spin.rotation.z = f.shuttered ? pi / 4 : 0.633;
    spin.position.set(0, y, f.shuttered ? 1.397 : 2.171);
    if (f.shuttered) spin.scale.set(0.704, 0.704, 1);
    f.group.add(spin);
    f.group.userData.turns = spin;
  }

  function table(f, x, z, w, h = 0.751) {
    f.box(oak, x, h, z, w, 0.126, 0.795);
    for (const d of both)
      for (const s of both) {
        f.box(post, x + d * w * 0.427, h * 0.52, z + s * 0.314, 0.092, h, 0.092);
        f.beam(
          pine,
          [x + d * w * 0.42, h * 0.28, z + s * 0.316],
          [x + d * w * 0.32, h - 0.061, z + s * 0.316],
          0.049,
        );
      }
    f.box(pine, x, h * 0.45, z, w * 0.918, 0.057, 0.625);
    f.box(char, x, h + 0.101, z + 0.401, w, 0.109, 0.079);
  }
  // A split tail, belly, spine and gill distinguish fish from the
  // orchard fruit. These are the wares of the current season only.
  function catchOfDay(f, x, y, z, index) {
    const a = 0.538 + 0.041 * Math.sin(index * 19.1);
    const cos = Math.cos(a),
      sin = Math.sin(a);
    const point = (u, v, w) => [x + cos * u + sin * w, y + v, z - sin * u + cos * w];
    const edge = [
      [-0.136, 0.004],
      [-0.076, 0.064],
      [0.034, 0.057],
      [0.102, 0.016],
    ];
    for (const d of both) {
      for (let k = 0; k < 3; k++) {
        const [p, r] = edge[k],
          [q, s] = edge[k + 1];
        f.face(d < 0 ? 0x577277 : 0x99a394, [
          point(0, r * 0.884, p),
          point(0, s * 0.884, q),
          point(s * d, 0.006, q),
          point(r * d, 0.006, p),
        ]);
        f.face(0xc6bf9c, [
          point(r * d, 0.006, p),
          point(s * d, 0.006, q),
          point(0, -s * 0.829, q),
          point(0, -r * 0.829, p),
        ]);
        if (k === 1)
          f.face(0x7c3e2e, [
            point(0.013 * d, 0.059, p - 0.008),
            point(0.059 * d, 0.019, p + 0.007),
            point(0.047 * d, 0.037, p - 0.001),
          ]);
      }
      f.face(0x3b535a, [point(0.011 * d, 0.021, 0.084), point(0.059 * d, 0, 0.171), point(0, 0.008, 0.136)]);
    }
    const eye = point(0.017, 0.043, -0.091);
    f.rock(0x172429, ...eye, 0.022, 0.018, 0.021);
  }
  function goods(f, x, z, y, kind, w = 0.852) {
    f.box(oak, x, y, z, w, 0.101, 0.681);
    for (const d of both) {
      f.box(pine, x, y + 0.09, z + d * 0.33, w, 0.117, 0.046);
      f.box(pine, x + d * 0.486 * w, y + 0.09, z, 0.034, 0.13, 0.671);
      for (const a of both) f.box(iron, x + a * 0.413 * w, y + 0.092, z + d * 0.33, 0.048, 0.134, 0.051);
    }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const seed = i * 3 + j + 4;
        const u = x + (i - 1.5) * w * 0.214 + 0.014 * Math.cos(seed * 3.893),
          v = z + (j - 1) * 0.196 + 0.017 * Math.sin(seed * 1.858);
        if (kind === 5) catchOfDay(f, u, y + 0.118 + 0.017 * (i % 2), v, seed);
        else {
          harvest(f, u, y + 0.138, v, kind, seed, kind === 4 ? 0.099 : 0.103);
          if (kind !== 4 && ((i === 2 && j === 1) || (i === 1 && !j)))
            harvest(f, u + 0.041, y + 0.263, v + 0.061, kind, seed + 41, 0.093);
        }
      }
  }
  function canopy(f, x, z, y, w, d, c, top) {
    const n = 16;
    const span = (u) => Art.guildRoof ? Art.guildRoof.marketRib(x, u) : u;
    const ring = (j, k) => [
      x + span(w * Math.sin((j * tau) / n)) * k,
      y + (f.roofline ? f.canopy(k, top) : (1 - k) * top - 0.129 * Math.sin(pi * k)),
      z + d * k * Math.cos((j * tau) / n),
    ];
    for (let j = 0; j < n; j++) {
      const m = Art.townKit.canvas(j % 4 === 2 ? linen : c);
      for (const r of [0.607, 0.909]) f.beam(j % 2 ? bronze : trim, ring(j, r), ring(j + 1, r), 0.023);
      for (const [u, v] of [
        [0.016, 0.333],
        [0.333, 0.635],
        [0.635, 1],
      ]) {
        const panes = f.roofline === 2 && v < 1;
        f.face(
          panes ? f.paneTint : m,
          [ring(j, u), ring(j, v), ring(j + 1, v), ring(j + 1, u)],
          panes
            ? undefined
            : [
                [0, 1 - u],
                [0, 1 - v],
                [1, 1 - v],
                [1, 1 - u],
              ],
          panes ? [0.523, 0.217, 0.245, 0.476] : undefined,
        );
      }
      const a = ring(j, 1),
        b = ring(j + 1, 1);
      const c1 = a.slice(),
        c2 = b.slice();
      c1[1] -= 0.198;
      c2[1] -= 0.198;
      f.face(m, [a, b, c2, c1]);
      f.face(m, [c1, c2, [(a[0] + b[0]) / 2, y - 0.332, (a[2] + b[2]) / 2]]);
      f.beam(trim, a, b, 0.028);
      if (j % 2 === 0)
        for (const [r1, r2] of [
          [0.022, 0.335],
          [0.335, 0.64],
          [0.64, 1],
        ])
          f.beam(bronze, ring(j, r1), ring(j, r2), 0.019);
      if (j % 2 === 0) {
        f.beam(post, [x, y + top - 0.137, z], [a[0], y - 0.077, a[2]], 0.064);
        f.rock(trim, a[0], y - 0.208, a[2], 0.072, 0.162, 0.071);
      }
    }
    f.rod(post, x, (y + top) * 0.5, z, 0.158, y + top + 0.27, 0.157);
    if (f.roofline === 3) return;
    f.rod(trim, x, y + top + 0.13, z, 0.217, 0.297, 0.228);
    f.orb(trim, x, y + top + 0.342, z, 0.194, 0.217, 0.19);
  }
  function market(f, b, c) {
    const h = 2.469 + 0.303 * b.level,
      t = h + 0.14;
    Art.guildRoof?.gutter(f, t, -0.482, 1.463 + 0.284 * b.level);
    f.box(granite, 0, 0.092, -0.546, 5.199, 0.236, 3.382);
    f.box(cut, 0, 0.196, -0.546, 5.227, 0.099, 3.438);
    for (let i = -1; i < 2; i++) f.box(oak, 0, 0.256, -0.61 + i * 0.916, 4.771, 0.106, 0.972);
    // Sale displays, not additional inventory. Don't recolour the player's
    // chosen pavilion roof when the small frontage cloth is replaced.
    const stall = [
      [
        [2, 0, 0x357761],
        [3, 5, 0xb64558],
      ],
      [
        [2, 5, 0x206577],
        [0, 1, 0xd47925],
      ],
      [
        [1, 3, 0x8c4421],
        [0, 4, 0xb37926],
      ],
      [
        [4, 5, 0x426387],
        [3, 4, 0x2b4c69],
      ],
    ][b.harborQuarter];
    for (const d of both) {
      for (const s of both) {
        const x = d * 2.12,
          z = -0.516 + s * 1.299;
        f.box(wall(b), x, 0.589, z, 0.407, 0.944, 0.415);
        for (const y of [0.29, 0.937, h - 0.294])
          f.box(y === 0.29 ? granite : trim, x, y, z, 0.463, 0.134, 0.467);
        f.box(post, x, (h + 0.8) / 2, z, 0.203, h - 0.518, 0.208);
        f.beam(oak, [x - d * 0.887, h - 0.042, z], [x, h - 0.891, z], 0.141);
        f.beam(oak, [x, h - 0.042, z - s * 0.835], [x, h - 0.891, z], 0.143);
      }
      f.box(oak, 0, h - 0.039, -0.516 + d * 1.299, 4.672, 0.163, 0.212);
      f.box(oak, d * 2.12, h - 0.039, -0.516, 0.192, 0.173, 3.017);
      const x = d * 1.221;
      canopy(f, x, -0.482, t, 1.56, 2.255, c, 1.463 + 0.284 * b.level);
      if (!f.roofline && (b.style === 2 || b.level >= 3))
        flag(f, x, -0.482, t + 1.573 + 0.284 * b.level, 1.29);
      for (let k = -1; k <= 1; k++)
        lamp(f, x + k * 0.676, t - 0.564 + 0.097 * Math.abs(k), 0.712, 0.64, f.lights ? f.glassTint : 0);
      if (f.shuttered) {
        // Slatted shutters and crossed flood braces stay behind the posts.
        for (let j = -4; j <= 4; j++)
          f.box(j % 2 ? oak : pine, x + j * 0.228, 1.129, 0.779, 0.222, 1.616, 0.094);
        for (const s of both) {
          f.box(iron, x, 1.132 + s * 0.649, 0.841, 2.086, 0.095, 0.036);
          f.beam(post, [x - 0.97, 1.125 + s * 0.642, 0.913], [x + 0.97, 1.125 - s * 0.642, 0.913], 0.087);
        }
        f.rock(trim, x, 1.134, 0.959, 0.263, 0.317, 0.139);
        continue;
      }
      table(f, x, 0.397, 1.743, 1.14);
      jar(f, x - 0.37, 1.199, 0.431, 0.594, ceramic[d + 1]);
      jar(f, x + 0.007, 1.199, 0.422, 0.528, ceramic[1]);
      jar(f, x + 0.398, 1.199, 0.471, 0.716, ceramic[2]);
      barrel(f, d * 2.24, 1.311, 0, 0.341);
      crate(f, d * 2.336, -2.047, 0, 0.731);
      table(f, x, 2.026, 1.943);
      const [left, right, canvas] = stall?.[d < 0 ? 0 : 1] ?? (d < 0 ? [2, 5, 0x256c65] : [0, 1, crimson]);
      goods(f, x - 0.444, 2.029, 0.882, left);
      goods(f, x + 0.444, 2.029, 0.882, right);
      for (const k of [-1, 1]) f.rod(post, x + k * 0.893, 1.169, 2.071, 0.077, 2.315, 0.077);
      awning(f, x, 2.661, 1.267, 2.141, canvas);
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.969 + i * 0.786;
      f.box(oak, x, 0.917, -1.838, 0.728, 1.22, 0.123);
      f.box(pine, x, 1.597, -1.838, 0.733, 0.153, 0.181);
      if (!f.shuttered) f.rock([0xb14423, 0xe5bf73, 0x638c42][i % 3], x, 1.811, -1.688, 0.33, 0.51, 0.336);
    }
    if (!f.shuttered) for (const d of both) f.beam(post, [d * 2.317, 2.162, 0.324], [d * 2.317, 2.663, 1.307], 0.073);
    if (b.style === 1) tower(f, -2.204, -1.754, h + 0.058, c, 0.521);
    f.market?.(t, 1.463 + 0.284 * b.level);
    side(f, b, 2.701, -0.481, c);
  }
  function cistern(f, b, c) {
    const h = 3.491 + b.level * 0.568;
    for (const d of both)
      for (const s of both) {
        const x = d * 0.929,
          z = -0.814 + s * 0.927;
        f.box(wall(b), x, h * 0.5, z, 0.511, h, 0.523);
        for (const y of [0.18, 0.508, h - 1.026, h - 0.246])
          f.box(y < 0.3 ? granite : cut, x, y, z, 0.732, 0.214, 0.738);
        f.beam(post, [x, 1.059, z], [x, h - 0.842, -0.814 - s * 0.927], 0.153);
        f.beam(bronze, [x, 1.19, z], [x, h - 0.849, -0.814 - s * 0.927], 0.072);
        f.beam(oak, [x, h - 0.582, z], [x + d * 0.692, h - 0.047, z], 0.123);
        f.rod(iron, x + d * 0.181, h * 0.554, z, 0.115, h, 0.114);
      }
    for (const d of both) {
      const z = -0.814 + d * 0.933;
      arch(f, 0, h - 1.143, z + 0.026, 0.731, 0.207, 0.51, ashlar);
      f.box(cut, 0, h - 0.292, z, 2.57, 0.245, 0.541);
      f.box(oak, d * 1.297, h - 0.167, -0.801, 0.092, 0.126, 2.884);
    }
    // Timber tank with iron hoops and a copper spillway.
    f.turn(
      oak,
      0,
      h,
      -0.813,
      [
        [-0.189, 1.347],
        [-0.011, 1.493],
        [1.212, 1.561],
        [1.387, 1.499],
      ],
      1,
      20,
    );
    for (let j = 0; j < 20; j++) {
      const a = (j * tau) / 20;
      f.beam(pine, point(a, 1.501, h, -0.813), point(a, 1.586, h + 1.219, -0.813), 0.061);
      if (!f.roofline)
        f.beam(bronze, point(a, 1.794, h + 1.394, -0.813), point(a, 0.671, h + 2.261, -0.813), 0.051);
    }
    for (const y of [-0.197, 0.019, 0.247, 0.888, 1.173]) {
      const d = y < 0 ? 3.696 : 3.121 + y * 0.113;
      f.rod(y < 0 ? post : y === 0.247 ? trim : iron, 0, h + y, -0.813, d, 0.106, d);
    }
    if (f.roofline) f.spire(h + 1.24, -0.813, 1.791, 1.329, c);
    else {
      f.turn(
        slate(c),
        0,
        h + 1.24,
        -0.813,
        [
          [0, 1.791],
          [0.162, 1.788],
          [0.59, 1.306],
          [1.023, 0.693],
          [1.329, 0.088],
        ],
        1,
        20,
      );
      f.rod(trim, 0, h + 1.349, -0.813, 3.615, 0.088, 3.611);
      f.rod(bronze, 0, h + 2.66, -0.813, 0.068, 0.741, 0.068);
      f.orb(trim, 0, h + 2.973, -0.813, 0.29, 0.339, 0.283);
      if (b.style === 2) flag(f, 0, -0.814, h + 2.427, 1.432);
    }
    f.reservoir?.(h);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12,
        t = ((j + 1) * tau) / 12;
      const v = (r, k) => point(a, r, h + k, -0.813);
      f.beam(post, v(1.763, -0.133), v(1.763, 0.554), 0.069);
      f.beam(trim, v(1.763, 0.554), point(t, 1.763, h + 0.554, -0.813), 0.057);
    }
    f.sweep(
      bronze,
      [
        [0, h + 0.444, 0.718, 0.202],
        [0, h + 0.369, 1.017, 0.197],
        [0, h + 0.206, 1.19, 0.176],
        [0, h + 0.131, 1.383, 0.157],
        [0, h + 0.131, 1.549, 0.158],
      ],
      12,
    );
    f.rod(iron, 0, h + 0.131, 1.558, 0.401, 0.118, 0.401, pi / 2);
    f.rod(bronze, 0, h + 0.131, 1.617, 0.327, 0.032, 0.327, pi / 2);
    // The lip pours a single sheet. In free fall its profile narrows as
    // its speed rises. The long, uneven highlights reflect the bright sky.
    const veil = (u, edge) => {
      const thin = 0.093 - 0.051 * u + 0.009 * Math.sin(u * 13.42);
      const slope = 0.016 * (1 - edge * edge);
      return [
        thin * edge + 0.008 * Math.sin(31.29 * u + 3.6 * edge),
        h + 0.131 - (h - 0.361) * u * u,
        1.582 + 0.592 * u + slope,
      ];
    };
    const flow = [alloy(0x6c878d), lit(0x839b9e), alloy(0x435963), lit(0x859a99), alloy(0x4e727b)];
    const edges = [-1, -0.661, -0.487, 0.166, 0.341, 1];
    for (let k = 0; k < 17; k++) {
      const a = k / 17,
        b = (k + 1) / 17;
      for (let j = 0; j < 5; j++) {
        const lo = edges[j],
          hi = edges[j + 1];
        const peak = 0.739 + 0.214 * Math.cos(2.17 * k + j);
        f.face(flow[j], [veil(a, lo), veil(a, hi), veil(b, hi), veil(b, lo)], undefined, [
          0.39,
          peak,
          0.471,
          peak * 1.061,
        ]);
      }
    }
    const core = [];
    for (let k = 0; k <= 13; k++) {
      const u = k / 13;
      const [x, y, z] = veil(u, 0);
      core.push([x, y - 0.027, z - 0.049, 0.058 - 0.031 * u]);
    }
    f.sweep(alloy(0x3c5558), core, 5);
    f.turn(
      wall(b),
      0,
      0,
      1.988,
      [
        [0.01, 1.274],
        [0.135, 1.253],
        [0.166, 1.164],
        [0.496, 1.212],
        [0.571, 1.307],
        [0.617, 1.307],
        [0.618, 1.154],
        [0.429, 1.092],
      ],
      0.812,
      16,
    );
    f.rod(0x355865, 0, 0.449, 1.988, 2.339, 0.089, 1.873);
    for (const r of [0.197, 0.357, 0.59]) {
      const pool = (a, q) => [
        q * Math.cos(a),
        0.498 + 0.003 * Math.sin(7 * a),
        2.174 + 0.783 * q * Math.sin(a),
      ];
      for (let k = 0; k < 20; k++) {
        if (Math.cos(k * 3.574 + r * 13.5) < -0.624) continue;
        const t = Math.sin(k * 2.157 + r * 13.41),
          a = (k * tau) / 20,
          b = a + 0.301,
          start = r + 0.025 * t;
        f.face(
          lit(r < 0.25 ? 0x9fbdc4 : 0x67939c),
          [pool(a, start), pool(a, start + 0.028), pool(b, r + 0.012), pool(b, r)],
          undefined,
          [0.173, 0.871 + 0.496 * t, 0.69, 0.412],
        );
      }
    }
    for (let j = 0; j < 11; j++)
      f.rock(
        lit(j % 3 ? 0x9abec5 : 0x6e9394),
        0.131 * Math.cos(2.4 * j),
        0.536 + 0.047 * (j % 4),
        2.159 + Math.sin(j) * 0.139,
        0.028,
        0.104,
        0.036,
      );
    if (!f.shuttered) for (const d of both) lantern(f, d * 1.747, 1.45, 1.618);
    side(f, b, 1.536, -0.391, c);
  }

  function make(f, b, w, d, h, c) {
    if (b.type === 8) return windmill(f, b, c);
    if (b.type === 10) return market(f, b, c);
    if (b.type === 11) return cistern(f, b, c);
    lodge(f, b, w, d, h, 1.92, c);
    if (b.type === 9) bakery(f, b, w, d, h, c);
    if (b.type === 12) weave(f, b, w, d, h, c);
    if (b.type === 13) kiln(f, b, w, d, h, c);
    if (b.type === 14) warehouse(f, b, w, d, h, c);
  }

  function bread(f, x, y, z, w) {
    f.orb(0xb05a25, x, y, z, w, w * 0.681, w * 1.347);
    f.orb(0xe59b4b, x, y + w * 0.063, z, w * 1.033, w * 0.64, w * 1.344);
    for (let i = -1; i <= 1; i++)
      f.box(
        linen,
        x,
        y + w * (i ? 0.328 : 0.381),
        z + w * 0.24 * i,
        w * (i ? 0.628 : 0.679),
        w * 0.074,
        w * 0.098,
        0,
        0.379,
      );
  }
  function hearth(f, x, y, z, r, scale = 1) {
    arch(f, x, y, z, r, 0.156 * scale, 0.153 * scale, cut);
    for (const d of both)
      f.box(cut, x + d * (r + 0.081 * scale), y * 0.5, z, 0.162 * scale, y, 0.153 * scale);
    f.rod(char, x, y, z + 0.018, r * 2, 0.048, r * 2, pi / 2);
    f.box(char, x, y * 0.638, z + 0.041, r * 2, y * 0.757, 0.06);
    for (let i = -2; i <= 2; i++) {
      const dx = i * 0.302 * r;
      f.rock(
        i % 2 === 0 ? ember : lit(0xffce69),
        x + dx,
        y * 0.81,
        z + 0.094,
        0.282 * scale,
        (0.391 + 0.172 * Math.sin(i * 2.81)) * scale,
        0.142 * scale,
        0,
        0,
        0.168,
      );
      f.beam(iron, [x + dx, y * 0.333, z + 0.148], [x + dx, y + 0.163 * scale, z + 0.156], 0.037 * scale);
    }
    f.box(bronze, x, y * 0.521, z + 0.183, 2 * r + 0.053, 0.058, 0.064);
    f.glow(x, y * 0.652, z + 0.261, 0xff8637, 2.417 * scale, 0.653);
  }
  function bakery(f, b, w, d, h, c) {
    const x = 1.263,
      z = d + (f.shuttered ? 0.227 : 0.469);
    // A beehive oven projects through the wall of a timber-fronted bakery.
    f.box(block, x, 0.35, z, 1.441, 0.721, 1.173);
    f.box(cut, x, 0.701, z, 1.525, 0.172, 1.238);
    f.turn(
      red,
      x,
      0.597,
      z,
      [
        [0, 0.71],
        [0.46, 0.697],
        [0.927, 0.562],
        [1.26, 0.248],
        [1.38, 0.116],
      ],
      1,
      14,
    );
    f.turn(
      bronze,
      x,
      1.394,
      z,
      [
        [0, 0.646],
        [0.231, 0.593],
        [0.521, 0.314],
      ],
      1,
      14,
    );
    for (const y of [0.876, 1.179, 1.414])
      f.rod(y < 1 ? iron : bronze, x, y, z, 1.491 - 0.237 * (y - 0.889), 0.077, 1.491 - 0.237 * (y - 0.889));
    hearth(f, x, 1.072, z + 0.682, 0.389, 0.89);
    f.box(cut, x, 0.546, z + 0.591, 1.479, 0.161, 0.691);
    f.box(red, x, (h + 3.166) * 0.5, d + 0.212, 0.478, h - 0.364, 0.514);
    for (const y of [1.917, h + 0.531, h + 1.113, h + 1.418]) {
      f.box(granite, x, y, d + 0.212, 0.621, 0.126, 0.629);
      f.box(cut, x, y + 0.067, d + 0.212, 0.555, 0.091, 0.582);
    }
    f.box(dark, x, h + 1.553, d + 0.211, 0.362, 0.066, 0.339);
    f.group.userData.flue = new T.Vector3(x, h + 1.714, d + 0.212);
    if (f.shuttered) {
      streetSign(f, "bread", 0.031, h + 0.423, d + 0.779, 1.27);
      return;
    }
    const k = -1.291;
    table(f, k, d + 0.841, 1.868, 0.884);
    for (let i = -2; i < 3; i++)
      for (let j = 0; j < 2; j++) bread(f, k + i * 0.342, 1.072, d + 0.661 + j * 0.298, 0.263);
    for (const s of both) f.box(post, k + s * 0.865, 1.238, d + 1.151, 0.083, 2.434, 0.086);
    // Follow the two real stall posts at the front. At the back the
    // struts land on the corner upright and the stone arch over the door.
    awning(f, k, 2.834, d + 0.261, 2.017, c, [
      [-w * 0.95, d + 0.11, k - 0.865],
      [-0.617, d + 0.355, k + 0.865],
    ]);
    streetSign(f, "bread", 0.031, h + 0.423, d + 1.128, 1.27);
    for (const x of [-2.472, -2.015]) sheaf(f, x, d - 0.469, 0.817);
    barrel(f, -2.412, d + 0.208, 0.097, 0.281);
  }
  function weave(f, b, w, d, h, c) {
    const shades = [0x315772, 0x148779, 0xb2663e, 0xb58b31, 0x86293a, 0x31335b];
    // A warp-weighted loom, spindle and drying frame with hemmed cloth.
    const x = 1.464,
      z = d + (f.shuttered ? 0.347 : 0.831);
    for (const s of both) {
      f.box(post, x + s * 0.679, 1.054, z, 0.089, 2.108, 0.151);
      f.box(post, x + s * 0.679, 0.086, z, 0.174, 0.181, 0.723);
      f.beam(oak, [x + s * 0.679, 0.124, z + 0.337], [x + s * 0.679, 0.716, z], 0.081);
    }
    for (const y of [0.386, 1.045, 1.978]) f.rod(oak, x, y, z, 0.168, 1.651, 0.161, 0, 0, pi / 2);
    for (let i = -9; i <= 9; i++)
      f.beam(linen, [x + i * 0.058, 1.912, z + 0.091], [x + i * 0.058, 0.548, z + 0.057], 0.021);
    for (let i = 0; i < 11; i++) {
      const y = 0.452 + i * 0.078;
      f.box(i % 3 === 0 ? trim : c, x, y, z + 0.091, 1.137, 0.083, 0.037);
      if (i % 2) for (const s of both) f.box(linen, x + s * 0.414, y, z + 0.114, 0.191, 0.069, 0.05);
    }
    const wheel = new Form();
    for (const r of [0.414, 0.481]) wheel.hoop(oak, 0, 0, 0, r, 0.041, 0, 0, 0, 28);
    for (let k = 0; k < 12; k++) {
      const a = (k * pi) / 6;
      wheel.beam(bronze, [0, 0, 0], [0.451 * Math.cos(a), 0.451 * Math.sin(a), 0], 0.032);
    }
    wheel.rod(trim, 0, 0, 0.043, 0.138, 0.166, 0.138, pi / 2);
    const spindle = wheel.bake();
    spindle.position.set(-1.604, 0.823, d + 0.961);
    f.group.add(spindle);
    f.group.userData.turns = spindle;
    f.box(oak, -1.604, 0.41, d + 0.889, 0.167, 0.819, 0.166);
    f.box(oak, -1.604, 0.076, d + 0.911, 0.639, 0.153, 0.461);
    if (!f.shuttered) {
      crate(f, -0.893, d + 0.803, 0.02, 0.631);
      for (let i = 0; i < 6; i++)
        f.rod(
          shades[i],
          -0.893 + ((i % 3) - 1) * 0.181,
          0.731 + (i > 2 ? 0.144 : 0),
          d + 0.786,
          0.189,
          0.586,
          0.184,
          pi / 2 + 0.066,
        );
    }
    for (const s of both) f.beam(post, [s * 2.269, h + 0.27, 1.413], [s * 2.318, h + 0.277, 2.596], 0.083);
    f.beam(oak, [-2.431, h + 0.287, 2.58], [2.431, h + 0.287, 2.58], 0.059);
    for (const s of both)
      for (let j = 0; j < 3; j++) {
        const x = s * (0.888 + j * 0.556),
          end = h - 0.784 + 0.346 * Math.sin(j * 2 + s);
        for (let k = 0; k < 5; k++) {
          const a = x - 0.254 + k * 0.099,
            u = (q) => 2.586 + 0.064 * Math.sin(q * 2);
          f.face(shades[j + (s > 0 ? 3 : 0)], [
            [a, h + 0.258, 2.588],
            [a + 0.1, h + 0.258, 2.588],
            [a + 0.1, end, u(k + 1)],
            [a, end, u(k)],
          ]);
          f.beam(trim, [a, end, u(k)], [a + 0.1, end, u(k + 1)], 0.027);
          f.beam(linen, [a, end + 0.113, u(k)], [a + 0.1, end + 0.113, u(k + 1)], 0.019);
        }
      }
    streetSign(f, "weave", -0.02, h - 0.157, d + 1.013, 1.117);
  }

  function kiln(f, b, w, d, h, c) {
    const x = 1.517,
      z = 2.298;
    // Bottle kiln with bonded brick courses, band irons and an arched hearth.
    const height = h + 1.816;
    f.turn(
      red,
      x,
      0,
      z,
      [
        [0, 0.863],
        [0.231, 0.949],
        [1.519, 0.901],
        [2.221, 0.708],
        [height - 1.353, 0.425],
        [height - 0.14, 0.398],
        [height, 0.478],
        [height, 0.312],
        [height - 0.21, 0.312],
      ],
      1,
      18,
    );
    for (let i = 0; i < 12; i++) {
      const y = 0.235 + (i * (height - 0.56)) / 12;
      const radius =
        y < 1.5
          ? 0.923
          : y < 2.219
            ? 0.919 - (y - 1.5) * 0.275
            : y < height - 1.361
              ? 0.72 - (0.275 * (y - 2.22)) / (height - 3.581)
              : 0.413;
      link(f, i % 3 ? tile(2, 0x925339) : iron, x, y, z, radius + 0.027, 0.071, 18);
    }
    f.rod(granite, x, height - 0.063, z, 0.984, 0.14, 0.994);
    f.rod(dark, x, height + 0.007, z, 0.762, 0.037, 0.763);
    f.group.userData.flue = new T.Vector3(x, height + 0.169, z);
    hearth(f, x, 0.728, z + 0.884, 0.412);
    for (let j = 0; j < 3; j++)
      for (const d of both) {
        const a = d * 0.828 + j * 0.079;
        f.box(
          ember,
          x + Math.sin(a) * 0.944,
          1.196 + j * 0.247,
          z + Math.cos(a) * 0.946,
          0.106,
          0.139,
          0.039,
          0,
          a,
        );
      }
    if (f.shuttered) {
      streetSign(f, "kiln", -0.602, h + 0.197, d + 0.784);
      return;
    }
    table(f, -1.443, 2.381, 1.824);
    f.box(oak, -1.443, 1.613, 2.372, 1.871, 0.084, 0.85);
    for (const u of both) f.box(post, -1.441 + u * 0.881, 1.194, 2.133, 0.098, 1.712, 0.126);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 4; i++)
        jar(
          f,
          -2.129 + i * 0.456,
          k ? 0.831 : 1.67,
          2.426,
          0.449 + 0.089 * ((i + k) % 3),
          ceramic[(i + 2 * k) % 4],
        );
    for (let j = 0; j < 3; j++) jar(f, -2.24 + j * 0.497, 0, 3.009, 0.532 + 0.101 * j, ceramic[j]);
    streetSign(f, "kiln", -0.602, h + 0.197, d + 1.22);
    for (let j = 0; j < 4; j++)
      f.rod(pine, 0.811 + 0.026 * (j % 2), 0.119 + j * 0.169, 2.317, 0.191, 0.987, 0.187, pi / 2, -0.081);
  }
  function warehouse(f, b, w, d, h, c) {
    const x = 1.943,
      z = 2.215;
    // Cantilever crane, double rope purchase and a loaded pallet.
    f.box(oak, x, (h + 1.343) * 0.5, z, 0.281, h + 1.348, 0.278);
    f.box(char, x, h + 0.982, z, 3.253, 0.271, 0.267);
    f.beam(post, [x, h - 0.665, z], [x - 1.314, h + 0.916, z], 0.185);
    f.beam(post, [x, h - 0.272, z], [x + 1.164, h + 0.957, z], 0.178);
    f.beam(iron, [x, h + 1.223, z], [x, 2.277, 0.778], 0.109);
    for (const y of [0.389, 0.673, h - 0.181, h + 0.936, h + 1.181])
      f.box(bronze, x, y, z, 0.347, 0.11, 0.341);
    for (const u of [-1.312, 0.03, 1.337]) {
      f.rod(oak, x + u, h + 0.931, z + 0.221, 0.346, 0.141, 0.346, pi / 2);
      f.hoop(iron, x + u, h + 0.931, z + 0.288, 0.166, 0.038);
      f.rod(trim, x + u, h + 0.931, z + 0.329, 0.128, 0.19, 0.128, pi / 2);
    }
    f.box(post, x + 1.198, h + 0.401, z, 0.617, 0.652, 0.663);
    for (const d of both) {
      f.box(iron, x + 1.198 + 0.168 * d, h + 0.409, z, 0.059, 0.71, 0.713);
      f.beam(
        pine,
        [x - 1.32 + d * 0.137, h + 0.921, z + 0.221],
        [x - 1.299 + d * 0.137, h - 0.417, z + 0.221],
        0.031,
      );
    }
    f.hoop(bronze, x - 1.304, h - 0.517, z + 0.221, 0.139, 0.034);
    if (f.shuttered) {
      streetSign(f, "crate", -1.639, h + 0.093, d + 0.774);
      flag(f, -0.401, -0.217, h + 1.653, 1.799);
      return;
    }
    for (const d of both)
      for (const k of both)
        f.beam(
          oak,
          [x - 1.304, h - 0.626, z + 0.209],
          [x - 1.304 + d * 0.543, h - 1.953, z + 0.209 + k * 0.419],
          0.039,
        );
    f.box(pine, x - 1.304, h - 1.95, z + 0.226, 1.193, 0.088, 0.913);
    crate(f, x - 1.304, z + 0.216, h - 1.906, 0.752);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) crate(f, -2.286 + i * 0.761, 2.288, 0.07 + j * 0.74, 0.721);
    crate(f, -1.953, 2.304, 1.542, 0.68);
    if (b.harborQuarter != null) {
      const cover = [0x81504d, 0x1e675e, 0x9c6529, 0x476184][b.harborQuarter];
      // Casings arrive with a seasonal waxed canvas over the top crate.
      f.box(cover, -1.953, 2.231, 2.304, 0.734, 0.052, 0.742);
      f.box(cover, -1.953, 2.142, 2.644, 0.734, 0.207, 0.068);
      for (const d of both) {
        f.box(linen, -1.953 + d * 0.213, 2.261, 2.304, 0.036, 0.024, 0.754);
        f.box(linen, -1.953 + d * 0.213, 2.127, 2.681, 0.036, 0.282, 0.022);
      }
      if (b.harborQuarter === 3)
        for (let i = 0; i < 3; i++) f.rock(0xe0ecef, -2.178 + i * 0.222, 2.275, 2.304, 0.376, 0.128, 0.749);
    }
    barrel(f, -0.87, 2.619, 0.078, 0.323);
    barrel(f, 2.28, 1.791, 0.067, 0.303);
    barrel(f, 2.319, 2.431, 0.041, 0.298);
    for (let k = 0; k < 5; k++) {
      f.rod(oak, 2.359, 0.196 + k * 0.263, -0.24, 0.252, 2.929, 0.243, pi / 2);
      for (const d of both)
        f.rod(iron, 2.359, 0.196 + k * 0.263, -0.24 + d * 0.937, 0.27, 0.106, 0.267, pi / 2);
    }
    streetSign(f, "crate", -1.639, h + 0.093, d + 1.11);
    flag(f, -0.401, -0.217, h + 1.653, 1.799);
  }
  function tenants(f, b, w, d, h, c) {
    const tier = FrostCivic.band(b);
    for (const s of both) {
      const x = s * 1.007;
      planter(f, x, 0.043, d + 0.496, 0.734);
      f.box(post, x, 0.36, d + 0.506, 0.073, 0.693, 0.078);
      f.rock(0x4d6d37, x, 0.532, d + 0.499, 0.487, 0.771, 0.49);
      for (let j = 0; j < 5; j++) {
        const a = (tau * j) / 5;
        f.rock(
          0xc74f56,
          x + 0.168 * Math.sin(a),
          0.577 + 0.072 * j,
          d + 0.487 + 0.174 * Math.cos(a),
          0.097,
          0.113,
          0.11,
        );
      }
      if (tier >= 2) {
        // Gilded shutters, glazed bay and a flowered balcony.
        pane(f, s * 0.679, h + 0.448, d + 0.085, 0.616, 0.728, true, true);
        f.box(oak, s * 0.675, h + 0.019, d + 0.414, 1.412, 0.108, 0.631);
        for (let j = 0; j < 5; j++)
          f.box(bronze, s * (0.112 + j * 0.29), h + 0.221, d + 0.789, 0.051, 0.459, 0.059);
        f.box(trim, s * 0.694, h + 0.465, d + 0.807, 1.407, 0.089, 0.081);
      }
    }
    if (tier >= 3) {
      awning(f, 0, h + 0.984, d + 0.149, 2.176, c);
      if (b.level < 3) tower(f, w - 0.155, -0.89, h + 0.451, c, 0.731);
      if (!f.shuttered) lantern(f, -0.462, d + 1.011, 1.88);
      for (let i = -2; i < 3; i++) f.rock(trim, i * 0.32, h + 0.589, d + 1.143, 0.131, 0.183, 0.129);
    }
  }

  return { make, tenants };
})();
