"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");

const ctx = vm.createContext({
  AbortController,
  atob,
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          {
            createRadialGradient: () => ({ addColorStop() {} }),
            createLinearGradient: () => ({ addColorStop() {} }),
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          },
          { get: (obj, k) => obj[k] ?? (() => {}) },
        ),
    }),
  },
});
const parts = ["daylight", "art", "contours", "pose-stream", "hart"];
for (const src of ["vendor/three-180.min", ...parts.map((part) => "js/frost/" + part)]) {
  const file = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const Art = vm.runInContext("Art", ctx),
  T = Art.T;

const O = require("../../js/frost/outlands"),
  { world } = require("./hunt-fixture");
function rig(game) {
  const contacts = [];
  const ride = { on: true, mix: 1, angle: 0, speed: 0, turn: 0, distance: 0 };
  const g = game ?? { s: { range: { coat: 0 } }, h: { x: 4, z: -11 }, range: { ride } };
  const view = {
    game: g,
    treads: {
      hoof(x, z, right, front) {
        contacts.push({ x, z, right, front });
      },
    },
  };
  const root = Art.hart.build(view);
  const advance = (dt) => {
    const pose = Art.hart.step(view, root, dt);
    root.updateMatrixWorld(true);
    return pose;
  };
  const move = (speed, turn, dt) => {
    ride.angle += dt * turn;
    ride.distance += dt * speed;
    ride.speed = speed;
    ride.turn = turn;
    g.h.x += Math.sin(ride.angle) * dt * speed;
    g.h.z += Math.cos(ride.angle) * dt * speed;
    return advance(dt);
  };
  return { root, view, g, ride: g.range.ride, contacts, advance, move };
}
const soles = (root) => root.children.filter((o) => o.name === "分趾蹄");
const anchor = (root, p) => root.worldToLocal(p.getWorldPosition(new T.Vector3()));
const center = (part, j) => {
  const mean = new T.Vector3();
  for (let k = 0; k < 6; k++) mean.add(new T.Vector3().fromArray(part.p, (j * 7 + k) * 3));
  return mean.multiplyScalar(1 / 6);
};
test("the saddle pose follows real stirrups and both flexing reins through acceleration and banking", () => {
  const { root, g, advance, move, ride } = rig();
  ride.mix = 0;
  assert.equal(advance(0.016).mix, 0);
  assert(!root.visible && !root.children.length);
  ride.mix = 0.5;
  const before = structuredClone(g);
  const seat = advance(0.016);
  assert(root.visible);
  assert.deepEqual(g, before);
  assert(Math.abs(seat.seat.y - 1.43) < 0.008);
  const { parts, geom } = root.userData.hitSurface;
  const lines = parts.filter((p) => p.joint.name === "缰绳");
  assert.equal(lines.length, 2);
  for (const attr of Object.values(geom.attributes)) assert(attr.array.every(Number.isFinite));
  const { draw } = root.userData.hitSurface;
  const original = draw.geometry;
  const marker = ["左镫", "右镫"].map((n) => root.getObjectByName(n));
  let yaw = 0,
    roll = 0;
  ride.mix = 1;
  for (let i = 0; i < 96; i++) {
    const pose = move(Math.min(i * 0.31, 10.5), i < 35 ? 0 : 2.51, 1 / 60);
    roll = Math.max(roll, -pose.roll);
    yaw = Math.max(yaw, pose.angle);
    assert.equal(pose, seat);
    assert.equal(draw.geometry, original);
    for (let j = 0; j < 2; j++) {
      assert(anchor(root, marker[j]).distanceTo(pose.stirrups[j]) < 1e-6);
      assert(center(lines[j], 0).distanceTo(pose.reins[j]) < 1e-6);
      const length = center(lines[j], 12).distanceTo(pose.reins[j]);
      assert(length > 0.68 && length < 1.53);
    }
  }
  assert(yaw > 1.6 && roll > 0.15);
  Art.release(root);
});
test("the walk, trot and gallop hold planted soles and emit one correctly located tread per landing", () => {
  const { root, advance, move, ride, contacts } = rig();
  advance(0.016);
  const feet = soles(root);
  assert.equal(feet.length, 4);
  const samples = feet.map(() => ({ ground: null }));
  let checks = 0,
    maxAir = 0;
  for (const [speed, turn, dt] of [
    [2, 0, 0.02],
    [4, 0, 1 / 60],
    [10.5, -2.6, 0.025],
    [13.2, 0, 1 / 60],
  ]) {
    contacts.length = 0;
    let highest = 0,
      air = 0;
    for (let t = 0; t < 1.64; t += dt) {
      const first = contacts.length;
      const pose = move(speed, turn, dt);
      const landings = contacts.slice(first);
      let lifted = 0;
      for (const [i, foot] of feet.entries()) {
        const last = samples[i].ground;
        if (foot.userData.planted) {
          const at = foot.getWorldPosition(new T.Vector3());
          assert(Math.abs(at.y) < 1e-7);
          if (last) {
            assert(at.distanceTo(last) < 1e-6, "a hoof skated across the ground");
            checks++;
          }
          samples[i].ground = at;
        } else {
          lifted++;
          samples[i].ground = null;
          highest = Math.max(highest, foot.position.y);
        }
      }
      if (lifted === 4) air++;
      const touched = new Set();
      for (const hit of landings) {
        const i = Number(hit.right) * 2 + Number(!hit.front);
        const at = samples[i].ground;
        assert(at && !touched.has(i));
        touched.add(i);
        assert(Math.hypot(hit.x - at.x, hit.z - at.z) < 1e-6);
      }
      assert.equal(pose.speed, speed);
    }
    assert(contacts.length >= 4);
    if (speed > 10) {
      maxAir = Math.max(maxAir, air);
      assert(highest > 0.3 && contacts.length >= 14);
      assert.equal(new Set(contacts.map((h) => Number(h.right) * 2 + Number(!h.front))).size, 4);
    } else assert(highest < 0.251);
  }
  assert(checks > 310 && maxAir > 8);
  const struck = contacts.length;
  for (let i = 0; i < 42; i++) move(0, 0, 0.02);
  assert.equal(contacts.length, struck);
  assert(feet.every((f) => f.userData.planted && Math.abs(f.position.y) < 1e-7));
  ride.mix = 0.44;
  for (let i = 0; i < 32; i++) move(11, 0, 0.02);
  assert.equal(contacts.length, struck);
  Art.release(root);
});
test("a gallop sweeps each toe back before touchdown at both low and high refresh rates", () => {
  for (const fps of [30, 120]) {
    const { root, advance, move } = rig();
    const dt = 1 / fps;
    advance(dt);
    const feet = soles(root);
    const previous = feet.map(() => new T.Vector3());
    const here = new T.Vector3();
    const ground = feet.map(() => true);
    let distance = 0,
      landings = 0;
    for (let n = 0; n < fps * 1.9; n++) {
      move(Math.min(13.2, (26 * n) / fps), 0, dt);
      for (const [i, f] of feet.entries()) {
        f.getWorldPosition(here);
        if (n > 0.64 * fps && !ground[i] && f.userData.planted) {
          // On the last airborne frame the toe should already be
          // braking in world space, before the contact pin takes over.
          distance += here.distanceTo(previous[i]);
          landings++;
        }
        previous[i].copy(here);
        ground[i] = f.userData.planted;
      }
    }
    assert(landings >= 11 && landings <= 15);
    assert(distance / (landings * dt) < 3.75, "toe struck at running speed");
    Art.release(root);
  }
});

test("the inside hoof clears the other leg and the opposite shoulder stays tucked on a mounted pivot", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const { g } = world(7);
    assert(g.roam() && O.ride(g));
    Object.assign(g.h, O.R.point(-27, 42));
    const { root, ride, advance, contacts } = rig(g);
    let feet,
      last,
      fastest = 0,
      turn = 0;
    function frame() {
      g.step(dt);
      const pose = advance(dt);
      assert.equal(pose.mix, ride.mix);
      if (!pose.mix) return;
      feet ??= soles(root);
      const now = feet.map((foot, i) => {
        const p = foot.position;
        const side = i < 2 ? -1 : 1;
        // A cloven hoof and its keratin rim span about 16 cm.
        assert(side * p.x > 0.081 && side * p.x < 0.49, "crossed legs or splayed shoulders");
        const sample = {
          yaw: foot.quaternion.clone(),
          world: foot.getWorldPosition(new T.Vector3()),
          pin: foot.userData.planted,
        };
        if (last) {
          if (last[i].pin && sample.pin) assert(last[i].world.distanceTo(sample.world) < 1e-6);
          assert(sample.yaw.angleTo(last[i].yaw) < 27 * dt, "ankle snapped between road segments");
        }
        return sample;
      });
      last = now;
      fastest = Math.max(fastest, ride.speed);
      turn = Math.max(turn, Math.abs(ride.turn));
    }
    for (const goal of [O.R.point(-49, 42), O.R.point(-26, 38)]) {
      assert(O.travel(g, goal));
      for (let i = 0; g.range.active && i * dt < 6; i++) frame();
      assert(!g.range.active && ride.on);
    }
    assert(fastest > 10 && turn > 5 && contacts.length > 20);
    g.direction(0, 0);
    for (let i = 0; i * dt < 0.6; i++) frame();
    assert(feet.every((f) => f.userData.planted));
    Art.release(root);
  }
});

