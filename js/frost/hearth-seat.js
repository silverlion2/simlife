"use strict";
// Seating belongs to one visit. A drawing retains its original furniture
// and colours, even if the household cannot sit in this arrangement.
const FrostHearthSeat = (() => {
  const L = typeof module !== "undefined" ? require("./lodge") : FrostLodge;
  const dx = [0, 1, 0, -1], dz = [1, 0, -1, 0];
  const next = (at, r) => L.grid(at % L.width + dx[r], Math.floor(at / L.width) + dz[r]);
  const door = L.center({ at: L.entrance });

  // A valid drawing may include sealed alcoves. The host's feet and the
  // conversation camera need the same aisle as a visitor entering the room.
  function reach(plan) {
    const occupied = L.occupants(plan);
    const reached = new Uint8Array(L.size);
    const queue = [L.entrance];
    reached[L.entrance] = 1;
    for (let i = 0; i < queue.length; i++) {
      for (let r = 0; r < 4; r++) {
        const at = next(queue[i], r);
        if (at < 0 || reached[at] || occupied[at] >= 0) continue;
        const q = L.center({ at });
        if (!L.walkable(plan, q.x, q.z)) continue;
        reached[at] = 1;
        queue.push(at);
      }
    }
    return reached;
  }

  function choose(plan) {
    if (L.check(plan)) return null;
    const open = reach(plan);
    let best = null, rating = -Infinity;
    for (const item of plan.items) {
      const { k: kind, at, c: dye } = item;
      if (kind !== 1 && kind !== 2 && kind !== 14) continue;
      const middle = L.center(item);
      for (const cell of L.area(item)) {
        // Measured from the bench centre in Art.furnishings. The two
        // cushions are closer together than the centres of their squares.
        const offset = kind === 14 ? (cell === at ? -.344 : .344) : 0;
        const x = middle.x + (item.r % 2 ? 0 : offset);
        const z = middle.z + (item.r % 2 ? offset : 0);
        for (let r = 0; r < 4; r++) {
          if (kind === 1 && r !== item.r) continue;
          if (kind === 14 && r % 2 !== item.r % 2) continue;
          const front = next(cell, r);
          if (!open[front] || L.reserved(front)) continue;
          // The guest's shoulders fit the seat. Below the knees the
          // silhouette narrows to ±.29, fitting this one square even on a
          // bench. Reserve both camera shoulders for a close conversation.
          const u = x + .94 * dx[r], v = z + .94 * dz[r];
          if (!L.walkable(plan, u + .12 * dz[r], v - .12 * dx[r]) ||
              !L.walkable(plan, u - .12 * dz[r], v + .12 * dx[r])) continue;

          // Prefer the high back, then a clear aisle facing the door.
          // Give the individual stool a small advantage over taking the
          // shared bench. Break ties in floor order, independent of saves.
          const facing = ((door.x - x) * dx[r] + (door.z - z) * dz[r]) / Math.hypot(door.x - x, door.z - z);
          const score = (kind === 1 ? 6 : kind === 2 ? .35 : 0) + facing
            + (r === item.r ? .08 : 0)
            + (open[next(front, r)] ? 1 : 0)
            + (open[next(front, (r + 1) % 4)] ? .25 : 0)
            + (open[next(front, (r + 3) % 4)] ? .25 : 0);
          if (!best || score > rating || (score === rating && cell < best.cell)) {
            best = { x, z, r, kind, at, cell, front, dye };
            rating = score;
          }
        }
      }
    }
    return best;
  }

  function walkable(plan, seat, x, z) {
    if (!L.walkable(plan, x, z)) return false;
    if (!seat) return true;
    const u = x - seat.x, v = z - seat.z, r = seat.r;
    const fore = u * dx[r] + v * dz[r];
    const side = u * dz[r] - v * dx[r];
    // The seat already protects the upper body with .15 m of clearance.
    // Only boots reach .82 m. Stop 7 cm before them, keeping the .90 m
    // centre lines and every original connection between squares open.
    return fore <= 0 || fore >= .89 || Math.abs(side) >= .44;
  }
  function walk(plan, seat, feet, x, z) {
    if (!seat) return L.walk(plan, feet, x, z);
    // Keep the same subdivision and sliding order as FrostLodge.walk.
    const n = Math.ceil(Math.hypot(x, z) / .076);
    if (!Number.isFinite(n) || n > 128) return;
    for (let i = 0; i < n; i++) {
      if (walkable(plan, seat, feet.x + x / n, feet.z)) feet.x += x / n;
      if (walkable(plan, seat, feet.x, feet.z + z / n)) feet.z += z / n;
    }
  }
  return { choose, walkable, walk };
})();
if (typeof module !== "undefined") module.exports = FrostHearthSeat;
