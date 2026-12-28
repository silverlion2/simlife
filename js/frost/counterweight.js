"use strict";
// The two moving endpoints are measured from the same arm bearing.
// Positive z points downrange. The pouch and the free projectile share
// both position and velocity as the release ring slips off its pin.
const FrostCounterweight = (() => {
  const { PI, sin, cos, tan, asin, atan2, min, max, hypot, sqrt, exp } = Math;
  const platform = 3.21, axle = 2.145, beam = 1.72, tail = 0.729, rope = 1.102;
  const hang = 0.647, track = 0.513;
  const wind = 2.15, span = 4.55, gravity = 20.8;
  const idle = 0.793, loaded = -1.079, letGo = 1.324, pin = 0.186;
  const height = platform + axle + beam * sin(letGo) + rope * sin(pin);
  const offset = -beam * cos(letGo) - rope * cos(pin);
  const clamp = (k, a = 0, b = 1) => min(b, max(a, k));
  const ease = k => (k = clamp(k)) * k * (3 - 2 * k);
  const blend = (a, b, u) => a + (b - a) * u;
  const cubic = (a, b, m, n, u) => blend(a, b, ease(u)) + u * (u - 1) * ((u - 1) * m + u * n);
  function aim(site, target, kind) {
    const dx = target.x - site.x, dz = target.z - site.z;
    const yaw = atan2(dx, dz), distance = hypot(dx, dz);
    const x = site.x + sin(yaw) * offset, z = site.z + cos(yaw) * offset;
    const y = height, goal = { x: target.x, y: target.y ?? 0.11, z: target.z };
    const reach = distance - offset;
    const pitch = [0.721, 0.816, 0.872][kind] ?? 0.721;
    const flight = sqrt(2 * (reach * tan(pitch) + y - goal.y) / gravity);
    return {
      kind, yaw, pitch, flight, gravity, goal, x, y, z,
      vx: (goal.x - x) / flight, vy: reach * tan(pitch) / flight, vz: (goal.z - z) / flight,
    };
  }
  function at(shot, t = shot.t ?? 0) {
    const k = clamp(t, 0, shot.flight);
    return {
      x: shot.x + shot.vx * k, y: shot.y + (shot.vy - shot.gravity * k * 0.5) * k, z: shot.z + shot.vz * k,
      vx: shot.vx, vy: shot.vy - shot.gravity * k, vz: shot.vz,
    };
  }
  // Resolve the requested launch velocity in the two instantaneous
  // tangent directions. Each component becomes a real angular rate.
  function rates(line) {
    const v = hypot(line.vx, line.vz);
    const det = sin(letGo - pin);
    return {
      arm: (v * cos(pin) - line.vy * sin(pin)) / (beam * det),
      sling: (line.vy * sin(letGo) - v * cos(letGo)) / (rope * det),
    };
  }
  function geometry(yaw, arm, sling, pendulum, free, load, kick) {
    const tip = { y: axle + beam * sin(arm), z: -beam * cos(arm) };
    const pouch = { y: tip.y + rope * sin(sling), z: tip.z - rope * cos(sling) };
    const joint = { y: axle - tail * sin(arm), z: tail * cos(arm) };
    const box = { y: joint.y - hang * cos(pendulum), z: joint.z + hang * sin(pendulum) };
    return { yaw, arm, sling, pendulum, free, load, kick, tip, pouch, joint, box };
  }
  // A loaded pocket rests on the board as the arm is winched down.
  // Smooth the point at which the sling first reaches full extension.
  const vertical = arm => (axle + beam * sin(arm) - track) / rope;
  function down(arm) {
    const k = vertical(arm), t = clamp((1.09 - k) / 0.18);
    // The inverse sine has an infinite slope at full extension.
    // A fourth-order approach prevents the cup snapping sideways there.
    const u = t * (1 - (1 - t) ** 3);
    return -PI + asin(clamp(k < 0.91 ? k : 1 - 0.09 * u * u));
  }
  const lift = -0.664, beta = down(lift);
  const tangent = beam * cos(lift) / (rope * sqrt(1 - vertical(lift) ** 2));
  function pose(action) {
    if (!action) return geometry(0, idle, -PI / 2, 0, 0, 0, 0);
    const line = action.line || action;
    const t = action.t, release = action.wind ?? wind, end = action.span ?? span;
    const { arm: a, sling: b } = rates(line);
    const sweep = letGo - loaded, duration = min(release * 0.42, 2 * sweep / a);
    const draw = release - duration;
    const from = action.from ?? line.yaw;
    const arc = line.yaw - from;
    const yaw = from + atan2(sin(arc), cos(arc)) * ease(t / (draw * 0.81));
    if (t < draw) {
      const k = clamp(t / draw), arm = blend(idle, loaded, ease(k / 0.921));
      const swing = -0.097 * sin(k * PI * 2) * sin(k * PI);
      return geometry(yaw, arm, down(arm), swing, 0, ease((k - 0.767) / 0.197), 0);
    }
    if (t <= release) {
      const k = clamp((t - draw) / duration);
      const arm = cubic(loaded, letGo, 0, a * duration, k);
      const progress = (arm - lift) / (letGo - lift);
      const sling = arm <= lift ? down(arm) :
        cubic(beta, pin, tangent * (letGo - lift), (b / a) * (letGo - lift), progress);
      return geometry(yaw, arm, sling, 0.247 * k * k, ease(k / 0.47), t < release ? 1 : 0, 0);
    }
    // Decelerate through the forward stop, then wind the beam back to
    // its ready position while the empty leather cup swings below it.
    const w = t - release, recovery = end - release, k = clamp(w / recovery);
    const peak = 1.782, brake = 2 * (peak - letGo) / a;
    const arm = w < brake ? letGo + a * w * (1 - 0.5 * w / brake) :
      blend(peak, idle, ease((w - brake) / (recovery - brake)));
    const fade = 1 - ease(k);
    const free = -PI / 2 + (pin + PI / 2 + b * w) * exp(-3.31 * w * w) * cos(2.193 * w) * fade;
    // The keeper prevents the slack, returning pocket swinging through
    // the timber. Ease it into the guide with a continuous first derivative.
    const stop = arm - PI + 0.443, gap = free - stop;
    const sling = gap > 0.136 ? free : stop + 0.136 * clamp((gap + 0.136) / 0.272) ** 2;
    const carry = (0.494 / duration + 0.247 * 1.816) / 6.044;
    const swing = (0.247 * cos(6.044 * w) + carry * sin(6.044 * w)) * exp(-1.816 * w) * fade;
    const kick = sin(w * 23.6) * exp(-7.186 * w) * fade;
    return geometry(yaw, arm, sling, swing, 1 - ease((k - 0.658) / 0.31), 0, kick);
  }
  return { platform, axle, beam, tail, rope, hang, track, wind, span, gravity, aim, at, rates, pose };
})();
if (typeof module !== "undefined") module.exports = FrostCounterweight;
