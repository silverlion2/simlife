"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  R = require("../../js/frost/relics"),
  H = require("../../js/frost/quarry");
const trip = [0, 1, 0];
const copy = (s) => F.load(JSON.stringify(s), s.time);
function world(level = 1, rank = 1) {
  const s = F.initial(0);
  s.party = level;
  if (rank > 1) s.company.rank.fill(rank);
  return new F.World(
    s,
    () => {},
    () => 0.54,
  );
}
function march(g, n, away = false) {
  const days = Math.ceil(1000 * g.period * n);
  assert.equal(g.advance(g.s.time + days, away), n);
}
test("one untrained sword can complete every novice path without replacing the two captains", () => {
  for (let i = 0; i < 4; i++) {
    const g = world(),
      s = g.s;
    assert(R.configure(g, i, 1, trip));
    assert.equal(F.route(s), i);
    const before = JSON.stringify(s);
    const forecast = R.preview(s, i, 1, trip);
    assert.equal(JSON.stringify(s), before);
    assert(forecast.final.win);
    assert.equal(forecast.shards, 8);
    assert.deepEqual(
      forecast.path.map((row) => row.treasure),
      [0, 1, 0, 0, 2, 0, 0, 5],
    );
    for (let j = 0, room = 0; j < 10; j++) {
      const a = R.battle(s, i),
        p = s.relics.sites[i];
      if (j % 5 === 4) {
        assert(!a);
        assert(H.fight(s, i).boss);
        march(g, 1);
        assert.deepEqual(s.relics.sites[i], p);
      } else {
        assert.equal(p.at, room);
        assert.deepEqual(a.search, forecast.path[room++]);
        assert.equal(
          a.hits.reduce((sum, h) => sum + h.amount, 0),
          a.health,
        );
        assert.equal(a.hits.at(-1).finish, true);
        assert.equal(a.hits.filter((h) => h.finish).length, 1);
        assert.equal(
          Math.max(0, p.light - a.search.replies.reduce((n, h) => n + h.amount, 0) + a.search.restore),
          a.search.after,
        );
        march(g, 1);
      }
      assert.deepEqual(copy(s), s);
    }
    const end = s.relics.sites[i];
    assert.deepEqual(
      [g.online.explored, g.online.leaders, g.online.plundered, g.online.retreated, g.online.shards[i]],
      [8, 2, 1, 0, 8],
    );
    assert.deepEqual([end.won, end.at, end.light, end.shards, end.best], [1, 0, 100, 8, 1]);
    assert.equal(2, R.gate(s, i));
  }
});
test("a multi-hour offline batch exactly reproduces the prefix, repeating runs and final partial room", () => {
  for (const [i, party, level, rank, way] of [
    [0, 1, 1, 1, [2, 2, 2]],
    [1, 5, 2, 4, [2, 2, 1]],
    [2, 6, 3, 3, trip],
    [3, 12, 3, 8, [1, 1, 0]],
  ]) {
    const g = world(party, rank),
      s = g.s;
    Object.assign(s.relics.sites[i], { best: level - 1, won: level - 1, last: level === 1 ? 0 : 8 });
    assert(R.configure(g, i, level, way));
    if (s.party > 1) assert(H.sign(g, i, 1));
    march(g, 3);
    s.tick = 0.584;
    const state = JSON.stringify(s);
    const ahead = g.forecast(i);
    assert.equal(state, JSON.stringify(s));
    const next = new F.World(copy(s));
    next.advance(next.s.time + 3600000);
    assert.deepEqual(next.online, ahead);
    const twin = new F.World(copy(s));
    const n = g.advance(s.time + 28800000, true);
    const period = 1000 * twin.period;
    let left = 28800000,
      total = 0;
    while (left) {
      const dt = Math.min(left, Math.floor(period * (1 + (total % 17))));
      total += twin.advance(twin.s.time + dt);
      left -= dt;
    }
    assert.equal(total, n);
    assert.deepEqual(twin.s.relics, s.relics);
    assert.deepEqual(twin.s.quarry, s.quarry);
    assert.deepEqual(twin.s.stock, s.stock);
    assert.deepEqual(twin.s.company, s.company);
    assert.deepEqual({ ...s.offline, end: 0, seconds: 0 }, twin.online);
    assert.equal(s.offline.explored + s.offline.leaders, n);
    assert.deepEqual(copy(s), s);
  }
});
test("orders alter each actual hit, guarding or searching has an opportunity cost and a failure retains prior finds", () => {
  const g = world(),
    s = g.s;
  const prev = R.preview(s, 0, 1, [0, 1, 0]);
  const hard = R.preview(s, 0, 1, [2, 2, 2]);
  assert(prev.final.win && !hard.final.win);
  assert(hard.shards > 0);
  assert(hard.final.hp > 0);
  assert(R.configure(g, 0, 1, [2, 2, 2]));
  const f = R.collect(s, 0, hard.path.length);
  assert.equal(f.failed, 1);
  assert.equal(f.next.shards, hard.shards);
  assert.equal(f.next.best, 0);
  assert.equal(f.next.last, -hard.path.length);
  assert(!R.configure(g, 0, 3, trip));
  const brute = R.preview(s, 1, 1, [0, 0, 0]);
  const safe = R.preview(s, 1, 1, [1, 1, 1]);
  assert(safe.path[0].after > brute.path[0].after);
  const opt = world(4);
  assert(R.preview(opt.s, 2, 1, [2, 2, 2]).shards > prev.shards);
});
test("route changes preserve the lamp, the current captain and an unfinished site without a free refill", () => {
  const g = world(2),
    s = g.s;
  assert(R.configure(g, 1, 1, trip));
  march(g, 4);
  assert(!R.live(s, 1));
  const old = structuredClone(s.relics.sites[1]);
  assert(R.configure(g, 0, 1, trip));
  assert(!R.live(s, 0));
  march(g, 1);
  assert(R.live(s, 0));
  march(g, 3);
  assert.deepEqual(s.relics.sites[1], old);
  assert(R.stop(g, 0));
  const paused = structuredClone(s.relics.sites[0]);
  march(g, 3);
  assert.deepEqual(paused, s.relics.sites[0]);
  assert(R.configure(g, 0, 1, [0, 1, 2]));
  assert.equal(paused.at, s.relics.sites[0].at);
  assert.equal(paused.light, s.relics.sites[0].light);
  s.paused = true;
  const frozen = structuredClone(s.relics);
  assert.equal(g.advance(5e6), 0);
  assert.deepEqual(frozen, s.relics);
});
test("town forging combines actual receipts and 3D cores, rejects stale prices and unlocks a second facet", () => {
  const g = world(6, 5),
    s = g.s;
  assert(!R.forge(g, 1, 0));
  assert(!R.equip(g, 1));
  assert(R.configure(g, 1, 1, trip));
  march(g, 10);
  assert(R.forge(g, 1, 0));
  assert(!R.forge(g, 1, 0));
  assert(R.equip(g, 1));
  assert(!R.equip(g, 1, 1));
  assert(R.configure(g, 1, 2, trip));
  march(g, 20);
  const before = structuredClone(s.relics);
  assert(!R.forge(g, 1, 1));
  assert.deepEqual(before, s.relics);
  s.stock[3] = 1;
  const old = s.company.loot[1];
  assert(R.forge(g, 1, 1));
  assert.equal(s.stock[3], 0);
  assert.equal(s.company.loot[1], old - 24);
  assert(R.equip(g, 1, 1));
  assert.equal(R.active(s, 1).form, 1);
  assert.deepEqual(copy(s), s);
  assert(g.enter(0));
  assert(!R.equip(g, -1));
  assert(!R.stop(g, 1));
  assert(!R.configure(g, 3, 1, trip));
  march(g, 10);
  assert.equal(g.support.explored, 8);
  assert.equal(g.support.shards[1], 24);
  assert.equal(s.stock[3], 0);
});
test("shard cap, issue-free migration and invalid partial receipts", () => {
  const g = world(),
    s = g.s;
  R.configure(g, 0, 1, trip);
  s.relics.sites[0].shards = 999999997;
  march(g, 10, true);
  assert(s.offline.capped);
  assert.equal(s.offline.shards[0], 2);
  assert.deepEqual(copy(s), s);
  const old = structuredClone(s);
  delete old.relics;
  for (const k of Object.keys(R.receipt())) delete old.offline[k];
  assert.deepEqual(copy(old).relics, R.initial());
  for (const work of [
    (r) => (r.sites[0].at = 8),
    (r) => (r.sites[0].light = -1),
    (r) => (r.sites[0].ways[1] = 3),
    (r) => (r.sites[0].tier = 2),
    (r) => (r.active = 3),
    (r) => (r.sites[0].level = 3),
    (r) => (r.sites[0].shards = 1e9),
    (r) => (r.sites[0].form = 1),
  ]) {
    const bad = structuredClone(s);
    work(bad.relics);
    assert(!R.valid(bad));
    assert.throws(() => copy(bad));
  }
  for (const bad of [
    { retreated: 23 },
    { shards: [0, 1, 0, 0] },
    { shards: undefined },
    { explored: 9 },
    { plundered: 12 },
  ]) {
    const broken = structuredClone(s);
    Object.assign(broken.offline, bad);
    assert.throws(() => copy(broken));
  }
});
