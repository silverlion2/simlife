"use strict";
const assert = require("node:assert/strict");
// Fill the bag from ordinary drops while retaining a reproducible inventory.
module.exports = function expedition(fights) {
  const A = require("../../js/frost/auto-battle");
  const g = require("./homecoming").run(3);
  for (let i = 0; i < fights; i++) {
    assert(g.enter(0));
    assert(A.start(g));
    for (let n = 0; n < 6000 && !g.result; n++) {
      A.step(g);
      g.step(0.025);
      g.advance(g.s.time + 25);
    }
    assert.equal(g.result, "victory");
    assert(!g.recycled);
    g.home();
  }
  return g;
};
