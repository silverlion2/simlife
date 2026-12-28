"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { city, town, beginner, build } = require("./sally-run");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/sally-ground");
const E = B.engine;
const day = (g, n = 1) => C.advance(g.s, F.route(g.s), C.pace * n, true);
const restore = (s) => F.load(JSON.stringify(s), s.time);
function start(g) {
  const ops = D.yardPlan(g.s);
  assert(ops.length);
  build(g, ops);
  return ops.at(-1).at;
}
function order(g, kind) {
  const offer = E.quote(g, kind);
  assert(offer, E.reason(g.s, kind));
  assert(E.commit(g, offer));
  return offer;
}
const buy = (g, i) => assert(C.trade(g, i, 5, C.quote(g.s.civic, i).buy));
test("A two by two yard uses an unoccupied road frontage, ordinary construction funds and workers", () => {
  assert.deepEqual(D.yardPlan(F.initial(17)), []);
  for (const g of [beginner(), town(), city()]) {
    const s = g.s,
      c = s.civic,
      old = structuredClone(c.south.tiles);
    const ops = D.yardPlan(s),
      copy = structuredClone(s);
    const q = B.quote(s, ops);
    assert.deepEqual(s, copy);
    assert.deepEqual(D.yardPlan(s), ops);
    const at = start(g);
    assert.deepEqual(
      s.stock,
      copy.stock.map((n, i) => n - q.payment[i])
    );
    assert(ops.every((o) => o.op === "place"));
    for (const t of old)
      assert.deepEqual(
        c.south.tiles.find((y) => y.at === t.at),
        t
      );
    const shift = B.crew(B.network(c.south.tiles), C.roster(s).free).by.get(at);
    assert(shift.linked && shift.open);
    assert.equal(shift.taken.length, 4);
    assert.equal(shift.team, 2);
    assert.equal(c.engine, undefined);
    assert.deepEqual(restore(s), s);
  }
});
test("Tickets cannot be forged, transferred, repriced or reused, including returns to full warehouses", () => {
  const g = town(),
    s = g.s,
    c = s.civic;
  assert.equal(E.quote(g, 0), null);
  const at = start(g);
  const price = E.quote(g, 0);
  assert(Object.isFrozen(price));
  assert.equal(E.commit(g, { ...price }), false);
  const other = town();
  assert.equal(E.commit(other, price), false);
  assert.equal(E.commit(g, price), false);
  const old = E.quote(g, 0);
  build(g, [{ op: "color", at, c: 4 }]);
  assert.equal(E.commit(g, old), false);
  const stale = E.quote(g, 1);
  day(g);
  assert(!E.commit(g, stale));
  const before = structuredClone(s);
  const signed = order(g, 1);
  assert(!E.commit(g, signed));
  assert.equal(c.goods[5], before.civic.goods[5] - 2);
  assert.equal(s.company.loot[0], before.company.loot[0] - 1);
  assert.equal(s.stock[1], before.stock[1] - 1);
  assert.equal(s.stock[4], before.stock[4] - 5);
  const token = E.quote(g, 1, 0);
  const held = c.goods[5];
  c.goods[5] = C.room(s);
  assert(!E.commit(g, token));
  assert.equal(E.quote(g, 1, 0), null);
  c.goods[5] = held;
  assert(E.commit(g, E.quote(g, 1, 0)));
  assert.deepEqual(c.engine, E.read({}));
  assert.deepEqual(c.goods, before.civic.goods);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(s.company.loot, before.company.loot);
  assert.deepEqual(s, restore(s));
});
test("Two crews split one prepaid lot, transfer idle hours to the next and project a detached ledger", () => {
  const g = town(),
    s = g.s,
    c = s.civic,
    a = start(g);
  buy(g, 2);
  const b = start(g);
  build(g, [
    { op: "priority", at: b, priority: 2 },
    { op: "rise", at: b },
  ]);
  for (const i of [0, 2, 1]) order(g, i);
  const before = structuredClone(s);
  const first = C.outlook(s, F.route(s)),
    ledger = first.result.ledger.south;
  assert.deepEqual(first.next.civic.engine.bins, [3, 0, 0]);
  assert.deepEqual(ledger.by.get(b).workshop, { kind: 0, total: 2, progress: 0 });
  assert.deepEqual(ledger.by.get(a).workshop, { kind: 2, total: 3, progress: 0 });
  const future = C.outlook(s, F.route(s), C.pace * 3);
  first.next.civic.engine.bins[0] = 12;
  first.next.civic.engine.queue[0].progress = 2;
  assert.deepEqual(s, before);
  day(g);
  assert.equal(E.quote(g, 2, 0), null);
  assert.equal(c.engine.queue[0].progress, 1);
  day(g, 2);
  assert.deepEqual(c.engine, future.next.civic.engine);
  assert.deepEqual(c.engine.bins, [3, 2, 2]);
  assert.deepEqual(c.engine.queue, []);
  assert.deepEqual(s, restore(s));
});
test("Paid work survives a walkout, fire, severed road and demolition, then resumes without paying twice", () => {
  const g = town(),
    s = g.s,
    c = s.civic,
    a = start(g);
  order(g, 0);
  day(g);
  const hold = structuredClone(c.engine);
  build(g, [{ op: "priority", at: a, priority: 0 }]);
  day(g);
  assert.deepEqual(c.engine, hold);
  build(g, [{ op: "priority", at: a, priority: 1 }]);
  c.south.tiles.find((t) => t.at === a).risk = 101;
  day(g);
  assert.deepEqual(c.engine, hold);
  build(g, [{ op: "move", from: a, at: B.index(8, 8), r: 0 }]);
  day(g, 4);
  assert.deepEqual(c.engine, hold);
  build(g, [{ op: "remove", at: B.index(8, 8) }]);
  day(g, 3);
  assert.deepEqual(c.engine, hold);
  assert.equal(E.quote(g, 0), null);
  assert.deepEqual(restore(s), s);
  start(g);
  day(g);
  assert.deepEqual(c.engine.bins, [3, 0, 0]);
  assert.deepEqual(restore(s), s);
});
test("The real expedition clock and single days produce the same ammunition, even at the capped date", () => {
  const g = town(),
    s = g.s,
    c = s.civic;
  start(g);
  buy(g, 2);
  for (const i of [0, 1, 2]) order(g, i);
  const before = structuredClone(s);
  const same = C.outlook(s, F.route(s), C.pace * 5);
  g.advance(s.time + Math.ceil(25000 * g.period));
  assert.deepEqual(c.engine, same.next.civic.engine);
  assert.deepEqual(c.engine.bins, [3, 2, 0]);
  assert.deepEqual(restore(s), s);
  before.civic.day = 999999999;
  C.advance(before, F.route(before), 15);
  assert.equal(before.civic.day, 999999999);
  assert.equal(before.civic.engine.queue[0].progress, 1);
  assert.deepEqual(before.civic.engine.bins, [3, 0, 0]);
});
test("Magazine reservations and returned cargo are bounded, invalid old or hollow records cannot mint ammo", () => {
  const g = town(),
    s = g.s;
  start(g);
  buy(g, 4);
  for (let i = 0; i < 4; i++) order(g, 0);
  assert.equal(E.quote(g, 0), null);
  for (let i = 0; i < 2; i++) order(g, 1);
  assert.equal(E.quote(g, 1), null);
  day(g, 2);
  assert.deepEqual(restore(s), s);
  for (const mutate of [
    (q) => (q.queue[0].progress = 2),
    (q) => (q.queue[1].progress = 1),
    (q) => (q.queue[0].kind = 3),
    (q) => q.bins[0]++,
    (q) => (q.made[0] = 4),
    (q) => q.bins.push(0),
    (q) => q.queue.push({ kind: 0, progress: 0 }),
    (q) => delete q.queue[1],
    (q) => delete q.made[0],
    (q) => (q.used[0] = -1),
    (q) => (q.bins[0] = NaN),
    (q) => (q.earn = 8),
    (q) => (q.queue[0].skip = 1),
  ]) {
    const t = structuredClone(s);
    mutate(t.civic.engine);
    assert(!E.valid(t));
    assert.throws(() => restore(t), /存档/);
  }
});
