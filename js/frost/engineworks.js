"use strict";
// A work order draws its materials exactly once. South Quay owns the
// work shifts. The magazine remains in town even if a site is moved.
const FrostEngineWorks = (() => {
  const civic = () => (typeof module !== "undefined" ? require("./civic") : FrostCivic);
  const limit = 999999999,
    maxLots = 6,
    capacity = 12;
  const plans = [
    {
      name: "石弹",
      key: "Z",
      amount: 3,
      total: 2,
      wood: 3,
      iron: 2,
      gold: 3,
      supply: [[4, 1]],
      resin: 0,
      radius: 3.85,
      span: 1.35,
      desc: "中心重击，震断蓄力",
    },
    {
      name: "火油罐",
      key: "X",
      amount: 2,
      total: 3,
      wood: 0,
      iron: 1,
      gold: 5,
      supply: [[5, 2]],
      resin: 1,
      radius: 4.4,
      span: 5,
      desc: "铺开火海，持续灼烧 5 秒",
    },
    {
      name: "绳网弹",
      key: "N",
      amount: 2,
      total: 3,
      wood: 2,
      iron: 2,
      gold: 5,
      supply: [
        [2, 2],
        [3, 1],
      ],
      resin: 0,
      radius: 5.15,
      span: 4,
      desc: "困敌 4 秒，减速并暴露弱点",
    },
  ];
  for (const p of plans) {
    p.supply.forEach(Object.freeze);
    Object.freeze(p.supply);
    Object.freeze(p);
  }
  Object.freeze(plans);
  const empty = () => ({
    queue: /** @type {{kind:number,progress:number}[]} */ ([]),
    bins: [0, 0, 0],
    made: [0, 0, 0],
    used: [0, 0, 0],
  });
  const read = (c) => c.engine ?? empty();
  const clone = (q) => ({
    queue: q.queue.map((j) => ({ ...j })),
    bins: q.bins.slice(),
    made: q.made.slice(),
    used: q.used.slice(),
  });
  const int = (v, hi = limit) => Number.isSafeInteger(v) && v >= 0 && v <= hi;
  const record = (x, n) => !!x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === n;
  const count = (q, kind) => q.queue.filter((j) => j.kind === kind).length * plans[kind].amount;
  function valid(s) {
    const c = s.civic,
      q = c.engine;
    if (q === undefined) return true;
    if (
      !c.open ||
      !c.south ||
      s.buildings[0].level < 2 ||
      !record(q, 4) ||
      !Array.isArray(q.queue) ||
      q.queue.length > maxLots
    )
      return false;
    if (
      ![q.bins, q.made, q.used].every(
        (a) => Array.isArray(a) && a.length === 3 && Array.from(a).every((n) => int(n))
      )
    )
      return false;
    for (let i = 0; i < q.queue.length; i++) {
      const j = q.queue[i];
      if (!record(j, 2) || !int(j.kind, 2) || !int(j.progress, i ? 0 : plans[j.kind].total - 1))
        return false;
    }
    if (!c.day && (q.made.some(Boolean) || q.queue[0]?.progress)) return false;
    return plans.every(
      (p, i) =>
        q.made[i] % p.amount === 0 &&
        q.bins[i] + q.used[i] === q.made[i] &&
        q.bins[i] + count(q, i) <= capacity &&
        q.made[i] + count(q, i) <= limit
    );
  }
  // Each line names a real warehouse and an index. Prices are read from
  // the immutable plan both when quoting and when committing.
  function bill(s, kind) {
    const p = plans[kind],
      a = s.stock,
      b = s.civic.goods;
    const lines = [
      { source: a, index: 0, name: "木材", n: p.wood },
      { source: a, index: 1, name: "铁矿", n: p.iron },
      { source: a, index: 4, name: "金币", n: p.gold },
      ...p.supply.map(([index, n]) => ({ source: b, index, name: civic().goods[index], n })),
      { source: s.company.loot, index: 0, name: "松珀", n: p.resin },
    ];
    return lines.filter((l) => l.n);
  }
  function goods(s, kind) {
    return bill(s, kind).map(({ source, index, name, n }) => ({ name, n, held: source[index] }));
  }
  function reason(s, kind, remove = -1) {
    const c = s.civic,
      q = read(c);
    if (!int(kind, 2) || !c.open || !c.south || !valid(s)) return "先在南堤建成军械坊";
    if (remove !== -1) {
      const j = int(remove, maxLots - 1) && q.queue[remove];
      if (!j || j.kind !== kind) return "工单已变化";
      if (j.progress) return "已经开工";
      const full = bill(s, kind).find(
        (l) => !int(l.source[l.index] + l.n, l.source === c.goods ? civic().room(s) : limit)
      );
      return full ? full.name + "仓位不足，暂不能退料" : "";
    }
    if (!c.south.tiles.some((t) => t.k === 19)) return "请先建成军械坊";
    if (q.queue.length >= maxLots) return "最多同时排 6 批";
    const n = count(q, kind) + plans[kind].amount;
    if (q.bins[kind] + n > capacity || q.made[kind] + n > limit) return "该弹种预留仓位已满";
    return goods(s, kind)
      .filter((l) => l.held < l.n)
      .map((l) => "缺" + l.name + " " + (l.n - l.held))
      .join(" · ");
  }
  const tickets = new WeakMap();
  function stamp(g, kind) {
    const s = g.s,
      c = s.civic;
    return JSON.stringify([c.day, c.south.revision, c.engine, goods(s, kind)]);
  }
  function quote(g, kind, remove = -1) {
    if (!g.town || g.result || reason(g.s, kind, remove)) return null;
    const token = Object.freeze({ kind, remove });
    tickets.set(token, { g, s: g.s, book: g.s.civic.engine, stamp: stamp(g, kind) });
    return token;
  }
  function commit(g, token) {
    const old = tickets.get(token);
    if (!old) return false;
    tickets.delete(token);
    const { kind, remove } = token,
      s = g.s,
      c = s.civic;
    if (
      !g.town ||
      g.result ||
      g !== old.g ||
      s !== old.s ||
      old.book !== c.engine ||
      reason(s, kind, remove) ||
      stamp(g, kind) !== old.stamp
    )
      return false;
    const q = clone(read(c));
    if (remove === -1) q.queue.push({ kind, progress: 0 });
    else q.queue.splice(remove, 1);
    for (const line of bill(s, kind)) line.source[line.index] += line.n * (remove === -1 ? -1 : 1);
    c.engine = q;
    return true;
  }
  function shift(c, work) {
    const q = c.engine;
    if (!q?.queue.length) return;
    const shops = work.stages
      .filter((l) => l.t.k === 19 && l.open)
      .sort((a, b) => b.t.priority - a.t.priority || a.walk.length - b.walk.length || a.at - b.at);
    for (const l of shops) {
      let hours = l.t.l;
      while (hours && q.queue.length) {
        const j = q.queue[0],
          p = plans[j.kind],
          n = Math.min(hours, p.total - j.progress);
        // The render ledger belongs to this projected shift, never a live job.
        l.workshop ??= { kind: j.kind, progress: j.progress, total: p.total };
        hours -= n;
        j.progress += n;
        if (j.progress === p.total) {
          q.queue.shift();
          q.bins[j.kind] += p.amount;
          q.made[j.kind] += p.amount;
          l.made.push(p.name + " +" + p.amount);
        } else l.made.push(p.name + " " + j.progress + "/" + p.total + " 工");
      }
    }
  }
  function take(c, kind) {
    const q = c.engine;
    if (!int(kind, 2) || !q?.bins[kind]) return false;
    q.bins[kind]--;
    q.used[kind]++;
    return true;
  }
  return {
    maxLots,
    capacity,
    plans,
    read,
    clone,
    valid,
    count,
    bill: goods,
    reason,
    quote,
    commit,
    shift,
    take,
  };
})();
if (typeof module !== "undefined") module.exports = FrostEngineWorks;
