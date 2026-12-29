"use strict";
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const M = require("../../js/frost/moot");
const G = require("../../js/frost/gale");
const B = require("../../js/frost/battleflag");
const P = require("../../js/frost/pennants");
const J = require("../../js/frost/journal");
function world(seed = 9471) {
  let calls = 0;
  const events = [];
  const s = F.initial(0);
  const g = new F.World(
    s,
    (name, p) => events.push([name, p]),
    () => {
      calls++;
      return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    }
  );
  return { s, g, events, calls: () => calls };
}
// Supply final blows only. Use the ordinary wave boundary, draft,
// journal, loot and persistence paths to create a repeatable career.
function clear(g) {
  g.intro = 0;
  for (const e of g.enemies) if (e.hp > 0) g.hit(e, 1e8);
  g.step(0.025);
  assert(!g.enemies.length);
}
function hunt(g, { zone = 0, rank = 1, standard = 0, hard = false, keep = -1, flags = 0 } = {}) {
  assert(g.enterMoot(zone, rank, standard, hard, keep));
  for (let i = 0; i < 3; i++) {
    if (i < flags) g.moot.score[i] = true;
    clear(g);
    if (i < 2) assert(M.choose(g, g.moot.draft[(i + standard) % 3], g.moot.revision));
  }
  assert.equal(g.result, "victory");
  const m = g.moot;
  g.home();
  return m;
}
function cape({ rank = 1, standard = 0, seed = 89011, order = -1 } = {}) {
  const w = world(seed),
    { s, g } = w;
  for (let z = 0; z < 3; z++) hunt(g, { zone: z, standard: z });
  const picks = M.arts
    .filter((a) => M.has(s, a.id))
    .slice(0, 2)
    .map((a) => a.id);
  if (order !== -1) assert(P.choose(s, order));
  for (let i = 1; i < rank; i++) {
    assert(g.enterGale(i, standard, picks));
    clear(g);
    assert.equal(g.result, "victory");
    g.home();
  }
  assert(g.enterGale(rank, standard, picks));
  g.intro = 0;
  return { ...w, picks, m: g.moot, r: g.gale, e: g.gale.owner, h: g.h };
}
const roundTrip = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
module.exports = { world, clear, hunt, cape, roundTrip, F, M, G, B, P, J };
