"use strict";
// The point sits at z=0 locally, and the socket extends back along -Z.
// In the recovery frame -Y is forward. The nock, socket and front edge
// remain at the same station in the quiver, flight and impact models.
Art.arrowhead = (f, id, tip = 0, fallen = false) => {
  const { pi, tau, alloy } = Art;
  const point = (x, y, z) => (fallen ? [x, -tip - z, y] : [x, y, z + tip]);
  const turn = (paint, dims, n = 12) => f.turn(paint, ...point(0, 0, 0), dims, 1, n, fallen ? pi : pi / 2);
  const metal = alloy(0x616f85),
    edge = alloy(0xdbe5f3),
    black = alloy(0x273850),
    gold = alloy(0xe6b461);
  const accent = alloy(FrostFletching.styles[id].color);
  turn(
    black,
    [
      [-0.241, 0],
      [-0.24, 0.019],
      [-0.173, 0.023],
      [-0.146, 0.016],
      [-0.1, 0.014],
    ],
    9,
  );
  for (const d of [-0.237, -0.201, -0.172])
    turn(
      d === -0.201 ? accent : gold,
      [
        [d - 0.004, 0.018],
        [d, 0.024],
        [d + 0.009, 0.024],
        [d + 0.012, 0.019],
      ],
      10,
    );
  const bar = (paint, a, b, r) => f.beam(paint, point(...a), point(...b), r, r);
  if (id === 3) {
    // Eight raised ribs and a broad striking cap, with a recessed centre.
    turn(
      accent,
      [
        [-0.169, 0.016],
        [-0.124, 0.034],
        [-0.117, 0.046],
        [-0.079, 0.064],
        [-0.041, 0.068],
        [-0.023, 0.063],
      ],
      16,
    );
    turn(
      black,
      [
        [-0.047, 0.067],
        [-0.042, 0.071],
        [-0.029, 0.071],
        [-0.026, 0.063],
      ],
      16,
    );
    turn(
      gold,
      [
        [-0.026, 0.062],
        [-0.019, 0.067],
        [-0.009, 0.067],
        [-0.003, 0.058],
        [0, 0.049],
        [0, 0.038],
        [-0.008, 0.035],
        [-0.008, 0],
      ],
      16,
    );
    for (let i = 0; i < 8; i++) {
      const t = (tau * i) / 8,
        x = Math.cos(t),
        y = Math.sin(t);
      bar(gold, [x * 0.039, y * 0.039, -0.122], [x * 0.068, y * 0.068, -0.047], 0.009);
    }
    return;
  }
  if (id === 4) {
    turn(
      black,
      [
        [-0.188, 0.023],
        [-0.111, 0.024],
        [-0.04, 0.008],
        [0, 0],
      ],
      6,
    );
    for (let i = 0; i < 3; i++) {
      const a = (tau * i) / 3;
      bar(edge, [0.022 * Math.cos(a), 0.022 * Math.sin(a), -0.163], [0, 0, -0.003], 0.006);
      bar(
        accent,
        [0.032 * Math.cos(a), 0.032 * Math.sin(a), -0.182],
        [0.017 * Math.cos(a), 0.017 * Math.sin(a), -0.101],
        0.008,
      );
    }
    return;
  }
  if (id === 1) {
    // Square-section bodkin. Flat facet normals keep the ridges legible.
    for (let i = 0; i < 4; i++) {
      const a = pi * i * 0.5;
      const station = (t, r, z) => [Math.sin(t) * r, Math.cos(t) * r, z];
      const p = station(a, 0.043, -0.147),
        q = station(a + pi * 0.5, 0.043, -0.147);
      const b = station(a, 0.022, -0.175),
        c = station(a + pi * 0.5, 0.022, -0.175);
      f.face(i % 2 ? metal : edge, [point(...q), point(...p), point(0, 0, 0)]);
      f.face(black, [point(...p), point(...q), point(...c), point(...b)]);
      bar(accent, b, p, 0.005);
      bar(edge, p, [0, 0, -0.004], 0.003);
      const flute = (t, k) =>
        station(a + (t * pi) / 2, (0.043 * k * 0.707) / Math.cos(pi * 0.5 * (t - 0.5)) + 0.0015, -0.147 * k);
      for (const side of [0.181, 0.817]) bar(gold, flute(side, 0.93), flute(0.5, 0.29), 0.0025);
      for (const t of [0.88, 0.749, 0.616]) bar(black, flute(0.38, t), flute(0.62, t), 0.0034);
    }
    return;
  }
  const wing = id === 2;
  // Bilateral cuts. Each edge has an unpainted bevel and four triangular
  // faces between the central spine and the sharpened shoulders.
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const base = point(0, 0, 0),
        side = point(x * (wing ? 0.097 : 0.058), 0, wing ? -0.208 : -0.154);
      const ridge = point(0, y * 0.023, -0.126),
        heel = point(0, 0, -0.189);
      const lip = point(x * (wing ? 0.073 : 0.042), y * 0.007, wing ? -0.169 : -0.137);
      const face = (paint, a, b, c) => f.face(paint, x * y > 0 ? [a, b, c] : [c, b, a]);
      face(wing ? Art.chased(0xa4492e) : metal, base, lip, ridge);
      face(edge, base, side, lip);
      face(black, ridge, lip, heel);
      face(metal, heel, lip, side);
      // An etched fuller follows the two planes without projecting
      // beyond the cutting edge. Interpolate on the actual metal facets.
      const path = (w, r, pad = 0.001) =>
        point(
          x * (wing ? 0.073 : 0.042) * w,
          y * (0.007 * w + 0.023 * r + pad),
          (wing ? -0.169 : -0.137) * w - 0.126 * r,
        );
      const trace = (a, b, tone, size = 0.0021) => f.beam(tone, path(...a), path(...b), size);
      trace([0.03, 0.83], [0.03, 0.305], gold, 0.0028);
      trace([0.03, 0.83], [0.364, 0.568], gold);
      trace([0.364, 0.568], [0.713, 0.103], black, 0.004);
      trace([0.713, 0.103], [0.332, 0.129], gold);
      trace([0.742, 0.171], [0.242, 0.374], edge);
      if (wing) {
        trace([0.1, 0.446], [0.226, 0.346], gold);
        trace([0.226, 0.346], [0.105, 0.13], edge);
        trace([0.2, 0.704], [0.148, 0.471], black, 0.0036);
        const p = path(0.187, 0.517, 0.003);
        f.rock(gold, ...p, 0.018, 0.013, 0.018);
        f.rock(black, ...path(0.187, 0.517, 0.008), 0.012, 0.01, 0.012);
      }
    }
  for (const i of [-1, 1]) bar(gold, [0, i * 0.02, -0.138], [0, i * 0.006, -0.031], 0.005);
};
// Stations are measured from the string groove along the wooden shaft.
// The hands, quiver, flying arrow and two broken pieces use one model.
// In the recovery frame the tip faces -Y, otherwise it faces +Z.
Art.shaft = (f, id, tip, { fallen = false, section = 0, quiver = false } = {}) => {
  const { pi, tau, alloy } = Art;
  const rear = FrostFletching.shaft - tip;
  const point = (x, y, u) => (fallen ? [x, rear - u, y] : [x, y, u - rear]);
  const shaft = (paint, lo, hi, w) =>
    f.rod(paint, ...point(0, 0, (lo + hi) * 0.5), w, hi - lo, w, fallen ? 0 : pi / 2);
  const brass = alloy(0xe7bf7e),
    bone = alloy(0xf4d9ad),
    umber = 0x5a3025;
  const dyed = alloy(FrostFletching.styles[id].color);
  const ash = alloy(0x94542b);
  const split = 0.64;
  shaft(ash, section === 1 ? split : 0.024, quiver ? 0.563 : section === 2 ? split : 1.006, 0.026);
  if (section) f.tip(0xf1c486, ...point(0, 0, split), 0.023, 0.088, 0.021, section === 1 ? 0 : pi, 0, 0.104);
  if (!quiver && section !== 2) {
    Art.arrowhead(f, id, tip, fallen);
    shaft(dyed, 0.925, 0.954, 0.034);
  }
  if (section === 1) return;
  // Double horn nock, throat and tight binding behind the feathers.
  for (const d of [-1, 1]) {
    const a = point(d * 0.014, 0, -0.012);
    const b = point(d * 0.011, 0, 0.031);
    f.beam(bone, a, b, 0.012, 0.014);
  }
  shaft(umber, 0.011, 0.053, 0.036);
  shaft(brass, 0.016, 0.029, 0.04);
  shaft(dyed, 0.043, 0.052, 0.038);
  shaft(umber, 0.246, 0.306, 0.032);
  shaft(brass, 0.25, 0.259, 0.037);
  shaft(brass, 0.289, 0.302, 0.036);
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3;
    const tip = (r, u) => point(Math.sin(a) * r, Math.cos(a) * r, u);
    const vane = [
      tip(0.011, 0.051),
      tip(0.056, 0.032),
      tip(0.055, 0.139),
      tip(0.037, 0.204),
      tip(0.012, 0.264),
    ];
    const map = [
      [0, 0.08],
      [1, 0],
      [0.97, 0.46],
      [0.56, 0.74],
      [0, 1],
    ];
    f.face(dyed, vane, map);
    f.face(i === 0 ? brass : dyed, vane.slice().reverse(), map.slice().reverse());
    f.beam(brass, vane[1], vane[2], 0.006);
    f.beam(bone, vane[3], vane[4], 0.006);
    f.beam(umber, tip(0.012, 0.096), tip(0.055, 0.065), 0.006);
    f.beam(bone, tip(0.012, 0.122), tip(0.055, 0.091), 0.005);
  }
};
// The bow and the armillary staff are fitted from the same metal, lacquer,
// stones and smithing options as a blade. Shapes are in local hand space.
Art.longarms = (() => {
  const { T, pi, tau, lit, alloy, Form } = Art;
  const { mount, brooch, leaf, crest, chain } = Art.craft;
  const both = [-1, 1],
    ivory = alloy(0xe8edf2),
    oak = 0x553024,
    hide = 0x372027;
  const up = new T.Vector3(0, 1, 0),
    down = new T.Vector3(0, -1, 0);
  function binding(f, p, y, span, r, steps = 8) {
    f.rod(hide, 0, y, 0, r * 2, span, r * 2);
    for (let k = 0; k <= steps; k++) {
      const offset = (k / steps - 0.5) * span;
      f.hoop(
        !k || k === steps ? p.edge : k % 2 ? oak : p.panel,
        0,
        y + offset,
        0,
        r,
        Math.min(0.014, (0.57 * span) / steps),
        pi * 0.5,
        !k || k === steps ? 0 : 0.17,
        0,
        9,
      );
    }
  }
  const { cordMarker, limb } = FrostTiller;
  const flipThread = new T.Quaternion(0, 0, 1, 0);
  function tension(lines, nock) {
    const [y, z] = FrostTiller.ties(nock);
    for (let i = 0; i < 2; i++) {
      const l = lines[i];
      l.position.set(0, both[i] * y, z);
      const v = vector.copy(nock).sub(l.position);
      l.scale.y = v.length();
      // Work from the nearer pole. Rotating +Y to almost -Y would
      // quantize away the last fraction of the string's recoil.
      if (both[i] > 0) l.quaternion.setFromUnitVectors(down, v.normalize()).multiply(flipThread);
      else l.quaternion.setFromUnitVectors(up, v.normalize());
    }
  }
  const vector = new T.Vector3();
  function serving(edge, panel) {
    const twine = new Form();
    // A dark waxed core keeps the edge visible against the kiln.
    // Alternate strands twist in one direction along the free span.
    twine.rod(0x38212a, 0, 0.5, 0, 0.014, 1, 0.014);
    for (const sign of both) {
      const path = [];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72,
          a = t * 9 * tau;
        path.push([sign * 0.0048 * Math.sin(a), 0.073 + 0.809 * t, sign * 0.0048 * Math.cos(a), 0.0042]);
      }
      twine.sweep(sign > 0 ? ivory : 0xb0693e, path, 4);
    }
    // Reinforced tip binding, central serving and two nock locators.
    for (const [y, h] of [
      [0.044, 0.081],
      [0.93, 0.14],
    ]) {
      twine.rod(panel, 0, y, 0, 0.022, h, 0.022);
      for (const side of both) {
        const l = y + side * (h * 0.5 - 0.009);
        twine.rod(edge, 0, l, 0, 0.027, 0.012, 0.027);
        twine.rod(0xd1a067, 0, l - side * 0.012, 0, 0.025, 0.006, 0.025);
      }
    }
    twine.rod(0x341723, 0, 0.972, 0, 0.028, 0.033, 0.028);
    twine.rod(ivory, 0, 0.978, 0, 0.032, 0.011, 0.032);
    return twine;
  }
  function bow(f, p, display) {
    const { edge, steel, gem, panel } = p;
    const horn = Art.horn(0xcfa56f);
    binding(f, p, 0, 0.331, 0.046, 11);
    f.beam(edge, [-0.094, 0.123, 0], [0, 0.123, 0], 0.023);
    const lines = [];
    for (const d of both) {
      Art.attire.ballast(f, p, limb, d);
      const start = f.parts.get(steel.material)?.p.length || 0;
      f.sweep(
        steel,
        limb.map(([y, z, r]) => [0, y * d, z, r]),
        10,
      );
      if (p.temper) {
        // Use the actual sweep, including the angle of each joint.
        // FrostTiller will bend each mark with the loaded limb.
        const points = f.parts.get(steel.material).p;
        const at = (j, i) => {
          const k = start + (j * 11 + i) * 3;
          return points.slice(k, k + 3);
        };
        for (let j = 1; j <= 6; j++)
          for (const i of [1, 3, 6, 8]) {
            const quad = [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)];
            const rank = j < 4 ? 6 + 2 * (3 - j) : 2 * (j - 4);
            for (let h = 0; h < 2; h++)
              Art.attire.strike(f, p, rank + h, quad, h / 2, (h + 1) / 2, true);
          }
      }
      for (const a of both) {
        f.sweep(
          a === 1 ? edge : panel,
          limb.map(([y, z, r]) => [0, y * d, z + r * a * 0.91, r * 0.317]),
          6,
        );
        f.sweep(
          horn,
          limb.slice(1, -1).map(([y, z, r]) => [a * r * 0.91, y * d, z, r * 0.202]),
          5,
        );
      }
      // Transverse pins tie the horn and the two outer laminations to
      // the neutral axis. They flex with both halves of the same limb.
      for (const j of [1, 3, 6]) {
        const [y, z, r] = limb[j];
        f.rod(edge, 0, d * y, z, r * 0.374, r * 2.33, r * 0.374, 0, 0, pi / 2);
        for (const side of both)
          f.rock(steel, side * r * 1.157, d * y, z, r * 0.217, r * 0.276, r * 0.276);
      }
      f.sweep(
        panel,
        [
          [0, d * 0.187, 0.027, 0.056],
          [0, d * 0.264, 0.11, 0.069],
          [0, d * 0.351, 0.123, 0.052],
          [0, d * 0.541, 0.044, 0.004],
        ],
        7,
      );
      for (const a of both) {
        // Tines face away from the shooter's forearm, leaving the
        // interior of the bow and the line of the shaft clear.
        f.sweep(
          edge,
          [
            [0, d * 0.21, 0.014, 0.027],
            [a * 0.101, d * 0.282, 0.074, 0.028],
            [a * 0.052, d * 0.374, 0.112, 0.017],
            [0, d * 0.463, 0.112, 0.003],
          ],
          6,
        );
        leaf(f, edge, steel, [a * 0.051, d * 0.336, 0.088], [a * 0.097, d * 0.607, 0.011], 0.044, ivory);
        leaf(f, edge, panel, [a * 0.044, d * 0.256, 0.104], [a * 0.149, d * 0.473, 0.052], 0.038, p.inlay);
        f.sweep(
          edge,
          [
            [a * 0.029, d * 0.896, -0.358, 0.02],
            [a * 0.046, d * 0.978, -0.38, 0.025],
            [a * 0.014, d * 1.072, -0.345, 0.011],
          ],
          6,
        );
      }
      f.sweep(
        edge,
        [
          [0, d * 0.984, -0.382, 0.033],
          [0, d * 1.047, -0.361, 0.034],
          [0, d * 1.128, -0.303, 0.026],
          [0, d * 1.155, -0.211, 0.002],
        ],
        7,
      );
      f.sweep(
        p.inlay,
        [
          [0, d * 0.53, 0.017, 0.012],
          [0, d * 0.604, -0.009, 0.017],
          [0, d * 0.734, -0.176, 0.01],
          [0, d * 0.821, -0.271, 0.002],
        ],
        5,
      );
      Art.attire.collet(f, p, 0, d * 0.298, 0.2, 0.054, 0.077, 0.124);
      f.rod(edge, 0, d * 0.165, 0, 0.154, 0.039, 0.15);
      for (let j = 0; j < 4; j++)
        f.hoop(
          j === 2 ? panel : edge,
          0,
          d * (0.667 + j * 0.027),
          -0.17 - 0.029 * j,
          0.043,
          0.011,
          pi / 2 + d * 0.84,
          0,
          0,
          9,
        );
      const eye = d * cordMarker[1];
      f.rod(panel, 0, eye, cordMarker[2], 0.086, 0.048, 0.086, 0.416 * d);
      for (const band of both) {
        f.rod(edge, 0, eye + band * 0.022, cordMarker[2] + 0.009 * band * d, 0.089, 0.009, 0.089, 0.416 * d);
        f.rock(ivory, band * 0.043, eye, cordMarker[2], 0.024, 0.025, 0.032);
      }
      lines.push(mount(f.group, serving(edge, panel), 0, eye, cordMarker[2]));
    }
    Art.attire.socketMarks(f, p, 0, 0.396, 0.173);
    if (!p.field) f.glow(0, 0.301, 0.205, gem, 0.354, 0.39);
    if (display) f.group.rotation.y = -1.098;
    tension(lines, new T.Vector3(0, 0, cordMarker[2]));
    f.group.userData.lines = lines;
  }
  // Turn the upper strap in to the collar and cross the lower strap
  // to the belt. Both ends stay beneath the cloth as the quiver rocks.
  function harness(f, edge, top) {
    const leather = Art.hide(0x583324);
    const seam = Art.hide(0x8d6441);
    const tie = top
      ? [
          [0.274, 0.167],
          [0.215, 0.19],
          [0.165, 0.247],
          [0.132, 0.341],
        ]
      : [
          [0, 0.19],
          [-0.006, 0.233],
          [-0.071, 0.269],
          [-0.114, 0.33],
        ];
    // A rectangular strap with a finished edge and a brass keeper.
    const point = (i, across, depth) => {
      const [u, z] = tie[i];
      const v = u + 0.78 * depth;
      const w = z + 0.62 * depth;
      return top ? [across, v, w] : [v, -0.346 + across, w];
    };
    const width = 0.044,
      thick = 0.012;
    for (const d of both) {
      const h = d * thick,
        x = d * width;
      for (let i = 0; i < tie.length - 1; i++) {
        const j = i + 1;
        const face = [point(i, -x, h), point(j, -x, h), point(j, x, h), point(i, x, h)];
        const rim = [point(i, x, h), point(j, x, h), point(j, x, -h), point(i, x, -h)];
        if (!top) face.reverse();
        if (top ? d < 0 : d > 0) rim.reverse();
        f.face(leather, face);
        f.face(seam, rim);
      }
      f.sweep(
        edge,
        [
          [...point(1, x, -thick), 0.007],
          [...point(1, x, thick), 0.007],
        ],
        5,
      );
      f.sweep(
        edge,
        [
          [...point(1, -x, h), 0.007],
          [...point(1, x, h), 0.007],
        ],
        5,
      );
      const stud = point(2, d * 0.023, thick);
      f.rock(edge, stud[0], stud[1], stud[2], 0.014, 0.014, 0.014);
    }
  }
  // Two stamped saddles share the tube's curve, then narrow to a
  // chamfered leather eye. The upper pivot turns across the lower one.
  function saddle(f, { steel, edge }, y, radius) {
    const leather = Art.hide(0x533024);
    const contour = (x, h, cut, z, curved) =>
      [
        [-x + cut, -h],
        [x - cut, -h],
        [x, -h + cut],
        [x, h - cut],
        [x - cut, h],
        [-x + cut, h],
        [-x, h - cut],
        [-x, -h + cut],
      ].map(([u, v]) => [u, y + v, z + (curved ? Math.sqrt(radius * radius - u * u) : 0)]);
    // Sink the plate's foot beneath the tapered shell on both sides
    // of the narrow band. Keep the band itself flush, even at the top
    // mount where the tube has no steel sleeve beneath it.
    const band = (surface, profile) =>
      f.turn(
        surface,
        0,
        y,
        0,
        profile.map(([h, r]) => [h, radius + r]),
        1,
        14,
      );
    band(steel, [
      [-0.014, -0.032],
      [-0.008, -0.004],
      [0.008, -0.004],
      [0.014, -0.032],
    ]);
    band(edge, [
      [-0.009, -0.006],
      [0, 0.008],
      [0.009, -0.006],
    ]);
    let base = contour(0.095, 0.034, 0.02, -0.039, true);
    function loft(metal, x, h, cut, z, curved = false) {
      const rim = contour(x, h, cut, z, curved);
      for (let i = 0; i < base.length; i++) {
        const j = (i + 1) % base.length;
        f.face(metal, [base[i], base[j], rim[j], rim[i]]);
      }
      base = rim;
    }
    loft(steel, 0.103, 0.036, 0.021, 0.008, true);
    loft(edge, 0.093, 0.039, 0.019, 0.014, true);
    loft(leather, 0.061, 0.043, 0.015, 0.176);
    loft(edge, 0.067, 0.05, 0.017, 0.183);
    loft(steel, 0.067, 0.05, 0.017, 0.195);
    loft(edge, 0.06, 0.043, 0.015, 0.202);
    loft(leather, 0.048, 0.032, 0.012, 0.213);
    for (let i = 0; i < base.length; i++)
      f.face(leather, [base[i], base[(i + 1) % base.length], [0, y, 0.216]]);
    if (y > 0) leaf(f, steel, edge, [-0.039, y, 0.214], [0.039, y, 0.214], 0.017, null, 0.5);
    const pivot = (s) => (y > 0 ? [s * 0.053, y - 0.046, 0.188] : [-0.006, y + s * 0.041, 0.208]);
    f.sweep(
      steel,
      both.map((s) => [...pivot(s), 0.011]),
      6,
    );
    for (const s of both) {
      const [x, h, z] = pivot(s);
      f.rock(edge, x, h, z, 0.026, 0.026, 0.026);
      f.rock(edge, s * 0.066, y, 0.189, 0.02, 0.022, 0.02);
    }
  }
  // The case faces local -Z. Roll the bezel out towards the viewer
  // over the curved shell, keeping the stone inside its four brass pins.
  function bezel(f, { steel, edge, inlay, gem }) {
    const stone = inlay ?? lit(gem);
    const facets = Array.from({ length: 12 }, (_, i) => {
      const a = (i * tau) / 12;
      return [Math.sin(a), Math.cos(a)];
    });
    const oval = (w, h, r) =>
      facets.map(([u, v]) => {
        const x = w * u;
        return [x, 0.007 + h * v, -Math.sqrt(r * r - x * x)];
      });
    let rim = oval(0.061, 0.067, 0.114);
    function seat(metal, w, h, r) {
      const next = oval(w, h, r);
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        f.face(metal, [rim[i], rim[j], next[j], next[i]]);
      }
      rim = next;
    }
    seat(steel, 0.064, 0.07, 0.134);
    seat(edge, 0.059, 0.064, 0.141);
    for (const i of [1, 5, 7, 11]) {
      const [x, y, z] = rim[i];
      f.rock(edge, x, y, z, 0.014, 0.015, 0.014);
    }
    seat(steel, 0.042, 0.051, 0.135);
    seat(edge, 0.033, 0.043, 0.146);
    seat(stone, 0.014, 0.018, 0.156);
    for (let i = 0; i < rim.length; i++)
      f.face(stone, [rim[i], rim[(i + 1) % rim.length], [0, 0.007, -0.158]]);
  }
  function quiver(torso, p) {
    const { steel, edge, panel } = p;
    const f = new Form();
    f.turn(
      panel,
      0,
      0,
      0,
      [
        [-0.462, 0.094],
        [-0.298, 0.118],
        [0.136, 0.124],
        [0.337, 0.149],
        [0.402, 0.165],
      ],
      1,
      14,
    );
    for (const [y, r] of [
      [-0.45, 0.109],
      [-0.34, 0.124],
      [0.252, 0.151],
      [0.357, 0.165],
      [0.4, 0.171],
    ]) {
      f.rod(steel, 0, y, 0, r * 2, 0.052, 2 * r);
      f.hoop(edge, 0, y, 0, r, 0.015, pi * 0.5, 0, 0, 12);
    }
    f.rod(hide, 0, 0.423, 0, 0.296, 0.008, 0.296);
    for (let j = 0; j < 6; j++) {
      // Centre the stamped badge between ribs. The shafts retain
      // their stagger around the lip of the case.
      const rib = ((j + 0.5) * tau) / 6;
      f.sweep(
        edge,
        [
          [-0.1 * Math.sin(rib), -0.38, 0.1 * Math.cos(rib), 0.009],
          [-0.143 * Math.sin(rib), 0.254, 0.143 * Math.cos(rib), 0.012],
        ],
        5,
      );
      const a = (j * tau) / 6 + 0.3;
      const bolt = new Form();
      Art.shaft(bolt, p.headType ?? 0, FrostFletching.shaft, { quiver: true });
      const tail = mount(f.group, bolt, 0.142 * Math.sin(a), 0.796 + (j % 3) * 0.062, 0.142 * Math.cos(a));
      tail.rotation.set(pi / 2 + 0.157 * Math.cos(a), -0.164 * Math.sin(a), j * 2);
    }
    bezel(f, p);
    // Harness tabs tie the tube to the gorget and rear belt. Use
    // the same local anchors as the cloth constraint beneath the tube.
    for (const d of both) {
      const y = d > 0 ? 0.304 : -0.346;
      harness(f, edge, d > 0);
      const radius = d > 0 ? 0.163 : 0.13;
      saddle(f, p, y, radius);
      for (const x of [-0.113, 0.113]) f.rock(edge, x, y, -0.073, 0.024, 0.027, 0.024);
    }
    const q = mount(torso, f, -0.015, 1.75, -0.475);
    q.name = "Quiver";
    q.scale.set(0.838, 0.938, 0.838);
    q.rotation.set(-0.078, 0, 0.822);
    return q;
  }
  // A nested astrolabe with two free axes. Along with the stone, each band
  // moves as a rigid joint in the shared player skin, even in combat.
  function prism(f, p) {
    const glass = lit(p.gem);
    const point = (j, r, y) => {
      const a = (j * tau) / 8;
      return [r * Math.cos(a), y, r * Math.sin(a)];
    };
    for (const d of both) {
      for (let j = 0; j < 8; j++) {
        const a = point(j, 0.118, 0);
        const b = point(j + 1, 0.118, 0);
        const c = point(j + 0.236 * d, 0.068, d * 0.073);
        const e = point(j + 1 + 0.236 * d, 0.068, d * 0.073);
        const light = j % 2 ? 0.796 : 1.314;
        f.face(glass, [a, b, c], undefined, [0.339, light, 1.187]);
        f.face(glass, [b, e, c], undefined, [0.557, light, 0.721]);
        f.face(glass, [c, e, [0, d * 0.189, 0]], undefined, [0.463, light, 0.302]);
      }
      f.hoop(p.edge, 0, d * 0.025, 0, 0.096, 0.012, pi / 2, 0, 0, 9);
      f.hoop(ivory, 0, d * 0.079, 0, 0.059, 0.008, pi / 2, 0, 0, 9);
    }
    f.glow(0, 0, 0, p.gem, 0.735 + 0.1 * p.tier, p.field ? 0.423 : 0.678);
    f.glow(0, 0, 0.101, 0xffffff, 0.211, p.field ? 0.294 : 0.561);
  }
  function staff(f, p) {
    const { edge, steel, gem, panel } = p;
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [-0.958, 0.001],
        [-0.849, 0.059],
        [-0.782, 0.064],
        [-0.72, 0.038],
        [-0.416, 0.041],
        [-0.234, 0.049],
        [0.273, 0.057],
        [0.521, 0.041],
        [0.731, 0.057],
        [0.811, 0.084],
        [0.923, 0.117],
        [0.946, 0.026],
      ],
      1,
      11,
    );
    binding(f, p, 0, 0.469, 0.057, 15);
    for (const d of both) {
      for (const a of both) {
        f.sweep(
          edge,
          [
            [d * 0.041, -0.706, a * 0.016, 0.011],
            [d * 0.031, -0.387, a * 0.029, 0.014],
            [d * 0.055, -0.25, 0, 0.01],
          ],
          5,
        );
        f.sweep(
          edge,
          [
            [d * 0.051, 0.237, 0, 0.013],
            [d * 0.041, 0.479, a * 0.026, 0.012],
            [d * 0.026, 0.649, a * 0.046, 0.014],
            [0, 0.788, a * 0.078, 0.019],
          ],
          5,
        );
        f.sweep(
          a < 0 ? edge : steel,
          [
            [d * 0.047, 0.677, a * 0.017, 0.029],
            [d * 0.126, 0.803, a * 0.046, 0.046],
            [d * 0.221, 0.868, a * 0.093, 0.021],
            [d * 0.291, 0.989, a * 0.066, 0.001],
          ],
          7,
        );
      }
      leaf(f, edge, panel, [0, -0.891, 0.018], [d * 0.045, -0.596, 0.028], 0.036, p.inlay);
      leaf(f, edge, panel, [d * 0.019, 0.781, 0.083], [d * 0.194, 0.629, 0.021], 0.08, ivory);
      leaf(f, steel, edge, [d * 0.055, 0.86, 0.111], [d * 0.212, 0.738, 0.046], 0.056, p.inlay);
      leaf(f, edge, steel, [d * 0.071, 0.877, 0.079], [d * 0.276, 0.859, 0], 0.061, ivory);
    }
    for (const [y, r] of [
      [-0.834, 0.063],
      [-0.749, 0.064],
      [-0.259, 0.073],
      [0.258, 0.075],
      [0.683, 0.061],
      [0.746, 0.087],
      [0.814, 0.101],
      [0.896, 0.109],
    ]) {
      f.rod(edge, 0, y, 0, r * 2, 0.027, r * 2);
      f.hoop(panel, 0, y + 0.02, 0, r, 0.008, pi * 0.5, 0, 0, 11);
    }
    const y = 1.214;
    const gear = new Form(),
      gemstone = new Form();
    f.hoop(steel, 0, y, 0, 0.322, 0.039, 0, 0, 0, 40);
    for (const d of both) f.hoop(edge, 0, y, d * 0.031, 0.32, 0.011, 0, 0, 0, 40);
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24,
        x = Math.sin(a),
        v = Math.cos(a);
      f.box(edge, x * 0.329, y + v * 0.329, 0.022, 0.018, i % 3 ? 0.047 : 0.077, 0.068, 0, 0, -a);
      f.box(i % 6 ? edge : ivory, x * 0.329, y + v * 0.329, -0.038, 0.009, i % 3 ? 0.028 : 0.06, 0.013, 0, 0, -a);
      if (i % 3) continue;
      const span = i % 6 ? 0.429 : i === 0 ? 0.564 : 0.475;
      leaf(f, edge, steel, [x * 0.304, y + v * 0.304, 0.004], [x * span, y + v * span, 0], 0.038, ivory);
      brooch(f, edge, gem, x * 0.329, y + v * 0.329, 0.047, 0.034, 5);
      if (v > 0 || !x || i === 12) continue;
      const from = [0.33 * x, y + 0.33 * v, 0.012],
        to = [x * 0.352, from[1] - 0.136, 0.018];
      chain(f, edge, from, to, 0.001, 0.016, 6);
      leaf(f, edge, lit(gem), to, [to[0], to[1] - 0.122, 0.018], 0.022);
    }
    f.rod(edge, 0, y, 0, 0.022, 0.592, 0.022);
    gear.hoop(edge, 0, 0, 0, 0.242, 0.017, 0, 0, 0, 28);
    gear.hoop(steel, 0, 0, 0, 0.269, 0.011, 0, 0, 0, 28);
    gear.hoop(ivory, 0, 0, 0, 0.234, 0.009, 0.847, 0, 0, 28);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      gear.rock(i % 3 ? steel : p.inlay, 0.256 * Math.sin(a), 0.256 * Math.cos(a), 0, 0.035, 0.036, 0.033);
      if (p.temper > i) {
        // A new bridge in the rotating astrolabe at each detent.
        const theta = a + pi / 12;
        const x = Math.sin(theta), v = Math.cos(theta);
        gear.box(steel, x * 0.247, v * 0.247, 0, 0.052, 0.036, 0.037, 0, 0, -theta);
        for (const side of both) {
          const at = (s, r) => [x * r + v * s * side, v * r - x * s * side, side * 0.0185];
          Art.attire.strike(gear, p, i, [at(-0.025, 0.231), at(0.025, 0.231), at(0.025, 0.263), at(-0.025, 0.263)]);
        }
      }
    }
    prism(gemstone, p);
    const ring = mount(f.group, gear, 0, y, 0);
    ring.rotation.y = 0.903;
    const star = mount(f.group, gemstone, 0, y, 0);
    f.group.userData.orbit = { ring, star };
    crest(f, steel, edge, gem, 0, 0.832, 0.064, 0.102, 7);
    Art.attire.peen(f, p, 0, 0.832, -0.122, 0.07);
    Art.attire.socketMarks(f, p, 0, 0.31, 0.061);
  }
  const v = new T.Vector3(),
    elbow = new T.Vector3(),
    axis = new T.Vector3(),
    grip = new T.Vector3(),
    orient = new T.Quaternion(),
    inv = new T.Quaternion(),
    hand = new T.Quaternion(),
    ready = new T.Quaternion(),
    euler = new T.Euler(),
    nock = new T.Vector3(),
    spot = new T.Vector3(),
    pole = new T.Vector3();
  // Solve the two links without stretching a hand to reach a desired point.
  // Targets are relative to the actor. The shoulder offset and the elbow
  // guide are expressed in chest coordinates before the solve.
  const guardAxis = new T.Vector3(-0.32, -0.38, 1).normalize();
  const hingeFrame = new T.Matrix4(), hingeX = new T.Vector3(),
    hingeY = new T.Vector3(), hingeZ = new T.Vector3();
  function reach(arm, chest, dest, guide, cutting = false) {
    const shoulder = arm.upper.position;
    inv.copy(chest.quaternion).invert();
    v.copy(dest).sub(chest.position).applyQuaternion(inv).sub(shoulder);
    const first = -arm.lower.position.y, second = -arm.fist.position.y;
    const distance = Math.min(first + second - .002, Math.max(0.157, v.length()));
    axis.copy(v).normalize();
    if (cutting && axis.lengthSq() < 1e-12) axis.copy(guardAxis);
    const along = (first * first - second * second + distance * distance) / (2 * distance);
    if (cutting) {
      // Projecting a fixed pole onto the wrist plane flips the elbow
      // when an inside cut pulls the hand back along that pole. Carry
      // the bend plane from a forward guard in the shoulder's frame.
      // This choice depends only on the pose, even on a replay seek.
      orient.setFromUnitVectors(guardAxis, axis);
      elbow.copy(guide).projectOnPlane(guardAxis).applyQuaternion(orient);
    } else elbow.copy(guide).applyQuaternion(inv);
    elbow
      .addScaledVector(axis, -elbow.dot(axis))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, first * first - along * along)))
      .addScaledVector(axis, along);
    if (cutting) {
      // Align the humerus with the elbow's bend plane, including at
      // the top of a chop. This leaves the elbow a single flexion axis
      // rather than an arbitrary half turn around an upright upper arm.
      hingeY.copy(elbow).normalize().negate();
      hingeX.crossVectors(hingeY, axis).normalize();
      hingeZ.crossVectors(hingeX, hingeY);
      arm.upper.quaternion.setFromRotationMatrix(hingeFrame.makeBasis(hingeX, hingeY, hingeZ));
    } else arm.upper.quaternion.setFromUnitVectors(down, v.copy(elbow).normalize());
    v.copy(axis).multiplyScalar(distance).sub(elbow);
    orient.copy(arm.upper.quaternion).invert();
    arm.lower.quaternion.setFromUnitVectors(down, v.applyQuaternion(orient).normalize());
    // Local orientation of a held implement relative to actor space.
    hand.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion).invert();
    grip
      .copy(axis)
      .multiplyScalar(distance)
      .add(shoulder)
      .applyQuaternion(chest.quaternion)
      .add(chest.position);
  }
  function ease(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }
  // The longbow rides on the shield arm. In a close guard the forearm
  // turns across the body and the lower horn otherwise cuts through the
  // boot. Read the solved wrist in actor space, even on a cancelled draw.
  function carryBow(body, upper, arms) {
    const arm = arms[1], weapon = arms[0].weapon;
    hand.copy(body.quaternion).multiply(upper.quaternion);
    elbow.copy(upper.position).applyQuaternion(body.quaternion).add(body.position);
    elbow.add(v.copy(arm.upper.position).applyQuaternion(hand));
    hand.multiply(arm.upper.quaternion);
    elbow.add(v.copy(arm.lower.position).applyQuaternion(hand));
    hand.multiply(arm.lower.quaternion);
    grip.copy(arm.fist.position).applyQuaternion(hand).add(elbow);

    // Yield to the shot as the hand reaches forwards. There is no
    // separate timer to restart on an interruption or on a frozen frame.
    const rest = ease((0.858 - grip.z) / 0.518) * ease((0.8 - grip.z) / 0.11);
    if (!rest) return;
    const tuck = ease((0.46 - grip.x) / 0.38);
    const bend = ease((elbow.z - grip.z + 0.153) / 0.311);
    const close = ease((0.31 - grip.z) / 0.35);
    axis.set(
      -0.065 + 0.165 * close - 0.223 * tuck - 0.044 * bend,
      1,
      0.321 + 0.035 * close + 0.108 * tuck - 0.048 * bend,
    ).normalize();
    ready.copy(hand).multiply(weapon.quaternion);
    v.copy(up).applyQuaternion(ready);
    ready.premultiply(orient.setFromUnitVectors(v, axis));

    // Roll the string outside the sleeve. The guard can pass 180 degrees
    // from the firing line, so keep the wrap behind the drawing shoulder.
    const delta = inv.copy(ready).invert()
      .multiply(orient.setFromUnitVectors(up, axis))
      .multiply(orient.setFromAxisAngle(up, -0.484));
    const roll = Math.atan2(2 * delta.w * delta.y, 1 - 2 * delta.y * delta.y);
    ready.multiply(orient.setFromAxisAngle(up, (roll > 2.14 ? roll - tau : roll) * rest));
    axis.lerp(v, 1 - rest).normalize();
    ready.premultiply(orient.setFromUnitVectors(v.copy(up).applyQuaternion(ready), axis));
    weapon.quaternion.copy(hand.invert().multiply(ready));
    arm.fist.quaternion.copy(weapon.quaternion);
  }
  const releasePull = (snap) => (snap.charge < 0 ? 1 : 0.39 + 0.61 * ease(snap.charge * 1.6));
  const freeTime = (snap, pull) => snap.age - (0.008 + 0.465 * pull) / snap.speed;
  function carryString(actor, weapon, snap) {
    const follow = releasePull(snap),
      clock = freeTime(snap, follow);
    if (clock <= 0) {
      // Foot placement, the shoulder and both wrists are now final.
      // Resolve the projectile in that frame, including off-hand roll.
      const target = snap.tail;
      weapon.worldToLocal(actor.localToWorld(nock.set(target.x, target.y, target.z)));
    } else {
      rebound(snap, clock, follow);
    }
    tension(weapon.userData.lines, nock);
  }
  // If a regular draw is interrupted, carry the serving with the
  // fingers. If its shot has already left, spend the remaining impulse
  // in that shot's frame before putting a fresh arrow on the string.
  function bridgeDraw(actor, front, back, r, g) {
    const weapon = front.weapon;
    if (r.id === 4) {
      // The staff's moving core should not go dark between two draws.
      const star = weapon.userData.orbit.star;
      if (!r.mix) r.pulse = star.scale.x;
      else star.scale.setScalar(star.scale.x + (r.pulse - star.scale.x) * r.mix);
      return;
    }
    const shaft = weapon.children.find((o) => o.userData.nocked);
    const shield = back.weapon;
    if (!r.mix) {
      (r.cuff ??= new T.Vector3()).copy(shield.position);
      (r.buckler ??= new T.Quaternion()).copy(shield.quaternion);
      (r.pin ??= new T.Vector3()).copy(shaft.position);
      r.visible = shaft.scale.x > 0.5;
      if (r.visible && !r.cancel) r.pin.sub(weapon.worldToLocal(front.fist.getWorldPosition(spot)));
      return;
    }
    shield.position.lerp(r.cuff, r.mix);
    shield.quaternion.slerp(r.buckler, r.mix);
    const snap =
      r.snap &&
      FrostBallistics.recovery({
        h: { x: g.h.x, z: g.h.z, angle: r.yaw },
        art: { volley: { snap: { ...r.snap, age: r.snap.age + (g.time - r.at) } } },
      });
    if (snap && freeTime(snap, 1) <= 0) {
      shaft.scale.setScalar(0.0001);
      carryString(actor, weapon, snap);
      return;
    }
    weapon.worldToLocal(front.fist.getWorldPosition(spot));
    if (r.cancel && r.visible) {
      // The draw was cancelled. Let go of the serving as the fingers
      // open. Following the glove all the way back to the belt would
      // overextend the string and aim a second arrow during the roll.
      nock.lerpVectors(shaft.position, r.pin, r.mix);
      if (r.mix > 0.61) shaft.scale.setScalar(1);
    } else if (r.visible) {
      nock.copy(spot).addScaledVector(r.pin, r.mix);
      shaft.scale.setScalar(1);
    } else {
      if (snap) rebound(snap, freeTime(snap, 1), 1);
      else nock.copy(r.pin);
      nock.lerp(shaft.position, 1 - r.mix);
      if (spot.distanceTo(nock) > 0.048) shaft.scale.setScalar(0.0001);
    }
    shaft.position.copy(nock);
    tension(weapon.userData.lines, nock);
  }
  function rebound(snap, clock, follow) {
    // The slow heavy point keeps a little more of the impulse in the
    // arrow. A fast light shaft leaves a livelier string. Its two
    // transverse modes die away before the next attack.
    const carry = snap.speed / 29;
    const strength = 0.069 + 0.078 * follow;
    const d = Math.exp(-22 * clock);
    const phase = clock * (86 + 7 * carry);
    const overshoot = strength * carry * d * Math.sin(phase);
    nock.set(-0.079 * d * Math.cos(phase * 0.643), 0.147 * Math.exp(-18 * clock), cordMarker[2] + overshoot);
  }
  function rig(upper, arms, p, studio) {
    const [main, off] = arms,
      weapon = main.weapon,
      buckler = off.weapon;
    const archery = p.skin === 3;
    const orbit = weapon.userData.orbit;
    let shaft, pack;
    if (archery) {
      off.lower.add(weapon);
      const f = new Form();
      Art.shaft(f, p.headType ?? 0, FrostFletching.shaft);
      shaft = mount(weapon, f);
      shaft.userData.nocked = true;
      pack = quiver(upper, p);
      buckler.scale.setScalar(0.649);
    }
    return (u, t, run, step, legs, body, head, world, soles) => {
      const phase = 1 - Math.max(0, u.swing / 0.32);
      const act = u.showCut
        ? {
            held: phase < 0.57,
            weight: phase / 0.561,
            strike: phase >= 0.57 ? (1 - phase) / 0.43 : 0,
            drawing: 0,
            guard: 0,
            recoil: 0,
          }
        : u.action;
      const brace = act ? Math.max(ease(act.guard * 3.46), ease(act.recoil)) : 0;
      const casting = u.cast > 0 && u.cast < 4;
      const cycle = u.cast === 0 && !u.showCut ? 0.32 * (p.balance?.beat ?? 1) : 0.32;
      const swing = casting ? 0 : Math.max(0, u.swing / cycle);
      const lift = act?.held && !studio && !u.showCut ? ease(Art.measure.raised(p.skin, act)) : 1;
      // The spawned vortex retains the charge after the key is let go.
      // Keep its staff tilt until the release has begun to carry the hand.
      const well = !archery && act?.strike > 0 && !u.showCut && world?.art?.volley?.wells?.at(-1);
      const opening = Art.measure.opening(well);
      const weight = act?.held ? ease(act.weight * 1.6) : well ? ease(well.charge * 1.6) : 0;
      const wind = weight * (act?.held ? 1 : opening);
      const drawing = act?.held ? (0.39 + 0.61 * wind) * lift : act?.drawing ? ease(act.drawing * 1.21) : 0;
      let recoil = act?.strike > 0 ? act.strike : !act && swing > 0 ? Math.min(1, swing / 0.65) : 0;
      if (!u.showCut && Art.measure.resumed(u)) {
        recoil =
          world?.art?.volley?.draw?.id === p.skin
            ? recoil * (1 - ease(Art.measure.raised(p.skin, act)))
            : Math.min(1, swing / 0.65);
      }
      const snap = archery ? u.bowSnap : null;
      const pull = snap ? releasePull(snap) : drawing;
      const clock = snap ? freeTime(snap, pull) : 0;
      const leave = snap ? 1 - ease(clock / 0.103) : 0;
      const surge = opening ? (0.39 + 0.61 * weight) * ease(Art.measure.prepare(4, well.charge)) : 0;
      const extend = Math.max(drawing, ease(recoil * 1.46));
      const aim = ((extend * (1 - opening) + surge * opening) * (1 - leave) + pull * leave) * (1 - brace);
      const pace = run * (1 - aim);
      const bounce = step * (1 - aim) * 0.109;
      const sway = Math.sin(2.42 * t) * 0.012;
      const push = Math.sin(pi * ease(1 - recoil));
      const moving = u.dash > 0 ? 1 : 0;
      upper.rotation.set(
        0.018 + sway + pace * 0.108 + moving * 0.29 + aim * 0.027 - push * 0.041 + brace * 0.144,
        (archery ? -0.217 : 0.078) +
          (archery ? -0.837 : 0.581) * aim +
          step * 0.113 * (1 - aim) -
          brace * 0.643,
        -bounce * 0.45 - 0.104 * aim,
      );
      // Shift the chest away from the shaft before solving the hands.
      // The serving passes beside the cheek, clear of the bow arm.
      if (archery && !studio && !u.showCut && aim) {
        upper.rotation.x -= 0.045 * aim;
        upper.quaternion.premultiply(orient.setFromAxisAngle(v.set(0, 0, 1), -0.079 * aim));
      }
      head.rotation.y = -upper.rotation.y * (0.65 + 0.296 * aim) + sway;
      head.rotation.x = -0.049 + aim * 0.051 + moving * 0.137;
      body.position.y -= 0.07 * (brace + aim) + push * 0.023;
      for (let i = 0; i < 2; i++) {
        legs[i].thigh.rotation.x -= (brace + aim) * (i ? 0.379 : 0.068);
        legs[i].shin.rotation.x += (brace + aim) * (i ? 0.524 : 0.249);
      }
      if (archery) {
        const extension = aim;
        const pass = studio ? 0.697 : 0.508;
        const x = 0.558 - extension * 0.781 - 0.536 * brace,
          y = 1.161 + 0.495 * extension + bounce + 0.289 * brace + 0.125 * pace + 0.084 * moving;
        const z = pass + (1.024 - pass) * extension + 0.27 * brace - 0.15 * push - (0.069 + 0.101 * aim) * moving;
        const line = snap?.line ?? act?.nocked;
        const align = snap ? leave : line ? (act.held ? lift : ease(drawing / 0.91)) : 0;
        ready.setFromEuler(
          euler.set(
            (0.164 * (1 - extension) - 0.062 * push) * (1 - align) + (line?.pitch ?? 0) * align,
            (-0.586 * (1 - extension) + 0.74 * brace) * (1 - align),
            -0.365 + 0.291 * extension + brace * 0.923 + bounce,
          ),
        );
        if (snap && leave) ready.premultiply(orient.setFromAxisAngle(up, line.yaw * leave));
        spot.set(x, y, z);
        nock.set(-0.079, 0.147, -0.369 - 0.465 * pull);
        if (align) {
          if (!u.fall) soles?.align(u);
          // Start from the same tip used by the physics sweep and solve
          // backwards to both hands, compensating for the current step.
          v.copy(nock);
          v.z += FrostFletching.shaft;
          v.applyQuaternion(ready).negate().sub(body.position);
          v.x += line.x ?? 0;
          v.y += line.y;
          v.z += line.z;
          spot.lerp(v, align);
        }
        if (!studio && !u.showCut && !brace && !snap && !line) {
          // The shield rim follows the bow hand after a loose. Give the
          // elbow room to clear the pauldron once the shaft is gone.
          spot.x += 0.105 * push;
          spot.z += 0.057 * push;
        }
        reach(off, upper, spot, pole.set(1, -0.56, -0.37));
        weapon.quaternion.copy(hand).multiply(ready);
        // The buckler sits on the outside of the bow arm. On a parry
        // the forearm comes across and presents its face to the attacker.
        orient.setFromEuler(euler.set(-0.032, 1.293 - brace * 1.238, 0.074));
        buckler.quaternion.copy(hand).multiply(orient);
        buckler.position
          .copy(v.set(0.104, 0.053, -0.177).applyQuaternion(hand))
          .addScaledVector(down, -off.fist.position.y)
          .add(v.set(0, 0, Art.craft.gripDepth * buckler.scale.x).applyQuaternion(buckler.quaternion));
        // Keep the free hand on its own bearing until the fingers
        // hook the string. The bow can still be tucked at this point.
        main.fist.quaternion.copy(ready);
        const turning = !studio && !u.showCut && !brace && !snap && line && (!act.held || lift < 1) &&
          Art.measure.nocking(u, world, upper, arms, grip, ready);
        const leftX = grip.x,
          leftY = grip.y,
          leftZ = grip.z;
        v.copy(nock).applyQuaternion(ready).add(grip);
        // Reach the moving string as the bow rolls into line. Finish
        // the hook before alignment, leaving full draw and release intact.
        const reachString = act?.held ? lift : turning ? ease(act.drawing * 1.5) : ease(drawing * 2);
        const resting = spot.set(-0.491 - 0.131 * brace, 1.169 - bounce + 0.474 * aim, 0.526 - 0.429 * aim);
        // On release the fingers continue behind the nock while
        // the shaft and string move forward together.
        if (snap) {
          const drop = ease(snap.age / 0.142);
          v.z -= 0.185 * ease(snap.age / 0.059);
          v.x -= 0.074 * ease(snap.age / 0.052);
          v.y += 0.031 * Math.sin(pi * drop);
          resting.lerp(v, 1 - drop);
        } else resting.lerp(v, reachString);
        reach(main, upper, resting, pole.set(-0.793, -0.604 + 0.813 * reachString, -1.04));
        if (line && !snap && !act.held && !act.strike) {
          const hook = turning ? ease((act.drawing - 1 / 3) * 3) : ease(act.drawing * 2);
          main.fist.quaternion.slerp(ready, hook).premultiply(hand);
        } else main.fist.quaternion.copy(hand).multiply(ready);
        if (reachString > 0.001) {
          // Blend into the actual draw hand, not an idealized location.
          spot.set(leftX, leftY, leftZ);
          v.copy(grip).sub(spot).applyQuaternion(inv.copy(ready).invert());
          nock.lerp(v, reachString);
        } else nock.set(0, 0, cordMarker[2]);
        if (!snap) tension(weapon.userData.lines, nock);
        shaft.position.copy(nock);
        shaft.scale.setScalar(reachString > 0.024 ? 1 : 0.0001);
        pack.rotation.z = 0.837 + bounce * 0.292;
        return;
      }
      reach(
        main,
        upper,
        spot.set(
          -0.543 + 0.437 * aim,
          1.194 + 0.33 * aim - bounce + 0.224 * brace,
          0.546 + 0.483 * aim - 0.237 * brace,
        ),
        pole.set(-1, -0.469, -0.57),
      );
      orient.setFromEuler(
        euler.set(
          0.178 + 1.219 * push + 0.324 * aim - 0.312 * wind,
          0.087,
          0.236 + 0.133 * brace - 0.189 * aim,
        ),
      );
      if (!studio && !u.showCut && !brace && !u.spell && !casting) {
        // Keep the lower ferrule outside the breastplate on release, as
        // for the invocation gesture. The tip rises around a fixed hand.
        axis.copy(upTool).applyQuaternion(orient);
        pole.copy(axis);
        Art.invocation.keepClear(upper, grip, pole, 0.958, false);
        orient.premultiply(ready.setFromUnitVectors(axis, pole));
      }
      weapon.quaternion.copy(hand).multiply(orient);
      const y = 1.195 + 0.287 * brace + 0.15 * aim + bounce;
      reach(
        off,
        upper,
        spot.set(0.524 - 0.412 * brace + 0.181 * aim, y, 0.534 + 0.274 * brace - 0.193 * aim),
        pole.set(0.573, -0.324, -1),
      );
      buckler.quaternion
        .copy(hand)
        .multiply(orient.setFromEuler(euler.set(-0.153, 0.471 - 0.464 * brace, 0.072 + 0.194 * aim)));
      orbit.ring.rotation.y = 0.743 + t * 1.37 + wind * 2.15;
      orbit.ring.rotation.x = Math.sin(1.45 * t) * 0.356 + wind * 0.36;
      orbit.star.rotation.y = -t * 1.163;
      orbit.star.scale.setScalar(1 + 0.056 * Math.sin(t * 3.5) + 0.37 * drawing);
    };
  }
  const upperRest = new T.Quaternion(),
    foreRest = new T.Quaternion(),
    restingBlade = new T.Quaternion(),
    armPose = new T.Quaternion(),
    axisStart = new T.Vector3(),
    axisEnd = new T.Vector3();
  const stops = new WeakMap(),
    forecasts = new WeakMap();
  function target(g, c, point) {
    const dx = point.x - g.h.x,
      dz = point.z - g.h.z;
    const sn = Math.sin(c.angle),
      cs = Math.cos(c.angle);
    return { x: dx * cs - dz * sn, z: dx * sn + dz * cs, y: point.y };
  }
  function lead(g, c, at, actor, facet) {
    const spot = target(g, c, facet.world);
    if (spot.z > 0.33) {
      const normal = facet.surface.clone().applyAxisAngle(upTool, -c.angle);
      forecasts.set(c, { at, ...spot, skin: Art.glance.cloud(actor, facet, c.angle), normal });
    }
  }
  function constrain(g, q, point, skin = null, actor = null, facet = null) {
    const c = g.art.cut;
    if (!c?.bite || c.bite.point !== q) return;
    const mark = { ...c.bite, skin, ...target(g, c, point) };
    if (actor && facet && (c.id === 1 || c.id === 2)) {
      // A flanking guard may move into the blow after the windup.
      if (forecasts.get(c)?.skin.actor !== actor) lead(g, c, c.bite.at, actor, facet);
      mark.normal = facet.surface.clone().applyAxisAngle(upTool, -c.angle);
    }
    stops.set(c, mark);
  }
  const shoulderAt = new T.Vector3(),
    projected = new T.Vector3(),
    alongHit = new T.Vector3();
  // The intersection of the head's reachable sphere and the shoulder
  // limit is a circle. Pick the closest valid point to the original grip.
  function constrainHand(out, upper, main, hit, radius) {
    shoulderAt.copy(main.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    alongHit.subVectors(hit, shoulderAt);
    const d = alongHit.length(),
      reach = -main.lower.position.y - main.fist.position.y - .007;
    if (d < 0.001 || out.distanceToSquared(shoulderAt) <= reach * reach) return;
    alongHit.multiplyScalar(1 / d);
    const along = (reach * reach - radius * radius + d * d) / (2 * d);
    const r = Math.sqrt(Math.max(0, reach * reach - along * along));
    projected.subVectors(out, shoulderAt).projectOnPlane(alongHit).setLength(r);
    out
      .copy(shoulderAt)
      .addScaledVector(alongHit, Math.max(-reach, Math.min(reach, along)))
      .add(projected);
  }
  const bladePose = new T.Euler(0, 0, 0, "YXZ");
  const face = new T.Vector3(),
    socket = new T.Vector3(),
    upTool = new T.Vector3(0, 1, 0);
  const strikeAlign = new T.Quaternion(),
    edgeRoll = new T.Quaternion();
  // The grip, cutting edge and wake use the same local-space point.
  // The return stroke leads with the other face of a paired head.
  function edgePoint(out, c) {
    if (c.id === 0) return out.set(0, 1.92, 0);
    const { x, y } = Art.armaments.faces[c.id];
    return out.set((c.overhead ? 1 : c.sign) * x, y, 0);
  }
  // Start each link at the same rest pose, but do not make a heavy
  // head accelerate with the leading knee. This warp has zero value
  // and derivative at both ends. Contact owns the entire active beat.
  function transfer(c, opening, weight) {
    const end = c.wind + c.half;
    const recover = c.age > end;
    const t = recover ? (c.age - end) / (c.life - end) : c.age / opening;
    if (!(t > 0 && t < 1)) return 0;
    const envelope = 16 * t * t * (1 - t) * (1 - t);
    return envelope * weight * (recover ? -1 : 1);
  }
  // A finite impulse at release, then zero velocity at the end of
  // recoil. Unlike a square-root phase it cannot kick the wrist on
  // the first millisecond out of hit stop.
  function recoil(elapsed, duration) {
    const t = Math.max(0, Math.min(1, elapsed / duration));
    return 6.75 * t * (1 - t) * (1 - t);
  }
  // A cut drives the same two arm links as drawing a bow. Stop the hand
  // at the reachable point and aim the cutting edge about the live wrist.
  function cut(c, upper, arms, legs, body, head) {
    const tool = c.id === 1 || c.id === 2;
    const hit = stops.get(c) || c.bite;
    const forecast = forecasts.get(c);
    const aim = tool && !c.wide && !hit?.solid && (hit || forecast);
    const chamber = c.id === 0 && Art.glance.chamber(c);
    const arrival = aim?.at || chamber?.at;
    // Start the trunk forward while the head of the weapon is still
    // rising. If the chest waits for the active downswing, it overtakes
    // the fist and folds the elbow in the last few milliseconds.
    let trunk = c.age;
    if (arrival && c.overhead && !c.wide && !hit && c.age < arrival) {
      const from = c.wind - c.half;
      const start = Math.min(from, arrival * (c.id === 0 ? 0.13 : 0.403));
      const drive = from + (arrival - from) * ease((c.age - start) / (arrival - start));
      trunk = Math.max(c.age, from) + (drive - Math.max(c.age, from)) * (c.id === 2 ? 0.42 : 1);
    }
    const pose = FrostMelee.sample(c, trunk, aim ? null : hit);
    const { blend, drop, tilt, y, clear, press } = pose;
    let { turn, phase, dip, shift, yaw, x, z } = pose;
    // For the full-circle cut, share the turn between the rib cage and
    // the arms. Solve the hand in that moving frame instead of drawing
    // the steel directly through the head to reach a rear-facing point.
    const pivot = c.wide && !hit && !c.fixture ? yaw * 0.595 : 0;
    if (pivot) {
      const cs = Math.cos(pivot),
        sn = Math.sin(pivot);
      x = pose.x * cs - pose.z * sn;
      z = pose.x * sn + pose.z * cs;
      yaw -= pivot;
      turn = phase * c.sign * 0.163;
    }
    if (aim && drop && c.age > aim.at) {
      // After contact the shoulders absorb the stroke before turning
      // back. Driving on through the unrestricted arc folds the grip.
      const stop = FrostMelee.sample(c, aim.at, null);
      const recover = ease((c.age - aim.at - 0.054) / 0.143);
      phase = stop.phase * (1 - recover);
      dip = stop.dip * (1 - recover) + dip * recover;
      shift = stop.shift * (1 - recover) + shift * recover;
      turn = stop.turn * (1 - recover) + turn * 0.47 * recover;
    }
    const opening = Math.max(c.wind - c.half, chamber?.opening || (arrival || 0) * 0.661);
    const b = arrival ? Math.min(blend, ease(c.age / opening)) : blend;
    // The leg unwinds, then the pauldron and elbow, then the wrist.
    // The same order lets the hilt follow the shoulder back to guard.
    const lead = !c.wide && !c.fixture && !hit?.solid && (arrival || !drop)
      ? transfer(c, opening, 0.102 + 0.019 * c.id + (drop ? 0.022 : 0)) : 0;
    const plant = b + lead, ribs = b + 0.52 * lead, wrist = b - 0.43 * lead;
    const [main, off] = arms;
    const high = drop ? Math.max(0, -phase) : 0;
    const landed = drop ? Math.max(0, phase) : 0;
    const lean = (0.183 + landed * 0.328 - high * 0.427) * ribs;
    const room =
      c.id === 0 ? Art.glance.space(c, hit) : aim ? ease((1.986 - (forecast || aim).z) / 1.057) : 0;
    const close = aim ? ease((1.169 - (forecast || aim).z) / 0.638) : 0;
    upper.rotation.x += lean - (0.219 * room + 0.139 * close) * ribs;
    upper.rotation.y += turn * ribs * (1 - 0.45 * room);
    upper.rotation.z += (c.sign * 0.055 - 0.129 * turn) * ribs;
    upper.position.z = (shift - 0.097 * room - 0.111 * close) * ribs;
    head.rotation.y -= turn * ribs * 0.816;
    head.rotation.x -= lean * 0.717;
    body.position.y -= dip * plant;
    // The lead knee takes the weight. The shield elbow opens away from
    // the path of the haft during the follow-through.
    for (let i = 0; i < 2; i++) {
      const front = (i === 0) === c.sign > 0;
      const t = plant * (front ? 1 : 0.51);
      legs[i].thigh.rotation.x -= (0.34 + 0.346 * landed) * t;
      legs[i].shin.rotation.x += (0.43 + 0.294 * landed) * t;
      legs[i].thigh.rotation.z += (i ? 1 : -1) * plant * 0.119;
    }
    off.upper.rotation.x += (0.24 + 0.3 * turn + 0.283 * clear) * b;
    off.upper.rotation.z += (0.324 + 0.32 * Math.max(0, turn)) * b;
    off.lower.rotation.x += (0.25 + 0.211 * clear) * b;
    off.weapon.rotation.y += 0.54 * b;
    if ((c.id === 0 && !c.wide) || aim) Art.measure.tucked(off, upper, (0.763 + 0.237 * room) * b, true);
    upperRest.copy(main.upper.quaternion);
    foreRest.copy(main.lower.quaternion);
    restingBlade.copy(main.weapon.quaternion);
    const handX = -0.187 + 0.411 * Math.sin(yaw) + 0.086 * high;
    const handY = 1.282 + 0.317 * Math.sin(tilt) + 0.417 * high - 0.16 * landed + 0.397 * clear;
    const handZ = 0.757 * Math.cos(yaw * 0.809) + shift - 0.224 * high;
    spot.set(handX, handY, handZ);
    let guided = 0;
    if (aim) {
      edgePoint(face, c);
      guided = Art.haft.prepare(c, aim, forecast, room, close, face, body, upper, main, spot, constrainHand);
    } else if (tool) {
      // Solve to the leading hammer face or crescent, not the tip of
      // the handle. Place the grip on the sphere of valid contact, then
      // solve shoulder and elbow limits before orienting the rigid head.
      edgePoint(face, c);
      if (press > 0) {
        socket.set(x, y - body.position.y, z);
        v.copy(spot).sub(socket);
        v.y -= drop ? 0.307 : 0;
        v.x -= drop ? 0 : c.sign * 0.358;
        v.setLength(face.length()).add(socket);
        constrainHand(v, upper, main, socket, face.length());
        spot.lerp(v, press);
      }
    }
    const approach = c.id === 0 && Art.glance.approach(c, spot);
    const edge = !tool && (stops.get(c) || c.bite);
    const skim = edge?.skin && c.age >= edge.at && Art.glance.solve(edge, body, upper, main, spot);
    const elapsed = skim ? c.age - edge.at : 0;
    const hold = skim ? 1 - ease((elapsed - 0.014) / (drop ? 0.122 : 0.116)) : 0;
    const brace = skim ? skim.reserve * hold : approach?.reserve || 0;
    if (brace) {
      upper.rotation.x -= brace;
      head.rotation.x += 0.818 * brace;
    }
    let bounce = 0;
    if (skim) {
      spot.set(-0.631, 1.423 + (drop ? 0.041 : 0), 0.783 - 0.357 * room).lerp(skim.hand, hold);
      bounce = recoil(elapsed, drop ? 0.188 : 0.129);
      spot.z +=
        bounce *
        (0.081 - (0.119 + 0.038 * edge.elastic) * room + 0.096 * Math.max(0, 1 - skim.hand.z / 0.51));
      spot.y += bounce * (drop ? 0.148 : 0.046);
      // As the blade recoils high, sweep the crossguard outside the brow.
      if (drop) spot.x -= 0.123 * bounce * ease((spot.y - 1.475) / 0.26);
      else {
        const high = ease((skim.hand.y - 1.85) / 0.29);
        spot.x -= 0.192 * bounce * high;
        spot.z += 0.121 * bounce * (high + ease((skim.hand.x - 0.045) / 0.153));
        // Keep the cuff and both quillons ahead of the turning breastplate.
        v.copy(spot).sub(upper.position).applyQuaternion(inv.copy(upper.quaternion).invert());
        const cross = bounce * ease((v.x - 0.083) / 0.15);
        if (cross) {
          v.x -= 0.12 * cross;
          v.z += 0.08 * cross;
          spot.copy(v).applyQuaternion(upper.quaternion).add(upper.position);
        }
      }
    }
    if (!aim && !approach && !hit && !c.fixture) {
      // A sweeping arm has to pass in front of the *turned* cuirass.
      // At the end of a return stroke a forward point in the actor frame
      // can already lie behind the chest. Keep the wrist outside the
      // guard and let reach() enforce the two actual bone lengths.
      // A planned or captured contact owns its own constrained wrist.
      if (drop) {
        // Absorb the downswing with a turn of the ribs rather than
        // pitching them over the wrist. Do not move the target hand
        // or edge: they share the contact point with the ground scar.
        const brace = ease((phase + 0.714) / 1.187) * b;
        upper.rotation.x -= 0.317 * brace;
        upper.rotation.y += 0.311 * brace;
        upper.rotation.z -= 0.105 * brace;
        head.rotation.x += 0.225 * brace;
        head.rotation.y -= 0.252 * brace;
        head.rotation.z += 0.071 * brace;
      } else {
        if (c.id === 0) off.upper.rotation.z += (0.081 + 0.092 * ease((Math.abs(phase) - 0.44) / 0.39)) * b;
        inv.copy(upper.quaternion).invert();
        v.copy(spot).sub(upper.position).applyQuaternion(inv);
        const room = (c.id ? 0.646 : 0.573) + 0.147 * ease((0.603 - Math.abs(v.x)) / 0.369);
        if (v.z < room) {
          // Leave space for the counterweight behind the fist, too.
          // Draw the grip inboard as the shoulder approaches extension.
          v.x -= Math.max(0, v.x + 0.102) * 0.562 * ease((room - v.z) / 0.1);
          v.z = room;
          spot.copy(v).applyQuaternion(upper.quaternion).add(upper.position);
        }
      }
    }
    if (approach && !skim) {
      // Open a chambered elbow into the planned contact instead of
      // locking out the arm in the single frame the edge touches.
      v.copy(spot)
        .sub(upper.position)
        .applyQuaternion(inv.copy(upper.quaternion).invert())
        .sub(main.upper.position);
      const reach = v.length();
      if (reach > 0.636) {
        const bent = 0.636 + 0.115 * Math.tanh((reach - 0.636) / 0.115);
        v.setLength(bent + (reach - bent) * approach.extend);
        spot.copy(v.add(main.upper.position)).applyQuaternion(upper.quaternion).add(upper.position);
      }
    }
    reach(main, upper, spot, pole.set(-1, -0.73 + 0.582 * high, -0.53 - 0.247 * close), !!(aim || approach || skim));
    v.set(x, y - body.position.y, z).sub(grip);
    // Local X is the axe's cutting direction. Align it to the tangent.
    ready.setFromEuler(bladePose.set(Math.atan2(Math.hypot(v.x, v.z), v.y), Math.atan2(v.x, v.z), 0));
    if (drop) ready.multiply(edgeRoll.setFromAxisAngle(upTool, -Math.PI * 0.5));
    if (skim || approach) {
      const frame = skim ? skim.rotation : approach.rotation;
      const amount = skim ? hold : approach.weight;
      axisStart.copy(upTool).applyQuaternion(ready);
      axisEnd.copy(upTool).applyQuaternion(frame);
      if (skim) axisStart.set(0.502 * c.sign, 0.92, 0.134).normalize();
      const curl = Math.max(0, 0.687 - axisStart.dot(axisEnd));
      axisStart.lerp(axisEnd, amount);
      // If the two poses point in opposite directions, bring the tip
      // over the guard instead of flipping around a zero-length axis.
      axisStart.y += amount * (1 - amount) * curl * 1.73 + 0.079 * bounce;
      const forward = Math.min(1, Math.max(0, (axisStart.z - 0.186) * 2.98));
      axisStart.z -= bounce * forward * (drop ? 0.245 : 0.134);
      if (axisStart.lengthSq() < 1e-6) axisStart.copy(upTool);
      ready.setFromUnitVectors(upTool, axisStart.normalize());
    }
    if (aim) Art.haft.apply(grip, face, guided, ready, body, aim, forecast, c.id);
    else if (tool) {
      const turned = face.applyQuaternion(ready).normalize();
      strikeAlign.setFromUnitVectors(turned, v.normalize());
      edgeRoll.identity().slerp(strikeAlign, drop ? 0.831 + 0.169 * press : 0.363 + 0.637 * press);
      ready.premultiply(edgeRoll);
    }
    main.upper.quaternion.slerp(upperRest, 1 - b);
    main.lower.quaternion.slerp(foreRest, 1 - b);
    if (c.id === 0 || wrist < 0.99999)
      restingBlade.premultiply(foreRest).premultiply(upperRest).premultiply(upper.quaternion);
    if (wrist < 0.99999) {
      // Blend the edge in the fighter's frame. Independently blending
      // shoulder, elbow and wrist can send a backswing through the floor.
      axisStart.copy(upTool).applyQuaternion(restingBlade);
      axisEnd.copy(upTool).applyQuaternion(ready);
      axisStart.lerp(axisEnd, wrist);
      axisStart.y += wrist * (1 - wrist) * (drop ? 0.849 : 1.32);
      if (axisStart.lengthSq() < 1e-7) axisStart.copy(upTool);
      axisStart.normalize();
      if (aim) Art.haft.orient(ready, axisStart, restingBlade, wrist, forecast || aim);
      else {
        ready.slerp(restingBlade, 1 - wrist);
        axisEnd.copy(upTool).applyQuaternion(ready);
        ready.premultiply(strikeAlign.setFromUnitVectors(axisEnd, axisStart));
      }
    }
    if (c.id === 0) Art.glance.orient(c, stops.get(c) || c.bite, ready, restingBlade, wrist);
    armPose.copy(upper.quaternion).multiply(main.upper.quaternion).multiply(main.lower.quaternion);
    main.weapon.quaternion.copy(armPose.invert()).multiply(ready);
    if (pivot) {
      edgeRoll.setFromAxisAngle(upTool, pivot * b);
      upper.quaternion.premultiply(edgeRoll);
      upper.position.applyQuaternion(edgeRoll);
      head.rotation.y -= 0.291 * pivot * b;
      for (const l of legs) l.thigh.rotation.y += 0.205 * pivot * b;
    }
  }
  function guard(c, actor, arm, head) {
    const forecast = forecasts.get(c);
    const contact = stops.get(c) || c.bite || forecast;
    if (c.wide || contact?.solid) return;
    const foe = contact?.skin?.actor || forecast?.skin?.actor;
    const turning = !!forecast && contact === forecast && c.age < forecast.at && actor.rotation.y !== c.angle;
    if (Art.haft.guard(actor, arm.weapon, head, edgePoint(face, c), Art.armaments.faces[c.id].shaft, foe, turning))
      arm.fist.quaternion.copy(arm.weapon.quaternion);
  }
  function grasp(arm, chest, dest, guide, point, local) {
    reach(arm, chest, dest, guide);
    point.copy(grip);
    local.copy(hand);
  }
  return { bow, staff, rig, carryBow, carryString, bridgeDraw, cut, guard, grasp, constrain, stops, edgePoint, lead, recoil };
})();
