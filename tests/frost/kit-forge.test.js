"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const K = require("../../js/frost/kits");
const T = require("../../js/frost/fittings");
const P = require("./homecoming");
const smith = require("./smith-fixture");

function compare(g, piece) {
  const list = K.alternatives(g, 0, piece.slot);
  return K.difference(
    g,
    list,
    list.rows.find((r) => r.entry.piece === piece),
  );
}
const round = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);

test("a paid +8 hammer first loses to its replacement at +3, without altering the actual transaction", () => {
  const { g, s, piece, test: t } = smith();
  const before = structuredClone(s);
  assert.deepEqual(t.list.scores, [900, 2218, 1140]);
  assert.deepEqual(t.row.scores, [808, 1863, 1140]);
  assert.deepEqual(
    t.forge.stages.map((q) => q.scores[0]),
    [840, 871, 903, 934, 966, 997, 1029, 1060],
  );
  assert.deepEqual(t.forge.stages.at(-1).cost, [0, 216, 36, 9, 432]);
  assert.equal(t.after.equip[0].plus, 0);
  assert.equal(K.replace(g, t.forge.stages.at(-1)), null);
  assert.deepEqual(s, before);
  const at = s.bag.indexOf(piece);
  assert(K.transfer(g, false, [at]));
  assert.equal(K.replace(g, t), null);
  const fresh = compare(g, piece);
  assert.deepEqual(fresh.forge, t.forge);
  assert.equal(fresh.row.entry.from, 2);
  assert(g.advance(s.time + 60000));
  const wallet = s.stock.slice();
  const receipt = K.replace(g, fresh);
  assert(receipt);
  assert.equal(s.kits.chest[0], piece);
  assert.equal(piece.plus, 0);
  assert(K.undo(g, receipt));
  assert.equal(s.equip[0].plus, 8);
  assert(K.replace(g, compare(g, piece)));
  assert(K.apply(g, 0));
  assert.equal(s.equip[0], piece);
  assert(piece.locked);
  assert.equal(piece.plus, 0);
  assert.equal(s.kits.chest[0].plus, 8);
  assert.equal(A.estimate(g.attributes, D.preview(s)).dps, 808);
  assert.deepEqual(s.stock, wallet);
  round(s);
});

test("all forecast stages match the smith after earning the remaining cores and paying for each level", () => {
  const { g, s, piece } = smith();
  while (s.stock[3] < 9) {
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    g.home();
  }
  for (let i = 0; s.stock[1] < 216; i++) assert(i < 8 && g.advance(s.time + 60000));
  const ticket = compare(g, piece);
  assert(K.replace(g, ticket));
  assert(K.apply(g, 0));
  const stock = s.stock.slice();
  for (const q of ticket.forge.stages) {
    assert(g.forge(0));
    const stat = g.attributes;
    const opening = T.opening(s, stat, 0);
    assert.equal(s.equip[0].plus, q.plus);
    assert.deepEqual(
      stock.map((n, i) => n - s.stock[i]),
      q.cost,
    );
    assert.deepEqual(q.scores, [
      A.estimate(stat, D.preview(s)).dps,
      opening[opening.best].total,
      T.scenario(s, 0, 1).metrics(stat)[2],
    ]);
    round(s);
  }
});

test("demolishing a smith invalidates a stale quote, including when an old +20 is worn", () => {
  const { g, s, piece, test: t } = smith();
  assert(g.remove(s.buildings.find((b) => b.type === 1)));
  assert(!K.available(g, t.list));
  assert.equal(K.replace(g, t), null);
  assert.equal(g.forgeLimit, 4);
  s.equip[0].plus = 20;
  piece.plus = 2;
  round(s);
  let q = compare(g, piece);
  assert.equal(q.forge.limit, 4);
  assert.equal(q.forge.target, 20);
  assert.deepEqual(
    q.forge.stages.map((v) => v.plus),
    [3, 4],
  );
  assert.deepEqual(q.forge.stages[1].cost, [0, 42, 7, 2, 84]);
  piece.plus = 6;
  q = compare(g, piece);
  assert.deepEqual(q.forge.stages, []);
  assert.equal(piece.plus, 6);
  piece.plus = 20;
  assert.equal(compare(g, piece).forge, null);
});

test("a critical chance cap does not create an upgrade in the projection", () => {
  const s = F.initial(100);
  s.equip[2].plus = 2;
  const piece = { ...s.equip[2], base: 600, plus: 0 };
  s.bag.push(piece);
  const g = new F.World(s);
  assert(K.save(g, 0, "旧戒"));
  const t = compare(g, piece);
  for (const level of t.forge.stages) {
    assert.deepEqual(level.scores, t.row.scores);
    assert.deepEqual(level.effects, []);
    assert(level.over.some((v) => v.name === "暴击" && v.extra > 0));
  }
  round(s);
});
