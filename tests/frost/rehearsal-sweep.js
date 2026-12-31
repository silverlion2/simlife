"use strict";
// Compare the recommendation with a second path through actual town
// entry and the complete combat simulation. Never reuse a trial result.
const assert = require("node:assert/strict");
const P = require("./homecoming");
const A = require("../../js/frost/auto-battle"),
  R = require("../../js/frost/rehearsal"),
  S = require("../../js/frost/sorties");
const D = require("../../js/frost/fencing"),
  Arms = require("../../js/frost/arsenal");
const matrix = process.argv.includes("--matrix");
const tally = {
  lists: 0,
  trials: 0,
  checks: 0,
  loss: 0,
  different: 0,
  byBottles: 0,
  bySlowest: 0,
  careDiffers: 0,
  three: 0,
  unrated: 0,
  paused: 0,
  goals: R.goals.map(() => [0, 0, 0, 0]),
};
const top = [0, 0, 0];
function check(s, zone, rank, blade, setup) {
  const g = P.run(792, structuredClone(s));
  Arms.refit(g, 0, blade, 1);
  assert.equal(D.weapon(g.s), blade);
  const options = {
    mode: 1,
    guard: setup !== 3,
    dodge: setup !== 3,
    aid: setup !== 4,
    medicine: [2, 3, 1, 0, 2][setup],
    light: setup !== 2,
  };
  g.s.kindling.follow = setup !== 1;
  g.s.paused = setup === 4;
  if (g.s.paused) tally.paused++;
  const offer = S.offer(g, zone, rank);
  assert(offer);
  const before = structuredClone(g.s);
  const t = R.start(g, offer, options);
  assert(t);
  while (!R.step(t, performance.now() + 6)) assert(t.done <= t.total);
  assert.equal(t.failed, false);
  assert.equal(t.done, t.total);
  assert.deepEqual(g.s, before);
  assert(R.valid(g, offer, options, t));
  assert(g.town && !A.current(g) && !S.current(g));
  tally.lists++;
  tally.trials += t.total;
  for (const row of t.rows) {
    assert(
      row.samples.every((x) => !x.expired && Number.isFinite(x.life) && x.life >= 0 && x.life <= 1000)
    );
    assert.equal(row.samples.length, 5);
    tally.loss += R.count - row.wins;
    const win = row.samples.filter((q) => q.win);
    assert.equal(row.wins, win.length);
    assert.equal(row.lit, win.filter((q) => q.lights === 2).length);
    assert.equal(row.life, Math.min(...row.samples.map((q) => q.life)));
    assert.equal(
      row.bottles,
      row.samples.reduce((v, q) => v + q.bottles, 0)
    );
    if (!options.medicine) assert.equal(row.bottles, 0);
    const all = win.map((q) => q.ms).sort((a, b) => a - b);
    const c = all.length / 2;
    assert.equal(row.ms, Math.round((all[Math.floor(c)] + all[Math.ceil(c) - 1]) / 2) || 0);
  }
  const wins = Math.max(...t.rows.map((r) => r.wins));
  let best = t.rows.filter((x) => x.wins === wins);
  if (t.light) {
    const lamps = Math.max(...best.map((x) => x.lit));
    best = best.filter((r) => r.lit === lamps);
  }
  const chosen = new Set();
  for (const goal of [0, 1, 2]) {
    assert(R.select(t, goal));
    if (!wins) {
      assert.equal(t.choice, -1);
      if (!goal) tally.unrated++;
      continue;
    }
    const winner = t.rows[t.choice];
    assert(best.includes(winner));
    const grade = (r) => [r.ms, -r.life, r.bottles][goal];
    assert.equal(grade(winner), Math.min(...best.map(grade)));
    if (goal === 2) {
      const equal = best.filter((q) => q.bottles === winner.bottles);
      assert.equal(winner.slow, Math.min(...equal.map((q) => q.slow)));
      if (new Set(best.map((q) => q.bottles)).size > 1) tally.byBottles++;
      if (new Set(equal.map((q) => q.slow)).size > 1) tally.bySlowest++;
      if (R.pick(t.rows, 1, t.light) !== winner.mode) tally.careDiffers++;
    }
    tally.goals[goal][winner.mode]++;
    chosen.add(winner);
  }
  if (chosen.size > 1) tally.different++;
  if (chosen.size === 3) tally.three++;
  // Repeat one outcome per distinct recommendation at the same party phase.
  const i = tally.lists % R.count;
  for (const q of chosen) {
    const actual = P.run(R.seeds[i], structuredClone(before));
    if (!actual.s.paused) actual.s.tick = i / 5;
    assert(actual.enter(zone, rank, -1, before.kindling.follow));
    assert(A.start(actual, { ...options, mode: q.mode }));
    let hp = 1;
    for (let n = 0; !actual.result && n < 6000; n++) {
      A.step(actual);
      actual.step(0.025);
      actual.advance(actual.s.time + 25);
      hp = Math.min(hp, Math.max(0, actual.h.hp) / actual.attributes.hp);
    }
    assert(actual.result);
    const record = actual.s.fights[0],
      x = q.samples[i];
    assert.equal(x.win, actual.result === "victory");
    assert.equal(x.ms, x.win ? record.ms : 0);
    assert.equal(x.life, Math.floor(hp * 1000));
    assert.equal(x.bottles, record.orders.potions);
    assert.equal(x.lights, x.win ? actual.kindling?.count || 0 : 0);
    tally.checks++;
  }
}
function climb(zone) {
  const g = P.voyage(3, undefined, undefined, true, true);
  g.s.saga.aid = false;
  for (let rank = 2; rank < 7 && g.accessible(zone, rank); rank++) {
    assert(g.enter(zone, rank));
    assert(A.start(g));
    for (let n = 0; !g.result && n < 6000; n++) {
      A.step(g);
      g.step(0.025);
      g.advance(g.s.time + 25);
    }
    assert(g.result);
    const win = g.result === "victory";
    g.home();
    if (!win) break;
  }
  return g.s;
}
const base = P.voyage(3, undefined, undefined, true, true);
base.s.saga.aid = false;
const start = performance.now();
for (const zone of [0, 1, 2]) {
  const deep = matrix ? climb(zone) : base.s;
  top[zone] = P.run(7, deep).clears(zone) + 1;
  const campaigns = zone ? [] : [[P.run(7).s, 1]];
  campaigns.push([base.s, 1], [base.s, 2]);
  if (matrix && top[zone] > 2) campaigns.push([deep, top[zone]]);
  for (const [s, rank] of campaigns)
    for (const blade of matrix ? [0, 1, 2, 3, 4, 5, 6] : [0])
      for (const setup of matrix ? [0, 1, 2, 3, 4] : [0, 1, 3]) check(s, zone, rank, blade, setup);
  console.log("zone", zone, "tier", top[zone], JSON.stringify(tally));
}
assert(tally.different > 0);
console.log(JSON.stringify({ ...tally, top, ms: Math.round(performance.now() - start) }));
