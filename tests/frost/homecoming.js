"use strict";
// A reproducible playthrough from a blank harbor. No stat assignments, time
// skips or boosted loot. Town actions include the time spent reading menus.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const V = require("../../js/frost/voyage");
const T = require("../../js/frost/trail");

function run(seed = 1, save = F.initial(0), emit = () => {}) {
  return new F.World(save, emit, () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}
function duel(g, dodge = false, limit = 180) {
  const h = g.h;
  // Approximate keyboard players who hold the attack key and cast each
  // other skill when available. Movement and perfect parries are optional.
  for (let i = 0; i < limit * 40 && !g.result; i++) {
    if (g.trail && g.trail.active < 0 && !g.target) {
      const t = g.trail;
      // Click only revealed map destinations. Always seek both lamps. The
      // light at the center of the vault is accessible only once both are lit.
      const next =
        t.rooms
          .filter((r) => r.known && !r.cleared && (r.kind !== "vault" || t.lamps === 2))
          .sort(
            (a, b) =>
              Number(a.kind === "vault") - Number(b.kind === "vault") || F.distance(a, h) - F.distance(b, h),
          )[0] || t.rooms.find((r) => !r.visited && r.known);
      if (next) g.click(next);
    }
    if (h.hp <= g.attributes.hp * 0.47 && h.pots) g.use(5);
    if (h.hp <= g.attributes.hp * 0.68 || !g.s.tide.sailing) g.dispatch();
    if (
      dodge &&
      g.danger.some((p) => {
        if (p.shape === "hands" || p.shape === "ring") return F.dangerAt(p, h);
        return p.t < 0.21 && F.dangerAt(p, h);
      })
    )
      g.use(4);
    if (g.enemies.length) {
      if (g.nearest(h, 4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
    }
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  return g.result;
}

function improve(g) {
  const s = g.s;
  const score = (item) => F.power(item) + item.bonus + (item.tier === 3 ? 4 : 0);
  for (let i = s.bag.length - 1; i >= 0; i--) {
    const item = s.bag[i];
    if (score(item) > score(s.equip[item.slot])) g.equip(i);
  }
  while (g.task[3]) g.claim();
  for (const slot of [0, 2, 3, 1])
    while (g.learn(slot)) {
      /* invest the next point */
    }
  if (s.bag.length > 24) g.salvage(-1);
}
function voyage(seed = 3, emit = () => {}, log = () => {}, aid = false, dodge = false) {
  const g = run(seed, undefined, emit),
    s = g.s;
  const inTown = (seconds) => g.advance(s.time + seconds * 1000);
  const encounter = (zone, trail = false) => {
    assert(trail ? g.explore(zone) : g.enter(zone));
    const win = duel(g, dodge) === "victory";
    log({
      zone,
      trail,
      win,
      seconds: Math.round(g.time),
      level: s.level,
      hp: g.attributes.hp,
      attack: g.attributes.attack,
      left: g.h.hp,
      pots: g.h.pots,
      stock: s.stock.slice(),
      wards: g.support.wards,
      signals: g.salutes,
    });
    if (!win) return false;
    g.home();
    inTown(12);
    improve(g);
    return true;
  };
  s.saga.aid = aid;
  assert(g.forge(0));
  improve(g);
  inTown(12);
  if (!encounter(0)) return g;
  assert(g.build(7, { type: 3, style: 1, skin: 1, turn: 2 }));
  improve(g);
  assert(g.recruit());
  improve(g);
  assert(g.upgrade(s.buildings[0]));
  assert(g.equipSigil(0));
  assert(g.setRoute(1));
  inTown(18);
  if (!encounter(1)) return g;
  assert(g.equipSigil(1));
  inTown(13);
  assert(V.commission(g, 1, 1, true));
  inTown(12);
  assert(g.setRoute(3));
  if (!encounter(2)) return g;
  inTown(24);
  assert(g.improveTide("tower"));
  // Trade with the council and work up one piece of plate.
  inTown(15);
  g.forge(0);
  g.forge(1);
  inTown(18);
  if (!encounter(3)) return g;
  assert(g.improveTide("crest"));
  inTown(12);
  g.forge(0);
  g.forge(1);
  inTown(11);
  for (const zone of [0, 1, 2]) if (!encounter(zone, true)) return g;
  if (!encounter(4)) return g;
  assert(V.homecoming(g));
  return g;
}
if (require.main === module) {
  voyage(3, undefined, console.log);
  for (const [aid, dodge] of [
    [false, false],
    [false, true],
    [true, false],
  ]) {
    const records = {};
    for (let i = 1; i <= 120; i++) {
      const g = voyage(i, undefined, undefined, aid, dodge);
      const k = g.town ? "complete" : g.trail ? T.regions[g.zone].name : F.zones[g.zone].name;
      records[k] = (records[k] || 0) + 1;
    }
    console.log({ aid, dodge, records });
  }
}
module.exports = { run, duel, voyage, improve };
