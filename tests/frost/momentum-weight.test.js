"use strict";
// The pose controller must also work without a renderer, an active
// character save or a frame rate tied to the simulation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = vm.createContext({ AbortController });
for (const filename of [require.resolve("../../vendor/three-180.min"), require.resolve("../../js/frost/momentum")]) {
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  if (!context.Art) context.Art = { T: context.THREE };
}
const { T, momentum } = context.Art;
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const close = (a, b, epsilon = 1e-9) => assert.ok(Math.abs(a - b) < epsilon, a + " versus " + b);
function rig(p = { hero: true }, weapon = 0) {
  const root = new T.Group(), body = new T.Group(), chest = new T.Group(), head = new T.Group();
  const arms = [0, 1].map((i) => {
    const upper = new T.Group(), lower = new T.Group(), hand = new T.Group();
    chest.add(upper);
    upper.add(lower);
    lower.add(hand);
    return { upper, lower, weapon: hand, hasShield: !!i };
  });
  root.add(body);
  body.add(chest);
  chest.add(head);
  const controller = momentum.bind(root, p, weapon, body, chest, head, arms);
  const u = { x: 0, z: 0, angle: 0 };
  const g = { zone: 0, h: u };
  function draw(time, gait = {}, prepare) {
    // As in warrior.pose, sample the old wrists before rebuilding this frame.
    const bearing = controller.face(u, time, g);
    const step = { run: 0, pace: 0, phase: 0.23, duty: 0.46, ...gait };
    root.traverse((o) => {
      o.rotation.set(0, 0, 0);
      o.position.set(0, 0, 0);
    });
    root.rotation.y = bearing;
    controller.carry(u, step, time);
    prepare?.();
    controller.follow(u, time, g, step);
    root.updateMatrixWorld(true);
    const pose = [];
    root.traverse((o) => pose.push(...o.matrixWorld.elements));
    assert.ok(pose.every(Number.isFinite));
    return pose;
  }
  return { root, u, g, draw, arms, head, body, chest };
}

test("the visor leads the belt, a turning grip trails it, a teleport clears the old turn", () => {
  for (const hz of [30, 60, 120, 144, 240]) {
    const { root, u, draw, head, chest, arms } = rig();
    draw(0);
    u.angle = Math.PI;
    let peak = 0, previous = 0;
    const frames = Math.ceil(hz / 2);
    for (let i = 1; i <= frames; i++) {
      const t = i / hz;
      const a = draw(t);
      const yaw = root.rotation.y;
      assert.deepEqual(draw(t), a, "repeated sample changed the pose");
      peak = Math.max(peak, Math.abs(angle(yaw, previous)) * hz);
      previous = yaw;
      if (i === Math.ceil(0.05 * hz)) {
        assert.ok(chest.rotation.y > 0.13);
        assert.ok(head.rotation.y > chest.rotation.y);
        assert.ok(arms[0].weapon.rotation.z < 0);
      }
      if (i === Math.ceil(0.21 * hz))
        assert.ok(Math.abs(arms[0].weapon.rotation.z) > Math.abs(chest.rotation.y));
    }
    assert.ok(peak < 21.1);
    close(previous, Math.PI);
    u.angle = 0;
    draw(0.55);
    u.x = 12;
    assert.deepEqual(draw(0.56), rig().draw(0));
  }
});

test("a shield travels less, a hammer lags a sword, a planted foot carries the body", () => {
  const swing = (id) => {
    const { u, arms, body, chest, draw } = rig({ hero: true }, id);
    const samples = [];
    for (let frame = 0; frame < 60; frame++) {
      const gait = { pace: 6, phase: frame / 60, run: 1, stanceLoad: 0.9 };
      u.z += 0.05;
      draw(frame / 120, gait);
      assert.ok(body.position.x < 0);
      samples.push(arms.map((a) => a.upper.rotation.x));
    }
    draw(0.5, { pace: 6, run: 0.75, stanceLoad: -0.95, launch: 1 });
    const pitch = chest.rotation.x;
    assert.ok(body.position.x > 0);
    draw(0.51, { pace: 6, run: 0.75, brake: 1 });
    assert.ok(pitch - chest.rotation.x > 0.14);
    const peak = (hand) => Math.max(...samples.map((s) => s[hand]));
    assert.ok(peak(1) < 0.8 * peak(0));
    return samples.findIndex((s) => s[0] === peak(0));
  };
  assert.ok(swing(2) > swing(0));
});

