"use strict";
// Geometry common to the officers, the reticle and the impact resolver.
// Distances are in deck metres, angles turn from +Z and time is in seconds.
const FrostBoardSteel = (() => {
  const D = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
  const E = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const O = typeof module !== "undefined" ? require("./ordnance") : FrostOrdnance;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const { abs, ceil, hypot, sin, cos, atan2, min, max, sqrt, PI } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const mix = (x, y, t) => x + (y - x) * t;
  const wrap = (t) => atan2(sin(t), cos(t));
  const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const along = (p, a, r, y = 0) => ({ x: p.x + sin(a) * r, z: p.z + cos(a) * r, y });
  const snap = (e) => ({ x: e.x, z: e.z, angle: e.angle });
  const interpolate = (a, b, t) => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) });
  const ring = 0.226;
  const gravity = 9.81;
  const grip = 0.71;
  const sweep = { heel: 2.219, tip: 3.592, width: 0.245, arc: 3.397 };
  const shackle = 0.086;
  const hand = 0.67;
  const lead = 0.414;
  const hookWidth = 0.287;
  const speed = 14.3;
  const muzzle = 1.149;
  const muzzleY = 1.238;
  const ballSpeed = 21.7;
  // Sweep an entire edge, not its tip. A rotating anchor can encounter
  // the mast halfway along its bevel, well before the last animation pose.
  function wall(track) {
    let hit = /** @type {any} */ (null);
    // A swing also pays out an unsharpened length of chain. It
    // catches a fitting inside the safe ring without hurting a hero.
    // Both edges are swept continuously up to the same first stop.
    const cable = track.arc ? { ...track, heel: 0.576, tip: track.heel, width: shackle } : null;
    for (const post of D.posts) {
      const strike = E.trace(track, 0, 1, post, post, post.r);
      const snag =
        cable && distance(track, post) <= cable.tip + post.r + shackle
          ? E.trace(cable, 0, 1, post, post, post.r)
          : null;
      const h = snag && (!strike || snag.u < strike.u) ? snag : strike;
      if (h && (!hit || h.u < hit.u)) {
        const p = h.p;
        hit = { u: h.u, x: p.x, z: p.z, y: track.y, id: post.i, material: post.material, cable: h === snag };
      }
    }
    // An outward translating edge crosses a rail with its toe first.
    // For a sweep, solve the toe-circle intersections with each rail.
    const t = track,
      dir = t.angle,
      r = t.tip;
    function touch(u) {
      if (u < 0 || u > 1 || (hit && u >= hit.u)) return;
      const s = E.segment(t, u);
      hit = { u, x: s.xx, z: s.zz, y: t.y, id: -1, material: "wood" };
    }
    const toe = along(t, dir, r);
    for (const [nx, nz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const range = (nx ? D.edge.x : D.edge.z) - t.width;
      const d = range - nx * toe.x - nz * toe.z;
      if (d <= 0) {
        touch(0);
        continue;
      }
      if (!t.arc) {
        const travel = t.dx * nx + t.dz * nz;
        if (travel > 0) touch(d / travel);
      } else {
        const k = (range - nx * t.x - nz * t.z) / r;
        if (k > 1 || k < -1) continue;
        const contact = atan2(nx, nz) - Math.sign(t.arc) * Math.acos(k);
        let turn = wrap(contact - dir);
        if (turn * t.arc < 0) turn += Math.sign(t.arc) * 2 * PI;
        touch(turn / t.arc);
      }
    }
    return hit;
  }
  function weapon(a, id, level = 0) {
    let tip = hand,
      heel = tip - lead,
      width = hookWidth,
      arc = 0,
      y = 1.241;
    let angle = a.angle,
      length = 0;
    if (id === "hook") {
      length = a.range - tip;
    } else if (id === "sweep") {
      ({ tip, heel, width } = sweep);
      arc = sweep.arc * a.side;
      angle -= arc * 0.5;
      y = 1.174;
    } else if (id === "butt" || id === "prick") {
      const big = id === "butt";
      tip = big ? 1.062 : 0.87;
      heel = tip - (big ? 0.366 : 0.27);
      length = big ? 1.329 : 1.432;
      width = big ? 0.269 : 0.145;
      y = big ? 1.392 : 1.081;
    } else throw Error("Unexpected officer attack " + id);
    const t = {
      x: a.x,
      z: a.z,
      dx: sin(a.angle) * length,
      dz: cos(a.angle) * length,
      angle,
      arc,
      heel,
      tip,
      width,
      y,
      first: 0,
      last: 1,
    };
    const stop = wall(t);
    const span =
      id === "hook" ? length / (speed + level * 1.94) : id === "sweep" ? 0.542 - level * 0.038 : 0.225;
    return { t, stop, until: stop?.u ?? 1, span };
  }
  function rewind(a) {
    const old = a.t;
    const t = { ...old, x: old.x + old.dx, z: old.z + old.dz, dx: -old.dx, dz: -old.dz };
    return { t, stop: null, until: 1, span: a.span * 0.747 };
  }
  function touch(a, u, v, from, to, r, g = /** @type {any} */ (null)) {
    const h = E.trace(a.t, u, v, from, to, r, false, g);
    if (!h || (a.stop && h.u >= a.until - 1e-7)) return null;
    if (!D.clear(a, h.p, 0.041)) return null;
    return h;
  }
  const piston = (a, u) => E.segment(a.t, clamp(u, 0, a.until));
  function shot(post, angle, target) {
    const p = along(post, angle, muzzle, muzzleY);
    const d = max(0.18, (target.x - p.x) * sin(angle) + (target.z - p.z) * cos(angle));
    return leg(p, angle, ballSpeed, d, 1.156, post.i);
  }
  function leg(p, angle, velocity, travel, end, skip) {
    // The range sets the gun elevation. Once fired the ball is unguided,
    // including after a parry. Its last metres can still reach the rail.
    const flight = max(0.049, travel / velocity);
    const vy = (end - p.y) / flight + gravity * flight * 0.5;
    const duration = (vy + sqrt(vy * vy + 2 * gravity * max(0, p.y - ring))) / gravity;
    return {
      sx: p.x,
      sy: p.y,
      sz: p.z,
      x: p.x,
      y: p.y,
      z: p.z,
      r: ring,
      elapsed: 0,
      angle,
      skip,
      vx: sin(angle) * velocity,
      vz: cos(angle) * velocity,
      vy,
      duration,
      returning: false,
    };
  }
  function rebound(p, target) {
    const q = leg(p, bearing(p, target), 27.44, distance(p, target), target.boarder === 0 ? 1.522 : 1.19, -1);
    q.returning = true;
    return q;
  }
  const height = (p, t) => p.sy + t * (p.vy - 0.5 * gravity * t);
  const at = (p, t) => ({ x: p.sx + p.vx * t, z: p.sz + p.vz * t, y: height(p, t) });
  // The lip of a capstan is rounded by the radius of the shell. A
  // rectangular inflation alone blocks valid shots up to 9 cm too early.
  // Bound the nearest horizontal point and the lowest height independently.
  // A parabola under gravity has its minimum at one of the two ends.
  function lip(p, post, near, a, b) {
    const above = max(0, min(height(p, a), height(p, b)) - post.height);
    if (above > p.r) return Infinity;
    const t = clamp(near, a, b);
    const x = p.sx + p.vx * t - post.x,
      z = p.sz + p.vz * t - post.z;
    const gap = max(0, sqrt(x * x + z * z) - post.r);
    if (gap * gap + above * above > p.r * p.r + 1e-12) return Infinity;
    // Less than a micrometre of travel at the higher, reflected speed.
    if (b - a <= 2e-8) return a;
    const mid = (a + b) * 0.5;
    const early = lip(p, post, near, a, mid);
    return Number.isFinite(early) ? early : lip(p, post, near, mid, b);
  }
  function stop(p) {
    // The rail is the limit of playable space even when the shell is high.
    // The shot itself stays three-dimensional through all five fittings.
    const rail = (c, d, v) => (abs(v) < 1e-10 ? Infinity : max(0, (Math.sign(v) * (c - p.r) - d) / v));
    const boundary = min(rail(D.edge.x, p.sx, p.vx), rail(D.edge.z, p.sz, p.vz));
    const speed2 = p.vx * p.vx + p.vz * p.vz;
    let age = min(p.duration, boundary),
      id = -1;
    for (const post of D.posts) {
      if (post.i === p.skip) continue;
      const x = post.x - p.sx,
        z = post.z - p.sz,
        radius = post.r + p.r;
      const along = x * p.vx + z * p.vz;
      const disc = along * along - speed2 * (x * x + z * z - radius * radius);
      if (disc < 0) continue;
      const half = sqrt(disc);
      const enter = max(0, (along - half) / speed2);
      const exit = min(age, (along + half) / speed2);
      if (!(exit >= enter)) continue;
      const collision = height(p, enter) <= post.height ? enter : lip(p, post, along / speed2, enter, exit);
      if (collision >= age) continue;
      age = collision;
      id = post.i;
    }
    const point = at(p, age);
    if (age === p.duration) return { point, age };
    return { point: { ...point, id, material: D.posts[id]?.material ?? "wood" }, age };
  }
  const block = (p, t) => {
    const slope = p.vy - gravity * t;
    return {
      ...at(p, t),
      angle: p.angle,
      normal: p.angle,
      load: 1.526,
      down: -slope / hypot(p.vx, slope, p.vz),
      vx: p.vx,
      vy: slope,
      vz: p.vz,
      returning: p.returning,
      d: p.skip === 3 ? 1 : -1,
    };
  };
  // A runner can plant a shield directly against a loaded muzzle.
  // The first free-flight sample may already be behind its face.
  // Trace the short emergence along the bore against the same facets
  // and bearing as an ordinary flying round.
  function muzzleContact(g, p, h, r, top) {
    const post = D.posts[p.skip];
    if (!post || p.skip < 3) return null;
    const base = { x: post.x, y: p.sy, z: post.z, vx: p.vx, vz: p.vz };
    const end = O.flesh(base, p, h, h, r, top, p.r);
    const transit = muzzle / hypot(p.vx, p.vz);
    return Face.flight(g, base, h, transit, p.r, () => p.sy, 0, min(1, end), 0, h);
  }
  // Resolve hull, both moving officers, shield and body in time order.
  // Integrate the parabola in short chords (under 0.09 mm sagitta). The
  // board itself uses the exact accelerating path inside each chord.
  function trace(
    g,
    p,
    dt,
    prior,
    actors = /** @type {Map<any,{x:number,z:number}>|null} */ (null),
    clockStart = Infinity,
  ) {
    if (!(dt > 0)) return null;
    const begin = p.elapsed,
      end = min(begin + dt, p.duration),
      steps = max(1, ceil((end - begin) * 120));
    const h = C.snap(g, clockStart),
      old = prior || h;
    const obstacle = stop(p);
    let a = at(p, begin),
      last = old;
    for (let i = 0; i < steps; i++) {
      const u = mix(begin, end, i / steps),
        v = mix(begin, end, (i + 1) / steps),
        span = v - u;
      const lo = (u - begin) / dt,
        hi = (v - begin) / dt,
        b = at(p, v);
      const next = C.between(old, h, hi);
      const wall = "id" in obstacle.point && obstacle.age <= v + 1e-11 ? obstacle.point : null;
      let k = wall ? clamp((obstacle.age - u) / span) : Infinity,
        kind = "deck";
      let victim = /** @type {any} */ (null),
        board = /** @type {any} */ (undefined);
      for (const e of g.enemies) {
        if (e.hp <= 0 || (!p.returning && e.boarder !== 0)) continue;
        const start = actors?.get(e) ?? e;
        const [r, , , shoulder] = P.profile(g, e);
        const t = O.flesh(
          a,
          b,
          interpolate(start, e, lo),
          interpolate(start, e, hi),
          r,
          shoulder + r * 0.61,
          p.r,
        );
        if (t >= k) continue;
        k = t;
        victim = e;
        kind = p.returning ? "returned" : "cross";
      }
      if (!p.returning) {
        const [r, , , shoulder] = P.profile(g, g.h);
        const body = O.flesh(a, b, last, next, r, shoulder + 0.296, p.r);
        const clock = clockStart + (u - begin);
        const guard = Face.release(g, clock, span);
        if (body < k) {
          k = body;
          kind = "body";
          victim = g.h;
          board = next.board && k <= guard ? null : undefined;
        }
        if (next.board && span > 0) {
          const rise = p.vy - gravity * u;
          const hit = Face.flight(
            g,
            { x: a.x, z: a.z, vx: p.vx, vz: p.vz },
            last,
            span,
            p.r,
            (t) => a.y + t * (rise - gravity * 0.5 * t),
            max(abs(rise), abs(rise - gravity * span)),
            min(guard, k),
            gravity,
            next,
          );
          if (hit && hit.fraction < k) {
            k = hit.fraction;
            kind = "shield";
            victim = g.h;
            board = hit.stop;
          }
          if (u === 0 && last.board && (k > 0 || kind === "body") && distance(a, last) < 1.736) {
            const initial = muzzleContact(g, p, last, r, shoulder + 0.296);
            if (initial) {
              k = 0;
              victim = g.h;
              kind = "shield";
              board = initial.stop;
            }
          }
        }
      }
      if (Number.isFinite(k)) {
        const age = mix(u, v, k);
        return { ...block(p, age), age, kind, victim, board, wall: kind === "deck" ? wall : null };
      }
      last = next;
      a = b;
    }
    if (end >= p.duration)
      return { ...block(p, end), age: end, kind: "floor", victim: null, board: undefined, wall: null };
    return null;
  }
  return {
    clamp,
    distance,
    along,
    snap,
    interpolate,
    bearing,
    mix,
    wrap,
    wall,
    weapon,
    rewind,
    touch,
    piston,
    grip,
    hand,
    sweep,
    shackle,
    lead,
    hookWidth,
    ring,
    muzzle,
    ballSpeed,
    muzzleY,
    gravity,
    shot,
    rebound,
    at,
    stop,
    trace,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBoardSteel;
