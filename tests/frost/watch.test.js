"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/watch");
const { metropolis } = require("./metropolis");
let fixture;
function setup(roads = true) {
  fixture ??= JSON.stringify(metropolis().s);
  const g = new F.World(JSON.parse(fixture));
  const { s } = g,
    c = s.civic;
  if (!roads) c.paving.fill(0);
  assert(W.charter(g, -1));
  const b = (site) => s.buildings.find((o) => o.site === site);
  const send = (i, site, post = false) => W.deploy(g, i, site, post, C.plots, C.roadMap(c.paving));
  const day = () => C.advance(s, 1, C.pace - c.tick);
  return { g, s, c, w: c.watch, b, send, day };
}
test("charter is opt-in, resumable and validated on save migration", () => {
  const early = new F.World(F.initial(1));
  assert(!W.charter(early, -1));
  assert(C.found(early));
  assert(!W.charter(early, -1));
  const old = structuredClone(early.s);
  delete old.civic.watch;
  assert.deepEqual(F.load(JSON.stringify(old), 1), early.s);
  const { g, w, s, b, day } = setup();
  assert(!W.charter(g, -1));
  day();
  assert.equal(w.nights, 1);
  assert(W.charter(g, 1));
  assert(!W.charter(g, 1));
  const before = structuredClone(w);
  b(2).risk = [100, 0, 0];
  day();
  assert.deepEqual(w, before);
  assert.equal(b(2).risk[0], 100);
  assert(W.charter(g, 0));
  day();
  assert.equal(w.nights, 2);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  for (const patch of [
    (t) => (t.civic.watch.crews[0].post = 19),
    (t) => (t.civic.watch.active = 1),
    (t) => (t.civic.watch.crews[2].rank = -1),
    (t) => (t.civic.watch.yesterday.saved[1] = 100),
    (t) => (t.civic.watch.safe = 572),
    (t) => (t.buildings[0].risk = [1, 101, 101]),
    (t) => (t.buildings[0].risk = [4.7, 2, 6]),
    (t) => (t.civic.watch = null),
  ]) {
    const t = structuredClone(s);
    patch(t);
    assert.throws(() => F.load(JSON.stringify(t), s.time), /存档/);
  }
});
test("city projections, offline stacks and consecutive nights agree without aliased watches", () => {
  for (const paved of [true, false]) {
    const { s, g, w } = setup(paved);
    const raw = JSON.stringify(s);
    const estimate = C.forecast(s, 2, 600);
    assert.equal(JSON.stringify(s), raw);
    const next = structuredClone(s);
    const bulk = C.advance(next, 2, 600);
    let coins = 0;
    for (let i = 0; i < 600; i++) coins += C.advance(s, 2, 1).profit;
    assert.deepEqual(next, s);
    assert.deepEqual(s.civic, estimate.next.civic);
    assert.deepEqual(s.buildings, estimate.next.buildings);
    assert.equal(bulk.profit, coins);
    assert.equal(w.nights, 120);
    assert.equal(w.safe === 120, paved);
    assert.equal(w.incidents.some(Boolean), !paved);
    assert.deepEqual(F.load(JSON.stringify(g.s), s.time), s);
  }
});

test("station range, paved shortcuts, seasonal exposure, fixed stops, training and stale commands", () => {
  const { s, g, w, c, send, b } = setup(false);
  const { service, roads } = C.inspect(s);
  const mill = b(5);
  assert(W.exposure(s, mill, service, 1)[0] > W.exposure(s, mill, service, 3)[0]);
  assert(W.exposure(s, mill, service, 1)[2] < W.exposure(s, mill, service, 3)[2]);
  assert(!send(0, 18));
  assert(!send(0, 99, true));
  assert(send(0, 8, true));
  assert.equal(W.radius(s, 0), 20);
  assert(send(0, 18));
  const p = C.inspect(s).patrol.patrols[0];
  assert(p.fixed && p.to === 18 && p.nodes[0] === 8);
  assert.deepEqual(p.nodes, roads.route(8, 18));
  assert(!send(0, 18));
  assert(send(0, -1));
  assert(!send(0, -1));
  const seals = c.seals,
    ware = c.goods[5];
  assert(W.train(g, 0, 0));
  assert(!W.train(g, 0, 0));
  assert.equal(w.crews[0].rank, 1);
  assert.equal(c.goods[5], ware - 2);
  assert.equal(c.seals, seals);
  assert(W.train(g, 0, 1));
  assert.equal(c.seals, seals - 2);
  assert(!W.train(g, 0, 2));
  assert(!W.train(g, 0, 3));
  assert(!W.train(g, 3, 0));
  assert(send(1, 8, true));
  assert.equal(W.radius(s, 1), 16);
  const cost = roads.cost[8][18];
  for (const i of roads.route(8, 18)) if (i < F.plots.length) assert(C.pave(g, i));
  assert(C.inspect(s).roads.cost[8][18] < cost);
  g.enter(0);
  assert(!send(1, 0, true));
  assert(!W.charter(g, 1));
  assert(!W.train(g, 1, 0));
});
test("an unattended furnace closes for two production cycles, its neighbours feel heat and medics can intervene", () => {
  const { g, s, w, b, c, send, day } = setup(false);
  for (let i = 0; i < 3; i++) assert(send(i, 0));
  const shop = b(5);
  shop.risk = [99, 0, 0];
  const next = b(3);
  const rise = W.exposure(s, next, C.inspect(s).service, C.season(c))[0];
  day();
  assert.equal(w.yesterday.alarms[0], 1);
  assert.equal(W.crisis(shop), 0);
  assert.equal(shop.risk[0], 101);
  assert(next.risk[0] > rise);
  assert.equal(C.roster(s).level(13), 0);
  const raw = JSON.stringify(s);
  const future = C.forecast(s, 1, 5);
  assert.equal(JSON.stringify(s), raw);
  day();
  assert.deepEqual(c, future.next.civic);
  assert.equal(shop.risk[0], 100);
  assert.equal(c.last.harvest[5], 0);
  day();
  assert(!W.closed(shop));
  assert(C.roster(s).level(13) > 0);
  shop.risk = [1, 101, 4];
  const held = c.goods[7];
  assert(W.help(g, 1, 5));
  assert.equal(c.goods[7], held - 1);
  assert.equal(shop.risk[1], 0);
  assert(!W.help(g, 1, 5));
  shop.risk[1] = 83;
  c.goods[7] = 0;
  assert(!W.help(g, 1, 5));
  assert.equal(shop.risk[1], 83);
  assert(send(1, 5));
  day();
  assert(shop.risk[1] < 83);
  assert.equal(w.yesterday.bonus, Math.ceil(c.last.tax * 0.2) + 1);
});
test("risk follows a building, posts stay on the street, cleared risks and seals are counted once", () => {
  const { s, g, c, send, day, b, w } = setup();
  assert(send(0, 5, true));
  b(5).risk = [99, 0, 0];
  assert(g.relocate(5, 3));
  assert.equal(b(3).risk[0], 99);
  assert.equal(w.crews[0].post, 5);
  const seals = c.seals;
  assert(send(0, 3));
  day();
  assert.equal(w.averted[0], 1);
  assert.equal(w.streak, 1);
  assert(!W.closed(b(3)));
  for (let i = 0; i < 4; i++) day();
  assert.equal(c.seals, seals + 1);
  assert.equal(w.yesterday.seal, 1);
  day();
  assert.equal(c.seals, seals + 1);
  assert.equal(w.yesterday.seal, 0);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
