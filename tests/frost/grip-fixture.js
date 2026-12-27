"use strict";
// A blank save, first weapon, one affordable forge operation and the first
// ordinary dungeon. Do not replace the first loot with hand-picked stats.
const assert = require("node:assert/strict");
const P = require("./homecoming");
const W = require("../../js/frost/writ");

module.exports = function grip(seed = 18, form = 0, name = "赤锋·战戟") {
  const g = P.run(seed);
  const page = W.open(g);
  page.blade = form;
  assert(W.confirm(g, page));
  assert(g.forge(0));
  P.improve(g);
  g.advance(g.s.time + 12000);
  assert(g.enter(0));
  assert.equal(P.duel(g), "victory");
  g.home();
  g.advance(g.s.time + 12000);
  const i = g.s.bag.findIndex((p) => p.name === name);
  assert(i >= 0);
  return { g, s: g.s, piece: g.s.bag[i], i };
};
