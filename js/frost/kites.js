"use strict";
// Progress belongs to the city. The falcon, its controls and its flight
// path belong to this outing. A pin never moves the rider through a river.
const FrostKites = (() => {
  const A = typeof module !== "undefined" ? require("./soar") : FrostSoar;
  const O = typeof module !== "undefined" ? require("./outlands") : FrostOutlands;
  const E = typeof module !== "undefined" ? require("./estuary") : FrostEstuary;
  const P = typeof module !== "undefined" ? require("./pennants") : FrostPennants;
  const R = O.R,
    all = (1 << A.spots.length) - 1;
  const { min, max, floor, abs } = Math;
  const initial = () => ({ v: 1, mask: 0, display: -1 });
  const known = (id) => Number.isInteger(id) && id >= 0 && id < A.spots.length;
  const has = (s, id) => known(id) && !!(s.kites.mask & (1 << id));
  const count = (s) => A.spots.filter((p) => has(s, p.id)).length;
  const pair = (s, id) => has(s, id) && has(s, id ^ 1);
  function valid(s) {
    const k = s?.kites;
    return (
      !!k &&
      Object.keys(k).length === 3 &&
      k.v === 1 &&
      Number.isSafeInteger(k.mask) &&
      k.mask >= 0 &&
      k.mask <= all &&
      (!k.mask || !!s.range?.where) &&
      (k.display === -1 || has(s, k.display))
    );
  }
  function display(s, id) {
    if (!s?.kites || (id !== -1 && !has(s, id))) return false;
    s.kites.display = id;
    return true;
  }
  const possible = (g) =>
    !!(
      g?.range &&
      !g.result &&
      !g.town &&
      !g.range.scout &&
      !g.range.spoor &&
      !g.range.pitch &&
      !O.occupied(g)
    );
  const closest = (g, p) =>
    A.spots.reduce(
      (q, k) => (has(g.s, k.id) || (q && R.gap(p, q) <= R.gap(p, k)) ? q : k),
      /** @type {typeof A.spots[number]|null} */ (null)
    );
  function launch(g) {
    if (!possible(g)) return false;
    const r = g.range;
    const a = A.create(g.h);
    if (!a) return false;
    g.direction(0, 0, true);
    g.h.walk = 0;
    r.ride.speed = r.ride.pace = 0;
    r.berth = r.course = null;
    O.remember(g);
    r.scout = Object.assign(a, {
      input: { turn: 0, drive: 0, lift: 0 },
      track: closest(g, a)?.id ?? -1,
      report: null,
      pass: 0,
      fog: 0,
      revealed: 0,
      before: count(g.s),
      zoom: 1,
      orbit: 0,
      tilt: 0,
    });
    g.emit("rangeMark", g.h);
    return true;
  }
  // The bird draws the coast but only reveals a cache when it has come
  // close enough. Lighting a fire, opening a chest or triggering a fight
  // always needs the rider to actually go there.
  function survey(g, a) {
    const r = g.s.range;
    const i = floor(a.x / 10 + 12),
      j = floor(a.z / 10 + 10);
    for (let y = max(0, j - 1); y <= min(19, j + 1); y++)
      for (let x = max(0, i - 1); x <= min(23, i + 1); x++) r.mist[y * 24 + x] = 1;
    for (const p of R.sites)
      if (!r.seen[p.id] && R.gap(a, p) <= p.r + (p.kind === "cache" ? 5.8 : 12)) {
        O.reveal(g, p);
        a.revealed++;
      }
  }
  function step(g, dt) {
    const a = g.range?.scout;
    if (!a || !Number.isFinite(dt) || dt <= 0) return;
    A.fly(a, a.input, dt);
    a.pass = max(0, a.pass - dt);
    a.fog -= dt;
    if (a.fog <= 0) {
      a.fog = 0.16;
      survey(g, a);
    }
    const s = g.s;
    for (const p of A.spots) {
      const i = p.id;
      if (has(s, i) || !A.touch(a, p)) continue;
      if (!s.kites.mask) s.kites.display = i;
      s.kites.mask |= 1 << i;
      const cloth = pair(s, i) ? max(0, min(2, P.capacity - s.pennants.cloth)) : 0;
      s.pennants.cloth += cloth;
      a.pass = 3.4;
      a.report = { id: i, cloth };
      if (a.track === i) a.track = closest(g, a)?.id ?? -1;
      g.emit("kiteCatch", a.report);
    }
  }
  function follow(g, id) {
    const a = g?.range?.scout;
    if (!a || !known(id)) return false;
    if (!A.go(a, A.spots[id])) return false;
    a.track = id;
    return true;
  }
  // Return a ground order, not an aerial coordinate. Picking a landmark
  // sends the rider to its door. Choosing open water plans a two-leg trip.
  function below(g, p) {
    if (
      !p ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.z) ||
      abs(p.x) > R.bounds.x + 1 ||
      abs(p.z) > R.bounds.z + 1
    )
      return null;
    const marker = R.sites.find((q) => O.charted(g.s, q) && R.gap(q, p) <= q.r + 2.24);
    if (marker) return { name: marker.name, target: { type: "site", id: marker.id } };
    const shelter = O.C.spot(g.s.range.tent);
    if (shelter && R.gap(p, shelter) < 3.25)
      return { name: shelter.name, target: { type: "tent", id: O.C.id } };
    if (!R.bridge(p.x, p.z) && R.water(p.x, p.z) < -0.1) {
      const q = E.nearest(g, p);
      if (q && R.gap(p, q) < 4) return { name: q.name, water: q };
      const water = E.S.fit(p, 4);
      if (water) return { name: "自选水面", water };
    }
    const target = O.B.fit(p, 6);
    return target ? { name: "自选路标", target } : null;
  }
  function recall(g, go = false) {
    const r = g?.range,
      a = r?.scout;
    if (!a) return null;
    const order = go ? below(g, a) : null;
    r.scout = null;
    r.survey = 0;
    r.inv = max(r.inv, 1.45);
    const result = { found: count(g.s) - a.before, revealed: a.revealed, mode: "home", name: "" };
    if (!go) return result;
    if (order?.water) {
      const berth = E.landing(g);
      if (berth && E.approach(g, berth, order.water))
        return { ...result, name: order.name, mode: r.skiff ? "boat" : "bank" };
    } else if (order?.target) {
      r.pin = order.target;
      const ok = O.travel(g, order.target);
      return { ...result, name: order.name, mode: ok ? "road" : "pin" };
    }
    result.mode = "miss";
    return result;
  }
  return {
    A,
    initial,
    valid,
    has,
    count,
    display,
    possible,
    closest,
    pair,
    launch,
    step,
    follow,
    below,
    recall,
  };
})();
if (typeof module !== "undefined") module.exports = FrostKites;
