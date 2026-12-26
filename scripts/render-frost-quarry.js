"use strict";
// Side-on frames for the four contracts. Render the real rigs, including the
// motion controller's brace, recoil, pull-through and collapsed poses.
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, ".."),
  files = require("./build-frost");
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
    await page.goto("http://bestiary.invalid/");
    const tags = fs
      .readFileSync(path.join(root, "index.html"), "utf8")
      .match(/<script src="([^"]+)"><\/script>/g);
    for (const tag of tags) {
      const name = tag.split('"')[1];
      await page.addScriptTag({ url: "/" + name });
      if (name.endsWith("/carapace.js")) break;
    }
    if (errors.length) throw errors[0];
    const { data, stats } = await page.evaluate(async () => {
      await Art.ready();
      Art.configure(false);
      Art.detail = "fine";
      const T = THREE,
        W = 480,
        H = 340;
      const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = T.PCFShadowMap;
      gl.setSize(W, H);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xd4e9ff, 0xb78773, 1.31));
      for (const [c, v, x, y, z] of [
        [0xffdfb4, 2.93, -4.5, 6, 4],
        [0x9adeff, 3.54, 2, 4, -4],
        [0xffb670, 0.59, 4, 2, 6],
      ]) {
        const sun = new T.DirectionalLight(c, v);
        sun.position.set(x, y, z);
        // Directional key separates overlapping plates and moving limbs.
        if (x < 0) {
          sun.castShadow = true;
          sun.shadow.mapSize.set(1024, 1024);
          Object.assign(sun.shadow.camera, {
            left: -4.6,
            right: 4.6,
            top: 7,
            bottom: -2.2,
            near: 0.4,
            far: 25,
          });
          sun.shadow.camera.updateProjectionMatrix();
          sun.shadow.normalBias = 0.021;
          sun.shadow.bias = -0.00036;
        }
        scene.add(sun);
      }
      const sheet = document.createElement("canvas");
      sheet.width = W * 8;
      sheet.height = H * 8;
      const ctx = sheet.getContext("2d", { willReadFrequently: true });
      const stats = [];
      for (let i = 0; i < 4; i++) {
        const model = i === 3 ? Art.carapace(0, true) : Art.creature(i + 1, true);
        scene.add(model);
        model.traverse((part) => {
          if (part.isMesh && !part.material?.transparent) part.receiveShadow = part.castShadow = true;
        });
        for (const child of model.children)
          if (child.material?.transparent && !child.isSprite) child.visible = false;
        // Keep one pixel scale and the same sole line for a whole species.
        const zoom = [3.31, 3.53, 4.599, 2.539][i],
          half = (zoom * W) / (2 * H),
          height = 0.398 * zoom;
        const cam = new T.OrthographicCamera(-half, half, zoom / 2, -zoom / 2, 0.1, 60);
        cam.position.set(0, height + 2.47, 18);
        cam.lookAt(0, height, 0);
        const angle = -[1.174, 1.05, 0.86, 0.849][i];
        let minX = W,
          maxX = 0,
          minY = H,
          maxY = 0,
          smallest = Infinity,
          borders = [];
        for (let n = -2; n < 16; n++) {
          const t = 0.573 + n * 0.116;
          const u = { x: 0, z: 0, hp: 1, max: 1, angle, walk: n < 4 ? ((n + 3) * Math.PI) / 2 : 0 };
          if (n >= 7 && n <= 12) {
            const q = n - 7;
            u.hunt = {
              time: Math.max(0, 1 - (q + 1) / 3),
              max: 1,
              active: [0, 0, 0, 0.269, 0.527, 0.772][q],
              span: 1,
            };
            if (n < 10) u.aim = { kind: 0, t: u.hunt.time, max: 1 };
            else u.swing = [0.5, 0.418, 0.219][n - 10];
          }
          if (n >= 13) {
            const heavy = n >= 14;
            u.reaction = {
              life: heavy ? 0.84 : 0.635,
              span: 1,
              hit: { force: heavy ? 1.312 : 0.953, forward: -0.938, side: -0.594, yaw: -0.394, school: 0 },
            };
            if (heavy) u.breach = 0.773;
            if (n === 15) {
              u.fall = 0.417;
              u.reaction = null;
            }
          }
          model.userData.pose(u, t);
          if (n < 0) continue;
          if (n === 15) model.position.y += [0.328, 0.338, 0.338, 0.722][i];
          gl.render(scene, cam);
          const x = (n % 8) * W,
            y = (2 * i + Math.floor(n / 8)) * H;
          ctx.drawImage(gl.domElement, x, y);
          const p = ctx.getImageData(x, y, W, H).data;
          let count = 0,
            clipped = false;
          for (let v = 0; v < H; v++)
            for (let k = 0; k < W; k++) {
              if (p[(v * W + k) * 4 + 3] < 128) continue;
              count++;
              minX = Math.min(minX, k);
              maxX = Math.max(maxX, k);
              minY = Math.min(minY, v);
              maxY = Math.max(maxY, v);
              if (k < 1 || v < 1 || k >= W - 1 || v >= H - 1) clipped = true;
            }
          if (clipped) borders.push(n);
          smallest = Math.min(count, smallest);
        }
        stats.push({ i, minX, maxX, minY, maxY, smallest, borders });
        Art.release(model);
      }
      gl.dispose();
      return { stats, data: sheet.toDataURL("image/png").split(",")[1] };
    });
    if (errors.length) throw errors[0];
    const dest = process.env.FROST_QUARRY_PROOF || path.join(root, "assets/frost/quarry.png");
    console.log(JSON.stringify(stats));
    if (stats.some((row) => row.smallest < 1250 || row.borders.length) && !process.env.FROST_QUARRY_PROOF)
      throw Error("Missing or clipped quarry frame");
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
