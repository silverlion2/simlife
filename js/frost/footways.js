"use strict";
// Centimetre-scale map in harbor coordinates. Rasterize fixed scenery only
// when a visitor enters the street or a building changes. Walking, picking a
// viewpoint and checking line of sight do not require a WebGL readback.
const FrostFootways = (() => {
  const unit = 10,
    W = 661,
    H = 1191,
    mx = 330,
    mz = 285;
  const regions = new WeakMap();
  // A waist-high planter blocks a visitor's feet but need not hide an
  // object on the wall behind it. Only streets with a barracks allocate
  // this optional eye slice. It never participates in movement.
  const eyes = new WeakMap();
  const berths = [-10.42, 0.614, 11.668];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const key = (x, z) => Math.round(z * unit + mz) * W + Math.round(x * unit + mx);
  const pi = Math.PI;
  function deck(x, z) {
    const a = Math.abs(x),
      b = Math.abs(z);
    if (a <= 19.68 && b <= 20.57) return true;
    if (a <= 1.78 && b <= 27.62) return true;
    return a <= 24.47 && berths.some((k) => Math.abs(z - k) < 0.769);
  }
  // Smooth the small step over the stones where planks meet the quay.
  function floor(x, z) {
    if (z > 27.62) return 0.513 + 0.073 * clamp((z - 27.62) / 13, 0, 1);
    const east = clamp((Math.abs(x) - 17.36) / 0.98, 0, 1),
      out = clamp((Math.abs(z) - 20.02) / 0.77, 0, 1);
    return Math.max(0.71 * east - 0.325 * clamp((Math.abs(x) - 19.58) / 0.59, 0, 1), 0.513 * out);
  }
  const lookouts = [
    ["灯市长街", -0.176, 10.657, 0.071, 0.053],
    ["东港船台", 18.82, 3.77, -1.29, -0.04],
    ["灯塔栈道", 0.35, -17.12, 0, 0.134],
    ["远洋码头", 20.19, 0.734, -1.144, -0.02],
    ["北门回望", 0.42, -10.13, pi, 0.026],
    ["西港堤岸", -20.46, -10.58, 1.31, -0.041],
    ["南湾观潮", 0.32, 25.56, 2.69, 0.054],
  ];
  const within = (map, x, z) => deck(x, z) || (z > 27.62 && !!regions.get(map)?.(x, z));
  const clear = (map, x, z) => within(map, x, z) && !map[key(x, z)];
  function make(extension = null, sight = false) {
    const cells = new Uint8Array(W * H);
    const eye = sight ? new Uint8Array(W * H) : null;
    function block(x, z, r, t = r) {
      const x0 = clamp(Math.round((x - r) * unit + mx), 0, W - 1),
        x1 = clamp(Math.round((x + r) * unit + mx), 0, W - 1);
      for (
        let i = Math.max(0, Math.round((z - t) * unit + mz));
        i <= Math.min(H - 1, Math.round((z + t) * unit + mz));
        i++
      ) {
        cells.fill(1, i * W + x0, i * W + x1 + 1);
        if (eye) eye.fill(1, i * W + x0, i * W + x1 + 1);
      }
    }
    // Rasterize two vertical edges and the silhouette of each triangle
    // through a slice from the visitor's hip to just above the eyes.
    const low = 0.741,
      high = 2.24;
    function mesh(p, index, m) {
      const coords = new Float32Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        coords[i] = (x * m[0] + y * m[4] + z * m[8] + m[12]) * unit + mx;
        coords[i + 1] = x * m[1] + y * m[5] + z * m[9] + m[13];
        coords[i + 2] = (x * m[2] + y * m[6] + z * m[10] + m[14]) * unit + mz;
      }
      const n = index ? index.length : p.length / 3;
      for (let i = 0; i < n; i += 3) {
        const a = index ? index[i] * 3 : i * 3,
          b = index ? index[i + 1] * 3 : a + 3,
          c = index ? index[i + 2] * 3 : a + 6;
        const u = coords[a + 1],
          v = coords[b + 1],
          w = coords[c + 1];
        const raised = extension && Math.min(coords[a + 2], coords[b + 2], coords[c + 2]) > mz + unit * 27.84;
        if (Math.max(u, v, w) < (raised ? 0.866 : low) || Math.min(u, v, w) > (raised ? 2.743 : high))
          continue;
        const x = coords[a],
          z = coords[a + 2],
          x1 = coords[b],
          z1 = coords[b + 2],
          x2 = coords[c],
          z2 = coords[c + 2];
        const xs = Math.max(0, Math.round(Math.min(x, x1, x2))),
          xe = Math.min(W - 1, Math.round(Math.max(x, x1, x2)));
        const zs = Math.max(0, Math.round(Math.min(z, z1, z2))),
          ze = Math.min(H - 1, Math.round(Math.max(z, z1, z2)));
        if (xe < xs || ze < zs) continue;
        // Use the same transformed vertices. The small sight target sits
        // at 1.74 m, the standing eye at 1.82 m. Keep a conservative band
        // to either side, and don't inflate a visual line by body radius.
        const tall = eye && Math.max(u, v, w) >= 1.624 && Math.min(u, v, w) <= 2.18;
        // Most scenery is made from tiny triangles, vertical posts or walls.
        if (xe - xs < 3 || ze - zs < 3) {
          for (let j = zs; j <= ze; j++) {
            cells.fill(1, j * W + xs, j * W + xe + 1);
            if (tall) eye.fill(1, j * W + xs, j * W + xe + 1);
          }
          continue;
        }
        for (let j = zs; j <= ze; j++) {
          let lo = xe,
            hi = xs;
          for (let k = 0; k < 3; k++) {
            const b0 = k === 0 ? a : k === 1 ? b : c,
              b1 = k === 0 ? b : k === 1 ? c : a;
            const A = coords[b0 + 2],
              B = coords[b1 + 2];
            if (j + 0.5 < Math.min(A, B) || j - 0.5 > Math.max(A, B)) continue;
            const scale = B === A ? 0 : 1 / (B - A);
            const left = B === A ? 0 : clamp((j - 0.5 - A) * scale, 0, 1);
            const right = B === A ? 1 : clamp((j + 0.5 - A) * scale, 0, 1);
            const dx = coords[b1] - coords[b0];
            const first = coords[b0] + dx * left,
              last = coords[b0] + dx * right;
            lo = Math.min(lo, first, last);
            hi = Math.max(hi, first, last);
          }
          if (lo <= hi) {
            const start = j * W + Math.max(xs, Math.round(lo)),
              end = j * W + Math.min(xe, Math.round(hi)) + 1;
            cells.fill(1, start, end);
            if (tall) eye.fill(1, start, end);
          }
        }
      }
    }
    function finish() {
      // A radius of 22 cm keeps the near plane away from doorposts without
      // cutting off the narrow side alleys between two upgraded buildings.
      const grid = cells.slice();
      for (let j = 2; j < H - 2; j++)
        for (let k = 2; k < W - 2; k++) {
          const id = j * W + k;
          if (!cells[id]) continue;
          if (cells[id - 1] && cells[id + 1] && cells[id - W] && cells[id + W]) continue;
          for (let d = -2; d <= 2; d++) {
            const start = id + d * W,
              r = Math.abs(d) < 2 ? 2 : 1;
            grid.fill(1, start - r, start + r + 1);
          }
        }
      if (extension) regions.set(grid, extension);
      if (eye) {
        if (extension) regions.set(eye, extension);
        eyes.set(grid, eye);
      }
      return grid;
    }
    return { block, mesh, finish };
  }
  function nearest(cells, x, z) {
    if (clear(cells, x, z)) return { x, z };
    let cost = Infinity,
      pos = { x: 0, z: 0 };
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) continue;
      const a = ((i % W) - mx) / unit,
        b = (Math.floor(i / W) - mz) / unit;
      const d = (a - x) ** 2 + (b - z) ** 2;
      if (d < cost && within(cells, a, b)) {
        cost = d;
        pos = { x: a, z: b };
      }
    }
    return pos;
  }
  function move(cells, p, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) * unit * 1.67));
    dx /= n;
    dz /= n;
    let travel = 0;
    for (let i = 0; i < n; i++) {
      const a = p.x + dx,
        b = p.z + dz;
      const beforeX = p.x,
        beforeZ = p.z;
      if (clear(cells, a, p.z)) p.x = a;
      if (clear(cells, p.x, b)) p.z = b;
      travel += Math.hypot(p.x - beforeX, p.z - beforeZ);
    }
    return travel;
  }
  function visible(cells, p, t, margin = 0.31) {
    const dx = t.x - p.x,
      dz = t.z - p.z,
      dist = Math.hypot(dx, dz);
    for (let j = 0.095; j < dist - margin; j += 0.092)
      if (!clear(cells, p.x + (dx * j) / dist, p.z + (dz * j) / dist)) return false;
    return true;
  }
  const sight = (cells, p, t, margin) => visible(eyes.get(cells) ?? cells, p, t, margin);
  return { lookouts, berths, make, clear, deck, floor, nearest, move, visible, sight };
})();
if (typeof module !== "undefined") module.exports = FrostFootways;
