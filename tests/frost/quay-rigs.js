"use strict";
// Geometry checks run without creating a WebGL device. The same code paths
// build the real pier and the district that will carry the character.
const desktop = require("./pc-fixture");
async function piers() {
  await Art.ready();
  const T = THREE;
  function check(ok, why) {
    if (!ok) throw Error(why);
  }
  const p = new T.Vector3();
  function inspect(group, label, clear = false) {
    let meshes = 0,
      triangles = 0,
      objects = 0,
      signature = 0,
      props = 0,
      roof = -Infinity;
    const resource = new Set();
    const release = (object) => {
      if (resource.has(object)) return;
      resource.add(object);
      object.addEventListener("dispose", () => resource.delete(object));
    };
    group.updateWorldMatrix(true, true);
    group.traverse((o) => {
      if (!o.geometry || o.isSprite) return;
      objects++;
      const g = o.geometry,
        a = g.attributes.position;
      if (o.isMesh) {
        meshes++;
        triangles += (g.index ? g.index.count : a.count) / 3;
      }
      check(o.matrixWorld.elements.every(Number.isFinite), label + " transform");
      check(
        Object.values(g.attributes).every((v) => v.array.every(Number.isFinite)),
        label + " non-finite vertex",
      );
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
        signature += Math.floor(p.x * 491 + p.y * 354.09 + p.z * 313);
        if (clear && p.y > 0.043) {
          check(Math.hypot(p.x, p.z) > 0.774, "stage intrudes into the boot circle");
          props++;
        }
        roof = Math.max(roof, p.y);
      }
      release(g);
      if (o.material.isShaderMaterial || o.material.defines?.PIER_METAL != null) release(o.material);
    });
    Art.release(group);
    check(resource.size === 0, label + " stale resources " + resource.size);
    return { label, meshes, objects, triangles, signature, roof, props };
  }
  // The portrait uses an additional fill lamp. Neither type of studio
  // may drift in temperature or strength after repeated comparisons.
  for (const portrait of [true, false]) {
    const studio = new T.Scene();
    const rim = new T.DirectionalLight(0xaf5c24, 2.15);
    rim.position.set(4, 6, -4);
    studio.add(new T.DirectionalLight(0xffedca, 2.36), rim, new T.HemisphereLight(0xffffff, 0x746062, 1.52));
    if (portrait) Art.likeness.light(studio);
    const light = Art.dais.lights(studio);
    const status = () =>
      JSON.stringify(studio.children.map((l) => [l.position, l.color, l.intensity, l.groundColor]));
    const origin = status();
    for (let n = 0; n < 30; n++) {
      light(1);
      const fire = status();
      light(2);
      check(fire !== origin && fire !== status() && status() !== origin, "indistinguishable lighting");
      light(0);
      check(status() === origin, "changed the dye reference");
    }
  }
  // Exercise the actual exporter, including interruption and reuse, against
  // a small deterministic framebuffer. The desktop run uses the GPU.
  const target = document.createElement("canvas");
  const stand = { visible: true };
  const photoScene = new T.Scene();
  const key = new T.DirectionalLight();
  const contact = Art.shadow(0.7);
  const hiddenContact = Art.shadow(0.2);
  hiddenContact.visible = false;
  photoScene.add(key, contact, hiddenContact);
  const device = {
    shadowMap: { enabled: false, type: T.BasicShadowMap },
    domElement: target,
    capabilities: { maxTextureSize: 256 },
    getContext: () => ({ isContextLost: () => false }),
    setSize: (w, h) => {
      target.width = w;
      target.height = h;
    },
    render: () => {
      const ctx = target.getContext("2d");
      ctx.fillStyle = "#852931";
      ctx.fillRect(80, 40, 76, 85);
      if (stand.visible) ctx.fillRect(10, 125, 205, 8);
      if (contact.visible) ctx.fillRect(14, 140, 180, 8);
    },
  };
  device.setSize(128, 80);
  const read = async (light, cut) => {
    const pending = Art.dais.plate(device, photoScene, null, stand, light, cut);
    check(stand.visible && target.width === 128 && target.height === 80, "studio not immediately reusable");
    check(contact.visible && !hiddenContact.visible, "altered contact visibility");
    device.render(); // next scene may already be on screen by the time the PNG is ready
    const image = await createImageBitmap(await pending);
    check(image.width === 256 && image.height === 160, "lost plate aspect");
    const still = document.createElement("canvas");
    still.width = 256;
    still.height = 160;
    const ctx = still.getContext("2d");
    ctx.drawImage(image, 0, 0);
    image.close();
    const pixel = (x, y) => ctx.getImageData(x, y, 1, 1).data;
    check(pixel(93, 46).join() === "133,41,49,255", "changed subject colour");
    check(pixel(15, 127)[3] === (cut ? 0 : 255), "stand on cutout or hole in backing");
    check(pixel(16, 141)[3] === (cut ? 0 : 255), "contact on cutout");
    check(pixel(15, 20)[3] === (cut ? 0 : 255), "backdrop");
    return pixel(50, 96);
  };
  const resetShadow = Art.dais.cast(device, photoScene, "fine");
  check(key.castShadow && key.shadow.mapSize.x === 256 && device.shadowMap.enabled, "soft key light");
  const [warm, frost] = await Promise.all([read(1, false), read(2, false), read(1, true)]);
  check(warm[0] > frost[0] && frost[2] > warm[2], "lights on plate");
  resetShadow();
  check(
    !key.castShadow && !device.shadowMap.enabled && device.shadowMap.type === T.BasicShadowMap,
    "studio leak",
  );
  Art.release(photoScene);
  let lost = false;
  try {
    await Art.dais.plate(
      {
        ...device,
        render: () => {
          throw Error("interrupted");
        },
      },
      null,
      null,
      stand,
      1,
      true,
    );
  } catch (e) {
    lost = e.message === "interrupted";
  }
  check(lost && stand.visible && target.width === 128 && target.height === 80, "interrupted capture restore");

  for (const r of [1.08, 1.248, 2.903, 6.638]) {
    const dial = Art.dais.pedestal(r);
    const box = new T.Box3().setFromObject(dial, true);
    check(Math.abs(box.max.z - r) < 0.0001 && Math.abs(box.min.x + r) < 0.0001, "turntable footprint");
    check(box.max.y <= 0 && box.max.y > -0.006 * r, "foot contact");
    const data = inspect(dial, "Reading room");
    check(data.triangles < 3650 && data.meshes === 2, "dial draw cost " + JSON.stringify(data));
  }
  const board = inspect(Art.landing.stage(), "East Pier", true);
  const second = inspect(Art.landing.stage(), "East Pier", true);
  check(
    board.props > 5000 && board.meshes <= 12 && board.triangles < 72000,
    "stage budget " + JSON.stringify(board),
  );
  check(board.signature === second.signature, "planking changes on reload");
  const body = Art.obelisk.gate();
  const { rotor, spin } = body.userData;
  check(rotor.position.equals(body.position) && rotor.rotation.equals(body.rotation), "uncoupled tide gate");
  const [glass, , snow, needle] = rotor.children;
  for (const t of [0, 1, 2, 105, 8191.8, 8192.2, 7 * 86400]) {
    spin(t);
    check(glass.material.uniforms.phase.value === snow.material.uniforms.phase.value, "unpaired mist");
    check(
      glass.material.uniforms.phase.value === t % 8192 && Number.isFinite(needle.rotation.z),
      "gate phase",
    );
  }
  const frame = inspect(body, "Votive arch");
  const clock = inspect(rotor, "Turning quadrant");
  check(
    frame.roof > 4 && frame.meshes <= 12 && frame.triangles < 33000,
    "arch budget " + JSON.stringify(frame),
  );
  check(clock.meshes <= 11 && clock.triangles < 3500, "rotor budget " + JSON.stringify(clock));
  return [board, frame, clock];
}
async function coast() {
  await Art.ready();
  const T = THREE;
  const point = new T.Vector3();
  const runs = [];
  for (let floor = 0; floor < 3; floor++) {
    const game = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.701,
    );
    const map = FrostCatacomb.make(floor, Math.imul(21691, floor + 1));
    game.zone = floor;
    game.town = false;
    game.delve = { map, freight: FrostCrates.load(map) };
    const landscape = Art.canals.scene(game);
    const scene = new T.Scene();
    scene.fog = new T.Fog(0x212d50, 34, 55);
    scene.add(landscape);
    const view = {
      game,
      scene,
      landscape,
      w: 1280,
      h: 800,
      t: 0,
      focus: {},
      frozen: true,
      lens3: { zoom: 1 },
      gl: { getPixelRatio: () => 1, shadowMap: {} },
      camera: new T.OrthographicCamera(),
    };
    const bed = landscape.getObjectByName("Tidal lanes");
    if (
      !bed?.material.fog ||
      bed.material.uniforms.clock !== landscape.userData.seaTime ||
      !bed.material.fragmentShader.includes(Art.canals.haar)
    )
      throw Error("canal bed missing mist");
    const cargo = (view.freight = Art.freight(view));
    scene.add(cargo);
    const timber = [];
    cargo.traverse((o) => {
      if (o.isMesh && !o.material.transparent) timber.push([o, o.material]);
    });
    const shadows = cargo.children.filter((o) => o.userData.floorContact).map((o) => [o, o.material]);
    const fragment = THREE.ShaderLib.phong;
    FrostPursuit.start(view);
    for (const [mesh, original] of timber) {
      const shader = {
        vertexShader: fragment.vertexShader,
        fragmentShader: fragment.fragmentShader,
        uniforms: {},
      };
      mesh.material.onBeforeCompile(shader);
      if (mesh.material === original || !shader.fragmentShader.includes(Art.canals.haar))
        throw Error("cargo floating against the distant quay");
    }
    if (shadows.some(([mesh, original]) => mesh.material !== original))
      throw Error("fog replaced the shadow under a stack");
    const { sky } = view.chase;
    const shore = sky.children.find((o) => o.geometry?.attributes.face);
    sky.updateWorldMatrix(true, true);
    const pos = shore.geometry.attributes.position;
    let min = Infinity,
      max = 0;
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(shore.matrixWorld);
      min = Math.min(min, Math.hypot(point.x, point.z));
      max = Math.max(max, point.length());
    }
    const buildings = landscape.children[1];

    // Exercise skinny corner parcels as well as broad waterfront ones.
    // A cornice entering the next parcel can hide a missile or an enemy
    // from the shoulder camera, even when that street is clear on this seed.
    const wall = buildings.children.find((o) => o.material?.map === Art.maps[10])?.material;
    if (!wall) throw Error("no ashlar on canal frontage");
    let lots = 0;
    const variation = Art.random(99171 + floor);
    for (const span of [2, 3, 4])
      for (const depth of [2, 3])
        for (const h of [3.052, 4.781, 6.034, 8.721, 10.999])
          for (let pose = 0; pose < 4; pose++) {
            const f = new Art.Form();
            const x = variation() * 100 - 50,
              z = variation() * 100 - 50;
            const w = span * FrostCatacomb.world,
              d = depth * FrostCatacomb.world;
            Art.belfries.house(
              f,
              Art.canals.hues[floor],
              { walls: wall },
              x,
              z,
              w - 0.394,
              d - 0.372,
              h,
              floor,
              variation,
            );
            for (const [material, b] of f.parts) {
              if (
                !b.n.every(Number.isFinite) ||
                (material.map && (b.uv.length * 3 !== b.p.length * 2 || !b.uv.every(Number.isFinite)))
              )
                throw Error("invalid canopy on lot " + [floor, span, depth, h]);
              for (let i = 0; i < b.p.length; i += 3) {
                const u = Math.abs(b.p[i] - x),
                  y = b.p[i + 1],
                  v = Math.abs(b.p[i + 2] - z);
                if (!(u < w / 2 && v < d / 2 && y > -1.85 && y < h + 0.68))
                  throw Error("lot overflow " + [floor, span, depth, h, pose, u, y, v]);
              }
            }
            lots++;
          }
    buildings.updateWorldMatrix(true, true);
    let extent = 0,
      count = 0,
      faces = 0,
      meshes = 0;
    const roofMaterial = new Set();
    buildings.traverse((node) => {
      const a = node.geometry?.attributes.position;
      if (!a || !node.isMesh) return;
      const uv = node.geometry.attributes.uv;
      meshes++;
      faces += (node.geometry.index?.count ?? a.count) / 3;
      for (let i = 0; i < a.count; i++) {
        if (node.material.map && (!uv || !Number.isFinite(uv.getX(i) + uv.getY(i))))
          throw Error("missing roof UV");
        if (node.material.map === Art.maps[0])
          roofMaterial.add(Math.floor(uv.getX(i) * 3) + 3 * (1 - Math.floor(uv.getY(i) * 2)));
        point.fromBufferAttribute(a, i).applyMatrix4(node.matrixWorld);
        extent = Math.max(extent, Math.hypot(point.x, point.z));
        const id = FrostCatacomb.index(point.x, point.z);
        if (id >= 0 && map.tiles[id] && point.y > 0)
          throw Error("building in the walkable district " + [floor, id, point.x, point.y, point.z]);
        count++;
      }
    });
    if (count < 8000 || !(min > extent + 5)) throw Error("coastal intersection " + [count, min, extent]);
    if (faces > [40000, 55000, 32000][floor] || meshes > [5, 4, 3][floor])
      throw Error("district budget " + [floor, faces, meshes]);
    if (floor !== 1 && !roofMaterial.has(3)) throw Error("no slate in district " + floor);
    let eyes = 0;
    for (const q of map.rooms) {
      game.h.x = q.x;
      game.h.z = q.z;
      for (let i = 0; i < 13; i++) {
        FrostChase.orbit(view.chase, 83, 1);
        FrostPursuit.step(view, 1 / 30);
        if (sky.position.lengthSq()) throw Error("coast follows the camera");
        if (view.camera.position.length() + max >= view.camera.far) throw Error("distant islands clipped");
        eyes++;
      }
    }
    const stacks = game.delve.freight;
    if (!stacks.length || timber.length < 2 * stacks.length || shadows.length !== stacks.length)
      throw Error("missing cargo on coast " + floor);
    const q = stacks[0],
      pick = cargo.userData.pick,
      fragments = [];
    const center = new T.Vector3(q.x, 1.1, q.z);
    const eye = center.clone().add(new T.Vector3(0, 0, 2.9));
    const cast = new T.Raycaster(eye, center.sub(eye).normalize());
    cargo.updateMatrixWorld(true);
    if (pick(cast, 4.2, 0, 0) !== q) throw Error("unpickable freight in mist");
    view.pc = { numbers: 2 };
    view.timed = (o, life, tick) => {
      scene.add(o);
      fragments.push({ o, tick });
    };
    q.hp = 0;
    cargo.userData.impact({
      q,
      mark: { x: 0, y: 1.27, z: q.d, n: 54, arm: 2, yaw: Math.PI, face: 0, rank: 4, heavy: true },
      drive: 1.012,
      hp: 0,
    });
    if (pick(cast, 4.2, 0, 0) === q || fragments.length !== 18 || shadows[0][0].parent)
      throw Error("stale or unsplit cargo " + [floor, fragments.length]);
    for (const { tick } of fragments) tick(0.4);
    runs.push({
      floor,
      lots,
      eyes,
      vertices: count,
      faces,
      meshes,
      extent,
      min,
      max,
      far: view.camera.far,
      stacks: stacks.length,
    });
    FrostPursuit.stop(view);
    if (timber.some(([mesh, src]) => mesh.material !== src)) throw Error("cargo kept cutaway material");
    Art.release(scene);
  }
  return runs;
}
// The sightline and shader may change. The danger radius belongs to
// the simulation and has to be legible right up to the landing tick.
function seals() {
  let samples = 0;
  for (const r of [0.831, 1.645, 2.842, 4.75, 8.631]) {
    const p = { r, t: 0.7, max: 0.7 };
    const root = FrostFX.warning(p);
    const wave = root.children[0];
    function outer(node) {
      const pos = node.geometry.attributes.position;
      const color = node.geometry.attributes.color;
      const sectors = new Set();
      let radius = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          z = pos.getZ(i);
        const d = Math.hypot(x, z);
        if (Math.abs(d - r) <= 1e-5 && color.getW(i) > 0.75)
          sectors.add(Math.round((Math.atan2(x, z) * 48) / Math.PI));
        radius = Math.max(d, radius);
      }
      if (sectors.size < 95 || Math.abs(radius - r) > 1e-5)
        throw Error("warning border " + [sectors.size, radius, r]);
      return radius;
    }
    const a = outer(root),
      b = outer(wave);
    let prev = -1;
    for (let i = 0; i <= 120; i++) {
      p.t = (1 - i / 120) * p.max;
      root.userData.animate(i / 73);
      const walking = b * wave.scale.x;
      if (root.scale.x !== 1 || walking < prev || walking > a + 0.0001) throw Error("unreliable landing cue");
      prev = walking;
      samples++;
    }
    if (Math.abs(a - prev) > 1e-5) throw Error("late marker");
    Art.release(root);
  }
  return samples;
}
if (require.main === module)
  desktop(
    "quays",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (route) =>
        route.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const page = await open();
      console.table(await page.evaluate(piers));
      console.table(await page.evaluate(coast));
      console.log("Measured landing cues", await page.evaluate(seals));
      check();
    },
    { rig: true },
  ).catch((error) => {
    console.error(error.stack);
    process.exitCode = 1;
  });
module.exports = { piers, coast, seals };
