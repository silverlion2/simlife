"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal"),
  C = require("../../js/frost/civic");
const restore = (s) => F.load(JSON.stringify(s), s.time);
function scenario(mode = 0, weapon = 0) {
  const s = F.initial(0),
    events = [];
  const g = new F.World(
    s,
    (name, data) => events.push([name, data]),
    () => 0.5,
  );
  s.equip[0].imprint = A.profile(s.equip[0]);
  s.equip[0].imprint.skin = weapon;
  assert.equal(g.art.valor, D.cost);
  assert(D.practice(g, 0, mode));
  assert.equal(g.art.valor, 100);
  g.art.valor = D.cost;
  return { s, g, events, e: g.enemies[0], h: g.h, a: g.art };
}
function wait(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 100); i++) g.step(0.01);
}
const talent = (s, i, id) => {
  s.talents[i] = 5;
  s.discipline.path[i] = id;
};
test("early guard counters, late guard reduces, rear attacks and ground effects go through", () => {
  for (const type of ["front", "late", "rear", "ground", "expired"]) {
    const { g, h, e, a } = scenario();
    const hp = h.hp,
      before = e.hp;
    assert(D.guard(g));
    assert(!D.guard(g));
    if (type === "expired") wait(g, 0.47);
    if (type === "late") wait(g, 0.24);
    if (type === "rear") e.z = h.z + 1;
    g.hurt(30, e, type === "ground" ? "spell" : "claw");
    assert.equal(a.parried, type === "front" ? 1 : 0);
    if (type === "front") {
      assert.equal(h.hp, hp);
      assert(e.hp < before && e.stun > 0);
      assert.equal(a.valor, D.cost + 28);
      assert.equal(g.riposte, 1.8);
    } else if (type === "late") {
      assert.equal(hp - h.hp, 10);
      assert.equal(e.hp, before);
    } else assert.equal(hp - h.hp, 30);
  }
});
test("a committed magic bolt can be returned to its original caster", () => {
  const { g, e, h } = scenario();
  g.fire(e, 0, 8);
  g.shots[0].z = h.z - 0.72;
  const hp = h.hp,
    max = e.hp;
  assert(D.guard(g));
  wait(g, 0.01);
  assert.equal(hp, h.hp);
  assert(e.hp < max);
  assert.equal(g.shots.length, 0);
  assert.equal(g.art.parried, 1);
  assert.equal(g.tally.blocked, 1);
});
test("weapon shapes match their charge, do not hit outside and pay once even on automatic release", () => {
  for (let w = 0; w < 3; w++) {
    const { g, e, a, h } = scenario(1, w);
    assert(D.wind(g));
    assert(!D.wind(g));
    assert(!D.guard(g));
    const before = D.shape(g);
    assert.equal(before.charge, 0);
    assert.equal(before.id, w);
    wait(g, 0.29);
    const p = D.shape(g);
    assert(p.charge > 0 && p.charge < 1);
    assert(D.covers(p, e));
    assert(!D.covers(p, { x: 10, z: 0 }));
    assert.equal(D.covers(p, { x: h.x, z: h.z + 1 }), w === 1 || (w === 2 && p.r >= 3.26));
    const [_, second, third] = g.enemies;
    second.x = 0;
    second.z = -5.5;
    third.x = 0;
    third.z = 5.88;
    wait(g, 1.1);
    assert.equal(a.valor, 0);
    assert.equal(a.strikes, 1);
    assert(!D.release(g) && !D.wind(g));
    assert.equal(a.held, false);
    assert(e.hp < e.max);
    assert.equal(second.hp < second.max, w === 0);
    assert.equal(third.hp < third.max, w === 1);
    if (w === 1) assert.equal(g.tally.hits, 4);
    if (w === 2) assert(g.breaks > 0);
  }
});
test("canceling a wind-up, a dodge and returning to the port leave no latent charge", () => {
  const { g, a, h } = scenario();
  assert(D.wind(g));
  wait(g, 0.3);
  D.cancel(g);
  assert(!D.release(g));
  assert.equal(a.valor, D.cost);
  assert(D.wind(g));
  g.use(4);
  assert(h.dash > 0);
  assert(!a.held);
  wait(g, 0.45);
  assert(D.wind(g));
  g.home();
  assert(!D.release(g));
  assert(!D.wind(g));
  assert(!D.guard(g));
  assert.equal(g.art.strikes, 0);
});
test("each blade branch changes an actual attack", () => {
  const { g, s, h, e } = scenario(1);
  talent(s, 0, 1);
  g.combo = 1;
  h.combo = 1;
  g.use(0);
  assert(e.scorch);
  const other = g.enemies[1];
  other.x = 0;
  other.z = h.z + 1.8;
  h.cd[0] = 0;
  const before = other.hp;
  g.lock = e;
  g.use(0);
  assert.equal(other.hp, before);
  talent(s, 0, 2);
  h.cd[0] = 0;
  g.use(0);
  assert(other.hp < before);
  talent(s, 0, 3);
  h.hp = 45;
  e.hp = e.max * 0.25;
  h.cd[0] = 0;
  g.use(0);
  assert(h.hp > 45);
});
test("ice ward expires, suction moves enemies and a second frost pulse follows the caster", () => {
  const { g, h, e, s, a } = scenario();
  talent(s, 1, 1);
  g.use(1);
  assert(a.barrier > 0);
  let hp = h.hp;
  g.hurt(2);
  assert.equal(h.hp, hp);
  assert.equal(g.tally.absorbed, 2);
  wait(g, 6.02);
  assert.equal(a.barrier, 0);
  talent(s, 1, 3);
  g.use(1);
  const before = e.hp;
  wait(g, 1.02);
  assert(e.hp < before);
  assert.equal(g.tally.dealt[2], e.max - e.hp);
  const b = scenario(2);
  talent(b.s, 1, 2);
  b.e.z = -2;
  b.g.use(1);
  wait(b.g, 0.23);
  assert(b.e.z > 0.98);
});
test("three meteor paths, including afterburn keyed to fire, are deterministic and cancel on home", () => {
  for (let id = 1; id <= 3; id++) {
    const { g, e, s, a } = scenario();
    talent(s, 2, id);
    g.use(2, { x: e.x - 0.53, z: e.z });
    const first = e.hp;
    assert.equal(a.follow.length, [4, 3, 0][id - 1]);
    assert.equal(g.cooldown(2), id === 3 ? 6.25 : 5);
    wait(g, 2.1);
    assert.equal(a.follow.length, 0);
    if (id === 1) assert(e.hp < first);
    if (id === 3) assert(g.breaks > 0);
    assert.equal(g.tally.dealt[1], e.max - e.hp);
    g.home();
    assert(!g.art.follow.length);
  }
});
test("chain return, discharge and concentrated strike have distinct damage and mana effects", () => {
  for (let id = 1; id <= 3; id++) {
    const { g, h, e, a, s } = scenario(1);
    talent(s, 3, id);
    g.use(3);
    const before = g.tally.dealt[3];
    if (id === 1) {
      assert.equal(h.mp, 87);
      assert.equal(g.tally.hits, 3);
    }
    if (id === 2) {
      assert(e.mark > 0);
      g.use(0);
      assert(a.marks > 0);
      assert(g.tally.dealt[3] > before);
      assert(!e.mark);
    }
    if (id === 3) {
      assert.equal(g.tally.hits, 2);
      wait(g, 0.37);
      assert.equal(g.tally.hits, 3);
      assert(g.tally.dealt[3] > before);
    }
  }
});
test("skill points, mutually exclusive branches, high level mastery and refund survive load", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const old = structuredClone(s);
  delete old.discipline;
  assert.deepEqual(restore(old), s);
  assert(!D.select(g, 0, 1));
  assert(D.advance(g, 0));
  assert(!D.advance(g, 1));
  assert(D.select(g, 0, 1));
  assert(!D.select(g, 0, 2));
  assert(!D.select(g, 4, 1));
  s.points = 28;
  for (let i = 1; i < 26; i++) assert(D.advance(g, 0));
  assert(!D.advance(g, 0));
  assert(D.select(g, 0, 3));
  assert.equal(D.refund(s), 26);
  assert.deepEqual(restore(s), s);
  assert(D.reset(g));
  assert.equal(s.points, 29);
  assert.equal(s.stock[4], 35);
  assert(!D.reset(g));
  assert.equal(s.stock[4], 35);
  for (const alter of [
    (d) => (d.path[0] = 1),
    (d) => (d.master[2] = 1),
    (d) => d.master.push(0),
    (d) => (d.version = null),
    (d) => (d.path = null),
  ]) {
    const b = structuredClone(s);
    alter(b.discipline);
    assert.throws(() => restore(b), /存档/);
  }
});
test("the yard has no drops, win credit or food cost even if its target or knight is defeated", () => {
  const g = new F.World(
      F.initial(0),
      () => {},
      () => 0.5,
    ),
    s = g.s;
  assert(C.found(g));
  assert(C.pack(g, 0));
  const hp = g.attributes.hp;
  const start = JSON.stringify(s);
  assert(!D.practice(g, 0, 3));
  assert(!D.practice(g, 2, 0));
  assert(D.practice(g, 0, 1));
  assert.equal(g.attributes.hp, hp);
  assert(!D.practice(g, 0, 1));
  assert(!D.reset(g));
  for (const e of g.enemies) g.hit(e, 999999);
  g.hurt(1e6);
  g.finish(true);
  wait(g, 0.54);
  assert.equal(g.result, null);
  assert.equal(g.h.hp, hp);
  assert.equal(g.practice.downs, 3);
  assert.equal(g.practice.resets, 1);
  assert.equal(D.score(g).total, 750000);
  assert.equal(JSON.stringify(s), start);
  assert(D.practice(g, 0, 2, true));
  assert.equal(D.score(g).total, 0);
  g.advance(s.time + 21000);
  assert.equal(s.laps, 2);
  assert.equal(s.company.loot[0], 2);
  g.home();
  assert.equal(g.practice, null);
  assert.equal(s.civic.packed, 0);
  assert(g.enter(0));
  assert.equal(s.civic.packed, -1);
});
test("the tooltips sample the real blade penalty and mastery, and boss drills reset in enrage", () => {
  const { g, s } = scenario();
  g.home();
  s.wins[0] = 1;
  s.saga.ship = 1;
  assert(D.practice(g, 0, 3));
  const e = g.enemies[0];
  assert.equal(g.charge, 2);
  assert(e.hp / e.max < F.enrageAt);
  g.hit(e, 1e7);
  assert.equal(e.hp / e.max, 0.4);
  g.home();
  const before = A.estimate(g.attributes, 8).dps;
  s.talents[0] = 8;
  assert(D.select(g, 0, 2));
  const sweep = A.estimate(g.attributes, D.preview(s)).dps;
  assert(sweep < before);
  s.discipline.master[0] = 18;
  assert(A.estimate(g.attributes, D.preview(s)).dps > before);
});
