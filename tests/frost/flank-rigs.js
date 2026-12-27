"use strict";
// Recreate the first press of three guards from a new game. Read the
// lighting difference without advancing aim, footwork or the actor poses.
const fs = require("node:fs"),
  path = require("node:path");
const desktop = require("./pc-fixture");

async function contact(mode) {
  await Art.ready();
  let seed = 3;
  const game = new Frost.World(
    Frost.initial(0),
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  if (!game.enter(0, 1, -1, true)) throw Error("starting gate");
  for (let i = 0; i <= 329; i++) game.step(1 / 60);
  const h = game.h;
  const close = game.enemies.filter((e) => Frost.distance(e, h) < 2);
  if (close.length !== 3 || h.hp <= 0 || h.hp >= game.attributes.hp) throw Error("lost the press");
  const canvas = document.createElement("canvas");
  const view = new FrostView(game, canvas, document.createElement("canvas"));
  view.qualityMode(mode === "fast" ? 0 : 2);
  const { scene, gl } = view;
  function render() {
    Art.lighting.render(view, scene, view.camera);
    if (view.software && view.quality !== "fine") Art.antialias.resolve(view);
  }
  const state = JSON.stringify(game.s);
  const ctx = gl.getContext();
  const pixels = () => {
    const pic = new Uint8Array(ctx.drawingBufferWidth * ctx.drawingBufferHeight * 4);
    ctx.readPixels(0, 0, ctx.drawingBufferWidth, ctx.drawingBufferHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, pic);
    return pic;
  };
  const images = {},
    samples = [];
  const light = scene.userData.melee;
  FrostDaylight.melee(scene, { h, enemies: [close[0]] });
  if (light.z !== 0) throw Error("one opponent should keep room light");
  for (const camera of ["over", "near"]) {
    if (camera === "near") FrostPursuit.start(view);
    view.draw(0.025, true);
    scene.background = scene.fog.color;
    view.landscape.visible = true;
    view.cameraStep(1);
    view.chase?.clipped?.restore();
    if (light.z !== 1) throw Error("nearby guards did not reach the knight");
    const film = scene.userData.rain;
    if (!film || film.x !== 1 || film.y !== (mode === "fast" ? 0 : view.t))
      throw Error("forest rain separated from the world clock");
    const pose = view.hero.userData.hitSurface;
    const pos = pose.draw.matrixWorld.elements;
    if (Math.hypot(pos[12] - h.x, pos[14] - h.z) > 0.05) throw Error("lost the source of the light");
    render();
    const on = pixels();
    images[camera] = canvas.toDataURL("image/png").slice(22);
    // Same camera, simulation step and vertices. Lighting may only change
    // where the marked actor projects, and a still must restore every pixel.
    const foe = close.reduce((a, b) => (view.project(a, 1.6)[0] < view.project(b, 1.6)[0] ? a : b));
    const oldPC = view.pc;
    view.pc = { ...oldPC, focus: 1 };
    const pigments = [];
    for (const cursor of [true, false]) {
      view.underMouse = cursor ? foe : null;
      game.lock = cursor ? null : foe;
      scene.userData.duel = FrostDaylight.marks(view);
      render();
      const target = pixels();
      let changed = 0,
        red = 0,
        green = 0,
        blue = 0;
      for (let i = 0; i < target.length; i += 4) {
        const r = target[i] - on[i],
          g = target[i + 1] - on[i + 1],
          b = target[i + 2] - on[i + 2];
        if (r + g + b <= 12) continue;
        red += r;
        green += g;
        blue += b;
        changed++;
      }
      images[camera + (cursor ? "-hover" : "-lock")] = canvas.toDataURL("image/png").slice(22);
      const sample = [cursor ? "hover" : "lock", changed, red, green, blue];
      pigments.push(sample);
      if (changed < 110 || changed > target.length * 0.03 || (cursor ? red >= blue : red <= blue))
        throw Error("target pigment " + JSON.stringify(sample));
    }
    view.frozen = {};
    if (FrostDaylight.marks(view)) throw Error("selection in a still");
    view.frozen = null;
    view.pc.focus = 0;
    if (FrostDaylight.marks(view)) throw Error("selection when disabled");
    view.pc = oldPC;
    view.underMouse = null;
    game.lock = null;
    scene.userData.duel = null;
    render();
    const neutral = pixels();
    if (!neutral.every((n, i) => n === on[i])) throw Error("mark escaped the living scene");
    samples.push({ camera, pigments });
    light.z = 0;
    render();
    const off = pixels();
    let changed = 0;
    for (let i = 0; i < on.length; i += 4) {
      const delta = on[i] + on[i + 1] + on[i + 2] - off[i] - off[i + 1] - off[i + 2];
      if (delta > 12) changed++;
    }
    const pct = (100 * changed) / (on.length / 4);
    if (pct < 0.04 || pct > 17) throw Error("crowd light coverage " + camera + " " + pct + "%");
    for (const p of gl.info.programs) if (p.diagnostics?.runnable === false) throw Error("shader failed");
    if (ctx.getError() !== ctx.NO_ERROR || gl.getRenderTarget()) throw Error("WebGL error");
    if (JSON.stringify(game.s) !== state || game.sight || game.lock) throw Error("camera altered the game");
    samples.push([camera, mode, close.length, changed, +pct.toFixed(3)]);
  }
  FrostPursuit.stop(view);
  Art.lighting.release(view);
  Art.release(scene);
  gl.dispose();
  return { images, samples };
}
async function checkCameras() {
  if (!process.argv.includes("--source")) process.argv.push("--source");
  const mode = process.argv.includes("--gpu")
    ? "standard"
    : process.argv.includes("--fast")
      ? "fast"
      : "fine";
  await desktop(
    "flank-" + mode,
    async ({ open, dir, context, check }) => {
      await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
      const original = fs.readFileSync(path.resolve(__dirname, "../../js/frost/view.js"), "utf8");
      const body = original.replace(
        "this.software = cpuRenderer(context);",
        "this.software = " + (mode !== "standard") + ";",
      );
      if (body === original) throw Error("renderer selection moved");
      await context.route("**/view.js", (r) => r.fulfill({ body, contentType: "text/javascript" }));
      const p = await open();
      const { images, samples } = await p.evaluate(contact, mode);
      for (const [name, frame] of Object.entries(images))
        fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from(frame, "base64"));
      check();
      console.log("PASS clash", JSON.stringify(samples));
    },
    { width: 960, height: 600, timeout: 135000 },
  );
}
checkCameras().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
