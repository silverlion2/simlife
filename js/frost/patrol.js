"use strict";
// The three guilds share the articulated pushcart rig, but carry their own
// tools. Colors and badges match the portraits, roadside post and chart.
Art.patrol = (() => {
  const { Form, T, lit, alloy, pi, tau } = Art;
  const { iron, oak, bronze, trim, granite } = Art.townKit;
  const { leaf, mount } = Art.craft;
  const C = FrostCivic,
    W = FrostWatch;
  const coats = [0x702c20, 0x235441, 0x283f57];
  const colors = [0xff963f, 0x76f1b4, 0x8ccfff];
  const copper = alloy(0xc7652b),
    brass = alloy(0xffca69),
    snow = 0xffdfa6;
  const sides = [-1, 1];
  function seal(f, id, x, y, z, r) {
    f.rod(iron, x, y, z, r * 2.09, 0.041, r * 2.09, pi / 2);
    f.rod(coats[id], x, y, z + 0.024, r * 1.84, 0.031, r * 1.84, pi / 2);
    f.hoop(trim, x, y, z + 0.042, r * 0.922, r * 0.084, 0, 0, 0, 12);
    const c = lit(colors[id]);
    const p = (a, b) => [x + r * a, y + r * b, z + 0.054];
    if (!id) {
      leaf(f, c, snow, p(0, -0.624), p(0.19, 0.785), r * 0.37);
      leaf(f, c, trim, p(-0.17, -0.46), p(-0.56, 0.291), r * 0.137);
      leaf(f, snow, c, p(0.16, -0.485), p(0.538, 0.313), r * 0.124);
    } else if (id === 1) {
      f.beam(c, p(0, -0.64), p(0, 0.64), r * 0.389, 0.023);
      f.beam(c, p(-0.64, 0), p(0.64, 0), r * 0.389, 0.023);
    } else {
      f.beam(c, p(-0.466, -0.58), p(0.31, 0.371), r * 0.253, 0.027);
      f.beam(c, p(-0.08, 0.651), p(0.612, 0.087), r * 0.421, 0.036);
    }
  }
  function uniform(f, id, rank) {
    const coat = coats[id];
    // A leather apron for stonework, a broad cape for the infirmary
    // and the brass fasteners of the pump brigade.
    if (id === 2) {
      f.turn(
        0x543429,
        0,
        0,
        0,
        [
          [0.562, 0.252],
          [0.634, 0.239],
          [0.819, 0.198],
          [0.88, 0.188],
        ],
        0.779,
        11,
      );
      f.box(0x764739, 0, 1.022, 0.161, 0.298, 0.251, 0.069);
      f.box(bootColor, 0, 0.711, 0.164, 0.169, 0.106, 0.061);
      f.beam(trim, [-0.169, 0.712, 0.201], [0.053, 0.712, 0.201], 0.016);
    } else if (id === 1) {
      f.turn(
        coat,
        0,
        0,
        0,
        [
          [0.497, 0.259],
          [0.721, 0.222],
          [0.837, 0.192],
        ],
        0.875,
        11,
      );
      f.turn(
        trim,
        0,
        0.511,
        0,
        [
          [0, 0.264],
          [0.043, 0.257],
        ],
        0.876,
        11,
      );
      f.sweep(
        coat,
        [
          [0, 1.124, -0.018, 0.216],
          [0, 0.913, -0.096, 0.179],
          [0, 0.721, -0.169, 0.212],
          [0, 0.464, -0.276, 0.196],
        ],
        8,
      );
    } else {
      for (const d of sides) {
        for (let j = 0; j < 3; j++) f.rock(brass, d * 0.062, 0.937 + j * 0.058, 0.173, 0.021, 0.027, 0.021);
        f.beam(bootColor, [d * 0.18, 1.182, 0.111], [d * 0.095, 0.879, 0.132], 0.057, 0.035);
      }
    }
    f.beam(coat, [-0.161, 1.199, 0.138], [0.161, 1.199, 0.138], 0.066, 0.058);
    for (const d of sides) {
      f.rock(bootColor, d * 0.15, 0.812, 0.107, 0.104, 0.161, 0.093);
      f.box(trim, d * 0.151, 0.818, 0.159, 0.074, 0.026, 0.023);
      f.rock(coat, d * 0.173, 1.175, 0.071, 0.173, 0.121, 0.224);
      f.rod(trim, d * 0.186, 1.166, 0.062, 0.167, 0.018, 0.192);
    }
    f.box(trim, 0, 0.853, 0.154, 0.116, 0.069, 0.042);
    f.box(bootColor, 0, 0.853, 0.177, 0.082, 0.041, 0.017);
    seal(f, id, 0, 1.127, 0.19, 0.083);
    for (let j = 0; j < rank; j++)
      f.box(brass, (j - (rank - 1) * 0.5) * 0.041, 1.003, 0.211, 0.025, 0.025, 0.016, 0, 0, pi / 4);
  }
  const bootColor = 0x4a2e21;
  function bottle(f, x, y, z, tint, scale) {
    f.turn(
      Art.lacquer(tint),
      x,
      y,
      z,
      [
        [0, 0.058],
        [0.026, 0.079],
        [0.117, 0.078],
        [0.16, 0.037],
        [0.231, 0.03],
      ].map(([h, r]) => [h * scale, r * scale]),
      1,
      8,
    );
    f.hoop(brass, x, y + 0.077 * scale, z, 0.081 * scale, 0.006 * scale, pi / 2, 0, 0, 8);
    f.orb(lit(tint), x, y + 0.087 * scale, z + 0.063 * scale, 0.047 * scale, 0.052 * scale, 0.036 * scale);
    f.rod(brass, x, y + 0.211 * scale, z, 0.081 * scale, 0.048 * scale, 0.081 * scale);
    f.rod(oak, x, y + 0.24 * scale, z, 0.053 * scale, 0.035 * scale, 0.053 * scale);
  }
  function cargo(f, id) {
    const fabric = coats[id];
    f.box(fabric, 0, 0.635, 0.47, 0.572, 0.301, 0.084);
    seal(f, id, 0, 0.68, 0.518, 0.169);
    for (const d of sides) {
      f.box(fabric, d * 0.35, 0.636, 0.062, 0.04, 0.155, 0.795);
      f.box(trim, d * 0.35, 0.711, 0.062, 0.051, 0.031, 0.811);
    }
    if (!id) {
      // A riveted copper boiler with a brass lever and a coiled hose.
      f.turn(
        copper,
        0,
        0.43,
        0.012,
        [
          [0, 0.214],
          [0.119, 0.27],
          [0.55, 0.27],
          [0.638, 0.169],
          [0.674, 0.107],
          [0.729, 0.107],
        ],
        1,
        12,
      );
      for (const dy of [0.597, 0.862, 0.978, 1.124]) {
        const d = dy > 1 ? 0.251 : 0.565;
        f.rod(trim, 0, dy, 0.012, d, 0.034, d);
      }
      f.rod(iron, 0, 1.23, 0.012, 0.072, 0.212, 0.071);
      f.box(brass, 0, 1.321, 0.012, 0.746, 0.058, 0.068, 0, 0, 0.165);
      for (const d of sides)
        f.box(bootColor, d * 0.305, 1.321 + 0.051 * d, 0.012, 0.161, 0.077, 0.079, 0, 0, 0.165);
      for (let i = 0; i < 3; i++) f.hoop(0x50382c, 0, 0.882, 0.3 + 0.054 * i, 0.207, 0.032, 0, 0, 0, 14);
      f.sweep(
        trim,
        [
          [0.193, 0.846, 0.401, 0.026],
          [0.247, 1.027, 0.343, 0.039],
          [0.218, 1.119, 0.323, 0.061],
        ],
        7,
      );
      f.orb(lit(0xffce76), 0, 0.896, 0.306, 0.092, 0.089, 0.081);
    } else if (id === 1) {
      // The roof protects the glass cabinet, with herbs drying at the side.
      for (const d of sides)
        for (const m of sides) f.box(trim, d * 0.302, 0.878, 0.03 + 0.339 * m, 0.039, 0.809, 0.04);
      for (let j = 0; j < 2; j++) {
        f.box(oak, 0, 0.655 + j * 0.281, 0.026, 0.642, 0.044, 0.715);
        for (let k = -1; k <= 1; k++)
          for (const d of sides)
            bottle(
              f,
              0.174 * k,
              0.682 + j * 0.281,
              0.025 + d * 0.222,
              [0x46ca91, 0xffb351, 0x88ccde, 0xd96276][k + 1 + j],
              1 - k * 0.095,
            );
      }
      for (const d of sides) {
        f.box(fabric, d * 0.179, 1.321, 0.028, 0.403, 0.044, 0.869, 0, 0, -d * 0.438);
        f.box(trim, d * 0.358, 1.221, 0.028, 0.038, 0.045, 0.873);
        for (let i = 0; i < 6; i++) {
          const z = -0.268 + i * 0.119;
          leaf(
            f,
            0x457331,
            0xb8b951,
            [d * 0.324, 1.195, z],
            [d * 0.44, 0.933 + Math.cos(i * 2) * 0.05, z + 0.023],
            0.051,
          );
        }
      }
      f.box(trim, 0, 1.411, 0.018, 0.037, 0.04, 0.879);
    } else {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          f.box(granite, j * 0.316 - 0.158, 0.534 + 0.152 * i, 0.053, 0.3, 0.147, 0.698);
      for (const d of sides) {
        f.beam(oak, [d * 0.31, 0.619, -0.278], [d * 0.31, 1.143, 0.043], 0.064);
        f.beam(oak, [d * 0.31, 0.619, 0.372], [d * 0.31, 1.143, 0.043], 0.064);
        f.hoop(bronze, d * 0.309, 1.152, 0.053, 0.17, 0.022, 0, pi / 2, 0, 11);
      }
      f.rod(iron, 0, 1.149, 0.052, 0.073, 0.817, 0.076, 0, 0, pi / 2);
      for (let i = -3; i <= 3; i++) f.hoop(0xc49762, i * 0.066, 1.149, 0.052, 0.133, 0.032, 0, pi / 2, 0, 11);
      f.sweep(
        0xaa885c,
        [
          [0.024, 1.184, 0.186, 0.03],
          [0.121, 1.117, 0.263, 0.03],
          [0.133, 0.946, 0.318, 0.03],
        ],
        6,
      );
      f.beam(oak, [-0.341, 1.073, 0.319], [0.188, 0.947, 0.302], 0.056);
      f.box(iron, 0.187, 0.956, 0.311, 0.151, 0.276, 0.167, 0, 0, -0.391);
      f.box(trim, 0.199, 0.958, 0.309, 0.164, 0.09, 0.178, 0, 0, -0.391);
    }
  }
  // A single copper canopy can host up to three watch signs.
  function posts(f, s) {
    if (!W.running(s)) return;
    const sites = new Map();
    s.civic.watch.crews.forEach(({ post, rank }, i) => {
      if (!sites.has(post)) sites.set(post, []);
      sites.get(post).push({ i, rank });
    });
    for (const [site, tenants] of sites) {
      const p = C.curb(site),
        d = Math.sign(p.x),
        x = p.x + d * 0.933,
        z = p.z - 1.55;
      const h = 1.91 + tenants.length * 0.378;
      for (const side of sides) {
        f.rod(granite, x, 0.167, z + side * 0.324, 0.236, 0.396, 0.237);
        f.rod(oak, x, h / 2, z + side * 0.324, 0.092, h, 0.089);
        for (const y of [0.401, h - 0.132]) f.rod(trim, x, y, z + side * 0.324, 0.125, 0.079, 0.127);
      }
      f.box(0x442e21, x, 1.033, z, 0.087, 1.621, 0.639);
      for (const side of sides) {
        f.box(0x284853, x + 0.193 * side, h + 0.096, z, 0.509, 0.094, 0.984, 0, 0, -side * 0.411);
        f.box(brass, x + 0.418 * side, h + 0.03, z, 0.049, 0.05, 1.021);
      }
      f.box(copper, x, h + 0.199, z, 0.071, 0.083, 1.048);
      f.turn(
        bronze,
        x,
        h + 0.186,
        z,
        [
          [0, 0.146],
          [0.063, 0.107],
          [0.16, 0.049],
          [0.213, 0.056],
          [0.331, 0.001],
        ],
        1,
        7,
      );
      tenants.forEach(({ i, rank }, j) => {
        const badge = new Form();
        badge.box(coats[i], 0, 0, -0.04, 0.482, 0.46, 0.089);
        seal(badge, i, 0, 0, 0, 0.201);
        for (let k = 0; k < rank; k++)
          badge.box(brass, (k - (rank - 1) / 2) * 0.092, -0.239, 0.017, 0.054, 0.054, 0.048, 0, 0, pi / 4);
        const sign = mount(f.group, badge, x - 0.073 * d, h - 0.372 - j * 0.506, z);
        sign.rotation.y = (-d * pi) / 2;
      });
      f.turn(
        trim,
        x,
        0.394,
        z,
        [
          [0, 0.183],
          [0.262, 0.129],
          [0.284, 0.174],
        ],
        1,
        8,
      );
      f.rod(lit(0xffb647), x, 0.785, z, 0.201, 0.247, 0.194);
      f.glow(x - 0.117 * d, 0.798, z, 0xff8e39, 1.103, 0.456);
      f.tip(bronze, x, 0.974, z, 0.391, 0.171, 0.366);
    }
  }
  function warning(b) {
    const n = Math.max(...(b.risk || [0]));
    return n >= 75 ? b.risk.indexOf(n) : -1;
  }
  // Warnings are transient. They share neither the geometry nor the lifetime
  // of the house, even if a disused plot has recently been rebuilt.
  function notice(site, id, closed) {
    const f = new Form(),
      world = C.curb(site),
      d = Math.sign(world.x),
      color = colors[id];
    const pole = closed ? 1.95 : 1.345;
    f.rod(iron, 0, 0.176, 0, 0.309, 0.34, 0.307);
    f.rod(0x75452b, 0, pole / 2, 0, 0.102, pole, 0.098);
    f.rod(trim, 0, pole, 0, 0.307, 0.067, 0.308);
    f.rod(lit(color), 0, pole + 0.216, 0, 0.173, 0.373, 0.175);
    f.tip(bronze, 0, pole + 0.457, 0, 0.379, 0.182, 0.379);
    const glow = f.glow(0, pole + 0.207, 0.091, color, 1.426, 0.672);
    for (const side of sides) {
      f.rod(trim, side * 0.099, pole + 0.217, 0, 0.028, 0.381, 0.028);
      if (!closed) continue;
      f.beam(oak, [side * 0.837, 0.149, -0.046], [side * 0.721, 0.997, 0.038], 0.084);
      f.beam(trim, [side * 0.58, 0.067, 0.043], [side * 0.75, 0.412, 0.015], 0.059);
      f.rod(trim, side * 0.729, 0.917, 0.016, 0.11, 0.058, 0.117);
    }
    if (closed) {
      for (const side of sides)
        f.beam(coats[id], [side * 0.84, 0.345, 0.064], [-side * 0.84, 0.937, 0.075], 0.143, 0.045);
      for (let j = -3; j <= 3; j++) {
        const x = j * 0.246;
        f.box(snow, x, 0.641 + x * 0.351, 0.099, 0.071, 0.14, 0.013, 0, 0, 0.344);
        f.box(snow, x, 0.641 - x * 0.351, 0.099, 0.071, 0.14, 0.013, 0, 0, -0.344);
      }
      if (id === 1) {
        for (const x of [-0.71, 0.71]) {
          f.box(0x266b4b, x, 1.187, -0.016, 0.378, 0.581, 0.051);
          f.box(snow, x, 1.217, 0.017, 0.069, 0.266, 0.035);
          f.box(snow, x, 1.217, 0.017, 0.242, 0.067, 0.035);
        }
      } else if (id === 2) {
        for (const side of sides) {
          const x = side * 0.863;
          f.beam(oak, [x, 0.388, -0.137], [x, 2.77, -0.262], 0.094);
          f.rod(trim, x, 1.753, -0.198, 0.151, 0.091, 0.149);
          f.beam(0x825a32, [x, 0.844, -0.166], [-x, 1.716, -0.273], 0.093);
        }
        f.box(oak, 0, 1.743, -0.194, 2.041, 0.087, 0.461);
        for (let j = 0; j < 3; j++)
          f.box(granite, 0.356 + 0.148 * j, 1.849 + 0.129 * (j % 2), -0.186, 0.29, 0.131, 0.278);
      }
    }
    seal(f, id, 0, pole - 0.407, 0.122, 0.258);
    const flames = [];
    if (closed && !id) {
      for (let j = 0; j < 7; j++) {
        const spark = new Form();
        const len = 0.486 + 0.347 * (1 + Math.sin(j * 13.43));
        spark.sweep(
          lit(0xff5018),
          [
            [0, 0, 0, 0.109],
            [-0.045, len * 0.24, 0, 0.139],
            [0.035, len * 0.536, 0, 0.079],
            [-0.121, len, 0, 0.005],
          ],
          5,
        );
        spark.tip(lit(0xffce45), 0, 0.211, 0.052, 0.17, 0.524, 0.276);
        flames.push(mount(f.group, spark, (j - 3) * 0.248, 0.26 + 0.093 * (j % 3), -0.281));
      }
      f.glow(0, 0.811, -0.288, 0xff6816, 3.226, 0.835);
    }
    const g = f.bake();
    g.rotation.y = (-d * pi) / 2;
    g.position.set(world.x + d * 0.904, 0.055, world.z + 0.379);
    g.userData.notice = { site, id, closed };
    g.userData.walk = (t) => {
      glow.material.opacity = 0.74 + 0.19 * Math.sin(t * 4.27 + site);
      for (let j = 0; j < flames.length; j++) {
        const k = flames[j],
          v = t * 12 + j * 4;
        k.scale.y = 0.87 + Math.cos(v) * 0.275 + Math.sin(v * 1.814) * 0.186;
        k.rotation.z = Math.sin(v * 0.516) * 0.201;
      }
    };
    return g;
  }
  return { coats, colors, posts, uniform, cargo, warning, notice, seal };
})();
