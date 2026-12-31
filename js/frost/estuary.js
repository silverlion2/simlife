"use strict";
// A voyage is part of the Reach. Save the last bank until disembarking:
// a reload can never strand an equipped hero in the river without a boat.
const FrostEstuary = (() => {
  const O = typeof module !== "undefined" ? require("./outlands") : FrostOutlands;
  const S = typeof module !== "undefined" ? require("./skiff") : FrostSkiff;
  const A = typeof module !== "undefined" ? require("./shoals") : FrostShoals;
  const R = O.R;
  const { max } = Math;
  const harbor = Object.freeze({ x: -9, z: 101, name: "霜港渔市" });
  const paints = ["原木", "孔雀青", "晚霞红", "星夜金"];
  const needs = ["随船附赠", "钓起第一尾鱼", "在三处不同的水域钓到鱼", "钓起稀有鱼"];
  const afloat = (g) => !!g?.range?.skiff;
  const free = (g) =>
    g?.range &&
    !g.range.scout &&
    !g.result &&
    !g.town &&
    !g.range.pitch &&
    !g.range.rescue &&
    !g.range.spoor;
  const fishable = (g) => afloat(g) && free(g) && !g.range.skiff.cover;
  const point = (p) => ({ x: p.x, z: p.z });
  const school = (g, i) => (Number.isInteger(i) && A.sites[i] ? A.sites[i] : null);
  const visited = (s, i) => !!(s.shoals.waters & (1 << i));
  function paint(g, i) {
    if (!free(g) || g.range.angling || !Number.isInteger(i) || !paints[i] || !A.unlocked(g.s, i))
      return false;
    g.s.shoals.paint = i;
    return true;
  }
  // The preview at the helm can be a few centimetres old. Always recheck
  // the exact swept-water solution at the moment of boarding or disembarking.
  function bank(g) {
    if (!free(g)) return null;
    const r = g.range,
      h = g.h;
    if (r.anger || r.angling || r.skiff?.cover) return null;
    if (!r.skiff && (R.water(h.x, h.z) > 6.7 || R.bridge(h.x, h.z))) return null;
    const prior = r.tideProbe;
    if (!prior || prior.sea !== !!r.skiff || R.gap(h, prior) > 0.33 || prior.t + 0.38 < r.time) {
      const pair = r.skiff ? S.dock(h) : S.launch(h);
      r.tideProbe = { ...point(h), t: r.time, sea: !!r.skiff, pair };
    }
    return r.tideProbe.pair;
  }
  function landing(g) {
    if (!free(g) || afloat(g)) return null;
    const p = S.launch(g.h);
    return p || S.port(g.h, 52);
  }
  function nearest(g, q = g.h) {
    let best = /** @type {typeof A.sites[number]|null} */ (null),
      d = Infinity;
    for (const p of A.sites)
      if (R.gap(q, p) < d) {
        best = p;
        d = R.gap(q, p);
      }
    return best;
  }
  function ashore(g, dest) {
    if (!afloat(g) || !free(g) || !dest || !R.free(dest.x, dest.z, 0.39) || g.range.angling) return false;
    const r = g.range;
    g.direction(0, 0, true);
    r.skiff = r.berth = r.course = r.angling = r.pin = r.tideProbe = null;
    r.inv = max(r.inv, 2.8);
    g.h.inv = max(0.6, g.h.inv);
    Object.assign(g.h, point(dest));
    O.remember(g);
    // The companion and deployed gear keep their cooldowns on a crossing.
    if (g.pet) Object.assign(g.pet, point(dest));
    r.banner = 2.48;
    r.name = "收桨上岸";
    g.emit("skiff", g.h);
    return true;
  }
  function land(g, back = false) {
    if (!afloat(g) || g.range.angling || (!back && g.range.skiff.cover)) return false;
    return ashore(g, back ? g.range.berth : S.dock(g.h));
  }
  function sail(g, q) {
    if (!afloat(g) || !free(g) || g.range.angling || !q || !Number.isFinite(q.x) || !Number.isFinite(q.z))
      return false;
    const goal = S.fit(q);
    if (!goal) return false;
    g.direction(0, 0, true);
    if (!S.travel(g, goal)) return false;
    g.range.course = q === harbor ? harbor : school(g, q.id) || point(goal);
    if (g.range.skiff.goal) g.emit("mark", g.range.skiff.goal);
    return true;
  }
  function launch(g, q = null) {
    if (!free(g) || afloat(g) || O.occupied(g) || R.bridge(g.h.x, g.h.z)) return false;
    const r = g.range,
      from = S.launch(g.h);
    if (!from || !S.wet(from.water.x, from.water.z)) return false;
    // On a curving coast the first valid launch may precede the marked
    // bank by several metres. The walking order owns the planned course.
    const next = q || (r.berth && r.course);
    O.off(g);
    r.ride.mix = 0;
    r.ride.speed = r.ride.vision = 0;
    g.direction(0, 0, true);
    g.sight = g.lock = null;
    r.pin = r.angling = r.tideProbe = r.course = null;
    r.berth = point(g.h);
    O.remember(g);
    r.skiff = S.create(from);
    Object.assign(g.h, from.water, { angle: from.angle });
    g.emit("skiff", g.h);
    r.banner = 2.8;
    r.name = "泛舟 · 点击水面选航向";
    if (next) sail(g, next);
    return true;
  }
  // Reaching the bank still leaves the player a choice to launch by hand.
  function approach(g, pair, q) {
    if (!free(g) || afloat(g) || !pair || !R.free(pair.land.x, pair.land.z, 0.39)) return false;
    if (S.launch(g.h) && !R.bridge(g.h.x, g.h.z)) return launch(g, q);
    // This temporary pin belongs to the walk to the boat. A later pin
    // placed by hand (even at this same point) belongs to the player.
    const bank = point(pair.land);
    if (!O.travel(g, bank)) return false;
    g.range.pin = g.range.berth = bank;
    g.range.course = q;
    return true;
  }
  function stop(g) {
    if (!afloat(g)) return;
    S.cancel(g);
    g.range.course = null;
  }
  function cast(g) {
    if (!fishable(g)) return false;
    const r = g.range;
    if (!r.angling) {
      if (!A.near(g)) return false;
      g.direction(0, 0, true);
      stop(g);
      r.skiff.pace = r.skiff.speed = 0;
      r.skiff.turn = 0;
    }
    const before = r.angling?.phase;
    const fired = A.press(g);
    if (fired && !before) g.emit("castLine", g.h);
    return fired;
  }
  function step(g, dt) {
    const r = g.range,
      b = r.skiff;
    if (!b) return;
    if (!r.angling) {
      S.step(g, dt);
      if (!b.goal) r.course = null;
      return;
    }
    const before = r.angling.phase;
    const prize = A.step(g, dt);
    if (r.angling?.phase === "bite" && before !== "bite") g.emit("nibble", g.h);
    if (prize) {
      g.gain(prize.gain);
      g.emit("fishLanded", prize);
      if (prize.paint) {
        r.name = "解锁船漆 · " + paints[prize.paint];
        r.banner = 4.35;
      }
    }
  }
  return {
    A,
    S,
    harbor,
    free,
    bank,
    land,
    launch,
    sail,
    approach,
    landing,
    nearest,
    paint,
    needs,
    paints,
    school,
    visited,
    stop,
    cast,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostEstuary;
