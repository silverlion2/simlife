"use strict";
// Verify the floor interaction at both ends of a carried standard.
// These tests isolate the timers from creature movement, then use
// a normal World for the battle log and save boundary.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, cape, B, M, F, J, P, roundTrip } = require("./hunt-fixture");
const T = require("../../js/frost/tidewall");
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, a + " vs " + b);
function train(s) {
  s.roost.wins[0] = 1;
  s.roost.score[0] = 2530;
  s.roost.stars[0] = 1;
  s.flagstaff.level = 1;
}
function arena(standard = 1, extra = []) {
  const w = world();
  train(w.s);
  const { g, s, events } = w;
  assert(P.choose(s, 1));
  assert(g.enterMoot(0, 1, standard));
  g.moot.learned = extra;
  B.start(g);
  Object.assign(g.h, { x: 0, z: 0, hp: g.attributes.hp - 81, mp: 2 });
  g.enemies.forEach((e, i) => Object.assign(e, { hp: 1e6, max: 1e6, x: 9, z: i - 2 }));
  const f = g.moot.field;
  const log = () => events.filter(([k]) => k === "flagArt").map(([, p]) => p);
  return { ...w, f, m: g.moot, log };
}
function land(w, p = { x: 0, z: 6 }, lasting = 0.24) {
  assert(B.cast(w.g, p));
  const b = w.f.flag;
  B.tick(w.g, b.flight + lasting);
  near(b.age, lasting);
  return b;
}
test("two unlocks, lockout, tied actor, finite floor and a distinct point are all required", () => {
  const { g, s, f, m, log } = arena();
  s.flagstaff.level = 0;
  s.roost.wins[0] = 0;
  assert(!B.trained(s));
  s.flagstaff.level = 1;
  assert(!B.trained(s));
  s.roost.wins[0] = 1;
  s.flagstaff.level = 0;
  assert(!B.trained(s));
  s.flagstaff.level = 1;
  assert(B.trained(s));
  assert(!B.summon(g, "KeyC", 0));
  assert(B.cast(g, { x: 1, z: 3 }));
  const b = f.flag;
  B.tick(g, b.flight + 0.12);
  assert(!B.lift(g));
  B.tick(g, 0.1);
  const seek = B.summon(g, "KeyC", 8);
  assert(B.aim(g, seek, 161, { x: 70, z: 4 }) && !seek.show);
  assert(B.aim(g, seek, 162, { x: 70, z: 4 }) && seek.show && seek.valid);
  near(gap(b, seek.point), 7.7);
  for (const p of [
    b,
    { x: 1.1, z: 3 },
    { x: 1, y: 4 },
    { x: Infinity, z: 6 },
    { x: NaN, z: 9 },
    { x: "0", z: 0 },
  ])
    assert(!B.lift(g, p));
  assert(B.aim(g, seek, 1000, { x: 1.1, z: 3 }));
  assert(!seek.valid);
  assert(!m.relays);
  assert(B.lift(g, null, seek.wing));
  assert(!B.aim(g, seek, 1200, { x: 0, z: 0 }));
  assert(!B.lift(g));
  assert(!B.summon(g, "KeyC", 2700));
  assert(!B.cast(g));
  B.tick(g, 1);
  assert(!b.flying);
  near(b.x, 0);
  near(b.z, 0);
  assert(!B.lift(g, { x: 3, z: 3 }));
  assert(B.cast(g));
  B.tick(g, 6);
  land({ g, f });
  assert(!B.lift(g, null, b));
  assert.equal(m.relays, 1);
  assert.equal(log().filter((p) => p.name === "stake").length, 1);
});
test("transport preserves the old expiry and cadence, and cannot repeat initial aid or landing spells", () => {
  const runs = [];
  for (const hz of [10, 24, 59, 60, 144, 240]) {
    const w = arena(1, [0, 4, 8]),
      { g, m, f, log } = w;
    const b = land(w, { x: -3.8, z: 0 }, 0.51);
    const tick = (t) => {
      const n = Math.max(1, Math.ceil(t * hz));
      for (let i = 0; i < n; i++) B.tick(g, t / n);
    };
    const d = 0.32 + 7.6 * 0.036,
      before = f.lock,
      hp = g.h.hp;
    assert(B.lift(g, { x: 3.8, z: 0 }));
    tick(0.5 * d);
    near(b.x, 0);
    near(b.z, 0);
    assert(b.flying);
    assert(!B.cast(g));
    tick(0.5 * d);
    assert(!b.flying);
    near(T.grounded(b), 0);
    assert.equal(g.h.hp, hp, "no heal at the first second while in transit");
    near(f.lock, before - d);
    near(b.wing.t, d);
    near(b.age, 0.51 + d);
    assert.equal(m.casts, 1);
    assert.equal(m.aid, 1);
    assert.equal(m.relays, 1);
    assert.equal(m.recalls, 0);
    assert.deepEqual(m.effects.map((n, i) => (n > 0 ? [i, n] : null)).filter(Boolean), [
      [0, 1],
      [4, 1],
      [8, 1],
    ]);
    assert.equal(log().find((p) => p.name === "lift").x, -3.8);
    assert.equal(log().find((p) => p.name === "stake").x, 3.8);
    tick(4.799 - b.age);
    assert.equal(f.flag, b);
    assert.equal(f.lift, null);
    tick(0.0011);
    assert.equal(f.flag, null);
    assert.equal(m.recalls, 0);
    runs.push({
      pulses: m.pulses,
      casts: m.casts,
      marks: m.marks,
      life: g.h.hp,
      effects: m.effects,
      names: log().map((p) => p.name),
    });
  }
  for (const row of runs) assert.deepEqual(row, runs[0]);
});
test("recalling atop the knight heals only after landing, without refreshing the throw", () => {
  const w = arena(),
    { g, f, m } = w;
  const b = land(w, { x: 0, z: 7 });
  const life = g.h.hp;
  assert(B.lift(g));
  B.tick(g, b.wing.duration - 0.001);
  assert(!B.cast(g));
  B.tick(g, 0.001);
  assert(B.cast(g));
  assert(g.h.hp > life && m.recalls === 1);
  assert(f.lock > 0 && !B.cast(g));
  assert(f.lift);
  B.tick(g, 0.65);
  assert(!f.lift);
});
test("a late lift stays in play for a nearby point, without charging for an unreachable one", () => {
  const w = arena(),
    { g, f } = w;
  const b = land(w, { x: 7, z: 0 }, 4.29);
  assert(!B.lift(g));
  assert(!b.wing && !f.lift);
  assert(B.lift(g, { x: 6, z: 0 }));
  B.tick(g, 0.42);
  assert(B.cast(g));
  const other = arena();
  land(other, { x: 8.9, z: 0 });
  assert(B.lift(other.g, { x: 50, z: 0 }));
  near(other.f.lift.to.x, 10.46);
});

