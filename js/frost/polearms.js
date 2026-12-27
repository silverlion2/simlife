"use strict";
// A shipwright's halberd and a pair of curved short swords. Local +Y runs
// down the shaft from the forward grip to the point. The rear grip is free
// to slide between the leather bands during a committed thrust.
Art.polearms = (() => {
  const { T, Form, alloy, pi } = Art;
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
    const h = [0, 0.537, 1, 0.886, 0.61, 0.582, 0.511, 0.509, 0];
    const mat = [blue, p.steel, p.edge, black, black, p.steel, blue, polished];
    const row = (i, s) => {
      const [ax, ay, bx, by, height] = shape[i];
      return u.map((t, j) => [ax + (bx - ax) * t, ay + (by - ay) * t, s * height * h[j]]);
    };
    // The cutting edges meet at the physical stop. Close the short
    // tang and tip as well, leaving no gap through a hooked blade.
    for (const i of [0, shape.length - 1]) {
      const a = row(i, 1), b = row(i, -1);
      for (let j = 0; j < mat.length; j++) {
        const cap = [a[j], a[j + 1]];
        if (j + 1 < mat.length) cap.push(b[j + 1]);
        if (j) cap.push(b[j]);
        f.face(mat[j], i ? cap : cap.reverse());
      }
    }
    for (const s of sides) {
      for (let i = 1; i < shape.length; i++) {
        const a = row(i - 1, s),
          b = row(i, s);
        for (let j = 0; j < mat.length; j++) {
          const corners = [a[j], a[j + 1], b[j + 1], b[j]];
          if (s < 0) corners.reverse();
          f.face(mat[j], corners);
          if (p.temper && j === 1 && shape.length === 8 && i >= 2 && i <= 6) {
            // Five strips of the cutting flat are wide enough to carry
            // the marks. Leave the back hook and the spear point clean.
            const [start, count] = [[0, 2], [2, 3], [5, 3], [8, 2], [10, 2]][i - 2];
            for (let k = 0; k < count; k++) {
              const at = s > 0 ? k : count - k - 1;
              Art.attire.strike(f, p, start + k, corners, at / count, (at + 1) / count, true, s);
            }
          }
          if (j !== 5 || i === 1 || i === shape.length - 1) continue;
          // Set the chevrons into the actual two triangles of the hollow
          // rather than a flat plane above a strongly curving short sword.
          const mark = (x, y) => {
            const v = s > 0 ? y : 1 - y;
            const weights = [1 - Math.max(x, v), Math.max(x - v, 0), Math.min(x, v), Math.max(v - x, 0)];
            return [0, 1, 2].map(axis =>
              weights.reduce((a, w, k) => a + w * corners[k][axis], axis === 2 ? s * 0.00063 : 0),
            );
          };
          const leaf = [mark(0.077, 0.29), mark(0.68, 0.56), mark(0.838, 0.813), mark(0.319, 0.697)];
          f.face(p.inlay, s > 0 ? leaf : leaf.reverse());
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
      flame = p.inlay;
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
        [0.899, 0.042],
        [0.904, 0],
      ],
      1,
      14,
    );
    Art.armaments.collar(f, rim, 2.616, 0.084, 0.039, 14);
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
      [-0.304, 2.691, -0.423, 2.818, 0.041],
      [-0.596, 2.875, -0.603, 2.886, 0.007],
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
    crest(f, steel, rim, gem, 0, 2.384, 0.12, 0.138, 8);
    Art.attire.peen(f, p, 0, 2.384, -0.142, 0.096);
    if (!p.field) f.glow(0, 2.375, 0, gem, 0.723, 0.42);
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
    for (const d of sides) f.rock(p.inlay, 0, -0.17, 0.041 * d, 0.052, 0.071, 0.027);
    edge(f, p, Art.sabers.sections);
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
      leaf(f, rim, steel, [-0.071, 0.197, 0.015 * s], [-0.184, 0.427, 0], 0.051, p.inlay);
      leaf(f, rim, blue, [0.009, 0.223, 0.031 * s], [0.128, 0.417, 0], 0.034);
      if (s > 0) crest(f, steel, rim, gem, 0, 0.229, 0.063, 0.091, 6);
      else Art.attire.peen(f, p, 0, 0.229, -0.079, 0.059);
    }
    f.sweep(rim, [
      [0.135, 0.169, 0, 0.012],
      [0.168, 0.045, 0, 0.021],
      [0.159, -0.087, 0, 0.019],
      [0.069, -0.153, 0, 0.021],
      [0, -0.143, 0, 0.009],
    ]);
    f.sweep(Art.hide(cloth), [
      [0.135, 0.169, 0, 0.009],
      [0.142, 0.03, 0, 0.013],
      [0.12, -0.091, 0, 0.011],
      [0.073, -0.148, 0, 0.009],
    ]);
    for (const [x, y] of [[0.135, 0.169], [0.069, -0.153]])
      f.rod(blue, x, y, 0, 0.023, 0.047, 0.023, pi / 2);
    if (!p.field) f.glow(0, 0.21, 0, gem, 0.477, 0.343);
    Art.attire.socketMarks(f, p, 0, 0.34, 0.047);
    Art.attire.ballast(f, p);
  }
  // Only one blade appears on an arm. The turntable and the inventory
  // portrait show the matched pair with the two edges facing away.
  function twins(f, p, stand, field = false) {
    if (!stand) return saber(f, p);
    for (const side of sides) {
      const a = new Form();
      saber(a, p);
      Art.attire.bindSeal(a, p, false);
      if (field) {
        // The crossed blades on the wall stand hang at different depths.
        // Open the pair on the ground so both guards have real support.
        const blade = mount(f.group, a, -side * 0.371, 0, 0);
        blade.rotation.set(0, side === 1 ? pi : 0, side * 0.207, "ZXY");
        continue;
      }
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
  // The shield is strapped to the rear vambrace. Let the forearm turn
  // outward with the elbow instead of drawing the rim across the ribs.
  // Counter-rotate the wrist so neither palm slips along the stave.
  function rollGuard(arm, factor = 1) {
    hint.copy(arm.upper.quaternion).multiply(arm.lower.quaternion).invert();
    local
      .set(0, -0.121, 0)
      .applyQuaternion(arm.lower.quaternion)
      .add(arm.lower.position)
      .applyQuaternion(arm.upper.quaternion)
      .add(arm.upper.position);
    normal.set(local.x, 0, local.z).normalize().applyQuaternion(hint);
    const angle = Math.atan2(-normal.z, Math.max(0.175, normal.x));
    const twist = Math.max(-1.291, Math.min(1.291, angle));
    roll.setFromAxisAngle(up, twist * factor);
    arm.lower.quaternion.multiply(roll);
    arm.inverse.premultiply(roll.invert());
    arm.weapon.quaternion.premultiply(roll);
    arm.fist.quaternion.copy(arm.weapon.quaternion);
  }
  // Match the damaging interval of the charge in FrostTechniques.step.
  const start = 0.054,
    finish = 0.371;
  const lifting = (cut) => cut?.special && cut.age < start;
  // When a thrust carries the knight past the selected opponent, the
  // point is already clear before the stance turns back. Let the body
  // follow that turn while the long end rises, after the last possible hit.
  function pivot(u, world) {
    const c = u.cut,
      enemy = world?.sight;
    if (
      !enemy ||
      c.age <= finish ||
      world.lock ||
      u.fall ||
      u.dash > 0 ||
      !c.taken?.has(enemy) ||
      enemy.hp <= 0 ||
      enemy.shield ||
      !world.enemies.includes(enemy)
    )
      return u;
    const x = enemy.x - u.x,
      z = enemy.z - u.z;
    const back = -x * sin(c.angle) - z * cos(c.angle);
    if (back < 0.19) return u;
    const side = x * cos(c.angle) - z * sin(c.angle);
    // The blade returns to the left. Turn the other way to bring the
    // point up over the shoulder instead of circling the whole arena.
    const delta = pi - Math.atan2(side, back);
    const t = sat((c.age - finish) / (c.life - finish));
    const poleFacing = { x: u.x, z: u.z, angle: c.angle + delta };
    return { ...u, angle: c.angle + delta * mix(t, ease(t), 0.41), poleFacing };
  }
  function returning(u) {
    if (u.action?.held) return 1 - ease(Art.measure.prepare(5, u.action.weight));
    const c = u.cut;
    if (!c?.special) return 0;
    if (lifting(c)) return (1 - ease(Art.measure.prepare(5, c.charge))) * (1 - ease(c.age / start));
    return ease((c.age - finish) / (u.poleFacing ? 0.105 : c.life - finish));
  }
  function stance(c, actor, legs, body, head, t, step, run, guard, weight, clench, twin) {
    let strongest = null,
      turn = 0,
      dip = 0,
      drive = 0,
      blend = 0,
      lean = 0;
    const samples = [];
    const flurry = twin && c?.special;
    if (c) {
      for (let i = 0; i < c.parts.length; i++) {
        const s = FrostTechniques.sample(c, i);
        if (!twin && lifting(c)) s.blend = ease(c.age / start);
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
      if (twin && c.wide && samples.length === 2) {
        // A crossed finisher hands the turn to the arriving blade.
        // Giving the returning hand equal weight would turn the chest
        // across the inside edge of its partner at the hand-off.
        const a = samples[0],
          b = samples[1];
        const left = a.blend ** 4,
          right = b.blend ** 4;
        turn = ((a.turn * left + b.turn * right) * blend) / (left + right);
      }
      // Up to three cuts overlap during the flurry. Favour the driving
      // shoulder without losing the motion of the two returning hands.
      if (flurry && samples.length > 1) {
        let spin = 0,
          n = 0;
        for (const s of samples) {
          const w = s.blend ** 1.25;
          spin += s.turn * w;
          n += w;
        }
        turn = (spin * blend) / n;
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
    return { blend, strongest, samples, free: false, wide: !!c?.wide, flurry };
  }
  function holdPole(arms, chest, state, studio, t, step, run, guard, weight, magic = null) {
    const [front, back] = arms;
    // A shortened grip slides along the stave only for that stroke.
    front.weapon.position.set(0, front.fist.position.y, 0);
    const { strongest: s, blend: b } = state;
    const swing = s?.mode === "sweep";
    const high = s?.mode === "cleave" ? Math.max(0, -s.phase) : 0;
    const wind = weight * (1 - b);
    const push = s ? s.shift * b : 0;
    // Non-attacking posture. The pole crosses the breastplate diagonally
    // and points away from the head and the front knee during a run.
    let tilt = (studio ? 0.717 : 0.527) - 0.284 * wind - 0.307 * guard + step * 0.069;
    let yaw = (studio ? -0.566 : -1.379) + wind * 1.12 + 0.213 * guard + step * 0.072;
    // At the pier, shoulder the pole between its two leather bands.
    // Feed both hands back toward the butt before a stroke starts.
    const display = state.display || magic?.display || 0;
    if (display) {
      tilt = mix(tilt, 0.571, display);
      yaw = mix(yaw, -1.197, display);
    }
    if (magic) {
      tilt = mix(tilt, magic.tilt, magic.blend);
      yaw = mix(yaw, magic.yaw, magic.blend);
    }
    axis.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
    if (swing && state.free) {
      // The feet and torso turn through the signed angle of the sweep.
      // The shortest 3D arc can pass behind the shoulders on the return,
      // pulling both hands through the breastplate. Follow the same turn
      // as the hips, while retaining the exact full-stroke direction.
      yaw = mix(yaw, s.yaw, b);
      tilt = mix(tilt, s.tilt, b);
      axis.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt));
    } else if (s) {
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
    if (state.free) {
      centre.z += 0.094 * (1 - b);
      if (s?.mode === "cleave") centre.z += 0.036 * b;
    }
    if (magic) {
      centre.x += magic.side * magic.blend;
      centre.y += magic.high * magic.blend;
      centre.z += magic.front * magic.blend;
    }
    if (display) {
      centre.x += 0.058 * display;
      centre.y -= 0.059 * display;
      centre.z += 0.128 * display;
    }
    centre.applyQuaternion(chest.quaternion).add(chest.position);
    centre.z += 0.197 * push;
    guide.set(-1.218, -0.932, -0.684 + 0.177 * run);
    goal.copy(centre).addScaledVector(axis, gap * 0.5);
    gripAt(chest, front, goal, guide, front.grip);
    if (magic || state.free) {
      normal.copy(axis);
      Art.invocation.keepClear(chest, front.grip, axis, 1.194, true);
      // The landing pitch is solved from the crescent's measured hull.
      // Hand the stave back before that solve takes over the stroke.
      if (s?.mode === "cleave") axis.lerp(normal, ease((s.phase + 0.33) / 0.434)).normalize();
    }
    guide.set(1.365, -1.038, -0.316);
    if (state.free) guide.applyQuaternion(chest.quaternion);
    goal.copy(front.grip).addScaledVector(axis, -gap);
    gripAt(chest, back, goal, guide, back.grip);
    // Both wrists must lie on the pole even at the limit of the forward
    // arm. Re-project on the line between the *solved* hand positions.
    axis.subVectors(front.grip, back.grip).normalize();
    const curl = s?.mode === "cleave" ? b * ease((s.phase + 1) * 0.892) : 0;
    turn(track, axis, mix(0.194 + guard * 0.894 - 0.921 * b * (swing ? -0.811 : 1), 1.476, curl));
    for (const arm of arms) arm.weapon.quaternion.copy(arm.inverse).multiply(track);
    if (display) {
      front.weapon.position.set(0, -0.866 * display, 0)
        .applyQuaternion(front.weapon.quaternion).add(front.fist.position);
      rollGuard(back, display);
    } else if (state.free) rollGuard(back);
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
  const facets = [...Art.armaments.pole.edges, [0, 3.246]];
  function paired(arms, chest, state, studio, t, step, run, guard, weight) {
    const { samples } = state;
    const wheel = (state.wide || (state.flurry && state.blend > 0)) && state.free;
    const swing = state.flurry ? ease(state.blend / 0.652) : 1;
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
      if (wheel) {
        hint.identity().slerp(chest.quaternion, swing);
        goal.applyQuaternion(hint).addScaledVector(chest.position, swing);
        axis.applyQuaternion(hint);
      }
      let slice = 0;
      for (const s of samples) {
        if (s.hand !== d) continue;
        const b = s.blend;
        if (!b) continue;
        slice = Math.max(slice, b);
        free.set(s.x, s.y, s.z);
        // At full extension use the exact sampled edge. The withdrawing
        // hand then follows the turning rib cage, instead of lingering
        // behind the spine as the opposite hand finishes the arc.
        const carry = wheel ? (chest.rotation.y - s.turn) * ease((1 - b) / (state.flurry ? 0.53 : 0.312)) : 0;
        const localYaw = wheel ? s.yaw + carry - chest.rotation.y : s.yaw;
        if (carry) free.applyAxisAngle(up, carry);
        move.set(
          d * 0.212 + sin(localYaw) * 0.387,
          1.275 + s.tilt * 0.341 + s.hand * 0.047,
          0.756 * cos(localYaw * 0.875) + s.shift,
        );
        if (wheel) move.applyQuaternion(chest.quaternion).add(chest.position);
        // Fold the inside wrist around the cuirass before crossing the
        // blades. A captured edge still gets the final say in sabers.pose.
        hint.copy(chest.quaternion).invert();
        local.copy(move).sub(chest.position).applyQuaternion(hint);
        if (state.free && local.z < 0.585) {
          local.z = 0.585;
          move.copy(local).applyQuaternion(chest.quaternion).add(chest.position);
        }
        goal.lerp(move, b);
        normal.subVectors(free, move).normalize();
        dir.setFromUnitVectors(axis, normal);
        hint.identity().slerp(dir, b);
        axis.applyQuaternion(hint);
      }
      if (state.free && slice > 0 && slice < 1) {
        // The pommel travels on the inside of the recovering wrist.
        // Trace a shallow arc out from the ribs between the two holds.
        normal.set(0, 0, 1).applyQuaternion(chest.quaternion);
        goal.addScaledVector(normal, 0.334 * slice * (1 - slice));
      }
      guide.set(d * 1.077, -0.891, -0.573);
      if (wheel) guide.applyQuaternion(hint.identity().slerp(chest.quaternion, swing));
      gripAt(chest, arm, goal, guide, arm.grip);
      // Carry the edge with the forearm through a complete turn. The
      // blade axis still follows the attack sample at full extension.
      const carried = state.flurry ? chest.rotation.y * swing * 1.15 : 0;
      turn(track, axis, (d > 0 ? pi : 0) + d * (-0.37 + 0.337 * slice) - guard * d * 0.726 + carried);
      arm.weapon.quaternion.copy(arm.inverse).multiply(track);
      if (wheel && d > 0) rollGuard(arm, swing);
    }
  }
  function rig(chest, arms, p, studio) {
    const twin = p.skin === 6;
    const off = arms[1],
      buckler = off.weapon;
    // Keep the actual off-hand item. It is now strapped to the forearm,
    // including its sockets, dye, seal and any campaign ornament.
    buckler.scale.setScalar(0.592);
    buckler.position.set(twin ? 0.176 : 0.196, twin ? -0.116 : -0.121, 0.018);
    buckler.rotation.set(0.21, 1.384, -0.108, "YXZ");
    off.hasShield = false;
    const other = new Form();
    if (twin) {
      saber(other, p);
      Art.attire.bindSeal(other, p, false);
    }
    off.weapon = mount(off.lower, other, 0, off.fist.position.y, 0);
    for (const arm of arms) {
      arm.inverse = q();
      arm.grip = v();
    }
    return (u, t, run, step, legs, body, head) => {
      const action = u.action;
      const guard = action ? Math.max(ease(action.guard * 3.46), ease(action.recoil)) : 0;
      const charging = action?.held || (twin ? u.cut?.special && u.cut.age < 0.048 : lifting(u.cut));
      const power = charging ? (action?.weight ?? u.cut?.charge ?? 0) : 0;
      const raised = !charging ? 0 : twin ? Art.measure.twinLift(u) : ease(Art.measure.prepare(5, power));
      const weight = charging ? ease(0.29 + 0.71 * power) * raised : 0;
      let c = u.cut;
      if (!c && u.showCut) {
        c = FrostTechniques.timeline(p.skin, u.combo ?? 0, 1);
        c.age = (1 - sat(u.swing / 0.32)) * c.life;
      }
      const post = stance(c, chest, legs, body, head, t, step, run, guard, weight, u.dash > 0 ? 1 : 0, twin);
      post.free =
        !studio &&
        !u.showCut &&
        !u.fall &&
        !guard &&
        !u.spell &&
        !c?.fixture &&
        !c?.crossing &&
        !(twin ? Art.sabers : Art.staffwork).tracked(c);
      if (studio && !twin) post.display = sat(u.displayPole ?? u.pierRelax ?? 0);
      const hold = twin ? paired : holdPole;
      hold(arms, chest, post, studio, t, step, run, guard, weight);
    };
  }
  function raise(arms, chest, t, step, run, magic) {
    holdPole(arms, chest, { strongest: null, blend: 0 }, false, t, step, run, 0, 0, magic);
  }
  return { halberd, twins, rig, pivot, lifting, returning, setEdge, raise, rollGuard };
})();
