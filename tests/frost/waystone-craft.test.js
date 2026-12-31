"use strict";
// Measure every moving vertex of all fifteen finds. A closed chest
// alone misses the swept back corner, and a harvested plant still
// has to leave an identifiable, grounded patch.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = require("../../js/frost/reach");
const sites = R.sites.filter((p) => p.kind === "cache" || p.kind === "herb");

function models() {
  const ctx = vm.createContext({
    console, AbortController, FrostReach: { ...R, sites },
    document: { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) },
  });
  const files = ["daylight", "art", "contours", "town", "waystones-art"];
  for (const src of ["vendor/three-180.min", ...files.map((f) => "js/frost/" + f)]) {
    const filename = path.resolve(__dirname, "../..", src + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
  }
  return vm.runInContext("Art", ctx);
}

test("chest joints, flower spikes, fractured ore and pearls fit their sites throughout the animation", () => {
  const Art = models(), T = Art.T;
  const view = {
    scene: new T.Scene(), camera: new T.PerspectiveCamera(),
    game: {
      h: { ...R.spawn }, time: 0, range: { taken: [] },
      s: { range: { seen: [], done: [] } },
    },
  };
  const world = Art.waystones.build(view);
  assert.equal(world.children.length, 15);
  view.scene.add(world);
  const v = new T.Vector3(), back = new T.Matrix4(), local = new T.Matrix4();
  const silhouettes = new Set();
  let triangles = 0, draws = 0;
  for (const root of world.children) {
    const site = R.sites[root.userData.site];
    const { id, name, zone } = site, chest = site.kind === "cache";
    const part = root.getObjectByName(chest ? "Hinged lid" : "Harvest");
    const extra = chest && root.getObjectByName("Buried gold");
    assert.ok(part && (!chest || extra), name);
    view.game.h = R.door(site);
    view.camera.position.set(site.x + 1, 1, site.z + 2);
    view.camera.lookAt(site.x, 0.42, site.z);
    function tick(dt) {
      view.game.time += dt;
      Art.waystones.step(view, world, dt);
      root.updateMatrixWorld(true);
      back.copy(root.matrixWorld).invert();
      assert.ok(root.visible);
    }
    tick(0);
    const moving = new Set(part.children);
    let meshes = 0, craft = 0, base = 0, height = 0;
    root.traverse((mesh) => {
      if (!mesh.isMesh || mesh.userData.floorContact) return;
      const g = mesh.geometry;
      assert.ok(mesh.userData.ownShutter && g.attributes.color.array.every(Number.isFinite));
      meshes++;
      const n = g.index.count / 3;
      if (moving.has(mesh)) craft += n;
      else if (!extra || mesh.parent !== extra) base += n;
      triangles += n;
    });
    draws += meshes;
    assert.ok(meshes <= (chest ? 6 : zone ? 3 : 4), name + " draw count");
    assert.ok(craft >= (chest ? 900 : zone ? 420 : 1300), name + " missing detail");
    assert.ok(base >= (chest ? 800 : zone === 2 ? 1200 : 400), name + " missing remnants");
    // Every regional pair has its own construction, not just a recolour.
    silhouettes.add([chest, zone, base, craft].join("/"));
    let previous = 0, sweep = 0, depth = 1;
    for (let frame = 0; frame <= 32; frame++) {
      if (frame) {
        view.game.s.range.done[id] = true;
        tick(chest ? 1 / 44 : 0.1);
      }
      if (chest) {
        assert.ok(-part.rotation.x >= previous && -part.rotation.x <= 1.875, name + " hinge");
        assert.equal(extra.visible, !frame);
        previous = -part.rotation.x;
      }
      for (const mesh of moving) {
        if (!mesh.isMesh) continue;
        local.multiplyMatrices(back, mesh.matrixWorld);
        const p = mesh.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) {
          v.fromBufferAttribute(p, k).applyMatrix4(local);
          sweep = Math.max(sweep, Math.hypot(v.x, v.z));
          depth = Math.min(depth, v.y);
          height = Math.max(height, v.y);
          // Check the hanging escutcheon as it clears the front rail.
          if (chest && v.y < 0.645 && v.z > 0.2) assert.ok(v.z > 0.324, name + " buried latch " + v.z);
        }
      }
    }
    assert.ok(sweep <= site.r, name + " swept beyond collision circle " + sweep);
    assert.ok(depth > 0.032 && height < 1.61, name + " ground contact " + depth);
    if (chest) {
      assert.ok(previous > 1.86 && height > 1.279, "lid did not open");
      assert.ok(depth > 0.342, "lock crossed base");
    } else {
      if (zone === 2) assert.ok(depth >= 0.187 && depth < 0.202, "floating pearl");
      view.game.range.taken[id] = true;
      tick(0);
      assert.equal(part.visible, false, "harvest did not detach");
      view.game.range.taken[id] = false;
      tick(0);
      assert.equal(part.visible, true, "harvest did not return");
    }
  }
  assert.equal(silhouettes.size, 15);
  assert.ok(triangles < 39500 && draws <= 66, JSON.stringify({ triangles, draws }));
  Art.release(world);
});
