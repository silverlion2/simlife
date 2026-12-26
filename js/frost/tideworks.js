"use strict";
// North-west bascule bridge. Construction, lever settings, traffic and
// withdrawals all use the same save. Nothing here depends on a render clock.
const FrostTideworks = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const validInt = (v, max, min = 0) => Number.isInteger(v) && v >= min && v <= max;
  const index = (i) => validInt(i, 2);
  const triple = (v, test) => Array.isArray(v) && v.length === 3 && [0, 1, 2].every((i) => test(v[i], i));
  const MAX = 999999999;
  const frames = [
    { name: "松梁", type: "层叠木拱", moment: 8, tint: "#a0dfb0" },
    { name: "铸肋", type: "交叉铁桁", moment: 15, tint: "#ffbd84" },
    { name: "晶索", type: "星纹吊索", moment: 12, tint: "#aabfff" },
  ];
  const shifts = [
    { name: "民生", vehicle: "粮车", pair: [8, 9], routes: [0], load: 15, addition: "丰穗货棚", goods: 3 },
    { name: "军需", vehicle: "辎重", pair: [4, 1], routes: [1], load: 26, addition: "铜甲门楼", goods: 5 },
    {
      name: "互市",
      vehicle: "商船",
      pair: [10, 14],
      routes: [2, 3],
      load: 18,
      addition: "领航灯亭",
      goods: 7,
    },
  ];
  const baskets = [
    { kind: 1, qty: 3 },
    { kind: 3, qty: 2 },
    { kind: 5, qty: 2 },
    { kind: 6, qty: 3 },
  ];
  const initial = () => ({
    version: 1,
    stage: 0,
    frame: 0,
    weight: 1,
    hook: 1,
    // A stowed bridge leaf retains its calibrated lever setting.
    rigs: [0, 0, 0],
    shift: 0,
    load: [0, 0, 0],
    delivered: [0, 0, 0],
    built: [0, 0, 0],
  });
  const capacity = (w, i) => 3 + 2 * w.built[i];
  const balanced = (i, weight, hook) =>
    index(i) && validInt(weight, 5, 1) && validInt(hook, 4, 1) && weight * hook === frames[i].moment;
  function valid(s) {
    const w = s.tideworks;
    if (!w || w.version !== 1 || !validInt(w.stage, 3) || !index(w.frame) || !index(w.shift)) return false;
    if (!validInt(w.weight, 5, 1) || !validInt(w.hook, 4, 1)) return false;
    if (w.stage < 2 && (w.weight !== 1 || w.hook !== 1)) return false;
    if (w.stage >= 2 && !s.civic?.open) return false;
    const open = w.stage === 3;
    if (!open && w.shift !== 0) return false;
    if (!triple(w.delivered, (n) => validInt(n, open ? MAX : 0))) return false;
    if (!triple(w.built, (n, i) => validInt(n, w.delivered[i] >= 3 ? 1 : 0))) return false;
    if (!triple(w.load, (n, i) => validInt(n, open ? capacity(w, i) * shifts[i].load : 0))) return false;
    if (
      !triple(
        w.rigs,
        (n, i) => n === 0 || (open && validInt(n, 54) && balanced(i, Math.floor(n / 10), n % 10)),
      )
    )
      return false;
    return !open || w.rigs[w.frame] === 10 * w.weight + w.hook;
  }
  // A bill is a list of typed, unique line items. Validate the whole bill
  // before touching either stockpile. A stale confirmation never spends half.
  function bill(s, step, i = s.tideworks.frame) {
    const stock = (id, qty) => ({ kind: "stock", id, qty, have: s.stock[id] });
    const goods = (id, qty) => ({ kind: "goods", id, qty, have: s.civic.goods[id] });
    const loot = (id, qty) => ({ kind: "loot", id, qty, have: s.company.loot[id] });
    if (!index(i)) return [];
    switch (step) {
      case 0:
        return [stock(0, 18), stock(1, 8)];
      case 1:
        return [stock(0, 12), stock(1, 12), stock(3, 1), loot(i, 4), goods(C.routeGoods[i], 2)];
      case 2:
        return [loot(3, 3), { kind: "glass", id: 0, qty: 2, have: s.tide.glass }];
      case 3:
        return [...bill(s, 1, i), ...bill(s, 2, i)];
      case 4:
        return [stock(0, 30), stock(1, 20), stock(3, 2), goods(shifts[i].goods, 3)];
      default:
        return [];
    }
  }
  const affordable = (lines) => lines.length > 0 && lines.every((p) => p.have >= p.qty);
  function pay(s, lines) {
    if (!affordable(lines)) return false;
    for (const p of lines) {
      if (p.kind === "glass") s.tide.glass -= p.qty;
      else if (p.kind === "goods") s.civic.goods[p.id] -= p.qty;
      else if (p.kind === "loot") s.company.loot[p.id] -= p.qty;
      else s.stock[p.id] -= p.qty;
    }
    return true;
  }
  // Drawing-board revisions are free. After commissioning only previously
  // built, balanced spans can be reinstalled without a new bill.
  function choose(g, i) {
    const w = g.s.tideworks;
    if (!g.town || !index(i) || i === w.frame || w.stage === 2) return false;
    if (w.stage === 3) {
      if (!w.rigs[i]) return false;
      w.weight = Math.floor(w.rigs[i] / 10);
      w.hook = w.rigs[i] % 10;
    }
    w.frame = i;
    return true;
  }
  function build(g, step, i) {
    const s = g.s,
      w = s.tideworks;
    if (!g.town || step !== w.stage || !validInt(step, 1) || i !== w.frame) return false;
    if ((step === 1 && !s.civic.open) || !pay(s, bill(s, step, i))) return false;
    w.stage++;
    return true;
  }
  function adjust(g, weight, hook) {
    const w = g.s.tideworks;
    if (!g.town || w.stage !== 2 || !validInt(weight, 5, 1) || !validInt(hook, 4, 1)) return false;
    w.weight = weight;
    w.hook = hook;
    return true;
  }
  function commission(g, i, weight, hook) {
    const s = g.s,
      w = s.tideworks;
    if (!g.town || w.stage < 2 || !balanced(i, weight, hook) || w.rigs[i]) return false;
    if (w.stage === 2 && (i !== w.frame || weight !== w.weight || hook !== w.hook)) return false;
    if (!pay(s, bill(s, w.stage, i))) return false;
    if (w.stage === 2) w.shift = i;
    w.stage = 3;
    w.frame = i;
    w.rigs[i] = 10 * weight + hook;
    w.weight = weight;
    w.hook = hook;
    return true;
  }
  // Freight rates depend on permanent infrastructure and staffing orders,
  // never today's delivery, weather or a temporary watch closure. This also
  // keeps a batched offline trip equivalent to the same individual victories.
  function link(s, i, roads) {
    const pair = shifts[i].pair;
    const sites = (type) => s.buildings.filter((b) => b.type === type && C.status(b) > 0);
    const first = sites(pair[0]),
      second = sites(pair[1]);
    if (!first.length || !second.length) return null;
    roads ??= C.roadMap(s.civic.paving);
    const candidates = first.flatMap(({ site: from }) =>
      second.map(({ site: to }) => ({
        from,
        to,
        cost: roads.cost[from][to],
        path: roads.route(from, to),
      })),
    );
    return candidates.sort((a, b) => a.cost - b.cost || a.from - b.from || a.to - b.to)[0];
  }
  // A single itinerary is shared by the planning chart and the street
  // porter. The bridge ramp leaves the existing north-west kerb.
  const approach = C.plots.findIndex((p) => p.x === -15.2 && p.z === -13.3);
  function itinerary(s, i) {
    if (!index(i) || !s.civic.open) return null;
    const roads = C.roadMap(s.civic.paving);
    const road = link(s, i, roads);
    if (!road) return null;
    const quay = roads.route(road.to, approach);
    const nodes = road.path.concat(quay.slice(1));
    return { ...road, quay, nodes };
  }
  const ready = (w, i = w.shift) => Math.floor(w.load[i] / shifts[i].load);
  const routeOf = (s) => (s.tide.sailing ? 3 : s.route);
  function inspect(s, i, route = routeOf(s), roads = undefined) {
    const w = s.tideworks,
      shift = shifts[i];
    const road = link(s, i, roads);
    const matching = route === shift.routes[0] || route === shift.routes[1];
    const nearby = !!road && road.cost <= 6;
    const paved = !!road && road.cost <= 3;
    const pace = 1 + Number(matching) + Number(w.frame === i) + Number(nearby) + Number(paved) + w.built[i];
    const cap = capacity(w, i),
      count = ready(w, i),
      full = count >= cap;
    const next = full ? 0 : Math.ceil(((count + 1) * shift.load - w.load[i]) / pace);
    return { road, matching, nearby, paved, pace, cap, count, full, next };
  }
  function assign(g, i) {
    const w = g.s.tideworks;
    if (!g.town || w.stage !== 3 || !index(i) || w.shift === i) return false;
    w.shift = i;
    return true;
  }
  function advance(s, route, n) {
    const w = s.tideworks;
    if (s.paused || w?.stage !== 3 || !validInt(route, 3) || !validInt(n, MAX, 1)) return 0;
    const i = w.shift,
      max = capacity(w, i) * shifts[i].load;
    if (w.load[i] >= max) return 0;
    const before = ready(w);
    w.load[i] = Math.min(max, w.load[i] + n * inspect(s, i, route).pace);
    return ready(w) - before;
  }
  function improve(g, i) {
    const s = g.s,
      w = s.tideworks;
    if (!g.town || w.stage !== 3 || !index(i) || w.built[i] || w.delivered[i] < 3) return false;
    if (!inspect(s, i).nearby || !pay(s, bill(s, 4, i))) return false;
    w.built[i] = 1;
    return true;
  }
  function problem(s, i, option, source = -1) {
    const w = s.tideworks;
    if (w.stage !== 3 || !index(i) || !validInt(option, 3) || w.delivered[i] >= MAX) return "货单无效";
    if (i === 0) {
      const { kind, qty } = baskets[option];
      if (s.civic.goods[kind] + qty > C.room(s)) return "腾出仓位";
    } else if (i === 1) {
      if (s.civic.packed !== -1) return "已带军需";
    } else {
      if (!validInt(source, 3) || source === option) return "另选货物";
      if (s.company.loot[source] < 4) return "原料不足";
      if (s.company.loot[option] > MAX - 3) return "库存已满";
    }
    return ready(w, i) ? "" : "等待到港";
  }
  // The posted delivery serial makes a repeated activation idempotent even
  // when several loads are waiting. A military consignment IS a normal ration
  // with the usual one-run lifetime and ingredient refund, never a second buff.
  function deliver(g, i, option, source, serial) {
    const s = g.s,
      w = s.tideworks;
    if (!g.town || problem(s, i, option, source) || serial !== w.delivered[i]) return false;
    w.load[i] -= shifts[i].load;
    w.delivered[i]++;
    if (i === 0) {
      const { kind, qty } = baskets[option];
      s.civic.goods[kind] += qty;
    } else if (i === 1) {
      s.civic.packed = option;
      g.home();
    } else {
      s.company.loot[source] -= 4;
      s.company.loot[option] += 3;
    }
    return true;
  }
  return {
    frames,
    shifts,
    baskets,
    initial,
    valid,
    bill,
    affordable,
    choose,
    build,
    adjust,
    balanced,
    commission,
    inspect,
    ready,
    itinerary,
    capacity,
    assign,
    advance,
    improve,
    problem,
    deliver,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTideworks;
