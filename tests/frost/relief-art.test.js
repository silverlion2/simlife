"use strict";
// Render-free checks sample the same axle, shoe soles and skin joints
// that the war table and live wall defence will draw.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { kit } = require("../../scripts/render-frost-ballads");
const A = kit(["smith", "visage", "streetcraft", "townsfolk", "relief-art"].map((n) => "js/frost/" + n + ".js"));
const { T, relief: R } = A;
const point = new T.Vector3();
function bounds(root) {
  const box = new T.Box3();
  let calls = 0, triangles = 0;
  root.traverseVisible((o) => {
    if (!o.isMesh || o.userData.floorContact) return;
    const { position, normal } = o.geometry.attributes;
    for (let k = 0; k < position.count; k++)
      box.expandByPoint(point.fromBufferAttribute(position, k).applyMatrix4(o.matrixWorld));
    assert(normal.array.every(Number.isFinite));
    calls++;
    triangles += o.geometry.index.count / 3;
  });
  assert([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite));
  return { box, calls, triangles };
}
function sole(person, joint) {
  let y = Infinity;
  for (const part of person.userData.hitSurface.parts) {
    if (part.joint !== joint) continue;
    for (let k = 0; k < part.p.length; k += 3)
      y = Math.min(y, point.fromArray(part.p, k).applyMatrix4(joint.matrixWorld).y);
  }
  return y;
}
function tread(hub) {
  let y = Infinity;
  hub.traverseVisible((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      y = Math.min(y, point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y);
  });
  return y;
}
const update = (g, state, dt = 1 / 60) => {
  const before = structuredClone(state);
  R.tick(g, state, dt);
  g.updateMatrixWorld(true);
  assert.deepEqual(state, before);
};
test("three distinct loads have full-size adult escorts and separate table and battlefield detail", () => {
  const sizes = new Set();
  for (let id = 0; id < 3; id++) {
    const live = R.build(id), close = R.build(id, true);
    update(live, { time: 4.2 });
    update(close, { time: 4.2 });
    const u = live.userData.relief;
    const unit = bounds(live), table = bounds(close), person = bounds(u.porter.person).box;
    assert(unit.calls <= 34 && table.calls <= 34);
    assert(unit.triangles > 20000 && unit.triangles < 40000);
    assert(table.triangles > unit.triangles && table.triangles < 90000);
    assert(person.max.y > 1.69 && person.max.y < 1.96);
    // Bent elbows project beyond the shoulders while pushing uphill.
    const shoulders = u.porter.arms.map((a) => a.arm.shoulder);
    assert(shoulders[0].distanceTo(shoulders[1]) < person.max.y * 0.222);
    assert(person.max.x - person.min.x < 0.79);
    assert.equal(!!u.lamp, id === 2);
    sizes.add(bounds(u.cargo).triangles);
    const upper = u.porter.person.getObjectByName("resident-head");
    const eyes = point.set(0, 0.009, 0.108).applyMatrix4(upper.matrixWorld);
    assert(eyes.y - u.porter.arms[0].arm.shoulder.y > 0.2);
    assert(eyes.y < person.max.y && eyes.y > 1.54);
    A.release(live);
    assert(bounds(close).box.equals(table.box));
    A.release(close);
  }
  assert.equal(sizes.size, 3);
});
test("hands stay on the handles, shoes and both iron tyres contact the ground without extending bones", () => {
  for (let id = 0; id < 3; id++) {
    const g = R.build(id), u = g.userData.relief;
    let moved = 0, flight = 0, planted = 0;
    const spins = [0, 0];
    for (let frame = 0; frame < 92; frame++) {
      const speed = [1.51, 1.94, 3.68, 5.09][Math.floor(frame / 23)];
      const delta = speed / 60;
      moved += delta;
      const hit = frame < 14 ? 1 - frame / 14 : 0;
      update(g, { speed, moved, time: frame / 60, hit, hp: 100 - frame, max: 100, sprint: speed > 4 ? 1 : 0 });
      let airborne = true;
      for (let i = 0; i < 2; i++) {
        const hub = u.wheels[i];
        assert(Math.abs(tread(hub)) < 0.00001);
        assert(Math.abs((hub.rotation.x - spins[i]) * 0.434 - delta) < 1e-6);
        spins[i] = hub.rotation.x;
        const leg = u.porter.legs[i], arm = u.porter.arms[i];
        assert(Math.abs(leg.knee.lower.scale.y - 1) < 1e-5 && Math.abs(arm.arm.elbow.lower.scale.y - 1) < 1e-5);
        const height = sole(u.porter.person, leg.shoe);
        assert(height > -0.00001 && height < 0.4);
        if (u.porter.contact[i]) {
          assert(Math.abs(height) < 0.00001);
          planted++;
          airborne = false;
        }
        const target = new T.Vector3((i ? 1 : -1) * 0.234, 0.361, -1.207).applyMatrix4(u.frame.matrixWorld);
        assert(arm.glove.getWorldPosition(point).distanceTo(target) < 1e-6);
      }
      if (airborne) flight++;
      if (frame % 7 === 0) {
        const { min, max } = bounds(g).box;
        assert(min.y > -0.00001);
        assert(min.x > -0.85 && max.x < 0.85);
        assert(min.z > -2.1 && max.z < 1.2);
      }
    }
    assert(planted > 55 && flight > 8);
    A.release(g);
  }
});
test("an independent table model stays pristine through repairs, a collision and an abandoned wreck", () => {
  const g = R.build(2), other = R.build(2);
  const u = g.userData.relief, v = other.userData.relief;
  const paint = (c) => c.frame.children[0].children[0].geometry.attributes.color.array;
  const color = paint(u).slice();
  const base = { speed: 1.5, moved: 4, max: 80, hp: 80, time: 2 };
  update(g, { ...base, outcome: "moving", hp: 8, hit: 1 });
  assert(u.marks.visible && !u.fragments.visible && u.porter.person.visible);
  assert.notDeepEqual(paint(u), color);
  assert.deepEqual(paint(v), color);
  update(g, { ...base, repair: 1 });
  assert(!u.marks.visible);
  assert.notDeepEqual(paint(u), color);
  update(g, { ...base, outcome: "arrived" });
  assert.deepEqual(paint(u), color);
  for (let frame = 0; frame < 84; frame++) {
    update(g, { ...base, lane: 2, outcome: "lost", hp: 0, time: 2 + frame / 60 });
    if (frame % 9 === 0) assert(bounds(g).box.min.y > -0.00001);
    if (frame === 35) {
      assert(u.porter.person.visible && u.porter.person.position.x < -0.651);
      assert(u.fragments.visible && !u.lamp.visible);
    }
  }
  assert(!u.porter.person.visible);
  assert(u.wheels[1].rotation.z < -1.2);
  assert(Math.abs(tread(u.wheels[1])) < 0.0001);
  assert(v.porter.person.visible && v.lamp.visible && !v.fragments.visible);
  assert.deepEqual(paint(v), color);
  A.release(g);
  A.release(other);
});
