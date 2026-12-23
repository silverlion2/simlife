"use strict";
// Elemental state is per opponent and uses encounter time. No wall-clock
// decay, secondary proc loops or extra rolls when a reaction is possible.
const FrostTemper = (() => {
  const cold = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const hits = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const feet = typeof module !== "undefined" ? require("./footwork") : FrostFootwork;
  const shots = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const hotLife = 3.5,
    dewLife = 4;
  const hot = (g, e) => (!e.shield && e.hp > 0 ? Math.max(0, (e.hotUntil || 0) - g.time) : 0);
  const dew = (g, e) => (!e.shield && e.hp > 0 ? Math.max(0, (e.dewUntil || 0) - g.time) : 0);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function support(g, e) {
    return physics.backing(g, e, hits.armour(g, e), 0);
  }
  const metal = (s) => s === "plate" || s === "bronze" || s === "bell";
  function current(g, e) {
    if (e.shield || e.hp <= 0 || e.anchor) return 0;
    if (dew(g, e)) return 20;
    const ground = feet.paving(g, e.x, e.z);
    return ground === "water" || ground === "deck" || ground === "bronze" ? 10 : 0;
  }
  function reset(e) {
    delete e.hotUntil;
    delete e.dewUntil;
    delete e.scorch;
  }
  function strike(g, e, source) {
    if (e.shield || e.hp <= 0 || e.anchor) return null;
    if (source === "spark" || source === "chain" || source === "discharge") {
      const power = current(g, e);
      if (!power) return null;
      return { shock: false, power, pressure: 0, material: support(g, e) };
    }
    if (source !== "meteor" && source !== "frost") return null;
    if (!dew(g, e) && (source === "meteor" ? cold.ice(e) > 0 : hot(g, e) > 0 || e.scorch)) {
      const material = support(g, e);
      delete e.hotUntil;
      e.dewUntil = g.time + dewLife;
      return { shock: true, power: 0, pressure: metal(material) ? 45 : 27, material };
    }
    if (source === "meteor" && !dew(g, e)) e.hotUntil = g.time + hotLife;
    return null;
  }
  // The first contact follows a valid explicit lock or the closest visible
  // enemy. Each hop then starts at the previous contact, even on a killing
  // blow. Inspect the live targets again after echoes and star releases.
  function next(g, from, seen) {
    let chosen = null,
      score = Infinity;
    for (const e of g.enemies) {
      if (e.shield || e.hp <= 0 || seen.has(e) || gap(g.h, e) > 14) continue;
      const d = gap(from, e);
      if (!shots.line(g, from, e)) continue;
      if (!seen.size && e === g.lock) return e;
      const affinity = seen.size ? current(g, e) * 0.043 + (metal(support(g, e)) ? 0.148 : 0) : 0;
      const cost = d / (1 + affinity);
      if (cost < score) {
        score = cost;
        chosen = e;
      }
    }
    return chosen;
  }
  const count = (g) => (g.s.discipline.path[3] === 3 ? 2 : g.attributes.active[5] ? 7 : 5);
  // A forecast does not consume a hop or trigger a secondary power.
  // Contacts are queried again at the instant the bolt jumps.
  function route(g) {
    const limit = count(g),
      seen = new Set();
    let last = g.h;
    while (seen.size < limit) {
      const e = next(g, last, seen);
      if (!e) break;
      seen.add(e);
      last = e;
    }
    return [...seen];
  }
  function cast(g, dmg, charge = 0) {
    const extended = g.attributes.active[5];
    const limit = count(g);
    const seen = new Set();
    let last = g.h;
    g.art.prime = null;
    try {
      for (let i = 0; i < limit; i++) {
        const e = next(g, last, seen);
        if (!e) break;
        if (!i) g.art.prime = e;
        seen.add(e);
        g.emit("bolt", { a: last, b: e, hop: i, power: current(g, e) });
        g.hit(e, dmg * 2.5, "chain", last);
        dmg *= 1 - (extended ? 0.08 : 0.16) * (1 - charge);
        last = e;
      }
    } finally {
      g.art.prime = null;
    }
  }
  return { hotLife, dewLife, hot, dew, support, metal, current, reset, strike, next, route, cast };
})();
if (typeof module !== "undefined") module.exports = FrostTemper;
