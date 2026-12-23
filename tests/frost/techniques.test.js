"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  T = require("../../js/frost/techniques"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  K = require("../../js/frost/kits"),
  M = require("../../js/frost/melee");
const { pole, pair } = T;
function yard(id = 5, d = 2, branch = 0) {
  const s = F.initial(1000),
    events = [];
  const g = new F.World(
    s,
    (n, p) => events.push([n, p]),
    () => 0.5,
  );
  assert(A.refit(g, 0, id, 2));
  if (branch) {
    s.talents[0] = 5;
    s.discipline.path[0] = branch;
  }
  assert(D.practice(g, 0, 0));
  const a = g.art,
    h = g.h,
    e = g.enemies[0];
  Object.assign(e, { x: 0, z: d, hp: 1000000, max: 1000000 });
  Object.assign(h, { x: 0, z: 0, mp: 30, angle: 0 });
  const hits = () => events.filter(([k]) => k === "hit").map(([, p]) => p);
  return { g, s, e, h, a, events, hits };
}
function combo(g) {
  g.h.combo = 1;
  g.combo = 0.8;
  g.use(0);
  assert(g.art.cut);
}
function wind(g, q = 1) {
  assert(D.wind(g));
  g.art.elapsed = D.forms[D.weapon(g.s)].wind * q;
  const p = D.shape(g);
  assert(D.release(g));
  assert(g.art.assault);
  return p;
}
function tick(g, n, dt = 0.01) {
  for (let i = 0; i < n; i++) g.step(dt);
}
test("main weapon silhouettes and per-kit finishes survive both switching and reloading", () => {
  const { g, s } = yard();
  g.home();
  assert(K.save(g, 0, "长街"));
  assert(A.refit(g, 0, pair, 7));
  assert(K.save(g, 1, "影羽"));
  assert(!A.refit(g, 9, pair, 7));
  const reloaded = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(reloaded, s);
  const copy = new F.World(reloaded);
  for (const [idx, id, dye] of [
    [0, pole, 2],
    [1, pair, 7],
  ]) {
    assert(K.apply(copy, idx));
    assert.equal(D.weapon(copy.s), id);
    assert.equal(copy.s.equip[0].imprint.dye, dye);
    assert.equal(copy.attributes.weapon, A.weapons[id]);
    assert.equal(D.skill(copy.s, 0, F.skills[0]).name, idx ? "相错" : "点锋");
  }
});
test("a halberd reaches farther than paired blades and only tip hits earn extra damage and stagger", () => {
  const checks = [];
  for (const z of [1.25, 2.8, 2.81, 4.12]) {
    const { g, e, events, hits } = yard(pole, z);
    g.use(0);
    assert(g.art.cut);
    M.step(g, 0.083);
    assert(!hits().length);
    M.step(g, 0.21);
    assert.equal(hits().length, 1);
    assert.equal(events.filter(([k]) => k === "halberdTip").length, Number(z >= 2.81));
    checks.push([hits()[0].n, e.strain]);
  }
  assert.deepEqual(checks[0], checks[1]);
  assert.deepEqual(checks[2], checks[3]);
  assert(checks[0][0] * 1.16 < checks[2][0] && checks[2][1] > checks[0][1] * 1.48);
  for (const id of [pole, pair]) {
    const { g, e } = yard(id, T.lock(id) + 0.03);
    g.use(0);
    assert.equal(g.lock, e);
    assert(!g.art.cut);
  }
});
test("a straight jab misses a sidestep, a sweeping second stroke catches it, the ring branch covers the rear", () => {
  for (const [follow, wide, expected] of [
    [false, false, 0],
    [true, false, 1],
    [false, true, 1],
  ]) {
    const { g, h, e, hits } = yard(pole, 3, wide ? 2 : 0);
    if (follow) {
      g.combo = 0.42;
      h.combo = 0;
    }
    g.use(0);
    e.x = wide ? 0 : 2.3;
    e.z = wide ? -3 : 2.7;
    M.step(g, 0.37);
    assert.equal(hits().length, expected);
  }
});
test("the two crossing edges share mana, elemental finish and valor, and cancel independently", () => {
  for (const stop of [false, true]) {
    const { g, h, a, e, hits, events } = yard(pair, 1.67, 1);
    a.valor = 0;
    combo(g);
    M.step(g, 0.13);
    assert.equal(hits().length, 1);
    assert(e.scorch);
    const mp = h.mp;
    if (stop) g.use(4);
    M.step(g, 0.155);
    assert.equal(hits().length, stop ? 1 : 2);
    assert.equal(events.filter(([n]) => n === "ignite").length, 1);
    assert.equal(h.mp, mp);
    assert.equal(a.valor, 13);
    if (!stop) assert(hits()[1].n > hits()[0].n);
  }
});
test("a pole charge respects floor, keeps its committed angle and hits each crossed unit once", () => {
  const { g, h, e, hits } = yard(pole, 2.65);
  h.z = 6;
  e.z = 8.6;
  const p = wind(g);
  assert(p.travel <= 4.7 && p.travel > 4.56);
  assert(p.length >= p.travel);
  assert.equal(hits().length, 0);
  g.move = { x: 1, z: 0 };
  tick(g, 48);
  assert(h.z < 10.7 && h.z > 10.56 && h.x === 0);
  assert.equal(hits().length, 1);
  assert.equal(h.angle, 0);
  assert.equal(g.art.valor, 65);
});
test("a locked corridor interrupts the charge, and a shielded body still blocks travel", () => {
  const { g, e, hits } = yard(pole, 4.19);
  const floor = g.combatFloor.bind(g);
  g.combatFloor = (x, z) => floor(x, z) && !(z > 1 && z < 1.34);
  const p = wind(g);
  assert(p.length <= 1 && p.travel <= 1);
  tick(g, 67);
  assert.equal(hits().length, 0);
  const b = yard(pole, 5.1);
  b.e.kind = 2;
  b.e.shield = true;
  const q = wind(b.g);
  assert(Math.abs(q.travel - 2.59) < 0.01);
  tick(b.g, 67);
  assert.equal(b.hits().length, 0);
  assert(Math.abs(b.e.z - b.h.z - 2.51) < 0.01);
});
test("flurries have discrete left and right passages, one last reverse arc, one payment and a dodge exit", () => {
  for (const [charge, count] of [
    [0, 3],
    [0.5, 4],
    [1, 5],
  ]) {
    const { g, hits, a, e } = yard(pair, 1.72);
    const behind = { ...e, z: -1.43 };
    g.enemies.push(behind);
    g.sight = e; // Lock the farther opponent. Auto-target prefers the one behind.
    const p = wind(g, charge);
    assert.equal(p.count, count);
    assert(!D.release(g));
    T.step(g, 0.125);
    assert.equal(hits().length, 1);
    T.step(g, 1);
    assert.equal(hits().filter((x) => x.unit === behind).length, 1);
    assert.equal(hits().filter((x) => x.unit === e).length, count);
    assert(!a.assault);
    assert.equal(a.strikes, 1);
    assert.equal(a.valor, 65);
  }
  for (const guard of [false, true]) {
    const { g, hits } = yard(pair);
    wind(g);
    T.step(g, 0.116);
    if (guard) assert(D.guard(g));
    else g.use(4);
    tick(g, 100);
    assert.equal(hits().length, 1);
    assert(!g.art.assault);
  }
});

