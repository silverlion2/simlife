"use strict";
// Use regular prices, clear the three campaign chapters and equip only
// earned rewards. This fixture is also used by the portrait studio.
const assert = require("node:assert/strict");
const { run, improve } = require("./homecoming");
const { city, beginner, build } = require("./sally-run");
const F = require("../../js/frost/model");
const G = require("../../js/frost/grainbook");
const Combat = require("../../js/frost/raid-combat");
const Fence = require("../../js/frost/fencing");
const { Q } = Combat;
function harbor(make = run) {
  const g = make();
  build(g, G.site(g.s));
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g;
}
function play(g, { frame = 25, limit = 160, guard = true, tie = true, clash = null } = {}) {
  const s = g.s,
    h = g.h,
    r = g.raid;
  assert(r);
  for (let i = 0; i < (limit * 1000) / frame && !g.result; i++) {
    if (clash) clash(g, i);
    if (i === 2 && tie) Combat.line(g);
    if (h.hp <= g.attributes.hp * 0.47 && h.pots) g.use(5);
    if (h.hp <= g.attributes.hp * 0.56) g.dispatch();
    if (r.door.hp < r.door.max - 24) Q.repair(g);
    if (guard) {
      if (r.cover?.left < 0.12 && !g.art.guard) g.use(4);
      const next = Combat.incoming(g);
      const warning = next && Combat.cue(g, next);
      if (warning && !warning.clear && warning.eta < 0.126) Fence.guard(g, warning.source);
    }
    if (g.enemies.length) {
      if (g.nearest(h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
    }
    g.step(frame / 1000);
    g.advance(s.time + frame);
  }
  return g.result;
}
function medals(make = city, visit = null) {
  const g = harbor(make);
  const at = Q.stores(g.s)[0];
  for (let level = 0; level < 3; level++) {
    assert(g.enterRaid(at, level, level));
    assert.equal(play(g), "victory");
    visit?.(g, level);
    g.home();
    assert(Q.equip(g, level + 1));
    improve(g);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
  return g;
}
module.exports = { run, city, beginner, harbor, play, medals };
