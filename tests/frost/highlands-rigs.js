"use strict";
// Keep the art check independent of a character save or the chapter gates.
const desktop = require("./pc-fixture");
const render = process.argv.includes("--render");
const fine = process.argv.includes("--fine");

async function prepare(software) {
  const T = THREE,
    H = Art.highlands;
  const check = (v, msg) => {
    if (!v) throw Error(msg);
  };
  document.body.style = "padding:0;margin:0;overflow:hidden";
  await Art.ready();
  Art.configure(software);
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setSize(innerWidth, innerHeight);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = software ? T.BasicShadowMap : T.PCFShadowMap;
  document.body.appendChild(gl.domElement);
  const aspect = innerWidth / innerHeight,
    r = 7.1;
  const top = new T.OrthographicCamera(-r * aspect, r * aspect, r, -r, 0.1, 105);
  const eye = new T.PerspectiveCamera(49.5, aspect, 0.093, 184);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    rim = new T.DirectionalLight(),
    sky = new T.HemisphereLight();
  scene.fog = new T.Fog(0x233548, 34, 55);
  scene.background = scene.fog.color;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00028;
  sun.shadow.normalBias = 0.027;
  sun.shadow.mapSize.set(software ? 768 : 1536, software ? 768 : 1536);
  const game = { h: { ...FrostReach.spawn }, time: 11.25, range: { sun: 0, time: 11.25 }, s: { range: {} } };
  const view = {
    gl,
    scene,
    game,
    camera: top,
    sun,
    rim,
    sky,
    feedback: 2,
    software,
    quality: software ? "fast" : "fine",
  };
  const t = performance.now();
  const terrain = H.build(view),
    backdrop = H.backdrop(game);
  const buildMs = performance.now() - t;
  scene.add(sun, rim, sky, sun.target, terrain, backdrop);
  view.rangeGround = terrain;
  const u = terrain.userData.highlands;
  let vertices = 0,
    bytes = 0;
  terrain.traverse((o) => {
    if (!o.geometry) return;
    const attrs = Object.values(o.geometry.attributes);
    for (const a of attrs) {
      check(!a.array.some((x) => !Number.isFinite(x)), o.name + " has nonfinite attributes");
      bytes += a.array.byteLength;
    }
    vertices += o.geometry.attributes.position.count;
  });
  check(vertices > 18000 && bytes < 37 * 1024 * 1024, "spawn sector outside budget");
  check(
    u.chunks.some((q) => !q.ready),
    "the whole island was built on arrival"
  );
  for (const q of u.chunks) check(!q.group.visible || q.ready, "active area was not ready");
  const live = () => u.chunks.reduce((n, row) => n + Number(row.group.visible), 0);
  window.expose = ([x, z, dir, lift, hour = 0]) => {
    game.range.sun = hour;
    game.h.x = x;
    game.h.z = z;
    game.time += 2.72;
    const chase = dir != null,
      cam = chase ? eye : top;
    view.camera = cam;
    backdrop.visible = chase;
    view.chase = chase ? { sky: backdrop } : null;
    if (chase) {
      cam.position.set(x - Math.sin(dir) * 6, lift || 3.55, z + Math.cos(dir) * 6);
      cam.lookAt(x + Math.sin(dir) * 2, 1.74, z - Math.cos(dir) * 2);
      backdrop.userData.advance(game.time);
    } else {
      cam.position.set(x, 19, z + 23);
      cam.lookAt(x, 0.77, z);
    }
    cam.updateMatrixWorld();
    H.step(view, terrain, 0.025);
    if (window.wildRig?.group) Art.wildlife.step(view, window.wildRig.group, 0);
    Art.hills.render(view, cam, () => gl.render(scene, cam));
    gl.getContext().finish();
    check(!gl.getContext().isContextLost(), "lost context");
    check(live() > 0 && live() < u.chunks.length, "culling failed");
    for (const q of u.chunks) {
      if (Math.abs(x - q.x) < 12 && Math.abs(z - q.z) < 12) {
        check(q.group.visible && q.ready && q.low, "incomplete near sector");
      }
    }
    check(gl.info.render.calls < 210, "unexpected draw budget");
    check(Math.hypot(sun.target.position.x - x, sun.target.position.z - z) < 2.1, "shadow centre");
    return { calls: gl.info.render.calls, tris: gl.info.render.triangles, chunks: live() };
  };
  window.obstructions = (anchors) => {
    const { trees, rocks, free } = FrostReach;
    const pick = (anchors) =>
      anchors.filter((a) => free(a.x, a.z - a.r - 0.83, 0.57)).sort((a, b) => b.r - a.r)[0];
    const probe = new T.Mesh(
      new T.PlaneGeometry(0.68, 1.39),
      new T.MeshBasicMaterial({ color: 0x00ff00, fog: false })
    );
    scene.add(probe);
    const ctx = gl.getContext(),
      pixels = new Uint8Array(innerWidth * innerHeight * 4);
    let clear = 0;
    view.feedback = 0;
    for (const obstacle of anchors || [pick(trees), pick(rocks)]) {
      const x = obstacle.x,
        z = obstacle.z - obstacle.r - 0.83;
      probe.position.set(x, 1.17, z);
      for (const dir of [null, 0]) {
        window.expose([x, z, dir]);
        check(!u.drift.visible, "ambient feedback was not reduced");
        ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
        for (const dx of [-0.22, 0, 0.22])
          for (const y of [0.71, 1.17, 1.65]) {
            const p = new T.Vector3(x + dx, y, z).project(view.camera);
            const k =
              4 *
              (Math.floor((innerWidth * (1 + p.x)) / 2) +
                innerWidth * Math.floor((innerHeight * (1 + p.y)) / 2));
            check(
              pixels[k + 1] > 209 && Math.max(pixels[k], pixels[k + 2]) < 97,
              "subject masked " + [x, z, dir, dx, y]
            );
            clear++;
          }
      }
    }
    Art.release(probe);
    return clear;
  };
  window.strike = () => {
    Art.release(scene);
    sun.shadow.dispose();
    const { geometries, textures } = gl.info.memory;
    // Wildlife shares the hero contact texture with other rooms.
    const retained = Art.wildlife ? 8 : 7;
    check(geometries <= 1 && textures <= retained, "unreleased terrain " + [geometries, textures]);
    gl.dispose();
    return { geometries, textures };
  };
  window.rangeRig = { view, terrain, scene, backdrop, gl, eye, top };
  if (Art.wildlife) window.wildRig = window.rangeRig;
  return { vertices, bytes, buildMs };
}

