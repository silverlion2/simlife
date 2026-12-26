"use strict";
// Reach the city showcase by playing a complete campaign and setting up
// the island's production chain. No edits to the save or direct deposits.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const { voyage } = require("./homecoming");
function metropolis() {
  const g = voyage(3, undefined, undefined, false, true);
  const s = g.s,
    c = s.civic;
  const ship = (id, runs) => {
    g.setRoute(id);
    g.advance(s.time + Math.ceil(runs * g.period * 1000));
  };
  ship(1, 320);
  assert(g.upgrade(s.buildings[0]));
  assert(g.upgrade(s.buildings[0]));
  const build = (site, type, style = 0, skin = F.plans[type].roof, ornament = 0) => {
    assert(g.build(site, { type, turn: 0, style, skin, ornament }), F.plans[type].name + " at " + site);
  };
  const upgrade = (site) => assert(g.upgrade(s.buildings.find((b) => b.site === site)), "Upgrade " + site);
  upgrade(4);
  upgrade(4);
  upgrade(3);
  // West wharf to east wharf, then north to south.
  assert(g.relocate(7, 17));
  build(7, 10);
  build(8, 11, 0, 1, 3);
  build(1, 8);
  build(2, 2, 1, 3, 1);
  build(6, 9);
  build(10, 14);
  build(9, 12);
  build(5, 13);
  build(13, 4);
  build(11, 2, 0, 2, 3);
  build(12, 7);
  build(14, 6, 2, 0);
  build(15, 2, 1, 0, 1);
  build(16, 5);
  build(18, 8, 2, 2);
  for (const id of [6, 8, 8, 7, 7, 10, 1, 9, 15]) upgrade(id);
  for (let i = 0; i < 19; i++) assert(C.pave(g, i));
  const topUp = (cost) => {
    for (let i = 0; i < cost.length; i++) {
      while (c.goods[i] < cost[i])
        assert(
          C.trade(g, i, cost[i] - c.goods[i] >= 5 ? 5 : 1, C.quote(c, i).buy),
          C.goods[i] + " " + s.stock[4],
        );
    }
  };
  for (const route of [2, 3, 0, 1]) ship(route, 29);
  C.collect(g);
  for (let j = 0; j < 4; j++) {
    for (const i of [0, 1, 2]) {
      const o = C.order(s, i);
      topUp(o.cost);
      assert(C.fulfill(g, i, o.id));
    }
    C.collect(g);
  }
  for (const [i, w] of C.works.entries()) {
    topUp(w.cost);
    assert(C.construct(g, i));
  }
  C.setTax(g, 0);
  topUp([8, 39, 8, 24, 6, 16, 20, 27]);
  ship(2, 34);
  topUp([6, 30, 5, 10, 5, 12, 19, 14]);
  assert(C.celebrate(g));
  C.setTax(g, 1);
  // Shield drills need a free hand even when the last trophy is a polearm.
  const weapon = s.equip[0].imprint;
  if (weapon?.skin) assert(require("../../js/frost/arsenal").refit(g, 0, 0, weapon.dye));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return g;
}
module.exports = { metropolis };
