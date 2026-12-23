"use strict";
// Resolve blade against blade before either weapon reaches a body. All
// distances in metres, times in seconds. No rendering or random rolls.
const FrostDuel = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const A = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const T = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const { min, max, sin, cos, sqrt, abs, hypot, atan2 } = Math;
  const clamp = (n, lo = 0, hi = 1) => max(lo, min(hi, n));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  // Span along a weapon's local +Y axis, radius of the receiving
  // section and reduced inertia. The halberd catches between both hands.
  const profiles = [
    [0.163, 1.602, 0.059, 1],
    [0.141, 1.481, 0.071, 1.31],
    [0.118, 1.454, 0.077, 1.63],
    null,
    null,
    [-0.598, 1.42, 0.053, 1.286],
    [0.127, 1.176, 0.055, 0.771],
  ];
  function profile(id) {
    const p = profiles[id];
    if (!p) throw new RangeError("Only melee weapons can cross");
    return p;
  }
  const gripLine = (id, style, u) => {
    const pole = id === T.pole,
      high = style === 1;
    const k = ease(u);
    const lift = high ? 0.96 : style === 0 ? 0.092 : -0.011;
    const tilt = high ? 0.189 : style === 0 ? 0.233 : 0.151;
    const lead = (pole ? -0.33 : -0.543) + (pole ? 0.132 : 0.163) * k;
    const advance = high ? 0.416 + 0.211 * k : (pole ? 0.426 : 0.506) + (pole ? 0.207 : 0.261) * k;
    const height = 1.181 + lift + 0.162 * k;
    const dx = pole ? -1 : 1,
      dy = tilt * (pole ? -1 : 1),
      dz = pole ? 0.073 : 0.101 + 0.138 * k;
    const d = hypot(dx, dy, dz);
    return { x: lead, y: height + tilt * lead, z: advance, dx: dx / d, dy: dy / d, dz: dz / d };
  };
  function span(id, style, u, angle) {
    const r = gripLine(id, style, u);
    const [a, b, radius] = profile(id);
    const cs = cos(angle),
      sn = sin(angle);
    const dx = r.dx * cs + r.dz * sn,
      dz = r.dz * cs - r.dx * sn;
    return {
      x: r.x * cs + r.z * sn + dx * a,
      z: r.z * cs - r.x * sn + dz * a,
      y: r.y + a * r.dy,
      dx: dx * (b - a),
      dy: r.dy * (b - a),
      dz: dz * (b - a),
      r: radius,
    };
  }
  // Closest pair on two finite segments, including parallel overlap
  // and a projection clamped to one endpoint of the opposite segment.
  function gap(a, b) {
    const x = a.x - b.x,
      y = a.y - b.y,
      z = a.z - b.z;
    const aa = a.dx * a.dx + a.dy * a.dy + a.dz * a.dz;
    const bb = b.dx * b.dx + b.dy * b.dy + b.dz * b.dz;
    const ab = a.dx * b.dx + a.dy * b.dy + a.dz * b.dz;
    const u = a.dx * x + a.dy * y + a.dz * z;
    const v = b.dx * x + b.dy * y + b.dz * z;
    const den = aa * bb - ab * ab;
    let j = den > 1e-12 ? clamp((ab * v - bb * u) / den) : 0;
    let k = bb > 1e-12 ? (ab * j + v) / bb : 0;
    if (k < 0 || k > 1 || bb <= 1e-12) {
      k = clamp(k);
      j = aa > 1e-12 ? clamp((ab * k - u) / aa) : 0;
    }
    const dx = x + a.dx * j - b.dx * k,
      dy = y + a.dy * j - b.dy * k,
      dz = z + a.dz * j - b.dz * k;
    const d = sqrt(dx * dx + dy * dy + dz * dz),
      r = a.r + b.r;
    const f = a.r / r;
    return {
      d: d - r,
      j,
      k,
      x: a.x + a.dx * j - dx * f,
      y: a.y + a.dy * j - dy * f,
      z: a.z + a.dz * j - dz * f,
    };
  }
  // A finite crossing window is tied to the weapon's actual wind-up.
  // Attack speed shortens both the approach and the active interval.
  function windowFor(c) {
    const p = c.parts?.[0] || c;
    const end = p.wind + min(0.016, p.half * 0.26);
    return { begin: p.wind * 0.443, end };
  }
  function touch(g, c, e, w, from, dt) {
    const { begin, end } = windowFor(c);
    const start = max(0, begin - from, w.t - w.span),
      stop = min(dt, end - from, w.t);
    if (stop < start || !dt) return;
    const h = g.h;
    const dx = e.x - h.x + w.x,
      dz = e.z - h.z + w.z;
    const sample = (t) => {
      const u = clamp((from + t - begin) / (end - begin));
      const a = span(c.id, w.id, u, c.angle);
      const b = A.blade(w, A.phase(w, w.t - t));
      const n = b.l - b.heel;
      const x = -w.x + (dx * t) / dt,
        z = -w.z + (dz * t) / dt;
      const hit = gap(a, {
        x: x + b.x * b.heel,
        y: b.y,
        z: z + b.z * b.heel,
        dx: b.x * n,
        dy: 0,
        dz: b.z * n,
        r: w.move.width,
      });
      return { ...hit, u, edge: b.a, q: b.q };
    };
    const length =
      (stop - start) * (1.394 / (end - begin) + (w.lord ? 7.308 : 3.824) / w.span + hypot(dx, dz) / dt);
    const count = clamp(Math.ceil(length / 0.019), 1, 360);
    let first = start;
    for (let i = 0; i <= count; i++) {
      let t = start + ((stop - start) * i) / count;
      let a = sample(t);
      if (a.d > 0) {
        first = t;
        continue;
      }
      if (i > 0) {
        for (let j = 0; j < 10; j++) {
          const mid = (first + t) * 0.5,
            check = sample(mid);
          if (check.d <= 0) {
            a = check;
            t = mid;
          } else first = mid;
        }
      }
      const body = A.trace(g, e, w, dt);
      if (body && body.time <= t + 1e-7) return;
      const x = h.x + a.x,
        z = h.z + a.z;
      if (!g.clearSight(h, { x, z }) || !g.clearSight(e, { x, z })) return;
      const speed = max(0, (sample(t - 0.00054).d - a.d) / 0.00054);
      // Reject contacts with a separating edge or nearly parallel slide.
      // An incoming blade already inside the span at opening is rising
      // from below. Account for the speed of raising the crossguard.
      const rising = abs(from + t - begin) < 1e-6 || abs(w.t - t - w.span) < 1e-6;
      if (speed < 0.63 && !rising) return;
      return { ...a, x, z, age: from + t, speed: rising ? max(1.793, speed) : speed };
    }
  }
  function predict(g, c) {
    if (!profiles[c.id] || g.town || c.fixture || g.art.guard || g.h.dash > 0) return null;
    const { end } = windowFor(c);
    const h = g.h,
      sn = sin(c.angle),
      cs = cos(c.angle);
    let time = Infinity,
      alignment = -1,
      distance = Infinity,
      offset = Infinity,
      selection = /** @type {{enemy:any,wind:any,style:number,met:any}|null} */ (null);
    for (const e of g.enemies) {
      const w = e.wind;
      if (!w?.move || w.ranged || w.t > w.span + end || w.t <= 0 || e.hp <= 0 || e.shield || e.stun > 0)
        continue;
      const x = e.x - h.x,
        z = e.z - h.z,
        d = hypot(x, z);
      if (d > w.range + 0.574 || d < 0.684 || x * sn + z * cs < d * 0.704 || !g.clearSight(h, e)) continue;
      const hit = touch(g, c, e, w, 0, end);
      if (!hit) continue;
      // Two edges can be inside the blade when it first rises. In that
      // instant prefer the attack the player actually faces. Resolve a
      // symmetric pair in the knight's frame, never by spawn order.
      const front = (x * sn + z * cs) / d,
        side = x * cs - z * sn;
      const tied = abs(hit.age - time) < 1e-8;
      const level = abs(front - alignment) < 1e-8;
      const nearer = d < distance - 1e-8 || (abs(d - distance) < 1e-8 && side < offset);
      if (tied ? (level ? nearer : front > alignment) : hit.age < time) {
        time = hit.age;
        alignment = front;
        distance = d;
        offset = side;
        selection = { enemy: e, wind: w, style: w.id, met: null };
      }
    }
    return selection;
  }
  // Only the first crossing of an attack matters. Match opposing
  // impulses, then let the existing damped torso and wrist springs
  // absorb the rebound. Armour and health remain intact.
  function bind(g, c, plan, hit, dt) {
    const e = plan.enemy,
      w = plan.wind,
      h = g.h;
    const ia = profile(c.id)[3] * (c.inertia ?? 1),
      ib = [1.135, 1.526, 0.918][w.id] * P.profile(g, e)[1];
    const reduced = (ia * ib) / (ia + ib);
    const effort = clamp(0.591 + reduced * hit.speed * 0.099, 0.574, 1.821);
    const angle = atan2(e.x - h.x, e.z - h.z);
    const sn = sin(angle),
      cs = cos(angle),
      down = w.id === 1;
    const lever = (hit.x - h.x) * cs - (hit.z - h.z) * sn;
    const twist = clamp(lever * 2 + (down ? 0.153 : 0.331), -1, 1);
    const valor = Math.round(13 + effort * 6);
    g.art.valor = min(100, g.art.valor + valor);
    g.tally.binds++;
    g.tally.openings++;
    const length = 0.815 + min(0.24, effort * 0.117);
    e.wind = null;
    e.opening = length;
    e.turned = true;
    e.stun = max(e.stun || 0, 0.204 + dt);
    e.swing = 0.32 + dt;
    e.cool = max(w.recovery ?? 0.922, e.cool || 0);
    if (!P.fixed(g, e)) {
      const speed = (effort * 1.936) / P.profile(g, e)[1];
      e.knockX = (e.knockX || 0) + sn * speed;
      e.knockZ = (e.knockZ || 0) + cs * speed;
    }
    P.kick(h, angle + Math.PI, effort * 0.774, -twist, down ? -0.491 : -0.114, P.profile(g, h)[1]);
    P.kick(e, angle, effort * 1.052, twist, 0.179, P.profile(g, e)[1]);
    // Leave enough time for the player to read the contact. A final
    // combo stroke remains available if it stopped on the other weapon.
    h.cd[0] = min(h.cd[0], 0.128 + 0.037 * ia);
    if (c.combo === 2) h.combo = 1;
    c.life = hit.age + 0.262;
    const record = (plan.met = { ...hit, effort, twist });
    const arm = c.id,
      style = w.id;
    const point = {
      x: hit.x,
      y: hit.y,
      z: hit.z,
      normal: angle + Math.PI,
      edge: hit.edge,
      arm,
      speed: effort,
      drop: down,
      material: arm === T.pole ? "wood" : "plate",
      elastic: P.surfaces.plate[0],
      vertical: down ? -1.53 : 0,
      across: style === 0,
      thrust: style === 2,
    };
    g.emit("bind", { e, angle, arm, style, point, force: effort, yaw: twist, cut: c, record, valor });
  }
  function step(g, c, from, dt) {
    const a = c.crossing;
    if (!a) return false;
    if (!a.met && !a.missed) {
      const w = a.wind,
        e = a.enemy;
      const present = w === e.wind && e.hp > 0 && !e.shield && !(e.stun > 0) && g.enemies.includes(e);
      const hit = present && touch(g, c, e, w, from, dt);
      if (hit) bind(g, c, a, hit, dt);
      else if (!present || c.age > windowFor(c).end) {
        // The other fighter can be knocked aside, interrupted or stunned
        // during the approach. The guard still has to return to rest.
        a.missed = min(windowFor(c).end, c.age);
        c.life = a.missed + 0.181;
        g.tally.slips++;
      }
    }
    g.h.angle = c.angle;
    g.h.swing = max(0, c.life - c.age);
    if (c.age >= c.life) g.art.cut = null;
    return true;
  }
  function pose(c) {
    const a = c.crossing;
    const { begin, end } = windowFor(c);
    const time = a.met ? max(0, c.age - a.met.age) : a.missed != null ? max(0, c.age - a.missed) : 0;
    const elapsed = a.met?.age ?? a.missed ?? c.age;
    const u = a.met?.u ?? clamp((elapsed - begin) / (end - begin));
    const r = gripLine(c.id, a.style, u);
    const high = a.style === 1;
    const kick =
      (a.met?.effort || 0) * (0.145 * ease(time / 0.104) + 0.046 * sin(time * 76) * Math.exp(-time * 14));
    const release = a.met ? ease((time - 0.049) / 0.21) : ease(time / 0.181);
    const blend = ease(elapsed / begin) * (1 - release);
    r.x -= kick * 0.429;
    r.y += kick * (high ? -1 : 0.682);
    r.z = high ? r.z - kick * 0.453 : max(r.z - kick * 0.466, 0.479);
    r.dy += kick * (high ? -0.821 : 0.278);
    r.dz += kick * (c.id === T.pole ? 0.381 : 0.906);
    return { ...r, blend, high, kick, u };
  }
  return { profiles, gripLine, span, gap, windowFor, touch, predict, step, pose };
})();
if (typeof module !== "undefined") module.exports = FrostDuel;
