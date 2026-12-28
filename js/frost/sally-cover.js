"use strict";
// Continuous interception of a parabola by the actual surviving curtain.
// Horizontal motion is linear. Its interval inside a pier or wall is
// intersected with the times at which the shot is within its vertical span.
// A shot can cross a thin lowered grate between two 60 Hz samples.
const FrostSallyCover = (() => {
  const { max, min, abs, sqrt } = Math;
  const directions = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const both = [-1, 1];
  function solids(sites, joins) {
    const all = [];
    for (const t of sites) {
      if (!t.hp || !t.post) continue;
      const mask = joins?.[t.at] ?? 0,
        parts = [];
      const box = (x, z, w, d, y, h, grate = false) =>
        parts.push({ x: t.x + x, z: t.z + z, w: w / 2, d: d / 2, y, h, grate });
      const piece = (dx, dz, along, side, w, d, y, h, grate = false) => {
        box(along * dx + side * dz, along * dz - side * dx, dx ? d : w, dx ? w : d, y, h, grate);
      };
      if (t.k === 17) {
        for (const x of both) for (const z of both) box(x * 1.511, z * 1.511, 0.54, 0.54, 0, 3.91);
        box(0, 0, 3.4, 3.4, 3.78, 4.04);
        box(0, 0, 2.62, 2.62, 4.04, 5.89);
        box(0, 0, 1.77, 1.77, 5.89, 6.67);
      } else if (t.k === 18) {
        parts.push(
          { x: t.x, z: t.z, radius: 1.34, y: 0, h: 2.62 },
          { x: t.x, z: t.z, radius: 1.12, y: 2.62, h: 5.14 },
          { x: t.x, z: t.z, radius: 1.54, y: 5.14, h: 5.98 }
        );
      } else {
        box(0, 0, 1.56, 1.56, 0, 2.578);
        for (const x of both) for (const z of both) box(0.566 * x, 0.566 * z, 0.363, 0.363, 2.56, 3.455);
      }
      for (let i = 0; i < 4; i++) {
        const [dx, dz] = directions[i],
          joined = !!(mask & (1 << i));
        if (t.k === 17) {
          if (joined) piece(dx, dz, 1.547, 0, 2.661, 0.594, 0, 3.808);
          else {
            piece(dx, dz, 1.339, 0, 2.5, 0.092, 0.02, 2.7, true);
            piece(dx, dz, 1.524, 0, 2.64, 0.56, 2.62, 3.83);
          }
        } else if (joined) {
          piece(dx, dz, 1.236, 0, 1.52, 1.248, 0, 2.578);
          for (const side of both) {
            piece(dx, dz, 1.26, side * 0.56, 0.347, 1.2, 2.56, 2.96);
            piece(dx, dz, 1.27, side * 0.56, 0.349, 0.452, 2.96, 3.455);
          }
        } else if (t.k === 16) piece(dx, dz, 0.565, 0, 1.328, 0.42, 2.56, 2.982);
      }
      all.push({ t, parts });
    }
    return all;
  }
  function time(p, a, end) {
    let from = 0,
      to = end;
    const dx = p.x - a.x,
      dz = p.z - a.z;
    if (a.radius) {
      const speed = p.vx * p.vx + p.vz * p.vz;
      const dot = dx * p.vx + dz * p.vz;
      const distance = dx * dx + dz * dz - a.radius * a.radius;
      if (speed < 1e-11) {
        if (distance > 0) return Infinity;
      } else {
        const disc = dot * dot - speed * distance;
        if (disc < 0) return Infinity;
        const root = sqrt(disc);
        from = max(from, (-dot - root) / speed);
        to = min(to, (-dot + root) / speed);
      }
    } else {
      if (abs(p.vx) < 1e-8) {
        if (abs(dx) > a.w) return Infinity;
      } else {
        const tx = -dx / p.vx,
          span = abs(a.w / p.vx);
        from = max(from, tx - span);
        to = min(to, tx + span);
      }
      if (from > to) return Infinity;
      if (abs(p.vz) < 1e-8) {
        if (abs(dz) > a.d) return Infinity;
      } else {
        const tz = -dz / p.vz,
          span = abs(a.d / p.vz);
        from = max(from, tz - span);
        to = min(to, tz + span);
      }
    }
    if (from > to) return Infinity;
    const y = p.y + from * (p.vy - 0.5 * from * p.gravity);
    if (y >= a.y && y <= a.h) return from;
    // Below the feature, a hit requires an ascending root. Above it,
    // choose the descending crossing of the top surface.
    const below = y < a.y,
      h = below ? a.y : a.h;
    const disc = p.vy * p.vy + 2 * p.gravity * (p.y - h);
    if (disc < 0) return Infinity;
    const root = (p.vy + (below ? -1 : 1) * sqrt(disc)) / p.gravity;
    return root >= from - 1e-8 && root <= to + 1e-8 ? max(0, root) : Infinity;
  }
  function intercept(r, p, duration) {
    const x = p.x + p.vx * duration,
      z = p.z + p.vz * duration;
    const minX = min(p.x, x) - 1.88,
      maxX = max(p.x, x) + 1.88;
    const minZ = min(p.z, z) - 1.88,
      maxZ = max(p.z, z) + 1.88;
    let first = duration,
      hit = /** @type {any} */ (null);
    for (const { t, parts } of r.cover || []) {
      if (t.hp <= 0 || t === p.source || t.x < minX || t.x > maxX || t.z < minZ || t.z > maxZ) continue;
      // The muzzle of the unit that's shooting from this platform can
      // overhang a merlon. Other walls and towers count as solid.
      if (p.origin === t.at) continue;
      for (const piece of parts) {
        if (piece.grate && !t.closed) continue;
        const dt = time(p, piece, first);
        if (dt < first) {
          first = dt;
          hit = t;
        }
      }
    }
    if (!hit) return null;
    return {
      at: hit.at,
      x: p.x + first * p.vx,
      y: p.y + first * (p.vy - 0.5 * first * p.gravity),
      z: p.z + first * p.vz,
      t: first,
    };
  }
  function trace(r, p) {
    p.revision = r.revision;
    const hit = intercept(r, p, p.flight - p.age);
    p.impact = hit;
    p.until = hit ? p.age + hit.t : p.flight;
    return p;
  }
  return { solids, time, intercept, trace };
})();
if (typeof module !== "undefined") module.exports = FrostSallyCover;
