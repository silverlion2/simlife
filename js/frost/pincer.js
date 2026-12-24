"use strict";
// The crab's inner skeleton is built at shore scale. A bonded one
// wears the same shell at a second, smaller scale. Local coordinates
// below are also the mesh generator's mount points and serrations.
const FrostPincer = (() => {
  const { sin, cos, min, max, hypot, atan2, abs, PI } = Math;
  const clamp = (u, lo = 0, hi = 1) => max(lo, min(hi, u));
  const ease = (x) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const shore = 0.494,
    bond = 0.631,
    size = shore * bond;
  const bulk = (d) => (d < 0 ? 1.238 : 1.133);
  const elbow = (d) => [1.051 * d, -0.237, 0.644];
  const wrist = (d) => [1.038 * d, 0.128, 0.47];
  const hinge = [0, 0.126, 0.74];
  const tip = [0, -0.175, 1.64],
    hook = [0, -0.153, 0.986];
  const teeth = [tip, hook];
  for (let i = 5; i >= 0; i -= 2) {
    const z = 0.992 + i * 0.102,
      y = -0.148 - 0.091 * sin(i * 0.491);
    teeth.push(
      [0, y + 0.119 + 0.057 * (i % 2), z - 0.061],
      [0, y + 0.056 - 0.063 * ((i + 1) % 2), z - 0.759],
    );
  }
  // Apply XYZ Euler rotations in the same order as each Three joint.
  function transform(point, shift, a, k = 1) {
    const [x, y, z] = point;
    const sx = sin(a[0]),
      cx = cos(a[0]),
      sy = sin(a[1]),
      cy = cos(a[1]),
      sz = sin(a[2]),
      cz = cos(a[2]);
    const r = x * cz - y * sz,
      t = y * cz + x * sz;
    const h = cy * z - sy * r;
    return [
      shift[0] + k * (r * cy + sy * z),
      shift[1] + k * (cx * t - sx * h),
      shift[2] + k * (sx * t + cx * h),
    ];
  }
  function torso(k) {
    const press = ease((k - 0.31) / 0.34);
    const load = sin(PI * clamp((k - 0.352) / 0.648));
    return {
      at: [0, 1.278 + 0.125 * (1 - press) - 0.081 * load, 0.164 * press - 0.12 * (1 - press)],
      rot: [-0.073 - 0.058 * (1 - press) + 0.112 * load, -0.039 * load, 0],
    };
  }
  function pose(k, d) {
    // Cast to either side, then sweep and close asymmetrically.
    const delay = d > 0 ? 0.054 : 0;
    const drive = ease((k - 0.523 - delay) / 0.323);
    const brace = 1 - ease((k - 0.385 - delay) / 0.159);
    const fold = ease((k - 0.618 - (d > 0 ? 0.066 : 0)) / 0.257);
    const lift = sin(PI * drive);

    return {
      elbow: [
        -0.126 - 0.123 * lift + 0.053 * brace,
        d * (0.12 - 0.589 * drive + 0.57 * brace),
        d * (0.079 + 0.026 * lift),
      ],
      wrist: [0.034 - 0.098 * lift, -d * (0.048 + 0.342 * drive + 1.136 * brace), 0.12 * d],
      thumb: [-0.926 + 0.878 * fold + 0.52 * brace, 0, 0],
    };
  }
  function local(k, d, arm = pose(k, d), body = torso(k)) {
    return teeth.map((tooth, i) => {
      const t = i % 2 ? transform(tooth, hinge, arm.thumb) : tooth;
      const w = transform(t, wrist(d), arm.wrist, bulk(d));
      const a = transform(w, elbow(d), arm.elbow);
      const [x, y, z] = transform(a, body.at, body.rot);
      return { x: x * size, y: y * size, z: z * size };
    });
  }
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const direction = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const difference = (a, b) => atan2(sin(b - a), cos(b - a));
  const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const point = (t) => ({ x: t.x, z: t.z });
  const ready = (e) => e.hp > 0 && !e.shield;
  const radius = 0.037;
  const volume = (g, e) => {
    const [r, , , , width] = Physics.profile(g, e);
    return e.creature ? r : min(width, r);
  };
  // A pair is only an aiming suggestion. Damage never comes from a
  // distance check against the centre. Turn across an exposed front
  // rather than trying to reach an enemy behind a nearer opponent.
  function plan(g, p, focus, clear) {
    const face = direction(p, focus);
    let x = focus.x,
      z = focus.z,
      angle = face,
      partner = null;
    let width = 0,
      best = Infinity;
    for (const e of g.enemies) {
      if (e === focus || !ready(e)) continue;
      const gap = dist(focus, e);
      if (gap < 0.46 || gap > p.stats.radius || !clear(g, p, e)) continue;
      const across = direction(focus, e);
      const a = across + ((sin(across - face) > 0 ? -1 : 1) * PI) / 2;
      const turn = abs(difference(face, a));
      if (turn > 1.07) continue;
      const score = turn + 0.417 * abs(gap - 1.329);
      if (score >= best) continue;
      best = score;
      angle = a;
      x = (focus.x + e.x) * 0.5;
      z = (focus.z + e.z) * 0.5;
      width = gap * 0.5;
      partner = e;
    }
    const approach = (x, z, yaw, radius) => {
      const range = clamp(radius, 0.333, 1.07) + 0.718 - max(0, width - 0.792) * 0.673;
      return { x: x - range * sin(yaw), z: z - range * cos(yaw) };
    };
    const r = volume(g, focus);
    if (partner) {
      const end = approach(x, z, angle, min(r, volume(g, partner)));
      if (clear(g, p, end) && clear(g, end, focus) && clear(g, end, partner))
        return { angle: face + difference(face, angle), end, paired: true };
      width = 0;
    }
    return { angle: face, end: approach(focus.x, focus.z, face, r), paired: false };
  }
  function lock(g, p, c, clear) {
    const path = plan(g, p, p.target, clear);
    const from = point(p);
    const d = dist(path.end, p);
    c.start = from;
    c.end = path.end;
    c.span += max(0, d - 2.5) * 0.078;
    p.angle = path.angle;
    const q = (p.claws = {
      from,
      to: path.end,
      angle: path.angle,
      paired: path.paired,
      span: c.span,
      k: 0,
      release: 0,
      contacts: [null, null],
      struck: new Set(),
    });
    return q;
  }
  const count = 60;
  const samples = [-1, 1].map((d) => Array.from({ length: count + 1 }, (_, i) => local(i / count, d)));
  const travel = (k) => ease(k / 0.409);
  function advance(g, p, c, active, dt, whole) {
    if (whole <= 0 || c.active <= active) return;
    const q = p.claws;
    const first = active / c.span,
      last = c.active / c.span;
    const d = travel(last) - travel(first);
    const before = point(p);
    const start = 1 - dt / whole;
    if (!q.stopped && d > 0) {
      g.moveBy(p, (q.to.x - q.from.x) * d, (q.to.z - q.from.z) * d);
      p.walk += 4.977 * dist(before, p);
    }
    for (const mark of q.contacts) if (mark) mark.age += c.active - active;
    q.k = last;
    p.pinch = { first, last, before, start, end: start + (c.active - active) / whole };
  }
  function relax(p, dt) {
    const q = p.claws;
    q.release += dt;
    for (const mark of q.contacts) if (mark) mark.age += dt;
    if (q.release >= 0.224) p.claws = null;
  }
  // One motion history for both pincers, including a partial first
  // tick and the final fraction of the tick where they close.
  function frame(q, d, p, t) {
    const { first, last, start, end, before } = p.pinch;
    const progress = travel(t) - travel(first),
      span = travel(last) - travel(first);
    const u = (t - first) / (last - first);
    const a = span > 1e-9 ? progress / span : u;
    const x = q.stopped ? p.x : mix(before.x, p.x, a),
      z = q.stopped ? p.z : mix(before.z, p.z, a);
    const curved = samples[d > 0 ? 1 : 0][t * count] || local(t, d);
    const s = sin(q.angle),
      c = cos(q.angle);
    const points = curved.map((v) => ({ x: x + c * v.x + s * v.z, y: v.y, z: z - s * v.x + c * v.z }));
    return { t, x, z, fraction: mix(start, end, u), points };
  }
  function touch(g, e, old, a, b, d, q) {
    const u = C.between(old, e, a.fraction),
      v = C.between(old, e, b.fraction);
    const size = volume(g, e),
      r = size + radius,
      top = Physics.profile(g, e)[3];
    const sn = sin(q.angle),
      cs = cos(q.angle);
    let first = /** @type {any} */ (null);
    for (let i = 0; i < a.points.length; i++) {
      const l = a.points[i],
        h = b.points[i];
      const t = e.creature ? Physics.spineSweep(e, l, h, u, v, r) : C.capsule(l, h, u, v, r);
      if (t > 1 || (first && t >= first.t) || mix(l.y, h.y, t) > top + radius) continue;
      const target = C.between(u, v, t);
      const x = mix(l.x, h.x, t),
        z = mix(l.z, h.z, t);
      const dx = x - target.x,
        dz = z - target.z;
      const offset = e.creature ? Physics.toSpine(e, dx, dz, target.angle) : { x: dx, z: dz };
      const normal = atan2(-offset.x, -offset.z);
      const length = hypot(h.x - l.x, h.z - l.z);
      const angle = length < 0.0001 ? q.angle : atan2(h.x - l.x, h.z - l.z);
      const root = { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) };
      if (!g.clearSight(root, { x, z }) || !g.clearSight(root, e)) continue;
      const landing = {
        x: x - offset.x - sin(normal) * size,
        z: z - offset.z - cos(normal) * size,
        y: mix(l.y, h.y, t),
      };
      const span = (b.t - a.t) * q.span;
      const face = sin(angle) * sn + cos(angle) * cs;
      const load = clamp(0.921 + (0.014 * length) / span + 0.101 * face, 0.934, 1.171);
      const contact = { d, part: i, phase: mix(a.t, b.t, t), normal, landing, angle, load, age: 0 };
      first = { e, root, t, contact };
    }
    return first;
  }
  function find(g, p, d, prior, clear) {
    const q = p.claws;
    const { first, last } = p.pinch;
    // Retracted during launch. Begin checking before reaching the
    // target so a shield bearer in the way receives the blow.
    if (last <= first) return;
    let a = frame(q, d, p, first);
    for (let j = Math.floor(first * count) + 1; j <= Math.ceil(last * count); j++) {
      const b = frame(q, d, p, min(last, j / count));
      let hit = /** @type {any} */ (null);
      for (const e of g.enemies) {
        if (!ready(e)) continue;
        const old = prior?.get(e) || e;
        if (dist(a, e) > 4 + dist(b, a) + dist(old, e)) continue;
        const found = touch(g, e, old, a, b, d, q);
        if (!found || (hit && found.t >= hit.t) || !clear(g, found.root, e)) continue;
        hit = found;
      }
      if (hit) return hit;
      a = b;
    }
  }
  function collide(g, prior, clear, strike) {
    const p = g.pet,
      q = p.claws;
    const found = [];
    for (let j = 0; j < 2; j++) {
      if (q.contacts[j]) continue;
      const hit = find(g, p, j ? 1 : -1, prior, clear);
      if (hit) found.push(hit);
    }
    found.sort((a, b) => a.contact.phase - b.contact.phase);
    // An intervening body can stop a running charge. Re-evaluate the
    // other jaw on the shortened path for the rest of this tick.
    if (found[0] && !q.stopped && found[0].contact.phase < 0.409) {
      const { root, contact } = found[0];
      q.stopped = true;
      p.x = root.x;
      p.z = root.z;
      const step = p.pinch;
      step.start = mix(step.start, step.end, (contact.phase - step.first) / (step.last - step.first));
      step.first = contact.phase;
      found.length = 1;
      if (!q.contacts[contact.d < 0 ? 1 : 0]) {
        const again = find(g, p, -contact.d, prior, clear);
        if (again) found.push(again);
      }
    }
    p.pinch = null;
    for (const { e, root, contact } of found) {
      if (g.result || !ready(e)) continue;
      q.contacts[contact.d > 0 ? 1 : 0] = contact;
      if (q.struck.has(e)) continue;
      const origin = { ...root, pincer: contact };
      if (strike(g, p, e, origin, 1.42 * contact.load)) q.struck.add(e);
    }
  }
  const panelCount = 9,
    arc = (2 * PI) / panelCount,
    guardTime = 0.422;
  // The ward is a circle of nine overlapping, curved vanes. Each
  // scale receives the same pressure pulse after a different delay.
  function shieldPoint(a, y) {
    const r = 0.792 - 0.371 * y * y;
    return [sin(a) * r, y, cos(a) * r - 0.792];
  }
  function form(g) {
    return { born: g.time, heading: g.h.angle, hit: null };
  }
  function spin(s, time) {
    return s.heading + 0.461 * (time - s.born);
  }
  function vane(s, j, time) {
    const h = s.hit;
    const angle = spin(s, h ? h.time : time) + j * arc;
    const rise = h ? 1 : ease((time - s.born) / 0.126);
    let k = 0,
      bend = 0,
      drop = 0,
      fade = 1,
      twist = 0;
    if (h) {
      const turns = difference(h.index * arc, j * arc) / arc;
      const gap = abs(turns);
      const since = time - h.time - gap * 0.034;
      const t = max(0, since);
      const wave = 1 / (1 + 0.68 * gap);
      k = since < 0 ? 0 : h.load * wave * (0.163 * cos(t * 38) * Math.exp(-12.15 * t));
      bend = 0.38 * wave * ease(t / 0.139);
      twist = 0.21 * turns * wave * sin(t * 19);
      drop = 0.391 * ease(t / 0.304);
      fade = 1 - ease((t - 0.057) / 0.221);
    }
    const r = 0.792 - k + drop * 0.45 + (1 - rise) * 0.192;
    return { angle, r, y: 0.963 - drop - 0.269 * (1 - rise), bend, twist, fade, rise, load: k };
  }
  function intercept(g, shield, origin, amount, total, capacity) {
    const u = g.h;
    const mark = origin?.striking?.landing ?? origin?.plume ?? origin?.entry;
    const source = mark?.x != null && mark?.z != null ? mark : origin;
    const approach = source && dist(u, source) > 0.012 ? direction(u, source) : u.angle;
    const q = difference(spin(shield, g.time), approach) / arc;
    const index = (Math.round(q) + panelCount) % panelCount;
    const offset = clamp(q - Math.round(q), -0.443, 0.443) * arc;
    const y = clamp((mark?.y ?? mark?.height ?? origin?.y ?? 1.037) - 0.963, -0.257, 0.244);
    const load = clamp(0.45 + (0.55 * amount) / capacity, 0.456, 1);
    const event = (shield.hit = { time: g.time, index, amount, total, load });
    const panel = vane(shield, index, g.time);
    const [x, , z] = shieldPoint(offset, y);
    const reach = panel.r + z,
      c = cos(panel.angle),
      s = sin(panel.angle);
    return {
      ...event,
      angle: panel.angle,
      offset,
      x: u.x + x * c + reach * s,
      z: u.z - x * s + reach * c,
      y: panel.y + y,
      normal: panel.angle + offset,
      partial: amount < total,
    };
  }
  return {
    panelCount,
    arc,
    guardTime,
    shieldPoint,
    form,
    vane,
    intercept,
    shore,
    bond,
    bulk,
    elbow,
    wrist,
    hinge,
    tip,
    hook,
    teeth,
    torso,
    pose,
    local,
    plan,
    lock,
    advance,
    relax,
    collide,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPincer;