test("a beach stop and immediate turn keep each loaded knee coupled to the hoof", () => {
  const { g } = world(7);
  assert(g.roam() && O.ride(g));
  Object.assign(g.h, O.R.point(1.1, 71));
  const { root, ride, advance } = rig(g);
  const dt = 1 / 120;
  let joints,
    last,
    blocked = false;
  for (const [x, z, frames] of [
    [0, 1, 216],
    [1, 1, 168],
    [0, 1, 78],
    [-1, -1, 107],
  ]) {
    g.direction(x, z);
    for (let frame = 0; frame < frames; frame++) {
      g.step(dt);
      advance(dt);
      assert(ride.on);
      if (ride.mix === 1 && z > 0 && ride.speed < 0.7) blocked = true;
      joints ??= root.children.filter((node) => ["前臂", "胫骨", "掌骨", "跖骨"].includes(node.name));
      const now = joints.map((part) => part.position.clone());
      // The short stop between these two steering inputs interrupts
      // a settling step with a forefoot still off the ground.
      if (last) now.forEach((p, i) => assert(p.distanceTo(last[i]) < dt * 17, "knee snapped on restart"));
      last = now;
    }
  }
  assert(ride.on && blocked && joints.length === 8);
  Art.release(root);
});

test("an actual overland reversal, braking and dismount cannot drag the rig or leave stale prints", () => {
  const { g } = world();
  assert(g.roam() && O.ride(g));
  const { root, contacts, ride, advance } = rig(g);
  const step = (x, z, n) => {
    g.direction(x, z);
    for (let i = 0; i < n; i++) {
      g.step(0.025);
      const state = structuredClone(g.range.ride);
      const pose = advance(0.025);
      assert.deepEqual(g.range.ride, state);
      assert.equal(root.visible, ride.mix > 0);
      if (root.visible) {
        assert.equal(pose.angle, ride.angle);
        assert.equal(root.position.x, g.h.x);
        assert.equal(root.position.z, g.h.z);
        assert(Number.isFinite(pose.seat.y + pose.pitch + pose.roll));
      }
    }
  };
  step(0, -1, 38);
  assert(ride.speed > 9);
  const original = root.userData.hitSurface;
  step(0, 1, 64);
  step(0, 0, 26);
  assert(Math.cos(ride.angle) > 0.96 && ride.speed < 0.1);
  assert(contacts.length > 8);
  const last = contacts.length;
  assert(O.ride(g));
  step(0, 0, 23);
  assert(!root.visible);
  assert(O.ride(g));
  step(0, 0, 22);
  assert.equal(contacts.length, last);
  assert.equal(root.userData.hitSurface, original);
  assert(O.leave(g));
  assert(!advance(0).mix && !root.visible);
  Art.release(root);
});

