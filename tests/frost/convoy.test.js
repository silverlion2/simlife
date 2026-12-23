"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const C = require("../../js/frost/civic"),
  V = require("../../js/frost/convoy"),
  B = require("../../js/frost/borough"),
  F = require("../../js/frost/model");
const reload = (s) => F.load(JSON.stringify(s), s.time);
function game(level = 2) {
  const s = F.initial(0),
    g = new F.World(s);
  s.buildings[0].level = level;
  const c = s.civic;
  assert(C.found(g));
  return { g, s, c, quote: (i, m = 0, n = 1) => V.proposal(c, C.pier(s), i, m, n) };
}
test("a harbor charter requires the second hall, an open market and live stock", () => {
  const { s, g, c, quote } = game(1);
  const prior = structuredClone(s);
  delete prior.civic.convoy;
  assert.deepEqual(reload(prior), s);
  assert.equal(quote(0).code, "closed");
  assert(!C.sail(g, quote(0)));
  assert(!C.schedule(g, 2, 0));
  assert.equal(c.convoy, null);
  s.buildings[0].level = 2;
  const first = quote(0);
  assert(first.ready);
  assert.equal(quote(0, 0, 2).code, "capacity");
  assert.equal(quote(1).code, "stock");
  for (const n of [-1, 0.5, 0, 4, "1", NaN]) assert.equal(quote(0, 0, n), null);
  c.goods[1] = 2;
  assert(!C.sail(g, first));
  c.goods[1] = 6;
  C.advance(s, 2, 5);
  assert(!C.sail(g, first), "an expired quote cannot collect newer prices");
  assert.equal(c.convoy, null);
  const before = c.goods.slice(),
    q = quote(0);
  q.t.cost.fill(0);
  q.t.pay = 99999;
  q.leg.tier = 3;
  assert(C.sail(g, q));
  assert.deepEqual(
    c.goods,
    before.map((v, i) => v - V.routes[0].cost[i]),
  );
  assert(!C.sail(g, q));
  assert.equal(c.convoy.legs[0].tier, 0);
  assert.equal(quote(0).code, "busy");
  assert.equal(quote(2).code, "berths");
  assert.deepEqual(reload(s), s);
});
test("a cleared convoy pays the original quote and unloads after an exact round trip", () => {
  const { s, g, c, quote } = game();
  c.day = 4;
  const q = quote(0),
    { t } = q;
  assert(C.sail(g, q));
  const f = c.convoy,
    l = f.legs[0];
  C.advance(s, 1, t.days * 5 - 1);
  assert.equal(V.phase(l), 2);
  assert.equal(f.paid[0], 0);
  const before = c.bank,
    empty = structuredClone(s);
  empty.civic.convoy = null;
  C.advance(empty, 1, 1);
  C.advance(s, 1, 1);
  assert.equal(c.bank - empty.civic.bank, t.pay);
  assert(c.bank > before);
  assert.deepEqual(
    c.goods,
    empty.civic.goods.map((v, i) => v + t.cargo[i]),
  );
  assert.equal(f.history[0].id, l.id);
  assert.equal(f.paid[0], 1);
  assert.equal(f.legs[0], null);
  assert.equal(f.gold, t.pay);
  assert(!V.release(c, 0, l.id, 3));
  assert(!C.unload(g, 0, l.id, {}, true));
  assert.deepEqual(reload(s), s);
});
test("escorting counts only the requested route before cutoff, across partial days", () => {
  const { s, g, c, quote } = game();
  c.tick = 4;
  const q = quote(0, 1);
  assert(C.sail(g, q));
  const f = c.convoy,
    l = f.legs[0];
  C.advance(s, 0, q.t.guard - 1);
  assert.equal(l.guard, q.t.guard - 1);
  C.advance(s, 1, q.t.out * 5);
  assert.equal(V.phase(l), 1);
  C.advance(s, 0, 100);
  assert.equal(l.guard, q.t.guard - 1);
  assert.equal(l.elapsed, q.t.out);
  assert.equal(f.paid[0], 0);
  assert.deepEqual(reload(s), s);
  const r = V.receipt(c, l, C.room(s), true);
  assert(!C.unload(g, 0, l.id, { ...r, gold: 5 }, true));
  assert(C.unload(g, 0, l.id, r, true));
  assert.equal(f.loss[0], 1);
  assert.equal(f.history[0].gold, Math.floor(q.t.pay * 0.45));
  assert.equal(f.history[0].saved, -2);
  assert(!C.unload(g, 0, l.id, r, true));
  assert.deepEqual(reload(s), s);
});
test("a protected route is safe, including at the end of a storm season", () => {
  for (let day = 0; day < 21; day++) {
    const { s, g, c, quote } = game();
    c.day = day;
    c.tick = 4;
    c.goods.fill(12);
    const i = day % 4,
      q = quote(i, 1);
    assert(C.sail(g, q));
    C.advance(s, i, q.t.guard);
    C.advance(s, [2, 0, 3, 2][i], q.t.days * 5 - 4 - q.t.guard);
    assert.equal(c.convoy.paid[i], 1, "failed sailing at day " + day);
    assert.equal(c.convoy.seals, 1);
    assert.deepEqual(reload(s), s);
  }
});
test("rescue releases only the bound vessel and pays on arrival, never on a retry", () => {
  const { s, g, c, quote } = game();
  const q = quote(3, 2);
  assert(C.sail(g, q));
  const f = c.convoy,
    l = f.legs[3],
    id = l.id;
  C.advance(s, 0, 50);
  assert.equal(V.phase(l), 1);
  assert(!V.release(c, 3, id + 1, 3));
  assert(!V.release(c, 3, id, 4));
  assert(V.release(c, 3, id, 3));
  assert.equal(V.phase(l), 2);
  assert.equal(f.gold, 0);
  assert(!V.release(c, 3, id, 3));
  assert.deepEqual(reload(s), s);
  C.advance(s, 1, q.t.back * 5);
  assert.equal(f.gold, q.t.pay + 51);
  assert.equal(f.seals, q.t.seals + 1);
  assert.equal(f.saves[3], 1);
  assert.equal(f.best[3], 3);
  assert.deepEqual(reload(s), s);
});
test("a full warehouse holds a manual ship until sale or free space, without double credit", () => {
  const { s, g, c, quote } = game(),
    q = quote(1);
  c.goods[5] = 3;
  c.goods[4] = C.room(s) - 3;
  assert(C.sail(g, quote(1)));
  const f = c.convoy,
    l = f.legs[1];
  C.advance(s, 1, q.t.days * 5);
  assert.equal(V.phase(l), 3);
  assert(!f.paid[1]);
  const r = V.receipt(c, l, C.room(s));
  assert.equal(r.sold, q.t.cargo[4]);
  assert.deepEqual(reload(s), s);
  c.goods[4] -= 3;
  assert(!C.unload(g, 1, l.id, r));
  const next = V.receipt(c, l, C.room(s));
  assert(C.unload(g, 1, l.id, next));
  assert.equal(f.gold, q.t.pay + (q.t.cargo[4] - 3) * 2);
  assert.equal(c.goods[4], C.room(s));
  assert.equal(f.history[0].sold, r.sold - 3);
  assert(!C.unload(g, 1, l.id, next));
  assert.deepEqual(reload(s), s);
});
test("auto contracts wait for residents' stock, can stop mid-voyage and sell their own overflow", () => {
  const { s, g, c } = game();
  assert(!C.schedule(g, 0, 0, 2));
  assert(!C.schedule(g, 0, 2));
  assert(C.schedule(g, 0, 0));
  const f = c.convoy;
  assert(!V.reserve(g, 9));
  assert(V.reserve(g, 0));
  C.advance(s, 1, 5);
  assert(!f.legs[0]);
  c.goods.fill(16);
  c.goods[0] = C.room(s);
  C.advance(s, 1, 5);
  assert(f.legs[0].repeat);
  assert(C.schedule(g, 0, -1));
  C.advance(s, 1, 85);
  assert.equal(f.paid[0], 1);
  assert.equal(f.history[0].sold, 5);
  assert.equal(f.legs[0], null);
  assert.deepEqual(reload(s), s);
});
test("shipment forecast, one-battle increments and one offline batch agree for parallel vessels", () => {
  const g = require("./metropolis").metropolis(),
    s = g.s,
    c = s.civic;
  c.goods.fill(66);
  assert.equal(C.pier(s).slots, 2);
  assert(C.schedule(g, 2, 0, 2));
  assert(C.schedule(g, 0, 0, 1));
  assert(C.schedule(g, 1, 1, 2));
  assert(C.schedule(g, 3, 0, 2));
  const original = structuredClone(s);
  const forecast = C.forecast(s, 1, 1081);
  assert.deepEqual(s, original);
  for (let i = 0; i < 1081; i++) C.advance(original, 1, 1);
  C.advance(s, 1, 1081);
  assert.deepEqual(c, original.civic);
  assert.deepEqual(c, forecast.next.civic);
  assert(c.convoy.serial > 8);
  assert(c.convoy.history.length === 6);
  assert.deepEqual(reload(s), s);
});
test("more berths depend on working piers and successful southern shipbuilding", () => {
  const { s, c } = game(4);
  assert.equal(C.pier(s).slots, 1);
  c.south = B.initial();
  c.south.ships = 3;
  const p = V.access(s, 2, { stages: [{ t: { k: 13 }, open: true }] });
  assert.deepEqual([p.port, p.hall, p.slots, p.load], [true, true, 4, 3]);
  const off = V.access(s, 2, { stages: [{ t: { k: 13 }, open: false }] });
  assert.equal(off.slots, 3);
  const shut = V.access(s, 0, null);
  assert.equal(shut.slots, 2);
  assert.equal(shut.load, 2);
});
test("distress persists during offline settlements and unrelated departures", () => {
  const { s, g, c, quote } = game();
  assert(C.sail(g, quote(0, 2)));
  const before = structuredClone(c.convoy.legs[0]);
  g.advance(s.time + 28800000, true);
  assert.deepEqual(before, c.convoy.legs[0]);
  assert.equal(c.convoy.serial, 1);
  assert(!c.convoy.paid.some(Boolean));
  assert.deepEqual(reload(s), s);
});
test("rejects corrupt manifests, impossible victories, phantom cargo and duplicated receipts", () => {
  const { s, g, c, quote } = game();
  assert(C.sail(g, quote(0, 2)));
  const l = c.convoy.legs[0];
  const r = V.receipt(c, l, C.room(s), true);
  assert(C.unload(g, 0, l.id, r, true));
  assert(C.sail(g, quote(0, 1)));
  assert.deepEqual(reload(s), s);
  for (const bad of [
    (f) => f.serial++,
    (f) => (f.legs[0].id = 1),
    (f) => (f.legs[0].port = 1),
    (f) => (f.legs[0].guard = 14),
    (f) => (f.legs[0].elapsed = -1),
    (f) => (f.legs[0].tier = 2),
    (f) => (f.legs[0].day = 15),
    (f) => (f.legs[0].saved = 2),
    (f) => (f.saves[0] = 1),
    (f) => (f.pressure[0] = 72),
    (f) => (f.best[1] = 1),
    (f) => (f.history[0].sold = 65),
    (f) => (f.history[0].id = f.legs[0].id),
    (f) => (f.history[0].gold = 9000),
    (f) => (f.orders[2] = { mode: 2, load: 2 }),
    (f) => (f.loss[0] = 0),
    (f) => (f.pressure = null),
  ]) {
    const copy = structuredClone(s);
    bad(copy.civic.convoy);
    assert.throws(() => reload(copy), /存档/, String(bad));
  }
});

