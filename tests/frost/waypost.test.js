"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { F, world, roundTrip } = require("./hunt-fixture");
const O = require("../../js/frost/outlands"),
  { R, D } = O,
  { L } = D;
const run = (g, t = 1 / 40) => {
  let n = 0;
  while (n++ < 9200 && g.range.relay) g.step(t);
  assert(!g.range.relay, "A lamp was never reached");
  assert.equal(g.range.arrival?.type, "lane");
};
const here = () => {
  const w = world();
  assert(w.g.roam());
  return w;
};
const lay = (...points) => ({
  nodes: points.map((n) => L.fit(typeof n === "number" ? R.sites[n] : n)),
  tier: 2,
  dye: 3,
});
const snow = () => lay(0, 1, 3);
const add = (g, v = snow(), slot = 0) => assert(D.change(g, slot, v, null));
test("old harbours start with six sheets of paper and no spent materials", () => {
  const { s } = world();
  const old = structuredClone(s);
  delete old.lanes;
  assert.deepEqual(F.load(JSON.stringify(old), s.time), s);
  assert.deepEqual(L.list(old), Array(6).fill(null));
  assert(!D.quote(s, 0, snow()));
  const w = here();
  add(w.g);
  for (const bad of [null, undefined, 2.3, -1, 6, "2"]) assert.equal(D.quote(w.s, bad, snow()), null);
  roundTrip(w.s);
});
test("preview is free, paving and changing the design pay the difference; dismantling works once", () => {
  const { s, g } = here();
  const first = s.stock.slice();
  const trail = { ...snow(), tier: 0 };
  assert.deepEqual(D.quote(s, 0, trail).cost, [0, 0, 0, 0, 0]);
  add(g, trail);
  assert.deepEqual(s.stock, first);
  const second = s.lanes.lines;
  const stone = { ...snow(), tier: 1 },
    q = D.quote(s, 0, stone);
  assert.deepEqual(q.cost, [12, 4, 0, 0, 0]);
  assert(!D.change(g, 0, stone, null));
  assert(D.change(g, 0, stone, q.prior));
  assert.notEqual(s.lanes.lines, second);
  const due = D.quote(s, 0, snow());
  assert(!D.change(g, 0, snow(), q.prior));
  assert.deepEqual(due.cost, [4, 4, 0, 0, 16]);
  assert(D.change(g, 0, snow(), due.prior));
  assert.deepEqual(s.stock, [59, 44, 6, 0, 64]);
  assert(!D.quote(s, 0, snow()));
  const repaint = { ...snow(), dye: 1 },
    v = D.quote(s, 0, repaint);
  assert.deepEqual(v.cost, [0, 0, 0, 0, 0]);
  assert(D.change(g, 0, repaint, v.prior));
  const short = lay(0, 8);
  const u = D.quote(s, 0, short);
  assert(u.cost[0] < 0 && u.cost[1] < 0 && u.cost[4] < 0);
  assert(D.change(g, 0, short, u.prior));
  const trash = D.quote(s, 0, null);
  assert(D.change(g, 0, null, trash.prior));
  assert(!D.change(g, 0, null, trash.prior));
  assert.deepEqual(s.stock, first);
  roundTrip(s);
});
test("no spending through stale quotes, in combat, or with unsupported stake data", () => {
  const { s, g } = here();
  const road = snow();
  const before = s.stock.slice();
  for (const bad of [
    { ...road, dye: 4 },
    { ...road, tier: 3 },
    { ...road, more: 2 },
    { ...road, nodes: [R.spawn, R.spawn] },
    { ...road, nodes: [R.spawn, { x: 127, z: 112 }] },
  ])
    assert(!D.change(g, 0, bad, null));
  assert.deepEqual(s.stock, before);
  s.stock[1] = 0;
  const q = D.quote(s, 0, road);
  assert(!q.afford);
  assert.equal(q.missing[1], 8);
  assert(!D.change(g, 0, road, null));
  s.stock = before.slice();
  g.range.anger = true;
  assert(!D.change(g, 0, road, null));
  g.range.anger = false;
  add(g, road);
  road.nodes[0].z = 888;
  assert.equal(L.list(s)[0].nodes[0].z, 55);
  assert.deepEqual(s.stock, [59, 44, 6, 0, 64]);
  g.range.anger = true;
  assert(!D.open(g, 0));
  roundTrip(s);
});
test("stronger roads win at junctions, lamp range affects new aggro and never turns off a fight", () => {
  const { s, g } = here();
  const p = R.spawn;
  assert.equal(D.level(s, p), -1);
  for (const [i, tier] of [1, 0, 2, 1].entries()) add(g, { ...lay(0, 8), tier }, i);
  assert.equal(D.level(s, p), 2);
  assert.equal(D.stride(s, p), 1.18);
  assert.equal(D.gallop(s, p), 15.3);
  assert(D.protectedByLamps(g));
  g.range.anger = true;
  assert(!D.protectedByLamps(g));
  g.range.anger = false;
  assert.equal(D.level(s, R.door(R.sites[3])), -1);
  assert.equal(D.stride(s, R.door(R.sites[3])), 1);
  roundTrip(s);
});
test("mounted lantern post touches the actual stakes in each direction; each region pays once", () => {
  const { s, g, events } = here();
  add(g);
  assert(O.ride(g));
  for (const back of [false, false, true, true]) {
    assert(D.open(g, 0, back));
    const dest = D.goal(snow(), back);
    run(g);
    assert(R.gap(dest, g.h) < 0.101);
    assert(D.has(s, back ? 4 : 2));
    roundTrip(s);
  }
  assert.deepEqual(
    events.filter(([k]) => k === "laneArrival").map(([, e]) => e.newSeal),
    [true, false, true, false]
  );
  assert.deepEqual(
    events.filter(([k]) => k === "laneLight").map(([, e]) => e.passed),
    [1, 2, 1, 2, 1, 2, 1, 2]
  );
  assert.equal(D.count(s), 2);
  assert.equal(s.lanes.stamps, 20);
  const prior = s.lanes.lines[0];
  assert(D.change(g, 0, null, prior));
  assert.equal(D.count(s), 2);
  roundTrip(s);
});
test("short walks and abandoned trips earn no seal; crossing the end of a loop early never pays", () => {
  const { g, s, events } = here();
  const short = lay(0, { x: 0, z: 45 });
  add(g, short);
  assert(D.open(g, 0));
  run(g);
  assert.equal(s.lanes.stamps, 0);
  const road = lay(0, 8, 0);
  add(g, road, 1);
  assert(D.open(g, 1));
  for (let n = 0; n < 100; n++) g.step(0.025);
  assert.equal(s.lanes.stamps, 0);
  g.direction(1, 0);
  g.step(0.025);
  assert.equal(g.range.relay, null);
  assert(!g.target);
  assert(D.open(g, 1));
  run(g);
  assert.equal(s.lanes.stamps, 16);
  assert.deepEqual(
    events.filter(([k]) => k === "laneArrival").map(([, e]) => e.newSeal),
    [false, true]
  );
  roundTrip(s);
});
test("travel with a revised sheet never continues along a demolished route or refunds a previous copy", () => {
  const { g, s } = here();
  add(g);
  assert(D.open(g, 0));
  g.step(0.01);
  const first = s.lanes.lines[0];
  assert(D.change(g, 0, null, first));
  assert.equal(g.range.relay, null);
  assert(!g.range.active && !g.target);
  assert.equal(s.lanes.stamps, 0);
  assert(!D.open(g, 0));
  assert(!D.open(g, -1));
  assert(!D.open(g, 0, 1));
  roundTrip(s);
});

