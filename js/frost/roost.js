"use strict";
// The side-scrolling flight shares sailcloth with the idle expedition,
// never the squad clock or its unfinished fifth battle. Receipts belong
// to the live instance only. Leaving or importing cannot resume a bill.
const FrostRoost = (() => {
  const Fly = typeof module !== "undefined" ? require("./airmail") : FrostAirmail;
  const P = typeof module !== "undefined" ? require("./pennants") : FrostPennants;
  const names = ["松影河谷", "焰铜矿桥", "月沉海门"];
  const birds = ["靛巡", "栗风", "烬钢", "雪汐"];
  const limit = 1e9;
  const row = () => Array(6).fill(0);
  const initial = () => ({ version: 1, style: 0, perch: true, stars: row(), score: row(), wins: row() });
  const id = (z, hard) => z + (hard ? 3 : 0);
  const nat = (n, top = limit) => Number.isSafeInteger(n) && n >= 0 && n <= top;
  const owns = (r, i) => nat(i, 3) && (i === 0 || r.wins[i - 1] > 0);
  const available = (r, z, hard = false) =>
    nat(z, 2) && typeof hard === "boolean" && (hard ? r.wins[z] > 0 : !z || r.wins[z - 1] > 0);
  function valid(s) {
    const r = s?.roost;
    if (!r || Object.keys(r).length !== 6 || r.version !== 1 || typeof r.perch !== "boolean") return false;
    for (const a of [r.stars, r.score, r.wins]) if (!Array.isArray(a) || a.length !== 6) return false;
    for (let i = 0; i < 6; i++) {
      const w = r.wins[i],
        grade = r.stars[i],
        score = r.score[i];
      if (
        !nat(w) ||
        !nat(grade, 3) ||
        !nat(score) ||
        !!grade !== !!w ||
        !!score !== !!w ||
        (w && !available(r, i % 3, i >= 3))
      )
        return false;
    }
    return owns(r, r.style);
  }
  function dress(s, i, show = s.roost.perch) {
    const r = s.roost;
    if (!owns(r, i) || typeof show !== "boolean") return false;
    r.style = i;
    r.perch = show;
    return true;
  }
  const landing = new WeakMap();
  function launch(g, zone, hard = false) {
    if (!g.town || g.result || !available(g.s.roost, zone, hard)) return null;
    const a = Fly.create(zone, hard);
    if (!a) return null;
    landing.set(a, { s: g.s, zone, hard });
    return a;
  }
  const payout = (hard, stars) => (stars > 0 ? 1 + Number(hard) + Number(stars === 3) : 0);
  function settle(g, a) {
    const pass = landing.get(a);
    if (
      !pass ||
      g.s !== pass.s ||
      !g.town ||
      g.result ||
      a.zone !== pass.zone ||
      a.hard !== pass.hard ||
      !available(g.s.roost, a.zone, a.hard) ||
      (a.end !== "win" && a.end !== "lost")
    )
      return null;
    const { zone: z, hard } = pass;
    const r = g.s.roost,
      i = id(z, hard),
      prior = r.score[i],
      rank = r.stars[i],
      win = a.end === "win";
    if (
      win &&
      (!(a.hp > 0) ||
        a.rings < a.required ||
        a.progress < 1 ||
        !nat(a.stars, 3) ||
        !a.stars ||
        !nat(a.score, limit) ||
        !a.score)
    )
      return null;
    landing.delete(a);
    const first = win && !r.wins[i];
    const wanted = win ? payout(hard, a.stars) : 0;
    const cloth = Math.min(P.capacity - g.s.pennants.cloth, wanted);
    if (win) {
      g.s.pennants.cloth += cloth;
      r.score[i] = Math.max(prior, a.score);
      r.stars[i] = Math.max(rank, a.stars);
      r.wins[i] = Math.min(limit, r.wins[i] + 1);
    }
    return {
      first,
      cloth,
      wanted,
      prior,
      rank,
      record: win && a.score > prior,
      style: first && !hard ? z + 1 : 0,
    };
  }
  return { initial, id, available, owns, valid, launch, payout, settle, dress, names, birds };
})();
if (typeof module !== "undefined") module.exports = FrostRoost;
