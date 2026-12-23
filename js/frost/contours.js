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
  function compact(radius, max) {
    return Math.min(
      max,
      radius < 0.024
        ? 3
        : radius < 0.065
          ? 4
          : radius < 0.14
            ? 6
            : radius < 0.38
              ? 8
              : radius < 0.78
                ? 12
                : 18,
    );
  }
  // Only omit whole sub-pixel ornaments. Preserve the long parts of a
  // weapon even when its cross-section is narrower than a helmet rivet.
  function omit(bucket, base, length) {
    if (!bucket.omitted) bucket.omitted = [];
    bucket.omitted.push(base, length);
  }
  function section(bucket, base, g, w, h, d) {
    if (!measuring) return;
    const tiny = (bucket.compact ??= {});
    const size = Math.max(Math.abs(w), Math.abs(h), Math.abs(d));
    shape(bucket, base, g, w, h, d, count);
    if (size < 0.024) omit(tiny, base, g.attributes.position.count);
    else shape(tiny, base, g, w, h, d, compact);
  }
  function shape(bucket, base, g, w, h, d, count) {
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
        p.tube < (count === compact ? 0.066 : 0.036) ? Math.min(3, p.radialSegments) : p.radialSegments,
      );
    } else if (g.type === "SphereGeometry") {
      const n = count(p.radius * Math.max(w, h, d), p.widthSegments);
      const rows = Math.min(
        p.heightSegments,
        n <= 4 ? 2 : n <= 6 ? 4 : n <= 8 ? (count === compact ? 4 : 6) : p.heightSegments,
      );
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
    const last = path.length - 1;
    grid(bucket, first, sides, last, count(r, sides), last);
    const tiny = (bucket.compact ??= {});
    if (r < 0.0045) omit(tiny, first, (sides + 1) * path.length);
    else
      grid(
        tiny,
        first,
        sides,
        last,
        compact(r, sides),
        r < 0.038 && last > 3 ? Math.ceil(last * 0.69) : last,
      );
  }
  function note(bucket, geom) {
    if (bucket.compact)
      grids.set(geom, { normal: bucket.loops, compact: bucket.compact.loops, omit: bucket.compact.omitted });
  }
  const select = (i, n, k) => (k === n ? i : Math.round((Math.round((i * k) / n) * n) / k));
  function append(dst, g, offset, low = false) {
    const a = g.index.array,
      row = grids.get(g),
      loops = (low ? row?.compact : row?.normal) || [],
      omit = low && row?.omit;
    if (!loops.length && !omit) {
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
    if (omit) for (let i = 0; i < omit.length; i += 2) map.fill(0xffffffff, omit[i], omit[i] + omit[i + 1]);
    for (let i = 0; i < a.length; i += 3) {
      const u = map[a[i]],
        v = map[a[i + 1]],
        w = map[a[i + 2]];
      if (u !== v && v !== w && w !== u && u !== 0xffffffff && v !== 0xffffffff && w !== 0xffffffff)
        dst.push(u, v, w);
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
  function attach(draw, indices, lowest) {
    const full = draw.geometry;
    const variant = (list, source) => {
      if (!list?.length || list.length >= source.index.count * 0.93) return source;
      const g = new T.BufferGeometry();
      for (const name in full.attributes) g.setAttribute(name, full.attributes[name]);
      g.setIndex(list);
      g.boundingSphere = full.boundingSphere;
      return g;
    };
    const normal = variant(indices, full),
      fast = variant(lowest, normal);
    if (fast === full) return;
    records.set(draw, { full, normal, fast });
    draw.raycast = exactPick;
  }
  function choose(draw, detail) {
    const record = records.get(draw);
    if (record)
      draw.geometry = detail === "fine" ? record.full : detail === "fast" ? record.fast : record.normal;
  }
  function photo(scene) {
    const reset = [];
    scene.traverse((o) => {
      const g = records.get(o.userData.surfaceCopy || o);
      if (g && o.geometry !== g.full) {
        reset.push([o, o.geometry]);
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
    for (const group of new Set([g.full, g.fast, g.normal])) if (group !== o.geometry) group.dispose();
    records.delete(o);
  }
  return { actor, measuring: () => measuring, section, sweep, note, append, attach, choose, photo, dispose };
})();
