"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");
const Y = require("../../js/frost/heritage");
const S = require("../../js/frost/salvage");
const { locker } = require("./fittings-fixture");

let pack;
function fresh() {
  pack ??= require("./salvage-fixture")();
  const s = structuredClone(pack.s);
  const g = new F.World(s);
  return { g, s, at: pack.at, item: s.bag[pack.at] };
}
function open(g, ids = g.s.bag.map((p, i) => i)) {
  const b = H.batch(g, ids);
  assert(S.change(g, b, "salvageOpen"));
  assert(S.active(b));
  assert.deepEqual(S.quote(g, b).targets, []);
  return b;
}
const round = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
test("earned sets never enter ordinary bulk, only a specific marked and reviewed physical object can leave", () => {
  const { g, s, item, at } = fresh(),
    original = structuredClone(s);
  const chest = s.kits.chest[0];
  const b = open(g);
  const before = s.bag.slice();
  assert.equal(H.quote(g, b).targets.length, 0);
  b.rare = true;
  assert.equal(H.quote(g, b).targets.length, 0);
  assert(!S.change(g, b, "salvageReview"));
  assert(!S.change(g, b, "salvagePick", s.bag.length));
  assert(!S.change(g, b, "salvagePick", "0"));
  assert(S.change(g, b, "salvageCompare", at));
  assert(S.peers(g, item).some((v) => v.piece === chest && v.from === 2));
  assert(S.change(g, b, "salvagePick", at));
  assert(!S.change(g, b, "salvageScope", 1));
  assert(S.change(g, b, "salvageReview"));
  assert(!S.change(g, b, "salvagePick", at));
  const token = S.quote(g, b).review;
  assert(S.change(g, b, "salvageEdit"));
  assert(S.change(g, b, "salvageClear"));
  assert.equal(S.settle(g, b, token), "stale");
  assert.deepEqual(s, original);
  assert(S.change(g, b, "salvagePick", at));
  assert(S.change(g, b, "salvageReview"));
  const q = S.quote(g, b);
  assert.deepEqual(q.targets, [item]);
  assert(q.review !== token);
  assert.equal(S.settle(g, b, token), "stale");
  assert.deepEqual(s, original);
  assert.equal(S.settle(g, b, q.review), "complete");
  assert.strictEqual(s.kits.chest[0], chest);
  assert.deepEqual(s.kits, original.kits);
  assert.deepEqual(s.equip, original.equip);
  assert.equal(s.bag.length, before.length - 1);
  assert(before.filter((p) => p !== item).every((p, i) => s.bag[i] === p));
  assert.deepEqual(
    s.stock.map((v, i) => v - original.stock[i]),
    q.income,
  );
  const after = structuredClone(s);
  assert.equal(S.settle(g, b, q.review), "stale");
  assert.deepEqual(s, after);
  round(s);
});

test("all protection classes, storage, active encounters and modified references block the manual route", () => {
  const changes = [
    (g, x) => (x.locked = true),
    (g, x) => (x.kit = 1),
    (g, x) => (x.soul = 1),
    (g, x) => (x.plus = 1),
    (g, x) => (x.imprint.forged = true),
    (g, x) => (x.imprint.hallmark = 1),
    (g, x) => (x.imprint.rolls = 1),
    (g, x) => {
      x.imprint.holes = 1;
      x.imprint.stones = [0];
    },
  ];
  for (const change of changes) {
    const { g, item } = fresh();
    change(g, item);
    assert(!S.eligible(item));
  }
  for (const alter of [
    (g, x) => g.lockItem(x),
    (g, x) => g.equip(x),
    (g, x) => g.salvage(x),
    (g, x) => K.transfer(g, false, [x]),
    (g, x) => (g.s.bag[x] = structuredClone(g.s.bag[x])),
    (g) => g.s.bag.reverse(),
    (g) => (g.s.kits.chest[0] = structuredClone(g.s.kits.chest[0])),
    (g) => (g.s.bag[0] = g.s.bag.at(-1)),
    (g) => g.s.bag[0].plus++,
    (g) => Object.freeze(g.s.stock),
    (g) => Object.freeze(g.s.bag),
    (g) => g.home(),
    (g) => g.enter(0),
    (g) => (g.result = "victory"),
    (g) => (g.practice = {}),
    (g) => (g.gadget = {}),
  ]) {
    const { g, s, at } = fresh();
    const b = open(g);
    assert(S.change(g, b, "salvagePick", at));
    assert(S.change(g, b, "salvageReview"));
    const { review } = S.quote(g, b);
    alter(g, at);
    const before = structuredClone(s);
    assert.equal(S.settle(g, b, review), "stale");
    assert.deepEqual(s, before);
  }
  const { g } = fresh();
  assert(g.enter(0));
  assert(!S.canChoose(g));
  assert(!S.change(g, H.batch(g, [0]), "salvageOpen"));
});

