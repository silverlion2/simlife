"use strict";
// Inspect the ordinary overworld models and their added sockets using
// the desktop bundle, including real controls, creature poses and terrain.
const desktop = require("./pc-fixture");
const { prepare, options } = require("./highlands-rigs");
const fine = process.argv.includes("--fine");
function setup() {
  const { view, scene, terrain, backdrop, gl, eye, top } = window.wildRig;
  const S = FrostSpoor,
    A = Art.spoor;
  view.rangeGround = terrain;
  view.units = new Map();
  let root, hero, foe, hunt;
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  window.summon = (id, rank = 0) => {
    for (const o of [root, hero, foe]) if (o) Art.release(o);
    view.units.clear();
    const l = S.lairs[id];
    const g = (view.game = new Frost.World(Frost.initial(0)));
    g.roam();
    g.range.sun = [0, 0.088, 0.25][id];
    Object.assign(g.h, { x: l.x, z: l.z + 4.06, angle: Math.PI });
    for (const p of FrostReach.sites)
      if (p.kind === "cairn" && p.zone === id) g.s.range.seen[p.id] = g.s.range.done[p.id] = 1;
    root = A.build(view);
    hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    scene.add(root, hero);
    if (rank) {
      g.h.inv = 24;
      g.s.range.stars[id] = 1;
      g.s.storm.ranks[id] = g.s.storm.wins[id] = rank - 1;
      for (let k = 0; k < rank - 1; k++) g.s.storm.best[3 * id + k] = 35000;
    }
    hunt = S.begin(g, id, rank);
    const e = hunt.foe;
    foe = Art.contours.actor(() => Art.creature(e.creature));
    scene.add(foe);
    view.units.set(e, foe);
    foe.userData.pose(e, 0, g);
    hero.userData.pose(g.h, 0, g);
  };
  window.stage = (stage) => {
    const g = view.game;
    const e = hunt.foe;
    const clock = () => (hunt.cast ? hunt.cast.age : -1);
    const until = stage === 0 ? -0.3 : stage === 1 ? 0.55 : stage === 2 ? 1.48 : 2.13;
    for (let i = 0; i < 185 && clock() < until; i++) {
      g.step(0.025);
      foe.userData.pose(A.pose(e, g), g.time, g);
    }
    check(hunt.cast, "missing charge");
    const close = stage === 0;
    const camera = (view.camera = close ? eye : top);
    view.chase = close ? { sky: backdrop } : null;
    backdrop.visible = close;
    hero.visible = !close;
    hero.userData.pose(g.h, g.time, g);
    if (close) {
      camera.position.set(e.x + 2.08, 1.75, e.z + 4.78);
      camera.lookAt(e.x, 1.19, e.z);
      camera.fov = 38;
    } else {
      camera.position.set(g.h.x, 19, g.h.z + 22.4);
      camera.lookAt(g.h.x, 0.67, g.h.z - 0.81);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    backdrop.userData.advance(g.time);
    Art.highlands.step(view, terrain, 0.025);
    A.step(view, root, 0.025);
    check(root.userData.spoor[hunt.id].regalia.visible, "unmounted crest");
    Art.hills.render(view, camera, () => gl.render(scene, camera));
    gl.getContext().finish();
    check(!gl.getContext().isContextLost(), "context lost");
    return { calls: gl.info.render.calls, triangles: gl.info.render.triangles, age: hunt.cast.age };
  };
  window.showLightning = ([until, feedback, shouldFlash, measure]) => {
    const g = view.game,
      e = hunt.foe;
    for (let n = 0; n < 360 && hunt.age + 1e-5 < until; n++) {
      g.step(0.025);
      foe.userData.pose(A.pose(e, g), g.time, g);
    }
    check(g.range.spoor === hunt && hunt.age + 1e-5 >= until, "ended early");
    const q = FrostStorm.phase(hunt);
    const camera = (view.camera = top);
    view.chase = null;
    view.feedback = feedback;
    if (!view.light) {
      view.light = new THREE.PointLight(0xffeccf, 3.6, 4, 1.65);
      scene.add(view.light);
    }
    view.light.color.set(0xffeccf);
    view.light.intensity = 3.6;
    view.light.position.set(g.h.x, 2.6, g.h.z + 1);
    backdrop.visible = false;
    hero.visible = true;
    hero.userData.pose(g.h, g.time, g);
    camera.position.set(g.h.x, 19, g.h.z + 22.4);
    camera.lookAt(g.h.x, 0.67, g.h.z - 0.81);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    Art.highlands.step(view, terrain, 0.025);
    A.step(view, root, 0.025);
    const { base, disc, arc } = root.userData.tempest;
    check(view.light.intensity > 3.6 === shouldFlash, "wrong local discharge lighting");
    check(base.visible === !!q, "storm did not clear after the last bolt");
    if (q) {
      check(disc.visible, "storm telegraph disappeared");
      check(arc.visible === shouldFlash, "wrong burst phase");
      const stage = disc.material.uniforms.stage.value;
      check(
        stage.y === +q.chase && stage.z === +q.ring && stage.w === +q.echo,
        "dials disagree with damage zone"
      );
      const centre = disc.material.uniforms.centre.value,
        b = hunt.storm.pulse;
      check(centre.x === b.x && centre.y === b.z, "warning drifted");
      if (feedback === 0)
        check(disc.material.uniforms.spark.value.lengthSq() === 0, "flash in reduced mode");
    }
    const ctx = gl.getContext(),
      W = ctx.drawingBufferWidth,
      H = ctx.drawingBufferHeight;
    const render = () => Art.hills.render(view, camera, () => gl.render(scene, camera));
    const read = () => {
      const p = new Uint8Array(W * H * 4);
      ctx.readPixels(0, 0, W, H, ctx.RGBA, ctx.UNSIGNED_BYTE, p);
      return p;
    };
    let before,
      changed = 0;
    const layer = shouldFlash ? arc : base;
    if (measure) {
      layer.visible = false;
      render();
      before = read();
      layer.visible = true;
    }
    render();
    if (measure) {
      const after = read();
      for (let k = 0; k < after.length; k += 4)
        if (
          Math.abs(after[k] - before[k]) +
            Math.abs(after[k + 1] - before[k + 1]) +
            Math.abs(after[k + 2] - before[k + 2]) >
          45
        )
          changed++;
      check(changed > 120, "invisible bolt or telegraph " + changed);
    }
    ctx.finish();
    check(!ctx.isContextLost(), "context lost");
    return {
      age: +hunt.age.toFixed(3),
      phase: q ? (q.chase ? "follow" : q.ring ? "ring" : "strike") : "clear",
      changed,
    };
  };
  window.releaseGuard = () => {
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
  const choices = process.argv.filter((a) => ["wolf", "spider", "owl"].includes(a));
  for (const [id, name] of ["wolf", "spider", "owl"].entries()) {
    if (process.argv.includes("--storm")) break;
    if (choices.length && !choices.includes(name)) continue;
    await page.evaluate((id) => window.summon(id), id);
    for (const [i, part] of ["crest", "warning", "release", "second"].entries()) {
      if (process.argv.includes("--quick") && i === 3) continue;
      console.log(name, part, await page.evaluate((i) => window.stage(i), i));
      check();
      if (process.argv.includes("--render"))
        await shot(page, (fine ? "fine-" : "fast-") + name + "-" + part);
    }
  }
  if (!choices.length || process.argv.includes("--storm")) {
    await page.evaluate(() => window.summon(2, 3));
    for (const [name, at, feedback, flash, probe] of [
      ["lure", 0.85, 2, false, true],
      ["latched", 1.95, 2, false, false],
      ["fork", 2.91, 2, true, true],
      ["reduced", 2.91, 0, false, false],
      ["wave", 3.83, 2, false, true],
      ["crest", 4.25, 2, true, false],
      ["echo", 7.33, 2, true, false],
      ["clear", 7.8, 2, false, false],
    ]) {
      console.log(
        "storm",
        name,
        await page.evaluate((args) => window.showLightning(args), [at, feedback, flash, probe])
      );
      check();
      if (process.argv.includes("--render")) await shot(page, (fine ? "fine-" : "fast-") + "storm-" + name);
    }
  }
  console.log(await page.evaluate(() => window.releaseGuard()));
  check();
}
if (require.main === module)
  desktop("spoor", verify, options).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { verify, options };
