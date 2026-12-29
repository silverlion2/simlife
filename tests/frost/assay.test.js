"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, hunt, roundTrip, M, F, P } = require("./hunt-fixture");
const K = require("../../js/frost/kits");
const Staff = require("../../js/frost/flagstaff");

function plant(g) {
  const draft = { ...Staff.design(g.s), level: g.s.flagstaff.level + 1 };
  assert(Staff.apply(g, draft, Staff.quote(g.s, draft)));
}
function setup(seed = 15) {
  const w = world(seed),
    { g, s } = w;
  assert(P.choose(s, 0));
  g.advance(s.time + Math.ceil(g.period * 40000));
  assert(s.pennants.cloth >= 7);
  plant(g);
  hunt(g, { flags: 3 });
  plant(g);
  hunt(g, { flags: 2, hard: true });
  return w;
}
test("the zero-flag first win can be held for free and paid entirely with the first two runs", () => {
  const { s, g, calls } = world();
  assert(P.choose(s, 1));
  g.advance(s.time + Math.ceil(g.period * 5091));
  hunt(g);
  const original = s.moot.market,
    first = M.wares(s),
    count = calls();
  assert.equal(s.moot.marks, 1);
  assert(s.pennants.cloth >= 1);
  assert(!M.buy(g, 0, original));
  assert(M.reserve(g, original));
  const held = s.moot.reserve;
  assert.equal(s.moot.market, null);
  assert.notEqual(original, held);
  assert.deepEqual(first, M.wares(s, held));
  assert.equal(calls(), count);
  assert(!M.reserve(g, original));
  assert.equal(s.moot.marks, 1);
  roundTrip(s);
  hunt(g);
  const fresh = s.moot.market;
  assert(!M.reserve(g, fresh));
  assert(!M.reserve(g, fresh, { ...held }));
  assert(!M.buy(g, 0, original));
  assert.equal(s.moot.marks, 2);
  assert(M.buy(g, 0, held));
  assert.equal(s.moot.marks, 0);
  assert.equal(s.moot.reserve, null);
  assert.equal(s.moot.market, fresh);
  assert.deepEqual(first[0].gear, s.bag.at(-1));
  assert(!M.buy(g, 0, held));
  roundTrip(s);
});
test("a deliberate replacement leaves no duplicate quote and cannot happen mid-fight", () => {
  const { s, g } = setup();
  assert(M.reserve(g, s.moot.market));
  const earlier = s.moot.reserve;
  hunt(g, { zone: 1, rank: 1, flags: 1 });
  const later = s.moot.market;
  assert(g.enterMoot(0));
  assert(!M.reserve(g, later, earlier));
  assert(!M.buy(g, 0, earlier));
  g.finish(false);
  assert(!M.reserve(g, later, earlier));
  g.home();
  assert(M.reserve(g, later, earlier));
  assert.equal(s.moot.market, null);
  assert.deepEqual(s.moot.reserve, later);
  assert(!M.buy(g, 0, earlier));
  assert(!M.buy(g, 0, later));
  assert.deepEqual(M.wares(s, later), []);
  assert(M.buy(g, 0, s.moot.reserve));
  roundTrip(s);
});
test("the preview locks to a paid receipt, independently of equipment, RNG or storage", () => {
  const { s, g, calls } = setup(9291);
  const parcel = s.moot.market,
    rows = M.wares(s),
    i = rows.findIndex((q) => q.gear.tier === 3);
  const slot = rows[i].gear.slot === 1 ? 4 : 1;
  const before = structuredClone(s),
    w = calls();
  const x = M.quote(s, i, parcel, slot);
  assert.equal(x.marks, 5);
  assert.equal(x.cloth, 3);
  assert.equal(x.gear.slot, slot);
  assert.equal(x.gear.imprint.holes, rows[i].gear.imprint.holes);
  assert.deepEqual(s, before);
  assert.equal(calls(), w);
  assert.deepEqual(x, M.quote(s, i, parcel, slot));
  assert(M.reserve(g, parcel));
  assert(!M.buy(g, i, parcel, slot));
  const loaded = F.load(JSON.stringify(s), s.time),
    market = loaded.moot.reserve;
  const port = new F.World(loaded);
  assert.deepEqual(x, M.quote(loaded, i, market, slot));
  assert(!M.buy(port, i, s.moot.reserve, slot));
  const y = M.quote(loaded, i, market, slot);
  y.gear.base = 100001;
  y.gear.imprint.mods[0].roll = 999;
  assert(M.buy(port, i, market, slot, true));
  assert.deepEqual(loaded.kits.chest.at(-1), x.gear);
  assert.equal(loaded.moot.marks, before.moot.marks - x.marks);
  assert.equal(loaded.pennants.cloth, before.pennants.cloth - x.cloth);
  assert(!M.buy(port, i, market, slot, true));
  roundTrip(loaded);
});
test("recasting is opt-in, needs the second storey and respects both pack limits", () => {
  const { s, g } = setup();
  const lot = s.moot.market;
  const bag = s.bag,
    chest = s.kits.chest;
  s.flagstaff.level = 1;
  assert(!M.buy(g, 0, lot, 3));
  s.flagstaff.level = 2;
  for (const slot of [-2, 12, 1.1, false, "0", null]) assert(!M.buy(g, 0, lot, slot));
  assert(!M.buy(g, 0, lot, 3, "1"));
  s.bag = Array(K.carry).fill(bag[0]);
  s.kits.chest = Array(K.capacity).fill(bag[0]);
  const frozen = structuredClone(s);
  assert(!M.buy(g, 0, lot, 3, true));
  assert(!M.buy(g, 0, lot, 3));
  assert.deepEqual(s, frozen);
  s.kits.chest = chest;
  assert(!M.buy(g, 0, lot, 3));
  assert(M.buy(g, 0, lot, 3, true));
  assert.equal(s.bag.length, K.carry);
  assert.equal(s.kits.chest[0].slot, 3);
  s.bag = bag;
  roundTrip(s);
});
test("held receipts are checked against the number, region and order of actual clears", () => {
  const { g, s } = world();
  hunt(g, { flags: 1 });
  const single = structuredClone(s);
  single.moot.reserve = { ...single.moot.market };
  assert(!M.valid(single));
  assert(M.reserve(g, s.moot.market));
  hunt(g, { rank: 2, hard: true, flags: 3 });
  roundTrip(s);
  for (const corrupt of [
    (b) => (b.reserve.hard = true),
    (b) => (b.reserve.rank = 3),
    (b) => (b.reserve.gear = {}),
    (b) => (b.reserve.zone = 1),
    (b) => (b.reserve.flags = 9),
    (b) => (b.reserve.seed = -1),
    (b) => (b.market.flags = 0),
    (b) => (b.market.hard = false),
    (b) => (b.market.rank = 1),
  ]) {
    const copy = structuredClone(s);
    corrupt(copy.moot);
    assert(!M.valid(copy));
    assert.throws(() => F.load(JSON.stringify(copy), s.time), /存档格式不符/);
  }
});