function frontPass() {
  const { view, terrain, scene, gl } = window.rangeRig;
  const u = terrain.userData.highlands;
  const { mesh, count, uniforms } = u.showers;
  const ctx = gl.getContext();
  const read = () => {
    const rgba = new Uint8Array(innerWidth * innerHeight * 4);
    ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, rgba);
    return rgba;
  };
  const check = (v, message) => {
    if (!v) throw Error(message);
  };
  check(count > 0 && count <= 6400 && count === mesh.geometry.instanceCount, "particle budget");
  const results = [];
  for (const [x, z, dir, lift, kind] of [
    [-19, 5, 1.72, 3.5, "rain"],
    [-22, -68, null, 0, "snow"],
    [64, -44, 1.13, 3.1, "ash"],
  ]) {
    const peak = FrostWeather.watch(x, z, 0, true);
    check(FrostWeather.sample(x, z, peak)[kind] > 0.99, "wrong test climate for " + kind);
    view.feedback = 2;
    const lit = window.expose([x, z, dir, lift, peak]);
    check(mesh.visible && uniforms.squall.value.x > 0.99, "missing front at " + kind);
    const w = FrostWeather.at(view.game, true);
    const { rain, powder } = scene.userData;
    check(Math.abs(rain.x - (1 - w.shelter) * (w.rain * 0.84 + 0.16 * w.damp)) < 1e-6, "wet gear");
    check(Math.abs(powder.x - (1 - w.shelter) * w.snow) < 1e-6, "snowy gear");
    check(Math.abs(powder.y - (1 - w.shelter) * w.ash) < 1e-6, "ash on gear");
    check(powder.z === w.windX && powder.w === w.windZ, "wind on gear");
    check(u.coating.time === view.game.range.time && u.coating.sun === peak, "wrong gear clock");
    check(u.air === u.coating, "wind sampled twice at the same position");
    const coat = JSON.stringify(u.coating);
    const withDrops = read();
    mesh.visible = false;
    const cam = view.camera;
    Art.hills.render(view, cam, () => gl.render(scene, cam));
    const without = read();
    check(JSON.stringify(u.coating) === coat, "redraw changed the deposits");
    check(lit.calls === gl.info.render.calls + 1, "precipitation should add exactly one draw");
    let different = 0;
    for (let i = 0; i < withDrops.length; i += 4) {
      let delta = 0;
      for (let c = i; c < i + 3; c++) delta += Math.abs(withDrops[c] - without[c]);
      if (delta > 11) different++;
    }
    check(different > 50, "no visible " + kind + " on screen");
    results.push({ kind, different });
  }
  const wet = [-19, 5, 1.72, 3.5, FrostWeather.watch(-19, 5, 0, true)];
  view.feedback = 0;
  window.expose(wet);
  check(
    !mesh.visible && !u.drift.visible && uniforms.squall.value.x === 0,
    "particles still run with feedback off"
  );
  check(uniforms.squall.value.w > 0.99, "turning off particles lost the wet ground");
  check(scene.userData.rain.y === 0, "rain animation ignored reduced feedback");
  view.feedback = 2;
  view.game.range.anger = 1;
  window.expose(wet);
  check(
    mesh.visible && uniforms.squall.value.x > 0.4 && uniforms.squall.value.x < 0.8,
    "combat visibility"
  );
  view.game.range.anger = 0;
  window.expose([-19, 5, null, 0, FrostWeather.watch(-19, 5, 0, false)]);
  check(!mesh.visible && uniforms.squall.value.w === 0, "stale precipitation after clearing");
  const { powder, rain } = scene.userData;
  check(powder.x === 0 && powder.y === 0 && rain.x === 0, "stale deposits after changing watch");
  return { count, results };
}

