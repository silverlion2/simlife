"use strict";
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/delve");
const P = require("./homecoming");
const crossing = require("./descent");

// Walk home with the same bag and lamp marrow that paid for the engraving.
// This drop sequence includes a +18 life boot and a +19 life shoulder.
module.exports = function journey() {
  const g = P.voyage(3, undefined, undefined, false, true);
  assert(D.camp(g, 0, 1, 0));
  assert(crossing.leg(g, true).win);
  g.home();
  g.s.paused = true;
  g.s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g;
};
