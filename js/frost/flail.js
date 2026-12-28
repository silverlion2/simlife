"use strict";
// All distances are in metres. The moving head, its warning on the ground
// and the point of contact use these exact same piecewise-linear paths.
// A long time slice cannot skip either a raised shield or a windlass.
const FrostFlail = (() => {
  const { sin, cos, min, max, hypot, atan2, abs, sqrt, PI } = Math;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const smooth = (v) => (3 - 2 * v) * v * v;
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const point = (p, angle, r, y = 0) => ({ x: p.x + r * sin(angle), z: p.z + r * cos(angle), y });
  const mix = (a, b, u) => a + (b - a) * u;
  const lerp = (a, b, u) => ({ x: mix(a.x, b.x, u), z: mix(a.z, b.z, u), y: mix(a.y, b.y, u) });
  const body = { r: 0.367, low: 0.339, high: 1.484 };
  const drum = { r: 0.629, low: 0.28, high: 1.069 };
  const iron = 0.418;
  const rim = 10.54;
  const names = ["沉锚", "刈潮", "钉地", "回索", "折返", "反掷"];
  function stroke(id, t, duration, n, shape, load, radius = iron) {
    const points = Array.from({ length: n + 1 }, (_, i) => shape(i / n));
    return { id, points, t, end: t + duration, step: duration / n, load, radius };
  }
  function pos(s, t) {
    const r = clamp((t - s.t) / s.step, 0, s.points.length - 1);
    const i = min(s.points.length - 2, Math.floor(r));
    return lerp(s.points[i], s.points[i + 1], r - i);
  }
  // Earliest root of a moving point against a sphere, in the interval [0,1].
  function entry(x, y, z, dx, dy, dz, rr) {
    const c = x * x + y * y + z * z - rr;
    if (c <= 1e-10) return 0;
    const b = x * dx + y * dy + z * dz;
    if (b >= 0) return -1;
    const det = b * b - (dx * dx + dy * dy + dz * dz) * c;
    if (det < -1e-10) return -1;
    // Avoid cancellation at the beginning of a stroke.
    const u = c / (sqrt(max(0, det)) - b);
    return u <= 1 + 1e-10 ? min(1, u) : -1;
  }
  // The spine is a vertical segment. Split at the two end planes to
  // measure the spherical caps and the cylindrical waist independently.
  function capsule(ax, ay, az, bx, by, bz, c, r) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const rr = (r + c.r) ** 2;
    let first = 0;
    for (let i = 0; i < 3; i++) {
      let last = 1;
      if (abs(dy) > 1e-9) {
        const u = (c.low - ay) / dy, v = (c.high - ay) / dy;
        if (u > first && u < last) last = u;
        if (v > first && v < last) last = v;
      }
      const h = ay + first * dy, k = ay + last * dy;
      const y = h - clamp(h, c.low, c.high), q = k - clamp(k, c.low, c.high);
      const dt = last - first;
      const u = entry(ax + first * dx, y, az + first * dz, dt * dx, q - y, dt * dz, rr);
      if (u >= 0) return first + dt * u;
      if (last === 1) break;
      first = last;
    }
    return -1;
  }
  // a -> b is the player's movement over the *whole* simulation step.
  // Clip the target motion too when the head is only active for part of it.
  function touch(s, start, end, a, b = a, c = body) {
    const t0 = max(start, s.t), t1 = min(end, s.end);
    if (t0 > t1) return -1;
    const dt = end - start || 1;
    const lo = max(0, min(s.points.length - 2, Math.floor((t0 - s.t) / s.step)));
    const hi = min(s.points.length - 2, Math.floor((t1 - s.t) / s.step));
    for (let i = lo; i <= hi; i++) {
      const t = s.t + i * s.step;
      const l = max(t, t0), r = min(t + s.step, t1);
      const u = (l - start) / dt, v = (r - start) / dt;
      const p = s.points[i], q = s.points[i + 1];
      const f = clamp((l - t) / s.step), g = clamp((r - t) / s.step);
      const hit = capsule(
        mix(p.x, q.x, f) - mix(a.x, b.x, u), mix(p.y, q.y, f), mix(p.z, q.z, f) - mix(a.z, b.z, u),
        mix(p.x, q.x, g) - mix(a.x, b.x, v), mix(p.y, q.y, g), mix(p.z, q.z, g) - mix(a.z, b.z, v),
        c, s.radius,
      );
      if (hit >= 0) return mix(l, r, hit);
    }
    return -1;
  }
  function source(s, t, stand) {
    const p = pos(s, t), q = pos(s, t - 0.037);
    const o = distance(stand, q) > 0.119 ? q : stand;
    const angle = distance(q, p) < 0.01 ? bearing(stand, p) : bearing(q, p);
    return {
      x: o.x, z: o.z,
      striking: { id: s.id === 1 || s.id === 4 ? 2 : 0, angle, normal: angle, y: clamp(p.y, 0.49, 1.68), load: s.load },
    };
  }
  // The two returns are separate attacks. None of the pause between
  // them can cause damage even when the head is lying at a player's feet.
  function plan(start, angle, reach, kind, side, wind, speed, reverse) {
    const legs = [];
    if (kind === 0) {
      const far = point(start, angle, reach, iron);
      const near = point(start, angle, 1.093, 1.534);
      const out = stroke(0, wind, reach / (14.3 * speed), 22, (u) => {
        const v = u * (1.28 - 0.28 * u);
        const p = lerp(near, far, v);
        p.y += 0.334 * 4 * u * (1 - u);
        return p;
      }, 1.156);
      const back = stroke(3, out.end + 0.549 / speed, reach / (11.9 * speed), 23, (u) => {
        const p = lerp(far, near, u * (0.45 + 0.55 * u));
        p.y = iron + (near.y - iron) * u ** 4;
        return p;
      }, 0.819);
      legs.push(out, back);
    } else if (kind === 1) {
      const arc = 1.966;
      const turn = (u, returning) => {
        const a = angle + side * (returning ? -1 : 1) * (2 * u - 1) * arc;
        return point(start, a, reach - (returning ? 0.485 : 0) - 0.456 * (2 * u - 1) ** 2,
          (returning ? 0.578 : 1.021) + 0.169 * sin(PI * u));
      };
      const out = stroke(1, wind, 0.807 / speed, 54, (u) => turn(u, false), 0.979);
      legs.push(out);
      if (reverse) {
        legs.push(stroke(4, out.end + 0.484 / speed, 0.707 / speed, 54, (u) => turn(u, true), 0.91));
      }
    } else {
      // The overhead is a direct hit. It can pass over a hero before
      // dropping, but the downswing must really reach their shoulders.
      legs.push(stroke(2, wind, 0.342 / speed, 16, (u) =>
        point(start, angle, 0.37 + (reach - 0.37) * sin(PI * u * 0.5),
          iron + 4.082 * cos(PI * u * 0.5)), 1.215, 0.534));
    }
    return legs;
  }
  function deflect(p, q, t) {
    const span = 0.154 + distance(p, q) / 16.82;
    return stroke(5, t, span, 19, (u) => {
      const a = lerp(p, q, u);
      a.y += 4.22 * u * (1 - u);
      return a;
    }, 0);
  }
  function catchAt(legs, posts) {
    for (const leg of legs) {
      /** @type {any} */ let first = null;
      for (const post of posts) {
        if (post.broken) continue;
        const t = touch(leg, leg.t, leg.end, post, post, drum);
        if (t >= 0 && (!first || first.t > t)) first = { t, post, leg };
      }
      if (first) return first;
    }
    return null;
  }
  return { names, rim, iron, body, drum, smooth, clamp, mix, lerp, distance, bearing, point, stroke, pos, touch, source,
    plan, deflect, catchAt };
})();
if (typeof module !== "undefined") module.exports = FrostFlail;
