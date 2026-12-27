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
  // Chased plate reliefs use their own anatomical rows. Keep every
  // landmark in the raycast surface and coarsen only the index buffers.
  function relief(bucket, first, columns, rows, normal, fast) {
    if (!measuring) return;
    if (normal) grid(bucket, first, columns, rows, normal[0], normal[1]);
    const tiny = (bucket.compact ??= {});
    if (fast) grid(tiny, first, columns, rows, fast[0], fast[1]);
    else omit(tiny, first, (columns + 1) * (rows + 1));
  }
  // Before tailoring, local positions and normals are still mutable.
  // A new geometry must keep the same immutable lower-detail grid plan.
  function blank(original) {
    const copy = new T.BufferGeometry();
    // The typed attribute subclasses would copy both at construction
    // and in .copy(). A blank needs only one array per field.
    const fresh = (a) => new T.BufferAttribute(a.array.slice(), a.itemSize, a.normalized);
    copy.setIndex(fresh(original.index));
    for (const name in original.attributes) copy.setAttribute(name, fresh(original.attributes[name]));
    if (original.userData.polish) copy.userData.polish = original.userData.polish.slice();
    const plan = grids.get(original);
    if (plan) grids.set(copy, plan);
    return copy;
  }
  function note(bucket, geom) {
    if (bucket.compact)
      grids.set(geom, { normal: bucket.loops, compact: bucket.compact.loops, omit: bucket.compact.omitted });
  }
  const select = (i, n, k) => (k === n ? i : Math.round((Math.round((i * k) / n) * n) / k));
  function append(dst, g, offset, low = false, start = dst.length, scratch = null) {
    let head = start;
    const a = g.index.array,
      row = grids.get(g),
      loops = (low ? row?.compact : row?.normal) || [],
      omit = low && row?.omit;
    if (!loops.length && !omit) {
      for (let i = 0; i < a.length; i++) dst[head++] = a[i] + offset;
      return head;
    }
    const points = g.attributes.position.count;
    const map = scratch ?? new Uint32Array(points);
    for (let i = 0; i < points; i++) map[i] = i + offset;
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
      if (u !== v && v !== w && w !== u && u !== 0xffffffff && v !== 0xffffffff && w !== 0xffffffff) {
        dst[head++] = u;
        dst[head++] = v;
        dst[head++] = w;
      }
    }
    return head;
  }
  // A display pass can never add triangles. Share one temporary index
  // list and one part-sized remap across both passes. Only the exact
  // final slices can outlive this call, including after a costume change.
  function levels(parts, indices, vertices) {
    let normal = false,
      fast = false,
      maxPart = 0;
    for (const part of parts) {
      const g = part.mesh.geometry,
        grid = grids.get(g);
      if (!grid) continue;
      if (grid.normal?.length) normal = true;
      if (grid.compact?.length || grid.omit?.length) fast = true;
      maxPart = Math.max(maxPart, g.attributes.position.count);
    }
    if (!normal && !fast) return null;
    const scratch = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    const map = new Uint32Array(maxPart);
    function pass(low, limit) {
      let head = 0;
      for (const part of parts) head = append(scratch, part.mesh.geometry, part.offset / 3, low, head, map);
      if (!head || head >= limit * 0.93) return null;
      const view = scratch.subarray(0, head);
      if (vertices > 65535 && !view.some((i) => i >= 65535)) return new Uint16Array(view);
      return view.slice();
    }
    const regular = normal ? pass(false, indices) : null;
    const compact = fast ? pass(true, regular?.length ?? indices) : null;
    return regular || compact ? { regular, compact } : null;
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
  function attach(draw, { regular, compact }) {
    const full = draw.geometry;
    const variant = (list, source) => {
      if (!list) return source;
      const g = new T.BufferGeometry();
      for (const name in full.attributes) g.setAttribute(name, full.attributes[name]);
      g.setIndex(new T.BufferAttribute(list, 1));
      g.boundingSphere = full.boundingSphere;
      return g;
    };
    const normal = variant(regular, full),
      fast = variant(compact, normal);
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
  // Only for static field drawings. Typed arrays never change after
  // fitting, but each copy must own its GPU buffers, LOD switches and
  // disposal events. Picking and a stopped portrait still see the full mesh.
  function staticCopy(draw) {
    const variants = records.get(draw);
    const base = variants?.full || draw.geometry;
    const g = new T.BufferGeometry();
    for (const [name, a] of Object.entries(base.attributes))
      g.setAttribute(name, new T.BufferAttribute(a.array, a.itemSize, a.normalized));
    g.setIndex(new T.BufferAttribute(base.index.array, 1));
    g.boundingSphere = base.boundingSphere?.clone() ?? null;
    const mesh = new T.Mesh(g, draw.material);
    mesh.receiveShadow = draw.receiveShadow;
    mesh.castShadow = draw.castShadow;
    if (variants) {
      const { full, normal, fast } = variants;
      attach(mesh, {
        regular: normal === full ? null : normal.index.array,
        compact: fast === normal ? null : fast.index.array,
      });
      choose(mesh, Art.detail);
    }
    return mesh;
  }
  function dispose(o) {
    const g = records.get(o);
    if (!g) return;
    for (const group of new Set([g.full, g.fast, g.normal])) if (group !== o.geometry) group.dispose();
    records.delete(o);
  }
  return {
    actor,
    measuring: () => measuring,
    relief,
    section,
    sweep,
    note,
    blank,
    append,
    levels,
    attach,
    choose,
    photo,
    staticCopy,
    dispose,
  };
})();
