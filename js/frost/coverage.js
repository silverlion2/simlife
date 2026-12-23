"use strict";
// The software WebGL path uses a single sample per pixel. In an
// orthographic fight many pieces of armour are smaller than one sample.
// Remove only triangles that cannot contribute to a pixel. Keep the
// original vertices, UVs, colours, hit surface and index order intact.
Art.coverage = (() => {
  const { T } = Art;
  const viewProjection = new T.Matrix4(),
    modelProjection = new T.Matrix4();
  const viewport = new T.Vector4();
  const { max, min, ceil, floor, abs } = Math;
  const buffers = new WeakMap(),
    precision = new WeakMap();
  const staged = [];
  // Bound the depth scratchpad independently of window size. Two
  // coordinates that map to the same cell are never allowed to hide
  // each other. Treat a hash collision as visible.
  const owner = new Uint32Array(65536),
    tag = new Uint32Array(65536);
  const touched = new Uint16Array(65536);
  const nearZ = new Float32Array(65536),
    farZ = new Float32Array(65536);
  let keep = new Uint8Array(32768);
  function project(dst, pos, mesh, w, h) {
    const a = modelProjection.multiplyMatrices(viewProjection, mesh.matrixWorld).elements;
    // Use integer pixel centres in the same bottom-up coordinates as GL.
    const sx = w * 0.5,
      sy = h * 0.5;
    const xx = a[0] * sx,
      xy = a[4] * sx,
      xz = a[8] * sx,
      ox = (a[12] + 1) * sx - 0.5;
    const yx = a[1] * sy,
      yy = a[5] * sy,
      yz = a[9] * sy,
      oy = (a[13] + 1) * sy - 0.5;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      dst[i] = xx * x + xy * y + xz * z + ox;
      dst[i + 1] = yx * x + yy * y + yz * z + oy;
      dst[i + 2] = a[2] * x + a[6] * y + a[10] * z + a[14];
    }
  }
  // Uncertain edges and overlapping depth intervals survive. Only an
  // unambiguous interior pixel of an opaque face can hide another face.
  function visible(points, src, out, w, h, pad) {
    const size = src.length / 3;
    if (keep.length < size) keep = new Uint8Array(size);
    keep.fill(0, 0, size);
    let hits = 0;
    for (let i = 0, id = 0; i < src.length; i += 3, id++) {
      const a = src[i] * 3,
        b = src[i + 1] * 3,
        c = src[i + 2] * 3;
      const ax = points[a],
        ay = points[a + 1],
        bx = points[b],
        by = points[b + 1],
        cx = points[c],
        cy = points[c + 1];
      const x0 = ceil(min(ax, bx, cx) - pad),
        x1 = floor(max(ax, bx, cx) + pad);
      if (x0 > x1 || x1 < 0 || x0 >= w) continue;
      const y0 = ceil(min(ay, by, cy) - pad),
        y1 = floor(max(ay, by, cy) + pad);
      if (y0 > y1 || y1 < 0 || y0 >= h) continue;
      // Leave broad surfaces to the GPU. Their sample count can grow
      // quadratically with zoom while the submitted vertex count stays fixed.
      if ((x1 + 1 - x0) * (y1 + 1 - y0) > 80) {
        keep[id] = 1;
        continue;
      }
      const ux = bx - ax,
        uy = by - ay,
        vx = cx - bx,
        vy = cy - by,
        wx = ax - cx,
        wy = ay - cy;
      const sign = uy * wx > ux * wy ? 1 : -1;
      const du = (abs(ux) + abs(uy) + 0.15) * pad,
        dv = (abs(vx) + abs(vy) + 0.15) * pad,
        dw = (abs(wx) + abs(wy) + 0.15) * pad;
      const front = min(points[a + 2], points[b + 2], points[c + 2]) - 0.00001;
      const back = max(points[a + 2], points[b + 2], points[c + 2]) + 0.00001;
      if (front <= -1 || back >= 1) {
        keep[id] = 1;
        continue;
      }
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const u = sign * (ux * (y - ay) - uy * (x - ax));
          if (u < -du) continue;
          const v = sign * (vx * (y - by) - vy * (x - bx));
          if (v < -dv) continue;
          const z = sign * (wx * (y - cy) - wy * (x - cx));
          if (z < -dw) continue;
          const cell = ((y & 255) << 8) + (x & 255),
            pixel = (((y & 65535) << 16) | (x & 65535)) >>> 0;
          const prior = owner[cell];
          if (prior && tag[cell] !== pixel) {
            keep[id] = 1;
            continue;
          }
          if (prior && front > farZ[cell]) continue;
          if (u <= du || v <= dv || z <= dw) {
            keep[id] = 1;
            continue;
          }
          if (!prior) touched[hits++] = cell;
          else if (back >= nearZ[cell]) {
            if (back >= farZ[cell]) {
              keep[id] = 1;
              continue;
            }
            keep[prior - 1] = 1;
          }
          owner[cell] = id + 1;
          tag[cell] = pixel;
          nearZ[cell] = front;
          farZ[cell] = back;
        }
    }
    for (let i = 0; i < hits; i++) {
      const cell = touched[i];
      keep[owner[cell] - 1] = 1;
      owner[cell] = 0;
    }
    let n = 0;
    for (let i = 0, id = 0; i < src.length; i += 3, id++)
      if (keep[id]) {
        out[n++] = src[i];
        out[n++] = src[i + 1];
        out[n++] = src[i + 2];
      }
    return n;
  }
  function stage(actor, pad) {
    const surface = actor?.userData.hitSurface;
    if (!surface?.opaque || !actor.visible) return;
    const d = surface.draw,
      g = d.geometry;
    if (
      !d.visible ||
      d.material.transparent ||
      !d.material.depthWrite ||
      d.material.side !== T.DoubleSide ||
      g.index.count < 1800 ||
      g.drawRange.start ||
      g.drawRange.count !== Infinity
    )
      return;
    let buffer = buffers.get(d);
    if (!buffer) {
      const original = surface.geom,
        display = new T.BufferGeometry();
      for (const name in g.attributes) display.setAttribute(name, g.attributes[name]);
      display.boundingSphere = g.boundingSphere;
      const Index = original.index.array.constructor;
      display.setIndex(
        new T.BufferAttribute(new Index(original.index.count), 1).setUsage(T.DynamicDrawUsage),
      );
      buffer = { display, points: new Float32Array(g.attributes.position.array.length) };
      buffers.set(d, buffer);
    }
    d.updateWorldMatrix(true, false);
    const { display, points } = buffer;
    project(points, g.attributes.position.array, d, viewport.z, viewport.w);
    const n = visible(points, g.index.array, display.index.array, viewport.z, viewport.w, pad);
    display.setDrawRange(0, n);
    display.index.clearUpdateRanges();
    if (n) display.index.addUpdateRange(0, n);
    display.index.needsUpdate = true;
    staged.push(d, g);
    d.geometry = display;
  }
  function precisionFor(gl) {
    let pad = precision.get(gl);
    if (pad != null) return pad;
    const ctx = gl.getContext();
    const bits = ctx.getParameter(ctx.SUBPIXEL_BITS);
    // Keep at least half a subpixel plus space for the two matrix
    // multiplications in the vertex shader. MSAA has multiple sample
    // positions, so it keeps the ordinary full draw.
    pad = !ctx.getContextAttributes()?.antialias && bits >= 4 ? max(0.036, 0.5 / 2 ** bits + 0.005) : 0;
    precision.set(gl, pad);
    return pad;
  }
  function render(view, camera) {
    const { gl, scene } = view;
    const pad = precisionFor(gl);
    if (!pad || !camera.isOrthographicCamera || gl.getRenderTarget() || scene.overrideMaterial)
      return gl.render(scene, camera);
    // The viewport rounds differently from the drawing buffer at a
    // fractional pixel ratio. Use the dimensions GL actually receives.
    gl.getCurrentViewport(viewport);
    if (viewport.x || viewport.y || !viewport.z || !viewport.w || viewport.z > 16384 || viewport.w > 16384)
      return gl.render(scene, camera);
    camera.updateMatrixWorld(true);
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    try {
      stage(view.hero, pad);
      for (const actor of view.units.values()) stage(actor, pad);
      gl.render(scene, camera);
    } finally {
      for (let i = 0; i < staged.length; i += 2) staged[i].geometry = staged[i + 1];
      staged.length = 0;
    }
  }
  function dispose(mesh) {
    const buffer = buffers.get(mesh);
    if (buffer) {
      buffer.display.dispose();
      buffers.delete(mesh);
    }
  }
  return { render, dispose };
})();
