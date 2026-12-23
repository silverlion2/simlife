"use strict";
// A rescue belongs to one distressed sailing. The combat state, attacks,
// body parts and the three recovered crates only exist during that dive.
const FrostWreck = (() => {
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const V = typeof module !== "undefined" ? require("./convoy") : FrostConvoy;
  const zone = 6;
  const slots = [
    [0, 4, 8],
    [1, 5, 11],
    [2, 7, 10],
    [3, 6, 9],
  ];
  const names = ["锯鳍夜鳗", "药桶寄居虾", "拖锚腕", "臼炮腕", "沉钟巨魇"];
  const goods = ["药箱", "甲箱", "火药"];
  const assistance = ["恢复 28% 生命与 35 法力", "获得 22% 生命护盾", "炸开双腕各 18% 甲壳"];
  const castNames = ["锯鳍扑咬", "燃油弹", "铁锚钩锁", "臼炮齐射", "回钟潮", "浪刃横断"];
  const colors = [0x8fd8af, 0xff9750, 0xe8c772, 0x86e1ff];
  const limit = { x: 10.32, z: 10.17 };
  const clamp = (n, a, b) => Math.min(b, Math.max(n, a));
  const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
  function inside(x, z) {
    return Math.abs(x) <= limit.x && Math.abs(z) <= limit.z && Math.abs(x) + Math.abs(z) < 18.38;
  }
  function move(unit, x, z) {
    if (unit.deep >= 2) return;
    const px = clamp(unit.x + x, -limit.x, limit.x);
    const pz = clamp(unit.z + z, -limit.z, limit.z);
    const width = 18.373 - Math.abs(unit.z);
    unit.x = clamp(px, -width, width);
    const depth = 18.373 - Math.abs(unit.x);
    unit.z = clamp(pz, -depth, depth);
  }
  const thresholds = [1, 2.44, 4.56, 7.68, 12.31, 21.33, 38.79, 69.49, 113.73];
  const tier = (s) =>
    1 +
    Number(!!s.wins[0]) +
    Number(!!s.wins[1]) +
    Number(!!s.wins[2]) +
    Number(!!s.tide.kills) +
    Number(!!s.saga.wins);
  function peak(s, i) {
    const k = tier(s);
    return k === 6 ? k + Math.min(3, s.civic.convoy?.saves[i] || 0) : k;
  }
  function contract(s, i, id, rank) {
    if (!Number.isInteger(i) || !V.routes[i] || !Number.isInteger(rank) || rank < 1 || rank > peak(s, i))
      return null;
    const l = s.civic.convoy?.legs[i];
    if (!l || l.id !== id || V.phase(l) !== 1) return null;
    const t = V.terms(l);
    const heat = 1 + (l.load - 1) * 0.065 + t.wind * 0.044;
    return {
      port: i,
      id,
      rank,
      load: l.load,
      wind: t.wind,
      slots: slots[i],
      heat,
      scale: thresholds[rank - 1] * heat,
    };
  }
  function begin(v) {
    const mirror = v.port % 2 ? 1 : -1;
    const boxes = [
      [-7.13, 4.84],
      [7.52, 2.54],
      [0.13, -6.31],
    ].map(([x, z], k) => ({
      x: x * mirror,
      z: z + (v.port > 1 ? (k === 1 ? -1.1 : 0.44) : 0),
      id: (k + v.port) % 3,
      claimed: false,
    }));
    return {
      ...v,
      boxes,
      mask: 0,
      count: 0,
      hold: -1,
      awaken: -1,
      downs: 0,
      stops: 0,
      open: false,
      body: /** @type {any[]} */ ([]),
      hazards: /** @type {any[]} */ ([]),
      surge: v.rank >= 7 ? 3.727 : Infinity,
      tide: 12 - v.wind * 0.62,
      side: mirror,
      fury: false,
      settled: false,
      slot: -1,
      loot: "",
      destination: "",
      prize: /** @type {any} */ (null),
    };
  }
  function profile(id, port = 0) {
    return {
      deep: id,
      zone,
      port,
      kind: id === 4 ? 2 : id % 2,
      armor: id === 2 ? 0 : id === 3 ? 1 : id === 4 ? port : -1,
      toughness: [81, 112, 183, 165, 377][id],
    };
  }
  function enemy(w, id, x, z, delay, mult = 1) {
    const max = Math.ceil([83, 115, 297, 264, 761][id] * mult * w.scale * (w.rank >= 7 && id < 2 ? 0.79 : 1));
    return {
      x,
      z,
      angle: 0,
      ...profile(id, w.port),
      turn: 0,
      stun: 0,
      hp: max,
      max,
      cool: delay,
      walk: 0,
      flash: 0,
      swing: 0,
      shield: id === 4,
      clasps: id === 4 ? 3 : 0,
      red: false,
      rise: id >= 2 ? 0 : 1,
      gaze: 0,
      dents: 0,
      firstBreak: 0,
      cast: null,
      flinch: 0,
      down: 0,
    };
  }
  function spawn(g) {
    const w = g.wreck;
    if (g.wave === 1) {
      const k = w.port % 2;
      const raiders = [
        [-5.72, 0.71, k],
        [5.53, -0.27, 1 - k],
        [-3.29, -4.65, 0],
        [3.19, -5.44, 1],
      ];
      if (w.rank >= 3) raiders.push([w.side * 8.16, -6.92, 1 - k]);
      if (w.rank >= 7) raiders.push([-w.side * 8.66, -6.25, k]);
      g.enemies = raiders.map(([x, z, id], i) => enemy(w, id, x, z, 0.46 + i * 0.34));
    } else {
      const a = enemy(w, 2, -5.09, -1.47, 0.49),
        b = enemy(w, 3, 5.09, -1.47, 1.77),
        heart = enemy(w, 4, 0, -5.24, 2.83);
      w.body = [a, b, heart];
      if (w.mask & 4) {
        for (const arm of [a, b]) {
          arm.hp = Math.ceil(arm.hp * 0.82);
          arm.dents = 1;
          arm.firstBreak = arm.deep === 2 ? 1 : -1;
        }
      }
      g.h.mp = 100;
      g.h.inv = Math.max(g.h.inv, 0.65);
      g.enemies = w.body.slice();
      g.target = g.lock = g.sight = null;
      w.tide = 6.81 - w.wind * 0.38;
      w.surge = w.rank >= 7 ? 2.64 : Infinity;
      w.hazards.length = 0;
    }
    g.emit("wave", g.wave);
  }
  function collect(g) {
    const w = g.wreck,
      h = g.h;
    for (const b of w.boxes) {
      if (b.claimed || dist(b, h) > 1.86) continue;
      b.claimed = true;
      w.count++;
      w.mask |= 1 << b.id;
      if (!b.id) {
        g.heal(g.attributes.hp * 0.28);
        h.mp = Math.min(100, h.mp + 35);
      } else if (b.id === 1) h.ward += Math.ceil(g.attributes.hp * 0.22);
      g.emit("haul", { ...b, n: w.count });
    }
  }
  function cleared(g) {
    const w = g.wreck;
    if (g.wave === 3) {
      const heart = w.body[2];
      if (w.open && heart && heart.hp <= 0) g.finish(true);
      return;
    }
    if (w.hold < 0) {
      w.hold = 7.5;
      w.hazards.length = 0;
      g.shots.length = 0;
      g.emit("hold", w.count);
    }
    if (w.count === 3) w.hold = Math.min(w.hold, 0.549);
    if (!w.hold) {
      g.wave = 2;
      g.spawn();
    }
  }
  function settle(g) {
    const w = g.wreck;
    if (!w || w.settled || !w.open || w.body[2]?.hp > 0 || !V.release(g.s.civic, w.port, w.id, w.count))
      return false;
    w.settled = true;
    return true;
  }
  function stop(g, e) {
    if (!e.cast) return;
    const cast = e.cast;
    e.cast = null;
    e.cool = e.deep >= 2 ? 1.7 : 0.97;
    e.flinch = 0.48;
    if (cast.id === 4) g.wreck.tide = Math.max(2.31, g.wreck.tide);
    g.wreck.stops++;
    g.emit("cutCord", { x: e.x, z: e.z, angle: cast.angle, id: cast.id });
  }
  function hit(g, e, k) {
    // Frost slows an armored limb without indefinitely suspending a
    // telegraph. A posture break actually interrupts the spell.
    if (e.deep >= 2) conditions.cap(e, e.deep === 4 ? 0.159 : 0.327);
    if (k.broken || e.hp <= 0) stop(g, e);
    if (k.broken && g.wreck.rank >= 8 && e.deep >= 2) {
      // The stunned limb drops its weapon. A delayed echo ripples out of
      // the bell. It can always be crossed with a well timed dash.
      const b = g.wreck.body[2];
      g.wreck.hazards.push({
        id: 4,
        owner: b,
        x: b.x,
        z: b.z,
        r: 0,
        speed: 7.18,
        inner: 0,
        t: 0.842,
        max: 0.842,
        spent: false,
      });
    }
    if (e.hp > 0) return;
    e.down = 0.001;
    if (e.deep !== 2 && e.deep !== 3) return;
    const w = g.wreck;
    w.downs++;
    w.body[2].clasps &= ~(1 << (e.deep - 2));
    g.emit("disarm", e);
    if (w.downs !== 2) return;
    const heart = w.body[2];
    w.open = true;
    w.surge = w.rank >= 7 ? 1.22 : Infinity;
    w.awaken = w.rank >= 7 ? 1.25 : 2.14;
    heart.shield = false;
    heart.breach = 3.94;
    heart.cool = w.rank >= 7 ? 0.44 : 0.839;
    w.hazards.length = 0;
    w.tide = w.rank >= 8 ? 3.66 : 6.9;
    g.emit("bronze", heart);
  }
  // Telegraph geometry is shared with the attack solver and the 3D deck.
  function ribbon(p, x, z, angle, length, r) {
    const dx = p.x - x,
      dz = p.z - z;
    const u = clamp(dx * Math.sin(angle) + dz * Math.cos(angle), 0, length);
    return Math.hypot(dx - u * Math.sin(angle), dz - u * Math.cos(angle)) <= r;
  }
  function start(g, e, id) {
    const h = g.h,
      w = g.wreck,
      a = toward(e, h);
    const max = [0.54, 0.89, 1.17, 1.07, 1.38, 1.21][id] * (w.fury ? 0.88 : 1);
    const length =
      id === 0 ? Math.min(8.28, dist(e, h) + 1.13) : id === 2 ? Math.min(15.1, dist(e, h) + 2.15) : 15.3;
    const r = [0.932, 1.8, 1.44, 1.98, 0, 1.767][id];
    const x = e.x,
      z = e.z;
    e.angle = a;
    const targets = [{ x: h.x, z: h.z }];
    if (id === 3) {
      const side = w.port % 2;
      for (const j of w.rank >= 8 ? [-2, -1, 1, 2] : [-1, 1]) {
        const delta = j * 3.914;
        targets.push({
          x: clamp(h.x + (side ? 0 : delta), -9, 9),
          z: clamp(h.z + (side ? delta : 0), -9, 9),
        });
      }
    }
    e.cast = { id, x, z, angle: a, t: max, max, r, length, targets };
    e.turn++;
    g.emit("wreckCast", e.cast);
  }
  function damage(g, n, e, source) {
    const w = g.wreck;
    const before = g.tally.taken;
    g.hurt(n * (0.44 + 0.108 * w.rank + 0.022 * w.wind), e, source, e);
    return g.tally.taken > before;
  }
  function fire(g, e) {
    const h = g.h,
      w = g.wreck,
      c = e.cast,
      i = c.id;
    e.cast = null;
    e.swing = 0.473;
    e.cool = [1.74, 2.89, 3.19, 3.69, 2.61, 1.49][i] * (w.fury ? 0.76 : 1) * (w.rank >= 7 ? 0.82 : 1);
    if (i === 1 || i === 3) {
      for (const [j, to] of c.targets.entries()) {
        const span = (i === 1 ? 0.721 : 0.906) + j * 0.112;
        w.hazards.push({
          id: i,
          owner: e,
          fromX: c.x,
          fromZ: c.z,
          x: to.x,
          z: to.z,
          r: c.r,
          t: span,
          max: span,
        });
      }
    } else if (i === 4) {
      const speed = w.fury ? 8.15 : 7.04;
      for (const wait of w.fury && w.rank === 9 ? [0, 0.91, 1.82] : w.fury ? [0, 0.92] : [0]) {
        w.hazards.push({
          id: i,
          owner: e,
          x: c.x,
          z: c.z,
          r: 0,
          speed,
          inner: 0,
          t: wait,
          max: wait,
          spent: false,
        });
      }
    } else {
      const sn = Math.sin(c.angle),
        cs = Math.cos(c.angle);
      if (i === 0) move(e, sn * c.length, cs * c.length);
      if (ribbon(h, c.x, c.z, c.angle, c.length, c.r)) {
        const hurt = damage(g, i === 0 ? 13 : i === 2 ? 27 : 34, e, "claw");
        if (hurt && i === 2 && !g.result) {
          const drag = Math.min(3.57, Math.max(0, dist(h, e) - 1.64));
          move(h, -sn * drag, -cs * drag);
          g.emit("dragged", { x: h.x, z: h.z });
        }
      }
      if (i === 0) e.stroke = { x: c.x, z: c.z, angle: c.angle };
    }
    e.fired = c;
    g.emit("wreckSwing", c);
  }
  function step(g, e, dt) {
    const w = g.wreck;
    e.flinch = Math.max(0, e.flinch - dt);
    if (e.shield || g.intro > 0 || (w.awaken > 0 && e.deep === 4)) return;
    if (e.stun > 0) {
      if (e.deep < 2 && e.cast) stop(g, e);
      return;
    }
    if (e.cast) {
      e.cast.t -= dt;
      if (e.cast.t <= 0) fire(g, e);
      return;
    }
    const a = toward(e, g.h),
      d = dist(e, g.h);
    e.cool -= dt;
    if (e.deep < 2) {
      e.angle = a;
      if (e.swing > 0.12) return;
      if (e.cool <= 0 && (e.deep === 1 || d < 8.4)) return start(g, e, e.deep);
      const stopAt = e.deep ? 6.49 : 1.53;
      const side = (Math.sin(g.time * 0.94 + e.z) > 0 ? 1 : -1) * (e.deep ? 0.86 : 0.4);
      const speed = d > stopAt ? (e.deep ? 1.69 : 3.09) : e.deep && d < 3.89 ? -1.72 : 0;
      move(
        e,
        dt * (Math.sin(a) * speed + Math.cos(a) * side),
        dt * (Math.cos(a) * speed - Math.sin(a) * side),
      );
      e.walk += dt * (4 + Math.abs(speed) * 2);
    } else {
      if (e.deep === 4 && !w.fury && e.hp <= e.max * 0.51) {
        w.fury = true;
        e.red = true;
        g.emit("redBell", e);
        e.cool = Math.min(e.cool, 0.52);
      }
      if (e.cool <= 0) {
        const sequence = w.rank >= 7 ? [4, 5, 3, 5] : [4, 5];
        start(g, e, e.deep === 4 ? sequence[e.turn % sequence.length] : e.deep);
      }
    }
  }
  // Surface hazards are finite. The outer edge is swept, so crossing a
  // moving crest in a slow frame cannot make it miss the knight.
  function hazards(g, dt) {
    const w = g.wreck,
      h = g.h;
    w.hazards = w.hazards.filter((p) => {
      if (g.result) return false;
      p.t -= dt;
      if (p.t > 0) return true;
      if (p.id === 4) {
        const d = dist(h, p);
        p.inner = p.r;
        p.r += p.speed * dt;
        if (!p.spent && d + 0.55 >= p.inner && d - 0.55 <= p.r) {
          p.spent = true;
          damage(g, 26, p.owner, "spell");
        }
        return p.r < 19.35;
      }
      if (p.id === 7) {
        p.cool -= dt;
        if (p.cool <= 0 && dist(h, p) < p.r) {
          p.cool = 0.849;
          damage(g, 47, p, "spell");
          g.emit("riptide", p);
        }
        return p.t > -3.57;
      }
      if (p.id === 6) {
        if (Math.abs((p.along ? h.z : h.x) - p.safe) > p.r) damage(g, 21, p, "spell");
        g.emit("wash", p);
      } else {
        if (dist(h, p) < p.r) damage(g, p.id === 3 ? 26 : 17, p.owner, "missile");
        g.emit("wreckBurst", p);
      }
      return false;
    });
  }
  function tick(g, dt) {
    const w = g.wreck;
    if (g.wave === 1) {
      collect(g);
      if (w.hold >= 0) {
        w.hold = Math.max(0, w.hold - dt);
        return;
      }
    }
    for (const e of w.body) {
      if (e.down) {
        e.down += dt;
        continue;
      }
      e.rise = Math.min(1, e.rise + dt * (e.deep === 4 ? 1.048 : 1.431));
      const angle = toward(e, g.h);
      const delta = angle - e.gaze;
      e.gaze += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 3.32));
      if (e.gaze > Math.PI) e.gaze -= Math.PI * 2;
      if (e.gaze < -Math.PI) e.gaze += Math.PI * 2;
    }
    w.awaken = Math.max(0, w.awaken - dt);
    hazards(g, dt);
    if (g.result) return;
    w.surge -= dt;
    if (w.surge <= 0) {
      const r = 2.1 + w.wind * 0.091;
      const span = w.rank === 9 ? 1.37 : 1.73;
      const p = { id: 7, x: g.h.x, z: g.h.z, t: span, max: span, r, cool: 0 };
      w.hazards.push(p);
      w.surge = w.rank === 9 ? 5.38 : 7.96;
      g.emit("vortex", p);
    }
    w.tide -= dt;
    if (w.tide <= 0) {
      const along = w.port === 2 || w.port === 3;
      const pos = along ? g.h.z : g.h.x;
      const safe = w.side * 2.921;
      w.side *= -1;
      const span = 2.22 + Math.max(0, Math.abs(pos - safe) - 7) * 0.083;
      const p = {
        id: 6,
        along,
        safe,
        r: 3.697,
        x: along ? 0 : safe,
        z: along ? safe : 0,
        t: span,
        max: span,
      };
      w.hazards.push(p);
      w.tide = (w.fury ? 8.12 : 12.1 - w.wind * 0.8) * (w.rank >= 8 ? 0.8 : 1);
      g.emit("swell", p);
    }
  }
  return {
    zone,
    names,
    goods,
    assistance,
    slots,
    castNames,
    colors,
    limit,
    inside,
    move,
    peak,
    contract,
    begin,
    profile,
    spawn,
    cleared,
    settle,
    hit,
    ribbon,
    step,
    tick,
  };
})();
if (typeof module !== "undefined") module.exports = FrostWreck;
