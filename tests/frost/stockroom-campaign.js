"use strict";
// The same legal campaign with and without a reload on every return. Keep
// the dice outside the save so the test compares the complete loot stream.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/auto-battle");
const S = require("../../js/frost/sorties");
const O = require("../../js/frost/outfitter");
const T = require("../../js/frost/fittings");
const K = require("../../js/frost/kits");
const V = require("../../js/frost/arsenal");
const H = require("../../js/frost/rehearsal");
const Cadence = require("../../js/frost/cadence");
const Rhythm = require("../../js/frost/rhythm");

const timings = [[25], [1000 / 30], [50, 14, 12, 17, 83, 41, 12, 20], [1000 / 60]];
const gear = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
const wins = (g) => g.s.wins.reduce((a, b) => a + b, 0);

function contents(g, expected) {
  assert(g.s.bag.length <= K.carry && g.s.kits.chest.length <= K.capacity);
  const items = gear(g.s);
  assert.equal(items.length, expected.size);
  for (const item of items) assert(expected.has(item), "Unknown item after pickup or fitting");
  assert.equal(new Set(items).size, items.length, "The same item is held twice");
}

function checkpoint(g, stats) {
  const read = F.load(JSON.stringify(g.s), g.s.time);
  assert.deepEqual(read, g.s);
  stats.checks++;
  return read;
}

function fight(g, steps) {
  const view = { game: g, feedback: 0, hold: 0 };
  const start = g.s.time;
  let elapsed = 0;
  for (let frame = 0; !g.result && elapsed < 150000; frame++) {
    const dt = steps[frame % steps.length];
    elapsed += dt;
    g.advance(start + Math.round(elapsed));
    Cadence.run(view, dt / 1000, (step) => {
      A.step(g);
      g.step(step);
      Rhythm.tick(g, step, step);
      return step;
    });
  }
  assert(g.result, "Encounter did not finish");
  assert(!g.recycled, "An automatic series must leave enough room for all drops");
}

function changeOutfit(g, stats) {
  const job = O.search(O.open(g), 0, true, true, O.loose());
  let result;
  do result = job.next();
  while (!result.done);
  const top = result.value.plans[0];
  const next = top && O.prepare(g, top);
  if (!next) return;
  assert(T.apply(g, next));
  stats.changes += next.changes.length;
  assert(!T.apply(g, next), "Cannot apply the same fitting twice");
}

function runSeries(g, plan, steps, stats) {
  const current = S.current(g);
  const owned = new Set(gear(g.s));
  const start = g.s.laps;
  for (let n = 1; n <= plan.count; n++) {
    const before = wins(g);
    fight(g, steps);
    const won = g.result === "victory";
    assert.equal(wins(g), before + Number(won));
    stats.fights++;
    for (const item of g.trophies) {
      assert(!owned.has(item), "A drop was awarded twice");
      owned.add(item);
      stats.drops++;
    }
    contents(g, owned);
    checkpoint(g, stats);
    assert(S.finish(g, true));
    assert(!S.finish(g, true), "A receipt cannot settle twice");
    assert.equal(current.rows.length, n);
    const found = g.trophies.some((item) =>
      plan.quality && item.tier >= plan.quality && (plan.slot === -1 || plan.slot === item.slot)
    );
    assert.equal(Boolean(current.match), found);
    if (won && found) assert.equal(current.reason, "goal");
    if (current.phase === "stop") {
      const reason = current.reason;
      assert(["goal", "quota", "defeat", "room"].includes(reason), reason);
      if (reason === "quota") assert.equal(n, plan.count);
      assert(!S.tick(g, 10) && !S.depart(g, () => true));
      stats[reason]++;
      stats.stored += current.stored;
      break;
    }
    assert.equal(current.phase, "wait");
    assert(!found && n < plan.count);
    let ready = false;
    for (let i = 0; i < S.delay * 40; i++) {
      assert(!ready);
      g.advance(g.s.time + 25);
      ready = S.tick(g, 0.025);
    }
    assert(ready && S.depart(g, () => true));
  }
  assert.equal(current.phase, "stop");
  stats.laps += g.s.laps - start;
  S.close(g);
  g.home();
  assert(!A.current(g) && !S.current(g));
  changeOutfit(g, stats);
  contents(g, owned);
}

