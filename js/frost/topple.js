"use strict";
// A mainland lord buckles under his own armour. A killing blow is allowed
// to drive heavy boots across the floor, never to launch the entire rig as
// a loose weapon. There is no living collision body or damage after death.
const FrostTopple = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { hypot, abs, sin, cos, exp, min, max, sqrt } = Math;
  const clamp = (n, a = 0, b = 1) => min(b, max(a, n));
  const fields = [
    { mass: 4.08, friction: 0.462, drag: 5.24, rebound: 0.139, grit: "wood" },
    { mass: 5.48, friction: 0.537, drag: 6.14, rebound: 0.117, grit: "metal" },
    { mass: 3.78, friction: 0.807, drag: 3.69, rebound: 0.241, grit: "crystal" },
  ];
  const valid = (g, e) =>
    e.kind === 2 &&
    e.hp <= 0 &&
    g.zone >= 0 &&
    g.zone < 3 &&
    g.wave === 3 &&
    !g.trail &&
    !g.delve &&
    !g.vigil &&
    !g.siege &&
    !g.wreck &&
    !g.raid &&
    !g.abbey &&
    !g.prism &&
    !g.boarding &&
    !g.caravan &&
    !g.finale &&
    !g.practice;
  function plan(g, e) {
    if (!valid(g, e)) return null;
    const hit = e.reaction?.hit,
      q = hit?.point;
    // A lingering burn has no directional impulse. Keep the last stance
    // for an unsupported collapse instead of inventing a swing.
    const physical = !!q && !!hit.lethal && hit.source !== "scorch" && hit.source !== "direct";
    const f = fields[g.zone],
      mass = max(f.mass * 0.82, physical ? q.mass : f.mass);
    const angle = e.angle;
    const push = physical ? q.push : angle;
    const power = physical
      ? clamp((q.speed + 0.32 * hit.force) * (hit.heavy ? 1.36 : 1) * (q.drop ? 0.826 : 1), 0.1, 4.48)
      : 0;
    const speed = min(3.71, (power * 4.23) / mass);
    const spin = physical
      ? clamp((hit.side * 0.194 + hit.yaw * (q.across ? 0.134 : 0.037)) * speed * 0.589, -0.49, 0.49)
      : 0;
    const track = P.slide(g, e.x, e.z, sin(push) * speed, cos(push) * speed, f.friction, f.drag);
    const end = track.path[track.path.length - 1];
    // The support solver works in local body axes. Test that actual fall
    // direction after yaw against both the rim and the other combatant.
    const tilt = clamp(hit?.side ?? 0.22, -1, 1);
    const along = (hit?.forward ?? -1) <= 0 ? -sqrt(1 - tilt * tilt) : sqrt(1 - tilt * tilt);
    const bearing = angle + spin + Math.atan2(tilt, along);
    const dx = sin(bearing),
      dz = cos(bearing);
    const startGap = hypot(g.h.x - end.x, g.h.z - end.z);
    let room = 0;
    for (let i = 1; i <= 24; i++) {
      const d = i * 0.122,
        x = end.x + dx * d,
        z = end.z + dz * d;
      if (
        !g.combatFloor(x, z) ||
        !g.combatFloor(x - dz * 0.278, z + dx * 0.278) ||
        !g.combatFloor(x + dz * 0.278, z - dx * 0.278)
      )
        break;
      if (hypot(g.h.x - x, g.h.z - z) < min(1.02, startGap - 0.027)) break;
      room = d;
    }
    const pressure = clamp(1 - room / 2.711);
    // With no room the shoulder catches the rim and the knee remains the
    // main support. In open ground the chest takes the second impact.
    return {
      track,
      angle,
      spin,
      push,
      speed,
      pressure,
      mass,
      zone: g.zone,
      force: clamp(0.696 + speed * 0.192, 0.69, 1.327),
      duration: 1.269,
      body: 0.432 + 0.071 * pressure,
      brace: 0.291 - 0.068 * pressure,
    };
  }
  function at(plan, u, out) {
    const { track, angle, spin, pressure, duration } = plan;
    const t = clamp(u);
    out.fall = t;
    out.pressure = pressure;
    P.position(track, t * duration, out);
    out.angle = angle + spin * (1 - exp(-9.18 * t));
    // Compress the last couple centimetres only after the shoulder lands.
    const q = clamp((t - plan.body) / 0.136);
    out.height =
      q === 1
        ? 0
        : sin(q * Math.PI) * (0.026 + 0.022 * plan.speed) * fields[plan.zone].rebound * 5.54 * (1 - pressure);
    return out;
  }
  const onset = (p, knee) => p.duration * (knee ? p.brace : p.body);
  // Fixed-time ballistic traces are sampled, never integrated by the draw
  // loop. A skipped frame cannot add energy or replay an impact.
  function pebble(g, p, start, v, bounces = 2) {
    const f = fields[p.zone],
      av = 9.81;
    const path = [];
    let x = start.x,
      y = max(0.027, start.y),
      z = start.z;
    let vx = v.x,
      vy = v.y,
      vz = v.z;
    for (let i = 0; i < 96; i++) {
      path.push({ x, y, z });
      let step = 1 / 96;
      let airborne = y > 0.025 || vy > 0,
        shiftX = 0,
        shiftZ = 0;
      if (!airborne) {
        const scale = exp(-f.drag * step);
        vx *= scale;
        vz *= scale;
      }
      const land = (vy + sqrt(max(0, vy * vy + 2 * av * (y - 0.025)))) / av;
      if (airborne && land >= 0 && land <= step) {
        shiftX = vx * land;
        shiftZ = vz * land;
        vy = bounces > 0 ? abs(vy - av * land) * (0.174 + f.rebound) : 0;
        bounces--;
        step -= land;
        if (vy < 0.188) vy = 0;
        vx *= f.friction;
        vz *= f.friction;
        y = 0.025;
        airborne = vy > 0;
      }
      if (airborne) {
        y = max(0.025, y + vy * step - av * step ** 2 * 0.5);
        vy -= av * step;
      }
      const a = x + shiftX + vx * step,
        b = z + shiftZ + vz * step;
      if (g.combatFloor(a, b)) {
        x = a;
        z = b;
      } else {
        vx *= -0.194;
        vz *= -0.194;
      }
      if (!airborne && hypot(vx, vz) < 0.046) break;
    }
    return path;
  }
  function sample(path, seconds, out) {
    const l = clamp(seconds * 96, 0, path.length - 1),
      i = Math.floor(l);
    const a = path[i],
      b = path[i + 1] || a,
      t = l - i;
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    out.z = a.z + (b.z - a.z) * t;
    return out;
  }
  return { plan, at, onset, pebble, fields, sample };
})();
if (typeof module !== "undefined") module.exports = FrostTopple;
