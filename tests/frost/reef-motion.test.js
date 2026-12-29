"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../js/frost/wreck");
const Physics = require("../../js/frost/physics");
const A = require("./fauna-rig")(["brine", "raiders", "leviathan"]);
const { T } = A;
A.detail = "fast";

function deck(id, turn = 0) {
  const g = {
    h: { x: 0, z: 7.3 }, time: 1, intro: 0,
    wreck: { port: 1, wind: 0, rank: 8, hazards: [], stops: 0, tide: 0 },
    tally: { taken: 0 }, emit() {}, hurt(n) { this.tally.taken += n; },
  };
  const u = {
    x: 0, z: 0, angle: 0, gaze: 0, turn, hp: 100, max: 100, flinch: 0,
    deep: id, cool: 0, stun: 0, swing: 0, walk: 0, rise: 1, cast: null,
  };
  const actor = id < 2 ? A.reefHunter(id, false, 1) : A.leviathan(id, false, 1);
  const joints = [];
  actor.traverse((o) => { if (o.isGroup || o.isBone) joints.push(o); });
  const pose = (t) => {
    actor.userData.pose(u, t);
    actor.updateMatrixWorld(true);
  };
  const world = () => joints.map((o) => new T.Vector3().setFromMatrixPosition(o.matrixWorld));
  return { g, u, actor, pose, world, joints };
}
function displacement(before, after) {
  return Math.max(...before.map((p, i) => p.distanceTo(after[i])));
}
function repeat(rig, t) {
  const old = rig.joints.map((o) => o.matrixWorld.clone());
  const u = JSON.stringify(rig.u);
  rig.pose(t);
  assert.equal(JSON.stringify(rig.u), u, "drawing changed combat state");
  for (const [i, joint] of rig.joints.entries()) {
    const a = joint.matrixWorld.elements;
    const b = old[i].elements;
    assert.ok(a.every((v, j) => Math.abs(v - b[j]) < 1e-8), `unstable joint ${i} on held frame ${t}`);
  }
}

test("deck attacks release from the charged pose on the real combat tick", () => {
  // Include both additional attacks the mantle inherits at higher ranks.
  for (const [id, turn] of [[0,0], [1,0], [2,0], [3,0], [4,0], [4,1], [4,2]]) {
    const rig = deck(id, turn), { g, u, actor, pose, world } = rig;
    const dt = 1 / 60;
    W.step(g, u, dt);
    const cast = u.cast;
    let last;
    for (let k = 0; u.cast && k < 96; k++) {
      assert.equal(g.tally.taken, 0);
      pose(g.time);
      if (cast.t <= dt) {
        last = world();
        repeat(rig, g.time);
      }
      g.time += dt;
      W.step(g, u, dt);
    }
    assert.ok(last && u.fired === cast && u.swing === 0.473);
    const state = JSON.stringify(u);
    pose(g.time);
    assert.equal(JSON.stringify(u), state);
    const step = displacement(last, world());
    assert.ok(step < [0.044, 0.045, 0.191, 0.045, 0.081, 0.287][cast.id], `${cast.id} snapped ${step} m`);
    repeat(rig, g.time);
    assert.equal(g.tally.taken > 0, [0, 2, 5].includes(cast.id));
    assert.equal(g.wreck.hazards.length > 0, [1, 3, 4].includes(cast.id));
    for (let k = 0; k < 34; k++) {
      u.swing = Math.max(0, u.swing - dt);
      g.time += dt;
      W.step(g, u, dt);
      pose(g.time);
      if (k === 5 || k === 16 || k === 30) repeat(rig, g.time);
    }
    A.release(actor);
  }
});

test("a cut line drops the load without firing, jumping to idle or carrying the cast through a seek", () => {
  for (let id = 0; id < 5; id++) {
    const motion = A.brine.castMotion(id);
    const cast = { id, max: 1, t: 0.079 };
    const a = { ...motion({ cast }, 1) };
    const b = { ...motion({ flinch: 0.48 }, 1.016) };
    assert.equal(b.lane, cast);
    assert.ok(a.load > 0.95 && a.load === b.load && a.reach === b.reach && b.cutoff === 0);
    const c = { ...motion({ flinch: 0.38 }, 1.116) };
    assert.ok(c.load < b.load && c.load > 0 && c.cutoff > 0.9 && c.strike === 0);
    assert.equal(motion({}, 1.361).lane, null);
    motion({ cast }, 1.4);
    const seek = motion({}, 0.5);
    assert.ok(!seek.lane && !seek.load && !seek.aim && !seek.reach && !seek.strike);
  }
});

