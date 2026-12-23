"use strict";
// Bonded creatures share the player clock and floor. The player is the
// only actor who may cross a threshold, wake a room or collect a drop.
const FrostPartners = (() => {
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const T = typeof module !== "undefined" ? require("./trail") : FrostTrail;
  const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
  const tags = ["beastClaw", "beastFire", "beastFrost", "beastShell"];
  const lead = new Set([
    "blade",
    "arrow",
    "spark",
    "frost",
    "meteor",
    "chain",
    "art",
    "salvo",
    "collapse",
    "riposte",
  ]);
  const point = (p) => ({ x: p.x, z: p.z });
  const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clear = (g, a, b) => (g.delve ? C.line(g.delve.map, a, b) : !g.trail || T.line(g.trail, a, b));
  const living = (e) => e && e.hp > 0 && !e.shield;
  const contact = (source) => tags.includes(source);
  const featherAngles = [-0.538, -0.269, 0, 0.269, 0.538];
  function power(id, rank) {
    const k = rank - 1;
    return {
      force: [1.76 + 0.26 * k, 0.625 + 0.102 * k, 0.972 + 0.171 * k, 0.927 + 0.157 * k][id],
      wait: [5.12, 6.12, 5.67, 6.81][id] - 0.302 * k,
      stun: 0.52 + 0.092 * k,
      shield: 0.084 + 0.018 * k,
      duration: 3.5,
      radius: [1.31, 2.37 + k * 0.112, 0.38, 1.68 + k * 0.103][id],
      wind: [0.213, 0.327, 0.283, 0.264][id],
      span: [0.316, 0.423, 0.328, 0.317][id],
    };
  }
  function describe(id, rank) {
    const a = power(id, Math.max(1, rank)),
      n = Math.round(a.force * 100) + "%";
    const note = [
      n + " 攻击 · 高破防",
      n + " 攻击 × 3 波 · 半径 " + a.radius.toFixed(1) + " 米",
      n + " 攻击 · 冻结 " + a.stun.toFixed(2) + " 秒",
      n + " 攻击 · 盾量 " + (a.shield * 100).toFixed(1) + "% 生命",
    ];
    return note[id] + " · 冷却 " + a.wait.toFixed(1) + " 秒";
  }
  // Choose a side, then try the opposite shoulder and the back. Probe with
  // the same solver as walking so entrances and tight corners stay clear.
  function berth(g, side = -1) {
    const h = g.h;
    let best = point(h),
      score = 0;
    for (const yaw of [side * 1.981, -side * 1.981, Math.PI, side * 1.342, -side * 1.342, 0]) {
      const at = point(h),
        a = yaw + h.angle;
      for (let i = 0; i < 4; i++) g.moveBy(at, 0.377 * Math.sin(a), 0.377 * Math.cos(a));
      const d = dist(at, h);
      if (d > score) {
        best = at;
        score = d;
      }
      if (d > 1.43) break;
    }
    return best;
  }
  function create(g) {
    const a = g.s.quarry,
      id = a.active;
    if (id < 0 || !a.rank[id]) return null;
    const rank = a.rank[id];
    return {
      id,
      rank,
      ...berth(g),
      angle: g.h.angle,
      walk: 0,
      stuck: 0,
      auto: a.auto,
      zone: g.zone,
      wave: g.wave,
      room: g.trail?.active ?? -1,
      stats: power(id, rank),
      cd: 0,
      shield: 0,
      expires: 0,
      target: null,
      order: null,
      intent: 0,
      field: null,
      plumes: null,
      swing: 0,
      aim: null,
      hunt: null,
      craft: null,
    };
  }
  function place(g, p) {
    Object.assign(p, berth(g), { angle: g.h.angle, stuck: 0, walk: 0 });
  }
  function resetFight(g, p) {
    // Preserve remaining cooldown and a live shield during wave changes.
    Object.assign(p, {
      room: g.trail?.active ?? -1,
      wave: g.wave,
      order: null,
      intent: 0,
      target: null,
      hunt: null,
      craft: null,
      aim: null,
      swing: 0,
      field: null,
      plumes: null,
    });
    if ((g.trail && !T.inside(g.trail, p.x, p.z)) || dist(g.h, p) > 6) place(g, p);
  }
  function follow(g, p, dt) {
    const h = g.h,
      d = dist(p, h);
    if (d > 8.6 || p.stuck > 1.23 || (g.trail && !T.inside(g.trail, p.x, p.z))) {
      place(g, p);
      return;
    }
    let to = h;
    if (g.trail && !T.line(g.trail, p, h)) to = T.path(g.trail, p, h)[0] || h;
    if (g.delve) to = C.steer(g.delve.map, p, h) || h;
    let gap = dist(p, to),
      walk = 0;
    if (to === h && (d < 1.024 || (!h.walk && d < 2.953))) {
      // After a leap return to a free shoulder, clear of the victim's
      // hit box and off the line of the knight's next attack.
      const toward = bearing(h, p);
      const side = Math.sin(toward - h.angle) >= 0 ? 1 : -1;
      to = berth(g, side);
      gap = dist(p, to);
    }
    const desired = to === h ? 1.53 : 0;
    if (gap > desired + 0.032) {
      const speed = Math.min(11.3, (g.town ? 6.6 : g.attributes.speed + 0.62) * (0.516 + 0.247 * d));
      const step = Math.min(speed * dt, gap - desired),
        from = point(p);
      const yaw = bearing(p, to);
      p.angle += turn(p.angle, yaw) * Math.min(1, dt * 14);
      g.moveBy(p, step * Math.sin(yaw), step * Math.cos(yaw));
      walk = dist(from, p);
      p.stuck = d > 1.89 && walk < step * 0.25 ? p.stuck + dt : 0;
    } else {
      p.stuck = 0;
      p.angle += turn(p.angle, h.angle) * Math.min(1, dt * 3.88);
    }
    if (walk > 0.0001) p.walk += walk * 3.14;
  }
  // Assists are edge-triggered by player attacks. No repeat from reflection,
  // passive towers, damage over time, companions or a focused camera.
  function mark(g, e, source) {
    const p = g.pet;
    if (!p || !p.auto || p.cd > 0.343 || p.craft || g.town || g.practice || g.result || !lead.has(source))
      return;
    p.order = e;
    p.intent = 0.473;
  }
  function inReach(g, p, e) {
    return (
      living(e) &&
      g.enemies.includes(e) &&
      dist(g.h, e) <= 12.9 &&
      dist(p, e) <= 14.8 &&
      clear(g, g.h, e) &&
      clear(g, p, e)
    );
  }
  function choose(g, p, first) {
    if (inReach(g, p, first)) return first;
    let next = null,
      d = Infinity;
    for (const e of g.enemies) {
      if (!inReach(g, p, e)) continue;
      const gap = dist(g.h, e);
      if (gap < d) {
        next = e;
        d = gap;
      }
    }
    return next;
  }
  function command(g, manual = true) {
    const p = g.pet;
    if (!p || p.cd > 0 || p.craft || g.town || g.result || !g.h.hp) return false;
    const e = choose(g, p, manual ? g.opponent : p.order);
    if (!e) {
      if (manual) g.say("附近没有可攻击的目标");
      return false;
    }
    const { wind, span } = p.stats;
    p.target = e;
    p.order = null;
    p.intent = 0;
    p.angle = bearing(p, e);
    p.craft = {
      time: wind,
      max: wind,
      active: 0,
      span,
      released: false,
      landed: false,
      start: point(p),
      end: point(e),
    };
    if (p.id === 3) p.aim = { t: wind, max: wind };
    else p.hunt = p.craft;
    g.emit("pactWind", p);
    return true;
  }
  function strike(g, p, e, origin, force = 1) {
    if (!living(e) || !clear(g, origin, e)) return;
    if (p.id === 2 && !e.anchor && e.kind !== 2) {
      conditions.freeze(e, p.stats.stun * (e.elite ? 0.61 : 1));
    }
    g.hit(e, g.attributes.attack * p.stats.force, tags[p.id], origin, force);
  }
  function ignite(g, p) {
    const f = p.field;
    f.next += 0.474;
    f.count++;
    g.emit("pactBurn", { ...f, r: p.stats.radius });
    for (const e of g.enemies) {
      if (dist(e, f) <= p.stats.radius) strike(g, p, e, f, f.count === 1 ? 0.854 : 0.143);
    }
    if (f.count >= 3) p.field = null;
  }
  // All five flight paths are swept, including frames delayed by hit stop.
  // One target is cut at most once, even if it stands right at the origin.
  function feathers(g, p, dt) {
    const f = p.plumes;
    const from = f.traveled,
      to = Math.min(15.2, from + dt * 24);
    f.traveled = to;
    for (const ray of f.rays) {
      if (ray.ended) continue;
      ray.x = f.x + ray.vx * to;
      ray.z = f.z + ray.vz * to;
      if (!clear(g, f, ray)) ray.ended = true;
      for (const e of g.enemies) {
        if (!living(e) || f.met.has(e)) continue;
        const x = e.x - f.x,
          z = e.z - f.z;
        const d = bound(x * ray.vx + z * ray.vz, from, to);
        const width = p.stats.radius + (e.kind === 2 ? 0.965 : e.anchor ? 0.49 : 0.373);
        if (Math.hypot(x - d * ray.vx, z - d * ray.vz) > width || !clear(g, f, e)) continue;
        f.met.add(e);
        strike(g, p, e, f, 0.824);
      }
    }
    if (to >= 15.2 || f.rays.every((r) => r.ended)) p.plumes = null;
  }
  function release(g, p, c) {
    c.released = true;
    p.cd = p.stats.wait;
    g.tally.beastCasts++;
    p.aim = null;
    p.swing = 0.53;
    if (p.id === 1) p.field = { ...c.end, count: 0, next: 0.152 };
    if (p.id === 2)
      p.plumes = {
        ...point(p),
        met: new Set(),
        traveled: 0,
        rays: featherAngles.map((a) => {
          const yaw = p.angle + a;
          return { ...point(p), yaw, vx: Math.sin(yaw), vz: Math.cos(yaw), ended: false };
        }),
      };
    if (p.id === 3) {
      p.expires = p.stats.duration;
      p.shield = Math.ceil(g.attributes.hp * p.stats.shield);
    }
    g.emit("pactStrike", {
      id: p.id,
      from: c.start,
      to: c.end,
      angle: p.angle,
      span: c.span,
      r: p.stats.radius,
      shield: p.shield,
    });
  }
  function leap(g, p, c) {
    const e = p.target,
      ratio = bound(c.active / c.span, 0, 1);
    const x = c.start.x,
      z = c.start.z;
    if (living(e) && !c.landed && dist(c.end, e) < 2.75 && clear(g, p, e)) c.end = point(e);
    const angle = bearing(c.start, c.end),
      d = Math.max(0, dist(c.start, c.end) - 0.853);
    const k = ratio * ratio * (3 - 2 * ratio);
    g.moveBy(p, x + Math.sin(angle) * d * k - p.x, z + Math.cos(angle) * d * k - p.z);
    p.angle = angle;
    if (c.landed || ratio < 0.59 || dist(p, c.end) > p.stats.radius) return;
    c.landed = true;
    if (p.id === 0) {
      // A pounce commits to a single victim. The claw may miss if the
      // target blinks away during the leap.
      if (dist(p, e) <= p.stats.radius) strike(g, p, e, c.start, 1.984);
    } else {
      for (const other of g.enemies)
        if (dist(c.end, other) <= p.stats.radius) strike(g, p, other, c.start, 1.42);
    }
  }
  function cast(g, p, dt) {
    const c = p.craft;
    if (c.time > 0) {
      const e = choose(g, p, p.target);
      if (!e) {
        p.craft = p.target = p.aim = p.hunt = null;
        return;
      }
      p.target = e;
      c.end = point(e);
      p.angle = bearing(p, e);
      const used = Math.min(c.time, dt);
      c.time -= used;
      if (p.aim) p.aim.t = c.time;
      dt -= used;
      if (c.time > 0) return;
    }
    if (!c.released) release(g, p, c);
    c.active = Math.min(c.span, c.active + dt);
    if (p.id === 0 || p.id === 3) leap(g, p, c);
    if (c.active >= c.span) p.craft = p.hunt = p.target = null;
  }
  function absorb(g, n) {
    const p = g.pet;
    if (!p || n <= 0 || !p.shield || p.expires <= 0) return 0;
    const amount = Math.min(n, p.shield);
    p.shield = p.expires = 0;
    g.tally.beastGuard += amount;
    g.emit("pactGuard", amount);
    return amount;
  }
  function step(g, dt) {
    const a = g.s.quarry;
    if (a.active < 0) {
      g.pet = null;
      return;
    }
    if (!g.pet || g.pet.zone !== g.zone || g.pet.id !== a.active || g.pet.rank !== a.rank[a.active])
      g.pet = create(g);
    const p = g.pet;
    p.auto = a.auto;
    if (p.wave !== g.wave || p.room !== (g.trail?.active ?? -1)) resetFight(g, p);
    p.cd = Math.max(0, p.cd - dt);
    p.swing = Math.max(0, p.swing - dt);
    if ((p.expires = Math.max(0, p.expires - dt)) === 0) p.shield = 0;
    if (p.intent > 0) {
      p.intent = Math.max(0, p.intent - dt);
      if (p.auto && !g.practice && !p.cd) command(g, false);
      if (!p.intent) p.order = null;
    }
    if (p.craft) cast(g, p, dt);
    else follow(g, p, dt);
    if (p.field && (p.field.next -= dt) <= 0) ignite(g, p);
    if (p.plumes) feathers(g, p, dt);
  }
  return { tags, featherAngles, contact, mark, step, create, command, power, describe, absorb };
})();
if (typeof module !== "undefined") module.exports = FrostPartners;
