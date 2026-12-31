"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const Frost = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/chase");
const createElement = () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
});
const realm = vm.createContext({
  console, AbortController, document: { createElement }, FrostBorough: B,
  FrostReach: require("../../js/frost/reach"), Frost,
});
for (const file of ["vendor/three-180.min", "js/frost/daylight", "js/frost/art",
  "js/frost/elevation", "js/frost/hills", "js/frost/soundfront"]) {
  const filename = path.resolve(__dirname, "../..", file + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
}
const { T, Art, H } = vm.runInContext("({T:Art.T, Art, H:Art.soundfront})", realm);
function start() {
  const game = new Frost.World(Frost.initial(0), () => {}, () => 0.75);
  game.roam();
  Object.assign(game.h, { x: -9, z: 101 });
  game.range.skiff = { angle: 0, speed: 0 };
  const camera = new T.PerspectiveCamera(49.5, 16 / 9, 0.093, 184);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0x335577, 14.7, 56);
  const lamp = { value: 0 };
  const view = {
    game, camera, scene, chase: C.state(),
    rangeGround: { userData: { highlands: { lanes: { lamp } } } },
  };
  const group = (view.rangeFront = H.build(view));
  scene.add(group);
  function pose(zoom = 1, dt = 1 / 60) {
    C.track(game, view.chase, dt, zoom);
    const p = C.pose(view.chase, game.h);
    H.focus(view, p, dt);
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(p.tx, p.ty, p.tz);
    camera.updateMatrixWorld();
    return p;
  }
  function look(x, y, z, tx, ty, tz) {
    camera.position.set(x, y, z);
    camera.lookAt(tx, ty, tz);
    camera.updateMatrixWorld();
    H.step(view, group, 0);
  }
  return { game, camera, scene, view, group, pose, look, lamp };
}
function verifyGeometry(group) {
  let triangles = 0, calls = 0, bytes = 0;
  group.traverseVisible((o) => {
    if (!o.material) return;
    calls++;
    assert.equal(o.castShadow, false);
    assert.equal(o.receiveShadow, false);
    const geo = o.geometry;
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    assert.ok(min.z > (o.isMesh && o.name === "Tidal wash" ? 107.93 : 108.54) && max.z < 150, "outside the navigable channel");
    assert.ok(min.y >= -2 && max.y < 11, "below the falcon's flight floor");
    assert.ok(min.x >= -38 && max.x < 16.5, "within sightline bounds");
    for (const a of Object.values(geo.attributes)) {
      assert.ok(!a.array.some((x) => !Number.isFinite(x)));
      bytes += a.array.byteLength;
    }
    if (geo.index) {
      triangles += geo.index.count / 3;
      bytes += geo.index.array.byteLength;
    }
  });
  assert.ok(triangles < 90000 && triangles > 12000, triangles);
  assert.ok(bytes < 9 * 1024 * 1024, bytes);
  return { calls, triangles };
}
test("the harbor mounts lazily at sea, holds during a photo and releases all private resources", () => {
  const { game, view, group, pose, look, lamp } = start();
  const before = JSON.stringify(game.s);
  assert.equal(group.matrixAutoUpdate, false);
  look(0, 4.2, 61, 0, 1.3, 55);
  assert.equal(group.visible, false);
  assert.equal(group.children.length, 0);
  pose();
  H.step(view, group, 1 / 60);
  assert.equal(group.visible, true);
  assert.equal(verifyGeometry(group).calls, 5);
  const windows = group.getObjectByName("Windows"), value = windows.material.color.r;
  lamp.value = 1;
  const gen = [];
  group.traverse((o) => { if (o.geometry) gen.push(o); });
  const release = new Map();
  for (const o of gen) for (const asset of [o.geometry, o.material]) {
    release.set(asset, 0);
    asset.addEventListener("dispose", () => release.set(asset, release.get(asset) + 1));
  }
  H.step(view, group, 1 / 24);
  assert.ok(windows.material.color.r > value * 2);
  assert.equal(verifyGeometry(group).calls, 6);
  assert.ok(group.getObjectByName("Harbor beacons").material.opacity > 0.3);
  view.rangeGround.userData.highlands.altitude = true;
  view.rangeGround.userData.highlands.shadowY = 0;
  view.sun = new T.DirectionalLight();
  view.frozen = { x: -9, z: 101 };
  for (let i = 0; i < 12; i++) {
    look(11, 4, 80, 11, 1, 70);
    assert.equal(group.visible, false);
    look(-9, 4, 91, -9, 2, 106);
    assert.equal(group.visible, true);
    Art.hills.render(view, view.camera, () => {
      assert.equal(group.matrixWorld.elements[13], 0);
      assert.ok(gen.every((o) => !o.geometry.attributes.position.version));
    });
    assert.equal(group.getObjectByName("Windows"), windows);
  }
  assert.equal(JSON.stringify(game.s), before);
  let shared = 0;
  const watch = () => shared++;
  Art.maps[0].addEventListener("dispose", watch);
  Art.release(group);
  Art.maps[0].removeEventListener("dispose", watch);
  assert.equal(shared, 0);
  assert.ok([...release.values()].every((v) => v === 1));
});

