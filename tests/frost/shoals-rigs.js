"use strict";
// Sample real knots, gear, rig motion, depth and fog without a saved campaign.
const desktop = require("./pc-fixture");
const { prepare, options } = require("./highlands-rigs");
const fine = process.argv.includes("--fine");
function setup() {
  const { view, scene, terrain, backdrop, gl, eye, top } = window.wildRig;
  view.rangeGround = terrain;
  const S = FrostShoals;
  const g = (view.game = new Frost.World(Frost.initial(0)));
  g.roam();
  const hero = (view.hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide)));
  const boat = (view.rangeSkiff = Art.skiff.build(view));
  const shoals = (view.rangeShoals = Art.shoals.build(view));
  scene.add(boat, shoals, hero);
  const u = shoals.userData.shoals;
  let chase;
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const pose = () => {
    FrostChase.track(g, chase, 0.025);
    Art.skiff.reset(view);
    hero.userData.pose(g.h, g.time, g);
    Art.skiff.step(view, boat, 0.025);
    Art.shoals.step(view, shoals, 0.025);
  };
  window.visit = ([id, sun]) => {
    S.cancel(g);
    const p = S.sites[id];
    const river = id >= 1 && id <= 8;
    const z = p.z + 5.76;
    const x = river ? FrostReach.channel(Math.sign(p.x), z) : p.x;
    const angle = Math.atan2(p.x - x, p.z - z);
    Object.assign(g.h, { x, z, angle });
    g.range.sun = sun;
    g.range.skiff = FrostSkiff.create({ water: g.h, angle });
    check(g.range.skiff, "boat launch " + id);
    g.time = 11.25;
    chase = FrostChase.state();
    pose();
    check(S.near(g) === p, "missing site");
  };
  window.stage = ([name, phase, age, lens]) => {
    if (phase && !g.range.angling) {
      check(S.press(g), "cast");
      S.release(g);
    }
    const h = g.h;
    const camera = (view.camera = lens === "top" ? top : eye);
    view.chase = camera === eye ? { sky: backdrop } : null;
    backdrop.visible = camera === eye;
    for (let i = 0; i < 685; i++) {
      const a = g.range.angling;
      if (!phase || (a?.phase === phase && a.age >= age)) break;
      if (a?.phase === "bite" && phase !== "bite") S.press(g);
      g.time += 0.025;
      S.step(g, 0.025);
      pose();
    }
    const a = g.range.angling;
    if (phase) check(a?.phase === phase, "missing " + phase);
    const dx = Math.sin(h.angle),
      dz = Math.cos(h.angle);
    if (lens === "top") {
      camera.position.set(h.x, 19, h.z + 23);
      camera.lookAt(h.x, 0.77, h.z);
    } else if (lens === "close") {
      const p = u.hook;
      camera.position.set(p.x - 0.81 * dx - 2.06 * dz, p.y + 0.05, p.z - 0.81 * dz + 2.06 * dx);
      camera.lookAt(p.x, p.y - 0.491, p.z);
      camera.fov = 42;
    } else if (lens === "bow") {
      camera.position.set(h.x + 4.31 * dx - 3.31 * dz, 1.65, h.z + 4.31 * dz + 3.31 * dx);
      camera.lookAt(h.x + 0.78 * dx, 1.05, h.z + 0.78 * dz);
      camera.fov = 44;
    } else {
      const p = FrostChase.pose(chase, h);
      camera.position.set(p.x, p.y, p.z);
      camera.lookAt(p.tx, p.ty, p.tz);
      camera.fov = 49.5;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    backdrop.userData.advance(g.time);
    Art.highlands.step(view, terrain, 0.025);
    Art.shoals.step(view, shoals, 0.025);
    if (phase) {
      check(u.tip.distanceTo(boat.userData.tip) < 0.00001, "disconnected line");
      check(u.tip.distanceTo(u.hook) < 12, "disconnected float");
      check(u.bob.visible, "missing float");
    }
    const count = u.batches.reduce((n, b) => n + b.count, 0);
    check(count >= 5, "missing shoal");
    Art.hills.render(view, camera, () => gl.render(scene, camera));
    gl.getContext().finish();
    check(!gl.getContext().isContextLost(), "context lost");
    return { calls: gl.info.render.calls, fish: count, cm: a?.cm };
  };
  window.cleanup = () => {
    Art.release(scene);
    view.sun.shadow.dispose();
    const { geometries, textures } = gl.info.memory;
    check(geometries <= 1, "unreleased geometry " + geometries);
    gl.dispose();
    return { geometries, textures };
  };
}
async function verify({ context, open, check, shot }) {
  await context.route("**/play.js", (r) =>
    r.fulfill({ status: 200, contentType: "text/javascript", body: "" })
  );
  const page = await open();
  await page.evaluate(() => {
    document.body.replaceChildren();
    document.querySelectorAll("link[rel=stylesheet]").forEach((c) => c.remove());
  });
  await page.evaluate(prepare, !fine);
  await page.evaluate(setup);
  const stages = [
    [
      [0, 0],
      [
        ["bay", null, 0, "top"],
        ["coast"],
        ["cast", "cast", 0.49],
        ["bite", "bite", 0.27, "top"],
        ["strike", "fight", 1.77],
        ["lift", "lift", 0.49, "bow"],
        ["prize", "show", 0.62, "bow"],
        ["show", "show", 1],
      ],
    ],
    [
      [1, 0],
      [
        ["star"],
        ["legend", "fight", 1.63, "top"],
        ["haul", "lift", 0.62, "bow"],
        ["rare", "show", 0.27, "bow"],
        ["pride", "show", 0.43],
        ["detail", "show", 0.6, "close"],
      ],
    ],
    [
      [2, 0.25],
      [["moon"], ["night", "show", 0.8, "bow"]],
    ],
  ];
  const choices = process.argv.filter((a) => stages.some(([, rows]) => rows.some(([name]) => a === name)));
  for (const [coord, rows] of stages) {
    const frames = rows.filter(([name]) => !choices.length || choices.includes(name));
    if (!frames.length) continue;
    await page.evaluate((p) => window.visit(p), coord);
    for (const frame of frames) {
      console.log(frame[0], await page.evaluate((p) => window.stage(p), frame));
      check();
      if (process.argv.includes("--render")) await shot(page, (fine ? "fine-" : "fast-") + frame[0]);
    }
  }
  console.log(await page.evaluate(() => window.cleanup()));
  check();
}
if (require.main === module)
  desktop("shoals", verify, options).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { verify, options };
