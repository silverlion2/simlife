"use strict";
// Real Three geometry, with no GL or platform canvas.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const R = require("../../js/frost/reach");
const createElement = () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
});
const F = require("../../js/frost/physics");
const realm = vm.createContext({
  console,
  AbortController,
  document: { createElement },
  FrostReach: R,
  FrostPhysics: F,
  FrostTiller: require("../../js/frost/tiller"),
  FrostFletching: require("../../js/frost/fletching"),
  FrostBallistics: require("../../js/frost/ballistics"),
  FrostRicochet: require("../../js/frost/ricochet"),
  FrostDebris: require("../../js/frost/debris"),
  FrostFootwork: require("../../js/frost/footwork"),
});
for (const name of [
  "vendor/three-180.min",
  "js/frost/daylight",
  "js/frost/art",
  "js/frost/fjord",
  "js/frost/river",
  "js/frost/elevation",
  "js/frost/weather",
  "js/frost/hills",
  "js/frost/front-art",
  "js/frost/highlands",
  "js/frost/smith",
  "js/frost/archer",
  "js/frost/effects",
  "js/frost/wear",
  "js/frost/cadence",
  "js/frost/rewind",
  "js/frost/loose",
  "js/frost/surface",
  "js/frost/bank",
  "js/frost/contact",
]) {
  const filename = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
}
const { T, A, H } = vm.runInContext("({T:Art.T,A:Art,H:Art.highlands})", realm);
const { surface, contact, bank } = vm.runInContext("FrostFX", realm);
function start(h = R.spawn, software = true) {
  const top = new T.OrthographicCamera(-13, 13, 7.1, -7.1, 0.1, 105);
  const eye = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    rim = new T.DirectionalLight(),
    sky = new T.HemisphereLight();
  scene.fog = new T.Fog(0x172134, 34, 55);
  sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
  sun.shadow.camera.updateProjectionMatrix();
  const game = { h: { ...h }, time: 0, s: { range: {} } },
    gl = { shadowMap: { needsUpdate: true } };
  const view = { game, camera: top, sun, rim, sky, scene, gl, feedback: 2, software };
  const group = H.build(view),
    u = group.userData.highlands;
  const move = (x, z, follow, dt = 0.04) => {
    const cam = (view.camera = follow ? eye : top);
    game.h.x = x;
    game.h.z = z;
    game.time += dt;
    cam.position.set(x, follow ? 3.74 : 19, z + (follow ? 6 : 23));
    cam.lookAt(x, follow ? 1.52 : 0.77, z);
    cam.updateMatrixWorld();
    H.step(view, group, dt);
  };

  Object.assign(view, {
    rangeGround: group,
    impactId: 0,
    land: false,
    hold: 0,
    freeAt: 0,
    t: 0,
    fx: [],
    quality: "fast",
    units: new Map(),
    timed(o, life, tick) {
      scene.add(o);
      this.fx.push({ o, life, tick });
    },
  });
  Object.assign(game, { range: {}, art: {}, zone: 0, combatFloor: () => false });
  scene.add(group);
  move(h.x, h.z, true);
  function clear() {
    for (const { o } of view.fx) {
      scene.remove(o);
      A.release(o);
    }
    view.fx.length = 0;
  }
  return {
    view,
    game,
    move,
    u,
    clear,
    close() {
      clear();
      A.release(group);
      sun.shadow.dispose();
    },
  };
}
const V = () => new T.Vector3();
function nearest(items, u) {
  return items
    .filter((b) => u.fixtures.has(b) && R.free(b.x, b.z + b.r + 1.4))
    .sort(
      (a, b) => Math.hypot(a.x - R.spawn.x, a.z - R.spawn.z) - Math.hypot(b.x - R.spawn.x, b.z - R.spawn.z)
    )[0];
}
function checkFacet(section, point, scar, altitude) {
  const { mesh, begin, end } = section;
  const { index, attributes } = mesh.geometry;
  assert.ok(begin >= 0 && end <= index.count && end - begin > 0);
  assert.ok(end - begin < index.count, "the fixture indexes a slice of the batch");
  const tri = new T.Triangle(),
    closest = V();
  function onMesh(v, lifted = false) {
    for (let i = begin; i < end; i += 3) {
      tri.a.fromBufferAttribute(attributes.position, index.getX(i));
      tri.b.fromBufferAttribute(attributes.position, index.getX(i + 1));
      tri.c.fromBufferAttribute(attributes.position, index.getX(i + 2));
      if (lifted && altitude) {
        const base = altitude(point.x, point.z);
        for (const p of [tri.a, tri.b, tri.c]) p.y += altitude(p.x, p.z) - base;
      }
      if (tri.closestPointToPoint(v, closest).distanceToSquared(v) < 1e-10) return;
    }
    assert.fail("mark floated clear of the struck surface");
  }
  onMesh(V().copy(point));
  assert.equal(scar.userData.reachScar, point.material);
  assert.equal(scar.material.blending, T.NormalBlending);
  assert.ok(scar.material.depthTest && !scar.material.depthWrite);
  const count = scar.userData.scarVertices;
  assert.ok(count > 40 && count < 600);
  const position = scar.geometry.attributes.position;
  for (let k = 0; k < count; k++) onMesh(V().fromBufferAttribute(position, k).add(scar.position), true);
}
function center(o, index) {
  const m = new T.Matrix4();
  o.getMatrixAt(index, m);
  return V().setFromMatrixPosition(m).add(o.position);
}
function clearance(mesh, index, u) {
  const m = new T.Matrix4();
  mesh.getMatrixAt(index, m);
  const position = mesh.geometry.attributes.position;
  const foot = center(mesh, index);
  let y = Infinity;
  for (let i = 0; i < position.count; i++)
    y = Math.min(y, V().fromBufferAttribute(position, i).applyMatrix4(m).y + mesh.position.y);
  if (u.altitude) y -= u.altitude(foot.x, foot.z) - u.altitude(mesh.position.x, mesh.position.z);
  return y - u.heightAt(foot.x, foot.z);
}
test("local contact with trees and boulders in a real Reach sector", async (t) => {
  const { view, game, move, u, clear, close } = start();
  t.after(close);
  const tree = nearest(R.trees, u),
    rock = nearest(R.rocks, u);
  const hit = (b, arm = 1, head = 0) => {
    clear();
    view.impactId = 7;
    move(b.x, b.z + b.r + 1.4, true);
    const block = F.obstacle(game, game.h, b);
    assert.ok(block && R.contact(block.x, block.z, 0.04) === b);
    const cut = (game.art.cut = arm < 3 ? { id: arm, age: 0.134, angle: Math.PI } : null);
    let q;
    game.emit = (type, p) => {
      q = p.point;
      const before = JSON.stringify(p);
      contact.event(view, type, p);
      assert.equal(JSON.stringify(p), before, "cosmetics cannot rewrite the hit");
    };
    F.clash(game, block, Math.PI, arm, arm === 1, false, cut, 1, null, head);
    return {
      q,
      mark: contact.measured(q),
      cut,
      block,
      stamp: view.fx.find((f) => f.o.userData.reachScar),
      chips: view.fx.find((f) => f.o.userData.chip),
      pin: view.fx.find((f) => f.o.userData.fixedTo),
    };
  };
  await t.test("chip support follows the same terrain triangles used for rendering", () => {
    const ray = new T.Raycaster();
    for (const q of u.chunks.filter((q) => q.ready && q.dry).slice(0, 12)) {
      for (const [dx, dz] of [
        [0.132, 0.453],
        [0.884, 0.211],
      ]) {
        const p = new T.Vector3(q.x + dx, 3, q.z + dz);
        ray.set(p, new T.Vector3(0, -1, 0));
        const ground = q.group.children.find((node) => node.userData.solidGround);
        const hit = ray.intersectObject(ground, false)[0];
        assert.ok(Math.abs(hit.point.y - u.heightAt(p.x, p.z)) < 1e-6);
      }
    }
  });
  for (const [b, material] of [
    [tree, "wood"],
    [rock, "stone"],
  ]) {
    await t.test(material + " clips the groove to the real surface and ejects solid chips", () => {
      const { mark, q, cut, stamp, chips } = hit(b);
      checkFacet(u.fixtures.get(b), mark, stamp.o, u.altitude);
      assert.ok(mark.facet && !mark.terrain && mark.nz > 0);
      assert.equal(mark.material, material);
      const stop = A.longarms.stops.get(cut);
      assert.ok(Math.abs(stop.z - (game.h.z - mark.z)) < 1e-6 && Math.abs(stop.y - mark.y) < 1e-6);
      assert.ok(V().copy(mark).distanceTo(q) > 0.04, "art should not reuse the collision cylinder");
      assert.equal(view.fx.length, 2, "one stamp and one instanced draw in software");
      assert.ok(chips.o.isInstancedMesh && chips.o.count <= 5);
      const n = new T.Vector3(mark.nx, mark.ny, mark.nz);
      const start = Array.from({ length: chips.o.count }, (_, i) => center(chips.o, i));
      chips.tick(0.052 / chips.life);
      for (let i = 0; i < chips.o.count; i++) assert.ok(center(chips.o, i).sub(start[i]).dot(n) > 0.008);
      chips.tick(0.84);
      const matrix = chips.o.instanceMatrix.array.slice();
      for (let i = 0; i < chips.o.count; i++) {
        const gap = clearance(chips.o, i, u);
        assert.ok(gap > -0.003 && gap < 0.028, "no floating or sunken debris: " + gap);
      }
      const again = hit(b);
      for (let i = 1; i <= 84; i++) again.chips.tick(i / 100);
      assert.deepEqual(again.chips.o.instanceMatrix.array, matrix);
    });
  }
  await t.test("clipped facets follow a draped ridge and chips settle on the slope", () => {
    const saved = u.altitude;
    try {
      // A cusp through the original face: sampling the tiny stamp vertices
      // directly instead of interpolating would leave a visible separation.
      u.altitude = (x, z) => 2.34 + 0.142 * Math.abs(x - rock.x) - 0.114 * (z - rock.z);
      const { mark, stamp, chips } = hit(rock);
      checkFacet(u.fixtures.get(rock), mark, stamp.o, u.altitude);
      chips.tick(0.84);
      for (let i = 0; i < chips.o.count; i++) {
        const gap = clearance(chips.o, i, u);
        assert.ok(gap > -0.003 && gap < 0.028, "off slope by " + gap);
      }
    } finally {
      u.altitude = saved;
    }
  });
  await t.test("shaft seats on the bark and follows the terrain's occlusion shutter", () => {
    const { pin, mark } = hit(tree, 3, 2);
    assert.ok(pin?.o.visible);
    assert.equal(pin.o.userData.terrainPin.x, mark.x);
    assert.equal(pin.o.userData.terrainPin.z, mark.z);
    const joint = pin.o.children[0],
      shaft = joint.children[0];
    assert.equal(shaft.userData.headType, 2);
    const normal = new T.Vector3(mark.nx, mark.ny, mark.nz);
    const target = V().copy(mark);
    for (const f of [0, 0.014, 0.07, 0.512]) {
      pin.tick(f);
      const tip = shaft.localToWorld(new T.Vector3(0, -0.198, 0));
      assert.ok(tip.sub(target).dot(normal) < -0.05);
      assert.ok(joint.getWorldPosition(V()).distanceTo(target) < 1e-6);
    }
    move(tree.x, tree.z - tree.r - 1, true);
    pin.tick(0.62);
    assert.equal(pin.o.visible, false);
    assert.equal(hit(tree, 3, 3).pin, undefined, "blunted heads should fall");
  });
  await t.test("both halves of a shattered arrow start on the rock lip and fall away", () => {
    const { mark, block, pin } = hit(rock, 3, 2);
    assert.equal(pin, undefined);
    const slope = 0.047;
    bank.event(view, "arrowFall", {
      ...block,
      y: 0.974,
      angle: 0,
      slope,
      dot: 1,
      speed: 27,
      split: true,
      head: 2,
      block: true,
    });
    const halves = view.fx.filter((f) => f.o.userData.shaft);
    assert.equal(halves.length, 2);
    const normal = new T.Vector3(mark.nx, mark.ny, mark.nz);
    for (const { o, tick } of halves) {
      const shaft = o.children[0];
      assert.ok(shaft.localToWorld(new T.Vector3(0, -0.198, 0)).distanceTo(mark) < 1e-6);
      const start = shaft.position.clone();
      tick(0.077);
      assert.ok(shaft.position.clone().sub(start).dot(normal) > 0);
      tick(0.883);
      assert.ok(Number.isFinite(shaft.position.y) && shaft.position.y < 0.19);
    }
  });
  await t.test("body impacts are bounded and reduced motion preserves only the impression", () => {
    clear();
    const moveTo = rock.z + rock.r + 1.4;
    move(rock.x, moveTo, true);
    const victim = { ...game.h, kind: 0, angle: 0, cool: 0, recover: 0 };
    const point = R.sweepBody(victim, 0, -2.1);
    assert.ok(point);
    let event;
    game.emit = (type, p) => {
      if (type === "collision") event = p;
      contact.event(view, type, p);
    };
    view.feedback = 0;
    assert.ok(F.crash(game, victim, point, 0, -6.4));
    assert.equal(event.material, "stone");
    assert.equal(view.fx.length, 1);
    const quiet = view.fx[0].o;
    assert.equal(quiet.userData.reachScar, "stone");
    assert.equal(quiet.geometry.attributes.position.count, quiet.userData.scarVertices);
    view.feedback = 2;
    for (let n = 0; n < 17; n++) contact.event(view, "collision", event);
    assert.equal(view.fx.filter((f) => f.o.userData.chip).length, 3);
    assert.equal(view.fx.filter((f) => f.o.userData.reachScar).length, 4);
    const active = view.rangeGround;
    view.rangeGround = null;
    assert.equal(surface.fixture(view, event), event);
    view.rangeGround = active;
  });
});
