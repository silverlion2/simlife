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
  FrostChase: require("../../js/frost/chase"),
  FrostCivic: require("../../js/frost/civic"),
  FrostFootways: Foot,
  FrostGatewatch: require("../../js/frost/gatewatch"),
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
    "townsfolk",
    "visage",
    "parapet",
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
    "fjord",
    "aurora",
    "depthpass",
    "pursuit",
    "raid-harbor",
    "raid-posts",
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
  assert(!terrain.getObjectByName("Black fleet · landing skiff"));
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
  const portrait = new T.PerspectiveCamera(47.2, 1.586, 0.08, 85);
  const { door } = g.raid,
    front = { x: door.x - 0.476, z: door.z };
  const sign = (offset) => {
    portrait.position.set(door.x + offset, 2.3, door.z + 0.087);
    portrait.lookAt(front.x, 1.24, front.z);
    portrait.updateMatrixWorld();
    return new Set(city.mask(portrait, front, [], door).split(".").map(Number));
  };
  // From the open square the lintel belongs in the picture. From
  // behind it the warehouse must give way to the player.
  assert(!sign(-5).has(at + 1));
  assert(sign(5).has(at + 1));
  assert(terrain.getObjectByName("Warehouse · sealed counters").children.every((o) => o.userData.ownShutter));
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