test("the eel follows a clipped dash without moving its damage tick or turning tail first", () => {
  for (const hz of [30, 60, 120]) {
    const rig = deck(0), { g, u, actor, pose } = rig;
    u.z = 8.3;
    g.h.z = 9.87;
    const dt = 1 / hz;
    W.step(g, u, dt);
    const cast = u.cast;
    for (let k = 0; u.cast && k < hz; k++) {
      pose(g.time);
      g.time += dt;
      W.step(g, u, dt);
    }
    assert.equal(u.z, 10.17);
    assert.ok(g.tally.taken > 0 && u.z - cast.z < cast.length);
    let z = cast.z;
    for (let k = 0; k <= Math.ceil(0.13 * hz); k++) {
      pose(g.time);
      const next = actor.position.z;
      if (!k) assert.ok(Math.abs(next - z) < 1e-7);
      assert.ok(next >= z && next <= u.z && (next - z) * hz < 31);
      if (k / hz < 0.094) assert.equal(actor.rotation.y, cast.angle);
      if (k / hz >= 0.094) assert.equal(next, u.z);
      z = next;
      repeat(rig, g.time);
      u.swing -= dt;
      g.time += dt;
      W.step(g, u, dt);
    }
    A.release(actor);
  }
});

test("rewinding a sprint restores the original fin and claw poses", () => {
  for (const id of [0, 1]) {
    const rig = deck(id), { actor, pose, u } = rig;
    const rest = { ...u };
    pose(1);
    const original = rig.joints.map((o) => o.matrixWorld.clone());
    for (let i = 1; i <= 18; i++) {
      u.walk = 0.12 * i;
      u.z = 0.036 * i;
      u.angle = 0.5 + 0.11 * i;
      pose(1 + i / 60);
    }
    Object.assign(u, rest);
    pose(1);
    for (const [i, joint] of rig.joints.entries()) {
      const b = original[i].elements;
      assert.ok(joint.matrixWorld.elements.every((v, j) => Math.abs(v - b[j]) < 1e-8), "stale gait " + id);
    }
    repeat(rig, 1);
    A.release(actor);
  }
});

test("an eel keeps its 94 ms dash through contact, stun and a moving death slide", () => {
  for (const mode of ["hit", "stun", "fall"]) {
    const rig = deck(0), { u, g, actor, pose, world } = rig;
    u.walk = 4.15;
    const dt = 1 / 60;
    W.step(g, u, dt);
    for (let k = 0; u.cast && k < 48; k++) {
      pose(g.time);
      g.time += dt;
      W.step(g, u, dt);
    }
    const fired = g.time, end = u.z;
    assert.equal(end, 8.28);
    assert.ok(g.tally.taken > 0);
    pose(fired);
    u.swing -= dt;
    W.step(g, u, dt);
    pose(fired + dt);
    const before = world();
    if (mode === "hit") {
      u.reaction = { life: 0.27, span: 0.27, hit: { force: 0.88, side: 0.3, forward: -0.31, yaw: 0.04 } };
    } else if (mode === "stun") u.stun = 0.34;
    else Object.assign(u, { hp: 0, walk: 0, swing: 0, fall: 0.0001 });
    pose(fired + dt);
    assert.ok(displacement(before, world()) < 1e-7, mode + " moved the eel during hit stop");
    // The death animation moves independently of the former combat
    // target. Its live position is the end of the remaining crossing.
    g.combatFloor = W.inside;
    const fall = { track: Physics.slide(g, u.x, u.z, 4, 0), spin: 0.51, angle: u.angle, launch: 1.1, lift: 0.029 };
    for (const age of [dt, 0.042, 0.072, 0.093, 0.094, 0.151, 0.38, 0.52, 0.74]) {
      if (mode === "fall") {
        Physics.tumble(fall, (age - dt) / 0.921, u);
      } else u.swing = 0.473 - age;
      const state = JSON.stringify(u);
      pose(fired + age);
      const left = Math.max(0, 1 - age / 0.094);
      const progress = 1 - left * left * (2 - left);
      assert.ok(Math.abs(actor.position.z - end * progress) < 1e-7, mode + " missed the crossing");
      assert.ok(Math.abs(actor.position.x - u.x * progress) < 1e-7, mode + " missed the slide");
      assert.equal(JSON.stringify(u), state);
      repeat(rig, fired + age);
    }
    A.release(actor);
  }
});