test("the full length of the nine and a half metre lane is active independent of frame partition", () => {
  const lists = [];
  for (const dt of [0.02, 0.09, 0.82]) {
    const { g, e, h, hits } = yard(pole, 1.83);
    g.enemies = [9.51, 9.5, 5.61, 7.85, 1.83, 3.32].map((z) => ({ ...e, z }));
    const p = wind(g);
    assert.equal(p.length, 9.5);
    assert.equal(g.art.assault.length, 9.5);
    while (g.art.assault) T.step(g, dt);
    assert.equal(h.z, p.travel);
    const targets = hits().map((p) => p.unit.z);
    lists.push(targets);
    assert.deepEqual(targets, [1.83, 3.32, 5.61, 7.85, 9.5]);
  }
  assert.deepEqual(lists[0], lists[2]);
});

test("left and right passes move a live guard sideways before the final outward blow", () => {
  for (const strain of [0, 95])
    for (const z of [1.75, 2.35, 2.55, 2.85, 3.12, 3.37]) {
      const { g, hits } = yard(pair);
      g.home();
      assert(g.enter(0));
      g.intro = 0;
      g.art.valor = 100;
      g.enemies.splice(1);
      const e = g.enemies[0];
      Object.assign(g.h, { angle: 0, x: 0, z: 0 });
      Object.assign(e, { x: 0, z, max: 10000, hp: 10000, cool: 8, stun: 0.944, strain });
      wind(g);
      tick(g, 92);
      const contacts = hits().map((p) => p.contact);
      assert.deepEqual(
        contacts.map((c) => c.yaw),
        [1, -1, 1, -1, 1],
      );
      assert(contacts[4].heavy);
      assert(e.z > z + 0.15);
    }
});
test("all seven starter weapon classes can clear the forest with the same upgrades and inputs", () => {
  for (let i = 0; i < A.weapons.length; i++) {
    const g = new F.World(
      F.initial(0),
      () => {},
      () => 0.49,
    );
    g.forge(0);
    g.claim();
    g.learn(0);
    g.learn(0);
    assert(A.refit(g, 0, i, 1));
    assert(g.enter(0));
    for (let k = 1; k <= 2400 && !g.result; k++) {
      const h = g.h;
      if (h.hp < g.attributes.hp * 0.5 && h.pots) g.use(5);
      if (g.nearest(h, 4)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
      g.step(0.025);
      g.advance(k * 25);
    }
    assert.equal(g.result, "victory", A.weapons[i].name);
    assert(g.s.laps > 0);
    assert(g.tally.hits > 0 && g.s.bag.length > 0);
  }
});

test("a short pole finisher pushes a mobile foe into tip range without adding damage or strain", () => {
  const P = require("../../js/frost/physics");
  function run(d, branch = 0, frames = 1, kind = 0) {
    const { g, e, events } = yard(pole, d, branch);
    e.kind = kind;
    combo(g);
    M.step(g, 0.319);
    const hit = events.find(([key]) => key === "contact")[1];
    assert.equal(hit.pommel, hit.point.pommel);
    // Leave the fixed dummy lane to integrate the normal travel path.
    g.practice = null;
    for (let i = 0; i < frames; i++) P.advance(g, 0.32 / frames);
    return { g, e, hit, drift: e.z - d };
  }
  const close = run(2.15),
    medium = run(2.4);
  assert.equal(close.hit.pommel, true);
  assert.equal(medium.hit.pommel, false);
  assert.equal(close.hit.n, medium.hit.n);
  assert.equal(close.e.strain, medium.e.strain);
  assert.equal(run(2.399).hit.pommel, true);
  assert.equal(run(2.15, 2).hit.pommel, false);
  assert(close.drift > 2 * medium.drift);
  assert(T.edge(close.g, close.e) >= T.tip);
  assert(Math.abs(run(2.15, 0, 32).drift - close.drift) < 0.00001);
  assert.equal(run(2.15, 0, 1, 2).drift, 0);
});

test("halberd short grip and tip force read a turning animal's actual bearing", () => {
  const run = (angle, d) => {
    const { g, e, events } = yard(pole, d);
    Object.assign(e, { creature: 1, angle });
    const edge = T.bearing(e, g.h, T.edge(g, e));
    g.use(0, e);
    assert.equal(g.art.cut.id, pole);
    M.step(g, 0.29);
    const hit = events.find(([key]) => key === "contact")[1];
    assert.equal(hit.pommel, edge < T.pommelRange);
    const flashes = events.filter(([key]) => key === "halberdTip").length;
    assert.equal(flashes, Number(edge >= T.tip));
    return { edge, hit };
  };
  const face = run(Math.PI, 2.832),
    side = run(Math.PI / 2, 2.832),
    rear = run(0, 2.832);
  assert(face.hit.pommel);
  assert(!side.hit.pommel);
  assert(!rear.hit.pommel);
  assert(side.hit.n > face.hit.n);
  assert(rear.edge > face.edge && rear.edge < side.edge);
  assert(run(Math.PI, 3.8).edge > T.tip);
});
