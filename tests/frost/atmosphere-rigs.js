"use strict";
// Verify the light path from the actual Three shadow map to the colour
// buffer. Use an unlit wall and an invisible, shadow-casting shutter so
// differences can only come from light travelling through the air.
const desktop = require("./pc-fixture");
const { prepare } = require("./highlands-rigs");
async function shafts() {
  const T = THREE;
  const assert = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  const scene = new T.Scene();
  const gl = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  gl.setSize(innerWidth, innerHeight);
  document.body.style = "margin:0;overflow:hidden";
  document.body.appendChild(gl.domElement);
  const ctx = gl.getContext();
  gl.shadowMap.enabled = true;
  const sun = new T.DirectionalLight(0xffce87, 2.28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 0.2, far: 54 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(0, 11, -19);
  const wall = new T.Mesh(new T.PlaneGeometry(62, 30), new T.MeshBasicMaterial({ color: 0x322b35 }));
  wall.position.set(0, 2, -12);
  const cover = new T.Mesh(
    new T.BoxGeometry(3.25, 1, 10),
    new T.MeshBasicMaterial({ depthWrite: false, colorWrite: false })
  );
  cover.castShadow = true;
  cover.position.set(-3.4, 5.82, -3);
  scene.add(sun, sun.target, wall, cover);
  scene.fog = new T.Fog(0x99ccff, 26, 80);
  const view = { scene, gl, sun, software: false, game: { range: {} }, quality: "fine" };
  const aspect = innerWidth / innerHeight;
  const eye = new T.PerspectiveCamera(38, aspect, 0.05, 80);
  const plan = new T.OrthographicCamera(-4 * aspect, 4 * aspect, 4, -4, 0.1, 80);
  const stats = [];
  const light = Art.lighting;
  // Include auto hardware quality and the software target used for PC exports.
  for (const cam of [eye, plan]) {
    const follow = cam === eye;
    view.quality = follow ? "fine" : "auto";
    gl.shadowMap.type = follow ? T.BasicShadowMap : T.PCFShadowMap;
    cam.position.set(0, 2.02, 8);
    cam.lookAt(0, 2, -8);
    function draw(x, mask = 0) {
      cover.position.x = x;
      view.south = mask === 1;
      view.parley = mask === 2;
      light.render(view, scene, cam);
      assert(light.enabled(view), "HDR pass disabled");
      const pixels = new Uint8Array(innerWidth * innerHeight * 4);
      ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
      assert(ctx.getError() === ctx.NO_ERROR, "invalid light pass");
      return pixels;
    }
    const raw = draw(-3.4, 1);
    const disabled = draw(3.4, 2);
    assert(
      raw.every((v, i) => v === disabled[i]),
      "a hidden shutter changed a solid surface"
    );
    const left = draw(-3.4),
      still = draw(-3.4),
      right = draw(3.4);
    assert(
      left.every((v, i) => v === still[i]),
      "fixed-camera rays shimmer"
    );
    let darker = 0,
      brighter = 0,
      lit = 0,
      peak = 0;
    for (let i = 0; i < raw.length; i += 4) {
      const diff = left[i] - right[i];
      if (diff < -2) darker++;
      if (diff > 2) brighter++;
      if (left[i] > raw[i] + 3) lit++;
      peak = Math.max(peak, Math.abs(diff));
    }
    const area = innerWidth * innerHeight;
    stats.push({ lens: cam.type, peak, darker, brighter, lit, area });
    assert(
      Math.min(darker, brighter) > area * 0.012 && peak > 6 && lit > area * 0.37,
      "aerial shadow did not move " + JSON.stringify(stats.at(-1))
    );
  }
  light.release(view);
  sun.shadow.dispose();
  for (const o of [wall, cover]) {
    o.geometry.dispose();
    o.material.dispose();
  }
  assert(!gl.info.memory.geometries && !gl.info.memory.textures, "leaked light buffers");
  const canvas = gl.domElement;
  gl.dispose();
  canvas.remove();
  return stats;
}

// A deliberately interrupted pass must leave the real camera able to draw.
// Probe pixel differences on the actual river, not just material flags.
async function mirrors() {
  const { view, terrain, scene, gl } = window.rangeRig;
  view.rangeGround = terrain;
  const u = terrain.userData.highlands;
  const { reflect, uniforms } = u.water;
  const ctx = gl.getContext();
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const stats = [];
  const pixels = () => {
    const data = new Uint8Array(innerWidth * innerHeight * 4);
    ctx.readPixels(0, 0, innerWidth, innerHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, data);
    check(ctx.getError() === ctx.NO_ERROR, "invalid colour buffer");
    return data;
  };
  const still = JSON.stringify(view.game.s);
  const refresh = () => reflect(view, view.camera, innerWidth, innerHeight);
  const live = () => {
    const names = [];
    scene.traverseVisible((o) => names.push(o.id));
    return names.join("/");
  };
  window.expose([0, 51, 0, 4, 0.76]);
  refresh();
  check(!uniforms.wet.value && !uniforms.waterImage.value, "inland target allocated");
  for (const side of [1, -1]) {
    const b = FrostReach.bridges[side === 1 ? 5 : 0];
    window.expose([b.x, b.z - 3.1, side === 1 ? Math.PI : null, 2.16, side === 1 ? 0.752 : 0.25]);
    const camera = view.camera;
    const ray = camera.matrixWorld.clone(),
      projection = camera.projectionMatrix.clone();
    const before = pixels(),
      visibility = live();
    const shadows = gl.shadowMap;
    shadows.needsUpdate = true;
    const original = gl.render;
    const signal = new Error("deliberate interruption");
    let caught;
    try {
      gl.render = () => {
        throw signal;
      };
      refresh();
    } catch (err) {
      caught = err;
    } finally {
      gl.render = original;
    }
    check(caught === signal && !uniforms.wet.value, "interrupted pass");
    check(
      shadows.autoUpdate && shadows.needsUpdate && !gl.getRenderTarget(),
      "mirror changed render state"
    );
    check(live() === visibility, "mirrored grass did not return");
    refresh();
    check(uniforms.wet.value === 1 && uniforms.waterImage.value, "missing reflected riverbank");
    check(uniforms.waterProjection.value.elements.every(Number.isFinite), "invalid reflection matrix");
    check(
      ray.equals(camera.matrixWorld) && projection.equals(camera.projectionMatrix),
      "world camera moved"
    );
    const texture = uniforms.waterImage.value;
    gl.render(scene, camera);
    const after = pixels();
    check(!uniforms.wet.value, "reflection remained armed");
    const delta = after.reduce((n, v, i) => n + Number(i % 4 === 2 && Math.abs(v - before[i]) > 5), 0);
    check(delta > innerWidth * innerHeight * 0.005, "reflection pixels missing " + delta);
    const memory = gl.info.memory.textures;
    refresh();
    gl.render(scene, camera);
    const repeat = pixels();
    check(
      repeat.every((c, i) => Math.abs(c - after[i]) <= 1),
      "same-frame reflection drift"
    );
    check(
      gl.info.memory.textures === memory && uniforms.waterImage.value === texture,
      "second river allocated"
    );
    view.quality = "fast";
    refresh();
    check(!uniforms.wet.value, "reflection in fast mode");
    gl.render(scene, camera);
    const fast = pixels();
    check(
      fast.every((c, i) => Math.abs(c - before[i]) <= 1),
      "frozen image in fast mode"
    );
    view.quality = "fine";
    stats.push({ lens: camera.type, delta, memory });
  }
  window.expose([39.32, 24, Math.PI, 1.62, 0.018]);
  Art.lighting.render(view, scene, view.camera);
  check(Art.lighting.enabled(view), "air and river incompatible");
  Art.lighting.release(view);
  // Three owns the framebuffer attachments. Their disposal event belongs to
  // the render target, so inspect the actual GPU texture count here.
  const allocated = gl.info.memory.textures;
  u.water.dispose();
  check(gl.info.memory.textures === allocated - 1 && !uniforms.waterImage.value, "retained reflection");
  u.water.dispose();
  check(gl.info.memory.textures === allocated - 1, "double disposal");
  check(JSON.stringify(view.game.s) === still, "water changed the save");
  return stats;
}

async function verify({ context, open, root, check, shot }) {
  const p = await open(context, "empty");
  for (const file of [
    "vendor/three-180.min",
    "js/frost/daylight",
    "js/frost/art",
    "js/frost/antialias",
    "js/frost/lighting",
    "js/frost/reach",
    "js/frost/fjord",
    "js/frost/river",
    "js/frost/elevation",
  "js/frost/weather",
  "js/frost/hills",
  "js/frost/front-art",
  "js/frost/highlands",
  ]) {
    await p.addScriptTag({ path: root + "/" + file + ".js" });
  }
  console.log("Moving shutter", await p.evaluate(shafts));
  check();
  if (process.argv.includes("--light")) return;
  await p.evaluate(prepare, false);
  console.log("River", await p.evaluate(mirrors));
  if (process.argv.includes("--render")) await shot(p, "water");
  console.log("Retained", await p.evaluate(() => window.strike()));
  check();
}
desktop("atmosphere", verify, { source: true, width: 640, height: 360, timeout: 150000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
