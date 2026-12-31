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
  const signed = (a) => a - tau * Math.round(a / tau);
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
    function solve(start, end, direction = pole) {
      axis.subVectors(end, start);
      const len = axis.length();
      if (len < 1e-6) return;
      axis.multiplyScalar(1 / len);
      normal.copy(direction).addScaledVector(axis, -direction.dot(axis)).normalize();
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
  function hat(f, id, p, street = false) {
    const [, , shine] = p;
    if (street && id === 0) {
      for (const d of sides) {
        f.sweep(
          saddle,
          [
            [d * 0.145, 0.064, 0.018, 0.014],
            [d * 0.142, 0.017, 0.023, 0.014],
            [d * 0.13, -0.042, 0.042, 0.012],
            [d * 0.091, -0.123, 0.077, 0.008],
          ],
          4,
        );
      }
      return;
    }
    if (id === 1) {
      // Curve the wire over the temple and behind the ear, from the
      // same hinge as the outermost point of each circular frame.
      for (const d of sides) {
        f.sweep(
          brass,
          [
            [d * 0.0846, 0.013, 0.133, 0.0035],
            [d * 0.096, 0.014, 0.128, 0.0031],
            [d * 0.12, 0.018, 0.078, 0.0028],
            [d * 0.13, 0.014, 0.027, 0.0025],
            [d * 0.122, -0.012, -0.012, 0.0027],
          ],
          street ? 4 : 6,
        );
      }
      if (street) {
        for (const d of sides) f.hoop(brass, 0.049 * d, 0.013, 0.138, 0.036, 0.0036, 0, 0.143 * d, 0, 10);
        f.beam(brass, [-0.015, 0.012, 0.142], [0.015, 0.012, 0.142], 0.006);
        return;
      }
    }
    if (id === 0) {
      // Soft nape and cheek strap beneath the rigid copper rim.
      const arc = [];
      for (let i = 0; i <= 12; i++) {
        const a = -1.39 + i * 0.23167;
        arc.push([0.145 * sin(a), -0.042 - 0.064 * cos(a), -0.158 * cos(a), 0.006]);
        if (!i) continue;
        const l = arc[i - 1],
          r = arc[i];
        f.face(
          saddle,
          [r, l, [l[0], 0.055, l[2]], [r[0], 0.055, r[2]]].map((pt) => pt.slice(0, 3)),
        );
      }
      f.sweep(belt, arc, 5);
      for (const d of sides) {
        f.sweep(
          belt,
          [
            [d * 0.148, 0.061, 0.021, 0.018],
            [d * 0.142, 0.017, 0.023, 0.016],
            [d * 0.131, -0.029, 0.045, 0.01],
            [d * 0.117, -0.071, 0.057, 0.011],
            [d * 0.091, -0.123, 0.077, 0.008],
          ],
          6,
        );
        f.rod(brass, d * 0.155, 0.017, 0.023, 0.042, 0.011, 0.043, 0, 0, half);
        f.rock(gold, d * 0.162, 0.017, 0.023, 0.013, 0.024, 0.024);
      }
    } else if (id === 1) {
      // The hood itself carries the edge braid in this close view.
      for (const d of sides) {
        f.hoop(alloy(0xb69151), d * 0.049, 0.013, 0.138, 0.036, 0.0028, 0, 0.143 * d, 0, 15);
        f.rock(pewter, d * 0.088, 0.013, 0.132, 0.012, 0.009, 0.011);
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
      // Match the tilt of the felt cap. The glass, its bezel and the
      // short reflection on the rim have the same optical axis.
      for (const d of sides) {
        const yaw = 0.207 * d;
        const lens = (mat, profile) =>
          f.turn(mat, d * 0.061, 0.119, 0.159, profile, 1, street ? 10 : 18, half, 0, -yaw);
        lens(boot, [[-0.056, 0.039], [-0.044, 0.052], [-0.017, 0.055], [-0.01, 0.047]]);
        lens(brass, [[-0.019, 0.051], [-0.004, 0.049], [0.006, 0.047], [0.006, 0.039]]);
        lens(lacquer(0x274556), [[0.003, 0.042], [0.007, 0.032], [0.009, 0]]);
        if (!street)
          f.hoop(gold, d * 0.061, 0.119, 0.159, 0.049, 0.0027, 0, yaw, 0, 18);
        const ray = (x, y, r) =>
          [0.063 * d + x * cos(yaw), 0.119 + y, 0.168 - x * sin(yaw), r];
        f.sweep(
          pewter,
          [ray(-0.029, 0.007, 0.0018), ray(-0.02, 0.021, 0.003), ray(-0.008, 0.027, 0.001)],
          5,
        );
        const strap = (k, h) => {
          const a = 0.57 + 0.217 * k,
            x = d * 0.166 * sin(a),
            z = 0.176 * cos(a);
          return [x, 0.101 + 0.128 * x + 0.17 * z + h, z - 0.021];
        };
        const stitching = [];
        for (let k = 0; k < 8; k++) {
          stitching.push([...strap(k, -0.016), 0.0023]);
          if (!k) continue;
          const q = [strap(k - 1, -0.021), strap(k, -0.021), strap(k, 0.021), strap(k - 1, 0.021)];
          f.face(belt, d > 0 ? q : q.reverse(), undefined, [0.61, 0.91, 0.78, 0.6]);
        }
        f.sweep(saddle, stitching, 4);
        f.box(brass, ...strap(2, 0), 0.014, 0.047, 0.022, -0.17, -0.57 * d);
        f.rock(boot, ...strap(3, 0), 0.012, 0.014, 0.016);
      }
      f.beam(brass, [-0.022, 0.121, 0.159], [0.022, 0.121, 0.159], 0.009);
      f.beam(0xd08e49, [0.135, 0.029, -0.089], [0.13, 0.05, 0.079], 0.014);
      f.rock(soot, 0.131, 0.05, 0.082, 0.011, 0.011, 0.019);
    } else {
      // The carter already wears the hoops from the navigator's model.
      f.rock(shine, 0.098, 0.067, 0.07, 0.022, 0.031, 0.017);
    }
  }
  function trail(head, skull, time, phase, pace, look, nod = 0) {
    head.rotation.x = -0.046 + 0.029 * sin(time * 1.189) + 0.029 * sin(phase * 2) * pace + 0.058 * nod;
    head.rotation.y = look * 0.827 + 0.093 * cos(time * 1.321 + skull) - 0.041 * sin(phase) * pace;
    head.rotation.z = -0.047 * look + 0.018 * sin((time + skull * 0.451) * 1.672);
  }
  function portrait(parent, skull, p, id, index) {
    const parts = Art.neighbor.traits(true);
    const face = Art.neighbor.face(skull, p, id ?? -1, parts);
    hat(face, id, p);
    const head = mount(parent, face);
    Art.neighbor.placeHead(head, skull, true);
    const eyes = mount(head, parts.eyes),
      chin = mount(head, parts.chin),
      mouth = mount(head, parts.mouth),
      brows = mount(head, parts.brows);
    const pose = Art.visage.expressions(head, eyes, chin, mouth);
    const rest = head.position.clone(),
      localFrame = new T.Matrix4(),
      target = V();
    return (time, phase, pace, held, look, steady, visit, matrix) => {
      const q = time + skull * 0.451;
      const slit = Art.visage.crewBlink(eyes, skull, time, index, steady && held);
      const nod = held ? 0.5 + 0.5 * sin(2.317 * q) : 0;
      pose(Math.min(1, (1 - slit) / 0.924), sin(time * 1.907 + skull) * cos(q * 0.613), 0.142 * nod);
      brows.position.y = nod * 0.003 - (1 - slit) * 0.003;
      trail(head, skull, time, phase, pace, look, nod);
      head.position.copy(rest);
      if (held) head.rotation.x -= 0.104;
      // Look down before releasing the rail and again when putting the
      // instrument back. Follow its moving end, even on a sloped street.
      if (visit?.study) {
        localFrame.copy(matrix).invert();
        target
          .set(0, 0.041, 0.104)
          .applyQuaternion(visit.tool.quaternion)
          .add(visit.tool.position)
          .applyMatrix4(localFrame)
          .sub(head.position);
        const turn = Math.atan2(target.x, max(0.074, target.z));
        const tilt = Math.atan2(-target.y, Math.hypot(target.x, target.z));
        head.rotation.y += (clamp(turn, -0.975, 0.975) - head.rotation.y) * visit.study;
        head.rotation.x += (clamp(tilt, -0.145, 0.427) - head.rotation.x) * visit.study;
        // The bend starts at the nape, not the middle of the skull.
        const dip = max(0, head.rotation.x);
        head.position.z += (id === 0 ? 0.145 : 0.119) * sin(dip);
        head.position.x += 0.024 * sin(head.rotation.y) * visit.study;
        head.position.y -= 0.052 * (1 - cos(dip));
      }
    };
  }
  function serviceBelt(f, id, trim) {
    welt(f, boot, 0.818, 0.199, 0.083, 0.859, 18);
    welt(f, brass, 0.817, 0.202, 0.014, 0.86, 18);
    welt(f, saddle, 0.878, 0.192, 0.015, 0.87, 18);
    f.box(brass, 0, 0.856, 0.179, 0.103, 0.069, 0.023);
    f.box(belt, 0, 0.856, 0.193, 0.078, 0.044, 0.009);
    f.box(gold, 0, 0.856, 0.201, 0.039, 0.009, 0.011);
    for (const d of sides) {
      for (let i = 0; i < 4; i++)
        f.rock(trim, d * (0.061 + 0.027 * i), 0.85, 0.17 - 0.012 * i, 0.013, 0.014, 0.011);
    }
    // The front straps, badge and grade are sewn by Art.patrol.uniform.
    if (id == null) return;
    // A medicine satchel sits under the strap clear of the driver's wrists.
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
      f.hoop(brass, 0.256, 0.668, -0.065, 0.069, 0.009, 0, half, 0, 15);
      f.sweep(
        saddle,
        [
          [0.255, 0.732, -0.066, 0.021],
          [0.227, 0.777, -0.067, 0.019],
          [0.176, 0.844, -0.069, 0.018],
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
      f.rod(lacquer(0x436877), -0.222, 0.705, -0.058, 0.065, 0.137, 0.066);
      f.rod(gold, -0.222, 0.767, -0.058, 0.046, 0.036, 0.046);
      f.rod(linen, -0.222, 0.705, -0.058, 0.069, 0.036, 0.07);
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
      cloth,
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
      ],
      0.757,
      18,
    );
    if (id !== 2) {
      welt(f, cloth, y + 0.019, 0.256, 0.045, 0.762, 18);
      welt(f, trim, y + 0.053, 0.251, 0.011, 0.767);
    }
    Art.patrol.throat(f, skin, id, true);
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
      // The lapels and straps share the low-detail cut.
      for (let n = 0; n < 3; n++) {
        const t = n / 2;
        f.rod(trim, d * 0.051, 0.926 + t * 0.126, 0.158 + 0.021 * t, 0.023, 0.017, 0.022, half);
      }
    }
    Art.patrol.tailoring(f, id, cloth, trim, true);
    if (id === 1) {
      // The medicine crew alone wears a long cape.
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
      // The apron is fitted over the shared mantle.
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
      // Brass punches and chisel pocket below the broad belt.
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
    }
    Art.patrol.uniform(f, id, rank, true);
    serviceBelt(f, id, trim);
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
    const linenCuff = pelt(id === 2 ? 0xa58062 : id === 0 ? 0xca9d6d : linen);
    upper.turn(
      cloth,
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
    cuff.orb(cloth, 0, 0.004, 0, 0.15, 0.141, 0.151);
    cuff.turn(
      linenCuff,
      0,
      0,
      0,
      [
        [-0.211, 0.048],
        [-0.134, 0.058],
        [-0.054, 0.071],
        [-0.041, 0.075],
        [-0.037, 0.054],
      ],
      1.01,
      12,
    );
    for (let i = 0; i < 3; i++)
      welt(cuff, i % 2 ? linenCuff : flax, -0.073 - i * 0.021, 0.074 - 0.003 * i, 0.013, 1.01, 12);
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
      0.652 * d,
      -0.853,
      -0.773,
    );
    const shoulder = V(),
      wrist = V(),
      guide = V(),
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
          glove.position.x += 0.029 * d * release;
          glove.position.y += 0.135 * release;
          glove.quaternion.slerp(visit.tool.quaternion, weight);
        }
        if (fingers) fingers.rotation.z = 0.891 * d * release;
        if (base) base.rotation.z = -0.647 * d * release;
        wrist
          .set(d * 0.014, 0.043, -0.063)
          .applyQuaternion(glove.quaternion)
          .add(glove.position);
        shoulder.set(span * d, height(skull, true), -0.006).applyMatrix4(matrix);
        // Swing the elbow out while reaching across the body, then
        // bring it back alongside the ribs for an ordinary push.
        const open = weight ? weight * (1 - visit.show) : 0;
        elbow.solve(shoulder, wrist, open ? guide.set((0.652 + 0.185 * open) * d, -0.853, -0.773 + 0.292 * open) : undefined);
      },
    };
  }
  // Longitudinal sections from heel to toe. Inside and outside edges
  // follow a different curve. Heel and toe are at the exact two heights
  // used by the contact solver, including during toe-off.
  const sections = [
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
  function last(f, d, armoured, far) {
    const rows = sections;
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
    const knee = alloy(0x4b5355);
    const facets = far ? 5 : 10;
    const profile = [
      [-0.338, 0.072, 0.076],
      [-0.258, 0.078, 0.085],
      [-0.107, 0.096, 0.103],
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
      for (const x of [0.316, 0.684]) {
        f.sweep(
          alloy(0x52626b),
          [
            [...point(0, x), 0.0014],
            [...point(1, x), 0.0027],
            [...point(2, x), 0.0033],
            [...point(3, x), 0.0012],
          ],
          4,
        );
      }
      welt(f, belt, -0.203, 0.08, 0.032, 1.049);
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
  function farBoot(parent, thigh, shin, d, pants, armoured, worker) {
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
    if (worker) {
      // Match the asymmetric eight-sided calf. A round strap cuts behind
      // the front facet of the boot at the end of every step.
      welt(shin, saddle, -0.101, 0.095, 0.065, 1.042, 8);
      welt(shin, brass, -0.052, 0.099, 0.014, 1.042, 8);
    } else {
      shin.rod(saddle, 0, -0.069, 0, 0.184, 0.065, 0.173);
      shin.rod(brass, 0, -0.043, 0, 0.185, 0.01, 0.177);
    }
    shin.box(gold, 0.083 * d, -0.069, 0, 0.023, 0.03, 0.044);
    const foot = new Form();
    last(foot, d, armoured, true);
    if (worker) {
      foot.turn(
        saddle,
        0,
        0.009,
        0.007,
        [
          [0, 0.066],
          [0.005, 0.073],
          [0.024, 0.073],
          [0.032, 0.065],
        ],
        1.128,
        8,
        0.18,
      );
      foot.box(brass, 0.071 * d, 0.024, 0.011, 0.011, 0.021, 0.03);
    } else foot.box(saddle, 0, 0.025, 0.036, 0.149, 0.029, 0.11, 0.358);
    return mount(parent, Art.neighbor.cut(foot, 0.82, 1, 1));
  }
  // The leading and trailing boots settle at different angles. Leave the
  // pivot at the ankle so that a weight transfer moves neither sole.
  const station = [
    [0.132, -0.116, 0.326, 0.148],
    [0.093, 0.079, 0.161, 0.293],
    [0.102, -0.081, 0.273, 0.107],
    [0.125, 0.112, 0.107, 0.389],
    [0.112, -0.069, 0.258, 0.122],
    [0.099, 0.087, 0.183, 0.267],
  ];
  function leg(parent, d, far = false, armoured = false, worker = false) {
    const thigh = new Form(),
      shin = new Form();
    const pants = 0x36303a;
    let shoe;
    if (far) shoe = farBoot(parent, thigh, shin, d, pants, armoured, worker);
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
      welt(shin, armoured ? belt : brass, -0.049, 0.098, 0.011);
      welt(shin, belt, -0.281, 0.071, 0.026, 1.05);
      shin.box(brass, 0.091 * d, -0.073, 0.018, 0.017, 0.034, 0.055);
      shin.box(belt, 0.101 * d, -0.074, 0.018, 0.008, 0.021, 0.034);
      if (!armoured)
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
      target(frame, phase, pace, turn, lean, foot = null, rest = 0, pad = null, step = null) {
        hip.set(d * 0.088, 0, 0).applyMatrix4(frame);
        const stride = step || stance(phase, d);
        const roll = step ? step.pitch : stride.pitch * pace;
        // Rotate round whichever edge still touches the pavement. The
        // ankle lifts through the recovery, with a small heel-first landing.
        const lift = max(
          0.098,
          0.098 * cos(roll) + (0.19 * (roll > 0 ? 1 : 0) - 0.067 * (roll < 0 ? 1 : 0)) * sin(roll),
        );
        if (step) {
          const rock = 0.098 * sin(roll) + (roll > 0 ? 0.19 : -0.067) * (1 - cos(roll));
          shoe.position.set(step.x + rock * sin(step.yaw), lift + step.height, step.z + rock * cos(step.yaw));
          shoe.rotation.set(roll, step.yaw, -0.017 * lean, "YXZ");
        } else {
          shoe.position.set(
            d * (0.094 + pace * 0.008 + (foot ? (foot[0] - 0.094) * rest : 0)) + stride.z * turn * 0.116,
            lift + stride.height * pace,
            0.018 + stride.z * pace + d * (0.069 * (1 - pace) + (foot ? (foot[1] - 0.069) * rest : 0)),
          );
          const splay = foot ? rest * (foot[d < 0 ? 2 : 3] - 0.077) : 0;
          shoe.rotation.set(roll, (0.077 + splay) * d + turn * 0.096, -0.017 * lean);
        }
        pad?.land(shoe, roll, d, sections);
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
  function grasp(f, ink, seam, bare) {
    // In pattern space +Z runs along the spindle and the radius at
    // the grip is 19 mm. Wrap every fingertip underneath it. Keep the
    // knuckle seam on the outside and overlap the thumb at the top.
    f.sweep(
      ink,
      [
        [0, -0.215, 0, 0.041],
        [0, -0.243, 0.004, 0.047],
        [-0.01, -0.278, 0.009, 0.039],
      ],
      10,
    );
    f.orb(ink, -0.009, -0.281, 0.007, 0.084, 0.069, 0.117);
    for (let j = 0; j < 4; j++) {
      const z = 0.037 - 0.025 * j;
      const end = j === 3 ? 0.011 : 0.022;
      const finger = [
        [-0.025, -0.281, z, 0.017],
        [-0.038, -0.309, z, 0.015],
        [-0.032, -0.337, z, 0.013],
        [-0.014, -0.357, z, 0.012],
        [end, -0.356, z, 0.011],
        [end + 0.015, -0.343, z, 0.009],
      ];
      f.sweep(ink, finger, 7);
      f.rock(seam, end + 0.019, -0.348, z, 0.011, 0.011, 0.013);
      if (!bare) f.rock(pewter, -0.043, -0.309, z, 0.021, 0.023, 0.019);
    }
    f.sweep(
      ink,
      [
        [0.011, -0.264, 0.028, 0.019],
        [0.033, -0.293, 0.049, 0.021],
        [0.045, -0.327, 0.043, 0.017],
        [0.038, -0.345, 0.022, 0.014],
      ],
      8,
    );
    f.rock(seam, 0.05, -0.344, 0.024, 0.013, 0.012, 0.018);
  }
  function fingers(f, i, d, palm, trade = false) {
    const glass = i === 5 && d > 0;
    const bare = i === 1 || i === 4 || i === 5;
    const skin = bare ? palm : hide(0x4b2c21);
    const seam = bare
      ? complexion(new T.Color(palm.tint ?? palm).lerp(new T.Color(0xefbdac), 0.43).getHex())
      : saddle;
    if (trade) return grasp(f, skin, seam, bare);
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
      // The navigator's fingers close around the telescope tube.
      const p = [
        [0.021 * d, -0.289, z, 0.016],
        [0.019 * d, -0.319, z, 0.014],
        [(glass ? -0.001 : 0.012) * d, -0.326 - 0.022 * k, z + 0.003, 0.014],
        [(glass ? -0.032 : -0.006) * d, -0.333 - 0.027 * k, z + 0.003, 0.012],
        [(glass ? -0.046 : -0.023) * d, (glass ? -0.325 : -0.349) - 0.023 * k, z, 0.009],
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
    // The curved lens sits just past the knuckles.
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
  // A visitor can stop an elliptical walk in the middle of either
  // stride. Pivot on the supporting boot, sweep the free foot round it
  // and ease back to this resident's familiar stance when both settle.
  function passStep(person, gait, phase, k, pace, foot, rest) {
    const d = sides[k], step = gait.feet[k];
    const stride = stance(phase, d);
    const yaw = person.rotation.y, c = cos(yaw), s = sin(yaw);
    const { scale, position } = person;
    const side = gait.speed ? sin(gait.bearing) : 0;
    const ahead = gait.speed ? cos(gait.bearing) : 0;
    const pivot = clamp(gait.spin * stride.z / 1.094, -0.71, 0.71) * min(1, gait.turn * 5);
    const width = d * (0.094 + (foot[0] - 0.094) * rest +
      (0.008 + 0.258 * abs(side)) * gait.advance + 0.062 * gait.turn);
    const bias = 0.018 + d * (0.069 * (1 - pace) + (foot[1] - 0.069) * rest) * (1 - gait.turn);
    let x = width * cos(pivot) + bias * sin(pivot) + side * stride.z * gait.advance;
    let z = bias * cos(pivot) - width * sin(pivot) + ahead * stride.z * gait.advance;
    let angle = pivot + d * (0.077 + (foot[2 + k] - 0.077) * rest);
    // Transfer the contact in world space before solving the legs. The
    // boot can advance quickly in the air, but can only shuffle a little
    // as the walker settles. A cut or a clock jump invalidates both pins.
    if (gait.active && step.pinX != null) {
      const dx = step.pinX - position.x, dz = step.pinZ - position.z;
      const px = (dx * c - dz * s) / scale.x, pz = (dz * c + dx * s) / scale.z;
      const lift = clamp(stride.height * max(pace, 0.55 * gait.turn) / 0.016);
      const still = 1 - ease(clamp((gait.speed + gait.turn) * 4));
      const span = sqrt((x - px) ** 2 + (z - pz) ** 2);
      const keep = span ? max(0, 1 - (5.82 * lift + 0.33 * still) * gait.dt / span) : 0;
      x += (px - x) * keep;
      z += (pz - z) * keep;
      angle += signed(step.pinYaw - yaw - angle) * max(0, 1 - lift - still);
    }
    step.x = d * clamp(x * d, 0.088, 0.29);
    step.z = clamp(z, -0.312, 0.328);
    step.yaw = d * clamp(d * angle, -0.12, 0.532);
    step.height = stride.height * max(pace, 0.53 * gait.turn);
    step.pitch = stride.pitch * pace * (0.31 + 0.69 * ahead);
    step.pinX = position.x + c * step.x * scale.x + s * step.z * scale.z;
    step.pinZ = position.z - s * step.x * scale.x + c * step.z * scale.z;
    step.pinYaw = yaw + step.yaw;
    return step;
  }
  function walker(root, i, far = false) {
    const feet = sides.map((d) => leg(root, d, far, i === 0 || i === 3));
    const frame = new T.Matrix4();
    const walk = (hips, phase, strength, pivot = 0, balance = 0) => {
      const pace = strength * (Art.neighbor.stepReach[i] ?? 1);
      const p = phase - half;
      const lean = sin(p) * pace;
      const lift = 0.943 - (0.013 + 0.018 * cos(p * 2)) * pace;
      const rest = balance ? (1 - strength) ** 2 : 0;
      const side = lean * 0.023 + balance * rest;
      frame.makeTranslation(side, lift, 0);
      const pad = root.userData.footing ?? root.parent?.userData.footing;
      let drop = 0;
      for (let k = 0; k < feet.length; k++) {
        const step = pad?.gait && passStep(root.userData.footing ? root : root.parent, pad.gait, p, k, pace, station[i], rest);
        drop = max(drop, feet[k].target(frame, p, pace, sin(pi * pivot), lean, station[i], rest, pad, step));
      }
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
      if (u.approach) u.approach.root.visible = !!exchange && u.approach.root === visitor.portrait;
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
  function outside(p, a, b, c, lo, hi) {
    return (
      (p[a + 1] < lo.y && p[b + 1] < lo.y && p[c + 1] < lo.y) ||
      (p[a + 1] > hi.y && p[b + 1] > hi.y && p[c + 1] > hi.y) ||
      (p[a] < lo.x && p[b] < lo.x && p[c] < lo.x) ||
      (p[a] > hi.x && p[b] > hi.x && p[c] > hi.x) ||
      (p[a + 2] < lo.z && p[b + 2] < lo.z && p[c + 2] < lo.z) ||
      (p[a + 2] > hi.z && p[b + 2] > hi.z && p[c + 2] > hi.z)
    );
  }
  // You can see a driver's face over a flower bed while a wheel is
  // inside it. Check solid fittings against the tilted bed and tyres
  // once per proposed stop, never on a movement or drawing frame.
  const carriage = [
    new T.Box3(V(-0.383, 0.357, 0.699), V(0.383, 0.659, 1.768)),
    new T.Box3(V(-0.493, 0.209, 0.958), V(-0.372, 0.504, 1.552)),
    new T.Box3(V(0.372, 0.209, 0.958), V(0.493, 0.504, 1.552)),
    new T.Box3(V(-0.189, 0.249, -0.145), V(0.189, 1.423, 0.172)),
  ];
  const clearance = carriage.reduce((box, part) => box.union(part), new T.Box3());
  function occupied(packs, person) {
    const inverse = person.matrixWorld.clone().invert(),
      m = new T.Matrix4(),
      tri = new T.Triangle(),
      test = new T.Box3();
    for (const { p, matrix, world, triangles } of packs) {
      test.copy(clearance).applyMatrix4(m.multiplyMatrices(matrix, person.matrixWorld));
      m.multiplyMatrices(inverse, world);
      for (let i = 0; i < triangles.length; i += 3) {
        const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
        if (outside(p, a, b, c, test.min, test.max)) continue;
        tri.a.fromArray(p, a).applyMatrix4(m);
        tri.b.fromArray(p, b).applyMatrix4(m);
        tri.c.fromArray(p, c).applyMatrix4(m);
        for (const part of carriage) if (part.intersectsTriangle(tri)) return true;
      }
    }
    return false;
  }
  // A press of J needs three narrow sight lines through the actual
  // architecture. The walking grid is necessarily broader and excludes
  // many display-only fittings. Cut the neighbourhood once per inspection
  // instead of raycasting the whole island for every proposed lens.
  function glass(view, x, z, person = null) {
    const { landscape, water, gate, people, machines } = view;
    const square = new T.Box3(V(x - 3.65, person ? 0.174 : 0.62, z - 3.65), V(x + 3.65, 2.118, z + 3.65));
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
            if (outside(p, a, b, c, lo, hi)) continue;
            triangles.push(a, b, c);
          }
          if (triangles.length) packs.push({ p, matrix, triangles, world: o.matrixWorld });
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
    const open = (eye, target) => {
      const core = 1 - 0.052 / eye.distanceTo(target);
      for (const { p, matrix, triangles } of packs) {
        ray.origin.copy(eye).applyMatrix4(matrix);
        ray.direction.copy(target).applyMatrix4(matrix);
        bounds.makeEmpty().expandByPoint(ray.origin).expandByPoint(ray.direction);
        ray.direction.sub(ray.origin);
        const length = ray.direction.lengthSq() * core * core;
        for (let i = 0; i < triangles.length; i += 3) {
          const ia = triangles[i], ib = triangles[i + 1], ic = triangles[i + 2];
          if (outside(p, ia, ib, ic, bounds.min, bounds.max)) continue;
          a.fromArray(p, ia);
          b.fromArray(p, ib);
          c.fromArray(p, ic);
          if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(ray.origin) < length)
            return false;
        }
      }
      return true;
    };
    open.blocked = !!person && occupied(packs, person);
    return open;
  }
  // Two padded jaws on the rigid shafts, independent of the sprung deck.
  // Both drivers' hands can reach the same instrument. The distant rig
  // has a simple silhouette in this socket instead of the working model.
  const dock = V(0, 1.094, 0.434);
  function cradle(parent, id, far) {
    const f = new Form();
    for (const d of sides) {
      f.beam(iron, [d * 0.234, -0.387, 0], [d * 0.017, -0.091, 0.016], 0.031, 0.042);
      const z = d * 0.071;
      f.box(boot, 0, -0.067, z, 0.041, 0.089, 0.021);
      if (far) continue;
      f.rod(brass, 0.208 * d, -0.349, 0.002, 0.029, 0.059, 0.029, half);
      f.rod(gold, 0.208 * d, -0.349, -0.027, 0.015, 0.008, 0.015, half);
      if (d < 0) {
        // The short rear seat leaves room for the heel of either glove.
        f.rod(brass, 0, -0.038, z, 0.027, 0.056, 0.027, 0, 0, half);
      } else f.sweep(
        brass,
        [
          [-0.034, 0.006, z, 0.01],
          [-0.029, -0.016, z, 0.009],
          [-0.019, -0.029, z, 0.011],
          [0, -0.034, z, 0.013],
          [0.019, -0.029, z, 0.011],
          [0.029, -0.016, z, 0.009],
          [0.034, 0.006, z, 0.01],
        ],
        7,
      );
      f.box(gold, 0, -0.074, d * 0.083, 0.046, 0.015, 0.006);
      f.box(iron, 0.031 * d, -0.107, 0.019, 0.054, 0.041, 0.051);
      f.rock(brass, 0.038 * d, -0.103, -0.009, 0.011, 0.011, 0.007);
    }
    f.box(iron, 0, -0.099, 0, 0.058, 0.032, 0.164);
    if (far) {
      f.box(belt, 0, 0, 0, 0.042, 0.045, 0.16);
      if (id === 0) f.rod(gold, 0, 0.063, 0.089, 0.139, 0.045, 0.139, half);
      else if (id === 1) f.rod(lacquer(0x226b5c), 0, 0.015, 0.125, 0.099, 0.139, 0.099);
      else f.box(brass, 0, 0.047, 0.106, 0.073, 0.129, 0.032);
    }
    mount(parent, f, 0, dock.y, dock.z);
  }
  // Release the rail, uncurl the fingers and close them on the stem.
  // Lift out of both jaws before turning to display the instrument.
  function consultation(parent, id) {
    const device = Art.handcarts.instrument(parent, id);
    if (!device) return null;
    cradle(parent, id, false);
    const { tool, tick } = device;
    const lift = V(),
      rotation = new T.Quaternion(),
      tilt = new T.Euler();
    let start = -1,
      retreat = -1,
      lastGrip = 0,
      lastLift = 0,
      lastStudy = 0,
      angle = 0;
    const range = (x, a, b) => ease(clamp((x - a) / (b - a)));
    return {
      tool,
      side: 1,
      grasp: 0,
      show: 0,
      study: 0,
      reset() {
        start = retreat = -1;
        this.grasp = this.show = this.study = 0;
      },
      act(time, m, held, face, steady) {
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
          this.study =
            range(age, 0, 0.423) - range(age, 0.784, 1.525) +
            range(age, 3.242, 3.963) - range(age, 4.252, 4.918);
        } else {
          if (start >= 0) {
            lastGrip = this.grasp;
            lastLift = this.show;
            lastStudy = this.study;
            start = -1;
            retreat = time;
          }
          if (retreat >= 0) {
            const elapsed = time - retreat;
            const slot = 0.283 * lastLift;
            this.show = lastLift * (1 - range(elapsed, 0, 0.283));
            this.grasp = lastGrip * (1 - range(elapsed, slot, slot + 0.239));
            this.study = lastStudy * (1 - range(elapsed, 0, 0.264));
            if (this.grasp === 0 && this.study === 0) retreat = -1;
          }
        }
        const d = this.side,
          show = this.show;
        tool.position.copy(dock);
        tool.quaternion.identity();
        if (show > 0) {
          const wave = sin(time * 2.171);
          lift.set(
            (0.369 + 0.018 * wave) * d,
            1.354 + 0.04 * cos(time * 3.251),
            0.307 + 0.025 * sin(time * 2.91),
          );
          const turn = range(show, 0.111, 1);
          tool.position.lerp(lift, turn);
          tool.position.y = dock.y + show * (lift.y - dock.y) + 0.055 * sin(pi * show);
          tilt.set(
            -0.285 + 0.078 * wave,
            0.885 * angle + 0.073 * sin(time * 3.67),
            d * (0.134 + 0.103 * wave),
            "YXZ",
          );
          tool.quaternion.slerp(rotation.setFromEuler(tilt), turn);
        }
        tick(time, m, show);
      },
    };
  }
  // Use the same hip, knees and stance from above the city and on foot.
  // The shafts follow the axle, but the driver's weight stays over the
  // boots. Rock forward to push up a step, brace to check a descent.
  // The driver walks a different arc from the axle. At the end of the
  // lane the axle turns almost in place while the driver takes several
  // steps sideways and back. Measure that actual arc once, in the same
  // clock as the delivery. Both levels of detail share the result.
  const tracks = new WeakMap();
  function itinerary(m, size) {
    const west = m.kerb?.(-1), east = m.kerb?.(1);
    let cache = tracks.get(m);
    if (!cache) tracks.set(m, (cache = []));
    // Keep at most one previous approach (e.g. undoing a quay edit).
    // No reference to the former street or its masonry survives here.
    for (let i = 0; i < cache.length; i++) {
      const item = cache[i];
      if (item.size === size && item.west === west && item.east === east) {
        if (i) cache.reverse();
        return item.runs;
      }
    }
    const runs = [];
    m.sections((start, end, sample) => {
      if (end - start >= 0.001) runs.push({ start, end, sample });
    });
    if (cache.length === 2) cache.pop();
    cache.unshift({ size, west, east, runs });
    return runs;
  }
  // A distant crew can spend its whole trip out of view. Build only
  // the leg it is actually walking, never every return trip at spawn.
  function footprints(m, size, run) {
    const { start, end, sample } = run, duration = end - start;
    const n = max(8, Math.ceil(duration * max(10, m.speed * 5 / size)));
    const lengths = new Float64Array(n + 1), probe = {};
    let x, z;
    for (let j = 0; j <= n; j++) {
      sample(start + duration * j / n, probe);
      if (j) {
        const dx = probe.x - x, dz = probe.z - z;
        const along = dx * probe.sin + dz * probe.cos;
        const across = dx * probe.cos - dz * probe.sin;
        lengths[j] = lengths[j - 1] + Math.hypot(along, across * 1.68) / size;
      }
      x = probe.x;
      z = probe.z;
    }
    const count = max(2, Math.round(lengths[n] / 0.53));
    const marks = [];
    let j = 1;
    for (let i = 0; i <= count; i++) {
      const span = lengths[n] * i / count;
      while (j < n && lengths[j] < span) j++;
      const fraction = (span - lengths[j - 1]) / max(1e-9, lengths[j] - lengths[j - 1]);
      const at = i === count ? end : start + (duration * (j - 1 + fraction)) / n;
      sample(at, probe);
      marks.push({ at, x: probe.x, z: probe.z, sin: probe.sin, cos: probe.cos, yaw: Math.atan2(probe.sin, probe.cos) });
    }
    let lead = 1;
    for (let i = 1; i < count; i++) {
      const p = marks[i], a = marks[i - 1], b = marks[i + 1];
      const dx = (b.x - a.x) / (2 * size), dz = (b.z - a.z) / (2 * size);
      const lateral = dx * p.cos - dz * p.sin;
      if (i === 1) lead = lateral < 0 ? -1 : 1;
      const d = i % 2 ? lead : -lead;
      const side = (0.109 + 0.339 * abs(lateral)) * d;
      p.forward = clamp(2 * (dx * p.sin + dz * p.cos), -1, 1);
      p.side = clamp(2.7 * lateral, -1, 1);
      p.soleX = p.x + size * (p.cos * side + p.sin * 0.018);
      p.soleZ = p.z + size * (p.cos * 0.018 - p.sin * side);
      p.splay = d * 0.077;
    }
    run.lead = lead;
    run.count = count;
    run.marks = marks;
  }
  // A supporting boot stays on its stone. Only the free boot interpolates
  // between prints. At a station both feet settle into the driver's own
  // idle stance, so a clock seek or a change of camera has no history.
  function carrySteps(m, stance, steps) {
    const carrier = m.cart?.parent;
    if (!carrier || !m.sections) return false;
    const size = carrier.scale.z;
    const tick = m.tick;
    let run;
    for (const interval of itinerary(m, size)) {
      if (tick >= interval.start && tick < interval.end) {
        run = interval;
        break;
      }
    }
    if (!run) return false;
    if (!run.marks) footprints(m, size, run);
    const { marks, count, lead } = run;
    let lo = 0, hi = count;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (marks[mid].at > tick) hi = mid;
      else lo = mid;
    }
    const phase = lo + (tick - marks[lo].at) / (marks[hi].at - marks[lo].at);
    steps.phase = (phase + 0.5 + (lead > 0 ? 1 : 0)) * pi;
    steps.bank = (marks[lo].side || 0) * (hi - phase) + (marks[hi].side || 0) * (phase - lo);
    steps.forward = (marks[lo].forward || 0) * (hi - phase) + (marks[hi].forward || 0) * (phase - lo);
    const yaw = carrier.rotation.y, c = cos(yaw), s = sin(yaw);
    for (let k = 0; k < 2; k++) {
      const d = sides[k], offset = d === lead ? 1 : 0;
      const i = 2 * Math.floor((phase - offset) / 2) + offset;
      const a = marks[max(0, i)], b = marks[min(count, i + 2)];
      const rise = max(0, i + 0.536), fall = min(count, i + 1.464);
      const t = clamp((phase - rise) / (fall - rise));
      const u = ease(t), v = 1 - u, lift = sin(pi * t) ** 2;
      const side = d * stance[0], front = 0.018 + d * stance[1];
      const ax = a.soleX ?? a.x + size * (a.cos * side + a.sin * front);
      const az = a.soleZ ?? a.z + size * (a.cos * front - a.sin * side);
      const bx = b.soleX ?? b.x + size * (b.cos * side + b.sin * front);
      const bz = b.soleZ ?? b.z + size * (b.cos * front - b.sin * side);
      const dx = (ax * v + bx * u - carrier.position.x) / size;
      const dz = (az * v + bz * u - carrier.position.z) / size;
      const step = steps.feet[k];
      // An inside foot rolls out rather than crossing the planted ankle.
      // Limit a long outside lunge as a driver backs around the shafts.
      const lateral = clamp(d * (c * dx - s * dz), 0.087, 0.346);
      const long = s * dx + c * dz;
      const reach = min(1, 0.338 / sqrt((lateral - 0.088) ** 2 + long * long));
      step.x = d * (0.088 + reach * (lateral - 0.088));
      step.z = reach * long;
      const toe = a.splay ?? d * stance[k + 2], heel = b.splay ?? d * stance[k + 2];
      const swivel = 0.08 + 0.465 * clamp((lateral - 0.092) / 0.171);
      step.yaw = clamp(signed(a.yaw - yaw + signed(b.yaw - a.yaw) * u) + toe * v + heel * u, -swivel, swivel);
      step.height = (0.084 - 0.024 * abs(steps.bank)) * lift * (1.36 - 0.36 * lift) * min(1, (fall - rise) * 1.28);
      const push = ease(clamp((phase - rise + 0.279) / 0.279));
      const land = ease(clamp((fall + 0.26 - phase) / 0.26));
      step.pitch = (a.forward || 0) * 0.206 * push * v - (b.forward || 0) * 0.133 * land * u +
        0.203 * lift * sin(t * tau);
    }
    return true;
  }
  function teamster(root, skull, index, far = false, id = null) {
    if (far && id != null) cradle(root, id, true);
    const legs = sides.map((d) => leg(root, d, far, false, true));
    const side = index % 2 ? -1 : 1;
    const stance = [0.119, 0.102 * side, side > 0 ? 0.161 : 0.089, side > 0 ? 0.083 : 0.178];
    const width = Art.neighbor.cuts[skull][0],
      shoulder = Art.neighbor.shoulder(skull, true) - Art.neighbor.hip;
    const joint = V(), steps = { feet: [{}, {}], phase: 0, bank: 0, forward: 0 };
    function drive(pivot, time, m, pace, pad, face, held = false) {
      const marked = !held && m.freePace > 0 && carrySteps(m, stance, steps);
      const phase = marked ? steps.phase : m.phase,
        now = time + index * 0.749;
      const brace = marked ? pace * steps.bank : 0;
      const push = marked ? pace * steps.forward : 0;
      // Lower the shoulders against the weight when changing direction.
      // The feet take short, quick steps while the load limits torso sway.
      const sway = 1 - 0.47 * abs(brace) - 0.17 * m.load;
      const lean = sin(phase - 0.127) * pace * sway;
      const rest = (1 - pace) ** 2;
      const weight = side * rest * (0.026 + 0.006 * cos(now * 0.926));
      const rise = -pad.pitch,
        bank = pad.roll;
      pivot.position.set(
        0.031 * lean + 0.281 * bank - weight + 0.018 * brace,
        0.943 - (0.013 + 0.018 * sway * cos(phase * 2) + 0.018 * abs(brace)) * pace + 0.0031 * cos(2.65 * now),
        -0.025 + 0.005 * lean + 0.152 * rise + 0.012 * push,
      );
      pivot.rotation.set(
        0.053 + 0.003 * cos(2.21 * now) + pace * (0.022 + 0.014 * sin(phase * 2)) +
          1.19 * rise + (0.029 + 0.026 * m.load) * push,
        0.171 * face - 0.042 * lean + 0.018 * sin(now * 0.681) - 1.935 * weight + 0.072 * brace,
        0.029 * lean + 0.791 * weight - 0.709 * bank - 0.036 * brace,
      );
      pivot.updateMatrix();
      const turn = sin(pi * m.pivot);
      let drop = 0;
      for (let i = 0; i < legs.length; i++) {
        const step = marked ? steps.feet[i] : null;
        if (step && pace < m.freePace) {
          // Waiting at a crossing lowers the raised boot in place. A
          // queued driver must not jump to the depot stance and back.
          const ratio = pace / m.freePace;
          step.height *= ratio;
          step.pitch *= ratio;
        }
        drop = max(drop, legs[i].target(pivot.matrix, phase, pace, turn, lean, stance, rest, pad, step));
      }
      // A tall driver reaching over a tilted outside wheel has to bend
      // their knees too. Keep a little flex in both elbows at full reach.
      for (const d of sides) {
        joint.set(width * d, shoulder, -0.006).applyMatrix4(pivot.matrix);
        const span = 0.612 ** 2 - (joint.x - 0.248 * d) ** 2 - (joint.z - 0.188) ** 2;
        drop = max(drop, joint.y - 0.838 - sqrt(max(0, span)));
      }
      pivot.position.y -= drop;
      if (far) {
        // The distant tunic includes the hip offset in its own vertices.
        const { hip } = Art.neighbor,
          e = pivot.matrix.elements;
        pivot.position.x -= e[4] * hip;
        pivot.position.y -= e[5] * hip;
        pivot.position.z -= e[6] * hip;
      }
      pivot.updateMatrix();
      for (const f of legs) f.plant(drop);
      return phase;
    }
    return { legs, drive, trail };
  }
  function driver(info) {
    const { delivery, skull, palette, index } = info,
      id = delivery.ward;
    const root = new T.Group(),
      pivot = local(root);
    const coat = palette[3],
      trim = alloy(palette[4]);
    const torso = tunic(pivot, id, palette, delivery.level ?? 1, skull);
    const look = portrait(torso, skull, palette, id, index);
    const arms = sides.map((d) => arm(root, d, id, coat, trim, skull));
    const { legs, drive } = teamster(root, skull, index);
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
      const face = clamp(bearing, -1.155, 1.155);
      const phase = drive(pivot, time, m, pace, info.pad, face, held);
      torso.updateMatrix();
      chest.multiplyMatrices(pivot.matrix, torso.matrix);
      visit?.act(time, m, held, face, steady);
      look(time, phase, pace, held, face, steady, visit, chest);
      for (const a of arms) a.move(chest, visit);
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
  return { work, focus, walker, teamster, resident, fingers, prune, glass, reach, drape, hat };
})();
