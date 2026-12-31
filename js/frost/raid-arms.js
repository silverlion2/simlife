"use strict";
// Simulation coordinates are metres. A human thrust, an iron die and a
// quarrel share one first-contact test, including the current shield rim.
const FrostRaidArms = (() => {
  const Q = typeof module !== "undefined" ? require("./raid") : FrostRaid;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const Motion = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Pendulum = typeof module !== "undefined" ? require("./ram-pendulum") : FrostRamPendulum;
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const D = Q.Road;
  const { min, max, round, sin, cos, hypot, sqrt } = Math;
  const about = {
    thrust: [0.56, 0.28, 0.57, 2.72],
    bolt: [0.76, 0.2, 1.42, 10.58],
    smash: [0.86, 0.42, 0.72, 2.18],
    rush: [0.73, 1.4, 0.83, 2.18],
  };
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const project = (p, d) => ({ x: p.x + sin(p.angle) * d, z: p.z + cos(p.angle) * d });
  const pack = (g) => ({ x: g.h.x, z: g.h.z, angle: g.h.angle, board: Face.frame(g) });
  const sample = (g, prior, t) => (prior && t < 1 ? Motion.between(prior, pack(g), t) : pack(g));
  const body = (a, b, p, q, r) => {
    const x = a.x - p.x,
      z = a.z - p.z,
      dx = b.x - q.x - x,
      dz = b.z - q.z - z;
    const c = x * x + z * z - r * r;
    if (c <= 0) return 0;
    const l = dx * dx + dz * dz,
      d = x * dx + z * dz,
      k = d * d - l * c;
    if (l <= 1e-10 || d >= 0 || k < 0) return Infinity;
    return (-d - sqrt(k)) / l;
  };
  // Compare time of impact on all solids. A wall at an earlier fraction
  // always wins, even when the projectile would leave the wall in this tick.
  function trace(
    g,
    a,
    b,
    r,
    prior,
    doorAllowed,
    deck = false,
    { end = 1, at = g.time, span = 0, h = pack(g), spent = false } = {}
  ) {
    const past = prior || h;
    // Deck bows shoot *over* the low rail. Only these shots originate
    // outside the walkable pier and expire at the opposite gunwale.
    const obstruction = deck ? null : D.obstacle(g.raid.map, a, b, r);
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = hypot(dx, dz);
    const wall = obstruction && obstruction.at <= len * end + 1e-9 ? obstruction : null;
    let t = wall ? min(end, wall.at / max(0.00001, len)) : end;
    let to = wall ? "wall" : "",
      board;
    if (doorAllowed) {
      const door = g.raid.door;
      const q = body(a, b, door, door, r + 0.39);
      if (q <= t) {
        t = q;
        to = "door";
      }
    }
    const hero = spent ? Infinity : body(a, b, past, h, r + 0.335);
    if (hero <= t) {
      t = hero;
      to = "hero";
    }
    if (!spent && g.art.brace?.raised && h.board && len > 0.001) {
      const hit = Face.flight(
        g,
        { x: a.x, z: a.z, vx: dx, vz: dz },
        past,
        1,
        r,
        (v) => a.y + (b.y - a.y) * v,
        Math.abs(b.y - a.y),
        span > 0 ? min(t, Face.release(g, at, span)) : t,
        0,
        h,
        g.guardStart(at, span)
      );
      board = hit?.stop ?? null;
      if (hit && hit.fraction <= t) {
        t = hit.fraction;
        to = "hero";
      }
    }
    return to ? { to, x: a.x + t * dx, y: a.y + t * (b.y - a.y), z: a.z + t * dz, wall, board, t } : null;
  }
  function clash(g, e, hit, kind, angle = e.angle, at = Infinity) {
    if (!hit || g.result) return null;
    const r = g.raid,
      door = r.door;
    const heavy = kind === "smash" || kind === "rush";
    const bolt = kind === "bolt";
    if (hit.to === "wall") {
      Physics.clash(
        g,
        { ...hit, height: min(hit.y, hit.wall?.height ?? hit.y), material: hit.wall?.material || "stone" },
        angle,
        heavy ? 1.7 : 0.65,
        true,
        heavy
      );
      g.emit("raidClash", { ...hit, kind, angle });
      return "wall";
    }
    const force = Q.tiers[r.level].power;
    if (hit.to === "door") {
      const n = min(door.hp, Q.Watch.shield(g, round((heavy ? 24 : bolt ? 4 : 6) * (1 + 0.18 * r.level))));
      door.hp -= n;
      door.flash = 0.27;
      r.lost += n;
      r.breaches++;
      g.emit("raidGate", { ...hit, kind, n, angle });
      if (!door.hp) {
        r.failed = true;
        g.finish(false);
      }
      return "door";
    }
    const origin = bolt ? { x: g.h.x - sin(angle), z: g.h.z - cos(angle), board: hit.board } : e;
    const n = bolt ? (e ? 10 : 17) : kind === "rush" ? 20 : heavy ? 17 : 11;
    const before = g.art.parried,
      old = g.h.hp,
      guard = g.tally.blocked;
    if (!bolt) {
      const dx = g.h.x - hit.x,
        dz = g.h.z - hit.z;
      const normal = dx * sin(angle) + dz * cos(angle) > 0.001 ? Math.atan2(dx, dz) : angle;
      e.striking = { id: 2, board: hit.board, angle, normal, y: hit.y, load: heavy ? 1.48 : 0.92 };
    }
    try {
      g.hurt(n * force, origin, bolt ? "missile" : "claw", e, at);
    } finally {
      if (!bolt) delete e.striking;
    }
    const parried = g.art.parried > before;
    if (parried) r.parries++;
    if (heavy && g.h.hp < old && g.tally.blocked === guard && g.h.hp > 0) {
      // Preserve the instant of contact, then let floor drag absorb the
      // remaining drive. A warehouse wall will stop the slide early.
      const h = g.h,
        s = sin(angle),
        c = cos(angle);
      const v = max(0, (h.knockX || 0) * s + (h.knockZ || 0) * c);
      const load = max(0, (kind === "rush" ? 17.1 : 11.38) - v);
      h.knockX = (h.knockX || 0) + s * load;
      h.knockZ = (h.knockZ || 0) + c * load;
      Physics.kick(h, angle, 1.57, 0.06, 0.28, 1.1);
    }
    g.emit("raidClash", { ...hit, kind, angle, parried, solid: g.tally.blocked > guard || old !== g.h.hp });
    return parried ? "parry" : g.tally.blocked > guard ? "block" : g.h.hp < old ? "hurt" : "evaded";
  }
  function shoot(g, e, h, tail) {
    const p = { ...project(e, 1.11), y: 1.36 };
    const at = g.time - tail;
    const hit = trace(g, { x: e.x, y: 1.36, z: e.z }, p, 0.047, h, true, false, { h, at });
    const speed = 12.84 + 1.08 * g.raid.level;
    g.emit("raidLoose", { ...p, angle: e.angle });
    if (hit) return clash(g, e, hit, "bolt", e.angle, at);
    const first = g.raid.bolts.length;
    g.raid.bolts.push({ ...p, e, speed, angle: e.angle, age: 0 });
    if (tail > 0) bolts(g, tail, h, first);
    return "loose";
  }
  const gun = (side) => {
    const angle = side * 0.093,
      x = -side * 0.73,
      z = 1.94;
    return {
      x: side * 6.733 + x * cos(angle) + z * sin(angle),
      y: 1.37,
      z: (side < 0 ? -8.36 : -10.562) + z * cos(angle) - x * sin(angle),
      side,
    };
  };
  // The bridge is a short way to the enemy. A prolonged stay leaves the
  // knight in the two ships' field of fire. Neither ship can fire inland.
  // Marks stop tracking immediately. Every quarrel can be dodged or parried.
  function cover(g, dt, prior = null) {
    const r = g.raid;
    if (!g.enemies.some((e) => e.hp > 0)) {
      r.cover = null;
      return;
    }
    if (r.cover) {
      const v = r.cover;
      v.left -= dt;
      if (v.left > 0) return;
      const speed = 13.5 + r.level * 0.98,
        first = r.bolts.length;
      for (const ray of v.rays) {
        r.bolts.push({ ...ray, ...project(ray, 0.927), e: undefined, age: 0, speed, deck: true });
      }
      g.emit("raidLoose", v);
      if (v.left < 0) bolts(g, -v.left, sample(g, prior, 1 + v.left / dt), first);
      r.cover = null;
      r.fireIn = 1.24 + 0.82 * +!!r.towers - 0.116 * r.level;
      return;
    }
    r.fireIn = max(0, r.fireIn - dt);
    if (g.h.z > -5.72 || r.fireIn > 0) return;
    const h = g.h,
      origin = gun(r.gunSide);
    const time = 1.09 - r.level * 0.104;
    const rays = [-1, 0, 1].map((j) => {
      const aim = { x: h.x, z: h.z + j * 1.21 },
        angle = bearing(origin, aim);
      return { ...origin, angle, range: Math.abs((origin.x + origin.side * 1.91) / sin(angle)) };
    });
    r.cover = { ...origin, angle: rays[1].angle, rays, left: time, time };
    r.gunSide *= -1;
    g.emit("raidDeck", r.cover);
  }
  const airtime = (b) => (b.deck ? (b.range - 0.927) / b.speed : 1.08);
  // On the release step only the new projectiles have flight time left.
  function bolts(g, dt, prior, first = 0) {
    const r = g.raid;
    for (let i = r.bolts.length - 1; i >= first && !g.result; i--) {
      const p = r.bolts[i],
        t = p.age + dt;
      const q = { ...project(p, p.speed * dt), y: (p.deck ? 1.37 : 1.36) - 0.21 * t - 0.201 * t * t };
      const life = airtime(p);
      const end = dt > 0 ? min(1, max(0, (life - p.age) / dt)) : 1;
      const hit = trace(g, p, q, 0.047, prior, !p.deck, p.deck, { end, at: g.time - dt, span: dt });
      if (!hit && t < life) {
        Object.assign(p, q, { age: t });
        continue;
      }
      r.bolts.splice(i, 1);
      if (hit) clash(g, p.e, hit, "bolt", p.angle, g.time - dt + hit.t * dt);
    }
  }
  const head = (e) => {
    const tip = Pendulum.point(e);
    return { ...project(e, tip.z), y: tip.y };
  };
  function strike(g, e, prior, tail = 0) {
    const p = e.plunderState,
      kind = p.action,
      h = prior ?? pack(g),
      at = g.time - tail;
    if (kind === "bolt") return shoot(g, e, h, tail);
    const heavy = kind === "smash";
    const a = { ...project(e, heavy ? 0.64 : 0.22), y: heavy ? 1.055 : 1.11 };
    const b = heavy ? head(e) : { ...project(e, about.thrust[3]), y: 1.15 };
    const hit = trace(g, a, b, heavy ? 0.31 : 0.116, h, true, false, { h, at });
    return clash(g, e, hit, kind, e.angle, at);
  }
  const travel = (p, age) => {
    if (p.action !== "rush") return 0;
    const k = min(1, max(0, (age / p.duration - 0.22) / 0.78));
    return (p.reach - about.rush[3]) * k * (0.38 + 0.62 * k);
  };
  // Invert the accelerating sweep from the release axle to the
  // contact plane, both for the warning and the actual impact.
  function arrival(p, age, distance) {
    const { action, duration } = p;
    const e = { plunderState: { phase: "strike", action, duration, age } };
    const front = (t) => {
      e.plunderState.age = t;
      return Pendulum.snout + Pendulum.stroke(e) + travel(p, t);
    };
    let lo = age,
      hi = duration * (action === "rush" ? 1 : 0.58);
    if (lo > hi || distance > front(hi) + 1e-9) return Infinity;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) * 0.5;
      if (front(mid) < distance) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  // The rig reports the front surface. Sweep a rounded die whose
  // centre trails that face, then sample the contact *before* recoil.
  function die(g, e, a, prior, before, dt, origin = e.plunderState.progress, cutoff = Infinity) {
    const p = e.plunderState;
    const offset = (q) => ({ x: q.x - 0.267 * sin(e.angle), z: q.z - 0.267 * cos(e.angle), y: q.y });
    const span = p.age - before,
      at = g.time - dt,
      h = sample(g, prior, span / dt);
    const hit = trace(g, offset(a), offset(head(e)), 0.267, prior, true, false, {
      at,
      span,
      h,
      spent: p.spent,
    });
    if (!hit || hit.t >= cutoff) return null;
    const age = p.age,
      end = p.progress;
    const move = (d) => {
      p.progress = d;
      Object.assign(e, D.along(g.raid.track.legs[p.leg], d));
    };
    // For a fixed body the contact plane is known, just as it is for
    // the reticle. A moving target still uses the relative sweep.
    const moved = prior && (h.x !== prior.x || h.z !== prior.z);
    const fixed = !hit.board && hit.t > 0 && (hit.to !== "hero" || !moved);
    const plane = (hit.x - e.x) * sin(e.angle) + (hit.z - e.z) * cos(e.angle) + 0.267;
    p.age = fixed ? min(age, arrival(p, before, plane + travel(p, age))) : before + span * hit.t;
    if (end > origin) move(end + travel(p, p.age) - travel(p, age));
    const face = head(e);
    const contact = { ...hit, x: face.x, z: face.z, y: face.y };
    const result = clash(g, e, contact, p.action, e.angle, at + (p.age - before));
    if (result === "evaded") {
      // Keep rolling toward the cable or door. A single rush must not
      // reward a dodge and then wound the same knight on a later frame.
      p.spent = true;
      p.age = age;
      if (end > origin) move(end);
    }
    return result;
  }
  // The wheel casing is strongest at the snout. A snared axle or a properly
  // timed counter opens it to the same attacks for a short window.
  function damage(g, e, n, from) {
    if (
      e.plunder !== 2 ||
      e.breach > 0 ||
      e.opening > 0 ||
      e.plunderState.phase === "open" ||
      e.stun > 0 ||
      !from
    )
      return max(1, n);
    const face = cos(bearing(e, from) - e.angle);
    return max(1, round(n * (face > 0.714 ? 0.73 : face < -0.533 ? 1.15 : 1)));
  }
  return {
    headStroke: Pendulum.stroke,
    about,
    bearing,
    project,
    pack,
    sample,
    travel,
    arrival,
    body,
    trace,
    head,
    strike,
    airtime,
    bolts,
    die,
    damage,
    gun,
    cover,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRaidArms;