test("a carried flag cannot split a crest that has already passed its new location, even inside one frame", () => {
  for (const hz of [10, 24, 60, 144])
    for (const early of [false, true]) {
      const { g, s, r, h, m, e } = cape({ rank: 2, standard: 0 });
      train(s);
      e.hp = 0.68 * e.max;
      g.step(0.025);
      const w = r.tide,
        x = T.side(w, h);
      assert(T.dot(w, h) > 1);
      const origin = T.at(w, 2.5, x);
      assert(B.cast(g, origin));
      const b = m.field.flag;
      B.tick(g, b.flight + 0.25);
      assert(B.lift(g, T.at(w, 0, x)));
      const dt = 1 / hz;
      // The front will cross the new pole at the midpoint of this slice.
      const at = (w.span * (T.reach - T.half)) / (2 * T.reach);
      w.time = at - dt * 0.5;
      B.tick(g, b.wing.duration - dt * (early ? 0.28 : 0.72));
      assert(b.flying);
      B.tick(g, dt);
      assert(!b.flying);
      near(T.grounded(b), dt * (early ? 0.72 : 0.28));
      T.advance(g, dt);
      assert.equal(r.splits, Number(early));
      assert.equal(w.cut !== null, early);
      assert(!w.hit);
      for (let i = 0; i < 4 * hz && !w.hit; i++) T.advance(g, dt);
      assert(w.hit);
      assert.equal(r.sheltered, Number(early));
    }
});
test("F9 distinguishes the moved pole from another cast, even alongside the tier two tide counters", () => {
  const { clear } = require("./hunt-fixture");
  for (const standard of [0, 1, 2]) {
    const { g, s, m, r, e, h, picks } = cape({ standard, rank: 2 });
    train(s);
    e.hp = 0.68 * e.max;
    g.step(0.025);
    const w = r.tide,
      x = T.side(w, h);
    assert(B.cast(g, T.at(w, 2.91, x)));
    const b = m.field.flag;
    B.tick(g, b.flight + 0.3);
    assert(B.lift(g, T.at(w, 0.71, x)));
    for (let i = 0; i < 200 && !w.hit; i++) g.step(0.025);
    assert.equal(r.sheltered, 1);
    assert(!g.result);
    assert(B.cast(g));
    clear(g);
    const report = s.fights[0];
    const a = J.readHunt(report.hunt);
    assert.deepEqual(
      a.picks.map((row) => row.id),
      picks
    );
    assert.equal(a.standard, standard);
    for (const key of ["casts", "relays", "recalls", "waves", "splits", "sheltered"])
      assert.equal(a[key], 1, key);
    roundTrip(s);
    for (const bad of [0, 2, -1, 1.5, "1"]) {
      const forgery = structuredClone(s);
      const h = forgery.fights[0].hunt;
      h[h.length - 1] = bad;
      assert.throws(() => F.load(JSON.stringify(forgery), s.time), /存档格式不符/);
    }
  }
});