test("all four coats keep a single articulated draw, unchanged contact geometry, and reversible dye", () => {
  const { g, root, advance, contacts } = rig();
  advance(0);
  const { geom, draw } = root.userData.hitSurface;
  const surface = geom.attributes;
  const positions = surface.position.array.slice(),
    initial = surface.color.array.slice();
  assert(surface.hartSpots.array.some((x) => x > 0));
  const swatches = [];
  for (const [id, name] of ["赤麋", "苔影", "铜焰", "霜华"].entries()) {
    g.s.range.coat = id;
    advance(0);
    assert.equal(root.name, name);
    assert.equal(root.userData.hitSurface.draw, draw);
    assert.equal(root.userData.hitSurface.geom, geom);
    assert.deepEqual(surface.position.array, positions);
    const colors = surface.color.array;
    assert(colors.every(Number.isFinite));
    for (const old of swatches) {
      let changed = 0;
      for (let j = 0; j < old.length; j += 3)
        if (Math.abs(colors[j] - old[j]) + Math.abs(colors[j + 1] - old[j + 1]) > 0.05) changed++;
      assert(changed > 3000);
    }
    swatches.push(colors.slice());
  }
  g.s.range.coat = 0;
  advance(0);
  assert.deepEqual(initial, surface.color.array);
  assert.equal(contacts.length, 0);
  Art.release(root);
});

