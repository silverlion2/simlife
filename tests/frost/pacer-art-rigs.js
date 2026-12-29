"use strict";
// Read the actual transparent rider at game scale. The full F9 race,
// freeze, comparison and retry flow is covered in rival-browser.js.
const desktop = require("./pc-fixture");

async function inspect() {
  const { T } = Art;
  await Art.ready();
  const gl = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
  const ctx = gl.getContext(),
    side = 224;
  gl.setSize(side, side, false);
  gl.setClearColor(0, 0);
  const scene = new T.Scene();
  const cam = new T.OrthographicCamera(-2.15, 2.15, 2.15, -2.15, 0.1, 80);
  cam.position.set(2.1, 4.6, 9.1);
  cam.lookAt(0, 1.4, 0);
  cam.updateMatrixWorld();
  const goal = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const line = {
    duration: 2300,
    flags: [{ ms: 1220, x: 1.17, z: 0, until: 2110 }],
    points: [
      { ms: 0, move: 0, x: 0, z: 0, angle: 0.804 },
      { ms: 524, move: 2, x: 0, z: 0, angle: 0.804 },
      { ms: 1070, move: 1, x: 0, z: 0, angle: -2.93 },
      { ms: 1530, move: 1, x: -0.39, z: -0.5, angle: 3.1 },
      { ms: 2300, move: 0, x: -0.76, z: -4.1, angle: 3.1 },
    ],
  };
  const rival = { line, hide: false };
  const h = { x: 6, z: 8 },
    game = { time: 0, h, moot: { rival }, enemies: [], danger: [] };
  const view = { scene, game, camera: cam, feedback: 1 };
  function sample(t) {
    game.time = t;
    FrostPacerArt.update(view, 0);
    gl.render(scene, cam);
    const pixels = new Uint8Array(side * side * 4);
    ctx.readPixels(0, 0, side, side, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
    goal(ctx.getError() === ctx.NO_ERROR, "invalid GL state");
    for (const p of gl.info.programs) goal(p.diagnostics?.runnable !== false, "shader compilation failed");
    return pixels;
  }
  function ink(pixels) {
    let visible = 0,
      silver = 0,
      sheer = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3];
      if (a < 18) continue;
      visible++;
      if (pixels[i + 2] > pixels[i] + 8) silver++;
      if (a < 236) sheer++;
    }
    return { visible, silver, sheer };
  }
  const stats = [];
  const wall = new T.Mesh(new T.PlaneGeometry(12, 12), new T.MeshBasicMaterial({ color: 0x221711 }));
  wall.position.set(0, 1.4, 3.1);
  for (let grip = 0; grip < 7; grip++) {
    view.software = !!(grip % 2);
    const suit = Array.from({ length: 12 }, (_, i) => [0, i ? grip % 3 : grip]);
    rival.record = { grip, suit, hunt: [grip % 3] };
    const rest = sample(0.341);
    const { visible, silver, sheer } = ink(rest);
    goal(visible > 1640 && silver > 0.59 * visible, "faint knight " + grip);
    goal(sheer > 0.52 * visible, "opaque knight " + grip);
    goal(gl.info.render.calls === 1, "separate armour pass " + grip);
    const attack = sample(0.763);
    goal(ink(attack).visible > 1370, "attack disappeared " + grip);
    scene.add(wall);
    const covered = sample(0.763);
    rival.hide = true;
    const empty = sample(0.763);
    goal(
      covered.every((p, i) => p === empty[i]),
      "visible through cover " + grip
    );
    wall.removeFromParent();
    rival.hide = false;
    const running = sample(1.759);
    goal(gl.info.render.calls === 3, "rider, pennon and trail expected " + grip);
    const cost = gl.info.render.triangles;
    goal(cost < 4750 && ink(running).visible > 1310, "invalid moving silhouette " + grip);
    const scrub = sample(0.763);
    goal(
      attack.every((p, i) => p === scrub[i]),
      "unstable scrub " + grip
    );
    h.x = h.z = 0;
    goal(!sample(0.341).some(Boolean), "obscures the hero " + grip);
    h.x = 6;
    h.z = 8;
    FrostPacerArt.clear(view);
    goal(gl.info.memory.geometries === 1 && !scene.children.length, "unreleased geometry " + grip);
    stats.push({ grip, visible, silver, sheer, cost });
  }
  wall.geometry.dispose();
  wall.material.dispose();
  gl.dispose();
  return stats;
}

desktop(
  "pacer-art",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    const stats = await page.evaluate(inspect);
    check();
    console.log("Checked the seven transparent racing knights, occlusion, scrubbing and disposal");
    console.table(stats);
  },
  { source: true }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
