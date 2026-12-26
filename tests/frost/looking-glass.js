"use strict";
const assert = require("node:assert/strict");
const P = require("./homecoming"),
  L = require("./lightkeeper"),
  C = require("./canto-balance");
const F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  J = require("../../js/frost/journal"),
  R = require("../../js/frost/prism"),
  S = require("../../js/frost/facets");
const round = (n) => Math.round(n * 100) / 100;
function run(s, seed = 3, emit = () => {}) {
  return P.run(seed, F.load(JSON.stringify(s), s.time), emit);
}
function duel(g, plan = "guide", limit = 180) {
  const h = g.h,
    clock = () => g.advance(g.s.time + 25);
  const p = g.prism;
  let low = h.hp,
    frames = 0;
  for (let n = 0; !g.result && n < limit * 40; n++) {
    const c = p.copy,
      b = p.host;
    const light = c && !c.locked && (plan === "guide" || plan === "master") ? R.nearest(p, h) : null;
    const wait = plan === "master" && !R.spent(p);
    if (!(n % 4)) {
      const wants = c?.locked && c.lit < 0 ? c : b;
      const danger = wants && S.gap(wants.shape, h) < 0.41 && R.remaining(wants) < 0.173;
      if (light) {
        if (S.distance(h, light) > 0.942) g.direction(light.x - h.x, light.z - h.z);
        else g.direction(0, 0);
      } else g.direction(0, 0);
      if (h.hp < 0.49 * g.attributes.hp && h.pots) g.use(5);
      if (!light && plan !== "stand" && danger && R.remaining(wants) > 0) {
        if (plan === "guard") D.guard(g, wants.stand || wants.start);
        else {
          const a = wants.angle + (n % 8 ? 1 : -1) * Math.PI * 0.5;
          g.direction(Math.sin(a), Math.cos(a));
          g.use(4);
        }
      }
      if (!light && !wait) {
        if (g.nearest(h, 5)) g.use(1);
        g.use(2);
        g.use(3);
      }
    }
    if (!light && (!wait || (!c && p.age >= p.ready))) g.use(0);
    g.step(0.025);
    low = Math.min(low, h.hp);
    assert(Number.isFinite(h.x + h.z + h.hp + p.owner.x + p.owner.z + p.owner.hp), "invalid duel pose");
    assert(R.inside(h.x, h.z) && R.inside(p.owner.x, p.owner.z), "outside the chamber");
    if (c?.locked) assert(R.inside(c.stand.x, c.stand.z), "projected outside arena");
    clock();
    frames++;
  }
  assert(g.result, "timed out after " + limit);
  const r = g.s.fights[0];
  assert.equal(r?.mode, 10, "missing duel receipt");
  assert.deepEqual(r.prism, [p.copies, p.returned, p.missed, p.parries, p.turnedDamage, p.mask]);
  assert(J.valid(g.s.fights));
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return {
    tier: g.rank,
    plan,
    level: g.s.level,
    arm: D.weapon(g.s),
    attack: g.attributes.attack,
    won: g.result === "victory",
    seconds: round(g.time),
    hp: round(h.hp),
    low: round(low),
    left: h.pots,
    shots: p.copies,
    lit: p.returned,
    deflect: p.parries,
    taken: g.tally.taken,
    turned: p.turnedDamage,
    aid: p.help,
    frames,
  };
}
function home(g) {
  assert.equal(g.result, "victory");
  g.home();
  P.improve(g);
}
function stage(seed = 3, rank = 1, blade = 0) {
  if (rank === 1) {
    const g = L.route({ seed, blade }).g;
    home(g);
    return g.s;
  }
  const g = P.voyage(seed, undefined, undefined, false, true);
  assert(g.town && g.s.saga.ending, "fleet not returned");
  for (let z = 0; z < 3; z++) {
    L.select(g, blade);
    assert(g.enter(z, 1, -1, true));
    const r = L.fight(g);
    assert.equal(r.lights, 2);
    home(g);
  }
  for (let i = 1; i < rank; i++) {
    L.select(g, blade);
    assert(g.enterPrism(i));
    const report = duel(g, "master");
    if (!report.won) throw Error(JSON.stringify(report));
    home(g);
  }
  if (rank === 3) {
    assert(g.enter(7, 1));
    assert.equal(C.careful(g), "victory");
    home(g);
  }
  return g.s;
}
function sample(n, start = 3, top = 3) {
  const first = Date.now();
  for (let t = 0; t < n; t++)
    for (let rank = 1; rank <= top; rank++) {
      const seed = start + t;
      let s;
      try {
        s = stage(seed, rank);
      } catch (err) {
        console.log("Not ready", seed, rank, err.message);
        continue;
      }
      for (let blade = 0; blade < 7; blade++) {
        for (const plan of ["guide", "stand", "guard", "dodge", "master"]) {
          const g = run(s, seed);
          L.select(g, blade);
          assert(g.enterPrism(rank));
          console.log(JSON.stringify({ seed, ...duel(g, plan) }));
        }
      }
    }
  console.log("Measured in", (Date.now() - first) / 1000, "s");
}
if (require.main === module)
  sample(Number(process.argv[2] || 1), Number(process.argv[3] || 3), Number(process.argv[4] || 3));
module.exports = { run, stage, duel, sample };
