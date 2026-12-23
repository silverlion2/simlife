"use strict";
// A shipwright's halberd and a pair of curved short swords. Local +Y runs
// down the shaft from the forward grip to the point. The rear grip is free
// to slide between the leather bands during a committed thrust.
Art.polearms = (() => {
  const { T, Form, lit, alloy, pi } = Art;
  const { mount, crest, leaf } = Art.craft;
  const polished = alloy(0xf6f7e7),
    blue = alloy(0x94bdd1),
    black = alloy(0x181e2c),
    haft = Art.hide(0x331620);
  const sides = [-1, 1];
  const { sin, cos } = Math;
  // The changing sectional heights form a ridge, a shallow fuller, and a
  // thin polished cutting bevel. Reflect both faces of each strip.
  function edge(f, p, shape) {
    const u = [0, 0.113, 0.307, 0.377, 0.429, 0.578, 0.812, 0.855, 1];
    const h = [0.037, 0.537, 1, 0.886, 0.61, 0.582, 0.511, 0.509, 0.013];
    const mat = [blue, p.steel, p.edge, black, black, p.steel, blue, polished];
    const row = (i, s) => {
      const [ax, ay, bx, by, height] = shape[i];
      return u.map((t, j) => [ax + (bx - ax) * t, ay + (by - ay) * t, s * height * h[j]]);
    };
    for (const s of sides) {
      for (let i = 1; i < shape.length; i++) {
        const a = row(i - 1, s),
          b = row(i, s);
        for (let j = 0; j < mat.length; j++) {
          const corners = [a[j], a[j + 1], b[j + 1], b[j]];
          f.face(mat[j], s === 1 ? corners : corners.reverse());
        }
      }
    }
  }
  function grip(f, p, low, high, r, n) {
    f.rod(haft, 0, (low + high) / 2, 0, 2 * r, high - low, 2 * r);
    for (let i = 0; i < n; i++) {
      const y = low + ((high - low) * (i + 0.5)) / n;
      f.hoop(i % 5 ? Art.hide(p.cloth) : p.edge, 0, y, 0, r, 0.0061, pi * 0.539, 0, 0, 11);
    }
    for (const y of [low, high]) {
      f.rod(p.edge, 0, y, 0, r * 2.62, 0.03, r * 2.62);
      for (const s of sides) f.hoop(blue, 0, y + s * 0.016, 0, r * 1.217, 0.0043, pi / 2, 0, 0, 12);
    }
  }
  function halberd(f, p) {
    const { steel, edge: rim, gem } = p,
      flame = lit(gem);
    f.rod(steel, 0, 0.751, 0, 0.081, 3.164, 0.081);
    f.turn(
      rim,
      0,
      -1.072,
      0,
      [
        [0, 0.002],
        [0.163, 0.062],
        [0.185, 0.055],
        [0.192, 0.071],
        [0.234, 0.055],
        [0.245, 0.031],
      ],
      1,
      10,
    );
    f.turn(
      steel,
      0,
      1.766,
      0,
      [
        [0, 0.041],
        [0.059, 0.071],
        [0.073, 0.049],
        [0.368, 0.057],
        [0.516, 0.087],
        [0.665, 0.117],
        [0.885, 0.069],
      ],
      1,
      14,
    );
    grip(f, p, -0.812, -0.382, 0.052, 13);
    grip(f, p, -0.125, 0.265, 0.054, 12);
    grip(f, p, 0.753, 1.404, 0.046, 16);
    for (const y of [0.358, 0.67, 1.565, 1.769, 1.902, 2.164, 2.53]) {
      f.rod(rim, 0, y, 0, y < 1.6 ? 0.104 : 0.152, 0.034, y < 1.6 ? 0.104 : 0.152);
      f.rod(black, 0, y - 0.024, 0, 0.104, 0.013, 0.104);
    }
    for (const s of sides) {
      f.sweep(rim, [
        [0.042 * s, 0.397, 0, 0.012],
        [0.054 * s, 0.491, 0, 0.016],
        [0.042 * s, 0.631, 0, 0.012],
      ]);
      f.sweep(blue, [
        [0.044 * s, 1.622, 0, 0.009],
        [0.053 * s, 1.683, 0, 0.013],
        [0.04 * s, 1.74, 0, 0.01],
      ]);
      f.sweep(rim, [
        [0.061 * s, 1.918, 0, 0.014],
        [0.092 * s, 2.143, 0, 0.024],
        [0.131 * s, 2.337, 0, 0.031],
        [0.059 * s, 2.583, 0, 0.013],
      ]);
      leaf(f, polished, steel, [0.029 * s, 2.439, 0], [0.069 * s, 2.809, 0], 0.062, rim, 0.466);
    }
    // The concave crescent blade extends beyond the reverse boarding hook.
    edge(f, p, [
      [-0.293, 1.923, -0.294, 1.915, 0.015],
      [-0.278, 2.042, -0.392, 2.022, 0.039],
      [-0.21, 2.174, -0.479, 2.208, 0.061],
      [-0.091, 2.287, -0.513, 2.418, 0.076],
      [-0.071, 2.443, -0.488, 2.554, 0.081],
      [-0.203, 2.548, -0.437, 2.688, 0.064],
      [-0.268, 2.685, -0.321, 2.818, 0.041],
      [-0.254, 2.879, -0.256, 2.886, 0.007],
    ]);
    edge(f, p, [
      [0.048, 2.282, 0.056, 2.413, 0.067],
      [0.226, 2.274, 0.172, 2.504, 0.074],
      [0.287, 2.228, 0.351, 2.488, 0.057],
      [0.381, 2.141, 0.421, 2.384, 0.046],
      [0.454, 2.064, 0.459, 2.063, 0.008],
    ]);
    edge(f, p, [
      [-0.034, 2.528, 0.04, 2.528, 0.048],
      [-0.116, 2.732, 0.112, 2.726, 0.058],
      [-0.079, 2.964, 0.087, 2.939, 0.041],
      [-0.003, 3.246, 0.001, 3.246, 0.004],
    ]);
    for (const s of sides) {
      f.sweep(
        rim,
        [
          [0, 1.89, 0.064 * s, 0.009],
          [-0.099, 2.254, 0.082 * s, 0.019],
          [-0.239, 2.384, 0.088 * s, 0.021],
          [-0.269, 2.582, 0.061 * s, 0.016],
          [-0.218, 2.711, 0.023 * s, 0.004],
        ],
        7,
      );
      f.sweep(
        flame,
        [
          [-0.23, 2.491, 0.077 * s, 0.009],
          [-0.212, 2.413, 0.079 * s, 0.011],
          [-0.161, 2.371, 0.081 * s, 0.009],
        ],
        6,
      );
      f.sweep(
        rim,
        [
          [0.013, 2.07, 0.072 * s, 0.014],
          [0.128, 2.303, 0.09 * s, 0.023],
          [0.293, 2.383, 0.052 * s, 0.021],
          [0.383, 2.25, 0.034 * s, 0.009],
        ],
        8,
      );
      f.sweep(flame, [
        [0, 2.621, 0.049 * s, 0.009],
        [0, 2.775, 0.064 * s, 0.014],
        [0, 3.089, 0.029 * s, 0.002],
      ]);
      f.rock(flame, 0.3, 2.34, 0.061 * s, 0.061, 0.073, 0.027);
      f.hoop(rim, 0.3, 2.34, 0.06 * s, 0.047, 0.008, 0, 0, 0, 8);
    }
    for (const z of [-0.12, 0.12]) crest(f, steel, rim, gem, 0, 2.384, z, 0.138, 8);
    f.glow(0, 2.375, 0, gem, 0.723, 0.42);
    Art.attire.socketMarks(f, p, 0, 1.96, 0.089);
  }
  function saber(f, p) {
    const { steel, edge: rim, cloth, gem } = p;
    grip(f, p, -0.137, 0.169, 0.038, 9);
    f.rock(steel, 0, -0.169, 0, 0.126, 0.104, 0.098);
    f.turn(
      rim,
      0,
      -0.249,
      0,
      [
        [0, 0.002],
        [0.052, 0.049],
        [0.066, 0.041],
        [0.076, 0.052],
      ],
      1,
      10,
    );
    f.hoop(rim, 0.02, -0.193, 0, 0.068, 0.009, 0, 0, 0, 14);
    f.rock(lit(gem), 0, -0.17, 0.048, 0.052, 0.071, 0.027);
    edge(f, p, [
      [-0.062, 0.149, 0.064, 0.148, 0.032],
      [-0.086, 0.291, 0.109, 0.284, 0.057],
      [-0.058, 0.383, 0.087, 0.405, 0.049],
      [-0.066, 0.533, 0.126, 0.558, 0.041],
      [-0.097, 0.731, 0.148, 0.736, 0.049],
      [-0.139, 0.841, 0.102, 0.947, 0.035],
      [-0.137, 1.013, -0.016, 1.086, 0.022],
      [-0.174, 1.187, -0.17, 1.189, 0.002],
    ]);
    f.sweep(rim, [
      [0, 0.174, 0, 0.041],
      [-0.136, 0.243, 0, 0.028],
      [-0.266, 0.207, 0, 0.017],
      [-0.336, 0.129, 0, 0.004],
    ]);
    for (const s of sides) {
      f.sweep(steel, [
        [0.062, 0.163, 0.018 * s, 0.027],
        [0.202, 0.181, 0.021 * s, 0.024],
        [0.247, 0.263, 0, 0.019],
        [0.225, 0.332, 0, 0.003],
      ]);
      f.sweep(rim, [
        [0, 0.212, s * 0.064, 0.021],
        [0.15, 0.222, 0.039 * s, 0.014],
        [0.222, 0.272, 0, 0.018],
        [0.225, 0.33, 0, 0.005],
      ]);
      leaf(f, rim, steel, [-0.071, 0.197, 0.015 * s], [-0.184, 0.427, 0], 0.051, lit(gem));
      leaf(f, rim, blue, [0.009, 0.223, 0.031 * s], [0.128, 0.417, 0], 0.034);
      for (let k = 0; k < 4; k++) {
        const y = 0.61 + 0.087 * k,
          x = -0.009 * k * k + 0.028;
        leaf(f, lit(gem), lit(gem), [x, y, 0.039 * s], [x - 0.029, y + 0.053, 0.039 * s], 0.011);
      }
      crest(f, steel, rim, gem, 0, 0.229, 0.063 * s, 0.091, 6);
    }
    f.sweep(rim, [
      [0.135, 0.169, 0, 0.012],
      [0.168, 0.045, 0, 0.021],
      [0.159, -0.087, 0, 0.019],
      [0.069, -0.153, 0, 0.021],
      [0, -0.143, 0, 0.009],
    ]);
    f.sweep(Art.hide(cloth), [
      [0.122, 0.143, 0, 0.009],
      [0.142, 0.03, 0, 0.013],
      [0.12, -0.091, 0, 0.011],
      [0.071, -0.101, 0, 0.009],
    ]);
    f.glow(0, 0.21, 0, gem, 0.477, 0.343);
    Art.attire.socketMarks(f, p, 0, 0.34, 0.047);
    Art.attire.ballast(f, p);
  }
  // Only one blade appears on an arm. The turntable and the inventory
  // portrait show the matched pair with the two edges facing away.
  function twins(f, p, stand) {
    if (!stand) return saber(f, p);
    for (const side of sides) {
      const a = new Form();
      saber(a, p);
      const blade = mount(f.group, a, -side * 0.228, 0.045, side * 0.142);
      blade.rotation.set(0.126 * side, side === 1 ? pi : 0, -side * 0.521, "ZXY");
    }
  }
  // Each arm has the same physical link lengths as the archer. Solve in
  // the body's frame so chest rotation and breathing can move the shoulders
  // without separating either wrist from a shared shaft.
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const up = v().set(0, 1, 0),
    axis = v(),
    normal = v(),
    guide = v(),
    goal = v(),
    free = v(),
    move = v(),
    local = v();
  const track = q(),
    roll = q(),
    dir = q(),
    hint = q();
  const mix = (a, b, k) => a + (b - a) * k;
  const sat = (t) => Math.min(1, Math.max(0, t));
  const ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
  const turn = (out, axis, angle) =>
    out.setFromUnitVectors(up, axis).multiply(roll.setFromAxisAngle(up, angle));
  const gripAt = (upper, arm, goal, guide, spot) => {
    Art.longarms.grasp(arm, upper, goal, guide, spot, arm.inverse);
  };
  function stance(c, actor, legs, body, head, t, step, run, guard, weight, clench, twin) {
    let strongest = null,
      turn = 0,
      dip = 0,
      drive = 0,
      blend = 0,
      lean = 0;
    const samples = [];
    if (c) {
      for (let i = 0; i < c.parts.length; i++) {
        const s = FrostTechniques.sample(c, i);
        if (s.blend <= 0) continue;
        if (!strongest || s.blend > strongest.blend) strongest = s;
        samples.push(s);
        blend += s.blend;
        turn += s.turn * s.blend;
        dip += s.dip * s.blend;
        drive += s.shift * s.blend;
      }
      if (blend > 1) {
        turn /= blend;
        dip /= blend;
        drive /= blend;
        blend = 1;
      }
      if (!twin && strongest) {
        // Counter-rotate the torso so that a line through the grips aims
        // along the declared arc. Hips and heels follow on long swings.
        turn = blend * (strongest.yaw + 1.055);
        if (strongest.mode === "cleave") lean = blend * strongest.phase * 0.259;
      }
    }
    const swing = strongest && strongest.mode === "sweep";
    const stance = twin ? -0.064 : -0.187;
    const winding = weight * (1 - blend);
    const twist =
      mix(stance + step * 0.116 + (twin ? 0.409 : -0.338) * guard - 0.317 * winding, 0, blend) + turn;
    const foot = swing ? (twin ? 0.603 : 0.769) * turn : 0;
    body.position.y -= 0.049 * guard + winding * 0.113 + dip * 0.78;
    actor.position.z = 0.159 * drive;
    actor.rotation.set(
      actor.rotation.x * (1 - blend) + 0.009 * cos(t * 1.75) + 0.095 * guard + 0.062 * winding + lean,
      twist,
      actor.rotation.z * (1 - blend) + 0.037 * guard,
    );
    head.rotation.y = -Math.max(-0.942, Math.min(0.942, twist - 0.14 * foot)) * 0.838;
    head.rotation.x = -0.087 - 0.62 * lean + clench * 0.108;
    for (let i = 0; i < 2; i++) {
      const a = legs[i],
        s = i === 1 ? 1 : -1;
      const forward = (twin ? s : -s) * 0.114;
      a.thigh.rotation.x -=
        ((guard + winding) * 0.295 + dip * 0.64 + blend * (0.176 - forward)) * (1 - 0.42 * run);
      a.shin.rotation.x += ((guard + winding) * 0.416 + dip * 0.8 + blend * 0.255) * (1 - 0.42 * run);
      a.thigh.rotation.y += foot;
      a.thigh.rotation.z += (winding * 0.093 + blend * 0.119) * s;
    }
    return { blend, strongest, samples };
  }
  function holdPole(arms, chest, state, studio, t, step, run, guard, weight, magic = null) {
    const [front, back] = arms;
    const { strongest: s, blend: b } = state;
    const swing = s?.mode === "sweep";
    const high = s?.mode === "cleave" ? Math.max(0, -s.phase) : 0;
    const wind = weight * (1 - b);
    const push = s ? s.shift * b : 0;
    // Non-attacking posture. The pole crosses the breastplate diagonally
    // and points away from the head and the front knee during a run.
    let tilt = (studio ? 0.717 : 0.527) - 0.284 * wind - 0.307 * guard + step * 0.069;
    let yaw = (studio ? -0.566 : -1.379) + wind * 1.12 + 0.213 * guard + step * 0.072;
    if (magic) {
      tilt = mix(tilt, magic.tilt, magic.blend);
      yaw = mix(yaw, magic.yaw, magic.blend);
    }
    axis.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
    if (s) {
      normal.set(sin(s.yaw) * cos(s.tilt), sin(s.tilt), cos(s.yaw) * cos(s.tilt));
      // Slerp between unit axes so the tip never shortens when drawing
      // the pole behind the shoulders.
      dir.setFromUnitVectors(axis, normal);
      hint.identity().slerp(dir, b);
      axis.applyQuaternion(hint).normalize();
    }
    const sway = step * 0.062 * (1 - b);
    const gap = 0.641 - 0.066 * guard - 0.174 * push - 0.09 * high;
    const float = sin(t * 2.195) * 0.023;
    const centre = local.set(
      -0.058 - 0.047 * wind - 0.067 * b,
      1.36 + float + sway + 0.131 * guard + 0.362 * high - 0.063 * b,
      0.406 + 0.049 * guard + 0.052 * wind + 0.091 * push - 0.071 * high,
    );
    if (magic) {
      centre.x += magic.side * magic.blend;
      centre.y += magic.high * magic.blend;
      centre.z += magic.front * magic.blend;
    }
    centre.applyQuaternion(chest.quaternion).add(chest.position);
    centre.z += 0.197 * push;
    guide.set(-1.218, -0.932, -0.684 + 0.177 * run);
    goal.copy(centre).addScaledVector(axis, gap * 0.5);
    gripAt(chest, front, goal, guide, front.grip);
    if (magic) Art.invocation.keepClear(chest, front.grip, axis, 1.194, true);
    guide.set(1.365, -1.038, -0.316);
    goal.copy(front.grip).addScaledVector(axis, -gap);
    gripAt(chest, back, goal, guide, back.grip);
    // Both wrists must lie on the pole even at the limit of the forward
    // arm. Re-project on the line between the *solved* hand positions.
    axis.subVectors(front.grip, back.grip).normalize();
    const curl = s?.mode === "cleave" ? b * ease((s.phase + 1) * 0.892) : 0;
    turn(track, axis, mix(0.194 + guard * 0.894 - 0.921 * b * (swing ? -0.811 : 1), 1.476, curl));
    for (const arm of arms) arm.weapon.quaternion.copy(arm.inverse).multiply(track);
  }
  // Both hands must stay on the shaft. Solve its pitch *after* planting
  // the leading knee. The first contact belongs to the convex cutting
  // edge of the crescent, not the point or the reverse boarding hook.
  const shaft = new T.Matrix4(),
    basis = new T.Matrix4();
  const world = q(),
    rear = v(),
    lead = v(),
    along = v(),
    handle = q();
  function setEdge(c, chest, arms) {
    if (c?.parts?.[0]?.mode !== "cleave") return;
    const s = FrostTechniques.sample(c),
      blend = ease((s.phase - 0.12) / 0.67) * ease((s.blend - 0.29) / 0.6);
    if (!blend) return;
    const body = chest.parent,
      [front, back] = arms;
    front.weapon.getWorldPosition(lead);
    back.weapon.getWorldPosition(rear);
    front.weapon.getWorldQuaternion(handle);
    const gap = lead.distanceTo(rear);
    // The lower hull vertices, in the forward wrist frame. Keep a
    // little air under the cutting edge during approach and recovery.
    const wanted = 0.029 + (1 - s.phase) * 0.663 + (1 - s.blend) * 1.813;
    const pitch = Math.max(
      ...facets.map(
        ([x, y]) =>
          Math.asin(Math.max(-0.931, Math.min(0.931, (wanted - lead.y) / Math.hypot(x, y)))) +
          Math.atan2(x, y),
      ),
    );
    normal.subVectors(lead, rear).setY(0).normalize();
    normal.multiplyScalar(cos(pitch)).setY(sin(pitch));
    along.copy(up).projectOnPlane(normal).normalize();
    move.crossVectors(along, normal);
    hint.setFromRotationMatrix(basis.makeBasis(along, normal, move));
    handle.slerp(hint, blend);
    // Move only the rear elbow. Re-project the shaft onto the solved
    // wrists if the rear shoulder limits its reach during a recoil.
    shaft.copy(body.matrixWorld).invert();
    world.setFromRotationMatrix(shaft);
    goal.copy(lead).addScaledVector(axis.copy(up).applyQuaternion(handle), -gap).applyMatrix4(shaft);
    guide.set(1.365, -1.038, -0.316);
    gripAt(chest, back, goal, guide, back.grip);
    normal.copy(lead).applyMatrix4(shaft).sub(back.grip).normalize();
    axis.applyQuaternion(world);
    handle.premultiply(world).premultiply(hint.setFromUnitVectors(axis, normal));
    front.inverse
      .copy(chest.quaternion)
      .multiply(front.upper.quaternion)
      .multiply(front.lower.quaternion)
      .invert();
    for (const arm of arms) {
      arm.weapon.quaternion.copy(arm.inverse).multiply(handle);
      arm.fist.quaternion.copy(arm.weapon.quaternion);
    }
  }
  const facets = [
    [0.513, 2.418],
    [0.488, 2.554],
    [0.437, 2.688],
    [0, 3.246],
  ];
  function paired(arms, chest, state, studio, t, step, run, guard, weight) {
    const { samples } = state;
    for (let i = 0; i < 2; i++) {
      const arm = arms[i],
        d = i ? 1 : -1;
      const wave = sin(t * 2.131 + d * 0.54) * 0.022;
      const winding = weight * (1 - state.blend);
      const x = studio ? 0.553 : 0.522;
      const y = studio ? 1.216 : 1.117;
      const z = studio ? 0.511 : 0.402;
      const open = (1 - guard) * (1 - winding);
      const drift = run * step * d * open;
      goal.set(
        d * (x - 0.301 * guard + 0.084 * winding),
        y + 0.214 * guard + 0.241 * winding + wave + 0.112 * drift,
        z + 0.071 * guard - 0.066 * winding + 0.236 * drift,
      );
      const held = studio ? 0.652 : 0.624;
      const tilt = (studio ? 0.896 : 0.19) - 0.379 * run + 0.449 * guard + 0.34 * winding;
      const yaw = d * (held - 1.357 * guard + 0.723 * winding) + 0.067 * drift;
      axis.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
      let slice = 0;
      for (const s of samples) {
        if (s.hand !== d) continue;
        const b = s.blend;
        if (!b) continue;
        slice = Math.max(slice, b);
        free.set(s.x, s.y, s.z);
        move.set(
          d * 0.212 + sin(s.yaw) * 0.387,
          1.275 + s.tilt * 0.341 + s.hand * 0.047,
          0.756 * cos(s.yaw * 0.875) + s.shift,
        );
        goal.lerp(move, b);
        normal.subVectors(free, move).normalize();
        dir.setFromUnitVectors(axis, normal);
        hint.identity().slerp(dir, b);
        axis.applyQuaternion(hint);
      }
      guide.set(d * 1.077, -0.891, -0.573);
      gripAt(chest, arm, goal, guide, arm.grip);
      turn(track, axis, (d > 0 ? pi : 0) + d * (-0.37 + 0.337 * slice) - guard * d * 0.726);
      arm.weapon.quaternion.copy(arm.inverse).multiply(track);
    }
  }
  function rig(chest, arms, p, studio) {
    const twin = p.skin === 6;
    const off = arms[1],
      buckler = off.weapon;
    // Keep the actual off-hand item. It is now strapped to the forearm,
    // including its sockets, dye, seal and any campaign ornament.
    buckler.scale.setScalar(0.592);
    buckler.position.set(0.149, -0.232, 0.018);
    buckler.rotation.set(0.21, 1.384, -0.108, "YXZ");
    off.hasShield = false;
    const other = new Form();
    if (twin) {
      saber(other, p);
      if (p.soul) Art.attire.bindSeal(other, p, false);
    }
    off.weapon = mount(off.lower, other, 0, -0.428, 0);
    for (const arm of arms) {
      arm.inverse = q();
      arm.grip = v();
    }
    return (u, t, run, step, legs, body, head) => {
      const action = u.action;
      const guard = action ? Math.max(ease(action.guard * 3.46), ease(action.recoil)) : 0;
      const weight = action?.held ? ease(0.29 + 0.71 * action.weight) : 0;
      let c = u.cut;
      if (!c && u.showCut) {
        c = FrostTechniques.timeline(p.skin, u.combo ?? 0, 1);
        c.age = (1 - sat(u.swing / 0.32)) * c.life;
      }
      const post = stance(c, chest, legs, body, head, t, step, run, guard, weight, u.dash > 0 ? 1 : 0, twin);
      const hold = twin ? paired : holdPole;
      hold(arms, chest, post, studio, t, step, run, guard, weight);
    };
  }
  function raise(arms, chest, t, step, run, magic) {
    holdPole(arms, chest, { strongest: null, blend: 0 }, false, t, step, run, 0, 0, magic);
  }
  return { halberd, twins, rig, setEdge, raise };
})();
