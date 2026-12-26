"use strict";
// Work entirely in the ship's frame, with distances in metres. The
// mast, capstan drums and pivot guns turn on circular foundations.
const FrostBoardPath = (() => {
  const { sin, cos, PI, hypot, min, max, abs, sqrt } = Math;
  const edge = Object.freeze({ x: 7.144, z: 10.244 });
  const reach = 0.424,
    eps = 1e-9;
  const officers = Object.freeze([
    Object.freeze([0.729, 3.78, 1.684, 2.067, 0.655]),
    Object.freeze([0.477, 1.331, 1.263, 1.527, 0.414]),
  ]);
  const posts = Object.freeze(
    [
      { i: 0, x: 0.54, z: 0.39, r: 0.58, height: 6.73, material: "wood" },
      { i: 1, x: -3.82, z: -2.58, r: 0.66, height: 1.39, material: "bronze" },
      { i: 2, x: 3.82, z: 2.58, r: 0.66, height: 1.39, material: "bronze" },
      { i: 3, x: 6.12, z: -4.16, r: 0.671, height: 1.463, material: "bronze" },
      { i: 4, x: -6.12, z: 4.16, r: 0.671, height: 1.463, material: "bronze" },
    ].map((p) => Object.freeze(p)),
  );
  const clamp = (x, m) => min(m, max(-m, x));
  const distance = (a, b) => hypot(b.x - a.x, b.z - a.z);
  function inside(x, z, r = reach) {
    if (!(abs(x) <= edge.x - r + eps && abs(z) <= edge.z - r + eps)) return false;
    for (const post of posts) {
      if ((x - post.x) ** 2 + (z - post.z) ** 2 < (post.r + r - eps) ** 2) return false;
    }
    return true;
  }
  // Nearest open foothold. A gun is close enough to the rail for its
  // outside tangent to fall just off deck. Use the nearer end of that gap.
  function fit(x, z, r = reach) {
    if (!Number.isFinite(x + z)) return null;
    const X = edge.x - r,
      Z = edge.z - r;
    x = clamp(x, X);
    z = clamp(z, Z);
    for (const p of posts) {
      const dx = x - p.x,
        dz = z - p.z,
        R = p.r + r;
      const d = hypot(dx, dz);
      if (d >= R - eps) continue;
      x = d > eps ? p.x + (R * dx) / d : p.x - Math.sign(p.x) * R;
      z = d > eps ? p.z + (R * dz) / d : p.z;
      if (abs(x) > X) {
        x = clamp(x, X);
        z = p.z + (dz < 0 ? -1 : 1) * sqrt(max(0, R * R - (x - p.x) ** 2));
      }
    }
    return { x, z };
  }
  const empty = /** @type {{x:number,z:number,r:number}[]} */ ([]);
  // Earliest centre-line contact. Non-negative ids are static fittings,
  // -1 is the rail and -(i+2) identifies a temporary crew circle.
  // Normals point into the struck body to
  // match FrostPhysics, including a rail reflection and a blade scrape.
  function sweep(a, b, r = 0, ignore = -1, crew = empty) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      dd = dx * dx + dz * dz;
    if (!(dd > eps * eps && Number.isFinite(dd))) return null;
    let k = 1,
      nx = 0,
      nz = 0,
      id = -1;
    const X = edge.x - r,
      Z = edge.z - r;
    if (abs(b.x) > X + eps && dx * b.x > 0) {
      k = max(0, (Math.sign(dx) * X - a.x) / dx);
      nx = Math.sign(dx);
    }
    if (abs(b.z) > Z + eps && dz * b.z > 0) {
      const q = max(0, (Math.sign(dz) * Z - a.z) / dz);
      if (q < k) {
        k = q;
        nx = 0;
        nz = Math.sign(dz);
      }
    }
    for (let j = 0; j < posts.length + crew.length; j++) {
      const extra = j - posts.length;
      if (extra < 0 && j === ignore) continue;
      const p = extra < 0 ? posts[j] : crew[extra];
      const x = p.x - a.x,
        z = p.z - a.z;
      const R = p.r + r,
        d = dx * x + dz * z;
      const far = x * x + z * z - R * R;
      if ((extra >= 0 || far >= -eps) && d <= 0) continue;
      const disc = d * d - far * dd;
      if (disc < dd * eps && far >= -eps) continue;
      const t = far > eps ? far / (d + sqrt(max(0, disc))) : 0;
      if (t >= k - eps) continue;
      k = t;
      id = extra < 0 ? j : -2 - extra;
      const q = hypot(x - dx * t, z - dz * t);
      nx = q > eps ? (x - dx * t) / q : dx / sqrt(dd);
      nz = q > eps ? (z - dz * t) / q : dz / sqrt(dd);
    }
    if (k >= 1 - eps) return null;
    const post = posts[id];
    return {
      x: a.x + k * dx,
      z: a.z + k * dz,
      k,
      nx,
      nz,
      id,
      at: k * sqrt(dd),
      height: post?.height ?? 1.08,
      material: post?.material ?? "wood",
      crate: null,
    };
  }
  const clear = (a, b, r = 0, crew = empty) => !sweep(a, b, r, -1, crew);
  // Use the remaining distance along the tangent. Every new slide is a
  // fresh sweep, so even one long dash cannot tunnel behind the cannon.
  function move(unit, dx, dz, r = reach, crew = empty) {
    if (!Number.isFinite(dx + dz)) return;
    if (!inside(unit.x, unit.z, r)) {
      const fixed = fit(unit.x, unit.z, r);
      if (!fixed) return;
      unit.x = fixed.x;
      unit.z = fixed.z;
    }
    for (let i = 0; i < 4; i++) {
      const target = { x: unit.x + dx, z: unit.z + dz };
      const hit = sweep(unit, target, r, -1, crew);
      if (!hit) {
        unit.x = target.x;
        unit.z = target.z;
        return;
      }
      unit.x = hit.x;
      unit.z = hit.z;
      const dot = max(0, dx * hit.nx + dz * hit.nz);
      dx = (dx - dot * hit.nx) * (1 - hit.k);
      dz = (dz - dot * hit.nz) * (1 - hit.k);
      if (dx * dx + dz * dz < eps * eps) return;
    }
  }
  const paths = new Map();
  function waypoints(r) {
    if (paths.has(r)) return paths.get(r);
    const count = 12,
      delta = (PI * 2) / count;
    const nodes = [];
    for (const p of posts) {
      // Circumscribe rather than inscribe. The straight edges of this
      // graph also leave a few cm of room to steer around a drum.
      const radius = (p.r + r) / cos(delta * 0.5) + 0.043;
      // The gun and rail leave a narrow acute corner not covered by
      // the regular polygon. Both ends need a route along the rail.
      if (abs(p.x) + radius > edge.x - r)
        for (const side of [-1, 1]) {
          nodes.push({ x: Math.sign(p.x) * (edge.x - r), z: p.z + radius * side });
        }
      for (let i = 0; i < count; i++) {
        const q = (i + 0.5) * delta;
        const x = p.x + sin(q) * radius,
          z = p.z + cos(q) * radius;
        if (inside(x, z, r)) nodes.push({ x, z });
      }
    }
    const edges = nodes.map(() => /** @type {{to:number,d:number}[]} */ ([]));
    for (let i = 0; i < nodes.length; i++)
      for (let j = 0; j < i; j++) {
        const a = nodes[i],
          b = nodes[j];
        if (!clear(a, b, r)) continue;
        const d = distance(a, b);
        edges[i].push({ to: j, d });
        edges[j].push({ to: i, d });
      }
    const network = { nodes, edges };
    paths.set(r, network);
    return network;
  }
  // Only the tangent points around moving people are temporary. Reuse
  // the fixed deck graph and test its edges against the moving circles
  // when a sailor actually reaches them.
  function route(a, goal, r = reach, crew = empty) {
    const b = fit(goal?.x, goal?.z, r);
    if (!b || !inside(a.x, a.z, r)) return [];
    if (clear(a, b, r, crew)) return [b];
    const { nodes: fixed, edges } = waypoints(r);
    const nodes = crew.length ? fixed.slice() : fixed;
    for (const p of crew) {
      const radius = (r + p.r) / cos(PI / 12) + 0.029;
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        const x = p.x + radius * sin(a),
          z = p.z + radius * cos(a);
        if (inside(x, z, r)) nodes.push({ x, z });
      }
    }
    const n = nodes.length;
    const done = new Uint8Array(n),
      prev = new Int16Array(n).fill(-1);
    const cost = new Float64Array(n).fill(Infinity);
    const tail = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const p = nodes[i];
      if (clear(a, p, r, crew)) cost[i] = distance(a, p);
      tail[i] = distance(p, b);
    }
    for (;;) {
      let pick = -1,
        best = Infinity;
      for (let i = 0; i < n; i++) {
        if (done[i] || cost[i] + tail[i] >= best) continue;
        best = cost[i] + tail[i];
        pick = i;
      }
      if (pick < 0) return [];
      if (clear(nodes[pick], b, r, crew)) {
        const result = [b];
        for (let i = pick; i >= 0; i = prev[i]) result.push({ ...nodes[i] });
        return result.reverse();
      }
      done[pick] = 1;
      for (const edge of edges[pick] || []) {
        const j = edge.to;
        const d = cost[pick] + edge.d;
        if (d >= cost[j] - eps || (crew.length && !clear(nodes[pick], nodes[j], r, crew))) continue;
        cost[j] = d;
        prev[j] = pick;
      }
      for (let j = pick < fixed.length ? fixed.length : 0; j < n; j++) {
        if (done[j]) continue;
        const d = cost[pick] + distance(nodes[j], nodes[pick]);
        if (d >= cost[j] - eps || !clear(nodes[pick], nodes[j], r, crew)) continue;
        cost[j] = d;
        prev[j] = pick;
      }
    }
  }
  function material(x, z) {
    const p = posts.find((o) => hypot(x - o.x, z - o.z) < o.r + 0.58);
    return p?.material ?? "wood";
  }
  return { edge, reach, officers, posts, inside, fit, sweep, clear, move, route, material };
})();
if (typeof module !== "undefined") module.exports = FrostBoardPath;
