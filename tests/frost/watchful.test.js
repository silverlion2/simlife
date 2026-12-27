"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const Art = { physique: { body: { head: 2.274 } } };
vm.runInNewContext(fs.readFileSync(require.resolve("../../js/frost/watchful"), "utf8"), { Art });
function rider(id = 0, foe = { x: 2, z: 3, hp: 22 }) {
  const head = { parent: { rotation: { x: 0, y: 0 } }, rotation: { x: 0, y: 0 } };
  const unit = { x: 0, z: 0, angle: 0, hp: 15 };
  const g = { lock: foe, enemies: [foe], zone: 1, h: unit, time: 0 };
  const look = Art.watchful(head, id);
  function pose(t) {
    head.rotation = { x: 0, y: 0 };
    g.time = t;
    look(unit, t, g);
    return head.rotation;
  }
  pose(0);
  return { pose, g, unit, foe };
}
test("The neck follows a fixed target at the same speed on slow and high refresh monitors", () => {
  for (let id = 0; id < 7; id++) {
    const samples = [];
    for (const rate of [15, 30, 60, 120, 144]) {
      const { pose } = rider(id);
      let frame;
      for (let k = 1; k <= rate; k++) frame = pose(k / rate);
      assert.ok(frame.x > 0 && frame.y > 0.38 && frame.y < 0.55);
      samples.push(frame.y);
    }
    for (const yaw of samples) assert.ok(Math.abs(yaw - samples[0]) < 1e-9);
  }
});
test("The face turns gradually across a switch, lifts toward a giant and lowers toward a small enemy", () => {
  const { foe, g, pose } = rider(1);
  const first = pose(0.2);
  const giant = { x: -2, z: 2, hp: 30, kind: 2 };
  g.enemies.push(giant);
  g.sight = giant;
  const locked = pose(0.4);
  assert.ok(locked.y >= first.y);
  g.lock = null;
  assert.deepEqual(pose(0.4), locked);
  assert.ok(pose(0.42).y > 0);
  const next = pose(0.61);
  assert.ok(next.y < -0.27 && next.x < -0.09);
  g.sight = foe;
  foe.creature = 2;
  assert.ok(pose(0.86).x > 0.12);
});
test("Cover, behind, downed, distant, hidden and unrelated targets do not turn the head", () => {
  for (const change of [
    ({ foe }) => (foe.hp = 0),
    ({ foe }) => (foe.z = -0.24),
    ({ foe }) => (foe.z = 15),
    ({ foe }) => (foe.shield = true),
    ({ foe }) => (foe.veiled = true),
    ({ g }) => (g.clearSight = () => false),
    ({ g }) => (g.enemies.length = 0),
  ]) {
    const r = rider();
    change(r);
    for (let k = 0; k < 30; k++) assert.deepEqual(r.pose(k / 30), { x: 0, y: 0 });
  }
});
test("A hit, movement skill, wind-up, reset or rewound pose has sole ownership of the neck", () => {
  for (const name of [
    "dash",
    "stun",
    "cut",
    "action",
    "bowSnap",
    "fall",
    "spell",
    "change",
    "reaction",
    "resistance",
  ]) {
    const { pose, unit } = rider();
    assert.ok(pose(0.23).y > 0.2);
    unit[name] = 1;
    assert.deepEqual(pose(0.25), { x: 0, y: 0 });
    delete unit[name];
    assert.ok(pose(0.49).y > 0.1);
    assert.deepEqual(pose(0.1), { x: 0, y: 0 });
    assert.ok(pose(0.25).y > 0.1);
    assert.deepEqual(pose(1.1), { x: 0, y: 0 });
  }
});
