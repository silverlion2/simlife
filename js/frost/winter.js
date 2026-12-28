"use strict";
// One outfitting manifest, two irreversible handovers and a repeatable
// convoy mission. No wall clock or saved battle snapshot is needed.
const FrostWinter = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const O = typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance;
  const W = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const title = "铁门之冬";
  const chapters = ["第一炉面包", "城上灯火", "三车入关"];
  const flag = ["收藏", "禾穗长旗", "赤焰长旗"];
  const max = 999999999;
  const int = (n, cap = max) => Number.isSafeInteger(n) && n >= 0 && n <= cap;
  const list = () => W.fronts.map(() => 0);
  const total = (a) => a.reduce((x, y) => x + y, 0);
  const entry = (s) => s.civic.winter;
  const count = (s) => (entry(s) ? total(entry(s).wins) : 0);
  const stage = (s) => (!entry(s) ? 0 : !entry(s).built ? 1 : count(s) ? 3 : 2);
  function owns(q, n) {
    return int(n, 2) && (!n || !!(q && (n === 1 ? total(q.wins) : total(q.full))));
  }
  function valid(s) {
    const c = s.civic,
      q = c.winter;
    if (q == null) return true;
    if (
      !c.open ||
      !c.edict?.last ||
      !int(c.day) ||
      !Array.isArray(s.bastion?.wins) ||
      typeof q !== "object" ||
      Object.keys(q).length !== 6 ||
      ![1, 6].includes(q.meal) ||
      !int(q.signed, c.day) ||
      q.signed < 1 ||
      !int(q.built, c.day) ||
      (q.built && q.built < q.signed) ||
      ![q.full, q.wins].every(
        (v) => Array.isArray(v) && v.length === W.fronts.length && v.every((n) => int(n))
      ) ||
      !owns(q, q.flag)
    )
      return false;
    // A bridge can subsequently be removed; the manifest must survive it.
    return q.wins.every((n, i) => n <= (q.built ? s.bastion.wins[i] : 0) && q.full[i] <= n);
  }
  const clone = (q) => q && { ...q, wins: q.wins.slice(), full: q.full.slice() };
  const stations = (s) => {
    const cells = s.civic.south?.tiles;
    const lanes = W.names.map((_, i) => B.battery(cells, i));
    const line = lanes.findIndex((d) => d.hp && d.power);
    return { lanes, line, wall: lanes.some((d) => d.hp), tower: lanes.some((d) => d.power) };
  };
  const wellFed = (r) => !!r && r.houses > 0 && !r.thirsty && !r.hungry;
  const can = (s, rank, lead) => !!entry(s)?.built && int(lead, 2) && W.available(s, rank);
  // seal keys are local to this page and this world. Re-clicking a
  // paid confirmation after a display event never takes another load.
  const seals = new WeakMap();
  /** @type {Array<Array<[string,number,number]>>} */
  const bills = [
    [["goods", 1, 2]],
    [["goods", 6, 2]],
    [
      ["stock", 0, 6],
      ["stock", 1, 3],
      ["goods", 5, 1],
      ["loot", 0, 2],
    ],
  ];
  const store = (s, kind) =>
    kind === "stock" ? s.stock : kind === "loot" ? s.company.loot : s.civic.goods;
  function inspect(s, meal = 1) {
    const c = s.civic,
      o = c.edict,
      r = o?.last;
    const st = stage(s),
      wage = O.muster(s),
      network = stations(s),
      fed = wellFed(r);
    const cargo =
      st >= 2
        ? []
        : bills[st === 1 ? 2 : Number(meal === 6)].map(([type, i, n]) => {
            const available = store(s, type)[i];
            return { type, i, n, available, missing: Math.max(0, n - available) };
          });
    const missing = cargo.find((x) => x.missing);
    const eligible = !!(st === 0 ? fed : st === 1 && network.wall && network.tower && wage >= 2);
    return { st, wage, network, fed, cargo, missing, eligible, ready: eligible && !missing };
  }
  function quote(g, meal) {
    const s = g.s;
    if (!g.town || g.result || ![1, 6].includes(meal)) return null;
    const details = inspect(s, meal);
    if (!details.ready) return null;
    const ticket = Object.freeze({});
    seals.set(ticket, { g, s, meal, st: details.st, day: s.civic.day, office: s.civic, prior: entry(s) });
    return ticket;
  }
  function deliver(g, ticket) {
    const q = seals.get(ticket),
      s = g.s,
      c = s.civic;
    if (
      !q ||
      q.g !== g ||
      q.s !== s ||
      !g.town ||
      g.result ||
      !c.open ||
      q.office !== c ||
      q.day !== c.day ||
      q.prior !== entry(s) ||
      q.st !== stage(s)
    )
      return false;
    seals.delete(ticket);
    const bill = inspect(s, q.meal);
    if (!bill.ready) return false;
    for (const { type, i, n } of bill.cargo) store(s, type)[i] -= n;
    c.winter =
      q.st === 0
        ? { signed: c.day, built: 0, meal: q.meal, flag: 0, wins: list(), full: list() }
        : { ...c.winter, built: c.day };
    return true;
  }
  function hoist(g, n) {
    const s = g.s,
      q = entry(s);
    if (!g.town || g.result || !q || q.flag === n || !owns(q, n)) return false;
    s.civic.winter = { ...q, flag: n };
    return true;
  }
  const paid = new WeakSet();
  function settle(g) {
    const s = g.s,
      w = g.siege,
      r = w?.relief,
      q = entry(s);
    if (
      !w?.settled ||
      !r ||
      paid.has(w) ||
      !q?.built ||
      !int(r.saved, 3) ||
      r.carts.length !== 3 ||
      r.carts.filter((c) => c.outcome === "arrived").length !== r.saved ||
      r.carts.some((c, i) => c.load !== i || c.lane !== (r.lead + i) % 3 || c.outcome === "moving") ||
      g.zone !== W.zone ||
      g.wave !== 3 ||
      g.result ||
      g.town ||
      w.broken > 1 ||
      !can(s, g.rank, r.lead) ||
      W.relief.pending(g) ||
      !g.h.hp
    )
      return null;
    paid.add(w);
    if (r.saved < 2) return null;
    const i = g.rank - 1,
      first = !q.wins[i],
      perfect = r.saved === 3,
      fresh = perfect && !q.full[i];
    const honor = !total(q.wins) ? 1 : !total(q.full) && perfect ? 2 : 0;
    q.wins[i] = Math.min(max, q.wins[i] + 1);
    if (perfect) q.full[i] = Math.min(max, q.full[i] + 1);
    // Only first clears earn trade seals. Replays use normal gate loot.
    const seals = Math.min(max - s.civic.seals, 2 * Number(first) + Number(fresh));
    s.civic.seals += seals;
    return { first, perfect, fresh, honor, seals };
  }
  return {
    title,
    chapters,
    flag,
    entry,
    stage,
    count,
    owns,
    valid,
    clone,
    inspect,
    can,
    quote,
    deliver,
    hoist,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostWinter;