test("the displayed storage limit, filtered scope, best prints and idle gains are rechecked before spending", () => {
  const { g, s, item, at } = fresh();
  const k = s.bag.findIndex((p, i) => i !== at && S.eligible(p));
  const b = open(g, [at]);
  assert.equal(S.quote(g, b).filtered, true);
  assert(!S.change(g, b, "salvagePick", k));
  assert(S.change(g, b, "salvagePick", at));
  assert(S.change(g, b, "salvageKeep"));
  assert.deepEqual(S.quote(g, b).targets, []);
  assert(S.change(g, b, "salvageScope", 0));
  assert(S.change(g, b, "salvagePick", at));
  assert(S.change(g, b, "salvagePick", k));
  assert(S.change(g, b, "salvageReview"));
  const first = S.quote(g, b).review;
  s.stock[1] = 999999998;
  const near = structuredClone(s);
  assert.equal(S.settle(g, b, first), "capacity");
  assert(!S.reviewing(b));
  assert.deepEqual(s, near);
  assert(S.change(g, b, "salvageReview"));
  const q = S.quote(g, b);
  assert(q.capped);
  assert.equal(q.income[1], 1);
  const other = s.bag[k];
  assert.equal(S.settle(g, b, q.review), "limited");
  assert.equal(s.stock[1], 999999999);
  assert(!s.bag.includes(item) && !s.bag.includes(other));
  assert.equal(s.bag.length, near.bag.length - 2);
  round(s);
  const v = fresh(),
    pack = open(v.g);
  assert(S.change(v.g, pack, "salvagePick", v.at));
  assert(S.change(v.g, pack, "salvageReview"));
  const quote = S.quote(v.g, pack);
  v.s.paused = false;
  v.g.advance(v.s.time + 36000);
  const idle = v.s.stock.slice();
  assert.equal(S.settle(v.g, pack, quote.review), "complete");
  assert.deepEqual(
    v.s.stock,
    idle.map((n, i) => n + quote.income[i]),
  );
});

