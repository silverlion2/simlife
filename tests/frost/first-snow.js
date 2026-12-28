"use strict";
// These routes are printed in the PC guide. Buy each building at its
// ordinary price and only spend deliveries that have actually arrived.
const assert = require("node:assert/strict");
const { run } = require("./homecoming");
const { sign } = require("./breadline-run");
const { build } = require("./sally-run");
const C = require("../../js/frost/civic");
const B = require("../../js/frost/borough");
const G = require("../../js/frost/grainbook");
const watch = B.place(B.index(7, 0), 7);

function opening({ farm = false, tax = 1, ration = 1 } = {}) {
  const g = run(),
    s = g.s;
  if (!farm) assert(g.recruit());
  build(g, farm ? G.homestead(s) : G.site(s));
  assert(g.relocate(3, 4));
  if (!farm) {
    const proposal = G.marketOffer(s);
    assert.equal(B.address(proposal.at), "J3");
    build(g, proposal.ops);
  }
  sign(g, { tax, ration, quay: 1, menu: 2, tap: 0, watch: 0, joint: 0 });
  return g;
}

function nights(g, count = 1, away = false) {
  const s = g.s,
    day = s.civic.day;
  const laps = count * C.pace - s.civic.tick;
  const ms = Math.ceil((laps - s.tick) * g.period * 1000);
  g.advance(s.time + ms, away);
  assert.equal(s.civic.day, day + count);
}

function bakery(g) {
  const house = (site, type) => g.build(site, { type, skin: 0, style: 0, turn: 0 });
  assert(house(8, 9));
  assert(house(7, 8));
}

function afterFirst({ tax = 1, tower = true } = {}) {
  const g = opening({ tax });
  nights(g);
  bakery(g);
  if (tower) build(g, [watch]);
  return g;
}

module.exports = { opening, nights, bakery, afterFirst, watch };
