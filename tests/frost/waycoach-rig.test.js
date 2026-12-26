"use strict";
// These checks run the real Three assemblies and the same material bake
// used in combat. The radial sprite textures are the only Canvas calls.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const ctx = vm.createContext({
  AbortController,
  FrostWayline: require("../../js/frost/wayline"),
  document: {
    createElement: () => ({
      getContext: () => ({ fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }),
    }),
  },
});
for (const name of [
  "vendor/three-180.min",
  "js/frost/daylight",
  "js/frost/art",
  "js/frost/waycoach",
  "js/frost/passage",
]) {
  const file = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const Art = vm.runInContext("Art", ctx),
  T = Art.T;
const near = (a, b, eps = 1e-5) => assert(Math.abs(a - b) < eps, a + " expected " + b);
const point = (x, y, z) => new T.Vector3(x, y, z);
const world = (node, x = 0, y = 0, z = 0) => node.localToWorld(point(x, y, z));
const same = (a, b, eps = 1e-5) => near(a.distanceTo(b), 0, eps);
const all = (group, name) => {
  const found = [];
  group.traverse((n) => {
    if (n.name === name) found.push(n);
  });
  return found;
};
function bounds(group) {
  group.updateMatrixWorld(true);
  const box = new T.Box3(),
    v = new T.Vector3();
  group.traverseVisible((node) => {
    if (!node.isMesh || node.material.transparent) return;
    const p = node.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld));
  });
  return box;
}
function signature(car) {
  let tris = 0,
    draws = 0;
  const parts = [];
  car.traverseVisible((o) => {
    if (!o.isMesh || o.material.transparent) return;
    tris += o.geometry.index.count / 3;
    draws++;
    parts.push(o.id);
  });
  return { tris, draws, parts: parts.join(",") };
}
test("all 192 legal assemblies remain distinct on the same frame, fit the road and release their buffers", () => {
  for (const studio of [false, true]) {
    const car = Art.waycoach.create(studio),
      memory = new Set(),
      layouts = new Set();
    let n = 0;
    car.traverse((o) => {
      if (!o.isMesh) return;
      assert(!memory.has(o.geometry), "geometry must not be released twice");
      memory.add(o.geometry);
      o.geometry.addEventListener("dispose", () => n++);
      for (const attr of Object.values(o.geometry.attributes)) assert(attr.array.every(Number.isFinite));
    });
    for (let bay = 0; bay < 3; bay++)
      for (let p = 0; p < 4; p++)
        for (let d = 0; d < 4; d++)
          for (let f = 0; f < 4; f++) {
            const levels = Object.freeze([p, d, f]);
            car.userData.pose(Object.freeze({ levels, bay }), 1);
            const info = signature(car);
            layouts.add(info.parts);
            assert(info.draws <= 36, JSON.stringify(info));
            assert(info.tris > 19000 && info.tris < (studio ? 57000 : 36600), JSON.stringify(info));
            if (p === d && d === f) {
              const box = bounds(car);
              const size = box.getSize(new T.Vector3());
              near(size.x, 1.98, 0.02);
              near(size.y, 2.43, 0.02);
              near(size.z, 3.52, 0.02);
              near(box.min.y, 0, 0.001);
            }
          }
    assert.equal(layouts.size, 192);
    car.traverse((o) => {
      if (o.isMesh) assert(memory.has(o.geometry));
    });
    Art.release(car);
    assert.equal(n, memory.size);
  }
});
test("the tyre roll, linked steering, quartered cranks and fixed-length piston rods agree through turns and reversals", () => {
  const car = Art.waycoach.create();
  const spindles = all(car, "Coupling rod"),
    rods = all(car, "Driving rod"),
    shoes = all(car, "Crosshead"),
    shafts = all(car, "Piston rod"),
    track = car.getObjectByName("Track rod");
  const fore = [car.getObjectByName("Fore port"), car.getObjectByName("Fore starboard")];
  const rear = [car.getObjectByName("Aft port"), car.getObjectByName("Aft starboard")];
  const drive = car.getObjectByName("Running gear");
  const rolling = drive.userData.hitSurface.draw;
  const points = rolling.geometry.attributes.position;
  let lo = 1,
    hi = -1;
  for (let i = -88; i <= 88; i++) {
    const meters = i * 0.0871,
      turn = Math.sin(i * 0.193);
    car.userData.pose(
      { meters, turn, speed: Math.sign(i) * 3.1, hit: 0.69, hx: 1, health: 0.23, levels: [3, 3, 3] },
      1,
    );
    car.updateMatrixWorld(true);
    for (let j = 0; j < 2; j++) {
      const d = j * 2 - 1;
      const back = rear[j].getObjectByName("Rotor"),
        front = fore[j].getObjectByName("Rotor");
      // No slip at the bottom contact patch. Positive travel is +Z.
      near(Math.sin(back.rotation.x), Math.sin(meters / 0.416 + (j * Math.PI) / 2));
      near(back.rotation.x, front.rotation.x);
      near(rear[j].rotation.y, 0);
      same(world(spindles[j]), world(back, d * 0.219, 0.144, 0));
      same(world(spindles[j], 0, 1, 0), world(front, d * 0.219, 0.144, 0));
      same(world(track, 0, j, 0), world(fore[j], -d * 0.186, 0, -0.163));
      near(rods[j].scale.y, 0.668);
      same(world(rods[j]), world(back, d * 0.134, 0.144, 0));
      same(world(rods[j], 0, 1, 0), world(shoes[j]));
      near(shoes[j].position.y, 0.416);
      same(world(shafts[j]), world(shoes[j]));
      same(world(shafts[j], 0, 1, 0), point(d * 0.858, 0.416, 0.032));
      lo = Math.min(lo, shoes[j].position.z);
      hi = Math.max(hi, shoes[j].position.z);
    }
    if (Math.abs(turn) > 0.1) {
      const inner = turn > 0 ? 1 : 0;
      assert(Math.abs(fore[inner].rotation.y) > Math.abs(fore[1 - inner].rotation.y));
    }
    assert.equal(rolling.geometry.attributes.position, points);
    if (i % 9 === 0) near(bounds(rolling).min.y, 0, 0.0022);
  }
  near(hi - lo, 2 * 0.144, 0.001);
  // At a full turn only the wheel may wrap its angle. The optical drum
  // must not snap back to zero and the coupled fan keeps its own ratio.
  const rotor = car.getObjectByName("Rotary eclipse"),
    fan = car.getObjectByName("Condenser fan");
  const period = 0.416 * Math.PI * 2;
  car.userData.pose({ meters: period - 0.0001, levels: [0, 3, 3] }, 4);
  const a = rotor.rotation.y,
    b = fan.rotation.x;
  car.userData.pose({ meters: period + 0.0001, levels: [0, 3, 3] }, 4);
  near(a, rotor.rotation.y, 0.001);
  near(b, fan.rotation.x, 0.001);
  Art.release(car);
});
test("landing gear opens only the installed carriage, sockets follow the entire parent transform and the muzzle has a clear line of fire", () => {
  const car = Art.waycoach.create(),
    { pose, socket } = car.userData;
  const host = new T.Group();
  host.rotation.set(0.065, 0.95, 0.01);
  host.position.set(-4, 1, -0.3);
  car.position.set(3.4, 0.26, 9.52);
  car.rotation.y = -1.39;
  host.add(car);
  const at = car.position.clone(),
    facing = car.quaternion.clone();
  const target = new T.Vector3();
  for (const name of ["engine", "stack", "lamp", "bell", "cargo", "muzzle"]) {
    assert.equal(socket(name, target), target);
    assert(target.toArray().every(Number.isFinite));
  }
  assert.equal(socket("other"), null);
  const idle = socket("lamp");
  pose({ bay: 0, dock: 1 });
  assert(car.getObjectByName("Safe lid").rotation.x > 0.3);
  assert(!car.getObjectByName("Rescue coach").visible);
  near(car.getObjectByName("Landing feet").position.y, -0.0265);
  pose({ bay: 1, dock: 1 });
  const doors = all(car, "Coach door");
  assert(Math.abs(doors[0].rotation.y) > 1.4);
  near(doors[1].rotation.y, -doors[0].rotation.y);
  near(car.getObjectByName("Folding steps").rotation.x, 0);
  assert(!car.getObjectByName("Signal mortar").visible);
  pose({ bay: 2 });
  assert(idle.distanceTo(socket("lamp")) > 0.38);
  const gun = car.getObjectByName("Recoil slide");
  const ray = new T.Raycaster();
  const meshes = [];
  const levels = [3, 3, 3];
  pose({ bay: 2, levels });
  car.traverseVisible((o) => {
    if (o.isMesh && !o.material.transparent) meshes.push(o);
  });
  for (const tilt of [-0.207, 0, (5 * Math.PI) / 36])
    for (let i = 0; i < 20; i++) {
      const yaw = (i * Math.PI) / 10;
      pose({ bay: 2, levels, tilt, yaw });
      const muzzle = socket("muzzle");
      same(muzzle, world(gun, 0, 0, 0.995));
      const dir = point(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
      dir.transformDirection(car.matrixWorld);
      same(dir, muzzle.clone().sub(world(gun)).normalize());
      host.updateMatrixWorld(true);
      ray.set(muzzle, dir);
      ray.near = 0.001;
      ray.far = 2;
      const hits = ray.intersectObjects(meshes, false);
      assert.equal(hits.length, 0, "projectile obstructed by " + hits[0]?.object.parent.name + " at " + yaw);
      pose({ bay: 2, levels, tilt, yaw, fire: 1 });
      assert(socket("muzzle").distanceTo(muzzle) > 0.131);
      near(gun.position.z, -0.154);
    }
  for (const stop of [-0.207, (5 * Math.PI) / 36]) {
    pose({ bay: 2, levels, tilt: stop, fire: 1 });
    const point = socket("muzzle");
    pose({ bay: 2, levels, tilt: stop * 4, fire: 1 });
    same(socket("muzzle"), point);
  }
  same(car.position, at);
  near(car.quaternion.angleTo(facing), 0);
  Art.release(car);
  assert(!host.children.includes(car));
});
test("postal fire leaves along the bore, clears the corner lamps and reaches the original timed impact point", () => {
  const car = Art.waycoach.create();
  const { socket, pose, flight } = car.userData;
  const rig = { levels: [3, 3, 3], bay: 2 };
  const barrel = car.getObjectByName("Recoil slide");
  const ray = new T.Raycaster();
  // The targets touch the end cap of the chassis collision capsule.
  // Probe the outer edge of the 16 cm casing, not only its centreline.
  for (const d of [-1, 1])
    for (const k of [0, 12, 18, 19]) {
      const theta = (d * k * Math.PI) / 128;
      const range = 0.774 * Math.cos(theta) + Math.sqrt(1.326 ** 2 - (0.774 * Math.sin(theta)) ** 2);
      const target = { x: range * Math.sin(theta), z: range * Math.cos(theta) };
      pose({ ...rig, tilt: 0.1, yaw: theta - (k > 12 ? d * 0.089 : 0) });
      car.updateMatrixWorld(true);
      const path = flight(target),
        hull = [];
      car.traverseVisible((o) => {
        if (o.isMesh && !o.material.transparent && o.parent !== barrel) hull.push(o);
      });
      const a = point(),
        b = point(),
        axis = point();
      for (let i = 0; i < 8; i++) {
        path(i / 8, a);
        path((i + 1) / 8, b);
        a.y -= 0.085;
        b.y -= 0.085;
        ray.set(a, axis.subVectors(b, a).normalize());
        ray.far = a.distanceTo(b);
        const hits = ray.intersectObjects(hull, false);
        assert.equal(hits.length, 0, "shell grazed " + hits[0]?.object.parent.name + " near " + theta);
      }
    }
  const yaw = 0.513;
  car.position.set(-3, 0.018, -14);
  car.rotation.y = yaw;
  for (const range of [2.11, 4.7, 14.72]) {
    const tilt = Math.max(0.1, 0.067 + range * 0.014);
    pose({ ...rig, tilt });
    const target = world(car, 0, 0.402, range),
      from = socket("muzzle");
    const bore = from.clone().sub(world(barrel)).normalize();
    const duration = 0.23 + range * 0.023,
      round = { x: target.x, z: target.z, t: duration, max: duration };
    const path = flight(round);
    const heading = point();
    same(path(0, point(), heading), from);
    same(heading, bore);
    same(path(1, point()), target);
    if (range < 3) assert(path(0.1, point()).y < from.y + 0.031, "point-blank shell vaulted over target");
    let shell, tick;
    const view = {
      passage: { rig: car },
      sparks() {},
      timed(mesh, life, step) {
        shell = mesh;
        near(life, duration);
        tick = step;
      },
    };
    Art.passage.event(view, { type: "fire", dest: round });
    same(shell.position, from);
    same(point(0, 1, 0).applyQuaternion(shell.quaternion), bore);
    // Recoil and aiming at a different enemy must not bend a launched round.
    pose({ ...rig, yaw: 2, tilt: 0.27, fire: 1 });
    round.t = duration * 0.38;
    tick(0.55);
    same(shell.position, path(0.62, point(), heading));
    same(point(0, 1, 0).applyQuaternion(shell.quaternion), heading);
    assert(shell.visible);
    round.t = -0.001;
    tick(0.96);
    same(shell.position, target);
    assert(!shell.visible);
    near(round.max, duration);
    Art.release(shell);
  }
  Art.release(car);
});
test("stationary combat leaves the wheel buffers untouched while live effects upload only active quads", () => {
  const car = Art.waycoach.create();
  const host = new T.Group();
  host.add(car);
  const gear = car.getObjectByName("Running gear").userData.hitSurface.draw.geometry;
  const effects = ["Steam", "Lamp bloom"].map((name) => car.getObjectByName(name).geometry);
  const { pose } = car.userData;
  const state = { bay: 2, dock: 1, meters: 19.4, turn: -0.46 };
  pose(state, 0);
  const before = gear.attributes.position.version;
  const normals = gear.attributes.normal.version;
  const anchor = car.getObjectByName("Track rod");
  const rest = world(anchor);
  for (let i = 0; i <= 36; i++) {
    const q = 1 - i / 36;
    host.position.set(0, q, -3);
    host.rotation.y = q;
    pose({ ...state, health: 0.31, fire: q, repair: q, hit: q, hx: 1, whistle: q }, i / 60);
    same(host.worldToLocal(world(anchor)), rest);
    assert.equal(gear.attributes.position.version, before);
    assert.equal(gear.attributes.normal.version, normals);
    for (const geo of effects) {
      const vertices = (geo.drawRange.count / 6) * 4;
      assert(vertices > 0);
      for (const attr of ["position", "color", "puff"]) {
        const field = geo.attributes[attr];
        assert.equal(field.updateRanges.length, 1);
        assert.equal(field.updateRanges[0].start, 0);
        assert.equal(field.updateRanges[0].count, vertices * field.itemSize);
      }
    }
  }
  pose({ ...state, turn: 0 });
  assert(gear.attributes.position.version > before);
  assert(world(anchor).distanceTo(host.localToWorld(rest)) > 0.01);
  Art.release(car);
});
test("shock, whistle, destruction and repairs are reversible pose samples, never cumulative changes", () => {
  const car = Art.waycoach.create(),
    { pose, socket } = car.userData;
  const frame = car.getObjectByName("Sprung body");
  const idle = socket("bell");
  const glow = car.getObjectByName("Lamp bloom"),
    steam = car.getObjectByName("Steam");
  const fire = car.getObjectByName("Reflector").children[0].material;
  const normal = glow.geometry.drawRange.count,
    smoke = steam.geometry.drawRange.count;
  const circuit = fire.color.clone();
  for (const [hx, hz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    pose({ hit: 1, hx, hz }, 0.2);
    assert(frame.position.x * hx + frame.position.z * hz < 0);
    assert(frame.rotation.z * hx - frame.rotation.x * hz > 0);
    assert(glow.geometry.drawRange.count > normal);
  }
  pose({ whistle: 1 }, 0);
  assert(idle.distanceTo(socket("bell")) > 0.07);
  assert(steam.geometry.drawRange.count > smoke);
  pose({ health: 0 }, 0);
  assert(fire.color.r < circuit.r * 0.1);
  for (const part of ["Broken glass", "Chipped firebox", "Torn fastening"])
    assert(car.getObjectByName(part).visible);
  pose({ health: 0.21, repair: 1 }, 0.3);
  assert(glow.geometry.drawRange.count > normal + 40);
  const event = Object.freeze({
    speed: 3.45,
    meters: 211.14,
    health: 0.14,
    turn: 0.7,
    levels: Object.freeze([3, 3, 3]),
    bay: 2,
    hit: 0.64,
    hx: -1,
    hz: 0.8,
    repair: 0.91,
    whistle: 0.88,
    fire: 0.47,
    tilt: 0.24,
  });
  pose(event, 4);
  const cannon = socket("muzzle"),
    lamp = socket("lamp");
  const values = () =>
    [steam, glow].map((node) => {
      const geom = node.geometry;
      assert(geom.drawRange.count > 0 && geom.drawRange.count <= geom.index.count);
      const count = (geom.drawRange.count / 6) * 4;
      return ["position", "puff", "color"].map((name) => {
        const field = geom.attributes[name],
          data = field.array.slice(0, field.itemSize * count);
        assert(data.every(Number.isFinite));
        return data;
      });
    });
  const first = values();
  pose();
  same(socket("bell"), idle);
  assert(fire.color.equals(circuit));
  assert(!car.getObjectByName("Broken glass").visible);
  pose(event, 4);
  same(socket("muzzle"), cannon);
  same(socket("lamp"), lamp);
  assert.deepEqual(values(), first);
  Art.release(car);
});
