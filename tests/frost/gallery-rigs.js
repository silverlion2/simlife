"use strict";
// A standing knight in the new lens, compared with the same boots and
// helmet in the old projection. Cover both modes of the six districts,
// including the visible floor and walls which intersect a ray to the face.
const rig = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  Art.configure(true);
  const T = THREE,
    V = Art.vespers,
    assert = (v, ...args) => {
      if (!v) throw Error(args.join(" "));
    };
  const seed = 1480345;
  const report = { checks: 0, shots: [], turns: 0, ratio: 10, archways: 0, targets: 0, land: [] };
  const stand = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.3,
  );
  const actor = FrostView.prototype.forgeKnight.call({ game: stand }, stand.s.equip);
  const p = new T.Vector3(),
    up = new T.Vector3(),
    shoes = new T.Vector3();
  function stature(yaw) {
    stand.h.angle = yaw;
    actor.userData.pose(FrostFencing.pose(stand), 0, stand);
    actor.updateWorldMatrix(true, true);
    const skin = actor.userData.hitSurface;
    let m = -10,
      n = 10;

    for (const part of skin.parts) {
      for (let i = 0; i < part.p.length; i += 3) {
        p.fromArray(part.p, i).applyMatrix4(part.joint.matrixWorld);
        if (p.y < n) {
          n = p.y;
          shoes.copy(p);
        }
        if (p.y > m) {
          m = p.y;
          up.copy(p);
        }
      }
    }
    assert(n >= -0.001 && n < 0.04 && m > 2.48 && m < 2.75, "knight", n, m);
    return [up.clone(), shoes.clone()];
  }
  const bodies = Array.from({ length: 8 }, (_, i) => stature((Math.PI * i) / 4));
  Art.release(actor);
  for (let id = 0; id < 6; id++) {
    const z = id % 3,
      delve = id > 2;
    const game = new Frost.World(
      Frost.initial(0),
      () => {},
      () => seed / 4294967296,
    );
    game.s.delve.victories.fill(1);
    game.s.wins.fill(1);
    assert(delve ? FrostDelve.camp(game, z) : game.explore(z), "route", id);
    const plan = delve ? game.delve.map : game.trail;
    const view = Object.assign(Object.create(FrostView.prototype), {
      game,
      scene: { fog: {} },
      w: 1440,
      h: 900,
      camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 105),
      focus: { x: 0, z: 0 },
      cast: new T.Raycaster(),
      floor: new T.Plane(new T.Vector3(0, 1, 0), 0),
    });
    const shots = [];
    for (const [w, h] of [
      [960, 600],
      [1280, 720],
      [1280, 1024],
      [1440, 900],
      [1920, 1080],
      [2560, 1080],
    ]) {
      for (const zoom of [0.7, 1, 1.38, 1.99]) {
        view.w = w;
        view.h = h;
        game.s.zoom = zoom;
        const lens = V.view(game);
        assert(lens === V.gallery && !V.arena(game), "room", id);
        for (const room of plan.rooms) {
          Object.assign(game.h, { x: room.x, z: room.z });
          view.cameraStep(1);
          // The wall on the far edge of a room must not lose its floor warnings
          // just because the camera is closer to eye level.
          const a = view.camera;
          if (zoom === 1) assert((a.top - a.bottom) / lens.floor >= 16.7 / V.original.floor, "paving span");
          const middle = view.project(game.h);
          assert(middle[1] > 0.32 * h && middle[1] < 0.68 * h, "centre", w, h, middle);
          for (const x of [0, w - 1])
            for (const y of [0, h - 1]) {
              const q = view.point(x, y),
                [u, v] = view.project(q);
              assert(Math.hypot(u - x, v - y) < 1e-5, "corner", x, y);
            }
          const places = [...plan.rooms, { x: game.h.x + 1.287, z: game.h.z - 1.401 }];
          for (const q of places) {
            const xy = view.project(q);
            if (xy[0] < 0 || xy[0] > w || xy[1] < 0 || xy[1] > h) continue;
            const u = view.point(...xy);
            assert(Math.hypot(q.x - u.x, q.z - u.z) < 1e-5, "drift", w, h, id, zoom);
            report.checks++;
          }
          if (zoom === 1) {
            for (const [crown, heel] of bodies) {
              const high = crown.clone().add(new T.Vector3(game.h.x, 0, game.h.z));
              const low = heel.clone().add(new T.Vector3(game.h.x, 0, game.h.z));
              const [, y0] = view.project(high, high.y);
              const [, y1] = view.project(low, low.y);
              const prev =
                (h * ((high.y - low.y) * V.original.standing - (high.z - low.z) * V.original.floor)) / 16.7;
              const newSize = y1 - y0;
              report.ratio = Math.min(report.ratio, newSize / prev);
              assert(y0 > 0.19 * h && y1 < 0.761 * h, "figure under controls", w, h, y0, y1);
              report.turns++;
              if (w === 1440 && id === 0 && shots.length < 8)
                shots.push([+newSize.toFixed(2), +prev.toFixed(2)]);
            }
          }
        }
      }
    }
    if (shots.length) report.shots = shots;
    if (!delve) continue;
    const live = Art.tribute(game),
      world = Art.canals.scene(game);
    live.userData.aperture(world);
    const uniforms = new Set(),
      targets = new Set();
    let materials = 0;
    let flares = 0;
    for (const root of [live, world])
      root.traverse((node) => {
        const flare = node.material?.customProgramCacheKey?.().startsWith("street-flare:");
        if (
          !node.isMesh ||
          (node.material.transparent && !flare) ||
          node.material.isShaderMaterial ||
          node.isSkinnedMesh ||
          node.geometry.attributes.finish
        )
          return;
        const src = node.material;
        const shader = {
          uniforms: {},
          vertexShader: T.ShaderLib.phong.vertexShader,
          fragmentShader: T.ShaderLib.phong.fragmentShader,
        };
        src.onBeforeCompile(shader, {});
        if (flare) {
          flares++;
          assert(src.transparent && !src.depthWrite && src.blending === T.AdditiveBlending, "solid halo");
          assert(shader.fragmentShader.includes("diffuseColor.a*=1.-cover;"), "floating halo");
        }
        assert(shader.uniforms.streetEye, "eye", src.name);
        assert(
          shader.fragmentShader.includes("up=viewMatrix[1]") &&
            shader.fragmentShader.includes("isOrthographic") &&
            shader.vertexShader.includes("vParapet="),
          "street",
        );
        uniforms.add(shader.uniforms.streetEye.value);
        targets.add(shader.uniforms.streetMark.value);
        materials++;
      });
    assert(flares > 0, "no lamps found");
    assert(uniforms.size === 1 && targets.size === 1, "desync");
    const [eye] = uniforms,
      [mark] = targets;
    live.userData.advance(0, game.h, null);
    assert(eye.x === game.h.x && eye.y > 0 && eye.z === game.h.z, "focus");
    live.userData.advance(0.02, game.h, view.camera.position);
    assert(eye.y < 0, "shoulder");
    // Test the front/behind decision against rays through actual stonework
    // between the lens and the head. Check a second opening above a locked
    // target only while the knight has a clear line on the guard.
    const cam = view.camera;
    cam.updateMatrixWorld();
    const from = new T.Vector3(),
      direction = cam.getWorldDirection(new T.Vector3());
    const wall = new T.Raycaster();
    world.updateWorldMatrix(true, true);
    const nav = FrostCatacomb;
    // Find blocking pillars without bypassing the walkability test.
    const c = plan.columns.find((q) => Math.hypot(q.x, q.z) < 52) || plan.columns[0];
    assert(c, "no columns");
    const e = { x: c.x, z: c.z, hp: 1, kind: 0 };
    game.enemies = [e];
    game.lock = e;
    let open = 0,
      closed = 0,
      through = 0;
    for (let j = 0; j < 24; j++) {
      const dx = Math.cos((j * Math.PI) / 12),
        dz = Math.sin((j * Math.PI) / 12);
      const x = c.x + dx * 2.17,
        z = c.z + dz * 2.17;
      if (!nav.inside(plan, x, z)) continue;
      game.h.x = x;
      game.h.z = z;
      for (const offset of [-2.43, 2.88]) {
        e.x = c.x + dx * offset;
        e.z = c.z + dz * offset;
        if (!nav.inside(plan, e.x, e.z)) continue;
        live.userData.advance(0.1, game.h, null);
        if (offset > 0) {
          assert(mark.y > 0 && mark.x === e.x && mark.z === e.z, "lost lock", id);
          open++;
        } else {
          assert(!mark.y, "wall revealed guard", id);
          closed++;
        }
      }
    }
    e.hp = 0;
    live.userData.advance(0.12, game.h, null);
    assert(!mark.y, "defeated target");
    assert(open && closed, "no lock pairs", id, open, closed, JSON.stringify(c).slice(0, 180));
    report.targets += open + closed;
    const y = 1.53;
    game.lock = null;
    for (const pos of plan.columns) {
      const p = { x: pos.x, z: pos.z - 1.67 };
      if (!nav.inside(plan, p.x, p.z)) continue;
      from.set(p.x, y, p.z).addScaledVector(direction, -23);
      wall.set(from, direction);
      wall.far = 22.94;
      const hits = wall.intersectObject(world, true).filter(({ object: o }) => !o.material.transparent);
      if (!hits.length) continue;
      for (const hit of hits) {
        const material = hit.object.material;
        assert(material.customProgramCacheKey().includes("street-arch"), "pillar isn't fitted");
        const q = hit.point
          .clone()
          .sub(new T.Vector3(p.x, y, p.z))
          .applyMatrix3(new T.Matrix3().setFromMatrix4(cam.matrixWorldInverse));
        assert(Math.hypot(q.x, q.y) < 1e-5 && q.z > 0, "cut position");
        through++;
      }
      if (through >= 5) break;
    }
    assert(through > 0, "missing occlusion", id);
    report.archways += through;
    report.land.push(materials);
    Art.release(live);
    Art.release(world);
  }
  assert(
    report.ratio > 1.18 && report.ratio < 1.26 && report.turns > 3000 && report.checks > 3900,
    "proportions",
    report.ratio,
  );
  return report;
}
rig(inspect, "Knight in six gallery views").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
