"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
const M = require("../../js/frost/moot");
const F = require("../../js/frost/model");
const T = require("../../js/frost/transposition");

const lot = { zone: 2, rank: 4, flags: 3, seed: 5, hard: false };
const quote = (market) => M.wares({ moot: { market } });

test("a late compatible inscription stays in its own place, even when the first needs replacing", () => {
  const row = quote(lot)[1];
  assert.equal(row.gear.slot, 4);
  const before = row.gear.imprint.mods;
  assert.deepEqual(
    before.map((q) => A.table[q.id].allowed.includes(7)),
    [false, true, true, true]
  );
  const offer = T.apply(row, 7, lot);
  const after = offer.gear.imprint.mods;
  assert.notEqual(after[0].id, before[0].id);
  assert.deepEqual(after[0], { ...before[0], id: after[0].id });
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.equal(new Set(after.map((q) => q.id)).size, 4);
  assert.deepEqual([offer.marks, offer.cloth], [5, 3]);
  assert(F.validGear(offer.gear));
});

test("all source and destination pairs preserve rolls, quality and blank sockets at both prices", () => {
  const forms = A.names.map(() => new Set());
  const sources = [new Set(), new Set()];
  const kept = new Set(),
    replaced = new Set();
  const bounds = [0, 1, 0x80000000, 0xffffffff];
  const ranks = [1, 2, 9, 26, 58, 99999, 1e9];
  for (let zone = 0; zone < 3; zone++)
    for (let i = 0; i < 160; i++) {
      const seed = bounds[i] ?? Math.imul(0x9e3779b9, i) >>> 0;
      const market = { zone, rank: ranks[i % ranks.length], seed, hard: !!(i & 1), flags: (i >> 1) % 4 };
      for (const row of quote(market)) {
        const g = row.gear,
          before = g.imprint;
        sources[g.tier - 2].add(g.slot);
        for (let slot = 0; slot < A.slots.length; slot++) {
          const offered = T.apply(row, slot, market);
          const item = offered.gear,
            after = item.imprint;
          assert(F.validGear(item));
          assert.equal(item.slot, slot);
          if (slot === g.slot) {
            assert.deepEqual(offered, row);
            continue;
          }
          forms[slot].add(after.skin);
          assert.equal(offered.marks, row.marks + 1);
          assert.equal(offered.cloth, row.cloth + 1);
          assert.equal(item.name, A.sets[before.family].name + "·" + A.names[slot][after.skin]);
          assert.deepEqual(item, {
            ...g,
            slot,
            name: item.name,
            imprint: { ...before, skin: after.skin, mods: after.mods },
          });
          assert.equal(after.mods.length, before.mods.length);
          assert.equal(new Set(after.mods.map((q) => q.id)).size, before.mods.length);
          after.mods.forEach((q, j) => {
            const old = before.mods[j];
            assert.equal(q.rank, old.rank);
            assert.equal(q.roll, old.roll);
            assert(A.table[q.id].allowed.includes(slot));
            if (A.table[old.id].allowed.includes(slot)) {
              assert.equal(q.id, old.id);
              kept.add(q.id);
            } else {
              assert.notEqual(q.id, old.id);
              replaced.add(q.id);
            }
          });
        }
      }
    }
  for (const seen of sources) assert.equal(seen.size, A.slots.length);
  assert.deepEqual(
    forms.map((s) => s.size),
    A.names.map((list) => list.length)
  );
  assert.equal(kept.size, A.table.length);
  assert.equal(replaced.size, A.table.length);
});

test("neither preview order nor the player's equipment changes a quote; even an unchanged piece is detached", () => {
  const s = F.initial(0);
  s.moot.market = structuredClone(lot);
  const stamp = JSON.stringify(s);
  const rows = M.wares(s),
    copy = structuredClone(rows);
  const expected = rows.map((row) => A.slots.map((_, slot) => T.apply(row, slot, s.moot.market)));
  for (const row of rows)
    for (const slot of [row.gear.slot, (row.gear.slot + 1) % 12]) {
      const item = T.apply(row, slot, s.moot.market).gear;
      item.name = "修改预览";
      item.imprint.mods[0].rank = 9;
      item.imprint.mods.push({ id: 1, rank: 1, roll: 3 });
      item.imprint.stones.push(4);
    }
  assert.deepEqual(rows, copy);
  assert.equal(JSON.stringify(s), stamp);
  s.arsenal.serial = 601;
  s.equip[0] = A.styled(s.equip[0], 6, 7);
  s.bag.push(structuredClone(expected[0][9].gear));
  const restored = JSON.parse(JSON.stringify(s));
  const reopened = M.wares(restored);
  for (let slot = A.slots.length - 1; slot >= 0; slot--)
    for (let i = reopened.length - 1; i >= 0; i--)
      assert.deepEqual(T.apply(reopened[i], slot, restored.moot.market), expected[i][slot]);
});

