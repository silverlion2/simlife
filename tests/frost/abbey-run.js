"use strict";
// A regular first voyage, shared by the economy and desktop tests. Spend
// time in town before sailing. No commands rewrite the character sheet.
const assert = require("node:assert/strict");
const { run, duel, improve } = require("./homecoming");
const A = require("../../js/frost/abbey");
const Fence = require("../../js/frost/fencing");
const F = require("../../js/frost/model");

function harbor(seed = 3) {
  const g = run(seed);
  assert(g.forge(0));
  improve(g);
  g.advance(g.s.time + 12000);
  assert(g.enter(0));
  assert.equal(duel(g), "victory");
  g.home();
  improve(g);
  assert(g.equipSigil(0));
  return F.load(JSON.stringify(g.s), g.s.time);
}

function play(g, guard = true) {
  const r = g.abbey, h = g.h;
  assert(r);
  for (let i = 0; i < 150 * 40 && !g.result; i++) {
    if (h.hp <= g.attributes.hp * 0.45 && h.pots) g.use(5);
    if (h.hp <= g.attributes.hp * 0.63 || !g.s.tide.sailing) g.dispatch();
    const cue = A.cue(g);
    if (guard && cue && !cue.clear && cue.eta <= 0.118) Fence.guard(g);
    if ((r.order.length || r.owner.turn > 1 || r.action?.t >= r.action?.track) &&
        (!guard || !cue || cue.clear || cue.eta > 0.314)) {
      if (g.nearest(h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
    }
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  return g.result;
}
function journey(seed = 3) {
  const beats = [];
  const g = run(seed + 72, harbor(seed));
  for (let rank = 1; rank <= 3; rank++) {
    if (rank > 1) {
      g.advance(g.s.time + 18000);
      assert(g.enter(rank - 1));
      assert.equal(duel(g), "victory");
      g.home();
      improve(g);
      assert(g.equipSigil(rank - 1));
    }
    beats.push(F.load(JSON.stringify(g.s), g.s.time));
    assert(g.enterAbbey(rank));
    assert.equal(play(g), "victory");
    assert.equal(g.s.fights[0].mode, 11);
    g.home();
    improve(g);
  }
  beats.push(F.load(JSON.stringify(g.s), g.s.time));
  return beats;
}
module.exports = { harbor, play, journey };
