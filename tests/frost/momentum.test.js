"use strict";
// Check the pose clock separately from the live geometry and WebGL tests.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const file = require.resolve("../../js/frost/momentum");
const Art = {};
vm.runInNewContext(fs.readFileSync(file, "utf8"), { Art }, { filename: file });
const { PI, abs, sin, cos, atan2 } = Math;
const arc = (a, b) => atan2(sin(a - b), cos(a - b));
const vec = () => ({ x: 0, y: 0, z: 0 });
const joint = () => ({ position: vec(), rotation: vec() });

function rig(profile = { hero: true }) {
  const arm = (hasShield) => ({ upper: joint(), lower: joint(), weapon: joint(), hasShield });
  const actor = { userData: {}, scale: { y: 1 } };
  const bones = [joint(), joint(), joint(), [arm(false), arm(true)]];
  const motion = Art.momentum.bind(actor, profile, 4, ...bones);
  const u = { x: 0, z: 0, angle: 0 };
  const g = { zone: 0, h: u };
  const sample = (t, yaw) => {
    u.angle = yaw;
    const result = motion.face(u, t, g);
    assert.equal(u.angle, yaw, "posing changed the attack bearing");
    return result;
  };
  return { u, g, actor, bones, sample, motion };
}

test("about-face follows the same curve at 30, 60, 120 and 240 Hz, including repeated samples", () => {
  let reference;
  for (const hz of [30, 60, 120, 240]) {
    const { sample } = rig();
    let prev = sample(0, 0);
    const curve = [];
    for (let i = 1; i <= hz / 2; i++) {
      const t = i / hz;
      const yaw = sample(t, PI);
      assert.equal(sample(t, PI), yaw, "advanced a frozen frame");
      const delta = arc(yaw, prev);
      assert.ok(delta >= -1e-8 && delta < 26 / hz, "reverse, overshoot or snap " + delta);
      if (!(i % (hz / 30))) curve.push(yaw);
      prev = yaw;
    }
    assert.ok(abs(arc(PI, prev)) < 0.001);
    if (!reference) reference = curve;
    curve.forEach((v, i) => assert.ok(abs(v - reference[i]) < 1e-10));
  }
});

test("crossing the angular seam goes the short way and reversing twice preserves momentum", () => {
  const { sample } = rig();
  const from = sample(0, PI - 0.061);
  const first = sample(0.015, -PI + 0.062);
  assert.ok(arc(first, from) > 0 && arc(first, from) < 0.042);
  const next = sample(0.03, -2.1);
  const back = sample(0.033, PI - 0.22);
  assert.ok(arc(back, next) > 0, "abruptly reversed angular velocity");
  assert.ok(arc(sample(0.15, PI - 0.22), back) < 0);
});

test("locks, prepared attacks, contact and teleports use the authoritative angle", () => {
  const { sample, g, u, actor } = rig();
  sample(0, 0);
  let t = 0;
  for (const k of ["action", "wind", "cut", "spell", "fall", "reaction", "stun", "change"]) {
    assert.ok(abs(arc(sample(t += 1 / 60, 0.9), 0.9)) > 0.5);
    u[k] = 1;
    assert.equal(sample(t += 1 / 60, -1), -1, k);
    delete u[k];
  }
  actor.userData.bind = {};
  assert.equal(sample(t += 1 / 60, 1.2), 1.2);
  delete actor.userData.bind;
  g.zone++;
  assert.equal(sample(t += 1 / 60, 0), 0);
  u.x += 4;
  assert.equal(sample(t += 1 / 60, -1.7), -1.7);
  g.h = { ...u };
  assert.equal(sample(t, 1.1), 1.1);
  assert.equal(sample(t - 1, -0.1), -0.1);
  assert.equal(sample(t, 1), 1);
  u.squad = { rate: -1.235 };
  assert.equal(sample(t + 0.02, -0.41), -0.41, "double-filtered a sentry step");
});

