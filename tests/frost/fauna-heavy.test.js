"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../../js/frost/hollows");
const A = require("./fauna-rig")(["deepfolk", "striders", "grub", "dragon"]);
const { T } = A;
A.configure(true);
const vector = () => new T.Vector3();
const unit = () => ({ x: 0, z: 0, angle: 0, hp: 1, max: 1, walk: 0 });

test("steering follows the short arc and preserves angular velocity on a repeated contact query", () => {
  const face = A.animalMotion.steer(8);
  face(Math.PI - 0.01, 1);
  const cross = face(-Math.PI + 0.01, 1.01);
  assert.ok(Math.abs(cross.pivot - 0.02) < 1e-9 && cross.lag === 0);
  const a = { ...face(0, 1.04) };
  assert.ok(Math.abs(a.lag) > 2 && Math.abs(a.spin) > 0.1);
  const b = face(0, 1.04);
  assert.equal(b.dt, 0);
  for (const key of ["angle", "lag", "pivot", "spin"]) assert.equal(b[key], a[key]);
  assert.equal(face(0, 1.06, 1).lag, 0);
  assert.equal(face(3, 0.31).lag, 0);
  assert.equal(face(1, 0.95).spin, 0);
});

test("the reef wyrm retains the fire socket and eases from all three wind-ups without scraping the floor", () => {
  // World-space mouth samples immediately before the original fan's
  // release. Advancing the clock or banking the launch would move them.
  const fire = new Map([
    [129, [0.23466971597916145, 3.578011144935982, -1.4422812155530567]],
    [137, [0.2205454365733401, 3.5894905854675896, -1.4624416771724593]],
    [140, [0.214025710883513, 3.593664001801373, -1.4714867626518162]],
  ]);
  for (const [shape, wind] of [
    ["fan", 140],
    ["dive", 165],
    ["ring", 306],
  ]) {
    const actor = A.drake(),
      u = unit(),
      { pose, mouth, hitSurface } = actor.userData;
    pose(u, 1.31);
    let peak = 0,
      floor = 8,
      launch = 0;
    let old = mouth.getWorldPosition(vector());
    u.angle = Math.PI - 0.061;
    for (let i = 0; i < wind + 60; i++) {
      const t = 1.32 + i / 100;
      u.intent = i <= wind ? { shape, t: (wind - i) / 100, max: wind / 100 } : null;
      u.swing = !u.intent ? Math.max(0, 0.55 - (i - wind) / 100) : 0;
      pose(u, t);
      assert.equal(actor.rotation.y, u.angle);
      const p = mouth.getWorldPosition(vector());
      const moved = p.distanceTo(old);
      peak = Math.max(peak, moved);
      if (i === wind + 1) launch = moved;
      old = p;
      floor = Math.min(floor, A.motion.support(hitSurface.parts));
      if (shape === "fan" && fire.has(i)) assert.ok(p.distanceTo(vector().fromArray(fire.get(i))) < 1e-6);
    }
    const tag = JSON.stringify({ shape, peak, floor, launch });
    assert.ok(floor > 0.03 && launch < 0.062 && peak < 0.255, tag);
    A.release(actor);
  }
});

function grub(elite) {
  const actor = A.grub(false, elite),
    u = { ...unit(), kind: 0, hollow: 2 };
  const { pose, hitSurface } = actor.userData;
  pose(u, 1);
  const joints = [...new Set(hitSurface.parts.map((p) => p.joint))];
  const feet = joints.filter((q) => Math.abs(q.position.y - 0.069) < 1e-6);
  assert.equal(feet.length, 6);
  const pads = feet.map((q) => hitSurface.parts.filter((p) => p.joint === q));
  const sole = (i) => A.motion.support(pads[i]) / actor.scale.y;
  return { actor, u, pose, feet, sole };
}

test("a grub resumes its preview stride after stun while a blocked combat rig keeps its footing", () => {
  const game = {};
  for (const studio of [false, true]) {
    const actors = Array.from({ length: 4 }, () => A.hollow(2, studio));
    const [preview, moving, blocked, idle] = actors.map((a) => a.userData);
    const u = unit();
    for (let j = 0; j < 9; j++) {
      const t = 0.043 * j;
      const step = { ...u, walk: 0.56 * j, stun: -0.03 };
      preview.pose(step, t);
      moving.pose({ ...step, z: step.walk / 3.376 }, t, game);
      blocked.pose(step, t, game);
      idle.pose(u, t);
    }
    const [a, b, c, d] = actors.map((actor) => actor.userData.hitSurface.geom.attributes.position.array);
    let changed = 0;
    for (let i = 0; i < a.length; i++) {
      if (Math.abs(a[i] - d[i]) > 0.02) changed++;
      assert.ok(Math.abs(a[i] - b[i]) < 1e-5, "feet diverged from travel");
    }
    assert.ok(changed > 0.09 * a.length);
    assert.deepEqual(c, d);
    actors.forEach((actor) => A.release(actor));
  }
});

