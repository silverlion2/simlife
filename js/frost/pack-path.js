"use strict";
// One timetable per immutable road. Both directions use the same bends
// and wheel tracks. Looking up an instant never advances the caravan.
const FrostPackPath = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { abs, min, max, sin, cos, tan, atan2, sqrt, PI } = Math;
  const routes = new WeakMap();
  const hold = 3,
    haul = 0.9,
    acceleration = 2.6;
  const shoulder = (span) => min(1.7, 0.43 * span);
  const shift = (p, a, d) => R.point(p.x + d * sin(a), p.z + d * cos(a));
  const head = (a, b) => atan2(b.x - a.x, b.z - a.z);
  function pivot(angle, delta, t, duration) {
    const u = min(1, max(0, t / duration));
    return {
      angle: angle + delta * u * u * (3 - 2 * u),
      turn: (delta * 6 * u * (1 - u)) / duration,
    };
  }
  // A tangent arc trims at most half a metre off the actual stake.
  // Sweep its inside edge first. On a switchback with no turning room
  // the mule stops on the original line and pivots on its haunches.
  function bend(p, angle, delta, room, pace) {
    const a = abs(delta);
    // Reserve braking room to either side, even if the next turn uses
    // its full allowance. A straight run through a stake stays at pace.
    const limit = (trim) => min(pace, sqrt(2 * acceleration * (room - shoulder(room) - trim)));
    if (a < 1e-7) return { trim: 0, speed: limit(0), duration: 0 };
    let trim = min(shoulder(room), 0.5 / tan(a / 4), max(0.1, 12 * tan(a / 2)));
    for (; trim >= 0.07; trim *= 0.5) {
      const radius = trim / tan(a / 2);
      if (radius < 0.38) break;
      const start = shift(p, angle, -trim);
      const length = radius * a;
      const speed = min(limit(trim), 2.2 * radius, sqrt(2.7 * radius));
      const duration = length / speed;
      const at = (t) => {
        const arc = (delta * t) / duration;
        return {
          ...shift(start, angle + arc / 2, 2 * radius * sin(abs(arc) / 2)),
          angle: angle + arc,
          turn: delta / duration,
          speed,
          distance: speed * t,
        };
      };
      const n = Math.ceil(length / 0.08);
      let i = 0;
      for (; i <= n; i++) {
        const q = at((duration * i) / n);
        if (!R.free(q.x, q.z, 0.47)) break;
      }
      if (i > n) return { trim, speed, duration, at, length };
    }
    const duration = max(0.28, a * 0.6);
    const at = (t) => ({ ...p, ...pivot(angle, delta, t, duration), speed: 0, distance: 0 });
    return { trim: 0, speed: 0, duration, at, length: 0 };
  }
  function chart(road) {
    const { points, metres } = road;
    const pace = [1.95, 2.45, 2.95][road.tier] || 1.95;
    const parts = [];
    let seconds = 0,
      length = 0;
    function add(duration, metres, at) {
      parts.push({ start: seconds, end: seconds + duration, offset: length, at });
      seconds += duration;
      length += metres;
    }
    let angle = head(points[0], points[1]),
      trim = 0,
      speed = 0;
    for (let i = 1; i < points.length; i++) {
      const p = points[i],
        q = points[i + 1];
      const span = metres[i] - metres[i - 1];
      const change = q ? head(p, q) - angle : 0;
      const delta = atan2(sin(change), cos(change));
      const room = q ? min(span, metres[i + 1] - metres[i]) : span;
      const next = bend(p, angle, delta, room, q ? pace : 0);
      const heading = angle,
        start = shift(points[i - 1], heading, trim);
      const d = span - trim - next.trim;
      const v = speed,
        w = next.speed,
        a = acceleration;
      const peak = min(pace, sqrt(a * d + (v * v + w * w) / 2));
      const rise = (peak - v) / a,
        fall = (peak - w) / a;
      const cruise = max(0, (d - ((peak + v) * rise + (peak + w) * fall) / 2) / peak);
      const duration = rise + cruise + fall;
      add(duration, d, (t) => {
        const left = max(0, duration - t);
        const speed = min(peak, v + a * t, w + a * left);
        const distance =
          t < rise
            ? (t * (v + speed)) / 2
            : left < fall
              ? d - (left * (w + speed)) / 2
              : peak * t - (rise * (peak - v)) / 2;
        return { ...shift(start, heading, distance), angle: heading, speed, distance, turn: 0 };
      });
      if (next.at) add(next.duration, next.length, next.at);
      speed = next.speed;
      angle += delta;
      trim = next.trim;
    }
    const result = { parts, length, seconds, angle };
    routes.set(road, result);
    return result;
  }
  function pose(road, back, time, wait = false) {
    const { parts, length, seconds, angle } = routes.get(road) || chart(road);
    const cycle = seconds + seconds / haul + 2 * hold;
    const elapsed = wait ? 0 : max(0, time);
    const laps = Math.floor(elapsed / cycle);
    const clock = max(0, elapsed - laps * cycle);
    const home = clock >= seconds + hold;
    const reverse = home !== !!back;
    const rate = home ? haul : 1;
    const t = home ? clock - (seconds + hold) : clock;
    const rest = t - seconds / rate;
    const u = min(seconds, t * rate);
    const at = reverse ? seconds - u : u;
    let p, m;
    if (at === 0 || at === seconds) {
      const first = road.points[0];
      const yaw = at ? angle : head(first, road.points[1]);
      p = { ...(at ? road.points.at(-1) : first), angle: yaw, speed: 0, turn: 0 };
      m = at ? length : 0;
    } else {
      const span = parts.find((part) => at <= part.end);
      p = span.at(at - span.start);
      m = span.offset + p.distance;
    }
    const distance = (2 * laps + Number(home)) * length + (reverse ? length - m : m);
    const sign = reverse ? -1 : 1;
    const speed = rest >= 0 ? 0 : p.speed * rate;
    const yaw = p.angle + (reverse ? PI : 0);
    const facing =
      rest >= 0
        ? pivot(yaw, sign * PI, rest - 0.65, 1.8)
        : { angle: yaw, turn: sign * p.turn * rate };
    return {
      x: p.x,
      z: p.z,
      angle: facing.angle,
      turn: facing.turn || 0,
      speed,
      distance,
      loaded: rest >= 0.65 ? !home : home,
      waiting: speed < 1e-6,
      time,
    };
  }
  return { pose };
})();
if (typeof module !== "undefined") module.exports = FrostPackPath;
