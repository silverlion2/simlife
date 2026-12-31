"use strict";
// A complete trip starts on the first quay. No item, stock or experience
// is injected. Keep one seeded die across loading so the second trip can
// isolate the effects of serializing the campaign after each return.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/auto-battle");
const V = require("../../js/frost/arsenal");
const D = require("../../js/frost/quay-draft");
const B = require("../../js/frost/borough");
const W = require("../../js/frost/quay-works");
const R = require("../../js/frost/requisition");
const C = require("../../js/frost/civic");
const H = require("../../js/frost/rehearsal");
const S = require("../../js/frost/sorties");
const O = require("../../js/frost/outfitter");
const T = require("../../js/frost/fittings");

const Cadence = require("../../js/frost/cadence");
const Rhythm = require("../../js/frost/rhythm");
const Fencing = require("../../js/frost/fencing");

function plan(g) {
  assert(g.setRoute(1));
  const history = [B.settlement(), [B.place(B.index(7, 10), 1), B.place(B.index(10, 10), 1)]];
  const original = structuredClone(g.s);
  // Add the two isolated houses and accept one suggestion for each.
  for (const home of history[1]) {
    const { offers } = W.plan(g.s, history.flat());
    const offer = offers.find((a) => a.homes.includes(home.at));
    assert(offer);
    history.push(offer.ops);
  }
  const q = B.quote(g.s, history.flat());
  assert(!q.error && !q.afford);
  const order = R.plan(g, q.payment);
  assert.equal(order.status, "send");
  assert.deepEqual(g.s, original);
  assert(R.send(g, q.payment, order.stamp));
  assert.equal(
    D.store(g, { history, futureOps: [], selected: B.gate, tab: 2, grid: true, cut: false, layer: "home" }),
    ""
  );
  return q;
}

function build(g, quote) {
  const p = D.preview(g);
  assert(!p.error && !p.saved.afford && p.current.afford);
  const paper = D.resume(g, p.id);
  const q = B.quote(g.s, paper.history.flat());
  assert.deepEqual(q.tiles, quote.tiles);
  assert.deepEqual(q.payment, quote.payment);
  const paid = g.s.stock.map((n, i) => n - q.payment[i]);
  assert(C.develop(g, q));
  assert.deepEqual(g.s.stock, paid);
  assert(!D.resume(g, p.id));
  assert(!C.develop(g, q));
  assert.deepEqual(g.s.stock, paid);
  return q.built;
}

const gear = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
function fit(g, prize) {
  const before = structuredClone(g.s),
    all = gear(g.s);
  const book = O.open(g),
    lock = O.loose();
  assert(book);
  lock[prize.slot] = O.identify(book, prize);
  assert(lock[prize.slot] >= 0);
  const job = O.search(book, 0, true, true, lock);
  let result;
  do result = job.next();
  while (!result.done);
  const { plans, visits } = result.value;
  const best = O.prepare(g, plans[1] || plans[0]);
  assert(best);
  assert.deepEqual(g.s, before);
  const proof = T.apply(g, best);
  assert(proof);
  assert.equal(g.s.equip[prize.slot], prize);
  const held = new Set(gear(g.s));
  assert.equal(held.size, all.length);
  for (const p of all) assert(held.has(p));
  return { visits, changes: best.changes.length };
}

