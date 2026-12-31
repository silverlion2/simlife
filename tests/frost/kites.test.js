"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F, P, roundTrip } = require("./hunt-fixture");
const K = require("../../js/frost/kites");
const O = require("../../js/frost/outlands");
const E = require("../../js/frost/estuary");
const { A } = K;

function go(g, id) {
  assert(K.follow(g, id));
  for (let i = 0; i < 1200 && g.range.scout.goal; i++) g.step(0.033);
  assert(!g.range.scout.goal, "failed approach " + id);
  assert(K.has(g.s, id), "missed " + id);
  assert(g.range.scout.hover);
}
test("The flight is scratch state. A field save restores the rider dry and keeps the first paper dragon", () => {
  const { s, g, events } = world();
  assert(!K.launch(g));
  assert(g.roam());
  assert(O.ride(g));
  assert(K.launch(g));
  assert(!K.launch(g));
  const pos = s.range.where.slice(),
    h = g.h.hp;
  for (let i = 0; i < 180; i++) g.step(1 / 60);
  assert.equal(K.count(s), 1);
  assert.equal(s.kites.display, 8);
  assert(K.has(s, 8));
  assert(!K.display(s, 3));
  assert(!O.C.safe(g));
  assert(!O.canWarp(g, 0));
  assert(!O.ride(g));
  assert(!O.travel(g, O.R.spawn));
  assert(!O.interact(g, { id: 0 }));
  assert.equal(O.spot(g), null);
  assert.equal(E.landing(g), null);
  g.direction(1, 1);
  g.use(4);
  g.click({ x: 10, z: 45 });
  g.step(0.02);
  assert(!g.target);
  assert.deepEqual([g.h.x, g.h.z], pos);
  assert.equal(g.h.hp, h);
  assert(g.range.ride.on);
  assert.equal(
    s.range.done.reduce((a, b) => a + b),
    1
  );
  assert.equal(events.filter(([k]) => k === "kiteCatch").length, 1);
  roundTrip(s);
  const load = new F.World(F.load(JSON.stringify(s), s.time));
  assert(load.roam());
  assert.equal(load.range.scout, null);
  assert.deepEqual([load.h.x, load.h.z], pos);
  assert.equal(K.recall(g).found, 1);
  assert(!K.recall(g));
  assert(g.range.ride.on);
});
test("All twelve approach paths lead to the actual relic. Each pair supplies cloth only once", () => {
  const { s, g, events } = world();
  assert(g.roam());
  assert(K.launch(g));
  const n = s.pennants.cloth;
  for (const id of [8, 0, 1, 11, 10, 4, 5, 2, 3, 6, 7, 9]) {
    go(g, id);
    assert(K.display(s, id));
    roundTrip(s);
  }
  assert.equal(s.kites.mask, 4095);
  assert.equal(s.pennants.cloth, n + 12);
  assert.equal(g.range.scout.track, -1);
  assert.equal(s.range.hearth, 0);
  assert(!s.range.wins.some(Boolean));
  assert.equal(
    s.range.done.reduce((a, b) => a + b),
    1
  );
  assert(K.display(s, -1));
  assert.equal(K.recall(g).found, 12);
  assert(g.range.banner >= 0);
  assert(K.launch(g));
  go(g, 4);
  go(g, 5);
  assert.equal(s.kites.display, -1);
  assert.equal(K.recall(g).found, 0);
  assert.equal(events.filter(([k]) => k === "kiteCatch").length, 12);
  assert.equal(s.pennants.cloth, n + 12);
  roundTrip(s);
});
test("Scouting above a ruin gives a road order, never teleports or enters it", () => {
  const { g, s } = world();
  assert(g.roam());
  assert(K.launch(g));
  const a = g.range.scout,
    p = O.R.sites[4];
  assert(A.go(a, p));
  for (let i = 0; i < 1400 && a.goal; i++) g.step(0.023);
  assert.equal(K.recall(g, true).mode, "road");
  assert.equal(g.range.active.id, 4);
  assert.equal(g.h.x, 0);
  assert.equal(g.h.z, 55);
  assert(s.range.seen[4]);
  assert(!s.range.done[4]);
  assert(!g.kindling);
  roundTrip(s);
});
test("Mark the open water from the air. Return to the bank first, then choose whether to row", () => {
  const { g, s } = world();
  assert(g.roam());
  assert(K.launch(g));
  const a = g.range.scout;
  assert(A.go(a, { x: 2, z: 86.2 }));
  for (let i = 0; i < 1100 && a.goal; i++) g.step(0.03);
  const result = K.recall(g, true);
  assert.equal(result.mode, "bank");
  assert.equal(g.h.x, 0);
  assert(g.range.berth && g.range.course);
  assert.equal(g.range.skiff, null);
  roundTrip(s);
});
test("Release only from a safe point, validate display ownership and migrate a pre-flight campaign", () => {
  const { g, s } = world();
  const copy = JSON.parse(JSON.stringify(s));
  delete copy.kites;
  assert.deepEqual(F.load(JSON.stringify(copy), s.time).kites, K.initial());
  assert(g.roam());
  g.range.anger = true;
  assert(!K.launch(g));
  g.range.anger = false;
  s.pennants.cloth = P.capacity - 1;
  assert(K.launch(g));
  go(g, 8);
  go(g, 9);
  assert.equal(s.pennants.cloth, P.capacity);
  roundTrip(s);
  for (const change of [
    { v: 2 },
    { display: 3 },
    { display: -2 },
    { mask: 1.5 },
    { mask: 4096 },
    { mask: -1 },
    { mask: null },
    { flight: {} },
  ]) {
    const copy = { ...s, kites: { ...s.kites, ...change } };
    assert(!K.valid(copy));
    assert.throws(() => F.load(JSON.stringify(copy), s.time), /存档格式不符/);
  }
});
