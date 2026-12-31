"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../../js/frost/reach"),
  B = require("../../js/frost/skiff"),
  S = require("../../js/frost/shoals");
function game(id = 0, sun = 0, s = { shoals: S.initial() }, angle = 0) {
  const p = S.sites[id];
  const g = { h: { x: p.x, z: p.z, angle }, s, range: { sun, skiff: B.create({ water: p, angle }) } };
  assert.ok(g.range.skiff, p.name);
  // Fishing must not spend an encounter or an item-creation roll.
  g.rng = g.random = () => assert.fail("consumed combat random");
  return g;
}
function cast(g) {
  assert.equal(S.press(g), true);
  const a = g.range.angling;
  assert.ok(a);
  return a;
}
function land(g, style = "hold", dt = 0.025) {
  const a = cast(g);
  let time = 0,
    brakes = 0;
  while (time < 16) {
    if (style === "play" && a.phase === "fight" && a.held === a.rush) (a.rush ? S.release : S.press)(g);
    const prize = S.step(g, dt);
    time += dt;
    assert(a.tension >= 0 && a.tension <= 1 && a.progress >= 0 && a.progress <= 1);
    if (a.brake) brakes++;
    if (prize) {
      assert.equal(a.result, prize);
      assert.equal(a.phase, "show");
      assert.equal(a.cm, prize.cm);
      assert.equal(S.valid(g.s), true);
      assert.equal(S.step(g, 3), null);
      assert.equal(g.range.angling, null);
      return { prize, time, brakes };
    }
  }
  assert.fail("no landed fish");
}
test("port access and a complete selection of fish, including two star runs at all hours", () => {
  const waters = S.sites;
  assert.equal(waters.length, 16);
  assert.equal(new Set(waters.map((p) => p.name)).size, waters.length);
  const port = B.port(R.spawn);
  assert(port?.water);
  assert.ok(R.gap(port.water, waters[0]) <= 7.5);
  for (const sun of [0, 0.124, 0.125, 0.248, 0.381, 0.5, 0.628, 0.75, 0.93, 1]) {
    const g = game(0, sun);
    const fish = waters.map((p) => S.fishAt(g, p));
    assert.equal(new Set(fish).size, S.species.length);
    const bright = waters.filter((p) => S.species[S.fishAt(g, p.id)].rare);
    assert.equal(bright.length, 2);
    assert.equal(bright.filter((p) => R.water(p.x, p.z) > -4.62).length, 1);
  }
  for (const p of waters) {
    assert.equal(B.cover(p.x, p.z), 0);
    assert(B.wet(p.x, p.z), p.name);
    assert.equal(S.near(game(p.id)), p);
    assert.ok(B.path(port.water, p).length, p.name);
  }
});
test("the hull turns through a clear channel and casts beyond its bow from every school", () => {
  for (const p of S.sites) {
    for (let j = 0; j < 12; j++) {
      const angle = (j * Math.PI) / 6;
      const g = game(p.id, 0.35, undefined, angle);
      const b = g.range.skiff;
      b.goal = { x: 0, z: 0 };
      b.path = [b.goal];
      b.speed = b.pace = 1.8;
      const a = cast(g);
      assert.ok(R.gap(a, g.h) >= 4.14);
      assert.equal(b.goal, null);
      assert.equal(b.speed, 0);
      assert.equal(b.pace, 0);
      assert.equal(b.path.length, 0);
      for (let i = 1; i <= 32; i++) {
        const x = g.h.x + ((a.x - g.h.x) * i) / 32,
          z = g.h.z + ((a.z - g.h.z) * i) / 32;
        assert(R.water(x, z) < -0.614);
        assert(!R.bridge(x, z, -0.53));
      }
      S.step(g, a.spin + 0.035);
      assert.equal(a.phase, "cast");
      assert.equal(b.turn, 0);
      assert.equal(g.h.angle, b.angle);
      assert.ok(Math.cos(a.angle - b.angle) > 0.99999);
    }
  }
});
test("a patient line can idle at a bite and between taps without losing progress", () => {
  const g = game(1);
  const a = cast(g);
  S.release(g);
  S.step(g, 9);
  assert.equal(a.phase, "bite");
  for (let i = 0; i < 90; i++) assert.equal(S.step(g, 9), null);
  assert.equal(a.phase, "bite");
  assert.equal(a.progress, 0);
  assert.equal(g.s.shoals.count, 0);
  g.range.sun = 0.5;
  assert.notEqual(S.fishAt(g, 1), a.fish);
  assert(S.press(g));
  S.release(g);
  S.step(g, 0.9);
  assert.equal(a.phase, "fight");
  const start = a.progress;
  assert(start > 0 && start < 1);
  S.step(g, 11);
  assert.equal(a.progress, start);
  let prize;
  for (let n = 0; n < 36 && !prize; n++) {
    S.press(g);
    S.release(g);
    prize = S.step(g, 0.65);
  }
  assert.ok(prize?.rare);
  assert.equal(prize.fish, a.fish);
  assert.equal(g.s.shoals.count, 1);
  assert(S.press(g)); // Dismiss the trophy. It must never start another cast.
  assert.equal(g.range.angling, null);
  assert.equal(S.step(g, 1), null);
});
test("steady pressure always lands the fish, easing the line during a surge is faster and pays more", () => {
  for (const p of S.sites) {
    const easy = land(game(p.id));
    const skilled = land(game(p.id), "play");
    assert.ok(easy.brakes > 0);
    assert.equal(skilled.brakes, 0);
    assert.ok(skilled.prize.clean && !easy.prize.clean);
    assert.ok(skilled.prize.cm > easy.prize.cm);
    assert.ok(skilled.time < easy.time && easy.time < 13);
    assert.equal(skilled.prize.gain[4], easy.prize.gain[4] + 3);
    assert.deepEqual(land(game(p.id), "hold", 0.211).prize, easy.prize);
    assert.deepEqual(land(game(p.id), "hold", 1 / 144).prize, easy.prize);
  }
});
test("waters, records, colours and first sturgeon bonuses are credited once", () => {
  const s = { shoals: S.initial() };
  const can = () => [0, 1, 2, 3].map((i) => S.unlocked(s, i));
  assert.deepEqual(can(), [true, false, false, false]);
  const first = land(game(0, 0, s)).prize;
  assert.equal(first.paint, 1);
  assert.deepEqual(can(), [true, true, false, false]);
  const second = land(game(0, 0, s)).prize;
  assert.equal(S.where(s), 1);
  assert.equal(s.shoals.best[first.fish], Math.max(first.cm, second.cm));
  assert.equal(second.gain[4], 5 + Number(second.best) * 2);
  assert.equal(land(game(5, 0, s)).prize.paint, 0);
  assert.equal(land(game(4, 0, s)).prize.paint, 2);
  assert.deepEqual(can(), [true, true, true, false]);
  const star = land(game(1, 0, s)).prize;
  assert.equal(star.paint, 3);
  assert.equal(star.gain[2], 1);
  const again = land(game(1, 0, s)).prize;
  assert.equal(again.gain[2], 0);
  assert.equal(again.paint, 0);
  assert.deepEqual(can(), [true, true, true, true]);
  for (const p of S.sites) land(game(p.id, 0.18, s));
  assert.equal(S.where(s), S.sites.length);
  assert.ok(s.shoals.best.every((n) => n > 0));
  s.shoals.paint = 3;
  assert.ok(S.valid(JSON.parse(JSON.stringify(s))));
});
test("interruption and impossible logbooks cannot unlock a colour or create a second catch", () => {
  const cut = [
    (g) => S.cancel(g),
    (g) => (g.h.z += 0.31),
    (g) => (g.result = "defeat"),
    (g) => (g.range.skiff = null),
    (g) => (g.range.skiff.cover = 0.2),
    (g) => (g.range.anger = true),
  ];
  for (const stop of cut) {
    const g = game();
    cast(g);
    S.step(g, 4);
    stop(g);
    assert.equal(S.step(g, 14), null);
    assert.equal(g.range.angling, null);
    assert.deepEqual(g.s.shoals, S.initial());
  }
  const g = game();
  g.h = { x: 0, z: 0 };
  assert.equal(S.near(g), null);
  assert.equal(S.press(g), false);
  const bad = [
    { paint: 3 },
    { paint: -1 },
    { count: 1.2 },
    { count: 1 },
    { count: 1e10 },
    { waters: -1 },
    { waters: 1 },
    { waters: 65536 },
    { best: [] },
    { best: [0, 0, 0, 0, 0, 0, NaN] },
    { waters: 1, count: 1, best: [65, 0, 0, 0, 0, 0, 0] },
    { waters: 1, count: 1, best: [0, 0, 0, 0, 0, 0, 112] },
    { waters: 3, count: 2, best: [40, 0, 0, 49, 0, 0, 112] },
    { waters: 515, count: 3, best: [40, 0, 0, 49, 0, 0, 112] },
    { waters: 35, count: 3, best: [0, 31, 0, 49, 0, 0, 112] },
    { waters: 3, count: 2, best: [40, 0, 0, 49, 0, 0, 0], paint: 2 },
    { waters: 1, count: 1, best: [41, 0, 0, 0, 0, 0, 0], legacy: true },
  ];
  assert.equal(S.valid({ shoals: null }), false);
  assert.equal(S.valid({ shoals: [] }), false);
  assert.equal(S.valid({ shoals: {} }), false);
  for (const patch of bad) assert.equal(S.valid({ shoals: { ...S.initial(), ...patch } }), false);
});
