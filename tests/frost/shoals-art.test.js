"use strict";
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const R = require("../../js/frost/reach"),
  S = require("../../js/frost/shoals");
const Art = require("./fauna-rig")(["fjord"]);
for (const file of ["river", "hills", "front-art", "highlands", "shoals-art"]) {
  const filename = path.resolve(__dirname, "../../js/frost", file + ".js");
  vm.runInNewContext(
    fs.readFileSync(filename, "utf8"),
    { FrostReach: R, FrostElevation: require("../../js/frost/elevation"), FrostWeather: require("../../js/frost/weather"), FrostShoals: S, Art },
    { filename }
  );
}
const { T, shoals: A } = Art;

const { test } = require("node:test");
const assert = require("node:assert/strict");
const B = require("../../js/frost/skiff");
function rig() {
  const top = new T.OrthographicCamera(-13, 13, 7.12, -7.12, 0.1, 105);
  const eye = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    rim = new T.DirectionalLight(),
    sky = new T.HemisphereLight();
  scene.fog = new T.Fog(0x172134, 34, 55);
  sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
  sun.shadow.camera.updateProjectionMatrix();
  const g = { h: { ...R.spawn }, time: 0, s: { range: {}, shoals: S.initial() }, range: { sun: 0 } };
  const tip = new T.Vector3(),
    view = {
      game: g,
      sun,
      rim,
      sky,
      scene,
      feedback: 2,
      software: true,
      gl: { shadowMap: { needsUpdate: true } },
      rangeSkiff: { userData: { tip } },
      camera: top,
    };
  function place(p, follow) {
    const x = (g.h.x = p.x),
      z = (g.h.z = p.z);
    const c = (view.camera = follow ? eye : top);
    c.position.set(x, follow ? 5.3 : 19, z + (follow ? 7.8 : 23));
    c.lookAt(x, 0.5, z - (follow ? 1.23 : 0));
    c.updateMatrixWorld();
  }
  place(R.spawn);
  return { view, place, g, tip };
}
function bounded(m) {
  for (const key of ["position", "normal", "color"]) {
    const v = m.geometry.attributes[key];
    if (v) assert.ok(!v.array.some((x) => !Number.isFinite(x)), key);
  }
}
test("all fish and foam stay on water, reuse buffers and release the articulated meshes", () => {
  const { view, place, g } = rig();
  const root = A.build(view),
    u = root.userData.shoals;
  const geo = u.surface.mesh.geometry;
  const pos = geo.attributes.position;
  const q = new T.Matrix4(),
    centre = new T.Vector3();
  const sample = new Set();
  let peak = 0,
    most = 0;
  for (const p of S.sites) {
    for (let j = 0; j < 70; j++) {
      place(p, j % 2 === 0);
      g.time += 1.762;
      g.range.sun = (g.time / 1260) % 1;
      A.step(view, root, 1.762);
      const school = u.batches[S.fishAt(g, p)];
      sample.add(school.name);
      assert.ok(school?.visible && school.count >= 5);
      assert.equal(u.surface.mesh.geometry, geo);
      assert.equal(geo.attributes.position, pos);
      assert.ok(geo.drawRange.count > 0 && geo.drawRange.count < geo.index.count);
      assert.ok(!u.bob.visible);
      peak = Math.max(peak, geo.drawRange.count);
      let calls = 1;
      for (const m of u.batches) {
        if (!m?.visible) continue;
        calls++;
        assert.equal(m.geometry.attributes.pose.itemSize, 4);
        assert.ok(!m.geometry.attributes.pose.array.some((x) => !Number.isFinite(x)));
        for (let n = 0; n < m.count; n++) {
          m.getMatrixAt(n, q);
          centre.setFromMatrixPosition(q);
          assert.ok(q.determinant() > 0);
          assert.ok(R.water(centre.x, centre.z) < -0.39, p.name);
          assert.ok(!R.bridge(centre.x, centre.z));
        }
      }
      most = Math.max(most, calls);
    }
  }
  assert.equal(sample.size, S.species.length);
  assert.ok(peak < geo.index.count * 0.72);
  assert.ok(most <= 4);
  const watched = new Set();
  root.traverse((m) => {
    if (m.geometry) bounded(m);
    if (!m.isInstancedMesh) return;
    watched.add(m);
    m.addEventListener("dispose", () => watched.delete(m));
  });
  assert.equal(watched.size, 7);
  place({ x: 0, z: -6 }, false);
  A.step(view, root, 0.04);
  assert.ok(!u.surface.mesh.visible && !u.batches.some((m) => m.visible));
  Art.release(root);
  assert.equal(watched.size, 0);
});
test("each live knot seats on the moving rod in both cameras through landing and cancellation", () => {
  const { view, g, tip, place } = rig();
  const root = A.build(view),
    u = root.userData.shoals;
  const mesh = u.surface.mesh;
  const pos = mesh.geometry.attributes.position;
  const mid = new T.Vector3(),
    v = new T.Vector3();
  const q = new T.Matrix4();
  for (const id of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    const p = S.sites[id];
    place(p, id % 2 === 1);
    g.range.skiff = B.create({ water: p, angle: 0.191 * id });
    g.range.sun = 0;
    view.feedback = id === 8 ? 0 : 2;
    assert.ok(S.press(g));
    const a = g.range.angling;
    const phases = new Set();
    let count;
    let tally = 0;
    for (let frame = 0; frame < 480 && g.range.angling; frame++) {
      const dt = 1 / 31;
      g.time += dt;
      if (S.step(g, dt)) tally++;
      tip.set(
        p.x + Math.sin(a.angle) * 1.56,
        1.83 + 0.29 * Math.cos(frame * 0.28),
        p.z + Math.cos(a.angle) * 1.56
      );
      A.step(view, root, dt);
      if (!g.range.angling || a.phase === "turn" || a.time < 0.11) continue;
      if (!phases.has(a.phase)) bounded(mesh);
      const live = u.batches.reduce((sum, m) => sum + m.count, 0);
      count ??= live;
      assert.equal(live, count, "the fish at the bait must come from the school");
      phases.add(a.phase);
      assert.ok(u.bob.visible);
      assert.ok(u.tip.distanceTo(tip) < 1e-9);
      assert.ok(Number.isFinite(u.hook.distanceTo(tip)) && u.hook.distanceTo(tip) < 9);
      if (a.phase === "fight" || a.phase === "show" || a.phase === "lift") {
        // The line is emitted last. Its first vertex pair straddles
        // the tip eye, and the final pair straddles the fish's mouth.
        const end = (mesh.geometry.drawRange.count * 2) / 3;
        const at = (i) => mid.fromBufferAttribute(pos, i).lerp(v.fromBufferAttribute(pos, i + 1), 0.5);
        assert.ok(at(end - 4 * 22).distanceTo(tip) < 0.00002);
        assert.ok(at(end - 2).distanceTo(u.hook) < 0.00002);
        assert.ok(at(end - 4 * 12).distanceTo(u.bob.position) < 0.00002);
        const m = u.batches[a.fish];
        m.getMatrixAt(m.count - 1, q);
        const lip = v.set(0, 0, 0.497).applyMatrix4(q);
        assert.ok(lip.distanceTo(u.hook) < 0.00002);
      }
    }
    assert.equal(tally, 1);
    assert.deepEqual([...phases], ["cast", "wait", "bite", "fight", "lift", "show"]);
    assert.ok(!u.bob.visible && !u.cast);
    S.press(g);
    S.step(g, 2);
    A.step(view, root, 0.02);
    assert.ok(u.bob.visible);
    S.cancel(g);
    A.step(view, root, 0.02);
    assert.ok(!u.bob.visible && !u.cast);
  }
  Art.release(root);
});
test("oars and hull clear offshore cliffs at the chart's outer depth limit", () => {
  const { view } = rig();
  const group = Art.highlands.build(view);
  const cliffs = group.userData.highlands.chunks.flatMap((c) => c.shoals);
  assert.ok(cliffs.length > 65);
  for (const { x, z, radius } of cliffs) {
    const rho = Math.hypot(x / 117, z / 98);
    assert.ok((rho - 1.19) * 98 > 3.25 + 1.55 * radius);
    assert.ok(!B.wet(x, z));
  }
  Art.release(group);
  view.sun.shadow.dispose();
});

