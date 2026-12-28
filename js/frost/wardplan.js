"use strict";
// The season chart is a private desk, not a second city clock. A drawing
// owns edits only. A forecast may replay them on a fresh copy; publication
// always reprices them on the live save and never installs predicted goods,
// residents, treasury, dispatches or production.
const FrostWardplan = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const T = typeof module !== "undefined" ? require("./tideworks") : FrostTideworks;
  const R = typeof module !== "undefined" ? require("./ration-roll") : FrostRationRoll;
  const maximum = 48;
  const types = Object.freeze([2, 8, 9, 10, 11, 12, 13, 14]);
  const books = new WeakMap(),
    slips = new WeakMap();
  const validSite = (n) => Number.isInteger(n) && n >= 0 && n < F.plots.length;
  const current = (s) =>
    JSON.stringify([
      s.civic.open,
      s.civic.paving,
      s.civic.tax,
      s.civic.south?.revision,
      s.civic.works,
      // A settling household or a newly posted alarm does not invalidate a
      // drawing. The resident and its current condition move with the walls.
      s.buildings.map((b) => [
        b.site,
        b.type,
        b.level,
        b.style,
        b.skin,
        b.turn,
        b.ornament,
        b.joinery,
        C.status(b),
      ]),
    ]);
  const calendar = (s) =>
    JSON.stringify([
      s.civic,
      s.buildings,
      s.neighbors,
      s.tideworks,
      s.paused,
      s.laps,
      F.route(s),
      s.company?.itinerary,
    ]);
  function start(g) {
    const state = { game: g, owner: g.s, address: current(g.s), edits: [], next: 0, revision: 0 };
    const handle = Object.freeze({
      get count() {
        return state.next;
      },
      get ahead() {
        return state.edits.length - state.next;
      },
      get revision() {
        return state.revision;
      },
    });
    books.set(handle, state);
    return handle;
  }
  function read(g, draft) {
    const state = books.get(draft);
    return state && g === state.game && g.s === state.owner && g.town && current(g.s) === state.address
      ? state
      : null;
  }
  function step(g, draft, delta) {
    const state = read(g, draft);
    if (!state || (delta !== -1 && delta !== 1)) return false;
    const i = state.next + delta;
    if (i < 0 || i > state.edits.length) return false;
    state.next = i;
    state.revision++;
    return true;
  }

  function differences(s, copy) {
    const built = [],
      moved = [],
      staff = [];
    for (const [id, b] of copy.buildings.entries()) {
      const old = s.buildings[id];
      if (!old) built.push({ site: b.site, type: b.type });
      else if (old.site !== b.site) moved.push({ from: old.site, site: b.site, type: b.type });
      const previous = old ? C.status(old) : 1;
      if (previous !== C.status(b))
        staff.push({ site: b.site, type: b.type, from: previous, to: C.status(b) });
      else if (old && old.priority === undefined) delete b.priority;
    }
    const paved = copy.civic.paving.flatMap((yes, i) => (yes && !s.civic.paving[i] ? [i] : []));
    const tax = s.civic.tax !== copy.civic.tax ? copy.civic.tax : null;
    return {
      built,
      moved,
      staff,
      paved,
      tax,
      changed: !!(built.length || moved.length || staff.length || paved.length || tax !== null),
    };
  }
  function project(g, edits) {
    const { s } = g;
    // Use the model's existing layout, population limit, street permissions,
    // design validation and price tables. Only the budget is provisional; a
    // shortfall can be inspected but can never be charged or partly built.
    const copy = structuredClone({
      buildings: s.buildings,
      civic: s.civic,
      stock: s.stock,
      neighbors: s.neighbors,
      tideworks: s.tideworks,
    });
    const desk = Object.create(g);
    const cost = F.resources.map(() => 0);
    let reason = "";
    desk.s = copy;
    desk.home = () => {};
    desk.emit = () => {};
    desk.say = (text) => {
      reason = text;
    };
    desk.spend = (amount) => {
      for (let i = 0; i < amount.length; i++) cost[i] += amount[i];
      return true;
    };
    if (!copy.civic.open && !C.found(desk)) return { error: "请先回到霜港" };
    for (const [action, a, b, ink] of edits) {
      if (action !== "tax" && !validSite(a)) return { error: "地块不可用" };
      if (action !== "tax" && F.plots[a].need > desk.hall) return { error: "请先升级议事厅" };
      let ok = false;
      if (action === "swap") ok = desk.relocate(a, b);
      else if (action === "pave") ok = C.pave(desk, a);
      else if (action === "staff") ok = C.staff(desk, a, b);
      else if (action === "tax") ok = C.setTax(desk, a);
      else if (action === "build" && types.includes(b)) {
        // Replaying the drawing always uses the same validation and cost as
        // a single purchase. No custom design ever touches an existing house.
        ok = desk.build(a, ink ? { ...ink, type: b } : { type: b, style: 0, skin: F.plans[b].roof, turn: 0 });
      }
      if (!ok) return { error: reason || "这一步无法放入草案" };
    }
    const diff = differences(s, copy);
    const short = cost.map((n, i) => Math.max(0, n - s.stock[i]));
    const hands = desk.population - desk.workers;
    return { copy, diff, cost, short, hands, opens: !s.civic.open, afford: !short.some(Boolean), error: "" };
  }
  /** @param {{skin:number, style:number, turn:number, ornament?:number, joinery?:number[]}} [design] */
  function edit(g, draft, action, a, b, design = undefined) {
    const state = read(g, draft);
    if (!state) return "街区已变化，请重画草案";
    if (state.next >= maximum) return "草案已满，请先实施或撤销";
    if (
      !["build", "swap", "tax", "pave", "staff"].includes(action) ||
      !Number.isInteger(a) ||
      (["build", "swap", "staff"].includes(action) && !Number.isInteger(b))
    )
      return "无法识别这一步";
    let ink;
    if (design !== undefined) {
      if (action !== "build" || !design || typeof design !== "object" ||
          (design.joinery !== undefined && !Array.isArray(design.joinery))) return "图纸不完整";
      const { skin, style, turn, ornament, joinery } = design;
      ink = Object.freeze({ skin, style, turn, ornament, joinery: joinery && Object.freeze(joinery.slice()) });
    }
    const op = Object.freeze([action, a, b, ink]);
    const steps = state.edits.slice(0, state.next);
    steps.push(op);
    const q = project(g, steps);
    if (q.error) return q.error;
    state.edits = steps;
    state.next++;
    state.revision++;
    return "";
  }
  // A new set of proposed streets can be discarded without truncating the
  // visitor's redo history. Appending the entire drawing is atomic. The
  // player can then undo each individual move with the normal desk keys.
  function branch(g, draft, extra) {
    const prior = read(g, draft);
    if (!prior || !Array.isArray(extra) || !extra.length || extra.length + prior.next > maximum) return null;
    const next = start(g), state = books.get(next);
    state.edits = prior.edits.slice(0, prior.next);
    state.next = prior.next;
    if (prior.chart) state.chart = { key: prior.chart.key, old: prior.chart.old };
    for (const op of extra) {
      if (!Array.isArray(op) || edit(g, next, op[0], op[1], op[2], op[3])) return null;
    }
    return next;
  }
  function quote(g, draft) {
    const state = read(g, draft);
    if (!state) return null;
    const q = project(g, state.edits.slice(0, state.next));
    if (!q.copy) return null;
    slips.set(q, {
      draft,
      revision: state.revision,
      date: calendar(g.s),
      payable: q.diff.changed && q.afford,
    });
    return q;
  }
  function commit(g, draft, ticket, open = false) {
    const state = read(g, draft),
      receipt = slips.get(ticket);
    if (
      !state ||
      !receipt ||
      !receipt.payable ||
      receipt.draft !== draft ||
      receipt.revision !== state.revision ||
      receipt.date !== calendar(g.s) ||
      open !== !g.s.civic.open
    )
      return false;
    const q = project(g, state.edits.slice(0, state.next));
    if (!q.copy || !q.afford || !q.diff.changed || !g.spend(q.cost)) return false;
    const s = g.s;
    if (q.opens) C.found(g);
    s.civic.paving = q.copy.civic.paving;
    s.civic.tax = q.copy.civic.tax;
    // Keep object identities as well as appearances. The architect stores
    // its single-house rollback on the building, not on the paving below.
    for (const [id, b] of q.copy.buildings.entries()) {
      const old = s.buildings[id];
      if (!old) s.buildings.push(b);
      else {
        old.site = b.site;
        if (b.priority !== undefined) old.priority = b.priority;
      }
    }
    slips.delete(ticket);
    books.delete(draft);
    if (q.diff.built.length || q.diff.moved.length) g.home();
    return true;
  }
  // A route segment can end partway through a civic day. Dispatch the
  // residual deliveries before settling that day, preserving the real
  // sequence even when several legs finish in the same five victories.
  function schedule(s, trial = -1) {
    return C.deliveries(s, trial < 0 ? F.route(s) : trial, trial < 0);
  }

  function trace(roads, options, site) {
    const hit = options[site];
    // Trace an actual dispatch if one exists. Otherwise show a possible
    // extension from one visible source. The hall can itself be served by
    // a market; never represent a guessed hall range as a live delivery.
    const source =
      hit ||
      options
        .filter((x, i) => x && x.site === i)
        .sort((a, b) => roads.cost[a.site][site] - a.range - (roads.cost[b.site][site] - b.range))[0];
    if (!source) return null;
    return {
      ...source,
      active: !!hit,
      cost: roads.cost[source.site][site],
      nodes: roads.route(source.site, site),
    };
  }

  /** @param {ReturnType<typeof R.snapshot>[] | null} [meals] */
  function simulate(s, base, trial, days, meals = null) {
    const { next: copy, roads, arrive } = C.sequence(base);
    const c = copy.civic;
    const legs = schedule(s, trial);
    const before = { bank: c.bank, seals: c.seals, goods: c.goods.slice() };
    const history = [];
    const summary = { short: 0, improve: 0, alarm: 0, launch: 0, south: 0 };
    for (let i = 0; i < days; i++) {
      const inspection = C.inspect(copy, roads);
      const { team, service } = inspection;
      const state = {
        day: Math.min(999999999, c.day + 1),
        season: C.season(c),
        feast: !!c.festival,
        staff: team.hands.map(({ b, priority, assigned, cap }) => ({
          site: b.site,
          priority,
          assigned,
          cap,
        })),
        free: team.free,
        capacity: team.capacity,
        population: team.population,
        incoming: /** @type {{route:number,kind:number,received:number,runs:number}[]} */ ([]),
        lost: 0,
        opening: c.goods.slice(),
        before: c.bank,
      };
      const houses = copy.buildings.flatMap((b, id) =>
        b.type === 2 ? [{ id, site: b.site, start: C.band(b) }] : [],
      );
      let ledger;
      let left = C.pace - c.tick;
      while (left) {
        const leg = legs[0],
          n = Math.min(left, leg.remaining);
        const result = arrive(leg.route, n);
        if (!result) throw Error("Missing civic delivery");
        T.advance(copy, leg.route, n);
        state.incoming.push({ route: leg.route, kind: result.kind, received: result.received, runs: n });
        state.lost += n - result.received;
        ledger = result.ledger;
        left -= n;
        leg.remaining -= n;
        if (!leg.remaining) legs.shift();
      }
      if (!ledger) throw Error("Missing civic ledger");
      if (meals) meals.push(R.snapshot(ledger));
      const homes = houses.map((h) => {
        const { id, site } = h;
        const entry = ledger.ledgers.find((p) => p.site === site);
        const { missing, food, need } = entry;
        const short = food < need || missing.includes("供水");
        const improve = !short && missing.length > 0;
        if (short) summary.short++;
        if (improve) summary.improve++;
        return {
          ...h,
          ...entry,
          short,
          improve,
          grade: C.band(copy.buildings[id]),
          standing: copy.buildings[id].standing || 0,
          amenity: service.amenities[site],
          water: trace(roads, service.water, site),
          market: trace(roads, service.market, site),
        };
      });
      const south = c.south?.last ? { ...c.south.last } : null;
      const watch = c.watch?.active ? { ...c.watch.yesterday } : null;
      summary.launch += south?.launch || 0;
      summary.south += south?.unhealthy || 0;
      summary.alarm += watch?.alarms.reduce((n, v) => n + v, 0) || 0;
      history.push({
        ...state,
        homes,
        south,
        watch,
        out: ledger.out,
        decree: c.edict?.last || null,
        goods: c.goods.slice(),
        profit: c.bank - state.before,
      });
    }
    return {
      before,
      history,
      summary,
      profit: c.bank - before.bank,
      seals: c.seals - before.seals,
      trade: F.district(copy.buildings),
      bridge:
        copy.tideworks?.stage === 3
          ? T.shifts.map((shift, i) => T.inspect(base, i, schedule(s, trial)[0].route))
          : null,
      final: copy,
    };
  }

  function compare(g, draft, days = C.quarter, trial = -1) {
    const state = read(g, draft);
    if (
      !state ||
      ![C.quarter, C.quarter * 4].includes(days) ||
      !Number.isInteger(trial) ||
      trial < -1 ||
      trial > 3
    )
      return null;
    const q = quote(g, draft);
    if (!q) return null;
    // Only keep results for one open desk. A full civic tick invalidates
    // them; animated progress within a single victory does not.
    // The left number always means "leave town and route unchanged".
    // Trying a fishing route therefore reveals its effect even if no
    // building moved. Test-route receipts do not authorize publication.
    if (trial >= 0) slips.delete(q);
    const key = JSON.stringify([calendar(g.s), days]);
    if (state.chart?.key !== key) {
      const base = project(g, []);
      if (!base.copy) return null;
      state.chart = { key, old: simulate(g.s, base.copy, -1, days) };
    }
    const chart = state.chart;
    if (chart.revision !== state.revision || chart.trial !== trial) {
      chart.draft = q.diff.changed || trial >= 0 ? simulate(g.s, q.copy, trial, days) : chart.old;
      chart.revision = state.revision;
      chart.trial = trial;
    }
    return { old: chart.old, next: chart.draft, q, trial, days };
  }
  const seasons = new WeakMap();
  // The very same sequence powers the city plan and the winter ledger.
  // Only the copy wears the proposed policy. No quote on either side of
  // the chart can authorize a purchase, a watch assignment or a signature.
  function edictYear(g, draft, days = 4 * C.quarter, households = false) {
    const O = typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance;
    if (!g.town || g.result || !g.s.civic.open || !O.legal(draft) ||
        !Number.isInteger(days) || days < 1 || days > 4 * C.quarter) return null;
    const s = g.s, c = s.civic;
    const key = JSON.stringify([calendar(s), days]);
    const live = seasons.get(g);
    const current = !!c.edict;
    const projectDays = (base, meals) => {
      const { history } = simulate(s, base, -1, days, meals);
      return history.map(({ day, season, profit, goods, decree, out, south }) => {
        const fields = decree || {
          day, net: out.tax, sales: out.sales, bread: goods[1], fish: goods[6],
          hungry: out.hungry, thirsty: out.thirsty,
        };
        return { ...fields, season, profit, ...(south?.supper && { supper: { ...south.supper } }) };
      });
    };
    const prior = [];
    const chart = live?.key === key ? live : { key, old: projectDays(s, prior), prior };
    const stamp = JSON.stringify([draft.tax, draft.ration, draft.menu, draft.tap, draft.watch, draft.joint ?? 0, draft.quay ?? 0]);
    if (chart.stamp !== stamp) {
      const copy = { ...s, civic: { ...c, edict: O.clone(c.edict) } };
      O.sign(copy.civic, draft);
      const plates = [];
      chart.trial = projectDays(copy, plates);
      chart.roll = R.compare(chart.prior, plates);
      chart.stamp = stamp;
    }
    seasons.set(g, chart);
    return structuredClone({
      current: current ? chart.old : null, trial: chart.trial, unsigned: current ? null : chart.old,
      ...(households && { roll: chart.roll }),
    });
  }
  return { maximum, types, start, branch, live: (g, d) => !!read(g, d), step, edit, quote, commit, compare, edictYear };
})();
if (typeof module !== "undefined") module.exports = FrostWardplan;
