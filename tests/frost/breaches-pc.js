"use strict";
// Controlled visual regression for the battlements. A private WebGL
// scene alternates between the real retained survey depth pass and an
// ordinary redraw. The only changes are to the detached battle snapshot.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { stronghold } = require("./curtain-pc"), { run } = require("./homecoming"), { sign } = require("./breadline-run");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
async function prepare(s) {
  await Art.ready();
  Art.configure(true);
  const T = THREE, B = FrostBorough, H = Art.breaches, D = FrostSallyGround, K = FrostSallySkirmish;
  const a = B.index(8, 7);
  const canvas = document.getElementById("world");
  document.body.replaceChildren(canvas);
  canvas.style.cssText = "display:block;width:100vw;height:100vh";
  const gl = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true, antialias: true });
  gl.setSize(innerWidth, innerHeight);
  gl.info.autoReset = false;
  const scene = new T.Scene(), sun = new T.DirectionalLight(0xffe3b5, 2.34);
  sun.position.set(-8, 7, 5);
  scene.add(sun, new T.HemisphereLight(0xffeacb, 0x8f8498, 1.831));
  scene.background = new T.Color(0x242f40);
  const g = new Frost.World(s);
  const before = JSON.stringify(g.s);
  const r = FrostSally.create(g, 1);
  const q = {
    life: new T.Group(), serial: 0,
    docks: Art.parcels.assemble(r.tiles, 0),
    view: { gl, scene, w: innerWidth, h: innerHeight, quality: "fast", software: true, feedback: 1, mood: 0, t: 3 },
    pose: { x: -3.76, z: B.point(a).z - 0.38, h: 10.67, pitch: 0.717, a: -0.426 },
    root: document.body, camera: new T.OrthographicCamera(), clean: true,
    cache: Art.survey.scenery(),
  };
  q.net = q.docks.userData.network;
  q.view.south = q;
  scene.add(q.life, q.docks);
  Art.survey.position(q);
  const gate = r.by.get(a), wall = r.by.get(a - 1);
  const origin = { ...q.pose }, mill = r.sites.find((site) => site.k === 4);
  const district = { x: -2.15, z: B.point(B.index(8, 5)).z, h: 18.41, pitch: 0.951, a: 0.375 };
  // The renderer uploads off-screen blocks lazily. Warm up both camera
  // frusta before measuring allocations made by battle objects.
  Object.assign(q.pose, district);
  Art.survey.position(q);
  q.cache.draw(q);
  Object.assign(q.pose, origin);
  Art.survey.position(q);
  function fell(site) {
    K.event(r, site, "dent", site.hp, "shell");
    site.hp = site.down = 0;
    site.fallen = r.time;
    K.event(r, site, "fall", 0, "shell");
    D.connect(r);
  }
  function winterEdge() {
    // Follow two unobstructed I13–K13 seams at this oblique angle.
    // A buried face under MSAA makes a regularly dotted, one-pixel
    // gouge. Compare neighbouring snow to allow natural mottling.
    const ctx = gl.getContext(), w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight;
    const data = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, data);
    let total = 0, nearby = 0, count = 0;
    for (const col of [8, 9]) {
      const { x, z } = B.point(B.index(col, 12));
      const project = (offset) => Art.survey.project(q, x + B.cell * 0.5, z + offset, Art.parcels.worldY);
      const a = project(-1.4), b = project(1.2);
      for (let row = Math.ceil(a.y); row < b.y; row++) {
        const i = Math.floor(a.x + (row + 0.5 - a.y) * (b.x - a.x) / (b.y - a.y));
        const green = (j) => data[4 * ((h - row - 1) * w + j) + 1];
        const depth = (j) => (green(j - 1) + green(j + 1)) * 0.5 - green(j);
        const score = (j) => Math.max(0, depth(j - 1), depth(j), depth(j + 1));
        total += score(i);
        nearby += (score(i - 6) + score(i + 6)) * 0.5;
        count++;
      }
    }
    return { edge: total / count, nearby: nearby / count };
  }
  window.quayFrame = (action) => {
    let dt = 0;
    switch (action) {
      case "closed": q.sally = { r }; break;
      case "open": K.turn(r, gate); break;
      case "lower":
        FrostSally.start(g, r);
        K.turn(r, gate);
        dt = 0.256;
        break;
      case "damaged":
        dt = 0.392;
        wall.hp = 10;
        K.event(r, wall, "dent", 28, "shell");
        break;
      case "fall": fell(wall); dt = 0.264; break;
      case "dust": dt = 0.169; break;
      case "passage": dt = 1.953; break;
      case "gate": fell(gate); dt = 0.32; break;
      case "rubble": dt = 2.6; break;
      case "district":
        Object.assign(q.pose, district);
        Art.survey.position(q);
        break;
      case "farm":
        fell(mill);
        fell(r.by.get(B.index(9, 5)));
        fell(r.by.get(B.index(7, 8)));
        dt = 0.305;
        break;
      case "stubble": dt = 2.59; break;
      case "restored":
        Object.assign(q.pose, origin);
        H.drop(q);
        q.sally = null;
        break;
      case "summer":
      case "harvest":
      case "winter": {
        const season = ["spring", "summer", "harvest", "winter"].indexOf(action);
        Object.assign(q.pose, { x: -0.25, z: B.point(B.index(8, 6)).z, h: 45.1, pitch: 0.853, a: -0.109 });
        Art.parcels.assemble(r.tiles, season, q.docks);
        q.serial++;
        q.net = q.docks.userData.network;
        Art.survey.position(q);
        break;
      }
      case "winter-fight":
        q.sally = { r };
        break;
      case "winter-peace":
        H.drop(q);
        q.sally = null;
        break;
    }
    r.time += dt;
    for (const site of r.sites) if (site.hp <= 0) site.down += dt;
    if (q.sally) H.step(q, r, dt);
    Art.watchfire.step(q.view, q);
    gl.info.reset();
    if (action === "gate") gl.render(scene, q.camera);
    else q.cache.draw(q);
    const mesh = q.life.getObjectByName("九齿落闸");
    const { calls, triangles } = gl.info.render;
    return { action, edge: action.startsWith("winter") ? winterEdge() : null,
      geometries: gl.info.memory.geometries, calls, triangles, grate: mesh?.count ?? -1, mill: q.docks.userData.mills.get(mill.at).visible,
      unchanged: before === JSON.stringify(g.s), cache: q.cache.key, error: gl.getContext().getError() };
  };
}
async function test({ context, open, shot, check }) {
  const s = stronghold(), g = run(1, s);
  sign(g, { watch: 6, joint: 1 });
  for (let i = 0; i < 4; i++) C.advance(s, F.route(s), C.pace);
  // Mount only the survey and its target. All scene code, materials,
  // tuning and local assets come from the game's source manifest.
  await context.route("**/play.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  const p = await open();
  await p.evaluate(prepare, s);
  const log = {};
  for (const action of ["city", "closed", "open", "lower", "damaged", "fall", "dust", "passage", "gate",
    "rubble", "district", "farm", "stubble", "restored", "summer", "harvest", "winter", "winter-fight", "winter-peace"]) {
    const result = await p.evaluate((name) => window.quayFrame(name), action);
    log[action] = result;
    check();
    assert.equal(result.error, 0);
    assert(result.unchanged);
    if (action !== "city") await shot(p, action);
  }
  assert.equal(log.closed.grate, 2);
  assert.equal(log.open.grate, 0);
  assert.equal(log.passage.grate, 3);
  assert.equal(log.rubble.grate, 0);
  assert.notEqual(log.damaged.cache, log.fall.cache);
  assert.equal(log.dust.cache, log.fall.cache);
  assert(log.dust.calls <= 28);
  assert(log.district.mill && !log.farm.mill && !log.stubble.mill && log.restored.mill);
  assert.equal(log.city.geometries, log.restored.geometries);
  assert.equal(log.city.triangles, log.restored.triangles);
  assert.equal(log.winter.geometries, log["winter-peace"].geometries);
  assert.equal(log.winter.triangles, log["winter-peace"].triangles);
  assert(log["winter-fight"].triangles < log.winter.triangles);
  for (const id of ["winter", "winter-fight", "winter-peace"]) {
    const { edge, nearby } = log[id].edge;
    console.log(id, "snow contrast", edge.toFixed(2), "nearby", nearby.toFixed(2));
    assert(edge < Math.max(9, 2 * nearby), "visible foundation through snow at " + id);
  }
  console.table(Object.values(log).map(({ action, geometries, calls, triangles, grate }) =>
    ({ action, geometries, calls, triangles, grate })));
}
desktop("breaches", test, { source: true, width: 1280, height: 800 }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
