"use strict";
// New floors of the original houses. Additions begin over the existing
// lintels, well clear of the eye-height walking and street visibility map.
// Everything is baked into the owner's materials except a single small
// metal rotor on a working machine. During a watch the shutters lock even that.
Art.upworks = (() => {
  const { pi, tau, tile, alloy, lit, Form } = Art;
  const sides = [-1, 1];
  const oak = tile(0, 0x985c37), pine = tile(0, 0xc38d5e), tie = tile(0, 0x6a4132);
  const brick = tile(2, 0xa15b3e), firebrick = tile(2, 0x67423a);
  const block = tile(2, 0x898182), pale = tile(4, 0xc4b298), chalk = tile(1, 0xe4ceaa);
  const black = alloy(0x343336), pewter = alloy(0x92918b), copper = alloy(0x995431);
  const patina = alloy(0x55817a), hot = lit(0xff9345), coals = lit(0xd45d28);
  const ordinary = [alloy(0xc9944c), alloy(0x805b39), black];
  const grades = [
    ["议事廊", "晚祷钟", "瞭海亭"],
    ["折叠风箱", "鼓风轮", "双筒高炉"],
    ["挑窗", "晾衣台", "花格暖房"],
    ["锯齿台", "带轮传动", "悬木吊架"],
    ["井架加高", "卷扬机", "双索井楼"],
    ["炼金铜釜", "冷凝塔", "测星仪"],
    ["盾墙", "射手廊", "烽火台"],
    ["报时铃", "尖拱钟廊", "侧面钟盘"],
    ["下粮斗", "高位谷仓", "麻袋吊架"],
    ["炉顶拱罩", "醒面架", "双火烟囱"],
    ["集市秤", "灯笼架", "行会门楼"],
    ["铜阀", "分水管", "调压水罐"],
    ["染槽", "经纱轮", "晾绸楼"],
    ["陶坯架", "封窑铁箍", "侧焰窑"],
    ["起重绞盘", "悬空货栈", "高架吊缆"],
  ];
  const caption = (type, grade) => grades[type]?.[grade - 2] ?? "";
  const lift = (level) => [0, 0, 0.535, 1.168, 2.027][level] || 0;
  const tin = (b) => Art.townKit.slate(Art.roofs[b.skin]);

  // Tapered flues, segmented working vessels and cut stone rims share a
  // short radial sweep, with genuine hollows in the necks and chimney pots.
  function band(f, m, x, y, z, r, h, n = 10) {
    f.turn(m, x, y, z, [[-h * 0.5, r * 0.84], [-h * 0.5, r], [h * 0.5, r], [h * 0.5, r * 0.84]], 1, n);
  }
  function funnel(f, x, y, z, scale, material, trim) {
    const r = scale;
    f.turn(material, x, y, z, [
      [0, r * 0.72], [r * 0.46, r * 0.84], [r * 0.52, r * 0.91], [r, r],
      [r, r * 0.767], [r * 0.19, r * 0.61],
    ], 1, 10);
    band(f, trim, x, y + r * 0.792, z, r * 1.036, r * 0.194);
    f.turn(black, x, y, z, [[r * 0.194, r * 0.687], [r * 0.193, 0.005]], 1, 10);
  }
  function bell(f, x, y, z, r, trim) {
    f.turn(trim, x, y, z, [
      [0, r * 0.83], [0, r], [r * 0.16, r * 0.97], [r * 0.36, r * 0.754],
      [r * 1.28, r * 0.591], [r * 1.443, r * 0.382], [r * 1.506, 0.004],
    ], 1, 10);
    band(f, copper, x, y + r * 0.932, z, r * 0.697, r * 0.187, 9);
    f.rock(black, x, y - 0.012, z, 0.61 * r, 0.736 * r, 0.61 * r);
    f.box(black, x, y + 1.572 * r, z, 0.126, 0.324, 0.123);
  }
  function lantern(f, x, y, z, r, glass, trim) {
    f.box(glass, x, y, z, r * 1.24, r * 2.08, r * 1.24, 0, pi / 4);
    f.tip(trim, x, y + r * 1.438, z, r * 2.53, r * 1.036, r * 2.53);
    f.box(black, x, y - r * 1.146, z, r * 1.71, r * 0.292, r * 1.71, 0, pi / 4);
    for (const s of sides) f.box(black, x + s * r * 0.834, y, z, 0.037, r * 2.172, 0.041);
    f.box(black, x, y, z + r * 0.881, 0.036, r * 2.072, 0.041);
    f.box(trim, x, y + r * 0.424, z, r * 1.323, 0.037, r * 1.323, 0, pi / 4);
  }
  function canopy(f, roof, x, y, z, half, rise, depth, trim) {
    const pitch = Math.atan2(rise, half), length = Math.hypot(half, rise);
    for (const s of sides) {
      f.box(roof, x + s * half * 0.5, y + rise * 0.5, z, length + 0.091, 0.143, depth, 0, 0, -s * pitch);
      f.beam(trim, [x, y + rise, z + depth * 0.5], [x + s * half, y, z + depth * 0.5], 0.096);
      f.box(tie, x + s * half, y, z, 0.123, 0.201, depth + 0.064);
    }
    f.box(trim, x, y + rise + 0.088, z, 0.121, 0.119, depth + 0.125);
    f.face(tie, [[x - half, y, z + depth * 0.499], [x + half, y, z + depth * 0.499],
      [x, y + rise, z + depth * 0.499]]);
  }
  // A shelf fixed to either long wall with knee braces, iron runners and
  // cross-grain joists. Ends are anchored in the upper floor beam.
  function balcony(f, side, w, y, z, depth, out, brace = 0.451) {
    const center = side * (w + out * 0.47);
    f.box(tie, center, y, z, out + 0.273, 0.159, depth);
    f.box(oak, center, y + 0.086, z, out + 0.29, 0.084, depth + 0.036);
    f.box(black, side * (w + out + 0.108), y - 0.021, z, 0.054, 0.071, depth + 0.027);
    for (const s of sides) {
      const end = z + s * depth * 0.394;
      f.beam(oak, [side * w, y - brace, end], [side * (w + out), y - 0.085, end], 0.114, 0.158);
      f.box(black, side * (w + out - 0.036), y, end, 0.079, 0.257, 0.187);
    }
  }
  // The axle always points along local Z. A bearing on a side wall turns
  // the whole rotor first. Art.automata can then pose it like a mill vane.
  function wheel(f, x, y, z, r, side, trim, hub, spokes = 8) {
    const turning = !f.shuttered && !f.group.userData.turns;
    const disk = turning ? new Form() : f;
    const local = (u, v, d) => turning ? [u, v, d] :
      side ? [x + side * d, y + v, z - side * u] : [x + u, y + v, z + d];
    const rotate = !turning && side ? side * pi / 2 : 0;
    disk.hoop(trim, ...local(0, 0, 0), r, r * 0.126, 0, rotate, 0, 14);
    disk.hoop(black, ...local(0, 0, -0.05), r * 0.812, r * 0.043, 0, rotate, 0, 12);
    for (let i = 0; i < spokes; i++) {
      const a = (tau * i) / spokes;
      disk.beam(i % 2 ? trim : hub, local(0, 0, 0), local(r * Math.cos(a), r * Math.sin(a), 0), 0.061);
    }
    disk.rock(hub, ...local(0, 0, 0.025), r * 0.452, r * 0.452, r * 0.466);
    disk.rock(trim, ...local(r * 0.436, r * 0.012, 0.037), r * 0.245, r * 0.245, r * 0.159);
    if (!turning) return;
    const rotor = disk.bake();
    rotor.position.set(x, y, z);
    rotor.rotation.set(0, side * pi / 2, 0.633);
    f.group.userData.turns = rotor;
    f.group.add(rotor);
  }
  function signal(f, x, y, z, roof, trim, glass) {
    f.turn(block, x, y, z, [[-0.61, 0.523], [0.05, 0.523], [0.121, 0.621],
      [0.202, 0.595], [0.226, 0.457]], 1, 8);
    f.turn(glass, x, y, z, [[0.169, 0.409], [0.925, 0.415]], 1, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      f.box(tie, x + 0.438 * Math.sin(a), y + 0.584, z + 0.438 * Math.cos(a), 0.087, 0.801, 0.091, 0, a);
    }
    band(f, trim, x, y + 0.935, z, 0.561, 0.162, 8);
    f.turn(roof, x, y, z, [[1.009, 0.716], [1.108, 0.638], [1.465, 0.295], [2.077, 0.026]], 1, 8);
    f.rock(trim, x, y + 2.091, z, 0.179, 0.271, 0.179);
  }

  function council(f, b, h, roof, trim, glass) {
    const sill = h - 0.99;
    for (const s of sides) {
      const x = 1.663 * s;
      f.box(pale, x, sill, 2.246, 0.864, 0.123, 0.692);
      f.box(tie, x, sill + 0.406, 2.258, 0.717, 0.698, 0.497);
      f.box(glass, x, sill + 0.431, 2.512, 0.59, 0.601, 0.031);
      f.box(black, x, sill + 0.43, 2.531, 0.044, 0.668, 0.04);
      canopy(f, roof, x, sill + 0.804, 2.291, 0.498, 0.462, 0.861, trim);
      f.beam(oak, [x, sill - 0.494, 2.065], [x, sill - 0.037, 2.44], 0.153);
    }
    if (b.level >= 3) {
      // Side belfry leaves the town arms clear, including a stepped gable.
      const x = 2.678, y = h - 1.113, z = 1.117;
      f.box(oak, x - 0.161, y - 0.192, z, 1.019, 0.122, 1.423);
      for (const s of sides) {
        f.beam(black, [2.259, y - 0.691, z + s * 0.551], [2.986, y - 0.192, z + s * 0.551], 0.121);
        f.box(oak, 2.903, y + 0.284, z + s * 0.56, 0.119, 1.113, 0.128);
        f.box(oak, 2.657, y + 0.838, z + s * 0.56, 0.957, 0.147, 0.197);
      }
      bell(f, x, y - 0.014, z, 0.464, trim);
      f.box(oak, x, y + 0.817, z, 0.189, 0.156, 1.272);
      f.box(roof, x, y + 0.986, z, 1.046, 0.102, 1.457, 0, 0, -0.154);
      f.box(trim, x + 0.481, y + 0.928, z, 0.083, 0.143, 1.493);
    }
    if (b.level === 4) signal(f, 0, h + (f.roofline > 1 ? 2.898 : 2.594), -1.418, roof, trim, glass);
  }
  function forge(f, b, h, trim) {
    const x = f.shuttered ? 1.429 : 1.629, z = f.shuttered ? 1.939 : 2.408;
    f.box(tie, x, 2.562, z, 1.223, 0.166, 0.713);
    for (let i = 0; i < 5; i++) {
      const dx = x + 0.263 - i * 0.037;
      f.box(i % 2 ? firebrick : copper, dx, 2.694 + i * 0.106, z,
        0.996 + 0.041 * i, 0.119, i % 2 ? 0.598 : 0.697, 0, 0, i * 0.029);
    }
    f.box(oak, x + 0.097, 3.155, z, 1.367, 0.117, 0.771, 0, 0, 0.147);
    f.beam(black, [x + 0.344, 2.47, z + 0.357], [x + 0.587, 3.284, z + 0.39], 0.061);
    f.sweep(copper, [[x - 0.219, 2.878, z, 0.181], [x - 0.385, 2.862, z, 0.116],
      [x - 0.429, 2.828, 1.876, 0.104], [x - 0.415, 2.41, 1.838, 0.122]], 7);
    if (b.level >= 3) {
      const y = h + 0.079;
      balcony(f, 1, 2.184, y - 0.514, 0.527, 1.022, 0.53);
      f.beam(black, [1.918, y, 0.555], [2.904, y, 0.555], 0.199);
      wheel(f, 2.908, y, 0.555, 0.684, 1, trim, pewter, 9);
      f.beam(copper, [2.755, y - 0.211, 0.526], [x + 0.53, 3.16, z + 0.288], 0.113);
    }
    if (b.level === 4) {
      const x2 = 2.042;
      for (const s of sides) {
        const z2 = -0.817 + s * 0.467;
        const peak = h + (s < 0 ? 3.186 : 2.703);
        f.turn(firebrick, x2, 0, z2, [[h - 1.492, 0.415], [h - 0.018, 0.447],
          [h + 0.67, 0.323], [peak - 0.18, 0.302]], 1, 10);
        for (const y of [h - 0.05, h + 0.737, peak - 0.248]) band(f, black, x2, y, z2, y < h ? 0.483 : 0.353, 0.116, 10);
        funnel(f, x2, peak - 0.22, z2, 0.451, copper, trim);
      }
      balcony(f, 1, 2.104, h - 1.191, -0.811, 1.914, 0.494);
    }
  }
  function home(f, b, h, roof, trim, glass) {
    const x = 0, y = h - 0.869;
    f.box(oak, x, y, 2.089, 1.022, 0.12, 0.883);
    f.box(tie, x, y + 0.31, 2.073, 0.931, 0.568, 0.74);
    f.box(glass, x, y + 0.344, 2.448, 0.774, 0.417, 0.038);
    for (const dx of [-0.279, 0, 0.279]) f.box(black, dx, y + 0.345, 2.481, 0.04, 0.46, 0.054);
    canopy(f, roof, 0, y + 0.618, 2.133, 0.612, 0.419, 0.973, trim);
    if (b.level >= 3) {
      balcony(f, 1, 2.047, 3.013, 0.396, 1.851, 0.691);
      for (const t of [-2, -1, 0, 1, 2])
        f.box(pine, 2.711, 3.299, 0.396 + t * 0.414, 0.071, 0.554, 0.098);
      f.box(oak, 2.711, 3.595, 0.396, 0.11, 0.114, 1.895);
      for (const s of sides) {
        f.box(s > 0 ? chalk : tile(1, 0x9a5145), 2.801, 3.37, 0.393 + 0.402 * s,
          0.079, 0.506, 0.501, 0, 0, 0.106);
      }
    }
    if (b.level === 4) {
      f.box(tie, 2.331, h - 0.247, 0.397, 0.77, 1.069, 1.771);
      f.box(glass, 2.725, h - 0.286, 0.397, 0.038, 0.854, 1.537);
      for (let j = -2; j <= 2; j++)
        f.box(oak, 2.787, h - 0.306, 0.397 + j * 0.368, 0.064, 0.973, 0.066);
      for (const s of sides) f.box(trim, 2.792, h - 0.267, 0.397, 0.049, 0.057, 1.781, s * 0.451);
      f.box(roof, 2.365, h + 0.357, 0.397, 1.311, 0.206, 2.079, 0, 0, -0.455);
      f.box(trim, 2.961, h + 0.096, 0.397, 0.116, 0.152, 2.141);
    }
  }

  function saw(f, b, h, trim) {
    const x = f.shuttered ? 1.231 : 1.43, z = f.shuttered ? 2.113 : 2.572;
    for (const s of sides) {
      f.box(oak, x + s * 0.657, 2.625, z - 0.398, 0.186, 0.397, 1.064);
      f.box(black, x + s * 0.661, 2.661, z - 0.039, 0.211, 0.423, 0.099);
    }
    f.box(tie, x, 2.522, z + 0.165, 1.797, 0.128, 0.17);
    f.box(pewter, x, 2.818, z + 0.112, 1.774, 0.131, 0.099);
    for (let i = -4; i < 5; i++)
      f.tip(pewter, x + 0.182 * i, 2.969, z + 0.111, 0.217, 0.213, 0.112, 0, pi / 4);
    if (b.level >= 3) {
      const y = h + 0.067;
      f.box(oak, x, y, z - 0.378, 0.227, 0.217, 1.16);
      wheel(f, x, y, z + 0.167, 0.572, 0, trim, black);
      for (const s of sides) {
        f.beam(black, [x + s * 0.578, y, z + 0.188], [x + s * 0.63, 2.47, z + 0.205], 0.066);
        f.beam(oak, [x + s * 0.809, y - 0.572, 1.79], [x, y, z], 0.145);
      }
    }
    if (b.level === 4) {
      // Two straps hoist a bundle of rough-cut logs to the crosscut saw.
      const y = h + 0.898;
      for (const s of sides) {
        const d = 0.109 + 0.72 * s;
        f.beam(tie, [1.853, h - 0.487, d], [2.739, y, d], 0.179);
        f.box(oak, 2.147, y, d, 1.837, 0.143, 0.192);
        f.box(trim, 2.749, y - 1.059, d, 0.055, 2.067, 0.053);
        f.hoop(black, 2.72, h - 0.672, d, 0.371, 0.062, 0, 0, 0, 11);
      }
      f.box(tie, 2.774, y + 0.116, 0.107, 0.158, 0.196, 2.441);
      for (const [dx, dy] of [[-0.188, 0], [0.187, 0], [0, 0.332]]) {
        const xx = 2.715 + dx, yy = h - 0.806 + dy;
        f.sweep(tie, [[xx, yy, -1.039, 0.197], [xx, yy, 1.372, 0.199]], 8);
        f.sweep(pine, [[xx, yy, 1.371, 0.168], [xx, yy, 1.372, 0.001]], 8);
      }
    }
  }
  function mine(f, b, h, trim, glass) {
    const x = -1.28, y = 5.876 + lift(b.level);
    for (const s of sides) {
      const a = x + s * 0.219;
      f.beam(oak, [a, 5.608, 0.317], [a, y, 0.317], 0.203);
      f.beam(oak, [a, 5.526, 0.371], [x, y, s > 0 ? 2.103 : -1], 0.159);
      f.box(black, x, y, s > 0 ? 2.847 : -1.147, 0.368, 0.382, 0.119);
    }
    f.box(black, x, y - 0.079, 0.316, 0.765, 0.275, 0.328);
    f.beam(trim, [x, y + 0.247, 0.265], [x, y + 0.306, 3.097], 0.032);
    f.box(tie, x, y + 0.113, 0.265, 0.109, 0.421, 0.145);
    if (b.level >= 3) {
      // Keep the old company colours visible and the gearbox clear of
      // the cloth. Its full weight rests on the two headframe posts.
      const key = h + 1.341;
      f.box(tie, x, key, 1.951, 0.394, 0.248, 1.264);
      for (const s of sides) f.beam(oak, [x + s * 0.612, key - 0.157, 1.368], [x, key, 2.491], 0.152);
      f.sweep(copper, [[x, key, 2.223, 0.437], [x, key, 2.617, 0.432]], 10);
      f.beam(black, [x, key + 0.159, 2.539], [x, y - 0.316, 3.076], 0.056);
      wheel(f, x, key, 2.676, 0.523, 0, trim, pewter);
    }
    if (b.level === 4) {
      const a = x + 0.481;
      f.box(oak, a, y, 0.956, 0.207, 0.237, 4.409);
      f.hoop(trim, a, y + 0.03, 2.973, 0.229, 0.049, 0, pi / 2, 0, 13);
      f.box(tie, x + 0.228, y + 0.102, 2.742, 0.899, 0.252, 0.138);
      f.beam(black, [a, y + 0.043, 3.177], [x, h + 1.342, 3.329], 0.035);
      for (const s of sides) {
        f.beam(tie, [x + s * 0.713, h + 1.274, 0.951], [x + 0.228, y + 0.496, 0.363], 0.217);
        f.beam(black, [x + 0.228, y + 0.455, 0.328], [x + 0.228, y + 0.233, s > 0 ? 2.753 : -1.118], 0.052);
      }
      f.box(black, a, y - 0.29, 2.571, 0.043, 0.618, 0.058);
      lantern(f, a, y - 0.738, 2.571, 0.187, glass, trim);
    }
  }


  function alembic(f, b, h, trim) {
    const y = h - 2.488, z = 1.941;
    // Copper still and receiver under the stone course of the great lens.
    f.box(tie, 0, y - 0.421, z, 1.193, 0.116, 1.072);
    f.turn(copper, 0, y, z, [[-0.373, 0.274], [-0.276, 0.439], [-0.055, 0.5],
      [0.142, 0.442], [0.337, 0.146], [0.479, 0.091]], 1, 12);
    band(f, trim, 0, y - 0.017, z, 0.513, 0.123);
    f.sweep(patina, [[0, y + 0.381, z, 0.101], [0, y + 0.524, z, 0.109],
      [0.207, y + 0.536, z, 0.096], [1.2, y - 0.211, z, 0.067], [1.2, y - 0.378, 1.414, 0.075]], 7);
    for (const s of sides)
      f.beam(black, [s * 0.477, y - 0.431, z + 0.391], [s * 0.68, y + 0.592, 1.587], 0.071);
    if (b.level >= 3) {
      const x = 2.008;
      balcony(f, 1, 1.569, y - 0.385, 0, 1.303, 0.961);
      f.turn(patina, x, y, 0, [[-0.395, 0.396], [0.171, 0.464], [0.386, 0.322],
        [1.46, 0.318], [1.551, 0.412], [1.712, 0.333], [1.906, 0.171]], 1, 10);
      f.sweep(copper, [[1.495, y + 2.187, 0, 0.128], [1.887, y + 2.187, 0, 0.129],
        [x, y + 2.031, 0, 0.128], [x, y + 1.735, 0, 0.183]], 8);
      for (const t of [0.482, 0.798, 1.114, 1.43])
        band(f, t === 1.43 ? trim : copper, x, y + t, 0, 0.401, 0.117, 9);
      f.sweep(copper, [[1.181, y - 0.221, 1.793, 0.062], [2.031, y + 0.231, 1.796, 0.068],
        [2.253, y + 0.236, 0.321, 0.069]], 6);
    }
    if (b.level === 4) {
      const x = 2.073;
      balcony(f, 1, 1.596, h + 0.091, 0, 1.573, 0.941);
      f.turn(block, x, h + 0.21, 0, [[0, 0.361], [0.22, 0.19], [0.316, 0.213]], 1, 8);
      for (let j = 0; j < 3; j++) f.hoop(j === 0 ? patina : trim, x, h + 1.126, 0,
        0.672 - 0.066 * j, j ? 0.046 : 0.073, 0.396 * j, pi * j / 3, 0, 16);
      f.beam(copper, [x + 0.38, h + 0.41, 0.233], [x - 0.38, h + 1.842, -0.233], 0.049);
      f.rock(hot, x, h + 1.126, 0, 0.446, 0.434, 0.422);
    }
  }
  function watch(f, b, h, trim) {
    // The shield rack faces out along the street. The squad's real arms
    // and four duty slots keep the front face of the hall to themselves.
    f.box(oak, 2.216, 2.914, 0.156, 0.303, 0.182, 2.075);
    for (const j of [-1, 0, 1]) {
      const z = 0.144 + j * 0.651;
      const v = (d, y, x = 0) => [2.405 + x, 2.875 + y, z - d];
      const edge = [[0, -0.5], [0.249, -0.215], [0.299, 0.316], [0, 0.419],
        [-0.299, 0.316], [-0.249, -0.215]];
      edge.forEach(([a, p], i) => {
        const [c, q] = edge[(i + 1) % edge.length];
        f.face(j ? tile(1, 0x992e26) : patina, [v(0, 0, 0.109), v(a, p), v(c, q)]);
        f.face(trim, [v(a, p), v(a * 1.166, p * 1.163, -0.019), v(c * 1.166, q * 1.163, -0.019), v(c, q)]);
      });
      f.rock(pewter, ...v(0, 0, 0.098), 0.152, 0.196, 0.194);
    }
    if (b.level >= 3) {
      const y = h - 0.073;
      balcony(f, 1, 2.017, y, 0.137, 2.524, 0.893);
      f.box(block, 2.825, y + 0.326, 0.137, 0.293, 0.446, 2.48);
      for (let j = -2; j <= 2; j++) {
        const z = 0.137 + 0.541 * j;
        f.box(block, 2.819, y + 0.673, z, 0.308, 0.351, 0.301);
        f.box(pale, 2.819, y + 0.817, z, 0.321, 0.107, 0.327);
      }
      for (const s of sides) f.box(block, 2.436, y + 0.35, 0.151 + 1.102 * s, 0.811, 0.515, 0.274);
    }
    if (b.level === 4) {
      const x = 2.433, z = 0.777, y = h + 1.421;
      for (const s of sides) {
        f.beam(tie, [x, h, z + s * 0.374], [x, y, z - s * 0.277], 0.169);
        f.beam(black, [x - 0.271, h, z], [x + 0.108, y, z + s * 0.212], 0.107);
      }
      f.turn(black, x, y, z, [[-0.148, 0.208], [0.047, 0.465], [0.316, 0.544]], 1, 10);
      band(f, trim, x, y + 0.291, z, 0.583, 0.129, 10);
      for (let i = 0; i < 8; i++) {
        const a = i * pi / 4, ca = Math.cos(a), sa = Math.sin(a);
        const dx = x + ca * 0.5, dz = z + sa * 0.5;
        f.beam(black, [x + ca * 0.416, y + 0.182, z + sa * 0.416], [dx, y + 0.717, dz], 0.062);
        f.rock(i % 2 ? coals : firebrick, x + ca * 0.32, y + 0.342, z + sa * 0.32, 0.239, 0.196, 0.224);
        f.rock(black, dx, y + 0.731, dz, 0.117, 0.179, 0.13);
      }
      band(f, black, x, y + 0.584, z, 0.518, 0.084, 8);
      for (let i = 0; i < 5; i++) {
        const dx = (i - 2) * 0.107, dz = Math.sin(i * 4.04) * 0.165;
        const u = y + [0.731, 0.91, 1.139, 0.692, 0.843][i];
        f.sweep(i % 2 ? coals : hot, [[x + dx, y + 0.151, z + dz, 0.152],
          [x + dx + 0.034, u - 0.34, z + dz, 0.153], [x + dx - 0.092, u - 0.154, z + dz * 0.629, 0.069],
          [x + dx - 0.094 + Math.sin(i * 2.91) * 0.089, u, z + dz - 0.053, 0.006]], 6);
      }
    }
  }


  function tower(f, b, h, trim, glass) {
    const y = h - 2.712;
    f.box(oak, 0, y + 0.661, 1.944, 1.418, 0.168, 1.066);
    for (const s of sides) f.beam(tie, [s * 0.553, y - 0.376, 1.496], [s * 0.553, y + 0.646, 2.271], 0.132);
    bell(f, 0, y - 0.134, 2.079, 0.464, trim);
    if (b.level >= 3) {
      f.box(pale, 0, 2.957, 1.714, 2.549, 0.173, 0.433);
      for (const s of sides) {
        const x = 0.866 * s;
        f.box(block, x, y - 0.039, 1.671, 0.599, 1.636, 0.282);
        f.box(glass, x, y - 0.173, 1.82, 0.39, 0.869, 0.044);
        f.box(black, x, y - 0.173, 1.868, 0.053, 0.876, 0.046);
        for (const k of sides) {
          f.face(glass, [[x, y + 0.256, 1.831], [x + k * 0.193, y + 0.256, 1.831], [x, y + 0.583, 1.831]]);
          f.beam(pale, [x + k * 0.207, y + 0.25, 1.871], [x, y + 0.628, 1.871], 0.087);
        }
        f.box(pale, x, y - 0.635, 1.818, 0.539, 0.097, 0.251);
        f.beam(trim, [s * 0.736, y + 0.167, 2.391], [0, y + 0.905, 2.399], 0.071);
      }
    }
    if (b.level === 4) {
      const x = 1.751, yc = h - 0.893;
      f.rod(black, x, yc, 0, 1.729, 0.241, 1.756, 0, 0, -pi / 2);
      f.hoop(trim, x + 0.094, yc, 0, 0.828, 0.081, 0, pi / 2, 0, 18);
      for (let i = 0; i < 12; i++) {
        const a = pi * i / 6, p = (r) => [x + 0.111, yc + r * Math.cos(a), -r * Math.sin(a)];
        f.beam(i % 3 ? pale : glass, p(0.73), p(i % 3 ? 0.611 : 0.528), i % 3 ? 0.056 : 0.099);
      }
      f.beam(trim, [1.913, yc, 0], [1.913, yc + 0.304, 0.437], 0.072);
      f.beam(trim, [1.923, yc, 0], [1.923, yc + 0.587, -0.217], 0.04);
      f.rock(copper, 1.993, yc, 0, 0.144, 0.179, 0.179);
    }
  }


  function grist(f, b, roof, trim) {
    const x = 1.897, z = -0.496;
    f.box(tie, 1.554, 3.202, z, 1.318, 0.179, 1.198);
    for (const s of sides)
      f.beam(oak, [1.149, 2.462, z + s * 0.431], [2.04, 3.207, z + s * 0.431], 0.144);
    f.turn(oak, x, 0, z, [[2.416, 0.137], [2.597, 0.136], [3.147, 0.521], [3.497, 0.523],
      [3.497, 0.414], [3.112, 0.404], [2.573, 0.056]], 1, 10);
    band(f, black, x, 2.492, z, 0.18, 0.133, 8);
    band(f, trim, x, 3.393, z, 0.565, 0.16, 10);
    if (b.level >= 3) {
      f.turn(pine, x, 0, z, [[3.455, 0.503], [4.531, 0.514]], 1, 10);
      for (let i = 0; i < 10; i++) {
        const a = i * pi / 5;
        f.box(oak, x + 0.491 * Math.sin(a), 3.852, z + 0.491 * Math.cos(a), 0.077, 1.219, 0.094, 0, a);
      }
      for (const y of [3.833, 4.274]) band(f, black, x, y, z, 0.572, 0.083, 10);
      f.turn(roof, x, 4.407, z, [[0, 0.686], [0.107, 0.687], [0.675, 0.056]], 1, 10);
      f.rock(trim, x, 5.108, z, 0.151, 0.169, 0.151);
    }
    if (b.level === 4) {
      const t = 5.714, a = 2.941;
      f.box(tie, 1.546, t, z, 3.15, 0.182, 0.196);
      f.beam(oak, [1.318, 4.429, z], [2.583, t, z], 0.158);
      f.box(pine, a, 4.983, z, 0.052, 1.464, 0.056);
      f.hoop(trim, a, t, z, 0.222, 0.052, 0, 0, 0, 12);
      f.turn(chalk, a, 3.509, z, [[0.019, 0.006], [0.04, 0.229], [0.133, 0.276], [0.524, 0.26],
        [0.753, 0.085], [0.881, 0.147], [0.955, 0.006]], 1, 9);
      for (const y of [3.717, 3.809]) band(f, tile(1, 0x8e473a), a, y, z, 0.287, 0.063, 9);
      band(f, tie, a, 4.264, z, 0.125, 0.074, 9);
    }
  }
  function bakery(f, b, h, trim) {
    const x = 1.263, z = f.shuttered ? 2.118 : 2.375;
    for (let j = -4; j <= 4; j++) {
      const a = (pi * j) / 10;
      f.box(j ? brick : pale, x + 0.699 * Math.sin(a), 2.349 + 0.699 * Math.cos(a), z,
        j ? 0.217 : 0.241, j ? 0.268 : 0.389, 0.632, 0, 0, -a);
    }
    for (const s of sides)
      f.box(tie, x + s * 0.644, 2.432, z - 0.079, 0.318, 0.184, 1.083);
    if (b.level >= 3) {
      balcony(f, 1, 2.017, 2.972, 0.219, 1.721, 0.619);
      for (const s of sides)
        f.box(oak, 2.699, 3.513, 0.218 + s * 0.811, 0.089, 1.169, 0.122);
      for (let i = 0; i < 2; i++) {
        const y = 3.206 + i * 0.367;
        f.box(oak, 2.336, y + 0.232, 0.221, 0.839, 0.083, 1.696);
        for (let j = -1; j <= 1; j++) {
          const a = 0.221 + j * 0.527;
          f.rock(i ? chalk : tile(1, 0xe4a057), 2.434, y, a, 0.504, 0.237, 0.436);
          f.beam(i ? pine : tie, [2.529, y + 0.054, a - 0.155], [2.669, y + 0.019, a + 0.056], 0.036);
        }
      }
      f.box(pine, 2.325, 4.063, 0.214, 1.069, 0.178, 1.907, 0, 0, -0.301);
    }
    if (b.level === 4) {
      const t = h + 2.696;
      for (const s of sides) {
        const a = 2.141, d = -0.778 + s * 0.388;
        f.box(brick, a, h + 0.436, d, 0.474, 3.569, 0.438);
        for (const y of [h - 1.183, h + 0.497, h + 1.661, t - 0.566])
          f.box(pale, a, y, d, 0.547, 0.116, 0.523);
        funnel(f, a, t - 0.566, d, 0.312, copper, trim);
      }
      f.box(tie, 2.104, h - 1.304, -0.778, 0.817, 0.184, 1.672);
    }
  }


  function market(f, b, h, roof, trim, glass) {
    const y = h + 0.438, z = f.shuttered ? 1.881 : 2.457;
    f.box(oak, 0, y, z, 1.295, 0.107, 0.119);
    f.rock(trim, 0, y, z, 0.219, 0.257, 0.207);
    for (const s of sides) {
      f.beam(tie, [s * 0.622, y, z], [s * 1.811, h - 0.111, 0.782], 0.083);
      const a = s * 0.519;
      for (const k of sides)
        f.beam(trim, [a, y, z], [a + k * 0.225, y - 0.442, z], 0.034);
      f.turn(trim, a, y, z, [[-0.58, 0.004], [-0.516, 0.189], [-0.428, 0.262],
        [-0.428, 0.223], [-0.537, 0.025]], 1, 8);
    }
    if (b.level >= 3) {
      for (const s of sides) {
        f.beam(tie, [s * 2.119, h - 0.163, 0.781], [s * 2.119, y + 0.874, z], 0.111);
        f.beam(trim, [s * 2.119, y + 0.717, z], [s * 0.615, y + 0.421, z], 0.039);
        f.beam(trim, [s * 0.615, y + 0.421, z], [0, y + 0.412, z], 0.038);
        f.box(black, s * 1.691, y + 0.513, z, 0.042, 0.279, 0.044);
        lantern(f, s * 1.691, y + 0.154, z, 0.231, glass, trim);
      }
      f.box(black, 0, y + 0.224, z, 0.072, 0.458, 0.064);
    }
    if (b.level === 4) {
      f.box(oak, 0, y + 0.666, z - 0.077, 2.433, 0.188, 0.332);
      for (const s of sides) {
        f.beam(tie, [s * 0.996, h - 0.326, 0.776], [s * 0.996, y + 0.641, z], 0.161);
        f.box(trim, s * 0.996, y + 0.681, z, 0.249, 0.247, 0.361);
      }
      canopy(f, roof, 0, y + 0.78, z - 0.383, 1.241, 0.876, 1.329, trim);
      if (f.arms) f.shield(0, y + 1.099, z + 0.389, 0.426);
      else {
        f.hoop(trim, 0, y + 1.096, z + 0.341, 0.292, 0.039, 0, 0, 0, 12);
        f.rock(patina, 0, y + 1.095, z + 0.339, 0.526, 0.529, 0.148);
        f.box(trim, 0, y + 1.095, z + 0.431, 0.221, 0.221, 0.084, 0, 0, pi / 4);
      }
    } else if (f.arms) {
      f.box(black, 0, y + 0.329, z, 0.111, 0.706, 0.117);
      f.shield(0, y + 0.627, z + 0.101, 0.481);
    }
  }
  function water(f, b, h, roof, trim) {
    const x = 1.387, y = h - 1.183;
    f.box(tie, x, y, 0.179, 0.784, 0.471, 0.466);
    f.rod(copper, x, y, 0.445, 0.369, 0.561, 0.368, pi / 2);
    wheel(f, x, y, 0.763, 0.59, 0, trim, copper);
    if (b.level >= 3) {
      f.sweep(copper, [[1.34, h + 0.272, 0.074, 0.173], [1.816, h + 0.272, 0.076, 0.188],
        [1.843, h + 0.104, 0.091, 0.153], [1.843, y - 1.168, 0.111, 0.146],
        [1.715, y - 1.272, 0.109, 0.183], [0.984, y - 1.272, 0.08, 0.193]], 9);
      f.sweep(patina, [[1.762, y, 0.122, 0.251], [1.72, y, -1.618, 0.207],
        [1.558, y, -1.713, 0.234], [1.093, y, -1.713, 0.245]], 9);
      for (const u of [-1.117, 0, 0.681, 1.157]) band(f, trim, 1.847, y + u, 0.112, 0.228, 0.121, 8);
    }
    if (b.level === 4) {
      const a = 2.009, z = -0.809;
      f.turn(patina, a, y, z, [[0, 0.121], [0.135, 0.388], [0.221, 0.462], [1.817, 0.493],
        [1.974, 0.406], [2.108, 0.175]], 1, 12);
      for (const d of [0.236, 1.003, 1.805]) band(f, trim, a, y + d, z, 0.523, 0.116, 10);
      for (const s of sides) {
        f.box(black, a + 0.242 * s, y + 0.999, z + 0.418, 0.041, 1.898, 0.081);
        f.box(black, a + 0.419, y + 0.999, z + 0.238 * s, 0.081, 1.898, 0.043);
      }
      f.box(black, a, y + 1.104, z + 0.472, 0.201, 1.433, 0.081);
      f.box(lit(0xffc17a), a, y + 1.105, z + 0.516, 0.091, 1.338, 0.028);
      for (let j = 0; j < 5; j++)
        f.box(pewter, a - 0.047, y + 0.517 + j * 0.286, z + 0.547, 0.107, 0.038, 0.027);
      f.turn(roof, a, y + 1.935, z, [[0, 0.629], [0.117, 0.629], [0.592, 0.046]], 1, 10);
      f.rock(trim, a, y + 2.544, z, 0.177, 0.261, 0.177);
      f.beam(black, [1.11, y - 0.693, -1.749], [a, y + 0.285, z], 0.145);
    }
  }


  function cloth(f, b, h, trim) {
    const x = 2.439, z = 0.226;
    balcony(f, 1, 2.026, 2.807, z, 1.783, 0.787, 0.357);
    for (const s of sides) {
      const p = z + s * 0.397;
      f.turn(oak, x, 2.886, p, [[0, 0.262], [0.451, 0.363], [0.451, 0.303], [0.354, 0.26]], 1, 9);
      band(f, black, x, 3.263, p, 0.381, 0.084, 8);
      f.turn(s < 0 ? tile(1, 0x89323d) : patina, x, 3.259, p, [[0, 0.29], [0.004, 0.004]], 1, 9);
      f.beam(pine, [x, 3.27, p], [x + 0.326, 3.635, p + s * 0.226], 0.046);
    }
    if (b.level >= 3) {
      f.beam(tie, [1.912, h + 0.136, z], [2.833, h + 0.136, z], 0.237);
      wheel(f, 2.833, h + 0.139, z, 0.617, 1, trim, copper);
      for (const s of sides)
        f.beam(chalk, [2.896, h + 0.043, z + s * 0.582], [x, 3.226, z + s * 0.301], 0.037);
    }
    if (b.level === 4) {
      // A row of newly dyed bolts drying above the stepped eaves.
      const y = h + 1.613;
      for (const s of sides) {
        f.beam(oak, [1.831, h - 0.064, z + s * 1.243], [2.579, y, z + s * 1.243], 0.128);
        f.beam(pine, [1.447, h + 0.651, z + s * 1.243], [2.508, y, z + s * 1.243], 0.083);
      }
      f.box(oak, 2.543, y, z, 0.139, 0.154, 2.954);
      const paints = [0x96563e, 0x3f6766, 0xcaa372, 0x7e3453, 0x416381];
      for (let i = 0; i < 5; i++) {
        const p = z - 0.929 + i * 0.459;
        const dye = Art.townKit.canvas(paints[(i + b.skin) % paints.length]);
        const bottom = y - 0.771 + 0.173 * Math.sin(4.81 * i);
        for (let k = 0; k < 3; k++) {
          const edge = (u, v) => [2.636 + 0.039 * Math.sin(4.31 * u + i) + v * 0.046,
            v ? bottom + Math.cos(4.71 * u + i) * 0.025 : y + 0.039, p + 0.132 * u - 0.198];
          const strip = [edge(k, 0), edge(k, 1), edge(k + 1, 1), edge(k + 1, 0)];
          f.face(dye, strip);
          f.beam(chalk, edge(k, 1), edge(k + 1, 1), 0.034);
        }
      }
    }
  }
  function kiln(f, b, h, trim) {
    const x = -1.47, z = f.shuttered ? 1.913 : 2.196;
    f.box(tie, x, 2.589, z, 1.711, 0.141, 0.897);
    for (const s of sides) f.box(black, x + 0.694 * s, 2.527, z - 0.044, 0.106, 0.149, 1.156);
    for (let i = -1; i <= 1; i++) {
      const a = x + i * 0.491;
      f.turn(i ? brick : chalk, a, 2.647, z, [[0, 0.093], [0.171, 0.206],
        [0.357, 0.189], [0.498, 0.084], [0.572, 0.141], [0.571, 0.087], [0.522, 0.085]], 1, 8);
    }
    if (b.level >= 3) {
      const a = 1.517, p = 2.298;
      band(f, black, a, 2.701, p, 0.748, 0.163, 12);
      band(f, black, a, h + 0.457, p, 0.503, 0.152, 12);
      for (let j = -2; j <= 2; j++) {
        const leg = (y, r) => [a + Math.sin(j * 0.821) * r, y, p + Math.cos(j * 0.821) * r];
        f.beam(black, leg(2.703, 0.717), leg(h + 0.484, 0.467), 0.088);
        f.rock(trim, ...leg(h + 0.473, 0.51), 0.112, 0.127, 0.111);
      }
      funnel(f, a, h + 1.761, p, 0.547, brick, trim);
      if (f.group.userData.flue) f.group.userData.flue.y = h + 2.364;
    }
    if (b.level === 4) {
      const a = 2.216;
      balcony(f, 1, 2.046, 3.073, -0.143, 1.817, 0.859);
      f.turn(firebrick, a, h, 0, [[-1.291, 0.645], [-0.722, 0.672], [-0.159, 0.484],
        [0.763, 0.279], [2.527, 0.266]], 1, 11);
      for (const [dy, r] of [[-0.934, 0.693], [-0.127, 0.506], [1.187, 0.327], [2.464, 0.311]])
        band(f, black, a, h + dy, 0, r, 0.121, 9);
      funnel(f, a, h + 2.421, 0, 0.387, brick, trim);
      f.sweep(copper, [[a, h - 0.277, 0.472, 0.206], [a, h - 0.048, 1.621, 0.186],
        [1.847, h + 0.072, 2.191, 0.196]], 9);
    }
  }


  function warehouse(f, b, h, trim, glass) {
    const x = 1.943, y = h - 0.056, z = 2.215;
    f.rod(copper, x, y, z + 0.215, 0.601, 0.451, 0.604, pi / 2);
    f.hoop(black, x, y, z + 0.094, 0.385, 0.057, 0, 0, 0, 12);
    wheel(f, x, y, z + 0.458, 0.521, 0, trim, pewter, 6);
    f.beam(black, [x + 0.281, y, z + 0.276], [x + 0.182, y + 1.024, z + 0.221], 0.035);
    if (b.level >= 3) {
      balcony(f, 1, 2.023, 3.063, -0.146, 2.679, 0.893);
      for (const s of sides) {
        const u = 2.487, d = -0.14 + 0.568 * s;
        f.box(s < 0 ? oak : pine, u, 3.64, d, 0.881, 0.914, 0.929);
        for (const k of sides) {
          f.box(black, u, 3.64, d + k * 0.337, 0.921, 0.955, 0.076);
          f.beam(tie, [2.938, 3.273, d + k * 0.39], [2.938, 4.051, d - k * 0.39], 0.068);
        }
      }
    }
    if (b.level === 4) {
      const peak = h + 2.923;
      f.beam(oak, [x, h + 1.137, z], [x, peak, z], 0.214);
      f.beam(oak, [x, h + 0.423, 0.055], [x, peak, z], 0.169);
      for (const s of sides) {
        f.beam(black, [x, peak - 0.282, z], [x + s * 1.086, h + 1.041, z], 0.057);
        f.beam(black, [x, peak - 0.089, z], [x + s * 0.711, h + 1.036, z], 0.044);
      }
      f.box(trim, x, peak - 0.226, z, 0.357, 0.379, 0.358);
      f.box(oak, x, peak + 0.076, z, 0.458, 0.206, 0.459);
      lantern(f, x, peak + 0.397, z, 0.227, glass, trim);
    }
  }

  function improve(f, b, h) {
    const [trim] = f.metal ?? ordinary;
    const glass = f.paneTint ?? lit(0xffb15a), roof = tin(b);
    switch (b.type) {
      case 0: return council(f, b, h, roof, trim, glass);
      case 1: return forge(f, b, h, trim);
      case 2: return home(f, b, h, roof, trim, glass);
      case 3: return saw(f, b, h, trim);
      case 4: return mine(f, b, h, trim, glass);
      case 5: return alembic(f, b, 4.099 + 0.686 * b.level, trim);
      case 6: return watch(f, b, h, trim);
      case 7: return tower(f, b, 4.099 + 0.686 * b.level, trim, glass);
      case 8: return grist(f, b, roof, trim);
      case 9: return bakery(f, b, h, trim);
      case 10: return market(f, b, 2.469 + 0.303 * b.level, roof, trim, glass);
      case 11: return water(f, b, 3.491 + 0.568 * b.level, roof, trim);
      case 12: return cloth(f, b, h, trim);
      case 13: return kiln(f, b, h, trim);
      case 14: return warehouse(f, b, h, trim, glass);
    }
  }
  return { caption, lift, improve };
})();
