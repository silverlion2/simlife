"use strict";
// Play to a live harbor, build one supplied gate and let ordinary
// expedition victories pay for two watches before escorting the carts.
const assert = require("node:assert/strict");
const W = require("../../js/frost/winter");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const O = require("../../js/frost/ordinance");
const F = require("../../js/frost/model");
const { metropolis } = require("./metropolis");
const { run } = require("./homecoming");
const arch = B.index(8, 1);
const road = () => [
  B.place(arch),
  B.place(arch, 17),
  B.place(B.index(7, 1), 16),
  B.place(B.index(6, 1), 18),
];
const next = (g) => g.advance(g.s.time + Math.ceil(g.period * 5000));
function records(meal = 1) {
  const g = metropolis(),
    s = g.s;
  const save = () => F.load(JSON.stringify(s), s.time);
  const beats = [save()];
  assert(C.develop(g, B.quote(s, road())));
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(s), watch: 2, joint: 1 }).ticket));
  next(g);
  assert(W.inspect(s, meal).ready);
  beats.push(save());
  assert(W.deliver(g, W.quote(g, meal)));
  assert.equal(W.stage(s), 1);
  assert.equal(O.muster(s), 1);
  next(g);
  assert.equal(O.muster(s), 2);
  beats.push(save());
  assert(W.deliver(g, W.quote(g, meal)));
  assert.equal(W.stage(s), 2);
  beats.push(save());
  return beats;
}
let ready;
const town = (seed = 71, emit = () => {}) => run(seed, structuredClone((ready ??= records().at(-1))), emit);
function beginner(seed = 76, emit = () => {}) {
  const g = run(seed, require("./abbey-run").harbor(3), emit),
    s = g.s;
  assert(g.relocate(3, 4));
  assert(g.upgrade(s.buildings[0]));
  assert(C.found(g));
  assert(C.develop(g, B.quote(s, road())));
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(s), watch: 2, tax: 1, joint: 1 }).ticket));
  next(g);
  assert(W.deliver(g, W.quote(g, 1)));
  next(g);
  assert(W.deliver(g, W.quote(g, 1)));
  assert(W.can(s, 1, 0));
  return g;
}
function escort(g = beginner(), lead = 2, attack = true, rank = 1) {
  const R = require("../../js/frost/relief");
  assert(g.enterWinter(rank, lead));
  for (let tick = 0; tick < 14400 && !g.result; tick++) {
    const c = g.siege.relief.cart;
    if (attack && c) {
      const x = c.x + (c.x > 0 ? -1.38 : 1.38) - g.h.x,
        z = c.z - g.h.z;
      const d = Math.hypot(x, z);
      g.move.x = d > 0.13 ? x / d : 0;
      g.move.z = d > 0.13 ? z / d : 0;
      if (R.canRush(g)) assert(R.rush(g));
      if (g.nearest(g.h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
      if (g.h.hp < g.attributes.hp * 0.53 && g.h.pots) g.use(5);
    }
    g.step(1 / 60);
  }
  assert(g.result);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g;
}
function returned() {
  const g = escort();
  assert.equal(g.convoyPrize?.seals, 3);
  g.home();
  const lead = 0;
  escort(g, lead, false);
  g.home();
  return g;
}
module.exports = { town, records, next, road, beginner, escort, returned };