test("a missed swing follows a moving target while a caught edge remains on its bearing", () => {
  for (const miss of [true, false]) {
    const { root, u, draw, arms } = rig({ hero: false }, -1);
    u.squad = { rate: 0 };
    draw(0);
    root.userData.bind = { miss };
    u.swing = 0.31;
    u.angle = Math.PI;
    draw(1 / 60, { pace: 6, run: 0.7 });
    if (miss) assert.ok(root.rotation.y > 0 && root.rotation.y < 0.2);
    else close(root.rotation.y, Math.PI);
    close(arms[0].upper.rotation.x, 0);
    u.stun = 0.36;
    draw(2 / 60);
    close(root.rotation.y, Math.PI);
  }
});

test("mouse acquisition turns the halberd in steps while a completed pass keeps its mark", () => {
  for (const key of ["sight", "lock"]) {
    const { u, g, root, draw } = rig({ hero: true, pole: true }, 5);
    draw(0);
    const foe = g[key] = { x: 0.04, z: -5.15 };
    u.angle = Math.atan2(foe.x, foe.z);
    let last = 0;
    for (let tick = 1; tick <= 30; tick++) {
      const t = tick / 60, frame = draw(t);
      const now = root.rotation.y;
      assert.ok(Math.abs(angle(now, last)) < 0.38, "snapped to cursor");
      assert.deepEqual(draw(t), frame);
      last = now;
    }
    close(last, u.angle);
    if (key === "lock") continue;
    u.poleFacing = { angle: u.angle };
    u.cut = { id: 5, special: true };
    u.angle -= 0.19;
    draw(0.52);
    delete u.cut;
    delete u.poleFacing;
    u.angle += 0.19;
    draw(0.54);
    close(root.rotation.y, u.angle);
  }
});

// A close target can change sides just as J is pressed. Supply two
// very different local guards. Check the wrist as well as the belt.
function guardTurn(weapon = 0, angle = Math.PI) {
  const { arms, u, g, draw } = rig({ hero: true }, weapon);
  g.art = {};
  const guard = (t, raised = false) => {
    draw(t, {}, () => {
      for (const [i, arm] of arms.entries()) {
        arm.lower.position.y = -0.42;
        arm.weapon.position.y = -0.41;
        if (raised) continue;
        arm.upper.rotation.set(0.4, 0, i ? 1.02 : -1.33);
        arm.lower.rotation.x = -0.86;
        arm.weapon.rotation.y = 0.43;
      }
    });
    const result = [];
    for (const a of arms) {
      const [shoulder, elbow, grip] = [a.upper, a.lower, a.weapon].map((o) => {
        result.push(...o.quaternion.toArray());
        return o.getWorldPosition(new T.Vector3());
      });
      close(shoulder.distanceTo(elbow), 0.42);
      close(elbow.distanceTo(grip), 0.41);
    }
    return result;
  };
  const initial = guard(0, true);
  const wind = [0.087, 0.112, 0.146, 0, 0, 0, 0.093][weapon];
  const c = { id: weapon, age: 0, combo: 0, wind, half: 0.046, taken: new Set() };
  g.art.cut = u.cut = c;
  u.angle = angle;
  momentum.forecast(c, c.wind * 0.94);
  return { u, c, g, arms, guard, initial };
}

const sameGuard = (a, b) => a.forEach((v, j) => close(v, b[j]));
test("turning into a close cut continues both guarded wrists and gives them back before impact", () => {
  for (const weapon of [0, 1, 2, 6]) {
    const forward = guardTurn(weapon, 0).guard(0);
    for (const hz of [60, 120, 240]) {
      const { c, guard, initial, arms } = guardTurn(weapon);
      sameGuard(guard(0), initial);
      let last = 0;
      for (let j = 1; j <= Math.ceil(hz * c.wind); j++) {
        const t = c.age = j / hz;
        const pose = guard(t);
        sameGuard(guard(t), pose);
        const arc = arms[0].upper.quaternion.angleTo(new T.Quaternion());
        assert.ok(arc >= last - 1e-7 && (arc - last) * hz < 43);
        last = arc;
        if (t >= c.wind * 0.84) sameGuard(pose, forward);
      }
    }
  }
});

test("the guard cannot bleed across a replay seek, teleport or change of combatants", () => {
  const forward = guardTurn(0, 0).guard(0);
  for (const reset of ["skip", "back", "room", "hero", "art", "teleport", "late"]) {
    const { c, g, u, guard } = guardTurn();
    const t = reset === "skip" ? 0.5 : reset === "back" ? -0.05 : 1 / 120;
    c.age = reset === "late" ? 0.03 : 1 / 120;
    if (reset === "room") g.zone++;
    if (reset === "hero") g.h = { ...g.h };
    if (reset === "art") g.art = { cut: c };
    if (reset === "teleport") u.z = 4;
    sameGuard(guard(t), forward);
  }
});

