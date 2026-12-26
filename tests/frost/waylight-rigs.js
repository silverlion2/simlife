"use strict";
// Same movement, renderer, victory flags and saved equipment as campaign
// play. Freeze the clock for the camera comparison, not for the objectives.
const fs = require("node:fs"),
  path = require("node:path");
const desktop = require("./pc-fixture"),
  P = require("./lightkeeper");
async function play({ save, zone }) {
  await Art.ready();
  let seed = 3;
  const K = FrostKindling,
    F = Frost;
  const game = new F.World(
    F.load(JSON.stringify(save), save.time),
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  if (zone >= 0 && !game.enter(zone, 1, -1, true)) throw Error("campaign access");
  const canvas = document.createElement("canvas");
  const view = new FrostView(game, canvas, document.createElement("canvas"));
  const images = {},
    stats = [];
  view.qualityMode(2);
  view.feedback = 1;
  function snap(tag) {
    const { scene, gl } = view,
      c = gl.getContext();
    const state = JSON.stringify(game.s);
    view.draw(0.025, true);
    scene.background = scene.fog.color;
    view.landscape.visible = true;
    view.cameraStep(0.67);
    view.chase?.clipped?.restore();
    Art.lighting.render(view, scene, view.camera);
    if (c.getError() !== c.NO_ERROR || gl.getRenderTarget()) throw Error("WebGL error");
    for (const p of gl.info.programs) if (p.diagnostics?.runnable === false) throw Error("shader error");
    const k = game.kindling;
    const root = view.waylight?.root;
    if (!root) throw Error("lights unavailable");
    let triangles = 0,
      objects = 0;
    root.updateMatrixWorld();
    root.traverseVisible((o) => {
      if (o.isMesh) {
        triangles += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
        objects++;
      }
      if (o.matrixWorld.elements.some((x) => !Number.isFinite(x))) throw Error("invalid transform " + tag);
    });
    if (k) {
      for (const [i, n] of k.nodes.entries()) {
        const item = root.children[i];
        if (i === K.target(k) && (!item.visible || item.position.x !== n.x || item.position.z !== n.z))
          throw Error("rendered lamp and collision disagree");
      }
      if (tag === "shadow" && !root.getObjectByName("Mirror of the keeper")?.visible)
        throw Error("missing mirror");
    } else if (!K.names.every((n) => root.getObjectByName(n))) throw Error("missing harbor trophy");
    if (JSON.stringify(game.s) !== state) throw Error("renderer changed campaign");
    const key = zone + "-" + tag;
    images[key] = canvas.toDataURL("image/png").slice(22);
    let strokes, wakePixels;
    const shower = view.weather.getObjectByName("Rain on the hospice");
    if ((zone === 0) !== !!shower) throw Error("weather crossed a threshold");
    if (tag === "chase" && shower) {
      // Compare the same frame with and without the rain. Keep the water
      // displacement, clouds, lighting and simulation exactly as drawn.
      if (!view.chase.sky.getObjectByName("Mist beyond the hospice")) throw Error("missing ravine");
      if (!shower.visible || shower.material.uniforms.seconds.value !== view.t) throw Error("rain clock");
      const pixels = () => {
        const bytes = new Uint8Array(c.drawingBufferWidth * c.drawingBufferHeight * 4);
        c.readPixels(0, 0, c.drawingBufferWidth, c.drawingBufferHeight, c.RGBA, c.UNSIGNED_BYTE, bytes);
        return bytes;
      };
      const live = pixels();
      shower.visible = false;
      Art.lighting.render(view, scene, view.camera);
      const dry = pixels();
      shower.visible = true;
      strokes = 0;
      for (let i = 0; i < live.length; i += 4) {
        if (
          Math.abs(live[i] - dry[i]) +
            Math.abs(live[i + 1] - dry[i + 1]) +
            Math.abs(live[i + 2] - dry[i + 2]) >
          8
        )
          strokes++;
      }
      if (strokes < 40 || strokes > live.length * 0.009) throw Error("rain coverage " + strokes);
      if (Art.lighting.enabled(view)) {
        // Pick a visible patch of reflective moss to either side of the
        // hero. The weather and the reflection camera stay at the same time.
        const candidate = new THREE.Vector3();
        let best = null;
        for (let dx = -16; dx <= 16; dx++)
          for (let dz = -16; dz <= 16; dz++) {
            const x = game.h.x + dx * 0.25,
              z = game.h.z + dz * 0.25;
            const at = candidate.set(x, 0, z).project(view.camera);
            if (at.z > 1 || at.z < -1 || Math.abs(at.x) > 0.82 || at.y < -0.84 || at.y > -0.24) continue;
            const score =
              view.paving.depth(x, z) - 0.43 * Math.abs(Math.abs(at.x) - 0.36) - 0.32 * Math.abs(at.y + 0.59);
            if (!best || score > best.score) best = { x, z, score };
          }
        if (!best || best.score < 0.51) throw Error("no puddle by hero");
        view.paving.disturb(best.x, best.z, view.t - 0.135, 1.32, true);
        Art.lighting.render(view, scene, view.camera);
        const spray = pixels();
        wakePixels = 0;
        for (let i = 0; i < live.length; i += 4) {
          const delta =
            Math.abs(live[i] - spray[i]) +
            Math.abs(live[i + 1] - spray[i + 1]) +
            Math.abs(live[i + 2] - spray[i + 2]);
          if (delta > 8) wakePixels++;
        }
        if (wakePixels < 7 || wakePixels > live.length * 0.007)
          throw Error("unbounded or missing foot displacement " + JSON.stringify({ best, wakePixels }));
      }
      shower.userData.advance(view.t, 0, view.quality);
      if (shower.visible || shower.material.uniforms.precipitation.value) throw Error("rain in still mode");
      shower.userData.advance(view.t, view.feedback, view.quality);
    }
    stats.push({ key, objects, triangles: Math.round(triangles), light: k?.count, strokes, wakePixels });
  }
  const k = game.kindling;
  const step = () => {
    game.step(0.025);
    game.advance(game.s.time + 25);
  };
  if (zone < 0) {
    snap("home");
  } else {
    for (let i = 0; i < 23; i++) step();
    snap("first");
    FrostPursuit.start(view);
    snap("chase");
    FrostPursuit.stop(view);
    for (let n = 0; n < 800 && k.count < 1; n++) {
      const p = K.aim(k),
        h = game.h;
      if (F.distance(h, p) > 0.25) game.direction(p.x - h.x, p.z - h.z);
      else game.direction(0, 0);
      step();
      if (game.result) break;
    }
    if (!k.count) throw Error("first light unreachable");
    if (zone === 2) {
      game.direction(1, 0);
      for (let i = 0; i < 16; i++) step();
      snap("shadow");
    }
    if (zone === 1 || zone === 0) snap("taken");
    game.home();
    view.reset();
    if (view.waylight?.root?.name === "Seafarers' lights") throw Error("portal leaked an arena");
  }
  if (view.chase) FrostPursuit.stop(view);
  Art.lighting.release(view);
  Art.release(view.scene);
  view.gl.dispose();
  return { images, stats };
}
async function main() {
  if (!process.argv.includes("--source")) process.argv.push("--source");
  const save = P.route().g.s;
  const i = process.argv.indexOf("--zone");
  const zones =
    i < 0 ? (process.argv.includes("--vaults") ? [0, 1, 2] : [0, 1, 2, -1]) : [Number(process.argv[i + 1])];
  const ideal = process.argv.includes("--gpu");
  await desktop(
    ideal ? "waylight-standard" : "waylight",
    async ({ open, context, check, dir }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      if (ideal) {
        const location = path.resolve(__dirname, "../../js/frost/view.js");
        const original = fs.readFileSync(location, "utf8");
        const body = original.replace("this.software = cpuRenderer(context);", "this.software = false;");
        if (original === body) throw Error("renderer has moved");
        await context.route("**/view.js", (r) => r.fulfill({ body, contentType: "text/javascript" }));
        await context.addInitScript(() => {
          if (location.protocol === "http:") localStorage.setItem("frost.quality", "fine");
        });
      }
      const p = await open();
      for (const zone of zones) {
        const { images, stats } = await p.evaluate(play, { save, zone });
        for (const [key, b64] of Object.entries(images))
          fs.writeFileSync(path.join(dir, key + ".png"), Buffer.from(b64, "base64"));
        console.table(stats);
        check();
      }
    },
    { width: 1120, height: 630, timeout: 172000 },
  );
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
  });
