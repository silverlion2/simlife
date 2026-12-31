"use strict";
const desktop = require("./pc-fixture");
const { prepare, options } = require("./highlands-rigs");
const fine = process.argv.includes("--fine");
function observe() {
  const { view, terrain, scene, backdrop, gl, eye, top } = window.wildRig;
  const { game } = view;
  const group = view.rangeFauna = Art.wildlife.build(view);
  scene.add(group);
  window.wildRig.group = group;
  const { animals } = group.userData.wildlife;
  const checks = (result, msg) => {
    if (!result) throw Error(msg);
  };
  const first = (name) => animals.find((a) => a.species === name);
  const deer = first("deer"),
    hare = first("hare"),
    raven = first("raven");
  const gull = animals.find((a) => a.orbit);
  const shoot = (focus, offset, aim, fov = 39) => {
    const { x, y, z } = focus;
    const camera = (view.camera = fov ? eye : top);
    view.chase = fov ? { sky: backdrop } : null;
    backdrop.visible = !!fov;
    if (fov) camera.fov = fov;
    camera.position.set(x + offset[0], y + offset[1], z + offset[2]);
    camera.lookAt(x + aim[0], y + aim[1], z + aim[2]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    backdrop.userData.advance(game.time);
    Art.highlands.step(view, terrain, 0.025);
    Art.wildlife.step(view, group, 0);
    Art.hills.render(view, camera, () => gl.render(scene, camera));
    gl.getContext().finish();
    checks(!gl.getContext().isContextLost(), "lost context");
    checks(group.children.length === 2, "separate animal draws");
    const metrics = group.children.map((o) => o.geometry.drawRange.count / 3);
    checks(metrics[0] > 0 && metrics[0] < 38000, "geometry budget " + metrics);
    return metrics;
  };
  function walk(x, z, time) {
    game.h.x = x;
    game.h.z = z;
    for (let i = 0; i < Math.round(time * 40); i++) {
      game.time += 0.025;
      Art.wildlife.step(view, group, 0.025);
    }
  }
  window.shots = {
    hedgerow() {
      walk(0, 55, 0.25);
      return shoot({ x: 0, y: 0, z: 55 }, [0, 3.55, 6], [0, 1.74, -2], 49.5);
    },
    grazing() {
      walk(0, 55, 3.72);
      return shoot(deer, [0.19, 0.766, 2.94], [0.22, 0.57, 0], 35);
    },
    listen() {
      walk(-2, 51, 0.61);
      return shoot(deer, [0.54, 0.81, 3.24], [0, 0.875, 0], 39);
    },
    leap() {
      walk(-3, 48, 0.63);
      return shoot(deer, [-1.91, 0.83, 2.18], [0, 0.74, 0], 35);
    },
    hop() {
      walk(9, 39, 0.38);
      return shoot(hare, [0.37, 0.39, 1.25], [0, 0.36, 0], 42);
    },
    bound() {
      walk(6, 39, 0.82);
      return shoot(hare, [-1.45, 0.41, 0.04], [0, 0.38, 0], 39);
    },
    aloft() {
      walk(89, 39, 0.91);
      return shoot(gull, [3.17, 0.65, -0.34], [0, 0.17, 0], 33);
    },
    bark() {
      walk(0, 56, 16);
      return shoot(raven, [1.08, 0.26, 1.5], [0, 0.19, 0], 32);
    },
    surge() {
      walk(1, 49, 0.485);
      return shoot(raven, [2, 1.41, 3], [0, 0.39, 0], 43);
    },
    above() {
      walk(5, 25, 0.05);
      return shoot({ x: 5, y: 0, z: 25 }, [0, 19, 23], [0, 0.77, 0], 0);
    },
  };
  return animals.length;
}
async function verify({ context, open, root, shot, check }) {
  const p = await open(context, "empty");
  for (const file of [
    "vendor/three-180.min",
    "js/frost/daylight",
    "js/frost/art",
    "js/frost/reach",
    "js/frost/fjord",
    "js/frost/river",
    "js/frost/elevation",
  "js/frost/weather",
  "js/frost/hills",
  "js/frost/front-art",
  "js/frost/highlands",
    "js/frost/wildlife",
  ])
    await p.addScriptTag({ path: root + "/" + file + ".js" });
  await p.evaluate(prepare, !fine);
  console.log("Residents", await p.evaluate(observe));
  const names = await p.evaluate(() => Object.keys(window.shots));
  const chosen = names.filter((n) => process.argv.includes(n));
  for (const name of names) {
    if (chosen.length && !chosen.includes(name)) continue;
    console.log(name, await p.evaluate((k) => window.shots[k](), name));
    check();
    if (process.argv.includes("--render")) await shot(p, (fine ? "fine-" : "fast-") + name);
  }
  console.log(
    "Visible hero samples",
    await p.evaluate(() => {
      const deer = window.wildRig.group.userData.wildlife.animals.filter((a) => a.species === "deer");
      return window.obstructions([deer[0], deer[4]].map((a) => ({ x: a.x, z: a.z, r: a.radius })));
    })
  );
  console.log(await p.evaluate(() => window.strike()));
  check();
}
if (require.main === module)
  desktop("wildlife", verify, options).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { verify, options };
