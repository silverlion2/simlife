"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { F, world } = require("./hunt-fixture");
const C = require("../../js/frost/civic");
const E = require("../../js/frost/estuary");
const { A, S } = E;
const M = require("../../js/frost/fishmarket");
const O = require("../../js/frost/outlands");
const load = (s) => F.load(JSON.stringify(s), s.time);
function wait(g, until) {
  for (let i = 0; i < 4300; i++) {
    if (until()) return;
    g.step(0.03125);
  }
  assert.fail("Course or cast did not finish " + g.h.x + "," + g.h.z);
}
function launch(open = true) {
  const data = world(810);
  const { g } = data;
  if (open) assert(C.found(g));
  assert(g.roam());
  assert(E.approach(g, E.landing(g), A.sites[0]));
  wait(g, () => !g.range.active);
  assert(E.launch(g));
  wait(g, () => !g.range.skiff.goal);
  return data;
}
function fish(g) {
  assert(E.cast(g));
  wait(g, () => !g.range.angling);
  return M.ticket(g.s, 0);
}
function dock(g) {
  assert(E.sail(g, M.harbor));
  assert.equal(g.range.course, M.harbor);
  wait(g, () => !g.range.skiff.goal);
  assert(M.near(g) && M.berth(g));
}
test("all fishing grounds and the walking bank have a water path to the same return berth", () => {
  const h = M.harbor;
  assert(S.wet(h.x, h.z));
  for (const p of A.sites) {
    assert(S.path(p, h).length && S.path(h, p).length, p.name);
    assert(O.R.gap(h, p) > 12, p.name);
  }
  const { g, s } = world(6102);
  assert(g.roam());
  assert(E.approach(g, E.landing(g), h));
  wait(g, () => !g.range.active);
  assert(E.launch(g));
  assert.equal(g.range.course, h);
  const berth = g.range.berth;
  wait(g, () => M.near(g));
  assert(M.berth(g));
  const r = g.range;
  assert.equal(r.skiff.speed, 0);
  assert.equal(r.skiff.pace, 0);
  assert.equal(r.course, null);
  assert.equal(r.skiff.goal, null);
  for (const [key, value] of [
    ["rescue", true],
    ["anger", 2],
    ["scout", {}],
    ["spoor", {}],
    ["pitch", {}],
    ["angling", {}],
  ]) {
    const old = r[key];
    r[key] = value;
    assert(!M.near(g));
    r[key] = old;
  }
  r.skiff.cover = 1;
  assert(!M.berth(g));
  r.skiff.cover = 0;
  assert(O.leave(g));
  assert(g.town);
  assert.deepEqual(load(s).range.where, [berth.x, berth.z]);
});
test("lifetime records on an older save earn no fresh delivery. One good cast survives reload, sale and recapture", () => {
  const { g, s, events } = launch();
  assert(!M.near(g));
  const t = fish(g);
  assert(t);
  assert.equal(events.filter(([n]) => n === "fishLanded").length, 1);
  assert.equal(M.count(s), 1);
  assert(!M.deliver(g, t, "store"));
  dock(g);
  const q = M.quote(g, 0, "store"),
    n = s.civic.goods[6];
  assert(q.qty >= 2 && q.qty <= 3);
  assert.equal(q.reason, "");
  assert(M.deliver(g, t, "store"));
  assert.equal(s.civic.goods[6], n + q.qty);
  assert(!M.deliver(g, t, "store"));
  const record = s.shoals.best[0];
  assert.equal(record, t.cm);
  const old = load(s);
  delete old.shoals.creel;
  const legacy = load(old);
  assert(!M.count(legacy));
  assert.equal(legacy.shoals.best[0], record);
  assert.equal(M.first(legacy, false), 0);
  assert(!M.deliver(new F.World(legacy), t, "store"));
  assert(E.sail(g, A.sites[0]));
  wait(g, () => !g.range.skiff.goal);
  const b = fish(g);
  const next = fish(g);
  assert(!M.current(s, t) && !M.current(s, b) && M.current(s, next));
  assert(next.cm >= b.cm);
  assert(O.leave(g) && g.town);
  const town = new F.World(load(s));
  assert(!M.deliver(town, next, "barter"));
  assert(!M.deliver(town, next, "whatever"));
  assert(!M.deliver(town, { ...next, cm: 0 }, "store"));
  assert(M.deliver(town, next, "store"));
  assert.equal(M.count(town.s), 0);
  assert.equal(load(town.s).shoals.best[0], Math.max(record, next.cm));
});
test("no stock in a closed city. A full warehouse, missing bread and a packed kit all preserve the fish", () => {
  const { g, s } = launch(false);
  const ticket = fish(g);
  dock(g);
  for (const mode of ["meal", "barter", "store"]) assert(!M.deliver(g, ticket, mode));
  assert.deepEqual(s.civic.goods, C.initial().goods);
  assert(O.leave(g));
  assert(C.found(g));
  const c = s.civic,
    x = M.quote(g, 0, "meal");
  c.goods[6] = C.room(s);
  c.goods[1] = 1;
  assert(!M.deliver(g, ticket, "store"));
  assert(!M.deliver(g, ticket, "meal"));
  c.goods[1] = 2;
  c.goods[6] = C.room(s) - (x.qty - 2);
  c.packed = 1;
  assert(!M.deliver(g, ticket, "meal"));
  assert.equal(c.packed, 1);
  assert.equal(M.count(s), 1);
  c.packed = -1;
  assert(M.deliver(g, ticket, "meal"));
  assert.equal(c.goods[1], 0);
  assert.equal(c.goods[6], C.room(s));
  assert.equal(c.packed, 0);
  assert.equal(M.count(s), 0);
  assert(!M.deliver(g, ticket, "meal"));
  assert.equal(C.unpack(g), false);
  assert.equal(load(s).civic.packed, 0);
  assert(g.enter(0));
  assert.equal(g.ration, 0);
  assert.equal(c.packed, -1);
  g.home();
  assert(g.enter(0));
  assert.equal(g.ration, -1);
});
test("cooking aboard spends the same ingredients and changes only the next eligible departure", () => {
  const { g, s } = launch();
  const t = fish(g);
  dock(g);
  const stat = g.h.max;
  const q = M.quote(g, 0, "meal");
  const town = new F.World(load(s));
  assert(M.deliver(town, t, "store"));
  assert(C.pack(town, 0));
  assert(M.deliver(g, t, "meal"));
  assert.deepEqual(s.civic, town.s.civic);
  assert.deepEqual(s.civic.goods, q.stock);
  assert.equal(g.h.max, stat);
  assert.equal(g.ration, -1);
  assert(M.near(g));
  assert(O.leave(g));
  assert(g.enter(0));
  assert.equal(g.ration, 0);
});
test("seven dockside exchanges spend one fresh catch at fair trade value, no overwrites or truncation", () => {
  const { g, s } = launch();
  dock(g);
  const kinds = new Set();
  for (const f of A.species) {
    const id = f.id;
    const p = A.sites.find((p) => (f.rare ? p.star >= 0 : p.fish === id));
    const log = (s.shoals = A.initial());
    log.count = 1;
    log.waters = 1 << p.id;
    log.best[id] = f.max;
    log.creel = log.best.slice();
    const t = M.ticket(s, id);
    assert.equal(M.first(s), id);
    assert.equal(M.grade(id, f.min), f.rare ? 4 : 2);
    const { kind, qty, portions, reason } = M.quote(g, id, "barter");
    assert.equal(reason, "");
    assert.equal(portions, f.rare ? 4 : 3);
    kinds.add(kind);
    assert(qty > 0 && C.prices[kind] * qty <= C.prices[6] * portions);
    s.civic.goods[kind] = C.room(s) - qty + 1;
    assert(!M.deliver(g, t, "barter"));
    assert.equal(M.count(s), 1);
    s.civic.goods[kind]--;
    assert(M.deliver(g, t, "barter"));
    assert.equal(s.civic.goods[kind], C.room(s));
    assert.equal(load(s).shoals.best[id], f.max);
  }
  assert.equal(kinds.size, 7);
  assert(!kinds.has(6));
});
test("a creel accepts only real centimetres bounded by the corresponding lifetime record", () => {
  const { g, s } = launch();
  const t = fish(g);
  const a = s.shoals.creel;
  assert.deepEqual(load(s), s);
  for (const bad of [
    null,
    0,
    {},
    [],
    a.slice(0, -1),
    [...a, 0],
    ...[1, 31, t.cm + 1, 33.4, "34", null, false, -1].map((x) => [x, ...a.slice(1)]),
    [0, 33, ...a.slice(2)],
  ]) {
    s.shoals.creel = bad;
    assert(!A.valid(s));
    assert.throws(() => load(s));
  }
  s.shoals.creel = a;
  s.shoals.extra = 1;
  assert.throws(() => load(s));
});
