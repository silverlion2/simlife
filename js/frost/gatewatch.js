"use strict";
// Permanent orders describe posts, never a free soldier. Only a paid,
// fed townsman can fill one. A battle takes one snapshot, even if the
// next company victory settles a new city day in the middle of a wave.
const FrostGatewatch = (() => {
  const ordinance = () => typeof module !== "undefined" ? require("./ordinance") : FrostOrdinance;
  const saddlery = () => typeof module !== "undefined" ? require("./saddlery") : FrostSaddlery;
  const armed = (s) => !!s.civic?.saddlery && saddlery().issued(s);
  const dynamics = () => typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const bolts = () => typeof module !== "undefined" ? require("./quarrel") : FrostQuarrel;
  const { sin, cos, min, max, hypot, abs, atan2, PI } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const roles = [
    { name: "弩卫", color: "#93d9cb", period: 3.1, power: 19, reach: 17.2, wind: 0.365 },
    { name: "木工", color: "#ffb772", period: 5.7, power: 41, reach: 6.9, wind: 0.319 },
    { name: "盾卫", color: "#accaff", period: 3.8, power: 55, reach: 0, wind: 0.141 },
  ];
  const cost = 25, duration = 4;
  const initial = () => ({ order: [2, 4, 0, 3, 1, 5], roles: [2, 0, 0, 2, 1, 0] });
  const integer = (x, max) => Number.isInteger(x) && x >= 0 && x < max;
  const valid = (q) =>
    !!q && Array.isArray(q.order) && Array.isArray(q.roles) &&
    q.order.length === 6 && q.roles.length === 6 && new Set(q.order).size === 6 &&
    Array.from(q.order).every((id) => integer(id, 6)) && Array.from(q.roles).every((k) => integer(k, 3));
  const count = (s) => s.civic?.edict ? ordinance().muster(s) : 0;
  function post(s, id, n = count(s)) {
    const q = s.bastion.muster;
    const priority = q.order.indexOf(id);
    return { id, lane: id >> 1, d: id % 2 ? 1 : -1, priority, role: q.roles[id], active: priority < n };
  }
  function equip(g, id, role) {
    if (!g.town || !integer(id, 6) || !integer(role, roles.length)) return false;
    const plan = g.s.bastion.muster.roles;
    if (plan[id] === role) return false;
    plan[id] = role;
    return true;
  }
  // Moving a post in the line changes which two positions compete
  // for the last ration. No recruitment, pay or rank changes here.
  function place(g, id, at) {
    if (!g.town || !integer(id, 6) || !integer(at, 6)) return false;
    const { order } = g.s.bastion.muster;
    const old = order.indexOf(id);
    if (old === at || old < 0) return false;
    order.splice(old, 1);
    order.splice(at, 0, id);
    return true;
  }
  function power(gate, role, front) {
    const base = roles[role].power;
    if (role === 2) return base + (gate.tier - 1) * 4;
    return Math.round(
      base * (1 + gate.boost * 0.01) * (1 + (gate.tier - 1) * 0.26) * Math.pow(front.hp, 0.547),
    );
  }

  // Metres. Hoardings cantilever above the piers. The missile leaves
  // the end of the stock, the barrel falls from the front timber sill.
  const platform = { x: 1.543, y: 2.331, z: 0.407, axle: 1.467, stock: 0.916 };
  const timber = { z: -0.337, radius: 0.209, y: 1.861, speed: 5.42, drag: 1.91 };
  function begin(g, gates, front) {
    const n = count(g.s);
    if (!n || g.practice) return null;
    const lanes = gates.map((gate) => {
      const roster = [0, 1].map((i) => post(g.s, gate.id * 2 + i, n)).filter((p) => p.active);
      const pair = roster.length === 2 && roster[0].role === roster[1].role;
      const crew = roster.map((p, i) => ({
        ...p,
        power: power(gate, p.role, front),
        x: gate.x + p.d * platform.x,
        z: gate.z + platform.z,
        y: platform.y + platform.axle,
        timberX: gate.x + (pair ? p.d * 0.696 : 0),
        half: pair ? 0.641 : 1.246,
        yaw: PI,
        pitch: -0.147,
        recovery: pair && i && p.role !== 2 ? 1.25 : 0,
        action: null,
        recoil: 0,
        lift: 0,
      }));
      return { gate, crew, flag: 0 };
    });
    return {
      plate: armed(g.s) && saddlery().deploy(g), plateSaved: 0,
      n, lanes, flights: /** @type {any[]} */ ([]),
      orders: 0, damage: 0, bolts: 0, logs: 0, hits: 0, swept: 0, blocks: 0, saved: 0,
    };
  }
  function clear(q) {
    q.flights.length = 0;
    for (const lane of q.lanes) {
      for (const u of lane.crew) {
        u.action = null;
        u.yaw = PI;
        u.pitch = -0.147;
        u.recoil = u.lift = 0;
      }
    }
  }
  function available(g, index) {
    if (g.town || !integer(index, 3) || !g.siege?.muster || g.result || g.intro > 0) return false;
    const lane = g.siege.muster.lanes[index];
    return !!lane.gate.hp && lane.crew.length > 0 && lane.flag <= 0 && g.siege.signal >= cost;
  }
  function urge(g, index) {
    if (!available(g, index)) return false;
    const s = g.siege, q = s.muster, lane = q.lanes[index];
    s.signal -= cost;
    q.orders++;
    lane.flag = duration;
    // Reload the rack, never skip an action that has already started.
    for (const u of lane.crew) u.recovery = 0;
    g.emit("urgeGate", lane.gate);
    return true;
  }

  // The ram and claws have their own sweep. Reinforce the slats only
  // when they will be tested. Returning shells are harmless to the town.
  function warned(g, gate) {
    for (const b of g.siege.flights)
      if (b.kind === 4 && !b.returning && b.target === gate && b.arrival - b.elapsed < 0.455)
        return true;
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      if (e.claws?.gate === gate && !e.claws.paid && !e.claws.stopped) return true;
      const a = e.aim;
      if (a?.gate === gate && !a.guns && (a.t < 0.397 || (a.ram && gate.z - e.z < 5.47))) return true;
    }
    return false;
  }
  // The player's parry and impact solver always go first. A single
  // brace catches one part of the load that actually reached a gate.
  // Relay guards alternate, never multiply resistance on one impact.
  function block(g, gate, loss, round = false) {
    const q = g.siege.muster, lane = q.lanes[gate.id];
    if (!loss || lane.gate !== gate) return loss;
    // Only a shell that reached an occupied gate can spend the single
    // crate issued by the town. A parry, miss, ram or claw never can.
    if (round && q.plate && lane.crew.length && gate.hp) {
      q.plate = false;
      q.plateSaved = min(gate.hp, loss);
      g.emit("braceGate", { gate, plate: true, saved: q.plateSaved });
      return 0;
    }
    const u = lane.crew.find((v) => v.role === 2 && v.action && v.lift >= 0.96);
    if (!u) return loss;
    const reduction = u.power + (lane.flag > 0 ? 20 : 0);
    const paid = max(1, Math.round(loss * (1 - reduction / 100)));
    const saved = min(gate.hp, loss) - min(gate.hp, paid);
    u.recoil = 0.329;
    u.action = null;
    u.recovery = roles[2].period;
    q.blocks++;
    q.saved += saved;
    g.emit("braceGate", { gate, u, saved });
    return paid;
  }
  // Aim at the predicted shell centre before the trigger drops. Once
  // released a bolt cannot steer, and a nearer shell can intercept it.
  const gravity = 9.81, speed = 26.6;
  function sight(g, u, e, motion=g.siege.motion) {
    const m = motion.get(e);
    const [, , , h] = dynamics().profile(g, e);
    let dx = e.x - u.x, dz = e.z - u.z;
    const dy = h * 0.547 - u.y;
    let t = 0;
    for (let i = 0; i < 4; i++) {
      t = max(0.01, (hypot(dx, dz, dy + 0.5 * gravity * t * t) - platform.stock) / speed);
      dx = e.x - u.x + (m?.vx ?? 0) * t;
      dz = e.z - u.z + (m?.vz ?? 0) * t;
    }
    u.yaw = atan2(dx, dz);
    u.pitch = atan2(dy + 0.5 * gravity * t * t, hypot(dx, dz));
  }
  function target(g, lane, u) {
    const gate = lane.gate, reach = roles[u.role].reach;
    // A direct click takes precedence over a camera lock, as for the
    // hero's next swing. Never promote an automatic nearest enemy.
    const marked = g.lock?.hp > 0 ? g.lock : g.sight;
    let victim = null, score = -Infinity;
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.z > gate.z - 0.39) continue;
      const d = hypot(e.x - u.x, e.z - u.z);
      if (u.role === 1) {
        const r = dynamics().profile(g, e)[0];
        if (abs(e.x - u.timberX) > u.half + r || gate.z - e.z > reach + r) continue;
        return e;
      }
      if (d > reach) continue;
      const value = (lane.flag && e === marked ? 100 : 0) +
        (e.kind === 1 ? 30 : 0) + (gate.id === e.lane ? 14 : 0) - d;
      if (value > score) {
        victim = e;
        score = value;
      }
    }
    return victim;
  }
  function loose(lane, u) {
    const log = u.role === 1;
    const x = log ? u.timberX : u.x, y = log ? timber.y : u.y;
    const z = log ? lane.gate.z + timber.z : u.z;
    const dx = sin(u.yaw) * cos(u.pitch), dy = sin(u.pitch), dz = cos(u.yaw) * cos(u.pitch);
    const sy = y + (log ? 0 : dy * platform.stock);
    const vy = dy * speed;
    return {
      u, log, age: 0, seen: new Set(),
      sx: x + (log ? 0 : dx * platform.stock), sy, sz: z + (log ? 0 : dz * platform.stock),
      vx: dx * speed, vy, vz: dz * speed,
      life: log
        ? fall + (timber.speed - Math.sqrt(timber.speed ** 2 - 2 * timber.drag * (roles[1].reach - drop))) / timber.drag
        : min(0.774, (vy + Math.sqrt(vy * vy + 2 * gravity * sy)) / gravity),
    };
  }
  const drop = timber.y - timber.radius;
  const fall = Math.sqrt((2 * drop) / gravity);
  function at(p, t = p.age) {
    if (!p.log) return {
      x: p.sx + p.vx * t,
      y: p.sy + t * (p.vy - 0.5 * gravity * t),
      z: p.sz + p.vz * t,
    };
    const land = t - fall;
    const roll = land < 0 ? drop * (t / fall) ** 2 : drop + land * (timber.speed - 0.5 * timber.drag * land);
    // First impact is inelastic. A short bounce settles on the iron
    // bands, then the log rotates by the exact distance on those bands.
    const bounce = max(0, land * (0.946 - 0.5 * gravity * land));
    return {
      x: p.sx,
      y: land < 0 ? timber.y - 0.5 * gravity * t * t : timber.radius + bounce,
      z: p.sz - roll,
    };
  }
  function pay(g, p, e, spot) {
    const q = g.siege.muster;
    p.seen.add(e);
    const hp = e.hp;
    const power = p.u.power * (!p.log && e.kind === 1 ? 1.36 : 1);
    g.hit(e, power, p.log ? "timberGate" : "watchGate",
      { x: p.log ? spot.x : p.sx, z: p.sz }, p.log ? 0.514 : 0.218);
    q.damage += hp - max(0, e.hp);
    if (p.log) {
      q.swept++;
      if (e.hp > 0) e.slow = max(e.slow, 1.28);
    } else q.hits++;
    g.emit("watchStrike", { u: p.u, spot, e, log: p.log });
  }
  function towerBow(g,u,e,motion,release=true) {
    sight(g,u,e,motion);
    return release ? loose(null,u) : null;
  }
  function travel(g, p, dt, field=/** @type {any} */(null)) {
    if (!(dt > 0)) return true;
    const start = p.age, end = min(p.life, start + dt);
    const n = max(1, Math.ceil((end - start) * 120));
    const shot = bolts(), physics = dynamics();
    const bodies = [];
    for (const e of g.enemies) {
      if (e.hp <= 0 || p.seen.has(e)) continue;
      const [width, , , top] = physics.profile(g, e);
      const m = (field||g.siege).motion.get(e) ?? { bx: e.x, bz: e.z, x: e.x, z: e.z };
      const r = p.log ? timber.radius : 0.028;
      bodies.push({ e, m, r: width + r, cy: top * 0.513, ry: top * 0.493 + r });
    }
    const onAxis = (x) => clamp(x, p.sx - p.u.half, p.sx + p.u.half);
    for (let i = 0; i < n; i++) {
      const t = start + ((i + 1) / n) * (end - start);
      const a = at(p), b = at(p, t);
      const from = (p.age - start) / dt, to = (t - start) / dt;
      let best = Infinity, victim = /** @type {{x:number,z:number}|null} */ (null);
      for (const { e, m, r, cy, ry } of bodies) {
        if (e.hp <= 0 || p.seen.has(e)) continue;
        // A timber sweeps its entire span. Use the nearest point on
        // its axle at both ends of each contact interval.
        if (p.log) {
          a.x = onAxis(m.bx + from * (m.x - m.bx));
          b.x = onAxis(m.bx + to * (m.x - m.bx));
        }
        const u = shot.entry(a, b, m, from, to, r, cy, ry);
        if (u > 1) continue;
        if (p.log) {
          const spot = at(p, p.age + (t - p.age) * u);
          spot.x = a.x + (b.x - a.x) * u;
          pay(g, p, e, spot);
        } else if (!victim || u < best || (u === best && (e.x < victim.x || (e.x === victim.x && e.z < victim.z)))) {
          best = u;
          victim = e;
        }
      }
      if(field && field.blocked(p,a,b,best))return false;
      if (victim) {
        p.age += (t - p.age) * best;
        if(field)field.hit(g,p,victim,at(p));
        else pay(g, p, victim, at(p));
        return false;
      }
      p.age = t;
    }
    return end < p.life - 1e-8;
  }

  // Soldier cooldown is measured in work, wind-up and recoil in actual
  // simulation time. The pennant doubles loading speed for one gate.
  function duty(g, q, lane, u, dt, work) {
    const spec = roles[u.role];
    u.recoil = max(0, u.recoil - dt);
    u.recovery = max(0, u.recovery - work);
    if (u.role === 2) {
      if (!u.action && !u.recovery && !u.recoil && warned(g, lane.gate) &&
          !lane.crew.some((v) => v.role === 2 && v.action))
        u.action = { age: 0 };
      if (u.action) {
        u.action.age += dt;
        if (u.action.age >= 1.12) {
          u.action = null;
          u.recovery = 0.452;
        }
      }
      u.lift = clamp(u.lift + (u.action ? dt / spec.wind : -dt / 0.27));
      return;
    }
    if (u.recovery > 0 || u.recoil > 0) {
      u.lift = max(0, u.lift - dt / 0.33);
      return;
    }
    const victim = target(g, lane, u);
    if (!victim) {
      u.action = null;
      u.lift = max(0, u.lift - dt / 0.33);
      return;
    }
    if (!u.role) sight(g, u, victim);
    u.action ??= { age: 0 };
    u.action.age += dt;
    u.lift = ease(u.action.age / spec.wind);
    if (u.action.age < spec.wind) return;
    const shot = loose(lane, u);
    q.flights.push(shot);
    if (shot.log) q.logs++;
    else q.bolts++;
    u.recovery = spec.period - spec.wind;
    u.action = null;
    u.recoil = 0.341;
    g.emit("watchLoose", shot);
  }
  function step(g, dt) {
    const q = g.siege.muster;
    if (!q || g.result || g.intro > 0 || !(dt > 0)) return;
    // Missiles already released carry on after their own gate falls.
    if (q.flights.length) q.flights = q.flights.filter((p) => travel(g, p, dt));
    for (const lane of q.lanes) {
      if (!lane.crew.length || !lane.gate.hp) continue;
      const work = dt + min(dt, lane.flag);
      for (const u of lane.crew) duty(g, q, lane, u, dt, work);
      lane.flag = max(0, lane.flag - dt);
    }
  }
  return {
    initial, valid, roles, post, count, armed, place, equip, power, begin, clear, available, urge,
    cost, duration, step, block, at, platform, timber, gravity, towerBow, travel,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGatewatch;
