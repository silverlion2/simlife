"use strict";
// One freight contract belongs to the whole career. Sales at the six
// destinations have separate manifests; changing the road doesn't change
// the contents of boxes that have already been sealed.
const FrostPacktrain = (() => {
  const D = typeof module !== "undefined" ? require("./waypost") : FrostWaypost;
  const L = D.L;
  const path = () => (typeof module !== "undefined" ? require("./pack-path") : FrostPackPath);
  const pennants = () => (typeof module !== "undefined" ? require("./pennants") : FrostPennants);
  const { min, max, ceil, floor } = Math;
  const names = ["杉木", "炉铁", "雪岭符文", "海岬帆布", "港金", "粮商回礼"];
  const goods = [
    [12, 0, 0, 0, 0, 0],
    [0, 6, 0, 0, 0, 0],
    [0, 0, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 1],
    [0, 0, 0, 0, 18, 0],
    [5, 3, 0, 0, 0, 0],
  ];
  const labels = ["木材", "铁矿", "符文", "魂核", "金币", "帆布"];
  const effort = 24,
    room = 6;
  const rates = [3, 4, 6];
  const initial = () => ({ v: 1, slot: -1, back: false, work: 0, trips: 0, boxes: goods.map(() => 0) });
  const count = (p) => p.boxes.reduce((a, b) => a + b, 0);
  const ok = (x, limit) => Number.isSafeInteger(x) && x >= 0 && x <= limit;
  const direction = (s, slot = s.packtrain.slot, back = s.packtrain.back) => {
    if (!ok(slot, L.count - 1) || typeof back !== "boolean") return null;
    const road = L.list(s)[slot];
    if (!road) return null;
    const zone = D.region(road, back);
    return { slot, back, road, zone, rate: rates[road.tier], ready: D.merit(road) && D.has(s, zone) };
  };
  function valid(s) {
    const p = s?.packtrain;
    if (
      !p ||
      p.v !== 1 ||
      Object.keys(p).length !== 6 ||
      typeof p.back !== "boolean" ||
      !ok(p.work, effort - 1) ||
      !ok(p.trips, 1e9) ||
      !Array.isArray(p.boxes) ||
      p.boxes.length !== goods.length ||
      !p.boxes.every((n, i) => ok(n, room) && (!n || D.has(s, i)))
    )
      return false;
    const n = count(p);
    if (
      !ok(n, room) ||
      n > p.trips ||
      (n === room && p.work) ||
      ((p.trips || p.work) && !s.lanes.stamps) ||
      p.trips * effort + p.work > s.laps * rates[2]
    )
      return false;
    if (p.slot === -1) return !p.back;
    return !!direction(s)?.ready;
  }
  const allowed = (g) =>
    !!g &&
    !g.result &&
    (g.town ||
      (g.range &&
        !g.range.anger &&
        !g.range.rescue &&
        !g.range.spoor &&
        !g.range.scout &&
        !g.range.skiff &&
        !g.range.pitch));
  function order(g, slot, back, expected) {
    if (!allowed(g) || typeof back !== "boolean") return false;
    const s = g.s,
      p = s.packtrain;
    if (slot === p.slot && back === p.back) return false;
    if (slot === -1) {
      if (back) return false;
    } else {
      const q = direction(s, slot, back);
      if (!q?.ready || s.lanes.lines[slot] !== expected) return false;
    }
    p.slot = slot;
    p.back = back;
    return true;
  }
  // Only a material change of destination stops service. Dye and paving
  // changes preserve the contract and never earn a free round.
  function revise(s, slot, old) {
    const p = s.packtrain;
    if (!p || p.slot !== slot) return false;
    const q = direction(s);
    if (q?.ready && old && q.zone === D.region(old, p.back)) return false;
    p.slot = -1;
    p.back = false;
    return true;
  }
  // The normal company settlement is the only source of work. Interrupted
  // routes, day skips, scene time, forecasts and draws do not dispatch.
  function accrue(s, rounds) {
    const p = s.packtrain;
    if (!p || p.slot === -1 || s.paused || !ok(rounds, 1e9) || !rounds || count(p) >= room) return 0;
    const q = direction(s);
    if (!q?.ready) return 0;
    const free = room - count(p);
    const work = p.work + q.rate * rounds;
    const completed = min(free, floor(work / effort));
    p.work = completed === free ? 0 : work % effort;
    p.boxes[q.zone] += completed;
    p.trips += completed;
    return completed;
  }
  function manifest(s) {
    const p = s.packtrain,
      stock = [...s.stock, s.pennants.cloth];
    const amounts = stock.map(() => 0),
      take = goods.map(() => 0);
    let total = 0;
    for (let i = 0; i < goods.length; i++) {
      const row = goods[i];
      for (let j = 0; j < p.boxes[i]; j++) {
        if (
          row.some((n, k) => n && stock[k] + amounts[k] + n > (k === 5 ? pennants().capacity : 999999999))
        )
          break;
        for (let k = 0; k < row.length; k++) amounts[k] += row[k];
        take[i]++;
        total++;
      }
    }
    return { amounts, take, total, left: count(p) - total };
  }
  // The cloth store is much smaller than the other warehouses. A full store
  // must never trap a new character in a single trade for the rest of a run.
  // Take anything that fits first. The confirmation names only the remainder.
  function overflow(s) {
    const m = manifest(s);
    if (!m.left || m.total) return null;
    return s.packtrain.trips + "|" + s.packtrain.boxes.join(",");
  }
  function donate(g, receipt) {
    if (!allowed(g) || !receipt || receipt !== overflow(g.s)) return 0;
    const p = g.s.packtrain,
      n = count(p);
    p.boxes.fill(0);
    return n;
  }
  function collect(g) {
    if (!allowed(g)) return null;
    const { s } = g,
      m = manifest(s);
    if (!m.total) return null;
    for (let i = 0; i < m.take.length; i++) s.packtrain.boxes[i] -= m.take[i];
    g.gain(m.amounts.slice(0, 5));
    s.pennants.cloth += m.amounts[5];
    return m;
  }
  // A single drover represents traffic on the commissioned road. Its
  // gait follows world metres, not the length of an expedition round.
  // The game clock pauses in menus. A waiting mule holds the current pose.
  const clocks = new WeakMap();
  function clock(g, dt) {
    const r = g.range,
      s = g.s,
      p = s.packtrain;
    if (!p || p.slot < 0) {
      clocks.delete(r);
      return;
    }
    const line = s.lanes.lines[p.slot];
    let c = clocks.get(r);
    if (!c || c.line !== line || c.back !== p.back) {
      const q = direction(s);
      if (!q?.ready) return;
      c = { line, ...q, elapsed: 0 };
      clocks.set(r, c);
    }
    if (!s.paused && count(p) < room) c.elapsed += dt;
  }
  function pose(g) {
    const r = g.range,
      s = g.s,
      p = s.packtrain;
    if (!r || !p || p.slot < 0) return null;
    clock(g, 0);
    const c = clocks.get(r);
    if (!c) return null;
    const hold = s.paused || count(p) >= room;
    const a = path().pose(c.road, c.back, c.elapsed, hold && !c.elapsed);
    if (!a) return null;
    return {
      ...a,
      speed: hold ? 0 : a.speed,
      turn: hold ? 0 : a.turn,
      waiting: hold || a.waiting,
      time: r.time,
      tier: c.road.tier,
      dye: c.road.dye,
      zone: c.zone,
    };
  }
  const remaining = (p, q) => ceil((effort - p.work) / q.rate);
  return {
    names,
    goods,
    labels,
    rates,
    effort,
    room,
    initial,
    count,
    valid,
    direction,
    allowed,
    order,
    revise,
    accrue,
    manifest,
    collect,
    overflow,
    donate,
    clock,
    pose,
    remaining,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPacktrain;
