"use strict";
// One manifest for each trading partner. A sailing is priced exactly once.
// The city owns the warehouse and clock. No forecast can debit the player.
const FrostConvoy = (() => {
  const cap = 999999999;
  const ok = (v, n = cap) => Number.isSafeInteger(v) && v >= 0 && v <= n;
  const list = (a, n, test) => Array.isArray(a) && a.length === n && a.every(test);
  const quarter = 5;
  const routes = [
    {
      name: "榆木湾",
      nameplate: "鹿铃号",
      base: 58,
      description: "岛上风车转个不停。磨坊主愿为鱼和面包留出一座粮仓。",
      cost: [0, 3, 0, 0, 0, 0, 2, 0],
      cargo: [5, 0, 4, 0, 0, 0, 0, 0],
      hue: "#b9df9c",
    },
    {
      name: "铜烟岛",
      nameplate: "炼星号",
      base: 83,
      description: "铜匠们急需耐火陶罐。雨季涨潮，回程的驳船能多载几筐黏土。",
      cost: [0, 2, 0, 0, 0, 3, 0, 0],
      cargo: [0, 0, 0, 0, 7, 0, 3, 0],
      hue: "#fda877",
    },
    {
      name: "琥珀洲",
      nameplate: "红隼号",
      base: 114,
      description: "南风尽头的露天香市。装满布匹和釉陶，赶在帆船节开市前抵达。",
      cost: [0, 0, 0, 3, 0, 3, 0, 0],
      cargo: [0, 0, 5, 0, 0, 0, 0, 6],
      hue: "#ffd079",
    },
    {
      name: "白锚峡",
      nameplate: "凛风号",
      base: 128,
      description: "雪峡冰封前最后一班船。为守望人送去香料和衬衣，换取窖藏的粮食。",
      cost: [0, 0, 0, 2, 0, 0, 2, 2],
      cargo: [5, 0, 0, 0, 0, 6, 0, 0],
      hue: "#99dafa",
    },
  ];
  const modes = ["沿岸", "护航", "深海"];
  const winds = ["顺风", "涌浪", "暴潮"];
  const tracks = ["松影哨道", "沉铁矿道", "星语遗址", "月沉海峡"];
  const titles = ["初访", "熟客", "会商", "盟港"];
  const reserves = [4, 8, 16];
  const states = ["出港", "遇险", "返航", "待卸"];
  const initial = () => ({
    serial: 0,
    keep: 1,
    legs: /** @type {any[]} */ ([null, null, null, null]),
    orders: /** @type {any[]} */ ([null, null, null, null]),
    pressure: [0, 0, 0, 0],
    paid: [0, 0, 0, 0],
    saves: [0, 0, 0, 0],
    loss: [0, 0, 0, 0],
    best: [0, 0, 0, 0],
    gold: 0,
    seals: 0,
    history: /** @type {any[]} */ ([]),
  });
  const clone = (f) =>
    f
      ? {
          ...f,
          legs: f.legs.map((l) => l && { ...l }),
          orders: f.orders.map((o) => o && { ...o }),
          pressure: f.pressure.slice(),
          paid: f.paid.slice(),
          saves: f.saves.slice(),
          best: f.best.slice(),
          loss: f.loss.slice(),
          history: f.history.map((e) => ({ ...e })),
        }
      : null;
  const standing = (n) => Number(n >= 2) + Number(n >= 5) + Number(n >= 10);
  const empty = () => ({ slots: 0, load: 0, port: false, hall: false, ships: 0, working: false });
  function access(s, berths, work) {
    const b = s.civic.south,
      ships = b?.ships ?? 0;
    const port = berths > 0,
      hall = !!work?.stages.some((l) => l.t.k === 13 && l.open);
    const working = s.civic.open && s.buildings[0].level >= 2;
    return {
      working,
      port,
      hall,
      ships,
      slots: working ? 1 + Number(port) + Number(hall) + Number(ships > 0) : 0,
      load: working ? 1 + Number(port || hall) + Number(ships >= 3) : 0,
    };
  }
  function forecast(day, id) {
    const season = Math.floor(day / quarter) % 4;
    // Predictable schedules allow the quartermaster to wait for a tailwind.
    const wind = (Math.floor(day / 2) + id * 2 + season) % 3;
    const demand = id === season ? 28 : (season + 2) % 4 === id ? -9 : 5;
    return { wind, season, demand };
  }
  function terms(l) {
    const r = routes[l.port],
      { wind, season, demand } = forecast(l.day, l.port);
    const heavy = l.load === 3;
    const out = l.mode === 2 ? 0 : 3 + Number(l.mode === 0) + Number(wind === 2);
    const back = 1 + Number(wind > 0) + Number(l.port > 1) + Number(heavy);
    const guard = l.mode === 1 ? 5 + wind * 2 + l.load : 0;
    const rate =
      100 + demand + 5 * l.tier - 4 * l.pressure + [0, 41, 105][l.mode] + (l.mode === 1 ? wind * 7 : 0);
    const pay = Math.floor((r.base * l.load * rate) / 100);
    const seals = [0, 1, 2 + l.load][l.mode] + Number(l.tier === 3 && l.mode > 0);
    const cargo = r.cargo.map((n, i) => (n + (i === 4 && l.port === 1 && wind === 2 ? 2 : 0)) * l.load);
    const cost = r.cost.map((n) => n * l.load);
    return { wind, season, demand, rate, guard, pay, cargo, cost, seals, out, back, days: out + back };
  }
  // Departures are irreversible. Distress is a stable stop until the player
  // resolves it, and no background tick can auto-release a captured vessel.
  function phase(l, t = terms(l)) {
    if (l.elapsed < t.out) return 0;
    if (l.saved < 0 && (l.mode === 2 || l.guard < t.guard)) return 1;
    return l.elapsed < t.days ? 2 : 3;
  }
  function valid(c, level) {
    const f = c.convoy;
    if (f === null) return true;
    if (!f || !c.open || level < 2 || !ok(f.serial) || !ok(f.keep, 2) || !ok(f.gold) || !ok(f.seals))
      return false;
    if (
      !["paid", "saves", "best", "loss", "pressure"].every((key) =>
        list(f[key], 4, (v) => ok(v, key === "pressure" ? 9 : key === "best" ? 3 : f.serial)),
      )
    )
      return false;
    if (!list(f.orders, 4, (o) => o === null || (o && ok(o.load, 3) && o.load > 0 && ok(o.mode, 1))))
      return false;
    if (!Array.isArray(f.history) || f.history.length > 6 || !Array.isArray(f.legs) || f.legs.length !== 4)
      return false;
    const seen = new Set();
    let count = 0;
    for (let i = 0; i < 4; i++) {
      if (f.paid[i] < f.saves[i] || (f.saves[i] === 0 && f.best[i])) return false;
      count += f.paid[i] + f.loss[i];
      const l = f.legs[i];
      if (l === null) continue;
      if (
        !l ||
        !ok(l.id, f.serial) ||
        !l.id ||
        seen.has(l.id) ||
        l.port !== i ||
        !ok(l.load, 3) ||
        !l.load ||
        !ok(l.day, c.day) ||
        !ok(l.mode, 2) ||
        typeof l.repeat !== "boolean" ||
        (l.repeat && l.mode === 2) ||
        !ok(l.tier, 3) ||
        l.tier !== standing(f.paid[i]) ||
        !ok(l.pressure, 9) ||
        !Number.isInteger(l.saved) ||
        l.saved < -1 ||
        l.saved > 3
      )
        return false;
      const t = terms(l);
      if (!ok(l.guard, t.guard) || !ok(l.elapsed, t.days) || (l.elapsed > c.day - l.day && c.day !== cap))
        return false;
      const distress = l.mode === 2 || l.guard < t.guard;
      if (
        (l.saved >= 0 && (!distress || l.elapsed < t.out)) ||
        (l.saved < 0 && distress && l.elapsed > t.out)
      )
        return false;
      seen.add(l.id);
      count++;
    }
    if (count !== f.serial) return false;
    let prev = c.day;
    for (const h of f.history) {
      if (
        !h ||
        !ok(h.id, f.serial) ||
        !h.id ||
        seen.has(h.id) ||
        !ok(h.day, prev) ||
        !ok(h.port, 3) ||
        !ok(h.load, 3) ||
        !h.load ||
        !ok(h.mode, 2) ||
        !ok(h.gold, 4000) ||
        !ok(h.seals, 9) ||
        !ok(h.sold, 64) ||
        !Number.isInteger(h.saved) ||
        h.saved < -2 ||
        h.saved > 3
      )
        return false;
      seen.add(h.id);
      prev = h.day;
    }
    return true;
  }
  const active = (f) => f?.legs.filter(Boolean).length || 0;
  function proposal(c, pier, port, mode, load, repeat = false) {
    if (!ok(port, 3) || !ok(mode, 2) || !ok(load, 3) || !load) return null;
    const f = c.convoy ?? initial();
    const leg = {
      id: f.serial + 1,
      port,
      mode,
      load,
      day: c.day,
      pressure: f.pressure[port],
      tier: standing(f.paid[port]),
      repeat,
      guard: 0,
      saved: -1,
      elapsed: 0,
    };
    const t = terms(leg);
    const spare = repeat ? reserves[f.keep] : 0;
    const shortage = t.cost.map((n, i) => (n ? Math.max(0, n + spare - c.goods[i]) : 0));
    const code = !pier.working
      ? "closed"
      : f.legs[port]
        ? "busy"
        : f.serial >= cap
          ? "full"
          : active(f) >= pier.slots
            ? "berths"
            : load > pier.load
              ? "capacity"
              : repeat && mode === 2
                ? "manual"
                : shortage.some(Boolean)
                  ? "stock"
                  : "";
    const token = [leg.id, port, mode, load, leg.day, leg.pressure, leg.tier, spare].join("/");
    return { leg, t, spare, shortage, token, code, ready: !code };
  }
  function issue(c, q) {
    const f = (c.convoy ??= initial());
    for (let i = 0; i < 8; i++) c.goods[i] -= q.t.cost[i];
    f.legs[q.leg.port] = q.leg;
    f.serial = q.leg.id;
  }
  function sail(g, pier, q) {
    if (!g.town || !q?.leg) return false;
    const { port, mode, load } = q.leg;
    const fresh = proposal(g.s.civic, pier, port, mode, load);
    if (!fresh?.ready || fresh.token !== q.token) return false;
    issue(g.s.civic, fresh);
    return true;
  }
  function standingOrder(g, pier, port, mode, load) {
    if (!g.town || !ok(port, 3)) return false;
    const c = g.s.civic;
    if (mode === -1) {
      if (!c.convoy?.orders[port]) return false;
      c.convoy.orders[port] = null;
      return true;
    }
    if (!pier.working || !ok(mode, 1) || !ok(load, pier.load) || !load) return false;
    const f = (c.convoy ??= initial());
    if (f.orders[port]?.mode === mode && f.orders[port].load === load) return false;
    f.orders[port] = { mode, load };
    return true;
  }
  function reserve(g, n) {
    const f = g.s.civic.convoy;
    if (!g.town || !f || !ok(n, 2) || n === f.keep) return false;
    f.keep = n;
    return true;
  }
  function support(c, route, n) {
    const l = c.convoy?.legs[route];
    if (!l || l.mode !== 1 || !ok(n)) return 0;
    const t = terms(l);
    if (phase(l, t) !== 0) return 0;
    const issued = Math.min(n, t.guard - l.guard);
    l.guard += issued;
    return issued;
  }
  function receipt(c, l, room, loss = false) {
    const t = terms(l);
    const surplus = t.cargo.map((n, i) => Math.min(n, Math.max(0, c.goods[i] + n - room)));
    const sold = loss ? 0 : surplus.reduce((a, b) => a + b, 0);
    const cargo = t.cargo.map((n, i) => (loss ? 0 : n - surplus[i]));
    const gold = loss ? Math.floor(t.pay * 0.45) : t.pay + sold * 2 + Math.max(0, l.saved) * 17;
    return {
      gold: Math.min(gold, cap - c.bank),
      seals: loss ? 0 : Math.min(cap - c.seals, t.seals + Number(l.saved === 3)),
      sold,
      cargo,
    };
  }
  function credit(c, l, r, loss = false) {
    const f = c.convoy,
      i = l.port;
    for (let k = 0; k < 8; k++) c.goods[k] += r.cargo[k];
    c.bank += r.gold;
    c.seals += r.seals;
    f.gold = Math.min(cap, f.gold + r.gold);
    f.seals = Math.min(cap, f.seals + r.seals);
    if (loss) f.loss[i]++;
    else {
      f.paid[i]++;
      if (l.saved >= 0) {
        f.saves[i]++;
        f.best[i] = Math.max(f.best[i], l.saved);
      }
      f.pressure[i] = Math.min(9, f.pressure[i] + 3 + l.load * 2);
    }
    f.history.unshift({
      id: l.id,
      port: i,
      day: c.day,
      load: l.load,
      mode: l.mode,
      gold: r.gold,
      seals: r.seals,
      sold: r.sold,
      saved: loss ? -2 : l.saved,
    });
    if (f.history.length > 6) f.history.length = 6;
    f.legs[i] = null;
  }
  function liquidate(g, port, id, room, expected, loss = false) {
    const c = g.s.civic,
      l = c.convoy?.legs[port];
    if (!g.town || !ok(port, 3) || !l || l.id !== id || phase(l) !== (loss ? 1 : 3)) return false;
    const r = receipt(c, l, room, loss);
    if (!expected || r.gold !== expected.gold || r.seals !== expected.seals || r.sold !== expected.sold)
      return false;
    credit(c, l, r, loss);
    return true;
  }
  // Victory never issues currency here. The signed manifest must still
  // make its return voyage. Quitting a fight leaves the distress flag set.
  function release(c, port, id, saved) {
    const f = c.convoy,
      l = f?.legs[port];
    if (!ok(port, 3) || !l || l.id !== id || !ok(saved, 3) || phase(l) !== 1) return false;
    l.saved = saved;
    return true;
  }
  function tick(c, pier, room) {
    const f = c.convoy;
    if (!f) return;
    for (const i of [0, 1, 2, 3]) {
      f.pressure[i] = Math.max(0, f.pressure[i] - 1);
      const l = f.legs[i];
      if (!l) continue;
      const t = terms(l),
        st = phase(l, t);
      if (st === 1) continue;
      if (st !== 3) l.elapsed++;
      if (phase(l, t) === 3) {
        const r = receipt(c, l, room);
        if (!r.sold || l.repeat) credit(c, l, r);
      }
    }
    // Rotate first choice every day so that a busy berth cannot permanently
    // starve another trade partner. Repeating contracts always honor reserve.
    for (let k = 0; k < 4; k++) {
      const i = (c.day + k) % 4,
        o = f.orders[i];
      if (!o || f.legs[i]) continue;
      const q = proposal(c, pier, i, o.mode, o.load, true);
      if (q?.ready) issue(c, q);
    }
  }
  return {
    quarter,
    routes,
    modes,
    winds,
    states,
    titles,
    tracks,
    reserves,
    initial,
    clone,
    standing,
    empty,
    access,
    forecast,
    terms,
    phase,
    valid,
    active,
    proposal,
    sail,
    standingOrder,
    reserve,
    support,
    receipt,
    liquidate,
    release,
    tick,
  };
})();
if (typeof module !== "undefined") module.exports = FrostConvoy;
