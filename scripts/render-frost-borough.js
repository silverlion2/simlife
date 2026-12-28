"use strict";
// Bake the desktop construction palette from real buildings. Compute
// framing in view space, excluding additive pools of light.
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright");
const root = path.resolve(__dirname, "..");
const files = require("./build-frost");
async function bake() {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(Error(m.text().slice(0, 360)));
    });
    await page.route("**/*", (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file)
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset=utf-8><link rel="icon" href="data:,">',
        });
      if (!files.includes(file)) return route.abort();
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto("http://south.invalid/");
    for (const name of ["three", "curtain", "borough", "daylight", "art", "patina", "town", "land", "curtain-art", "parcels"]) {
      await page.addScriptTag({
        url: name === "three" ? "/vendor/three-180.min.js" : "/js/frost/" + name + ".js",
      });
    }
    if (errors.length) throw errors[0];
    const { stats, data } = await page.evaluate(async () => {
      await Art.ready();
      const T = THREE,
        B = FrostBorough,
        W = 224,
        S = 2;
      const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      gl.setSize(W * S, W * S);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xfff8f0, 0xc2cdee, 1.637));
      for (const [c, v, x, y, z] of [
        [0xffe5c2, 2.874, -4.5, 6, 4],
        [0x9bd9ff, 3.736, 2, 3, -4],
        [0xffb073, 0.67, 4, 2, 6],
      ]) {
        const sun = new T.DirectionalLight(c, v);
        sun.position.set(x, y, z);
        scene.add(sun);
      }
      const sheet = document.createElement("canvas");
      sheet.width = W * 4;
      sheet.height = W * Math.ceil(B.types.length / 4);
      const ctx = sheet.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingQuality = "high";
      const stats = [];
      for (const spec of B.types) {
        const k = spec.k;
        const obj = Art.parcels.fitting({
          at: 110,
          k,
          r: 0,
          l: Math.min(spec.top, k === 14 || k === 7 ? 3 : 2),
          c: spec.dye,
          h: k === 1 ? 11 : 0,
          risk: 0,
          priority: 1,
        });
        scene.add(obj);
        const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180);
        cam.position.set(
          [5, 11, 12, 15].includes(k) ? -12 : 13,
          k > 0 && [1, 2, 7, 9, 14, 16, 17, 18].includes(k) ? 12 : 19,
          25,
        );
        cam.lookAt(0, 0, 0);
        cam.updateMatrixWorld(true);
        obj.updateMatrixWorld(true);
        const bounds = new T.Box3(),
          pt = new T.Vector3();
        obj.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material === Art.spill) {
            o.visible = false;
            return;
          }
          const pos = o.geometry.getAttribute("position");
          for (let j = 0; j < pos.count; j++) {
            pt.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
            if (!Number.isFinite(pt.x + pt.y + pt.z)) throw Error("Non-finite model vertex " + k);
            bounds.expandByPoint(pt);
          }
        });
        const p = bounds.getCenter(new T.Vector3()),
          b = bounds.getSize(new T.Vector3()),
          r = Math.max(b.x, b.y) * 0.535;
        Object.assign(cam, { left: p.x - r, right: p.x + r, top: p.y + r, bottom: p.y - r });
        cam.updateProjectionMatrix();
        gl.render(scene, cam);
        const x = W * (k % 4),
          y = W * Math.floor(k / 4);
        ctx.drawImage(gl.domElement, x, y, W, W);
        const buf = ctx.getImageData(x, y, W, W).data;
        let count = 0,
          margin = W;
        for (let j = 0; j < W * W; j++) {
          if (buf[j * 4 + 3] < 128) continue;
          const u = j % W,
            v = Math.floor(j / W);
          count++;
          margin = Math.min(margin, u, v, W - 1 - u, W - 1 - v);
        }
        stats.push([k, count, margin]);
        Art.release(obj);
      }
      gl.dispose();
      return { stats, data: sheet.toDataURL("image/png").split(",")[1] };
    });
    if (errors.length) throw errors[0];
    console.log(stats);
    if (stats.length !== 19 || stats.some(([, count, margin]) => count < 2900 || margin < 2))
      throw Error("Missing or clipped parcel");
    const dest = process.env.FROST_PARCEL_PROOF || path.join(root, "assets/frost/blueprints.png");
    fs.writeFileSync(dest, Buffer.from(data, "base64"));
    console.log("Baked", dest);
  } finally {
    await browser.close();
  }
}
bake().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
