"use strict";
// Render the actual free-flight rig through its own chase lens. Read the
// wake separately to distinguish transparent vapour from opaque feather.
const desktop = require("./pc-fixture");
async function rig() {
  const { T, soar } = Art;
  await Art.ready();
  const assert = (ok, message) => {
    if (!ok) throw Error(message);
  };
  const w = 448,
    h = 252;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  const gl = renderer.getContext(),
    bytes = new Uint8Array(w * h * 4);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(0xffe8c4, 2.8);
  sun.position.set(-3, 5, 1);
  scene.add(new T.HemisphereLight(0xe2f5ff, 0x62526e, 2.1), sun);
  const camera = new T.PerspectiveCamera(49.5, w / h, 0.093, 184);
  const game = {
    h: { ...FrostReach.spawn, angle: Math.PI },
    s: { roost: { style: 0 }, flagstaff: FrostFlagstaff.initial() },
    range: { scout: null },
  };
  const view = { w, h, game, camera, feedback: 2, quality: "fine" };
  const root = soar.build(view);
  scene.add(root);
  const sheet = document.createElement("canvas"),
    ink = sheet.getContext("2d");
  sheet.width = w * 3;
  sheet.height = h * 2;
  document.body.replaceChildren(sheet);
  document.body.style.margin = "0";
  function render() {
    renderer.render(scene, camera);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    assert(!gl.isContextLost() && gl.getError() === gl.NO_ERROR, "flight renderer failed");
    for (const program of renderer.info.programs)
      assert(program.diagnostics?.runnable !== false, "flight shader failed");
  }
  const rows = [];
  function frame(name, style, input, count, orbit = 0) {
    const a = (game.range.scout = FrostSoar.create(game.h));
    a.y = a.level = 25;
    a.orbit = orbit;
    a.zoom = 1.28;
    game.s.roost.style = style;
    game.s.flagstaff.dye = style;
    for (let i = 0; i <= count; i++) {
      const dt = i ? 1 / 40 : 0;
      if (i) FrostSoar.fly(a, input, dt);
      soar.camera(view, a, dt);
      soar.step(view, root, dt);
    }
    render();
    const { calls, triangles } = renderer.info.render;
    const bird = root.getObjectByName("信隼");
    const vapor = root.getObjectByName("Condensation");
    assert(calls === 1 + Number(vapor.visible), "unbatched scout " + name);
    let area = 0,
      lit = 0,
      edge = w,
      trail = 0;
    for (let j = 0; j < w * h; j++) {
      const k = j * 4;
      if (bytes[k + 3] < 235) continue;
      area++;
      if (bytes[k] + bytes[k + 1] + bytes[k + 2] > 285) lit++;
      const x = j % w,
        y = Math.floor(j / w);
      edge = Math.min(edge, x, y, w - 1 - x, h - 1 - y);
    }
    assert(
      area > 180 && lit > 5 && edge > 6,
      "dim, clipped or missing scout " + name + " " + [area, lit, edge],
    );
    const x = (rows.length % 3) * w,
      y = Math.floor(rows.length / 3) * h;
    const gradient = ink.createLinearGradient(0, y, 0, y + h);
    gradient.addColorStop(0, "#44647a");
    gradient.addColorStop(1, "#111d30");
    ink.fillStyle = gradient;
    ink.fillRect(x, y, w, h);
    ink.drawImage(renderer.domElement, x, y);
    if (vapor.visible) {
      bird.visible = false;
      render();
      for (let i = 3; i < bytes.length; i += 4) if (bytes[i] > 5) trail++;
      bird.visible = true;
    }
    if (name === "bank" || name === "dive" || name === "crest")
      assert(trail > 26, "no visible condensation " + name);
    else assert(!vapor.visible, "stale wake " + name);
    rows.push({ name, calls, triangles, area, lit, edge, trail });
  }
  frame("hover", 0, { drive: -1 }, 34);
  frame("bank", 1, { drive: 1, turn: 0.79 }, 79);
  frame("dive", 2, { drive: 1, lift: -1 }, 54);
  view.quality = "fast";
  frame("crest", 3, { lift: 1, drive: 1 }, 51);
  frame("orbit", 2, { drive: 1 }, 62, 2.51);
  view.feedback = 0;
  frame("reduced", 0, { drive: 1, turn: -0.7 }, 76);
  game.range.scout = null;
  soar.step(view, root, 0.05);
  render();
  assert(renderer.info.render.calls === 0, "scout survived recall");
  Art.release(root);
  assert(renderer.info.memory.geometries === 0, "leaked wing or wake geometry");
  renderer.dispose();
  return rows;
}
desktop(
  "soar-rigs",
  async ({ open, check, context, shot }) => {
    const page = await open(context, "empty");
    const names = ["daylight", "art", "flagstaff", "contours", "reach", "falcon", "soar", "soar-art"];
    for (const url of ["/vendor/three-180.min.js", ...names.map((f) => "/js/frost/" + f + ".js")])
      await page.addScriptTag({ url });
    const rows = await page.evaluate(rig);
    check();
    await shot(page, "flight");
    console.table(rows);
  },
  { width: 1344, height: 504, source: true },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
