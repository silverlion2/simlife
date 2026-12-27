"use strict";
// Read the production shader against exact subpixel coverage. Menus and
// caption canvases never enter either of these two GL paths.
const desktop = require("./pc-fixture");
async function inspect() {
  const T = THREE,
    L = Art.lighting,
    AA = Art.antialias;
  const gl = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  const ctx = gl.getContext();
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const view = { gl, quality: "fine", software: true };
  const w = 463,
    h = 257,
    y0 = 51.41,
    slope = 0.437;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(0, w, h, 0, 0.1, 12);
  cam.position.z = 2;
  cam.updateMatrixWorld(true);
  gl.setSize(w, h, false);
  gl.setClearColor(0, 0);
  const add = (x0, x1, y1, y2, y3, y4, c) => {
    const points = [x0, y1, 0, x1, y2, 0, x1, y3, 0, x0, y4, 0];
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: c }));
    scene.add(mesh);
    return mesh;
  };
  const dark = add(-1, w + 1, -1, -1, h + 1, h + 1, 0x232323);
  const blade = add(0, w, y0, y0 + w * slope, y0 + w * slope + 8, y0 + 8, 0xb7b7b7);
  dark.position.z = -0.001;
  // A one-pixel wire. Removing it entirely would score well on the
  // uniform regions and make the equipment unreadable at game scale.
  const pin = add(84, w - 84, 43, 43, 44, 44, 0xb7b7b7);
  const read = () => {
    const data = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, data);
    check(ctx.getError() === ctx.NO_ERROR, "invalid GL state");
    for (const p of gl.info.programs) check(p.diagnostics?.runnable !== false, "shader not runnable");
    return data;
  };
  const stats = [];
  for (const mode of ["raw", "post", "layer"]) {
    dark.visible = mode !== "layer";
    gl.render(scene, cam);
    const i0 = read();
    const mem = { ...gl.info.memory };
    const draw = () => {
      if (mode === "post") L.render(view, scene, cam);
      if (mode === "layer") AA.resolve(view);
    };
    draw();
    const i1 = read();
    const channel = mode === "layer" ? 3 : 0;
    const full = mode === "layer" ? 255 : 183;
    const minimum = mode === "layer" ? 0 : 35;
    let raw = 0,
      filtered = 0,
      count = 0,
      unseen = 0,
      miss = 0,
      worst = 0,
      soft = 0;
    const sample = (a, x, y) => a[(y * w + x) * 4 + channel];
    const pixel = (v) => Math.max(0, Math.min(1, v));
    const area = (r) =>
      r < 0
        ? 0
        : r < slope
          ? (r * r) / (2 * slope)
          : r < 1
            ? r - slope * 0.5
            : r < 1 + slope
              ? 1 - (1 + slope - r) ** 2 / (2 * slope)
              : 1;
    for (let x = 100; x < w - 100; x++) {
      const edge = y0 + x * slope;
      for (let y = Math.floor(edge) - 3; y < Math.floor(edge) + 12; y++) {
        const r = y + 1 - edge;
        const v = pixel(area(r) - area(r - 8));
        const lo = sample(i1, x, Math.floor(edge) - 6);
        const hi = sample(i1, x, Math.floor(edge) + 4);
        // Radiance is linear before the final colour transformation.
        const expected =
          mode === "post"
            ? (lo ** 2.2 + (hi ** 2.2 - lo ** 2.2) * v) ** (1 / 2.2)
            : minimum + (full - minimum) * v;
        raw += (sample(i0, x, y) - expected) ** 2;
        filtered += (sample(i1, x, y) - expected) ** 2;
        if (v > 0.06 && v < 0.94 && Math.abs(sample(i1, x, y) - sample(i0, x, y)) > 3) soft++;
        count++;
        if (mode === "layer") {
          const k = 4 * (w * y + x),
            alpha = i1[k + 3];
          check(
            i1[k] <= alpha + 1 && i1[k + 1] <= alpha + 1 && i1[k + 2] <= alpha + 1,
            "stray colour around the transparent mesh",
          );
        }
      }
      // Both probes stay well inside the vignette.
      if (sample(i1, x, 43) < minimum + (full - minimum) * 0.613) miss++;
      if (Math.abs(sample(i1, x, 61) - minimum) > 2) unseen++;
      worst = Math.max(worst, Math.abs(sample(i1, x, 57) - sample(i0, x, 57)));
    }
    const entry = { mode, count, soft, miss, unseen, worst, ratio: +Math.sqrt(filtered / raw).toFixed(3) };
    stats.push(entry);
    check(!miss && !unseen && worst <= 2, "lost wire or flat colour " + JSON.stringify(entry));
    if (mode !== "raw")
      check(entry.ratio < 0.879 && soft > 250, "did not reduce single sample steps " + JSON.stringify(entry));
    if (mode === "layer") {
      // Draw exactly the same sloping strip, then resolve only the tiles
      // around a pair of fighters far apart. Pixels between them must
      // remain unchanged, including the background alpha.
      const camera = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 12);
      camera.position.z = 2;
      camera.updateMatrixWorld();
      const actor = (x) => {
        const r = new T.Group();
        r.position.set(x, x * 0.437 + 0.4, 0);
        r.updateMatrixWorld();
        return r;
      };
      const hero = actor(-8),
        other = actor(8);
      const field = { gl, camera, hero, units: new Map([[1, other]]) };
      for (const flip of [false, true]) {
        other.visible = !flip;
        gl.render(scene, cam);
        AA.resolve(field);
        const slice = read();
        const counts = [0, 0, 0];
        for (let x = 35; x < w - 35; x++)
          for (let y = 0; y < h; y++) {
            const i = (y * w + x) * 4;
            const span = ((x + 0.5) * 32) / w - 16;
            const left = Math.abs(span + 8) < 2.7;
            const right = Math.abs(span - 8) < 2.7;
            const gap = Math.abs(span) < 3.35;
            if (!left && !right && !gap) continue;
            // The separate horizontal wire is well below both fighters.
            const height = ((y + 0.5) * 18) / h - 9;
            if (!gap && Math.abs(height - ((left ? -8 : 8) * 0.437 + 1.64)) > 2.7) continue;
            const target = left || (right && !flip) ? i1 : i0;
            for (let j = 0; j < 4; j++)
              check(
                slice[i + j] === target[i + j],
                "tile leaked into the gap or clipped a fighter at " +
                  [x, y, j, flip, slice[i + j], target[i + j]],
              );
            if (i1[i + 3] !== i0[i + 3]) counts[left ? 0 : right ? 1 : 2]++;
          }
        check(
          counts.every((n) => n > 75) && gl.autoClear,
          "insufficient edge coverage or changed clear state",
        );
      }
      gl.render(scene, cam);
      AA.resolve({ ...field, camera: new T.PerspectiveCamera() });
      check(
        read().every((n, i) => n === i1[i]),
        "cached tiles persisted in close focus",
      );
    }
    for (const [x, y] of [
      [523, 283],
      [410, 306],
      [w, h],
    ]) {
      gl.setSize(x, y, false);
      gl.render(scene, cam);
      draw();
      check(!gl.getRenderTarget() && ctx.getError() === ctx.NO_ERROR, "viewport state");
    }
    L.release(view);
    check(
      gl.info.memory.textures === mem.textures && gl.info.memory.geometries === mem.geometries,
      "resize leaked targets",
    );
  }
  for (const o of [blade, dark, pin]) {
    o.geometry.dispose();
    o.material.dispose();
  }
  gl.dispose();
  return stats;
}
desktop(
  "edge-resolve",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    const stats = await page.evaluate(inspect);
    check();
    console.log("Checked edge coverage, wire contrast and transparent alpha", stats);
  },
  { width: 960, height: 600, timeout: 135000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
