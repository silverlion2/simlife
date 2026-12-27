"use strict";
// Boundary fixtures deliberately include both the normal storage ceiling
// and one extra unit that legacy saves can still legally carry.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const T = require("../../js/frost/trail");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const D = require("../../js/frost/dispatches");
const ceiling = 999999999;
const legacy = ceiling + 1;
const balances = [legacy, ceiling, ceiling - 1, ceiling - 4, ceiling - 44, ceiling - 200];
const credit = (n, gross) => Math.min(gross, Math.max(0, ceiling - n));
function setup(stock, emit = () => {}) {
  let seed = 421;
  const s = F.initial(0);
  s.stock.fill(stock);
  const g = new F.World(s, emit, () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  return g;
}
function reload(s) {
  const next = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(next, s);
  return next;
}
function journal(g) {
  const { s, summary } = g;
  assert.equal(s.fights[0].gold, summary.gold);
  assert.equal(s.fights[0].core, summary.core);
  const saved = reload(s);
  g.finish(true);
  assert.deepEqual(s, saved);
}
test("full and legacy warehouses lose no materials to unrelated deposits or zero-credit offline expeditions", () => {
  for (const n of balances) {
    const g = setup(n);
    const { s } = g;
    s.tide.glass = n;
    assert(g.setRoute(3));
    g.gain([0, 0, 0, 0, 0]);
    assert.deepEqual(s.stock, Array(5).fill(n));
    const before = g.forecast(3);
    const runs = g.advance(3600000, true);
    assert.equal(runs, F.runCount(before));
    assert.deepEqual(
      s.offline.cargo,
      s.stock.map((v) => v - n),
    );
    assert.deepEqual(s.offline.cargo, before.cargo);
    assert.equal(s.offline.glass, s.tide.glass - n);
    assert.equal(s.offline.glass, before.glass);
    assert(s.stock.every((v) => v >= n));
    assert(s.tide.glass >= n);
    assert.equal(s.offline.capped, true);
    const saved = reload(s);
    assert.equal(g.advance(s.time, true), 0);
    assert.deepEqual(s, saved);
    assert.equal(new F.World(saved).advance(saved.time, true), 0);
    assert.deepEqual(s, saved);
  }
});
test("one kill and one final reward report actual gold, XP, cores and dragon scales even at the save limit", () => {
  for (const zone of [0, 3])
    for (const n of balances) {
      const g = setup(n);
      const { s } = g;
      s.wins.fill(legacy);
      s.tide.tower = 1;
      s.tide.kills = legacy;
      s.tide.scales = n;
      s.kills = s.xp = legacy;
      s.level = 100;
      reload(s);
      assert(g.enter(zone, 2));
      g.reward({ kind: 0, x: 0, z: 0 });
      g.finish(true);
      assert.equal(g.summary.kills, 1);
      assert.equal(s.kills, legacy);
      assert.equal(s.xp, legacy);
      assert.equal(g.summary.xp, 0);
      assert.equal(g.summary.gold, s.stock[4] - n);
      assert.equal(g.summary.gold, credit(n, 10));
      assert.equal(g.summary.core, s.stock[3] - n);
      assert.equal(g.summary.core, credit(n, 2 * (1 + zone)));
      assert.equal(g.summary.scales, s.tide.scales - n);
      assert.equal(g.summary.scales, credit(n, zone === 3 ? 2 : 0));
      journal(g);
    }
});
test("postal checkpoints, receipts and the battle journal agree near the two different storage ceilings", () => {
  const pilot = require("./postman");
  const C = require("../../js/frost/caravan");
  const g = pilot.first(5),
    s = g.s;
  const run = () => {
    assert(C.enter(g, 0));
    pilot.play(g, [0, 0], { early: true, guard: true, repair: true });
    assert.equal(g.result, "victory");
  };
  // Earn the first mail stamp before constructing the boundary saves.
  run();
  for (const [stock, rivets] of [
    [ceiling - 1, 1e9 - 3],
    [legacy, 1e9],
  ]) {
    g.home();
    s.paused = true;
    s.stock[3] = s.stock[4] = stock;
    s.road.rivets = rivets;
    const before = reload(s);
    run();
    const paid = g.caravan.paid;
    assert(!paid.first && !paid.device);
    assert.equal(paid.rivets, 1e9 - rivets);
    assert.equal(s.road.rivets - rivets, paid.rivets);
    assert.equal(g.summary.gold, credit(stock, 1));
    assert.equal(g.summary.core, credit(stock, 3));
    assert.equal(s.stock[3] - stock, g.summary.core);
    assert.equal(s.stock[4] - stock, g.summary.gold);
    assert.equal(s.road.wins[0], before.road.wins[0] + 1);
    assert.equal(s.fights[0].mode, 7);
    assert.equal(s.road.journey, null);
    assert(!C.settle(g));
    journal(g);
  }
});
test("an opened trail chest credits only the coins which fit, with automatic salvage counted exactly once", () => {
  for (const mode of ["bag", "locker", "salvage"])
    for (const n of balances) {
      const packed = mode === "salvage";
      const cache = [];
      const g = setup(n, (type, p) => {
        if (type === "cache") cache.push(p);
      });
      const { s } = g;
      s.wins[0] = 1;
      if (mode !== "bag") s.bag = Array.from({ length: K.carry }, () => ({ ...A.blank(1), locked: true }));
      if (packed) s.kits.chest = Array.from({ length: K.capacity }, () => ({ ...A.blank(2), locked: true }));
      reload(s);
      assert(g.explore(0));
      const chest = g.trail.rooms.find((r) => r.kind === "chest");
      Object.assign(g.h, { x: chest.x, z: chest.z });
      T.scout(g, 0.025);
      const saved = reload(s);
      T.scout(g, 0.025);
      assert.deepEqual(s, saved);
      assert.equal(cache.length, 1);
      assert.equal(cache[0].retained, !packed);
      if (mode === "locker") assert.equal(s.kits.chest.length, 1);
      assert.equal(cache[0].id, chest.id);
      assert.equal(cache[0].x, chest.x);
      assert.equal(cache[0].z, chest.z);
      const bonus = packed ? g.summary.gold - cache[0].gold : 0;
      assert(bonus >= 0);
      if (packed && n < ceiling) assert(bonus > 0);
      assert.equal(cache[0].gold, credit(n + bonus, 45));
      assert.equal(g.summary.gold, s.stock[4] - n);
      assert.equal(g.summary.gear, Number(!packed));
      // A victory receipt includes the two beacons and the vault. Visit
      // them in order, omitting combat drops to isolate the chest credit.
      for (const kind of ["light", "light", "vault"]) {
        const r = g.trail.rooms.find((r) => r.kind === kind && !r.cleared);
        Object.assign(g.h, { x: r.x, z: r.z });
        g.step(0.025);
        assert.equal(g.trail.active, r.id);
        g.enemies.length = 0;
        g.step(0.025);
        assert(r.cleared);
      }
      assert.equal(g.result, "victory");
      assert.equal(s.saga.recovered[0], 1);
      assert.equal(g.summary.gold, s.stock[4] - n);
      assert.equal(cache.length, 1);
      journal(g);
    }
});
test("split offline receipts identify the first clipped fight without attributing later clipping to it", () => {
  const g = setup(ceiling - 60);
  const { s } = g;
  s.party = 2;
  assert(H.sign(g, 3, 1));
  assert(R.configure(g, 3, 1, [0, 1, 0]));
  const each = new F.World(reload(s));
  const n = 25;
  assert.equal(g.advance(Math.ceil(g.period * 1000 * n), true), n);
  const batch = D.read(g).offline;
  assert.equal(D.frame(batch, 0).capped, false);
  assert.equal(D.frame(batch, n - 1).capped, true);
  for (let i = 0; i < n; i++) {
    const row = D.frame(batch, i);
    const before = each.s.stock.slice();
    each.advance(each.s.time + Math.ceil(each.period * 1000), true);
    assert.equal(row.capped, each.s.offline.capped);
    assert.deepEqual(
      row.cargo,
      each.s.stock.map((n, j) => n - before[j]),
    );
  }
  assert.deepEqual(s.stock, each.s.stock);
  reload(s);
});
test("south quay refunds offset drawing costs before storage and reject a stale capped settlement", () => {
  const B = require("../../js/frost/borough");
  const C = require("../../js/frost/civic");
  const remove = { op: "remove", at: B.index(7, 1) };
  for (const n of balances)
    for (const build of [false, true]) {
      const g = setup(ceiling);
      const { s } = g;
      assert(C.develop(g, B.quote(s, B.settlement())));
      s.stock.fill(n);
      const q = B.quote(s, build ? [remove, B.place(B.index(8, 6))] : [remove]);
      assert.equal(q.error, "");
      const due = [3, 1, 0, 0, 2];
      const expected = due.map((refund, i) => Math.min(refund, q.cost[i] + Math.max(0, ceiling - n)));
      assert.deepEqual(q.credit, expected);
      assert.equal(
        q.capped,
        expected.some((v, i) => due[i] !== v),
      );
      const before = reload(s);
      assert(C.develop(g, q));
      assert.deepEqual(
        s.stock,
        before.stock.map((v, i) => v + expected[i] - q.cost[i]),
      );
      const saved = reload(s);
      assert(!C.develop(g, q));
      assert.deepEqual(s, saved);
    }
  const g = setup(ceiling);
  assert(C.develop(g, B.quote(g.s, B.settlement())));
  const q = B.quote(g.s, [remove]);
  g.gain([300, 300, 300, 0, 300]);
  const before = reload(g.s);
  assert(!C.develop(g, q));
  assert.deepEqual(g.s, before);
});
