"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const K = require("../../js/frost/kits");
const A = require("../../js/frost/arsenal");
const L = require("../../js/frost/livery");
const N = require("../../js/frost/likeness");
const P = require("./homecoming");
const vault = require("../../js/frost/vault")(F, "test.likeness", false);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const without = (s) => {
  const clean = structuredClone(s);
  delete clean.kits.likeness;
  return clean;
};
const outfit = { ...Object.fromEntries(N.fields.map((k) => [k, N.labels[k].length - 1])), paint: 1 };

test("closed armour is unchanged on fresh and previous saves, even after a cancelled edit", () => {
  const g = P.run(),
    s = g.s,
    before = structuredClone(s);
  assert(!s.kits.likeness);
  assert.deepEqual(N.read(s), N.base);
  assert.equal(N.read(s).helm, 0);
  assert.deepEqual(reload(s), before);
  const u = N.open(g);
  assert.notEqual(u.draft, N.base);
  assert(!N.commit(g, u));
  assert(N.change(u, outfit));
  assert.deepEqual(s, before);
  assert(N.cancel(u));
  assert(!N.change(u, { age: 1 }));
  assert(!N.commit(g, u));
  assert.deepEqual(s, before);
});
test("saving a face on the first day grants nothing and never mutates worn pieces or combat state", () => {
  const g = P.run(),
    s = g.s,
    before = structuredClone(s),
    h = g.h,
    pieces = s.equip.slice(),
    stats = g.attributes;
  const u = N.open(g);
  assert(N.change(u, outfit));
  assert(N.commit(g, u));
  assert(!N.commit(g, u));
  u.draft.helm = 0;
  assert.equal(N.read(s).helm, 2);
  assert.deepEqual(without(s), before);
  assert.deepEqual(reload(s), s);
  assert.deepEqual(vault.read(vault.pack(s), s.time), s);
  assert.equal(g.h, h);
  assert.deepEqual(g.attributes, stats);
  assert(pieces.every((p, i) => p === s.equip[i]));
  const restore = N.open(g);
  assert(N.change(restore, Object.fromEntries(N.fields.map((k) => [k, N.base[k]]))));
  assert(N.commit(g, restore));
  assert.deepEqual(s, before);
});
test("edits can be undone, branched and redone with a bounded history", () => {
  const g = P.run(),
    u = N.open(g);
  assert(!N.back(u));
  assert(!N.back(u, true));
  assert(N.change(u, { beard: 5 }));
  assert(N.change(u, { helm: 2, skin: 7, tint: 4, age: 2 }));
  const full = structuredClone(u.draft);
  assert(N.back(u));
  assert.deepEqual(u.draft, { ...N.base, beard: 5 });
  assert(N.back(u, true));
  assert.deepEqual(u.draft, full);
  assert(N.back(u));
  assert(N.change(u, { eyes: 3 }));
  assert(!N.back(u, true));
  assert(!N.change(u, { eyes: 3 }));
  for (let i = 0; i < 150; i++) assert(N.change(u, { eyes: i % 5 }));
  assert.equal(u.undo.length, 32);
  for (let i = 0; i < 32; i++) assert(N.back(u));
  assert(!N.back(u));
  assert.deepEqual(g.s, F.initial(0));
});
test("face choices survive outfit and combat plan swaps and never copy to loadouts", () => {
  const g = P.run(),
    s = g.s;
  assert(K.save(g, 0, "风雪"));
  assert(L.save(g, 0, L.sample(0)));
  assert(L.save(g, 1, L.sample(1)));
  const u = N.open(g);
  assert(N.change(u, { helm: 1, nose: 1, face: 4, hair: 5, scar: 3, skin: 4 }));
  assert(N.commit(g, u));
  const saved = structuredClone(N.read(s));
  assert(A.refit(g, 4, 2, 5));
  assert(K.save(g, 1, "灯火"));
  assert(L.select(g, -1));
  assert(K.apply(g, 0));
  assert.deepEqual(N.read(s), saved);
  assert(L.select(g, 0));
  assert(K.apply(g, 1));
  assert(!s.kits.plans.some((p) => p?.likeness));
  assert.deepEqual(N.read(reload(s)), saved);
});
test("tampered records cannot smuggle stats, extra items or palette indices into the archive", () => {
  const g = P.run(),
    s = g.s,
    u = N.open(g);
  for (const edit of [
    {},
    [],
    null,
    { version: 1 },
    { items: s.equip },
    { face: 1, xp: 100 },
    { skin: -1 },
    { age: 1.5 },
    { hair: NaN },
  ]) {
    assert(!N.change(u, edit));
  }
  assert.deepEqual(u.draft, N.base);
  for (const k of N.fields) {
    for (const i of N.labels[k].keys()) assert(N.validLook({ ...N.base, [k]: i }));
    for (const v of [undefined, -1, "1", 1.1, N.labels[k].length, null, true]) {
      const bad = { ...N.base, [k]: v };
      assert(!N.validLook(bad));
      if (k === "beardTone" && v === undefined) continue;
      s.kits.likeness = bad;
      assert.throws(() => reload(s), /存档格式不符/);
      assert(!N.open(g));
    }
  }
  for (const bad of [
    null,
    [],
    0,
    false,
    { ...N.base, version: 2 },
    { ...N.base, gold: 500 },
    { ...N.base, gear: g.s.equip },
  ]) {
    s.kits.likeness = bad;
    assert.throws(() => reload(s), /存档格式不符/);
  }
  delete s.kits.likeness;
  u.draft.items = g.s.equip;
  assert(!N.commit(g, u));
  assert.deepEqual(s, F.initial(0));
});
test("draft ownership expires when the knight leaves, changes save or applies another look", () => {
  const g = P.run(),
    other = P.run(),
    u = N.open(g),
    v = N.open(g);
  assert(N.change(u, { helm: 2 }));
  assert(!N.commit(other, u));
  assert(!N.commit(g, structuredClone(u)));
  assert(N.change(v, { helm: 1 }));
  assert(N.commit(g, v));
  assert(!N.commit(g, u));
  const w = N.open(g);
  assert(N.change(w, { beard: 3 }));
  assert(g.enter(0));
  assert(!N.open(g));
  assert(!N.commit(g, w));
  assert.equal(P.duel(g, true), "victory");
  assert(!N.open(g));
  assert(!N.commit(g, w));
  g.home();
  assert(!N.commit(g, w));
  assert.equal(N.read(g.s).helm, 1);
  const fresh = N.open(g);
  assert(N.change(fresh, { hair: 3 }));
  g.s.kits.likeness.nose = 1;
  assert(!N.commit(g, fresh));
});
test("all three helmet modes yield the same health, hits, timings and rewards through a real expedition", () => {
  function play(mode) {
    const g = P.run(43);
    if (mode !== null) {
      const u = N.open(g);
      assert(N.change(u, { ...outfit, helm: mode }));
      assert(N.commit(g, u));
    }
    const stats = g.attributes;
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    return { stats, health: g.h.hp, x: g.h.x, z: g.h.z, run: g.run, result: g.result, s: without(g.s) };
  }
  const before = play(null);
  for (let mode = 0; mode < 3; mode++) assert.deepEqual(play(mode), before);
});

