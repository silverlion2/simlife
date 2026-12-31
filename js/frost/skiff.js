"use strict";
// Boat movement in the Reach is entirely local to this outing. A launch
// or landing is only a proposed pair of points. The campaign owns the
// transfer, the saved position on dry land, and all combat restrictions.
const FrostSkiff = (() => {
  /** @typedef {{x:number,z:number}} Position */
  /** @typedef {{x:number,z:number,id:number,adj:Waypoint[]}} Waypoint */
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { sin, cos, atan2, min, max, abs, ceil, hypot, sqrt, PI } = Math;
  const { gap, point, water } = R;
  const tau = 2 * PI,
    beam = 1.22,
    length = 3.2,
    radius = length * 0.5 + 0.066;
  const limitX = R.bounds.x - 1.7,
    limitZ = R.bounds.z - 1.8;
  const clamp = (x, a, b) => max(a, min(b, x));
  const valid = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
  const direction = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const turn = (a) => atan2(sin(a), cos(a));
  const speed = 8.7,
    reach = 4.7,
    depth = 14.96;
  const directions = Array.from({ length: 32 }, (_, i) => point(sin((i * tau) / 32), cos((i * tau) / 32)));
  // A rowboat can turn on its own centre. Sample the swept extremities
  // near the variable banks, leaving the broad open sea a single lookup.
  const hull = Array.from({ length: 64 }, (_, i) =>
    point(sin((i * tau) / 64) * radius, cos((i * tau) / 64) * radius),
  );
  function room(x, z, pad) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || abs(x) > limitX || abs(z) > limitZ) return false;
    const w = water(x, z);
    // A rock rooted on a steep bank can overhang the tidal contour.
    if (w > -1.7 - pad || w < -depth + pad || R.contact(x, z, radius + pad)) return false;
    if (w < -3.57 - pad) return true;
    // The two sinuous channels have bank gradients bounded by 1.30,
    // so the full turn fits inside a 2.21 m channel inset.
    const side = x < 0 ? -1 : 1;
    const bank = abs(x) < 52 ? R.width(side, z) - abs(x - R.channel(side, z)) : -Infinity;
    if (bank > 2.21 + pad) return true;
    // Only the four river mouths can shelter a sharp point of land
    // between neighbouring spokes of the turning circle.
    const stride = abs(z) > 72 && bank > -2.35 ? 1 : 4;
    for (let i = 0; i < hull.length; i += stride)
      if (water(x + hull[i].x, z + hull[i].z) > -0.034 - pad) return false;
    return true;
  }
  const wet = (x, z) => room(x, z, 0);
  function span(x, z) {
    for (const b of R.bridges) if (abs(z - b.z) < 4.8 && abs(x - b.x) < b.len / 2 + length / 2) return b;
    return null;
  }
  function cover(x, z) {
    const b = span(x, z);
    if (!b) return 0;
    const t = clamp((4.8 - abs(z - b.z)) / 1.87, 0, 1);
    return t * t * (3 - 2 * t);
  }
  const afloat = (x, z) => !span(x, z) && wet(x, z);
  const beach = (x, z) => water(x, z) > 0.817 && !R.bridge(x, z, -0.56) && R.free(x, z, 0.486);
  const ramp = (x, z) => R.free(x, z, 0.39) && !R.bridge(x, z, -0.33);
  // Only cross the waterline once. A shallow landing must not move the
  // knight through a boulder, a post, a bridge deck or a narrow spit.
  function landing(a, b) {
    let land = true;
    const n = ceil(gap(a, b) / 0.235);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      if (water(x, z) < 0) land = false;
      else if (!land) return false;
      if (R.contact(x, z, 0.347) || R.bridge(x, z, -0.33)) return false;
    }
    return true;
  }
  // Most shoreline queries finish on the first, downhill ray. At a
  // curved bank, or beside an obstruction, look either side of it.
  /** @param {((p:Position)=>boolean)|null} [cross] */
  function near(p, limit, accept, uphill = 1, cross = null) {
    const { x, z } = p;
    const dx = water(x + 0.08, z) - water(x - 0.08, z),
      dz = water(x, z + 0.08) - water(x, z - 0.08);
    const slope = hypot(dx, dz);
    const sx = slope ? (uphill * dx) / slope : 1,
      sz = slope ? (uphill * dz) / slope : 0;
    let best = /** @type {Position|null} */ (null),
      top = limit;
    for (let j = 0; j < directions.length; j++) {
      const k = j % 2 ? directions.length - ceil(j / 2) : j / 2;
      const u = directions[k];
      const ax = sz * u.x + sx * u.z,
        az = sz * u.z - sx * u.x;
      const end = top;
      const stride = 0.315;
      for (let d = min(end, stride); ; d = min(end, d + stride)) {
        const xx = x + ax * d,
          zz = z + az * d;
        if (accept(xx, zz)) {
          const q = point(xx, zz);
          if (!cross || cross(q)) {
            let low = max(0, d - stride),
              high = d;
            for (let i = 0; i < 5; i++) {
              const t = (low + high) * 0.5;
              const a = x + ax * t,
                b = z + az * t;
              if (accept(a, b) && (!cross || cross(point(a, b)))) high = t;
              else low = t;
            }
            // Do not park on the very last floating-point bit.
            const next = min(d, high + 0.044);
            if (next < top || !best) {
              const match = point(x + ax * next, z + az * next);
              if (accept(match.x, match.z) && (!cross || cross(match))) {
                best = match;
                top = next;
              } else if (d <= top) {
                best = q;
                top = d;
              }
            }
            if (!j && top < 3.32) return best;
            break;
          }
        }
        if (d === end) break;
      }
      if (best && j >= 8) break;
    }
    return best;
  }
  // These two lookups can drive contextual hints every frame. Neither
  // creates a route graph. Do not call port() continuously for a HUD.
  function launch(land, limit = reach) {
    if (
      !valid(land) ||
      !Number.isFinite(limit) ||
      limit <= 0 ||
      abs(land.x) > R.bounds.x ||
      abs(land.z) > R.bounds.z
    )
      return null;
    const { x, z } = land;
    if (water(x, z) > limit * 2.15 - 1.7 || !ramp(x, z)) return null;
    const a = point(x, z),
      b = near(a, min(limit, reach), afloat, -1, (v) => landing(a, v));
    if (!b || ((!beach(x, z) || gap(a, b) > reach - 0.2) && !dock(b))) return null;
    return { land: a, water: b, angle: direction(a, b) };
  }
  function dock(p, limit = reach) {
    if (!valid(p) || !Number.isFinite(limit) || limit <= 0 || !afloat(p.x, p.z)) return null;
    if (water(p.x, p.z) < 0.817 - limit * 2.15) return null;
    return near(p, min(limit, reach), beach, 1, (v) => landing(v, p));
  }
  // Map assistance only. Aim for a dry path endpoint from which a
  // normal launch is possible, never a privileged jump into the boat.
  function port(p, limit = 35) {
    if (!valid(p) || !Number.isFinite(limit) || limit < 0 || abs(p.x) > R.bounds.x || abs(p.z) > R.bounds.z)
      return null;
    const local = launch(p);
    if (local) return local;
    let pick = /** @type {ReturnType<typeof launch>} */ (null),
      best = min(limit, 2 * max(R.bounds.x, R.bounds.z));
    for (let i = 0; i < 64; i++) {
      const ax = sin((tau * i) / 64),
        az = cos((tau * i) / 64);
      for (let d = 0.42; d <= best; d += 0.612) {
        const x = p.x + d * ax,
          z = p.z + d * az;
        const w = water(x, z);
        if (w > 1.895 || w <= 1.036 || R.bridge(x, z, -3) || !R.free(x, z, 0.711) || R.contact(x, z, 0.881))
          continue;
        // A walking order may stop half a metre shy of its pin.
        // Reserve enough reach for the actual boarding check.
        const pair = launch(point(x, z), reach - 0.803);
        if (pair && (!pick || d < best - 0.0001)) {
          best = d;
          pick = pair;
          break;
        }
      }
    }
    return pick;
  }
  function fit(p, limit = 5) {
    if (
      !valid(p) ||
      !Number.isFinite(limit) ||
      limit < 0 ||
      abs(p.x) > R.bounds.x + 1 ||
      abs(p.z) > R.bounds.z + 1
    )
      return null;
    if (afloat(p.x, p.z)) return point(p.x, p.z);
    if (!limit) return null;
    const w = water(p.x, p.z);
    // A pin on a walkable beach should put the oars within reach
    // of that bank, even beside a rock outcrop.
    if (w > 0) {
      const pair = launch(p, limit);
      if (pair) return pair.water;
    }
    return near(p, min(limit, 2 * max(R.bounds.x, R.bounds.z)), afloat, w < -depth ? 1 : -1);
  }

  // A chart of one coastal circuit and two river centrelines. At sea we
  // use the contour around all three land masses, well beyond the river
  // widths. The outer cap takes over by the narrow western headland.
  // Only mouse orders and assisted bridge crossings consult this graph.
  /** @type {Waypoint[]|undefined} */
  let nodes;
  function clear(a, b) {
    // A confluence can have a narrow cusp between adjacent samples.
    // Leave clearance there, tapering towards exact clicked endpoints.
    const d = gap(a, b),
      n = max(2, ceil(d / 0.134));
    for (let i = 1; i < n; i++) {
      const k = i / n,
        pad = min(0.146, 0.19 * d * min(k, 1 - k));
      if (!room(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, pad)) return false;
    }
    return true;
  }
  function chart() {
    /** @type {Waypoint[]} */
    const rows = [];
    const add = (x, z) => {
      const q = { x, z, id: rows.length, adj: [] };
      rows.push(q);
      return q;
    };
    function join(a, b) {
      if (!a || !b || !clear(a, b)) return;
      a.adj.push(b);
      b.adj.push(a);
    }
    const count = 240;
    for (let i = 0; i < count; i++) {
      const x = sin((tau * i) / count),
        z = cos((tau * i) / count);
      let r = min(limitX / abs(x), limitZ / abs(z)) - 0.076;
      if (water(x * r, z * r) < -8.1) {
        let lo = 0;
        for (let k = 0; k < 15; k++) {
          const m = (lo + r) / 2;
          if (water(m * x, m * z) < -8.1) r = m;
          else lo = m;
        }
      }
      const q = add(x * r, z * r);
      if (i) join(rows[i - 1], q);
    }
    join(rows[count - 1], rows[0]);
    const sea = rows.slice();
    for (const side of [-1, 1]) {
      let last = /** @type {Waypoint|null} */ (null);
      for (let z = -98; z <= 98; z += 2) {
        const q = add(R.channel(side, z), z);
        if (!last || z === 98) join(q, pier(q, sea));
        if (last) join(last, q);
        last = q;
      }
    }
    return rows;
  }
  function pier(p, rows) {
    const d = (q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
    const local = rows.filter((q) => d(q) < 24 * 24);
    local.sort((a, b) => d(a) - d(b));
    return local.find((q) => clear(p, q));
  }
  function path(a, b) {
    if (!valid(a) || !valid(b) || !wet(a.x, a.z) || !wet(b.x, b.z)) return [];
    const goal = point(b.x, b.z);
    if (clear(a, b)) return [goal];
    nodes ??= chart();
    const start = pier(a, nodes),
      end = pier(goal, nodes);
    if (!start || !end) return [];
    const cost = new Float64Array(nodes.length).fill(Infinity);
    const prior = [];
    cost[start.id] = 0;
    // All edges have positive physical lengths. Relax both coast
    // directions and both rivers, preserving the shortest known route.
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i],
        at = cost[q.id];
      if (at >= cost[end.id]) continue;
      for (const n of q.adj) {
        const step = at + gap(q, n);
        if (step < cost[n.id]) {
          cost[n.id] = step;
          prior[n.id] = q;
          queue.push(n);
        }
      }
    }
    if (!Number.isFinite(cost[end.id])) return [];
    const legs = [goal];
    for (let n = end; n; n = prior[n.id]) legs.push(n);
    // Test each straight segment so the boat never takes a shortcut
    // across a projecting bank between two safe waypoints.
    let hold = a;
    const way = [];
    while (legs.length) {
      let i = legs.length - 1;
      // Double the lookahead on long straight reaches, then refine
      // the first blocked cut without retesting every two-metre leg.
      for (let skip = 1; i; skip *= 2) {
        let stop = max(0, i - skip);
        if (clear(hold, legs[stop])) {
          i = stop;
          continue;
        }
        while (stop + 1 < i) {
          const k = (stop + i) >> 1;
          if (clear(hold, legs[k])) i = k;
          else stop = k;
        }
        break;
      }
      const q = legs[i];
      if (gap(q, hold) > 1e-5) {
        way.push(point(q.x, q.z));
        hold = q;
      }
      legs.length = i;
    }
    return way;
  }
  function create(pair) {
    const p = pair?.water;
    if (!valid(p) || !wet(p.x, p.z) || !Number.isFinite(pair.angle)) return null;
    return {
      angle: turn(pair.angle),
      speed: 0,
      turn: 0,
      pace: 0,
      distance: 0,
      cover: cover(p.x, p.z),
      goal: /** @type {Position|null} */ (null),
      path: /** @type {Position[]} */ ([]),
      passage: /** @type {Position[]} */ ([]),
      through: 0,
    };
  }
  function cancel(g) {
    const b = g?.range?.skiff;
    if (!b) return false;
    b.goal = null;
    b.path.length = 0;
    if (!b.cover) b.passage.length = 0;
    return true;
  }
  function travel(g, p) {
    const b = g?.range?.skiff;
    if (!b) return false;
    const goal = fit(p);
    if (!goal) return false;
    const way = path(g.h, goal);
    if (!way.length) return false;
    b.goal = goal;
    b.path = way;
    b.passage.length = 0;
    return true;
  }
  // Physical thrust and coast use the same hull test as charted routes.
  // A grazing hit can slide along the bank. Head-on impacts simply brake.
  function slide(h, dx, dz) {
    const x = clamp(h.x + dx, -limitX, limitX),
      z = clamp(h.z + dz, -limitZ, limitZ);
    if (wet(x, z)) {
      h.x = x;
      h.z = z;
      return;
    }
    const obstacle = R.contact(x, z, radius);
    const u = obstacle ? obstacle.x - x : water(x + 0.062, z) - water(x - 0.062, z),
      v = obstacle ? obstacle.z - z : water(x, z + 0.062) - water(x, z - 0.062);
    const t = (u * dx + v * dz) / max(1e-8, u * u + v * v);
    const sx = h.x + dx - u * t,
      sz = h.z + dz - v * t;
    if (wet(sx, sz)) {
      h.x = sx;
      h.z = sz;
      return;
    }
    // On a convex bank the exact tangent can lie just outside the
    // channel. Trade a little forward glide for clearance inwards.
    const tx = sx - h.x,
      tz = sz - h.z;
    const n = ((water(x, z) < -depth ? 0.26 : -0.26) * hypot(tx, tz)) / max(1e-7, hypot(u, v));
    const a = clamp(h.x + tx * 0.94 + n * u, -limitX, limitX),
      c = clamp(h.z + tz * 0.94 + n * v, -limitZ, limitZ);
    if (wet(a, c)) {
      h.x = a;
      h.z = c;
      return;
    }
    if (abs(dx) > abs(dz) && wet(x, h.z)) {
      h.x = x;
      return;
    }
    if (abs(dz) > 1e-7 && wet(h.x, z)) {
      h.z = z;
      return;
    }
    if (abs(dx) > 1e-7 && wet(x, h.z)) {
      h.x = x;
      return;
    }
    let lo = 0,
      hi = 1;
    for (let k = 0; k < 5; k++) {
      const mid = (lo + hi) / 2;
      if (wet(h.x + dx * mid, h.z + dz * mid)) lo = mid;
      else hi = mid;
    }
    h.x += lo * dx;
    h.z += lo * dz;
  }
  function row(g, b, dt) {
    const h = g.h;
    // A bridge is low enough to conceal the crew. Keep the skiff
    // moving to daylight even if all keys are released under the deck.
    if (!b.goal && !b.passage.length && b.cover > 0) {
      const bridge = span(h.x, h.z);
      if (bridge) {
        const z = bridge.z + 5.18 * (b.through || Math.sign(cos(b.angle)) || 1);
        b.passage = path(h, point(R.channel(Math.sign(bridge.x), z), z));
      }
    }
    const legs = b.goal ? b.path : b.passage;
    const target = legs[0];
    const dx = target ? target.x - h.x : g.move?.x || 0,
      dz = target ? target.z - h.z : g.move?.z || 0;
    const d = hypot(dx, dz);
    const angle = d ? atan2(dx, dz) : b.angle;
    const steer = turn(angle - b.angle);
    const pivot = dt * (4.38 - (1.98 * b.pace) / speed);
    const yaw = clamp(steer, -pivot, pivot);
    h.angle = b.angle = turn(b.angle + yaw);
    b.turn += (yaw / dt - b.turn) * min(1, dt * 10);
    const align = clamp(cos(steer - yaw) * 1.061, 0, 1);
    const stopping = b.goal || (!g.move?.x && !g.move?.z);
    const cruise = target && legs.length === 1 && stopping ? min(speed, sqrt(23.2 * d)) : speed;
    const want = d ? cruise * align : 0;
    b.pace += clamp(want - b.pace, -12.06 * dt, 5.52 * dt);
    const x = h.x,
      z = h.z;
    const step = b.pace * dt;
    if (target) {
      const delta = min(step * align, d);
      if (delta >= d - 1e-7) {
        h.x = target.x;
        h.z = target.z;
        legs.shift();
        if (!legs.length) {
          if (b.goal) {
            b.goal = null;
            b.pace = 0;
          } else if (!g.move?.x && !g.move?.z) b.pace = 0;
        }
      } else if (delta > 0) {
        const a = x + (dx * delta) / d,
          c = z + (dz * delta) / d;
        if (wet(a, c)) {
          h.x = a;
          h.z = c;
        } else {
          const again = path(h, legs[legs.length - 1]);
          if (b.goal) {
            b.path = again;
            if (!again.length) cancel(g);
          } else b.passage = again;
        }
      }
    } else if (step > 0) {
      slide(h, sin(b.angle) * step, cos(b.angle) * step);
    }
    const travel = hypot(h.x - x, h.z - z);
    b.distance += travel;
    const covered = cover(h.x, h.z);
    if (covered && !b.cover) b.through = Math.sign(h.z - z);
    if (!covered) b.through = 0;
    b.cover = covered;
    b.speed += (min(speed, travel / dt) - b.speed) * min(1, dt * 15);
    if (!target && step > 0.025 && travel < step * 0.2) b.pace *= max(0, 1 - 7.6 * dt);
  }
  function step(g, dt) {
    const b = g?.range?.skiff;
    if (!b || !Number.isFinite(dt) || dt <= 0) return false;
    if (g.move?.x || g.move?.z) cancel(g);
    const slice = min(dt, 0.25),
      n = ceil(slice / 0.021);
    for (let i = 0; i < n; i++) row(g, b, slice / n);
    return true;
  }
  return { beam, length, speed, wet, cover, fit, launch, dock, port, path, create, travel, cancel, step };
})();
if (typeof module !== "undefined") module.exports = FrostSkiff;
