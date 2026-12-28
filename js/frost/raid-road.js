"use strict";
// The north pier is the only entrance. Use the same road costs as the
// household delivery, even when an empty lot is a shorter walk on foot.
const FrostRaidRoad = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const { abs, min, max, hypot, atan2 } = Math;
  const clamp = (v, l, h) => min(h, max(l, v));
  const half = B.cell / 2,
    origin = B.point(B.gate).z;
  // The knight walks to the last bridge plank. Units arrive on the larger
  // mainland loading deck beyond it, even when the knight camps the lip.
  const eps = 1e-7,
    start = -16.93,
    landing = -14.98,
    back = -18.491,
    pier = B.size;
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const point = (i) => {
    if (i === pier) return { x: 0, z: landing + 0.47 };
    const p = B.point(i);
    return { x: p.x, z: p.z - origin };
  };
  const positions = Array.from({ length: B.size + 1 }, (_, i) => point(i));
  const radius = (u) => [0.45, 0.415, 1.03][u.plunder] ?? 0.368;
  const finite = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.z);
  function doorstep(site) {
    const a = point(site.entry);
    const b = point(site.taken.find((i) => B.options[site.entry].includes(i)));
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, angle: atan2(a.x - b.x, a.z - b.z) };
  }
  // The chain and the wheels measure the same distance along the street.
  // Straight segments end exactly on the next turn, never on a diagonal.
  function track(route) {
    const legs = /** @type {any[]} */ ([]);
    let from = { x: 0, z: start },
      length = 0;
    for (const i of route) {
      const to = point(i),
        m = distance(from, to);
      const x = Math.round((to.x - from.x) / m),
        z = Math.round((to.z - from.z) / m);
      let l = legs.at(-1);
      if (!l || l.dx !== x || l.dz !== z) {
        l = {
          index: legs.length,
          x: from.x,
          z: from.z,
          dx: x,
          dz: z,
          angle: atan2(x, z),
          begin: length,
          end: length,
        };
        legs.push(l);
      }
      l.end = length += m;
      from = to;
    }
    return { legs, length };
  }
  const along = (l, d) => ({ x: l.x + (d - l.begin) * l.dx, z: l.z + (d - l.begin) * l.dz });
  function station(track, d) {
    d = clamp(d, 0, track.length);
    const l = track.legs.find((a) => a.end >= d);
    return { ...along(l, d), angle: l.angle, leg: l.index, d };
  }
  function cable(track, p, behind = 0) {
    let best = /** @type {null|{x:number,z:number,angle:number,d:number,range:number}} */ (null),
      range = Infinity;
    for (const l of track.legs) {
      const lo = max(behind + 1.699, l.begin + 1.38),
        hi = l.end - 0.97;
      if (lo > hi) continue;
      const d = clamp(l.begin + (p.x - l.x) * l.dx + (p.z - l.z) * l.dz, lo, hi);
      const q = along(l, d),
        length = distance(q, p);
      if (length >= range) continue;
      range = length;
      best = { ...q, angle: l.angle, d, range };
    }
    return best;
  }
  function make(net) {
    const walls = /** @type {any[]} */ ([]);
    function box(x0, z0, x1, z1, material, height, i = -1) {
      walls.push({ x0, z0, x1, z1, height, material, i });
    }
    // Use one rectangle per parcel, even for rotated bakeries and warehouses.
    // Close the small render gaps between two adjoining occupied plots.
    for (const l of net.sites) {
      const t = l.t;
      if (t.k === 21 || B.curtain.road(t)) continue;
      const a = point(l.taken[0]),
        b = point(l.taken.at(-1));
      const stone = [2, 5, 8, 10, 16, 18, 19].includes(t.k);
      box(
        a.x - half,
        a.z - half,
        b.x + half,
        b.z + half,
        stone ? "stone" : "wood",
        t.k === 4 || t.k === 10 ? 1.24 : t.k === 16 ? 2.9 : t.k === B.curtain.tower ? 6.246 : 5.4,
        t.at
      );
    }
    // The seawall has a stepped outline. Extend exterior boxes out to
    // infinity so a large knockback cannot skip a corner or leave the island.
    box(-Infinity, -Infinity, Infinity, back, "wood", 1.23);
    box(-Infinity, back, -1.8, -half, "wood", 1.23);
    box(1.8, back, Infinity, -half, "wood", 1.23);
    for (let y = 0; y < B.height; y++) {
      let x = 0;
      const z0 = y * B.cell - half,
        z1 = z0 + B.cell;
      while (x <= B.width) {
        let end = x;
        while (end < B.width && !B.land(B.index(end, y))) end++;
        if (x < end || !x || end === B.width) {
          const x0 = x ? point(B.index(x - 1, y)).x + half : -Infinity;
          const x1 = end === B.width ? Infinity : point(B.index(end, y)).x - half;
          box(x0, z0, x1, z1, "stone", 1.2);
        }
        x = end + 1;
      }
    }
    box(-Infinity, B.cell * B.height - half, Infinity, Infinity, "stone", 1.2);
    // Workers may travel through open gates. Wall parts and tower roofs
    // are solid to walkers, including those built on a route's outside bend.
    // Courtyard furniture is stowed before the alarm, including for
    // flanking crews. Navigation and swept collision must agree.
    const pass = (i) => !net.cells[i] || net.cells[i].k === 21 || B.curtain.road(net.cells[i]);
    const edges = B.options.map((opts) => opts.filter(pass));
    edges[pier] = [B.gate];
    edges[B.gate].push(pier);
    const reachable = [pier],
      seen = new Uint8Array(B.size + 1);
    seen[pier] = 1;
    for (const i of reachable)
      for (const j of edges[i])
        if (!seen[j]) {
          seen[j] = 1;
          reachable.push(j);
        }
    return { walls, edges, reachable, seen, steps: new Map() };
  }
  function cell(p) {
    if (p.z < -half) return pier;
    return B.coordinate(p.x, p.z + origin);
  }
  function free(m, x, z, r = 0.368) {
    if (!Number.isFinite(x + z)) return false;
    for (const w of m.walls)
      if (x > w.x0 - r + eps && x < w.x1 + r - eps && z > w.z0 - r + eps && z < w.z1 + r - eps)
        return false;
    return true;
  }
  // Slab intersections return the nearest *entry* in metres. A tangential
  // slide off an existing contact must not immediately hit the same face.
  function obstacle(m, a, b, r = 0.029, tower = -1) {
    if (!finite(a) || !finite(b)) return null;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    let t = 1,
      axis = false,
      wall;
    const lx = min(a.x, b.x),
      rx = max(a.x, b.x),
      lz = min(a.z, b.z),
      rz = max(a.z, b.z);
    for (const w of m.walls) {
      if (tower >= 0 && (tower === w.i || min(a.y, b.y) > w.height + r)) continue;
      const x0 = w.x0 - r,
        x1 = w.x1 + r,
        z0 = w.z0 - r,
        z1 = w.z1 + r;
      if (lx >= x1 - eps || rx <= x0 + eps || lz >= z1 - eps || rz <= z0 + eps) continue;
      const x = dx ? ((dx > 0 ? x0 : x1) - a.x) / dx : -Infinity;
      const z = dz ? ((dz > 0 ? z0 : z1) - a.z) / dz : -Infinity;
      const drop = tower >= 0 && a.y > w.height + r ? (a.y - w.height - r) / (a.y - b.y) : 0;
      const near = max(x, z, drop, 0);
      if (near >= t - eps) continue;
      const rise = tower >= 0 && b.y > a.y ? (w.height + r - a.y) / (b.y - a.y) : Infinity;
      const end = min(
        dx ? ((dx > 0 ? x1 : x0) - a.x) / dx : Infinity,
        dz ? ((dz > 0 ? z1 : z0) - a.z) / dz : Infinity,
        rise
      );
      if (end <= near + eps) continue;
      t = near;
      wall = w;
      axis = x > z;
    }
    if (!wall) return null;
    return {
      x: a.x + t * dx,
      z: a.z + t * dz,
      nx: axis ? Math.sign(dx) : 0,
      nz: axis ? 0 : Math.sign(dz),
      at: t * hypot(dx, dz),
      height: wall.height,
      material: wall.material,
      crate: null,
      i: wall.i,
    };
  }
  const clear = (m, a, b, r = 0.11) => finite(a) && finite(b) && !obstacle(m, a, b, r);
  function move(m, u, dx, dz, r = radius(u)) {
    if (!Number.isFinite(dx + dz) || (!dx && !dz)) return;
    const goal = { x: u.x + dx, z: u.plunder == null ? max(landing + r, u.z + dz) : u.z + dz };
    const stop = obstacle(m, u, goal, r);
    if (stop) {
      u.x = stop.x;
      u.z = stop.z;
      if (stop.nx) goal.x = u.x;
      else goal.z = u.z;
    }
    const p = (stop && obstacle(m, u, goal, r)) || goal;
    u.x = p.x;
    u.z = p.z;
  }
  function fit(m, p, r = 0.368) {
    if (!finite(p)) return null;
    if (p.z < landing + r) p = { x: p.x, z: landing + r };
    if (m.seen[cell(p)] && free(m, p.x, p.z, r)) return { x: p.x, z: p.z };
    let best = /** @type {null|{x:number,z:number}} */ (null),
      len = Infinity;
    for (const i of m.reachable) {
      const a = positions[i],
        k = r + 0.018;
      const q =
        i === pier
          ? { x: clamp(p.x, -1.8 + k, 1.8 - k), z: clamp(p.z, landing + k, -half) }
          : {
              x: clamp(p.x, a.x - half + k, a.x + half - k),
              z: clamp(p.z, a.z - half + k, a.z + half - k),
            };
      const d = distance(q, p);
      if (d < len && free(m, q.x, q.z, r)) {
        len = d;
        best = q;
      }
    }
    return best;
  }
  // One reverse tree per target cell serves every pursuer. Always string
  // pull against the precise hull before skipping an intermediate bend.
  function tree(m, goal) {
    if (m.steps.has(goal)) return m.steps.get(goal);
    const next = new Int16Array(B.size + 1).fill(-1),
      queue = [goal];
    next[goal] = goal;
    for (const i of queue)
      for (const j of m.edges[i])
        if (next[j] < 0) {
          next[j] = i;
          queue.push(j);
        }
    m.steps.set(goal, next);
    return next;
  }
  // A landing needs an open shore and a walk to the warehouse. Rank
  // actual alley lengths, not straight lines through a row of houses.
  // The two tall ships already berth within three cells of the pier.
  function flank(m, route) {
    const goal = route.at(-1),
      hop = tree(m, goal);
    let result = /** @type {null|{i:number,x:number,z:number,angle:number,walk:number[]}} */ (null);
    let score = Infinity;
    for (const i of m.reachable) {
      if (i === pier || B.land(i - B.width)) continue;
      const p = positions[i];
      if (abs(p.x) < B.cell * 3 - 0.01) continue;
      const walk = [i];
      for (let k = i; k !== goal && hop[k] >= 0 && walk.length <= B.size; k = hop[k]) walk.push(hop[k]);
      if (walk.at(-1) !== goal || walk.length < 4 || walk.includes(pier)) continue;
      const n = abs(walk.length - 6) + 0.071 * walk.length;
      if (n < score) {
        score = n;
        result = { ...p, i, angle: 0, walk };
      }
    }
    return result;
  }
  function steer(m, u, p, r = radius(u)) {
    if (!finite(p)) return u;
    if (clear(m, u, p, r)) return p;
    const start = cell(u),
      goal = cell(p);
    if (!m.seen[start] || !m.seen[goal]) return u;
    const steps = tree(m, goal);
    let cursor = start,
      best = positions[start];
    for (let j = 0; cursor !== goal && j <= m.reachable.length; j++) {
      cursor = steps[cursor];
      if (cursor < 0 || !clear(m, u, positions[cursor], r)) break;
      best = positions[cursor];
    }
    return best;
  }
  return {
    point,
    origin,
    distance,
    start,
    landing,
    cell,
    radius,
    doorstep,
    track,
    station,
    cable,
    along,
    make,
    free,
    obstacle,
    clear,
    move,
    fit,
    steer,
    flank,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRaidRoad;
