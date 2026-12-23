"use strict";
// A third independent showcase start, reached only with in-game commands.
// This also exercises the campaign, settlement, contracts, defenses and
// physical item references together for every standalone build.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  W = require("../../js/frost/bastion"),
  D = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal"),
  K = require("../../js/frost/kits"),
  M = require("../../js/frost/company"),
  H = require("../../js/frost/quarry"),
  Soul = require("../../js/frost/heritage"),
  L = require("../../js/frost/lattice"),
  C = require("../../js/frost/civic"),
  B = require("../../js/frost/borough"),
  Patrol = require("../../js/frost/watch");
const { metropolis } = require("./metropolis"),
  { improve } = require("./homecoming");

function defend(g, tier) {
  assert(g.enter(W.zone, tier));
  const h = g.h;
  for (let frame = 0; frame < 40 * 180 && !g.result; frame++) {
    if (h.hp <= g.attributes.hp * 0.51 && h.pots) g.use(5);
    if (h.hp <= g.attributes.hp * 0.69 || !g.s.tide.sailing) g.dispatch();
    if (g.siege.gates.some((q) => q.hp < q.max - 24)) W.call(g);
    if (g.enemies.length) {
      if (g.nearest(h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
    }
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  assert.equal(g.result, "victory", "gate " + tier);
  g.home();
  improve(g);
}
function harbor() {
  const g = metropolis(),
    s = g.s;
  const supply = (i, n) => {
    g.setRoute(i);
    assert.equal(g.advance(s.time + Math.ceil(g.period * n * 1000)), n);
  };
  while (s.party < 8) assert(g.recruit());
  for (const i of [0, 1, 2, 3]) {
    supply(i, 58);
    assert(H.sign(g, i, 1));
    supply(i, 25);
    assert.equal(s.quarry.wins[i], 5);
    assert(H.sign(g, i, 2));
    assert(H.train(g, i, 0));
    assert(H.train(g, i, 1));
  }
  for (let id = 0; id < 6; id++)
    while (s.company.rank[id] < 3) assert(M.train(g, "member", id, s.company.rank[id]));
  for (let i = 0; i < 4; i++) assert(M.train(g, "banner", i, 0));
  assert(M.choose(g, "banner", 2));
  assert(M.choose(g, "active", 4));
  assert(M.choose(g, "formation", 1));
  assert(H.equip(g, 3));
  assert(L.apply(g, L.cross()));
  while (A.free(s)) assert(A.train(g, 0));
  supply(3, 35);
  for (let tier = 1; tier <= 6; tier++) {
    defend(g, tier);
    for (let slot = 0; slot < 3; slot++) {
      const q = W.quote(s, slot);
      if (q?.can) assert(W.upgrade(g, slot, q.kind, q.tier));
    }
  }
  assert.equal(W.unlocked(s.bastion), 63);
  while (A.free(s)) assert(A.train(g, 0));
  for (let id = 0; id < 4; id++) {
    supply(id, 30);
    if (H.quote(s, id)?.can) assert(H.train(g, id, 2));
  }
  assert(Patrol.charter(g, -1));
  // Provision the three civic crews, then send them through the wharves,
  // the bakery and the artisan district before opening the tour.
  for (let i = 0; i < 8; i++) while (s.civic.goods[i] < 16) assert(C.trade(g, i, 5, C.quote(s.civic, i).buy));
  const roads = C.inspect(s).roads;
  for (const [i, site] of [10, 6, 9].entries()) {
    assert(Patrol.train(g, i, 0));
    assert(Patrol.deploy(g, i, site, true, F.plots, roads));
  }
  supply(0, 18);
  while (g.forge(0)) {
    /* up to the current forge limit */
  }
  for (const form of Soul.forms) {
    const id = form.id;
    if (!Soul.wear(s, id)) assert(Soul.kindle(g, id, Soul.quote(s, id)));
    const q = Soul.quote(s, id);
    if (q?.ready && Soul.wear(s, id) < 2) assert(Soul.kindle(g, id, q));
  }
  const seals = [
    [2, 4, 8],
    [0, 7, 11],
    [3, 5, 10],
  ];
  const styles = [
    ["潮卫", 2, 1, 3, 63, 1],
    ["冬猎", 3, 5, 0, 13, 3],
    ["夜航", 4, 6, 2, 50, 2],
  ];
  for (const [i, [name, weapon, dye, ally, mask, path]] of styles.entries()) {
    for (let id = 0; id < 12; id++) A.refit(g, id, id ? (id + i) % 3 : weapon, dye);
    W.wear(g, mask, i);
    H.equip(g, ally);
    D.select(g, 0, path);
    for (const id of seals[i]) if (!Soul.equipped(s, id)) assert(Soul.select(g, id));
    assert(K.save(g, i, name));
  }
  assert(K.apply(g, 0));
  assert.deepEqual(s.heritage.active, seals[0]);
  assert(C.develop(g, B.quote(s, B.quarter())));
  for (let id = 0; id < 4; id++) supply(id, 30);
  assert(s.civic.south.peak >= 64);
  supply(1, 4 - (s.laps % 5));
  assert.equal(F.route(s), 1);
  assert(H.fight(s, 1).hunt);
  assert.equal(g.pet.id, 3);
  s.mini = true;
  assert(s.bag.length < 36);
  for (let i = 0; i < 3; i++) assert(K.preview(g, i));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
module.exports = harbor;
