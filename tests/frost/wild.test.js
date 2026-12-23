"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const T = require("../../js/frost/trail"),
  F = require("../../js/frost/model"),
  I = require("../../js/frost/impact"),
  D = require("../../js/frost/fencing"),
  W = require("../../js/frost/wild");
function yard(id = 1) {
  const s = F.initial(0),
    events = [],
    g = new F.World(
      s,
      (name, e) => events.push(name),
      () => 0.63,
    );
  s.wins = [1, 1, 1];
  assert(D.practice(g, id - 1, 4));
  const e = g.enemies[0],
    h = g.h;
  assert.equal(e.creature, id);
  assert.equal(I.limit(e), W.beasts[id - 1].force);
  e.x = 0;
  e.z = -4;
  h.x = h.z = 0;
  g.intro = 0;
  return { g, e, h, events };
}
function wait(g, t, step = 0.0125) {
  while (t > 1e-8) {
    g.step(Math.min(step, t));
    t -= step;
  }
}
test("a locked pounce only bites once and never tracks a late sidestep", () => {
  for (const avoid of [false, true]) {
    const { g, e, h, events } = yard();
    const hp = h.hp;
    assert(W.begin(g, e));
    assert(!W.begin(g, e));
    wait(g, 0.51);
    assert.equal(h.hp, hp);
    assert.equal(e.z, -4);
    if (avoid) h.x += 0.87;
    wait(g, 0.66);
    assert.equal(events.filter((x) => x === "hurt").length, avoid ? 0 : 1);
    assert.equal(hp === h.hp, avoid);
    assert(e.cool > 0 && !e.hunt);
  }
  assert.equal(W.swept({ x: 0, z: -2 }, { x: 0, z: 1 }, { x: 1, z: 0 }), 1);
});
test("a braced knight can turn a leap back on the wolf", () => {
  const { g, e, h } = yard();
  const hp = h.hp;
  W.begin(g, e);
  wait(g, 0.74);
  assert(D.guard(g));
  wait(g, 0.22);
  assert.equal(g.art.parried, 1);
  assert.equal(h.hp, hp);
  assert(!e.hunt && e.stun > 0);
});
test("the outward furnace ring has an inner safe point, cannot be blocked and respects a dodge", () => {
  for (const [d, dodge, expected] of [
    [0.98, false, 0],
    [2.31, false, 1],
    [4.91, false, 1],
    [5.12, false, 0],
    [2.2, true, 0],
  ]) {
    const { g, h, e, events } = yard(2);
    e.z = -d;
    W.begin(g, e);
    wait(g, 1.16);
    assert.equal(events.filter((x) => x === "hurt").length, 0);
    if (dodge) g.use(4);
    else D.guard(g);
    wait(g, 0.8);
    assert.equal(g.art.parried, 0);
    assert.equal(events.filter((x) => x === "hurt").length, expected);
    assert.equal(h.hp < g.attributes.hp, !!expected);
  }
});
test("owl sends the announced fan once, each feather has the right owner and bearing", () => {
  const { g, e } = yard(3);
  W.begin(g, e);
  wait(g, 0.73);
  assert.equal(g.shots.length, 0);
  wait(g, 0.147);
  assert.equal(g.shots.length, 3);
  for (const [i, p] of g.shots.entries()) {
    assert.equal(p.owner, e);
    assert(Math.abs(Math.atan2(p.vx, p.vz) - W.volley[i]) < 1e-5);
  }
  wait(g, 0.32);
  assert.equal(g.shots.length, 3);
});
test("a guard break or hard freeze cancels each creature's wind-up", () => {
  for (let id = 1; id <= 3; id++)
    for (const action of ["frost", "break"]) {
      const { g, e, events } = yard(id);
      W.begin(g, e);
      wait(g, 0.334);
      if (action === "frost") g.use(1);
      else {
        e.strain = I.limit(e) - 1;
        g.hit(e, 12, "blade");
      }
      assert(!e.hunt && e.stun > 0);
      wait(g, 0.44);
      assert(!events.includes("pounce"));
      assert.equal(events.filter((x) => x === "disrupt").length, 1);
    }
});
test("ordinary arena waves and relic rooms use the regular kill and reward path", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g } = yard(zone + 1);
    g.home();
    assert(g.enter(zone));
    assert(!g.enemies.some((e) => e.creature));
    g.enemies.length = 0;
    g.spawn();
    const e = g.enemies.find((e) => e.creature);
    assert.equal(e.creature, zone + 1);
    W.begin(g, e);
    const kills = g.s.kills;
    g.hit(e, 1e9);
    g.hit(e, 1e9);
    assert.equal(g.s.kills, kills + 1);
    assert(!e.hunt);
    g.home();
    assert(g.explore(zone));
    const room = g.trail.rooms.find((r) => r.kind === "light");
    g.h.x = room.x;
    g.h.z = room.z;
    T.scout(g, 0.025);
    assert.equal(g.trail.active, room.id);
    const animal = g.enemies.find((x) => x.creature);
    assert.equal(animal.creature, zone + 1);
    assert(W.begin(g, animal));
    g.hit(animal, 1e8);
    assert(!animal.hunt);
    assert.equal(g.s.kills, kills + 2);
  }
});

