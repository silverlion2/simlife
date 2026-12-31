"use strict";
// Independent reference enumerator for a mixture of bound hands, a nearly
// full bag, locker duplicates, locked items and requested physical copies.
// Exhaust small setups; check every offered swap against the real wardrobe.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const T = require("../../js/frost/fittings");
const K = require("../../js/frost/kits");
const O = require("../../js/frost/outfitter");
const { piece } = require("./fittings-fixture");
const limit = process.argv.includes("--matrix") ? 4096 : 192;
let seed = 11543;
const next = (n) => Math.floor(((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
const refs = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
const ids = Array.from({ length: 12 }, (_, i) => i);
const summary = {
  setups: 0,
  enumerated: 0,
  exact: 0,
  pruned: 0,
  rejected: 0,
  legal: 0,
  offers: 0,
  transfers: 0,
  slots: 0,
  saved: 0,
};
function reference(s, pinned, locker, protect, spec) {
  const all = refs(s),
    chest = 12 + s.bag.length,
    hand = (slot) => slot === 0 || slot === 9;
  const options = ids.map((i) =>
    all.flatMap((part, id) => {
      if (part.slot !== i || (spec[i] !== -1 && spec[i] !== id)) return [];
      if (id === i) return [id];
      if (pinned & (1 << i) || (!locker && id >= chest) || (protect && (s.equip[i].locked || part.locked)))
        return [];
      return [id];
    })
  );
  const valid = new Set();
  const current = [];
  function visit(i, free) {
    if (i === ids.length) {
      summary.enumerated++;
      valid.add(current.join("."));
      return;
    }
    for (const id of options[i]) {
      const used = Number(hand(i) && id >= chest && s.equip[i].kit > 0);
      if (used > free) continue;
      current[i] = id;
      visit(i + 1, free - used);
    }
  }
  visit(0, K.carry - s.bag.length);
  return valid;
}
for (let index = 0; index < limit; index++) {
  const g = new F.World(F.initial(0)),
    s = g.s;
  summary.setups++;
  if (index % 2 === 0) assert(K.save(g, 0, "随身战甲"));
  const available = [0, 9];
  for (let n = 0, spares = 1 + next(4); n < spares; n++) available.push(1 + next(11));
  const pool = [...new Set(available)];
  const count = 2 + next(9);
  for (let i = 0; i < count; i++) {
    const slot = pool[i % pool.length];
    const copy = s.bag.find((p) => p.slot === slot);
    const item = copy && i % 2 ? structuredClone(copy) : piece(slot, 1 + next(4), 1 + next(120));
    if (!next(7)) item.locked = true;
    (i % 3 ? s.bag : s.kits.chest).push(item);
  }
  if (index % 3 !== 2) {
    const target = K.carry - (index % 3);
    const filler = ids.find((i) => !pool.includes(i));
    while (s.bag.length < target) s.bag.push(piece(filler));
  }
  for (const p of s.equip) if (!next(11)) p.locked = true;
  const all = refs(s);
  const book = O.open(g);
  assert(book);
  const chosen = O.loose();
  const stock = all.slice(ids.length, ids.length + count);
  for (const piece of stock) {
    if (next(4)) continue;
    chosen[piece.slot] = all.indexOf(piece);
  }
  let pins = ids.reduce((mask, i) => (pool.includes(i) ? mask : mask | (1 << i)), 0);
  if (index % 4 === 0) pins |= 1 << pool[next(pool.length)];
  const locker = index % 5 !== 0,
    protect = index % 7 !== 0;
  const valid = reference(s, pins, locker, protect, chosen);
  const prior = structuredClone(s);
  const task = O.search(book, pins, locker, protect, chosen);
  let item;
  do item = task.next();
  while (!item.done);
  const answer = item.value;
  assert.deepEqual(s, prior);
  if (!valid.size) {
    summary.rejected++;
    assert.equal(answer, null);
    continue;
  }
  assert(answer);
  valid.delete(ids.join("."));
  summary.legal += valid.size;
  if (answer.exact) {
    summary.exact++;
    assert.equal(answer.plans.length, valid.size);
  } else {
    summary.pruned++;
    assert(valid.size > 11);
    assert(answer.plans.length > 0 && answer.plans.length <= 11);
  }
  if (chosen.some((v) => v >= 0)) {
    assert.equal(answer.plans[0].details.length, chosen.filter((id) => id >= 0).length);
  }
  const used = new Set();
  const selected = next(answer.plans.length || 1);
  let fitting = null;
  for (const [i, row] of answer.plans.entries()) {
    const proposal = O.prepare(g, row);
    assert(proposal);
    const signature = proposal.equip.map((p) => all.indexOf(p)).join(".");
    assert(valid.has(signature));
    assert(!used.has(signature));
    used.add(signature);
    summary.offers++;
    if (i === selected) fitting = proposal;
  }
  if (fitting) {
    const ticket = T.apply(g, fitting);
    assert(ticket);
    summary.transfers++;
    summary.slots += fitting.changes.length;
    assert.equal(new Set(refs(s)).size, all.length);
    assert(all.every((p) => refs(s).includes(p)));
    if (index % 7 === 0) {
      const snap = F.load(JSON.stringify(s), s.time);
      assert.deepEqual(snap, s);
      summary.saved++;
    }
    assert(T.undo(g, ticket));
    assert.deepEqual(s, prior);
    assert(refs(s).every((p, i) => p === all[i]));
  }
}
for (const k of ["exact", "pruned", "transfers", "rejected", "saved"]) assert(summary[k] > 0);
console.log("PASS constrained fitting sweep", JSON.stringify(summary));
