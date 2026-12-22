"use strict";
// Fire watch, infirmary and street masons all work on the delivery graph.
// No random rolls or wall time. The same night can be inspected, stepped
// in the foreground, or settled as part of an offline voyage.
const FrostWatch = (() => {
  const max = 999999999;
  const ok = (x, limit = max) => Number.isInteger(x) && x >= 0 && x <= limit;
  const triple = (a, limit = max) => Array.isArray(a) && a.length === 3 && a.every((v) => ok(v, limit));
  const add = (a, b) => Math.min(max, a + b);
  const services = [
    {
      name: "防火队",
      risk: "火险",
      alarm: "失火",
      supply: 5,
      benefit: [11, 1],
      post: "引水塔、铁匠铺",
      title: "铜泵水车",
      tint: "#ffad68",
    },
    {
      name: "医护队",
      risk: "疫疾",
      alarm: "隔离",
      supply: 7,
      benefit: [10, 5],
      post: "市集、炼金塔",
      title: "巡回药房",
      tint: "#83e2bc",
    },
    {
      name: "修缮队",
      risk: "损耗",
      alarm: "封修",
      supply: 3,
      benefit: [14, 4],
      post: "商栈、矿场",
      title: "绞盘工车",
      tint: "#91ccfc",
    },
  ];
  const empty = () => [0, 0, 0];
  const state = (site) => ({
    version: 1,
    active: true,
    crews: services.map(() => ({ post: site, end: -1, rank: 0 })),
    nights: 0,
    safe: 0,
    streak: 0,
    incidents: empty(),
    averted: empty(),
    yesterday: { alarms: empty(), saved: empty(), bonus: 0, seal: 0 },
  });
  const clone = (w) =>
    w
      ? {
          ...w,
          crews: w.crews.map((t) => ({ ...t })),
          incidents: w.incidents.slice(),
          averted: w.averted.slice(),
          yesterday: { ...w.yesterday, alarms: w.yesterday.alarms.slice(), saved: w.yesterday.saved.slice() },
        }
      : null;
  const current = (b, i) => b?.risk?.[i] || 0;
  const crisis = (b) => b?.risk?.findIndex((n) => n >= 100) ?? -1;
  const closed = (b) => crisis(b) >= 0;
  function valid(s, plots) {
    const c = s.civic,
      w = c.watch;
    if (w === null) return s.buildings.every((b) => b.risk === undefined);
    const usable = (i) => ok(i, plots.length - 1) && plots[i].need <= s.buildings[0].level;
    if (
      !w ||
      !c.open ||
      s.buildings[0].level < 2 ||
      w.version !== 1 ||
      typeof w.active !== "boolean" ||
      !Array.isArray(w.crews) ||
      w.crews.length !== 3 ||
      !w.crews.every((t) => t && usable(t.post) && (t.end === -1 || usable(t.end)) && ok(t.rank, 3)) ||
      !ok(w.nights, c.day) ||
      !ok(w.safe, w.nights) ||
      !ok(w.streak, w.safe) ||
      !triple(w.incidents) ||
      !triple(w.averted)
    )
      return false;
    const y = w.yesterday;
    if (
      !y ||
      !triple(y.alarms, plots.length) ||
      !triple(y.saved, plots.length) ||
      !ok(y.bonus) ||
      !ok(y.seal, 1)
    )
      return false;
    for (let i = 0; i < 3; i++) if (y.alarms[i] > w.incidents[i] || y.saved[i] > w.averted[i]) return false;
    return s.buildings.every(
      (b) => b.risk === undefined || (triple(b.risk, 101) && b.risk.filter((n) => n >= 100).length <= 1),
    );
  }
  const running = (s) => !!s.civic.watch?.active;
  function charter(g, expected) {
    const { s } = g,
      c = s.civic,
      w = c.watch;
    if (
      !g.town ||
      !c.open ||
      g.hall < 2 ||
      ![-1, 0, 1].includes(expected) ||
      expected !== (w ? Number(w.active) : -1)
    )
      return false;
    if (!w) c.watch = state(s.buildings[0].site);
    else w.active = !w.active;
    return true;
  }
  function exposure(s, b, service, season) {
    const c = s.civic,
      i = b.site,
      t = b.type;
    const dry = !service.water[i],
      paved = c.paving[i];
    const heat = [1, 9, 13].includes(t) && (b.priority ?? 1) ? 7 : t === 8 ? 3 : 0;
    const home = t === 2;
    const residents = home ? Math.floor((b.standing || 0) / 4) + b.level : 0;
    const chilled = season === 3 ? 4 : 0;
    const fire = Math.max(
      1,
      3 + heat + (season === 1 ? 4 : 0) + (dry ? 4 : 0) - 2 * paved - Number(!!c.works[0]),
    );
    const sickness = Math.max(
      1,
      2 +
        residents +
        (dry ? 4 : 0) +
        (season === 1 ? 2 : 0) +
        (t === 10 || t === 14 ? 3 : 0) +
        (home ? service.amenities[i].noise + (!service.market[i] ? 3 : 0) : 0) -
        paved,
    );
    const wear = Math.max(1, 2 + b.level + chilled + (t === 14 || t === 4 || t === 13 ? 4 : 0) - 2 * paved);
    return [fire, sickness, wear].map((n) => Math.max(1, Math.round(n * 0.65)));
  }
  function radius(s, id, post = s.civic.watch.crews[id].post) {
    const crew = s.civic.watch.crews[id];
    const home = s.buildings.find((b) => b.site === post);
    const bonus = home && services[id].benefit.includes(home.type) ? 4 : 0;
    return 16 + crew.rank * 4 + bonus;
  }
  const power = (crew) => 23 + crew.rank * 8;
  function schedule(s, roads, service, season) {
    if (!running(s)) return null;
    const w = s.civic.watch;
    const lots = [...s.buildings].sort((a, b) => a.site - b.site);
    const risk = lots.map((b) => ({ b, site: b.site, flow: exposure(s, b, service, season) }));
    const patrols = w.crews.map((crew, i) => {
      const { post, end, rank } = crew;
      const range = radius(s, i);
      const fixed = end !== -1 && roads.cost[post][end] <= range;
      let best = -1,
        chosen = post;
      // A direct stop serves the frontage. Trained patrols can also use
      // the alley between two paved, adjacent lots without a detour.
      const coverage = (nodes) =>
        risk.filter(
          ({ site }) => nodes.includes(site) || (rank >= 1 && nodes.some((n) => roads.cost[n][site] <= 2)),
        );
      for (const target of fixed ? [end] : risk.map((a) => a.site)) {
        const cost = roads.cost[post][target];
        if (cost > range) continue;
        const served = coverage(roads.route(post, target));
        let score = -cost * 0.12;
        for (const { b, flow } of served) {
          const n = current(b, i);
          if (n >= 100) score += 30000;
          else if (!closed(b)) {
            const next = n + flow[i];
            score += next * next + (next >= 100 ? 10000 : 0);
          }
        }
        if (score > best || fixed) {
          best = score;
          chosen = target;
        }
      }
      const nodes = roads.route(post, chosen);
      return {
        id: i,
        from: post,
        to: chosen,
        nodes,
        sites: coverage(nodes).map((q) => q.site),
        cost: roads.cost[post][chosen],
        range,
        fixed,
        level: rank,
      };
    });
    return { risk, patrols };
  }
  function advance(s, roads, service, season, taxes) {
    const plan = schedule(s, roads, service, season);
    if (!plan) return null;
    const c = s.civic,
      w = c.watch;
    const saved = empty(),
      alarms = empty();
    const incidents = [];
    let working = true;
    for (const { b, site, flow } of plan.risk) {
      const prev = crisis(b);
      if (prev >= 0) working = false;
      const next = flow.map((rise, i) => {
        const visited = plan.patrols[i].sites.includes(site);
        const n = current(b, i);
        if (n >= 100) {
          if (visited) saved[i]++;
          return visited ? 0 : n === 101 ? 100 : 12;
        }
        const demand = n + rise;
        if (visited && demand >= 100) saved[i]++;
        return visited ? Math.max(0, demand - power(w.crews[i])) : demand;
      });
      // Only one closure per lot. The runner-up remains at risk. Spread
      // later using this common snapshot so building order never helps.
      const peak = Math.max(...next);
      const reason = prev < 0 && peak >= 100 ? next.indexOf(peak) : -1;
      b.risk = next.map((n, i) => (i === reason ? 101 : prev === i ? n : Math.min(99, n)));
      if (reason >= 0) {
        working = false;
        alarms[reason]++;
        incidents.push({ site, id: reason });
      }
    }
    for (const alarm of incidents)
      for (const { b, site } of plan.risk) {
        if (site === alarm.site || closed(b) || roads.route(alarm.site, site).length !== 2) continue;
        // A paved street checks the spread of sparks and gives access to
        // clean water. A visit that night already covered the frontage.
        if (plan.patrols[alarm.id].sites.includes(site)) continue;
        const n = c.paving[site] ? 3 : 9;
        b.risk[alarm.id] = Math.min(99, b.risk[alarm.id] + n);
      }
    w.nights = add(w.nights, 1);
    const eligible = working && s.buildings.length >= 4 && s.buildings.some((b) => b.type === 2);
    let bonus = 0,
      seal = 0;
    if (eligible) {
      w.streak = add(w.streak, 1);
      if (w.safe < max && w.safe % 5 === 4 && c.seals < max) {
        c.seals++;
        seal = 1;
      }
      w.safe = add(w.safe, 1);
      bonus = Math.min(max - c.bank, Math.ceil(taxes * 0.2) + Math.min(w.streak, 6));
      c.bank += bonus;
    } else w.streak = 0;
    w.incidents = w.incidents.map((n, i) => add(n, alarms[i]));
    w.averted = w.averted.map((n, i) => add(n, saved[i]));
    w.yesterday = { alarms, saved, bonus, seal };
    return plan;
  }

  // Only explicit commands spend cargo. A quoted drill cannot be submitted
  // twice even when the player still has enough materials for another rank.
  function deploy(g, id, site, post, plots, roads) {
    const s = g.s;
    if (!g.town || !running(s) || !ok(id, 2) || typeof post !== "boolean") return false;
    const crew = s.civic.watch.crews[id];
    if (!post && site === -1) {
      if (crew.end === -1) return false;
      crew.end = -1;
      return true;
    }
    if (!ok(site, plots.length - 1) || g.hall < plots[site].need) return false;
    if (post) {
      if (crew.post === site) return false;
      crew.post = site;
      crew.end = -1;
      return true;
    }
    if (crew.end === site || roads.cost[crew.post][site] > radius(s, id)) return false;
    crew.end = site;
    return true;
  }
  function cost(id, rank) {
    if (!ok(id, 2) || !ok(rank, 2)) return null;
    return { item: services[id].supply, goods: [2, 4, 6][rank], seals: [0, 2, 5][rank] };
  }
  function train(g, id, rank) {
    const recipe = cost(id, rank);
    if (!recipe || !g.town || !running(g.s)) return false;
    const c = g.s.civic,
      crew = c.watch.crews[id];
    if (crew.rank !== rank || c.goods[recipe.item] < recipe.goods || c.seals < recipe.seals) return false;
    c.goods[recipe.item] -= recipe.goods;
    c.seals -= recipe.seals;
    crew.rank++;
    return true;
  }
  function help(g, id, site) {
    if (!g.town || !running(g.s) || !ok(id, 2) || !ok(site)) return false;
    const b = g.s.buildings.find((o) => o.site === site);
    const c = g.s.civic,
      item = services[id].supply;
    if (!b || !current(b, id) || c.goods[item] < 1) return false;
    c.goods[item]--;
    b.risk[id] = 0;
    return true;
  }
  return {
    services,
    valid,
    current,
    crisis,
    closed,
    clone,
    running,
    charter,
    exposure,
    radius,
    power,
    schedule,
    advance,
    deploy,
    cost,
    train,
    help,
  };
})();
if (typeof module !== "undefined") module.exports = FrostWatch;
