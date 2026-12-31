"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { F, world } = require("./hunt-fixture");
const T = require("../../js/frost/packtrain");
const O = require("../../js/frost/outlands");
const { R, D } = O,
  { L } = D;
const load = (s) => F.load(JSON.stringify(s), s.time);
const nodes = (i) => [i === 4 ? 8 : 0, [1, 2, 3, 7, 0, 11][i]].map((j) => L.fit(R.sites[j]));
const route = (i = 0, tier = 0) => ({ nodes: nodes(i), dye: i % 4, tier });
const assign = (g, i, back = false) => T.order(g, i, back, g.s.lanes.lines[i]);
function relay(g, i, back = false) {
  assert(D.open(g, i, back));
  for (let j = 0; j < 6000 && g.range.relay; j++) g.step(0.025);
  assert.equal(g.range.arrival?.type, "lane");
}
function start(i = 0, tier = 0) {
  const w = world();
  const { g, s } = w;
  assert(g.roam());
  assert(D.change(g, i, route(i, tier), null));
  assert(!assign(g, i));
  relay(g, i);
  assert(D.has(s, i));
  assert(assign(g, i));
  return w;
}
const rounds = (g, n, away = false) =>
  assert.equal(g.advance(g.s.time + g.period * 1000 * n + 0.01, away), n);

test("all six return goods can be earned on a fresh save at the actual destination, then collected exactly once", () => {
  for (let i = 0; i < 6; i++) {
    const { g, s } = start(i);
    const p = s.packtrain;
    assert(!assign(g, i));
    assert.deepEqual(load(s), s);
    rounds(g, 7);
    assert.equal(T.count(p), 0);
    assert(!T.collect(g));
    rounds(g, 1);
    assert.equal(T.count(p), 1);
    const original = s.stock.slice(),
      cloth = s.pennants.cloth;
    const pending = load(s);
    assert.deepEqual(T.manifest(pending).amounts, T.goods[i]);
    assert.equal(pending.packtrain.boxes[i], 1);
    const paid = T.collect(g);
    assert.deepEqual(paid.amounts, T.goods[i]);
    assert.deepEqual(
      s.stock,
      original.map((n, j) => n + paid.amounts[j])
    );
    assert.equal(s.pennants.cloth, cloth + T.goods[i][5]);
    assert(!T.collect(g));
    assert.equal(T.count(load(s).packtrain), 0);
    assert.equal(s.packtrain.trips, 1);
  }
});

test("the same charter runs in a dungeon or at home but never in previews or while resting", () => {
  const { g, s } = start(2, 1);
  assert(O.leave(g));
  const clean = structuredClone(s.packtrain);
  g.forecast(0);
  g.shipment(0, 2200);
  assert.deepEqual(s.packtrain, clean);
  s.paused = true;
  assert.equal(g.advance(s.time + 3600000, true), 0);
  assert.deepEqual(s.packtrain, clean);
  s.paused = false;
  rounds(g, 6);
  assert.equal(s.packtrain.boxes[2], 1);
  assert(g.enter(0, 1));
  assert(!g.town);
  for (let i = 0; i < 90; i++) g.step(0.02);
  assert.deepEqual(s.packtrain.boxes, [0, 0, 1, 0, 0, 0]);
  rounds(g, 6);
  assert.equal(s.packtrain.boxes[2], 2);
  assert(!T.collect(g));
  assert(!T.order(g, -1, false, null));
  assert.deepEqual(load(s), s);
  g.home();
  assert.equal(T.collect(g).total, 2);
});

test("road improvements adjust future work, never rewrite a sealed consignment", () => {
  const { g, s } = start();
  const before = s.lanes.lines[0];
  const p = s.packtrain;
  rounds(g, 6);
  assert.equal(p.work, 18);
  assert(D.change(g, 0, route(0, 2), before));
  assert.equal(p.slot, 0);
  assert.equal(T.remaining(p, T.direction(s)), 1);
  rounds(g, 1);
  assert.equal(p.boxes[0], 1);
  assert(!T.order(g, 0, true, before));
  relay(g, 0, true);
  assert(assign(g, 0, true));
  rounds(g, 5);
  assert.deepEqual(p.boxes, [1, 0, 0, 0, 1, 0]);
  assert.equal(p.work, 6);
  assert(T.order(g, -1, false, null));
  assert(!T.direction(s));
  assert(!T.pose(g));
  rounds(g, 200);
  assert.equal(p.work, 6);
  assert(!T.order(g, 0, false, before));
  assert(assign(g, 0));
  assert(D.change(g, 0, route(1), s.lanes.lines[0]));
  assert.equal(p.slot, -1);
  assert(!assign(g, 0));
  assert.equal(T.collect(g).total, 2);
  assert.equal(p.work, 6);
  assert.deepEqual(load(s), s);
});

