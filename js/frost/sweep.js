"use strict";
// World-space contact times for basic melee. Body centres move along
// finite segments. Each blade sweeps an arc, jabs or falls to the floor.
// Work in the attack frame so world rotation and a common drift cancel.
const FrostSweep = (() => {
  const armor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const { sin, cos, abs, atan2, hypot, max, min, sqrt, PI } = Math;
  const clamp = (n, a, b) => max(a, min(b, n));
  const eps = 1e-8;
  const padding = (g, e) => ((g.zone === 3 || g.siege || g.wreck || g.delve) && e.kind === 2 ? 1.15 : 0);
  function capture(g, dt, positions) {
    if (!g.enemies.length || dt <= 0) return null;
    const c = g.art.cut,
      v = g.art.volley;
    const cut =
      c &&
      !c.crossing &&
      !c.fixture &&
      !c.stopped &&
      c.age + dt >= (c.parts?.[0].wind ?? c.wind) - (c.parts?.[0].half ?? c.half) - eps &&
      c.age <= c.wind + c.half + eps
        ? c
        : null;
    const shots = v.flying.length || v.draw?.life <= dt + eps ? v : null;
    if (!cut && !shots) return null;
    const old = positions || new Map();
    if (!positions) for (const u of [g.h, ...g.enemies]) old.set(u, { x: u.x, z: u.z, angle: u.angle });
    return { cut, shots, old };
  }
  function trace(g, c, p, from, e, previous) {
    const h = g.h,
      start = previous?.get(h) || h,
      old = previous?.get(e) || e;
    const elapsed = c.age - from;
    if (elapsed <= 0 || p.wind + p.half < from - eps || p.wind - p.half > c.age + eps) return null;
    // Preserve the existing large-body envelope. Each form's reach,
    // angular span and special bonuses are independent of temporal accuracy.
    const pad = padding(g, e);
    const x = old.x - start.x,
      z = old.z - start.z;
    const dx = e.x - h.x - x,
      dz = e.z - h.z - z,
      speed2 = dx * dx + dz * dz;
    if (hypot(x, z) > p.reach + pad + sqrt(speed2) + eps) return null;
    const sn = sin(c.angle),
      cs = cos(c.angle);
    const side = x * cs - z * sn,
      across = dx * cs - dz * sn;
    const ahead = x * sn + z * cs,
      forwards = dx * sn + dz * cs;
    const line = p.mode === "jab" || p.mode === "cleave",
      drop = p.mode === "drop";
    const jab = p.mode === "jab";
    // Evaluate the same phase for standing, turning and moving targets.
    // A full circle has a seam behind the attacker. Pick the one-sided
    // limit there so changing sign cannot invent a hit in front.
    const phase = (u, branch) => {
      const a = side + across * u,
        b = ahead + forwards * u;
      const d = hypot(a, b),
        radial = max(0, d - pad);
      if (line)
        return jab
          ? clamp((radial - 1.69) / 2.47, -0.76, 0.94)
          : clamp((radial - 3.12) * -0.23, -0.572, 0.336);
      const angle = d < 0.025 ? 0 : b < 0 && abs(a) < 1e-11 ? branch * PI : atan2(a, b);
      return drop ? (abs(angle) * 0.586) / p.span : (-p.hand * angle) / p.span;
    };
    const at = (u, branch) => {
      const a = side + across * u,
        b = ahead + forwards * u;
      const d = hypot(a, b),
        radial = max(0, d - pad);
      if (radial > p.reach + eps) return null;
      if (line) {
        const band = (jab ? 0.68 : 1.02) + radial * 0.121 + (pad ? 0.891 : 0);
        if (b < -0.126 - eps || abs(a) > band + eps) return null;
      } else if (d >= 0.025 && abs(atan2(a, b)) > p.span + eps) return null;
      const time = p.wind + p.half * phase(u, branch);
      if (time < from - eps || time > c.age + eps || abs(from + elapsed * u - time) > eps) return null;
      const origin = { x: start.x + (h.x - start.x) * u, z: start.z + (h.z - start.z) * u };
      const rayX = x + dx * u,
        rayZ = z + dz * u;
      if (!B.line(g, origin, { x: origin.x + rayX, z: origin.z + rayZ })) return null;
      // Reaction is rendered on the target's final pose. Translate the
      // contact vector with it without teleporting combatants for a hit.
      return {
        at: time,
        edge: radial,
        origin: {
          x: e.x - rayX,
          z: e.z - rayZ,
          ...(old.angle != null && e.angle != null ? { facingAtHit: armor.facing(old, e, u) } : {}),
        },
      };
    };
    if (speed2 < 1e-18) {
      const branch = side < 0 ? -1 : 1;
      const time = p.wind + p.half * phase(0, branch);
      if (time < from - eps || time > c.age + eps) return null;
      return at(clamp((time - from) / elapsed, 0, 1), branch);
    }
    const lo = max(0, (p.wind - p.half - from) / elapsed),
      hi = min(1, (p.wind + p.half - from) / elapsed);
    if (hi < lo - eps) return null;
    const cuts = [lo, hi],
      split = (t) => {
        if (t > lo + 1e-12 && t < hi - 1e-12) cuts.push(t);
      };
    const middle = -(x * dx + z * dz) / speed2;
    const area = z * dx - x * dz,
      height2 = (area * area) / speed2;
    const ring = (square) => {
      if (square < height2) return;
      const reach = sqrt((square - height2) / speed2);
      split(middle - reach);
      split(middle + reach);
    };
    // Split the relative segment at the seam, clamps and stationary
    // points of (time - blade arrival). Between these cuts that function
    // is monotone, even when a fast target overtakes a sweeping edge.
    split(middle);
    if (across) split(-side / across);
    if (line) {
      ring(pad * pad);
      for (const r of jab ? [1.69 + 0.94 * 2.47] : [3.12 - 0.336 / 0.23, 3.12 + 0.572 / 0.23])
        ring((pad + r) ** 2);
      const k = (elapsed / (p.half * (jab ? 1 / 2.47 : 0.23))) ** 2 / speed2;
      if (k < 1) ring(height2 / (1 - k));
    } else {
      ring(0.025 ** 2);
      ring((abs(area) * p.half * (drop ? 0.586 : 1)) / (p.span * elapsed));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      let a = cuts[i - 1],
        b = cuts[i];
      const branch = side + (across * (a + b)) / 2 < 0 ? -1 : 1;
      const gap = (u) => from + elapsed * u - p.wind - p.half * phase(u, branch);
      const left = gap(a),
        right = gap(b);
      if (abs(left) < eps) {
        const hit = at(a, branch);
        if (hit) return hit;
      }
      if (left * right < 0) {
        for (let j = 0; j < 38; j++) {
          const mid = (a + b) / 2;
          if (gap(mid) < 0 === left < 0) a = mid;
          else b = mid;
        }
        const hit = at((a + b) / 2, branch);
        if (hit) return hit;
      }
      if (abs(right) < eps) {
        const hit = at(cuts[i], branch);
        if (hit) return hit;
      }
    }
    return null;
  }
  return { capture, trace, padding };
})();
if (typeof module !== "undefined") module.exports = FrostSweep;
