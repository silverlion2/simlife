"use strict";
// An enemy commits to a bearing and an edge, not to a target. Coordinates
// are metres from its stance, the forward axis is +Z. The projection drawn
// on the floor contains every standing knight the edge can reach.
const FrostThreat = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { min, max, sin, cos, sqrt, abs, hypot, atan2 } = Math;
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(x, hi));
  const ease = (x) => x * x * (3 - 2 * x);
  const moves = [
    { name: "斧扫", width: 0.093, arc: 1.068, span: 0.129, duration: 0.367, opening: 0.63, arm: 1 },
    { name: "劈斩", width: 0.146, arc: 0, span: 0.147, duration: 0.425, opening: 0.776, arm: 2 },
    { name: "突刺", width: 0.046, arc: 0, span: 0.126, duration: 0.336, opening: 0.529, arm: 0 },
  ];
  function start(g, e) {
    const id = e.hollow != null ? 1 : g.zone === 1 ? 1 : g.zone === 2 ? 2 : 0;
    const move = moves[id],
      speed = e.elite ? 0.879 : 1;
    const range = e.elite ? 2.32 : 1.912;
    const t = move.duration * speed;
    const radius = P.profile(g, g.h)[0] + move.width;
    return {
      ranged: false,
      id,
      move,
      angle: e.angle,
      t,
      max: t,
      range,
      radius,
      length: range - radius,
      span: move.span * speed,
      x: g.h.x - e.x,
      z: g.h.z - e.z,
    };
  }
  const phase = (w, t = w.t) => clamp(1 - t / w.span);
  // A finite edge with constant thickness, between heel and toe. A chop
  // starts above the head and comes down, a thrust moves into range late.
  function blade(w, u = phase(w)) {
    const q = clamp(u),
      s = ease(q);
    const a = w.angle + (2 * q - 1) * w.move.arc;
    const y = w.id === 0 ? 1.512 - 0.548 * q : w.id === 1 ? 2.453 - 1.735 * s : 1.118 + 0.198 * s;
    const l =
      w.length * (w.id === 0 ? 1 : w.id === 1 ? 0.576 + 0.424 * min(1, s * 1.933) : 0.157 + 0.843 * s);
    const heel = max(0.116, l - (w.id === 0 ? 1.061 : w.id === 1 ? 1.167 : 1.231));
    return { x: sin(a), z: cos(a), y, l, heel, a, q };
  }
  // Radius of the rounded sector expanded by the knight's footprint.
  // For a straight thrust or chop this is the outline of a capsule.
  function reach(w, relative) {
    const a = max(0, abs(relative) - w.move.arc);
    if (a <= 1e-8) return w.range;
    const dx = sin(a),
      dz = cos(a);
    if (dz <= 0) return 0;
    const rim = w.length * dx;
    if (rim <= w.radius * dz) return w.length * dz + sqrt(max(0, w.radius ** 2 - rim ** 2));
    return w.radius / dx;
  }
  function distance(w, b, x, z) {
    const d = clamp(b.x * x + b.z * z, b.heel, b.l);
    const vertical = max(0, 0.418 - b.y, b.y - 1.598);
    return (x - b.x * d) ** 2 + (z - b.z * d) ** 2 + vertical ** 2 - w.radius ** 2;
  }
  function sample(w, b, x, z) {
    const d = clamp(b.x * x + b.z * z, b.heel, b.l);
    return { x: b.x * d, y: b.y, z: b.z * d, a: b.a, q: b.q };
  }
  function cover(g, e, w, b) {
    if (!g.delve && !P.training(g)) return null;
    const to = { x: e.x + b.x * b.l, z: e.z + b.z * b.l };
    const hit = P.obstacle(g, e, to, w.move.width);
    if (!hit) return null;
    // Sweep the haft too. A cleaver raised above a barricade can still
    // hit its top with the handle, close to the attacker's wrist.
    const height = 1.205 + (b.y - 1.205) * clamp(hypot(hit.x - e.x, hit.z - e.z) / b.l);
    if (hit.height + w.move.width < min(b.y, height)) return null;
    return hit;
  }
  function resolve(g, e, w, b, x, z, block) {
    const mark = sample(w, b, x, z);
    if (block) {
      mark.x = block.x - e.x;
      mark.z = block.z - e.z;
      mark.y = min(b.y, block.height - 0.034);
    }
    const struck = !block && distance(w, b, x, z) <= 1e-9 && visible(g, e, x, z);
    if (!struck && !block) {
      mark.x = b.x * b.l;
      mark.z = b.z * b.l;
    }
    const p = { x: e.x, z: e.z, angle: w.angle, range: w.range, mark, wind: w, struck, blocked: !!block };
    e.wind = null;
    e.swing = 0.32;
    e.cool = 1.037;
    g.emit("counter", p);
    if (block) P.clash(g, block, b.a, w.move.arm, w.id === 1, true);
    else if (struck) {
      // Keep the attacking unit as the origin so the existing guard,
      // counter and on-hit rules still see its mass and remaining health.
      e.striking = { id: w.id, normal: atan2(x - mark.x, z - mark.z), angle: b.a, y: b.y };
      try {
        g.hurt(10, e, "claw");
      } finally {
        delete e.striking;
      }
    } else if (g.h.inv <= 0 && hypot(x, z) < w.range + 1.241 && visible(g, e, x, z)) {
      e.opening = w.move.opening;
      g.tally.openings++;
      g.emit("opening", e);
    }
    return true;
  }
  const visible = (g, e, x, z) => (!g.delve && !P.training(g)) || g.clearSight(e, { x: e.x + x, z: e.z + z });
  // A view may ask where a *stationary* knight would meet a future edge.
  // This is only a hint for fitting the grip to the raised shield. Recheck
  // against the actual interval of movement before ever applying damage.
  function forecast(g, e, w) {
    const x = g.h.x - e.x,
      z = g.h.z - e.z;
    if (hypot(x, z) > w.range || !visible(g, e, x, z)) return null;
    const from = phase(w);
    let lo = from;
    for (let i = 0; i <= 24; i++) {
      let hi = from + ((1 - from) * i) / 24;
      let edge = blade(w, hi);
      if (cover(g, e, w, edge)) return null;
      if (distance(w, edge, x, z) > 0) {
        lo = hi;
        continue;
      }
      for (let j = 0; j < 7; j++) {
        const q = (lo + hi) / 2,
          mid = blade(w, q);
        if (distance(w, mid, x, z) <= 0) {
          edge = mid;
          hi = q;
        } else lo = q;
      }
      const eta = max(0, w.t - (1 - hi) * w.span);
      if (g.h.inv > eta) return null;
      const mark = sample(w, edge, x, z);
      const normal = atan2(x - mark.x, z - mark.z);
      return { eta, edge, mark, normal };
    }
    return null;
  }
  // Read-only first contact is shared with opposing weapon sweeps.
  // A crossing after the body or a solid obstacle has no effect.
  function trace(g, e, w, dt) {
    const old = w.t;
    const x = g.h.x - e.x,
      z = g.h.z - e.z;
    const dx = x - w.x,
      dz = z - w.z;
    if (old - dt <= w.span && dt > 0) {
      // Interpolate both actors. Bound travel per test including lateral
      // movement and height, then refine the first contact to within 1 mm.
      const a = clamp((old - w.span) / dt),
        b = clamp(old / dt);
      const travel =
        (b - a) * (hypot(dx, dz) + (dt / w.span) * (w.id === 0 ? 2 * w.length * w.move.arc : 3.264));
      const steps = max(1, min(320, Math.ceil(travel / 0.029)));
      const frame = (k) => blade(w, phase(w, old - dt * k));
      const check = (edge, k) => {
        const x = w.x + dx * k,
          z = w.z + dz * k;
        return distance(w, edge, x, z) <= 1e-10 && visible(g, e, x, z);
      };
      for (let i = 0; i <= steps; i++) {
        let k = a + ((b - a) * i) / steps;
        let edge = frame(k);
        const block = cover(g, e, w, edge);
        if (!block && !check(edge, k)) continue;
        if (i > 0) {
          let lo = k - (b - a) / steps;
          for (let j = 0; j < 7; j++) {
            const mid = (lo + k) / 2,
              probe = frame(mid);
            if (check(probe, mid) || cover(g, e, w, probe)) {
              k = mid;
              edge = probe;
            } else lo = mid;
          }
        }
        return { time: dt * k, x: w.x + dx * k, z: w.z + dz * k, edge, block: cover(g, e, w, edge) };
      }
    }
    return null;
  }
  function advance(g, e, w, dt) {
    const old = w.t,
      hit = trace(g, e, w, dt);
    w.t -= dt;
    if (old > w.span && w.t <= w.span && dt > 0) g.emit("cutAir", { x: e.x, z: e.z, id: w.id });
    if (hit) return resolve(g, e, w, hit.edge, hit.x, hit.z, hit.block);
    w.x = g.h.x - e.x;
    w.z = g.h.z - e.z;
    if (w.t <= 1e-10) return resolve(g, e, w, blade(w, 1), w.x, w.z, null);
    return true;
  }
  const opened = (e) => e.opening > 0;
  function punish(e, source) {
    if (!opened(e) || !["blade", "art", "arrow", "spark", "riposte"].includes(source)) return false;
    e.opening = 0;
    e.turned = false;
    return true;
  }
  return { moves, start, phase, blade, reach, distance, sample, forecast, trace, advance, opened, punish };
})();
if (typeof module !== "undefined") module.exports = FrostThreat;