test("an unbroken swing keeps its guard through a light hit but releases on contact or interruption", () => {
  const forward = guardTurn(0, 0).guard(0);
  for (const stop of ["light", "bite", "wall", "victim", "halt", "block", "stun", "push", "swap", "cancel", "fall", "result"]) {
    const { c, g, u, guard } = guardTurn();
    c.age = 1 / 120;
    assert.notDeepEqual(guard(c.age), forward);
    c.age = 2 / 120;
    if (stop === "light" || stop === "block")
      u.reaction = { hit: { defender: true, block: stop === "block" }, span: 0.213, life: 0.18 };
    if (stop === "bite") c.bite = { at: c.age };
    if (stop === "wall") c.wall = true;
    if (stop === "victim") c.taken.add({});
    if (stop === "halt") c.stopped = true;
    if (stop === "stun") u.stun = 0.14;
    if (stop === "push") u.knockZ = 1;
    if (stop === "swap") u.change = true;
    if (stop === "cancel") g.art.cut = null;
    if (stop === "fall") u.fall = 0.02;
    if (stop === "result") g.result = true;
    if (stop === "light") {
      const pose = guard(c.age);
      assert.notDeepEqual(pose, forward);
      sameGuard(guard(3 / 120), pose);
    } else sameGuard(guard(c.age), forward);
  }
});

test("the ranged wind-up seats the weapon before release without advancing a paused draw", () => {
  for (const [id, span] of [[3, 0.097], [4, 0.128]]) {
    for (const hz of [30, 60, 120, 165]) {
      const { u, g, root, draw } = rig({ hero: true }, id);
      draw(0);
      const shot = { id, span, life: span };
      g.art = { volley: { draw: shot } };
      u.angle = Math.PI;
      u.action = { id };
      let last = 0;
      for (let i = 1; i <= Math.ceil(hz * span); i++) {
        const t = Math.min(i / hz, span * 0.95);
        shot.life = span - t;
        const pose = draw(t);
        assert.deepEqual(draw(t), pose);
        assert.ok(root.rotation.y >= last && (root.rotation.y - last) * hz < 48);
        last = root.rotation.y;
      }
      close(last, u.angle);
      g.art.volley.draw = null;
      u.bowSnap = id === 3;
      u.angle = 0.39;
      draw(span);
      close(root.rotation.y, u.angle);
    }
  }
});

test("the first edge of a paired finisher sets the deadline, including a zero-age chase handoff", () => {
  const { u, g, root, draw } = rig({ hero: true }, 6);
  draw(0);
  u.angle = Math.PI;
  draw(1 / 60);
  draw(2 / 60);
  const last = root.rotation.y;
  const first = { wind: 0.093, half: 0.043 }, second = { wind: 0.195, half: 0.043 };
  const cut = u.cut = { id: 6, age: 0, combo: 2, wind: first.wind, half: 0.145, parts: [first, second] };
  g.art = { cut };
  momentum.forecast(cut, 0.073);
  const frame = draw(3 / 60);
  assert.ok(root.rotation.y - last > 0.15 && root.rotation.y - last < 0.4);
  assert.deepEqual(draw(3 / 60), frame);
  cut.age = 0.064;
  draw(3 / 60 + cut.age);
  assert.ok(root.rotation.y < u.angle);
  cut.age = 0.073;
  draw(3 / 60 + cut.age);
  close(root.rotation.y, u.angle);
});

test("taking damage before or during a rear strike preserves its pivot and contact clock", () => {
  for (const id of [0, 1, 2]) for (const hz of [60, 120, 240]) {
    const swing = (struck) => {
      const { u, g, draw, root } = rig({ hero: true }, id);
      draw(0);
      const wind = [0.087, 0.112, 0.146][id], contact = wind * 0.91;
      const cut = { id, age: 0, wind, half: wind * 0.58, taken: new Set() };
      g.art = { cut };
      u.cut = cut;
      u.angle = Math.PI;
      momentum.forecast(cut, contact);
      const curve = [];
      let last = 0;
      for (let i = 1; i <= Math.ceil(contact * hz); i++) {
        const t = cut.age = Math.min(contact, i / hz);
        if (t >= struck) u.reaction = { hit: { defender: true, source: "missile" },
          span: 0.213, life: 0.213 - t + struck };
        const state = JSON.stringify(u), pose = draw(t);
        assert.deepEqual(draw(t), pose, "a frozen strike crept forward");
        assert.equal(JSON.stringify(u), state);
        const yaw = root.rotation.y;
        assert.ok(yaw >= last && yaw - last < 56 / hz, "snapped to the target");
        curve.push(yaw);
        last = yaw;
      }
      close(last, Math.PI);
      return curve;
    };
    const steady = swing(Infinity);
    assert.deepEqual(swing(-0.03), steady);
    assert.deepEqual(swing(1 / 30), steady);
  }
});

