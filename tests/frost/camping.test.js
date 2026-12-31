"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { R, C } = O;
const S = require("../../js/frost/spoor");
const reload = (s) => F.load(JSON.stringify(s), s.time);
function depart() {
  const f = world();
  assert(f.g.roam());
  const places = C.plots(f.g);
  assert(places.length > 0);
  return { ...f, draft: C.proposal(f.g, places[0]) };
}
function visit(g, id) {
  const p = R.sites[id];
  Object.assign(g.h, R.door(p));
  const reply = O.interact(g, { id });
  assert(reply, p.name);
  return reply;
}
test("all tent styles and entrances retain dry accessible floors, paths and stairs", () => {
  const { g, s, draft } = depart();
  const before = JSON.stringify(s);
  for (let i = 0; i < 8; i++) {
    const angle = C.bearing(i);
    for (let style = 0; style < 3; style++)
      for (let dye = 0; dye < 4; dye++) {
        const t = { ...draft, style, dye, angle };
        assert(C.valid(t));
        assert.equal(C.name(t), C.dyes[dye] + "·" + C.styles[style]);
        const q = C.mouth(t);
        assert(R.clear(t, q, 0.39));
        assert(R.free(q.x, q.z, 0.39));
        assert.equal(C.turn(t.angle), i);
      }
  }
  assert.equal(before, JSON.stringify(s));
  assert(!C.clear(R.clearings[1]));
  assert(!C.clear(R.rocks[0]));
  assert(!C.clear(R.trees[21]));
  assert(!C.clear(R.camps[0]));
  for (const p of R.sites) assert(!C.clear(p));
  assert(!C.pitch(g, draft, 1));
  assert.equal(s.range.tent, null);
});
test("packing and moving affect just one camp, preserve receipts, and never copy an old warp point", () => {
  let { g, s, draft } = depart();
  const city = structuredClone(s.buildings);
  draft.style = 1;
  draft.dye = 2;
  assert(C.pitch(g, draft, 0));
  draft.style = 0;
  assert.equal(s.range.tent.style, 1);
  assert.equal(s.range.hearth, C.id);
  const old = s.range.tent;
  assert.deepEqual(reload(s), s);
  assert(O.warp(g, C.id));
  assert(R.gap(g.h, C.mouth(old)) < 0.001);
  assert.equal(O.spot(g).tent, true);
  assert.equal(O.interact(g, { tent: true, id: 0 }), null);
  assert.equal(O.interact(g, { id: C.id }), null);
  const v = O.interact(g, O.spot(g));
  assert.equal(v.p.name, C.name(old));
  assert.equal(v.p.id, C.id);
  assert.equal(s.range.done.length, 35);
  const clock = s.laps;
  assert(O.rest(g, 1));
  assert.equal(O.phase(g.range.sun), 1);
  assert.equal(s.laps, clock);
  assert(O.leave(g));
  const again = new F.World(reload(s));
  assert(again.roam());
  assert.deepEqual(again.s.range.tent, old);
  assert(R.gap(again.h, C.mouth(old)) < 0.001);
  g = again;
  visit(g, 1);
  assert.equal(g.s.range.hearth, 1);
  assert(!C.pitch(g, old, 0));
  const next = C.plots(g, true)[0];
  assert(next);
  Object.assign(g.h, next);
  const proposed = C.proposal(g, next);
  assert(C.pitch(g, proposed, 0));
  assert.equal(proposed.dye, old.dye);
  assert.equal(proposed.style, old.style);
  assert(R.gap(proposed, old) > 10);
  assert(O.warp(g, C.id));
  assert(R.gap(g.h, C.mouth(proposed)) < 0.001);
  assert(C.take(g));
  assert(!C.take(g));
  assert.equal(g.s.range.hearth, 0);
  assert.equal(g.range.pin, null);
  assert(!O.warp(g, C.id));
  assert(!O.travel(g, { type: "tent", id: C.id }));
  assert.deepEqual(g.s.buildings, city);
  assert.deepEqual(reload(g.s), g.s);
});
test("camp is a real recovery point and cannot be moved during combat or rescue", () => {
  const { g, s, draft } = depart();
  assert(C.pitch(g, draft, 0));
  const order = structuredClone(s.wayfarers);
  Object.assign(g.h, R.spawn);
  g.range.anger = true;
  assert(!O.warp(g, C.id));
  assert(!C.take(g));
  assert(!C.pitch(g, draft, 0));
  assert.deepEqual(C.plots(g), []);
  g.range.anger = false;
  g.h.hp = 0;
  O.recover(g);
  assert(!C.take(g));
  assert(O.aid(g));
  assert(R.gap(g.h, C.mouth(draft)) < 0.001);
  assert.equal(g.h.hp, g.attributes.hp);
  assert.equal(s.range.hearth, C.id);
  assert.deepEqual(s.wayfarers, order);
  assert(O.warp(g, 0));
  assert(C.take(g));
  assert.equal(s.range.hearth, 0);
  assert.equal(O.count(s), 1);
  assert.deepEqual(s, reload(s));
});
test("invalid sites, forged cosmetics, bogus rescue beacons and malformed drafts fail before simulation", () => {
  const { g, s, draft } = depart();
  assert(C.pitch(g, draft, 0));
  for (const delta of [
    { style: 3 },
    { dye: -1 },
    { x: 2.1 },
    { x: 400 },
    { enabled: false },
    { angle: Math.PI / 9 },
    { x: 0, z: 55 },
  ]) {
    const q = structuredClone(s);
    Object.assign(q.range.tent, delta);
    assert(!C.valid(q.range.tent));
    assert(!O.valid(q));
    assert.throws(() => reload(q));
  }
  for (const delta of [
    { stars: [1, 0, 0] },
    { stars: [0, 0, 2] },
    { coat: 3 },
    { coat: -1 },
    { coat: 1.5 },
    { tent: null },
    { hearth: C.id + 1 },
  ]) {
    const q = structuredClone(s);
    Object.assign(q.range, delta);
    assert.throws(() => reload(q));
  }
  assert.deepEqual(s, reload(s));
});
