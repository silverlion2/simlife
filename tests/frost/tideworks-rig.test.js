"use strict";
// Check the actual Three armatures between frames without a GPU. Only the
// shared circular glow/shadow textures require a 2D context at creation.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/tideworks");
const ctx = vm.createContext({
  AbortController,
  FrostTideworks: W,
  FrostCivic: C,
  document: {
    createElement: () => ({
      getContext: () => ({ fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }),
    }),
  },
});
for (const f of [
  "vendor/three-180.min",
  ...["daylight", "art", "town", "traffic", "lockspan"].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(__dirname, "../..", f + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const Art = vm.runInContext("Art", ctx),
  T = Art.T;
const calibrated = [
  [2, 4],
  [5, 3],
  [3, 4],
];
function finite(group) {
  group.updateMatrixWorld(true);
  let triangles = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    assert(o.matrixWorld.elements.every(Number.isFinite));
    const g = o.geometry;
    for (const data of Object.values(g.attributes)) assert(data.array.every(Number.isFinite));
    triangles += (g.index?.count || g.attributes.position.count) / 3;
  });
  assert(triangles > 0);
  return triangles;
}
test("the construction lift cable always ends at the sling", () => {
  const root = Art.lockspan.create({ ...W.initial(), stage: 1 }, true);
  const rope = root.getObjectByName("Lifting cable"),
    timber = root.getObjectByName("Timber bundle");
  finite(root);
  for (let frame = 0; frame < 200; frame++) {
    root.userData.move(frame / 20);
    const tip = rope.position.y - rope.scale.y;
    assert(Math.abs(tip - timber.position.y - 1.066) < 1e-5);
    assert(timber.position.y > 1.32);
  }
  Art.release(root);
});
test("all three moving spans keep the counterweight suspended and never lift under a cart or close on the launch", () => {
  for (let i = 0; i < 3; i++) {
    const [weight, hook] = calibrated[i];
    const w = { ...W.initial(), stage: 3, frame: i, shift: i, weight, hook, built: [1, 1, 1] };
    const m = Art.lockspan.create(w, i !== 1),
      triangles = finite(m);
    const part = (name) => m.getObjectByName(name);
    const span = part("Bascule leaf"),
      boom = part("Balance beams"),
      ties = part("Lift rods");
    const weightBox = part("Counterweights"),
      cart = part("Freight cart"),
      boat = part("Mail boat");
    const cycle = i === 2 ? 9.787 : 11.6;
    let cars = 0,
      launches = 0;
    for (let j = 0; j <= 480; j++) {
      const t = (j / 240) * cycle;
      m.userData.move(t);
      assert.equal(span.rotation.z, boom.rotation.z);
      const roll = span.rotation.z;
      if (Math.abs(cart.position.x) < 3.64) {
        assert.equal(roll, 0, "an axle still occupies the deck");
        cars++;
      }
      if (Math.abs(boat.position.z) < 1.47) {
        assert(roll > 0.955, "the sail has headroom on both passes");
        launches++;
      }
      const shoe = new T.Vector3(4.302, 0, 0).applyQuaternion(span.quaternion).add(span.position);
      assert(shoe.distanceTo(ties.position) < 1e-6);
      const top = new T.Vector3(-0.417 * hook, 0, 0).applyQuaternion(boom.quaternion).add(boom.position);
      assert(top.distanceTo(weightBox.position) < 1e-6);
      assert(weightBox.position.y - 0.34 - 0.128 * weight > 1.32);
    }
    assert(cars > 50 && launches > 20);
    assert.equal(finite(m), triangles);
    Art.release(m);
  }
});
