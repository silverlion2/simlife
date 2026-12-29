"use strict";
const assert = require("node:assert/strict");
const { M, J, B, clear, hunt, world, roundTrip } = require("./hunt-fixture");
const T = require("../../js/frost/tour");
const W = require("../../js/frost/wayfire");
function open(seed = 498) {
  const w = world(seed);
  for (let zone = 0; zone < 3; zone++) hunt(w.g, { zone });
  return w;
}
// Resolve monster health only. Use real detachments, throws, lanterns,
// drafting, book updates, RNG, treasure, port entry and the save decoder.
function arrive(g, light = 0) {
  for (let stage = 0; stage < 3; stage++) {
    g.intro = 0;
    g.step(0.025);
    if (stage < light && g.moot.tour) {
      const marker = W.current(g);
      assert(marker);
      assert(B.cast(g, marker));
    }
    for (let i = 0; i < 17; i++) g.step(0.025);
    clear(g);
    if (g.result) break;
    const m = g.moot;
    assert(M.choose(g, m.draft[(stage + g.zone) % 3], m.revision));
  }
  assert.equal(g.result, "victory");
  assert(!T.finish(g));
  const now = g.s.fights[0];
  const w = g.moot.tour;
  assert.equal(w.lights, Math.min(g.gale ? 1 : 3, light));
  assert.deepEqual(now.tour, [w.leg, w.lights, +!!w.echo]);
  assert(J.valid([now]));
  if (!w.echo) assert(w.done);
  g.home();
  return now;
}
function journey(g, rank = 1, lights = 0, order = [1, 2, 0], flags = [0, 1, 2]) {
  const { s } = g;
  for (let k = 0; k < 4; k++) {
    const z = order[k] ?? 3,
      q = flags[k] ?? 2,
      available = T.choices(s);
    const ids = k === 3 ? available.slice(0, 2) : s.flagstaff.level < 3 ? [] : available.slice(-1);
    const old = s.tour,
      before = structuredClone(old);
    assert(T.launch(g, s.tour, rank, z, q, ids));
    ids.length = 0;
    assert(!T.launch(g, s.tour, rank, z, q, []));
    assert.deepEqual(s.tour, before);
    assert.equal(g.moot.hard, T.risk(rank, k));
    assert.equal(g.moot.tour.leg, k);
    const sample = arrive(g, Math.min(3, Math.max(0, lights - 3 * k)));
    assert.deepEqual(old, before);
    assert.notEqual(old, s.tour);
    assert.equal(sample.tier, rank);
    assert(!T.retire(g, old));
    assert.equal(s.tour.run?.legs.length || 0, (k + 1) % 4);
    roundTrip(s);
  }
  return s.tour.last;
}
module.exports = { open, arrive, journey };
