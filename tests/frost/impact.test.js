"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const I = require("../../js/frost/impact");
function fight(kind = 0) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (type, p) => events.push([type, p]),
    () => 0.5,
  );
  assert(g.enter(0));
  g.intro = 0;
  const e = Object.assign(g.enemies[0], { x: 0, z: 0, hp: 10000, max: 10000, kind, cool: 0 });
  g.enemies = [e];
  Object.assign(g.h, { x: 0, z: 1.2 });
  return { e, g, h: g.h, events };
}
test("a guard commits to a visible melee arc, can miss, and is interrupted by a freeze", () => {
  for (const mode of ["behind", "back", "hit", "stun"]) {
    const { g, h, e, events } = fight();
    const hp = h.hp;
    g.step(0.025);
    assert.equal(events.at(-1)[0], "readyStrike");
    assert.equal(h.hp, hp);
    assert(e.wind?.t >= 0.3);
    if (mode === "behind") h.z = -1.21;
    if (mode === "back") h.z = e.wind.range + 0.01;
    if (mode === "stun") e.stun = 0.25;
    for (let i = 0; i < 15; i++) g.step(0.025);
    assert.equal(e.wind, null);
    assert.equal(h.hp < hp, mode === "hit");
    assert.equal(
      events.some(([name]) => name === "counter"),
      mode !== "stun",
    );
  }
});
test("a mage's cast has a committed bearing and does not track a side step", () => {
  const { g, h, e } = fight(1);
  h.z = 5;
  g.step(0.01);
  assert(e.wind?.ranged);
  h.x = 5;
  h.z = 0;
  for (let i = 0; i < 18; i++) g.step(0.025);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].vx, 0);
  assert(g.shots[0].vz > 0);
});
test("the third stroke breaks a guard, interrupts and exposes the target until recovery", () => {
  const { g, h, e, events } = fight();
  I.prepare(g, e);
  for (const i of [0, 1, 2]) {
    h.combo = i;
    g.hit(e, 100, "blade");
    assert.equal(g.breaks, i === 2 ? 1 : 0);
  }
  assert.equal(e.wind, null);
  assert(e.stun >= 0.5);
  assert.equal(events.filter(([name, p]) => name === "contact" && p.broken).length, 1);
  const lastHit = e.reaction.hit;
  assert(lastHit.heavy && lastHit.forward < 0);
  const hp = e.hp;
  g.hit(e, 100, "echo");
  assert.equal(hp - e.hp, 123);
  assert.equal(e.reaction.hit, lastHit);
  assert.equal(g.breaks, 1);
  I.step(g, e, 0.05);
  assert(e.z < 0);
  I.step(g, e, 1.5);
  assert(!e.reaction && !e.breach);
});
test("a boss can be exposed, but keeps its cast, feet and own recovery window", () => {
  const { g, h, e } = fight(2);
  h.combo = 2;
  e.strain = I.limit(e) - 0.1;
  e.intent = { shape: "fan" };
  g.hit(e, 17, "blade");
  assert(e.breach > 1.5);
  assert.equal(e.stun, 0);
  I.step(g, e, 0.07);
  assert.equal(e.intent.shape, "fan");
  assert.equal(e.z, 0);
  e.shield = true;
  const hp = e.hp;
  g.hit(e, 124);
  assert.equal(e.hp, hp);
  assert.equal(g.breaks, 1);
});
test("countered, shielded and lethal hits never produce extra contact or a false break", () => {
  const { g, h, e, events } = fight();
  h.ward = 200;
  g.hurt(70, e, "claw");
  assert.equal(h.ward, 130);
  assert.equal(h.reaction, undefined);
  h.inv = 0;
  h.ward = 0;
  g.hurt(15, e, "claw");
  g.hurt(15, e, "claw");
  assert.equal(h.reaction.hit.material, "plate");
  assert(h.reaction.hit.defender);
  e.strain = I.limit(e) - 1;
  g.hit(e, 1e6, "chain");
  g.hit(e, 1e6);
  assert.equal(g.breaks, 0);
  assert.equal(e.reaction.hit.school, 3);
  assert(e.reaction.hit.lethal);
  assert.equal(events.filter(([name]) => name === "contact").length, 2);
  g.home();
  assert.equal(g.h.reaction, undefined);
  assert.equal(g.breaks, 0);
});

test("the three instruments have distinct hazards, and a timed guard break stops the hammer", () => {
  const T = require("../../js/frost/trail");
  for (const zone of [0, 1, 2]) {
    const { g, h, e, events } = fight(2);
    g.zone = zone;
    g.trail = { active: 0, rooms: [{ x: 0, z: 0 }] };
    h.z = 4;
    e.turn = 1;
    assert(T.instrument(g, e));
    for (let i = 0; i < 29; i++) T.channel(g, e, 0.025);
    assert(e.castTime > 0);
    if (zone === 0) {
      assert.equal(g.danger.length, 8);
      assert(Math.abs(g.danger[0].z + g.danger[1].z) < 0.00001);
    } else if (zone === 1) {
      assert.equal(g.danger.length, 1);
      assert(h.z < 2);
      e.breach = 1.66;
      assert(!T.channel(g, e, 0.025));
      assert.equal(events.at(-1)[0], "silenced");
      assert.equal(g.danger.length, 0);
    } else {
      assert.equal(g.shots.length, 12);
      assert.notEqual(g.shots[0].vx, g.shots[4].vx);
    }
    e.turn = 2;
    assert(!T.instrument(g, e));
  }
});
