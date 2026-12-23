"use strict";
// Bake the same gear used in the knight's 3D inspection view. A full chest
// should require no per-cell WebGL contexts or render calls.
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..");
const files = require("./build-frost");
async function bake() {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH ||
      ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err));
    page.on("console", (m) => {
      if (m.type() === "error") console.warn(m.text().slice(0, 480));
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
    await page.goto("http://workbench.invalid/");
    for (const name of [
      "three",
      "conditions",
      "arsenal",
      "art",
      "motion",
      "smith",
      "attire",
      "archer",
      "polearms",
      "brocade",
      "bestiary",
      "armaments",
      "panoply",
      "coast",
      "warrior",
    ]) {
      await page.addScriptTag({
        url: name === "three" ? "/vendor/three-180.min.js" : "/js/frost/" + name + ".js",
      });
    }
    if (errors.length) throw errors[0];
    const result = await page.evaluate(async (test) => {
      const T = THREE,
        A = FrostArsenal;
      await Art.ready();
      const cell = 96,
        unit = cell * 2,
        { columns, rows } = A.portraits;
      const atlas = document.createElement("canvas"),
        c = atlas.getContext("2d");
      atlas.width = cell * columns;
      atlas.height = cell * (test ? 4 : rows);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      gl.setSize(unit * columns, unit * 2);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xd9e6ff, 0x996f62, 1.44));
      for (const [color, power, x, y, z] of [
        [0xffdaa3, 2.59, -5, 6, 4],
        [0x78ceff, 3.11, 1.7, 2, -3],
        [0xd0e3ff, 0.78, 5, 1, 6],
      ]) {
        const beam = new T.DirectionalLight(color, power);
        beam.position.set(x, y, z);
        scene.add(beam);
      }
      const angles = [
        [0.13, 0.05, 0.365],
        [-0.27, 0.19, 0],
        [-0.39, 0.13, -0.041],
        [-0.59, 0.234, 0.073],
        [-0.405, 0.096, 0],
        [-0.762, 0.11, 0.15],
        [-0.87, 0.108, 0.082],
        [-0.412, 0.331, -0.149],
        [0.31, 0.128, -0.167],
        [-0.23, 0.13, 0.159],
        [-0.169, 0.06, 0],
        [-0.353, 0.145, 0.079],
      ];
      const seen = new Set();
      function frame(i, actor) {
        const [yaw, pitch, roll] = angles[i];
        const cam = new T.OrthographicCamera(-2, 2, 2, -2, 0.05, 42);
        cam.position.set(
          10 * Math.cos(pitch) * Math.sin(yaw),
          10 * Math.sin(pitch) + 1.3,
          10 * Math.cos(pitch) * Math.cos(yaw),
        );
        cam.lookAt(0, 1.3, 0);
        cam.rotateZ(roll);
        cam.updateMatrixWorld(true);
        const bounds = new T.Box3(),
          world = new T.Matrix4(),
          temp = new T.Vector3();
        actor.updateMatrixWorld(true);
        actor.traverse((o) => {
          if (!o.isMesh || !o.castShadow) return;
          world.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
          const p = o.geometry.getAttribute("position");
          for (let j = 0; j < p.count; j++)
            bounds.expandByPoint(temp.fromBufferAttribute(p, j).applyMatrix4(world));
        });
        const { x, y } = bounds.getCenter(temp);
        const r = Math.max(bounds.max.x - x, bounds.max.y - y) * 1.078;
        if (!Number.isFinite(r) || r < 0.01) throw Error("Missing fitting " + i);
        cam.left = x - r;
        cam.right = x + r;
        cam.top = y + r;
        cam.bottom = y - r;
        cam.updateProjectionMatrix();
        return cam;
      }

      gl.autoClear = false;
      for (const [row, finish] of (test
        ? [0, 10]
        : Array.from({ length: rows / 2 }, (_, i) => i)
      ).entries()) {
        gl.setScissorTest(false);
        gl.clear();
        gl.setScissorTest(true);
        for (let i = 0; i < columns * 2; i++) {
          const slot = i >= 36 ? 0 : Math.floor(i / 3),
            skin = i >= 36 ? i - 33 : i % 3;
          const equip = A.slots.map((_, j) => A.blank(j));
          const piece = equip[slot],
            dye = finish > 3 && finish < 3 + A.dyes.length ? finish - 3 : 0;
          piece.tier = finish < 4 ? finish : 2;
          piece.imprint = { ...A.profile(piece), skin, dye };
          const tide = finish >= A.dyes.length + 3 ? { crest: 1, style: finish - A.dyes.length - 3 } : null;
          const index = A.portrait(piece, tide);
          if (index !== finish * columns * 2 + i || seen.has(index)) throw Error("Wrong item index " + index);
          seen.add(index);
          const actor = Art.warrior(-1, -1, equip, true, tide, { part: slot });
          // Disable floating light sprites at small sizes. The gemstones
          // remain emissive and can't spill into neighboring thumbnails.
          actor.traverse((o) => {
            if (o.isSprite || o.material?.blending === T.AdditiveBlending) o.visible = false;
          });
          scene.add(actor);
          const cam = frame(slot, actor);
          const x = (i % columns) * unit,
            y = unit * (1 - Math.floor(i / columns));
          gl.setViewport(x, y, unit, unit);
          gl.setScissor(x, y, unit, unit);
          gl.render(scene, cam);
          Art.release(actor);
        }
        c.drawImage(gl.domElement, 0, row * 2 * cell, columns * cell, 2 * cell);
      }
      gl.dispose();
      const pixels = c.getImageData(0, 0, atlas.width, atlas.height);
      for (let id = 0; id < seen.size; id++) {
        let solid = 0;
        const start = (id % columns) * cell + Math.floor(id / columns) * cell * atlas.width;
        for (let y = 0; y < cell; y++)
          for (let x = 0; x < cell; x++) {
            if (pixels.data[4 * (start + y * atlas.width + x) + 3] > 192) solid++;
          }
        if (solid < 340) throw Error("Empty equipment thumbnail " + id);
      }
      return { png: atlas.toDataURL("image/png").split(",")[1], count: seen.size };
    }, !!process.env.FROST_ITEMS_PROOF);
    if (errors.length) throw errors[0];
    const dest = process.env.FROST_ITEMS_PROOF || path.join(root, "assets/frost/fittings.png");
    fs.writeFileSync(dest, Buffer.from(result.png, "base64"));
    console.log("Baked", result.count, "items into", dest);
  } finally {
    await browser.close();
  }
}
bake().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
