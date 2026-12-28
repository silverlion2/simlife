"use strict";
// The headless game must make exactly the same rolls with or without
// a fitted skeleton. Only the local response may depend on its skin.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const L = require("../../js/frost/limbs");
const P = require("../../js/frost/physics");
const Load = require("../../js/frost/loadpath");
const { abs, PI, sin, cos } = Math;
const near = (a, b = 0) => assert(abs(a - b) < 1e-9, a + " vs " + b);
const quiet = (arm) => Object.values(arm).every((v) => abs(v) < 1e-10);
const none = Object.freeze({ pitch: 0, turn: 0, roll: 0 });

function strike(arm = 0, angle = 0, speed = 1) {
  return Object.freeze({
    local: 1,
    yaw: 1,
    x: 0,
    z: 0,
    source: "blade",
    point: Object.freeze({
      x: 0, y: 1.45, z: 0.217, arm, angle, speed,
      vertical: 0, push: angle + PI, mass: 1,
      material: "wood", elastic: P.surfaces.wood[0],
    }),
  });
}
function measure(p, joint, side = -1, material = "plate", torque = none) {
  const low = joint === "leg";
  const a = p.point.angle;
  return L.measure({
    ...p.point,
    material,
    elastic: P.surfaces[material][0],
    x: side * 0.349 * cos(a) + 0.297 * sin(a),
    y: low ? 0.37 : 1.65,
    z: 0.297 * cos(a) - side * 0.349 * sin(a),
  }, joint, side, torque);
}
function sample(p, pose, time, subdivisions = 1) {
  const unit = {};
  L.strike(unit, p);
  for (let i = 0; i < subdivisions; i++) L.step(unit, time / subdivisions);
  return L.sample(unit, new WeakMap([[p.point, pose]]));
}

test("a crossed shield recoils at the hand, then the elbow and shoulder of its owner", () => {
  const p = strike();
  const shield = measure(p, "wrist");
  const first = sample(p, shield, 0.012);
  assert(quiet(first.arms[1]));
  assert(first.arms[0].wrist > 0.06);
  near(first.arms[0].flex);
  near(first.arms[0].pitch);
  near(first.nod);
  const elbow = sample(p, shield, 0.034);
  assert(abs(elbow.arms[0].flex) > 0.047 && quiet(elbow.arms[1]));
  near(elbow.arms[0].pitch);
  const shoulder = sample(p, shield, 0.062);
  assert(shoulder.arms[0].pitch > 0.09 && quiet(shoulder.arms[1]));
  assert(sample(p, shield, 0.099).arms[1].pitch > 0.019);
  const forearm = sample(p, measure(p, "elbow"), 0.012);
  assert(abs(forearm.arms[0].flex) > 0.075);
  near(forearm.arms[0].wrist);
  near(forearm.arms[0].pitch);
  const guard = sample(p, measure(p, "shoulder"), 0.012);
  assert(guard.arms[0].pitch > 0.125);
  near(guard.arms[0].wrist);
  near(guard.arms[0].flex);
  assert(quiet(guard.arms[1]));
});

test("head, shoulder, torso, belt and low contact have distinct onset times", () => {
  const p = strike();
  const at = (joint, ms) => sample(p, measure(p, joint), ms * 0.001);
  assert(abs(at("head", 13).nod) > 0.069);
  assert(quiet(at("head", 13).arms[0]));
  near(at("shoulder", 13).nod);
  assert(at("chest", 18).arms.every((a) => a.pitch > 0.06));
  assert(quiet(at("waist", 18).arms[0]));
  assert(at("waist", 35).arms[0].pitch > 0.041);
  assert(quiet(at("leg", 35).arms[0]));
  assert(abs(at("waist", 58).nod) > 0.017);
  near(at("leg", 58).nod);
  assert(abs(at("leg", 88).nod) > 0.05);
});

