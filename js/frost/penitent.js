"use strict";
// Cape Hallow's last longshoreman. Original harness in metres, +Z
// forward. The fixed lengths in bones are shared by the plates, IK,
// weapon socket and ankle soles. Geometry is made once on entry.
Art.penitent = (() => {
  const { T, Form, pi, tau, alloy, chased, links, lacquer, lit, hide } = Art;
  const { joint, V, sides, lantern: shell, pin } = Art.boarding;
  const { sin, cos, max, min, abs } = Math;
  const bones = { thigh: 0.719, shin: 0.711, upper: 0.559, lower: 0.543, socket: 0.861, shank: 0.494 };
  const tin = alloy(0x98a1a8), edge = alloy(0xc9bbc0), pitch = alloy(0x17151d),
    steel = alloy(0x424653), iron = alloy(0x2a2935), brass = alloy(0xbc8a52),
    gold = alloy(0xe8bb76), ochre = chased(0x94512e), chain = links(0x574c52),
    hideBlack = hide(0x2e1e21), leather = hide(0x6d3829), seam = hide(0xad6745),
    glass = lacquer(0x551c23), scarlet = 0x902a26, ink = 0x100f18;
  const shades = [
    [0x2f3643, 0x556071, 0x743028, 0xffb557, 0xf4d295],
    [0x40282c, 0x82483a, 0x821d21, 0xff6343, 0xffd1a5],
    [0x202033, 0x453f55, 0x452443, 0xc39dff, 0xffc990],
  ];
  function palette(k) {
    const [armor, blue, cloth, fire, pale] = shades[k];
    return {
      k, fire, light: lit(fire), pupil: lit(0xffe9b5), pale: alloy(pale),
      plate: alloy(armor), vein: chased(blue), enamel: lacquer(armor),
      skirt: cloth, collar: hide(cloth), shadow: 0x240f18,
    };
  }
  const thread = (f, c, r, ...pts) => f.sweep(c, pts.map((p) => [...p, r]), 5);
  // A square section with a forged ridge. The outer edge follows the
  // spine instead of stretching a single cone through curved ironwork.
  function thorn(f, c, highlight, rows) {
    const ridge = [c, highlight, c, steel];
    let prev = null;
    for (const [x, y, z, w, h = w * 0.638] of rows) {
      const now = [[x, y, z + h], [x + w, y, z], [x, y, z - h], [x - w, y, z]];
      if (prev) {
        for (let j = 0; j < 4; j++) f.face(ridge[j], [prev[j], prev[(j + 1) % 4], now[(j + 1) % 4], now[j]]);
      }
      prev = now;
    }
  }
  function band(f, c, y, w, d, delta, z = 0, n = 16) {
    shell(f, c, [
      [y - delta, w - 0.006, d - 0.006, z], [y - delta * 0.66, w, d, z],
      [y + delta * 0.68, w, d, z], [y + delta, w - 0.005, d - 0.005, z],
    ], n);
  }
  function seal(f, x, y, z, size, jewel) {
    f.hoop(brass, x, y, z, size, 0.17 * size, 0, 0, 0, 16);
    f.hoop(pitch, x, y, z + 0.11 * size, 0.81 * size, 0.09 * size, 0, 0, 0, 12);
    for (let j = 0; j < 4; j++) {
      const a = j * 0.5 * pi;
      f.rock(gold, x + size * 0.988 * sin(a), y + size * 0.988 * cos(a), z + size * 0.19,
        0.32 * size, 0.521 * size, 0.351 * size, 0, 0, -a);
    }
    f.rock(jewel, x, y, z + size * 0.14, size, 1.386 * size, size * 0.577);
  }
  function visage(q) {
    const f = new Form();
    shell(f, chain, [
      [-0.28, 0.113, 0.109], [-0.147, 0.134, 0.125], [0.038, 0.129, 0.136], [0.114, 0, 0],
    ]);
    // Hollow iron mask with a low pointed chin, an inset brow and rows
    // of pierced vents. Eye slits cast light only on their inner rim.
    shell(f, pitch, [
      [-0.19, 0.026, 0.067, 0.075], [-0.146, 0.115, 0.126, 0.043],
      [-0.039, 0.153, 0.16, 0.018], [0.085, 0.163, 0.174, 0.008],
      [0.154, 0.161, 0.182], [0.209, 0.062, 0.11], [0.209, 0, 0],
    ], 24);
    shell(f, q.plate, [
      [0.053, 0.187, 0.219, -0.019], [0.097, 0.189, 0.224, -0.015],
      [0.169, 0.169, 0.197, -0.031], [0.227, 0.107, 0.141, -0.051],
      [0.25, 0.031, 0.073, -0.078], [0.251, 0, 0, -0.078],
    ], 24);
    band(f, brass, 0.083, 0.197, 0.226, 0.019, -0.009, 26);
    for (const d of sides) {
      // Floating cheek lames and nasal guard. Leave an actual air gap
      // between the raised louvres so the dark inner shell shows through.
      const dx = (x) => x * d;
      shell(f, q.vein, [
        [-0.167, 0.026, 0.052, 0.09, dx(0.084)],
        [-0.087, 0.048, 0.101, 0.039, dx(0.121)],
        [0.036, 0.038, 0.146, 0, dx(0.139)],
        [0.089, 0.036, 0.126, 0, dx(0.132)],
      ], 14);
      f.turn(ochre, dx(0.178), 0.041, 0.012, [[-0.03, 0.08], [0, 0.079], [0.022, 0.044], [0.027, 0]], 1, 14, 0, 0, -d * pi / 2);
      f.hoop(gold, dx(0.194), 0.041, 0.012, 0.053, 0.006, 0, pi / 2, 0, 15);
      f.box(q.light, dx(0.075), 0.025, 0.172, 0.115, 0.017, 0.012, 0, dx(0.41), dx(0.15));
      f.box(q.pupil, dx(0.073), 0.025, 0.18, 0.027, 0.015, 0.012, 0, dx(0.42));
      thread(f, q.pale, 0.009, [0, 0.045, 0.219], [dx(0.06), 0.058, 0.208], [dx(0.13), 0.081, 0.166], [dx(0.16), 0.074, 0.13]);
      thread(f, tin, 0.007, [0, -0.014, 0.217], [dx(0.093), 0.003, 0.175], [dx(0.152), 0.023, 0.097]);
      for (let i = 0; i < 5; i++) {
        const x = 0.035 + 0.023 * i;
        thread(f, i % 2 ? brass : edge, 0.0072,
          [dx(x * 0.626), -0.185 + i * 0.011, 0.16 - i * 0.006],
          [dx(x * 0.82), -0.1, 0.193 - x * x * 3.09],
          [dx(x), -0.012 + i * 0.005, 0.213 - x * x * 4.33]);
      }
      thread(f, brass, 0.013, [0, -0.217, 0.181], [dx(0.077), -0.154, 0.148],
        [dx(0.137), -0.116, 0.086], [dx(0.173), 0.012, -0.024]);
      thorn(f, q.vein, brass, [
        [dx(0.141), -0.032, -0.035, 0.047], [dx(0.193), 0.099, -0.054, 0.053],
        [dx(0.224), 0.223, -0.089, 0.033], [dx(0.209), 0.35 + q.k * 0.041, -0.102, 0.003],
      ]);
    }
    thorn(f, ochre, gold, [
      [0, -0.226, 0.178, 0.003], [0, -0.148, 0.198, 0.028], [0, -0.055, 0.226, 0.027],
      [0, 0.019, 0.219, 0.02], [0, 0.063, 0.226, 0.039], [0, 0.151, 0.196, 0.036],
      [0, 0.252, 0.127, 0.026], [0, 0.427, 0.061, 0.002],
    ]);
    seal(f, 0, 0.119, 0.212, 0.046, q.light);
    return f;
  }
  // An incomplete iron rose. The centre is truly open from both sides.
  // Its top follows the spine, so turning the head never clips the crown.
  function rose(q) {
    const f = new Form();
    const radius = 0.409 + 0.029 * q.k;
    for (const [r, c, t] of [[radius, pitch, 0.027], [radius - 0.017, brass, 0.009], [radius + 0.022, gold, 0.007]])
      f.hoop(c, 0, 0, 0, r, t, 0, 0, 0, 52);
    for (let i = -6; i <= 6; i++) {
      const a = i * pi / 9, x = sin(a), y = cos(a);
      const h = i % 3 === 0 ? 0.183 : i % 2 ? 0.092 : 0.068;
      const end = radius + h + 0.018 * q.k;
      f.tip(i % 3 ? ochre : q.vein, x * (radius + end) / 2, y * (radius + end) / 2, 0,
        i % 3 ? 0.039 : 0.086, end - radius, 0.052, 0, 0, -a);
      if (i % 3 === 0) {
        f.rock(q.pale, x * radius, y * radius, 0, 0.078, 0.122, 0.057, 0, 0, -a);
        f.rock(q.light, x * radius, y * radius, 0.021, 0.039, 0.063, 0.018, 0, 0, -a);
      } else pin(f, q.pale, x * radius, y * radius, 0.019, 0.013);
      if (q.k && i < 6) {
        const mid = a + pi / 18, cr = radius - 0.061;
        f.hoop(q.k === 2 ? tin : ochre, cr * sin(mid), cr * cos(mid), -0.012, 0.059, 0.008, 0, 0, 0, 10);
      }
    }
    for (const d of sides) f.beam(q.vein, [d * 0.101, -0.544, 0.112], [d * radius * 0.65, -radius * 0.749, 0], 0.083, 0.048);
    return f;
  }
  function spine(q) {
    const f = new Form();
    // A long, pinched waist under the arch of the ribs. The lames
    // overlap by a few millimetres. No solid cylinders between them.
    shell(f, chain, [
      [-0.076, 0.192, 0.121], [0.122, 0.237, 0.157], [0.284, 0.222, 0.146],
      [0.528, 0.273, 0.177], [0.684, 0.323, 0.193], [0.794, 0.302, 0.173],
      [0.863, 0.175, 0.13], [1.061, 0.123, 0.104],
    ]);
    for (let i = 0; i < 5; i++) {
      const w = 0.219 + (i - 1) ** 2 * 0.0047, y = 0.13 + 0.078 * i, z = 0.159 + i * 0.009;
      shell(f, i === 3 ? q.vein : q.plate,
        [[y - 0.047, w, z], [y - 0.015, w + 0.019, z + 0.017], [y + 0.058, w + 0.009, z - 0.003]]);
      band(f, i % 2 ? tin : brass, y - 0.011, w + 0.021, z + 0.021, 0.009);
    }
    shell(f, q.plate, [
      [0.38, 0.237, 0.205], [0.463, 0.285, 0.242], [0.637, 0.341, 0.258],
      [0.745, 0.362, 0.232, -0.021], [0.819, 0.303, 0.211, -0.034],
      [0.885, 0.135, 0.153, -0.023],
    ], 24);
    for (const d of sides) {
      for (let n = 0; n < 4; n++) {
        const y = 0.334 + n * 0.094;
        const a = [0.036 * d, y, 0.232 + n * 0.011];
        const b = [(0.165 + 0.018 * n) * d, y + 0.078, 0.218 - 0.006 * n];
        const c = [(0.274 + 0.023 * n) * d, y + 0.079, 0.077];
        const lift = ([x, y, z]) => [x, y + 0.083, z - 0.019];
        const face = (...p) => f.face(n % 2 ? q.vein : steel, d > 0 ? p : p.reverse());
        face(a, b, lift(b), lift(a));
        face(b, c, lift(c), lift(b));
        thread(f, n === 3 ? gold : brass, 0.011, a, b, c);
        pin(f, gold, b[0], b[1] + 0.029, b[2], 0.011);
      }
      thread(f, brass, 0.016, [0, 0.328, -0.193], [0.218 * d, 0.595, -0.209], [0.252 * d, 0.783, -0.188]);
      for (let n = 0; n < 5; n++)
        f.hoop(n % 2 ? edge : gold, d * (0.084 + n * 0.044), 0.663 + 0.009 * n * n,
          0.275 - n * 0.031, 0.034, 0.007, 0, d * (n % 2 ? 1.33 : 0.33), 0.62, 10);
    }
    thorn(f, gold, ochre, [
      [0, 0.19, 0.198, 0.001], [0, 0.39, 0.249, 0.046], [0, 0.59, 0.274, 0.068],
      [0, 0.673, 0.271, 0.044], [0, 0.794, 0.219, 0.006],
    ]);
    // Raised collar with a faded linen fold and a convex rear plate.
    shell(f, q.collar, [[0.751, 0.293, 0.224, -0.047], [0.822, 0.298, 0.236, -0.051],
      [0.928, 0.214, 0.209, -0.031], [0.942, 0.132, 0.112]]);
    band(f, brass, 0.829, 0.301, 0.245, 0.009, -0.047);
    band(f, q.vein, 0.921, 0.228, 0.217, 0.021, -0.031);
    band(f, gold, 0.947, 0.235, 0.219, 0.009, -0.031);
    for (let i = 0; i < 7; i++)
      f.rock(i % 2 ? ochre : tin, 0, 0.325 + i * 0.071, -0.204 - i * 0.009, 0.133, 0.139, 0.081);
    return f;
  }
  function girdle(q) {
    const f = new Form();
    shell(f, hideBlack, [[-0.198, 0.173, 0.115], [-0.062, 0.274, 0.182], [0.101, 0.247, 0.178], [0.197, 0.207, 0.141]]);
    for (const [h, r, c] of [[0, 0.277, q.collar], [0.076, 0.265, leather], [0.166, 0.251, hideBlack]]) {
      band(f, c, h, r, 0.202, 0.05);
      band(f, h ? brass : ochre, h + 0.035, r + 0.005, 0.206, 0.008);
      for (let i = 0; i < 12; i++) {
        const a = tau * i / 12;
        f.rock(h ? gold : tin, sin(a) * r, h - 0.004, cos(a) * 0.204, 0.043, 0.049, 0.036, 0, a);
      }
    }
    f.box(steel, 0, 0.108, 0.217, 0.151, 0.159, 0.046, 0, 0, pi * 0.25);
    seal(f, 0, 0.109, 0.244, 0.077, q.enamel);
    // Loose ends stop above the moving thighs. A second skirt below
    // is deformed separately, around the actual knee positions.
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const x = (0.133 + i * 0.049) * d;
        const y = 0.054 - 0.129 * sin(i * 0.832), z = 0.172 - i * 0.022;
        f.hoop(i % 2 ? steel : gold, x, y, z, 0.053, 0.008, 0, 0.53 * (i % 2 ? 1 : -1), 0, 12);
      }
      for (let j = 0; j < 3; j++) {
        const y = -0.068 * j;
        f.box(j ? q.vein : q.plate, d * (0.263 + 0.019 * j), y, -0.016, 0.117, 0.128, 0.251, -0.076, 0, 0.207 * d);
        f.box(brass, d * (0.274 + 0.019 * j), y - 0.044, -0.017, 0.123, 0.019, 0.253, -0.076, 0, 0.207 * d);
      }
    }
    return f;
  }
  function boot(q) {
    const f = new Form();
    shell(f, hideBlack, [[-0.135, 0.126, 0.242, 0.073], [-0.083, 0.124, 0.245, 0.076],
      [0.01, 0.11, 0.171, 0.027], [0.118, 0.091, 0.109]], 16);
    shell(f, pitch, [[-0.158, 0.11, 0.224, 0.065], [-0.147, 0.132, 0.244, 0.073],
      [-0.12, 0.132, 0.251, 0.073]], 16);
    for (let j = 0; j < 5; j++) {
      const w = 0.237 - 0.013 * j, z = 0.056 + j * 0.056, y = -0.008 - j * 0.019;
      f.box(q.plate, 0, y, z, w, 0.083, 0.11, 0.275, 0, 0);
      f.box(j === 0 || j === 4 ? gold : tin, 0, y + 0.019, z + 0.039, w + 0.003, 0.026, 0.024, 0.314);
    }
    f.tip(brass, 0, -0.097, 0.367, 0.127, 0.169, 0.096, pi / 2);
    return f;
  }
  function leg(root, d, q) {
    const thigh = new Form(), calf = new Form();
    shell(thigh, chain, [
      [-0.748, 0.091, 0.099, 0.018], [-0.595, 0.114, 0.132], [-0.311, 0.139, 0.147],
      [-0.131, 0.148, 0.153], [0.013, 0.097, 0.106],
    ]);
    for (let j = 0; j < 3; j++) {
      const h = -0.173 - 0.13 * j, w = 0.161 - 0.012 * j;
      shell(thigh, j % 2 ? q.vein : q.plate,
        [[h - 0.148, w - 0.011, w + 0.003], [h - 0.123, w, w + 0.021], [h, w - 0.002, w]]);
      band(thigh, ochre, h - 0.125, w + 0.003, w + 0.026, 0.014);
    }
    shell(calf, q.plate, [[-0.738, 0.098, 0.103], [-0.661, 0.119, 0.128], [-0.582, 0.107, 0.104],
      [-0.415, 0.12, 0.124, -0.01], [-0.247, 0.147, 0.158, -0.019],
      [-0.171, 0.138, 0.156, -0.012], [-0.073, 0.108, 0.118]]);
    for (const [y, w] of [[-0.21, 0.151], [-0.534, 0.119], [-0.66, 0.121]]) {
      band(calf, leather, y, w, w + 0.013, 0.029, -0.011);
      band(calf, brass, y + 0.019, w + 0.004, w + 0.018, 0.008, -0.011);
    }
    thorn(calf, q.vein, tin, [
      [0, -0.682, 0.139, 0.013], [0, -0.441, 0.124, 0.047], [0, -0.218, 0.17, 0.077], [0, -0.043, 0.161, 0.039],
    ]);
    shell(calf, chain, [[-0.171, 0.114, 0.136], [0, 0.123, 0.133], [0.079, 0.099, 0.117]], 14);
    fender(calf, q, d);
    return { d, upper: joint(root, "覆铁裙甲", 0, 0, 0, thigh), lower: joint(root, "錾纹胫甲", 0, 0, 0, calf),
      foot: joint(root, "折片铁靴", 0, 0, 0, boot(q)), anchor: V() };
  }
  function fender(f, q, d) {
    shell(f, q.vein, [[-0.121, 0.082, 0.071, 0.061], [-0.027, 0.141, 0.149, 0.069],
      [0.068, 0.133, 0.139, 0.058], [0.138, 0.047, 0.043, 0.066]], 14);
    f.rock(steel, 0, 0.027, 0.192, 0.161, 0.233, 0.089);
    pin(f, gold, 0, 0.023, 0.239, 0.022);
    f.hoop(brass, 0.132 * d, -0.018, 0.05, 0.075, 0.012, 0, pi / 2, 0, 14);
    f.rock(tin, 0.132 * d, -0.018, 0.05, 0.071, 0.099, 0.108);
  }
  function spaulder(d, q) {
    const f = new Form();
    shell(f, q.vein, [
      [-0.128, 0.178, 0.206, 0, d * 0.021], [-0.049, 0.216, 0.231, 0, d * 0.014],
      [0.089, 0.213, 0.237, 0, d * 0.018], [0.143, 0.172, 0.204],
      [0.172, 0.051, 0.114], [0.177, 0, 0],
    ]);
    band(f, brass, 0.084, 0.238, 0.245, 0.015);
    band(f, pitch, -0.093, 0.219, 0.224, 0.017);
    for (let j = 0; j <= 6; j++) {
      const a = j * pi / 6;
      f.rock(j % 3 === 0 ? gold : tin, d * 0.229 * sin(a), 0.027, 0.241 * cos(a),
        0.033, 0.031, 0.036, 0, a * d);
    }
    if (d === 1) {
      for (let i = -1; i <= 1; i++) {
        const z = i * 0.119;
        thorn(f, i ? steel : q.vein, i ? tin : brass, [
          [0.017, 0.109, z, 0.081], [0.084, 0.19, z, 0.077], [0.171, 0.277, z * 1.156, 0.054],
          [0.209, 0.345 + (i ? 0 : 0.092 + q.k * 0.041), z * 1.34 - 0.034, 0.002],
        ]);
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const u = i / 2;
        f.hoop(ochre, -0.174 - 0.028 * u, 0.021 - 0.08 * u, -0.13 + u * 0.232, 0.085, 0.019,
          pi * 0.5, 0.341, -0.243, 16);
      }
    }
    return f;
  }
  function glove(d) {
    // Fingers curl around the same origin used by the winding handle.
    const f = new Form();
    f.box(hideBlack, d * 0.045, -0.007, -0.018, 0.092, 0.189, 0.133, 0, 0, d * 0.046);
    f.box(steel, d * 0.091, 0.008, -0.01, 0.042, 0.164, 0.134);
    f.rock(ochre, d * 0.115, 0.013, -0.011, 0.031, 0.101, 0.081);
    for (let i = 0; i < 4; i++) {
      const y = 0.069 - i * 0.047;
      const w = 1 - (i === 3 ? 0.16 : 0.027 * i);
      const a = [d * 0.076, y, 0.046];
      const b = [d * 0.028, y - 0.004, 0.096 * w];
      const c = [-d * 0.039, y - 0.011, 0.083 * w];
      const e = [-d * 0.064, y - 0.024, 0.029];
      thread(f, hideBlack, 0.028, a, b, c, e);
      for (const [p, q] of [[a, b], [b, c], [c, e]]) f.beam(steel, p, q, 0.048, 0.049);
      f.rock(i === 1 ? gold : tin, b[0], b[1], b[2] + 0.018, 0.044, 0.037, 0.032);
    }
    thread(f, leather, 0.036, [0.046 * d, 0.062, -0.041], [-0.066 * d, 0.076, -0.033], [-0.087 * d, 0.042, 0.051]);
    f.rock(ochre, -0.077 * d, 0.067, 0.013, 0.064, 0.077, 0.109);
    return f;
  }
  function arm(root, d, q) {
    const arm = new Form(), vambrace = new Form();
    shell(arm, chain, [[-0.618, 0.079, 0.089], [-0.548, 0.088, 0.092], [-0.301, 0.123, 0.129],
      [-0.138, 0.134, 0.133], [0.061, 0.113, 0.103]]);
    for (let j = 0; j < 3; j++) {
      const y = -0.181 - j * 0.079, w = 0.174 - j * 0.016;
      shell(arm, j ? q.plate : q.vein,
        [[y - 0.066, w, w * 1.08], [y - 0.028, w, w * 1.06], [y + 0.057, w - 0.026, w - 0.006]], 16);
      band(arm, j ? tin : brass, y - 0.069, w + 0.003, w * 1.11, 0.011);
    }
    band(arm, leather, -0.457, 0.113, 0.116, 0.044);
    band(arm, brass, -0.482, 0.114, 0.117, 0.009);
    shell(vambrace, chain, [[-0.518, 0.068, 0.078], [-0.179, 0.103, 0.099],
      [-0.033, 0.116, 0.127], [0.057, 0.104, 0.106], [0.093, 0.036, 0.081]]);
    shell(vambrace, q.vein, [[-0.455, 0.076, 0.079], [-0.334, 0.093, 0.098],
      [-0.176, 0.132, 0.138], [-0.138, 0.133, 0.139], [-0.081, 0.097, 0.107]]);
    band(vambrace, ochre, -0.143, 0.137, 0.145, 0.03);
    for (let i = 0; i < 3; i++) {
      const y = -0.381 - i * 0.047, w = 0.096 - 0.003 * i;
      band(vambrace, i === 1 ? gold : iron, y, w, w + 0.008, 0.027, 0, 12);
    }
    for (const z of [-0.05, 0, 0.05]) {
      thread(vambrace, z ? pitch : brass, z ? 0.009 : 0.013, [d * 0.081, -0.382, z],
        [d * 0.114, -0.26, z], [d * 0.119, -0.176, z]);
    }
    vambrace.hoop(brass, d * 0.103, 0, -0.031, 0.07, 0.018, 0, pi / 2, 0, 12);
    vambrace.rock(steel, d * 0.096, 0, -0.031, 0.121, 0.109, 0.119);
    if (d === -1) {
      // Wound cable on the striking arm. The exposed terminal link
      // sits beyond the knuckles, on the head of the handle.
      for (let i = 0; i < 3; i++) {
        const r = 0.127 - 0.017 * i;
        for (let j = 0; j < 8; j++) {
          const a = tau * (j + i * 0.51) / 8;
          vambrace.hoop(i % 2 ? brass : tin, r * cos(a), -0.183 - i * 0.075, r * sin(a),
            0.046, 0.009, j % 2 ? 1.246 : 0.244, -a, 0, 9);
        }
      }
    }
    return { d, upper: joint(root, "鱼鳞上臂", 0, 0, 0, arm),
      lower: joint(root, d < 0 ? "缠索臂铠" : "鸦喙臂铠", 0, 0, 0, vambrace),
      grip: joint(root, "合指护拳", 0, 0, 0, glove(d)),
      pauldron: joint(root, d < 0 ? "断索肩甲" : "尖塔肩甲", 0, 0, 0, spaulder(d, q)),
      socket: V() };
  }
  function staff(q) {
    const f = new Form();
    f.turn(hideBlack, 0, 0, 0, [[-0.306, 0.039], [-0.271, 0.048], [0.176, 0.039], [0.297, 0.067]], 1, 12);
    for (let n = 0; n < 8; n++) band(f, n % 2 ? leather : seam, -0.197 + 0.05 * n, 0.048, 0.048, 0.009, 0, 10);
    band(f, brass, -0.19, 0.063, 0.063, 0.013);
    f.rock(ochre, 0, -0.292, 0, 0.124, 0.174, 0.124);
    f.turn(q.vein, 0, 0, 0, [[0.128, 0.062], [0.147, 0.112], [0.208, 0.125],
      [0.25, 0.096], [0.304, 0.105], [0.335, 0.074], [0.359, 0.062], [0.369, 0]], 1, 16);
    band(f, gold, 0.197, 0.128, 0.128, 0.016);
    band(f, brass, 0.304, 0.112, 0.112, 0.016);
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4;
      f.rock(q.light, 0.116 * sin(a), 0.241, 0.116 * cos(a), 0.032, 0.047, 0.028);
    }
    f.hoop(brass, 0, bones.shank - 0.068, 0, 0.093, 0.023, 0, 0, 0, 20);
    return f;
  }
  // Hollow, banded iron. Its local +Y points back towards the last link.
  // Even at the closest camera distance the core is visible through
  // separate bars, along with a pair of toothed octagonal tires.
  function head(q) {
    const f = new Form();
    f.turn(iron, 0, 0, 0, [[-0.36, 0.036], [-0.31, 0.131], [-0.226, 0.184], [0.232, 0.194],
      [0.306, 0.144], [0.374, 0.066], [0.384, 0]], 1, 16);
    f.turn(q.light, 0, 0, 0, [[-0.166, 0.205], [-0.071, 0.223],
      [0.064, 0.223], [0.166, 0.205]], 1, 16);
    for (const d of sides) {
      band(f, q.plate, 0.188 * d, 0.331, 0.331, 0.064);
      band(f, gold, 0.219 * d, 0.346, 0.346, 0.018);
      band(f, tin, 0.142 * d, 0.34, 0.34, 0.016);
      band(f, ochre, 0.264 * d, 0.247, 0.247, 0.023);
      for (let i = 0; i < 8; i++) {
        const a = tau * (i + d * 0.25) / 8;
        const x = sin(a), z = cos(a);
        f.beam(steel, [x * 0.139, d * 0.315, z * 0.139], [x * 0.306, d * 0.22, z * 0.306], 0.072);
        f.rock(ochre, x * 0.337, d * 0.177, z * 0.337, 0.083, 0.075, 0.091, 0, a);
        if (!(i % 2) || q.k === 2) {
          const t = new T.Quaternion().setFromEuler(new T.Euler(pi / 2 - d * 0.31, a, 0, "YXZ"));
          f.tip(edge, x * 0.366, d * 0.204, z * 0.366, 0.091, 0.142, 0.085, t);
          f.rod(steel, x * 0.337, d * 0.196, z * 0.337, 0.113, 0.057, 0.113, t);
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12;
      const radial = (r, h) => [r * sin(a), h, r * cos(a)];
      f.beam(q.vein, radial(0.297, -0.19), radial(0.297, 0.19), 0.089, 0.086);
      f.beam(brass, radial(0.336, -0.151), radial(0.336, 0.151), 0.027);
      f.rock(i % 2 === 0 ? q.pale : tin, ...radial(0.337, 0), 0.081, 0.16, 0.081, 0, a);
      f.rock(i % 2 === 0 ? q.light : steel, ...radial(0.37, 0), 0.041, 0.074, 0.025, 0, a);
      for (const d of sides) {
        f.rock(gold, ...radial(0.337, d * 0.183), 0.04, 0.04, 0.04);
        f.beam(iron, radial(0.224, d * 0.286), radial(0.118, d * 0.342), 0.051);
      }
    }
    f.hoop(ochre, 0, 0.371, 0, 0.081, 0.028);
    f.hoop(edge, 0, 0.403, 0, 0.067, 0.015, 0, pi / 2);
    f.turn(steel, 0, 0, 0, [[-0.415, 0], [-0.355, 0.129], [-0.311, 0.151]], 1, 8);
    const group = f.bake();
    group.name = "曳锚锤";
    return group;
  }
  function build(actor, root, k) {
    const q = palette(k);
    const hip = joint(root, "扣带", 0, 0, 0, girdle(q));
    const body = joint(root, "潮拱胸甲", 0, 0, 0, spine(q));
    const mask = joint(body, "封口盔", 0, 1.115, 0.072, visage(q));
    const wheel = joint(body, "残轮", 0, 1.156, -0.247, rose(q));
    const legs = sides.map((d) => leg(root, d, q));
    const arms = sides.map((d) => arm(root, d, q));
    const handle = joint(arms[0].grip, "卷索锤柄", 0, 0, 0, staff(q));
    const p = { ...Art.plates.palette([1, 3, 2][k], q.fire, 2),
      trim: brass, inlay: q.enamel, gold, dark: pitch };
    for (const { d, pauldron } of arms)
      Art.plates.pin(actor, pauldron, p, d, [0.063 * d, 0.046, 0.227], [-0.194, d * 0.276, -d * 0.087], 0.544);
    Art.plates.pin(actor, body, p, 0, [0, 0.541, 0.308], [0.099, 0.005, 0], 0.684);
    for (const [i, a] of actor.userData.plates) a.node.name = ["链扣", "铁印", "鸦扣"][i + 1];
    return { q, hip, body, mask, wheel, legs, arms, handle, root, k };
  }
  return { build, bones, head, palette };
})();
