"use strict";
// The city pays for actual work in progress. A revision settles the single
// difference, including reusable material from a shorter or retired road.
// Travellers carry light from one surveyed stake to the next. A route may
// cross itself or arrive back at its start without skipping any bends.
const FrostWaypost = (() => {
  const L = typeof module !== "undefined" ? require("./lanes") : FrostLanes;
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const B = typeof module !== "undefined" ? require("./bridle") : FrostBridle;
  const C = typeof module !== "undefined" ? require("./camping") : FrostCamping;
  const { min, max, ceil } = Math;
  const validIndex = (i) => Number.isInteger(i) && i >= 0 && i < L.count;
  const levels = ["踏土小径", "铺石驿道", "风灯大道"];
  const seals = ["林鹿", "赤炉", "雪羽", "帆影", "港灯", "麦穗"];
  const gifts = [
    [10, 0, 0, 0, 6],
    [0, 6, 0, 0, 6],
    [0, 0, 2, 0, 8],
    [0, 0, 1, 0, 18],
    [5, 3, 0, 0, 12],
    [7, 0, 0, 0, 13],
  ];
  const has = (s, n) => validIndex(n) && !!(s.lanes.stamps & (1 << n));
  const count = (s) => seals.filter((_, i) => has(s, i)).length;
  const goal = (road, back) => road.nodes[back ? 0 : road.nodes.length - 1];
  const region = (road, back) => {
    const p = goal(road, back);
    return R.biome(p.x, p.z);
  };
  const minimum = 30;
  const merit = (road) => !!road && road.length >= minimum;
  function price(road) {
    if (!road || road.tier === 0) return [0, 0, 0, 0, 0];
    const scale = ceil(road.length / 50);
    return (road.tier === 1 ? [3, 1, 0, 0, 0] : [4, 2, 0, 0, 4]).map((n) => n * scale);
  }
  function quote(s, slot, next) {
    if (!validIndex(slot) || !s?.lanes) return null;
    const prior = s.lanes.lines[slot];
    const lines = s.lanes.lines.slice();
    lines[slot] = next;
    const test = { range: s.range, lanes: { v: 1, lines, stamps: s.lanes.stamps } };
    if (!L.valid(test)) return null;
    const road = L.list(test)[slot],
      old = L.list(s)[slot];
    if (
      road === old ||
      (road &&
        old &&
        road.tier === old.tier &&
        road.dye === old.dye &&
        road.nodes.length === old.nodes.length &&
        road.nodes.every((p, i) => R.gap(p, old.nodes[i]) === 0))
    )
      return null;
    const credit = price(old),
      cost = price(road).map((x, i) => x - credit[i]);
    const missing = cost.map((x, i) => max(0, x - s.stock[i]));
    return { road, prior, cost, missing, afford: !missing.some(Boolean) };
  }
  // Recompute the quotation at acceptance. No stale button can spend new
  // resources or refund a road that the player already replaced.
  function change(g, slot, next, expected) {
    if (!C.safe(g)) return false;
    const { s } = g,
      q = quote(s, slot, next);
    if (!q || expected !== q.prior || !q.afford) return false;
    const old = s.packtrain?.slot === slot ? L.list(s)[slot] : null;
    const updated = q.road && {
      nodes: q.road.nodes.map((p) => R.point(p.x, p.z)),
      dye: q.road.dye,
      tier: q.road.tier,
    };
    if (!g.spend(q.cost.map((x) => max(0, x)))) return false;
    g.gain(q.cost.map((x) => max(0, -x)));
    const lines = s.lanes.lines.slice();
    lines[slot] = updated;
    s.lanes.lines = lines;
    if (g.range.relay?.slot === slot) g.direction(0, 0, true);
    const stopped = !!old && (typeof module !== "undefined" ? require("./packtrain") : FrostPacktrain).revise(s, slot, old);
    g.emit("roadLaid", { slot, updated, stopped });
    return true;
  }
  // Terrain effects don't stack, even where several roads overlap.
  function level(s, p) {
    let n = -1;
    if (!s.lanes) return n;
    for (const route of L.list(s)) {
      if (route && route.tier > n && L.near(route, p) <= 1.45) n = route.tier;
      if (n === 2) break;
    }
    return n;
  }
  const stride = (s, p) => 1 + (level(s, p) + 1) * 0.06;
  const gallop = (s, p) => [0, 13.2, 14.25, 15.3][level(s, p) + 1];
  const protectedByLamps = (g) => !!g.range && !g.range.anger && !g.range.spoor && level(g.s, g.h) === 2;
  function open(g, slot, back = false) {
    if (!C.safe(g) || !validIndex(slot) || typeof back !== "boolean") return false;
    const road = L.list(g.s)[slot];
    if (!road) return false;
    const first = goal(road, !back);
    const approach = B.path(g.h, first);
    if (!approach.length) return false;
    g.direction(0, 0, true);
    const r = g.range;
    g.sight = null;
    r.pin = r.berth = r.course = null;
    r.relay = { slot, back, road, passed: 0, stuck: 0, last: R.point(g.h.x, g.h.z), tries: 0 };
    r.path = approach;
    target(g);
    return true;
  }
  function target(g) {
    const r = g.range,
      { road, back, slot, passed } = r.relay;
    const n = back ? road.nodes.length - 1 - passed : passed;
    const last = road.nodes[n];
    r.active = { x: last.x, z: last.z, type: "lane", id: slot, name: "第 " + (n + 1) + " 盏灯" };
    g.target = r.path.shift();
    r.goal = last;
    r.relay.tries = 0;
    g.emit("mark", last);
  }
  function finish(g, t) {
    const s = g.s,
      r = g.range,
      zone = region(t.road, t.back),
      newSeal = merit(t.road) && !has(s, zone);
    const receipt = { slot: t.slot, zone, newSeal, pay: [0, 0, 0, 0, 0] };
    const end = r.active;
    g.direction(0, 0, true);
    r.arrival = end;
    if (newSeal) {
      s.lanes.stamps |= 1 << zone;
      const before = s.stock.slice();
      g.gain(gifts[zone]);
      receipt.pay = s.stock.map((x, i) => x - before[i]);
    }
    r.banner = 4.3;
    r.name = newSeal
      ? "收下「" + seals[zone] + "」路印　" + count(s) + " / 6"
      : "抵达 · " + R.regions[zone];
    g.emit("laneArrival", receipt);
  }
  function step(g, dt) {
    const r = g.range,
      t = r?.relay;
    if (!t || g.result || r.rescue) return;
    const { back, road } = t;
    if (road !== L.list(g.s)[t.slot] || r.skiff || r.scout || !r.active) {
      g.direction(0, 0, true);
      return;
    }
    if (R.gap(g.h, r.goal) < 0.1 && !r.path.length) {
      t.passed++;
      if (t.passed === road.nodes.length) return finish(g, t);
      const n = back ? road.nodes.length - 1 - t.passed : t.passed;
      const a = road.stops[n + (back ? 1 : -1)],
        b = road.stops[n];
      r.path = back ? road.points.slice(b, a).reverse() : road.points.slice(a + 1, b + 1);
      t.stuck = 0;
      target(g);
      g.emit("laneLight", { slot: t.slot, passed: t.passed, p: g.h });
      return;
    }
    // A hit or a dodge can knock a traveller off the centre line. Recover
    // the next unvisited light with the usual walking solver, never warp.
    if (R.gap(t.last, g.h) > 0.09) {
      t.last = R.point(g.h.x, g.h.z);
      t.stuck = 0;
    } else t.stuck += dt;
    if ((!g.target || t.stuck > 1.3) && !g.lock) {
      const path = B.path(g.h, r.goal);
      if (!path.length || ++t.tries > 5) {
        g.direction(0, 0, true);
        g.say("行程中断。可在驿道图上重新出发。");
        return;
      }
      t.stuck = 0;
      r.path = path;
      g.target = r.path.shift();
    }
  }
  return {
    L,
    levels,
    seals,
    gifts,
    minimum,
    has,
    count,
    goal,
    region,
    merit,
    price,
    quote,
    change,
    level,
    stride,
    gallop,
    protectedByLamps,
    open,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostWaypost;
