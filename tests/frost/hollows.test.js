"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const C = require("../../js/frost/catacomb"),
  D = require("../../js/frost/delve"),
  H = require("../../js/frost/hollows"),
  K = require("../../js/frost/fencing"),
  F = require("../../js/frost/model");
function testWorld(id = 0, z = 3.71) {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.332,
  );
  D.camp(g);
  const { map } = g.delve,
    r = map.rooms[C.dock],
    e = H.unit(g.delve, r, id, r.x, r.z, 0);
  g.h.z += z;
  g.h.angle = Math.PI;
  g.delve.stations[C.dock].pack = [e];
  g.delve.stations[C.dock].spawned = true;
  g.enemies = [e];
  return { g, h: g.h, e, d: g.delve };
}
test("every hollow telegraph commits to one angle and the same bounded geometry before contact", () => {
  for (let i = 0; i < 13; i++) {
    const { g, e, h } = testWorld(i < 3 ? i : i < 6 ? 3 : i < 9 ? 4 : 5, 4.21);
    H.begin(g, e, i);
    const o = e.order;
    assert(o.max >= 0.5 && o.marks.length > 0);
    assert(o.marks.every((m) => m.r > 0));
    const copy = structuredClone(o.marks);
    const theta = o.angle;
    h.x += 2.6;
    H.step(g, e, o.max * 0.9);
    assert.deepEqual(o.marks, copy);
    assert.equal(o.angle, theta);
    assert.equal(g.tally.taken, 0);
    H.step(g, e, o.max * 0.11);
    assert(!e.order);
    assert.equal(e.last.id, i);
  }
});
test("a hook can pull an exposed hero, miss a sidestep, or be parried and stun its owner", () => {
  for (const i of [0, 1, 2]) {
    const { g, e, h, d } = testWorld();
    H.begin(g, e, 0);
    const before = h.z;
    if (i === 1) h.x += 1.94;
    if (i === 2) assert(K.guard(g));
    H.step(g, e, 1);
    H.fields(g, 0.3);
    assert.equal(h.z < before - 0.51, i === 0);
    assert.equal(g.tally.taken > 0, i === 0);
    assert.equal(g.art.parried, Number(i === 2));
    assert.equal(e.stun > 0, i === 2);
    assert(d.map);
  }
});
test("the dark ring is safe inside, overlapping beams damage once and a broken guard cancels a pending cast", () => {
  const { g, e, h } = testWorld(5, 1.88);
  H.begin(g, e, 10);
  H.step(g, e, 1.6);
  assert(!g.tally.taken);
  h.z = e.z + 0.601;
  H.begin(g, e, 11);
  H.step(g, e, 1.6);
  assert.equal(g.tally.taken, 28);
  H.begin(g, e, 11);
  e.strain = 429;
  g.hit(e, 1, "blade");
  assert(e.breach && !e.order);
});
test("a full charge never crosses an unopened sluice, and neither bolts nor spells pierce the closed gate", () => {
  const { g, d, e, h } = testWorld();
  const door = C.point(d.map.door[1]);
  Object.assign(h, { x: door.x, z: door.z + 3, angle: Math.PI });
  Object.assign(e, { x: door.x, z: door.z - 3 });
  assert(!g.clearSight(h, e));
  const a = e.hp;
  g.use(2, e);
  assert.equal(h.cd[2], 0);
  g.use(3);
  assert.equal(e.hp, a);
  g.hit(e, 99, "art");
  assert.equal(e.hp, a);
  const A = require("../../js/frost/arsenal"),
    T = require("../../js/frost/techniques");
  const sword = g.s.equip[0];
  g.s.equip[0] = A.styled(sword, 5, 1);
  g.combatStats = null;
  g.art.valor = 100;
  assert(K.wind(g, e));
  g.art.elapsed = K.forms[T.pole].wind;
  const reach = K.shape(g);
  assert.equal(reach.charge, 1);
  assert(reach.travel > 1.36 && reach.travel < 3);
  assert.equal(K.release(g), true);
  for (let i = 0; i < 35; i++) {
    T.step(g, 0.02);
    assert(C.inside(d.map, h.x, h.z));
    assert(h.z > door.z && e.hp === a);
  }
  assert(Math.abs(h.z - (door.z + 3 - reach.travel)) < 0.0001);
  h.z = door.z + 3;
  g.fire(e, 0, 7.312);
  e.stun = 3;
  for (let k = 0; k < 52; k++) g.step(0.025);
  assert.equal(g.shots.length, 0);
  assert.equal(g.tally.taken, 0);
  assert(C.unlock(d.map));
  assert(g.clearSight(h, e));
  g.hit(e, 9, "blade");
  assert(e.hp < a);
});
test("a shield protects the front, drops on guard break and leaves its back exposed", () => {
  const { e, h } = testWorld();
  e.elite = 1;
  e.angle = 0;
  assert(H.guard(e, h) < 1);
  assert.equal(H.guard(e, { x: h.x, z: e.z - 1 }), 1);
  e.breach = 0.4;
  assert.equal(H.guard(e, h), 1);
});