const names = ["银叶冠", "熔铜甲裙", "月光羽披"];
const fittings = (root) => names.map((name) => root.getObjectByName(name));
test("all 64 tack combinations change only the selected bone attachments, even on paused previews", () => {
  const { g, root, advance, contacts } = rig();
  const pose = advance(0);
  const surface = root.userData.hitSurface;
  const { position, color } = surface.geom.attributes;
  const skin = position.array.slice(),
    coat = color.array.slice();
  const levels = [0, 0, 0];
  g.s.storm = { tack: levels };
  const sizes = names.map(() => [0]);
  const resources = [];
  let old = fittings(root);
  for (let mask = 0; mask < 64; mask++) {
    const before = levels.slice();
    for (let i = 0; i < 3; i++) levels[i] = (mask >> (2 * i)) & 3;
    const saved = structuredClone(g.s);
    assert.equal(advance(0), pose);
    assert.deepEqual(g.s, saved);
    assert.equal(root.userData.hitSurface, surface);
    const next = fittings(root);
    const visible = [];
    root.traverseVisible((o) => {
      if (o.isMesh && o.castShadow && o !== surface.draw) visible.push(o);
    });
    assert.equal(visible.length, levels.filter(Boolean).length);
    for (const [i, m] of next.entries()) {
      assert.equal(!!m, !!levels[i]);
      if (levels[i] === before[i]) assert.equal(m, old[i]);
      if (!m || m === old[i]) continue;
      assert.equal(m.parent.name, i ? "背脊" : "枕骨");
      assert(visible.includes(m) && !m.userData.hitSurface);
      for (const r of [m.material, m.geometry, m.customDepthMaterial]) {
        const resource = { disposed: 0 };
        resources.push(resource);
        r.addEventListener("dispose", () => resource.disposed++);
      }
      if (!sizes[i][levels[i]]) {
        const geom = m.geometry;
        const count = geom.attributes.position.count;
        assert(geom.index.array.every((j) => j < count));
        for (const a of Object.values(geom.attributes)) assert(a.array.every(Number.isFinite));
        const v = new T.Vector3();
        for (let j = 0; j < count; j++)
          assert(Math.abs(v.fromBufferAttribute(geom.attributes.normal, j).length() - 1) < 1e-5);
        sizes[i][levels[i]] = count;
      }
    }
    old = next;
  }
  for (const [none, first, second, third] of sizes) assert(none < first && first < second && second < third);
  assert(old.reduce((v, o) => v + o.geometry.attributes.position.count, 0) < 6300);
  assert(old.reduce((v, o) => v + o.geometry.index.count / 3, 0) < 5600);
  assert.deepEqual(position.array, skin);
  assert.deepEqual(color.array, coat);
  assert.equal(contacts.length, 0);
  Art.release(root);
  assert(
    resources.every((r) => r.disposed === 1),
    "each geometry, finish and depth pass releases once",
  );
});

