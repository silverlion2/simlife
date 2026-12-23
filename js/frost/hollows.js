"use strict";
// Residents of the drowned district. Casts lock to a world-space shape
// before animating. Every warning and resolution uses that exact shape.
const FrostHollows = (() => {
  const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const { distance: dist } = C,
    angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const pi = Math.PI,
    tau = 2 * pi;
  const names = ["牵链潜夫", "提灯修女", "骨节蠹", "铁契司库", "赤铜炉主", "长明使"];
  const titles = [
    "牵魂钩",
    "散烛",
    "穿街",
    "横镰",
    "金锤坠",
    "烫印",
    "卸压",
    "熔流",
    "铸刃",
    "扇羽",
    "空心蚀",
    "逐光",
    "潮隙",
  ];
  const tip = [
    "钩链会把你拉到近处。横移到钩索之外，或朝潜夫精准架挡。",
    "举灯照出扇形后，射出三枚磷火。柱子能截住磷火，可以逐枚架挡。",
    "脊甲压低后会沿预告轨迹冲刺。站在柱前诱它冲来，侧闪后趁它撞晕再近身。",
    "感应到金锤坠地的第一声就离开印记，后续烫印锁定旧位置。横镰能用架挡接下，也会被石柱卡住。",
    "卸压冲击只打内圈，熔流沿六道管路喷出。躲到管路之间，冲锋时引它撞墙。",
    "长明使合拢羽冠时贴身，空心蚀会留下安全内圈。逐光锁定位置后横移。",
  ];
  const atlas = [[0], [1], [2], [3, 4, 0, 5], [6, 7, 8, 7], [9, 10, 11, 12]];
  const stats = [
    // life, pace, pursuit, preferred range, recovery
    [128, 2.43, 11, 6.67, 1.84],
    [85, 2.06, 12, 8.43, 1.957],
    [107, 3.95, 12.6, 6.21, 1.796],
    [1160, 2.87, 15, 3.76, 1.58],
    [1323, 2.451, 15, 4.02, 1.69],
    [1498, 3.197, 17, 7.61, 1.528],
  ];
  const lens = [0.844, 0.735, 0.664, 0.798, 1.124, 1.233, 1.251, 1.415, 0.843, 1.08, 1.502, 1.184, 1.47];
  const damage = [15, 13, 16, 23, 27, 17, 26, 22, 24, 13, 35, 28, 19];
  const temper = ["", "盐盾", "灯火", "濒死"];
  const iron = ["靠近背后或先打破韧性", "阵亡后会原地爆燃", "生命低于一半时出手变快"];
  const shape = (a, dist, yaw = a.angle) => ({
    x: a.x + Math.sin(yaw) * dist,
    z: a.z + Math.cos(yaw) * dist,
  });
  function unit(run, room, hollow, x, z, index, elite = 0) {
    const boss = hollow >= 3;
    const [life] = stats[hollow];
    const max = Math.round(
      life *
        (1 + run.floor * 0.981) *
        (1 + (run.rank - 1) * 0.416) *
        (elite ? 1.81 : 1) *
        (run.hard & 1 ? 1.25 : 1),
    );
    const angle = Math.atan2(room.x - x, room.z - z);
    return {
      kind: boss ? 2 : hollow === 1 ? 1 : 0,
      hollow,
      elite,
      pack: room.id,
      angle,
      home: { x, z },
      x,
      z,
      hp: max,
      max,
      turn: 0,
      phase: 0,
      patrol: index * 0.691,
      cool: (boss ? 0.831 : 0.514) + 0.162 * index,
      stun: 0,
      flash: 0,
      swing: 0,
      walk: 0,
      awake: false,
      order: /** @type {any} */ (null),
      last: /** @type {any} */ (null),
      recover: 0,
      cycle: 0,
      roused: 0,
      moveSpeed: 0,
    };
  }
  function ray(map, p, yaw, range, r) {
    let len = 0;
    const steps = Math.ceil(range / 0.086);
    for (let i = 1; i <= steps; i++) {
      const t = (range * i) / steps,
        q = shape(p, t, yaw);
      if (!C.inside(map, q.x, q.z, 0.256)) break;
      len = t;
    }
    return { shape: "ray", x: p.x, z: p.z, angle: yaw, length: len, r };
  }
  function track(g, e, yaw, range, r) {
    const map = g.delve.map;
    const body = P.profile(g, e)[0] * 0.874;
    const wall = C.sweep(map, e, yaw, range, body);
    const travel = wall ? wall.distance : range;
    const q = ray(map, e, yaw, Math.min(range, travel + body), r);
    return { ...q, wall, travel: Math.min(travel, q.length), range };
  }
  // Once a sickle hits the pillar or the portcullis the remainder of
  // the sweep is safe. Sample less than a hand's width along its tip.
  function cleave(g, e, yaw) {
    const span = 1.716,
      r = 3.94;
    const q = arc(e, yaw, span, r);
    const n = Math.ceil((2 * span * r) / 0.081);
    for (let i = 0; i <= n; i++) {
      const offset = (i / n) * 2 * span;
      const end = shape(e, r, yaw - span + offset);
      const block = P.obstacle(g, e, end);
      if (block) return { ...q, extent: offset, block };
    }
    return q;
  }
  function ring(center, r, inner = 0) {
    return { shape: "ring", x: center.x, z: center.z, r, inner };
  }
  function arc(e, angle, span, r) {
    return { shape: "arc", x: e.x, z: e.z, angle, span, r };
  }
  function covers(q, h) {
    const x = h.x - q.x,
      z = h.z - q.z;
    const d = x * Math.sin(q.angle) + z * Math.cos(q.angle);
    if (q.shape === "ray")
      return d >= -0.085 && d <= q.length && Math.abs(x * Math.cos(q.angle) - z * Math.sin(q.angle)) <= q.r;
    const w = Math.hypot(x, z);
    if (q.shape === "ring") return w <= q.r && w >= q.inner;
    if (w > q.r) return false;
    if (q.extent != null) {
      const other = q.angle - q.span + q.extent * 0.5;
      return (
        q.extent > 0 &&
        (w < 0.022 || x * Math.sin(other) + z * Math.cos(other) >= Math.cos(q.extent * 0.5) * w)
      );
    }
    return w < 0.022 || d >= Math.cos(q.span) * w;
  }
  // Both the warning rays and the missiles use the same locked fan. Preserve
  // its origin if another enemy pushes the caster during the final frames.
  function volley(id, mark, fierce) {
    if (id !== 1 && id !== 9) return [];
    const n = id === 1 ? 3 : fierce ? 11 : 7;
    const span = mark.span - 0.11;
    return Array.from({ length: n }, (_, i) => ({
      angle: mark.angle + span * ((2 * i) / (n - 1) - 1),
      r: id === 1 ? 0.476 : 0.514,
      limit: mark,
    }));
  }
  function telegraph(g, e, id) {
    const yaw = angle(e, g.h),
      s = g.delve.map,
      h = g.h,
      mark = { x: h.x, z: h.z };
    const marks = [];
    const chain = (yaw, n, step, r) => {
      for (let i = 0; i < n; i++) {
        const p = shape(e, step * (i + 1), yaw);
        if (!C.line(s, e, p)) break;
        marks.push(ring(p, r));
      }
    };
    const fierce = e.phase > 0;
    switch (id) {
      case 0:
        marks.push(ray(s, e, yaw, 8.5, 0.853));
        break;
      case 1:
        marks.push(arc(e, yaw, 0.518, 9.25));
        break;
      case 2:
        marks.push(track(g, e, yaw, 7.43, 1.047));
        break;
      case 3:
        marks.push(cleave(g, e, yaw));
        break;
      case 4:
        marks.push(ring(mark, fierce ? 3.78 : 3.124));
        break;
      case 5:
        chain(yaw, 5, 2.19, 1.71);
        if (fierce) for (const k of [-1, 1]) chain(yaw + 0.71 * k, 4, 2.32, 1.46);
        break;
      case 6:
        marks.push(ring(e, 5.139));
        break;
      case 7: {
        const n = fierce ? 8 : 6;
        for (let i = 0; i < n; i++) marks.push(ray(s, e, yaw + (tau * i) / n, 11, 0.861));
        break;
      }
      case 8:
        marks.push(track(g, e, yaw, 9.683, 1.739));
        break;
      case 9:
        marks.push(arc(e, yaw, 1.42, 14.23));
        break;
      case 10:
        marks.push(ring(e, 14.681, fierce ? 2.831 : 3.479));
        break;
      case 11:
        for (let i = -1; i <= 1; i++) marks.push(ray(s, e, yaw + i * 0.524, 14.176, 1.033));
        break;
      case 12: {
        marks.push(ring(mark, 2.73));
        for (let i = 0; i < 6; i++) {
          const p = shape(mark, 5.166, yaw + (tau * i) / 6);
          if (C.inside(s, p.x, p.z)) marks.push(ring(p, 1.631));
        }
        break;
      }
    }
    const max = lens[id] * (fierce ? 0.833 : 1);
    return {
      id,
      x: e.x,
      z: e.z,
      angle: yaw,
      t: max,
      max,
      marks,
      flights: volley(id, marks[0], fierce),
      source: e,
    };
  }
  function begin(g, e, id) {
    e.order = telegraph(g, e, id);
    e.angle = e.order.angle;
    e.cycle++;
    e.walk = 0;
    e.last = null;
    g.emit("hollowWind", e.order);
  }
  // Flame puddles and timed vents are created once. A rolled or
  // already consumed hazard never gets a second chance on recovery.
  function pool(g, p, r, t, dmg, kind = 0) {
    const trap = { ...ring(p, r), t, max: t, dmg, kind };
    g.delve.fields.push(trap);
    g.emit("hollowTrap", trap);
    return trap;
  }
  function fields(g, dt) {
    const d = g.delve,
      h = g.h;
    if (d.pull) {
      const k = d.pull;
      if (h.dash > 0 || k.t <= 0 || g.art.assault) d.pull = null;
      else {
        const n = Math.min(dt, k.t) / k.t;
        g.moveBy(h, (k.x - h.x) * n, (k.z - h.z) * n);
        k.t -= dt;
      }
    }
    for (const p of d.fields) {
      if ((p.t -= dt) > 0) continue;
      g.emit("trapBurst", p);
      if (!g.result && covers(p, h) && C.line(d.map, p, h, 0.07)) g.hurt(p.dmg, p, "spell");
    }
    d.fields = d.fields.filter((o) => o.t > 0);
  }
  function stop(g, e) {
    if (!e.order && !e.sweep) return;
    e.sweep = null;
    e.order = null;
    e.recover = 0;
    e.cool = 0.754;
    g.emit("hollowStop", e);
  }
  function contact(g, e, k) {
    if (k.broken || k.lethal || (e.kind !== 2 && e.stun > 0)) {
      stop(g, e);
      e.rush = null;
    }
    if (!k.lethal) return;
    if (e.elite === 2) pool(g, e, 3.762, 1.17, 21, 1);
  }
  function release(g, e) {
    const o = e.order,
      id = o.id,
      boss = e.kind === 2,
      h = g.h,
      run = g.delve,
      map = run.map;
    e.last = o;
    e.order = null;
    e.swing = e.recover = boss ? 0.63 : 0.417;
    e.cool = stats[e.hollow][4] * (e.phase ? 0.778 : 1);
    g.emit("hollowCast", o);
    if (id === 1 || id === 9) {
      const speed = (id === 1 ? 6.416 : 7.523) * (run.hard & 4 ? 1.23 : 1);
      for (const { angle, r, limit } of o.flights) g.fire(e, angle, speed, { r, limit, left: limit.r });
      return;
    }
    if (id === 3) {
      o.progress = 0;
      e.sweep = { o, span: e.phase ? 0.247 : 0.292, age: 0, x: h.x, z: h.z, struck: false };
      return;
    }
    if (id === 2 || id === 8) {
      e.rush = { o, age: 0, life: id === 2 ? 0.361 : 0.43, struck: false, x: h.x, z: h.z, cover: 0 };
      return;
    }
    // Multiple overlapping branches of one attack can only hit once.
    const landed = o.marks.some((q) => covers(q, h) && C.line(map, q, h, 0.063));
    if (landed) {
      const before = h.hp,
        covered = g.art.guard > 0 && Math.cos(h.angle - angle(h, e)) >= 0.058;
      if (id === 0) {
        // Once the hook meets a shield it can only return from that
        // position, even if the defender immediately moves away.
        const reach = Math.min(covered ? 0.56 : 0.21, dist(e, h) * 0.43);
        o.intercept = { ...shape(h, -reach, o.angle), covered };
      }
      g.hurt(damage[id], e, id === 0 ? "claw" : "spell", e);
      if (
        id === 0 &&
        h.hp > 0 &&
        h.hp < before &&
        !covered &&
        e.hp > 0 &&
        dist(e, h) > 2.2 &&
        !g.art.assault
      ) {
        o.caught = true;
        run.pull = { ...shape(e, 1.871, angle(e, h)), t: 0.279 };
        g.lock = g.target = null;
        run.path = [];
        g.emit("chainPull", e);
      }
    }
    if (id === 4 && e.phase) for (const m of o.marks) pool(g, m, 2.268, 0.85, 15);
  }
  // One angular clock for the sickle, the hot edge on the flagstones
  // and the damage test. Centre of the arc is reached at half a stroke.
  function blade(mark, progress) {
    const t = Math.max(0, Math.min(1, progress));
    return mark.angle + mark.span * (2 * t * t * (3 - 2 * t) - 1);
  }
  function sweep(g, e, dt) {
    const s = e.sweep,
      h = g.h,
      o = s.o,
      q = o.marks[0];
    const start = s.age / s.span;
    s.age = Math.min(s.age + dt, s.span);
    const end = s.age / s.span;
    const a = blade(q, start),
      b = blade(q, end);
    const stop = q.block ? q.angle - q.span + q.extent : Infinity;
    o.progress = end;
    if (!s.struck) {
      // Sample both the moving defender and edge. The distance between
      // samples is bounded by a fraction of the contact radius at the tip.
      const n = Math.max(1, Math.ceil(((b - a) * q.r + dist(s, h)) / 0.087));
      for (let i = 0; i <= n; i++) {
        const k = i / n,
          point = { x: s.x + k * (h.x - s.x), z: s.z + k * (h.z - s.z) };
        if (!covers(q, point)) continue;
        const at = start + (end - start) * k;
        const yaw = blade(q, at);
        if (yaw >= stop) break;
        const x = point.x - q.x,
          z = point.z - q.z;
        if (
          x * Math.sin(yaw) + z * Math.cos(yaw) < -0.03 ||
          Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) > 0.232
        )
          continue;
        if (!C.line(g.delve.map, q, point, 0.059)) continue;
        s.struck = true;
        const before = g.art.parried;
        g.hurt(damage[3], e, "claw", e);
        if (g.art.parried > before) {
          o.checked = o.progress = at;
          e.sweep = null;
          e.cool += 0.477;
          g.emit("hollowCheck", o);
        }
        break;
      }
    }
    s.x = h.x;
    s.z = h.z;
    if (q.block && b + 1e-8 >= stop) {
      let lo = start,
        hi = end;
      for (let i = 0; i < 13; i++) {
        const u = (lo + hi) * 0.5;
        if (blade(q, u) < stop) lo = u;
        else hi = u;
      }
      o.checked = o.progress = lo;
      e.sweep = null;
      e.cool += 0.377;
      P.clash(g, q.block, stop, 2, true);
      P.kick(e, stop - pi / 2, 2.233, -1.073, -0.461, P.profile(g, e)[1]);
      g.emit("hollowCheck", o);
      return;
    }
    if (end >= 1) e.sweep = null;
  }
  function rush(g, e, dt) {
    const a = e.rush,
      o = a.o,
      q = o.marks[0],
      d = g.delve,
      h = g.h;
    const old = { x: e.x, z: e.z };
    const until = 1 - Math.sqrt(Math.max(0, 1 - q.travel / q.range));
    const prev = a.age;
    a.age = Math.min(until * a.life, prev + dt);
    const k = a.age / a.life;
    const distance = q.range * k * (2 - k);
    const p = shape(q, distance);
    a.cover = q.length > 0 ? Math.min(1, distance / q.length) : 0;
    const part = dt > 0 ? Math.min(1, (a.age - prev) / dt) : 0;
    const dx = p.x - e.x,
      dz = p.z - e.z;
    let parried = false;
    C.move(d.map, e, dx, dz);
    // Solve relative motion so a sidestep or a low frame rate cannot
    // put either body through the other between two simulation steps.
    if (!a.struck) {
      const sx = e.x - old.x,
        sz = e.z - old.z;
      const hx = (h.x - a.x) * part,
        hz = (h.z - a.z) * part;
      const steps = Math.max(1, Math.ceil(Math.hypot(sx - hx, sz - hz) / 0.074));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const foot = { x: old.x + sx * u, z: old.z + sz * u };
        const hero = { x: a.x + hx * u, z: a.z + hz * u };
        if (dist(foot, hero) > q.r || !covers(q, hero) || !C.line(d.map, foot, hero, 0.069)) continue;
        a.struck = true;
        const before = g.art.parried;
        e.x = foot.x;
        e.z = foot.z;
        g.hurt(damage[o.id], o, o.id === 2 ? "claw" : "spell", e);
        if (g.art.parried > before) {
          parried = true;
          o.checked = (prev + (a.age - prev) * u) / a.life;
          g.emit("hollowCheck", o);
        } else if (!g.result && e.hp > 0 && e.rush && e.stun <= 0) {
          e.x = old.x + sx;
          e.z = old.z + sz;
        }
        break;
      }
    }
    a.x = h.x;
    a.z = h.z;
    if (!e.rush || e.hp <= 0 || g.result || parried || e.stun > 0) {
      e.rush = null;
      return;
    }
    if (a.age >= until * a.life) {
      e.rush = null;
      if (q.wall) {
        const speed = ((2 * q.range) / a.life) * (1 - k);
        if (P.crash(g, e, q.wall, speed * Math.sin(q.angle), speed * Math.cos(q.angle))) {
          o.crash = q.wall;
          g.emit("hollowCrash", e);
        }
      }
      if (o.id === 8 && e.phase)
        for (let i = 1; i <= 3; i++) {
          const t = q.range * 0.24 * i;
          if (t <= distance + 0.001) pool(g, shape(q, t), 1.661, 0.92, 16);
        }
    }
  }
  const guard = (e, origin) =>
    e.elite === 1 && !(e.breach > 0) && !(e.stun > 0) && Math.cos(e.angle - angle(e, origin)) > 0.27
      ? 0.54
      : 1;
  function step(g, e, dt) {
    const run = g.delve,
      map = run.map,
      h = g.h,
      role = e.hollow;
    const boss = role >= 3;
    if (e.recover > 0) e.recover = Math.max(0, e.recover - dt);
    if (e.stun > 0 || g.intro > 0) {
      if (e.stun > 0) {
        stop(g, e);
        e.rush = null;
      }
      return;
    }
    if (e.sweep) return sweep(g, e, dt);
    if (e.rush) return rush(g, e, dt);
    if (e.order) {
      if ((e.order.t -= dt) <= 0) release(g, e);
      return;
    }
    const [, speed, alert, range] = stats[role];
    const gap = dist(h, e),
      sight = gap < 17 && C.line(map, e, h, 0.139);
    const pace = run.hard & 4 ? 1.18 : 1;
    const unit = run.stations[e.pack];
    if (!e.awake && (e.hp < e.max || (sight && gap < alert) || unit.alert)) {
      e.awake = unit.alert = true;
      g.emit("hollowAlert", e);
    }
    if (!e.awake) {
      e.patrol += dt;
      if (role >= 3) return;
      const to = shape(e.home, 0.921, e.patrol * 0.573);
      const dir = angle(e, to);
      if (C.inside(map, to.x, to.z)) {
        C.move(map, e, Math.sin(dir) * dt * 0.55, Math.cos(dir) * dt * 0.55);
        e.angle = dir;
        e.walk += dt * 4.37;
      }
      return;
    }
    if ((boss || e.elite === 3) && !e.phase && e.hp < e.max * 0.496) {
      e.phase = 1;
      e.cool = 0.47;
      g.emit("hollowFury", e);
    }
    const active = e.phase ? 1.214 : 1;
    e.cool -= dt;
    if (e.recover > 0) return;
    const attack = atlas[role][e.turn % atlas[role].length];
    const desired =
      attack === 0
        ? 7.17
        : attack === 3
          ? 3.702
          : attack === 4 || attack === 5
            ? 9.77
            : attack === 6
              ? 4.69
              : attack === 7 || attack === 8
                ? 8.23
                : range;
    const walking = !sight || gap > desired;
    if (walking) {
      const to = C.steer(map, e, h);
      if (to) {
        e.angle = angle(e, to);
        const n = Math.min(dist(e, to), dt * speed * pace * active);
        C.move(map, e, Math.sin(e.angle) * n, Math.cos(e.angle) * n);
        e.walk += n * 3.376;
      }
    } else {
      e.angle = angle(e, h);
      if (e.cool <= 0) {
        e.turn++;
        begin(g, e, attack);
        return;
      }
      if (gap < 1.517 && role === 0 && e.cool < 0.912) {
        e.cool += 0.529;
        I.prepare(g, e);
        return;
      }
      if ((role === 0 || role === 2 || boss) && gap > 2.13) {
        const n = dt * speed * 0.444 * active;
        C.move(map, e, Math.sin(e.angle) * n, Math.cos(e.angle) * n);
        e.walk += n * 3.674;
      }
    }
    for (const other of g.enemies) {
      if (e === other || other.hp <= 0 || dist(e, other) > (boss || other.kind === 2 ? 1.95 : 1.218))
        continue;
      const a = angle(other, e);
      C.move(map, e, Math.sin(a) * dt * 0.961, Math.cos(a) * dt * 0.961);
    }
  }
  return {
    names,
    titles,
    tip,
    atlas,
    stats,
    temper,
    iron,
    unit,
    ring,
    ray,
    covers,
    blade,
    begin,
    telegraph,
    pool,
    fields,
    guard,
    contact,
    stop,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostHollows;
