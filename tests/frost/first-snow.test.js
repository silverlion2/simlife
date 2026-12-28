"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { opening, nights, bakery, afterFirst, watch } = require("./first-snow");
const { run } = require("./homecoming");
const { build } = require("./sally-run");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/wardplan");
const O = require("../../js/frost/ordinance");
const L = require("../../js/frost/larder");

const chart = (g) => W.edictYear(g, O.policy(g.s), 20, true);
function receipt(g) {
  const c = g.s.civic,
    r = c.edict.last,
    h = c.south.last.supper;
  assert.deepEqual([r.houses, h.homes], [1, 2]);
  assert.equal(r.hungry + r.thirsty + h.hungry + h.dry, 0, "missed service on day " + c.day);
  assert.equal((h.loaves + h.fish) / 2 + r.plates[0].food, 3);
}

test("First Snow starts from ordinary supplies and feeds all three homes through 100 real deliveries", () => {
  assert.deepEqual([3, 4, 7, 8].map(C.key), ["西内街3号", "东内街3号", "西内街4号", "东内街4号"]);
  for (const farm of [false, true]) {
    let g = opening({ farm });
    assert.equal(g.s.level, 1);
    assert.equal(g.s.party, farm ? 1 : 2);
    assert.deepEqual(g.s.stock, farm ? [2, 23, 6, 0, 26] : [17, 26, 5, 0, 29]);
    const stock = g.s.stock.slice();
    g.s.paused = true;
    g.advance(g.s.time + 93000);
    assert.equal(g.s.laps, 0);
    assert.deepEqual(g.s.stock, stock);
    g.s.paused = false;
    nights(g);
    receipt(g);
    if (!farm) {
      assert.deepEqual(g.s.stock, [47, 36, 11, 0, 74]);
      bakery(g);
      build(g, [watch]);
      assert.deepEqual(g.s.stock, [2, 12, 11, 0, 67]);
    }
    const year = chart(g);
    assert(year.roll.every((h) => !h.missed));
    const resume = () => run(1, F.load(JSON.stringify(g.s), g.s.time));
    const away = resume();
    nights(away, 19, true);
    for (let i = 0; i < 19; i++) {
      g = resume();
      nights(g);
      receipt(g);
      assert.equal(g.s.civic.edict.favor, year.trial[i].favor);
    }
    assert.equal(g.s.laps, 100);
    assert.deepEqual(g.s.civic, away.s.civic);
    const c = g.s.civic;
    assert.equal(c.bank, 348);
    assert.deepEqual([c.edict.favor, c.edict.settlers], [77, 2]);
    assert.deepEqual([c.goods[1], c.goods[6]], [farm ? 10 : 7, 0]);
    assert.equal(L.food(c.south.tiles.find((t) => t.k === 20)), 0);
  }
});

test("A stocked bakery does not protect either of its customers from a house fire", () => {
  const g = afterFirst({ tower: false });
  const plan = chart(g);
  for (const row of plan.roll.filter((h) => h.id >= 0)) {
    assert.equal(row.missed, 3);
    assert.equal(plan.trial[row.first].day, 16);
    assert.deepEqual(
      row.days.filter((d) => d.issue).map((d) => d.issue),
      [3, 3, 3]
    );
    assert.match(row.days[row.first].meal.advice, /火情.*望火楼/);
  }
  const unguarded = run(1, F.load(JSON.stringify(g.s), g.s.time));
  nights(unguarded, 14);
  receipt(unguarded);
  for (let day = 16; day <= 18; day++) {
    nights(unguarded);
    const { civic: c } = unguarded.s;
    assert.equal(c.day, day);
    assert(c.goods[1] > 0);
    assert.equal(c.south.last.supper.dry, 2);
    assert.equal(c.south.last.supper.hungry, 2);
  }
  nights(unguarded);
  receipt(unguarded);
  build(g, [watch]);
  assert(chart(g).roll.every((h) => !h.missed));
});

test("Short rations delay the first empty table but a staffed supply chain can rescue a late build", () => {
  for (const [ration, day] of [
    [0, 7],
    [1, 4],
  ]) {
    const g = opening({ ration });
    assert.equal(chart(g).roll[0].first + 1, day);
    nights(g, day - 1);
    assert.equal(g.s.civic.south.last.supper.hungry, 0);
    nights(g);
    assert.equal(g.s.civic.south.last.supper.hungry, 2);
  }
  for (const delay of [2, 3]) {
    const g = opening();
    nights(g, delay);
    bakery(g);
    build(g, [watch]);
    assert(chart(g).roll.every((h) => !h.missed));
    nights(g, 20 - delay);
    assert.equal(g.s.civic.goods[1], delay === 2 ? 4 : 1);
  }
});

test("On the same street, tax changes arrivals and receipts even when all sixty meals are served", () => {
  for (const [tax, favor, arrivals, bank] of [
    [0, 100, 2, 197],
    [1, 77, 2, 348],
    [2, 3, -2, 356],
  ]) {
    const g = afterFirst({ tax });
    receipt(g);
    for (let i = 1; i < 20; i++) {
      nights(g);
      receipt(g);
    }
    const c = g.s.civic;
    assert.deepEqual([c.edict.favor, c.edict.settlers, c.bank], [favor, arrivals, bank]);
  }
});