test("tack dyes are reversible and isolated between the travelling stag and a camp preview", () => {
  const { g, root, advance } = rig();
  const preview = rig();
  const swatches = () => fittings(root).map((m) => m.geometry.attributes.color.array.slice());
  for (const rank of [1, 2, 3]) {
    g.s.storm = { tack: [rank, rank, rank] };
    advance(0);
    const pieces = fittings(root);
    const samples = [swatches()];
    for (const id of [1, 2, 3]) {
      g.s.range.coat = id;
      advance(0);
      const next = swatches();
      for (const [i, m] of fittings(root).entries()) {
        assert.equal(m, pieces[i]);
        for (const past of samples) assert.notDeepEqual(past[i], next[i]);
      }
      samples.push(next);
    }
    g.s.range.coat = 0;
    advance(0);
    assert.deepEqual(swatches(), samples[0]);
  }
  const natural = swatches();
  preview.g.s.storm = { tack: [1, 2, 0] };
  preview.g.s.range.coat = 3;
  preview.advance(0);
  assert.deepEqual(fittings(preview.root).map(Boolean), [true, true, false]);
  Art.release(preview.root);
  assert.deepEqual(swatches(), natural);
  for (const invalid of [null, 3, "333", [1, 2], [1.5, 4, -1], [true, "3", NaN]]) {
    g.s.storm.tack = invalid;
    advance(0);
    assert(!fittings(root).some(Boolean));
  }
  Art.release(root);
});

test("tack follows the same mount and shadow transition without disturbing the seat, reins or gait", () => {
  const plain = rig(),
    dressed = rig();
  dressed.g.s.storm = { tack: [3, 3, 3] };
  for (const r of [plain, dressed]) {
    r.ride.mix = 0.25;
    r.advance(0.016);
  }
  const pieces = fittings(dressed.root);
  const uniforms = pieces.map((m) => {
    const depth = { ...T.ShaderLib.depth, uniforms: {} },
      coat = { ...T.ShaderLib.phong, uniforms: {} };
    m.customDepthMaterial.onBeforeCompile(depth);
    m.material.onBeforeCompile(coat);
    assert.match(depth.vertexShader, /hartJoint\*vec4/);
    assert.match(coat.vertexShader, /hartJoint\*vec4/);
    assert.equal(depth.uniforms.hartJoint, coat.uniforms.hartJoint);
    assert.equal(depth.uniforms.hartMix, coat.uniforms.hartMix);
    return depth.uniforms;
  });
  const feather = pieces[2],
    rest = feather.rotation.x;
  const inverse = new T.Matrix4();
  for (let i = 0; i < 120; i++) {
    const speed = Math.min(i * 0.49, 13.2),
      turn = i < 55 ? 2.65 : -2.65;
    const mix = Math.min(1, (i + 5) / 20, (122 - i) / 20);
    dressed.ride.mix = plain.ride.mix = mix;
    assert.deepEqual(dressed.move(speed, turn, 1 / 60), plain.move(speed, turn, 1 / 60));
    inverse.copy(dressed.root.matrixWorld).invert();
    for (const [j, m] of pieces.entries()) {
      const { hartMix, hartJoint } = uniforms[j];
      assert.equal(hartMix.value, mix);
      if (mix < 1) {
        const bone = new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld);
        assert(bone.elements.every((v, k) => Math.abs(v - hartJoint.value.elements[k]) < 1e-6));
      }
    }
    if (i === 80) assert(feather.rotation.x > rest + 0.06);
  }
  assert.deepEqual(plain.contacts, dressed.contacts);
  assert(plain.contacts.length > 8);
  Art.release(plain.root);
  Art.release(dressed.root);
});

