"use strict";
// Caravan wardens. Local +Z is forward. Rigid joints, sliding plates
// and membranes share the articulated skin, flash and wear path. No
// animation clocks are advanced here, including when inspecting in F3.
Art.roadborn = (() => {
  const { T, Form, alloy, chased, lacquer, lit, horn, pelt, hide, tau } = Art;
  const { leaf, mount, brooch } = Art.craft;
  const R = FrostRoadborn;
  const { max, min, sin, cos, atan2, hypot, acos, PI } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const sides = [-1, 1];
  const black = alloy(0x171b25),
    iron = alloy(0x384154),
    steel = alloy(0x8399a9);
  const brass = chased(0xba803d),
    gold = alloy(0xf0bc61),
    pale = alloy(0xffe5ac),
    silver = alloy(0xd0e4ef);
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const o = new T.Group();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  // Vary the section along the spine instead of intersecting ellipsoids.
  // Cross-product normals are continuous around the loft, including the
  // hair seam. Each row gives z, centre height, half-width and half-depth.
  function loft(f, paint, rows, n = 16) {
    const b = f.start(paint),
      start = b.p.length / 3;
    const at = (i, a) => {
      const [z, y, w, h] = rows[i];
      return new T.Vector3(sin(a) * w, y + cos(a) * h, z);
    };
    for (let i = 0; i < rows.length; i++) {
      const prev = max(0, i - 1),
        next = min(i + 1, rows.length - 1);
      for (let j = 0; j <= n; j++) {
        const phase = (tau * j) / n;
        const v = at(i, phase);
        const cross = at(i, phase + 0.01).sub(at(i, phase - 0.01));
        const normal = at(next, phase).sub(at(prev, phase)).cross(cross).normalize();
        f.vertex(b, v, normal, (4 * j) / n, rows[i][0] * 1.42, 0.82 + 0.18 * cos(phase));
        if (i && j) {
          const k = start + i * (n + 1) + j;
          b.idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
        }
      }
    }
  }
  function belt(f, c, z, y, w, h, depth, x = 0) {
    f.turn(
      c,
      x,
      y,
      z,
      [
        [-depth / 2, w * 0.946],
        [-depth * 0.338, w],
        [depth * 0.338, w],
        [depth / 2, w * 0.946],
      ],
      h / w,
      16,
      PI / 2,
    );
  }
  // A split forehoof has a dark sole, a polished outside wall and a
  // separate fetlock. Front knees and rear hocks articulate oppositely.
  function leg(parent, d, front) {
    const shoulder = joint(parent, "Shoulder " + d + " " + front, d * 0.373, 0, front ? 0.697 : -0.817);
    const high = front ? 0.777 : 0.802,
      low = front ? 0.655 : 0.636,
      ankle = 0.232;
    const knee = joint(shoulder, "Carpus", 0, -high);
    const joint3 = joint(knee, "Fetlock", 0, -low);
    const hoof = joint(joint3, "Split hoof", 0, -ankle);
    const a = new Form(),
      b = new Form(),
      c = new Form(),
      foot = new Form();
    a.orb(pelt(front ? 0x61442e : 0x684532), 0, -0.164, 0, 0.505, 0.841, 0.687);
    a.sweep(
      pelt(0x5e402d),
      [
        [0, 0.07, 0, 0.233],
        [0, -0.309, front ? 0.028 : -0.063, 0.254],
        [0, -high + 0.097, 0, 0.121],
        [0, -high, 0, 0.126],
      ],
      10,
    );
    a.sweep(
      pelt(0x33251e),
      [
        [d * 0.151, -0.033, 0.13, 0.074],
        [d * 0.143, -0.26, 0.083, 0.083],
        [d * 0.086, -0.499, 0.014, 0.022],
      ],
      6,
    );
    a.rod(brass, 0, -high + 0.12, 0, 0.275, 0.087, 0.272);
    a.rod(gold, 0, -high + 0.156, 0, 0.284, 0.019, 0.288);
    a.rock(pale, d * 0.132, -high + 0.128, 0, 0.047, 0.053, 0.05);
    b.orb(hide(0x2c211f), 0, 0, 0, 0.257, 0.228, 0.273);
    b.sweep(
      pelt(0xae9268),
      [
        [0, 0, 0, 0.096],
        [0, -low * 0.329, -0.019, 0.114],
        [0, -low * 0.873, 0, 0.078],
        [0, -low, 0, 0.106],
      ],
      9,
    );
    b.rod(hide(0x493224), 0, -low + 0.075, 0, 0.181, 0.149, 0.193);
    b.rod(brass, 0, -low + 0.118, 0, 0.19, 0.03, 0.201);
    c.sweep(
      pelt(0x453025),
      [
        [0, 0.011, 0, 0.103],
        [0, -0.136, 0, 0.082],
        [0, -ankle, 0, 0.123],
      ],
      9,
    );
    c.tip(horn(0x453123), 0, -0.048, -0.088, 0.08, 0.136, 0.089, 2.53);
    foot.orb(hide(0x332721), 0, 0.039, -0.019, 0.239, 0.173, 0.204);
    for (const side of sides) {
      foot.turn(
        horn(0x312c2c),
        side * 0.057,
        0,
        0.053,
        [
          [-0.083, 0.023],
          [-0.076, 0.077],
          [-0.033, 0.08],
          [0.061, 0.069],
          [0.095, 0.031],
        ],
        1.81,
        8,
      );
      foot.rod(horn(0x1b1b1d), side * 0.057, -0.069, 0.056, 0.149, 0.031, 0.269);
    }
    mount(shoulder, a);
    mount(knee, b);
    mount(joint3, c);
    mount(hoof, foot);
    return ({ m, fall, t, walk, run, prep, charge, tilt, buckle, bodyY, wave, id }) => {
      // A walking diagonal pair becomes an asymmetric four-beat
      // gallop. The stance interval shortens as the stride lengthens.
      // In stance each hoof travels backward exactly one world metre
      // per metre of displacement, until the fetlock starts to lift.
      const gallop = id === 0 ? charge : 0;
      const stride = mix(2.183, 5.641, gallop),
        duty = mix(0.536, 0.218, gallop);
      const offset = mix(front === d > 0 ? 0.5 : 0, (front ? 0.517 : 0.016) + (d > 0 ? 0.102 : 0), gallop);
      const u = (((walk / 2.183 + offset) % 1) + 1) % 1;
      const raise = clamp((u - duty) / (1 - duty));
      const lift = sin(raise * PI) ** 2 * run * (1 + 0.441 * gallop);
      const paw = front && d < 0 ? prep * (1 - charge) * sin(6.79 * t) ** 2 : 0;
      const slip = stride * (u <= duty ? duty * 0.5 - u : (smooth(raise) - 0.5) * duty) * run;
      const swing = front ? 1 : -1;
      const hip = bodyY + (front ? 0.003 : -0.091) + (front ? -0.69 : 0.817) * tilt + m.side * d * 0.054;
      shoulder.position.y = hip;
      shoulder.position.z = (front ? 0.697 : -0.817) + m.along * 0.059;
      const h = wave?.arms[d < 0 ? 0 : 1];
      const bend = front ? Math.abs(h?.pitch || 0) : Math.abs(h?.flex || 0);
      const z =
        0.069 * swing + slip + 0.198 * prep * swing + 0.212 * paw + 0.111 * buckle * swing - 0.229 * fall;
      const pitch = (front ? -0.236 : -0.382) + lift * 0.53;
      const dy = hip - 0.086 - ankle * cos(pitch) - 0.216 * lift - 0.228 * paw - 0.173 * bend - 0.059 * fall;
      const len = clamp(hypot(dy, z), 0.221, high + low - 0.0001);
      const q = acos(clamp((high * high + len * len - low * low) / (2 * high * len), -1, 1));
      const flex = acos(clamp((high * high + low * low - len * len) / (2 * high * low), -1, 1));
      shoulder.rotation.set(
        -atan2(z, dy) + swing * q,
        0,
        d * (0.012 + 0.104 * buckle + 0.065 * prep) + fall * 0.597,
      );
      knee.rotation.x = -swing * (PI - flex);
      joint3.rotation.x = pitch - shoulder.rotation.x - knee.rotation.x;
      hoof.rotation.x = -pitch + 0.516 * lift + 0.238 * paw + 0.716 * fall;
    };
  }
  // Moose antlers grow as a broad palm. Seven irregular tines branch
  // from each scalloped rim, with two brow tines and a wrapped burr.
  function antler(f, d) {
    const bone = horn(0xbc884c),
      root = horn(0x643b20),
      tip = horn(0xffe6ae);
    const p = (x, y, z) => [d * x, y, z];
    f.sweep(
      root,
      [
        [...p(0.129, 0.179, 0.113), 0.093],
        [...p(0.265, 0.331, 0.096), 0.104],
        [...p(0.456, 0.359, 0.037), 0.091],
        [...p(0.763, 0.345, -0.047), 0.087],
        [...p(1.13, 0.449, -0.09), 0.083],
        [...p(1.462, 0.687, -0.122), 0.081],
        [...p(1.619, 0.917, -0.119), 0.023],
      ],
      11,
    );
    for (let i = 0; i < 3; i++)
      f.hoop(
        i === 1 ? gold : brass,
        d * (0.333 + 0.043 * i),
        0.34,
        0.075 - 0.018 * i,
        0.095,
        0.013,
        0.05,
        d * 1.276,
        0,
        11,
      );
    const ridge = p(1.079, 0.587, 0.129),
      back = p(1.042, 0.596, -0.19);
    const rim = [
      p(0.585, 0.348, -0.017),
      p(0.843, 0.298, -0.051),
      p(1.143, 0.404, -0.103),
      p(1.389, 0.544, -0.124),
      p(1.566, 0.755, -0.136),
      p(1.513, 0.896, -0.162),
      p(1.426, 0.882, -0.139),
      p(1.332, 0.923, -0.137),
      p(1.214, 0.832, -0.098),
      p(1.101, 0.865, -0.06),
      p(1.016, 0.784, -0.031),
      p(0.889, 0.809, 0.006),
      p(0.787, 0.664, 0.041),
      p(0.693, 0.668, 0.063),
      p(0.609, 0.521, 0.058),
    ];
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length];
      f.face(i < 3 ? root : bone, [a, b, ridge], undefined, [0.819, 1.127, 0.522]);
      const q = a.map((v, j) => mix(v, ridge[j], 0.693));
      q[2] += 0.005;
      f.sweep(
        i % 2 ? horn(0xe8ad66) : root,
        [
          [...a, 0.008],
          [...q, 0.012],
          [...ridge, 0.006],
        ],
        5,
      );
      f.face(root, [b, a, back], undefined, [1, 0.79, 0.828]);
    }
    const tines = [
      [
        [0.734, 0.58, 0.033],
        [0.567, 0.848, 0.112],
        [0.523, 1.016, 0.23],
      ],
      [
        [0.872, 0.694, 0.017],
        [0.799, 1.02, 0.045],
        [0.849, 1.208, 0.104],
      ],
      [
        [1.038, 0.689, -0.021],
        [1.053, 0.987, -0.038],
        [1.108, 1.251, -0.03],
      ],
      [
        [1.214, 0.757, -0.084],
        [1.292, 1.098, -0.122],
        [1.395, 1.297, -0.083],
      ],
      [
        [1.372, 0.783, -0.114],
        [1.521, 0.979, -0.157],
        [1.623, 1.17, -0.089],
      ],
      [
        [1.418, 0.637, -0.121],
        [1.682, 0.803, -0.13],
        [1.791, 0.967, -0.067],
      ],
      [
        [1.234, 0.49, -0.108],
        [1.506, 0.496, -0.041],
        [1.625, 0.634, 0.051],
      ],
    ];
    for (const [i, t] of tines.entries()) {
      const q = t.map((v) => p(...v));
      // The branch flattens into the palm, then turns upward and
      // forward again. Only the worn last third is pale ivory.
      const bend = i % 2 === 0 ? 0.054 : -0.11;
      q[2][0] += d * (i < 2 ? -0.101 : i === 6 ? 0.173 : 0.113);
      q[2][1] += 0.047 + 0.169 * sin(i * 2.331 + 1);
      q[2][2] += i % 2 === 0 ? -0.196 : 0.17;
      const tipRoot = q[1].map((v, j) => mix(v, q[2][j], 0.291));
      tipRoot[2] -= 0.038;
      const heel = q[0].map((v, j) => mix(v, q[1][j], 0.57));
      heel[0] -= d * 0.016;
      const toe = q[1].map((v, j) => mix(v, q[2][j], 0.766));
      toe[0] += d * bend * 0.49;
      toe[1] -= 0.031;
      f.sweep(
        bone,
        [
          [...q[0], 0.079],
          [...heel, 0.071],
          [...q[1], 0.047],
          [...tipRoot, 0.036],
        ],
        9,
      );
      f.sweep(
        tip,
        [
          [...q[1], 0.047],
          [...tipRoot, 0.037],
          [...toe, 0.019],
          [...q[2], 0.002],
        ],
        8,
      );
      const stripe = (v, off) => [v[0], v[1], v[2] + off];
      f.sweep(
        root,
        [
          [...stripe(q[0], 0.071), 0.013],
          [...stripe(heel, 0.069), 0.011],
          [...stripe(q[1], 0.045), 0.006],
          [...stripe(tipRoot, 0.03), 0.001],
        ],
        5,
      );
      if (i === 1 || i === 4) {
        f.beam(brass, heel, q[1], 0.118, 0.118, true);
        f.hoop(gold, q[1][0], q[1][1], q[1][2], 0.056, 0.009, PI / 2, 0, 0, 10);
      }
      if (i === 2 || i === 5) {
        f.sweep(
          bone,
          [
            [...heel, 0.035],
            [q[1][0] - 0.095 * d, q[1][1] + 0.048, q[1][2] + 0.034, 0.039],
            [q[1][0] - 0.253 * d, q[1][1] + 0.151, q[1][2] + 0.164, 0.008],
          ],
          7,
        );
      }
    }
    for (let i = 0; i < 2; i++)
      f.sweep(
        bone,
        [
          [...p(0.303, 0.303, 0.086), 0.053],
          [...p(0.443, 0.254, 0.332), 0.065],
          [...p(0.624 + i * 0.078, 0.233 + i * 0.131, 0.527), 0.042],
          [...p(0.653 + i * 0.197, 0.322 + i * 0.212, 0.732), 0.002],
        ],
        8,
      );
  }
  function chamfron(f) {
    const copper = chased(0xbd7634),
      raised = alloy(0xf2b356),
      shade = alloy(0x66341e);
    const enamel = lacquer(0x165451);
    const crest = [
      [0.012, 0.303, 0.126],
      [0.123, 0.324, 0.212],
      [0.227, 0.276, 0.294],
      [0.353, 0.208, 0.18],
      [0.482, 0.146, 0.153],
      [0.586, 0.074, 0.166],
      [0.633, 0.028, 0.116],
    ];
    for (const d of sides) {
      const brow = crest.map(([z, y, w], i) => [
        [0, y + 0.064, z],
        [d * w * 0.473, y + 0.031, z + 0.012],
        [d * w * 0.923, y - 0.061, z + 0.017],
        [d * w, y - 0.082, z + 0.013],
        [d * w * 0.924, y - 0.109, z + 0.008],
      ]);
      for (let i = 1; i < brow.length; i++) {
        const a = brow[i - 1],
          b = brow[i];
        for (let j = 0; j < 4; j++) {
          const k = j === 0 ? enamel : j === 1 ? copper : j === 2 ? raised : shade;
          f.face(k, [a[j], a[j + 1], b[j + 1], b[j]], undefined, [1.17, 0.852, 0.888, 1.137]);
        }
        const a1 = b[1],
          b1 = a[1];
        f.beam(gold, a1, b1, 0.018, 0.018, true);
        f.beam(shade, b[3], a[3], 0.014, 0.014, true);
        if (i > 1) f.rock(pale, b[2][0], b[2][1] + 0.019, b[2][2], 0.039, 0.032, 0.043);
        const v = crest[i];
        if (i >= 3 && i <= 5) {
          const x = d * v[2] * 0.664;
          f.face(pale, [
            [d * 0.018, v[1] + 0.094, v[0] - 0.033],
            [x, v[1] + 0.034, v[0] + 0.003],
            [d * 0.021, v[1] + 0.076, v[0] + 0.008],
          ]);
        }
      }
      const p = (x, y, z) => [d * x, y, z];
      // A rigid cheek guard leaves an almond-shaped sight hole. Rim
      // and cheek remain attached when the central catch is struck off.
      const cheek = [
        p(0.171, 0.007, 0.413),
        p(0.208, -0.036, 0.343),
        p(0.309, -0.033, 0.172),
        p(0.314, 0.066, 0.091),
        p(0.287, -0.192, 0.097),
        p(0.222, -0.247, 0.378),
        p(0.189, -0.133, 0.498),
      ];
      const center = p(0.286, -0.122, 0.288);
      for (let i = 0; i < cheek.length; i++) {
        const a = cheek[i],
          b = cheek[(i + 1) % cheek.length];
        f.face(i < 3 ? copper : shade, [a, b, center], undefined, [0.736, 0.896, 1.262]);
        f.beam(i < 3 ? raised : brass, a, b, 0.032, 0.027, true);
      }
      f.sweep(
        pale,
        [
          [...p(0.323, 0.111, 0.132), 0.031],
          [...p(0.273, 0.141, 0.239), 0.027],
          [...p(0.202, 0.102, 0.344), 0.011],
        ],
        6,
      );
      f.sweep(
        gold,
        [
          [...p(0.314, -0.039, 0.148), 0.016],
          [...center, 0.021],
          [...p(0.211, -0.212, 0.394), 0.01],
        ],
        6,
      );
      f.rock(lit(0xefa234), center[0] + d * 0.019, center[1], center[2], 0.063, 0.076, 0.071);
      f.sweep(
        brass,
        [
          [...p(0.223, 0.186, 0.187), 0.057],
          [...p(0.302, 0.203, 0.091), 0.072],
          [...p(0.269, 0.284, -0.037), 0.021],
        ],
        7,
      );
    }
    f.sweep(
      gold,
      crest.map(([z, y]) => [0, y + 0.079, z, 0.016]),
      6,
    );
    brooch(f, raised, 0x89e3bb, 0, 0.271, 0.378, 0.069, 7);
  }
  // Directional locks overlap like shingles. Each lock has a central
  // ridge and two shorter barbs, with dark underfur between them.
  function hackles(f, rand, p, root, down, across, w, depth) {
    const at = (u, v, h) => root.map((x, i) => x + u * down[i] + w * v * across[i] + h * depth[i]);
    const tip = at(1, 0.26 * rand() - 0.13, 0.169);
    const crest = at(0.395, 0, 1.094);
    const top = at(0, 0, -0.071);
    for (const d of sides) {
      const wing = at(0.284, d, 0.086);
      const end = at(0.762, d * 0.75, 0.277);
      const seam = at(0.613, d * 0.295, 0.557);
      const m = d > 0 ? p[0] : p[1];
      f.face(m, [top, wing, crest], undefined, [0.45, 0.82, 1.107]);
      f.face(m, [crest, wing, tip], undefined, [1.061, 0.749, 0.577]);
      f.face(p[1], [wing, seam, end], undefined, [0.46, 0.812, 0.817]);
      f.beam(p[2], at(0.327, d * 0.153, 0.956), at(0.782, d * 0.062, 0.442), 0.006, 0.007);
    }
  }
  function mane(body, cowl, rand) {
    const sable = pelt(0x493226),
      chestnut = pelt(0x754527),
      cinnamon = pelt(0xb4794b),
      amber = pelt(0xd39755),
      coal = pelt(0x271916);
    for (let k = 0; k < 3; k++) {
      const count = 18 + k * 4;
      for (let i = 0; i < count; i++) {
        const a = ((i + rand() * 0.513) * tau) / count;
        const w = 0.463 + 0.039 * k;
        const root = [w * sin(a), 0.083 + (w + 0.069) * cos(a), 0.948 - 0.126 * k];
        const q = [sin(a), cos(a), 0];
        const palette = (i + k) % 4 ? [chestnut, sable, cinnamon] : [cinnamon, chestnut, amber];
        hackles(
          body,
          rand,
          palette,
          root,
          [-0.126 * q[0], -0.272 - 0.143 * rand(), 0.267 + 0.106 * rand()],
          [cos(a), -sin(a), 0],
          0.132,
          [q[0] * 0.103, q[1] * 0.147, 0.062],
        );
      }
    }
    for (let j = 0; j < 4; j++) {
      const count = 14;
      for (let i = 0; i < count; i++) {
        const a = ((i + rand() * 0.557) * tau) / count;
        const r = 0.427 - 0.049 * j;
        const x = sin(a),
          y = cos(a);
        const palette = rand() < 0.27 ? [chestnut, sable, amber] : [sable, coal, cinnamon];
        hackles(
          cowl,
          rand,
          palette,
          [x * r, 0.053 + y * (r + 0.097), 0.344 + 0.151 * j],
          [x * 0.069, y * 0.049 - 0.141, -0.267 - rand() * 0.127],
          [y, -x, 0],
          0.126,
          [x * 0.097, y * 0.104, 0.007],
        );
      }
    }
  }
  function muzzle(actor, head) {
    const f = new Form(),
      jaws = new Form(),
      bell = new Form();
    const jaw = joint(head, "Lower jaw", 0, -0.124, 0.146),
      dew = joint(jaw, "Throat bell", 0, -0.076, 0.033);
    const ears = [],
      eyes = [];
    loft(f, pelt(0x714632), [
      [-0.27, 0, 0.009, 0.017],
      [-0.164, 0.002, 0.192, 0.25],
      [0.019, 0.015, 0.28, 0.305],
      [0.213, 0.018, 0.251, 0.268],
      [0.417, -0.046, 0.196, 0.208],
      [0.568, -0.136, 0.184, 0.184],
      [0.664, -0.211, 0.161, 0.149],
      [0.706, -0.229, 0.018, 0.017],
    ]);
    loft(
      f,
      hide(0x302428),
      [
        [0.461, -0.175, 0.013, 0.026],
        [0.546, -0.152, 0.183, 0.137],
        [0.677, -0.182, 0.231, 0.156],
        [0.76, -0.237, 0.185, 0.119],
        [0.792, -0.256, 0.024, 0.013],
      ],
      14,
    );
    jaws.orb(pelt(0x81624a), 0, -0.098, 0.201, 0.378, 0.211, 0.64, 0.226);
    jaws.orb(hide(0x312324), 0, -0.195, 0.382, 0.316, 0.107, 0.33, 0.196);
    bell.sweep(
      pelt(0x352123),
      [
        [0, 0.053, 0, 0.112],
        [0, -0.134, 0.043, 0.119],
        [0, -0.281, 0.041, 0.086],
        [0, -0.417, 0.005, 0.022],
      ],
      10,
    );
    for (let i = -2; i <= 2; i++)
      leaf(
        bell,
        pelt(0x613a2a),
        pelt(0x39211d),
        [i * 0.034, -0.179, 0.086],
        [i * 0.037, -0.411 + 0.067 * (i % 2), 0.067],
        0.029,
      );
    for (const d of sides) {
      antler(f, d);
      joint(head, "Palm " + d, d * 1.13, 0.449, -0.09);
      const ear = joint(head, "Ear " + d, d * 0.219, 0.118, -0.087);
      const auricle = new Form();
      leaf(auricle, pelt(0x4c3326), pelt(0xad825a), [0, 0, 0], [d * 0.361, 0.242, -0.155], 0.123);
      leaf(
        auricle,
        hide(0x975047),
        pelt(0xd5a675),
        [d * 0.111, 0.079, 0.052],
        [d * 0.326, 0.213, -0.119],
        0.06,
      );
      mount(ear, auricle);
      ears.push(ear);
      const socket = joint(head, "Eye " + d, d * 0.258, 0.046, 0.244);
      socket.rotation.y = d * 0.796;
      const eye = new Form();
      eye.orb(hide(0x241617), 0, 0, 0, 0.211, 0.147, 0.086);
      eye.orb(lit(0xf89e29), 0, 0, 0.047, 0.158, 0.084, 0.052);
      eye.orb(0x281211, 0, 0, 0.073, 0.096, 0.031, 0.017);
      eye.rock(lit(0xffffc7), -0.027, 0.019, 0.081, 0.031, 0.023, 0.014);
      mount(socket, eye);
      eyes.push(socket);
      f.sweep(
        pelt(0x422b23),
        [
          [d * 0.272, 0.038, 0.051, 0.029],
          [d * 0.254, 0.107, 0.192, 0.054],
          [d * 0.186, 0.09, 0.359, 0.017],
        ],
        8,
      );
      f.sweep(
        pelt(0xa7724c),
        [
          [d * 0.228, -0.097, 0.122, 0.052],
          [d * 0.221, -0.046, 0.259, 0.036],
          [d * 0.181, -0.124, 0.536, 0.022],
        ],
        7,
      );
      f.orb(hide(0x130e16), d * 0.132, -0.167, 0.739, 0.141, 0.072, 0.031, 0.136, d * 0.61, 0.248 * d);
      f.sweep(
        hide(0x745048),
        [
          [d * 0.069, -0.164, 0.777, 0.011],
          [d * 0.129, -0.127, 0.746, 0.016],
          [d * 0.197, -0.163, 0.711, 0.008],
        ],
        7,
      );
      f.sweep(
        hide(0x341d1a),
        [
          [d * 0.179, -0.302, 0.646, 0.008],
          [d * 0.187, -0.222, 0.397, 0.018],
          [d * 0.221, -0.143, 0.223, 0.004],
        ],
        6,
      );
      f.sweep(
        brass,
        [
          [d * 0.26, 0.13, 0.091, 0.031],
          [d * 0.177, 0.177, 0.329, 0.021],
          [d * 0.092, 0.084, 0.467, 0.022],
        ],
        7,
      );
      f.sweep(
        gold,
        [
          [d * 0.221, 0.102, 0.479, 0.015],
          [d * 0.201, -0.023, 0.513, 0.021],
          [d * 0.178, -0.163, 0.481, 0.01],
        ],
        7,
      );
      leaf(f, chased(0xd9a648), brass, [d * 0.033, 0.152, 0.321], [d * 0.189, 0.286, 0.168], 0.046);
    }
    chamfron(f);
    mount(head, f);
    mount(jaw, jaws);
    mount(dew, bell);
    return ({ t, run, prep, charge, buckle, fall, m }) => {
      const blinking = (1 - smooth((Math.abs(((t + 0.74) % 3.713) - 2.4) - 0.019) / 0.042)) * (1 - prep);
      for (let i = 0; i < 2; i++) {
        ears[i].rotation.set(
          0.151 * sin(t * 2.888 + i) + 0.27 * prep,
          sides[i] * (0.119 * cos(t * 3.71 + i) - 0.53 * prep),
          -0.237 * m.side,
        );
        eyes[i].scale.y = max(0.042, (1 - 0.904 * blinking) * (1 - fall));
      }
      jaw.rotation.x =
        0.071 +
        0.043 * sin(t * 4.117) +
        prep * (0.155 + 0.094 * sin(t * 9.194)) +
        0.247 * m.k +
        0.141 * charge;
      dew.rotation.x = -jaw.rotation.x - 0.334 * run - 0.309 * prep + 0.151 * sin(t * 5.3) + 0.236 * buckle;
      dew.rotation.z = -0.244 * m.side + 0.104 * sin(t * 4.708);
    };
  }
  function moose(actor) {
    const back = joint(actor, "Withers"),
      neck = joint(actor, "Neck"),
      head = joint(actor, "Head");
    const rump = joint(back, "Tail", 0, 0.218, -1.297);
    const body = new Form(),
      cowl = new Form(),
      tail = new Form();
    const coat = pelt(0x5c3b29),
      golden = pelt(0x926240),
      dark = pelt(0x34231e),
      trim = lacquer(0x2d6252);
    loft(
      body,
      coat,
      [
        [-1.397, 0.083, 0.006, 0.005],
        [-1.316, 0.062, 0.204, 0.301],
        [-1.061, 0.021, 0.447, 0.495],
        [-0.769, -0.018, 0.511, 0.549],
        [-0.357, -0.052, 0.549, 0.548],
        [0.138, -0.044, 0.575, 0.641],
        [0.523, 0.047, 0.623, 0.757],
        [0.818, 0.107, 0.544, 0.663],
        [1.047, 0.128, 0.361, 0.499],
        [1.193, 0.122, 0.011, 0.01],
      ],
      20,
    );
    body.orb(dark, 0, -0.368, 0.248, 1.041, 0.619, 1.344, -0.141);
    body.orb(coat, 0, 0.294, 0.444, 0.933, 0.943, 1.364, -0.087);
    loft(cowl, dark, [
      [-0.21, 0, 0.223, 0.246],
      [-0.091, 0.015, 0.451, 0.531],
      [0.32, 0.061, 0.438, 0.483],
      [0.738, 0.036, 0.317, 0.381],
      [1.024, 0.04, 0.24, 0.288],
      [1.207, 0.02, 0.077, 0.133],
    ]);
    tail.sweep(
      coat,
      [
        [0, 0.083, 0.029, 0.076],
        [0, -0.079, -0.092, 0.103],
        [0, -0.254, -0.112, 0.047],
        [0, -0.317, -0.088, 0.004],
      ],
      9,
    );
    const rand = Art.random(13281);
    mane(body, cowl, rand);
    for (let i = 0; i < 18; i++) {
      const z = 0.779 - i * 0.086,
        h = 0.631 + 0.126 * cos((z - 0.493) * 3.469) - 0.207 * max(0, -z);
      const a = [(rand() - 0.5) * 0.193, h - 0.116, z],
        b = [(rand() - 0.5) * 0.213, h + 0.117 * rand(), z - 0.259];
      body.sweep(
        i % 2 ? golden : dark,
        [
          [...a, 0.084],
          [...b, 0.005],
        ],
        5,
      );
    }
    const armor = Art.plates.palette(0, 0xcaf969);
    for (const d of sides) {
      for (let i = 0; i < 16; i++) {
        const z = rand() * 0.639 + 0.321,
          y = 0.354 - rand() * 0.852;
        const x = d * (0.608 - 0.241 * Math.abs(y) - 0.169 * Math.abs(z - 0.529));
        leaf(
          body,
          i % 3 === 0 ? golden : coat,
          dark,
          [x, y + 0.119, z],
          [x + d * 0.035, y - 0.126 - rand() * 0.229, z - 0.149],
          0.061 + rand() * 0.066,
        );
      }
      for (let i = 0; i < 4; i++) {
        const z = 0.847 - 0.284 * i;
        const plate = (u, v) => {
          const a = 0.091 + v * 1.694;
          const r = 0.673 - 0.024 * i - 0.092 * u;
          return [
            d * (0.017 + r * sin(a)),
            0.044 + (0.854 - 0.079 * i - 0.06 * u) * cos(a) - 0.108 * u,
            z - 0.105 * v - 0.381 * u,
          ];
        };
        for (let j = 0; j < 8; j++) {
          const a = plate(0, j / 8),
            b = plate(0, (j + 1) / 8),
            c = plate(1, (j + 1) / 8),
            v = plate(1, j / 8);
          body.face(
            i % 2 === 0 ? trim : chased(0x386451),
            [a, b, c, v],
            undefined,
            [1.17, 1.041, 0.481, 0.719],
          );
          body.beam(brass, a, b, 0.042, 0.043, true);
          if (j === 7) body.beam(gold, b, c, 0.019, 0.029, true);
          if (j === 0) body.beam(brass, a, v, 0.041, 0.042, true);
          const p = plate(0.223, j / 8);
          body.rock(pale, p[0] + 0.008 * d, p[1] + 0.012, p[2], 0.041, 0.041, 0.041);
          const e = plate(0.427, (j + 0.624) / 8);
          body.beam(chased(0x997247), p, e, 0.017, 0.018);
        }
      }
      Art.plates.pin(
        actor,
        back,
        armor,
        d,
        [d * 0.692, 0.199, 0.443],
        [-0.286, d * 1.373, -d * 0.204],
        1.224,
      );
      for (let i = 0; i < 18; i++) {
        const z = rand() * 0.77 + 0.114,
          y = 0.298 - rand() * 0.553;
        const x = d * (0.432 - 0.106 * z - 0.276 * Math.abs(y));
        leaf(cowl, dark, i % 5 ? coat : golden, [x, y + 0.113, z], [x * 1.22, y - 0.143, z - 0.19], 0.084);
      }
    }
    for (const [z, w, h] of [
      [-0.802, 0.516, 0.57],
      [-0.217, 0.572, 0.624],
      [0.841, 0.558, 0.706],
    ]) {
      belt(body, hide(0x42221a), z, z < 0 ? -0.038 : 0.089, w + 0.029, h + 0.024, 0.142);
      for (const d of sides)
        belt(body, brass, z + d * 0.048, z < 0 ? -0.038 : 0.089, w + 0.042, h + 0.036, 0.024);
    }
    belt(cowl, hide(0x512a1b), 0.56, 0.049, 0.418, 0.474, 0.132);
    for (const d of sides) belt(cowl, gold, 0.56 + 0.058 * d, 0.049, 0.428, 0.482, 0.023);
    Art.plates.pin(actor, head, armor, 0, [0, 0.238, 0.172], [-0.719, 0, 0], 0.724);
    mount(rump, tail);
    mount(back, body);
    mount(neck, cowl);
    const face = muzzle(actor, head);
    const legs = sides.flatMap((d) => [leg(actor, d, true), leg(actor, d, false)]);
    return (q) => {
      const { m, t, wave, fall, buckle, prep, charge, run, walk, side } = q;
      const beat = sin((walk * tau) / 2.183);
      const breath = sin(t * 2.79 + 0.149);
      const low = prep * (1 - fall);
      const bodyY =
        1.687 +
        0.031 * breath +
        0.036 * run * beat -
        0.13 * low -
        0.307 * buckle -
        0.928 * fall -
        0.061 * m.k;
      const tilt = 0.043 * beat * run + 0.117 * low + 0.081 * m.along + 0.11 * buckle + 0.131 * fall;
      back.position.set(0.059 * m.side + 0.297 * fall, bodyY, 0.059 * m.along);
      back.rotation.set(tilt, 0.077 * m.twist, 0.023 * beat * run - 0.085 * m.side + 0.775 * fall);
      const rest = 1 - low;
      head.position.set(
        0.066 * m.side + 0.206 * fall,
        bodyY + 0.684 + 0.063 * breath - 0.087 * run * beat - 0.248 * buckle - 0.731 * fall + 0.081 * m.along,
        mix(1.385, 1.473, low) + 0.076 * m.along,
      );
      head.position.y = mix(head.position.y, 0.947 + 0.042 * beat * run - 0.093 * buckle, low);
      head.rotation.set(
        -0.009 + 0.021 * breath + 0.773 * low + 0.058 * m.along - 0.131 * buckle - 0.167 * fall,
        (0.059 * sin(t * 1.924) + 0.125 * m.twist + (wave?.yaw || 0)) * rest,
        -0.083 * m.side * rest +
          low * (q.id === 1 ? -0.111 * side : 0.021 * beat * run) +
          0.229 * fall +
          (wave?.bank || 0) * rest,
      );
      const anchorY = bodyY + 0.139;
      neck.position.set(0.038 * m.side + 0.158 * fall, anchorY, 0.542);
      const dx = head.position.x - neck.position.x,
        dy = head.position.y - anchorY,
        dz = head.position.z - neck.position.z;
      neck.rotation.set(-atan2(dy, hypot(dx, dz)), atan2(dx, dz), 0, "YXZ");
      neck.scale.z = hypot(dx, dy, dz) / 1.095;
      rump.rotation.set(0.193 * beat * run + 0.369 * low, 0, sin(t * 5.871) * 0.317);
      face(q);
      for (const pose of legs) pose({ ...q, bodyY, tilt });
    };
  }
  const ember = lit(0xfa4e13),
    fire = lit(0xffd273),
    red = lacquer(0x633628);
  const cast = chased(0x50515a),
    nickel = alloy(0xa7a3a0),
    copper = chased(0x9d6032),
    tar = alloy(0x241f24);
  // Riveted armour follows a folded rim. The dark underside, abraded
  // bevel, oxidised plate and raised bolt heads have different normals
  // and different finishes in the shared packed material.
  function treadplate(f, x, y, z, w, h, d, c = cast) {
    const b = Math.min(w, d) * 0.17;
    const shape = [
      [-w / 2 + b, d / 2],
      [w / 2 - b, d / 2],
      [w / 2, d / 2 - b],
      [w / 2, -d / 2 + b],
      [w / 2 - b, -d / 2],
      [-w / 2 + b, -d / 2],
      [-w / 2, -d / 2 + b],
      [-w / 2, d / 2 - b],
    ];
    const rim = (j, scale, dy) => [x + shape[j][0] * scale, y + h * dy, z + shape[j][1] * scale];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      f.face(i % 2 ? copper : iron, [rim(i, 1, 0), rim(j, 1, 0), rim(j, 1, 0.584), rim(i, 1, 0.584)]);
      f.face(i % 3 === 0 ? nickel : copper, [
        rim(i, 1, 0.584),
        rim(j, 1, 0.584),
        rim(j, 0.906, 1),
        rim(i, 0.906, 1),
      ]);
      f.face(
        c,
        [rim(i, 0.906, 1), rim(j, 0.906, 1), [x, y + h * 1.037, z]],
        undefined,
        [0.766, 0.966, 1.162],
      );
    }
    for (const side of sides)
      for (const end of sides) {
        const r = min(w, d) * 0.122;
        f.rock(
          side * end > 0 ? brass : nickel,
          x + side * w * 0.311,
          y + h * 1.019,
          z + end * d * 0.337,
          r,
          r * 0.6,
          r,
        );
      }
  }
  function hotFace(f) {
    const start = [0, 1.099, 0.613],
      ridge = [0, 0.867, 0.967],
      chin = [0, 0.477, 1.024];
    const head = chased(0x68381e);
    for (const d of sides) {
      const p = (x, y, z) => [d * x, y, z];
      const rim = [
        p(0.272, 1.097, 0.437),
        p(0.414, 1.009, 0.497),
        p(0.586, 0.657, 0.728),
        p(0.533, 0.468, 0.823),
        p(0.427, 0.317, 0.784),
        p(0.254, 0.386, 0.929),
        p(0.162, 0.482, 0.963),
      ];
      const keel = p(0.343, 0.744, 0.919);
      const hoop = [start, ...rim, chin, ridge];
      for (let i = 0; i < hoop.length; i++) {
        const a = hoop[i],
          b = hoop[(i + 1) % hoop.length];
        f.face(i === 2 || i === 3 ? tar : cast, [a, b, keel], undefined, [0.613, 0.762, 1.326]);
        if (i !== 8) f.beam(i === 2 ? nickel : brass, a, b, 0.047, 0.063);
        if (i < 6) f.rock(nickel, b[0], b[1], b[2], 0.061, 0.064, 0.069);
      }
      f.beam(head, start, keel, 0.099, 0.076);
      f.beam(brass, keel, chin, 0.079, 0.072);
      const mouth = [
        p(0.109, 0.736, 0.983),
        p(0.386, 0.809, 0.941),
        p(0.517, 0.734, 0.862),
        p(0.396, 0.627, 0.932),
        p(0.223, 0.571, 1.009),
      ];
      const g = p(0.296, 0.705, 1.002);
      for (let j = 0; j < mouth.length; j++) {
        const a = mouth[j],
          b = mouth[(j + 1) % mouth.length];
        f.face(black, [a, b, g]);
        f.beam(j < 2 ? brass : copper, a, b, 0.043, 0.062);
      }
      f.sweep(
        ember,
        [
          [...p(0.161, 0.694, 1.041), 0.021],
          [...p(0.267, 0.713, 1.028), 0.053],
          [...p(0.432, 0.736, 0.951), 0.023],
        ],
        7,
      );
      f.sweep(
        fire,
        [
          [...p(0.207, 0.703, 1.071), 0.008],
          [...p(0.252, 0.716, 1.069), 0.021],
          [...p(0.337, 0.733, 1.035), 0.014],
        ],
        6,
      );
      for (let j = 0; j < 3; j++) {
        const x = 0.271 + j * 0.058;
        f.beam(
          j === 1 ? brass : iron,
          p(x, 0.783, 1.039 - 0.033 * j),
          p(x - 0.032, 0.628 + 0.011 * j, 1.076 - 0.029 * j),
          0.031,
          0.037,
        );
      }
      f.sweep(
        brass,
        [
          [...p(0.034, 0.739, 1.028), 0.052],
          [...p(0.238, 0.849, 1.008), 0.047],
          [...p(0.41, 0.886, 0.934), 0.041],
          [...p(0.553, 0.781, 0.81), 0.02],
        ],
        6,
      );
      f.sweep(
        nickel,
        [
          [...p(0.033, 0.786, 1.047), 0.009],
          [...p(0.267, 0.881, 1.019), 0.011],
          [...p(0.407, 0.913, 0.946), 0.005],
        ],
        6,
      );
      f.box(copper, d * 0.481, 0.517, 0.821, 0.143, 0.148, 0.116, -0.026, d * 0.352, -d * 0.193);
      f.rock(gold, d * 0.483, 0.513, 0.903, 0.066, 0.077, 0.056);
      // Patched bearing at the jaw and recessed louvered intake.
      f.face(copper, [
        p(0.146, 0.498, 0.964),
        p(0.301, 0.419, 0.947),
        p(0.473, 0.422, 0.904),
        p(0.537, 0.519, 0.869),
      ]);
      for (let j = 0; j < 3; j++) {
        const x = 0.236 + j * 0.075;
        f.box(cast, d * x, 0.491, 0.974 - 0.024 * j, 0.046, 0.109, 0.077, 0.13, 0.046, d * 0.31);
      }
    }
    f.sweep(
      brass,
      [
        [...start, 0.081],
        [...ridge, 0.097],
        [...chin, 0.066],
      ],
      6,
    );
    f.sweep(
      gold,
      [
        [0, 1.112, 0.639, 0.019],
        [0, 0.884, 1.064, 0.021],
        [0, 0.516, 1.107, 0.006],
      ],
      5,
    );
    leaf(f, copper, brass, [0, 0.761, 1.074], [0, 1.123, 0.62], 0.129);
  }
  function vaporStacks(f, d) {
    const x = d * 0.763,
      z = -0.676;
    f.turn(
      iron,
      x,
      0.937,
      z,
      [
        [-0.48, 0.144],
        [-0.396, 0.197],
        [-0.28, 0.186],
        [-0.225, 0.141],
        [0.067, 0.142],
        [0.09, 0.196],
        [0.136, 0.208],
        [0.159, 0.149],
        [0.386, 0.179],
        [0.423, 0.209],
        [0.467, 0.211],
        [0.478, 0.171],
      ],
      1,
      16,
    );
    f.rod(tar, x, 1.406, z, 0.339, 0.03, 0.339);
    f.rod(ember, x, 1.42, z, 0.201, 0.016, 0.201);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      const at = (r) => [x + sin(a) * r, z + cos(a) * r];
      const [ax, az] = at(0.176),
        [bx, bz] = at(0.199);
      f.box(j % 2 ? cast : copper, ax, 1.193, az, 0.087, 0.282, 0.064, 0.016, a);
      f.rock(nickel, bx, 1.306, bz, 0.043, 0.047, 0.037);
      f.rock(brass, bx, 1.098, bz, 0.036, 0.043, 0.038);
    }
    f.hoop(brass, x, 1.384, z, 0.201, 0.032, PI / 2, 0, 0, 15);
    f.hoop(black, x, 1.401, z, 0.127, 0.038, PI / 2, 0, 0, 14);
    f.hoop(copper, x, 0.811, z, 0.151, 0.027, PI / 2, 0, 0, 14);
    const wire = (x0, z0, i) => [x + x0 * d, 0.741 + i * 0.141, z + z0, 0.024];
    f.sweep(
      copper,
      [wire(0.132, -0.163, 0), wire(0.194, -0.173, 1), wire(0.189, -0.166, 2.414), wire(0.109, -0.094, 3.18)],
      7,
    );
  }
  function regulators(parent, d) {
    const socket = joint(parent, "Pressure gauge " + d, d * 0.981, 0.446, -0.416);
    socket.rotation.set(-0.754, d * 1.354, -d * 0.317, "YXZ");
    const f = new Form(),
      needle = new Form();
    f.rod(brass, 0, 0, 0, 0.384, 0.107, 0.384, PI / 2);
    f.rod(black, 0, 0, 0.061, 0.34, 0.047, 0.34, PI / 2);
    f.rod(horn(0xe2c68b), 0, 0, 0.084, 0.309, 0.015, 0.309, PI / 2);
    for (let j = 0; j < 17; j++) {
      const a = 4.876 * (j / 16 - 0.5);
      f.box(
        j < 12 ? black : red,
        0.119 * sin(a),
        0.119 * cos(a),
        0.095,
        0.01,
        j % 2 ? 0.026 : 0.043,
        0.011,
        0,
        0,
        -a,
      );
    }
    f.hoop(gold, 0, 0, 0.082, 0.166, 0.009, 0, 0, 0, 14);
    needle.box(red, 0, 0.056, 0.103, 0.017, 0.139, 0.018);
    needle.rod(black, 0, 0, 0.12, 0.051, 0.031, 0.051, PI / 2);
    mount(socket, f);
    const arm = mount(socket, needle);
    return ({ t, prep, buckle }) =>
      (arm.rotation.z = 1.021 - 3.068 * prep + 0.109 * sin(t * 15.61) + 1.007 * buckle);
  }
  function cog(f, c, z, r, width, n) {
    f.hoop(c, 0, 0, z, r, width, 0, 0, 0, n * 2);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      f.box(
        c,
        sin(a) * (r + width),
        cos(a) * (r + width),
        z,
        (PI * r) / n,
        width * 1.644,
        width * 1.823,
        0,
        0,
        -a,
      );
      if (i % 3 === 0)
        f.box(
          i % 2 === 0 ? steel : iron,
          sin(a) * r * 0.56,
          cos(a) * r * 0.56,
          z,
          width * 1.639,
          r * 0.82,
          width * 1.216,
          0,
          0,
          -a,
        );
    }
  }
  function piston(f, from, to, r, stroke = 0.62) {
    const at = (k) => from.map((v, i) => mix(v, to[i], k));
    f.beam(silver, from, to, r, r, true);
    f.beam(iron, from, at(stroke), r * 1.591, r * 1.591, true);
    f.beam(brass, at(stroke * 0.859), at(stroke), r * 1.787, r * 1.787, true);
  }
  function auger(actor) {
    const carriage = joint(actor, "Drill carriage", 0, 1.109, 0.681);
    const slides = [],
      n = 4;
    for (let i = 0; i < n; i++) {
      const sleeve = joint(carriage, "Hydraulic sleeve " + i);
      const f = new Form();
      const r = 0.346 - 0.053 * i;
      f.turn(
        i % 2 === 0 ? iron : steel,
        0,
        0,
        0,
        [
          [-0.816, r * 0.82],
          [-0.788, r],
          [-0.045, r],
          [-0.017, r * 1.092],
          [0.014, r * 1.092],
          [0.033, r * 0.893],
        ],
        1,
        12,
        PI / 2,
      );
      f.hoop(i % 2 ? brass : gold, 0, 0, -0.096, r, 0.019, 0, 0, 0, 13);
      f.hoop(ember, 0, 0, -0.137, r, 0.011, 0, 0, 0, 13);
      for (let k = 0; k < 4; k++) {
        const a = (k * tau) / 4;
        f.box(k % 2 ? gold : brass, sin(a) * r, cos(a) * r, -0.433, 0.04, 0.039, 0.486, 0, 0, -a);
      }
      mount(sleeve, f);
      slides.push(sleeve);
    }
    const spindle = joint(carriage, "Twin helical drill"),
      tool = new Form();
    tool.turn(
      cast,
      0,
      0,
      0,
      [
        [-0.097, 0.227],
        [0.047, 0.344],
        [0.147, 0.328],
        [0.323, 0.251],
        [0.715, 0.119],
        [0.885, 0.062],
        [0.949, 0.003],
      ],
      1,
      16,
      PI / 2,
    );
    cog(tool, iron, 0.009, 0.359, 0.052, 15);
    tool.hoop(gold, 0, 0, 0.113, 0.321, 0.024);
    const helix = (u, side, h, bias = 0) => {
      const a = side * PI + u * tau * 1.793;
      const r = (0.386 + h) * (0.997 - u * 0.923) + 0.029 * sin(u * PI);
      return [sin(a) * r, cos(a) * r, 0.079 + u * 0.803 + bias * (1 - 0.827 * u)];
    };
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 48; k++) {
        const a = k / 48,
          b = (k + 1) / 48;
        const start = helix(a, j, 0.074),
          end = helix(b, j, 0.074);
        const upper = helix(a, j, -0.139, -0.054),
          next = helix(b, j, -0.139, -0.054);
        const lower = helix(a, j, -0.141, 0.01),
          base = helix(b, j, -0.141, 0.01);
        tool.face(k % 4 === 0 ? nickel : brass, [upper, start, end, next], undefined, [0.57, 1, 1, 0.77]);
        tool.face(chased(0x3f3534), [lower, base, end, start], undefined, [0.41, 0.47, 1, 0.911]);
        tool.face(j === 0 ? nickel : copper, [
          start,
          helix(a, j, 0.033, 0.015),
          helix(b, j, 0.033, 0.015),
          end,
        ]);
      }
      tool.sweep(
        ember,
        Array.from({ length: 22 }, (_, k) => [...helix(k / 21, j, -0.026, -0.072), 0.013 - (0.011 * k) / 21]),
        5,
      );
    }
    // Different radii at each carbide insert make the spiral legible
    // edge-on, even after the cutting head spins up to operating speed.
    for (let k = 0; k < 20; k++) {
      const u = k / 21;
      const a = helix(u, 0, 0.116, 0.013),
        b = helix(u + 0.029, 0, 0.084, 0.014);
      const c = helix(u + 0.012, 0, 0.049, 0.047);
      const v = helix(u, 0, 0.007, -0.016);
      tool.face(k % 2 ? brass : steel, [a, b, c]);
      tool.face(black, [b, c, v]);
      tool.face(silver, [a, c, v]);
      const r = 0.064 * (1 - 0.61 * u);
      tool.rock(nickel, a[0], a[1], a[2], r, r, r);
    }
    mount(spindle, tool);
    const nose = joint(spindle, "Drill point", 0, 0, 0.949);
    return ({ t, id, prep, u, fall, m, buckle, release, action }) => {
      const active = id === 2 ? prep : 0;
      const extend = id === 2 ? action.extension * u * release : 0;
      const recoil = (1 - active) * (-0.23 * buckle - 0.046 * m.k);
      carriage.position.set(0.053 * m.side, 1.109 - 0.224 * fall - 0.157 * buckle, 0.681 + recoil);
      carriage.rotation.set(0.182 * fall + 0.153 * buckle, 0.058 * m.twist * (1 - active), 0);
      slides.forEach((o, i) => (o.position.z = 0.144 + i * 0.05 + (extend * (i + 1)) / n));
      spindle.position.z = 0.299 + extend;
      spindle.rotation.z = 4.26 * t + 10.4 * active + 21.69 * extend;
      return nose;
    };
  }
  function scythe(actor, d) {
    const mountArm = joint(actor, "Gate ram " + d, 0.714 * d, 1.147, 0.694);
    const elbow = joint(mountArm, "Gate hinge " + d, 0, 0, 1.719);
    const drive = new Form(),
      knife = new Form();
    drive.rod(black, 0, 0, 0, 0.504, 0.539, 0.504);
    drive.rod(brass, 0, 0.239, 0, 0.563, 0.067, 0.563);
    drive.rod(steel, 0, 0.288, 0, 0.377, 0.094, 0.377);
    drive.rod(fire, 0, 0.342, 0, 0.196, 0.019, 0.196);
    for (const k of sides) {
      drive.box(iron, 0, k * 0.111, 0.884, 0.236, 0.137, 1.713);
      drive.box(red, 0, k * 0.19, 0.783, 0.267, 0.055, 1.167);
      piston(drive, [d * 0.122, k * 0.091, 0.237], [d * 0.12, k * 0.051, 1.762], 0.082);
    }
    drive.box(black, 0, 0, 1.062, 0.264, 0.193, 1.017);
    drive.box(ember, -0.139 * d, 0.001, 1.076, 0.022, 0.036, 0.694);
    drive.rod(iron, 0, 0, 1.719, 0.51, 0.401, 0.51, 0, 0, PI / 2);
    drive.rod(brass, d * 0.19, 0, 1.719, 0.324, 0.079, 0.324, 0, 0, PI / 2);
    drive.rod(fire, d * 0.235, 0, 1.719, 0.161, 0.03, 0.161, 0, 0, PI / 2);
    drive.hoop(gold, d * 0.215, 0, 1.719, 0.192, 0.017, 0, PI / 2, 0, 12);
    const cut = [
      [-0.109, 0.106],
      [-0.281, 0.511],
      [-0.303, 1.068],
      [-0.397, 1.586],
      [-0.041, 1.497],
      [0.229, 1.178],
      [0.29, 0.673],
      [0.143, 0.158],
    ];
    const near = cut.map(([x, z]) => [x * d, 0.003, z]);
    for (const sign of sides) {
      const collar = near.map(([x, y, z]) => [x * 0.783, 0.117 * sign, 0.136 + z * 0.803]);
      const center = [0.009, 0.137 * sign, 0.773];
      for (let i = 0; i < cut.length; i++) {
        const j = (i + 1) % cut.length;
        knife.face(i < 3 ? silver : steel, [near[i], near[j], collar[j], collar[i]]);
        knife.face(i % 3 ? iron : chased(0x5b7183), [collar[i], collar[j], center]);
      }
      knife.sweep(
        ember,
        [
          [0.103 * d, 0.133 * sign, 0.237, 0.026],
          [0.083 * d, 0.141 * sign, 0.878, 0.044],
          [-0.224 * d, 0.128 * sign, 1.333, 0.009],
        ],
        6,
      );
      for (let i = 0; i < 4; i++)
        knife.rock(gold, -d * (0.064 + i * 0.017), 0.128 * sign, 0.357 + 0.2 * i, 0.059, 0.081, 0.06);
    }
    for (let i = 0; i < 8; i++) {
      const z = 0.283 + i * 0.153,
        x = -d * (0.208 + 0.099 * z);
      knife.face(i % 2 ? gold : silver, [
        [x, 0.083, z + 0.106],
        [x, -0.078, z + 0.106],
        [x - 0.13 * d, 0, z + 0.156],
      ]);
      knife.face(iron, [
        [x, 0.083, z + 0.106],
        [x - 0.13 * d, 0, z + 0.156],
        [x, 0, z - 0.067],
      ]);
    }
    for (let j = 0; j < 4; j++) {
      const z = 0.319 + j * 0.319;
      treadplate(drive, 0, 0.217, z, 0.353, 0.095, 0.297, j % 2 ? cast : copper);
      for (const side of sides) {
        drive.box(brass, side * 0.155, 0.076, z, 0.058, 0.246, 0.076, 0.131, 0, 0);
        drive.rock(nickel, side * 0.189, 0.153, z, 0.066, 0.049, 0.059);
      }
    }
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6;
      drive.rock(brass, -d * 0.202, 0.192 * sin(a), 1.719 + 0.193 * cos(a), 0.052, 0.054, 0.056);
    }
    drive.rod(copper, -d * 0.226, 0, 1.719, 0.362, 0.078, 0.362, 0, 0, PI / 2);
    drive.rod(iron, -d * 0.254, 0, 1.719, 0.247, 0.093, 0.247, 0, 0, PI / 2);
    drive.rod(steel, -d * 0.284, 0, 1.719, 0.124, 0.091, 0.124, 0, 0, PI / 2);
    drive.hoop(brass, -d * 0.292, 0, 1.719, 0.143, 0.016, 0, PI / 2, 0, 12);
    for (let j = 0; j < 4; j++) {
      const z = 0.317 + j * 0.252;
      for (const side of sides) {
        knife.box(j % 2 ? brass : copper, d * 0.016, 0.146 * side, z, 0.393, 0.023, 0.044, 0, 0.186 * d, 0);
        knife.rock(gold, d * 0.122, 0.161 * side, z - 0.022, 0.056, 0.041, 0.052);
      }
    }
    mount(mountArm, drive);
    mount(elbow, knife);
    joint(elbow, "Blade point " + d, 0, 0, 1.614);
    return ({ id, prep, u, side, t, fall, m, buckle, action, release }) => {
      const k = id === 3 ? prep : 0;
      const q = k ? clamp(R.phase(action.tracks[side === d ? 0 : 1], u)) : 0;
      const open = smooth(k * 1.59);
      mountArm.position.y = 1.147 + 0.039 * sin(t * 3.247 + d) * (1 - open) - 0.339 * fall - 0.204 * buckle;
      mountArm.rotation.set(
        (-0.135 + 0.077 * m.along) * (1 - open) + 0.314 * buckle,
        mix(2.054 * d + 0.084 * m.side, (1.127 - 1.397 * q) * d, open),
        0.45 * fall * d,
        "YXZ",
      );
      elbow.rotation.x = mix(-2.707, 0, smooth(k * 1.28)) * release - 2.707 * (1 - release);
    };
  }
  function strut(actor, d, i) {
    const base = joint(actor, "Tripod " + d + " " + i, d * 0.638, 0.826, i * 0.637);
    const arm = joint(base, "Outrigger"),
      lower = joint(arm, "Jack", 0, 0, 0.689);
    const pad = joint(lower, "Claw", 0, 0, 0.818);
    const thigh = new Form(),
      calf = new Form(),
      foot = new Form();
    thigh.box(iron, 0, 0, 0.339, 0.214, 0.237, 0.684);
    thigh.box(red, 0, 0.127, 0.368, 0.29, 0.068, 0.469);
    thigh.box(gold, 0, 0.167, 0.392, 0.272, 0.017, 0.086);
    thigh.rod(iron, 0, 0, 0.692, 0.299, 0.276, 0.299, 0, 0, PI / 2);
    thigh.rod(brass, 0, 0, 0.692, 0.213, 0.388, 0.213, 0, 0, PI / 2);
    for (const k of sides) {
      thigh.rod(fire, k * 0.201, 0, 0.692, 0.119, 0.023, 0.118, 0, 0, PI / 2);
      piston(calf, [k * 0.113, 0, 0.005], [k * 0.091, 0.021, 0.734], 0.064);
    }
    calf.sweep(
      steel,
      [
        [0, 0, 0.042, 0.107],
        [0, 0, 0.247, 0.116],
        [0, 0, 0.698, 0.078],
        [0, 0, 0.818, 0.088],
      ],
      8,
    );
    calf.box(iron, 0, 0.089, 0.293, 0.221, 0.091, 0.411);
    calf.box(red, 0, 0.145, 0.279, 0.211, 0.031, 0.379);
    foot.turn(
      black,
      0,
      0,
      0,
      [
        [-0.107, 0.108],
        [-0.092, 0.179],
        [0.036, 0.161],
        [0.106, 0.072],
      ],
      1.31,
      8,
    );
    foot.hoop(brass, 0, 0.036, 0, 0.127, 0.027, PI / 2, 0, 0, 9);
    for (const k of sides)
      foot.sweep(
        horn(0x927353),
        [
          [k * 0.076, 0.014, 0.099, 0.066],
          [k * 0.112, -0.013, 0.177, 0.064],
          [k * 0.129, -0.101, 0.283, 0.007],
        ],
        6,
      );
    treadplate(thigh, 0, 0.177, 0.362, 0.342, 0.116, 0.482, cast);
    treadplate(calf, 0, 0.151, 0.348, 0.291, 0.072, 0.453, red);
    for (let j = 0; j < 3; j++) {
      calf.box(copper, 0, 0.199, 0.226 + j * 0.118, 0.296, 0.053, 0.029, 0, 0.019, 0);
      foot.rock(brass, 0.139 * sin(j * 2.094), 0.052, 0.154 * cos(j * 2.094), 0.051, 0.051, 0.051);
    }
    mount(arm, thigh);
    mount(lower, calf);
    mount(pad, foot);
    return ({ bodyY, run, walk, buckle, fall, prep, wave }) => {
      const beat = (((walk / 1.409 + (d * (i === 0 ? 1 : -1) > 0 ? 0.5 : 0)) % 1) + 1) % 1;
      const rise = clamp((beat - 0.56) / 0.44);
      const slide = 1.409 * (0.28 - beat + smooth(rise)) * run;
      const height = 0.104 + sin(rise * PI) ** 2 * run * 0.249;
      base.position.y = bodyY - 0.272;
      const dx = d * (0.826 - 0.106 * Math.abs(i) + 0.091 * prep + 0.174 * buckle + 0.129 * fall);
      const dz = 0.521 * i + slide;
      const dy = base.position.y - height;
      const len = clamp(hypot(dx, dy, dz), 0.218, 1.506);
      const q = acos(clamp((0.689 ** 2 + len ** 2 - 0.818 ** 2) / (1.378 * len), -1, 1));
      const bend = acos(clamp((0.689 ** 2 + 0.818 ** 2 - len ** 2) / (2 * 0.689 * 0.818), -1, 1));
      base.rotation.y = atan2(dx, dz);
      arm.rotation.x = atan2(dy, hypot(dx, dz)) - q - 0.124 * (wave?.arms[d < 0 ? 0 : 1].flex || 0);
      lower.rotation.x = PI - bend;
      pad.rotation.x = -arm.rotation.x - lower.rotation.x;
    };
  }
  function furnace(parent) {
    const hub = joint(parent, "Pressure chamber", 0, 0.399, -0.817);
    const f = new Form();
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.437, 0.212],
        [-0.312, 0.467],
        [0.326, 0.481],
        [0.429, 0.291],
      ],
      1,
      16,
      PI / 2,
    );
    f.hoop(brass, 0, 0, -0.311, 0.411, 0.048);
    f.hoop(fire, 0, 0, -0.343, 0.287, 0.047);
    f.rod(ember, 0, 0, -0.368, 0.527, 0.121, 0.527, PI / 2);
    f.rod(fire, 0, 0, -0.436, 0.331, 0.04, 0.331, PI / 2);
    f.rod(lit(0xfff6af), 0, 0, -0.462, 0.196, 0.037, 0.196, PI / 2);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      f.box(brass, sin(a) * 0.341, cos(a) * 0.341, -0.365, 0.051, 0.118, 0.064, 0, 0, -a);
    }
    const shutters = sides.map((d) => {
      const shutter = joint(hub, "Furnace shutter " + d, d * 0.416, 0, -0.464);
      const plate = new Form();
      for (let j = 0; j < 6; j++) {
        const z = -0.039 * cos((j * PI) / 5);
        const w = 0.411 - 0.032 * Math.abs(j - 2.5);
        plate.box(j % 2 ? red : chased(0x9a3824), -0.187 * d, (j - 2.5) * 0.126, z, w, 0.117, 0.117, 0.148);
        plate.box(gold, -0.161 * d, (j - 2.5) * 0.126, z - 0.061, 0.316, 0.024, 0.018);
      }
      plate.rod(iron, 0, 0, 0, 0.203, 0.851, 0.203);
      for (const k of sides) plate.rod(gold, 0, k * 0.307, 0, 0.239, 0.106, 0.239);
      mount(shutter, plate);
      const pin = joint(hub, "Relief valve " + d, d * 0.116, 0.419, -0.217);
      const marker = new Form();
      marker.rod(gold, 0, 0, 0, 0.142, 0.274, 0.142);
      marker.rod(black, 0, 0.119, 0, 0.181, 0.094, 0.181);
      marker.rod(fire, 0, 0.177, 0, 0.169, 0.071, 0.169);
      mount(pin, marker);
      return { d, shutter, pin };
    });
    mount(hub, f);
    return ({ id, prep, action, buckle, fall, t }) => {
      const opened = id === 3 ? smooth(prep / 0.218) : 0;
      for (const { d, shutter, pin } of shutters) {
        const bent = action?.pins >= (d === 1 ? 2 : 1) && id === 3;
        const q = max(opened, buckle * 0.81);
        shutter.rotation.y = -d * (1.912 * q + 0.217 * fall);
        pin.position.y = 0.388 + (bent ? -0.161 : 0.228 * q + 0.022 * q * sin(t * 21.42));
        pin.rotation.z = d * ((bent ? 0.617 : 0) + 0.277 * fall);
      }
    };
  }
  function machine(actor) {
    const chassis = joint(actor, "Crawler chassis"),
      rotor = joint(chassis, "Governor", 0, 0.879, -0.072);
    const f = new Form(),
      turn = new Form();
    f.turn(
      iron,
      0,
      0,
      -0.082,
      [
        [-0.462, 0.388],
        [-0.329, 0.768],
        [-0.218, 0.859],
        [0.16, 0.847],
        [0.371, 0.697],
      ],
      1.348,
      12,
    );
    f.turn(
      red,
      0,
      0.339,
      -0.062,
      [
        [-0.124, 0.767],
        [-0.016, 0.854],
        [0.183, 0.781],
        [0.296, 0.621],
      ],
      1.11,
      12,
    );
    f.turn(
      chased(0xb7662a),
      0,
      0.664,
      -0.069,
      [
        [-0.133, 0.566],
        [-0.079, 0.648],
        [0.172, 0.541],
        [0.23, 0.486],
      ],
      1.083,
      14,
    );
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12;
      f.box(black, sin(a) * 0.572, 0.713, cos(a) * 0.616 - 0.061, 0.233, 0.196, 0.091, 0.264, a);
      f.box(ember, sin(a) * 0.616, 0.713, cos(a) * 0.664 - 0.061, 0.146, 0.12, 0.047, 0.264, a);
    }
    for (const d of sides) {
      f.rod(brass, d * 0.76, 0.32, -0.676, 0.36, 0.859, 0.36);
      vaporStacks(f, d);
      for (let j = 0; j < 4; j++) {
        f.rod(j === 3 ? gold : iron, d * 0.76, 0.172 + j * 0.164, -0.676, 0.39, 0.056, 0.39);
        f.rod(ember, d * 0.76, 0.139 + j * 0.164, -0.676, 0.386, 0.031, 0.386);
      }
      f.sweep(
        chased(0x955526),
        [
          [d * 0.769, 0.683, -0.191, 0.071],
          [d * 0.749, 0.849, -0.433, 0.084],
          [d * 0.779, 0.857, -0.677, 0.071],
        ],
        8,
      );
      f.sweep(
        iron,
        [
          [d * 0.262, 0.051, 0.712, 0.064],
          [d * 0.675, 0.475, 0.571, 0.061],
          [d * 0.913, 0.264, -0.058, 0.066],
          [d * 0.857, 0.352, -0.674, 0.069],
        ],
        8,
      );
      for (const z of [-0.527, 0.103, 0.67]) {
        f.box(red, d * 0.708, 0.147, z, 0.423, 0.274, 0.508, 0.014, 0, -d * 0.249);
        f.box(gold, d * 0.898, 0.188, z, 0.051, 0.09, 0.467, 0, 0, -d * 0.249);
        for (const k of sides) f.rock(pale, d * 0.926, 0.174, z + 0.154 * k, 0.077, 0.081, 0.073);
      }
      // Retained pipework and spring hoops clear the moving gate.
      f.sweep(
        copper,
        [
          [0.503 * d, 0.659, 0.624, 0.067],
          [0.63 * d, 0.786, 0.372, 0.061],
          [0.719 * d, 0.63, 0.049, 0.057],
          [0.82 * d, 0.573, -0.237, 0.059],
          [0.778 * d, 0.611, -0.446, 0.049],
        ],
        9,
      );
      for (let j = 0; j < 9; j++) {
        const z = 0.376 - 0.086 * j;
        const x = 0.653 + 0.018 * j,
          y = 0.681 - 0.021 * j;
        f.hoop(j % 3 ? cast : brass, d * x, y, z, 0.117, 0.018, 0.116, -d * 0.142, 0, 8);
      }
      Art.plates.pin(
        actor,
        chassis,
        Art.plates.palette(1),
        d,
        [d * 0.836, 0.241, 0.064],
        [-0.111, d * 1.509, -d * 0.091],
        1.27,
      );
    }
    hotFace(f);
    Art.plates.pin(actor, chassis, Art.plates.palette(1), 0, [0, 0.951, 0.903], [-0.84, 0, 0], 0.827);
    f.hoop(brass, 0, 0.007, 0.777, 0.472, 0.062);
    f.hoop(black, 0, 0.007, 0.783, 0.419, 0.03);
    f.hoop(fire, 0, 0.007, 0.792, 0.388, 0.018);
    for (let k = 0; k < 16; k++) {
      const a = (k * tau) / 16;
      f.rock(pale, sin(a) * 0.475, cos(a) * 0.475, 0.846, 0.063, 0.063, 0.064);
    }
    cog(turn, brass, 0, 0.501, 0.06, 18);
    turn.rod(steel, 0, 0, 0, 0.482, 0.292, 0.482, PI / 2);
    turn.rod(iron, 0, 0, 0.176, 0.413, 0.119, 0.413, PI / 2);
    turn.rod(ember, 0, 0, 0.239, 0.312, 0.04, 0.312, PI / 2);
    turn.hoop(copper, 0, 0, -0.121, 0.295, 0.041);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      turn.rock(steel, sin(a) * 0.244, cos(a) * 0.244, -0.158, 0.071, 0.062, 0.044);
      turn.box(cast, sin(a) * 0.389, cos(a) * 0.389, -0.065, 0.094, 0.163, 0.049, 0, 0, -a);
    }
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16;
      f.box(copper, sin(a) * 0.694, 0.444, cos(a) * 0.762 - 0.074, 0.041, 0.472, 0.089, 0.317, a, 0);
      f.rock(nickel, sin(a) * 0.712, 0.438, cos(a) * 0.792 - 0.078, 0.059, 0.073, 0.073);
    }
    const gauges = sides.map((d) => regulators(chassis, d));
    mount(chassis, f);
    mount(rotor, turn);
    const limbs = sides.flatMap((d) => [-1, 0, 1].map((i) => strut(actor, d, i)));
    const drill = auger(actor),
      knives = sides.map((d) => scythe(actor, d)),
      heat = furnace(chassis);
    return (q) => {
      const { t, run, walk, fall, m, buckle, prep, id, u } = q;
      const pulse = cos(t * 18.337);
      const bodyY =
        1.101 +
        0.015 * pulse +
        0.051 * run * sin((walk * tau) / 1.409) -
        0.381 * buckle -
        0.574 * fall -
        0.071 * m.k;
      chassis.position.set(0.056 * m.side, bodyY, 0.057 * m.along);
      chassis.rotation.set(
        0.074 * m.along - 0.043 * prep + 0.123 * fall,
        0.044 * m.twist,
        0.07 * m.side + 0.047 * run * sin(walk * 3.421) + 0.172 * fall,
      );
      rotor.rotation.set(PI / 2, 0, 0.75 * t + 3.671 * walk + prep * 2.741, "XYZ");
      for (const pose of limbs) pose({ ...q, bodyY });
      gauges.forEach((pose) => pose(q));
      drill(q);
      heat(q);
      knives.forEach((pose) => pose(q));
    };
  }
  const lake = lacquer(0x19506f),
    indigo = lacquer(0x273455),
    teal = alloy(0x4a9cbe);
  const ice = horn(0x9fdbe7),
    blue = lit(0x42f8fc),
    white = lit(0xecfffc);
  // A thin film of ice above the two membranes. Both use the actor's
  // baked positions, normals and material-space coordinates directly.
  // No second deformation pass or per-wing target. Light follows the
  // room and camera; the travelling glint follows the actual leading ray.
  function iceFilm(actor, indices, skins) {
    const data = actor.userData.hitSurface;
    const geo = new T.BufferGeometry();
    for (const key of ["position", "normal", "rest", "color"])
      geo.setAttribute(key, data.geom.attributes[key]);
    geo.setIndex(indices);
    const sweep = new T.Vector2();
    const mat = new T.ShaderMaterial({
      uniforms: { ...FrostDaylight.uniforms, sweep: { value: sweep } },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetUnits: -1,
      polygonOffsetFactor: -0.27,
      vertexShader: `
        attribute vec3 rest,color;
        varying vec3 facing,surface,base;
        varying vec2 film;
        varying float turn;
        uniform vec2 sweep;
        void main(){
          vec4 world=modelMatrix*vec4(position,1.);
          facing=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):world.xyz-cameraPosition;
          film=rest.xy;
          turn=mix(sweep.x,sweep.y,step(0.,position.x));
          base=color;
          surface=mat3(modelMatrix)*normal;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        uniform vec3 roomSky,roomSoil,roomSun,roomKey,roomRim,roomEdge;
        varying vec3 facing,surface,base;
        varying vec2 film;
        varying float turn;
        float vein(vec2 p) {
          float n=abs(fract(p.x+p.y*.347)-.5);
          float m=abs(fract(p.y-p.x*.296)-.5);
          float q=abs(fract(p.x*.464-p.y*.981)-.5);
          return min(n,min(m,q));
        }
        void main(){
          float dorsal=step(0.,film.y);
          vec2 p=vec2(film.x,abs(film.y)-.01);
          vec2 tree=vec2(9.*p.x+1.17*p.y,4.716*(1.26-.617*p.x)*p.y);
          tree+=.106*sin(tree.yx*3.41)+.024*cos(tree*7.471+tree.yx*5.26);
          float ice=vein(tree);
          float scale=clamp(.5*length(fwidth(tree)),.008,.229);
          float hair=(1.-smoothstep(.012,.017+scale,ice))*(1.-scale*3.);
          float crack=(1.-smoothstep(.007,.016+scale,vein(tree*2.18)))*.23;
          float glint=.219*sin(37.2*p.x+4.99*p.y-5.71*turn);
          vec3 n=normalize(surface+vec3(glint,.021,.04*cos(tree.x+tree.y)));
          vec3 eye=normalize(facing);
          vec3 ray=reflect(eye,n);
          float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.41);
          float horizon=smoothstep(-.086,.312,ray.y);
          float trailing=smoothstep(.498,1.,p.y);
          vec3 sky=mix(roomSoil*vec3(.057,.166,.26),roomSky*vec3(.227,.533,.713),horizon);
          sky+=roomKey*2.82*pow(max(0.,dot(ray,roomSun)),59.);
          sky+=roomEdge*1.41*pow(max(0.,dot(ray,roomRim)),31.);
          float band=abs(p.x-.36*p.y+.051*sin(p.y*5.62)-.264-turn*.681);
          float flash=exp(-10.7*band);
          float spark=smoothstep(.732,.987,sin(17.*p.x+3.97*p.y+turn*5.6));
          float glitter=(hair*hair+crack)*(.141+.559*trailing+.79*flash+.441*spark);
          float edge=smoothstep(.914,1.,p.y)+1.-smoothstep(0.,.071,p.y);
          vec3 pigment=mix(vec3(.125,.467,.577),vec3(.012,.113,.216),dorsal);
          vec3 tone=pigment*mix(.84,1.41,p.x)+sky*(.316+.76*rim)+base*.137;
          tone+=vec3(.061,.253,.397)*(flash+rim+glint+.611*trailing);
          tone+=vec3(.486,1.049,1.271)*(glitter+.179*edge);
          gl_FragColor=vec4(tone,.316+.419*dorsal+.209*rim);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mat.onBeforeRender = (gl, scene) => {
      FrostDaylight.sample(gl, scene);
      skins.forEach((s, i) =>
        sweep.setComponent(
          i,
          s.nodes.reduce((sum, b) => sum + s.d * b.rotation.z, 0),
        ),
      );
    };
    const glaze = new T.Mesh(geo, mat);
    glaze.name = "Rime on wing membranes";
    glaze.frustumCulled = false;
    actor.add(glaze);
  }
  // An unbroken membrane is stretched over each set of leading rays.
  // The wing skin is bound at rest, so the replay recorder need only
  // store the sparse joint poses. Regenerate the same normals and
  // positions when a frozen frame is restored in the inspection room.
  function bindMembrane(actor, skins) {
    const data = actor.userData.hitSurface;
    const glaze = [];
    for (const s of skins) {
      const inv = new T.Matrix4(),
        mat = s.nodes.map(() => new T.Matrix4()),
        bind = s.bones.map((x) => new T.Matrix4().makeTranslation(-x * s.d, 0, 0));
      const influence = [];
      for (const part of data.parts) {
        if (part.joint !== s.membrane) continue;
        if (part.p === s.sheet) {
          for (let j = 0; j < part.indexCount; j++) glaze.push(data.geom.index.array[part.indexStart + j]);
        }
        const base = new Float32Array(part.p),
          norm = new Float32Array(part.n);
        const link = new Uint8Array(base.length / 3),
          weight = new Float32Array(base.length / 3);
        for (let i = 0, k = 0; i < base.length; i += 3, k++) {
          const x = base[i] * s.d;
          let j = 0;
          while (j + 2 < s.bones.length && x > s.bones[j + 1]) j++;
          link[k] = j;
          weight[k] = clamp((x - s.bones[j]) / (s.bones[j + 1] - s.bones[j]));
        }
        influence.push({ part, base, norm, link, weight });
      }
      s.bake = () => {
        inv.copy(s.membrane.matrixWorld).invert();
        for (let i = 0; i < s.nodes.length; i++)
          mat[i].multiplyMatrices(inv, s.nodes[i].matrixWorld).multiply(bind[i]);
        for (const { part, base, norm, link, weight } of influence) {
          for (let i = 0, k = 0; i < base.length; i += 3, k++) {
            const b = link[k],
              l = mat[b].elements,
              h = mat[b + 1].elements;
            const t = weight[k],
              u = 1 - t,
              x = base[i],
              y = base[i + 1],
              z = base[i + 2];
            const nx = norm[i],
              ny = norm[i + 1],
              nz = norm[i + 2];
            for (let j = 0; j < 3; j++) {
              const a = u * l[j] + t * h[j],
                b = u * l[j + 4] + t * h[j + 4],
                c = u * l[j + 8] + t * h[j + 8];
              part.p[i + j] = a * x + b * y + c * z + u * l[j + 12] + t * h[j + 12];
              part.n[i + j] = a * nx + b * ny + c * nz;
            }
          }
        }
      };
    }
    iceFilm(actor, glaze, skins);
    data.flexBow = () => {
      for (const s of skins) s.bake();
    };
  }
  function fin(body, d) {
    const bones = [0, 0.697, 1.038, 1.52, 2.038, 2.565, 3.019, 3.497];
    const nodes = [];
    for (let i = 0; i < bones.length; i++)
      nodes.push(
        joint(i ? nodes[i - 1] : body, "Fin ray " + d + " " + i, d * (bones[i] - (bones[i - 1] || 0))),
      );
    const f = new Form();
    const dark = hide(0x28587b),
      paleSkin = hide(0x8bcedb),
      obsidian = hide(0x303e67);
    const point = (u, v, k = 1) => {
      u = clamp(u);
      const w = 1 - u;
      const leading = 0.511 + 0.268 * w * w - 0.097 * sin(PI * u);
      const fringe = 0.142 - 2.069 * w ** 0.816 - 0.111 * sin(PI * u * 8) * w ** 0.691;
      const z = mix(leading, fringe, v);
      const chord = sin(PI * v);
      const camber = (0.036 + 0.137 * chord) * w + 0.043 * sin(4.163 * u + 3.766 * v);
      const ribs = 0.023 * sin(73.316 * u + v * 5.26) * chord;
      const thickness = 0.011 + (0.026 + 0.178 * Math.sqrt(max(0, chord))) * w ** 0.731;
      return [d * (0.317 + u * 3.167), k * thickness + camber + ribs - 0.198 * v * w, z];
    };
    for (let i = 0; i < 20; i++) {
      const u = i / 20,
        a = (i + 1) / 20;
      for (let j = 0; j < 12; j++) {
        const v = j / 12,
          b = (j + 1) / 12;
        const p = point(u, v),
          q = point(a, v),
          r = point(a, b),
          s = point(u, b);
        const top = j === 0 ? paleSkin : j === 1 ? dark : j > 6 && i % 3 === 1 ? obsidian : dark;
        const edge = 0.857 + 0.241 * sin(i * 1.673 + j * 0.473);
        f.face(
          top,
          [p, q, r, s],
          [
            [u, v + 0.01],
            [a, v + 0.01],
            [a, b + 0.01],
            [u, b + 0.01],
          ],
          [edge + 0.162, 0.913 + u * 0.431, 1, 0.791 + u * 0.564],
        );
        f.face(
          paleSkin,
          [point(a, v, -1), point(u, v, -1), point(u, b, -1), point(a, b, -1)],
          [
            [a, -v - 0.01],
            [u, -v - 0.01],
            [u, -b - 0.01],
            [a, -b - 0.01],
          ],
          [0.821, 0.776, 1, 0.811],
        );
        if (j === 0) f.face(teal, [q, p, point(u, 0, -1), point(a, 0, -1)]);
        if (j === 11) f.face(ice, [s, r, point(a, 1, -1), point(u, 1, -1)]);
        if (i === 19) f.face(ice, [q, r, point(a, b, -1), point(a, v, -1)]);
      }
    }
    for (const k of [0.024, 0.073, 0.873, 0.977]) {
      const path = Array.from({ length: 27 }, (_, i) => {
        const u = i / 26,
          v = clamp(k + 0.049 * sin(u * 7.193 + k));
        const p = point(u, v);
        p[1] += 0.007;
        return [...p, k < 0.06 ? 0.024 : 0.014];
      });
      f.sweep(k < 0.06 ? white : k > 0.914 ? blue : teal, path, 5);
    }
    // Channels branch from the leading spar through the ice. Extend
    // their shadows onto the paler ventral web, fading toward the edge.
    for (let j = 0; j < 9; j++) {
      const u = 0.031 + j * 0.109;
      const branch = (a, b, n, sign = 1) =>
        Array.from({ length: n + 1 }, (_, k) => {
          const q = k / n;
          const v = mix(a, b, q);
          const x = u + 0.121 * v + 0.035 * sin(v * 8.961 + j * 0.468);
          const p = point(x, v, sign);
          return [p[0], p[1] + 0.011 * sign, p[2], 0.006 + 0.021 * (1 - q) ** 2 * (1 - u)];
        });
      f.sweep(j % 2 ? blue : ice, branch(0.093, 0.936, 16), 5);
      f.sweep(teal, branch(0.041, 0.756, 14, -1), 5);
      for (let k = 0; k < 3; k++) {
        const y = 0.292 + 0.134 * k;
        const offset = k % 2 ? -0.091 : 0.082;
        const rise = [0, 0.25, 0.51, 0.69, 0.834, 1].map((q) => {
          const v = y + 0.296 * q;
          const x = u + 0.121 * v + 0.035 * sin(v * 8.961 + j * 0.468) + offset * q;
          const p = point(x, v);
          return [p[0], p[1] + 0.014, p[2], 0.011 - 0.009 * q];
        });
        f.sweep(k === 1 ? ice : lit(0x77dff2), rise, 4);
        const pin = rise[3];
        f.rock(k === 1 ? white : blue, pin[0], pin[1], pin[2], 0.048, 0.036, 0.054);
      }
      const start = point(u, 0.028),
        rise = point(u + 0.067, 0.121),
        end = point(min(0.999, u + 0.112), 0.24);
      const spine = [rise[0] + d * 0.226, rise[1] + 0.059 + 0.099 * sin(u * PI), rise[2] - 0.124];
      f.face(ice, [start, rise, spine]);
      f.face(teal, [rise, spine, end]);
      f.face(silver, [start, spine, end]);
      f.sweep(
        white,
        [
          [...start, 0.011],
          [...spine, 0.001],
        ],
        5,
      );
      const p = point(u, 0.88),
        q = point(u + 0.069, 0.976),
        r = point(u + 0.126, 0.888);
      const tail = [q[0] + d * 0.111, q[1] - 0.041, q[2] - 0.21];
      f.face(ice, [p, q, tail]);
      f.face(teal, [q, r, tail]);
      f.face(lake, [p, tail, r]);
    }
    for (let i = 0; i < 3; i++) {
      const tip = [d * (3.468 + 0.131 * i), 0.083 + 0.072 * i, 0.428 - 0.146 * i];
      const a = point(0.821 - 0.028 * i, 0.149 + i * 0.31),
        b = point(0.894, 0.363 + i * 0.269);
      const ridge = [d * 3.432, 0.136, 0.401 - 0.105 * i];
      f.face(ice, [a, ridge, tip]);
      f.face(teal, [b, tip, ridge]);
      f.face(silver, [b, ridge, a]);
      f.sweep(
        blue,
        [
          [...a, 0.008],
          [...ridge, 0.017],
          [...tip, 0.002],
        ],
        5,
      );
    }
    const membrane = mount(body, f);
    for (const j of [3, 6]) joint(nodes[j], "Spar " + d + " " + j, 0, 0, 0.485);
    const sheet = membrane.children.find((o) => o.material === dark.material).geometry.attributes.position
      .array;
    const pose = ({ t, walk, prep, id, side, u, m, wave, fall, buckle, lift }) => {
      const sweep = id === 5 ? prep : 0;
      const beam = id === 4 ? prep : 0;
      let previous = 0;
      for (const [i, o] of nodes.entries()) {
        const x = bones[i],
          r = x / 3.497;
        const idle =
          0.101 + 0.411 * sin(t * 2.791 - 1.587 * r + walk * 0.166) - 0.157 * r + lift * (0.486 + 0.331 * r);
        const running =
          d === side ? (i < 2 ? -0.516 : i === 2 ? -0.049 : 0.018) : 0.441 + 0.451 * r + 0.089 * sin(PI * u);
        const focus = 0.238 + 0.591 * r + 0.147 * sin(PI * u);
        const drift = 0.169 * wave?.arms[d < 0 ? 0 : 1].roll || 0;
        const base = mix(mix(idle, focus, beam), running, sweep) + (0.091 * m.side * d + drift) * (1 - sweep);
        const angle = mix(base, -0.047 - 0.096 * sin(r * PI), fall);
        o.rotation.set(
          (0.036 * sin(t * 2.617 + PI * r) - 0.036 * buckle) * (1 - sweep) * (1 - fall),
          0,
          d * (angle - previous),
          "ZXY",
        );
        previous = angle;
      }
    };
    return { d, membrane, bones, nodes, pose, sheet };
  }
  function tail(body) {
    let base = body;
    const joints = [];
    for (let i = 0; i < 10; i++) {
      const v = i / 10,
        r = 0.151 - 0.108 * v;
      const o = joint(base, "Tail vertebra " + i, 0, i === 0 ? 0.011 : 0, i === 0 ? -1.062 : -0.247);
      const f = new Form();
      f.sweep(
        hide(0x3083a6),
        [
          [0, 0, 0.083, r],
          [0, 0, -0.105, r * 0.971],
          [0, 0, -0.278, r * 0.876],
        ],
        9,
      );
      f.hoop(i % 3 === 0 ? blue : teal, 0, 0, -0.132, r * 0.902, 0.021 - 0.012 * v, 0, 0, 0, 9);
      for (const d of sides) {
        const a = [0.03 * d, r * 0.779, 0.029],
          b = [0, r * 0.693, -0.173],
          c = [d * r * 1.377, r + 0.096, -0.239];
        f.face(ice, [a, b, c]);
        f.face(teal, [b, [0, r + 0.106, -0.081], c]);
      }
      if (i === 9) {
        for (const d of sides)
          leaf(f, ice, teal, [0, 0.015, -0.141], [d * 0.222, 0.144, -0.537], 0.101, blue);
        f.sweep(
          silver,
          [
            [0, 0.012, -0.178, 0.078],
            [0, 0.033, -0.373, 0.114],
            [0, 0.203, -0.849, 0.002],
          ],
          6,
        );
        f.sweep(
          blue,
          [
            [0, 0.099, -0.201, 0.012],
            [0, 0.151, -0.391, 0.022],
            [0, 0.203, -0.849, 0.002],
          ],
          5,
        );
      }
      mount(o, f);
      joints.push(o);
      base = o;
    }
    return ({ t, walk, prep, id, fall, side, m, u, run }) => {
      for (let i = 0; i < joints.length; i++) {
        const v = i / 9;
        const phase = t * 3.613 + walk * 0.263 - v * 3.82;
        const bias = (id === 5 ? 0.266 : -0.144) * prep * side * (1 - u);
        joints[i].rotation.set(
          (0.066 + 0.097 * sin(phase) + 0.173 * prep * (1 - v) - 0.126 * run) * (1 - fall),
          (0.152 + 0.039 * run) * cos(phase - 0.9) + bias + 0.058 * m.twist,
          0.183 * sin(phase * 0.836),
        );
      }
    };
  }
  function manta(actor) {
    const body = joint(actor, "Mantle"),
      mantle = new Form();
    const joints = sides.map((d) => fin(body, d));
    const whip = tail(body);
    const eye = [],
      lobes = [],
      gills = [];
    loft(
      mantle,
      hide(0x366584),
      [
        [-1.684, 0, 0.007, 0.01],
        [-1.417, 0.017, 0.311, 0.124],
        [-1.083, 0, 0.634, 0.246],
        [-0.723, 0.036, 0.841, 0.336],
        [-0.17, 0.043, 0.922, 0.422],
        [0.357, 0.032, 0.986, 0.424],
        [0.674, -0.031, 0.881, 0.382],
        [0.847, -0.077, 0.719, 0.281],
        [0.983, -0.111, 0.418, 0.178],
        [1.037, -0.164, 0.039, 0.035],
      ],
      22,
    );
    loft(mantle, hide(0xa8d3dc), [
      [-1.387, -0.105, 0.011, 0.049],
      [-0.969, -0.127, 0.543, 0.178],
      [-0.458, -0.206, 0.721, 0.198],
      [0.187, -0.209, 0.872, 0.207],
      [0.713, -0.183, 0.791, 0.209],
      [0.944, -0.181, 0.382, 0.112],
      [0.992, -0.149, 0.016, 0.037],
    ]);
    const ridge = [
      [-1.448, 0.071],
      [-0.942, 0.284],
      [-0.383, 0.431],
      [0.222, 0.478],
      [0.671, 0.359],
      [0.849, 0.246],
    ];
    for (let i = 0; i < ridge.length - 1; i++) {
      const [z, y] = ridge[i],
        [zz, yy] = ridge[i + 1];
      const h = Math.max(0.094, 0.236 + 0.109 * sin(i * 1.4));
      const tip = [0, y + h, z - 0.231];
      for (const d of sides) {
        const a = [d * 0.169, y - 0.017, z],
          b = [d * 0.212, yy - 0.061, zz],
          c = [0, yy + 0.119, zz];
        mantle.face(i % 2 ? teal : ice, [a, tip, c, b]);
        mantle.face(lake, [a, [0, y - 0.046, z], tip]);
        mantle.sweep(
          i % 2 ? blue : gold,
          [
            [...a, 0.022],
            [...tip, 0.008],
          ],
          6,
        );
      }
    }
    for (const d of sides) {
      const lip = joint(body, "Cephalic fin " + d, d * 0.601, -0.068, 0.747);
      const flap = new Form();
      const curve = (v, u) => {
        const r = (1 - u) ** 0.67;
        const angle = -2.83 + v * 4.139;
        return [
          d * (0.119 + 0.139 * sin(PI * u) + r * 0.181 * sin(angle)),
          0.194 * u + 0.33 * u ** 3 + r * 0.174 * cos(angle),
          u * 1.067,
        ];
      };
      for (let j = 0; j < 10; j++) {
        const u = j / 10,
          v = (j + 1) / 10;
        for (let k = 0; k < 8; k++) {
          const a = k / 8,
            b = (k + 1) / 8;
          flap.face(
            k < 2 ? teal : k === 7 ? ice : lake,
            [curve(a, u), curve(b, u), curve(b, v), curve(a, v)],
            undefined,
            [0.736 + 0.379 * a, 0.817 + 0.221 * b, 0.928 + 0.377 * a, 0.753 + 0.271 * b],
          );
        }
      }
      for (const k of [0, 0.193, 0.919]) {
        flap.sweep(
          k === 0 ? white : blue,
          Array.from({ length: 12 }, (_, i) => [...curve(k, i / 11), 0.016 - (0.013 * i) / 11]),
          5,
        );
      }
      flap.sweep(
        lake,
        [
          [0, 0, -0.129, 0.207],
          [d * 0.139, 0.008, 0.12, 0.192],
          [d * 0.194, 0.051, 0.451, 0.137],
          [d * 0.213, 0.138, 0.731, 0.093],
          [d * 0.127, 0.318, 0.956, 0.088],
          [d * 0.057, 0.491, 1.083, 0.008],
        ],
        12,
      );
      flap.sweep(
        ice,
        [
          [0, 0.071, 0, 0.102],
          [d * 0.087, 0.097, 0.203, 0.15],
          [d * 0.131, 0.172, 0.483, 0.091],
          [d * 0.183, 0.253, 0.749, 0.081],
          [d * 0.061, 0.494, 1.089, 0.005],
        ],
        8,
      );
      flap.sweep(
        blue,
        [
          [d * 0.044, 0.107, 0.063, 0.021],
          [d * 0.098, 0.19, 0.377, 0.035],
          [d * 0.181, 0.296, 0.783, 0.024],
          [d * 0.061, 0.504, 1.106, 0.004],
        ],
        6,
      );
      for (let j = 0; j < 3; j++)
        flap.hoop(
          j === 0 ? gold : silver,
          d * (0.122 + j * 0.029),
          0.041 + j * 0.023,
          0.144 + j * 0.139,
          0.189 - 0.012 * j,
          0.014,
          -0.111,
          d * 0.224,
          0,
          12,
        );
      mount(lip, flap);
      lobes.push(lip);
      const socket = joint(body, "Manta eye " + d, d * 0.796, 0.069, 0.586);
      socket.rotation.set(-0.32, d * 0.759, d * 0.18);
      const pupil = new Form();
      pupil.orb(black, 0, 0, 0.022, 0.348, 0.271, 0.214);
      pupil.hoop(gold, 0, 0, 0.079, 0.122, 0.02, 0, 0, 0, 14);
      pupil.orb(blue, 0, 0, 0.094, 0.194, 0.166, 0.118);
      pupil.orb(indigo, 0, 0, 0.138, 0.038, 0.143, 0.044);
      pupil.rock(white, 0.042, 0.044, 0.162, 0.037, 0.047, 0.027);
      mount(socket, pupil);
      eye.push(socket);
      mantle.sweep(
        silver,
        [
          [d * 0.492, 0.149, 0.871, 0.035],
          [d * 0.764, 0.248, 0.607, 0.055],
          [d * 0.999, 0.144, 0.282, 0.089],
          [d * 1.226, 0.088, 0.138, 0.006],
        ],
        8,
      );
      for (let i = 0; i < 5; i++) {
        const slot = joint(
          body,
          "Gill slit " + d + " " + i,
          d * (0.309 + i * 0.036),
          -0.378,
          0.437 - i * 0.179,
        );
        const gill = new Form();
        gill.orb(indigo, 0, 0, 0, 0.449, 0.063, 0.113, 0, 0.079 * d, 0.17 * d);
        gill.orb(blue, 0, -0.021, 0, 0.322, 0.029, 0.064, 0, 0.079 * d, 0.17 * d);
        gill.sweep(
          ice,
          [
            [-d * 0.236, -0.043, -0.037, 0.016],
            [0, -0.014, -0.054, 0.037],
            [d * 0.237, 0.068, -0.016, 0.011],
          ],
          7,
        );
        mount(slot, gill);
        gills.push(slot);
      }
      for (let i = 0; i < 7; i++) {
        const v = i / 6,
          z = 0.599 - v * 1.704;
        const h = 0.309 + 0.071 * sin(PI * v) - 0.216 * v * v;
        mantle.sweep(
          i % 3 === 1 ? ice : teal,
          [
            [d * 0.141, h + 0.036, z, 0.039],
            [d * 0.42, h - 0.018, z - 0.118, 0.061],
            [d * 0.768, h - 0.136, z - 0.13, 0.012],
          ],
          6,
        );
      }
      Art.plates.pin(
        actor,
        body,
        Art.plates.palette(2),
        d,
        [d * 0.551, 0.357, 0.036],
        [-1.036, 0.67 * d, 0],
        1.21,
      );
    }
    for (const d of sides) {
      for (let j = 0; j < 8; j++) {
        const u = j / 8;
        const z = 0.664 - 1.81 * u;
        const x = 0.863 - 0.33 * u;
        const h = 0.298 - 0.207 * u;
        const a = [d * x, h, z],
          b = [d * x * 1.13, h + 0.066, z - 0.16],
          c = [d * (x * 0.571), h + 0.144, z - 0.19];
        const peak = [d * x, h + 0.112, z - 0.343];
        mantle.face(j % 2 ? teal : ice, [a, b, peak, c]);
        mantle.sweep(
          j % 2 ? white : ice,
          [
            [...a, 0.011],
            [...peak, 0.006],
          ],
          5,
        );
      }
      mantle.sweep(
        ice,
        [
          [d * 0.56, 0.158, 0.779, 0.038],
          [d * 0.66, 0.236, 0.701, 0.069],
          [d * 0.849, 0.381, 0.771, 0.077],
          [d * 0.921, 0.579, 0.856, 0.064],
          [d * 0.907, 0.719, 0.976, 0.034],
          [d * 0.828, 0.841, 1.021, 0.008],
        ],
        9,
      );
      mantle.sweep(
        blue,
        [
          [d * 0.671, 0.254, 0.766, 0.018],
          [d * 0.808, 0.388, 0.821, 0.021],
          [d * 0.874, 0.593, 0.897, 0.017],
          [d * 0.888, 0.702, 0.966, 0.009],
        ],
        6,
      );
    }
    const lens = joint(body, "Moon lens", 0, -0.107, 0.952);
    const core = new Form();
    core.orb(indigo, 0, 0, 0, 0.809, 0.459, 0.226);
    core.hoop(steel, 0, 0, 0.068, 0.208, 0.051);
    core.hoop(gold, 0, 0, 0.117, 0.214, 0.017);
    core.rock(blue, 0, 0, 0.13, 0.382, 0.397, 0.332);
    core.rock(white, 0, 0, 0.228, 0.201, 0.201, 0.206);
    mount(lens, core);
    const iris = [];
    for (let i = 0; i < 7; i++) {
      const q = joint(lens, "Iris " + i),
        a = (tau * i) / 7;
      const petal = new Form();
      leaf(petal, silver, teal, [0, 0.146, 0.172], [0, 0.471, 0.27], 0.114, blue);
      mount(q, petal);
      iris.push({ q, a });
    }
    Art.plates.pin(actor, body, Art.plates.palette(2), 0, [0, 0.296, 0.626], [-0.894, 0, 0], 0.901);
    mount(body, mantle);
    const pose = (q) => {
      const { t, walk, run, fall, m, buckle, prep, id, side, u } = q;
      const beam = id === 4 ? prep : 0;
      const pass = id === 5 ? prep : 0;
      const focus = 1 - prep;
      const wave = t * 2.724 + walk * 0.16;
      body.position.set(
        0.119 * m.side * focus,
        1.564 +
          0.327 * q.lift +
          0.143 * sin(wave) * focus -
          0.071 * beam -
          0.104 * buckle -
          1.165 * fall -
          0.082 * m.k * focus,
        0.119 * m.along * focus,
      );
      body.rotation.set(
        (0.053 * cos(wave) + 0.121 * m.along) * focus - 0.078 * pass + 0.103 * fall - 0.163 * q.lift,
        0.069 * m.twist * focus,
        (0.083 * sin(wave * 0.677) + 0.142 * m.side) * focus + 0.147 * fall,
      );
      lens.rotation.z = -0.116 * t - 0.714 * beam;
      for (const { q, a } of iris) q.rotation.set(-0.134 - 0.772 * beam, 0, a, "ZXY");
      const blink = smooth((0.079 - Math.abs((t % 6.61) - 3.87)) / 0.054);
      for (let i = 0; i < 2; i++) {
        eye[i].scale.y = max(0.03, (1 - 0.849 * blink) * (1 - fall));
        lobes[i].rotation.set(
          0.084 * sin(wave + i) - 0.066 * beam + 0.191 * run,
          0.179 * sides[i] * beam,
          0.154 * pass * side,
        );
        joints[i].pose(q);
      }
      gills.forEach((g, i) => (g.rotation.x = 0.351 + 0.214 * sin(t * 6.199 - i * 0.49) + 0.576 * beam));
      whip(q);
    };
    pose.bindSkin = () => bindMembrane(actor, joints);
    return pose;
  }
  function create(i, studio = false) {
    const actor = new T.Group();
    actor.name = R.names[i];
    actor.userData.champion = true;
    const pose = [moose, machine, manta][i](actor);
    const shadow = Art.shadow(
      ...[
        [3.17, 5.572, 0.821],
        [4.49, 4.702, 0.847],
        [6.371, 3.991, 0.531],
      ][i],
    );
    actor.add(shadow);
    // The common humanoid culling sphere clips the deployed auger and
    // the curled wingtips. Include every contact pose in both the visual
    // envelope and precise ray picks, including the low-detail meshes.
    const center = new T.Vector3(0, [1.62, 1.14, 1.34][i], i === 1 ? 1.228 : 0);
    const bounds = new T.Sphere(center, [3.948, 4.491, 4.773][i]);
    const bake = Art.articulate(actor, studio, { local: true, bounds });
    pose.bindSkin?.();
    let last = null;
    actor.userData.pose = (e, t) => {
      const s = R.read(e);
      // A dead actor becomes a remnant with just the last world pose.
      // Preserve its silhouette before the limbs buckle.
      if (s && s.phase !== "dead")
        last = {
          clock: s.clock,
          step: s.step,
          gait: s.gait,
          pace: s.pace,
          phase: s.phase,
          age: s.age,
          reason: s.reason,
          rest: s.rest,
          action: s.action,
          stumble: s.stumble,
          lift: s.lift,
        };
      const state = s && s.phase !== "dead" ? s : e.fall || e.hp === 0 ? last : null;
      const a = state?.action;
      const m = Art.motion.sample(actor, e, [1.206, 1.59, 1.071][i]);
      const fall = m.fall;
      const release =
        (state?.phase === "recover" ? 1 - smooth(state.age / max(0.01, state.rest * 0.827)) : 1) * (1 - fall);
      const prep = (a?.prep || 0) * release;
      const run = clamp(state?.pace || 0) * (1 - fall);
      const buckle =
        max(Art.motion.stagger(e), (state?.stumble || 0) * smooth((state?.age || 0) / 0.149)) * (1 - fall);
      const u = a?.at || 0;
      const q = {
        t: state?.clock ?? t,
        walk: state?.gait || 0,
        run,
        m,
        prep,
        u,
        side: a?.side ?? 1,
        id: a?.id ?? -1,
        action: a,
        wave: FrostLimbs.sample(e),
        release,
        buckle,
        lift: (state?.lift || 0) * (1 - fall),
        fall,
        charge: smooth(((a?.prep || 0) - 0.842) / 0.158) * release,
      };
      actor.position.set(e.x || 0, -m.sink * 2.01, e.z || 0);
      actor.rotation.y = e.angle || 0;
      pose(q);
      shadow.material.opacity = (i === 2 ? 0.544 : 0.834) * (1 - m.sink);
      Art.plates.pose(actor, e);
      bake();
    };
    actor.userData.pose({ x: 0, z: 0, angle: 0, hp: 1, max: 1 }, 0);
    return actor;
  }
  return { create };
})();
