"use strict";
// Runs the actual Three geometry, packing, projection and shader callbacks.
// The canvas stand-in is for the existing embroidered flag atlas only.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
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
  FrostFlagstaff: S,
  FrostStitch: stitch,
});
const modules = [
  "daylight",
  "art",
  "contours",
  "patina",
  "town",
  "flagstaff-art",
  "waystones-art",
  "bivouac-art",
];
for (const src of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { Art, T, L } = vm.runInContext("({Art,T:Art.T,L:Art.bivouac})", context);
function prepare(level = 1) {
  const view = {
    camera: new T.OrthographicCamera(-12, 12, 8, -8, 0.1, 67),
    scene: new T.Scene(),
    game: {
      h: { x: 0, z: 5 },
      s: {
        flagstaff: { ...S.initial(), level },
        stitch: { ...stitch.initial(), on: true, dots: stitch.samples[0] },
        range: { seen: [], done: [] },
      },
      range: { taken: [] },
      time: 0,
    },
  };
  view.camera.position.set(8, 14, 19);
  view.camera.lookAt(0, 1, 5);
  const group = L.build(view);
  view.scene.add(group);
  return { view, group };
}

const styles = ["风帆帐", "松枝棚", "行商篷"];
test("all twelve shelters use one batched set of meshes, the marked footprint and an open passage", () => {
  const { view, group } = prepare();
  const v = new T.Vector3(),
    silhouettes = new Set();
  assert.equal(group.visible, false);
  assert.equal(group.children.length, 0);
  for (const [style, name] of styles.entries()) {
    const cloth = new Set();
    for (let dye = 0; dye < 4; dye++) {
      const spec = { x: -1.5, z: 3.8, angle: style + 0.573 * dye, style, dye };
      view.game.range.pitch = spec;
      L.step(view, group, 0.025);
      assert.equal(group.visible, true);
      assert.equal(group.position.x, spec.x);
      assert.equal(group.position.z, spec.z);
      assert.equal(group.rotation.y, spec.angle);
      assert.equal(group.children.length, 2);
      const tent = group.getObjectByName(name);
      assert.ok(tent && tent.getObjectByName("Brazier"));
      assert.ok(group.getObjectByName("Hunt cloth").material.map.isCanvasTexture);
      group.updateMatrixWorld(true);
      const back = group.matrixWorld.clone().invert();
      let radius = 0,
        peak = 0,
        clear = 5,
        draws = 0,
        tris = 0;
      group.traverse((mesh) => {
        if (!mesh.isMesh || mesh.userData.floorContact) return;
        draws++;
        const { attributes: p, index } = mesh.geometry;
        const count = p.position.count;
        assert.ok(mesh.userData.ownShutter);
        assert.ok(p.position.array.every(Number.isFinite) && p.normal.array.every(Number.isFinite));
        assert.ok(index.array.every((i) => i < count));
        tris += index.count / 3;
        const local = back.clone().multiply(mesh.matrixWorld);
        for (let i = 0; i < count; i++) {
          v.fromBufferAttribute(p.position, i).applyMatrix4(local);
          radius = Math.max(radius, Math.hypot(v.x, v.z));
          peak = Math.max(peak, v.y);
          if (v.y > 0.12 && Math.abs(v.x) < 0.5) clear = Math.min(clear, v.y);
        }
      });
      tent.traverse((mesh) => {
        if (!mesh.material?.isMeshStandardMaterial) return;
        const rgb = mesh.geometry.attributes.color.array;
        cloth.add(rgb.reduce((a, b) => a + b, 0).toFixed(3));
      });
      assert.ok(draws <= 10 && tris < 14500);
      assert.ok(radius > 2.2 && radius < 2.5, name + " must stay inside the reserved plot");
      assert.ok(peak > 3 && peak < 4.5);
      assert.ok(clear >= 2.59, name + " blocks the front or rear opening");
      silhouettes.add(tris);
    }
    assert.equal(cloth.size, 4, name + " needs four separate cloth dyes");
  }
  assert.equal(silhouettes.size, 3);
  Art.release(group);
});
test("trying a style preserves the saved camp and releases just the resources that changed", () => {
  const { view, group } = prepare();
  const g = view.game,
    update = () => L.step(view, group, 0.025);
  const old = Object.freeze({ x: 0, z: 4, style: 0, dye: 1, angle: -1.311 });
  g.s.range.tent = old;
  view.gl = { shadowMap: { needsUpdate: false } };
  update();
  const banner = () => group.getObjectByName("Hunting standard");
  const stitched = banner(),
    tent = group.getObjectByName(styles[0]);
  let textureReleased = 0,
    clothReleased = 0;
  stitched.getObjectByName("Hunt cloth").material.map.addEventListener("dispose", () => textureReleased++);
  tent.traverse((m) => {
    if (m.material?.isMeshStandardMaterial) m.geometry.addEventListener("dispose", () => clothReleased++);
  });
  view.gl.shadowMap.needsUpdate = false;
  g.range.pitch = { ...old };
  update();
  assert.equal(view.gl.shadowMap.needsUpdate, false);
  Object.assign(g.range.pitch, { x: -3, z: 9, angle: 1.513 });
  update();
  assert.ok(view.gl.shadowMap.needsUpdate);
  assert.equal(tent, group.getObjectByName(styles[0]));
  assert.equal(banner(), stitched);
  assert.equal(group.position.x, -3);
  g.range.pitch.style = 2;
  update();
  assert.equal(g.s.range.tent, old);
  assert.equal(tent.parent, null);
  assert.equal(clothReleased, 1);
  assert.equal(banner(), stitched);
  assert.equal(textureReleased, 0);
  const newTent = group.getObjectByName(styles[2]);
  g.s.stitch.dots = stitch.samples[1];
  update();
  assert.notEqual(banner(), stitched);
  assert.equal(textureReleased, 1);
  assert.equal(newTent, group.getObjectByName(styles[2]));
  g.range.pitch = null;
  update();
  assert.equal(group.position.x, old.x);
  assert.equal(group.rotation.y, old.angle);
  assert.ok(group.getObjectByName(styles[0]));
  g.s.flagstaff.level = 0;
  update();
  assert.equal(banner(), undefined);
  g.s.range.tent = null;
  update();
  assert.ok(!group.visible && group.children.length === 0);
  Art.release(group);
});
test("night warms the woven cloth, reduced effects freeze the hearth, and sightlines follow the rider", () => {
  const { view, group } = prepare(0),
    g = view.game;
  const update = () => L.step(view, group, 0.025);
  g.s.range.tent = { style: 1, dye: 2, x: 0.125, z: 4, angle: -0.513 };
  g.range.sun = 0.75;
  update();
  const fire = group.getObjectByName("Brazier");
  const floor = group.getObjectByName("Warm floor").material,
    day = floor.opacity;
  const shader = {
    uniforms: {},
    vertexShader: "#include <begin_vertex>\n#include <project_vertex>",
    fragmentShader: "#include <clipping_planes_fragment>\n#include <opaque_fragment>",
  };
  group.traverse((m) => {
    if (m.material?.isMeshStandardMaterial) m.material.onBeforeCompile(shader, {});
  });
  const { campWarmth, rider, pole } = shader.uniforms;
  assert.match(shader.fragmentShader, /offsetToHero/);
  assert.match(shader.fragmentShader, /campWarmth/);
  const daylight = campWarmth.value.clone(),
    footHeight = rider.value.y;
  assert.equal(pole.value.w, 0);
  const angle = fire.rotation.y;
  g.range.sun = 0.25;
  g.time += 0.71;
  update();
  assert.ok(floor.opacity > day);
  assert.ok(campWarmth.value.x > daylight.x && campWarmth.value.y > daylight.y);
  assert.notEqual(fire.rotation.y, angle);
  view.feedback = 0;
  update();
  const quiet = fire.scale.y;
  g.time += 0.413;
  g.range.ride = { mix: 1 };
  view.camera = new T.PerspectiveCamera(49.5, 1, 0.093, 180);
  view.camera.position.set(0, 3.7, 10.5);
  update();
  assert.ok(pole.value.w > 0 && rider.value.y > footHeight);
  assert.equal(fire.scale.y, quiet);
  // The orbited preview hides the hero. No fabric may disappear when
  // the lens crosses the doorway and points back through both openings.
  g.range.pitch = { ...g.s.range.tent };
  update();
  assert.equal(pole.value.w, -1);
  g.range.pitch = null;
  update();
  assert.ok(pole.value.w > 0);
  g.h.x += 85;
  update();
  assert.ok(!group.visible);
  g.h.x -= 85;
  update();
  assert.ok(group.visible);
  g.range = null;
  update();
  assert.equal(group.children.length, 0);
  Art.release(group);
});

test("a distant camp stays visible to the scout and disappears again on recall", () => {
  const { view, group } = prepare(0);
  const g = view.game;
  const tent = Object.freeze({ x: -76, z: -46, style: 1, dye: 2, angle: 1.25 });
  const h = { ...g.h };
  g.s.range.tent = tent;
  view.camera = new T.PerspectiveCamera(55, 1.6, 0.09, 180);
  view.camera.position.set(tent.x, 23, tent.z + 5);
  view.camera.lookAt(tent.x, 0, tent.z);
  L.step(view, group, 0);
  assert.ok(!group.visible);
  g.range.scout = Object.freeze({ x: tent.x, y: 21, z: tent.z });
  L.step(view, group, 0.04);
  assert.ok(group.visible && group.getObjectByName("Brazier"));
  assert.equal(group.position.x, tent.x);
  assert.equal(group.position.z, tent.z);
  g.range.scout = null;
  L.step(view, group, 0);
  assert.ok(!group.visible);
  assert.deepEqual(g.h, h);
  assert.equal(g.s.range.tent, tent);
  Art.release(group);
});
