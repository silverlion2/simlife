"use strict";
// Captures the same rigid assembly as the depot, including the fast
// renderer, without requiring mission rewards or editing any player save.
// This small fixture scene intentionally contains only a podium and lights.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../.."),
  files = require("../../scripts/build-frost");
const out = path.join(root, "artifacts/frost/waycoach");
async function render() {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    fs.mkdirSync(out, { recursive: true });
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 1400));
    });
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== "post-engine.invalid") return route.abort();
      const file = url.pathname.slice(1);
      if (!file)
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset=utf-8><link rel="icon" href="data:,">',
        });
      if (!files.includes(file)) return route.abort();
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto("http://post-engine.invalid/");
    for (const file of ["vendor/three-180.min", "js/frost/daylight", "js/frost/art", "js/frost/waycoach"])
      await page.addScriptTag({ url: "/" + file + ".js" });
    assert.deepEqual(errors, []);
    const frames = await page.evaluate(async () => {
      await Art.ready();
      const { T, Form, tau, alloy } = Art,
        w = 1152,
        h = 880;
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(w, h);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      const scene = new T.Scene();
      scene.background = new T.Color(0x101a22);
      const sky = new T.HemisphereLight(0xdeebff, 0xbc7952, 1.33);
      const sun = new T.DirectionalLight(0xffdfb9, 2.496);
      sun.position.set(-4.23, 7.21, 4.26);
      sun.castShadow = true;
      Object.assign(sun.shadow.camera, {
        near: 0.08,
        far: 23,
        left: -3.2,
        right: 3.2,
        bottom: -3.2,
        top: 3.2,
      });
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.014;
      sun.shadow.bias = -0.00031;
      const rim = new T.DirectionalLight(0x98dcff, 2.789);
      rim.position.set(3.19, 4, -5.52);
      const fill = new T.DirectionalLight(0xffc892, 0.79);
      fill.position.set(4.01, 2.15, 5.12);
      scene.add(sky, sun, rim, fill);
      const f = new Form(),
        plinth = alloy(0x202c37),
        oak = alloy(0x89653c);
      f.turn(
        plinth,
        0,
        -0.24,
        0,
        [
          [0, 2.23],
          [0.141, 2.31],
          [0.208, 2.25],
          [0.233, 2.189],
          [0.234, 0],
        ],
        1,
        72,
      );
      for (const r of [2.15, 2.212]) f.hoop(oak, 0, -0.028, 0, r, 0.013, Math.PI / 2, 0, 0, 72);
      for (let i = 0; i < 48; i++) {
        const a = (tau * i) / 48;
        f.box(
          oak,
          2.033 * Math.sin(a),
          -0.005,
          2.033 * Math.cos(a),
          0.016,
          0.007,
          i % 4 ? 0.049 : 0.106,
          0,
          a,
        );
      }
      const stage = f.bake();
      scene.add(stage);
      const camera = new T.OrthographicCamera(-2.615, 2.615, 2, -2, 0.1, 41);
      const sample = document.createElement("canvas");
      sample.width = w;
      sample.height = h;
      const ctx = sample.getContext("2d", { willReadFrequently: true });
      const result = [];
      let actor;
      function photo(name, input, time, angle = -0.781, lift = 0.433) {
        actor.userData.pose(input, time);
        camera.position.set(Math.sin(angle) * 10, 1.302 + lift * 10, Math.cos(angle) * 10);
        camera.lookAt(0, 1.302, 0);
        renderer.render(scene, camera);
        if (renderer.info.programs.some((p) => p.diagnostics?.runnable === false))
          throw Error("coach shader did not link");
        ctx.drawImage(renderer.domElement, 0, 0);
        const pixels = ctx.getImageData(0, 0, w, h).data;
        let light = 0,
          hash = 0;
        for (let i = 0; i < pixels.length; i += 52) {
          hash = Math.imul(hash, 31) + pixels[i] * 3 + pixels[i + 1] * 7 + pixels[i + 2];
          if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 407) light++;
        }
        result.push({
          name,
          light,
          hash: hash >>> 0,
          calls: renderer.info.render.calls,
          tris: renderer.info.render.triangles,
          png: name === "repeat" ? "" : sample.toDataURL("image/png").split(",")[1],
        });
      }
      Art.configure(false);
      Art.detail = "fine";
      actor = Art.waycoach.create(true);
      scene.add(actor);
      const levels = [3, 3, 3],
        engine = { levels, meters: 17.623, speed: 4.7, turn: 0.69 };
      photo("01-first-mail", {}, 0.318, 0.73);
      photo("02-plough", { levels: [1, 0, 0] }, 1.3);
      photo(
        "03-steam",
        { levels: [2, 1, 1], meters: 1.225, speed: 4.7, whistle: 0.906 },
        2.038,
        -1.306,
        0.253,
      );
      photo("04-beacon", engine, 2.4);
      photo("05-aid", { ...engine, bay: 1 }, 4.815, -2.241);
      photo("06-arrival", { levels, bay: 1, dock: 1 }, 2.91, Math.PI - 0.54, 0.218);
      const firing = { ...engine, bay: 2, yaw: 0.219, tilt: 0.243 };
      photo("07-gun", firing, 1.413, 1.167, 0.39);
      photo("08-fire", { ...firing, fire: 0.822 }, 1.413, 1.167, 0.39);
      const hit = { ...engine, health: 0.42, hit: 0.889, hz: 0.33 };
      photo("09-impact", { ...hit, hx: -1 }, 3.145);
      photo("10-recoil", { ...hit, hx: 1 }, 3.145);
      photo("11-damage", { levels, health: 0.05 }, 1.92, 0.581, 0.28);
      photo("12-repair", { levels, health: 0.51, repair: 0.845 }, 1.92, 0.581, 0.28);
      photo("repeat", {}, 0.318, 0.73);
      Art.release(actor);
      Art.configure(true);
      Art.detail = "fast";
      actor = Art.waycoach.create(false);
      scene.add(actor);
      photo("13-road", { ...firing, turn: -0.8, fire: 0.66 }, 2.67);
      photo("14-parked", { bay: 1, levels: [1, 2, 2], dock: 1 }, 5.132, 2.729);
      Art.release(actor);
      Art.release(scene);
      renderer.dispose();
      return result;
    });
    assert.deepEqual(errors, []);
    const distinct = new Set();
    for (const { name, hash, light, calls, tris, png } of frames) {
      assert(light > 520, "dark coach in " + name + " (" + light + ")");
      if (name === "repeat") {
        assert.equal(hash, frames[0].hash, "pausing or changing parts must not affect a repeated pose");
        continue;
      }
      assert(!distinct.has(hash), name + " did not change");
      distinct.add(hash);
      fs.writeFileSync(path.join(out, name + ".png"), Buffer.from(png, "base64"));
      console.log(name, hash, light, calls, tris);
    }
    assert.equal(distinct.size, 14);
    console.log("Verified both material paths, 14 views, deterministic reset and active coach effects.");
  } finally {
    await browser.close();
  }
}
if (require.main === module)
  render().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
