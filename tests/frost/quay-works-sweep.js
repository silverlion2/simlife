"use strict";
// CPU-only. node tests/frost/quay-works-sweep.js [cities=32] [firstSeed=1]
// Pass 256 for the full sample or 1 and a seed to reproduce one district.
// Synthetic towns have ample construction funds so every offered layout
// can actually be built. Food, workers and fire safety use normal rules.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const B = require("../../js/frost/borough");
const W = require("../../js/frost/quay-works");

function city(seed) {
  const s = F.initial(0);
  s.stock.fill(15000);
  const hall = (s.buildings[0].level = (seed % 3) + 1);
  let state = seed;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Shared street grid with random gaps, paving and construction off-road.
  // Pairs of frontages can lead to very different service assignments.
  const roads = new Set(
    [
      ...B.avenue(8, 0, 8, 11),
      ...B.avenue(2, 2, 14, 2),
      ...B.avenue(2, 6, 14, 6),
      ...B.avenue(2, 10, 14, 10),
    ].map((op) => op.at)
  );
  for (const i of roads) if (rand() < 0.044) roads.delete(i);
  const open = new Set(B.ground);
  open.delete(B.gate);
  const ops = [];
  for (const i of roads) {
    open.delete(i);
    ops.push(B.place(i));
    if (rand() < 0.19) ops.push({ op: "rise", at: i, k: 0 });
  }
  const free = [...open]
    .map((at) => ({ at, order: rand() + (B.options[at].some((i) => roads.has(i)) ? 0 : 0.52) }))
    .sort((a, b) => a.order - b.order);
  const kinds = [1, 2, 3, 7, 4, 5, 6, 8, 9, 10, 20, 21];
  const goal = Math.floor(rand() * 35) + 20;
  let built = 0;
  for (const { at } of free) {
    if (!open.has(at)) continue;
    const k = rand() < 0.57 ? 1 : kinds[Math.floor(rand() * kinds.length)];
    if (B.types[k].hall > hall) continue;
    const r = Math.floor(rand() * 4),
      span = B.footprint(at, k, r);
    if (
      span.some((i) => !open.has(i)) ||
      (B.types[k].waterfront && !span.some((i) => B.options[i].length < 4))
    )
      continue;
    span.forEach((i) => open.delete(i));
    ops.push(B.place(at, k, r));
    if (B.staffed({ k, l: 1 }) && rand() < 0.064) ops.push({ op: "priority", at, priority: 0 });
    if (++built === goal) break;
  }
  const draft = [];
  for (const i of open) if (rand() < 0.021) draft.push(B.place(i, 1));
  const world = new F.World(s);
  assert(C.develop(world, B.quote(s, ops)));
  C.advance(s, F.route(s), Math.floor(rand() * 138), true);
  return { s, draft };
}

// Use a fresh world, ordinary confirmed construction and a real night.
// The oracle does not call the planner or reuse its C.outlook forecast.
function settle(s, q) {
  assert.equal(q.error, "");
  assert(q.afford);
  const copy = structuredClone(s),
    world = new F.World(copy);
  if (q.changed) {
    assert(C.develop(world, q));
    assert(!C.develop(world, q), "a quote cannot be charged twice");
  }
  assert.deepEqual(
    copy.stock,
    s.stock.map((n, i) => n - q.payment[i])
  );
  assert.deepEqual(copy.civic.south.tiles, q.tiles);
  const { days, ledger } = C.advance(copy, F.route(copy), C.pace - copy.civic.tick, true);
  assert.equal(days, 1);
  const n = copy.civic.south.last,
    work = ledger.south;
  const original = B.ownerMap(q.tiles);
  const stats = {
    homes: work.homes.length,
    cut: work.stages.filter((l) => !l.linked).length,
    served: n.served,
    water: work.homes.filter((l) => l.from[2]).length,
    fed: work.homes.filter((l) => l.open && l.plate.food >= l.plate.need).length,
    watch: work.homes.filter((l) => l.warded).length,
    bath: work.homes.filter((l) => l.from[8]).length,
    school: work.homes.filter((l) => l.from[9]).length,
    risk: work.stages.filter(
      (l) => !l.warded && !(l.t.k === 7 && l.open) && (original[l.at].risk >= 78 || l.t.risk >= 78)
    ).length,
    fire: n.lit,
    hands: work.stages.reduce((sum, l) => sum + l.team, 0),
    spare: work.left,
    missing: n.unfilled,
    pop: n.pop,
    relief: work.homes.filter((l) => l.plate.relief).length,
    earned: n.ready,
  };
  assert.deepEqual(F.load(JSON.stringify(copy), copy.time), copy, "settlement must round trip");
  const actual = week(copy, work, W.week(s, q.ops));
  return { stats, work, original, old: ledger.ledgers, actual };
}

