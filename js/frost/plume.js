"use strict";
// Three ice quills leave the pinions at distinct heights. The low
// centre dips below a raised guard. A timed catch reverses the same
// projectile and aims it once, without a homing correction.
const FrostPlume = (() => {
  const E = typeof module !== "undefined" ? require("./edging") : FrostEdging;
  const rim = (stop) => (stop.edging ? E.describe(stop.edging).short : "盾缘");
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const { min, max, hypot, sin, cos, abs, atan2, sqrt } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v) => min(1, max(0, v));
  const angles = [-0.391, 0, 0.391];
  const labels = ["左羽", "中羽", "右羽"];
  const radius = 0.147,
    speed = 5.871;
  function socket(i, range = Infinity) {
    const out = i === 1 ? 0.519 : 0.634;
    const d = min(out, range);
    return { x: sin(angles[i]) * d, y: i === 1 ? 1.514 : 1.753, z: cos(angles[i]) * d, d };
  }
  function curve(i) {
    return { age: 0, launch: socket(i).y, target: i === 1 ? 0.812 : 1.459, dip: i === 1 ? 0.491 : 0.358 };
  }
  function height(q, t = q.age) {
    const k = max(0, 1 - t / q.dip);
    return q.target + (q.launch - q.target) * k * k;
  }
  function slope(q, t = q.age) {
    return ((q.target - q.launch) * 2 * max(0, 1 - t / q.dip)) / q.dip;
  }
  // The drill keeps just the latest fan and a rolling count. A catch
  // and the outcome of its return belong to the original lane.
  function lesson(g) {
    if (g.zone !== 2 || g.practice?.mode !== 4) return null;
    const book = (g.practice.fan ??= { total: 0, clear: 0, stops: 0, returns: 0, last: null });
    const volley = {
      remaining: 3,
      hits: 0,
      loss: 0,
      lanes: labels.map(() => ({ result: "在途" })),
      last: null,
    };
    book.last = volley;
    return volley;
  }
  function release(g, e, p, delay) {
    const volley = lesson(g);
    for (const [i, route] of p.flights.entries()) {
      const a = p.angle + route.a;
      const pin = socket(i, route.length),
        x = sin(a),
        z = cos(a);
      const plume = { i, ...curve(i), delay: max(0, delay), outbound: false, volley };
      g.shots.push({
        x: p.x + x * pin.d,
        z: p.z + z * pin.d,
        y: pin.y,
        vx: x * speed,
        vz: z * speed,
        plume,
        owner: e,
        flight: { r: p.r, left: route.length - pin.d, wall: route.hit },
      });
    }
  }
  function note(g, q, result, mark = null, loss = 0, blocked = false, returned = 0) {
    const fan = q.volley;
    if (!fan || q.settled) return;
    const book = g.practice?.fan;
    if (!book) return;
    const lane = fan.lanes[q.i];
    lane.result = result;
    if (mark) {
      lane.mark = mark;
      fan.last = mark;
      if (g.practice.started < 0) g.practice.started = g.time;
    }
    if (blocked) book.stops++;
    if (loss > 0) {
      fan.hits++;
      fan.loss += loss;
    }
    if (returned > 0) {
      book.returns++;
      lane.dealt = returned;
    }
    if (q.turning) return;
    q.settled = true;
    if (!--fan.remaining) {
      book.total++;
      if (!fan.hits) book.clear++;
    }
  }
  // Clip both moving centres to this flight's lifetime, including the
  // tick in which the warning vanishes and the tick that hits a wall.
  function sweep(g, p, e, previous, offset, step, whole, start = Infinity) {
    const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
    const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
    const hero = e === g.h,
      q = p.plume;
    const now = hero ? C.snap(g, start) : { x: e.x, z: e.z, angle: e.angle || 0 };
    const old = previous?.get(e) ?? now;
    const a = C.between(old, now, offset / whole);
    const b = C.between(old, now, (offset + step) / whole);
    const end = { x: p.x + p.vx * step, z: p.z + p.vz * step };
    const [body, , , cap] = P.profile(g, e);
    const r = hero ? p.flight.r : body + radius;
    let f = C.capsule(p, end, a, b, r);
    // The centre of the quill has to clear the victim's top as well.
    if (f <= 1 && height(q, q.age + step * f) > cap + radius) {
      if (q.target >= cap + radius || q.launch <= q.target || step <= 0) f = Infinity;
      else {
        const dip = q.dip * (1 - sqrt((cap + radius - q.target) / (q.launch - q.target)));
        const t = clamp((dip - q.age) / step);
        const x = mix(p.x, end.x, t) - mix(a.x, b.x, t),
          z = mix(p.z, end.z, t) - mix(a.z, b.z, t);
        f = dip <= q.age + step && x * x + z * z <= r * r ? t : Infinity;
      }
    }
    let board = /** @type {any} */ (undefined);
    if (hero && b.board && !g.protectedAt(g.time)) {
      const guard = Face.release(g, start, step);
      if (f <= guard) board = null;
      const stop = Face.flight(
        g,
        p,
        a,
        step,
        radius,
        (t) => height(q, q.age + t),
        abs(slope(q)),
        min(guard, f),
        (2 * abs(q.target - q.launch)) / (q.dip * q.dip),
        b,
        g.guardStart(start, step),
      );
      if (stop) {
        f = stop.fraction;
        board = { ...stop.stop, high: b.board.pitch < -0.32, direction: atan2(p.vx, p.vz) };
      }
    }
    if (f > 1) return null;
    const x = mix(p.x, end.x, f),
      z = mix(p.z, end.z, f);
    const center = C.between(a, b, f);
    const normal = atan2(center.x - x, center.z - z);
    const t = q.age + f * step,
      y = height(q, t);
    const mark = {
      i: q.i,
      angle: atan2(p.vx, p.vz),
      y,
      normal,
      x: center.x - sin(normal) * body,
      z: center.z - cos(normal) * body,
      vx: p.vx,
      vz: p.vz,
      vy: slope(q, t),
      outbound: q.outbound,
    };
    return { e, f, mark, board, x, y, z };
  }
  function turn(g, p, hit) {
    const q = p.plume;
    const e = p.owner;
    const a = e?.hp > 0 ? atan2(e.x - hit.x, e.z - hit.z) : atan2(-p.vx, -p.vz);
    const v = 9.677;
    q.outbound = true;
    q.catch = hit.mark;
    q.origin = { x: hit.x, y: hit.y, z: hit.z };
    q.power = g.attributes.attack * 1.47;
    q.age = 0;
    q.launch = p.y = hit.y;
    q.target = 1.461;
    q.dip = 0.337;
    p.x = hit.x;
    p.z = hit.z;
    p.vx = sin(a) * v;
    p.vz = cos(a) * v;
    const path = C.route(g, p, a, 12.8, radius);
    p.flight.left = path.length;
    p.flight.wall = path.hit;
  }
  function impact(g, p, hit, at) {
    const { e, mark, board } = hit,
      q = p.plume;
    const origin = { x: e.x - p.vx, z: e.z - p.vz, board, plume: mark };
    if (q.outbound) {
      const hp = e.hp;
      g.hit(e, q.power, "riposte", origin);
      if (e.hp > 0 && e.hp < hp && e.kind !== 2) e.stun = max(e.stun || 0, 0.491);
      note(g, q, hp > e.hp ? "反击命中" : "被拦截", mark, 0, false, hp - e.hp);
      return false;
    }
    const avoided = g.protectedAt(at);
    const evade = avoided && g.evadingAt(at);
    const last = g.art.block,
      hp = g.tally.taken;
    g.hurt(13, origin, "missile", p.owner, at);
    const block = last !== g.art.block ? g.art.block : null;
    if (avoided) {
      // A dash awards just one dodge. The unbroken crystal keeps flying
      // beyond the knight, without a second body test.
      note(g, q, evade ? "疾步穿过" : "避开", mark);
      q.passed = true;
      return true;
    }
    const loss = g.tally.taken - hp;
    if (block?.strong) {
      q.turning = true;
      note(g, q, "架反在途", mark, 0, true);
      q.turning = false;
      turn(g, p, hit);
      return true;
    }
    note(
      g,
      q,
      block
        ? board?.rim
          ? rim(board) + "截羽"
          : "盾面截羽"
        : !loss
          ? "护盾吸收"
          : board === null
            ? "漏防"
            : "中招",
      mark,
      loss,
      !!block,
    );
    if (!block && !loss) crack(g, p, hit);
    return false;
  }
  function crack(g, p, where) {
    const wall = where === p && p.flight.wall;
    g.emit("iceBreak", {
      ...(wall && { material: wall.material, nx: -wall.nx, ny: 0, nz: -wall.nz }),
      x: where.x,
      y: wall ? min(where.y, wall.height - 0.04) : where.y,
      z: where.z,
      vx: p.vx,
      vz: p.vz,
      vy: slope(p.plume),
      outbound: p.plume.outbound,
    });
  }
  function fly(g, p, dt, previous) {
    if (dt <= 0) return true;
    const q = p.plume,
      offset = min(dt, q.delay);
    q.delay -= offset;
    if (offset === dt) return true;
    const v = hypot(p.vx, p.vz);
    const step = min(dt - offset, p.flight.left / v);
    const start = g.time - dt + offset;
    let hit = /** @type {ReturnType<typeof sweep>} */ (null);
    if (q.outbound) {
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield) continue;
        const c = sweep(g, p, e, previous, offset, step, dt);
        if (c && (!hit || c.f < hit.f)) hit = c;
      }
    } else if (!q.passed) hit = sweep(g, p, g.h, previous, offset, step, dt, start);
    if (hit) {
      const outbound = q.outbound;
      if (!impact(g, p, hit, start + step * hit.f)) return false;
      // Spend only the remaining part of the impact tick travelling
      // back. The launch direction stays fixed even if the owl moves.
      if (!outbound && q.outbound) {
        q.delay = offset + step * hit.f;
        return fly(g, p, dt, previous);
      }
    }
    q.age += step;
    p.x += p.vx * step;
    p.z += p.vz * step;
    p.y = height(q);
    p.flight.left -= v * step;
    if (p.flight.left > 1e-6) return true;
    note(g, q, q.outbound ? "反击落空" : "掠过");
    crack(g, p, p);
    return false;
  }
  // Read the immutable flight against the knight's current position.
  // This only guides the drill. The real test still sweeps each tick.
  function incoming(g, intercept = false) {
    let aimed = /** @type {null|{i:number,eta:number,y:number,stop?:string}} */ (null);
    for (const p of g.shots) {
      const q = p.plume;
      if (!q || q.passed || q.outbound) continue;
      const a = (g.h.x - p.x) / speed,
        b = (g.h.z - p.z) / speed;
      const along = a * p.vx + b * p.vz;
      const side = a * p.vz - b * p.vx;
      if (abs(side) > p.flight.r || along < 0 || along > p.flight.left + p.flight.r) continue;
      const eta = max(0, (along - 0.971) / speed);
      if (!aimed || eta < aimed.eta) {
        aimed = { i: q.i, eta, y: height(q, q.age + eta) };
        if (intercept && g.art?.brace?.raised && g.h.inv <= 0) {
          const t = min(p.flight.left, along + p.flight.r) / speed;
          if (t > 0) {
            const hit = sweep(g, p, g.h, null, 0, t, t);
            if (hit) aimed.stop = hit.board ? (hit.board.rim ? rim(hit.board) : "盾面") : "漏防";
          }
        }
      }
    }
    return aimed;
  }
  return { incoming, speed, radius, angles, labels, height, slope, curve, socket, release, fly, sweep };
})();
if (typeof module !== "undefined") module.exports = FrostPlume;
