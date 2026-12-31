"use strict";
// A pounce commits to one lane. The two upper canines and opposing
// lower teeth move with the same neck, skull and jaw as the wolf rig.
// World motion and the moving knight are sampled on the same clock.
const FrostPounce = (() => {
  const { abs, cos, sin, min, max, hypot, atan2, PI } = Math;
  const clamp = (u) => max(0, min(1, u));
  const ease = (u) => u * u * (3 - 2 * u);
  const stride = (p, t) => min(ease(t), p.stop ?? 1);
  const mix = (a, b, t) => a + (b - a) * t;
  const neck = [0.211, 0.426],
    skull = [0.177, 0.326],
    hinge = [-0.172, 0.153];
  const radius = 0.088;
  // Each point lies inside a small cluster of teeth. Fur, ear tips,
  // the brass collar and long antlers do not apply a bite.
  const teeth = [
    [-0.096, -0.213, 0.55],
    [0.096, -0.213, 0.55],
    [-0.101, 0.067, 0.396],
    [0.101, 0.067, 0.396],
  ];
  // Use the same four tapered tips as the articulated mesh for
  // companion attacks. Hostile guard interception retains the wider
  // tooth clusters above, including the teeth on either side.
  const tips = [
    [-0.107, -0.236, 0.64],
    [0.107, -0.236, 0.64],
    [-0.107, 0.119, 0.438],
    [0.107, 0.119, 0.438],
  ];
  const clip = 0.278;
  const unload = (bite) => 1 - ease(clamp(bite.age / (clip * 0.76)));
  function pose(t, low = false) {
    const pre = 1 - clamp(t * 3.61),
      lift = sin(PI * t),
      rock = sin(2 * PI * t);
    // A short approach drives the breast forward, below the high
    // guard. Both curves agree at takeoff and at a clean landing.
    const duck = low ? lift : 0;
    return {
      h: 1.034 - 0.266 * pre + 0.36 * lift - 0.246 * duck,
      z: -0.088 * pre + 0.076 * lift,
      pitch: 0.147 * pre - 0.118 * rock + 0.026 * lift + 0.102 * duck,
      throat: -0.163 * pre + 0.129 * lift + 0.13 * duck,
      head: 0.132 - 0.064 * lift + 0.057 * rock - 0.113 * duck,
      mouth: 0.066 + 0.266 * pre + 0.568 * lift,
      lift,
      pre,
    };
  }
  function jaw(k, low = false, points = teeth) {
    const o = pose(k, low);
    let y = o.h,
      z = o.z,
      angle = o.pitch;
    const pivot = (yz, rot) => {
      y += yz[0] * cos(angle) - yz[1] * sin(angle);
      z += yz[0] * sin(angle) + yz[1] * cos(angle);
      angle += rot;
    };
    pivot(neck, o.throat);
    pivot(skull, o.head);
    const at = (i) => {
      const [x, a, b] = points[i];
      return { x, y: y + a * cos(angle) - b * sin(angle), z: z + a * sin(angle) + b * cos(angle) };
    };
    const top = [at(0), at(1)];
    pivot(hinge, o.mouth);
    return top.concat([at(2), at(3)]);
  }
  // Subdivide at fixed animation phases. Use exact times at the start
  // and end of a step. The short chords bound error without tying the
  // result to a monitor's refresh rate.
  const steps = 64;
  const path = (points) =>
    [false, true].map((low) => Array.from({ length: steps + 1 }, (_, j) => jaw(j / steps, low, points)));
  const curves = path(teeth),
    canines = path(tips);
  const reach = max(...curves.flat(2).map((q) => q.z)) + radius;
  // A player standing on the warning line can use the width of their
  // own body to judge a dodge. Shields may still intercept from outside.
  const spread = max(...teeth.map(([x]) => abs(x)));
  function lane(g, length, low = false) {
    const samples = curves[low ? 1 : 0];
    const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
    const cap = P.profile(g, g.h)[0] + radius;
    let near = Infinity,
      far = -Infinity;
    for (const [i, points] of samples.entries()) {
      const path = ease(i / steps) * length;
      for (const p of points) {
        near = min(near, path + p.z);
        far = max(far, path + p.z);
      }
    }
    return { near, far, width: cap + spread, cap };
  }
  const { snap, between, capsule } =
    typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  function trace(
    g,
    p,
    first,
    last,
    before,
    after,
    old,
    start,
    end,
    prey = /** @type {any} */ (null),
    scale = 1,
    launch = Infinity,
  ) {
    if (last <= first) return null;
    const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
    const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
    const sn = sin(p.angle),
      cs = cos(p.angle);
    const [body, , , cap, width] = P.profile(g, prey || g.h);
    // Aim at legs below the belt. A walking clearance radius includes
    // greaves and the swinging arms, but is too wide at the shin.
    const size = prey && !prey.creature ? Math.min(body, width) : body;
    const margin = (prey ? 0.014 : radius) * scale;
    const now = prey
      ? { x: prey.x, z: prey.z, angle: prey.angle || 0, board: undefined }
      : snap(g, launch + first * p.span);
    const prev = old ?? now;
    const origin = stride(p, first);
    const total = stride(p, last) - origin;
    const frame = (t) => {
      const k = (t - first) / (last - first);
      const h = between(prev, now, mix(start, end, k));
      const ratio = total > 1e-9 ? (stride(p, t) - origin) / total : k;
      const x = mix(before.x, after.x, ratio),
        z = mix(before.z, after.z, ratio);
      const f = (prey ? canines : curves)[p.low ? 1 : 0][t * steps] || jaw(t, p.low, prey ? tips : teeth);
      const points = f.map((q) => ({
        x: x + scale * (q.z * sn + q.x * cs),
        y: q.y * scale,
        z: z + scale * (q.z * cs - q.x * sn),
      }));
      return { t, x, z, h, points };
    };
    let a = frame(first);
    const lastIndex = Math.ceil(last * steps);
    for (let j = Math.floor(first * steps) + 1; j <= lastIndex; j++) {
      const b = frame(min(last, j / steps));
      let hit = /** @type {any} */ (null);
      const span = (b.t - a.t) * p.span;
      if (
        span > 1e-9 &&
        hypot(a.x - a.h.x, a.z - a.h.z) <=
          reach * scale +
            (prey ? size + 1.16 : 1.84) +
            hypot(b.h.x - a.h.x, b.h.z - a.h.z) +
            hypot(b.x - a.x, b.z - a.z)
      ) {
        const clock = launch + a.t * p.span;
        const guard = Face.release(g, clock, span);
        for (let i = 0; i < teeth.length; i++) {
          const v = a.points[i],
            w = b.points[i];
          const body = prey?.creature
            ? P.spineSweep(prey, v, w, a.h, b.h, size + margin)
            : capsule(v, w, a.h, b.h, size + margin);
          if (prey && (body > 1 || mix(v.y, w.y, body) > cap + margin)) continue;
          const vx = (w.x - v.x) / span,
            vz = (w.z - v.z) / span;
          let t = body;
          let board = /** @type {any} */ (b.h.board && t <= guard ? null : undefined);
          if (b.h.board && !g.protectedAt(g.time) && vx * sn + vz * cs > 0.001) {
            const slope = (w.y - v.y) / span;
            const plate = Face.flight(
              g,
              { x: v.x, z: v.z, vx, vz },
              a.h,
              span,
              radius,
              (d) => v.y + slope * d,
              abs(slope),
              min(guard, t),
              0,
              b.h,
              g.guardStart(clock, span),
            );
            if (plate) {
              t = plate.fraction;
              board = { ...plate.stop, stroke: 2, direction: p.angle, high: b.h.board.pitch < -0.32 };
            }
          }
          if (t > 1 || (hit && t > hit.time - 1e-8 && !(board && !hit.board && t <= hit.time + 1e-8)))
            continue;
          const x = mix(a.x, b.x, t),
            z = mix(a.z, b.z, t);
          const px = mix(v.x, w.x, t),
            pz = mix(v.z, w.z, t);
          const hx = mix(a.h.x, b.h.x, t),
            hz = mix(a.h.z, b.h.z, t);
          if (g.trail && !g.combatFloor(px, pz)) continue;
          // A stopped body can still project a canine through a trunk.
          if (g.range && !prey && P.obstacle(g, { x, z }, { x: px, z: pz }, margin)) continue;
          const offset = prey?.creature
            ? P.toSpine(prey, px - hx, pz - hz, between(a.h, b.h, t).angle)
            : { x: px - hx, z: pz - hz };
          const normal = atan2(-offset.x, -offset.z);
          if (prey && !g.clearSight({ x, z }, { x: px, z: pz })) continue;
          hit = {
            x,
            z,
            time: t,
            part: i,
            phase: mix(a.t, b.t, t),
            board,
            normal,
            landing: {
              x: (prey?.creature ? px - offset.x : hx) - sin(normal) * size,
              y: mix(v.y, w.y, t),
              z: (prey?.creature ? pz - offset.z : hz) - cos(normal) * size,
              down: 0,
            },
          };
        }
      }
      if (hit) return hit;
      a = b;
    }
    return null;
  }
  function note(
    g,
    result,
    prior,
    bite = /** @type {any} */ (null),
    block = /** @type {any} */ (null),
    distance = 0,
  ) {
    if (g.practice?.mode !== 4 || g.zone !== 0) return;
    const r = (g.practice.pounces ??= { total: 0, held: 0, last: null });
    r.total++;
    if (block && !block.exhausted) r.held++;
    r.last = {
      result,
      bite,
      stop: block?.stop,
      distance,
      loss: g.tally.taken - prior,
      paid: block?.paid || 0,
    };
    if (g.practice.started < 0) g.practice.started = g.time;
  }
  // A guard stops a pounce, even if it is too late for a riposte. Set
  // the wolf at the contact pose before hurt() can publish any effects.
  // A dash is free to pass through the entire leap.
  function advance(g, e, p, active, dt, whole, old, cool) {
    const sn = sin(p.angle),
      cs = cos(p.angle);
    const first = active / p.span,
      last = p.active / p.span;
    const before = { x: e.x, z: e.z };
    const d = (stride(p, last) - stride(p, first)) * p.length;
    g.moveBy(e, sn * d, cs * d);
    if (p.spent || !(whole > 0)) return false;
    const start = 1 - dt / whole,
      end = start + (p.active - active) / whole;
    const launch = g.time - dt - active;
    const hit = trace(g, p, first, last, before, e, old, start, end, null, 1, launch);
    if (!hit) {
      if (last >= 1) note(g, "避开", g.tally.taken);
      return false;
    }
    const taken = g.tally.taken;
    p.spent = true;
    const at = launch + hit.phase * p.span;
    if (g.protectedAt(at)) {
      const dodge = g.evadingAt(at);
      g.hurt(14, e, "claw", undefined, at);
      note(g, dodge ? "疾步" : "无敌", taken);
      return false;
    }
    e.x = hit.x;
    e.z = hit.z;
    p.active = hit.phase * p.span;
    e.hunt = null;
    e.cool = cool;
    const speed = (6 * hit.phase * (1 - hit.phase) * p.length) / p.span;
    const load = min(1.36, 0.883 + speed * 0.0168);
    const bite = (e.landingBite = {
      age: 0,
      phase: hit.phase,
      low: p.low,
      part: hit.part,
      load,
      held: false,
      angle: p.angle,
      across: hit.part % 2 ? 1 : -1,
    });
    const prior = g.art.block,
      passive = g.tally.blocked;
    e.striking = {
      bite,
      id: 2,
      load,
      angle: p.angle,
      normal: hit.normal,
      y: hit.landing.y,
      landing: hit.landing,
      board: hit.board,
    };
    try {
      g.hurt(14, e, "claw", undefined, at);
    } finally {
      delete e.striking;
    }
    const block = g.art.block !== prior ? g.art.block : null;
    bite.held = !!block;
    const result = block
      ? block.exhausted
        ? "力竭"
        : block.strong
          ? "架反"
          : block.endure
            ? "持盾"
            : "短架"
      : passive < g.tally.blocked
        ? "被动格挡"
        : hit.board === null
          ? "漏防"
          : "中招";
    note(g, result, taken, bite, block, hypot(hit.x - g.h.x, hit.z - g.h.z));
    if (e.hp <= 0) return true;
    e.swing = clip;
    const impulse = load * (block ? (block.strong ? 3.32 : block.exhausted ? 1.67 : 2.547) : 1.113);
    const recoil = p.angle + PI - (block?.side ?? sin(hit.normal - p.angle)) * 0.479;
    const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
    const mass = P.profile(g, e)[1];
    P.kick(e, recoil, impulse * 0.54, bite.across * 0.18, -0.354, mass);
    e.knockX = (e.knockX || 0) + sin(recoil) * impulse;
    e.knockZ = (e.knockZ || 0) + cos(recoil) * impulse;
    return true;
  }
  function settle(e, dt) {
    const b = e.landingBite;
    b.age += dt;
    e.cool = max(0, e.cool - dt);
    if (b.age >= clip) delete e.landingBite;
  }
  return {
    neck,
    skull,
    hinge,
    teeth,
    tips,
    radius,
    clip,
    unload,
    reach,
    lane,
    pose,
    jaw,
    snap,
    trace,
    advance,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPounce;
