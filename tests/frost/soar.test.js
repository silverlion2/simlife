"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  A = require("../../js/frost/soar"),
  R = require("../../js/frost/reach");
const { abs, sin, cos, atan2, hypot, PI } = Math;
const { x: X, z: Z } = R.bounds;
const angle = (a, b) => atan2(sin(a - b), cos(a - b));
function frame(a, input = {}, dt = 0.025) {
  const { x, y, z, angle: yaw, age } = a;
  assert(A.fly(a, input, dt));
  assert.equal(a.age, age + dt);
  assert(abs(a.x) <= X && abs(a.z) <= Z);
  assert(a.y >= 12.25 && a.y <= 32);
  assert(hypot(a.x - x, a.z - z) <= 21.21 * dt + 0.015);
  assert(abs(a.y - y) < 9 * dt + 0.001);
  assert(abs(angle(a.angle, yaw)) < 2.32 * dt);
  assert(a.speed >= 0 && a.speed <= 21.21);
  assert(abs(a.climb) <= 1 && abs(a.bank) <= 1);
  assert(a.dive >= 0 && a.dive <= 1 && a.boost >= 0 && a.boost <= 1);
}
function flyFor(a, input, seconds) {
  for (let i = 0; i < Math.round(seconds * 40); i++) frame(a, input);
}
function arrive(a, p, dt = 0.04) {
  assert(A.go(a, p));
  const q = a.goal;
  assert(q && q !== p);
  let caught = false;
  for (let i = 0; a.goal && i < 32 / dt; i++) {
    frame(a, {}, dt);
    caught ||= A.touch(a, q);
  }
  assert.equal(a.goal, null, `failed to reach ${p.x},${p.z}`);
  assert(a.hover);
  assert.equal(a.speed, 0);
  assert.equal(a.x, q.x);
  assert.equal(a.z, q.z);
  if (q.y !== undefined) {
    assert(caught);
    assert.equal(a.y, q.y);
  }
}
test("six pairs of silk kites have stable ids and the first glide meets the one ahead of the gate", () => {
  assert.equal(A.spots.length, 12);
  assert(Object.isFrozen(A.spots));
  A.spots.forEach((p, i) => {
    assert(Object.isFrozen(p));
    assert.equal(i, p.id);
    assert.equal(p.zone, i >> 1);
    assert.equal(p.zone, R.biome(p.x, p.z));
    assert(p.y >= 11 && p.y <= 27);
    for (const other of A.spots.slice(i + 1)) assert(R.gap(p, other) > 20);
  });
  const knight = Object.freeze({ ...R.spawn, angle: PI }),
    a = A.create(knight);
  assert(R.gap(a, A.spots[8]) <= 26);
  const seen = new Set();
  for (let i = 0; i < 148; i++) {
    frame(a);
    for (const p of A.spots) if (A.touch(a, p)) seen.add(p.id);
  }
  assert.deepEqual([...seen], [8]);
  assert(a.speed > 10 && a.speed < 11);
  assert.deepEqual(knight, { ...R.spawn, angle: PI });
});
test("mirrored turns build a bank, bleed airspeed, then roll out on releasing the controls", () => {
  const left = A.create(R.spawn),
    right = A.create(R.spawn);
  for (const a of [left, right]) {
    flyFor(a, { drive: 1 }, 2);
    assert(a.speed > 17 && a.boost > 0.95);
    const turn = a === left ? -1 : 1;
    frame(a, { turn, drive: 1 });
    assert(a.bank * turn > 0 && abs(a.bank) < 0.15);
    flyFor(a, { turn, drive: 1 }, 0.825);
    assert(a.bank * turn > 0.85);
    assert(angle(PI, a.angle) * turn > 1);
    assert(a.speed < 16);
    flyFor(a, { drive: 1 }, 0.5);
    assert(abs(a.bank) < 0.1);
    assert(a.x * turn > 10);
  }
  assert(abs(left.x + right.x) < 1e-6);
  assert(abs(left.z - right.z) < 1e-6);
});
test("braking flares into a stationary hover with in-place turns and a deliberate restart", () => {
  const a = A.create(R.spawn);
  flyFor(a, { drive: 1 }, 2);
  const start = a.z;
  frame(a, { drive: -1 });
  assert(a.z < start && a.speed > 14);
  flyFor(a, { drive: -1 }, 2);
  assert(a.hover && a.speed === 0);
  const p = { ...a };
  flyFor(a, { drive: -1, turn: 1 }, 0.75);
  flyFor(a, {}, 1);
  assert.equal(R.gap(a, p), 0);
  assert(abs(angle(a.angle, p.angle)) > 1);
  assert(a.hover);
  flyFor(a, { drive: 1 }, 0.5);
  assert(!a.hover && a.speed > 3 && R.gap(a, p) > 0.8);
  assert(A.go(a, A.spots[0]));
  assert(A.hold(a));
  flyFor(a, {}, 1);
  assert.equal(a.goal, null);
  assert(a.hover && a.speed === 0);
});
test("a dive builds speed and carries momentum into level flight without passing the ceiling or canopy", () => {
  const a = A.create({ x: 0, z: 87, angle: PI });
  flyFor(a, { drive: 1, lift: 1 }, 3);
  assert.equal(a.y, 32);
  flyFor(a, { drive: 1, lift: -1 }, 1.8);
  assert(a.speed > 20.8 && a.dive > 0.9 && a.climb < -0.95);
  flyFor(a, { drive: 1 }, 0.65);
  assert(a.speed > 17.6 && a.dive < 0.1);
  flyFor(a, { drive: 1 }, 2);
  assert(a.speed < 17.3);
  flyFor(a, { lift: -1 }, 2);
  assert.equal(a.y, 12.25);
});
test("low flight rises over the cape lantern and returns to the player's chosen altitude", () => {
  const light = R.sites.find((p) => p.kind === "cape");
  const a = A.create({ x: light.x, z: 0, angle: 0 });
  let passed = false;
  for (let i = 0; i < 280; i++) {
    frame(a, { lift: -1 });
    if (R.gap(light, a) < 4) {
      passed = true;
      assert(a.y >= 16.5);
    }
  }
  assert(passed && a.z > light.z + 26);
  assert.equal(a.y, 12.25);
  arrive(a, { x: light.x, z: light.z, y: 0 });
  assert(a.y >= 16.5);
});
test("every kite can be flown to from every other kite, then held without circling", () => {
  for (const from of A.spots)
    for (const to of A.spots) {
      const a = A.create({ ...from, angle: (from.id + to.id) * 0.729 });
      arrive(a, from);
      arrive(a, to);
      flyFor(a, {}, 0.35);
      assert.equal(R.gap(a, to), 0);
      assert.equal(a.y, to.y);
      assert(A.touch(a, to));
    }
});
test("pins on the outermost parallels, meridians and corner tangents are still reachable", () => {
  const corners = [
    [-X, Z],
    [X, Z],
    [X, -Z],
    [-X, -Z],
  ].map(([x, z]) => ({ x, z }));
  for (const loop of [corners, corners.toReversed()]) {
    for (let i = 0; i < 4; i++) {
      const p = loop[i],
        q = loop[(i + 1) % 4];
      const yaw = atan2(q.x - p.x, q.z - p.z);
      const a = A.create({ ...p, angle: yaw });
      arrive(a, q, 0.05);
      arrive(a, loop[(i + 3) % 4], 0.05);
    }
  }
});
test("sustained outward boost curves away from both edges of every corner", () => {
  for (const x of [-X, X])
    for (const z of [-Z, Z]) {
      const a = A.create({ x, z, angle: atan2(x, z) });
      flyFor(a, { drive: 1 }, 5);
      assert(abs(a.x) < X - 8 && abs(a.z) < Z - 8);
      assert(a.speed > 16);
      flyFor(a, { drive: 1, lift: 1 }, 26);
      assert(a.speed > 10);
    }
});
test("a ground pin preserves altitude, a manual command supersedes it, and invalid input is harmless", () => {
  const a = A.create(R.spawn);
  arrive(a, { x: 18, z: -20, y: NaN });
  assert.equal(a.y, 15);
  assert(A.go(a, A.spots[5]));
  const intended = { ...a.goal };
  for (const p of [null, { x: 3, z: Infinity }, { x: NaN, z: 0 }, { x: X + 1, z: 0 }]) {
    assert(!A.go(a, p));
    assert.deepEqual(a.goal, intended);
  }
  const before = { ...a };
  assert(!A.fly(a, {}, NaN));
  assert(!A.fly(a, {}, 0));
  assert.deepEqual(a, before);
  frame(a, { turn: NaN, drive: Infinity });
  assert.deepEqual(a.goal, intended);
  frame(a, { lift: 1 });
  assert.equal(a.goal, null);
  assert(!a.hover);
  assert(!A.fly(null, {}, 0.02));
  assert(!A.hold(null));
  assert.equal(A.create(null), null);
});
test("a glancing catch counts along the last flight segment, but leaves no persistent trail", () => {
  const p = { x: 0, y: 15.48, z: 0 };
  const a = A.create({ x: -0.46, z: 3.46, angle: PI / 2 });
  a.speed = 18.6;
  assert(!A.touch(a, p));
  frame(a, { drive: 1 }, 0.05);
  assert(!A.touch({ x: a.x, y: a.y, z: a.z }, p));
  assert(A.touch(a, p));
  assert(!A.touch(a, { ...p, y: p.y + 5 }));
  frame(a, { drive: 1 }, 0.05);
  assert(!A.touch(a, p));
  assert(!A.touch(a, null));
});

