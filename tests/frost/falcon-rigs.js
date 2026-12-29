"use strict";
// Measure the production feather shader and merged geometry in a real GL
// context. The keyboard-controlled trip is covered in airmail-browser.js.
const desktop = require("./pc-fixture");

async function rig() {
  const { T } = Art;
  await Art.ready();
  const goal = (v, s) => {
    if (!v) throw Error(s);
  };
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const ctx = gl.getContext(),
    w = 472,
    h = 389;
  const view = Object.create(FrostView.prototype);
  view.studio = gl;
  view.software = false;
  const group = new T.Group();
  const scene = view.studioScene({ width: w, height: h }, group, 0x90e2fa);
  const sheet = document.createElement("canvas"),
    ink = sheet.getContext("2d");
  document.body.replaceChildren(sheet);
  sheet.width = w * 3;
  sheet.height = h * 2;
  sheet.style.cssText = "display:block;position:fixed;inset:0;max-width:none;width:100%;height:100%";
  function tile(i, source) {
    const x = (i % 3) * w,
      y = Math.floor(i / 3) * h;
    const gradient = ink.createRadialGradient(
      x + w * 0.5,
      y + h * 0.45,
      0,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.639
    );
    gradient.addColorStop(0, "#344857");
    gradient.addColorStop(1, "#131b23");
    ink.fillStyle = gradient;
    ink.fillRect(x, y, w, h);
    ink.drawImage(source, x, y, w, h);
  }
  const stats = [];
  const cameras = {
    spread: [-0.98, 1.29, 4.72, 2.213, 0.038],
    side: [-5.91, 0.64, 0.391, 1.441, 0],
    stoop: [-4.21, 1.747, 2.175, 1.274, -0.018],
    back: [2.91, 3.871, -4.44, 2.177, 0.008],
    perch: [-4.299, 0.946, 3.871, 1.088, 0.003],
    fly: [-6.42, 2.369, 1.329, 1.696, 0.381],
    profile: [-5.681, 1.013, 0.923, 1.312, 0.013],
  };
  function shot(root, key, pose, index = -1) {
    const [x, y, z, span, focus] = cameras[key],
      high = (span * h) / w;
    const camera = new T.OrthographicCamera(-span / 2, span / 2, high / 2, -high / 2, 0.1, 29);
    camera.position.set(x, y, z);
    camera.lookAt(0, focus, -0.07);
    camera.updateMatrixWorld();
    FrostFalcon.pose(root, pose);
    gl.render(scene, camera);
    const bytes = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, bytes);
    goal(ctx.getError() === ctx.NO_ERROR, "invalid GL state");
    for (const p of gl.info.programs) goal(p.diagnostics?.runnable !== false, "shader compilation");
    let area = 0,
      lit = 0,
      edge = Infinity;
    for (let i = 0; i < w * h; i++) {
      const k = 4 * i;
      if (bytes[k + 3] < 112) continue;
      area++;
      if (bytes[k] + bytes[k + 1] + bytes[k + 2] > 372) lit++;
      const px = i % w,
        py = Math.floor(i / w);
      edge = Math.min(edge, px, w - 1 - px, py, h - 1 - py);
    }
    goal(area > 6400 && edge > 1, "empty or clipped " + key + " " + area + "/" + edge);
    goal(gl.info.render.calls === 1, "unbatched " + root.name);
    if (index >= 0) {
      tile(index, gl.domElement);
      stats.push({ name: root.name, key, area, edge, lit, triangles: gl.info.render.triangles });
    }
    return { area, lit, bytes };
  }
  function actor(opts, task) {
    const model = FrostFalcon.create(opts);
    group.add(model);
    task(model);
    FrostFalcon.dispose(model);
    goal(!gl.info.memory.geometries, "model disposal");
  }
  actor({ style: 0, dye: 0 }, (r) => {
    const a = shot(r, "spread", { time: 0 }, 0);
    shot(r, "side", { time: 0.042 }, 1);
    shot(r, "fly", { time: 0.251 }, 2);
    shot(r, "back", { time: 0.011 }, 3);
    shot(r, "stoop", { time: 0.089, dive: 1, boost: 1 }, 4);
    shot(r, "perch", { time: 0.22, perch: 1 }, 5);
    const hit = shot(r, "spread", { time: 0, hit: 1 });
    goal(hit.lit > a.lit * 1.16, "missed impact response");
    const b = shot(r, "spread", { time: 0 });
    goal(
      a.bytes.every((n, i) => n === b.bytes[i]),
      "scrub altered a held frame"
    );
  });
  window.mantles = () => {
    for (let style = 0; style < 4; style++) {
      let rich;
      actor({ style, dye: style }, (r) => {
        rich = shot(r, style % 2 === 0 ? "perch" : "profile", { time: 0.18, perch: 1 }, style).area;
      });
      actor({ style, low: true, dye: style }, (r) => {
        const simple = shot(r, style % 2 === 0 ? "perch" : "profile", { time: 0.18, perch: 1 }).area;
        goal(simple > 0.79 * rich && simple < 1.18 * rich, "low silhouette drift " + style);
      });
    }
    actor({ enemy: true }, (r) => shot(r, "profile", { time: 0.382, perch: 1 }, 4));
    actor({ enemy: true, low: true }, (r) => shot(r, "spread", { time: 0 }, 5));
    gl.dispose();
    return stats;
  };
}

desktop(
  "falcon",
  async ({ open, context, check, shot }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    await page.evaluate(rig);
    await shot(page, "flight");
    const stats = await page.evaluate(() => window.mantles());
    await shot(page, "birds");
    check();
    console.table(stats);
  },
  { source: true, width: 1416, height: 778 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
