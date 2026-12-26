"use strict";
// The cart is the hand target and the road is the foot target. Near
// pedestrians and their tools are one articulated skin plus timber and
// contact shadows. The ordinary overview retains its light street actors.
Art.streetcraft = (() => {
  const { T, Form, alloy, chased, hide, links, pelt, lit, pi, tau, complexion, lacquer } = Art;
  const { mount, leaf, brooch } = Art.craft;
  const { sin, cos, abs, sqrt, min, max } = Math;
  const sides = [-1, 1],
    half = pi / 2;
  const gold = alloy(0xb59154),
    brass = chased(0x94552e),
    light = alloy(0xffdda1);
  const pewter = alloy(0xaab4b7),
    iron = alloy(0x3e3539),
    soot = 0x281d22;
  const belt = hide(0x39201f),
    boot = hide(0x4e2a20),
    saddle = hide(0x85502f);
  const linen = 0xbba787,
    flax = 0x9f7648;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const clamp = (x, l = 0, r = 1) => max(l, min(r, x));
  const ease = (x) => x * x * (3 - 2 * x);
  const local = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  };
  // The elbow or knee pole, not camera direction, picks the bending
  // plane. The joints are siblings in actor space, so changing the coat
  // tilt cannot drag a glove off the handle or lift a supporting heel.
  const down = V(0, -1, 0);
  function pair(upper, lower, a, b, x, y, z) {
    const axis = V(),
      normal = V(),
      hinge = V(),
      dir = V(),
      pole = V(x, y, z);
    function solve(start, end) {
      axis.subVectors(end, start);
      const len = axis.length();
      if (len < 1e-6) return;
      axis.multiplyScalar(1 / len);
      normal.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
      const cosine = clamp((a * a + len * len - b * b) / (2 * a * len), -1, 1);
      hinge
        .copy(start)
        .addScaledVector(axis, a * cosine)
        .addScaledVector(normal, a * sqrt(max(0, 1 - cosine * cosine)));
      upper.position.copy(start);
      lower.position.copy(hinge);
      upper.quaternion.setFromUnitVectors(down, dir.subVectors(hinge, start).normalize());
      lower.quaternion.setFromUnitVectors(down, dir.subVectors(end, hinge).normalize());
      upper.scale.y = hinge.distanceTo(start) / a;
      lower.scale.y = hinge.distanceTo(end) / b;
    }
    return { upper, lower, a, b, solve };
  }
  function welt(f, material, y, r, w, s = 1, n = 14) {
    f.turn(
      material,
      0,
      y,
      0,
      [
        [0, r - 0.007],
        [0.004, r],
        [w - 0.004, r],
        [w, r - 0.006],
      ],
      s,
      n,
    );
  }
  function hat(f, id, p) {
    const [, , shine, coat] = p;
    if (id === 0) {
      // Sewn leather nape, pressed copper ribs, studs and brass bell.
      const arc = [];
      for (let i = 0; i <= 12; i++) {
        const a = -1.39 + i * 0.23167;
        arc.push([0.142 * sin(a), -0.042 - 0.037 * cos(a), -0.143 * cos(a), 0.009]);
        if (i % 2 === 0) f.rock(light, 0.148 * sin(a), 0.111, -0.124 * cos(a), 0.019, 0.018, 0.018);
        if (!i) continue;
        const l = arc[i - 1],
          r = arc[i];
        f.face(
          saddle,
          [l, r, [r[0], 0.075, r[2]], [l[0], 0.075, l[2]]].map((pt) => pt.slice(0, 3)),
        );
      }
      f.sweep(gold, arc, 5);
      for (const d of sides) {
        f.sweep(
          brass,
          [
            [d * 0.153, 0.06, 0.064, 0.008],
            [d * 0.143, 0.132, 0.033, 0.009],
            [d * 0.089, 0.189, -0.002, 0.009],
            [0, 0.217, -0.006, 0.006],
          ],
          7,
        );
        f.sweep(
          saddle,
          [
            [d * 0.132, 0.067, 0.043, 0.009],
            [d * 0.123, -0.011, 0.047, 0.011],
            [d * 0.118, -0.056, 0.043, 0.009],
            [d * 0.094, -0.116, 0.059, 0.007],
          ],
          6,
        );
        f.rod(brass, d * 0.142, 0.017, 0.013, 0.051, 0.011, 0.051, 0, 0, half);
        f.rock(gold, d * 0.153, 0.017, 0.013, 0.013, 0.024, 0.024);
        for (let j = 0; j < 6; j++) {
          const a = d * (0.23 + j * 0.214);
          f.rock(light, 0.158 * sin(a), 0.077 - 0.019 * cos(a), 0.166 * cos(a), 0.012, 0.012, 0.013);
        }
      }
    } else if (id === 1) {
      const seam = [];
      for (let j = -9; j <= 9; j++) {
        const a = (j * pi) / 15;
        seam.push([0.153 * sin(a), 0.054 + 0.126 * cos(a), 0.097 - 0.011 * cos(a), 0.006]);
      }
      f.sweep(linen, seam, 6);
      for (const d of sides) {
        f.hoop(alloy(0xb69151), d * 0.049, 0.013, 0.138, 0.036, 0.0028, 0, 0.143 * d, 0, 15);
        f.beam(brass, [0.084 * d, 0.013, 0.131], [0.133 * d, 0.005, 0.018], 0.005);
        f.hoop(gold, d * 0.122, -0.052, 0.059, 0.013, 0.003, 0, 0, 0, 10);
        f.rock(lacquer(0x2fac82), d * 0.122, -0.077, 0.06, 0.016, 0.026, 0.014);
      }
      f.sweep(
        brass,
        [
          [-0.016, 0.011, 0.141, 0.0026],
          [0, 0.017, 0.147, 0.003],
          [0.016, 0.011, 0.141, 0.0026],
        ],
        5,
      );
      leaf(f, 0xd3bc7c, light, [-0.112, 0.126, 0.098], [-0.169, 0.172, 0.103], 0.016);
      leaf(f, 0x608e52, 0xa7bd5e, [-0.116, 0.129, 0.1], [-0.098, 0.199, 0.09], 0.017);
      brooch(f, gold, 0x65cfc1, -0.116, 0.133, 0.107, 0.021);
    } else if (id === 2) {
      // Glasses are worn above the eyes during the street inspection.
      for (const d of sides) {
        f.rod(boot, d * 0.061, 0.119, 0.129, 0.107, 0.044, 0.105, half, 0.207 * d);
        f.rod(brass, d * 0.061, 0.119, 0.151, 0.096, 0.018, 0.096, half, 0.207 * d);
        f.rod(lacquer(0x244253), d * 0.061, 0.119, 0.162, 0.081, 0.012, 0.081, half, 0.207 * d);
        f.hoop(gold, d * 0.061, 0.119, 0.166, 0.042, 0.005, 0, 0.207 * d, 0, 14);
        f.sweep(
          pewter,
          [
            [0.061 * d - 0.029, 0.126, 0.169, 0.003],
            [0.061 * d - 0.02, 0.14, 0.171, 0.003],
            [0.061 * d - 0.008, 0.146, 0.171, 0.001],
          ],
          5,
        );
        f.beam(saddle, [d * 0.096, 0.12, 0.119], [d * 0.153, 0.098, 0.016], 0.031);
      }
      f.beam(brass, [-0.022, 0.121, 0.159], [0.022, 0.121, 0.159], 0.009);
      f.beam(0xd08e49, [0.135, 0.029, -0.089], [0.13, 0.05, 0.079], 0.014);
      f.rock(soot, 0.131, 0.05, 0.082, 0.011, 0.011, 0.019);
    } else {
      for (const d of sides) f.hoop(brass, 0.121 * d, -0.051, 0.037, 0.016, 0.003, 0, 0, 0, 8);
      f.rock(shine, 0.098, 0.067, 0.07, 0.022, 0.031, 0.017);
    }
  }
  function portrait(parent, skull, p, id) {
    const parts = {
      eyes: new Form(),
      mouth: new Form(),
      brows: new Form(),
      chin: new Form(),
      portrait: true,
    };
    const face = Art.neighbor.face(skull, p, id ?? -1, parts);
    hat(face, id, p);
    const head = mount(parent, face);
    Art.neighbor.placeHead(head, skull, true);
    const eyes = mount(head, parts.eyes),
      chin = mount(head, parts.chin),
      mouth = mount(head, parts.mouth),
      brows = mount(head, parts.brows);
    return (time, phase, pace, attention, held, look) => {
      const q = time + skull * 0.451;
      const close = (q + 0.69) % (3.143 + 0.164 * skull);
      const slit = clamp(abs(close - 0.193) * 9.7, 0.076);
      eyes.scale.y = slit;
      eyes.position.y = [0.008, 0.011, 0.009, 0.01, 0.017, 0.009][skull] * (1 - slit);
      eyes.position.x = 0.0021 * sin(time * 1.907 + skull) * cos(q * 0.613);
      const nod = held ? 0.5 + 0.5 * sin(2.317 * q) : 0;
      brows.position.y = nod * 0.003 - (1 - slit) * 0.003;
      chin.position.y = mouth.position.y = -0.0018 * nod;
      head.rotation.x =
        -0.046 - 0.104 * attention + 0.029 * sin(time * 1.189) + 0.029 * sin(phase * 2) * pace + 0.058 * nod;
      head.rotation.y = look * 0.827 + 0.093 * cos(time * 1.321 + skull) - 0.041 * sin(phase) * pace;
      head.rotation.z = -0.047 * look + 0.018 * sin(q * 1.672);
    };
  }
  function serviceBelt(f, id, coat, trim, rank) {
    welt(f, boot, 0.818, 0.199, 0.083, 0.859, 18);
    welt(f, brass, 0.817, 0.202, 0.014, 0.86, 18);
    welt(f, saddle, 0.878, 0.192, 0.015, 0.87, 18);
    f.box(brass, 0, 0.856, 0.179, 0.103, 0.069, 0.023);
    f.box(belt, 0, 0.856, 0.193, 0.078, 0.044, 0.009);
    f.box(gold, 0, 0.856, 0.201, 0.039, 0.009, 0.011);
    for (const d of sides) {
      f.box(belt, d * 0.184, 0.801, 0.05, 0.089, 0.164, 0.157, 0.031, 0.09 * d, -d * 0.081);
      f.box(saddle, d * 0.226, 0.818, 0.054, 0.027, 0.088, 0.159, 0.031, 0.073 * d, -d * 0.122);
      f.box(gold, d * 0.243, 0.796, 0.056, 0.017, 0.026, 0.028);
      f.beam(belt, [d * 0.148, 0.884, 0.109], [d * 0.237, 0.846, 0.077], 0.029, 0.055);
      for (let i = 0; i < 4; i++)
        f.rock(trim, d * (0.061 + 0.027 * i), 0.85, 0.17 - 0.012 * i, 0.013, 0.014, 0.011);
    }
    // The service stripe counts the very same rank as the watch panel.
    for (let n = 0; n < min(4, rank); n++) {
      const y = 1.141 - 0.022 * n;
      f.beam(gold, [0.101, y, 0.154], [0.129, y - 0.009, 0.149], 0.008, 0.011);
      f.beam(gold, [0.128, y - 0.009, 0.149], [0.144, y, 0.137], 0.008, 0.011);
    }
    if (id == null) return;
    for (const d of sides) {
      f.box(saddle, 0.247 * d, 0.84, 0.086, 0.049, 0.063, 0.077);
      f.rod(brass, 0.279 * d, 0.846, 0.075, 0.054, 0.036, 0.054, half);
      f.rock(gold, 0.262 * d, 0.847, 0.128, 0.019, 0.023, 0.011);
    }
    // Badge on the left breast. A billet book or medicine satchel sits
    // directly under the shoulder strap, clear of the driver's wrists.
    Art.patrol.seal(f, id, -0.102, 1.121, 0.12, 0.054);
    const tone = id === 1 ? 0x5a765b : id === 2 ? 0x3b5571 : 0x8d3522;
    f.box(hide(tone), 0, 1.001, -0.202, 0.346, 0.297, 0.145, 0.049);
    f.box(saddle, 0, 1.074, -0.267, 0.354, 0.121, 0.069, 0.094);
    for (const d of sides) {
      f.box(belt, d * 0.104, 0.997, -0.303, 0.034, 0.254, 0.032);
      f.box(brass, d * 0.104, 1.02, -0.324, 0.049, 0.046, 0.012);
      f.box(leatherLace, d * 0.104, 1.018, -0.333, 0.031, 0.023, 0.011);
    }
    if (id === 0) {
      f.rod(linen, 0, 1.203, -0.213, 0.127, 0.373, 0.127, 0, 0, half);
      for (const d of sides) f.rod(belt, d * 0.106, 1.203, -0.213, 0.138, 0.042, 0.138, 0, 0, half);
      f.hoop(brass, 0.224, 0.668, -0.007, 0.069, 0.009, 0, half, 0, 15);
      f.sweep(
        saddle,
        [
          [0.218, 0.732, -0.01, 0.021],
          [0.203, 0.786, -0.013, 0.019],
          [0.176, 0.844, -0.029, 0.018],
        ],
        6,
      );
    }
    if (id === 1) {
      for (let j = 0; j < 12; j++) {
        const k = (j - 5.5) * 0.023,
          a = 1.198 + sin(j * 3.814) * 0.039;
        const pt = [k, a, -0.234 - 0.065 * sin(j * 1.738)];
        f.beam(0x668448, [k * 0.83, 1.071, -0.239], pt, 0.008);
        leaf(
          f,
          0x4f762b,
          0x92b646,
          [k * 0.95, a - 0.056, pt[2]],
          [k + 0.035 * (j % 2 ? 1 : -1), a + 0.031, pt[2] - 0.032],
          0.013,
        );
        for (let z = 0; z < 3; z++)
          f.rock(j % 3 ? 0x9d72ad : 0xe8c887, k + 0.002 * z, a + 0.014 * z, pt[2], 0.016, 0.024, 0.017);
      }
      f.rod(lacquer(0x436877), -0.233, 0.705, 0.039, 0.065, 0.137, 0.066);
      f.rod(gold, -0.233, 0.767, 0.039, 0.046, 0.036, 0.046);
      f.rod(linen, -0.233, 0.705, 0.039, 0.069, 0.036, 0.07);
    }
    if (id === 2) {
      for (const d of sides) {
        f.rod(linen, d * 0.124, 1.063, -0.26, 0.063, 0.378, 0.066, 0, 0, 0.193 * d);
        f.rod(brass, d * 0.116, 1.109, -0.262, 0.077, 0.035, 0.071, 0, 0, 0.193 * d);
      }
      f.beam(saddle, [0.218, 0.51, -0.039], [0.234, 0.761, -0.079], 0.036, 0.031, true);
      f.box(iron, 0.232, 0.765, -0.074, 0.067, 0.07, 0.148, 0.173);
      f.box(pewter, 0.232, 0.768, -0.012, 0.072, 0.078, 0.024, 0.173);
      f.box(boot, 0.226, 0.683, -0.038, 0.066, 0.051, 0.079);
    }
  }
  const leatherLace = hide(0x543329);
  function tunic(parent, id, p, rank, skull) {
    const [skin, , , coat, accent, lining] = p;
    const f = new Form(),
      trim = alloy(accent),
      cloth = pelt(coat);
    const y = id === 1 ? 0.527 : id === 2 ? 0.679 : 0.584;
    f.turn(
      coat,
      0,
      0,
      0,
      [
        ...(id === 2
          ? []
          : [
              [y, 0.247],
              [y + 0.044, 0.252],
            ]),
        [0.679, 0.223],
        [0.784, 0.198],
        [0.884, 0.181],
        [0.94, 0.201],
        [1.057, 0.236],
        [1.165, 0.252],
        [1.203, 0.219],
        [1.247, 0.114],
      ],
      0.757,
      18,
    );
    if (id !== 2) {
      welt(f, cloth, y + 0.019, 0.256, 0.045, 0.762, 18);
      welt(f, trim, y + 0.053, 0.251, 0.011, 0.767);
    }
    f.rod(skin, 0, 1.275, 0, 0.157, 0.236, 0.149);
    // Long darts, folded lapels, collar, edge braid and double stitching.
    for (const d of sides) {
      for (let n = 0; n < (id === 2 ? 0 : 3); n++) {
        const a = d * (0.464 + n * 0.401);
        f.sweep(
          n % 2 ? lining : cloth,
          [
            [0.248 * sin(a), y + 0.076, 0.197 * cos(a), 0.015],
            [0.217 * sin(a * 0.973), 0.725, 0.164 * cos(a * 0.973), 0.014],
            [0.185 * sin(a), 0.828, 0.135 * cos(a), 0.003],
          ],
          6,
        );
      }
      const strap = id === 1 ? hide(0xedc885) : belt;
      f.sweep(
        strap,
        [
          [d * 0.111, 0.959, -0.193, 0.026],
          [d * 0.143, 1.192, -0.141, 0.026],
          [d * 0.136, 1.231, -0.031, 0.027],
          [d * 0.154, 1.222, 0.071, 0.026],
          [d * 0.16, 1.156, 0.132, 0.023],
          [d * 0.135, 0.983, 0.139, 0.022],
          [d * 0.119, 0.856, 0.116, 0.024],
        ],
        8,
      );
      f.box(trim, d * 0.153, 1.079, 0.142, 0.043, 0.063, 0.018, 0.159, 0, -d * 0.182);
      f.box(belt, d * 0.154, 1.078, 0.152, 0.023, 0.039, 0.011, 0.159, 0, -d * 0.182);
      const lapel = id === 0 ? 0x631f18 : id === 2 ? 0x264060 : lining;
      f.face(lapel, [
        [d * 0.161, 1.205, 0.121],
        [d * 0.073, 1.23, 0.147],
        [0.009 * d, 1.008, 0.18],
        [d * 0.13, 1.146, 0.175],
      ]);
      f.sweep(
        trim,
        [
          [d * 0.147, 1.212, 0.118, 0.007],
          [d * 0.132, 1.146, 0.174, 0.006],
          [d * 0.011, 1.009, 0.184, 0.003],
        ],
        5,
      );
      for (let n = 0; n < 3; n++) {
        const t = n / 2;
        f.rod(trim, d * 0.051, 0.926 + t * 0.126, 0.158 + 0.021 * t, 0.023, 0.017, 0.022, half);
      }
    }
    f.turn(
      cloth,
      0,
      0,
      0,
      [
        [1.179, 0.206],
        [1.224, 0.165],
        [1.252, 0.148],
        [1.294, 0.113],
        [1.285, 0.084],
      ],
      0.852,
      17,
    );
    welt(f, trim, 1.261, 0.143, 0.012, 0.814);
    if (id === 0) {
      // Fire-resistant outer wrap and cross-buckled leather bib.
      f.turn(
        lacquer(0x851e13),
        0,
        0,
        0,
        [
          [1.14, 0.257],
          [1.176, 0.229],
          [1.201, 0.223],
          [1.249, 0.139],
        ],
        0.752,
        16,
      );
      welt(f, gold, 1.139, 0.259, 0.015, 0.76);
      f.box(boot, 0, 0.989, 0.179, 0.203, 0.23, 0.031);
      f.box(saddle, 0, 0.941, 0.196, 0.169, 0.085, 0.023);
      for (const d of sides) f.rock(gold, d * 0.079, 0.952, 0.216, 0.011, 0.011, 0.009);
      f.rod(trim, 0, 1.047, 0.201, 0.073, 0.024, 0.073, half);
      leaf(f, 0xf26427, light, [0, 1.018, 0.216], [0.013, 1.073, 0.216], 0.017);
    } else if (id === 1) {
      // A fitted mantle. Its centre runs behind the satchel instead of
      // filling the whole back with a solid tube.
      const points = Array.from({ length: 17 }, (_, n) => {
        const a = (n - 8) * 0.177;
        return [
          [0.536, 0.267, 0.221],
          [0.669, 0.259, 0.203],
          [0.877, 0.217, 0.148],
          [1.077, 0.229, 0.169],
          [1.189, 0.247, 0.16],
        ].map(([y, w, h], j) => [
          w * sin(a),
          y + 0.013 * cos(6 * a),
          -(h + 0.009 * cos(12 * a)) * cos(a) - 0.014,
        ]);
      });
      for (let n = 0; n < 16; n++) {
        const here = points[n],
          there = points[n + 1];
        for (let j = 0; j < 4; j++)
          f.face(n % 4 ? coat : 0x296448, [here[j], there[j], there[j + 1], here[j + 1]]);
      }
      f.sweep(
        linen,
        points.map((p) => [...p[0], 0.009]),
        5,
      );
      for (const d of sides)
        f.sweep(
          brass,
          points[d < 0 ? 0 : 16].map((p) => [...p, 0.006]),
          5,
        );
      const apron = [
        [1.16, 0.114, 0.197],
        [1.061, 0.112, 0.189],
        [0.914, 0.103, 0.162],
        [0.851, 0.098, 0.164],
        [0.694, 0.134, 0.189],
        [0.568, 0.151, 0.211],
      ];
      for (const d of sides) {
        const edge = apron.map(([y, w, z]) => [w * d, y, z - 0.023]);
        for (let j = 1; j < edge.length; j++) {
          const [ya, , za] = apron[j - 1],
            [yb, , zb] = apron[j];
          f.face(linen, [[0, ya, za], [0, yb, zb], edge[j], edge[j - 1]]);
        }
        f.sweep(
          0xd5a95d,
          edge.map((v) => [...v, 0.007]),
          5,
        );
      }
      f.box(lacquer(0x307051), 0, 1.021, 0.191, 0.023, 0.109, 0.011);
      f.box(lacquer(0x307051), 0, 1.021, 0.191, 0.091, 0.024, 0.012);
    } else if (id === 2) {
      f.turn(
        saddle,
        0,
        0,
        0,
        [
          [0.536, 0.252],
          [0.582, 0.254],
          [0.764, 0.228],
          [0.835, 0.191],
        ],
        0.794,
        17,
      );
      f.box(hide(0x74492d), 0, 1.005, 0.167, 0.247, 0.284, 0.041);
      f.box(boot, 0.009, 0.698, 0.191, 0.161, 0.136, 0.039);
      for (let j = 0; j < 3; j++)
        f.rod(
          j ? pewter : flax,
          -0.036 + j * 0.039,
          0.779,
          0.196,
          0.021,
          0.167,
          0.021,
          0,
          0,
          (j - 1) * 0.115,
        );
      f.box(saddle, 0.009, 0.716, 0.216, 0.157, 0.073, 0.02);
    } else {
      f.sweep(
        linen,
        [
          [-0.078, 1.256, 0.081, 0.031],
          [0, 1.216, 0.168, 0.038],
          [0.067, 1.251, 0.086, 0.029],
        ],
        7,
      );
      f.sweep(
        0xcaa881,
        [
          [0.023, 1.221, 0.169, 0.023],
          [0.055, 1.12, 0.18, 0.032],
          [0.039, 1.039, 0.186, 0.027],
        ],
        6,
      );
      f.box(saddle, -0.049, 0.986, 0.174, 0.153, 0.143, 0.032);
      f.box(belt, -0.053, 1.036, 0.196, 0.148, 0.046, 0.018);
      f.rock(gold, -0.026, 1.021, 0.209, 0.023, 0.022, 0.012);
    }
    serviceBelt(f, id, coat, trim, rank);
    return mount(parent, Art.neighbor.fit(f, skull, true), 0, -Art.neighbor.hip, 0);
  }
  function gauntlet(parent, d, id, paint) {
    const f = new Form(),
      digits = new Form(),
      thumb = new Form();
    // The hand is built around a 46 mm grip aligned with the local Z axis.
    // Four curled fingers pass under it and the thumb opposes them.
    const palm = id === 1 ? hide(0xc49057) : hide(0x533120);
    f.orb(palm, 0.006 * d, 0.027, -0.006, 0.098, 0.069, 0.123, 0.12, 0.035 * d, -d * 0.19);
    f.sweep(
      palm,
      [
        [0, 0.034, -0.071, 0.046],
        [0.008 * d, 0.031, -0.027, 0.049],
        [0.007 * d, 0.024, 0.032, 0.042],
      ],
      9,
    );
    for (let i = 0; i < 4; i++) {
      const z = -0.033 + 0.025 * i,
        r = 0.012 - (i === 0 ? 0.0013 : 0);
      digits.sweep(
        palm,
        [
          [0.011 * d, 0.042, z, r],
          [0.036 * d, 0.033, z + 0.003, r],
          [0.041 * d, 0.009, z + 0.006, r],
          [0.034 * d, -0.02, z + 0.005, r],
          [0.01 * d, -0.03, z + 0.004, r],
          [-0.009 * d, -0.029, z + 0.003, r * 0.85],
        ],
        7,
      );
      digits.rock(saddle, 0.029 * d, 0.035, z, 0.02, 0.017, 0.021);
    }
    thumb.sweep(
      palm,
      [
        [-0.019 * d, 0.027, -0.043, 0.021],
        [-0.034 * d, 0.016, -0.016, 0.018],
        [-0.037 * d, 0.003, 0.022, 0.017],
        [-0.032 * d, -0.005, 0.038, 0.014],
      ],
      7,
    );
    f.beam(paint, [-0.033 * d, 0.05, -0.023], [0.022 * d, 0.053, -0.023], 0.009, 0.006);
    f.rock(gold, 0.023 * d, 0.054, -0.024, 0.013, 0.009, 0.013);
    const glove = mount(parent, f, d * 0.234, 0.795, 0.251);
    const fingers = local(glove, 0.011 * d, 0.042, 0),
      base = local(glove, -0.019 * d, 0.027, -0.043);
    mount(fingers, digits, -0.011 * d, -0.042, 0);
    mount(base, thumb, 0.019 * d, -0.027, 0.043);
    return { glove, fingers, base };
  }
  function arm(parent, d, id, color, trim, skull) {
    const upper = new Form(),
      cuff = new Form(),
      cloth = pelt(color);
    const linenCuff = id === 2 ? 0xa58062 : id === 0 ? 0xe3a96f : linen;
    upper.turn(
      color,
      0,
      0,
      0,
      [
        [-0.304, 0.057],
        [-0.273, 0.073],
        [-0.239, 0.079],
        [-0.184, 0.07],
        [-0.114, 0.082],
        [-0.036, 0.092],
        [0.011, 0.093],
        [0.047, 0.069],
        [0.078, 0.011],
      ],
      1.05,
      14,
    );
    upper.orb(cloth, 0, -0.013, 0, 0.187, 0.189, 0.19);
    welt(upper, trim, -0.085, 0.095, 0.016);
    welt(upper, cloth, -0.221, 0.082, 0.034);
    welt(upper, trim, -0.225, 0.087, 0.014);
    if (id === 0 || id === 2) {
      upper.turn(
        id === 0 ? lacquer(0x672919) : links(0x547079),
        0,
        0,
        0,
        [
          [-0.041, 0.104],
          [-0.011, 0.104],
          [0.029, 0.096],
          [0.065, 0.075],
          [0.086, 0.049],
          [0.09, 0.004],
        ],
        1.02,
        13,
      );
      welt(upper, brass, -0.043, 0.109, 0.015);
    }
    upper.rock(gold, 0.098 * d, -0.01, 0.013, 0.019, 0.037, 0.035);
    cuff.orb(linenCuff, 0, 0.004, 0, 0.145, 0.141, 0.151);
    cuff.turn(
      linenCuff,
      0,
      0,
      0,
      [
        [-0.211, 0.048],
        [-0.134, 0.058],
        [-0.054, 0.071],
        [0.003, 0.068],
        [0.017, 0.053],
      ],
      1.01,
      12,
    );
    for (let i = 0; i < 3; i++)
      cuff.hoop(
        i % 2 ? linenCuff : flax,
        0,
        -0.064 - i * 0.021,
        0,
        0.066 - 0.002 * i,
        0.006,
        half,
        0.041 * d,
        0.096 * d,
        12,
      );
    cuff.turn(
      boot,
      0,
      0,
      0,
      [
        [-0.274, 0.037],
        [-0.248, 0.045],
        [-0.192, 0.053],
        [-0.151, 0.062],
        [-0.144, 0.058],
      ],
      1,
      11,
    );
    welt(cuff, saddle, -0.16, 0.066, 0.024);
    welt(cuff, trim, -0.171, 0.064, 0.011);
    cuff.box(brass, d * 0.062, -0.162, 0, 0.014, 0.029, 0.041);
    const { glove, fingers, base } = gauntlet(parent, d, id, trim);
    return reach(parent, d, skull, upper, cuff, glove, fingers, base);
  }
  function reach(parent, d, skull, upper, cuff, glove, fingers = null, base = null) {
    const { cuts, cut, shoulder: height } = Art.neighbor;
    const [span, , , , ease] = cuts[skull];
    const a = 0.333,
      b = 0.292;
    const elbow = pair(
      mount(parent, cut(upper, ease + 0.031, a / 0.282, ease + 0.067)),
      mount(parent, cut(cuff, 0.802, b / 0.262, 0.822)),
      a,
      b,
      0.653 * d,
      -0.68,
      -0.738,
    );
    const shoulder = V(),
      wrist = V(),
      grip = glove.position.clone();
    return {
      elbow,
      glove,
      shoulder,
      wrist,
      fingers,
      move(matrix, visit) {
        const weight = visit?.side === d ? visit.grasp : 0;
        const release = sin(pi * weight);
        glove.position.copy(grip);
        glove.quaternion.identity();
        if (weight > 0) {
          glove.position.lerp(visit.tool.position, weight);
          glove.position.x += 0.081 * d * release;
          glove.position.y += 0.114 * release;
          glove.quaternion.slerp(visit.tool.quaternion, weight);
        }
        if (fingers) fingers.rotation.z = 0.891 * d * release;
        if (base) base.rotation.z = -0.647 * d * release;
        wrist
          .set(-d * 0.009, 0.036, -0.066)
          .applyQuaternion(glove.quaternion)
          .add(glove.position);
        shoulder.set(span * d, height(skull, true), -0.006).applyMatrix4(matrix);
        elbow.solve(shoulder, wrist);
      },
    };
  }
  // Longitudinal sections from heel to toe. Inside and outside edges
  // follow a different curve. Heel and toe are at the exact two heights
  // used by the contact solver, including during toe-off.
  function last(f, d, armoured, far) {
    const rows = [
      [-0.067, 0.035, -0.012, 0],
      [-0.051, 0.056, 0.032, -0.002],
      [-0.011, 0.062, 0.071, -0.003],
      [0.041, 0.066, 0.039, -0.004],
      [0.081, 0.069, -0.009, -0.004],
      [0.118, 0.073, -0.024, -0.003],
      [0.148, 0.067, -0.029, -0.006],
      [0.177, 0.044, -0.037, -0.013],
      [0.19, 0.017, -0.046, -0.016],
    ];
    const n = far ? 4 : 9;
    const polish = alloy(0x555253);
    const tone = hide(armoured ? 0x251b1b : 0x472d23);
    const point = (k, j, offset = 0) => {
      const [z, width, top, bias] = rows[k];
      const a = pi * (j / n - 0.5);
      return [(width + offset) * Math.sin(a) + d * bias, -0.072 + (top + 0.072 + offset) * Math.cos(a), z];
    };
    const welt = (k, side, y) => {
      const [z, w, , bias] = rows[k];
      return [(w + 0.003) * side + d * bias, y, z];
    };
    for (let k = 1; k < rows.length; k++) {
      for (let j = 1; j <= n; j++) {
        const toe = armoured && k >= 5;
        const color = toe ? (k % 2 ? polish : iron) : k > 5 ? boot : tone;
        f.face(color, [point(k - 1, j - 1), point(k, j - 1), point(k, j), point(k - 1, j)]);
      }
      for (const side of sides) {
        const y = k === 3 ? -0.086 : -0.098;
        const q = [welt(k - 1, side, -0.067), welt(k - 1, side, y), welt(k, side, y), welt(k, side, -0.067)];
        f.face(soot, side > 0 ? q.reverse() : q);
        if (!far) f.beam(saddle, welt(k - 1, side, -0.068), welt(k, side, -0.068), 0.008);
      }
      f.face(soot, [
        welt(k - 1, -1, -0.097),
        welt(k - 1, 1, -0.097),
        welt(k, 1, -0.097),
        welt(k, -1, -0.097),
      ]);
      if (k === 5 || (!far && armoured && k === 6)) {
        const edge = [];
        for (let j = 0; j <= n; j++) edge.push([...point(k, j, 0.002), 0.003]);
        f.sweep(armoured ? brass : belt, edge, 5);
      }
    }
    for (const k of [0, rows.length - 1]) {
      for (let j = 1; j <= n; j++) {
        const face = [point(k, j - 1), point(k, j), [d * rows[k][3], -0.094, rows[k][0]]];
        f.face(boot, k ? face.reverse() : face);
      }
    }
  }
  function greave(f, d, far) {
    const iron = chased(0x393f46);
    const knee = alloy(0x5c6260);
    const facets = far ? 5 : 10;
    const profile = [
      [-0.338, 0.066, 0.067],
      [-0.258, 0.067, 0.073],
      [-0.107, 0.091, 0.1],
      [-0.034, 0.098, 0.106],
      [0.017, 0.101, 0.112],
      [0.058, 0.094, 0.095],
    ];
    const point = (k, t) => {
      const a = t * 2.91 - 1.455;
      const [y, w, r] = profile[k];
      return [w * sin(a), y + (k === 5 ? 0.04 : -0.013) * cos(a) ** 3, r * cos(a) + 0.012 * cos(a) ** 11];
    };
    for (let k = 1; k < profile.length; k++) {
      for (let j = 0; j < facets; j++) {
        const a = j / facets,
          b = (j + 1) / facets;
        f.face(k >= 4 ? knee : iron, [point(k - 1, a), point(k - 1, b), point(k, b), point(k, a)]);
      }
      if (k === 3 || k === 5) {
        const edge = [];
        for (let j = 0; j <= facets; j++) edge.push([...point(k, j / facets), 0.004]);
        f.sweep(brass, edge, 5);
      }
    }
    if (!far) {
      for (const t of [0.127, 0.873]) {
        f.rock(gold, ...point(4, t), 0.017, 0.015, 0.019);
        f.rock(iron, ...point(2, t), 0.012, 0.012, 0.012);
      }
      f.sweep(
        iron,
        [1, 2, 3].map((k) => [...point(k, 0.5), 0.0037]),
        5,
      );
      welt(f, belt, -0.203, 0.082, 0.037, 1.049);
      f.rock(brass, d * 0.079, -0.201, -0.013, 0.027, 0.032, 0.021);
    }
  }
  function oxford(parent, d, armoured) {
    const f = new Form();
    f.turn(
      boot,
      0,
      0,
      0,
      [
        [-0.063, 0.061],
        [-0.052, 0.068],
        [-0.022, 0.066],
        [0.011, 0.057],
        [0.065, 0.066],
        [0.084, 0.059],
      ],
      1.113,
      12,
    );
    last(f, d, armoured, false);
    f.hoop(saddle, 0, 0.024, 0.01, 0.065, 0.009, half, 0.138 * d, -0.126 * d, 12);
    for (let j = 0; j < 3; j++) {
      const y = 0.069 - j * 0.026,
        z = 0.061 + j * 0.009;
      f.beam(belt, [-0.036, y, z], [0.035, y - 0.017, z + 0.003], 0.008);
      f.beam(belt, [0.036, y, z], [-0.035, y - 0.017, z + 0.004], 0.008);
    }
    f.box(brass, 0.067 * d, 0.021, 0.023, 0.015, 0.025, 0.037);
    return mount(parent, Art.neighbor.cut(f, 0.81, 1, 1));
  }
  // Across the square the same soles remain planted. These rings replace
  // the eyelets, leather seams and lace plaits of the close pair.
  function farBoot(parent, thigh, shin, d, pants, armoured) {
    thigh.turn(
      pants,
      0,
      0,
      0,
      [
        [-0.386, 0.074],
        [-0.126, 0.084],
        [-0.048, 0.077],
        [0.022, 0.057],
      ],
      1.031,
      8,
    );
    shin.rock(pants, 0, 0.004, 0.011, 0.176, 0.179, 0.174);
    shin.turn(
      boot,
      0,
      0,
      0,
      [
        [-0.359, 0.063],
        [-0.279, 0.065],
        [-0.126, 0.081],
        [-0.047, 0.09],
        [0.011, 0.082],
      ],
      1.042,
      8,
    );
    shin.rod(saddle, 0, -0.069, 0, 0.184, 0.065, 0.173);
    shin.rod(brass, 0, -0.043, 0, 0.185, 0.01, 0.177);
    shin.box(gold, 0.083 * d, -0.069, 0, 0.023, 0.03, 0.044);
    const foot = new Form();
    last(foot, d, armoured, true);
    foot.box(saddle, 0, 0.025, 0.036, 0.149, 0.029, 0.11, 0.358);
    return mount(parent, Art.neighbor.cut(foot, 0.82, 1, 1));
  }
  function leg(parent, d, far = false, armoured = false) {
    const thigh = new Form(),
      shin = new Form();
    const pants = 0x36303a;
    let shoe;
    if (far) shoe = farBoot(parent, thigh, shin, d, pants, armoured);
    else {
      thigh.turn(
        pants,
        0,
        0,
        0,
        [
          [-0.382, 0.071],
          [-0.327, 0.09],
          [-0.28, 0.081],
          [-0.193, 0.085],
          [-0.112, 0.089],
          [-0.046, 0.075],
          [0.031, 0.061],
        ],
        1.051,
        13,
      );
      welt(thigh, pelt(0x49414c), -0.299, 0.089, 0.031);
      welt(thigh, pelt(0x44383e), -0.267, 0.085, 0.019);
      shin.orb(pants, 0, 0.007, 0.012, 0.169, 0.163, 0.166);
      shin.turn(
        boot,
        0,
        0,
        0,
        [
          [-0.361, 0.063],
          [-0.292, 0.061],
          [-0.251, 0.066],
          [-0.209, 0.078],
          [-0.119, 0.085],
          [-0.046, 0.09],
          [-0.021, 0.08],
        ],
        1.056,
        13,
      );
      welt(shin, saddle, -0.091, 0.094, 0.056, 1.043);
      welt(shin, gold, -0.049, 0.1, 0.012);
      welt(shin, belt, -0.281, 0.071, 0.026, 1.05);
      shin.box(brass, 0.091 * d, -0.073, 0.018, 0.017, 0.034, 0.055);
      shin.box(belt, 0.101 * d, -0.074, 0.018, 0.008, 0.021, 0.034);
      shin.sweep(
        leatherLace,
        [
          [0.029 * d, -0.072, 0.089, 0.009],
          [0.026 * d, -0.195, 0.08, 0.008],
          [0.024 * d, -0.29, 0.063, 0.005],
        ],
        6,
      );
      shoe = oxford(parent, d, armoured);
    }
    if (armoured) greave(shin, d, far);
    const a = 0.432,
      b = 0.423;
    const knee = pair(
      mount(parent, Art.neighbor.cut(thigh, 0.824, a / 0.373, 0.913)),
      mount(parent, Art.neighbor.cut(shin, 0.782, b / 0.378, 0.852)),
      a,
      b,
      d * 0.096,
      0,
      1,
    );
    const hip = V();
    return {
      hip,
      knee,
      shoe,
      target(frame, phase, pace, turn, lean) {
        hip.set(d * 0.088, 0, 0).applyMatrix4(frame);
        const stride = stance(phase, d);
        const roll = stride.pitch * pace;
        // Rotate round whichever edge still touches the pavement. The
        // ankle lifts through the recovery, with a small heel-first landing.
        const lift = max(
          0.098,
          0.098 * cos(roll) + (0.19 * (roll > 0 ? 1 : 0) - 0.067 * (roll < 0 ? 1 : 0)) * sin(roll),
        );
        shoe.position.set(
          d * (0.094 + pace * 0.008) + stride.z * turn * 0.116,
          lift + stride.height * pace,
          0.018 + stride.z * pace + d * 0.069 * (1 - pace),
        );
        shoe.rotation.set(roll, 0.077 * d + turn * 0.096, -0.017 * lean);
        const reachSq =
          (knee.a + knee.b - 0.002) ** 2 - (hip.x - shoe.position.x) ** 2 - (hip.z - shoe.position.z) ** 2;
        return max(0, hip.y - shoe.position.y - sqrt(max(0, reachSq)));
      },
      plant(drop) {
        hip.y -= drop;
        knee.solve(hip, shoe.position);
      },
    };
  }
  function stance(phase, d) {
    const q = phase / tau + (d < 0 ? 0.5 : 0),
      u = q - Math.floor(q);
    const stance = 0.536;
    if (u < stance) {
      const t = u / stance;
      return {
        z: (0.5 - t) * 1.094 * stance,
        height: 0,
        pitch: -0.141 * (1 - ease(min(1, t * 4))) + 0.233 * ease(max(0, (t - 0.72) / 0.28)),
      };
    }
    const t = (u - stance) / (1 - stance);
    return {
      z: (ease(t) - 0.5) * 1.094 * stance,
      height: 0.084 * sin(t * pi) ** 2,
      pitch: 0.233 - 0.374 * ease(t) + 0.28 * sin(t * tau) * sin(t * pi),
    };
  }
  // Named residents retain the same dyes, face, proportions and speech
  // gestures as their conversation portraits. Only the approaching actor
  // receives finger joints and independently planted boots.
  function fingers(f, i, d, palm) {
    const staff = i === 0 && d < 0,
      glass = i === 5 && d > 0;
    const bare = i === 1 || i === 4 || i === 5;
    const skin = bare ? palm : hide(0x4b2c21);
    const seam = bare
      ? complexion(new T.Color(palm.tint ?? palm).lerp(new T.Color(0xefbdac), 0.43).getHex())
      : saddle;
    f.sweep(
      skin,
      [
        [0, -0.217, 0, 0.044],
        [0.001 * d, -0.244, 0.004, 0.047],
        [0.009 * d, -0.271, 0.003, 0.05],
        [0.009 * d, -0.304, 0.003, 0.045],
      ],
      10,
    );
    f.orb(skin, 0.007 * d, -0.291, 0.012, 0.088, 0.102, 0.119);
    for (let n = 0; n < 4; n++) {
      const z = -0.035 + n * 0.028;
      const k = n === 0 ? 0.77 : n === 3 ? 0.89 : 1;
      const curl = staff || glass;
      const p = staff
        ? [
            [0.033 * d, -0.331 + n * 0.026, -0.028, 0.014],
            [0.017 * d, -0.332 + n * 0.026, -0.033, 0.014],
            [-0.021 * d, -0.334 + n * 0.026, -0.026, 0.013],
            [-0.029 * d, -0.335 + n * 0.026, 0.007, 0.012],
            [-0.021 * d, -0.334 + n * 0.026, 0.018, 0.01],
          ]
        : [
            [0.021 * d, -0.289, z, 0.016],
            [0.019 * d, -0.319, z, 0.014],
            [curl ? -0.001 * d : 0.012 * d, -0.326 - 0.022 * k, z + 0.003, 0.014],
            [(curl ? -0.032 : -0.006) * d, -0.333 - 0.027 * k, z + 0.003, 0.012],
            [(curl ? -0.046 : -0.023) * d, (curl ? -0.325 : -0.349) - 0.023 * k, z, 0.009],
          ];
      f.sweep(skin, p, 7);
      const end = p.at(-1);
      f.rock(seam, ...end.slice(0, 3), 0.014, 0.012, 0.012);
      if (!bare) f.rock(i ? brass : pewter, ...p[1].slice(0, 3), 0.022, 0.026, 0.019);
    }
    f.sweep(
      skin,
      [
        [-0.012 * d, -0.261, 0.036, 0.021],
        [-0.031 * d, -0.288, 0.059, 0.019],
        [-0.043 * d, -0.307, 0.057, 0.016],
        [-0.042 * d, -0.319, 0.047, 0.012],
      ],
      8,
    );
    f.rock(seam, -0.049 * d, -0.315, 0.056, 0.017, 0.023, 0.019);
    if (!bare) {
      f.sweep(
        brass,
        [
          [0.046 * d, -0.225, 0.017, 0.006],
          [0.051 * d, -0.268, 0.014, 0.008],
          [0.047 * d, -0.31, 0.011, 0.004],
        ],
        6,
      );
    }
    if (staff) {
      f.rod(brass, 0, -0.924, -0.086, 0.048, 0.068, 0.048, 0.14);
      for (let j = 0; j < 6; j++) {
        const y = 0.504 + j * 0.043;
        f.rod(j % 2 ? brass : leatherLace, 0, y, 0.047 + 0.14 * y, 0.05, 0.029, 0.05, 0.14);
      }
      f.sweep(
        gold,
        [
          [0.004, 0.785, 0.173, 0.008],
          [0, 0.903, 0.196, 0.006],
          [0, 1.052, 0.227, 0.002],
        ],
        5,
      );
      f.beam(gold, [0, 0.769, 0.129], [-0.069, 0.561, -0.081], 0.005);
      f.beam(brass, [-0.069, 0.561, -0.081], [0, 0.619, 0.139], 0.006);
    }
    if (glass) {
      f.hoop(gold, 0, -0.312, 0.378, 0.042, 0.005, 0, 0, 0, 19);
      f.rod(lacquer(0x174e6a), 0, -0.312, 0.38, 0.071, 0.005, 0.071, half);
      f.rock(lit(0xadebed), -0.015, -0.302, 0.384, 0.016, 0.009, 0.004);
      f.sweep(
        leatherLace,
        [
          [0.028, -0.315, 0.186, 0.006],
          [0.048, -0.379, 0.153, 0.005],
          [0.038, -0.417, 0.076, 0.006],
          [0.014, -0.409, 0.004, 0.006],
          [0, -0.339, -0.029, 0.006],
        ],
        6,
      );
    }
  }
  // A split tabard takes its shape from the leading knee and the trailing
  // calf. Weights come from the rest pose once. Rebuild from those same
  // points on every pose, including a paused inspection or a reverse turn.
  // The underlying joints remain the same single batched actor.
  function drape(root, coat, legs) {
    const skirt = [];
    for (const part of root.userData.hitSurface.parts) {
      if (part.joint !== coat) continue;
      const { p, n } = part,
        row = [];
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        if (y >= 1.022 || z < -0.306) continue;
        const fall = clamp((1.022 - y) / 0.482);
        const panel = clamp(z / 0.112, -1, 1);
        const side = clamp(x / 0.117, -1, 1);
        const calf = clamp((0.557 - y) / 0.421);
        const weight = fall * (0.963 - 0.178 * calf);
        row.push(j, y, z, n[j + 1], n[j + 2], panel, side, calf, weight);
      }
      if (row.length) skirt.push({ p, n, row: new Float32Array(row) });
    }
    const frame = new T.Matrix4(),
      v = V();
    const shift = (joint) => v.copy(joint.position).applyMatrix4(frame).z;
    return () => {
      coat.updateMatrix();
      if (coat.parent === root) frame.copy(coat.matrix);
      else {
        coat.parent.updateMatrix();
        frame.multiplyMatrices(coat.parent.matrix, coat.matrix);
      }
      frame.invert();
      const left = shift(legs[0].knee.lower),
        right = shift(legs[1].knee.lower);
      const a = shift(legs[0].shoe),
        b = shift(legs[1].shoe);
      const front = max(0, left, right),
        back = min(0, left, right);
      const toe = max(0, a, b),
        heel = min(0, a, b);
      for (const { p, n, row } of skirt) {
        for (let i = 0; i < row.length; i += 9) {
          const j = row[i],
            panel = row[i + 5],
            side = row[i + 6],
            f = row[i + 7];
          const outer = panel > 0 ? front : back,
            lower = panel > 0 ? toe : heel;
          const leg = ((1 - side) * left + (1 + side) * right) * 0.34;
          const lift = leg + (outer - leg) * abs(panel);
          const move = (lift + (lower - lift) * f) * row[i + 8];
          p[j + 1] = row[i + 1] + 0.51 * move * move;
          p[j + 2] = row[i + 2] + move;
          n[j + 1] = row[i + 3] + row[i + 4] * 1.45 * move;
        }
      }
    };
  }
  function walker(root, i, far = false) {
    const feet = sides.map((d) => leg(root, d, far, i === 0 || i === 3));
    const frame = new T.Matrix4();
    const walk = (hips, phase, strength, pivot = 0) => {
      const pace = strength * (Art.neighbor.stepReach[i] ?? 1);
      const p = phase - half;
      const lean = sin(p) * pace;
      const lift = 0.943 - (0.013 + 0.018 * cos(p * 2)) * pace;
      const side = lean * 0.023;
      frame.makeTranslation(side, lift, 0);
      let drop = 0;
      for (const f of feet) drop = max(drop, f.target(frame, p, pace, sin(pi * pivot), lean));
      for (const f of feet) f.plant(drop);
      hips.position.x = side;
      hips.position.y = lift - drop - Art.neighbor.hip;
    };
    return Object.assign(walk, { legs: feet });
  }
  function resident(person, visitor, calendar) {
    const u = person.userData;
    const exchange = visitor?.portrait && visitor.actor === person;
    const on = !!(visitor && u.study && !exchange);
    if (!on) {
      if (u.approach) u.approach.root.visible = false;
      u.hitSurface.draw.visible = !exchange;
      if (u.clasp) u.clasp.visible = !exchange;
      return u;
    }
    if (!u.approach) {
      const root = Art.neighbor(u.neighbor, undefined, true, true);
      root.scale.set(1, 1, 1);
      u.approach = { root };
      person.add(root);
    }
    retain(person);
    const root = u.approach.root;
    u.hitSurface.draw.visible = false;
    if (u.clasp) u.clasp.visible = false;
    Art.seasonal?.dress(root, calendar);
    root.visible = true;
    root.userData.champion = true;
    return root.userData;
  }
  // A press of J needs three narrow sight lines through the actual
  // architecture. The walking grid is necessarily broader and excludes
  // many display-only fittings. Cut the neighbourhood once per inspection
  // instead of raycasting the whole island for every proposed lens.
  function glass(view, x, z) {
    const { landscape, water, gate, people, machines } = view;
    const square = new T.Box3(V(x - 3.65, 0.62, z - 3.65), V(x + 3.65, 2.118, z + 3.65));
    const bounds = new T.Box3(),
      packs = [];
    function visit(o) {
      if (!o.visible || o === people || o === machines || o === water?.sea || o === gate?.userData.rotor)
        return;
      const mat = o.material;
      if (o.isMesh && mat?.depthWrite && !mat.transparent && !mat.alphaTest && !o.isInstancedMesh) {
        const geom = o.geometry;
        geom.boundingBox || geom.computeBoundingBox();
        if (bounds.copy(geom.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(square)) {
          const matrix = o.matrixWorld.clone().invert();
          bounds.copy(square).applyMatrix4(matrix);
          const idx = geom.index?.array,
            p = geom.attributes.position.array;
          const lo = bounds.min,
            hi = bounds.max;
          const count = idx?.length ?? p.length / 3;
          const triangles = [];
          for (let i = 0; i < count; i += 3) {
            const a = idx ? idx[i] * 3 : i * 3,
              b = idx ? idx[i + 1] * 3 : a + 3,
              c = idx ? idx[i + 2] * 3 : a + 6;
            if (p[a + 1] < lo.y && p[b + 1] < lo.y && p[c + 1] < lo.y) continue;
            if (p[a + 1] > hi.y && p[b + 1] > hi.y && p[c + 1] > hi.y) continue;
            if (p[a] < lo.x && p[b] < lo.x && p[c] < lo.x) continue;
            if (p[a] > hi.x && p[b] > hi.x && p[c] > hi.x) continue;
            if (p[a + 2] < lo.z && p[b + 2] < lo.z && p[c + 2] < lo.z) continue;
            if (p[a + 2] > hi.z && p[b + 2] > hi.z && p[c + 2] > hi.z) continue;
            triangles.push(a, b, c);
          }
          if (triangles.length) packs.push({ p, matrix, triangles });
        }
      }
      for (const child of o.children) visit(child);
    }
    for (const root of [landscape, view.standard]) {
      if (!root || (root === view.standard && root.parent === landscape)) continue;
      root.updateWorldMatrix(true, true);
      visit(root);
    }
    const ray = new T.Ray(),
      hit = V(),
      a = V(),
      b = V(),
      c = V();
    return (eye, target) => {
      const core = 1 - 0.052 / eye.distanceTo(target);
      for (const { p, matrix, triangles } of packs) {
        ray.origin.copy(eye).applyMatrix4(matrix);
        ray.direction.copy(target).applyMatrix4(matrix).sub(ray.origin);
        const length = ray.direction.lengthSq() * core * core;
        for (let i = 0; i < triangles.length; i += 3) {
          a.fromArray(p, triangles[i]);
          b.fromArray(p, triangles[i + 1]);
          c.fromArray(p, triangles[i + 2]);
          if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(ray.origin) < length)
            return false;
        }
      }
      return true;
    };
  }
  // During inspection the near hand leaves its rail, uncurls and closes
  // around the tool on the belt. The other hand never loses the cart. Both
  // the tool and the gloves live in actor space, not in camera coordinates.
  function consultation(parent, id) {
    const device = Art.handcarts.instrument(parent, id);
    if (!device) return null;
    const { tool, tick } = device;
    const lift = V(),
      rotation = new T.Quaternion(),
      tilt = new T.Euler();
    let start = -1,
      retreat = -1,
      lastGrip = 0,
      lastLift = 0,
      angle = 0;
    const range = (x, a, b) => ease(clamp((x - a) / (b - a)));
    return {
      tool,
      side: 1,
      grasp: 0,
      show: 0,
      reset() {
        start = retreat = -1;
        this.grasp = this.show = 0;
      },
      act(time, m, matrix, held, face, steady) {
        if (steady) {
          // The same inspection can be read as a single held pose.
          this.reset();
          if (held) {
            this.side = face < 0 ? -1 : 1;
            this.grasp = this.show = 1;
            angle = face;
          }
        } else if (held) {
          if (start < 0 || time < start) {
            start = time;
            retreat = -1;
            this.side = face < 0 ? -1 : 1;
          }
          angle = face;
          const age = (time - start) % 8.74;
          this.grasp = range(age, 0.132, 0.582) - range(age, 4.19, 4.72);
          this.show = range(age, 0.657, 1.367) - range(age, 3.426, 4.072);
        } else {
          if (start >= 0) {
            lastGrip = this.grasp;
            lastLift = this.show;
            start = -1;
            retreat = time;
          }
          if (retreat >= 0) {
            const elapsed = time - retreat;
            const slot = 0.283 * lastLift;
            this.show = lastLift * (1 - range(elapsed, 0, 0.283));
            this.grasp = lastGrip * (1 - range(elapsed, slot, slot + 0.239));
            if (this.grasp === 0) retreat = -1;
          }
        }
        const d = this.side,
          show = this.show;
        tool.position.set(0.226 * d, 0.987, 0.105).applyMatrix4(matrix);
        tool.quaternion.setFromRotationMatrix(matrix);
        if (show > 0) {
          const wave = sin(time * 2.171);
          lift.set(
            (0.369 + 0.018 * wave) * d,
            1.354 + 0.04 * cos(time * 3.251),
            0.307 + 0.025 * sin(time * 2.91),
          );
          tool.position.lerp(lift, show);
          tool.position.x += 0.068 * d * sin(pi * show);
          tilt.set(
            -0.285 + 0.078 * wave,
            0.885 * angle + 0.073 * sin(time * 3.67),
            d * (0.134 + 0.103 * wave),
            "YXZ",
          );
          tool.quaternion.slerp(rotation.setFromEuler(tilt), show);
        }
        tick(time, m, show);
      },
    };
  }
  function driver(info) {
    const { delivery, skull, palette, index } = info,
      id = delivery.ward;
    const root = new T.Group(),
      pivot = local(root);
    const coat = palette[3],
      trim = alloy(palette[4]);
    const torso = tunic(pivot, id, palette, delivery.level ?? 1, skull);
    const look = portrait(torso, skull, palette, id);
    const arms = sides.map((d) => arm(root, d, id, coat, trim, skull));
    const legs = sides.map((d) => leg(root, d));
    const carriage = Art.handcarts.make(root, delivery, coat);
    const visit = consultation(root, id);
    const chest = new T.Matrix4();
    const u = root.userData;
    u.champion = true;
    const skin = Art.articulate(root, false);
    const cloth = drape(root, torso, legs);
    let shaded = false;
    function paint(time, m, pace, held, bearing, steady) {
      if (held && steady) time = 1.814;
      const phase = m.phase;
      const face = clamp(bearing, -1.155, 1.155);
      const now = time + index * 0.749;
      const lean = sin(phase - 0.127) * pace;
      const lift = cos(phase * 2);
      pivot.position.set(
        0.018 * lean,
        0.943 - (0.013 + 0.018 * lift) * pace + 0.0031 * cos(2.65 * now),
        0.005 * lean,
      );
      pivot.rotation.set(
        0.053 + 0.003 * cos(2.21 * now) + pace * (0.039 + 0.014 * sin(phase * 2)),
        0.171 * face - 0.042 * lean + 0.018 * sin(now * 0.681),
        0.029 * lean,
      );
      pivot.updateMatrix();
      torso.updateMatrix();
      const turn = sin(pi * m.pivot);
      let drop = 0;
      for (const foot of legs) drop = max(drop, foot.target(pivot.matrix, phase, pace, turn, lean));
      pivot.position.y -= drop;
      pivot.updateMatrix();
      chest.multiplyMatrices(pivot.matrix, torso.matrix);
      visit?.act(time, m, chest, held, face, steady);
      const check = (visit?.show || 0) * (0.5 + 0.5 * sin(now * 2.261));
      look(time, phase, pace, held ? 1 - check * 3.71 : abs(face) * 0.38, held, face);
      for (const a of arms) a.move(chest, visit);
      for (const foot of legs) foot.plant(drop);
      cloth();
      carriage.pose(time, m);
      skin();
      if (!shaded) {
        Art.visage.occlude(root);
        shaded = true;
      }
    }
    return { root, paint, arms, legs, carriage, pivot, visit };
  }
  // Only the pedestrian under inspection or the nearest person in front
  // of the street camera is dressed. The far map never allocates a study.
  // Keeping the preceding two avoids a rebuild when turning to a neighbor.
  function focus(people, visitor) {
    const cache = people.userData;
    const idle = () => {
      cache.candidate = null;
      cache.wait = 0;
      return null;
    };
    if (!visitor || visitor.portrait || visitor.station) return idle();
    const southern = visitor.quay?.life === people;
    if (visitor.quay && visitor.z > 25.4 !== southern) return idle();
    const selected = visitor.inspect ?? visitor.visiting;
    if (selected?.parent === people) {
      idle();
      return selected;
    }
    const x = -sin(visitor.yaw || 0),
      z = -cos(visitor.yaw || 0);
    const scale = southern ? 0.709 : 1;
    let nearest = null,
      best = Art.detail === "fine" ? 4.256 : 3.52;
    best *= scale;
    for (const person of people.children) {
      const u = person.userData;
      if (!u.delivery && u.neighbor === undefined) continue;
      const extension = u.delivery ? 0.5885 * scale : 0;
      const dx = person.position.x + sin(person.rotation.y) * extension - visitor.x;
      const dz = person.position.z + cos(person.rotation.y) * extension - visitor.z;
      const distance = Math.hypot(dx, dz),
        front = (x * dx + z * dz) / (distance || 0.1);
      if (front < 0.438 || distance < (u.delivery ? 0.986 * scale : 0.438)) continue;
      if (
        u.neighbor != null &&
        u.neighbor === visitor.last &&
        !visitor.drag &&
        !visitor.pace &&
        front > 0.984 &&
        distance < 2.643
      ) {
        // G aims at the person, never at a delivery crossing their path.
        idle();
        return person;
      }
      const score = distance + 0.67 * (1 - front) - (u.study ? 0.345 : 0);
      if (score < best) {
        best = score;
        nearest = person;
      }
    }
    // Cold construction is restricted to an intentional pause. Walking,
    // sprinting or turning past ten people never builds ten detailed rigs.
    if (!nearest) return idle();
    if (nearest.userData.approach) return nearest;
    if (visitor.drag || visitor.pace > 0.04 || visitor.fresh) return idle();
    if (cache.candidate !== nearest) {
      cache.candidate = nearest;
      cache.wait = visitor.age || 0;
      return null;
    }
    return (visitor.age || 0) - cache.wait > 0.21 ? nearest : null;
  }
  function prune(people) {
    const cache = people.userData;
    if (cache.studies) cache.studies = cache.studies.filter((p) => p.parent === people);
    if (cache.candidate?.parent !== people) cache.candidate = null;
  }
  function retain(person) {
    const cache = person.parent?.userData;
    if (!cache) return;
    const line = (cache.studies ??= []);
    if (line.at(-1) === person) return;
    const n = line.indexOf(person);
    if (n >= 0) line.splice(n, 1);
    line.push(person);
    while (line.length > 3) {
      const oldest = line.shift(),
        u = oldest.userData;
      if (oldest.parent !== person.parent || !u.approach) continue;
      Art.release(u.approach.root);
      u.approach = null;
    }
  }
  function work(person, visitor, time, held, offset) {
    const u = person.userData;
    const on = held || (!!visitor && u.study);
    if (!on) {
      if (u.approach) {
        u.approach.visit?.reset();
        u.approach.root.visible = false;
      }
      u.hitSurface.draw.visible = true;
      u.haul.cart.visible = true;
      return false;
    }
    if (!u.approach) {
      u.approach = driver(u.worker);
      person.add(u.approach.root);
    }
    retain(person);
    const rig = u.approach;
    rig.root.visible = true;
    u.hitSurface.draw.visible = false;
    u.haul.cart.visible = false;
    const glance = held ? offset : 0.21 * sin(time * 0.641 + u.worker.index);
    rig.paint(time, u.haul, held ? 0 : u.haul.pace, held, glance, visitor?.steady);
    return true;
  }
  return { work, focus, walker, resident, fingers, prune, glass, reach, drape };
})();
