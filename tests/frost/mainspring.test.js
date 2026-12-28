"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const S = require("../../js/frost/mainspring"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  F = require("../../js/frost/model"),
  K = require("../../js/frost/kits"),
  P = require("./homecoming");
const load = (s) => F.load(JSON.stringify(s), s.time);
let harbour;
function returned() {
  if (!harbour) {
    const g = P.run(3);
    assert(g.enter(0));
    assert.equal(P.duel(g), "victory");
    g.home();
    assert(g.s.stock[3] > 0);
    harbour = load(g.s);
  }
  return new F.World(structuredClone(harbour), () => {}, () => 0.5);
}

test("a fresh glove is plain, the first lord pays for one seat and each glove keeps its own spring", () => {
  const g = new F.World(F.initial(0));
  assert.equal(S.worn(g), 0);
  assert.equal(g.s.level, 1);
  assert(!g.s.equip[6].imprint?.spring);
  const before = structuredClone(g.s);
  const q = A.quote(g, 6, "spring", 2);
  assert.deepEqual(q.cost, [0, 6, 2, 1, 18]);
  q.next.stones.push(2);
  q.cost[3] = 0;
  assert(!A.temper(g, 6, "spring", 2));
  assert.deepEqual(g.s, before);
  assert.deepEqual(load(g.s), g.s);
  const h = returned(), s = h.s, item = s.equip[6];
  const spare = structuredClone(item);
  assert(A.refit(h, 6, 2, 5, 4));
  assert(A.temper(h, 6, "bore"));
  assert(A.temper(h, 6, "setStone", 2));
  const stock = s.stock.slice(), original = structuredClone(item);
  for (const id of [2, 3, 0, 1]) {
    assert(A.temper(h, 6, "spring", id));
    assert(!A.temper(h, 6, "spring", id));
    assert.equal(S.worn(h), id);
    assert.equal(h.attributes.spring, id);
    assert.deepEqual(s.stock, stock.map((v, i) => v - S.cost[i]));
    assert.deepEqual(item.imprint, { ...original.imprint, spring: id });
    assert.deepEqual(load(s), s);
  }
  assert(A.refit(h, 6, 1, 2, 1));
  assert.equal(S.worn(h), 1);
  const slot = s.bag.push(spare) - 1;
  assert(h.equip(slot));
  assert.equal(S.worn(h), 0);
  assert.deepEqual(K.find(s.bag, 6, "腕簧 掠燕簧", 0), [slot]);
  assert.deepEqual(A.quote(h, 6, "spring", 1).cost, S.cost);
  assert(!A.temper(h, 6, "spring", 1));
  assert(h.equip(slot));
  assert.equal(S.worn(h), 1);
  assert.deepEqual(load(s), s);
});

test("saved pages retune only a paid, compatible physical glove and never roll back later work", () => {
  const g = returned(), s = g.s;
  for (let i = 0; i < 3; i++) {
    assert(A.temper(g, 6, "spring", i + 1));
    assert(K.save(g, i, S.patterns[i + 1].name));
  }
  assert(A.temper(g, 6, "bore"));
  assert(A.temper(g, 6, "setStone", 1));
  const item = s.equip[6], stock = s.stock.slice();
  assert.deepEqual(item.tuning, [{ spring: 1 }, { spring: 2 }, { spring: 3 }]);
  for (const i of [0, 1, 2, 1]) {
    const current = S.worn(g);
    const trial = K.preview(g, i);
    assert.equal(trial.retune, 1);
    assert.equal(trial.stat.spring, i + 1);
    assert.equal(trial.tuning[0].name, "腕簧");
    assert.equal(K.preview(g, i, false).stat.spring, current);
    assert.equal(S.worn(g), current);
    assert(K.apply(g, i));
    assert.equal(S.worn(g), i + 1);
    assert.strictEqual(item, s.equip[6]);
    assert.deepEqual(s.stock, stock);
    assert.deepEqual(item.imprint.stones, [1]);
    assert.deepEqual(load(s), s);
  }
  for (const bad of [-1, 4, 1.12, "2", null, true, Infinity, NaN]) {
    assert(!A.quote(g, 6, "spring", bad));
    assert(!A.validItem({ ...item, imprint: { ...item.imprint, spring: bad } }));
    const tampered = structuredClone(s);
    tampered.equip[6].tuning[0].spring = bad;
    assert.throws(() => load(tampered), /存档格式不符/);
  }
  for (const slot of A.slots.keys()) {
    if (slot === 6) continue;
    const piece = s.equip[slot];
    assert(!A.quote(g, slot, "spring", 1));
    assert(!A.validItem({ ...piece, imprint: { ...A.profile(piece), forged: true, spring: 2 } }));
  }
  assert(!A.validItem({ ...item, imprint: { ...item.imprint, forged: false } }));
  delete item.imprint.spring;
  assert.throws(() => load(s), /存档格式不符/);
});