function expedition(g, zone, goal, steps) {
  const before = structuredClone(g.s);
  const offer = S.offer(g, zone, 1);
  assert(offer);
  const preset = A.settings();
  const h = H.start(g, offer, preset);
  assert(H.step(h, Infinity));
  assert(h.rows && H.valid(g, offer, preset, h));
  assert.equal(h.done, H.count * A.modes.length);
  assert(H.select(h, goal));
  assert(h.choice >= 0);
  assert.deepEqual(g.s, before);
  const orders = { ...S.defaults(), count: 3, store: true };
  const options = { ...preset, mode: h.choice };
  const ticket = S.packing(offer);
  assert(ticket ? S.launchPacked(g, offer, options, orders, ticket) : S.launch(g, offer, options, orders));
  const state = S.current(g);
  const drops = [];
  let laps = 0;
  for (let i = 0; i < orders.count; i++) {
    // No renderer or hit stop. Follow the desktop wall clock, including a
    // few missed paints. Substeps belong to the live PC combat integrator.
    const view = { game: g, feedback: 0, hold: 0 };
    const start = g.s.time,
      seen = g.s.laps;
    let ms = 0;
    for (let frame = 0; ms < 150000 && !g.result; frame++) {
      const dt = steps[frame % steps.length];
      ms += dt;
      g.advance(start + Math.round(ms));
      Cadence.run(view, dt * 0.001, (step) => {
        A.step(g);
        g.step(step);
        Rhythm.tick(g, step, step);
        return step;
      });
    }
    laps += g.s.laps - seen;
    assert.equal(g.result, "victory");
    assert(!g.recycled);
    assert.equal(drops.length + g.trophies.length, new Set([...drops, ...g.trophies]).size);
    assert(S.finish(g, true));
    drops.push(...g.trophies);
    if (i === orders.count - 1) break;
    assert.equal(state.phase, "wait");
    // The team keeps delivering cargo during the visible countdown.
    let ready = false;
    for (let t = 0; t < S.delay * 40; t++) {
      assert(!ready);
      g.advance(g.s.time + 25);
      ready = S.tick(g, 0.025);
    }
    assert(ready);
    assert(S.depart(g, () => true));
  }
  assert.equal(state.reason, "quota");
  assert.equal(state.rows.length, orders.count);
  const held = new Set(gear(g.s));
  assert(drops.every((p) => held.has(p)));
  const prize = drops.sort((a, b) => F.power(b) - F.power(a))[0];
  assert(prize);
  assert(laps > 0);
  S.close(g);
  g.home();
  assert(!A.current(g));
  assert(!S.current(g));
  return {
    prize,
    laps,
    rows: state.rows,
    mode: h.choice,
    bouts: h.done,
    stowed: state.stored + (ticket?.indices.length || 0),
  };
}

function play(weapon, restore, initialSeed, steps) {
  let seed = initialSeed;
  const dice = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let g = new F.World(F.initial(0), undefined, dice);
  V.refit(g, 0, weapon, 1);
  assert.equal(Fencing.weapon(g.s), weapon);
  const quote = plan(g),
    checks = [];
  for (const zone of [0, 1, 2]) {
    const { prize, ...info } = expedition(g, zone, (zone + weapon) % 3, steps);
    const built = zone === 0 ? build(g, quote) : 0;
    const kit = fit(g, prize);
    while (g.task[3]) assert(g.claim());
    while (g.learn(0)) {
      // Spend only the points the player has actually earned.
    }
    const s = g.s;
    const save = JSON.stringify(s);
    const read = F.load(save, s.time);
    assert.deepEqual(read, s);
    if (restore) {
      g = new F.World(read, undefined, dice);
      assert(g.town && !S.current(g) && !A.current(g) && !D.available(g));
    }
    checks.push({ ...info, ...kit, built, save: structuredClone(s), seed });
  }
  return checks;
}

// The paired worlds use the same external dice, including after loading.
// The game itself does not store a future drop sequence.
const timings = [
  [25],
  [1000 / 24],
  [1000 / 30],
  [1000 / 60],
  [1000 / 90],
  [1000 / 120],
  [1000 / 144],
  [12, 18, 26, 50, 11, 80],
];
// One set of counts per pair. Running the comparison never awards a second set of drops.
const stats = {
  journeys: 0,
  encounters: 0,
  previews: 0,
  lapsDuringCombat: 0,
  stored: 0,
  fits: 0,
  restores: 0,
  constructed: 0,
};
const matrix = process.argv.includes("--matrix");
for (let round = 0; round < (matrix ? 32 : 1); round++) {
  for (let weapon = 0; weapon < 7; weapon++) {
    const seed = 811 + weapon + round * 73;
    const steps = timings[round % timings.length];
    try {
      const a = play(weapon, false, seed, steps);
      const b = play(weapon, true, seed, steps);
      assert.deepEqual(b, a);
      ++stats.journeys;
      for (const row of a) {
        stats.encounters += row.rows.length;
        stats.previews += row.bouts;
        stats.lapsDuringCombat += row.laps;
        stats.stored += row.stowed;
        stats.fits += row.changes;
        stats.constructed += row.built;
        stats.restores++;
      }
    } catch (error) {
      console.error({ weapon, round, seed, steps });
      throw error;
    }
  }
  console.log("checked", round + 1, stats.journeys, "paired journeys");
}
assert(stats.stored > 0 && stats.fits > 0 && stats.constructed > 0);
console.log("PASS", JSON.stringify(stats));
