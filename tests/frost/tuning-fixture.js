"use strict";
// The same twelve real items can be saved three ways. Only the first
// installation of each part costs materials. Nothing is added to the bag.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const G = require("../../js/frost/gadgets");
const P = require("./homecoming");

const stations = [
  [0, "weight"],
  [0, "head"],
  [1, "lining"],
  [3, "sole"],
  [9, "edging"],
];
const settings = [
  [4, 1, 2, 1, 1],
  [0, 2, 3, 2, 2],
  [2, 4, 4, 4, 4],
];
const names = ["铁雨", "快弦", "冰隘"];
const read = (gear) => stations.map(([slot, key]) => gear[slot].imprint[key]);

function paid(escort = false) {
  const g = escort
    ? new F.World(require("./gadgets-browser")())
    : P.voyage(3, undefined, undefined, false, true);
  const { s } = g;
  assert(A.refit(g, 0, 3, escort ? 1 : 0));
  if (escort) assert(G.upgrade(g, 0, 1));
  const stock = [...s.stock];
  const measurements = [];
  for (let i = 0; i < K.count; i++) {
    for (const [j, [slot, component]] of stations.entries())
      assert(A.temper(g, slot, component, settings[i][j]));
    assert.deepEqual(read(s.equip), settings[i]);
    if (escort) {
      if (i === 0) assert(G.carry(g, 0));
      if (i === 1) assert(G.tune(g, 0, 1));
      if (i === 2) assert(G.carry(g, 1));
    }
    assert(K.save(g, i, escort && !i ? "寒流谷地破甲长弓狙击队" : names[i]));
    assert.deepEqual(
      stock.map((n, j) => n - s.stock[j]),
      [4, 32, 8, 3, 90],
    );
    measurements.push(g.attributes);
  }
  s.time = Date.now();
  s.paused = true;
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return { s, measurements };
}
module.exports = { paid, read, stations, settings, names };
