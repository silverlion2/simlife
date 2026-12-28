"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/bastion");
const O = require("../../js/frost/ordinance");
const fs = require("node:fs"), vm = require("node:vm");
const ticket = vm.runInNewContext(
  fs.readFileSync(require.resolve("../../js/frost/south"), "utf8") + "\nFrostSouth.ticket",
  { FrostBorough: B, FrostCivic: C, FrostQuayside: {}, Art: { survey: {} } },
);
const { metropolis } = require("./metropolis");
const { wall, gate, tower, trace } = B.curtain;
const at = B.index;
const place = (x, y, k = 0, c) => B.place(at(x, y), k, 0, c);
const edit = (x, y, op = "remove") => ({ op, at: at(x, y) });
const fresh = () => new F.World(F.initial(0));
const reload = (s) => F.load(JSON.stringify(s), s.time);
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert.equal(q.error, "");
  assert(q.afford && q.changed && C.develop(g, q));
  assert(!C.develop(g, q));
  assert.deepEqual(reload(g.s), g.s);
  return q;
}
const camp = () => [
  ...B.avenue(8, 0, 8, 4),
  place(8, 3, gate), place(6, 3, wall), place(7, 3, wall), place(9, 3, wall), place(10, 3, wall),
  place(5, 3, tower), place(11, 3, tower),
  place(7, 2, 1), place(9, 2, 1), place(7, 1, 2), place(9, 1, 3),
];
test("a level one treasury buys a wall, gatehouse, paired signal towers and two provisioned homes", () => {
  const g = fresh(), s = g.s;
  const before = structuredClone(s);
  const q = B.quote(s, camp());
  assert.deepEqual(s, before);
  assert.deepEqual(q.payment, [74, 34, 0, 0, 60]);
  assert.deepEqual(B.battery(s.civic.south?.tiles, 1), { hp: 0, power: 0 });
  build(g, camp());
  const b = s.civic.south, net = B.network(b.tiles);
  assert.equal(net.fort.live, 7);
  assert.deepEqual(net.fort.lanes, [{ hp: 0, power: 5 }, { hp: 16, power: 0 }, { hp: 0, power: 5 }]);
  for (let i = 0; i < 3; i++) assert.deepEqual(B.battery(b.tiles, i), net.fort.lanes[i]);
  assert.deepEqual(B.stroke(b.tiles, B.gate, at(8, 4)), [8, 25, 42, 59, 76]);
  const outlook = C.outlook(s, F.route(s));
  assert.equal(outlook.next.civic.south.last.served, 2);
  assert.equal(outlook.next.civic.south.last.pop, 4);
  assert(!b.ticks);
});

test("a first-day pay slip separates two wards, spare labour and actual gate payroll", () => {
  const g = fresh(), s = g.s;
  build(g, B.settlement());
  const forecast = C.outlook(s, F.route(s)), work = forecast.result.ledger.south;
  const first = structuredClone(ticket(forecast));
  assert.deepEqual(first.old, { need: 1, bread: 0, fish: 0, cut: 1, short: 1, tax: 0 });
  assert.deepEqual(first.south, {
    need: 2, bread: 2, fish: 0, tax: 4,
    tray: { quay: 0, units: 2, homes: 2, hungry: 0, dry: 0, cut: 0, loaves: 4, fish: 0, aid: 0, before: 0, half: 0 },
  });
  assert.deepEqual([work.workers, work.regulars, work.residents, work.spare], [13, 7, 0, 6]);
  const before = structuredClone(s);
  const decree = C.edictQuote(g, { ...O.policy(s), watch: 2, joint: 1 });
  const trial = ticket(decree.prediction), a = trial.army;
  assert(a.joint && !a.bridge);
  assert.deepEqual([a.hands, a.need, a.duty, a.aid, a.grant, a.wage], [2, 1, 0, 0, 0, 0]);
  assert.equal(decree.prediction.result.ledger.south.spare, 4);
  assert(a.reserve > 0);
  assert.deepEqual(s, before);
  assert(C.edictApply(g, decree.ticket));
  build(g, [place(8, 1, gate)]);
  const next = C.outlook(s, F.route(s)), paid = ticket(next);
  const r = paid.army;
  assert(r.joint && r.bridge);
  assert.deepEqual([r.hands, r.trained, r.duty, r.wage, r.aid, r.grant], [2, 1, 1, 1, 1, 4]);
  assert.equal(paid.south.tax + paid.old.tax - r.wage, next.result.ledger.out.tax);
  assert.equal(paid.south.bread + r.bread, 3);
  assert.equal(O.muster(s), 0);
  const fallback = ticket(C.edictQuote(g, { ...O.policy(s), joint: 0 }).prediction);
  assert(!fallback.army.joint && !fallback.army.duty);
  C.advance(s, F.route(s), C.pace);
  assert.deepEqual(s.civic.edict.last, next.next.civic.edict.last);
  assert.equal(O.muster(s), 1);
  assert.deepEqual(reload(s), s);
});

