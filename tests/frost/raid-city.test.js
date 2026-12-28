"use strict";
// Collision and both rendering paths share the very same warehouse and street.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const B = require("../../js/frost/borough"),
  Foot = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: require("../../js/frost/model"),
  FrostCivic: require("../../js/frost/civic"),
  FrostFootways: Foot,
  FrostBorough: B,
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        translate() {},
        beginPath() {},
        lineTo() {},
        stroke() {},
        arc() {},
        fill() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const script of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "patina",
    "town",
    "traffic",
    "land",
    "curtain-art",
    "counterweight",
    "sling",
    "trebuchet",
    "engineyard",
    "storehouse",
    "parcels",
    "effects",
    "procession",
    "survey",
    "raid-harbor",
    "raid-city",
  ].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  { T, raidCity: R } = A;
const at = B.index(9, 3);
function playerTown() {
  const tiles = B.initial().tiles;
  for (const step of B.avenue(8, 0, 8, 6)) assert.equal(B.change(tiles, step, 3), "");
  for (const step of [B.place(at, 20, 0, 1), B.place(B.index(7, 3), 1), B.place(B.index(9, 4), 19)])
    assert.equal(B.change(tiles, step, 3), "");
  const net = B.network(tiles),
    door = { x: B.cell * 0.5, z: B.cell * 3, angle: -Math.PI / 2, hp: 70, max: 70, flash: 0.2 };
  return {
    h: { x: 0, z: 0 },
    raid: { at, level: 1, route: B.avenue(8, 0, 8, 3).map((p) => p.at), door, net, tiles },
  };
}
function setup(g) {
  const terrain = R.scene(g);
  const view = { game: g, scene: new T.Scene(), software: false, quality: "fine", feedback: 1 };
  const city = R.create(view, terrain);
  const camera = new T.OrthographicCamera(-12, 12, 8, -8, 0.1, 133);
  camera.position.set(0, 18.23, 32);
  camera.lookAt(0, 0, 9);
  camera.updateMatrixWorld();
  view.scene.add(terrain);
  view.scene.updateMatrixWorld();
  return { terrain, view, city, camera };
}
test("The actual lots are sampled without mutating the home ledger", () => {
  const g = playerTown(),
    before = JSON.stringify(g.raid.tiles);
  const { terrain, view, city, camera } = setup(g);
  const docks = terrain.children.find((node) => node.userData.blocks);
  assert(docks && docks.userData.network === g.raid.net);
  assert.equal(docks.position.z, -B.point(B.gate).z);
  let count = 0,
    owners = new Set();
  view.scene.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (const v of p.array) if (!Number.isFinite(v)) throw Error("nonfinite");
    const a = o.geometry.attributes.dockLot;
    if (a) {
      assert.equal(a.count, p.count);
      for (const i of a.array) if (i) owners.add(i - 1);
    }
    count += o.geometry.index?.count / 3 || 0;
  });
  assert(count > 85000 && count < 215000, count + " triangles for the starter district");
  assert.deepEqual(owners, new Set(g.raid.tiles.filter((t) => t.k).map((t) => t.at)));
  for (let i = 0; i < 3; i++) city.update(i, 0.01, camera);
  city.dispose();
  city.dispose();
  A.release(terrain);
  assert.equal(view.scene.children.length, 0);
  assert.equal(JSON.stringify(g.raid.tiles), before);
});
test("The real orthographic boom lifts only the occupied silhouette in front", () => {
  const g = playerTown(),
    { terrain, view, city, camera } = setup(g);
  const x = -B.cell,
    north = { x, z: 7.673, hp: 1, kind: 0 },
    house = B.index(7, 3) + 1;
  const mask = (p) => city.mask(camera, g.h, p ? [p] : [], null);
  assert.equal(mask(null), "");
  assert.equal(mask(north), house + ".");
  city.setRoofs(true);
  assert.equal(mask(null), house + ".");
  city.setRoofs(false);
  assert.equal(mask(null), house + ".");
  city.setRoofs();
  assert.equal(mask({ ...north, hp: 0 }), "");
  assert.equal(mask({ ...north, z: 15 }), "");
  const tracked = { x: 5.4, z: 12.47, hp: 1, kind: 2 };
  assert(mask(tracked).includes(B.index(9, 4) + 1 + "."));
  assert.equal(mask({ ...tracked, x: 44 }), "");
  const gate = view.scene.getObjectByName("Storehouse · last threshold");
  assert.equal(gate.position.x, g.raid.door.x);
  assert.equal(gate.position.z, g.raid.door.z);
  assert.equal(gate.rotation.y, g.raid.door.angle);
  view.feedback = 0;
  city.update(0.17, 0.1, camera);
  assert.equal(terrain.userData.seaTime.value, 0);
  assert(!view.scene.getObjectByName("Sea fret and soot").visible);
  city.dispose();
  A.release(terrain);
});
test("Panorama keeps water tags, real entrance, and the owner of each instance", () => {
  const g = playerTown(),
    tiles = g.raid.tiles;
  for (const op of [B.place(126, 1), B.place(127, 1), B.place(B.index(11, 4), 19, 1)])
    assert.equal(B.change(tiles, op, 3), "");
  g.raid.net = B.network(tiles);
  const { city, terrain, view, camera } = setup(g);
  const bank = terrain.getObjectByName("Engines at rest");
  assert(bank?.children.length > 2);
  for (const piece of bank.children) {
    const owner = piece.geometry.attributes.dockLot;
    assert(piece.isInstancedMesh && owner.isInstancedBufferAttribute);
    assert.equal(owner.count, piece.count);
    assert.deepEqual(new Set(owner.array), new Set([78, 80]));
    assert(piece.instanceMatrix.array.every(Number.isFinite));
  }
  const data = new Uint8Array([15, 16, 17, 127, 19, 40, 12, 222, 15, 16, 17, 128, 26, 44, 155, 223]);
  const lower = new Uint8Array(data.length);
  const cuts = city.capture(data, lower, 2, 2, camera);
  assert.equal(cuts.pixels, 4);
  assert.deepEqual(
    Array.from(cuts.tiles, (t) => t.id),
    [127, 128],
  );
  assert.deepEqual([data[3], data[7], data[11], data[15]], [127, 255, 128, 255]);
  city.dispose();
  A.release(terrain);
});
