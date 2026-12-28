"use strict";
// The winter folio is optional inside a gate receipt. The lane is
// determined by the lead and wave, the missing loads never spawned.
const FrostWinterLog = (() => {
  const relief = () => (typeof module !== "undefined" ? require("./relief") : FrostRelief);
  const rows = ["路上", "入关", "车毁", "闸破"];
  const int = (n, cap = 999999999) => Number.isSafeInteger(n) && n >= 0 && n <= cap;
  function receipt(g) {
    const r = g.siege.relief;
    return [
      r.lead,
      g.convoyPrize?.seals || 0,
      r.carts.map((c) => [
        c.outcome === "moving" ? 0 : c.outcome === "arrived" ? 1 : c.reason === "闸门失守" ? 3 : 2,
        c.hp,
        c.max,
        c.mended,
        c.guarded,
        c.orders,
        c.shoved,
        ...c.lost,
        Math.round(10 * c.received),
        Math.min(1000, Math.round((1000 * c.moved) / (c.goal - relief().start))),
      ]),
    ];
  }
  function valid(w, win) {
    const v = w.winter;
    if (!Array.isArray(v) || v.length !== 3 || !int(v[0], 2) || !int(v[1], 3)) return false;
    const [lead, seals, carts] = v,
      { rules } = relief();
    if (!Array.isArray(carts) || !carts.length || carts.length > 3 || (win && carts.length !== 3))
      return false;
    const rewards = [rules.signal, 3 * rules.repair, rules.boost];
    let saved = 0;
    for (let i = 0; i < carts.length; i++) {
      const a = carts[i];
      if (!Array.isArray(a) || a.length !== 12 || !a.every((n) => int(n))) return false;
      const [end, hp, max, mended, guarded, orders, shoved, claw, bolt, ram, gain, travel] = a;
      if (
        end >= rows.length ||
        !max ||
        max > 99999 ||
        hp > max ||
        mended > rules.maxMend ||
        hp !== max + mended - claw - bolt - ram ||
        travel > 1000 ||
        (!end && (win || i !== carts.length - 1)) ||
        (end === 2) !== !hp ||
        (end === 3 && w.gates[(lead + i) % 3][2]) ||
        (end === 1 && travel !== 1000) ||
        (gain && end !== 1) ||
        gain > rewards[i] * 10 ||
        (!orders && shoved) ||
        guarded > max + mended
      )
        return false;
      if (end === 1) saved++;
    }
    return !seals || (win && saved >= 2 && (saved === 3 || seals === 2));
  }
  function read(w) {
    if (!w?.winter) return null;
    const [lead, seals, carts] = w.winter;
    return {
      lead,
      seals,
      saved: carts.filter((a) => a[0] === 1).length,
      carts: carts.map((a, i) => ({
        lane: (lead + i) % 3,
        status: a[0],
        end: rows[a[0]],
        hp: a[1],
        max: a[2],
        mended: a[3],
        guarded: a[4],
        orders: a[5],
        shoved: a[6],
        wounds: a.slice(7, 10),
        received: a[10] / 10,
        travel: a[11] / 10,
      })),
    };
  }
  return { receipt, valid, read };
})();
if (typeof module !== "undefined") module.exports = FrostWinterLog;
