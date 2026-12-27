"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const K = require("../../js/frost/kits");
const T = require("../../js/frost/fittings");
const H = require("../../js/frost/hallmark");
const L = require("../../js/frost/lattice");
const P = require("./homecoming");
const smith = require("./smith-fixture");

function compare(g, piece, mode = "guard", page = 0) {
  const list = K.alternatives(g, page, piece.slot, mode);
  return K.difference(
    g,
    list,
    list.rows.find((r) => r.entry.piece === piece),
  );
}
const round = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);

function worn(g) {
  const { zone, before } = H.forecast(g, g.attributes);
  const spells = T.opening(g.s, g.attributes, zone);
  return [before.dps, spells[spells.best].total, before.life];
}

test("a first clearance can compare the next boss without spending or changing the guard trial", () => {
  const g = P.run(3);
  const W = require("../../js/frost/writ");
  assert(W.confirm(g, W.open(g)));
  assert(g.enter(0));
  assert.equal(P.duel(g, true), "victory");
  g.home();
  const s = g.s;
  assert.equal(s.level, 2);
  assert(K.save(g, 0, "新兵"));
  const before = structuredClone(s);
  const piece = s.bag.find((p) => p.slot === 0 && A.profile(p).skin === 6);
  const t = compare(g, piece, "boss");
  const guard = compare(g, piece);
  const hint = K.recommend(g, piece, "boss");
  assert.equal(t.list.zone, 1);
  assert.deepEqual(t.list.scores, worn(g));
  assert.deepEqual(t.row.scores, [86, 250, 166]);
  assert.deepEqual(guard.row.scores, [99, 296, 166]);
  assert.deepEqual([hint.page, hint.which, hint.old, hint.next, hint.delta], [0, 0, 62, 86, 24]);
  assert.equal(t.effects[0].text, "普攻秒伤 +24");
  assert.equal(guard.effects[0].text, "普攻秒伤 +28");
  assert(Object.isFrozen(t.list.target));
  for (const mode of [null, 2, "guarded", {}, true]) {
    assert.equal(K.recommend(g, piece, mode), null);
    assert.equal(K.alternatives(g, 0, 0, mode), null);
  }
  assert.deepEqual(s, before);
  assert(K.replace(g, t));
  assert(!K.available(g, guard.list));
  assert(K.apply(g, 0));
  assert.deepEqual(t.row.scores, worn(g));
  round(s);
});

test("a hunt follows the intended staff page, not live bow talents or an obsolete target", () => {
  const { g, s, piece } = smith();
  assert(A.refit(g, 0, 4, 0));
  assert(L.apply(g, L.cross()));
  assert(D.select(g, 0, 2));
  assert(D.select(g, 2, 3));
  assert(K.save(g, 1, "星痕法杖"));
  assert(A.refit(g, 0, 3, 1));
  assert(L.apply(g, L.blank()));
  assert(D.select(g, 0, 1));
  assert(D.select(g, 2, 0));
  const former = compare(g, piece, "boss", 1);
  const guard = compare(g, piece, "guard", 1);
  assert.equal(former.list.zone, 4);
  assert(H.sign(g, { zone: 1, slot: 0, mod: H.options(0)[0].id }));
  assert.equal(H.focus(g), 1);
  assert(!K.available(g, former.list));
  assert.equal(K.replace(g, former), null);
  assert(K.available(g, guard.list));
  const before = structuredClone(s);
  const t = compare(g, piece, "boss", 1);
  assert.equal(t.list.zone, 1);
  assert.equal(t.after.stat.weapon.name, A.weapons[4].name);
  assert.equal(g.attributes.weapon.name, A.weapons[3].name);
  assert(t.opening[1].frost.burst > 0);
  assert.notDeepEqual(t.row.scores, former.row.scores);
  assert.deepEqual(s, before);
  assert(K.replace(g, t));
  assert(K.apply(g, 1));
  assert.deepEqual(worn(g), t.row.scores);
  assert.deepEqual(T.opening(s, g.attributes, t.list.zone), t.opening[1]);
  assert.deepEqual(T.waste(g.attributes, t.list.zone), t.over[1]);
  round(s);
});

