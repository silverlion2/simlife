"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const W = require("../../js/frost/tideworks");
const D = require("../../js/frost/dispatches");

function settle(g, n, away = false) {
  assert.equal(g.advance(g.s.time + Math.ceil((n - g.s.tick) * g.period * 1000), away), n);
}
function setup(route, level, laps = 0) {
  const s = F.initial(0);
  const g = new F.World(s);
  g.setRoute(route);
  s.laps = laps;
  s.party = level;
  s.company.formation = Math.min(level - 1, 3);
  s.quarry.tier[route] = 2;
  Object.assign(s.relics.sites[route], { running: true, level: 2, at: 3, light: 31 });
  return g;
}
test("only a deposited batch enters the session archive, with no changes to the campaign format", () => {
  const g = new F.World(F.initial(0));
  assert.deepEqual(D.choices(g), []);
  g.forecast(3);
  g.advance(500);
  assert.deepEqual(D.choices(g), []);
  const before = g.period;
  settle(g, 1);
  const [{ item, offset, number }] = D.choices(g);
  assert.equal(number, 1);
  assert.equal(item.period, before);
  const view = D.frame(item, offset);
  assert.deepEqual(view.plan, Q.encounter(F.initial(0), 0));
  assert.equal(view.spoils, 1);
  const json = JSON.stringify(g.s);
  const offline = F.load(json, g.s.time);
  assert.deepEqual(new F.World(offline).s, g.s);
  assert.deepEqual(D.choices(new F.World(offline)), []);
  assert.equal(JSON.stringify(g.s), json);
  g.s.paused = true;
  g.advance(g.s.time + 80000000, true);
  assert.equal(D.read(g).latest, item);
  assert.equal(D.read(g).offline, undefined);
});
test("every frame of a batched run matches the individual deterministic fights, including capped credits and crossing traffic", () => {
  for (let i = 0; i < 4; i++) {
    const bulk = setup(i, 4, 13);
    const s = bulk.s;
    const w = s.tideworks;
    w.stage = 3;
    w.shift = i % 3;
    w.load[w.shift] = 8;
    s.relics.sites[i].shards = 999999995;
    s.company.loot[i] = 999999990;
    s.quarry.marks[i] = 999999992;
    s.tide.glass = 999999991;
    s.stock[0] = 999999995;
    s.stock[2] = 999999990;
    s.stock[4] = 999999982;
    const each = new F.World(structuredClone(s));
    const n = 65;
    settle(bulk, n, true);
    const entry = D.read(bulk).offline;
    const saved = JSON.stringify(bulk.s),
      start = JSON.stringify(entry);
    const z = each.s;
    let loss = -1;
    for (let step = 0; step < n; step++) {
      const original = R.battle(z, i) || H.fight(z, i);
      const snap = D.frame(entry, step);
      assert.deepEqual(snap.plan, original);
      assert.equal(snap.state.laps, z.laps);
      assert.equal(snap.state.company.loot[i], z.company.loot[i]);
      assert.equal(snap.state.quarry.marks[i], z.quarry.marks[i]);
      assert.deepEqual(snap.state.relics.sites[i], z.relics.sites[i]);
      assert.deepEqual(snap.state.tideworks.load, z.tideworks.load);
      assert.equal(snap.dock.full, W.inspect(z, w.shift, i).full);
      const prior = z.tideworks.load[w.shift];
      if (original.search?.win === false || original.hunt?.win === false) loss = step;
      settle(each, 1, true);
      assert.equal(snap.dock.load, z.tideworks.load[w.shift] - prior);
      assert.equal(snap.spoils, z.offline.spoils[i]);
      assert.equal(snap.marks, z.offline.marks[i]);
      assert.equal(snap.shards, z.offline.shards[i]);
      assert.equal(snap.glass, z.offline.glass);
      assert.deepEqual(snap.cargo, z.offline.cargo);
    }
    const choices = D.choices(bulk);
    for (const pick of [n - 1, loss]) if (pick >= 0) assert(choices.some((e) => e.offset === pick));
    assert.equal(JSON.stringify(entry), start);
    assert.equal(JSON.stringify(bulk.s), saved);
  }
});
test("the last defeat survives long offline cycles, later promotions, route changes and newly opened saves", () => {
  for (const i of [0, 1, 2, 3])
    for (const lv of [2, 4, 8]) {
      const g = setup(i, lv, 137);
      const s = g.s;
      s.relics.sites[i].at = 7;
      s.relics.sites[i].light = 1;
      s.quarry.tier[i] = lv > 4 ? 1 : 2;
      const n = g.advance(86400000, true);
      const item = D.read(g).offline;
      assert(n > 2000);
      const snaps = D.choices(g);
      const check = snaps.map((e) => D.frame(e.item, e.offset));
      const failures = check.filter(({ plan }) => plan.hunt?.win === false || plan.search?.win === false);
      if (s.offline.retreated || s.offline.hunts > s.offline.catches) assert(failures.length > 0);
      const ending = check[0];
      assert.equal(ending.state.laps, 137 + n - 1);
      assert.equal(ending.state.company.loot[i] + ending.spoils, s.company.loot[i]);
      assert.equal(ending.state.quarry.marks[i] + ending.marks, s.quarry.marks[i]);
      assert.equal(ending.state.relics.sites[i].shards + ending.shards, s.relics.sites[i].shards);
      const prior = JSON.stringify(check);
      g.setRoute((i + 1) % 4);
      s.company.active[0] = 3;
      s.company.rank[3] = 2;
      s.company.rank[1] = 7;
      s.company.trait[1] = 1;
      s.relics.sites[i].ways[1] = 2;
      s.quarry.tier[i] = 0;
      settle(g, 5);
      assert.equal(item, D.read(g).offline);
      assert.equal(JSON.stringify(snaps.map((e) => D.frame(e.item, e.offset))), prior);
    }
});
test("a solitary loss in the initial partial ruin run is not hidden by thousands of later clears", () => {
  const g = setup(1, 2, 3);
  g.s.quarry.tier.fill(0);
  g.s.relics.sites[1].level = 1;
  g.s.relics.sites[1].at = 7;
  g.s.relics.sites[1].light = 1;
  g.advance(86400000, true);
  assert.equal(g.s.offline.retreated, 1);
  const fail = D.choices(g).find((e) => e.label === "受挫");
  assert.equal(fail.offset, 0);
  assert.equal(D.frame(fail.item, fail.offset).plan.search.after, 0);
});