test("a half-ration slip counts what residents eat, even when the store releases a whole item", () => {
  const g = fresh(), s = g.s;
  assert(g.relocate(3, 4));
  build(g, B.settlement());
  for (const menu of [0, 1]) {
    const q = C.edictQuote(g, { ...O.policy(s), ration: 0, menu });
    const slip = ticket(q.prediction);
    assert.equal(slip.half, menu + 1);
    assert.equal(slip.old.need, 0.5);
    assert.equal(slip.old.bread + slip.old.fish, 0.5);
    assert.equal(q.next.civil[menu], 1);
    assert.equal(slip.south.bread, 2);
    assert.equal(slip.old.cut + slip.old.short, 0);
  }
});

test("adding or lifting a gate keeps the paving, four exits, road grade and the original bridge", () => {
  const g = fresh(), s = g.s;
  build(g, [...B.avenue(8, 0, 8, 4), ...B.avenue(6, 3, 10, 3), edit(8, 3, "rise")]);
  const old = B.network(s.civic.south.tiles);
  const q = build(g, [place(8, 3, gate)]);
  assert.deepEqual(q.payment, [8, 4, 0, 0, 6]);
  const after = B.network(s.civic.south.tiles);
  assert.deepEqual(after.roads, old.roads);
  assert.deepEqual(after.bridge.cost, old.bridge.cost);
  assert.equal(after.cells[at(8, 3)].l, 2);
  assert.equal(after.bridge.cost[at(8, 3)], 5);
  assert.deepEqual(B.stroke(s.civic.south.tiles, at(6, 3), at(10, 3)), [57, 58, 59, 60, 61]);
  const strip = build(g, [edit(8, 3)]);
  assert.equal(strip.removed, 1);
  assert.deepEqual(strip.credit, [4, 2, 0, 0, 3]);
  assert.deepEqual(B.network(s.civic.south.tiles).bridge.cost, old.bridge.cost);
  assert.equal(B.ownerMap(s.civic.south.tiles)[at(8, 3)].k, 0);
  assert(!B.quote(s, [place(8, 3, gate), edit(8, 3)]).changed);
  for (const op of [place(8, 0, gate), place(8, 0, wall), place(8, 1, tower), place(7, 1, gate)]) {
    const invalid = B.quote(s, [op]);
    assert(invalid.error);
    assert(!C.develop(g, invalid));
  }
});

test("a dragged wall stops for a road, inhabited land or water and preserves even the original street blueprint", () => {
  const g = fresh(), s = g.s;
  build(g, B.settlement());
  C.advance(s, 0, 5, true);
  const b = s.civic.south, net = B.network(b.tiles);
  const before = structuredClone(s);
  const cross = (x, y, a, z) => trace(net, at(x, y), at(a, z), 5, B);
  assert.match(cross(5, 1, 7, 1).error, /已有建筑/);
  assert.match(cross(5, 2, 8, 2).error, /已有建筑/);
  assert.match(cross(2, 3, 6, 3).error, /先在路上建城门/);
  assert.match(cross(3, 0, 1, 2).error, /海面/);
  const bend = cross(4, 7, 6, 8);
  assert.equal(bend.error, "");
  assert.deepEqual(bend.marks, [at(4, 7), at(5, 7), at(6, 7), at(6, 8)]);
  assert.equal(bend.ops.length, 4);
  assert(bend.ops.every((o) => o.k === wall && o.c === 5));
  const old = B.design(b.tiles);
  assert.deepEqual(B.readDesign(old), old);
  assert.deepEqual(B.applyDesign(b.tiles, old, g.hall).ops, []);
  assert.deepEqual(s, before);
});

