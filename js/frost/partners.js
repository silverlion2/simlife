"use strict";
// Bonded creatures share the player clock and floor. The player is the
// only actor who may cross a threshold, wake a room or collect a drop.
const FrostPartners = (() => {
  const Pounce = typeof module !== "undefined" ? require("./pounce") : FrostPounce;
  const Pincer = typeof module !== "undefined" ? require("./pincer") : FrostPincer;
  const sizes = [0.598, 0.516, 0.493, Pincer.bond];
  const Brazier = typeof module !== "undefined" ? require("./brazier") : FrostBrazier;
  const Plume = typeof module !== "undefined" ? require("./plume") : FrostPlume;
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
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
  const clear = (g, a, b) =>
    g.delve
      ? C.line(g.delve.map, a, b)
      : g.trail
        ? T.line(g.trail, a, b)
        : !(g.range || g.vigil || g.boarding || physics.training(g)) || g.clearSight(a, b);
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
      radius: [1.31, 2.37 + k * 0.112, Plume.radius, 1.68 + k * 0.103][id],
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
      ward: null,
      target: null,
      order: null,
      intent: 0,
      field: null,
      plumes: null,
      landingBite: null,
      flight: null,
      claws: null,
      pinch: null,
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
      landingBite: null,
      flight: null,
      claws: null,
      pinch: null,
    });
    if ((g.trail && !T.inside(g.trail, p.x, p.z)) || dist(g.h, p) > 6) place(g, p);
  }
  // A projectile can pass closer to a trunk or parapet than an animal
  // can walk. Keep the last reachable point on the knight's route until
  // the animal rounds that bend. Only ask for a new path if the knight
  // is still out of reach there (for example after a long attack).
  const bends = new WeakMap();
  function overland(p, h, d) {
    const ground = typeof module !== "undefined" ? require("./reach") : FrostReach;
    let next = bends.get(p);
    // Leave clearance for the turn onto a bridge. At the final shoulder
    // use just the body radius so the knight may stand against a wall.
    const walking = p.stuck < .11;
    if (walking && ground.clear(p, h, d < 1.89 ? 0.39 : 0.52, .068)) {
      if (!next) {
        next = point(h);
        bends.set(p, next);
      }
      next.x = h.x;
      next.z = h.z;
      return h;
    }
    if (walking && next && dist(p, next) > 0.17 && ground.clear(p, next, 0.39, .04)) return next;
    const route = typeof module !== "undefined" ? require("./bridle") : FrostBridle;
    const way = route.path(p, h);
    next = way.find((q) => dist(p, q) > 0.01 && ground.clear(p, q, 0.39, .035));
    if (!next) {
      bends.delete(p);
      return h;
    }
    bends.set(p, next);
    return next;
  }
  function follow(g, p, dt) {
    const h = g.h,
      d = dist(p, h);
    if (!g.range && (d > 8.6 || p.stuck > 1.23 || (g.trail && !T.inside(g.trail, p.x, p.z)))) {
      place(g, p);
      return;
    }
    let to = g.range ? overland(p, h, d) : h;
    if (g.trail && !T.line(g.trail, p, h)) to = T.path(g.trail, p, h)[0] || h;
    if (g.delve) to = C.steer(g.delve.map, p, h) || h;
    if (g.boarding && !g.clearSight(p,h)) to = (typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath).route(p,h)[0] || h;
    if (g.vigil && !g.clearSight(p,h)) to = (typeof module!=="undefined" ? require("./alleys") : FrostAlleys).route(g.vigil.map,p,h)[0] || h;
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
    // Never reject a short bridge waypoint that the pathfinder kept.
    if (gap > desired + (g.range && to !== h ? .006 : .032)) {
      const gallop = g.range?.ride?.on ? g.range.ride.speed : 0;
      const pace = Math.max(g.town ? 6.6 : g.attributes.speed + 0.62, gallop);
      const speed = Math.min(g.range ? Math.max(11.3, gallop + 2.5) : 11.3, pace * (0.516 + 0.247 * d));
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
      (p.id === 1 && (g.delve || physics.training(g)) ? Brazier.open(g, p, e) : clear(g, p, e))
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
      id: p.id < 2 ? p.id + 1 : undefined,
      fired: false,
      aim: p.id === 1 ? Brazier.solve(p, e) : null,
      time: wind,
      max: wind,
      active: 0,
      span,
      released: false,
      start: point(p),
      end: point(e),
    };
    if (p.id === 3) p.aim = { t: wind, max: wind };
    else p.hunt = p.craft;
    g.emit("pactWind", p);
    return true;
  }
  function strike(g, p, e, origin, force = 1) {
    if (!living(e) || !clear(g, origin, e) || !g.clearSight(origin, e)) return false;
    if (p.id === 2 && !e.anchor && e.kind !== 2) {
      conditions.freeze(e, p.stats.stun * (e.elite ? 0.61 : 1));
    }
    g.hit(e, g.attributes.attack * p.stats.force, tags[p.id], origin, force);
    return true;
  }
  function waves(g, dt, previous) {
    Brazier.advance(g, dt, previous, strike);
  }
  // The smaller bonded owl casts two pairs from its wrists and one
  // from its bill. Five distinct launch stations remain locked in the
  // world after release, even if the animal starts following again.
  const featherSpeed = 24,
    flightLimit = 15.2;
  const featherNames = ["左外羽", "左内羽", "喙羽", "右内羽", "右外羽"];
  // A wing can point into a wall even while the owl's centre is
  // clear. Trace the nock and the free flight by the same rule.
  function lane(g, a, x, z, length) {
    const at = (t) => ({ x: a.x + x * t, z: a.z + z * t });
    const b = at(length);
    const block = physics.obstacle(g, a, b, Plume.radius);
    if (block) return { stop: true, travel: bound(block.at, 0, length), material: block.material };
    if (!g.delve && !physics.training(g) && (!g.combatFloor(b.x, b.z) || !clear(g, a, b))) {
      let lo = 0,
        hi = length;
      for (let k = 0; k < 16; k++) {
        const mid = (lo + hi) / 2,
          v = at(mid);
        if (g.combatFloor(v.x, v.z) && clear(g, a, v)) lo = mid;
        else hi = mid;
      }
      return { stop: true, travel: lo };
    }
    return { stop: false, travel: length };
  }
  function socket(p, i, g) {
    const span = Math.abs(i - 2),
      yaw = p.angle + featherAngles[i];
    const length = [0.256, 0.318, 0.442][span];
    const plume = {
      i,
      age: 0,
      ally: true,
      outbound: false,
      launch: [0.746, 0.858, 0.997][span],
      target: [0.691, 0.826, 0.946][span],
      dip: 0.196,
    };
    const x = Math.sin(yaw),
      z = Math.cos(yaw);
    const path = g && lane(g, p, x, z, length);
    const reach = path?.stop ? Math.max(0, path.travel - 0.001) : length;
    return {
      x: p.x + x * reach,
      z: p.z + z * reach,
      y: plume.launch,
      yaw,
      vx: x * featherSpeed,
      vz: z * featherSpeed,
      plume,
      flight: { r: Plume.radius, left: flightLimit - reach },
      ended: false,
    };
  }
  // A fan penetrates unbroken ranks but cannot pass a solid. Resolve
  // the first fraction of a clipped flight against the same fraction
  // of the target's movement; using the whole tick loses crossing hits.
  function feathers(g, dt, previous) {
    const p = g.pet,
      fan = p?.plumes;
    if (!fan || g.town || g.result || !(dt > 0)) return;
    const offset = Math.min(dt, fan.delay);
    fan.delay -= offset;
    if (offset >= dt) return;
    const hits = [];
    const exits = [];
    for (const ray of fan.rays) {
      if (ray.ended) continue;
      const q = ray.plume;
      const x = ray.vx / featherSpeed,
        z = ray.vz / featherSpeed;
      const { travel, stop, material } = lane(
        g,
        ray,
        x,
        z,
        Math.min(featherSpeed * (dt - offset), ray.flight.left),
      );
      const step = travel / featherSpeed;
      for (const e of g.enemies) {
        if (!living(e) || fan.met.has(e)) continue;
        const h = Plume.sweep(g, ray, e, previous, offset, step, dt);
        if (h && (!stop || h.f < 1)) hits.push({ ray, h, at: step * h.f });
      }
      q.age += step;
      ray.x += x * travel;
      ray.z += z * travel;
      ray.y = Plume.height(q);
      ray.flight.left -= travel;
      if (stop || ray.flight.left < 1e-7) {
        ray.ended = true;
        exits.push({
          x: ray.x,
          y: ray.y,
          z: ray.z,
          vx: ray.vx,
          vz: ray.vz,
          vy: Plume.slope(q),
          material,
          ally: true,
        });
      }
    }
    hits.sort((a, b) => a.at - b.at || a.h.mark.i - b.h.mark.i);
    for (const { ray, h } of hits) {
      const { e, mark } = h;
      if (g.result || !living(e) || fan.met.has(e)) continue;
      const origin = { x: h.x - ray.vx * 0.01, z: h.z - ray.vz * 0.01, plume: { ...mark, ally: true } };
      if (!clear(g, origin, e) || !g.clearSight(origin, e)) continue;
      fan.met.add(e);
      strike(g, p, e, origin, 0.824);
    }
    for (const end of exits) g.emit("iceBreak", end);
    if (fan.rays.every((r) => r.ended)) p.plumes = null;
  }
  function release(g, p, c, delay) {
    c.released = c.fired = true;
    p.cd = p.stats.wait;
    g.tally.beastCasts++;
    p.aim = null;
    p.swing = 0.53;
    if (p.id === 0) {
      const d = dist(p, p.target);
      c.start = point(p);
      c.angle = p.angle;
      c.low = d < 3.22;
      c.length = Math.max(0, d - physics.profile(g, p.target)[0] - 0.506);
    }
    if (p.id === 1) p.field = Brazier.launch(g, p, c, delay);
    if (p.id === 2) p.plumes = { met: new Set(), delay, rays: featherAngles.map((_, i) => socket(p, i, g)) };
    if (p.id === 3) {
      Pincer.lock(g, p, c, clear);
      p.expires = p.stats.duration;
      p.ward = Pincer.form(g);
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
  // The lighter wolf uses the same jaw joints as a wild attacker.
  // Fold the front legs before launch, giving the mouth room to open
  // when the order was issued right under an opponent.
  function brace(g, p, e, dt) {
    const space = physics.profile(g, e)[0] + sizes[0] * 1.581 - physics.distanceToBody(p, e);
    if (space <= 0) return;
    const before = point(p);
    const d = Math.min(space, dt * 5.18);
    g.moveBy(p, -Math.sin(p.angle) * d, -Math.cos(p.angle) * d);
    p.walk -= dist(before, p) * 4.17;
  }
  const ease = (t) => t * t * (3 - 2 * t);
  function flight(g, p, c, active, dt, whole) {
    if (whole <= 0 || active >= c.active) return;
    const first = active / c.span,
      last = c.active / c.span;
    const distance = (ease(last) - ease(first)) * c.length;
    const before = point(p);
    const start = 1 - dt / whole;
    g.moveBy(p, Math.sin(c.angle) * distance, Math.cos(c.angle) * distance);
    p.flight = { first, last, before, start, end: start + (c.active - active) / whole, c };
  }
  // Resolve after moving opponents, including the fraction of the tick
  // left at takeoff. Once airborne the first actual body takes the bite.
  function fangs(g, previous) {
    const p = g.pet;
    const { first, last, before, start, end, c } = p.flight;
    p.flight = null;
    let firstHit = /** @type {{hit:NonNullable<ReturnType<typeof Pounce.trace>>, e:any}|null} */ (null);
    for (const e of g.enemies) {
      if (!living(e)) continue;
      const hit = Pounce.trace(g, c, first, last, before, p, previous?.get(e), start, end, e, sizes[0]);
      if (!hit || (firstHit && hit.phase >= firstHit.hit.phase)) continue;
      if (!clear(g, hit, e) || !g.clearSight(hit, e)) continue;
      firstHit = { hit, e };
    }
    if (!firstHit || g.result) return;
    const { hit, e } = firstHit;
    const { phase, part, normal, landing } = hit;
    p.x = hit.x;
    p.z = hit.z;
    p.craft = p.hunt = p.target = null;
    const speed = (6 * phase * (1 - phase) * c.length) / c.span;
    const load = bound(0.949 + speed * 0.013, 0.95, 1.241);
    const side = (landing.x - e.x) * Math.cos(e.angle || 0) - (landing.z - e.z) * Math.sin(e.angle || 0);
    const fang = (p.landingBite = {
      leg: !e.creature && !e.carapace && landing.y < 0.82 ? (side < 0 ? -1 : 1) : 0,
      age: 0,
      phase,
      part,
      held: false,
      low: c.low,
      angle: c.angle,
      across: part % 2 ? 1 : -1,
      load,
      normal,
      landing,
    });
    const into = Math.cos(normal - c.angle);
    strike(g, p, e, { ...point(hit), fang }, 1.984 * load * bound(0.736 + 0.264 * into, 0.73, 1));
  }
  function recoil(g, p, dt) {
    const bite = p.landingBite;
    const elapsed = bite.age;
    bite.age += dt;
    // The front paws take the load first. A scraping bite deflects
    // the rear quarters away from the contact normal.
    const recovery = (age) => ease(bound((age - 0.018) / 0.14, 0, 1));
    const travel = 0.143 * bite.load * (recovery(bite.age) - recovery(elapsed));
    g.moveBy(p, -Math.sin(bite.normal) * travel, -Math.cos(bite.normal) * travel);
    if (bite.age >= Pounce.clip) p.landingBite = null;
  }
  function pinch(g, previous) {
    Pincer.collide(g, previous, clear, strike);
  }
  // The companion can watch a runner during the crouch. Measure only
  // continuous ground motion of the same target. The animal cannot steer
  // its body or change the destination after the hind feet leave the floor.
  function watchStride(g, p, c, e) {
    const track = c.track;
    if (!track || p.target !== e) {
      c.track = { x: e.x, z: e.z, time: c.time, moving: 0, vx: 0, vz: 0 };
      return;
    }
    const elapsed = track.time - c.time;
    if (elapsed <= 0) return;
    const vx = (e.x - track.x) / elapsed;
    const vz = (e.z - track.z) / elapsed;
    track.x = e.x;
    track.z = e.z;
    track.time = c.time;
    const speed = Math.hypot(vx, vz);
    if (speed < 0.04 || speed > 5.2) {
      track.moving = 0;
      return;
    }
    if (vx * track.vx + vz * track.vz <= 0) track.moving = 0;
    const blend = track.moving ? 1 - Math.exp(-elapsed / 0.05) : 1;
    track.vx += (vx - track.vx) * blend;
    track.vz += (vz - track.vz) * blend;
    track.moving += elapsed;
    const d = dist(p, e);
    const trust = ease(Math.min(1, track.moving / 0.125)) * ease(bound((d - 1.5) / 2, 0, 1));
    if (trust <= 0) return;
    // Rotate the launch lane without extending the range. Only lateral
    // motion matters. A target running straight away can still outrun it.
    const nx = (e.x - p.x) / d;
    const nz = (e.z - p.z) / d;
    const lateral = track.vx * nz - track.vz * nx;
    // Time still on the ground plus the approach to the bite. Estimate
    // in world seconds because the final crouch can end between ticks.
    const side = trust * bound(lateral * (c.time + c.span * 0.8), -0.86, 0.86);
    if (Math.abs(side) < 0.0001) return;
    const reach = Math.sqrt(d * d - side * side);
    const next = {
      x: p.x + reach * nx + side * nz,
      z: p.z + reach * nz - side * nx,
    };
    const open = (from) => clear(g, from, next) && g.clearSight(from, next);
    if (g.combatFloor(next.x, next.z) && open(p) && open(e)) c.end = next;
  }
  function cast(g, p, dt) {
    if (p.id === 0 && dt <= 0) return;
    const c = p.craft;
    const whole = dt;
    if (c.time > 0) {
      const e = choose(g, p, p.target);
      if (!e) {
        p.craft = p.target = p.aim = p.hunt = null;
        return;
      }
      c.end = point(e);
      if (p.id === 0) watchStride(g, p, c, e);
      p.target = e;
      p.angle = bearing(p, c.end);
      if (p.id === 1) c.aim = Brazier.solve(p, e);
      const used = Math.min(c.time, dt);
      if (p.id === 0) brace(g, p, e, used);
      c.time -= used;
      if (p.aim) {
        p.aim.t = c.time;
        if (p.id === 3) {
          const next = Pincer.plan(g, p, e, clear).angle;
          p.angle += turn(p.angle, next) * ease(1 - c.time / c.max);
        }
      }
      dt -= used;
      if (c.time > 0) return;
    }
    if (!c.released) release(g, p, c, whole - dt);
    const active = c.active;
    c.active = Math.min(c.span, c.active + dt);
    if (p.id === 0) flight(g, p, c, active, dt, whole);
    if (p.id === 3) Pincer.advance(g, p, c, active, dt, whole);
    if (c.active >= c.span) p.craft = p.hunt = p.target = null;
  }
  function absorb(g, n, origin = /** @type {any} */ (null)) {
    const p = g.pet;
    if (!p || n <= 0 || !p.shield || p.expires <= 0) return 0;
    const amount = Math.min(n, p.shield);
    const ward = (p.ward ??= Pincer.form(g));
    const hit = Pincer.intercept(g, ward, origin, amount, n, p.shield);
    p.shield = p.expires = 0;
    g.tally.beastGuard += amount;
    g.emit("pactGuard", hit);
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
    if ((p.expires = Math.max(0, p.expires - dt)) === 0) {
      p.shield = 0;
      if (!p.ward?.hit || g.time - p.ward.hit.time >= Pincer.guardTime) p.ward = null;
    }
    if (p.intent > 0) {
      p.intent = Math.max(0, p.intent - dt);
      if (p.auto && !g.practice && !p.cd) command(g, false);
      if (!p.intent) p.order = null;
    }
    if (p.craft) cast(g, p, dt);
    else if (p.landingBite) recoil(g, p, dt);
    else if (p.claws) Pincer.relax(p, dt);
    else follow(g, p, dt);
  }
  return {
    tags,
    sizes,
    fangs,
    pinch,
    featherAngles,
    featherSpeed,
    featherNames,
    socket,
    feathers,
    waves,
    contact,
    mark,
    step,
    create,
    command,
    power,
    describe,
    absorb,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPartners;
