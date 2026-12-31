"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  B = require("../../js/frost/ballistics"),
  K = require("../../js/frost/kits");
const { duel } = require("./homecoming");
function make(id, mode = 1) {
  const s = F.initial(0),
    events = [];
  const g = new F.World(
    s,
    (name, data) => events.push([name, data]),
    () => 0.87,
  );
  assert(A.refit(g, 0, id, 1));
  if (mode >= 0) assert(D.practice(g, 0, mode));
  g.h.mp = 15;
  const a = g.art;
  return { g, s, h: g.h, a, e: g.enemies[0], all: g.enemies, events, log: a.volley };
}
function wait(g, n) {
  for (let i = 0; i < Math.round(n * 100); i++) g.step(0.01);
}
function line(all) {
  for (let j = 0; j < all.length; j++) {
    all[j].x = 0;
    all[j].z = -6.4 + j * 3.12;
    all[j].stun = 1.7;
  }
}
const hits = (events) => events.filter(([n]) => n === "hit").map((x) => x[1]);
test("ranged shapes extend only the primary slot. Named kits retain both modes in existing saves", () => {
  const { g, s } = make(3, -1);
  assert.equal(A.weapons.length, 7);
  assert(!A.refit(g, 0, 7, 1));
  assert(!A.refit(g, 1, 3, 1));
  assert(!A.refit(g, 9, 4, 1));
  assert(K.save(g, 0, "猎弓"));
  assert(A.refit(g, 0, 4, 4));
  assert(K.save(g, 1, "星杖"));
  assert.deepEqual(F.load(JSON.stringify(s), 0), s);
  const bad = structuredClone(s);
  bad.equip[4].imprint = { ...A.profile(s.equip[4]), skin: 3 };
  assert.throws(() => F.load(JSON.stringify(bad), 0));
  const invalid = structuredClone(s);
  invalid.kits.plans[1].looks[1][0] = 3;
  assert.throws(() => F.load(JSON.stringify(invalid), 0));
  assert.equal(K.preview(g, 0, false).equip[0].imprint.skin, 3);
});
test("a normal arrow releases later, follows the committed line, and pays mana only on contact", () => {
  const { g, e, h, log, events } = make(3, 0);
  e.z = -6;
  g.use(0);
  assert(log.draw);
  assert.equal(log.flying.length, 0);
  assert.equal(e.hp, e.max);
  wait(g, 0.1);
  assert.equal(log.flying.length, 1);
  assert.equal(e.hp, e.max);
  const mp = h.mp;
  e.x = 2;
  wait(g, 0.58);
  assert.equal(e.hp, e.max);
  assert(!log.flying.length);
  assert(h.mp < mp + 6);
  g.use(0);
  wait(g, 0.5);
  assert(e.hp < e.max);
  assert.equal(hits(events).length, 1);
  assert.equal(hits(events)[0].contact.source, "arrow");
  assert.equal(g.tally.dealt[0], e.max - e.hp);
  assert(h.mp > mp + 6);
  assert.equal(g.art.valor, 100);
});
test("the third arrow penetrates in physical order independently of array order, even across a cooldown", () => {
  const { g, h, events, all } = make(3);
  line(all);
  g.combo = 1;
  h.combo = 1;
  g.use(0);
  h.combo = 0;
  wait(g, 0.49);
  const spots = hits(events);
  assert.deepEqual(
    spots.map((h) => h.unit),
    [all[2], all[1], all[0]],
  );
  assert(spots.every((h) => h.contact.combo === 2));
  assert(spots[0].n > spots[1].n && spots[1].n > spots[2].n);
});
test("a moving target can dodge an arrow, a guided star follows moderate sideways motion and bursts on the third", () => {
  const { g, h, e, all, s, events } = make(4);
  Object.assign(e, { x: 0, z: -4.992, stun: 2 });
  Object.assign(all[1], { x: 3, z: -5.3, stun: 2 });
  Object.assign(all[2], { x: 5, z: -6, stun: 2 });
  g.combo = 1;
  h.combo = 1;
  s.talents[0] = 1;
  s.discipline.path[0] = 1;
  g.use(0);
  wait(g, 0.176);
  e.x = 1.52;
  wait(g, 0.512);
  assert(e.hp < e.max && e.scorch);
  assert(all[1].hp < all[1].max);
  assert.equal(all[2].hp, all[2].max);
  assert.deepEqual(
    hits(events).map((o) => o.contact.source),
    ["spark", "splash"],
  );
  assert(g.tally.dealt[3] > 0 && g.tally.dealt[0] === 0);
});
test("a shot can be interrupted while drawing, but a released shot survives guard or dodge", () => {
  for (const id of [3, 4]) {
    for (const guard of [true, false]) {
      const { g, log, e } = make(id, 0);
      e.z = -5;
      g.use(0);
      if (guard) assert(D.guard(g));
      else g.use(4);
      assert(!log.draw);
      assert.equal(g.combo, 0);
      assert(g.h.cd[0] > 0);
      wait(g, 0.98);
      assert.equal(e.hp, e.max);
      g.use(0);
      wait(g, 0.152);
      assert.equal(log.flying.length, 1);
      if (guard) g.use(4);
      else assert(D.guard(g));
      assert(g.combo > 0);
      assert.equal(log.flying[0].combo, 0);
      wait(g, 0.523);
      assert(e.hp < e.max);
      g.use(0);
      assert.equal(log.draw.combo, 1);
    }
  }
});
test("cancelling two draws never promotes the first real shot to a finisher", () => {
  for (const id of [3, 4]) {
    const { g, log, events } = make(id, 0);
    for (const guard of [true, false]) {
      g.use(0);
      wait(g, 0.03);
      assert(log.draw);
      if (guard) assert(D.guard(g));
      else g.use(4);
      wait(g, 0.65);
    }
    g.use(0);
    wait(g, 0.65);
    assert.deepEqual(events.filter(([n]) => n === "loose").map(([, o]) => o.combo), [0]);
    g.use(0);
    assert.equal(log.draw.combo, 1);
    assert(D.wind(g));
    assert.equal(g.combo, 0);
    assert(!log.draw);
  }
});
test("a manual aim and ranged lock never pull the shooter into melee", () => {
  for (const id of [3, 4]) {
    const { g, e, h, s } = make(id, 0);
    g.use(0, { x: 10, z: 1 });
    wait(g, 0.71);
    assert.equal(e.hp, e.max);
    g.click(e);
    const z = h.z;
    wait(g, 0.44);
    assert(Math.abs(h.z - z) < 1e-7);
    assert(e.hp < e.max);
    assert.equal(g.tally.hits, 1);
    assert.equal(s.kills, 0);
  }
});
test("scatter and charged volleys share target exclusions, spend once and use the same finite fan as the preview", () => {
  for (const id of [3, 4]) {
    const { g, s, e, log } = make(id, 0);
    s.talents[0] = 3;
    s.discipline.path[0] = 2;
    e.z = 1.352;
    g.use(0);
    B.step(g, 0.168);
    assert.equal(g.tally.hits, 1);
    assert.equal(log.flying.length, 2);
    B.step(g, 1.2);
    assert.equal(g.tally.hits, 1);
  }
  const { g, a, log, e } = make(3, 0);
  e.z = 1.352;
  a.valor = D.cost;
  assert(D.wind(g));
  a.elapsed = 2;
  const p = D.shape(g);
  assert.equal(p.count, 9);
  assert(D.covers(p, e));
  assert(!D.covers(p, { x: 0, z: 4.2 }));
  assert(!D.covers(p, { x: 12, z: 0 }));
  assert(D.release(g));
  assert(!D.release(g));
  assert.equal(a.valor, 0);
  assert.equal(log.flying.length, 9);
  B.step(g, 0.4);
  assert.equal(g.tally.hits, 1);
  B.step(g, 0.35);
  assert.equal(log.flying.length, 0);
});