test("new blueprints pay again and never turn an occupied street into a gate", () => {
  const g = fresh();
  const first = build(g, camp());
  const layout = B.design(g.s.civic.south.tiles);
  const other = fresh();
  const second = build(other, B.applyDesign(B.initial().tiles, layout, other.hall).ops);
  assert.deepEqual(first.payment, second.payment);
  assert.deepEqual(B.design(other.s.civic.south.tiles), layout);
  const street = B.quote(fresh().s, B.avenue(8, 0, 8, 4)).tiles;
  const reuse = B.applyDesign(street, layout, 1);
  assert.equal(reuse.skipped, 4);
  assert(!reuse.ops.find((o) => o.at === at(8, 3)));
  for (const item of [{ r: 1 }, { risk: 1 }, { h: 1 }, { l: 2 }, { priority: 2 }]) {
    const forged = structuredClone(g.s);
    Object.assign(forged.civic.south.tiles.find((t) => t.k === wall), item);
    assert.throws(() => reload(forged), /存档/);
  }
});

test("a beacon slows fire growth once, neither puts out fires nor takes a patrol slot", () => {
  const g = fresh(), s = g.s;
  build(g, [...B.avenue(8, 0, 8, 5), place(8, 3, gate), place(7, 3, wall),
    place(6, 3, tower), place(7, 4, tower), place(7, 2, 1)]);
  const b = s.civic.south;
  assert.deepEqual([...B.network(b.tiles).fort.cover], [at(7, 2)]);
  const home = b.tiles.find((t) => t.k === 1);
  const first = C.advance(s, 0, 5, true).ledger.south;
  assert(!first.homes[0].warded);
  assert.equal(home.risk, 2);
  home.risk = 102;
  C.advance(s, 0, 5, true);
  assert.equal(home.risk, 101);
  assert.equal(b.last.extinguished, 0);
  home.risk = 0;
  build(g, [edit(7, 3)]);
  assert.equal(B.network(b.tiles).fort.cover.size, 0);
  assert.deepEqual(B.battery(b.tiles, 1), { hp: 0, power: 0 });
  C.advance(s, 0, 5, true);
  assert.equal(b.tiles.find((t) => t.k === 1).risk, 5);
});

test("a cut at the street or a missing wall interrupts only the affected signal", () => {
  const g = fresh(), s = g.s;
  build(g, camp());
  const b = s.civic.south;
  build(g, [edit(7, 3)]);
  const west = B.network(b.tiles);
  assert.equal(west.fort.source[at(5, 3)], -1);
  assert.equal(west.fort.source[at(11, 3)], at(8, 3));
  assert.deepEqual(west.fort.lanes, [{ hp: 0, power: 0 }, { hp: 8, power: 0 }, { hp: 0, power: 5 }]);
  build(g, [edit(8, 1)]);
  assert.equal(B.network(b.tiles).fort.live, 0);
  build(g, [place(8, 1)]);
  assert.equal(B.network(b.tiles).fort.live, 4);
});

test("all three built sectors reach their own cap, and a real sortie uses the signed layout", () => {
  const g = metropolis(), s = g.s;
  const old = [0, 1, 2].map((i) => W.hardware(g, i));
  const ops = [...B.avenue(8, 0, 8, 7), place(8, 6, gate)];
  for (let x = 0; x <= 16; x++) {
    if (x !== 8) ops.push(place(x, 6, wall));
    if (x !== 8) ops.push(place(x, 5, tower));
  }
  for (const x of [6, 7, 9, 10]) ops.push(place(x, 7, wall));
  const wins = structuredClone(s.bastion);
  build(g, ops);
  assert.deepEqual(s.bastion, wins);
  assert(g.enter(W.zone, 1));
  for (const lane of g.siege.gates) {
    const base = old[lane.id];
    assert.deepEqual(lane.battery, { hp: 24, power: 10 });
    assert.equal(lane.hp, base.max + 24);
    assert.equal(lane.max, lane.hp);
    assert.equal(W.output(lane, 1), W.output(base, 1) * 110 / 100);
  }
  const pending = B.quote(s, [edit(8, 6)]);
  assert(!C.develop(g, pending));
  g.home();
  build(g, [edit(8, 6)]);
  assert(g.enter(W.zone, 1));
  for (const lane of g.siege.gates) assert.equal(lane.hp, old[lane.id].max);
});
