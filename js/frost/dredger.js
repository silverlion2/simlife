"use strict";
// The diver hauls a grapple off his forearm winch. The payout, visible
// links and leading barb use the same clipped segment as the live attack.
Art.dredger = (() => {
  const { T, Form, tau, pi, alloy, chased, lit, hide, verdigris } = Art;
  const { mount, leaf } = Art.craft;
  const { sin, cos } = Math;
  const D = Art.deepfolk;
  const {
    sides,
    cap,
    smooth,
    chain,
    buckle,
    cable,
    rivets,
    bezel,
    bronze,
    gold,
    pale,
    cyan,
    iron,
    silver,
    dark,
    belt,
    black,
  } = D;
  const suit = hide(0x354042),
    seam = hide(0x1b272b),
    navy = chased(0x234553),
    oxide = verdigris(0x245651),
    clay = alloy(0xc57c44);
  function hose(f, fx, fy, fz, dx, dy, dz, d) {
    const path = [];
    for (let j = 0; j < 17; j++) {
      const k = j / 16;
      const bend = sin(pi * k);
      path.push([
        fx + (dx - fx) * k + d * 0.095 * bend,
        fy + (dy - fy) * k + 0.183 * bend,
        fz + (dz - fz) * k - 0.064 * bend,
        j % 2 ? 0.054 : 0.044,
      ]);
    }
    f.sweep(dark, path, 8);
    for (let i = 1; i < 16; i += 3) {
      const a = path[i].slice(0, 3),
        b = path[i + 1].slice(0, 3);
      f.beam(i === 1 || i === 13 ? clay : iron, a, b, 0.115, 0.115, true);
    }
  }
  // An eight-leaf iris sits between the deadlight and its impact cage.
  // Each shutter is pinned at the rim. Small depth offsets let adjacent
  // leaves slide behind one another without shimmering in a close view.
  function shutter(head) {
    const blades = [];
    const r = 0.129;
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      const f = new Form();
      const p = (x, y, z = 0) => [x - r, y, z];
      const seat = p(0.138, 0.013),
        heel = p(0.093, 0.043);
      const edge = p(0.011, 0.026),
        tooth = p(-0.019, -0.029);
      f.face(i % 2 ? navy : iron, [seat, heel, edge, tooth], undefined, [0.43, 0.71, 1, 0.66]);
      f.face(oxide, [seat, tooth, p(0.069, -0.051)], undefined, [0.33, 0.7, 0.56]);
      f.face(i % 2 ? clay : bronze, [
        p(0.011, 0.026, 0.0004),
        p(0.017, 0.025, 0.0004),
        p(-0.012, -0.027, 0.0004),
        p(-0.019, -0.029, 0.0004),
      ]);
      const panel = mount(head, f, r * cos(a), 0.019 + r * sin(a), 0.481 + i * 0.0015);
      blades.push(panel);
    }
    return (u, power, t) => {
      // In the closed position each tip crosses the optical axis. A spent
      // or stunned diver cannot leave a bright, false aiming cue.
      const load = u.fall || u.hp <= 0 ? 0 : 1 - smooth((u.stun || 0) * 5);
      const heat = load * (0.449 + 0.485 * power + 0.029 * sin(4.11 * t));
      for (let i = 0; i < blades.length; i++) blades[i].rotation.z = (i * pi) / 4 + heat;
    };
  }
  function helmet(gem) {
    const f = new Form();
    // Heavy spun copper, a skirt, face nut and the inner luminous iris.
    f.turn(
      oxide,
      0,
      0,
      0.026,
      [
        [-0.264, 0],
        [-0.263, 0.31],
        [-0.232, 0.338],
        [-0.192, 0.324],
        [-0.121, 0.303],
        [0.039, 0.336],
        [0.148, 0.31],
        [0.239, 0.235],
        [0.292, 0.112],
        [0.299, 0],
      ],
      1.028,
      22,
    );
    for (const [y, r, metal] of [
      [-0.231, 0.331, gold],
      [-0.167, 0.324, bronze],
      [0.133, 0.313, clay],
    ]) {
      f.hoop(metal, 0, y, 0.026, r, 0.018, pi / 2, 0, 0, 28);
    }
    rivets(f, -0.195, 0.334, 0.026, 18, 1, pale, 0.033);
    const center = lit(gem);
    f.rod(black, 0, 0.013, 0.309, 0.503, 0.151, 0.532, pi / 2);
    bezel(f, 0, 0.019, 0.396, 0.233, clay, navy, 12);
    f.orb(black, 0, 0.02, 0.43, 0.371, 0.364, 0.064);
    f.rod(center, 0, 0.019, 0.467, 0.194, 0.019, 0.194, pi / 2);
    f.hoop(bronze, 0, 0.019, 0.497, 0.139, 0.022, 0, 0, 0, 22);
    f.hoop(gold, 0, 0.019, 0.503, 0.118, 0.006, 0, 0, 0, 22);
    for (let j = -3; j <= 3; j += 2) {
      const half = Math.sqrt(0.0361 - (j * 0.039) ** 2);
      f.box(black, j * 0.039, 0.019, 0.512, 0.021, 2 * half, 0.029);
      f.box(bronze, j * 0.039 - 0.004, 0.019, 0.53, 0.008, 2 * half, 0.007);
    }
    for (const d of sides) f.box(iron, 0, 0.018 + d * 0.074, 0.51, 0.345, 0.016, 0.021);
    f.hoop(black, 0, 0.018, 0.514, 0.191, 0.023, 0, 0, 0, 24);
    f.hoop(gold, 0, 0.018, 0.532, 0.203, 0.008, 0, 0, 0, 30);
    f.glow(0, 0.028, 0.554, gem, 0.47, 0.313);
    // Crown rails follow the curved tank. The rear tap is offset from
    // the face joint, leaving room for the two concertina hoses.
    for (const d of sides) {
      cable(
        f,
        clay,
        [
          [d * 0.159, 0.195, 0.263],
          [d * 0.159, 0.286, 0.183],
          [d * 0.154, 0.327, 0.016],
          [d * 0.142, 0.275, -0.144],
          [d * 0.151, 0.148, -0.266],
          [d * 0.148, -0.033, -0.283],
        ],
        0.023,
      );
      f.rod(bronze, d * 0.323, 0.019, 0.018, 0.243, 0.091, 0.26, 0, 0, pi / 2);
      f.rod(black, d * 0.38, 0.019, 0.018, 0.168, 0.055, 0.173, 0, 0, pi / 2);
      f.hoop(gold, d * 0.413, 0.019, 0.018, 0.102, 0.016, 0, pi / 2, 0, 14);
      f.rod(center, d * 0.417, 0.019, 0.018, 0.113, 0.026, 0.107, 0, 0, pi / 2);
      for (const j of [-1, 0, 1]) f.box(iron, d * 0.431, 0.02 + j * 0.037, 0.018, 0.032, 0.016, 0.121);
      f.rod(bronze, d * 0.216, -0.075, -0.22, 0.124, 0.124, 0.124, pi / 2, 0.691 * d);
    }
    f.rod(black, 0, 0.299, 0.026, 0.215, 0.057, 0.177);
    f.rod(clay, 0, 0.336, 0.026, 0.116, 0.072, 0.13);
    f.hoop(gold, 0, 0.376, 0.031, 0.087, 0.014, 0, 0, 0, 15);
    return f;
  }
  function hull(gem) {
    const f = new Form();
    f.turn(
      suit,
      0,
      0,
      0,
      [
        [0.87, 0],
        [0.921, 0.237],
        [1.013, 0.324],
        [1.11, 0.315],
        [1.191, 0.29],
        [1.381, 0.362],
        [1.482, 0.41],
        [1.633, 0.456],
        [1.72, 0.379],
        [1.801, 0.189],
        [1.831, 0],
      ],
      0.794,
      18,
    );
    f.turn(
      navy,
      0,
      0,
      0,
      [
        [1.227, 0.288],
        [1.348, 0.371],
        [1.493, 0.416],
        [1.653, 0.44],
        [1.719, 0.376],
        [1.81, 0.212],
      ],
      0.838,
      20,
    );
    f.rod(bronze, 0, 1.799, 0, 0.804, 0.104, 0.721);
    f.hoop(gold, 0, 1.79, 0, 0.4, 0.024, pi / 2, 0, 0, 32);
    f.rod(black, 0, 1.838, 0, 0.68, 0.071, 0.703);
    rivets(f, 1.781, 0.402, 0, 16, 0.955, pale, 0.043);
    for (const d of sides) {
      cable(
        f,
        belt,
        [
          [d * 0.216, 1.107, 0.213],
          [d * 0.271, 1.374, 0.241],
          [d * 0.294, 1.64, 0.27],
          [d * 0.274, 1.757, 0.12],
          [d * 0.281, 1.738, -0.139],
          [d * 0.241, 1.54, -0.289],
        ],
        0.062,
        8,
      );
      for (const j of [0, 1, 2]) {
        f.box(
          j === 1 ? gold : bronze,
          d * (0.246 + j * 0.023),
          1.316 + j * 0.182,
          0.301,
          0.137,
          0.032,
          0.041,
          0.026,
          0,
          d * -0.134,
        );
        f.rock(pale, d * (0.256 + j * 0.02), 1.248 + j * 0.173, 0.311, 0.031, 0.031, 0.03);
      }
      // Air cylinders, check valves and harness.
      const x = d * 0.201,
        z = -0.366;
      f.turn(
        cyan,
        x,
        1.456,
        z,
        [
          [-0.41, 0.108],
          [-0.351, 0.162],
          [0.321, 0.162],
          [0.413, 0.09],
          [0.415, 0.028],
        ],
        1,
        12,
      );
      for (const y of [1.152, 1.386, 1.691, 1.769])
        f.rod(y === 1.691 ? black : bronze, x, y, z, 0.354, 0.062, 0.361);
      f.rod(iron, x, 1.863, z, 0.102, 0.144, 0.109);
      f.rod(pale, x, 1.938, z, 0.146, 0.04, 0.132);
      hose(f, d * 0.316, 1.794, -0.177, x, 1.932, z, d);
      f.box(black, d * 0.18, 1.38, -0.513, 0.286, 0.189, 0.078);
      f.box(bronze, d * 0.18, 1.393, -0.561, 0.216, 0.13, 0.042);
      for (let j = 0; j < 4; j++) f.box(iron, d * 0.18, 1.351 + j * 0.028, -0.592, 0.173, 0.017, 0.027);
      // Free end of the waist harness and a small tool satchel.
      f.box(belt, d * 0.361, 1.064, 0.053, 0.168, 0.252, 0.317, 0, 0, -d * 0.119);
      f.box(hide(0x894529), d * 0.421, 1.109, 0.056, 0.071, 0.146, 0.344);
      f.rock(gold, d * 0.464, 1.073, 0.053, 0.043, 0.058, 0.054);
    }
    f.turn(
      belt,
      0,
      0,
      0,
      [
        [1.003, 0.355],
        [1.189, 0.337],
      ],
      0.842,
      16,
    );
    for (const y of [1.021, 1.174])
      f.turn(
        bronze,
        0,
        y,
        0,
        [
          [-0.016, 0.352],
          [0.016, 0.357],
        ],
        0.866,
        18,
      );
    buckle(f, 0, 1.093, 0.29, 0.211, 0.131);
    bezel(f, -0.129, 1.64, 0.305, 0.077, gold, pale, 0);
    f.box(black, -0.138, 1.66, 0.335, 0.014, 0.069, 0.019, 0, 0, 0.647);
    for (const d of sides)
      chain(f, [d * 0.323, 1.18, 0.162], [d * 0.066, 1.077, 0.334], 0.009, bronze, 0.072, 0.125);
    return f;
  }
  function boot(d) {
    const f = new Form(),
      shin = new Form(),
      foot = new Form();
    f.turn(
      suit,
      0,
      0,
      0,
      [
        [-0.461, 0.131],
        [-0.38, 0.17],
        [-0.309, 0.148],
        [-0.211, 0.176],
        [-0.05, 0.19],
        [0, 0.147],
      ],
      0.901,
      14,
    );
    for (let j = 0; j < 4; j++)
      f.rod(j === 2 ? belt : seam, 0, -0.109 - j * 0.077, 0, 0.365 - j * 0.018, 0.038, 0.346 - j * 0.009);
    f.box(belt, d * 0.116, -0.187, 0.116, 0.14, 0.159, 0.08, 0, d * 0.277);
    buckle(f, d * 0.116, -0.166, 0.153, 0.109, 0.082);
    shin.turn(
      suit,
      0,
      0,
      0,
      [
        [-0.442, 0.093],
        [-0.332, 0.141],
        [-0.159, 0.158],
        [-0.064, 0.136],
        [0.031, 0.138],
      ],
      1,
      12,
    );
    shin.orb(oxide, 0, -0.083, 0.084, 0.304, 0.367, 0.259);
    // Rolled kneecaps, rear straps and a bronze clasp at each hinge.
    shin.hoop(bronze, 0, -0.06, 0.164, 0.116, 0.019, -0.123, 0, 0, 18);
    shin.orb(iron, 0, -0.058, 0.176, 0.218, 0.219, 0.113);
    for (const j of [-1, 0, 1]) shin.box(clay, 0, -0.057 + j * 0.039, 0.231, j ? 0.105 : 0.153, 0.018, 0.017);
    for (const side of sides) {
      shin.rod(bronze, side * 0.147, -0.061, 0.072, 0.136, 0.051, 0.141, 0, 0, pi / 2);
      shin.rod(pale, side * 0.177, -0.061, 0.072, 0.066, 0.023, 0.068, 0, 0, pi / 2);
    }
    shin.sweep(
      belt,
      [
        [-0.139, -0.13, 0.041, 0.03],
        [-0.157, -0.129, -0.099, 0.03],
        [0, -0.126, -0.161, 0.028],
        [0.15, -0.135, -0.099, 0.03],
        [0.139, -0.132, 0.041, 0.03],
      ],
      6,
    );
    for (const d of sides)
      shin.beam(bronze, [d * 0.115, -0.081, 0.089], [d * 0.078, -0.379, 0.136], 0.046, 0.045);
    for (const y of [-0.346, -0.246]) shin.rod(iron, 0, y, 0, 0.31, 0.057, 0.326);
    foot.turn(
      belt,
      0,
      0,
      0.067,
      [
        [-0.107, 0.139],
        [-0.021, 0.152],
        [0.045, 0.143],
        [0.123, 0.098],
      ],
      1.49,
      14,
    );
    foot.turn(
      iron,
      0,
      0,
      0.074,
      [
        [-0.139, 0],
        [-0.138, 0.152],
        [-0.082, 0.162],
        [-0.069, 0.155],
      ],
      1.858,
      14,
    );
    foot.orb(bronze, 0, -0.032, 0.211, 0.302, 0.141, 0.292);
    for (const j of [0, 1, 2])
      foot.box(iron, 0, -0.001 - j * 0.013, 0.281 + j * 0.027, 0.229 - j * 0.031, 0.022, 0.034, 0.42);
    foot.rod(black, 0, 0.046, 0, 0.301, 0.075, 0.321);
    for (const d of sides) foot.box(gold, d * 0.096, -0.059, 0.328, 0.029, 0.063, 0.042);
    return D.leg(d, f, shin, foot, 0.19);
  }
  function sleeve(d) {
    const f = new Form(),
      fore = new Form(),
      w = new Form();
    f.turn(
      suit,
      0,
      0,
      0,
      [
        [-0.44, 0.117],
        [-0.36, 0.135],
        [-0.188, 0.164],
        [0.013, 0.182],
        [0.112, 0.134],
        [0.117, 0],
      ],
      1,
      14,
    );
    f.turn(
      oxide,
      0,
      0,
      0,
      [
        [-0.139, 0.246],
        [-0.095, 0.25],
        [0.042, 0.233],
        [0.139, 0.187],
        [0.178, 0.064],
        [0.184, 0],
      ],
      0.931,
      16,
    );
    f.hoop(gold, 0, -0.117, 0, 0.242, 0.023, pi / 2, 0, 0, 18);
    f.hoop(bronze, 0, 0.057, 0, 0.231, 0.019, pi / 2, 0, 0, 18);
    rivets(f, 0.013, 0.244, 0, 12, 1, pale, 0.036);
    for (let j = 0; j < 4; j++) f.rod(j === 1 ? bronze : seam, 0, -0.18 - 0.056 * j, 0, 0.316, 0.043, 0.312);
    f.rod(bronze, d * 0.162, -0.24, 0, 0.181, 0.071, 0.127, 0, 0, pi / 2);
    fore.rock(seam, 0, 0, 0, 0.276, 0.231, 0.246);
    fore.turn(
      navy,
      0,
      0,
      0,
      [
        [-0.349, 0.11],
        [-0.319, 0.128],
        [-0.112, 0.149],
        [-0.063, 0.161],
        [0, 0.116],
      ],
      1.12,
      14,
    );
    for (let j = 0; j < 4; j++)
      fore.rod(j === 1 ? gold : bronze, 0, -0.09 - 0.082 * j, 0, 0.339 - j * 0.017, 0.033, 0.336 - j * 0.018);
    const glove = new Form();
    D.grip(glove, d, iron);
    if (d < 0) {
      // Palm-mounted winch. Cable leaves the fairlead between the forks.
      for (const s of sides) {
        w.box(iron, s * 0.082, 0.037, 0.137, 0.038, 0.122, 0.249, -0.176);
        w.box(bronze, s * 0.089, 0.06, 0.241, 0.059, 0.152, 0.061);
      }
      w.rod(black, 0, 0.025, 0.213, 0.088, 0.219, 0.098, pi / 2);
      w.rod(gold, 0, 0.025, 0.314, 0.129, 0.066, 0.117, pi / 2);
      w.box(belt, 0, 0.038, 0.006, 0.083, 0.363, 0.088, -0.194);
      w.rod(bronze, 0, -0.141, -0.029, 0.139, 0.066, 0.12);
      const x = -0.168,
        y = -0.211;
      fore.rod(iron, x, y, -0.047, 0.282, 0.311, 0.29, 0, 0, pi / 2);
      for (const j of [-1, 1]) fore.rod(bronze, x + j * 0.073, y, -0.047, 0.325, 0.037, 0.347, 0, 0, pi / 2);
      for (let i = 0; i < 5; i++)
        fore.hoop(i % 2 ? dark : clay, x - 0.051 + i * 0.026, y, -0.047, 0.144, 0.017, 0, pi / 2, 0, 18);
      fore.rod(gold, x - 0.156, y, -0.047, 0.089, 0.051, 0.087, 0, 0, pi / 2);
    } else {
      // Short pry blade on the free wrist for a point-blank attack.
      for (const z of [-0.038, 0.062]) {
        w.sweep(
          iron,
          [
            [0.011, -0.073, z, 0.033],
            [0.047, -0.19, z, 0.058],
            [0.054, -0.404, z + 0.068, 0.043],
            [0.052, -0.51, z + 0.231, 0.002],
          ],
          6,
        );
        w.beam(silver, [0.054, -0.241, z + 0.028], [0.056, -0.475, z + 0.143], 0.028);
      }
    }
    const a = D.arm(d, f, fore, w, 0.455, 1.619, d > 0);
    a.fist = mount(a.lower, glove, 0, -0.426, 0);
    return a;
  }
  function prong() {
    const f = new Form();
    f.rod(iron, 0, 0, 0.108, 0.094, 0.266, 0.095, pi / 2);
    f.rod(bronze, 0, 0, 0.213, 0.159, 0.061, 0.129, pi / 2);
    f.rock(pale, 0, 0, 0.275, 0.104, 0.109, 0.205);
    for (let k = 0; k < 3; k++) {
      const a = (k * tau) / 3;
      const p = (r, z) => [sin(a) * r, cos(a) * r, z];
      f.sweep(
        cyan,
        [
          [...p(0, 0.234), 0.039],
          [...p(0.123, 0.279), 0.056],
          [...p(0.197, 0.175), 0.047],
          [...p(0.206, 0.098), 0.029],
          [...p(0.151, -0.113), 0.005],
        ],
        7,
      );
      leaf(f, silver, pale, p(0.198, 0.166), p(0.103, -0.156), 0.037, clay);
    }
    return f;
  }
  // Link count follows paid-out length. Adjacent oval links alternate
  // through a quarter turn, with a catenary-like sag on unloaded return.
  function spool(actor) {
    const M = 96;
    const geo = new T.TorusGeometry(0.032, 0.0098, 5, 12);
    const mat = new T.MeshPhongMaterial({
      color: 0xa36537,
      specular: 0xffc481,
      shininess: 41,
      side: T.DoubleSide,
    });
    const links = new T.InstancedMesh(geo, mat, M);
    links.frustumCulled = false;
    links.visible = false;
    actor.add(links);
    const p = new T.Object3D(),
      prev = new T.Vector3(),
      v = new T.Vector3(),
      zaxis = new T.Vector3(0, 1, 0),
      ab = new T.Vector3();
    return (a, b, sag) => {
      const d = a.distanceTo(b);
      links.visible = d > 0.069;
      if (!links.visible) return;
      links.count = Math.min(M, Math.ceil(d / 0.094));
      prev.copy(a);
      for (let i = 1; i <= links.count; i++) {
        const part = i / links.count;
        v.lerpVectors(a, b, part);
        v.y -= 4 * part * (1 - part) * sag;
        p.position.lerpVectors(prev, v, 0.5);
        const span = ab.subVectors(v, prev).length();
        p.quaternion.setFromUnitVectors(zaxis, ab.normalize());
        p.rotateY((i % 2) * pi * 0.5 + 0.307);
        p.scale.set(1, span * 20.58, 1);
        p.updateMatrix();
        links.setMatrixAt(i - 1, p.matrix);
        prev.copy(v);
      }
      links.instanceMatrix.needsUpdate = true;
    };
  }
  function tether(r, hilt) {
    const { actor, scale } = r;
    const hook = mount(hilt, prong(), 0, 0.025, 0.354);
    const feed = spool(actor);
    const inv = new T.Matrix4(),
      toWorld = new T.Matrix4(),
      mountFrame = new T.Matrix4();
    const start = new T.Vector3(),
      end = new T.Vector3(),
      direction = new T.Vector3(),
      fixed = new T.Vector3(),
      unitZ = new T.Vector3(0, 0, 1);
    const grip = new T.Quaternion(),
      right = new T.Quaternion();
    actor.userData.grapple = hook;
    hilt.userData.detach = () => {
      hook.position.set(0, 0.025, 0.354);
      hook.rotation.set(0, 0, 0);
      feed(start, start, 0);
    };
    return (u, cmd, motion) => {
      if (cmd.id !== 0 && u.last?.id === 0 && u.recover > 0 && !u.fall)
        cmd = {
          id: 0,
          age: 1,
          order: u.last,
          release: true,
          recover: cap(1 - u.recover / (u.kind === 2 ? 0.63 : 0.417)),
        };
      const { age, order, release, recover } = cmd;
      const phase = cmd.id === 0;
      const cast = phase ? smooth((age - 0.404) / 0.559) * (1 - smooth((recover - 0.41) / 0.526)) : 0;
      const tension = phase
        ? release
          ? 1 - smooth((recover - 0.267) / 0.697)
          : smooth((age - 0.803) / 0.197)
        : 0;
      hilt.rotation.set(0.771 + 0.063 * sin(motion.t * 2.48), -0.114, -0.068);
      hilt.parent.updateWorldMatrix(true, false);
      actor.getWorldQuaternion(grip);
      hilt.parent.getWorldQuaternion(right);
      right.invert().multiply(grip);
      hilt.quaternion.slerp(right, cast);
      hilt.updateMatrixWorld(true);
      hook.position.set(0, 0.025, 0.354);
      hook.rotation.set(0, 0, 0);
      if (!phase || u.fall || hilt.scale.x < 0.1) {
        feed(start, start, 0);
        return;
      }
      const mark = order.marks[0];
      inv.copy(actor.matrixWorld).invert();
      mountFrame.multiplyMatrices(inv, hilt.matrixWorld);
      start.copy(hook.position).applyMatrix4(mountFrame);
      // The reach is clipped at the first obstruction by the simulation.
      // A valid catch tracks the moving chest until the tug completes.
      const h = motion.game?.h;
      const catchable = h && FrostHollows.covers(mark, h);
      const grab = release && order.caught && h;
      const max = mark.length;
      const stop = release && order.intercept && !grab ? order.intercept : null;
      if (stop || grab || (catchable && !release)) {
        const at = stop || h;
        fixed.set(at.x, stop?.covered ? 1.334 : 1.143, at.z).applyMatrix4(inv);
        const projected = grab ? fixed.z - 0.169 : fixed.z;
        fixed.z = cap(projected, 0.71, max / scale);
        fixed.x = cap(fixed.x, -mark.r / scale, mark.r / scale);
      } else fixed.set(0, 1.129 / scale, max / scale);
      const extend = release
        ? grab
          ? 1 - smooth((recover - 0.599) / 0.397)
          : 1 - smooth((recover - 0.026) / 0.893)
        : smooth((age - 0.774) / 0.226);
      end.lerpVectors(start, fixed, extend);
      end.y += sin(extend * pi) * (stop?.covered ? 0.439 : release ? -0.086 : 0.214);
      const sag = (1 - tension) * Math.min(0.571, 0.164 * start.distanceTo(end)) + 0.021;
      feed(start, end, sag);
      toWorld.copy(mountFrame).invert();
      hook.position.copy(end).applyMatrix4(toWorld);
      if (extend > 0.001) {
        direction.subVectors(end, start);
        direction.y += sag * 2.569;
        direction.transformDirection(toWorld);
        hook.quaternion.setFromUnitVectors(unitZ, direction);
        hook.rotateZ(extend * 1.417);
      }
    };
  }
  function diver(studio = false, elite = 0) {
    const gem = D.dyes[elite];
    const parts = {
      torso: hull(gem),
      hat: helmet(gem),
      arms: sides.map(sleeve),
      legs: sides.map(boot),
      top: 2.079,
      front: 0.36,
      shoulder: 1.037,
      spine: 1.437,
      chest: 0.873,
      gem,
    };
    const rig = D.core(parts, studio, elite, 0.947);
    const { body, upper, head, arms } = rig;
    const [line, free] = arms;
    const cast = tether(rig, line.weapon);
    const aperture = shutter(head);
    function act(u, m) {
      const q = m.use;
      const prime = q.id === 0 ? q.prepare : 0;
      const throwArm = prime * smooth((q.age - 0.548) / 0.364);
      const brace = prime - throwArm;
      aperture(u, prime * (1 - q.recover * 0.74), m.t);
      const yank = q.release ? sin(pi * cap((q.recover - 0.296) * 1.419)) : 0;
      const shift = 0.186 * prime - 0.337 * throwArm + 0.187 * yank;
      body.position.z = -shift;
      upper.rotation.x += 0.014 - 0.086 * brace + 0.118 * throwArm - 0.17 * yank;
      upper.rotation.y += -0.696 * brace + 0.316 * throwArm - 0.422 * yank;
      upper.rotation.z += 0.1 * prime - 0.172 * throwArm;
      head.rotation.y += 0.619 * brace - 0.301 * throwArm;
      head.rotation.x += 0.055 * brace + 0.078 * throwArm;
      line.upper.rotation.x += 0.243 + 1.118 * brace - 1.744 * throwArm + 0.516 * yank;
      line.upper.rotation.z -= 0.166 + 0.414 * brace - 0.15 * throwArm;
      line.upper.rotation.y += 0.236 * brace - 0.247 * throwArm;
      line.lower.rotation.x += -0.247 - 0.694 * brace + 0.531 * throwArm - 0.54 * yank;
      free.upper.rotation.x -= 0.041 + 0.926 * brace - 0.327 * throwArm + 1.366 * m.smash;
      free.upper.rotation.z += 0.118 + 0.287 * prime;
      free.lower.rotation.x += -0.252 * brace + 0.091 * throwArm;
      free.weapon.rotation.set(-0.291, -0.063, 0.115);
      if (u.wind) {
        const ready = smooth((1 - u.wind.t / u.wind.max) * 1.4);
        line.upper.rotation.x += 1.21 * ready;
        line.upper.rotation.z += 0.481 * ready;
        free.upper.rotation.x -= 1.649 * ready;
        free.upper.rotation.z += 0.554 * ready;
      }
    }
    return D.bind(
      rig,
      act,
      (u, m) => {
        cast(u, m.use, m);
        for (const a of arms) a.fist.quaternion.copy(a.weapon.quaternion);
      },
      9.71,
    );
  }
  diver.tether = tether;
  return diver;
})();
