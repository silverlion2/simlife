"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/battleflag");
const M = require("../../js/frost/moot");
const W = require("../../js/frost/wayfire");
const Tour = require("../../js/frost/tour");
const Tide = require("../../js/frost/tidewall");
const point = ({ x, z }) => ({ x, z });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + " vs " + b);
function arena(zone = 0, school = 0, enabled = true) {
  const s = F.initial(0);
  s.wins = [1, 1, 1];
  s.best = 1;
  Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7 });
  s.flagstaff.level = 2;
  s.roost.wins[0] = 1;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "wayfire") events.push(p);
    },
    () => 0.433
  );
  assert(zone === 3 ? g.enterGale(1, school, [0, 1]) : g.enterMoot(zone, 1, school));
  if (enabled) assert(Tour.practice(g, zone));
  return { g, events };
}
function move(g, time, rate = 60) {
  while (time > 1e-9) {
    const dt = Math.min(time, 1 / rate);
    g.step(dt);
    time -= dt;
  }
}

test("ordinary hunts and inactive fields have no interactive light or side effects", () => {
  for (const zone of [0, 3]) {
    const { g, events } = arena(zone, 1, false);
    const f = g.moot.field;
    assert(B.cast(g, g.h));
    move(g, 0.45);
    assert.equal(W.current(g), null);
    assert.equal(W.cue(g), "");
    assert.equal(f.shell, 0);
    assert(Tour.practice(g, zone));
    const t = g.moot.tour;
    const preview = W.current(g);
    near(gap(preview, g.h), 2.52);
    assert.match(W.cue(g), /绿灯/);
    assert.deepEqual(W.current(g), preview);
    assert.equal(t.wisp, null);
    for (const d of [0, -1, NaN, Infinity]) W.tick(g, d, g.h);
    for (const [host, key, value] of [
      [g, "result", "defeat"],
      [g, "zone", -1],
      [g.h, "hp", 0],
      [g.moot, "draft", [0, 1]],
      [g.moot, "field", null],
    ]) {
      const saved = host[key];
      host[key] = value;
      W.tick(g, 0.25, preview);
      assert.equal(W.current(g), null);
      assert.equal(W.cue(g), "");
      host[key] = saved;
    }
    assert.equal(t.wisp, null);
    assert.deepEqual(events, []);
  }
});

test("aiming directly at the first-frame preview catches the spark at impact, once per formation", () => {
  for (const zone of [0, 1, 2, 3])
    for (const school of [0, 1, 2])
      for (const hz of [15, 60, 144]) {
        const { g, events } = arena(zone, school);
        const t = g.moot.tour,
          f = g.moot.field,
          mark = W.current(g);
        const book = structuredClone(g.s.tour);
        assert.match(W.cue(g), /投旗/);
        assert(B.cast(g, mark));
        assert.match(W.cue(g), /落地点亮/);
        const contact = f.flag.flight;
        move(g, contact - 0.001, hz);
        assert.equal(t.wisp.take, null);
        assert.deepEqual(events, []);
        move(g, 0.245, hz);
        const w = t.wisp;
        near(w.take, contact);
        near(w.lit.time, contact);
        assert.deepEqual(
          events,
          ["take", "light"].map((name) => ({ name, ...point(mark), school }))
        );
        assert.match(W.cue(g), [/焰扇/, /冰甲/, /连雷/][school]);
        assert(B.cast(g));
        f.lock = 0;
        assert(B.cast(g, mark));
        move(g, 0.35, hz);
        assert.equal(t.lights, 1);
        assert.equal(events.length, 2);
        assert.deepEqual(g.s.tour, book);
      }
});

test("the painted pickup circle is also the inclusive boundary for landing a flag", () => {
  for (const offset of [-0.006, 0, 0.006]) {
    const { g } = arena(0, 1);
    const p = W.current(g);
    assert(B.cast(g, { x: p.x + W.pickup + offset, z: p.z }));
    assert.equal(W.cue(g).includes("落地点亮"), offset <= 0);
    move(g, 0.44);
    assert.equal(g.moot.tour.lights, Number(offset <= 0));
  }
});

