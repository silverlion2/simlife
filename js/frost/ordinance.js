"use strict";
// A city may sign the charter at any stage of development. Unsigned
// towns keep their old allocation rules, including during offline play.
// All costs pass through civic.take or through today's taxable proceeds.
const FrostOrdinance = (() => {
  const { min, max, ceil, floor } = Math;
  const cap = 999999999;
  const int = (x, m = cap, l = 0) => Number.isInteger(x) && x >= l && x <= m;
  const pair = (x) => Array.isArray(x) && x.length === 2 && int(x[0]) && int(x[1]);
  const bound = (v, a, b) => min(b, max(a, v));
  const rations = ["半粮", "足粮", "双粮"];
  const menus = ["先面包", "先鲜鱼", "轮换"];
  const taps = ["停酿", "备酒", "开席"];
  const watches = [0, 2, 4, 6];
  const causes = ["口粮", "税率", "断供", "换口味", "麦酒", "节庆", "满愿", "征调"];
  const funding = ["旧城独支", "两岸合饷"];
  const scopes = ["南堤定粮", "两岸同粮"];
  const specific = (q) => ({ ration: q.ration, menu: q.menu, tap: q.tap, watch: q.watch, joint: q.joint ?? 0, quay: q.quay ?? 0 });
  const policy = (s) => ({
    tax: s.civic.tax,
    ...specific(s.civic.edict || { ration: 1, menu: 0, tap: 0, watch: 0 }),
  });
  const legal = (q) => !!q && int(q.tax, 2) && int(q.ration, 2) && int(q.menu, 2) &&
    int(q.tap, 2) && watches.includes(q.watch) && (q.joint === undefined || int(q.joint, 1)) &&
    (q.quay === undefined || int(q.quay, 1));
  function sign(c, q) {
    c.tax = q.tax;
    if (!c.edict) {
      c.edict = { favor: 50, settlers: 0, trained: 0, ready: 0, brew: 0, half: 0, last: null };
    }
    Object.assign(c.edict, specific(q));
  }
  function clone(o) {
    if (!o) return null;
    // Receipts are never edited by the simulator. Do not expose a
    // reference to the live receipt in public forecasts either.
    return { ...o, last: o.last && {
      ...o.last, ...(o.last.plates && { plates: o.last.plates.map((p) => ({ ...p })) }),
      start: o.last.start.slice(), end: o.last.end.slice(),
      civil: o.last.civil.slice(), army: o.last.army.slice(), changes: o.last.changes.slice(),
    } };
  }
  const limits = {
    day: cap, baked: cap, half: 2, halfBefore: 2, houses: 19, thirsty: 19, hungry: 19, cut: 19,
    both: 1, brewed: 2, served: 1, brew: 12, grain: 2, jars: 1, hands: 6, stitched: 1,
    trained: 6, duty: 6, wage: 3, gross: cap, net: cap, sales: cap, favorBefore: 100, favor: 100,
  };
  const favor = (r) => bound(r.favorBefore + r.changes.reduce((n, q) => n + q, 0), 0, 100);
  // Yesterday's house can have moved or been demolished. Reconcile with
  // yesterday's allotment and taxes only, never the present street map.
  function householdReceipts(r) {
    if (r.plates === undefined) return true;
    if (!Array.isArray(r.plates) || r.plates.length !== r.houses) return false;
    const addresses = new Set();
    let bread = 0, fish = 0, hungry = 0, dry = 0, cut = 0, tax = 0;
    const base = [0.5, 1, 2][r.ration];
    for (const p of r.plates) {
      if (!p || Object.keys(p).length !== 8 || !int(p.site, 18) || addresses.has(p.site) ||
          typeof p.dry !== "boolean" || typeof p.market !== "boolean" || !int(p.tax) ||
          (p.need !== base && p.need !== 2 * base) ||
          ![p.bread, p.fish, p.food].every((n) => typeof n === "number" && int(2 * n, 2 * p.need)) ||
          p.food !== p.bread + p.fish || (!p.market && p.food) ||
          (p.tax && (!p.food || (r.quay && (p.dry || p.food < p.need))))) return false;
      addresses.add(p.site);
      bread += 2 * p.bread;
      fish += 2 * p.fish;
      tax += p.tax;
      hungry += Number(p.food < p.need);
      cut += Number(!p.market);
      dry += Number(p.dry);
    }
    const consumed = (n) => 2 * r.civil[n - 1] + Number(r.halfBefore === n) - Number(r.half === n);
    return hungry === r.hungry && dry === r.thirsty && cut === r.cut && tax === r.gross &&
      bread === consumed(1) && fish === consumed(2);
  }
  function valid(s) {
    const c = s.civic, o = c.edict;
    if (o === null || o === undefined) return true;
    if (!c.open || !legal({ ...o, tax: c.tax }) || !int(o.favor, 100) || !int(o.half, 2) ||
      !int(o.brew, 12) || !int(o.trained, 6) || !int(o.ready, o.trained) || !int(o.settlers, 144, -144))
      return false;
    if (o.casks !== undefined && (!c.south || !o.last || !int(o.casks, 12, -12) || o.casks === 0)) return false;
    if (o.last === null) return !o.ready && !o.trained && !o.half && !o.brew && !o.settlers && o.favor === 50;
    const r = o.last;
    // Receipts from before the bridges charter have no supplement fields.
    const modern = r.joint !== undefined;
    if (!modern && (r.bridge !== undefined || r.grant !== undefined || r.aid !== undefined)) return false;
    if (modern && (!int(r.bridge, r.joint) || !int(r.grant, r.bridge ? cap : 0) ||
        !int(r.aid, min(3, r.grant)) || r.aid !== max(0, r.wage - r.gross) ||
        !int(r.reserve) || r.reserve < r.wage)) return false;
    return legal(r) && Object.entries(limits).every(([key, top]) => int(r[key], top)) &&
      [r.start, r.end, r.civil, r.army].every(pair) &&
      r.day === c.day && r.day > 0 && r.hungry <= r.houses && r.thirsty <= r.houses && r.cut <= r.houses &&
      r.favor === o.favor && r.brew + (o.casks ?? 0) === o.brew && r.settlers === o.settlers && r.half === o.half &&
      r.trained === o.trained && r.duty === o.ready && r.hands <= r.watch && r.duty <= r.hands &&
      r.wage === ceil(r.duty / 2) && r.wage <= r.gross + (r.grant || 0) && r.army[0] + r.army[1] === r.wage &&
      r.stitched <= r.trained && r.brewed === r.grain && r.grain === 2 * r.jars &&
      int(r.settlersBefore, 144, -144) && Math.abs(r.settlersBefore - r.settlers) <= 1 &&
      Array.isArray(r.changes) && r.changes.length === causes.length &&
      r.changes.every((v) => int(v, 12, -12)) && r.favor === favor(r) && householdReceipts(r);
  }
  // Extra drawing shifts compete with the watch. Two workers on a
  // running workshop are protected. Immigrants may occupy those beds
  // without becoming necessary to keep the original building standing.
  function jobs(o, housing, people, fixed) {
    const billets = housing.reduce((n, b) => n + 2 * b.level, 0);
    const settlers = bound(o?.settlers || 0, max(-billets, min(0, fixed - people)), billets);
    const population = people + settlers;
    const watch = min(o?.watch || 0, max(0, population - fixed));
    return { settlers, population, billets, watch };
  }
  // Gates take a snapshot on entry. Raising a draft cannot resurrect a
  // guard who was not paid on the previous night.
  function muster(s) {
    const o = s.civic?.edict;
    return o ? min(o.ready, o.watch) : 0;
  }
  function assess(c, amount) {
    if (!amount || !c.edict) return amount;
    const v = c.edict.favor;
    return v < 35 ? floor(amount / 2) : v >= 80 ? amount + 1 : amount;
  }
  function open(s, team) {
    const c = s.civic, o = c.edict;
    if (!o) return null;
    return {
      ...policy(s), day: min(cap, c.day + 1),
      start: [c.goods[1], c.goods[6]], end: [0, 0], baked: 0,
      civil: [0, 0], halfBefore: o.half, half: 0, army: [0, 0],
      plates: /** @type {{site:number,food:number,need:number,bread:number,fish:number,tax:number,dry:boolean,market:boolean}[]} */ ([]),
      houses: team.housing.length, hungry: 0, thirsty: 0, cut: 0, both: 0,
      brewed: 0, served: 0, brew: o.brew, grain: 0, jars: 0,
      hands: team.watch, stitched: 0, trained: o.trained, duty: 0, wage: 0,
      bridge: 0, grant: 0, aid: 0, reserve: 0,
      gross: 0, net: 0, sales: 0, favorBefore: o.favor, favor: o.favor,
      settlersBefore: o.settlers, settlers: o.settlers, changes: [],
    };
  }
  function bake(c, r, out, take) {
    if (!r) return;
    const o = c.edict;
    r.baked = out.harvest[1];
    // Drinking first frees the last shelf for tonight's brew. A new
    // barrel can also serve immediately when the tavern was empty.
    const pour = r.tap === 2;
    const room = 12 - o.brew + Number(pour && !!o.brew);
    if (r.tap && room >= 2 && c.goods[0] >= 2 && c.goods[5]) {
      r.grain = take(0, 2);
      r.jars = take(5, 1);
      o.brew += r.brewed = 2;
    }
    if (pour && o.brew) {
      o.brew--;
      r.served = 1;
    }
    r.brew = o.brew;
  }
  // Split the last loaf once. The half which remained on the counter
  // has already left inventory and is served first at the next meal.
  // No part of it may be traded or fed to the watch a second time.
  function dine(c, r, take, normal, served, index) {
    const need = normal * (r ? [0.5, 1, 2][r.ration] : 1);
    if (!served) {
      if (r) r.cut++;
      return { need, bread: 0, fish: 0, food: 0 };
    }
    if (!r) {
      const bread = take(1, need), fish = take(6, need - bread);
      return { need, bread, fish, food: bread + fish };
    }
    const o = c.edict;
    const used = [0, 0];
    let remaining = need * 2;
    const first = r.menu === 2 ? (c.day + index) % 2 : r.menu;
    if (o.half) {
      used[o.half - 1] = 1;
      o.half = 0;
      remaining--;
    }
    // On alternating menus prefer a different dish for each whole
    // serving, unless only the reserve food is still available.
    let next = first;
    while (remaining) {
      let k = next;
      if (!c.goods[k ? 6 : 1]) k = 1 - k;
      if (!take(k ? 6 : 1, 1)) break;
      r.civil[k]++;
      used[k] += min(2, remaining);
      if (remaining === 1) o.half = k + 1;
      remaining = max(0, remaining - 2);
      if (r.menu === 2) next = 1 - k;
    }
    return { need, bread: used[0] / 2, fish: used[1] / 2, food: need - remaining / 2 };
  }
  // When both communities sign up for a double portion, complete the
  // first service in each district before opening the second. Nobody
  // with a closed street is counted twice as a missed delivery.
  function courses(c, r, take, housing, market, start) {
    if (!r?.quay || r.ration !== 2) return null;
    const queue = housing.map((_, j) => housing[(j + start) % housing.length]);
    const meals = queue.map((h,j) => {
      const usual = ceil(h.level / 2);
      const row = dine(c, r, take, usual / 2, !!market[h.site], j);
      row.need = usual * 2;
      return row;
    });
    for (const [j,h] of queue.entries()) {
      if (!market[h.site]) continue;
      const row = meals[j], usual = row.need / 2;
      const next = dine(c, r, take, usual / 2, true, j + usual);
      row.bread += next.bread;
      row.fish += next.fish;
      row.food += next.food;
    }
    return meals;
  }
  function levy(c, r, take, out, oldTown = out.tax, relief = 0) {
    if (!r) return;
    const o = c.edict;
    // A signed charter can cover a shortfall with *today's* southern
    // household tax. Ship money, exports and bank savings stay separate.
    r.gross = oldTown;
    r.grant = r.bridge ? min(relief, max(0, out.tax-oldTown)) : 0;
    const available = r.gross + r.grant;
    r.reserve = c.goods[1] + c.goods[6];
    if (r.hands > o.trained && available && r.reserve && take(3, 1)) {
      r.stitched = 1;
      o.trained++;
    }
    r.trained = o.trained;
    const portions = min(available, ceil(min(r.hands, o.trained) / 2));
    const first = r.menu === 2 ? c.day % 2 : r.menu;
    r.army[first] = take(first ? 6 : 1, portions);
    r.army[1 - first] = take(first ? 1 : 6, portions - r.army[first]);
    r.wage = r.army[0] + r.army[1];
    r.aid = max(0, r.wage - r.gross);
    out.tax -= r.wage;
    o.ready = r.duty = min(r.hands, o.trained, 2 * r.wage);
    r.thirsty = out.thirsty;
    r.hungry = out.hungry;
    r.half = o.half;
  }
  // The watch is paid before the southern meal unless a supplied gate
  // contributes. Calculate sentiment once both wards have eaten.
  function opinion(c, r, out) {
    if (!r) return;
    const south = r.quay ? c.south?.last?.supper : null;
    const houses = r.houses + (south?.homes || 0);
    const housed = houses > 0;
    const lost = r.hungry + r.thirsty + (south ? south.hungry + south.dry : 0);
    const happy = out.happy + (south ? c.south.last.served : 0);
    const eaten = i => 2 * r.civil[i - 1] + Number(r.halfBefore === i) - Number(r.half === i);
    r.both = Number(eaten(1) + (south?.loaves || 0) > 0 && eaten(2) + (south?.fish || 0) > 0);
    r.changes = [
      housed && (!lost || r.ration === 0) ? [-4, 0, 3][r.ration] : 0,
      housed ? [2, 0, -4][r.tax] : 0,
      lost ? -ceil(6 * lost / houses) : 0,
      r.both, r.served * 2, c.festival ? 2 : 0,
      !housed ? 0 : houses === happy ? 2 : happy * 2 >= houses ? 1 : 0,
      r.hands ? -ceil(r.hands / 3) : 0,
    ];
    c.edict.favor = r.favor = favor(r);
  }
  function close(c, r, out, team) {
    if (!r) return;
    const o = c.edict;
    const target = r.favor >= 65 ? team.billets : r.favor < 35 ? -team.billets :
      r.favor < 50 ? min(0, o.settlers) : max(0, o.settlers);
    // A change in housing never teleports a whole household. An older
    // allotment above the new bed count falls away one person per day.
    r.settlers = o.settlers += Math.sign(target - o.settlers);
    r.end = [c.goods[1], c.goods[6]];
    r.net = out.tax;
    r.sales = out.sales;
    delete o.casks;
    o.last = r;
  }
  return { rations, menus, taps, watches, funding, scopes, causes, policy, legal, sign, valid, clone, jobs,
    muster, assess, open, bake, dine, courses, levy, opinion, close };
})();
if (typeof module !== "undefined") module.exports = FrostOrdinance;
