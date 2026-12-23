"use strict";
// Keep a second set of display indices for tiny round parts. Joint
// poses, exact picking, stuck arrows and scratches always share the
// original vertices and full contact topology. Only the triangle list
// sent to a software renderer during combat changes.
Art.contours = (() => {
  const { T } = Art;
  const grids = new WeakMap(),
    records = new WeakMap();
  let measuring = false;
  function actor(factory) {
    const was = measuring;
    measuring = !!Art.software;
    try {
      return factory();
    } finally {
      measuring = was;
    }
  }
  function count(radius, max) {
    return Math.min(
      max,
      radius < 0.033
        ? 4
        : radius < 0.083
          ? 6
          : radius < 0.187
            ? 8
            : radius < 0.368
              ? 12
              : radius < 0.73
                ? 18
                : max,
    );
  }
  function grid(bucket, first, columns, rows, n, m) {
    if (n >= columns && m >= rows) return;
    if (!bucket.loops) bucket.loops = [];
    bucket.loops.push(first, columns, rows, n, m);
  }
  function section(bucket, base, g, w, h, d) {
    if (!measuring) return;
    const p = g.parameters;
    if (!p) return;
    if (g.type === "TorusGeometry") {
      const r = p.radius * Math.max(w, h, d),
        n = count(r, p.tubularSegments);
      grid(
        bucket,
        base,
        p.tubularSegments,
        p.radialSegments,
        n,
        p.tube < 0.036 ? Math.min(3, p.radialSegments) : p.radialSegments,
      );
    } else if (g.type === "SphereGeometry") {
      const n = count(p.radius * Math.max(w, h, d), p.widthSegments);
      const rows = Math.min(p.heightSegments, n <= 4 ? 2 : n <= 6 ? 4 : n <= 8 ? 6 : p.heightSegments);
      grid(bucket, base, p.widthSegments, p.heightSegments, n, rows);
    } else if (g.type === "CylinderGeometry" || g.type === "ConeGeometry") {
      const r = Math.max(p.radiusTop || 0, p.radiusBottom || 0, p.radius || 0) * Math.max(w, d);
      const k = p.radialSegments,
        n = count(r, k);
      if (n >= k) return;
      grid(bucket, base, k, p.heightSegments, n, p.heightSegments);
      // Cap centres have one copy per sector, followed by a ring
      // with a duplicate seam. Leave those centres distinct.
      if (!p.openEnded) {
        let ring = base + (k + 1) * (p.heightSegments + 1) + k;
        if (p.radiusTop > 0) {
          grid(bucket, ring, k, 0, n, 0);
          ring += 2 * k + 1;
        }
        if (p.radiusBottom > 0 || p.radius > 0) grid(bucket, ring, k, 0, n, 0);
      }
    } else if (g.type === "LatheGeometry") {
      let r = 0;
      for (const q of p.points) r = Math.max(r, q.x);
      grid(
        bucket,
        base,
        p.points.length - 1,
        p.segments,
        p.points.length - 1,
        count(r * Math.max(w, d), p.segments),
      );
    }
  }
  function sweep(bucket, first, sides, path) {
    if (!measuring || sides <= 4) return;
    let r = 0;
    for (const p of path) r = Math.max(r, p[3]);
    grid(bucket, first, sides, path.length - 1, count(r, sides), path.length - 1);
  }
  function note(bucket, geom) {
    if (bucket.loops) grids.set(geom, bucket.loops);
  }
  const select = (i, n, k) => (k === n ? i : Math.round((Math.round((i * k) / n) * n) / k));
  function append(dst, g, offset) {
    const a = g.index.array,
      loops = grids.get(g);
    if (!loops) {
      for (let i = 0; i < a.length; i++) dst.push(a[i] + offset);
      return;
    }
    const map = new Uint32Array(g.attributes.position.count);
    for (let i = 0; i < map.length; i++) map[i] = i + offset;
    for (let k = 0; k < loops.length; k += 5) {
      const base = loops[k],
        cols = loops[k + 1],
        rows = loops[k + 2],
        n = loops[k + 3],
        m = loops[k + 4];
      let slot = base;
      for (let j = 0; j <= rows; j++) {
        const y = select(j, rows, m) * (cols + 1) + offset + base;
        for (let i = 0; i <= cols; i++) map[slot++] = y + select(i, cols, n);
      }
    }
    for (let i = 0; i < a.length; i += 3) {
      const u = map[a[i]],
        v = map[a[i + 1]],
        w = map[a[i + 2]];
      if (u !== v && v !== w && w !== u) dst.push(u, v, w);
    }
  }
  function exactPick(ray, hits) {
    const current = this.geometry;
    try {
      this.geometry = records.get(this).full;
      T.Mesh.prototype.raycast.call(this, ray, hits);
    } finally {
      this.geometry = current;
    }
  }
  function attach(draw, indices) {
    const full = draw.geometry;
    if (!indices || indices.length >= full.index.count * 0.93 || !indices.length) return;
    const fast = new T.BufferGeometry();
    for (const name in full.attributes) fast.setAttribute(name, full.attributes[name]);
    fast.setIndex(indices);
    fast.boundingSphere = full.boundingSphere;
    records.set(draw, { fast, full });
    draw.raycast = exactPick;
  }
  function choose(draw, detail) {
    const record = records.get(draw);
    if (record) draw.geometry = detail ? record.full : record.fast;
  }
  function photo(scene) {
    const reset = [];
    scene.traverse((o) => {
      const g = records.get(o.userData.surfaceCopy || o);
      if (g && o.geometry === g.fast) {
        reset.push([o, g.fast]);
        o.geometry = g.full;
      }
    });
    return () => {
      for (const [o, fast] of reset) o.geometry = fast;
    };
  }
  function dispose(o) {
    const g = records.get(o);
    if (!g) return;
    if (g.full !== o.geometry) g.full.dispose();
    if (g.fast !== o.geometry) g.fast.dispose();
    records.delete(o);
  }
  return { actor, measuring: () => measuring, section, sweep, note, append, attach, choose, photo, dispose };
})();
