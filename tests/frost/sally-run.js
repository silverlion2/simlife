"use strict";
const assert = require("node:assert/strict");
const { stronghold } = require("./curtain-pc"),
  { run } = require("./homecoming"),
  { sign } = require("./breadline-run");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  B = require("../../js/frost/borough");
const S = require("../../js/frost/sally"),
  M = require("../../js/frost/gatewatch");
const { beginner, town } = require("./winter-run");
function city(seed = 131, days = 4) {
  const s = stronghold(),
    g = run(seed, s);
  sign(g, { watch: 6, joint: 1 });
  for (let i = 0; i < days; i++) C.advance(s, F.route(s), C.pace);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return g;
}
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert(!q.error && q.afford && C.develop(g, q), q.error || JSON.stringify(q.payment));
}
function play(g, r, options = {}) {
  assert(S.current(g, r));
  for (let frame = 0; S.active(r) && frame < 6000; frame++) {
    if (r.phase === "plan") {
      options.post?.(r);
      assert(S.start(g, r));
    }
    if (options.order) options.order(r);
    S.tick(g, r, options.step || 0.1);
  }
  assert(!S.active(r));
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return r;
}
const cast = (r) => r.guards.forEach((u) => S.special(r, u.id));
module.exports = { city, beginner, town, build, play, cast };
