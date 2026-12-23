"use strict";
// Render all eight expedition guardians from the real battle rigs.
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
      if (m.type() === "warning" && m.text().includes("crop")) console.warn(m.text());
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
      if (name.endsWith("/dragon.js")) break;
    }
    if (errors.length) throw errors[0];
    const { stats, data } = await page.evaluate(async () => {
      await Art.ready();
      Art.configure(false);
      Art.detail = "fine";
      const T = THREE,
        W = 384,
        H = 256,
        cols = 10,
        frames = 20,
        foot = 216,
        width = 1016,
        height = 718;
      const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      gl.setSize(width, height);
      gl.setClearColor(0x000000, 0);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xdde9ff, 0xb8876a, 1.68));
      for (const [tone, strength, x, y, z] of [
        [0xffdfac, 2.63, -6, 9, 5],
        [0x7ccdff, 3.162, 2, 4, -5],
        [0xb8caff, 0.71, 4, 1, 5],
      ]) {
        const light = new T.DirectionalLight(tone, strength);
        light.position.set(x, y, z);
        scene.add(light);
      }
      function surface(w, h) {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const c = canvas.getContext("2d", { willReadFrequently: true });
        c.imageSmoothingQuality = "high";
        return c;
      }
      function bounds(c, x, y, w, h) {
        const pixels = c.getImageData(x, y, w, h).data;
        let count = 0,
          left = w,
          top = h,
          right = 0,
          bottom = 0;
        for (let v = 0; v < h; v++)
          for (let u = 0; u < w; u++) {
            if (pixels[4 * (v * w + u) + 3] < 98) continue;
            count++;
            left = Math.min(left, u);
            top = Math.min(top, v);
            right = Math.max(right, u);
            bottom = Math.max(bottom, v);
          }
        return { left, top, right, bottom, count };
      }
      const out = surface(cols * W, H * 16),
        stats = [];
      for (let i = 0; i < 8; i++) {
        const site = i % 4,
          boss = i >= 4;
        const model =
          i === 3
            ? Art.reefHunter(0, true, 2)
            : i === 7
              ? Art.drake(true)
              : Art.warrior(boss ? 2 : site === 2 ? 1 : 0, site, [], false, null, {
                  vault: boss && site === 2,
                  elite: boss ? 0 : site + 1,
                });
        scene.add(model);
        model.traverse((o) => {
          if (o.isSprite || o.material?.transparent) o.visible = false;
        });
        const size = [5.42, 5.72, 5.75, 6.47, 9.84, 9.74, 9.61, 12.89][i];
        const half = (size * width) / (height * 2),
          mid = 0.238 * size;
        const cam = new T.OrthographicCamera(-half, half, size * 0.5, -size * 0.5, 0.1, 70);
        cam.position.set(0, mid + 2.14, 22);
        cam.lookAt(0, mid, 0);
        const angle = [-1.051, -0.962, -0.998, -0.96, -1.03, -0.99, -0.936, -0.82][i];
        const captures = [];
        const g = new Frost.World(Frost.initial(0));
        g.zone = site;
        g.h.x = Math.sin(angle) * 1.83;
        g.h.z = Math.cos(angle) * 1.83;
        const blade = i < 2 ? FrostThreat.start(g, { x: 0, z: 0, angle, elite: site + 1 }) : null;
        let scale = 10,
          error = false,
          min = Infinity,
          extreme = 0;
        const pivot = Math.round(height * 0.738);
        // Use a single camera and sole for every attack, stagger, and fall
        // in a row pair. Individual frames must not be independently fitted.
        for (let n = -2; n < frames; n++) {
          const t = 0.681 + 0.104 * n;
          const step = n < 6 ? ((n + 7) * Math.PI) / 3 : 0;
          const u = {
            x: 0,
            z: 0,
            hp: 100,
            max: 100,
            angle,
            walk: step,
            stun: 0,
            swing: 0,
            flash: 0,
            turn: 0,
            cool: 0,
            dash: 0,
          };
          if (n >= 9 && n <= 11) {
            const q = (n - 8) / 3;
            u.wind = { t: 1 - 0.832 * q, max: 1, angle, ranged: site === 2 };
            if (i === 3) u.cast = { id: 0, t: 1 - q, max: 1 };
            if (i === 7) u.intent = { shape: "fan", t: 1 - q, max: 1 };
          }
          if (n >= 12 && n <= 15) u.swing = (boss ? 0.55 : 0.32) * [0.973, 0.782, 0.474, 0.104][n - 12];
          if (n >= 16) {
            const hard = n > 16;
            u.reaction = {
              life: hard ? 0.793 : 0.762,
              span: 1,
              hit: {
                force: hard ? 1.42 : 0.912,
                side: hard ? 0.557 : -0.587,
                yaw: -0.864,
                forward: -0.991,
                school: 1,
              },
            };
            u.stun = 0.368;
            if (hard) {
              u.breach = 1.05;
              u.dents = 1;
              u.firstBreak = -1;
              u.staggered = 0.331;
            }
            if (n >= 18) {
              u.fall = n === 18 ? 0.205 : 0.402;
              u.reaction = null;
              u.dents = 2;
            }
          }
          // The foot plant controller works in world coordinates. March
          // the root one whole stride, then recenter only for the camera.
          const travel = Math.min(0, n - 5) * 0.2474 * model.scale.y;
          u.x = Math.sin(angle) * travel;
          u.z = Math.cos(angle) * travel;
          if (blade && n >= 9 && n <= 13) {
            u.wind = blade;
            blade.t = n <= 11 ? blade.span + (11 - n) * 0.083 : blade.span * (n === 12 ? 0.69 : 0.25);
            Art.bindSteel.approach({ game: g }, u, model);
          }
          model.userData.pose(u, t);
          model.position.x -= u.x;
          model.position.z -= u.z;
          if (n < 0) continue;
          gl.render(scene, cam);
          const src = surface(width, height);
          src.drawImage(gl.domElement, 0, 0);
          const box = bounds(src, 0, 0, width, height);
          const { left, top, right, bottom } = box;
          if (top < 2 || left < 2 || bottom > height - 3 || right > width - 3) {
            error = true;
            console.warn("source crop", i, n, left, top, right, bottom);
          }
          const extent = Math.max(width * 0.5 - left, right - width * 0.5);
          extreme = Math.max(extreme, extent);
          const srcFoot = n >= 18 || (site === 3 && bottom > pivot + height * 0.08) ? bottom - 5 : pivot;
          scale = Math.min(
            scale,
            (W * 0.5 - 5) / extent,
            (foot - 5) / (srcFoot - top),
            (H - foot - 5) / Math.max(1, bottom - srcFoot),
          );
          captures.push({ src, srcFoot });
        }
        for (const [n, { src, srcFoot }] of captures.entries()) {
          const x = (n % cols) * W,
            y = (i * 2 + Math.floor(n / cols)) * H;
          out.save();
          out.beginPath();
          out.rect(x, y, W, H);
          out.clip();
          out.drawImage(
            src.canvas,
            x + W / 2 - width * scale * 0.5,
            y + foot - srcFoot * scale,
            width * scale,
            height * scale,
          );
          out.restore();
          src.canvas.width = 1;
          const { left, top, right, bottom, count } = bounds(out, x, y, W, H);
          if (left <= 0 || top <= 0 || right >= W - 1 || bottom >= H - 1) error = true;
          min = Math.min(min, count);
        }
        Art.release(model);
        stats.push({ i, scale: +scale.toFixed(3), extreme, min, error });
      }
      gl.dispose();
      return { stats, data: out.canvas.toDataURL("image/png").split(",")[1] };
    });
    if (errors.length) throw errors[0];
    console.table(stats);
    if (stats.some((row) => row.error || row.min < 1650) && !process.env.FROST_GUARDIANS_PROOF)
      throw Error("Missing or clipped guardian");
    const dest = process.env.FROST_GUARDIANS_PROOF || path.join(root, "assets/frost/sentries.png");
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