test("walking through the city arch always reaches its outside, not a distant saved position", () => {
  const { g, s } = here();
  assert(O.travel(g, { type: "site", id: 1 }));
  for (let i = 0; i < 3000 && g.range.active; i++) g.step(0.027);
  assert.equal(O.spot(g)?.id, 1);
  assert(O.interact(g, { id: 1 }));
  assert.equal(s.range.hearth, 1);
  const origin = s.range.where.slice();
  assert(!O.enterCity(g));
  O.leave(g);
  assert(!O.depart(g));
  assert(g.roam());
  assert(R.gap(g.h, R.door(R.sites[1])) < 1);
  O.leave(g);
  Object.assign(g.h, { x: 3.1, z: -10.4 });
  assert(!O.depart(g));
  Object.assign(g.h, { x: 0.25, z: -8.85 });
  assert(O.depart(g));
  assert.equal(R.gap(g.h, R.spawn), 0);
  assert.notDeepEqual(s.range.where, origin);
  assert.equal(s.range.hearth, 1);
  assert.equal(O.spot(g)?.id, 0);
  assert(O.enterCity(g));
  assert(g.town && O.withinGate(g.h));
  assert(!O.enterCity(g));
  assert(O.depart(g));
  assert.equal(s.range.hearth, 1);
  roundTrip(s);
});
