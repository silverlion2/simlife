"use strict";
// The aries is a parallel-motion ram, in metres, facing local +Z. The
// two equal pairs of stirrups keep the striking die square to the door.
Art.siegeRam = (() => {
  const { T, Form, pi, tau, alloy, chased, hide, horn, lit, lacquer } = Art;
  const { min, max, abs, sin, cos, asin, atan2, hypot, sqrt, exp } = Math;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => (x = clamp(x)) * x * (3 - 2 * x);
  const sides = [-1, 1], axles = [-0.924, 0.838], pivots = [-0.648, 0.459];
  const { fulcrum, span, snout, stroke, height, point } = FrostRamPendulum;
  const tyre = 0.388, track = 2 * tyre, legBase = 0.571;
  const leg = (fulcrum - legBase) / 2;
  const black = alloy(0x16141b), iron = alloy(0x303841), steel = alloy(0x57616a);
  const edge = alloy(0xa6aeb1), bright = alloy(0xddd6bd), beaten = chased(0x52616b);
  const bronze = alloy(0x96603c), gold = alloy(0xd7a258), brass = chased(0xba8948);
  const oak = horn(0x854527), grain = horn(0x643621), char = horn(0x341e1c);
  const cord = hide(0xbe8450), strap = hide(0x65301f), pitch = hide(0x30191a);
  const tier = [
    { dye: 0x882926, paint: 0x73342a, scales: 0x51413c, trim: bronze, lens: 0xff852f },
    { dye: 0xab3128, paint: 0x5c262a, scales: 0x354451, trim: brass, lens: 0xff531b },
    { dye: 0xbf2c21, paint: 0x76212a, scales: 0x342331, trim: gold, lens: 0xff3114 },
  ];
  function joint(parent, name, x = 0, y = 0, z = 0, f = null) {
    const g = f ? f.bake() : new T.Group();
    g.name = name;
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function cover(rig, spot, q) {
    const i = spot.match / 3;
    const tag = Math.round(rig.hitSurface.geom.attributes.finish.getX(i) * 1000);
    const material = tag === -4000 ? "wood" : tag === -5000 ? "leather" :
      tag === 911 ? "bronze" : tag > 0 ? "plate" : "cloth";
    const coating = tag === 1120 ? "錾刻" : tag === 1380 ? "釉甲" : null;
    return { ...q, material, elastic: FrostPhysics.surfaces[material][0], coating, garment: spot.joint.name };
  }

  // Faceted brass catches a different edge of the sky as the wheels turn.
  function pin(f, m, x, y, z, r = 0.028) {
    f.rock(m, x, y, z, r * 1.7, r * 1.71, r * 1.69, 0.2, 0.3, 0.513);
  }
  const shaft = (f, c, x, y, z, r, l) => f.rod(c, x, y, z, 2 * r, l, 2 * r, 0, 0, pi / 2);
  function rim(f, m, r, w, h, n = 16, x = 0) {
    const a = w / 2;
    f.turn(m, x, 0, 0, [
      [-a, r - h], [-a, r - 0.007], [-a + 0.008, r], [a - 0.008, r],
      [a, r - 0.007], [a, r - h], [-a, r - h],
    ], 1, n, 0, 0, pi / 2);
  }
  function wheels(parent, q) {
    const set = [];
    for (const z of axles) for (const d of sides) {
      const f = new Form();
      rim(f, grain, 0.369, 0.123, 0.077, 24);
      rim(f, steel, tyre, 0.139, 0.024, 24);
      rim(f, q.trim, 0.358, 0.013, 0.017, 24, d * 0.063);
      shaft(f, oak, 0, 0, 0, 0.123, 0.154);
      shaft(f, iron, d * 0.071, 0, 0, 0.133, 0.042);
      shaft(f, q.trim, d * 0.094, 0, 0, 0.093, 0.022);
      shaft(f, black, d * 0.105, 0, 0, 0.069, 0.021);
      pin(f, gold, d * 0.111, 0, 0, 0.029);
      // The traveller's two bevels pick up the key light independently.
      rim(f, iron, 0.388, 0.026, 0.013, 24, d * 0.051);
      for (let j = 0; j < 12; j++) {
        const a = j * tau / 12;
        const y = cos(a), t = sin(a);
        f.beam(j % 3 ? oak : grain, [0, y * 0.087, t * 0.087], [0, y * 0.326, t * 0.326], 0.057, 0.047);
        f.box(iron, 0, y * 0.292, t * 0.292, 0.084, 0.053, 0.074, a);
        f.box(char, d * 0.061, y * 0.328, t * 0.328, 0.004, 0.073, 0.008, a);
        pin(f, j % 3 ? bronze : gold, d * 0.064, y * 0.323, t * 0.323, 0.019);
        if (j % 2) pin(f, bright, d * 0.094, y * 0.109, t * 0.109, 0.012);
        if (!(j%3)) f.box(iron, d*0.071, y*0.332, t*0.332, 0.022, 0.095, 0.056, a);
      }
      const wheel = joint(parent, "轮箍", d * track, tyre, z, f);
      set.push({ wheel, d, z });
    }
    return set;
  }
  function undercarriage(parent, q) {
    const f = new Form();
    for (const z of axles) {
      shaft(f, iron, 0, tyre, z, 0.078, 1.607);
      f.box(grain, 0, 0.459, z, 1.286, 0.152, 0.203);
      for (const d of sides) {
        shaft(f, bronze, d * 0.674, tyre, z, 0.11, 0.066);
        f.box(iron, d * 0.543, 0.385, z, 0.214, 0.203, 0.205);
        f.box(q.trim, d * 0.541, 0.376, z, 0.227, 0.071, 0.212);
      }
    }
    for (const d of sides) {
      const x = d * 0.521;
      f.box(oak, x, 0.543, -0.132, 0.19, 0.193, 2.617);
      f.box(grain, x + 0.091 * d, 0.518, -0.129, 0.018, 0.061, 2.621);
      f.box(char, x, 0.414, -0.104, 0.13, 0.085, 2.278);
      for (const z of [-1.352, -1.071, -0.648, -0.24, 0.201, 0.459, 0.891, 1.071]) {
        f.box(iron, x, 0.538, z, 0.208, 0.224, 0.084);
        pin(f, bronze, x + d * 0.104, 0.563, z);
      }
      for (const z of [-1.054, 0.787]) {
        f.box(steel, x, 0.647, z, 0.153, 0.036, 0.22);
        f.hoop(bronze, x, 0.706, z, 0.062, 0.014, 0, pi / 2, 0, 11);
      }
      f.box(iron, x, 0.536, 1.137, 0.209, 0.208, 0.119);
      f.box(q.trim, x, 0.536, 1.202, 0.164, 0.164, 0.026);
      f.box(steel, x, 0.536, 1.219, 0.091, 0.091, 0.027, 0, 0, pi / 4);
      f.beam(pitch, [x, 0.611, -0.64], [x, 1.194, -0.161], 0.096);
      f.beam(oak, [x, 0.621, 0.469], [x, 1.194, -0.161], 0.12);
      f.box(iron, x, 0.994, -0.127, 0.106, 0.786, 0.122);
    }
    // The leading shoe rides just clear of the ground. Set the brass
    // edges and pennants into it rather than painting a flat shield.
    f.box(steel, 0, 0.433, 1.021, 1.128, 0.118, 0.113);
    f.box(char, 0, 0.404, 1.083, 0.967, 0.195, 0.063);
    for (let j = -3; j <= 3; j++) {
      const x = 0.131*j, h = 0.183 + 0.019*abs(j);
      f.box(j%2 ? iron : beaten, x, 0.412, 1.127, 0.128, h, 0.046, -0.069);
      f.box(j%2 ? steel : q.trim, x, 0.366, 1.15, 0.104, 0.113, 0.018, -0.069, 0, pi/4);
      pin(f, gold, x, 0.473, 1.156, 0.021);
    }
    // Splayed towing lugs on the rear timber and a low slatted skid
    // support the fallen beam. Keep the full stroke clear of the slats.
    for (const d of sides) {
      f.box(oak, d*0.126, 0.481, -0.216, 0.24, 0.068, 2.12);
      f.box(grain, d*0.352, 0.472, -0.217, 0.19, 0.067, 2.119);
      f.box(iron, d*0.411, 0.721, -1.313, 0.116, 0.321, 0.148);
      shaft(f, bronze, d*0.412, 0.794, -1.313, 0.077, 0.147);
      f.hoop(iron, d*0.399, 0.742, -1.373, 0.087, 0.019, 0, pi/2, 0, 14);
      f.box(q.trim, d*0.382, 0.546, -1.478, 0.173, 0.144, 0.012);
      pin(f, steel, d*0.382, 0.546, -1.479, 0.018);
    }
    f.box(oak, 0, 0.547, -1.371, 1.101, 0.169, 0.147);
    f.box(black, 0, 0.544, -1.439, 1.272, 0.167, 0.078);
    return joint(parent, "橡木底梁", 0, 0, 0, f);
  }

  // A hollow, tapering wrought plate. Each course is an ellipse in
  // XY; a sharpened upper vertex forms the little ridge on the brow.
  function shell(f, colours, rows, n = 12) {
    let previous;
    for (const [z, y, w, h, crest = 0] of rows) {
      const ring = [];
      for (let i = 0; i <= n; i++) {
        const a = i * tau / n;
        ring.push([sin(a) * w, y + h * cos(a) + (i % n ? 0 : crest), z]);
        if (i && previous) {
          const k = min(i - 1, n - i);
          f.face(colours[min(k, colours.length - 1)], [previous[i - 1], ring[i - 1], ring[i], previous[i]]);
        }
      }
      previous = ring;
    }
  }
  function volute(f, d, q, k) {
    // The growing root curls out round the temple and back towards
    // the jaw. The two horns are mirrored about the plane of the die.
    const row = [];
    for (let i = 0; i <= 27; i++) {
      const u = i / 27, a = 0.473 - 5.47 * u;
      const r = (0.283 + 0.009 * k) * (1 - 0.513 * u ** 1.74);
      const x = 0.151 + 0.203 * sin(u * pi * 0.843) + 0.01 * k * u;
      row.push([d * x, 0.018 + r * cos(a), 1.086 + r * sin(a), 0.105 * (1 - u) ** 0.74 + 0.003]);
    }
    f.sweep(iron, row, 11);
    // A collar normal to the tangent of the forged curve, not a stack
    // of world-aligned discs. Burnished rings interrupt the black horn.
    const dir = V(), up = V(0, 1), rot = new T.Quaternion();
    for (let i = 1; i <= 24; i++) {
      const a = row[i - 1], b = row[i], c = row[i + 1];
      const band = i <= 2 || i % 6 === 0;
      const r = b[3] * (band ? 1.154 : 1.047);
      dir.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      rot.setFromUnitVectors(up, dir);
      f.rod(band ? q.trim : i % 2 ? steel : black, b[0], b[1], b[2],
        r * 2, band ? 0.031 : 0.015, r * 2, rot);
    }
    f.sweep(bright, row.slice(-5).map(([x,y,z,r]) => [x,y,z,r * 1.147]), 8);
    f.sweep(brass, row.slice(0, 23).map(([x,y,z,r]) => [x + d * 0.931 * r,y,z,0.097 * r]), 4);
  }
  function ram(parent, q, k) {
    const f = new Form(), fire = new Form();
    // A single dressed oak log. Rope eyes are set into its iron bands.
    f.turn(oak, 0, 0, 0, [[-0.89,0],[-0.89,0.133],[-0.83,0.164],
      [0.665,0.171],[0.893,0.184],[0.906,0]], 1, 14, pi / 2);
    for (const z of [-0.817, ...pivots, -0.352, -0.106, 0.232, 0.736]) {
      const load = pivots.includes(z), w = load ? 0.073 : 0.031;
      f.turn(load ? steel : black, 0, 0, z,
        [[-w,0.161],[-w,0.173],[-w * 0.862,0.183],[w,0.183],[w,0.161]], 1, 14, pi / 2);
      if (load) {
        shaft(f, iron, 0, 0, z, 0.056, 0.523);
        f.hoop(bronze, 0, 0, z + 0.054, 0.183, 0.007, 0, 0, 0, 14);
      }
    }
    shaft(f, iron, 0, 0, -0.35, 0.041, 0.735);
    for (const d of sides) {
      shaft(f, q.trim, d * 0.346, 0, -0.35, 0.065, 0.051);
      f.hoop(bronze, d * 0.351, 0, -0.394, 0.05, 0.014, 0, pi / 2, 0, 10);
    }
    // Alternating end-grain courses give the oak a hewn edge at the
    // high point of the swing.
    for (let i=0;i<14;i++) {
      const a=tau*i/14, v=sin(a), h=cos(a);
      f.beam(i%3 ? grain : char, [0.163*v,0.163*h,-0.791], [0.169*v,0.169*h,0.701],
        0.009,0.009);
    }
    // Scalloped neck lamellae. The cheek guard, socket and ocular slit
    // stand proud of the under-mask; the die, not a horn, hits first.
    shell(f, [black], [[0.684,0,0.156,0.156],[0.978,0.02,0.211,0.214],
      [1.191,0.02,0.229,0.226],[1.553,-0.029,0.118,0.132]]);
    for (let i = 0; i < 3; i++) {
      const z = 0.67 + i * 0.089, r = 0.172 + i * 0.019;
      shell(f, [beaten, steel, iron], [[z,0,r,r],[z+0.067,0,r+0.037,r+0.042,0.021],
        [z+0.081,0,r+0.04,r+0.036,0.021]]);
      f.hoop(q.trim, 0, 0, z + 0.074, r + 0.032, 0.011, 0, 0, 0, 14);
    }
    shell(f, [beaten, edge, steel, iron, black, steel], [
      [0.946,0.013,0.222,0.214,0.037],[1.057,0.028,0.23,0.239,0.061],
      [1.192,0.033,0.251,0.226,0.051],[1.297,0.033,0.232,0.187,0.04],
      [1.369,0.014,0.159,0.169,0.027],[1.494,0.001,0.133,0.141,0.019],
      [1.561,-0.003,0.118,0.121,0.01],
    ]);
    f.sweep(q.trim, [[0,0.255,0.936,0.018],[0,0.351,1.064,0.032],
      [0,0.327,1.178,0.038],[0,0.254,1.322,0.032],[0,0.155,1.497,0.016]], 6);
    for (const d of sides) {
      volute(f, d, q, k);
      // Ear guards and long lower canines echo the broken spear point
      // embroidered on the brigands' collars.
      f.sweep(steel, [[d*0.124,0.076,1.086,0.073],[d*0.246,0.141,0.977,0.052],
        [d*0.329,0.193,0.869,0.008]], 6);
      f.sweep(q.trim, [[d*0.126,-0.151,1.166,0.067],[d*0.154,-0.183,1.299,0.044],
        [d*0.148,-0.147,1.458,0.029],[d*0.178,-0.061,1.533,0.003]], 7);
      f.sweep(beaten, [[d*0.185,-0.011,1.118,0.061],[d*0.218,-0.067,1.239,0.048],
        [d*0.141,-0.098,1.454,0.014]], 7);
      f.sweep(bronze, [[d*0.202,-0.018,1.118,0.023],[d*0.253,-0.058,1.24,0.018],
        [d*0.148,-0.096,1.463,0.009]], 6);
      f.orb(black, d*0.182, 0.082, 1.34, 0.213, 0.141, 0.117, -0.12, d*0.61, d*0.409);
      f.sweep(edge, [[d*0.122,-0.014,1.434,0.017],[d*0.205,0.031,1.373,0.014],
        [d*0.263,0.082,1.268,0.021]], 7);
      f.sweep(steel, [[d*0.142,-0.027,1.395,0.018],[d*0.214,-0.028,1.327,0.031],
        [d*0.244,-0.004,1.272,0.014]], 6);
      f.sweep(brass, [[d*0.092,0.118,1.404,0.021],[d*0.174,0.149,1.366,0.025],
        [d*0.274,0.173,1.213,0.017],[d*0.316,0.229,1.124,0.004]], 5);
      fire.sweep(lit(q.lens), [[d*0.119,-0.026,1.439,0.008],[d*0.186,0.013,1.405,0.031],
        [d*0.257,0.044,1.314,0.009]], 7);
      fire.rock(lit(0xffefa1),d*0.175,0.012,1.435,0.029,0.038,0.023);
      f.sweep(iron, [[d*0.116,0.065,1.423,0.009],[d*0.187,0.083,1.379,0.013],
        [d*0.236,0.108,1.319,0.013]], 5);
      for (let i = 0; i < 3; i++) pin(f, bright, d * (0.163 + 0.027 * i),
        -0.067 - i * 0.003, 1.394 - i * 0.051, 0.014);
    }
    f.turn(iron, 0, 0, 0, [[1.478,0.115],[1.503,0.154],[1.542,0.166],[1.647,0.161],
      [1.665,0.152],[1.665,0.001]], 1.033, 12, pi / 2);
    f.hoop(q.trim, 0, 0, 1.531, 0.164, 0.017, 0, 0, 0, 12);
    f.turn(edge, 0, 0, 0, [[1.593,0.162],[1.601,0.174],[1.646,0.174],
      [1.673,0.146],[1.673,0.124],[1.659,0.118]], 1, 12, pi / 2);
    // A forged octagonal die with an unambiguous centre vertex. Both
    // impact marks and the collision test can sample the exact endpoint.
    f.rod(black, 0, 0, snout - 0.029, 0.256, 0.036, 0.256, pi / 2);
    f.rod(beaten, 0, 0, snout - 0.019, 0.089, 0.038, 0.089, pi / 2);
    for (let j=0;j<8;j++) {
      const a = j*pi/4;
      f.box(j%2 ? steel : edge, sin(a)*0.083, cos(a)*0.083, snout-0.017,
        0.045,0.073,0.029,0,0,-a);
    }
    const log = joint(parent, "盘角撞首", 0, height(0), 0, f);
    const eyes = joint(log, "火眼", 0, 0.086, 0, fire);
    return { log, eyes };
  }

  // Each frame is built in two halves around a real knee pin. On
  // destruction both knees fail outwards. The lintel remains level
  // while its bearings drop by twice the projected link displacement.
  function frame(parent, crown, q, k) {
    const knees = [], pendulums = [];
    for (const z of pivots) {
      const beam = new Form();
      beam.box(grain, 0, 0.003, 0, 1.439, 0.144, 0.179);
      shaft(beam, steel, 0, 0, 0, 0.055, 1.552);
      for (const d of sides) {
        const x = d * 0.528, hand = d * 0.224;
        beam.box(steel, x, -0.01, 0, 0.231, 0.186, 0.213);
        beam.box(bronze, hand, -0.008, 0, 0.112, 0.167, 0.197);
        shaft(beam, q.trim, d * 0.734, 0, 0, 0.095, 0.071);
        pin(beam, gold, d * 0.779, 0, 0, 0.038);
        for (const e of sides) pin(beam, gold, x + e * 0.069, 0.004, 0.108, 0.017);
        const make = (top) => {
          const f = new Form();
          f.box(oak, 0, leg / 2, 0, 0.153, leg, 0.147);
          f.box(char, d * 0.071, leg / 2, 0, 0.031, leg, 0.053);
          for (const j of sides) {
            // Narrow relief cuts are made on the grain across the tenon.
            const at = (x,h) => [x,h,j*0.0741];
            f.face(grain, [at(-0.061,0.181),at(-0.043,0.226),at(-0.051,0.59)]);
            f.face(char, [at(0.051,0.574),at(0.066,0.51),at(0.058,0.239)]);
            f.face(strap, [at(0.04,0.161),at(0.031,0.318),at(0.011,0.133)]);
            f.box(bronze, d*0.08,0.417,j*0.066,0.014,0.381,0.013);
          }
          for (const h of [0.061, leg - 0.077]) {
            f.box(iron, 0, h, 0, 0.177, 0.105, 0.171);
            f.box(top ? q.trim : bronze, 0, h, 0, 0.183, 0.026, 0.178);
            pin(f, gold, d * 0.093, h, 0);
          }
          for (let i = 0; i < 3; i++)
            f.box(i === 1 ? cord : strap, 0, 0.169 + i * 0.032, 0,
              0.159, 0.028, 0.156, 0.073 * d);
          if (k) {
            f.box(q.trim, 0.078 * d, 0.381, 0, 0.024, 0.139, 0.139, pi / 4);
            f.box(lacquer(q.paint), 0.092 * d, 0.381, 0, 0.017, 0.107, 0.107, pi / 4);
            pin(f, gold, 0.103 * d, 0.381, 0, 0.029);
          }
          if (!top) {
            shaft(f, iron, 0, leg, 0, 0.109, 0.206);
            shaft(f, bronze, d * 0.097, leg, 0, 0.072, 0.047);
            pin(f, edge, d * 0.12, leg, 0, 0.029);
          }
          return joint(parent, top ? "上枋" : "折柱", x, legBase + (top ? leg : 0), z, f);
        };
        knees.push({ low: make(false), high: make(true), z });

        // Paired cheek straps, long iron links and a bronze lower bush
        // all rotate as one rigid rod about the top pin.
        const link = new Form();
        link.box(iron, 0, -span * 0.5, 0, 0.032, span - 0.084, 0.063);
        shaft(link, steel, 0, -span, 0, 0.085, 0.055);
        shaft(link, q.trim, d * 0.028, -span, 0, 0.048, 0.039);
        for (const h of [-0.125, -0.366, -0.666, -0.866]) {
          link.box(h > -0.2 ? q.trim : beaten, 0, h, 0, 0.058, 0.164, 0.097);
          pin(link, gold, 0.033 * d, h, 0, 0.019);
        }
        for (const j of sides) link.box(edge, 0.019 * d, -0.503, 0.026 * j, 0.007, 0.771, 0.012);
        pendulums.push({ node: joint(crown, "悬铁", hand, 0, z, link), z });
      }
      joint(crown, "吊梁", 0, 0, z, beam);
    }
    return { knees, pendulums };
  }

  // A pair of armoured rawhide leaves. The front is cut back to keep
  // the horns, chains and extension visible from the isometric camera.
  function canopy(parent, q, k) {
    const roof = [], cloth = [], ridge = new Form();
    const slope = 0.447, width = 0.759, rise = slope * width;
    const length = hypot(width, rise), rake = atan2(rise, width);
    const base = -0.056, front = 0.604, rear = -1.402;
    ridge.box(char, 0, 0.198, -0.409, 0.099, 0.145, 1.943);
    ridge.box(iron, 0, 0.304, -0.41, 0.133, 0.072, 2.019);
    ridge.box(q.trim, 0, 0.347, -0.41, 0.057, 0.027, 2.016);
    for (const z of [-1.263, -0.851, -0.404, 0.033, 0.462]) {
      ridge.box(black, 0, 0.323, z, 0.145, 0.067, 0.078);
      pin(ridge, gold, 0, 0.358, z, 0.025);
    }
    const spine = joint(parent, "铁脊", 0, 0, 0, ridge);
    // At a high camera angle the front shutter is foreshortened. A
    // matching row of vents on the ridge rises under cable tension.
    // During a snare the hot iron sinks back and exposes the cool pins.
    const coals = new Form(), pins = new Form();
    for (let i=0;i<8;i++) {
      const z = -1.15 + i*0.211;
      coals.box(black,0,-0.068,z,0.087,0.124,0.116);
      coals.box(iron,0,0,z,0.142,0.061,0.156);
      coals.box(lit(q.lens),0,0.014,z,0.148,0.037,0.132);
      coals.box(lit(0xffff95),0,0.036,z,0.064,0.016,0.111);
      pins.box(iron,0,-0.061,z,0.089,0.111,0.111);
      pins.box(steel,0,0,z,0.146,0.062,0.137);
      pins.box(lit(0x70e6dd),0,0.023,z,0.15,0.046,0.062,0,0.41);
    }
    const hot = joint(spine, "烧红齿条", 0, 0.204, 0, coals);
    const cold = joint(spine, "脱扣销", 0, 0.204, 0, pins);
    for (const d of sides) {
      // A straight local slope is articulated from the outer eave. The
      // overlaps and buckled red surcingle follow the same board.
      // The two unsupported bays aft of the rear trestle can shear
      // independently. Each board ends on its own scarf joint. The
      // runner along the outer eave acts as the last bronze hinge.
      const f = new Form(), panel = new Form();
      const x = (t) => -d * length * t;
      const aft = 0.806, cut = -0.739;
      const toothed = [0.013, -0.021, 0.063, -0.043, 0.027, 0.006, -0.036];
      for (let i=0;i<toothed.length;i++) {
        const t = aft * (i+0.5)/toothed.length, edgeZ = cut + toothed[i];
        const w = length * aft/toothed.length;
        f.box(i%2 ? oak : grain, x(t), -0.019, (edgeZ+0.581)/2, w, 0.059, 0.581-edgeZ);
        panel.box(i%2 ? grain : oak, x(t), -0.019, (edgeZ-1.377)/2, w, 0.059, edgeZ+1.377);
        // Fresh ash beneath the dark rawhide. Both splinters point
        // along the board grain and sit flush until the joint fails.
        const chip = (g, s, side) => {
          const start = [x(t)+side*w*0.456, -0.017, edgeZ-s*0.027];
          const end = [x(t)+side*w*0.041, -0.013, edgeZ+s*(0.121-0.009*i)];
          g.sweep(horn(i%2 ? 0xc4854d : 0xe7b379), [[...start,0.019],[...end,0.001]], 4);
        };
        chip(f,-1,-d);
        chip(panel,1,d);
      }
      const inner = 1-aft;
      f.box(oak,x(1-inner/2),-0.019,-0.398,length*inner,0.059,1.958);
      for (let i=0;i<=6;i++) {
        const z = -1.347 + 0.316*i;
        const g = i<2 ? panel : f, n = i<2 ? aft : 1;
        g.box(i%2 ? oak : grain, x(n/2), -0.048, z, n*length - 0.065, 0.022, 0.271);
        for (const j of [0.141,0.865]) pin(g, bronze, x(n*j), -0.059, z, 0.014);
      }
      for (const z of pivots) f.box(iron, x(0.5), -0.064, z, length, 0.068, 0.075);
      for (let i = 0; i < 6; i++) {
        const z = rear + 0.17 + i * 0.331;
        const surface = i % 2 ? hide(0x5c362c) : hide(0x462321);
        const g = i<2 ? panel : f, n = i<2 ? aft : 1;
        g.box(surface, x(0.492*n), 0.022, z, length*n*0.996, 0.047, 0.357, -0.046);
        g.box(black, x(0.496*n), 0.043, z + 0.142, length*n, 0.044, 0.059);
        g.box(i === 0 || i === 5 ? q.trim : steel, x(0.496*n), 0.065, z + 0.153, length*n, 0.018, 0.028);
        for (let j = 0; j < 4; j++) pin(g, j % 3 ? edge : gold, x(n*(0.106 + 0.253*j)), 0.061, z + 0.134, 0.018);
        if (k) g.box(lacquer(q.scales), x(n*0.764), 0.057, z - 0.021, 0.25*n, 0.025, 0.225, -0.057);
      }
      // The narrow spine remains with the frame. The tears underneath
      // are visible obliquely when the rear wings sag on their straps.
      f.box(beaten,x(1-inner/2),0.039,-1.081,inner*length,0.078,0.657);
      f.box(q.trim,x(0.826),0.084,-1.081,0.021,0.017,0.678);
      for (let i=0;i<7;i++) {
        const z = -1.351 + i*0.088, t = i%3 ? 0.741 : 0.693;
        f.face(i%2 ? grain : oak,[
          [x(0.874),-0.037,z-0.03], [x(0.872),-0.033,z+0.041], [x(t),-0.047,z+0.013*d]
        ]);
        if (i%2) pin(f, bronze, x(0.913), 0.084, z, 0.018);
      }
      f.box(iron, x(0.045), 0.033, -0.413, 0.118, 0.094, 2.064);
      f.box(q.trim, x(0.031), 0.08, -0.413, 0.022, 0.022, 2.043);
      for (const [g,a,b] of [[f,cut,0.601],[panel,-1.375,cut]]) {
        const z = (a+b)/2;
        g.box(hide(q.dye), x(0.347), 0.067, z, 0.228, 0.025, b-a);
        for (const j of sides) {
          g.box(pitch, x(0.347) + j * 0.113, 0.079, z, 0.021, 0.018, b-a+0.01);
          g.box(cord, x(0.347) + j * 0.092, 0.083, z, 0.008, 0.013, b-a);
        }
      }
      for (const z of [front, rear]) {
        const g = z===rear ? panel : f, n = z===rear ? aft : 1;
        g.box(beaten, x(0.5*n), 0.043, z, length*n + 0.022, 0.115, 0.08);
        g.box(q.trim, x(0.5*n), 0.093, z, length*n + 0.017, 0.023, 0.08);
        for (let i = 0; i < 6; i++) pin(g, gold, x(n*(0.074 + 0.168*i)), 0.034, z + (z===rear?-0.047:0.047), 0.017);
      }
      // Raised lozenges can still be counted at combat zoom.
      for (let i = 0; i < 3; i++) {
        const z = -1.041 + 0.598 * i, g = i ? f : panel;
        g.box(bronze, x(0.347), 0.086, z, 0.199, 0.027, 0.199, 0, pi/4);
        g.box(i <= k ? q.trim : iron, x(0.347), 0.102, z, 0.154, 0.022, 0.154, 0, pi/4);
        g.box(lacquer(i <= k ? q.dye : 0x211a22), x(0.347), 0.117, z, 0.102, 0.016, 0.102, 0, pi/4);
        pin(g, i <= k ? bright : steel, x(0.347), 0.134, z, 0.027);
      }
      if (k === 2) {
        for (let j = 0; j < 6; j++) {
          const z = -1.234 + 0.333 * j, g = j<2 ? panel : f, t = j<2 ? 0.624 : 0.768;
          g.box(bronze, x(t), 0.077, z, 0.139, 0.017, 0.139, 0, pi/4);
          g.box(black, x(t), 0.086, z, 0.112, 0.013, 0.112, 0, pi/4);
          pin(g, bright, x(t), 0.099, z, 0.018);
        }
      }
      const leaf = joint(parent, "熟皮护顶", d * width, base, 0, f);
      const aftLeaf = joint(leaf, "掀裂尾板", 0, 0, 0, panel);
      roof.push({ d, leaf, rake, aftLeaf, tear: 0, broke: null });
      for (const z of [-1.226, -0.866, -0.498, -0.126, 0.249]) {
        const apron = new Form(), end = z > 0 || z < -1.2;
        const h = end ? 0.412 : 0.264;
        const mat = end ? hide(q.dye) : hide(q.paint);
        apron.box(mat, 0, -0.389*h, 0, 0.032, 0.799*h, 0.333);
        apron.box(pitch, 0, -0.044, 0, 0.047, 0.07, 0.343);
        const a = [d*0.019,-0.762*h,-0.166], b = [d*0.019,-0.762*h,0.166], tip = [d*0.03,-h,0.019];
        apron.face(mat, d === 1 ? [a,b,tip] : [b,a,tip]);
        for (const s of sides) {
          apron.beam(cord, [d*0.021,-0.062,s*0.127], [d*0.021,-h*0.777,s*0.127], 0.009);
          pin(apron, gold, d * 0.026, -0.044, s * 0.124, 0.017);
        }
        if (end) apron.box(0xe2c58d, d * 0.018, -0.202, 0, 0.01, 0.118, 0.118, pi / 4);
        cloth.push({ d, z, node: joint(parent, "猩红垂带", d * 0.735, base - 0.017, z, apron) });
      }
    }
    return { spine, roof, cloth, hot, cold };
  }

  // The line leaves the upper tangent of the small drum. A turn moves
  // one circumference of rope, corrected for the changing exit angle.
  const hubY = 0.966, hubZ = -1.167, drumR = 0.103;
  const gearY = 1.192, gearZ = -0.141, radius = 0.233;
  const tow = -0.431;
  function line(y, z) {
    const h = y - hubY, v = z - hubZ;
    const len = sqrt(max(0.00001, h * h + v * v - drumR * drumR));
    const a = atan2(v, h) - atan2(len, drumR);
    return { y: hubY + drumR * cos(a), z: hubZ + drumR * sin(a), turn: a + len / drumR };
  }
  const neutral = line(height(0), tow).turn;
  function windlass(parent, d, q, k) {
    const drum = new Form(), pinion = new Form(), fixed = new Form();
    const body = joint(parent, "绞盘");
    const spindle = d * 0.351;
    shaft(drum, iron, d*0.231, 0, 0, 0.053, 0.489);
    for (const i of sides) shaft(drum, steel, i*0.067, 0, 0, 0.128, 0.022);
    shaft(drum, grain, 0, 0, 0, 0.091, 0.126);
    for (let i = -2; i <= 2; i++) drum.hoop(cord, 0.023*i, 0, 0, 0.095, 0.013, 0, pi/2, 0, 12);
    shaft(drum, bronze, d*0.317, 0, 0, drumR, 0.064);
    shaft(drum, black, d*0.366, 0, 0, 0.093, 0.036);
    pin(drum, gold, d*0.392, 0, 0, 0.047);
    const spool = joint(body, "绞轴", spindle, hubY, hubZ, drum);
    fixed.box(grain, d*0.521, 0.771, hubZ, 0.166, 0.471, 0.197);
    fixed.box(beaten, d*0.523, hubY, hubZ, 0.198, 0.18, 0.224);
    // Two external straight tangents between the leather sheaves.
    const dy = gearY - hubY, dz = gearZ - hubZ;
    const a = atan2(dz, dy), opening = Math.acos((drumR - radius) / hypot(dy, dz));
    for (const j of sides) {
      const v = a + j * opening;
      const tangent = (r, y, z) => [d*0.668, y+r*cos(v), z+r*sin(v)];
      fixed.beam(pitch, tangent(drumR,hubY,hubZ), tangent(radius,gearY,gearZ), 0.046, 0.023);
      fixed.beam(strap, tangent(drumR+0.013,hubY,hubZ), tangent(radius+0.013,gearY,gearZ), 0.037, 0.01);
    }
    shaft(pinion, black, -d*0.153, 0, 0, 0.079, 0.333);
    rim(pinion, grain, radius, 0.06, 0.049, 18, -d * 0.056);
    rim(pinion, steel, 0.231, 0.049, 0.061, 18);
    rim(pinion, q.trim, 0.206, 0.022, 0.015, 18, d * 0.02);
    for (let j = 0; j < 18; j++) {
      const a = j * tau / 18;
      const c = cos(a), s = sin(a);
      pinion.box(j % 3 ? iron : edge, 0, 0.231*c, 0.231*s, 0.056, 0.043, 0.052, a - 0.327);
      if (j % 3) continue;
      pinion.box(steel, 0, c*0.139, s*0.139, 0.043, 0.15, 0.049, a);
      pin(pinion, gold, d*0.032, c*0.194, s*0.194, 0.014);
    }
    shaft(pinion, bronze, 0, 0, 0, 0.083, 0.092);
    shaft(pinion, black, d*0.05, 0, 0, 0.058, 0.029);
    pin(pinion, k ? gold : bright, d*0.067, 0, 0, 0.046);
    const gear = joint(body, "棘轮", d * 0.724, gearY, gearZ, pinion);
    const latch = new Form();
    latch.beam(steel, [0,0,0], [0,-0.039,-0.25], 0.049, 0.051);
    latch.beam(edge, [0,-0.036,-0.259], [0,-0.106,-0.306], 0.046, 0.032);
    latch.box(lacquer(q.dye), 0, 0.021, 0.093, 0.068, 0.078, 0.197, -0.212);
    const pawl = joint(body, "止逆爪", d*0.725, gearY+0.347, gearZ+0.288, latch);
    fixed.beam(iron, [d*0.51,gearY-0.101,gearZ], [d*0.516,gearY+0.354,gearZ+0.286], 0.083);
    shaft(fixed, bronze, d*0.629, gearY+0.347, gearZ+0.288, 0.05, 0.297);
    joint(body, "轮座", 0, 0, 0, fixed);
    const cable = new Form();
    cable.rod(cord, 0, 0.5, 0, 0.026, 1, 0.026);
    const rope = joint(body, "牵索", spindle, 0, 0, cable);
    const up = V(0,1), axis = V();
    return (l, end, release, fall) => {
      const angle = l.turn - neutral;
      spool.rotation.x = angle;
      gear.rotation.x = angle * drumR / radius - d * 0.16 * fall;
      pawl.rotation.x = -0.186 * release + 0.039 * sin(18 * gear.rotation.x) - 0.893 * fall;
      rope.position.set(spindle, l.y, l.z);
      rope.scale.y = axis.subVectors(end, rope.position).length();
      rope.quaternion.setFromUnitVectors(up, axis.normalize());
    };
  }

  // The aperture exposes embers as the winch is drawn taut. The
  // hearth goes dark when the upper frame gives way.
  function beacon(parent, q) {
    const f = new Form(), glass = new Form();
    f.box(black, 0, 0.084, 0, 0.187, 0.332, 0.119);
    f.rod(steel, 0, 0, 0, 0.423, 0.157, 0.423, pi/2);
    f.hoop(q.trim, 0, 0, 0.064, 0.201, 0.021, 0, 0, 0, 18);
    f.hoop(iron, 0, 0, 0.085, 0.169, 0.019, 0, 0, 0, 18);
    for (let j = 0; j < 12; j++) pin(f, gold, sin(j*pi/6)*0.197, cos(j*pi/6)*0.197, 0.089, 0.014);
    glass.rod(lit(q.lens), 0, 0, 0, 0.291, 0.026, 0.291, pi/2);
    glass.rod(lit(0xffde69), 0, 0, 0.016, 0.176, 0.018, 0.176, pi/2);
    const valve = joint(parent, "火闸", 0, 0.01, 0.605, f);
    const flame = joint(valve, "炭膛", 0, 0, 0.099, glass);
    const leaves = [];
    for (const d of sides) {
      const plate = new Form();
      plate.box(iron, -d*0.062, 0, 0, 0.14, 0.24, 0.031);
      plate.box(lacquer(q.paint), -d*0.057, 0, 0.018, 0.113, 0.213, 0.017);
      plate.sweep(q.trim, [[-d*0.124,-0.078,0.029,0.012],[-d*0.043,0,0.033,0.018],
        [-d*0.121,0.078,0.029,0.012]], 5);
      // The reverse turns out when the catch opens. Cold iron under
      // each hinge, capped with the turquoise of an exposed axle.
      plate.box(beaten, -d*0.061, 0, -0.014, 0.112, 0.212, 0.021);
      plate.box(bronze, -d*0.061, 0, -0.028, 0.072, 0.072, 0.013, 0, 0, pi/4);
      plate.box(0x56adab, -d*0.061, 0, -0.037, 0.046, 0.046, 0.013, 0, 0, pi/4);
      plate.rod(steel, 0, 0, 0, 0.051, 0.263, 0.051);
      for (const j of sides) {
        pin(plate, gold, -d*0.061, j*0.081, -0.026, 0.016);
        plate.rod(q.trim, 0, j*0.089, 0, 0.067, 0.043, 0.067);
      }
      leaves.push(joint(valve, "护闸", d*0.158, 0, 0.137, plate));
    }
    return (charge, dead, t, jar) => {
      const opening = mix(1.544*charge, 2.927, dead);
      for (let i = 0; i < 2; i++)
        leaves[i].rotation.y = sides[i] * (opening + (0.117 + 0.078*i) * jar);
      flame.scale.setScalar(max(0.002, (1 - dead) * (0.887 + 0.082 * sin(19.1*t))));
    };
  }

  // The two rear retaining plates are held by the straps supporting
  // the aft bays. Through the opening one can see the driven bronze
  // spindle. The pawls lift briefly together when a snare takes hold.
  function ratchet(parent, q) {
    const bearing = new Form(), gear = new Form(), tell = new Form();
    const y = 0.783;
    bearing.box(iron,0,0,-1.346,0.573,0.298,0.093);
    bearing.box(black,0,0,-1.396,0.497,0.323,0.033);
    for(const d of sides) {
      bearing.box(beaten,d*0.302,-0.021,-1.367,0.08,0.339,0.142);
      bearing.box(steel,0,d*0.149,-1.419,0.89,0.023,0.031);
      bearing.box(q.trim,0,d*0.157,-1.436,0.881,0.017,0.011);
    }
    bearing.rod(black,0,0,-1.393,0.379,0.068,0.379,pi/2);
    bearing.hoop(q.trim,0,0,-1.426,0.167,0.016,0,0,0,14);
    const seat = joint(parent,"后轴护架",0,y,0,bearing);
    gear.rod(beaten,0,0,0,0.282,0.027,0.282,pi/2);
    gear.hoop(brass,0,0,-0.013,0.107,0.019,0,0,0,12);
    gear.rod(bronze,0,0,-0.011,0.139,0.024,0.139,pi/2);
    gear.box(gold,0,0,-0.024,0.088,0.088,0.016,0,0,pi/4);
    for (let i=0;i<8;i++) {
      const a = i*pi/4;
      gear.box(i%2 ? bright : gold,0.128*sin(a),0.128*cos(a),-0.009,0.037,0.046,0.023,0,0,-a);
    }
    const disc = joint(seat,"铜轴心",0,0,-1.416,gear);
    tell.hoop(lit(0x77e7db),0,0,0,0.117,0.016,0,0,0,14);
    tell.box(lit(0x90efeb),0,0,0,0.068,0.068,0.011,0,0,pi/4);
    const pinched = joint(seat,"绞索锁芯",0,0,-1.454,tell);
    const doors = sides.map(d => {
      const f = new Form();
      f.box(iron,d*0.107,0,0,0.217,0.298,0.038);
      for(const j of sides) {
        f.box(j<0?oak:grain,d*0.109,0.065*j,-0.021,0.168,0.123,0.021);
        f.box(q.trim,d*0.109,0.131*j,-0.027,0.203,0.019,0.016);
        f.beam(steel,[0,0,-0.029],[d*0.093,0.102*j,-0.029],0.022);
        pin(f,edge,d*0.178,j*0.091,-0.032,0.013);
      }
      f.box(steel,d*0.201,0,-0.029,0.019,0.277,0.012);
      f.box(black,d*0.112,0,-0.033,0.064,0.064,0.017,0,0,pi/4);
      pin(f,gold,d*0.112,0,-0.037,0.015);
      return joint(seat,"销闩",d*0.006,0,-1.452,f);
    });
    return (walk, roof, exposed, tripped, dead) => {
      const opening=exposed*(1-dead);
      disc.rotation.z = -0.384*walk/tyre+tripped*0.596;
      pinched.scale.setScalar(max(0.002,ease(opening)));
      for(let i=0;i<2;i++){
        const {d,tear} = roof[i], gate = doors[i];
        const q = max(0, max(opening,tear) + 0.098*tripped);
        gate.position.x=d*(0.006 + q*0.211);
        gate.position.y=-0.029*tear;
        gate.rotation.z=-d*(0.191*tear-0.068*opening);
      }
    };
  }

  // Two stays pull on the rear ironwork. The turns bind the free ends
  // at the splice. Once a bay shears, each end falls about its own bolt.
  function stay(parent, d, crown, chassis, bay) {
    const stay = new Form();
    stay.rod(bronze,d*0.443,0.905,-1.41,0.053,0.098,0.053);
    stay.hoop(gold,d*0.443,0.939,-1.41,0.046,0.009,0,0,0,8);
    joint(chassis,"压索环",0,0,0,stay);
    const ferrule = new Form();
    ferrule.box(bronze,d*0.716,-0.044,-1.394,0.094,0.102,0.117);
    pin(ferrule,edge,d*0.716,-0.042,-1.455,0.019);
    joint(crown,"后檐扣",0,0,0,ferrule);
    function end(lower) {
      const strand = new Form();
      strand.rod(cord,0,0.5,0,0.021,1,0.021);
      strand.rod(pitch,0,0.921,0,0.032,0.086,0.032);
      strand.rod(bronze,0,0.927,0,0.036,0.022,0.036);
      for (const i of sides) {
        const n=lower ? 0.041 : 0.067;
        strand.sweep(i>0 ? cord : 0xe6be88,[
          [0,0.947,0,0.006],[i*0.009,0.983,0.006,0.005],
          [i*0.019,1+n*i,0.016,0.001],
        ],4);
      }
      return joint(parent,"断尾索",0,0,0,strand);
    }
    const lower=end(true), upper=end(false), dir=V(), up=V(0,1);
    function lead(node, vector, span) {
      node.scale.y=span;
      node.quaternion.setFromUnitVectors(up,vector.normalize());
    }
    return (t, pace, dead) => {
      lower.position.set(d*0.443,0.948,-1.41).applyQuaternion(chassis.quaternion);
      upper.position.set(d*0.716,crown.position.y-0.042,-1.394);
      const span=dir.subVectors(upper.position,lower.position).length();
      const cut = bay.tear;
      if (!cut) {
        lead(lower,dir,span*0.324);
        lead(upper,dir.negate(),span*0.676);
      } else {
        // The lower end flicks inwards and the heavy upper weight
        // briefly swings clear of the board that tore its lashing.
        const elapsed=max(0,t-bay.broke);
        const release=clamp(elapsed/0.247);
        const scatter = 0.524*exp(-5.343*elapsed)*sin(20.348*elapsed);
        const u=sin(9.14*t+d) * (0.027+0.056*pace);
        const a=mix(0.262,-2.671+scatter+u,release);
        lead(lower,dir.set(d*sin(a),cos(a),0.016-0.139*release),0.342);
        const b=mix(0.276,0.074+u+0.194*dead+scatter,cut);
        lead(upper,dir.set(-d*sin(b),-cos(b),-0.016-0.036*cut),0.714);
      }
    };
  }

  // Once the rear bays fracture, a new attack cannot reset them.
  // Track release times on the local rig so a pause halts every part.
  function fracture(roof, e, t, fall) {
    if (!(e.max>0) && !fall) return;
    const clock = t+1.68*fall;
    const remaining = fall ? 0 : e.hp/e.max;
    for (const member of roof) {
      const {d}=member;
      if (remaining>(d<0?2:1)/3) {
        member.broke=Infinity;
        member.tear=0;
        continue;
      }
      // Entering a late clip of a damaged engine must immediately show
      // the correct state. At a live break the rear panel hangs on the
      // outer bolt and the broken board bounces against it twice.
      if (member.broke==null) member.broke=clock-1;
      if (member.broke===Infinity) member.broke=t + (d>0&&fall ? 0.064 : 0);
      const elapsed=max(0, clock-member.broke);
      const duration=d<0?0.249:0.217, u=clamp(elapsed/duration);
      const rebound=elapsed-duration;
      member.tear=u<1 ? u*u*(1.317-0.317*u) :
        1-0.134*abs(sin(rebound*21))*exp(-7.1*rebound);
    }
  }

  function create(level = 0, studio = false) {
    const k = tier[level] ? level : 0, q = tier[k];
    const actor = new T.Group(), rig = actor.userData;
    actor.name = "铁角冲车";
    rig.champion = true;
    const chassis = undercarriage(actor, q);
    const wheelsOn = wheels(actor, q);
    const crown = joint(actor, "楣架", 0, fulcrum);
    const { log, eyes } = ram(actor, q, k);
    const { knees, pendulums } = frame(actor, crown, q, k);
    const { spine, roof, cloth, hot, cold } = canopy(crown, q, k);
    const tell = beacon(crown, q);
    const rear = ratchet(chassis, q);
    const stays = roof.map(bay=>stay(actor, bay.d, crown, chassis, bay));
    const drive = sides.map(d => windlass(actor, d, q, k));
    rig.ram = { log, eyes, crown, knees, pendulums, wheels: wheelsOn, roof };
    const bake = Art.articulate(actor, studio, {
      local: true, rigid: true, bounds: new T.Sphere(V(0,1.17,0.19),3.129),
    });
    rig.covering = (spot, face) => cover(rig, spot, face);
    // Stationary contact pools; a detached wheel takes its own shadow.
    function pool(w, h, opacity, x, z) {
      if (studio) return null;
      const node = Art.shadow(w, h, opacity);
      node.raycast = () => {};
      node.position.set(x, 0.02, z);
      actor.add(node);
      return node;
    }
    pool(2.417, 3.502, 0.814, 0, -0.006);
    const lose = pool(0.693, 0.941, 0.716, -track, axles[1]);
    // Keep the exact striking pose and spoke angle at the first fracture.
    // Old death records intentionally clear e.walk before the first pose.
    let prior = null;
    const runner = V();
    rig.pose = (e = {}, time = 0) => {
      const p = e.plunderState;
      const t = p?.clock ?? time, pace = p?.pace || 0;
      const fall = clamp(e.fall || 0);
      const dead = ease((fall - 0.031) / 0.222);
      const breaking = ease((fall - 0.126) / 0.288);
      const broken = ease((fall - 0.387) / 0.271);
      const turn = e.angle || 0;
      const dying = fall > 0 || e.hp <= 0;
      const walk = dying && prior ? prior.walk : e.walk || 0;
      const travel = dying && prior ? prior.s : stroke(e);
      if (!dying) {
        prior ??= { walk: 0, s: 0 };
        prior.walk = walk;
        prior.s = travel;
      }
      actor.position.set(e.x || 0, 0, e.z || 0);
      actor.rotation.y = turn;
      const m = Art.motion.sample(actor, e, 3.224);
      if (!e.reaction && e.flash > 0 && !fall)
        rig.lightPulse = min(0.382, 1.95 * e.flash);
      const u = p?.duration > 0 ? clamp(p.age / p.duration) : 0;
      const strike = p?.phase === "strike", rush = p?.action === "rush";
      // A swept impact may reverse the beam before the end of its
      // throw. Keep the aperture hot for the first beat of recoil.
      const recoil = p?.phase === "recover" && p.duration>0.4 &&
        (rush || abs((p.caught ?? 0.127) - 0.127) > 0.0001);
      const hit = recoil ? u * 1.73 : strike && !rush ? u - 0.58 : -1;
      const jar = hit < 0 ? 0 : sin(28.3 * hit) * exp(-9.3 * hit);
      const pull = p?.phase === "wind" ? ease(u / 0.778) :
        strike ? (rush ? 1 : 1 - ease((u - 0.61) * 3.5)) :
        recoil ? 1 - ease(p.age/0.179) :
        p?.phase === "open" ? 1 - ease((u - 0.533) / 0.467) : 0;
      const exposed = p?.phase === "open" ? pull : 0;
      const tripped = p?.snag && exposed ? exp(-u*8) * sin(29.34*u) : 0;
      const shake = (pace * 0.016 * sin(walk * 17.63) + 0.103 * jar + 0.113 * tripped) * (1 - dead);
      const sway = m.side * 0.043 + 0.021 * clamp(p?.turn || 0, -1, 1);
      chassis.rotation.z = -0.009 * m.side;
      chassis.rotation.x = 0.006 * m.along + 0.009 * jar + 0.047 * tripped;
      // Opposing strokes turn the wheels different distances. Track
      // is an integer multiple of radius, so wrapping yaw by 2π leaves
      // the same readout and the same spoke in contact with the ground.
      for (const { wheel, d, z } of wheelsOn) {
        const lost = d < 0 && z > 0;
        const roll = lost ? ease((fall - 0.081) / 0.583) : 0;
        const tilt = roll * pi/2;
        const hop = 0.128 * sin(pi * ease((fall - 0.122) / 0.275)) +
          0.041 * sin(pi * ease((fall - 0.399) / 0.16));
        // As the wheel tips, first the tyre, then a keeper on the
        // felly and finally the cap on the axle support its weight.
        const c=cos(tilt), s=sin(tilt);
        const rest = max(tyre*c+0.0695*s, 0.381*c+0.082*s, 0.132*c+0.107*s,
          0.096*c+0.116*s, 0.03*c+0.1324*s);
        const x = d * (track + 0.506 * roll), axle = z + 0.31 * roll;
        wheel.position.set(x, rest + (lost ? hop : 0), axle);
        wheel.rotation.set((walk - d * track * turn) / tyre + 1.031 * roll, 0, tilt, "ZXY");
        if (lost && lose) lose.position.set(x, 0.02, axle);
      }

      // A released head falls first. The stays recoil, then the broken
      // lintel settles onto the chassis and the two roof leaves part.
      const s = mix(travel, 0.092, dead);
      const thud = 0.077 * sin(pi * ease((fall - 0.253) / 0.162)) +
        0.021 * sin(pi * ease((fall - 0.415) / 0.094));
      log.position.set(0, mix(height(s), 0.754, dead) + thud, s);
      log.rotation.x = dead * 0.23 - 0.437 * thud;
      const heat = max(0,pull-exposed) * (1-dead);
      eyes.scale.y = max(0.002, (0.792 + 0.155*sin(5.69*t) + 0.692*heat) * (1-dead) * (1-0.94*exposed));
      eyes.scale.x = eyes.scale.z = 1;
      const buckle = 0.985 * breaking - 0.092 * sin(pi * ease((fall - 0.414) / 0.207));
      const bend = leg * sin(buckle), drop = leg * cos(buckle);
      crown.position.y = legBase + 2 * drop;
      for (const { low, high, z } of knees) {
        const sign = z < 0 ? -1 : 1;
        low.rotation.x = sign * buckle;
        high.position.set(low.position.x, legBase + drop, z + sign * bend);
        high.rotation.x = -sign * buckle;
      }
      for (const { node, z } of pendulums) {
        const sign = z < 0 ? -1 : 1;
        node.rotation.x = -asin(s / span) + dead * (0.353 * sign +
          0.524 * sin(fall*27.134) * (1 - broken));
      }
      for (let i = 0; i < 2; i++) {
        runner.set(sides[i] * 0.351, 0, tow).applyQuaternion(log.quaternion).add(log.position);
        drive[i](line(runner.y, runner.z), runner, strike ? 1 : 0, broken);
      }
      fracture(roof,e,t,fall);
      for (const { d, leaf, rake, aftLeaf, tear } of roof) {
        const snap = ease((fall - (d > 0 ? 0.09 : 0.158)) / 0.581);
        const rebound = (1 - snap) * sin(snap * 9.78);
        leaf.rotation.z = -d * (rake + 0.119 * pull + 3.461 * snap
          + 0.293 * rebound + shake) + (1 - broken) * sway;
        const stop = 1.323 + d*0.061 + 0.022*sin(15.3*t)*pace;
        aftLeaf.rotation.z = mix(d*stop-leaf.rotation.z, d*0.533, snap) * tear;
      }
      rear(walk,roof,exposed,tripped,dead);
      for(const line of stays)line(t+1.68*fall,pace,dead);
      spine.rotation.x = shake * 0.81 + m.along * 0.026 - 0.199 * dead;
      spine.position.y = -0.194 * dead;
      // Withdraw luminous tips fully into the ridge. A fractured
      // lintel can be seen from below when both leaves fold back.
      const coldTravel = exposed * (1-dead);
      hot.position.y = 0.289 + heat * 0.13;
      cold.position.y = 0.269 + coldTravel * 0.145;
      hot.scale.x = hot.scale.y = max(0.002,ease(heat / 0.316));
      cold.scale.x = cold.scale.y = max(0.002,ease(coldTravel / 0.316));
      for (const { d, z, node } of cloth) {
        const torn = z<-.786 ? roof[d<0?0:1].tear : 0;
        node.rotation.x = (0.146*pace + 0.034) * sin(t*7.931 + 1.04*d + 3.97*z) + 0.576 * jar
          + (z < -1.1 ? -0.411 : 0.313)*torn;
        node.rotation.z = d * (0.095 + 0.137*pull + 0.063*sin(5.671*t + 8*z) + 0.312*broken + 0.062*torn) + sway;
      }
      tell(pull, max(dead,exposed), t, jar * (1-dead));
      bake();
    };
    rig.pose();
    return actor;
  }
  return { create, point };
})();
