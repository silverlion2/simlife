"use strict";
// Keep the latest encounter of each kind and any still-current offline crossing.
// No copies of the hero, input, random stream or full campaign save.
// Battle plans are generated on demand when a report is opened.
const FrostDispatches = (() => {
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const H = typeof module !== "undefined" ? require("./quarry") : FrostQuarry;
  const P = typeof module !== "undefined" ? require("./pennants") : FrostPennants;
  const R = typeof module !== "undefined" ? require("./relics") : FrostRelics;
  const W = typeof module !== "undefined" ? require("./tideworks") : FrostTideworks;
  const B = typeof module !== "undefined" ? require("./ballads") : FrostBallads;
  const history = new WeakMap();
  // Keep the exact pre-credit image of each disconnected leg under the
  // identity of that leg's receipt. Imported numbers have no battle image:
  // never reconstruct an old fight using today's gear or expedition line.
  const receipts = new WeakMap();
  function crossing(world) {
    const legs = world.s.offline?.legs;
    const found = receipts.get(world);
    if (!legs || !found) return null;
    const clips = [];
    for (const receipt of legs) {
      const item = found.get(receipt);
      if (!item) return null;
      const lost = setback(item);
      const offset =
        lost >= 0 ? lost : receipt.leaders ? captain(item) : receipt.explored ? search(item) : item.count - 1;
      const moment =
        lost >= 0
          ? "受挫"
          : receipt.hunts
            ? "悬赏"
            : receipt.leaders
              ? "首领"
              : receipt.explored
                ? "寻宝"
                : "末战";
      clips.push({ item, route: item.start.route, offset, moment, number: item.start.laps + offset + 1 });
    }
    return clips;
  }
  const read = (world) => history.get(world) || {};
  const copy = (record) => {
    const clone = { ...record };
    // A dispatch shows its own settled route, never a mutable promise.
    if (clone.itinerary) delete clone.itinerary;
    for (const key of Object.keys(record)) if (Array.isArray(record[key])) clone[key] = record[key].slice();
    if (record.weave) clone.weave = { pairs: record.weave.pairs, ties: record.weave.ties.slice() };
    return clone;
  };
  // Capture once per actual deposit. A forecast, replay and failed advance
  // must never displace a real battle. Keep links to past batches bounded.
  function record(world, i, count, batch, away, period) {
    const { s } = world;
    const sites = [];
    sites[i] = copy(s.relics.sites[i]);
    const crossing = s.tideworks?.stage === 3;
    const start = {
      route: i,
      laps: s.laps,
      party: s.party,
      paused: false,
      tick: 0,
      company: copy(s.company),
      pennants: P.snapshot(s, i, 0),
      badge: Q.badge(s),
      wakeSignal: B.signal(s),
      quarry: { tier: s.quarry.tier.slice(), marks: s.quarry.marks.slice() },
      relics: { sites },
      tide: { sailing: i === 3 },
      tideworks: crossing ? copy(s.tideworks) : { stage: 0 },
      civic: crossing ? { paving: s.civic.paving.slice() } : undefined,
      buildings: crossing
        ? s.buildings.map(({ type, site, priority }) => ({ type, site, priority }))
        : undefined,
    };
    const item = { start, count, away, period, receipt: copy(batch), rate: count > 1 ? world.yield : null };
    const log = read(world);
    log.latest = item;
    if (batch.leaders) log.captain = item;
    if (batch.hunts) log.hunt = item;
    if (batch.explored) log.ruin = item;
    if (batch.retreated || batch.hunts > batch.catches) log.setback = item;
    if (away) {
      log.offline = item;
      if (!receipts.has(world)) receipts.set(world, new WeakMap());
      receipts.get(world).set(batch, item);
    }
    history.set(world, log);
  }
  // Counts may cover eight hours. Query the closed-form simulation for
  // the prefix, then the original actor/target functions for ONE battle.
  // We intentionally do not call World.advance, World.gain or any action.
  function room(item, offset) {
    const { start: s } = item;
    const i = s.route;
    const sites = [];
    const path = offset && R.tally(s, i, offset);
    sites[i] = path ? path.next : copy(s.relics.sites[i]);
    return { ...s, laps: s.laps + offset, relics: { sites } };
  }
  const fight = (s) => B.decorate(s, s.route, R.battle(s, s.route) || H.fight(s, s.route));
  function shipment(state, i, offset) {
    const w = state.tideworks;

    if (w.stage === 3) {
      W.advance(state, i, offset);
      const shift = w.shift;
      const info = W.inspect(state, shift, i);
      const spec = W.shifts[shift];
      const load = Math.min(info.pace, info.cap * spec.load - w.load[shift]);
      return { shift, load, sealed: info.next === 1, full: info.full, matching: info.matching };
    }
    return null;
  }
  function frame(item, offset) {
    const { start: s, receipt: batch } = item;
    const i = s.route;
    const state = room(item, offset);
    state.company = copy(s.company);
    state.pennants = P.snapshot(s, i, offset);
    state.company.wins[i] = Math.min(999999999, s.company.wins[i] + offset);
    state.quarry = copy(s.quarry);
    state.tideworks = copy(s.tideworks);
    const bonus = Q.measure(state, i);
    const leaders = Math.floor(((s.laps % 5) + offset) / 5);
    state.company.loot[i] += Q.supply(s.company, i, offset, leaders, bonus);
    const prior = { leaders, marks: [0, 0, 0, 0] };
    H.settle(prior, s, i);
    state.quarry.marks[i] += prior.marks[i];
    const dock = shipment(state, i, offset);
    const plan = fight(state);
    // Allocating a receipt's credited amount to the indexed fight avoids
    // reporting extra loot when storage overflowed during a long absence.
    const seals = state.company.loot[i] - s.company.loot[i];
    const gems = state.relics.sites[i].shards - s.relics.sites[i].shards;
    const spoils = Math.max(0, Math.min(plan.bounty, batch.spoils[i] - seals));
    const marks = Math.min("hunt" in plan ? plan.hunt.prize : 0, batch.marks[i] - prior.marks[i]);
    const shards = Math.min("search" in plan ? plan.search.treasure : 0, batch.shards[i] - gems);
    const glass =
      i === 3
        ? Math.min(plan.boss && !("search" in plan) ? 3 : 1, Math.max(0, batch.glass - offset - 2 * leaders))
        : 0;
    // Each resource fills independently. Goods which no longer fit in a
    // late battle should not reappear by averaging the whole receipt.
    const isCaptain = (s.laps + offset) % 5 === 4;
    let capped = item.count === 1 && batch.capped;
    const cargo = batch.cargo.map((total, j) => {
      if (!item.rate) return total;
      const extra = j === 2 ? 1 + bonus.extra : 0;
      const prior = item.rate[j] * offset + leaders * extra;
      const expected = item.rate[j] + (isCaptain ? extra : 0);
      const credited = Math.max(0, Math.min(total - prior, expected));
      capped ||= credited < expected;
      return credited;
    });
    capped ||=
      spoils < plan.bounty ||
      ("hunt" in plan && marks < plan.hunt.prize) ||
      ("search" in plan && shards < plan.search.treasure) ||
      (i === 3 && glass < (isCaptain ? 3 : 1));
    return { item, offset, state, plan, dock, spoils, marks, shards, glass, cargo, capped };
  }
  const captain = (item) => item.count - 1 - ((item.start.laps + item.count) % 5);
  const search = (item) => item.count - 1 - Number((item.start.laps + item.count) % 5 === 0);
  // Last defeat among two interleaved cycles. Twelve captain fights cover
  // every bounty roll. Ruins have at most eight rooms per run, plus two
  // interruptions. The first partial run can fail even if all later runs win.
  function setback(item) {
    const { receipt: batch, start: s } = item;
    let loss = -1;
    if (batch.hunts > batch.catches) {
      let j = captain(item);
      for (let tried = 0; tried < H.cycle && j >= 0; tried++, j -= 5) {
        const plan = H.fight({ ...s, laps: s.laps + j }, s.route);
        if (plan.hunt && !plan.hunt.win) {
          loss = j;
          break;
        }
      }
    }
    if (!batch.retreated) return loss;
    const limit = Math.ceil((R.stages * 5) / 4);
    const scan = (end) => {
      for (let j = end; j > Math.max(loss, end - limit); j--) {
        if ((s.laps + j) % 5 === 4) continue;
        const result = R.battle(room(item, j), s.route)?.search;
        if (result && !result.win) return j;
      }
      return -1;
    };
    const at = scan(search(item));
    return at >= 0 ? at : Math.max(loss, scan(Math.min(item.count, limit) - 1));
  }
  // Pinned snapshots remain readable while the live squad keeps earning.
  function choices(world) {
    const log = read(world);
    const entries = [];
    function append(label, item, offset) {
      if (!item || offset < 0 || entries.some((e) => e.item === item && e.offset === offset)) return;
      entries.push({ label, item, offset, number: item.start.laps + offset + 1 });
    }
    if (log.latest) append("最近", log.latest, log.latest.count - 1);
    if (log.setback) append("受挫", log.setback, setback(log.setback));
    if (log.hunt) append("悬赏", log.hunt, captain(log.hunt));
    if (log.captain) append("首领", log.captain, captain(log.captain));
    if (log.ruin) append("遗迹", log.ruin, search(log.ruin));
    if (log.offline) append("离线", log.offline, log.offline.count - 1);
    return entries;
  }
  return { record, read, frame, choices, fight, crossing };
})();
if (typeof module !== "undefined") module.exports = FrostDispatches;
