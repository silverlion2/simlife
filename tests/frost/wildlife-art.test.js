"use strict";
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const R = require("../../js/frost/reach");
const createElement = () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
});
const realm = vm.createContext({ console, AbortController, document: { createElement }, FrostReach: R });
for (const name of ["vendor/three-180.min", "js/frost/daylight", "js/frost/art", "js/frost/wildlife"]) {
  const filename = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
}
const { T, A, W } = vm.runInContext("({T:Art.T,A:Art,W:Art.wildlife})", realm);
function walk(start = R.spawn) {
  const game = { h: { ...start }, range: {} };
  const camera = new T.OrthographicCamera(-13, 13, 7.1, -7.1, 0.1, 105);
  const view = { game, camera, feedback: 2 };
  const group = W.build(view);
  function step(x, z, dt = 1 / 40) {
    game.h.x = x;
    game.h.z = z;
    camera.position.set(x, 19, z + 23);
    camera.lookAt(x, 0.77, z);
    camera.updateMatrixWorld();
    W.step(view, group, dt);
  }
  return { view, group, animals: group.userData.wildlife.animals, step };
}

const { test } = require("node:test");
const assert = require("node:assert/strict");
function checkSkin(group) {
  const sum = { calls: 0, tris: 0 };
  assert.equal(group.children.length, 2, "one visible draw plus ground contact");
  for (const m of group.children) {
    if (!m.visible) continue;
    const g = m.geometry;
    assert.ok(g.drawRange.count > 0 && g.drawRange.count <= g.index.count);
    const attr = g.attributes;
    assert.equal(attr.position.count, attr.uv.count);
    assert.equal(attr.color.count, attr.position.count);
    for (let i = 0; i < g.drawRange.count; i++) assert.ok(g.index.array[i] < attr.position.count);
    for (const k of Object.values(attr)) assert.ok(!k.array.some((v) => !Number.isFinite(v)));
    sum.calls++;
    sum.tris += g.drawRange.count / 3;
  }
  assert.ok(sum.calls > 0 && sum.tris < 21000, "wildlife budget " + sum.tris);
  return sum;
}
test("a repeatable island population, dry homes, custom arrivals and scene teardown", () => {
  const world = walk();
  const other = walk();
  const layout = (w) => w.animals.map((a) => [a.species, a.x, a.z, a.yaw]);
  assert.deepEqual(layout(world), layout(other));
  assert.equal(new Set(world.animals.map((a) => a.species)).size, 4);
  const first = world.animals[0];
  const afterRest = walk(first.home);
  for (const w of [world, afterRest]) {
    const h = w.view.game.h;
    for (const a of w.animals) {
      if (a.orbit) {
        assert.ok(a.y > 6);
        continue;
      }
      assert.ok(R.free(a.x, a.z, a.radius));
      assert.ok(R.water(a.x, a.z) > 0.66);
      assert.ok(R.road(a.x, a.z) > 1.4);
      assert.ok(R.gap(a, h) >= 5);
    }
    w.step(h.x, h.z, 0.08);
    checkSkin(w.group);
    assert.deepEqual(w.view.game, { h: { ...h }, range: {} });
    const m = w.group.children[0];
    let disposed = 0;
    for (const object of [m.material.map, m.material, m.geometry])
      object.addEventListener("dispose", () => disposed++);
    A.release(w.group);
    assert.equal(disposed, 3);
  }
  A.release(other.group);
});
test("deer and hare lift their heads, turn, bound, avoid shorelines and come to rest", () => {
  for (const species of ["deer", "hare"]) {
    const { step, animals, group } = walk(),
      animal = animals.find((a) => a.species === species);
    const { x, z } = animal.home;
    const geometry = group.children[0].geometry;
    const original = geometry.attributes.position;
    for (let i = 0; i < 15; i++) step(x, z + 8.12);
    assert.ok(animal.alert > 0.9);
    assert.equal(animal.speed, 0);
    let speed = 0,
      start = animal.stride;
    for (let i = 0; i < 171; i++) {
      const x0 = animal.x,
        z0 = animal.z;
      step(x, z + 4.2);
      speed = Math.max(speed, animal.speed);
      assert.ok(R.free(animal.x, animal.z, animal.radius));
      assert.ok(R.water(animal.x, animal.z) > 0.55 + animal.radius);
      assert.ok(Math.hypot(x0 - animal.x, z0 - animal.z) < 0.168);
      if (i === 31) checkSkin(group);
    }
    assert.ok(speed > 4 && animal.stride - start > 1);
    assert.ok(R.gap(animal.home, animal) > 4);
    assert.equal(animal.speed, 0);
    assert.equal(geometry.attributes.position, original);
    A.release(group);
  }
});
test("foraging flocks scatter, avoid trunks and wait out a visitor before landing", () => {
  const { animals, step, group } = walk();
  const birds = animals.filter((a) => a.bird && !a.orbit);
  const source = birds[0].home;
  const flock = birds.filter((a) => R.gap(source, a) < 4);
  assert.ok(flock.length >= 2);
  const lifts = new Set();
  for (let frame = 0; frame < 515; frame++) {
    step(source.x, source.z + 2);
    for (const a of flock) {
      if (a.y > 0.1 && a.y < 0.47) lifts.add(frame);
      if (frame > 25) assert.ok(a.y > 1, "early landing");
      if (a.y < 9.6) assert.equal(R.contact(a.x, a.z, 0.8), null);
    }
  }
  assert.ok(lifts.size > 1);
  for (let i = 0; i < 343; i++) step(64, -8, 0.05);
  for (const a of flock) {
    assert.ok(R.gap(a, a.home) < 0.001);
    assert.equal(a.y, 0);
  }
  // Step onto every original perch. All roosts admit at least one safe
  // elevated circuit, including the dense trees beside the snow crossing.
  for (const a of birds) {
    if (a.flight) continue;
    for (let i = 0; i < 14; i++) step(a.x, a.z + 1, 0.05);
    assert.ok(a.flight, "unreachable launch at " + [a.x, a.z]);
  }
  A.release(group);
});
test("a moving cart stirs the wildlife and does not mutate game or merchant data", () => {
  const { view, animals, step, group } = walk();
  const a = animals.find((a) => a.species === "deer");
  const haul = Object.freeze({ x: a.x, z: a.z + 3 });
  const actors = [Object.freeze({ ...haul, speed: 1.35, haul })];
  view.game.range = Object.freeze({ convoy: { actors } });
  for (let i = 0; i < 60; i++) step(R.spawn.x, R.spawn.z);
  assert.ok(R.gap(a, a.home) > 4);
  A.release(group);
});

test("a high pass draws the remote herd at distance without frightening it", () => {
  const { view, animals, group } = walk();
  const deer = animals.find((a) => a.species === "deer");
  const { x, z } = deer.home;
  const launch = R.door(R.sites.find((p) => R.gap(deer, p) > 110));
  Object.assign(view.game.h, launch);
  const camera = (view.camera = new T.PerspectiveCamera(58, 1.6, 0.09, 160));
  camera.position.set(x, 34, z + 5);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  view.scene = { fog: { far: 88 } };
  const position = group.children[0].geometry.attributes.position;
  const seen = () => position.updateRanges.some((r) => r.start === 3 * deer.skin.first);
  W.step(view, group, 0);
  assert.ok(!seen());
  view.game.range.scout = Object.freeze({ x, y: 32, z });
  for (let j = 0; j < 24; j++) W.step(view, group, 0.04);
  assert.ok(seen() && deer.far);
  assert.equal(deer.alert, 0);
  assert.equal(deer.speed, 0);
  assert.equal(R.gap(deer, deer.home), 0);
  checkSkin(group);
  view.game.range.scout = null;
  W.step(view, group, 0);
  assert.ok(!seen());
  A.release(group);
});
