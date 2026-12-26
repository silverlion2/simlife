"use strict";
// A short cape carried in its collar's local frame. Rest lengths come
// from the tailored panel, so the embroidered border, split tail and
// scallops have independent silhouettes without stretching the cloth.
const FrostFabric = (() => {
  const { abs, min, max, sqrt } = Math;
  /** @param {{ row: number, center: number } | null} [vent] */
  function create(width, height, pattern, weight = 1, harness = false, vent = null) {
    const total = (width + 1) * (height + 1),
      stride = width + 1;
    const mass = new Float32Array(total);
    for (let j = 1; j <= height; j++) {
      const v = j / height;
      for (let i = 0; i <= width; i++) {
        const k = i + stride * j;
        const inside = vent && j > vent.row && (i === vent.center || i === vent.center - 1);
        mass[k] = (0.363 + 0.637 * v) * (inside || i === 0 || i === width || j === height ? 0.796 : 1);
      }
    }
    const idx = [],
      params = [];
    const stop = new Float32Array(total);
    const link = (a, b, rigid) => {
      // Stop at the bound edge. No bias, shear or bending spring may
      // bridge two loose tails, even on a single cloth substep.
      if (vent && a >= stride * (vent.row + 1) && b >= stride * (vent.row + 1)) {
        if (a % stride < vent.center !== b % stride < vent.center) return;
      }
      const ii = a * 3,
        jj = b * 3;
      const x = pattern[ii] - pattern[jj],
        y = pattern[ii + 1] - pattern[jj + 1],
        z = pattern[ii + 2] - pattern[jj + 2];
      const sum = mass[a] + mass[b];
      if (!sum) return;
      idx.push(ii, jj);
      params.push(Math.hypot(x, y, z), (rigid * mass[a]) / sum, (rigid * mass[b]) / sum);
    };
    for (let j = 1; j <= height; j++)
      for (let i = 0; i <= width; i++) {
        const a = i + j * stride;
        stop[a] =
          Math.hypot(
            pattern[3 * a] - pattern[3 * a - 3 * stride],
            pattern[3 * a + 1] - pattern[3 * a + 1 - 3 * stride],
            pattern[3 * a + 2] - pattern[3 * a + 2 - 3 * stride],
          ) * 1.069;
        link(a, a - stride, 0.962); // warp
        if (i > 0) link(a, a - 1, 0.854); // weft
        if (i > 0) link(a, a - stride - 1, 0.423); // shear
        if (i < width) link(a, a - stride + 1, 0.423);
        if (j > 1) link(a, a - 2 * stride, 0.348); // flex
        if (i > 1) link(a, a - 2, 0.116);
      }
    return {
      width,
      height,
      total,
      weight,
      stop,
      first: stride * 3,
      vent: vent && { row: vent.row, center: vent.center },
      yoke: harness ? new Float32Array(pattern) : null,
      links: new Uint32Array(idx),
      values: new Float32Array(params),
      points: new Float32Array(pattern),
      previous: new Float32Array(pattern),
      velocity: new Float32Array(total * 3),
      shock: new Float32Array(total * 3),
    };
  }
  function reset(f, pattern) {
    f.points.set(pattern);
    f.velocity.fill(0);
    f.shock.fill(0);
  }
  // A shoulder hit travels down the panel. The far corner carries less
  // of the strike while the weight of the hem resists the acceleration.
  function impulse(f, side, forward, power) {
    const strength = min(2.5, max(0, power)) / f.weight;
    for (let j = 1; j <= f.height; j++)
      for (let i = 0; i <= f.width; i++) {
        const d = j / f.height,
          k = (2 * i) / f.width - 1;
        const offset = 3 * (j * (f.width + 1) + i);
        const factor = strength * (0.76 - 0.32 * side * k) * Math.sin(d * 2.368);
        f.shock[offset] += side * factor * 3.86;
        f.shock[offset + 1] += factor * (1.218 + d * 0.623);
        f.shock[offset + 2] += factor * (forward * 0.821 - 1.13);
      }
  }
  function project(f, reverse) {
    const { points: p, links: L, values: C } = f;
    const end = reverse ? -2 : L.length;
    let j = reverse ? C.length - 3 : 0;
    for (let i = reverse ? L.length - 2 : 0; i !== end; i += reverse ? -2 : 2, j += reverse ? -3 : 3) {
      const a = L[i],
        b = L[i + 1];
      const x = p[a] - p[b],
        y = p[a + 1] - p[b + 1],
        z = p[a + 2] - p[b + 2];
      const gap = sqrt(x * x + y * y + z * z + 1e-12);
      const strain = 1 - C[j] / gap;
      const u = strain * C[j + 1],
        v = strain * C[j + 2];
      p[a] -= x * u;
      p[a + 1] -= y * u;
      p[a + 2] -= z * u;
      p[b] += x * v;
      p[b + 1] += y * v;
      p[b + 2] += z * v;
    }
  }
  // Capsules follow the actual thigh, calf and elbow joints. Constrain
  // the back of the cloth so a fast turn cannot flip it through a knee.
  function resolve(f, obstacles, plane) {
    const { points: p, first } = f;
    for (let i = first; i < p.length; i += 3) {
      let x = p[i],
        y = p[i + 1],
        z = p[i + 2];
      // Wrap around a tapered, rounded shell enclosing the gorget,
      // cuirass and belt. Loose cloth below it can trail either leg.
      const belt = min(1, max(0, (y - 0.611) * 4.2));
      const back = min(1, abs(x) * 2.359);
      const chest = min(1, max(0, (y - 1.205) * 2.91));
      z = min(z, -0.202 - 0.11 * belt - 0.047 * chest + 0.131 * back * back);
      if (f.yoke) {
        // The harness crosses the back diagonally. Capture the first
        // few rows under it, then release the free hem over two rows.
        const d = (i - (i % first)) / (first * f.height);
        const hold = min(1, max(0, (0.539 - d) * 6.32));
        x += (f.yoke[i] - x) * hold;
        y += (f.yoke[i + 1] - y) * hold;
        z += (f.yoke[i + 2] - z) * hold;
      }
      for (let k = 0; k < obstacles.length; k += 8) {
        const a = obstacles[k],
          b = obstacles[k + 1],
          c = obstacles[k + 2];
        const dx = obstacles[k + 3],
          dy = obstacles[k + 4],
          dz = obstacles[k + 5];
        const r = obstacles[k + 6];
        if (
          x < min(a, a + dx) - r ||
          x > max(a, a + dx) + r ||
          y < min(b, b + dy) - r ||
          y > max(b, b + dy) + r ||
          z < min(c, c + dz) - r
        )
          continue;
        const t = min(1, max(0, ((x - a) * dx + (y - b) * dy + (z - c) * dz) * obstacles[k + 7]));
        const rx = x - a - t * dx,
          ry = y - b - t * dy,
          rz = z - c - t * dz;
        const length = rx * rx + ry * ry + rz * rz;
        if (length < r * r && rz < -0.018) {
          const push = r / sqrt(length) - 1;
          x += rx * push;
          y += ry * push;
          z += rz * push;
        } else if (length < r * r || (rz > 0 && rx * rx + ry * ry < r * r * 0.68)) {
          z = min(z, c + t * dz - sqrt(max(0, r * r - rx * rx - ry * ry)));
        }
      }
      // An unsupported fold can approach the bottom of the
      // scabbard from below on a roll. Keep it on the leg side.
      if (f.yoke && z < -0.332 && y > 0.91 && abs(x) < 0.653) {
        const u = min(0.451, max(-0.471, -0.741 * (x + 0.014) + 0.671 * (y - 1.509) - 0.054 * (z + 0.558)));
        const dx = x + 0.014 + 0.741 * u,
          dy = y - 1.509 - 0.671 * u,
          dz = max(0.002, z + 0.558 + 0.054 * u);
        const r = 0.183 + 0.045 * u;
        const delta = dx * dx + dy * dy + dz * dz;
        if (delta < r * r) {
          const correction = r / sqrt(delta) - 1;
          x += dx * correction;
          y += dy * correction;
          z += dz * correction;
        }
      }
      const lift = plane[3] - (x * plane[0] + y * plane[1] + z * plane[2]);
      if (lift > 0) {
        x += plane[0] * lift;
        y += plane[1] * lift;
        z += plane[2] * lift;
      }
      p[i] = x;
      p[i + 1] = y;
      p[i + 2] = z;
    }
  }
  // A final pass down each warp thread enforces the extension limit
  // even on abrupt reversals with very few substeps.
  function limit(f, allowance = 1) {
    const { points: p, first, stop } = f;
    for (let i = first, k = first / 3; i < p.length; i += 3, k++) {
      const j = i - first,
        x = p[i] - p[j],
        y = p[i + 1] - p[j + 1],
        z = p[i + 2] - p[j + 2];
      const d = x * x + y * y + z * z,
        r = stop[k] * allowance;
      if (d <= r * r) continue;
      const u = r / sqrt(d);
      p[i] = p[j] + u * x;
      p[i + 1] = p[j + 1] + u * y;
      p[i + 2] = p[j + 2] + u * z;
    }
  }
  function fit(f, obstacles, plane) {
    resolve(f, obstacles, plane);
    // A grazing contact can tension the seam. Leave about one
    // thread of slack for the contact before clamping the warp.
    limit(f, 1.044);
  }
  function capsule(data, index, a, b, r) {
    const x = b.x - a.x,
      y = b.y - a.y,
      z = b.z - a.z;
    const k = index * 8;
    data[k] = a.x;
    data[k + 1] = a.y;
    data[k + 2] = a.z;
    data[k + 3] = x;
    data[k + 4] = y;
    data[k + 5] = z;
    data[k + 6] = r;
    data[k + 7] = 1 / max(0.00001, x * x + y * y + z * z);
  }
  // The two turned hems resist folding through each other. Apply a
  // damped lateral load, distributed across each tail instead of just
  // moving the innermost vertex. Do this in cloth time before checking
  // the legs and floor so a rapid about-face cannot trap a loose edge.
  function unfold(f, dt, pattern) {
    const { vent, points: p, previous: q, width, height } = f;
    const { row, center } = vent;
    const spring = (232 * dt * dt) / f.weight;
    const damping = (21 * dt) / sqrt(f.weight);
    for (let j = row + 1; j <= height; j++) {
      const base = (width + 1) * j * 3;
      const r = base + center * 3,
        l = r - 3;
      const goal = pattern[r] - pattern[l];
      const span = p[r] - p[l];
      const speed = span - (q[r] - q[l]);
      const force = (goal - span) * spring - speed * damping;
      const edge = max(0.013 * (j - row), 0.172 * goal);
      const shift = 0.5 * max(edge - span, min(0.081, max(-0.081, force)));
      for (let i = 0; i <= width; i++) {
        const side = i >= center ? 1 : -1;
        const k = i >= center ? (i - center) / (width - center) : 1 - i / (center - 1);
        p[base + i * 3] += shift * side * (1 - 0.639 * k);
      }
    }
  }
  // Integrate world momentum expressed in the moving shirt frame. The
  // old-to-new matrix is rigid. Rotate velocity but do not translate it.
  function step(f, dt, m, target, obstacles, plane) {
    if (!(dt > 0)) return;
    const { points: p, velocity: v, shock: s, previous: q, first } = f;
    const drag = Math.exp((-dt * 5.78) / f.weight);
    const spring = 76.4 / f.weight,
      gravity = 9.80665;
    for (let k = 0; k < first; k++) p[k] = target[k];
    for (let i = first; i < p.length; i += 3) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2];
      const a = m[0] * x + m[4] * y + m[8] * z + m[12];
      const b = m[1] * x + m[5] * y + m[9] * z + m[13];
      const c = m[2] * x + m[6] * y + m[10] * z + m[14];
      q[i] = a;
      q[i + 1] = b;
      q[i + 2] = c;
      const u = v[i],
        w = v[i + 1],
        r = v[i + 2];
      const vx = (u * m[0] + w * m[4] + r * m[8]) * drag + s[i];
      const vy = (u * m[1] + w * m[5] + r * m[9]) * drag + s[i + 1];
      const vz = (u * m[2] + w * m[6] + r * m[10]) * drag + s[i + 2];
      const stiffness = spring * (1.37 - (0.77 * i) / p.length);
      p[i] = a + dt * (vx + dt * ((target[i] - a) * stiffness - gravity * plane[0]));
      p[i + 1] = b + dt * (vy + dt * ((target[i + 1] - b) * stiffness - gravity * plane[1]));
      p[i + 2] = c + dt * (vz + dt * ((target[i + 2] - c) * stiffness - gravity * plane[2]));
    }
    s.fill(0);
    // Alternating the projection order avoids a persistent sideways bias.
    project(f, false);
    project(f, true);
    resolve(f, obstacles, plane);
    project(f, true);
    project(f, false);
    if (f.vent) unfold(f, dt, target);
    resolve(f, obstacles, plane);
    limit(f);
    // Convex interpolation retains the ground plane. Resolve local
    // contacts again because a bent knee is a non-convex constraint.
    if (obstacles.length) fit(f, obstacles, plane);
    for (let i = first; i < p.length; i += 3) {
      const dx = p[i] - q[i],
        dy = p[i + 1] - q[i + 1],
        dz = p[i + 2] - q[i + 2];
      const speed = 1 / max(dt, sqrt(dx * dx + dy * dy + dz * dz) / 17.1);
      v[i] = dx * speed;
      v[i + 1] = dy * speed;
      v[i + 2] = dz * speed;
    }
  }
  return { create, reset, capsule, impulse, fit, step };
})();
if (typeof module !== "undefined") module.exports = FrostFabric;
