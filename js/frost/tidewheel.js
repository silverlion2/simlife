"use strict";
// The west quay uses one drive shaft. Either a single gear receives a
// shipment or two gears share it. There is no second clock on the pier.
const FrostTidewheel = (() => {
  const neighbors = typeof module !== "undefined" ? require("./neighbors") : FrostNeighbors;
  const teeth = 60;
  // Axle numbers match the four company routes and their exclusive spoils.
  // Each tier names an existing building and its minimum physical level.
  const plans = [
    {
      name: "松风磨坊", short: "磨盘", foreman: 1, need: [[2, 1], [9, 1], [9, 2]],
      raw: 0, product: 1, color: 0x6bb791, stat: "生命", limit: "生命降至七成", strength: [18, 24, 30],
      line: "从前要等西风，才能给整条街烤面包。水轮一响，出海的人也赶得上头一炉。",
    },
    {
      name: "赤釉陶车", short: "陶车", foreman: 0, need: [[1, 1], [13, 1], [13, 2]],
      raw: 4, product: 5, color: 0xd66d47, stat: "臂力", limit: "举盾已耗 30 点臂力", strength: [18, 24, 30],
      line: "陶壶里焐着热盐。守过长夜的人都知道，换防的时候，先给那条举盾的胳膊捂一捂。",
    },
    {
      name: "星梭织架", short: "织架", foreman: 4, need: [[12, 1], [12, 2], [12, 3]],
      raw: 2, product: 3, color: 0x9a87d2, stat: "魔力", limit: "魔力降至 55 点", strength: [25, 35, 45],
      line: "把月砂纺进麻线，一直到脱下战袍，它还会在暗处一闪一闪。每一根都是回来的路。",
    },
    {
      name: "深潮绞盘", short: "绞盘", foreman: 5, need: [[14, 1], [14, 2], [14, 3]],
      raw: 6, product: 7, color: 0x589ed0, stat: "战意", limit: "战意不足 35 点", strength: [18, 26, 35],
      line: "沉船舱底的香料，还裹着三层鲸蜡。揭开封口，就像把整股信风放进了胸膛。",
    },
  ];
  const charges = [
    { goods: 1, spoils: 3, cost: [12, 8, 0, 0, 16] },
    { goods: 2, spoils: 8, cost: [24, 18, 2, 1, 42] },
    { goods: 4, spoils: 18, cost: [40, 29, 4, 3, 86] },
  ];
  const create = (active) => ({
    version: 1, active, mate: -1, aid: -1,
    levels: plans.map(() => 0),
    turns: plans.map(() => 0),
  });
  const clone = (w) => ({ ...w, levels: w.levels.slice(), turns: w.turns.slice() });
  const natural = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const route = (i) => natural(i, plans.length - 1);
  const owns = (w, i) => !!(route(i) && w?.levels[i]);
  const limit = (level) => level * 2;
  const boxes = (w, i) => Math.floor((w?.turns[i] ?? 0) / teeth);
  const total = (w) => w ? plans.reduce((count, _, i) => count + boxes(w, i), 0) : 0;
  const full = (w, i) => boxes(w, i) >= limit(w.levels[i]);
  const output = (level) => level + 1;
  function valid(s) {
    const w = s.civic.wheel;
    // Existing ports have no wheel field. A dismantled partner workshop
    // suspends a drive but cannot invalidate the save or its finished crates.
    if (w == null) return true;
    if (
      !s.civic.open || w.version !== 1 || Array.isArray(w) || Object.keys(w).length !== 6 ||
      !Array.isArray(w.levels) || w.levels.length !== plans.length ||
      !Array.isArray(w.turns) || w.turns.length !== plans.length ||
      !owns(w, w.active) || (w.mate !== -1 && (!owns(w, w.mate) || w.active === w.mate)) ||
      (w.aid !== -1 && !owns(w, w.aid))
    ) return false;
    return plans.every((plan, i) => {
      const level = w.levels[i];
      return natural(level, charges.length) &&
        natural(w.turns[i], limit(level) * teeth) &&
        (!level || (neighbors.known(s, plan.foreman) && s.neighbors?.rank?.[plan.foreman] >= level - 1));
    });
  }

  // Work depends on the same staffed buildings as ordinary production.
  // Old-town homes and smithies have no adjustable shift allocation.
  function partner(s, team, i, level) {
    const [type, tier] = plans[i].need[level - 1];
    const matches = (b) => b.type === type && b.level >= tier;
    const built = s.buildings.some(matches);
    const ready = built && (type < 8 || team.hands.some((h) => h.load > 0 && matches(h.b)));
    return { type, tier, built, ready };
  }
  function quote(s, team, i) {
    if (!route(i)) return null;
    const w = s.civic.wheel, level = w?.levels[i] ?? 0;
    if (level >= charges.length) return null;
    const plan = plans[i], charge = charges[level], resident = plan.foreman;
    const shop = partner(s, team, i, level + 1);
    const known = s.civic.open && neighbors.known(s, resident);
    const trusted = known && s.neighbors.rank[resident] >= level;
    const funds = charge.cost.every((n, id) => s.stock[id] >= n) &&
      s.civic.goods[plan.raw] >= charge.goods && s.company.loot[i] >= charge.spoils;
    return { shop, known, trusted, charge, level, ready: shop.ready && trusted && funds };
  }
  function commission(g, team, i, expected) {
    const s = g.s;
    if (!g.town || !s.civic.open) return false;
    const order = quote(s, team, i);
    if (!order?.ready || expected !== order.level) return false;
    const { charge } = order;
    charge.cost.forEach((n, id) => (s.stock[id] -= n));
    s.civic.goods[plans[i].raw] -= charge.goods;
    s.company.loot[i] -= charge.spoils;
    const w = (s.civic.wheel ??= create(i));
    w.levels[i]++;
    return true;
  }
  function couple(g, active, mate) {
    const w = g.s.civic.wheel;
    if (!g.town || !owns(w, active) || (mate !== -1 && (!owns(w, mate) || mate === active)) ||
        (active === w.active && mate === w.mate)) return false;
    w.active = active;
    w.mate = mate;
    return true;
  }
  function arm(g, i) {
    const w = g.s.civic.wheel;
    if (!g.town || !w || i === w.aid || (i !== -1 && !owns(w, i))) return false;
    w.aid = i;
    return true;
  }
  function open(g, capacity, i, count) {
    const c = g.s.civic, w = c.wheel;
    if (!g.town || !owns(w, i) || !natural(count, boxes(w, i)) || !count) return false;
    const id = plans[i].product, amount = output(w.levels[i]) * count;
    if (c.goods[id] + amount > capacity) return false;
    w.turns[i] -= teeth * count;
    c.goods[id] += amount;
    return true;
  }
  // A working household contributes once, irrespective of the number of
  // connected machines. Never duplicate the benefit on a split drive.
  function drive(s, team) {
    const w = s.civic.wheel;
    if (!w) return null;
    const lead = w.active, mate = w.mate;
    const labor = s.civic.last?.happy > 0 ? 2 : 0;
    const shift = (i) => {
      const shop = partner(s, team, i, w.levels[i]);
      const rank = s.neighbors.rank[plans[i].foreman];
      const base = mate < 0 ? 12 : i === lead ? 7 : 5;
      const bonus = mate < 0 ? labor + rank : labor / 2 + (i === lead ? Math.ceil(rank / 2) : Math.floor(rank / 2));
      return { i, shop, base, bonus, rate: !shop.ready || full(w, i) ? 0 : base + bonus };
    };
    return mate < 0 ? [shift(lead)] : [shift(lead), shift(mate)];
  }
  function accepts(w, id) {
    return !!w && route(id) && (w.active === id || w.mate === id) &&
      (!full(w, w.active) || (w.mate !== -1 && !full(w, w.mate)));
  }
  function turn(s, team, id, n) {
    const w = s.civic.wheel;
    if (!accepts(w, id) || !Number.isSafeInteger(n) || n < 1) return;
    for (const { i, rate } of drive(s, team) ?? []) {
      w.turns[i] = Math.min(teeth * limit(w.levels[i]), w.turns[i] + rate * n);
    }
  }
  function support(g) {
    const w = g.s.civic.wheel;
    if (!w || w.aid < 0 || g.town || g.result || g.practice || g.wheelAid || g.h.hp <= 0) return false;
    const i = w.aid;
    if (!boxes(w, i)) return false;
    const plan = plans[i], n = plan.strength[w.levels[i] - 1];
    const { h, art } = g;
    let amount = n;
    // The first useful delivery consumes a crate. Neither an idle practice
    // session nor an unneeded refill can exhaust tomorrow's supplies.
    if (i === 0) {
      if (h.hp > g.attributes.hp * 0.7) return false;
      amount = g.heal(Math.ceil(g.attributes.hp * n / 100));
      if (!amount) return false;
    } else if (i === 1) {
      if (art.brace.spent < 30) return false;
      art.brace.spent -= n;
    } else if (i === 2) {
      if (h.mp > 55) return false;
      h.mp += n;
    } else {
      if (art.valor >= 35) return false;
      art.valor += n;
    }
    w.turns[i] -= teeth;
    const text = plan.name + "来援　·　" + plan.stat + " +" + amount;
    g.wheelAid = { i, amount, text };
    g.emit("wheelAid", g.wheelAid);
    return true;
  }
  return {
    plans, teeth, create, clone, valid, limit, output, total, boxes, full, quote,
    commission, couple, arm, open, drive, accepts, turn, support,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTidewheel;
