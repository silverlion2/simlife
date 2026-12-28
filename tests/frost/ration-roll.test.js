"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { city, build } = require("./sally-run");
const { market, sign } = require("./breadline-run");
const G = require("../../js/frost/grainbook"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  B = require("../../js/frost/borough"),
  L = B.larder,
  O = require("../../js/frost/ordinance"),
  W = require("../../js/frost/wardplan"),
  R = require("../../js/frost/ration-roll");
const reload = (s) => F.load(JSON.stringify(s), s.time),
  night = (s, details = true) => C.advance(s, F.route(s), C.pace - s.civic.tick, details).ledger;
function small() {
  const g = market(false);
  build(g, G.site(g.s));
  // Keep one loaf in the sealed southern granary. The nine public units
  // will last four full days plus one single portion at double rations.
  const q = L.quote(g, B.index(8, 4), "transfer", 0, 1);
  assert(q && L.sign(g, q));
  return g;
}
test("Roll compares the same door, even when issue time rotates, without charging food or writing a receipt", () => {
  for (const make of [small, city]) {
    const g = make(),
      s = g.s,
      policy = { ...O.policy(s), quay: 1, ration: 2, menu: 2 };
    const initial = structuredClone(s),
      base = reload(s);
    const plan = W.edictYear(g, policy, 20, true),
      rows = plan.roll;
    assert(rows.length >= 3);
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    assert.equal(new Set(rows.map((r) => r.name)).size, rows.length);
    assert(rows.some((r) => r.id < 0) && rows.some((r) => r.id >= 0));
    assert(!W.edictYear(g, policy).roll);
    assert.deepEqual(s, initial);
    sign(g, policy);
    for (let i = 0; i < 20; i++) {
      const a = R.snapshot(night(base)),
        b = R.snapshot(night(s));
      for (const row of rows) {
        assert.deepEqual(
          row.days[i].old,
          a.find((m) => m.id === row.id)
        );
        assert.deepEqual(
          row.days[i].meal,
          b.find((m) => m.id === row.id)
        );
      }
      const issue = (k) => rows.filter((row) => row.days[i].issue & k).length;
      const r = s.civic.edict.last,
        j = s.civic.south.last.supper;
      assert.equal(issue(1), r.hungry + j.hungry);
      assert.equal(issue(2), r.thirsty + j.dry);
      assert.deepEqual(reload(s), s);
    }
    for (const [j, row] of rows.entries()) {
      assert.equal(row.missed, row.days.filter((d) => d.issue).length);
      if (j) assert(rows[j - 1].first <= row.first);
    }
  }
});
test("A single fish on a double order means no old-town tax under the shared charter. Yesterday survives a relocation", () => {
  const g = small(),
    s = g.s;
  sign(g, { quay: 1, ration: 2 });
  const forecast = W.edictYear(g, O.policy(s), 20, true),
    row = forecast.roll.find((h) => h.id === -4);
  assert.equal(row.first, 4);
  assert.equal(row.days[4].meal.tax, 0);
  assert.equal(row.days[4].meal.fish, 1);
  row.days[4].meal.fish = 800;
  assert.equal(W.edictYear(g, O.policy(s), 20, true).roll.find((h) => h.id === -4).days[4].meal.fish, 1);
  for (let i = 0; i < 5; i++) night(s, false);
  const r = s.civic.edict.last;
  assert.deepEqual(r.plates, [
    { site: 3, food: 1, need: 2, bread: 0, fish: 1, tax: 0, dry: false, market: true },
  ]);
  assert.equal(r.gross, 0);
  assert.equal(r.hungry, 1);
  const copy = O.clone(s.civic.edict);
  copy.last.plates[0].tax = 8;
  assert.equal(r.plates[0].tax, 0);
  assert(g.relocate(3, 4));
  assert.equal(reload(s).civic.edict.last.plates[0].site, 3);
  const old = structuredClone(s);
  delete old.civic.edict.last.plates;
  assert.deepEqual(reload(old), old);
  night(old, false);
  assert.equal(old.civic.edict.last.plates[0].site, 4);
  for (const patch of [
    { tax: 1 },
    { market: false },
    { dry: true },
    { site: 19 },
    { need: 1 },
    { food: 0.25 },
    { fish: "1" },
    { fish: 0, bread: 1 },
    { fake: 1 },
  ]) {
    const changed = structuredClone(s);
    Object.assign(changed.civic.edict.last.plates[0], patch);
    assert.throws(() => reload(changed), /存档格式/);
  }
});
test("A long roll keeps the cursor on a real door, pages, wraps to the next shortage, and rejects stale cells", () => {
  const g = city(),
    draft = { ...O.policy(g.s), quay: 1, ration: 2 };
  const { roll } = W.edictYear(g, draft, 20, true);
  assert(roll.length > 10);
  const desk = { addresses: roll.map((h) => h.id), day: 0, year: true };
  R.turn(roll, desk, "portEdictRoll");
  assert(desk.households);
  for (const i of [1, 2]) {
    R.turn(roll, desk, "portEdictPage", 1);
    assert.equal(desk.house, roll[i * 5].id);
  }
  assert.equal(R.navigate(desk, "End"), "portEdictHouse:" + desk.house + ",19");
  assert.equal(R.navigate(desk, "PageUp"), "portEdictHouse:" + roll[5].id + ",0");
  assert(!R.navigate(desk, "Enter"));
  const from = structuredClone(desk);
  for (const [id, day] of [
    [10000, 0],
    [roll[0].id, 20],
    [roll[0].id, 1.5],
  ])
    R.turn(roll, desk, "portEdictHouse", id, day);
  R.turn(roll, desk, "portEdictPage", 1);
  assert.deepEqual(desk, from);
  const first = roll[0];
  assert(first.missed > 0);
  R.turn(roll, desk, "portEdictHouse", first.id, 19);
  R.turn(roll, desk, "portEdictIssue");
  assert.equal(desk.day, first.first);
  R.turn(roll, desk, "portEdictGraph");
  assert(!R.navigate(desk, "Home"));
});
