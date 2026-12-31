"use strict";
// Probe the shipped terrain and animated boots without a WebGL context.
// A height check against y=0 alone misses the metalwork above the paving.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  const T = THREE;
  const report = [];
  function check(ok, message) {
    if (!ok) throw Error(message);
  }

  // The walk starts four metres from the centre. Index only triangles
  // touching the central twelve metres, including the large ground plane.
  // Downward rays sample the top face at a vertex, never a cell average.
  function surface(field) {
    const width = 48;
    const cells = Array.from({ length: width * width }, () => []);
    const cell = (n) => Math.floor((n + 6) * 4);
    field.updateMatrixWorld(true);
    field.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      const g = mesh.geometry,
        p = g.attributes.position,
        indices = g.index?.array;
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3();
      const load = (v, i) =>
        v.fromBufferAttribute(p, indices ? indices[i] : i).applyMatrix4(mesh.matrixWorld);
      for (let i = 0; i < (indices ? indices.length : p.count); i += 3) {
        load(a, i);
        load(b, i + 1);
        load(c, i + 2);
        const left = Math.max(0, cell(Math.min(a.x, b.x, c.x)));
        const right = Math.min(width - 1, cell(Math.max(a.x, b.x, c.x)));
        const front = Math.max(0, cell(Math.min(a.z, b.z, c.z)));
        const back = Math.min(width - 1, cell(Math.max(a.z, b.z, c.z)));
        if (left > right || front > back || Math.min(a.y, b.y, c.y) > 1) continue;
        const face = new T.Triangle().set(a, b, c);
        for (let z = front; z <= back; z++)
          for (let x = left; x <= right; x++) cells[z * width + x].push(face);
      }
    });
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)),
      hit = new T.Vector3();
    return (x, z) => {
      const i = cell(x),
        j = cell(z);
      check(i >= 0 && i < width && j >= 0 && j < width, "boot left the sampled court");
      ray.origin.set(x, 1, z);
      let top = -Infinity;
      for (const face of cells[j * width + i]) {
        if (ray.intersectTriangle(face.a, face.b, face.c, false, hit)) top = Math.max(top, hit.y);
      }
      check(Number.isFinite(top), "missing walking surface");
      return top;
    };
  }

  function cross(zone, field) {
    const height = surface(field);
    const point = new T.Vector3();
    const crossings = new Set();
    let frames = 0,
      probes = 0,
      raised = 0,
      closest = Infinity;
    for (const yaw of [0, 0.386, -0.579, 0.701, -0.962, 1.116]) {
      const save = Frost.initial(0);
      save.wins.fill(1);
      const game = new Frost.World(save, () => {}, Art.random(3275));
      check(game.enter(zone), "cannot enter court " + zone);
      const actor = Art.contours.actor(() => Art.warrior(-1, -1, save.equip, false, save.tide));
      const { footsteps, hitSurface } = actor.userData;
      let released = 0;
      hitSurface.draw.geometry.addEventListener("dispose", () => released++);
      // Trace the actual articulated toe caps and heels, including joints
      // below each ankle. A sole pad alone does not cover the full outline.
      const boots = footsteps.soles.map(({ leg }) =>
        hitSurface.parts.filter(({ joint }) => {
          for (let p = joint; p; p = p.parent) if (p === leg.ankle) return true;
          return false;
        }),
      );
      check(boots.length === 2 && boots.every((parts) => parts.length), "missing boot geometry");
      function step() {
        game.step(1 / 40);
        actor.userData.pose(FrostFencing.pose(game), game.time, game);
        actor.updateMatrixWorld(true);
      }
      for (let i = 0; i < 14; i++) step();
      game.direction(Math.sin(yaw), -Math.cos(yaw));
      const planted = [false, false];
      for (let tick = 0; tick < 30; tick++) {
        step();
        for (const [side, parts] of boots.entries()) {
          for (const { p, joint } of parts) {
            for (let i = 0; i < p.length; i += 3) {
              point.fromArray(p, i).applyMatrix4(joint.matrixWorld);
              if (point.y > 0.04) continue;
              const ground = height(point.x, point.z);
              const gap = point.y - ground;
              // Allow a tenth of a millimetre for float32 transforms.
              if (gap < -0.0001 || !Number.isFinite(gap)) {
                throw Error(
                  `court ${zone} yaw ${yaw} tick ${tick} boot ${side} gap ${(gap * 1000).toFixed(3)} mm`,
                );
              }
              if (gap < 0.015) planted[side] = true;
              if (ground > 0.001) {
                raised++;
                if (gap < 0.015) crossings.add(yaw);
              }
              closest = Math.min(closest, gap);
              probes++;
            }
          }
        }
        frames++;
      }
      check(planted.every(Boolean), "walk did not plant both boots");
      Art.release(actor);
      check(released === 1, "actor geometry disposal");
    }
    check(frames === 180 && crossings.size >= 2, "did not cross the raised metalwork from multiple headings");
    return { frames, probes, raised, clearanceMm: +(closest * 1000).toFixed(3) };
  }

  function bindings(zone, field, software) {
    const road = field.children.find((o) => o.renderOrder === 2);
    const material = road.material;
    const lib = software ? T.ShaderLib.lambert : T.ShaderLib.standard;
    check(software ? material.isMeshLambertMaterial : material.isMeshStandardMaterial, "wrong court shader");
    const bind = () => {
      const shader = { uniforms: {}, fragmentShader: lib.fragmentShader };
      material.onBeforeCompile(shader);
      return shader.uniforms;
    };
    const u = bind();
    check(u.stonePlate && u.stoneDetail && u.sealMap, "missing court uniforms");
    const view = Object.assign(Object.create(FrostView.prototype), {
      software,
      quality: Art.detail,
      qualityKey: "frost.quality",
      sun: new T.DirectionalLight(),
      paving: field.userData.paving,
      scene: new T.Scene(),
      gl: { shadowMap: {} },
      resize() {},
    });
    view.scene.add(field);
    const tracks = FrostFX.treads.create(view).mesh;
    const privateAssets = new Map();
    function watch(resource, label) {
      if (privateAssets.has(resource)) return;
      const count = { label, disposed: 0 };
      privateAssets.set(resource, count);
      resource.addEventListener("dispose", () => count.disposed++);
    }
    view.scene.traverse((o) => {
      if (o.isMesh) watch(o.geometry, "geometry " + o.geometry.id);
    });
    watch(material, "ground material");
    watch(tracks.material, "footprint material");
    watch(u.sealMap.value, "seal");
    watch(u.stonePlate.value, "relief");
    const shared = [material.map, tracks.material.map];
    check(shared[0] === Art.maps[1] && shared[1] === FrostFX.treads.atlasMap(), "duplicated shared atlas");
    let lost = 0;
    const disposed = () => lost++;
    for (const map of shared) map.addEventListener("dispose", disposed);
    // Use the same live bindings across all switches. Rebinding after
    // each one would hide a stale uniform on the previously drawn floor.
    for (const [index, detail] of [
      [0, 0],
      [1, software ? 1 : 2],
      [2, 2],
    ]) {
      view.qualityMode(index);
      check(u.stoneDetail.value === detail, "stale floor quality in court " + zone);
    }
    const again = bind();
    check(road.material === material && tracks.material.map === shared[1], "replaced live material");
    check(
      again.stonePlate.value === u.stonePlate.value && again.sealMap.value === u.sealMap.value,
      "extra textures on shader recompile",
    );
    for (const asset of privateAssets.values()) check(!asset.disposed, "early release " + asset.label);
    Art.release(view.scene);
    for (const asset of privateAssets.values()) check(asset.disposed === 1, "release count " + asset.label);
    for (const map of shared) map.removeEventListener("dispose", disposed);
    check(!lost, "court released a shared atlas");
    return privateAssets.size;
  }

  Art.detail = "fine";
  for (const zone of [0, 1, 2]) {
    Art.configure(false);
    const field = Art.terrain(zone);
    const walk = cross(zone, field);
    const standard = bindings(zone, field, false);
    Art.configure(true);
    const lambert = bindings(zone, Art.terrain(zone), true);
    report.push({ zone, ...walk, standard, lambert });
  }
  return report;
}

desktop(
  "courtyard",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.table(await page.evaluate(inspect));
    check();
    console.log("PASS courtyard boot clearance, quality switches and asset lifetime");
  },
  { rig: true },
).catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