test("the painted percentage and latch have the same inclusive edges on every weapon", () => {
  const g = returned(), stats = g.attributes;
  const limits = [[1, 0, 35], [2, 50, 79], [3, 90, 100]];
  for (const form of D.forms) {
    for (const [id, from, to] of limits) {
      for (let k = 0; k <= 100; k++) {
        const charge = (k * form.wind / 100) / form.wind;
        const q = S.resolve(id, charge, form, stats, 1);
        assert.equal(q.value, k);
        assert.equal(q.engaged, k >= from && k <= to);
        assert.equal(q.engaged, S.engages(id, q.value));
        assert.equal(S.percent(Math.min(1, charge + 0.0099)), k);
      }
    }
  }
});

function drill(w, id) {
  const g = returned();
  if (id) assert(A.temper(g, 6, "spring", id));
  if (D.weapon(g.s) !== w) assert(A.refit(g, 0, w, 0));
  assert(D.practice(g, 0, 0));
  g.art.valor = D.cost;
  return g;
}
function strike(w, id, charge) {
  const g = drill(w, id), a = g.art, before = structuredClone(g.s);
  assert(D.wind(g));
  a.elapsed = charge * D.forms[w].wind;
  const shape = D.shape(g);
  const q = S.resolve(id, D.amount(g), D.forms[w], g.attributes, D.strength(g.s, 0));
  assert(D.release(g));
  assert(!D.release(g));
  assert.equal(a.wait, q.wait);
  assert.equal(a.valor, q.refund);
  assert.deepEqual(a.spring, id ? q : null);
  if (w === 3) assert.equal(a.volley.flying.length, charge === 1 ? 9 : 7);
  if (w === 6) assert.equal(a.assault.parts.length, charge === 1 ? 5 : charge >= 0.5 ? 4 : 3);
  for (let i = 0; i < 190; i++) g.step(0.01);
  assert.equal(a.strikes, 1);
  assert.equal(a.valor, q.refund);
  assert(g.tally.hits > 0);
  assert.deepEqual(g.s, before);
  return { shape, q, hits: g.tally.hits, dealt: g.tally.dealt.reduce((sum, v) => sum + v, 0) };
}

test("all seven techniques pay once, keep their reach and contact count and actually change damage", () => {
  for (const w of D.forms.keys()) {
    for (const [id, charge, force, wait, refund] of [[1, 0.2, 0.84, 0.77, 9], [2, 0.65, 1.1, 1, 5], [3, 1, 1.34, 1.16, 0]]) {
      const plain = strike(w, 0, charge);
      const chosen = strike(w, id, charge);
      const missed = strike(w, id === 2 ? 1 : 2, charge);
      assert.deepEqual(chosen.shape, plain.shape);
      assert.equal(chosen.hits, plain.hits);
      assert(chosen.dealt > plain.dealt);
      assert(missed.dealt < plain.dealt);
      assert(Math.abs(chosen.q.force - plain.q.force * force) < 1e-9);
      assert(Math.abs(chosen.q.wait - plain.q.wait * wait) < 1e-9);
      assert.equal(chosen.q.refund, refund);
      assert.equal(missed.q.refund, 0);
    }
  }
});

test("automatic release, unpaid field refits and interrupted draws cannot grant extra valour", () => {
  for (const w of D.forms.keys()) {
    const g = drill(w, 3), a = g.art;
    const before = structuredClone(g.s);
    assert(A.quote(g, 6, "spring", 1));
    assert(!A.temper(g, 6, "spring", 1));
    assert.deepEqual(g.s, before);
    a.valor = D.cost - 1;
    assert(!D.wind(g));
    a.valor++;
    assert(D.wind(g));
    D.cancel(g);
    assert(!D.release(g));
    assert.equal(a.valor, D.cost);
    assert.equal(a.strikes, 0);
    assert(D.wind(g));
    for (let j = 0; j < 100; j++) g.step(0.01);
    assert.equal(a.spring.value, 100);
    assert(a.spring.engaged);
    assert.equal(a.strikes, 1);
    assert.equal(a.valor, 0);
    g.home();
    assert.equal(g.art.spring, null);
    assert.deepEqual(g.s, before);
  }
});
test("a catch changes the blow, never the full-draw requirement on the glove's soul", () => {
  for (const w of D.forms.keys()) {
    for (const [id, charge, engaged, eruptions] of [[1, 0.19, true, 0], [2, 0.75, true, 0],
      [3, 0.97, true, 0], [2, 1, false, 1], [3, 1, true, 1]]) {
      const g = drill(w, id);
      g.s.equip[6].soul = 1;
      g.s.heritage.active[0] = 1;
      assert(D.wind(g));
      g.art.elapsed = charge * D.forms[w].wind;
      assert(D.release(g));
      assert.equal(g.art.spring.engaged, engaged);
      for (let i = 0; i < 220; i++) g.step(0.01);
      assert.equal(g.echo.strikes[1], eruptions, D.forms[w].name + " " + charge);
      assert.equal(g.art.strikes, 1);
    }
  }
});
