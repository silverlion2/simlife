"use strict";
// Independent oracle. Enumerate every distribution of wins on four
// distinct routes (the last is the permanent route). There is no need to
// permute identical counts. Production and elapsed time commute, except for
// retained progress on the no-detour alternative. Check actual settlement
// separately, including a split at the millisecond before the last win.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const Q = require("../../js/frost/company");
const I = require("../../js/frost/itinerary");
const H = require("../../js/frost/quarry");
const W = require("../../js/frost/requisition");
const { market } = require("./breadline-run");
const { voyage } = require("./homecoming");
const n = Number(process.argv[2] || 1024);
assert(Number.isSafeInteger(n) && n >= 1 && n <= 65536);
let seed = 872816;
function roll(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
}
const ids = [0, 1, 2, 3],
  phases = [0, 0.0712, 0.425, 0.66, 0.95, 0.999];
const cap = 999999999;
const stats = {
  cases: 0,
  rows: 0,
  sign: 0,
  keep: 0,
  book: 0,
  away: 0,
  leaders: 0,
  saved: 0,
  legs: [0, 0, 0, 0],
  returnLeg: 0,
  sea: 0,
  capped: 0,
  reloaded: 0,
  real: 0,
};
const fresh = F.initial(0),
  startTown = market().s,
  cleared = voyage(3, undefined, undefined, true, true);
