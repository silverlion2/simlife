"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const A = require("../../js/frost/temper");
const I = require("../../js/frost/impact");
const C = require("../../js/frost/conditions");
const L = require("../../js/frost/lattice");

function practice(mode = 1, zone = 0) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (type, p) => events.push([type, p]),
    () => 0.5,
  );
  g.s.wins[0] = g.s.wins[1] = 1;
  assert(D.practice(g, zone, mode));
  g.intro = 0;
  return { g, events, h: g.h, es: g.enemies };
}
const bolts = (events) => events.filter(([type]) => type === "bolt").map(([, p]) => p);
test("cold, flame and current can be woven in either order without adding a hit", () => {
  for (const i of [1, 2]) {
    const { g, es, events } = practice(1, 1);
    g.use(i);
    assert.equal(g.tally.hits, 3);
    assert(es.every((e) => (i === 1 ? C.ice(e) > 0 : A.hot(g, e) === 3.5)));
    g.use(3 - i);
    assert.equal(g.tally.hits, 6);
    assert.equal(g.tally.quenches, 3);
    assert(es.every((e) => A.dew(g, e) === 4 && !A.hot(g, e) && C.ice(e) > 0));
    assert(g.breaks >= 2);
    g.use(3);
    assert.equal(g.tally.hits, 9);
    assert.equal(g.tally.conducted, 3);
    assert.equal(g.art.prime, null);
    assert.deepEqual(
      bolts(events).map((p) => [p.hop, p.power]),
      [
        [0, 20],
        [1, 20],
        [2, 20],
      ],
    );
    assert.equal(
      g.tally.dealt.reduce((x, y) => x + y, 0),
      es.reduce((x, e) => x + e.max - e.hp, 0),
    );
  }
});
test("pressure uses exposed backing, and ordinary stagger, blocked casts and DoT cannot imitate cold", () => {
  const {
    g,
    es: [e],
  } = practice(0, 1);
  assert.equal(I.armour(g, e), "plate");
  assert.equal(A.support(g, e), "plate");
  e.stun = 2;
  assert.equal(A.strike(g, e, "meteor"), null);
  assert.equal(A.strike(g, e, "scorch"), null);
  assert(A.hot(g, e) > 0);
  e.shield = true;
  assert.equal(A.strike(g, e, "frost"), null);
  e.shield = false;
  assert.equal(A.strike(g, e, "frost").pressure, 45);
  assert.equal(A.strike(g, e, "meteor"), null);
  assert(!A.hot(g, e));
  g.time += 4;
  assert(!A.dew(g, e));
  e.dents = 3;
  assert.equal(A.support(g, e), "hide");
  C.freeze(e, 0.3);
  assert.equal(A.strike(g, e, "meteor").pressure, 27);
  g.time += 0.1;
  assert.equal(A.strike(g, e, "afterburn"), null);
  assert.equal(A.strike(g, e, "starArc"), null);
});
test("inert terrain, brine, wet decks, bronze and fresh condensation do not stack", () => {
  for (const [zone, power] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 10],
    [4, 10],
    [6, 10],
  ]) {
    const {
      g,
      es: [e],
    } = practice(0);
    g.zone = zone;
    if (zone === 6) g.wreck = {};
    assert.equal(A.current(g, e), power);
    e.dewUntil = 2;
    assert.equal(A.current(g, e), 20);
    e.anchor = true;
    assert.equal(A.current(g, e), 0);
    e.anchor = false;
    e.shield = true;
    assert.equal(A.current(g, e), 0);
    A.reset(e);
    assert(!e.dewUntil);
  }
});
test("current changes the base hit once with no extra critical roll, it expires with encounter time", () => {
  const run = (wet) => {
    const {
      g,
      es: [e],
    } = practice(0);
    e.dewUntil = wet;
    g.time = 2;
    g.hit(e, 1000, "spark");
    return e.max - e.hp;
  };
  assert.equal(run(1), run(2));
  assert(Math.abs(run(3) / run(0) - 1.2) < 0.001);
  const {
    g,
    es: [e],
  } = practice(0);
  g.hit(e, 20, "meteor");
  g.time = A.hotLife;
  g.hit(e, 20, "frost");
  assert.equal(g.tally.quenches, 0);
});
test("the drill wall screens cold and all lightning relays, without spending a hop", () => {
  const { g, h, es, events } = practice(5);
  const [a, b] = es;
  Object.assign(h, { x: 0, z: 0.9 });
  Object.assign(a, { x: 0, z: -2.5 });
  Object.assign(b, { x: 3.67, z: 0.1 });
  assert.equal(g.clearSight(h, a), false);
  assert.equal(g.clearSight(b, a), false);
  g.lock = a;
  g.use(1);
  assert(!a.stun && !C.ice(a) && a.hp === a.max);
  assert(C.ice(b) > 0);
  g.use(3);
  assert.equal(a.hp, a.max);
  assert.deepEqual(
    bolts(events).map((p) => p.b),
    [b],
  );
  L.burst(g, b, { id: 3, amount: 30 });
  assert(!a.starEcho);
  assert.equal(bolts(events).length, 1);
});
test("arcs prefer a legal lock, then nearby conductors, without revisiting a target", () => {
  const { g, h, es, events } = practice();
  Object.assign(h, { x: 0, z: 0 });
  const [a, b, c] = es;
  Object.assign(a, { x: 0, z: 1 });
  Object.assign(b, { x: 0, z: 3.5 });
  Object.assign(c, { x: -3.1, z: 3.5, dewUntil: 2 });
  g.lock = b;
  g.use(3);
  const path = bolts(events);
  assert.deepEqual(
    path.map((p) => p.b),
    [b, c, a],
  );
  assert.deepEqual(
    path.map((p) => p.a),
    [h, b, c],
  );
});
test("a refitted training dummy cannot inherit heat, a burn or a conductive film", () => {
  const {
    g,
    es: [e],
  } = practice(0);
  Object.assign(e, { hotUntil: 3, dewUntil: 4, scorch: { t: 0.1, left: 2, amount: 1 } });
  g.hit(e, 1e6, "spark");
  assert.equal(e.hp, e.max);
  assert(!A.hot(g, e) && !A.dew(g, e) && !e.scorch);
});
