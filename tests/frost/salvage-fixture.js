"use strict";
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");
const S = require("../../js/frost/salvage");
const P = require("./homecoming");

// Visiting the original bulk panel between regular outings naturally leaves
// a pack of protected, set and legendary items. Match one against the chest.
module.exports = function earnedPack() {
  const g = P.voyage(3, undefined, undefined, false, true);
  const s = g.s;
  for (let turn = 0; turn < 12; turn++) {
    const b = H.batch(
      g,
      s.bag.map((p, i) => i),
    );
    b.rare = true;
    if (H.quote(g, b).targets.length) assert(H.dismantle(g, b));
    assert(!s.bag.some(H.loose));
    const item = s.bag.find(
      (p) => S.eligible(p) && p.tier === 3 && p.imprint?.family && S.peers(g, p).some((r) => r.from === 1),
    );
    if (item) {
      const other = S.peers(g, item).find((r) => r.from === 1);
      assert(K.transfer(g, false, [other.at]));
      assert(s.kits.chest.includes(other.piece));
      s.paused = true;
      s.time = Date.now();
      assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
      return { g, s, item, at: s.bag.indexOf(item), peer: other.piece };
    }
    assert(g.enter(turn % 3));
    assert.equal(P.duel(g, true), "victory");
    g.home();
  }
  assert.fail("expected matching set items from ordinary runs");
};
