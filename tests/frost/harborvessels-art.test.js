"use strict";
// The camera can get close to these knots. Test the actual display
// vertices rather than just an enclosing group or a nominal hull size.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const Staff = require("../../js/frost/flagstaff"), Stitch = require("../../js/frost/stitch");
function canvas() {
  const stamps = [];
  const gradient = () => ({ addColorStop() {} });
  const pen = {
    createRadialGradient: gradient, createLinearGradient: gradient, save() {}, restore() {},
    translate() {}, scale() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, quadraticCurveTo() {}, strokeRect() {}, fill() {}, stroke() {},
    fillRect(x, y, w, h) { if (!x && !y && w === c.width && h === c.height) c.color = this.fillStyle; },
    drawImage(tile, x, y) { stamps.push([x / tile.width, y / tile.height, tile.color]); },
  };
  const c = { stamps, getContext: () => pen };
  return c;
}
function controls() {
  const ctx = vm.createContext({ console, AbortController, FrostFlagstaff: Staff, FrostStitch: Stitch,
    document: { createElement: canvas } });
  const src = ["daylight", "art", "contours", "town", "waystones-art", "flagstaff-art", "harborvessels"];
  for (const name of ["vendor/three-180.min", ...src.map((n) => "js/frost/" + n)]) {
    const filename = path.resolve(__dirname, "../..", name + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
  }
  return vm.runInContext("Art", ctx);
}
const Art = controls(), T = Art.T, V = Art.harborvessels;
function scene(quality) {
  Art.detail = quality;
  const air = { time: 0, cross: 0.47, down: -0.31 };
  const s = { flagstaff: Staff.initial(), stitch: { dots: Stitch.blank, edge: 0, on: false } };
  const view = { quality, feedback: 1, game: { s, range: { time: 0 } },
    rangeGround: { userData: { highlands: { air } } } };
  const group = V.build(view);
  const { ship, light } = group.userData;
  const mesh = ship.getObjectByName("Canvas and moorings");
  function next(time = air.time, a = air.cross, b = air.down) {
    air.time = time; air.cross = a; air.down = b;
    view.game.range.time = time;
    V.step(view, group, 1 / 60);
    group.updateMatrixWorld(true);
  }
  next();
  return { view, group, air, s, next, ship, light, mesh };
}
function clothParts(mesh) {
  const rope = [], hoist = [], tips = [], main = [], fore = [], jib = [];
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const x = 768 * uv.getX(i), y = 768 * (1 - uv.getY(i));
    if (Math.abs(uv.getX(i) - 0.923) < 1e-6 && Math.abs(uv.getY(i) - 0.446) < 1e-6) rope.push(i);
    else if (x < 410 && y < 472) main.push(i);
    else if (x > 410) (y < 420 ? fore : jib).push(i);
    else if (x < 7) hoist.push(i);
    else if (x > 404) tips.push(i);
  }
  return { rope, hoist, tips, main, fore, jib };
}
const between = (x, a, b) => assert(x >= a && x <= b, a + " <= " + x + " <= " + b);
// Measure the actual shrouds. A shifted chainplate can otherwise put
// a ratline through the forecourse while all four corners still align.
test("standing ropes stay behind the forecourse and mainsail at every point of sail", () => {
  const proto = Art.waystones.Work.prototype, source = proto.sweep;
  const own = Object.hasOwn(proto, "sweep");
  const lines = [];
  proto.sweep = function (paint, path, ...args) {
    if (path.length === 2 && path[0][1] < 2.4 && path[1][1] > 5.5 && Math.abs(path[0][0]) > 1) {
      lines.push(path.map((v) => new T.Vector3().fromArray(v)));
    }
    return source.call(this, paint, path, ...args);
  };
  let rig;
  try {
    rig = scene("fine");
  } finally {
    if (own) proto.sweep = source;
    else delete proto.sweep;
  }
  assert.equal(lines.length, 16);
  const { ship, mesh, group, next } = rig;
  const cast = new T.Raycaster();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    next(0.47 * i, Math.cos(a), Math.sin(a));
    for (const [from, to] of lines) {
      const p = from.clone().applyMatrix4(ship.matrixWorld);
      const q = to.clone().applyMatrix4(ship.matrixWorld);
      cast.set(p, q.sub(p).normalize());
      cast.far = from.distanceTo(to);
      assert.equal(cast.intersectObject(mesh, false).length, 0);
    }
  }
  Art.release(group);
});
for (const detail of ["fast", "fine"]) {
  test(detail + " | freeboard, clews, bollards, vane, cloth normals and silhouette", () => {
    const { group, ship, light, mesh, next } = scene(detail);
    const { position, normal } = mesh.geometry.attributes;
    const { rope, hoist, tips, main, fore, jib } = clothParts(mesh);
    const peak = new T.Vector3(), v = new T.Vector3();
    const corners = new Map(), shore = new Map();
    let tris = 0, draws = 0;
    group.traverse((o) => {
      if (!o.material) return;
      assert(!o.castShadow && !o.receiveShadow);
      draws++;
      tris += o.geometry.index.count / 3;
    });
    assert(draws <= (detail === "fast" ? 5 : 8));
    assert(tris <= (detail === "fast" ? 22000 : 35000));
    assert.equal(mesh.material.side, T.DoubleSide);
    assert(main.length > 100 && fore.length > 100 && jib.length > 48);
    assert.equal(tips.length, 2);
    assert(hoist.length >= 10 && rope.length > 160);
    const world = (i) => v.fromBufferAttribute(position, i).applyMatrix4(ship.matrixWorld);
    const uv = mesh.geometry.attributes.uv;
    for (const ids of [main, fore]) {
      const seen = [];
      for (const i of ids) {
        if (uv.getX(i) === uv.getX(ids[0]) || uv.getX(i) === uv.getX(ids.at(-1))) seen.push(i);
      }
      for (const i of [seen[0], seen[1], seen.at(-2), seen.at(-1)]) {
        corners.set(i, v.fromBufferAttribute(position, i).clone());
      }
    }
    for (const i of rope) {
      world(i);
      if (Math.hypot(v.x - (v.x < 0 ? -2.7 : 7.2), v.z - 119.25) < 0.16) shore.set(i, v.clone());
    }
    // Fifteen fixed cross-sections per shore coil, including the first turn.
    assert.equal(shore.size, 30 * (detail === "fast" ? 5 : 7));
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12, x = Math.cos(a), z = Math.sin(a);
      next(0.373 * k, x, z);
      peak.set(0, 0, 0);
      for (const i of tips) peak.add(world(i));
      peak.multiplyScalar(0.5);
      for (const i of hoist) peak.addScaledVector(world(i), -1 / hoist.length);
      assert((peak.x * x + peak.z * z) / Math.hypot(peak.x, peak.z) > 0.966);
      for (const [i, anchor] of corners) assert(v.fromBufferAttribute(position, i).distanceTo(anchor) < 1e-6);
      for (const [i, anchor] of shore) {
        assert(world(i).distanceTo(anchor) < 1e-6);
        between(Math.hypot(v.x - (v.x < 0 ? -2.7 : 7.2), v.z - 119.25), 0.101, 0.16);
      }
      for (const i of rope) if (world(i).z >= 118.8) assert(v.y > 1.061);
      for (let i = 0; i < normal.count; i++) between(v.fromBufferAttribute(normal, i).length(), 0.999, 1.001);
      for (const ids of [main, fore, jib]) {
        for (const i of ids) {
          v.fromBufferAttribute(position, i);
          assert(v.y > 3);
          assert(Math.hypot(v.x, v.z + 1.175) > 0.148);
          assert(Math.hypot(v.x, v.z - 2.168) > 0.148);
        }
      }
      if (!(k % 4)) {
        const hull = new T.Box3().setFromObject(ship, true);
        between(hull.min.x, -4.25, -3.91);
        between(hull.max.x, 7.55, 9.3);
        between(hull.max.y, 8, 9.6);
        assert(hull.min.y < -1);
        const tower = new T.Box3().setFromObject(light, true);
        between(tower.min.x, -26.58, -26.4);
        between(tower.max.x, -22.4, -22.22);
        between(tower.min.z, 116.36, 116.5);
        between(tower.max.z, 120.55, 120.7);
        between(tower.max.y, 9.98, 10.25);
        assert(tower.min.y < -0.4);
      }
    }
    const reference = mesh.geometry.clone();
    reference.computeVertexNormals();
    for (let i = 0; i < normal.array.length; i++) {
      assert(Math.abs(reference.attributes.normal.array[i] - normal.array[i]) < 1e-6);
    }
    reference.dispose();
    Art.release(group);
  });
}
test("weather time is absolute, reversible, still in the photograph and quiet with feedback off", () => {
  const { group, view, next, mesh, ship, light } = scene("fine");
  const { position, normal } = mesh.geometry.attributes;
  const lens = light.getObjectByName("Revolving glass");
  const snapshot = () => [ship.matrix.toArray(), lens.matrix.toArray(), position.array.slice(), normal.array.slice()];
  next(1.25); const at = snapshot(), version = position.version;
  next(1.25); assert.equal(version, position.version);
  assert.deepEqual(snapshot(), at);
  view.frozen = { outlook: true };
  next(31.95, -0.301, -0.577); assert.deepEqual(snapshot(), at);
  view.frozen = null;
  next(7.15); assert.notDeepEqual(snapshot(), at);
  next(1.25, 0.47, -0.31); assert.deepEqual(snapshot(), at);
  for (const hz of [24, 60, 120]) {
    for (let i = 1; i <= hz / 4; i++) next(1 + i / hz);
    assert.deepEqual(snapshot(), at);
  }
  ship.visible = false;
  view.feedback = 0;
  next(5); const off = snapshot();
  next(17.19, -0.6, 0.8); assert.deepEqual(snapshot(), off);
  assert(!ship.visible);
  view.feedback = false;
  next(0); assert.deepEqual(snapshot(), off);
  assert(!ship.visible);
  Art.release(group);
});
test("the mast flies the enabled town weave, refreshes only on changes and releases its private atlas", () => {
  const { group, s, mesh, next, ship } = scene("fine");
  const map = mesh.material.map, canvas = map.image;
  const index = 102, dye = 4;
  s.stitch.dots = Stitch.blank.slice(0, index) + dye + Stitch.blank.slice(index + 1);
  s.stitch.on = true;
  next(1);
  assert.equal(canvas.stamps.length, 0);
  s.flagstaff.level = 1;
  next(2);
  assert.deepEqual(canvas.stamps, [[2, 4, Stitch.colors[4]]]);
  const version = map.version;
  next(2.4); next(2.7); next(4.61);
  assert.equal(map.version, version);
  s.stitch.edge = 2;
  next(5);
  assert.equal(map.version, version + 1);
  s.stitch.on = false;
  next(5);
  assert.equal(map.version, version + 2);
  assert.equal(canvas.stamps.length, 2);
  s.stitch = { dots: Stitch.blank, on: true, edge: 0 };
  next(6);
  s.stitch.dots = "x".repeat(625);
  next(7);
  assert.equal(canvas.stamps.length, 2);
  assert.equal(mesh.material.map, map);
  const disposed = [];
  for (const item of [map, mesh.material, mesh.geometry, ship.children[0].material]) {
    item.addEventListener("dispose", () => disposed.push(item));
  }
  Art.release(group);
  assert(disposed.length === 3 && disposed.includes(map) && disposed.includes(mesh.geometry) && disposed.includes(mesh.material));
});
