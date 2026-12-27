"use strict";
// The forge lord’s furnace door and the casters’ reliquaries use the
// receiving hand as their frame. Their parts merge into the actor surface
// in both combat and portraits. The staff gem remains the shot origin.
Art.hostArmor = (() => {
  const { Form, alloy, lit, pi } = Art;
  const { mount } = Art.craft;
  const sides = [-1, 1];
  const iron = alloy(0x423738),
    steel = Art.verdigris(0x796a63),
    dark = alloy(0x33292a);
  const bronze = alloy(0x93613a),
    brass = alloy(0xc28d4d),
    edge = alloy(0xe6bb83);
  const cinder = lit(0xde5e19),
    coal = lit(0xff9c3a),
    heart = lit(0xffdb71);
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const mainland = (p) => !p.hero && !p.vault && !p.night && !p.knell;
  const furnace = (p) => p.boss && p.zone === 1 && mainland(p);
  const caster = (p) => p.mage && mainland(p);
  const rows = [-0.208, -0.104, 0, 0.104, 0.208];
  const journals = [0.189, 0.231, 0.247, 0.231, 0.189];
  // A swaged rivet has a narrow waist sunk into the plate and six flat
  // facets under a domed cap. Share the adjacent vertices of the bevel.
  const point = new Art.T.Vector3(),
    normal = point.clone();
  const head = Array.from({ length: 6 }, (_, i) => [Math.cos((i * pi) / 3), Math.sin((i * pi) / 3)]);
  function pin(f, paint, x, y, z, w, h, d) {
    const b = f.start(paint),
      first = b.p.length / 3;
    f.vertex(b, point.set(x, y, z + d * 0.5), normal.set(0, 0, 1), 0.5, 0.5);
    for (let j = 0; j < 6; j++) {
      const [u, v] = head[j];
      const a = first + 1 + j * 2,
        k = first + 1 + ((j + 1) % 6) * 2;
      f.vertex(b, point.set(x + u * w * 0.5, y + v * h * 0.5, z - d * 0.5), normal.set(u, v, 0), 0, 0, 0.56);
      f.vertex(
        b,
        point.set(x + u * w * 0.419, y + v * h * 0.419, z + d * 0.271),
        normal.set(u * 0.71, v * 0.71, 0.71).normalize(),
        1,
        1,
      );
      b.idx.push(a, k, a + 1, k, k + 1, a + 1, a + 1, k + 1, first);
    }
  }
  // A ranger's axe arm carries the uncut fork. The shield side keeps
  // only its broken stump, leaving room for the raised wooden rim.
  const velvet = Art.horn(0x694833),
    ivory = Art.horn(0xb49a71);
  function fork(f, d) {
    const coat = Art.verdigris(0x967445);
    const swing = d < 0;
    f.sweep(
      velvet,
      [
        [d * 0.023, 0.091, 0.073, 0.05],
        [d * 0.108, 0.159, 0.017, 0.069],
        [d * 0.218, 0.184, -0.069, 0.059],
        [d * 0.271, 0.235, -0.087, 0.048],
      ],
      7,
    );
    f.sweep(
      coat,
      [
        [d * 0.107, 0.159, 0.017, 0.071],
        [d * 0.127, 0.168, 0.001, 0.069],
        [d * 0.143, 0.173, -0.014, 0.066],
      ],
      7,
    );
    if (swing) {
      f.sweep(
        velvet,
        [
          [d * 0.257, 0.218, -0.082, 0.051],
          [d * 0.296, 0.314, -0.137, 0.044],
          [d * 0.355, 0.409, -0.104, 0.031],
        ],
        7,
      );
      f.sweep(
        ivory,
        [
          [d * 0.34, 0.389, -0.111, 0.036],
          [d * 0.389, 0.445, -0.083, 0.024],
          [d * 0.428, 0.487, -0.052, 0.002],
        ],
        6,
      );
      f.sweep(
        ivory,
        [
          [d * 0.245, 0.213, -0.087, 0.038],
          [d * 0.371, 0.254, -0.139, 0.031],
          [d * 0.467, 0.332, -0.089, 0.018],
          [d * 0.483, 0.376, -0.077, 0.002],
        ],
        6,
      );
      f.sweep(
        velvet,
        [
          [d * 0.258, 0.224, -0.085, 0.041],
          [d * 0.34, 0.244, -0.126, 0.038],
          [d * 0.373, 0.255, -0.138, 0.031],
        ],
        6,
      );
    } else {
      f.sweep(
        ivory,
        [
          [d * 0.216, 0.182, -0.063, 0.029],
          [d * 0.318, 0.16, -0.123, 0.022],
          [d * 0.391, 0.204, -0.108, 0.002],
        ],
        6,
      );
      // Irregular end grain. Close the fractured cross section.
      const point = (i) => [
        d * (0.278 + 0.044 * Math.cos((2 * pi * i) / 7)),
        0.244 + 0.012 * (i % 3),
        -0.089 + 0.043 * Math.sin((2 * pi * i) / 7),
      ];
      for (let i = 0; i < 7; i++) {
        const a = point(i),
          b = point((i + 1) % 7);
        f.face(i % 2 ? ivory : edge, [a, b, [d * 0.278, 0.251, -0.088]]);
        f.face(velvet, [a, b, [b[0], b[1] - 0.037, b[2]], [a[0], a[1] - 0.037, a[2]]]);
      }
    }
  }
  // The forge guards catch a descending blade in a notched wrought
  // stop. The shorter stop faces the shield. The relief is one solid
  // on the existing shoulder joint, behind the breakable breast pin.
  function stop(f, d) {
    const high = d < 0;
    const rows = [
      [0.045, 0.137, 0.26, 0.108, 0.109],
      [0.084, 0.218, 0.244, 0.215, 0.101],
      high ? [0.106, 0.309, 0.213, 0.294, 0.073] : [0.093, 0.249, 0.206, 0.24, 0.065],
      high ? [0.119, 0.414, 0.178, 0.409, 0.062] : [0.112, 0.29, 0.175, 0.28, 0.06],
    ];
    const toe = high
      ? [
          [0.17, 0.164, 0.273, 0.115, 0.086],
          [0.217, 0.256, 0.301, 0.22, 0.064],
          [0.303, 0.319, 0.342, 0.293, 0.041],
        ]
      : [
          [0.143, 0.129, 0.277, 0.071, 0.083],
          [0.249, 0.198, 0.287, 0.142, 0.046],
          [0.297, 0.225, 0.329, 0.176, 0.035],
        ];
    function forge(part) {
      function quad(s) {
        const [a, b, c, e, w] = s;
        return [
          [d * a, b, -0.072 - w],
          [d * c, e, -0.072 - w],
          [d * c, e, -0.072 + w],
          [d * a, b, -0.072 + w],
        ];
      }
      let low = quad(part[0]);
      for (let j = 1; j < part.length; j++) {
        const top = quad(part[j]);
        for (let k = 0; k < 4; k++) {
          const i = (k + 1) % 4;
          f.face(
            k === 1 ? dark : k === 2 ? steel : iron,
            [low[k], low[i], top[i], top[k]],
            undefined,
            [0.53, 0.64, 1.03, 0.94],
          );
        }
        low = top;
      }
      f.face(bronze, low, undefined, [0.87, 1, 0.79, 0.69]);
      f.beam(brass, low[2], low[3], 0.011, 0.013);
    }
    forge(rows);
    forge(toe);
    pin(f, brass, d * 0.148, 0.219, 0.031, 0.068, 0.07, 0.039);
    pin(f, dark, d * 0.148, 0.219, 0.05, 0.043, 0.039, 0.016);
  }
  // The vent hangs on a pair of trunnions. The lower edge follows the
  // elbow but its front stays outboard even when the hammer is drawn
  // behind the head. Steering from the elbow direction keeps a wrist
  // twist, an interrupted attack or a seek in F9 from rolling the case.
  function trunnion(arm, drum, loops, d) {
    arm.trunnion = drum;
    drum.name = "Furnace trunnion";
    const elbow = new Art.T.Vector3(),
      tilt = new Art.T.Euler(),
      inverse = new Art.T.Quaternion();
    loops.push(() => {
      const bone = arm.upper.quaternion;
      elbow.set(0, -1, 0).applyQuaternion(bone);
      const rise = elbow.y + 0.5,
        spread = elbow.x * d - 0.72;
      if (d < 0)
        tilt.set(
          0.023 + 0.282 * rise - 0.304 * elbow.z - 0.182 * spread,
          0.054 - 0.094 * rise - 0.019 * elbow.z + 0.282 * spread,
          -0.049,
          "YXZ",
        );
      else
        tilt.set(
          -0.028 + 0.272 * rise + 0.7 * elbow.z + 0.162 * spread,
          0.104 - 0.664 * rise - 0.7 * elbow.z - 0.144 * spread,
          0.053,
          "YXZ",
        );
      tilt.x = Math.max(-0.416, Math.min(0.39, tilt.x));
      tilt.y = Math.max(-0.306, Math.min(0.534, tilt.y));
      drum.quaternion.setFromEuler(tilt).premultiply(inverse.copy(bone).invert());
    });
  }
  // The outer shoulder shells hang from a sliding rivet through the
  // joint. Allow the arm to rise into the shell once the shell's stop
  // reaches the collar. Only the shell turns: the breakable badge,
  // elbow and both weapon sockets stay on the original pose.
  const limits = [0.424, 0.228, 0.383];
  const names = ["Grove antler", "Wrought stop", "Rime quills"];
  function shoulder(p, arm, shell, loops, d) {
    const o = mount(arm.upper, shell);
    if (furnace(p)) return trunnion(arm, o, loops, d);
    if (!mainland(p) || p.boss || p.mage) return;
    o.name = names[p.zone];
    if (d > 0 && p.zone === 0) return;
    // At full reach the rounded collar above the shield clears the
    // jaw later than the tall bar on the weapon side.
    const limit = d > 0 && p.zone === 1 ? 0.54 : limits[p.zone],
      spring = 0.094;
    loops.push(() => {
      const q = arm.upper.quaternion;
      // Extract the roll round the local pin, without reordering the
      // upper arm's Euler angles during a high cut or a shield brace.
      let roll = 2 * Math.atan2(d * q.z, q.w);
      if (roll > pi) roll -= 2 * pi;
      if (roll < -pi) roll += 2 * pi;
      const r = roll - limit;
      let give = 0;
      if (r > spring) give = r;
      else if (r > -spring) give = (r + spring) ** 2 / (4 * spring);
      // A high cut may cross the quaternion seam under an impact.
      // Approach the same stop on the other side of a full turn.
      else if (roll < -pi * 0.5) give = r * ease((-2 * roll) / pi - 1);
      o.rotation.z = -d * give;
    });
  }
  // Roll the axe butt clear of the outside thigh and lead the shield
  // knee with the elbow. The slight inward yaw keeps the edge near the
  // ribs. Yield the whole pose before the active part of a blow or block.
  function carry(p, arms, u, run = 0) {
    if (!mainland(p)) return;
    const idle = u.wind ? ease(((u.wind.t || 0) - 0.163) / 0.139) : ease((0.194 - (u.swing || 0)) / 0.158);
    // Close quarters leave little room for the foundry guard's high axe
    // and shield rim. Draw the elbows in as the feet settle, keeping the
    // counterweight clear of a passing knee during the approach.
    let tuck = 0;
    if (p.zone === 1 && !p.boss) tuck = 0.172 * (1 - ease(run)) * ease((0.112 - (u.swing || 0)) / 0.112);
    const w = idle * (1 - tuck) * (1 - (u.buckler?.lift || 0)) * (1 - ease((u.fall || 0) / 0.232));
    if (!w) return;
    // The lighter grove guards carry a long counterweight. When a
    // second blow buckles the knees, give the axe-side elbow just enough
    // room for the ferrule to pass, then settle as the recoil fades.
    const r = u.reaction;
    const give =
      p.zone === 0 && !p.boss && !p.elite && r && u.stun > 0 && !u.wind
        ? 0.057 * ease((r.span - r.life) / 0.09) * ease(r.life / 0.13) * ease(u.stun / 0.096)
        : 0;
    arms[0].upper.rotation.z -= (0.176 + give) * w;
    const a = arms[1].upper.rotation;
    a.set(a.x - 0.167 * w, a.y - 0.093 * w, a.z + 0.048 * w);
  }
  // The shoulder catch is bolted onto a filed flat. Clip only the new
  // band, leaving the rolled profile and the rear silhouette untouched.
  function billet(f, paint, x, y, profile, face) {
    const { p, n } = f.start(paint),
      side = Math.sign(x),
      start = p.length;
    f.turn(paint, x, y, 0, profile, 1, 9);
    for (let i = start; i < p.length; i += 3) {
      // The skirt of the drum sweeps up on the outside, so the forearm
      // can fold against it. Transform its normals by the inverse transpose.
      const width = (p[i] - x) * side;
      if (width > 0) {
        p[i] = x + side * width * 0.568;
        p[i + 1] += 0.304 * width;
        n[i] = (n[i] - side * 0.304 * n[i + 1]) / 0.568;
        const inv = 1 / (Math.hypot(n[i], n[i + 1], n[i + 2]) || 1);
        n[i] *= inv;
        n[i + 1] *= inv;
        n[i + 2] *= inv;
      }
      if (p[i + 2] <= face) continue;
      p[i + 2] = face;
      n[i] = n[i + 1] = 0;
      n[i + 2] = 1;
    }
  }
  // Low domes pressed into the sheet need no hidden shank or second
  // nested cap. A dark rolled rim blends into the polished centre.
  function stamp(f, paint, x, y, z, w, h, d, cap = paint) {
    const b = f.start(paint),
      first = b.p.length / 3;
    for (const [u, v] of head)
      f.vertex(
        b,
        point.set(x + u * w * 0.5, y + v * h * 0.5, z - d * 0.4),
        normal.set(u * 0.8, v * 0.8, 0.6),
        0.5 + u * 0.5,
        0.5 + v * 0.5,
        0.67,
      );
    f.start(cap);
    f.vertex(b, point.set(x, y, z + d * 0.5), normal.set(0, 0, 1), 0.5, 0.5, 1.27);
    for (let j = 0; j < 6; j++) b.idx.push(first + j, first + ((j + 1) % 6), first + 6);
  }
  // An octagonal hobnail seats into the tread. The top is buried in
  // leather and the contact plane and both axial diameters are unchanged.
  const nail = Array.from({ length: 8 }, (_, i) => [Math.sin((i * pi) / 4), Math.cos((i * pi) / 4)]),
    nailUV = nail.map(([u, v]) => [0.5 + 0.5 * u, 0.5 + 0.5 * v]).reverse();
  function hobnail(f, paint, x, z) {
    const at = ([u, v], y) => [x + 0.0115 * u, y, z + 0.0115 * v];
    for (let i = 0; i < 8; i++) {
      const a = nail[i],
        b = nail[(i + 1) % 8];
      f.face(paint, [at(a, -0.6285), at(b, -0.6285), at(b, -0.6215), at(a, -0.6215)]);
    }
    f.face(paint, nail.map((q) => at(q, -0.6285)).reverse(), nailUV);
  }
  // After the loose vent cover tears away, the four cold-set rivets
  // and the dark flange stay on the arm, around the fractured catch.
  function flange(f, x) {
    f.turn(
      dark,
      x,
      0,
      0.269,
      [
        [-0.019, 0.147],
        [0.009, 0.158],
        [0.016, 0.142],
        [0.017, 0.121],
        [-0.012, 0.117],
      ],
      0.79,
      8,
      pi * 0.5,
    );
    for (const a of sides)
      for (const b of sides) {
        const u = x + a * 0.102,
          v = b * 0.083;
        stamp(f, iron, u, v, 0.281, 0.051, 0.046, 0.042, bronze);
      }
  }
  function gate(f, p, outline, point) {
    if (!furnace(p)) return false;
    // A canted lip and a narrow burnished shoulder catch light even
    // when the face is in shadow. Keep the old backing and outline.
    const bands = [
      [1, 0.041, iron],
      [1, 0.127, bronze],
      [0.978, 0.152, edge],
      [0.953, 0.157, bronze],
      [0.88, 0.152, iron],
      [0.866, 0.143, brass],
      [0.847, 0.152, steel],
      [0.674, 0.128, dark],
      [0.636, 0.112, iron],
    ];
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length];
      for (let j = 1; j < bands.length; j++) {
        const [r, z, paint] = bands[j - 1],
          [s, h] = bands[j];
        f.face(
          paint,
          [point(b, r, z), point(a, r, z), point(a, s, h), point(b, s, h)],
          undefined,
          [0.71, 0.82, 1.07, 0.97],
        );
      }
      f.face(iron, [point(b, 0.636, 0.112), point(a, 0.636, 0.112), [0, 0, 0.111]]);
      stamp(f, iron, ...point(a, 0.911, 0.165), 0.073, 0.071, 0.059, brass);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      stamp(f, edge, ...point(mid, 0.916, 0.164), 0.023, 0.023, 0.021);
    }
    // The bed is a shallow vault, not a luminous sheet on the front.
    // Separate firebrick seams show through the moving draught plates.
    const lip = [
      [0, 0.369],
      [0.189, 0.286],
      [0.263, 0.17],
      [0.263, -0.17],
      [0.154, -0.294],
      [0, -0.354],
      [-0.154, -0.294],
      [-0.263, -0.17],
      [-0.263, 0.17],
      [-0.189, 0.286],
    ];
    for (let j = 0; j < lip.length; j++) {
      const a = lip[j],
        b = lip[(j + 1) % lip.length];
      const at = (u, r, z) => [u[0] * r, u[1] * r, z];
      f.face(
        j % 2 === 0 ? cinder : coal,
        [at(b, 1, 0.131), at(a, 1, 0.131), [0, 0, 0.133]],
        undefined,
        [0.528, 0.59, 1.139],
      );
      f.face(dark, [at(a, 1, 0.124), at(b, 1, 0.124), at(b, 1, 0.197), at(a, 1, 0.197)]);
      f.face(bronze, [at(b, 1.087, 0.185), at(a, 1.087, 0.185), at(a, 1, 0.197), at(b, 1, 0.197)]);
      f.face(iron, [at(b, 1.157, 0.108), at(a, 1.157, 0.108), at(a, 1.087, 0.185), at(b, 1.087, 0.185)]);
      f.face(brass, [at(b, 1.134, 0.18), at(a, 1.134, 0.18), at(a, 1.066, 0.193), at(b, 1.066, 0.193)]);
      stamp(f, edge, ...at(a, 1.048, 0.196), 0.022, 0.022, 0.027);
    }
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.082,
        half = 0.301 - 0.042 * Math.abs(i);
      f.face(i % 2 === 0 ? lit(0xf17522) : cinder, [
        [x - 0.0345, -half, 0.1395],
        [x + 0.0345, -half, 0.1395],
        [x + 0.0345, half, 0.1395],
        [x - 0.0345, half, 0.1395],
      ]);
      for (let j = 0; j < 3; j++) {
        const y = (j - 1) * half * 0.588;
        stamp(f, Math.abs(i) + Math.abs(j - 1) <= 1 ? heart : coal, x, y, 0.142, 0.055, half * 0.516, 0.015);
      }
    }
    for (const side of sides) {
      // The horn tips and boss stud keep their original end stops.
      f.sweep(
        alloy(0x705848),
        [
          [side * 0.293, 0.405, 0.113, 0.081],
          [side * 0.348, 0.534, 0.124, 0.066],
          [side * 0.381, 0.653, 0.138, 0.041],
          [side * 0.401, 0.793, 0.17, 0.003],
        ],
        7,
      );
      f.sweep(
        bronze,
        [
          [side * 0.318, 0.455, 0.128, 0.089],
          [side * 0.336, 0.489, 0.139, 0.081],
          [side * 0.346, 0.506, 0.137, 0.074],
        ],
        7,
      );
      f.sweep(
        brass,
        [
          [side * 0.362, 0.579, 0.134, 0.056],
          [side * 0.372, 0.603, 0.138, 0.051],
        ],
        7,
      );
      for (const d of sides) {
        f.sweep(
          bronze,
          [
            [side * 0.348, d * 0.168, 0.084, 0.033],
            [side * 0.201, d * 0.332, 0.143, 0.044],
            [side * 0.043, d * 0.447, 0.152, 0.064],
            [0, d * 0.473, 0.161, 0.031],
          ],
          6,
        );
        f.sweep(
          iron,
          [
            [side * 0.353, d * 0.169, 0.074, 0.027],
            [side * 0.274, d * 0.363, 0.088, 0.035],
            [side * 0.232, d * 0.392, 0.097, 0.004],
          ],
          6,
        );
        stamp(f, brass, side * 0.209, d * 0.328, 0.181, 0.066, 0.067, 0.051, iron);
      }
      for (const [k, y] of rows.entries()) {
        const x = side * journals[k];
        f.sweep(
          dark,
          [
            [x - 0.0235, y, 0.195, 0.032],
            [x + 0.0235, y, 0.195, 0.032],
          ],
          7,
        );
        stamp(f, brass, x, y, 0.224, 0.031, 0.034, 0.026);
      }
    }
    pin(f, iron, 0, 0.414, 0.161, 0.218, 0.194, 0.124);
    pin(f, brass, 0, 0.411, 0.208, 0.158, 0.144, 0.069);
    pin(f, dark, 0, 0.41, 0.232, 0.103, 0.104, 0.029);
    pin(f, coal, 0, 0.41, 0.242, 0.039, 0.083, 0.019);
    return true;
  }
  function vents(parent, loops) {
    const shutters = rows.map((y, k) => {
      const f = new Form(),
        x = journals[k] - 0.018;
      f.box(iron, 0, 0, 0, 2 * x, 0.09, 0.016);
      f.box(steel, 0, 0.003, 0.008, 2 * x - 0.007, 0.054, 0.017);
      f.box(bronze, 0, 0.029, 0.012, 2 * x, 0.012, 0.016);
      for (const d of sides) {
        f.sweep(
          bronze,
          [
            [d * (x - 0.004), 0, 0, 0.017],
            [d * (x + 0.022), 0, 0, 0.017],
          ],
          6,
        );
        stamp(f, brass, d * (x - 0.026), 0.004, 0.021, 0.024, 0.025, 0.015);
      }
      stamp(f, bronze, 0, -0.002, 0.026, 0.076, 0.067, 0.036, iron);
      const o = mount(parent, f, 0, y, 0.195);
      o.userData.shutter = k + 1;
      return o;
    });
    loops.push((u) => {
      const s = FrostRegalia.read(u);
      const wind = u.wind?.lord ? u.wind : null;
      let open = 0;
      if (u.hp > 0 && !u.fall && !(u.stun > 0)) {
        if (s?.phase === "tell") open = ease(s.age / (s.move.tell * 0.84));
        else if (s?.phase === "move") open = 1 - ease(s.at / 0.68);
        else if (wind) open = 0.537 * ease((wind.max - wind.t) / Math.max(0.12, wind.max));
        else if (u.swing > 0) open = 0.37 * ease(u.swing / 0.42);
      }
      for (let i = 0; i < shutters.length; i++) {
        const lag = Math.abs(2 - i) * 0.09;
        shutters[i].rotation.x = 0.108 + 1.013 * ease((open - lag) / (1 - lag));
      }
    });
  }
  // All three reliquaries sit in the uncurled hand. Their captives
  // channel a spell, but its origin remains the gem on the long staff.
  const palmX = -0.003,
    palmZ = 0.053;
  // The left glove is relieved round a 48 mm shaft. These paths are
  // in the glove's bind space, before the caster's hand is fitted.
  // The little finger turns in at the heel, where the grip narrows.
  function gauntlet(f, p, padding, skin) {
    if (!caster(p)) return false;
    const plate = p.elite ? p.steel : skin,
      trim = p.elite ? p.edge : Art.hide(0x7b5948);
    // The handle beds against the leather pad at the palm heel.
    f.sweep(
      padding,
      [
        [-0.014, -0.093, -0.013, 0.019],
        [-0.012, -0.064, 0.003, 0.0367],
        [-0.006, 0, 0.007, 0.0367],
        [-0.006, 0.072, 0.007, 0.0367],
        [-0.005, 0.092, -0.008, 0.023],
      ],
      8,
    );
    for (let j = 0; j < 4; j++) {
      const mid = 0.068 - j * 0.046,
        r = j === 3 ? 0.0187 : 0.0213;
      const curl = [0, 0.537, 1.079, 1.638, 2.216, 2.736, 2.938, 3.03];
      const rise = [0, 0.001, 0.002, 0, -0.002, -0.003, -0.003, -0.003];
      const radii = [1.132, 1.09, 1.022, 0.997, 0.966, 0.851, 0.573, 0.038];
      function at(k, out = 0, up = 0) {
        const y = mid + rise[k] + (0.0011 - 0.00064 * j) * k;
        const z = 0.0796 + Math.min(0, y) * 0.063;
        const x = -0.0045 + Math.min(0, y) * 0.101;
        const R = (j < 2 ? 0.0355 : 0.03596) + r * radii[k] + out;
        return [x + R * Math.cos(curl[k]), y + up, z + R * Math.sin(curl[k])];
      }
      const bone = [
        [0.083, mid, -0.028, r * 1.182],
        [0.078, mid, 0.041, r * 1.153],
      ];
      for (let k = 0; k < curl.length; k++) bone.push([...at(k), r * radii[k]]);
      f.sweep(padding, bone, 7);
      f.sweep(
        plate,
        [
          [0.109, mid, 0.009, 0.017],
          [0.102, mid, 0.053, 0.021],
          [...at(0, 0.013), r * 0.749],
          [...at(1, 0.019), r * 0.628],
        ],
        6,
      );
      // Two lapped cuffs follow the real joint tangent. The centre
      // ridge of each fold catches a narrow band of directional light.
      for (const start of [1, 3])
        for (const side of sides) {
          for (let k = start; k < start + 2; k++) {
            const lip = (i) => at(i, r * radii[i] * 0.726, side * r * 0.884);
            const ridge = (i) => at(i, r * radii[i] + (i === start ? 0.004 : 0.002));
            const face = [lip(k), lip(k + 1), ridge(k + 1), ridge(k)];
            f.face(
              k === start ? plate : skin,
              side > 0 ? face : face.reverse(),
              undefined,
              [0.61, 0.72, 0.93, 1.06],
            );
          }
        }
      const [x, y, z] = at(3, r + 0.004);
      if (p.elite) pin(f, trim, x, y, z, 0.018, 0.018, 0.009);
      else f.beam(trim, [x, y - r * 0.784, z], [x, y + r * 0.784, z], 0.004, 0.004);
    }
    // The thumb reaches back over the bent index. The leather pad
    // supports the edges of the metal lames as the thumb bends.
    f.sweep(
      padding,
      [
        [0.023, 0.02, -0.073, 0.035],
        [-0.063, 0.043, -0.048, 0.038],
        [-0.093, 0.106, -0.019, 0.034],
        [-0.089, 0.119, 0.041, 0.029],
        [-0.071, 0.116, 0.084, 0.025],
        [-0.056, 0.111, 0.111, 0.021],
        [-0.044, 0.105, 0.119, 0.014],
        [-0.038, 0.103, 0.122, 0.002],
      ],
      8,
    );
    f.sweep(
      plate,
      [
        [-0.111, 0.083, -0.016, 0.023],
        [-0.112, 0.106, 0.027, 0.021],
        [-0.099, 0.118, 0.071, 0.019],
        [-0.077, 0.118, 0.104, 0.014],
        [-0.06, 0.116, 0.119, 0.004],
      ],
      7,
    );
    f.rock(skin, -0.055, 0.11, 0.122, 0.038, 0.033, 0.019, 0, -0.41);
    return true;
  }
  function grip(f, p) {
    if (!caster(p)) return false;
    const metal = p.zone === 2 ? p.edge : brass,
      wrap = Art.hide([0x402e23, 0x622f1d, 0x353647][p.zone]);
    f.sweep(
      wrap,
      [
        [-0.012, -0.107, 0.048, 0.017],
        [-0.011, -0.079, 0.048, 0.024],
        [palmX, 0, palmZ, 0.024],
        [palmX, 0.086, palmZ, 0.024],
        [palmX, 0.128, palmZ, 0.025],
      ],
      8,
    );
    for (const [x, y, z] of [
      [-0.012, -0.093, 0.048],
      [palmX, 0.113, palmZ],
    ])
      f.sweep(
        metal,
        [
          [x, y - 0.014, z, 0.026],
          [x, y - 0.009, z, 0.031],
          [x, y + 0.013, z, 0.028],
        ],
        7,
      );
    // The palm opens toward the player at release. Close the seven
    // flats of the butt cap, including the view down the shaft.
    const rim = (i) => [
      -0.012 + 0.026 * Math.cos((i * 2 * pi) / 7),
      -0.107,
      0.048 + 0.026 * Math.sin((i * 2 * pi) / 7),
    ];
    for (let i = 0; i < 7; i++)
      f.face(
        i % 2 ? metal : bronze,
        [rim(i), rim(i + 1), [-0.012, -0.116, 0.048]],
        undefined,
        [0.76, 0.93, 1.041],
      );
    f.sweep(
      iron,
      [
        [palmX, 0.122, palmZ, 0.024],
        [palmX, 0.139, palmZ, 0.042],
        [palmX, 0.152, palmZ, 0.041],
      ],
      8,
    );
    pin(f, metal, palmX, 0.138, palmZ + 0.04, 0.031, 0.024, 0.017);
    f.glow(palmX, 0.259, palmZ + 0.043, p.gem, p.zone === 2 ? 0.285 : 0.429, p.zone === 2 ? 0.484 : 0.642);
    return true;
  }
  // One animation curve on the casting clock. Neither render time nor
  // the number of poses visited can wind a hinge on past its stops.
  function channel(u) {
    if (u.fall || u.hp <= 0 || u.stun > 0) return 0;
    const w = u.wind;
    // A lone caster has the same ranged recovery as a squad caster,
    // even if the shot does not carry a lobbed trajectory.
    if (w?.ranged && w.max > 0) return ease((1 - w.t / w.max) / 0.923);
    if (u.swing > 0 && !u.striking) return ease(u.swing / 0.273);
    // The herald uses a joint signal rather than an individual windup.
    // Its staff still launches the real shot through the regular socket.
    const order = FrostWarband.role(u);
    if (order?.herald === u) {
      if (order.phase === "signal") return ease(order.age / order.span);
      if (order.phase === "volley" && u.charging) return 1;
      if (order.phase === "run" || order.phase === "hammer") return 1 - ease(order.age / 0.24);
    }
    return 0;
  }
  function seed(hand, p, loops) {
    const base = new Form(),
      wood = Art.horn(0x735138),
      ivory = Art.horn(0xd2be8b),
      reed = alloy(0x777442),
      elm = Art.verdigris(0x394535);
    const plumage = [];
    base.sweep(
      wood,
      [
        [0, 0, 0, 0.035],
        [0, 0.029, 0, 0.069],
        [0, 0.045, 0, 0.063],
      ],
      9,
    );
    base.sweep(
      bronze,
      [
        [0, 0.022, 0, 0.069],
        [0, 0.034, 0, 0.072],
      ],
      9,
    );
    base.sweep(
      lit(p.gem),
      [
        [0, 0.038, 0, 0.009],
        [0, 0.107, 0, 0.053],
        [0, 0.144, 0, 0.051],
        [0, 0.213, 0, 0.002],
      ],
      6,
    );
    const cage = mount(hand, base, palmX, 0.144, palmZ);
    for (let i = 0; i < 5; i++) {
      const stem = new Form();
      stem.sweep(
        i % 2 ? reed : wood,
        [
          [0, -0.017, 0, 0.017],
          [0, 0.03, 0.023, 0.021],
          [0, 0.084, 0.038, 0.018],
          [0, 0.139, 0.026, 0.009],
        ],
        5,
      );
      stem.sweep(
        ivory,
        [
          [0, 0.077, 0.038, 0.018],
          [0, 0.12, 0.034, 0.013],
          [0, 0.17, 0.008, 0.009],
          [0, 0.191, -0.024, 0.001],
        ],
        6,
      );
      Art.craft.leaf(stem, elm, reed, [-0.017, -0.008, 0.016], [0.022, 0.095, 0.063], 0.032, edge);
      pin(stem, brass, 0, 0.016, 0.025, 0.033, 0.037, 0.018);
      const a = (i * 2 * pi) / 5,
        j = mount(cage, stem, Math.sin(a) * 0.059, 0.026, Math.cos(a) * 0.059);
      j.rotation.order = "YXZ";
      j.rotation.y = a;
      plumage.push(j);
    }
    loops.push((u) => {
      const q = channel(u);
      for (let i = 0; i < plumage.length; i++) plumage[i].rotation.x = (i % 2 ? 0.419 : 0.511) * q - 0.063;
    });
    cage.name = "Thorn reliquary";
  }
  function coalCage(hand, p, loops) {
    const cradle = new Form(),
      compass = new Form(),
      heartwood = new Form();
    cradle.hoop(bronze, 0, 0, 0, 0.152, 0.015, 0, 0, 0, 14);
    cradle.hoop(brass, 0, 0, 0.011, 0.153, 0.008, 0, 0, 0, 14);
    for (const d of sides) {
      cradle.sweep(
        iron,
        [
          [0, -0.166, 0, 0.038],
          [d * 0.093, -0.135, 0, 0.019],
          [d * 0.143, -0.056, 0, 0.022],
          [d * 0.152, 0.012, 0, 0.025],
        ],
        6,
      );
      cradle.sweep(
        brass,
        [
          [d * 0.114, 0, 0, 0.014],
          [d * 0.171, 0, 0, 0.014],
        ],
        7,
      );
      pin(cradle, brass, d * 0.154, 0, 0.021, 0.043, 0.051, 0.024);
      pin(cradle, dark, d * 0.154, 0, 0.032, 0.016, 0.025, 0.009);
      compass.sweep(
        brass,
        [
          [0, d * 0.082, 0, 0.012],
          [0, d * 0.124, 0, 0.012],
        ],
        7,
      );
    }
    for (const d of [-2, -1, 0, 1, 2]) {
      const a = d * 0.423,
        x = 0.156 * Math.sin(a),
        y = 0.156 * Math.cos(a);
      pin(cradle, dark, x, y, 0.017, 0.026, 0.028, 0.016);
      pin(cradle, coal, x, y, 0.023, 0.015, 0.014, 0.012);
    }
    compass.hoop(iron, 0, 0, 0, 0.116, 0.012, 0, 0, 0, 12);
    compass.hoop(steel, 0, 0, 0.007, 0.112, 0.007, 0, 0, 0, 12);
    heartwood.hoop(brass, 0, 0, 0, 0.085, 0.009, 0, pi / 2, 0, 10);
    heartwood.sweep(
      coal,
      [
        [0, -0.078, 0, 0.014],
        [0, -0.049, 0, 0.046],
        [0, 0.013, 0, 0.061],
        [0, 0.077, 0, 0.017],
      ],
      7,
    );
    for (let i = 0; i < 6; i++) {
      const a = (2 * pi * i) / 6,
        x = Math.sin(a),
        z = Math.cos(a);
      heartwood.sweep(
        i % 2 ? iron : bronze,
        [
          [0, -0.083, 0, 0.011],
          [x * 0.067, -0.019, z * 0.067, 0.013],
          [x * 0.069, 0.027, z * 0.069, 0.009],
          [0, 0.085, 0, 0.011],
        ],
        5,
      );
    }
    const frame = mount(hand, cradle, palmX, 0.312, palmZ),
      rim = mount(frame, compass),
      core = mount(rim, heartwood);
    loops.push((u, t) => {
      const q = channel(u);
      rim.rotation.x = 0.403 + 0.133 * Math.sin(t * 2.84) + 1.013 * q;
      core.rotation.y = -t * 1.453 + 3.216 * q;
    });
    frame.name = "Gimballed fire pan";
  }
  // A navigator's chart uses the same three columns on a bound leaf
  // and a loose one. Keep each mark inside its folded section so the
  // coastlines and compass do not float above the paper during a turn.
  const redInk = 0x8a3927,
    brownInk = 0x69402b,
    deepInk = 0x263546;
  function mapSheet(f, column, offset, d, side, z) {
    const mark = (tint, a, b, w) => {
      const x = b[0] - a[0],
        y = b[1] - a[1],
        r = (0.5 * w) / Math.hypot(x, y);
      const point = (p, k) => [d * (offset + p[0] - k * y * r), p[1] + k * x * r, z];
      const q = [point(a, -1), point(b, -0.58), point(b, 0.58), point(a, 1)];
      f.face(tint, d * side < 0 ? q.reverse() : q, undefined, [0.78, 1, 0.84, 0.93]);
    };
    const mid = 0.034;
    if (column === 1) {
      mark(redInk, [mid, -0.099], [mid, 0.099], 0.004);
      for (let j = 0; j < 8; j++) {
        const a = (j * pi) / 4,
          r = j % 2 ? 0.017 : 0.026;
        mark(
          j % 2 ? brownInk : j % 4 ? redInk : deepInk,
          [mid, 0],
          [mid + Math.sin(a) * r, Math.cos(a) * r * 1.84],
          j % 2 ? 0.006 : 0.011,
        );
      }
      mark(redInk, [mid, 0.11], [mid, 0.129], 0.015);
      mark(deepInk, [0.012, -0.119], [0.057, -0.119], 0.006);
    } else {
      const mirror = column ? 1 : -1;
      const at = (x, y) => [mid + x * mirror, y];
      const coast = column
        ? [
            [-0.025, 0.059],
            [0.009, 0.052],
            [-0.008, 0.027],
            [0.016, -0.011],
            [-0.003, -0.046],
            [0.027, -0.064],
          ]
        : [
            [0.019, 0.065],
            [-0.011, 0.039],
            [0.006, 0.014],
            [-0.019, -0.004],
            [0.018, -0.023],
            [-0.016, -0.062],
          ];
      for (let j = 1; j < coast.length; j++)
        mark(j === 2 ? redInk : deepInk, at(...coast[j - 1]), at(...coast[j]), 0.005);
      mark(brownInk, at(0.029, 0.129), at(0.029, -0.127), 0.004);
      mark(brownInk, at(-0.032, 0.127), at(0.029, 0.127), 0.004);
      mark(redInk, at(-0.028, 0.102), at(0.017, 0.104), 0.012);
      mark(brownInk, at(-0.022, 0.09), at(0.015, 0.091), 0.005);
      mark(brownInk, at(-0.026, -0.088), at(0.021, -0.086), 0.006);
      mark(redInk, at(-0.021, -0.103), at(0.007, -0.102), 0.007);
    }
  }
  function page(book, paper) {
    const panels = [];
    // Ratios are measured along the page, not in screen space.
    // Adjacent sections share their whole edge at the binding hinge.
    for (let i = 0; i < 3; i++) {
      const f = new Form(),
        w = 0.069;
      // A folded edge tapers to a shared crease, leaving no slit when
      // the leaf flexes. Both sides meet on the actual rotation axis.
      const a = i === 0 ? 0 : 0.0014,
        b = i === 2 ? w : w - 0.0014,
        h = 0.145;
      for (const d of sides) {
        const z = d * 0.0014;
        const surface = (l, r, s, t, shade) => {
          const q = [
            [l, -h, s],
            [r, -h, t],
            [r, h, t],
            [l, h, s],
          ];
          f.face(paper, d > 0 ? q : q.reverse(), undefined, shade);
        };
        surface(a, b, z, z, [i ? 0.83 : 0.42, 0.92, 1, i ? 0.92 : 0.54]);
        if (a > 0) surface(0, a, 0, z, [0.71, 0.92, 0.93, 0.76]);
        if (b < w) surface(b, w, z, 0, [0.93, 0.68, 0.77, 0.94]);
        mapSheet(f, i, 0, 1, d, d * 0.00193);
        f.face(0x9d7956, [
          [a, d * h, 0.0014],
          [b, d * h, 0.0014],
          [b, d * h, -0.0014],
          [a, d * h, -0.0014],
        ]);
        if (a > 0)
          f.face(paper, [
            [0, d * h, 0],
            [a, d * h, 0.0014],
            [a, d * h, -0.0014],
          ]);
        if (b < w)
          f.face(paper, [
            [b, d * h, -0.0014],
            [b, d * h, 0.0014],
            [w, d * h, 0],
          ]);
      }
      if (i === 2)
        f.face(0xa27b57, [
          [w, -h, 0.0014],
          [w, -h, -0.0014],
          [w, h, -0.0014],
          [w, h, 0.0014],
        ]);
      const panel = i === 0 ? mount(book, f, 0, 0.155, -0.043) : mount(panels[i - 1], f, w, 0, 0);
      panel.name = "Turning vellum " + i;
      panels.push(panel);
    }
    return panels;
  }
  function folio(hand, p, loops) {
    const pinion = new Form(),
      parchment = 0xceaa76,
      vellum = 0xe0c394,
      cover = Art.hide(0x352d44),
      enamel = Art.lacquer(0x2e4869),
      clasp = alloy(0xa5987d),
      thread = lit(0x8ccfe2);
    pinion.sweep(
      iron,
      [
        [0, -0.002, 0, 0.024],
        [0, 0.313, 0, 0.026],
      ],
      8,
    );
    for (const y of [0.016, 0.084, 0.201, 0.273, 0.308])
      pinion.sweep(
        clasp,
        [
          [0, y - 0.008, 0, 0.028],
          [0, y + 0.007, 0, 0.029],
        ],
        8,
      );
    pinion.sweep(
      cover,
      [
        [0, 0.012, -0.027, 0.019],
        [0, 0.298, -0.027, 0.019],
      ],
      7,
    );
    const book = mount(hand, pinion, palmX, 0.144, palmZ);
    book.rotation.x = 0.719;
    // The lower end of the spine stays pinned to the hand. The two
    // boards and loose page turn around that same leather spine.
    const boards = [];
    for (const d of sides) {
      const b = new Form();
      b.box(cover, d * 0.123, 0, 0.026, 0.232, 0.329, 0.024);
      b.box(enamel, d * 0.123, 0, 0.041, 0.194, 0.284, 0.011);
      b.box(parchment, d * 0.122, 0, -0.007, 0.204, 0.306, 0.046);
      const sheet = [
        [d * 0.019, -0.151, -0.031],
        [d * 0.225, -0.151, -0.031],
        [d * 0.225, 0.151, -0.031],
        [d * 0.019, 0.151, -0.031],
      ];
      b.face(vellum, d > 0 ? sheet.reverse() : sheet, undefined, [0.68, 0.89, 1, 0.61]);
      for (const a of sides) {
        const x = d * 0.21,
          y = a * 0.135;
        const tip = [
          [d * 0.162, a * 0.162, 0.052],
          [d * 0.239, a * 0.162, 0.038],
          [d * 0.239, a * 0.075, 0.052],
        ];
        b.face(clasp, a * d > 0 ? tip.reverse() : tip);
        pin(b, brass, x, y, 0.047, 0.018, 0.018, 0.014);
        b.box(clasp, d * 0.123, a * 0.138, 0.047, 0.177, 0.009, 0.007);
        b.box(clasp, d * (0.123 + a * 0.089), 0, 0.047, 0.008, 0.284, 0.009);
      }
      // Enamel cross, rubbed gold spine bands and inked margins on
      // the exposed vellum. Keep all marks local to the opening cover.
      for (const a of sides) b.beam(clasp, [d * 0.062, 0, 0.053], [d * 0.124, a * 0.109, 0.053], 0.009, 0.01);
      for (const a of sides) b.beam(clasp, [d * 0.187, 0, 0.053], [d * 0.124, a * 0.109, 0.053], 0.009, 0.01);
      pin(b, clasp, d * 0.124, 0, 0.054, 0.076, 0.127, 0.027);
      pin(b, thread, d * 0.124, 0, 0.07, 0.029, 0.064, 0.016);
      for (let j = 0; j < 3; j++) mapSheet(b, j, 0.019 + j * 0.069, d, -1, -0.032);
      const board = mount(book, b, 0, 0.155, 0);
      boards.push(board);
    }
    const sheets = page(book, vellum);
    loops.push((u) => {
      const q = channel(u),
        span = 0.592 - 0.356 * q;
      boards[0].rotation.y = -span;
      boards[1].rotation.y = span;
      const flip = ease((q - 0.143) / 0.774);
      const lift = 4 * flip * (1 - flip);
      const rest = span + 0.034;
      sheets[0].rotation.y = rest + (pi - 2 * rest) * flip + 0.26 * lift;
      sheets[1].rotation.y = -0.276 * lift;
      sheets[2].rotation.y = -0.294 * lift;
    });
    book.name = "Hinged frost codex";
  }
  const fittings = [seed, coalCage, folio];
  function dress(p, arms, loops) {
    if (furnace(p)) vents(arms[1].weapon, loops);
    if (caster(p)) fittings[p.zone](arms[1].weapon, p, loops);
  }
  return { furnace, hobnail, billet, flange, gate, gauntlet, grip, dress, pin, fork, stop, shoulder, carry };
})();