test("running or dashing through a lamp carries fire to the next throw anywhere on the court", () => {
  for (const dash of [true, false])
    for (const hz of [15, 60, 144]) {
      const { g, events } = arena(1, 1);
      const lamp = W.current(g),
        f = g.moot.field;
      g.direction(lamp.x - g.h.x, lamp.z - g.h.z);
      if (dash) g.use(4);
      move(g, dash ? 0.18 : 0.32, hz);
      g.direction(0, 0);
      const w = W.current(g);
      assert(w.take > 0 && w.take < (dash ? 0.1 : 0.3));
      if (dash) near(w.take, (2.52 - W.pickup) / 22);
      assert.match(W.cue(g), /已拾火/);
      assert.equal(events.length, 1);
      assert(B.cast(g, { x: -4, z: -3 }));
      assert(gap(g.h, f.flag) > W.delivery);
      const t = w.age + f.flag.flight;
      assert.match(W.cue(g), /落地点亮/);
      move(g, f.flag.flight - 0.001, hz);
      assert.equal(f.shell, 0);
      assert.equal(w.lit, null);
      move(g, 0.05, hz);
      near(w.lit.time, t);
      assert(f.shell > 0);
      assert.deepEqual(
        events.map((p) => p.name),
        ["take", "light"]
      );
      assert.deepEqual(point(w.lit), point(f.flag));
    }
});

test("falcon relocation catches at the destination only, including while the hero carries fire", () => {
  for (const mode of ["target", "carried", "overflight"]) {
    const { g, events } = arena(2, 1);
    const p = W.current(g),
      f = g.moot.field;
    assert(B.cast(g, { x: p.x - 3, z: p.z }));
    move(g, 0.66);
    if (mode === "carried") {
      g.direction(p.x - g.h.x, p.z - g.h.z);
      g.use(4);
      move(g, 0.19);
      g.direction(0, 0);
    }
    const w = W.current(g);
    assert.match(W.cue(g), /迁旗/);
    assert(B.lift(g, mode === "target" ? p : { x: p.x + 3, z: p.z }));
    const span = f.lift.duration,
      land = w.age + span;
    move(g, span - 0.001, 20);
    assert(f.flag.flying);
    assert.equal(f.shell, 0);
    assert.equal(w.lit, null);
    move(g, 0.04);
    if (mode === "overflight") {
      assert.equal(w.take, null);
      assert.equal(events.length, 0);
    } else {
      near(w.lit.time, land);
      assert.equal(events.length, 2);
      assert.equal(g.moot.tour.lights, 1);
    }
  }
});

test("swept contact preserves the order of the two circles even when both endpoints miss", () => {
  // Split the same straight pass into different simulation slices.
  for (const count of [1, 2, 11, 120])
    for (const reverse of [false, true]) {
      const { g } = arena(0, 1);
      W.tick(g, 0.01);
      const p = W.current(g);
      g.moot.field.flag = { x: p.x + 3.7, z: p.z, flying: false, age: 2 };
      const path = (u) => ({ x: p.x - 3 + 11 * (reverse ? 1 - u : u), z: p.z });
      for (let i = 0; i < count; i++) {
        Object.assign(g.h, path((i + 1) / count));
        W.tick(g, 1 / count, path(i / count));
      }
      near(p.take, 0.01 + ((reverse ? 8 : 3) - W.pickup) / 11);
      if (reverse) assert.equal(p.lit, null);
      else {
        near(p.lit.time, 0.01 + (6.7 - W.delivery) / 11);
        near(p.lit.hand.x, p.x + 3.7 - W.delivery);
      }
    }
});

