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
    const road = field.children.find((m) => m.renderOrder === 2);
    const texture = () => {
      const shader = { uniforms: {}, fragmentShader: T.ShaderLib.lambert.fragmentShader };
      road.material.onBeforeCompile(shader);
      check(shader.fragmentShader.includes("dFdx(stoneHeight)"), "missing view-dependent edge relief");
      check(shader.fragmentShader.includes("texture2D(stonePlate"), "missing world-scale flagstones");
      return shader.uniforms.stonePlate.value;
    };
    const plate = texture();
    check(
      plate === texture() && plate.image.width === 1024 && plate.image.height === 1024,
      "court recompiles a second texture",
    );
    let released = 0;
    plate.addEventListener("dispose", () => released++);
    const data = plate.image.getContext("2d").getImageData(0, 0, 1024, 1024).data;
    let seam = 0,
      paint = 0,
      faces = 0;
    const batches = new Set();
    for (let row = 0; row < 1024; row += 2)
      for (let col = 0; col < 1024; col += 2) {
        const d = (col - 512) ** 2 + (row - 512) ** 2;
        if (d < 150 ** 2 || d > 439 ** 2) continue;
        const i = 4 * (row * 1024 + col);
        if (data[i] < 95) seam++;
        if (data[i + 2] > 89) paint++;
        if (data[i] > 160) faces++;
        batches.add(data[i + 1]);
      }
    check(
      batches.size > 90 && faces > 82000 && seam > 6800 && paint > 550,
      "featureless court floor " + [zone, faces, seam, paint],
    );
    check(
      seam > [19500, 13000, 5500][zone] && seam < [30100, 19000, 11900][zone],
      "joint density " + [zone, seam],
    );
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
    let checkWeather;
    if (zone === 0) {
      const fires = field.userData.firepots;
      check(fires.length === 7 && new Set(fires.map((p) => p.k)).size === 7, "seven different watch fires");
      const cage = Art.braziers(0, fires, false);
      for (const [i, p] of fires.entries()) {
        const place = new T.Matrix4();
        cage.getMatrixAt(i, place);
        const foot = new T.Vector3(0, -1.014, 0).applyMatrix4(place);
        const cap = new T.Vector3(0.788, 1.014, 0).applyMatrix4(place);
        check(Math.abs(foot.y - (p.y - 0.233 * p.k)) < 1e-5, "flame slipped through basket");
        check(Math.abs(cap.x - (p.x + 0.788 * p.k)) < 1e-5, "basket width");
        check(Math.hypot(p.x, p.z) - p.k * 0.788 > 10.7, "brazier covers a walking tile");
      }
      check(meshes <= 6 && triangles < 131000, "undergrowth over budget");
      const kit = field.children.find((m) => m.material?.map === Art.maps[0]);
      check(kit.material !== Art.tile(4).material, "weather on shared masonry");
      const shader = { ...T.ShaderLib.standard };
      kit.material.onBeforeCompile(shader);
      check(
        shader.fragmentShader.includes("dFdx(height)") && shader.vertexShader.includes("grainFace"),
        "missing wet stone",
      );
      let washed = 0;
      kit.material.addEventListener("dispose", () => washed++);
      // Releasing the render instance must not release the underlying
      // shared atlas or bleed rain onto the memorials in the other halls.
      Art.release(cage);
      const common = Art.maps[0];
      let atlas = 0;
      const observer = () => atlas++;
      common.addEventListener("dispose", observer);
      checkWeather = () => {
        common.removeEventListener("dispose", observer);
        check(
          kit.material.map === common && atlas === 0 && washed === 1,
          "leaked stone material or early atlas release",
        );
      };
      const background = Art.fjord(Art.woodline.overcast);
      const veil = Art.woodline.mist(background, 21);
      background.add(veil);
      const { uniforms } = veil.material;
      check(uniforms.grain === background.userData.air.grain, "duplicate cloud texture");
      let disposed = 0;
      uniforms.grain.value.addEventListener("dispose", () => disposed++);
      background.userData.advance(8.461, 2);
      check(uniforms.clock.value === 8.461, "sky and trees disagree about the wind");
      const p = veil.geometry.attributes.position;
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3();
      const idx = veil.geometry.index;
      check(!veil.material.depthWrite && veil.material.transparent, "opaque fog");
      for (let i = 0; i < idx.count; i += 3) {
        a.fromBufferAttribute(p, idx.getX(i));
        b.fromBufferAttribute(p, idx.getX(i + 1));
        c.fromBufferAttribute(p, idx.getX(i + 2));
        check(b.sub(a).cross(c.sub(a)).dot(a) < 0, "mist turned away from players");
        check(Math.hypot(a.x, a.z) > 22, "mist crossed into the foreground");
      }
      Art.release(background);
      check(disposed === 1, "mist leaked or disposed the sky twice");
    }
    const points = checkView(v);
    g.practice = { mode: 0 };
    check(!V.arena(g) && v.surfaceKey === zone, "practice uses normal lens and a separate surface");
    const gain = (V.court.standing * 16.7) / (V.original.standing * 15.47);
    check(gain > 1.14 && gain < 1.22, "projection gain");
    results.push({ zone, vertices, triangles, meshes, points, gain, seam, paint });
    Art.release(field);
    checkWeather?.();
    check(released === 1, "court texture outlives the terrain");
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
