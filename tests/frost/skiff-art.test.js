"use strict";
// Run the boat without a pilot. The desktop skiff-rigs check adds the equipped warrior.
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
const modules = [
  "daylight",
  "art",
  "contours",
  "patina",
  "town",
  "flagstaff-art",
  "waystones-art",
  "skiff-art",
];
for (const src of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { Art, T, L } = vm.runInContext("({Art,T:Art.T,L:Art.skiff})", context);
const B = require("../../js/frost/skiff");
function launch() {
  const s = {
    shoals: { paint: 0 },
    flagstaff: { ...S.initial(), level: 1 },
    stitch: { ...stitch.initial(), on: true, dots: stitch.samples[0] },
  };
  const h = { x: -60, z: -99 },
    b = B.create({ water: h, angle: Math.PI / 2 });
  const splash = [];
  const g = {
    s,
    h,
    range: { skiff: null, sun: 0.75 },
    time: 0,
    emit(name, data) {
      splash.push([name, data.right, data.force]);
    },
  };
  const view = { game: g, feedback: 2 },
    group = L.build(view);
  function tick(dt = 1 / 60) {
    g.time += dt;
    L.step(view, group, dt);
  }
  return { s, g, b, view, group, tick, splash, find: (n) => group.getObjectByName(n) };
}
test("building a dry scene stays lazy, and repainting keeps the player's cloth and water history", () => {
  const { group, g, s, b, tick, find } = launch();
  tick();
  assert.ok(!group.visible && !group.children.length);
  g.range.skiff = b;
  tick();
  assert.ok(group.visible);
  const cloth = find("Hunt cloth"),
    wash = find("Wake and blade pools"),
    skin = find("Clinker planking");
  const pigment = cloth.material.map;
  let looms = 0,
    surfaces = 0;
  pigment.addEventListener("dispose", () => looms++);
  skin.children.find((o) => o.isMesh).geometry.addEventListener("dispose", () => surfaces++);
  assert.equal(group.position.y, -0.4);
  const box = new T.Box3();
  for (const m of skin.children)
    if (m.isMesh) box.union(new T.Box3().setFromBufferAttribute(m.geometry.attributes.position));
  const size = box.getSize(new T.Vector3());
  assert.ok(
    Math.abs(size.x - B.beam) < 0.16 && Math.abs(size.z - B.length) < 0.21,
    "planking extends beyond steering envelope",
  );
  tick();
  assert.equal(find("Clinker planking"), skin);
  s.shoals.paint = 2;
  tick();
  assert.equal(surfaces, 1);
  assert.equal(find("Hunt cloth"), cloth);
  assert.equal(find("Wake and blade pools"), wash);
  assert.equal(looms, 0);
  s.stitch.dots = stitch.samples[1];
  tick();
  assert.equal(looms, 1);
  assert.notEqual(find("Hunt cloth"), cloth);
  s.flagstaff.level = 0;
  tick();
  assert.equal(find("Hunt cloth"), undefined);
  g.range.skiff = null;
  tick();
  assert.ok(!group.visible);
  Art.release(group);
});
test("the trailing wake survives a turn, fades when moored, and never repeats a paused stroke", () => {
  const { g, b, tick, splash, find, group } = launch();
  g.range.skiff = b;
  b.speed = 8.7;
  const initial = JSON.stringify(g.s);
  let busy = 0;
  for (let i = 0; i < 104; i++) {
    b.turn = i > 61 ? -0.761 : 0;
    b.angle += b.turn / 60;
    b.distance += b.speed / 60;
    g.h.x += (Math.sin(b.angle) * b.speed) / 60;
    g.h.z += (Math.cos(b.angle) * b.speed) / 60;
    tick();
    const len = splash.length;
    tick(0);
    assert.equal(splash.length, len);
    const geom = find("Wake and blade pools").geometry;
    assert.ok(geom.drawRange.count <= geom.index.count);
    busy = Math.max(busy, geom.drawRange.count);
  }
  assert.equal(new Set(splash.map((d) => d[1])).size, 2);
  assert.ok(splash.every(([name, , force]) => name === "oar" && force > 0 && force <= 1));
  const wash = find("Wake and blade pools").geometry;
  assert.ok(wash.attributes.position.array.every(Number.isFinite));
  const peak = wash.drawRange.count;
  b.speed = b.turn = 0;
  for (let i = 0; i < 107; i++) tick();
  assert.ok(wash.drawRange.count < peak && wash.drawRange.count < busy);
  const quiet = splash.length;
  for (let i = 0; i < 51; i++) tick();
  assert.equal(quiet, splash.length);
  assert.equal(JSON.stringify(g.s), initial);
  Art.release(group);
});
test("the casting eye follows the bend without leaving a hook after disembarking", () => {
  const { group, g, b, tick, find, view } = launch();
  g.range.skiff = b;
  const a = (g.range.angling = { phase: "fight", time: 3, age: 0, angle: b.angle, tension: 0.03 });
  tick();
  const rod = find("Willow and brass");
  const local = () => rod.worldToLocal(group.userData.tip.clone());
  const free = local();
  a.rush = true;
  a.tension = 0.89;
  for (let i = 0; i < 21; i++) tick();
  assert.ok(local().z - free.z > 0.28 && local().y < free.y);
  assert.ok(rod.visible);
  g.range.angling = null;
  for (let i = 0; i < 31; i++) tick();
  assert.ok(!rod.visible);
  assert.ok(group.userData.origin.equals(group.userData.tip));
  const material = find("Clinker planking").children.find((m) => m.isSprite).material;
  const day = material.opacity;
  g.range.sun = 0.25;
  view.feedback = 0;
  tick();
  assert.ok(material.opacity > day);
  g.range = null;
  tick();
  assert.ok(!group.visible);
  Art.release(group);
});

test("the skiff standard reads the local breeze through both the stern post and changing hull yaw", () => {
  for (const heading of [-2.6, -0.37, 0.81, Math.PI]) {
    const { g, b, tick, view, group, find } = launch();
    const air = { cross: 0, down: 0, time: 1 };
    view.rangeGround = { userData: { highlands: { air } } };
    g.range.skiff = b;
    b.angle = heading;
    tick();
    const cloth = find("Hunt cloth");
    const { position: p, uv } = cloth.geometry.attributes;
    const hold = p.array.slice();
    const loom = cloth.material.map;
    const left = new T.Vector3(), right = new T.Vector3();
    const direction = new T.Vector3(1, 0, 0).transformDirection(cloth.matrixWorld);
    const relative = (sign) => {
      air.cross = direction.x * sign;
      air.down = direction.z * sign;
      tick(0);
      assert.equal(cloth.material.map, loom);
      const version = p.version;
      tick(0);
      assert.equal(p.version, version, "a photo advanced the cloth");
      const focus = sign < 0 ? left : right;
      const vertex = new T.Vector3();
      let n = 0, pegs = 0;
      for (let i = 0; i < p.count; i++) {
        if (uv.getY(i) === 1) {
          pegs++;
          for (let j = 0; j < 3; j++) assert.equal(p.array[i * 3 + j], hold[3 * i + j]);
        }
        if (uv.getY(i) < 0.16) {
          n++;
          focus.add(vertex.fromBufferAttribute(p, i).applyMatrix4(cloth.matrixWorld));
        }
      }
      assert(pegs >= 16 && n >= 16);
      focus.multiplyScalar(1 / n);
    };
    relative(-1);
    relative(1);
    const along = right.sub(left).dot(direction);
    assert(along > 0.088 && along < 0.159, "wrong crosswind " + along);
    Art.release(group);
  }
});
