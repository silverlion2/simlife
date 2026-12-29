"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F, P } = require("./hunt-fixture");
const R = require("../../js/frost/roost");
const L = require("../../js/frost/flight-log");
const A = require("../../js/frost/airmail");
const fly = (a, skip = -1, rate = 60, record = null) => {
  const pressed = new Set();
  let aim = 360;
  for (let n = 0; n < rate * (a.duration + 1) && !a.end; n++) {
    const ring = a.objects.find((o) => o.visible && !o.done && o.kind === "ring");
    const foe = a.objects.find((o) => o.visible && o.open && o.eta <= 0.36 && !pressed.has(o.id));
    if (ring && ring.eta <= 1.55) aim = ring.id === skip ? (ring.y < 360 ? 614 : 100) : ring.y;
    if (foe) pressed.add(foe.id);
    const input = { axis: 0, aim, strike: !!foe };
    if (record) L.record(record, a, 1 / rate, input);
    else A.step(a, 1 / rate, input);
    a.events.length = 0;
  }
  return a;
};
test("an old save can fly immediately. Coats require the corresponding real passage", () => {
  const { s, g } = world();
  delete s.roost;
  const fresh = F.load(JSON.stringify(s), 0);
  assert.deepEqual(fresh.roost, R.initial());
  Object.assign(s, { roost: R.initial() });
  for (const z of [-1, 0.1, 3, Number.NaN, null]) assert.equal(R.launch(g, z), null);
  for (const z of [0, 1, 2]) {
    assert.equal(R.launch(g, z, true), null);
    assert.equal(R.dress(s, z + 1), false);
    if (z) assert.equal(R.launch(g, z), null);
  }
  assert.equal(R.dress(s, 0, 1), false);
  assert.equal(R.launch(g, 0, 1), null);
  assert.equal(R.settle(g, null), null);
  assert(g.enterMoot(0));
  assert.equal(R.launch(g, 0), null);
});
test("three passages and three headwinds each give one payout. Recorded or copied flights give none", () => {
  const { s, g } = world();
  const other = world().g;
  const before = structuredClone(s);
  for (const z of [0, 1, 2])
    for (const hard of [false, true]) {
      const a = R.launch(g, z, hard),
        flight = L.start(a);
      assert.equal(R.settle(g, a), null);
      fly(a, -1, 144, flight);
      assert.equal(a.end, "win");
      const copy = L.seek(flight, flight.length);
      assert.equal(copy.a.stars, 3);
      assert.equal(R.settle(g, copy.a), null);
      assert.equal(R.settle(g, structuredClone(a)), null);
      assert.equal(R.settle(other, a), null);
      const p = R.settle(g, a);
      assert.equal(p.first, true);
      assert.equal(p.cloth, hard ? 3 : 2);
      assert.equal(p.style, hard ? 0 : z + 1);
      assert.equal(R.settle(g, a), null);
      assert(R.dress(s, z + 1));
      assert(R.valid(s));
      assert.equal(s.roost.style, z + 1);
    }
  assert.equal(s.pennants.cloth, 15);
  assert.deepEqual(s.roost.stars, [3, 3, 3, 3, 3, 3]);
  const reloaded = F.load(JSON.stringify(s), 0);
  assert.deepEqual(reloaded.roost, s.roost);
  assert.equal(reloaded.pennants.cloth, 15);
  before.roost = s.roost;
  before.pennants.cloth = 15;
  assert.deepEqual(s, before);
});
test("a loss, practice run and revisiting an old result cannot spend a captain or issue a cargo", () => {
  const { s, g } = world();
  s.pennants.order = 2;
  s.pennants.once = 0;
  s.pennants.cloth = P.capacity - 1;
  s.pennants.scraps = 2;
  const copy = structuredClone(s);
  const bad = R.launch(g, 0),
    record = L.start(bad);
  L.record(record, bad, 75, { axis: 0, aim: null, strike: false });
  assert.equal(bad.end, "lost");
  assert.equal(R.settle(g, bad).cloth, 0);
  const practice = L.seek(record, 0.1).a;
  fly(practice);
  assert.equal(practice.end, "win");
  assert.equal(R.settle(g, practice), null);
  assert.deepEqual(s, copy);
  const good = fly(R.launch(g, 0));
  assert.equal(R.settle(g, good).cloth, 1);
  const best = s.roost.score[0];
  const lower = fly(R.launch(g, 0), 0);
  const receipt = R.settle(g, lower);
  assert.equal(receipt.cloth, 0);
  assert.equal(receipt.first, false);
  assert.equal(receipt.record, false);
  assert.equal(receipt.prior, best);
  assert.equal(s.roost.score[0], best);
  assert.equal(s.roost.stars[0], 3);
  assert.equal(s.roost.wins[0], 2);
  copy.pennants.cloth = P.capacity;
  assert.deepEqual(s.pennants, copy.pennants);
});
test("ill-formed scores, inaccessible fliers, partial awards and cross-route saves fail the load boundary", () => {
  const { s } = world();
  for (const edit of [
    (r) => (r.version = 2),
    (r) => (r.cheat = true),
    (r) => (r.style = 2),
    (r) => (r.style = -1),
    (r) => (r.perch = 1),
    (r) => r.score.push(0),
    (r) => (r.stars[1] = 2),
    (r) => (r.wins[0] = 1),
    (r) => (r.wins = null),
    (r) => (r.wins[3] = r.score[3] = r.stars[3] = 1),
    (r) => (r.wins[2] = r.score[2] = r.stars[2] = 2),
    (r) => (r.wins[0] = r.score[0] = r.stars[0] = 4),
    (r) => (r.score[0] = r.stars[0] = r.wins[0] = 0.5),
  ]) {
    const b = structuredClone(s);
    edit(b.roost);
    assert.equal(R.valid(b), false);
    assert.throws(() => F.load(JSON.stringify(b), 0), /存档格式/);
  }
});
test("input logs reconstruct contacts and consecutive short frames exactly at 24, 61, 144 and 240 Hz", () => {
  for (const hz of [24, 61, 144, 240]) {
    const a = A.create(2, true),
      log = L.start(a);
    const wanted = new Map();
    const normalized = (state) => {
      const copy = structuredClone(state);
      delete copy.events;
      delete copy.carry;
      return copy;
    };
    for (let n = 0; n <= hz * 52 && !a.end; n++) {
      const ring = a.objects.find((o) => o.visible && !o.done && o.kind === "ring");
      const strike = !!a.objects.find((o) => o.open && !o.done);
      const before = a.frame;
      L.record(log, a, 1 / hz, { axis: 0, aim: ring?.y ?? 360, strike });
      if (a.frame !== before && (a.events.length || n % hz === 0 || a.end))
        wanted.set(a.time, normalized(a));
      a.events.length = 0;
    }
    const stamps = Array.from(wanted.keys());
    assert(stamps.length > 20);
    let cursor;
    for (const t of [...stamps, ...stamps.reverse()]) {
      cursor = L.seek(log, t, cursor);
      assert.deepEqual(normalized(cursor.a), wanted.get(t), hz + " Hz, " + t);
    }
    assert.equal(L.seek(log, -1).a.frame, 0);
    assert.equal(L.seek(log, 1000).a.frame, a.frame);
    assert(L.jump(log, 0, 1) >= 0);
    assert(L.jump(log, log.length, -1) <= log.length);
  }
});
