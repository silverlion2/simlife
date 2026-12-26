"use strict";
// A permanent, fully built landmark using the actual campaign and freight
// rules. No stock assignment, character edit or direct bridge credit.
const assert = require("node:assert/strict");
const W = require("../../js/frost/tideworks");
const C = require("../../js/frost/civic");
const { metropolis } = require("./metropolis");
module.exports = function site() {
  const g = metropolis(),
    s = g.s,
    w = s.tideworks;
  assert(W.build(g, 0, 0));
  assert(W.build(g, 1, 0));
  assert(W.adjust(g, 2, 4));
  assert(W.commission(g, 0, 2, 4));
  assert(W.commission(g, 1, 5, 3));
  assert(W.commission(g, 2, 3, 4));
  for (const i of [0, 1, 2]) {
    W.choose(g, i);
    W.assign(g, i);
    g.setRoute(i);
    const ship = (n) => g.advance(s.time + Math.ceil(g.period * n * 1000));
    ship(40);
    assert.equal(W.ready(w), 3);
    for (let j = 0; j < 3; j++) {
      if (i === 1 && s.civic.packed !== -1) assert(C.unpack(g));
      assert(W.deliver(g, i, [2, 2, 3][i], 1, j));
    }
    if (i === 1) assert(C.unpack(g));
    const p = W.shifts[i].goods;
    if (s.civic.goods[p] < 3) assert(C.trade(g, p, 5, C.quote(s.civic, p).buy));
    assert(W.improve(g, i));
    ship(10);
  }
  return g;
};
