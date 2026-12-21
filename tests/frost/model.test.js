"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { World, initial, load, power } = require("../../js/frost/model");
function start() {
  let n = 3;
  return new World(
    initial(0),
    () => {},
    () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296,
  );
}
test("expedition settles once, stops on rest and caps offline progress at eight hours", () => {
  const g = start();
  assert.equal(g.advance(50000), 5);
  assert.deepEqual(g.s.stock, [105, 62, 12, 0, 105]);
  assert.equal(g.advance(50000), 0);
  g.s.paused = true;
  assert.equal(g.advance(81000), 0);
  g.s.paused = false;
  assert.equal(g.advance(100000000), 2880);
  assert.equal(g.s.stock[3], 0);
  assert.deepEqual(g.s.bag, []);
  assert.deepEqual(load(JSON.stringify(g.s), 100000000), g.s);
});
test("worker limits, plot occupancy, hall gates, production and upgrades are transactional", () => {
  const g = start();
  const plan = { type: 3, style: 1, skin: 1, turn: 1 };
  const stock = [...g.s.stock];
  assert.equal(g.build(1, plan), false);
  assert.equal(g.upgrade(g.s.buildings[0]), false);
  assert.deepEqual(g.s.stock, stock);
  assert.ok(g.build(7, plan));
  assert.equal(g.build(7, plan), false);
  assert.equal(g.yield[0], 9);
  assert.ok(g.build(8, plan));
  assert.equal(g.remove(g.s.buildings[2]), false);
  assert.equal(g.upgrade(g.s.buildings[1]), false);
  g.gain([100, 100, 5, 1]);
  assert.ok(g.upgrade(g.s.buildings[0]));
  assert.ok(g.upgrade(g.s.buildings[1]));
  assert.equal(g.forgeLimit, 4);
  assert.ok(g.build(1, plan));
  assert.equal(g.yield[0], 15);
});
test("bad saves cannot inject labels or duplicate plots", () => {
  const s = initial(1);
  s.equip[0].name = "<i>unsafe";
  assert.throws(() => load(JSON.stringify(s), 2));
  s.equip[0].name = "铁剑";
  s.buildings[1].site = 0;
  assert.throws(() => load(JSON.stringify(s), 2));
  assert.throws(() => load("{", 2));
});
test("strike, evasion, cooldowns, mana and death", () => {
  const g = start();
  assert.equal(g.enter(2), false);
  assert.ok(g.enter(0));
  g.use(1);
  g.use(1);
  assert.equal(g.hero.mp, 83);
  g.use(4);
  g.hurt(30);
  assert.equal(g.hero.hp, g.attributes.hp);
  for (let i = 0; i < 800 && !g.result; i++) g.step(0.05);
  assert.equal(g.result, "defeat");
  assert.equal(g.s.stock[3], 0);
  g.home();
  assert.equal(g.hero.hp, g.attributes.hp);
});
test("concurrent progression through all three bosses with drops, equipment and next tier", () => {
  const g = start(),
    s = g.s;
  assert.ok(g.forge(0));
  assert.ok(g.claim());
  assert.ok(g.learn(0));
  assert.ok(g.learn(0));
  let time = 0;
  for (let zone = 0; zone < 3; zone++) {
    assert.ok(g.enter(zone));
    assert.equal(g.forge(0), false);
    const laps = s.laps;
    for (let i = 0; i < 2000 && !g.result; i++) {
      if (g.hero.hp < g.attributes.hp * 0.5 && g.hero.pots) g.use(5);
      if (g.nearest(g.hero, 4)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
      g.step(0.025);
      time += 25;
      g.advance(time);
    }
    assert.equal(g.result, "victory");
    assert.equal(g.wave, 3);
    assert.ok(s.laps > laps);
    assert.ok(g.summary.gear > 0);
    assert.equal(g.summary.core, zone + 1);
    g.home();
    for (let k = s.bag.length - 1; k >= 0; k--) {
      const item = s.bag[k];
      if (power(item) > power(s.equip[item.slot])) g.equip(k);
    }
    while (s.points && s.talents[0] < 8) g.learn(0);
  }
  assert.deepEqual(s.wins, [1, 1, 1]);
  assert.equal(s.stock[3], 6);
  assert.deepEqual(load(JSON.stringify(s), time), s);
  assert.equal(g.enter(2, 3), false);
  assert.ok(g.enter(2, 2));
});
test("selecting a loot label targets its own item even in a group of foes", () => {
  const world = start();
  world.enter(0);
  const enemy = world.enemies[1];
  world.drops = [0, 1].map((slot) => ({ x: enemy.x, z: enemy.z, gear: world.s.equip[slot] }));
  world.click(world.drops[1]);
  assert.equal(world.lock, null);
  assert.equal(world.target, world.drops[1]);
  world.click(enemy);
  assert.equal(world.lock, enemy);
  assert.equal(world.target, enemy);
});
test("exterior decorations persist without breaking old cities or charging for invalid plans", () => {
  const g = start();
  const plan = { type: 2, style: 1, skin: 3, turn: 2 };
  const before = g.s.stock.slice();
  for (const ornament of [-1, 4, 1.5, "1"]) {
    assert.equal(g.build(7, { ...plan, ornament }), false);
    assert.deepEqual(g.s.stock, before);
  }
  assert(g.build(7, { ...plan, ornament: 2 }));
  const loaded = load(JSON.stringify(g.s), g.s.time);
  assert.equal(loaded.buildings.at(-1).ornament, 2);
  assert.equal(loaded.buildings[0].ornament, undefined);
  loaded.buildings[0].ornament = 4;
  assert.throws(() => load(JSON.stringify(loaded), g.s.time));
});