test("beard dye is optional, independently reversible and defaults to the hair colour", () => {
  const g = P.run();
  const prior = { ...N.base, helm: 2, tint: 5, beard: 4 };
  delete prior.beardTone;
  g.s.kits.likeness = prior;
  assert.deepEqual(reload(g.s), g.s);
  const u = N.open(g);
  assert.equal(u.draft.beardTone, 0);
  assert(!N.commit(g, u));
  assert(N.change(u, { beardTone: 8 }));
  assert(N.change(u, { tint: 1 }));
  assert.equal(u.draft.beardTone, 8);
  assert(N.back(u));
  assert(N.commit(g, u));
  assert.equal(N.read(g.s).tint, 5);
  assert.equal(N.read(reload(g.s)).beardTone, 8);
});
test("previous portraits load with no war paint and partial or invisible paints cannot be committed", () => {
  const g = P.run(),
    s = g.s;
  const old = { ...N.base, helm: 2, beardTone: 8 };
  for (const k of ["paint", "ink", "side"]) delete old[k];
  s.kits.likeness = old;
  assert.deepEqual(reload(s), s);
  const u = N.open(g);
  assert.equal(u.draft.paint, 0);
  assert(!N.change(u, { ink: 1 }));
  assert(!N.change(u, { side: 2 }));
  assert(!N.commit(g, u));
  assert(N.change(u, { paint: 1, ink: 1, side: 2 }));
  assert(N.change(u, { paint: 0 }));
  assert.deepEqual(u.draft, { ...N.base, ...old });
  assert(N.back(u));
  assert(N.commit(g, u));
  assert.equal(N.read(s).ink, 1);
  assert.equal(N.read(s).side, 2);
  assert.deepEqual(reload(s), s);
  for (const patch of [
    { ink: 1 },
    { side: 1 },
    { paint: 1 },
    { paint: 1, ink: 1 },
    { paint: 0, ink: 2, side: 1 },
  ]) {
    s.kits.likeness = { ...old, ...patch };
    assert.throws(() => reload(s), /存档格式不符/);
  }
});
test("regional paint previews never unlock a region, spend a fee or award a stat", () => {
  assert.equal(N.marks.length, L.recipes.length);
  assert.equal(N.marks.length, N.labels.paint.length);
  const veteran = P.voyage(3, undefined, undefined, false, true);
  const earned = structuredClone(veteran.s);
  const attrs = veteran.attributes;
  for (let i = 2; i < N.labels.paint.length; i++) {
    const g = P.run(),
      s = g.s,
      u = N.open(g);
    const before = structuredClone(s);
    assert(N.change(u, { helm: 1, paint: i, side: 1, ink: 3 }));
    assert(!N.unlocked(s, i));
    assert(!N.commit(g, u));
    assert.deepEqual(s, before);
    const tampered = structuredClone(s);
    tampered.kits.likeness = u.draft;
    assert.throws(() => reload(tampered), /存档格式不符/);
    assert.equal(L.recipes[i].zone, i - 2);
    assert(N.unlocked(veteran.s, i));
    const v = N.open(veteran);
    assert(N.change(v, { helm: 1, paint: i, side: 1, ink: 3 }));
    assert(N.commit(veteran, v));
    assert.equal(N.read(veteran.s).paint, i);
    assert.deepEqual(without(veteran.s), earned);
    assert.deepEqual(veteran.attributes, attrs);
    assert.deepEqual(reload(veteran.s), veteran.s);
  }
});
