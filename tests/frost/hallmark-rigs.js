"use strict";
// CPU-only rig checks. Exercise the production Three.js geometry builders,
// including the translucent fittings omitted by an icon-only comparison.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const files = require("../../scripts/build-frost");
const root = path.resolve(__dirname, "../..");

async function inspect() {
  await Art.ready();
  const A = FrostArsenal,
    H = FrostHallmark,
    T = THREE;
  const kit = Frost.initial(0).equip;
  const ensure = (v, message) => {
    if (!v) throw Error(message);
  };
  function count(model) {
    let pieces = 0;
    model.traverse((o) => {
      if (!o.isMesh || !o.castShadow) return;
      const a = o.geometry.attributes;
      ensure(a.position.array.every(Number.isFinite), "non-finite vertices");
      if (a.normal) ensure(a.normal.array.every(Number.isFinite), "non-finite normals");
      pieces += o.geometry.index?.count || a.position.count;
    });
    return pieces / 3;
  }
  let cases = 0,
    spare = 0;
  for (const slot of A.slots.keys()) {
    const armor = kit.slice(),
      sizes = new Set();
    for (const zone of H.marks.keys()) {
      const held = H.sample({ ...kit[slot], soul: zone % 2, tier: 2 }, zone);
      const shape = slot ? (zone + slot) % 3 : zone;
      const equipped = A.styled(held, shape, held.imprint.dye);
      const ordinary = { ...equipped, imprint: { ...equipped.imprint } };
      delete ordinary.imprint.hallmark;
      const polygons = (piece) => {
        armor[slot] = piece;
        const model = Art.warrior(-1, -1, armor, true, null, { part: slot });
        const n = count(model);
        Art.release(model);
        return n;
      };
      const extra = polygons(equipped) - polygons(ordinary);
      ensure(extra > 0, "missing visible mark on slot " + slot + " zone " + zone);
      ensure(extra < 2200, "excessive triangles on slot " + slot + " zone " + zone);
      sizes.add(extra);
      spare += extra;
      cases++;
    }
    ensure(sizes.size >= 4, "undifferentiated marks for " + slot);
  }
  let frames = 0;
  for (const shape of A.names[0].keys()) {
    const armor = kit.map((gear, i) =>
      A.styled(
        H.sample({ ...gear, tier: 2, soul: i % 2 }, (i + shape) % 5),
        i ? (i + shape) % 3 : shape,
        (shape + i) % 8,
      ),
    );
    const actor = Art.warrior(-1, -1, armor);
    let cape;
    actor.traverse((o) => {
      if (o.userData.pinMark) cape = o;
    });
    ensure(cape?.userData.inertia, "missing solved cloth");
    const f = cape.userData.inertia,
      stride = f.width + 1;
    const anchor = stride + Math.round(f.width * (shape === 3 ? 0.723 : 0.5));
    const pin = actor.userData.hitSurface.parts.find((part) => part.joint.parent === cape)?.joint;
    ensure(pin, "clasp not attached to the cloak");
    const old = new T.Vector3(),
      at = new T.Vector3();
    let movement = 0;
    for (let i = 0; i < 32; i++) {
      const unit = {
        hp: 1,
        max: 1,
        x: 0,
        z: i * 0.071,
        angle: i * 0.04,
        walk: i * 0.18,
        cast: 0,
        combo: 2,
        swing: i >= 13 && i < 19 ? (19 - i) * 0.052 : 0,
        dash: i >= 5 && i < 11 ? 0.15 : 0,
        flash: 0,
      };
      if (i >= 20)
        unit.reaction = {
          span: 0.625,
          life: (32 - i) / 36,
          hit: { force: 1.43, side: 0.79, forward: -0.68, yaw: 0.67, school: 0 },
        };
      actor.userData.pose(unit, i / 64);
      at.fromBufferAttribute(cape.geometry.attributes.position, anchor);
      ensure(
        Math.abs(at.distanceTo(pin.position) - 0.033) < 0.00001,
        "clasp detached from current cloth frame",
      );
      ensure(Math.abs(pin.quaternion.length() - 1) < 0.00001, "invalid clasp orientation");
      // The bow yoke pins the upper rows to the torso. Measure motion in
      // world space so a rigid quiver attachment still has to follow the arm.
      at.setFromMatrixPosition(pin.matrixWorld);
      if (i) movement += at.distanceTo(old);
      old.copy(at);
      frames++;
    }
    ensure(movement > 0.00001, "frozen clasp for weapon " + shape);
    count(actor);
    Art.release(actor);
  }
  return { cases, frames, meanExtraTriangles: Math.round(spare / cases) };
}
async function run(fn = inspect, title = "Verified regional fittings and moving cloth") {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--disable-gpu", "--disable-software-rasterizer"],
  });
  try {
    const page = await browser.newPage();
    // Capture one revision and inline its classic scripts in the same order
    // as the offline build. Otherwise every rig makes over 400 round trips
    // through Playwright just to load the page, even on a local machine.
    const pageSource = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const scripts = [...pageSource.matchAll(/<script src="([^"]+)"><\/script>/g)]
      .map(([, name]) => {
        if (!files.includes(name)) throw Error("Unknown rig script " + name);
        if (name.endsWith("/play.js")) return "";
        const source = fs.readFileSync(path.join(root, name), "utf8");
        return "<script>" + source.replace(/<\/script/gi, "<\\/script") + "\n//# sourceURL=" + name + "\n</script>";
      })
      .join("");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!name)
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset="utf-8"><link rel="icon" href="data:,">' + scripts,
        });
      if (!files.includes(name)) return route.abort();
      return route.fulfill({ path: path.join(root, name) });
    });
    await page.goto("http://hallmark.invalid/");
    if (errors.length) throw Error(errors[0]);
    const report = await page.evaluate(fn);
    if (errors.length) throw Error(errors[0]);
    console.log(title, report);
  } finally {
    await browser.close();
  }
}
if (require.main === module)
  run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = run;
