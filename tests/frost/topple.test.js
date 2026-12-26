"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const K = require("../../js/frost/topple");
const world = (zone = 0) => ({
  zone,
  wave: 3,
  h: { x: 0, z: 4 },
  combatFloor: (x, z) => Math.hypot(x, z) <= 10,
});
function lord(source = "blade", push = Math.PI, mass = 4, speed = 2) {
  return {
    kind: 2,
    hp: 0,
    x: 0,
    z: 0,
    angle: 0,
    reaction: {
      hit: {
        point: { speed, mass, push, across: true },
        force: 1,
        yaw: 0,
        lethal: true,
        heavy: true,
        source,
        forward: -1,
        side: 0,
      },
    },
  };
}
const end = (p) => K.at(p, 1, {});
test("only fallen mainland lords leave two contacts, hits with no impulse do not propel the rig", () => {
  const g = world(),
    e = lord();
  for (const o of ["trail", "delve", "vigil", "siege", "wreck", "boarding", "caravan", "finale", "practice"])
    assert.equal(K.plan({ ...g, [o]: {} }, e), null, o);
  for (const o of [{ wave: 2 }, { zone: 3 }, { zone: 4 }]) assert.equal(K.plan({ ...g, ...o }, e), null);
  for (const o of [{ kind: 1 }, { hp: 1 }]) assert.equal(K.plan(g, { ...e, ...o }), null);
  for (const e of [lord("direct"), lord("scorch"), { ...lord(), reaction: null }]) {
    const p = K.plan(g, e);
    assert.equal(p.speed, 0);
    assert.equal(end(p).z, 0);
    assert.equal(K.at(p, -1, {}).fall, 0);
    assert.equal(K.at(p, 2, {}).fall, 1);
  }
});
test("weight, ground and input direction survive the lethal event with no write back", () => {
  const g = world(),
    e = lord(),
    unchanged = structuredClone(e);
  const p = K.plan(g, e);
  assert(end(p).z < -0.2);
  assert(end(p).z < end(K.plan(g, lord("blade", Math.PI, 7))).z);
  assert(end(p).z < end(K.plan(world(1), e)).z);
  assert(end(p).z > end(K.plan(world(2), e)).z);
  assert(end(K.plan(g, lord("blade", Math.PI / 2))).x > 0.2);
  assert.equal(p.pressure, 0);
  assert.equal(end(p).height, 0);
  assert.deepEqual(unchanged, e);
});
test("the rim and the keeper catch the chest before it can fall through them", () => {
  for (let z = 0; z < 3; z++) {
    const g = world(z),
      e = lord("blade", Math.PI, 3, 6);
    const p = K.plan(g, { ...e, z: -9.87 });
    assert(p.pressure > 0.9);
    assert(p.track.wall > 0);
    for (let j = 0; j <= 150; j++) {
      const q = K.at(p, j / 150, {});
      assert(g.combatFloor(q.x, q.z));
      assert(Number.isFinite(q.height) && q.height >= 0 && q.height < 0.1);
    }
    assert(K.onset(p, true) < K.onset(p, false));
    assert(K.plan({ ...g, h: { x: 0, z: -1.34 } }, e).pressure > 0.85);
  }
});
test("subframe ballistic arcs conserve launch speed in flight and settle without crossing paving", () => {
  const start = { x: 0, y: 0.035, z: 0 },
    velocity = { x: 3.6, y: 2, z: -3 };
  for (let z = 0; z < 3; z++) {
    const g = world(z),
      p = K.plan(g, lord());
    const path = K.pebble(g, p, start, velocity);
    assert.deepEqual(path, K.pebble(g, p, start, velocity));
    for (const fps of [15, 24, 30, 59, 60, 120, 144]) {
      for (let i = 0; i < fps; i++) {
        const t = i / fps,
          q = K.sample(path, t, {});
        assert(q.y >= 0.025 - 1e-7);
        if (t < 0.399) {
          assert(Math.abs(q.y - (start.y + 2 * t - 4.905 * t * t)) < 0.00014);
          assert(Math.abs(q.x - 3.6 * t) < 1e-6);
        }
      }
    }
    assert.deepEqual(K.sample(path, -0.5, {}), start);
    assert.deepEqual(K.sample(path, 1.5, {}), path.at(-1));
    assert.equal(path.at(-1).y, 0.025);
    const trapped = K.pebble(g, p, { ...start, x: 9.97 }, velocity);
    assert(trapped.every((q) => g.combatFloor(q.x, q.z)));
    assert(trapped.at(-1).x < 9.97);
  }
});
