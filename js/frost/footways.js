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
  const approaches = new WeakMap();
  // A waist-high planter blocks a visitor's feet but need not hide an
  // object on the wall behind it. Only streets with a barracks allocate
  // this optional eye slice. It never participates in movement.
  const eyes = new WeakMap();
  // The lateral quay rises .71 m under some first-storey eaves. A low
  // overhang can make the visitor dip their head, never close a path.
  // Store clearances separately so feet, sight rays and traffic stay put.
  const headroom = new WeakMap();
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
  function eyeFloor(map, x, z) {
    const ground = floor(x, z), cap = headroom.get(map);
    if (!cap || ground < 0.27 || Math.abs(x) < 17 || Math.abs(x) > 21 || Math.abs(z) > 21) return ground;
    const u = x * unit + mx, v = z * unit + mz;
    const i = Math.floor(u) + Math.floor(v) * W, tx = u % 1, tz = v % 1;
    const row = (k) => cap[k] + (cap[k + 1] - cap[k]) * tx;
    return Math.min(ground, (row(i) * (1 - tz) + row(i + W) * tz) / 100);
  }
  function cover(grid, eaves) {
    // Ease down over 1.3 metres before a beam, with a .2 m flat margin.
    // Bake once in centimetres. Bilinear sampling is independent of FPS.
    if (!eaves.size) return;
    const cap = new Uint8Array(W * H).fill(71), offsets = [];
    for (let x = -15; x <= 15; x++) for (let z = -15; z <= 15; z++) {
      const t = Math.max(0, (Math.hypot(x, z) - 2) / 13);
      if (t < 1) offsets.push({ k: x + z * W, f: t * t * (3 - 2 * t) });
    }
    for (const [i, y] of eaves) for (const { k, f } of offsets) {
      if (cap[i + k] > y) cap[i + k] = Math.min(cap[i + k], y + (71 - y) * f);
    }
    headroom.set(grid, cap);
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
    const eaves = new Map();
    function fill(start, end, overhead) {
      if (!overhead) return cells.fill(1, start, end);
      // 1.816 m eye + .144 m for head sway, the near plane and rounding.
      const y = Math.floor((overhead - 1.96) * 100);
      for (let i = start; i < end; i++) {
        const x = Math.abs((i % W) - mx) / unit;
        if (x < 17.5 || x > 20.5 || y >= (eaves.get(i) ?? 71)) continue;
        if (y < 100 * floor(clamp(18.34, x - 0.17, x + 0.17), 0)) eaves.set(i, y);
      }
    }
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
        const bottom = Math.min(u, v, w);
        if (Math.max(u, v, w) < (raised ? 0.866 : low) || bottom > (raised ? 2.743 : 2.67)) continue;
        const x = coords[a],
          z = coords[a + 2],
          x1 = coords[b],
          z1 = coords[b + 2],
          x2 = coords[c],
          z2 = coords[c + 2];
        const overhead = !raised && bottom > high ? bottom : 0;
        if (overhead && Math.max(Math.abs(x - mx), Math.abs(x1 - mx), Math.abs(x2 - mx)) < 17.45 * unit) continue;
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
            fill(j * W + xs, j * W + xe + 1, overhead);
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
            fill(start, end, overhead);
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
      cover(grid, eaves);
      if (eye) {
        if (extension) regions.set(eye, extension);
        eyes.set(grid, eye);
      }
      return grid;
    }
    return { block, mesh, finish };
  }
  // A clear cell inside a walled backyard can still be a dead end with
  // no exit. Pick South Quay arrivals only on the bridge's component.
  // Reuse the result for every frontage until the street gets rebuilt.
  function fromPier(cells) {
    const land = regions.get(cells);
    if (!land) return cells;
    const cached = approaches.get(cells);
    if (cached) return cached;
    const start = key(0, 28), first = key(-33, 27.7);
    const walk = new Uint8Array(cells.length).fill(1);
    const queue = new Uint32Array(cells.length - first), offsets = [-1, 1, -W, W];
    let head = 0, tail = 1;
    queue[0] = start;
    walk[start] = 0;
    while (head < tail) {
      const i = queue[head++];
      for (const offset of offsets) {
        const k = i + offset;
        if (k < first || walk[k] !== 1 || cells[k]) continue;
        if (!land(((k % W) - mx) / unit, (Math.floor(k / W) - mz) / unit)) {
          walk[k] = 2;
          continue;
        }
        walk[k] = 0;
        queue[tail++] = k;
      }
    }
    regions.set(walk, land);
    approaches.set(cells, walk);
    return walk;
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
  return { lookouts, berths, make, clear, deck, floor, eyeFloor, fromPier, nearest, move, visible, sight };
})();
if (typeof module !== "undefined") module.exports = FrostFootways;
