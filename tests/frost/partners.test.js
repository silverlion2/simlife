"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  T = require("../../js/frost/trail"),
  H = require("../../js/frost/quarry"),
  P = require("../../js/frost/partners");
function bonded(id, auto = true) {
  const s = F.initial(0);
  s.party = 6;
  const g = new F.World(
    s,
    () => {},
    () => 0.7799,
  );
  g.setRoute(id);
  assert(H.sign(g, id, 1));
  assert(g.advance(65000) >= 5);
  assert(H.train(g, id, 0));
  s.quarry.auto = auto;
  g.recall();
  assert.equal(g.pet.id, id);
  assert.deepEqual(s, F.load(JSON.stringify(s), s.time));
  return g;
}
function tick(g, n, dt = 0.01) {
  for (let i = 0; i < n; i++) g.step(dt);
}
test("a beast in the harbor follows the knight, cannot cast, build, wake rooms or take drops", () => {
  const g = bonded(0);
  const baseline = structuredClone(g.s);
  assert(!g.command());
  tick(g, 60);
  g.direction(1, 0);
  for (let i = 0; i < 97; i++) {
    tick(g, 1, 0.025);
    const { x, z } = g.pet;
    assert(Number.isFinite(x) && Number.isFinite(z));
    for (const b of g.s.buildings) {
      const f = F.plots[b.site];
      assert(Math.abs(f.x - x) >= 2.55 || Math.abs(f.z - z) >= 2.15);
    }
  }
  g.direction(0, 0);
  tick(g, 112);
  assert(Math.hypot(g.pet.x - g.h.x, g.pet.z - g.h.z) < 1.77);
  assert.deepEqual(g.s, baseline);
  assert(H.equip(g, -1));
  tick(g, 1);
  assert(!g.pet);
  assert(H.equip(g, 0));
  tick(g, 1);
  assert(g.pet);
  g.s.wins[0] = 1;
  assert(g.explore(0));
  const r = g.trail,
    roomList = structuredClone(r.rooms),
    spot = { ...g.h };
  g.pet.x = 0;
  g.pet.z = -T.span;
  g.drops = [{ x: g.pet.x, z: g.pet.z, gear: g.s.equip[0] }];
  tick(g, 200);
  assert.equal(r.active, -1);
  assert.equal(g.enemies.length, 0);
  assert.deepEqual(r.rooms, roomList);
  assert(Math.hypot(spot.x - g.pet.x, spot.z - g.pet.z) < 1.77);
  assert(T.inside(r, g.pet.x, g.pet.z));
  assert.equal(g.drops.length, 1);
  assert.equal(g.tally.beastCasts, 0);
});
test("four bonds have distinct contacts, schools, control, reach and cooldowns", () => {
  for (let id = 0; id < 4; id++)
    for (const dt of [0.01, 1 / 30]) {
      const g = bonded(id);
      assert(D.practice(g, 0, 1));
      const a = g.art.valor;
      assert(g.command());
      assert(!g.command());
      tick(g, Math.floor(0.17 / dt), dt);
      assert(!g.tally.hits);
      tick(g, Math.ceil(0.41 / dt), dt);
      assert(g.pet.cd > 0);
      assert(!g.command());
      if (!id) {
        assert(g.enemies[0].breach > 0);
        assert.equal(g.breaks, 1);
      }
      if (id === 2) assert(g.enemies.every((e) => e.stun > 0));
      if (id === 3) assert(g.pet.shield > 0 && g.pet.expires > 0);
      tick(g, Math.ceil(1.82 / dt), dt);
      assert.equal(g.tally.beastCasts, 1);
      assert.equal(g.tally.hits, [1, 9, 3, 2][id]);
      assert.equal(g.tally.hits, g.tally.beastHits);
      assert.equal(g.tally.beastDamage, g.tally.dealt[[0, 1, 2, 0][id]]);
      assert.equal(g.art.valor, a);
      assert.equal(g.pet.hunt, null);
      assert.equal(g.pet.field, null);
      assert.equal(g.pet.plumes, null);
      tick(g, Math.ceil(6 / dt), dt);
      assert(!g.pet.cd && !g.pet.shield);
      assert(g.command());
      g.home();
      assert.equal(g.tally.beastDamage, 0);
      assert.equal(g.pet.target, null);
      assert(!g.pet.cd);
    }
});
test("iron tide takes a single landed blow before other wards, never a dodge", () => {
  const g = bonded(3);
  D.practice(g, 0, 1);
  assert(g.command());
  tick(g, 98);
  const ward = g.pet.shield;
  const h = g.h;
  h.ward = 20;
  g.art.barrier = 11;
  h.inv = 0.4;
  g.hurt(9);
  assert.equal(g.pet.shield, ward);
  h.inv = 0;
  g.hurt(ward + 3);
  assert.equal(g.tally.beastGuard, ward);
  assert.equal(g.tally.absorbed, ward + 3);
  assert.equal(g.art.barrier, 8);
  assert.equal(h.ward, 20);
  assert(!g.pet.expires && !g.pet.shield);
  h.inv = 0;
  g.hurt(9);
  assert.equal(g.tally.beastGuard, ward);
  assert.equal(h.ward, 19);
});
test("auto reacts to a knight's contact only, never to towers, passive damage or practice", () => {
  const g = bonded(0);
  D.practice(g, 0, 0);
  g.hit(g.enemies[0], 1, "blade");
  tick(g, 80);
  assert.equal(g.tally.beastCasts, 0);
  g.home();
  assert(g.enter(0));
  const e = g.enemies[0];
  e.max = e.hp = 10000;
  e.stun = 60;
  g.enemies = [e];
  g.sight = e;
  for (const source of [
    "bombGate",
    "arrowGate",
    "scorch",
    "reflect",
    "starFire",
    "sigil",
    "volley",
    "broadside",
    ...P.tags,
  ])
    g.hit(e, 1, source);
  tick(g, 900);
  assert.equal(g.tally.beastCasts, 0);
  g.hit(e, 1, "blade");
  tick(g, 93);
  assert.equal(g.tally.beastCasts, 1);
  tick(g, 815);
  assert.equal(g.tally.beastCasts, 1);
  g.s.quarry.auto = false;
  tick(g, 1);
  g.hit(e, 1, "chain");
  tick(g, 99);
  assert.equal(g.tally.beastCasts, 1);
  assert(g.command());
});
test("preparation retargets a fallen enemy, respects shields and never carries over a wave", () => {
  const g = bonded(1);
  g.enter(0);
  const [a, b] = g.enemies;
  g.sight = a;
  assert(g.command());
  assert.equal(g.pet.target, a);
  a.hp = 0;
  for (const e of g.enemies) if (e !== b) e.shield = true;
  tick(g, 1);
  assert.equal(g.pet.target, b);
  b.shield = true;
  tick(g, 5);
  assert(!g.pet.craft && !g.pet.cd);
  assert(!g.command());
  b.shield = false;
  assert(g.command());
  tick(g, 36);
  assert(g.pet.field);
  g.enemies = [];
  tick(g, 2);
  assert(!g.pet.field);
  assert(g.pet.cd > 0);
  assert.equal(g.tally.beastHits, 0);
  assert.equal(g.wave, 2);
});
test("manual attacks cannot cross closed thresholds, command does not reveal a room", () => {
  const g = bonded(2);
  g.s.wins[0] = 1;
  assert(g.explore(0));
  const t = g.trail;
  t.active = T.nearest(t, g.h.x, g.h.z).id;
  g.enemies = [{ hp: 1, max: 1, x: g.h.x + 8.1, z: g.h.z, kind: 0 }];
  assert(!T.line(t, g.pet, g.enemies[0]));
  assert(!g.command());
  assert.equal(g.tally.beastCasts, 0);
});
test("rank upgrades raise power, lower recovery and leave single-target exposure bounded", () => {
  for (let i = 0; i < 4; i++)
    for (let k = 1; k < 5; k++) {
      const a = P.power(i, k),
        b = P.power(i, k + 1);
      assert(a.force < b.force && a.wait > b.wait && b.wait > 3.75);
      assert(b.shield <= 0.16 && b.stun < 1);
      assert.match(P.describe(i, k), /冷却/);
    }
});

