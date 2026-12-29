"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../../js/frost/flagstaff");

const game = () => ({
  town: true,
  s: {
    flagstaff: S.initial(),
    moot: { wins: [0, 0, 0], marks: 0, best: [0, 0, 0] },
    pennants: { cloth: 0 },
    stock: [75, 52, 6, 0, 80],
  },
});
const commit = (g, draft) => S.apply(g, draft, S.quote(g.s, draft));
const advance = (g) => commit(g, { ...S.design(g.s), level: g.s.flagstaff.level + 1 });

test("the foundation is free to inspect and plant, with a detached draft and no retrofit charges", () => {
  for (const old of [false, true]) {
    const g = game(),
      s = g.s;
    s.flagstaff = S.initial(old);
    const prior = structuredClone(s);
    const draft = S.design(s);
    draft.cut = 3;
    draft.base = 2;
    assert.deepEqual(s, prior);
    assert.equal(S.rerolls(s), 0);
    assert.equal(s.flagstaff.hidden, old);
    assert.equal(draft.hidden, false);
    assert.equal(draft.level, 1);
    assert(commit(g, draft));
    assert.equal(S.rerolls(s), 1);
    assert.deepEqual(s, { ...prior, flagstaff: draft });
    draft.exhibits[0] = S.EMPTY;
    draft.crest = 5;
    assert.notDeepEqual(s.flagstaff, draft);
    assert(commit(g, draft));
    assert.deepEqual(s, { ...prior, flagstaff: draft });
    assert(!commit(g, draft));
    assert(!commit(g, S.initial()));
    assert(!commit(g, { ...draft, level: 3 }));
  }
});

test("the two upgrades spend hunt seals and expedition cloth together, once, only in town", () => {
  const g = game(),
    s = g.s;
  assert(advance(g));
  assert(!advance(g));
  s.moot.marks++;
  assert(!advance(g));
  assert.equal(s.moot.marks, 1);
  s.pennants.cloth++;
  const draft = { ...S.design(s), level: 2 };
  const quote = S.quote(s, draft);
  assert(quote.enough);
  assert.throws(() => (quote.pay.marks = 0), TypeError);
  assert.throws(() => (quote.pay.stock[0] = -10), TypeError);
  for (const forbidden of [{ town: false }, { practice: {} }, { result: {} }]) {
    assert(!S.apply({ ...g, ...forbidden }, draft, quote));
  }
  assert(!S.apply(g, { ...draft, dye: 4 }, quote));
  s.moot.marks = 0;
  assert(!S.apply(g, draft, quote));
  s.moot.marks = 1;
  s.pennants.cloth++;
  assert(S.apply(g, draft, quote));
  assert(!S.apply(g, draft, quote));
  assert(!commit(g, { ...draft, level: 1 }));
  assert.equal(s.moot.marks, 0);
  assert.equal(s.pennants.cloth, 1);
  assert.equal(S.rerolls(s), 2);
  s.moot.marks = 6;
  s.pennants.cloth = 3;
  s.stock[4] = 23;
  const short = structuredClone(s);
  assert(!advance(g));
  assert.deepEqual(s, short);
  s.stock[4]++;
  assert(advance(g));
  assert(!advance(g));
  assert.equal(s.moot.marks, 0);
  assert.equal(s.pennants.cloth, 0);
  assert.deepEqual(s.stock, [57, 42, 6, 0, 0]);
  assert.equal(S.rerolls(s), 2);
  assert(commit(g, { ...S.design(s), frame: 2 }));
});

test("earned trophies fill open pedestals without mutating the design, and can be moved or hidden", () => {
  const g = game(),
    s = g.s;
  assert(advance(g));
  const f = s.flagstaff;
  assert.deepEqual(S.display(s), [S.EMPTY]);
  assert(!S.place(s, f, 0, 2));
  assert(!S.place(s, f, 1, S.EMPTY));
  s.moot.wins[2]++;
  assert.deepEqual(S.display(s), [2]);
  assert(S.place(s, f, 0, 2));
  s.moot.wins[0]++;
  s.moot.wins[1]++;
  f.level = 3;
  assert.deepEqual(S.display(s), [2, 0, 1]);
  assert.deepEqual(f.exhibits, [2, S.AUTO, S.AUTO]);
  assert(S.place(s, f, 1, 1));
  assert(S.place(s, f, 0, 1));
  assert.deepEqual(S.display(s), [1, 2, 0]);
  assert(S.place(s, f, 1, S.EMPTY));
  assert.deepEqual(S.display(s), [1, S.EMPTY, 0]);
  assert(S.valid(s));
  assert.deepEqual(S.display(JSON.parse(JSON.stringify(s))), [1, S.EMPTY, 0]);
});

