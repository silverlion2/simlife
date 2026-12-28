"use strict";
// Portrait-specific street rigs. Local +Z faces the visitor. Cloth, hair and
// tools are attached to the same bones as the walk and greeting animations.
Art.neighbor = (() => {
  const { T, pi, tau, Form, alloy, chased, lit } = Art;
  const { leaf, brooch, chain, mount, crest } = Art.craft;
  const gold = alloy(0xbd9152),
    bronze = chased(0x8e592e),
    pearl = alloy(0xd0b379),
    // Broad working surfaces are blackened steel. Keep the leaf inlay
    // on the rolled edges, where the engraved strip has a real scale.
    steel = alloy(0x35414c),
    leather = Art.hide(0x321e19),
    saddle = Art.hide(0x603522),
    black = 0x201820,
    paper = 0xc2a57c,
    ink = 0x2c191b;
  const both = [-1, 1];
  // Skin, mane, highlights, coat, trim, lining, iris, stature, shoulder breadth.
  const styles = [
    [0xbd7957, 0x2e221f, 0x7f6b5c, 0x1f334b, 0xb99055, 0x101925, 0x48311b, 1.046, 1.018],
    [0x985335, 0x211412, 0x523223, 0x773721, 0xc59359, 0x40191a, 0x301c12, 0.947, 1],
    [0xe0a07a, 0x211719, 0x48301e, 0x243f37, 0x9f844c, 0x152821, 0x42271c, 0.979, 0.981],
    [0xd68e65, 0x682b19, 0xb65528, 0x742a17, 0xc89c64, 0x421917, 0x365558, 1.021, 0.985],
    [0xb5774e, 0x716256, 0xc4ad91, 0x54232c, 0x9e743b, 0x311719, 0x3b291e, 0.956, 0.995],
    [0xc88660, 0x402620, 0x8d532d, 0x193b40, 0xb48850, 0x101f26, 0x412219, 0.983, 0.977],
  ];
  styles.forEach((style) => {
    style[0] = Art.complexion(style[0]);
  });
  // One metre is a world unit. The six sets of measurements share leg
  // length and wrist pivots, but not posture, shoulder span or waist ease.
  // A coat is cut in pattern space before baking. No per-frame rescaling
  // of the skeleton, its animation or the trolley shafts is required.
  const cuts = [
    // Deltoid, chest, waist, depth, sleeve, head, cranial width.
    [0.186, 0.819, 0.777, 0.804, 0.734, 0.742, 0.938],
    [0.172, 0.791, 0.751, 0.789, 0.689, 0.748, 0.918],
    [0.166, 0.758, 0.706, 0.764, 0.639, 0.736, 0.924],
    [0.174, 0.782, 0.717, 0.796, 0.671, 0.733, 0.911],
    [0.176, 0.789, 0.761, 0.781, 0.684, 0.756, 0.925],
    [0.163, 0.747, 0.684, 0.771, 0.627, 0.735, 0.904],
  ];
  const hip = 0.928;
  const stepReach = [0.971, 0.814, 0.942, 1, 0.891, 0.959];
  const collar = (i, worker = false) => (worker ? 1.569 + [0.061, 0.022, 0.011, 0.038, 0.042, 0][i] : 1.637);
  const shoulder = (i, worker = false) => (worker ? collar(i, true) - 0.248 : 1.414);
  function placeHead(head, i, worker = false) {
    const h = cuts[i][5] * (worker ? collar(i, true) / collar(i) : 1);
    head.position.set(0, collar(i, worker), worker ? 0.008 : 0.004);
    head.scale.set(h * cuts[i][6], h, h * 1.021);
    head.name = "resident-head";
  }
  // A full normal transform matters on chased plate. Multiplying normals
  // by the position matrix flattens the rim highlights along longer bones.
  function cut(f, width, height, depth = width, line = null) {
    for (const { p, n } of f.parts.values()) {
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        let sx = width,
          sy = height,
          sz = depth,
          y0 = 0,
          dx = 0,
          dz = 0;
        if (line) {
          let k = 1;
          while (k < line.length - 1 && y > line[k][0]) k++;
          const a = line[k - 1],
            b = line[k],
            f = 1 / (b[0] - a[0]);
          sy = f * (b[1] - a[1]);
          y0 = a[1] - sy * a[0];
          dx = f * (b[2] - a[2]);
          dz = f * (b[3] - a[3]);
          sx = a[2] + (y - a[0]) * dx;
          sz = a[3] + (y - a[0]) * dz;
        }
        p[j] = x * sx;
        p[j + 1] = y0 + y * sy;
        p[j + 2] = z * sz;
        const nx = n[j] / sx,
          nz = n[j + 2] / sz;
        const ny = (n[j + 1] - nx * dx * x - nz * dz * z) / sy;
        const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        n[j] = nx * inv;
        n[j + 1] = ny * inv;
        n[j + 2] = nz * inv;
      }
    }
    return f;
  }
  function fit(f, i, worker = false) {
    const [, chest, waist, depth] = cuts[i];
    const delta = collar(i, true) - 1.59;
    const width = chest * (worker ? 0.931 : 1);
    // Shoulders, high waist, hips and flared coat tails are graded
    // independently. Loose skirt cloth needs room even on the slim baker.
    const line = worker
      ? [
          [0.363, 0.421, 0.825, 0.85],
          [0.59, 0.692, 0.829, 0.811],
          [0.77, 0.898, 0.846, 0.869],
          [0.864, 1.006, waist, 0.757],
          [0.956, 1.108, waist, 0.746],
          [1.157, shoulder(i, true), width, depth],
          [1.249, 1.434 + delta, width, depth],
          [1.392, 1.546 + delta, 0.746, 0.751],
        ]
      : [
          [0.204, 0.257, 0.887, 0.88],
          [0.54, 0.61, 0.862, 0.879],
          [0.796, 0.914, 0.854, 0.882],
          [0.893, 1.006, waist, 0.753],
          [0.97, 1.085, waist, 0.751],
          [1.129, 1.261, chest, depth],
          [1.266, shoulder(i), chest, depth],
          [1.364, 1.498, chest * 0.947, depth],
          [1.511, 1.599, 0.752, 0.756],
        ];
    return cut(f, 1, 1, 1, line);
  }
  function braid(f, p, hair, shine, s) {
    let pre = p;
    for (let j = 0; j < 10; j++) {
      const t = (j + 1) * 0.1;
      const a = [
        p[0] + s * (0.056 * Math.sin(t * pi) + 0.014 * (j % 2 ? 1 : -1)),
        p[1] - t * 0.413,
        p[2] + Math.sin(t * 1.69) * 0.337,
      ];
      const size = 0.092 - 0.028 * t;
      f.beam(hair, pre, a, size, size, true);
      f.rock(hair, ...a, size * 1.16, 0.112, size * 1.27, 0.43, j * 1.218, s * (j % 2 ? 0.53 : -0.53));
      f.rock(
        shine,
        a[0] + 0.018 * (j % 2 ? 1 : -1),
        a[1],
        a[2] + size * 0.47,
        0.036,
        0.075,
        0.024,
        0.24,
        0,
        s * (j % 2 ? 0.56 : -0.56),
      );
      pre = a;
    }
    f.rod(gold, ...pre, 0.074, 0.04, 0.079);
    f.sweep(hair, [
      [...pre, 0.029],
      [pre[0], pre[1] - 0.058, pre[2], 0.039],
      [pre[0] - 0.027 * s, pre[1] - 0.118, pre[2] + 0.017, 0.002],
    ]);
  }
  // Elliptical plate sections with a dropped point over the sternum and
  // a longer lip behind the neck. The seam follows the same surface as
  // the rolled edge and studs. Faces are shared around the full ring.
  function plate(f, metal, profile, sections) {
    function point(index, angle, offset = 0) {
      const [y, w, l, cusp = 0, nape = 0, keel = 0] = profile[index];
      const s = Math.sin(angle),
        c = Math.cos(angle);
      const front = Math.max(0, c),
        rear = Math.max(0, -c);
      return [
        (w + offset) * s,
        y - cusp * front ** 8 - nape * rear ** 2,
        (l + offset) * c + keel * front ** 27,
      ];
    }
    const mesh = new T.BufferGeometry(),
      xyz = [],
      indices = [];
    for (let k = 0; k < profile.length; k++) {
      for (let j = 0; j < sections; j++) {
        const angle = (tau * j) / sections;
        xyz.push(...point(k, angle));
        if (!k) continue;
        const a = k * sections + j,
          b = k * sections + ((j + 1) % sections);
        indices.push(a - sections, b - sections, b, a - sections, b, a);
      }
    }
    mesh.setIndex(indices);
    mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    mesh.computeVertexNormals();
    f.mesh(mesh, metal, 0, 0, 0);
    mesh.dispose();
    if (metal.material === steel.material) {
      // A cool oxide shadow at each overlapped edge and scattered warm
      // residues where the rolled lip has been burnished by hand.
      const rgb = f.parts.get(metal.material).c;
      const base = rgb.length - xyz.length;
      for (let k = 0; k < profile.length; k++) {
        const seam = k === 0 ? 0.22 : k === profile.length - 1 ? 0.514 : 0;
        for (let j = 0; j < sections; j++) {
          const a = (tau * j) / sections,
            b = base + 3 * (k * sections + j);
          const worn = 0.437 + 0.314 * Math.sin(13.4 * a + k * 0.76) + 0.232 * Math.cos(6 * a - 2.32 * k);
          const shade = 1.069 - 0.269 * worn - 0.379 * seam;
          rgb[b] *= shade + 0.12 * worn;
          rgb[b + 1] *= shade;
          rgb[b + 2] *= shade + 0.092 - 0.11 * worn;
        }
      }
    }
    function edge(index, material, radius, start = -pi, end = pi) {
      const path = [];
      for (let j = 0; j <= sections; j++)
        path.push([...point(index, start + ((end - start) * j) / sections, 0.001), radius]);
      f.sweep(material, path, 5);
    }
    function line(row, angle, depth = 0) {
      const k = Math.min(profile.length - 2, Math.floor(row)),
        u = row - k;
      const a = point(k, angle, depth),
        b = point(k + 1, angle, depth);
      return a.map((x, j) => x + (b[j] - x) * u);
    }
    return { point, edge, line };
  }
  function warhelm(f, i, portrait) {
    const guard = i === 0;
    const iron = alloy(guard ? 0x3c444a : 0x53453b);
    const rim = guard ? alloy(0xa38d6d) : alloy(0xb48649);
    const peak = guard ? 0.232 : 0.252;
    const rings = guard
      ? [
          [0.051, 0.161, 0.161, 0.003, 0.096, 0.016],
          [0.076, 0.165, 0.164, 0.006, 0.078, 0.013],
          [0.101, 0.153, 0.155, 0.004, 0.052, 0.01],
          [0.151, 0.138, 0.138, 0.003, 0.022, 0.006],
          [0.197, 0.103, 0.106, 0, 0.003],
          [peak - 0.011, 0.051, 0.059],
          [peak, 0.001, 0.002],
        ]
      : [
          [0.054, 0.167, 0.167, 0.004, 0.096, 0.016],
          [0.073, 0.169, 0.165, 0.006, 0.078, 0.012],
          [0.099, 0.152, 0.154, 0.005, 0.051, 0.011],
          [0.142, 0.138, 0.133, 0.004, 0.014, 0.007],
          [0.191, 0.104, 0.105],
          [peak - 0.03, 0.04, 0.064],
          [peak, 0.001, 0.001],
        ];
    const helm = plate(f, iron, rings, portrait ? 42 : 16);
    helm.edge(0, rim, 0.0052);
    helm.edge(1, bronze, 0.0026);
    if (portrait) {
      helm.edge(1, steel, 0.0017, -1.371, 1.371);
      const lip = alloy(guard ? 0x514034 : 0x604329);
      const n = 40;
      for (let j = 0; j < n; j++) {
        const a = (j - n * 0.5) * 0.076,
          b = a + 0.076;
        f.face(
          j % 5 ? lip : bronze,
          [
            helm.line(0.08, a, 0.003),
            helm.line(0.08, b, 0.003),
            helm.line(0.86, b, 0.003),
            helm.line(0.86, a, 0.003),
          ],
          undefined,
          [0.56, 0.67, 1.168, 0.72],
        );
      }
      f.sweep(
        iron,
        Array.from({ length: 15 }, (_, j) => [...helm.line(j / 3, 0, 0.004), 0.0089 - 0.00031 * j]),
        6,
      );
      for (const d of both) {
        // Small lapped segments catch the furnace light without a large
        // polished field above the eyes.
        for (let i = 0; i < 3; i++) {
          const a = d * (0.521 + i * 0.66);
          const curve = Array.from({ length: 9 }, (_, j) => [
            ...helm.line(1 + j * 0.606, a, 0.002),
            0.0033 - 0.00025 * j,
          ]);
          f.sweep(i === 2 ? bronze : steel, curve, 5);
          f.rock(lip, ...helm.point(2, a, 0.005), 0.011, 0.011, 0.011);
        }
        f.sweep(
          bronze,
          [
            [...helm.line(0.127, d * 0.25, 0.005), 0.002],
            [...helm.line(0.251, d * 0.138, 0.006), 0.0034],
            [...helm.line(1.15, d * 0.031, 0.006), 0.002],
          ],
          5,
        );
      }
    }
    f.sweep(
      rim,
      [
        ...rings.map((_, j) => [...helm.point(j, 0, 0.003), 0.005]),
        [0, rings[5][0], -rings[5][2] - 0.003, 0.005],
        [0, 0.191, -0.108, 0.003],
      ],
      6,
    );
    for (const d of both) {
      const path = rings.map((_, j) => [...helm.point(j, d * 0.941, 0.002), j === 6 ? 0.0016 : 0.0042]);
      f.sweep(guard ? steel : bronze, path, 5);
      // The cheek leaves are hinged independently from the brow,
      // leaving the eyes and the moving mouth unobstructed.
      const p = (x, y, z) => [d * x, y, z];
      if (guard) {
        const a = p(0.153, 0.077, 0.072),
          b = p(0.163, 0.059, -0.038);
        const c = p(0.132, -0.091, -0.008),
          e = p(0.098, -0.126, 0.074);
        const h = p(0.117, -0.021, 0.099),
          boss = p(0.158, -0.007, 0.057);
        const ring = [a, b, c, e, h, a];
        for (let k = 1; k < ring.length; k++) {
          const band = [boss, ring[k], ring[k - 1]];
          f.face(k === 3 ? steel : iron, d > 0 ? band : band.reverse());
        }
        f.sweep(
          bronze,
          [c, e, h, a].map((q) => [...q, 0.004]),
          5,
        );
        f.rock(rim, ...p(0.155, 0.038, 0.071), 0.031, 0.036, 0.031);
        f.rock(iron, ...p(0.162, 0.038, 0.076), 0.017, 0.019, 0.016);
        if (portrait) {
          f.sweep(
            leather,
            [
              [...p(0.129, -0.014, 0.082), 0.004],
              [...p(0.114, -0.093, 0.077), 0.005],
              [...p(0.071, -0.129, 0.061), 0.004],
            ],
            6,
          );
          for (let k = 0; k < 3; k++) {
            const x = 0.151 - 0.0059 * k,
              y = -0.008 - 0.019 * k;
            const a = p(x, y, 0.059),
              b = p(0.127 - 0.004 * k, y - 0.012, 0.089 - 0.006 * k);
            f.sweep(
              k === 0 ? bronze : steel,
              [
                [...a, 0.0026],
                [...b, 0.0037],
              ],
              5,
            );
          }
        }
      }
      // Iron pins secure the leather band.
      for (let j = 0; j < (portrait ? 7 : 3); j++) {
        const angle = d * (0.218 + j * (portrait ? 0.243 : 0.481));
        const q = helm.line(0.5, angle, 0.0047);
        f.rock(rim, q[0], q[1], q[2], 0.008, 0.008, 0.008);
      }
      if (!portrait) continue;
      // Two stamped leaves beside the captain's central rib.
      if (guard)
        for (let k = 0; k < 2; k++) {
          const root = helm.line(1.092 + k * 0.462, d * 0.026, 0.007);
          const end = helm.line(1.768 + k * 0.734, d * (0.287 - 0.053 * k), 0.005);
          leaf(f, rim, bronze, root, end, 0.0047);
        }
      for (let k = 0; k < 3; k++) {
        const r = 2.77 + k * 0.188;
        const mark = helm.line(r, d * (0.62 + k * 0.047), 0.0037);
        const nick = helm.line(r + 0.387, d * (0.83 + k * 0.059), 0.0038);
        f.sweep(
          k === 1 ? iron : steel,
          [
            [...mark, 0.0013],
            [...nick, 0.00017],
          ],
          3,
        );
      }
    }
    if (!guard) {
      // The harbour officer wears a small eight-pointed compass star.
      const center = [0, 0.135, 0.169];
      for (let j = 0; j < 8; j++) {
        const a = (j * pi) / 4,
          l = j % 2 ? 0.031 : 0.046;
        leaf(
          f,
          alloy(0xbc9959),
          bronze,
          center,
          [l * Math.sin(a), 0.132 + l * Math.cos(a), 0.161 - 0.018 * Math.cos(a)],
          0.0069,
        );
      }
      f.rock(gold, ...center, 0.02, 0.021, 0.012);
    }
    const count = guard ? 4 : 5;
    for (let k = 0; k < count; k++) {
      const h = k / count;
      const turns = portrait ? 16 : 6;
      const ink = guard
        ? [0x827561, 0xb0997d, 0xc2b395, 0xb39f7a][k]
        : [0x67211c, 0x77291b, 0x972f21, 0x8d301e, 0x692017][k];
      const feather = Art.quill(ink);
      const sample = (t) => [
        -0.137 - (0.115 + 0.052 * h) * t - 0.047 * Math.sin(pi * t),
        0.128 + (0.08 + 0.042 * h) * Math.sin(pi * 0.814 * t) - (0.031 + 0.131 * h) * t * t,
        -0.024 - (0.067 + 0.098 * h) * t - 0.018 * Math.sin(5 * t + h),
      ];
      const line = [];
      let previous;
      for (let j = 0; j <= turns; j++) {
        const t = j / turns,
          c = sample(t),
          a = sample(t - 0.01),
          b = sample(t + 0.01);
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          len = Math.hypot(dx, dy);
        const row = [c];
        const width = 0.002 + 0.0174 * Math.sin(pi * t) ** 0.75;
        for (const d of both) {
          const w = d * width * (0.929 + 0.134 * Math.sin(46 * t + 3 * d));
          const u = Math.sin(t * pi) * 0.007;
          row.push([
            c[0] + (-dy * w + dx * u) / len,
            c[1] + (dx * w + dy * u) / len,
            c[2] - 0.006 + w * 0.318,
          ]);
        }
        if (previous) {
          for (let s = 1; s <= 2; s++) {
            f.face(
              feather,
              [previous[0], previous[s], row[s], row[0]],
              undefined,
              [0.939, 0.684, 0.89, 1.163],
            );
            if (portrait && j % 3 === 1) {
              const edge = row[s];
              f.sweep(
                ink,
                [
                  [...previous[0], 0.00084],
                  [edge[0] - 0.003, edge[1] - 0.002, edge[2], 0.00013],
                ],
                3,
              );
            }
          }
        }
        line.push([...c, 0.00176 - 0.00151 * t]);
        previous = row;
      }
      f.sweep(guard ? alloy(0x857660) : leather, line, 3);
    }
    brooch(f, rim, guard ? 0x44565e : 0x7d3021, -0.148, 0.121, -0.018, 0.024);
  }
  function traits(portrait = false) {
    return { eyes: new Form(), mouth: new Form(), chin: new Form(), brows: new Form(), portrait };
  }
  // The pump crew have a swept copper helmet. All fittings, including
  // the crown ridge and brow studs, take their anchors from that shell.
  function firehelm(f, close) {
    const copper = alloy(0x914b2f),
      lip = alloy(0xbe8b53);
    const cuts = close ? 36 : 18;
    const head = plate(
      f,
      copper,
      [
        [0.046, 0.17, 0.181, -0.027, 0.107, 0.009],
        [0.059, 0.173, 0.18, -0.022, 0.1, 0.007],
        [0.081, 0.154, 0.159, -0.012, 0.058, 0.005],
        [0.106, 0.151, 0.154, -0.007, 0.032, 0.004],
        [0.151, 0.135, 0.14, -0.002, 0.015],
        [0.191, 0.099, 0.109, 0, 0.005],
        [0.212, 0.054, 0.066],
        [0.22, 0.013, 0.029],
        [0.221, 0, 0],
      ],
      cuts,
    );
    head.edge(0, lip, 0.0054);
    head.edge(2, bronze, 0.0042);
    if (close) head.edge(3, lip, 0.0021);
    const liner = (a) => {
      const [x, y, z] = head.point(0, a);
      return [0.681 * x, y + 0.008, 0.681 * z];
    };
    for (let j = 1; j <= cuts; j++) {
      const a = (tau * (j - 1)) / cuts,
        b = (tau * j) / cuts;
      f.face(leather, [head.point(0, b), head.point(0, a), liner(a), liner(b)]);
    }
    // Pressed comb. Its broad foot lies against the lacquer along the
    // whole seam and folds down beyond the crown to protect the nape.
    const spine = [
      [3.75, 0, 0.007],
      [4.24, 0, 0.031],
      [5, 0, 0.042],
      [6, 0, 0.046],
      [7, 0, 0.044],
      [7, pi, 0.04],
      [6, pi, 0.033],
      [5, pi, 0.026],
      [4, pi, 0.017],
      [3, pi, 0.006],
    ].map(([k, a, h]) => {
      const [, y, z] = head.line(k, a);
      return { y, z, h };
    });
    const fin = ({ y, z, h }, d, tip) =>
      tip ? [d * 0.006, y + h, z * 1.055] : [d * 0.017, y - 0.004, z * 0.963];
    for (const d of both) {
      for (let j = 1; j < spine.length; j++) {
        const a = spine[j - 1],
          b = spine[j];
        const face = [fin(a, d, false), fin(b, d, false), fin(b, d, true), fin(a, d, true)];
        f.face(bronze, d > 0 ? face : face.reverse(), undefined, [0.52, 0.69, 0.943, 1.03]);
        if (d < 0)
          f.face(lip, [fin(a, -1, true), fin(a, 1, true), fin(b, 1, true), fin(b, -1, true)]);
      }
      if (close)
        f.sweep(lip, spine.map((r) => [...fin(r, d, true), 0.0032]), 5);
      for (const a of [0.794, 2.072]) {
        const points = [];
        for (let k = 3; k <= 7; k++) points.push([...head.point(k, a * d, 0.002), k === 7 ? 0.001 : 0.004]);
        f.sweep(lip, points, close ? 6 : 4);
      }
      const n = close ? 7 : 3;
      for (let j = 0; j < n; j++) {
        const a = d * (0.33 + (j * 2.454) / (n - 1));
        f.rock(lip, ...head.line(2.54, a, 0.002), 0.014, 0.013, 0.014);
      }
    }
    // Flame on the brow. Project its backing and rolled edge onto the
    // same taper so the emblem still meets the shell in profile.
    const edge = [[2.15, 0], [2.7, 0.222], [3.81, 0.257], [4.27, 0], [3.81, -0.257], [2.7, -0.222]];
    const tag = edge.map(([k, a]) => head.line(k, a, 0.006));
    const centre = head.line(3.29, 0, 0.014);
    for (let j = 0; j < tag.length; j++) f.face(steel, [centre, tag[j], tag[(j + 1) % tag.length]]);
    f.sweep(lip, [...tag, tag[0]].map((p) => [...p, 0.004]), 5);
    leaf(f, lip, pearl, [0, 0.108, 0.177], [0.008, 0.153, 0.156], 0.019);
    leaf(f, gold, bronze, [-0.006, 0.11, 0.176], [-0.02, 0.134, 0.164], 0.008);
  }
  function spectacles(f, portrait) {
    const wire = alloy(0xa87c43);
    const n = portrait ? 28 : 12;
    for (const d of both) {
      const lens = (a, q = 1) => {
        const c = Math.cos(a) * q,
          s = Math.sin(a) * q;
        return [d * (0.053 + 0.0371 * c), -0.011 + 0.0227 * s + 0.0023 * c, 0.151 - 0.0081 * c + 0.0033 * s];
      };
      const width = portrait ? 0.00218 : 0.00319;
      f.sweep(
        wire,
        Array.from({ length: n + 1 }, (_, j) => [...lens((tau * j) / n), width]),
        portrait ? 6 : 4,
      );
      f.sweep(
        bronze,
        [
          [...lens(0), width],
          [d * 0.096, -0.01, 0.142, width],
          [d * 0.129, 0.004, 0.047, width],
          [d * 0.127, 0.007, 0.014, width],
          [d * 0.122, -0.019, -0.017, width * 0.73],
        ],
        5,
      );
      f.rock(wire, ...lens(0), 0.008, 0.007, 0.009);
      if (portrait) {
        const arc = Array.from({ length: 8 }, (_, j) => [...lens(0.197 + 0.211 * j, 1.057), 0.00071]);
        f.sweep(pearl, arc, 3);
        const q = Array.from({ length: 4 }, (_, j) => [...lens(3.62 + 0.053 * j, 0.867), 0.00041]);
        f.sweep(pearl, q, 3);
        f.rock(steel, ...lens(0), 0.004, 0.004, 0.012);
      }
    }
    f.sweep(
      wire,
      [
        [-0.022, -0.005, 0.157, 0.0024],
        [-0.014, 0.003, 0.162, 0.0027],
        [0, 0.008, 0.164, 0.0021],
        [0.014, 0.003, 0.162, 0.0027],
        [0.022, -0.005, 0.157, 0.0024],
      ],
      6,
    );
  }
  function face(i, palette = null, duty = -1, features = null) {
    const style = palette || styles[i];
    const [, hair, shine, coat, trim, lining] = style;
    const old = i === 4,
      guard = i === 0 || i === 3,
      wide = i === 0 || i === 1 || old;
    const f = new Form();
    const w = wide ? 1.071 : 1;
    Art.visage.face(f, i, style, features || { eyes: f, brows: f, mouth: f, chin: f });
    // At map scale a single row of locks carries the beard silhouette.
    if (i === 0 && !features?.portrait) {
      const count = 18;
      f.orb(Art.pelt(hair), 0, -0.122, 0.002, 0.241, 0.141, 0.256);
      const random = Art.random(2944);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.32) / count,
          a = (t - 0.5) * 3.152,
          x = 0.11 * Math.sin(a),
          c = Math.cos(a);
        const z = 0.12 * c,
          mid = 0.124 + random() * 0.016;
        const y = -0.118 - c * (0.054 + random() * 0.017);
        const bend = 0.006 * Math.sin(27 * t);
        const width = 0.0168 * (0.84 + 0.51 * random());
        const ends = [
          [x, -0.061 - 0.012 * c, z - 0.009, width * 0.69],
          [x * 1.042, -0.089, z + 0.009, width],
          [x * 1.112 + bend, -mid, z + 0.015, width * 0.961],
          [x * 0.91 + bend * 1.34, y + 0.018, z - 0.003, width * 0.481],
          [x * 0.76 + bend, y, z - 0.022, 0.00058],
        ];
        f.sweep(Art.pelt(k % 5 === 0 ? 0x4d3c32 : hair), ends, 5);
      }
    }
    if ((i === 0 || old) && !features?.portrait)
      for (const d of both) {
        f.sweep(hair, [
          [0, -0.068, 0.136, 0.0048],
          [d * 0.034, -0.067, 0.134, 0.0112],
          [d * 0.057, -0.079, 0.104, 0.0087],
          [d * 0.079, old ? -0.072 : -0.087, 0.084, 0.0048],
          [d * 0.087, old ? -0.061 : -0.089, 0.065, 0.001],
        ]);
        f.sweep(
          shine,
          [
            [d * 0.008, -0.067, 0.14, 0.0009],
            [d * 0.034, -0.065, 0.144, 0.0011],
            [d * 0.059, -0.078, 0.113, 0.0006],
          ],
          5,
        );
      }
    // Tuck the hair inside the nape of the war helm.
    if (guard || (i === 2 && features?.portrait)) f.orb(hair, 0, 0.028, -0.029, 0.231, 0.267, 0.171);
    else f.orb(hair, 0, 0.047, -0.054, 0.273, 0.31, 0.219);
    if (!features?.portrait) {
      const waves = old || i === 5 || i === 1;
      for (const d of both) {
        for (let j = 0; j < (waves ? 8 : 5); j++) {
          const a = 0.086 + 0.202 * j,
            x = 0.117 * Math.cos(a) * w * d,
            z = -0.107 * Math.sin(a) + 0.011;
          const len = waves ? 0.075 + 0.031 * (j % 4) : i === 2 ? 0.37 : 0.146;
          if (waves) f.rock(hair, x, 0.022 - 0.013 * j, z, 0.078, 0.11, 0.105, 0.24, j * 0.43);
          f.sweep(
            hair,
            [
              [x * 0.765, guard ? 0.079 : 0.142, z + 0.057, 0.022],
              [x * 1.02, guard ? 0.039 : 0.066, z + 0.064, 0.026],
              [x * 1.141, 0.013, z + 0.041, 0.022],
              [x, -len * 0.53, z, 0.026],
              [x * 1.23, -len * 0.926, z - 0.039, 0.028],
              [x, -len, z - 0.076, 0.005],
            ],
            6,
          );
          if (j % 2 === 0)
            f.sweep(
              shine,
              [
                [x, 0.093, z + 0.077, 0.005],
                [x * 1.2, 0.023, z + 0.05, 0.004],
                [x, -len * 0.54, z + 0.014, 0.001],
              ],
              5,
            );
        }
      }
      if (i === 2 || i === 5 || i === 1) {
        if (i === 2) f.orb(hair, 0, 0.133, 0.029, 0.242, 0.131, 0.177);
        for (const d of both)
          for (let j = 0; j < 5; j++) {
            const x = j * 0.013;
            f.sweep(
              j % 4 === 0 ? shine : hair,
              [
                [x * d - 0.036, 0.106, 0.057, 0.018],
                [x * d, 0.091, 0.106, 0.023],
                [d * (0.071 + x * 0.43), 0.085 - 0.005 * j, 0.112, 0.013],
                [d * (0.1 + x * 0.423), 0.066 - j * 0.013, 0.073, 0.01],
                [d * 0.112, 0.049 - j * 0.024, 0.088, 0.002],
              ],
              6,
            );
          }
      }
    }
    // War helm, herbalist's hood, baker's kerchief, beret and sailor's badge.
    if (guard) {
      if (duty !== 0) {
        warhelm(f, i, features?.portrait);
        return f;
      }
      firehelm(f, features?.portrait);
      return f;
    } else if (i === 2 && features?.portrait) {
      Art.visage.hood(f, style, duty === 1);
    } else if (i === 2) {
      f.turn(
        coat,
        0,
        0,
        -0.079,
        [
          [-0.202, 0.174],
          [-0.102, 0.149],
          [0.093, 0.156],
          [0.15, 0.142],
          [0.215, 0.053],
          [0.232, 0],
        ],
        0.712,
        14,
      );
      for (const d of both) {
        const points = [
          [0, 0.211, 0.071],
          [d * 0.109, 0.168, 0.089],
          [d * 0.171, 0.064, 0.08],
          [d * 0.19, -0.076, 0.053],
          [d * 0.176, -0.162, 0.093],
          [d * 0.211, -0.282, 0.012],
        ];
        f.sweep(
          trim,
          points.map((p) => [...p, 0.008]),
        );
        for (let j = 1; j < points.length; j++) {
          const a = points[j - 1],
            b = points[j];
          f.face(coat, [a, b, [b[0] * 0.95, b[1] - 0.035, -0.151], [a[0] * 0.95, a[1] - 0.035, -0.151]]);
        }
      }
    } else {
      const cap = i === 1 && !palette ? 0xbc4a1b : coat;
      if (features?.portrait) Art.visage.headcloth(f, i, style);
      else {
        f.turn(
          cap,
          0,
          0.085,
          -0.018,
          [
            [0, 0.143],
            [0.042, 0.149],
            [0.066, old ? 0.211 : 0.175],
            [0.107, 0.157],
            [0.131, 0.067],
            [0.132, 0],
          ],
          1.067,
          16,
          -0.17,
          0,
          i === 5 ? -0.139 : 0.128,
        );
        f.hoop(
          i === 1 && !palette ? 0xffb45b : lining,
          0,
          0.109,
          -0.021,
          0.158,
          0.013,
          pi * 0.5 - 0.176,
          i === 5 ? 0.09 : -0.131,
        );
      }
      if (i === 5) {
        if (!features?.portrait) brooch(f, gold, 0xffce7b, 0.062, 0.133, 0.148, 0.028);
        f.hoop(pearl, 0.113, 0.137, 0.119, 0.008, 0.003);
        f.beam(gold, [0.113, 0.129, 0.122], [0.113, 0.101, 0.122], 0.007);
        f.sweep(gold, [
          [0.092, 0.116, 0.131, 0.004],
          [0.113, 0.098, 0.123, 0.005],
          [0.132, 0.118, 0.095, 0.004],
        ]);
      } else if (!features?.portrait) {
        f.rock(lining, -0.13, 0.096, -0.128, 0.119, 0.105, 0.104);
        f.sweep(cap, [
          [-0.119, 0.095, -0.15, 0.046],
          [-0.163, -0.013, -0.115, 0.055],
          [-0.155, -0.138, -0.136, 0.048],
          [-0.217, -0.242, -0.155, 0.009],
        ]);
      }
    }
    if (old) spectacles(f, features?.portrait);
    return f;
  }
  // The first view of the baker in the square is often from behind.
  // The two apron ribbons cross at the shoulder blades, meet the sash
  // at the waist and end in a hand-tied bow above the folds of the skirt.
  function apronStrings(f, portrait) {
    const linen = 0xb29669,
      border = 0x774329;
    const steps = portrait ? 18 : 9;
    const waist = (t, s) => {
      const a = t * pi * 0.721;
      return [0.197 * Math.sin(a), 0.94 + s * 0.024 - 0.017 * Math.cos(a), -0.179 * Math.cos(a)];
    };
    for (let k = 0; k < steps; k++) {
      const a = (2 * k) / steps - 1,
        b = (2 * (k + 1)) / steps - 1;
      f.face(linen, [waist(a, 0), waist(a, 1), waist(b, 1), waist(b, 0)]);
    }
    const ends = [
      [0.152, 0.064],
      [0.164, 0.039],
      [0.159, -0.058],
      [0.146, -0.127],
      [0.104, -0.151],
      [0.024, -0.176],
      [-0.076, -0.149],
      [-0.114, -0.112],
      [-0.112, -0.143],
    ];
    const heights = [1.35, 1.377, 1.353, 1.299, 1.258, 1.197, 1.107, 1.03, 0.943];
    for (const d of both) {
      const tab = (j, s) => {
        const [x, z] = ends[j];
        const t = s * (j <= 3 ? 0.018 : 0.025);
        return [
          d * (x + t),
          heights[j] - t * Math.min(1, 0.207 * j),
          z + t * x * 2.41 + (d === 1 && j > 3 && j < 7 ? -0.008 : 0),
        ];
      };
      for (let j = 1; j < ends.length; j++) {
        const q = [tab(j - 1, -1), tab(j - 1, 1), tab(j, 1), tab(j, -1)];
        f.face(linen, d < 0 ? q.reverse() : q, undefined, [0.828, 0.972, 1.092, 0.767]);
      }
      for (const s of both) {
        const line = ends.map((_, k) => [...tab(k, s), 0.0037]);
        f.sweep(border, line, portrait ? 5 : 3);
      }
      f.sweep(
        linen,
        [
          [0.014 * d, 0.943, -0.181, 0.014],
          [0.062 * d, 0.979, -0.19, 0.018],
          [0.097 * d, 0.967, -0.177, 0.016],
          [0.087 * d, 0.938, -0.182, 0.018],
          [0.015 * d, 0.931, -0.207, 0.014],
        ],
        portrait ? 7 : 4,
      );
      f.sweep(
        d < 0 ? 0xa78152 : 0xae8a62,
        [
          [0.014 * d, 0.936, -0.2, 0.013],
          [0.036 * d, 0.877, -0.208, 0.019],
          [0.082 * d, 0.827, -0.214, 0.024],
          [0.097 * d, 0.757 + d * 0.028, -0.221, 0.014],
        ],
        portrait ? 6 : 4,
      );
    }
    f.rock(border, 0, 0.94, -0.191, 0.065, 0.067, 0.06);
    f.rock(linen, 0, 0.94, -0.209, 0.057, 0.064, 0.042, 0.133, 0, 0.519);
    // Both loose ends move with the walking skirt.
  }
  function apron(f, portrait) {
    apronStrings(f, portrait);
    // Keep the pocket, wear patch and side bindings on the same
    // pleats as the flour-stained linen, down to its uneven lower edge.
    const profile = [
      [1.216, 0.122, 0.182],
      [0.965, 0.135, 0.195],
      [0.876, 0.151, 0.218],
      [0.793, 0.162, 0.248],
      [0.719, 0.175, 0.259],
      [0.643, 0.185, 0.263],
      [0.573, 0.193, 0.283],
      [0.493, 0.204, 0.296],
      [0.437, 0.211, 0.304],
      [0.402, 0.218, 0.309],
      [0.369, 0.22, 0.31],
    ];
    const F = (k, t, lift = 0) => {
      const [y, w, z] = profile[k],
        drape = Math.min(1, k * 0.417);
      const a = t * 9.134 + k * 0.173;
      return [
        t * w,
        y + drape * 0.008 * Math.sin(a),
        z + drape * (0.007 * Math.cos(1.56 * a) - t * t * 0.067) + lift,
      ];
    };
    const n = portrait ? 14 : 7;
    for (let k = 0; k < profile.length - 1; k++) {
      for (let j = 0; j < n; j++) {
        const t = (2 * j) / n - 1,
          r = t + 2 / n;
        const fabric = k >= 9 ? 0x72482c : k === 8 ? 0x9a7046 : k === 7 ? 0xa78963 : 0xba9e77;
        f.face(fabric, [F(k + 1, t), F(k + 1, r), F(k, r), F(k, t)]);
      }
      for (const d of both) f.beam(0x95633c, F(k, d), F(k + 1, d), 0.012);
    }
    f.face(0x8b6245, [F(5, -0.55, 0.026), F(5, 0.55, 0.026), F(3, 0.55, 0.034), F(3, -0.55, 0.034)]);
    for (const d of both) f.beam(0x674126, F(3, d * 0.55, 0.035), F(5, d * 0.55, 0.027), 0.011);
    f.beam(paper, F(3, -0.55, 0.034), F(3, 0.55, 0.034), 0.016);
    if (!portrait) return;
    for (const d of both)
      strap(
        f,
        [
          [0.146, 1.294, -0.125, 0.018],
          [0.151, 1.357, -0.062, 0.017],
          [0.164, 1.378, 0.038, 0.018],
          [0.158, 1.358, 0.098, 0.018],
          [0.147, 1.327, 0.146, 0.019],
          [0.129, 1.297, 0.182, 0.019],
          [0.115, 1.241, 0.191, 0.017],
          [0.115, 1.21, 0.19, 0.013],
        ],
        d,
        Art.hide(0x893b23),
        true,
      );
    for (let n = 0; n < 3; n++) {
      const t = -0.39 + n * 0.145;
      f.beam(saddle, F(3, t, 0.017), F(2, t - 0.071, 0.022), 0.019);
      f.rock(n === 1 ? gold : steel, ...F(2, t - 0.071, 0.022), 0.024, 0.038, 0.021);
    }
    for (const d of both) {
      if (d === 1)
        for (let j = 0; j < 10; j++) {
          const a = -0.89 + j * 0.179;
          f.beam(0xc5a574, F(9, a, 0.012), F(9, a + 0.116, 0.011), 0.004);
        }
      f.beam(saddle, F(8, d * 0.716, 0.011), F(7, d * 0.83, 0.013), 0.006);
      leaf(f, 0xba9967, 0x81562c, F(8, d * 0.716, 0.012), F(7, d * 0.615, 0.012), 0.021);
    }
  }
  // Flat straps are cut from the same station list as both rolled edges,
  // so the straps can turn over a shoulder without the stitching floating.
  function strap(f, tabs, d, material, portrait) {
    function edge(row, t, z = 0) {
      const [x, y, r, w, rise = 0.338, curve = -0.625] = tabs[row];
      const off = t * w;
      return [d * (x + off), y + off * rise, r + z + curve * off * Math.min(1, row / 4) - 0.004 * t * t];
    }
    for (let k = 1; k < tabs.length; k++) {
      for (const t of [-1, 0]) {
        const q = [edge(k - 1, t), edge(k, t), edge(k, t + 1), edge(k - 1, t + 1)];
        f.face(
          material,
          d < 0 ? q.reverse() : q,
          undefined,
          t ? [1.11, 0.798, 0.581, 0.796] : [0.597, 0.793, 1.224, 0.941],
        );
      }
    }
    for (const t of both) {
      f.sweep(
        leather,
        tabs.map((_, k) => [...edge(k, t), 0.0037]),
        portrait ? 5 : 3,
      );
      if (!portrait) continue;
      for (let k = 2; k < tabs.length - 1; k++) {
        const a = edge(k, t * 0.806, 0.0021),
          b = edge(k + 1, t * 0.806, 0.0021);
        for (const q of [0.17, 0.651]) {
          const spot = (u) => a.map((x, j) => x + (b[j] - x) * u);
          f.sweep(
            0x976c48,
            [
              [...spot(q), 0.00117],
              [...spot(q + 0.245), 0.00121],
            ],
            4,
          );
        }
      }
    }
    return edge;
  }
  function sling(f, i) {
    // The medical bag and rolled charts hang opposite the resident's
    // brooch. Slip the strap under the cravat and the compass.
    const edge = strap(
      f,
      [
        [0.164, 1.294, -0.135, 0.035],
        [0.185, 1.353, -0.068, 0.035],
        [0.182, 1.373, 0.013, 0.032, -0.27],
        [0.173, 1.342, 0.104, 0.031, -0.33],
        [0.147, 1.296, 0.179, 0.029, -0.439],
        [0.133, 1.254, 0.18, 0.028, -0.561],
        [0.112, 1.216, 0.176, 0.027, -0.646],
        [0.068, 1.174, 0.159, 0.026, -0.816],
        [0.019, 1.125, 0.158, 0.026, -0.861, -0.157],
        [-0.064, 1.042, 0.149, 0.026, -0.876, 0.119],
        [-0.159, 0.966, 0.085, 0.033, -0.916, 0.626],
        [-0.178, 0.931, 0.059, 0.044, -0.535, 0.756],
      ],
      -1,
      Art.hide(i === 2 ? 0x412622 : 0x362122),
      true,
    );
    brooch(f, bronze, i === 5 ? 0x397d76 : i === 4 ? 0x894431 : 0x96743b, ...edge(4, 0, 0.007), 0.037);
    for (const t of both) f.rock(bronze, ...edge(5, t * 0.621, 0.004), 0.008, 0.009, 0.009);
  }
  // A working harness lies flat against the shoulder and ends under the
  // breastplate pin. Each edge follows the same stitching line as the buckle.
  function harness(f, d, guard, portrait) {
    const material = Art.hide(guard ? 0x48291e : 0x563225);
    const tabs = [
      [0.174, 1.306, -0.154, 0.022],
      [0.187, 1.365, -0.079, 0.021],
      [0.189, 1.387, 0.035, 0.024],
      [0.171, 1.354, 0.125, 0.024],
      [0.149, 1.31, 0.172, 0.024],
      [0.131, 1.277, 0.192, 0.023],
      [0.117, 1.241, 0.205, 0.022],
      [0.113, 1.211, 0.211, 0.016],
      [0.113, 1.201, 0.208, 0.007],
    ];
    const edge = strap(f, tabs, d, material, portrait);
    f.rock(bronze, ...edge(7, 0, 0.003), 0.021, 0.018, 0.014);
    if (!portrait) return;
    const buckle = alloy(0x977246);
    for (const j of [4, 5]) {
      f.sweep(
        buckle,
        [
          [-1.17, 0.004],
          [0, 0.011],
          [1.17, 0.004],
        ].map(([t, z]) => [...edge(j, t, z), 0.0042]),
        6,
      );
    }
    for (const t of both)
      f.sweep(
        buckle,
        [
          [...edge(4, t * 1.17, 0.004), 0.0042],
          [...edge(5, t * 1.17, 0.004), 0.0042],
        ],
        6,
      );
    f.sweep(
      bronze,
      [
        [...edge(4, 0, 0.012), 0.0021],
        [...edge(5, 0, 0.012), 0.0021],
      ],
      5,
    );
    f.rock(buckle, ...edge(6, 0, 0.005), 0.011, 0.011, 0.009);
  }
  function shawl(f, guard, portrait) {
    const cloth = guard ? 0x1e324e : 0x8f5522,
      light = guard ? 0x304864 : 0xa76d30;
    const count = portrait ? 28 : 14,
      rows = portrait ? 5 : 3;
    const spot = (u, v) => {
      const a = (u - 0.5) * pi * 1.24,
        side = Math.sin(a),
        c = Math.cos(a);
      const band = 1 - v;
      const drape = 0.0057 * Math.sin(6.62 * u + 0.29) + (guard ? 0.0049 : 0.0124) * side;
      const fold = Math.sin(10.17 * v + u * 3.32) * 0.0057;
      return [
        side * (0.136 + 0.065 * band + fold),
        1.388 - 0.018 * c * c - (guard ? 0.048 : 0.071) * band * c * c + 0.033 * v * side * side + drape,
        c * (0.147 + 0.074 * band + fold) + 0.009,
      ];
    };
    for (let k = 0; k < count; k++)
      for (let j = 0; j < rows; j++) {
        const a = k / count,
          b = (k + 1) / count,
          r = j / rows,
          t = (j + 1) / rows;
        const paint = j === rows - 1 ? light : cloth;
        f.face(
          paint,
          [spot(a, r), spot(b, r), spot(b, t), spot(a, t)],
          undefined,
          [0.689, 0.89, 1.13, 0.938],
        );
      }
    for (const v of portrait ? [0, 0.423, 0.856, 1] : [0, 1]) {
      const path = Array.from({ length: count + 1 }, (_, j) => [
        ...spot(j / count, v),
        v === 1 ? 0.0073 : 0.0047,
      ]);
      f.sweep(v === 0 ? leather : v === 1 ? cloth : light, path, portrait ? 5 : 3);
    }
    if (!portrait) return;
    const dye = guard ? 0x726044 : 0xba8750;
    for (let j = 3; j < count - 3; j++) {
      const l = j / count,
        r = (j + 0.603) / count;
      f.sweep(
        dye,
        [
          [...spot(l, 0.14), 0.0017],
          [...spot(r, 0.156), 0.0018],
        ],
        3,
      );
    }
  }
  function watchcoat(f, i, portrait) {
    const guard = i === 0;
    const rim = alloy(guard ? 0x8b7352 : 0x987148);
    const under = alloy(guard ? 0x252d34 : 0x342c29);
    const plateColor = guard ? steel : alloy(0x54463e);
    const n = portrait ? 36 : 14;
    // Dark backing below the sliding lames. Each subsequent ring
    // overlaps the lower one and leaves an unbroken line of reflected sky.
    plate(
      f,
      under,
      [
        [0.978, 0.183, 0.146, 0.03, 0, 0.012],
        [1.068, 0.192, 0.152, 0.03, 0, 0.013],
        [1.137, 0.203, 0.161, 0.024, 0, 0.012],
        [1.213, 0.226, 0.179, 0.012, 0, 0.016],
        [1.283, 0.218, 0.164, 0.006, 0, 0.013],
        [1.342, 0.142, 0.122, 0.013],
      ],
      n,
    );
    for (let k = 0; k < 3; k++) {
      const a = 1.032 + k * 0.073,
        h = 0.033 - 0.002 * k;
      const w = 0.214 + 0.0143 * k,
        r = 0.17 + 0.0138 * k;
      const layer = plate(
        f,
        plateColor,
        [
          [a, w, r, h, 0.013, 0.016],
          [a + 0.013, w + 0.002, r + 0.002, h, 0.013, 0.017],
          [a + 0.03, w - 0.001, r - 0.001, h, 0.011, 0.016],
          [a + 0.105, w - 0.007, r - 0.007, h, 0.011, 0.012],
        ],
        n,
      );
      layer.edge(0, under, 0.0069);
      if (portrait) layer.edge(1, k === 1 ? bronze : rim, 0.00206, -1.5, 1.5);
      const keel = [0, 1, 2, 3].map((j) => [...layer.point(j, 0, 0.0014), j === 3 ? 0.0057 : 0.0081]);
      f.sweep(guard ? alloy(0x596572) : bronze, keel, 5);
      for (const d of both) {
        for (const t of [0.784, 1.079]) {
          const spot = layer.point(2, t * d, 0.002);
          if (portrait) f.rock(under, ...spot, 0.022, 0.022, 0.019);
          f.rock(t < 1 ? rim : bronze, ...layer.point(2, t * d, 0.007), 0.012, 0.013, 0.012);
        }
        if (!portrait) continue;
        // Shallow flutes following the steel. A bent raised lip remains
        // darker than the exposed shoulder, even in midday sun.
        for (const a of [0.027, 0.418, 0.684]) {
          const bend = [0, 1, 2, 3].map((j) => [
            ...layer.point(j, d * (a + 0.046 * j), 0.0012),
            j === 0 ? 0.0013 : j === 3 ? 0.0005 : 0.0033,
          ]);
          f.sweep(a < 0.07 ? under : alloy(guard ? 0x445461 : 0x64544c), bend, 4);
        }
      }
    }
    const gorget = plate(
      f,
      under,
      [
        [1.298, 0.236, 0.204, 0.084, 0.072, 0.014],
        [1.315, 0.226, 0.196, 0.081, 0.046, 0.014],
        [1.342, 0.178, 0.166, 0.047, 0.036, 0.012],
        [1.385, 0.132, 0.133, 0.024, 0.026, 0.004],
        [1.408, 0.134, 0.131, 0.031, 0.038, 0.003],
      ],
      n,
    );
    gorget.edge(0, rim, 0.0045);
    gorget.edge(4, bronze, 0.0032);
    f.turn(
      Art.links(0x364047),
      0,
      0,
      0,
      [
        [1.338, 0.137],
        [1.401, 0.129],
        [1.421, 0.109],
      ],
      0.947,
      14,
    );
    if (portrait) {
      gorget.edge(1, alloy(0x555952), 0.0029, -1.28, 1.28);
      for (const j of [2, 3]) gorget.edge(j, under, 0.0047, -1.879, 1.879);
      // Padded neck roll. Corduroy folds sit behind the steel plates.
      for (let k = 0; k < 2; k++) {
        const line = [];
        for (let l = 0; l <= 24; l++) {
          const a = (l / 24 - 0.5) * pi * 1.14;
          line.push([
            0.129 * Math.sin(a),
            1.403 + 0.009 * k - 0.018 * Math.cos(2 * a) + 0.002 * Math.sin(4 * a),
            0.109 * Math.cos(a),
            0.0087 - 0.0026 * k,
          ]);
        }
        f.sweep(k ? leather : Art.pelt(guard ? 0x32425b : 0x6b3b24), line, 6);
      }
      f.rock(steel, ...gorget.line(1.197, 0, 0.005), 0.038, 0.052, 0.009);
      f.rock(bronze, ...gorget.line(1.197, 0, 0.009), 0.027, 0.033, 0.011);
      f.rock(under, ...gorget.line(1.197, 0, 0.015), 0.015, 0.017, 0.009);
    }
    for (const d of both) {
      f.rock(rim, ...gorget.point(1, d * 0.799, 0.005), 0.016, 0.016, 0.016);
      if (portrait) {
        for (let k = 0; k < 4; k++) {
          const t = 0.137 + k * 0.135;
          const a = gorget.line(1.114, d * t, 0.004),
            b = gorget.line(1.397, d * (t + 0.069), 0.006);
          f.sweep(
            k < 3 ? rim : bronze,
            [
              [...a, 0.00131],
              [...b, 0.00247],
            ],
            4,
          );
        }
      }
      harness(f, d, guard, portrait);
    }
    shawl(f, guard, portrait);
    brooch(f, rim, guard ? 0x305163 : 0x661d16, -0.117, 1.256, 0.207, 0.03);
    // Three pointed, leather-backed faulds emphasize the break at the
    // waist. Their skirt follows the existing moving coat in a stride.
    f.turn(
      Art.links(0x46505b),
      0,
      0,
      0,
      [
        [0.565, 0.234],
        [0.738, 0.226],
      ],
      0.782,
      14,
    );
    for (const d of both) {
      for (let k = 0; k < 2; k++) {
        const y = 0.704 + 0.101 * k,
          r = 0.252 - 0.027 * k;
        const p = (a, h, z) => [d * r * Math.sin(a), y + h, 0.79 * r * Math.cos(a) + z];
        const a = p(0.154, -0.02, 0.019),
          b = p(1.14, 0.01, 0.019),
          c = p(1.081, 0.124, 0.006),
          e = p(0.172, 0.113, 0.003);
        const m = p(0.661, 0.041, 0.027);
        const boundary = [a, p(0.661, -0.051, 0.024), b, c, p(0.661, 0.118, 0.014), e, a];
        for (let j = 0; j < boundary.length - 1; j++) {
          const side = [m, boundary[j], boundary[j + 1]];
          f.face(j % 2 ? under : plateColor, d > 0 ? side : side.reverse());
        }
        f.sweep(
          rim,
          [a, p(0.661, -0.051, 0.024), b].map((q) => [...q, 0.0045]),
          4,
        );
        f.rock(gold, ...m, 0.014, 0.014, 0.013);
      }
    }
  }
  function spaulders(f, i, d, portrait) {
    const rim = alloy(i === 0 ? 0xa78f6a : 0xb18656);
    const backing = alloy(0x252d34),
      face = i === 0 ? steel : alloy(0x50443e);
    const n = portrait ? 20 : 12;
    for (let k = 0; k < 3; k++) {
      const y = -0.159 + 0.058 * k,
        r = 0.112 + 0.013 * k;
      const panel = plate(
        f,
        k === 1 ? backing : face,
        k === 2
          ? [
              [y, r, 0.147, 0.017],
              [0.013, 0.129, 0.134, 0.009],
              [0.067, 0.094, 0.101],
              [0.089, 0.044, 0.057],
              [0.093, 0, 0],
            ]
          : [
              [y, r, r + 0.009, 0.021],
              [y + 0.014, r - 0.004, r + 0.006, 0.021],
              [y + 0.078, r - 0.012, r - 0.007, 0.017],
            ],
        n,
      );
      panel.edge(0, k === 1 ? leather : backing, 0.0069);
      if (portrait) {
        const edge = [];
        for (let j = 0; j <= 15; j++) {
          const t = d * (j * 0.204 - 0.157);
          edge.push([...panel.line(k === 2 ? 0.183 : 0.791, t, 0.002), 0.0021]);
        }
        f.sweep(k === 1 ? bronze : rim, edge, 4);
      }
      f.rock(rim, ...panel.point(1, d * 1.278, 0.002), 0.018, 0.023, 0.02);
      if (portrait) {
        for (const a of [0.298, 0.592, 2.274])
          f.rock(rim, ...panel.point(1, d * a, 0.002), 0.011, 0.011, 0.011);
        if (k === 2)
          for (let a = 0; a < 3; a++) {
            const t = d * (0.367 + a * 0.512);
            f.sweep(
              a === 1 ? bronze : backing,
              [0, 1, 2, 3, 4].map((j) => [...panel.point(j, t, 0.002), 0.003]),
              5,
            );
          }
      }
    }
  }
  // Dock work calls for a short, split coat, the apothecary and the
  // tailor wear longer walking gowns, the baker has a heavy wool skirt.
  function tails(f, i, style, portrait) {
    const [, , , coat, trim, lining] = style;
    const skirt = i === 1,
      armor = i === 0 || i === 3;
    const cut = [0.618, 0.231, 0.464, 0.621, 0.517, 0.649][i];
    const w = [0.25, 0.276, 0.267, 0.25, 0.262, 0.253][i];
    const ratio = skirt ? 0.925 : armor ? 0.751 : 0.791;
    const pattern = [
      [cut, w - 0.002, 0.66],
      [cut + 0.034, w, 0.881],
      [cut + 0.072, w - 0.003, 1.115],
      ...(skirt
        ? [
            [0.438, 0.268, 1.267],
            [0.631, 0.251, 1.093],
          ]
        : cut < 0.5
          ? [[0.619, 0.26, 1.098]]
          : []),
      [0.769, 0.239, 0.687],
      [0.839, 0.218, 0.77],
      [0.913, 0.183, 0.337],
      [0.968, 0.166, 0.014],
    ];
    if (portrait) Art.visage.fabric(f, Art.pelt(coat), pattern, 0, 0, 0, 0, 0, 14, 0, ratio);
    else f.turn(coat, 0, 0, 0, pattern, ratio, 14);
    const hem = portrait ? 31 : 14;
    const path = (y, z, r) => {
      const line = [];
      for (let k = 0; k <= hem; k++) {
        const a = (tau * k) / hem;
        const t = w + 0.003 + 0.004 * Math.cos(7 * a);
        line.push([t * Math.sin(a), cut + y + 0.004 * Math.cos(7 * a), (t * ratio + z) * Math.cos(a), r]);
      }
      return line;
    };
    f.sweep(armor ? leather : lining, path(0.009, 0.004, 0.013), 5);
    f.sweep(armor ? bronze : trim, path(0.023, 0.003, 0.0047), 5);
    if (portrait && !armor) {
      for (const d of both) {
        const seam = [
          [d * 0.17, 0.942, 0.058, 0.004],
          [d * 0.204, 0.839, 0.072, 0.007],
          [d * 0.216, 0.775, 0.096, 0.006],
          [d * w * 0.92, cut + 0.082, w * 0.362, 0.004],
        ];
        f.sweep(lining, seam, 5);
      }
      f.sweep(lining, path(0.047, 0.004, 0.0031), 5);
    }
    if (skirt || armor) return;
    for (const d of both) {
      const top = [d * 0.017, 0.931, 0.156],
        bottom = [d * 0.053, cut + 0.029, w * ratio + 0.013];
      const mid = [d * 0.035, 0.761, 0.202];
      f.sweep(
        lining,
        [
          [...top, 0.012],
          [...mid, 0.016],
          [...bottom, 0.009],
        ],
        5,
      );
      for (let j = 0; j < (portrait ? 5 : 2); j++) {
        const t = (j + 0.55) / (portrait ? 5 : 2);
        const p = [top[0] + d * 0.02 * t, 0.93 - 0.162 * t, 0.166 + 0.052 * t];
        f.rock(bronze, ...p, 0.014, 0.017, 0.014);
      }
    }
  }
  function coatPocket(f, portrait) {
    // Round the lower corners away from the wrist. Fastener, seam
    // and belt loops are attached to the flap instead of hovering in front.
    for (const x of [-0.172, -0.213]) {
      f.beam(leather, [x, 0.951, 0.083], [x, 0.831, 0.135], 0.026, 0.019);
    }
    const x = -0.189,
      z = 0.155;
    f.box(saddle, x, 0.832, 0.106, 0.131, 0.126, 0.087);
    f.turn(
      saddle,
      x,
      0.786,
      0.116,
      [
        [-0.036, 0.039],
        [0, 0.063],
        [0.058, 0.068],
      ],
      0.614,
      9,
    );
    const flap = [
      [x - 0.07, 0.889, z],
      [x - 0.061, 0.827, z + 0.009],
      [x, 0.803, z + 0.016],
      [x + 0.061, 0.827, z + 0.009],
      [x + 0.07, 0.889, z],
    ];
    const cap = [x, 0.912, z - 0.068];
    f.face(leather, flap, [
      [0, 1],
      [0.1, 0.18],
      [0.5, 0],
      [0.9, 0.18],
      [1, 1],
    ]);
    f.face(leather, [flap[0], flap[4], cap]);
    f.rock(bronze, x, 0.831, z + 0.021, 0.031, 0.035, 0.018);
    f.rock(gold, x, 0.832, z + 0.028, 0.015, 0.019, 0.013);
    if (portrait)
      f.sweep(
        saddle,
        flap.map((p) => [...p, 0.0035]),
        5,
      );
  }
  function satchel(f, i, portrait) {
    const map = i === 5;
    const fabric = Art.hide(map ? 0x70462b : 0x513221);
    // A waxed field case with curved flap and a pair of worn buckles.
    f.box(fabric, 0, 1.067, -0.207, 0.361, 0.398, 0.186);
    f.turn(
      leather,
      0,
      0.876,
      -0.219,
      [
        [-0.038, 0.142],
        [0.003, 0.184],
        [0.036, 0.192],
      ],
      0.489,
      12,
    );
    f.turn(
      saddle,
      0,
      1.241,
      -0.219,
      [
        [-0.042, 0.191],
        [0.029, 0.189],
        [0.083, 0.161],
      ],
      0.536,
      12,
    );
    const seam = [
      [-0.182, 1.258, -0.296],
      [-0.163, 1.147, -0.311],
      [0, 1.113, -0.324],
      [0.163, 1.147, -0.311],
      [0.182, 1.258, -0.296],
    ];
    for (let k = 1; k < seam.length; k++) f.face(leather, [seam[k], seam[k - 1], [0, 1.297, -0.326]]);
    f.sweep(
      fabric,
      seam.map((p) => [...p, 0.012]),
      5,
    );
    for (const d of both) {
      const x = 0.104 * d;
      const strap = [
        [x, 0.86, -0.281, 0.018],
        [x, 0.976, -0.311, 0.021],
        [x, 1.149, -0.323, 0.021],
        [x, 1.254, -0.321, 0.019],
        [x, 1.308, -0.269, 0.016],
      ];
      f.sweep(leather, strap, 5);
      f.box(bronze, x, 1.074, -0.322, 0.054, 0.053, 0.017);
      f.box(fabric, x, 1.073, -0.337, 0.026, 0.034, 0.014);
      if (portrait) {
        f.box(gold, x, 1.081, -0.348, 0.048, 0.005, 0.014);
        for (let k = 0; k < 4; k++) f.rock(ink, x, 1.022 - k * 0.026, -0.331, 0.009, 0.009, 0.011);
        f.rod(bronze, 0.177 * d, 1.156, -0.298, 0.013, 0.041, 0.014);
        f.sweep(
          fabric,
          [
            [d * 0.19, 0.991, -0.225, 0.009],
            [d * 0.14, 1.278, -0.173, 0.016],
            [d * 0.12, 1.361, -0.084, 0.021],
          ],
          6,
        );
      }
    }
    if (map && portrait) {
      f.sweep(
        Art.pelt(0x23393d),
        [
          [-0.19, 0.993, -0.338, 0.04],
          [0, 0.979, -0.332, 0.038],
          [0.187, 0.993, -0.338, 0.036],
        ],
        12,
      );
      for (const d of both) f.hoop(bronze, d * 0.103, 0.987, -0.334, 0.043, 0.005, 0, pi * 0.5, 0, 12);
    }
  }
  function lapels(f, i, style, portrait) {
    const [, , , coat, trim, lining] = style;
    const herbal = i === 2,
      tailor = i === 4;
    const wool = Art.pelt(herbal ? 0x364938 : tailor ? 0x491e27 : 0x1c3239);
    const highlights = herbal ? 0x626144 : tailor ? 0x63333c : 0x345052;
    if (herbal) {
      // A split, pointed storm cowl covers the satchel straps.
      const wrap = plate(
        f,
        wool,
        [
          [1.272, 0.241, 0.197, 0.137, 0.082, 0.026],
          [1.297, 0.238, 0.191, 0.105, 0.071, 0.021],
          [1.356, 0.17, 0.152, 0.034, 0.031, 0.009],
          [1.406, 0.134, 0.109, 0.019, 0.022, 0.007],
        ],
        portrait ? 30 : 14,
      );
      wrap.edge(0, highlights, 0.0087);
      wrap.edge(1, lining, 0.0056);
      wrap.edge(3, trim, 0.0041);
      for (const d of both) {
        for (let j = 0; j < (portrait ? 5 : 2); j++) {
          const a = d * (0.194 + j * 0.226);
          const seam = [0, 1, 2, 3].map((k) => [...wrap.point(k, a * (1 - 0.023 * k), 0.003), 0.0021]);
          f.sweep(j % 2 ? lining : highlights, seam, 4);
        }
        const a = wrap.point(0, d * 0.32, 0.007);
        leaf(f, bronze, trim, a, wrap.point(2, d * 0.077, 0.006), 0.009);
      }
      // Tarnished bronze stems. The tips follow the two folded
      // sections of the hood instead of projecting through the chin.
      f.sweep(
        bronze,
        [
          [0, 1.174, 0.231, 0.003],
          [-0.038, 1.219, 0.214, 0.005],
          [-0.061, 1.273, 0.188, 0.004],
        ],
        5,
      );
      for (let j = 0; j < 4; j++) {
        const x = -0.019 - 0.011 * j,
          y = 1.194 + 0.019 * j,
          z = 0.226 - 0.0081 * j;
        const d = j % 2 ? 1 : -1;
        leaf(
          f,
          Art.lacquer(0x406e53),
          alloy(0x938354),
          [x, y, z],
          [x + 0.051 * d, y + 0.03, z - 0.014],
          0.011,
        );
      }
    } else if (tailor) {
      f.turn(
        wool,
        0,
        0,
        -0.017,
        [
          [1.206, 0.218],
          [1.303, 0.233],
          [1.37, 0.151],
          [1.407, 0.124],
        ],
        0.756,
        16,
      );
      for (const d of both) {
        const a = [d * 0.129, 1.411, 0.036],
          b = [d * 0.192, 1.327, 0.112],
          c = [d * 0.056, 1.119, 0.158],
          e = [d * 0.091, 1.308, 0.153],
          g = [d * 0.076, 1.236, 0.164];
        f.face(lining, [a, b, e]);
        f.face(wool, [b, c, e]);
        f.face(highlights, [a, e, g]);
        f.sweep(
          highlights,
          [
            [...a, 0.013],
            [...e, 0.016],
            [...c, 0.009],
          ],
          5,
        );
        if (!portrait)
          f.sweep(
            Art.pelt(0xa49375),
            [
              [d * 0.074, 1.396, 0.093, 0.019],
              [d * 0.063, 1.322, 0.155, 0.036],
              [d * 0.039, 1.263, 0.183, 0.028],
              [d * 0.016, 1.222, 0.174, 0.017],
            ],
            6,
          );
      }
      brooch(f, bronze, 0x682626, 0, 1.215, portrait ? 0.223 : 0.201, 0.041);
      if (portrait) {
        // A steel needle and two differently wound spools in the loop.
        for (const d of both) {
          const x = d * 0.041;
          f.rod(d < 0 ? 0x744224 : 0x93383a, x, 0.852, 0.17, 0.056, 0.086, 0.054, 0, 0, 0.139 * d);
          for (const h of [-0.042, 0.042])
            f.rod(bronze, x - h * 0.139 * d, 0.852 + h, 0.17, 0.063, 0.009, 0.063, 0, 0, 0.139 * d);
        }
        f.beam(steel, [0.022, 0.834, 0.208], [0.051, 0.97, 0.242], 0.006);
      }
    } else {
      // Storm leather collar, raised behind the ear. The navigation
      // rose and the spyglass remain the only polished surfaces here.
      const coatEdge = plate(
        f,
        Art.hide(0x203536),
        [
          [1.239, 0.222, 0.176, 0.093, 0.036],
          [1.303, 0.246, 0.181, 0.064, 0.035],
          [1.371, 0.206, 0.152, 0.056, -0.042],
          [1.405, 0.203, 0.15, 0.064, -0.057],
        ],
        portrait ? 28 : 14,
      );
      coatEdge.edge(1, lining, 0.009);
      coatEdge.edge(3, leather, 0.009);
      if (portrait) {
        // Storm leather with a brass vine. Both ends run underneath the
        // belt or the seam, including when the navigator turns away.
        for (const d of both) {
          const point = (t, h = 0) => coatEdge.line(1.65 + 0.711 * t + h, d * (0.312 + 1.033 * t), 0.0096);
          const cord = Array.from({ length: 19 }, (_, k) => [...point(k / 18), 0.0029]);
          f.sweep(0x81623d, cord, 6);
          for (let k = 0; k < 5; k++) {
            const t = 0.047 + 0.171 * k;
            leaf(f, bronze, 0x977449, point(t), point(t + 0.136, k % 2 ? 0.255 : -0.252), 0.0049);
          }
        }
      } else
        f.sweep(
          0x967647,
          [
            [-0.179, 1.33, 0.087, 0.021],
            [-0.094, 1.293, 0.151, 0.022],
            [0.044, 1.321, 0.149, 0.018],
            [0.179, 1.351, 0.056, 0.013],
          ],
          7,
        );
    }
  }
  // The scabbard hangs from a leather frog, outside the flexible coat.
  // Sway the whole fitting about the belt instead of bending the blade
  // with the moving knee.
  function hanger(body, portrait, duty) {
    const f = new Form(),
      n = portrait ? 10 : 6;
    const rim = alloy(0x856e4e),
      iron = alloy(0x222c34);
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [-0.616, 0],
        [-0.578, 0.024],
        [-0.44, 0.028],
        [-0.08, 0.034],
        [-0.061, 0.033],
      ],
      0.55,
      n,
    );
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.629, 0.002],
        [-0.619, 0.018],
        [-0.592, 0.028],
        [-0.555, 0.027],
      ],
      0.694,
      n,
    );
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.107, 0.031],
        [-0.098, 0.037],
        [-0.061, 0.041],
        [-0.054, 0.036],
      ],
      0.631,
      n,
    );
    f.turn(
      saddle,
      0,
      0,
      0,
      [
        [-0.049, 0.018],
        [-0.019, 0.015],
        [0.064, 0.017],
        [0.092, 0.022],
      ],
      0.927,
      n,
    );
    f.turn(
      rim,
      0,
      0,
      0,
      [
        [0.086, 0.017],
        [0.097, 0.024],
        [0.109, 0.022],
        [0.116, 0.006],
      ],
      0.818,
      n,
    );
    f.rock(iron, 0, 0.114, 0, 0.026, 0.021, 0.023);
    f.sweep(
      steel,
      [
        [-0.086, -0.063, 0, 0.009],
        [-0.081, -0.041, 0, 0.007],
        [-0.036, -0.039, 0, 0.012],
        [0, -0.041, 0, 0.015],
        [0.048, -0.046, 0, 0.011],
        [0.077, -0.032, 0, 0.008],
        [0.084, -0.023, 0, 0.009],
      ],
      n,
    );
    for (const d of both) {
      f.rock(bronze, d * 0.085, d * 0.02 - 0.043, 0, 0.022, 0.019, 0.023);
      f.rock(rim, 0, -0.042, d * 0.012, 0.041, 0.026, 0.009);
      f.sweep(
        saddle,
        [
          [-0.057, 0.022, 0.006 * d, 0.012],
          [0.027, -0.038, 0.021 * d, 0.013],
          [0.033, -0.073, 0.013 * d, 0.015],
          [0.012, -0.106, 0.025 * d, 0.012],
          [-0.05, -0.027, 0.017 * d, 0.015],
        ],
        5,
      );
      if (!portrait) continue;
      f.sweep(
        bronze,
        [
          [d * 0.025, -0.113, 0.014, 0.0028],
          [d * 0.018, -0.559, 0.009, 0.0016],
        ],
        4,
      );
      f.rock(iron, 0, -0.041, 0.016 * d, 0.016, 0.018, 0.014);
      f.rock(rim, 0.03, -0.073, d * 0.025, 0.009, 0.009, 0.008);
    }
    if (portrait) {
      for (const h of [-0.574, -0.103, -0.061]) {
        const w = h < -0.28 ? 0.029 : 0.038;
        f.turn(
          bronze,
          0,
          h,
          0,
          [
            [-0.004, w],
            [0, w + 0.002],
            [0.003, w],
          ],
          0.692,
          n,
        );
      }
      const line = [];
      for (let k = 0; k <= 54; k++)
        line.push([0.016 * Math.sin(k * 0.854), -0.022 + 0.00187 * k, 0.016 * Math.cos(k * 0.854), 0.0021]);
      f.sweep(leather, line, 4);
    }
    // On patrol the crossguard runs fore-and-aft along the hip. A
    // transverse guard would go directly through a swinging vambrace.
    const group = mount(body, f, duty ? 0.188 : 0.186, 1.036, duty ? -0.032 : -0.014);
    group.name = "watch-hanger";
    return (step) => {
      group.rotation.set(
        0.617 + 0.137 * step,
        duty ? -1.364 : 0.078,
        (duty ? 0.156 : 0.124) + 0.037 * step,
        duty ? "ZXY" : "XYZ",
      );
    };
  }
  function mantle(f, coat, lining, portrait, guard) {
    // The two hanging panels split below the belt. A little worn thread
    // catches light at the edge, without a solid metal strip on the hem.
    const n = portrait ? 13 : 5,
      r = portrait ? 8 : 4;
    for (const d of both) {
      const point = (u, t) => {
        const fold = Math.sin(15.34 * u + 0.91 * d + 0.93 * t) * (0.013 + 0.012 * t) * Math.min(1, 5 * u);
        return [
          d * ((0.224 + 0.031 * t) * u + 0.014 * Math.max(0, 2 * t - 1) ** 2),
          1.353 - 0.067 * u * u - 0.849 * t + 0.058 * u * u * t + 0.14 * fold,
          -0.223 + 0.104 * u * u - 0.066 * t - 0.029 * u * t + fold,
        ];
      };
      for (let j = 1; j <= r; j++)
        for (let k = 1; k <= n; k++) {
          const a = (k - 1) / n,
            b = k / n,
            h = (j - 1) / r,
            t = j / r;
          const c =
            d < 0
              ? [point(a, h), point(a, t), point(b, t), point(b, h)]
              : [point(b, h), point(b, t), point(a, t), point(a, h)];
          f.face(k === n ? lining : coat, c, undefined, [
            1.049 - 0.317 * h,
            0.728 - 0.299 * t,
            0.891 - 0.399 * t,
            0.94 - 0.317 * h,
          ]);
        }
      // Lay the ship and the pilot star on the exact triangles of the
      // drape. Near and far geometry have different folds at the same UV.
      const pointOnFold = (x, y, w) => {
        const row = Math.floor(y * r),
          col = Math.floor(x * n);
        const l = col / n,
          h = row / r;
        const a = d < 0 ? l : l + 1 / n,
          b = d < 0 ? l + 1 / n : l;
        const t = d < 0 ? x * n - col : 1 - x * n + col,
          v = y * r - row;
        const hinge = point(a, h),
          opposite = point(b, h + 1 / r);
        const other = t <= v ? point(a, h + 1 / r) : point(b, h);
        const q = hinge.map(
          (p, k) => p * (1 - Math.max(t, v)) + opposite[k] * Math.min(t, v) + other[k] * Math.abs(t - v),
        );
        q[2] -= w * 0.64;
        return [...q, w];
      };
      const thread = (ink, path, w) => {
        const out = [pointOnFold(...path[0], w)];
        for (let j = 1; j < path.length; j++) {
          const [x, y] = path[j - 1],
            [s, t] = path[j];
          const count = Math.ceil(Math.max(Math.abs(x - s) * n, Math.abs(y - t) * r)) || 1;
          for (let k = 1; k <= count; k++)
            out.push(pointOnFold(x + ((s - x) * k) / count, y + ((t - y) * k) / count, w));
        }
        f.sweep(ink, out, portrait ? 4 : 3);
      };
      const flax = guard ? 0xb4925d : 0xad8052;
      thread(
        flax,
        [
          [0, 0.075],
          [0.593, 0.174],
          [0, 0.331],
        ],
        0.0057,
      );
      thread(
        flax,
        [
          [0, 0.092],
          [0, 0.273],
        ],
        0.0056,
      );
      if (guard) {
        // The watch captain carries a two-sailed cutter.
        thread(
          flax,
          [
            [0.061, 0.143],
            [0.283, 0.209],
            [0.057, 0.204],
          ],
          0.0081,
        );
        thread(
          flax,
          [
            [0.331, 0.226],
            [0.192, 0.247],
            [0, 0.251],
          ],
          0.0094,
        );
      } else {
        thread(
          flax,
          [
            [0, 0.133],
            [0.118, 0.177],
            [0.412, 0.19],
            [0.1, 0.208],
            [0, 0.254],
          ],
          0.0074,
        );
      }
      if (portrait) {
        thread(
          0x74543a,
          [
            [0, 0.056],
            [0.706, 0.172],
            [0, 0.365],
          ],
          0.0038,
        );
        thread(
          0x896a40,
          [
            [0.009, 0.376],
            [0.496, 0.232],
            [0.711, 0.229],
          ],
          0.0027,
        );
      }
      const seam = (t, w) => Array.from({ length: n + 1 }, (_, j) => [...point(j / n, t), w]);
      f.sweep(lining, seam(1, 0.009), 4);
      if (portrait) {
        f.sweep(0x946c45, seam(0.977, 0.0038), 4);
        f.sweep(
          lining,
          Array.from({ length: r + 1 }, (_, j) => [...point(1, j / r), 0.0067]),
          4,
        );
        f.sweep(
          0x906540,
          Array.from({ length: r + 1 }, (_, j) => [...point(1 - 1 / n, j / r), 0.0036]),
          4,
        );
        for (let k = 1; k < n; k++) {
          const a = point((k - 0.43) / n, 0.938),
            b = point(k / n, 0.949);
          f.sweep(
            k % 3 ? 0x71533a : 0x806443,
            [
              [...a, 0.0014],
              [...b, 0.0014],
            ],
            3,
          );
        }
      }
    }
  }
  function clasp(f, portrait) {
    const rim = alloy(0x95764a);
    const shape = [
      [-0.057, -0.017],
      [-0.055, -0.026],
      [-0.039, -0.03],
      [0.025, -0.03],
      [0.052, -0.025],
      [0.059, -0.012],
      [0.059, 0.014],
      [0.052, 0.026],
      [0.032, 0.03],
      [-0.039, 0.03],
      [-0.054, 0.027],
      [-0.057, 0.016],
      [-0.057, -0.017],
    ];
    f.sweep(
      rim,
      shape.map(([x, y]) => [x, 0.926 + y, 0.18 - 0.97 * x * x, 0.0063]),
      portrait ? 7 : 4,
    );
    f.sweep(
      steel,
      [
        [-0.013, 0.896, 0.182, 0.0043],
        [-0.013, 0.956, 0.182, 0.0043],
      ],
      5,
    );
    f.sweep(
      bronze,
      [
        [-0.013, 0.926, 0.181, 0.005],
        [0.052, 0.926, 0.19, 0.0054],
        [0.063, 0.926, 0.18, 0.003],
      ],
      5,
    );
    f.box(saddle, -0.053, 0.926, 0.17, 0.146, 0.041, 0.014);
    if (!portrait) return;
    for (let k = 0; k < 3; k++) f.rock(0x140d0d, -0.033 - 0.02 * k, 0.926, 0.178, 0.006, 0.007, 0.003);
    for (const d of both) {
      const strap = Array.from({ length: 13 }, (_, k) => {
        const t = k * 0.126;
        return [0.201 * Math.sin(t) * d, 0.925 + d * 0.024, 0.167 * Math.cos(t), 0.0024];
      });
      f.sweep(0x84553c, strap, 4);
      f.rock(bronze, 0.102 * d, 0.927, 0.148, 0.014, 0.014, 0.009);
      f.box(leather, d * 0.077, 0.925, 0.169, 0.023, 0.076, 0.017, 0, 0.469 * d);
    }
  }
  function compass(f, portrait) {
    // Correct for the coat cutter's different chest and waist grades.
    const n = portrait ? 34 : 14,
      ash = alloy(0x1f343b);
    const spot = (a, r, z) => [r * 1.276 * Math.sin(a), 1.15 + r * 0.944 * Math.cos(a), z];
    const ring = (r, z, w) => Array.from({ length: n + 1 }, (_, k) => [...spot((tau * k) / n, r, z), w]);
    f.sweep(bronze, ring(0.052, 0.214, 0.0064), portrait ? 7 : 4);
    f.sweep(steel, ring(0.041, 0.216, 0.0051), 4);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        b = ((j + 1) * tau) / n;
      f.face(ash, [spot(a, 0.053, 0.214), spot(b, 0.053, 0.214), spot(0, 0, 0.214)]);
    }
    for (let j = 0; j < 8; j++) {
      const a = (j * pi) / 4;
      leaf(
        f,
        j % 2 ? bronze : pearl,
        bronze,
        spot(a, 0.006, 0.219),
        spot(a, j % 2 ? 0.025 : 0.037, 0.219),
        0.0036,
      );
    }
    const north = pi * 0.164;
    for (const d of both) {
      const c = d === 1 ? 0x9f3424 : pearl;
      const a = d === 1 ? north : north + pi;
      leaf(f, c, d === 1 ? bronze : steel, spot(a, -0.009, 0.223), spot(a, 0.045, 0.224), 0.0061);
    }
    f.rock(gold, 0, 1.15, 0.23, 0.019, 0.014, 0.012);
    f.hoop(bronze, 0, 1.214, 0.208, 0.012, 0.0036);
    for (const d of both) {
      f.sweep(
        saddle,
        [
          [0, 1.217, 0.214, 0.004],
          [d * 0.034, 1.242, 0.198, 0.004],
          [d * 0.058, 1.269, 0.184, 0.004],
          [d * 0.101, 1.307, 0.162, 0.005],
          [d * 0.129, 1.335, 0.117, 0.006],
        ],
        5,
      );
    }
    if (portrait) {
      f.sweep(gold, ring(0.047, 0.22, 0.002), 5);
      for (let j = 0; j < 32; j++) {
        const a = (j * pi) / 16;
        f.sweep(
          j % 4 ? gold : pearl,
          [
            [...spot(a, 0.039, 0.22), 0.0015],
            [...spot(a, 0.047, 0.22), 0.001],
          ],
          3,
        );
      }
    }
  }
  function tape(f, portrait) {
    // A folded yoke under the tailor's tape. Keep the embroidery close
    // to the shoulders, above the moving rear hem.
    const panels = portrait ? 12 : 6;
    const fold = (t, v) => {
      const x = Math.sin(t * 1.287);
      const bulge = Math.cos(t * 1.287);
      return [
        x * (0.227 - 0.012 * v),
        1.083 + 0.179 * x * x + v * (0.254 - 0.113 * x * x),
        -0.061 - bulge * (0.174 + 0.026 * (1 - v)),
      ];
    };
    for (let j = -panels; j < panels; j++) {
      const a = j / panels,
        b = (j + 1) / panels;
      f.face(j % 2 ? 0x46232b : 0x482129, [fold(a, 0), fold(a, 1), fold(b, 1), fold(b, 0)]);
    }
    for (const v of [0, 0.071]) {
      const edge = Array.from({ length: panels * 2 + 1 }, (_, k) => [
        ...fold((k - panels) / panels, v),
        v ? 0.0032 : 0.0064,
      ]);
      f.sweep(v ? 0x97724c : 0x311923, edge, portrait ? 5 : 3);
    }
    for (const d of both) {
      const spot = (u, v, w) => {
        const [x, y, z] = fold(u * d, v);
        return [x, y, z - 0.006, w];
      };
      f.sweep(0x977147, [spot(0, 0.192, 0.0057), spot(0.243, 0.44, 0.0037), spot(0.463, 0.555, 0.0036)], 4);
      for (let k = 0; k < 3; k++) {
        const u = 0.069 + 0.117 * k,
          v = 0.25 + k * 0.084;
        f.sweep(
          0x9a7543,
          [spot(u, v, 0.0034), spot(u + 0.031, v + 0.114, 0.0081), spot(u + 0.031, v + 0.16, 0.0013)],
          3,
        );
      }
    }
    // The cloth measuring tape goes behind the neck, with a weighted brass
    // end on each side. Measurements and cut marks follow the fabric bend.
    const width = 0.0227;
    const cloth = Art.hide(0x997347);
    const wrap = portrait ? 22 : 11;
    const neck = (t, d) => {
      const a = (t - 0.5) * pi;
      return [
        (0.163 + d * width) * Math.sin(a),
        1.361 + 0.03 * Math.cos(a) - d * 0.014,
        0.002 - (0.129 + d * width) * Math.cos(a),
      ];
    };
    for (let j = 0; j < wrap; j++)
      f.face(cloth, [
        neck(j / wrap, -1),
        neck(j / wrap, 1),
        neck((j + 1) / wrap, 1),
        neck((j + 1) / wrap, -1),
      ]);
    for (const sign of both) {
      const path = new T.CatmullRomCurve3(
        [
          [0.163, 1.361, 0.002],
          [0.177, 1.357, 0.087],
          [0.172, 1.313, 0.16],
          [0.157, 1.218, 0.192],
          [0.16, 1.091, 0.175],
          [0.167, 0.971, 0.166],
          [0.172, 0.851, 0.199],
          [0.161, 0.757 + 0.039 * sign, 0.224],
        ].map((a) => new T.Vector3(...a)),
      );
      const n = portrait ? 24 : 10;
      const station = (u, d, lift = 0) => {
        const p = path.getPointAt(u);
        const slope = Math.min(1, u * 7.27);
        const twist = 0.291 + 0.23 * Math.sin(7.03 * u + 0.73 * sign);
        return [
          sign * (p.x + d * width),
          p.y - d * 0.014 * (1 - slope),
          p.z + lift - d * width * twist * slope,
        ];
      };
      for (let j = 0; j < n; j++) {
        const u = j / n,
          v = (j + 1) / n;
        const patch = [station(u, -1), station(v, -1), station(v, 1), station(u, 1)];
        f.face(cloth, sign > 0 ? patch : patch.reverse(), undefined, [0.963, 1.115, 0.891, 0.833]);
      }
      if (portrait)
        for (const d of both) {
          // The long edge shares the visible station points.
          f.sweep(
            0x6f4529,
            Array.from({ length: n + 1 }, (_, j) => [...station(j / n, d), 0.00193]),
            4,
          );
        }
      const marks = portrait ? 27 : 14;
      for (let j = 0; j < marks; j++) {
        const t = 0.198 + (0.772 * (j + 0.12)) / marks;
        const a = station(t, 0.919, 0.0024),
          b = station(t, j % 4 ? 0.096 : -0.746, 0.0024);
        f.sweep(
          0x30191a,
          [
            [...a, 0.00169],
            [...b, 0.00189],
          ],
          3,
        );
      }
      for (const t of [0.985, 1])
        f.sweep(
          bronze,
          [
            [...station(t, -1), 0.0064],
            [...station(t, 1), 0.0064],
          ],
          4,
        );
    }
    // Pins sit in a small velvet cushion on the left lapel.
    f.orb(0x571524, 0.087, 1.079, 0.166, 0.091, 0.044, 0.056);
    f.hoop(bronze, 0.087, 1.079, 0.179, 0.038, 0.003, pi * 0.5);
    for (let j = 0; j < 5; j++) {
      const x = 0.052 + 0.016 * j,
        y = 1.131 + 0.012 * Math.sin(1.017 * j);
      f.beam(steel, [0.086, 1.08, 0.171], [x, y, 0.204], 0.004);
      f.rock(j % 2 ? pearl : bronze, x, y, 0.204, 0.012, 0.014, 0.012);
    }
  }
  function phials(f, portrait) {
    for (const d of both) {
      const x = 0.194 * d,
        z = 0.166;
      const glass = Art.lacquer(d < 0 ? 0x234f45 : 0x503144);
      f.turn(
        glass,
        x,
        0.811,
        z,
        [
          [-0.061, 0.004],
          [-0.057, 0.029],
          [-0.04, 0.043],
          [-0.022, 0.048],
          [0.019, 0.043],
          [0.038, 0.021],
          [0.062, 0.018],
        ],
        1,
        portrait ? 17 : 8,
      );
      // The cup and its strap carry the weight of each flask. Leave the
      // coloured belly exposed just above the two lip rings.
      f.beam(leather, [d * 0.153, 0.927, 0.082], [x, 0.811, 0.124], 0.042, 0.014);
      f.rod(saddle, x, 0.782, z, 0.102, 0.02, 0.106);
      f.rod(bronze, x, 0.864, z, 0.052, 0.021, 0.052);
      f.rod(0x8a6344, x, 0.883, z, 0.038, 0.019, 0.038);
      if (!portrait) continue;
      const edge = d < 0 ? 0x43795e : 0x775265;
      f.hoop(bronze, x, 0.791, z, 0.051, 0.0031, pi * 0.5, 0, 0, 21);
      f.hoop(bronze, x, 0.773, z, 0.051, 0.0031, pi * 0.5, 0, 0, 21);
      f.hoop(edge, x, 0.837, z, 0.035, 0.0034, pi * 0.5, 0, 0, 21);
      for (const sign of both) {
        f.sweep(
          saddle,
          [
            [x + 0.039 * sign, 0.781, z + 0.025, 0.0071],
            [x + 0.024 * sign, 0.756, z + 0.021, 0.0068],
            [x, 0.749, z + 0.009, 0.0067],
          ],
          5,
        );
        f.rock(bronze, x + 0.033 * sign, 0.782, z + 0.037, 0.012, 0.013, 0.013);
      }
      f.sweep(
        d < 0 ? 0x6f977c : 0x886275,
        [
          [x - 0.029, 0.829, z + 0.031, 0.0017],
          [x - 0.026, 0.817, z + 0.04, 0.0038],
          [x - 0.025, 0.803, z + 0.041, 0.0017],
        ],
        5,
      );
    }
  }
  function torso(i, style = styles[i], portrait = false) {
    const [skin, hair, shine, coat, trim, lining] = style;
    const armor = i === 0 || i === 3;
    const f = new Form(),
      base = armor ? steel : i === 1 ? 0x98613a : coat;
    f.turn(
      base,
      0,
      0,
      0,
      [
        [0.704, 0.208],
        [0.803, 0.197],
        [0.912, 0.156],
        [1.067, 0.153],
        [1.235, 0.224],
        [1.308, 0.217],
        [1.338, 0.174],
        [1.385, 0.085],
      ],
      0.728,
      14,
    );
    f.turn(
      skin,
      0,
      0,
      0,
      [
        [1.311, 0.123],
        [1.368, 0.096],
        [1.446, 0.079],
        [1.535, 0.087],
      ],
      0.942,
      14,
    );
    tails(f, i, style, portrait);
    for (const d of both) {
      if (i === 1 || armor) continue;
      // Fitted lapels taper from the shoulder to the belt.
      f.sweep(lining, [
        [d * 0.211, 1.302, 0.06, 0.022],
        [d * 0.164, 1.268, 0.116, 0.027],
        [d * 0.089, 1.167, 0.161, 0.032],
        [d * 0.019, 1.06, 0.129, 0.024],
        [d * 0.014, 0.936, 0.125, 0.013],
      ]);
      for (let j = 0; j < 3; j++)
        f.rock(gold, d * (0.028 + 0.022 * j), 1.079 + j * 0.056, 0.16, 0.025, 0.025, 0.022);
    }
    if (armor) {
      watchcoat(f, i, portrait);
      mantle(f, coat, lining, portrait, i === 0);
    }
    if (i === 1) {
      // Linen straps run from the back seam to the bib.
      // The close apron carries fitted leather loops and buttonholes.
      if (!portrait)
        for (const d of both) f.beam(paper, [0.148 * d, 1.36, 0.063], [0.114 * d, 1.21, 0.184], 0.038, 0.02);
      apron(f, portrait);
    } else if (!armor) {
      f.turn(
        lining,
        0,
        0,
        -0.054,
        [
          [1.159, 0.227],
          [1.294, 0.239],
          [1.379, 0.131],
          [1.396, 0.111],
        ],
        0.718,
        12,
      );
      lapels(f, i, style, portrait);
      if (portrait) sling(f, i);
      else {
        f.beam(leather, [-0.204, 1.334, 0.126], [0.172, 0.954, 0.132], 0.091, 0.062);
        for (const d of both)
          f.beam(
            saddle,
            [-0.179 + d * 0.029, 1.334 + d * 0.029, 0.161],
            [0.18 + d * 0.029, 0.964 + d * 0.029, 0.161],
            0.007,
          );
        brooch(f, bronze, i === 5 ? 0x397d76 : i === 4 ? 0x894431 : 0x96743b, -0.147, 1.296, 0.176, 0.04);
      }
      if (i === 5) compass(f, portrait);
    }
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [0.886, 0.201],
        [0.963, 0.196],
      ],
      0.832,
      16,
    );
    if (i !== 1) clasp(f, portrait);
    coatPocket(f, portrait);
    if (i === 1 || i === 3)
      (portrait ? Art.visage.plait : braid)(
        f,
        [i === 1 ? 0.053 : -0.053, 1.528, -0.068],
        hair,
        shine,
        i === 1 ? 1 : -1,
      );
    if (i === 2 || i === 5) {
      satchel(f, i, portrait);
      for (let j = 0; j < 3; j++) {
        const y = 1.328 + j * 0.084;
        const x = (j - 1) * 0.096;
        if (i === 2 && j > 0) {
          for (let k = 0; k < 3; k++) {
            const a = [x, 1.203, -0.247],
              b = [x - 0.09 + k * 0.088, y + k * 0.047, -0.328];
            f.beam(0x698243, a, b, 0.018);
            for (let z = 0; z < 5; z++) {
              const h = (z + 1) / 5;
              const p = [x + (b[0] - x) * h, 1.203 + (b[1] - a[1]) * h, -0.248 - 0.08 * h];
              if (z > 2) f.rock(0xbf8dde, ...p, 0.042, 0.078, 0.033);
              else
                leaf(
                  f,
                  0x8c9e53,
                  0x57713a,
                  p,
                  [p[0] + (z % 2 ? 0.056 : -0.056), p[1] + 0.051, p[2] - 0.031],
                  0.024,
                );
            }
          }
        } else {
          const twist = (j - 1) * -0.14;
          f.rod(paper, x, y - 0.08, -0.238, 0.104, 0.301, 0.111, 0, 0, twist);
          f.rod(saddle, x - 0.04 * twist, y - 0.032, -0.238, 0.109, 0.018, 0.119, 0, 0, twist);
          f.rod(0x915e36, x - 0.15 * twist, y + 0.071, -0.238, 0.064, 0.009, 0.067, 0, 0, twist);
        }
      }
      if (i === 2) phials(f, portrait);
    } else if (i === 4) {
      tape(f, portrait);
      chain(f, gold, [0.04, 0.932, 0.199], [0.218, 0.912, 0.104], 0.128, 0.007, 11);
    }
    return f;
  }
  // The captain carries an ash pike. Wrist and cuff are separate pivots:
  // the shaft is upright even while the forearm swings under the elbow.
  function grip(f, portrait) {
    const glove = Art.hide(0x4d2c21),
      rivet = alloy(0xa8875a);
    const n = portrait ? 9 : 5;
    f.sweep(
      glove,
      [
        [0, -0.001, -0.082, 0.036],
        [-0.006, 0.001, -0.051, 0.043],
        [-0.018, 0.0, -0.027, 0.038],
        [-0.025, 0.0, -0.011, 0.031],
      ],
      n,
    );
    f.rock(glove, -0.024, 0, -0.018, 0.054, 0.096, 0.056);
    // Fingers curl around the leather wrap. The thumb opposes them,
    // leaving the throat of the grip just visible above the index finger.
    for (let j = 0; j < 4; j++) {
      const y = 0.033 - 0.022 * j;
      const m = [0.942, 1, 0.968, 0.872][j];
      f.sweep(
        glove,
        [
          [-0.031 * m, y, -0.022, 0.013 * m],
          [-0.031 * m, y, 0.008, 0.0128 * m],
          [-0.021 * m, y - 0.002, 0.026, 0.0119 * m],
          [0.004, y - 0.003, 0.031 * m, 0.0115 * m],
          [0.026 * m, y - 0.003, 0.017, 0.0107 * m],
          [0.029 * m, y - 0.002, -0.002, 0.0091 * m],
          [0.021 * m, y - 0.001, -0.018, 0.0071 * m],
        ],
        n,
      );
      if (!portrait) continue;
      const joint = [-0.021 * m, y - 0.002, 0.034];
      f.rock(steel, ...joint, 0.022 * m, 0.02 * m, 0.012);
      f.rock(rivet, joint[0] - 0.001, y - 0.003, 0.039, 0.006, 0.006, 0.004);
      f.sweep(
        saddle,
        [
          [0.008, y - 0.012, 0.034 * m, 0.0015],
          [0.001, y - 0.013, 0.042 * m, 0.0017],
          [-0.017, y - 0.012, 0.037 * m, 0.0011],
        ],
        4,
      );
      f.sweep(
        steel,
        [
          [-0.036 * m, y, -0.031, 0.011],
          [-0.046 * m, y, 0.002, 0.0089],
          [-0.039 * m, y, 0.027, 0.0083],
          [-0.029 * m, y, 0.033, 0.0057],
        ],
        5,
      );
    }
    f.sweep(
      glove,
      [
        [0.018, 0.004, -0.046, 0.022],
        [0.033, 0.022, -0.028, 0.018],
        [0.037, 0.034, 0.001, 0.016],
        [0.028, 0.022, 0.026, 0.014],
        [0.014, 0.016, 0.031, 0.011],
      ],
      n,
    );
    if (!portrait) return;
    f.sweep(
      saddle,
      [
        [0.03, 0.017, -0.044, 0.0023],
        [0.046, 0.033, -0.022, 0.0033],
        [0.048, 0.042, 0.009, 0.0021],
        [0.032, 0.027, 0.038, 0.0014],
      ],
      5,
    );
    f.rock(rivet, 0.03, 0.024, 0.036, 0.007, 0.007, 0.006);
    for (const d of both) {
      f.beam(steel, [-0.043, d * 0.026, -0.019], [-0.037, d * 0.011, -0.061], 0.024, 0.006);
      f.rock(rivet, -0.043, d * 0.024, -0.026, 0.008, 0.007, 0.007);
    }
  }
  function pikeHead(f, portrait) {
    // Forged leaf with a raised central ridge and two sharpened bevels.
    // Deliberately small bright planes keep the edge readable on the sky.
    const blue = alloy(0x4e5c66),
      dark = alloy(0x28323e),
      light = alloy(0xabb1ad);
    const rings = [
      [0.846, 0.011, 0.013],
      [0.864, 0.017, 0.012],
      [0.877, 0.041, 0.012],
      [0.919, 0.047, 0.015],
      [0.973, 0.035, 0.013],
      [1.082, 0.012, 0.0064],
      [1.157, 0.00031, 0.00054],
    ];
    for (const d of both)
      for (const s of both) {
        const sharp = (j, t) => {
          const [y, w, r] = rings[j];
          return [d * t * w, y, s * r * (1 - 0.927 * t)];
        };
        for (let j = 1; j < rings.length; j++) {
          const edge = portrait ? 0.808 : 1;
          const shape = (a, b) => [sharp(j - 1, a), sharp(j - 1, b), sharp(j, b), sharp(j, a)];
          f.face(d === s ? blue : dark, shape(0, edge), undefined, [1.24, 0.79, 0.82, 1.22]);
          if (portrait) f.face(d === s ? light : steel, shape(edge, 1));
        }
        if (portrait) {
          leaf(f, pearl, bronze, [0, 0.861, 0.016 * s], [0.021 * d, 0.922, 0.012 * s], 0.003);
          f.sweep(
            bronze,
            [
              [0.013 * d, 0.862, 0.011 * s, 0.004],
              [0.025 * d, 0.874, 0.008 * s, 0.003],
              [0.033 * d, 0.89, 0.007 * s, 0.002],
              [0.031 * d, 0.916, 0.005 * s, 0.0007],
            ],
            5,
          );
        }
      }
    for (const d of both) {
      f.sweep(
        gold,
        [
          [0, 0.829, 0.017 * d, 0.0035],
          [0, 0.913, 0.016 * d, 0.003],
          [0, 1.052, 0.009 * d, 0.00029],
        ],
        5,
      );
      if (portrait) {
        f.rock(steel, 0, 0.895, d * 0.016, 0.017, 0.028, 0.009);
        f.rock(pearl, 0, 0.895, d * 0.02, 0.009, 0.011, 0.006);
      }
    }
  }
  function streamer(parent, coat, portrait) {
    const { sin, cos } = Math;
    const f = new Form(),
      count = portrait ? 14 : 5,
      lining = 0x101d2a;
    // Two tails pull in different directions and share a stiffened edge.
    for (const d of both) {
      const sample = (q, t) => {
        const fold = sin(pi * q);
        const cut = q === 1 && t > 0.143 && t < 0.856 ? 0.024 : 0;
        return [
          -0.009 - (d > 0 ? 0.218 : 0.176) * q + cut,
          d * (0.006 + t * 0.058 + 0.012 * q) -
            0.047 * q -
            0.031 * sin(3.9 * q) +
            0.009 * fold * sin(17.6 * q + t * 1.6),
          0.017 - 0.128 * q + 0.033 * fold * sin(9.1 * q + t * 1.8 + d * 0.69),
        ];
      };
      for (let j = 0; j < count; j++) {
        const a = j / count,
          b = (j + 1) / count;
        const band = (t, u, paint) =>
          f.face(paint, [sample(a, t), sample(a, u), sample(b, u), sample(b, t)], undefined, [
            0.66 + 0.114 * sin(12 * a),
            1,
            0.857 + 0.14 * cos(12 * b),
            0.512,
          ]);
        band(0, 0.491, j === 1 ? bronze : lining);
        band(0.491, 0.913, j === 1 ? gold : coat);
        if (portrait) band(0.913, 1, j % 6 === 5 ? bronze : 0x9f7949);
      }
      if (portrait) {
        f.sweep(
          saddle,
          Array.from({ length: count + 1 }, (_, j) => [...sample(j / count, 0), 0.00188]),
          4,
        );
        for (const t of [0.201, 0.576, 0.875]) f.rock(bronze, ...sample(0.049, t), 0.007, 0.007, 0.007);
      }
    }
    const flag = mount(parent, f, 0, 0.723, 0);
    flag.name = "watch-pennant";
    return flag;
  }
  function pike(arm, hand, portrait, coat) {
    const f = new Form();
    const iron = alloy(0x242831),
      ash = Art.hide(0x4c2e1e);
    const n = portrait ? 12 : 7;
    f.turn(
      ash,
      0,
      0,
      0,
      [
        [-0.923, 0.013],
        [-0.672, 0.016],
        [0.097, 0.0162],
        [0.821, 0.014],
      ],
      1,
      n,
    );
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.946, 0.00074],
        [-0.924, 0.018],
        [-0.878, 0.021],
        [-0.851, 0.0163],
      ],
      1,
      n,
    );
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [-0.163, 0.0163],
        [-0.149, 0.0185],
        [0.151, 0.0185],
        [0.16, 0.0161],
      ],
      1,
      n,
    );
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [0.682, 0.016],
        [0.702, 0.024],
        [0.741, 0.022],
        [0.819, 0.017],
        [0.851, 0.021],
        [0.865, 0.014],
      ],
      1,
      n,
    );
    for (const h of [-0.885, -0.144, 0.148, 0.694, 0.752, 0.818, 0.847])
      f.turn(
        bronze,
        0,
        h,
        0,
        [
          [-0.011, 0.018],
          [-0.006, 0.023],
          [0.006, 0.023],
          [0.008, 0.0177],
        ],
        1,
        n,
      );
    if (portrait) {
      const path = [];
      for (let j = 0; j < 159; j++) {
        const y = -0.144 + (0.29 * j) / 158;
        const a = 0.589 * j;
        path.push([0.0182 * Math.sin(a), y, 0.0182 * Math.cos(a), 0.0014]);
      }
      f.sweep(saddle, path, 3);
      for (const y of [-0.873, 0.761, 0.788, 0.838]) {
        f.turn(
          gold,
          0,
          y,
          0,
          [
            [-0.002, 0.019],
            [0, 0.021],
            [0.002, 0.019],
          ],
          1,
          n,
        );
        for (let j = 0; j < 6; j++) {
          const a = (j * tau) / 6;
          f.rock(
            y === 0.788 ? iron : bronze,
            0.02 * Math.sin(a),
            y,
            0.02 * Math.cos(a),
            0.0047,
            0.0047,
            0.0047,
          );
        }
      }
    }
    pikeHead(f, portrait);
    grip(f, portrait);
    const shaft = mount(hand, f, 0, -0.342, 0);
    shaft.name = "watch-pike";
    const flag = streamer(shaft, coat, portrait);
    const pose = new T.Euler(),
      target = new T.Quaternion();
    return (time, step) => {
      // Cancel the bracer's bend without hiding its wrist movement.
      pose.set(0.037 + 0.026 * step, -0.114 + 0.045 * Math.sin(1.73 * time), -0.015 + 0.019 * step);
      shaft.quaternion
        .copy(arm.quaternion)
        .multiply(hand.quaternion)
        .invert()
        .multiply(target.setFromEuler(pose));
      flag.rotation.y = 0.144 * Math.sin(3.19 * time + 0.389) + 0.117 * step;
      flag.rotation.z = 0.062 * Math.sin(2.37 * time);
    };
  }
  // The crops gathered for the herb plot have split silver tips. Carry
  // the stems under the thumb and tie them below the lowest node.
  function starleaf(f, close) {
    const leafGreen = 0x487454,
      dew = 0xb5c08b,
      n = close ? 8 : 5;
    f.turn(
      0x566746,
      0,
      0,
      0,
      [
        [-0.102, 0.012],
        [0.045, 0.014],
        [0.117, 0.009],
      ],
      1,
      n,
    );
    f.turn(
      0x97431e,
      0,
      0,
      0,
      [
        [0.048, 0.016],
        [0.057, 0.017],
        [0.063, 0.014],
      ],
      1,
      n,
    );
    for (const side of [-1, 0, 1]) {
      const sprout = [side * 0.039, side ? (side < 0 ? 0.174 : 0.197) : 0.237, side ? 0.018 : -0.013];
      f.sweep(
        leafGreen,
        [
          [0, 0.067, 0, 0.005],
          [side * 0.014, 0.149, 0, 0.004],
          [...sprout, 0.003],
        ],
        n,
      );
      for (let q = 0; q < 5; q++) {
        const a = (q * tau) / 5 + 0.61 * side;
        const radius = (side ? 0.031 : 0.037) * (q === 0 ? 1.145 : 1);
        const [x, y, z] = sprout;
        leaf(
          f,
          0x6d8e65,
          dew,
          sprout,
          [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + 0.014],
          radius * 0.32,
        );
      }
      f.rock(0xd2c9ee, sprout[0], sprout[1], sprout[2] + 0.01, 0.019, 0.017, 0.023);
      f.rock(0x8968aa, sprout[0], sprout[1] + 0.007, sprout[2] + 0.004, 0.026, 0.021, 0.018);
      if (close) {
        const a = [side * 0.009, 0.101, 0.007],
          b = [side * 0.069 - 0.012, 0.14 - side * 0.019, 0.028];
        f.sweep(
          leafGreen,
          [
            [0, -0.019, 0, 0.004],
            [side * 0.007, -0.099, 0, 0.004],
            [side * 0.019, -0.122 + 0.008 * side, 0.005, 0.0025],
          ],
          5,
        );
        leaf(f, leafGreen, 0x698e4e, a, b, 0.017, dew);
        f.sweep(
          0xbe8a4b,
          [
            [0.015, 0.051, 0, 0.003],
            [0, 0.054, 0.017, 0.003],
            [-0.014, 0.063, 0.007, 0.003],
          ],
          5,
        );
      }
    }
    if (close)
      for (const d of both) {
        f.sweep(
          Art.pelt(0x96341a),
          [
            [0, 0.062, 0.017, 0.005],
            [d * 0.014, 0.049, 0.021, 0.004],
            [d * 0.021, 0.029, 0.024, 0.003],
          ],
          6,
        );
      }
  }
  // Boxwood bobbin, two turned flanges, and a contrasting silk wound
  // crosswise over the upper half. The narrower handle is inside the fist.
  function bobbin(f, close) {
    const wood = Art.hide(0x704321),
      thread = Art.pelt(0x852a37),
      n = close ? 13 : 7;
    f.turn(
      wood,
      0,
      0,
      0,
      [
        [-0.084, 0.001],
        [-0.081, 0.022],
        [-0.07, 0.023],
        [-0.064, 0.015],
        [0.06, 0.015],
        [0.064, 0.046],
        [0.075, 0.046],
        [0.077, 0.022],
        [0.157, 0.021],
        [0.161, 0.046],
        [0.171, 0.046],
        [0.175, 0.019],
        [0.176, 0.013],
      ],
      1,
      n,
    );
    f.turn(
      thread,
      0,
      0,
      0,
      [
        [0.073, 0.028],
        [0.078, 0.04],
        [0.118, 0.043],
        [0.155, 0.038],
        [0.163, 0.031],
      ],
      1,
      n,
    );
    for (const h of [0.07, 0.165]) f.rod(bronze, 0, h, 0, 0.094, 0.005, 0.094);
    if (!close) return;
    for (let q = 0; q < 7; q++) {
      const line = [];
      for (let j = 0; j <= n; j++) {
        const a = (j * tau) / n,
          y = 0.086 + q * 0.01 + Math.sin(a + q * 1.413) * 0.009;
        const radius = 0.045 - Math.abs(y - 0.116) * 0.077;
        line.push([radius * Math.sin(a), y, radius * Math.cos(a), 0.0016]);
      }
      f.sweep(q === 2 || q === 4 ? 0xe7bb77 : 0xbc5551, line, 4);
    }
    f.rod(black, 0, 0.175, 0, 0.025, 0.001, 0.025);
    f.rod(gold, 0, -0.077, 0, 0.047, 0.004, 0.047);
  }
  function commission(hand, i, portrait) {
    const f = new Form();
    if (i === 2) starleaf(f, portrait);
    else bobbin(f, portrait);
    const prop = mount(hand, f, 0.006, -0.371, 0);
    prop.name = i === 2 ? "herbalist-starleaf" : "tailor-bobbin";
    prop.rotation.set(pi / 2, 0, 0);
    return prop;
  }
  function arm(i, d, parent, style = styles[i], portrait = false) {
    const [skin, , , coat, trim, lining] = style,
      guard = i === 0 || i === 3,
      carry = i === 0 && d < 0,
      trade = d < 0 && (i === 2 || i === 4) && style === styles[i];
    const f = new Form(),
      lower = new Form();
    const base = i === 1 ? 0xb19267 : coat;
    f.beam(guard ? Art.links(0x30363b) : base, [0, 0.011, 0], [0.051 * d, -0.32, 0], 0.141, 0.138, true);
    if (portrait) Art.visage.sleeve(f, i, d, style, base);
    else
      f.turn(
        base,
        0,
        0,
        0,
        [
          [-0.199, 0.083],
          [-0.128, 0.109],
          [-0.048, 0.111],
          [0.035, 0.093],
          [0.073, 0.044],
          [0.081, 0],
        ],
        0.974,
        10,
        0,
        0,
        0.158 * d,
      );
    if (guard) spaulders(f, i, d, portrait);
    f.rod(guard ? leather : saddle, 0.035 * d, -0.192, 0, 0.172, 0.021, 0.173);
    if (guard && portrait) {
      f.rod(bronze, 0.035 * d, -0.184, 0, 0.176, 0.004, 0.177);
      f.rock(steel, 0.092 * d, -0.299, 0, 0.094, 0.142, 0.149);
      f.rock(bronze, 0.137 * d, -0.307, 0, 0.017, 0.018, 0.021);
    }
    lower.turn(
      guard ? steel : i === 1 ? skin : base,
      0,
      0,
      0,
      [
        [-0.244, 0.053],
        [-0.133, 0.063],
        [-0.055, 0.069],
        [0, 0.076],
        [0.051, 0.038],
      ],
      1,
      9,
    );
    for (const y of [-0.203, -0.056]) {
      lower.rod(guard ? leather : saddle, 0, y, 0, 0.141, 0.035, 0.145);
      lower.rod(guard ? bronze : leather, 0, y + 0.018, 0, 0.143, 0.007, 0.146);
      if (portrait) {
        lower.rock(bronze, 0.067 * d, y, 0.016, 0.016, 0.019, 0.023);
        lower.rock(gold, 0.073 * d, y, 0.017, 0.007, 0.011, 0.013);
      }
    }
    if (guard && portrait) {
      for (const a of [0.248, 1.176, 1.894]) {
        const x = d * Math.sin(a),
          z = Math.cos(a);
        lower.sweep(
          alloy(0x425361),
          [
            [x * 0.061, -0.188, z * 0.061, 0.0031],
            [x * 0.067, -0.142, z * 0.067, 0.0063],
            [x * 0.069, -0.081, z * 0.069, 0.0034],
          ],
          5,
        );
      }
    }
    const palm = i === 1 || i === 4 || i === 5 ? skin : leather;
    if (carry) {
      lower.turn(
        leather,
        0,
        0,
        0,
        [
          [-0.267, 0.043],
          [-0.22, 0.052],
          [-0.201, 0.039],
        ],
        1,
        portrait ? 10 : 7,
      );
      lower.rod(bronze, 0, -0.234, 0, 0.111, 0.013, 0.112);
    } else if (portrait && Art.streetcraft?.fingers) Art.streetcraft.fingers(lower, i, d, palm, trade);
    else {
      lower.orb(palm, 0, -0.29, 0.012, 0.106, 0.128, 0.142);
      lower.rock(palm, -0.039 * d, -0.29, 0.073, 0.047, 0.083, 0.056);
      for (let j = 0; j < 4; j++)
        lower.rod(palm, -0.016 * d, -0.336, -0.032 + j * 0.03, 0.045, 0.06, 0.036, 0.32, 0, -0.361 * d);
    }
    // The telescope remains fixed in the navigator's other hand.
    if (i === 5 && d === 1) {
      lower.rod(saddle, 0, -0.312, 0.098, 0.067, 0.315, 0.064, pi / 2);
      lower.rod(bronze, 0, -0.312, 0.28, 0.077, 0.167, 0.081, pi / 2);
      for (let j = 0; j < 3; j++) lower.rod(gold, 0, -0.312, 0.23 + j * 0.061, 0.084, 0.018, 0.088, pi / 2);
      lower.rod(Art.lacquer(0x25495c), 0, -0.312, 0.373, 0.063, 0.008, 0.067, pi / 2);
    }
    const width = cuts[i][4];
    cut(f, width, 1.092, width * 1.054);
    cut(lower, 0.783, 1.109, 0.818);
    const arm = mount(parent, f, d * cuts[i][0], shoulder(i), 0);
    const hand = mount(arm, lower, d * 0.049 * width, -0.324, 0);
    arm.name = d < 0 ? "left-upper-arm" : "right-upper-arm";
    hand.name = d < 0 ? "left-bracer" : "right-bracer";
    if (trade) commission(hand, i, portrait);
    return { arm, hand, pike: carry ? pike(arm, hand, portrait, coat) : null };
  }
  function leg(i, d, parent) {
    const f = new Form(),
      shin = new Form();
    f.rod(0x39303a, 0, -0.172, 0, 0.159, 0.392, 0.165);
    shin.rock(0x493438, 0, 0.006, 0, 0.167, 0.192, 0.174);
    shin.turn(
      leather,
      0,
      -0.02,
      0,
      [
        [-0.294, 0.056],
        [-0.194, 0.068],
        [-0.128, 0.078],
        [-0.045, 0.082],
        [-0.025, 0.092],
        [0.021, 0.084],
      ],
      1,
      9,
    );
    shin.rod(saddle, 0, -0.052, 0, 0.184, 0.078, 0.177);
    shin.rod(gold, 0, -0.028, 0, 0.185, 0.011, 0.179);
    shin.box(gold, 0.082 * d, -0.06, 0, 0.027, 0.029, 0.048);
    shin.orb(leather, 0, -0.338, 0.055, 0.16, 0.127, 0.268);
    shin.box(black, 0, -0.39, 0.052, 0.146, 0.041, 0.26);
    shin.box(saddle, 0, -0.302, 0.036, 0.156, 0.029, 0.106, 0.378);
    const thigh = mount(parent, cut(f, 0.826, 1.124, 0.893), d * 0.089, 0.89, 0);
    const boot = mount(thigh, cut(shin, 0.769, 1.125, 0.951), 0, -0.438, 0);
    return { thigh, boot };
  }
  // Travellers on the north road kneel beside a wreck before boarding.
  // Fold their tabard over the leading thigh and bunch the hem instead
  // of pushing a rigid shin or the pavement through the cloth.
  function kneelingSkirt(g, body, legs) {
    const tails = [];
    for (const { p, n, joint } of g.userData.hitSurface.parts) {
      if (joint !== body) continue;
      const rows = [];
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        if (y > 1.013 || z < -0.33) continue;
        const panel = Math.max(0, Math.min(1, 0.57 + x * 3.4 + z * 3.4));
        const front = panel * Math.max(0, Math.min(1, 0.61 + z * 3.71));
        const fall = Math.max(0, Math.min(1, (1.013 - y) / 0.221));
        rows.push(j, y - 0.89, z, n[j + 1], n[j + 2], front * fall, Math.max(0, 0.45 - y));
      }
      if (rows.length) tails.push({ p, n, rows: new Float32Array(rows) });
    }
    return (amount) => {
      const pitch = amount > 0 ? -legs[1].thigh.rotation.x + body.rotation.x * amount : 0;
      for (const { p, n, rows: r } of tails) {
        for (let k = 0; k < r.length; k += 7) {
          const j = r[k],
            y = r[k + 1] + 0.83 * amount * r[k + 6],
            z = r[k + 2];
          const a = r[k + 5] * pitch,
            c = Math.cos(a),
            s = Math.sin(a);
          p[j + 1] = 0.89 + c * y + s * z;
          p[j + 2] = c * z - s * y;
          n[j + 1] = c * r[k + 3] + s * r[k + 4];
          n[j + 2] = c * r[k + 4] - s * r[k + 3];
        }
      }
    };
  }
  // A planted stance has a leading shoulder and a free hand. Keep the
  // other hand on its tool, or low against the coat, between sentences.
  // Values are local joint angles; each pair is an elbow at rest and at
  // emphasis. The tailor and the baker lift opposite hands.
  const habits = [
    { lead: 1, turn: -0.19, tilt: 0.027, bend: -0.927, lift: 0.813, cross: 0.508, roll: 0.175 },
    { lead: -1, turn: 0.208, tilt: -0.051, bend: -0.973, lift: 0.536, cross: 0.216, roll: 1.128 },
    { lead: 1, turn: -0.152, tilt: -0.033, bend: -1.393, lift: 0.812, cross: 0.626, roll: -0.375 },
    { lead: -1, turn: 0.186, tilt: 0.042, bend: -1.137, lift: 0.682, cross: 0.472, roll: -0.187 },
    { lead: 1, turn: -0.237, tilt: -0.056, bend: -1.544, lift: 0.718, cross: 0.383, roll: 0.377 },
    { lead: -1, turn: 0.158, tilt: 0.039, bend: -0.771, lift: 0.647, cross: 0.413, roll: 0.756 },
  ];
  function speakTo(i, body, head, arms, t, voice) {
    const { nod, tilt, emphasis, armLift, motion = 1 } = voice;
    const h = habits[i],
      d = h.lead;
    const breath = Math.sin(1.733 * t + 3.094 * i) * motion;
    const shift = Math.sin(0.812 * t + 2.17 * i) * motion;
    const accent = Math.min(1, 1.21 * armLift + 0.198 * Math.abs(emphasis));
    // Rotation about the pelvis keeps both soles still. The head answers
    // much less than the shoulders so attention remains on the visitor.
    body.rotation.z = h.tilt + 0.021 * shift - d * 0.019 * accent;
    body.rotation.y = h.turn + 0.037 * shift - d * 0.064 * emphasis;
    body.rotation.x = (i === 4 ? 0.074 : 0.016) + 0.013 * breath + 0.23 * nod;
    head.rotation.x = -0.019 + 0.796 * nod - 0.907 * body.rotation.x;
    head.rotation.z = 0.779 * tilt - 0.628 * body.rotation.z;
    head.rotation.y = -0.953 * body.rotation.y + (0.019 * breath + 0.026 * shift) - d * 0.024 * emphasis;
    const gesture = arms[d > 0 ? 1 : 0],
      spare = arms[d > 0 ? 0 : 1];
    gesture.arm.rotation.x = (i === 1 ? -0.347 : -0.166) - (i === 3 ? 0.201 : 0.284) * accent - 0.025 * shift;
    gesture.arm.rotation.z = d * (0.199 + 0.126 * accent + 0.019 * breath);
    gesture.hand.rotation.x = h.bend - h.lift * accent + 0.067 * breath;
    gesture.hand.rotation.z = -d * (h.cross + 0.107 * emphasis - 0.041 * shift);
    // A baker offers an open palm. The apothecary turns it back
    // towards her sash. Roll around the bracer without moving the elbow.
    gesture.hand.rotateY(d * h.roll * (0.448 + 0.552 * accent));
    if (i !== 0) {
      spare.arm.rotation.x = (i === 1 ? 0.074 : -0.031) - 0.077 * accent - 0.043 * breath;
      spare.arm.rotation.z = -d * (0.203 + 0.026 * shift);
      spare.hand.rotation.x = (i === 5 ? -1.063 : i === 2 ? -0.917 : -0.681) - 0.107 * accent;
      spare.hand.rotation.z = d * (i === 5 || i === 3 ? 0.129 : 0.176);
      if (i === 2 || i === 4) {
        spare.arm.rotation.x -= 0.147;
        spare.hand.rotation.x -= 0.23;
      }
    }
  }
  // While a visitor is in the lane the feet have stopped, but different
  // people still favour different sides.  Each sleeve is cut from the same
  // two bones as the greeting.  Flex/abduction turn the upper sleeve; the
  // two following angles place the forearm.  Pronation is local, so a turn
  // of the palm cannot pull the wrist back through a cuff or sword hilt.
  const relief = [
    // body yaw, lean, supporting hip; left and right sleeves in coat space.
    [-0.226, 0.031, 0.028, null, [-0.225, 0.229, -1.078, -1.048, -0.252]],
    [0.216, -0.043, -0.036, [-0.488, 0.166, -1.113, -1.022, -0.274], [-0.36, 0.195, -0.694, -0.873, 0.214]],
    [-0.157, 0.037, 0.029, [-0.164, 0.172, -1.592, -0.369, 0.177], [0.074, 0.192, -0.427, -0.087, 0.173]],
    [0.267, -0.039, -0.037, [0.212, 0.4, -0.811, -0.462, 0.409], [0.024, 0.196, -0.542, -0.11, 0.228]],
    [0.171, -0.047, -0.026, [-0.217, 0.206, -1.218, -0.376, 0.824], [0.142, 0.185, -0.477, -0.093, 0.309]],
    [-0.294, 0.049, 0.043, [0.117, 0.201, -0.399, -0.126, 0.162], [-0.163, 0.19, -1.394, -0.54, -0.262]],
  ];
  function easeInLane(i, arms, body, head, time, strength, greet) {
    const rest = (1 - strength) ** 2;
    const [turn, tilt] = relief[i];
    const inhale = Math.sin(time * (1.571 + i * 0.051) + i * 2.209);
    const shift = Math.sin(time * 0.869 + 1.419 * i);
    body.rotation.y += rest * turn;
    body.rotation.z += rest * (tilt + 0.009 * shift);
    head.rotation.y -= rest * (0.952 * turn + 0.074 * Math.sin(time * 1.27 + i));
    head.rotation.z = -0.619 * body.rotation.z;
    for (let j = 0; j < 2; j++) {
      const slot = relief[i][j + 3];
      if (!slot) continue;
      const d = both[j],
        { arm, hand } = arms[j];
      const holds = j ? i === 5 : i === 2 || i === 4;
      const weight = holds ? 1 - 0.142 * strength : rest;
      const w = j === (i === 5 ? 0 : 1) ? weight * (1 - greet) ** 2 : weight;
      // Clear the baker's flared apron before the two hands meet.
      if (i === 1) arm.rotation.z += d * w * 0.419;
      const [pitch, spread, curl, bend, roll] = slot;
      arm.rotation.x += w * (pitch + 0.015 * shift - arm.rotation.x);
      arm.rotation.z += w * (d * (spread + 0.009 * inhale) - arm.rotation.z);
      hand.rotation.x += w * (curl - 0.032 * inhale - hand.rotation.x);
      hand.rotation.z += w * (d * (bend + 0.012 * shift) - hand.rotation.z);
      hand.rotateY(d * w * (roll + 0.052 * shift));
    }
  }
  // Solve the pointing fingertip in coat space. The visor and the wire
  // of the spectacles turn with the head while the shoulder stays on the
  // torso. Project the animated elbow onto the remaining bend circle.
  // Both bone lengths and the authored roll of the glove survive the solve.
  function touchBrow(i, head, { arm, hand }, close) {
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const goal = i === 0 ? v(0.109, 0.056, close ? 0.136 : 0.142) : v(0.094, -0.009, 0.15);
    const pad = close ? v(-0.016, -0.415, 0.046) : v(-0.013, -0.412, 0.051);
    const upper = hand.position.length(),
      lower = pad.length();
    const hinge = v(),
      axis = v(),
      target = v(),
      pole = v(),
      fore = v();
    const elbow = new T.Quaternion(),
      wrist = new T.Quaternion(),
      adjust = new T.Quaternion();
    return (weight) => {
      if (weight <= 0.414) return;
      const k = Math.min(1, (weight - 0.414) / 0.424);
      const w = k * k * (3 - 2 * k);
      target.copy(goal);
      target.z += 0.936 * Math.max(0, 0.973 - weight) ** 2;
      target.multiply(head.scale).applyQuaternion(head.quaternion).add(head.position).sub(arm.position);
      const distance = target.length();
      axis.copy(target).normalize();
      const along = (distance * distance + upper * upper - lower * lower) / (2 * distance);
      const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
      fore.copy(hand.position).applyQuaternion(arm.quaternion).normalize();
      pole.copy(fore).addScaledVector(axis, -fore.dot(axis)).normalize();
      hinge.copy(axis).multiplyScalar(along).addScaledVector(pole, bend);
      adjust.setFromUnitVectors(fore, axis.copy(hinge).normalize());
      elbow.multiplyQuaternions(adjust, arm.quaternion);
      wrist.multiplyQuaternions(arm.quaternion, hand.quaternion);
      fore.copy(pad).applyQuaternion(wrist).normalize();
      adjust.setFromUnitVectors(fore, target.sub(hinge).normalize());
      wrist.premultiply(adjust);
      arm.quaternion.slerp(elbow, w);
      hand.quaternion.slerp(wrist.premultiply(elbow.invert()), w);
    };
  }
  function neighbor(i, style = styles[i], portrait = false, walking = false) {
    const g = new T.Group(),
      hips = new T.Group();
    const features = traits(portrait);
    const chest = torso(i, style, portrait);
    if (portrait) Art.visage.tailoring(chest, i);
    const body = mount(hips, fit(chest, i)),
      head = mount(body, face(i, style, -1, features));
    placeHead(head, i);
    const eyes = mount(head, features.eyes),
      mouth = mount(head, features.mouth),
      chin = mount(head, features.chin);
    const brows = mount(head, features.brows);
    const pose = Art.visage.expressions(head, eyes, chin, mouth);
    g.userData.expression = { head, eyes, mouth, chin, brows };
    g.userData.gaze = collar(i) + 0.024;
    const arms = both.map((d) => arm(i, d, body, style, portrait));
    // Custom palettes also dress the rescued passengers, who carry lamps
    // and luggage. Only the six named residents wear their working kit.
    const duty = style === styles[i];
    const scabbard = i === 0 || i === 3 ? hanger(body, portrait, duty) : null;
    const feet = walking ? Art.streetcraft.walker(g, i, !portrait) : null;
    const salute = duty && walking && (i === 0 || i === 4) ? touchBrow(i, head, arms[1], portrait) : null;
    const legs = feet ? [] : both.map((d) => leg(i, d, hips));
    g.add(hips);
    if (!portrait) g.add(Art.shadow(1.164, 0.892, 0.922));
    const size = style[7];
    g.scale.set(size * Math.max(0.96, Math.min(1.026, style[8])), size, size);
    const skin = Art.articulate(g, false);
    const cloth = feet && Art.streetcraft.drape(g, body, feet.legs);
    let fold = null;
    g.userData.coat = body;
    g.userData.neighbor = i;
    const waist = new T.Vector3(0, hip, 0);
    g.userData.stride = (time, phase, strength = 1, look = 0, greet = 0, rests = 0, kneel = 0) => {
      // Keep the eyelid axis level with each character's own brow.
      const speak = g.userData.speak;
      const clock = (time + i * 0.783) % (3.14 + i * 0.203);
      const shut = Math.max(0.092, Math.min(1, Math.abs(clock - 0.127) * 10.9));
      Art.visage.slit(eyes, i, shut);
      const volume = speak?.open || 0;
      brows.position.y = 0.0073 * (speak?.emphasis || 0) - 0.0021 * (1 - shut);
      brows.rotation.z = (speak?.tilt || 0) * 0.19;
      const glance = portrait ? Math.sin(2.11 * time + i) * Math.cos(3 * time) * (speak?.glance ?? 1) : 0;
      pose?.(Math.min(1, (1 - shut) / 0.908), glance, volume);
      const step = Math.sin(phase) * strength * stepReach[i];
      hips.position.y = (Math.abs(step) * 0.028 - 0.027) * strength + 0.013;
      if (kneel && !feet) hips.position.y -= 0.389 * kneel;
      body.rotation.y = -step * 0.122 + Math.sin(time * 0.81 + i) * 0.047;
      body.rotation.z = Math.cos(phase) * 0.037 * strength;
      body.rotation.x = 0.017 * Math.sin(time * 2.74 + i) + 0.047 * strength + (i === 4 ? 0.049 : 0);
      head.rotation.y = 0.51 * look + Math.sin(time * 1.27 + i) * 0.124 + step * 0.049;
      head.rotation.x =
        -0.054 + Math.sin(phase * 2) * 0.017 * strength - greet * 0.079 + Math.sin(time * 1.98) * 0.04;
      feet?.(hips, phase, strength, 0, duty ? relief[i][2] : 0);
      for (let j = 0; j < 2; j++) {
        const d = both[j],
          { arm, hand } = arms[j],
          { thigh, boot } = legs[j] || {},
          carry = !j && i === 0;
        const wave = j === (i === 5 && (walking || kneel) ? 0 : 1) ? greet : 0;
        const sword = duty && j && scabbard;
        const bend = Math.max(0, Math.cos(phase) * d) * strength;
        if (!feet) {
          thigh.rotation.x = -step * 0.437 * d - 0.262 * bend;
          boot.rotation.x = bend * 0.559 + 0.104 * strength;
        }
        // The salute solves all three axes. Start each frame from the sleeve pattern.
        arm.rotation.y = 0;
        arm.rotation.x = carry
          ? 0.138 + step * 0.067
          : step * 0.318 * d - 0.038 - wave * (0.596 + Math.cos(7 * time) * 0.085);
        arm.rotation.z = carry
          ? -0.081 + step * 0.019
          : d * ((sword ? 0.203 : duty && feet ? 0.191 : 0.037) + wave * 0.386);
        hand.rotation.x = carry
          ? -1.497 - 0.102 * step + 0.021 * Math.sin(time * 2.49)
          : -0.211 - wave * 1.489 - (i === 5 && j ? 0.515 : 0);
        hand.rotation.y = 0;
        hand.rotation.z = wave * Math.sin(7 * time) * 0.229;
        if (wave && walking && !speak) {
          // The watch captain salutes with a free hand. The harbour
          // officer acknowledges orders at her breastplate. The tailor
          // adjusts his spectacles, the apothecary bows, the navigator keeps her
          // glass clear of her face and greets with the other hand.
          const bow = i === 2 || i === 3;
          if (i === 0 || i === 4 || bow) {
            const w = wave * wave * (3 - 2 * wave);
            const elbow = bow ? (i === 2 ? -0.223 : -0.288) : i === 0 ? -1.47 : -1.356;
            const turn = bow ? (i === 2 ? -2.041 : -1.956) : i === 0 ? -2.321 : -2.387;
            arm.rotation.x += (elbow - arm.rotation.x) * w;
            arm.rotation.z += ((bow ? 0.244 : i === 0 ? 0.205 : 0.337) - arm.rotation.z) * w;
            hand.rotation.x += (turn - hand.rotation.x) * w;
            hand.rotation.z += ((bow ? -0.731 : i === 0 ? -0.301 : -0.337) - hand.rotation.z) * w;
            if (bow || i === 4) {
              const pressure = 0.079 + 0.041 * Math.sin(4.17 * time);
              body.rotation.x += pressure * w;
              head.rotation.x += (pressure + 0.116) * w;
            }
          }
        }
        if (kneel && !feet) {
          // One knee on the ground, other boot staying under the raised knee.
          // Keep the leg bend in step with the lowering of the hips.
          const pitch = j ? 0 : Math.acos(1 - 1.241 * kneel);
          const c = Math.cos(pitch),
            s = Math.sin(pitch);
          // The leather toe of the rolled boot becomes the support
          // before the heel of the other shoe settles.
          const reach = Math.max(
            (0.39 + 0.0205) * 1.125 * c + (0.052 + 0.13) * 0.951 * s,
            0.338 * 1.125 * c + (0.055 + 0.134) * 0.951 * s,
          );
          const thighAngle = Math.acos(
            Math.min(1, Math.max(0, (hips.position.y + thigh.position.y - reach) / -boot.position.y)),
          );
          thigh.rotation.x = -thighAngle;
          boot.rotation.x = pitch + thighAngle;
          arm.rotation.x -= kneel * (i === 5 && j ? 0.11 : wave ? 0.633 : 0.39);
          hand.rotation.x -= kneel * (i === 5 && j ? 0.079 : wave ? 0.336 : 1.13);
        }
        if (rests) {
          arm.rotation.x -= 0.318 * rests;
          arm.rotation.z -= d * 0.338 * rests;
          hand.rotation.x -= 0.737 * rests;
          hand.rotation.z -= d * 0.279 * rests;
        }
      }
      if (speak) speakTo(i, body, head, arms, time, speak);
      else if (duty && feet) easeInLane(i, arms, body, head, time, strength, greet);
      else head.rotation.z = 0;
      if (kneel) {
        if (!feet && !fold) fold = kneelingSkirt(g, body, legs);
        body.rotation.x += 0.124 * kneel;
        head.rotation.x += 0.164 * kneel;
      }
      if (rests) {
        head.rotation.x += 0.311 * rests;
        body.rotation.x += 0.113 * rests;
      }
      if (!speak && salute) salute(greet);
      arms[0].pike?.(time, step);
      scabbard?.(step);
      // Turn about the pelvis so the coat follows the stepping hip
      // through a greeting, a glance over one shoulder or a kneel.
      body.position.copy(waist).applyQuaternion(body.quaternion).multiplyScalar(-1).add(waist);
      g.userData.serve?.(arms, body, head, time);
      cloth?.();
      if (fold) {
        fold(kneel);
        if (!kneel) fold = null;
      }
      skin();
    };
    g.userData.stride(0, 0, 0);
    if (portrait) Art.visage.occlude(g);
    return g;
  }
  return Object.assign(neighbor, {
    face,
    traits,
    leg,
    cut,
    fit,
    placeHead,
    cuts,
    collar,
    shoulder,
    hip,
    stepReach,
  });
})();
