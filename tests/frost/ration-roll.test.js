"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { city, build } = require("./sally-run");
const { run } = require("./homecoming");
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

const at = B.index;
const stop = (x, y) => ({ op: "priority", at: at(x, y), priority: 0 });
function street(extra = [], shop = true) {
  const g = run();
  build(g, G.site(g.s));
  if (shop) build(g, G.market(g.s));
  if (extra.length) build(g, extra);
  return g;
}
const southern = (s) => R.snapshot(night(s)).filter((m) => m.id >= 0);
function advice(m) {
  const message = R.reason(m, m.id >= 0);
  assert(!/[<>]|undefined|NaN/.test(message) && message.length <= 30, message);
  return message;
}
test("The two H homes stop on fire nights 16–18 only, including a meter that has dropped at closing", () => {
  for (const tower of [false, true]) {
    const g = run(),
      s = g.s;
    build(g, G.homestead(s).filter((op) => tower || op.k !== 7));
    if (tower) build(g, [stop(7, 0)]);
    sign(g, { quay: 1, ration: 1 });
    const saved = structuredClone(s),
      plan = W.edictYear(g, O.policy(s), 20, true);
    const homes = plan.roll.filter((row) => row.id >= 0);
    assert.deepEqual(homes.map((row) => row.name), ["H2", "H3"]);
    assert.deepEqual(s, saved);
    for (let day = 1; day <= 19; day++) {
      const ledger = night(s),
        actual = R.snapshot(ledger);
      for (const row of homes) {
        const { meal, issue } = row.days[day - 1];
        assert.deepEqual(meal, actual.find((h) => h.id === row.id));
        const meter = ledger.south.by.get(row.id).t.risk;
        if (day === 15) assert(meter >= 100);
        if (day === 18) assert(meter < 100);
        if (day >= 16 && day <= 18) {
          assert.equal(issue, 3);
          assert.equal(meal.route, "火情停用");
          const hint = advice(meal);
          assert.match(hint, tower ? /给 H1 望火楼派工，恢复巡防/ : /加设望火楼，安排巡防/);
          assert.doesNotMatch(hint, /街市|公库|预留/);
        } else {
          assert.equal(issue, 0);
          assert.match(advice(meal), /粮水齐备/);
        }
      }
    }
    const html = R.calendar(plan, { house: homes[0].id, day: 15 }, "现令", () => "");
    assert(html.includes("<small>" + advice(homes[0].days[15].meal) + "</small>"));
    assert.deepEqual(reload(s), s);
  }
});
test("A broken street, an uncovered door, an idle well and a full market have different remedies", () => {
  const broken = street([{ op: "remove", at: at(8, 1) }]);
  const unserved = street([], false);
  const water = street([stop(9, 1)]), both = street([stop(9, 1), stop(9, 2)]);
  for (const h of southern(broken.s)) {
    assert.equal(h.route, "断路");
    assert.match(advice(h), /补铺街道接通 I1 桥头/);
  }
  for (const h of southern(unserved.s)) {
    assert.equal(h.route, "未配送");
    assert.match(advice(h), /街市未覆盖.*开仓周济/);
  }
  for (const h of southern(water.s)) {
    assert(h.food === h.need && h.dry);
    assert.match(advice(h), /餐已送足，J2 井亭停工。恢复派工/);
  }
  for (const h of southern(both.s)) {
    assert(h.food === 0 && h.dry);
    assert.match(advice(h), /J3 街市停工.*J2 井亭停工.*恢复派工/);
  }
  const crowded = street([[7, 0], [9, 0], [7, 3], [9, 3]].map(([x, y]) => B.place(at(x, y), 1)));
  const missed = southern(crowded.s).filter((m) => !m.food);
  assert.equal(missed.length, 1);
  assert.match(advice(missed[0]), /街市名额已满.*增设或升级街市/);
});
test("Public stock, protected loaves and partial warehouse relief stay distinct", () => {
  const move = (g, kind, n) => assert(L.sign(g, L.quote(g, at(8, 4), "transfer", kind, n)));
  const held = street(), relief = street([], false), empty = street();
  move(held, 0, 5);
  move(held, 0, 1);
  for (let i = 0; i < 4; i++) move(held, 1, 1);
  move(held, 0, -1);
  move(held, 0, -1);
  assert(B.regulate(held, 2));
  const short = southern(held.s).find((h) => !h.food);
  assert.match(advice(short), /口粮已预留.*调低老城储备/);
  assert.equal(held.s.civic.goods[1], 1);
  move(relief, 0, 5);
  assert(L.sign(relief, L.quote(relief, at(8, 4), "plan", 1)));
  sign(relief, { quay: 1, ration: 2 });
  for (const h of southern(relief.s)) {
    assert.equal(h.route, "常平仓");
    assert.match(advice(h), /分餐后缺1份.*仓粮/);
  }
  for (let i = 0; i < 5; i++) night(empty.s);
  for (const h of southern(empty.s)) {
    assert.equal(h.route, "J3 街市");
    assert.match(advice(h), /公库口粮耗尽.*补充面包或鱼/);
  }
});
test("Reopening the patrol puts a fire out after the missed delivery and restores service the next night", () => {
  const g = run();
  build(g, G.homestead(g.s));
  build(g, [stop(7, 0)]);
  sign(g, { quay: 1, ration: 1 });
  for (let day = 0; day < 15; day++) night(g.s);
  build(g, [{ op: "priority", at: at(7, 0), priority: 1 }]);
  const last = southern(g.s), next = southern(g.s);
  assert.equal(last.length, 2);
  assert.equal(next.length, 2);
  for (const h of last) assert.match(advice(h), /巡防已在当夜灭火/);
  for (const h of next) assert.match(advice(h), /粮水齐备/);
});
