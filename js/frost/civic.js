"use strict";
// One day per five party victories. Travel times and delivery animations
// share one street network. No clock or rendering state enters this model.
const FrostCivic = (() => {
  const heraldry = typeof module !== "undefined" ? require("./heraldry") : FrostHeraldry;
  const convoy = typeof module !== "undefined" ? require("./convoy") : FrostConvoy;
  const borough = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const larder = borough.larder;
  const neighbors = typeof module !== "undefined" ? require("./neighbors") : FrostNeighbors;
  const watch = typeof module !== "undefined" ? require("./watch") : FrostWatch;
  const wheel = typeof module !== "undefined" ? require("./tidewheel") : FrostTidewheel;
  const saddlery = typeof module !== "undefined" ? require("./saddlery") : FrostSaddlery;
  const raid = typeof module !== "undefined" ? require("./raid") : FrostRaid;
  const sally = typeof module !== "undefined" ? require("./sally") : FrostSally;
  const winter = typeof module !== "undefined" ? require("./winter") : FrostWinter;
  const edict = typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance;
  const granary = { x: -4.2, z: -2.5 };
  const MAX = 999999999;
  const ok = (n, max = MAX) => Number.isInteger(n) && n >= 0 && n <= max;
  const clip = (n, min, max) => Math.max(min, Math.min(max, n));
  const list = (a, n, max = MAX) => Array.isArray(a) && a.length === n && a.every((v) => ok(v, max));
  const fits = (stock, cost) => !cost.some((n, i) => n > stock[i]);
  const spend = (stock, cost) => {
    cost.forEach((n, i) => (stock[i] -= n));
  };
  const zeros = () => goods.map(() => 0);
  const add = (x, n) => Math.min(MAX, x + n);
  const plans = [
    { name: "风车麦田", roof: 0, cost: [19, 8, 0, 0], effect: "每日收获小麦，秋日丰收，冬日减产" },
    { name: "面包坊", roof: 0, cost: [17, 10, 0, 0], effect: "每班用 2 袋小麦烤出 3 份面包" },
    { name: "市集", roof: 2, cost: [21, 13, 1, 0], effect: "送货到附近民居，开放进货和零售" },
    { name: "引水塔", roof: 1, cost: [23, 17, 1, 0], effect: "供应沿街民居，升级可接通更远的街区" },
    { name: "织造坊", roof: 3, cost: [26, 12, 2, 0], effect: "每班用 2 捆亚麻织成 2 匹布" },
    { name: "陶窑", roof: 0, cost: [17, 24, 2, 0], effect: "每班用 2 份黏土烧出 2 只陶壶" },
    { name: "港口商栈", roof: 1, cost: [32, 27, 3, 1], effect: "扩大货仓，自动出口富余商品，承接远洋订单" },
  ];
  const goods = ["小麦", "面包", "亚麻", "布匹", "黏土", "陶器", "鲜鱼", "香料"];
  const shops = ["风车麦田", "面包坊", "松影哨道", "织造坊", "沉铁矿道", "陶窑", "月沉海峡", "星语遗址"];
  const routeGoods = [2, 4, 7, 6];
  const fares = [4, 6, 4, 8, 4, 9, 6, 10];
  const seasons = ["春潮", "长夏", "金秋", "霜冬"];
  const homes = ["木屋", "安居宅", "工匠宅", "商人府"];
  const taxes = ["轻税", "常税", "重税"];
  const priority = ["停工", "正常", "优先"];
  const shipsPerLine = 4;
  const pace = 5,
    quarter = convoy.quarter,
    harvest = [4, 4, 7, 2];
  const recipes = [
    {
      name: "渔夫浓汤",
      cost: [0, 2, 0, 0, 0, 0, 2, 0],
      text: "生命 +60，每秒恢复 2 点生命",
      stats: { vital: 60, regen: 2 },
    },
    {
      name: "御寒衬甲",
      cost: [0, 0, 0, 3, 0, 1, 0, 0],
      text: "护甲 +32，全抗性 +10%",
      stats: { armor: 32, resist: 10 },
    },
    {
      name: "星茴香油",
      cost: [0, 0, 0, 0, 0, 2, 0, 3],
      text: "法术伤害 +20%，元素穿透 +8%",
      stats: { magic: 20, pierce: 8 },
    },
    {
      name: "猎手干粮",
      cost: [0, 3, 0, 1, 0, 0, 0, 1],
      text: "破防力 +30%，攻速 +8%",
      stats: { force: 30, haste: 8 },
    },
  ];
  const festivalCost = [0, 4, 0, 1, 0, 1, 2, 1];
  const works = [
    {
      name: "双泉庭院",
      seals: 3,
      level: 1,
      cost: [0, 4, 0, 0, 0, 3, 0, 0],
      effect: "议事厅与引水塔的供水距离各增加一段路。",
    },
    {
      name: "驿马行会",
      seals: 6,
      level: 2,
      cost: [0, 6, 0, 7, 0, 2, 0, 0],
      effect: "每个工作日加派两名工人，市集的送货距离增加一段路。",
    },
    {
      name: "万帆交易所",
      seals: 10,
      level: 3,
      cost: [0, 0, 0, 8, 0, 6, 6, 5],
      effect: "自动出口和船额内订单收入提高 30%。庆典延长两天。",
    },
  ];
  /** @type {[string,number,number,number,number][]} */
  const requests = [
    ["守夜人", 1, 4, 0, 0],
    ["船厂", 3, 3, 2, 1],
    ["香料船", 7, 4, 5, 3],
    ["北岸渔市", 6, 4, 0, 0],
    ["巡林队", 1, 5, 3, 1],
    ["钟楼宴会", 5, 5, 6, 3],
    ["石匠公会", 4, 5, 0, 0],
    ["酒馆", 6, 3, 1, 4],
    ["星盘学会", 7, 5, 3, 3],
    ["帆布商", 2, 5, 0, 0],
    ["南门商行", 5, 3, 4, 1],
    ["护航船队", 3, 6, 1, 5],
  ];
  const plots = /** @type {{x:number,z:number,need:number}[]} */ ([]);
  for (const z of [-5.8, 1.7, 9.2, -13.3, 16.7])
    for (const x of [-7.6, 7.6, -15.2, 15.2]) {
      if (x === 7.6 && z === -5.8) continue;
      plots.push({ x, z, need: Math.max(Math.abs(x) > 10 ? 2 : 1, z < -10 ? 3 : z > 12 ? 4 : 1) });
    }
  // The open square beside the portal can carry a road but never a building.
  const street = [...plots, { x: 7.6, z: -5.8, need: 1 }];
  const key = (i) =>
    (street[i].x < 0 ? "西" : "东") +
    (Math.abs(street[i].x) > 10 ? "外" : "内") +
    "街" +
    (Math.round((street[i].z + 13.3) / 7.5) + 1) +
    "号";
  const curb = (i) => {
    const p = street[i];
    return { x: Math.sign(p.x) * (Math.abs(p.x) < 8 ? 1.94 : 11.4), z: p.z };
  };
  const crossing = (z) => (z < -10 ? -17.05 : z < 0 ? -9.55 : z < 5 ? 6.27 : z < 14 ? 12.97 : 20.19);
  function path(nodes) {
    const line = nodes.map(curb),
      points = line.slice(0, 1);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      if (Math.abs(a.x - b.x) > 1 && a.x * b.x > 0) {
        const z = crossing(a.z);
        points.push({ x: a.x, z }, { x: b.x, z });
      }
      points.push(b);
    }
    return points;
  }
  function roadMap(paving) {
    const N = street.length;
    const cost = street.map((a, i) =>
      street.map((b, j) => {
        if (i === j) return 0;
        const dx = Math.abs(a.x - b.x),
          dz = Math.abs(a.z - b.z);
        if ((dx && dz) || dz > 7.51 || (dx > 7.61 && !(Math.abs(a.x) < 8 && Math.abs(b.x) < 8)))
          return Infinity;
        return (dx > 10 ? 2 : 1) * (4 - (paving[i] || 0) - (paving[j] || 0));
      }),
    );
    const via = street.map(() => street.map((_, j) => j));
    for (let k = 0; k < N; k++)
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++) {
          const through = cost[i][k] + cost[k][j];
          if (through < cost[i][j]) {
            cost[i][j] = through;
            via[i][j] = via[i][k];
          }
        }
    const route = (i, j) => {
      const out = [i];
      while (i !== j && out.length <= N) {
        i = via[i][j];
        out.push(i);
      }
      return out;
    };
    return { cost, route };
  }

  const emptyDay = () => ({
    harvest: zeros(),
    used: zeros(),
    waste: zeros(),
    sold: zeros(),
    tax: 0,
    sales: 0,
    served: 0,
    thirsty: 0,
    hungry: 0,
    happy: 0,
  });
  const initial = () => ({
    version: 1,
    open: false,
    convoy: /** @type {ReturnType<typeof convoy.initial>|null} */ (null),
    south: /** @type {ReturnType<typeof borough.initial>|null} */ (null),
    watch: /** @type {ReturnType<typeof watch.clone>} */ (null),
    edict: /** @type {ReturnType<typeof edict.clone>} */ (null),
    wheel: /** @type {ReturnType<typeof wheel.create>|null} */ (null),
    day: 0,
    tick: 0,
    tax: 1,
    goods: zeros(),
    bank: 0,
    seals: 0,
    festival: 0,
    packed: -1,
    orders: [0, 0, 0],
    works: [0, 0, 0],
    paving: plots.map(() => 0),
    last: /** @type {null|ReturnType<typeof emptyDay>} */ (null),
  });
  const band = (b) => Math.min(3, Math.floor((b.standing || 0) / 4));
  const status = (b) => b.priority ?? 1;
  const season = (c) => Math.floor(c.day / quarter) % 4;
  function valid(s) {
    const c = s.civic;
    if (
      !c ||
      c.version !== 1 ||
      typeof c.open !== "boolean" ||
      (c.comfort !== undefined && typeof c.comfort !== "boolean") ||
      !wheel.valid(s) ||
      !edict.valid(s) ||
      !winter.valid(s) ||
      !sally.valid(s) ||
      !raid.valid(s) ||
      !borough.engine.valid(s) ||
      !saddlery.valid(s) ||
      !watch.valid(s, plots) ||
      !borough.valid(c.south, s.buildings[0].level, c.open) ||
      !larder.history(c) ||
      !borough.supper.history(c) ||
      !convoy.valid(c, s.buildings[0].level) ||
      !ok(c.day) ||
      !ok(c.tick, pace - 1) ||
      !ok(c.tax, 2) ||
      !list(c.goods, 8, 24 + 8 * 4 + 24 * 4 * 17) ||
      !ok(c.bank) ||
      !ok(c.seals) ||
      !ok(c.festival, 6) ||
      !ok(c.packed + 1, recipes.length) ||
      !Number.isInteger(c.packed) ||
      !list(c.orders, 3) ||
      (c.manifests !== undefined &&
        (!c.open ||
          !list(c.manifests, 3, shipsPerLine) ||
          !c.manifests.some(Boolean) ||
          ![0, 1, 2].every((i) => c.manifests[i] <= c.orders[i]))) ||
      !list(c.works, 3, 1) ||
      !list(c.paving, plots.length, 1)
    )
      return false;
    const last = c.last;
    if (
      last !== null &&
      (!last ||
        !["harvest", "used", "waste", "sold"].every((k) => list(last[k], goods.length)) ||
        !["tax", "sales", "thirsty", "hungry", "served", "happy"].every((k) => ok(last[k])))
    )
      return false;
    const receipt = c.edict?.last;
    if (receipt && receipt.relief !== last?.relief) return false;
    if (last?.relief !== undefined &&
        (!ok(last.relief, 2) || !last.relief || !c.day ||
         last.relief > last.used[1] || last.relief > last.harvest[1] ||
         (receipt && last.harvest[1] !== receipt.baked + (c.south?.last?.bread || 0) + last.relief))) return false;
    if (last?.reliefCut !== undefined &&
        (!ok(last.reliefCut, 3) || !last.reliefCut ||
         ((last.reliefCut & 1) && receipt?.half !== 1) ||
         ((last.reliefCut & 2) && c.south?.last?.supper?.half !== 1))) return false;
    if (
      !c.open &&
      (c.day ||
        c.tick ||
        c.bank ||
        c.seals ||
        c.festival ||
        c.packed !== -1 ||
        c.works.some(Boolean) ||
        c.paving.some(Boolean) ||
        c.goods.some(Boolean) ||
        c.orders.some(Boolean) ||
        c.last)
    )
      return false;
    if (c.paving.some((flag, i) => flag && plots[i].need > s.buildings[0].level)) return false;
    if (c.works.some((flag, i) => flag && s.buildings[0].level < works[i].level)) return false;
    for (const b of s.buildings) {
      if (b.type >= 8 && !c.open) return false;
      if (b.priority !== undefined && (!ok(b.priority, 2) || b.type < 8)) return false;
      if (b.standing !== undefined && (!c.open || b.type !== 2 || !ok(b.standing, 15))) return false;
    }
    return true;
  }
  const openingGoods = () => [6, 6, 4, 2, 4, 2, 4, 3];
  function comfort(g, on) {
    const c = g.s.civic;
    if (!g.town || g.result || typeof on !== "boolean" || on === !!c.comfort) return false;
    c.comfort = on;
    return true;
  }
  function found(g) {
    const c = g.s.civic;
    if (!g.town || c.open) return false;
    c.open = true;
    c.goods = openingGoods();
    return true;
  }
  // Every workplace retains its original two guaranteed workers. Additional
  // shifts compete for the remaining hands. New tenants may take extra
  // shifts, but never become mandatory to sustain a building after a famine.
  function roster(s) {
    const c = s.civic,
      town = s.buildings,
      production = town.filter((b) => b.type >= 8);
    const housing = town.filter((b) => b.type === 2);
    const settled = (town[0].level + housing.reduce((n, b) => n + b.level, 0)) * 4;
    const guests = housing.reduce((n, b) => n + band(b), 0);
    const people = settled + guests + c.works[1] * 2;
    const trades = (town.length - production.length - housing.length - 1) * 2;
    const hands = production.map((b) => ({ b, priority: status(b), cap: b.level + 1, assigned: 0, load: 0 }));
    hands.sort((a, b) => b.priority - a.priority || a.b.site - b.b.site);
    const fixed = trades + hands.reduce((n, h) => n + (h.priority &&
      !(watch.running(s) && watch.closed(h.b)) ? 2 : 0), 0);
    const ward = edict.jobs(c.edict, housing, people, fixed);
    let free = Math.max(0, ward.population - trades - ward.watch);
    for (const item of hands) {
      if (!item.priority || free < 2 || (watch.running(s) && watch.closed(item.b))) continue;
      item.assigned = 2;
      free -= 2;
    }
    for (const item of hands) {
      if (!item.assigned) continue;
      const n = Math.min(free, item.cap - 2);
      item.assigned += n;
      free -= n;
      item.load = item.assigned - 1;
    }
    const level = (t) => hands.reduce((n, e) => n + (e.b.type === t ? e.load : 0), 0);
    const capacity = room(s);
    return { hands, housing, free, trades, ...ward, guests, settled, capacity, level };
  }
  // The planning overlay shows actual contributing lots. Use the same
  // adjacency and workshop switch here and in the daily score.
  function surroundings(buildings, site) {
    const p = plots[site];
    const adjacent = buildings.filter(
      (b) => b.site !== site && Math.hypot(p.z - plots[b.site].z, p.x - plots[b.site].x) < 8,
    );
    return {
      noise: adjacent.filter((b) => [1, 4, 13].includes(b.type) && status(b)),
      culture: adjacent.filter((b) => [5, 6, 7].includes(b.type)),
    };
  }
  function reach(s, team, roads) {
    const c = s.civic;
    const sources = (water) => {
      const kind = water ? 11 : 10;
      const bonus = c.works[water ? 0 : 1] * 4;
      const options = team.hands
        .filter((t) => t.b.type === kind && t.load > 0)
        .map((t) => ({
          site: t.b.site,
          range: (water ? 4 : 8) + 4 * t.load + bonus,
          main: true,
        }));
      // Apprentices bring staples to the next street. Luxury deliveries
      // require an actual market. The public well has limited reach.
      options.push({ site: s.buildings[0].site, range: (water ? 4 : 6) + bonus, main: false });
      return plots.map((p, i) => {
        const best = options
          .filter((o) => roads.cost[o.site][i] <= o.range)
          .sort(
            (a, b) =>
              Number(b.main) - Number(a.main) ||
              roads.cost[a.site][i] - roads.cost[b.site][i] ||
              a.site - b.site,
          )[0];
        return best ? { ...best, cost: roads.cost[best.site][i] } : null;
      });
    };
    const water = sources(true),
      market = sources(false);
    const amenities = plots.map((_, i) => {
      const nearby = surroundings(s.buildings, i);
      const noise = nearby.noise.length,
        culture = nearby.culture.length;
      const score =
        c.paving[i] + Number(!!water[i]) + Number(!!market[i]?.main) + culture + Number(!!c.festival) - noise;
      return { score, noise, culture };
    });
    return { water, market, amenities };
  }
  function inspect(s, roads = roadMap(s.civic.paving)) {
    const team = roster(s),
      service = reach(s, team, roads);
    const carriers = /** @type {{from:number,to:number,kind:string,nodes:number[]}[]} */ ([]);
    const serve = (from, to, kind) => {
      if (from === to) return;
      carriers.push({ from, to, kind, nodes: roads.route(from, to) });
    };
    const hub = s.buildings[0].site;
    for (const b of team.housing) {
      const water = service.water[b.site];
      const market = service.market[b.site];
      if (water) serve(water.site, b.site, "water");
      if (market) serve(market.site, b.site, "food");
    }
    const target = (b, t) =>
      team.hands
        .filter((k) => k.b.type === t && k.load)
        .sort((a, c) => roads.cost[b.site][a.b.site] - roads.cost[b.site][c.b.site])[0]?.b.site ?? hub;
    for (const { b, load } of team.hands) {
      if (!load || b.type === 11 || b.type === 10) continue;
      const dest = target(b, b.type === 8 ? 9 : b.type === 14 ? 0 : 10);
      serve(b.site, dest, b.type === 8 ? "wheat" : b.type === 12 ? "cloth" : "goods");
    }
    const patrol = watch.schedule(s, roads, service, season(s.civic));
    return { team, service, roads, carriers, patrol };
  }
  function quote(c, i) {
    const q = season(c);
    const extra =
      q === 3 && [0, 1, 3, 6].includes(i) ? 2 : q === 1 && i === 6 ? 1 : q === 2 && i === 0 ? -1 : 0;
    const base = fares[i] + extra;
    return { buy: base + 3, sell: Math.floor((base - 1) * (c.works[2] ? 1.3 : 1)) };
  }
  // The two kitchens share a two-loaf allowance. Open a loaf only at a
  // reachable table which still lacks a first course after normal deliveries.
  // The sole possible leftover at each counter is never a saleable good.
  // Tag that half so it cannot count as a delivery or a quest on a later day.
  function kitchen(c, out, bank) {
    let carried = !!(c.last?.reliefCut & bank);
    if (!carried && !c.comfort) return null;
    let cut = 0, opened = 0;
    function serve(plate, basic, reachable, held = 0) {
      const prior = carried && plate.bread ? 0.5 : 0;
      if (prior) carried = false;
      const gap = Math.min(plate.need, basic) - plate.food;
      let issued = 0;
      if (gap > 0 && reachable && c.comfort && c.goods[1] + c.goods[6] <= held) {
        const whole = Math.min(2 - (out.relief || 0), Math.ceil(gap - cut));
        if (whole) {
          opened += whole;
          out.relief = (out.relief || 0) + whole;
          out.harvest[1] += whole;
          out.used[1] += whole;
        }
        issued = Math.min(gap, whole + cut);
        cut += whole - issued;
        plate.bread += issued;
        plate.food += issued;
      }
      return { prior, issued };
    }
    function close() {
      if (cut || carried) out.reliefCut = (out.reliefCut || 0) | bank;
      return { opened, cut };
    }
    return { serve, close };
  }
  // Use receipts from working copies to show the effect of changing supply,
  // crossing an avenue, higher taxes or production priorities at the next shift.
  function settle(
    s,
    roads,
    details = false,
    /** @type {ReturnType<typeof borough.network>|null} */ sectors = null,
  ) {
    const c = s.civic;
    const team = roster(s),
      service = reach(s, team, roads),
      { water, market, amenities } = service;
    const out = emptyDay(),
      stock = c.goods, receipt = edict.open(s, team);
    const ledgers =
      /** @type {Array<{site:number,food:number,need:number,bread:number,fish:number,extra:number[],tax:number,delta:number,missing:string[],relief?:number}>} */ ([]);
    const produce = (i, n) => {
      const credit = clip(n, 0, Math.max(0, team.capacity - stock[i]));
      stock[i] += credit;
      out.harvest[i] += credit;
      out.waste[i] += n - credit;
    };
    const take = (i, n) => {
      const q = Math.min(n, stock[i]);
      stock[i] -= q;
      out.used[i] += q;
      return q;
    };
    produce(0, team.level(8) * harvest[season(c)]);
    for (const [t, i, amount] of [
      [9, 0, 3],
      [12, 2, 2],
      [13, 4, 2],
    ]) {
      // Do not consume inputs for a batch which will not fit in storage.
      const batches = Math.max(
        0,
        Math.min(
          team.level(t),
          Math.floor(stock[i] / 2),
          Math.floor((team.capacity - stock[i + 1]) / amount),
        ),
      );
      take(i, batches * 2);
      produce(i + 1, batches * amount);
      if (t === 9 && batches) {
        // Extra loaves use the remaining capacity and count as baked
        // only if they actually reached a shelf.
        const bonus = neighbors.benefit(s, 1);
        if (bonus) produce(1, Math.min(bonus, Math.max(0, team.capacity - stock[1])));
      }
    }
    const oldTown = { wheat: out.harvest[0], baked: out.harvest[1], milled: out.used[0] };
    edict.bake(c, receipt, out, take);
    // Both banks share one roster. A warehouse shift cannot be reassigned
    // between the early town meal and the last southern delivery.
    const shift=sectors?.stores?borough.crew(sectors,team.free):undefined;
    const stores=shift?larder.begin(shift):[];
    if(stores.length){
      larder.pour(stores,receipt);
      const houses=team.housing.filter(b=>market[b.site]);
      const meals=larder.rations({housing:houses},c)-Number(!!c.edict?.half)*.5;
      larder.release(c,stores,meals,2);
    }
    const housing = team.housing.sort((a, b) => a.site - b.site);
    const start = c.day % Math.max(1, housing.length);
    const courses = edict.courses(c, receipt, take, housing, market, start);
    const table = kitchen(c, out, 1);
    let neighborMeals = 0;
    for (let j = 0; j < housing.length; j++) {
      const home = housing[(start + j) % housing.length];
      const site = home.site,
        tier = band(home),
        source = market[site];
      const basicNeed = Math.ceil(home.level / 2);
      const meal = courses?.[j] ?? edict.dine(c, receipt, take, basicNeed, !!source, j);
      const aid = table?.serve(meal, basicNeed, !!source);
      const relief = aid ? aid.issued + aid.prior : 0;
      const { need, bread, fish, food } = meal;
      const basic = !!water[site] && food === need;
      const missing = /** @type {string[]} */ ([]);
      if (!water[site]) {
        out.thirsty++;
        missing.push("供水");
      }
      if (!source) missing.push("配送");
      if (food < need) {
        out.hungry++;
        if (source) missing.push("面包或鱼");
      }
      const extra = /** @type {number[]} */ ([]);
      let satisfied = basic;
      if (tier >= 1) {
        if (!source?.main) {
          missing.push("市集");
          satisfied = false;
        }
        // Homes receive a new bolt every three days, a pot every four and
        // spices every two. A feast replaces the luxury basket, not the meal.
        if (tier >= 2 && amenities[site].score < 3) {
          satisfied = false;
          missing.push("宜居度 3");
        }
        if (source?.main && basic && !c.festival) {
          for (const [rank, id, gap] of [
            [1, 3, 3],
            [2, 5, 4],
            [2, 7, 2],
          ]) {
            if (tier < rank) continue;
            const due = (site + c.day) % gap === 0;
            if (!stock[id]) {
              missing.push(goods[id]);
              satisfied = false;
            } else if (due) {
              take(id, 1);
              extra.push(id);
            }
          }
        }
      }
      if (source?.main) out.served++;
      if (satisfied) {
        out.happy++;
        if (!relief) neighborMeals++;
      }
      const emergency = watch.running(s) && watch.closed(home);
      if (emergency) missing.push(watch.services[watch.crisis(home)].alarm + "停税");
      const tax = edict.assess(c,
        (receipt?.quay ? basic : food > 0) && !emergency
          ? (home.level + tier * 2) * [2, 4, 7][c.tax] + (tier ? neighbors.benefit(s, 4) : 0)
          : 0);
      out.tax += tax;
      const standing = home.standing || 0;
      const gain = c.festival ? 2 : c.tax === 2 ? (c.day % 3 === 0 ? 1 : 0) : c.tax === 0 ? 2 : 1;
      // Moderate one-day shortfalls. No rank requires a permanent worker
      // slot and the basic building level never decreases.
      const floor = basic ? (tier >= 2 && source?.main && !missing.includes(goods[3]) ? 8 : 4) : 0;
      const loss = basic || (c.comfort && food < need) ? 1 : 2;
      const delta = satisfied ? gain : Math.max(floor - standing, -loss);
      home.standing = clip(standing + delta, 0, 15);
      if (receipt) receipt.plates.push({ site, food, need, bread, fish, tax, dry: !water[site], market: !!source });
      if (details) ledgers.push({ site, food, need, bread, fish, extra, tax, delta: home.standing - standing, missing,
        ...(relief && { relief }) });
    }
    if (table) {
      const { opened, cut } = table.close();
      if (receipt) receipt.civil[0] += opened;
      if (cut) c.edict.half = 1;
    }
    const joint = !!(receipt?.joint && sectors?.fort?.live);
    const gross = out.tax;
    if (!joint){
      larder.troops(c,stores,receipt,gross);
      edict.levy(c, receipt, take, out);
    }
    const south = sectors
      ? borough.settle(c, sectors, team.free, season(c), team.capacity, out, shift, stores, kitchen(c, out, 2))
      : null;
    if (receipt && joint && south) {
      // With a supplied gatehouse, both wards eat before the watch.
      // The south's credited household levy is a ceiling, never income
      // on top of borough.settle's existing contribution.
      receipt.bridge = 1;
      const levy = south.homes.reduce((sum, row) => sum + row.levy, 0);
      larder.troops(c,stores,receipt,gross+Math.min(levy,Math.max(0,out.tax-gross)));
      edict.levy(c, receipt, take, out, gross, levy);
    }
    if(stores.length&&south)larder.close(c,stores,team,receipt,south.homes.length);
    edict.opinion(c, receipt, out);
    const oldTax = Math.max(0, gross - (receipt?.wage || 0));
    let exports = team.level(14) * 5;
    const reserve = Math.floor(0.65 * team.capacity);
    const surplus = goods.map((_, i) => i).sort((a, b) => stock[b] - stock[a]);
    for (const i of surplus) {
      if (!exports || stock[i] <= reserve) break;
      const unit = quote(c, i).sell;
      const amount = Math.min(
        stock[i] - reserve,
        exports,
        Math.floor((MAX - c.bank - out.sales - out.tax) / unit),
      );
      if (amount <= 0) continue;
      stock[i] -= amount;
      out.sales += amount * unit;
      out.sold[i] += amount;
      exports -= amount;
    }
    out.tax = Math.min(MAX - c.bank, out.tax);
    c.bank += out.tax + out.sales;
    const patrol = watch.advance(s, roads, service, season(c), Math.min(oldTax, out.tax));
    c.festival = Math.max(0, c.festival - 1);
    c.day = add(c.day, 1);
    // Only today's rewarded shipments expire. Lifetime orders still
    // determine the next customer, including after bulk offline settlement.
    delete c.manifests;
    if (c.convoy) convoy.tick(c, convoy.access(s, team.level(14), south), team.capacity);
    const relief = out["relief"] || 0;
    if (receipt && relief) Object.assign(receipt, { relief });
    neighbors.record(s, "bake", out.harvest[1] - relief);
    neighbors.record(s, "happy", neighborMeals);
    c.last = out;
    edict.close(c, receipt, out, team);
    return { out, ledgers, patrol, oldTown, south: details ? south : null };
  }

  // Cargo arrives one skirmish at a time. Bulk offline simulation stops at
  // each day boundary. A late route switch cannot relabel earlier receipts.
  const room = (s) =>
    24 + 8 * s.buildings[0].level + s.buildings.reduce((n, b) => n + (b.type === 14 ? 24 * b.level : 0), 0);
  function advance(s, route, n, details = false, drawing = false) {
    const c = s.civic;
    if (!c.open || !ok(route, 3) || !ok(n) || !n) return null;
    // Comfort stops the town clock only while actively drawing. Caravan
    // deliveries are real and retain their route and warehouse limits.
    const hold = drawing && !!c.comfort;
    const roads = !hold && c.tick + n >= pace ? roadMap(c.paving) : null;
    const sectors = roads && c.south ? borough.network(c.south.tiles) : null;
    return dispatch(s, route, n, details, roads, sectors, hold);
  }
  // The season chart follows several days of the same layout. The road
  // graphs are constant. Staffing, emergencies, festivals and stock are
  // recomputed for every day, using exactly the same dispatch as live play.
  // Use a private copy so the graphs cannot refer to tiles on the live map.
  function sequence(s) {
    const next = structuredClone(s);
    const c = next.civic;
    const roads = roadMap(c.paving);
    const sectors = c.south ? borough.network(c.south.tiles) : null;
    function arrive(route, n) {
      if (!c.open || !ok(route, 3) || !ok(n) || !n) return null;
      return dispatch(next, route, n, true, roads, sectors);
    }
    return { next, roads, arrive };
  }
  function dispatch(s, route, n, details, roads, sectors, hold = false) {
    const c = s.civic,
      kind = routeGoods[route],
      limit = room(s);
    const before = c.bank;
    let received = 0,
      days = 0;
    let ledger = /** @type {ReturnType<typeof settle>|null} */ (null);
    while (n > 0) {
      const step = Math.min(n, pace - c.tick);
      const amount = Math.min(step, Math.max(0, limit - c.goods[kind]));
      received += amount;
      c.goods[kind] += amount;
      n -= step;
      if (!hold) c.tick += step;
      if (c.convoy) convoy.support(c, route, step);
      // The just-ended day changes both labor and the following day's
      // household bonus. Split arrivals here, exactly as for civic goods.
      if (wheel.accepts(c.wheel, route)) wheel.turn(s, roster(s), route, step);
      if (c.tick === pace) {
        c.tick = 0;
        days++;
        ledger = settle(s, roads, details, sectors);
      }
    }
    return { kind, received, days, profit: c.bank - before, ledger };
  }
  function projection(s) {
    return {
      buildings: s.buildings.map((b) => (b.risk ? { ...b, risk: b.risk.slice() } : { ...b })),
      civic: {
        ...s.civic,
        goods: s.civic.goods.slice(),
        ...(s.civic.manifests && { manifests: s.civic.manifests.slice() }),
        edict: edict.clone(s.civic.edict),
        ...(s.civic.engine && { engine: borough.engine.clone(s.civic.engine) }),
        ...(s.civic.winter && {winter: winter.clone(s.civic.winter)}),
        ...(s.civic.raid && {raid: raid.clone(s.civic.raid)}),
        ...(s.civic.sally && {sally: sally.clone(s.civic.sally)}),
        watch: watch.clone(s.civic.watch),
        south: borough.clone(s.civic.south),
        convoy: convoy.clone(s.civic.convoy),
        ...(s.civic.wheel && { wheel: wheel.clone(s.civic.wheel) }),
      },
      neighbors: s.neighbors
        ? { ...s.neighbors, progress: s.neighbors.progress.slice() }
        : neighbors.initial(),
    };
  }
  function forecast(s, route, n = pace - s.civic.tick) {
    const copy = projection(s);
    const result = advance(copy, route, n, n <= pace);
    return { next: copy, result };
  }
  // Official schedules are measured in victories rather than elapsed time.
  // An unsigned plan always falls back to the current permanent route.
  function deliveries(s, route, follow = true) {
    const book = follow ? s.company?.itinerary : null;
    const legs = book ? book.legs.map(([id, , remaining]) => ({ route: id, remaining })) : [];
    legs.push({ route: book?.home ?? route, remaining: Infinity });
    return legs;
  }
  // Guild reports and both districts follow the signed route. Keep the
  // single-route forecast for deliberate "what if I stay here?" estimates.
  function outlook(s, route, n = pace - s.civic.tick) {
    const next = projection(s),
      c = next.civic;
    const incoming = zeros();
    if (!c.open || !ok(route, 3) || !ok(n) || !n) return { next, result: null, incoming, lost: 0 };
    const roads = c.tick + n >= pace ? roadMap(c.paving) : null;
    const sectors = roads && c.south ? borough.network(c.south.tiles) : null;
    const before = c.bank;
    const result = { days: 0, profit: 0, ledger: /** @type {ReturnType<typeof settle>|null} */ (null) };
    let lost = 0;
    for (const leg of deliveries(s, route)) {
      const count = Math.min(n, leg.remaining);
      const part = dispatch(next, leg.route, count, n <= pace, roads, sectors);
      incoming[part.kind] += part.received;
      lost += count - part.received;
      result.ledger = part.ledger;
      result.days += part.days;
      n -= count;
      if (!n) break;
    }
    result.profit = c.bank - before;
    return { next, result, incoming, lost };
  }
  function pave(g, site) {
    const c = g.s.civic;
    if (!g.town || !c.open || !ok(site, plots.length - 1) || c.paving[site] || plots[site].need > g.hall)
      return false;
    if (!g.spend(pavingCost)) return false;
    c.paving[site] = 1;
    return true;
  }
  const pavingCost = [6, 4, 0, 0, 15];
  function staff(g, site, level) {
    if (!g.town || !g.s.civic.open || !ok(site, plots.length - 1) || !ok(level, 2)) return false;
    const b = g.s.buildings.find((b) => b.site === site);
    if (!b || b.type < 8 || status(b) === level) return false;
    b.priority = level;
    return true;
  }
  const tickets = new WeakMap();
  const route = (s) => s.tide?.sailing ? 3 : s.route;
  // A draft does not reserve anything, and only a ticket for the same
  // town and shipment may authorize it. A live trade midway through
  // deliberation changes the next day's balance, invalidating the ink.
  const seal = (s) => JSON.stringify([s.civic, s.buildings, s.neighbors, route(s), s.company?.itinerary]);
  function edictQuote(g, draft) {
    const s = g.s, c = s.civic;
    if (!g.town || g.result || !c.open || !edict.legal(draft)) return null;
    const old = edict.policy(s), q = Object.freeze({
      tax: draft.tax, ration: draft.ration, menu: draft.menu, tap: draft.tap, watch: draft.watch, joint: draft.joint ?? 0, quay: draft.quay ?? 0,
    });
    const changed = !c.edict || Object.keys(q).some((k) => q[k] !== old[k]);
    const copy = { ...s, civic: { ...c, edict: edict.clone(c.edict) } };
    edict.sign(copy.civic, q);
    const team = roster(projection(copy));
    const prediction = outlook(copy, route(s));
    const ticket = Object.freeze({});
    if (changed) tickets.set(ticket, { g, s, q, key: seal(s) });
    return { ticket, changed, team, prediction, next: prediction.next.civic.edict.last };
  }
  function edictApply(g, ticket) {
    const entry = tickets.get(ticket);
    if (!entry || entry.g !== g || entry.s !== g.s || !g.town || g.result ||
        !g.s.civic.open || entry.key !== seal(g.s)) return false;
    tickets.delete(ticket);
    edict.sign(g.s.civic, entry.q);
    return true;
  }
  function setTax(g, n) {
    const c = g.s.civic;
    if (!g.town || !c.open || !ok(n, 2) || n === c.tax) return false;
    c.tax = n;
    return true;
  }
  function collect(g) {
    const c = g.s.civic;
    const amount = Math.min(c.bank, MAX - g.s.stock[4]);
    if (!g.town || !c.open || amount <= 0) return 0;
    c.bank -= amount;
    g.s.stock[4] += amount;
    return amount;
  }
  function order(s, index) {
    if (!ok(index, 2)) return null;
    const c = s.civic;
    const id = index + 3 * (c.orders[index] % 4);
    const [name, i, a, j, b] = requests[id];
    const cost = zeros();
    cost[i] = a;
    cost[j] += b;
    const base = fares[i] * a + fares[j] * b + 6;
    const lock = index === 0 ? 0 : index === 1 ? 10 : 14;
    const open = c.open && (!lock || roster(s).level(lock) > 0);
    const remaining = shipsPerLine - (c.manifests?.[index] ?? 0);
    // Once the chartered ships are full, ordinary cargo can still count
    // towards commissions. Keep it below the cost of buying the very same
    // load at today's market, even if fares change in a later season.
    const charter = Math.round(base * (c.works[2] ? 1.3 : 1));
    const retail = quote(c, i).buy * a + quote(c, j).buy * b;
    const payout = remaining ? charter : Math.min(base, retail - 1);
    const seals = remaining ? 1 + index : 0;
    const stamp = [c.day, index, c.orders[index], remaining, payout].join("/");
    return {
      index,
      id,
      name,
      cost,
      payout,
      seals,
      remaining,
      charter,
      stamp,
      lock,
      open,
      ready:
        open &&
        fits(c.goods, cost) &&
        c.bank + payout <= MAX &&
        c.seals + seals <= MAX &&
        c.orders[index] < MAX,
    };
  }
  // The desktop panel also binds the day and payout because the same
  // customer can reappear after a complete rotation.
  /** @param {string} [stamp] */
  function fulfill(g, i, expected, stamp) {
    const offer = order(g.s, i);
    if (!g.town || !offer?.ready || offer.id !== expected || (stamp !== undefined && offer.stamp !== stamp))
      return false;
    const c = g.s.civic;
    spend(c.goods, offer.cost);
    c.bank += offer.payout;
    c.seals += offer.seals;
    c.orders[i]++;
    if (offer.remaining) (c.manifests ??= [0, 0, 0])[i]++;
    neighbors.record(g.s, "order");
    return true;
  }
  function trade(g, i, count, price) {
    const c = g.s.civic;
    if (
      !g.town ||
      !c.open ||
      !ok(i, goods.length - 1) ||
      ![1, 5, -1, -5].includes(count) ||
      !roster(g.s).level(10)
    )
      return false;
    const after = c.goods[i] + count;
    if (after < 0 || (count > 0 && after > room(g.s))) return false;
    const current = quote(c, i);
    if (price !== (count > 0 ? current.buy : current.sell)) return false;
    const amount = g.s.stock[4] - price * count;
    if (!ok(amount)) return false;
    g.s.stock[4] = amount;
    c.goods[i] = after;
    return true;
  }
  function construct(g, i) {
    const c = g.s.civic;
    if (!g.town || !c.open || !ok(i, works.length - 1) || c.works[i]) return false;
    const w = works[i];
    if (c.seals < w.seals || g.hall < w.level || !fits(c.goods, w.cost)) return false;
    spend(c.goods, w.cost);
    c.seals -= w.seals;
    c.works[i] = 1;
    return true;
  }
  function celebrate(g) {
    const c = g.s.civic;
    if (!g.town || !c.open || c.festival || !fits(c.goods, festivalCost)) return false;
    spend(c.goods, festivalCost);
    c.festival = c.works[2] ? 6 : 4;
    return true;
  }
  function pack(g, recipe) {
    const c = g.s.civic;
    if (!g.town || !c.open || !ok(recipe, recipes.length - 1) || c.packed !== -1) return false;
    const cost = recipes[recipe].cost;
    if (!fits(c.goods, cost)) return false;
    spend(c.goods, cost);
    c.packed = recipe;
    g.home();
    return true;
  }
  function unpack(g) {
    const c = g.s.civic;
    if (!g.town || !c.open || !recipes[c.packed]) return false;
    const cost = recipes[c.packed].cost;
    if (cost.some((n, i) => n && c.goods[i] + n > room(g.s))) return false;
    cost.forEach((n, i) => (c.goods[i] += n));
    c.packed = -1;
    g.home();
    return true;
  }
  function pier(s) {
    const b = s.civic.south,
      team = roster(s);
    const work = b ? borough.crew(borough.network(b.tiles), team.free) : null;
    return convoy.access(s, team.level(14), work);
  }
  function depart(g) {
    const c = g.s.civic;
    const recipe = c.packed;
    c.packed = -1;
    return recipe;
  }
  // Only changes that affect the fixed streets need a new panorama.
  // Goods, residents on the move and the knight are drawn separately.
  // A town day settles on its last actual shipment. A nearby change of
  // season or end of a feast replaces the static landscape. A cold software
  // renderer shows the live scene during that gap instead of baking a map
  // that will be discarded before the first keypress. Never advance time or
  // predict a route's rewards here.
  function changing(s, period) {
    const c = s.civic;
    if (!c?.open || s.paused || !Number.isFinite(period) || period <= 0) return false;
    if ((c.day + 1) % quarter !== 0 && c.festival !== 1) return false;
    return (pace - c.tick - s.tick) * period <= 8.5;
  }
  function streets(s) {
    const { civic, buildings } = s;
    return JSON.stringify([
      civic.open,
      neighbors.residents.map((_, i) => neighbors.known(s, i)),
      civic.works,
      civic.watch?.active ? civic.watch.crews.map((c) => [c.post, c.rank]) : null,
      civic.paving,
      !!civic.festival,
      buildings.map((b) => [band(b), status(b)]),
    ]);
  }
  function panorama(s, signature = streets(s)) {
    const { buildings, tide, saga } = s;
    const gate = heraldry.worn(s.bastion.device, heraldry.gate);
    // streets() already records the visible tenancy band and work status.
    // A partial rent payment or a rising fire risk changes no masonry.
    // Actual warning lamps travel with the residents, not the terrain.
    const parcels = buildings.map(({ standing, priority, risk, ...shape }) => shape);
    const town = JSON.stringify([
      signature,
      parcels,
      tide.tower,
      tide.tower ? tide.style : 0,
      saga.ship,
      saga.flag,
      saga.crest,
      saga.ending,
    ]);
    return town + "/" + gate + (s.canto?.lamp ? "/beacon/" + s.canto.lamp : "");
  }
  return {
    wheel,
    edictQuote, edictApply, granary,
    commissionWheel: (g, i, level) => wheel.commission(g, roster(g.s), i, level),
    openWheel: (g, i, n) => wheel.open(g, room(g.s), i, n),
    streets,
    panorama,
    changing,
    plans,
    plots,
    street,
    curb,
    crossing,
    key,
    goods,
    shops,
    routeGoods,
    prices: fares,
    seasons,
    homes,
    taxes,
    harvest,
    priority,
    shipsPerLine,
    pace,
    quarter,
    recipes,
    festivalCost,
    works,
    pavingCost,
    initial,
    valid,
    band,
    status,
    season,
    comfort,
    found,
    openingGoods,
    develop: (g, q) => borough.commit(g, q, found),
    fits,
    room,
    roadMap,
    path,
    roster,
    surroundings,
    inspect,
    advance,
    sequence,
    deliveries,
    outlook,
    forecast,
    quote,
    order,
    pave,
    staff,
    setTax,
    collect,
    fulfill,
    trade,
    construct,
    celebrate,
    pack,
    unpack,
    depart,
    pier,
    sail: (g, q) => convoy.sail(g, pier(g.s), q),
    schedule: (g, i, mode, load = 1) => convoy.standingOrder(g, pier(g.s), i, mode, load),
    unload: (g, i, id, q, loss = false) => convoy.liquidate(g, i, id, room(g.s), q, loss),
  };
})();
if (typeof module !== "undefined") module.exports = FrostCivic;
