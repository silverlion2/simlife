"use strict";
// Sign through the existing city desks. Repricing either operation
// requires a replacement preview after a day, stock or plan change.
const FrostSallyCharter = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const O = typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance;
  const W = typeof module !== "undefined" ? require("./wardplan") : FrostWardplan;
  const seals = new WeakMap();
  function permit(g, record, actions) {
    const token = Object.freeze({});
    seals.set(token, { ...actions, g, s: g.s });
    return { ...record, token };
  }
  function review(g, swap = false) {
    const s = g.s,
      c = s.civic;
    if (!g.town || g.result || !c.open) return null;
    const route = F.route(s);
    if (swap) {
      // Only offer the original two-building trade. The existing
      // planning office owns all other custom layouts.
      if (
        s.buildings.length !== 3 ||
        !s.buildings.some((b) => b.site === 3 && b.type === 1) ||
        !s.buildings.some((b) => b.site === 4 && b.type === 2)
      )
        return null;
      const draft = W.start(g);
      if (!draft || W.edit(g, draft, "swap", 3, 4)) return null;
      const q = W.quote(g, draft);
      if (!q?.afford || q.cost.some(Boolean)) return null;
      const original = C.outlook(s, route).result;
      const future = C.outlook(q.copy, route).result;
      if (!original?.ledger || !future?.ledger) return null;
      const a = original.ledger.out,
        b = future.ledger.out;
      if (b.thirsty + b.hungry >= a.thirsty + a.hungry) return null;
      return permit(g, { swap: true, before: a, after: b }, { draft, q });
    }
    const policy = O.policy(s);
    const change = { ...policy, watch: Math.max(2, policy.watch), joint: 1 };
    const proposal = C.edictQuote(g, change);
    if (!proposal) return null;
    const first = proposal.next;
    const second = C.outlook(signed(s, change), route, 2 * C.pace - c.tick).next.civic.edict?.last;
    if (!first || !second) return null;
    return permit(
      g,
      { swap: false, change, changed: proposal.changed, first, second, policy },
      { draft: null, q: proposal.ticket }
    );
  }
  function signed(s, change) {
    const c = { ...s.civic, edict: O.clone(s.civic.edict) };
    O.sign(c, change);
    return { ...s, civic: c };
  }
  function apply(g, token) {
    const entry = seals.get(token);
    if (!entry || g !== entry.g || entry.s !== g.s || !g.town || g.result) return false;
    seals.delete(token);
    return entry.draft ? W.commit(g, entry.draft, entry.q) : C.edictApply(g, entry.q);
  }
  function cause(e) {
    if (e.duty >= 2) return "";
    if (e.hands < 2) return "劳力不足。先扩建民居，或腾出岗位。";
    if (!e.gross && !e.grant) return "两岸都没有可用税收。南堤要有通桥的城门和供水、配餐齐全的民居。";
    if (!e.reserve) return "仓库缺粮。增建渔栈，或接通谷田与面包窑。";
    if (!e.stitched && e.trained < 2) return "缺少训练用布。可从城政厅买入，或建裁缝铺。";
    return "每天只训练一名新卫。";
  }
  return { review, apply, cause };
})();
if (typeof module !== "undefined") module.exports = FrostSallyCharter;
