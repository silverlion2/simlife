"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arena");
const X = require("../../js/frost/crossroads");
const R = require("../../js/frost/regalia");

function knight(wins, emit) {
  const s = F.initial(0);
  s.wins = [wins, wins, wins];
  return new F.World(s, emit, () => 0.5);
}
function waves(g) {
  const one = () => g.enemies.map((e) => e.max);
  const groups = [one()];
  for (let i = 1; i < 3; i++) {
    g.enemies = [];
    g.spawn();
    groups.push(one());
  }
  return groups;
}

test("all six original first expeditions retain every keeper, escort, beast and bearer", () => {
  const original = [
    [[91, 62, 91, 91], [91, 62, 91, 91, 62], [750]],
    [[252, 83, 122, 122], [252, 83, 198, 122, 83], [1681]],
    [[174, 119, 174, 174, 119], [174, 119, 174, 174, 119, 174], [1433]],
    [[654, 217, 316, 316, 217], [654, 217, 515, 316, 217, 316], [4128]],
    [[257, 175, 257, 257, 175, 257], [257, 175, 257, 257, 175, 257, 257], [2115]],
    [[1074, 354, 520, 520, 354, 520], [1074, 354, 845, 520, 354, 520, 520], [7001]],
  ];
  const g = knight(1);
  for (let z = 0; z < 3; z++)
    for (const follow of [false, true]) {
      assert(g.enter(z, 1, -1, follow));
      assert.equal(g.arena.risk, 1);
      assert.equal(g.arena.encore, false);
      assert.deepEqual(waves(g), original[2 * z + Number(follow)]);
      g.home();
      assert.equal(g.arena, null);
      assert.equal(g.kindling, null);
      assert(!g.enter(z, 3, -1, follow));
      assert.equal(g.arena, null);
    }
});
test("rank pressure saturates, life always increases and the long route stays tougher", () => {
  for (let z = 0; z < 3; z++) {
    const values = (p) => [...p.hp, p.creature, p.bearer];
    let prior;
    for (const rank of [...Array.from({ length: 100 }, (_, i) => i + 1), 1e4, 1e7, 1e9, 1e9 + 1]) {
      const normal = A.profile(z, rank),
        follow = A.profile(z, rank, true);
      assert.deepEqual([normal.encore, follow.encore], [rank >= 4, rank >= 4]);
      assert.equal(follow.risk, normal.risk);
      assert(normal.risk >= 1 && normal.risk < 4);
      assert.equal(normal.hp[0], normal.creature);
      assert(follow.bearer > follow.creature && follow.creature > follow.hp[0]);
      const n = values(normal),
        f = values(follow);
      for (let i = 0; i < f.length; i++) {
        assert(Number.isSafeInteger(n[i]) && Number.isSafeInteger(f[i]));
        assert(f[i] > n[i]);
        if (prior) assert(n[i] > prior.n[i] && f[i] > prior.f[i]);
      }
      if (prior) assert(normal.risk >= prior.risk);
      prior = { n, f, risk: normal.risk };
    }
  }
});
test("a gear change never alters a published fight, and the boss matches the departure board", () => {
  const g = knight(14);
  const options = { portrait: () => "", resource: () => "" };
  for (const rank of [2, 3, 4, 9, 15])
    for (const follow of [false, true]) {
      g.s.kindling.follow = follow;
      const save = structuredClone(g.s);
      const page = X.page(g, rank, options);
      assert.deepEqual(g.s, save);
      for (let i = 0; i < 3; i++) {
        const predicted = A.profile(i, rank, follow);
        assert(g.enter(i, rank, -1, follow));
        assert.deepEqual(g.arena, predicted);
        const [pack, escort, [life]] = waves(g);
        assert(pack.length && escort.length && life === predicted.hp[2]);
        assert(page.includes("首领生命 " + life + "　"));
        assert.equal(page.includes(R.reprises[i].name), rank >= 4);
        g.home();
      }
      assert(!Object.hasOwn(g.s, "arena"));
      assert.equal(g.arena, null);
    }
  const before = g.attributes.attack;
  assert(g.forge(0));
  assert(g.attributes.attack > before);
  assert(g.enter(1, 4));
  assert.deepEqual(g.arena, A.profile(1, 4));
});

function roots(hz, timing) {
  const g = knight(2);
  const dt = 1 / hz,
    until = (fn) => {
      for (let i = 0; i < hz * 10 && !fn(); i++) g.step(dt);
      assert(fn());
    };
  assert(g.enter(0, 2));
  waves(g);
  const h = g.h,
    e = g.enemies[0];
  h.inv = 10;
  until(() => R.read(e)?.phase === "spent");
  Object.assign(h, { inv: 0, x: e.x, z: e.z + 2 });
  Object.assign(e, { turn: 1, angle: 0, cool: 0, spellDue: true });
  g.ai(e, dt);
  assert.equal(e.turn, 2);
  e.stun = 5;
  assert.equal(g.danger.length, 5);
  const cast = g.danger[0].cast;
  assert(cast && g.danger.every((p) => p.cast === cast && !p.cast.spent));
  assert(F.dangerAt(g.danger[0], h) && F.dangerAt(g.danger[4], h));
  // An unrelated warning must keep its own clock.
  g.area(h, 0.5, 1.67);
  const last = g.danger.at(-1);
  if (timing === "dodge") g.evading = h.inv = 0.74;
  if (timing === "circle") h.x += 1.73;
  if (timing === "clear") h.x += 5.27;
  const contacts = [];
  const hurt = g.hurt.bind(g);
  g.hurt = (n, p, source, owner) => {
    contacts.push(p);
    return hurt(n, p, source, owner);
  };
  const before = h.hp,
    t = g.time;
  until(() => g.time >= t + 1.12);
  assert.deepEqual(g.danger, [last]);
  const hit = timing !== "clear";
  assert.equal(cast.spent, hit);
  assert.equal(contacts.length, +hit);
  if (hit) {
    assert.equal(contacts[0].cast, cast);
    assert.equal(contacts[0].max, timing === "circle" ? 0.95 : 0.54);
  }
  const dodged = timing === "dodge";
  assert.equal(g.parries, +dodged);
  assert.equal(before === h.hp, !hit || dodged);
  until(() => !g.danger.length);
  if (timing === "dodge" || timing === "hit") assert.equal(contacts.at(-1), last);
}
test("one ranked root cast has one contact, including an evasion or a delayed aimed hit", () => {
  for (const hz of [24, 60, 144]) for (const timing of ["hit", "dodge", "circle", "clear"]) roots(hz, timing);
});