test("a gap counts each physical piece once across equipped gear, pack and private chest", () => {
  const s = F.initial(0);
  const row = quote(lot)[0];
  const item = (slot) => T.apply(row, slot, lot).gear;
  s.equip[0] = item(0);
  s.equip[2] = item(2);
  s.bag.push(item(0), item(2), item(4), quote({ ...lot, zone: 0 })[0].gear);
  s.kits.chest.push(item(2), item(4), item(11));
  // The late sea set can be owned even though the three hunters don't offer it.
  const bench = { s: { arsenal: A.initial(), kills: 0 }, lootZone: 3, rank: 1 };
  s.kits.chest.push(A.decorate(bench, { ...A.blank(10), tier: 2, base: 24 }, true));
  const raw = JSON.stringify(s);
  const expected = [2, 0, 3, 0, 2, 0, 0, 0, 0, 0, 0, 1];
  assert.deepEqual(T.owned(s, 3), expected);
  assert.deepEqual(T.owned(s, 1), [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(T.owned(s, 4), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  assert.equal(JSON.stringify(s), raw);
  const loaded = F.load(raw, 0);
  assert(loaded);
  assert.deepEqual(T.owned(loaded, 3), expected);
  for (const family of [0, 2, 5, -1, "3", undefined, NaN])
    assert.deepEqual(T.owned(s, family), Array(12).fill(0));
  assert.deepEqual(T.owned(null, 3), Array(12).fill(0));
});

test("invalid slots, lots, fitted items, malformed inscriptions and previously moved quotes fail closed", () => {
  const row = quote(lot)[1];
  for (const bad of [undefined, null, 12, -1, NaN, Infinity, "0", 0.4, {}]) {
    assert.equal(T.apply(row, bad, lot), null);
    assert.equal(T.apply(bad, 0, lot), null);
    assert.equal(T.apply(row, 0, bad), null);
  }
  for (const patch of [
    { rank: 0 },
    { seed: -1 },
    { seed: 2 ** 32 },
    { flags: 4 },
    { hard: 0 },
    { zone: 1 },
    { zone: 3 },
  ])
    assert.equal(T.apply(row, 1, { ...lot, ...patch }), null);
  for (const mutate of [
    (r) => (r.marks = 0),
    (r) => r.cloth++,
    (r) => (r.gear = null),
    (r) => (r.gear.slot = 12),
    (r) => (r.gear.tier = 1),
    (r) => (r.gear.name = ""),
    (r) => (r.gear.base = -1),
    (r) => r.gear.plus++,
    (r) => (r.gear.locked = true),
    (r) => (r.gear.soul = 1),
    (r) => (r.gear.kit = 3),
    (r) => (r.gear.imprint = null),
    (r) => (r.gear.imprint.skin = 7),
    (r) => (r.gear.imprint.family = 0),
    (r) => (r.gear.imprint.holes = 0),
    (r) => r.gear.imprint.stones.push(1),
    (r) => (r.gear.imprint.forged = true),
    (r) => r.gear.imprint.rolls++,
    (r) => (r.gear.imprint.hallmark = 2),
    (r) => (r.gear.imprint.mods[1].id = r.gear.imprint.mods[0].id),
    (r) => (r.gear.imprint.mods[0].roll = 101),
    (r) => (r.gear.imprint.mods[0].rank = 6),
    (r) => (r.gear.imprint.mods[0] = null),
    (r) => delete r.gear.imprint.mods[0],
  ]) {
    const r = structuredClone(row);
    mutate(r);
    assert.equal(T.apply(r, 0, lot), null);
  }
  assert.equal(T.apply(T.apply(row, 7, lot), 8, lot), null);
});
