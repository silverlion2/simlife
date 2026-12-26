"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const N = require("../../js/frost/likeness");
const L = require("../../js/frost/livery");
const K = require("../../js/frost/kits");
const P = require("../../js/frost/prism");
const H = require("./homecoming");
const R = require("./looking-glass");
const vault = require("../../js/frost/vault")(F, "test.livery-memory", false);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const plain = (s) => {
  const copy = structuredClone(s);
  delete copy.kits.livery;
  delete copy.kits.likeness;
  delete copy.prism.mantle;
  return copy;
};
const page = (s, id = 0) => ({ ...L.sample(id), memory: L.memory(s) });
const fresh = (g) => {
  const p = page(g.s);
  Object.assign(p.memory, { helm: 1, paint: 1, ink: 2, side: 1 });
  return p;
};
function earned() {
  const g = R.run(R.stage(3, 3, 0));
  assert(g.enterPrism(3));
  assert.equal(R.duel(g, "master").lit, 3);
  g.home();
  return g;
}
test("only the five visual choices are recalled and a later direct edit is always visible", () => {
  const g = H.run(8),
    s = g.s;
  const untouched = structuredClone(s);
  const p = fresh(g);
  assert.deepEqual(L.memory(s), { helm: 0, paint: 0, ink: 0, side: 0, mantle: 0 });
  const v = L.preview(s, p);
  assert.equal(v.previewFace.paint, 1);
  assert.equal(v.previewFace.helm, 1);
  assert.equal(v.previewMantle, 0);
  v.previewFace.helm = 2;
  assert.deepEqual(s, untouched);
  assert(L.save(g, 0, p, false));
  assert.equal(N.read(s).paint, 0);
  p.memory.paint = 0;
  assert.equal(L.page(s, 0).memory.paint, 1);
  assert(L.select(g, 0));
  assert.equal(N.read(s).paint, 1);
  const d = N.open(g);
  assert(N.change(d, { face: 3, eyes: 2, scar: 6, helm: 2, paint: 0 }));
  assert(N.commit(g, d));
  assert.equal(N.read(s).helm, 2);
  assert(L.differs(s, L.active(s)));
  const previous = structuredClone(s.kits.likeness);
  const studio = {};
  assert(L.recall(g, studio, () => L.select(g, 0)));
  assert.deepEqual(L.memory(s), L.active(s).memory);
  for (const k of ["face", "eyes", "scar", "skin", "tint", "age"]) assert.equal(N.read(s)[k], previous[k]);
  assert(L.reversible(g, studio));
  assert(!L.revert(g, {}));
  assert(L.revert(g, studio));
  assert.deepEqual(N.read(s), previous);
  assert(!L.revert(g, studio));
  assert.equal(L.index(s), 0);
  assert.deepEqual(plain(s), plain(untouched));
  assert.deepEqual(reload(s), s);
  assert(L.select(g, -1));
  assert.deepEqual(N.read(s), previous);
  assert(L.save(g, 1, L.sample(1)));
  assert.deepEqual(N.read(s), previous);
});
test("legacy pages and campaigns have no new fields; partial, unearned and injected snapshots fail closed", () => {
  const g = H.run(),
    s = g.s;
  assert(L.save(g, 1, L.sample(1)));
  assert(!Object.hasOwn(L.page(s, 1), "memory"));
  assert.deepEqual(reload(s), s);
  const p = fresh(g);
  assert(L.save(g, 0, p, false));
  const before = structuredClone(s);
  const cases = [null, {}, [], true, 0, "x"];
  for (const k of Object.keys(p.memory)) {
    const copy = { ...p.memory };
    delete copy[k];
    cases.push(copy);
    for (const value of [true, false, null, "1", -1, 0.5, 99]) cases.push({ ...p.memory, [k]: value });
  }
  cases.push(
    { ...p.memory, helm: 3 },
    { ...p.memory, paint: 2 },
    { ...p.memory, paint: 0 },
    { ...p.memory, ink: 6 },
    { ...p.memory, side: 3 },
    { ...p.memory, face: 1 },
    ...[1, 2, 3, 4].map((mantle) => ({ ...p.memory, mantle })),
  );
  for (const m of cases) {
    const copy = structuredClone(s);
    copy.kits.livery.pages[0].memory = m;
    assert(!L.valid(copy), JSON.stringify(m));
    assert.throws(() => reload(copy), /存档格式不符/, JSON.stringify(m));
    assert(!L.save(g, 2, { ...p, memory: m }, true));
  }
  assert.deepEqual(s, before);
});
test("frozen receipts cannot overwrite a later edit, a changed page or a return from the road", () => {
  const g = H.run(),
    s = g.s;
  const p = fresh(g),
    studio = {};
  assert(L.recall(g, studio, () => L.save(g, 0, p)));
  const face = N.open(g);
  assert(N.change(face, { skin: 3 }));
  assert(N.commit(g, face));
  assert(!L.revert(g, studio));
  const q = page(s, 1);
  q.memory.helm = 2;
  assert(L.recall(g, studio, () => L.save(g, 1, q)));
  assert(L.remove(g, 0, L.page(s, 0)));
  assert(!L.revert(g, studio));
  assert(L.recall(g, studio, () => L.save(g, 0, p)));
  assert(g.enter(0));
  assert(!L.revert(g, studio));
  assert(!L.select(g, 1));
  g.home();
  assert(!L.revert(g, studio));
  assert.deepEqual(reload(s), s);
});
test("wearing a region's paint and actual crown across a loadout and import never grants it to an unearned profile", () => {
  const g = earned(),
    s = g.s;
  assert(P.wear(g, 4));
  const p = page(s, 4);
  Object.assign(p.memory, { helm: 1, paint: 4, side: 1, ink: 5 });
  assert(L.save(g, 2, p, false));
  assert(P.wear(g, 1));
  const start = plain(s);
  const studio = {};
  assert(L.recall(g, studio, () => L.select(g, 2)));
  assert.equal(s.prism.mantle, 4);
  assert.equal(N.read(s).paint, 4);
  assert.deepEqual(plain(s), start);
  const pack = vault.read(vault.pack(s), s.time);
  assert.deepEqual(pack, s);
  assert(L.revert(g, studio));
  assert.equal(s.prism.mantle, 1);
  assert.equal(N.read(s).paint, 0);
  assert.equal(L.page(s, 2).memory.mantle, 4);
  assert(K.save(g, 0, "远行"));
  assert(g.equip(0));
  assert(L.select(g, 2));
  assert(P.wear(g, 0));
  assert(K.apply(g, 0));
  assert.equal(s.prism.mantle, 0);
  assert.equal(L.page(s, 2).memory.mantle, 4);
  const attempt = structuredClone(s);
  attempt.prism.perfect[0] = false;
  assert(P.valid(attempt));
  assert(!L.valid(attempt));
  assert.throws(() => vault.read(vault.pack(attempt), s.time), /存档格式不符/);
  assert.deepEqual(reload(s), s);
});
test("the east pier cycles three pages without writing and keeps face and cape edits explicit", () => {
  const W = require("../../js/frost/writ");
  const g = H.run(17),
    s = g.s;
  const p = fresh(g);
  assert(L.save(g, 0, p, false));
  const other = page(s, 1);
  other.memory.helm = 2;
  assert(L.save(g, 1, other, false));
  const empty = L.sample(0);
  empty.parts[8] = null;
  assert(L.save(g, 2, empty, false));
  const before = structuredClone(s);
  let d = W.open(g);
  d.cape = 5;
  d.look.helm = 2;
  assert(W.outfit(g, d, 0));
  assert.equal(d.look.helm, 1);
  assert.equal(d.look.paint, 1);
  assert(d.covered);
  assert.equal(d.cape, 0);
  assert.equal(W.preview(g, d).page, 0);
  assert.equal(W.preview(g, d).recalled, true);
  assert(W.outfit(g, d, 1));
  assert.equal(d.look.helm, 2);
  assert.equal(d.look.paint, 0);
  assert(W.outfit(g, d, 2));
  assert(!d.covered);
  assert.equal(d.cape, 5);
  assert(W.outfit(g, d, -1));
  assert.equal(d.cape, 5);
  assert.equal(d.look.helm, 2);
  for (const i of [null, -2, "0", 1.1, 3, 99]) assert(!W.outfit(g, d, i));
  assert.deepEqual(s, before);
  W.cancel(d);
  assert(!W.outfit(g, d, 0));
  d = W.open(g);
  d.cape = 5;
  assert(W.outfit(g, d, 0));
  d.look.helm = 2;
  assert(W.confirm(g, d));
  assert.equal(L.index(s), 0);
  assert.equal(N.read(s).helm, 2);
  assert.equal(N.read(s).paint, 1);
  assert.equal(L.active(s).memory.helm, 1);
  assert.deepEqual(plain(s), plain(before));
  assert.deepEqual(reload(s), s);
  d = W.open(g);
  assert(W.outfit(g, d, 1));
  assert(W.outfit(g, d, -1));
  assert(W.confirm(g, d));
  assert.equal(L.index(s), -1);
  assert.equal(N.read(s).helm, 2);
  assert.equal(N.read(s).paint, 1);
  assert.deepEqual(plain(s), plain(before));
  const stale = W.open(g);
  assert(W.outfit(g, stale, 1));
  assert(L.select(g, 2));
  const recent = structuredClone(s);
  assert(!W.confirm(g, stale));
  assert.deepEqual(s, recent);
});
