"use strict";
// The first return voyage is enough to build a second smithy. Earn the
// iron in the mine without buying levels or granting a synthetic drop.
const assert = require("node:assert/strict");
const journey = require("./homecoming");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");

function smith() {
  const g = journey.voyage(1, undefined, undefined, false, true);
  const s = g.s;
  assert(g.town && g.upgrade(s.buildings.find((b) => b.type === 1)));
  const where = F.plots.findIndex((_, i) => g.build(i, { type: 1, style: 0, skin: 0, turn: 0 }));
  assert(where >= 0 && g.upgrade(s.buildings.find((b) => b.site === where)));
  assert.equal(g.forgeLimit, 8);
  assert(g.setRoute(1));
  const supply = (cost) => {
    for (let minute = 0; cost.some((n, i) => n > s.stock[i]); minute++) {
      assert(minute < 10 && g.advance(s.time + 60000));
    }
  };
  while (s.equip[0].plus < g.forgeLimit) {
    supply(g.forgeCost(s.equip[0]));
    assert(g.forge(0));
  }
  supply(A.craftCost(4));
  assert(A.craft(g, 0, 4));
  const piece = s.bag.at(-1);
  assert(g.lockItem(s.bag.length - 1));
  assert(K.save(g, 0, "炉前"));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const list = K.alternatives(g, 0, 0);
  const test = K.difference(
    g,
    list,
    list.rows.find((r) => r.entry.piece === piece),
  );
  assert(test?.forge);
  return { g, s, piece, test };
}
module.exports = smith;
