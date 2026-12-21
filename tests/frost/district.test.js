"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { World, initial, load, district, plots } = require("../../js/frost/model");
const campaign = require("./campaign");
const house = (site, type, level = 1) => ({ site, type, level, style: 0, turn: 2, skin: 1, ornament: 3 });
test("a trade crosses a shared edge only, chooses one partner and caps its level", () => {
  const mine = house(3, 4, 3);
  const forge = house(0, 1, 2);
  assert.deepEqual(district([mine, forge]).income, [0, 4, 0, 0, 0]);
  for (const site of [1, 4, 8, 11, 15]) {
    assert(Math.hypot(plots[3].x - plots[site].x, plots[3].z - plots[site].z) > 8);
    assert.deepEqual(district([mine, house(site, 1, 4)]).links, []);
  }
  const other = house(5, 1, 4),
    another = house(7, 1, 4);
  const expected = { income: [0, 6, 0, 0, 0], links: [{ from: 3, to: 5, resource: 1, amount: 6 }] };
  assert.deepEqual(district([mine, another, forge, other]), expected);
  assert.deepEqual(district([other, forge, another, mine]), expected);
  // Two producers may each trade with one neighbouring support building.
  assert.equal(district([mine, house(11, 4, 4), forge]).income[1], 8);
  assert.deepEqual(
    district([house(1, 5, 2), house(5, 7, 3), house(11, 3, 4), house(0, 6, 4)]).income,
    [8, 0, 2, 0, 0],
  );
});
test("empty moves, swaps and cancelled previews protect the workshop, appearance and hall identity", () => {
  const g = new World(initial(0)),
    s = g.s;
  const before = structuredClone(s);
  for (const args of [
    [4, 4],
    [4, -1],
    [4, 19],
    [1, 7],
    [0, 6],
    [3, 4.2],
    [7, 8],
    [4, "8"],
    ["4", 8],
    [4, NaN],
  ]) {
    assert.equal(g.layout(...args), null);
    assert.equal(g.relocate(...args), false);
  }
  assert.deepEqual(s, before);
  const planned = g.layout(4, 7);
  assert.equal(planned[2].site, 7);
  planned[2].level = 4;
  assert.deepEqual(s, before);
  assert(g.relocate(4, 7));
  assert.equal(s.buildings[2].level, 1);
  assert(g.relocate(0, 3));
  assert.equal(g.hall, 1);
  assert.equal(s.buildings[0].site, 3);
  assert.equal(g.yield[4], 8);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(load(JSON.stringify(s), 0), s);
  assert(g.enter(0));
  assert(!g.relocate(0, 3));
  g.home();
  assert(g.relocate(0, 3));
  assert(g.relocate(7, 4));
  assert.deepEqual(s, before);
});
test("trades change live and offline income, with no extra cores, scales or glass", () => {
  const s = campaign(),
    g = new World(s);
  const before = structuredClone(s);
  const projected = g.layout(1, 7);
  const result = district(projected);
  assert.equal(result.links.length, 4);
  assert.deepEqual(result.income, [4, 0, 0, 0, 12]);
  assert.deepEqual(s, before);
  const old = g.yield;
  assert(g.relocate(1, 7));
  assert.deepEqual(s.buildings, projected);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(
    g.yield.map((v, i) => v - old[i]),
    [2, 0, 0, 0, 6],
  );
  const next = new World(load(JSON.stringify(s), s.time));
  const laps = g.advance(s.time + 630000);
  assert.equal(next.advance(s.time), laps);
  assert.deepEqual(next.s, s);
  assert.equal(s.stock[0] - before.stock[0], laps * g.yield[0]);
  assert.equal(s.stock[4] - before.stock[4], laps * g.yield[4]);
  assert.equal(s.stock[3], before.stock[3]);
  assert.equal(s.tide.scales, before.tide.scales);
  assert.equal(
    s.tide.glass - before.tide.glass,
    laps + 2 * (Math.floor(s.laps / 5) - Math.floor(before.laps / 5)),
  );
  s.paused = true;
  const stock = s.stock.slice();
  assert.equal(g.advance(s.time + 999999), 0);
  assert.deepEqual(s.stock, stock);
});
test("a bad district import is rejected, legitimate saves after a clock correction keep making progress", () => {
  const s = initial(999999);
  const loaded = load(JSON.stringify(s), 100);
  assert.equal(loaded.time, 100);
  assert.equal(new World(loaded).advance(10100), 1);
  const legacy = { ...s };
  delete legacy.mini;
  assert.equal(load(JSON.stringify(legacy), 999999).mini, false);
  for (const patch of [
    { mini: 1 },
    { buildings: [...s.buildings, house(7, 0)] },
    { buildings: [...s.buildings, house(7, 4, 3)] },
    { buildings: [...s.buildings, house(9, 4)] },
  ]) {
    assert.throws(() => load(JSON.stringify({ ...s, ...patch }), 999999), /存档/);
  }
  const g = new World(s);
  for (const patch of [{ turn: 4 }, { style: 3 }, { skin: -1 }, { style: "0" }, null]) {
    assert(!g.build(7, patch && { ...house(7, 2), ...patch }));
  }
  assert.equal(s.buildings.length, 3);
});