test("turning to strike follows stroke age and yields immediately to unexpected contact", () => {
  function read(hz, early = false) {
    const { u, g, sample } = rig();
    const cut = { id: 0, age: 0, wind: 0.087, half: 0.05, taken: new Set() };
    sample(0, 0);
    u.cut = cut;
    g.art = { cut };
    Art.momentum.forecast(cut, 0.08);
    const curve = [];
    let prev = 0;
    for (let i = 0; i <= hz / 10; i++) {
      const t = i / hz;
      cut.age = t;
      if (early && t >= 0.04) cut.bite = { at: 0.04 };
      const value = sample(t, PI);
      assert.equal(value, sample(t, PI), "double draw advanced the attack");
      if (cut.bite || t >= 0.08) assert.equal(value, PI, "wrong contact direction");
      else if (i > 0) {
        assert.ok(value > prev && value <= PI);
        assert.ok(value - prev < 56 / hz);
      }
      if (!(i % (hz / 60))) curve.push(value);
      prev = value;
    }
    return curve;
  }
  assert.deepEqual(read(60), read(120));
  assert.deepEqual(read(60, true), read(240, true));
});

test("evasion unloads before touchdown without reversing the actor in one frame", () => {
  const { dive } = Art.momentum;
  assert.equal(dive(undefined), 0);
  assert.equal(dive(-0.01), 0);
  assert.equal(dive(0.18), 0);
  assert.equal(dive(0.09), 1);
  const { sample, u } = rig();
  let at = sample(0, 0), load = 0;
  for (let i = 1; i <= 11; i++) {
    u.dash = 0.18 - i / 60;
    const yaw = sample(i / 60, -PI);
    assert.ok(abs(arc(yaw, at)) < 0.58);
    assert.ok(abs(dive(u.dash) - load) < 0.353);
    at = yaw;
    load = dive(u.dash);
  }
  assert.ok(abs(arc(at, -PI)) < 0.11);
  assert.equal(load, 0);
});

test("support changes shoulders, with the shield taking a shorter swing than the blade", () => {
  function step(phase) {
    const { motion, u, bones, sample } = rig();
    sample(0, 0);
    motion.carry(u, { run: 1, vx: 0, vz: 6, pace: 6, phase, duty: 0.46 }, 0);
    return bones;
  }
  const [belt, upper, , arms] = step(0.23);
  const [other, opposite] = step(0.73);
  assert.ok(belt.position.x * other.position.x < 0);
  assert.ok(upper.rotation.y * opposite.rotation.y < 0);
  assert.ok(arms[0].upper.rotation.x * arms[1].upper.rotation.x < 0);
  assert.ok(abs(arms[0].upper.rotation.x) > abs(arms[1].upper.rotation.x));
});

test("an unblocked hit loads the knee after contact and unwinds before the next action", () => {
  function pose(age, extra = {}, profile = { hero: true }) {
    const { bones, motion, u, g, sample } = rig(profile);
    u.reaction = { span: 0.213, life: 0.213 - age,
      hit: { side: 0.8, force: 0.9, defender: true, forward: -0.7 } };
    Object.assign(u, extra);
    sample(1 + age, 0);
    motion.follow(u, 1 + age, g, { run: 0 });
    return bones;
  }
  const neutral = pose(0);
  const [belt, chest, head, arms] = pose(0.09);
  assert.ok(belt.position.y < -0.078 && belt.position.x > 0.01);
  assert.ok(chest.rotation.y > 0.05 && head.rotation.y < 0);
  assert.ok(arms[0].upper.rotation.z * arms[1].upper.rotation.z < 0);
  assert.deepEqual(pose(0.213), neutral);
  for (const interrupt of [{ action: {} }, { spell: {} }, { cut: {} }, { dash: 0.11 }])
    assert.deepEqual(pose(0.09, interrupt), neutral);
  assert.deepEqual(pose(0.09, {}, { hero: true, bow: true })[3], neutral[3]);
});