test("changing software quality reuses each fitting and retires the old finish once", () => {
  const { root, g, advance } = rig();
  const quality = Art.detail,
    software = Art.software;
  try {
    Art.configure(true);
    Art.detail = "fast";
    g.s.storm = { tack: [3, 2, 1] };
    advance(0);
    const old = fittings(root);
    const previous = old.map((m) => m.material);
    const disposal = [0, 0, 0];
    previous.forEach((m, i) => m.addEventListener("dispose", () => disposal[i]++));
    Art.detail = "fine";
    advance(1 / 60);
    for (const [i, m] of fittings(root).entries()) {
      assert.equal(m, old[i]);
      assert.notEqual(m.material, previous[i]);
      assert.equal(disposal[i], 1);
      const shader = { ...m.material, uniforms: {} };
      m.material.onBeforeCompile(shader);
      assert.match(shader.vertexShader, /hartJoint\*vec4/);
      assert.match(shader.fragmentShader, /hartMix/);
    }
  } finally {
    Art.release(root);
    Art.configure(software);
    Art.detail = quality;
  }
});

test("the loose reins at camp clip to the front saddle studs and return to the rider without a tick", () => {
  const { root, ride, advance } = rig();
  const hands = advance(0).reins.map((p) => p.clone());
  const body = root.getObjectByName("背脊");
  const neck = root.getObjectByName("颈根");
  const lines = root.userData.hitSurface.parts.filter((p) => p.joint.name === "缰绳");
  ride.preview = true;
  for (let n = 0; n < 90; n++) {
    advance(n ? 0.1 : 0);
    for (const [i, line] of lines.entries()) {
      const end = body.worldToLocal(root.localToWorld(center(line, 0)));
      assert(end.distanceTo(new T.Vector3(i ? 0.324 : -0.324, 1.244, 0.233)) < 1e-6);
      for (let k = 1; k < 12; k++) {
        const p = neck.worldToLocal(root.localToWorld(center(line, k)));
        assert(Math.hypot(p.x / 0.235, (p.y - 0.377) / 0.283, (p.z - 0.21) / 0.283) > 1);
      }
    }
  }
  delete ride.preview;
  advance(0);
  for (const [i, line] of lines.entries()) assert(center(line, 0).distanceTo(hands[i]) < 0.007);
  Art.release(root);
});

test("the crown clears the moving ears and both skirts leave room for the bags, tail and stirrups", () => {
  const { root, g, advance, move } = rig();
  g.s.storm = { tack: [3, 3, 3] };
  advance(0);
  const [crown, skirt, mantle] = fittings(root);
  const ears = ["左耳", "右耳"].map((name) => root.getObjectByName(name));
  const tail = root.getObjectByName("短尾");
  const transform = new T.Matrix4(),
    point = new T.Vector3();
  function check(mesh, bone, outside) {
    transform.copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld);
    const position = mesh.geometry.attributes.position;
    for (let j = 0; j < position.count; j++) {
      point.fromBufferAttribute(position, j).applyMatrix4(transform);
      assert(outside(point), mesh.name + " intersects " + bone.name);
    }
  }
  check(crown, crown.parent, ({ x, y, z }) => Math.hypot(Math.abs(x) - 0.128, y - 0.024, z - 0.113) > 0.09);
  check(skirt, skirt.parent, ({ z }) => z < -0.1);
  for (let i = 0; i < 84; i++) {
    move(Math.min(13.2, i * 0.5), i < 39 ? 3 : -3, 1 / 30);
    if (i % 6) continue;
    for (const [j, ear] of ears.entries())
      check(crown, ear, ({ x, y, z }) => {
        const u = j ? x : -x;
        return Math.hypot((u - 0.138) / 0.16, (y - 0.63 * u) / 0.075, (z + 0.23 * u) / 0.05) > 1;
      });
    for (const piece of [skirt, mantle])
      check(
        piece,
        piece.parent,
        ({ x, y, z }) =>
          Math.hypot((Math.abs(x) - 0.243) / 0.1, (y - 1.217) / 0.137, (z + 0.518) / 0.129) > 1,
      );
    check(mantle, tail, ({ x, y, z }) => Math.hypot(x / 0.07, (y + 0.095) / 0.134, (z + 0.068) / 0.076) > 1);
  }
  Art.release(root);
});