test("the custom roof, storeys and front door turn with the saved South Embankment lot", () => {
  const { game, view, group, pose } = start();
  const south = (game.s.civic.south = B.initial());
  const at = B.index(8, 6), p = B.point(at), scale = 0.42;
  const x = -9 + (p.z - 31.8) * scale, z = 134.7 - p.x * scale;
  const home = { at, k: 1, h: 1, r: 0, c: 2, l: 1, craft: "010000000" };
  south.tiles.push(home);
  pose();
  let market;
  function sample(r, craft) {
    home.r = r;
    home.craft = craft;
    south.revision++;
    const prev = group.getObjectByName("Two shores");
    let released = 0;
    prev?.getObjectByName("Masonry").geometry.addEventListener("dispose", () => released++);
    H.step(view, group, 0);
    if (prev) assert.equal(released, 1);
    market ??= group.getObjectByName("Fish market");
    assert.equal(group.getObjectByName("Fish market"), market);
    const city = group.getObjectByName("Two shores");
    const a = city.getObjectByName("Masonry").geometry.attributes.position;
    let top = 0;
    for (let i = 0; i < a.count; i++) {
      if (Math.abs(a.getX(i) - x) < 0.74 && Math.abs(a.getZ(i) - z) < 0.74) top = Math.max(top, a.getY(i));
    }
    const b = city.getObjectByName("Windows").geometry.attributes.position;
    const aperture = [];
    for (let i = 0; i < b.count; i++) {
      const dx = b.getX(i) - x, dz = b.getZ(i) - z;
      if (Math.max(Math.abs(dx), Math.abs(dz)) < 0.74 && Math.min(Math.abs(dx), Math.abs(dz)) < 0.16 && Math.abs(b.getY(i) - 2.458) < 0.052)
        aperture.push([dx, dz]);
    }
    assert.equal(aperture.length, 4);
    const yaw = Math.PI * (r + 1) / 2;
    for (const [u, v] of aperture) assert.ok(u * Math.sin(yaw) + v * Math.cos(yaw) > 0.57);
    return top;
  }
  const low = sample(0, "010000000");
  const high = sample(1, "333334413");
  assert.ok(high - low > 1.2);
  assert.ok(Math.abs(sample(2, "010000000") - low) < 0.001);
  assert.equal(sample(3, "333334413"), high);
  Art.release(group);
});

