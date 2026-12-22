"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const { initial, World, sigilRank, load, sigils } = require("../../js/frost/model");
const profile = require("./campaign");

function fight(index) {
  const events = [],
    s = profile.seasoned(1);
  const g = new World(
    s,
    (type, p) => {
      if (type === "sigil") events.push(p);
    },
    () => 0.77,
  );
  assert(g.equipSigil(index));
  assert(g.enter(3));
  const e = g.enemies[0];
  e.z = g.h.z - 3;
  e.cool = 50;
  g.intro = 12;
  return { g, e, events };
}
function wait(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 40); i++) g.step(0.025);
}

test("marks reuse historical victories, only one may be equipped, locked and malformed marks are rejected", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 100].map(sigilRank), [0, 1, 1, 2, 2, 2, 3, 3]);
  const fresh = initial(0),
    g = new World(fresh);
  for (const i of [0, 1, 2, 3, 4, 1.5, -2, NaN, "0"]) {
    assert(!g.equipSigil(i));
    assert.throws(() => load(JSON.stringify({ ...fresh, sigil: i }), 1), /存档/);
  }
  const old = profile();
  delete old.sigil;
  const revived = new World(load(JSON.stringify(old), old.time));
  assert.equal(revived.s.sigil, -1);
  assert(revived.equipSigil(0));
  assert(revived.equipSigil(1));
  assert(!revived.equipSigil(3));
  assert.equal(revived.s.sigil, 1);
  assert.equal(load(JSON.stringify(revived.s), old.time).sigil, 1);
  assert(revived.enter(0));
  assert(!revived.equipSigil(-1));
  assert(!revived.equipSigil(2));
  revived.home();
  assert(revived.equipSigil(-1));
  assert.equal(revived.s.sigil, -1);
});
test("thorn retaliation counts only actual HP loss, has a two second cooldown, and never fires on death", () => {
  const { g, e, events } = fight(0);
  const hp = e.hp;
  g.h.ward = 100;
  g.hurt(10);
  assert.equal(events.length, 0);
  g.h.ward = 0;
  wait(g, 0.4);
  g.hurt(10);
  assert.equal(events.length, 1);
  assert(e.hp < hp);
  wait(g, 0.6);
  g.hurt(10);
  assert.equal(events.length, 1);
  wait(g, 1.5);
  g.hurt(10);
  assert.equal(events.length, 2);
  wait(g, 2.1);
  g.hurt(9000);
  assert.equal(g.result, "defeat");
  assert.equal(events.length, 2);
});
test("the meteor aftershock is delayed and locked to the chosen spot, missing enemies that leave", () => {
  for (const dodge of [true, false]) {
    const { g, e, events } = fight(1);
    const point = { x: e.x, z: e.z };
    g.use(2);
    const hp = e.hp;
    assert(hp < e.max);
    if (dodge) e.x += 8;
    wait(g, 0.85);
    assert.equal(events.length, 0);
    assert.equal(e.hp, hp);
    wait(g, 0.075);
    assert.equal(events.length, 1);
    assert.equal(events[0].index, 1);
    assert.deepEqual([events[0].x, events[0].z], [point.x, point.z]);
    assert.equal(e.hp === hp, dodge);
    wait(g, 1);
    assert.equal(events.length, 1);
  }
  const { g } = fight(1);
  g.use(2);
  assert(g.ember);
  g.home();
  assert.equal(g.ember, null);
});
test("ice requires a melee hit before thaw and consumes only one charge per cast", () => {
  const { g, e, events } = fight(2);
  g.use(1);
  g.use(0);
  wait(g, 0.225);
  assert.equal(events.length, 1);
  assert.equal(events[0].index, 2);
  assert.equal(events[0].rank, 2, "court has already been cleared three times");
  assert(e.stun > 0);
  wait(g, 0.5);
  g.use(0);
  wait(g, 0.225);
  assert.equal(events.length, 1);
  wait(g, 3.6);
  g.use(1);
  wait(g, 0.675);
  g.use(0);
  wait(g, 0.225);
  assert.equal(events.length, 1);
  wait(g, 3.5);
  g.use(1);
  g.use(0);
  wait(g, 0.225);
  assert.equal(events.length, 2);
});
test("the sea mark demands a real dash dodge, restores mana once and cannot chain from damage immunity", () => {
  const { g, e, events } = fight(3);
  g.h.mp = 34;
  const hp = g.h.hp;
  g.use(4);
  assert.equal(events.length, 0);
  const before = e.hp;
  g.hurt(40);
  for (let i = 0; i < 8; i++) g.hurt(3);
  assert.equal(events.length, 1);
  assert.equal(events[0].r, sigils[3].range);
  assert.equal(g.h.mp, 59);
  assert.equal(g.h.hp, hp);
  assert(e.hp < before);
  wait(g, 0.46);
  g.hurt(22);
  assert(g.h.hp < hp);
  g.hurt(5);
  assert.equal(events.length, 1);
  wait(g, 1.8);
  g.h.mp = 99;
  g.use(4);
  g.hurt(17);
  assert.equal(events.length, 2);
  assert.equal(g.h.mp, 100);
});
test("a fatal retaliation resolves once, including one boss prize, no extra hits or reward after the encounter", () => {
  const { g, e } = fight(0);
  const count = g.s.tide.kills;
  e.hp = 1;
  g.hurt(1);
  g.step(0.025);
  assert.equal(g.result, "victory");
  assert.equal(g.s.tide.kills, count + 1);
  assert.equal(g.summary.gear, 1);
  assert.equal(g.summary.kills, 1);
  const state = JSON.stringify(g.s);
  g.hurt(56);
  g.triggerSigil(0, g.h);
  wait(g, 4);
  assert.equal(JSON.stringify(g.s), state);
});
