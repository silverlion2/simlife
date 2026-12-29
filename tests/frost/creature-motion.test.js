"use strict";
// CPU probe of the actual skinned animals. Measure the sole vertices,
// not an ankle pivot or a ground shadow. No WebGL or game saves needed.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const root = path.resolve(__dirname, "../.."),
  script = (n) => path.join(root, "js/frost/" + n + ".js");
const W = require(script("wild")),
  P = require(script("partners")),
  Jaw = require(script("pounce"));
const ctx = vm.createContext({
  AbortController,
  FrostWild: W,
  FrostQuake: require(script("quake")),
  FrostPounce: Jaw,
  FrostLimbs: require(script("limbs")),
  FrostArmor: require(script("armor")),
  FrostLoadpath: require(script("loadpath")),
  document: {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  },
});
for (const name of [
  "three",
  "daylight",
  "art",
  "contours",
  "smith",
  "animal-motion",
  "motion",
  "footing",
  "paws",
  "plates",
  "hydraulics",
  "creatures",
]) {
  const filename = name === "three" ? path.join(root, "vendor/three-180.min.js") : script(name);
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const A = vm.runInContext("Art", ctx),
  T = A.T;

function animal(id, pet = false) {
  const actor = A.creature(id),
    data = actor.userData,
    group = new T.Group();
  const scale = pet ? P.sizes[id - 1] : 1;
  actor.scale.setScalar(scale);
  group.add(actor);
  const at = { x: 1, z: -3 };
  const unit = { hp: 1, max: 1, angle: 0, x: at.x, z: at.z, walk: 0, creature: id };
  if (pet) Object.assign(unit, { x: 0, z: 0, bonded: true, footOrigin: at });
  const pose = (t, game) => {
    if (pet) group.position.set(at.x, 0, at.z);
    else Object.assign(unit, at);
    data.pose(unit, t, game);
    group.updateMatrixWorld(true);
    assert.equal(actor.rotation.y, unit.angle);
    assert.equal(actor.position.x, unit.x);
    assert.equal(actor.position.z, unit.z);
  };
  const step = (speed, dt, turn, bearing = 0) => {
    const a = unit.angle + turn * dt;
    unit.angle = Math.atan2(Math.sin(a), Math.cos(a));
    unit.walk += speed * dt * (pet ? 3.14 : id === 2 ? 4.11 : 3.71);
    at.x += Math.sin(a + bearing) * speed * dt;
    at.z += Math.cos(a + bearing) * speed * dt;
  };
  return { actor, data, unit, at, scale, pose, step, release: () => A.release(actor) };
}
function gait(id, hz, pet, speed, strafe = 0) {
  const rig = animal(id, pet),
    { data, scale } = rig;
  const legs = data.paws ?? data.press.legs;
  const soles = legs.map((l) => data.hitSurface.parts.filter((q) => q.joint === l.foot));
  const prior = [],
    stamps = legs.map(() => 0);
  let down = 0,
    slip = 0,
    skip = 0,
    peak = 0,
    floor = Infinity,
    frames = 0;
  for (let i = 0; i <= hz * 2; i++) {
    const t = i / hz;
    if (t > 0.067 && t < 1.7) rig.step(speed, 1 / hz, 2.06, strafe);
    rig.pose(t);
    let loaded = 0;
    const measuring = t > 0.4 && t < 1.67;
    for (const [j, leg] of legs.entries()) {
      const gap = A.motion.support(soles[j]) / scale;
      floor = Math.min(floor, gap);
      if (!measuring) continue;
      const toe = leg.foot.getWorldPosition(new T.Vector3());
      peak = Math.max(peak, gap);
      // The meshes leave a nominal 4 mm gap to prevent z-fighting.
      const touching = gap < 0.006;
      if (touching) {
        loaded++;
        if (prior[j]) {
          down++;
          slip += toe.distanceTo(prior[j]) * hz;
        } else stamps[j]++;
      }
      prior[j] = touching ? toe : null;
    }
    if (measuring) {
      frames++;
      if (!loaded) skip++;
    }
  }
  rig.release();
  const stats = {
    id,
    hz,
    pet,
    speed,
    strafe,
    floor,
    peak,
    stamps,
    down,
    skip,
    frames,
    mean: slip / Math.max(1, down),
  };
  const tag = JSON.stringify(stats);
  assert.ok(floor > 0.0039 && floor < 0.005 && peak > 0.11, tag);
  assert.ok(stamps.every((n) => n >= 2) && down > hz * 0.34, tag);
  assert.ok(stats.mean < 0.026, tag);
  // At the catch-up sprint the smaller wolf bounds between supports.
  // The heavy press always has at least one outrigger on the floor.
  assert.ok(skip <= frames * (id === 2 ? 0 : speed > 5 ? 0.39 : 0.048), tag);
  return stats;
}
test("wild wolf and press plant in world space through turns and lateral pursuit", () => {
  for (let id = 1; id <= 2; id++) {
    const v = W.beasts[id - 1].speed;
    for (const hz of [30, 60, 120]) gait(id, hz, false, v);
    gait(id, 60, false, v * 0.61, 1.313);
  }
});
test("parented companions keep footing at normal and catch-up speeds", () => {
  for (let id = 1; id <= 2; id++) for (const v of [3.42, 6.6, 11.3]) gait(id, 60, true, v);
});
test("owl banks into a turn, counters with head and wrists and eases through stops", () => {
  const left = animal(3),
    right = animal(3);
  const a = left.data.tack,
    b = right.data.tack;
  const [wrist, head] = left.data.pinion;
  let last = 0,
    velocity = 0,
    accel = 0,
    clearance = Infinity;
  for (let i = 0; i < 202; i++) {
    const t = i / 60;
    if (i > 7 && i < 143) {
      left.step(W.beasts[2].speed, 1 / 60, -2.06);
      right.step(W.beasts[2].speed, 1 / 60, 2.06);
    }
    left.pose(t);
    right.pose(t);
    const pitch = a.rotation.x;
    if (i > 0) {
      const rate = (pitch - last) * 60;
      if (i > 1) accel = Math.max(accel, Math.abs(rate - velocity));
      velocity = rate;
    }
    last = pitch;
    for (const r of [left, right]) clearance = Math.min(clearance, A.motion.support(r.data.hitSurface.parts));
    if (i === 75) {
      const roll = a.rotation.z - b.rotation.z;
      assert.ok(roll > 0.35 && roll < 0.65);
      assert.ok(Math.abs(roll + head.rotation.z - right.data.pinion[1].rotation.z) < roll * 0.36);
      assert.ok(Math.abs(wrist.rotation.y - right.data.pinion[0].rotation.y) > 0.025);
    }
  }
  assert.ok(clearance > 0.055, "wing scraped the floor " + clearance);
  assert.ok(accel < 1.9, "abrupt pitch change " + accel);
  assert.ok(Math.abs(a.rotation.z - b.rotation.z) < 0.0005);
  left.release();
  right.release();
});
function snapshot(actor) {
  const buf = [];
  actor.traverse((q) => buf.push(...q.matrixWorld.elements));
  return buf;
}
function steady(rig, t, game) {
  const steps = rig.data.footsteps?.state.steps;
  const a = snapshot(rig.actor);
  rig.pose(t, game);
  const b = snapshot(rig.actor);
  assert.equal(steps, rig.data.footsteps?.state.steps);
  assert.equal(a.length, b.length);
  assert.ok(
    a.every((n, i) => Math.abs(n - b[i]) < 1e-7),
    "duplicate sample at " + t,
  );
}
test("hit stop, repeated contact queries and the frontal armour guard stay deterministic", () => {
  for (const id of [1, 2, 3]) {
    const rig = animal(id);
    const game = { h: { x: 1, z: 1 } };
    const dt = 1 / 60;
    for (let i = 0; i <= 90; i++) {
      const t = i * dt;
      if (i < 78) rig.step(W.beasts[id - 1].speed, dt, 0.68);
      if (i === 78) rig.unit.stun = 0.19;
      if (i >= 78) rig.unit.flex = { x: 0.038, z: 0.021, r: 0.032, y: 0 };
      rig.pose(t, game);
      if (i % 7 === 0 || i >= 77) steady(rig, t, game);
    }
    rig.release();
  }
});
test("wild and bonded teeth reach the authored jaws following a running turn", () => {
  for (const pet of [false, true]) {
    const rig = animal(1, pet),
      { data, unit, actor } = rig;
    for (let i = 0; i < 31; i++) {
      rig.step(3.42, 1 / 60, 1.25);
      rig.pose(i / 60);
    }
    const b = W.beasts[0];
    const hunt = W.demo(1, 0).hunt;
    unit.hunt = hunt;
    for (let i = 0; i <= 100; i++) {
      const t = i * 0.009;
      Object.assign(hunt, {
        fired: t >= b.wind,
        time: Math.max(0, b.wind - t),
        active: Math.max(0, t - b.wind),
      });
      rig.pose(0.5 + t);
      if (!hunt.fired) continue;
      const q = Jaw.jaw(W.progress(hunt), false, pet ? Jaw.tips : Jaw.teeth);
      for (const [j, p] of q.entries()) {
        const actual = pet
          ? data.fangs.tip(j)
          : (j < 2 ? data.fangs.head : data.fangs.mouth).localToWorld(new T.Vector3(...Jaw.teeth[j]));
        const aim = actor.localToWorld(new T.Vector3(p.x, p.y, p.z));
        assert.ok(actual.distanceTo(aim) < 1e-5, "tooth off lane " + [pet, i, j, actual.distanceTo(aim)]);
      }
    }
    rig.release();
  }
});
// Contact prediction reads both armoured forelegs. The rear support
// tripod may continue walking without moving these authored guard lines.
test("the press returns both front guard pivots to the sword contact line", () => {
  const r = animal(2),
    dt = 1 / 40,
    game = { h: { x: r.at.x, z: r.at.z + 3.1 } };
  let speed = 0,
    near = 0;
  r.pose(0, game);
  const fore = r.data.press.legs.filter((l) => l.n > 0);
  assert.equal(fore.length, 2);
  for (let i = 1; i <= 30; i++) {
    r.step(W.beasts[1].speed, dt, 0);
    speed += (1 - speed) * (1 - Math.exp(-23 * dt));
    r.pose(i * dt, game);
    if (game.h.z - r.at.z > 2) continue;
    near++;
    for (const l of fore) {
      const wave = r.unit.walk + (l.d > 0 ? 0 : Math.PI) + Math.PI;
      const expected = -l.d * (0.734 + 0.271 * speed * Math.cos(wave));
      assert.ok(Math.abs(l.hip.rotation.y - expected) < 1e-7);
    }
    steady(r, i * dt, game);
  }
  assert.ok(near >= 6);
  r.release();
});
test("a hit reaches the secondary joints and settles without moving the combat root", () => {
  for (const id of [1, 2, 3])
    for (const side of [-1, 1]) {
      const a = animal(id),
        b = animal(id);
      // Check the wrist on the loaded side of the wing pair.
      const follower = ({ data }) => data.fangs?.head ?? data.pinion?.[side < 0 ? 0 : 2] ?? data.tack;
      let residual = 0;
      for (let i = 0; i <= 48; i++) {
        const t = i / 60;
        a.unit.flex = i > 3 && i <= 8 ? { x: 0.099 * side, z: 0, r: 0, y: 0 } : null;
        a.pose(t);
        b.pose(t);
        const diff = follower(a).quaternion.angleTo(follower(b).quaternion);
        if (i === 9) {
          residual = diff;
          steady(a, t);
        }
        if (i === 48) assert.ok(diff < 0.0001, "did not settle " + [id, diff]);
      }
      assert.ok(residual > 0.002, "no recoil after load " + [id, residual]);
      a.release();
      b.release();
    }
});
test("turntable strides resume after control, while blocked world travel and companions stay still", () => {
  const changed = (a, b) => {
    const x = a.data.hitSurface.geom.attributes.position.array,
      y = b.data.hitSurface.geom.attributes.position.array;
    let n = 0;
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 0.02) n++;
    return n / x.length;
  };
  for (const id of [1, 2, 3]) {
    for (const mode of ["display", "wall", "partner"]) {
      const moving = animal(id, mode === "partner"),
        idle = animal(id, mode === "partner");
      const game = mode === "wall" ? { h: { x: moving.at.x, z: moving.at.z + 1.74 } } : undefined;
      // Stale movement intent can advance even when the world solver
      // rejects a step. Only a turntable should show this as motion.
      for (let i = 0; i <= 11; i++) {
        moving.unit.walk = i * 0.56;
        moving.unit.stun = i < 3 ? 0.1 : -0.03;
        idle.unit.stun = moving.unit.stun;
        const t = 0.043 * i;
        moving.pose(t, game);
        idle.pose(t, game);
        steady(moving, t, game);
        if (i === 2) assert.equal(changed(moving, idle), 0);
      }
      const amount = changed(moving, idle);
      if (mode === "display") assert.ok(amount > 0.09, "no walk in preview " + [id, amount]);
      else assert.equal(amount, 0, "sliding while blocked " + [id, mode]);
      moving.release();
      idle.release();
    }
  }
});
