"use strict";
// Road saves contain only survey stakes and appearance. Rebuild all turns
// from the same bridge decks, tree trunks and navigation as the rider.
const FrostLanes = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const B = typeof module !== "undefined" ? require("./bridle") : FrostBridle;
  const { min, max, abs, round, atan2, sqrt } = Math;
  const count = 6,
    maxLength = 250,
    maxNodes = 6,
    minLength = 7,
    spacing = 3.5;
  const initial = () => ({ v: 1, lines: Array(count).fill(null), stamps: 0 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
  const inside = (p) => finite(p) && abs(p.x) <= R.bounds.x && abs(p.z) <= R.bounds.z;
  const pin = (x, z) => R.point(round(x * 4) / 4 || 0, round(z * 4) / 4 || 0);
  const place = (p) => R.free(p.x, p.z, 0.46);

  // Nearby quarter-metre alternatives in increasing distance order.
  // A click on a tree or the shoulder of a road stays in the same area.
  const shifts = [];
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) {
      const d = i * i + j * j;
      if (d > 0 && d <= 121) shifts.push({ x: i / 4, z: j / 4, d });
    }
  shifts.sort((a, b) => a.d - b.d);
  function fit(p) {
    if (!inside(p)) return null;
    let q = pin(p.x, p.z);
    const site = R.sites.find((v) => R.gap(q, v) <= v.r + 0.87);
    if (site) {
      const door = R.door(site);
      if (!door) return null;
      q = pin(door.x, door.z);
    }
    if (place(q)) return q;
    // Bridge decks have an independent walking surface over the river.
    if (!R.bridge(p.x, p.z) && R.water(p.x, p.z) < -0.36) return null;
    for (const d of shifts) {
      const next = R.point(q.x + d.x, q.z + d.z);
      if (place(next)) return next;
    }
    return null;
  }

  // Save validation keys geometry by value, including mutable drafts.
  // When dragging one stake, recompute only its adjoining legs.
  const routes = new Map(),
    legs = new Map();
  const keyOf = (p) => p.x + "," + p.z + "/";
  function leg(a, b, short = false) {
    const key = (short ? "s" : "w") + keyOf(a) + keyOf(b);
    if (legs.has(key)) return legs.get(key);
    const path = short ? B.path(a, b) : B.lane(a, b);
    if (!path.length || R.gap(path[path.length - 1], b) > 0.012) return null;
    const points = [];
    let length = 0,
      prev = a;
    // Bridle may omit the last centimetre at a grid vertex. Preserve
    // the survey mark exactly, including one in the middle of a run.
    for (let i = 0; i < path.length; i++) {
      const q = i === path.length - 1 ? b : path[i];
      const d = R.gap(prev, q);
      if (!d) continue;
      if (!R.clear(prev, q, 0.39, 0.2)) return null;
      length += d;
      points.push(Object.freeze(R.point(q.x, q.z)));
      prev = q;
    }
    const result = { points, length };
    if (legs.size >= 240) legs.delete(legs.keys().next().value);
    legs.set(key, result);
    return result;
  }
  function trace(nodes) {
    const parts = [];
    let total = 0;
    for (let i = 1; i < nodes.length; i++) {
      const p = leg(nodes[i - 1], nodes[i]) || leg(nodes[i - 1], nodes[i], true);
      if (!p) return null;
      parts.push(p);
      total += p.length;
    }
    if (total > maxLength) {
      // Keep the shoulders on as many legs as the budget permits.
      const savings = [];
      for (let i = 0; i < parts.length; i++) {
        const alt = leg(nodes[i], nodes[i + 1], true);
        if (alt && alt.length < parts[i].length) savings.push({ i, alt, save: parts[i].length - alt.length });
      }
      savings.sort((a, b) => b.save - a.save);
      for (const { i, alt, save } of savings) {
        parts[i] = alt;
        total -= save;
        if (total <= maxLength) break;
      }
      if (total > maxLength) return null;
    }
    const points = [Object.freeze(R.point(nodes[0].x, nodes[0].z))],
      stops = [0],
      metres = [0];
    let length = 0;
    for (const part of parts) {
      for (const p of part.points) {
        length += R.gap(points[points.length - 1], p);
        points.push(p);
        metres.push(length);
      }
      stops.push(points.length - 1);
    }
    if (length < minLength || length > maxLength) return null;
    return Object.freeze({
      nodes: Object.freeze(stops.map((i) => points[i])),
      points: Object.freeze(points),
      stops: Object.freeze(stops),
      metres: Object.freeze(metres),
      length,
    });
  }
  function plan(nodes) {
    if (!Array.isArray(nodes) || nodes.length < 2 || nodes.length > maxNodes) return null;
    let key = "",
      length = 0;
    for (let i = 0; i < nodes.length; i++) {
      const q = nodes[i];
      if (!inside(q)) return null;
      if (i) {
        const d = R.gap(nodes[i - 1], q);
        if (d < spacing) return null;
        length += d;
        if (length > maxLength) return null;
      }
      key += keyOf(q);
    }
    if (routes.has(key)) return routes.get(key);
    for (const q of nodes) if (!R.free(q.x, q.z, 0.39)) return null;
    const route = trace(nodes);
    if (routes.size >= 96) routes.delete(routes.keys().next().value);
    routes.set(key, route);
    return route;
  }

  // The tangent at an interior stake leaves it towards the next stake.
  // At the last one the arriving tangent is retained.
  function sample(road, distance) {
    if (!road || !Number.isFinite(distance)) return null;
    const { metres, points, length } = road;
    const d = max(0, min(length, distance));
    let i = 0,
      last = points.length - 1;
    while (i + 1 < last) {
      const mid = (i + last) >> 1;
      if (metres[mid] <= d) i = mid;
      else last = mid;
    }
    const a = points[i],
      b = points[i + 1];
    const t = (d - metres[i]) / (metres[i + 1] - metres[i]);
    const x = t === 1 ? b.x : a.x + (b.x - a.x) * t,
      z = t === 1 ? b.z : a.z + (b.z - a.z) * t;
    return { x, z, angle: atan2(b.x - a.x, b.z - a.z) };
  }
  function near(road, p) {
    if (!road || !finite(p)) return Infinity;
    let d = Infinity;
    const path = road.points;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      const x = b.x - a.x,
        z = b.z - a.z,
        u = p.x - a.x,
        v = p.z - a.z;
      const t = max(0, min(1, (u * x + v * z) / (x * x + z * z)));
      d = min(d, (u - x * t) ** 2 + (v - z * t) ** 2);
    }
    return sqrt(d);
  }

  const integer = (v, n) => Number.isSafeInteger(v) && v >= 0 && v <= n;
  const shape = (o, keys) =>
    !!o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    Object.keys(o).length === keys.length &&
    keys.every((k) => Object.hasOwn(o, k));
  const header = ["v", "lines", "stamps"],
    format = ["nodes", "dye", "tier"],
    xy = ["x", "z"];
  const array = (a, n) => Array.isArray(a) && a.length === n && Object.keys(a).length === n;
  function valid(s) {
    const a = s?.lanes;
    if (!shape(a, header) || a.v !== 1 || !integer(a.stamps, 63) || !array(a.lines, count)) return false;
    let active = !!a.stamps;
    for (const line of a.lines) {
      if (line === null) continue;
      if (!shape(line, format) || !integer(line.dye, 3) || !integer(line.tier, 2)) return false;
      const nodes = line.nodes;
      if (!Array.isArray(nodes) || nodes.length < 2 || nodes.length > maxNodes || !array(nodes, nodes.length))
        return false;
      for (const q of nodes) {
        if (!shape(q, xy) || !inside(q) || !Number.isInteger(q.x * 4) || !Number.isInteger(q.z * 4))
          return false;
      }
      if (!plan(nodes)) return false;
      active = true;
    }
    const at = s?.range?.where;
    return !active || (array(at, 2) && inside(R.point(at[0], at[1])));
  }
  // Campaign editing replaces the changed road and its lines array.
  // Keep a stable list for terrain meshes and reuse unchanged entries.
  const built = new WeakMap(),
    books = new WeakMap();
  const none = Object.freeze(Array(count).fill(null));
  function list(s) {
    const lines = s?.lanes?.lines;
    if (!Array.isArray(lines) || lines.length !== count) return none;
    if (books.has(lines)) return books.get(lines);
    const result = Object.freeze(
      lines.map((line) => {
        if (!line) return null;
        const hit = built.get(line);
        // The editor can reuse a mutable preview in a fresh array.
        if (
          hit &&
          line.dye === hit.dye &&
          line.tier === hit.tier &&
          line.nodes?.length === hit.nodes.length &&
          hit.nodes.every((p, i) => p.x === line.nodes[i]?.x && p.z === line.nodes[i]?.z)
        )
          return hit;
        const route = plan(line.nodes);
        if (!route) return null;
        const record = Object.freeze({ ...route, dye: line.dye, tier: line.tier });
        built.set(line, record);
        return record;
      }),
    );
    books.set(lines, result);
    return result;
  }
  return { count, maxLength, maxNodes, initial, fit, plan, sample, near, valid, list };
})();
if (typeof module !== "undefined") module.exports = FrostLanes;
