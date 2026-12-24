"use strict";
// Two finite shield faces in the horizontal slice through their bosses.
// resolve() runs after AI movement. It owns neither attack rolls nor HP.
const FrostShieldRush = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const E = typeof module !== "undefined" ? require("./edging") : FrostEdging;
  const B = typeof module !== "undefined" ? require("./bulwark") : FrostBulwark;
  const { sin, cos, abs, hypot, min, max, sqrt } = Math;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const smooth = B.smooth;
  // Width at the contact height, horizontal convexity, distance from
  // the grip board to the raised enamel / relief. Metres, before IK.
  const plates = [
    { w: 0.34, curve: 0.128, cap: 0.275 },
    { w: 0.528, curve: 0.161, cap: 0.302 },
    { w: 0.365, curve: 0.194, cap: 0.369 },
  ];
  const home = 0.904,
    extended = 1.129;
  const freeHand = (id) => id < 3 || id === 4;
  function face(skin, z = home, edging = 0) {
    const shape = plates[skin] || plates[0];
    return { x: 0.073, y: 1.327, z, ...shape, w: shape.w + E.spread(skin, edging), fold: 0, back: 0 };
  }
  // Project a facing arc onto a candidate normal. In local coordinates
  // the support of z=tip-curve*u*u, x=centre+width*u is a clamped maximum.
  function support(s, c, p, x, z) {
    const forward = x * s + z * c,
      right = x * c - z * s;
    const u = forward > 1e-8 ? clamp((p.w * right) / (2 * p.curve * forward), -1, 1) : right < 0 ? -1 : 1;
    const across = p.x + p.w * u,
      reach = p.z - p.curve * u * u;
    return { x: across * c + reach * s, z: reach * c - across * s, u };
  }
  // Find the common normal. With a fixed forward component, increasing
  // the tangential component moves the two extrema monotonically past
  // one another. At a rim there may be no common slice at all.
  function pair(h, f, e) {
    const dx = e.x - h.x,
      dz = e.z - h.z;
    if (dx * dx + dz * dz > 6.25 || !B.ready(e)) return null;
    const g = P.shieldFrame(e);
    const a = sin(h.angle),
      b = cos(h.angle),
      c = sin(g.angle),
      d = cos(g.angle);
    if (a * c + b * d > -0.465 || dx * a + dz * b < 0.52 || dx * c + dz * d > -0.469) return null;
    // A weapon can find a recess to either side of the raised ornament.
    // Two broad boards touch the boss first. The rim stays in place.
    const relief = P.shields[e.buckler.zone].relief * P.guardScale(e);
    g.z += relief;
    g.curve += relief;
    // Hold the projection along the knight's extension axis fixed.
    // depth / push then exactly matches the distance the grip must yield.
    const nx = a,
      nz = b;
    let lo = -4,
      hi = 4;
    for (let i = 0; i < 18; i++) {
      const t = (lo + hi) * 0.5;
      const x = nx + t * nz,
        z = nz - t * nx;
      const A = support(a, b, f, x, z),
        E = support(c, d, g, -x, -z);
      const gapX = A.x - dx - E.x,
        gapZ = A.z - dz - E.z;
      const lateral = gapX * nz - gapZ * nx;
      if (abs(lateral) < 0.00004 || i === 17) {
        const scale = 1 / sqrt(1 + t * t),
          ux = x * scale,
          uz = z * scale;
        const push = ux * a + uz * b;
        if (abs(lateral) > 0.002 || push < 0.24 || ux * c + uz * d > -0.24 || ux * dx + uz * dz < 0.32)
          return null;
        return {
          depth: ux * gapX + uz * gapZ,
          nx: ux,
          nz: uz,
          push,
          side: E.u,
          own: A.u,
          x: e.x + E.x,
          y: clamp((f.y + g.y) * 0.5, g.y - g.h * 0.7, g.y + g.h * 0.7),
          z: e.z + E.z,
        };
      }
      if (lateral > 0) hi = t;
      else lo = t;
    }
    return null;
  }
  // Only raised, opposed shields take part. A late input, held attack,
  // dash, dead foe or line of sight through a column never spends a guard.
  function find(g, f, tolerance) {
    let pick = /** @type {{e:any,hit:NonNullable<ReturnType<typeof pair>>}|null} */ (null);
    for (const e of g.enemies) {
      if (!e.buckler || e.shield || e.anchor || (g.delve && !e.awake)) continue;
      const hit = pair(g.h, f, e);
      if (!hit || hit.depth < -tolerance || (pick && hit.depth <= pick.hit.depth)) continue;
      if (!g.clearSight(g.h, e)) continue;
      pick = { e, hit };
    }
    return pick;
  }
  function mount(g, id) {
    if (!freeHand(id)) return null;
    const skin = g.s.equip[9]?.imprint?.skin || 0;
    const front = face(skin, 0.739, E.worn(g));
    const target = find(g, front, 0.629);
    if (!target) return null;
    fold(front, target.hit);
    return { id, skin, front, age: 0, stroke: -1, start: 0 };
  }
  function available(g) {
    const a = g.art,
      r = a.press;
    if (
      !r ||
      r.stroke >= 0 ||
      a.recoil > 0 ||
      a.guard < 0.124 ||
      g.h.dash > 0 ||
      g.h.hp <= 0 ||
      g.result ||
      g.town ||
      a.held ||
      a.assault ||
      g.evading > 0
    )
      return false;
    return !!find(g, face(r.skin, extended, E.worn(g)), 0);
  }
  function start(g) {
    if (!available(g)) return false;
    const r = g.art.press;
    r.stroke = 0;
    g.art.guard = max(g.art.guard, 0.156);
    r.start = r.front.z;
    g.h.cd[0] = max(g.h.cd[0], 0.42);
    g.emit("shieldDrive", g.h);
    return true;
  }
  // Armour and block rolls influence the impulse without rolling passive
  // block a second time. An oblique blow trades pressure for a glancing push.
  function strength(stats) {
    return Math.round(
      52 + 48 * stats.block + min(18, sqrt(max(0, stats.armor)) * 2.75) + 0.275 * clamp(stats.m.force, 0, 72),
    );
  }
  function release(g, r, target) {
    const h = g.h,
      a = g.art,
      f = r.front;
    const k = target?.hit;
    const angle = k ? Math.atan2(k.nx, k.nz) : h.angle;
    const delta = angle - h.angle,
      side = sin(delta);
    const load = k ? clamp(0.94 + 0.24 * k.push - 0.12 * abs(k.side), 0.52, 1.24) : 0.178;
    a.press = null;
    a.guard = 0;
    a.recoil = 0.238;
    a.block = {
      id: r.id,
      shield: r.skin,
      angle: Math.atan2(side, cos(delta)),
      side,
      rise: 0,
      strong: false,
      load,
      space: f.z,
      missile: false,
      boss: false,
      x: k?.x ?? h.x,
      z: k?.z ?? h.z,
      press: f,
    };
    if (!k) return;
    const e = target.e;
    const incidence = clamp(k.push * (1 - 0.295 * k.own * k.own - 0.15 * k.side * k.side), 0.326, 1);
    const loss = Math.round(strength(g.attributes) * incidence);
    const mass = P.profile(g, e)[1],
      body = P.profile(g, h)[1];
    const impulse = (3.93 + min(2.91, loss * 0.029)) * (0.55 + 0.45 * incidence);
    const kick = (impulse / body) * 0.465;
    h.knockX = (h.knockX || 0) - k.nx * kick;
    h.knockZ = (h.knockZ || 0) - k.nz * kick;
    P.kick(h, angle + Math.PI, kick * 0.359, side * 0.3, -0.098, body);
    B.bash(g, e, { ...k, angle, speed: impulse / mass }, loss);
  }
  // Share the overlap between the feet. If a wall absorbs one share,
  // give the unused distance to the free opponent without crossing it.
  function settle(g, e, p, dt) {
    const h = g.h;
    const depth = min(max(0, p.depth - 0.001), dt * 5.19);
    if (depth <= 0) return;
    const a = P.profile(g, h)[1],
      b = P.profile(g, e)[1];
    const move = (u, d) => {
      const x = u.x,
        z = u.z;
      g.moveBy(u, p.nx * d, p.nz * d);
      return abs((u.x - x) * p.nx + (u.z - z) * p.nz);
    };
    const travel = move(h, (-depth * b) / (a + b));
    const rest = depth - travel;
    const left = rest - move(e, rest);
    if (left > 0.0001) move(h, -left);
  }
  // During a point-blank raise the available distance is shorter than
  // the forearm. Bring the elbow around the side while the feet settle.
  function fold(f, hit) {
    const depth = hit ? max(0, hit.depth) / hit.push : 0;
    f.fold = smooth(depth / 0.39);
    f.back = depth + 0.035 * f.fold;
  }
  function hold(g, r, target, dt) {
    if (target) settle(g, target.e, target.hit, dt);
    fold(r.front, target ? pair(g.h, r.front, target.e) : null);
  }
  function resolve(g, dt) {
    const a = g.art;
    let r = a.press;
    if (!(a.guard > 0) || g.h.dash > 0 || g.h.hp <= 0 || g.result || g.town || g.evading > 0) {
      a.press = null;
      return;
    }
    if (a.block?.endure && a.recoil > 0) return;
    // A guard may have been raised before the opponent raised theirs.
    // Do not snap a raised edge down onto a newly approaching boss.
    if (!r && (a.brace?.high || a.brace?.level > 0)) return;
    if (!r) r = a.press = mount(g, g.s.equip[0]?.imprint?.skin || 0);
    if (!r) return;
    r.age += dt;
    const f = r.front;
    if (r.stroke < 0) {
      f.z = 0.739 + (home - 0.739) * smooth(r.age / 0.108);
      const target = find(g, f, 0);
      hold(g, r, target, dt);
      return;
    }
    r.stroke += dt;
    const tuck = 0.751;
    f.z =
      r.stroke < 0.046
        ? r.start + (tuck - r.start) * smooth(r.stroke / 0.046)
        : tuck + (extended - tuck) * smooth((r.stroke - 0.046) / 0.079);
    const target = find(g, f, 0.0001);
    if (
      r.stroke < 0.046 - 1e-7 ||
      (r.stroke < 0.115 && target && f.z - target.hit.depth / target.hit.push < 0.738)
    ) {
      if (r.stroke >= 0.046) f.z = tuck;
      hold(g, r, find(g, f, 0), dt);
      return;
    }
    if (target) {
      const { hit } = target;
      // Stop the boss at first contact even when the short extension
      // fits into a single simulation step.
      f.z = clamp(f.z - hit.depth / hit.push, 0.35, extended);
      fold(f, null);
      release(g, r, target);
    } else {
      fold(f, null);
      if (r.stroke >= 0.125) release(g, r, null);
    }
  }
  return { face, pair, freeHand, mount, available, start, strength, resolve };
})();
if (typeof module !== "undefined") module.exports = FrostShieldRush;
