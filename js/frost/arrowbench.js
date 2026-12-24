"use strict";
// A polished sample and a movable target fit the same orthographic
// turntable. All visible heads use the live equipment mesh. The proof
// is a magnified slow-motion illustration of the selected contact.
Art.arrowBench = ({ id, target, angle, ordinal }) => {
  const { T, Form, pi, tau, alloy, chased, hide, tile } = Art;
  const { sin, cos, min, max } = Math;
  const finish = FrostFletching.styles[id],
    tint = alloy(finish.color);
  const steel = alloy(0x70829b),
    brass = alloy(0xbc863e),
    light = alloy(0xf4d799);
  const iron = alloy(0x344259),
    black = alloy(0x1a2132),
    wood = tile(0, 0x805332);
  const root = new T.Group(),
    studio = new T.Group(),
    proof = new T.Group();
  const C = FrostFletching;
  const flight = C.launch(id, ordinal === 2 ? 4 : ordinal ? 3 : 1, ordinal === 2);
  const verdict = C.trial(id, target, angle, flight.count);
  const lathe = new Form();
  lathe.turn(
    iron,
    0,
    0,
    0,
    [
      [0, 0.48],
      [0.056, 0.5],
      [0.09, 0.448],
      [0.106, 0.406],
      [0.26, 0.326],
      [0.32, 0.317],
      [0.382, 0.22],
      [0.388, 0],
    ],
    1,
    40,
  );
  lathe.turn(
    brass,
    0,
    0,
    0,
    [
      [0.1, 0.404],
      [0.139, 0.416],
      [0.17, 0.39],
      [0.175, 0.37],
    ],
    1,
    40,
  );
  lathe.rod(chased(0x80562e), 0, 0.622, 0, 0.232, 0.651, 0.232);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    lathe.rod(light, 0.32 * sin(a), 0.26, 0.32 * cos(a), 0.045, 0.148, 0.045, 0.11, a, 0, 6);
  }
  for (const y of [0.298, 0.414, 0.741, 0.863])
    lathe.hoop(y > 0.4 ? tint : light, 0, y, 0, y > 0.4 ? 0.111 : 0.307, 0.018, pi / 2);
  for (let i = 0; i < 17; i++) {
    const a = (5.99 * i) / 17,
      t = a + 0.365;
    lathe.beam(
      i % 3 ? iron : brass,
      [sin(a) * 0.119, 0.447 + i * 0.017, cos(a) * 0.119],
      [sin(t) * 0.119, 0.464 + i * 0.017, cos(t) * 0.119],
      0.024,
    );
  }
  const jewel = lathe.bake(),
    show = new Form();
  Art.arrowhead(show, id);
  const head = show.bake();
  head.rotation.x = -pi / 2;
  head.position.y = 2.568;
  head.scale.setScalar(7.06);
  studio.add(head, jewel);
  const base = new Form(),
    pad = new Form();
  base.turn(
    iron,
    0,
    0,
    0,
    [
      [0, 0.837],
      [0.088, 0.814],
      [0.149, 0.706],
      [0.166, 0.615],
      [0.254, 0.532],
      [0.355, 0.556],
      [0.364, 0],
    ],
    1,
    24,
  );
  for (const [r, y] of [
    [0.801, 0.088],
    [0.55, 0.285],
  ])
    base.hoop(brass, 0, y, 0, r, 0.026, pi / 2);
  const face =
    target === 1
      ? wood
      : target === 2
        ? chased(0x8192a9)
        : target === 3
          ? alloy(0x3092c8)
          : hide(target === 4 ? 0x854329 : 0xa5572b);
  pad.turn(
    black,
    0,
    0,
    0,
    [
      [-0.39, 0],
      [-0.381, 0.52],
      [-0.345, 0.672],
      [-0.28, 0.71],
      [-0.214, 0.7],
      [-0.18, 0.65],
    ],
    1,
    24,
  );
  pad.rod(face, 0, -0.093, 0, 1.349, 0.184, 1.349, 0, 0, 0, 28);
  for (const d of [-0.244, -0.032]) pad.hoop(brass, 0, d, 0, 0.675, 0.036, pi / 2);
  for (const r of [0.172, 0.428, 0.612]) pad.hoop(light, 0, 0.004, 0, r, 0.006, pi / 2, 0, 0, 36);
  if (target === 4) for (const sign of [-1, 1]) pad.box(steel, 0.426 * sign, 0.03, 0, 0.318, 0.072, 0.508);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    pad.rod(iron, 0.578 * sin(a), 0, 0.578 * cos(a), 0.062, 0.039, 0.062, 0, 0, 0, 6);
  }
  const block = pad.bake(),
    tip = FrostFX.surface.arrow(1, id),
    tail = FrostFX.surface.arrow(2, id);
  const slope = (angle * pi) / 180,
    scale = 1.745;
  // Change the direction of the shot, never the collider's surface.
  const from = new T.Vector3(-sin(slope), cos(slope), 0),
    start = new T.Vector3(0.243 * sin(slope), 0.869, 0);
  const stand = base.bake();
  stand.position.x = start.x;
  proof.add(stand, block, tip, tail);
  root.add(studio, proof);
  studio.visible = true;
  proof.visible = false;
  const fall = verdict.result === "split",
    bounce = verdict.result === "glance" || verdict.result === "rebound",
    pass = verdict.result === "exit";
  const pose = (u) => {
    const f = u.shot;
    studio.visible = f == null || f >= 1;
    proof.visible = !studio.visible;
    if (studio.visible) return;
    // The support ring compresses and recovers after the tip arrives.
    const time = f - 0.309,
      age = max(0, time),
      speed = flight.speed * 0.235;
    const load = verdict.force * Math.exp(-10 * age) * sin(age * 37) * 0.075;
    const baseline = 0.198 * scale;
    block.position.copy(start);
    block.position.y -= load;
    block.rotation.z = -load * 0.687 * sin(slope);
    block.updateMatrixWorld(true);
    const push = pass ? age * speed : min(1, age * 14) * verdict.depth * scale;
    const tilt = fall || bounce ? 0 : Math.exp(-11 * age) * sin(age * 52) * 0.042;
    for (const item of [tip, tail]) {
      const stub = item === tip;
      item.visible = true;
      item.scale.setScalar(scale);
      item.rotation.z = slope + tilt;
      item.position.copy(block.position).addScaledVector(from, baseline + max(0, -time) * speed - push);
      if (time > 0 && (fall || bounce)) {
        const dx = fall ? (stub ? -0.565 : 1.91) : sin(slope) * speed * 0.887;
        const dy = fall ? (stub ? 0.576 : 2.39) : 2.147;
        // Rotate the fragment around its centre, keeping the snapped
        // ends together exactly at the moment of separation.
        const lever = scale * (fall ? (stub ? 0.145 : 0.681) : 0.394);
        const turn = fall ? (stub ? -7.65 : 4.037) : 2.909;
        item.rotation.z += turn * age;
        item.position.addScaledVector(from, lever);
        item.position.x += age * dx + lever * sin(item.rotation.z);
        item.position.y += age * (dy - 5.448 * age) - lever * cos(item.rotation.z);
        if (age > 0.314) item.visible = false;
      }
      if (pass && age > 0.315) item.visible = false;
    }
  };
  root.userData.pose = pose;
  return root;
};
