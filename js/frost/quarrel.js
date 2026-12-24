"use strict";
// Bolts have one time of flight and one swept path for all defensive
// emplacements, the test stand, hit reactions and the render trail.
const FrostQuarrel = (() => {
  const W = typeof module !== "undefined" ? require("./windlass") : FrostWindlass;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { abs, sin, cos, sqrt, max, min, hypot, atan2 } = Math;
  const clamp = (x) => max(0, min(1, x)),
    mix = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  function frame(s, live, dt) {
    const old = s.motion;
    s.motion = new Map();
    for (const e of live) {
      if (e.hp <= 0) continue;
      const last = old?.get(e),
        x = last?.x ?? e.x,
        z = last?.z ?? e.z;
      const d = max(0.00001, last?.dt ?? dt);
      const vx = (e.x - x) / d,
        vz = (e.z - z) / d;
      const scale = min(1, 5.5 / (hypot(vx, vz) || 1));
      s.motion.set(e, { x: e.x, z: e.z, bx: x, bz: z, dt, vx: vx * scale, vz: vz * scale });
    }
  }
  function solution(g, gate, target, setback) {
    const m = g.siege.motion?.get(target);
    const [, , , top] = P.profile(g, target);
    const load = gate.ammo ?? 0;
    const mark = { x: target.x, z: target.z, y: top * (load === 1 ? 0.752 : load === 2 ? 0.483 : 0.627) };
    // Guided bolts pursue after leaving the tiller. Both solid heads
    // must take the lead before the latch drops.
    return W.aim(gate.x, gate.z + setback, mark, load, load ? m?.vx : 0, load ? m?.vz : 0);
  }
  function count(s, owner, key, n = 1) {
    s.salvo[key] += n;
    if (owner?.fire) owner.fire[key] += n;
  }
  function loose(s, owner, target, n, q, reach) {
    const style = W.heads[q.load];
    const life = min(
      q.land,
      W.when(reach - q.start.reach, q.speed, q.pitch),
      q.load ? Infinity : q.duration + 0.102,
    );
    const p = {
      kind: 0,
      load: q.load,
      owner,
      target,
      n,
      sx: q.sx,
      sy: q.start.y,
      sz: q.sz,
      tx: q.tx,
      tz: q.tz,
      end: q.end,
      ...q.start,
      vx: q.ax,
      vy: q.ay,
      vz: q.az,
      life,
      left: life,
      bolt: { aim: q, age: 0, r: style.r, seen: new Set(), trail: [{ ...q.start, t: 0 }], hits: 0 },
    };
    count(s, owner, "shots");
    return p;
  }
  function path(p, time, tx = p.tx, tz = p.tz) {
    const q = p.bolt.aim,
      h = W.at(q, time);
    if (q.load) return h;
    const clear = q.release;
    const steer = smooth((time - clear) / max(0.01, q.duration - clear));
    h.x += (tx - q.tx) * steer;
    h.z += (tz - q.tz) * steer;
    return h;
  }
  function trail(p, t) {
    const history = p.bolt.trail;
    let k = history.length - 1;
    while (k > 0 && history[k - 1].t > t) k--;
    if (!k) return history[0];
    const a = history[k - 1],
      b = history[k],
      u = clamp((t - a.t) / (b.t - a.t || 1));
    return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) };
  }
  // Continuous entry of a moving point into the moving shell. Normalize
  // radii separately, so an arrow can travel over a low crab and still
  // meet the raised round carapace of a much larger animal behind it.
  function entry(a, b, m, from, to, r, y, tall) {
    const x = (a.x - mix(m.bx, m.x, from)) / r;
    const z = (a.z - mix(m.bz, m.z, from)) / r;
    const dx = (b.x - mix(m.bx, m.x, to)) / r - x;
    const dz = (b.z - mix(m.bz, m.z, to)) / r - z;
    const h = (a.y - y) / tall,
      dy = (b.y - a.y) / tall;
    const c = x * x + h * h + z * z - 1;
    if (c < 0) return 0;
    const v = dx * dx + dy * dy + dz * dz,
      d = x * dx + h * dy + z * dz;
    const root = d * d - v * c;
    if (d >= 0 || v === 0 || root < 0) return Infinity;
    const value = (-d - sqrt(root)) / v;
    return value > 1 ? Infinity : max(0, value);
  }
  function fasten(g, e, p, impact, dx, dz) {
    const boss = e.kind === 2,
      tier = p.owner.tier || 1;
    const len = hypot(dx, dz) || 1,
      ux = dx / len,
      uz = dz / len;
    const back = boss ? 0.86 : 0.428;
    const x = e.x - back * ux,
      z = e.z - back * uz;
    const width = boss ? 3.071 : e.kind === 1 ? 1.488 : 1.812;
    const posts = [-width, width].map((d) => ({ x: x + d * uz, z: z - d * ux }));
    const life = (boss ? 0.84 : 1.756) + 0.128 * (tier - 1);
    if (e.hobbled) cut(g, e, "swap");
    const line = {
      posts,
      spot: impact.spot,
      impact,
      bx: e.x,
      bz: e.z,
      dx: ux,
      dz: uz,
      life,
      age: 0,
      tension: 0,
      pull: 0,
      load: p.load,
      owner: p.owner,
    };
    e.hobbled = line;
    count(g.siege, p.owner, "ties");
    g.emit("moorCarapace", { line, e });
  }
  function cut(g, e, reason) {
    const line = e.hobbled;
    if (!line) return;
    e.hobbled = null;
    count(g.siege, line.owner, "parted");
    g.emit("cutMooring", { line, e, reason });
  }
  function restraint(g, e, dt) {
    const l = e.hobbled;
    if (!l) return 1;
    const dx = e.x - l.bx,
      dz = e.z - l.bz;
    l.pull = hypot(dx, dz);
    if (e.hp <= 0 || l.pull > 1.37) {
      cut(g, e, e.hp <= 0 ? "fall" : "overload");
      return 1;
    }
    const elapsed = min(dt, l.life - l.age);
    l.age += elapsed;
    const set = smooth(l.age / 0.087);
    l.tension = set * min(1, 0.47 + max(0, -dx * l.dx - dz * l.dz) * 1.4 + 0.453 * l.pull);
    const loss = l.tension * (e.kind === 2 ? 0.458 : 0.83);
    count(g.siege, l.owner, "held", elapsed);
    if (l.age >= l.life - 1e-9) cut(g, e, "strain");
    return 1 - (loss * elapsed) / max(dt, 1e-9);
  }
  function settle(g, p, e, spot, dir) {
    const q = p.bolt,
      rule = W.heads[p.load];
    const hits = q.hits,
      pass = hits + 1 < rule.hits;
    q.seen.add(e);
    q.hits++;
    count(g.siege, p.owner, "strikes");
    if (q.hits === 2) count(g.siege, p.owner, "multi");
    if (hits) count(g.siege, p.owner, "through");
    const before = e.hp,
      amount = p.n * rule.weight * (e.kind === 2 ? rule.leader : 1) * 0.8 ** hits;
    const push = p.load === 2 ? 0.46 : p.load === 1 ? 0.564 : 0.48;
    const yaw = atan2(dir.x, dir.z);
    const slope = -dir.y / (hypot(dir.x, dir.z) || 1);
    const approach = {
      yaw,
      bearing: atan2(e.x - spot.x, e.z - spot.z),
      height: spot.y,
      slope,
      twist: 0,
      quarrel: spot,
    };
    g.hit(e, amount, "boltGate", { x: p.sx, z: p.sz, entry: approach }, push);
    const paid = max(0, before - max(0, e.hp));
    g.siege.damage += paid;
    count(g.siege, p.owner, "damage", paid);
    const effect = {
      ...spot,
      spot,
      kind: 0,
      owner: p.owner,
      load: p.load,
      e,
      n: paid,
      pass,
      dir,
      order: q.hits,
      angle: yaw,
      spin: roll(p, spot.time),
    };
    if (p.load === 2 && e.hp > 0 && paid > 0) fasten(g, e, p, effect, dir.x, dir.z);
    g.emit("quarrelStrike", effect);
    if (pass && !g.result) return true;
    p.impact = effect;
    return false;
  }
  function advance(g, p, dt) {
    if (!(dt > 0)) return true;
    const q = p.bolt,
      start = q.age,
      stop = min(p.life, start + dt);
    const follow = p.load === 0 && p.target.hp > 0;
    const tx = follow ? p.target.x : p.tx,
      tz = follow ? p.target.z : p.tz;
    // Keep a bounded sample history for the curved wake. Steer using the
    // displacement within this tick, never by moving an old trail point.
    const count = max(1, Math.ceil((stop - start) * 144));
    let a = { x: p.x, y: p.y, z: p.z };
    const candidates = [];
    for (const e of g.enemies)
      if (e.hp > 0 && !q.seen.has(e)) {
        const [r, , , top] = P.profile(g, e);
        candidates.push({
          e,
          m: g.siege.motion?.get(e) ?? { bx: e.x, bz: e.z, x: e.x, z: e.z },
          r: r + q.r,
          cy: top * 0.513,
          ry: top * 0.493 + q.r,
        });
      }
    for (let k = 1; k <= count; k++) {
      const lo = q.age,
        to = mix(start, stop, k / count),
        u = (to - start) / dt;
      const b = path(p, to, mix(p.tx, tx, u), mix(p.tz, tz, u));
      const dir = { x: (b.x - a.x) / (to - lo), y: (b.y - a.y) / (to - lo), z: (b.z - a.z) / (to - lo) };
      const hits = [];
      for (const { e, m, r, cy, ry } of candidates) {
        if (e.hp <= 0 || q.seen.has(e)) continue;
        const v = entry(a, b, m, (lo - start) / dt, u, r, cy, ry);
        if (v <= 1) hits.push({ e, v });
      }
      hits.sort((a, b) => a.v - b.v || a.e.x - b.e.x || a.e.z - b.e.z);
      for (const { e, v } of hits) {
        const spot = { x: mix(a.x, b.x, v), y: mix(a.y, b.y, v), z: mix(a.z, b.z, v), time: mix(lo, to, v) };
        if (!settle(g, p, e, spot, dir)) {
          Object.assign(p, spot);
          p.tx = tx;
          p.tz = tz;
          p.left = 0;
          q.age = spot.time;
          g.emit("landGate", p);
          return false;
        }
      }
      q.trail.push({ ...b, t: to });
      if (q.trail.length > 64) q.trail.shift();
      q.age = to;
      if (to > q.aim.release) {
        p.vx = lo < q.aim.release || q.aim.load ? q.aim.ax : dir.x;
        p.vy = q.aim.ay - W.gravity * (to - q.aim.release);
        p.vz = lo < q.aim.release || q.aim.load ? q.aim.az : dir.z;
      }
      a = b;
    }
    Object.assign(p, a);
    p.tx = tx;
    p.tz = tz;
    p.left = max(0, p.life - stop);
    if (p.left <= 1e-8) {
      g.emit("landGate", p);
      return false;
    }
    return true;
  }
  const roll = (p, time = p.bolt.age) => max(0, time - p.bolt.aim.release) * [6.45, 9.73, 0][p.load];
  return { frame, solution, loose, roll, count, trail, path, entry, advance, restraint, cut };
})();
if (typeof module !== "undefined") module.exports = FrostQuarrel;