test("a natural expiry preserves its final partial frame, a manually recalled banner cannot catch", () => {
  for (const remaining of [0.027, 0.074, 0.65])
    for (const recall of [false, true]) {
      const { g } = arena(0, 1);
      W.tick(g, 0.01);
      const p = W.current(g),
        f = g.moot.field;
      Object.assign(g.h, point(p));
      f.flag = { x: p.x + 3, z: p.z, flying: false, age: B.duration - remaining, pulse: 9, spring: 9 };
      W.tick(g, 0.01);
      assert.equal(p.lit, null);
      if (recall) assert(B.cast(g));
      const before = point(g.h),
        dt = remaining > 0.5 ? 0.8 : 0.1;
      g.h.x += 2;
      B.tick(g, dt);
      W.tick(g, dt, before);
      assert.equal(f.flag, null);
      if (recall || remaining < dt / 2) assert.equal(p.lit, null);
      else near(p.lit.time, 0.02 + dt / 2);
    }
});

test("a formation change cancels unspent fire and starts a new light immediately at the new spawn", () => {
  const { g } = arena(1, 1);
  const t = g.moot.tour;
  for (let i = 0; i < 3; i++) {
    const w = W.current(g);
    assert.equal(w.stage, i);
    assert.equal(w.take, null);
    if (i === 0) {
      g.direction(w.x - g.h.x, w.z - g.h.z);
      g.use(4);
      move(g, 0.2);
      assert(t.wisp.take > 0);
    } else {
      assert(B.cast(g, w));
      move(g, 0.36);
      assert.equal(t.lights, i);
    }
    if (i === 2) break;
    g.enemies.length = 0;
    assert(M.camp(g));
    assert.equal(W.current(g), null);
    assert(M.choose(g, g.moot.draft[0], g.moot.revision));
  }
});

test("the ray allows one signal per phase, with no replay through a stale phase or an old flag", () => {
  const { g, events } = arena(3, 1);
  const t = g.moot.tour;
  for (let i = 0; i < 3; i++) {
    g.gale.phase = i;
    const w = W.current(g),
      f = g.moot.field;
    assert.equal(w.stage, i);
    assert.equal(w.take, null);
    f.flag = null;
    f.lock = 0;
    assert(B.cast(g, w));
    B.tick(g, 0.35);
    W.tick(g, 0.35);
    assert.equal(t.lights, i + 1);
    g.gale.phase--;
    W.tick(g, 0.1);
    assert.equal(W.current(g), null);
    g.gale.phase++;
    W.tick(g, 0.1);
    assert.equal(t.lights, i + 1);
  }
  assert.equal(events.length, 6);
  assert(W.current(g).lit);
  t.wisp = null;
  assert.equal(W.current(g), null);
});

test("transition lamps sit inside the dry lane even when the hunter is against the arena edge", () => {
  const { g } = arena(3, 1);
  g.gale.level = 1;
  for (const phase of [1, 2])
    for (const radius of [0, 1, 3, 8, 10, 10.7])
      for (let a = 0; a < Math.PI * 2; a += 0.183) {
        g.gale.phase = phase;
        g.h.x = radius * Math.sin(a);
        g.h.z = radius * Math.cos(a);
        const tide = Tide.begin(g),
          w = W.current(g);
        assert(Tide.inside(tide, w));
        assert(Math.hypot(w.x, w.z) < 9.55);
        assert(gap(g.h, w) < 3.21 && gap(g.h, w) > W.pickup);
      }
});

test("after chasing a straggler to the far side, offer direct contact when a short detour permits it", () => {
  for (const zone of [0, 1, 2])
    for (const school of [0, 2]) {
      const { g } = arena(zone, school);
      g.enemies.length = 0;
      g.wave = 2;
      g.spawn();
      const boss = g.enemies[0],
        reach = school === 0 ? W.reach : 11.25;
      for (const radius of [3, 5.95, 8.25, 10.12])
        for (let a = 0; a < Math.PI * 2; a += 0.193) {
          g.h.x = radius * Math.sin(a);
          g.h.z = radius * Math.cos(a);
          const w = W.current(g);
          assert(gap(g.h, w) <= 3.205);
          assert(gap(w, boss) > 1.29);
          assert(Math.hypot(w.x, w.z) < 9.55);
          if (gap(g.h, boss) <= reach + 3.204) assert(gap(w, boss) <= reach);
        }
    }
});

