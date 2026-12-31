"use strict";
// The hero walks through the same rotated plots the player designed. Use
// continuous contact for WASD and dashes. Only a blocked click needs a grid.
const FrostTownPaths = (() => {
  const civic = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const { office } = typeof module !== "undefined" ? require("./postroad") : FrostPostroad;
  const maps = new WeakMap(), walks = new WeakMap();
  const radius = 0.278, limit = 18, clamp = (x) => Math.min(limit, Math.max(-limit, x));

  // Shared with Art.house, including the handedness of the two quays.
  function house(b) {
    const p = civic.plots[b.site];
    return {
      w: !b.type ? 2.31 : b.type === 1 ? 2.184 : 2.06,
      d: !b.type ? 1.955 : 1.765,
      angle: (p.x < 0 ? 1 : -1) * (p.z > 0 ? 0.71 : 0.52) + (b.turn * Math.PI) / 2,
    };
  }
  function plot(b) {
    const { type, site, turn, ornament } = b;
    const { w, d, angle } = house(b), { x, z } = civic.plots[site];
    const parts = [];
    const box = (x, z, halfX, halfZ) => parts.push({ x, z, halfX, halfZ });
    // Street-level masonry and fixtures only. Keep the passages beside the
    // well and windmill and under high signs, dormers and roof overhangs.
    if (type === 5 || type === 7) {
      box(0, 0, 2.36, 2.16);
      box(0, 2.31, 1.28, 0.331);
    } else if (type === 8) {
      box(0, -0.3, 1.55, 1.59);
      for (const side of [-1, 1]) box(side * 2.24, -0.2, 0.52, 2.09);
      box(0, 1.854, 1.02, 0.598);
    } else if (type === 10) {
      for (const side of [-1, 1]) box(side * 1.55, -0.27, 1.02, 1.988);
      box(0, 1.951, 2.23, 0.427);
    } else if (type === 11) {
      for (const side of [-1, 1]) box(side * 0.93, -0.814, 0.37, 1.298);
      box(0, 1.884, 1.127, 1.081);
      box(0, 0.12, 2.16, 0.474);
    } else {
      box(0, 0, w + 0.14, d + 0.137);
      box(0, d + 0.298, 1.04, 0.31);
      if (ornament === 1 || ornament === 2) {
        box(0, 0, w + (ornament === 1 ? 0.52 : 0.953), d * 0.48 + 0.563);
      }
      // The forge, log pile, hoist and workbenches face local +Z.
      if (type === 1) {
        box(1.629, 2.646, 0.923, 0.824);
        box(-1.676, 2.688, 0.553, 0.559);
      }
      if (type === 3) {
        box(-1.44, 2.699, 0.795, 0.613);
        box(1.43, 2.561, 0.989, 0.347);
      }
      if (type === 4) {
        box(-1.28, 2.881, 0.514, 0.784);
        box(1.36, 2.47, 0.569, 0.481);
      }
      if (type === 6) box(-1.49, 2.48, 0.72, 0.207);
    }
    return { type, site, turn, ornament, x, z, c: Math.cos(angle), s: Math.sin(angle), parts };
  }
  function layout(s) {
    const m = maps.get(s);
    // Atelier turns a building in place. Comparing just the array or a
    // building reference would leave its former wall in the street.
    if (m && m.booth === s.civic.open && m.office === office.stage(s) && m.plots.length === s.buildings.length &&
      m.plots.every((p, i) => {
        const b = s.buildings[i];
        return p.site === b.site && p.type === b.type && p.turn === b.turn && p.ornament === b.ornament;
      })) return m;
    const next = { state: s, booth: s.civic.open, office: office.stage(s), plots: s.buildings.map(plot) };
    maps.set(s, next);
    return next;
  }
  /** @param {{x:number,z:number}|null} [slide] */
  function open(m, x, z, pad = 0, slide = null) {
    if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
    if (m.booth && Math.abs(x - civic.granary.x) < 1.27 + pad && Math.abs(z - civic.granary.z) < 1.01 + pad)
      return false;
    if (m.office && Math.abs(x - office.x) < 2 && Math.abs(z - office.z) < 2) {
      if (office.blocked(m.state, x, z)) return false;
      // The letter counter has two sharp, inset corners. Include half
      // a sample on each axis or a route could cross one between cells.
      const e = pad > 0.01 ? 0.1 : 0.032;
      if (pad && (office.blocked(m.state, x - e, z) || office.blocked(m.state, x + e, z) ||
        office.blocked(m.state, x, z - e) || office.blocked(m.state, x, z + e))) return false;
    }
    const r = radius + pad;
    for (const p of m.plots) {
      const a = x - p.x, b = z - p.z;
      if (Math.abs(a) > 4.8 || Math.abs(b) > 4.8) continue;
      const u = a * p.c - b * p.s, v = a * p.s + b * p.c;
      for (const part of p.parts) {
        const q = u - part.x, t = v - part.z;
        const dx = q - Math.max(-part.halfX, Math.min(part.halfX, q));
        const dz = t - Math.max(-part.halfZ, Math.min(part.halfZ, t));
        const len = dx * dx + dz * dz;
        if (len >= r * r) continue;
        if (slide && len > 0) {
          const correction = (r + 0.00001) / Math.sqrt(len) - 1;
          slide.x += (dx * p.c + dz * p.s) * correction;
          slide.z += (dz * p.c - dx * p.s) * correction;
        }
        return false;
      }
    }
    return true;
  }
  function move(s, h, dx, dz) {
    const m = layout(s);
    // A newly built stand or a live turn must not strand the hero inside.
    if (!open(m, h.x, h.z)) {
      const p = point(exitCell(grid(m), h, dx, dz));
      h.x = p.x;
      h.z = p.z;
    }
    const n = Math.ceil(Math.hypot(dx, dz) / 0.115);
    for (let i = 0; i < n; i++) {
      const step = { x: clamp(h.x + dx / n), z: clamp(h.z + dz / n) };
      if (open(m, step.x, step.z, 0, step) || open(m, step.x, step.z)) {
        h.x = step.x;
        h.z = step.z;
      } else {
        if (open(m, step.x, h.z)) h.x = step.x;
        if (open(m, h.x, step.z)) h.z = step.z;
      }
    }
  }

  const scale = 5, width = 2 * limit * scale + 1, count = width * width;
  const point = (i) => ({ x: (i % width) / scale - limit, z: Math.floor(i / width) / scale - limit });
  const distance = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  function clear(m, a, b) {
    const n = Math.ceil(Math.sqrt(distance(a, b)) / 0.063);
    for (let j = 1; j < n; j++) {
      if (!open(m, a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n, 0.008)) return false;
    }
    return open(m, b.x, b.z);
  }
  function grid(m) {
    if (m.cells) return m.cells;
    const cells = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const p = point(i);
      if (open(m, p.x, p.z, 0.04)) cells[i] = 1;
    }
    m.cells = cells;
    return cells;
  }
  function nearest(cells, goal) {
    const x = (goal.x + limit) * scale, z = (goal.z + limit) * scale;
    const rounded = Math.round(x) + width * Math.round(z);
    if (cells[rounded]) return rounded;
    let best = Infinity, at = 0;
    for (let i = 0; i < count; i++) {
      if (!cells[i]) continue;
      const d = (i % width - x) ** 2 + (Math.floor(i / width) - z) ** 2;
      if (d < best) {
        best = d;
        at = i;
      }
    }
    return at;
  }
  function exitCell(cells, h, dx, dz) {
    // A new stall may enclose the exact centre of a pedestrian. Break
    // ties toward the requested step instead of always choosing north.
    // A long dash must not eject the walker through a second property.
    const d = Math.hypot(dx, dz);
    const drift = d > 1e-9 ? 0.09 / d : 0;
    return nearest(cells, { x: clamp(h.x + dx * drift), z: clamp(h.z + dz * drift) });
  }
  function route(m, h, goal) {
    if (clear(m, h, goal)) return [goal];
    // A four-way flood cannot hop diagonally through a corner. Retain
    // the nearest reachable point when clicking on a wall or sealed yard.
    const cells = grid(m), queue = new Uint16Array(count), prev = new Int32Array(count);
    const start = open(m, h.x, h.z) ? nearest(cells, h) : exitCell(cells, h, goal.x - h.x, goal.z - h.z);
    const end = nearest(cells, goal);
    queue[0] = start;
    prev[start] = start + 1;
    let head = 0, tail = 1;
    const visit = (from, to) => {
      if (cells[to] && !prev[to]) {
        queue[tail++] = to;
        prev[to] = from + 1;
      }
    };
    while (head < tail && !prev[end]) {
      const i = queue[head++];
      if (i % width) visit(i, i - 1);
      if ((i + 1) % width) visit(i, i + 1);
      if (i >= width) visit(i, i - width);
      if (i < count - width) visit(i, i + width);
    }
    const last = prev[end] ? end : nearest(prev, goal), trace = [], path = [];
    if (clear(m, point(last), goal)) trace.push(goal);
    for (let i = last; i !== start; i = prev[i] - 1) trace.push(point(i));
    trace.push(point(start));
    // Pull the polyline straight across open squares. Keep only bends.
    let from = h;
    for (let i = trace.length - 1; i >= 0; i--) {
      while (i > 0 && clear(m, from, trace[i - 1])) i--;
      from = trace[i];
      path.push(from);
    }
    return path;
  }
  function destination(s, h, target) {
    const m = layout(s), goal = { x: clamp(target.x), z: clamp(target.z) };
    const steps = route(m, h, goal);
    // Conversation updates the original goal object while a neighbor
    // walks. Keep its identity and the transient route out of save data.
    walks.set(target, { m, request: { x: target.x, z: target.z }, steps });
    return steps[steps.length - 1];
  }
  function steer(s, h, target) {
    let walk = walks.get(target);
    if (!walk || walk.m !== layout(s) || distance(walk.request, target) > 0.16) {
      destination(s, h, target);
      walk = walks.get(target);
    }
    while (walk.steps.length && distance(h, walk.steps[0]) < 0.0004) walk.steps.shift();
    return walk.steps[0];
  }
  return { house, free: (s, x, z) => open(layout(s), x, z), move, destination, steer };
})();
if (typeof module !== "undefined") module.exports = FrostTownPaths;
