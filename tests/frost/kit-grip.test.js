"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const D = require("../../js/frost/fencing");
const H = require("../../js/frost/hallmark");
const P = require("./homecoming");
const T = require("./tuning-fixture");
const firstWin = require("./grip-fixture");

const check = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
const attack = (g, piece) => {
  const equip = g.s.equip.slice();
  if (piece) equip[0] = piece;
  const a = g.assess(equip);
  return [A.estimate(a, D.preview(g.s)).dps, H.forecast(g, a).after.dps];
};

test("first wins reveal three different tradeoffs, never pre-selecting or paying for a conversion", () => {
  for (const [seed, form, name, current, raw, changed] of [
    [18, 0, "赤锋·战戟", [106, 92], [98, 85], [115, 100]],
    [18, 4, "赤锋·战戟", [93, 89], [98, 85], [101, 97]],
    [25, 5, "迅影·长剑", [90, 78], [102, 88], [87, 75]],
  ]) {
    const { g, s, piece, i } = firstWin(seed, form, name);
    const original = s.equip[0];
    const before = structuredClone(s);
    const trial = K.tryGrip(g, i);
    assert(trial && K.gripReady(g, trial));
    assert.deepEqual(attack(g), current);
    assert.deepEqual(attack(g, piece), raw);
    assert.deepEqual(attack(g, trial.next), changed);
    assert.deepEqual(s, before);
    // Compare against the two existing voluntary operations on a fresh read.
    const manual = new F.World(before);
    assert(manual.equip(i));
    assert(A.refit(manual, 0, form, piece.imprint.dye));
    assert(K.equipGrip(g, trial));
    assert(!K.equipGrip(g, trial));
    assert.strictEqual(s.bag[i], original);
    assert.strictEqual(s.equip[0], piece);
    assert.deepEqual(s, manual.s);
    assert.deepEqual(piece, trial.next);
    assert.deepEqual(attack(g), changed);
    check(s);
  }
});

test("a paid and locked bow in the chest retains its own parts, three pages, arrows and wear", () => {
  const { s, measurements } = T.paid();
  const g = new F.World(s);
  const bow = s.equip[0];
  const at = s.bag.findIndex((p) => p.slot === 0 && !p.imprint);
  assert(at >= 0);
  assert(g.equip(at));
  assert(g.lockItem(at));
  const old = s.equip[0];
  assert(K.transfer(g, false, [at]));
  const n = s.kits.chest.indexOf(bow);
  const prior = structuredClone(bow);
  const before = structuredClone(s);
  const ticket = K.tryGrip(g, n, true);
  assert(ticket && !K.tryGrip(g, n, 1));
  assert(K.equipGrip(g, ticket));
  assert.strictEqual(s.equip[0], bow);
  assert.strictEqual(s.kits.chest[n], old);
  assert.equal(A.profile(bow).skin, 0);
  assert.equal(bow.kit, 7);
  assert(bow.locked);
  assert.deepEqual(bow.tuning, prior.tuning);
  assert.deepEqual({ ...bow.imprint, skin: 3 }, prior.imprint);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(s.kits.plans, before.kits.plans);
  assert.deepEqual(old, before.equip[0]);
  check(s);
  for (const i of [0, 2, 1]) {
    assert(K.apply(g, i));
    assert.equal(A.profile(bow).skin, 3);
    assert.deepEqual(g.attributes, measurements[i]);
    assert.strictEqual(s.equip[0], bow);
    check(s);
  }
});

test("a real hunt keeps its title, provenance, affix and lock when the owner chooses an alternate form", () => {
  const { g, s } = firstWin();
  assert(H.sign(g, { slot: 0, zone: 0, mod: H.options(0)[0].id }));
  for (let j = 0; j < 2; j++) {
    assert(g.enter(0));
    assert.equal(P.duel(g), "victory");
    g.home();
  }
  const i = s.bag.findIndex((q) => q.imprint?.hallmark);
  assert(i >= 0);
  const piece = s.bag[i];
  const former = structuredClone(piece);
  assert(piece.locked);
  assert(K.equipGrip(g, K.tryGrip(g, i)));
  assert.equal(piece.name, "鹿角誓约·长剑");
  assert.equal(piece.imprint.huntWin, 3);
  assert.deepEqual(
    { ...piece.imprint, skin: former.imprint.skin, forged: former.imprint.forged },
    former.imprint,
  );
  assert(piece.locked);
  assert(H.valid(s));
  check(s);
});

test("invalid or stale previews cannot refit a replacement, redeem a second item or bypass the city", () => {
  const earned = firstWin();
  const i = earned.i;
  for (const change of [
    (g) => g.s.bag.splice(i, 1),
    (g) => (g.s.bag[i] = structuredClone(g.s.bag[i])),
    (g) => (g.s.equip[0] = structuredClone(g.s.equip[0])),
    (g) => g.s.bag.reverse(),
    (g) => g.lockItem(i),
    (g) => g.salvage(i),
    (g) => K.transfer(g, false, [i]),
    (g) => K.save(g, 1, "暮林"),
    (g) => A.refit(g, 0, 2, 0),
    (g) => g.home(),
    (g) => Object.freeze(g.s.equip),
    (g) => Object.freeze(g.s.bag),
    (g) => Object.freeze(g.s.bag[i]),
    (g) => Object.defineProperty(g.s.bag[i], "plus", { writable: false }),
    (g) => g.enter(0),
    (g) => (g.practice = {}),
    (g) => (g.result = "victory"),
    (g) => (g.gadget = {}),
    (g, p) => (p.next.imprint.mods[0].rank = 0),
  ]) {
    const g = new F.World(structuredClone(earned.s));
    const p = K.tryGrip(g, i);
    assert(p);
    change(g, p);
    const saved = structuredClone(g.s);
    assert(!K.gripReady(g, p));
    assert(!K.equipGrip(g, p));
    assert.deepEqual(g.s, saved);
  }
  const { g, s } = earned;
  const copy = structuredClone(s);
  for (const k of [-1, 0, i + 0.5, "1", s.bag.length, 99]) assert(!K.tryGrip(g, k));
  assert(
    !K.tryGrip(
      g,
      s.bag.findIndex((p) => p.slot === 0 && p.imprint.skin === 0),
    ),
  );
  const p = K.tryGrip(g, i);
  assert(!K.equipGrip(g, structuredClone(p)));
  assert(!K.equipGrip(new F.World(structuredClone(s)), p));
  assert.deepEqual(s, copy);
  assert(g.enter(0));
  assert(!K.tryGrip(g, i));
});

test("a full bag and chest exchange the original items in place with no fallback or stack loss", () => {
  const { g, s, i, piece } = firstWin();
  const make = () => structuredClone(s.bag[0]);
  while (s.bag.length < K.carry) s.bag.push(make());
  while (s.kits.chest.length < K.capacity) s.kits.chest.push(make());
  const old = s.equip[0];
  const all = () => [...s.bag, ...s.kits.chest, ...s.equip];
  const prior = all();
  const trial = K.tryGrip(g, i);
  g.advance(s.time + 13500);
  const stock = s.stock.slice();
  assert(K.equipGrip(g, trial));
  assert.strictEqual(s.equip[0], piece);
  assert.strictEqual(s.bag[i], old);
  assert.deepEqual(s.stock, stock);
  assert.equal(all().length, 120);
  assert(prior.every((p) => all().includes(p)));
  check(s);
});