test("regular and elite grub claws stay planted through patrol and pursuit turns", () => {
  // Match FrostHollows.step, where patrol advances the walk clock per
  // second but pursuit advances it per metre travelled.
  const paths = [
    [30, false],
    [60, false],
    [120, false],
    [60, true],
  ];
  for (const elite of [0, 2])
    for (const [hz, patrol] of paths) {
      const { actor, u, pose, feet, sole } = grub(elite);
      const last = [],
        stamps = feet.map(() => 0);
      let peak = 0,
        slip = 0,
        down = 0;
      for (let i = 1; i <= hz * (patrol ? 3.72 : 1.34); i++) {
        const step = (patrol ? 0.55 : H.stats[2][1]) / hz;
        u.angle += (patrol ? 0.573 : 1.7) / hz;
        u.walk += patrol ? 4.37 / hz : step * 3.376;
        u.x += Math.sin(u.angle) * step;
        u.z += Math.cos(u.angle) * step;
        pose(u, 1 + i / hz);
        let loaded = 0;
        for (const [j, leg] of feet.entries()) {
          const h = sole(j);
          assert.ok(h > 0.002);
          peak = Math.max(peak, h);
          if (h > 0.006) {
            last[j] = null;
            continue;
          }
          const p = leg.getWorldPosition(vector());
          if (!last[j]) stamps[j]++;
          else if (i > hz * 0.2) {
            slip += hz * p.distanceTo(last[j]);
            down++;
          }
          last[j] = p;
          loaded++;
        }
        assert.ok(loaded > 0);
      }
      const tag = JSON.stringify({ elite, hz, patrol, peak, stamps, down, slip: slip / down });
      assert.ok(peak > 0.15 && stamps.every((n) => n > 2) && down > hz * 2 && slip / down < 0.034, tag);
      A.release(actor);
    }
});

test("a lateral impact travels through the shell and wings, then rebounds and settles", () => {
  // Compare both directions on the complete contact skins. Subtraction
  // removes the animal's own breathing, wingbeat and feeler motion.
  for (const make of [() => A.grub(), () => A.drake()]) {
    const actors = [make(), make()];
    const [left, right] = actors.map((a) => a.userData.hitSurface.geom.attributes.position.array);
    const u = unit();
    const offsets = [];
    for (let i = 0; i <= 40; i++) {
      for (const [j, actor] of actors.entries()) {
        u.flex = i && i <= 3 ? { x: j ? 0.14 : -0.14, y: 0, z: 0, r: 0 } : null;
        const { pose, hitSurface } = actor.userData;
        pose(u, 1 + i / 60);
        assert.ok(A.motion.support(hitSurface.parts) > 0.002);
        if (i === 2 || i === 5) {
          const before = hitSurface.geom.attributes.position.array.slice();
          pose(u, 1 + i / 60);
          assert.deepEqual(hitSurface.geom.attributes.position.array, before);
        }
      }
      let sum = 0;
      for (let j = 0; j < left.length; j += 3) sum += left[j] - right[j];
      offsets.push((3 * sum) / left.length);
    }
    const tag = JSON.stringify(offsets);
    assert.ok(offsets[2] < -0.05 && offsets[5] < -0.008, tag);
    assert.ok(Math.max(...offsets.slice(10, 24)) > 0.001 && Math.abs(offsets.at(-1)) < 0.0001, tag);
    actors.forEach((actor) => A.release(actor));
  }
});

test("grub hocks support the crouch, uncoil across release and ease out of an interrupted rush", () => {
  for (const stop of [0.52, 0.78, Infinity]) {
    const { actor, u, pose, feet, sole } = grub(0);
    const order = { id: 2, max: 0.664, t: 0.664 };
    let peak = 0,
      air = 0,
      held = false;
    const last = feet.map((q) => q.getWorldPosition(vector()));
    for (let i = 0; i < 85; i++) {
      const t = i / 60,
        age = t - order.max;
      if (!held) {
        order.t = Math.max(0, -age);
        u.order = age < 0 ? order : null;
        u.rush = age >= 0 && age < 0.361 ? { o: order, age, life: 0.361 } : null;
      }
      pose(u, 1 + t);
      if (!held && t >= stop) {
        held = true;
        u.stun = 0.25;
        H.contact({ emit() {} }, u, { broken: true });
        const old = feet.map((q) => q.getWorldPosition(vector()));
        pose(u, 1 + t);
        feet.forEach((q, j) => assert.ok(old[j].distanceTo(q.getWorldPosition(vector())) < 1e-7));
      }
      let count = 0;
      for (const [j, leg] of feet.entries()) {
        const p = leg.getWorldPosition(vector());
        peak = Math.max(peak, p.distanceTo(last[j]));
        last[j] = p;
        if (sole(j) < 0.006) count++;
      }
      if (age < 0) assert.ok(count >= 2, "lost both hocks " + [stop, age]);
      if (!count) air++;
    }
    assert.ok(peak < 0.13 && (stop === 0.52 ? !air : air > 4), JSON.stringify({ stop, peak, air }));
    A.release(actor);
  }
});
