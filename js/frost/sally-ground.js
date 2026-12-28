"use strict";
// One temporary copy of the built parcels. A row of houses can be
// outflanked, but the second cell of a kiln never counts as a second kiln.
const FrostSallyGround = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const Cover = typeof module !== "undefined" ? require("./sally-cover") : FrostSallyCover;
  const { min, max, abs, hypot } = Math;
  const { ground, around, options, xy, index, size, point, gate, cell } = B;
  const fort = B.curtain;
  const foot = 0.1;
  const home = point(gate);
  const shore = [index(0, 6), index(8, 12), index(16, 6)];
  const names = ["西滩", "南岬", "东滩"];
  const lane = (i) => fort.lane(xy(i)[0]);
  const tags = { 16: "城墙", 17: "城门", 18: "烽塔" };
  const name = (t) => (!t ? "空地" : t.k === -1 ? "桥头" : tags[t.k] || B.types[t.k]?.name || "街区");
  const length = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const born = (k, l, area) =>
    k === -1
      ? 240
      : k === 16
        ? 148
        : k === 17
          ? 189
          : k === 18
            ? 111
            : k === 10
              ? 29
              : 48 + 16 * l + 17 * (area - 1);
  function post(t, cells) {
    if (!fort.fort(t)) return null;
    const p = point(t.at);
    const adjacent = options[t.at];
    const seek =
      t.k === 17
        ? adjacent.find((j) => fort.road(cells[j]))
        : (adjacent.find((j) => cells[j]?.k === 16) ??
          adjacent.find((j) => cells[j]?.k === 17) ??
          adjacent.find((j) => !cells[j]));
    const q = seek != null ? point(seek) : { x: p.x, z: p.z - cell };
    const dx = (q.x - p.x) / cell,
      dz = (q.z - p.z) / cell;
    const dist = t.k === 16 ? 0 : t.k === 17 ? 1.96 : 1.88;
    return {
      link: seek ?? -1,
      x: p.x + dist * dx,
      z: p.z + dist * dz,
      dx,
      dz,
      y: t.k === 16 ? 2.578 : t.k === 17 ? 4.034 : 5.46,
    };
  }
  function map(s) {
    // Furniture is put away for the siege. A courtyard has neither
    // structural HP nor a street's movement bonus on this temporary map.
    const tiles = (s.civic.south || B.initial()).tiles.filter((t) => t.k !== 21).map((t) => ({ ...t }));
    const cells = B.ownerMap(tiles);
    if (!cells) throw Error("南堤图纸无效");
    const by = new Map(),
      sites = [],
      lots = Array(size).fill(null);
    for (const t of tiles) {
      if (!t.k && t.at !== gate) continue;
      const k = t.at === gate ? -1 : t.k,
        list = B.footprint(t.at, t.k, t.r);
      const hp = born(k, t.l, list.length);
      const a = point(t.at),
        b = point(list.at(-1));
      const p = {
        at: t.at,
        tile: t,
        k,
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        y: foot,
        hp,
        max: hp,
        list,
        post: post(t, cells),
        hit: 0,
        mend: 0,
        down: 0,
        closed: t.k === 17,
        supplied: false,
        last: 0,
        active: false,
        clock: 0,
        damage: 0,
        restored: 0,
        fallen: 0,
        side: "place",
      };
      sites.push(p);
      by.set(t.at, p);
      for (const at of list) lots[at] = p;
    }
    return { by, sites, tiles, cells, lots, core: by.get(gate), fields: new Map(), revision: 0 };
  }
  const site = (r, i) => (r.lots[i]?.hp > 0 ? r.lots[i] : null);
  const street = (r, i) => (!r.cells[i]?.k && !!r.cells[i]) || site(r, i)?.k === 17;
  const toll = (r, i) => (street(r, i) ? (r.cells[i].l > 1 ? 0.695 : 0.85) : 1);
  const blocked = (r, i) => {
    const p = site(r, i);
    return p && p.at !== gate && !(p.k === 17 && !p.closed) ? p : null;
  };
  function connect(r) {
    const alive = r.tiles.filter((t) => !t.k || r.by.get(t.at).hp > 0);
    const net = B.network(alive);
    let n = 0;
    for (const p of r.sites) {
      p.supplied = !!(p.hp && p.post && net.fort && net.fort.source[p.at] >= 0);
      p.active = p.supplied && p.k === 18;
      if (p.active) n++;
    }
    r.cover = Cover.solids(r.sites, net.fort?.joins);
    for (const gun of r.guns || []) {
      const site = net.by.get(gun.at);
      gun.online = !!(gun.team && site?.linked);
    }
    r.towers = n;
    r.revision++;
    r.fields.clear();
  }
  // A lane field is shared by all enemies with the same breaking power.
  // The reverse edge pays for entering its destination. Entering a second
  // footprint of the same building is free of further breach charges.
  function field(r, kind) {
    if (r.fields.has(kind)) return r.fields.get(kind);
    const dist = new Float64Array(size).fill(Infinity);
    const step = new Int16Array(size).fill(-1),
      closed = new Uint8Array(size);
    const speed = [3.32, 2.61, 2.08][kind],
      attack = [13, 10, 41][kind];
    dist[gate] = 0;
    for (let n = 0; n < ground.length; n++) {
      let at = -1,
        price = Infinity;
      for (const i of ground)
        if (!closed[i] && dist[i] < price) {
          at = i;
          price = dist[i];
        }
      if (at < 0) break;
      closed[at] = 1;
      const p = blocked(r, at),
        walk = (cell * toll(r, at)) / speed;
      for (const next of options[at]) {
        if (closed[next]) continue;
        const hurt = p && p !== r.lots[next] ? p.hp / attack + 0.29 : 0;
        const value = price + walk + hurt;
        if (value >= dist[next] - 1e-8) continue;
        step[next] = at;
        dist[next] = value;
      }
    }
    const value = { dist, step };
    r.fields.set(kind, value);
    return value;
  }
  function trail(r, start, kind = 0) {
    if (!B.land(start)) return [];
    const { step } = field(r, kind),
      line = [start];
    for (let i = start; i !== gate && step[i] >= 0 && line.length <= size; ) {
      i = step[i];
      line.push(i);
    }
    return line;
  }
  const busy = (r, u, i) => r.guards.some((p) => p !== u && p.hp > 0 && p.goal === i);
  const walkable = (r, i) => {
    const t = site(r, i);
    return !t || t.k === 17 || t.k === -1;
  };
  const guardOnly = (r, i) => !!site(r, i)?.post && site(r, i).supplied;
  const stand = (r, u, i, above = true) => {
    const p = site(r, i);
    return p?.post && !u.role && p.supplied && above ? p.post : { ...point(i), y: foot };
  };
  const eligible = (r, u, i) => walkable(r, i) || (!u.role && guardOnly(r, i));
  function choices(r, u, at) {
    if (!B.land(at)) return [];
    const p = site(r, at);
    if (!p || p.k === 17 || p.k === -1) return [at];
    if (p.post && !u.role && p.supplied) return [p.at];
    return [...new Set(p.list.flatMap((i) => options[i]))]
      .filter((i) => walkable(r, i))
      .sort((a, b) => length(point(a), u) - length(point(b), u));
  }
  // Streets and fighting platforms use separate graph nodes. A
  // boltman can pass under a gate or climb its street-side ladder.
  const level = (r, u, i) => (guardOnly(r, i) && !u.role ? i + size : i);
  function steps(r, u, node) {
    const i = node % size,
      high = node >= size,
      here = site(r, i),
      found = [];
    for (const j of options[i]) {
      const there = site(r, j);
      if (!high && walkable(r, j)) found.push(j);
      if (u.role !== 0) continue;
      // A defender enters the tall posts by the outside ladder only.
      if (high && here?.k !== 16) {
        if (here?.post?.link !== j) continue;
        if (there?.k === 16 && guardOnly(r, j)) found.push(j + size);
        else if (walkable(r, j)) found.push(j);
        continue;
      }
      if (high && (!there || there.k === -1)) found.push(j);
      if (!guardOnly(r, j)) continue;
      if (there.k === 16) {
        if (high || here?.k !== 17) found.push(j + size);
      } else if (there.post.link === i) found.push(j + size);
    }
    return found;
  }
  function path(r, u, at) {
    const targets = choices(r, u, at)
      .filter((i) => !busy(r, u, i))
      .map((i) => level(r, u, i));
    if (!targets.length) return null;
    // A mid-ladder change of mind finishes the current stride first.
    const from = u.leg ? u.leg.node : u.at + (u.y > 1 ? size : 0);
    const dist = new Float64Array(2 * size).fill(Infinity);
    const open = new Set([from]),
      prev = new Int16Array(size * 2).fill(-1);
    dist[from] = 0;
    while (open.size) {
      let i = -1,
        best = Infinity;
      for (const j of open)
        if (dist[j] < best) {
          i = j;
          best = dist[j];
        }
      open.delete(i);
      if (targets.includes(i)) {
        const route = [];
        for (let n = i; n !== from; n = prev[n]) route.push(n);
        if (u.leg) route.push(from);
        route.reverse();
        return {
          route: route.map((n) => n % size),
          upper: route.map((n) => n >= size),
          goal: i % size,
          focus: at,
        };
      }
      for (const n of steps(r, u, i)) {
        const j = n % size;
        const cost = best + toll(r, j) + (i >= size !== n >= size ? 1.14 : 0) + (busy(r, u, j) ? 0.6 : 0);
        if (dist[n] <= cost + 1e-9) continue;
        dist[n] = cost;
        prev[n] = i;
        open.add(n);
      }
    }
    return null;
  }
  function face(r, u) {
    const p = r.by.get(u.at);
    if (u.y > 1 && p?.post && p.k !== 16) u.yaw = Math.atan2(p.post.dx, p.post.dz);
  }
  function station(r, u, at) {
    const p = stand(r, u, at);
    Object.assign(u, {
      x: p.x,
      y: p.y,
      z: p.z,
      at,
      post: p.y > 1 ? at : -1,
      climb: 0,
      goal: at,
      next: -1,
      speed: 0,
      vx: 0,
      vz: 0,
      action: null,
      path: [],
      upper: [],
      leg: null,
      target: -1,
      focus: -1,
    });
    face(r, u);
  }
  function place(r, u) {
    const preferred = 8 + [-3, 0, 3][u.lane] + u.d;
    const score = (i) => {
      const p = site(r, i),
        [x, y] = xy(i);
      let value = abs(x - preferred) + abs(y - (u.role === 2 ? 3 : 1)) * 0.88;
      if (p?.post && u.role === 0) value -= p.k === 18 ? 12 : p.k === 16 ? 7 : 3;
      return value;
    };
    const candidates = ground.filter(
      (i) => !busy(r, u, i) && eligible(r, u, i) && (!site(r, i) || (!u.role && guardOnly(r, i)))
    );
    if (!candidates.length) candidates.push(...ground.filter((i) => !busy(r, u, i) && walkable(r, i)));
    const at = candidates.sort((a, b) => score(a) - score(b))[0] ?? gate;
    station(r, u, at);
  }
  function edge(r, i) {
    const [x, y] = xy(i);
    const outward = x === 0 ? -1 : x === 16 ? 1 : 0;
    return { ...point(i), x: point(i).x + outward * cell, z: point(i).z + (outward ? 0 : cell) };
  }
  // An optional first-day street feeds one South Quay household and
  // furnishes the tax, bread and fire cover for the first two wages.
  // Existing compatible placements keep their color, grade and workers.
  function quarterPlan(s) {
    const tiles = (s.civic.south || B.initial()).tiles;
    const cells = B.ownerMap(tiles);
    if (!cells) return [];
    const ops = [];
    for (const [x, y, k] of [
      [8, 1, 0],
      [8, 1, 17],
      [7, 1, 16],
      [6, 1, 18],
      [9, 1, 1],
      [9, 0, 3],
      [8, 2, 0],
      [7, 2, 2],
      [9, 2, 7],
      [8, 3, 0],
      [6, 3, 4],
      [9, 3, 5],
    ]) {
      const at = index(x, y),
        t = cells[at];
      if (t?.at === at && (t.k === k || (!k && t.k === 17))) continue;
      if (t && !(k === 17 && !t.k)) return [];
      ops.push(B.place(at, k));
    }
    if (!ops.length) return [];
    const q = B.quote(s, ops);
    if (q.error || !q.changed) return [];
    return ops;
  }
  // Propose the shortest empty spur to a 2x2 yard. Prefer coverage of
  // all three approaches and keep the bridge outside the engine's dead
  // zone. Every operation is editable and goes through a normal quote.
  function yardPlan(s) {
    if (s.buildings[0].level < B.types[19].hall) return [];
    const net = B.network((s.civic.south || B.initial()).tiles);
    const lower = shore.map(point);
    let best = [],
      price = Infinity;
    for (const at of ground) {
      const taken = B.footprint(at, 19, 0);
      if (!taken || taken.length !== 4 || taken.some((i) => i < 0 || net.cells[i])) continue;
      const seen = new Set(taken),
        queue = taken.map((i) => [i]);
      let road = /** @type {number[]|null} */ (null);
      for (let i = 0; i < queue.length && !road; i++) {
        const path = queue[i];
        for (const j of options[path[path.length - 1]]) {
          if (seen.has(j)) continue;
          seen.add(j);
          if (net.bridge.cost[j] < 32767) {
            road = [...path, j];
            break;
          }
          if (!net.cells[j]) queue.push([...path, j]);
        }
      }
      if (!road) continue;
      const a = point(at),
        p = { x: a.x + cell * 0.5, z: a.z + cell * 0.5 };
      const worst = Math.max(...lower.map((q) => length(p, q)));
      const score =
        (road.length - 2) * 3.5 +
        max(0, worst - 37) * 1.8 +
        max(0, 11 - length(p, home)) * 1.65 +
        worst * 0.14 +
        length(p, home) * 0.12;
      if (score >= price) continue;
      const face = road[1] - road[0];
      const r = face === B.width ? 0 : face === 1 ? 1 : face === -1 ? 3 : 2;
      const ops = road
        .slice(1, -1)
        .reverse()
        .map((i) => B.place(i));
      ops.push(B.place(at, 19, r));
      const q = B.quote(s, ops);
      if (q.error || !q.changed || !B.network(q.tiles).by.get(at)?.linked) continue;
      best = ops;
      price = score;
    }
    return best;
  }
  function gatePlan(s) {
    const tiles = (s.civic.south || B.initial()).tiles,
      net = B.network(tiles),
      cells = net.cells;
    const chart = net.fort;
    if (chart?.parts.some((t) => t.k === 16 && chart.source[t.at] >= 0) && chart.lanes.some((a) => a.power))
      return [];
    // Search outwards from the bridge along existing streets and empty
    // squares. Never erase a building to make room for the new gate.
    const queue = [gate],
      roads = new Map([[gate, /** @type {ReturnType<typeof B.place>[]} */ ([])]]);
    let best = [],
      price = Infinity;
    for (const i of queue) {
      const road = roads.get(i) || [];
      for (const j of options[i])
        if (!roads.has(j) && (!cells[j] || fort.road(cells[j]))) {
          const path = cells[j] ? road : road.concat(B.place(j));
          if (path.length > 8) continue;
          roads.set(j, path);
          queue.push(j);
        }
      if (i === gate) continue;
      for (const j of options[i]) {
        if (j === gate || (cells[j] && cells[j].k !== 16)) continue;
        for (const a of options[j]) {
          if (a === i || a === gate || (cells[a] && cells[a].k !== 18)) continue;
          const ops = road.slice();
          if (cells[i]?.k !== 17) ops.push(B.place(i, 17));
          if (!cells[j]) ops.push(B.place(j, 16));
          if (!cells[a]) ops.push(B.place(a, 18));
          const [x, y] = xy(i),
            [wx, wy] = xy(j),
            [tx, ty] = xy(a);
          const cost =
            ops.reduce((sum, o) => sum + B.types[o.k].cost[0], 0) +
            Math.abs(x - 8) * 0.23 +
            y * 0.14 +
            (wy !== y ? 0.42 : 0) +
            (ty !== wy ? 0.45 : 0) +
            (tx > wx ? 0.01 : 0);
          if (
            !ops.length ||
            cost >= price ||
            ops.some((o, p) => ops.slice(0, p).some((q) => q.at === o.at && o.k !== 17))
          )
            continue;
          const q = B.quote(s, ops);
          if (q.error || !q.changed) continue;
          const supply = B.network(q.tiles).fort;
          if (!supply || supply.source[j] < 0 || supply.source[a] < 0) continue;
          best = ops;
          price = cost;
        }
      }
    }
    return best;
  }
  return {
    name,
    home,
    names,
    foot,
    shore,
    lane,
    length,
    edge,
    map,
    site,
    street,
    toll,
    blocked,
    connect,
    field,
    trail,
    eligible,
    choices,
    path,
    place,
    station,
    stand,
    face,
    yardPlan,
    gatePlan,
    quarterPlan,
  };
})();
if (typeof module !== "undefined") module.exports = FrostSallyGround;