test("school ripples follow a high scout across the island without casting or moving the boat", () => {
  const { view, place, g } = rig();
  const root = A.build(view);
  const u = root.userData.shoals;
  const home = { ...g.h };
  const sweep = (p) => {
    place(p, true);
    Object.assign(g.h, home);
    g.range.scout = Object.freeze({ x: p.x, z: p.z, y: 32 });
    view.camera.position.set(p.x, 35, p.z + 5.6);
    view.camera.lookAt(p.x, 0, p.z);
    view.camera.updateMatrixWorld();
    A.step(view, root, 0.04);
  };
  const batch = new T.Matrix4();
  const site = S.sites[12];
  sweep(site);
  const school = u.batches[S.fishAt(g, site)];
  assert.ok(school.visible && school.count >= 5 && u.surface.mesh.visible);
  school.getMatrixAt(0, batch);
  assert.ok(Math.abs(batch.elements[14] - site.z) < 3);
  assert.ok(!u.bob.visible && !g.range.angling);
  assert.deepEqual(g.h, home);
  sweep({ x: 0, z: -6 });
  assert.ok(!u.surface.mesh.visible && !u.batches.some((b) => b.visible));
  g.range.scout = null;
  place(home, true);
  A.step(view, root, 0);
  assert.ok(u.surface.mesh.visible);
  Art.release(root);
});
