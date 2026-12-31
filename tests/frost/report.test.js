"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const F = require("../../js/frost/model");
const { World, initial, load, route, runCount, district } = F;
const C = require("../../js/frost/civic");
const P = require("../../js/frost/pennants");
const I = require("../../js/frost/itinerary");
const campaign = require("./campaign");

function reports(g) {
  const el = { innerHTML: "", querySelectorAll: () => [] };
  const ui = runInNewContext(readFileSync(require.resolve("../../js/frost/reports"), "utf8") + "\nFrostReports", {
    Frost: F,
    FrostCompany: require("../../js/frost/company"),
    FrostPennants: P,
    FrostCivic: C,
    FrostQuarry: require("../../js/frost/quarry"),
    FrostRelics: require("../../js/frost/relics"),
    document: { getElementById: () => el },
  });
  function tab(i) {
    ui.refresh(g, i, () => "");
    return el.innerHTML;
  }
  return { ui, tab };
}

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

test("the battle and its report show only its own pennants, including signed legs while away", () => {
  const s = initial(0), g = new World(s);
  const { ui, tab } = reports(g);
  assert(P.choose(s, 0));
  assert.equal(g.advance(50000), 5);
  assert(I.sign(g, 0, [[1, 5], [2, 5]]));
  assert(g.enter(0));
  const before = s.pennants.cloth;
  assert.equal(g.advance(150000, true), 10);
  assert.equal(s.offline.legs.length, 2);
  assert.equal(g.advance(200000), 5);
  const earned = s.pennants.cloth - before;
  assert(earned >= 3);
  assert.equal(g.supportOrders.cloth, earned);
  assert.equal(g.supportOrders.issued, 3);
  assert.equal(P.online(s).issued, 2);
  assert.equal(s.pennants.away.issued, 2);
  assert(!("orders" in s.offline));
  assert.deepEqual(load(JSON.stringify(s), s.time), s);
  assert.match(tab(2), /随队令 3\/3/);
  assert.doesNotMatch(tab(2) + ui.support(g), /仓位受限/);
  assert(tab(2).includes("帆布 +" + earned));
  g.finish(false);
  assert.equal(g.advance(250000), 5);
  assert(s.pennants.cloth > before + earned);
  assert.match(ui.support(g), /随队令 3\/3/);
  assert(ui.support(g).includes("帆布 +" + earned));
  g.home();
  assert.equal(g.supportOrders.issued, 0);
  assert.equal(g.supportOrders.cloth, 0);
  assert(g.enter(0));
  assert(P.choose(s, -1));
  assert.equal(g.advance(300000), 5);
  assert.doesNotMatch(tab(2) + ui.support(g), /随队令|帆布/);
});

test("a full market bin affects only its own good and reopens after sale or storehouse construction", () => {
  const g = require("./homecoming").run(741), s = g.s;
  const design = (type) => ({ type, skin: 1, turn: 1, style: 1 });
  const { ui, tab } = reports(g);
  const label = { classList: { toggle(name, on) { label[name] = on; } } };
  const clay = C.routeGoods[1];
  assert(g.setRoute(1));
  assert(!g.forecast(1).capped);
  assert.doesNotMatch(tab(3), /仓位受限/);
  assert(g.build(7, design(10)));
  const room = C.room(s);
  const free = room - s.civic.goods[clay];
  assert.equal(g.advance(s.time + 600000, true), 60);
  assert.equal(s.offline.delivered[clay], free);
  assert(s.offline.capped);
  ui.liveGoods(s, label);
  assert.equal(label.textContent, "黏土 仓满");
  assert(label.warning);
  assert.match(label.title, /港口商栈/);
  assert.match(tab(3), /黏土 \+0（仓位受限）/);
  const before = s.stock.slice();
  assert.equal(g.advance(s.time + 10000, true), 1);
  assert.equal(s.offline.delivered[clay], 0);
  assert(s.offline.capped);
  assert.equal(s.stock[1] - before[1], g.yield[1]);
  assert.deepEqual(load(JSON.stringify(s), s.time), s);
  assert(C.trade(g, clay, -1, C.quote(s.civic, clay).sell));
  ui.liveGoods(s, label);
  assert.equal(label.textContent, "黏土 +1");
  assert(!label.warning);
  assert.equal(g.advance(s.time + 10000, true), 1);
  assert.equal(s.offline.delivered[clay], 1);
  assert(!s.offline.capped);
  assert(g.enter(0, 1, -1, true));
  assert.equal(g.advance(s.time + 10000), 1);
  assert.match(tab(2), /黏土 \+0（仓位受限）/);
  assert.match(ui.support(g), /黏土 \+0（仓位受限）/);
  assert.doesNotMatch(ui.support(g), /铁矿 \+0|物资仓库已满/);
  assert(require("./lightkeeper").fight(g).won);
  g.home();
  assert.equal(s.civic.goods[clay], room);
  assert(g.build(8, design(14)));
  assert(C.room(s) > room);
  ui.liveGoods(s, label);
  assert.equal(label.textContent, "黏土 +1");
  assert.equal(g.advance(s.time + 10000, true), 1);
  assert.equal(s.offline.delivered[clay], 1);
  assert(!s.offline.capped);
});

test("the next cart uses free space from tonight's meal without rewriting earlier receipts", () => {
  const s = initial(0);
  const g = new World(s);
  const { ui, tab } = reports(g);
  const fish = C.routeGoods[3];
  const capacity = C.room(s);
  const label = { classList: { toggle() {} } };
  const cart = () => assert.equal(g.advance(s.time + g.period * 1000), 1);
  assert(g.setRoute(3));
  cart(); // Before the market opened, this victory did not offer fish.
  assert(g.build(7, { type: 10, skin: 1, turn: 1, style: 1 }));
  for (let i = 0; i < 2 * capacity && s.civic.goods[fish] < capacity; i++) cart();
  assert.equal(s.civic.goods[fish], capacity);
  assert.doesNotMatch(tab(0), /仓位受限/);
  assert(g.enter(0));
  // A civic meal is served after that evening's deliveries, not before.
  for (let i = 0; i < 2 * capacity && s.civic.goods[fish] === capacity; i++) cart();
  assert(s.civic.goods[fish] < capacity);
  assert.equal(g.support.delivered[fish], 0);
  assert.match(tab(2), /鲜鱼 \+0（仓位受限）/);
  ui.liveGoods(s, label);
  assert.equal(label.textContent, "鲜鱼 +1");
  cart();
  assert.equal(g.support.delivered[fish], 1);
  assert.match(tab(2), /鲜鱼 \+1（仓位受限）/);
  assert.match(ui.support(g), /鲜鱼 \+1（仓位受限）/);
});
