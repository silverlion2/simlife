"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/tideworks");
const { run, duel, improve } = require("./homecoming");
const reload = (s) => F.load(JSON.stringify(s), s.time);
const part = (type) => ({ type, style: 1, skin: 0, turn: 0 });
const settings = [
  [4, 2],
  [5, 3],
  [3, 4],
];
function pass(g, route, n, away = false) {
  g.setRoute(route);
  assert.equal(g.advance(g.s.time + Math.ceil(g.period * 1000 * n), away), n);
}
function rig(frame = 0, stage = 3) {
  const g = run(),
    s = g.s;
  s.stock.fill(500);
  s.company.loot.fill(40);
  s.tide.glass = 20;
  assert(C.found(g));
  if (frame) assert(W.choose(g, frame));
  if (stage >= 1) assert(W.build(g, 0, frame));
  if (stage >= 2) assert(W.build(g, 1, frame));
  if (stage === 3) {
    assert(W.adjust(g, ...settings[frame]));
    assert(W.commission(g, frame, ...settings[frame]));
  }
  assert.deepEqual(reload(s), s);
  return g;
}
function refused(g, action) {
  const before = structuredClone(g.s);
  assert.equal(action(), false);
  assert.deepEqual(g.s, before);
}
test("the bridge is opt-in, even after an old save advances eight hours", () => {
  const s = F.initial(0);
  delete s.tideworks;
  const g = run(3, reload(s));
  g.advance(86400000, true);
  assert.deepEqual(g.s.tideworks, W.initial());
  assert(!g.s.civic.open);
  assert.equal(g.s.stock[3], 0);
  assert.equal(g.s.level, 1);
  assert.deepEqual(reload(g.s), g.s);
});
test("a natural opening, one real clear, two routes and one calibration commission a civilian span", () => {
  const g = run(3),
    s = g.s;
  assert(W.build(g, 0, 0));
  assert.deepEqual(s.stock, [57, 44, 6, 0, 80]);
  assert(C.found(g));
  pass(g, 0, 4);
  refused(g, () => W.build(g, 1, 0));
  assert(g.forge(0));
  improve(g);
  assert(g.enter(0));
  assert.equal(duel(g, true), "victory");
  refused(g, () => W.build(g, 1, 0));
  g.home();
  assert(W.build(g, 1, 0));
  assert.equal(s.stock[3], 0);
  assert(W.adjust(g, 2, 4));
  refused(g, () => W.commission(g, 0, 2, 4));
  pass(g, 3, 3);
  assert(W.commission(g, 0, 2, 4));
  assert.equal(s.tideworks.stage, 3);
  assert.deepEqual(reload(s), s);
  pass(g, 0, 5, true);
  assert.equal(W.ready(s.tideworks), 1);
  const bread = s.civic.goods[1];
  assert(W.deliver(g, 0, 0, -1, 0));
  assert.equal(s.civic.goods[1], bread + 3);
  assert.deepEqual(reload(s), s);
});
test("every calibration is solvable, only balanced levers pass, refits retain settings and cargo", () => {
  for (let i = 0; i < 3; i++) {
    const g = rig(i, 2),
      s = g.s,
      w = s.tideworks;
    assert(!W.choose(g, (i + 1) % 3));
    const before = structuredClone(s);
    for (let a = 1; a <= 5; a++)
      for (let b = 1; b <= 4; b++) {
        assert(W.adjust(g, a, b));
        const copy = run(1, reload(s));
        assert.equal(W.commission(copy, i, a, b), a * b === W.frames[i].moment);
      }
    for (const a of [-1, 0, Infinity, 2.5, 6, NaN, null, "1"]) refused(g, () => W.adjust(g, a, 1));
    assert(W.adjust(g, ...settings[i]));
    assert(W.commission(g, i, ...settings[i]));
    assert.equal(s.tide.glass, before.tide.glass - 2);
    refused(g, () => W.commission(g, i, ...settings[i]));
    W.advance(s, 0, 5);
    const cargos = w.load.slice(),
      next = (i + 1) % 3;
    refused(g, () => W.choose(g, next));
    assert(W.commission(g, next, ...settings[next]));
    assert.equal(w.frame, next);
    assert.deepEqual(w.load, cargos);
    const inventory = s.stock.slice();
    assert(W.choose(g, i));
    assert.deepEqual([w.weight, w.hook], settings[i]);
    assert(W.choose(g, next));
    assert.deepEqual(s.stock, inventory);
    assert.deepEqual(reload(s), s);
  }
});
test("stale and underfunded construction invoices spend nothing", () => {
  const g = rig(1, 1),
    s = g.s;
  refused(g, () => W.build(g, 0, 1));
  refused(g, () => W.build(g, 1, 2));
  s.civic.goods[4] = 1;
  refused(g, () => W.build(g, 1, 1));
  s.civic.goods[4] = 2;
  s.company.loot[1] = 3;
  refused(g, () => W.build(g, 1, 1));
  s.company.loot[1] = 4;
  assert(W.build(g, 1, 1));
  assert.equal(s.civic.goods[4], 0);
  assert.equal(s.company.loot[1], 0);
  assert(W.adjust(g, 5, 3));
  s.tide.glass = 1;
  refused(g, () => W.commission(g, 1, 5, 3));
  s.tide.glass = 2;
  refused(g, () => W.commission(g, 0, 2, 4));
  refused(g, () => W.commission(g, 1, 3, 5));
  assert(W.commission(g, 1, 5, 3));
  assert.deepEqual(reload(s), s);
});
test("a staffed bakery near a windmill shortens trips, paving and moving the pair change the same forecast", () => {
  const g = rig(),
    s = g.s,
    w = s.tideworks;
  assert.equal(W.inspect(s, 0, 0).pace, 3);
  assert.equal(W.inspect(s, 0, 2).pace, 2);
  assert(g.build(7, part(8)));
  assert(g.build(8, part(9)));
  assert.equal(W.inspect(s, 0, 0).pace, 3);
  assert(g.relocate(8, 3));
  assert.equal(W.inspect(s, 0, 0).pace, 4);
  assert.deepEqual(W.inspect(s, 0).road.path, [7, 3]);
  assert(C.pave(g, 3));
  assert.equal(W.inspect(s, 0, 0).pace, 5);
  assert(W.inspect(s, 0).paved);
  assert(C.staff(g, 3, 0));
  assert.equal(W.inspect(s, 0, 0).pace, 3);
  assert(C.staff(g, 3, 2));
  W.advance(s, 0, 10);
  assert.equal(W.ready(w), 3);
  for (let k = 0; k < 3; k++) assert(W.deliver(g, 0, 1, -1, k));
  assert(W.improve(g, 0));
  refused(g, () => W.improve(g, 0));
  assert.equal(W.capacity(w, 0), 5);
  assert.equal(W.inspect(s, 0).pace, 6);
  W.advance(s, 0, 1e6);
  assert.equal(W.ready(w), 5);
  assert.deepEqual(reload(s), s);
});
test("route switching, pausing and offline windows leave the other two manifests intact", () => {
  const g = rig(1),
    b = run(1, reload(g.s));
  assert(g.build(7, part(4)));
  assert(b.build(7, part(4)));
  for (const [shift, route, n] of [
    [1, 1, 3],
    [2, 3, 4],
    [0, 0, 3],
    [1, 2, 12],
    [0, 3, 17],
    [2, 3, 2],
  ]) {
    W.assign(g, shift);
    W.assign(b, shift);
    pass(g, route, n, true);
    for (let j = 0; j < n; j++) pass(b, route, 1);
    assert.deepEqual(g.s.tideworks, b.s.tideworks);
  }
  const before = structuredClone(g.s.tideworks);
  g.s.paused = true;
  assert.equal(g.advance(g.s.time + 500000, true), 0);
  assert.deepEqual(g.s.tideworks, before);
  g.s.paused = false;
  g.advance(g.s.time + 86400000, true);
  assert.equal(W.ready(g.s.tideworks), 3);
  assert.equal(g.advance(g.s.time, true), 0);
  assert.equal(g.advance(g.s.time - 100000, true), 0);
  assert.equal(W.ready(g.s.tideworks), 3);
  assert.deepEqual(reload(g.s), g.s);
});
test("one receipt handles exactly one consignment and fails atomically for full stock and invalid exchanges", () => {
  const g = rig(),
    s = g.s,
    w = s.tideworks;
  W.advance(s, 0, 100);
  s.civic.goods[1] = C.room(s) - 2;
  refused(g, () => W.deliver(g, 0, 0, -1, 0));
  assert(W.deliver(g, 0, 2, -1, 0));
  refused(g, () => W.deliver(g, 0, 2, -1, 0));
  assert.equal(W.ready(w), 2);
  assert(W.assign(g, 2));
  W.advance(s, 3, 100);
  s.company.loot[0] = 4;
  s.company.loot[1] = 999999997;
  refused(g, () => W.deliver(g, 2, 0, 0, 0));
  refused(g, () => W.deliver(g, 2, 1, 0, 0));
  refused(g, () => W.deliver(g, 2, 3, 10, 0));
  const before = s.company.loot[3];
  assert(W.deliver(g, 2, 3, 0, 0));
  assert.equal(s.company.loot[0], 0);
  assert.equal(s.company.loot[3], before + 3);
  refused(g, () => W.deliver(g, 2, 3, 0, 1));
  assert.deepEqual(reload(s), s);
});
test("the military manifest shares the standard one-run ration and never overwrites the player's choice", () => {
  const g = rig(1),
    s = g.s;
  W.advance(s, 1, 100);
  assert(W.deliver(g, 1, 0, -1, 0));
  assert.equal(g.provision, C.recipes[0]);
  refused(g, () => W.deliver(g, 1, 1, -1, 1));
  assert(C.unpack(g));
  refused(g, () => W.deliver(g, 1, 0, -1, 0));
  assert(W.deliver(g, 1, 2, -1, 1));
  assert(g.enter(0));
  assert.equal(s.civic.packed, -1);
  assert.equal(g.ration, 2);
  refused(g, () => W.deliver(g, 1, 3, -1, 2));
  refused(g, () => W.assign(g, 0));
  g.home();
  assert(!g.provision);
  assert.deepEqual(reload(s), s);
});
test("malformed bridge saves are rejected, including an invalid stowed span or inflated capacity", () => {
  const s = rig().s;
  for (const patch of [
    { version: 9 },
    { stage: 4 },
    { stage: 1 },
    { weight: 2 },
    { hook: 0 },
    { rigs: [42, 43, 0] },
    { rigs: [0, 0, 0] },
    { frame: 1 },
    { shift: 3 },
    { load: [46, 0, 0] },
    { load: [-1, 0, 0] },
    { load: [0, 0, 0, 0] },
    { built: [1, 0, 0] },
    { delivered: [1.2, 0, 0] },
    { delivered: [0, 0, null] },
  ]) {
    assert.throws(() => reload({ ...s, tideworks: { ...s.tideworks, ...patch } }));
  }
  assert.throws(() => reload({ ...s, tideworks: null }));
  assert.throws(() => reload({ ...s, civic: C.initial() }));
});
test("the street porter and the planning chart use the selected workshops and the same northwest approach", () => {
  const g = rig(1),
    s = g.s;
  assert.equal(W.itinerary(s, 1), null);
  assert(g.build(7, part(4)));
  const road = W.itinerary(s, 1);
  assert.deepEqual(road.path, W.inspect(s, 1).road.path);
  assert.deepEqual(road.path, [7, 3]);
  assert.deepEqual(road.nodes, road.path.concat(road.quay.slice(1)));
  assert.deepEqual(C.curb(road.nodes.at(-1)), { x: -11.4, z: -13.3 });
  assert(g.relocate(7, 8));
  assert.equal(W.itinerary(s, 1).from, 8);
  assert(!W.inspect(s, 1).nearby);
  assert(g.remove(s.buildings.find((b) => b.site === 8)));
  assert.equal(W.itinerary(s, 1), null);
});
test("all three counterweights and all three additional structures are attainable in the ordinary city campaign", () => {
  const g = require("./tideworks-city")(),
    s = g.s,
    w = s.tideworks;
  assert.deepEqual(w.rigs, [24, 53, 34]);
  assert.deepEqual(w.built, [1, 1, 1]);
  assert.deepEqual(w.delivered, [3, 3, 3]);
  assert.deepEqual(reload(s), s);
  for (let i = 0; i < 3; i++) {
    assert(W.inspect(s, i).nearby);
    assert.equal(W.capacity(w, i), 5);
    assert(W.ready(w, i) > 0);
    refused(g, () => W.improve(g, i));
  }
});
