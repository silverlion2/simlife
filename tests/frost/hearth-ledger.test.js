"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const B = require("../../js/frost/borough");
const G = require("../../js/frost/grainbook");
const I = require("../../js/frost/itinerary");
const H = require("../../js/frost/hearth-ledger");
const { run, duel } = require("./homecoming");
const { market, sign } = require("./breadline-run");
const { build } = require("./sally-run");

const i = B.index,
  house = i(7, 1),
  well = i(7, 2),
  stalls = i(9, 2),
  tower = i(7, 0);
const read = (g, at = house) => H.read(g.s, F.route(g.s), at);
const change = (g, at, priority) => build(g, [{ op: "priority", at, priority }]);
const issue = (report, kind) => report.issues.find((row) => row.kind === kind);
function village() {
  const g = run();
  build(g, B.settlement());
  return g;
}

// Compare the visit to a real settlement on the live save. Use World.advance
// separately for signed orders, since those can switch routes mid-shift.
function settle(g, at = house) {
  const before = structuredClone(g.s);
  const report = read(g, at),
    n = report.night;
  assert.deepEqual(g.s, before);
  const row = C.advance(g.s, F.route(g.s), n.turns, true).ledger.south.by.get(at);
  assert.equal(n.day, g.s.civic.day);
  assert.deepEqual([n.h, n.pop, n.risk, n.levy], [row.t.h, B.population(row.t), row.t.risk, row.levy]);
  assert.deepEqual(n.plate, { relief: 0, ...row.plate });
  assert.deepEqual(n.needs, row.need);
  assert.equal(n.watch, row.warded);
  assert.equal(n.water, !!row.from[2]);
  assert.equal(n.fed, !B.supper.short(row));
  assert.equal(n.served, row.open && !!row.from[2] && !B.supper.short(row));
  return report;
}

test("a visit requires a finished home and returns independent copies of tonight's shift and deed", () => {
  const g = run(),
    s = g.s;
  assert.equal(read(g), null);
  const q = B.quote(s, B.settlement());
  assert.equal(read(g), null);
  assert(C.develop(g, q));
  for (const at of [-1, B.size, B.gate, well, tower, i(6, 1), null, "24", house + 0.5])
    assert.equal(read(g, at), null);
  assert.equal(H.read(s, 4, house), null);
  C.advance(s, F.route(s), 2);
  const data = read(g),
    prior = structuredClone(data);
  data.upgrade.cost.fill(0);
  data.services.length = 0;
  data.night.needs.push("changed");
  data.night.plate.food = 0;
  assert.deepEqual(settle(g), prior);
  assert.equal(prior.night.turns, C.pace - 2);
  assert.deepEqual([prior.address, prior.now.h, prior.now.pop, prior.night.pop], ["H2", 0, 0, 2]);
  assert.deepEqual(prior.issues, []);
  assert.deepEqual(
    prior.services.map((p) => [p.at, p.address, p.cost, p.used, p.capacity]),
    [
      [well, "H3", 1, 2, 6],
      [stalls, "J3", 1, 2, 5],
      [tower, "H1", 1, 6, 6],
    ]
  );
  assert.deepEqual(prior.upgrade.short, [4, 0, 0, 0, 0]);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});

test("a moved family and a rebuilt doorstep keep distinct records after a reload", () => {
  const g = village(),
    at = i(6, 2);
  settle(g);
  const first = read(g);
  build(g, [{ op: "move", from: house, at, r: 1 }]);
  assert.equal(read(g), null);
  build(g, [B.place(house, 1)]);
  const saved = F.load(JSON.stringify(g.s), g.s.time);
  const moved = H.read(saved, F.route(saved), at);
  assert.deepEqual(moved.now, first.now);
  assert.equal(moved.address, "G3");
  assert.equal(H.read(saved, F.route(saved), house).now.pop, 0);
});

test("water, meals and street access have independent causes and real reachable destinations", () => {
  const g = village();
  change(g, well, 0);
  const dry = settle(g);
  assert.equal(issue(dry, "water").at, well);
  assert(dry.night.fed && !dry.night.served && !dry.night.water);
  change(g, well, 1);
  change(g, stalls, 0);
  const hungry = settle(g);
  assert.equal(issue(hungry, "food").at, stalls);
  assert(!hungry.night.fed && hungry.night.water && !hungry.night.levy);
  build(g, [{ op: "remove", at: i(8, 1) }]);
  const cut = settle(g);
  assert.equal(issue(cut, "road").at, house);
  assert(!cut.night.linked && !cut.night.open);
  assert(cut.issues.every((row) => row.at === house));
  assert.deepEqual(cut.services, []);
});

test("a full market and a full well are located from real service radii", () => {
  const g = run();
  build(g, [
    ...B.avenue(8, 0, 8, 5),
    B.place(tower, 3),
    B.place(i(9, 0), 2),
    ...[1, 2, 3, 4].flatMap((y) => [B.place(i(7, y), 1), B.place(i(9, y), 1)]),
  ]);
  const far = settle(g, i(9, 4));
  assert.equal(issue(far, "water").at, i(9, 0));
  assert.equal(issue(far, "food").at, tower);
  assert.match(issue(far, "food").detail, /满额/);
  assert.deepEqual(far.services, []);
});

