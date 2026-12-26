"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  Q = require("../../js/frost/company");
const { run } = require("./homecoming");
const copy = (s) => F.load(JSON.stringify(s), s.time);
const sail = (g, route, n, offline = false) => {
  g.setRoute(route);
  assert.equal(g.advance(g.s.time + Math.ceil(n * g.period * 1000), offline), n);
};
function unlock() {
  const g = run(3);
  for (const i of [0, 1, 2, 3]) sail(g, i, 95);
  while (g.s.party < 5) assert(g.recruit());
  for (const id of [3, 4, 5]) {
    assert(Q.train(g, "member", id, 0));
    assert(Q.choose(g, "active", id));
    for (const n of [1, 2]) assert(Q.train(g, "member", id, n));
  }
  return g;
}
test("old saves keep their previous pace, starters, route and accumulated fractional fight", () => {
  const g = run(7),
    s = g.s;
  assert.equal(g.advance(32500, true), 3);
  const old = structuredClone(s);
  delete old.company;
  delete old.offline.spoils;
  const restored = copy(old);
  assert.equal(restored.tick, 0.25);
  assert.deepEqual(restored.company, Q.initial());
  assert.deepEqual(restored.offline.spoils, [0, 0, 0, 0]);
  assert.equal(g.period, 10);
  assert.equal(s.company.loot[0], 3);
  assert.equal(g.advance(50000), 2);
  assert.deepEqual(s.company.loot, [7, 0, 0, 0]);
  assert.equal(Q.train(g, "member", 0, 1), false);
  assert.equal(Q.claim(g, 0, 0), true);
  assert.equal(Q.claim(g, 0, 0), false);
  assert.deepEqual(s.company.loot, [15, 4, 4, 4]);
  assert.deepEqual(copy(s), s);
});
test("roles, unlocks and alternate specializations enforce the current rank, inventory and crew", () => {
  const g = run(),
    s = g.s;
  assert.deepEqual(Q.line(s), [0]);
  sail(g, 3, 19);
  assert(!Q.train(g, "member", 5, 0));
  assert(!Q.choose(g, "formation", 1));
  assert(!Q.choose(g, "active", 1));
  assert(!Q.choose(g, "trait", 5, 1));
  assert(g.recruit());
  assert.deepEqual(Q.line(s), [0, 1]);
  sail(g, 1, 5);
  assert(Q.train(g, "member", 4, 0));
  assert(Q.choose(g, "active", 4));
  const before = structuredClone(s);
  for (const [field, id, choice] of [
    ["active", 4],
    ["active", 3],
    ["active", 100],
    ["formation", 3],
    ["trait", 4, 1],
    ["banner", 0],
    ["banner", null],
    ["trait", 0, 1],
  ])
    assert(!Q.choose(g, field, id, choice));
  for (const [kind, id, expected] of [
    ["member", 4, 0],
    ["member", 4, 1],
    ["member", -1, 0],
    ["bad", 0, 0],
    ["banner", 4, 0],
  ])
    assert(!Q.train(g, kind, id, expected));
  assert.deepEqual(s, before);
  const h = unlock(),
    a = h.s.company;
  assert.deepEqual(Q.line(h.s), [3, 4, 5]);
  let d = Q.measure(h.s, 1);
  assert(d.links[1]);
  assert(Q.choose(h, "trait", 4, 1));
  let m = Q.measure(h.s, 1);
  assert.equal(m.stats[1], d.stats[1] + 4);
  assert.equal(m.speed, d.speed - 8);
  assert(Q.choose(h, "trait", 5, 1));
  assert(Q.choose(h, "active", 0));
  assert(Q.measure(h.s, 3).links[3]);
  assert.equal(a.rank[4], 3);
  assert.deepEqual(copy(h.s), h.s);
});
test("four formations and four routes settle predicted materials and city revenue exactly", () => {
  const g = unlock();
  const C = require("../../js/frost/civic");
  assert(C.found(g));
  for (let i = 0; i < 4; i++) {
    Q.choose(g, "formation", i);
    g.s.tick = 0.873;
    const initial = JSON.stringify(g.s);
    for (let n = 0; n < 4; n++) {
      const expected = g.forecast(n),
        sim = run(1, copy(g.s));
      assert.equal(JSON.stringify(g.s), initial);
      sim.setRoute(n);
      const wins = sim.advance(g.s.time + 3600000);
      assert.deepEqual(sim.online, expected);
      assert.equal(expected.runs[n], wins);
      const form = Q.measure(g.s, n);
      assert.equal(expected.spoils[n], wins + expected.leaders * form.captain);
      assert.equal(sim.s.company.loot[n] - g.s.company.loot[n], expected.spoils[n]);
      assert.equal(sim.s.civic.bank - g.s.civic.bank, expected.revenue);
    }
  }
});
test("all 32 permanent commissions can be earned and all companions and banners can be maximized", () => {
  const g = unlock(),
    a = g.s.company;
  for (let i = 0; i < 4; i++) {
    // Two absences within the eight-hour settlement limit.
    sail(g, i, 2550, true);
    sail(g, i, 2550, true);
    for (let n = 0; n < 8; n++) assert(Q.claim(g, i, n));
    assert.equal(Q.contract(g.s, i), null);
    assert(!Q.claim(g, i, 8));
  }
  for (let i = 0; i < 6; i++) {
    while (a.rank[i] < 8) assert(Q.train(g, "member", i, a.rank[i]));
    assert(!Q.train(g, "member", i, 8));
  }
  for (let i = 0; i < 4; i++) {
    while (a.pennants[i] < 5) assert(Q.train(g, "banner", i, a.pennants[i]));
    assert(!Q.train(g, "banner", i, 5));
  }
  assert.deepEqual(g.s, copy(g.s));
});
test("one banner modifies both the displayed hero and same-route expedition. Gear changes lock when away", () => {
  const g = unlock(),
    s = g.s;
  for (let i = 0; i < 4; i++) assert(Q.train(g, "banner", i, 0));
  const base = g.attributes,
    normal = g.periodAt(0),
    other = g.periodAt(1);
  assert(Q.choose(g, "banner", 0));
  assert.equal(g.attributes.hp, base.hp + 16);
  assert.equal(g.h.hp, g.attributes.hp);
  assert.equal(g.attributes.armor, base.armor + 4);
  assert(g.periodAt(0) < normal);
  assert.equal(g.periodAt(1), other);
  assert(Q.choose(g, "banner", 1));
  assert.equal(g.attributes.hp, base.hp);
  assert.equal(g.attributes.m.steel, base.m.steel + 3);
  assert.equal(g.attributes.m.force, base.m.force + 5);
  assert(Q.choose(g, "banner", 2));
  assert.equal(g.attributes.m.pierce, base.m.pierce + 2);
  assert(Q.choose(g, "banner", 3));
  assert.equal(g.attributes.m.regen, base.m.regen + 1);
  assert(g.enter(0));
  const paid = structuredClone(s);
  assert(!Q.choose(g, "banner", -1));
  assert(!Q.choose(g, "active", 0));
  assert(!Q.train(g, "banner", 0, 1));
  assert(!Q.claim(g, 0, 0));
  assert.deepEqual(s, paid);
  assert.equal(g.attributes.m.regen, base.m.regen + 1);
  const rewards = s.company.loot.slice();
  sail(g, 1, 15, true);
  assert.equal(g.support.spoils[1], s.company.loot[1] - rewards[1]);
  assert.deepEqual(g.support.spoils, s.offline.spoils);
  g.home();
  assert(Q.choose(g, "banner", -1));
  assert.deepEqual(g.attributes, base);
});
test("armored enemies receive every deterministic hit, projectile and finisher in order", () => {
  const g = unlock(),
    s = g.s;
  for (let route = 0; route < 4; route++)
    for (let lineup = 0; lineup < 8; lineup++)
      for (const pos of [0, 4]) {
        for (let i = 0; i < 3; i++) Q.choose(g, "active", i + (lineup & (1 << i) ? 3 : 0));
        s.laps = 1000 + pos;
        const a = Q.encounter(s, route);
        assert.equal(a.boss, pos === 4);
        assert.deepEqual(a, Q.encounter(copy(s), route));
        let at = -1,
          hp = a.health;
        for (const h of a.hits) {
          assert(h.at > at && h.launch <= h.at && h.launch > 0);
          assert.equal(a.actors[h.lane], h.id);
          hp -= h.amount;
          at = h.at;
          assert(h.finish ? hp === 0 : hp > 0);
        }
        assert.equal(hp, 0);
        assert(at < 4);
        assert.equal(a.bounty, 1 + (a.boss ? Q.measure(s, route).captain : 0));
      }
});
test("malformed active lanes, unavailable flags and overclaimed routes cannot enter a save", () => {
  for (const mutate of [
    (a) => (a.active[0] = 3),
    (a) => (a.active[1] = 0),
    (a) => (a.formation = 2),
    (a) => (a.rank[1] = 8),
    (a) => (a.rank[0] = 0),
    (a) => (a.rank[2] = null),
    (a) => (a.claimed[3] = 1),
    (a) => (a.banner = null),
    (a) => (a.banner = 3),
    (a) => (a.banner = 2.2),
    (a) => (a.trait[0] = 1),
    (a) => (a.loot[0] = 1e10),
    (a) => (a.wins = [1]),
    (a) => (a.wins[2] = 31),
  ]) {
    const s = F.initial(0);
    mutate(s.company);
    assert.throws(() => copy(s), /存档/);
  }
});

test("field card predicts only the next route material, including captain bonus, pause and storage limit", () => {
  const g = unlock();
  const s = g.s;
  for (const id of [0, 1, 2, 3]) {
    g.setRoute(id);
    const route = F.route(s);
    assert.equal(route,id);
    for (const lap of [2, 4, 5, 18, 19]) {
      s.laps = lap;
      for (const stored of [0, 999999998, 999999999]) {
        s.company.loot[id] = stored;
        const before = JSON.stringify(s);
        const pending = Q.parcel(s, id);
        assert.equal(pending, g.shipment(id, 1).spoils[id]);
        assert.equal(JSON.stringify(s), before);
        s.paused = true;
        assert.equal(Q.parcel(s, id), null);
        s.paused = false;
      }
    }
  }
});