test("a shoulder plate that helps against a guard can be worse against the next boss", () => {
  const g = P.voyage(1, undefined, undefined, false, true);
  const s = g.s;
  assert(K.save(g, 0, "返航"));
  const piece = s.bag.find((p) => p.slot === 5 && p.name === "赤锋·狼首肩铠");
  assert(piece);
  const guard = compare(g, piece);
  const boss = compare(g, piece, "boss");
  const hint = K.recommend(g, piece, "boss");
  assert(guard.row.scores[0] > guard.list.scores[0]);
  assert(boss.row.scores[0] < boss.list.scores[0]);
  assert.deepEqual([hint.zone, hint.which, hint.old], [H.focus(g), 0, worn(g)[0]]);
  assert.equal(hint.next, boss.row.scores[0]);
  assert.equal(hint.delta, hint.next - hint.old);
  const original = s.equip[5];
  assert(K.replace(g, boss));
  assert.equal(s.equip[5], original);
  assert(K.apply(g, 0));
  assert.equal(s.equip[5], piece);
  assert.equal(worn(g)[0], hint.next);
  assert.equal(A.estimate(g.attributes, D.preview(s)).dps, guard.row.scores[0]);
  round(s);
});

test("an explicit shelf sort compares that metric across plans and ignores pages already using the find", () => {
  const g = P.voyage(1, undefined, undefined, false, true);
  const s = g.s;
  assert(K.save(g, 0, "返航"));
  assert(g.equip(s.bag.findIndex((p) => p.name === "旅者长剑")));
  assert(K.save(g, 1, "练剑"));
  const boots = s.bag.find((p) => p.slot === 3 && p.name === "守誓·飞翼靴");
  assert(boots);
  const byLife = K.recommend(g, boots, "boss", "life");
  const byDamage = K.recommend(g, boots, "boss", "dps");
  assert.equal(byLife.page, 0);
  assert(byLife.delta > 0);
  assert.equal(byDamage.page, 1);
  assert(byDamage.delta < 0);
  assert.equal(K.recommend(g, boots, "boss", "unknown"), null);
  assert.deepEqual(K.recommend(g, boots, "boss"), byLife);

  assert(g.equip(s.bag.findIndex((p) => p.name === "赤锋·狼首肩铠")));
  assert(K.save(g, 2, "试甲"));
  assert(K.transfer(g, false, [s.bag.indexOf(boots)]));
  const before = structuredClone(s);
  for (const [key, metric] of [["dps", 0], ["life", 2]]) {
    const choices = [0, 1, 2].map((page) => compare(g, boots, "boss", page));
    const hint = K.recommend(g, boots, "boss", key);
    const t = choices[hint.page];
    const change = (x) => x.row.scores[metric] - x.list.scores[metric];
    assert.equal(hint.which, metric);
    assert.equal(hint.from, 2);
    assert.equal(hint.delta, Math.max(...choices.map(change)));
    assert.equal(hint.delta, change(t));
    assert.equal(hint.zone, t.list.zone);
    assert.deepEqual(s, before);
    const receipt = K.replace(g, t);
    assert(receipt);
    const next = K.recommend(g, boots, "boss", key);
    assert.notEqual(next.page, hint.page);
    assert.equal(next.delta, Math.max(...choices.filter((x) => x !== t).map(change)));
    assert(K.undo(g, receipt));
    assert.deepEqual(s, before);
    round(s);
  }
});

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
  const boss = compare(g, piece, "boss");
  assert.deepEqual(boss.list.scores, worn(g));
  assert(K.replace(g, ticket));
  assert(K.apply(g, 0));
  const stock = s.stock.slice();
  assert.deepEqual(boss.row.scores, worn(g));
  for (const [step, q] of ticket.forge.stages.entries()) {
    assert(g.forge(0));
    const stat = g.attributes;
    const opening = T.opening(s, stat, 0);
    assert.equal(s.equip[0].plus, q.plus);
    const target = boss.forge.stages[step];
    assert.deepEqual(target.scores, worn(g));
    assert.deepEqual(target.cost, q.cost);
    assert.deepEqual(target.over, T.waste(stat, boss.list.zone));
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
