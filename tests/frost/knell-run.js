"use strict";
// A ship, a first tide crest and a free choice of equipment, earned at
// the ordinary gates. No relics, cleared wings or night bells are seeded.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const K = require("../../js/frost/knell");
const V = require("../../js/frost/voyage");
const D = require("../../js/frost/fencing");
const { run } = require("./homecoming");
let port;
function sailed(seed = 194, emit) {
  if (!port) {
    const g = run(3, require("./campaign").seasoned(1));
    assert(V.commission(g, 1, 1, true));
    port = JSON.stringify(g.s);
  }
  const s = JSON.parse(port);
  return run(seed, F.load(port, s.time), emit);
}
// The tester sees the same lamps, visible passages and telegraphs as
// the player. One input choice per tick. Use the free route back to
// the nearest lamp if both are lit and the bell is still in pursuit.
function play(g, ambush = false, observe = () => {}) {
  const t = g.trail,
    n = t.night,
    h = g.h;
  for (let frame = 0; frame < 40 * 240 && !g.result; frame++) {
    if (t.active < 0 && !g.target) {
      const here = t.rooms[t.last];
      const lure = ambush && n.state === "hunt" && here.kind === "light" && here.cleared;
      const lamps = t.rooms
        .filter((r) => r.kind === "light")
        .sort((a, b) => Number(a.cleared) - Number(b.cleared) || F.distance(h, a) - F.distance(h, b));
      const target = lure ? here : K.vaultOpen(t) ? t.rooms[1] : lamps[0];
      if (!target.cleared || F.distance(h, target) > 0.5) g.click(target);
    }
    const w = n.waves.find((a) => !a.spent);
    if (w && !ambush) {
      const eta = w.wind - w.age + (F.distance(w, h) - K.rim) / w.speed;
      if (eta > 0 && eta < 0.15) D.guard(g, w);
    }
    if (h.hp < g.attributes.hp * 0.52 && h.pots) g.use(5);
    if (g.enemies.length) {
      if (g.nearest(h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
    }
    observe(g, frame);
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  return g.result;
}
module.exports = { sailed, play };