test("dismantling the last road retains the freight, even at a full storehouse", () => {
  const { g, s } = start(5);
  rounds(g, 9);
  assert(D.change(g, 5, null, s.lanes.lines[5]));
  const p = s.packtrain;
  assert.equal(p.slot, -1);
  assert.equal(p.boxes[5], 1);
  s.stock[1] = 999999998;
  const old = structuredClone(s);
  assert(!T.collect(g));
  assert.deepEqual(s, old);
  assert.deepEqual(load(s), s);
  s.stock[1] = 999999996;
  assert.equal(T.collect(g).total, 1);
  assert.equal(s.stock[1], 999999999);
  assert(!T.collect(g));
});

test("an eight-hour absence and live rounds fill just six spaces without a hidden backlog", () => {
  for (let tier = 0; tier < 3; tier++) {
    const { g, s } = start(3, tier);
    const clone = new F.World(load(s));
    const n = [8, 6, 4][tier];
    for (let j = 0; j < 6 * n; j++) rounds(g, 1);
    clone.advance(s.time + 28800000, true);
    assert.deepEqual(s.packtrain, clone.s.packtrain);
    assert.equal(T.count(clone.s.packtrain), 6);
    assert.equal(s.packtrain.work, 0);
    rounds(g, 111, true);
    assert.deepEqual(s.packtrain, clone.s.packtrain);
    const current = (s.pennants.cloth = 997);
    assert.equal(T.collect(g).total, 2);
    assert.equal(s.pennants.cloth, current + 2);
    assert.equal(s.packtrain.boxes[3], 4);
    assert(!T.collect(g));
    rounds(g, n - 1);
    assert.equal(s.packtrain.boxes[3], 4);
    rounds(g, 1);
    assert.equal(s.packtrain.boxes[3], 5);
    assert.deepEqual(load(s), s);
  }
});

test("transport migrates old saves without a route and rejects incomplete or impossible records", () => {
  const s = F.initial(0),
    old = structuredClone(s);
  delete old.packtrain;
  assert.deepEqual(load(old), s);
  const active = start().s;
  for (const patch of [
    { back: 1 },
    { slot: -1, back: true },
    { slot: 6 },
    { slot: 0.5 },
    { slot: 1 },
    { v: 2 },
    { work: 24 },
    { work: -1 },
    { work: 1 },
    { more: 0 },
    { boxes: [0] },
    { boxes: [null, 0, 0, 0, 0, 0] },
    { trips: 0, boxes: [1, 0, 0, 0, 0, 0] },
    { trips: 1e9 },
    { trips: 6, boxes: [7, 0, 0, 0, 0, 0] },
    { trips: 6, work: 1, boxes: [6, 0, 0, 0, 0, 0] },
  ]) {
    const m = structuredClone(active);
    Object.assign(m.packtrain, patch);
    assert.throws(() => load(m), /存档/, JSON.stringify(patch));
  }
});

test("the physical pack follows the chosen order, pauses in place, and has no influence on earnings", () => {
  const { g, s } = start(1, 2);
  const p = T.pose(g),
    a = structuredClone(s.packtrain);
  const march = () => {
    for (let i = 0; i < 220; i++) g.step(0.025);
  };
  march();
  const next = T.pose(g);
  assert(R.gap(next, p) > 2);
  assert(next.speed > 0 && next.zone === 1 && next.tier === 2);
  s.paused = true;
  march();
  const stopped = T.pose(g);
  assert.equal(stopped.speed, 0);
  assert.equal(stopped.distance, next.distance);
  assert(stopped.waiting);
  assert.deepEqual(s.packtrain, a);
  s.paused = false;
  march();
  assert(T.pose(g).distance > next.distance);
  assert.equal(T.count(s.packtrain), 0);
  assert(O.leave(g));
  assert(!T.pose(g));
});

test("a full cloth store can free the depot without losing another route's goods or donating by accident", () => {
  const { g, s } = start(3);
  const P = require("../../js/frost/pennants");
  assert(P.choose(s, 0));
  assert(D.change(g, 0, route(0), null));
  relay(g, 0);
  for (let pass = 0; pass < 2; pass++) g.advance(s.time + 8 * 3600 * 1000, true);
  assert.equal(s.pennants.cloth, P.capacity);
  assert.equal(T.count(s.packtrain), 6);
  assert.equal(T.collect(g), null);
  const before = load(s),
    receipt = T.overflow(s);
  assert(receipt);
  assert.equal(T.donate(g, null), 0);
  assert.deepEqual(s, before);
  s.pennants.cloth--;
  assert.equal(T.donate(g, receipt), 0);
  assert.equal(T.overflow(s), null);
  assert.equal(T.collect(g).total, 1);
  assert.equal(T.count(s.packtrain), 5);
  assert(assign(g, 0));
  rounds(g, 8);
  assert.equal(T.overflow(s), null);
  assert.equal(T.donate(g, receipt), 0);
  assert.deepEqual(T.collect(g).amounts, T.goods[0]);
  assert.equal(T.donate(g, receipt), 0);
  const exact = T.overflow(s);
  assert(exact);
  const prior = load(s);
  assert.equal(T.donate(g, exact), 5);
  assert.equal(T.donate(g, exact), 0);
  prior.packtrain.boxes.fill(0);
  assert.deepEqual(load(s), prior);
  rounds(g, 8);
  assert.deepEqual(T.collect(g).amounts, T.goods[0]);
});
