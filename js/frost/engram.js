"use strict";
// A rubbing is a permanent record of an actual modifier, never a second
// item. The bag and kit store still own all the gear, stones and bindings.
const FrostEngram = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const limit = 999999999;
  const ok = (n, max = limit) => Number.isInteger(n) && n >= 0 && n <= max;
  const records = () => [0, 0, 0];
  const initial = () => ({
    version: 1,
    wax: 0,
    rescues: 0,
    retreats: 0,
    victories: records(),
    best: records(),
    lore: 0,
    etched: 0,
    prints: /** @type {Array<{id:number,rank:number,roll:number}|null>} */ (Array(A.table.length).fill(null)),
  });
  function valid(v) {
    if (
      !v ||
      v.version !== 1 ||
      ![v.wax, v.rescues, v.retreats, v.etched].every((n) => ok(n)) ||
      !ok(v.lore, 0x1ff)
    )
      return false;
    if (
      !Array.isArray(v.best) ||
      !Array.isArray(v.victories) ||
      v.best.length !== 3 ||
      v.victories.length !== 3
    )
      return false;
    for (let i = 0; i < 3; i++) {
      const n = v.victories[i],
        r = v.best[i];
      if (!ok(n) || !ok(r, 12) || !!r !== !!n || r > n || (r && i > 0 && !v.best[i - 1])) return false;
    }
    return (
      Array.isArray(v.prints) &&
      v.prints.length === A.table.length &&
      v.prints.every(
        (q, i) => q === null || (q && q.id === i && ok(q.rank, 5) && q.rank >= 1 && ok(q.roll, 100)),
      )
    );
  }
  const give = (v, n) => {
    if (ok(n)) v.wax = Math.min(limit, v.wax + n);
  };
  const mark = (q) => ({ id: q.id, rank: q.rank, roll: q.roll });
  const better = (a, b) =>
    !b ||
    A.quality(a) > A.quality(b) ||
    (A.quality(a) === A.quality(b) && (a.rank > b.rank || (a.rank === b.rank && a.roll > b.roll)));
  const known = (s) => s.delve.prints.filter(Boolean).length;
  // Requote at confirm time. Index alone cannot identify a bag item after
  // a move, dismantle or a full bag replacement.
  function source(g, at, index) {
    const s = g.s,
      item = s.bag[at];
    if (!g.town || !ok(at, 35) || !item || item.locked || item.kit || !ok(index, 3)) return null;
    const mod = item.imprint?.mods[index];
    if (!mod) return null;
    const current = s.delve.prints[mod.id];
    if (!better(mod, current)) return null;
    const token = JSON.stringify([at, index, item, current]);
    return { at, index, item, current, mod, token, income: g.salvageQuote(at).income, wax: 1 };
  }
  function record(g, q) {
    if (!q) return false;
    const p = source(g, q.at, q.index);
    if (!p || q.token !== p.token || q.item !== p.item || g.s.delve.wax < p.wax || !g.salvage(p.at))
      return false;
    g.s.delve.wax -= p.wax;
    g.s.delve.prints[p.mod.id] = mark(p.mod);
    return true;
  }
  function plan(g, slot, index, id) {
    const s = g.s,
      d = s.delve,
      item = s.equip[slot],
      q = d.prints[id];
    if (
      !g.town ||
      !ok(slot, A.slots.length - 1) ||
      !item ||
      item.locked ||
      !ok(id, A.table.length - 1) ||
      !q ||
      !ok(index, 3) ||
      d.etched >= limit
    )
      return null;
    if (!A.table[id].allowed.includes(slot)) return null;
    const profile = A.profile(item);
    const { mods } = profile;
    if (index > mods.length || index > item.tier || mods.some((n, i) => i !== index && n.id === id))
      return null;
    const old = mods[index];
    if (old?.id === id && !better(q, old)) return null;
    const next = { ...profile, forged: true, mods: mods.map(mark) };
    next.mods[index] = mark(q);
    const preview = { ...item, imprint: next };
    if (!A.validItem(preview)) return null;
    const cost = [0, 3 + q.rank * 2, q.rank, Math.max(0, q.rank - 3), 14 + q.rank * 9];
    const wax = 1 + q.rank;
    const token = JSON.stringify([item, slot, index, q]);
    const enough = d.wax >= wax && cost.every((n, i) => n <= s.stock[i]);
    return { item, slot, index, id, next, preview, old, mod: q, token, wax, cost, enough };
  }
  function etch(g, q) {
    if (!q) return false;
    const p = plan(g, q.slot, q.index, q.id);
    if (!p || q.item !== p.item || q.token !== p.token || !p.enough || !g.spend(p.cost)) return false;
    g.s.delve.wax -= p.wax;
    g.s.delve.etched++;
    p.item.imprint = p.next;
    g.combatStats = null;
    return true;
  }
  return { initial, valid, give, known, better, source, record, plan, etch };
})();
if (typeof module !== "undefined") module.exports = FrostEngram;