test("feather widths and finite distances match the landing sites even when passing between feathers", () => {
  for (const [x, hit] of [
    [0.54, true],
    [0.612, false],
    [1.113, false],
    [1.84, true],
  ]) {
    const { g, e, h, events } = yard(3);
    e.z = -5;
    W.begin(g, e);
    const p = e.hunt;
    assert.equal(p.flights[1].length, p.length);
    h.x = x;
    wait(g, 0.892);
    assert(g.shots.every((b) => b.flight.r === p.r));
    wait(g, 2.27);
    assert.equal(events.includes("hurt"), hit);
    assert.equal(g.shots.length, 0);
  }
  const { g, e, h } = yard(3);
  h.z = 10.58;
  e.z = 7.1;
  W.begin(g, e);
  const p = e.hunt;
  assert(Math.abs(p.flights[1].length - 3.6) < 0.001);
  h.x = 2.1;
  h.z = 8.61;
  wait(g, 1.64);
  assert.equal(g.shots.length, 0);
});
test("a lunge cannot slide around the corners of a locked chamber", () => {
  const { g } = yard(1);
  g.home();
  assert(g.explore(0));
  const room = g.trail.rooms.find((r) => r.kind === "light");
  g.h.x = room.x + 4;
  g.h.z = room.z + 2.41;
  T.scout(g, 0.011);
  const enemy = g.enemies.find((e) => e.creature);
  Object.assign(enemy, { x: room.x + 2.19, z: room.z + 3.88 });
  Object.assign(g.h, { x: room.x + 5.69, z: room.z + 5.39 });
  W.begin(g, enemy);
  const p = enemy.hunt;
  assert(p.length < 4.14);
  const dest = (radius) => [p.x + Math.sin(p.angle) * radius, p.z + Math.cos(p.angle) * radius];
  assert(g.combatFloor(...dest(p.length)));
  assert(!g.combatFloor(...dest(p.length + 0.001)));
  for (let i = 0; i < 100; i++) W.step(g, enemy, 0.01);
  assert(Math.hypot(enemy.x - dest(p.length)[0], enemy.z - dest(p.length)[1]) < 0.001);
});

test("windup forecasts use actual radial gait, without starting the animal's next attack", () => {
  for (const id of [1, 2, 3])
    for (const gap of [1.86, 3.19, 4.51]) {
      const { g, e, h } = yard(id);
      Object.assign(e, { walk: 0.23, swing: 0, z: h.z - gap, x: h.x, cool: 0.12, turn: 2 });
      g.intro = 0;
      const before = JSON.stringify(e);
      const rate = W.closing(g, e, 0.09) / 0.09;
      assert.equal(W.closing(g, e, 0.26), W.closing(g, e, e.cool));
      assert.equal(JSON.stringify(e), before);
      const start = e.z;
      W.step(g, e, 0.001);
      assert(Math.abs(e.z - start - rate * 0.001) < 0.000001);
      e.stun = 1;
      assert.equal(W.closing(g, e, 0.09), 0);
    }
});
