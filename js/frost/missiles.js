"use strict";
// Only the direction, energy, and release time enter simulation. Visual
// effects may query the same staff socket and trajectory at any frame.
const FrostMissiles = (() => {
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const B = typeof module !== "undefined" ? require("./bulwark") : FrostBulwark;
  const { sin, cos, hypot, atan2, min, max, abs } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const fall = 9.81;
  const gem = 1.279;
  const scale = (e) => (e.elite ? 1.038 : 0.91);
  function channel(g, e) {
    const high = !!e.squad?.loft;
    const duration = high ? 0.692 : 0.401;
    // A high throw fixes a point on the floor, a direct cast fixes
    // a direction. Neither follows the player during the tell.
    const r = hypot(g.h.x - e.x, g.h.z - e.z);
    const t = clamp(1.047 + 0.043 * r, 1.124, 1.378);
    const orb = {
      high,
      x: g.h.x,
      z: g.h.z,
      zone: e.province ?? g.zone,
      r: 1.413,
      t,
      max: t,
      shape: "lob",
      y: high ? 2.286 : 1.793,
      z0: high ? 1.139 : clamp((r - 0.33) / scale(e), 0.937, 1.43),
    };
    return { angle: e.angle, t: duration, max: duration, ranged: true, range: 7.5, orb };
  }
  function socket(e, orb) {
    const k = scale(e),
      z = orb.z0 * k;
    return { x: e.x + sin(e.angle) * z, y: orb.y * k, z: e.z + cos(e.angle) * z };
  }
  function loose(g, e, w) {
    const { orb } = w;
    const start = socket(e, orb);
    const grace = max(0, -w.t);
    e.arcCast = orb;
    e.swing = 0.32;
    e.cool = orb.high ? 2.472 : 1.933;
    if (e.squad) {
      e.squad.held = 0;
      e.squad.loft = false;
    }
    if (orb.high) {
      const p = { ...orb, start, grace };
      g.danger.push(p);
      g.emit("castHigh", p);
      return;
    }
    const p = {
      ...start,
      vx: sin(w.angle) * 5.5,
      vz: cos(w.angle) * 5.5,
      owner: e,
      comet: { start, age: 0, grace, zone: orb.zone },
    };
    // A tree crossing the staff during wind-up can stop a shot before it
    // clears the socket. The caster remains committed to the release.
    if (g.range) {
      const block = P.obstacle(g, e, start, bead);
      if (block) {
        impactCover(g, p, block, 0);
        return;
      }
      if (!g.clearSight(e, start, bead)) return;
    }
    g.shots.push(p);
    g.emit("castLow", p);
  }
  // The first movement after release consumes only the portion of the
  // current tick remaining after the end of the wind-up.
  function elapsed(q, dt) {
    if (q.grace == null) return dt;
    const n = min(dt, q.grace);
    delete q.grace;
    return n;
  }
  // Position and tangent in metres. Gravity stays constant at every
  // throw distance, with only the initial velocity changing.
  function path(p, age = p.max - p.t) {
    const t = clamp(age, 0, p.max),
      a = p.start;
    const vx = (p.x - a.x) / p.max,
      vz = (p.z - a.z) / p.max;
    const vy = (0.087 - a.y) / p.max + 0.5 * fall * p.max;
    return {
      x: a.x + vx * t,
      y: a.y + vy * t - 0.5 * fall * t * t,
      z: a.z + vz * t,
      vx,
      vy: vy - fall * t,
      vz,
      angle: atan2(vx, vz),
    };
  }
  function height(q, age = q.age) {
    const u = clamp(age / 0.39);
    return q.start.y - (q.start.y - 1.095) * u * (2 - u);
  }
  // Use the position at the beginning of the tick for a relative sweep.
  // One shared history serves all in-flight spells, never a save file.
  function poses(g, dt = 0) {
    const fan =
      g.shots.some((p) => p.plume) ||
      g.enemies.some((e) => e.creature === 3 && e.hunt && !e.hunt.fired && e.hunt.time <= dt);
    const flight =
      ((g.pet?.id === 0 || g.pet?.id === 3) && g.pet.craft?.time <= dt) ||
      (g.pet?.id === 2 && (g.pet.plumes || g.pet.craft?.time <= dt)) ||
      !!g.pet?.field;
    if (!fan && !flight && (!g.shots.length || (!g.art?.brace?.raised && !g.shots.some((p) => p.comet))))
      return null;
    const old = new Map();
    for (const u of [g.h, ...g.enemies]) old.set(u, { x: u.x, z: u.z, angle: u.angle });
    if (fan || g.art?.brace?.raised) old.get(g.h).board = Face.frame(g, fan);
    return old;
  }
  const bead = 0.167;
  function sweep(g, p, e, prev, step) {
    const q = p.comet;
    const x = p.x - prev.x,
      z = p.z - prev.z;
    const dx = p.vx * step + prev.x - e.x,
      dz = p.vz * step + prev.z - e.z;
    const [radius, , , cap] = P.profile(g, e);
    const near = radius + bead;
    let fraction = Infinity;
    let mark = /** @type {{x:number,y:number,z:number,side:number}|null} */ (null);
    const a = dx * dx + dz * dz,
      b = x * dx + z * dz,
      c = x * x + z * z - near * near;
    const disc = b * b - a * c;
    if (c <= 0) fraction = 0;
    else if (disc >= 0 && b < 0 && a > 1e-12) fraction = (-b - Math.sqrt(disc)) / a;
    // The bolt can pass above a low creature. Its height curve is
    // monotone, so solve for the instant the bead first dips under the cap.
    if (fraction <= 1 && height(q, q.age + fraction * step) > cap + bead) {
      if (cap + bead < 1.095 || step <= 0) fraction = Infinity;
      else {
        const dip = 0.39 * (1 - Math.sqrt(max(0, (cap + bead - 1.095) / (q.start.y - 1.095))));
        const t = clamp((dip - q.age) / step);
        fraction = dip <= q.age + step && hypot(x + t * dx, z + t * dz) <= near ? t : Infinity;
      }
    }
    const distance = hypot(p.vx, p.vz) * step;
    if (distance > 1e-6 && B.ready(e)) {
      const o = {
        x: p.x,
        z: p.z,
        ox: p.x,
        oz: p.z,
        speed: distance / step,
        nose: bead,
        radius: bead * 0.723,
      };
      const turn = e.angle - (prev.angle ?? e.angle);
      const drift = {
        vx: (e.x - prev.x) / distance,
        vz: (e.z - prev.z) / distance,
        spin: atan2(sin(turn), cos(turn)) / distance,
        remaining: distance,
      };
      const contact = B.flight(e, o, p.vx / o.speed, p.vz / o.speed, (_, t) => height(q, q.age + t), drift);
      if (contact && contact.at / distance <= min(fraction, 1)) {
        fraction = contact.at / distance;
        mark = contact.mark;
      }
    }
    if (e === g.h && g.art.brace?.raised && !g.protectedAt(g.time)) {
      const crossing = Face.flight(
        g,
        p,
        prev,
        step,
        bead,
        (t) => height(q, q.age + t),
        (2 * abs(q.start.y - 1.095) * max(0, 1 - q.age / 0.39)) / 0.39,
        min(1, fraction),
        (2 * abs(q.start.y - 1.095)) / (0.39 * 0.39),
        null,
        g.guardStart(g.time - step, step),
      );
      if (crossing) return { e, fraction: crossing.fraction, board: crossing.stop, mark: null };
      // Missing the rim does not license an automatic block on the
      // subsequent capsule hit, even if the direction is inside the arc.
      return fraction <= 1 ? { e, fraction, board: null, mark: null } : null;
    }
    if (
      e === g.h &&
      (g.art.guard > 0 || g.art.guardUntil > 0) &&
      !g.protectedAt(g.time) &&
      !(g.art.press?.stroke >= 0)
    ) {
      // A braced player turns the shield toward the projectile. Aim
      // at its face, ahead of the body capsule, during this guard only.
      const sx = -p.vx / 5.5,
        sz = -p.vz / 5.5;
      const facing = sin(e.angle) * sx + cos(e.angle) * sz;
      const along = x * sx + z * sz,
        toward = -dx * sx - dz * sz;
      if (facing >= 0.058 && along > near && toward > 1e-7) {
        const at = max(g.guardStart(g.time - step, step), (along - 1.09 - bead) / toward);
        if (
          at <= 1 &&
          (g.art.guard > 1e-9 || g.art.guardUntil > g.time - step + step * at + 1e-9) &&
          at < fraction &&
          Math.abs((x + dx * at) * sz - (z + dz * at) * sx) < 0.413 + bead &&
          height(q, q.age + at * step) < 1.667
        )
          fraction = at;
      }
    }
    return fraction <= 1 ? { e, fraction, mark } : null;
  }
  // A shard can leave the caster partway through a tick or stop short
  // at a warned end cap. Sweep only the matching portion of the stride.
  function shard(g, p, before, prior, dt, available, step, radius) {
    const first = dt ? (dt - available) / dt : 0;
    const last = step < available ? first + step / dt : 1;
    const now = first || last < 1 ? Ray.snap(g) : g.h;
    const a = first ? Ray.between(prior, now, first) : prior;
    const b = last < 1 ? Ray.between(prior, now, last) : now;
    const body = Ray.capsule(before, p, a, b, radius);
    const start = g.time - available;
    const held = g.art.brace?.raised && !g.protectedAt(g.time);
    let stop;
    if (held) {
      // The crystal point projects beyond the centre. It must reach the
      // raised plate before the body, while protection is available.
      const offset = 0.149 / (hypot(p.vx, p.vz) || 1);
      const ray = { x: before.x + p.vx * offset, z: before.z + p.vz * offset, vx: p.vx, vz: p.vz };
      stop = Face.flight(
        g,
        ray,
        a,
        step,
        0.143,
        () => 0.95,
        0,
        min(1, body),
        0,
        b,
        g.guardStart(start, step),
      );
    }
    const t = stop?.fraction ?? body;
    if (t > 1) return null;
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      at: start + t * step,
      board: held ? stop?.stop ?? null : undefined,
    };
  }
  function touch(g, p, hit, dt) {
    const { e, fraction, mark } = hit;
    const direct = e === g.h,
      t = dt * fraction;
    const x = p.x + p.vx * t,
      z = p.z + p.vz * t;
    const y = height(p.comet, p.comet.age + t);
    const origin = { x: e.x - p.vx, z: e.z - p.vz, board: hit.board };
    if (direct) g.hurt(13, origin, "missile", p.owner, g.time - dt + t);
    else {
      g.tally.stray++;
      if (mark) B.stray(g, e, origin, mark);
      else g.crossfire(e, origin);
    }
    g.emit("orbStop", { x, y, z, zone: p.comet.zone, stray: !direct });
  }
  function impactCover(g, p, block, t) {
    const y = min(block.height - 0.113, height(p.comet, p.comet.age + t));
    P.clash(g, block, atan2(p.vx, p.vz), 4, false, true, null, 1, y);
    g.emit("orbStop", { x: block.x, y, z: block.z, zone: p.comet.zone, stray: false });
  }
  function fly(g, p, dt, previous) {
    const q = p.comet;
    const start = q.grace != null;
    const step = elapsed(q, dt);
    // Test the complete time interval against the same trunks and boulders
    // as the player's arrows. Resolve the closest valid body or surface.
    const end = g.range ? { x: p.x + p.vx * step, z: p.z + p.vz * step } : null;
    const block = end && P.obstacle(g, p, end, bead);
    if (end && !block && !g.clearSight(p, end, bead)) return false;
    const limit = block ? block.at / max(1e-9, step * hypot(p.vx, p.vz)) : Infinity;
    const against = (e) => {
      const hit = sweep(g, p, e, (!start && previous?.get(e)) || e, step);
      return hit && hit.fraction < limit ? hit : null;
    };
    const hero = q.evaded ? null : against(g.h);
    let first = /** @type {ReturnType<typeof sweep>} */ (null);
    for (const e of g.enemies) {
      if (e === p.owner || e.hp <= 0 || e.kind === 2 || e.shield || e.hunt?.leap) continue;
      // Crossfire can trip an attacker from this pack, never a sleeping
      // group, a retreating animal or a separate guardian encounter.
      if (g.range && (!e.awake || e.returning || e.nest !== p.owner?.nest)) continue;
      const hit = against(e);
      if (
        hit &&
        (!first ||
          hit.fraction < first.fraction ||
          (hit.fraction === first.fraction && hit.mark && !first.mark))
      )
        first = hit;
    }
    if (hero && (!first || hero.fraction < first.fraction)) {
      const at = g.time - step + step * hero.fraction;
      if (g.evadingAt(at) && g.protectedAt(at)) {
        // A well-timed dash earns the normal dodge. The projectile
        // continues past the knight and can still catch a pursuer.
        g.hurt(13, p, "missile", p.owner, at);
        q.evaded = true;
      } else first = hero;
    }
    if (first) {
      touch(g, p, first, step);
      return false;
    }
    if (block) {
      impactCover(g, p, block, limit * step);
      return false;
    }
    q.age += step;
    p.y = height(q);
    p.x += p.vx * step;
    p.z += p.vz * step;
    // In the open world the sweep used the bead's actual radius. A
    // walking footprint here would erase it just before hitting a trunk.
    return q.age < 3.82 && (g.range ? hypot(g.h.x - p.x, g.h.z - p.z) < 21 : g.combatFloor(p.x, p.z));
  }
  // Keep the mage and the other guard stationary in the practice lane.
  // Only the drill clock and intended throw change. Contacts use the
  // live world above, including a moving knight and the actual guard.
  function instruct(g, e, dt) {
    if (e.kind !== 1 || e.stun > 0 || g.intro > 0 || g.practice.finished != null) return false;
    const dx = g.h.x - e.x,
      dz = g.h.z - e.z;
    if (e.swing <= 0.041) {
      const gap = atan2(dx, dz) - e.angle;
      e.angle += clamp(atan2(sin(gap), cos(gap)), -4.861 * dt, 4.861 * dt);
    }
    e.cool -= dt;
    if (e.cool > 0 || e.swing > 0 || hypot(dx, dz) > 7.53 || cos(atan2(dx, dz) - e.angle) < 0.998)
      return false;
    e.squad.task = e.turn++ % 3;
    e.squad.loft = e.squad.task === 2;
    if (g.practice.started < 0) g.practice.started = g.time;
    return true;
  }
  // Do not assume the player is standing at the initial lesson point.
  // A sidestep can leave the trajectory before a button is pressed.
  function cue(g) {
    const e = g.enemies[0],
      p = g.shots.find((p) => p.comet);
    const task = e?.squad?.task ?? 0;
    if (!p) return { task, eta: Infinity, at: 0, off: false, approach: false };
    const dx = g.h.x - p.x,
      dz = g.h.z - p.z;
    const speed = hypot(p.vx, p.vz);
    const space = task === 1 ? bead + P.profile(g, g.h)[0] : bead + 1.09;
    const along = (dx * p.vx + dz * p.vz) / speed;
    const side = (dx * p.vz - dz * p.vx) / speed;
    const eta = (along - space) / speed;
    const off = Math.abs(side) > 0.566 || along < 0 || !!p.comet.evaded;
    return { task, eta, off, approach: true, at: clamp(1 - eta / 0.732) };
  }
  function slow(g) {
    if (!g.practice?.slow) return 1;
    if (g.danger.some((p) => p.shape === "lob") || g.enemies[0]?.wind?.orb?.high) return 0.57;
    const { task, eta, off, approach } = cue(g);
    if (!approach || off || g.h.dash > 0 || g.art.guard > 0) return 1;
    return eta <= (task === 1 ? 0.285 : 0.159) ? 0.063 : 0.64;
  }
  return {
    gem,
    scale,
    channel,
    socket,
    path,
    loose,
    elapsed,
    height,
    poses,
    shard,
    sweep,
    fly,
    instruct,
    cue,
    slow,
  };
})();
if (typeof module !== "undefined") module.exports = FrostMissiles;