test("hovering can change altitude without flying past a directly overhead target", () => {
  const a = A.create(R.spawn);
  A.hold(a);
  flyFor(a, {}, 1);
  const { x, z } = a;
  assert(A.go(a, { x, z, y: 29 }));
  for (let i = 0; i < 200 && a.goal; i++) {
    frame(a);
    assert.equal(a.x, x);
    assert.equal(a.z, z);
  }
  assert(a.hover);
  assert.equal(a.y, 29);
});
test("the same nine seconds of steering stay within a palm's width across desktop frame rates", () => {
  const controls = [
    {},
    { drive: 1 },
    { turn: 0.8, drive: 1, lift: 1 },
    { drive: 1 },
    { turn: -0.6 },
    { lift: 1 },
    { lift: -1, drive: 1 },
    {},
    { drive: -1 },
  ];
  const flight = (fps) => {
    const a = A.create(R.spawn);
    for (const keys of controls) for (let i = 0; i < fps; i++) frame(a, keys, 1 / fps);
    return a;
  };
  const reference = flight(60);
  for (const fps of [20, 24, 30, 75, 120, 144, 240]) {
    const a = flight(fps);
    assert(R.gap(a, reference) < 0.08);
    assert(abs(a.y - reference.y) < 0.01);
    assert(abs(angle(a.angle, reference.angle)) < 0.005);
    assert(abs(a.age - 9) < 1e-8);
  }
});

test("a close pin just behind a hovering bird can be selected at 240 Hz", () => {
  const a = A.create(R.spawn);
  A.hold(a);
  flyFor(a, {}, 1);
  arrive(a, { x: a.x, z: a.z + 0.013 }, 1 / 240);
});
