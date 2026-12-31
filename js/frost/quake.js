"use strict";
// The pressure front travels from the edge of a fixed central refuge.
// Test a moving knight against the moving annulus in the horizontal plane.
// The bearing, radius and ground sample survive in the same contact record.
const FrostQuake = (() => {
  const T = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const { min, max, sqrt, hypot, abs, sin, atan2, exp } = Math;
  const clamp = (t) => max(0, min(1, t));
  const ease = (t) => {
    const k = clamp(t);
    return k * k * (3 - 2 * k);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  // The anvil collar leaves a narrow usable shelf inside the hot ring.
  const hub = 0.462;
  const planted = (e) => e?.creature === 2 && e.hunt?.id === 2 && e.hp > 0;
  const half = 0.236;
  // Solve |p+tv| = r+ts, avoiding cancellation on fast glancing motion.
  // The lower or upper boundary can become stationary at either rim.
  function entry(x, z, dx, dz, inner, outer, a, b) {
    const dr = b - a;
    const reach = (t) => {
      const d = hypot(x + dx * t, z + dz * t);
      return d >= inner - 1e-8 && d <= outer + 1e-8 && abs(d - a - dr * t) <= half + 1e-8;
    };
    if (reach(0)) return 0;
    if (hypot(x, z) > min(outer, b + half) + hypot(dx, dz)) return Infinity;
    const vv = dx * dx + dz * dz,
      pv = x * dx + z * dz,
      pp = x * x + z * z;
    let first = Infinity;
    const accept = (t) => {
      if (t >= -1e-8 && t <= 1 + 1e-8 && t < first && reach(t)) first = clamp(t);
    };
    function solve(r, s) {
      const A = vv - s * s,
        B = pv - r * s,
        C = pp - r * r;
      if (abs(A) < 1e-11) {
        if (abs(B) > 1e-12) accept(-C / (2 * B));
        return;
      }
      const d = B * B - A * C;
      if (d < -1e-11) return;
      const k = -B - (B < 0 ? -1 : 1) * sqrt(max(0, d));
      accept(k / A);
      if (k) accept(C / k);
    }
    solve(a + half, dr);
    solve(a - half, dr);
    if (a - half <= inner) solve(inner, 0);
    if (b + half >= outer) solve(outer, 0);
    return first;
  }
  function crossing(p, before, after, start, end, old, progress) {
    const x = mix(before.x, after.x, start) - p.x,
      z = mix(before.z, after.z, start) - p.z;
    const dx = (after.x - before.x) * (end - start),
      dz = (after.z - before.z) * (end - start);
    const from = mix(p.inner, p.r, old),
      to = mix(p.inner, p.r, progress);
    const f = entry(x, z, dx, dz, p.inner, p.r, from, to);
    if (f === Infinity) return null;
    const ux = x + f * dx,
      uz = z + f * dz;
    return {
      x: p.x + ux,
      z: p.z + uz,
      angle: atan2(ux, uz),
      radius: hypot(ux, uz),
      front: mix(from, to, f),
      at: mix(old, progress, f),
    };
  }
  // The pressure gauge climbs until the latch releases. The shoe reaches
  // the paving at the beginning of the wave and stays down through recoil.
  function ram(wind, active) {
    const raise = ease(wind / 0.846);
    const trip = ease((wind - 0.844) / 0.156);
    const impact = trip * (1 - ease((active - 0.047) / 0.197));
    const recoil =
      active > 0 ? exp(-active * 8.04) * sin(active * 31.51) * (1 - ease((active - 0.337) / 0.198)) : 0;
    const charge = raise * (1 - trip);
    return {
      body: 0.172 * charge - 0.231 * trip * (1 - ease(active / 0.154)) - 0.064 * recoil,
      gap: 0.376 + 0.158 * charge - 0.372 * impact,
      compression: impact,
      charge,
      vent: trip * (1 - ease(active / 0.39)),
      ring: recoil,
    };
  }
  function read(g, summary) {
    if (g.practice?.mode !== 4 || g.zone !== 1) return;
    const count = (g.practice.waves ??= { total: 0, clear: 0, last: null });
    count.total++;
    if (summary.clean) count.clear++;
    count.last = summary;
    if (g.practice.started < 0) g.practice.started = g.time;
  }
  function advance(g, e, p, old, dt, whole, prior) {
    if (p.spent || !(whole > 0)) return;
    const start = clamp(1 - dt / whole),
      end = clamp(start + (p.active - old) / whole);
    const progress = p.active / p.span;
    const h = g.h;
    const point = crossing(p, prior ?? h, h, start, end, old / p.span, progress);
    if (!point) {
      if (progress >= 1) {
        const radius = hypot(h.x - p.x, h.z - p.z);
        read(g, {
          result: radius < p.inner ? "进入内圈" : radius > p.r ? "退到圈外" : "避开",
          clean: true,
          radius,
          loss: 0,
        });
      }
      return;
    }
    p.spent = true;
    const material = T.paving(g, point.x, point.z) || "stone";
    const gain = material === "ash" ? 0.657 : material === "earth" ? 0.716 : 1;
    const load = (1.334 - 0.608 * clamp((point.radius - p.inner) / (p.r - p.inner))) * gain;
    const wave = { ...point, material, load, sole: T.worn(g) };
    const at = g.time - dt + point.at * p.span - old;
    const avoided = g.protectedAt(at);
    const dodge = avoided && g.evadingAt(at);
    const before = g.tally.taken,
      guarded = g.tally.blocked;
    e.quake = wave;
    try {
      g.hurt(16, e, "spell", undefined, at);
    } finally {
      delete e.quake;
    }
    const loss = g.tally.taken - before;
    const result = dodge
      ? "疾步穿过"
      : avoided
        ? "无敌"
        : !loss
          ? "护盾吸收"
          : guarded < g.tally.blocked
            ? "被动格挡"
            : "震波命中";
    read(g, { result, clean: avoided, loss, radius: point.radius, wave });
  }
  return { hub, planted, half, entry, crossing, ram, advance };
})();
if (typeof module !== "undefined") module.exports = FrostQuake;
