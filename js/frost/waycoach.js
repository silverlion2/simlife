"use strict";
// The north road's mail engine. Metres, +Z forward, +Y up. The caller owns
// the Group's transform. No simulation state, RNG or time accumulator lives here.
//
// const car = Art.waycoach.create(studio = false);
// car.userData.pose({
//   levels: [plate, traction, furnace],     // 0..3 each, in place upgrades
//   bay: 0,                                // 0 strongbox, 1 rescue, 2 flare gun
//   meters, speed, turn,                   // signed odometer, m/s, steering -1..1
//   health: 1, dock: 0,                    // fractions, dock = 1 fully landed
//   hit, hx, hz,                           // hit remaining, local direction TO attacker
//   whistle, repair, fire,                 // remaining effect strengths, 1 -> 0
//   yaw, tilt,                             // radians, +X and up, stops at -0.207 and +25°
// }, timeInSeconds);
// car.userData.socket("muzzle"|"lamp"|"bell"|"cargo"|"stack"|"engine", optionalTarget)
// returns the current world position. car.userData.flight({x,z}) freezes
// a firing solution and returns (progress, position, optionalDirection).
// Art.release(car) disposes every fitting.
Art.waycoach = (() => {
  const { T, Form, pi, tau, alloy, tile, chased, lacquer, lit } = Art;
  const { sin, cos, abs, sqrt } = Math;
  const half = pi / 2;
  const sides = [-1, 1];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const phase = (v) => v - Math.floor(v);
  const valid = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
  const grade = (n, max = 3) => clamp(valid(n) | 0, 0, max);
  const axle = 0.928,
    wheelX = 0.724,
    radius = 0.416,
    crank = 0.144;
  const deck = 0.744,
    towerZ = 0.864;
  const black = alloy(0x151b26),
    iron = alloy(0x344253),
    steel = alloy(0xa9c1ca);
  const brass = alloy(0xd29446),
    gold = alloy(0xffd68a),
    copper = alloy(0xa8492e);
  const dark = alloy(0x563520),
    verdigris = alloy(0x285055),
    jade = alloy(0x318682);
  const paint = lacquer(0x15605e),
    blue = lacquer(0x273752),
    red = lacquer(0xad3022);
  const gilt = chased(0xc68f4d),
    ivory = lacquer(0xe5c995);
  const walnut = tile(0, 0x976147),
    cedar = tile(0, 0xdb9b65);
  const amber = lit(0xffb55b),
    glow = lit(0xffe3a6),
    frost = lit(0x79f4ff);

  // Build one rigid part per pivot. The shared armour shader packs the
  // different metals, enamel and inlay together. On a parked car only the
  // instrument panel and two atmospheric effect batches need new vertices.
  function fit(host, name, part, x = 0, y = 0, z = 0) {
    const node = part instanceof Form ? part.bake() : part || new T.Group();
    node.name = name;
    node.position.set(x, y, z);
    host.add(node);
    return node;
  }
  function materialize(part, studio) {
    const group = part.bake();
    Art.articulate(group, studio)();
    return group;
  }
  function span(host, name, cover, width, depth, round = false) {
    const f = new Form();
    f.add(round ? "rod" : "cube", cover, 0, 0.5, 0, width, 1, depth);
    return fit(host, name, f);
  }
  const up = new T.Vector3(0, 1, 0);
  const axis = new T.Vector3();
  function bridge(strut, a, b) {
    strut.position.copy(a);
    strut.scale.y = axis.subVectors(b, a).length();
    strut.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  function pin(f, mat, x, y, z, r, length) {
    f.rod(mat, x, y, z, 2 * r, length, 2 * r, 0, 0, half);
  }
  function disc(f, mat, x, y, z, r, length) {
    f.rod(mat, x, y, z, 2 * r, length, 2 * r, half);
  }
  function sideRing(f, mat, x, y, z, r, thickness, n = 18) {
    f.hoop(mat, x, y, z, r, thickness, 0, half, 0, n);
  }
  // The same elongated north star is stamped in the hub, post and cargo.
  function compass(f, x, y, z, size, side = 0, main = gold, shade = brass) {
    const at = (u, v, d) => (side ? [x + side * d, y + v, z - side * u] : [x + u, y + v, z + d]);
    const point = (i) => {
      const angle = (i * pi) / 8;
      const r = i % 2 ? 0.252 : i % 4 ? 0.56 : 1;
      return at(sin(angle) * size * r * 0.87, cos(angle) * size * r, 0);
    };
    const center = at(0, 0, size * 0.17);
    for (let k = 0; k < 16; k++) f.face(k % 2 ? main : shade, [center, point(k + 1), point(k)]);
  }
  // Milled corners. Section is a clipped rectangle in XZ, bottom first.
  function shell(f, mat, cx, cz, sections) {
    let prev;
    for (const [y, w, d, r] of sections) {
      const row = [
        [w - r, d],
        [-w + r, d],
        [-w, d - r],
        [-w, -d + r],
        [-w + r, -d],
        [w - r, -d],
        [w, -d + r],
        [w, d - r],
      ].map(([x, z]) => [x + cx, y, z + cz]);
      if (prev)
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8;
          f.face(mat, [prev[i], row[i], row[j], prev[j]], undefined, [0.74, 1, 1, 0.74]);
        }
      prev = row;
    }
  }
  function bed(f, studio) {
    // Mortised ladder frame and scarfed foredeck over the running gear.
    for (const d of sides) {
      f.box(black, d * 0.482, 0.566, 0, 0.119, 0.155, 2.884);
      f.box(dark, d * 0.481, 0.632, 0, 0.135, 0.045, 2.932);
      f.box(verdigris, d * 0.589, 0.654, -0.019, 0.055, 0.105, 2.96);
      f.box(brass, d * 0.618, 0.691, -0.018, 0.014, 0.026, 2.97);
      for (const e of sides) {
        const z = e * 1.423;
        if (d === 1) f.box(iron, 0, 0.581, z, 1.327, 0.117, 0.118);
        f.box(brass, d * 0.541, 0.577, z + e * 0.065, 0.134, 0.068, 0.043);
        disc(f, black, d * 0.541, 0.58, z + e * 0.099, 0.027, 0.041);
        f.box(black, d * 0.43, 0.452, z, 0.134, 0.267, 0.144);
        f.box(brass, d * 0.43, 0.339, z, 0.157, 0.039, 0.159);
      }
      // Slatted guard, swan-neck shafts and a forged towing eye.
      f.sweep(
        iron,
        [
          [0.433 * d, 0.614, 1.244, 0.052],
          [0.368 * d, 0.558, 1.436, 0.054],
          [0.23 * d, 0.489, 1.595, 0.045],
          [0.086 * d, 0.513, 1.653, 0.039],
        ],
        8,
      );
      f.sweep(brass, [
        [0.444 * d, 0.666, 1.329, 0.012],
        [0.38 * d, 0.614, 1.441, 0.014],
        [0.235 * d, 0.545, 1.607, 0.011],
        [0.085 * d, 0.557, 1.66, 0.009],
      ]);
      f.beam(dark, [d * 0.546, 0.422, 1.463], [0, 0.358, 1.677], 0.065);
      for (let n = 0; n < 4; n++) {
        const x = 0.071 + n * 0.123;
        f.beam(
          n === 0 ? brass : iron,
          [d * x, 0.366 + 0.145 * x, 1.666 - x * 0.39],
          [d * x, 0.619, 1.5],
          0.042,
          0.045,
        );
      }
      // Two copper tail lamps and independently anchored buffers.
      f.box(black, d * 0.486, 0.568, -1.54, 0.174, 0.168, 0.092);
      f.box(lit(0xfb5326), d * 0.486, 0.575, -1.592, 0.093, 0.077, 0.025);
      f.box(brass, d * 0.486, 0.65, -1.556, 0.185, 0.026, 0.104);
    }
    // Horizontal eye sits beyond the snow cutter.
    disc(f, iron, 0, 0.511, 1.667, 0.042, 0.138);
    f.hoop(brass, 0, 0.511, 1.68, 0.074, 0.018, half, 0, 0, 16);
    f.rod(iron, 0, 0.489, 1.614, 0.116, 0.075, 0.116);
    f.box(black, 0, 0.538, -1.587, 0.34, 0.118, 0.147);
    f.hoop(iron, 0, 0.515, -1.66, 0.071, 0.02, half);
    const slats = studio ? 18 : 11;
    for (let i = 0; i < slats; i++)
      f.box(
        i % 4 ? walnut : cedar,
        0,
        0.703,
        -1.535 + ((i + 0.5) * 3.016) / slats,
        1.209,
        0.082,
        3.016 / slats - 0.004,
      );
  }
  function underframe(root, studio) {
    const f = new Form(),
      jack = new Form();
    f.box(black, 0, 0.403, 0, 0.659, 0.207, 1.106);
    for (const e of sides) {
      const z = axle * e;
      pin(f, iron, 0, radius, z, 0.074, 1.344);
      for (const d of sides) {
        const x = d * 0.482;
        f.box(black, x, radius, z, 0.177, 0.169, 0.211);
        f.box(brass, x, 0.357, z, 0.187, 0.044, 0.224);
        for (let i = 0; i < (studio ? 4 : 2); i++) {
          const span = 0.365 - i * 0.074;
          for (const side of sides)
            f.beam(
              i % 2 ? steel : iron,
              [x, 0.469 - i * 0.023, z],
              [x, 0.469 + span * 0.247 - i * 0.023, z + span * side],
              0.078,
              0.021,
            );
        }
        jack.rod(steel, 0.43 * d, 0.218, 1.423 * e, 0.081, 0.358, 0.081);
        jack.rod(black, 0.43 * d, 0.054, 1.423 * e, 0.21, 0.055, 0.21);
        jack.rod(brass, 0.43 * d, 0.087, 1.423 * e, 0.142, 0.025, 0.142);
      }
    }
    fit(root, "Axles", materialize(f, studio));
    return fit(root, "Landing feet", jack);
  }

  // A quarter-turn between the port and starboard crankpins prevents
  // both crossheads reaching dead centre together. Steering knuckles
  // carry their own kingpins, forward link and telescoping rod end.
  function wheel(host, d, e, studio) {
    const joint = fit(
      host,
      (e === 1 ? "Fore" : "Aft") + (d === 1 ? " starboard" : " port"),
      null,
      d * wheelX,
      radius,
      e * axle,
    );
    const f = new Form();
    const n = studio ? 48 : 32;
    const tire = studio
      ? [
          [-0.084, 0.358],
          [-0.084, 0.39],
          [-0.074, 0.41],
          [-0.058, radius],
          [0.058, radius],
          [0.074, 0.41],
          [0.084, 0.39],
          [0.084, 0.358],
          [-0.084, 0.358],
        ]
      : [
          [-0.084, 0.355],
          [-0.084, 0.395],
          [-0.064, radius],
          [0.064, radius],
          [0.084, 0.395],
          [0.084, 0.355],
          [-0.084, 0.355],
        ];
    f.turn(black, 0, 0, 0, tire, 1, n, 0, 0, -half);
    f.turn(
      verdigris,
      0,
      0,
      0,
      [
        [-0.076, 0.31],
        [-0.076, 0.36],
        [0.076, 0.36],
        [0.076, 0.31],
        [-0.076, 0.31],
      ],
      1,
      n,
      0,
      0,
      -half,
    );
    // The bevels catch the sun, leaving the tyre's working radius unchanged.
    sideRing(f, brass, d * 0.078, 0, 0, 0.348, 0.014, n);
    if (studio) {
      sideRing(f, steel, d * 0.085, 0, 0, 0.379, 0.004, n);
      sideRing(f, brass, -d * 0.074, 0, 0, 0.334, 0.012, n);
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n;
        f.box(iron, 0, 0.411 * cos(a), 0.411 * sin(a), 0.117, 0.0075, 0.022, a, 0.127);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      f.box(i % 2 ? dark : copper, 0, 0.189 * cos(a), 0.189 * sin(a), 0.096, 0.276, 0.065, a);
      f.box(i % 2 ? brass : gold, d * 0.052, 0.211 * cos(a), 0.211 * sin(a), 0.011, 0.21, 0.023, a);
      if (studio) pin(f, gold, d * 0.077, 0.33 * cos(a), 0.33 * sin(a), 0.012, 0.016);
    }
    pin(f, iron, 0, 0, 0, 0.112, 0.21);
    pin(f, brass, d * 0.11, 0, 0, 0.092, 0.023);
    pin(f, black, d * 0.128, 0, 0, 0.071, 0.029);
    pin(f, gold, d * 0.145, 0, 0, 0.038, 0.016);
    f.box(iron, d * 0.102, -0.185, 0, 0.049, 0.135, 0.18);
    f.box(brass, d * 0.129, -0.201, 0, 0.014, 0.075, 0.13);
    f.box(dark, d * 0.103, 0.105, 0, 0.065, 0.146, 0.094);
    pin(f, brass, d * 0.123, crank, 0, 0.066, 0.044);
    pin(f, steel, d * 0.179, crank, 0, 0.031, 0.144);
    pin(f, gold, d * 0.25, crank, 0, 0.043, 0.025);
    const rotor = fit(joint, "Rotor", f);
    const gears = new Form();
    // Second traction gear is a visible sprocket, not a tyre enlargement.
    sideRing(gears, steel, d * 0.089, 0, 0, 0.277, 0.021, n);
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5) * tau) / 10;
      gears.box(copper, d * 0.09, 0.29 * cos(a), 0.29 * sin(a), 0.041, 0.056, 0.073, a);
      if (studio) gears.box(gold, d * 0.116, 0.29 * cos(a), 0.29 * sin(a), 0.012, 0.029, 0.048, a);
    }
    const gear = fit(rotor, "Traction sprocket", gears);
    let arm;
    if (e === 1) {
      const lever = new Form();
      lever.beam(iron, [-d * 0.083, 0, 0], [-d * 0.186, 0, -0.163], 0.039, 0.046);
      lever.rod(brass, -d * 0.186, 0, -0.163, 0.073, 0.081, 0.073);
      arm = fit(joint, "Knuckle", lever);
    }
    return { joint, rotor, gear, arm };
  }
  function drive(root, d, studio) {
    const fore = wheel(root, d, 1, studio),
      aft = wheel(root, d, -1, studio);
    const block = new Form();
    // The steam chest and the guides stay on the unsprung frame.
    block.box(iron, d * 0.714, 0.482, 0.19, 0.218, 0.194, 0.358);
    disc(block, verdigris, d * 0.824, radius, 0.182, 0.099, 0.398);
    for (const z of [-0.012, 0.33, 0.381]) disc(block, brass, d * 0.824, radius, z, 0.109, 0.026);
    disc(block, steel, d * 0.854, radius, -0.025, 0.051, 0.052);
    for (const e of sides) disc(block, steel, d * 0.851, radius + 0.069 * e, -0.263, 0.011, 0.505);
    block.box(iron, d * 0.851, radius, -0.488, 0.065, 0.169, 0.03);
    const extra = new Form();
    for (let i = 0; i < 6; i++)
      disc(extra, i % 2 ? copper : brass, d * 0.824, radius, 0.028 + i * 0.053, 0.11, 0.038);
    extra.sweep(brass, [
      [d * 0.816, 0.482, 0.395, 0.018],
      [d * 0.807, 0.584, 0.43, 0.018],
      [d * 0.697, 0.608, 0.401, 0.019],
      [d * 0.559, 0.603, 0.39, 0.019],
    ]);
    fit(root, "Guide", block);
    const jacket = fit(root, "Compound sleeve", extra);
    const crankLink = span(root, "Driving rod", brass, 0.035, 0.045);
    const link = span(root, "Coupling rod", steel, 0.029, 0.05);
    // Uniform local Y makes the rigid cover independent of telescope motion.
    const outer = new Form();
    outer.box(iron, 0, 0.62, 0, 0.045, 1.22, 0.071);
    outer.box(brass, d * 0.024, 0.621, 0, 0.008, 1.185, 0.024);
    const shroud = fit(root, "Sliding cover", outer);
    const shoe = new Form();
    shoe.box(iron, 0, 0, 0, 0.091, 0.116, 0.103);
    pin(shoe, brass, d * 0.048, 0, 0, 0.038, 0.032);
    pin(shoe, steel, d * 0.066, 0, 0, 0.019, 0.012);
    const slider = fit(root, "Crosshead", shoe);
    const shaft = span(root, "Piston rod", steel, 0.043, 0.043, true);
    const piston = new T.Vector3(d * 0.858, radius, 0.032),
      elbow = new T.Vector3(),
      start = new T.Vector3(),
      end = new T.Vector3(),
      tie = new T.Vector3();
    function pose(theta, turn, level) {
      const steering = Math.atan2(turn * 0.395, 2 * axle - d * wheelX * turn * 0.213);
      const a = theta + (d === 1 ? half : 0);
      fore.joint.rotation.y = steering;
      aft.rotor.rotation.x = fore.rotor.rotation.x = a;
      fore.gear.visible = aft.gear.visible = level >= 2;
      jacket.visible = level >= 1;
      // Solve the steering tie and front crank in the chassis frame.
      tie
        .set(-d * 0.186, 0, -0.163)
        .applyQuaternion(fore.joint.quaternion)
        .add(fore.joint.position);
      const y = crank * cos(a),
        z = crank * sin(a);
      end
        .set(d * 0.219, y, z)
        .applyQuaternion(fore.joint.quaternion)
        .add(fore.joint.position);
      start.set(d * 0.219, y, z).add(aft.joint.position);
      bridge(link, start, end);
      shroud.position.copy(start);
      shroud.quaternion.copy(link.quaternion);
      // Exact slider-crank solution. The piston stays on its rail and the
      // connecting rod never grows, even at dead centre or in reverse.
      elbow.set(d * 0.858, radius + y, -axle + z);
      slider.position.set(d * 0.858, radius, elbow.z + sqrt(0.668 ** 2 - y * y));
      bridge(crankLink, elbow, slider.position);
      bridge(shaft, slider.position, piston);
    }
    return { pose, tie, boltOns: [jacket, fore.gear, aft.gear] };
  }
  // The mail engine uses a brass pressure vessel in a walnut cradle.
  // A glazed door and the turning lantern keep its direction readable
  // both from the road and from a high city camera.
  function boiler(f, studio) {
    const n = studio ? 36 : 24,
      y = 1.134;
    for (const d of sides) {
      f.box(walnut, d * 0.336, 0.83, 0.704, 0.193, 0.172, 1.243);
      f.box(dark, d * 0.49, 0.819, 0.714, 0.113, 0.137, 1.233);
      f.box(brass, d * 0.487, 0.889, 0.724, 0.134, 0.026, 1.264);
      for (const z of [0.198, 1.164]) {
        f.box(iron, d * 0.316, 0.925, z, 0.112, 0.337, 0.135, 0, 0, d * -0.319);
        pin(f, brass, d * 0.418, 0.967, z, 0.042, 0.052);
      }
      f.sweep(brass, [
        [d * 0.194, 1.413, 0.086, 0.026],
        [d * 0.355, 1.37, 0.105, 0.025],
        [d * 0.47, 1.208, 0.155, 0.026],
        [d * 0.475, 1.201, 1.101, 0.025],
        [d * 0.456, 1.159, 1.178, 0.025],
        [d * 0.36, 1.079, 1.194, 0.025],
      ]);
      f.sweep(copper, [
        [d * 0.337, 1.242, 0.353, 0.021],
        [d * 0.42, 1.232, 0.363, 0.021],
        [d * 0.454, 1.122, 0.467, 0.021],
        [d * 0.455, 1.12, 0.933, 0.021],
        [d * 0.377, 1.045, 0.976, 0.019],
      ]);
      for (const z of [0.247, 0.679, 1.091]) {
        disc(f, dark, d * 0.474, 1.201, z, 0.035, 0.059);
        disc(f, gold, d * 0.474, 1.201, z + 0.02, 0.036, 0.012);
      }
    }
    f.turn(
      paint,
      0,
      y,
      0.076,
      [
        [0, 0.01],
        [0, 0.364],
        [0.045, 0.39],
        [1.059, 0.39],
        [1.154, 0.357],
        [1.163, 0.012],
      ],
      1,
      n,
      half,
    );
    for (const z of [0.135, 0.469, 1.068]) {
      f.turn(
        gilt,
        0,
        y,
        z,
        [
          [-0.047, 0.382],
          [-0.038, 0.405],
          [0.038, 0.405],
          [0.047, 0.382],
        ],
        1,
        n,
        half,
      );
      if (studio) f.hoop(gold, 0, y, z - 0.026, 0.406, 0.006, 0, 0, 0, n);
    }
    f.turn(
      black,
      0,
      y,
      1.144,
      [
        [0, 0.386],
        [0.012, 0.412],
        [0.108, 0.413],
        [0.166, 0.363],
        [0.18, 0.226],
        [0.192, 0.226],
        [0.2, 0],
      ],
      1,
      n,
      half,
    );
    f.hoop(brass, 0, y, 1.278, 0.39, 0.023, 0, 0, 0, n);
    f.hoop(copper, 0, y, 1.321, 0.328, 0.014, 0, 0, 0, n);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      f.box(i % 2 ? iron : brass, 0.302 * sin(a), y + 0.302 * cos(a), 1.333, 0.038, 0.078, 0.032, 0, 0, -a);
      if (studio) disc(f, gold, 0.352 * sin(a), y + 0.352 * cos(a), 1.327, 0.014, 0.016);
    }
    f.turn(
      gilt,
      0,
      y,
      1.316,
      [
        [0, 0.186],
        [0.041, 0.266],
        [0.112, 0.257],
        [0.132, 0.22],
        [0.102, 0.2],
        [0.021, 0.19],
      ],
      1,
      n,
      half,
    );
    f.hoop(black, 0, y, 1.438, 0.222, 0.021, 0, 0, 0, n);
    disc(f, brass, 0, 0.83, 1.405, 0.107, 0.059);
    disc(f, verdigris, 0, 0.83, 1.441, 0.086, 0.026);
    compass(f, 0, 0.83, 1.456, 0.085);
    f.turn(
      brass,
      0,
      1.46,
      0.309,
      [
        [0, 0.184],
        [0.052, 0.166],
        [0.105, 0.147],
        [0.153, 0.147],
        [0.208, 0.108],
        [0.226, 0],
      ],
      1,
      16,
    );
    f.rod(black, 0, 1.57, 0.309, 0.314, 0.029, 0.314);
    f.rod(brass, 0, 1.522, towerZ, 0.534, 0.105, 0.534);
    f.rod(black, 0, 1.576, towerZ, 0.51, 0.038, 0.51);
    // Walnut tool drawers behind the shoulder. Top access to the boiler.
    for (const d of sides) {
      f.box(walnut, d * 0.555, 0.978, 0.258, 0.174, 0.26, 0.409);
      f.box(iron, d * 0.545, 1.13, 0.26, 0.196, 0.057, 0.423);
      f.box(brass, d * 0.651, 1.051, 0.256, 0.027, 0.099, 0.084);
      f.box(dark, d * 0.668, 1.04, 0.256, 0.012, 0.045, 0.034);
      f.box(verdigris, d * 0.56, 0.837, 0.259, 0.192, 0.051, 0.422);
      for (const z of [0.111, 0.394]) {
        f.box(dark, d * 0.644, 0.983, z, 0.019, 0.246, 0.032);
        f.box(brass, d * 0.652, 1.117, z, 0.014, 0.059, 0.039);
      }
    }
    // Louvred fire-door opposite the pressure gauge.
    pin(f, iron, -0.406, 1.329, 0.796, 0.134, 0.132);
    pin(f, brass, -0.481, 1.329, 0.796, 0.127, 0.021);
    pin(f, black, -0.496, 1.329, 0.796, 0.099, 0.023);
    for (let i = -1; i <= 1; i++)
      f.box(brass, -0.509, 1.332 + i * 0.044, 0.796, 0.044, 0.014, 0.147, 0, 0, 0.374);
    return materialize(f, studio);
  }
  function glassFactory() {
    // A private lamp circuit, never modifying the global emissive paint.
    const material = new T.MeshBasicMaterial({ vertexColors: true });
    const light = (tint) => ({ material, tint });
    return { material, light };
  }
  function frontGlass(body, light, studio) {
    const f = new Form();
    f.turn(
      light(0xff8e31),
      0,
      1.134,
      1.408,
      [
        [0, 0.216],
        [0.049, 0.202],
        [0.074, 0],
      ],
      1,
      studio ? 36 : 22,
      half,
    );
    f.orb(light(0xffdf82), 0, 1.134, 1.475, 0.309, 0.309, 0.096);
    f.orb(light(0xfff6d2), 0, 1.134, 1.514, 0.171, 0.171, 0.058);
    fit(body, "Reflector", f);
    const grille = new Form();
    grille.hoop(brass, 0, 1.134, 1.507, 0.143, 0.011);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + pi / 6;
      grille.beam(
        i % 2 ? brass : iron,
        [0.144 * sin(a), 1.134 + 0.144 * cos(a), 1.512],
        [0.228 * sin(a), 1.134 + 0.228 * cos(a), 1.449],
        0.018,
        0.026,
      );
    }
    return fit(body, "Lens retaining ring", grille);
  }
  function lantern(host, light, studio) {
    const tower = fit(host, "Lighthouse", null, 0, 1.474, towerZ);
    const f = new Form();
    const n = studio ? 24 : 12;
    f.turn(
      paint,
      0,
      0,
      0,
      [
        [0.007, 0.194],
        [0.154, 0.202],
        [0.212, 0.177],
        [0.274, 0.19],
        [0.316, 0.258],
        [0.367, 0.252],
        [0.382, 0],
      ],
      1,
      n,
    );
    for (const [height, r] of [
      [0.178, 0.201],
      [0.274, 0.216],
      [0.346, 0.277],
      [0.682, 0.264],
    ])
      f.rod(brass, 0, height, 0, r * 2, 0.029, r * 2);
    f.rod(black, 0, 0.382, 0, 0.476, 0.036, 0.476);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * pi) / 4;
      const x = sin(a),
        z = cos(a);
      f.rod(i % 2 ? brass : dark, 0.213 * x, 0.525, 0.213 * z, 0.028, 0.313, 0.028);
      f.beam(brass, [0.188 * x, 0.228, 0.188 * z], [0.254 * x, 0.337, 0.254 * z], 0.03);
      if (studio) {
        f.rod(gold, 0.213 * x, 0.425, 0.213 * z, 0.041, 0.022, 0.041);
        f.rod(gold, 0.213 * x, 0.621, 0.213 * z, 0.041, 0.022, 0.041);
      }
    }
    f.turn(
      blue,
      0,
      0,
      0,
      [
        [0.661, 0],
        [0.676, 0.279],
        [0.718, 0.292],
        [0.748, 0.235],
        [0.813, 0.099],
        [0.862, 0.049],
        [0.872, 0],
      ],
      1,
      8,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      f.beam(brass, [0.293 * sin(a), 0.72, 0.293 * cos(a)], [0.029 * sin(a), 0.867, 0.029 * cos(a)], 0.014);
    }
    f.rod(brass, 0, 0.85, 0, 0.112, 0.057, 0.112);
    f.orb(gold, 0, 0.901, 0, 0.098, 0.109, 0.098);
    fit(tower, "Copper crown", materialize(f, studio));
    const prism = new Form();
    prism.rod(light(0xff8e32), 0, 0.528, 0, 0.338, 0.269, 0.338);
    for (let i = 0; i < 5; i++) {
      const r = 0.365 + (2 - abs(i - 2)) * 0.013;
      prism.rod(light(i === 2 ? 0xfff9cc : 0xffd37c), 0, 0.426 + 0.049 * i, 0, r, 0.033, r);
    }
    fit(tower, "Fresnel drum", prism);
    const shade = new Form();
    for (const side of sides) {
      shade.box(iron, 0, 0.526, 0.238 * side, 0.122, 0.272, 0.029);
      shade.box(brass, 0, 0.526, 0.257 * side, 0.045, 0.225, 0.011);
      for (const e of sides)
        shade.box(brass, 0.076 * e, 0.528, side * 0.228, 0.027, 0.28, 0.023, 0, e * side * 0.311);
    }
    const shutter = fit(tower, "Rotary eclipse", shade);
    return { tower, shutter };
  }
  function sidelights(body, light, studio) {
    const rails = new Form(),
      lamps = [];
    for (const d of sides) {
      const x = d * 0.515;
      rails.sweep(brass, [
        [x, 0.827, 1.069, 0.032],
        [x, 1.454, 1.069, 0.025],
        [x, 1.526, 1.127, 0.022],
        [x, 1.53, 1.297, 0.024],
        [x, 1.498, 1.326, 0.02],
      ]);
      rails.beam(black, [x, 1.258, 1.072], [x, 1.53, 1.224], 0.021);
      const f = new Form();
      f.hoop(brass, 0, -0.021, 0, 0.036, 0.01, 0, half, 0, 10);
      f.turn(
        verdigris,
        0,
        0,
        0,
        [
          [-0.125, 0.103],
          [-0.087, 0.106],
          [-0.049, 0.041],
          [-0.044, 0],
        ],
        1,
        6,
      );
      f.rod(brass, 0, -0.263, 0, 0.193, 0.037, 0.193);
      for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) * half;
        f.rod(dark, 0.088 * sin(a), -0.183, 0.088 * cos(a), 0.015, 0.141, 0.015);
      }
      const lamp = fit(body, "Swing lamp", f, x, 1.501, 1.331);
      const lens = new Form();
      lens.rod(light(0xffda76), 0, -0.182, 0, 0.149, 0.134, 0.149);
      fit(lamp, "Wick", lens);
      lamps.push(lamp);
    }
    return { lamps, cranes: fit(body, "Lamp cranes", rails) };
  }
  function controls(body, studio, stand) {
    const f = new Form();
    // A flared spark arrestor, driven whistle valve and ship's bell.
    const x = -0.359,
      z = 0.278;
    f.turn(
      black,
      x,
      1.201,
      z,
      [
        [0, 0.144],
        [0.164, 0.121],
        [0.24, 0.084],
        [0.561, 0.089],
        [0.652, 0.137],
        [0.787, 0.132],
        [0.799, 0.103],
        [0.601, 0.081],
      ],
      1,
      studio ? 20 : 12,
    );
    for (const [y, r] of [
      [1.361, 0.122],
      [1.478, 0.095],
      [1.826, 0.143],
      [1.99, 0.148],
    ])
      f.rod(brass, x, y, z, 2 * r, 0.036, 2 * r);
    f.rod(black, x, 2.01, z, 0.216, 0.009, 0.216);
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      f.box(iron, x + 0.137 * sin(a), 1.901, z + 0.137 * cos(a), 0.026, 0.134, 0.022, 0, a);
    }
    f.sweep(brass, [
      [0.398, 1.135, 0.197, 0.029],
      [0.428, 1.774, 0.197, 0.03],
      [0.42, 1.846, 0.255, 0.029],
      [0.419, 1.841, 0.481, 0.025],
      [0.419, 1.8, 0.514, 0.019],
    ]);
    f.beam(iron, [0.425, 1.605, 0.199], [0.421, 1.836, 0.411], 0.024);
    pin(f, brass, 0.419, 1.795, 0.516, 0.051, 0.151);
    const bell = new Form();
    bell.turn(
      brass,
      0,
      0,
      0,
      [
        [-0.199, 0.122],
        [-0.183, 0.121],
        [-0.154, 0.095],
        [-0.079, 0.062],
        [-0.063, 0.058],
        [-0.032, 0.021],
        [0, 0.022],
      ],
      1,
      studio ? 20 : 12,
    );
    bell.rod(gold, 0, -0.162, 0, 0.205, 0.018, 0.205);
    bell.rod(black, 0, -0.066, 0, 0.129, 0.012, 0.129);
    const bowl = fit(body, "Bell", bell, 0.419, 1.79, 0.516),
      striker = new Form();
    striker.rod(iron, 0, -0.071, 0, 0.019, 0.142, 0.019);
    striker.orb(dark, 0, -0.153, 0, 0.057, 0.064, 0.057);
    const clapper = fit(bowl, "Clapper", striker, 0, -0.074, 0);
    f.rod(iron, -0.088, 1.73, 0.24, 0.071, 0.267, 0.071);
    f.turn(
      brass,
      -0.088,
      1.836,
      0.24,
      [
        [0, 0.044],
        [0.069, 0.056],
        [0.119, 0.077],
        [0.146, 0.075],
        [0.15, 0.055],
        [0.091, 0.033],
      ],
      1,
      10,
    );
    f.rod(black, -0.088, 1.962, 0.24, 0.115, 0.012, 0.115);
    const valve = new Form();
    valve.rod(copper, 0, 0, 0, 0.126, 0.062, 0.126);
    valve.box(iron, 0.11, 0, 0, 0.172, 0.029, 0.044);
    valve.box(brass, 0.201, 0, 0, 0.069, 0.059, 0.068);
    const whistle = fit(body, "Whistle valve", valve, -0.088, 1.804, 0.24);
    // Dial faces out of the right panel, clear of the optional upper armour.
    const face = new Form();
    pin(face, dark, 0.461, 1.333, 0.823, 0.144, 0.088);
    pin(face, gold, 0.513, 1.333, 0.823, 0.127, 0.021);
    pin(face, black, 0.53, 1.333, 0.823, 0.11, 0.017);
    for (let i = 0; i < 9; i++) {
      const a = -2.12 + i * 0.53;
      face.box(
        i > 6 ? copper : gold,
        0.541,
        1.333 + 0.088 * cos(a),
        0.823 + 0.088 * sin(a),
        0.012,
        0.022,
        0.009,
        a,
      );
    }
    fit(stand, "Gauge housing", face);
    const hand = new Form();
    hand.box(gold, 0, 0.038, 0, 0.013, 0.103, 0.015);
    pin(hand, brass, 0.011, 0, 0, 0.023, 0.022);
    const gauge = fit(stand, "Pressure", hand, 0.55, 1.333, 0.823);
    fit(body, "Funnel and instruments", f);
    return { bowl, clapper, whistle, gauge };
  }
  // Arched boarded roof, with separate end-grain and ridge. The rear
  // doors remain under the arch even when the stretcher is deployed.
  function roof(f, field, end, w, base, rise, a, b, n) {
    const p = (i, z) => [w * sin((i * pi) / n - half), base + rise * cos((i * pi) / n - half), z];
    for (let i = 0; i < n; i++) {
      f.face(field, [p(i, a), p(i, b), p(i + 1, b), p(i + 1, a)], undefined, [0.84, 1, 1, 0.84]);
      f.face(end, [[0, base, a], p(i, a), p(i + 1, a)]);
      f.face(end, [[0, base, b], p(i + 1, b), p(i, b)]);
    }
  }
  function archedBand(f, mat, w, y, h, z, r, n) {
    const path = [];
    for (let i = 0; i <= n; i++)
      path.push([w * sin((pi * i) / n - half), y + h * cos((pi * i) / n - half), z, r]);
    f.sweep(mat, path, 6);
  }
  function safe(body, studio) {
    const hold = fit(body, "Armoured mail");
    const f = new Form();
    shell(f, paint, 0, -0.773, [
      [deck, 0.528, 0.65, 0.089],
      [0.91, 0.569, 0.693, 0.086],
      [1.327, 0.569, 0.693, 0.086],
      [1.401, 0.542, 0.676, 0.09],
    ]);
    f.box(black, 0, 1.363, -0.772, 1.051, 0.032, 1.271);
    for (let i = 0; i < 4; i++) {
      f.box(i % 2 ? walnut : cedar, (i - 1.5) * 0.217, 1.377, -0.69, 0.203, 0.058, 0.714);
      f.box(dark, (i - 1.5) * 0.217, 1.407, -0.852, 0.207, 0.018, 0.056);
    }
    for (const y of [0.842, 1.316]) {
      f.box(dark, 0, y, -0.769, 1.165, 0.089, 1.394);
      f.box(gilt, 0, y + 0.021, -0.772, 1.189, 0.022, 1.418);
    }
    // Raised postal insignia and crossed straps.
    for (const d of sides) {
      for (const z of [-0.203, -1.341]) {
        f.box(iron, d * 0.564, 1.086, z, 0.074, 0.466, 0.103);
        f.box(brass, d * 0.606, 1.097, z, 0.014, 0.467, 0.032);
      }
      for (const e of sides)
        f.beam(
          brass,
          [d * 0.582, 0.904, -0.773 + e * 0.501],
          [d * 0.582, 1.274, -0.773 - e * 0.501],
          0.034,
          0.053,
        );
      pin(f, gilt, d * 0.59, 1.086, -0.773, 0.191, 0.047);
      pin(f, blue, d * 0.624, 1.086, -0.773, 0.166, 0.022);
      compass(f, d * 0.638, 1.086, -0.773, 0.161, d);
      f.box(walnut, 0.294 * d, 1.093, -1.478, 0.286, 0.346, 0.044);
      f.box(brass, 0.283 * d, 1.136, -1.503, 0.254, 0.057, 0.028);
      f.box(iron, 0.491 * d, 1.062, -1.478, 0.124, 0.467, 0.058);
      if (studio) for (const y of [0.92, 1.223]) disc(f, brass, 0.494 * d, y, -1.514, 0.021, 0.024);
    }
    fit(hold, "Vault", materialize(f, studio));
    const lid = new Form();
    lid.box(black, 0, 0.032, -0.678, 1.156, 0.063, 1.379);
    lid.box(brass, 0, 0.062, -0.679, 1.182, 0.019, 1.399);
    roof(lid, paint, blue, 0.571, 0.065, 0.264, -1.366, 0.014, studio ? 16 : 8);
    for (const z of [-0.159, -0.625, -1.204])
      archedBand(lid, gilt, 0.574, 0.08, 0.264, z, 0.043, studio ? 14 : 8);
    for (const d of sides) {
      lid.box(iron, d * 0.573, 0.071, -0.675, 0.037, 0.122, 1.389);
      if (studio)
        for (let i = 0; i < 6; i++) pin(lid, brass, d * 0.594, 0.079, -0.117 - 0.232 * i, 0.018, 0.022);
    }
    // Leather cradles seat the rolled charts on the curved lid.
    for (const d of sides) {
      lid.box(dark, 0.188 * d, 0.341, -0.401, 0.073, 0.116, 0.311);
      lid.box(brass, 0.196 * d, 0.381, -0.484, 0.075, 0.05, 0.118);
      lid.box(dark, d * 0.474, 0.194, -0.424, 0.055, 0.079, 0.352);
    }
    // Rolled charts strapped across the safe.
    for (let i = 0; i < 2; i++) {
      const y = 0.406 + i * 0.026,
        z = -0.306 - i * 0.162;
      pin(lid, i ? brass : dark, 0, y, z, 0.078, 0.679);
      for (const d of sides) {
        pin(lid, copper, 0.19 * d, y, z, 0.086, 0.056);
        pin(lid, gold, 0.318 * d, y, z, 0.082, 0.053);
        pin(lid, black, 0.352 * d, y, z, 0.047, 0.023);
      }
    }
    lid.box(gilt, 0, -0.031, -1.382, 0.223, 0.368, 0.069);
    lid.box(iron, 0, -0.096, -1.43, 0.173, 0.163, 0.041);
    disc(lid, gold, 0, -0.071, -1.457, 0.046, 0.027);
    lid.box(gold, 0, -0.122, -1.458, 0.027, 0.069, 0.031);
    return { hold, lid: fit(hold, "Safe lid", materialize(lid, studio), 0, 1.41, -0.094) };
  }
  function refuge(body, studio) {
    const hold = fit(body, "Rescue coach");
    const f = new Form(),
      doors = [];
    f.box(walnut, 0, 0.797, -0.768, 1.117, 0.106, 1.41);
    f.box(iron, 0, 1.334, -0.145, 0.34, 0.476, 0.073);
    disc(f, brass, 0, 1.433, -0.192, 0.13, 0.061);
    disc(f, glow, 0, 1.433, -0.223, 0.097, 0.019);
    f.box(verdigris, 0, 1.235, -0.09, 1.095, 0.851, 0.065);
    // Lit bunks, wool roll and medical panniers behind the shutters.
    for (const d of sides) {
      f.box(blue, d * 0.363, 1.071, -0.77, 0.291, 0.391, 1.16);
      f.box(0xe8d5ae, d * 0.363, 1.269, -0.79, 0.326, 0.101, 1.117);
      pin(f, 0xbfa36b, d * 0.349, 1.359, -0.374, 0.091, 0.293);
      f.box(0x9c4b31, d * 0.361, 1.316, -1.12, 0.326, 0.057, 0.337);
      f.box(0xe1b46a, d * 0.361, 1.344, -1.158, 0.338, 0.023, 0.043);
      f.box(walnut, d * 0.366, 1.053, -1.381, 0.306, 0.234, 0.034);
      f.box(gold, d * 0.363, 1.085, -1.409, 0.091, 0.037, 0.023);
      for (const e of sides) {
        f.box(brass, d * 0.362 + e * 0.15, 1.098, -1.362, 0.029, 0.423, 0.047);
        f.rod(dark, d * 0.362 + e * 0.15, 1.332, -1.362, 0.052, 0.058, 0.052);
      }
      f.box(paint, d * 0.529, 1.029, -0.772, 0.067, 0.421, 1.38);
      for (const z of [-0.159, -0.57, -0.983, -1.398]) {
        f.box(dark, d * 0.543, 1.287, z, 0.083, 0.951, 0.065);
        f.box(brass, d * 0.586, 1.298, z, 0.018, 0.818, 0.034);
      }
      f.box(brass, d * 0.544, 1.217, -0.773, 0.103, 0.048, 1.421);
      for (const z of [-0.37, -1.175]) {
        f.box(amber, d * 0.529, 1.458, z, 0.032, 0.384, 0.34);
        f.box(black, d * 0.557, 1.458, z, 0.027, 0.406, 0.028);
        f.box(brass, d * 0.558, 1.539, z, 0.043, 0.023, 0.351);
      }
      f.box(ivory, d * 0.551, 1.376, -0.777, 0.042, 0.565, 0.336);
      f.box(red, d * 0.575, 1.343, -0.775, 0.027, 0.733, 0.155);
      pin(f, brass, d * 0.61, 1.326, -0.775, 0.185, 0.043);
      pin(f, red, d * 0.64, 1.326, -0.775, 0.153, 0.032);
      compass(f, d * 0.659, 1.326, -0.775, 0.152, d, glow, ivory);
      for (const e of sides)
        for (let i = 0; i < 3; i++)
          f.box(
            gold,
            d * 0.601,
            1.347 - i * 0.049,
            -0.775 + e * (0.226 - i * 0.015),
            0.029,
            0.031,
            0.213 - i * 0.02,
            -0.28 * e,
          );
      const p = new Form();
      p.box(walnut, -d * 0.255, 0, 0, 0.494, 0.841, 0.061);
      p.box(ivory, -d * 0.255, 0.122, -0.038, 0.412, 0.48, 0.037);
      p.box(amber, -d * 0.255, 0.123, -0.068, 0.343, 0.411, 0.042);
      p.box(black, -d * 0.256, 0.119, -0.095, 0.033, 0.416, 0.024);
      p.box(dark, -d * 0.255, 0.195, -0.098, 0.344, 0.028, 0.022);
      p.box(brass, -d * 0.43, -0.191, -0.066, 0.05, 0.112, 0.064);
      p.box(verdigris, -d * 0.24, -0.258, -0.037, 0.367, 0.239, 0.028);
      p.box(brass, -d * 0.24, -0.259, -0.057, 0.076, 0.076, 0.021, 0.785);
      if (studio) for (const y of [-0.383, 0.391]) p.box(brass, -d * 0.246, y, -0.049, 0.479, 0.021, 0.02);
      for (const h of [-0.302, 0.314]) p.box(iron, -0.069 * d, h, -0.079, 0.155, 0.056, 0.029);
      doors.push(fit(hold, "Coach door", materialize(p, studio), d * 0.512, 1.277, -1.465));
    }
    f.box(gilt, 0, 1.7, -0.769, 1.185, 0.101, 1.496);
    roof(f, 0xe1c69b, paint, 0.617, 1.72, 0.331, -1.529, -0.041, studio ? 16 : 10);
    for (const z of [-1.487, -1.083, -0.47, -0.082])
      archedBand(f, red, 0.618, 1.727, 0.334, z, 0.032, studio ? 14 : 9);
    archedBand(f, brass, 0.624, 1.724, 0.331, -0.777, 0.051, studio ? 14 : 9);
    f.box(red, 0, 2.053, -0.777, 0.179, 0.016, 1.424);
    f.rod(brass, 0, 2.088, -0.777, 0.358, 0.046, 0.358);
    f.rod(blue, 0, 2.123, -0.777, 0.288, 0.036, 0.288);
    f.box(glow, 0, 2.146, -0.777, 0.124, 0.028, 0.124, 0, pi * 0.25);
    disc(f, brass, 0, 1.836, -1.536, 0.131, 0.023);
    disc(f, glow, 0, 1.837, -1.562, 0.099, 0.034);
    fit(hold, "Shelter", materialize(f, studio));
    const step = new Form();
    for (let i = 0; i < 2; i++) {
      step.box(verdigris, 0, -0.128 * i, -0.091 - 0.159 * i, 0.52, 0.042, 0.17);
      step.box(brass, 0, -0.126 * i, -0.164 - 0.159 * i, 0.53, 0.044, 0.027);
    }
    for (const d of sides) step.beam(iron, [d * 0.219, 0, 0], [d * 0.218, -0.16, -0.316], 0.035);
    return { hold, doors, step: fit(hold, "Folding steps", step, 0, 0.702, -1.504) };
  }
  function ordnance(body, studio) {
    const hold = fit(body, "Signal mortar");
    const f = new Form();
    shell(f, blue, 0, -0.769, [
      [0.745, 0.552, 0.696, 0.101],
      [1.057, 0.569, 0.683, 0.125],
      [1.17, 0.477, 0.596, 0.156],
    ]);
    f.box(iron, 0, 0.946, -0.753, 1.133, 0.114, 1.39);
    f.box(brass, 0, 0.99, -0.753, 1.152, 0.023, 1.405);
    f.box(black, 0, 1.153, -0.772, 0.899, 0.113, 1.195);
    for (const d of sides) {
      for (let n = 0; n < 3; n++) {
        const z = -0.318 - n * 0.443,
          x = d * 0.497;
        f.turn(
          red,
          x,
          0.989,
          z,
          [
            [0, 0.153],
            [0.046, 0.168],
            [0.384, 0.167],
            [0.429, 0.142],
            [0.484, 0.086],
            [0.49, 0],
          ],
          1,
          studio ? 16 : 10,
        );
        for (const y of [1.064, 1.336]) f.rod(dark, x, y, z, 0.355, 0.051, 0.355);
        f.rod(brass, x, 1.49, z, 0.151, 0.069, 0.151);
        f.box(amber, x + d * 0.159, 1.192, z, 0.027, 0.106, 0.106, 0.785);
        if (!n) f.rod(iron, x, 1.547, z, 0.078, 0.144, 0.078);
      }
      f.sweep(brass, [
        [d * 0.498, 1.441, -1.209, 0.023],
        [d * 0.498, 1.563, -1.151, 0.024],
        [d * 0.498, 1.568, -0.322, 0.023],
        [d * 0.368, 1.495, -0.309, 0.023],
      ]);
      f.box(walnut, d * 0.272, 1.179, -1.389, 0.31, 0.448, 0.229);
      f.box(brass, d * 0.247, 1.224, -1.413, 0.049, 0.483, 0.234);
    }
    f.rod(steel, 0, 1.729, -0.677, 0.493, 0.244, 0.493);
    f.turn(
      iron,
      0,
      1.161,
      -0.677,
      [
        [0, 0.343],
        [0.148, 0.347],
        [0.213, 0.291],
        [0.398, 0.299],
        [0.437, 0.349],
        [0.506, 0.351],
        [0.506, 0],
      ],
      1,
      16,
    );
    f.rod(brass, 0, 1.598, -0.677, 0.729, 0.041, 0.729);
    fit(hold, "Volatile magazine", materialize(f, studio));
    const mount = new Form();
    mount.rod(black, 0, 0, 0, 0.776, 0.084, 0.776);
    mount.rod(gilt, 0, 0.047, 0, 0.738, 0.035, 0.738);
    for (const d of sides) {
      mount.box(verdigris, d * 0.251, 0.251, 0, 0.126, 0.43, 0.312);
      mount.beam(iron, [d * 0.25, 0.037, -0.244], [d * 0.25, 0.412, -0.05], 0.088);
      mount.beam(brass, [d * 0.266, 0.064, 0.221], [d * 0.269, 0.419, 0.014], 0.057);
      pin(mount, iron, d * 0.259, 0.495, 0, 0.174, 0.134);
      pin(mount, gilt, d * 0.343, 0.495, 0, 0.129, 0.05);
      pin(mount, black, d * 0.369, 0.495, 0, 0.095, 0.03);
      compass(mount, d * 0.386, 0.495, 0, 0.091, d);
    }
    const turret = fit(hold, "Turntable", materialize(mount, studio), 0, 1.707, -0.677);
    const cradle = new Form();
    pin(cradle, iron, 0, 0, 0, 0.075, 0.544);
    cradle.box(iron, 0, -0.162, 0.092, 0.389, 0.083, 0.866);
    for (const d of sides) {
      disc(cradle, brass, d * 0.173, -0.126, -0.03, 0.039, 0.776);
      disc(cradle, steel, d * 0.173, -0.126, 0.401, 0.023, 0.216);
    }
    const pivot = fit(turret, "Elevation", cradle, 0, 0.495, 0);
    const tube = new Form(),
      n = studio ? 28 : 16;
    tube.turn(
      black,
      0,
      0,
      0,
      [
        [-0.382, 0],
        [-0.367, 0.143],
        [-0.312, 0.19],
        [0.088, 0.19],
        [0.182, 0.156],
        [0.408, 0.137],
        [0.831, 0.113],
        [0.865, 0.152],
        [0.978, 0.142],
        [0.98, 0.104],
        [0.931, 0.091],
        [0.76, 0.088],
        [0.74, 0],
      ],
      1,
      n,
      half,
    );
    tube.turn(
      red,
      0,
      0,
      0,
      [
        [0.172, 0.153],
        [0.206, 0.171],
        [0.452, 0.151],
        [0.479, 0.133],
      ],
      1,
      n,
      half,
    );
    for (const [z, r] of [
      [-0.301, 0.204],
      [-0.073, 0.198],
      [0.122, 0.19],
      [0.446, 0.16],
      [0.568, 0.145],
      [0.818, 0.141],
      [0.927, 0.153],
    ])
      tube.turn(
        z < 0 ? copper : brass,
        0,
        0,
        z,
        [
          [-0.028, r - 0.018],
          [-0.021, r],
          [0.02, r],
          [0.026, r - 0.018],
        ],
        1,
        n,
        half,
      );
    tube.hoop(gold, 0, 0, 0.982, 0.119, 0.019, 0, 0, 0, n);
    tube.box(brass, 0, 0.186, -0.203, 0.073, 0.083, 0.129);
    tube.box(red, 0, 0.127, 0.764, 0.034, 0.062, 0.043);
    for (const d of sides) {
      tube.sweep(brass, [
        [d * 0.15, 0.074, -0.297, 0.019],
        [d * 0.203, 0.063, -0.224, 0.018],
        [d * 0.194, 0.036, 0.122, 0.019],
        [d * 0.143, 0.015, 0.333, 0.019],
      ]);
      tube.box(amber, d * 0.183, 0.066, -0.191, 0.017, 0.033, 0.102);
    }
    const barrel = fit(pivot, "Recoil slide", materialize(tube, studio));
    return { hold, turret, pivot, barrel };
  }
  // Individual level assemblies are retained. Changing a fitting or a
  // bay only changes visibility, never reallocating a wheel or a buffer.
  function protection(root, body, studio) {
    const plough = new Form(),
      shield = new Form(),
      wing = new Form();
    for (const d of sides) {
      // Fender arches and the snowplough stay fixed to the axles.
      for (const e of sides) {
        const points = [];
        const count = studio ? 10 : 6;
        for (let i = 0; i <= count; i++) {
          const a = (i / count - 0.5) * 1.827;
          const y = radius + 0.473 * cos(a),
            z = e * axle + 0.473 * sin(a);
          points.push([y, z]);
          if (!i) continue;
          const [h, b] = points[i - 1];
          const x = d * 0.613,
            edge = d * 0.876;
          plough.face(paint, [
            [x, h, b],
            [x, y, z],
            [edge, y, z],
            [edge, h, b],
          ]);
          plough.face(iron, [
            [edge, h, b],
            [edge, h - 0.046, b],
            [edge, y - 0.046, z],
            [edge, y, z],
          ]);
        }
        plough.sweep(
          brass,
          points.map(([h, b]) => [d * 0.877, h, b, 0.013]),
          5,
        );
      }
      const p = [d * 0.651, 0.278, 1.432],
        q = [d * 0.07, 0.233, 1.686],
        r = [d * 0.65, 0.698, 1.419],
        s = [d * 0.071, 0.645, 1.647];
      plough.face(verdigris, [p, q, s, r], undefined, [0.58, 0.63, 0.84, 1]);
      plough.beam(steel, p, q, 0.06, 0.055);
      plough.beam(brass, s, r, 0.046, 0.038);
      plough.beam(black, p, r, 0.034);
      for (let i = 0; i < 3; i++) {
        const x = 0.16 + i * 0.18;
        plough.box(iron, x * d, 0.457, 1.697 - x * 0.418, 0.076, 0.41, 0.036, -0.073, 0.376 * d);
      }
      // Two overlapping side plates leave the insignia and windows clear.
      for (let i = 0; i < 3; i++) {
        const z = -0.329 - i * 0.437;
        shield.box(iron, d * 0.688, 1.035, z, 0.079, 0.304, 0.405, 0, 0, -d * 0.227);
        shield.box(paint, d * 0.731, 1.063, z, 0.032, 0.226, 0.362, 0, 0, -d * 0.227);
        shield.box(gilt, d * 0.777, 1.171, z, 0.024, 0.042, 0.386);
        shield.box(brass, d * 0.746, 1.053, z, 0.036, 0.116, 0.116, 0.785);
        if (studio) for (const e of sides) pin(shield, gold, d * 0.759, 1.103, z + e * 0.132, 0.017, 0.026);
      }
      shield.beam(iron, [d * 0.607, 0.796, -1.492], [d * 0.727, 1.221, -1.43], 0.107);
      shield.beam(iron, [d * 0.613, 0.79, -0.005], [d * 0.727, 1.216, -0.102], 0.107);
      shield.box(brass, d * 0.739, 1.204, -0.767, 0.061, 0.062, 1.462);
      // Three overlapping, cold enamel vanes on a forged cheek protector.
      const x = d * 0.788;
      for (let i = 0; i < 3; i++) {
        const h = 1.062 + i * 0.113,
          z = 1.311 - 0.061 * i;
        const tip = 0.173 + i * 0.066;
        const a = [x, h, z],
          b = [x + d * 0.067, h + 0.076, z - 0.192],
          c = [x + d * 0.042, h + 0.194, z - 0.407],
          k = [x - d * 0.034, h + 0.236, z - 0.578],
          t = [x - d * 0.109, h + 0.298, z - 0.749],
          v = [x - d * 0.049, h + 0.033, z - 0.492],
          l = [x - d * 0.042, h - 0.081, z - tip];
        for (const facet of [
          [a, b, v],
          [b, c, v],
          [c, k, v],
          [k, t, v],
          [a, v, l],
        ])
          wing.face(i === 2 ? ivory : paint, facet, undefined, [0.78, 1, 0.81]);
        wing.sweep(
          i === 2 ? gold : brass,
          [a, b, c, k, t].map((q) => [...q, 0.018]),
          6,
        );
        wing.beam(iron, l, v, 0.04);
      }
      wing.beam(iron, [d * 0.568, 0.779, 1.303], [x, 1.222, 1.179], 0.104);
      wing.box(paint, d * 0.679, 0.989, 1.287, 0.121, 0.338, 0.294, 0, 0.279 * d);
      pin(wing, gilt, x, 1.121, 1.127, 0.147, 0.113);
      pin(wing, blue, x + d * 0.061, 1.121, 1.127, 0.118, 0.027);
      compass(wing, x + d * 0.077, 1.121, 1.127, 0.103, d);
    }
    return [
      fit(root, "Snow cutter", materialize(plough, studio)),
      fit(body, "Armour skirts", materialize(shield, studio)),
      fit(body, "Wing shields", materialize(wing, studio)),
    ];
  }
  function traction(body, studio) {
    const first = new Form(),
      pair = new Form(),
      fans = [];
    for (const d of sides) {
      const x = d * 0.72;
      // The single stage adds a preheater ahead of the piston jacket.
      first.box(dark, x, 0.604, 0.155, 0.212, 0.093, 0.386);
      disc(first, copper, x, 0.767, 0.193, 0.134, 0.623);
      for (const z of [-0.074, 0.108, 0.462]) disc(first, brass, x, 0.767, z, 0.142, 0.035);
      disc(first, iron, x, 0.767, 0.536, 0.107, 0.087);
      disc(first, amber, x, 0.767, 0.579, 0.079, 0.019);
      first.sweep(iron, [
        [x, 0.856, -0.049, 0.032],
        [x, 0.967, 0.042, 0.032],
        [d * 0.639, 1.009, 0.092, 0.032],
        [d * 0.548, 1.009, 0.092, 0.032],
      ]);
      // Twin flywheels and radiator pipes behind the cabin.
      const a = d * 0.742;
      pair.beam(iron, [d * 0.52, 0.761, -1.433], [a, 1.226, -1.343], 0.094);
      pair.box(black, a, 1.354, -1.339, 0.171, 0.536, 0.263);
      pair.rod(verdigris, a, 1.542, -1.32, 0.221, 0.489, 0.221);
      for (let i = 0; i < 5; i++)
        pair.rod(i % 2 ? brass : copper, a, 1.59 + 0.044 * i, -1.32, 0.287, 0.028, 0.287);
      for (const e of sides) {
        const z = -1.311 + 0.064 * e;
        pair.rod(black, a, 1.856, z, 0.098, 0.193, 0.098);
        pair.rod(gold, a, 1.942, z, 0.12, 0.045, 0.12);
        pair.rod(dark, a, 1.966, z, 0.081, 0.008, 0.081);
        pair.sweep(brass, [
          [a, 1.549, z, 0.023],
          [d * 0.614, 1.554, z, 0.026],
          [d * 0.572, 1.503, z, 0.023],
          [d * 0.554, 1.39, z, 0.022],
        ]);
      }
      pin(pair, brass, d * 0.833, 1.426, -1.328, 0.207, 0.065);
      pin(pair, black, d * 0.876, 1.426, -1.328, 0.184, 0.031);
      sideRing(pair, brass, d * 0.913, 1.426, -1.328, 0.181, 0.014);
      const fan = new Form();
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4;
        fan.box(i % 2 ? steel : brass, 0, 0.089 * cos(a), 0.089 * sin(a), 0.027, 0.153, 0.044, a, 0.46 * d);
      }
      pin(fan, copper, 0, 0, 0, 0.061, 0.067);
      pin(fan, gold, 0.028 * d, 0, 0, 0.037, 0.023);
      fans.push(fit(body, "Condenser fan", fan, d * 0.901, 1.426, -1.328));
    }
    return {
      preheat: fit(body, "Preheater", materialize(first, studio)),
      compound: fit(body, "Triple expansion", pair),
      fans,
    };
  }
  function furnace(body, tower, studio) {
    const coils = new Form(),
      pipes = new Form(),
      rose = new Form();
    for (let i = 0; i < 5; i++) {
      const z = 0.563 + i * 0.094;
      coils.hoop(i % 2 ? brass : copper, 0, 1.134, z, 0.405, 0.026, 0, 0, 0, studio ? 26 : 16);
      coils.hoop(amber, 0, 1.134, z + 0.043, 0.395, 0.011, 0, 0, 0, studio ? 26 : 16);
    }
    for (const d of sides) {
      const x = d * 0.416;
      coils.sweep(copper, [
        [x, 1.08, 0.524, 0.034],
        [x * 1.23, 1.018, 0.582, 0.037],
        [x * 1.23, 1.017, 1.087, 0.037],
        [d * 0.564, 0.913, 1.207, 0.034],
      ]);
      // In the second chamber the two luminous sight glasses sit above
      // the pressure gauge, between the bell and the front safety rail.
      pipes.sweep(brass, [
        [d * 0.322, 1.244, 0.896, 0.042],
        [x, 1.41, 0.89, 0.046],
        [x, 1.585, 0.89, 0.043],
      ]);
      pipes.rod(frost, x, 1.671, 0.89, 0.128, 0.231, 0.128);
      for (const y of [1.544, 1.805]) {
        pipes.rod(verdigris, x, y, 0.89, 0.188, 0.054, 0.188);
        pipes.rod(brass, x, y + 0.024, 0.89, 0.172, 0.023, 0.172);
      }
      for (const e of sides) pipes.rod(dark, x, 1.667, 0.89 + 0.067 * e, 0.02, 0.241, 0.02);
      pipes.sweep(copper, [
        [x, 1.826, 0.89, 0.022],
        [d * 0.371, 1.884, 0.89, 0.022],
        [d * 0.327, 1.887, 0.811, 0.022],
        [d * 0.262, 1.827, 0.796, 0.022],
      ]);
    }
    // Counter-rotating meridian around the original warm Fresnel lamp.
    rose.hoop(gold, 0, 0, 0, 0.317, 0.017, half, 0, 0, studio ? 34 : 24);
    rose.hoop(jade, 0, 0.013, 0, 0.303, 0.012, half, 0, 0, studio ? 34 : 24);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4,
        x = 0.321 * sin(a),
        z = 0.321 * cos(a);
      rose.box(verdigris, x, 0, z, 0.103, 0.053, 0.104, 0, a);
      rose.rock(frost, x, 0.058, z, 0.096, i % 2 ? 0.166 : 0.255, 0.113, 0, a);
      rose.tip(steel, x, -0.062, z, 0.048, 0.094, 0.048, pi, a);
    }
    return [
      fit(body, "Heating coils", materialize(coils, studio)),
      fit(body, "Sight glasses", materialize(pipes, studio)),
      fit(tower, "Polar meridian", materialize(rose, studio), 0, 0.537, 0),
    ];
  }
  function wear(body) {
    const splits = new Form(),
      hanging = new Form(),
      cracks = new Form();
    // Exposed copper under chipped enamel, on both sides of the smokebox.
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const a = (0.357 + i * 0.21) * d;
        const p = (r, t, z) => [sin(t) * r, 1.134 + cos(t) * r, z];
        splits.face(0x1b1a1b, [p(0.415, a, 1.185), p(0.416, a + 0.08, 1.161), p(0.418, a + 0.164, 1.254)]);
        splits.face(copper, [
          p(0.417, a + 0.024, 1.193),
          p(0.418, a + 0.066, 1.187),
          p(0.42, a + 0.164, 1.254),
        ]);
      }
    }
    hanging.box(dark, 0, -0.156, 0, 0.047, 0.351, 0.108);
    hanging.box(copper, 0.024, -0.127, 0, 0.023, 0.277, 0.087);
    hanging.box(steel, 0, -0.287, 0, 0.056, 0.036, 0.131);
    pin(hanging, gold, 0.028, 0, 0, 0.039, 0.026);
    // Crack lines follow the headlamp glass rather than a flat decal.
    const p = [0.029, 1.198, 1.544];
    for (const a of [-1.22, 0.347, 1.496, 2.909, 4.026]) {
      const q = [p[0] + 0.059 * sin(a), p[1] + 0.06 * cos(a), 1.538];
      cracks.beam(black, p, q, 0.008);
      cracks.beam(black, q, [0.157 * sin(a + 0.14), 1.137 + 0.157 * cos(a + 0.14), 1.492], 0.007);
    }
    return {
      splits: fit(body, "Chipped firebox", splits),
      hanging: fit(body, "Torn fastening", hanging, 0.727, 1.082, -0.108),
      cracks: fit(body, "Broken glass", cracks),
    };
  }
  // Steam and light use separate blends but a single batch for each. View
  // facing corners are extruded by the built-in mesh shader so the effects
  // work at any camera angle and still depth-test against the shell.
  function particles(body, additive) {
    const max = 72;
    const geo = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(max * 12), 3),
      color = new T.BufferAttribute(new Float32Array(max * 16), 4),
      offset = new T.BufferAttribute(new Float32Array(max * 8), 2);
    const uv = new Float32Array(max * 8),
      elements = [];
    for (let i = 0; i < max; i++) {
      const j = i * 4;
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], 8 * i);
      elements.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    geo.setIndex(elements);
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    geo.setAttribute("position", pos.setUsage(T.DynamicDrawUsage));
    geo.setAttribute("color", color.setUsage(T.DynamicDrawUsage));
    geo.setAttribute("puff", offset.setUsage(T.DynamicDrawUsage));
    const mat = new T.MeshBasicMaterial({
      map: Art.haze,
      vertexColors: true,
      depthWrite: false,
      transparent: true,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute vec2 puff;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          mvPosition.xy += puff * length(modelMatrix[0].xyz);
          gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    const mesh = fit(body, additive ? "Lamp bloom" : "Steam", new T.Mesh(geo, mat));
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? 4 : 3;
    const c = new T.Color();
    const streams = [pos, color, offset];
    let n = 0;
    function add(x, y, z, r, shade, alpha, h = r, angle = 0) {
      if (alpha < 0.009 || n === max || r <= 0) return;
      c.setHex(shade);
      const sx = r * cos(angle),
        sy = r * sin(angle),
        dx = -h * sin(angle),
        dy = h * cos(angle);
      for (let i = 0; i < 4; i++) {
        const k = n * 4 + i,
          a = i === 1 || i === 2 ? 1 : -1,
          b = i > 1 ? 1 : -1;
        pos.setXYZ(k, x, y, z);
        color.setXYZW(k, c.r, c.g, c.b, alpha);
        offset.setXY(k, a * sx + b * dx, a * sy + b * dy);
      }
      n++;
    }
    function flush() {
      mesh.visible = n > 0;
      geo.setDrawRange(0, n * 6);
      if (n)
        for (const field of streams) {
          field.clearUpdateRanges();
          field.addUpdateRange(0, n * 4 * field.itemSize);
          field.needsUpdate = true;
        }
      n = 0;
    }
    return { add, flush };
  }
  function air(body, studio) {
    const light = particles(body, true),
      air = particles(body, false);
    const puff = air.add,
      flare = light.add;
    const wick = new T.Vector3();
    return function paint(t, controls, lamps, engine) {
      const { meters, speed, turn, health, hx, hz, hit, repair, fire, whistle, dock } = controls;
      const { lamplight, towerY, spin, vent, loaded, muzzle, direction, traction, core } = engine;
      const pace = clamp(abs(speed) * 0.19);
      const alive = smooth(5 * health);
      const heat = alive * (0.35 + 0.59 * pace + 0.06 * core);
      const wind = 0.044 * sin(t * 1.86) - 0.08 * turn;
      const flareY = towerY + 0.513;
      flare(0, 1.134, 1.538, 0.481, 0xffac4b, lamplight * 0.91);
      flare(0, 1.134, 1.549, 0.13, 0xfff8c1, lamplight);
      const lens = 0.253 * cos(spin);
      flare(0.253 * sin(spin), flareY, towerZ + lens, 0.479, 0xffcd65, lamplight);
      flare(-0.253 * sin(spin), flareY, towerZ - lens, 0.381, 0xffa837, lamplight * 0.87);
      for (const lamp of lamps) {
        wick.set(0, -0.181, 0).applyQuaternion(lamp.quaternion).add(lamp.position);
        flare(wick.x, wick.y, wick.z + 0.06, 0.197, 0xffa628, lamplight * 0.73);
      }
      if (core >= 2)
        for (const d of sides)
          flare(d * 0.44, 1.665, 0.92, 0.22, 0x4edfff, heat * (0.63 + 0.226 * cos(t * 5.2)));
      // Stack exhaust drifts back at road speed. A broken engine continues
      // to leak dark smoke but stops emitting the white powered plume.
      const soot = smooth((0.68 - health) * 2.5);
      const count = studio ? 14 : 9;
      for (let i = 0; i < count; i++) {
        const s = phase(t * 0.69 + abs(meters) * 0.0583 + i / count);
        const x = -0.359 + s * wind + 0.052 * sin(t * 3.1 + i * 3.91) * s;
        const y = 2.013 + vent + s * (0.514 + heat * 0.512 + soot * 0.38);
        const z = 0.278 - speed * 0.181 * s * s + 0.077 * s * cos(i * 2.912 + t);
        const shade = soot > 0.52 ? 0x37312c : i % 3 ? 0xd5e7ef : 0x8298a4;
        puff(
          x,
          y,
          z,
          0.084 + (0.185 + soot * 0.118) * s,
          shade,
          (0.098 + heat * 0.192 + soot * 0.461) * (1 - s),
        );
      }
      if (traction >= 3 && pace > 0)
        for (const d of sides)
          for (let i = 0; i < 3; i++) {
            const s = phase(meters * 0.813 + d * 0.217 + i / 3);
            puff(
              d * (0.742 + 0.085 * s),
              1.984 + s * 0.337,
              -1.291 - s * s * 0.356,
              0.083 + 0.135 * s,
              0xd6edfe,
              pace * alive * 0.356 * (1 - s),
            );
          }
      if (whistle > 0)
        for (let i = 0; i < 12; i++) {
          const s = phase((1 - whistle) * 1.824 + i / 12);
          puff(
            -0.088 + s * (0.217 * sin(i * 4) + wind),
            1.982 + vent + s * 0.933,
            0.24 + sin(i) * s * 0.181,
            0.093 + 0.203 * s,
            0xfff6db,
            whistle * (0.91 - 0.746 * s),
            0.168 + 0.259 * s,
            sin(i) * 0.257,
          );
        }
      if (dock > 0 && dock < 1)
        for (const d of sides) {
          const s = sin(dock * pi);
          puff(0.767 * d, 0.286 + 0.249 * dock, -0.263, 0.134 + 0.187 * s, 0xe4f8ff, s * 0.42);
        }
      // A rounded hull intersection anchors the directional contact at
      // the correct side. Cool repair sparks climb, hot debris falls.
      if (hit > 0) {
        const edge = 1 / Math.pow((hx / 0.741) ** 4 + (hz / 1.506) ** 4, 0.25);
        const x = hx * edge,
          z = hz * edge,
          age = 1 - hit;
        flare(x, 1.188, z, 0.774, 0xff7937, hit * hit);
        flare(x, 1.188, z, 0.36, 0xffd277, hit * hit);
        for (let i = 0; i < 15; i++) {
          const a = i * 2.39996,
            q = age * (0.63 + 0.295 * cos(1.487 * i));
          const k = q * (0.61 + 0.472 * cos(i)),
            h = q * (1.797 + 1.183 * sin(i * 4)) - 3.6 * q * q;
          const sy = 1.148 + h + 0.061 * sin(a);
          if (sy < 0) continue;
          flare(
            x + hx * k + hz * q * sin(a),
            sy,
            z + hz * k - hx * q * sin(a),
            0.036 + 0.011 * cos(a),
            i % 2 ? 0xff7736 : 0xffda75,
            hit,
            0.099 - 0.063 * age,
            a,
          );
        }
      }
      if (soot > 0) {
        for (let i = 0; i < 6; i++) {
          const s = phase(t * 0.91 + i / 6);
          puff(
            0.477 + s * 0.15,
            1.013 + s * 0.823,
            0.202 - s * 0.19,
            0.123 + s * 0.17,
            0x24232b,
            (1 - s) * soot * 0.47,
          );
        }
        flare(0.462, 1.103, 0.252, 0.49, 0xff5d19, soot * (0.42 + 0.28 * sin(t * 21)));
      }
      if (repair > 0) {
        for (let i = 0; i < 14; i++) {
          const s = phase((1 - repair) * 1.889 + i * 0.617);
          const a = i * 2.799;
          const x = cos(a) * (0.929 - 0.16 * s),
            z = 1.349 * sin(a);
          const y = 0.659 + s * 1.094;
          flare(x, y, z, 0.063, 0x7effb4, repair * (1 - s), 0.127);
          flare(x, y, z, 0.226, 0x64ffdd, repair * (1 - s) * 0.51);
        }
      }
      if (loaded && fire > 0) {
        const q = 1 - fire;
        const x = muzzle.x + 0.114 * direction.x,
          y = muzzle.y + 0.114 * direction.y,
          z = muzzle.z + 0.114 * direction.z;
        flare(x, y, z, 0.99, 0xff773d, fire ** 3);
        flare(x, y, z, 0.448, 0xffe281, fire ** 2);
        for (let i = 0; i < 10; i++) {
          const a = (tau * i) / 10,
            s = q * (0.376 + 0.333 * sin(i * 3.89));
          const depth = 0.109 + s;
          puff(
            x + direction.x * depth + s * cos(a) * 0.435,
            y + direction.y * depth + q * 0.489,
            z + direction.z * depth + s * sin(a) * 0.415,
            0.119 + q * 0.175,
            i % 2 ? 0xffd996 : 0x868787,
            fire * 0.416,
          );
        }
      }
      light.flush();
      air.flush();
    };
  }
  function create(studio = false) {
    const root = new T.Group();
    root.name = "North road mail engine";
    const springs = fit(root, "Sprung body", null, 0, deck, 0);
    const body = fit(springs, "Coach", null, 0, -deck, 0);
    const feet = underframe(root, studio);
    if (!studio) fit(root, "Contact", Art.shadow(1.924, 3.429, 0.886), 0, 0.026, 0);
    const runningGear = fit(root, "Running gear");
    const port = drive(runningGear, -1, studio),
      starboard = drive(runningGear, 1, studio);
    const track = span(runningGear, "Track rod", iron, 0.045, 0.037);
    // Collapse the four cranks, steering and drive rods into a single
    // indexed draw. Bolt-on upgrades keep following their original pivots.
    const fittings = [...port.boltOns, ...starboard.boltOns].map((node) => [node.parent, node]);
    for (const [parent, node] of fittings) parent.remove(node);
    const wheels = Art.articulate(runningGear, studio);
    for (const [parent, node] of fittings) parent.add(node);
    // Fights and postal stops account for most of a trip. During those
    // stops the body can still rock, but neither the chassis nor any of
    // its local joints changes. Keep the existing wheel vertex buffers.
    let lastTheta = NaN,
      lastTurn,
      lastGear,
      lastQuality,
      lastRenderer;
    const hull = new Form();
    bed(hull, studio);
    fit(body, "Pressure vessel", boiler(hull, studio));
    const circuit = glassFactory();
    const instrumentsBase = fit(body, "Instrument panel");
    frontGlass(instrumentsBase, circuit.light, studio);
    const { lamps, cranes } = sidelights(instrumentsBase, circuit.light, studio);
    const { tower, shutter } = lantern(instrumentsBase, circuit.light, studio);
    const instruments = fit(instrumentsBase, "Instrument stand");
    const { bowl, clapper, whistle, gauge } = controls(instruments, studio, instrumentsBase);
    const instrumentsPose = Art.articulate(instrumentsBase, studio);
    const crate = safe(body, studio),
      aid = refuge(body, studio),
      gun = ordnance(body, studio);
    const guards = protection(root, body, studio);
    const engine = traction(body, studio);
    const firebox = furnace(body, tower, studio);
    const marks = wear(body);
    const effects = air(body, studio);
    const anchors = {
      muzzle: fit(gun.barrel, "Muzzle", null, 0, 0, 0.995),
      lamp: fit(tower, "Beacon", null, 0, 0.526, 0),
      bell: fit(bowl, "Lip", null, 0, -0.189, 0),
      cargo: fit(body, "Bay", null, 0, 1.319, -0.767),
      stack: fit(instruments, "Exhaust", null, -0.359, 2.015, 0.278),
      engine: fit(body, "Firebox", null, 0, 1.158, 0.564),
    };
    // Sockets are evaluated only when requested. This includes the world
    // yaw/translation and every intermediate pivot (e.g. gun recoil).
    root.userData.socket = (name, target = new T.Vector3()) => {
      const anchor = anchors[name];
      return anchor?.isObject3D ? anchor.getWorldPosition(target) : null;
    };
    // Yaw is trained from the cart centre while the gun sits aft on
    // springs. Capture two points on the actual bore at discharge. Solve
    // one constant-acceleration arc in normalised time so a close shot
    // leaves at the visible elevation instead of climbing a fixed hump.
    // The last frame always meets the simulation’s original blast point,
    // even if the carriage slews, recoils or is released in the meantime.
    root.userData.flight = ({ x, z }) => {
      const from = root.userData.socket("muzzle");
      const bore = from.clone().sub(gun.barrel.getWorldPosition(new T.Vector3())).normalize();
      const range = Math.hypot(x - from.x, z - from.z);
      const velocity = bore.multiplyScalar(Math.max(0.16, range) / Math.max(0.1, Math.hypot(bore.x, bore.z)));
      const bend = new T.Vector3(x, 0.42, z).sub(from).sub(velocity);
      return (progress, point, tangent) => {
        const u = clamp(progress);
        if (tangent)
          tangent
            .copy(velocity)
            .addScaledVector(bend, 2 * u)
            .normalize();
        return point
          .copy(from)
          .addScaledVector(velocity, u)
          .addScaledVector(bend, u * u);
      };
    };
    const direction = new T.Vector3(),
      muzzle = new T.Vector3();
    root.userData.pose = (input = {}, time = 0) => {
      const t = valid(time);
      const bay = grade(input.bay, 2),
        plate = grade(input.levels?.[0]),
        traction = grade(input.levels?.[1]),
        core = grade(input.levels?.[2]);
      const meters = valid(input.meters),
        speed = valid(input.speed),
        turn = clamp(valid(input.turn), -1, 1),
        health = clamp(valid(input.health, 1)),
        dock = smooth(valid(input.dock)),
        hit = clamp(valid(input.hit)),
        ring = clamp(valid(input.whistle)),
        repair = clamp(valid(input.repair));
      const loaded = bay === 2,
        fire = loaded ? clamp(valid(input.fire)) : 0;
      let hx = valid(input.hx),
        hz = valid(input.hz);
      const norm = Math.hypot(hx, hz);
      if (norm > 1e-6) {
        hx /= norm;
        hz /= norm;
      } else {
        hx = 0;
        hz = 1;
      }
      crate.hold.visible = bay === 0;
      aid.hold.visible = bay === 1;
      gun.hold.visible = loaded;
      for (let i = 0; i < 3; i++) {
        guards[i].visible = plate > i;
        firebox[i].visible = core > i;
      }
      engine.preheat.visible = traction > 0;
      engine.compound.visible = traction === 3;
      const rotor = meters / radius,
        theta = rotor % tau;
      if (
        theta !== lastTheta ||
        turn !== lastTurn ||
        traction !== lastGear ||
        lastQuality !== Art.detail ||
        lastRenderer !== Art.software
      ) {
        port.pose(theta, turn, traction);
        starboard.pose(theta, turn, traction);
        bridge(track, port.tie, starboard.tie);
        wheels();
        lastTheta = theta;
        lastTurn = turn;
        lastGear = traction;
        lastQuality = Art.detail;
        lastRenderer = Art.software;
      }
      feet.position.y = 0.294 * (1 - dock) - 0.0265;
      const pace = clamp(abs(speed) * 0.285) * (1 - dock);
      const roll = sin(meters * 5.193) + 0.54 * sin(meters * 8.17 + 1.137);
      const bounce = sin(meters * 7.107) + 0.46 * cos(meters * 11.534);
      const impact = hit * cos((1 - hit) * 11.023);
      const broken = smooth(1 - health);
      // Stop above the steepest live ballistic arc, with clearance left
      // for the breech to recoil past the central jack at every azimuth.
      const yaw = valid(input.yaw) % tau,
        tilt = clamp(valid(input.tilt), -0.207, (5 * pi) / 36);
      direction.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
      const recoil = fire * (0.853 + 0.147 * cos((1 - fire) * 13.6));
      // Only the suspended body takes the shock. Tyres, crossheads and
      // landing feet never inherit the knock or the angular kick.
      springs.position.set(
        -0.03 * impact * hx - 0.024 * recoil * direction.x,
        deck + pace * 0.009 * bounce - 0.019 * broken - 0.021 * dock - 0.014 * hit,
        -0.033 * impact * hz - 0.028 * recoil * direction.z,
      );
      springs.rotation.set(
        0.008 * pace * roll - 0.069 * hz * impact - 0.034 * recoil * direction.z,
        0.017 * impact * hx,
        0.011 * pace * bounce +
          0.026 * turn * pace -
          0.025 * broken +
          0.087 * impact * hx +
          0.031 * recoil * direction.x,
      );
      // The mortar conversion recesses the two jib sockets and uses the
      // aft wing mounts to clear shallow shots over either front corner.
      cranes.position.y = loaded ? -0.151 : 0;
      guards[2].position.z = loaded ? -0.086 : 0;
      for (let i = 0; i < 2; i++) {
        const fan = engine.fans[i];
        fan.visible = traction === 3;
        fan.rotation.x = -rotor * 2.02 + t * 2.83 + i * 0.774;
        const sway = pace * (0.085 * roll + 0.031 * sin(t * 5 + i * 0.718));
        lamps[i].position.y = 1.501 + cranes.position.y;
        lamps[i].rotation.set(
          sway + 0.257 * hz * impact - 0.061 * dock,
          0,
          -0.139 * turn * pace - 0.293 * hx * impact + (i === 1 ? broken * 0.32 : 0),
        );
      }
      const sound = ring * cos((1 - ring) * 17.88);
      bowl.rotation.x = 0.521 * sound + 0.067 * pace * roll + impact * 0.256 * hz;
      bowl.rotation.z = turn * pace * 0.092 + 0.257 * impact * hx;
      clapper.rotation.x = -0.495 * sound + 0.12 * ring * sin(t * 21.7) + 0.12 * pace * bounce;
      whistle.position.y = 1.804 - 0.069 * ring;
      whistle.rotation.y = 0.262 * ring;
      gauge.rotation.x =
        -1.858 + 3.16 * health + 0.318 * pace - 1.225 * ring + 0.175 * fire + 0.054 * sin(t * 15.2);
      // The lantern retracts into its brass receiver for the gun bay.
      const drop = loaded ? clamp(-tilt / 0.207) : 0;
      const vent = loaded ? -0.163 - drop * 0.079 : 0;
      instruments.position.y = vent;
      tower.position.y = loaded ? 1.059 - drop * 0.157 : 1.474;
      tower.rotation.z = -0.052 * broken - 0.036 * hit * hx;
      const spin = t * 1.59 + 0.736 * rotor;
      shutter.rotation.y = spin;
      instrumentsPose();
      firebox[2].rotation.set(0.174 * sin(2 * t), -0.78 * spin, 0.133 * cos(2 * t));
      crate.lid.rotation.x = 0.326 * dock + 0.042 * hit;
      aid.doors[0].rotation.y = dock * 1.481;
      aid.doors[1].rotation.y = -dock * 1.481;
      aid.step.rotation.x = -2.207 * (1 - dock);
      gun.turret.rotation.y = yaw;
      // Lowering the barrel engages a cam beneath the trunnion. The
      // flare and its casing clear the fore lantern, even at full slew.
      gun.turret.position.y = 1.707 + drop * 0.168;
      gun.pivot.rotation.x = -tilt;
      gun.barrel.position.z = -0.154 * recoil;
      muzzle
        .set(0, gun.pivot.position.y, 0)
        .add(gun.turret.position)
        .addScaledVector(direction, 0.995 + gun.barrel.position.z);
      marks.splits.visible = health < 0.797;
      marks.hanging.visible = health < 0.535;
      marks.hanging.rotation.x = 0.262 + 0.161 * pace * roll + 0.779 * impact;
      marks.hanging.rotation.z = 0.43 + 0.127 * sin(t * 7.38) + hx * 0.181 * impact;
      marks.cracks.visible = health < 0.294;
      const flicker = 0.814 + 0.134 * cos(t * 19.34) + 0.077 * sin(t * 38.42);
      const lamplight = smooth(health * 6.3) * (0.94 + broken * (flicker - 1) + 0.032 * sin(t * 4.422));
      circuit.material.color.setRGB(
        lamplight + 0.059,
        lamplight * (1 - 0.31 * broken) + 0.018,
        lamplight * (1 - 0.63 * broken) + 0.031,
      );
      effects(t, { meters, speed, turn, health, hx, hz, hit, repair, fire, whistle: ring, dock }, lamps, {
        lamplight,
        towerY: tower.position.y,
        spin,
        vent,
        loaded,
        muzzle,
        direction,
        traction,
        core,
      });
    };
    root.userData.pose();
    return root;
  }
  return { create };
})();
