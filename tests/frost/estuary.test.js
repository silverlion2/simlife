"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { F, world } = require("./hunt-fixture");
const E = require("../../js/frost/estuary");
const { A, S } = E;
const O = require("../../js/frost/outlands");
const { R, C } = O;
const Foley = require("../../js/frost/foley");
const Chase = require("../../js/frost/chase");
const load = (s) => F.load(JSON.stringify(s), s.time);
function advance(g, until, steps = 3400, dt = 0.03125) {
  for (let i = 0; i < steps; i++) {
    if (until()) return;
    g.step(dt);
  }
  assert.fail("Navigation failed near (" + g.h.x + "," + g.h.z + ") " + String(until));
}
function bay() {
  const data = world(279);
  const { g } = data;
  assert(g.roam());
  assert(!E.launch(g));
  const pair = E.landing(g);
  assert(pair && R.free(pair.land.x, pair.land.z, 0.42));
  assert(E.approach(g, pair, A.sites[0]));
  advance(g, () => !g.range.active);
  assert(E.bank(g));
  assert(!g.range.skiff);
  assert(O.ride(g));
  assert(E.launch(g));
  assert(!g.range.ride.on && g.range.ride.mix === 0);
  advance(g, () => !g.range.skiff.goal);
  assert.equal(A.near(g).id, 0);
  return data;
}
test("an untouched pre-boat profile gets an empty log, not a different character", () => {
  const s = F.initial(0),
    full = structuredClone(s);
  delete s.shoals;
  const restored = load(s);
  assert.deepEqual(restored, full);
  const bad = structuredClone(restored);
  bad.shoals.paint = 3;
  assert.throws(() => load(bad));
  assert(!E.bank({}));
});
function walkToWater() {
  const data = world(279);
  const { g } = data;
  assert(g.roam());
  assert(E.approach(g, E.landing(g), A.sites[10]));
  assert(g.range.active && g.range.berth && g.range.pin);
  assert.equal(g.range.course, A.sites[10]);
  return data;
}
test("a new walking order replaces both legs of the voyage and its temporary shore pin", () => {
  const { g } = walkToWater();
  const r = g.range;
  for (let i = 0; i < 18; i++) g.step(0.025);
  const inn = { type: "site", id: 1 };
  assert(O.travel(g, inn));
  assert.equal(r.active, inn);
  assert(!r.berth && !r.course && !r.pin);
  assert(E.approach(g, E.landing(g), A.sites[0]));
  const marker = { ...r.berth };
  // Map pins are set before cancelling movement, even on the very same beach.
  r.pin = marker;
  g.direction(0, 0, true);
  assert.equal(r.pin, marker);
  assert(!r.active && !r.berth && !r.course);
});
test("stop and manual controls at the waterline leave the next launch free to row", () => {
  for (const manual of [false, true]) {
    const { g } = walkToWater();
    const r = g.range;
    advance(g, () => R.gap(g.h, r.berth) < 0.9, 300, 0.025);
    assert(r.active && E.bank(g));
    g.direction(manual ? 1 : 0, 0, !manual);
    g.step(0.025);
    g.direction(0, 0);
    assert(!r.active && !r.berth && !r.course && !r.pin);
    const here = R.point(g.h.x, g.h.z);
    assert(E.launch(g));
    assert(!r.course && !r.skiff.goal);
    assert(E.land(g, true));
    assert(R.gap(g.h, here) < 0.001);
  }
});
test("launching at the first safe stretch of coast keeps the chosen fishing ground", () => {
  const { g, s } = world(279);
  const p = R.door(R.sites[19]);
  s.range.where = [p.x, p.z];
  assert(g.roam());
  assert(E.approach(g, E.landing(g), A.sites[13]));
  const r = g.range;
  advance(g, () => E.bank(g));
  assert(r.active && R.gap(g.h, r.berth) > 2);
  const here = R.point(g.h.x, g.h.z);
  assert(E.launch(g));
  assert.equal(r.course, A.sites[13]);
  assert(r.skiff.goal && !r.active);
  assert(E.land(g, true));
  assert(R.gap(g.h, here) < 0.001);
});
test("automatic path repair and arrival keep the course, then steering keeps the return bank", () => {
  const { g, events } = walkToWater();
  const r = g.range,
    shore = r.berth;
  // Lose the current waypoint without issuing a player command.
  g.target = null;
  advance(g, () => !!g.target);
  assert.equal(events.filter(([name]) => name === "mark").length, 2);
  assert.equal(r.course, A.sites[10]);
  advance(g, () => !r.active);
  assert(r.arrival && E.bank(g));
  assert.deepEqual(r.pin, shore);
  assert.deepEqual(r.berth, shore);
  assert.equal(r.course, A.sites[10]);
  const here = R.point(g.h.x, g.h.z);
  assert(E.launch(g));
  assert(r.skiff.goal && !r.pin);
  assert.equal(r.course, A.sites[10]);
  assert.deepEqual(r.berth, here);
  g.direction(1, 0);
  assert(!r.course && !r.skiff.goal);
  assert(E.land(g, true));
  assert(R.gap(g.h, here) < 0.001);
  assert(!r.berth && !r.course && !r.pin && !r.skiff);
});
test("put out to open water and reload on the exact safe bank, without losing the current expedition", () => {
  const { g, s } = bay(),
    old = structuredClone(s.range.where);
  const city = structuredClone(s.buildings);
  const clock = g.range.sun;
  const bank = structuredClone(g.range.berth);
  assert(R.free(bank.x, bank.z, 0.39));
  assert(!E.launch(g));
  assert(!O.ride(g));
  assert(!O.warp(g, 0));
  assert(!O.rest(g, 2));
  assert(!C.safe(g));
  assert(!O.to(g, { type: "site", id: 0 }));
  assert.equal(O.spot(g), null);
  assert(!g.command());
  const hp = g.h.hp;
  for (let i = 0; i < 6; i++) g.use(i);
  assert.equal(g.h.hp, hp);
  assert(g.h.cd.every((v) => !v));
  g.click(A.sites[12]);
  assert(g.range.skiff.goal);
  advance(g, () => !g.range.skiff.goal);
  assert.equal(A.near(g).id, 12);
  assert(R.gap(g.h, bank) > 110);
  assert.notEqual(g.range.sun, clock);
  const ship = new F.World(load(s));
  assert(ship.roam());
  assert(!ship.range.skiff);
  assert(R.gap(ship.h, bank) < 0.001);
  assert.deepEqual(s.range.where, old);
  assert(E.land(g, true));
  assert(!E.land(g, true));
  assert(R.gap(g.h, bank) < 0.001);
  assert(O.leave(g));
  assert.deepEqual(s.buildings, city);
  assert.deepEqual(load(s), s);
});
test("continuous river controls cancel the plotted route, and landing is reversible", () => {
  const { g, s } = bay();
  assert(E.sail(g, A.sites[5]));
  g.step(0.025);
  g.direction(1, 0);
  assert.equal(g.range.skiff.goal, null);
  assert.equal(g.range.course, null);
  for (let i = 0; i < 20; i++) g.step(0.025);
  g.direction(0, 0);
  assert(S.wet(g.h.x, g.h.z));
  assert(E.sail(g, A.sites[4]));
  advance(g, () => !g.range.skiff.goal);
  assert.equal(A.near(g).id, 4);
  assert(E.bank(g));
  const landing = S.dock(g.h);
  assert(E.land(g));
  assert(R.gap(g.h, landing) < 0.01);
  assert(R.free(g.h.x, g.h.z, 0.39));
  assert.deepEqual(s.range.where, [g.h.x, g.h.z]);
  assert(O.travel(g, { type: "site", id: 0 }));
  advance(g, () => !g.range.active);
  assert.equal(O.spot(g).id, 0);
  assert.deepEqual(load(s), s);
});
test("three different catches award actual receipts once and unlock paints without levelling", () => {
  const { g, s, events } = bay();
  const start = structuredClone(s.stock);
  assert(!E.paint(g, 3));
  const first = s.range.sun;
  assert.equal(E.cast(g), true);
  assert(!E.land(g));
  assert(!E.paint(g, 0));
  assert(!E.sail(g, A.sites[1]));
  A.release(g);
  advance(g, () => g.range.angling.phase === "bite");
  for (let i = 0; i < 180; i++) g.step(0.035);
  assert(A.cancel(g));
  assert.equal(s.shoals.count, 0);
  assert.deepEqual(s.stock, start);
  for (const i of [0, 1, 4]) {
    assert(E.sail(g, A.sites[i]));
    advance(g, () => !g.range.skiff.goal);
    assert(E.cast(g));
    advance(g, () => !g.range.angling);
    assert(E.visited(s, i));
    assert.deepEqual(load(s), s);
  }
  assert.notEqual(s.range.sun, first);
  assert.equal(A.where(s), 3);
  assert.equal(s.shoals.count, 3);
  const catches = events.filter(([k]) => k === "fishLanded").map(([, v]) => v);
  assert.equal(catches.length, 3);
  assert(catches.some((p) => p.rare));
  assert.equal(
    s.stock[4] - start[4],
    catches.reduce((n, p) => n + p.gain[4], 0)
  );
  assert.equal(s.stock[2] - start[2], 1);
  assert.equal(s.level, 1);
  assert.deepEqual(s.wins, F.initial(0).wins);
  for (let i = 0; i < 4; i++) assert(E.paint(g, i));
  assert(!E.paint(g, 4));
  assert.equal(load(s).shoals.paint, 3);
});
test("oar, line and float cues have a bounded signal and a silent tail", () => {
  const waves = new Set();
  for (const rate of [22050, 44100, 48000])
    for (const kind of ["oar", "castLine", "skiff", "fishLanded", "nibble"]) {
      for (const side of [true, false]) {
        const a = Foley.river(rate, kind, side);
        assert(a.length >= rate * 0.5);
        assert(a.every((n) => Number.isFinite(n) && Math.abs(n) <= 1));
        assert.equal(Math.abs(a[a.length - 1]), 0);
        const power = a.reduce((n, z) => n + z * z, 0);
        assert(power / a.length > 0.00002);
        waves.add(power);
      }
    }
  assert.equal(waves.size, 30);
});

test("automatic skiff camera looks over the bow without stealing the user's orbit", () => {
  const { g } = bay(),
    m = Chase.state();
  const b = g.range.skiff;
  Chase.track(g, m, 0);
  const v = Chase.pose(m, g.h);
  const dot = (v.x - g.h.x) * Math.sin(b.angle) + (v.z - g.h.z) * Math.cos(b.angle);
  assert(dot < -6);
  assert(v.y > 3);
  assert(E.sail(g, A.sites[6]));
  Chase.orbit(m, 82, 34);
  const heading = m.yaw;
  for (let i = 0; i < 28; i++) {
    g.step(0.03);
    Chase.track(g, m, 0.03);
  }
  assert.equal(m.yaw, heading);
  Chase.refocus(m);
  for (let i = 0; i < 90; i++) Chase.track(g, m, 0.03);
  assert(Math.abs(Chase.wrap(m.yaw - b.angle - Math.PI)) < 0.02);
});
