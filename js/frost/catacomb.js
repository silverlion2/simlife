"use strict";
// A single continuous walkable district. Cells describe the actual floor,
// not triggers. The player, pursuers, missiles, map and scene query it.
const FrostCatacomb = (() => {
  const N = 69,
    world = 1.52,
    mid = (N - 1) / 2,
    tiles = N * N;
  const directions = [-N, 1, N, -1];
  const dock = 12,
    keep = 1;
  const hash = (x, z) => z * N + x;
  const column = (n) => n % N;
  const row = (n) => Math.floor(n / N);
  const cell = (n) => Math.round(n / world) + mid;
  const axis = (n) => (n - mid) * world;
  const point = (id) => ({ x: axis(column(id)), z: axis(row(id)) });
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function index(x, z) {
    const i = cell(x),
      j = cell(z);
    return i > 0 && i < N - 1 && j > 0 && j < N - 1 ? hash(i, j) : -1;
  }
  function random(seed) {
    let state = seed >>> 0;
    return (n = 1) => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return n === 1 ? state / 4294967296 : Math.floor((state * n) / 4294967296);
    };
  }
  function shuffle(a, r) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = r(i + 1);
      [a[j], a[i]] = [a[i], a[j]];
    }
    return a;
  }
  // Tax street has a broad quayside, the foundry has a horseshoe of
  // furnaces and the chapel is threaded with paired transepts. Keep the
  // vault beyond a single sealed approach to the north.
  const anchors = [
    [8, 8],
    [34, 8],
    [60, 8],
    [8, 25],
    [25, 25],
    [43, 25],
    [60, 25],
    [8, 43],
    [25, 43],
    [43, 43],
    [60, 43],
    [8, 60],
    [34, 60],
    [60, 60],
  ];
  const edges = [
    [0, 3],
    [2, 6],
    [3, 4],
    [4, 5],
    [5, 6],
    [3, 7],
    [4, 8],
    [5, 9],
    [6, 10],
    [7, 8],
    [8, 9],
    [9, 10],
    [7, 11],
    [8, 12],
    [9, 12],
    [10, 13],
    [11, 12],
    [12, 13],
  ];
  const themes = [
    "dock",
    "keep",
    "sluice",
    "prison",
    "trade",
    "font",
    "offering",
    "vault",
    "memoir",
    "sanctum",
    "watch",
  ];
  const tags = ["升降井", "深庭", "引水闸", "囚车", "行商", "泉眼", "誓灯", "税库", "手记", "碑阵", "巡守"];
  const label = (kind) => tags[themes.indexOf(kind)];
  // Counter and lectern footprints leave the approach at (0,0)
  // reachable. The station can be used from the apron or either end.
  // [half width in cells, depth behind the apron, height, contact]
  const fixtures = {
    sluice: [0, 1, 2.624, "bronze"],
    prison: [1, 2, 2.878, "plate"],
    trade: [1, 2, 2.813, "wood"],
    font: [0, 1, 1.534, "stone"],
    offering: [0, 1, 2.036, "bronze"],
    vault: [0, 1, 1.148, "bronze"],
    memoir: [0, 1, 1.368, "wood"],
  };
  function furnishing(s, id) {
    if (s.blocks[id] !== 2) return null;
    const room = s.rooms[s.owners[id]],
      fixed = fixtures[room.kind];
    if (!fixed) return null;
    return { height: fixed[2], material: fixed[3], room: room.id };
  }
  function network(s, rng) {
    const open = [],
      spare = [],
      labels = s.rooms.map((n) => n.id);
    const add = ([a, b]) => {
      s.rooms[a].links.push(b);
      s.rooms[b].links.push(a);
      open.push([a, b]);
    };
    // The only two seals are placed on separate banks. A spanning tree
    // between the other streets must exist without travelling via the keep.
    for (const p of shuffle(edges.slice(), rng)) {
      const [a, b] = p;
      if (labels[a] === labels[b]) {
        spare.push(p);
        continue;
      }
      const old = labels[b];
      for (let i = 0; i < labels.length; i++) if (labels[i] === old) labels[i] = labels[a];
      add(p);
    }
    for (const p of spare.slice(0, 2 + (s.floor === 0 ? 2 : rng(2)))) add(p);
    add([keep, 4 + rng(2)]);
    return open;
  }
  function make(floor, seed) {
    const rng = random((seed + Math.imul(91373, floor)) >>> 0);
    const kinds = shuffle(
      ["prison", "trade", "font", "offering", "offering", "vault", "memoir", "sanctum", "watch", "watch"],
      rng,
    );
    const valves = [shuffle([0, 3, 4, 7], rng)[0], shuffle([2, 5, 6, 10], rng)[0]];
    const rooms = anchors.map(([x, z], id) => {
      const kind = id === dock ? "dock" : id === keep ? "keep" : valves.includes(id) ? "sluice" : kinds.pop();
      const cx = x + rng(3) - 1,
        cz = z + rng(3) - 1;
      const rx = id === keep ? 9 : id === dock ? 7 : 4 + rng(3);
      const rz = id === keep || id === dock ? 6 : 4 + rng(3);
      const form = id === keep ? 2 : id === dock ? 0 : rng(5);
      return {
        id,
        cx,
        cz,
        x: axis(cx),
        z: axis(cz),
        rx,
        rz,
        form,
        kind,
        links: /** @type {number[]} */ ([]),
        fixture: /** @type {{x:number,z:number,base:number}|null} */ (null),
        known: id === dock,
        visited: id === dock,
      };
    });
    const s = {
      seed: seed >>> 0,
      floor,
      rooms,
      opened: false,
      revision: 0,
      tiles: new Uint8Array(tiles),
      owners: new Int8Array(tiles).fill(-1),
      blocks: new Uint8Array(tiles),
      lanes: new Uint8Array(tiles),
      seen: new Uint8Array(tiles),
      visible: new Uint8Array(tiles),
      version: 0,
      chartAt: -1,
      door: /** @type {number[]} */ ([]),
      columns: /** @type {{id:number,kind:number,x:number,z:number}[]} */ ([]),
      bridges: /** @type {any[]} */ ([]),
      flow: /** @type {any} */ (null),
      queue: new Int16Array(tiles),
    };
    const paint = (i, j, type, owner, lane = false) => {
      const id = hash(i, j);
      s.tiles[id] = type;
      s.owners[id] = owner;
      if (lane) s.lanes[id] = 1;
    };
    for (const q of rooms) {
      for (let a = -q.rx; a <= q.rx; a++)
        for (let b = -q.rz; b <= q.rz; b++) {
          const x = Math.abs(a),
            z = Math.abs(b);
          const trim = q.rx + q.rz - x - z;
          if (trim < (q.form === 1 ? 3 : q.form === 2 ? 2 : 1)) continue;
          if (q.form === 3 && x >= q.rx - 1 && z > 2) continue;
          if (q.form === 4 && z === q.rz && x > 2) continue;
          paint(q.cx + a, q.cz + b, idTile(q, a, b), q.id);
        }
    }
    function idTile(q, x, z) {
      if (q.id === keep || Math.max(Math.abs(x), Math.abs(z)) <= 2) return 4;
      if (q.kind === "prison" || q.kind === "vault") return floor === 1 ? 3 : 2;
      return q.form === 2 ? 5 : 1;
    }
    for (const [a, b] of network(s, rng)) {
      const q = rooms[a],
        v = rooms[b],
        vertical = Math.abs(q.cz - v.cz) > 12;
      const sealed = a === keep;
      const wide = !sealed && rng() < 0.22;
      const r = wide ? 2 : 1,
        type = sealed ? 4 : floor === 1 && rng() < 0.67 ? 3 : !floor && rng() < 0.73 ? 2 : 1;
      let x = q.cx,
        z = q.cz;
      const stamp = () => {
        for (let u = -r; u <= r; u++)
          for (let w = -r; w <= r; w++) {
            const id = hash(x + u, z + w);
            if (!s.tiles[id]) paint(x + u, z + w, type, -1, true);
            else s.lanes[id] = 1;
          }
      };
      const walk = (i, j) => {
        stamp();
        while (x !== i || z !== j) {
          if (x !== i) x += Math.sign(i - x);
          else z += Math.sign(j - z);
          stamp();
        }
      };
      const offset = rng(5) - 2;
      if (sealed) {
        const gx = x + (b === 4 ? -1 : 1) * (4 + rng(3));
        walk(gx, z);
        walk(gx, v.cz);
        walk(v.cx, v.cz);
        for (let j = -1; j <= 1; j++) {
          const id = hash(gx + j, 16);
          s.door.push(id);
          s.blocks[id] = 3;
        }
        s.bridges.push({ a, b, ...point(s.door[1]), vertical: true, type, r });
        continue;
      }
      const dz = vertical ? v.cz - z : v.cx - x;
      const side = Math.round((vertical ? x : z) + offset);
      const cross = (vertical ? z : x) + Math.round(dz * 0.48) + rng(3) - 1;
      const portal = vertical ? [side, cross] : [cross, side];
      if (vertical) {
        walk(side, z);
        walk(side, cross);
        walk(v.cx, cross);
        walk(v.cx, v.cz);
      } else {
        walk(x, side);
        walk(cross, side);
        // For long galleries, avoid a narrow horizontal corridor
        // blocked by the jutting corners of both adjacent courts.
        walk(cross, v.cz);
        walk(v.cx, v.cz);
      }
      s.bridges.push({ a, b, x: axis(portal[0]), z: axis(portal[1]), vertical, type, r });
    }
    // Columns, stacks of cargo and piles of masonry use the same filled
    // cells on the map, in the world, and for pursuit and player routing.
    for (const room of rooms) {
      const { cx, cz, rx, rz, id, form } = room;
      const pad = id === keep ? 4 : 3;
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const i = cx + Math.max(pad, rx - 2) * dx,
            j = cz + Math.max(pad, rz - 2) * dz;
          const key = hash(i, j);
          if (!s.tiles[key] || s.lanes[key] || s.blocks[key] || (!form && rng() < 0.32)) continue;
          const kind = id === keep || form === 2 ? 1 : 1 + rng(3);
          s.columns.push({ id: key, kind, ...point(key) });
          s.blocks[key] = 1;
        }
    }
    for (const q of rooms) {
      const fixed = fixtures[q.kind];
      if (!fixed) continue;
      const [w, offset] = fixed;
      const base = hash(q.cx, q.cz - offset);
      for (let j = -w; j <= w; j++) s.blocks[base + j] = 2;
      q.fixture = { ...point(base), base };
    }
    // A dockside practice load uses one existing corner, preserving the
    // procedural routes, number of obstructions and random sequence.
    const sample = s.columns.find((c) => s.owners[c.id] === dock && s.blocks[c.id] === 1);
    if (sample && !s.columns.some((c) => s.owners[c.id] === dock && c.kind === 2)) sample.kind = 2;
    if (!sample) {
      const r = rooms[dock];
      const id = hash(r.cx - 4, r.cz + 3);
      if (free(s, id) && !s.lanes[id] && s.owners[id] === dock) {
        s.columns.push({ id, kind: 2, ...point(id) });
        s.blocks[id] = 1;
      }
    }
    reveal(s, rooms[dock]);
    return s;
  }
  function unlock(s) {
    if (s.opened) return false;
    s.opened = true;
    for (const d of s.door) s.blocks[d] = 0;
    invalidate(s);
    return true;
  }
  function invalidate(s) {
    s.revision++;
    s.version++;
    s.chartAt = -1;
    s.flow = null;
  }
  const free = (s, n) => !!s.tiles[n] && !s.blocks[n];
  function inside(s, x, z, pad = 0.216) {
    const id = index(x, z);
    if (!free(s, id)) return false;
    if (pad <= 0) return true;
    const u = x - axis(column(id)),
      v = z - axis(row(id));
    const xi = Math.abs(u) > world * 0.5 - pad ? Math.sign(u) : 0;
    const zi = Math.abs(v) > world * 0.5 - pad ? Math.sign(v) * N : 0;
    return (!xi || free(s, id + xi)) && (!zi || free(s, id + zi)) && (!xi || !zi || free(s, id + xi + zi));
  }
  function line(s, a, b, pad = 0.199) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.118);
    if (steps > (2 * N * world) / 0.118 || !Number.isFinite(steps)) return false;
    for (let i = 1; i < steps; i++)
      if (!inside(s, a.x + (dx * i) / steps, a.z + (dz * i) / steps, pad)) return false;
    return inside(s, b.x, b.z, pad);
  }
  // Intersect a moving disc with the rounded outline of each solid
  // cell. A short charge must be able to hit the side of a pillar even
  // when its centre line is clear. Normals point into the obstruction.
  function sweep(s, p, yaw, length, radius) {
    const vx = Math.sin(yaw),
      vz = Math.cos(yaw),
      h = world * 0.5;
    const endX = p.x + vx * length,
      endZ = p.z + vz * length;
    const left = Math.max(0, cell(Math.min(p.x, endX) - radius)),
      right = Math.min(N - 1, cell(Math.max(p.x, endX) + radius));
    const top = Math.max(0, cell(Math.min(p.z, endZ) - radius)),
      bottom = Math.min(N - 1, cell(Math.max(p.z, endZ) + radius));
    let limit = length + 1e-6;
    let hit = /** @type {{id:number,distance:number,nx:number,nz:number,x:number,z:number}|null} */ (null);
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const id = hash(i, j);
        if (free(s, id)) continue;
        const x = axis(i),
          z = axis(j),
          dx = x - p.x,
          dz = z - p.z;
        const test = (t, nx, nz) => {
          if (t < 0 || t >= limit || nx * vx + nz * vz <= 1e-6) return;
          limit = t;
          hit = {
            id,
            distance: t,
            nx,
            nz,
            x: clamp(p.x + vx * t + nx * radius, x - h, x + h),
            z: clamp(p.z + vz * t + nz * radius, z - h, z + h),
          };
        };
        // A body may already be brushing the wall in a narrow corridor.
        // Allow tangential or outward motion from that pose.
        const ox = dx - clamp(dx, -h, h),
          oz = dz - clamp(dz, -h, h);
        const overlap = Math.hypot(ox, oz);
        if (overlap <= radius + 1e-7) {
          if (overlap > 1e-8) test(0, ox / overlap, oz / overlap);
          continue;
        }
        if (Math.abs(vx) > 1e-8) {
          const sign = Math.sign(vx);
          const t = (dx - sign * (h + radius)) / vx;
          if (Math.abs(dz - vz * t) <= h) test(t, sign, 0);
        }
        if (Math.abs(vz) > 1e-8) {
          const sign = Math.sign(vz);
          const t = (dz - sign * (h + radius)) / vz;
          if (Math.abs(dx - vx * t) <= h) test(t, 0, sign);
        }
        for (const a of [-h, h])
          for (const b of [-h, h]) {
            const cx = dx + a,
              cz = dz + b;
            const u = cx * vx + cz * vz,
              v = cx * vz - cz * vx;
            if (u <= 0 || Math.abs(v) > radius) continue;
            const t = u - Math.sqrt(Math.max(0, radius * radius - v * v));
            const nx = (cx - vx * t) / radius,
              nz = (cz - vz * t) / radius;
            if (a * nx <= 0 && b * nz <= 0) test(t, nx, nz);
          }
      }
    return hit;
  }
  function move(s, obj, x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const n = clamp(Math.ceil(Math.max(Math.abs(x), Math.abs(z)) / 0.357), 1, 512);
    if (Math.abs(x) > 110 || Math.abs(z) > 110) return;
    for (let i = 1; i <= n; i++) {
      if (inside(s, obj.x + x / n, obj.z + z / n)) {
        obj.x += x / n;
        obj.z += z / n;
      } else if (inside(s, obj.x + x / n, obj.z)) obj.x += x / n;
      else if (inside(s, obj.x, obj.z + z / n)) obj.z += z / n;
    }
  }
  // A breadth-first field from the hero is shared by every pursuer.
  // It changes only when the hero crosses a tile or the sluice is opened.
  function field(s, source) {
    const start = index(source.x, source.z);
    if (s.flow?.start === start) return s.flow;
    const queue = s.queue;
    const d = s.flow?.d || new Int16Array(tiles);
    d.fill(-1);
    queue[0] = start;
    d[start] = 0;
    let k = 1;
    for (let j = 0; j < k; j++) {
      const cur = queue[j];
      for (const inc of directions) {
        const n = cur + inc;
        if (d[n] !== -1 || !free(s, n)) continue;
        d[n] = d[cur] + 1;
        queue[k++] = n;
      }
    }
    return (s.flow = { start, d });
  }
  const back = (d, id) => {
    for (const inc of directions) if (d[id + inc] === d[id] - 1) return id + inc;
    return -1;
  };
  function steer(s, from, to) {
    if (line(s, from, to, 0.284)) return to;
    const { d } = field(s, to);
    let n = index(from.x, from.z);
    if (!(d[n] > 0)) return null;
    let best = point(n);
    for (let i = 0; i < 7 && d[n] > 0; i++) {
      n = back(d, n);
      if (n < 0) break;
      const p = point(n);
      if (!line(s, from, p, 0.292)) break;
      best = p;
    }
    return best;
  }
  function nearest(s, to, max = 4) {
    if (inside(s, to.x, to.z)) return { x: to.x, z: to.z };
    let best = /** @type {{x:number,z:number}|null} */ (null),
      half = max * world;
    for (let y = -max; y <= max; y++)
      for (let x = -max; x <= max; x++) {
        const id = index(to.x + x * world, to.z + y * world);
        if (!free(s, id)) continue;
        const p = point(id),
          d = distance(p, to);
        if (d < half) {
          best = p;
          half = d;
        }
      }
    return best;
  }
  function path(s, from, to) {
    if (!inside(s, from.x, from.z)) return [];
    const last = nearest(s, to);
    if (!last) return [];
    if (line(s, from, last, 0.273)) return [last];
    const { d, start } = field(s, from);
    let id = index(last.x, last.z);
    if (!(d[id] >= 0)) return [];
    const raw = [last, point(id)];
    while (id !== start) {
      id = back(d, id);
      if (id < 0) return [];
      raw.push(point(id));
    }
    const targets = [];
    let q = from;
    for (let i = raw.length - 1; i >= 0; ) {
      let j = i;
      while (j > 0 && line(s, q, raw[j - 1], 0.301)) j--;
      q = raw[j];
      i = j - 1;
      if (!targets.length || distance(q, targets[targets.length - 1]) > 0.066) targets.push(q);
    }
    return targets;
  }
  function visit(s, room) {
    if (room.visited) return false;
    room.known = room.visited = true;
    s.version++;
    return true;
  }
  function reveal(s, eye) {
    const id = index(eye.x, eye.z);
    if (!free(s, id) || id === s.chartAt) return false;
    s.chartAt = id;
    const { visible, seen } = s;
    visible.fill(0);
    const p = point(id),
      x = column(id),
      z = row(id);
    let changed = false;
    for (let j = Math.max(1, z - 10); j <= Math.min(N - 2, z + 10); j++)
      for (let i = Math.max(1, x - 10); i <= Math.min(N - 2, x + 10); i++) {
        if ((x - i) ** 2 + (z - j) ** 2 > 102) continue;
        const n = hash(i, j);
        if (!s.tiles[n]) continue;
        const b = point(n);
        if (s.blocks[n]) {
          const k = 0.89 / Math.max(1, distance(p, b));
          b.x += (p.x - b.x) * k;
          b.z += (p.z - b.z) * k;
        }
        if (!line(s, p, b, 0)) continue;
        visible[n] = 1;
        if (!seen[n]) {
          seen[n] = 1;
          changed = true;
        }
      }
    for (const q of s.rooms) {
      const key = hash(q.cx, q.cz);
      if (!q.known && seen[key]) {
        q.known = true;
        changed = true;
      }
      if (q.known && s.owners[id] === q.id) visit(s, q);
    }
    if (changed) s.version++;
    return changed;
  }
  return {
    N,
    mid,
    world,
    tiles,
    directions,
    furnishing,
    dock,
    keep,
    axis,
    cell,
    point,
    hash,
    index,
    row,
    column,
    random,
    shuffle,
    make,
    free,
    unlock,
    invalidate,
    inside,
    nearest,
    line,
    sweep,
    move,
    field,
    path,
    steer,
    visit,
    reveal,
    distance,
    label,
  };
})();
if (typeof module !== "undefined") module.exports = FrostCatacomb;
