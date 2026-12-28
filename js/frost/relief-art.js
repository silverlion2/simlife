"use strict";
// +Z points to the gate. Origin on the road below the axle. Both the
// war table and a moving convoy can own separate full-size instances.
Art.relief = (() => {
  const { T, Form, tile, alloy, chased, lacquer, pelt, hide, lit, pi, tau } = Art;
  const { mount } = Art.craft;
  const { abs, max, min, sin, cos, sqrt } = Math;
  const half = pi / 2, sides = [-1, 1], radius = 0.434, gauge = 0.686, porterZ = -1.456;
  const clamp = (x) => min(1, max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);
  const boards = [tile(0, 0xfce2bc), tile(0, 0xdcb691), tile(0, 0xb48972), tile(0, 0xa67561)];
  const oak = boards[2], ash = boards[0], wood = boards[1];
  const iron = alloy(0x3b3840), steel = alloy(0x879490), brass = chased(0xb47631);
  const plate = chased(0xebbb6a), leather = hide(0x633721), cord = hide(0xc3a06e);
  const wax = lacquer(0x9a3028);
  const field = [0xce872b, 0x238888, 0x9a2827], lining = [0xffe38f, 0x96faf2, 0xffbea1];
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  // The iron tyre and both edges of the timber rim are annuli. Open
  // spaces between the spokes show the opposite wheel turning in step.
  function wheel(parent, d, id) {
    const f = new Form();
    const ring = (paint, r, width, depth, trim = 0) => {
      const a = depth * 0.5, b = width * 0.5;
      f.turn(paint, d * trim, 0, 0, [
        [-a, r - b], [-a, r + b - 0.005], [-a * 0.81, r + b],
        [a * 0.81, r + b], [a, r + b - 0.005], [a, r - b], [-a, r - b],
      ], 1, 36, 0, 0, half);
    };
    ring(iron, radius - 0.012, 0.024, 0.114);
    ring(steel, 0.416, 0.009, 0.118);
    ring(wood, 0.382, 0.064, 0.094);
    ring(alloy(field[id]), 0.378, 0.027, 0.098);
    ring(iron, 0.355, 0.013, 0.099);
    const turn = (paint, x, r, depth) => f.rod(paint, d * x, 0, 0, r * 2, depth, r * 2, 0, 0, half);
    turn(iron, 0, 0.081, 0.195);
    turn(oak, 0.028, 0.113, 0.106);
    turn(brass, 0.076, 0.103, 0.028);
    turn(iron, 0.093, 0.072, 0.022);
    turn(plate, 0.109, 0.039, 0.022);
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12, y = cos(a), z = sin(a);
      f.box(i % 2 ? ash : wood, 0, y * 0.225, z * 0.225, 0.053, 0.278, 0.037, a);
      f.box(iron, 0, y * 0.13, z * 0.13, 0.061, 0.056, 0.046, a);
      if (!(i % 2)) {
        f.box(iron, d * 0.049, y * 0.383, z * 0.383, 0.015, 0.058, 0.048, a);
        f.rod(plate, d * 0.061, y * 0.381, z * 0.381, 0.023, 0.014, 0.023, 0, 0, half);
        f.rod(steel, d * 0.095, y * 0.088, z * 0.088, 0.014, 0.014, 0.014, 0, 0, half);
      }
    }
    const hub = mount(parent, f, d * gauge, radius, 0);
    hub.name = d < 0 ? "near-wheel" : "off-wheel";
    return hub;
  }

  function chassis(frame, id) {
    const f = new Form();
    f.rod(iron, 0, -0.012, 0, 0.127, 1.394, 0.127, 0, 0, half);
    f.box(oak, 0, 0.056, 0, 1.186, 0.111, 0.153);
    for (const d of sides) {
      const x = d * 0.408;
      f.box(oak, x, 0.128, 0.063, 0.096, 0.091, 1.888);
      f.box(iron, x, 0.067, 0, 0.124, 0.201, 0.12);
      for (const z of [-0.71, 0.831]) {
        f.rod(brass, x, 0.074, z, 0.069, 0.018, 0.069);
        f.box(iron, x, 0.125, z, 0.113, 0.105, 0.068);
      }
      f.beam(oak, [x, 0.13, -0.345], [d * 0.234, 0.361, -1.119], 0.085, 0.077);
      f.beam(iron, [x, 0.111, 0.139], [d * 0.292, 0.246, -0.869], 0.036, 0.044);
      f.rod(brass, d * 0.234, 0.361, -1.11, 0.093, 0.053, 0.093, half);
      f.rod(leather, d * 0.234, 0.361, -1.207, 0.054, 0.174, 0.054, half);
      f.rod(plate, d * 0.234, 0.361, -1.296, 0.069, 0.022, 0.069, half);
    }
    for (let i = 0; i < 10; i++) {
      const z = 0.185 * i - 0.744;
      f.box(boards[i % 4], 0, 0.188, z, 1.126, 0.062, 0.181);
    }

    for (const d of sides) {
      for (const z of [-0.781, 0.223, 0.967]) {
        const x = d * 0.554;
        f.box(oak, x, 0.318, z, 0.076, 0.456, 0.077);
        f.box(iron, x, 0.54, z, 0.089, 0.058, 0.091);
        f.box(iron, x, 0.17, z, 0.083, 0.116, 0.086);
        for (const h of [0.152, 0.291, 0.43, 0.54])
          f.rod(h > 0.4 ? plate : steel, d * 0.604, h, z, 0.027, 0.022, 0.027, 0, 0, half);
      }
      f.box(boards[0], d * 0.512, 0.294, 0.091, 0.047, 0.132, 1.821);
      f.box(boards[2], d * 0.512, 0.428, 0.091, 0.045, 0.121, 1.81);
      f.box(lacquer(field[id]), d * 0.535, 0.445, 0.091, 0.014, 0.046, 1.81);
      f.box(iron, d * 0.523, 0.507, 0.091, 0.067, 0.037, 1.831);
      for (const z of [-0.752, 0.954]) {
        f.beam(iron, [d * 0.561, 0.221, z], [d * 0.561, 0.493, z * 0.678], 0.034, 0.021);
        f.hoop(brass, d * 0.605, 0.4, z, 0.054, 0.009, 0, half, 0, 14);
      }
    }
    for (const z of [-0.788, 0.983]) {
      const d = Math.sign(z);
      f.box(oak, 0, 0.289, z, 0.994, 0.13, 0.06);
      f.box(wood, 0, 0.423, z, 0.994, 0.122, 0.061);
      f.box(iron, 0, 0.504, z, 1.052, 0.04, 0.079);
      f.box(lacquer(field[id]), 0, 0.439, z + d * 0.029, 0.976, 0.045, 0.014);
      for (const side of sides) {
        f.box(iron, side * 0.41, 0.343, z + d * 0.037, 0.047, 0.351, 0.036);
        for (const y of [0.276, 0.413]) f.rod(plate, side * 0.41, y, z + d * 0.057, 0.024, 0.018, 0.024, half);
      }
    }
    for (const x of [-0.435, 0.435]) {
      f.box(iron, x, 0.379, 1.041, 0.105, 0.199, 0.066);
      f.box(lit(lining[id]), x, 0.38, 1.077, 0.074, 0.125, 0.043);
      for (const y of [0.317, 0.436]) f.box(brass, x, y, 1.089, 0.086, 0.018, 0.037);
    }
    // A folded weather sheet over the rear rail. Even above the field
    // camera, the colour is visible when the mast is behind the load.
    for (const d of sides) {
      const cloth = pelt(field[id]);
      const hem = (k, v) => [d * (0.581 + sin(k * 2.841) * 0.009 + v * 0.012),
        0.541 - v * (0.218 + 0.027 * cos(k * 0.892)), -0.666 + k * 0.074];
      for (let j = 0; j < 6; j++) {
        const a = hem(j, 0), b = hem(j + 1, 0);
        f.face(cloth, [a, b, [d * 0.478, 0.529, b[2]], [d * 0.478, 0.529, a[2]]]);
        for (const [u, v] of [[0, 0.776], [0.776, 0.848], [0.848, 1]]) {
          const pts = [hem(j, u), hem(j, v), hem(j + 1, v), hem(j + 1, u)];
          f.face(u === 0.776 ? 0xe3bf7a : cloth, d < 0 ? pts : pts.reverse());
        }
      }
      for (const k of [1, 5]) {
        const a = hem(k, 0), b = hem(k, 0.924);
        f.beam(leather, [a[0] + d * 0.017, a[1] + 0.009, a[2]], [b[0] + d * 0.017, b[1], b[2]], 0.017, 0.034);
        f.box(brass, d * 0.621, 0.413, a[2], 0.019, 0.049, 0.051);
      }
    }
    mount(frame, f);
  }

  // A bright badge on both faces of the pennon. The same silhouettes
  // are legible on the dark road and at the winter commander's table.
  function emblem(f, id, d) {
    const z = d * 0.016, ink = lit(id === 0 ? 0xffeeb6 : id === 1 ? 0xc1fff9 : 0xffdb8a);
    const stroke = (x, y, dx, dy, r) => f.beam(ink, [x, y, z], [dx, dy, z], r, 0.009);
    if (!id) {
      stroke(0, -0.352, 0, -0.114, 0.019);
      for (const sign of sides) for (let i = 0; i < 3; i++) {
        const y = -0.304 + i * 0.063;
        stroke(sign * 0.013, y, sign * (0.084 - i * 0.012), y + 0.058, 0.034);
      }
      f.box(ink, 0, -0.112, z, 0.043, 0.052, 0.014, 0, 0, pi / 4);
    } else if (id === 1) {
      stroke(-0.072, -0.343, 0.06, -0.146, 0.041);
      f.box(ink, 0.041, -0.153, z, 0.203, 0.083, 0.017, 0, 0, -0.593);
      f.box(ink, -0.041, -0.097, z, 0.053, 0.104, 0.017, 0, 0, -0.593);
    } else {
      for (const sign of sides) stroke(sign * 0.103, -0.266, sign * 0.073, -0.324, 0.021);
      f.box(ink, 0, -0.328, z, 0.183, 0.029, 0.012);
      f.turn(ink, 0, -0.208, z, [[-0.07, 0], [-0.038, 0.065], [0.019, 0.062], [0.086, 0.023], [0.134, 0]],
        0.2, 8, 0, 0, -0.215);
      f.box(field[id], 0, -0.23, z * 2, 0.038, 0.047, 0.009, 0, 0, pi / 4);
    }
  }
  function standard(frame, id) {
    const pole = group(frame, -0.418, 0.216, 0.872);
    const bar = new Form();
    bar.rod(oak, 0, 0.574, 0, 0.046, 1.186, 0.046);
    for (const y of [0.305, 0.372, 1.09, 1.151]) bar.rod(brass, 0, y, 0, 0.061, 0.046, 0.061);
    bar.tip(plate, 0, 1.185, 0, 0.077, 0.112, 0.077);
    bar.rod(brass, 0.211, 1.102, 0, 0.034, 0.503, 0.034, 0, 0, half);
    bar.orb(plate, 0.473, 1.102, 0, 0.055, 0.055, 0.055);
    mount(pole, bar);
    const f = new Form(), silk = pelt(field[id]);
    f.box(silk, 0, -0.188, 0, 0.384, 0.376, 0.017);
    for (const d of sides) {
      f.box(silk, d * 0.103, -0.374, 0, 0.133, 0.131, 0.013, 0, 0, pi / 4);
      f.box(plate, d * 0.172, -0.2, 0, 0.015, 0.364, 0.025);
      f.box(plate, d * 0.104, -0.367, 0, 0.063, 0.067, 0.021, 0, 0, pi / 4);
      emblem(f, id, d);
    }
    for (let k = -2; k <= 2; k++) f.hoop(plate, 0.079 * k, 0.011, 0, 0.024, 0.008, 0, half, 0, 10);
    const cloth = mount(pole, f, 0.249, 1.092, 0);
    return { pole, cloth };
  }

  // The goods are packed from the planked floor upwards. The lashings
  // run above their cargo and tie back into the iron eyes of the cart.
  function grain(f, x, z, h, dye) {
    const sack = pelt(dye);
    f.turn(sack, x, 0, z, [
      [0, 0], [0.018, 0.166], [0.197 * h, 0.203], [0.454 * h, 0.224], [0.672 * h, 0.197],
      [0.823 * h, 0.124], [0.879 * h, 0.054], [h, 0.095], [h - 0.014, 0],
    ], 0.907, 13);
    for (const d of sides) {
      f.sweep(pelt(0x956a43), [[x + 0.149 * d, 0.048, z + 0.073, 0.006],
        [x + 0.204 * d, h * 0.423, z + 0.073, 0.007], [x + 0.179 * d, h * 0.66, z + 0.071, 0.006],
        [x + 0.011 * d, h * 0.892, z + 0.057, 0.011]], 5);
      f.beam(sack, [x + 0.054 * d, h * 0.784, z - 0.109], [x + 0.025 * d, h * 0.868, z - 0.056], 0.031, 0.014);
    }
    for (const y of [0.872, 0.894]) f.hoop(cord, x, y * h, z, 0.065, 0.014, half, 0, 0, 14);
    // Bunched canvas below the twine, an irregular folded mouth and a
    // knotted retaining loop. Alternate the seams around each bag.
    for (let j = 0; j < 10; j++) {
      const a = tau * j / 10 + 4.615 * x;
      const pt = (r, y, w) => [x + r * sin(a), y * h, z + r * cos(a) * 0.907, w];
      const shade = j % 3 ? sack : pelt(0x977145);
      f.sweep(shade, [pt(0.203, 0.622, 0.001), pt(0.176, 0.721, 0.014),
        pt(0.132, 0.812, 0.012), pt(0.061, 0.864, 0.007)], 5);
      f.sweep(sack, [pt(0.061, 0.911, 0.008), pt(0.082, 0.987 + 0.019 * cos(j * 2.217), 0.019)], 5);
    }
    f.rod(0x67442a, x, h, z, 0.114, 0.008, 0.111);
    f.sweep(cord, [[x, h * 0.884, z + 0.051, 0.01], [x + 0.081, h * 0.912, z + 0.117, 0.011],
      [x + 0.112, h * 0.865, z + 0.107, 0.01], [x + 0.028, h * 0.876, z + 0.059, 0.009],
      [x - 0.006, h * 0.789, z + 0.131, 0.008]]);
    f.rod(wax, x, h * 0.828, z + 0.119, 0.058, 0.014, 0.058, half);
    for (let i = -1; i <= 1; i++) f.rod(plate, x + i * 0.009, h * 0.828, z + 0.127, 0.004, 0.018, 0.004, 0, 0, i * 0.37);
  }
  function cask(f, x, z) {
    const profile = [[0, 0.162], [0.094, 0.189], [0.212, 0.2], [0.323, 0.19], [0.432, 0.166]];
    for (let i = 0; i < 14; i++) {
      const a = tau * i / 14 - 0.002, b = a + tau / 14 - 0.011;
      const pt = (j, t) => [x + profile[j][1] * sin(t), profile[j][0], z + profile[j][1] * cos(t)];
      for (let j = 0; j < 4; j++)
        f.face(boards[(i * 11) % 3], [pt(j, a), pt(j, b), pt(j + 1, b), pt(j + 1, a)]);
    }
    for (const [y, r] of [[0.043, 0.182], [0.157, 0.201], [0.286, 0.2], [0.397, 0.183]]) {
      f.turn(iron, x, y, z, [[-0.016, r], [0.016, r]], 1, 16);
      f.hoop(steel, x, y + 0.015, z, r, 0.003, half, 0, 0, 15);
    }
    f.rod(oak, x, 0.412, z, 0.323, 0.034, 0.323);
    // A pried-back lid shows the salt and the silver fish tops.
    for (let k = 0; k < 3; k++) {
      const dx = x + k * 0.061 - 0.085, s = k === 1 ? -1 : 1;
      f.orb(alloy(0xa7bac2), dx, 0.425, z, 0.054, 0.055, 0.201);
      f.orb(iron, dx, 0.442, z + s * 0.064, 0.014, 0.016, 0.016);
      f.box(steel, dx, 0.436, z - s * 0.089, 0.049, 0.02, 0.032, 0, 0.212);
    }
    f.box(wood, x + 0.081, 0.466, z, 0.12, 0.018, 0.273, 0, 0, -0.169);
    f.box(iron, x + 0.081, 0.478, z - 0.059, 0.116, 0.017, 0.028, 0, 0, -0.169);
  }
  function provisions(f) {
    grain(f, -0.224, -0.506, 0.749, 0xdab576);
    grain(f, 0.223, -0.514, 0.635, 0xad8660);
    grain(f, 0.209, -0.087, 0.768, 0xdcc298);
    grain(f, -0.21, -0.067, 0.564, 0xcfa270);
    cask(f, -0.231, 0.549);
    f.box(oak, 0.215, 0.118, 0.537, 0.483, 0.226, 0.678);
    for (const d of sides) {
      for (let k = 0; k < 5; k++) {
        const color = k % 2 ? 0xac7541 : 0xe8b27a, y = 0.135 + k * 0.044;
        f.box(color, 0.216 + d * 0.222, y, 0.556, 0.029, 0.042, 0.639);
        f.box(color, 0.216, y, 0.557 + d * 0.311, 0.45, 0.042, 0.033);
      }
      for (const t of sides) f.rod(cord, d * 0.219 + 0.217, 0.187, 0.557 + t * 0.302, 0.034, 0.36, 0.034);
    }
    const bun = (x, y, z, a) => {
      f.orb(pelt(0xdd8c42), x, y, z, 0.169, 0.134, 0.361, 0, a);
      for (let j = -1; j <= 1; j++) {
        const r = j * 0.081;
        f.orb(0xffcc77, x + sin(a) * r, y + 0.061 - abs(j) * 0.007, z + cos(a) * r,
          0.105, 0.017, 0.022, 0, a + 0.272);
      }
    };
    for (const d of sides) bun(0.215 + 0.098 * d, 0.312, 0.457, d * 0.071);
    bun(0.216, 0.303, 0.729, half);
    bun(0.204, 0.411, 0.57, 0.399);
    f.sweep(cord, [[-0.556, 0.206, -0.583, 0.016], [-0.398, 0.592, -0.444, 0.017],
      [-0.208, 0.677, -0.419, 0.017], [0.299, 0.637, -0.279, 0.017], [0.562, 0.202, -0.153, 0.018]]);
  }

  function joinery(f) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = -0.326 + i * 0.165, y = 0.093 + 0.177 * j;
      const z = 0.147 + 0.041 * cos(i + 2 * j);
      f.box(boards[(i + j * 2) % 3], x, y, z, 0.161, 0.166, 1.504);
      for (const s of sides) {
        f.box(0xb5824d, x, y, z + 0.754 * s, 0.146, 0.158, 0.008);
        f.hoop(0x814323, x + 0.014, y - 0.011, z + s * 0.761, 0.039, 0.004, 0, 0, 0, 9);
      }
    }
    for (const z of [-0.396, 0.626]) {
      for (const d of sides) f.box(iron, -0.161 + 0.257 * d, 0.179, z, 0.032, 0.374, 0.087);
      f.box(iron, -0.161, 0.362, z, 0.533, 0.026, 0.087);
      for (const x of [-0.362, 0.037]) f.rod(steel, x, 0.378, z, 0.034, 0.023, 0.034);
    }
    for (const d of sides) for (let i = 0; i < 4; i++) {
      const x = 0.284 + d * 0.077, y = i * 0.089 + 0.039;
      f.box(alloy(i % 2 ? 0x666677 : 0x4f5257), x, y, 0.564, 0.146, 0.082, 0.582);
      f.box(steel, x, y + 0.042, 0.574, 0.125, 0.01, 0.56);
    }
    f.box(oak, 0.283, 0.221, -0.278, 0.34, 0.449, 0.838);
    for (const d of sides) {
      f.box(ash, 0.283 + d * 0.147, 0.451, -0.274, 0.035, 0.058, 0.835);
      f.box(iron, 0.286, 0.229, -0.279 + 0.368 * d, 0.363, 0.472, 0.038);
    }
    // A gate mallet, a narrow scale and the teeth of a framing saw.
    f.beam(ash, [0.094, 0.46, -0.543], [-0.238, 0.442, 0.592], 0.059, 0.059, true);
    f.box(iron, 0.058, 0.468, -0.426, 0.415, 0.175, 0.186, 0, -0.282);
    for (const d of sides) f.box(steel, 0.058 + d * 0.192, 0.469, -0.426 + d * 0.056,
      0.05, 0.192, 0.19, 0, -0.282);
    f.box(steel, -0.293, 0.407, 0.09, 0.169, 0.022, 1.326);
    for (let k = 0; k < 20; k++) f.box(steel, -0.369, 0.407, k * 0.048 - 0.301, 0.031, 0.017, 0.032, 0, pi / 4);
    f.box(leather, -0.297, 0.446, -0.524, 0.211, 0.086, 0.165);
    f.box(brass, 0.29, 0.507, 0.01, 0.082, 0.026, 1.251);
    for (let k = 0; k < 12; k++) f.box(iron, 0.263, 0.522, k * 0.094 - 0.468, 0.026, 0.01, 0.007);
    const line = [];
    for (let i = 0; i <= 96; i++) {
      const a = tau * i / 19;
      line.push([0.27 + 0.142 * sin(a), 0.386 + i * 0.00229, 0.518 + 0.165 * cos(a), 0.024]);
    }
    line.push([0.446, 0.571, 0.612, 0.023], [0.499, 0.471, 0.496, 0.022],
      [0.577, 0.237, 0.458, 0.022], [0.598, 0.111, 0.477, 0.021]);
    f.sweep(cord, line, 7);
    for (const z of [0.377, 0.669])
      f.beam(leather, [0.265, 0.609, z], [0.265, 0.361, z], 0.046, 0.091);
  }

  function lampOil(f) {
    for (const x of [-0.206, 0.21]) {
      const glazed = lacquer(x < 0 ? 0x44616d : 0x963e24), z = 0.588 - 0.36 * x;
      f.turn(glazed, x, 0, z, [[0, 0], [0, 0.131], [0.188, 0.196], [0.352, 0.178],
        [0.448, 0.114], [0.482, 0.074], [0.536, 0.104], [0.579, 0.096], [0.578, 0]], 1, 18);
      for (const [y, r] of [[0.162, 0.19], [0.298, 0.192], [0.475, 0.09]]) f.hoop(brass, x, y, z, r, 0.012, half);
      for (const d of sides) f.sweep(glazed, [[x, 0.462, z + d * 0.086, 0.022],
        [x, 0.435, z + d * 0.166, 0.021], [x, 0.375, z + d * 0.219, 0.022],
        [x, 0.309, z + d * 0.156, 0.023]]);
      f.rod(wood, x, 0.594, z, 0.144, 0.05, 0.144);
      f.rod(wax, x, 0.621, z, 0.178, 0.021, 0.178);
      f.rod(plate, x, 0.632, z, 0.053, 0.015, 0.053);
      f.beam(cord, [x, 0.607, z + 0.067], [x, 0.331, z + 0.202], 0.015);
    }
    for (let i = 0; i < 4; i++) {
      const z = i < 2 ? -0.538 : -0.128, y = i % 2 ? 0.478 : 0.167;
      f.rod(pelt([0x70352c, 0xe7bf89, 0x263750, 0x824037][i]), 0, y, z, 0.325, 0.841, 0.325, 0, 0, half);
      for (const d of sides) {
        f.rod(pelt(0xb78b69), d * 0.425, y, z, 0.274, 0.02, 0.274, 0, 0, half);
        for (const r of [0.052, 0.088, 0.119]) f.hoop(leather, d * 0.438, y, z, r, 0.009, 0, half, 0, 15);
        f.turn(leather, d * 0.261, y, z, [[-0.032, 0.166], [0.032, 0.166]], 1, 14, 0, 0, half);
        f.box(brass, d * 0.263, y + 0.161, z, 0.081, 0.034, 0.072);
      }
    }
    f.box(oak, 0.412, 0.611, 0.161, 0.041, 1.188, 0.043);
    f.beam(iron, [0.412, 1.183, 0.161], [0.08, 1.183, 0.161], 0.033);
    f.beam(brass, [0.412, 0.968, 0.161], [0.226, 1.19, 0.161], 0.027);
  }
  function lantern(parent) {
    const f = new Form();
    f.hoop(brass, 0, -0.054, 0, 0.049, 0.012);
    f.rod(lit(0xffb545), 0, -0.246, 0, 0.184, 0.258, 0.184);
    for (const y of [-0.117, -0.367]) {
      f.rod(iron, 0, y, 0, 0.229, 0.052, 0.229);
      f.hoop(brass, 0, y, 0, 0.114, 0.012, half);
    }
    for (const d of sides) for (const k of sides) f.rod(brass, d * 0.071, -0.245, k * 0.071, 0.021, 0.247, 0.021);
    f.rod(plate, 0, -0.394, 0, 0.112, 0.039, 0.112);
    f.glow(0, -0.24, 0, 0xff8f30, 1.141, 0.451);
    return mount(parent, f, 0.097, 1.183, 0.161);
  }

  // All three escorts are adults. The town tailor's chest, hip and head
  // measurements are reused, with a short mantle, sash and working gloves.
  const jackets = [0x75422c, 0x1a4646, 0x662333];
  function coat(pivot, skull, id) {
    const f = new Form(), jacket = pelt(jackets[id]), facing = pelt(field[id]);
    f.turn(jacket, 0, 0, 0, [[0.647, 0.279], [0.692, 0.27], [0.857, 0.234], [0.997, 0.21],
      [1.103, 0.209], [1.267, 0.25], [1.372, 0.26], [1.429, 0.18], [1.459, 0.119], [1.488, 0.091]],
      0.711, 18);
    f.rod(Art.complexion(0x9c6246), 0, 1.475, 0, 0.181, 0.167, 0.171);
    f.turn(facing, 0, 0, 0, [[0.661, 0.282], [0.679, 0.278]], 0.717, 18);
    for (let j = 0; j < 12; j++) {
      const a = j * tau / 12;
      f.sweep(pelt(j % 2 ? jackets[id] : 0x301e25), [
        [0.274 * sin(a), 0.651, 0.201 * cos(a), 0.013],
        [0.266 * sin(a), 0.729, 0.191 * cos(a), 0.019],
        [0.225 * sin(a), 0.822, 0.171 * cos(a), 0.015],
        [0.219 * sin(a), 0.992, 0.142 * cos(a), 0.002],
      ], 5);
    }
    for (const d of sides) {
      f.sweep(leather, [[0.19 * d, 1.395, 0.081, 0.043], [0.134 * d, 1.237, 0.156, 0.041],
        [0.012 * d, 1.086, 0.164, 0.036], [-0.06 * d, 0.984, 0.144, 0.027]], 7);
      f.sweep(leather, [[0.19 * d, 1.401, -0.071, 0.039], [0.133 * d, 1.232, -0.149, 0.037],
        [0.017 * d, 1.078, -0.153, 0.03]], 7);
      f.box(brass, 0.124 * d, 1.238, 0.188, 0.082, 0.052, 0.017, 0, 0, -d * 0.461);
    }
    f.turn(leather, 0, 0, 0, [[0.983, 0.227], [1.058, 0.232]], 0.764, 15);
    for (const y of [0.991, 1.057]) f.turn(brass, 0, 0, 0, [[y, 0.235], [y + 0.008, 0.235]], 0.76, 15);
    f.box(plate, 0, 1.022, 0.184, 0.102, 0.082, 0.027);
    f.box(leather, 0, 1.022, 0.201, 0.078, 0.053, 0.013);
    f.box(brass, 0, 1.024, 0.211, 0.073, 0.014, 0.012);
    const wrap = id === 1 ? Art.links(0x495255) : pelt([0x402920, 0x3d3022, 0x262530][id]);
    f.turn(wrap, 0, 0, 0, [[1.299, 0.294], [1.346, 0.305], [1.404, 0.267], [1.465, 0.156], [1.468, 0.085]], 0.716, 17);
    f.turn(facing, 0, 0, 0, [[1.306, 0.301], [1.327, 0.313]], 0.727, 17);
    f.turn(facing, 0, 0, 0, [[1.379, 0.162], [1.409, 0.177], [1.489, 0.121], [1.514, 0.124], [1.515, 0.085]], 1.071, 14);
    f.rod(brass, 0.044, 1.357, 0.217, 0.089, 0.032, 0.089, half);
    f.rod(lacquer(field[id]), 0.044, 1.357, 0.239, 0.056, 0.018, 0.056, half);
    f.box(leather, -0.143, 0.957, -0.164, 0.171, 0.181, 0.116, 0.097, 0.341);
    f.box(0x7f5238, -0.164, 0.991, -0.223, 0.167, 0.092, 0.026, 0.08, 0.341);
    f.box(brass, -0.171, 0.959, -0.243, 0.053, 0.049, 0.016, 0.097, 0.341);
    // The coat pattern above is already in metres. Grade it directly
    // against the rider's shoulder and chin, never a second time.
    const shoulder = Art.neighbor.shoulder(skull, true);
    Art.neighbor.cut(f, 1, 1, 1, [
      [0.6, 0.586, 0.819, 0.84], [0.895, 0.884, 0.806, 0.851],
      [1, 1, 0.778, 0.795], [1.283, shoulder - 0.093, 0.806, 0.862],
      [1.377, shoulder, 0.821, 0.812], [1.515, shoulder + 0.117, 0.767, 0.789],
    ]);
    return mount(pivot, f, 0, -Art.neighbor.hip);
  }
  function escortFace(body, skull, id, close) {
    const style = [Art.complexion([0xbe7953, 0x8b5335, 0xe1a47f][id]),
      [0x492718, 0x17161b, 0x71321e][id], [0xb48163, 0x554132, 0xc88544][id],
      jackets[id], 0xe0b66f, 0x6e482d, [0x46311f, 0x211519, 0x37666f][id]];
    const features = Art.neighbor.traits(close), f = Art.neighbor.face(skull, style, -1, features);
    const head = mount(body, f);
    Art.neighbor.placeHead(head, skull, true);
    const eyes = mount(head, features.eyes), chin = mount(head, features.chin);
    const mouth = mount(head, features.mouth), brows = mount(head, features.brows);
    const pose = Art.visage.expressions(head, eyes, chin, mouth);
    return (time, phase, pace, run, hit, away) => {
      const slit = Art.visage.crewBlink(eyes, skull, time, id, false);
      pose?.(min(1, (1 - slit) / 0.924), sin(1.724 * time) * 0.48, 0.231 * run);
      brows.position.y = -0.002 * (hit + run);
      head.rotation.set(-0.139 * run - 0.049 * pace + 0.029 * sin(phase * 2) * pace,
        0.062 * sin(1.217 * time + id) + away * 0.411, -0.04 * hit);
    };
  }
  function sleeve(parent, d, skull, id) {
    const upper = new Form(), lower = new Form(), palm = new Form();
    const dye = pelt(jackets[id]), band = pelt(field[id]);
    upper.turn(dye, 0, 0, 0, [[-0.294, 0.058], [-0.252, 0.074], [-0.167, 0.079], [-0.053, 0.088],
      [0.013, 0.098], [0.063, 0.067], [0.078, 0]], 1, 12);
    upper.turn(band, 0, 0, 0, [[-0.136, 0.087], [-0.086, 0.093]], 1, 12);
    upper.turn(alloy(id === 1 ? 0x48555c : 0x654937), 0, 0, 0, [[-0.063, 0.109],
      [0.021, 0.106], [0.069, 0.079], [0.088, 0]], 1, 10);
    upper.turn(brass, 0, 0, 0, [[-0.065, 0.111], [-0.049, 0.111]], 1, 10);
    lower.orb(dye, 0, -0.009, 0, 0.16, 0.151, 0.149);
    lower.turn(leather, 0, 0, 0, [[-0.279, 0.041], [-0.234, 0.056], [-0.115, 0.068], [-0.049, 0.082]], 1, 12);
    for (const y of [-0.201, -0.093]) {
      const r = y < -0.14 ? 0.064 : 0.079;
      lower.turn(iron, 0, 0, 0, [[y - 0.019, r], [y + 0.019, r]], 1, 10);
      lower.box(brass, r * d, y, 0, 0.019, 0.043, 0.031);
    }
    palm.orb(leather, 0.006 * d, 0.028, -0.031, 0.09, 0.081, 0.122);
    palm.beam(leather, [-0.023 * d, 0.039, -0.037], [-0.033 * d, -0.019, 0.027], 0.031, 0.034, true);
    for (let j = 0; j < 4; j++) {
      const z = -0.035 + j * 0.022;
      palm.sweep(leather, [[d * 0.009, 0.041, z, 0.014], [d * 0.039, 0.027, z, 0.013],
        [d * 0.042, -0.017, z, 0.012], [d * 0.012, -0.039, z, 0.011]], 6);
    }
    const glove = mount(parent, palm, d * 0.234, 0.795, 0.249);
    const arm = Art.streetcraft.reach(parent, d, skull, upper, lower, glove);
    const tool = new T.Group(), aim = { side: d, grasp: 1, show: 1, tool };
    const running = new T.Vector3(), turn = new T.Quaternion();
    function grip(chest, frame, phase, leave) {
      // Solve both elbows to the actual vibrating handle, including roll.
      tool.position.set(d * 0.234, 0.361, -1.207).applyMatrix4(frame.matrix);
      tool.position.z -= porterZ;
      tool.quaternion.copy(frame.quaternion);
      if (leave > 0) {
        running.set(0.216 * d, 1.036 + 0.168 * d * sin(phase), 0.143 + 0.288 * d * sin(phase));
        tool.position.lerp(running, leave);
        tool.quaternion.slerp(turn, leave);
      }
      arm.move(chest, aim);
    }
    return { glove, grip, arm };
  }

  // Work in model metres. During stance the planted sole travels back by
  // exactly as much as the axle advances. The faster run lengthens the
  // stride and shortens contact. Toe, knee and heel clear the roadway.
  function footstep(leg, d, phase, stride, support, pace, run) {
    const q = phase / tau + (d < 0 ? 0.5 : 0), u = q - Math.floor(q);
    const heel = -0.067, toe = 0.19, sole = 0.098;
    const t = min(1, u / support), swing = max(0, (u - support) / (1 - support));
    const z = stride * support * 0.5;
    const back = 0.22 + run * 0.316, front = -0.132;
    const roll = pace * (swing ? back * cos(swing * pi * 0.5) + front * swing + run * 0.321 * sin(tau * swing)
      : front * (1 - ease(min(1, t * 4))) + back * ease(max(0, (t - 0.747) / 0.253)));
    const contact = roll > 0 ? toe : heel;
    const height = sole * cos(roll) + contact * sin(roll);
    const rock = contact * (1 - cos(roll)) + sole * sin(roll);
    const h = sin(pi * swing);
    const recovery = -z * cos(swing * pi) - (0.063 + run * 0.167) * sin(tau * swing);
    leg.shoe.position.set(d * (0.105 - 0.021 * run + 0.014 * h), height + h * pace * (0.098 + 0.179 * run),
      0.027 + d * 0.106 * (1 - pace) + rock + pace * (swing ? recovery : (1 - 2 * t) * z));
    leg.shoe.rotation.set(roll, d * (0.086 - 0.052 * run), 0, "YXZ");
    return swing === 0;
  }
  function escort(root, frame, id, close) {
    const skull = [0, 4, 2][id];
    const person = group(root, 0, 0, porterZ), pivot = group(person);
    person.name = "escort";
    person.userData.champion = close;
    const torso = coat(pivot, skull, id), look = escortFace(torso, skull, id, close);
    const arms = sides.map((d) => sleeve(person, d, skull, id));
    const { legs } = Art.streetcraft.teamster(person, skull, id);
    const skin = Art.articulate(person, false), drape = Art.streetcraft.drape(person, torso, legs);
    const chest = new T.Matrix4(), contact = [true, true];
    const shadow = Art.shadow(0.826, 1.142, 0.781);
    person.add(shadow);
    const soles = legs.map(() => {
      const patch = Art.shadow(0.279, 0.438, 0.89);
      person.add(patch);
      return patch;
    });
    let phase = 0, pace = 0, run = 0, distance = 0;
    function pose(time, travel, speed, shock, lost, exitSide, dt) {
      if (lost > 1.248) {
        person.visible = false;
        return;
      }
      person.visible = true;
      const letGo = ease(clamp(lost * 6.93)), sidestep = max(0, lost - 0.139);
      const retreat = sidestep * 3.49;
      person.rotation.y = exitSide * ease(clamp(sidestep * 5.1)) * (1.373 - 0.923 * ease(clamp(sidestep - 0.13)));
      person.position.x = exitSide * 1.51 * Math.tanh(retreat * 0.777);
      person.position.z = porterZ + 0.111 * retreat + max(0, retreat - 0.83);
      const delta = travel + retreat - distance;
      distance = travel + retreat;
      speed = sidestep ? 3.49 : speed;
      pace += (clamp(speed * 2) - pace) * (speed ? 1 : min(1, 9 * dt));
      run += (clamp((speed - 1.44) / 2.41) - run) * min(1, dt * 21);
      const stride = 1.201 + run * (0.751 + 0.141 * (speed - 1.32));
      const support = 0.531 - run * 0.262;
      phase = (phase + tau * delta / stride) % tau;
      const twist = sin(phase) * pace, bob = -cos(2 * phase) * pace;
      pivot.position.set(0.022 * twist, 0.923 + bob * (0.022 + run * 0.034) + 0.004 * sin(2.37 * time),
        -0.017 - 0.029 * run - 0.036 * shock);
      pivot.rotation.set(0.053 + 0.047 * pace + 0.158 * run - 0.102 * shock + 0.007 * sin(time * 1.747),
        -0.077 * twist + 0.021 * sin(1.431 * time), 0.033 * twist - 0.029 * shock);
      pivot.updateMatrix();
      let drop = 0;
      for (let i = 0; i < 2; i++) {
        const l = legs[i], d = sides[i];
        contact[i] = footstep(l, d, phase, stride, support, pace, run);
        l.hip.set(d * 0.088, 0, 0).applyMatrix4(pivot.matrix);
        const s = l.shoe.position, k = l.knee;
        const height = sqrt(max(0, (k.a + k.b - 0.001) ** 2 - (l.hip.x - s.x) ** 2 - (l.hip.z - s.z) ** 2));
        drop = max(drop, l.hip.y - s.y - height);
        soles[i].position.set(s.x, 0.015, s.z + 0.061);
        soles[i].material.opacity = clamp(1.142 - s.y * 3.174);
      }
      pivot.position.y -= drop;
      pivot.updateMatrix();
      torso.updateMatrix();
      for (const l of legs) l.plant(drop);
      chest.multiplyMatrices(pivot.matrix, torso.matrix);
      look(time, phase, pace, run, shock, letGo * exitSide);
      for (const arm of arms) arm.grip(chest, frame, phase, letGo);
      drape();
      skin();
    }
    return { person, pose, contact, arms, legs };
  }

  // Change vertex colours on this one frame, never the shared wood,
  // steel or cloth materials used by other vehicles in the same scene.
  function finish(frame) {
    const layers = [];
    frame.traverse((node) => {
      if (!node.isMesh || !node.geometry.attributes.color) return;
      const paint = node.geometry.attributes.color;
      layers.push({ paint, base: paint.array.slice() });
    });
    let previous = "";
    return (health, impact, mend) => {
      const heat = Math.round(impact * 9) / 9;
      const soot = Math.round((1 - health) * 8) / 8;
      const repair = Math.round(mend * 7) / 7;
      const key = soot + "/" + heat + "/" + repair;
      if (key === previous) return;
      previous = key;
      for (const { paint, base } of layers) {
        const colors = paint.array;
        for (let i = 0; i < base.length; i += 3) {
          colors[i] = base[i] * (1 - 0.51 * soot) + 0.511 * heat;
          colors[i + 1] = base[i + 1] * (1 - 0.647 * soot) + 0.182 * heat + 0.128 * repair;
          colors[i + 2] = base[i + 2] * (1 - 0.722 * soot) + 0.062 * heat + 0.104 * repair;
        }
        paint.needsUpdate = true;
      }
    };
  }
  function splinters(frame) {
    const f = new Form();
    const burnt = 0x291e21;
    for (const d of sides) {
      f.sweep(burnt, [[0.539 * d, 0.482, 0.684, 0.013], [0.539 * d, 0.383, 0.631, 0.025],
        [0.539 * d, 0.395, 0.687, 0.016], [0.539 * d, 0.239, 0.511, 0.004]], 4);
      f.sweep(burnt, [[0.311 * d, 0.489, 1.019, 0.021], [0.183 * d, 0.371, 1.019, 0.031],
        [0.246 * d, 0.352, 1.019, 0.012], [0.057 * d, 0.264, 1.019, 0.007]], 4);
      for (let k = 0; k < 4; k++) {
        const y = 0.284 + 0.037 * k;
        f.beam(k % 2 ? 0x643f24 : 0xb78148, [d * 0.54, y, 0.653], [d * (0.558 + 0.04 * sin(k)),
          y + 0.059, 0.558 - 0.03 * k], 0.019, 0.014);
      }
    }
    return mount(frame, f);
  }
  function wreckage(root, id) {
    const chips = new Form();
    for (let i = 0; i < 19; i++) {
      const a = i * 3.9746, r = 0.55 + 0.51 * abs(cos(i * 8.153));
      const x = r * sin(a) + 0.34, z = r * cos(a) + 0.186;
      chips.box(i % 3 ? boards[i % 4] : iron, x, 0.0293, z,
        0.072, 0.046, 0.123 + 0.252 * abs(sin(i)), 0, a + i * 0.741, 0.185);
    }
    for (let k = 0; k < 4; k++) {
      const x = 0.782 + k * 0.201, z = 0.814 + 0.117 * cos(k * 2.73);
      if (id === 0) chips.orb(pelt(0xcd8634), x, 0.071, z, 0.164, 0.141, 0.326, 0, k * 1.73);
      if (id === 1) chips.box(steel, x, 0.044, z, 0.115, 0.088, 0.497, 0, 0.326 * cos(k));
      if (id === 2) chips.rock(lacquer(k % 2 ? 0x4b6973 : 0x9a352b), x, 0.045, z, 0.177, 0.087, 0.193);
    }
    return mount(root, chips);
  }
  // Radius of the actual polygonal tyre in the direction of the road
  // normal. A detached wheel tips onto its inner lip and settles there.
  function ground(hub, spin, roll) {
    if (hub.rotation.order === "ZXY" && hub.rotation.x === spin && hub.rotation.z === roll) return;
    hub.rotation.set(spin, 0, roll, "ZXY");
    // On its side the protruding brass studs can touch the ground
    // before the tyre. Test each one during the brief fall, then rest.
    if (abs(roll) > 0.96) {
      const a = sin(roll), b = cos(roll) * cos(spin), c = -cos(roll) * sin(spin);
      let y = 0;
      for (const mesh of hub.children) {
        const p = mesh.geometry.attributes.position.array;
        for (let k = 0; k < p.length; k += 3) y = min(y, a * p[k] + b * p[k + 1] + c * p[k + 2]);
      }
      hub.position.y = -y;
      return;
    }
    const sector = tau / 36;
    const c = cos(spin - sector * Math.round(spin / sector)) * cos(roll);
    const s = abs(sin(roll));
    hub.position.y = max(radius * c + 0.04617 * s, 0.429 * c + 0.057 * s,
      0.4205 * c + 0.059 * s, 0.039 * c + 0.12 * s);
  }
  function build(id, close = false) {
    const root = new T.Group(), frame = group(root, 0, radius, 0);
    const wheels = sides.map((d) => wheel(root, d, id));
    chassis(frame, id);
    const flag = standard(frame, id);
    const f = new Form();
    [provisions, joinery, lampOil][id](f);
    const cargo = mount(frame, f, 0, 0.22, 0);
    const lamp = id === 2 ? lantern(cargo) : null;
    const shadow = Art.shadow(2.332, 2.937);
    root.add(shadow);
    const patches = wheels.map(() => {
      const touch = Art.shadow(0.377, 0.617, 0.911);
      root.add(touch);
      return touch;
    });
    const marks = splinters(frame), fragments = wreckage(root, id);
    const porter = escort(root, frame, id, close);
    root.userData.relief = { id, frame, cargo, wheels, patches, flag, lamp, marks, fragments, porter,
      stain: finish(frame), lost: 0, time: 0 };
    tick(root, {}, 0);
    return root;
  }
  function tick(root, state, dt = 0) {
    const u = root?.userData.relief;
    if (!u) return;
    const { frame, wheels, flag, cargo, lamp } = u;
    const failed = state.outcome === "lost", stopped = failed || state.outcome === "arrived";
    const speed = stopped ? 0 : max(0, state.speed || 0), distance = state.moved || 0;
    const clock = u.time = state.time ?? (u.time + dt);
    const age = u.lost = failed ? u.lost + dt : 0;
    const health = failed ? 0 : state.max > 0 ? clamp((state.hp ?? state.max) / state.max) : 1;
    const fault = clamp((0.66 - health) * 1.572);
    const reaction = state.feedback === false ? 0.23 : 1;
    const hit = reaction * (failed ? clamp(1 - age * 4) : stopped ? 0 : clamp(state.hit || 0));
    const repair = stopped ? 0 : clamp(state.repair || 0);
    const dash = !stopped && state.sprint > 0 && speed > 1.1 ? 1 : 0;
    const bounce = min(1, speed * 0.71);
    const spin = distance / radius, crash = ease(clamp(age / 0.671));
    const jolt = hit * sin(hit * pi * 2.53);
    const fall = ease(clamp(age / 1.02));
    const rocking = bounce * sin(spin * 3) * (0.006 + fault * 0.014);
    for (let i = 0; i < 2; i++) {
      const h = wheels[i], d = sides[i], patch = u.patches[i];
      h.position.x = d * gauge + i * fall * 0.529;
      h.position.z = -i * fall * 0.686;
      ground(h, spin - i * fall * 1.617, -1.371 * fall * i + rocking * d);
      patch.position.set(h.position.x, 0.018, h.position.z);
      patch.scale.setScalar(1 + i * fall * 1.128);
    }
    const roll = -0.202 * crash - 0.047 * fault + rocking + jolt * 0.042;
    frame.position.set(0, wheels[0].position.y + gauge * sin(roll) * crash + 0.017 * abs(jolt),
      -0.054 * hit);
    frame.rotation.set(0.083 * hit + rocking * 0.788 + 0.054 * crash + 0.024 * dash, 0, roll);
    frame.updateMatrix();
    cargo.position.set(0.193 * crash, 0.22 + 0.039 * abs(jolt), 0.061 * crash - 0.022 * hit);
    cargo.rotation.z = -0.157 * crash + rocking * 0.833;
    flag.pole.rotation.set(0.912 * crash - 0.124 * hit, 0.411, 0.036 + 0.266 * fault);
    flag.cloth.rotation.x = 0.139 + 0.123 * sin(clock * 3.43 + u.id) + 0.283 * bounce + 0.399 * dash + 0.358 * jolt;
    flag.cloth.rotation.y = 0.048 * sin(5.11 * clock + 1.7 * u.id);
    if (lamp) {
      lamp.rotation.set(0.503 * jolt + (0.046 + 0.113 * bounce) * cos(5.66 * clock), 0, -roll + 0.129 * rocking);
      lamp.visible = age < 0.239;
    }
    u.marks.visible = health < 0.641;
    u.fragments.visible = age > 0.126;
    u.fragments.position.set(-0.279 * (1 - crash), 0.377 * (1 - crash), -0.194 * (1 - crash));
    u.stain(health, hit, repair * (0.653 + 0.347 * sin(clock * 12.9)));
    u.porter.pose(clock, distance, speed, hit, age, state.lane === 2 ? -1 : 1, dt);
  }
  return { build, tick };
})();
