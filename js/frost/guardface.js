"use strict";
// Armourer, character mesh and collision share the raised board's outline.
// Distances are metres from the grip board. Paint, jewels and the floating
// glint do not increase protection.
const FrostGuardFace = (() => {
  const E = typeof module !== "undefined" ? require("./edging") : FrostEdging;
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
  // A weapon edge is a segment swept by a finite radius. Its closest
  // point on a triangle is either a cap, an edge pair or a crossing of
  // the face. In particular, both ends can miss while the middle catches.
  function segmentEdge(a, b) {
    const x = a[0],
      y = a[1],
      z = a[2],
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    return (p) => {
      const rx = p.x - x,
        ry = p.y - y,
        rz = p.z - z;
      const flat = rx * p.ax + ry * p.ay + rz * p.az;
      const along = dx * p.ax + dy * p.ay + dz * p.az;
      const perp = d2 - along * along;
      const s = perp > 1e-14 ? clamp((rx * dx + ry * dy + rz * dz - flat * along) / perp) : 0;
      const reach = s * along - flat;
      if (reach <= 0 || reach >= p.length) return;
      const u = rx + reach * p.ax - s * dx,
        v = ry + reach * p.ay - s * dy,
        w = rz + reach * p.az - s * dz;
      const d = u * u + v * v + w * w;
      if (d >= p.distance * p.distance) return;
      p.distance = sqrt(d);
      p.tx = x + s * dx;
      p.ty = y + s * dy;
      p.tz = z + s * dz;
      p.at = reach;
    };
  }
  function wedge(a, b, c, cap) {
    const ab = segmentEdge(a, b),
      bc = segmentEdge(b, c),
      ca = segmentEdge(c, a);
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const lx = min(a[0], b[0], c[0]),
      hx = max(a[0], b[0], c[0]),
      ly = min(a[1], b[1], c[1]),
      hy = max(a[1], b[1], c[1]),
      lz = min(a[2], b[2], c[2]),
      hz = max(a[2], b[2], c[2]);
    return (p, q) => {
      const r = p.distance;
      if (p.lx > hx + r || p.hx < lx - r || p.ly > hy + r || p.hy < ly - r || p.lz > hz + r || p.hz < lz - r)
        return;
      const dot = nx * p.ax + ny * p.ay + nz * p.az;
      if (abs(dot) > 1e-12) {
        const rx = p.x - a[0],
          ry = p.y - a[1],
          rz = p.z - a[2];
        const d = -(nx * rx + ny * ry + nz * rz) / dot;
        if (d >= 0 && d <= p.length) {
          const x = rx + p.ax * d,
            y = ry + p.ay * d,
            z = rz + p.az * d;
          const s = nx * (y * vz - z * vy) + ny * (z * vx - x * vz) + nz * (x * vy - y * vx);
          const t = nx * (uy * z - uz * y) + ny * (uz * x - ux * z) + nz * (ux * y - uy * x);
          if (s >= 0 && t >= 0 && s + t <= nx * nx + ny * ny + nz * nz) {
            p.at = d;
            p.tx = x + a[0];
            p.ty = y + a[1];
            p.tz = z + a[2];
            p.distance = 0;
            return;
          }
        }
      }
      p.range = q.range = r;
      cap(p);
      if (p.distance < r) p.at = 0;
      q.distance = p.distance;
      cap(q);
      if (q.distance < p.distance) {
        p.distance = q.distance;
        p.tx = q.tx;
        p.ty = q.ty;
        p.tz = q.tz;
        p.at = p.length;
      }
      ab(p);
      bc(p);
      ca(p);
    };
  }
  const wedges = outlines.map(() => /** @type {Array<(p:any,q:any)=>void>} */ ([]));
  // The tower boss sits on a stepped forged collar. Use these radial
  // sections for both the shoulder of the casting and the centre stone.
  const collar = [
    [0.155, 0.193],
    [0.132, 0.211],
    [0.121, 0.224],
    [0.111, 0.228],
    [0.102, 0.319],
    [0.094, 0.333],
    [0.056, 0.335],
  ];
  const rivet = (i, j) => {
    const a = (i * Math.PI) / 6,
      [r, z] = collar[j];
    return [r * sin(a), r * cos(a), z];
  };
  function facets(skin) {
    const parts = [];
    const add = (a, b, c) => {
      const cap = triangle(...a, ...b, ...c);
      parts.push(cap);
      wedges[skin].push(wedge(a, b, c, cap));
    };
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
      if (skin === 2) {
        for (let j = 1; j < collar.length; j++) {
          add(rivet(i, j - 1), rivet(i + 1, j - 1), rivet(i, j));
          add(rivet(i + 1, j - 1), rivet(i + 1, j), rivet(i, j));
        }
        add(rivet(i, collar.length - 1), rivet(i + 1, collar.length - 1), [0, 0, cap]);
      } else add(lip(a), lip(b), [0, 0, cap]);
      if (skin === 1) {
        const root = (u) => [0.418 * sin(u), 0.418 * cos(u), 0.13];
        add(root(a - 0.092), root(a + 0.092), [0.533 * sin(a), 0.533 * cos(a), 0.16]);
      }
    }
    return parts;
  }
  function margin(skin, x, y) {
    const edge = outline(skin);
    let separation = Infinity;
    for (let i = 0; i < edge.length; i++) {
      const [ax, ay] = edge[i],
        [bx, by] = edge[(i + 1) % edge.length];
      const dx = bx - ax,
        dy = by - ay;
      // The shared outlines are clockwise. Include the projecting points
      // outside the ring in the edge reading.
      separation = min(separation, (dy * (x - ax) - dx * (y - ay)) / hypot(dx, dy));
    }
    return separation;
  }
  const rim = (skin, x, y) => margin(skin, x, y) < 0.052;
  const mesh = outlines.map((_, i) => facets(i));
  const additions = new Map();
  // The optional flange is only tessellated once for the chosen cut.
  // Keep the two surfaces separate so a hit on the centre stays steel.
  const fitting = (skin, id) => E.shape(skin, id, outline(skin));
  function supplement(skin, id) {
    if (!id) return null;
    const key = skin * 8 + id;
    if (!additions.has(key)) {
      const faces = [],
        blades = wedges[skin].slice();
      for (const { a, b, c } of fitting(skin, id).triangles) {
        const cap = triangle(...a, ...b, ...c);
        faces.push(cap);
        blades.push(wedge(a, b, c, cap));
      }
      additions.set(key, { faces, blades });
    }
    return additions.get(key);
  }
  const tolerance = 1e-6;
  const wrap = (a) => atan2(sin(a), cos(a));
  // The YXZ angles and the board origin match the neutral and pressing
  // wrist poses. A two-handed weapon retains its short tap window.
  function frame(g, interceptTap = false, begin = Infinity) {
    const a = g.art;
    if (!(a.guard > 0 || a.guardUntil > begin + 1e-9) || a.press?.stroke >= 0) return null;
    if (!a.brace?.raised && !(interceptTap && Rush.freeHand(g.s.equip[0]?.imprint?.skin || 0))) return null;
    const skin = g.s.equip[9]?.imprint?.skin || 0;
    const mount = a.press?.front;
    if (!mount) return rest(g, skin, Brace.elevation(a.brace));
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
  // A tap may expire between the two samples of an actual sweep. The
  // plate still exists at the earlier contact, never on a later one.
  // Forecasts use a proposed stance and have no simulation interval.
  function release(g, begin, span) {
    const until = g.art?.guardUntil;
    return until && begin < Infinity ? min(1, (until - begin - 2e-9) / span) : 1;
  }
  function rest(g, skin, k) {
    const high = Brace.high;
    return {
      skin,
      x: 0.073 + high.x * k,
      y: (g.s.equip[0]?.imprint?.skin === 4 ? 1.345 : 1.316) + high.y * k,
      z: 0.765 + high.z * k,
      pitch: -0.071 + high.pitch * k,
      roll: 0.051 + high.roll * k,
      yaw: 0,
    };
  }
  function proposed(g, k) {
    if (!Rush.freeHand(g.s.equip[0]?.imprint?.skin || 0)) return null;
    return rest(g, g.s.equip[9]?.imprint?.skin || 0, k);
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
  function flight(
    g,
    o,
    prior,
    span,
    radius,
    height,
    slope,
    end = 1,
    bend = 0,
    until = /** @type {any} */ (null),
    from = 0,
  ) {
    const now = until?.board ?? frame(g),
      h = until ?? g.h;
    if (!now || end < from) return null;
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
    const id = E.worn(g);
    const limit = Brace.form(now.skin, id).half;
    const q = wrap(towards - a);
    // Intersect the arc with this tick before inspecting the metal.
    let f = from;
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
    const trim = supplement(now.skin, id);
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
      const faceDistance = p.distance;
      if (trim) for (const part of trim.faces) part(p);
      if (p.distance <= radius + tolerance) {
        const w = Rush.face(now.skin, undefined, id).w;
        const extra = p.distance < faceDistance;
        return {
          fraction: f,
          stop: {
            x: p.tx,
            y: p.ty,
            z: p.tz,
            side: clamp(p.tx / w, -1, 1),
            skin: now.skin,
            high: old.pitch + pitch * f < -0.361,
            rim: extra || rim(now.skin, p.tx, p.ty),
            ...(extra ? { edging: id } : {}),
          },
        };
      }
      if (p.jump > end - f || !(p.jump > 0)) return null;
      f += p.jump;
    }
    return null;
  }
  // Earliest possible arrival at a separating plane. A negative
  // velocity here means the weapon is currently moving away.
  function arrive(gap, toward, accel) {
    if (gap <= 0) return 0;
    const den = toward + sqrt(toward * toward + 2 * accel * gap);
    return den > 0 ? (2 * gap) / den : Infinity;
  }
  function projectEdge(v, nx, ny, nz) {
    return v.vx * nx + v.vy * ny + v.vz * nz;
  }
  // The plane through the closest point separates the complete blade
  // from this triangle. Project both caps onto it. The heel can stop at
  // the guard and the tip can reach full extension during this step.
  // Neither can shorten during the active part of a blow. Bound extension
  // separately so motion along the blade costs nothing on a tangent.
  function nextEdge(p, q, radius, accel, extension, sliding, eps) {
    const l = p.distance;
    const gap = l - radius;
    if (gap <= eps) return 0;
    const nx = (p.x + p.ax * p.at - p.tx) / l,
      ny = (p.y + p.ay * p.at - p.ty) / l,
      nz = (p.z + p.az * p.at - p.tz) / l;
    const flat = p.ax * nx + p.ay * ny + p.az * nz;
    const extra = -(sliding ? flat : min(0, flat)) * extension + p.margin;
    return min(
      arrive(max(gap, gap - flat * p.at), extra - projectEdge(p, nx, ny, nz), accel),
      arrive(max(gap, gap + flat * (p.length - p.at)), extra - projectEdge(q, nx, ny, nz), accel),
    );
  }
  function place(p, q, t, b, old, slide, a, turn, prevX, prevZ, dx, dz, heel, tip) {
    const x = prevX + t * dx,
      z = prevZ + t * dz;
    const angle = a + t * turn,
      s = sin(angle),
      c = cos(angle);
    const yaw = old.yaw + t * slide.spin,
      cy = cos(yaw),
      sy = sin(yaw);
    const row = old.roll + t * slide.roll,
      pitch = old.pitch + t * slide.tilt;
    const yy = b.y - old.y - t * slide.lift;
    const ex = b.x * c - b.z * s,
      ez = b.x * s + b.z * c;
    const ox = z * s - x * c - old.x - t * slide.right,
      oz = -x * s - z * c - old.z - t * slide.depth;
    const map = (v, l) => {
      const rx = ox + l * ex,
        rz = oz + l * ez;
      local(v, rx * cy - rz * sy, yy, rx * sy + rz * cy, pitch, row);
    };
    map(p, heel);
    map(q, tip);
  }
  const endPoint = () => ({
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    distance: Infinity,
    radius: Infinity,
    vx: 0,
    vy: 0,
    vz: 0,
  });
  function velocity(p, next, dt) {
    p.vx = (next.x - p.x) / dt;
    p.vy = (next.y - p.y) / dt;
    p.vz = (next.z - p.z) / dt;
  }
  // Evaluate a moving blade in the board's frame. Position travels
  // linearly over one simulation tick. The edge itself follows its
  // original curved/thrusting path, including the finite heel.
  function steel(g, w, prior, first, last, edgeAt, edgeSpeed, rate, prevX, prevZ, endX, endZ) {
    const now = frame(g);
    if (!now || last < first) return null;
    const dx = endX - prevX,
      dz = endZ - prevZ;
    const travel = hypot(dx, dz);
    if (hypot(prevX, prevZ) > w.range + 1.27 + travel) return null;
    const old = prior?.board?.skin === now.skin ? prior.board : now;
    const a = prior?.angle ?? g.h.angle,
      turn = wrap(g.h.angle - a);
    const spin = now.yaw - old.yaw,
      tilt = now.pitch - old.pitch,
      roll = now.roll - old.roll;
    const right = now.x - old.x,
      depth = now.z - old.z,
      lift = now.y - old.y;
    const radius = w.move.width,
      id = E.worn(g),
      baseCount = wedges[now.skin].length,
      sections = supplement(now.skin, id)?.blades || wedges[now.skin],
      form = Brace.form(now.skin, id);
    const p = {
      ...endPoint(),
      margin: 0,
      ax: 0,
      ay: 0,
      az: 0,
      length: 0,
      at: 0,
      radius: Infinity,
      lx: 0,
      hx: 0,
      ly: 0,
      hy: 0,
      lz: 0,
      hz: 0,
    };
    const q = endPoint();
    // Bound change in separation by world motion of the finite edge
    // plus the furthest point of the board, including a simultaneous
    // pivot. No assumption about the direction of the contact normal.
    const peak = max(hypot(prevX, prevZ), hypot(endX, endZ));
    const twist = abs(turn) + abs(spin) + abs(tilt) + abs(roll);
    const facetMotion = hypot(right, lift, depth);
    const speed =
      travel + edgeSpeed + 1.731 * abs(turn) + facetMotion + 0.775 * (abs(spin) + abs(tilt) + abs(roll));
    const spinAccel = abs(turn) * (abs(turn) * peak + 2 * travel);
    const range = peak + w.length + 4.8;
    const fixed =
      w.id === 0
        ? 4 * w.length * w.move.arc * w.move.arc
        : w.id === 1
          ? 6 * (w.lord ? 3.302 : 1.735)
          : 6 * 0.198;
    const stroke =
      w.id === 0 ? 0 : w.length * rate * (w.id === 1 ? (w.lord ? 0.419 * 1.562 : 0.424 * 1.933) : 0.843);
    const accel =
      fixed * rate * rate +
      6 * stroke * rate +
      twist * (2 * (travel + facetMotion + edgeSpeed) + twist * range);
    const wide = Rush.face(now.skin, undefined, id).w;
    const eps = 0.000002;
    const slide = { spin, tilt, roll, right, depth, lift };
    const lead = endPoint(),
      toe = endPoint();
    let t = first;
    for (let i = 0; i < 160; i++) {
      const x = prevX + t * dx,
        z = prevZ + t * dz;
      const angle = a + t * turn,
        s = sin(angle),
        c = cos(angle);
      const distance = hypot(x, z);
      const front = x * s + z * c + form.cosine * distance;
      if (front > tolerance) {
        // The norm term is convex. Its tangent underestimates the
        // distance from the front sector throughout this interval.
        const towards = -(
          dx * s +
          dz * c +
          turn * (x * c - z * s) +
          (form.cosine * (x * dx + z * dz)) / distance
        );
        const wait = arrive(front, towards, spinAccel);
        if (wait > last - t) return null;
        t += wait;
        continue;
      }
      const b = edgeAt(t);
      // A hammer stops extending before it lands. A sword heel only
      // starts travelling after it clears the hand.
      const extension = b.l >= w.length - 1e-10 ? 0 : 6 * b.q * (1 - b.q) * stroke;
      const sliding = w.id === 2 && b.heel > (w.lord ? 0.38 : 0.116);
      place(p, q, t, b, old, slide, a, turn, prevX, prevZ, dx, dz, b.heel, b.l);
      const dt = min(0.00001, max(1e-10, last - t));
      place(lead, toe, t + dt, edgeAt(t + dt), old, slide, a, turn, prevX, prevZ, dx, dz, b.heel, b.l);
      velocity(p, lead, dt);
      velocity(q, toe, dt);
      p.margin = 0.5 * accel * dt + 1e-8;
      p.length = b.l - b.heel;
      p.ax = (q.x - p.x) / p.length;
      p.ay = (q.y - p.y) / p.length;
      p.az = (q.z - p.z) / p.length;
      p.lx = min(p.x, q.x);
      p.hx = max(p.x, q.x);
      p.ly = min(p.y, q.y);
      p.hy = max(p.y, q.y);
      p.lz = min(p.z, q.z);
      p.hz = max(p.z, q.z);
      let jump = Infinity;
      let best = radius + eps * 2;
      let stop = /** @type {null | Record<string,any>} */ (null);
      for (let k = 0; k < sections.length; k++) {
        const part = sections[k];
        const bound = radius + speed * min(last - t, jump) + eps * 2;
        p.distance = bound;
        part(p, q);
        if (p.distance >= bound) continue;
        if (p.distance <= radius + eps) {
          if (p.distance < best) {
            best = p.distance;
            stop = {
              x: p.tx,
              y: p.ty,
              z: p.tz,
              nx: p.x + p.ax * p.at - p.tx,
              ny: p.y + p.ay * p.at - p.ty,
              nz: p.z + p.az * p.at - p.tz,
              side: clamp(p.tx / wide, -1, 1),
              skin: now.skin,
              rim: k >= baseCount || rim(now.skin, p.tx, p.ty),
              ...(k >= baseCount ? { edging: id } : {}),
              reach: b.heel + p.at,
              high: old.pitch + t * tilt < -0.361,
              stroke: w.id,
              direction: b.a,
            };
          }
          jump = 0;
        } else if (jump > 0) {
          jump = min(jump, nextEdge(p, q, radius, accel, extension, sliding, eps));
        }
      }
      if (stop) return { fraction: t, edge: b, stop };
      if (!(jump > 0) || jump > last - t) return null;
      t += jump;
    }
    return null;
  }
  // The bench fires a 3 cm diameter pellet normal to the grip plane.
  // Never infer a stop from the silhouette. Use the live flight query.
  const gauges = [
    [
      [0, 0.531],
      [0.27, -0.51],
      [0.416, 0],
      [-0.354, 0.131],
      [0, 0],
    ],
    [
      [0, 0.58],
      [0.28, -0.514],
      [0.581, 0],
      [-0.48, 0.064],
      [0, 0],
    ],
    [
      [0, 0.712],
      [0.246, -0.656],
      [0.422, 0],
      [-0.374, 0],
      [0, 0],
    ],
  ];
  function proof(skin, id, point) {
    const [x, y] = point;
    const h = { x: 0, z: 0, angle: 0, board: { skin, x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0 } };
    const g = { s: { equip: { 9: { imprint: { edging: id } } } }, h };
    const hit = flight(g, { x, z: 1, vx: 0, vz: -2 }, null, 1, 0.015, () => y, 0, 1, 0, h);
    return hit?.stop || null;
  }
  return {
    gauges,
    proof,
    outline,
    fitting,
    point,
    rings,
    crown,
    collar,
    rivet,
    margin,
    frame,
    release,
    proposed,
    flight,
    steel,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGuardFace;
