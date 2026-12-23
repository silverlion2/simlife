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
  assert.equal(e.dents, 1);
  assert.equal(hp - e.hp, Math.round(100 * 1.23 * 1.03));
  assert.equal(e.reaction.hit, lastHit);
  assert.equal(g.breaks, 1);
  I.step(g, e, 0.05);
  assert(e.z < 0);
  I.step(g, e, 1.5);
  assert(!e.reaction && !e.breach);
  const exposed = e.hp;
  g.hit(e, 100, "echo");
  assert.equal(exposed - e.hp, 103);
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

test("facing decides the first plate, two side plates unlock the core, and later hits see the gaps", () => {
  const A = require("../../js/frost/arsenal");
  for (const kind of [0, 1, 2])
    for (const x of [-2, 2]) {
      const { g, e, h, events } = fight(kind);
      e.angle = 0;
      h.x = x;
      const resist = Array.from({ length: 4 }, (_, s) => A.resistance(2, e, s));
      for (const [i, side] of [Math.sign(x), -Math.sign(x), 0, null].entries()) {
        e.strain = I.limit(e) - 0.1;
        g.hit(e, 10, "blade");
        const hit = events.findLast(([type]) => type === "hit")[1].contact;
        assert(hit.broken);
        assert.equal(hit.part, side);
        assert.equal(g.tally.chips, Math.min(i + 1, 3));
        resist.forEach((base, s) => assert.equal(A.resistance(2, e, s), base - (s ? 1 : 3) * g.tally.chips));
        I.step(g, e, 2);
      }
    }
});
test("a critical hit and a break take only one plate, partial health allows heavy removal, protected targets are immune", () => {
  const { g, e, h, events } = fight();
  e.hp = 0.75 * e.max;
  g.random = () => 0;
  e.strain = I.limit(e) - 0.1;
  g.hit(e, 2, "blade");
  const hit = events.find(([t]) => t === "hit")[1].contact;
  assert(hit.crit && hit.broken && hit.part !== null);
  assert.equal(g.tally.chips, 1);
  g.hit(e, 2, "blade");
  assert.equal(e.dents, 1);
  e.hp = 0.454 * e.max;
  g.hit(e, 2, "scorch");
  g.hit(e, 2, "echo");
  g.hit(e, 2, "direct");
  assert.equal(e.dents, 1);
  g.hit(e, 2, "blade");
  assert.equal(e.dents, 2);
  e.hp = 0.201 * e.max;
  g.random = () => 0.5;
  h.combo = 2;
  e.shield = true;
  g.hit(e, 2, "blade");
  assert.equal(e.dents, 2);
  e.shield = false;
  e.anchor = true;
  g.hit(e, 2, "blade");
  assert.equal(e.dents, 2);
  e.anchor = false;
  g.hit(e, 2, "blade");
  assert.equal(e.dents, 3);
  assert.equal(events.findLast(([t]) => t === "hit")[1].contact.part, 0);
  assert.equal(g.tally.chips, 3);
});
test("practice re-equips the suit on knockout, and neither gear nor damage survives a restart", () => {
  const { g } = fight();
  const D = require("../../js/frost/fencing");
  g.home();
  assert(D.practice(g, 0, 0));
  const e = g.enemies[0];
  e.strain = I.limit(e) - 0.1;
  g.hit(e, 1, "blade");
  assert(e.breach > 0);
  g.hit(e, 1e6, "blade");
  assert.equal(g.tally.chips, 2);
  assert.equal(g.practice.downs, 1);
  assert.equal(e.hp, e.max);
  assert.equal(e.dents, 0);
  assert.equal(e.firstBreak, undefined);
  assert.equal(e.breach, 0);
  assert(D.practice(g, 0, 0, true));
  assert.equal(g.tally.chips, 0);
  assert.equal(g.enemies[0].dents, undefined);
});

test("previewing a heavy break follows the surviving fasteners without mutating armour or strain", () => {
  for (const side of [-0.54, 0.23]) {
    const first = side > 0 ? -1 : 1;
    for (const dents of [0, 1, 2, 3]) {
      const e = { hp: 200, max: 200, kind: 0, strain: 15, dents, firstBreak: dents ? first : undefined };
      const before = structuredClone(e);
      assert.equal(I.projectedPlate(e, side, 1), null);
      assert.equal(I.projectedPlate(e, side, 2), [first, -first, 0, null][dents]);
      for (const flag of ["shield", "anchor", "breach"])
        assert.equal(I.projectedPlate({ ...e, [flag]: 1 }, side, 2), null);
      assert.deepEqual(e, before);
    }
  }
});
