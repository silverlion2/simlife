"use strict";
// A walking plan belongs to the current visit to the Reach. The plan owns
// only its first walking order. A manual walk, skiff or relay can always
// replace that order without being restarted or stopped by the plan.
const FrostFootPlan = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const limit = 6;
  const kinds = ["site", "camp", "legend", "tent", "npc"];
  function quality(s, x, z) {
    const i = Math.min(23, Math.max(0, Math.floor(x / 10 + 12)));
    const j = Math.min(19, Math.max(0, Math.floor(z / 10 + 10)));
    return s.range.mist[i + 24 * j];
  }
  function marked(g, c) {
    return !!c && !!(g.s.range.wins[c.id] || quality(g.s, c.x, c.z));
  }
  function same(a, b) {
    if (!a || !b) return false;
    if (a.type || b.type) return a.type === b.type && a.id === b.id;
    if (a.trace != null || b.trace != null) return a.trace === b.trace;
    return R.gap(a, b) < 0.55;
  }
  const running = (g) => !!g.range?.active && g.range.active === g.range.trip?.stops[0];
  const walking = (g) => !!g.range && !g.range.scout && !g.range.skiff && !g.range.rescue && !g.result;
  function pause(g) {
    if (!running(g)) return false;
    g.direction(0, 0, true);
    return true;
  }
  function danger(g) {
    if (pause(g)) g.say("遇敌，行程暂停。脱身后按 M 继续。");
  }
  function clear(g) {
    if (!g.range?.trip) return false;
    pause(g);
    g.range.trip = null;
    return true;
  }
  function remove(g, index) {
    const trip = g.range?.trip;
    if (!Number.isInteger(index) || !trip?.stops[index]) return false;
    if (trip.stops.length === 1) return clear(g);
    if (!index) pause(g);
    trip.stops.splice(index, 1);
    return true;
  }
  function halt(g, index) {
    const stops = g.range?.trip?.stops;
    const v = Number.isInteger(index) && stops?.[index];
    if (!v || v.trace != null || index === stops.length - 1) return false;
    v.halt = !v.halt;
    return true;
  }
  function switchRoad(g) {
    const trip = g.range?.trip;
    if (!trip) return false;
    // The preview must not promise a different road while an old walking
    // order is still in charge. Wait for a fresh explicit departure.
    pause(g);
    trip.quiet = !trip.quiet;
    for (const v of trip.stops) v.quiet = trip.quiet;
    return true;
  }

  function create({ to, trail, route, travel }) {
    // Accept references, never cached live actor objects. Unknown journal
    // entries always resolve to their search circle, even with a stale pin.
    function copy(g, v) {
      if (!v) return null;
      if (v.trace != null) return !v.type ? trail(g, v.trace) : null;
      if (!v.type) {
        const p = to(g, v);
        return p && { x: p.x, z: p.z };
      }
      if (!kinds.includes(v.type) || !Number.isInteger(v.id)) return null;
      if (v.type === "camp" && !marked(g, R.camps[v.id])) return null;
      return { type: v.type, id: v.id };
    }
    function append(g, v) {
      if (!walking(g)) return false;
      const r = g.range,
        trip = r.trip || { stops: [], quiet: true, passed: 0, started: false };
      if (trip.stops.length >= limit) return false;
      const mark = copy(g, v);
      if (!mark || same(trip.stops.at(-1), mark) || !to(g, mark)) return false;
      trip.stops.push({ ...mark, quiet: trip.quiet, halt: mark.trace != null });
      r.trip = trip;
      return true;
    }
    function preview(g) {
      const trip = g.range?.trip;
      if (!trip || !walking(g)) return null;
      let from = g.h,
        length = 0;
      const legs = [];
      for (const v of trip.stops) {
        const end = to(g, v);
        const live = v === g.range.active && g.target;
        const way =
          !from || !end ? [] : live ? [g.target, ...g.range.path] : route(g, v, end, false, from).way;
        const path = way.length ? [from, ...way] : [];
        const distance = way.reduce((sum, p, i) => sum + R.gap(path[i], p), 0);
        // Round cumulative distance once at each stop so the displayed
        // segments always add up to the total shown in the atlas.
        const meters = Math.ceil(length + distance) - Math.ceil(length);
        legs.push({ v, path, distance, meters, end });
        length += distance;
        from = end;
      }
      // Never draw a straight shortcut or offer a partially valid order.
      return { length, legs, blocked: legs.findIndex((l) => !l.path.length) };
    }
    function proceed(g) {
      if (!walking(g) || !g.range.trip || running(g) || g.range.anger || g.range.spoor) return false;
      const trip = g.range.trip;
      if (preview(g)?.blocked !== -1 || !travel(g, trip.stops[0])) return false;
      // Replace only a previous walk's temporary compass cue. An
      // independently pinned destination belongs to the player.
      if (g.range.pin === g.range.routePin) g.range.pin = g.range.routePin = null;
      trip.started = true;
      return true;
    }
    // This is the only automatic handoff. Re-resolve moving merchants and
    // re-plan from the actual stopping point, not the estimated door.
    function arrived(g, v) {
      const r = g.range,
        trip = r.trip;
      if (!trip || trip.stops[0] !== v) return;
      trip.stops.shift();
      trip.passed++;
      // Walking the last metres by hand clears arrival. Keep an unfinished
      // search circle visible through that handoff and let reveal refine it.
      if (v.trace != null && !r.pin) r.pin = r.routePin = r.arrival;
      if (!trip.stops.length) {
        r.trip = null;
        g.say("行程结束 · 抵达第 " + trip.passed + " 站");
      } else if (v.halt || r.anger || r.spoor) {
        g.say("第 " + trip.passed + " 站停留 · 按 M 继续行程");
      } else if (!travel(g, trip.stops[0])) {
        g.say("下一站暂时走不通，按 M 调整行程。");
      }
    }
    function reveal(g, id) {
      const trip = g.range?.trip;
      if (!trip) return;
      // Finding a clue on another leg turns that future visit into a
      // normal stop. Finding it on this leg ends the search immediately.
      trip.stops = trip.stops.map((v) =>
        v.trace === id ? { type: "site", id, quiet: trip.quiet, halt: true } : v
      );
    }
    return {
      limit,
      quality,
      marked,
      same,
      running,
      pause,
      danger,
      clear,
      remove,
      halt,
      switchRoad,
      append,
      preview,
      proceed,
      arrived,
      reveal,
    };
  }
  return { create };
})();
if (typeof module !== "undefined") module.exports = FrostFootPlan;
