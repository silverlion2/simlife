"use strict";
// The original gear and bones are stationary. Compare only changes to
// the lit material. The campaign and camera never advance during a photo.
const desktop = require("./pc-fixture");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
async function prepare() {
  await Art.ready();
  const T = THREE,
    gl = new T.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true, alpha: false });
  gl.setSize(innerWidth, innerHeight);
  const ctx = gl.getContext();
  const check = (v, m) => {
    if (!v) throw Error(m);
  };
  window.coat = (id, mode, render) => {
    const studio = mode === "photo";
    Art.configure(mode !== "detail");
    Art.detail = mode === "fast" ? "fast" : "fine";
    const scene = new T.Scene(),
      h = id === 1 ? 1.94 : 1.37;
    const lens = new T.OrthographicCamera(
      (-h * innerWidth) / innerHeight,
      (h * innerWidth) / innerHeight,
      h,
      -h,
      0.03,
      24
    );
    const y = id === 1 ? 1.646 : 1.142;
    lens.position.set(1.136, y + 1.266, 7.2);
    lens.lookAt(0, y, 0);
    lens.updateMatrixWorld();
    const key = new T.DirectionalLight(0xffdfbc, 1.281),
      rim = new T.DirectionalLight(0xa2cfff, 1.049);
    key.position.set(-1.88, 4.2, 3.33);
    rim.position.set(1.6, 2.26, -5.38);
    scene.add(key, rim, new T.HemisphereLight(0xb1cced, 0x645560, 1.349));
    scene.background = new T.Color(0x25384a);
    const s = Frost.initial(0);
    const gear = s.equip.map((it, i) => FrostArsenal.styled({ ...it, tier: 2 }, i ? 1 : 0, 2));
    const hero = Art.contours.actor(() =>
      id === 2
        ? Art.warrior(0, 1)
        : Art.warrior(-1, -1, gear, false, s.tide, { likeness: { ...FrostLikeness.base, helm: 0 } })
    );
    scene.add(hero);
    const a = id === 1 ? -0.484 : -0.262;
    const unit = { x: 0, z: 0, angle: a, swing: 0, walk: 0, cast: 0, combo: 0, dash: 0, hp: 1, max: 1 };
    hero.userData.pose(unit, 0.732);
    if (id === 1) {
      const ride = { on: true, mix: 1, speed: 0, turn: 0, distance: 0, angle: a };
      const g = { h: unit, range: { ride }, time: 0.732 };
      const view = { game: g, hero, feedback: 2 };
      const mount = Art.hart.build(view);
      const pose = Art.hart.step(view, mount, 0.02);
      Art.rider.step(view, pose, 0.02);
      scene.add(mount);
    }
    const reset = studio ? Art.studioSurface(scene) : null;
    const snaps = {};
    const read = (label) => {
      gl.render(scene, lens);
      const arr = new Uint8Array(innerWidth * innerHeight * 4);
      ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, arr);
      check(ctx.getError() === ctx.NO_ERROR, "surface shader failed " + label);
      if (render && label) snaps[label] = gl.domElement.toDataURL();
      return arr;
    };
    const delta = (a, b) => {
      let sum = 0,
        count = 0,
        changed = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        if (d > 9) changed++;
        if (a[i] !== a[0] || a[i + 1] !== a[1] || a[i + 2] !== a[2]) count++;
        sum += d;
      }
      return { changed, sum, coverage: Math.round((1000 * changed) / Math.max(1, count)) };
    };
    const dry = read("dry");
    const budgets = () =>
      [gl.info.render.calls, gl.info.render.triangles, gl.info.memory.textures].join("/");
    const budget = budgets();
    const rows = {};
    for (const [name, r, snow, ash] of [
      ["rain", 1, 0, 0],
      ["snow", 0, 1, 0],
      ["ash", 0, 0, 1],
    ]) {
      scene.userData.rain = new T.Vector2(r, 41.03);
      scene.userData.powder = new T.Vector4(snow, ash, 0.68, 0.21);
      const out = read(name);
      rows[name] = delta(dry, out);
      check(budgets() === budget, "changed draw or texture budget");
      check(delta(out, read()).sum === 0, "moving on frozen screen");
      check(
        rows[name].coverage > 16,
        mode + " " + id + " " + name + " barely visible " + JSON.stringify(rows[name])
      );
    }
    delete scene.userData.rain;
    delete scene.userData.powder;
    check(delta(dry, read()).sum === 0, "camera retained material from the previous surface");
    check(FrostDaylight.uniforms.roomPowder.value.lengthSq() === 0, "stale uniform");
    reset?.();
    Art.release(scene);
    return { snaps, rows, budget };
  };
}
async function run({ open, context, check, dir }) {
  await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(prepare);
  for (const mode of ["photo", "fast", "auto", "detail"]) {
    for (const id of [0, 1, 2]) {
      const render = process.argv.includes("--render") && mode === "photo";
      const { rows, snaps, budget } = await p.evaluate((x) => window.coat(...x), [id, mode, render]);
      check();
      for (const [name, data] of Object.entries(snaps))
        fs.writeFileSync(
          path.join(dir, id + "-" + name + ".png"),
          Buffer.from(data.split(",")[1], "base64")
        );
      assert.equal(Object.keys(rows).length, 3);
      console.log(mode, id, budget, ...Object.keys(rows).map((k) => k + " " + rows[k].coverage));
    }
  }
}
const big = process.argv.includes("--wide");
desktop(big ? "patina-wide" : "patina", run, {
  width: big ? 1112 : 428,
  height: big ? 996 : 408,
  timeout: 180000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
