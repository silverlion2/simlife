"use strict";
// Close a real series at each boundary. A new PC session gets only the
// persistent character and the party's elapsed time, never the live orders.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Arms = require("../../js/frost/arsenal");
const A = require("../../js/frost/auto-battle");
const S = require("../../js/frost/sorties");
const R = require("../../js/frost/records");
const { run, voyage } = require("./homecoming");
const key = "campaign.orders.test";
const vault = require("../../js/frost/vault")(F, key, false);
const hour = 3600000;
const counts = { profiles: 0, checkpoints: 0, reopens: 0, refused: 0, paused: 0 };

function memory() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
}

function put(records, storage, s) {
  records.put(storage, s);
  assert.notEqual(records.automatic(storage, s, s.time), false);
  return true;
}

function open(storage, now) {
  const records = R.create(key, vault);
  const s = F.load(records.read(storage), now);
  assert(s);
  records.prepare(s, now);
  const g = run(31, s);
  assert(g.town && !g.result && !S.current(g) && !A.current(g));
  assert(!S.tick(g, 1) && !S.depart(g, () => assert.fail("Stale countdown")));
  counts.reopens++;
  return { records, g };
}

const combat = (s) => [s.wins, s.level, s.points, s.xp, s.bag, s.equip, s.kits, s.fights];

function checkAway(raw, before, wait) {
  const storage = memory();
  storage.setItem(key, raw);
  const now = before.time + wait;
  const { records, g } = open(storage, now);
  const s = g.s;
  const laps = g.advance(now, true);
  assert.deepEqual(combat(s), combat(before));
  assert.equal(s.time, now);
  assert.equal(laps, s.laps - before.laps);
  if (before.paused || !wait) {
    assert.equal(laps, 0);
    assert.deepEqual(s, { ...before, time: now });
  } else {
    assert(laps > 0);
    assert.equal(s.offline.seconds, Math.min(wait, hour * 8) / 1000);
    assert.equal(s.offline.end, now);
  }
  put(records, storage, s);

  // Reopening the saved receipt at the same instant cannot pay twice.
  const next = open(storage, now);
  assert.equal(next.g.advance(now, true), 0);
  assert.deepEqual(next.g.s, s);
  next.g.advance(now + 35000);
  put(next.records, storage, next.g.s);
  assert.throws(() => records.put(storage, s), R.Conflict);
  counts.refused++;

  // Compare the whole settlement, except the two absolute wall clock times.
  return { ...s, time: 0, offline: { ...s.offline, end: 0 } };
}

function play(save, weapon, zone, pauseParty) {
  const storage = memory();
  const records = R.create(key, vault);
  assert.equal(records.read(storage), null);
  const g = run(1521 + weapon, structuredClone(save));
  Arms.refit(g, 0, weapon, 1);
  g.s.paused = pauseParty;
  records.prepare(g.s, g.s.time);
  const write = () => put(records, storage, g.s);
  function checkpoint() {
    write();
    const raw = storage.getItem(key);
    const before = JSON.parse(raw);
    assert.deepEqual(before, g.s);
    const resume = (wait) => checkAway(raw, before, wait);
    for (const wait of [0, 60000, hour]) resume(wait);
    const capped = resume(8 * hour);
    for (const days of [1, 30]) assert.deepEqual(resume(days * 24 * hour), capped);
    assert.deepEqual(g.s, before);
    counts.checkpoints++;
    if (pauseParty) counts.paused++;
  }

  const offer = S.offer(g, zone, 1);
  assert(offer);
  const ticket = S.packing(offer);
  const options = { mode: weapon % 3 };
  const plan = { ...S.defaults(), count: 3, store: true };
  assert(ticket ? S.launchPacked(g, offer, options, plan, ticket) : S.launch(g, offer, options, plan));
  const series = S.current(g);
  checkpoint();
  for (let battle = 1; battle <= plan.count; battle++) {
    const waves = new Set();
    for (let i = 0; i < 6000 && !g.result; i++) {
      A.step(g);
      g.step(0.025);
      g.advance(g.s.time + 25);
      if (!g.result && !waves.has(g.wave)) {
        checkpoint();
        waves.add(g.wave);
      }
    }
    assert.equal(g.result, "victory");
    assert.equal(waves.size, 3);
    S.finish(g, write());
    checkpoint();
    if (battle === plan.count) {
      assert.equal(series.reason, "quota");
      break;
    }
    assert.equal(series.phase, "wait");
    let ready = false;
    for (let i = 0; i < 40 * S.delay; i++) {
      g.advance(g.s.time + 25);
      ready = S.tick(g, 0.025);
      if (i + 1 === 20 * S.delay) checkpoint();
    }
    assert(ready && S.depart(g, write));
  }
  counts.profiles++;
}

const weapons = process.argv.includes("--matrix") ? 7 : 1;
const trained = voyage(3, undefined, undefined, false, true).s;
for (let weapon = 0; weapon < weapons; weapon++) {
  play(F.initial(0), weapon, 0, false);
  for (let zone = 0; zone < 3; zone++) play(trained, weapon, zone, false);
  play(trained, weapon, weapon % 3, true);
  console.log("Checked", weapon + 1, "weapons,", counts.checkpoints, "checkpoints");
}
assert.equal(counts.profiles, weapons * 5);
assert.equal(counts.checkpoints, counts.profiles * 15);
assert.equal(counts.paused, weapons * 15);
assert.equal(counts.refused, counts.checkpoints * 6);
assert.equal(counts.reopens, counts.refused * 2);
console.log("PASS", JSON.stringify(counts));