test("a live pivot yields to an interrupt, a block, displacement or early contact", () => {
  for (const stop of [
    (u, g) => { g.art.cut = null; },
    (u, g) => { g.art.guard = 0.2; },
    u => { u.reaction.hit.block = true; },
    u => { u.reaction.hit.broken = true; },
    u => { u.reaction.hit.lethal = true; },
    u => { u.cut.bite = { at: u.cut.age }; },
    u => { u.dash = 0.17; },
    u => { u.stun = 0.18; },
    u => { u.knockX = -2.7; },
    u => { u.knockZ = 1.8; },
  ]) {
    const { u, g, draw, root } = rig();
    draw(0);
    u.angle = Math.PI;
    u.cut = { id: 0, age: 1 / 60, wind: 0.087, half: 0.05, taken: new Set() };
    g.art = { cut: u.cut };
    draw(u.cut.age);
    assert.ok(root.rotation.y > 0 && root.rotation.y < 1);
    u.cut.age = 2 / 60;
    u.reaction = { hit: { defender: true }, span: 0.213, life: 0.2 };
    stop(u, g);
    draw(u.cut.age);
    close(root.rotation.y, u.angle);
  }
});

test("the neck yields before the knee and the two hands regain guard separately", () => {
  for (const hero of [true, false]) {
    const { u, draw, arms, body, head, chest } = rig({ hero });
    u.flex = {};
    const neutral = draw(0);
    const hit = { defender: hero, point: { arm: 0, mass: 1, vertical: -0.2 }, side: 0.83,
      forward: -0.45, yaw: 1, force: 1.03 };
    const t = (age) => {
      u.reaction = { hit, span: 0.24, life: 0.24 * (1 - age) };
      return draw(age * 0.24);
    };
    assert.deepEqual(t(0), neutral);
    t(0.17);
    const early = { y: body.position.y, nod: head.rotation.x };
    t(0.43);
    assert.ok(body.position.y < early.y - 0.044 && body.position.x > 0);
    assert.ok(chest.rotation.y > 0 && head.rotation.y < 0 && early.nod > head.rotation.x);
    t(0.52);
    const left = arms[0].weapon.rotation.z, right = arms[1].weapon.rotation.z;
    assert.ok(left < 0 && right > 0 && Math.abs(left) > Math.abs(right));
    t(0.86);
    assert.ok(arms[0].weapon.rotation.z > 0 && arms[1].weapon.rotation.z < 0);
    assert.deepEqual(t(1), neutral);
    for (const key of ["action", "cut", "change", "grip", "fall", "wind"]) {
      u[key] = 1;
      assert.deepEqual(t(0.38), neutral, key);
      delete u[key];
    }
    hit.block = true;
    assert.deepEqual(t(0.38), neutral);
  }
});

test("the supporting knee responds to strike height, mass and direction", () => {
  function take(side, mass, joint) {
    const { root, u, body, draw } = rig({ hero: false }, -1);
    const point = { arm: 0, vertical: -0.1, mass };
    root.userData.contactMarks = new WeakMap([[point, { joint }]]);
    u.flex = {};
    const hit = { point, side, force: 1 };
    const drop = [];
    for (let i = 0; i <= 60; i++) {
      u.reaction = { hit, span: 1, life: 1 - i / 60 };
      draw(i / 60);
      if (i === 28) assert.ok(body.position.x * side > 0);
      drop.push(-body.position.y);
    }
    return { fall: Math.max(...drop), peak: drop.indexOf(Math.max(...drop)) };
  }
  const low = take(0.6, 1, "leg");
  const high = take(-0.6, 1, "head");
  const plate = take(0.6, 2.8, "head");
  assert.ok(low.peak < high.peak - 5);
  assert.ok(plate.fall < 0.68 * high.fall && plate.peak > high.peak);
});
