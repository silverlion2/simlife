"use strict";
// A field order takes the place of two independent attacks. The banner
// belongs to one living herald. No replacement, new spawn, loot roll or
// saved flag is needed. A fresh knight identifies a fresh expedition.
const FrostWarband = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Q = typeof module !== "undefined" ? require("./quake") : FrostQuake;
  const T = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const M = typeof module !== "undefined" ? require("./missiles") : FrostMissiles;
  const F = typeof module !== "undefined" ? require("./formation") : FrostFormation;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Wild = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const Edge = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const { sin, cos, atan2, hypot, abs, max, min } = Math;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(v, hi));
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const point = (a, angle, r) => ({ x: a.x + sin(angle) * r, z: a.z + cos(angle) * r });
  const orders = [
    { name: "荆棘冲阵", cue: "横移让过斧卫", cast: 1.53, range: 10.46 },
    { name: "裂砧震波", cue: "绕后或精准架挡", cast: 1.39, range: 7.1 },
    { name: "霜矛交射", cue: "离开两道射线", cast: 1.49, range: 9.4 },
  ];
  const fields = new WeakMap();
  const badges = new WeakMap();
  // Losing an order clears its damage and warning immediately. Preserve
  // only the last gesture while the arms come down. The simulation
  // clock also stops the return for hit stop and paused photographs.
  const gestures = new WeakMap();
  const withdrawing = (e) => gestures.get(e);
  const span = 0.191;
  const recovery = (e) => (gestures.get(e)?.left || 0) * span;
  function withdraw(g, e, charge, runAge = -1, late = 0) {
    if (e.hp > 0 && charge > 0 && late < span)
      gestures.set(e, { at: g.time - late, charge, runAge, left: 1 - late / span });
  }
  function relax(g, e) {
    const r = gestures.get(e);
    if (!r) return;
    r.left = clamp(1 - (g.time - r.at) / span);
    if (e.hp <= 0 || !r.left) gestures.delete(e);
  }
  const role = (e) => badges.get(e);
  const occupied = (e) => e.charging === true && badges.has(e);
  const eligible = (g) =>
    g.zone >= 0 &&
    g.zone < orders.length &&
    !g.caravan &&
    !g.raid &&
    !g.abbey &&
    !g.prism &&
    !g.boarding &&
    !g.finale &&
    !g.practice &&
    !g.wreck &&
    !g.siege &&
    !g.delve &&
    !g.town &&
    !g.result &&
    (g.trail ? g.trail.active >= 0 : g.wave === 2);
  const field = (g) => (g.trail ? g.trail.active : -1);
  const current = (g) => {
    const b = fields.get(g.h);
    return b && b.room === field(g) && b.zone === g.zone && b.wave === g.wave && eligible(g) ? b : null;
  };
  // Prefer the officer in a guarded room. In a clearing keep shield
  // infantry free for the front rank. On ice, pick genuinely different
  // firing angles instead of stacking two marks on top of each other.
  const blocked = (g, e) => F.obstruction(g, e, bearing(e, g.h), distance(e, g.h));
  function pair(g) {
    let best = -Infinity,
      leader,
      herald;
    // The front rank already engaged by the knight keeps fighting.
    // A free pair on the wing must be answered deliberately.
    const focus = g.lock?.hp > 0 ? g.lock : null;
    const pressure = (e) =>
      focus && e === focus ? 6.16 : focus && distance(e, focus) < 3.91 ? 3.78 : e.hp < e.max ? 1.36 : 0;
    for (const a of g.enemies) {
      if (a.creature || a.hp <= 0 || a.anchor || a.kind === 1 || (g.trail && !a.elite && a.kind !== 2))
        continue;
      const r = distance(a, g.h);
      for (const b of g.enemies) {
        if (b.kind !== 1 || b.creature || b.hp <= 0 || b.anchor) continue;
        const s = distance(b, g.h);
        const split = abs(sin(bearing(a, g.h) - bearing(b, g.h)));
        const cover = g.zone === 2 ? Number(!!blocked(g, a)) + Number(!!blocked(g, b)) : 0;
        const cost =
          0.71 * abs(r - 5.93) +
          0.38 * abs(s - 5.9) +
          max(0, 3.7 - r) * 1.55 +
          max(0, 3.86 - s) * 3.2 +
          max(0, 4.4 - distance(a, b)) * 1.7 +
          max(0, r - orders[g.zone].range) * 2.22 +
          pressure(a) +
          pressure(b) +
          (a.buckler ? 1.47 : 0) +
          cover * 3.94 +
          (interrupted(a) || interrupted(b) ? 5.7 : 0);
        const score = (g.zone === 2 ? 6.4 * split - 0.43 * abs(r - s) : 0) - cost;
        if (score > best) {
          best = score;
          leader = a;
          herald = b;
        }
      }
    }
    if (!herald) return null;
    const b = {
      zone: g.zone,
      room: field(g),
      wave: g.wave,
      leader,
      herald,
      order: orders[g.zone],
      phase: "muster",
      age: 0,
      span: 0,
      clock: 0,
    };
    fields.set(g.h, b);
    badges.set(leader, b);
    badges.set(herald, b);
    return b;
  }
  function notify(g, b, kind, where = b.leader) {
    g.emit("warband", { kind, zone: b.zone, x: where.x, z: where.z, actor: where, band: b });
  }
  function resetActor(e) {
    delete e.charging;
    if (e.squad) {
      e.squad.vx = e.squad.vz = 0;
      e.squad.attack = false;
      e.squad.press = e.squad.held = 0;
      e.squad.loft = false;
    }
  }
  function rest(b, broken) {
    const { leader, herald } = b;
    for (const e of [leader, herald]) {
      resetActor(e);
      if (e.hp <= 0) continue;
      e.cool = max(e.cool, e === herald ? 1.69 : 1.03);
      if (e.elite) e.pulse = max(e.pulse, 1.34);
    }
    b.phase = broken ? "broken" : "spent";
    b.age = 0;
  }
  function open(g, e, t) {
    if (e.hp <= 0 || e.opening > 0) return;
    e.opening = t;
    e.stun = max(e.stun, 0.46);
    // Match the visual timer used by the torso after a broken guard.
    // The actual interrupt above still ends after 460 ms.
    e.staggered = max(e.staggered || 0, 0.51);
    g.tally.openings++;
    g.emit("opening", e);
  }
  function sever(g, b, kind = "sever", source = b.leader) {
    const { leader, herald } = b;
    if (b.phase === "signal") {
      const charge = clamp(b.age / b.span);
      withdraw(g, leader, charge);
      withdraw(g, herald, charge);
    } else if (b.phase === "run") withdraw(g, leader, 1, b.age);
    if (leader.wind && leader.wind === b.edge) leader.wind = null;
    rest(b, true);
    const e = leader.hp > 0 ? leader : herald;
    if (e.hp > 0) {
      P.kick(e, e.angle + Math.PI, 1.14, 0.39, -0.49, P.profile(g, e)[1]);
      open(g, e, 1.45);
    }
    notify(g, b, kind, source);
  }
  const interrupted = (e) => e.hp <= 0 || e.stun > 0 || e.breach > 0;
  // Burn ticks, reflected damage and an ally's routine nips don't count
  // as a deliberate cut. Actual breaks, freezes and deaths always matter.
  const direct = new Set(["blade", "art", "arrow", "flurry", "cross", "salvo", "spark", "riposte"]);
  function contact(g, e, hit) {
    const b = badges.get(e);
    if (!b || current(g) !== b) return;
    if (e.hp <= 0) gestures.delete(e);
    // The floor cannot ring if a timed guard turned the blade. Test
    // the actual steel contact, including keepers immune to normal stun.
    if (b.phase === "hammer" && e === b.leader && e.striking && hit.source === "riposte")
      return sever(g, b, "stop");
    if (b.phase !== "signal") return;
    if (interrupted(e) || hit.broken || (e === b.herald && direct.has(hit.source))) sever(g, b, "sever", e);
  }
  function lane(g, e, target) {
    const angle = bearing(e, target);
    const from = { x: e.x, z: e.z };
    const r = distance(from, target);
    // Local staff, sword and vaulted quill lengths differ. Keep the
    // muzzle on the near side of the knight at close quarters.
    const reach = e.kind === 2 ? 2.37 : e.kind === 1 ? 1.27 : 1.71 * M.scale(e);
    const z0 = min(max(0.21, r - 0.45), reach);
    const start = point(from, angle, z0);
    const y = e.kind === 2 ? 2.34 : e.kind === 1 ? 1.61 : 1.36 * M.scale(e);
    const orb = { high: false, zone: g.zone, y: y / M.scale(e), z0: z0 / M.scale(e) };
    const length = Ray.ray(g, start, angle, 5.5 * 3.82);
    return {
      owner: e,
      from,
      angle,
      start,
      y,
      travel: max(0, r - z0) / 5.5,
      length,
      orb,
      delay: 0,
      loose: false,
    };
  }
  // A brush with a passing ally moves the feet. Track the fixed socket
  // with the hands, never move the telegraphed lane toward the player.
  function faceSocket(p) {
    p.orb.z0 = distance(p.owner, p.start) / M.scale(p.owner);
    return bearing(p.owner, p.start);
  }
  function issue(g, b) {
    const { leader: a, herald: h, zone } = b;
    for (const e of [a, h]) {
      resetActor(e);
      e.charging = true;
      e.arcCast = null;
    }
    b.phase = "signal";
    b.age = 0;
    b.span = max(b.order.cast, a.cool, h.cool);
    b.target = { x: g.h.x, z: g.h.z, angle: g.h.angle };
    b.from = { x: a.x, z: a.z };
    b.origin = { x: h.x, z: h.z };
    b.angle = bearing(a, b.target);
    b.before = b.target;
    b.aim = bearing(h, zone === 2 ? b.target : a);
    const w = a.kind === 2 ? Edge.challenge(g, a, false) : Edge.start(g, a);
    w.angle = b.angle;
    if (zone === 0) {
      b.edge = w;
      b.length = clamp(distance(a, b.target) - (a.kind === 2 ? 1.98 : 1.19), 0, 9.27);
      b.end = point(a, b.angle, b.length);
      b.track = 0;
      b.width = P.profile(g, a)[0] + P.knightRadius;
    } else if (zone === 1) {
      b.arc = { ...b.from, angle: b.angle, half: 0.596, inner: w.range, r: 7.59, spent: false, at: 0 };
      b.end = point(b.from, b.angle, w.length);
    } else {
      b.lanes = [lane(g, a, b.target), lane(g, h, b.target)];
      const meet = max(b.lanes[0].travel, b.lanes[1].travel);
      for (const p of b.lanes) p.delay = meet - p.travel;
    }
    notify(g, b, "signal", h);
  }
  function align(e, angle, dt) {
    const turn = angle - e.angle;
    e.angle += clamp(atan2(sin(turn), cos(turn)), -4.36 * dt, 4.36 * dt);
    if (e.squad) {
      e.squad.rate = e.squad.yaw = e.squad.gaze = 0;
      e.squad.moving = false;
    }
  }
  const ready = (e) =>
    !interrupted(e) && !e.wind && !(e.opening > 0 || e.swing > 0 || e.castTime > 0 || e.buckler?.lift > 0);
  function muster(g, b, dt) {
    const { leader, herald } = b;
    if (g.intro > (g.trail ? 0 : 0.32)) return;
    b.clock += dt;
    if (b.clock > 12 || leader.hp <= 0 || herald.hp <= 0) {
      b.phase = "spent";
      return;
    }
    // The first stolen instrument is a story beat. Never replace it.
    if (leader.kind === 2 && (!leader.turn || g.danger.length)) return;
    // Let a blocked shooter try its ordinary sidestep before locking
    // the lanes. After commitment a late crossing can catch an ally.
    if (b.zone === 2 && b.clock < 0.78 && (blocked(g, leader) || blocked(g, herald))) return;
    if (
      ready(leader) &&
      ready(herald) &&
      distance(g.h, leader) <= b.order.range &&
      distance(g.h, herald) <= (b.zone === 2 ? 10.26 : 12.2)
    )
      issue(g, b);
  }
  // Only the free feet of sentries answer the signal. Directly
  // walking them out of the way would bypass acceleration, traction,
  // braced shields, stunned bodies and the knight blocking a route.
  function clearLane(g, b, e, start, angle, length, width) {
    const t = e.squad;
    if (!t?.moving || e === b.leader || e === b.herald || e.stun > 0 || e.wind || e.buckler?.hold > 0) return;
    const sn = sin(angle),
      cs = cos(angle);
    const dx = e.x - start.x + t.vx * 0.16,
      dz = e.z - start.z + t.vz * 0.16;
    const parallel = dx * sn + dz * cs;
    if (parallel < -0.1 || parallel > length + 0.42) return;
    const across = dx * cs - dz * sn;
    const room = P.profile(g, e)[0] + width + 0.194;
    const need = room - abs(across);
    if (need <= 0) return;
    const side = abs(across) > 0.023 ? Math.sign(across) : t.i % 2 ? 1 : -1;
    if (!g.combatFloor(e.x + cs * side * 0.42, e.z - sn * side * 0.42)) return;
    const limit = e.kind ? 1.68 : 2.162;
    const lateral = side * min(limit, 5.6 * need);
    const along = clamp(t.dx * sn + t.dz * cs, -0.79, 0.79);
    const k = limit / max(limit, hypot(lateral, along));
    t.dx = (sn * along + cs * lateral) * k;
    t.dz = (cs * along - sn * lateral) * k;
    t.attack = false;
    t.waiting = true;
  }
  function spread(g, b) {
    if (b.zone === 1) return;
    for (const e of g.enemies) {
      if (!b.zone) {
        clearLane(g, b, e, b.from, b.angle, b.length, b.width - P.knightRadius);
        // A loaded rear mage holds a shot which would intercept its
        // advancing officer. A knight can still draw a shot already loose.
        const t = e.squad;
        if (e.kind === 1 && t?.attack && cos(t.aim - b.angle) > 0.42) {
          t.attack = false;
          t.waiting = true;
        }
      } else for (const p of b.lanes) clearLane(g, b, e, p.start, p.angle, p.travel * 5.5, 0.167);
    }
  }
  function guide(g, e, dt) {
    if (occupied(e)) return true;
    if (e.creature !== 1 || g.zone !== 0 || e.stun > 0 || e.hunt || e.landingBite || g.intro > 0)
      return false;
    const b = current(g);
    if (!b || (b.phase !== "signal" && b.phase !== "run")) return false;
    // The hound runs the outside of the formation. Once it has
    // crouched for its own leap, the original landing and collisions
    // take priority. The player can still pin it across the rush.
    const s = sin(b.angle),
      c = cos(b.angle);
    const dx = e.x - b.from.x,
      dz = e.z - b.from.z;
    const across = dx * c - dz * s;
    const along = dx * s + dz * c;
    if (along < -2 || along > b.length + 1.95 || abs(across) > 3.18) return false;
    const offset = across < 0 ? -2.52 : 2.52;
    const x = b.end.x + c * offset,
      z = b.end.z - s * offset;
    const span = hypot(x - e.x, z - e.z);
    const k = min(1, (Wild.beasts[0].speed * dt) / max(0.002, span));
    const vx = (x - e.x) * k,
      vz = (z - e.z) * k;
    if (!g.combatFloor(e.x + vx, e.z + vz)) return false;
    const aim = span > 0.39 ? atan2(vx, vz) : bearing(e, g.h);
    align(e, aim, dt);
    g.moveBy(e, vx, vz);
    e.walk += hypot(vx, vz) * 3.71;
    e.cool = max(0.23, e.cool - dt);
    return true;
  }
  function clash(g, b, other, dt) {
    const a = b.leader;
    // Invert the smooth stride to recover speed at the actual contact
    // point, not at the end of the tick. A late brush carries less force.
    const at = clamp(b.track / b.length);
    const u = 0.5 - sin(Math.asin(1 - 2 * at) / 3);
    const speed = (6 * b.length * u * (1 - u)) / b.span;
    const x = sin(b.angle),
      z = cos(b.angle);
    if (other) {
      // Give the contact solver the actual closing direction. It checks
      // mass, bucklers, animal spines and momentum transfer before recoil.
      a.knockX = speed * x;
      a.knockZ = speed * z;
      P.separate(g, a, other, dt);
      a.knockX = a.knockZ = 0;
    } else {
      P.clash(g, { x: a.x, z: a.z, height: 1.32, material: "stone" }, b.angle, 1, true, true);
    }
    sever(g, b, "clash");
  }
  function cut(g, b) {
    const a = b.leader;
    rest(b, false);
    a.angle = b.angle;
    I.prepare(g, a);
    // The original edge described the rushing lane. Bind the weight
    // transfer to this particular cut, never to a subsequent attack.
    b.edge = a.wind;
    if (a.kind === 2) a.spellDue = true;
  }
  function run(g, b, dt) {
    const a = b.leader;
    if (interrupted(a)) return sever(g, b, "stop");
    const u = clamp(b.age / b.span);
    const wanted = b.length * u * u * (3 - 2 * u);
    const r = P.profile(g, a)[0];
    const total = wanted - b.track;
    const old = b.before;
    b.before = { x: g.h.x, z: g.h.z, angle: g.h.angle };
    const before = b.age < dt ? Ray.between(old, g.h, 1 - b.age / dt) : old;
    const encounter =
      g.h.dash > 0 || g.evading > 0
        ? Infinity
        : Ray.capsule(a, point(a, b.angle, total), before, g.h, r + P.knightRadius + 0.026);
    const finish = Number.isFinite(encounter) ? b.track + total * encounter : Infinity;
    // Small sweeps stop the lead shoulder before a living body, even on
    // the last low-rate frame. A crossing knight can plant a guard or
    // step aside. No contact damage is attached to the movement itself.
    while (wanted - b.track > 1e-7) {
      const step = min(0.039, wanted - b.track);
      const p = point(a, b.angle, step);
      if (!g.combatFloor(p.x, p.z)) return clash(g, b, null, dt);
      if (b.track + step >= finish) return cut(g, b);
      a.x = p.x;
      a.z = p.z;
      b.track += step;
      a.walk += 4.673 * step;
      for (const e of g.enemies) {
        if (e === a || e.hp <= 0 || e.hunt?.leap) continue;
        const gap = P.distanceToBody(a, e);
        if (gap >= r + P.profile(g, e)[0]) continue;
        // A neighbour already brushing the back of the coat is not
        // struck again while the captain is moving away from it.
        const facing = (e.x - a.x) * sin(b.angle) + (e.z - a.z) * cos(b.angle);
        if (facing > 0.001) return clash(g, b, e, dt);
      }
    }
    if (u >= 1) cut(g, b);
  }
  // Intersect the moving footprint with both sides of the advertised
  // fan before testing the moving annulus. A runner can cross a side
  // and both radii in one frame with neither endpoint inside.
  function crossing(arc, before, after, old, progress, end = 1) {
    let lo = 0,
      hi = end;
    for (const side of [-1, 1]) {
      const normal = arc.angle + side * (arc.half - Math.PI / 2);
      const signed = (u) => (u.x - arc.x) * sin(normal) + (u.z - arc.z) * cos(normal);
      const a = signed(before),
        b = signed(after);
      if (a < 0 && b < 0) return null;
      if (a < 0) lo = max(lo, a / (a - b));
      else if (b < 0) hi = min(hi, a / (a - b));
    }
    if (lo > hi || !end) return null;
    const at = (u) => old + (progress - old) * (u / end);
    return Q.crossing(arc, before, after, lo, hi, at(lo), at(hi));
  }
  function pulse(g, b, dt) {
    const arc = b.arc;
    const begin = arc.at;
    const end = min(1, ((1 - begin) * b.span) / dt);
    const u = min(1, begin + dt / b.span);
    const hit = !arc.spent && crossing(arc, b.before, g.h, begin, u, end);
    arc.at = u;
    b.before = { x: g.h.x, z: g.h.z };
    if (hit) {
      arc.spent = true;
      const material = T.paving(g, hit.x, hit.z) || "stone";
      const load = (1.09 - 0.44 * hit.at) * (material === "ash" ? 0.657 : 1);
      const quake = { ...hit, material, load, sole: T.worn(g) };
      const at = g.time - dt + (hit.at - begin) * b.span;
      g.hurt(13, { x: arc.x, z: arc.z, quake }, "spell", b.herald, at);
    }
    if (u >= 1) b.phase = "spent";
  }
  function hammer(g, b) {
    const a = b.leader;
    if (interrupted(a) || interrupted(b.herald) || a.turned) return sever(g, b, "stop");
    if (a.wind === b.edge) return;
    if (!(a.swing > 0)) return sever(g, b, "stop");
    rest(b, false);
    b.phase = "pulse";
    b.span = 0.898;
    b.before = { x: g.h.x, z: g.h.z };
    if (a.kind !== 2) P.clash(g, { ...b.end, height: 0.193, material: "stone" }, b.angle, 2, true, true);
    notify(g, b, "pulse", b.end);
  }
  function volley(g, b, dt) {
    for (const p of b.lanes) {
      if (p.loose) continue;
      const e = p.owner;
      if (interrupted(e) || distance(e, p.from) > 0.36) {
        withdraw(g, e, 1);
        resetActor(e);
        p.loose = true;
        continue;
      }
      e.angle = faceSocket(p);
      if (p.delay > b.age + 1e-8) continue;
      resetActor(e);
      p.loose = true;
      M.loose(g, e, { angle: p.angle, t: -clamp(b.age - p.delay, 0, dt), orb: p.orb });
    }
    if (b.lanes.every((p) => p.loose)) rest(b, false);
  }
  function release(g, b, dt) {
    const a = b.leader;
    a.angle = b.angle;
    b.herald.angle = b.aim;
    b.age = max(0, b.age - b.span);
    if (b.zone !== 2) withdraw(g, b.herald, 1, -1, b.age);
    notify(g, b, "release");
    if (b.zone === 0) {
      b.phase = "run";
      b.span = 0.122 + b.length / 8.92;
      resetActor(b.herald);
      b.herald.cool = 1.93;
      run(g, b, dt);
    } else if (b.zone === 1) {
      b.phase = "hammer";
      I.prepare(g, a);
      b.edge = a.wind;
      if (a.kind === 2) a.spellDue = true;
    } else {
      b.phase = "volley";
      volley(g, b, dt);
    }
  }
  function step(g, dt) {
    if (!(dt > 0) || !eligible(g)) return;
    if (g.intro > 0.34) return;
    const b = current(g) || pair(g);
    if (!b) return;
    relax(g, b.leader);
    relax(g, b.herald);
    if (b.phase === "muster") muster(g, b, dt);
    if (b.phase === "spent" || b.phase === "broken" || b.phase === "muster") return;
    for (const actor of [b.leader, b.herald]) if (occupied(actor)) actor.cool = max(0, actor.cool - dt);
    b.age += dt;
    if (b.phase === "pulse") return pulse(g, b, dt);
    if (b.phase === "volley") return volley(g, b, dt);
    if (b.phase === "hammer") return hammer(g, b);
    if (b.phase === "run") {
      spread(g, b);
      return run(g, b, dt);
    }
    const { leader, herald } = b;
    if (interrupted(leader) || distance(leader, b.from) > 0.36) return sever(g, b);
    if (interrupted(herald) || distance(herald, b.origin) > 0.36) return sever(g, b, "sever", herald);
    align(leader, b.zone === 2 ? faceSocket(b.lanes[0]) : b.angle, dt);
    align(herald, b.zone === 2 ? faceSocket(b.lanes[1]) : b.aim, dt);
    spread(g, b);
    if (b.age >= b.span) release(g, b, dt);
    else b.before = { x: g.h.x, z: g.h.z, angle: g.h.angle };
  }
  function hint(e) {
    const b = role(e);
    if (!b || !occupied(e)) return "";
    if (b.phase === "signal") {
      const who = b.herald === e ? "旗手 · 可打断" : b.order.name;
      return who + "　" + max(0, b.span - b.age).toFixed(1) + " 秒";
    }
    if (b.phase === "run") return "向两侧避开冲阵";
    if (b.phase === "hammer") return "近身精准架挡可阻止震波";
    if (b.phase === "volley") return "错峰齐射";
    return "";
  }
  return { orders, current, role, occupied, guide, crossing, contact, step, hint, withdrawing, recovery };
})();
if (typeof module !== "undefined") module.exports = FrostWarband;
