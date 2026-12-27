"use strict";
// The live hardware path projects solids in front of a moving actor.
// Exercise it even under a headless WebGL driver. An ordinary city
// seed has three vaulted approaches which cross the fixed camera.
const desktop = require("./pc-fixture");
const fs = require("node:fs"),
  path = require("node:path");
const assert = require("node:assert/strict");
if (!process.argv.includes("--source")) process.argv.push("--source");
const all = process.argv.includes("--all");
const wide = process.argv.includes("--wide");
async function inspect({ zone, wide }) {
  await Art.ready();
  const T = THREE,
    F = Frost,
    seed = 1480345;
  const start = F.initial(0);
  start.delve.victories.fill(1);
  const g = new F.World(
    start,
    () => {},
    () => seed / 4294967296,
  );
  if (!FrostDelve.camp(g, zone)) throw Error("camp");
  const [x, z] = [
    [7.792, -29.982],
    [-8.772, -31.8],
    [4.964, -31.8],
  ][zone];
  if (!FrostCatacomb.inside(g.delve.map, x, z)) throw Error("approach changed");
  Object.assign(g.h, { x, z, angle: 0.49 });
  const canvas = document.createElement("canvas");
  localStorage.setItem("frost.quality", wide ? "fine" : "auto");
  const v = new FrostView(g, canvas, document.createElement("canvas"));
  if (v.software || v.chase) throw Error("direct view required");
  const wall = v.landscape.children.find((o) => o.userData.seaTime);
  let focus;
  wall.traverse((o) => {
    if (focus || !o.material?.customProgramCacheKey().startsWith("street-arch:")) return;
    const s = { ...T.ShaderLib.phong, uniforms: {} };
    o.material.onBeforeCompile(s, v.gl);
    focus = s.uniforms.streetEye.value;
  });
  if (!focus) throw Error("no stonework");
  const gl = v.gl.getContext(),
    images = {};
  const state = JSON.stringify(g.s);
  const frame = (title, cut) => {
    v.draw(0, true);
    if (!cut) focus.y = -1;
    Art.lighting.render(v, v.scene, v.camera);
    if (
      gl.getError() !== gl.NO_ERROR ||
      v.gl.getRenderTarget() ||
      v.gl.info.programs.some((p) => p.diagnostics?.runnable === false)
    )
      throw Error("WebGL " + title);
    images[title] = canvas.toDataURL("image/png").split(",")[1];
    if (JSON.stringify(g.s) !== state) throw Error("camera changed progress");
  };
  frame("wall", false);
  frame("arch", true);
  if (focus.y <= 0) throw Error("eye did not follow hero");
  // Compare identical frames with and without the view-dependent material.
  // The fixture can affect only pixels near the body in screen space.
  const mid = v.project(g.h, 1.45);
  const uv = [mid[0] / v.w, mid[1] / v.h],
    scale = 1 / (v.camera.top - v.camera.bottom);
  if (wide) {
    FrostPursuit.start(v);
    frame("follow", true);
    FrostPursuit.stop(v);
    frame("back", true);
  }
  return { images, uv, scale };
}
desktop(
  "gallery-" + (wide ? "wide" : "direct"),
  async ({ open, context, check, dir }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const source = fs.readFileSync(path.resolve(__dirname, "../../js/frost/view.js"), "utf8");
    const body = source.replace("this.software = cpuRenderer(context);", "this.software = false;");
    assert.notEqual(body, source);
    await context.route("**/view.js", (r) => r.fulfill({ body, contentType: "text/javascript" }));
    const sharp = require("sharp");
    sharp.concurrency(1);
    for (const zone of all ? [0, 1, 2] : [0]) {
      const p = await open();
      const { images, uv, scale } = await p.evaluate(inspect, { zone, wide });
      check();
      await p.close();
      for (const [name, b64] of Object.entries(images)) {
        const file = path.join(dir, zone + "-" + name + ".png");
        fs.writeFileSync(file, Buffer.from(b64, "base64"));
      }
      const pixels = (tag) =>
        sharp(path.join(dir, zone + "-" + tag + ".png"))
          .removeAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
      const a = await pixels("arch"),
        b = await pixels("wall"),
        { width: w, height: h } = a.info;
      let marked = 0,
        far = 0,
        inside = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 3;
          const rgb = (j) => Math.abs(a.data[i + j] - b.data[i + j]);
          if (rgb(0) + rgb(1) + rgb(2) < 36) continue;
          const u = (x - uv[0] * w) / (scale * h),
            v = (y - uv[1] * h) / (scale * h);
          if (Math.hypot(u, v) > 3.01) far++;
          if (Math.abs(u) < 0.39 && Math.abs(v) < 0.77) inside++;
          marked++;
        }
      console.log({ zone, w, h, marked, inside, far });
      assert(inside > (scale * h) ** 2 * 0.113, "armour still behind wall");
      assert(far < marked * 0.028, "street changed away from the knight");
      if (wide) assert(images.follow !== images.arch && images.back !== images.follow);
    }
    console.log("PASS three-dimensional masonry and the moving knight");
  },
  { width: wide ? 1600 : 1088, height: wide ? 960 : 680, timeout: 280000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