test("F3 frames the quay, topsails, lamps and the skiff throughout the 4.6 m anchorage", () => {
  const { game, camera } = start();
  const targets = [
    [-9, 7.28, 120.38], [-24.4, 10.25, 118.53], [7.7, 3.5, 116.4],
    [5.29, 9.43, 115.8], [-4.15, 3.21, 115.97], [-5.8, 0.016, 108.78],
  ];
  for (const aspect of [1.25, 4 / 3, 1.6, 16 / 9, 21 / 9, 32 / 10]) {
    camera.aspect = aspect;
    for (const company of [false, true]) for (let i = 0; i < 36; i++) {
      const a = i * Math.PI / 18;
      const h = game.h;
      h.x = -9 + 4.6 * Math.cos(a);
      h.z = 101 + 4.6 * Math.sin(a);
      const p = H.lens(h, aspect, company);
      camera.fov = p.fov;
      const d = p.radius * Math.cos(p.pitch);
      camera.position.set(p.x + d * Math.sin(p.yaw), p.y + p.radius * Math.sin(p.pitch), p.z + d * Math.cos(p.yaw));
      camera.lookAt(p.x, p.y, p.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const frame = [...targets];
      if (company) frame.push([h.x, 2.91, h.z], [h.x + 0.7, -0.4, h.z - 1.65]);
      for (const pt of frame) {
        const v = new T.Vector3(...pt).project(camera);
        assert.ok(Math.max(Math.abs(v.x), Math.abs(v.y)) < 0.995 && v.z < 1,
          JSON.stringify({ aspect, company, pt, x: v.x, y: v.y }));
      }
    }
  }
});

test("a full harbor keeps one draw per surface even with 190 individually designed houses", () => {
  const { game, view, group, pose, lamp } = start();
  const s = game.s, district = (s.civic.south = B.initial());
  const homes = ["000211112", "122343241", "234124321", "333334413", "424242434"];
  for (const at of B.ground) if (at !== B.gate) {
    district.tiles.push({ at, k: 1, r: at % 4, l: 4, h: 15, c: at % 6, craft: homes[at % 5] });
  }
  s.buildings = Frost.plots.map((_, site) => ({
    site, type: site % 15, level: 4, style: site % 3, skin: site % 4, turn: site % 4,
  }));
  assert.ok(B.ownerMap(district.tiles));
  const before = JSON.stringify(s);
  pose();
  lamp.value = 1;
  H.step(view, group, 1 / 60);
  const count = verifyGeometry(group);
  assert.equal(count.calls, 6);
  const city = group.getObjectByName("Two shores");
  for (let i = 0; i < 360; i++) {
    H.step(view, group, 1 / 120);
    assert.equal(group.getObjectByName("Two shores"), city);
  }
  assert.equal(JSON.stringify(s), before);
  Art.release(group);
});

test("skiff approach eases up, manual orbit and angling release at 24 through 120 Hz", () => {
  const heights = [];
  for (const fps of [24, 30, 60, 120]) {
    const { game, view, pose } = start();
    const dt = 1 / fps;
    game.h.z = 76;
    const low = pose(1, dt);
    assert.deepEqual(low, C.pose(view.chase, game.h));
    let y = low.y;
    for (let i = 1; i <= fps * 4; i++) {
      game.h.z = 76 + (i / fps) * 6.25;
      const p = pose(1, dt);
      if (i === Math.round(2 * fps)) heights.push(p.y);
      assert.ok(p.y <= y + 0.001 && y - p.y < 0.052);
      y = p.y;
    }
    assert.ok(y < low.y - 1);
    for (const field of ["free", "drag", "angling"]) {
      const state = field === "angling" ? game.range : view.chase;
      const held = C.pose(view.chase, game.h);
      const down = () => {
        const p = { ...held };
        H.focus(view, p, dt);
        return p;
      };
      state[field] = true;
      const halfway = down();
      assert.ok(halfway.y > y && halfway.y < low.y);
      for (let i = 0; i < 2 * fps; i++) down();
      assert.deepEqual(down(), held);
      state[field] = false;
      for (let i = 0; i < 2 * fps; i++) down();
      assert.ok(Math.abs(down().y - y) < 0.02);
      assert.deepEqual(C.pose(view.chase, game.h), held);
    }
    game.h.z = 50;
    const back = pose(1, dt);
    assert.deepEqual(back, C.pose(view.chase, game.h));
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) < 0.021);
});

test("F2 picks the gate only on a fresh, docked view, preserving a manual orbit and moving boats", () => {
  realm.FrostChase = C;
  realm.FrostFishmarket = require("../../js/frost/fishmarket");
  realm.FrostFX = { contact: { camera: (view) => view.game.h } };
  Art.aurora = { sky: [] };
  Art.vespers = { arena: () => false };
  Art.highlands = {
    backdrop() {
      const g = new T.Group();
      g.userData.advance = () => {};
      return g;
    },
  };
  const filename = path.resolve(__dirname, "../../js/frost/pursuit.js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
  const P = vm.runInContext("FrostPursuit", realm);
  for (const mode of ["docked", "photo", "moving", "route", "fishing", "outside"]) {
    const { game, view } = start();
    const b = game.range.skiff;
    b.pace = mode === "moving" ? 1 : 0;
    b.goal = mode === "route" ? { x: -9, z: 101 } : null;
    b.angle = 1.77;
    game.range.angling = mode === "fishing" ? { phase: "wait" } : null;
    if (mode === "outside") game.h.z = 90;
    Object.assign(view, {
      chase: null, gl: { getPixelRatio: () => 1, shadowMap: {} }, lens3: { zoom: 1 },
      landscape: new T.Group(), w: 960, h: 600, focus: {},
    });
    P.start(view, mode !== "photo");
    const yaw = mode === "docked" ? H.lens(game.h, 1.6).yaw : C.wrap(b.angle + Math.PI);
    assert.equal(view.chase.yaw, yaw);
    C.orbit(view.chase, -62, 20);
    const held = view.chase.yaw;
    for (let i = 0; i < 90; i++) P.step(view, 1 / 60);
    assert.equal(view.chase.yaw, held);
    assert.equal(b.angle, 1.77);
    P.stop(view);
  }
});