test("full outfits restore the equipped bond and assistance only, never rank or inventory", () => {
  const K = require("../../js/frost/kits"),
    g = bonded(3),
    s = g.s;
  assert(K.save(g, 0, "卫城"));
  s.quarry.auto = false;
  H.equip(g, -1);
  assert(K.save(g, 1, "独行"));
  const a = structuredClone(s.quarry);
  assert.equal(K.preview(g, 0, false).differs, false);
  assert(!K.apply(g, 0, false));
  assert.deepEqual(s.quarry, a);
  assert(K.apply(g, 0, true));
  assert.deepEqual(s.quarry, { ...a, active: 3, auto: true });
  assert.equal(g.pet.id, 3);
  assert(K.apply(g, 1));
  assert(!g.pet);
  assert.deepEqual(s.quarry, a);
  const saved = structuredClone(s);
  delete saved.kits.plans[0].bond;
  assert.deepEqual(F.load(JSON.stringify(saved), saved.time), saved);
  for (const bond of [
    null,
    { auto: false, active: 0 },
    { auto: 0, active: 3 },
    { auto: true, active: 4 },
    { active: -1 },
  ]) {
    const invalid = structuredClone(saved);
    invalid.kits.plans[0].bond = bond;
    assert.throws(() => F.load(JSON.stringify(invalid), s.time));
  }
});

test("a complete wipe during targeting spends neither the cooldown nor an assist on the next wave", () => {
  const g = bonded(0);
  assert(g.enter(0));
  const first = g.enemies[0];
  assert(g.command());
  for (const foe of g.enemies) g.hit(foe, 100000, "chain");
  assert.equal(first.hp <= 0, true);
  tick(g, 90);
  assert.equal(g.wave, 2);
  assert(!g.pet.cd && !g.pet.craft && !g.pet.order);
  assert.equal(g.tally.beastCasts, 0);
  assert(g.command());
});
test("a leaping companion clears the foe and parks near the shoulder after a command", () => {
  const g = bonded(0);
  assert(D.practice(g, 0, 0));
  assert(g.command());
  tick(g, 143);
  const { pet: p, h } = g;
  assert(Math.abs(p.x - h.x) > 1.12);
  assert(F.distance(p, g.enemies[0]) > 1.52);
  assert(F.distance(p, h) < 1.69);
});
