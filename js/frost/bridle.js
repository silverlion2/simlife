"use strict";
// Local steering used by mouse-walk, long map routes and the travelling
// merchants' followers. The walking graph is generated only on demand.
// A path never cuts a river corner or runs through a solid trunk.
const FrostBridle = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { hypot, max, min, abs, round, sqrt } = Math;
  const pitch = 1.25,
    wide = 201,
    high = 173,
    n = wide * high,
    cx = 100,
    cz = 86;
  const offsets = [1, wide, -1, -wide, wide + 1, wide - 1, -wide - 1, 1 - wide];
  const node = (x, z) => round(z / pitch + cz) * wide + round(x / pitch + cx);
  const at = (i) => ({ x: ((i % wide) - cx) * pitch, z: (Math.floor(i / wide) - cz) * pitch });
  const positions = Array.from({ length: n }, (_, i) => at(i));
  // A paved road needs room for two shoulders. Give it a separate lazy
  // clearance cache so planning can never affect ordinary foot traffic.
  const grid = (footing, span, direct, smooth) => ({
    footing,
    span,
    direct,
    smooth,
    ground: new Int8Array(n),
    edge: new Uint8Array(n),
    known: new Uint8Array(n),
  });
  const foot = grid(0.56, 0.46, 0.45, 0.56),
    shoulder = 1.27;
  let broad;
  const costs = new Float32Array(n),
    from = new Int32Array(n),
    closed = new Uint8Array(n);
  const ok = (g, i) => {
    const ground = g.ground;
    if (!ground[i]) ground[i] = R.free(positions[i].x, positions[i].z, g.footing) ? 1 : -1;
    return ground[i] === 1;
  };
  // A diagonal can leave the side of a bridge a few centimetres before
  // reaching the bank. Both ends sit on land. Check the exact crossing
  // of each long side of the deck between sweep samples.
  function dry(a, b, r) {
    if (a.z === b.z) return true;
    // A laid road also needs room to pass between the lamps at each
    // bridge mouth, even where the deck extends over dry ground.
    // Foot traffic uses the actual body radius at this exact crossing.
    // The looser approach sweep already provides its steering margin.
    const apron = r === shoulder ? pitch : 0,
      body = apron ? shoulder : 0.39;
    const from = a.z < b.z ? a : b,
      to = a.z < b.z ? b : a;
    for (let i = 0; i < R.bridges.length; i++) {
      const v = R.bridges[i],
        half = v.width / 2 - 0.29 - body;
      const lo = v.z - half,
        hi = v.z + half;
      if (from.z > hi || to.z < lo) continue;
      if (from.z < lo) {
        const x = from.x + ((to.x - from.x) * (lo - from.z)) / (to.z - from.z);
        if (abs(x - v.x) <= v.len / 2 + apron && (apron || R.water(x, lo) <= body + 0.32)) return false;
      }
      if (to.z > hi) {
        const x = from.x + ((to.x - from.x) * (hi - from.z)) / (to.z - from.z);
        if (abs(x - v.x) <= v.len / 2 + apron && (apron || R.water(x, hi) <= body + 0.32)) return false;
      }
    }
    return true;
  }
  function link(g, i, k, j) {
    const { known, edge, span } = g;
    if (known[i] & (1 << k)) return !!(edge[i] & (1 << k));
    const other = (k & 4) + ((k + 2) & 3);
    known[i] |= 1 << k;
    known[j] |= 1 << other;
    if (!ok(g, j) || !R.clear(positions[i], positions[j], span) || !dry(positions[i], positions[j], span))
      return false;
    edge[i] |= 1 << k;
    edge[j] |= 1 << other;
    return true;
  }
  function fit(point, limit = 5) {
    if (
      !point ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.z) ||
      abs(point.x) > R.bounds.x + 1 ||
      abs(point.z) > R.bounds.z + 1
    )
      return null;
    if (R.free(point.x, point.z, 0.46)) return { x: point.x, z: point.z };
    for (let d = 0.32; d <= limit; d += 0.33) {
      for (let j = 0; j < 16; j++) {
        const h = (j * Math.PI) / 8,
          x = point.x + Math.sin(h) * d,
          z = point.z + Math.cos(h) * d;
        if (R.free(x, z, 0.54)) return { x, z };
      }
    }
    return null;
  }
  function closest(g, a) {
    const base = node(a.x, a.z);
    let which = -1,
      best = 5;
    for (let z = -3; z <= 3; z++)
      for (let x = -3; x <= 3; x++) {
        const i = base + z * wide + x;
        if (i < 0 || i >= n || !ok(g, i)) continue;
        const p = positions[i],
          d = R.gap(p, a);
        if (d < best && R.clear(a, p, 0.39, 0.035) && dry(a, p, 0.39)) {
          best = d;
          which = i;
        }
      }
    return which;
  }
  // A bank and a bridge meet in concave corners. A walker on the last
  // safe centimetre of land must move inland first. A coarse line sample
  // could skip the water at their feet and choose the same blocked turn
  // every time the route is recomputed.
  function corridor(a, b, r) {
    if (!R.clear(a, b, r) || !dry(a, b, r)) return false;
    if (R.free(a.x, a.z, 0.63) && R.free(b.x, b.z, 0.63)) return true;
    const t = min(1, 1 / max(0.001, R.gap(a, b)));
    const near = (p, q) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
    return R.clear(a, near(a, b), 0.39, 0.03) && R.clear(b, near(b, a), 0.39, 0.03);
  }
  // A detour uses the same terrain graph as a walk. Keep its transient
  // no-go cells out of the shared edge cache and check the distance to
  // long shortcuts too, or the last smoothing pass can cut across a den.
  const margin=9.75;
  function brushes(a,b,avoid){
    if(!avoid)return false;
    const dx=b.x-a.x,dz=b.z-a.z,span=dx*dx+dz*dz;
    for(const c of avoid){
      const x=c.x-a.x,z=c.z-a.z;
      const t=span?max(0,min(1,(x*dx+z*dz)/span)):0;
      if((x-dx*t)**2+(z-dz*t)**2<margin*margin)return true;
    }
    return false;
  }
  function screen(avoid){
    const m=(margin+.05)/pitch;
    for(const c of avoid){
      const x=c.x/pitch+cx,z=c.z/pitch+cz;
      for(let j=max(0,Math.ceil(z-m));j<=min(high-1,z+m);j++){
        const span=sqrt(max(0,m*m-(z-j)*(z-j)));
        const left=j*wide+max(0,Math.ceil(x-span));
        const right=j*wide+min(wide,Math.floor(x+span)+1);
        closed.fill(1,left,right);
      }
    }
  }
  function detour(a,b,direct,dens){
    if(!direct?.length||!dens?.length)return null;
    const avoid=dens.filter(c=>R.gap(a,c)>margin+1 && R.gap(b,c)>margin+1);
    if(!avoid.length||!direct.some((p,i)=>brushes(i?direct[i-1]:a,p,avoid)))return null;
    const route=solve(foot,a,b,avoid);
    if(!route.length||route.some((p,i)=>brushes(i?route[i-1]:a,p,avoid)))return null;
    return route;
  }
  function solve(g, a, b, avoid = null) {
    if (
      !a ||
      !b ||
      !Number.isFinite(a.x + a.z + b.x + b.z) ||
      !R.free(b.x, b.z, 0.39) ||
      !R.free(a.x, a.z, 0.375)
    )
      return [];
    if (!brushes(a,b,avoid)&&corridor(a, b, g.direct)) return [{ x: b.x, z: b.z }];
    const start = closest(g, a),
      end = closest(g, b);
    if (start < 0 || end < 0) return [];
    const pending = [];
    const goal = positions[end];
    function push(i) {
      const p = positions[i];
      const rank = costs[i] + hypot(goal.x - p.x, goal.z - p.z);
      let slot = pending.length;
      while (slot) {
        const parent = (slot - 1) >> 1;
        if (pending[parent].rank <= rank) break;
        pending[slot] = pending[parent];
        slot = parent;
      }
      pending[slot] = { i, rank };
    }
    function pull() {
      const first = pending[0],
        last = pending.pop();
      if (pending.length && last) {
        let root = 0;
        while (2 * root + 1 < pending.length) {
          let child = 2 * root + 1;
          if (child + 1 < pending.length && pending[child + 1].rank < pending[child].rank) child++;
          if (pending[child].rank >= last.rank) break;
          pending[root] = pending[child];
          root = child;
        }
        pending[root] = last;
      }
      return first.i;
    }
    closed.fill(0);
    if(avoid)screen(avoid);
    costs.fill(Infinity);
    costs[start] = 0;
    from[start] = -1;
    push(start);
    while (pending.length) {
      const i = pull();
      if (i === end) break;
      if (closed[i]) continue;
      closed[i] = 1;
      for (let k = 0; k < 8; k++) {
        const j = i + offsets[k];
        if (closed[j] || !link(g, i, k, j)) continue;
        const t = costs[i] + (k < 4 ? pitch : pitch * sqrt(2));
        if (t + 1e-5 >= costs[j]) continue;
        costs[j] = t;
        from[j] = i;
        push(j);
      }
    }
    if (!Number.isFinite(costs[end])) return [];
    const legs = [{ x: b.x, z: b.z }];
    for (let i = end; i !== -1; i = from[i]) legs.push(positions[i]);
    // Shorten visible runs using the very same sweep as the walker.
    let hold = a;
    const way = [];
    while (legs.length) {
      let i = legs.length - 1;
      while (i > 0 && !brushes(hold,legs[i - 1],avoid) && corridor(hold, legs[i - 1], g.smooth)) i--;
      const q = legs[i];
      if (R.gap(hold, q) > 0.011) {
        way.push({ ...q });
        hold = q;
      }
      legs.length = i;
    }
    return way;
  }
  const path = (a, b) => solve(foot, a, b);
  function run(a, way) {
    let m = 0;
    for (const p of way) {
      m += R.gap(a, p);
      a = p;
    }
    return m;
  }
  function lane(a, b) {
    const way = solve((broad ??= grid(1.31, shoulder, shoulder, shoulder)), a, b);
    if (!way.length) return path(a, b);
    // A narrow trail is preferable to a long detour to keep the verge.
    const m = run(a, way);
    if (m > R.gap(a, b) * 1.16 + pitch) {
      const narrow = path(a, b);
      if (narrow.length && m > run(a, narrow) * 1.16 + pitch) return narrow;
    }
    return way;
  }
  return { path, fit, lane, detour, margin };
})();
if (typeof module !== "undefined") module.exports = FrostBridle;
