"use strict";
// The short sides of each public store can meet a street. +Z is the
// weighing counter. All measurements are metres above the paved plot.
Art.storehouse = (() => {
  const { Form, pi, tile, alloy } = Art;
  const { block, ashlar, cut, post, oak, pine, char, iron, trim, bronze, dark, glass, canvas } = Art.townKit;
  const B = FrostBorough,
    both = [-1, 1];
  const amber = tile(0, 0xd89858),
    red = tile(2, 0x875342),
    tar = tile(0, 0x5e4840);
  const tin = alloy(0x8f9ab1),
    verdigris = alloy(0x336068);
  // The same sealed barrel, salt bucket and pannier travel on the carts.
  // Packets are based at y and face +Z. Thin edge bands follow the stave
  // profile, leaving the middle of the cask round and its shoulders visible.
  function goods(f, kind, x, y, z, s = 1, near = true) {
    const box = (m, a, b, c, w, h, d, rx = 0, ry = 0, rz = 0) =>
      f.box(m, x + s * a, y + s * b, z + s * c, s * w, s * h, s * d, rx, ry, rz);
    if (kind === 1) {
      box(oak, 0, 0.105, 0, 0.636, 0.21, 0.43);
      for (const h of near ? [0.034, 0.086, 0.138, 0.19] : [0.028, 0.185])
        box(h > 0.15 ? pine : amber, 0, h, 0, 0.669, 0.036, 0.452);
      for (const d of both) {
        box(char, 0.216 * d, 0.109, 0, 0.035, 0.217, 0.466);
        if (near) box(trim, 0.216 * d, 0.113, 0.235, 0.04, 0.041, 0.013);
      }
      // A tapered bâtard. Lay extra rings on each side of the knife
      // scores, so a cut has two toasted lips and a hollow, lighter crumb
      // instead of a raised strip. The cuts run diagonally across the top.
      const sections = [-206, -196, -166, -133, -121, -106, -92, -79, -46,
        -24, -11, 3, 17, 29, 61, 81, 94, 108, 122, 135, 166, 196, 206];
      const slices = 10;
      const p = new Art.T.Vector3(), n = new Art.T.Vector3();
      const flour = Art.random(191);
      for (let j = 0; j < 3; j++) {
        const u = (j - 1) * 0.193;
        if (!near) {
          f.rock(j === 1 ? 0xe7973d : 0xc26725, x + u * s, y + 0.257 * s, z, 0.188 * s, 0.232 * s, 0.406 * s);
          continue;
        }
        const b = f.start(0x9a4a1f);
        const start = b.p.length / 3, firstFace = b.idx.length;
        for (let i = 0; i < sections.length; i++) {
          const t = sections[i] / 206;
          const dome = Math.sqrt(1 - t * t);
          const score = Math.min(Math.abs(sections[i] + 106), Math.abs(sections[i] - 3), Math.abs(sections[i] - 108));
          for (let k = 0; k < slices; k++) {
            const a = (k * 2 * pi) / slices;
            const side = Math.sin(a), h = Math.cos(a);
            const crown = Math.max(0, h * 1.45 - 0.4);
            const cut = crown * Math.max(0, 1 - score / 19);
            const lift = score > 8 && score < 18 ? crown * 0.009 : 0;
            const width = 0.023 + 0.07 * dome;
            const dx = u + side * width;
            const dy = 0.258 + h * (0.035 + dome * 0.079) - 0.016 * cut + lift;
            const dz = t * 0.206 + (0.031 + 0.004 * j) * side * dome * dome;
            p.set(x + s * dx, y + s * dy, z + s * dz);
            n.set(side * dome, h * dome * 0.93, t * 0.57).normalize();
            const heat = h * dome + 0.163 * flour() + (j === 1 ? 0.16 : 0);
            const crust = heat < 0.16 ? 0x7a2e14 : heat < 0.5 ? 0xae4c16 :
              heat < 0.79 ? 0xd06b24 : heat < 1.016 ? 0xe58f3d : 0xeeac57;
            const lip = score > 8 && score < 18 && h > 0.57;
            f.start(cut > 0.4 ? 0xffda87 : lip ? 0x87350f : crust);
            f.vertex(b, p, n, k / slices, i / sections.length, 0.77 + flour() * 0.424);
            if (i) {
              const right = start + i * slices + k;
              const left = start + i * slices + (k + 1) % slices;
              b.idx.push(right - slices, right, left, right - slices, left, left - slices);
            }
          }
        }
        // Small flecks of flour lie inside the top triangles. Evaluate
        // their positions from the crust itself, including raised lips.
        const a = new Art.T.Vector3(), c = new Art.T.Vector3(), center = new Art.T.Vector3();
        const dust = (i) => {
          p.fromArray(b.p, i * 3).lerp(center, 0.79 + 0.129 * flour());
          p.addScaledVector(n, s * 0.00051);
          f.vertex(b, p, n, 0, 0);
        };
        for (let i = 0; i < 38; i++) {
          const row = 1 + Math.floor(flour() * (sections.length - 3));
          const col = (Math.floor(flour() * 4) + slices - 2) % slices;
          const face = firstFace + 6 * (slices * row + col) + (flour() > 0.5 ? 0 : 3);
          const l = b.idx[face], m = b.idx[face + 1], r = b.idx[face + 2];
          a.fromArray(b.p, l * 3);
          c.fromArray(b.p, m * 3);
          p.fromArray(b.p, r * 3);
          center.copy(a).add(c).add(p).multiplyScalar(1 / 3);
          n.subVectors(c, a).cross(p.sub(a)).normalize();
          f.start(i % 6 ? 0xffd490 : 0xffecd1);
          const first = b.p.length / 3;
          dust(l);
          dust(m);
          dust(r);
          b.idx.push(first, first + 1, first + 2);
        }
        const end = start + (sections.length - 1) * slices;
        for (let i = 2; i < slices; i++) {
          b.idx.push(start, start + i - 1, start + i, end, end + i, end + i - 1);
        }
      }
      return;
    }
    const brew = kind === 8,
      r = brew ? 0.251 : 0.226,
      h = brew ? 0.612 : 0.401,
      n = near ? 12 : 8;
    const profile = (m, path) =>
      f.turn(
        m,
        x,
        y,
        z,
        path.map(([a, b]) => [a * h * s, b * r * s]),
        1,
        n,
      );
    profile(brew ? oak : amber, [
      [0, 0.854],
      [0.117, 0.927],
      [0.49, 1],
      [0.885, 0.938],
      [1, 0.861],
      [1, 0],
    ]);
    for (const k of near ? [0.094, 0.251, 0.722, 0.895] : [0.109, 0.864]) {
      const q = 1.041 - 0.211 * Math.abs(0.5 - k);
      profile(brew ? iron : verdigris, [
        [k - 0.047, q - 0.053],
        [k - 0.028, q + 0.026],
        [k + 0.029, q + 0.026],
        [k + 0.047, q - 0.053],
      ]);
      if (near) box(trim, 0, k * h, r * q + 0.006, 0.026, 0.027, 0.017);
    }
    if (brew) {
      profile(amber, [
        [1, 0.816],
        [1.018, 0.804],
        [1.018, 0],
      ]);
      if (near) for (const d of both) box(post, 0.083 * d, 0.626, 0, 0.006, 0.006, 0.347);
      box(bronze, 0.084, 0.627, 0.03, 0.081, 0.025, 0.072);
      box(iron, 0, 0.31, 0.246, 0.176, 0.183, 0.024, 0, 0, pi / 4);
      box(trim, 0, 0.31, 0.263, 0.089, 0.106, 0.022, 0, 0, pi / 4);
    } else {
      profile(0xcfd7cf, [
        [1, 0.804],
        [1.014, 0.788],
        [1.014, 0],
      ]);
      for (const d of both) {
        const b = 0.427 + (d + 1) * 0.011;
        // Silver sides and dark dorsal fins over the bed of salt.
        f.rock(
          tin,
          x + 0.018 * d * s,
          y + b * s,
          z + 0.051 * d * s,
          0.303 * s,
          0.084 * s,
          0.083 * s,
          0,
          0.155 * d,
          0,
        );
        const point = (a, v) => [x + a * d * s, y + (b + 0.013) * s, z + (0.051 * d + v) * s];
        f.face(verdigris, [point(-0.092, 0), point(-0.163, -0.031), point(-0.163, 0.04)]);
        if (near) {
          box(iron, 0.111 * d, b + 0.032, 0.038 * d, 0.021, 0.011, 0.022);
          box(0xe2ce9e, 0.026 * d, b + 0.041, 0.054 * d, 0.068, 0.015, 0.021, 0, -0.226 * d);
        }
      }
      box(tin, 0, 0.203, 0.227, 0.133, 0.063, 0.013);
    }
  }

  const stone = tile(4, 0x817970),
    sill = tile(2, 0x837778);
  const label = tile(0, 0x3d342f);
  function bolt(f, x, y, z, r = 0.025) {
    const b = [
      [x - r, y, z],
      [x, y - r, z],
      [x + r, y, z],
      [x, y + r, z],
    ];
    for (let j = 0; j < 4; j++)
      f.face(trim, [b[j], b[(j + 1) % 4], [x, y, z + r * 0.733]], undefined, [0.723, 0.846, 1.137]);
  }
  function hatch(f, x, y, z, w, h, panels = 6) {
    f.box(char, x, y, z, w, h, 0.073);
    for (let j = 0; j < panels; j++) {
      const dx = (w * (j + 0.5)) / panels - w * 0.5;
      f.box(j % 3 ? oak : amber, x + dx, y, z + 0.061, w / panels - 0.011, h - 0.081, 0.077);
    }
    for (const d of both) {
      const a = x + d * 0.5 * w,
        b = y + d * 0.319 * h;
      f.box(tar, a, y, z + 0.081, 0.111, h + 0.079, 0.107);
      f.box(iron, x, b, z + 0.132, w + 0.096, 0.077, 0.059);
      bolt(f, x + d * w * 0.392, b, z + 0.165);
      bolt(f, x - d * w * 0.392, b, z + 0.165);
    }
    f.box(iron, x, y, z + 0.129, 0.027, h, 0.033);
    f.box(bronze, x - 0.071, y, z + 0.154, 0.117, 0.175, 0.052);
    f.hoop(iron, x - 0.071, y - 0.047, z + 0.217, 0.068, 0.016, 0.414, 0, 0, 8);
  }

  // Floor, lower bays and three street hatches. The workers stand on
  // the original plot paving, with a clear 2.66 m wide payment window.
  function facade(f, t, kit) {
    f.box(sill, 0, 0.347, -0.988, 6.907, 0.57, 1.104);
    f.box(block, 0, 1.343, -0.967, 6.67, 2.41, 1.071);
    f.box(cut, 0, 0.719, -0.985, 6.791, 0.171, 1.121);
    f.box(iron, 0, 0.811, -0.962, 6.836, 0.067, 1.101);
    for (const x of [-3.222, -1.464, 1.464, 3.222]) {
      f.box(post, x, 1.382, -0.127, 0.148, 2.223, 0.127);
      f.box(tar, x, 1.298, 1.362, 0.149, 2.318, 0.174);
      f.box(stone, x, 0.329, 1.362, 0.201, 0.527, 0.231);
      f.box(cut, x, 0.593, 1.362, 0.223, 0.096, 0.251);
      for (const h of [0.738, 1.926, 2.239]) {
        f.box(iron, x, h, 1.367, 0.174, 0.103, 0.211);
        bolt(f, x, h, 1.477);
      }
      f.beam(oak, [x, 1.943, 1.362], [x, 2.448, 0.623], 0.107, 0.114);
      f.box(char, x, 2.437, 0.704, 0.153, 0.176, 1.712);
    }
    f.box(tar, 0, 2.466, 0.899, 6.794, 0.152, 0.232);
    f.box(post, 0, 2.497, 1.422, 6.852, 0.144, 0.201);
    f.box(char, 0, 2.627, -0.046, 6.801, 0.132, 3.012);
    f.box(iron, 0, 2.528, 1.52, 6.849, 0.078, 0.075);
    f.box(amber, 0, 2.644, 1.474, 6.936, 0.164, 0.262);
    hatch(f, 0, 1.248, -0.396, 1.116, 2.246);
    for (const d of both) {
      f.box(red, d * 1.993, 1.287, -0.287, 2.689, 2.372, 0.317);
      for (let i = 0; i < 3; i++) {
        f.box(oak, d * (0.745 + 0.211 * i), 1.533, -0.152, 0.194, 1.657, 0.092);
      }
      f.box(iron, d * 1.464, 2.271, 1.512, 0.049, 0.059, 0.286);
      kit.lantern(f, d * 1.464, 2.057, 1.616, 0.641);
      const end = new Form();
      hatch(end, 0, 1.227, 0.002, 1.104, 2.202);
      end.box(cut, 0, 0.202, 0.054, 1.439, 0.264, 0.274);
      end.box(post, 0, 2.397, 0.061, 1.374, 0.196, 0.221);
      kit.append(f, end, d * 3.359, 0, -0.783, d);
    }
    const rear = new Form();
    for (const d of both) {
      hatch(rear, d * 0.802, 1.21, 0, 1.327, 2.074);
      const x = d * 2.403;
      rear.box(dark, x, 1.63, 0.034, 1.074, 1.451, 0.127);
      for (let j = -2; j <= 2; j++)
        rear.box(j % 2 ? oak : glass, x + 0.183 * j, 1.593, 0.117, 0.104, 1.104, 0.062);
      for (const h of [0.992, 1.371, 1.911, 2.27]) rear.box(iron, x, h, 0.166, 1.061, 0.064, 0.073);
      rear.box(cut, x, 0.942, 0.116, 1.193, 0.098, 0.271);
    }
    kit.append(f, rear, 0, 0, -1.526, 2);
  }
  // Loaves and brined fish share the six bins on each shelf. A
  // separate stack of three cradles per tier holds the sealed ale.
  const shelf = (d, j) => 0.444 + j * (d === 1 ? 0.516 : 0.391);
  function shelves(f, t) {
    for (const d of both) {
      const x = d * 2.345;
      f.box(tar, x, 1.324, 0.112, 1.614, 2.208, 0.411);
      for (let j = 0; j < 7; j++)
        f.box(j % 2 ? char : tar, x + (j - 3) * 0.214, 1.264, 0.338, 0.205, 2.079, 0.067);
      f.box(post, x, 0.244, 0.804, 1.632, 0.355, 0.907);
      f.box(iron, x, 0.152, 0.806, 1.673, 0.093, 0.974);
      for (let j = 0; j < (d === 1 ? t.l : t.l + 1); j++) {
        const h = shelf(d, j) - 0.029;
        f.box(oak, x, h, 0.881, 1.659, 0.058, 1.033);
        f.box(amber, x, h + 0.026, 1.403, 1.655, 0.089, 0.043);
        for (const side of both) bolt(f, x + 0.72 * side, h, 1.429);
      }
      const w = d === 1 ? 1.522 : 0.737;
      for (const u of d === 1 ? [0] : [-0.404, 0.404]) {
        f.box(bronze, x + u, 2.164, 1.413, w + 0.026, 0.414, 0.046);
        f.box(label, x + u, 2.164, 1.444, w, 0.378, 0.028);
        for (const s of both) bolt(f, x + u + s * (w * 0.5 - 0.057), 2.164, 1.461, 0.021);
      }
    }
  }

  // Each extra floor admits light through a second row of shuttered
  // openings. The dry goods hatch is flanked by diagonal oak bracing.
  const eaves = [2.99, 4, 5.15];
  function floors(f, t, eave) {
    const base = 2.624;
    f.box(red, 0, (base + eave) * 0.5, -0.452, 6.618, eave - base, 2.13);
    for (const d of both) {
      const z = -0.452 + d * 1.06;
      f.box(tar, 0, base + 0.177, z, 6.862, 0.169, 0.148);
      for (const x of [-3.17, -1.106, 1.106, 3.17])
        f.box(post, x, (base + eave) * 0.5, z, 0.149, eave - base, 0.179);
      for (let j = 1; j < t.l; j++) {
        const y = eaves[j - 1] + 0.41;
        f.box(tar, 0, y + 0.48, z, 6.768, 0.12, 0.229);
        for (const side of both) {
          const x = side * 2.142;
          f.box(dark, x, y, z + d * 0.033, 0.926, 0.744, 0.083);
          f.box(glass, x, y, z + d * 0.082, 0.734, 0.607, 0.031);
          for (const u of [-1, 0, 1]) f.box(post, x + u * 0.398, y, z + d * 0.119, 0.097, 0.711, 0.087);
          for (const k of both) {
            f.box(cut, x, y + k * 0.36, z + d * 0.114, 0.982, 0.102, 0.216);
            f.beam(
              oak,
              [x + k * 0.487, y - 0.346, z + d * 0.106],
              [x + k * 0.931, y + 0.369, z + d * 0.106],
              0.095,
            );
            f.box(iron, x, y + k * 0.126, z + d * 0.16, 0.833, 0.038, 0.063);
          }
        }
        if (d < 0) {
          f.box(iron, 0, y, z - 0.028, 1.686, 0.668, 0.106);
          for (let i = -3; i <= 3; i++) f.box(oak, 0, y + i * 0.076, z - 0.102, 1.622, 0.039, 0.084, -0.436);
        }
      }
    }
    for (const d of both) {
      const x = d * 3.333;
      f.box(ashlar, x, (base + eave) * 0.5, -0.44, 0.21, eave - base + 0.054, 2.121);
      for (let j = 1; j < t.l; j++) {
        const y = eaves[j - 1] + 0.407;
        f.box(iron, x + d * 0.072, y, -0.462, 0.102, 0.633, 1.182);
        for (let i = -2; i <= 2; i++)
          f.box(oak, x + d * 0.173, y + i * 0.094, -0.462, 0.122, 0.063, 1.214, 0, 0, d * 0.268);
      }
    }
  }

  // Each stone course of the stepped firewall bears on the one below.
  function steps(f, eave) {
    for (const d of both) {
      const x = 3.416 * d;
      for (let j = 0; j < 5; j++) {
        const y = eave - 0.094 + j * 0.349;
        const w = 2.549 - 0.548 * j;
        f.box(j % 2 ? sill : red, x, y + 0.182, -0.462, 0.257, 0.371, w);
        f.box(cut, x, y + 0.334, -0.462, 0.354, 0.113, w + 0.032);
        if (j === 4) f.box(verdigris, x, y + 0.412, -0.462, 0.379, 0.062, w + 0.059);
      }
      f.rod(iron, x + d * 0.138, eave + 0.457, -0.462, 0.62, 0.055, 0.62, 0, 0, pi / 2);
      f.rod(glass, x + d * 0.166, eave + 0.457, -0.462, 0.439, 0.042, 0.439, 0, 0, pi / 2);
      f.hoop(bronze, x + d * 0.209, eave + 0.457, -0.462, 0.263, 0.04, 0, pi / 2, 0, 12);
      for (const sign of both) f.box(tar, x + d * 0.211, eave + 0.457, -0.462, 0.052, 0.514, 0.047, 0.666 * sign);
    }
  }

  function sheaf(f, x, y, z) {
    const gold = alloy(0xe9b347);
    f.rod(bronze, x, y, z, 0.908, 0.179, 0.908, pi / 2);
    f.rod(verdigris, x, y, z + 0.094, 0.829, 0.039, 0.829, pi / 2);
    f.hoop(trim, x, y, z + 0.113, 0.408, 0.024, 0, 0, 0, 16);
    for (const d of both) {
      f.beam(gold, [x + d * 0.094, y - 0.277, z + 0.126], [x - d * 0.108, y + 0.094, z + 0.126], 0.027);
      for (let j = 0; j < 3; j++) {
        f.rock(
          gold,
          x + d * (0.078 + 0.039 * j),
          y + 0.027 + 0.064 * j,
          z + 0.155,
          0.083,
          0.159,
          0.084,
          0,
          0,
          -d * 0.81,
        );
      }
    }
    f.box(gold, x, y - 0.006, z + 0.13, 0.031, 0.552, 0.026);
    f.rock(gold, x, y + 0.208, z + 0.141, 0.104, 0.23, 0.082);
    f.box(trim, x, y - 0.134, z + 0.168, 0.237, 0.052, 0.049);
  }

  // The lifting beam projects from the roof ridge. The tackle hangs
  // beside the guild seal, regularly tied back above the public canopy.
  function lift(f, t, eave, slate) {
    const back = -0.439,
      front = 1.233;
    const base = t.l > 1 ? 2.816 : 2.947;
    f.box(red, 0, (eave + base + 0.751) / 2, 0.831, 1.912, eave + 0.751 - base, 0.721);
    for (let j = 1; j < t.l; j++) {
      const y = eaves[j - 1] + 0.458;
      hatch(f, 0, y, 1.207, 1.516, 0.821, 7);
      f.box(cut, 0, y - 0.464, 1.262, 1.888, 0.083, 0.311);
    }
    f.box(oak, 0, eave + 0.242, 1.187, 1.828, 0.926, 0.116);
    f.box(tar, 0, eave - 0.064, 1.212, 2.088, 0.137, 0.144);
    for (const d of both) {
      f.box(post, d * 0.886, (base + eave + 0.691) / 2, 1.229, 0.122, eave + 0.691 - base, 0.153);
      const u = d * 1.061,
        y = eave + 0.56,
        tip = eave + 1.753;
      f.face(
        slate,
        [
          [u, y, d > 0 ? front + 0.223 : back],
          [u, y, d > 0 ? back : front + 0.223],
          [0, tip, d > 0 ? back : front + 0.223],
          [0, tip, d > 0 ? front + 0.223 : back],
        ],
        undefined,
        [0.723, 0.778, 1, 1],
      );
      f.beam(tar, [u, y, front + 0.217], [0, tip, front + 0.217], 0.123, 0.127);
      f.beam(trim, [u, y, front + 0.284], [0, tip, front + 0.284], 0.033);
      f.box(verdigris, u, y, (front + back + 0.212) / 2, 0.107, 0.101, front - back + 0.25);
      f.beam(post, [d * 0.821, eave - 0.018, 1.258], [d * 0.379, eave + 0.486, 1.258], 0.082);
    }
    f.face(post, [
      [-0.97, eave + 0.62, front],
      [0.97, eave + 0.62, front],
      [0, eave + 1.722, front],
    ]);
    f.box(post, 0, eave + 1.745, 0.459, 0.149, 0.141, 1.987);
    f.box(verdigris, 0, eave + 1.816, 0.459, 0.174, 0.072, 1.99);
    f.box(post, 0, eave + 1.034, 1.328, 0.139, 0.183, 0.759);
    f.box(iron, 0, eave + 1.034, 1.577, 0.176, 0.219, 0.079);
    f.beam(oak, [0, eave + 0.699, 1.212], [0, eave + 0.973, 1.578], 0.093);
    f.rod(iron, 0, eave + 0.94, 1.645, 0.196, 0.071, 0.196, pi / 2);
    f.rod(trim, 0, eave + 0.94, 1.687, 0.074, 0.021, 0.074, pi / 2);
    f.sweep(
      bronze,
      [
        [0.084, eave + 0.936, 1.674, 0.021],
        [0.46, eave + 0.811, 1.671, 0.02],
        [0.677, eave + 0.581, 1.617, 0.019],
        [0.717, eave - 0.073, 1.599, 0.018],
      ],
      6,
    );
    f.hoop(iron, 0.717, eave - 0.132, 1.599, 0.088, 0.017, 0, 0, 0, 11);
    sheaf(f, 0, eave + 0.347, 1.268);
  }

  function shade(f, t) {
    // An arched canvas on iron ribs, trimmed with a gold selvedge.
    const dye = canvas(B.colors[t.c]),
      stripe = canvas(0xf1d39a);
    const curve = [
      [0.458, 3.094],
      [0.921, 3.053],
      [1.369, 2.937],
      [1.717, 2.739],
      [1.74, 2.521],
    ];
    const span = 6.994 / 19;
    for (let i = 0; i < 19; i++) {
      const x = span * (i - 9),
        a = x - span * 0.502,
        b = x + span * 0.502;
      const color = i % 2 === 0 ? dye : stripe;
      for (let j = 1; j < curve.length; j++) {
        const [z, h] = curve[j],
          [v, k] = curve[j - 1];
        f.face(
          color,
          [
            [a, h, z],
            [b, h, z],
            [b, k, v],
            [a, k, v],
          ],
          undefined,
          [0.835, 0.881, 1, 1],
        );
      }
      f.face(color, [
        [a, 2.522, 1.739],
        [x, 2.442, 1.747],
        [b, 2.522, 1.739],
      ]);
      if (i % 3 === 0)
        f.sweep(
          iron,
          curve.map(([z, y]) => [x, y - 0.037, z, 0.033]),
          5,
        );
    }
    f.box(trim, 0, 2.559, 1.744, 6.982, 0.023, 0.018);
    for (const d of both) {
      f.beam(tar, [d * 3.377, 2.51, 1.621], [d * 3.377, 2.972, 0.411], 0.098);
      f.box(iron, d * 3.421, 2.667, 1.697, 0.099, 0.171, 0.132);
    }
  }
  function build(f, t, kit) {
    const eave = eaves[t.l - 1],
      slate = kit.slates[t.c];
    facade(f, t, kit);
    shelves(f, t);
    floors(f, t, eave);
    kit.roof(f, 0, eave, -0.462, 6.413, 1.945, 1.247, slate);
    steps(f, eave);
    lift(f, t, eave, slate);
    shade(f, t);
  }

  // Chalk marks are geometry, so the letters keep their counters and
  // legible curves even on the fast PC renderer without a font atlas.
  const chalk = Art.lit(0xffdc97);
  const digits = [
    [
      [2, 0],
      [4, 0],
      [6, 2],
      [6, 8],
      [4, 10],
      [2, 10],
      [0, 8],
      [0, 2],
      [2, 0],
    ],
    [
      [0.5, 8],
      [3.7, 10],
      [3.7, 0],
      [0.5, 0],
      [6, 0],
    ],
    [
      [0, 7.5],
      [2, 10],
      [4, 10],
      [6, 8],
      [6, 6.5],
      [0, 0],
      [6, 0],
      [6, 1],
    ],
    [
      [0, 8],
      [2, 10],
      [4, 10],
      [6, 8],
      [6, 6.8],
      [4, 5],
      [2, 5],
      [4, 5],
      [6, 3.2],
      [6, 2],
      [4, 0],
      [2, 0],
      [0, 1.5],
    ],
    [
      [5, 0],
      [5, 10],
      [0, 3.2],
      [6, 3.2],
    ],
    [
      [6, 10],
      [0.5, 10],
      [0.5, 5.5],
      [4.5, 5.5],
      [6, 4],
      [6, 2],
      [4, 0],
      [1.3, 0],
      [0, 1.2],
    ],
    [
      [5.5, 10],
      [3, 9.4],
      [0.5, 6.4],
      [0, 2.6],
      [1.7, 0],
      [4, 0],
      [6, 2],
      [6, 4],
      [4, 5.6],
      [1, 5.6],
      [0, 4],
    ],
    [
      [0, 8.7],
      [0, 10],
      [6, 10],
      [1.5, 0],
    ],
    [
      [2, 5],
      [0, 7],
      [0, 8],
      [2, 10],
      [4, 10],
      [6, 8],
      [6, 7],
      [4, 5],
      [2, 5],
      [0, 3],
      [0, 2],
      [2, 0],
      [4, 0],
      [6, 2],
      [6, 3],
      [4, 5],
    ],
    [
      [0.4, 0],
      [3, 0.6],
      [5.5, 3.6],
      [6, 7.4],
      [4.3, 10],
      [2, 10],
      [0, 8],
      [0, 6],
      [2, 4.4],
      [5, 4.4],
      [6, 6],
    ],
  ];
  function tally(f, x, n) {
    const text = String(n);
    for (let j = 0; j < text.length; j++) {
      const path = digits[text[j]],
        u = x + (j - (text.length - 1) * 0.5) * 0.157;
      for (let k = 1; k < path.length; k++) {
        const [a, b] = path[k - 1],
          [c, d] = path[k];
        const v = c - a,
          w = d - b,
          r = 0.013 / Math.hypot(v, w);
        const point = (m, y, side, end) => [
          u + (m - 3) * 0.018 + r * (v * end - w * side),
          2.164 + (y - 5) * 0.02 + r * (v * side + w * end),
          1.466,
        ];
        f.face(chalk, [
          point(a, b, -1, -0.46),
          point(c, d, -1, 0.46),
          point(c, d, 1, 0.46),
          point(a, b, 1, -0.46),
        ]);
      }
    }
  }
  function marks(f) {
    // Ochre scored loaf, silver herring and iron-bound cask.
    const y = 2.164,
      z = 1.479;
    f.orb(0xf2a351, -2.893, y, z, 0.223, 0.122, 0.066, 0, 0, 0.414);
    for (const d of both)
      f.box(0xffeca7, -2.893 + d * 0.043, y + 0.016 * d, z + 0.032, 0.016, 0.062, 0.019, 0, 0, 0.693);
    f.rock(0xc1e1da, -2.066, y, z, 0.197, 0.113, 0.065, 0, 0, 0.301);
    f.face(0xc1e1da, [
      [-2.134, y - 0.016, z],
      [-2.203, y + 0.019, z],
      [-2.189, y - 0.077, z],
    ]);
    f.box(0xdcedcc, -2.071, y + 0.002, z + 0.024, 0.097, 0.022, 0.012, 0, 0, 0.181);
    f.box(dark, -2.011, y + 0.027, z + 0.033, 0.019, 0.019, 0.013);
    f.box(0xc99756, 2.202, y, z, 0.14, 0.222, 0.051);
    for (const d of both) f.box(trim, 2.202, y + d * 0.064, z + 0.021, 0.172, 0.032, 0.039);
  }

  function loaf(f, x, y, index) {
    // Each cell holds a single scored loaf. A pannier on a departing
    // cart holds several of these wrapped together.
    const shade = [0xf0a141, 0xe69944, 0xde7931, 0xeca558][index % 4];
    f.turn(
      shade,
      x,
      y + 0.094,
      0.887,
      [
        [0, 0],
        [0.029, 0.077],
        [0.124, 0.113],
        [0.316, 0.116],
        [0.434, 0.1],
        [0.472, 0.063],
        [0.485, 0],
      ],
      0.811,
      12,
      pi / 2,
    );
    // Golden slashes follow the curvature, allowing the lower loaves
    // to be recognised when the shelf above conceals their crowns.
    const point = (u, w) => {
      const xTop = u * 0.863 - w * 0.499,
        yTop = u * 0.499 + w * 0.863;
      const r = Math.hypot(xTop, yTop);
      const front = r < 0.063 ? 1.373 - r * 0.205 : 1.36 - (r - 0.063) * 1.016;
      return [x + xTop, y + 0.094 + yTop * 0.811, front];
    };
    for (const offset of [-0.021, 0.024]) {
      for (const d of both) {
        const edge = point(0.056 * d, offset);
        const tip = point(0, offset - 0.014 * d),
          heel = point(0, offset + 0.01 * d);
        f.face(0xffefa1, [tip, edge, heel]);
      }
    }
    for (let j = 0; j < 3; j++) {
      const z = 1.051 + j * 0.102;
      const crown = (u, w) => [x + u, y + 0.096 + 0.811 * Math.sqrt(0.114 ** 2 - u * u), z + w + 0.433 * u];
      for (const d of both) f.face(0xffd77f, [crown(0, 0.013 * d), crown(0.067 * d, 0), crown(0, -0.013 * d)]);
    }
  }

  function embossedFish(f, x, y) {
    const p = (a, b) => [x + a, y + 0.098 + b, 1.332];
    f.face(0xcce9de, [p(-0.037, 0), p(-0.003, -0.024), p(0.056, 0), p(0.005, 0.025)]);
    f.face(0x8ac7c4, [p(-0.024, 0), p(-0.062, 0.021), p(-0.062, -0.021)]);
    f.face(dark, [
      [x + 0.021, y + 0.096, 1.333],
      [x + 0.033, y + 0.102, 1.333],
      [x + 0.021, y + 0.106, 1.333],
    ]);
  }

  function tacks(f, x, y) {
    for (const h of [0.052, 0.367]) {
      for (const d of both)
        f.face(trim, [
          [x + 0.04 * d, y + h - 0.01, 1.307],
          [x + 0.04 * d + 0.013, y + h, 1.307],
          [x + 0.04 * d, y + h + 0.01, 1.307],
          [x + 0.04 * d - 0.013, y + h, 1.307],
        ]);
    }
    bolt(f, x, y + 0.218, 1.329, 0.026);
  }

  function display(f, t, near = true) {
    const bread = t.loaves ?? 0,
      fish = t.brine ?? 0,
      ale = t.ale ?? 0;
    if (near) {
      marks(f);
      tally(f, -2.634, bread);
      tally(f, -1.826, fish);
      tally(f, 2.498, ale);
    }
    for (let j = 0; j < bread + fish; j++) {
      const baked = j < bread,
        x = -2.345 + ((j % 6) - 2.5) * 0.251,
        y = shelf(-1, Math.floor(j / 6));
      if (!near) f.box(baked ? 0xcf873d : 0x91aba7, x, y + 0.102, 1.216, 0.219, 0.203, 0.24);
      else if (baked) loaf(f, x, y, j);
      else {
        goods(f, 6, x, y, 1.216, 0.486, false);
        embossedFish(f, x, y);
      }
    }
    for (let j = 0; j < ale; j++) {
      const x = 2.345 + ((j % 3) - 1) * 0.491,
        y = shelf(1, Math.floor(j / 3));
      if (near) {
        goods(f, 8, x, y, 1.135, 0.702, false);
        tacks(f, x, y);
      } else f.box(0xa77943, x, y + 0.21, 1.135, 0.37, 0.418, 0.388);
    }
  }

  // Shipments in work.stages are forecasts. Only the present committed
  // goods are placed on the shelves. Preserve their batches across UI
  // refreshes, even when a new route changes the next delivery.
  const displays = new WeakMap();
  function refresh(d, state) {
    const shops = new Map();
    for (const site of d.net.sites) {
      const t = site.t;
      if (t.k !== 20) continue;
      const row = state?.shops.get(t.at) ?? {};
      state?.shops.delete(t.at);
      Object.assign(row, Art.parcels.center(t));
      shops.set(t.at, row);
    }
    drop(d);
    const next = { net: d.net, shops };
    displays.set(d, next);
    return next;
  }
  function step(d, dt, v = d.view) {
    if (!d.net || !d.life || d.sally?.r) return drop(d);
    let state = displays.get(d);
    if (!state || state.net !== d.net) state = refresh(d, state);
    const camera = d.pose ?? v?.stroll?.camera?.position;
    for (const [at, q] of state.shops) {
      const t = d.net.cells[at];
      const range = camera ? Math.hypot(camera.x - q.x, camera.z - q.z) : 0;
      const near = (d.pose?.h ?? 0) < (q.near ? 27 : 22) && range < (q.near ? 19 : 16);
      if (!near && !t.loaves && !t.brine && !t.ale) {
        if (q.root) Art.release(q.root);
        q.root = null;
        continue;
      }
      if (d.veil?.has(at) || (!d.pose && range > 45)) {
        if (q.root) q.root.visible = false;
        continue;
      }
      const key = (t.loaves ?? 0) + 32 * (t.brine ?? 0) + 1024 * (t.ale ?? 0);
      if (q.key !== key || q.near !== near || q.root?.parent !== d.life) {
        if (q.root) Art.release(q.root);
        const f = new Form();
        display(f, t, near);
        q.root = f.bake();
        q.root.name = "常平仓现货";
        q.root.userData.shelf = { at, loaves: t.loaves ?? 0, brine: t.brine ?? 0, ale: t.ale ?? 0 };
        for (const mesh of q.root.children) mesh.castShadow = false;
        d.life.add(q.root);
        q.key = key;
        q.near = near;
      }
      q.root.rotation.y = t.r * pi * 0.5;
      q.root.position.set(q.x, Art.parcels.worldY - d.life.position.y, q.z);
      q.root.visible = true;
    }
  }
  function drop(d) {
    const state = displays.get(d);
    if (!state) return;
    for (const q of state.shops.values()) if (q.root) Art.release(q.root);
    displays.delete(d);
  }
  return { build, goods, display, step, drop };
})();
