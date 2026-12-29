"use strict";
// Static and animated shore contracts use the production geometry.
// The companion headland-rigs.js covers the two real WebGL material paths.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model"),
  S = require("../../js/frost/flagstaff");
const createElement = () => ({
  getContext: () =>
    new Proxy(
      {
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) }
    ),
});
const ctx = vm.createContext({
  console,
  AbortController,
  document: { createElement },
  Path2D: class {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    arc() {}
  },
  Frost: F,
  FrostFlagstaff: S,
});
const parts = ["daylight", "art", "contours", "fjord", "paving", "flagstaff-art", "headland"];
for (const src of ["vendor/three-180.min", ...parts.map((part) => "js/frost/" + part)]) {
  const file = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const { Art, T, A } = vm.runInContext("({Art, T: Art.T, A: Art.headland})", ctx);

function setup(software = false) {
  const s = F.initial(Date.now());
  Object.assign(s, { wins: [1, 1, 1], best: 1 });
  Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7 });
  const game = new F.World(s);
  assert(game.enterGale(1, 0, [0, 1]));
  const before = JSON.stringify({ s, h: game.h, boss: game.gale.owner });
  Art.configure(software);
  const headland = A.scene(game),
    scene = new T.Scene();
  const view = {
    software,
    game,
    headland,
    scene,
    feedback: 1,
    quality: "fine",
    t: 0,
    sky: new T.HemisphereLight(),
    rim: new T.DirectionalLight(),
    sun: new T.DirectionalLight(),
  };
  scene.background = new T.Color();
  scene.fog = new T.Fog(0x202439, 34, 55);
  scene.add(headland, view.sky, view.rim, view.sun);
  A.light(view, (x, y, z, color, intensity, distance) => {
    const light = new T.PointLight(color, intensity, distance);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  });
  A.step(view, 0);
  scene.updateMatrixWorld(true);
  function finish() {
    Art.release(scene);
    assert.equal(JSON.stringify({ s, h: game.h, boss: game.gale.owner }), before);
  }
  return { view, finish };
}

// Clip every triangle to y>0 before measuring its projection. Looking only
// at vertices misses beams or tethers spanning the circular play space.
function clearance(tri, slope) {
  const polygon = [];
  for (let i = 0; i < 3; i++) {
    const a = tri[i],
      b = tri[(i + 1) % 3];
    const s = a.y > 1e-5;
    if (s) polygon.push(a);
    if (s !== b.y > 1e-5) polygon.push(a.clone().lerp(b, (1e-5 - a.y) / (b.y - a.y)));
  }
  let min = Infinity,
    lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length];
    const x = a.x,
      z = a.z - a.y * slope,
      dx = b.x - x,
      dz = b.z - b.y * slope - z;
    const t = Math.max(0, Math.min(1, -(x * dx + z * dz) / Math.max(1e-12, dx * dx + dz * dz)));
    min = Math.min(min, Math.hypot(x + t * dx, z + t * dz));
    const cross = x * dz - z * dx;
    lo = Math.min(lo, cross);
    hi = Math.max(hi, cross);
  }
  return polygon.length && (lo > 1e-10 || hi < -1e-10) ? 0 : min;
}

test("the engraved surface is level and the complete court stays open from above", () => {
  const { view: v, finish } = setup();
  const ground = v.scene.getObjectByName("Whale compass");
  assert(ground.userData.solidGround && ground.receiveShadow);
  const points = ground.geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    assert(Math.abs(points.getY(i)) < 1e-5);
    if (i) assert(Math.hypot(points.getX(i), points.getZ(i)) > 10.9);
  }
  const tri = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  let triangles = 0,
    draws = 0,
    floor = Infinity,
    projection = Infinity;
  v.scene.traverse((m) => {
    if (!m.isMesh) return;
    draws++;
    const g = m.geometry;
    for (const part of Object.values(g.attributes)) assert(part.array.every(Number.isFinite), m.name);
    const n = g.index?.count ?? g.attributes.position.count;
    triangles += (n / 3) * (g.instanceCount ?? 1);
    if (m.material.transparent || m === ground) return;
    for (let i = 0; i < n; i += 3) {
      for (const [j, p] of tri.entries()) {
        p.fromBufferAttribute(g.attributes.position, g.index?.getX(i + j) ?? i + j).applyMatrix4(
          m.matrixWorld
        );
      }
      floor = Math.min(floor, clearance(tri, 0));
      projection = Math.min(projection, clearance(tri, 23 / 18.23));
    }
  });
  assert(floor > 10.7 && projection > 10.7, "obstruction at " + [floor, projection]);
  assert(triangles > 28000 && triangles < 54000 && draws <= 18, "geometry budget " + [triangles, draws]);
  finish();
});

test("all three standards respond to one sea clock and reduced feedback leaves no live rain", () => {
  for (const software of [false, true]) {
    const { view: v, finish } = setup(software);
    const { u, live, rain } = v.headland.userData;
    const sky = A.backdrop(v.game);
    v.scene.add(sky);
    assert(live.parent === (software ? v.scene : v.headland));
    const standards = live.getObjectByName("Three storm-worn pennants");
    assert.deepEqual([...new Set(standards.geometry.attributes.badge.array)], [0, 1, 2]);
    assert(standards.material.uniforms.clock === u.clock);
    assert(v.scene.getObjectByName("Undercliff surf").material.uniforms.storm === u.storm);
    assert(v.scene.getObjectByName("Breaking spindrift").material.uniforms.clock === u.clock);
    const inventories = [];
    for (const texture of [u.salt, standards.material.uniforms.cloth, sky.userData.air.grain]) {
      texture.value.addEventListener("dispose", () => inventories.push(texture));
    }
    let objects = 0,
      faces = 0,
      disposed = 0;
    v.scene.traverse((o) => {
      objects++;
      if (o.isMesh) {
        faces++;
        o.geometry.addEventListener("dispose", () => disposed++);
      }
    });
    const dawn = v.rim.color.clone();
    for (let stage = 0; stage < 3; stage++) {
      v.game.gale.phase = stage;
      for (let j = 0; j < 240; j++) {
        v.t += 1 / 30;
        A.step(v, 1 / 30);
        sky.userData.advance(v.t);
      }
      assert.equal(u.clock.value, v.t);
      assert(Math.abs(u.storm.value - stage / 2) < 0.001);
      assert.equal(rain.visible, stage > 0);
      assert(v.scene.fog.color.equals(u.air.value));
    }
    assert(!v.rim.color.equals(dawn));
    v.quality = "fast";
    A.step(v, 0);
    assert(!rain.visible);
    v.quality = "fine";
    v.feedback = 0;
    v.t += 3;
    A.step(v, 1);
    assert.equal(u.clock.value, 0);
    assert(!rain.visible);
    v.scene.traverse(() => objects--);
    assert.equal(objects, 0);
    finish();
    assert.equal(disposed, faces);
    assert.equal(inventories.length, 3);
  }
});
