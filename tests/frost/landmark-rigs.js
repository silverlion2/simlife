"use strict";
// In the real walking scene, visit the doorway of every landmark. Rotate
// and take a landscape with the same game models and the same frozen time.
// An off-camera site, degenerate lens or hidden prop fails the pass.
const desktop = require("./pc-fixture");
const fs = require("node:fs");
const path = require("node:path");

async function tour(fine) {
  document.getElementById("loading").hidden = true;
  localStorage.setItem("frost.quality", fine ? "fine" : "fast");
  await Art.ready();
  const s = Frost.initial(1),
    g = new Frost.World(
      s,
      () => {},
      () => 0.31
    ),
    R = FrostReach,
    F = FrostStill;
  const ensure = (ok, what) => {
    if (!ok) throw Error("Landscape " + what);
  };
  ensure(g.roam(), "entry");
  const root = document.getElementById("world");
  const view = new FrostView(g, root, document.getElementById("effects"));
  if (!view.chase) FrostPursuit.start(view);
  const gl = view.gl.getContext(),
    draw = Art.lighting.render;
  let visitor = false,
    sight = false;
  Art.lighting.render = function (v, ...args) {
    if (v === view && v.frozen && !v.frozen.outlook) return;
    if (v === view && v.frozen?.outlook) {
      visitor = v.hero.visible;
      const p = v.frozen.outlook.mark;
      if (p) {
        const group = v.rangeSites.children.find((c) => c.userData.site === p.id);
        sight = group?.visible && group.children.some((o) => o.visible);
      }
    }
    return draw.call(this, v, ...args);
  };
  const pose = () => {
    const q = view.frozen;
    return [q.x, q.y, q.z, q.r, q.radius, q.panX, q.panY, q.yaw, q.pitch, view.camera.fov]
      .map((v) => v.toFixed(5))
      .join();
  };
  const toggle = (cmd) => {
    F.act(view, cmd);
    F.draw(view);
  };
  const check = () => {
    ensure(!gl.getError(), "WebGL");
    for (const program of view.gl.info.programs) ensure(program.diagnostics?.runnable !== false, "shader");
  };
  const button = document.getElementById("stillPlace");
  window.station = (id) => {
    const full = id === 0;
    const q = R.sites[id];
    g.range.survey = 0;
    Object.assign(g.h, R.door(q));
    g.step(0.022);
    g.range.sun = 0.774;
    view.draw(0.022, true);
    const time = g.range.time;
    F.start(view);
    ensure(!button.hidden && button.textContent.includes("拍地标"), "button " + id);
    const previous = pose(),
      camera = F.caption(g, view.frozen);
    visitor = true;
    sight = false;
    toggle("landscape");
    ensure(!visitor && sight && view.hero.visible, "visibility " + id);
    const now = F.caption(g, view.frozen);
    ensure(now.subject === q.name && camera.subject !== q.name, "caption " + id);
    const current = pose();
    const coord = new THREE.Vector3(q.x, view.frozen.y, q.z).project(view.camera);
    ensure(
      Number.isFinite(coord.z) && coord.z > 0 && coord.z < 1 && Math.hypot(coord.x, coord.y) < 0.0001,
      "projection " + id
    );
    const image = view.gl.domElement.toDataURL("image/png").split(",")[1];
    if (full) {
      F.zoom(view, 1);
      toggle("lighting");
      ensure(current !== pose(), "zoom");
      toggle("reset");
      ensure(current === pose(), "reset");
      toggle("solo");
      ensure(visitor && sight && pose() !== current, "traveller");
      toggle("solo");
      ensure(!visitor && pose() === current, "hide party");
    }
    toggle("landscape");
    ensure(previous === pose() && !view.frozen.outlook && view.frozen.light === 0, "restore " + id);
    F.stop(view);
    ensure(view.hero.visible && !view.frozen && time === g.range.time, "clock " + id);
    check();
    return { image, name: q.name };
  };
  return R.sites.length;
}
async function atlas({ context, open, check, dir }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  const n = await p.evaluate(tour, process.argv.includes("--fine"));
  for (let i = 0; i < n; i++) {
    const { image, name } = await p.evaluate((id) => window.station(id), i);
    check();
    fs.writeFileSync(path.join(dir, i + ".png"), Buffer.from(image, "base64"));
    console.log("Checked", i, name);
  }
}
desktop("landmarks", atlas, { width: 960, height: 540, timeout: 180000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
