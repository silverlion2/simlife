"use strict";
// Snapshot only paid posts for this encounter. The permanent shift order
// and next night's dinner remain properties of the town. The tower bolts
// use the guardhouse's release, gravity and sub-stepped contact routines.
const FrostRaidWatch = (() => {
  const D = typeof module !== "undefined" ? require("./raid-road") : FrostRaidRoad;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const G = typeof module !== "undefined" ? require("./gatewatch") : FrostGatewatch;
  const F = typeof module !== "undefined" ? require("./quarrel") : FrostQuarrel;
  const { min, max, round, hypot } = Math;
  const bow = G.roles[0];
  // Keep range measured from the tower. The archer steps to the
  // firing slit facing the target. The first 916 mm are the stock.
  function shoulder(u, e) {
    const d = D.distance(u, e);
    const s = d > 1e-5 ? 1.432 / d : 0;
    return { x: u.x + (e.x - u.x) * s, y: u.y, z: u.z + (e.z - u.z) * s };
  }
  function covers(map, u, e) {
    if (D.distance(u, e) > bow.reach) return false;
    const tip = { x: e.x, y: e.kind === 2 ? 1.42 : 1.08, z: e.z };
    return !D.obstacle(map, shoulder(u, e), tip, 0.028, u.i);
  }
  function coverage(r) {
    const mark = new Set();
    if (r.stations.length)
      for (const i of r.map.reachable) {
        if (i === B.size) continue;
        const p = D.point(i);
        if (r.stations.some((u) => covers(r.map, u, p))) mark.add(i);
      }
    const pier = [];
    for (let j = 1; j <= 4; j++)
      if (r.stations.some((u) => covers(r.map, u, { x: 0, z: -j * B.cell }))) pier.push(j);
    return { mark, pier, lanes: r.route.filter((i) => mark.has(i)).length };
  }
  function muster(s, net, route, map, priority = /** @type {number[]} */ ([])) {
    const guards = G.count(s);
    const crew = /** @type {number[][]} */ ([[], [], []]);
    for (const id of s.bastion.muster.order.slice(0, guards)) crew[G.post(s, id, guards).role].push(id);
    const hand = crew.map((group) => group.length);
    const sites = (net.fort?.parts || []).filter(
      (t) => t.k === B.curtain.tower && net.fort.source[t.at] >= 0
    );
    const tiles = route.map(D.point);
    const positions = sites
      .map((t) => {
        const p = D.point(t.at);
        // A nearer street wins a tie. Each man can work one tower.
        const distance = min(...tiles.map((q, j) => D.distance(p, q) + (route.length - 1 - j) * 0.13));
        const u = {
          ...p,
          i: t.at,
          y: 7.691,
          ax: p.x,
          az: p.z + 1.432,
          last: -10,
          distance,
          role: 0,
          draw: 0,
          cool: 0,
          target: null,
          power: 0,
          pitch: 0,
          yaw: 0,
        };
        return { ...u, lanes: tiles.filter((q) => covers(map, u, q)).length };
      })
      .sort((a, b) => b.lanes - a.lanes || a.distance - b.distance || a.i - b.i);
    // Names from the commander's muster take the requested towers first.
    // Day changes or road edits cannot create a post on a missing tower.
    const candidates = new Map(positions.map((p) => [p.i, p]));
    const order = Array.from(new Set(priority))
      .filter((i) => candidates.has(i))
      .slice(0, hand[0]);
    const ranked = [
      ...order.map((i) => candidates.get(i)),
      ...positions.filter((p) => !order.includes(p.i)),
    ];
    const stations = ranked.slice(0, hand[0]).map((u, i) => ({ ...u, id: crew[0][i] }));
    return { guards, towers: sites.length, hand, crew, stations, positions, order };
  }
  function priority(r, i) {
    if (!r?.stations.length || !r.positions.some((p) => p.i === i)) return null;
    if (r.order.includes(i)) return r.order.filter((j) => j !== i);
    return [i, ...r.order].slice(0, r.stations.length);
  }
  function make(r, pin) {
    const watch = {
      shots: 0,
      hits: 0,
      damage: 0,
      saved: 0,
      blocks: 0,
      shields: Array(r.hand[2]).fill(0),
      motion: new Map(),
      flights: /** @type {any[]} */ ([]),
      blocked(p, a, b, fraction) {
        const q = D.obstacle(r.map, a, b, 0.028, p.u.i);
        if (!q) return false;
        return q.at <= hypot(b.x - a.x, b.z - a.z) * fraction;
      },
      hit(g, p, e, pos) {
        const before = e.hp;
        // Elevation has already been tested against every rooftop. Use
        // the contact on the target as the origin of the local impulse.
        const d = hypot(p.vx, p.vz) || 1;
        const from = { x: e.x - (p.vx * 0.162) / d, z: e.z - (p.vz * 0.162) / d };
        pin(g, e, p.u.power * (e.kind === 1 ? 1.31 : 1), from);
        const dealt = before - max(0, e.hp);
        if (dealt <= 0) return;
        watch.hits++;
        watch.damage += dealt;
        g.emit("raidPin", { ...pos, n: dealt, e, angle: p.u.yaw });
      },
    };
    for (const [j, u] of r.stations.entries()) {
      u.power = round(bow.power * [1, 1.89, 3.85][r.level]);
      u.cool = 0.322 + j * 0.318;
    }
    return watch;
  }
  function shield(g, damage) {
    const r = g.raid,
      q = r.watch;
    if (!q || damage < 2) return damage;
    const i = q.shields.findIndex((t) => t <= g.time);
    if (i < 0) return damage;
    const cost = max(1, round(damage * (1 - G.roles[2].power / 100)));
    const saved = min(damage, r.door.hp) - min(cost, r.door.hp);
    if (saved > 0) {
      q.shields[i] = g.time + G.roles[2].period;
      q.blocks++;
      q.saved += saved;
      g.emit("raidBrace", { ...r.door, saved });
    }
    return cost;
  }
  function select(g, u) {
    const r = g.raid,
      m = r.map;
    let best = null,
      score = Infinity;
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const value = D.distance(e, r.door) - (e.kind === 2 ? 2 : e.kind === 1 ? 1.5 : 0);
      if (value >= score) continue;
      // Choose a clear release where possible. A house can still clip a
      // deflected target after commitment. The shot will not steer.
      if (!covers(m, u, e)) continue;
      score = value;
      best = e;
    }
    return best;
  }
  function step(g, dt) {
    const r = g.raid,
      q = r.watch;
    if (!r.stations.length || g.result) return;
    F.frame(q, g.enemies, dt);
    for (let i = q.flights.length - 1; i >= 0; i--) {
      const p = q.flights[i];
      if (!G.travel(g, p, dt, q)) q.flights.splice(i, 1);
    }
    for (const u of r.stations) {
      if ((u.cool = max(0, u.cool - dt)) > 0 || g.intro > 0) continue;
      const e = select(g, u);
      if (!e || e !== u.target) {
        u.target = e;
        u.draw = 0;
      }
      if (!e) continue;
      const aim = { ...u, ...shoulder(u, e) };
      u.draw += dt;
      const shot = G.towerBow(g, aim, e, q.motion, u.draw >= bow.wind);
      u.ax = aim.x;
      u.az = aim.z;
      u.pitch = aim.pitch;
      u.yaw = aim.yaw;
      if (!shot) continue;
      shot.u = u;
      u.last = g.time;
      u.draw = 0;
      u.cool = bow.period;
      q.flights.push(shot);
      q.shots++;
      g.emit("raidVolley", G.at(shot));
    }
  }
  function ray(p) {
    const a = G.at(p);
    const speed = hypot(p.vx, p.vz);
    return {
      ...a,
      speed,
      angle: Math.atan2(p.vx, p.vz),
      pitch: Math.atan2(G.gravity * p.age - p.vy, speed),
      age: p.age,
    };
  }
  return { muster, priority, covers, coverage, make, shield, select, step, ray, reach: bow.reach };
})();
if (typeof module !== "undefined") module.exports = FrostRaidWatch;
