"use strict";
// Helm orders are sampled on a 60 Hz clock. The renderer is an observer.
// Hull lengths, current vectors and shot radii all use chart metres.
const FrostHelm = (() => {
  const S = typeof module !== "undefined" ? require("./seaway") : FrostSeaway;
  const H = typeof module !== "undefined" ? require("./leadline") : FrostLeadline;
  const G = typeof module !== "undefined" ? require("./gunnery") : FrostGunnery;
  const { distance, bearing, turn, clamp } = H;
  const { max, min, cos, sin, PI, hypot } = Math;
  const step = 1 / 60;
  const easing = (a, b, k) => a + (b - a) * min(1, k);
  const eps = 0.00000001;
  const labels = {
    rescue: "靠近落水者",
    home: "驶回霜港",
    horn: "靠近雾钟，鸣钟应答",
    ice: "鸣钟震开薄冰",
    dock: "驶入泊位",
    gate: "穿过浮标",
    escort: "护送松果号",
    lock: "炮击两岸绞机",
    fight: "击毁守船炮位",
    board: "靠上沉锚号",
  };
  const reasons = {
    escort: "松果号沉没",
    reef: "触礁进水",
    ice: "浮冰撞破船壳",
    mine: "触碰浮雷",
    arc: "船桅遭雷击",
    cannon: "被炮火击沉",
    chain: "撞上铁索",
    ram: "舰首冲撞",
    tide: "遭遇沉锚号的回潮浪",
  };
  const hints = {
    escort: "守在松果号身旁。适时鸣钟，既可拦截炮弹，也可帮它补船。",
    reef: "松帆压舵，刹住船头再倒车脱离。",
    ice: "鸣钟能在一段时间内震开附近的浮冰。",
    mine: "靠近之前鸣钟或用转炮扫除浮雷。",
    arc: "雷光瞄准前方时，松帆急转或疾帆冲过。",
    cannon: "落炮前挪出红圈。也可以在炮弹接近时鸣钟，反弹炮火。",
    chain: "离铁索稍远一些，先用转炮击毁两边绞机。",
    ram: "把船横过来，从目标侧面开炮。",
    tide: "听见两声短哨后，开疾帆越过浪环，也能贴浪鸣钟。",
  };
  function hull(x, z, angle, max) {
    return {
      x,
      z,
      angle,
      max,
      hp: max,
      vx: 0,
      vz: 0,
      speed: 0,
      rudder: 0,
      turning: 0,
      throttle: 0,
      inv: 0,
      lean: 0,
      bob: 0,
      crash: 0,
    };
  }
  function create(g, chapter, rank = 1) {
    const s = g.s;
    if (!g.town || g.result || !S.can(s, chapter, rank) || (chapter === S.last && s.pilot.moored))
      return null;
    const map = H.chart(chapter, rank);
    const ship = s.saga.ship,
      proa = s.pilot.proa;
    const b = hull(map.start[0], map.start[1], map.start[2], 100 + ship * 8);
    const friend = map.escort ? hull(map.escort[0], map.escort[1], 0, 104 + ship * 7) : null;
    return {
      map,
      chapter,
      rank,
      source: s.pilot,
      crew: S.crew(s),
      ship,
      proa,
      flag: ship ? s.saga.flag : 2,
      crest: ship ? s.saga.crest : 0,
      boat: b,
      escort: friend,
      pulse: proa === 3 ? 19 : 15.2,
      ticks: 0,
      accum: 0,
      current: H.drift(map, b),
      wind: H.wind(map, 0),
      tide: 0,
      won: false,
      paid: false,
      failed: "",
      harm: {},
      index: 0,
      started: false,
      go: /** @type {{x:number,z:number}|null} */ (null),
      bell: 0,
      pulsing: 0,
      gust: 0,
      windup: 0,
      signal: 0,
      reload: 0,
      lastGun: 0,
      ropes: 0,
      shield: 0,
      freeze: 0,
      strike: 4.8,
      bottles: 0,
      destroyed: 0,
      rounds: 0,
      deflected: 0,
      flight: 0,
      knots: 0,
      turns: 0,
      shots: [],
      storms: [],
      events: [],
      shore: 0,
      veil: 0,
      finale: 0,
    };
  }
  const finished = (r) => r.won || !!r.failed;
  const point = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);
  const mark = (r) => r.map.marks[r.index];
  function goal(r) {
    const m = mark(r);
    if (!m) return null;
    let target = m;
    if (m.type === "lock") {
      let d = Infinity;
      for (const e of r.map.guns)
        if (e.type === "winch" && e.at === m.i && e.hp && distance(e, r.boat) < d) {
          d = distance(e, r.boat);
          target = e;
        }
    } else if (m.type === "fight" || m.type === "board") target = r.map.guns[0];
    else if (m.type === "escort" && distance(r.boat, r.escort) > 19) target = r.escort;
    return {
      x: target.x,
      z: target.z,
      type: m.type,
      i: m.i,
      name: labels[m.type],
      range: radius(r, m),
      distance: distance(r.boat, target),
    };
  }
  function radius(r, m) {
    switch (m.type) {
      case "ice":
      case "horn":
        return r.pulse;
      case "rescue":
        return r.ropes > 0 ? 17 : 7.6;
      case "lock":
      case "fight":
        return 31;
      case "escort":
        return 18;
      case "board":
        return 10.2;
      case "gate":
        return 10;
      default:
        return 9;
    }
  }
  function complete(r, p) {
    G.emit(r, "mark", p, r.index, 0, { type: mark(r).type });
    r.index++;
    if (r.index >= r.map.marks.length) {
      r.won = true;
      G.emit(r, "arrive", r.boat, r.chapter);
    }
  }
  /** @param {{x:number,z:number}|null} p */
  function order(r, key, p = null) {
    if (!r || finished(r)) return false;
    const b = r.boat;
    if (key === "point") {
      if (!p || !point(p)) return false;
      r.go = { x: clamp(p.x, -r.map.x + 2, r.map.x - 2), z: clamp(p.z, -r.map.z + 2, r.map.z - 2) };
    } else if (key === "anchor") r.go = null;
    else if (key === "trim") {
      if (r.windup > 0) return false;
      r.gust = r.proa === 1 ? 3.45 : 2.45;
      r.windup = 8.4;
      G.emit(r, "gust", b, r.gust);
    } else if (key === "call") {
      if (!G.call(r)) return false;
    } else if (key === "bell") {
      if (!G.ring(r)) return false;
      const m = mark(r);
      if ((m.type === "horn" || m.type === "ice") && distance(b, m) <= radius(r, m) && H.clear(r.map, b, m)) {
        if (m.type === "ice") G.emit(r, "thaw", m, 4.3);
        complete(r, m);
      }
    } else return false;
    r.started = true;
    return true;
  }
  function adjust(r, dt, input) {
    const b = r.boat;
    let throttle = input.gas === 1 ? 1 : input.gas === -1 ? -1 : 0;
    let wheel = clamp(Number.isFinite(input.rudder) ? input.rudder : 0, -1, 1);
    let brake = !!input.brake;
    if (throttle || wheel || brake) r.go = null;
    if (r.go) {
      const far = distance(b, r.go),
        delta = turn(bearing(b, r.go) - b.angle);
      if (far <= 1.72) {
        r.go = null;
        brake = true;
      } else {
        throttle = clamp(far / 8, 0.3, 1) * clamp(1.28 - Math.abs(delta) * 0.8, 0, 1);
        wheel = clamp((delta - 0.23 * b.turning) * 1.8, -1, 1);
        brake = Math.abs(delta) > 1.55 || (far < 4 && b.speed > 3);
      }
    }
    if (r.gust > 0 && (brake || throttle < 0)) r.gust = 0;
    if (r.gust > 0) throttle = 1;
    if (brake) throttle = 0;
    b.rudder = easing(b.rudder, wheel, dt * 9.8);
    b.throttle = easing(b.throttle, throttle, dt * (brake ? 11 : 3.8));
    const rudder =
      (brake ? (r.proa === 1 ? 3.46 : 2.92) : 1.58 + 0.35 * min(1, b.speed * 0.23)) * (r.gust > 0 ? 0.78 : 1);
    b.turning = easing(b.turning, b.rudder * rudder, dt * (brake ? 11 : 6.8));
    b.angle = turn(b.angle + b.turning * dt);
    r.turns += Math.abs(b.turning) * dt;
    const sail = 6.79 + 0.18 * r.ship + cos(r.wind - b.angle) * 1.31;
    const speed = b.throttle * (b.throttle < 0 ? 3.61 : sail) * (r.gust > 0 ? 1.69 : 1);
    const current = H.drift(r.map, b);
    const vx = sin(b.angle) * speed + current.x,
      vz = -cos(b.angle) * speed + current.z;
    const traction = brake ? 7.2 : throttle === 0 ? 1.83 : 1.64;
    b.vx = easing(b.vx, vx, traction * dt);
    b.vz = easing(b.vz, vz, traction * dt);
    r.current = current;
    b.speed = hypot(b.vx, b.vz);
    b.lean = easing(b.lean, clamp(b.turning * b.speed * 0.011, -0.24, 0.24), dt * 3.25);
    const x = b.x,
      z = b.z;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    collide(r, b);
    r.flight += hypot(b.x - x, b.z - z);
    r.knots = max(r.knots, b.speed);
  }
  // Capsule around the keel. Contact removes only velocity into the
  // surface. Scraping along a bank is allowed, reversing always works.
  function push(r, b, p, why, hit = true) {
    if (Math.abs(p.x - b.x) > p.r + 3.5 || Math.abs(p.z - b.z) > p.r + 3.5) return;
    const fx = sin(b.angle),
      fz = -cos(b.angle);
    const along = clamp((p.x - b.x) * fx + (p.z - b.z) * fz, -1.55, 1.55);
    const dx = b.x + along * fx - p.x,
      dz = b.z + along * fz - p.z;
    const d = hypot(dx, dz),
      depth = p.r + 1.47 - d;
    if (depth <= 0) return;
    const nx = d > eps ? dx / d : fx,
      nz = d > eps ? dz / d : fz;
    b.x += nx * (depth + 0.001);
    b.z += nz * (depth + 0.001);
    const v = (b.vx - (p.dx || 0)) * nx + b.vz * nz;
    if (hit && (v < -3.36 || why === "ice") && b.crash <= 0) {
      G.hurt(r, b, why === "ice" ? 13 : clamp(-v * 1.8, 6, 18), why, p);
      b.crash = 1.69;
      r.gust = 0;
      r.go = null;
    }
    if (v < 0) {
      b.vx -= v * nx * 1.13;
      b.vz -= v * nz * 1.13;
    }
  }
  function collide(r, b) {
    for (let k = 0; k < 2; k++) {
      for (const p of r.map.rocks) push(r, b, p, "reef");
      for (const p of r.map.crossings) if (!p.gone) push(r, b, p, "ice");
      for (const p of r.map.guns)
        if (p.hp || p.type === "dread") push(r, b, p, p.type === "winch" ? "chain" : "ram", p.hp > 0);
      if (r.escort) push(r, b, { x: r.escort.x, z: r.escort.z, r: 2.2 }, "ram", false);
      for (const gate of r.map.gates)
        if (!gate.open) {
          // The lock links both shores, with the player on the south side.
          // Never let a shallow collision eject a pilot behind the barrier.
          const limit = gate.z + 2 + 1.55 * Math.abs(cos(b.angle));
          if (b.z < limit) {
            if (b.vz < -3 && b.crash <= 0) {
              G.hurt(r, b, 10, "chain", gate);
              b.crash = 1.2;
              r.go = null;
            }
            b.z = limit;
            b.vz = max(0.26, -b.vz * 0.08);
            r.gust = 0;
          }
        }
    }
    const { x, z } = r.map;
    b.x = clamp(b.x, -x + 3, x - 3);
    b.z = clamp(b.z, -z + 3, z - 3);
    r.shore = min(x - Math.abs(b.x), z - Math.abs(b.z));
  }
  function ice(r, dt) {
    for (const p of r.map.crossings) {
      const prev = p.x;
      p.x = p.mid + p.width * sin(p.phase + (2 * PI * r.tide) / p.period);
      p.dx = (p.x - prev) / step;
      if (p.gone) {
        p.gone = max(0, p.gone - dt);
        if (!p.gone && distance(p, r.boat) < p.r + 4) p.gone = 0.36;
      }
    }
  }
  function visit(r) {
    const b = r.boat,
      m = mark(r);
    for (const f of r.map.flotsam) {
      if (f.taken || distance(f, b) > (r.ropes > 0 ? 17 : 6.42) || !H.clear(r.map, b, f)) continue;
      if (f.type === "repair" && b.hp === b.max) continue;
      f.taken = true;
      if (f.type === "bottle") r.bottles++;
      else G.heal(r, b, 32);
      G.emit(r, "take", f, r.bottles, 0, { type: f.type });
    }
    if (m.type === "lock") {
      if (!r.map.guns.some((e) => e.type === "winch" && e.at === m.i && e.hp)) {
        r.map.gates.find((g) => g.i === m.i).open = true;
        complete(r, m);
      }
    } else if (m.type === "fight") {
      if (r.map.guns[0].hp === 0) complete(r, r.map.guns[0]);
    } else if (m.type === "escort") {
      if (distance(m, r.escort) < 3.8) complete(r, m);
    } else if (m.type !== "horn" && m.type !== "ice") {
      const target = m.type === "board" ? r.map.guns[0] : m;
      if (distance(b, target) <= radius(r, m) && H.clear(r.map, b, target)) complete(r, target);
    }
  }
  function ferry(r, dt) {
    const e = r.escort;
    if (!e) return;
    const m = mark(r),
      a = bearing(e, m);
    const speed = r.rank === 1 ? 3.43 : r.rank === 2 ? 3.71 : 3.91;
    const waiting = distance(e, r.boat) > 42 && r.boat.z > e.z;
    e.angle = turn(e.angle + clamp(turn(a - e.angle), -1.08 * dt, 1.08 * dt));
    e.speed = easing(e.speed, waiting ? 0 : speed, dt * 3);
    e.vx = sin(e.angle) * e.speed;
    e.vz = -cos(e.angle) * e.speed;
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    e.inv = max(0, e.inv - dt);
  }
  function tick(r, input = {}) {
    if (finished(r)) return;
    if (!r.started && !input.gas && !input.rudder && !input.fire && !input.brake) return;
    r.started = true;
    const b = r.boat;
    r.ticks++;
    const dt = step,
      enemyDt = dt * (r.freeze > 0 ? 0.3 : 1);
    r.tide += enemyDt;
    r.wind = H.wind(r.map, r.ticks * step);
    for (const key of ["gust", "windup", "bell", "pulsing", "reload", "signal", "ropes", "shield", "freeze"])
      r[key] = max(0, r[key] - dt);
    b.inv = max(0, b.inv - dt);
    b.crash = max(0, b.crash - dt);
    ice(r, enemyDt);
    ferry(r, dt);
    adjust(r, dt, input);
    if (r.failed) return;
    if (input.fire) G.shoot(r, point(input.aim) ? input.aim : null);
    G.tick(r, dt, enemyDt);
    if (r.failed) return;
    visit(r);
    if (r.chapter === 0) r.veil = easing(r.veil, r.index >= 3 ? 0.42 : r.index ? 1 : 0, dt * 0.48);
  }
  function advance(r, elapsed, input = {}) {
    if (!Number.isFinite(elapsed) || elapsed <= 0 || finished(r)) return;
    r.accum += min(elapsed, 0.35);
    while (r.accum + eps >= step && !finished(r)) {
      tick(r, input);
      r.accum = max(0, r.accum - step);
    }
  }
  function drain(r) {
    const events = r.events;
    r.events = [];
    return events;
  }
  return { step, labels, reasons, hints, create, goal, radius, mark, finished, order, tick, advance, drain };
})();
if (typeof module !== "undefined") module.exports = FrostHelm;