test("a new phase cannot reuse a flag that already landed in the previous simulation tick", () => {
  const { g, events } = arena(3, 1);
  const t = g.moot.tour;
  g.gale.phase = 1;
  const w = W.current(g);
  g.gale.phase = 0;
  W.tick(g, 0.01);
  assert(B.cast(g, w));
  const flight = g.moot.field.flag.flight;
  B.tick(g, flight);
  W.tick(g, flight);
  assert.equal(g.moot.field.flag.age, 0);
  const old = t.lights;
  g.gale.phase = 1;
  B.tick(g, 0.025);
  W.tick(g, 0.025);
  assert.equal(t.lights, old);
  assert.equal(events.length, 2 * old);
  assert.equal(t.wisp.take, null);
});

// Probe only the bonus. Use a grounded stake to avoid measuring its
// normal landing pulse and record inputs to the ordinary hit pipeline.
function signal(school, initial = 0) {
  const { g } = arena(0, school);
  W.tick(g, 0.01);
  const w = W.current(g),
    f = g.moot.field,
    hits = [];
  f.shell = initial;
  const foe = (x, z, opts = {}) => ({ x: w.x + x, z: w.z + z, hp: 10, ...opts });
  const foes = (g.enemies = [
    foe(0, 0.1, { shield: true }),
    foe(0, 0.2, { hp: 0 }),
    foe(0, -1),
    foe(0, 1.5),
    foe(0.1, 1.7),
    foe(-0.1, 1.8),
    foe(0.3, 2),
    foe(0, 3),
    foe(0, 8),
  ]);
  f.flag = { ...point(w), flying: false, age: 0 };
  g.hit = (...args) => {
    hits.push(args);
  };
  const save = structuredClone(g.s);
  W.tick(g, 0.02);
  W.tick(g, 0.02);
  assert.deepEqual(g.s, save);
  assert.equal(g.moot.tour.lights, 1);
  return { w, hits, foes, attack: g.attributes.attack, hp: g.attributes.hp, shell: f.shell };
}
test("fire selects the densest unshielded sector, within range and capped at four hits", () => {
  const { hits, foes, attack, w } = signal(0);
  near(w.lit.angle, 0);
  assert.deepEqual(
    hits.map(([e]) => e),
    foes.slice(3, 7)
  );
  for (const [e, damage, source, origin, impulse] of hits) {
    near(damage, attack * 0.91);
    assert.equal(source, "bannerFire");
    assert.equal(impulse, 0);
    assert.deepEqual(point(origin), point(w));
    assert(gap(e, w) <= W.reach);
  }
});
test("the fire fan can bisect two flanks across the angle wrap without hitting the wrong side", () => {
  const { g } = arena(2, 0);
  W.tick(g, 0.01);
  const w = W.current(g),
    hits = [];
  const foe = (x, z) => ({ x: w.x + x, z: w.z + z, hp: 1 });
  g.enemies = [foe(-3, -2), foe(3, -2), foe(0, 4)];
  g.hit = (e) => hits.push(e);
  g.moot.field.flag = { ...point(w), flying: false, age: 0 };
  W.tick(g, 0.025);
  near(Math.cos(w.lit.angle), -1);
  assert.deepEqual(hits, g.enemies.slice(0, 2));
});
test("ice adds a bounded ward without shrinking stronger protection, lightning jumps only once", () => {
  const { hp, shell } = signal(1);
  assert.equal(shell, Math.ceil(0.12 * hp));
  assert.equal(signal(1, Math.ceil(0.18 * hp)).shell, Math.ceil(0.24 * hp));
  assert.equal(signal(1, hp).shell, hp);
  const { hits, foes, attack, w } = signal(2);
  assert.deepEqual(
    hits.map(([e]) => e),
    foes.slice(2, 4)
  );
  near(hits[0][1], attack * 1.38);
  near(hits[1][1], attack * 0.69);
  assert.deepEqual(w.lit.targets, foes.slice(2, 4).map(point));
  assert.deepEqual(hits[1][3], point(foes[2]));
  foes[2].x = 99;
  assert.notEqual(w.lit.targets[0].x, 99);
  assert(hits.every((row) => row[2] === "bannerArc" && row[4] === 0));
});
