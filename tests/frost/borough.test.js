"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model");
const { metropolis } = require("./metropolis");
const at = B.index;
const plan = (x, y, k = 0, r = 0) => B.place(at(x, y), k, r);
const remove = (x, y) => ({ op: "remove", at: at(x, y) });
const rise = (x, y) => ({ op: "rise", at: at(x, y) });
const reload = (s) => F.load(JSON.stringify(s), s.time);
const commit = (g, ops) => {
  const q = B.quote(g.s, ops);
  assert.equal(q.error, "");
  assert(q.changed && q.afford);
  assert(C.develop(g, q));
  return q;
};
const town = (open = true) => {
  const s = F.initial(0),
    g = new F.World(s);
  if (open) commit(g, B.settlement());
  const c = s.civic;
  return { g, s, c, b: c.south, day: (route = 0) => C.advance(s, route, 5, true).ledger.south };
};
test("a new knight can afford a self-sustaining first street without restricted drops", () => {
  const { g, s, c } = town(false);
  const cold = structuredClone(s);
  delete cold.civic.south;
  assert.deepEqual(reload(cold), s);
  const before = structuredClone(s),
    q = B.quote(s, B.settlement());
  assert(q.afford);
  assert.deepEqual(s, before);
  assert.deepEqual(q.cost, [67, 24, 0, 0, 51]);
  assert.equal(q.built, 17);
  assert(C.develop(g, q));
  assert(!C.develop(g, q));
  assert.equal(c.open, true);
  assert.deepEqual(s.stock, [8, 28, 6, 0, 29]);
  const w = C.advance(s, 0, 5, true).ledger;
  assert.equal(w.south.homes.length, 2);
  assert.equal(c.south.last.served, 2);
  assert.equal(c.south.last.bread, 3);
  assert.equal(c.south.last.watched, 2);
  assert.equal(c.south.last.pop, 4);
  assert(c.south.last.coin > 0 && c.south.last.coin <= w.out.tax);
  assert.deepEqual(reload(s), s);
});
test("non-square footprints rotate, jetties require water, bad strokes and clicks are atomic", () => {
  const { g, s } = town(false),
    old = structuredClone(s);
  assert.equal(B.ground.length, 195);
  assert.deepEqual(B.footprint(at(7, 2), 5, 0), [at(7, 2), at(8, 2)]);
  assert.deepEqual(B.footprint(at(7, 2), 5, 1), [at(7, 2), at(7, 3)]);
  for (const op of [
    plan(8, 0, 1),
    plan(0, 0),
    plan(16, 6, 5),
    plan(15, 2, 4),
    plan(8, 2, 6),
    plan(7, 3, 8),
    null,
    { op: "color", at: -1, c: -1 },
    { op: "remove", at: B.gate },
    plan(3, 0, 1, 7),
  ]) {
    const q = B.quote(s, [plan(8, 1), op]);
    assert(q.error, JSON.stringify(op));
    assert(!C.develop(g, q));
    assert.deepEqual(s, old);
  }
  assert(B.quote(s, [plan(8, 1, 4), plan(9, 2, 2)]).error);
  commit(g, [plan(8, 1), plan(9, 0, 6)]);
  assert.deepEqual(reload(s), s);
  const from = B.index(7, 1),
    to = at(11, 1);
  const trail = B.stroke(s.civic.south.tiles, from, to);
  assert.deepEqual(trail, [from, at(8, 1), at(9, 1), at(10, 1), to]);
  const avoid = B.stroke(s.civic.south.tiles, at(8, 0), at(11, 0));
  assert(avoid.every((i) => i !== 9 && i !== 10));
  assert.equal(B.stroke(s.civic.south.tiles, 9, from).length, 0);
});
test("a quote cannot debit twice, be rebound, bypass campaign restrictions or remove a later arrival", () => {
  const { g, s, b, day } = town();
  const demolition = B.quote(s, [remove(7, 1)]);
  day();
  const old = structuredClone(s);
  assert(!C.develop(g, demolition));
  assert.deepEqual(s, old);
  const q = B.quote(s, [remove(7, 1)]);
  assert.equal(q.displaced, 2);
  assert.deepEqual(q.credit, [3, 1, 0, 0, 2]);
  const change = [plan(8, 6)];
  const swap = B.quote(s, change);
  change[0].k = 7;
  assert(!C.develop(g, swap));
  const lack = B.quote(s, [plan(6, 6, 5)]);
  assert(!lack.afford);
  assert(!C.develop(g, lack));
  assert(g.enter(0));
  assert(!C.develop(g, q));
  assert(!B.regulate(g, 1));
  assert(!B.claim(g, 0));
  g.home();
  assert(C.develop(g, q));
  assert.equal(b.revision, 2);
});
test("painting, shifting and upgrading preserve occupants and pay only for new work", () => {
  const { g, s, b, day } = town();
  day();
  const planAt = at(7, 1),
    target = at(6, 2);
  const q = commit(g, [
    { op: "move", at: target, from: planAt, r: 1 },
    { op: "color", at: target, c: 2 },
    rise(8, 1),
  ]);
  assert.equal(q.moved, 1);
  assert.equal(q.displaced, 0);
  assert.deepEqual(q.payment, [0, 1, 0, 0, 1]);
  const moved = b.tiles.find((t) => t.at === target);
  assert.equal(moved.c, 2);
  assert.equal(moved.h, 1);
  assert(B.quote(s, [rise(8, 1)]).error);
  assert(B.quote(s, [rise(7, 2)]).error);
  assert.deepEqual(reload(s), s);
  const cancel = B.quote(s, [plan(8, 6, 1), remove(8, 6)]);
  assert(!cancel.changed);
  assert.deepEqual(cancel.payment, [0, 0, 0, 0, 0]);
});
test("road severance, restored access and priority orders alter actual delivery routes", () => {
  const { g, s, c, day } = town();
  let status = day();
  const h = at(7, 1),
    well = at(7, 2);
  assert.equal(status.by.get(h).from[2].at, well);
  commit(g, [remove(8, 1)]);
  status = day();
  const row = status.by.get(h);
  assert(!row.linked && !row.from[2]);
  assert.equal(c.south.last.served, 0);
  assert(status.walks.every((w) => !w.path.includes(at(8, 1))));
  commit(g, [plan(8, 1)]);
  status = day();
  assert.equal(c.south.last.served, 2);
  for (const w of status.walks) {
    assert(w.path.length);
    for (let j = 1; j < w.path.length; j++) assert(B.options[w.path[j - 1]].includes(w.path[j]));
    assert(w.path.every((i) => B.ownerMap(c.south.tiles)[i]?.k === 0));
  }
  commit(g, [{ op: "priority", at: well, priority: 0 }]);
  assert(!day().by.get(h).from[2]);
  assert.deepEqual(reload(s), s);
});
test("distant houses depend on weight along actual roads, not a circle through buildings", () => {
  const { s, g } = town(false);
  s.stock.fill(1000);
  commit(g, [...B.avenue(8, 0, 8, 11), plan(7, 0, 2), plan(9, 0, 3), plan(7, 11, 1)]);
  const road = s.civic.south;
  const inspect = () => B.crew(B.network(road.tiles), 8).homes[0];
  assert(inspect().linked && !inspect().from[2]);
  commit(
    g,
    Array.from({ length: 11 }, (_, j) => rise(8, j + 1)),
  );
  assert(inspect().from[2] && inspect().from[3]);
  const work = B.crew(B.network(road.tiles), 8);
  assert.equal(work.walks[0].cost, 11);
  assert.equal(work.walks[0].path.length, 12);
  assert.deepEqual(reload(s), s);
});
test("finite carts and rotating stock prevent invented meals, even with empty shelves", () => {
  const { s, g, c, day } = town(false);
  s.stock.fill(1000);
  commit(g, [
    ...B.avenue(8, 0, 8, 5),
    plan(7, 0, 3),
    plan(9, 0, 2),
    ...[1, 2, 3, 4].flatMap((y) => [plan(7, y, 1), plan(9, y, 1)]),
  ]);
  c.goods.fill(0);
  assert(B.regulate(g, 1));
  const w = day();
  assert.equal(w.walks.filter((x) => x.k === 3).length, 5);
  assert.equal(w.walks.filter((x) => x.k === 2).length, 6);
  assert.equal(c.south.last.served, 0);
  assert.equal(c.south.last.coin, 0);
  c.goods[6] = 15;
  const n = day(0);
  assert.equal(n.homes.filter((l) => l.meal === 6).length, 5);
  assert.equal(c.south.last.used, 5);
  assert.equal(c.goods[6] + c.last.used[6], 15);
  assert(B.regulate(g, 2));
  c.goods[6] = 4;
  day(0);
  assert(c.south.last.used <= 2);
  assert(!B.regulate(g, 3));
});
test("fire protection responds to active risks, closes work and releases it on the following day", () => {
  const { s, g, c, b, day } = town();
  const oven = () => b.tiles.find((t) => t.k === 5),
    fire = b.tiles.find((t) => t.k === 7);
  const stop = { op: "priority", at: fire.at, priority: 0 };
  commit(g, [stop]);
  oven().risk = 99;
  day();
  assert(B.danger(oven()));
  assert(!day().by.get(oven().at).open);
  assert.equal(b.last.bread, 0);
  commit(g, [{ ...stop, priority: 2 }]);
  const aid = day().by.get(oven().at);
  assert(aid.warded && !aid.open);
  assert.equal(b.last.extinguished, 1);
  assert(!B.danger(oven()));
  assert(day().by.get(oven().at).open);
  assert(c.last.harvest[1] > 0);
  assert.deepEqual(reload(s), s);
});
test("forecasts are copies, day batches and single steps agree through seasonal transitions", () => {
  const { s, b } = town();
  const copy = structuredClone(s);
  const expectation = C.forecast(s, 2, 7);
  assert.deepEqual(s, copy);
  C.advance(s, 2, 7, true);
  assert.deepEqual(expectation.next.civic, s.civic);
  assert.notEqual(expectation.next.civic.south, b);
  const stepped = structuredClone(s);
  C.advance(s, 3, 829);
  for (let i = 0; i < 829; i++) C.advance(stepped, 3, 1);
  assert.deepEqual(stepped, s);
  assert.deepEqual(reload(s), s);
});
test("the developed quarter earns every charter and makes ships via cloth and ceramics", () => {
  const g = metropolis(),
    s = g.s,
    c = s.civic;
  const before = structuredClone(s.buildings),
    q = commit(g, B.quarter());
  assert.deepEqual(before, s.buildings);
  assert(q.built > 100);
  const b = c.south;
  const graph = B.network(b.tiles);
  assert(graph.sites.every((l) => l.linked));
  let previous = 0;
  for (let i = 0; i < 48; i++) {
    const cargo = c.goods.slice();
    const f = C.forecast(s, i % 4);
    const { ledger } = C.advance(s, i % 4, 5 - c.tick, true);
    assert.deepEqual(f.next.civic, c);
    assert.equal(b.ships, previous + b.last.launch);
    previous = b.ships;
    for (let j = 0; j < cargo.length; j++) {
      if (j === C.routeGoods[i % 4] || c.watch?.active) continue;
      assert.equal(c.goods[j], cargo[j] + ledger.out.harvest[j] - ledger.out.used[j] - ledger.out.sold[j]);
    }
  }
  assert.equal(b.achieved, 127);
  assert(b.ships >= 3);
  assert.equal(b.last.lit, 0);
  assert(b.peak >= 80);
  for (const p of B.challenges) {
    const bank = c.seals;
    assert(B.claim(g, p.id));
    assert(!B.claim(g, p.id));
    assert.equal(c.seals, bank + p.seals);
  }
  assert.deepEqual(reload(s), s);
  const t = JSON.stringify(s);
  assert(Buffer.byteLength(t) < 128 * 1024);
});
test("invalid settlements cannot smuggle overlapping or out-of-bounds buildings or broken ranks", () => {
  const { s } = town();
  for (const corrupt of [
    (b) => (b.tiles = b.tiles.filter((t) => t.at !== B.gate)),
    (b) => b.tiles.push({ ...b.tiles[0] }),
    (b) => (b.tiles.find((t) => !t.k).risk = 2),
    (b) => (b.tiles[0].c = -1),
    (b) => (b.tiles.find((t) => t.k === 3).l = 2),
    (b) => (b.tiles[0].at = 0),
    (b) => (b.rules = 1.5),
    (b) => (b.tiles.find((t) => !t.k).priority = 2),
    (b) => (b.claim = 63),
    (b) => (b.achieved = 254),
    (b) => (b.keels = 4),
    (b) => (b.tiles = [null]),
    (b) => (b.last = null),
  ]) {
    const copy = structuredClone(s);
    corrupt(copy.civic.south);
    assert.throws(() => reload(copy), /存档/, String(corrupt));
  }
});

