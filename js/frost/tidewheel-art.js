"use strict";
// The mill stands on its own pilings between the west skiff and middle
// jetty. Local +Z faces the promenade. Neither the booms nor the wet tips
// project onto the existing plank walk or into the moored ship's hull.
Art.tidewheel = (() => {
  const { T, Form, pi, tau, alloy, lit, tile } = Art;
  const { oak, pine, post, char, iron, bronze, trim, ashlar, cut, glass, cream } = Art.townKit;
  const W = FrostTidewheel, sides = [-1, 1];
  const X = -22.88, Z = -2.34;
  const { sin, cos } = Math;
  const gold = alloy(0xe8bb6a), verdigris = alloy(0x397069), lead = alloy(0x494451);
  const pitch = tile(0, 0x402921), cedar = tile(0, 0xcd8654), red = tile(2, 0xbc6852);
  const salt = tile(4, 0xb7a999), blue = tile(3, 0x629594), moss = tile(0, 0x48604b);
  const stamp = (s) => {
    const w = s.civic?.wheel;
    return w ? "/watermill/" + w.levels.join("") + "/" + w.active + "/" + w.mate : "";
  };
  function mount(host, form, name, x, y, z) {
    const group = Art.patina.bake(form);
    group.position.set(x, y, z);
    group.name = name;
    host.add(group);
    return group;
  }
  function pier(f, tier) {
    // A wide spread of paired piles carries the overhanging gear floor.
    for (const x of [-1.39, 0.21, 1.39]) {
      for (const z of [-1.109, 0.357]) {
        f.rod(pitch, x, 0.63, z, 0.212, 2.27, 0.212);
        f.rod(moss, x, -0.062, z, 0.218, 0.332, 0.218);
        for (const y of [0.224, 0.526, 1.612]) f.rod(iron, x, y, z, 0.233, 0.074, 0.233);
        for (const dx of [-0.08, 0.08])
          f.beam(oak, [x + dx, 0.44, z], [x + dx, 1.287, -0.355], 0.059);
      }
      f.box(post, x, 1.706, -0.19, 0.185, 0.174, 2.318);
      f.beam(oak, [x, 1.153, 0.39], [x, 1.692, 0.941], 0.12);
    }
    f.box(char, 0, 1.622, -1.135, 2.96, 0.156, 0.158);
    f.box(pitch, 0, 1.602, 0.205, 2.957, 0.184, 0.166);
    for (let i = 0; i < 16; i++) {
      const x = (i - 7.5) * 0.196;
      f.box(i % 3 ? oak : cedar, x, 1.799, -0.195, 0.191, 0.113, 2.281);
    }
    // Service ledge alongside the berth and a braced frame behind the wheel.
    for (let i = 0; i < 4; i++) f.box(cedar, -1.511, 0.395, i * 0.368 - 0.904, 0.788, 0.134, 0.356);
    f.box(pitch, 0, 0.84, 0.144, 2.931, 0.158, 0.161);
    for (const s of sides) {
      f.beam(oak, [s * 1.372, 0.169, 0.217], [0, 1.653, 0.217], 0.154);
      f.box(pitch, s * 1.57, 0.889, -0.41, 0.079, 0.13, 1.807);
      f.beam(iron, [s * 1.57, 0.114, -1.17], [s * 1.57, 1.652, 0.31], 0.066);
      f.beam(oak, [s * 1.57, 1.652, -1.17], [s * 1.57, 0.114, 0.31], 0.081);
    }
    if (tier > 1) {
      for (const d of [-1, 1]) {
        const x = -1.819, z = d * 0.859;
        f.rod(pitch, x, 0.185, z, 0.127, 1.51, 0.127);
        f.rod(trim, x, 0.906, z, 0.147, 0.056, 0.147);
        f.hoop(bronze, x, 0.779, z, 0.083, 0.023, pi / 2);
      }
      f.sweep(oak, [[-1.819, 0.824, -0.86, 0.026], [-1.819, 0.664, 0, 0.026], [-1.819, 0.824, 0.86, 0.026]]);
    }
  }
  function window(f, x, y, z, tint) {
    f.box(pitch, x, y, z, 0.446, 0.927, 0.11);
    f.box(trim, x, y, z + 0.06, 0.401, 0.855, 0.042);
    f.box(tint, x, y, z + 0.088, 0.349, 0.784, 0.025);
    for (const d of [-1, 0, 1]) f.box(lead, x, y + d * 0.203, z + 0.119, 0.368, 0.022, 0.045);
    for (const s of sides) {
      f.box(oak, x, y + s * 0.453, z + 0.037, 0.517, 0.069, 0.16);
      for (const d of [-1, 1]) {
        f.beam(iron, [x, y + d * 0.202, z + 0.127], [x + s * 0.172, y, z + 0.127], 0.012);
      }
    }
    f.box(lead, x, y, z + 0.104, 0.032, 0.813, 0.048);
    f.rock(trim, x, y, z + 0.144, 0.049, 0.06, 0.034);
  }
  function shutters(f, w, stage) {
    const color = W.plans[w.active].color, paint = Art.patina.canvas(color);
    f.box(stage > 1 ? cream : oak, 0, 2.489, -0.471, 2.848, 1.36, 1.444);
    f.box(char, 0, 2.479, 0.277, 1.443, 1.264, 0.098);
    for (let i = -4; i <= 4; i++)
      f.box(i % 2 ? pitch : post, i * 0.153, 2.498, 0.352, 0.148, 1.254, 0.042);
    for (const x of [-1.386, -0.703, 0.703, 1.386]) {
      f.box(post, x, 2.489, 0.39, 0.122, 1.391, 0.249);
      f.box(oak, x, 2.487, 0.523, 0.086, 1.337, 0.028);
      for (const y of [1.956, 2.978]) {
        f.box(bronze, x, y, 0.427, 0.158, 0.084, 0.225);
        f.rock(gold, x, y, 0.545, 0.047, 0.054, 0.024);
      }
    }
    for (const s of sides) {
      const x = s * 1.04;
      window(f, x, 2.527, 0.324, glass);
      for (let j = 0; j < 3; j++) {
        f.box(oak, s * 1.438, 2.476, -1.153 + j * 0.68, 0.125, 1.362, 0.101);
        if (!j) continue;
        const z = -1.149 + j * 0.68;
        f.box(char, s * 1.433, 2.581, z - 0.339, 0.066, 0.724, 0.494);
        f.box(glass, s * 1.483, 2.581, z - 0.339, 0.052, 0.632, 0.413);
        f.box(iron, s * 1.512, 2.581, z - 0.339, 0.046, 0.632, 0.042);
        for (const y of [2.452, 2.697]) f.box(iron, s * 1.515, y, z - 0.34, 0.056, 0.038, 0.408);
      }
      f.beam(cedar, [s * 1.41, 1.93, 0.532], [s * 1.41, 2.278, 0.784], 0.086);
      f.beam(oak, [s * 1.41, 2.745, 0.491], [s * 1.674, 3.132, 0.562], 0.068);
      const cloth = s > 0 && w.mate >= 0 ? Art.patina.canvas(W.plans[w.mate].color) : paint;
      const edge = s * 1.353;
      // Pennons roll over their poles and taper into two swallow tails.
      if (stage >= 2 || w.mate >= 0) {
        const top = 2.932;
        f.beam(trim, [edge, top, 0.576], [edge + s * 0.432, top, 0.576], 0.041, 0.041, true);
        f.rock(gold, edge + s * 0.45, top, 0.576, 0.075, 0.075, 0.075);
        for (let j = 0; j < 6; j++) {
          const v = j / 6, next = (j + 1) / 6;
          const at = (a, b) => [edge + s * (0.079 + a * 0.292), top - b * (0.908 - 0.209 * sin(pi * a)), 0.59 + 0.04 * sin(a * 5.8) + 0.05 * b];
          const panel = [at(v, 1), at(next, 1), at(next, 0), at(v, 0)];
          f.face(cloth, s < 0 ? panel.reverse() : panel);
        }
        f.box(trim, edge + s * 0.229, 2.619, 0.677, 0.155, 0.155, 0.019, 0, 0, pi / 4);
        f.box(iron, edge + s * 0.229, 2.619, 0.689, 0.094, 0.094, 0.018, 0, 0, pi / 4);
      }
    }
    f.box(post, 0, 1.817, 0.957, 3.133, 0.147, 0.122);
    f.box(trim, 0, 1.849, 1.021, 3.147, 0.029, 0.032);
    f.box(oak, 0, 3.127, 0.413, 3.107, 0.165, 0.249);
    f.box(bronze, 0, 3.081, 0.56, 3.164, 0.044, 0.075);
    // A recessed counter, with cast bronze scrolls over the working tool.
    for (const s of sides) {
      const path = [[0.693, 2.654], [0.676, 2.796], [0.561, 2.954], [0.345, 3.031], [0, 3.058]];
      f.sweep(trim, path.map(([x, y]) => [s * x, y, 0.557, 0.037]), 7);
      f.sweep(bronze, path.map(([x, y]) => [s * x * 0.95, y - 0.018, 0.558, 0.023]), 6);
    }
  }
  function roof(f, tier, tint) {
    const ridge = 4.127 + tier * 0.196;
    // Long slate planes meet a stepped gable. Side beams follow the pitch
    // rather than crossing one another at a painted triangle.
    for (const s of sides) {
      const front = 0.696, back = -1.432;
      const tiles = [[0, ridge, front], [s * 1.67, 3.069, front], [s * 1.67, 3.069, back], [0, ridge, back]];
      f.face(blue, s > 0 ? tiles : tiles.reverse());
      for (const z of [front, back])
        f.beam(verdigris, [0, ridge, z], [s * 1.675, 3.074, z], 0.106);
      f.box(lead, s * 1.651, 3.065, -0.36, 0.12, 0.111, 2.141);
      for (let j = 1; j <= 6; j++) {
        const u = j / 7;
        f.box(verdigris, s * 1.667 * u, ridge * (1 - u) + 3.069 * u, -0.363, 0.053, 0.048, 2.102);
      }
    }
    f.box(trim, 0, ridge, -0.36, 0.113, 0.104, 2.19);
    for (const z of [-1.297, 0.531]) {
      const tri = [[-1.53, 3.105, z], [1.53, 3.105, z], [0, ridge, z]];
      f.face(tier > 1 ? red : cedar, z < 0 ? tri.reverse() : tri);
    }
    for (const s of sides) {
      f.beam(oak, [0, ridge, 0.59], [s * 1.434, 3.142, 0.59], 0.101);
      f.beam(post, [0, 3.143, 0.577], [s * 1.109, 3.536, 0.577], 0.092);
      if (tier === 1) continue;
      const n = tier === 3 ? 5 : 3;
      for (let j = 0; j < n; j++) {
        const width = 1.575 / n, h = (ridge - 3.121) / n, x = s * (j + 0.5) * width;
        const base = ridge - h * (j + 1);
        f.box(red, x, base + h * 0.571, 0.585, width + 0.018, h * 1.159, 0.183);
        f.box(salt, x, base + h * 1.142, 0.603, width + 0.052, 0.081, 0.231);
        f.box(ashlar, x, base + h * 1.209, 0.61, width + 0.082, 0.048, 0.253);
      }
    }
    const top = ridge + (tier === 1 ? 0.02 : 0.104);
    f.rod(bronze, 0, top + 0.12, 0.576, 0.091, 0.374, 0.091);
    f.turn(trim, 0, top + 0.147, 0.576, [[0, 0.077], [0.067, 0.123], [0.127, 0.083], [0.141, 0.036], [0.327, 0]], 1, 10);
    if (tier === 3) {
      f.beam(gold, [-0.222, top + 0.228, 0.576], [0.22, top + 0.228, 0.576], 0.033);
      f.tip(gold, 0.265, top + 0.228, 0.576, 0.115, 0.148, 0.052, 0, 0, -pi / 2);
      f.rock(lit(tint), 0, top + 0.225, 0.633, 0.065, 0.067, 0.039);
    }
    return (ridge + 3.014) / 2;
  }
  // The working barrel and meshing gears share a Z axis, so each spoke
  // travels into the water and casts its own shadow on the frame.
  function wheel(f) {
    for (const s of sides) {
      const z = s * 0.214;
      f.hoop(pitch, 0, 0, z, 0.803, 0.074, 0, 0, 0, 24);
      f.hoop(iron, 0, 0, z + s * 0.052, 0.838, 0.023, 0, 0, 0, 24);
      for (let i = 0; i < 10; i++) {
        const a = tau * i / 10, pt = (r) => [r * cos(a), r * sin(a), z];
        f.beam(cedar, pt(0.064), pt(0.839), 0.077, 0.078);
        f.rock(trim, 0.802 * cos(a), 0.802 * sin(a), z + 0.072 * s, 0.053, 0.053, 0.031);
      }
    }
    for (let i = 0; i < 20; i++) {
      const a = i * tau / 20;
      f.box(i % 2 ? oak : cedar, 0.869 * cos(a), 0.869 * sin(a), 0, 0.209, 0.042, 0.549, 0, 0, a);
      f.box(bronze, 0.956 * cos(a), 0.956 * sin(a), 0, 0.04, 0.063, 0.573, 0, 0, a);
    }
  }
  function gear(f, teeth, z, paint) {
    const radius = teeth * 0.0225;
    f.hoop(paint, 0, 0, z, radius - 0.046, 0.033, 0, 0, 0, teeth * 2);
    for (let i = 0; i < teeth; i++) {
      const a = tau * i / teeth;
      f.box(paint, (radius - 0.005) * cos(a), (radius - 0.005) * sin(a), z, 0.079, 0.058, 0.077, 0, 0, a);
      if (i % 2) continue;
      f.beam(paint, [0, 0, z], [(radius - 0.047) * cos(a), (radius - 0.047) * sin(a), z], 0.038, 0.041);
    }
    f.rod(iron, 0, 0, 0, 0.297 * radius, 2 * z, 0.297 * radius, pi / 2);
    f.rod(lead, 0, 0, z, 0.48 * radius, 0.168, 0.48 * radius, pi / 2);
    f.rod(trim, 0, 0, z + 0.085, 0.352 * radius, 0.031, 0.352 * radius, pi / 2);
    f.box(iron, 0, 0, z + 0.107, 0.135 * radius, 0.135 * radius, 0.023, 0, 0, pi / 4);
  }
  function machine(f, parts, id, tint) {
    // A different tool sits in the bay for each installed head. Travel is
    // driven from the shaft phase, not from four independent animations.
    const tool = new Form(), x = 0, y = 2.389, z = 0.747;
    f.box(pitch, 0, 1.948, 0.654, 1.158, 0.157, 0.543);
    f.box(trim, 0, 2.022, 0.659, 1.211, 0.046, 0.568);
    if (id === 0) {
      f.rod(iron, 0, 2.146, z, 0.788, 0.219, 0.526);
      tool.rod(cut, 0, 0, 0, 0.86, 0.208, 0.86);
      tool.rod(bronze, 0, -0.048, 0, 0.883, 0.043, 0.883);
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12;
        tool.box(oak, 0.423 * cos(a), 0.035, 0.423 * sin(a), 0.027, 0.066, 0.013, 0, -a);
      }
      f.turn(cedar, 0, 2.472, z, [[0, 0.06], [0.124, 0.088], [0.38, 0.305], [0.39, 0.25], [0.26, 0.18]], 1, 8);
      f.hoop(bronze, 0, 2.826, z, 0.294, 0.023, pi / 2, 0, 0, 8);
      for (const d of sides) {
        f.beam(trim, [0.332 * d, 2.876, z], [0.309 * d, 2.705, z], 0.04);
        f.beam(post, [0.518 * d, 2.879, z], [0.165 * d, 2.879, z], 0.043);
        f.beam(oak, [0.516 * d, 2.007, z], [0.516 * d, 2.89, z], 0.048);
      }
    } else if (id === 1) {
      f.rod(iron, 0, 2.186, z, 0.145, 0.303, 0.145);
      tool.rod(bronze, 0, -0.059, 0, 0.65, 0.078, 0.65);
      tool.turn(tile(2, 0xe37946), 0, 0, 0, [[-0.018, 0.151], [0.12, 0.239], [0.228, 0.244], [0.382, 0.118], [0.424, 0.123], [0.454, 0.169], [0.459, 0.118], [0.39, 0.089]], 1, 20);
      tool.hoop(trim, 0, 0.189, 0, 0.243, 0.014, pi / 2);
      tool.hoop(gold, 0, 0.424, 0, 0.129, 0.012, pi / 2);
      for (const d of sides) tool.sweep(verdigris, [[d * 0.117, 0.369, 0, 0.022], [d * 0.257, 0.384, 0, 0.036], [d * 0.311, 0.314, 0, 0.024], [d * 0.235, 0.187, 0, 0.021]], 8);
    } else if (id === 2) {
      for (const d of sides) {
        f.box(oak, d * 0.487, 2.465, z, 0.085, 0.866, 0.126);
        f.rod(trim, 0, 2.455 + 0.322 * d, z, 0.077, 1.122, 0.077, 0, 0, pi / 2);
      }
      f.box(Art.patina.canvas(0x724988), 0, 2.226, z, 0.803, 0.235, 0.055);
      for (let j = -10; j <= 10; j++)
        f.beam(j % 3 ? pine : trim, [0.039 * j, 2.316, z], [0.039 * j, 2.786, z], 0.011);
      for (let j = -2; j <= 2; j++) f.box(trim, j * 0.143, 2.221, z + 0.047, 0.079, 0.079, 0.02, 0, 0, pi / 4);
      tool.rock(verdigris, 0, 0, 0.069, 0.328, 0.079, 0.079);
      tool.rod(gold, 0, 0, 0.109, 0.044, 0.185, 0.044, 0, 0, pi / 2);
    } else {
      f.rod(iron, 0, 2.195, z, 0.125, 0.304, 0.125);
      for (const d of sides) {
        tool.rod(d > 0 ? trim : bronze, 0, 0.177 * d, 0, 0.522, 0.057, 0.522);
        tool.box(oak, 0, 0.233, 0, 1.029, 0.061, 0.061, 0, d * pi / 4);
      }
      tool.rod(verdigris, 0, 0, 0, 0.347, 0.382, 0.347);
      for (let j = -2; j <= 2; j++) tool.hoop(pine, 0, j * 0.053, 0, 0.18, 0.026, pi / 2, 0, 0, 16);
      tool.rod(gold, 0, 0.253, 0, 0.129, 0.117, 0.129);
    }
    f.rock(lit(tint), 0, 3.077, 0.632, 0.087, 0.097, 0.069);
    f.glow(0, 3.04, 0.721, tint, 0.814, 0.4);
    return mount(parts, tool, W.plans[id].name, x, y, z);
  }
  function dial(f, parts, h, w, tint) {
    const r = 0.426 + 0.038 * w.levels[w.active];
    f.rod(iron, 0, h, 0.703, 2.1 * r, 0.182, 2.1 * r, pi / 2);
    f.hoop(trim, 0, h, 0.798, r, 0.036, 0, 0, 0, 40);
    f.hoop(verdigris, 0, h, 0.816, r - 0.059, 0.026, 0, 0, 0, 40);
    f.hoop(bronze, 0, h, 0.828, r - 0.188, 0.016, 0, 0, 0, 32);
    for (let i = 0; i < W.teeth; i++) {
      const a = pi / 4 + i * 1.5 * pi / W.teeth;
      const mark = i % 5 === 0, radius = r - (mark ? 0.131 : 0.11);
      f.box(mark ? gold : trim, radius * sin(-a), radius * -cos(a) + h, 0.818,
        mark ? 0.028 : 0.014, mark ? 0.098 : 0.05, 0.042, 0, 0, -a);
    }
    const hand = new Form();
    hand.box(gold, 0, 0.12, 0.017, 0.026, 0.453, 0.029);
    hand.box(trim, 0, r - 0.118, 0.015, 0.066, 0.066, 0.031, 0, 0, pi / 4);
    hand.box(lit(tint), 0, r - 0.118, 0.035, 0.038, 0.038, 0.017, 0, 0, pi / 4);
    hand.rod(bronze, 0, 0, 0.022, 0.138, 0.107, 0.138, pi / 2);
    hand.rod(gold, 0, 0, 0.082, 0.072, 0.029, 0.072, pi / 2);
    const needle = mount(parts, hand, "刻度指针", 0, h, 0.85);

    // A single luminous draw for up to six sealed boxes. The cutouts stay
    // on the lintel even when a delivery takes the last box to a dungeon.
    const seals = new Form();
    const n = W.limit(w.levels[w.active]);
    for (let j = 0; j < n; j++) {
      const x = (j - (n - 1) / 2) * 0.134;
      f.box(iron, x, 1.801, 1.023, 0.067, 0.067, 0.031, 0, 0, pi / 4);
      seals.box(lit(tint), x, 1.801, 1.041, 0.053, 0.053, 0.011, 0, 0, pi / 4);
    }
    const bank = mount(parts, seals, "封箱铜扣", 0, 0, 0).children[0].geometry;
    return { needle, bank, pitch: bank.index.count / n };
  }
  function hoist(f, parts, tint) {
    const x = 1.306, z = 0.951;
    f.rod(bronze, x, 1.63, z, 0.144, 0.141, 0.144, pi / 2);
    f.hoop(iron, x, 1.63, z + 0.052, 0.076, 0.016);
    for (const d of sides) {
      f.beam(pitch, [x + d * 0.193, 0.289, z], [x + d * 0.193, 1.662, z], 0.045);
      f.beam(oak, [x + d * 0.193, 0.311, z], [x + d * 0.193, 0.311, z - 0.681], 0.052);
    }
    const box = new Form(), line = new Form();
    box.box(cedar, 0, 0, 0, 0.293, 0.278, 0.292);
    for (const d of sides) {
      box.box(iron, d * 0.113, 0, 0, 0.027, 0.293, 0.317);
      box.box(post, 0, d * 0.114, 0.146, 0.316, 0.043, 0.028);
      box.beam(pine, [d * 0.107, 0.132, 0], [0, 0.228, 0], 0.014);
    }
    box.box(trim, 0, 0, 0.16, 0.128, 0.128, 0.023, 0, 0, pi / 4);
    box.box(tint, 0, 0, 0.181, 0.088, 0.088, 0.024, 0, 0, pi / 4);
    line.rod(oak, 0, -0.5, 0, 0.025, 1, 0.025);
    return {
      crate: mount(parts, box, "提货篮", x, 0.522, z),
      rope: mount(parts, line, "麻绳", x, 1.63, z),
    };
  }
  function spray(moving) {
    // A single set of small, staggered glints for both lips of the race.
    const count = 46, geo = new T.BufferGeometry(), indices = [];
    const pos = new T.BufferAttribute(new Float32Array(count * 12), 3);
    for (let n = 0; n < count * 4; n += 4) indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    geo.setAttribute("position", pos.setUsage(T.DynamicDrawUsage));
    geo.setIndex(indices);
    const drops = new T.Mesh(geo, new T.MeshBasicMaterial({
      color: 0xace9eb, transparent: true, opacity: 0.51, depthWrite: false, side: T.DoubleSide,
    }));
    drops.frustumCulled = false;
    drops.visible = false;
    moving.add(drops);
    return drops;
  }
  function splash(row) {
    const drops = row.drops;
    if (!(drops.visible = row.velocity > 0.07)) return;
    const pos = drops.geometry.attributes.position;
    const crank = row.phase * 20 / tau, speed = row.velocity / 0.528;
    for (let i = 0; i < pos.count / 4; i++) {
      const d = i % 2 ? 1 : -1, u = (crank + i * 0.618 + d * 0.14) % 1;
      const wake = i % 4 < 2;
      const duration = 0.224 + 0.124 * ((i * 0.772) % 1);
      const flight = u * duration;
      const x = -0.575 + d * (0.46 + u * (0.21 + 0.16 * sin(i)) * speed);
      const y = -0.095 + (wake ? 0 : 4.905 * flight * (duration - flight) * speed);
      const z = 0.54 + (i * 0.174 % 0.57) + u * (wake ? 0.352 : 0.186);
      const width = (wake ? 0.117 : 0.017) * sin(pi * u) * speed;
      const dy = wake ? 0 : width * 1.46, dz = wake ? width * 0.241 : 0;
      pos.setXYZ(i * 4, x - width, y, z);
      pos.setXYZ(i * 4 + 1, x, y + dy, z + dz);
      pos.setXYZ(i * 4 + 2, x + width, y, z);
      pos.setXYZ(i * 4 + 3, x, y - dy, z - dz);
    }
    pos.needsUpdate = true;
  }
  function steward(row, view, time) {
    const v = view.stroll;
    if (!v || !Art.neighbor || Math.hypot(v.x + 21.1, v.z - 0.079) < 0.592) {
      if (row.hand) row.hand.visible = false;
      return;
    }
    // A dock worker on the adjacent fixed pier. Different colors identify
    // the assigned crew without placing a named resident in two locations.
    if (!row.hand) {
      const tint = W.plans[view.game.s.civic.wheel.active].color;
      row.hand = Art.neighbor(2, [
        Art.complexion(0xdba376), 0x633529, 0xad673a, 0x413445, 0xeac172, tint, 0x422318, 1.039, 0.981,
      ]);
      row.hand.position.set(Z - 0.079, 0.379, -21.1 - X);
      row.hand.rotation.y = 1.017;
      row.moving.add(row.hand);
    }
    const distance = Math.hypot(v.x + 21.1, v.z - 0.079);
    const look = Math.atan2(0.079 - v.z, v.x + 21.1);
    const nearby = Math.min(1, Math.max(0, (7.5 - distance) * 0.5));
    const wave = view.feedback && nearby * Math.max(0, cos(time * 0.823)) ** 4;
    row.hand.visible = true;
    row.hand.userData.stride(time, 0, 0, Math.max(-1, Math.min(1, (look - 1.017) * 1.91)), wave);
  }
  function make(s) {
    const w = s.civic.wheel;
    const live = new T.Group(), moving = new T.Group(), f = new Form();
    // A newly cast gear changes the bay and its faceplate. It does not
    // dismantle a tall gable that has already been paid for.
    const stage = Math.max(...w.levels), tint = W.plans[w.active].color;
    pier(f, stage);
    shutters(f, w, stage);
    const height = roof(f, stage, tint);
    // Two pairs of enamelled maker's marks show the four installed heads.
    // Each additional brass rivet means an upgrade to that specific tool.
    for (const [id, level] of w.levels.entries()) {
      const x = [-1.131, -0.768, 0.768, 1.131][id];
      f.box(iron, x, 1.817, 1.031, 0.142, 0.142, 0.033, 0, 0, pi / 4);
      f.box(level ? W.plans[id].color : bronze, x, 1.817, 1.054, 0.105, 0.105, 0.023, 0, 0, pi / 4);
      for (let j = 0; j < level; j++)
        f.rock(gold, x + 0.037 * (j - (level - 1) / 2), 1.817, 1.074, 0.029, 0.029, 0.018);
    }
    const tool = machine(f, moving, w.active, tint);
    const gauge = dial(f, moving, height, w, tint);
    const basket = hoist(f, moving, tint);
    const wheels = [];
    // A common tooth pitch fixes the axle spacing at .90 and .585 m.
    for (const [id, x, n, finish] of [[0, -0.575, 24, bronze], [1, 0.325, 16, trim], [2, 0.91, 10, verdigris]]) {
      const p = new Form();
      if (!id) wheel(p);
      f.rod(iron, x, 0.694, 0.403, 0.186, 0.563, 0.186, pi / 2);
      gear(p, n, 0.443, finish);
      wheels.push(mount(moving, p, ["水轮", "过桥轮", "卷扬轮"][id], x, 0.694, 0.829));
    }
    f.box(pitch, 0.39, 0.694, 0.267, 1.323, 0.212, 0.282);
    f.box(bronze, 0.982, 1.23, 0.734, 0.098, 0.989, 0.123);
    f.beam(iron, [0.909, 0.733, 0.916], [1.299, 1.602, 0.916], 0.037);
    f.beam(iron, [0.971, 0.688, 0.916], [1.357, 1.588, 0.916], 0.037);
    live.name = "西港水轮坊";
    live.position.set(X, 0, Z);
    live.rotation.y = pi / 2;
    live.add(Art.patina.bake(f, true), moving);
    const row = { live, moving, key: stamp(s), phase: 0.12, shaft: 0.12, drops: spray(moving), velocity: 0, time: null, tool, wheels, ...gauge, ...basket };
    pose(row, w);
    return row;
  }
  function pose(row, w) {
    const a = row.phase, [main, idler, pinion] = row.wheels;
    main.rotation.z = a;
    idler.rotation.z = pi / 16 - a * 24 / 16;
    pinion.rotation.z = a * 24 / 10;
    if (w.active === 2) row.tool.position.x = 0.277 * sin(row.shaft * 6);
    else row.tool.rotation.y = row.shaft * [1.26, 4.25, 0, -1.7][w.active];
    const count = W.boxes(w, w.active);
    const progress = W.full(w, w.active) ? 1 : (w.turns[w.active] % W.teeth) / W.teeth;
    row.needle.rotation.z = pi * (0.75 - 1.5 * progress);
    row.bank.setDrawRange(0, row.pitch * count);
    row.crate.position.y = 0.519 + progress * 0.832;
    row.rope.scale.y = 1.404 - row.crate.position.y;
  }
  const changed = (view) => (view.tidewheel?.key || "") !== stamp(view.game.s);
  function install(view) {
    if (!changed(view)) return;
    if (view.tidewheel) Art.release(view.tidewheel.live);
    view.tidewheel = view.game.s.civic.wheel ? make(view.game.s) : null;
    if (view.tidewheel) view.landscape.add(view.tidewheel.live);
  }
  function advance(view, t) {
    const row = view.tidewheel;
    if (!row) return;
    const s = view.game.s, w = s.civic.wheel, route = Frost.route(s);
    if (view.stroll && (view.stroll.x > -8 || Math.abs(view.stroll.z - Z) > 12)) {
      if (row.hand) row.hand.visible = false;
      row.time = null;
      return;
    }
    // Re-evaluate a shift only when its delivery, neighbors or workshop
    // changed. A camera frame must never request a fresh civic forecast.
    if (row.day !== s.civic.day || row.primary !== w.turns[w.active] ||
        row.secondary !== w.turns[w.mate] || view.planSignature !== row.plan) {
      row.day = s.civic.day;
      row.primary = w.turns[w.active];
      row.secondary = w.turns[w.mate];
      row.plan = view.planSignature;
      const shifts = W.drive(s, FrostCivic.roster(s));
      row.engaged = shifts.some((d) => d.rate);
      row.powered = shifts[0].rate > 0;
    }
    const dt = row.time == null ? 0 : Math.min(0.1, Math.max(0, t - row.time));
    row.time = t;
    const run = row.engaged && !s.paused && W.accepts(w, route);
    const speed = run ? w.mate >= 0 ? 0.411 : 0.528 : 0;
    if (view.feedback === 0) row.velocity = 0;
    else {
      row.velocity += (speed - row.velocity) * (1 - Math.exp(-dt * 3.1));
      row.phase += dt * row.velocity;
      if (row.powered) row.shaft += dt * row.velocity;
    }
    pose(row, w);
    if (view.stroll) splash(row);
    else row.drops.visible = false;
    steward(row, view, view.feedback ? t : 0);
  }
  function lookout(view) {
    if (!view.tidewheel) return null;
    const x = -18.11, z = -4.083;
    return ["西港水轮坊", x, z, Math.atan2(x - X - 0.68, z - Z), -0.054, 79];
  }
  function find(view, trySpot) {
    if (!view.tidewheel) return;
    // Both the shore dial and the charging hatch are reachable without
    // stepping off the pier. The line-of-sight test ends at the quay edge.
    trySpot({ x: -19.598, z: Z }, { wheel: true }, 3.54, -1.23, 0.381);
    trySpot({ x: -23.031, z: -0.335 }, { wheel: true }, 3.03, -0.678, 0.887);
  }
  function describe(view) {
    const s = view.game.s, w = s.civic.wheel;
    const id = w.active;
    const state = s.paused ? "小队休整" : W.full(w, id) ? "箱架已满" : (w.turns[id] % W.teeth) + " / 60 齿";
    return [W.plans[id].name + " · " + state, "共封 " + W.total(w) + " 箱　" +
      (w.aid < 0 ? "未派战场支援" : W.plans[w.aid].short + "待命"), "调轮"];
  }
  function mark(ctx, view) {
    ctx.save();
    ctx.translate(X, Z);
    ctx.fillStyle = "#241f1b";
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, tau);
    ctx.fill();
    ctx.strokeStyle = "#" + W.plans[view.game.s.civic.wheel.active].color.toString(16);
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, 1.05, 0, tau);
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(1.39 * sin(i * tau / 6), 1.39 * cos(i * tau / 6));
    }
    ctx.stroke();
    ctx.restore();
  }
  return { stamp, changed, install, advance, lookout, find, describe, mark, make };
})();