function checkJob(s, base, prior, offer) {
  assert(offer.afford && offer.required <= s.buildings[0].level);
  assert(offer.ops.length > 0);
  for (const op of offer.ops) {
    if (op.op === "rise") assert([0, B.curtain.gate].includes(op.k));
    else {
      assert.equal(op.op, "place");
      for (const at of B.footprint(op.at, op.k, op.r)) assert(!prior.original[at]);
    }
  }
  const q = B.quote(s, base.ops.concat(offer.ops));
  assert.equal(q.displaced, base.displaced);
  assert.equal(q.removed, base.removed);
  assert.deepEqual(
    q.cost.map((n, i) => n - base.cost[i]),
    offer.cost
  );
  assert.deepEqual(q.payment, offer.payment);
  const live = settle(s, q);
  assert.deepEqual(live.stats, offer.after);
  for (const t of base.tiles) {
    const next = live.original[t.at];
    if (t.l !== next.l) assert(B.curtain.road(t) && t.l === 1 && next.l === 2);
    assert.deepEqual(next, { ...t, l: next.l }, "no lot, household, job or style can be replaced");
  }
  for (const l of prior.work.stages) {
    const next = live.work.by.get(l.at);
    assert(next.team >= l.team && (!l.open || next.open));
    if (l.t.k === 1) {
      assert(next.plate.food >= l.plate.food && next.t.h >= l.t.h);
      for (const k of B.services) if (l.from[k]) assert(next.from[k]);
    }
  }
  for (const [i, old] of prior.old.entries()) {
    assert(live.old[i].food >= old.food && live.old[i].delta >= old.delta);
  }
  assert(offer.homes.length + offer.sites.length > 0);
  return live;
}

// Compare the same starting day and civilian delivery route. Six further
// nights expose short-lived gains and scarce supplies after the preview.
function week(first, initial, predicted) {
  assert.equal(predicted.length, 7);
  const state = structuredClone(first),
    c = state.civic;
  const served = [],
    fed = [];
  for (let i = 0; i < 7; i++) {
    const shift = i ? C.advance(state, F.route(state), C.pace, true).ledger.south : initial;
    const n = c.south.last,
      r = predicted[i];
    const complete = shift.homes.filter((l) => l.open && l.plate.food >= l.plate.need).length;
    assert.equal(r.day, c.day);
    assert.equal(r.fed, complete);
    assert.equal(r.served, n.served);
    assert.equal(r.dry, n.supper.dry);
    assert.equal(r.relief, shift.homes.filter((l) => l.plate.relief).length);
    assert.deepEqual([r.wheat, r.bread, r.fish], [c.goods[0], c.goods[1], c.goods[6]]);
    if (r.issue.includes("缺小麦"))
      assert(shift.stages.some((l) => l.t.k === 5 && l.open && l.need.includes("缺小麦")));
    assert.equal(!!r.issue, complete < shift.homes.length);
    served.push(n.served);
    fed.push(complete);
  }
  return { served, fed, issues: predicted.map((r) => r.issue) };
}

