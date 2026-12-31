"use strict";
const desktop = require("./pc-fixture");
// Exercise real projection and output colour. Using a second world shader
// or a map of a specific size would not detect an inverted ground normal.
async function sample() {
  const check = (ok, m) => {
    if (!ok) throw Error(m);
  };
  const { T } = Art;
  const gl = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  const ctx = gl.getContext(),
    scene = new T.Scene(),
    ring = Art.wayneedle.build();
  scene.add(ring);
  const g = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.218
  );
  check(g.roam(), "cannot leave");
  const { h, range: r } = g;
  const view = { game: g, ring, chase: {} };
  const refresh = () => {
    Art.wayneedle.step(view);
    return ring.material.uniforms.bearing.value;
  };
  const look = (bearing) => {
    const p = refresh();
    check(Math.hypot(p.x - Math.sin(bearing), p.y - Math.cos(bearing)) < 1e-4, "wrong heading");
    return p;
  };
  const d = 1.54;
  const cam = new T.OrthographicCamera(-d, d, d, -d, 0.01, 12);
  cam.position.set(0, 5, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  gl.setClearColor(0);
  let count = 0;
  const render = (path, width) => {
    gl.setSize(width, width, false);
    gl.render(scene, cam);
    check(gl.info.render.calls === +ring.visible, "extra draw");
    const img = new Uint8Array(width * width * 4);
    ctx.readPixels(0, 0, width, width, ctx.RGBA, ctx.UNSIGNED_BYTE, img);
    const v = ring.material.uniforms.bearing.value;
    let visible = 0,
      needle = 0,
      correct = 0,
      wrong = 0;
    for (let j = 0, k = 0; j < width; j++)
      for (let i = 0; i < width; i++, k += 4) {
        const x = d * ((2 * (i + 0.5)) / width - 1);
        const z = -d * ((2 * (j + 0.5)) / width - 1);
        const a = img[k],
          b = img[k + 1],
          c = img[k + 2];
        if (Math.max(a, b, c) < 27) continue;
        visible++;
        if (Math.hypot(x, z) > 0.955 && b > 65) {
          needle++;
          if (x * v.x + z * v.y < 0.85) wrong++;
          if (path ? a > c + 20 : c > a + 20) correct++;
        }
      }
    if (!ring.visible) check(!visible, "residual mark");
    else {
      check(visible > width * 0.44, "lost contact ring");
      if (v.z) {
        check(needle > 2 && !wrong, "needle is off course");
        check(correct > needle * 0.37, "lost " + (path ? "brass" : "turquoise"));
      }
    }
    count++;
    return img;
  };
  refresh();
  check(!ring.visible, "idle chase ring");
  render(false, 96);
  view.chase = null;
  refresh();
  check(ring.visible, "lost overhead ring");
  render(false, 72);
  const bank = FrostReach.sites.filter((p) => FrostReach.gap(h, p) > 6);
  for (const p of bank) {
    r.pin = { type: "site", id: p.id };
    const v = look(Math.atan2(p.x - h.x, p.z - h.z));
    check(v.z === -1, "lost map pin");
    render(false, 80);
  }
  const pin = JSON.stringify(r.pin);
  r.active = { x: 21, z: 44 };
  for (const w of [68, 212])
    for (let i = 0; i < 17; i++) {
      const f = (i * 2 * Math.PI) / 17;
      g.target = { x: h.x + 8 * Math.sin(f), z: h.z + 8 * Math.cos(f) };
      const v = look(f);
      check(v.z === 1, "cut corner to destination");
      render(true, w);
    }
  const frozen = render(true, 128);
  for (let i = 0; i < 3; i++) {
    refresh();
    check(
      render(true, 128).every((b, j) => b === frozen[j]),
      "creeping on a frozen road"
    );
  }
  r.anger = 1;
  check(refresh().z === 0 && ring.visible, "guided in combat");
  r.anger = 0;
  h.ward = 1;
  check(refresh().z === 0 && ring.visible, "ward covered");
  h.ward = 0;
  view.walkPointer = { moving: true };
  check(refresh().z === 0 && ring.visible, "manual steering covered");
  view.walkPointer = null;
  g.target = { x: h.x, z: h.z };
  check(refresh().z === 0, "spun at destination");
  view.chase = {};
  for (const mode of ["skiff", "scout"]) {
    r[mode] = {};
    refresh();
    check(!ring.visible, "mark still visible in " + mode);
    r[mode] = null;
  }
  check(JSON.stringify(r.pin) === pin, "mutated tracking");
  Art.release(scene);
  check(gl.info.memory.geometries === 0 && gl.info.memory.textures === 0, "leak");
  check(ctx.getError() === 0, "GL error");
  gl.dispose();
  return { frames: count, pins: bank.length, headings: 17 };
}
async function verify({ open, context, check }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  console.log("road compass", await p.evaluate(sample));
  check();
}
desktop("compass", verify, { width: 720, height: 480, timeout: 90000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