test("ignition keeps the last delivery and extinguishing takes a full shift before reopening", () => {
  const g = village();
  change(g, tower, 0);
  for (let day = 0; day < 30 && read(g).night.risk < 100; day++) settle(g);
  const warning = settle(g);
  assert(warning.now.risk < 100 && warning.night.risk >= 100 && warning.night.served);
  assert.equal(issue(warning, "watch").at, tower);
  assert.match(issue(warning, "fire").detail, /今夜/);
  assert(!read(g).night.open);
  change(g, tower, 2);
  const closed = settle(g);
  assert(closed.now.risk >= 100 && closed.night.risk < 100 && closed.night.watch);
  assert(!closed.night.open && !closed.night.fed && !closed.upgrade.ready);
  assert.match(issue(closed, "fire").detail, /恢复/);
  assert(settle(g).night.served);
});

function supply(g, at, loaves) {
  const L = B.larder;
  for (const [action, k, n = 0] of [
    ["transfer", 0, loaves],
    ["plan", 1],
    ["dest", 1],
  ])
    assert(L.sign(g, L.quote(g, at, action, k, n)));
}

test("one granary run per box does not turn a half-filled double order into a served meal", () => {
  const g = market(false),
    at = i(8, 4);
  build(g, G.site(g.s));
  sign(g, { quay: 1, ration: 2 });
  supply(g, at, 5);
  const report = settle(g),
    n = report.night;
  assert.deepEqual([n.plate.food, n.plate.need, n.fed, n.served], [1, 2, false, false]);
  assert.match(n.meal, /常平仓/);
  assert.equal(issue(report, "food").at, at);
  const store = report.services.find((p) => p.k === 20);
  assert.deepEqual([store.at, store.used, store.capacity], [at, 2, 2]);
});

test("two separate granaries supplying one supper keep both delivery addresses", () => {
  const g = market(false),
    near = i(9, 0),
    far = i(8, 4);
  build(g, [...G.site(g.s).filter((op) => op.at !== i(7, 2)), B.place(near, 20)]);
  sign(g, { quay: 1, ration: 2 });
  for (const at of [near, far]) supply(g, at, 1);
  const report = settle(g);
  assert(report.night.served);
  assert.equal(report.night.plate.aid, 2);
  assert.deepEqual(
    report.services.filter((p) => p.k === 20).map((p) => [p.at, p.used, p.cost]),
    [
      [near, 1, 1],
      [far, 1, 2],
    ]
  );
});

test("signed detours delivering fish change the actual need for relief before the same night", () => {
  const g = run(),
    s = g.s;
  const next = () => {
    const day = s.civic.day;
    for (let n = 0; n < C.pace && day === s.civic.day; n++)
      g.advance(s.time + Math.ceil((1 - s.tick) * g.period * 1000));
    assert.equal(s.civic.day, day + 1);
  };
  build(g, G.site(s));
  assert(C.comfort(g, true));
  next();
  assert(g.relocate(3, 4));
  build(g, G.market(s));
  next();
  const ordinary = read(g).night;
  assert(ordinary.plate.relief && ordinary.served && ordinary.levy > 0);
  assert.match(ordinary.meal, /救济/);
  assert(
    I.sign(g, 0, [
      [1, 1],
      [3, 4],
    ])
  );
  assert(C.forecast(s, F.route(s)).result.ledger.south.by.get(house).plate.relief);
  const before = structuredClone(s),
    predicted = read(g).night;
  assert.deepEqual(s, before);
  assert.equal(predicted.plate.relief, 0);
  assert.match(predicted.meal, /街市/);
  next();
  assert.equal(s.civic.day, predicted.day);
  assert.equal(s.civic.south.last.served, 2);
  assert.equal(read(g).now.h, predicted.h);
  assert(B.claim(g, 0));
});

test("paid levels use current standing and the exact upgrade price, surviving a subsequent vacancy", () => {
  const g = run(),
    s = g.s;
  for (let battle = 0; battle < 2; battle++) {
    assert(g.enter(0));
    assert.equal(duel(g, true), "victory");
    g.home();
  }
  for (const route of [0, 1, 2]) {
    g.setRoute(route);
    g.advance(s.time + Math.ceil(g.period * 48000));
  }
  assert(g.upgrade(s.buildings[0]));
  const place = (x, y, k) => B.place(i(x, y), k);
  build(g, [
    ...B.avenue(8, 0, 8, 5),
    place(7, 1, 1),
    place(9, 1, 2),
    place(9, 0, 3),
    place(7, 0, 7),
    place(9, 2, 8),
    place(7, 2, 10),
    place(6, 3, 9),
    place(9, 4, 4),
    place(6, 5, 5),
  ]);
  assert(B.regulate(g, 1));
  assert(C.setTax(g, 0));
  assert(g.setRoute(3));
  for (const [n, standing] of [
    [2, 4],
    [3, 9],
    [4, 14],
  ]) {
    for (let day = 0; read(g).now.h < standing && day < 10; day++) {
      const { now, upgrade } = settle(g);
      assert(now.h < standing && !upgrade.ready);
    }
    if (n === 4) {
      assert.match(read(g).upgrade.reason, /议事厅/);
      assert(g.upgrade(s.buildings[0]));
    }
    const { upgrade } = read(g);
    assert(upgrade.ready);
    assert.deepEqual([upgrade.level, upgrade.standing, upgrade.hall], [n, standing, n - 1]);
    const q = B.quote(s, [{ op: "rise", at: house, permit: 1 }]);
    assert.deepEqual(q.payment, upgrade.cost);
    assert(C.develop(g, q));
    assert.equal(read(g).now.roof, upgrade.roof);
    assert.equal(read(g).now.permit, 1);
  }
  build(g, [{ op: "remove", at: i(8, 1) }]);
  C.advance(s, F.route(s), 12 * C.pace);
  const { now, upgrade } = read(g);
  assert.deepEqual([now.h, now.pop, now.level, now.permit, upgrade], [0, 0, 4, 1, null]);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
