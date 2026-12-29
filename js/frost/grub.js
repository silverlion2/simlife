"use strict";
// Salt galleries, translucent seams, a forked tail. The spine, the
// mandibles and the knee poles all have independent phases on impact.
Art.grub = (() => {
  const { T, Form, pi, alloy, chased, lit, hide, horn } = Art;
  const { mount } = Art.craft;
  const { sin, cos, max } = Math;
  const D = Art.deepfolk;
  const { steer, spring, rebound } = Art.animalMotion;
  const { sides, cap, smooth, cable, black } = D;
  const shell = horn(0xb4a184),
    polish = horn(0xdbcaa6),
    root = horn(0x80604b),
    umber = horn(0x4d332d);
  const joint = hide(0x3c212c),
    flesh = hide(0x67333b),
    hard = alloy(0x213133),
    tarnish = chased(0x326055);
  const slit = hide(0x14131a);
  // Each osteoderm has a ridged keel, paired scallops, softer edges and
  // a receding lip that overlaps the next band. The gaps remain open.
  function band(i, w, h, len, gem, elite) {
    const f = new Form();
    const white = elite === 1 ? polish : shell;
    const c = lit(gem);
    f.orb(joint, 0, -0.044, 0.026, w * 1.93, h * 1.781, len * 2.74);
    f.orb(flesh, 0, -0.035, len * 0.557, w * 1.82, h * 1.56, len * 1.326);
    const ridge = (a, t) => {
      const k = 0.83 + 0.16 * sin(t * 2.301) + 0.062 * cos(a * 7);
      const y = cos(a) * h * k;
      const x = sin(a) * w * (k + 0.058);
      const z = (1 - 2 * t) * len - len * t * (0.47 * cos(4 * a) + 0.36 * cos(a));
      return [x, y, z];
    };
    const edges = [0, 0.138, 0.46, 0.848, 0.937, 1];
    const tones = [umber, root, white, polish, root];
    for (let a = -10; a < 10; a++) {
      const s = a * 0.172,
        m = s + 0.172;
      for (let j = 1; j < edges.length; j++) {
        const t = edges[j - 1],
          u = edges[j];
        f.face(tones[j - 1], [ridge(s, t), ridge(m, t), ridge(m, u), ridge(s, u)], undefined, [
          0.541 + 0.087 * sin(2 * a + i),
          0.581 + 0.11 * cos(a * 1.41 + i),
          0.918,
          0.861 + 0.097 * cos(a - i),
        ]);
      }
    }
    for (const d of sides) {
      for (const [k, m] of [
        [0.302, root],
        [0.865, umber],
        [1.427, root],
      ]) {
        const p = [0.239, 0.541, 0.748, 0.93].map((t) => ridge(k * d, t));
        cable(f, m, p, w * 0.032, 4);
      }
      const a = w * 0.768,
        b = h * 0.374;
      f.sweep(
        umber,
        [
          [d * a, b, 0.034, 0.114 * w],
          [d * w * 1.136, b + 0.128 * w, -0.126, 0.11 * w],
          [d * w * 1.219, b + 0.181 * w, -0.289, 0.007],
        ],
        6,
      );
      f.rock(hard, d * w * 0.949, h * 0.19, -0.018, w * 0.331, h * 0.557, len * 0.971);
      f.rock(c, d * w * 1.074, h * 0.197, -0.019, w * 0.122, h * 0.219, len * 0.512);
    }
    if (i < 5) {
      const r = i < 2 ? 0.081 : 0.062;
      f.sweep(
        i % 2 ? tarnish : root,
        [
          [0, h * 0.867, 0.041, r],
          [0, h + 0.074, -0.047, r * 0.761],
          [0, h + 0.127, -0.194, 0.023],
          [0, h + 0.131, -0.257, 0.001],
        ],
        7,
      );
      f.sweep(
        polish,
        [
          [0, h + 0.081, -0.065, r * 0.7],
          [0, h + 0.119, -0.178, 0.031],
          [0, h + 0.131, -0.26, 0.002],
        ],
        8,
      );
      for (const d of sides)
        f.sweep(
          c,
          [
            [d * 0.028, h + 0.056, -0.019, 0.008],
            [d * 0.017, h + 0.109, -0.115, 0.007],
            [0, h + 0.131, -0.206, 0.004],
          ],
          4,
        );
    }
    return f;
  }
  // Narrow ridges bleach where the mine-salt scours the shell. At the
  // roots it stays almost black. Run the growth bands around the actual
  // spines, so they follow a mandible as it turns instead of sliding.
  function grain(b, i) {
    const k = (i / 3) * 2;
    const t = b.uv[k + 1];
    b.uv[k] += 0.056 * sin(t * 9);
    b.uv[k + 1] = t * 2.431 + 0.117 * b.n[i] + 0.103 * b.n[i + 2];
    return t;
  }
  function brow(f, start, d) {
    const b = f.parts.get(shell.material);
    const dark = new T.Color(0x38242a),
      middle = new T.Color(0x866650),
      ridge = new T.Color(0xd5bc90),
      salt = new T.Color(0xc1c6a6),
      wash = new T.Color();
    for (let i = start; i < b.p.length; i += 3) {
      const t = grain(b, i);
      const outer = b.n[i] * d;
      const lip = max(0, 0.71 * b.n[i + 1] + 0.643 * outer + 0.29 * b.n[i + 2]);
      const seam = max(0, -0.67 * outer + 0.551 * b.n[i + 1]);
      wash.copy(dark).lerp(middle, 0.072 + 0.493 * t + 0.319 * max(0, b.n[i + 1]));
      wash.lerp(ridge, 0.622 * lip ** 7).lerp(salt, 0.569 * seam ** 7 + 0.232 * t ** 6);
      wash.toArray(b.c, i);
    }
  }
  function skull(lenses, gem) {
    const f = new Form();
    f.orb(hard, 0, 0.016, 0.048, 0.763, 0.531, 0.614);
    f.orb(joint, 0, -0.101, 0.157, 0.513, 0.271, 0.442);
    f.orb(slit, 0, -0.127, 0.304, 0.271, 0.169, 0.194);
    for (const d of sides) {
      // Upper hood, chitin shelf and a cluster of independent lenses.
      const start = f.parts.get(shell.material)?.p.length || 0;
      f.sweep(
        shell,
        [
          [d * 0.286, 0.076, -0.094, 0.158],
          [d * 0.212, 0.141, 0.105, 0.159],
          [d * 0.127, 0.14, 0.239, 0.102],
          [d * 0.022, 0.073, 0.391, 0.006],
        ],
        9,
      );
      brow(f, start, d);
      f.sweep(
        polish,
        [
          [d * 0.258, 0.068, 0.117, 0.043],
          [d * 0.167, 0.044, 0.243, 0.036],
          [d * 0.114, 0.032, 0.326, 0.024],
          [0, -0.021, 0.388, 0.009],
        ],
        7,
      );
      for (let j = 0; j < 3; j++) {
        const x = d * (0.126 + 0.087 * j),
          y = -0.011 + 0.026 * j,
          z = 0.329 - 0.042 * j - 0.015 * j * j,
          s = 1 - j * 0.124;
        // Three recessed, oblique compound eyes. The dark, slotted
        // cornea catches one hard glint rather than a second light.
        const a = 0.372 + 0.141 * j;
        f.orb(black, x, y, z, 0.154 * s, 0.102 * s, 0.137 * s, 0, d * a, 0.227 * d);
        const lens = new Form();
        lens.rock(lit(gem), 0, 0, 0, 0.095 * s, 0.042 * s, 0.043 * s);
        lens.rock(slit, 0, 0, 0.017 * s, 0.021 * s, 0.049 * s, 0.02 * s);
        lens.rock(lit(0xffeec5), -0.015 * s, 0.004 * s, 0.018 * s, 0.016 * s, 0.011 * s, 0.009 * s);
        const eye = mount(f.group, lens, x + 0.067 * d * sin(a) * s, y + 0.004 * s, z + 0.067 * cos(a) * s);
        eye.rotation.set(-0.043, d * a, 0.218 * d);
        lenses.push(eye);
        const yy = -0.104 - 0.017 * j;
        f.sweep(
          j ? root : polish,
          [
            [d * (0.04 + 0.039 * j), yy, 0.372, 0.032],
            [d * (0.037 + 0.039 * j), yy - 0.061, 0.409, 0.021],
            [d * (0.03 + 0.032 * j), yy - 0.074, 0.46, 0.003],
          ],
          6,
        );
      }
      f.sweep(
        umber,
        [
          [d * 0.246, 0.114, 0.067, 0.082],
          [d * 0.419, 0.149, -0.058, 0.074],
          [d * 0.551, 0.179, -0.286, 0.049],
          [d * 0.552, 0.302, -0.437, 0.002],
        ],
        8,
      );
      f.sweep(
        shell,
        [
          [d * 0.365, 0.136, -0.016, 0.083],
          [d * 0.519, 0.199, -0.282, 0.056],
          [d * 0.57, 0.221, -0.364, 0.038],
          [d * 0.552, 0.303, -0.438, 0.003],
        ],
        7,
      );
    }
    f.sweep(
      root,
      [
        [0, 0.134, -0.18, 0.146],
        [0, 0.195, 0.099, 0.135],
        [0, 0.133, 0.289, 0.089],
        [0, 0.035, 0.434, 0.008],
      ],
      8,
    );
    cable(
      f,
      polish,
      [
        [0, 0.303, -0.119],
        [0, 0.321, 0.083],
        [0, 0.216, 0.267],
        [0, 0.065, 0.413],
      ],
      0.02,
      6,
    );
    return f;
  }
  function jaw(d, glow) {
    const f = new Form();
    f.orb(flesh, 0, 0, 0, 0.23, 0.168, 0.178);
    f.sweep(
      hard,
      [
        [0, 0, 0, 0.091],
        [d * 0.058, -0.044, 0.111, 0.116],
        [d * 0.066, -0.057, 0.201, 0.105],
        [d * 0.022, -0.058, 0.295, 0.041],
      ],
      8,
    );
    // Burnish only the cutting edge. Both the arch and the very tip
    // still support the head when the creature braces for a lunge.
    f.sweep(
      umber,
      [
        [d * 0.03, -0.036, 0.124, 0.111],
        [d * 0.049, -0.05, 0.248, 0.101],
        [-d * 0.011, -0.036, 0.397, 0.073],
        [-d * 0.098, 0.013, 0.506, 0.047],
        [-d * 0.194, 0.081, 0.571, 0.001],
      ],
      7,
    );
    const blade = f.parts.get(umber.material);
    const start = blade.p.length;
    f.sweep(
      root,
      [
        [d * 0.049, -0.031, 0.197, 0.104],
        [0, -0.021, 0.377, 0.082],
        [-d * 0.099, 0.031, 0.52, 0.049],
        [-d * 0.196, 0.081, 0.573, 0.004],
      ],
      8,
    );
    const base = new T.Color(0x321e27),
      tip = new T.Color(0xe3cb99),
      wash = new T.Color();
    for (let i = start; i < blade.p.length; i += 3) {
      const ridge = Math.max(0, blade.n[i + 1] * 0.92 + blade.n[i + 2] * 0.28);
      const wear = grain(blade, i);
      wash.copy(base).lerp(tip, 0.031 + 0.545 * ridge ** 9 + 0.411 * wear ** 3);
      wash.toArray(blade.c, i);
    }
    for (let k = 0; k < 3; k++) {
      const x = 0.053 - k * 0.048,
        z = 0.246 + 0.082 * k;
      f.sweep(
        shell,
        [
          [d * x, -0.04 + 0.017 * k, z, 0.048],
          [d * (x - 0.085), -0.028 + 0.02 * k, z - 0.018, 0.035],
          [d * (x - 0.128), -0.017 + 0.026 * k, z - 0.084, 0.004],
        ],
        6,
      );
    }
    cable(
      f,
      lit(glow),
      [
        [d * 0.08, 0.014, 0.035],
        [d * 0.134, 0.016, 0.11],
        [d * 0.097, -0.01, 0.262],
      ],
      0.009,
      6,
    );
    return f;
  }
  function antenna(d, gem) {
    const f = new Form();
    f.sweep(
      hard,
      [
        [0, 0, 0, 0.035],
        [d * 0.098, 0.167, 0.139, 0.023],
        [d * 0.196, 0.245, 0.288, 0.019],
        [d * 0.273, 0.261, 0.465, 0.016],
        [d * 0.317, 0.233, 0.62, 0.011],
      ],
      6,
    );
    f.orb(root, d * 0.098, 0.167, 0.139, 0.055, 0.053, 0.061);
    f.orb(lit(gem), d * 0.317, 0.233, 0.62, 0.045, 0.041, 0.065);
    return f;
  }
  function foot(gem, d, j) {
    const a = new Form(),
      b = new Form(),
      c = new Form();
    const length = j === 1 ? 0.779 : 0.867;
    a.orb(joint, 0, 0, 0, 0.238, 0.19, 0.216);
    a.sweep(
      hard,
      [
        [0, 0, 0, 0.06],
        [0, 0.127, 0, 0.087],
        [0, 0.346, 0, 0.071],
        [0, 0.493, 0, 0.058],
      ],
      8,
    );
    a.sweep(
      j % 2 ? root : shell,
      [
        [0, 0.095, 0, 0.074],
        [0.006 * d, 0.231, 0.012, 0.097],
        [0, 0.343, 0.003, 0.077],
        [0, 0.46, 0, 0.059],
      ],
      7,
    );
    b.orb(hard, 0, 0, 0, 0.207, 0.187, 0.212);
    b.orb(lit(gem), -0.069 * d, -0.046, 0.038, 0.063, 0.057, 0.126);
    // Thorn faces out beyond the knee, then the tibia narrows to a claw.
    b.sweep(
      root,
      [
        [0, -0.226, 0, 0.002],
        [0, -0.081, 0, 0.084],
        [0, 0.025, 0, 0.089],
        [0, 0.165, 0, 0.064],
      ],
      7,
    );
    b.sweep(
      hard,
      [
        [0, 0.046, 0, 0.089],
        [0, length * 0.347, 0, 0.072],
        [0, length * 0.83, 0, 0.035],
        [0, length, 0, 0.022],
      ],
      7,
    );
    b.sweep(
      shell,
      [
        [0, -0.207, 0, 0.001],
        [0, -0.044, 0, 0.089],
        [0.004 * d, 0.118, -0.003, 0.088],
        [0, length * 0.39, 0, 0.054],
        [0, length * 0.758, 0, 0.013],
      ],
      8,
    );
    b.sweep(
      umber,
      [
        [0, 0.096, 0.024, 0.042],
        [0, 0.186, 0.084, 0.026],
        [0, 0.213, 0.138, 0.002],
      ],
      6,
    );
    for (const s of [-1, 1]) {
      b.sweep(
        s > 0 ? root : umber,
        [
          [s * 0.051, 0.178, 0, 0.018],
          [s * 0.092, 0.256, 0.023, 0.023],
          [s * 0.059, 0.352, 0.016, 0.012],
          [s * 0.026, length * 0.77, 0, 0.002],
        ],
        5,
      );
      b.sweep(
        polish,
        [
          [s * 0.077, 0.239, 0.016, 0.018],
          [s * 0.121, 0.207, 0.018, 0.016],
          [s * 0.127, 0.154, 0.007, 0.002],
        ],
        5,
      );
    }
    b.sweep(
      joint,
      [
        [0, length * 0.691, 0, 0.038],
        [0.017 * d, length * 0.77, 0, 0.048],
        [0, length * 0.859, 0, 0.044],
        [0, length, 0, 0.032],
      ],
      7,
    );
    b.rock(hard, 0, length - 0.024, 0, 0.092, 0.139, 0.086);
    c.orb(joint, 0, 0, 0, 0.098, 0.099, 0.138);
    for (const s of sides)
      c.sweep(
        umber,
        [
          [0.012 * s, 0, 0, 0.043],
          [0.037 * s, -0.022, 0.059, 0.034],
          [0.051 * s, -0.065, 0.121, 0.002],
        ],
        6,
      );
    return [a, b, c];
  }
  function grub(studio = false, elite = 0) {
    const gem = elite ? D.dyes[elite] : 0xc2ff66;
    const actor = new T.Group();
    const body = new T.Group();
    actor.add(body);
    const scale = elite ? 1.16 : 1;
    actor.scale.setScalar(scale);
    const shade = Art.shadow(2.458, 3.171, 0.863);
    shade.position.z = -0.09;
    actor.add(shade);
    const palette = Art.plates.palette(0, gem, elite ? 1 : 0);
    actor.userData.champion = !!elite;
    // Width, height, length of the rib, vertical rest, distance from root.
    const dims = [
      [0.409, 0.361, 0.209, 0.575, 0.411],
      [0.505, 0.448, 0.192, 0.662, 0.152],
      [0.478, 0.416, 0.211, 0.622, -0.101],
      [0.41, 0.361, 0.166, 0.563, -0.346],
      [0.341, 0.302, 0.16, 0.491, -0.569],
      [0.258, 0.224, 0.147, 0.407, -0.78],
      [0.171, 0.149, 0.136, 0.344, -0.977],
      [0.126, 0.115, 0.114, 0.369, -1.153],
    ];
    const back = dims.map(([w, h, l], j) => {
      const f = band(j, w, h, l, gem, elite);
      if (j === 7) {
        for (const d of sides) {
          f.sweep(
            umber,
            [
              [d * 0.043, 0, 0, 0.064],
              [d * 0.105, 0.071, -0.141, 0.081],
              [d * 0.16, 0.203, -0.249, 0.051],
              [d * 0.149, 0.346, -0.307, 0.002],
            ],
            8,
          );
          f.sweep(
            polish,
            [
              [d * 0.114, 0.096, -0.167, 0.078],
              [d * 0.162, 0.198, -0.261, 0.057],
              [d * 0.149, 0.348, -0.309, 0.003],
            ],
            7,
          );
        }
      }
      return mount(body, f);
    });
    const lenses = [];
    const head = mount(body, skull(lenses, gem));
    const jaws = sides.map((d) => mount(head, jaw(d, gem), d * 0.244, -0.109, 0.159));
    const feelers = sides.map((d) => mount(head, antenna(d, gem), d * 0.223, 0.224, 0.096));
    const limbs = [];
    for (const [i, d] of sides.entries()) {
      for (let j = 0; j < 3; j++) {
        const pair = Art.striders.leg(
          body,
          foot(gem, d, j),
          d,
          (j % 2 ? 0.5 : 0) + i * 0.5,
          0.496,
          j === 1 ? 0.779 : 0.867,
        );
        limbs.push({ ...pair, d, j });
      }
      Art.plates.pin(
        actor,
        back[1],
        palette,
        d,
        [d * 0.402, 0.157, 0.084],
        [-0.793, d * 1.009, -d * 0.291],
        0.648,
      );
    }
    Art.plates.pin(actor, head, palette, 0, [0, 0.203, 0.232], [-0.786, 0, 0], 0.608);
    const rig = Art.articulate(actor, studio, {
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, 0.611, 0), 2.62),
    });
    const contact = Art.striders.floor(actor, [head, ...back], feelers);
    const imprints = Art.striders.imprints(body, limbs, 0.517, 0.412);
    const anchor = new T.Vector3();
    const facing = steer(elite ? 7.16 : 8.39);
    const bank = { p: 0, v: 0 },
      trail = { p: 0, v: 0 };
    const pace = { p: 0, v: 0 },
      lean = { p: 0, v: 0 },
      shockSide = { p: 0, v: 0 };
    const axes = [bank, trail, pace, lean, shockSide];
    const drive = { turn: 0, angle: 0, across: 0, along: 0, release: 0, reset: true };
    let prev = 0,
      cycle = 0,
      floor = null;
    let prepare = 0,
      leap = 0,
      wind = 0,
      loaded = false;
    let coast = -Infinity,
      touchdown = -Infinity;
    actor.userData.pose = (u, t, game) => {
      const dmg = Art.motion.sample(actor, u, 1.07);
      const shock = FrostLimbs.sample(u);
      const { k, side, along, twist, collapse, fall, sink } = dmg;
      const cv = Art.motion.stagger(u);
      const order = D.command(u);
      const winding = order?.id === 2 && !order.release;
      const rush = !u.fall && u.rush;
      const dx = (u.x - actor.position.x) / scale,
        dz = (u.z - actor.position.z) / scale;
      const distance = Math.hypot(dx, dz);
      const locked = loaded || t - coast < 0.177;
      const lock = rush ? 1 : winding ? smooth(order.age / 0.778) : locked ? smooth(wind / 0.778) : 0;
      const turn = facing(u.angle || 0, t, lock, !rush && distance > 2.31);
      body.rotation.y = turn.lag;
      drive.angle = turn.angle;
      drive.reset = turn.reset;
      if (floor && (turn.reset || game || distance)) {
        floor = null;
        drive.reset = true;
      }
      const { dt } = turn;
      const step = u.walk || 0;
      if (turn.reset) {
        for (const a of axes) a.p = a.v = 0;
        cycle = drive.turn = drive.across = drive.along = 0;
        prepare = leap = wind = 0;
        loaded = false;
        coast = touchdown = -Infinity;
      } else if (dt) {
        // Patrol, pursuit and charge use unrelated walk clocks. Drive
        // the shell from travelled distance, including a planted pivot.
        const walk = step > prev && !(u.stun > 0) && !u.fall && !u.order && !rush;
        const spin = rush || u.fall || u.stun > 0 ? 0 : cap(turn.spin, -8, 8);
        // Either model detail can run on a turntable. Advance a virtual
        // floor under its planted feet. In combat the walk clock may
        // continue against a wall, where only real displacement counts.
        const preview = walk && !game && !distance ? (step - prev) / 3.376 : 0;
        if (preview) {
          floor ??= { x: u.x, z: u.z };
          floor.x += sin(turn.angle) * preview;
          floor.z += cos(turn.angle) * preview;
        }
        const speed = walk ? (distance || preview / scale) / dt : 0;
        const ground = speed + Math.abs(spin) * 1.09;
        spring(pace, cap(ground / 1.12), dt, 29);
        spring(bank, cap(spin / 3.32, -1, 1), dt, 21);
        spring(trail, bank.p, dt, 12);
        rebound(lean, k, dt, 20.5, 13);
        rebound(shockSide, side, dt, 18.2, 13);
        if (ground > 0.044) {
          const rate = Math.min(7.16, ground / 1.14);
          const c = cos(turn.angle),
            s = sin(turn.angle);
          drive.across = walk ? (dx * c - dz * s) / (dt * rate) : 0;
          drive.along = walk ? (distance ? (dx * s + dz * c) / dt : speed) / rate : 0;
          drive.turn = spin / rate;
          cycle = (cycle + Math.min(0.361, dt * rate)) % 1;
        } else if (cycle % 0.5 > 1e-6) {
          cycle = (cycle + Math.min(0.5 - (cycle % 0.5), dt * 4.7)) % 1;
        }
      }
      prev = step;
      // Uncoil through the first part of the rush. A stun or a wall
      // stops the simulation immediately. Keep the last local pose for
      // contact, then settle the lifted pairs onto their new patches.
      if (winding || rush) {
        wind = winding ? order.age : 1;
        const age = rush ? cap(rush.age / rush.life) : 0;
        const extend = 0.164 * smooth((wind - 0.766) / 0.234) + 0.836 * smooth(age / 0.326);
        leap = extend * (1 - smooth((age - 0.554) / 0.446));
        prepare = (winding ? order.prepare : 1) * (1 - extend);
        touchdown = rush ? t + rush.life - rush.age : -Infinity;
        loaded = true;
      } else if (loaded) {
        coast = t;
        if (touchdown > t) touchdown = t + 0.042;
        loaded = false;
      }
      const fade = loaded ? 1 : 1 - smooth((t - coast) / 0.177);
      const gather = prepare * fade,
        burst = leap * fade;
      const since = t - touchdown;
      const brake =
        since > 0 && since < 0.286
          ? 1.72 * sin(since * 26) * Math.exp(-11 * since) * (1 - smooth((since - 0.176) / 0.11))
          : 0;
      const glare =
        u.fall || u.hp <= 0 ? 0 : (1 - smooth((u.stun || 0) * 5)) * (0.63 + 0.37 * max(gather, burst));
      for (const eye of lenses) {
        eye.scale.y = 0.002 + glare;
        eye.visible = glare > 0.01;
      }
      const phase = cycle * 2 * pi;
      const alive = 1 - collapse;
      const stride = pace.p * alive;
      const wobble = sin(phase) * stride;
      const tilt = (u.reaction?.hit.side || u.reaction?.hit.yaw || 1) < 0 ? -1 : 1;
      const y = sin(t * 3.154) * 0.023 * alive;
      actor.position.set(u.x, 0, u.z);
      actor.rotation.y = u.angle || 0;
      for (const [i, node] of back.entries()) {
        const [, h, , high, z] = dims[i];
        const u = i / 7;
        const wave = sin(3.94 * t + 2.745 * u) * 0.844;
        const tail = u * u,
          neck = 1 - u;
        const bounce = sin(phase - 1.611 * u) * stride;
        const stagger = cap(cv * 1.11 + k * 0.527);
        const flinch = sin(3.72 * u + 3.117 * k) * 0.116 * k;
        const bend = bank.p + u * (trail.p - bank.p);
        const drop =
          (0.182 * neck + 0.071) * (gather + 0.708 * cv + 0.38 * burst + 0.391 * brake + 0.284 * lean.p);
        const rise = high + (y + 0.06 * bounce) * neck - drop + sin(pi * u) * burst * 0.083 + 0.071 * stagger;
        const bed = h * 0.787 + 0.062 - 0.043 * fall;
        const curl = tail * 0.367 * fall;
        node.position.set(
          alive *
            (tail * (0.122 * wave + 0.234 * bend) +
              0.054 * bounce +
              side * (0.137 * neck + flinch) +
              shockSide.p * (0.061 - 0.169 * tail)) +
            tilt * (0.266 * collapse - curl),
          max(h * 0.79, rise) * (1 - collapse) + bed * collapse - 0.86 * sink,
          z * (1 - 0.102 * gather) + neck * (0.12 * along - 0.073 * gather + 0.137 * burst) + tail * curl,
        );
        node.rotation.set(
          0.158 - 0.37 * u - 0.31 * tail * wave * alive + 0.24 * k * neck + 0.173 * burst,
          -tail * (0.36 * wave + 0.31 * bend) * alive -
            0.139 * bounce +
            0.177 * twist * neck +
            0.696 * curl * tilt,
          -0.095 * wobble +
            0.217 * side * neck +
            flinch -
            tilt * collapse * (1.228 + 0.47 * neck) -
            alive * (0.091 * bend + 0.124 * shockSide.p),
        );
      }
      head.position.copy(back[0].position);
      head.position.z += 0.214 + 0.092 * burst;
      head.position.y -= 0.019 * alive;
      head.rotation.set(
        0.059 + 0.17 * gather + 0.217 * cv - 0.249 * k - 0.18 * burst + 0.137 * collapse + 0.183 * brake,
        sin(t * 2.078) * alive * 0.11 +
          0.16 * wobble +
          0.383 * twist +
          tilt * fall * 0.159 +
          (1 - lock) * alive * (0.249 * bank.p - 0.056 * trail.p),
        side * 0.35 - tilt * collapse * 1.61,
      );
      if (shock) {
        head.rotation.y += shock.yaw;
        head.rotation.x += shock.nod;
        head.rotation.z += shock.bank;
      }
      for (const [i, d] of sides.entries()) {
        const open = 0.061 + sin(t * 4.81) * 0.053 + gather * 0.618 + 0.247 * burst + 0.191 * k;
        jaws[i].rotation.set(
          0.14 * gather + 0.062 * burst - 0.081 * collapse,
          d * (alive * open + collapse * 0.217),
          -d * 0.177 * k,
        );
        feelers[i].rotation.set(
          cos(t * 3.267 + d) * 0.187 + 0.13 * stride - 0.476 * burst - 0.261 * k - 0.472 * collapse,
          d * (0.135 * sin(t * 3.883) + 0.287 * gather - 0.781 * collapse),
          d * (0.091 + 0.137 * wobble) + tilt * 0.686 * collapse + 0.272 * shockSide.p - 0.181 * trail.p,
        );
        if (shock) {
          const a = shock.arms[d < 0 ? 0 : 1];
          jaws[i].rotation.y += d * Math.abs(a.pitch) * 0.79;
          jaws[i].rotation.z += a.forearm;
          feelers[i].rotation.x += a.flex;
          feelers[i].rotation.z += a.tilt * 1.23;
        }
      }
      Art.plates.pose(actor, u);
      if (gather || cv || k || collapse || shock || brake || burst)
        contact(0.019 - 0.866 * sink, 0.873 * fall);
      for (const l of limbs) {
        const { d, j } = l,
          q = back[j * 2];
        const dir = 1 - j;
        const second = (j === 1) !== d < 0;
        const cock = smooth((wind - (second ? 0.452 : 0.112)) / 0.311);
        const opening = cock * fade;
        const spread = wind < 1 ? opening * (1 - burst) : gather;
        const pickup = 0.112 * sin(pi * cock) * fade;
        // Reach with the front claws first. The rear pair drives the
        // shell off the ground and stays down until the rush starts.
        const flight = j === 2 ? max(0, (burst - 0.164) / 0.836) : burst;
        drive.release = max(opening, burst, collapse, cv);
        anchor
          .set(d * dims[j * 2][0] * 0.637, -0.083, 0)
          .applyQuaternion(q.quaternion)
          .add(q.position);
        const x =
          d *
            (0.867 + 0.118 * (j === 1) + (0.126 + 0.188 * (j === 0)) * spread - 0.163 * burst + 0.176 * cv) +
          tilt * 0.157 * collapse;
        const z = 0.056 + dir * (0.816 + 0.044 * spread) - burst * 0.31 - 0.141 * collapse;
        l.place(
          floor ?? u,
          scale,
          phase,
          0.655,
          0.182,
          0.572,
          stride,
          anchor,
          x,
          0.069 + pickup + 0.149 * flight - 0.842 * sink,
          z,
          dir * 0.94,
          collapse,
          drive,
        );
      }
      imprints(0.611 * (1 - sink));
      shade.scale.set(1 + 0.242 * collapse, 1 - 0.188 * collapse, 1);
      shade.material.opacity = 0.846 * (1 - sink);
      rig();
    };
    return actor;
  }
  return grub;
})();
