"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const W = require("../../js/frost/wayfarers");

const ctx = vm.createContext({
  AbortController,
  Frost: require("../../js/frost/model"),
  FrostCivic: require("../../js/frost/civic"),
  FrostBorough: require("../../js/frost/borough"),
  FrostWayfarers: W,
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          {
            createRadialGradient: () => ({ addColorStop() {} }),
            createLinearGradient: () => ({ addColorStop() {} }),
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          },
          { get: (obj, k) => obj[k] ?? (() => {}) },
        ),
    }),
  },
});
const parts = [
  "daylight",
  "art",
  "contours",
  "smith",
  "townsfolk",
  "visage",
  "patina",
  "town",
  "streetcraft",
  "storehouse",
  "graintrain",
  "wayfarers-art",
];
for (const src of ["vendor/three-180.min", ...parts.map((part) => "js/frost/" + part)]) {
  const file = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const Art = vm.runInContext("Art", ctx),
  T = Art.T;
function world() {
  const s = { wayfarers: W.initial() },
    h = { x: 0, z: 55 };
  const g = { h, s, range: {} };
  g.range.convoy = W.start(g);
  const eye = new T.PerspectiveCamera(55, 1, 0.08, 75);
  eye.position.set(h.x, 5, h.z + 4);
  const v = { game: g, camera: eye, feedback: true, quality: "fine", software: false };
  const root = Art.wayfarers.build(v);
  function pose(dt) {
    W.step(g, dt);
    eye.position.set(h.x, 5, h.z + 4);
    Art.wayfarers.step(v, root, dt);
    root.updateMatrixWorld(true);
  }
  return { g, v, root, pose };
}

test("the merchant, wheel rims and planted hooves hold the simulated line through a bend and a loop seam", () => {
  const { g, root, pose } = world();
  g.s.wayfarers.watch[0] = 999500;
  g.range.convoy = W.start(g);
  const p = W.list(g)[0],
    m = p.haul;
  g.h.x = p.x + 7;
  g.h.z = p.z;
  pose(0);
  const west = root.children[0],
    feet = [];
  west.traverse((o) => {
    if (o.name === "驴蹄") feet.push(o);
  });
  const person = west.getObjectByName(p.name);
  const wheel = west.getObjectByName("右辐轮"),
    axle = west.getObjectByName("温樵 · 西路驴车");
  assert.equal(feet.length, 4);
  assert(person.userData.coat);
  const kneeTurn = wheel.rotation.x;
  let last = [],
    frames = 0,
    worstSlip = 0;
  const lamps = west.getObjectByName("提梁风灯");
  for (let j = 0; j < 88; j++) {
    g.h.x = p.x + 7;
    g.h.z = p.z;
    pose(1 / 60);
    const current = feet.map((foot) =>
      foot.userData.planted ? foot.getWorldPosition(new T.Vector3()) : null,
    );
    for (let i = 0; i < feet.length; i++) {
      if (last[i] && current[i]) {
        frames++;
        worstSlip = Math.max(worstSlip, current[i].distanceTo(last[i]));
        assert(Math.abs(current[i].y - 0.014) < 1e-5);
      }
    }
    last = current;
    assert.equal(person.position.x, p.x);
    assert.equal(person.position.z, p.z);
    assert.equal(axle.position.x, m.x);
    assert.equal(axle.position.z, m.z);
    assert(Math.abs(wheel.rotation.x * 0.282 - (m.distance - 0.394 * m.heading)) < 1e-6);
  }
  assert(g.s.wayfarers.watch[0] < 10000);
  assert(Math.abs(lamps.rotation.x) > 0.001);
  assert(wheel.rotation.x - kneeTurn > 1);
  assert(frames > 100);
  assert(worstSlip < 1e-5, "hoof slipped " + worstSlip + " metres");
  Art.release(root);
});

test("the three roadside repairs are cumulative visible landmarks, without changing a single state value in render", () => {
  const { g, v, root, pose } = world();
  const p = W.list(g)[2];
  g.h.x = p.x;
  g.h.z = p.z + 3;
  pose(0);
  const anchor = root.children[2],
    lamp = anchor.getObjectByName("北门外 · 野灯");
  assert(lamp.visible);
  const bright = lamp.getObjectByName("灯芯"),
    cold = lamp.getObjectByName("熄灯");
  const chime = lamp.getObjectByName("听潮 · 铜哨"),
    stove = lamp.getObjectByName("归巢 · 暖炉");
  assert(!bright.visible && cold.visible && !stove.visible && !chime.visible);
  for (let trips = 1; trips <= 3; trips++) {
    g.s.wayfarers.trips = trips;
    const save = structuredClone(g.s);
    Art.wayfarers.step(v, root, 0);
    assert.deepEqual(g.s, save);
    assert(bright.visible && !cold.visible);
    assert.equal(stove.visible, trips >= 3);
    assert.equal(chime.visible, trips >= 2);
  }
  v.feedback = false;
  pose(0.125);
  assert.equal(lamp.getObjectByName("提梁风灯").rotation.x, 0);
  // Looking through the light post, and back from the other side.
  g.h.x = lamp.position.x;
  g.h.z = lamp.position.z - 0.8;
  pose(0);
  assert(!lamp.visible);
  g.h.z += 5;
  pose(0);
  assert(lamp.visible);
  g.h.z += 50;
  pose(0);
  assert(!anchor.visible);
  Art.release(root);
});

test("both mobile teams have finite meshes in the low-cost scene and never draw on top of the hero", () => {
  const { g, v, root, pose } = world();
  v.quality = "fast";
  v.software = true;
  for (let i = 0; i < 2; i++) {
    const p = W.list(g)[i];
    g.h.x = p.x;
    g.h.z = p.z;
    pose(0);
    const node = root.children[i];
    assert(!node.getObjectByName(p.name).visible);
    g.h.z += 4;
    pose(0.05);
    assert(node.getObjectByName(p.name).visible);
    let meshes = 0,
      triangles = 0;
    node.traverse((o) => {
      assert(o.matrixWorld.elements.every(Number.isFinite));
      if (!o.isMesh) return;
      const geo = o.geometry;
      assert(geo.attributes.position.array.every(Number.isFinite), o.name);
      meshes++;
      triangles += geo.index.count / 3;
    });
    assert(meshes > 4 && meshes <= 24, String(meshes));
    assert(triangles > 4000 && triangles <= 45000, String(triangles));
  }
  Art.release(root);
});

test("the scout can see a distant cart without making its driver turn or greet it", () => {
  const { g, v, root } = world();
  const p = W.list(g)[0];
  Object.assign(g.h, { x: p.x + 85, z: p.z });
  const draw = () => Art.wayfarers.step(v, root, 0.04);
  draw();
  const row = root.children[p.id];
  assert(!row.visible);
  g.range.scout = Object.freeze({ x: p.x, y: 31, z: p.z });
  v.camera.position.set(p.x, 34, p.z + 6);
  v.camera.lookAt(p.x, 0, p.z);
  const save = structuredClone(g.s);
  draw();
  const person = row.getObjectByName(p.name);
  assert(row.visible && person.visible && row.getObjectByName("温樵 · 西路驴车").visible);
  assert.equal(person.rotation.y, p.yaw);
  assert.equal(person.userData.champion, false);
  assert.deepEqual(g.s, save);
  g.range.scout = null;
  draw();
  assert(!row.visible);
  Art.release(root);
});
