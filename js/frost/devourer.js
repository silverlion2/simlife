"use strict";
// The sail eater. All sockets, membrane weights and attack landmarks use
// the combat actor's +Z frame, in metres. No pose moves the simulation.
const FrostDevourer = (() => {
  const { T, Form, tau, alloy, lit, complexion: skin, horn, hide, chased, verdigris } = Art;
  const { spring, rebound, steer, wrap } = Art.animalMotion;
  const { sin, cos, abs, min, max, sqrt, PI, floor } = Math;
  const hands = [-1, 1];
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const mix = (a, b, u) => a + (b - a) * u;
  function smooth(x, a = 0, b = 1) {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  const band = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
  const V = (...args) => new T.Vector3(...args);
  const quat = () => new T.Quaternion();
  const indigo = skin(0x232143),
    deep = skin(0x121427),
    lavender = skin(0x5c6294);
  const nacre = skin(0xbdd1de),
    pearl = horn(0xe6d7b4),
    obsidian = horn(0x161527);
  const gunmetal = alloy(0x37303b),
    black = alloy(0x171521);
  const bronze = verdigris(0x94522a),
    copper = verdigris(0xc98340),
    gilt = chased(0xf0be73);
  const oxide = verdigris(0x246764),
    hemp = hide(0xbf9262),
    timber = hide(0x653a26);
  const lamp = lit(0x39ebd7),
    hot = lit(0xc7fff5),
    amber = lit(0xff9b41);
  const spheres = [
    [7, 4],
    [10, 6],
    [15, 9],
  ].map(([w, h]) => new T.SphereGeometry(0.5, w, h));
  const pigments = new Map();
  function color(hex) {
    if (!pigments.has(hex)) pigments.set(hex, new T.Color(hex));
    return pigments.get(hex);
  }
  class Formwork extends Form {
    constructor(level) {
      super();
      this.level = level;
    }
    orb(paint, x, y, z, w, h, d, rx, ry, rz) {
      this.mesh(spheres[this.level], paint, x, y, z, w, h, d, rx, ry, rz);
    }
    sweep(paint, points, n = 8) {
      const r = points[0][3];
      super.sweep(paint, points, min(n, (r < 0.031 ? 3 : r < 0.069 ? 5 : 7) + this.level * 2));
    }
    // Rounded beads and a raised, asymmetric ridge on each cold-forged blade.
    rivet(paint, at, r) {
      this.rock(paint, ...at, r * 2, r * 1.76, r * 2);
    }
    blade(paint, trim, a, b, c, d, peak, inner) {
      const p = [a, b, c, d];
      for (let k = 0; k < 4; k++) {
        this.face(k < 2 ? paint : trim, [p[k], p[(k + 1) % 4], peak]);
        if (inner) this.face(k < 2 ? trim : paint, [p[k], inner, p[(k + 1) % 4]]);
      }
    }
  }
  function child(parent, name, x = 0, y = 0, z = 0, node = new T.Group()) {
    node.name = name;
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  const link = (p, name, x, y, z) => child(p, name, x, y, z, new T.Bone());
  function site(node, region, joint = "chest", side = 0, pivot = node) {
    node.userData.target = { region, joint, side, pivot };
    return node;
  }
  function bake(p, f, name, x = 0, y = 0, z = 0) {
    return child(p, name, x, y, z, f.bake());
  }
  // Closed lofts share a normal along the ventral seam. A woven wing
  // uses open edges instead, with the same samples on both sides.
  function grid(f, paint, nx, ny, sample, dye, reverse = false, closed = false) {
    const stride = nx + 1,
      rows = [],
      normal = V(),
      across = V();
    const b = f.start(paint),
      start = b.p.length / 3,
      tint = new T.Color();
    // Only simplify display indices in the low-end field renderer.
    // Keep all edge stations shared by membrane, lip and copper trim.
    if (Art.contours?.measuring() && nx >= 12 && ny > 2) {
      const fast = closed ? [min(nx, 16), Math.ceil(ny * 0.5)] : [nx, min(6, ny)];
      Art.contours.relief(b, start, nx, ny, null, fast);
    }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) rows.push(V(...sample(i / nx, j / ny)));
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * stride + i;
        const left = i ? k - 1 : closed ? k + nx - 1 : k;
        const right = i < nx ? k + 1 : closed ? k - nx + 1 : k;
        normal.subVectors(rows[right], rows[left]);
        across.subVectors(rows[j < ny ? k + stride : k], rows[j ? k - stride : k]);
        normal.cross(across).normalize();
        if (reverse) normal.negate();
        f.vertex(b, rows[k], normal, i / nx, j / ny);
        if (dye) {
          dye(tint, i / nx, j / ny, rows[k]);
          tint.toArray(b.c, b.c.length - 3);
        }
        if (i && j) {
          const q = start + k;
          if (reverse) b.idx.push(q - stride - 1, q, q - stride, q - stride - 1, q - 1, q);
          else b.idx.push(q - stride - 1, q - stride, q, q - stride - 1, q, q - 1);
        }
      }
  }
  // Four channels per cross-section: depth, camber, beam and half-height.
  function loft(f, sections, light = false) {
    const n = sections.length - 1;
    const at = (t, channel) => {
      const k = min(n - 1, floor(t * n)),
        u = t * n - k;
      const a = sections[max(0, k - 1)][channel],
        b = sections[k][channel];
      const c = sections[k + 1][channel],
        d = sections[min(n, k + 2)][channel];
      return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    };
    grid(
      f,
      indigo,
      22 + 10 * f.level,
      n * (2 + f.level),
      (u, v) => {
        const a = u * tau;
        return [sin(a) * at(v, 2), at(v, 1) - cos(a) * at(v, 3), at(v, 0)];
      },
      (c, u, v) => {
        const top = -cos(tau * u);
        c.copy(color(light ? 0x6f7594 : 0x302957))
          .lerp(color(light ? 0xe9e6cc : 0xdedfcc), 1 - smooth(top, -0.71, -0.17))
          .lerp(color(0x2e4769), 0.48 * smooth(top, 0.37, 0.97))
          .multiplyScalar(0.73 + 0.26 * sin(v * 2.84) + 0.092 * cos(13 * u + 8 * v));
      },
      false,
      true
    );
  }

  function hull(body, level) {
    const f = new Formwork(level);
    loft(f, [
      [-1.064, -0.094, 0.034, 0.018],
      [-0.946, -0.051, 0.277, 0.127],
      [-0.797, 0.017, 0.514, 0.196],
      [-0.492, 0.07, 0.68, 0.298],
      [-0.097, 0.035, 0.831, 0.407],
      [0.289, 0.007, 0.885, 0.44],
      [0.536, -0.033, 0.781, 0.373],
      [0.784, -0.019, 0.509, 0.283],
      [0.877, 0.029, 0.104, 0.089],
      [0.899, 0.021, 0.015, 0.012],
    ]);
    for (const d of hands) {
      // Five recessed gills per side under the pearly breast.
      for (let j = 0; j < 5; j++) {
        const z = 0.34 - 0.129 * j;
        const slit = Array.from({ length: 7 }, (_, i) => {
          const k = i / 6,
            x = 0.133 + k * (0.456 - j * 0.025);
          return [d * x, -0.436 + 0.207 * k * k + j * 0.023, z + 0.144 * k * k, i === 0 ? 0.007 : 0.031];
        });
        f.sweep(deep, slit);
        f.sweep(
          nacre,
          slit.map(([x, y, z, r]) => [x, y - 0.009, z + 0.042, r * 0.91])
        );
      }
      f.sweep(lavender, [
        [d * 0.074, 0.141, -0.745, 0.099],
        [d * 0.255, 0.229, -0.746, 0.108],
        [d * 0.473, 0.218, -1.075, 0.061],
        [d * 0.443, 0.182, -1.324, 0.004],
      ]);
      f.sweep(gilt, [
        [d * 0.125, 0.247, -0.733, 0.023],
        [d * 0.276, 0.318, -0.764, 0.024],
        [d * 0.479, 0.275, -1.079, 0.011],
        [d * 0.443, 0.184, -1.335, 0.001],
      ]);
    }
    bake(body, f, "Nacre throat and gill bars");
  }
  function eye(head, d, level) {
    const f = new Formwork(level);
    f.orb(obsidian, 0, 0, -0.058, 0.439, 0.337, 0.299);
    f.orb(bronze, 0, 0, 0.03, 0.396, 0.267, 0.14);
    f.orb(gunmetal, 0, 0, 0.058, 0.34, 0.229, 0.092);
    const iris = new Formwork(level);
    iris.orb(lit(0x179b99), 0, 0, 0.087, 0.287, 0.146, 0.091);
    iris.orb(lamp, 0, 0.004, 0.103, 0.191, 0.145, 0.082);
    iris.orb(hot, 0, -0.011, 0.121, 0.132, 0.11, 0.063);
    iris.orb(obsidian, 0, 0.009, 0.144, 0.047, 0.151, 0.032, 0, 0, d * 0.166);
    iris.rivet(hot, [-0.039, 0.029, 0.151], 0.012);
    f.sweep(gunmetal, [
      [-d * 0.166, -0.023, 0.062, 0.029],
      [-d * 0.089, -0.081, 0.092, 0.042],
      [d * 0.057, -0.084, 0.087, 0.034],
      [d * 0.193, -0.018, 0.038, 0.041],
      [d * 0.319, 0.013, -0.101, 0.003],
    ]);
    f.sweep(oxide, [
      [-d * 0.093, -0.089, 0.129, 0.012],
      [0, -0.083, 0.129, 0.014],
      [d * 0.119, -0.061, 0.101, 0.007],
    ]);
    for (let i = 0; i < 3; i++) {
      const x = d * (0.222 + 0.086 * i),
        z = -0.034 - 0.049 * i;
      f.rivet(black, [x, 0.046, z], 0.063 - i * 0.009);
      f.rivet(lamp, [x, 0.047, z + 0.041], 0.032 - i * 0.004);
    }
    const node = bake(head, f, "Luminous watch eye", d * 0.457, 0.146, 0.693);
    node.rotation.set(-0.442, d * 0.49, d * 0.521, "YXZ");
    const lid = new Formwork(level);
    lid.sweep(indigo, [
      [-d * 0.187, 0.017, -0.014, 0.061],
      [-d * 0.114, 0.098, 0.017, 0.079],
      [d * 0.073, 0.124, 0.024, 0.085],
      [d * 0.189, 0.099, -0.085, 0.083],
      [d * 0.263, 0.127, -0.239, 0.064],
      [d * 0.371, 0.19, -0.418, 0.008],
    ]);
    lid.sweep(gilt, [
      [-d * 0.201, 0.019, 0.044, 0.022],
      [-d * 0.088, 0.092, 0.089, 0.027],
      [d * 0.075, 0.095, 0.103, 0.027],
      [d * 0.199, 0.084, -0.014, 0.029],
      [d * 0.344, 0.17, -0.356, 0.014],
    ]);
    const brow = bake(node, lid, "Brow spur");
    const pupil = bake(node, iris, "Iris");
    const glow = level > 0 && child(node, "Eye light", 0, 0, 0.163, Art.halo(0x31ffdb, 0.88, 0.39));
    return { brow, pupil, glow };
  }
  // Rolled feeding lobes unscroll into the inflow, revealing the pale
  // lining. Pivot them from the cheeks rather than the jaw hinge.
  function hornFin(head, d, level) {
    const f = new Formwork(level);
    const tube = (u, v) => {
      const a = tau * (v - 0.13) * (0.84 - 0.279 * u);
      const r = 0.054 + 0.122 * (1 - u ** 3);
      return [
        d * (0.122 * sin(PI * 1.32 * u) - r * cos(a)),
        0.366 * u ** 3 - 0.164 * sin(PI * u) + sin(a) * r * 0.84,
        0.652 * u + 0.096 * sin(PI * u),
      ];
    };
    grid(
      f,
      skin(0x363269),
      12 + level * 4,
      9 + level * 3,
      tube,
      (tint, u, v) => {
        tint.copy(color(0x333066)).lerp(color(0xc2e4db), 1 - smooth(v, 0, 0.28) + smooth(v, 0.72, 1));
      },
      d > 0
    );
    for (const edge of [0, 1]) {
      f.sweep(
        edge ? nacre : deep,
        Array.from({ length: 11 }, (_, i) => [...tube(i / 10, edge), 0.044 - (0.03 * i) / 10])
      );
      f.sweep(
        edge ? lamp : gilt,
        Array.from({ length: 11 }, (_, i) => {
          const [x, y, z] = tube(i / 10, edge);
          return [x, y + 0.026, z, 0.014];
        })
      );
    }
    const tip = tube(1, 0.65);
    f.sweep(pearl, [
      [...tip, 0.057],
      [tip[0] - d * 0.043, 0.471, 0.666, 0.036],
      [tip[0] - d * 0.108, 0.579, 0.687, 0.002],
    ]);
    f.sweep(
      bronze,
      Array.from({ length: 11 }, (_, i) => [...tube(0.39, i / 10), 0.031])
    );
    for (const v of [0.16, 0.46, 0.67]) f.rivet(gilt, tube(0.39, v), 0.046);
    for (const k of [0.32, 0.452])
      f.sweep(
        copper,
        Array.from({ length: 11 }, (_, i) => [...tube(k, i / 10), 0.012])
      );
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = tube(0.57 + i * 0.104, 0.778);
      f.sweep(pearl, [
        [x, y, z, 0.037],
        [x + d * 0.043, y + 0.06, z + 0.013, 0.026],
        [x + d * 0.086, y + 0.103, z - 0.009, 0.002],
      ]);
    }
    return bake(head, f, "Cephalic scroll", d * 0.658, -0.107, 0.586);
  }

  function skull(body, level) {
    const head = site(link(body, "Basking head", 0, 0, 0.39), "颅甲", "head");
    const f = new Formwork(level),
      jawForm = new Formwork(level);
    loft(f, [
      [-0.265, 0.043, 0.336, 0.239],
      [-0.043, 0.05, 0.662, 0.359],
      [0.203, 0.081, 0.738, 0.347],
      [0.462, 0.083, 0.695, 0.301],
      [0.687, 0.041, 0.598, 0.205],
      [0.844, 0.017, 0.557, 0.121],
      [0.972, 0.008, 0.428, 0.081],
      [1.042, -0.022, 0.218, 0.058],
      [1.053, -0.042, 0.037, 0.009],
    ]);
    // The jaw hinges well behind the cutting edge. A dark buccal sac
    // stretches between the two rows of teeth throughout a wide intake.
    const jaw = site(link(head, "Swallowing jaw", 0, -0.114, 0.319), "颌骨", "head");
    loft(
      jawForm,
      [
        [-0.062, -0.089, 0.27, 0.12],
        [0.087, -0.124, 0.616, 0.202],
        [0.274, -0.134, 0.604, 0.179],
        [0.53, -0.136, 0.519, 0.115],
        [0.638, -0.101, 0.427, 0.114],
        [0.717, -0.083, 0.16, 0.072],
        [0.729, -0.073, 0.032, 0.009],
      ],
      true
    );
    const throat = new Formwork(level);
    throat.orb(skin(0x160a1b), 0, 0, 0, 1.165, 0.46, 0.539);
    throat.orb(skin(0x471d39), 0, 0, 0.11, 0.95, 0.342, 0.351);
    throat.orb(deep, 0, 0, 0.198, 0.731, 0.243, 0.237);
    for (let j = -4; j <= 4; j++) {
      const x = j * 0.071;
      throat.sweep(lamp, [
        [x * 1.1, 0.076, 0.271, 0.017],
        [x, 0, 0.329 - (0.054 * abs(j)) / 4, 0.01],
        [x * 0.9, -0.084, 0.28, 0.003],
      ]);
    }
    const sac = bake(head, throat, "Gill rakers", 0, -0.183, 0.481);
    const lips = (x) => 1.045 - 0.628 * x * x - 0.112 * (x / 0.546) ** 6;
    const upper = [],
      lower = [];
    for (let i = -12; i <= 12; i++) {
      const x = i / 22,
        z = lips(x),
        height = -0.045 - 0.294 * x * x;
      upper.push([x, height, z, 0.046]);
      lower.push([x, -0.047 - 0.13 * x * x, z - 0.327, 0.04]);
      const long = abs(i) === 8 || abs(i) === 3;
      const length = long ? 0.212 : 0.111 + 0.021 * sin(39 * x);
      f.sweep(
        long ? pearl : horn(0xbcb7a0),
        [
          [x, height, z, long ? 0.041 : 0.025],
          [x * 0.983, height - length * 0.54, z + 0.018, long ? 0.029 : 0.017],
          [x * 0.947, height - length, z + (long ? 0.049 : 0.009), 0.001],
        ],
        6
      );
      if (i < 12)
        jawForm.sweep(
          pearl,
          [
            [x + 0.019, -0.064, z - 0.337, 0.023],
            [x + 0.019, 0.044 + 0.022 * cos(18 * x), z - 0.323, 0.002],
          ],
          5
        );
    }
    f.sweep(deep, upper);
    f.sweep(
      gilt,
      upper.map(([x, y, z]) => [x, y + 0.022, z + 0.031, 0.016])
    );
    jawForm.sweep(nacre, lower);
    jawForm.sweep(
      pearl,
      lower.map(([x, y, z]) => [x, y - 0.031, z + 0.011, 0.021])
    );
    for (const d of hands) {
      for (let i = 0; i < 3; i++) {
        const w = 0.135 * i;
        jawForm.sweep(lavender, [
          [d * (0.061 + w), -0.205, 0.627 - w, 0.057],
          [d * (0.196 + w), -0.223, 0.38 - w, 0.062],
          [d * (0.345 + w), -0.124, 0.187 - w, 0.013],
        ]);
      }
      f.sweep(chased(0x6d5965), [
        [d * 0.034, 0.119, 0.937, 0.058],
        [d * 0.241, 0.226, 0.704, 0.089],
        [d * 0.358, 0.348, 0.369, 0.076],
        [d * 0.521, 0.447, 0.093, 0.017],
      ]);
      f.sweep(gilt, [
        [d * 0.032, 0.153, 0.937, 0.023],
        [d * 0.236, 0.302, 0.708, 0.036],
        [d * 0.357, 0.398, 0.376, 0.028],
        [d * 0.533, 0.471, 0.069, 0.002],
      ]);
      for (let i = 0; i < 4; i++) {
        f.rivet(lamp, [d * (0.131 + 0.043 * i), 0.261 + 0.034 * i, 0.745 - i * 0.076], 0.039 - 0.005 * i);
        f.rivet(oxide, [d * (0.604 - i * 0.029), 0.28, 0.521 - i * 0.087], 0.052);
      }
      f.sweep(indigo, [
        [d * 0.56, 0.08, 0.49, 0.16],
        [d * 0.69, 0.158, 0.347, 0.118],
        [d * 0.748, 0.225, 0.142, 0.098],
        [d * 0.868, 0.281, -0.21, 0.021],
      ]);
      f.sweep(nacre, [
        [d * 0.442, -0.163, 0.628, 0.104],
        [d * 0.718, -0.11, 0.323, 0.069],
        [d * 0.779, 0.102, 0.13, 0.021],
      ]);
    }
    f.blade(
      oxide,
      copper,
      [0, 0.445, 0.235],
      [0.203, 0.374, 0.435],
      [0, 0.132, 0.891],
      [-0.203, 0.374, 0.435],
      [0, 0.476, 0.451]
    );
    bake(head, f, "Anterior mask and upper teeth");
    bake(jaw, jawForm, "Barbed lip");
    const mouth = child(head, "Mouth", 0, -0.117, 1.09);
    const eyes = hands.map((d) => eye(head, d, level));
    const scrolls = hands.map((d) => hornFin(head, d, level));
    return { head, jaw, sac, mouth, eyes, scrolls };
  }

  // Each scale curves over the previous one and returns under the lip.
  // The inset strip follows the same two axes as the convex plate.
  function scute(f, d, z, w, h, first) {
    const point = (u, v, offset = 0) => [
      d * (0.041 + u * (w - 0.035 + v * 0.104) + 0.023 * sin(PI * v)),
      h + 0.057 - 0.193 * u * u + 0.057 * sin(PI * v) + 0.091 * sin(PI * u) + 0.12 * (v - 0.5) + offset,
      z + 0.222 - 0.183 * u - (0.386 + 0.074 * u) * v + 0.079 * sin(PI * u),
    ];
    const count = 6 + f.level * 3;
    grid(
      f,
      chased(0x393a57),
      count,
      4 + 2 * f.level,
      point,
      (c, u, v) => {
        c.copy(color(0x2f2741))
          .lerp(color(0x506884), abs(sin(PI * u)) * smooth(v, 0, 0.549))
          .lerp(color(0x242338), smooth(v, 0.68, 1));
      },
      d < 0
    );
    grid(f, gunmetal, count, 1, (u, v) => point(u, 1, -0.172 * v), null, d < 0);
    grid(f, gunmetal, count, 1, (v, r) => point(1, v, -0.112 * r), null, d > 0);
    const edge = (v, l) =>
      Array.from({ length: count + 1 }, (_, i) => [
        ...point(i / count, v, 0.014),
        l * (1 - (i / count) * 0.312),
      ]);
    f.sweep(black, edge(0.914, 0.043));
    f.sweep(oxide, edge(0.829, 0.022));
    f.sweep(first ? gilt : copper, edge(1, 0.029));
    if (f.level) f.sweep(gilt, edge(0.749, 0.009));
    f.sweep(
      bronze,
      Array.from({ length: 9 }, (_, i) => [...point(0.992, i / 8, 0.011), 0.028])
    );
    const spur = point(0.872, 0.611, 0.037);
    f.sweep(gunmetal, [
      [...spur, 0.068],
      [spur[0] + d * 0.091, spur[1] + 0.084, spur[2] - 0.174, 0.048],
      [spur[0] + d * 0.152, spur[1] + 0.117, spur[2] - 0.281, 0.001],
    ]);
    for (let j = 0; j < 4; j++) f.rivet(gilt, point(0.116 + 0.191 * j, 0.882, 0.023), 0.025);
    for (let i = 0; i < 3; i++) {
      const x = 0.311 + i * 0.118;
      f.sweep(bronze, [
        [...point(x, 0.674, 0.012), 0.011],
        [...point(x + 0.105, 0.496, 0.021), 0.013],
        [...point(x, 0.32, 0.012), 0.01],
      ]);
    }
  }
  // The prize still carries the wreck that tried to kill it. A snapped
  // spar, a skew harpoon, splintered oak and two loose lengths of sail
  // break the symmetry of an otherwise very broad silhouette.
  const folds = 13;
  function wreckage(body, level) {
    const back = site(link(body, "Wreck saddle", 0, 0.328, -0.063), "背甲");
    const shell = new Formwork(level),
      plates = [],
      sails = [];
    shell.sweep(gunmetal, [
      [0, 0.073, 0.712, 0.087],
      [0, 0.163, 0.464, 0.144],
      [0, 0.149, 0.069, 0.152],
      [0, 0.061, -0.469, 0.124],
      [0, -0.106, -0.76, 0.019],
    ]);
    for (let i = 0; i < 6; i++) {
      const z = 0.572 - i * 0.196,
        y = 0.261 - 0.2 * z * z - 0.049 * smooth(i, 2, 5);
      shell.blade(
        bronze,
        oxide,
        [0, y, z + 0.073],
        [-0.172, y - 0.051, z],
        [0, y - 0.021, z - 0.198],
        [0.172, y - 0.051, z],
        [0, y + 0.104, z - 0.052]
      );
      shell.rivet(gilt, [0, y + 0.082, z - 0.093], 0.041);
    }
    for (const d of hands) {
      const f = new Formwork(level);
      for (let i = 0; i < 4; i++) {
        const z = 0.505 - i * 0.289,
          w = 0.813 - 0.017 * i * i,
          h = 0.108 - i * i * 0.014;
        scute(f, d, z, w, h, !i);
        const x = d * (0.083 + i * 0.03);
        shell.sweep(amber, [
          [x, h + 0.056, z + 0.195, 0.047],
          [x * 1.92, h + 0.042, z, 0.058],
          [x * 1.7, h - 0.018, z - 0.146, 0.025],
        ]);
        shell.sweep(deep, [
          [d * w * 0.194, h - 0.055, z + 0.148, 0.131],
          [d * w * 0.511, h - 0.108, z - 0.049, 0.121],
          [d * w * 0.79, h - 0.197, z - 0.211, 0.007],
        ]);
      }
      plates.push(bake(back, f, "Split gunwale"));
      const iron = new Formwork(level);
      iron.sweep(timber, [
        [0, 0, 0, 0.106],
        [0, 0.303, 0, 0.091],
        [0, 0.738, 0, 0.071],
        [0, d < 0 ? 0.933 : 0.719, 0, 0.059],
      ]);
      for (let i = 0; i < 7; i++) {
        const y = 0.179 + i * 0.039;
        iron.rod(i % 2 ? hemp : bronze, 0, y, 0, 0.217, 0.037, 0.217);
      }
      if (d < 0) {
        iron.rod(gilt, 0, 0.784, 0, 0.186, 0.079, 0.186);
        for (const x of hands) {
          iron.blade(
            gunmetal,
            copper,
            [0, 1.396, 0],
            [x * 0.176, 0.994, 0],
            [x * 0.21, 0.803, 0],
            [0, 0.896, 0],
            [0, 1.029, 0.087],
            [0, 1.029, -0.076]
          );
          iron.sweep(gilt, [
            [0, 1.396, 0, 0.009],
            [x * 0.18, 0.985, 0, 0.019],
            [x * 0.21, 0.803, 0, 0.006],
          ]);
        }
        iron.sweep(lamp, [
          [0, 1.271, 0.034, 0.01],
          [0, 1.03, 0.093, 0.022],
          [0, 0.911, 0.044, 0.007],
        ]);
      } else {
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8;
          iron.sweep(i % 2 ? hemp : timber, [
            [0.056 * sin(a), 0.521, 0.055 * cos(a), 0.034],
            [0.071 * sin(a), 0.661 + 0.026 * (i % 2), 0.072 * cos(a), 0.028],
            [0.088 * sin(a), 0.829 + 0.1 * sin(3.811 * i), 0.079 * cos(a), 0.002],
          ]);
        }
      }
      const tilt = new T.Euler(d < 0 ? -0.517 : -0.821, d * 0.45, -d * (d < 0 ? 0.628 : 0.419));
      // These two spars were driven in at different angles. Hang the
      // salvaged cloth from small brackets on the insides of the spars.
      const cuff = V(-d * 0.146, 0.625, -0.028),
        edge = 0.088;
      const upright = quat().setFromEuler(tilt).invert();
      for (const k of hands) {
        const knot = V(0, k * edge, 0)
          .applyQuaternion(upright)
          .add(cuff);
        iron.sweep(hemp, [
          [0, knot.y, 0, 0.022],
          [knot.x, knot.y, knot.z, 0.016],
        ]);
        iron.rivet(gilt, knot.toArray(), 0.021);
      }
      const spar = bake(back, iron, d < 0 ? "Iron harpoon" : "Broken mast", d * 0.161, -0.013, d * 0.249);
      spar.rotation.copy(tilt);
      const A = V(0, 0.576, 0).applyQuaternion(spar.quaternion).add(spar.position);
      for (const s of hands) {
        const B = V(d * (0.614 + 0.066 * s), 0.106, s * 0.307);
        const rope = Array.from({ length: 9 }, (_, i) => {
          const t = i / 8,
            p = A.clone().lerp(B, t);
          return [p.x, p.y - 0.043 * sin(PI * t), p.z, 0.021];
        });
        shell.sweep(hemp, rope);
        shell.rivet(copper, B.toArray(), 0.068);
      }
      const strip = new Formwork(level);
      // A deep swallowtail with a frayed, striped hem.
      const point = (v, q) => [
        d * (0.141 * v + 0.013 * sin(7 * v)),
        q * mix(edge, 0.235 * (1 - 0.33 * v), smooth(v, 0, 0.361)) +
          0.211 * smooth(v, 0, 0.32) -
          0.103 * v +
          0.067 * sin(8 * v),
        -(1.124 + 0.237 * abs(q)) * v,
      ];
      for (let i = 0; i < folds; i++) {
        const a = i / folds,
          b = (i + 1) / folds;
        for (let j = 0; j < 7; j++) {
          if ((i === 11 && j === 4) || (i > 8 && i - j > 10 && j !== 0)) continue;
          const p = -1 + (2 * j) / 7,
            q = -1 + (2 * (j + 1)) / 7;
          const paint = !j || j === 6 || i === 2 ? 0xd9ac62 : i === 3 || i === 9 ? 0x532441 : 0x98263a;
          strip.face(paint, [point(a, p), point(b, p), point(b, q), point(a, q)]);
        }
      }
      const cloth = bake(spar, strip, "Torn ensign", cuff.x, cuff.y, cuff.z);
      cloth.quaternion.copy(upright);
      const centres = [],
        bones = [];
      for (let i = 0; i <= folds; i++) {
        const p = V(...point(i / folds, 0));
        const delta = i ? p.clone().sub(centres[i - 1]) : p;
        bones.push(link(bones.at(-1) || cloth, "Ensign fold " + i, delta.x, delta.y, delta.z));
        centres.push(p);
      }
      sails.push({ cloth, bones, centres });
    }
    bake(back, shell, "Riven spine");
    return { back, plates, sails };
  }

  // Stations measured along the pectoral spars. The short inner bony
  // portion carries the launch hook. The flexible outer third carries
  // the coloured ocellus. The rear half has its own cartilage at each
  // station, so the trailing edge lags after the leading ray reverses.
  const ribs = [0.426, 0.689, 0.964, 1.218, 1.46, 1.737, 2.014, 2.284, 2.537, 2.785, 3.022, 3.223];
  const reach = ribs.at(-1) - ribs[0];
  const span = (u) => ribs[0] + reach * u;
  const fraction = (x) => clamp((x - ribs[0]) / reach);
  const leading = (u) => 0.991 - 0.526 * u - 1.046 * u ** 3 + 0.093 * sin(4.1 * u);
  function fringe(u, d) {
    const scallop = abs(sin(u * 7 * PI + 0.276)) ** 0.71 - 0.59;
    const tear = d === 1 ? band(u, 0.516, 0.544, 0.551, 0.591) : band(u, 0.712, 0.719, 0.747, 0.77);
    return (
      leading(u) -
      (1 - u) ** 0.786 * (2.021 + 0.898 * sin(3.17 * u) - 0.233 * scallop - 0.423 * tear) -
      0.019
    );
  }
  const hinge = (u, d) => mix(leading(u), fringe(u, d), 0.434);
  function web(d, u, v, k = 1) {
    const bulge = max(0, sin(PI * v)),
      w = 1 - u;
    const high = 0.144 * w * bulge - 0.042 * v * w + 0.009 * sin(3 * u + 7.4 * v);
    const strut = 0.018 * sin(PI * 42 * u + 4.13 * v) * v * bulge;
    const section = (0.017 + 0.182 * sqrt(bulge) * (1.39 - v)) * w ** 0.803 + 0.006;
    return [span(u) * d, high + strut + k * section, mix(leading(u), fringe(u, d), v)];
  }
  function wingSkin(body, d, level) {
    const f = new Formwork(level),
      steps = [36, 54, 76][level],
      chords = [10, 16, 24][level];
    const membrane = Art.pelt(0xffffff);
    for (const s of hands) {
      const top = s > 0;
      grid(
        f,
        membrane,
        steps,
        chords,
        (u, v) => web(d, u, v, s),
        (c, u, v) => {
          const vein = 0.146 * cos(43.98 * u + 2.89 * v) + 0.088 * cos(86.1 * u + 2.17 * v);
          c.copy(color(top ? 0x191b3b : 0xa9babf))
            .lerp(color(top ? 0x524f91 : 0xfcebcf), sin(PI * v) ** 2)
            .lerp(color(top ? 0x366789 : 0x658ba1), 0.98 * smooth(u, 0.59, 0.993))
            .multiplyScalar((1 + vein) * (0.631 + 0.35 * smooth(u, 0.037, 0.24)));
        },
        d * s < 0
      );
    }
    // Rounded leading lip, dark torn trailing lip, gold trim following
    // the same articulated surface. Never use decorative free polygons
    // across a joint where they could float free of the membrane.
    for (const v of [0, 1]) {
      grid(f, indigo, steps, 1, (u, t) => web(d, u, v, 2 * t - 1), null, d === (v ? 1 : -1));
      const edge = Array.from({ length: steps + 1 }, (_, j) => {
        const u = j / steps,
          p = web(d, u, v, 0);
        return [...p, 0.013 + (v ? 0.019 : 0.072) * (1 - u)];
      });
      f.sweep(v ? lavender : indigo, edge);
      f.sweep(
        v ? nacre : gilt,
        edge.map(([x, y, z, r]) => [x, y + 0.739 * r, z + (v ? -0.01 : 0.014), r * 0.45])
      );
    }
    for (let j = 1; j <= 7; j++) {
      const u = (j - 0.04) / 7.61;
      const beam = Array.from({ length: 11 }, (_, i) => {
        const v = i / 10;
        const p = web(d, u * (0.535 + 0.46 * v) + 0.034 * sin(4.7 * v), v);
        return [p[0], p[1] + 0.009, p[2], 0.031 - 0.023 * v];
      });
      f.sweep(j % 2 ? lavender : skin(0x34416a), beam);
      if (level && j % 2)
        f.sweep(
          nacre,
          beam.slice(5).map(([x, y, z]) => [x, y + 0.009, z, 0.009])
        );
      const u0 = (j - 0.217) / 7.89,
        p = web(d, u0, 0.057);
      f.sweep(j % 2 ? obsidian : bronze, [
        [...p, 0.082 - 0.027 * u0],
        [p[0] + d * 0.104, p[1] + 0.067, p[2] + 0.053, 0.052],
        [p[0] + d * 0.221, p[1] + 0.103, p[2] + 0.142, 0.001],
      ]);
      if (j > 3) f.rivet(lamp, [p[0], p[1] + 0.053, p[2]], 0.033);
    }
    // A series of closed, pigmented eyes follows the rear margin. Give
    // the last few spots a bright fleck that survives the overhead camera.
    for (let j = 0; j < 21; j++) {
      const u = 0.11 + j * 0.0416;
      const q = web(d, u, 0.882 - 0.021 * cos(j * PI));
      const r = (1 - u) * 0.021 + (j % 3 ? 0.017 : 0.048);
      f.rivet(j % 3 ? lavender : nacre, q, r);
      if (!(j % 3)) f.rivet(lamp, [q[0], q[1] + 0.052, q[2]], 0.019);
    }
    const fin = bake(body, f, "Pectoral membrane");
    return site(fin, "鳍膜", "shoulder", d);
  }

  function launcher(joint, d, level) {
    const f = new Formwork(level);
    // The muzzle itself sits on a real joint. Tip and collars all share
    // its local origin with the lightning ray.
    f.sweep(black, [
      [0, -0.136, -0.91, 0.086],
      [0, -0.089, -0.697, 0.113],
      [0, 0.031, -0.362, 0.143],
      [0, 0, -0.127, 0.134],
      [0, 0, -0.022, 0.087],
    ]);
    f.sweep(oxide, [
      [0, 0.082, -0.674, 0.026],
      [0, 0.173, -0.364, 0.051],
      [0, 0.119, -0.112, 0.042],
      [0, 0.092, 0.058, 0.019],
    ]);
    for (let j = 0; j < 4; j++) {
      const z = -0.032 - 0.171 * j;
      f.hoop(j ? copper : gilt, 0, 0.014, z, j ? 0.148 : 0.122, j ? 0.021 : 0.032, 0, 0, 0, level ? 13 : 9);
    }
    for (const k of hands) {
      f.sweep(gilt, [
        [0.089 * k, -0.041, -0.142, 0.039],
        [0.159 * k, 0.069, -0.022, 0.046],
        [0.169 * k, 0.103, 0.115, 0.031],
        [0.088 * k, 0.034, 0.176, 0.002],
      ]);
      f.sweep(bronze, [
        [0, -0.067, -0.234, 0.036],
        [0.129 * k, 0.032, -0.336, 0.041],
        [0.188 * k, 0.083, -0.721, 0.015],
      ]);
    }
    f.orb(lamp, 0, 0, -0.001, 0.158, 0.161, 0.162);
    f.rivet(hot, [0, 0, 0.059], 0.058);
    const hook = site(bake(joint, f, "Lightning hook", 0, 0.21, 0.52), "铜钩", "shoulder", d, joint);
    const arc = child(hook, "Charge", 0, 0.044, 0.094, Art.halo(0x71f4ff, 1.1, 0));
    return { hook, arc };
  }
  function wing(body, d, level) {
    const rays = [],
      hems = [];
    for (let i = 0; i < ribs.length; i++) {
      const ray = link(
        i ? rays[i - 1] : body,
        "Leading ray " + i,
        d * (ribs[i] - (ribs[i - 1] || 0)),
        0,
        0
      );
      rays.push(ray);
      hems.push(link(ray, "Trailing ray " + i, 0, 0, hinge(fraction(ribs[i]), d)));
    }
    const { hook, arc } = launcher(rays[4], d, level);
    const tip = child(rays.at(-1), "Wing tip", 0, 0, leading(1));
    const membrane = wingSkin(body, d, level);
    membrane.userData.target.pivot = rays[0];
    return { rays, hems, tip, arc, hook, membrane, d };
  }
  // Add a keel attachment to the two span and two chord influences.
  // Cache weights and bind poses. Rewind records only the rib transforms
  // and reuses the same solver for photo mode, wounds and stuck arrows.
  function bindWing(w, data, actor) {
    const matrices = [],
      mounts = [],
      joints = [];
    for (const [i, ray] of w.rays.entries())
      for (const joint of [ray, w.hems[i]]) {
        joints.push(joint);
        mounts.push(
          new T.Matrix4().makeTranslation(-ribs[i] * w.d, 0, joint === ray ? 0 : -joint.position.z)
        );
        matrices.push(new T.Matrix4());
      }
    const buckets = data.parts
      .filter((part) => part.joint === w.membrane)
      .map((part) => {
        const p = part.p.slice(),
          n = part.n.slice();
        const indices = new Uint8Array(p.length / 3),
          weights = new Float32Array((p.length / 3) * 4);
        const held = new Float32Array(indices.length);
        for (let i = 0, j = 0; i < p.length; i += 3, j++) {
          const x = p[i] * w.d,
            u = fraction(x),
            z = p[i + 2];
          let k = 0;
          while (k + 2 < ribs.length && ribs[k + 1] < x) k++;
          indices[j] = k * 2;
          const a = clamp((x - ribs[k]) / (ribs[k + 1] - ribs[k]));
          const b = smooth((leading(u) - z) / (leading(u) - fringe(u, w.d)), 0.194, 0.803);
          // The inner trailing edge joins the flank, even in a full bank.
          // Without this attachment the web can swing up through the spars.
          held[j] = (1 - smooth(x, 0.67, 2.74)) * smooth(-z, -0.2, 0.55);
          const free = 1 - held[j];
          weights[4 * j] = free * (1 - a) * (1 - b);
          weights[4 * j + 1] = free * (1 - a) * b;
          weights[4 * j + 2] = free * a * (1 - b);
          weights[4 * j + 3] = free * a * b;
        }
        return { part, p, n, indices, weights, held };
      });
    const inv = new T.Matrix4(),
      level = new T.Matrix4(),
      blend = new Float64Array(16);
    return () => {
      inv.copy(w.membrane.matrixWorld).invert();
      const floor = level.multiplyMatrices(inv, actor.matrixWorld).elements;
      // The ray axis has already met the ground constraint. A supple
      // trailing lip can touch underneath it, flattening against the
      // stone instead of pushing the entire breast off the floor.
      const nx = floor[4],
        ny = floor[5],
        nz = floor[6];
      const base = -(nx * floor[12] + ny * floor[13] + nz * floor[14]);
      for (let i = 0; i < matrices.length; i++)
        matrices[i].multiplyMatrices(inv, joints[i].matrixWorld).multiply(mounts[i]);
      for (const { part, p, n, indices, weights, held } of buckets) {
        const out = part.p,
          norm = part.n;
        for (let k = 0, i = 0; k < indices.length; k++, i += 3) {
          const b = indices[k],
            j = k * 4;
          const a = matrices[b].elements,
            c = matrices[b + 1].elements;
          const e = matrices[b + 2].elements,
            h = matrices[b + 3].elements;
          const s = weights[j],
            t = weights[j + 1],
            u = weights[j + 2],
            v = weights[j + 3];
          for (let m = 0; m < 16; m++) blend[m] = a[m] * s + c[m] * t + e[m] * u + h[m] * v;
          blend[0] += held[k];
          blend[5] += held[k];
          blend[10] += held[k];
          for (let m = 0; m < 3; m++) {
            out[i + m] =
              p[i] * blend[m] + p[i + 1] * blend[m + 4] + p[i + 2] * blend[m + 8] + blend[m + 12];
            norm[i + m] = n[i] * blend[m] + n[i + 1] * blend[m + 4] + n[i + 2] * blend[m + 8];
          }
          const y = base + nx * out[i] + ny * out[i + 1] + nz * out[i + 2];
          if (y < 0.108) {
            const lift = 0.024 + 0.084 * Math.exp((y - 0.108) / 0.084) - y;
            out[i] += nx * lift;
            out[i + 1] += ny * lift;
            out[i + 2] += nz * lift;
          }
        }
      }
    };
  }

  const links = 12,
    dz = (2.82 - 0.753) / links,
    drop = (0.38 - 0.031) / links;
  function whip(body, level) {
    const bones = [];
    // Straightening the chain places the barb at (0, .97, -2.82).
    // Overlapping horn collars slide over the previous vertebra as it
    // curls. The last three segments carry a forked cutting edge.
    for (let i = 0; i < links; i++) {
      const bone = site(
        link(bones.at(-1) || body, "Whip joint " + i, 0, i ? -drop : -0.031, i ? -dz : -0.753),
        "鞭尾",
        "waist"
      );
      bones.push(bone);
      const f = new Formwork(level),
        u = i / links;
      const r = 0.03 + 0.131 * (1 - u) ** 2;
      f.sweep(i % 2 ? indigo : skin(0x36364d), [
        [0, 0.009, 0.062, r * 0.88],
        [0, 0, -0.006, r * 1.122],
        [0, -drop + 0.006, -dz + 0.039, r * 0.979],
        [0, -drop, -dz - 0.026, r * 0.831],
      ]);
      if (i % 2 === 0)
        f.hoop(
          i % 4 ? bronze : gilt,
          0,
          -0.009,
          -0.043,
          r * 1.061,
          0.011 + r * 0.121,
          -0.163,
          0,
          0,
          8 + level * 2
        );
      for (const d of hands) {
        f.sweep(i % 2 ? lavender : nacre, [
          [d * r * 0.83, 0.021, 0.033, 0.031],
          [d * r, r * 0.42, -0.041, 0.021],
          [d * r * 1.55, r * 0.69, -dz, 0.002],
        ]);
        if (i < 8) f.rivet(lamp, [d * r * 1.061, r * 0.409, -dz * 0.5], 0.021);
      }
      if (i < 8)
        f.sweep(obsidian, [
          [0, 0.64 * r, 0, r * 0.437],
          [0, r * 1.267, -0.061, 0.037],
          [0, r * 1.769, -0.21, 0.004],
        ]);
      else if (i === 10) {
        for (const d of hands) {
          const a = [0, 0.031, 0.049],
            b = [d * 0.161, 0.126, 0.094];
          const c = [d * 0.139, 0, -0.153],
            q = [0, -0.057, -0.31];
          f.blade(copper, gunmetal, a, b, c, q, [d * 0.069, 0.054, -0.12], [d * 0.077, -0.115, -0.077]);
          f.sweep(gilt, [
            [...b, 0.006],
            [...c, 0.023],
            [...q, 0.009],
          ]);
        }
        f.orb(lamp, 0, 0.043, -0.049, 0.106, 0.081, 0.183);
      } else if (i === 11) {
        f.sweep(pearl, [
          [0, 0, 0.047, 0.051],
          [0, -drop, -dz, 0.001],
        ]);
      }
      bake(bone, f, "Tail strake");
    }
    const tip = child(bones.at(-1), "Whip point", 0, -drop, -dz);
    return { bones, tip };
  }

  // A single shaded surface for the animal and all embedded tackle.
  // Rest-space micro-patterns stay attached through twisting and replay.
  // The broad edge lights stay visible when the PC is using a software
  // context and the distant materials lose their fine grooves.
  function surface() {
    return new T.ShaderMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      uniforms: {
        knight: { value: new T.Vector4(0, 0, 0, 0) },
        surge: { value: new T.Vector3() },
      },
      vertexShader: `
        attribute float finish;
        attribute vec3 rest;
        varying vec3 baseTint, atRest, shell, viewNormal, eye;
        varying float layer;
        void main() {
          baseTint=color;
          atRest=rest;
          layer=finish;
          shell=(modelMatrix*vec4(position,1.)).xyz;
          viewNormal=normalMatrix*normal;
          vec4 p=modelViewMatrix*vec4(position,1.);
          eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }
      `,
      fragmentShader: `
        uniform vec4 knight;
        uniform vec3 surge;
        varying vec3 baseTint, atRest, shell, viewNormal, eye;
        varying float layer;
        float stripe(float x,float centre,float width) {
          float f=max(fwidth(x),.001);
          return 1.-smoothstep(width*.58,width+f*.64,abs(x-centre));
        }
        float grit(vec2 p) {
          vec3 a=fract(p.xyx*vec3(.1147,.1271,.1177));
          a+=dot(a,a.yzx+18.91);
          return fract((a.x+a.y)*a.z);
        }
        vec3 fin(vec3 base, float rim, float wet) {
          // A false eye surrounded by a broken yellow iris, silver
          // streamlines and a chain of smaller luminous pores.
          vec2 p=vec2(abs(atRest.x),atRest.z);
          float a=sin((p.x-.83)*3.21);
          vec2 t=(p-vec2(2.174,-.193))*vec2(2.396,2.549);
          t.y+=t.x*.423;
          float q=length(t);
          float twist=atan(t.y,t.x);
          float veins=sin(28.*p.x+6.*p.y+.87*a)+sin(56.*p.x+11.*p.y);
          base*=.817+.066*veins;
          float forks=sin(7.*twist+q*5.)*.051+cos(11.*twist-q*4.)*.027;
          float halo=q+forks;
          base+=vec3(.025,.069,.121)*stripe(halo,1.29,.067);
          float shade=1.-smoothstep(.66,1.08,q);
          base=mix(base,base*.167,shade);
          float scallop=.112*sin(3.*twist)+.043*sin(8.*twist);
          base+=vec3(.106,.264,.347)*stripe(halo,.989+scallop,.033);
          base+=vec3(.517,.319,.131)*stripe(halo,.751+scallop*.39,.039);
          float thread=18.*twist+1.877*sin(4.*twist)+q*.82;
          float dots=stripe(cos(thread),1.,.047)*stripe(halo,.884,.057);
          base+=vec3(.677,.663,.491)*dots;
          float inner=length(t*vec2(1.221,.946));
          float rays=.43+.57*sin(37.*twist+3.07*q)*sin(23.*twist-q);
          float cornea=stripe(inner,.43,.097);
          base+=vec3(.041,.392,.381)*cornea*(1.+.853*surge.x+.42*rays)*(1.-.87*surge.z);
          base+=vec3(.019,.129,.188)*stripe(inner,.357,.235)*rays;
          base+=vec3(.42,.73,.92)*(1.-smoothstep(.037,.126,length(t-.126)));
          float x=p.x+p.y*.219;
          float rib=abs(fract(x*2.84)-.5);
          float fleck=stripe(rib,0.,.061)*stripe(p.y,-.707+.11*a,.05);
          base+=vec3(.76,.86,.94)*fleck;
          vec2 d=p*vec2(21.,15.);
          d.y+=.39*sin(1.69*d.x);
          float pore=stripe(length(fract(d)-.5),0.,.079);
          float field=1.-smoothstep(.196,.544,length(fwidth(d)));
          base+=vec3(.157,.452,.413)*pore*grit(floor(d))*field;
          return base+vec3(.038,.069,.173)*rim+vec3(.139,.216,.317)*wet;
        }
        void main() {
          if(knight.w>.5) {
            vec3 ray=knight.xyz-cameraPosition;
            vec3 p=shell-cameraPosition;
            float k=dot(ray,p)/max(.0001,dot(ray,ray));
            if(k<1.014) {
              float span=length((p-ray*k)*vec3(1.,.679,1.));
              float fade=1.-smoothstep(.334,knight.w>1.5?1.209:.992,span);
              fade*=1.-smoothstep(-.05,.14,(k-1.)*length(ray));
              if(fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)))<fade*.86)discard;
            }
          }
          vec3 n=normalize(viewNormal);
          vec3 v=isOrthographic?vec3(0.,0.,1.):normalize(eye);
          if(dot(n,v)<0.)n=-n;
          float rim=pow(1.-clamp(dot(n,v),0.,1.),2.73);
          vec3 key=normalize(vec3(-.49,.711,.537));
          vec3 edge=normalize(vec3(.68,.42,-.6));
          float l=max(0.,dot(n,key)), back=max(0.,dot(n,edge));
          vec3 light=vec3(.282,.31,.487)+l*vec3(1.01,.867,.691)+back*vec3(.44,.619,.857);
          float shine=max(0.,dot(n,normalize(v+key)));
          float wet=pow(shine,51.);
          vec3 base=baseTint;
          float details=1.-smoothstep(.009,.051,length(fwidth(atRest)));
          vec2 grainAt=atRest.xz*vec2(229.,207.)+atRest.y*134.;
          float grain=(grit(floor(grainAt))-.5)*details;
          vec3 c=base*light;
          if(layer>1.58) {
            c=base*(1.071+1.61*surge.x+.17*surge.y)*(1.-.908*surge.z);
          } else if(layer>.5) {
            vec3 r=reflect(-v,n);
            float strip=pow(max(0.,1.-abs(r.y-.24)*1.982),3.);
            c+=base*(strip*.688+rim*.571+grain*.271);
            c+=vec3(.641,.623,.497)*wet+vec3(.038,.099,.126)*rim;
            if(layer>.99) c+=vec3(.092,.17,.213)*back;
            else {
              float green=grit(floor(grainAt*.066));
              float pitted=clamp((green-.43)*2.+grain*.72,0.,1.)*details;
              c=mix(c,c*vec3(.25,.79,.91)+vec3(.004,.071,.071),pitted*.57);
            }
          } else if(layer<-.5) {
            c+=vec3(.055,.089,.162)*rim+vec3(.174,.197,.318)*wet;
            c*=1.+.147*grain;
            if(abs(layer+2.)<.25)c=fin(c,rim,wet);
            else if(layer>-1.5) {
              vec2 uv=vec2(atRest.x,atRest.z+.47*atRest.y)*vec2(23.,26.);
              uv.x+=.5*mod(floor(uv.y),2.);
              float tile=length((fract(uv)-.5)*vec2(1.03,.67));
              float scale=stripe(tile,.343,.027);
              c+=vec3(.012,.029,.047)*pow(shine,5.);
              c+=(vec3(.068,.12,.149)*scale+vec3(.01,.019,.024)*grit(floor(uv)))*details;
            }
            else if(layer<-4.5)c*=1.+.344*sin(atRest.z*126.)*details;
          } else {
            c*=1.+.193*grain;
          }
          vec3 bright=max(vec3(0.),c-.671);
          c+=bright/(1.+1.79*bright)-bright;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `,
    });
  }
  // Each painted strip has two loose ends. Bind by station, so shared
  // corners on the frayed edges stay together even across material seams.
  // The normal rewind track stores these short bones, never per-frame
  // vertex buffers. Reconstruct from the same rest cloth on every draw.
  function bindSail({ cloth, bones, centres }, data) {
    const rows = centres.map((c, i) => ({
      x: c.x,
      bone: bones[i],
      m: new T.Matrix4(),
      offset: new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z),
    }));
    const buckets = data.parts
      .filter((part) => part.joint === cloth)
      .map((part) => {
        const p = part.p.slice(),
          n = part.n.slice(),
          indices = new Uint8Array(p.length / 3);
        for (let i = 0; i < indices.length; i++) {
          let j = 0;
          const x = abs(p[i * 3]);
          while (j < folds && x > abs(rows[j].x + rows[j + 1].x) / 2) j++;
          indices[i] = j;
        }
        return { part, p, n, indices };
      });
    const inv = new T.Matrix4(),
      point = V();
    return () => {
      inv.copy(cloth.matrixWorld).invert();
      for (const r of rows) r.m.multiplyMatrices(inv, r.bone.matrixWorld).multiply(r.offset);
      for (const { part, p, n, indices } of buckets) {
        for (let k = 0, i = 0; k < indices.length; k++, i += 3) {
          const m = rows[indices[k]].m;
          point.fromArray(p, i).applyMatrix4(m).toArray(part.p, i);
          point.fromArray(n, i).transformDirection(m).toArray(part.n, i);
        }
      }
    };
  }
  function skinning(actor, rig, studio) {
    const { wings, skull, shadow, body } = rig;
    const shader = surface();
    const materials = [skin(0), Art.pelt(0), horn(0), hide(0), chased(0), verdigris(0)].map(
      (p) => p.material
    );
    const paint = Art.articulate(actor, studio, {
      shader,
      materials,
      local: true,
      rigid: true,
      bounds: new T.Sphere(V(0, 1.54, -0.32), 5.12),
    });
    const data = actor.userData.hitSurface;
    const tags = [0, 1, 2, -1, -2, -4, -5, 1.12, 0.911];
    // Preserve the established metal, leather, horn and skin codes used
    // for the local spark colour, blade drag and transferred arm impulse.
    const finish = data.geom.attributes.finish;
    for (let i = 0; i < finish.count; i++) finish.array[i] = tags[finish.array[i]];
    for (const part of data.parts) {
      let n = part.joint;
      while (n && !n.userData.target) n = n.parent;
      part.site = n.userData.target;
      part.region = part.site.region;
    }
    const bend = wings.map((w) => bindWing(w, data, actor));
    for (const sail of rig.wreck.sails) bend.push(bindSail(sail, data));
    data.flexBow = () => {
      for (const fit of bend) fit();
    };
    actor.userData.occlude = (hero, mode) => {
      shader.uniforms.knight.value.set(hero.x, 1.077, hero.z, mode);
    };
    // The replay already records joint transforms and the presence of
    // every lamp. Use its normal expression word for the three channels
    // that cannot be inferred from those transforms. This keeps gusts,
    // copper hooks and eye light in the recorded phase of the attack.
    let packed = 0;
    function restore(value = 0) {
      packed = value;
      const heat = (value & 1023) / 1023;
      shader.uniforms.surge.value.set(heat, ((value >>> 10) & 1023) / 511, (value >>> 20) / 1023);
      for (const { glow } of skull.eyes) if (glow) glow.material.opacity = 0.32 + 0.351 * heat;
      for (const { arc } of wings) arc.material.opacity = clamp((arc.scale.x - 0.43) * (0.807 / 1.374));
      if (shadow) shadow.material.opacity = 0.941 - 0.664 * clamp(body.position.y / 2.941);
    }
    actor.userData.expression = {
      get packed() {
        return packed;
      },
      restore,
    };
    return (a) => {
      const fade = smooth(a.fall, 0.229, 0.782);
      restore(
        Math.round(a.heat * 1023) | (Math.round(a.damage * 511) << 10) | (Math.round(fade * 1023) << 20)
      );
      paint();
    };
  }

  // Each move uses three clocks. Wind finishes at strike(0) and
  // strike finishes at recover(0), including on a skipped render.
  function action(e) {
    const n = e.motion,
      beat = e.beat,
      u = clamp(e.u || 0);
    const wind = beat === "wind" ? u : 1;
    const strike = beat === "strike" ? u : beat === "recover" ? 1 : 0;
    const recover = beat === "recover" ? u : 0;
    const side = e.side === -1 ? -1 : 1;
    const ram = n === "ram",
      tail = n === "tail",
      bolt = n === "bolt";
    const vortex = n === "vortex",
      breach = n === "breach";
    // Keep attack geometry exact over the whole sweep and on either
    // side of the discrete lightning release at 26% of the strike.
    const line = smooth(wind, 0.431, 0.971) * (1 - smooth(recover, 0, 0.556));
    const wheel = tail ? line : 0;
    const launch = bolt ? line * (1 - smooth(strike, 0.328, 0.813)) : 0;
    const charge = bolt ? smooth(wind, 0.086, 0.964) * (1 - smooth(strike, 0.26, 0.641)) : 0;
    const spark = bolt ? band(strike, 0.216, 0.269, 0.29, 0.643) : 0;
    const boltKick = bolt ? band(strike, 0.297, 0.547, 0.592, 1) : 0;
    const windBack = ram ? smooth(wind, 0.052, 0.742) * (1 - smooth(wind, 0.75, 1)) : 0;
    const drive = ram ? line : 0;
    const brake = ram ? band(recover, 0, 0.198, 0.252, 0.894) : 0;
    const dive = breach ? smooth(wind, 0.13, 0.978) * (1 - smooth(strike, 0.021, 0.52)) : 0;
    const slam = breach ? smooth(strike, 0.225, 0.52) * (1 - smooth(recover, 0, 0.82)) : 0;
    const rebound = breach ? band(strike, 0.52, 0.707, 0.72, 0.987) : 0;
    const pull = vortex ? smooth(wind, 0.09, 1) * (1 - smooth(strike, 0.708, 0.89)) : 0;
    const snap = vortex ? smooth(strike, 0.721, 0.89) * (1 - smooth(recover, 0, 0.87)) : 0;
    const pump = pull * sin(3 * PI * strike) * smooth(strike, 0, 0.16);
    const loose = n === "break" ? 1 - smooth(u, 0.61, 1) : 0;
    const open = max(loose, smooth(e.opening || 0, 0, 0.328));
    const buckle = loose * sin(18.14 * u) * Math.exp(-u * 4.81);
    return {
      n,
      u,
      side,
      strike,
      wind,
      recover,
      wheel,
      launch,
      charge,
      spark,
      boltKick,
      drive,
      brake,
      windBack,
      dive,
      slam,
      rebound,
      pull,
      snap,
      pump,
      loose,
      buckle,
      open,
      coil: tail ? band(wind, 0, 0.513, 0.63, 1) : 0,
      locked: max(wheel, drive, launch),
      heat: max(
        charge,
        (0.74 + 0.112 * pump) * pull,
        0.73 * windBack,
        0.65 * dive,
        0.79 * wheel,
        0.51 * open
      ),
    };
  }

  function controller(actor) {
    const steerBody = steer(12.4, 4.38);
    const bank = { p: 0, v: 0 },
      lag = { p: 0, v: 0 },
      slip = { p: 0, v: 0 };
    const load = { p: 0, v: 0 },
      drag = { p: 0, v: 0 },
      tear = { p: 0, v: 0 };
    const state = [bank, lag, slip, load, drag, tear];
    let last = -Infinity,
      bearing = 0,
      lock = 0;
    return (e, t, a) => {
      const m = Art.motion.sample(actor, e, 1.74, 0.037);
      const shock = FrostLimbs.sample(e, actor.userData.contactMarks);
      const heading = e.angle || 0;
      const elapsed = t - last;
      const reset = elapsed < 0 || elapsed > 0.315;
      let motion;
      if (reset) {
        motion = steerBody(heading, t, a.locked, true);
        for (const axis of state) axis.p = axis.v = 0;
        tear.p = e.phase || 0;
        drag.p = clamp(e.walk || 0);
      } else {
        // A large body is sensitive to even a few degrees of overshoot.
        // Resolve the bank and the delayed tail on a common short step.
        // A change faster than the fastest wind is instantaneous, not
        // movement that already occurred during the preceding interval.
        const angle = wrap(heading - bearing);
        const snap = abs(angle) > max(0.384, elapsed * 21.5) && a.locked < 1;
        const steps = Math.ceil(elapsed * 115);
        for (let j = 1; j <= steps; j++) {
          const u = j / steps,
            end = j === steps;
          const face = snap ? bearing : end ? heading : bearing + u * angle;
          motion = steerBody(face, end ? t : last + u * elapsed, end ? a.locked : mix(lock, a.locked, u));
          const dt = motion.dt;
          spring(bank, clamp(motion.spin / 5.32, -1, 1), dt, 14.4);
          rebound(lag, bank.p, dt, 9.91, 6.19);
          rebound(slip, m.side, dt, 15.37, 8.9);
          rebound(load, m.k, dt, 17.1, 10.12);
          spring(drag, clamp(e.walk || 0), dt, 8.91);
          spring(tear, e.phase || 0, dt, 16.1);
        }
        if (!steps || snap) motion = steerBody(heading, t, a.locked);
      }
      bearing = heading;
      lock = a.locked;
      last = t;
      // A preview may provide flash alone. A simulation supplies the
      // full spring and reaction and must never get a second impulse.
      const flash = !e.reaction && !e.flex ? clamp((e.flash || 0) * 6) : 0;
      if (flash) actor.userData.lightPulse = 0.246 * flash;
      const fall = clamp(e.fall || 0),
        dead = fall > 0 || (e.hp <= 0 && e.fall != null);
      const free = dead ? 0 : 1 - a.locked;
      const spent = 1 - 0.89 * max(a.slam, a.snap, a.loose);
      const idle = free * spent;
      const phase = t * 3.68,
        flutter = sin(phase),
        gust = sin(phase - 0.982);
      const stunned = clamp(e.stun || 0);
      const k = m.k + 0.31 * load.p + flash * 0.372;
      const gather = a.side * a.coil;
      const turn = bank.p * idle;
      const settle = 0.874 - 0.106 * smooth(a.strike, 0.52, 0.782);
      const sinking = 0.739 * a.loose + 0.331 * a.snap + settle * a.slam;
      const forward = m.along + 0.18 * (shock?.nod || 0);
      let y =
        1.35 +
        idle * (0.086 * gust + 0.029 * sin(t * 1.78) + 0.046 * drag.p) +
        a.windBack * 0.14 -
        a.drive * 0.334 +
        a.brake * 0.224 +
        a.pull * 0.316 +
        a.pump * 0.104 +
        1.713 * a.dive +
        0.354 * a.rebound -
        sinking +
        a.buckle * 0.246;
      y += idle * ((m.thrust || 0) - 0.149 * k - 0.246 * stunned + 0.154 * a.boltKick);
      const roll =
        -0.213 * turn +
        idle * (0.043 * sin(t * 1.983) - 0.122 * m.side + 0.061 * slip.p + (shock?.bank || 0)) -
        0.229 * gather +
        a.side * (0.218 * a.boltKick - 0.133 * a.charge * free + 0.135 * a.loose);
      const pitch =
        idle * (0.056 * flutter + 0.084 * forward + 0.073 * k + 0.026 * drag.p) +
        a.drive * 0.139 -
        0.218 * a.brake -
        0.226 * a.windBack -
        0.313 * a.dive +
        0.046 * a.slam +
        a.pull * 0.173 +
        0.071 * a.snap +
        0.126 * a.loose -
        0.381 * a.buckle;
      const yaw = motion.lag + idle * (0.109 * m.twist + 0.039 * slip.p) - gather * 0.316;
      const damage = clamp(tear.p, 0, 2);
      return {
        ...a,
        m,
        k,
        shock,
        t,
        free,
        idle,
        fall,
        dead,
        reset,
        pitch,
        roll,
        yaw,
        y,
        phase,
        turn,
        lag: lag.p,
        slip: slip.p,
        drag: drag.p,
        damage,
      };
    };
  }

  // Constrain the lower tangent as the ray flies close to the rock.
  // Each spar is a fixed length. Successive angles are relative to
  // the previous section and never produced by stretching the mesh.
  function wingPose(wing, a) {
    const { rays, hems, d, arc } = wing;
    const { phase, idle, drive, side, pull, slam, dive, loose, wheel, charge, brake } = a;
    const hit = a.shock?.arms[d < 0 ? 0 : 1];
    const pressed = max(0, d * a.turn),
      outside = max(0, -d * a.turn);
    const load = d * side;
    const marked = load > 0 ? 1 : 0.22;
    const yaw = d * a.roll;
    const v = phase - 0.17 * d;
    const beat = 0.51 + 0.167 * a.drag;
    let lift = 0,
      sweep = 0,
      twist = 0;
    const stressed = max(0, d * a.m.side);
    let high = a.y + ribs[0] * sin(yaw);
    for (let j = 0; j < rays.length; j++) {
      const u = fraction(ribs[j]),
        ray = rays[j],
        fringe = hems[j];
      const s = v - 2.96 * u;
      const arch = 0.249 - u * 0.384;
      const travel = smooth(u, 0.276, 0.96);
      const lever = smooth(u, 0.372, 0.722);
      const free = 1 - max(a.launch * (1 - lever), wheel);
      let rise =
        idle *
        (arch +
          beat * (0.473 + 0.683 * u) * sin(s) +
          0.107 * sin(s * 2.13 + 0.37) * u +
          0.177 * pressed -
          0.268 * outside +
          0.104 * d * a.lag -
          0.241 * stressed +
          0.159 * d * a.slip);
      rise +=
        free *
        (0.228 * a.windBack +
          0.592 * (brake + dive) +
          (0.121 + 0.32 * a.pump) * pull +
          0.293 * pull * sin(4.97 * PI * a.strike - u * 3.42) -
          0.467 * a.snap * (1 - u) +
          0.293 * a.coil * load -
          0.229 * a.boltKick * marked +
          0.074 * slam -
          0.106 * loose);
      rise +=
        drive * (0.187 + 0.324 * cos(PI * a.strike - 3.26 * u) + 0.33 * travel) +
        wheel * (0.181 * load + 0.267 * sin(a.strike * tau - u * 4.6) - 0.04) +
        charge * lever * (load > 0 ? 1.196 : 0.118);
      if (hit) rise += free * (hit.roll * d * 0.89 + hit.tilt * d * u * 1.21);
      let back =
        0.096 * cos(s - 0.719) * idle +
        0.336 * pressed +
        0.082 * outside +
        drive * (0.59 + 0.364 * travel) -
        0.117 * brake +
        0.32 * dive +
        0.101 * loose -
        0.201 * pull +
        0.354 * a.snap +
        0.198 * a.windBack +
        0.48 * wheel * load * (1 - 0.337 * u) +
        0.091 * stressed * free +
        charge * lever * 0.309;
      const angle =
        idle * (0.071 * cos(s) + 0.124 * a.drag * u) +
        0.196 * drive -
        0.117 * dive +
        pull * (0.36 + 0.127 * a.pump) +
        0.284 * wheel * load;
      let curl =
        idle * (0.166 * sin(s - 1.026) + 0.061 * d * a.lag) +
        pull * 0.26 * sin(4 * PI * a.strike - u) +
        0.19 * brake -
        0.18 * drive;
      if (a.dead) {
        const t = a.fall,
          beat = band(t, 0.019, 0.228, 0.251, 0.518);
        const final = band(t, 0.432, 0.594, 0.609, 0.817);
        rise =
          -0.241 * (1 - u) +
          beat * (0.756 * sin(10.89 * t - 2.64 * u + d) + 0.341) +
          final * (0.34 - 0.134 * load) * sin(17 * t - 3.42 * u + 0.763 * d);
        const settle = 1 - smooth(t, 0.391, 0.883);
        back = 0.158 + 0.067 * d + 0.118 * cos(12 * t - 3.161 * u) * settle;
        curl = 0.11 * sin(t * 28.4 - 3.11 * u) * settle;
      }
      // Raise a descending spar early enough for the entire trailing lip.
      const length = (ribs[j + 1] || ribs[j]) - ribs[j];
      if (length) {
        const stop = 0.134 + 0.224 * (1 - u) + 0.312 * abs(a.pitch);
        const space = high - stop;
        rise = max(rise, Math.asin(clamp(-space / length, -1, 0.73)) - yaw);
        high += length * sin(rise + yaw);
      }
      const twistAt = a.dead ? -0.021 : angle;
      ray.rotation.set(twistAt - twist, d * (back - sweep), d * (rise - lift), "YZX");
      fringe.rotation.x = curl;
      twist = twistAt;
      lift = rise;
      sweep = back;
    }
    const lit = a.dead ? 0 : (charge + 0.87 * a.spark) * marked;
    arc.visible = lit > 0.005;
    arc.scale.setScalar(0.43 + 1.374 * lit);
  }

  function tailPose(tail, a) {
    const bend = (1 - a.wheel) * (1 - a.drive * 0.624);
    const swish = a.t * 3.441 + 0.013;
    for (const [i, bone] of tail.bones.entries()) {
      const u = i / links,
        s = swish - 3.79 * u;
      let x =
        0.063 * cos(s + 1.196) +
        0.043 * sin(s * 1.717) +
        0.126 * a.drive * (1 - u) -
        0.173 * a.dive * (1 - u) +
        0.066 * a.slam +
        0.067 * a.loose * (1 - u);
      let y =
        0.137 * sin(s) +
        0.076 * sin(0.568 * swish - 3.274 * u) +
        0.12 * a.lag +
        0.052 * a.slip +
        0.18 * a.coil * a.side;
      if (a.dead) {
        const k = 1 - smooth(a.fall, 0.358, 0.825);
        x = -0.036 + 0.077 * k * sin(23.17 * a.fall - 4.32 * u);
        y = 0.136 * a.side * (1 - u) + 0.113 * k * sin(19.31 * a.fall - 4.51 * u);
      }
      bone.rotation.set(x * bend, y * bend, 0.033 * cos(s) * bend * (1 - smooth(a.fall, 0.51, 0.817)));
    }
  }

  // The luff is tied down. Pass each change in tension down the
  // remaining cloth as a travelling wave, with extra drag on a turn.
  function stream({ bones }, a, i, t, free) {
    const gust = 7.11 * t + i * 1.617;
    const drive = a.drive + 0.38 * a.dive - 0.51 * a.brake;
    let x = 0,
      y = 0,
      z = 0;
    for (let j = 1; j <= folds; j++) {
      const u = j / folds,
        w = smooth(u, 0, 0.36);
      const phase = gust - 6.173 * u,
        wind = free * w * (1 + 0.36 * a.drive);
      const pitch =
        (0.239 * drive - 0.243 * (1 - free) + 0.114 * a.k) * w +
        wind * (0.183 * sin(phase) + 0.053 * sin(1.93 * phase));
      const yaw = -0.224 * a.lag * w + 0.196 * wind * sin(0.731 * phase + i);
      const roll = 0.246 * wind * sin(1.417 * phase + 0.6);
      bones[j].rotation.set(pitch - x, yaw - y, roll - z, "YXZ");
      x = pitch;
      y = yaw;
      z = roll;
    }
  }
  function posture(rig, a) {
    const { body, skull: q, wreck: r, tail, wings } = rig;
    const { t, phase, m, shock, dive, drive, brake, loose, pull, idle, dead, fall, side } = a;
    // Position is the keel, never a replacement for the collision root.
    body.position.set(
      idle * (0.058 * m.side + 0.041 * a.slip),
      a.y,
      idle * (0.043 * m.along - 0.058 * sin(phase + 0.74))
    );
    body.rotation.set(a.pitch, a.yaw, a.roll, "YXZ");
    const nod = 0.081 * sin(phase - 0.574) + 0.159 * m.along + 0.092 * a.k;
    const toss = shock ? shock.nod + 0.324 * shock.bank : 0;
    q.head.position.z = 0.39 + 0.0309 * drive;
    q.head.rotation.set(
      idle * (nod + toss) - 0.147 * loose - 0.198 * brake + 0.144 * pull + a.buckle * 0.273,
      idle * (0.106 * a.turn + 0.149 * m.twist + (shock?.yaw || 0)) + 0.074 * a.wheel * side,
      idle * (0.162 * a.turn - 0.239 * m.side) + 0.168 * a.boltKick * side
    );
    let gape =
      0.186 +
      idle * (0.101 * cos(phase - 0.932) + 0.177 * a.k) +
      0.457 * drive +
      0.562 * pull +
      0.074 * a.pump +
      0.081 * loose +
      0.253 * a.charge +
      0.303 * dive -
      0.19 * a.slam;
    const flick = 1 - smooth(fall, 0.436, 0.829);
    if (dead) {
      a.y = 0.466 + 0.149 * band(fall, 0.405, 0.517, 0.521, 0.675);
      a.pitch = 0.016 + 0.172 * sin(12.45 * fall) * flick;
      a.roll = side * (0.041 + 0.249 * sin(10.81 * fall) * flick);
      body.position.set(0, a.y, 0);
      body.rotation.set(a.pitch, side * 0.211 * smooth(fall, 0.026, 0.499), a.roll, "YXZ");
      q.head.rotation.set(-0.082 + 0.15 * sin(19 * fall) * flick, side * 0.162, -a.roll * 0.679);
      gape = 0.072 + flick * (0.143 + 0.142 * sin(33.67 * fall));
    }
    gape = clamp(gape, 0.021, 0.867);
    q.jaw.rotation.x = gape;
    q.sac.position.y = -0.153 - gape * 0.169;
    q.sac.scale.set(1, 0.568 + gape * 0.793, 1);
    q.sac.rotation.x = 0.422 * gape;
    const charge = dead ? 0 : a.heat;
    const twitch = dead ? 8 * fall : t;
    const free = dead ? flick : 1;
    r.back.rotation.set(0.044 * free * sin(phase) - 0.057 * a.k, 0.063 * a.lag, -0.056 * a.slip);
    for (let i = 0; i < 2; i++) {
      const d = hands[i],
        eye = q.eyes[i];
      const wince = shock?.face?.blink[i] || 0;
      const blink = dead ? 1 - flick : max(wince, 0.37 * a.slam, 0.39 * loose);
      eye.brow.rotation.z = d * (0.069 * free * sin(twitch * 3.19) + 0.182 * charge);
      eye.brow.position.y = -0.087 * blink - 0.039 * a.k;
      eye.pupil.scale.y = 1 - 0.946 * blink;
      eye.pupil.position.z = -0.076 * blink;
      if (eye.glow) eye.glow.scale.setScalar((0.68 + 0.257 * charge) * (1 - blink));
      q.scrolls[i].rotation.set(
        0.117 * sin(phase - 1.742 + 0.66 * d) * free - 0.298 * gape + 0.133 * drive,
        d * (0.264 + 0.381 * gape - drive * 0.159 + 0.038 * sin(twitch * 3.83) * free + 0.082 * loose),
        -d * (0.101 + 0.712 * gape + 0.113 * cos(phase + d) * free)
      );
      // Lift one armoured rail at each threshold, exposing the amber
      // gash beneath. A counter opens both sides until the last fraction
      // of the punish window, even while the ray starts rising again.
      const split = clamp(a.damage - i),
        tremor = free * sin(5.46 * twitch + i);
      r.plates[i].rotation.set(
        -0.193 * split,
        -d * 0.158 * split,
        d * (0.063 * free * a.k + split * (0.154 + 0.052 * tremor) + 0.164 * a.open)
      );
      r.plates[i].position.x = d * (split * (0.046 + 0.019 * tremor) + a.open * (0.081 + 0.018 * tremor));
      stream(r.sails[i], a, i, dead ? fall * 1.61 : t, free);
      wingPose(wings[i], a);
    }
    tailPose(tail, a);
  }

  // The landing pad is defined in the actor frame, including in the
  // rotating bestiary. Project only the lowest rigid fittings onto it.
  // Then bend the free barb link by link along the plane. Every link
  // keeps its full length, even during a low, sideways death throw.
  function ground(root, rig) {
    const { body, tail } = rig;
    const parts = root.userData.hitSurface.parts.filter(
      ({ site, joint }) =>
        !site.side && site.joint !== "waist" && !rig.wreck.sails.some((s) => s.cloth === joint)
    );
    const inv = new T.Matrix4(),
      transform = new T.Matrix4();
    const prior = quat(),
      q = quat(),
      correction = quat(),
      world = quat();
    const at = V(),
      next = V(),
      dir = V(),
      goal = V();
    const increment = V(0, -drop, -dz),
      size = increment.length();
    return () => {
      if (body.position.y < 1.16) {
        root.updateMatrixWorld(true);
        inv.copy(root.matrixWorld).invert();
        let y = Infinity;
        for (const { joint, p } of parts) {
          const m = transform.multiplyMatrices(inv, joint.matrixWorld).elements;
          for (let j = 0; j < p.length; j += 3)
            y = min(y, m[1] * p[j] + m[5] * p[j + 1] + m[9] * p[j + 2] + m[13]);
        }
        if (y < 0.051) body.position.y += 0.027 + 0.024 * Math.exp((y - 0.051) / 0.024) - y;
      }
      prior.copy(body.quaternion);
      at.copy(tail.bones[0].position).applyQuaternion(prior).add(body.position);
      for (let i = 0; i < links; i++) {
        const bone = tail.bones[i];
        world.multiplyQuaternions(prior, bone.quaternion);
        dir.copy(increment).applyQuaternion(world);
        next.copy(dir).add(at);
        const clearance = i > 8 ? 0.144 : 0.088 + 0.212 * (1 - i / links) ** 2;
        const extra = next.y - clearance;
        if (extra < 0.056) {
          const rise = clamp(clearance + 0.056 * Math.exp(extra / 0.056 - 1) - at.y, -size, size);
          const extent = sqrt(max(0, size * size - rise * rise)) / (Math.hypot(dir.x, dir.z) || 1);
          goal.set(dir.x * extent, rise, dir.z * extent);
          next.copy(goal).add(at);
          correction.setFromUnitVectors(dir.normalize(), goal.normalize());
          world.premultiply(correction);
          bone.quaternion.copy(q.copy(prior).invert().multiply(world));
        }
        at.copy(next);
        prior.copy(world);
      }
    };
  }

  // Carry exactly the last drawn transforms into a broken charge or
  // fatal blow. An interruption can occur halfway up a leap or while
  // the opposite wing is planted. Do not recreate the old attack.
  function interruptions(body) {
    const nodes = [];
    body.traverse((o) => {
      if (o.isGroup || o.isBone) nodes.push({ o, p: V(), q: quat(), s: V() });
    });
    let current = "",
      last = "",
      height = 0;
    return (a, pose) => {
      if (a.reset) current = last = "";
      const clip = a.dead ? "fall" : a.n === "break" ? "break" : "";
      if (clip && clip !== last && last) {
        for (const { o, p, q, s } of nodes) {
          p.copy(o.position);
          q.copy(o.quaternion);
          s.copy(o.scale);
        }
        height = body.position.y;
        current = clip;
      }
      last = clip || "alive";
      if (!clip) current = "";
      pose();
      if (!clip || current !== clip) return;
      const u = a.dead ? a.fall : a.u;
      const blend = 1 - smooth(u, 0, a.dead ? 0.379 : 0.147);
      if (blend > 0)
        for (const { o, p, q, s } of nodes) {
          o.position.lerp(p, blend);
          o.quaternion.slerp(q, blend);
          o.scale.lerp(s, blend);
        }
      if (a.dead && u < 0.405) body.position.y = mix(height, a.y, (u / 0.405) ** 2);
    };
  }

  // A fan of detached droplets and bronze chips on contact with the
  // rock. One dynamic draw. No collision bodies or lingering listeners.
  function spray(parent, level) {
    const count = 27 + level * 14,
      geo = new T.BufferGeometry();
    const field = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage);
    const faces = [],
      tints = [],
      rng = Art.random(23717);
    const drops = Array.from({ length: count }, (_, i) => {
      const a = (tau * (i + rng() * 0.85)) / count,
        k = 4 * i;
      faces.push(k, k + 1, k + 2, k + 2, k + 3, k);
      const shade = color(i % 5 ? (i % 2 ? 0x98cad5 : 0x65aaa6) : 0xf0bc67);
      for (let j = 0; j < 4; j++) tints.push(shade.r, shade.g, shade.b);
      return {
        x: sin(a),
        z: cos(a),
        along: 1.06 + 1.79 * rng(),
        up: 0.37 + 0.81 * rng(),
        lag: rng() * 0.3,
      };
    });
    geo.setAttribute("position", field);
    geo.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(count * 12, 3));
    geo.setIndex(faces);
    geo.boundingSphere = new T.Sphere(V(0, 0.5, 0), 5.2);
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
    const o = child(parent, "Keel spray", 0, 0, 0, new T.Mesh(geo, mat));
    o.userData.fly = true;
    return (a) => {
      const beat = a.dead
        ? (a.fall - 0.405) / 0.377
        : a.n === "breach"
          ? (a.strike - 0.52) / 0.512 + a.recover * 3.09
          : -1;
      o.visible = beat >= 0 && beat < 1;
      if (!o.visible) return;
      for (let i = 0; i < count; i++) {
        const { x, z, along, up, lag } = drops[i];
        const t = clamp((beat - lag) / (1 - lag)),
          k = i * 4;
        const r = 0.72 + t * along;
        const y = 0.049 + 3.01 * t * (1 - t) * up,
          w = 0.049 * sin(t * PI);
        const dx = x * along * w,
          dy = 3.01 * up * (1 - 2 * t) * w,
          dz = z * along * w;
        field.setXYZ(k, r * x - dx, y - dy, r * z - dz);
        field.setXYZ(k + 1, r * x - z * w * 0.5, y, r * z + x * w * 0.5);
        field.setXYZ(k + 2, r * x + dx, y + dy, r * z + dz);
        field.setXYZ(k + 3, r * x + z * w * 0.5, y, r * z - x * w * 0.5);
      }
      field.needsUpdate = true;
    };
  }

  function actor(e = {}, view = null, studio = false) {
    const quality = view?.quality || Art.detail;
    const low = quality === "fast" || ((view?.software ?? Art.software) && quality !== "fine");
    const level = studio || quality === "fine" ? 2 : low ? 0 : 1;
    const root = new T.Group(),
      data = root.userData;
    root.name = "Sail eater";
    data.champion = true;
    const body = site(link(root, "Keel"), "躯干");
    hull(body, level);
    const q = skull(body, level),
      wreck = wreckage(body, level);
    const wings = hands.map((d) => wing(body, d, level));
    const tail = whip(body, level);
    const mounts = Art.plates.palette(3, 0x4cdac3, 2);
    for (const [i, d] of hands.entries()) {
      Art.plates.pin(
        root,
        body,
        mounts,
        d,
        [d * 0.706, 0.162, 0.498],
        [-0.486, d * 0.957, -d * 0.192],
        0.861
      );
      site(data.plates.get(d).node, "翼根铜甲", "shoulder", d, wings[i].rays[0]);
    }
    Art.plates.pin(root, q.head, mounts, 0, [0, 0.36, 0.54], [-0.91, 0, 0], 0.939);
    site(data.plates.get(0).node, "额甲", "head", 0, q.head);
    data.hooks = wings.map((w) => w.hook);
    data.wingTips = wings.map((w) => w.tip);
    data.mouth = q.mouth;
    data.tailTip = tail.tip;
    const shadow = !studio && child(root, "Ray shadow", 0, 0.041, -0.24, Art.shadow(7.19, 4.012, 0.78));
    const rig = { body, skull: q, wreck, wings, tail, shadow };
    const paint = skinning(root, rig, studio);
    const control = controller(root),
      carry = interruptions(body),
      land = ground(root, rig);
    const splash = !studio && spray(root, level);
    data.pose = (unit, t = 0, game) => {
      const dead = (unit.fall || 0) > 0 || (unit.hp <= 0 && unit.fall != null);
      const a = control(unit, t, action(dead ? { side: unit.side } : unit));
      // Changing difficulty in the inspection case redraws at the same
      // time. There is no elapsed interval to animate a new broken plate.
      if (studio || dead) a.damage = clamp(unit.phase || 0, 0, 2);
      if (dead) {
        a.phase = a.fall * 4.73;
        a.lag = a.slip = a.turn = a.k = 0;
        a.t = a.fall;
      }
      root.position.set(unit.x || 0, 0, unit.z || 0);
      root.rotation.set(0, unit.angle || 0, 0);
      carry(a, () => posture(rig, a));
      Art.plates.pose(root, unit);
      land();
      if (shadow) {
        const clearance = clamp(body.position.y / 2.941);
        shadow.scale.set(1 + clearance * 0.203 - a.drive * 0.238, 1 + clearance * 0.139, 1);
      }
      if (splash) splash(a);
      if (game?.h && !studio) data.occlude(game.h, view?.chase ? 2 : 1);
      paint(a);
    };
    data.pose(e, view?.t || 0);
    return root;
  }
  return { actor };
})();
