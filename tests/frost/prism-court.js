"use strict";
// Art bench for the three floors. --render adds live WebGL pictures of
// the same geometry, camera projections and material paths as the game.
const desktop = require("./pc-fixture"),
  P = require("./looking-glass");
const args = process.argv;
const render = args.includes("--render"),
  every = args.includes("--full"),
  ideal = args.includes("--gpu");
async function setup({ source, render, ideal, edges }) {
  const T = THREE,
    ar = Art.mirrorCourt;
  const check = (v, m) => {
    if (!v) throw Error(m);
  };
  document.querySelector("#game").hidden = true;
  document.querySelector("#loading").hidden = true;
  await Art.ready();
  Art.configure(!ideal);
  Art.detail = "fine";
  let gl;
  if (render) {
    gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    gl.setSize(innerWidth, innerHeight);
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = ideal ? T.PCFShadowMap : T.BasicShadowMap;
    document.body.appendChild(gl.domElement);
  }
  const s = Frost.load(JSON.stringify(source), source.time);
  let view;
  const close = () => {
    if (!view) return;
    if (render) Art.lighting.release(view);
    Art.release(view.scene);
    view.sun.shadow.dispose();
  };
  window.glassFloor = (rank) => {
    close();
    const g = new Frost.World(
      Frost.load(JSON.stringify(s), s.time),
      () => {},
      () => 0.281,
    );
    check(g.enterPrism(rank), "unlock");
    const state = JSON.stringify(g.s);
    const p = g.prism;
    const scene = new T.Scene();
    scene.fog = new T.Fog(0x121626, 34, 55);
    scene.background = new T.Color(0x121626);
    const sky = new T.HemisphereLight(0xa4c5ff, 0x795f5b, 1.29);
    const rim = new T.DirectionalLight(0x83bcff, 1.46);
    const sun = new T.DirectionalLight(0xbfd6ff, 1.93);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.027;
    sun.shadow.bias = -0.00028;
    sun.shadow.mapSize.set(2048, 2048);
    const terrain = ar.scene(g);
    const other = ar.backdrop(g);
    const helper = new T.Group();
    scene.add(sky, rim, sun, sun.target, terrain, other, helper);
    view = {
      gl,
      game: g,
      scene,
      sky,
      rim,
      sun,
      landscape: terrain,
      court: terrain,
      t: 1.69,
      feedback: 1,
      quality: "fine",
      software: !ideal,
      backdrop: other,
      paving: terrain.userData.paving,
    };
    ar.light(view, (x, y, z, c, n, d) => {
      const l = new T.PointLight(c, n, d, 1.65);
      l.position.set(x, y, z);
      scene.add(l);
      return l;
    });
    ar.advance(view, 1.69);
    const total = { rank, triangles: 0, meshes: 0, floor: 0, bounds: [100, -100], nearest: 1e9, cost: 0 };
    let owned = 0,
      disposed = 0;
    scene.updateMatrixWorld(true);
    const point = new T.Vector3();
    terrain.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry;
      owned++;
      geo.addEventListener("dispose", () => disposed++);
      const b = geo.attributes.position;
      total.meshes++;
      total.triangles += (geo.index?.count || b.count) / 3;
      if (o.name.startsWith("Obsidian")) {
        total.floor++;
        const c = o.material.map.image;
        const bytes = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        const counts = [0, 0, 0];
        for (let i = 0; i < bytes.length; i += 124)
          for (let j = 0; j < 3; j++) if (bytes[i + j] > 77) counts[j]++;
        for (const n of counts) check(n > 38, "missing inlay channel");
        let hash = 0;
        for (let i = 0; i < bytes.length; i += 788)
          hash = (Math.imul(hash, 31) + bytes[i] + bytes[i + 1] * 3 + bytes[i + 2] * 5) >>> 0;
        total.mosaic = hash;
      }
      for (const part of Object.values(geo.attributes))
        check(part.array.every(Number.isFinite), "nonfinite mesh " + o.name);
      for (let i = 0; i < b.count; i++) {
        point.fromBufferAttribute(b, i).applyMatrix4(o.matrixWorld);
        total.bounds[0] = Math.min(total.bounds[0], point.y);
        total.bounds[1] = Math.max(total.bounds[1], point.y);
        if (point.y > 0.105) total.nearest = Math.min(total.nearest, Math.hypot(point.x, point.z));
      }
    });
    check(total.floor === 1, "one plate");
    check(total.nearest > 10.166, "ornament in the fight " + total.nearest);
    check(total.triangles > 21871 && total.triangles < 425000, "masonry " + total.triangles);
    check(terrain.userData.fresco.track.value.length() === 0, "already earned");
    p.age = 10;
    for (const a of p.stations) {
      a.used = true;
      a.time = p.age - 1;
      ar.advance(view, 1.76);
      check(terrain.userData.fresco.track.value.getComponent(a.index) === 1, "not lit");
      a.used = false;
    }
    view.feedback = 0;
    ar.advance(view, 2.19);
    check(terrain.userData.fresco.clock.value === 0, "reduce motion");
    check(terrain.userData.fresco.track.value.length() === 0, "stale flags");
    view.feedback = 1;
    ar.advance(view, 2.32);
    check(JSON.stringify(g.s) === state, "render changed profile");
    view.audit = () => check(disposed === owned, ["retained", disposed, owned]);
    window.sunroom = view;
    return total;
  };
  window.gallery = (lens, lit) => {
    const ratio = innerWidth / innerHeight,
      h = lens === 0 ? 9.84 : 5.8;
    const cam = lens
      ? new T.PerspectiveCamera(lens === 3 ? 38 : 49.5, ratio, 0.093, 184)
      : new T.OrthographicCamera(-h * ratio, h * ratio, h, -h, 0.05, 105);
    const { scene, game: g } = view;
    view.backdrop.visible = !!lens;
    if (lens) {
      scene.fog.near = 13;
      scene.fog.far = 62;
      if (lens === 1) {
        cam.position.set(0, 3.19, 8.04);
        cam.lookAt(0, 1.794, -1.234);
      }
      if (lens === 2) {
        cam.position.set(-8.4, 6.113, -0.471);
        cam.lookAt(1.01, 2.163, -9.619);
      }
      if (lens === 3) {
        cam.position.set(0.33, 2.239, -3.831);
        cam.lookAt(0.06, 3.697, -13.411);
      }
      if (lens === 4) {
        cam.position.set(-0.792, 2.053, 0.433);
        cam.lookAt(-1.724, 0.384, 6.1);
      }
    } else {
      scene.fog.near = 34;
      scene.fog.far = 55;
      cam.position.set(0, 19, 21.23);
      cam.lookAt(0, 0.77, -1.77);
    }
    cam.updateMatrixWorld();
    view.camera = cam;
    g.prism.stations.forEach((a) => (a.used = !!lit));
    ar.advance(view, 3.274);
    if (edges) {
      if (!view.real) {
        view.real = Art.facetTrace.create(false);
        view.back = Art.facetTrace.create(true);
        scene.add(view.real.mesh, view.back.mesh);
      }
      const one = { x: -2.31, z: -1.46 },
        two = { x: 2.32, z: 2.33 };
      const b = FrostFacets.line(two, -0.687, 4.32, 0.37);
      const area = [
        FrostFacets.fan(two, -1.8, 2.7, 0.77),
        b,
        FrostFacets.reverse(FrostFacets.circle(two, 2.58)),
      ][g.rank - 1];
      view.real.show(
        { shape: FrostFacets.fan(one, 0.31, 3.1, 1.28), wind: 0.783, t: 0.694, duration: 0.294 },
        0,
        false,
      );
      view.back.show(
        { shape: area, tell: 0.909, t: 1.033, duration: 0.361, returning: g.rank === 3, lit: -1 },
        0,
        false,
      );
    }
    const before = performance.now();
    Art.lighting.render(view, scene, cam);
    gl.getContext().finish();
    check(!gl.getContext().isContextLost(), "lost context");
    return { l: lens, time: Math.round(performance.now() - before), draws: gl.info.render.calls };
  };
  window.wrap = () => {
    const report = view.audit;
    close();
    report();
    if (gl) gl.dispose();
  };
}
desktop(
  "prism-court",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type())) console.log(m.text().slice(0, 1300));
    });
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.evaluate(setup, { source: P.stage(3, 3), render, ideal, edges: args.includes("--edges") });
    const marks = new Set();
    for (const rank of [1, 2, 3]) {
      const r = await p.evaluate((n) => window.glassFloor(n), rank);
      if (marks.has(r.mosaic)) throw Error("mosaic not specific to hall");
      marks.add(r.mosaic);
      console.log(r);
      if (render)
        for (const lens of every ? [0, 1, 2, 3, 4] : [0, 1, 3]) {
          console.log(await p.evaluate((n) => window.gallery(n, n === 3), lens));
          await shot(
            p,
            (args.includes("--edges") ? "edge-" : ideal ? "hardware-" : "floor-") + rank + "-" + lens,
          );
        }
    }
    await p.evaluate(() => window.wrap());
    check();
    console.log("PASS three courts, floor masks, limits and light recovery");
  },
  { rig: !render, timeout: 185000 },
).catch((err) => {
  console.error(err.stack);
  process.exitCode = 1;
});
