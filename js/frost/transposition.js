"use strict";
// A hunter's quote has no serial and no owner. Its new form and inscriptions
// must survive a reload, a change of outfit or a different order of previews.
const FrostTransposition = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const natural = (n, limit) => Number.isInteger(n) && n >= 0 && n <= limit;
  const slotOK = (slot) => natural(slot, A.slots.length - 1);
  const fields = (obj, keys) =>
    !!obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((key) => Object.hasOwn(obj, key));
  const blank = A.blank(0);
  const gearKeys = [...Object.keys(blank), "imprint"];
  const imprintKeys = Object.keys(A.profile(blank));

  // Only the three original, unworked offers go through here. Kit tags,
  // soul bonds, alterations and fitted parts must never move between slots.
  function fresh(row, lot) {
    const g = row?.gear,
      m = g?.imprint;
    return (
      fields(lot, ["zone", "rank", "hard", "flags", "seed"]) &&
      natural(lot.seed, 0xffffffff) &&
      natural(lot.zone, 2) &&
      natural(lot.rank, 1e9) &&
      lot.rank > 0 &&
      natural(lot.flags, 3) &&
      typeof lot.hard === "boolean" &&
      fields(row, ["gear", "marks", "cloth"]) &&
      fields(g, gearKeys) &&
      fields(m, imprintKeys) &&
      (g.tier === 2 || (g.tier === 3 && lot.flags >= 3 - Number(lot.hard))) &&
      row.marks === 2 * (g.tier - 1) &&
      row.cloth === g.tier - 1 &&
      g.plus === 0 &&
      natural(g.base, 100000) &&
      g.base > 0 &&
      natural(g.attr, 3) &&
      m.family === lot.zone + 1 &&
      g.bonus === g.tier * m.family &&
      A.validItem(g) &&
      g.name === A.sets[m.family]?.name + "·" + A.names[g.slot][m.skin] &&
      !m.forged &&
      m.rolls === 0 &&
      m.polish === 0 &&
      !m.stones.length &&
      m.holes > 0 &&
      m.holes <= g.tier &&
      m.mods.length >= g.tier &&
      [...m.mods].every((q) => fields(q, ["id", "rank", "roll"]))
    );
  }

  function picker(lot, origin, target) {
    let state = lot.seed;
    for (const n of [lot.zone, lot.rank, Number(lot.hard), lot.flags, origin, target])
      state = Math.imul(state ^ n, 16777619);
    return (limit) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor((state / 4294967296) * limit);
    };
  }

  function apply(row, slot, lot) {
    if (!slotOK(slot) || !fresh(row, lot)) return null;
    const g = row.gear,
      m = g.imprint;
    const pick = picker(lot, g.slot, slot);
    const extra = Number(slot !== g.slot);
    const skin = extra ? pick(A.names[slot].length) : m.skin;
    // Reserve every compatible type up front. An early replacement cannot
    // steal the place of a later inscription. Keep rolls in their own rows.
    const allowed = (q) => A.table[q.id].allowed.includes(slot);
    const keep = new Set(m.mods.filter(allowed).map((q) => q.id));
    const pool = A.table.filter((q) => q.allowed.includes(slot) && !keep.has(q.id));
    if (pool.length < m.mods.length - keep.size) return null;
    const mods = m.mods.map((q) => ({
      ...q,
      id: keep.has(q.id) ? q.id : pool.splice(pick(pool.length), 1)[0].id,
    }));
    const name = A.sets[m.family]?.name + "·" + A.names[slot][skin];
    const gear = { ...g, slot, name, imprint: { ...m, skin, mods, stones: [] } };
    return { gear, marks: row.marks + extra, cloth: row.cloth + extra };
  }

  function owned(s, family) {
    const counts = A.slots.map(() => 0);
    if (!natural(family, A.sets.length - 1) || family === 0) return counts;
    for (const items of [s?.equip, s?.bag, s?.kits?.chest]) {
      if (!Array.isArray(items)) continue;
      for (const g of items) if (g?.imprint?.family === family && slotOK(g.slot)) counts[g.slot]++;
    }
    return counts;
  }
  return { apply, owned };
})();
if (typeof module !== "undefined") module.exports = FrostTransposition;
