"use strict";
// No edited stats or granted inventory. Begin with the same campaign that
// sails the flagship, then use real building, story and travel commands.
const assert = require("node:assert/strict");
const C = require("../../js/frost/civic");
const N = require("../../js/frost/neighbors");
const { voyage, duel } = require("./homecoming");

function wins(g, route, n) {
  g.setRoute(route);
  assert.equal(g.advance(g.s.time + Math.ceil(1000 * g.period * n)), n);
}
function workshop() {
  const g = voyage(3);
  g.home();
  const s = g.s;
  const build = (site, type) => assert(g.build(site, { type, skin: 1, style: 1, turn: 0 }), "site " + site);
  const upgrade = (site) => assert(g.upgrade(s.buildings.find((b) => b.site === site)), "upgrade " + site);
  const stock = (i, n) => {
    while (s.civic.goods[i] < n) assert(C.trade(g, i, 1, C.quote(s.civic, i).buy));
  };
  assert(C.found(g));
  assert(N.accept(g, 1, 0));
  assert(N.claim(g, 1, 0));
  assert(N.accept(g, 1, 1));
  assert(N.accept(g, 4, 0));
  assert(N.accept(g, 5, 0));
  assert(N.accept(g, 0, 0));
  wins(g, 1, 24);
  upgrade(0);
  upgrade(4);
  upgrade(4);
  build(1, 2);
  build(8, 10);
  build(5, 8);
  build(6, 9);
  build(9, 12);
  build(10, 13);
  build(11, 14);
  wins(g, 3, 10);
  wins(g, 0, 30);
  wins(g, 1, 35);
  wins(g, 2, 35);
  assert(N.claim(g, 1, 1));
  assert(N.claim(g, 5, 0));
  assert(N.claim(g, 4, 0));
  assert(N.accept(g, 4, 1));
  assert(N.claim(g, 4, 1));
  assert(N.accept(g, 5, 1));
  function passage(zone) {
    assert(g.enter(zone));
    assert.equal(duel(g, true), "victory");
    g.home();
  }
  passage(0);
  assert(N.claim(g, 0, 0));
  assert(N.accept(g, 0, 1));
  passage(2);
  if (N.ready(s, 5)) assert(N.claim(g, 5, 1));
  if (N.ready(s, 0)) assert(N.claim(g, 0, 1));
  build(12, 11);
  for (const site of [6, 9, 10, 11]) upgrade(site);
  for (const i of [0, 1, 2, 3]) {
    const plan = C.wheel.plans[i];
    const tiers = 1 + Math.min(2, s.neighbors.rank[plan.foreman]);
    if (tiers === 3 && i > 1) upgrade(i === 2 ? 9 : 11);
    for (let rank = 0; rank < tiers; rank++) {
      const q = C.wheel.quote(s, C.roster(s), i);
      if (s.stock[3] < q.charge.cost[3]) passage(2);
      stock(plan.raw, q.charge.goods);
      assert(C.commissionWheel(g, i, rank), JSON.stringify({ i, rank, q, stock:s.stock, goods:s.civic.goods, loot:s.company.loot }));
    }
  }
  assert(C.wheel.couple(g, 2, 0));
  wins(g, 2, 13);
  assert(C.wheel.arm(g, 2));
  return g;
}
module.exports = { workshop, wins };
