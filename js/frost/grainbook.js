"use strict";
// Seven actual settlements including route changes, closures and staff
// turnover. The drawer displays these rows without rerunning gameplay.
const FrostGrainbook = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const L = B.larder;
  const policy = (t) => ({ plan: t.plan ?? 0, dest: t.dest ?? 0, keep: t.keep ?? 0 });
  const changed = (t, p) => Object.keys(policy(t)).some((k) => p[k] !== policy(t)[k]);
  // Read each settlement before the next one changes the same cloned
  // lots. Both the warehouse and improvement desk follow signed detours,
  // including legs which end part-way through the first day.
  function calendar(s, route, read, prepare = (_town) => true) {
    if (!s.civic.open || !s.civic.south || !Number.isInteger(route) || route < 0 || route > 3) return [];
    const sim = C.sequence({ buildings: s.buildings, civic: s.civic, neighbors: s.neighbors });
    const c = sim.next.civic;
    if (!prepare(c)) return [];
    const rows = [];
    const legs = C.deliveries(s, route);
    for (let i = 0; i < 7; i++) {
      const season = C.season(c);
      let ledger;
      do {
        const leg = legs[0];
        if (!leg || !Number.isInteger(leg.route) || leg.route < 0 || leg.route > 3) return [];
        const n = Math.min(C.pace - c.tick, leg.remaining);
        if (n > 0) ledger = sim.arrive(leg.route, n)?.ledger;
        leg.remaining -= n;
        if (leg.remaining <= 0) legs.shift();
      } while (c.tick || !ledger);
      rows.push(read(c, ledger, season));
    }
    return rows;
  }
  function week(s, route, at, draft) {
    const prepare = (c) => {
      const tile = c.south.tiles.find((q) => q.at === at && q.k === 20);
      if (!tile) return false;
      if (draft) Object.assign(tile, draft);
      return true;
    };
    return calendar(
      s,
      route,
      (c, ledger, season) => {
        const town = ledger.south,
          l = town.by.get(at),
          tile = l.t;
        const hungry = town.homes.filter(B.supper.short).length + c.last.hungry;
        const runs = l.granary.runs;
        return {
          day: c.day,
          season,
          open: l.open,
          team: l.team,
          issues: l.need.slice(),
          delivered: L.stats(tile),
          stock: L.food(tile),
          ale: L.amount(tile, 2),
          need: ledger.ledgers.filter((h) => h.missing.includes("配送")).length,
          reserve: c.goods[1] + c.goods[6],
          hungry,
          guards: c.edict?.ready ?? 0,
          favor: c.edict?.favor ?? null,
          serving: town.homes.filter((h) => !B.supper.short(h) && h.from[2]).length,
          runs: runs.map((run) => ({ ...run, path: run.path.slice() })),
        };
      },
      prepare
    );
  }
  // A first street can be played from a founding inventory. In an
  // occupied town suggest a single roadside lot within reach of as
  // many unserved front doors as possible. Always preserve existing lots.
  function starter() {
    const i = B.index;
    return [
      B.place(i(8, 1)),
      B.place(i(8, 2)),
      B.place(i(8, 3)),
      B.place(i(7, 1), 1),
      B.place(i(7, 2), 1),
      B.place(i(9, 1), 2),
      B.place(i(8, 4), 20, 2),
    ];
  }
  function homestead(s) {
    if ((s.civic.south?.tiles.length || 1) !== 1) return [];
    const p = (x, y, k = 0, r = 0) => B.place(B.index(x, y), k, r);
    // A covered lane. The mill stays beyond the homes' two-lot noise
    // radius. Walking distances are short enough for a single patrol.
    const ops = [
      p(8, 1),
      p(8, 2),
      p(8, 3),
      p(8, 4),
      p(8, 5),
      p(7, 1, 1),
      p(7, 2, 1),
      p(9, 1, 2),
      p(9, 2, 4, 3),
      p(7, 5, 5, 1),
      p(7, 0, 7),
      p(9, 0, 3),
      p(9, 4, 20, 3),
    ];
    return B.quote(s, ops).error ? [] : ops;
  }
  function site(s) {
    const tiles = s.civic.south?.tiles || B.initial().tiles;
    if (tiles.length === 1) return starter();
    const net = B.network(tiles),
      c = net.cells,
      frontage = new Set(net.roads);
    const work = B.crew(net, C.roster(s).free);
    const list = [];
    for (const at of B.ground) {
      if (c[at]) continue;
      for (const r of [0, 1]) {
        const pair = B.footprint(at, 20, r);
        if (pair.length !== 2 || pair.some((i) => !B.land(i) || c[i])) continue;
        let face = -1,
          dist = Infinity;
        const doors = new Set();
        for (const i of pair)
          for (const j of B.options[i]) {
            if (!frontage.has(j)) continue;
            doors.add(j);
            const delta = j - i;
            let turn = delta === B.width ? 0 : delta === 1 ? 1 : delta === -1 ? 3 : 2;
            if ((turn & 1) !== r) turn = r;
            const weight =
              net.bridge.cost[j] + ((r ? Math.abs(delta) === 1 : Math.abs(delta) > 1) ? 0 : 13);
            if (weight >= dist) continue;
            face = turn;
            dist = weight;
          }
        if (face < 0) continue;
        const walk = B.distances(c, Array.from(doors));
        let rank = dist * 0.22;
        for (const l of work.homes) {
          const gap = Math.min(...l.doors.map((i) => walk.cost[i])) / 2;
          if (gap <= B.types[20].radius) rank -= (l.from[3] ? 1 : 4) * (1 - gap / 12);
        }
        list.push({ at, face, rank });
      }
    }
    if (!list.length) return [];
    const { at, face } = list.sort((a, b) => a.rank - b.rank || a.at - b.at)[0];
    const ops = [B.place(at, 20, face)];
    return B.quote(s, ops).error ? [] : ops;
  }
  // Find a vacant frontage, then replay tonight with the extra job.
  // A missing cart may instead mean an empty shelf, a closed shop or
  // an exhausted crew. None of those is fixed by building another shop.
  function marketOffer(s) {
    const c = s.civic, b = c.south;
    if (!c.open || !b?.tiles.some((t) => t.k === 20) || !C.fits(s.stock, B.types[3].cost)) return null;
    const net = B.network(b.tiles);
    const work = B.crew(net, C.roster(s).free);
    if (work.vacancies || work.left < B.types[3].jobs || !work.stages.some((l) => l.t.k === 20 && l.open))
      return null;
    const closed = work.stages.filter((l) => l.t.k === 3 && !l.open);
    const unserved = work.homes.filter((h) =>
      h.open && h.from[2] && !h.from[3] && !closed.some((l) => l.visits.some((v) => v.at === h.at))
    );
    if (!unserved.length) return null;
    const route = F.route(s);
    const actual = C.outlook(s, route);
    const old = actual.result?.ledger?.south;
    if (!old) return null;
    const targets = unserved.filter((h) => B.supper.short(old.by.get(h.at)));
    if (!targets.length) return null;
    const candidates = [];
    const roads = new Set(net.roads);
    for (const at of B.ground) {
      if (net.cells[at]) continue;
      const doors = B.options[at].filter((i) => roads.has(i));
      if (!doors.length) continue;
      const { cost } = B.distances(net.cells, doors);
      const walk = targets.map((h) => Math.min(...h.doors.map((i) => cost[i])))
        .filter((n) => n <= 2 * B.types[3].radius);
      if (!walk.length) continue;
      const door = doors.sort((a, b) => net.bridge.cost[a] - net.bridge.cost[b] || a - b)[0];
      const turn = [B.width, 1, -B.width, -1].indexOf(door - at);
      candidates.push({
        at, turn, reach: Math.min(walk.length, B.capacity({ k: 3, l: 1 })),
        steps: walk.reduce((a, n) => a + n, 0), entry: net.bridge.cost[door],
      });
    }
    candidates.sort((a, b) => b.reach - a.reach || a.steps - b.steps || a.entry - b.entry || a.at - b.at);
    for (const { at, turn } of candidates) {
      const ops = [B.place(at, 3, turn)], q = B.quote(s, ops);
      if (q.error || !q.afford) continue;
      const draft = { ...s, civic: { ...c, south: { ...b, tiles: q.tiles } } };
      const plan = C.outlook(draft, route);
      const next = plan.result?.ledger?.south;
      if (!next) continue;
      const shop = next.by.get(at);
      // Joint funding issues the garrison's wages after the southern
      // counter. Do not offer a meal at the expense of a staffed gate.
      if (!shop?.open || (plan.next.civic.edict?.ready ?? 0) < (actual.next.civic.edict?.ready ?? 0)) continue;
      if (old.homes.some((h) => next.by.get(h.at).plate.food < h.plate.food)) continue;
      const homes = targets.map((h) => h.at).filter((i) => {
        const h = next.by.get(i);
        return h.from[3] === shop && !B.supper.short(h) && !!h.from[2];
      });
      if (homes.length) return { ops, at, homes, team: shop.team, cost: q.payment };
    }
    return null;
  }
  const market = (s) => marketOffer(s)?.ops ?? [];
  const total = (rows, k) => rows.reduce((n, row) => n + row[k], 0);
  const moves = (q) => q.reduce((n, r) => n + r.amount, 0);
  function activity(rows) {
    let sent = 0,
      received = 0;
    for (const day of rows)
      for (const run of day.runs) {
        if (run.way === "load") received += run.amount;
        else sent += run.amount;
      }
    return { hungry: total(rows, "hungry"), guards: total(rows, "guards"), sent, received };
  }
  const regions = { tap: "老城酒席", watch: "桥头闸卫", old: "老城居民", home: "住户", load: "公库入仓" };
  const trip = (run) =>
    (run.way === "home" ? B.address(run.to) + " 住户" : regions[run.way]) +
    " · " +
    L.names[L.kinds.indexOf(run.kind)] +
    " ×" +
    run.amount;
  return { calendar, week, site, homestead, market, marketOffer, policy, changed, moves, activity, trip };
})();
if (typeof module !== "undefined") module.exports = FrostGrainbook;
