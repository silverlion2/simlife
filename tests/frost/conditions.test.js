"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../../js/frost/conditions");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const near = (a, b) => assert(Math.abs(a - b) < 1e-8);
test("a plain physical stun cannot freeze a creature or extend its cold vulnerability", () => {
  const e = { stun: 1.25 };
  assert.equal(C.ice(e), 0);
  C.freeze(e, 0.82);
  assert.equal(e.stun, 1.25);
  assert.equal(C.ice(e), 0.82);
  C.step(e, 0.73);
  near(C.ice(e), 0.09);
  e.stun = Math.max(e.stun, 1.29);
  C.step(e, 0.11);
  near(e.stun, 1.18);
  assert.equal(C.ice(e), 0);
  C.step(e, 2);
  assert.equal(e.stun, 0);
  C.freeze(e, 1.57);
  C.freeze(e, 0.793);
  near(C.ice(e), 1.57);
  C.cap(e, 0.159);
  near(C.ice(e), 0.159);
  C.cap(e, 0);
  e.stun = 0.491;
  assert.equal(C.ice(e), 0);
  e.shield = true;
  C.freeze(e, 2);
  assert.equal(C.ice(e), 0);
});
function drill(id = 0) {
  const events = [],
    s = F.initial(0);
  s.equip[0] = A.styled(s.equip[0], id, 0);
  const g = new F.World(
    s,
    (event, p) => events.push([event, p]),
    () => 0.58,
  );
  D.practice(g, 0, 0);
  const e = g.enemies[0];
  g.intro = 0;
  s.sigil = 2;
  s.wins[2] = 1;
  return { g, e, h: g.h, events };
}
function ticks(g, count) {
  for (let i = 0; i < count; i++) g.step(0.01);
}
test("AI timers end at zero so articulated legs and clockwork start moving again", () => {
  const { e, g } = drill();
  ticks(g, 47);
  assert.equal(e.stun, 0);
  g.use(1);
  assert(g.h.cd[1] > 0);
  near(C.ice(e), 2 * g.attributes.freeze);
  ticks(g, 360);
  assert.equal(C.ice(e), 0);
  assert.equal(e.stun, 0);
  g.h.cd[1] = 0;
  g.h.mp = 100;
  g.use(1);
  assert(g.h.cd[1] > 0);
  assert(C.ice(e) > 0);
  g.hit(e, e.max * 2, "direct");
  assert.equal(C.ice(e), 0);
  assert.equal(e.stun, 0);
  assert.equal(e.staggered, 0);
});
test("only an icy target can consume the shatter charge, for close and ranged weapons", () => {
  for (const id of [0, 3, 4, 5]) {
    const { g, h, e, events } = drill(id);
    g.canShatter = true;
    e.stun = 1;
    g.use(0);
    assert(h.cd[0] > 0);
    ticks(g, 58);
    assert.equal(g.canShatter, true);
    assert(g.tally.hits > 0);
    h.cd[0] = 0;
    C.freeze(e, 2.43);
    g.use(0);
    assert(h.cd[0] > 0);
    ticks(g, 58);
    assert.equal(events.filter(([name]) => name === "sigil").length, 1, "weapon " + id);
    assert.equal(g.canShatter, false);
  }
});
test("a late stun and a freeze may overlap without changing ice-only runeword math", () => {
  const { g, e } = drill();
  const stat = { ...g.attributes, active: [false, false, false, false, true] };
  const before = A.factor(stat, 0, e, 1, "meteor");
  e.stun = 1.5;
  near(A.factor(stat, 0, e, 1, "meteor"), before);
  C.freeze(e, 0.61);
  near(A.factor(stat, 0, e, 1, "meteor"), before * 1.45);
  C.step(e, 0.62);
  near(A.factor(stat, 0, e, 1, "meteor"), before);
  assert(e.stun > 0);
});