test("malformed designs, missing trophies and locked sockets cannot become a saved blueprint", () => {
  const g = game(),
    s = g.s;
  assert(advance(g));
  s.moot.wins[0]++;
  for (const bad of [
    { level: -1 },
    { level: 2.5 },
    { level: 4 },
    { level: "1" },
    { hidden: true },
    { extra: 1 },
    { exhibits: null },
    { exhibits: Array(3) },
    { exhibits: [0, -2] },
    { exhibits: [-3, -2, -2] },
    { exhibits: [0, -1, -2] },
    { exhibits: [2, -2, -2] },
    { exhibits: [-2, -2, 1] },
    { level: 2, exhibits: [0, 0, -2] },
    { level: 3, exhibits: [-2, -2, 3] },
    ...Object.entries(S.styles).flatMap(([k, names]) =>
      [-1, null, "0", 0.1, names.length].map((n) => ({ [k]: n }))
    ),
  ]) {
    const proposal = { ...s.flagstaff, ...bad };
    assert(!S.valid({ ...s, flagstaff: proposal }));
    assert(!commit(g, proposal));
  }
  assert(S.valid(s));
});

test("the town loader keeps legacy sight lines and rejects corrupt saved designs", () => {
  const F = require("../../js/frost/model");
  const s = F.initial(0),
    prior = structuredClone(s);
  assert.deepEqual(s.flagstaff, S.initial());
  delete prior.flagstaff;
  delete prior.moot;
  delete prior.pennants;
  const legacy = F.load(JSON.stringify(prior), 0);
  assert.deepEqual(legacy, { ...s, flagstaff: S.initial(true) });
  assert(advance(new F.World(legacy)));
  assert.deepEqual(F.load(JSON.stringify(legacy), 0), legacy);
  legacy.flagstaff.exhibits[0] = 0;
  assert.throws(() => F.load(JSON.stringify(legacy), 0), /存档格式/);
});

test("real hunt settlements and signed expeditions fund the two upgrades without changing normal combat", () => {
  const F = require("../../js/frost/model"),
    M = require("../../js/frost/moot"),
    P = require("../../js/frost/pennants");
  const s = F.initial(0),
    g = new F.World(s);
  const original = new F.World(F.initial(0)).attributes;
  assert(P.choose(s, 0));
  for (const tier of [1, 2]) {
    assert(advance(g));
    assert(g.enterMoot(0));
    assert.equal(g.moot.redraw, tier);
    assert(!advance(g));
    // Park each wave at the choice boundary. Only the combat outcomes
    // are supplied. All picks, rerolls, ledgers and deposits are real.
    g.moot.score.fill(true);
    for (const wave of [1, 2]) {
      g.enemies.length = 0;
      assert(M.camp(g));
      assert.equal(M.reroll(g, g.moot.revision), wave <= tier);
      assert(M.choose(g, g.moot.draft[0], g.moot.revision));
    }
    g.enemies.length = 0;
    g.finish(true);
    assert.equal(g.result, "victory");
    assert(!advance(g));
    g.home();
    const count = tier === 1 ? 5 : 15;
    assert.equal(g.advance(s.time + Math.ceil(g.period * (count * 1000 + 1))), count);
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
    assert.equal(s.moot.marks, tier === 1 ? 4 : 7);
    assert.deepEqual(S.display(s), tier === 1 ? [0] : [0, -1]);
  }
  const keep = M.arts.find((a) => M.has(s, a.id)).id;
  assert(!g.enterMoot(0, 1, 0, false, keep));
  assert(advance(g));
  assert.deepEqual(g.attributes, original);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  assert(g.enterMoot(0, 1, 0, false, keep));
  assert.deepEqual(g.moot.learned, [keep]);
  assert.equal(g.moot.redraw, 2);
  g.home();
  assert(g.enter(0));
  assert.equal(g.moot, null);
  assert.deepEqual(g.attributes, original);
});

test("the crown unlocks a third headland skill only from the earned set", () => {
  const F = require("../../js/frost/model");
  const s = F.initial(0),
    g = new F.World(s);
  Object.assign(s, { wins: [1, 1, 1], best: 1 });
  Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7, marks: 7 });
  s.pennants.cloth = 4;
  for (let level = 0; level < 3; level++) {
    assert(!g.enterGale(1, 0, [0, 1, 2]));
    assert(advance(g));
  }
  assert(!g.enterGale(1, 0, [0, 1, 3]));
  assert(!g.enterGale(1, 0, [0, 0, 2]));
  assert(g.enterGale(1, 0, [0, 1, 2]));
  assert.deepEqual(g.moot.learned, [0, 1, 2]);
});
