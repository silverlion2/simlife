"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const R = require("../../js/frost/crates");
const C = require("../../js/frost/catacomb");
const D = require("../../js/frost/delve");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/fencing");
const P = require("../../js/frost/physics");
function stage(id = 0, delve = false, seed = 0.557) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (type, p) => events.push([type, p]),
    () => seed,
  );
  A.refit(g, 0, id, 1);
  if (delve) {
    g.s.wins.fill(1);
    assert(D.camp(g));
  } else assert(K.practice(g, 0, 5));
  const q = R.stacks(g)[0];
  const step = (n = 60, hz = 60) => {
    for (let i = 0; i < n; i++) g.step(1 / hz);
  };
  const hits = () => events.filter(([type]) => type === "splinter").map(([, p]) => p);
  return { g, q, hits, events, step };
}
test("one aimed strike makes a single dent and every weapon can open the training cargo", () => {
  for (let i = 0; i < 7; i++) {
    const { g, q, step, hits } = stage(i);
    const saved = JSON.stringify(g.s);
    assert(!g.combatFloor(q.x, q.z));
    g.click(q);
    step();
    assert.equal(hits().length, 1, "weapon " + i);
    assert.equal(q.hp, 100 - [34, 52, 61, 19, 32, 31, 25][i]);
    assert.equal(q.marks[0].arm, i);
    assert.equal(g.tally.hits, 0);
    assert(P.obstacle(g, g.h, q).crate === q);
    for (let k = 0; k < 7 && q.hp; k++) {
      g.click(q);
      step();
    }
    assert.equal(q.hp, 0);
    assert(!P.obstacle(g, g.h, q));
    assert(g.combatFloor(q.x, q.z));
    assert.equal(hits().filter((h) => !h.hp).length, 1);
    assert(K.practice(g, 0, 5, true));
    assert(!R.has(g, q));
    assert.equal(R.stacks(g)[0].hp, 100);
    assert.equal(JSON.stringify(g.s), saved);
  }
});
test("walking backwards while a clicked strike winds up never extends a weapon across the arena", () => {
  const { g, q, step, hits } = stage();
  g.use(0, q);
  g.h.x = -4;
  step();
  assert(!hits().length);
  assert.equal(q.hp, 100);
});
test("the dock sample can be approached from spawn and updates the chart, flow and collision cell at once", () => {
  for (const seed of [0.103, 0.419, 0.557, 0.847]) {
    const { g, step, hits } = stage(0, true, seed);
    const d = g.delve,
      m = d.map,
      q = d.freight.find((q) => m.owners[q.id] === C.dock);
    assert(q && !q.sealed);
    const before = Array.from(m.blocks),
      rev = m.revision,
      v = m.version;
    assert(!C.line(m, g.h, q));
    g.click(q);
    step(185);
    assert.equal(q.hp, 66);
    assert.equal(g.target, null);
    assert(!d.path.length);
    const flow = C.field(m, g.h);
    assert.equal(m.revision, rev);
    g.use(0);
    step(35);
    assert.equal(q.hp, 32);
    g.use(0);
    step(35);
    assert.equal(q.hp, 0);
    assert.equal(hits().length, 3);
    assert.equal(d.cargo, 0);
    assert.equal(m.revision, rev + 1);
    assert(m.version > v);
    assert.notEqual(C.field(m, g.h), flow);
    assert(C.line(m, g.h, q));
    assert(C.inside(m, q.x, q.z));
    assert(!P.obstacle(g, g.h, q));
    assert.equal(P.hardSurface(g, q.x, q.z), "stone");
    assert.deepEqual(
      [...m.blocks].map((n, i) => (n === before[i] ? null : i)).filter((v) => v !== null),
      [q.id],
    );
    assert(!m.opened);
    assert(m.door.every((n) => m.blocks[n] === 3));
    g.click({ x: q.x, z: q.z });
    step();
    assert(F.distance(g.h, q) < 0.19);
  }
});
test("cargo is escrowed, ordinary samples and drill resets pay nothing, impacts are not repeatable", () => {
  const { g, events } = stage(0, true);
  const d = g.delve,
    m = d.map;
  const start = JSON.stringify(g.s.delve);
  const locks = new Set(d.freight.filter((q) => q.sealed).map((q) => m.owners[q.id]));
  assert(locks.size > 0 && locks.size <= 3);
  assert(!locks.has(C.dock));
  for (const q of d.freight) {
    for (let i = 0; i < 3; i++)
      R.strike(g, q, { x: q.x, z: q.z + q.d, y: 1.12, heavy: true }, Math.PI, 2, 1.112);
  }
  assert.equal(events.filter(([type]) => type === "delveWax").length, locks.size);
  assert.equal(d.cargo, locks.size);
  assert.equal(JSON.stringify(g.s.delve), start);
  assert(D.retreat(g));
  assert.equal(d.banked, locks.size);
  assert.notEqual(JSON.stringify(g.s.delve), start);
});
test("knocking an enemy across a crate produces one speed-based crush and no gold or enemy damage", () => {
  for (const hz of [30, 60, 120]) {
    const { g, q, hits } = stage();
    const e = g.enemies[0];
    Object.assign(e, { x: q.x, z: q.z - 1.27, knockZ: 11, knockX: 0 });
    const hp = e.hp;
    for (let i = 0; i < Math.ceil(hz / 4); i++) P.advance(g, 1 / hz);
    assert.equal(hits().length, 1);
    assert.equal(hits()[0].mark.body, true);
    assert.equal(q.hp, 0);
    assert.equal(e.hp, hp);
    assert.equal(g.tally.hits, 0);
  }
});
test("the last projectile is absorbed by a breaking load, the next can travel through", () => {
  const { g, q, hits, step } = stage(3);
  g.enemies = [];
  Object.assign(g.h, { x: q.x, z: q.z - 2, angle: 0 });
  q.hp = 10;
  g.click(q);
  step(16);
  assert.equal(hits().length, 1);
  assert.equal(q.hp, 0);
  assert.equal(g.art.volley.flying.length, 0);
  step(35);
  g.use(0, { x: q.x, z: q.z + 3 });
  step(16);
  assert(g.art.volley.flying[0].z > q.z + q.d);
  assert.equal(hits().length, 1);
});
test("three floors across 120 layouts only mark non-fixture solid wooden cargo, once per paid district", () => {
  for (let i = 0; i < 120; i++) {
    const m = C.make(i % 3, i);
    const list = R.load(m);
    const rewards = new Set();
    assert(list.length > 0);
    for (const q of list) {
      assert.equal(m.blocks[q.id], 1);
      assert(!C.furnishing(m, q.id));
      assert(!m.door.includes(q.id));
      if (q.sealed) {
        const room = m.owners[q.id];
        assert(!rewards.has(room) && room !== C.dock);
        rewards.add(room);
      }
    }
    assert(rewards.size <= 3);
  }
});
