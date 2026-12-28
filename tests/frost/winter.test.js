"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../js/frost/winter");
const U = require("../../js/frost/winter-ui");
const L = require("../../js/frost/winter-log");
const O = require("../../js/frost/ordinance");
const C = require("../../js/frost/civic");
const J = require("../../js/frost/journal");
const F = require("../../js/frost/model");
const A = require("../../js/frost/threshold");
const { run } = require("./homecoming");
const { records, next, beginner, town, escort, returned } = require("./winter-run");
const load = (s) => F.load(JSON.stringify(s), s.time);
const stock = (s) => [...s.stock, ...s.company.loot, ...s.civic.goods];
const apply = (g, q) => C.edictApply(g, C.edictQuote(g, { ...O.policy(g.s), ...q }).ticket);
const pre = records();
test("the quartermaster uses a completed receipt, not tomorrow's projection or an unsigned rich town", () => {
  const g = run(),
    s = g.s;
  assert(g.relocate(3, 4));
  assert(C.found(g));
  next(g);
  assert(!W.quote(g, 1));
  assert(apply(g, { watch: 2 }));
  assert.equal(C.outlook(s, 0).next.civic.edict.last.hungry, 0);
  assert(!W.inspect(s).fed);
  assert(!W.quote(g, 1));
  next(g);
  assert(W.inspect(s).fed);
  const ticket = W.quote(g, 1);
  assert(ticket);
  const c = s.civic;
  assert(W.deliver(g, ticket));
  assert.equal(W.stage(s), 1);
  assert.equal(c.winter.signed, c.day);
  assert(!W.can(s, 1, 0));
  assert(!W.inspect(s).network.wall);
  assert(!W.quote(g, 1));
  assert.deepEqual(load(s), s);
});
test("missing household, interrupted wages and water do not fill an order", () => {
  const g = run();
  assert(C.found(g));
  assert(apply(g, { watch: 2 }));
  next(g);
  assert(g.s.civic.edict.last.thirsty);
  assert(!W.inspect(g.s).fed);
  assert(!W.quote(g, 6));
  const adjusted = run(2, structuredClone(pre[2]));
  assert(W.inspect(adjusted.s).ready);
  const ticket = W.quote(adjusted, 1);
  assert(apply(adjusted, { watch: 0 }));
  const before = stock(adjusted.s);
  assert(!W.deliver(adjusted, ticket));
  assert.deepEqual(stock(adjusted.s), before);
});
test("bread and fish orders cannot be forged, replayed, delivered by another party or used next day", () => {
  const g = run(2, structuredClone(pre[1])),
    other = run(2, structuredClone(pre[1]));
  const s = g.s,
    before = stock(s);
  for (const bogus of [0, -1, null, "1", 5, 8, Infinity, true, undefined])
    assert.equal(W.quote(g, bogus), null);
  const ticket = W.quote(g, 1);
  assert(ticket && !W.deliver(g, null) && !W.deliver(g, {}));
  assert(!W.deliver(other, ticket));
  assert.deepEqual(stock(s), before);
  next(g);
  assert(!W.deliver(g, ticket));
  const fish = W.quote(g, 6),
    bread = W.quote(g, 1);
  const old = s.civic.goods.slice();
  assert(W.deliver(g, fish));
  assert(!W.deliver(g, bread) && !W.deliver(g, fish));
  assert.equal(s.civic.winter.meal, 6);
  old[6] -= 2;
  assert.deepEqual(s.civic.goods, old);
  assert.deepEqual(s, load(s));
});
test("frame and lamp require the entire bill and no partially spent cargo", () => {
  const g = run(3, structuredClone(pre[2])),
    s = g.s;
  const quote = W.quote(g, 1);
  assert(quote);
  const n = s.company.loot[0];
  s.company.loot[0] = 1;
  const before = stock(s);
  assert(!W.deliver(g, quote));
  assert.deepEqual(stock(s), before);
  s.company.loot[0] = n;
  assert(!W.deliver(g, quote));
  const expected = structuredClone(s);
  const q = W.quote(g, 1);
  assert(W.deliver(g, q));
  expected.stock[0] -= 6;
  expected.stock[1] -= 3;
  expected.civic.goods[5]--;
  expected.company.loot[0] -= 2;
  assert.deepEqual(stock(s), stock(expected));
  assert(W.can(s, 1, 0) && !W.deliver(g, q));
  assert(!W.quote(g, 1));
  assert.equal(W.stage(s), 2);
  const copy = C.outlook(s, 0).next;
  copy.civic.winter.wins[0]++;
  assert.equal(W.count(s), 0);
  assert.deepEqual(load(s), s);
});
test("a level two hero reaches the real manifest with the first three lots, no character gifts", () => {
  const g = beginner(),
    s = g.s;
  assert.equal(s.level, 2);
  assert.equal(s.buildings.length, 3);
  assert.equal(s.civic.winter.signed, 1);
  assert.equal(s.civic.winter.built, 2);
  assert.equal(O.muster(s), 2);
  assert.equal(W.inspect(s).network.line, 1);
  assert(!W.hoist(g, 1) && !W.hoist(g, 2));
  assert(!W.can(s, 2, 0));
  assert(g.enterWinter(1, 2));
  assert.match(A.route(g)[2], /东闸/);
  assert(!W.quote(g, 6));
  g.home();
  assert.equal(W.count(s), 0);
  assert.deepEqual(load(s), s);
});
test("a true three-cart victory earns both cloth standards and a single award per tier", () => {
  const g = beginner(),
    s = g.s,
    before = s.civic.seals;
  escort(g, 1);
  assert.equal(g.convoyPrize.seals, 3);
  assert.equal(s.civic.seals, before + 3);
  assert.equal(W.settle(g), null);
  assert(!W.hoist(g, 2));
  g.home();
  assert(W.hoist(g, 1));
  assert(W.hoist(g, 2));
  assert(!W.hoist(g, 2));
  assert.equal(load(s).civic.winter.flag, 2);
  assert(W.hoist(g, 0));
  assert(!W.hoist(g, 4));
  const goods = stock(s).slice(5);
  escort(g, 2);
  assert.equal(g.convoyPrize.seals, 0);
  assert.equal(W.count(s), 2);
  assert.equal(s.civic.seals, before + 3);
  assert.deepEqual(stock(s).slice(5), goods);
  assert.deepEqual(load(s), s);
});
test("gate journal keeps actual escorted routes separate from normal siege and follows earlier failures", () => {
  const g = returned(),
    s = g.s,
    [recent, win] = s.fights;
  assert(J.valid(s.fights));
  assert.equal(J.similar(s.fights, 0), 1);
  assert.equal(L.read(win.wall).seals, 3);
  assert.equal(L.read(win.wall).saved, 3);
  assert.equal(L.read(recent.wall).seals, 0);
  assert.deepEqual(
    L.read(win.wall).carts.map((c) => c.lane),
    [2, 0, 1]
  );
  assert(L.read(recent.wall).carts.some((c) => c.status === 2));
  assert(L.read(recent.wall).carts.some((c) => c.status === 3));
  const old = structuredClone(win);
  delete old.wall.winter;
  assert(J.valid([old]));
  assert.equal(J.similar([recent, old, win], 0), 2);
  assert.equal(L.read(old.wall), null);
  assert.deepEqual(load(s).fights, s.fights);
});
test("invalid winter dates, badges, route tampering and manufactured cargo damage fail import", () => {
  const s = returned().s;
  for (const edit of [
    (q) => (q.signed = 0),
    (q) => (q.built = 0),
    (q) => (q.meal = 0),
    (q) => (q.signed = 999),
    (q) => (q.wins[0] = 22),
    (q) => (q.full[0] = 2),
    (q) => (q.flag = 3),
    (q) => (q.stash = 3),
    (q) => q.full.pop(),
    (q) => {
      q.wins[0] = 0;
      q.full[0] = 0;
      q.flag = 1;
    },
  ]) {
    const t = structuredClone(s);
    edit(t.civic.winter);
    assert.throws(() => load(t), /存档格式/, String(edit));
  }
  for (const edit of [
    (q) => (q[0] = 3),
    (q) => (q[1] = 5),
    (q) => q[2].pop(),
    (q) => (q[2][0][0] = 3),
    (q) => (q[2][2][1] = 0),
    (q) => q[2][0][7]++,
    (q) => (q[2][0][10] = 251),
    (q) => (q[2][0][11] = 999),
    (q) => (q[2][0][3] = 21),
    (q) => (q[2][1][2] = -1),
  ]) {
    const t = structuredClone(s);
    edit(t.fights[1].wall.winter);
    assert.throws(() => load(t), /存档格式/, String(edit));
  }
});
test("board reviews are pure, buttons agree with the inspected tier and each order is cancellable", () => {
  const g = run(2, structuredClone(pre[1]));
  const before = structuredClone(g.s);
  const u = U.state();
  U.open(g.s, u, 6);
  assert.equal(u.rank, 6);
  assert(U.select(g, u, "winterMeal", 6));
  assert(!U.select(g, u, "winterMeal", 3));
  assert(U.select(g, u, "winterQuote", 0));
  assert(u.ticket);
  assert(U.select(g, u, "winterCancel", -1));
  assert(!u.ticket);
  assert(U.select(g, u, "winterPage", 2));
  assert(!U.select(g, u, "winterLead", 3));
  assert.deepEqual(g.s, before);
  const high = town();
  U.open(high.s, u, { rank: 3, lead: 0 });
  assert.equal(u.chapter, 2);
  assert.equal(u.rank, 3);
  assert.deepEqual(U.lanes(u.lead), [0, 1, 2]);
});
