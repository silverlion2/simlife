"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  K = require("../../js/frost/kindling"),
  Book = require("../../js/frost/fieldbook"),
  X = require("../../js/frost/crossroads");
const P = require("./homecoming"),
  Pilot = require("./lightkeeper");
const reload = (s) => F.load(JSON.stringify(s), s.time);

test("a new keeper starts in the harbor with no trophies and ordinary equipment, an old career keeps its pace", () => {
  const s = F.initial(0);
  assert.equal(s.level, 1);
  assert.equal(s.stock[3], 0);
  assert(s.equip.every((e) => !e.plus));
  assert.deepEqual(s.kindling, { follow: true, best: [0, 0, 0] });
  assert.deepEqual(reload(s), s);
  const old = structuredClone(s);
  delete old.kindling;
  assert.deepEqual(reload(old), { ...s, kindling: K.initial(false) });
  for (const invalid of [
    null,
    [],
    1,
    {},
    { follow: 0, best: [0, 0, 0] },
    ...[
      [1, 0, 0],
      [0, -1, 0],
      [0, 0.4, 0],
      ["0", 0, 0],
      [0, 0],
      [0, 0, 0, 0],
    ].map((best) => ({ follow: false, best })),
  ])
    assert.throws(() => reload({ ...s, kindling: invalid }));
});
test("neither entry nor recall gives an item or erases existing wealth, and fleet legs never take lamps", () => {
  const g = P.run();
  const state = structuredClone(g.s);
  assert.equal(g.enter(1, 1, -1, true), false);
  assert.equal(g.enter(0, 1, 0, true), false);
  assert.equal(g.enter(0, 2, -1, true), false);
  assert.equal(g.enter(3, 1, -1, true), false);
  assert.deepEqual(state, g.s);
  assert(g.enter(0, 1, -1, true));
  assert.equal(K.target(g.kindling), 0);
  assert.match(Book.sheet(g, Book.state()).title, /引萤/);
  g.home();
  assert.equal(g.kindling, null);
  assert.deepEqual(state, g.s);
  assert(g.enter(0));
  assert.equal(g.kindling, null);
  assert(!g.enter(0, 1, -1, true));
});
test("a real click follows a moving school of fireflies through a group of guards", () => {
  const events = [],
    g = P.run(1, undefined, (type, p) => events.push([type, p]));
  assert(g.enter(0, 1, -1, true));
  const k = g.kindling,
    point = K.aim(k);
  g.click(point);
  assert.equal(g.target, point);
  g.direction(1, 0);
  assert.equal(g.target, null);
  g.direction(0, 0);
  g.click(point);
  for (let i = 0; i < 102 && !k.count; i++) g.step(0.025);
  assert.equal(k.count, 1);
  assert.equal(K.aim(k), undefined);
  assert.equal(events.filter(([t]) => t === "kindle").length, 1);
  const x = point.x,
    z = point.z;
  for (let i = 0; i < 20; i++) g.step(0.025);
  assert.deepEqual({ x, z }, { x: point.x, z: point.z });
  g.finish(false);
  assert.equal(g.s.stock[3], 0);
  assert.deepEqual(g.s.kindling.best, [0, 0, 0]);
  assert.match(X.report(g), /重新点灯/);
});
test("only a live delivery widens the circles, once, with no offline or paused assistance", () => {
  const g = P.run();
  assert(g.enter(0, 1, -1, true));
  const k = g.kindling,
    r = K.aim(k).r;
  g.s.paused = true;
  assert.equal(g.advance(18000), 0);
  g.s.paused = false;
  g.advance(36000, true);
  assert.equal(K.aim(k).r, r);
  g.advance(72000);
  assert.equal(k.help, true);
  const r2 = K.aim(k).r;
  assert(r2 > r);
  g.advance(99000);
  assert.equal(K.aim(k).r, r2);
  g.finish(false);
  const support = structuredClone(g.support);
  g.advance(180000);
  assert.deepEqual(g.support, support);
});
test("a dash is sampled continuously against the moving target, with no hit from a near miss", () => {
  const p = (x, z = 0) => ({ x, z, r: 1 });
  assert(Math.abs(K.overlap(p(-3), p(3), p(0), p(0)) - 1 / 3) < 1e-10);
  assert.equal(K.overlap(p(-3, 1.1), p(3, 1.1), p(0), p(0)), 0);
  assert.equal(K.overlap(p(-3), p(3), p(0), p(6)), 0);
  assert.equal(K.overlap(p(-3), p(3), p(-3), p(3)), 1);
  const a = K.overlap(p(-3), p(4), p(1), p(0));
  const b = K.overlap(p(-3), p(0.5), p(1), p(0.5));
  const c = K.overlap(p(0.5), p(4), p(0.5), p(0));
  assert(Math.abs(a - (b + c) / 2) < 1e-10);
});

