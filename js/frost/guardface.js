"use strict";
// Armourer, character mesh and collision share the raised board's outline.
// Distances are metres from the grip board. Paint, jewels and the floating
// glint do not increase protection.
const FrostGuardFace = (() => {
  const Rush = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const Brace = typeof module !== "undefined" ? require("./brace") : FrostBrace;
  const { abs, min, max, sin, cos, sqrt, hypot, atan2 } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const outlines = [
    [
      [-0.34, 0.29],
      [0, 0.445],
      [0.34, 0.29],
      [0.31, -0.1],
      [0.19, -0.32],
      [0, -0.52],
      [-0.19, -0.32],
      [-0.31, -0.1],
    ],
    Array.from({ length: 24 }, (_, i) => [0.469 * sin((i * Math.PI) / 12), 0.469 * cos((i * Math.PI) / 12)]),
    [
      [-0.351, 0.439],
      [-0.299, 0.537],
      [0, 0.63],
      [0.299, 0.537],
      [0.351, 0.439],
      [0.34, -0.333],
      [0.231, -0.527],
      [0, -0.672],
      [-0.231, -0.527],
      [-0.34, -0.333],
    ],
  ];
  const outline = (skin) => outlines[skin] || outlines[0];
  const point = (skin, i, r, z) => {
    const edge = outline(skin),
      v = edge[i % edge.length];
    return [v[0] * r, v[1] * r, z];
  };
  const rings = [
    [1, 0.098],
    [0.946, 0.13],
    [0.819, 0.129],
    [0.786, 0.152],
    [0, 0.206],
  ];
  const crown = (r) => 0.06 + (1 - r) * 0.185;
  // Closest point on a triangle. Precompute the edges and cheap bounds
  // once, then reuse the query record across the whole sweep.
  function triangle(ax, ay, az, bx, by, bz, cx, cy, cz) {
    const lx = min(ax, bx, cx),
      hx = max(ax, bx, cx),
      ly = min(ay, by, cy),
      hy = max(ay, by, cy);
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      vx = cx - ax,
      vy = cy - ay,
      vz = cz - az;
    const uu = ux * ux + uy * uy + uz * uz,
      vv = vx * vx + vy * vy + vz * vz,
      uv = ux * vx + uy * vy + uz * vz;
    const det = uu * vv - uv * uv;
    return (p) => {
      if (p.x < lx - p.range || p.x > hx + p.range || p.y < ly - p.range || p.y > hy + p.range) return;
      const x = p.x - ax,
        y = p.y - ay,
        z = p.z - az;
      const a = x * ux + y * uy + z * uz,
        b = x * vx + y * vy + z * vz;
      const t0 = vv * a - uv * b,
        t1 = uu * b - uv * a;
      let r, s;
      if (t1 <= 0 && a >= 0 && a <= uu) {
        r = a / uu;
        s = 0;
      } else if (t0 <= 0 && b >= 0 && b <= vv) {
        r = 0;
        s = b / vv;
      } else if (a <= 0 && b <= 0) {
        r = s = 0;
      } else if (a >= uu && b - a <= uv - uu) {
        r = 1;
        s = 0;
      } else if (b >= vv && a - b <= uv - vv) {
        r = 0;
        s = 1;
      } else if (t0 + t1 >= det) {
        s = clamp((b - a + uu - uv) / (uu + vv - 2 * uv));
        r = 1 - s;
      } else {
        r = t0 / det;
        s = t1 / det;
      }
      const dx = ux * r + vx * s,
        dy = uy * r + vy * s,
        dz = uz * r + vz * s;
      const d = (x - dx) ** 2 + (y - dy) ** 2 + (z - dz) ** 2;
      const l = sqrt(d);
      if (l < p.distance) {
        p.distance = l;
        p.tx = ax + dx;
        p.ty = ay + dy;
        p.tz = az + dz;
      }
      const gap = l - p.radius;
      if (gap <= tolerance) return;
      // The nearest point gives a separating plane for this triangle.
      // Project the relative velocity onto it. An almost tangent graze
      // need not crawl forward at the full speed of the projectile.
      // The margin bounds the short forward difference used for velocity.
      const toward = ((dx - x) * p.dx + (dy - y) * p.dy + (dz - z) * p.dz) / l + p.margin;
      const rate = toward + sqrt(toward * toward + 2 * gap * p.accel);
      if (rate > 0) {
        p.jump = min(p.jump, (2 * gap) / rate);
        p.range = min(p.range, p.radius + p.speed * p.jump + tolerance);
      }
    };
  }
  function facets(skin) {
    const parts = [];
    const add = (a, b, c) => parts.push(triangle(...a, ...b, ...c));
    const edge = outline(skin);
    const bands = skin
      ? rings
      : [
          [1, crown(1)],
          [0, crown(0)],
        ];
    for (let i = 0; i < edge.length; i++) {
      for (let j = 1; j < bands.length; j++) {
        const [r, z] = bands[j - 1],
          [s, q] = bands[j];
        const a = point(skin, i, r, z),
          b = point(skin, i + 1, r, z);
        const c = point(skin, i, s, q);
        add(a, b, c);
        if (s) add(b, point(skin, i + 1, s, q), c);
      }
    }
    // Raised metal boss and the twelve points of the sun disc.
    const cap = Rush.face(skin).cap;
    const rim = [0.126, 0.164, 0.155][skin];
    const base = [0.219, 0.205, 0.194][skin];
    const lip = (a) => [rim * sin(a), rim * cos(a), base];
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        b = ((i + 1) * Math.PI) / 6;
      add(lip(a), lip(b), [0, 0, cap]);
      if (skin === 1) {
        const root = (u) => [0.418 * sin(u), 0.418 * cos(u), 0.13];
        add(root(a - 0.092), root(a + 0.092), [0.533 * sin(a), 0.533 * cos(a), 0.16]);
      }
    }
    return parts;
  }
  function rim(skin, x, y) {
    const edge = outline(skin);
    for (let i = 0; i < edge.length; i++) {
      const [ax, ay] = edge[i],
        [bx, by] = edge[(i + 1) % edge.length];
      const dx = bx - ax,
        dy = by - ay;
      // The shared outlines are clockwise. Include the projecting points
      // outside the ring in the edge reading.
      if (dy * (x - ax) - dx * (y - ay) < 0.052 * hypot(dx, dy)) return true;
    }
    return false;
  }
  const mesh = outlines.map((_, i) => facets(i));
  const tolerance = 1e-6;
  const wrap = (a) => atan2(sin(a), cos(a));
  // The YXZ angles and the board origin match the neutral and pressing
  // wrist poses. A two-handed weapon retains its short tap window.
  function frame(g) {
    const a = g.art;
    if (!a.brace?.raised || !(a.guard > 0) || a.press?.stroke >= 0) return null;
    const skin = g.s.equip[9]?.imprint?.skin || 0;
    const mount = a.press?.front;
    if (!mount)
      return {
        skin,
        x: 0.073,
        y: g.s.equip[0]?.imprint?.skin === 4 ? 1.345 : 1.316,
        z: 0.765,
        pitch: -0.071,
        roll: 0.051,
        yaw: 0,
      };
    const yaw = -0.396 * mount.fold,
      pitch = -0.062;
    const cap = mount.cap;
    return {
      skin,
      x: mount.x + 0.4 * mount.fold - cap * sin(yaw) * cos(pitch),
      y: mount.y + cap * sin(pitch),
      z: mount.z - mount.back - cap * cos(yaw) * cos(pitch),
      pitch,
      roll: 0.031,
      yaw,
    };
  }
  function local(p, x, y, z, pitch, roll) {
    const up = y * cos(pitch) + z * sin(pitch);
    p.x = x * cos(roll) + up * sin(roll);
    p.y = up * cos(roll) - x * sin(roll);
    p.z = z * cos(pitch) - y * sin(pitch);
    p.distance = Infinity;
  }
  // Sweep the centre of a spherical bolt against the actual closed
  // outline, using relative motion. Advance to the first possible contact
  // on any facet, accounting for a pivot and the descent of a low cast.
  function flight(g, o, prior, span, radius, height, slope, end = 1, bend = 0) {
    const now = frame(g),
      h = g.h;
    if (!now || end < 0) return null;
    const old = prior?.board?.skin === now.skin ? prior.board : now;
    const prev = prior || h;
    const x = o.x - prev.x,
      z = o.z - prev.z;
    const dx = o.vx * span + prev.x - h.x,
      dz = o.vz * span + prev.z - h.z;
    const distance = hypot(dx, dz);
    if (hypot(x, z) > 1.67 + distance) return null;
    const a = prev.angle ?? h.angle,
      turn = wrap(h.angle - a);
    const towards = atan2(-o.vx, -o.vz);
    const limit = Brace.form(now.skin).half;
    const q = wrap(towards - a);
    // Intersect the arc with this tick before inspecting the metal.
    let f = 0;
    if (abs(turn) < 1e-8) {
      if (abs(q) > limit) return null;
    } else {
      const p = (q - limit) / turn,
        r = (q + limit) / turn;
      f = max(f, min(p, r));
      end = min(end, max(p, r));
      if (f > end) return null;
    }
    const spin = now.yaw - old.yaw;
    const pitch = now.pitch - old.pitch,
      roll = now.roll - old.roll;
    const rightMove = now.x - old.x,
      depthMove = now.z - old.z,
      lift = now.y - old.y;
    const travel = hypot(distance, span * slope) + hypot(rightMove, depthMove, lift);
    const rotation = abs(turn) + abs(spin) + abs(pitch) + abs(roll);
    const reach =
      max(hypot(x, z), hypot(x + dx, z + dz)) +
      max(hypot(now.x, now.z), hypot(old.x, old.z)) +
      max(abs(height(0) - old.y), abs(height(span) - now.y)) +
      abs(now.y - old.y);
    // Bound the acceleration in shield space. The last two terms allow
    // the knight to translate and turn during the same time slice.
    const accel = bend * span * span + rotation * (2 * travel + rotation * reach);
    const p = {
      x: 0,
      y: 0,
      z: 0,
      distance: Infinity,
      tx: 0,
      ty: 0,
      tz: 0,
      dx: 0,
      dy: 0,
      dz: 0,
      radius,
      accel,
      margin: 0,
      jump: Infinity,
      speed: travel + rotation * reach,
      range: Infinity,
    };
    const ahead = { x: 0, y: 0, z: 0, distance: Infinity };
    const sections = mesh[now.skin];
    function sample(v, t) {
      const angle = a + turn * t,
        s = sin(angle),
        c = cos(angle);
      const yaw = old.yaw + spin * t;
      const right = (x + dx * t) * c - (z + dz * t) * s - old.x - rightMove * t;
      const depth = (x + dx * t) * s + (z + dz * t) * c - old.z - depthMove * t;
      const y = height(span * t) - old.y - lift * t;
      local(
        v,
        right * cos(yaw) - depth * sin(yaw),
        y,
        right * sin(yaw) + depth * cos(yaw),
        old.pitch + pitch * t,
        old.roll + roll * t,
      );
    }
    for (let iter = 0; iter < 48; iter++) {
      sample(p, f);
      if (p.z < -0.03) return null;
      const dt = min(0.0001, max(1e-9, 1 - f));
      sample(ahead, f + dt);
      p.dx = (ahead.x - p.x) / dt;
      p.dy = (ahead.y - p.y) / dt;
      p.dz = (ahead.z - p.z) / dt;
      p.margin = 0.5 * accel * dt + 1e-9;
      p.jump = Infinity;
      p.range = radius + p.speed * (end - f) + tolerance;
      for (const part of sections) part(p);
      if (p.distance <= radius + tolerance) {
        const w = Rush.face(now.skin).w;
        return {
          fraction: f,
          stop: {
            x: p.tx,
            y: p.ty,
            z: p.tz,
            side: clamp(p.tx / w, -1, 1),
            skin: now.skin,
            rim: rim(now.skin, p.tx, p.ty),
          },
        };
      }
      if (p.jump > end - f || !(p.jump > 0)) return null;
      f += p.jump;
    }
    return null;
  }
  return { outline, point, rings, crown, frame, flight };
})();
if (typeof module !== "undefined") module.exports = FrostGuardFace;