function counts() {
  return {
    fights: 0, forecasts: 0, checks: 0, changes: 0, drops: 0, laps: 0, stored: 0,
    goal: 0, quota: 0, room: 0, defeat: 0,
  };
}

function* campaign(weapon, round, reload) {
  let seed = 321001 + weapon * 12917 + round * 35017;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const steps = timings[(weapon + round) % timings.length];
  let g = new F.World(F.initial(0), undefined, random);
  V.refit(g, 0, weapon, 1);
  const initial = gear(g.s).length;
  const stats = counts();
  for (let i = 0; i < 40; i++) {
    const zone = i % 3 === 0 || !g.s.wins[0] ? 0 : i % 3 === 1 || !g.s.wins[1] ? 1 : 2;
    const rank = Math.min(g.clears(zone) + 1, 1 + Math.floor(i / 3));
    const offer = S.offer(g, zone, rank);
    assert(offer);
    const options = A.settings();
    const plan = { ...S.defaults(), count: 5, store: true };
    const ticket = S.packing(offer);
    const { room, free } = S.reserve(offer);
    if (room > free && !ticket) {
      const before = structuredClone(g.s);
      assert(!S.launch(g, offer, options, plan));
      assert(g.town && !S.current(g) && !A.current(g));
      assert.deepEqual(g.s, before, "A blocked departure must not spend or move anything");
      assert.equal(gear(g.s).length, initial + stats.drops);
      return { stats, seed, save: g.s };
    }
    if (i % 3 === 0) {
      const before = structuredClone(g.s), roll = seed;
      const h = H.start(g, offer, options);
      assert(h && H.step(h, Infinity) && H.valid(g, offer, options, h));
      assert(H.select(h, (weapon + i + round) % 3));
      assert.equal(seed, roll, "A rehearsal must not roll the next real drop");
      assert.deepEqual(g.s, before);
      options.mode = h.choice;
      stats.forecasts += h.done;
    } else options.mode = (i + weapon + round) % 4;
    // Alternate a fixed count, any rare item and a rare item for one slot.
    const goal = (i + round) % 3;
    if (goal) plan.quality = 2;
    if (goal === 2) plan.slot = (i + weapon + round) % F.slots.length;
    if (ticket) {
      assert(S.launchPacked(g, offer, options, plan, ticket));
      stats.stored += ticket.indices.length;
    } else assert(S.launch(g, offer, options, plan));
    runSeries(g, plan, steps, stats);
    while (g.task[3]) assert(g.claim());
    for (let p = 0; p < g.s.talents.length; p++) {
      while (g.learn(p)) {
        // Spend only earned points.
      }
    }
    const read = checkpoint(g, stats);
    yield { seed, save: g.s };
    if (reload) g = new F.World(read, undefined, random);
  }
  assert.fail("Capacity never stopped the campaign");
}

const total = counts();
let pairs = 0;
for (let round = 0; round < (process.argv.includes("--matrix") ? 12 : 1); round++) {
  for (let weapon = 0; weapon < 7; weapon++) {
    const live = campaign(weapon, round, false);
    const restored = campaign(weapon, round, true);
    try {
      for (;;) {
        const result = live.next();
        assert.deepEqual(restored.next(), result);
        if (!result.done) continue;
        for (const key of Object.keys(total)) total[key] += result.value.stats[key];
        pairs++;
        break;
      }
    } catch (error) {
      console.error({ round, weapon });
      throw error;
    }
  }
  console.log("Checked storage for", pairs, "paired campaigns");
}
assert(total.room && total.goal && total.quota);
console.log("PASS", JSON.stringify({ pairs, ...total }));
