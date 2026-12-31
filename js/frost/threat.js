"use strict";
// An enemy commits to a bearing and an edge, not to a target. Coordinates
// are metres from its stance, the forward axis is +Z. The projection drawn
// on the floor contains every standing knight the edge can reach.
const FrostThreat = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const { min, max, sin, cos, sqrt, abs, hypot, atan2 } = Math;
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(x, hi));
  const ease = (x) => x * x * (3 - 2 * x);
  const moves = [
    { name: "斧扫", width: 0.093, arc: 1.068, span: 0.129, duration: 0.367, opening: 0.63, arm: 1 },
    { name: "劈斩", width: 0.146, arc: 0, span: 0.147, duration: 0.425, opening: 0.776, arm: 2 },
    { name: "突刺", width: 0.046, arc: 0, span: 0.126, duration: 0.336, opening: 0.529, arm: 0 },
  ];
  // A giant spells out one attack before it turns its feet. Widths
  // describe the steel's rounded ends in metres. Range includes the
  // final contact with a standing knight.
  const lords = [
    {
      name: "棘冠横扫",
      hint: "退到斧外或绕到背后",
      width: 0.151,
      arc: 1.168,
      span: 0.313,
      duration: 0.979,
      opening: 0.918,
      arm: 1,
      range: 3.372,
      damage: 24,
      load: 1.45,
      turn: 3.127,
      recovery: 1.216,
    },
    {
      name: "砧心落锤",
      hint: "横移让锤砸地",
      width: 0.248,
      arc: 0,
      span: 0.341,
      duration: 1.147,
      opening: 1.214,
      arm: 2,
      range: 3.567,
      damage: 31,
      load: 1.81,
      turn: 2.513,
      recovery: 1.381,
    },
    {
      name: "霜脊贯刺",
      hint: "向两侧让出剑线",
      width: 0.108,
      arc: 0,
      span: 0.236,
      duration: 0.846,
      opening: 0.826,
      arm: 0,
      range: 4.076,
      damage: 23,
      load: 1.371,
      turn: 3.635,
      recovery: 1.083,
    },
  ];
  // Armoured bosses may turn during the approach. The first commitment
  // to an edge, its impact and the resulting opening all plant the feet.
  // Spell casts have their own turn counter and keep their original order.
  function face(e, zone, direction, dt, enraged) {
    if (e.opening > 0 || e.swing > 0.038) return false;
    const da = direction - e.angle;
    const yaw = atan2(sin(da), cos(da));
    const limit = lords[zone].turn * dt * (enraged ? 1.19 : 1);
    const delta = clamp(yaw, -limit, limit);
    e.angle += delta;
    if (abs(yaw) - limit > 0.074) {
      e.walk += abs(delta) * 1.53;
      return false;
    }
    return true;
  }
  function challenge(g, e, enraged) {
    const id = g.vigil ? e.tutor : g.zone,
      move = lords[id];
    const speed = enraged ? 0.851 : 1;
    const t = move.duration * speed;
    const radius = P.profile(g, g.h)[0] + move.width;
    return {
      ranged: false,
      lord: true,
      id,
      move,
      angle: e.angle,
      t,
      max: t,
      range: move.range,
      radius,
      length: move.range - radius,
      span: move.span * speed,
      recovery: move.recovery * (enraged ? 0.887 : 1),
      x: g.h.x - e.x,
      z: g.h.z - e.z,
    };
  }
  function iron(w, q, s, a) {
    // A hook comes around at a constant distance. A hammer falls from
    // above the helm and its face touches the paving on a clean miss.
    // A narrow sword starts drawn back and travels the furthest.
    const sweep = w.id === 0,
      drop = w.id === 1;
    const y = sweep ? 1.579 - 0.527 * q : drop ? 3.832 - 3.302 * s : 1.378 - 0.143 * s;
    const l = w.length * (sweep ? 1 : drop ? 0.581 + 0.419 * min(1, s * 1.562) : 0.173 + 0.827 * s);
    const heel = max(0.38, l - (sweep ? 1.493 : drop ? 1.592 : 2.567));
    return { x: sin(a), z: cos(a), y, l, heel, a, q };
  }
  function start(g, e) {
    const id = e.tutor ?? e.province ?? (e.hollow != null ? 1 : g.zone === 1 ? 1 : g.zone === 2 ? 2 : 0);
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
    if (w.lord) return iron(w, q, s, a);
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
  const top = 1.598;
  // The test expands the knight by the radius of the blade. Project
  // that contact back onto the rounded crown before fitting armour.
  // The topmost point has no lateral offset, even at touching range.
  function landing(g, w, b, normal) {
    const h = g.h;
    const [r, , , cap, width] = P.profile(g, h);
    const down = w.id === 1 ? clamp((b.y - top) / w.radius) : 0;
    const horizontal = sqrt(max(0, 1 - down * down));
    const distance = min(r, width) * horizontal;
    return {
      x: h.x - sin(normal) * distance,
      y: down ? top + down * r : clamp(b.y, 0.511, cap + 0.266),
      z: h.z - cos(normal) * distance,
      down,
    };
  }
  function distance(w, b, x, z) {
    const d = clamp(b.x * x + b.z * z, b.heel, b.l);
    const vertical = max(0, 0.418 - b.y, b.y - top);
    return (x - b.x * d) ** 2 + (z - b.z * d) ** 2 + vertical ** 2 - w.radius ** 2;
  }
  function sample(w, b, x, z) {
    const d = clamp(b.x * x + b.z * z, b.heel, b.l);
    return { x: b.x * d, y: b.y, z: b.z * d, a: b.a, q: b.q };
  }
  function cover(g, e, w, b) {
    if (!g.range && !g.vigil && !g.delve && !P.training(g)) return null;
    const to = { x: e.x + b.x * b.l, z: e.z + b.z * b.l };
    const hit = P.obstacle(g, e, to, w.move.width);
    if (!hit) return null;
    // Sweep the haft too. A cleaver raised above a barricade can still
    // hit its top with the handle, close to the attacker's wrist.
    const height = 1.205 + (b.y - 1.205) * clamp(hypot(hit.x - e.x, hit.z - e.z) / b.l);
    if (hit.height + w.move.width < min(b.y, height)) return null;
    return hit;
  }
  function resolve(g, e, w, b, x, z, block, board, at) {
    const mark = sample(w, b, x, z);
    if (board) {
      mark.x = b.x * board.reach;
      mark.z = b.z * board.reach;
    }
    if (block) {
      mark.x = block.x - e.x;
      mark.z = block.z - e.z;
      mark.y = min(b.y, block.height - 0.034);
    }
    const struck = !block && (!!board || distance(w, b, x, z) <= 1e-9) && visible(g, e, x, z);
    if (!struck && !block) {
      mark.x = b.x * b.l;
      mark.z = b.z * b.l;
    }
    const p = { x: e.x, z: e.z, angle: w.angle, range: w.range, mark, wind: w, struck, blocked: !!block };
    e.wind = null;
    e.swing = 0.32;
    e.cool = w.recovery ?? 1.037;
    // The hammer continues to the stones after a miss. Debris and
    // rebound are cosmetic. Neither carries a second damage volume.
    if (w.lord && w.id === 1 && !block && !struck) {
      P.clash(
        g,
        { x: e.x + mark.x, z: e.z + mark.z, height: 0.171, material: "stone" },
        w.angle,
        w.move.arm,
        true,
        true,
      );
      P.kick(e, w.angle + Math.PI, 0.936, 0.122, 0.517, P.profile(g, e)[1]);
    }
    g.emit("counter", p);
    if (block) P.clash(g, block, b.a, w.move.arm, w.id === 1, true);
    else if (struck) {
      // Keep the attacking unit as the origin so the existing guard,
      // counter and on-hit rules still see its mass and remaining health.
      const normal = atan2(x - mark.x, z - mark.z);
      e.striking = {
        board,
        landing: landing(g, w, b, normal),
        id: w.id,
        load: w.move.load ?? 1,
        normal,
        angle: b.a,
        y: b.y,
      };
      try {
        g.hurt(w.move.damage ?? 10, e, "claw", undefined, at);
      } finally {
        delete e.striking;
      }
    } else if (!g.protectedAt(at) && hypot(x, z) < w.range + 1.241 && visible(g, e, x, z)) {
      e.opening = w.move.opening;
      g.tally.openings++;
      g.emit("opening", e);
    }
    return true;
  }
  const visible = (g, e, x, z) => (!g.vigil && !g.delve && !P.training(g)) || g.clearSight(e, { x: e.x + x, z: e.z + z });
  // A view may ask where a *stationary* knight would meet a future edge.
  // This is only a hint for fitting the grip to the raised shield. Recheck
  // against the actual interval of movement before ever applying damage.
  function forecast(g, e, w) {
    const x = g.h.x - e.x,
      z = g.h.z - e.z;
    if (g.art?.brace?.raised && w.t > 0) {
      const hit = trace(g, e, { ...w, x, z }, w.t);
      if (!hit || hit.block || g.h.inv > hit.time) return null;
      const edge = hit.edge,
        mark = sample(w, edge, x, z);
      if (hit.board) {
        mark.x = edge.x * hit.board.reach;
        mark.z = edge.z * hit.board.reach;
      }
      return { eta: hit.time, edge, mark, normal: atan2(x - mark.x, z - mark.z), board: hit.board };
    }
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
      for (let j = 0; j < (w.id === 1 ? 16 : 7); j++) {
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
  function bodyTrace(g, e, w, dt) {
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
        (b - a) *
        (hypot(dx, dz) +
          (dt / w.span) *
            (w.id === 0 ? 2 * w.length * w.move.arc + (w.lord ? 0.726 : 0) : w.lord ? 5.719 : 3.264));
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
          // A shield rim and a helmet can arrive within microseconds.
          const timed = g.art?.guard || g.art?.guardUntil || g.protectedUntil;
          const refine = timed ? 22 : g.art?.brace?.raised || w.id === 1 ? 16 : 7;
          for (let j = 0; j < refine; j++) {
            const mid = (lo + k) / 2,
              probe = frame(mid);
            if (check(probe, mid) || cover(g, e, w, probe)) {
              k = mid;
              edge = probe;
            } else lo = mid;
          }
        }
        return {
          time: dt * k,
          x: w.x + dx * k,
          z: w.z + dz * k,
          edge,
          block: cover(g, e, w, edge),
          board: undefined,
        };
      }
    }
    return null;
  }
  // Reuse the live body/obstacle horizon and stop a finite enemy edge
  // only if the moving shield arrives first. Undefined means a normal
  // tap, null means the held board was tested and the edge went past it.
  function priorPose(g) {
    const board = Face.frame(g);
    return board ? { angle: g.h.angle, board } : null;
  }
  function trace(g, e, w, dt, prior = /** @type {any} */ (null), guardFrom = 0) {
    const body = bodyTrace(g, e, w, dt);
    if (!g.art?.brace?.raised || !(dt > 0) || w.t - dt > w.span || !Face.frame(g)) return body;
    const first = max(guardFrom, clamp((w.t - w.span) / dt)),
      last = body ? body.time / dt : clamp(w.t / dt);
    if (first > last) return body ? { ...body, board: null } : null;
    const endX = g.h.x - e.x,
      endZ = g.h.z - e.z;
    const edgeAt = (k) => blade(w, phase(w, w.t - dt * k));
    // Maximum change per phase of the tip or heel. Smoothstep's
    // greatest slope is 1.5. The overhead edge extends as it descends.
    const speed =
      w.id === 0
        ? hypot(2 * w.length * w.move.arc, 0.55)
        : w.id === 1
          ? 1.5 * hypot(w.lord ? 3.302 : 1.735, w.length * (w.lord ? 0.419 * 1.562 : 0.424 * 1.933))
          : 1.5 * hypot(0.198, w.length * 0.843);
    const steel = Face.steel(
      g,
      w,
      prior,
      first,
      last,
      edgeAt,
      (speed * dt) / w.span,
      dt / w.span,
      w.x,
      w.z,
      endX,
      endZ,
    );
    if (!steel) return body ? { ...body, board: null } : null;
    const k = steel.fraction,
      x = w.x + (endX - w.x) * k,
      z = w.z + (endZ - w.z) * k;
    if (!visible(g, e, x, z)) return body ? { ...body, board: null } : null;
    const block = cover(g, e, w, steel.edge);
    return { time: dt * k, x, z, edge: steel.edge, block, board: block ? null : steel.stop };
  }
  function advance(g, e, w, dt, prior = /** @type {any} */ (null)) {
    const old = w.t,
      start = g.time - dt,
      hit = trace(g, e, w, dt, prior, g.guardStart(start, dt));
    w.t -= dt;
    if (old > w.span && w.t <= w.span && dt > 0)
      g.emit("cutAir", { x: e.x, z: e.z, id: w.id, lord: !!w.lord });
    if (hit) return resolve(g, e, w, hit.edge, hit.x, hit.z, hit.block, hit.board, start + hit.time);
    w.x = g.h.x - e.x;
    w.z = g.h.z - e.z;
    if (w.t <= 1e-10) return resolve(g, e, w, blade(w, 1), w.x, w.z, null, undefined, start + old);
    return true;
  }
  const opened = (e) => e.opening > 0;
  function punish(e, source) {
    if (!opened(e) || !["blade", "art", "arrow", "spark", "riposte"].includes(source)) return false;
    e.opening = 0;
    e.turned = false;
    return true;
  }
  return {
    moves,
    lords,
    face,
    challenge,
    start,
    phase,
    blade,
    reach,
    distance,
    sample,
    landing,
    forecast,
    priorPose,
    trace,
    advance,
    opened,
    punish,
  };
})();
if (typeof module !== "undefined") module.exports = FrostThreat;
