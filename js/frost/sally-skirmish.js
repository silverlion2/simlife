"use strict";
// Real-time orders on the already built South Quay. All positions and
// projectile speeds are metres and seconds. The fixed step is owned by
// the command desk, never by an actor's animation or renderer.
const FrostSallySkirmish = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const D = typeof module !== "undefined" ? require("./sally-ground") : FrostSallyGround;
  const { min, max, hypot, abs, sin, cos, round, atan2 } = Math;
  const bombard = typeof module !== "undefined" ? require("./bombard") : FrostBombard;
  const Cover = typeof module !== "undefined" ? require("./sally-cover") : FrostSallyCover;
  const eps = 1e-7,
    gravity = 20.8;
  const heroStats = [
    {
      hp: 94,
      wind: 0.29,
      span: 0.72,
      interval: 1.47,
      power: 17,
      reach: 13.6,
      speed: 5.65,
      reload: 10,
      name: "弩卫",
      skill: "穿潮连弩",
    },
    {
      hp: 106,
      wind: 0.36,
      span: 0.84,
      interval: 1.97,
      power: 16,
      reach: 4.45,
      speed: 5.72,
      reload: 12,
      name: "木工",
      skill: "应急抢修",
    },
    {
      hp: 181,
      wind: 0.247,
      span: 0.716,
      interval: 1.12,
      power: 15,
      reach: 2.47,
      speed: 5.28,
      reload: 10,
      name: "盾卫",
      skill: "震盾拦截",
    },
  ];
  const enemyStats = [
    {
      hp: 44,
      wind: 0.36,
      span: 0.68,
      interval: 1.28,
      power: 12,
      reach: 1.77,
      speed: 3.32,
      radius: 0.83,
      center: 0.51,
      name: "潮蟹",
    },
    {
      hp: 51,
      wind: 0.82,
      span: 1.27,
      interval: 3.04,
      power: 23,
      reach: 14.5,
      speed: 2.61,
      radius: 0.76,
      center: 0.88,
      name: "炮螺",
    },
    {
      hp: 202,
      wind: 0.74,
      span: 1.26,
      interval: 1.88,
      power: 38,
      reach: 2.64,
      speed: 2.08,
      radius: 1.54,
      center: 1.27,
      name: "巨螯",
    },
  ];
  const building = (p) => p.side === "place",
    monster = (p) => p.side === "foe";
  const center = (p) =>
    building(p)
      ? p.k === 18
        ? 2.71
        : p.k === 17
          ? 1.68
          : 1.17
      : monster(p)
        ? enemyStats[p.kind].center
        : 1.04;
  const threat = (u) => (monster(u) ? enemyStats[u.kind].radius : 0.49);
  const reach = (u) => heroStats[u.role].reach + (!u.role && u.y > 1 ? 1.4 + u.y * 0.972 : 0);
  const closest = (list, eligible, cost) => {
    let best = null,
      w = Infinity;
    for (const p of list) {
      if (!eligible(p)) continue;
      const n = cost(p);
      if (n < w) {
        best = p;
        w = n;
      }
    }
    return best;
  };
  const towards = (u, p) => atan2(p.x - u.x, p.z - u.z);
  function event(r, p, kind, n = 0, source = "", origin = p) {
    const dx = p.x - origin.x,
      dz = p.z - origin.z,
      d = hypot(dx, dz) || 1;
    const e = {
      id: r.serial++,
      kind,
      n,
      time: r.time,
      at: p.at ?? -1,
      x: p.x,
      y: (p.y || 0) + (p.side ? center(p) : 0),
      z: p.z,
      who: p.id ?? -1,
      side: p.side || "place",
      source,
      vx: dx / d,
      vz: dz / d,
    };
    r.events.push(e);
    return e;
  }
  function body(id, side, hp) {
    return {
      id,
      side,
      hp,
      max: hp,
      x: 0,
      y: D.foot,
      z: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      moved: 0,
      hit: 0,
      mend: 0,
      stun: 0,
      down: 0,
      yaw: 0,
      at: -1,
      next: -1,
      clock: 0,
      action: null,
      loss: 0,
      damage: 0,
      kills: 0,
      restored: 0,
      climb: 0,
      post: -1,
    };
  }
  function guard(r, post) {
    const t = heroStats[post.role],
      hp = t.hp + (r.mail ? 24 : 0);
    const u = {
      ...body(post.id, "guard", hp),
      ...post,
      order: r.guards.length + 1,
      goal: -1,
      path: [],
      focus: -1,
      target: -1,
      cooldown: 0,
      special: 0,
      used: 0,
    };
    D.place(r, u);
    r.guards.push(u);
    return u;
  }
  function land(r, q) {
    const hp = round(enemyStats[q.kind].hp * r.force);
    const pos = D.edge(r, q.at);
    const p = {
      ...body(r.serial++, "foe", hp),
      x: pos.x,
      z: pos.z,
      y: -0.74,
      kind: q.kind,
      at: q.at,
      next: q.at,
      landing: true,
      wave: r.wave,
      stamp: q.stamp,
      noProgress: 0,
      rounds: 0,
      shift: 0,
    };
    p.yaw = towards(p, B.point(q.at));
    r.foes.push(p);
    event(r, p, "land", q.kind);
    return p;
  }
  const idle = (u) => {
    u.vx = u.vz = u.speed = 0;
  };
  function old(p, dt) {
    p.hit = max(0, p.hit - dt * 3.41);
    p.mend = max(0, p.mend - dt * 2.17);
    p.clock = max(0, p.clock - dt);
    if (!p.hp) p.down += dt;
    if (!building(p)) {
      p.stun = max(0, p.stun - dt);
      if (p.side === "guard") p.cooldown = max(0, p.cooldown - dt);
    }
  }
  function turn(r, p) {
    if (r.phase === "lost" || !p.hp || p.k !== 17 || p.turn > 0) return false;
    if (!p.closed && [...r.foes, ...r.guards].some((u) => u.hp && u.y < 2 && D.length(u, p) < 2.18))
      return false;
    p.closed = !p.closed;
    p.turn = r.phase === "live" ? 2.5 : 0;
    r.fields.clear();
    r.revision++;
    event(r, p, "gate", +p.closed, "order");
    return true;
  }
  function repair(r, target, amount, u) {
    if (!target?.hp) return 0;
    const n = min(target.max - target.hp, round(amount));
    if (n <= 0) return 0;
    target.hp += n;
    target.mend = 1;
    r.restored += n;
    if (u) u.restored += n;
    event(r, target, "mend", n, "repair", u || target);
    return n;
  }
  function ruin(r, t, source, u) {
    if (t === r.core) {
      r.phase = "lost";
      return;
    }
    r.broken++;
    t.fallen = r.time;
    r.scars.push({ at: t.at, k: t.k, wave: r.wave, source });
    event(r, t, "fall", 0, source, u);
    D.connect(r);
    for (const a of r.guards) {
      if (!a.hp || a.y < 0.31) continue;
      const occupied = D.site(r, a.post >= 0 ? a.post : a.at);
      if (occupied?.supplied) continue;
      const target = a.post >= 0 ? a.post : a.at;
      if (!D.site(r, target)) D.station(r, a, target);
      else D.place(r, a);
      a.climb = 0;
      a.post = a.y > 1 ? a.at : -1;
      a.stun = 1.03;
      hurt(r, a, 14, "strike", u);
    }
  }
  function hurt(r, t, damage, source, u, shot = /** @type {any} */ (null)) {
    if (!t?.hp || r.phase !== "live") return;
    let n = monster(t) && t.snared ? damage * 1.3 : damage;
    if (t.side === "guard") {
      if (t.role === 2) n *= source === "shell" ? 0.596 : 0.76;
      if (t.y > 1.5) n *= 0.78;
    }
    if (t.post && t.side === "place" && t.supplied) n *= 0.915;
    n = min(t.hp, max(1, round(n)));
    t.hp -= n;
    t.hit = 1;
    if (!building(t)) t.loss += n;
    if (u && u.damage != null) u.damage += n;
    const effect = event(r, t, building(t) ? "dent" : "wound", n, source, u || t);
    if (shot) {
      const d = max(0.001, hypot(shot.vx, shot.vz));
      Object.assign(effect, {
        vx: shot.vx / d,
        vz: shot.vz / d,
        vy: shot.vy / d,
        aimX: shot.x,
        aimY: shot.y,
        aimZ: shot.z,
      });
    }
    if (t.hp) return;
    if (building(t)) {
      ruin(r, t, source, u);
      return;
    }
    t.action = null;
    idle(t);
    if (monster(t)) {
      r.kills++;
      if (u?.side === "guard" || u?.fired) u.kills++;
    } else {
      r.casualties++;
      t.path = [];
    }
  }
  function hitSpot(target, from) {
    const h = target.y + center(target);
    if (!building(target)) return { x: target.x, y: h, z: target.z };
    const ref = closest(
      target.list,
      () => true,
      (i) => D.length(from, B.point(i))
    );
    return { ...B.point(ref), y: h };
  }
  function aim(u, target, kind, lob = false) {
    const p = hitSpot(target, u),
      delta = D.length(u, p);
    const srcY = u.side === "place" ? 6.48 : u.y + 1.467;
    const flight =
      kind === "shell"
        ? lob
          ? min(1.55, max(1.095, delta / 13 + 0.5))
          : max(0.48, min(0.88, delta / 16))
        : kind === "fire"
          ? max(0.39, delta / 21 + 0.173)
          : max(0.113, delta / 27.7);
    if (kind !== "shell" && target.vx != null) {
      const horizon = min(0.53, flight);
      p.x += target.vx * horizon;
      p.z += target.vz * horizon;
    }
    const horizontal = D.length(p, u);
    let pitch = atan2(p.y - srcY + 0.5 * gravity * flight * flight, horizontal);
    if (kind === "shell") {
      pitch = -0.342;
      for (let i = 0; i < 6; i++) {
        const h = 0.659 * (1.632 - 1.29 * sin(pitch));
        const front = 0.659 * (0.334 + 1.29 * cos(pitch));
        pitch = -atan2(p.y - (u.y + h) + 0.5 * gravity * flight * flight, max(0.5, horizontal - front));
      }
    }
    return { ...p, flight, pitch, lob };
  }
  function line(u, kind, goal) {
    const { x, y, z, pitch, flight } = goal;
    const yaw = towards(u, goal);
    const dist =
      kind === "shell" ? 0.659 * (0.334 + 1.29 * cos(pitch)) : kind === "bolt" ? 0.916 * cos(pitch) : 0;
    const a = u.x + sin(yaw) * dist,
      b = u.z + cos(yaw) * dist;
    const h =
      kind === "shell"
        ? u.y + 0.659 * (1.632 - 1.29 * sin(pitch))
        : kind === "bolt"
          ? u.y + 1.467 + 0.916 * sin(pitch)
          : 6.48;
    return {
      origin: u.post >= 0 && u.side === "guard" ? u.post : -1,
      kind,
      source: u,
      age: 0,
      gravity,
      flight,
      x: a,
      y: h,
      z: b,
      vx: (x - a) / flight,
      vy: (y - h) / flight + 0.5 * gravity * flight,
      vz: (z - b) / flight,
      goal: { x, y, z },
    };
  }
  function launch(r, u, kind, goal, damage) {
    const yaw = towards(u, goal);
    const q = Cover.trace(r, { ...line(u, kind, goal), id: r.serial++, damage });
    if (kind === "shell") {
      u.rounds++;
      if (!(u.rounds % 3)) u.shift = 1.84;
    }
    r.shots.push(q);
    const flare = event(r, u, "launch", damage, kind);
    Object.assign(flare, { x: q.x, y: q.y, z: q.z, vx: sin(yaw), vz: cos(yaw), lob: !!goal.lob });
  }
  function landShot(r, p) {
    const q = p.impact || p.goal;
    if (p.impact && p.kind !== "shell") {
      const s = r.by.get(q.at);
      if (s) s.stopped = (s.stopped || 0) + 1;
      r.blocked++;
      event(r, q, "block", 1, p.kind, p.source);
      return;
    }
    if (p.kind === "shell") {
      event(r, q, "burst", p.damage, "shell", p.source);
      const hit = new Set();
      for (const s of r.sites) {
        if (!s.hp || hit.has(s)) continue;
        const d = min(...s.list.map((i) => D.length(B.point(i), q)));
        if (d > 3.81) continue;
        hit.add(s);
        hurt(r, s, p.damage * (q.at === s.at || d < 1.93 ? 1 : 0.34), "shell", p.source);
      }
      for (const u of r.guards) if (u.hp && D.length(u, q) < 2.86) hurt(r, u, p.damage, "shell", p.source);
    } else if (p.kind === "fire") {
      event(r, q, "burst", p.damage, "fire", p.source);
      for (const e of r.foes) {
        const d = D.length(e, q);
        if (e.hp && d < 2.51 + threat(e))
          hurt(r, e, p.damage * (d < threat(e) + 0.79 ? 1 : 0.55), "fire", p.source);
      }
    } else {
      const e = closest(
        r.foes,
        (t) => t.hp && D.length(t, q) <= threat(t) + 0.61,
        (t) => D.length(t, q)
      );
      if (e) hurt(r, e, p.damage, "bolt", p.source, p);
    }
  }
  function shots(r, dt) {
    for (const p of r.shots) {
      if (p.revision !== r.revision) Cover.trace(r, p);
      const step = min(dt, max(0, p.until - p.age));
      p.x += p.vx * step;
      p.z += p.vz * step;
      p.y += p.vy * step - p.gravity * step * step * 0.5;
      p.vy -= p.gravity * step;
      p.age += step;
      if (p.age + eps >= p.until) landShot(r, p);
    }
    r.shots = r.shots.filter((p) => p.age + eps < p.until);
  }
  function strike(r, u, target, special = 0) {
    const foe = monster(u),
      stats = foe ? enemyStats[u.kind] : heroStats[u.role];
    const heal = !foe && u.role === 1 && target.side !== "foe";
    const kind = heal ? "repair" : foe ? (u.kind === 1 ? "shoot" : "strike") : !u.role ? "shoot" : "strike";
    let goal = kind === "shoot" ? aim(u, target, foe ? "shell" : "bolt") : hitSpot(target, u);
    let warning = null;
    if (kind === "shoot" && foe) {
      let forecast = Cover.trace(r, line(u, "shell", goal));
      if (u.rounds % 3 === 2 || (forecast.impact && forecast.impact.at !== target.at)) {
        goal = aim(u, target, "shell", true);
        forecast = Cover.trace(r, line(u, "shell", goal));
      }
      warning = forecast.impact || goal;
    }
    const a = {
      ...goal,
      kind,
      t: 0,
      wind: goal.lob ? 1.25 : stats.wind,
      span: goal.lob ? 1.72 : stats.span,
      warning,
      revision: r.revision,
      target,
      special,
      fired: false,
      pitch: goal.pitch || 0,
    };
    u.action = a;
    u.yaw = towards(u, a);
    u.clock = stats.interval;
    idle(u);
  }
  function work(r, u, dt) {
    const a = u.action,
      t = a.target;
    a.t += dt;
    const foe = monster(u),
      bow = a.kind === "shoot",
      stats = foe ? enemyStats[u.kind] : heroStats[u.role];
    if (!a.fired) {
      if (bow && foe && a.revision !== r.revision) {
        a.warning = Cover.trace(r, line(u, "shell", a)).impact || { x: a.x, y: a.y, z: a.z };
        a.revision = r.revision;
      }
      if (!foe && (!t.hp || distance(u, t) > reach(u) + 1.67)) {
        u.action = null;
        u.clock = min(u.clock, 0.25);
        return;
      }
      if (bow && !foe) Object.assign(a, aim(u, t, "bolt"));
      if (!foe) u.yaw = towards(u, a);
      if (a.t >= a.wind) {
        a.fired = true;
        const n = stats.power * (foe ? r.might : r.boost);
        if (bow) launch(r, u, foe ? "shell" : "bolt", a, n);
        else if (a.kind === "repair") repair(r, t, n, u);
        else if (t.hp) {
          const gap = building(t) ? D.length(u, hitSpot(t, u)) - B.cell * 0.5 : D.length(u, t) - threat(t);
          if (gap <= stats.reach + 0.19) hurt(r, t, n, "strike", u);
        }
      }
    }
    if (a.t >= a.span) {
      u.action = null;
      if (!foe && u.special > 0) {
        u.clock = 0;
        u.special--;
      }
    }
  }
  function advance(u, point, speed, dt) {
    const dx = point.x - u.x,
      dz = point.z - u.z;
    const d = hypot(dx, dz);
    if (d < 1e-5) {
      idle(u);
      return true;
    }
    const stride = min(d, speed * dt);
    u.moved += stride;
    u.speed = stride / dt;
    u.vx = (u.speed * dx) / d;
    u.vz = (u.speed * dz) / d;
    u.x += (dx * stride) / d;
    u.z += (dz * stride) / d;
    u.yaw = atan2(dx, dz);
    return d - stride < 1e-5;
  }
  function climb(u, h, dt) {
    u.climb = Math.sign(h - u.y);
    const n = min(abs(h - u.y), dt * 3.85);
    u.y += n * u.climb;
    if (abs(u.y - h) < 1e-6) u.climb = 0;
    idle(u);
  }
  function approach(r, u, to, upper) {
    const p = D.stand(r, u, to, upper),
      node = to + (upper ? B.size : 0);
    if (abs(u.y - p.y) < 0.01) return { node, via: [p], post: upper ? to : -1 };
    const up = p.y > u.y,
      post = up ? to : u.at;
    const high = r.by.get(post),
      side = B.point(up ? u.at : to);
    if (!high?.post) return { node, via: [p], post: -1 };
    const wall = high.k === 16,
      dist = wall ? 1.324 : 0.89;
    const dx = wall ? (side.x - high.x) / B.cell : high.post.dx;
    const dz = wall ? (side.z - high.z) / B.cell : high.post.dz;
    const x = high.post.x + dx * dist,
      z = high.post.z + dz * dist;
    return { node, post, via: [{ x, z, y: u.y }, { x, z, y: p.y, yaw: atan2(-dx, -dz) }, p] };
  }
  function march(r, u, dt) {
    const to = u.path[0],
      high = u.upper[0];
    if (high && !D.site(r, to)?.supplied) {
      // The planned landing has collapsed. Do not let a soldier walk
      // on an invisible floor or finish a ladder above the rubble.
      if (!u.leg || u.leg.post === to) {
        if (!D.site(r, to) && D.length(u, B.point(to)) < B.cell * 0.5) D.station(r, u, to);
        else D.station(r, u, u.at);
        return;
      }
    }
    u.next = to;
    const leg = (u.leg ??= approach(r, u, to, high));
    u.post = leg.post;
    const point = leg.via[0];
    if (point.yaw != null) {
      u.yaw = point.yaw;
      climb(u, point.y, dt);
      if (u.climb) return;
    } else {
      u.climb = 0;
      if (!advance(u, point, heroStats[u.role].speed / D.toll(r, to), dt)) return;
    }
    u.y = point.y;
    leg.via.shift();
    if (leg.via.length) return;
    u.at = to;
    u.next = -1;
    u.post = high ? to : -1;
    u.leg = null;
    u.path.shift();
    u.upper.shift();
    if (!u.path.length) {
      idle(u);
      D.face(r, u);
    }
  }
  const living = (e) => e.hp > 0;
  const distance = (u, p) => (building(p) ? D.length(hitSpot(p, u), u) : D.length(p, u));
  function covered(r, u, target) {
    const kind = u.side === "place" ? "fire" : "bolt";
    const shot = line(u, kind, aim(u, target, kind));
    return !!Cover.intercept(r, shot, shot.flight);
  }
  function aimGuard(r, u) {
    if (u.role === 1) {
      const options = r.sites.concat(r.guards);
      const p = closest(
        options,
        (e) => e.hp && e.hp < e.max && e !== u && distance(u, e) < reach(u),
        (e) =>
          (e.at === (r.lots[u.focus]?.at ?? u.focus) ? -2 : 0) + (e === r.core ? -0.3 : 0) + e.hp / e.max
      );
      if (p) return p;
    }
    return closest(
      r.foes,
      (e) => living(e) && D.length(e, u) <= reach(u) + threat(e) && (u.role !== 0 || !covered(r, u, e)),
      (e) =>
        e.id === u.target
          ? -100
          : D.length(e, u) * 0.73 + D.length(e, r.core) * 0.32 - (e.kind === 1 ? 1.2 : 0)
    );
  }
  function defend(r, u, dt) {
    if (!u.hp || u.stun) return;
    if (u.path.length) {
      march(r, u, dt);
      return;
    }
    if (u.action) {
      work(r, u, dt);
      return;
    }
    if (u.clock > 0) return;
    const p = aimGuard(r, u);
    if (p) strike(r, u, p);
    else u.special = 0;
  }
  function order(r, u) {
    if (r.phase !== "live" || !u?.hp || u.cooldown > 0 || u.path.length || u.stun) return false;
    if (!u.role) {
      const p = aimGuard(r, u);
      if (!p) return false;
      u.special = 3;
      if (!u.action) strike(r, u, p, 1);
    } else if (u.role === 1) {
      let changed = false;
      for (const p of r.sites.concat(r.guards)) {
        if (distance(u, p) <= 7.2 && repair(r, p, building(p) ? 48 : 29, u)) changed = true;
      }
      if (!changed) return false;
    } else {
      const near = r.foes.filter((p) => p.hp && D.length(p, u) < 4.83);
      if (!near.length) return false;
      for (const p of near) {
        hurt(r, p, 28 * r.boost, "strike", u);
        p.stun = p.kind === 2 ? 0.76 : 1.84;
        p.action = null;
        idle(p);
      }
      event(r, u, "knock", near.length, "order");
    }
    u.used++;
    u.cooldown = heroStats[u.role].reload;
    event(r, u, "ability", u.role, "order");
    return true;
  }
  function tower(r, s) {
    if (!s.hp || !s.active || s.clock) return;
    const e = closest(
      r.foes,
      (p) => p.hp && D.length(p, s) < 17.94 && !covered(r, s, p),
      (p) => D.length(p, s) + D.length(p, r.core) * 0.4
    );
    if (!e) return;
    launch(r, s, "fire", aim(s, e, "fire"), max(7, round(20 * r.boost)));
    s.clock = 2.7 * max(1, r.towers / (1 + r.guards.length * 0.5));
  }
  // The encounter follows the same field displayed in the planning
  // overlay. Troops cannot enter a solid cell until its owner is gone.
  function marchLine(r, e) {
    if (e.landing) return e.at;
    if (e.at === B.gate) return B.gate;
    if (e.next >= 0) return e.next;
    return D.field(r, e.kind).step[e.at];
  }
  function bit(r, e, next) {
    if (next < 0) return r.core;
    const obstacle = D.blocked(r, next);
    if (obstacle) return obstacle;
    if (next === B.gate) return r.core;
    return null;
  }
  function aimFoe(r, e, next) {
    const siege = e.kind === 1;
    const obstruction = bit(r, e, next);
    const near = closest(
      r.guards,
      (u) => {
        if (!u.hp || (!siege && u.y > 0.71)) return false;
        if (!siege && u.at !== e.at && u.at !== next && !B.options[e.at].includes(u.at)) return false;
        const d = D.length(e, u);
        if (d > enemyStats[e.kind].reach + threat(u)) return false;
        return !obstruction || siege || u.at !== next;
      },
      (u) => D.length(e, u) - (u.role === 2 ? 5 : 0)
    );
    // After a third actual release the shell carrier pushes forward,
    // unless a nearby sentry or a solid next cell forces it to fire.
    if (siege && e.shift > 0) {
      if (!obstruction && (!near || D.length(e, near) > 3.72)) return null;
      e.shift = 0;
    }
    if (near) return near;
    if (siege) {
      return closest(
        r.sites,
        (p) => p.hp && D.length(hitSpot(p, e), e) <= enemyStats[e.kind].reach,
        (p) => D.length(p, e) * 0.32 + (p === r.core ? -9 : p.active ? -6 : p === obstruction ? -3 : 0)
      );
    }
    if (
      obstruction &&
      D.length(hitSpot(obstruction, e), e) <= enemyStats[e.kind].reach + B.cell * 0.5 - 0.13
    )
      return obstruction;
    return null;
  }
  function space(r, e, next, speed, dt) {
    // Queue at a busy breach, but never deadlock two equal-priority
    // arrivals on a merge. Lateral motion is confined to the approach.
    const d = D.length(next, e) || 1,
      dx = (next.x - e.x) / d,
      dz = (next.z - e.z) / d;
    let stride = speed * dt;
    for (const p of r.foes) {
      if (p === e || !p.hp) continue;
      const limit = threat(p) + threat(e) + 0.08;
      const x = p.x - e.x,
        z = p.z - e.z;
      if (abs(x) > limit + 0.32 || abs(z) > limit + 0.32) continue;
      const along = x * dx + z * dz,
        cross = abs(z * dx - x * dz);
      if (along <= 0 || cross >= limit) continue;
      if (p.id > e.id && !p.action && along < 0.66) continue;
      const safe = along - Math.sqrt(limit * limit - cross * cross);
      stride = min(stride, max(0, safe));
    }
    if (stride < 1e-4) e.noProgress += dt;
    else e.noProgress = 0;
    return e.noProgress < 0.69 ? stride / dt : min(1.4, speed * 0.59);
  }
  function raid(r, e, dt) {
    if (!e.hp || e.stun) return;
    if (e.action) {
      work(r, e, dt);
      return;
    }
    const at = marchLine(r, e);
    const t = aimFoe(r, e, at);
    if (t) {
      if (!e.clock) strike(r, e, t);
      else idle(e);
      return;
    }
    if (at < 0) {
      idle(e);
      return;
    }
    e.next = at;
    const p = B.point(at),
      speed = (enemyStats[e.kind].speed * (e.snared ? (e.kind === 2 ? 0.52 : 0.28) : 1)) / D.toll(r, at);
    const arrived = advance(e, p, space(r, e, p, speed, dt), dt);
    if (e.shift > 0) e.shift = max(0, e.shift - e.speed * dt);
    if (e.landing) {
      const t = min(1, max(0, (B.cell - D.length(p, e) - 0.45) / 1.31));
      e.y = -0.74 + (D.foot + 0.74) * t * t * (3 - 2 * t);
    }
    if (arrived) {
      e.at = at;
      e.landing = false;
      e.next = -1;
    }
  }
  function assign(r, u, at) {
    const p = D.path(r, u, at);
    if (!p) return false;
    if (r.phase === "plan") {
      D.station(r, u, p.goal);
      u.post = u.y > 1 ? p.goal : -1;
      u.climb = 0;
    } else {
      u.target = -1;
      u.next = p.route[0] ?? -1;
      u.upper = p.upper;
      u.goal = p.goal;
      u.path = p.route.slice();
      u.action = null;
      idle(u);
    }
    u.focus = at;
    return true;
  }
  function step(r, dt) {
    r.time += dt;
    r.clock += dt;
    r.events = r.events.filter((e) => r.time - e.time < 1.21);
    r.foes = r.foes.filter((e) => e.hp || e.down < 1.19);
    while (r.waiting.length && r.waiting[0].stamp <= r.clock + eps) land(r, r.waiting.shift());
    for (const s of r.sites) {
      old(s, dt);
      if (s.turn) s.turn = max(0, s.turn - dt);
      if (s.active) tower(r, s);
    }
    for (const u of r.guards) old(u, dt);
    for (const e of r.foes) old(e, dt);
    bombard.step(r, dt, event, hurt);
    for (const u of r.guards) defend(r, u, dt);
    for (const e of r.foes) raid(r, e, dt);
    shots(r, dt);
    // Breached cells invalidate immediately. Gradual attrition can
    // change the preferred approach for subsequent groups as well.
    if (r.time >= r.reprice) {
      r.reprice = r.time + 0.68;
      r.fields.clear();
    }
    if (r.clock >= 180) r.phase = "lost";
    return (
      r.phase === "live" &&
      !r.waiting.length &&
      !r.foes.some(living) &&
      !r.shots.length &&
      !bombard.waiting(r)
    );
  }
  return { bombard, heroStats, enemyStats, reach, guard, turn, repair, order, assign, step, event };
})();
if (typeof module !== "undefined") module.exports = FrostSallySkirmish;
