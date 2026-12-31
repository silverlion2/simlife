"use strict";
// Exercise the actual renderer across resets. Only the controller is
// held back so every visit can start on the same frame of the same save.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { metropolis } = require("./metropolis");

async function boot(save) {
  await Art.ready();
  localStorage.setItem("frost.quality", "fast");
  window.campaign = JSON.stringify(save);
}

function visit(zone) {
  let seed = 5499;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const original = Math.random;
  Math.random = random;
  try {
    const source = window.campaign;
    const g = new Frost.World(Frost.load(source, JSON.parse(source).time), undefined, random);
    if (zone === "range") {
      if (!g.roam()) throw Error("Unavailable northern gate");
    } else if (zone >= 0) {
      if (!g.enter(zone)) throw Error("Unavailable zone " + zone);
      for (let i = 0; i < 53; i++) g.step(0.025);
    }
    const before = JSON.stringify(g.s);
    let view = window.loopView;
    if (view) {
      const previous = view.scene;
      const horizon = view.rangeSky;
      let releases = 0;
      if (horizon) {
        horizon.children[1].geometry.addEventListener("dispose", () => releases++);
        horizon.userData.air.grain.value.addEventListener("dispose", () => releases++);
      }
      view.game = g;
      view.t = 0;
      view.reset();
      if (horizon && releases !== 2) throw Error("Retained or double-released wilderness horizon");
      // GPU disposal does not sever Three's parent links. Even a single
      // light left on the view can retain an entire past scene's buffers.
      for (const [key, node] of Object.entries(view)) {
        if (!node?.isObject3D) continue;
        let root = node;
        while (root.parent) root = root.parent;
        if (root === previous) throw Error("Retained retired scene via view." + key);
      }
    } else {
      view = new FrostView(g, document.getElementById("world"), document.getElementById("effects"));
      view.pc = FrostPC.fresh();
      window.loopView = view;
    }
    const info = view.gl.info;
    info.autoReset = false;
    info.reset();
    view.draw(0.025);
    const gl = view.gl.getContext();
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost() || !info.render.calls || !info.render.triangles)
      throw Error("Missing draw or WebGL failure in " + zone);
    if (g.range) {
      const sky = view.rangeSky;
      for (let i = 0; i < 2; i++) {
        FrostPursuit.start(view);
        if (view.chase.sky !== sky || !sky.visible) throw Error("Rebuilt the wilderness horizon");
        FrostPursuit.stop(view);
        if (sky.parent !== view.scene || sky.visible) throw Error("Lost horizon ownership");
      }
    }
    if (JSON.stringify(g.s) !== before) throw Error("Rendering altered progress in " + zone);
    return { ...info.memory, programs: info.programs.length };
  } finally {
    Math.random = original;
  }
}
desktop(
  "scene-cycles",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    await page.evaluate(boot, metropolis().s);
    const zones = [-1, "range", 0, 1, 2],
      samples = zones.map(() => []);
    for (let turn = 0; turn < 4; turn++) {
      for (const [i, zone] of zones.entries()) {
        const snapshot = await page.evaluate(visit, zone);
        samples[i].push(snapshot);
        check();
      }
      console.log("Round", turn + 1, JSON.stringify(samples.map((xs) => xs.at(-1))));
    }
    // Software WebGL caches the static pass on the first visit. Compare the
    // next three visits at the same camera and in the same context.
    for (const [i, [, first, second, last]] of samples.entries()) {
      for (const key of ["geometries", "textures", "programs"]) {
        assert(
          first[key] > 0 && last[key] > 0 && last[key] <= Math.max(first[key], second[key]),
          "Growth in " + key + " returning to zone " + zones[i],
        );
      }
    }
    console.log("PASS repeated harbor, wilderness and dungeon visits, renderer resources and progress");
  },
  { source: true, width: 960, height: 540, timeout: 510000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
