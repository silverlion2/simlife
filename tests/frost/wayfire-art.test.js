"use strict";
// Exercise the actual models and live gameplay timeline. The banner's
// own geometry is irrelevant to the lamp's mounting, clocks and disposal.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const { world, B } = require("./hunt-fixture");
const W = require("../../js/frost/wayfire");
const Tour = require("../../js/frost/tour");
const Art = require("./fauna-rig")([]);
const { T } = Art,
  env = vm.createContext({ Art, FrostWayfire: W });
for (const name of ["effects", "wayfire-art"]) {
  const filename = require.resolve("../../js/frost/" + name);
  vm.runInContext(fs.readFileSync(filename, "utf8"), env, { filename });
}
const A = vm.runInContext("FrostWayfireArt", env);
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + " vs " + b);
const same = (p, q) => {
  near(p.x, q.x);
  near(p.z, q.z);
};
function mount(zone = 0, school = 0, quality = "fast", feedback = 2) {
  const { g, s } = world();
  s.wins = [1, 1, 1];
  s.best = 1;
  Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7 });
  assert(zone === 3 ? g.enterGale(1, school, [0, 1]) : g.enterMoot(zone, 1, school));
  const scene = new T.Scene(),
    battleflag = { root: new T.Group() };
  scene.add(battleflag.root);
  const v = { game: g, quality, feedback, scene, battleflag };
  A.mount(v);
  assert.equal(battleflag.root.children.length, 0);
  assert(Tour.practice(g, zone));
  A.mount(v);
  const r = battleflag.wayfire;
  A.mount(v);
  assert.equal(battleflag.root.children.length, 1);
  assert.equal(r.root.parent, battleflag.root);
  assert.equal(g.moot.tour.wisp, null);
  const step = (seconds = 0) => {
    while (seconds > 1e-9) {
      const dt = Math.min(seconds, 1 / 45);
      g.step(dt);
      seconds -= dt;
    }
    A.update(v);
    scene.updateMatrixWorld(true);
  };
  step();
  return { g, r, v, step };
}
function geometry(root) {
  const meshes = [];
  root.traverse((o) => {
    if (o.material) meshes.push(o);
  });
  return meshes;
}
function measure(r) {
  let calls = 0,
    faces = 0;
  r.root.traverseVisible((o) => {
    assert(o.matrixWorld.elements.every(Number.isFinite));
    if (!o.material) return;
    assert(!o.castShadow && !o.receiveShadow);
    assert(o.material.opacity >= 0 && o.material.opacity <= 1);
    calls++;
    faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return { calls, faces };
}
function pose(r) {
  r.root.updateMatrixWorld(true);
  const out = [];
  r.root.traverseVisible((o) => {
    if (o.material) out.push([o.name, ...o.matrixWorld.elements, o.material.opacity]);
  });
  return out;
}

test("four regional lanterns have distinct silhouettes at both detail levels and retain static F3 buffers", () => {
  for (const quality of ["fast", "fine"]) {
    const counts = new Set();
    for (const zone of [0, 1, 2, 3])
      for (const school of [0, 1, 2]) {
        const { g, v, r, step } = mount(zone, school, quality);
        const p = W.current(g);
        same(r.source.position, p);
        same(r.spark.position, p);
        same(r.well.position, p);
        const size = new T.Box3().setFromObject(r.source).getSize(new T.Vector3());
        assert(size.x > 1 && size.x < 1.7 && size.y > 1.48 && size.y < 1.82);
        const meshes = geometry(r.root),
          shapes = meshes.map((o) => o.geometry);
        const idle = measure(r);
        counts.add(idle.faces);
        assert(idle.calls <= 6);
        assert(B.cast(g, p));
        step(0.286);
        assert(r.root.visible && r.charge.visible);
        const peak = measure(r);
        assert(peak.calls <= 8);
        assert(peak.faces <= (quality === "fast" ? 1700 : 2300));
        for (const [i, o] of meshes.entries()) {
          assert.equal(o.geometry, shapes[i]);
          for (const attr of Object.values(o.geometry.attributes)) {
            if (attr.isInterleavedBufferAttribute) continue;
            assert.equal(attr.usage, T.StaticDrawUsage);
            assert.equal(attr.version, 0);
            assert(attr.array.every(Number.isFinite));
          }
        }
        const disposed = new Set();
        for (const o of meshes)
          if (!o.isSprite) o.geometry.addEventListener("dispose", () => disposed.add(o));
        Art.release(v.battleflag.root);
        assert.equal(v.scene.children.length, 0);
        assert.equal(disposed.size, meshes.filter((o) => !o.isSprite).length);
      }
    assert.equal(counts.size, 4);
  }
});

test("the spark lifts off, points at the grounded flag, then detaches from the moving hero", () => {
  const { g, r, step } = mount(0, 0);
  const p = W.current(g),
    target = { x: -2, z: 0 };
  assert(B.cast(g, target));
  step(0.46);
  assert(r.source.visible && !r.guide.visible);
  g.direction(p.x - g.h.x, p.z - g.h.z);
  g.use(4);
  step(0.167);
  assert(r.spark.position.y > 2.1);
  assert(r.guide.visible);
  g.direction(0, 0);
  step(0.293);
  const w = W.current(g);
  assert(w.take !== null && !w.lit);
  assert(!r.source.visible && !r.well.visible);
  assert(r.guide.visible);
  same(r.guide.position, g.h);
  near(r.guide.rotation.y, Math.atan2(target.x - g.h.x, target.z - g.h.z));
  assert(Math.abs(r.spark.position.x - g.h.x) < 0.6);
  g.direction(target.x - g.h.x, target.z - g.h.z);
  step(0.572);
  assert(w.lit && !r.guide.visible && r.charge.visible);
  const pos = r.spark.position.clone();
  g.h.x += 1;
  step();
  assert(r.spark.position.equals(pos));
  same(r.charge.position, target);
  near(r.charge.rotation.y, w.lit.angle);
});

test("repeated draws, a past and future pose, and a return to the live frame render the same transforms", () => {
  for (const school of [0, 1, 2]) {
    const { g, r, step } = mount(0, school, "fine");
    const mark = W.current(g);
    assert(B.cast(g, mark));
    step(0.342);
    const w = W.current(g);
    const t = w.age,
      live = pose(r);
    step();
    assert.deepEqual(pose(r), live);
    if (school === 1) same(r.charge.position, g.h);
    if (school === 2) {
      const [first, next] = w.lit.targets;
      assert(r.fork.visible);
      same(r.fork.position, first);
      near(r.fork.scale.z, Math.hypot(first.x - next.x, first.z - next.z));
      near(r.charge.scale.z, Math.hypot(w.lit.x - first.x, w.lit.z - first.z));
    }
    // Repose from snapshots, including before there was a flag.
    g.moot.tour.wisp = mark;
    step();
    assert(r.source.visible && !r.charge.visible && !r.fork?.visible);
    g.moot.tour.wisp = w;
    w.age += 1;
    step();
    assert(!r.root.visible);
    w.age = t;
    step();
    assert.deepEqual(pose(r), live);
    assert.equal(g.moot.tour.lights, 1);
    g.moot.draft = [0, 1];
    step();
    assert(!r.root.visible);
  }
});

test("minimum feedback keeps the marker and delivery while suppressing bob, motes and pulsing glare", () => {
  const { g, r, step } = mount(3, 1, "fast", 0);
  const initial = pose(r);
  assert(!r.ash.visible && r.well.visible && r.glow.visible);
  step(0.25);
  assert.deepEqual(pose(r), initial);
  assert(B.cast(g, W.current(g)));
  step(0.275);
  assert(!r.ash.visible && !r.source.visible);
  assert(r.charge.visible && r.charge.material.opacity < 0.4);
  step(0.76);
  assert(!r.root.visible);
});

test("the shoulder camera only adds a local bearing when the player has left a lamp behind", () => {
  const { g, r, step, v } = mount(1, 2);
  const w = W.current(g);
  v.chase = {};
  step(0.025);
  assert(!r.guide.visible);
  g.direction(g.h.x - w.x, g.h.z - w.z);
  g.use(4);
  step(0.21);
  assert(r.guide.visible);
  same(r.guide.position, g.h);
  near(r.guide.rotation.y, Math.atan2(w.x - g.h.x, w.z - g.h.z));
  v.chase = null;
  step();
  assert(!r.guide.visible);
});
