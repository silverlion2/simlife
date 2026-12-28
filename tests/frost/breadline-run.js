"use strict";
const assert = require("node:assert/strict");
const C = require("../../js/frost/civic");
const O = require("../../js/frost/ordinance");
const { run } = require("./homecoming");

// A legal first-day layout with a single household, complete food route
// and two spare workers. No arrival, cargo or equipment is pre-granted.
function market(openOven = true) {
  const g = run();
  assert(g.relocate(3, 4));
  assert(C.found(g));
  if (openOven) {
    assert(g.build(7, { type: 8, skin: 2, style: 1, turn: 0 }));
    assert(g.build(8, { type: 9, skin: 2, style: 1, turn: 0 }));
  }
  return g;
}
function sign(g, patch) {
  const q = C.edictQuote(g, { ...O.policy(g.s), ...patch });
  assert(q?.changed && C.edictApply(g, q.ticket));
  return q.next;
}
module.exports = { market, sign };
