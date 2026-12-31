"use strict";
// Shared by fast animal strikes. Use both actors' *relative* movement,
// even on the first or final fraction of a tick. Coordinates are metres.
const FrostTrajectory = (() => {
  const { atan2, sin, cos, sqrt } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  function snap(g, begin = Infinity) {
    const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
    return { x: g.h.x, z: g.h.z, angle: g.h.angle, board: Face.frame(g, true, begin) };
  }
  function between(a, b, t) {
    if (t >= 1) return b;
    const d = b.angle - a.angle;
    const cur = b.board,
      old = a.board?.skin === cur?.skin ? a.board : cur;
    let board = cur;
    if (cur && old !== cur) {
      board = { skin: cur.skin };
      for (const key of ["x", "y", "z", "pitch", "roll", "yaw"]) board[key] = mix(old[key], cur[key], t);
    }
    return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), angle: a.angle + atan2(sin(d), cos(d)) * t, board };
  }
  function capsule(a, b, u, v, r) {
    const x = a.x - u.x,
      z = a.z - u.z;
    const dx = b.x - v.x - x,
      dz = b.z - v.z - z;
    const c = x * x + z * z - r * r;
    if (c <= 0) return 0;
    const approach = -(dx * x + dz * z);
    if (approach <= 0) return Infinity;
    const disc = approach * approach - c * (dx * dx + dz * dz);
    if (disc < 0) return Infinity;
    const t = c / (approach + sqrt(disc));
    return t <= 1 ? t : Infinity;
  }
  // Locked rooms are convex, but a clear endpoint in the Reach can lie
  // behind cover. Stop at the first obstacle along the actual swept lane.
  function route(g, e, angle, length, radius = 0) {
    const x = Math.sin(angle),
      z = Math.cos(angle);
    let lo = 0,
      hi = length;
    const R = g.range ? (typeof module !== "undefined" ? require("./reach") : FrostReach) : null;
    const width = radius || R?.bodyRadius;
    const hit = R && R.obstacle(e, { x: e.x + x * hi, z: e.z + z * hi }, width);
    if (hit) hi = Math.max(0, hit.at - 1e-6);
    // Coastlines remain movement limits, not a solid impact surface.
    const fits = (d) => {
      const px = e.x + x * d,
        pz = e.z + z * d;
      return R ? R.land(px, pz, R.bodyRadius) && !R.contact(px, pz, width) : g.combatFloor(px, pz);
    };
    if (fits(hi)) return { length: hi, hit };
    for (let i = 0; i < 14; i++) {
      const d = (lo + hi) / 2;
      if (fits(d)) lo = d;
      else hi = d;
    }
    return { length: lo, hit: null };
  }
  function ray(g, e, angle, length) {
    return route(g, e, angle, length).length;
  }
  return { snap, between, capsule, route, ray };
})();
if (typeof module !== "undefined") module.exports = FrostTrajectory;
