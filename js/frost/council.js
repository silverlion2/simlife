"use strict";
// Residents propose changes to the player's current drawing. Suggestions
// own no production, resources or construction privilege. They enter the
// same editable history and the same review as hand-drawn streets.
const FrostCouncil = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const W = typeof module !== "undefined" ? require("./wardplan") : FrostWardplan;
  const A = typeof module !== "undefined" ? require("./atelier") : FrostAtelier;
  const year = C.quarter * 4;
  const files = new WeakMap(), cache = new WeakMap();
  const titles = ["各随行当", "红瓦花窗", "青石旗灯", "铜顶机巧", "图纸 Ⅰ", "图纸 Ⅱ", "图纸 Ⅲ"];
  const samples = [
    null,
    { skin: 0, style: 0, ornament: 1, joinery: [1, 1, 1, 2, 1] },
    { skin: 1, style: 1, ornament: 3, joinery: [2, 2, 2, 3, 2] },
    { skin: 2, style: 2, ornament: 2, joinery: [3, 3, 1, 1, 3] },
  ];
  function drawing(s, i) {
    if (!Number.isInteger(i) || !titles[i]) return null;
    const page = i < 4 ? samples[i] : s.folios?.[i - 4];
    if (!page) return null;
    return { ...page, ...(page.joinery ? { joinery: page.joinery.slice() } : {}) };
  }
  function title(s, b) {
    const match = titles.findIndex((_, i) => A.matches(b, drawing(s, i)));
    const suffix = b.turn ? " · " + (b.turn * 90) + "°" : "";
    return (match < 0 ? "默认外观" : titles[match]) + suffix;
  }
  const lot = (s, i) => s.buildings.find((b) => b.site === i);
  const higher = (a, b) => {
    const i = a.findIndex((n, j) => n !== b[j]);
    return i >= 0 && a[i] > b[i];
  };
  // Local service and workshop checks shortlist a handful of designs.
  // Only the finalists run an entire four-season civic simulation.
  function survey(s, focus, roads) {
    const { service: v, team } = C.inspect(s, roads);
    const trade = F.district(s.buildings);
    let connected = 0, basics = 0, scores = 0, luxury = 0, distance = 0, selected = 0;
    for (const home of team.housing) {
      const i = home.site, water = v.water[i], meals = v.market[i];
      const supplies = +!!water + +!!meals;
      const score = Math.min(3, v.amenities[i].score);
      const full = +!!meals?.main;
      connected += +(supplies === 2);
      basics += supplies;
      scores += score;
      luxury += full;
      distance += (water?.cost ?? 60) + (meals?.cost ?? 60);
      if (home === s.buildings[focus]) selected = supplies * 16 + full * 5 + score;
    }
    const baking = team.level(8) && team.level(9) ? Math.min(team.level(8), team.level(9)) : 0;
    const supply = [connected, basics, selected, luxury, scores];
    const business = [trade.links.length, trade.income.reduce((sum, n) => sum + n, 0)];
    return { supply, business, distance, baking };
  }
  function sketch(g, draft, current, selected) {
    const base = current.q.copy, start = base.buildings;
    const homes = current.next.history[0].homes;
    const resident = homes.find((h) => h.site === selected) ||
      current.next.history.flatMap((d) => d.homes).find((h) => h.short || h.improve) || homes[0];
    const focus = resident?.id ?? 0, address = start[focus].site;
    const places = F.plots.map((_, i) => i).filter((i) => F.plots[i].need <= g.hall);
    const free = places.filter((i) => !lot(base, i));
    const roads = C.roadMap(base.civic.paving);
    const original = survey(base, focus, roads);
    const choices = [];
    const measure = (steps) => {
      const trial = W.branch(g, draft, steps);
      const result = trial && W.quote(g, trial);
      if (!result) return null;
      const candidate = result.copy;
      const status = survey(candidate, focus, steps.some(([kind]) => kind === "pave") ? undefined : roads);
      return { steps, trial, result, status };
    };
    const best = (groups, rank) => {
      /** @type {(NonNullable<ReturnType<typeof measure>> & {score:number[]}) | null} */
      let choice = null;
      for (const steps of groups) {
        const option = measure(steps);
        if (!option) continue;
        const score = rank(option.status, option);
        if (score && (!choice || higher(score, choice.score))) choice = { ...option, score };
      }
      return choice;
    };
    const add = (kind, choice) => {
      if (!choice || choices.length >= 3) return;
      const { steps, trial, result, status } = choice;
      const n = W.compare(g, trial, year, current.trial)?.next;
      if (!n) return;
      const key = result.copy.buildings.map((b) => [b.site, b.type, b.priority]).join("/") +
        result.copy.civic.paving.join("");
      if (choices.some((k) => k.key === key)) return;
      choices.push({ kind, key, steps, result, status, forecast: n, home: result.copy.buildings[focus].site });
    };
    const moves = places.filter((i) => i !== address).map((i) => [["swap", address, i]]);
    const order = (m) => [...m.supply, ...m.business, -m.distance];
    // For a swap, test the year as well as the current routes. A shorter
    // route tonight can still strand a street after the winter thaw.
    const living = (f) => [-f.summary.short, -f.summary.improve, f.profit];
    const reroute = best(moves, (m, option) => {
      if (m.supply[0] < original.supply[0] || m.supply[1] < original.supply[1]) return null;
      const next = W.compare(g, option.trial, year, current.trial)?.next;
      if (!next) return null;
      const score = [...living(next), ...order(m)];
      return higher(score, [...living(current.next), ...order(original)]) ? score : null;
    });
    add("move", reroute);

    // A nearby loaf helps only when it can reach a front door. Retain a
    // proposed swap if it adds a connection or frees up an existing one.
    const linked = reroute && higher(reroute.status.supply.slice(0, 2), original.supply.slice(0, 2));
    const bakery = linked ? reroute.result.copy : base;
    const hearth = bakery.buildings[focus].site;
    const vacancies = (s, target) => places.filter((i) => !lot(s, i))
      .sort((a, b) => roads.cost[a][target] - roads.cost[b][target] || a - b).slice(0, 5);
    const arrangements = (sites, types) => {
      if (!types.length || sites.length < types.length) return [];
      const [first, other] = types;
      if (other == null) return sites.map((i) => [["build", i, first]]);
      return sites.flatMap((i) => sites.filter((j) => i !== j).map((j) => [["build", i, first], ["build", j, other]]));
    };
    const need = (s, types) => types.filter((type) => !s.buildings.some((b) => b.type === type));
    const grain = need(bakery, [8, 9]);
    const asleep = bakery.buildings.filter((b) => [8, 9].includes(b.type) && !C.status(b));
    const work = asleep.map((b) => ["staff", b.site, 1]);
    const prefix = [...(linked ? reroute.steps : []), ...work];
    const ovens = grain.length
      ? arrangements(vacancies(bakery, hearth), grain).map((a) => [...prefix, ...a])
      : work.length ? [prefix] : [];
    add("oven", best(ovens, (m) => m.baking > original.baking ? [m.baking, ...m.supply, -m.distance] : null));

    const town = vacancies(base, address);
    const civic = need(base, [10, 11]);
    const utility = [...arrangements(town, civic)];
    for (const type of [10, 11]) utility.push(...arrangements(town, [type]));
    for (const b of start) if ([10, 11].includes(b.type) && !C.status(b)) utility.push([["staff", b.site, 1]]);
    const service = (m) => [...m.supply, -m.distance];
    const useful = (m, { steps }) => higher(service(m), service(original)) ? [...service(m), -steps.length] : null;
    add("square", best(utility, useful));

    if (choices.length < 3) {
      const paving = places.filter((i) => !base.civic.paving[i]).map((i) => [["pave", i]]);
      add("road", best(paving, useful));
    }
    if (choices.length < 3 && free.length && current.q.hands < 4) {
      add("tenant", best(arrangements(town, [2]), (m) =>
        m.supply[0] > original.supply[0] ? order(m) : null));
    }
    if (choices.length < 3) {
      const traders = start.filter((b) => [3, 4, 5].includes(b.type));
      const swaps = traders.flatMap((b) => places.filter((i) => i !== b.site).map((i) => [["swap", b.site, i]]));
      add("trade", best(swaps, (m) => !higher(original.supply, m.supply) && higher(m.business, original.business)
        ? [...m.business, ...m.supply] : null));
    }
    return { choices, address };
  }
  // A changed material balance or a replacement folio can leave the
  // seasonal forecast intact but still change what is written on a sheet.
  const stationery = (s) => JSON.stringify([s.stock, s.folios]);
  function offer(g, draft, site, trial = -1) {
    const current = W.compare(g, draft, year, trial);
    if (!current) return null;
    const memo = cache.get(draft), stamp = stationery(g.s);
    if (memo?.history === current.next && memo.stamp === stamp && memo.site === site && memo.revision === draft.revision) return memo.paper;
    const { choices, address } = sketch(g, draft, current, site);
    const paper = { address, base: current, choices };
    const plans = choices.map(({ steps }) => steps.map((op) => op.slice()));
    files.set(paper, { draft, trial, plans, stamp, revision: draft.revision, history: current.next });
    cache.set(draft, { site, stamp, revision: draft.revision, history: current.next, paper });
    return paper;
  }
  function accept(g, draft, paper, index, look = 0, turn = 0) {
    const receipt = files.get(paper);
    if (!receipt || receipt.draft !== draft || receipt.revision !== draft.revision || receipt.stamp !== stationery(g.s) ||
        !Number.isInteger(index) || !receipt.plans[index] ||
        !Number.isInteger(turn) || turn < 0 || turn > 3 ||
        W.compare(g, draft, year, receipt.trial)?.next !== receipt.history) return null;
    const page = drawing(g.s, look);
    if (look !== 0 && !page) return null;
    const steps = receipt.plans[index].map((op) => {
      if (op[0] !== "build" || (!page && !turn)) return op;
      const design = page || { skin: F.plans[op[2]].roof, style: 0 };
      return [...op, { ...design, turn }];
    });
    const next = W.branch(g, draft, steps);
    if (next) {
      files.delete(paper);
      cache.delete(draft);
    }
    return next;
  }
  return { offer, accept, drawing, title, titles, year };
})();
if (typeof module !== "undefined") module.exports = FrostCouncil;