test("each charted route bills and returns the promised goods including storm clay", () => {
  function cart(items) {
    return Object.fromEntries(items.flatMap((n, i) => (n ? [[C.goods[i], n]] : [])));
  }
  const loads = [
    { 面包: 3, 鲜鱼: 2 },
    { 面包: 2, 陶器: 3 },
    { 布匹: 3, 陶器: 3 },
    { 布匹: 2, 鲜鱼: 2, 香料: 2 },
  ];
  for (let i = 0; i < 4; i++) {
    for (const day of [0, 2, 4]) {
      const { g, c, s, quote } = game();
      c.day = day;
      c.goods.fill(8);
      const start = c.goods.slice();
      const q = quote(i);
      const returns = [
        { 小麦: 5, 亚麻: 4 },
        { 黏土: q.t.wind === 2 ? 9 : 7, 鲜鱼: 3 },
        { 亚麻: 5, 香料: 6 },
        { 小麦: 5, 陶器: 6 },
      ];
      assert.deepEqual(cart(q.t.cost), loads[i]);
      assert.deepEqual(cart(q.t.cargo), returns[i]);
      assert(C.sail(g, q));
      const cargoHold = c.goods.slice();
      assert.deepEqual(cart(start.map((n, k) => n - cargoHold[k])), loads[i]);
      for (let d = 1; d <= q.t.days; d++) {
        c.day++;
        V.tick(c, C.pier(s), C.room(s));
      }
      assert.equal(c.convoy.legs[i], null);
      assert.deepEqual(cart(c.goods.map((n, k) => n - cargoHold[k])), returns[i]);
      assert.equal(c.convoy.gold, q.t.pay);
      assert.equal(c.convoy.paid[i], 1);
    }
  }
});
