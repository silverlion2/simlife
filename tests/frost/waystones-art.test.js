"use strict";
// Runs the actual Three geometry, packing, projection and shader callbacks.
// The canvas stand-in is for the existing embroidered flag atlas only.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const R = require("../../js/frost/reach");
const S = require("../../js/frost/flagstaff");
const stitch = require("../../js/frost/stitch");
const createElement = () => ({
  getContext: () =>
    new Proxy(
      {
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    ),
});
const context = vm.createContext({
  console,
  AbortController,
  document: { createElement },
  Path2D: class {},
  FrostReach: R,
  FrostFlagstaff: S,
  FrostStitch: stitch,
});
const modules = ["daylight", "art", "contours", "patina", "town", "flagstaff-art", "waystones-art"];
for (const src of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { Art, T, L } = vm.runInContext("({Art,T:Art.T,L:Art.waystones})", context);
function prepare(level = 1) {
  const view = {
    camera: new T.OrthographicCamera(-12, 12, 8, -8, 0.1, 67),
    scene: new T.Scene(),
    game: {
      h: { ...R.spawn },
      s: {
        flagstaff: { ...S.initial(), level },
        stitch: { ...stitch.initial(), on: true, dots: stitch.samples[0] },
        range: { seen: [], done: [] },
      },
      range: { taken: [] },
      time: 0,
    },
  };
  view.camera.position.set(8, 14, 66);
  view.camera.lookAt(0, 1, 55);
  const group = L.build(view);
  view.scene.add(group);
  return { view, group };
}
function approach(view, group, p, dt = 0.025) {
  const h = R.door(p);
  view.game.h = h;
  view.camera.position.set(h.x + 6 * Math.sin(p.angle), 3, h.z + 6 * Math.cos(p.angle));
  view.camera.lookAt(h.x, 1, h.z);
  view.game.time += dt;
  L.step(view, group, dt);
  return group.children[p.id];
}

test("every landmark shares its footprint and orientation with its traversable site", () => {
  const { view, group } = prepare();
  const v = new T.Vector3(),
    turns = new Set();
  let total = 0;
  assert.equal(group.children.length, R.sites.length);
  group.updateMatrixWorld(true);
  for (const site of R.sites) {
    const item = group.children[site.id];
    const back = item.matrixWorld.clone().invert();
    assert.equal(item.name, site.name);
    assert.equal(item.position.x, site.x);
    assert.equal(item.position.z, site.z);
    assert.equal(item.rotation.y, site.angle);
    assert.ok(!R.free(site.x, site.z));
    const dock = R.door(site);
    assert.ok(R.free(dock.x, dock.z));
    let top = 0,
      ground = 0,
      triangles = 0;
    item.traverse((m) => {
      if (!m.isMesh || m.userData.floorContact) return;
      assert.ok(m.userData.ownShutter);
      const geom = m.geometry;
      const local = back.clone().multiply(m.matrixWorld);
      const p = geom.attributes.position;
      const n = geom.attributes.normal;
      assert.ok(p.array.every(Number.isFinite) && n.array.every(Number.isFinite));
      assert.ok(geom.index.array.every((i) => i < p.count));
      triangles += geom.index.count / 3;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(local);
        top = Math.max(top, v.y);
        if (v.y < 2.03) ground = Math.max(ground, Math.hypot(v.x, v.z));
      }
    });
    assert.ok(ground <= site.r + 0.001, site.name + " geometry overhangs the collision surface");
    assert.ok(ground > 0.73 * site.r, site.name + " lacks a visible footing");
    assert.ok(top > 0.4 && top < 14);
    assert.ok(triangles > 270 && triangles < 15000);
    total += triangles;
    if (site.kind === "inn" || site.kind === "ruin" || site.kind === "roost") turns.add(triangles);
  }
  assert.equal(turns.size, 9);
  assert.ok(total < 120000);
  Art.release(group);
});

test("return visits use the live beacon, cache, tablet, and harvest state", () => {
  const { view, group } = prepare(0),
    { game: g } = view;
  assert.equal(group.getObjectByName("Hunt cloth"), undefined);
  for (const p of R.sites) {
    const { id, kind } = p;
    const item = approach(view, group, p);
    assert.ok(item.visible, p.name);
    assert.ok(group.children.filter((c) => c.visible).length < 12);
    const part = (n) => item.getObjectByName(n);
    if (kind === "cairn") {
      assert.ok(!part("Read inscription").visible);
      assert.ok(part("Oath shard").visible);
    }
    if (kind === "cache") assert.equal(Math.abs(part("Hinged lid").rotation.x), 0);
    if (kind === "watch" || kind === "inn") {
      const cold = [];
      item.traverse((o) => {
        if (o.name === "Brazier" && !o.visible) cold.push(o);
      });
      assert.equal(cold.length, 1);
      if (kind === "inn") assert.ok(!part("Beacon glass").visible);
      else assert.ok(part("Banked coals").visible);
    }
    if (kind === "herb") assert.ok(part("Harvest").visible);
    g.s.range.seen[id] = true;
    g.s.range.done[id] = true;
    g.range.taken[id] = true;
    const before = structuredClone(g.s);
    approach(view, group, p, 0.51);
    assert.deepEqual(g.s, before);
    if (kind === "cairn") {
      assert.ok(part("Read inscription").visible);
      assert.ok(!part("Oath shard").visible);
    }
    if (kind === "watch" || kind === "inn") {
      const flames = [];
      item.traverse((o) => {
        if (o.name === "Brazier") flames.push(o.visible);
      });
      assert.ok(flames.length && flames.every(Boolean));
      if (kind === "inn") assert.ok(part("Beacon glass").visible);
      else assert.ok(!part("Banked coals").visible);
    }
    if (kind === "cache") {
      assert.ok(part("Hinged lid").rotation.x < -1.68);
      assert.ok(!part("Buried gold").visible);
    }
    if (kind === "herb") {
      assert.ok(!part("Harvest").visible);
      g.range.taken = [];
      approach(view, group, p);
      assert.ok(part("Harvest").visible);
    }
  }
  Art.release(group);
});

test("a perspective cutaway follows the wearer, and releasing it leaves the town's materials intact", () => {
  const shared = [Art.alloy(1).material, Art.tile(0).material, Art.lit(1).material, Art.orchard];
  const hooks = shared.map((m) => m.onBeforeCompile);
  let disposed = 0;
  const record = () => disposed++;
  const borrowed = [...shared, Art.haze, Art.contact, ...Art.maps];
  for (const surface of borrowed) surface.addEventListener("dispose", record);
  const { view, group } = prepare();
  const cloth = group.getObjectByName("Hunt cloth");
  let atlas = 0;
  cloth.material.map.addEventListener("dispose", () => atlas++);
  const surface = {
    uniforms: {},
    vertexShader: "#include <project_vertex>",
    fragmentShader: "#include <clipping_planes_fragment>",
  };
  cloth.material.onBeforeCompile(surface, {});
  assert.match(surface.fragmentShader, /vReach/);
  const { rider, pole } = surface.uniforms;
  for (const site of R.sites) {
    const item = group.children[site.id];
    item.traverse((m) => {
      if (!m.isMesh || m.userData.floorContact) return;
      // Even ankle-high pickups need a cutaway in the lowest pursuit pose.
      assert.ok(m.material.customProgramCacheKey().startsWith("waystone/"));
      if (m.material.map && m !== cloth) assert.ok(borrowed.includes(m.material.map));
    });
  }
  assert.equal(pole.value.w, 0);
  view.camera = new T.PerspectiveCamera(59, 1, 0.05, 100);
  approach(view, group, R.sites[1]);
  assert.ok(pole.value.w > 0);
  assert.equal(rider.value.x, view.game.h.x);
  assert.equal(rider.value.z, view.game.h.z);
  assert.ok(!group.children[0].visible);
  const m = cloth.material;
  Art.release(group);
  for (const surface of borrowed) surface.removeEventListener("dispose", record);
  assert.equal(disposed, 0);
  assert.equal(atlas, 1);
  assert.ok(!shared.includes(m));
  for (let i = 0; i < shared.length; i++) assert.equal(shared[i].onBeforeCompile, hooks[i]);
});

test("reduced feedback leaves smoke off and stops turning vanes when a site returns into view", () => {
  const { view, group } = prepare(0);
  const mast = R.sites.find((p) => p.kind === "roost");
  const lodge = R.sites.find((p) => p.kind === "inn" && p.zone === 1);
  const falcon = approach(view, group, mast).getObjectByName("Falcon vane");
  const before = falcon.rotation.y;
  approach(view, group, mast, 1.58);
  assert.notEqual(falcon.rotation.y, before);
  view.feedback = 0;
  approach(view, group, mast);
  const still = falcon.rotation.y;
  const smith = approach(view, group, lodge);
  assert.equal(smith.getObjectByName("Flue smoke").material.opacity, 0);
  approach(view, group, mast, 8);
  assert.equal(falcon.rotation.y, still);
  Art.release(group);
});