test("each planted hoof and its shadow meet the hill without feeding height into the next step", () => {
  const flat = rig();
  const hill = rig();
  // The final renderer will translate the whole actor by the height of
  // its root. The skeletal pass must continue to work in local metres.
  const y = (x, z) => 4.2 + 0.12 * x - 0.16 * z;
  const up = new T.Vector3(-0.12, 1, 0.16).normalize();
  hill.view.rangeGround = { userData: { highlands: { altitude: y } } };
  for (const sample of [flat, hill]) sample.advance(0);
  const feet = soles(hill.root);
  const level = soles(flat.root);
  const shadows = hill.root.children.filter((o) => o.userData.floorContact);
  const geometry = shadows.map((o) => o.geometry.attributes.position.array.slice());
  assert.equal(shadows.length, 5);
  const marker = ["左镫", "右镫"].map((n) => hill.root.getObjectByName(n));
  const lines = hill.root.userData.hitSurface.parts.filter((p) => p.joint.name === "缰绳");
  const poll = hill.root.getObjectByName("枕骨");
  const last = feet.map(() => null);
  const direction = (node, x, y, z) =>
    new T.Vector3(x, y, z).applyQuaternion(node.getWorldQuaternion(new T.Quaternion()));
  let held = 0;
  for (let i = 0; i < 184; i++) {
    const speed = Math.max(0, Math.min(i * 0.49, (152 - i) * 0.79, 13.2));
    const turn = i < 121 ? 2.62 : i < 147 ? -4.7 : 0;
    flat.move(speed, turn, 1 / 60);
    const pose = hill.move(speed, turn, 1 / 60);
    const h = hill.g.h;
    const base = y(h.x, h.z);
    assert.equal(hill.root.position.y, 0);
    assert(shadows.every((m) => direction(m, 0, 0, 1).distanceTo(up) < 1e-7));
    for (const [j, foot] of feet.entries()) {
      const p = foot.getWorldPosition(new T.Vector3());
      p.y += base;
      const surface = y(p.x, p.z);
      const shadow = shadows[j].getWorldPosition(new T.Vector3());
      assert(Math.abs(shadow.y + base - surface - 0.034) < 1e-7);
      assert(Math.abs(p.y - surface - level[j].position.y) < 1e-7, "grade changed the lift arc");
      assert.equal(foot.userData.planted, level[j].userData.planted);
      if (foot.userData.planted) {
        assert(direction(foot, 0, 1, 0).distanceTo(up) < 1e-7);
        if (last[j]) {
          assert(p.distanceTo(last[j]) < 1e-7);
          held++;
        }
        last[j] = p;
      } else last[j] = null;
    }
    for (let j = 0; j < 2; j++) {
      assert(anchor(hill.root, marker[j]).distanceTo(pose.stirrups[j]) < 1e-6);
      assert(center(lines[j], 0).distanceTo(pose.reins[j]) < 1e-6);
      const bit = hill.root.worldToLocal(poll.localToWorld(new T.Vector3(j ? 0.111 : -0.111, -0.151, 0.338)));
      assert(Math.abs(center(lines[j], 12).distanceTo(bit) - 0.041) < 0.008, "rein slipped from bit ring");
    }
  }
  assert(held > 135);
  assert.deepEqual(hill.contacts, flat.contacts);
  for (const [i, shadow] of shadows.entries())
    assert.deepEqual(shadow.geometry.attributes.position.array, geometry[i], "shadow geometry was rewritten");
  // Step into a bowl with a 20% limiting gradient. A flat contact
  // quad would cut through the soil before half its long radius.
  const { x, z } = hill.g.h;
  const bowl = (u, v) => 3 + 0.2 * Math.hypot(1, x - u, z - v);
  hill.view.rangeGround.userData.highlands.altitude = bowl;
  hill.advance(0);
  const bodyShade = shadows.at(-1);
  assert(bodyShade.position.y > bowl(x, z + 0.88) - bowl(x, z));
  // A preview can detach from the ground without another simulation tick.
  delete hill.view.rangeGround;
  const restored = hill.advance(0);
  assert(restored.seat.distanceTo(flat.advance(0).seat) < 1e-7);
  assert(feet.every((f) => Math.abs(f.position.y) < 1e-7));
  assert(shadows.every((m) => direction(m, 0, 0, 1).y > 0.999999));
  assert.equal(
    bodyShade.position.y,
    flat.root.children.filter((m) => m.userData.floorContact).at(-1).position.y,
  );
  Art.release(flat.root);
  Art.release(hill.root);
});

