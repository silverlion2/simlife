"use strict";
// One harbour light per formation or ray phase. No save handle, timer,
// random draw or extra input mode is required to collect it.
const FrostWayfire = (() => {
  const B = typeof module !== "undefined" ? require("./battleflag") : FrostBattleflag;
  const { max, min, sin, cos, hypot, atan2, abs, sqrt, ceil } = Math;
  const pickup = 1.18,
    socket = pickup,
    delivery = 2,
    arc = 1.04,
    reach = 7.32,
    boltReach = 11.25;
  const names = ["焰扇", "冰甲", "连雷"];
  const at = (p) => ({ x: p.x, z: p.z });
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const round = (g) => (g.gale ? g.gale.phase : g.wave - 1);
  const active = (g) => g.moot?.tour && B.ready(g);
  const epoch = (g) => (g.gale ? 3 : g.zone);
  const eps = 1e-8;

  // The short detour begins at the hero's actual position, including
  // after a camp. Prefer a spot clear of the streamer posts and enemies.
  // In a tide change favour the first dry lane instead of luring the
  // player across the wave for an optional point.
  function place(g, h, i) {
    const m = g.moot,
      school = m.standard,
      map = epoch(g);
    const tide = g.gale?.tide;
    const hand = (map + i + school + m.tour.leg) % 2 ? 1 : -1;
    let target = hypot(h.x, h.z) > 1.8 ? atan2(-h.x, -h.z) : Math.PI;
    const offset = hand * [0.63, 0.764, 0.681, 0.732][map];
    let d = 2.52;
    const range = school === 0 ? reach : school === 2 ? boltReach : Infinity;
    const foes = g.enemies.filter((e) => e.hp > 0);
    const nearest = foes.filter((e) => !e.shield).sort((p, q) => distance(h, p) - distance(h, q))[0];
    if (tide) {
      const across = tide.gap - (tide.dz * h.x - tide.dx * h.z);
      const dir = across > 0 ? 1 : -1;
      target = atan2(dir * tide.dz, -dir * tide.dx);
      d = min(3.204, max(2.52, abs(across) - 0.811));
    } else if (nearest) {
      // A formation can start behind a hero who chased a straggler to
      // the far wall. Try to put the nearest foe in range of a direct
      // cast, without turning the pickup into a trek across the field.
      d = min(3.204, max(d, distance(h, nearest) - range + 0.17));
    }
    // The very first input can be a throw directly at the preview.
    // Never let that new flag push the actual socket out of its way.
    const occupied = [m.stage?.a, m.stage?.b];
    let best = Infinity,
      selected;
    // At the very edge of the arena, turn slightly into the court so
    // the lamp still sits inside the gap, not on the broken rim.
    const turns = tide
      ? [0, 0.272, -0.272, 0.477, -0.477]
      : [offset, -offset, hand * 1.057, -hand * 1.057, 0, 1.57, -1.57, 3.142];
    if (!tide && nearest) turns.push(bearing(h, nearest) - target);
    for (const [j, angle] of turns.entries()) {
      const q = { x: h.x + d * sin(target + angle), z: h.z + d * cos(target + angle) };
      const radius = hypot(q.x, q.z);
      if (radius > 9.54) continue;
      let cost = 0.115 * j,
        closest = Infinity;
      for (const p of occupied) if (p) cost += 2.4 * max(0, 2.19 - distance(q, p));
      for (const e of foes) {
        const dist = distance(q, e);
        cost += 2.4 * max(0, (e.kind === 2 ? 2.34 : 1.645) - dist);
        if (!e.shield) closest = min(closest, dist);
      }
      if (!tide && closest > range) cost += 1.068 + min(0.27, (closest - range) * 0.31);
      if (tide) cost += 4 * max(0, abs(q.x * tide.dz - q.z * tide.dx - tide.gap) - 1.815);
      if (cost < best) {
        best = cost;
        selected = q;
      }
    }
    return selected || { x: h.x + d * sin(target), z: h.z + d * cos(target) };
  }
  function marker(g, h) {
    const i = round(g),
      tour = g.moot.tour,
      w = tour.wisp;
    if (w?.stage === i) return w;
    if (i < 0 || i > 2 || w?.stage > i || tour.lights >= 3) return null;
    return {
      ...place(g, h, i),
      stage: i,
      map: epoch(g),
      age: 0,
      take: null,
      lit: null,
      stake: null,
      expiry: 0,
    };
  }
  // A read-only first pose for the frame right after a new wave spawns.
  // Only tick installs the marker, so inspecting a paused scene is inert.
  const current = (g) => (active(g) ? marker(g, g.h) : null);

  // First contact within a sub-interval, not merely the closest point.
  // A single dash can cross both circles, in either order.
  function enter(a, b, p, r, from, to) {
    if (from > to + eps) return Infinity;
    const x = b.x - a.x,
      z = b.z - a.z,
      dx = a.x - p.x,
      dz = a.z - p.z;
    const m = dx + from * x,
      n = dz + from * z;
    if (m * m + n * n <= r * r + eps) return from;
    const speed = x * x + z * z;
    if (speed < eps) return Infinity;
    const dot = dx * x + dz * z;
    const disc = dot * dot - speed * (dx * dx + dz * dz - r * r);
    if (disc < -eps) return Infinity;
    const hit = (-dot - sqrt(max(0, disc))) / speed;
    return hit + eps >= from && hit <= to + eps ? max(from, min(to, hit)) : Infinity;
  }
  function emit(g, name, p) {
    g.emit("wayfire", { name, ...at(p), school: g.moot.standard });
  }
  function burn(g, w, p, time, hand) {
    const m = g.moot,
      f = m.field,
      tour = m.tour;
    if (w.lit || tour.lights >= 3 || !B.ready(g)) return;
    const school = m.standard;
    // Commit the capture before any hit reaction. A lethal blow may
    // immediately end a phase and another hit may trigger a counter.
    /** @type {{x:number,z:number}[]} */
    const targets = [];
    const fx = (w.lit = { ...at(p), time, hand, school, angle: bearing(p, { x: 0, z: 0 }), targets });
    w.stake = null;
    tour.lights++;
    emit(g, "light", p);
    if (school === 1) {
      const hp = g.attributes.hp;
      f.shell = max(f.shell, min(ceil(hp * 0.24), f.shell + ceil(hp * 0.12)));
      return;
    }
    const foes = g.enemies
      .filter((e) => e.hp > 0 && !e.shield)
      .sort((a, b) => distance(a, p) - distance(b, p));
    if (!foes.length) return;
    const attack = g.attributes.attack;
    if (school === 0) {
      const candidates = foes.filter((e) => distance(e, p) <= reach);
      // Two separated flanks can fit inside a cone aimed between them,
      // even when aiming directly at either flank would miss the other.
      // Check shortest-arc midpoints (including i === j) nearest first.
      const angles = candidates.map((e) => bearing(p, e));
      let victims = [];
      for (let i = 0; i < angles.length; i++) {
        for (let j = i; j < angles.length && victims.length < min(4, angles.length); j++) {
          const turn = angles[j] - angles[i];
          const a = angles[i] + 0.5 * atan2(sin(turn), cos(turn));
          const group = candidates.filter(
            (e, k) => distance(e, p) <= 0.531 || cos(angles[k] - a) + eps >= cos(arc)
          );
          if (group.length > victims.length) {
            victims = group;
            fx.angle = a;
          }
        }
      }
      for (const e of victims.slice(0, 4)) g.hit(e, attack * 0.91, "bannerFire", p, 0);
    } else {
      // One strong bolt and one weaker jump. Use the banner source so
      // neither hit feeds back into player spell or weapon procs.
      const first = foes[0];
      if (distance(first, p) > boltReach) return;
      const next = foes
        .slice(1)
        .filter((e) => distance(first, e) <= 5.6)
        .sort((a, b) => distance(a, first) - distance(b, first))[0];
      fx.targets = [at(first)];
      if (next) fx.targets.push(at(next));
      g.hit(first, attack * 1.38, "bannerArc", p, 0);
      if (next && next.hp > 0 && B.ready(g)) g.hit(next, attack * 0.69, "bannerArc", fx.targets[0], 0);
    }
  }
  function tick(g, dt, before) {
    if (!active(g) || !Number.isFinite(dt) || !(dt > 0)) return;
    const tour = g.moot.tour,
      h = g.h,
      a = before || h;
    const w = marker(g, a);
    if (!w) return;
    tour.wisp = w;
    const prior = w.age;
    w.age += dt;
    if (w.lit || tour.lights >= 3) return;

    // Battleflag has already advanced to the end of the frame. For
    // either a throw or a relocation, resolve the exact instant the
    // pole touched down. A flying shadow cannot collect an ember.
    let b = g.moot.field.flag,
      until = 1,
      land = -Infinity;
    // Preserve only the final fraction of a natural expiry. A manual
    // recall leaves its age unchanged, so it cannot be used as a target.
    if (!b && w.stake?.age >= B.duration - eps) {
      b = w.stake;
      until = min(1, (w.expiry - prior) / dt);
    }
    w.stake = g.moot.field.flag;
    if (w.stake) w.expiry = w.age + B.duration - b.age + (b.flying && !b.wing ? b.flight : 0);
    if (b?.flying) b = null;
    if (b) {
      const age = b.wing ? b.age - b.wing.start - b.wing.duration : b.age;
      // A stake already on the ground at the start of this tick
      // cannot be reused as a fresh delivery in a new phase.
      if (age < dt * until - eps) land = max(0, min(until, until - age / dt));
    }
    const direct = land >= 0 && distance(b, w) <= socket + eps;
    if (w.take === null) {
      let t = enter(a, h, w, pickup, 0, 1);
      if (direct) t = min(t, land);
      if (!Number.isFinite(t)) return;
      w.take = prior + t * dt;
      emit(g, "take", w);
    }
    if (!b) return;
    const available = max(0, (w.take - prior) / dt);
    const deposit = land + eps >= available ? land : enter(a, h, b, delivery, max(land, available), until);
    if (Number.isFinite(deposit))
      burn(g, w, b, prior + dt * deposit, {
        x: a.x + (h.x - a.x) * deposit,
        z: a.z + (h.z - a.z) * deposit,
      });
  }
  function cue(g) {
    const w = current(g);
    if (!w) return "";
    if (w.lit) return "灯明 · " + names[w.lit.school];
    const f = g.moot.field,
      b = f.flag;
    const shift = b && B.liftOpen(g, b);
    if (w.take === null) {
      if (!b && !f.lock) return "穿过绿灯或投旗到灯座";
      if (b?.flying && distance(b.wing?.to || b, w) <= socket + eps) return "战旗接火 · 落地点亮";
      return shift ? "穿过绿灯或迁旗到灯座" : "走近绿灯拾火";
    }
    if (!b) return f.lock > 0 ? "已拾火 · 等待投旗" : "已拾火 · 投旗点灯";
    if (b.flying) return "灯随旗行 · 落地点亮";
    return shift ? "靠近战旗或迁旗送火" : "靠近战旗送火";
  }
  return { tick, cue, current, pickup, socket, delivery, arc, reach };
})();
if (typeof module !== "undefined") module.exports = FrostWayfire;