test("Swept streets expose each blocker between a real fighter and either camera", () => {
  const g = playerTown(),
    { terrain, city, camera } = setup(g);
  const objects = [];
  terrain.traverse((o) => {
    if (o.isMesh && o.geometry.attributes.dockLot && !o.material.transparent) objects.push(o);
  });
  const cast = new T.Raycaster(),
    point = new T.Vector3(),
    dir = new T.Vector3();
  const lens = new T.PerspectiveCamera(47.2, 1.586, 0.08, 85);
  const rows = [
    [7, 2],
    [9, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [9, 6],
    [10, 2],
    [11, 4],
  ];
  let blocked = 0;
  for (const [x, z] of rows) {
    const p = { x: (x - 8) * B.cell, z: z * B.cell };
    for (const a of [null, 0, Math.PI * 0.5, Math.PI * 1.5]) {
      if (a === null) {
        dir.set(0, 18.23, 23).normalize();
        cast.far = 21;
      } else {
        lens.position.set(p.x + Math.sin(a) * 6.974, 4.26, p.z + Math.cos(a) * 6.974);
        lens.lookAt(p.x, 1.041, p.z);
        lens.updateMatrixWorld();
        cast.far = 8;
      }
      const signature = city.mask(a === null ? camera : lens, p, [], null);
      const hidden = new Set(signature.split(".").map(Number));
      for (const y of [0.48, 1.024, 1.765]) {
        point.set(p.x, y, p.z);
        if (a !== null) dir.subVectors(lens.position, point).normalize();
        cast.set(point, dir);
        for (const hit of cast.intersectObjects(objects, false)) {
          const owner = hit.object.geometry.attributes.dockLot;
          const id = owner.getX(owner.isInstancedBufferAttribute ? hit.instanceId : hit.face.a);
          if (!id || hit.point.y <= 0.435) continue;
          assert(hidden.has(id), "covered by " + B.address(id - 1) + " at " + [x, z, y, a]);
          blocked++;
        }
      }
    }
  }
  assert(blocked > 50);
  city.dispose();
  A.release(terrain);
});

test("Both paid repairs follow the hammer, freeze with the clock, and fall with the leaf", () => {
  const g = playerTown(),
    r = g.raid;
  const { terrain, view, city } = setup(g);
  const bars = ["Carpenter · crossbar", "Carpenter · splint"].map((name) => view.scene.getObjectByName(name));
  const sealed = terrain.getObjectByName("Warehouse · sealed counters");
  assert(sealed && bars.every((t) => t && !t.visible));
  for (const part of sealed.children)
    assert.deepEqual(new Set(part.geometry.attributes.dockLot.array), new Set([at + 1]));
  const pins = bars.map((q) => q.children.at(-1).children[0].geometry);
  r.repairs = 1;
  r.joinery = 4.2;
  city.update(1);
  assert(bars[0].visible && !bars[1].visible);
  assert.equal(pins[0].drawRange.count, 0);
  assert(bars[0].position.y < -0.29);
  r.joinery = 3.74;
  city.update(1.46);
  assert.equal(pins[0].drawRange.count, pins[0].index.count / 3);
  city.update(1099);
  assert.equal(pins[0].drawRange.count, pins[0].index.count / 3);
  r.repairs = 2;
  r.joinery = 4.2;
  city.update(1100);
  assert(bars[1].visible);
  assert.equal(pins[0].drawRange.count, pins[0].index.count);
  assert.equal(pins[1].drawRange.count, 0);
  view.feedback = 0;
  city.update(1100);
  assert.equal(pins[1].drawRange.count, pins[1].index.count);
  assert.equal(Math.abs(bars[1].position.y), 0);
  r.door.hp = 0;
  city.update(1101);
  assert(bars.every((q) => !q.visible && q.parent.rotation.x < -1));
  city.dispose();
  A.release(terrain);
});
test("Side raids dock a real skiff outside the selected unsealed cell", () => {
  const g = playerTown();
  const normal = "Black fleet · landing skiff";
  const road = require("../../js/frost/raid-road");
  const coast = (g.raid.flank = road.flank(road.make(g.raid.net), g.raid.route));
  assert(coast && Math.abs(coast.x) >= 11.15);
  const { terrain, city } = setup(g);
  const boat = terrain.getObjectByName(normal);
  assert(boat && boat.children.length <= 4);
  assert.equal(boat.position.x, coast.x);
  assert.equal(boat.position.z, coast.z - B.cell / 2);
  const bounds = new T.Box3().setFromObject(boat, true);
  assert(bounds.max.x - bounds.min.x <= 2.16);
  assert(bounds.min.y < -0.693 && bounds.max.y > 2.1);
  const hull = terrain.getObjectByName("The captured cogs");
  const point = new T.Vector3();
  let clearance = Infinity;
  for (const part of hull.children) {
    if (!part.isMesh) continue;
    const vertices = part.geometry.attributes.position;
    for (let j = 0; j < vertices.count; j++) {
      point.fromBufferAttribute(vertices, j).applyMatrix4(part.matrixWorld);
      clearance = Math.min(clearance, bounds.distanceToPoint(point));
    }
  }
  assert(Number.isFinite(clearance) && clearance > 0.19);
  const toe = coast.z - B.cell / 2;
  assert(bounds.min.z < toe - 5.1 && bounds.max.z < toe + 0.408 && bounds.max.z > toe + 0.18);
  for (const part of boat.children) {
    if (!part.isMesh) continue;
    const a = part.geometry.attributes.position;
    for (let j = 0; j < a.count; j++) {
      assert(Number.isFinite(a.getX(j) + a.getY(j) + a.getZ(j)));
      // The hooks touch the coping, but no rigging or lantern projects
      // into the socket where the first enemy actually lands.
      if (a.getZ(j) > 0) assert(Math.abs(a.getX(j)) > 0.59 && a.getY(j) < 0.34);
    }
  }
  city.dispose();
  A.release(terrain);
});

const { harbor, beginner } = require("./raid-run"),
  Raid = require("../../js/frost/raid"),
  Gate = ctx.FrostGatewatch;
test("A paid tower guard spans and reloads, and both real shots leave the stock without clipping any lot", () => {
  const g = harbor(beginner);
  assert(g.enterRaid(Raid.stores(g.s)[0]));
  const r = g.raid,
    u = r.stations[0],
    q = r.watch;
  assert.equal(u.i, 23);
  const where = B.address(u.i);
  const oldDetail = A.detail,
    oldSoftware = A.software;
  A.configure(true);
  A.detail = "fast";
  const { terrain, view, city, camera } = setup(g);
  try {
    camera.position.set(u.x, 18.23, u.z + 19);
    camera.lookAt(u.x, 0, u.z - 4);
    camera.updateMatrixWorld();
    const body = view.scene.getObjectByName("Tower arbalest · " + where);
    assert(body && terrain.getObjectByName("Bow walk · " + where));
    assert.equal(body.userData.officer, r.crew[0][0]);
    const { geom, draw } = body.userData.hitSurface;
    const carried = body.getObjectByName("Windlass · carried quarrel");
    assert(carried);
    assert(geom.index.count < 30000 * 3);
    assert(draw.geometry.index.count < 10000 * 3);
    const combat = draw.material;
    view.frozen = {};
    const restore = A.studioSurface(view.scene);
    const studio = draw.material;
    assert.notEqual(studio, combat);
    city.mask(camera, g.h, [], r.door);
    assert.equal(draw.material, studio);
    assert.equal(draw.geometry, geom);
    restore();
    view.frozen = null;
    city.mask(camera, { x: u.x, z: u.z - 2.44 }, [], null);
    assert(!body.visible);
    city.mask(camera, g.h, [], r.door);
    assert(body.visible);
    assert.equal(draw.material, combat);
    assert(draw.geometry.index.count < 10000 * 3);
    const cast = new T.Raycaster(),
      beam = new T.Vector3(),
      here = new T.Vector3();
    const solids = [];
    terrain.traverse((o) => {
      // Include the sailcloth, rails and docked hulls as well as the
      // player's solid lots. A covered roof is still solid in 3D.
      if (o.isMesh && !o.material.transparent) solids.push(o);
    });
    assert(solids.length);
    let shots = 0,
      segmentCount = 0,
      flight = null,
      handLoaded = false;
    const position = geom.attributes.position;
    for (let i = 0; i < 367 && !g.result; i++) {
      g.step(0.02);
      g.advance(g.s.time + 20);
      view.t = g.time;
      city.update(g.time);
      city.mask(camera, g.h, g.enemies, r.door);
      if (flight) {
        const end = Gate.at(flight);
        beam.set(end.x, end.y, end.z).sub(cast.ray.origin);
        cast.far = beam.length();
        cast.ray.direction.copy(beam).normalize();
        const hit = cast.intersectObjects(solids, false)[0];
        assert(!hit, "crossed " + hit?.object.name + " at " + hit?.point.toArray());
        segmentCount++;
        cast.ray.origin.set(end.x, end.y, end.z);
        if (!q.flights.includes(flight)) flight = null;
      }
      const fire = q.flights.find((f) => f.u === u && f.age === 0);
      if (fire) {
        shots++;
        assert(body.visible);
        flight = fire;
        cast.ray.origin.set(fire.sx, fire.sy, fire.sz);
        body.userData.muzzle.getWorldPosition(here);
        assert(here.distanceTo(cast.ray.origin) < 1e-6);
        assert(carried.scale.x < 0.001);
      }
      if (carried.scale.x > 0.9) {
        const elapsed = g.time - u.last;
        assert(elapsed > 1.88 && elapsed < 2.47);
        handLoaded = true;
      }
      if (!fire && i % 31) continue;
      body.updateWorldMatrix(true, false);
      let foot = Infinity,
        head = -Infinity;
      for (let j = 0; j < position.count; j++) {
        here.fromBufferAttribute(position, j).applyMatrix4(body.matrixWorld);
        assert(Number.isFinite(here.x + here.y + here.z));
        foot = Math.min(foot, here.y);
        head = Math.max(head, here.y);
        if (here.y < 6.33) assert(Math.hypot(here.x - u.x, here.z - u.z) < 1.46);
      }
      assert(Math.abs(foot - 6.246) < 0.001 && head > 8);
    }
    assert(handLoaded);
    assert.equal(shots, 2);
    assert.equal(shots, q.hits);
    assert(segmentCount > 20);
  } finally {
    city.dispose();
    A.release(terrain);
    A.detail = oldDetail;
    A.configure(oldSoftware);
  }
  assert.equal(view.scene.children.length, 0);
  g.home();
  assert(Gate.equip(g, u.id, 2));
  assert(g.enterRaid(Raid.stores(g.s)[0]));
  assert.equal(g.raid.stations.length, 0);
  assert.equal(g.raid.towers, 1);
  const change = setup(g);
  assert(!change.terrain.getObjectByName("Bow walk · " + where));
  assert(!change.view.scene.getObjectByName("Tower arbalest · " + where));
  change.city.dispose();
  A.release(change.terrain);
});

test("Door shields withdraw one at a time and joiners tighten only the two purchased repairs", () => {
  const g = harbor(require("./raid-run").city),
    store = Raid.stores(g.s)[0],
    L = B.larder;
  for (const [i, id] of g.s.bastion.muster.order.entries()) Gate.equip(g, id, i % 2 ? 2 : 1);
  for (let i = 0; i < 2; i++) assert(L.sign(g, L.quote(g, store, "transfer", 1, 1)));
  assert(g.enterRaid(store));
  const r = g.raid,
    { terrain, city, view } = setup(g),
    find = (name) => view.scene.getObjectByName(name);
  assert.deepEqual(r.hand, [0, 2, 2]);
  const plates = r.crew[2].map((id) => find("Shield catch · " + id));
  const lights = r.crew[2].map((id) => find("Shield boss · " + id));
  const screw = (n, i) => find("Joiner screw · " + n + " · " + r.crew[1][i]);
  assert(plates.every((o, i) => o.userData.officer === r.crew[2][i]));
  assert(lights.every((o) => o.visible));
  assert(!screw(0, 0).parent.visible && !screw(1, 0).parent.visible);
  const ready = plates[0].position.y;
  g.click(Raid.Road.point(B.index(11, 9)));
  const wait = (check) => {
    for (let i = 0; i < 1200 && !check() && !g.result; i++) {
      g.step(0.02);
      g.advance(g.s.time + 20);
    }
    assert(check());
    city.update(g.time);
  };
  wait(() => r.watch.blocks === 1);
  const caught = g.time;
  wait(() => g.time - caught > 0.077);
  assert(plates[0].position.y > ready + 0.117);
  assert.equal(plates[1].position.y, ready);
  wait(() => g.time - caught > 0.6);
  assert(plates[0].position.y < ready - 0.219 && !lights[0].visible && lights[1].visible);
  assert(Raid.repair(g));
  city.update(g.time);
  const start = screw(0, 0).position.z;
  assert(screw(0, 0).parent.visible && !screw(1, 0).parent.visible);
  wait(() => r.joinery < 2.83);
  const mid = screw(0, 0).position.z;
  assert(mid < start && screw(0, 0).rotation.z !== screw(0, 1).rotation.z);
  city.update(88);
  assert.equal(screw(0, 0).position.z, mid);
  wait(() => !r.joinery && r.lost > 32);
  assert(screw(0, 0).position.z < mid);
  assert(Raid.repair(g));
  city.update(g.time);
  assert(screw(1, 1).parent.visible);
  const before = JSON.stringify(r.paid);
  view.feedback = 0;
  city.update(g.time);
  assert.equal(plates[0].rotation.x, 0);
  assert.equal(plates[1].rotation.x, 0);
  assert.equal(JSON.stringify(r.paid), before);
  assert.equal(L.food(L.hours(g.s, store).t), 0);
  wait(() => !r.door.hp);
  assert(plates.every((o) => !o.parent.visible));
  assert(!screw(0, 1).parent.visible && !screw(1, 1).parent.visible);
  city.dispose();
  A.release(terrain);
  assert.equal(view.scene.children.length, 0);
});

test("An unstarted inspection has its paid crew at rest without creating a battle or a ledger entry", () => {
  const g = harbor(beginner);
  const { s } = g;
  const swap = s.bastion.muster.order[1];
  Gate.equip(g, swap, 2);
  const at = Raid.stores(s)[0],
    before = JSON.stringify(s);
  const raid = Raid.plan(s, at);
  const { city, view, terrain, camera } = setup({ s, raid });
  const u = raid.stations[0],
    body = view.scene.getObjectByName("Tower arbalest · " + B.address(u.i));
  assert(body && view.scene.getObjectByName("Shield boss · " + swap).visible);
  const last = body.userData.hitSurface.geom.attributes.position;
  const still = last.array.slice();
  const gear = body.getObjectByName("Windlass · wheel");
  assert(gear);
  for (const t of [2, 65, 240]) {
    city.update(t);
    city.mask(camera, { x: 0, z: 0 }, [], raid.door);
    assert.equal(body.getObjectByName("Windlass · carried quarrel").scale.x, 0.0001);
    assert.equal(raid.watch, undefined);
    assert.equal(u.draw, 0);
  }
  assert.deepEqual(last.array, still);
  assert.equal(JSON.stringify(s), before);
  city.dispose();
  A.release(terrain);
  assert.equal(view.scene.children.length, 0);
});

test("Bridge braziers, soot and halos share the foreground cut in both raid lenses", () => {
  const g = playerTown();
  Object.assign(g, { zone: 0, time: 0, enemies: [], danger: [], nearest: () => null, s: {} });
  g.h.angle = 0;
  const { city, view, terrain, camera } = setup(g);
  const follow = vm.runInContext("FrostPursuit", ctx);
  Object.assign(view, {
    landscape: terrain,
    camera,
    t: 0,
    sky: new T.HemisphereLight(),
    sun: new T.DirectionalLight(),
    rim: new T.DirectionalLight(),
    gl: { shadowMap: {}, getPixelRatio: () => 1, setPixelRatio() {} },
    w: 960,
    h: 540,
    frozen: true,
    lens3: { zoom: 1 },
    focus: { ...g.h },
  });
  view.scene.fog = new T.Fog(0, 13, 62);
  const signals = [];
  terrain.traverse((o) => {
    if (o.userData.pierLight) signals.push(o);
  });
  assert.equal(signals.length, 4);
  const opacity = signals[0].material.opacity;
  const flames = view.scene.getObjectByName("Baskets of pitch"),
    smoke = view.scene.getObjectByName("Sea fret and soot");
  const weights = flames.material.uniforms.baskets.value;
  assert.equal(smoke.material.uniforms.baskets.value, weights);
  for (const cloud of [smoke, flames]) {
    const p = cloud.geometry.attributes;
    assert.equal(p.hearth.count, p.fire.count);
    const ids = new Set(p.hearth.array);
    assert(ids.size > 4);
    for (let i = 0; i < p.fire.count; i++) {
      const halo = signals[p.hearth.getX(i)];
      if (halo) assert(halo.position.distanceTo(new T.Vector3().fromBufferAttribute(p.fire, i)) < 1e-5);
    }
  }
  const frame = (x, y, z, yaw, pitch, r) => {
    const eye = new T.Vector3(
      x + r * Math.sin(yaw) * Math.cos(pitch),
      y + r * Math.sin(pitch),
      z + r * Math.cos(yaw) * Math.cos(pitch),
    );
    view.chase.trim.update({ x, z }, eye);
    for (const [i, o] of signals.entries()) {
      assert(Math.abs(o.material.opacity - opacity * weights[i]) < 1e-6);
      assert.equal(o.visible, weights[i] > 0);
    }
  };
  for (const software of [false, true]) {
    view.software = software;
    follow.start(view);
    frame(0, 0.914, -8.61, -0.61, 0.56, 8.37);
    assert.deepEqual(Array.from(weights), [0, 1, 1, 1]);
    frame(0, 1.15, -7.1, -1.306, 0.339, 6.33);
    assert.deepEqual(Array.from(weights), [0, 1, 1, 1]);
    frame(0, 0.914, -8.61, 0, 0.56, 8.37);
    assert(weights[0] > 0.55 && weights[0] < 0.61, "fade with the rim of the cut");
    frame(0, 0.92, -5, 2, 0.4, 7);
    assert.deepEqual(Array.from(weights), [1, 0, 0, 1]);
    follow.stop(view);
    assert.deepEqual(Array.from(weights), [1, 1, 1, 1]);
    assert(signals.every((o) => o.visible && o.material.opacity === opacity));
    assert.equal(view.camera, camera);
  }
  city.dispose();
  A.release(terrain);
  assert.equal(view.scene.children.length, 0);
});