assert(cleared.town);
const campaign = cleared.s;
function party(z) {
  const s = structuredClone([fresh, startTown, campaign, fresh][z % 4]);
  const g = new F.World(s);
  if (z % 4 === 3) {
    // Stress all formations and unlike hunt durations without mutating
    // the earned campaign or the data used in the PC tests.
    s.party = 4 + roll(9);
    s.company.rank.fill(3 + roll(6));
    s.company.formation = roll(4);
    s.company.trait.fill(roll(2));
    s.company.active = [0, 1, 2].map((i) => i + roll(2) * 3);
    s.company.wins.fill(340);
    s.company.pennants.fill(1 + roll(5));
    s.company.banner = roll(4);
    s.laps = 2000 + roll(5);
    for (const r of ids) if (roll(2)) assert(H.sign(g, r, 1));
  }
  g.setRoute(roll(4));
  s.tick = phases[roll(phases.length)];
  s.paused = roll(4) === 0;
  if (z % 13 === 12) {
    s.stock[roll(3)] = cap - roll(17);
    s.stock[4] = cap - roll(13);
    stats.capped++;
  }
  return g;
}
function best(g, bill) {
  const s = g.s;
  const runs = ids.map((i) => g.periodAt(i));
  const cargo = ids.map((i) => g.output(i, F.district(s.buildings).income));
  const bonus = Q.measure(s, 0).extra + 1;
  const home = I.here(s);
  const gap = bill.map((v, i) => Math.max(0, v - s.stock[i]));
  const lowest = Math.min(...runs);
  let seconds = Infinity;
  // A bill built by sample() is known affordable in eight wins.
  const limit = 8 * Math.max(...runs) + 1e-6;
  for (let win = 1; (win - 1) * lowest < Math.min(seconds, limit); win++) {
    const leaders = Math.floor(((s.laps % 5) + win) / 5);
    for (let a = 0; a <= win; a++)
      for (let b = 0; b <= win - a; b++)
        for (let c = 0; c <= win - a - b; c++) {
          stats.rows++;
          const counts = [a, b, c, win - a - b - c];
          let cost = counts.reduce((x, q, i) => x + runs[i] * q, 0);
          if (counts[home] === win) cost -= s.tick * runs[home];
          if (cost >= seconds) continue;
          if (
            !gap.every(
              (v, k) => counts.reduce((x, q, i) => x + cargo[i][k] * q, k === 2 ? bonus * leaders : 0) >= v
            )
          )
            continue;
          seconds = cost;
        }
  }
  assert(Number.isFinite(seconds));
  return seconds;
}
function sample(g) {
  const s = g.s;
  const f = g.shipment(roll(4), 1 + roll(8)).cargo;
  const bill = f.map((v, i) => s.stock[i] + (roll(3) ? v : roll(v + 1)));
  if (!bill.some((v, k) => v > s.stock[k])) bill[0]++;
  return bill;
}
const paid = (s, bill) => bill.every((v, i) => v <= s.stock[i]);
function play(g, bill, away, small, decode) {
  const s = g.s,
    old = structuredClone(s),
    home = I.current(s)?.home ?? I.here(s);
  const p = W.plan(g, bill);
  assert.deepEqual(old, s);
  assert(p.forecast && p.stamp);
  const f = p.forecast;
  if (small)
    assert(
      Math.abs(best(g, bill) - f.seconds) < 1e-6,
      JSON.stringify({
        bill,
        stock: s.stock,
        tick: s.tick,
        laps: s.laps,
        route: home,
        expected: best(g, bill),
        p,
      })
    );
  if (p.status === "book") stats.book++;
  else if (p.status === "send") stats.sign++;
  else stats.keep++;
  if (p.stay) {
    stats.saved += p.stay.seconds - f.seconds;
    assert(p.stay.seconds + 1e-6 >= f.seconds);
  }
  if (p.signable) assert(W.send(g, bill, p.stamp));
  else assert(!W.send(g, bill, p.stamp));
  assert(!W.send(g, bill, p.stamp));
  assert(!s.paused);
  assert.deepEqual(s.stock, old.stock);
  if (p.status === "book") assert.deepEqual(s.company.itinerary, old.company.itinerary);
  const end = s.time + f.seconds * 1000;
  if (away) stats.away++;
  assert(f.seconds < 28800);
  g.advance(end - 1, away);
  assert(!paid(s, bill));
  assert.equal(s.laps - old.laps, f.count - 1);
  g.advance(end + 0.01, away);
  assert(paid(s, bill));
  assert.equal(s.laps - old.laps, f.count);
  assert.deepEqual(s.stock, f.stock);
  assert.equal(W.plan(g, bill).status, "ready");
  if (p.status !== "book") {
    assert.equal(I.here(s), home);
    assert.equal(I.current(s), undefined);
    if (p.order.length && f.legs.at(-1).route === home) stats.returnLeg++;
  }
  if (decode) {
    const t = F.load(JSON.stringify(s), s.time);
    assert.deepEqual(t.stock, s.stock);
    assert.equal(t.laps, s.laps);
    assert.deepEqual(t.company.itinerary, s.company.itinerary);
    stats.reloaded++;
  }
  stats.legs[f.legs.length - 1]++;
  if (f.legs.some((l) => l.route === 3)) stats.sea++;
  stats.leaders += f.leaders;
  stats.cases++;
}
const begin = performance.now();
for (let z = 0; z < n; z++) {
  const g = party(z);
  const bill = sample(g);
  play(g, bill, roll(2) === 0, true, z % 4 !== 3 && z % 7 === 0);
  if (z % 8 === 0) {
    const long = party(z + 1);
    const s = long.s;
    if (z % 16 === 0) {
      const home = I.here(s);
      assert(
        I.sign(
          long,
          home,
          ids.filter((i) => i !== home).map((r) => [r, roll(19) + 2])
        )
      );
      if (!s.paused) long.advance(s.time + long.period * 1630);
    }
    const list = s.stock.map((v, k) =>
      Math.min(cap, v + [roll(1360), roll(1433), roll(340), 0, roll(1560)][k])
    );
    play(long, list, true, false, true);
  }
}
// Fund the last town hall level with expedition income from the campaign.
const expanded = new F.World(structuredClone(campaign));
expanded.setRoute(0);
expanded.advance(expanded.s.time + 995000);
expanded.setRoute(1);
expanded.advance(expanded.s.time + 1220000);
assert(expanded.upgrade(expanded.s.buildings[0]));
for (const ops of [B.settlement(), B.quarter()]) {
  for (const route of ids) {
    const g = new F.World(structuredClone(expanded.s));
    g.setRoute(route);
    const s = g.s;
    s.stock = [1, 1, 0, s.stock[3], 0];
    s.tick = 0.693;
    const q = B.quote(s, ops);
    assert(!q.error && !q.afford && q.changed);
    play(g, q.payment, false, false, true);
    stats.real++;
  }
}
console.log(
  JSON.stringify(
    { ...stats, saved: Math.round(stats.saved), ms: Math.round(performance.now() - begin) },
    null,
    2
  )
);
