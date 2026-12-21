"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { World, initial, load } = require("../../js/frost/model");
const profile = require("./campaign");

function piece(tier = 0, base = 5, patch = {}) {
  return { slot: 2, base, tier, name: "守誓·幽蓝戒指", plus: 0, attr: 1, bonus: tier, ...patch };
}
function play(items) {
  const s = initial(0);
  s.bag = items;
  return new World(s);
}
test("preview is non-mutating and includes secondary statistics, city bonuses and caps", () => {
  const g = new World(profile()),
    snapshot = structuredClone(g.s);
  const newSword = piece(2, 60, { attr: 1, bonus: 13, slot: 0 });
  g.s.bag.push(newSword);
  const stats = g.assess([newSword, ...g.s.equip.slice(1)]);
  assert.deepEqual(g.s.equip, snapshot.equip);
  assert(stats.attack > g.attributes.attack);
  assert(stats.hp > g.attributes.hp);
  g.equip(g.s.bag.length - 1);
  assert.deepEqual(g.attributes, stats);
});
test("locked items survive outfitting and save/load, and cannot be salvaged by hand", () => {
  const g = play([piece(1)]);
  assert.equal(g.lockItem(-1), false);
  assert(g.lockItem(0));
  assert(!g.salvage(0));
  assert(!g.salvage(-1));
  g.equip(0);
  assert.equal(g.s.equip[2].locked, true);
  const s = load(JSON.stringify(g.s), 0),
    again = new World(s);
  again.equip(0);
  assert(!again.salvage(0));
  assert(again.lockItem(0));
  assert(again.salvage(0));
  assert.equal(s.bag.length, 0);
  assert.throws(() => load(JSON.stringify({ ...s, bag: [piece(1, 9, { locked: 1 })] }), 0), /存档/);
});
test("batch preview matches actual income and protects upgraded, locked, rare and legendary items", () => {
  const g = play([
    piece(0),
    piece(1),
    piece(2),
    piece(3),
    piece(0, 7, { plus: 1 }),
    piece(1, 8, { locked: true }),
  ]);
  const before = structuredClone(g.s);
  const quote = g.salvageQuote(-1);
  assert.equal(quote.targets.length, 2);
  assert.deepEqual(g.s, before);
  assert.deepEqual(quote.income, [0, 5, 0, 0, 26]);
  assert(g.salvage(-1));
  assert.deepEqual(g.s.bag, before.bag.slice(2));
  assert.deepEqual(
    g.s.stock.map((n, i) => n - before.stock[i]),
    quote.income,
  );
  for (const index of [-1, -2, 4, 9, null, "0", false, 0.5]) assert(!g.salvage(index));
});
test("a full inventory saves pinned items, discards the lowest tier first, then compares identical affixes", () => {
  const pinned = piece(0, 1, { locked: true }),
    enhanced = piece(0, 2, { plus: 1 });
  const g = play([pinned, enhanced, piece(2, 6), piece(0, 8), piece(0, 4)]);
  while (g.s.bag.length < 36) g.s.bag.push(piece(3, 8));
  const oldest = g.s.bag[4],
    first = piece(3, 9);
  g.collect({ gear: first });
  assert.equal(g.s.bag.length, 36);
  assert(g.s.bag.includes(pinned) && g.s.bag.includes(enhanced));
  assert(!g.s.bag.includes(oldest) && g.s.bag.includes(first));
  assert.equal(g.recycled, 1);
  assert.deepEqual(g.trophies, [first]);
  const full = play(Array.from({ length: 36 }, () => piece(3, 16)));
  full.collect({ gear: piece(3, 17) });
  assert.equal(full.s.bag.at(-1).base, 17);
  const stock = full.s.stock.slice();
  for (const item of [
    piece(3, 30, { slot: 1 }),
    piece(3, 30, { attr: 3 }),
    piece(3, 17, { bonus: 1 }),
    piece(3, 13),
  ]) {
    full.collect({ gear: item });
    assert(!full.s.bag.includes(item));
  }
  assert.equal(full.s.stock[1] - stock[1], 20);
  assert.equal(full.s.stock[4] - stock[4], 152);
  assert.equal(full.recycled, 5);
  full.home();
  assert.equal(full.recycled, 0);
  assert.deepEqual(full.trophies, []);
});
