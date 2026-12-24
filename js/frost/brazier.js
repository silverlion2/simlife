"use strict";
// The spring mortar is zeroed at the enemy's boots. The rear pivot,
// barrel length and the falling shell are also used by its visible rig.
const FrostBrazier = (() => {
  const Quake = typeof module !== "undefined" ? require("./quake") : FrostQuake;
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Road = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const Cave = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
  const { min, max, sin, cos, abs, hypot, atan2 } = Math;
  const pivot = { y: 1.033, z: -0.087 },
    tube = 0.431,
    ball = 0.108,
    gravity = 26.4;
  const pulse = 0.474,
    count = 3;
  const clamp = (t) => min(1, max(0, t));
  function solve(p, target) {
    const dx = target.x - p.x,
      dz = target.z - p.z;
    const range = hypot(dx, dz),
      bearing = range > 1e-8 ? atan2(dx, dz) : p.angle;
    const span = 0.33 + 0.033 * range;
    // Gravity changes the target height in the free-flight frame.
    // Subtracting a muzzle offset parallel to the bore preserves aim.
    const lift = ball + gravity * 0.5 * span * span - pivot.y;
    const angle = atan2(lift, range - pivot.z);
    const speed = (hypot(lift, range - pivot.z) - tube) / span;
    const reach = pivot.z + cos(angle) * tube;
    const start = {
      x: p.x + sin(bearing) * reach,
      z: p.z + cos(bearing) * reach,
      y: pivot.y + sin(angle) * tube,
    };
    return {
      angle,
      bearing,
      span,
      start,
      vx: sin(bearing) * cos(angle) * speed,
      vz: cos(bearing) * cos(angle) * speed,
      vy: sin(angle) * speed,
      x: target.x,
      z: target.z,
    };
  }
  const altitude = (s, t) => s.start.y + t * (s.vy - 0.5 * gravity * t);
  function point(s, age) {
    const t = min(s.span, max(0, age));
    return {
      x: s.start.x + t * s.vx,
      z: s.start.z + t * s.vz,
      y: altitude(s, t),
      vx: s.vx,
      vz: s.vz,
      vy: s.vy - t * gravity,
    };
  }
  // Intersect the expanded footprint, then check both ends of the
  // interval. A concave-down parabola cannot dip below either endpoint.
  function clears(s, x, z, w, d, height) {
    let low = 0,
      high = s.span;
    for (const [a, v, r] of [
      [s.start.x - x, s.vx, w + ball],
      [s.start.z - z, s.vz, d + ball],
    ]) {
      if (abs(v) < 1e-9) {
        if (abs(a) > r) return true;
        continue;
      }
      const t0 = (-r - a) / v,
        t1 = (r - a) / v;
      low = max(low, min(t0, t1));
      high = min(high, max(t0, t1));
      if (low > high) return true;
    }
    // The broad phase expanded the box by a *square* radius. The shell
    // is spherical. Bound the distance to the real top and side faces
    // over a subarc, bisecting only possible corner grazes. Any interval
    // under one hundredth of a millimetre counts as touching.
    const startX = s.start.x - x,
      startZ = s.start.z - z;
    const speed = hypot(s.vx, s.vz, max(abs(s.vy), abs(s.vy - s.span * gravity)));
    const rad = ball * ball;
    function separate(a, b) {
      const t = (a + b) * 0.5,
        half = (b - a) * 0.5;
      const dx = abs(startX + t * s.vx) - w,
        dz = abs(startZ + t * s.vz) - d;
      // Y is concave. Its minimum on an interval is at an endpoint.
      const dx0 = max(0, dx - half * abs(s.vx)),
        dz0 = max(0, dz - half * abs(s.vz));
      const dy0 = max(0, min(altitude(s, a), altitude(s, b)) - height);
      if (dx0 * dx0 + dy0 * dy0 + dz0 * dz0 > rad) return true;
      if (2 * half * speed < 0.00001) return false;
      const y = max(0, altitude(s, t) - height);
      if (max(0, dx) ** 2 + max(0, dz) ** 2 + y * y <= rad) return false;
      return separate(a, t) && separate(t, b);
    }
    return separate(low, high);
  }
  // The knight still needs sight of a victim. The beast can reach over
  // a beam or intact crate but never through a sealed room or a gate.
  function open(g, p, target) {
    const s = solve(p, target);
    if (Physics.training(g)) {
      for (const a of [...Physics.posts(g), ...(g.practice.freight || [])]) {
        if (a.hp === 0) continue;
        if (!clears(s, a.x, a.z, a.w, a.d, a.y)) return false;
      }
    }
    if (g.delve) {
      const m = g.delve.map,
        h = Cave.world * 0.5;
      const x0 = Cave.cell(min(s.start.x, s.x) - ball),
        x1 = Cave.cell(max(s.start.x, s.x) + ball);
      const z0 = Cave.cell(min(s.start.z, s.z) - ball),
        z1 = Cave.cell(max(s.start.z, s.z) + ball);
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          if (x < 0 || z < 0 || x >= Cave.N || z >= Cave.N) return false;
          const i = Cave.hash(x, z);
          if (Cave.free(m, i)) continue;
          const box = g.delve.freight?.find((a) => a.id === i && a.hp);
          const prop = box ? null : Cave.furnishing(m, i);
          const height = box?.y ?? prop?.height ?? Infinity;
          if (!clears(s, Cave.axis(x), Cave.axis(z), h, h, height)) return false;
        }
    }
    return true;
  }
  const floor = {
    stone: [0.207, 1, "石板"],
    earth: [0.243, 0.829, "泥地"],
    ash: [0.272, 0.687, "炉灰"],
    wood: [0.228, 0.893, "木板"],
    deck: [0.228, 0.893, "船板"],
    bronze: [0.174, 1.133, "铜板"],
    water: [0.268, 0.661, "浅水"],
    snow: [0.254, 0.741, "积雪"],
    ice: [0.185, 1.046, "冰面"],
  };
  function launch(g, p, cast, delay) {
    const s = solve(p, cast.end);
    const material = Road.paving(g, s.x, s.z) || "stone";
    const [duration, gain] = floor[material];
    return {
      ...s,
      age: 0,
      delay,
      count: 0,
      material,
      duration,
      gain,
      inner: 0,
      r: p.stats.radius,
      met: new Set(),
      over: false,
    };
  }
  const rim = (s, age = s.age) => {
    const u = (age - s.span) / pulse;
    return u < 0 || u >= count ? 0 : s.r * clamp(((u - Math.floor(u)) * pulse) / s.duration);
  };
  // The first and last step of a pulse almost always cover only part
  // of a simulation tick. Clip the victim's motion to that same window.
  function advance(g, dt, previous, strike) {
    const p = g.pet,
      s = p?.field;
    if (!s || g.town || g.result || !(dt > 0)) return;
    const skip = min(s.delay, dt);
    s.delay -= skip;
    const old = s.age;
    s.age += dt - skip;
    if (s.age < s.span - 1e-9) return;
    for (let i = 0; i < count; i++) {
      const fire = s.span + pulse * i;
      if (s.age < fire - 1e-9) break;
      if (old > fire + s.duration) continue;
      if (i >= s.count) {
        s.count = i + 1;
        s.met.clear();
        g.emit("pactBurn", { field: s, x: s.x, z: s.z, r: s.r, count: s.count, fire, material: s.material });
      }
      const a = clamp((skip + fire - old) / dt),
        b = clamp((skip + fire + s.duration - old) / dt);
      const from = clamp((old - fire) / s.duration),
        end = clamp((s.age - fire) / s.duration);
      const reached = [];
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield || s.met.has(e)) continue;
        const pt = Quake.crossing(s, previous?.get(e) ?? e, e, a, b, from, end);
        if (!pt || !g.clearSight(s, pt)) continue;
        reached.push({ e, pt });
      }
      reached.sort((a, b) => a.pt.at - b.pt.at);
      for (const { e, pt } of reached) {
        if (g.result || e.hp <= 0 || e.shield || s.met.has(e)) continue;
        const heat = {
          index: i + 1,
          material: s.material,
          radius: pt.radius,
          angle: pt.radius > 0.05 ? pt.angle : s.bearing,
          front: pt.front,
          at: fire + pt.at * s.duration,
        };
        const force = (i ? 0.242 : 0.94) * s.gain * (1 - 0.27 * clamp(pt.radius / s.r));
        if (strike(g, p, e, { x: s.x, z: s.z, heat }, force)) s.met.add(e);
      }
    }
    if (s.age >= s.span + (count - 1) * pulse + s.duration - 1e-8) {
      p.field = null;
      s.over = true;
    }
  }
  return {
    pivot,
    tube,
    ball,
    gravity,
    pulse,
    count,
    solve,
    point,
    open,
    clears,
    floor,
    launch,
    advance,
    rim,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBrazier;
