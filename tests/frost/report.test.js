"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { World, initial, load, route, runCount, district } = require("../../js/frost/model");
const campaign = require("./campaign");

test("hourly preview agrees with the next real hour on all four routes, without switching or spending", () => {
  const s = campaign();
  s.tick = 0.91;
  s.laps = 314;
  const source = JSON.stringify(s);
  const g = new World(s);
  for (let i = 0; i < 4; i++) {
    const ahead = g.forecast(i);
    assert.equal(JSON.stringify(s), source);
    assert.equal(runCount(g.online), 0);
    assert.equal(route(s), 3);
    const other = new World(load(source, s.time));
    other.setRoute(i);
    const n = other.advance(other.s.time + 3600000);
    assert.equal(n, ahead.runs[i]);
    assert.equal(ahead.leaders, Math.floor((4 + n) / 5));
    assert.deepEqual(ahead, other.online);
    assert.deepEqual(
      ahead.trade,
      district(s.buildings).income.map((x) => x * n),
    );
    assert.deepEqual(
      ahead.cargo,
      other.s.stock.map((v, k) => v - s.stock[k]),
    );
    assert.equal(ahead.cargo[3], 0);
    assert.equal(ahead.glass, i === 3 ? n + ahead.leaders * 2 : 0);
  }
  assert.throws(() => g.forecast(4), RangeError);
});
test("offline receipt is durable, capped at eight hours and never added to online totals", () => {
  const s = campaign(),
    g = new World(s);
  const start = s.time;
  const laps = g.advance(start + 12 * 3600000, true);
  assert.equal(s.offline.seconds, 28800);
  assert.equal(s.offline.end, start + 12 * 3600000);
  assert.equal(runCount(s.offline), laps);
  assert.equal(runCount(g.online), 0);
  const receipt = structuredClone(s.offline);
  assert.deepEqual(load(JSON.stringify(s), s.time).offline, receipt);
  assert.equal(g.advance(s.time, true), 0);
  assert.equal(g.advance(s.time + 1, true), 0);
  g.setRoute(1);
  const during = g.advance(s.time + 64000);
  assert.equal(runCount(g.online), during);
  assert.deepEqual(s.offline, receipt);
  s.paused = true;
  assert.equal(g.advance(s.time + 100000, true), 0);
  assert.deepEqual(s.offline, receipt);
  for (const change of [
    { runs: [0, 0, 0, -1] },
    { cargo: [0, 0, 0, 1, 0] },
    { trade: [0, 0, 0, 0, 999999999] },
    { end: "B" },
    { capped: 1 },
    { seconds: 28801 },
    { wards: 2 },
    { leaders: 1e8 },
    { glass: "12" },
    { runs: [0, 1, 2, 0] },
  ])
    assert.throws(() => load(JSON.stringify({ ...s, offline: { ...receipt, ...change } }), s.time), /存档/);
  delete s.offline;
  assert.equal(load(JSON.stringify(s), s.time).offline, null);
});
test("combat support counts actual shield refreshes and deposits, excluding town and post-result supplies", () => {
  const g = new World(campaign()),
    s = g.s;
  g.advance(s.time + 30000);
  assert.equal(runCount(g.support), 0);
  assert(g.enter(3));
  const a = g.advance(s.time + 30000),
    b = g.advance(s.time + 30000);
  assert.equal(g.support.wards, 1);
  g.h.ward--;
  const c = g.advance(s.time + 30000, true);
  assert.equal(g.support.wards, 2);
  assert.equal(s.offline.wards, 1);
  assert.equal(g.support.glass, g.summary.glass);
  const before = g.support.glass;
  g.setRoute(1);
  const d = g.advance(s.time + 30000);
  assert.deepEqual(g.support.runs, [0, d, 0, a + b + c]);
  assert.equal(g.support.glass, before);
  g.finish(false);
  const done = structuredClone(g.support);
  const receipt = structuredClone(g.summary);
  const glass = s.tide.glass;
  const online = g.online.glass;
  g.setRoute(3);
  g.advance(s.time + 30000);
  assert(s.tide.glass > glass);
  assert.equal(g.online.glass - online, s.tide.glass - glass);
  assert.deepEqual(g.support, done);
  assert.deepEqual(g.summary, receipt);
  g.home();
  assert.equal(runCount(g.support), 0);
  assert.equal(g.support.wards, 0);
  assert.equal(runCount(g.online) > a + b + d, true);
});
test("report never inflates a deposit when the stockpile or glass is nearly full", () => {
  const s = campaign();
  s.tide.glass = 999999998;
  s.stock = [999999997, 999999999, 999999997, 0, 999999996];
  const g = new World(s);
  assert.equal(g.forecast(3).capped, true);
  g.advance(s.time + 3600000, true);
  assert.deepEqual(s.offline.cargo, [2, 0, 2, 0, 3]);
  assert.deepEqual(s.offline.trade, [0, 0, 0, 0, 0]);
  assert.equal(s.offline.glass, 1);
  assert.equal(s.offline.capped, true);
  assert.deepEqual(load(JSON.stringify(s), s.time), s);
  const fresh = new World(initial(0));
  assert.equal(fresh.advance(9000), 0);
  assert.equal(fresh.online.capped, false);
});
