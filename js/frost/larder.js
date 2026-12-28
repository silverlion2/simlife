"use strict";
// Stored provisions are removed from trade and common consumption. Individual
// warehouses, not a hidden second city, own all food and dispatch budgets.
const FrostLarder = (() => {
  const C = () => (typeof module !== "undefined" ? require("./civic") : FrostCivic);
  const B = () => (typeof module !== "undefined" ? require("./borough") : FrostBorough);
  const { min, max, ceil } = Math;
  const type = 20;
  const names = ["面包", "腌鱼", "麦酒"],
    keys = ["loaves", "brine", "ale"],
    kinds = [1, 6, 8];
  const plans = ["封存", "周济", "常平"],
    focuses = ["全城", "邻里", "老城", "闸卫"];
  const days = [1, 3, 7],
    logkeys = ["aidOld", "aidHome", "aidWatch", "aidAle", "received"];
  const roles = ["老城", "邻里", "闸卫", "酒席", "入仓"];
  const int = (n, hi) => Number.isSafeInteger(n) && n >= 0 && n <= hi;
  const val = (t, k) => t[k] ?? 0;
  const amount = (t, i) => val(t, keys[i]);
  const food = (t) => amount(t, 0) + amount(t, 1);
  const total = (t) => food(t) + amount(t, 2);
  const cap = (t) => 6 + t.l * 6;
  const slots = (t) => t.l * 3;
  const pace = (t) => t.l * 2;
  const period = (t) => days[t.keep ?? 0];
  const stats = (t) => logkeys.map((k) => val(t, k));
  const special = [...keys, ...logkeys, "plan", "dest", "keep"];
  function valid(t) {
    if (t.k !== type) return special.every((key) => !(key in t));
    const allow = (key, n) => !(key in t) || int(t[key], n);
    return (
      allow("loaves", cap(t)) &&
      allow("brine", cap(t)) &&
      food(t) <= cap(t) &&
      allow("ale", slots(t)) &&
      allow("plan", 2) &&
      allow("dest", 3) &&
      allow("keep", 2) &&
      logkeys.every((k) => allow(k, pace(t))) &&
      stats(t).reduce((n, a) => n + a, 0) <= pace(t) &&
      val(t, "aidAle") <= 1 &&
      (!t.received || !stats(t).slice(0, 4).some(Boolean))
    );
  }
  // Loading takes place after distribution and the clerk cannot both
  // receive and issue on one shift. Only signed cities ever own beer.
  function history(c) {
    if (!c.south) return true;
    let served = 0,
      barrels = 0,
      army = 0;
    for (const t of c.south.tiles) {
      if (t.k !== type) continue;
      if (!c.day && stats(t).some(Boolean)) return false;
      served += val(t, "aidAle");
      army += val(t, "aidWatch");
      barrels += amount(t, 2);
    }
    const r = c.edict?.last;
    if (!r) return !served && !barrels && !army;
    return served <= r.served && army <= r.wage && barrels + (c.edict.casks ?? 0) >= 0;
  }
  function hours(s, at) {
    const c = s.civic;
    if (!c.open || !c.south || !B().land(at)) return null;
    const t = c.south.tiles.find((q) => q.at === at);
    if (t?.k !== type) return null;
    return B().crew(B().network(c.south.tiles), C().roster(s).free).by.get(at);
  }
  const balance = (c, i) => (i === 2 ? (c.edict?.brew ?? 0) : c.goods[kinds[i]]);
  const free = (t, i) => (i === 2 ? slots(t) - amount(t, i) : cap(t) - food(t));
  function reason(s, l, i, n) {
    if (l?.t.k !== type || !int(i, 2) || ![1, -1, 5, -5].includes(n)) return "调拨单不完整";
    if (!l.open) return l.need.join(" · ") || "仓门已闭";
    const c = s.civic,
      t = l.t;
    if (i === 2 && !c.edict?.last) return "签发治城令并结算一夜";
    if (n > 0) {
      if (n > free(t, i)) return "本仓没有足够空位";
      if (balance(c, i) < n) return "公库库存不足";
    } else {
      if (amount(t, i) < -n) return "储备不足";
      if (balance(c, i) - n > (i === 2 ? 12 : C().room(s))) return "公库仓位不足";
    }
    return "";
  }
  const bids = new WeakMap();
  const seal = (c, l) =>
    JSON.stringify([c.south.revision, c.day, l.t, l.open, l.team, c.goods[1], c.goods[6], c.edict?.brew]);
  // Issue a page of independent, one-use orders from one shift. A single
  // successful signature invalidates all of its siblings.
  function issue(g, at) {
    const s = g.s,
      c = s.civic,
      l = hours(s, at);
    if (!g.town || g.result || !l || !valid(l.t)) return null;
    const stamp = seal(c, l);
    function prepare(action, value, n = 0) {
      if (!l) return null;
      if (action === "transfer") {
        if (reason(s, l, value, n)) return null;
      } else if (action === "policy") {
        if (!value || n !== 0 || !int(value.plan, 2) || !int(value.dest, 3) || !int(value.keep, 2))
          return null;
        value = Object.freeze({ plan: value.plan, dest: value.dest, keep: value.keep });
        if (Object.keys(value).every((k) => value[k] === val(l.t, k))) return null;
      } else if (
        !["plan", "dest", "keep"].includes(action) ||
        n !== 0 ||
        !int(value, action === "dest" ? 3 : 2) ||
        value === val(l.t, action)
      )
        return null;
      const token = Object.freeze({ at, action, value, n });
      bids.set(token, { g, s, spot: l.t, stamp });
      return token;
    }
    return { l, prepare };
  }
  function quote(g, at, action, value, n = 0) {
    return issue(g, at)?.prepare(action, value, n) ?? null;
  }
  function sign(g, token) {
    const q = bids.get(token);
    if (!q) return false;
    bids.delete(token);
    if (g !== q.g || g.s !== q.s || !g.town || g.result) return false;
    const { at, action, value, n } = token,
      s = g.s,
      c = s.civic,
      l = hours(s, at);
    if (!l || l.t !== q.spot || q.stamp !== seal(c, l)) return false;
    const t = l.t;
    if (action === "transfer") {
      if (reason(s, l, value, n)) return false;
      if (value === 2) {
        c.edict.brew -= n;
        const shift = c.edict.brew - c.edict.last.brew;
        // Never rewrite last night's immutable brewery receipt.
        if (shift) c.edict.casks = shift;
        else delete c.edict.casks;
      } else c.goods[kinds[value]] -= n;
      t[keys[value]] = amount(t, value) + n;
    } else if (action === "policy") Object.assign(t, value);
    else t[action] = value;
    c.south.revision = (c.south.revision + 1) % 999999999;
    return true;
  }
  // Reserve a single crew for all the legs of this day. A household
  // served on a relief route cannot also claim the ordinary market meal.
  const assists = (l, side) => !l.t.dest || l.t.dest === side;
  function begin(work) {
    const rows = work.stages.filter((l) => l.t.k === type);
    for (const l of rows) l.granary = { runs: [], left: l.open && l.t.plan ? pace(l.t) : 0 };
    return rows.sort((a, b) => b.t.priority - a.t.priority || a.walk.length - b.walk.length || a.at - b.at);
  }
  function entry(l, i, n, way, to = B().gate, route = /** @type {number[]|null} */ (null)) {
    const w = l.granary;
    w.left -= n;
    const path = route || (way === "load" ? l.walk.slice() : l.walk.slice().reverse());
    const prior = w.runs.find((q) => q.kind === kinds[i] && q.to === to && q.way === way);
    if (prior) prior.amount += n;
    else w.runs.push({ at: l.at, to, kind: kinds[i], amount: n, way, path });
    l.t[keys[i]] = amount(l.t, i) + (way === "load" ? n : -n);
  }
  function pour(rows, receipt) {
    if (!receipt || receipt.tap !== 2 || receipt.served) return;
    for (const l of rows) {
      if (!l.granary.left || !assists(l, 2) || !l.t.ale) continue;
      entry(l, 2, 1, "tap");
      receipt.served = 1;
      return;
    }
  }
  const menu = (c) => (c.edict?.menu === 2 ? c.day % 2 : (c.edict?.menu ?? 0));
  function release(c, rows, required, side) {
    let need = ceil(required) - c.goods[1] - c.goods[6];
    if (need <= 0) return;
    const first = menu(c);
    for (const l of rows) {
      if (!assists(l, side)) continue;
      for (const i of [first, 1 - first]) {
        const credit = min(need, l.granary.left, amount(l.t, i));
        if (!credit) continue;
        entry(l, i, credit, side === 2 ? "old" : "watch");
        c.goods[kinds[i]] += credit;
        need -= credit;
        if (!need) return;
      }
    }
  }
  function troops(c, rows, r, income) {
    if (!rows.length || !r?.hands || !income) return;
    const trained = r.trained + Number(c.goods[3] > 0);
    release(c, rows, min(income, ceil(min(r.hands, trained) / 2)), 3);
  }
  // A cut portion has already left stock. A neighbour can walk to an
  // open serving counter without reserving another cart or issuing a box.
  function counter(rows, home) {
    return rows.some(l=>l.open&&l.t.plan&&assists(l,1)&&l.visits.some(v=>v.at===home.at));
  }
  function assist(c, rows, home, preferred = menu(c)) {
    let selected = /** @type {{l:any,route:number[]}|null} */ (null),
      cost = Infinity;
    for (const l of rows) {
      if (!l.granary.left || !food(l.t) || !assists(l, 1)) continue;
      const v = l.visits.find((q) => q.at === home.at);
      if (!v || v.cost >= cost) continue;
      selected = { l, route: v.route };
      cost = v.cost;
    }
    if (!selected) return false;
    const { l, route } = selected;
    const i = amount(l.t, preferred) ? preferred : 1 - preferred;
    entry(l, i, 1, "home", home.at, route);
    home.from[type] = l;
    home.meal = kinds[i];
    if (!l.targets.includes(home.at)) l.targets.push(home.at);
    return true;
  }
  function rations(team, c) {
    const meals = team.housing.reduce((n, b) => n + ceil(b.level / 2), 0);
    return meals * [0.5, 1, 2][c.edict?.ration ?? 1];
  }
  function close(c, rows, team, r, homes) {
    const portions=homes*(c.edict?.quay?[.5,1,2][c.edict.ration]:1);
    const base = ceil(rations(team, c)) + ceil(team.watch / 2) + ceil(portions);
    for (const l of rows) {
      const t = l.t,
        w = l.granary;
      const floor = max(2, base) * period(t);
      // Only a day with no outgoing cargo can refill. The reserve
      // target protects future meals before any surplus is diverted.
      if (t.plan === 2 && !w.runs.length && w.left) {
        if (c.edict?.brew > 2 && amount(t, 2) < slots(t)) {
          entry(l, 2, 1, "load");
          c.edict.brew--;
          r.brew = c.edict.brew;
        }
        while (w.left && food(t) < cap(t) && c.goods[1] + c.goods[6] > floor) {
          const i = c.goods[1] >= c.goods[6] ? 0 : 1;
          entry(l, i, 1, "load");
          c.goods[kinds[i]]--;
        }
      }
      const log = logkeys.map(() => 0),
        route = ["old", "home", "watch", "tap", "load"];
      for (const q of w.runs) {
        const i = route.indexOf(q.way);
        log[i] += q.amount;
        l.made.push(roles[i] + " " + names[kinds.indexOf(q.kind)] + " ×" + q.amount);
      }
      logkeys.forEach((key, i) => {
        if (log[i]) t[key] = log[i];
        else delete t[key];
      });
    }
  }
  return {
    type,
    names,
    keys,
    kinds,
    plans,
    focuses,
    days,
    roles,
    food,
    amount,
    total,
    cap,
    slots,
    pace,
    period,
    stats,
    valid,
    history,
    hours,
    balance,
    free,
    reason,
    issue,
    quote,
    sign,
    begin,
    pour,
    release,
    troops,
    assist,
    counter,
    rations,
    close,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLarder;
