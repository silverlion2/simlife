"use strict";
// The street survey consumes the baked meshes, including a completed gate.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const createElement = () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
});
const realm = vm.createContext({ console, AbortController, document: { createElement } });
for (const name of [
  "vendor/three-180.min",
  "js/frost/daylight",
  "js/frost/art",
  "js/frost/footways",
  "js/frost/northgate",
]) {
  const filename = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
}
const { T, A, H, P } = vm.runInContext("({T:Art.T,A:Art,H:Art.northgate,P:FrostFootways})", realm);

function gate(stamps) {
  const lanes = Object.freeze({ stamps });
  return H.build({ game: { s: { lanes } } });
}
function measure(group) {
  let triangles = 0;
  const lamps = [];
  for (const mesh of group.children) {
    const g = mesh.geometry;
    triangles += g.index.count / 3;
    if (mesh.material === A.spill) {
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j += 4) lamps.push((p.getX(j) + p.getX(j + 2)) / 2);
    }
  }
  return { lamps, triangles };
}

test("every earned seal lights its own pennant and the sixth adds the central rose", () => {
  const empty = H.build({ game: { s: {} } });
  assert.equal(empty.children.length, 0);
  A.release(empty);
  const single = [];
  for (let i = 0; i < 6; i++) {
    const group = gate(1 << i);
    const { lamps, triangles } = measure(group);
    assert.equal(lamps.length, 1);
    const voussoir = [-6, -4, -2, 2, 4, 6][i];
    assert.ok(Math.abs(lamps[0] - Math.sin((voussoir * Math.PI) / 19) * 3.69) < 1e-5);
    single.push(triangles);
    A.release(group);
  }
  const five = gate(31),
    all = gate(63);
  assert.equal(measure(five).lamps.length, 5);
  assert.equal(
    measure(five).triangles,
    single.slice(0, 5).reduce((a, b) => a + b)
  );
  const total = measure(all);
  assert.equal(total.lamps.length, 7);
  assert.ok(total.lamps.includes(0));
  assert.ok(total.triangles > single.reduce((a, b) => a + b));
  assert.ok(total.triangles < 18500 && all.children.length <= 4);
  A.release(five);
  A.release(all);
});

test("the seals clear the stairs, leave the walking grid open and fit the north vista", () => {
  const group = gate(63);
  const plan = P.make(null, true);
  const cam = new T.PerspectiveCamera(44, 1.6, 0.09, 168);
  cam.position.set(0, 1.816, -3.31);
  cam.rotation.set(0.479, 0, 0, "YXZ");
  cam.updateMatrixWorld();
  group.updateMatrixWorld();
  const view = new T.Box3(),
    point = new T.Vector3();
  let disposed = 0;
  for (const mesh of group.children) {
    const g = mesh.geometry,
      p = g.attributes.position;
    assert.ok(Object.values(g.attributes).every((a) => a.array.every(Number.isFinite)));
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      assert.ok(point.fromBufferAttribute(n, i).lengthSq() > 0.98);
      point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      assert.ok(point.y > 3.76 && point.z < -9.4 && point.z > -10.54);
      view.expandByPoint(point.project(cam));
    }
    plan.mesh(p.array, g.index.array, mesh.matrixWorld.elements);
    g.addEventListener("dispose", () => disposed++);
  }
  assert.equal(plan.finish().some(Boolean), false, "no new obstacles on the steps");
  assert.ok(view.min.x > -0.91 && view.max.x < 0.91);
  assert.ok(view.min.y > -0.87 && view.max.y < 0.87);
  assert.ok(view.max.x - view.min.x > 1.5, "stamps legible on a small screen");
  const meshes = group.children.length;
  A.release(group);
  assert.equal(disposed, meshes);
});