function sweep(n, firstSeed) {
  const ms = [];
  const totals = {
    cases: 0,
    large: 0,
    candidates: 0,
    displayed: 0,
    verified: 0,
    plans: 0,
    inactive: 0,
    served: 0,
    pop: 0,
    meal: 0,
    water: 0,
    cut: 0,
    risk: 0,
    templates: {},
    firstNight: { homes: 0, before: 0, after: 0, topServesFewer: 0, alternativeCompletesMeal: 0 },
    week: { before: 0, after: 0, lowerAfterFirstNight: 0, lowerThanBaseline: 0 },
    meals: { first: 0, last: 0, lowerAfterFirstNight: 0, lowerThanBaseline: 0 },
    warnings: { belowPriorDrawing: 0, belowPreviousNightOnly: 0, finalRegressions: [] },
    ...(n === 1 && { steps: [] }),
  };
  for (let seed = firstSeed; seed < firstSeed + n; seed++) {
    let layer = 0;
    try {
      const { s, draft } = city(seed),
        saved = structuredClone(s);
      totals.cases++;
      if (s.civic.south.tiles.length > 80) totals.large++;
      let base = B.quote(s, draft);
      const start = settle(s, base);
      let prior = start;
      for (; layer < 4; layer++) {
        const unchanged = structuredClone(draft);
        const t = performance.now(),
          report = W.plan(s, draft);
        ms.push(performance.now() - t);
        assert.deepEqual(draft, unchanged);
        assert.equal(report.issue, "");
        assert.deepEqual(report.before, prior.stats);
        totals.candidates += report.tested;
        totals.displayed += report.offers.length;
        if (!report.offers.length) {
          if (!layer) totals.inactive++;
          break;
        }
        let accepted;
        for (const o of report.offers) {
          const live = checkJob(s, base, prior, o);
          accepted ??= live;
          totals.verified++;
        }
        const best = report.offers[0],
          b = prior.stats,
          a = accepted.stats;
        if (!layer && report.offers.some((o) => o.after.served > a.served)) {
          totals.firstNight.topServesFewer++;
          if (a.served === b.served) totals.firstNight.alternativeCompletesMeal++;
        }
        totals.plans++;
        totals.served += a.served - b.served;
        totals.water += a.water - b.water;
        totals.meal += a.fed - b.fed;
        totals.cut += b.cut - a.cut;
        totals.risk += b.risk - a.risk;
        totals.pop += a.pop - b.pop;
        const family = best.kind + (best.k ? ":" + B.types[best.k].name : "");
        const meals = accepted.actual.fed;
        const loss = meals.findIndex((v, i) => v < prior.actual.fed[i]);
        const drop = meals.findIndex((v, i) => i > 0 && v < meals[i - 1]);
        if (loss >= 0) totals.warnings.belowPriorDrawing++;
        else if (drop >= 0) totals.warnings.belowPreviousNightOnly++;
        if (n === 1) {
          const night = loss >= 0 ? loss : drop;
          totals.steps.push({
            family,
            at: B.address(best.at),
            before: prior.actual.fed,
            after: meals,
            warning: night < 0 ? null : { night: night + 1, reason: accepted.actual.issues[night] },
          });
        }
        totals.templates[family] = (totals.templates[family] || 0) + 1;
        draft.push(...best.ops);
        base = B.quote(s, draft);
        prior = accepted;
      }
      const initial = start.actual.served,
        final = prior.actual.served;
      const meals = prior.actual.fed;
      totals.meals.first += meals[0];
      totals.meals.last += meals[6];
      if (meals.some((k) => k < meals[0])) totals.meals.lowerAfterFirstNight++;
      if (meals.some((k, i) => k < start.actual.fed[i])) {
        totals.meals.lowerThanBaseline++;
        totals.warnings.finalRegressions.push(seed);
      }
      totals.firstNight.homes += start.stats.homes;
      totals.firstNight.before += initial[0];
      totals.firstNight.after += final[0];
      totals.week.before += initial.reduce((sum, k) => sum + k, 0);
      totals.week.after += final.reduce((sum, k) => sum + k, 0);
      if (final.some((k) => k < final[0])) totals.week.lowerAfterFirstNight++;
      if (final.some((k, i) => k < initial[i])) totals.week.lowerThanBaseline++;
      assert.deepEqual(s, saved, "the original city must remain unchanged");
    } catch (e) {
      console.error(
        "Reproduce seed " +
          seed +
          ", layer " +
          (layer + 1) +
          " with node tests/frost/quay-works-sweep.js 1 " +
          seed
      );
      throw e;
    }
  }
  assert.equal(totals.verified, totals.displayed);
  assert.equal(totals.firstNight.after - totals.firstNight.before, totals.served);
  ms.sort((a, b) => a - b);
  return {
    ...totals,
    nightsVerified: (totals.verified + totals.cases) * 7,
    firstSeed,
    scans: ms.length,
    ms: { p50: ms[Math.floor(ms.length * 0.5)], p95: ms[Math.floor(ms.length * 0.95)], max: ms.at(-1) },
  };
}
const n = Number(process.argv[2] ?? 32),
  first = Number(process.argv[3] ?? 1);
assert(
  Number.isSafeInteger(n) &&
    n > 0 &&
    Number.isSafeInteger(first) &&
    first > 0 &&
    Number.isSafeInteger(first + n),
  "Usage: node tests/frost/quay-works-sweep.js [positive city count] [positive first seed]"
);
console.log(JSON.stringify(sweep(n, first), null, 2));