test("a steel edge rings sooner, a leather backing bends further, and off-axis blows turn the grip", () => {
  const p = strike();
  const peaks = (mat) => {
    let value = 0, when = 0;
    const mark = measure(p, "shoulder", -1, mat);
    for (let ms = 1; ms <= 159; ms++) {
      const pitch = abs(sample(p, mark, ms / 1000).arms[0].pitch);
      if (pitch > value) { value = pitch; when = ms; }
    }
    return { value, when };
  };
  const iron = peaks("plate"), leather = peaks("leather"), cloth = peaks("cloth");
  assert(iron.when < leather.when && leather.when < cloth.when);
  assert(iron.value < leather.value && leather.value < cloth.value);
  for (const [joint, field] of [["shoulder", "roll"], ["elbow", "forearm"], ["wrist", "tilt"]]) {
    const tilt = (n) => {
      const moment = { ...none, turn: n, roll: n };
      const site = measure(p, joint, -1, "plate", moment);
      return sample(p, site, 0.031).arms[0][field];
    };
    assert(tilt(-0.39) + 0.06 < tilt(0) && tilt(0) + 0.06 < tilt(0.39), joint);
    assert(abs(tilt(1e8)) < 0.55);
  }
});

test("separate contacts in one tick survive pause and rotation without entering the simulation state", () => {
  const p = strike(), q = strike(), u = {};
  const marks = new WeakMap([[p.point, measure(p, "wrist")], [q.point, measure(q, "elbow", 1)]]);
  L.strike(u, p);
  L.strike(u, q);
  assert(L.sample(u, marks).arms.every(quiet));
  L.step(u, 0.012);
  const before = JSON.stringify(u);
  const held = L.sample(u, marks);
  assert(held.arms[0].wrist > 0.06 && abs(held.arms[1].flex) > 0.075);
  near(held.arms[1].wrist);
  near(held.arms[0].flex);
  assert.deepEqual(L.sample(u, new WeakMap()), L.sample(u));
  assert(quiet(L.sample(u).arms[0]));
  L.step(u, 0);
  assert.equal(JSON.stringify(u), before);
  assert(!before.includes("material"));
  u.angle = PI;
  assert.deepEqual(L.sample(u, marks), held);
  for (const t of [0.032, 0.08, 0.131, 0.441, 0.719]) {
    const first = sample(p, marks.get(p.point), t);
    for (const rate of [24, 30, 60, 144, 240]) {
      const next = sample(p, marks.get(p.point), t, rate);
      for (const i of [0, 1]) for (const k in first.arms[i]) near(first.arms[i][k], next.arms[i][k]);
      for (const k of ["nod", "bank", "yaw"]) near(first[k], next[k]);
    }
  }
  u.fall = 0.031;
  assert.equal(L.sample(u, marks), null);
  u.fall = 0;
  L.step(u, L.lifetime);
  assert.equal(L.sample(u, marks), null);
});

test("a low check unloads only the struck leg and allows the hips to yield before the upper body", () => {
  function at(age, side, arm, joint, angle = 0) {
    const p = strike(arm, angle);
    const r = { hit: p, span: 0.43, life: 0.43 - age };
    return Load.support(r, angle, 1, measure(p, joint, side));
  }
  for (const d of [-1, 1]) {
    assert.equal(at(0, d, 5, "leg"), null);
    assert.equal(at(0.43, d, 5, "leg"), null);
    assert.equal(at(0.021, d, 5, "shoulder"), null);
    assert.equal(at(0.021, d, 6, "chest"), null);
    const early = at(0.023, d, 5, "leg");
    assert(early.y < -0.021 && early.z < 0);
    near(early.pitch);
    near(early.yaw);
    assert.equal(early.unload, d);
    const low = at(0.102, d, 5, "leg");
    const high = at(0.102, d, 0, "shoulder");
    assert(low.y < high.y && low.pitch > 0 && high.pitch < 0);
    assert(low.yaw * d > 0.051 && high.yaw * d > 0.051);
    near(high.unload);
    for (const a of [-1.14, 2.79, 0.73]) {
      const turn = at(0.102, d, 5, "leg", a);
      for (const key in low) near(low[key], turn[key]);
    }
  }
});

