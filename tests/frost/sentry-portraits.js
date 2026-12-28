"use strict";
// Rebuild the three transparent roster portraits with
//   node tests/frost/sentry-portraits.js --source --write
// Omit --write for a comparison plate under artifacts/frost/sentry-portraits.
// The desktop fixture blocks the game loop but runs the shipped models,
// armour shader and animation graph in a private WebGL2 context.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

function sentry(role, scene, camera) {
  const T = THREE;
  const u = { role, id: [0, 1, 5][role], lift: role === 2 ? -.779 : .173, pitch: role === 1 ? .083 : -.188, yaw: Math.PI, recoil: 0, recovery: 0 };
  const officer = Art.parapet.soldier(u);
  officer.userData.pose(.674);
  const key = new T.DirectionalLight(0xffe4bb, 2.85);
  key.position.set(-1.23, 3.11, 5);
  const rim = new T.DirectionalLight([0x93ffef, 0xffac6f, 0x8abfff][role], 3.75);
  rim.position.set(-2.5, 3.445, -5.45);
  const fill = new T.DirectionalLight(0xc8deff, 1.238);
  fill.position.set(2, .537, 5.88);
  scene.add(officer, key, rim, fill, new T.HemisphereLight(0xdaeeff, 0x806259, 1.32));
  const half = role === 1 ? .246 : .266;
  const centre = role === 1 ? 1.634 : 1.686;
  camera.left = camera.bottom = -half;
  camera.right = camera.top = half;
  camera.position.set(-4.13, centre + (role === 1 ? -.248 : .172), 6.8);
  camera.lookAt(.013, centre, 0);
}

async function expose({ count, size }) {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE;
  const gl = new T.WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true });
  gl.setClearColor(0, 0);
  gl.setSize(size * 3, size * 3, false);
  const proof = document.createElement("canvas");
  proof.width = proof.height = size;
  const ctx = proof.getContext("2d", { willReadFrequently:true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const rows = [];
  try {
    for (let i = 0; i < count; i++) {
      const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.01,80);
      await window.stagePortrait(i, scene, camera);
      camera.updateProjectionMatrix();
      scene.updateMatrixWorld(true);
      const reset = Art.studioSurface(scene);
      try {
        gl.render(scene, camera);
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(gl.domElement, 0, 0, size, size);
        const pixels = ctx.getImageData(0,0,size,size).data;
        let coverage = 0, first = size, last = 0;
        for (let j = 3; j < pixels.length; j += 4) {
          if (pixels[j] < 12) continue;
          coverage++;
          const y = Math.floor(j / (size * 4));
          first = Math.min(first,y);
          last = Math.max(last,y);
        }
        const image = proof.toDataURL("image/webp", .973);
        rows.push({ i, coverage, first, last, image });
      } finally {
        reset();
        Art.release(scene);
      }
    }
  } finally {
    gl.dispose();
  }
  return rows;
}

function capture(name, factory, count, size) {
  assert.match(name, /^[a-z][a-z0-9-]+$/);
  return desktop(name + "-portraits", async ({ context, open, check, dir, root }) => {
    await context.route("**/play.js", (r) => r.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    const page = await open();
    // A local renderer callback from this file or a sibling plate script.
    await page.addScriptTag({ content: "window.stagePortrait = (" + factory.toString() + ");" });
    const images = await page.evaluate(expose, { count, size });
    check();
    assert.equal(images.length, count);
    for (const row of images) {
      assert(row.first > 0, "top of silhouette cropped");
      assert(row.coverage >= size * size * .068 && row.coverage < size * size * .921, "alpha coverage");
      assert.match(row.image, /^data:image\/webp;base64,/);
    }
    for (const { i, coverage, first, last, image } of images) {
      const file = name + "-" + i + ".webp";
      const bytes = Buffer.from(image.split(",")[1], "base64");
      fs.writeFileSync(path.join(dir, file), bytes);
      if (process.argv.includes("--write")) fs.writeFileSync(path.join(root, "assets/frost", file), bytes);
      console.log(file, { size, bytes:bytes.length, coverage, first, last });
    }
  }, { source:true, width:size * 3, height:size * 3 });
}
module.exports = capture;
if (require.main === module) {
  capture("sentry", sentry, 3, 192).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
