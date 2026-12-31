"use strict";
// An improvement is a short list of ordinary drawing operations. Roads and
// service radii narrow the search. Only a paid quote and the actual next
// settlement can say which homes benefit from a particular layout.
const FrostQuayWorks = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const G = typeof module !== "undefined" ? require("./grainbook") : FrostGrainbook;
  const count = (rows, check) => rows.filter(check).length;
  const water = (l) => !!l.from[2];
  const fed = (l) => l.open && !B.supper.short(l);
  const urgent = (l, t) => !l.warded && !(t.k === 7 && l.open) && Math.max(l.t.risk, t.risk) >= 78;
  const grades = { 8: "需要浴场", 9: "需要授课" };
  function district(s, q) {
    const c = s.civic;
    const civic = {
      ...c,
      open: true,
      goods: c.open ? c.goods : C.openingGoods(),
      south: { ...(c.south || B.initial()), tiles: q.tiles },
    };
    return { ...s, civic };
  }
  // Read production and assignment notes recorded during the actual
  // shift. Night-end stock alone cannot distinguish a reserve from a
  // stalled oven, nor a closed street from a missed second portion.
  function shortage(work) {
    const short = work.homes.filter((l) => !fed(l));
    if (!short.length) return "";
    if (short.some((l) => l.open && l.from[3])) {
      const ovens = work.stages.filter((l) => l.t.k === 5 && l.open);
      for (const issue of ["缺小麦", "小麦已预留", "面包仓满"]) {
        const oven = ovens.find((l) => l.need.includes(issue));
        if (oven) return B.address(oven.at) + " 面包窑" + (issue === "缺小麦" ? issue : " · " + issue);
      }
      if (short.some((l) => l.need.includes("口粮已预留"))) return "口粮已预留";
      return "面包或鱼未送足";
    }
    const cut = count(short, (l) => !l.linked);
    if (cut) return cut + " 户断路";
    const closed = short.find((l) => l.need.includes("火情停用"));
    if (closed) return B.address(closed.at) + " 火情停用";
    const market = work.stages.find((l) => l.t.k === 3 && !l.open && l.need.length);
    return market ? B.address(market.at) + " 街市" + market.need[0] : "街市配送未到";
  }
  /** @param {object[]} [ops] */
  function week(s, ops = [], route = F.route(s)) {
    const q = B.quote(s, ops);
    if (q.error) return [];
    return G.calendar(district(s, q), route, (c, ledger, season) => {
      const work = ledger.south,
        homes = work.homes;
      return {
        day: c.day,
        season,
        homes: homes.length,
        fed: count(homes, fed),
        served: c.south.last.served,
        relief: count(homes, (l) => l.plate.relief),
        dry: count(homes, (l) => !water(l)),
        wheat: c.goods[0],
        bread: c.goods[1],
        fish: c.goods[6],
        issue: shortage(work),
      };
    });
  }
  function assess(s, q, route) {
    const future = C.outlook(district(s, q), route);
    const ledger = future.result?.ledger;
    const cells = B.ownerMap(q.tiles);
    if (!ledger?.south || !cells) return null;
    const { south: work, ledgers } = ledger;
    const night = future.next.civic.south.last,
      guard = future.next.civic.edict?.last;
    const homes = work.homes;
    const stats = {
      homes: homes.length,
      cut: count(work.stages, (l) => !l.linked),
      served: night.served,
      water: count(homes, water),
      fed: count(homes, fed),
      watch: count(homes, (l) => l.warded),
      bath: count(homes, (l) => l.from[8]),
      school: count(homes, (l) => l.from[9]),
      risk: count(work.stages, (l) => urgent(l, cells[l.at])),
      fire: night.lit,
      hands: work.workers - work.left,
      spare: work.left,
      missing: work.vacancies,
      pop: night.pop,
      relief: count(homes, (l) => l.plate.relief),
      earned: night.ready,
    };
    return { stats, work, cells, ledgers, guard, ready: future.next.civic.edict?.ready ?? 0 };
  }
  // A better total can hide taking supper from someone else or pulling
  // a worker off a shift. Check the paired ledgers and each existing door.
  function compare(a, b) {
    const from = a.stats,
      to = b.stats,
      guard = b.guard;
    if (b.ready < a.ready || to.missing > from.missing || to.fire > from.fire || from.earned & ~to.earned)
      return null;
    if (a.guard && (!guard || ["duty", "trained", "wage"].some((k) => guard[k] < a.guard[k]))) return null;
    if (a.ledgers.some((l, i) => l.food > b.ledgers[i].food || l.delta > b.ledgers[i].delta)) return null;
    const homes = [],
      sites = [];
    for (const l of a.work.stages) {
      const n = b.work.by.get(l.at),
        t = a.cells[l.at],
        home = t.k === 1;
      if (!n || l.team > n.team || (l.open && !n.open) || (!B.danger(l.t) && B.danger(n.t))) return null;
      if (
        home &&
        (l.plate.food > n.plate.food || l.t.h > n.t.h || B.services.some((k) => l.from[k] && !n.from[k]))
      )
        return null;
      if (!home && l.warded && !n.warded && Math.max(t.risk, n.t.risk) >= 78) return null;
      const linked = !l.linked && n.linked,
        safer = urgent(l, t) && n.warded;
      const supplied =
        home &&
        (n.plate.food > l.plate.food || n.t.h > l.t.h || B.services.some((k) => !l.from[k] && n.from[k]));
      if (linked || safer || supplied) (home ? homes : sites).push(l.at);
    }
    if (!from.homes) for (const h of b.work.homes) if (fed(h) && water(h)) homes.push(h.at);
    const diff = (k) => to[k] - from[k];
    const value =
      diff("served") * 26 +
      diff("fed") * 14 +
      diff("water") * 12 +
      diff("watch") * 4 +
      diff("bath") * 5 +
      diff("school") * 5 -
      diff("cut") * 6 -
      diff("risk") * 23 -
      diff("fire") * 65 +
      homes.length;
    return value > 0 && (homes.length || sites.length) ? { homes, sites, value } : null;
  }
  function needs(a, k) {
    const { homes, stages } = a.work;
    if (k === 7)
      return stages.filter(
        (l) =>
          l.linked &&
          !l.warded &&
          !B.curtain.fort(l.t) &&
          ![10, 21].includes(l.t.k) &&
          (urgent(l, a.cells[l.at]) || (l.t.k === 1 && (l.need.includes("需要巡防") || homes.length >= 6)))
      );
    return homes.filter(
      (l) => l.open && (k === 2 ? !water(l) : k === 3 ? !fed(l) && !l.from[3] : l.need.includes(grades[k]))
    );
  }
  // Project the actual road frontage, including every side of a large
  // building. Facing follows an adjacent street on single-square plots.
  function lots(net, k, targets) {
    const f = B.types[k],
      rows = [];
    for (const at of B.ground) {
      if (net.cells[at]) continue;
      for (let r = 0; r < (f.w === f.d ? 1 : 2); r++) {
        const span = B.footprint(at, k, r);
        if (
          span.some((i) => !B.land(i) || net.cells[i]) ||
          (f.waterfront && !span.some((i) => B.options[i].length < 4))
        )
          continue;
        const doors = [
          ...new Set(span.flatMap((i) => B.options[i].filter((j) => net.bridge.cost[j] < 32767))),
        ];
        if (!doors.length) continue;
        let score = 0;
        if (f.radius) {
          const dist = B.distances(net.cells, doors);
          for (const l of targets) {
            const d = Math.min(...l.doors.map((i) => dist.cost[i]));
            if (d <= f.radius * 2)
              score += 40 - d + (k === 7 ? Math.max(l.t.risk, net.cells[l.at].risk) : 0);
          }
          if (!score) continue;
        } else if (k === 5) {
          // Prefer a quiet stretch where the oven won't disturb residents.
          for (const l of net.sites)
            if (l.t.k === 1) {
              const [x, y] = B.xy(l.at);
              if (
                span.some((i) => Math.abs((i % B.width) - x) + Math.abs(Math.floor(i / B.width) - y) <= 2)
              )
                score--;
            }
        }
        const turn = span.length === 1 ? [B.width, 1, -B.width, -1].indexOf(doors[0] - at) : r;
        rows.push({ at, score, op: B.place(at, k, turn) });
      }
    }
    rows.sort((a, b) => b.score - a.score || a.at - b.at);
    // Leave some room for other streets when several frontages tie.
    const chosen = [];
    for (const row of rows) {
      if (!chosen.some((o) => o.at === row.at || B.options[o.at].includes(row.at))) chosen.push(row);
      if (chosen.length === 4) break;
    }
    for (const row of rows) if (chosen.length < 6 && !chosen.includes(row)) chosen.push(row);
    return chosen;
  }
  // If only one empty square still fronts the bridge, using it for a
  // building can seal the district permanently. Quote one extra street
  // instead, and keep a door open for the next improvement.
  function frontage(s, prior, net) {
    const doors = new Set(net.roads.flatMap((i) => B.options[i].filter((j) => !net.cells[j])));
    if (doors.size === 1) {
      const at = [...doors][0];
      if (B.options[at].some((i) => !net.cells[i])) {
        const street = B.place(at);
        const q = B.quote(s, prior.concat(street));
        if (!q.error) return { street, net: B.network(q.tiles) };
      }
    }
    return { street: null, net };
  }
  // One stone saves one half-step. A longer, mostly paved detour can
  // need less iron than the shortest street. Limit the number of edges
  // to the all-stone radius, then minimize actual half-steps within it.
  // Each wave keeps the cheaper predecessor for that depth and location.
  function paving(net, src, targets) {
    const radius = B.reach(src.t) * 2;
    const far = targets.filter((t) => t.doors.every((i) => src.reach[i] > radius));
    if (!far.length) return [];
    const best = new Map(src.doors.map((at) => [at, { at, cost: 0, parent: null }]));
    let wave = new Map(best);
    for (let depth = 0; depth < radius && wave.size; depth++) {
      const next = new Map();
      for (const parent of wave.values()) {
        for (const at of B.options[parent.at]) {
          if (net.bridge.cost[at] === 32767) continue;
          const cost = parent.cost + (net.cells[at].l === 1 ? 2 : 1);
          if ((best.get(at)?.cost ?? Infinity) <= cost) continue;
          next.set(at, { at, cost, parent });
          best.set(at, next.get(at));
        }
      }
      wave = next;
    }
    const choices = [];
    for (const to of far) {
      const end = to.doors
        .map((i) => best.get(i))
        .filter(Boolean)
        .sort((x, y) => x.cost - y.cost)[0];
      if (!end) continue;
      const route = [];
      for (let node = end; node; node = node.parent) route.push(node.at);
      route.reverse();
      const mud = route.slice(1).filter((i) => net.cells[i].l === 1);
      const ops = mud.slice(0, end.cost - radius).map((at) => ({ op: "rise", at, k: net.cells[at].k }));
      choices.push({ ops, k: src.t.k, at: to.at });
    }
    return choices;
  }
  const helps = (k, a, b) =>
    k === 2
      ? b.water > a.water
      : k === 7
        ? b.watch > a.watch || b.risk < a.risk
        : k === 8
          ? b.bath > a.bath
          : k === 9
            ? b.school > a.school
            : b.fed > a.fed;
  /** @param {object[]} [prior] */
  function plan(s, prior = [], route = F.route(s)) {
    const q = B.quote(s, prior);
    /** @typedef {NonNullable<ReturnType<typeof consider>>["offer"]} Offer */
    const report = {
      offers: /** @type {Offer[]} */ ([]),
      locks: /** @type {number[]} */ ([]),
      idle: /** @type {number[]} */ ([]),
      tested: 0,
      issue: q.error,
      blocked: 0,
    };
    if (q.error) return report;
    const a = assess(s, q, route);
    if (!a) return { ...report, issue: "无法核对入夜派工，请检查线路" };
    const net = B.network(q.tiles),
      before = a.stats,
      by = a.work.by,
      hall = s.buildings[0].level;
    const seen = new Set(),
      results = [];
    report.before = before;
    report.day = s.civic.day;
    report.revision = s.civic.south?.revision ?? 0;
    report.draft = q.changed;
    report.hall = hall;
    /** @param {number[]} [path] */
    function consider(kind, ops, at, k = 0, path = [], compareWith = before) {
      const id = JSON.stringify(ops);
      if (!ops.length || seen.has(id)) return;
      seen.add(id);
      const next = B.quote(s, prior.concat(ops));
      if (next.error) {
        report.issue = next.error;
        return;
      }
      if (!next.changed || next.displaced !== q.displaced || next.removed !== q.removed) return;
      report.tested++;
      const b = assess(s, next, route);
      if (!b) return;
      const impact = compare(a, b);
      if (!impact) {
        if (
          b.stats.missing > before.missing ||
          b.work.stages.some((l) => l.team < (by.get(l.at)?.team || 0))
        )
          report.blocked++;
        return;
      }
      if (k && !helps(k, compareWith, b.stats)) return;
      if (kind === "join" || kind === "pave") {
        const target = b.work.by.get(at);
        if (!target?.from[k] || (k === 3 && !fed(target))) return;
      }
      if (kind === "build" || kind === "supply") {
        for (const op of ops) {
          if (!op.k) continue;
          const l = b.work.by.get(op.at);
          if (!l?.open || !(l.targets.length || l.production.length)) return;
        }
      }
      const cost = next.cost.map((n, i) => n - q.cost[i]);
      const weight =
        cost[0] + cost[1] * 2 + cost[2] * 5 + cost[4] + Math.max(0, b.stats.hands - before.hands) * 6;
      const marks = [...new Set(ops.flatMap((o) => B.footprint(o.at, o.k, o.r || 0)))];
      const addresses = new Set([...impact.homes, ...impact.sites]);
      // A new outlet may free an existing one to serve the next block.
      // Draw the routes actually assigned to those families after the job.
      const service = [4, 5, 6].includes(k) ? 3 : k;
      const paths = b.work.walks.filter((w) => w.k === service && addresses.has(w.to)).map((w) => w.path);
      if (path.length) paths.unshift(path);
      const required = Math.max(...ops.map((o) => (o.op === "rise" ? 1 : B.types[o.k].hall)));
      const offer = {
        kind,
        ops,
        at,
        k,
        cost,
        required,
        marks,
        paths,
        payment: next.payment,
        afford: next.afford,
        after: b.stats,
        homes: impact.homes,
        sites: impact.sites,
        score: impact.value / (weight + 14),
      };
      results.push(offer);
      return { offer, q: next, b };
    }
    /** @param {Offer | null} [link] */
    function stones(base, model, link = null) {
      const choices = [];
      for (const k of [2, 3, 7, 8, 9]) {
        const demand = needs(model, k);
        for (const src of base.sites) {
          if (src.t.k !== k || !model.work.by.get(src.at).open) continue;
          const targets =
            link && by.get(src.at)?.linked ? demand.filter((t) => !by.get(t.at)?.linked) : demand;
          choices.push(...paving(base, src, targets));
        }
      }
      choices.sort((x, y) => x.ops.length - y.ops.length);
      for (const pick of choices.slice(0, link ? 3 : 10)) {
        if (link) {
          consider("join", link.ops.concat(pick.ops), pick.at, pick.k, link.paths[0], link.after);
        } else consider("pave", pick.ops, pick.at, pick.k);
      }
    }
    if (q.tiles.length === 1) {
      // Empty ground reuses the existing bridgehead plan and its costs.
      const starter = [...new Map(B.settlement().map((o) => [o.at, o])).values()];
      consider("start", starter, B.gate);
    } else {
      const links = [];
      for (const spot of net.sites) {
        if (spot.linked) continue;
        const path = B.reconnect(net, spot.at),
          ops = path.filter((i) => !net.cells[i]).map((i) => B.place(i));
        if (!ops.length) continue;
        const priority = spot.t.k === 1 ? 2 : [2, 3, 7].includes(spot.t.k) ? 1 : 0;
        links.push({ ops, at: spot.at, path, priority });
      }
      links.sort((x, y) => y.priority - x.priority || x.ops.length - y.ops.length);
      const joined = [];
      for (const l of links.slice(0, 14)) {
        const hit = consider("road", l.ops, l.at, 0, l.path);
        if (hit) joined.push(hit);
      }
      stones(net, a);
      // A connection can put a distant house just outside the service
      // circle. Also quote a complete visit where a few stones suffice.
      joined.sort((x, y) => y.offer.score - x.offer.score);
      for (const hit of joined.slice(0, 3)) stones(B.network(hit.q.tiles), hit.b, hit.offer);
      const front = frontage(s, prior, net);
      for (const k of [2, 3, 7, 8, 9, 6, 5, 4]) {
        const production = [4, 5, 6].includes(k);
        let targets = production ? a.work.homes.filter((l) => l.open && l.from[3] && !fed(l)) : needs(a, k);
        if (!targets.length) continue;
        // A paused shop within range is an existing option. Explain it
        // rather than paying for a duplicate or changing its orders.
        for (const l of a.work.stages) {
          if (l.t.k !== k || !l.linked || l.t.priority || B.danger(a.cells[l.at])) continue;
          const rest = targets.filter((t) => !production && !l.visits.some((v) => v.at === t.at));
          if (rest.length < targets.length) report.idle.push(l.at);
          targets = rest;
        }
        if (!targets.length) continue;
        if (B.types[k].hall > hall) {
          report.locks.push(k);
          continue;
        }
        if (k === 4 && !a.work.stages.some((l) => l.open && l.t.k === 5)) continue;
        for (const lot of lots(front.net, k, targets)) {
          consider("build", front.street ? [front.street, lot.op] : [lot.op], lot.at, k);
        }
      }
      // An empty pantry and no distribution route cannot be fixed by
      // either building alone. Try short supply chains only when no single
      // job actually puts another complete portion on a family's table.
      const hungry = a.work.homes.filter((l) => l.open && !fed(l));
      if (hungry.length && !results.some((o) => o.after.fed > before.fed)) {
        const recipes = hungry.some((l) => l.from[3])
          ? [[4, 5]]
          : [
              [3, 6],
              [3, 5],
              [3, 4, 5],
            ];
        for (const recipe of recipes) {
          if (recipe.some((k) => a.work.stages.some((l) => l.t.k === k && l.linked && !l.t.priority)))
            continue;
          if (recipe.reduce((n, k) => n + B.types[k].jobs, 0) > before.spare) continue;
          let options = /** @type {ReturnType<typeof B.place>[][]} */ ([[]]);
          for (const k of recipe) {
            options = options
              .flatMap((ops) => {
                const draft = prior.concat(ops),
                  step = B.quote(s, draft);
                if (step.error) return [];
                const edge = frontage(s, draft, B.network(step.tiles));
                const work = edge.street ? ops.concat(edge.street) : ops;
                return lots(edge.net, k, hungry)
                  .slice(0, 2)
                  .map((l) => work.concat(l.op));
              })
              .slice(0, 3);
          }
          for (const ops of options) {
            const first = ops.find((o) => o.k);
            if (first) consider("supply", ops, first.at, first.k);
          }
        }
      }
    }
    // Distinct trade-offs first. Cycling should not start with six adjacent
    // lots that send the same water to the same three families.
    results.sort((x, y) => Number(y.afford) - Number(x.afford) || y.score - x.score);
    const families = new Set();
    for (const o of results) {
      const family = o.kind + "/" + o.k;
      if (families.has(family)) continue;
      families.add(family);
      report.offers.push(o);
    }
    if (report.offers.length < 6)
      for (const o of results) {
        if (
          report.offers.includes(o) ||
          report.offers.some(
            (p) =>
              p.kind === o.kind &&
              p.k === o.k &&
              p.homes.join() === o.homes.join() &&
              p.sites.join() === o.sites.join()
          )
        )
          continue;
        report.offers.push(o);
        if (report.offers.length === 6) break;
      }
    return report;
  }
  return { plan, week };
})();
if (typeof module !== "undefined") module.exports = FrostQuayWorks;
