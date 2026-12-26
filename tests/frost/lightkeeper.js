"use strict";
// Runs ordinary equipment, travel, movement and attack commands over the
// whole first arc. No seeded prizes or assignments to the running hero.
const assert = require("node:assert/strict");
const P = require("./homecoming"),
  W = require("../../js/frost/writ"),
  F = require("../../js/frost/model"),
  K = require("../../js/frost/kindling");
function select(g, blade) {
  const d = W.open(g);
  d.blade = blade;
  assert(W.confirm(g, d));
}
function fight(g, guide = "follow", cadence = 7) {
  const h = g.h;
  const durations = [0, 0, 0];
  let time = 0;
  for (let n = 0; n < 7200 && !g.result; n++) {
    const target = guide === "follow" && g.kindling ? K.aim(g.kindling) : null;
    if (!(n % 3)) {
      if (target) {
        const d = F.distance(h, target);
        if (d > 0.47) g.direction(target.x - h.x, target.z - h.z);
        else g.direction(0, 0);
        if (d > 4.136 && g.zone === 2 && g.kindling.mirror > 0) g.use(4);
      } else g.direction(0, 0);
    }
    if (!(n % cadence)) {
      if (h.hp < 0.48 * g.attributes.hp && h.pots) g.use(5);
      if (g.enemies.length) {
        if (g.nearest(h, 4.2)) g.use(1);
        if (!target && g.danger.some((d) => d.t < 0.203 && F.dangerAt(d, h))) g.use(4);
        g.use(3);
        g.use(2);
      }
    }
    if (!target || g.nearest(h, 2.3)) {
      g.use(0);
    }
    durations[g.wave - 1] += 0.025;
    time += 0.025;
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  return {
    won: g.result === "victory",
    seconds: +time.toFixed(2),
    waves: durations.map((t) => +t.toFixed(2)),
    hp: g.h.hp | 0,
    pots: h.pots,
    lights: g.kindling?.count || 0,
    bonus: g.kindling?.bonus || 0,
    struck: g.kindling?.spent || 0,
    dmg: g.kindling?.damage || 0,
    laps: F.runCount(g.support),
    kills: g.summary.kills,
  };
}
function route({ blade = 0, seed = 3, guide = "follow", last = 2, cadence = 7 } = {}) {
  const calls = [];
  const g = P.run(seed, undefined, (n, p) => {
    if (n === "regalia") calls.push(p.kind);
  });
  const rows = [];
  const { s } = g;
  select(g, blade);
  assert(g.forge(0));
  P.improve(g);
  g.advance(s.time + 12000);
  for (let z = 0; z <= last; z++) {
    select(g, blade);
    const loads = F.load(JSON.stringify(s), s.time);
    assert.deepEqual(loads, s);
    calls.length = 0;
    assert(g.enter(z, 1, -1, guide !== "quick"));
    const row = {
      seed,
      z,
      blade,
      guide,
      level: s.level,
      peak: g.attributes.hp,
      ...fight(g, guide, cadence),
      moves: calls.filter((n) => n === "tell").length,
    };
    rows.push(row);
    if (!row.won || z === last) break;
    g.home();
    P.improve(g);
    g.advance(s.time + 12000);
    if (!z) {
      assert(g.build(7, { type: 3, style: 1, skin: 1, turn: 2 }));
      P.improve(g);
      assert(g.recruit());
      P.improve(g);
      assert(g.upgrade(s.buildings[0]));
      assert(g.setRoute(1));
    }
    assert(g.equipSigil(z));
    g.advance(s.time + 18000);
  }
  return { g, rows };
}
if (require.main === module) {
  const { argv } = process;
  const count = Number(argv[2] || 1),
    start = Number(argv[3] || 3);
  for (let i = start; i < count + start; i++) {
    for (const guide of argv[4] ? [argv[4]] : ["quick", "direct", "follow"]) {
      for (let blade = 0; blade < 7; blade++) {
        const { rows } = route({ blade, seed: i, guide });
        rows.forEach((row) => console.log(JSON.stringify(row)));
      }
    }
  }
}
module.exports = { fight, select, route };