test("the violet well pulls foot soldiers for four pulses, never pulls anchors or bosses, and collapses once", () => {
  const { g, log, h, all, events } = make(4);
  const at = { x: 0, z: -1.25 };
  const [e, boss, pillar] = all;
  Object.assign(e, { x: 2.981, z: at.z });
  Object.assign(boss, { x: -2, z: at.z, kind: 2 });
  Object.assign(pillar, { x: 1, z: at.z - 2, anchor: true });
  assert(D.wind(g, at));
  g.art.elapsed = 1;
  const q = D.shape(g);
  assert(Math.abs(q.z - at.z) < 1e-5);
  assert(q.r > 4.3 && D.covers(q, e) && !D.covers(q, { x: 4.5, z: at.z }));
  assert(D.release(g));
  assert.equal(log.wells.length, 1);
  assert.equal(g.tally.hits, 0);
  const names = () => events.filter(([n]) => n === "pulseStar").map(([, o]) => o.burst);
  B.step(g, 0.061);
  assert(!g.tally.hits);
  for (let j = 0; j < 4; j++) {
    const before = e.x;
    B.step(g, j ? 0.321 : 0.023);
    assert(e.x < before);
    assert.equal(boss.x, -2);
    assert.equal(pillar.x, 1);
  }
  assert.equal(g.tally.hits, 12);
  assert.deepEqual(names(), [false, false, false, false]);
  assert(h.mp === 15);
  B.step(g, 0.53);
  B.step(g, 2);
  assert.equal(g.tally.hits, 15);
  assert.deepEqual(names(), [false, false, false, false, true]);
  assert.equal(log.wells.length, 0);
  assert.equal(g.tally.dealt[0], 0);
  assert(!D.wind(g));
});
test("missiles, gravity and splash respect chamber walls, and no projectile persists between encounters", () => {
  const T = require("../../js/frost/trail");
  for (const id of [3, 4]) {
    const { g, all, e, log } = make(id);
    const wall = (g.trail = T.make(0, 12));
    wall.active = 4;
    Object.assign(e, { x: 0, z: -6.666 });
    Object.assign(all[1], { x: 4.25, z: -1.76 });
    Object.assign(all[2], { x: -5.17, z: -3.74 });
    assert(!g.combatFloor(e.x, e.z));
    g.use(0, e);
    B.step(g, 1);
    assert.equal(g.tally.hits, 0);
    assert(!log.flying.length);
    assert(D.wind(g, e));
    g.art.elapsed = 1;
    const spot = D.shape(g);
    assert(g.combatFloor(spot.x, spot.z));
    assert(D.release(g));
    B.step(g, 2);
    assert.equal(e.hp, e.max);
    g.art.wait = 0;
    g.use(0, e);
    assert(D.wind(g, e));
    assert(D.release(g));
    assert(log.flying.length || log.wells.length);
    g.home();
    assert(!g.art.volley.wells.length && !g.art.volley.flying.length && !g.art.volley.draw);
  }
  const { g, all, h } = make(4);
  const wall = (g.trail = T.make(0, 12));
  wall.active = 4;
  h.combo = 1;
  g.combo = 1;
  Object.assign(all[0], { x: 0, z: -5.08 });
  Object.assign(all[1], { x: 0.1, z: -6.57 });
  Object.assign(all[2], { x: 0.75, z: -5.36 });
  g.use(0, all[0]);
  B.step(g, 0.75);
  assert.equal(g.tally.hits, 2);
  assert.equal(all[1].hp, all[1].max);
});
test("a new player can finish the forest using either ranged weapon; rewards remain valid", () => {
  for (const id of [3, 4]) {
    const { g } = make(id, -1);
    assert(g.enter(0));
    assert.equal(duel(g, true), "victory");
    assert(g.s.kills > 6);
    assert.equal(g.s.wins[0], 1);
    assert(!g.art.volley.wells.length && !g.art.volley.flying.length);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});

test("ranged damage cards follow the school, enemy resistance, shot paths and training", () => {
  for (const id of [3, 4]) {
    const { g, s } = make(id, -1);
    s.talents[0] = 3;
    s.discipline.path[0] = 2;
    const a = g.attributes;
    assert.equal(D.variant(s, 0)[0], "散射");
    const sk = D.skill(s, 0, F.skills[0]);
    assert.equal(sk.name, id === 3 ? "连矢" : "星火");
    for (let zone = 0; zone < 5; zone++) {
      const preview = A.estimate(a, D.preview(s), zone, 2);
      const hero = { kind: 2, hp: 25, max: 25 };
      const exact =
        a.attack *
        D.strength(s, 0) *
        0.822 *
        A.factor(a, zone, hero, id === 3 ? 0 : 3, id === 3 ? "arrow" : "spark");
      assert.equal(preview.min, Math.round(exact * 0.92));
      assert.equal(preview.max, Math.round(exact * 1.08));
    }
    const old = A.estimate(a, D.preview(s)).dps;
    s.level = 9;
    s.arsenal.points[id === 3 ? 1 : 3] = 16;
    assert(A.estimate(g.assess(s.equip), D.preview(s)).dps > old);
  }
});