test("overflow keeps the old item, the new one or neither exactly as quoted, with one actual receipt per pickup", () => {
  const s = locker(),
    g = new F.World(s);
  assert.match(S.warning(g), /均满/);
  assert(g.enter(0));
  const plain = () => ({ ...A.blank(3), base: 5, name: "旧靴" });
  const original = plain();
  s.bag[7] = original;
  const next = { ...plain(), base: 6, name: "新靴" };
  assert.equal(H.delivery(g, next).path, "replace");
  const start = s.stock.slice();
  g.collect({ gear: next });
  assert(!s.bag.includes(original));
  assert(s.bag.includes(next));
  const second = { ...plain(), name: "战靴", base: 7 };
  g.collect({ gear: second });
  assert(!s.bag.includes(next));
  assert(s.bag.includes(second));
  assert.deepEqual(
    S.ledger(g).rows.map((r) => r.source),
    ["pack", "field"],
  );
  const before = structuredClone(s);
  g.collect({ gear: next });
  g.collect({ gear: second });
  assert.deepEqual(s, before);
  assert.equal(S.ledger(g).rows.length, 2);
  assert.deepEqual(
    S.ledger(g).income,
    s.stock.map((v, i) => v - start[i]),
  );
  const { item } = fresh();
  s.bag.at(-1).locked = true;
  assert.equal(H.delivery(g, item).path, "recycle");
  item.soul = 1;
  const ore = Y.bySlot[item.slot].school;
  const stock = s.heritage.ore[ore];
  s.stock[1] = 999999998;
  s.stock[4] = 999999999;
  g.collect({ gear: item });
  g.collect({ gear: item });
  assert.equal(g.recycled, 3);
  const r = S.ledger(g).rows.at(-1);
  assert.equal(r.removed.name, item.name);
  assert.throws(() => r.income[1]++, TypeError);
  assert.throws(() => (r.removed.name = "不可回写"), TypeError);
  assert.equal(r.source, "drop");
  assert.equal(r.limited, true);
  assert.deepEqual(r.income, [0, 1, 0, 0, 0]);
  assert.equal(r.ore[ore], s.heritage.ore[ore] - stock);
  assert.equal(r.ore[ore], Y.value(item));
  const text = S.receipt(g);
  assert.match(text, /新掉落/);
  assert.match(text, /背包原件/);
  assert.match(text, /本场已拾取/);
  assert.match(text, /铁矿 \+1/);
  assert.match(text, /金币 \+0/);
  assert.equal(S.ledger(g).rare, 1);
  const copy = structuredClone(S.ledger(g));
  s.stock[1] = 300;
  item.name = "变更";
  assert.deepEqual(S.ledger(g), copy);
  g.home();
  assert.deepEqual(S.ledger(g).rows, []);
  round(s);
});

test("a full protected pack never sacrifices a locked item or spends a sealed commission", () => {
  const { g, s } = fresh();
  const P = require("./homecoming");
  const zone = 0;
  assert(H.sign(g, { zone, slot: 0, mod: H.options(0)[0].id }));
  assert(g.enter(zone));
  assert.equal(P.duel(g, true), "victory");
  g.home();
  assert.equal(s.arsenal.hunt.wins, 1);
  const lock = () => ({ ...A.blank(2), locked: true });
  while (s.bag.length < K.carry) s.bag.push(lock());
  while (s.kits.chest.length < K.capacity) s.kits.chest.push(lock());
  for (const p of [...s.bag, ...s.kits.chest]) p.locked = true;
  const kept = s.bag.slice(),
    vault = s.kits.chest.slice();
  assert(!S.canChoose(g));
  assert(g.enter(zone));
  assert.equal(P.duel(g, true), "victory");
  assert.equal(s.arsenal.hunt.wins, 1);
  assert.equal(S.ledger(g).rows.length, g.recycled);
  assert(S.ledger(g).rows.every((row) => row.source === "drop"));
  assert(S.ledger(g).rows.some((row) => row.removed.name === g.hunt.gear.name));
  assert(kept.every((p, i) => s.bag[i] === p));
  assert(vault.every((p, i) => s.kits.chest[i] === p));
  const stock = s.stock.slice();
  g.collect({ gear: g.hunt.gear }, true);
  assert.deepEqual(stock, s.stock);
  g.home();
  assert(!S.ledger(g).rows.length);
  assert(g.lockItem(1));
  assert(g.salvage(1));
  assert(g.enter(zone));
  assert.equal(P.duel(g, true), "victory");
  assert(!s.arsenal.hunt);
  assert(s.bag.includes(g.hunt.gear));
  assert(g.hunt.gear.locked);
  assert(kept.filter((_, i) => i !== 1).every((p) => s.bag.includes(p)));
  assert(vault.every((p, i) => s.kits.chest[i] === p));
  round(s);
});

test("near-capacity warnings do not divert automatic storage or replace locked pieces", () => {
  const s = locker(),
    g = new F.World(s);
  s.kits.chest.pop();
  assert.match(S.warning(g), /私库余 1 格/);
  assert(g.enter(0));
  const { item } = fresh();
  assert.equal(H.delivery(g, item).path, "locker");
  g.collect({ gear: item });
  assert.strictEqual(s.kits.chest.at(-1), item);
  assert.equal(g.recycled, 0);
  assert.equal(S.ledger(g).rows.length, 0);
  assert.match(S.warning(g), /均满/);
  assert.equal(S.warning(new F.World(F.initial(0))), "");
  round(s);
});