// Small isolated clocks for frame-boundary cases. Full campaigns below
// exercise the same rules through World.step without replacing any stats.
function chamber(zone, wave = 2) {
  const k = K.begin(zone),
    events = [];
  k.wave = wave;
  const g = {
    h: { hp: 101, mp: 0, x: 0, z: 0, angle: 0 },
    zone,
    kindling: k,
    enemies: [],
    emit: (t, p) => events.push([t, p]),
    attributes: { hp: 122, attack: 27 },
    art: { brace: { raised: false } },
    s: { kindling: K.initial() },
    heal(n) {
      this.h.hp += n;
    },
  };
  const stand = (p, dt = 0.025) => {
    g.h.x = p.x;
    g.h.z = p.z;
    K.tick(g, dt, p);
  };
  return { g, k, stand, events };
}
test("a valve measures time on the plate, recovers slowly and yields to a braced shield", () => {
  for (const split of [1, 3, 7, 29]) {
    const { k, g, stand } = chamber(1);
    for (let i = 0; i < split; i++) stand(K.aim(k), 0.52 / split);
    assert.equal(k.count, 0);
    assert(Math.abs(k.heat - 0.52 / 1.16) < 1e-10);
    const heat = k.heat;
    stand({ x: 6, z: 6 }, 0.4);
    assert(k.heat < heat && k.heat > 0);
    g.art.brace.raised = true;
    stand(K.aim(k), 0.44);
    assert.equal(k.count, 1);
    assert.equal(k.heat, 0);
  }
});
test("court shadow expiry bounds the swept contact and refreshing a shadow never pays twice", () => {
  const { k, g, stand, events } = chamber(2, 1);
  stand(k.nodes[0]);
  const hp = g.h.hp;
  assert.equal(k.count, 1);
  assert.equal(k.mirror, K.span(k));
  stand(k.nodes[1], 27);
  assert.equal(k.mirror, K.span(k), "no running clock during locked wave");
  k.wave = 2;
  stand(k.nodes[0], k.mirror - 0.01);
  const before = k.nodes[0],
    after = k.nodes[1];
  g.h.x = after.x;
  g.h.z = after.z;
  K.tick(g, 0.025, before);
  assert.equal(k.retry, 1);
  assert.equal(K.target(k), 0);
  assert.equal(k.echo, null);
  stand(before);
  assert.equal(g.h.hp, hp);
  assert.equal(g.h.mp, 25);
  assert.equal(K.target(k), 1);
  K.help(g);
  assert.equal(k.mirror, K.span(k));
  stand(after);
  assert.equal(k.count, 2);
  assert.equal(g.h.mp, 50);
  assert.equal(events.filter(([t, p]) => t === "kindle" && p.again).length, 1);
  stand(before);
  stand(after);
  assert.equal(g.h.mp, 50);
});
test("the captain's reply is spent by a weapon during an opening, never by passive damage or a second copy", () => {
  const { g, k, stand } = chamber(2);
  stand(k.nodes[0]);
  stand(k.nodes[1]);
  const e = { x: 0, z: -6, kind: 2, hp: 531, max: 640 };
  g.enemies.push(e);
  g.hit = (unit, n) => {
    unit.hp -= n;
  };
  for (const source of ["sigil", "burn", "scorch", "starArc", "broadside", "volley", "beast"])
    K.punish(g, e, source, true);
  K.punish(g, e, "blade", false);
  assert.equal(k.spent, 0);
  K.punish(g, e, "blade", true);
  K.punish(g, e, "blade", true);
  assert.equal(k.spent, 1);
  const span = k.bolt.span;
  stand(g.h, span - 0.003);
  assert.equal(e.hp, 531);
  stand(g.h, 0.013);
  assert(k.damage > 0 && k.damage <= e.max * 0.085);
  const d = k.damage;
  e.breach = 1;
  K.punish(g, e, "spark", false);
  assert.equal(k.spent, 1);
  stand(g.h, 1.966);
  K.punish(g, e, "spark", false);
  assert.equal(k.spent, 2);
  e.hp = 0;
  stand(g.h, 1);
  assert.equal(k.bolt, null);
  assert.equal(k.damage, d);
});

test("seven starting arms earn all three lanterns by movement and combat, with one reward per result", () => {
  for (let blade = 0; blade < 7; blade++) {
    const { g, rows } = Pilot.route({ blade, seed: 3 });
    assert.equal(rows.length, 3);
    for (const r of rows) {
      assert(r.won);
      assert.equal(r.lights, 2);
      assert.equal(r.bonus, 1);
      assert(r.moves > 0 && r.struck > 0 && r.dmg > 0);
      assert(r.laps >= 1);
      assert.equal(r.kills, 10 + r.z * 2);
    }
    assert.deepEqual(g.s.kindling.best, [1, 1, 1]);
    assert.match(X.report(g), /霜花航灯/);
    const state = structuredClone(g.s);
    g.finish(true);
    g.finish(false);
    assert.deepEqual(g.s, state);
    assert.equal(K.settle(g), 0);
    assert.deepEqual(reload(g.s), state);
    g.home();
    assert(g.enter(0, 1, -1, true));
    assert.equal(g.kindling.count, 0);
    assert.equal(g.kindling.bolt, null);
    assert.deepEqual(g.s.kindling.best, [1, 1, 1]);
  }
});
test("defeating the guardians directly unlocks the same journey without a trophy, including quick play", () => {
  for (const guide of ["quick", "direct"]) {
    const { g, rows } = Pilot.route({ guide });
    assert.equal(rows.length, 3);
    assert.deepEqual(g.s.kindling.best, [0, 0, 0]);
    assert.deepEqual(g.s.wins, [1, 1, 1]);
    // Closing on enemies can cross the first light naturally. A single
    // light earns a counter, but cannot award a harbor trophy or bonus.
    assert(rows.every((r) => r.lights < 2 && !r.bonus && r.struck <= r.lights && r.won));
    if (guide === "quick") assert(rows.every((r) => !r.lights));
    else assert(rows.some((r) => r.lights === 1 && r.struck === 1));
    assert(rows.every((r) => (guide === "quick" ? !r.moves : r.moves === 1)));
  }
});