test("a lethal counter on release carries only the fired dash, never a cancelled or replaced cast", () => {
  for (const outcome of ["fired", "cancelled", "replaced"]) {
    const rig = deck(0), { u, g, actor, pose } = rig;
    const dt = 1 / 20;
    W.step(g, u, dt);
    for (let k = 0; u.cast && k < 15; k++) {
      pose(g.time);
      g.time += dt;
      W.step(g, u, dt);
    }
    assert.equal(u.z, 8.28);
    if (outcome === "fired") {
      // A reflected hit can kill before the first draw of the dash.
      Object.assign(u, { hp: 0, swing: 0, fall: 0.001 });
      pose(g.time);
      assert.equal(actor.position.z, 0);
      repeat(rig, g.time);
      pose(g.time + 0.05);
      assert.ok(actor.position.z > 0 && actor.position.z < u.z);
      pose(g.time + 0.094);
      assert.equal(actor.position.z, u.z);
      pose(g.time - 0.04);
      assert.equal(actor.position.z, u.z, "a seek retained a previous crossing");
    } else {
      pose(g.time);
      if (outcome === "replaced") {
        // New lane and endpoint on a reused display rig.
        u.stroke = { x: 1, z: 3, angle: Math.PI / 2 };
        u.x = 4;
        u.z = 3;
        pose(g.time + 0.02);
        assert.equal(actor.position.x, 1);
        assert.equal(actor.position.z, 3);
        assert.equal(actor.rotation.y, u.stroke.angle);
      } else {
        // A subsequent wind-up is cut. The simulation still retains
        // the *previous* stroke and fired references.
        u.swing = 0;
        u.cast = { id: 0, max: 0.54, t: 0.02 };
        pose(g.time + 0.02);
        Object.assign(u, { hp: 0, cast: null, fall: 0.001 });
        pose(g.time + 0.04);
        assert.equal(actor.position.z, u.z);
      }
    }
    A.release(actor);
  }
});

test("the powder carrier plants alternating tripods through a sidestep, cutback, stop and hit", () => {
  const rig = deck(1), { u, actor, pose } = rig;
  const legs = actor.children[0].children.filter((o) => o.position.y === -0.129).map((o) => o.children[1]);
  assert.equal(legs.length, 6);
  const ends = legs.map((o) => new T.Vector3(-Math.sign(o.position.x) * 0.014, -0.82, 0));
  for (const hz of [30, 60, 120]) {
    let old, previous, travel = 0, planted = 0, peak = 0, turn = 0, movement = 0;
    const steps = legs.map(() => 0);
    Object.assign(u, { x: 0, z: 0, walk: 0, angle: 0, reaction: null });
    for (let i = 1; i <= hz * 2.5; i++) {
      const t = i / hz;
      const angle = t < 1 ? 0 : Math.PI;
      if (t < 1.72) {
        u.x += (0.86 * Math.cos(angle) + 1.69 * Math.sin(angle)) / hz;
        u.z += (1.69 * Math.cos(angle) - 0.86 * Math.sin(angle)) / hz;
        u.angle = angle;
        u.walk += 7.4 / hz;
      }
      if (t >= 2 && t < 2.32) {
        const hit = { force: 1.14, side: 0.41, forward: -1, yaw: 1 };
        u.reaction = { hit, life: 2.32 - t, span: 0.32 };
      } else u.reaction = null;
      // Separate rates by a time jump, like a fresh section of a replay.
      const time = t + hz;
      pose(time);
      if (i % 13 === 0) repeat(rig, time);
      const feet = legs.map((o, j) => ends[j].clone().applyMatrix4(o.matrixWorld));
      const rotations = legs.map((o) => o.getWorldQuaternion(new T.Quaternion()));
      const down = feet.filter((p) => p.y < 0.025).length;
      assert.ok(down >= 3 && (t < 2 || down === 6), `${hz} Hz, ${t}: ${down} feet down`);
      for (const [j, p] of feet.entries()) {
        assert.ok(p.y > 0.002 && p.y < 0.213);
        if (!old) continue;
        const last = old[j];
        peak = Math.max(peak, last.distanceTo(p) * hz);
        turn = Math.max(turn, previous[j].angleTo(rotations[j]) * hz);
        if (last.y < 0.025 && p.y >= 0.025) steps[j]++;
        if (last.y < 0.025 && p.y < 0.025) {
          const slide = Math.hypot(last.x - p.x, last.z - p.z);
          travel += slide * hz;
          movement = Math.max(movement, slide);
          planted++;
        }
      }
      old = feet;
      previous = rotations;
    }
    const slip = travel / planted;
    const log = JSON.stringify({ hz, slip, movement, turn, peak, steps });
    assert.ok(steps.every((v) => v >= 3), log);
    assert.ok(peak < 22 && turn < 31 && slip < 0.18 && movement < 0.09, log);
  }
  A.release(actor);
});

test("a target crossing behind the anchored monster cannot reverse a charged hook or snap the mantle", () => {
  for (const id of [2, 3, 4]) {
    const rig = deck(id), { u, pose, actor, world } = rig;
    u.gaze = Math.PI - 0.003;
    u.shield = id === 4;
    if (id !== 4) u.cast = { id, angle: Math.PI, t: 0.9, max: 1, length: 12 };
    pose(1);
    const before = world();
    u.gaze = -Math.PI + 0.003;
    u.shield = false;
    u.breach = 3.94;
    pose(1.001);
    assert.ok(displacement(before, world()) < 0.03);
    repeat(rig, 1.001);
    A.release(actor);
  }
});
