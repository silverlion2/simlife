"use strict";
// All sentries choose a step from the same set of enemy positions. Bodies
// are still separated by the shared contact solver after the step. No path,
// targeting decision, or turn angle depends on how often the view renders.
const FrostFormation = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { sin, cos, hypot, atan2, exp, min, max, abs, sqrt } = Math;
  const clamp = (v, l = 0, h = 1) => min(h, max(l, v));
  const wrap = (r) => atan2(sin(r), cos(r));
  const pace = [2.162, 1.984, 2.322];
  const pivot = [4.558, 3.723, 4.996];
  const allowed = (g) => g.zone < 3 && !g.raid && !g.abbey && !g.prism && !g.boarding && !g.delve && !g.siege && !g.wreck && !g.practice && !g.town;
  const human = (e) => !e.raider && !e.creature && e.kind < 2 && e.hp > 0 && !e.anchor;
  function create(i) {
    return {
      i,
      yaw: 0,
      gaze: 0,
      rate: 0,
      vx: 0,
      vz: 0,
      dx: 0,
      dz: 0,
      aim: 0,
      range: 0,
      moving: false,
      file: 0,
      side: 0,
      commit: 0,
      blocked: false,
      attack: false,
      turned: false,
      seen: 0,
      waiting: false,
      retreat: false,
      press: 0,
      held: 0,
      loft: false,
    };
  }
  // The patrol and the formation share one rate. Steering from a path
  // onto a target must not spend the angular acceleration budget twice.
  function turn(e, t, aim, dt, limit, acc, locked = false) {
    let delta = wrap(aim - e.angle);
    // Prevent oscillation exactly behind the actor.
    if (abs(delta) > 3.02 && t.rate * delta < 0) delta += Math.sign(t.rate) * Math.PI * 2;
    if (locked) t.rate = 0;
    else {
      const count = min(128, max(1, Math.ceil(dt * 120)));
      const step = dt / count;
      for (let i = 0; i < count; i++) {
        const speed = Math.sign(delta) * min(limit, sqrt(2 * acc * abs(delta)));
        const previous = t.rate;
        t.rate += clamp(speed - previous, -acc * step, acc * step);
        let change = (previous + t.rate) * 0.5 * step;
        if (change * delta >= 0 && abs(change) >= abs(delta)) {
          change = delta;
          t.rate = 0;
        }
        e.angle += change;
        delta -= change;
      }
    }
    return delta;
  }
  // The feet have to brake when a target crosses the rear hemisphere.
  // Cap acceleration and angular velocity independently. The head can
  // lead a turn, but cannot continue tracking through a strike or freeze.
  function survey(g, e, t, dt) {
    const x = g.h.x - e.x,
      z = g.h.z - e.z;
    const r = hypot(x, z);
    const aim = r < 1e-6 ? e.angle : atan2(x, z);
    const raised = e.buckler?.lift > 0 || e.buckler?.hold > 0;
    const locked = !!(e.wind || e.charging || e.stun > 0 || e.castTime > 0 || e.swing > 0.137);
    const limit = (e.kind === 1 ? 3.591 : pivot[e.province ?? g.zone]) * (e.elite ? 0.958 : 1);
    const acc = limit * (e.kind === 1 ? 6.47 : 7.24);
    const delta = turn(e, t, aim, dt, limit, acc, locked || raised);
    const look = locked ? 0 : clamp(delta, -0.937, 0.937);
    t.gaze += (look - t.gaze) * (1 - exp(-dt * (locked ? 17.4 : 22.09)));
    t.yaw += (t.rate * 0.167 - t.yaw) * (1 - exp(-dt * 13.83));
    t.range = r;
    t.aim = aim;
    t.attack = t.waiting = t.retreat = t.blocked = t.moving = false;
    t.dx = t.dz = 0;
    t.file = 0;
    t.commit = max(0, t.commit - dt);
    if (cos(delta) > 0.74) t.seen += dt;
    else t.seen = 0;
    if (t.seen > 0.314) t.turned = false;
    if (locked || raised || g.intro > 0) {
      t.vx = t.vz = 0;
      return false;
    }
    return true;
  }
  // A caster chooses a side from the nearest silhouette overlapping his
  // line to the knight. Return a signed lateral displacement recommendation.
  function obstruction(g, e, aim, r, x = e.x, z = e.z) {
    const s = sin(aim),
      c = cos(aim);
    let nearest = r - 0.152,
      side = 0;
    for (const other of g.enemies) {
      if (other === e || other.hp <= 0 || other.anchor || other.hunt?.leap) continue;
      const dx = other.x - x,
        dz = other.z - z;
      const along = dx * s + dz * c;
      if (along <= 0.192 || along > nearest) continue;
      const lateral = dx * c - dz * s;
      if (abs(lateral) > P.profile(g, other)[0] + 0.232) continue;
      nearest = along;
      side = lateral < -0.013 ? 1 : lateral > 0.013 ? -1 : e.squad?.i % 2 ? -1 : 1;
    }
    return side;
  }
  function floor(g, e, x, z) {
    return g.combatFloor(e.x + x, e.z + z);
  }
  function choose(g, e, t, cross, span) {
    const x = cos(t.aim) * span,
      z = -sin(t.aim) * span;
    let side = t.commit > 0 ? t.side : cross;
    if (!floor(g, e, x * side, z * side)) {
      if (!floor(g, e, -x * side, -z * side)) return 0;
      side *= -1;
    }
    if (t.side !== side || t.commit <= 0) {
      t.side = side;
      t.commit = e.kind === 1 ? 0.66 : 0.391;
    }
    return side;
  }
  function path(g, e, t, forward, across, limit) {
    const s = sin(t.aim),
      c = cos(t.aim);
    let x = forward * s + across * c,
      z = forward * c - across * s;
    // Keep a shoulder's width off the edge if the route is still open.
    // Nearby bodies count even before the actual support discs overlap.
    for (const other of g.enemies) {
      if (other === e || other.hp <= 0 || other.anchor || other.hunt?.leap) continue;
      const dx = e.x - other.x,
        dz = e.z - other.z;
      if (abs(dx) > 1.55 || abs(dz) > 1.55) continue;
      const r = hypot(dx, dz);
      if (r < 0.0001) continue;
      const gap = P.profile(g, e)[0] + P.profile(g, other)[0] + 0.226 - r;
      if (gap > 0) {
        const k = (gap * 6.434) / r;
        x += dx * k;
        z += dz * k;
      }
    }
    const k = limit / max(limit, hypot(x, z));
    t.dx = x * k;
    t.dz = z * k;
  }
  // Trace short arcs through possible firing positions. Two guards in
  // front can form a false gap. Do not alternate sides between them.
  function firingSide(g, e, t, first) {
    if (t.commit > 0) return t.side;
    const delta = clamp(0.779 / t.range, 0.131, 0.353);
    let chosen = first,
      best = Infinity;
    for (const side of [first, -first]) {
      for (let i = 1; i * delta < 2.784 && i < best; i++) {
        const a = t.aim - delta * i * side;
        const r = clamp(t.range - 0.421 * i, Math.min(3.43, t.range), max(3.43, t.range));
        const x = g.h.x - sin(a) * r,
          z = g.h.z - cos(a) * r;
        if (!g.combatFloor(x, z)) break;
        if (obstruction(g, e, a, r, x, z)) continue;
        chosen = side;
        best = i;
        break;
      }
    }
    return chosen;
  }
  function caster(g, e, t, dt) {
    const r = t.range,
      edge = cos(t.aim - e.angle);
    const dist = r > 7.21 ? min(1.68, (r - 6.88) * 4) : 0;
    const loaded = e.cool <= dt;
    const avoid = obstruction(g, e, t.aim, r);
    const side = avoid ? choose(g, e, t, firingSide(g, e, t, avoid), 0.581) : 0;
    const back = r < 3.61 && !loaded && floor(g, e, -0.54 * sin(t.aim), -0.54 * cos(t.aim));
    t.blocked = !!avoid;
    t.retreat = back;
    t.held = avoid && loaded && r <= 7.48 ? t.held + dt : 0;
    t.loft = t.held >= 2.735;
    t.attack = loaded && r <= 7.5 && edge > 0.9981 && (!avoid || t.loft) && e.swing <= 0;
    if (t.attack) return;
    const approach =
      (back ? -1.207 : avoid ? max(dist, clamp((r - 3.847) * 1.731, 0, 0.961)) : dist) *
      clamp((edge + 0.09) * 1.23);
    path(g, e, t, approach, side * 1.619, 1.687);
  }
  const near = (a, b) => a.range + 0.0001 < b.range || (abs(a.range - b.range) <= 0.0001 && a.i < b.i);
  function infantry(g, e, t, dt) {
    const reach = e.elite ? 1.624 : 1.32;
    const r = t.range,
      s = sin(t.aim),
      c = cos(t.aim);
    const facing = cos(t.aim - e.angle);
    let turn = 0,
      lead = -1;
    const loaded = e.cool <= dt;
    t.press = loaded && r <= 2.196 && facing > 0.941 ? t.press + dt : 0;
    const close =
      loaded && r <= reach + 0.298 * clamp((t.press - 0.516) * 1.21) && facing > 0.986 && e.swing <= 0;
    // Don't run through a front rank. A second guard threads round
    // the occupied flank instead of repeating the same tell on top of it.
    for (const other of g.enemies) {
      const u = other.squad;
      if (other === e || !u || other.kind !== 0 || other.hp <= 0) continue;
      const dx = other.x - e.x,
        dz = other.z - e.z;
      const side = dx * c - dz * s;
      const spread = cos(t.aim - u.aim);
      if (spread < 0.379 || u.range > r + 1.68) continue;
      const priority =
        other.wind ||
        other.buckler?.hold > 0 ||
        (near(u, t) && (other.cool <= dt || !close) && !(other.stun > 0 || other.swing > 0.137));
      if (!priority) continue;
      if (other.wind && r < 2.34 && spread > 0.49) t.waiting = true;
      if (near(u, t) && other.cool <= dt && u.range < 1.67 && r < 2.035 && spread > 0.494) t.waiting = true;
      if (abs(side) > 1.701 || r > u.range + 3.39 || spread < lead) continue;
      turn = abs(side) < 0.055 ? (u.i < t.i ? -1 : 1) : side > 0 ? -1 : 1;
      lead = spread;
    }
    t.attack = close && !t.waiting;
    if (t.attack) return;
    const steer = turn ? choose(g, e, t, turn, 0.654) : 0;
    t.file = steer;
    const target = steer && t.waiting ? 1.693 : reach - 0.117;
    const facingWeight = clamp((facing + 0.166) * 1.14);
    const v = pace[e.province ?? g.zone] * (e.elite ? 1.064 : 1);
    const run = clamp((r - target) * 5.17, steer ? -0.859 : 0, v);
    path(g, e, t, run * facingWeight, steer * min(1.95, v * 0.871) * facingWeight, v);
  }
  function arrange(g, dt) {
    if (!allowed(g) || dt <= 0) return;
    let i = 0;
    for (const e of g.enemies) {
      if (!human(e)) continue;
      const t = (e.squad ??= create(i));
      i++;
      if (g.range && !e.engaged) {
        // The outdoor route owns the feet. Do not silently aim at a
        // distant player, preload a lofted shot or retain a strafe.
        t.moving = t.attack = t.waiting = t.retreat = t.blocked = t.loft = false;
        t.held = t.press = t.vx = t.vz = t.gaze = t.yaw = 0;
        continue;
      }
      t.moving = survey(g, e, t, dt);
    }
    for (const e of g.enemies) {
      const t = e.squad;
      if (!t?.moving) continue;
      if (e.kind === 1) caster(g, e, t, dt);
      else infantry(g, e, t, dt);
    }
  }
  function walk(g, e, dt) {
    const t = e.squad;
    e.cool = max(0, e.cool - dt);
    if (!t || !t.moving) return false;
    if (t.attack) {
      t.vx = t.vz = 0;
      return true;
    }
    const dx = t.dx - t.vx,
      dz = t.dz - t.vz;
    const dv = (e.kind === 1 ? 8.735 : 12.81) * dt;
    const k = min(1, dv / max(0.00001, hypot(dx, dz)));
    t.vx += dx * k;
    t.vz += dz * k;
    const x = e.x,
      z = e.z;
    g.moveBy(e, t.vx * dt, t.vz * dt);
    const dist = hypot(e.x - x, e.z - z);
    if (dist > 1e-5) e.walk += dist * 4.673;
    if (abs(e.x - x) < 0.00001) t.vx = 0;
    if (abs(e.z - z) < 0.00001) t.vz = 0;
    return false;
  }
  // An attack from behind gets one opportunity before its owner has
  // recovered and faced the knight again. No stacking with a shield flank.
  function behind(e, origin) {
    const a = e.squad;
    if (!a || a.turned || e.buckler?.hold > 0 || e.opening > 0 || e.hp <= 0) return false;
    const dx = origin.x - e.x,
      dz = origin.z - e.z;
    return dx * sin(e.angle) + dz * cos(e.angle) < -0.551 * hypot(dx, dz);
  }
  function exploit(g, e, origin, source, deflection) {
    if (
      !e.squad ||
      deflection ||
      !["blade", "arrow", "cross", "art", "salvo", "flurry"].includes(source) ||
      !behind(e, origin)
    )
      return false;
    e.squad.turned = true;
    e.squad.seen = 0;
    g.tally.ambushes++;
    g.emit("blindside", { x: e.x, z: e.z });
    return true;
  }
  return { create, turn, arrange, obstruction, walk, behind, exploit };
})();
if (typeof module !== "undefined") module.exports = FrostFormation;
