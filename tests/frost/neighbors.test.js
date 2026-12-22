"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  N = require("../../js/frost/neighbors"),
  D = require("../../js/frost/fencing"),
  Q = require("../../js/frost/company"),
  C = require("../../js/frost/civic");
const { metropolis } = require("./metropolis"),
  { run } = require("./homecoming");
const city = metropolis().s;
const hero = () => run(32, structuredClone(city));
const reload = (s) => F.load(JSON.stringify(s), s.time);
function accept(g, i, stage) {
  const b = g.s.neighbors;
  b.rank[i] = stage;
  assert(N.accept(g, i, stage));
  assert(!N.accept(g, i, stage));
  assert.equal(b.progress[i], 0);
}
function sail(g, route, runs, away = true) {
  g.setRoute(route);
  return g.advance(g.s.time + Math.ceil(1000 * g.period * runs), away);
}
test("legacy saves start with no commitments. New data and locked chapters are validated", () => {
  const old = structuredClone(city);
  delete old.neighbors;
  assert.deepEqual(reload(old), city);
  const g = run(),
    s = g.s;
  assert(!N.accept(g, 0, 0));
  assert(C.found(g));
  for (let i = 2; i < 6; i++) assert(!N.accept(g, i, 0));
  assert(!N.appoint(g, 0));
  assert(!N.accept(g, 1, 1));
  assert(!N.claim(g, 1, 0));
  assert(N.accept(g, 0, 0));
  N.record(s, "kill", 3);
  assert.deepEqual(reload(s), s);
  for (const corrupt of [
    (s) => delete s.neighbors.post,
    (s) => (s.neighbors = null),
    (s) => (s.neighbors.rank[2] = 1),
    (s) => (s.neighbors.active[5] = true),
    (s) => (s.neighbors.progress[0] = 7),
    (s) => (s.neighbors.progress[1] = 1),
    (s) => (s.neighbors.active[0] = false),
    (s) => (s.neighbors.post = 1),
    (s) => (s.neighbors.rank[0] = 3),
    (s) => (s.neighbors.active[0] = 1),
    (s) => s.neighbors.rank.push(0),
    (s) => s.neighbors.version++,
  ]) {
    const data = structuredClone(s);
    corrupt(data);
    assert.throws(() => reload(data), String(corrupt));
  }
});
test("eighteen chapters have one-time stage payments. Simultaneous jobs never advance before acceptance", () => {
  const g = hero(),
    s = g.s,
    b = s.neighbors;
  const gold = s.stock[4],
    seals = s.civic.seals;
  for (let stage = 0; stage < 3; stage++) {
    for (const [i, p] of N.residents.entries()) {
      assert.equal(b.rank[i], stage);
      const job = p.story[stage];
      N.record(s, job[3], 999);
      accept(g, i, stage);
      if (!N.supply(s, job)) assert(!N.ready(s, i));
    }
    for (let i = 0; i < 6; i++) {
      const job = N.mission(s, i),
        stock = N.supply(s, job);
      const old = stock?.[job[5]];
      N.record(s, job[3], 999);
      assert.equal(b.progress[i], stock ? 0 : job[4]);
      assert(N.ready(s, i), job[0]);
      assert(!N.claim(g, i, stage + 1));
      assert(N.claim(g, i, stage));
      assert(!N.claim(g, i, stage));
      assert(!b.active[i]);
      if (stock) assert.equal(old - stock[job[5]], job[4]);
      assert(!N.accept(g, i, stage));
      assert.deepEqual(reload(s), s);
    }
  }
  assert.equal(s.stock[4] - gold, 6 * 295);
  assert.equal(s.civic.seals - seals, 18);
  assert(!N.accept(g, 1, 3));
});
test("handover inspects inventory and reward space at confirmation, including when the hero leaves the city", () => {
  const g = hero(),
    s = g.s,
    c = s.civic;
  accept(g, 1, 0);
  c.goods[0] = 3;
  assert(!N.ready(s, 1) && !N.claim(g, 1, 0));
  c.goods[0] = 4;
  s.stock[4] = 999999955;
  assert(N.ready(s, 1) && !N.claim(g, 1, 0));
  assert.equal(c.goods[0], 4);
  s.stock[4] = 999999954;
  assert(N.claim(g, 1, 0));
  assert.equal(c.goods[0], 0);
  accept(g, 4, 1);
  c.seals = 999999999;
  assert(!N.claim(g, 4, 1));
  c.seals--;
  assert(g.enter(1));
  assert(!N.claim(g, 4, 1));
  assert(!N.accept(g, 0, 0));
  assert(!N.appoint(g, 1));
  g.home();
  s.stock[4] = 1;
  const loot = s.company.loot[2];
  assert(N.claim(g, 4, 1));
  assert.equal(s.company.loot[2], loot - 5);
  assert.equal(c.seals, 999999999);
});
test("bulk offline journeys keep the correct destination and do not overfill or auto-turn-in chapters", () => {
  const g = hero(),
    s = g.s,
    b = s.neighbors;
  for (const id of [2, 3, 5]) accept(g, id, 0);
  assert.equal(sail(g, 2, 5), 5);
  assert.deepEqual(b.progress, [0, 0, 0, 0, 0, 0]);
  assert.equal(sail(g, 0, 3), 3);
  assert.equal(sail(g, 1, 7), 7);
  assert.equal(sail(g, 3, 2), 2);
  assert.deepEqual(b.progress, [0, 0, 3, 6, 0, 2]);
  assert(N.ready(s, 3) && N.claim(g, 3, 0));
  assert.equal(sail(g, 3, 40), 40);
  assert.equal(sail(g, 0, 16), 16);
  assert.deepEqual(b.progress, [0, 0, 5, 0, 0, 7]);
  assert.deepEqual(reload(s), s);
});
test("working ovens count actual deliveries. Forecast, storage space and staff assignments agree with settlement", () => {
  const g = hero(),
    s = g.s,
    c = s.civic;
  accept(g, 1, 1);
  const normal = C.forecast(s, 2);
  assert(N.appoint(g, 1));
  const before = structuredClone(s),
    prediction = C.forecast(s, 2);
  const baked = prediction.next.civic.last.harvest[1];
  assert.equal(baked, normal.next.civic.last.harvest[1] + 1);
  assert.deepEqual(before, s);
  sail(g, 2, C.pace - c.tick);
  assert.deepEqual(prediction.next.civic, c);
  assert.deepEqual(prediction.next.neighbors, s.neighbors);
  assert.equal(s.neighbors.progress[1], Math.min(6, baked));
  assert(N.claim(g, 1, 1));
  accept(g, 1, 2);
  c.goods[1] = C.inspect(s).team.capacity - 3;
  assert.equal(C.forecast(s, 2).next.civic.last.harvest[1], 3);
  c.goods[1]++;
  assert.equal(C.forecast(s, 2).next.civic.last.harvest[1], 0);
  sail(g, 2, C.pace - c.tick);
  assert.equal(s.neighbors.progress[1], Math.min(5, c.last.happy));
  assert(c.last.happy > 0);
  accept(g, 4, 2);
  const tax = C.forecast(s, 1).next.civic.last.tax;
  assert(N.appoint(g, 4));
  assert(C.forecast(s, 1).next.civic.last.tax > tax);
  for (let i = 0; i < 2; i++) {
    const o = C.order(s, i);
    assert(!C.fulfill(g, i, o.id + 1));
    assert(C.fulfill(g, i, o.id));
    assert.equal(s.neighbors.progress[4], i + 1);
  }
  assert(N.ready(s, 4));
});
test("exactly one watch can modify real squad speed, injury recovery, valor or break force", () => {
  const g = hero(),
    s = g.s;
  const { regen, force } = g.attributes.m;
  const speed = Q.measure(s, 1).speed;
  s.neighbors.rank.fill(3);
  assert(N.appoint(g, 5));
  assert.equal(Q.measure(s, 1).speed - speed, 15);
  assert(N.appoint(g, 0));
  assert.equal(Q.measure(s, 1).speed - speed, 0);
  assert.equal(g.attributes.m.force - force, 18);
  assert(N.appoint(g, 2));
  assert.equal(g.attributes.m.force - force, 0);
  assert.equal(g.attributes.m.regen - regen, 3);
  assert(N.appoint(g, 3));
  assert(!N.appoint(g, 3));
  assert(g.enter(0));
  assert.equal(g.art.valor, D.cost + 24);
  assert.equal(g.attributes.m.regen - regen, 0);
  assert(!N.appoint(g, -1));
  g.home();
  assert(N.appoint(g, -1));
  assert.equal(g.art.valor, D.cost);
  assert.deepEqual(reload(s), s);
});
test("real strikes, staggers, perfect blocks and three beast deaths count, with practice excluded", () => {
  const g = hero(),
    s = g.s,
    b = s.neighbors;
  accept(g, 0, 0);
  accept(g, 3, 1);
  const respond = () => {
    const e = g.enemies[0];
    e.x = g.h.x;
    e.z = g.h.z - 1;
    g.h.angle = Math.PI;
    assert(D.guard(g));
    g.hurt(40, e, "claw");
    assert.equal(g.art.parried, 1);
  };
  assert(D.practice(g, 0, 4));
  respond();
  g.hit(g.enemies[0], 100000);
  g.home();
  assert.deepEqual(b.progress, [0, 0, 0, 0, 0, 0]);
  for (let j = 0; j < 2; j++) {
    assert(g.enter(0));
    respond();
    for (const e of g.enemies) g.hit(e, 99999);
    assert(!N.claim(g, 0, 0));
    g.home();
  }
  assert(N.claim(g, 0, 0) && N.claim(g, 3, 1));
  accept(g, 0, 1);
  assert(D.practice(g, 0, 0));
  g.hit(g.enemies[0], 1, "art", g.h, 55);
  assert(g.breaks);
  g.home();
  assert.equal(b.progress[0], 0);
  assert(g.enter(2));
  for (const e of g.enemies.slice(0, 3)) {
    g.hit(e, 1, "art", g.h, 55);
    g.hit(e, 1, "art", g.h, 55);
  }
  assert.equal(g.breaks, 3);
  g.home();
  assert(N.claim(g, 0, 1));
  for (const [zone, i, stage] of [
    [0, 0, 2],
    [1, 3, 2],
    [2, 5, 1],
  ]) {
    accept(g, i, stage);
    assert(D.practice(g, zone, 4));
    g.hit(g.enemies[0], 99999);
    g.home();
    assert(!N.ready(s, i));
    assert(g.enter(zone, 2));
    const beast = g.enemies.find((e) => e.creature);
    assert.equal(beast.creature, zone + 1);
    g.hit(beast, 99999);
    g.home();
    assert(N.claim(g, i, stage));
  }
  assert.deepEqual(reload(s), s);
});
test("a rescue requires a victorious return. A different boss or losing to the clock never count", () => {
  const g = hero(),
    s = g.s;
  accept(g, 2, 2);
  accept(g, 5, 2);
  for (const [rescued, won] of [
    [false, true],
    [true, false],
    [true, true],
  ]) {
    assert(g.explore(0));
    g.trail.rescued = rescued;
    g.finish(won);
    g.home();
    assert.equal(N.ready(s, 2), rescued && won);
  }
  assert(N.claim(g, 2, 2));
  for (const [zone, win] of [
    [3, true],
    [4, false],
    [4, true],
  ]) {
    assert(g.enter(zone));
    g.finish(win);
    g.home();
    assert.equal(N.ready(s, 5), zone === 4 && win);
  }
  assert(N.claim(g, 5, 2));
  assert.deepEqual(reload(s), s);
});
