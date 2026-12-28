"use strict";
// This ledger lives only for the siege. Count actual points removed from
// the individual gates, never theoretical overkill or a parried shell.
const FrostWatchbill = (() => {
  const M = typeof module !== "undefined" ? require("./gatewatch") : FrostGatewatch;
  const sources = ["钳击", "炮击", "冲撞"];
  const account = () => ({
    losses: [0, 0, 0], lost: 0, saved: 0, healed: 0, low: 0, wave: 0,
  });
  function record(g, gate, cause, raw, before) {
    const bill = gate.account;
    if (!bill || !g.siege) return;
    const lost = before - gate.hp;
    bill.losses[cause] += lost;
    bill.lost += lost;
    bill.saved += Math.min(before, raw) - lost;
    const deficit = gate.max - gate.hp;
    if (deficit > bill.low) {
      bill.low = deficit;
      bill.wave = g.wave;
    }
  }
  function worst(s) {
    // Fraction of the fortification missing at its weakest moment.
    // An early breach matters even when the final gate later collapsed.
    const order = (a, b) =>
      b.account.low / b.max - a.account.low / a.max ||
      (a.fell ?? Number.MAX_VALUE) - (b.fell ?? Number.MAX_VALUE) ||
      b.account.lost - a.account.lost || a.id - b.id;
    return s.gates.filter((gate) => gate.account?.low).sort(order)[0] || null;
  }
  function advice(g, id) {
    if (!g.result || !g.siege || !Number.isInteger(id) || id < 0 || id > 2) return null;
    const gate = g.siege.gates[id], bill = gate.account;
    if (!bill?.lost) return null;
    const damage = Math.max(...bill.losses), cause = bill.losses.indexOf(damage);
    const base = { id, cause, damage, rank: g.rank };
    // The next day's roster may have changed while the fight was in
    // progress. Recheck it here, leaving this battle's accounting intact.
    const n = M.count(g.s);
    if (n) {
      const slots = [id * 2, id * 2 + 1].map((i) => M.post(g.s, i, n)).sort((a, b) => a.priority - b.priority);
      const crew = slots.filter((p) => p.active);
      // Timber stops a pack, crossbows focus the gunner, shutters blunt
      // a ram. Keep the stronger existing match in the highest post.
      const role = [1, 0, 2][cause];
      const fit = crew.find((p) => p.role === role);
      const reserve = slots.find((p) => p.role === role);
      const post = fit || (!crew.length && reserve) || crew.at(-1) || slots[0];
      return { ...base, post: post.id, role, promote: !post.active, change: post.role !== role };
    }
    // With no paid soldiers, offer an engine preview. This also works
    // on a pre-ordinance save without implying the player must enlist.
    const kind = [1, 2, 1][cause];
    return { ...base, post: -1, kind, change: gate.kind !== kind };
  }
  return { account, record, worst, advice, sources };
})();
if (typeof module !== "undefined") module.exports = FrostWatchbill;