test("blueprints reproduce tiers and dispatch but never import a household, a claim or income", () => {
  const { s, b, g, day } = town();
  day();
  day();
  commit(g, [rise(8, 0), { op: "priority", at: at(7, 2), priority: 2 }, { op: "color", at: at(7, 1), c: 3 }]);
  const plan = B.design(b.tiles);
  assert(B.readDesign(plan));
  assert.equal(B.readDesign([]), null);
  assert.equal(B.readDesign([null]), null);
  assert.equal(B.readDesign([...plan, plan[1]]), null);
  assert.equal(B.readDesign(plan.map((t) => ({ ...t, l: 100 }))), null);
  const cold = town(false),
    copy = B.applyDesign(B.initial().tiles, plan, 1);
  assert.equal(copy.skipped, 0);
  const q = commit(cold.g, copy.ops);
  assert.deepEqual(q.cost, [67, 25, 0, 0, 52]);
  assert.deepEqual(B.design(cold.c.south.tiles), plan);
  assert(cold.c.south.tiles.every((t) => !t.h && !t.risk));
  assert.equal(cold.c.south.achieved, 0);
  assert.equal(B.applyDesign(cold.c.south.tiles, plan, 1).ops.length, 0);
  const full = B.quote({ ...s, civic: { ...s.civic, south: null }, buildings: [{ level: 3 }] }, B.quarter());
  const partial = B.applyDesign(b.tiles, B.design(full.tiles), 1);
  assert(partial.skipped > 0);
  assert(!B.quote(s, partial.ops).error);
});
