"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  P = require("../../js/frost/engram");
const cut = (id, rank = 2, roll = 31) => ({ id, rank, roll });
function forge() {
  const s = F.initial(100),
    g = new F.World(s);
  P.give(s.delve, 20);
  s.stock = [50, 50, 50, 50, 200];
  const item = { ...A.blank(0), tier: 2 };
  item.imprint = { ...A.profile(item), mods: [cut(0), cut(4)], holes: 2, stones: [0, 0] };
  s.bag.push(item);
  return { s, g, item, d: s.delve };
}
test("old saves get a blank archive, impossible currencies, floors and prints do not load", () => {
  const s = F.initial(0);
  delete s.delve;
  assert.deepEqual(F.load(JSON.stringify(s), 1).delve, P.initial());
  for (const bad of [
    { wax: NaN },
    { rescues: -1 },
    { best: [0, 1, 0], victories: [0, 1, 0] },
    { best: [13, 1, 1], victories: [14, 1, 1] },
    { prints: [] },
    { lore: 512 },
  ]) {
    s.delve = { ...P.initial(), ...bad };
    assert.throws(() => F.load(JSON.stringify(s), 1));
  }
  for (const bad of [cut(2), cut(0, -1), cut(0, 0), cut(0, 6), cut(0, 2, 101)]) {
    s.delve = P.initial();
    s.delve.prints[0] = bad;
    assert.throws(() => F.load(JSON.stringify(s), 1));
  }
});
test("a rubbing salvages one piece and both socketed stones, and retains only the best chosen modifier", () => {
  const { g, s, d, item } = forge();
  const same = structuredClone(item),
    stones = s.arsenal.stones[0];
  const q = P.source(g, 0, 1);
  assert(q);
  assert(P.record(g, q));
  assert(!P.record(g, q));
  assert.equal(s.bag.length, 0);
  assert.equal(d.wax, 19);
  assert.equal(s.arsenal.stones[0], stones + 2);
  assert.equal(P.known(s), 1);
  assert.equal(d.prints[0], null);
  assert.deepEqual(d.prints[4], cut(4));
  s.bag.push(same);
  assert(!P.source(g, 0, 1));
  same.imprint.mods[1].roll = 100;
  assert(P.record(g, P.source(g, 0, 1)));
  assert.deepEqual(d.prints[4], cut(4, 2, 100));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
test("rubbings reject protected pieces, moved pieces, stale rolls, forged quotes and double spending", () => {
  for (const change of [
    ({ item }) => (item.locked = true),
    ({ item }) => (item.kit = 4),
    ({ item }) => item.imprint.mods[0].roll++,
    ({ d }) => (d.wax = 0),
    ({ s, item }) => s.bag.unshift(structuredClone(item)),
    ({ g }) => g.enter(0),
    ({ d }) => (d.prints[0] = cut(0, 3)),
    ({ s }) => (s.bag.length = 0),
  ]) {
    const x = forge(),
      q = P.source(x.g, 0, 0);
    change(x);
    const raw = JSON.stringify(x.s);
    assert(!P.record(x.g, q));
    assert.equal(JSON.stringify(x.s), raw);
  }
  const { g, d, item } = forge();
  assert(!P.source(g, -1, 0) && !P.source(g, 0, 2) && !P.source(g, 0, -1));
  const q = P.source(g, 0, 0);
  q.wax = -1;
  q.mod = cut(1);
  assert(P.record(g, q));
  assert.equal(d.wax, 19);
  assert.deepEqual(d.prints[0], item.imprint.mods[0]);
});
test("compatible engraving recalculates attributes, charges once and retains the original family, seals and stones", () => {
  const { g, s, item, d } = forge();
  const before = g.attributes.attack;
  d.prints[0] = cut(0);
  assert(!P.plan(g, 1, 0, 0));
  const first = P.plan(g, 0, 0, 0);
  assert(first);
  first.cost.fill(0);
  first.wax = -2;
  first.next.mods = [];
  assert(P.etch(g, first));
  assert(!P.etch(g, first));
  assert.equal(d.wax, 17);
  assert.deepEqual(s.stock, [50, 43, 48, 50, 168]);
  assert.equal(d.etched, 1);
  assert(g.attributes.attack > before);
  assert.deepEqual(s.equip[0].imprint.mods, [cut(0)]);
  g.equip(0);
  assert.equal(s.equip[0], item);
  d.prints[4] = cut(4, 4);
  assert(!P.plan(g, 0, 0, 4));
  assert(P.etch(g, P.plan(g, 0, 1, 4)));
  assert.deepEqual(item.imprint.stones, [0, 0]);
  assert.deepEqual(item.imprint.mods, [cut(0), cut(4, 4)]);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
test("engraving enforces allowed parts, exclusivity, costs, stale target identity and the tier slot cap", () => {
  const { g, s, d } = forge();
  d.prints[0] = cut(0, 5);
  assert(!P.plan(g, 0, 1, 0));
  assert(!P.plan(g, 1, 0, 0));
  const q = P.plan(g, 0, 0, 0);
  s.stock[3] = 0;
  assert(!P.etch(g, q));
  s.stock[3] = 15;
  assert.equal(d.wax, 20);
  g.equip(0);
  assert(!P.etch(g, q));
  assert.equal(d.etched, 0);
  const p = P.plan(g, 0, 0, 0);
  s.equip[0].locked = true;
  assert(!P.etch(g, p));
  delete s.equip[0].locked;
  d.prints[0] = cut(0, 5, 100);
  assert(!P.etch(g, p));
  assert(P.etch(g, P.plan(g, 0, 0, 0)));
  assert(!P.plan(g, 0, 0, 0));
  assert.equal(d.wax, 14);
});