test("the weight of the weapon changes hit stop, never the camera-dependent surface sample", () => {
  const timed = (arm, speed, drop = false) => {
    const p = strike(arm, 0, speed);
    const hit = { ...p, point: { ...p.point, drop } };
    const span = L.beat(hit, 0.014);
    near(span, L.beat({ ...hit, point: { ...hit.point, elastic: 0.05, material: "cloth" } }, 0.014));
    near(0, L.beat(hit, 0));
    near(0.061, L.beat({ ...hit, broken: true }, 0.061));
    near(0.077, L.beat({ ...hit, lethal: true, boss: true }, 0.077));
    near(0.014, L.beat({ ...hit, defender: true }, 0.014));
    return span;
  };
  const pair = timed(6, 0.61), sword = timed(0, 1), axe = timed(1, 1.24), hammer = timed(2, 1.54, true);
  assert(pair < sword && sword < axe && axe < hammer && hammer < 0.03);
  assert(timed(2, 1.54) < hammer);
  assert(L.beat(strike(2, 0, 200), 0.044) <= 0.057);
  near(0.014, timed(3, 1.2));
  near(0.014, timed(4, 1.4));
});

test("the near lid flinches first, then the jaw, while the far hand transmits less shock", () => {
  const p = strike();
  const face = (joint, ms, side = -1, n = 1) =>
    sample(p, measure(p, joint, side), ms / 1000, n).face;
  const idle = face("shoulder", 0);
  near(idle.knock);
  idle.blink.forEach((v) => near(v));
  const start = face("shoulder", 36);
  assert(start.blink[0] > 0.26);
  near(start.blink[1]);
  near(start.knock);
  assert(face("head", 19, 0).blink.every((v) => v > 0.89));
  near(face("wrist", 59).blink[0]);
  assert(face("wrist", 107).blink[0] < face("shoulder", 61).blink[0]);
  assert(face("head", 99, 0).knock > 0.76);
  for (const t of [38, 67, 82, 133, 188, 259, 419]) {
    const a = face("shoulder", t), b = face("shoulder", t, 1, 120);
    near(a.blink[0], b.blink[1]);
    near(a.blink[1], b.blink[0]);
    near(a.knock, b.knock);
    near(a.gaze, -b.gaze);
  }
  const u = {}, marks = new WeakMap();
  for (let i = 0; i < 7; i++) {
    const hit = strike(0, 0, 2);
    marks.set(hit.point, measure(hit, "shoulder", i % 2 ? 1 : -1));
    L.strike(u, hit);
    L.step(u, 0.013);
  }
  const overlap = L.sample(u, marks).face;
  assert(overlap.blink.every((n) => n >= 0.8 && n <= 1));
  assert(overlap.knock > 0.5 && overlap.knock <= 1);
  u.reaction = { hit: p };
  assert.equal(L.sample(u, marks).face, null);
  delete u.reaction;
  L.step(u, 0.56);
  assert.deepEqual(L.sample(u, marks).face, idle);
});

test("the wrist yields on leather and catches a square iron hit without compounding recoil", () => {
  const { point } = strike();
  const kick = (m, dot) => L.recoil(point, P.surfaces[m][0], dot);
  near(kick("wood", 0.5));
  assert(kick("cloth", 1) < kick("leather", 1) && kick("leather", 1) < 0);
  assert(kick("plate", 1) > kick("plate", 0) && kick("plate", 0) > 0);
  for (const [elastic] of Object.values(P.surfaces))
    for (const [contact] of Object.values(P.surfaces))
      for (const dot of [0, 0.5, 1]) {
        const correction = L.recoil({ elastic }, contact, dot);
        assert(correction >= -0.48 && correction <= 0.61);
      }
});
