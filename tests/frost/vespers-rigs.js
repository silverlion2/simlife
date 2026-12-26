"use strict";
// The field camera has a low roof line. A light and a cursor on the floor
// must land at the same pixel on both render paths, even during recoil.
const desktop = require("./pc-fixture");
const P = require("./lightkeeper");
async function inspect(save) {
  const T = THREE;
  const results = [];
  const check = (ok, why) => {
    if (!ok) throw new Error(why);
  };
  const almost = (a, b) => check(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);
  const V = Art.vespers;
  await Art.ready();
  Art.configure(true);
  almost(V.original.rise, 19);
  almost(V.original.run, 23);
  const make = () =>
    new Frost.World(
      Frost.load(JSON.stringify(save), save.time),
      () => {},
      () => 0.177,
    );
  const makeView = (game) => {
    const scene = new T.Scene();
    scene.fog = new T.Fog(0x333333, 34, 55);
    scene.background = new T.Color(0x333333);
    const sun = new T.DirectionalLight(),
      rim = new T.DirectionalLight(),
      sky = new T.HemisphereLight();
    scene.add(sun, rim, sky);
    for (const z of [-5, 5]) {
      const torch = new T.PointLight();
      torch.position.set(-7, 2, z);
      scene.add(torch);
    }
    return Object.assign(Object.create(FrostView.prototype), {
      game,
      w: 1440,
      h: 900,
      scene,
      sun,
      rim,
      sky,
      camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 105),
      focus: { x: 0, z: 0 },
      cast: new T.Raycaster(),
      floor: new T.Plane(new T.Vector3(0, 1, 0), 0),
    });
  };
  const checkView = (v) => {
    const g = v.game,
      cam = v.camera;
    const a = V.view(g);
    let points = 0;
    for (const [w, h] of [
      [960, 600],
      [1366, 768],
      [1440, 900],
      [2560, 1080],
      [1280, 1024],
    ]) {
      v.w = w;
      v.h = h;
      for (const zoom of [0.7, 1, 1.38, 1.77, 2.02]) {
        g.s.zoom = zoom;
        v.focus = { x: -3, z: 2 };
        v.impulse = { age: 0.01, duration: 0.15, amount: 0.117, angle: 1.312 };
        v.cameraStep(0.056);
        const px = h / (cam.top - cam.bottom);
        const [sx, sy] = v.project(g.h);
        const [tx, ty] = v.project(g.h, 1.88);
        almost(sx, tx);
        almost((sy - ty) / (px * 1.88), a.standing);
        const wide = cam.clone();
        wide.position.x = 0;
        wide.position.z = a.run;
        wide.left = -29;
        wide.right = 29;
        wide.bottom = -23;
        wide.top = 23;
        wide.updateProjectionMatrix();
        wide.updateMatrixWorld();
        const dy = -cam.matrixWorld.elements[6];
        almost(dy, a.floor);
        const { x, z } = v.origin;
        for (const q of [g.h, ...g.enemies, { x: 4.31, z: 0 }, { x: -7.9, z: -1.28 }, { x: 0, z: 8.18 }]) {
          const [u, r] = v.project(q);
          const hit = v.point(u, r);
          almost(q.x, hit.x);
          almost(q.z, hit.z);
          // The cached plate is sampled about the same central target.
          const b = new T.Vector3(q.x, 0, q.z).project(wide);
          almost(u, w * 0.5 + px * (29 * b.x - x));
          almost(r, h * 0.5 - px * (23 * b.y + dy * z));
          points++;
        }
      }
    }
    return points;
  };
  const town = makeView(make());
  check(town.game.town && !V.arena(town.game) && town.surfaceKey === -1, "home surface");
  check(
    V.view(town.game) === V.quay && V.view(town.game, true) === V.original,
    "town and construction lenses",
  );
  const gain = (V.quay.standing * 14.1) / (V.original.standing * V.townHeight);
  check(gain > 1.14 && gain < 1.19, "a standing adult stays legible on the plaza");
  const points = checkView(town);
  results.push({ zone: "town", gain, points });
  for (const zone of [0, 1, 2]) {
    const g = make();
    check(g.enter(zone, 1, -1, true), "can't enter hall " + zone);
    const v = makeView(g);
    check(V.arena(g) && v.surfaceKey === "apse/" + zone && V.view(g) === V.court, "field camera");
    const saved = JSON.stringify(g.s);
    V.ignite(v);
    const colors = V.vaults[zone];
    check(v.scene.fog.color.getHex() === colors.fog, "fog");
    check(v.sky.groundColor.getHex() === colors.soil, "bounce light");
    for (const bulb of v.scene.children.filter((o) => o.isPointLight))
      check(bulb.color.getHex() === (bulb.position.z < 0 ? colors.fire : colors.spark), "torch");
    const field = Art.terrain(zone);
    check(JSON.stringify(g.s) === saved, "arena render changed progress");
    let vertices = 0,
      meshes = 0,
      triangles = 0;
    field.updateMatrixWorld();
    field.traverseVisible((o) => {
      if (!o.isMesh) return;
      meshes++;
      const geo = o.geometry,
        p = geo.attributes.position;
      vertices += p.count;
      triangles += (geo.index?.count || p.count) / 3;
      check(o.matrixWorld.elements.every(Number.isFinite), "invalid transform");
      for (const a of Object.values(geo.attributes)) {
        check(a.count === p.count, "attribute count");
        for (const n of a.array) if (!Number.isFinite(n)) throw Error("invalid arena attribute " + zone);
      }
      geo.computeBoundingBox();
      check(geo.boundingBox.max.y < 110 && geo.boundingBox.min.y > -110, "excessive stonework");
    });
    check(
      meshes > 0 && meshes <= 10 && triangles > 0 && triangles < 145000,
      `scene complexity ${meshes} meshes ${triangles} triangles`,
    );
    const points = checkView(v);
    g.practice = { mode: 0 };
    check(!V.arena(g) && v.surfaceKey === zone, "practice uses normal lens and a separate surface");
    const gain = (V.court.standing * 16.7) / (V.original.standing * 15.47);
    check(gain > 1.14 && gain < 1.22, "projection gain");
    results.push({ zone, vertices, triangles, meshes, points, gain });
    Art.release(field);
  }
  return results;
}
desktop(
  "vespers",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const p = await open();
    console.table(await p.evaluate(inspect, P.route().g.s));
    check();
    console.log("PASS field detail and lens alignment");
  },
  { rig: true, timeout: 145000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
