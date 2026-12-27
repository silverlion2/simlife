"use strict";
// Geometry, targeting and walking use the same yaw and the same progress
// flag. The full client test earns all three letters on a normal account.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model");
const R = require("../../js/frost/postroad");
const P = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostFootways: P,
  FrostPostroad: R,
  FrostKnell: require("../../js/frost/knell"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  FrostCivic: require("../../js/frost/civic"),
  document: {
    createElement: () => ({
      getContext: () => ({
        fillRect() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const name of [
  "vendor/three-180.min",
  ...["daylight", "art", "town", "posthouse", "carillon", "promenade"].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const Art = vm.runInContext("Art", ctx),
  W = vm.runInContext("FrostPromenade", ctx);
const T = Art.T,
  H = Art.posthouse,
  office = R.office;
function scene() {
  const view = {
    scene: new T.Group(),
    landscape: new T.Group(),
    game: new F.World(F.initial(0)),
    cast: new T.Raycaster(),
    gate: { userData: {} },
  };
  view.scene.add(view.landscape);
  return view;
}
function account(view, n) {
  // Isolate just the three visible unlocks, independent of combat balance.
  view.game.s.road.wins = [0, 1, 2].map((i) => +(i < n));
  H.install(view);
}
function measure({ base, live }) {
  const v = new T.Vector3(),
    bounds = new T.Box3();
  let draws = 0,
    tris = 0;
  for (const g of [base, live]) {
    g.updateMatrixWorld(true);
    g.traverseVisible((o) => {
      if (!o.isSprite && !o.isMesh) return;
      draws++;
      if (!o.isMesh) return;
      const geometry = o.geometry,
        p = geometry.attributes.position;
      tris += geometry.index.count / 3;
      for (let i = 0; i < p.count; i++)
        bounds.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
  }
  return { bounds, draws, tris };
}
test("pre-delivery saves keep the old square, while each new district adds one letter, lamp and actual equipment", () => {
  const v = scene(),
    s = v.game.s;
  const legacy = { ...s };
  delete legacy.road;
  assert.equal(office.stage(legacy), 0);
  assert.equal(H.stamp(legacy), "");
  assert.equal(H.create(0), null);
  assert(!office.blocked(legacy, office.x, office.z));
  account(v, 0);
  assert.equal(v.landscape.children.length, 0);
  assert.equal(v.scene.children.length, 1);
  const stamps = new Set([H.stamp(s)]);
  let last = 0;
  for (let i = 1; i <= 3; i++) {
    const prev = v.posthouse;
    account(v, i);
    const rig = v.posthouse;
    assert.equal(rig.stage, i);
    stamps.add(H.stamp(s));
    assert.equal(rig.live.children.filter((o) => o.name.startsWith("Route light")).length, i);
    assert.equal(!!rig.live.getObjectByName("Pump wheel"), i >= 2);
    assert.equal(!!rig.live.getObjectByName("Signal lens"), i === 3);
    assert(H.summary(s).includes(R.districts[i - 1].town));
    const { bounds, draws, tris } = measure(rig);
    assert(tris > last && tris < 4700, "triangle count " + tris);
    assert(draws <= 12);
    assert(bounds.max.y < 3.23);
    assert(bounds.max.x < -2.37 && bounds.min.x > -5.05);
    assert(bounds.min.z > -4.81 && bounds.max.z < -2.29);
    last = tris;
    if (prev) assert(!prev.base.parent && !prev.live.parent);
    rig.move(1.32, 1.34);
    const lamp = rig.live.getObjectByName("Route light 0"),
      light = lamp.material.opacity;
    const sign = rig.live.getObjectByName("Return post"),
      tilt = sign.rotation.x;
    rig.move(3.58, 0.24);
    assert(lamp.material.opacity < light);
    assert.notEqual(sign.rotation.x, tilt);
    s.road.wins[0]++;
    assert(!H.changed(v));
    H.install(v);
    assert.equal(v.posthouse, rig);
    assert.equal(v.landscape.children.length, 1);
    assert.equal(v.scene.children.length, 2);
  }
  assert.equal(stamps.size, 4);
  account(v, 0);
  assert.equal(v.landscape.children.length, 0);
  assert.equal(v.scene.children.length, 1);
  Art.release(v.scene);
});
test("the delivery lane and east-west crossing remain walkable on both city cameras", () => {
  const view = scene(),
    game = view.game;
  for (const b of game.s.buildings) view.landscape.add(Art.house(b));
  for (const stage of [0, 1, 2, 3]) {
    account(view, stage);
    const grid = W.survey(view);
    for (let i = 0; i <= 104; i++) {
      for (const [x, z] of [
        [-1.94, -6.8 + i * 0.061],
        [-5.52 + i * 0.058, -2.03],
      ]) {
        assert(!office.blocked(game.s, x, z));
        assert(P.clear(grid, x, z), "blocked on foot at " + x + ", " + z + " in stage " + stage);
      }
    }
    if (!stage) continue;
    const w = (view.stroll = { grid, place: P.lookouts.length - 1, camera: new T.PerspectiveCamera() });
    W.lookout(view);
    assert.equal(w.place, P.lookouts.length);
    const walker = { x: 0, z: 0 };
    P.move(grid, walker, w.x, w.z);
    assert(F.distance(walker, w) < 0.02);
    assert(!P.clear(grid, office.x, office.z));
    assert(P.visible(grid, w, office.counter, 0.984));
    assert(F.distance(w, office.counter) < 3.72);
    const angle = Math.atan2(w.x - office.counter.x, w.z - office.counter.z);
    assert(Math.abs(angle - w.yaw) < 0.15);
    W.lookout(view);
    assert.equal(w.place, 0);
    view.stroll = null;
    const h = game.h;
    h.x = h.z = 0;
    assert(!office.near(game));
    for (let i = 0; i < 34; i++) game.moveBy(h, office.x / 43, office.z / 43);
    assert(office.near(game));
    assert(!office.blocked(game.s, h.x, h.z));
    assert(office.blocked(game.s, office.x, office.z));
  }
  Art.release(view.scene);
});
test("even a fully upgraded west hall can turn both deep awnings towards the mail stand", () => {
  const view = scene();
  account(view, 3);
  const base = view.posthouse.base;
  base.updateMatrixWorld(true);
  const obstacles = [
    [0, 1.074, 0, 0.87, 0.924, 0.454],
    [0, 2.118, 0, 1.048, 0.273, 0.656],
    [-0.956, 1.21, 0, 0.087, 0.465, 0.39],
    [0, 2.675, 0, 0.302, 0.354, 0.32],
    [0, 0.089, 0, 0.958, 0.151, 0.539],
  ].map(
    ([x, y, z, a, b, c]) =>
      new T.Box3(new T.Vector3(x - a, y - b, z - c), new T.Vector3(x + a, y + b, z + c)),
  );
  const tri = new T.Triangle(),
    vertices = [tri.a, tri.b, tri.c];
  for (let turn = 0; turn < 4; turn++) {
    const house = Art.house({ ...view.game.s.buildings[0], turn, style: 2, level: 4, ornament: 2 });
    house.updateMatrixWorld(true);
    house.traverseVisible((m) => {
      if (!m.isMesh || m.material.transparent) return;
      const transform = base.matrixWorld.clone().invert().multiply(m.matrixWorld);
      const p = m.geometry.attributes.position,
        index = m.geometry.index.array;
      for (let i = 0; i < index.length; i += 3) {
        for (let j = 0; j < 3; j++) vertices[j].fromBufferAttribute(p, index[i + j]).applyMatrix4(transform);
        if (
          vertices.every((v) => v.x < -1.16) ||
          vertices.every((v) => v.y > 3.11) ||
          vertices.every((v) => v.z < -0.87)
        )
          continue;
        for (const box of obstacles)
          assert(!box.intersectsTriangle(tri), "hall encroaches on post, rotation " + turn);
      }
    });
    Art.release(house);
  }
  Art.release(view.scene);
});
test("the regular camera prioritises the closest actual mesh and advertises the current interact binding", () => {
  const view = scene();
  account(view, 3);
  const cam = new T.OrthographicCamera(-11.28, 11.28, 7.05, -7.05, 0.1, 105);
  cam.position.set(0, 19, 23);
  cam.lookAt(0, 0.77, 0);
  cam.updateMatrixWorld();
  const target = new T.Vector3(office.counter.x, 0.62, office.counter.z);
  view.cast.setFromCamera(target.project(cam), cam);
  assert(H.hit(view, Infinity));
  assert(!H.hit(view, 0));
  view.cast.setFromCamera({ x: 0, y: 0 }, cam);
  assert(!H.hit(view, Infinity));
  view.w = 1440;
  view.h = 900;
  view.project = () => [628, 285];
  const el = { style: {} };
  H.label(view, el, "Z");
  assert(el.hidden);
  Object.assign(view.game.h, { x: -2.8, z: -1.445 });
  H.label(view, el, "Z");
  assert.equal(el.hidden, false);
  assert(el.textContent.includes("Z"));
  H.label(view, el, "F");
  assert(el.textContent.includes("F"));
  view.build = true;
  H.label(view, el, "Z");
  assert(el.hidden);
  Art.release(view.scene);
});