test("the shadow pass shares the saddle transition and releases its depth material on the JS path", () => {
  const saved = Art.poseStream;
  Art.poseStream = null;
  try {
    const { root, ride, advance, move } = rig();
    ride.mix = 0.23;
    advance(0.02);
    const { draw, parts } = root.userData.hitSurface;
    const depth = draw.customDepthMaterial;
    const shader = { ...T.ShaderLib.depth, uniforms: {} };
    depth.onBeforeCompile(shader);
    assert.equal(shader.uniforms.hartMix.value, 0.23);
    assert.match(shader.fragmentShader, /discard/);
    ride.mix = 0.81;
    const p = move(2, -2, 0.02);
    assert.equal(shader.uniforms.hartMix.value, 0.81);
    const line = parts.find((part) => part.joint.name === "缰绳");
    assert(center(line, 0).distanceTo(p.reins[0]) < 1e-6);
    let released = 0;
    depth.addEventListener("dispose", () => released++);
    Art.release(root);
    assert.equal(released, 1);
  } finally {
    Art.poseStream = saved;
  }
});

test("a sudden pivot never pulls the reins across the stag's neck", () => {
  const { root, advance, move } = rig();
  advance(0.025);
  const neck = root.getObjectByName("颈根");
  const lines = root.userData.hitSurface.parts.filter((p) => p.joint.name === "缰绳");
  // Three conservative ellipsoids inside the lower collar, crest and poll.
  const joints = [
    [0.377, 0.21, 0.235, 0.283],
    [0.665, 0.326, 0.172, 0.213],
    [0.889, 0.466, 0.127, 0.133],
  ];
  for (const [speed, turn] of [
    [4, 5.7],
    [13.2, -2.6],
    [13.2, 2.6],
    [0, -5],
  ]) {
    for (let i = 0; i < 33; i++) {
      const pose = move(speed, turn, 0.025);
      for (const [j, line] of lines.entries()) {
        assert(Math.abs(pose.reins[j].x) < 0.51);
        for (let k = 1; k < 12; k++) {
          const p = neck.worldToLocal(root.localToWorld(center(line, k)));
          for (const [y, z, w, h] of joints) {
            assert(Math.hypot(p.x / w, (p.y - y) / h, (p.z - z) / h) > 1);
          }
        }
      }
    }
  }
  Art.release(root);
});
