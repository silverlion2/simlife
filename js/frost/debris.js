"use strict";
// Small, short-lived rigid fragments. The triangulated shell is also the
// contact hull. All velocities use world units and seconds. Neither the
// shape generator nor the integrator consumes a combat roll.
const FrostDebris = (() => {
  const { sin, cos, sqrt, min, max, PI } = Math;
  const dt = 1 / 120;
  function flake(material, r) {
    const stone = material === "stone",
      ice = material === "crystal",
      metal = material === "bell" || material === "plate" || material === "bronze",
      thin =
        metal ||
        material === "cloth" ||
        material === "leather" ||
        material === "scale" ||
        material === "hide",
      split = material === "wood" || material === "bone";
    const n = split ? 8 : metal ? 9 : ice ? 5 : stone ? 8 : 7;
    const bend = thin ? (metal ? 0.71 : 1.37) * (0.49 + r() * 0.58) : 0;
    const twist = thin ? (r() - 0.5) * 1.49 : 0;
    const rough = stone ? 0.479 : ice ? 0.316 : metal ? 0.122 : split ? 0.19 : 0.29;
    const rim = [];
    const skew = (r() - 0.5) * 0.556;
    const a0 = r() * 0.861;
    for (let j = 0; j < n; j++) {
      const a = a0 + (2 * PI * (j + r() * 0.34)) / n;
      const k = 0.996 - rough * r();
      let x = cos(a) * k,
        y = sin(a) * k;
      if (split) {
        // Two long split edges, pointed diagonally severed ends.
        const top = [
          [0.944, 0.421],
          [0.828, 0.79],
          [0.29, 1.119],
          [-0.92, 0.745],
        ];
        [x, y] = top[j % 4].map((v) => v * (j < 4 ? 1 : -1) * (0.732 + 0.337 * r()));
      }
      if (ice) y *= j % 2 ? 0.727 : 1.141;
      x += skew * y;
      rim.push([x, y, 1 - 0.62 * r(), 0.62 + r() * 0.399]);
    }
    const vertices = [],
      faces = [],
      tones = [];
    const point = (x, y, z) => vertices.push(x, y, z + bend * y * y + twist * x * y);
    const face = (a, b, c, light) => {
      faces.push(a, b, c);
      tones.push(light);
    };
    // Sheared dark root, torn sidewall, exposed bright lip.
    for (const [radius, z] of [
      [0.615, -0.829],
      [1, -0.33],
      [0.937, 0.293],
      [metal ? 0.841 : ice ? 0.346 : 0.713, 0.867],
    ]) {
      for (const [x, y, k, d] of rim) {
        const size = radius * (thin ? 0.994 : 0.943 + 0.098 * r());
        point(x * size + skew * z * 0.4, y * size, z * (thin ? 1 : 0.34 + 0.66 * (z < 0 ? d : k)));
      }
    }
    point(0, 0, -0.761);
    point(0, 0, thin ? 0.873 : 0.753);
    for (let j = 0; j < n; j++) {
      const next = (j + 1) % n;
      face(4 * n, next, j, 0.407 + 0.16 * r());
      face(4 * n + 1, 3 * n + j, 3 * n + next, metal ? 0.931 + 0.1 * r() : 0.68 + 0.373 * r());
      for (let layer = 0; layer < 3; layer++) {
        const a = layer * n + j,
          b = layer * n + next;
        const base = layer === 2 ? (metal ? 1.751 : ice ? 1.51 : 1.231) : layer === 1 ? 0.763 : 0.554;
        face(a, b, b + n, base * (0.74 + 0.37 * r()));
        face(a, b + n, a + n, base * (0.738 + 0.387 * r()));
      }
    }
    for (let a = 0; a < 3; a++) {
      let sum = 0;
      for (let i = a; i < vertices.length; i += 3) sum += vertices[i];
      for (let i = a; i < vertices.length; i += 3) vertices[i] -= sum / (n * 4 + 2);
    }
    return { vertices: new Float32Array(vertices), faces, tones, thin };
  }
  function part(shape, sx, sy, sz, r) {
    const data = new Float32Array(shape.vertices.length);
    sx *= 0.747 + 0.437 * r();
    sy *= 0.713 + 0.616 * r();
    sz *= 0.588 + 0.449 * r();
    let r2 = 0;
    for (let i = 0; i < data.length; i += 3) {
      const x = (data[i] = shape.vertices[i] * sx),
        y = (data[i + 1] = shape.vertices[i + 1] * sy),
        z = (data[i + 2] = shape.vertices[i + 2] * sz);
      r2 = max(r2, x * x + y * y + z * z);
    }
    const yaw = r() * 2 * PI,
      pitch = PI * (r() - 0.56),
      spin = 9.31 + r() * 17.91;
    const u = sin(pitch * 0.5),
      v = cos(pitch * 0.5),
      a = cos(yaw * 0.5),
      b = sin(yaw * 0.5);
    const p = body(data, sx, sy, sz, r2);
    p.qx = a * u;
    p.qy = b * v;
    p.qz = -b * u;
    p.qw = a * v;
    p.wx = spin * (r() - 0.5) * 1.91;
    p.wy = spin * (r() - 0.563);
    p.wz = spin * (r() - 0.5) * 1.48;
    support(p);
    return p;
  }
  // A previously attached piece already has a shape, scale and transform.
  // Its vertices are centred on the same body origin used to draw it.
  function body(data, sx = 1, sy = 1, sz = 1, r2 = 0) {
    if (!r2)
      for (let i = 0; i < data.length; i += 3) {
        r2 = max(r2, data[i] * data[i] + data[i + 1] * data[i + 1] + data[i + 2] * data[i + 2]);
      }
    const p = {
      data,
      sx,
      sy,
      sz,
      radius: sqrt(r2),
      invI: 1 / max(0.00001, 0.32 * r2),
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ox: 0,
      oy: 0,
      oz: 0,
      rest: false,
      bounces: 0,
      quiet: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      wx: 0,
      wy: 0,
      wz: 0,
    };
    support(p);
    return p;
  }
  function support(p) {
    const { qx: a, qy: b, qz: c, qw: d, data: v } = p;
    const m = 2 * (a * b + c * d),
      n = 1 - 2 * (a * a + c * c),
      k = 2 * (b * c - a * d);
    let y = Infinity,
      id = 0;
    for (let i = 0; i < v.length; i += 3) {
      const h = m * v[i] + n * v[i + 1] + k * v[i + 2];
      if (h < y) {
        y = h;
        id = i;
      }
    }
    const x = v[id],
      z = v[id + 2],
      h = v[id + 1];
    p.ox = (1 - 2 * (b * b + c * c)) * x + 2 * (a * b - c * d) * h + 2 * (a * c + b * d) * z;
    p.oy = y;
    p.oz = 2 * (a * c - b * d) * x + 2 * (b * c + a * d) * h + (1 - 2 * (a * a + b * b)) * z;
    return y;
  }
  function integrate(p) {
    // World-space angular velocity, semi-implicit translation.
    const { qx: a, qy: b, qz: c, qw: d } = p;
    const u = p.wx * dt * 0.5,
      v = p.wy * dt * 0.5,
      w = p.wz * dt * 0.5;
    const n = 1 / sqrt(1 + u * u + v * v + w * w);
    p.qx = (a + u * d + v * c - w * b) * n;
    p.qy = (b + v * d + w * a - u * c) * n;
    p.qz = (c + w * d + u * b - v * a) * n;
    p.qw = (d - u * a - v * b - w * c) * n;
  }
  // General point impulse for a tumbling body against an immovable
  // plane. Use velocity at the actual lever, including angular speed.
  function rebound(p, x, y, z, nx, ny, nz, bounce, friction) {
    const I = p.invI;
    const rx = y * nz - z * ny,
      ry = z * nx - x * nz,
      rz = x * ny - y * nx;
    const down = p.vx * nx + p.vy * ny + p.vz * nz + p.wx * rx + p.wy * ry + p.wz * rz;
    if (down >= 0) return 0;
    const hit = (-(1 + (down < -0.621 ? bounce : 0)) * down) / (1 + (rx * rx + ry * ry + rz * rz) * I);
    p.vx += nx * hit;
    p.vy += ny * hit;
    p.vz += nz * hit;
    p.wx += rx * hit * I;
    p.wy += ry * hit * I;
    p.wz += rz * hit * I;
    // The normal impulse can create new slip at a corner. Re-evaluate
    // after applying it and clamp the tangential impulse by friction.
    const vx = p.vx + p.wy * z - p.wz * y,
      vy = p.vy + p.wz * x - p.wx * z,
      vz = p.vz + p.wx * y - p.wy * x;
    const dot = vx * nx + vy * ny + vz * nz;
    const a = vx - nx * dot,
      b = vy - ny * dot,
      c = vz - nz * dot;
    const v2 = a * a + b * b + c * c;
    if (v2 > 1e-7) {
      const u = y * c - z * b,
        v = z * a - x * c,
        w = x * b - y * a;
      const f = min((hit * friction) / sqrt(v2), 1 / (1 + (I * (u * u + v * v + w * w)) / v2));
      p.vx -= a * f;
      p.vy -= b * f;
      p.vz -= c * f;
      p.wx -= u * f * I;
      p.wy -= v * f * I;
      p.wz -= w * f * I;
    }
    return -down;
  }
  function collide(p, bounce, friction) {
    const I = p.invI;
    const speed = rebound(p, p.ox, p.oy, p.oz, 0, 1, 0, bounce, friction);
    if (!speed) return 0;
    if (speed > 0.781) p.bounces++;
    p.wx *= 0.966;
    p.wy *= 0.944;
    p.wz *= 0.966;
    const energy = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz + (p.wx * p.wx + p.wy * p.wy + p.wz * p.wz) / I;
    p.quiet = energy < 0.064 ? p.quiet + 1 : 0;
    if (p.quiet >= 5) {
      p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0;
      p.rest = true;
    }
    return speed;
  }
  /** @param {((x:number,z:number)=>boolean)|null} [inside] */
  function step(p, floor, bounce, friction, inside = null) {
    if (p.rest) return 0;
    const x = p.x + p.vx * dt,
      z = p.z + p.vz * dt;
    if (inside && p.y - floor < 1.387 && inside(p.x, p.z) && !inside(x, z)) {
      const a = !inside(x, p.z),
        b = !inside(p.x, z);
      if (a || !b) p.vx *= -0.398;
      else p.x = x;
      if (b || !a) p.vz *= -0.398;
      else p.z = z;
    } else {
      p.x = x;
      p.z = z;
    }
    p.vy -= dt * 16.9;
    p.y += p.vy * dt;
    integrate(p);
    if (p.y > floor + p.radius || (inside && !inside(p.x, p.z) && p.y > floor - 1.44)) return 0;
    if (p.y + support(p) < floor) {
      p.y = floor - p.oy;
      return collide(p, bounce, friction);
    }
    return 0;
  }
  return { flake, part, body, support, rebound, collide, step, dt };
})();
if (typeof module !== "undefined") module.exports = FrostDebris;
