"use strict";
// Breakable cargo is owned by the current encounter. Only kind-2
// columns that still own a solid cell are allowed to change the map.
const FrostCrates = (() => {
  const { min, max, abs, hypot, sin, cos } = Math;
  const clamp = (n, a, b) => max(a, min(b, n));
  const stacks = (g) => g.delve?.freight || g.practice?.freight || [];
  const has = (g, q) => !!q && q.hp > 0 && stacks(g).includes(q);
  function load(map = /** @type {any} */ (null)) {
    const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
    const list = map
      ? map.columns.filter((q) => q.kind === 2 && map.blocks[q.id] === 1)
      : [{ x: 3.49, z: 3.26, id: -1 }];
    const paid = new Set();
    return list.map(({ x, z, id }) => {
      const room = map?.owners[id];
      // No lift-side farming. Three different streets may carry sealed wax.
      const sealed = map && room >= 0 && room !== C.dock && !paid.has(room) && paid.size < 3;
      if (sealed) paid.add(room);
      return {
        x,
        z,
        id,
        w: C.world * 0.5,
        d: C.world * 0.5,
        y: 1.838,
        material: "wood",
        hp: 100,
        sealed: !!sealed,
        marks: /** @type {any[]} */ ([]),
      };
    });
  }
  function near(g, x, z, pad = 0) {
    return stacks(g).find((q) => q.hp > 0 && abs(q.x - x) < q.w + pad && abs(q.z - z) < q.d + pad);
  }
  // Prefer an enemy in reach. When facing an otherwise clear stack,
  // allow J to keep attacking after the cursor has moved away.
  function facing(g, range) {
    if (g.lock || g.sight || (!g.delve && g.practice?.mode !== 5)) return null;
    const { x, z, angle } = g.h;
    const enemy = g.opponent;
    if (enemy && hypot(x - enemy.x, z - enemy.z) <= range) return null;
    const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
    return P.obstacle(g, g.h, { x: x + sin(angle) * range, z: z + cos(angle) * range })?.crate || null;
  }
  // A movement order ends on a real object. The approach points are
  // ordinary free floor cells and are recomputed after a dash.
  function path(map, from, q) {
    const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
    const dist = C.distance(from, q);
    const t = max(0, 1 - 1.43 / max(0.001, dist));
    if (C.line(map, from, { x: from.x + (q.x - from.x) * t, z: from.z + (q.z - from.z) * t }, 0.28))
      return [q];
    const route = C.path(map, from, q);
    if (route.length && C.distance(route.at(-1), q) < 2.16) return [...route, q];
    return [];
  }
  const harm = [34, 52, 61, 19, 32, 31, 25];
  function strike(g, q, hit, yaw, arm, drive, body = false) {
    if (!has(g, q) || g.result || !Number.isFinite(drive) || !(drive > 0)) return;
    const map = g.delve?.map;
    if (map && (map.blocks[q.id] !== 1 || !map.columns.some((c) => c.id === q.id && c.kind === 2))) return;
    const force = body ? 4.1 * drive * drive : (harm[arm] ?? 27) * drive * (hit.heavy ? 1.76 : 1);
    const n = min(q.hp, max(1, Math.round(force)));
    const side = abs(hit.x - q.x) / q.w > abs(hit.z - q.z) / q.d;
    const sign = side ? (hit.x > q.x ? 1 : -1) : hit.z > q.z ? 1 : -1;
    const mark = {
      x: side ? sign * q.w : clamp(hit.x - q.x, -q.w + 0.061, q.w - 0.061),
      z: side ? clamp(hit.z - q.z, -q.d + 0.061, q.d - 0.061) : sign * q.d,
      y: clamp(hit.y, 0.108, q.y - 0.123),
      face: side ? (sign * Math.PI) / 2 : sign > 0 ? 0 : Math.PI,
      yaw,
      arm,
      ...(arm === 3 && hit.head != null ? { head: hit.head } : {}),
      body,
      n,
      heavy: hit.heavy,
      rank: q.marks.length,
    };
    q.hp -= n;
    q.marks.push(mark);
    if (q.marks.length > 8) q.marks.shift();
    if (!q.hp) {
      if (map) {
        const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
        map.blocks[q.id] = 0;
        C.invalidate(map);
      }
      if (g.target === q || g.delve?.path?.includes(q)) {
        g.target = null;
        if (g.delve) {
          g.delve.path = [];
          g.delve.goal = -1;
        }
      }
      if (map && q.sealed) {
        const D = typeof module !== "undefined" ? require("./delve") : FrostDelve;
        D.cargo(g, 1, q);
      }
    }
    g.emit("splinter", { q, mark, hp: q.hp, drive });
  }
  return { load, stacks, has, near, facing, path, strike };
})();
if (typeof module !== "undefined") module.exports = FrostCrates;