async function verify({ context, open, shot, check, root }) {
  const p = await open(context, "empty");
  for (const f of [
    "vendor/three-180.min.js",
    "js/frost/daylight.js",
    "js/frost/art.js",
    "js/frost/reach.js",
    "js/frost/fjord.js",
    "js/frost/river.js",
    "js/frost/elevation.js",
    "js/frost/weather.js",
    "js/frost/hills.js",
    "js/frost/front-art.js",
    "js/frost/highlands.js",
  ])
    await p.addScriptTag({ path: root + "/" + f });
  console.log(await p.evaluate(prepare, !fine));
  const views = {
    approach: [0, 55],
    verge: [0, 41, 0],
    woods: [-19, 5, 1.72],
    morning: [-10, -8, 0.9],
    conifers: [-29, -44, -1.57],
    ferry: [-36, -44],
    harvest: [-65, 40],
    pasture: [-68, 42, -1.08],
    lava: [64, -44],
    coast: [80, 40, 1.5],
    river: [-31, 5],
    cinders: [50, 4, 1.34],
    frost: [-22, -68, 0.04, 2.1],
    woodsOver: [-23, 11],
    flow: [-29, 4, -1.57],
    moon: [-29, 4, -1.57, 3.55, 0.25],
    star: [-20, -68, 0.3, 2.05, 0.25],
    moonOver: [0, 41, null, 0, 0.25],
    purple: [-29, 4, -1.57, 3.55, 0.13],
    dawn: [-29, 4, -1.57, 3.55, 0.5],
    noon: [-29, 4, -1.57, 3.55, 0.75],
  };
  const chosen = process.argv.filter((arg) => Object.hasOwn(views, arg));
  for (const name of chosen.length
    ? chosen
    : render
      ? Object.keys(views)
      : ["approach", "verge", "conifers", "harvest", "cinders", "coast"]) {
    console.log(name, await p.evaluate((args) => window.expose(args), views[name]));
    check();
    if (render) await shot(p, (fine ? "pbr-" : "fast-") + name);
  }
  console.log("Visible subject samples", await p.evaluate(() => window.obstructions()));
  console.log("Visible precipitation", await p.evaluate(frontPass));
  console.log(await p.evaluate(() => window.strike()));
  check();
}
const options = { source: true, width: fine ? 1280 : 960, height: fine ? 800 : 600, timeout: 160000 };
if (require.main === module)
  desktop("highlands", verify, options).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = { verify, options, prepare };
