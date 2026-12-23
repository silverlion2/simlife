"use strict";
// Close-order ready poses. Test the idle blade's finite projection against
// nearby bodies before turning the wrist. A dash, attack, spell or guard
// always retains its own trajectory. This never moves a hit box.
Art.measure = (() => {
  const { T } = Art;
  const { cos, sin, max, min, hypot } = Math;
  const sat = (x) => min(1, max(0, x)),
    ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
  const v = () => new T.Vector3(),
    q = () => new T.Quaternion();
  const down = v().set(0, -1, 0),
    up = v().set(0, 1, 0);
  const hand = v(),
    current = v(),
    axis = v(),
    rod = v(),
    elbow = v(),
    armLine = v(),
    grip = v(),
    next = v(),
    normal = v();
  const base = q(),
    start = q(),
    track = q(),
    inv = q(),
    turned = q();
  const ranges = [
    [-0.241, 1.691, 0.105],
    [-0.276, 1.457, 0.266],
    [-0.29, 1.476, 0.267],
    [-1.057, 1.001, 0.251],
    [-1.174, 1.586, 0.248],
    [-0.998, 2.9, 0.132],
    [-0.249, 1.14, 0.127],
  ];
  function project(a, upper, grasp, frame) {
    base.copy(upper.quaternion).multiply(a.upper.quaternion);
    grasp.copy(a.upper.position).applyQuaternion(upper.quaternion).add(upper.position);
    grasp.addScaledVector(armLine.copy(down).applyQuaternion(base), 0.416);
    base.multiply(a.lower.quaternion);
    grasp.addScaledVector(armLine.copy(down).applyQuaternion(base), 0.428);
    frame.copy(base).multiply(a.weapon.quaternion);
  }
  function near(g, unit, id, side) {
    const sn = sin(unit.angle),
      cs = cos(unit.angle);
    const [lo, hi, thick] = ranges[id];
    let pressure = 0,
      angle = 0,
      weight = 0;
    rod.copy(up).applyQuaternion(start);
    const d2 = max(1e-5, rod.x * rod.x + rod.z * rod.z);
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield) continue;
      const dx = e.x - unit.x,
        dz = e.z - unit.z;
      if (dx * dx + dz * dz > 23) continue;
      const x = dx * cs - dz * sn,
        z = dz * cs + dx * sn;
      const radius = FrostPhysics.profile(g, e)[0];
      if (x * side < -0.479 - radius || z < -0.539 - radius) continue;
      const u = x - hand.x,
        w = z - hand.z;
      const along = max(lo, min(hi, (rod.x * u + rod.z * w) / d2));
      const gap = hypot(u - rod.x * along, w - rod.z * along) - thick - radius;
      const yaw = Math.atan2(side * x, z);
      const lateral = ease((yaw + 0.154) / 0.494) * (1 - ease((yaw - 1.693) / 0.695));
      const distance = hypot(x, z) - radius;
      const extent = id === 5 ? 2.427 : id < 3 ? 1.95 : 1.481;
      const avoid = ease((extent + 0.534 - distance) / 0.691) * lateral;
      const level = max(avoid, ease((0.473 - gap) / 0.451));
      pressure = max(pressure, level);
      const own = (level * level) / (0.2 + distance * distance);
      weight += own;
      angle += own * yaw;
    }
    return { pressure, angle: weight ? angle / weight : 0 };
  }
  function ready(u, g, upper, arms, id) {
    if (
      !g ||
      g.town ||
      !g.enemies?.length ||
      u.showCut ||
      u.fall ||
      u.dash > 0 ||
      u.castTime > 0 ||
      u.action ||
      u.spell ||
      u.stun > 0 ||
      (u.swing > 0 && !u.cut)
    )
      return;
    let free = 1;
    if (u.cut?.parts && !u.cut.crossing) {
      for (let i = 0; i < u.cut.parts.length; i++) free *= 1 - FrostTechniques.sample(u.cut, i).blend;
    }
    if (free < 0.001) return;
    settle(u, g, upper, arms, id, 0, free);
    if (id === 6) settle(u, g, upper, arms, id, 1, free);
  }
  function settle(u, g, upper, arms, id, index, free) {
    const a = arms[id === 3 ? 1 : index],
      side = id === 3 || index ? 1 : -1;
    const item = arms[index].weapon;
    project(a, upper, hand, start);
    if (id === 3) start.copy(base).multiply(item.quaternion);
    const { pressure, angle } = near(g, u, id, side);
    const f = free * pressure;
    if (f <= 0.001) return;
    // Move the palm slightly behind the elbow. Keep the crossguard on
    // the far side of the bracer and project the haft away from the cheek.
    if (id === 5) return post(arms, upper, f);
    current.copy(hand);
    const turn = ease((angle - 0.912) / 0.416);
    const a0 = 1.657 - 1.416 * turn;
    const dist = (id === 3 ? 0.509 : 0.539) + 0.035 * Math.abs(turn * 2 - 1);
    next.set(side * sin(a0) * dist, 1.266 + (id === 3 ? 0.112 : 0.037), cos(a0) * dist);
    current.lerp(next, f);
    elbow.set(side * 1.41, -0.474, -1.116);
    Art.longarms.grasp(a, upper, current, elbow, grip, inv);
    normal.set(side * (0.039 - 0.09 * turn), 1, id === 4 ? 0.024 : -0.147 + 0.284 * turn).normalize();
    turned.setFromUnitVectors(up, normal);
    if (id === 3) turned.multiply(base.setFromAxisAngle(up, angle + 1.442));
    else turned.multiply(base.setFromAxisAngle(up, id === 0 || id === 6 ? side * a0 : -angle));
    axis.copy(rod).lerp(normal, f).normalize();
    turned.slerp(start, 1 - f);
    armLine.copy(up).applyQuaternion(turned);
    track.setFromUnitVectors(armLine, axis);
    item.quaternion.copy(inv).multiply(track).multiply(turned);
  }
  const rear = q(),
    mate = v(),
    result = v();
  function post(arms, upper, f) {
    project(arms[1], upper, mate, rear);
    next.set(-0.262, 1.692, 0.444);
    current.copy(hand).lerp(next, f);
    Art.longarms.grasp(arms[0], upper, current, elbow.set(-1.41, -0.47, -0.813), grip, inv);
    normal.set(-0.362, 0.925, 0.041).normalize();
    next.addScaledVector(normal, -0.634);
    mate.lerp(next, f);
    Art.longarms.grasp(arms[1], upper, mate, elbow.set(1.386, -0.816, -0.444), result, rear);
    axis.subVectors(grip, result).normalize();
    track.setFromUnitVectors(rod, axis).multiply(start);
    arms[0].weapon.quaternion.copy(inv).multiply(track);
    arms[1].weapon.quaternion.copy(rear).multiply(track);
  }
  return { ready };
})();
