"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const { trip: T, R } = O;
const site = (id) => ({ type: "site", id });
function begin(...ids) {
  const w = world();
  assert(w.g.roam());
  for (const id of ids) assert(T.append(w.g, site(id)));
  return w;
}
function walk(g, dt = 0.025) {
  const visited = [];
  for (let n = 0; n < 8400 && T.running(g); n++) {
    const r = g.range,
      v = r.active,
      passed = r.trip.passed;
    g.step(dt);
    if (!r.trip || r.trip.passed > passed) visited.push(v);
    assert(R.free(g.h.x, g.h.z, 0.38));
  }
  assert(!T.running(g), "walking got stuck");
  return visited;
}
test("six continuous visits and a loop back to the gate use real walkable legs without granting any interactions", () => {
  const ids = [8, 1, 11, 12, 7, 0];
  for (const mounted of [false, true]) {
    const { g, s } = begin(...ids);
    const before = structuredClone(s),
      r = g.range,
      pin = (r.pin = { type: "npc", id: 1 });
    const p = T.preview(g);
    assert.equal(p.blocked, -1);
    let from = g.h,
      total = 0;
    for (const [i, leg] of p.legs.entries()) {
      const end = O.to(g, site(ids[i]));
      assert.deepEqual(leg.path[0], from);
      const expected = [from, ...O.route(g, { quiet: true }, end, false, from).way];
      assert.deepEqual(leg.path, expected);
      for (const point of leg.path.slice(1)) {
        total += R.gap(from, point);
        from = point;
      }
      assert(R.gap(from, end) < 0.02);
    }
    assert(Math.abs(total - p.length) < 1e-8);
    assert.equal(
      p.legs.reduce((n, leg) => n + leg.meters, 0),
      Math.ceil(total)
    );
    assert.deepEqual(s, before);
    assert(!T.append(g, site(2)));
    if (mounted) assert(O.ride(g));
    assert(T.proceed(g));
    assert(!T.proceed(g));
    assert.equal(T.preview(g).legs[0].path[1], g.target);
    assert.deepEqual(
      walk(g, mounted ? 0.04 : 0.025).map((v) => v.id),
      ids
    );
    assert(!r.trip);
    assert.equal(r.pin, pin);
    assert.equal(O.spot(g).id, 0);
    assert.deepEqual(s.range.done, before.range.done);
    assert.deepEqual(s.stock, before.stock);
    assert.equal(s.wayfarers.order, 0);
    assert.equal(s.range.hearth, 0);
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  }
});
test("direct passage stops on a real ambush; after steering clear the unvisited stops resume on the quiet route", () => {
  const { g, s } = begin(9, 4);
  const r = g.range;
  assert(T.switchRoad(g));
  assert(T.proceed(g));
  walk(g);
  const foe = g.enemies.find(O.active);
  assert(foe && r.anger);
  assert(!r.active && !g.target && !g.lock);
  assert.equal(r.trip.stops.length, 2);
  assert(!T.proceed(g));
  const den = R.camps[foe.nest],
    gap = R.gap(den, g.h);
  g.direction((g.h.x - den.x) / gap, (g.h.z - den.z) / gap);
  for (let n = 0; n < 180 && r.anger; n++) g.step(0.025);
  g.direction(0, 0);
  assert(!r.anger && !g.target);
  assert(T.switchRoad(g));
  assert(T.proceed(g));
  assert.deepEqual(
    walk(g).map((v) => v.id),
    [9, 4]
  );
  assert.equal(O.spot(g).id, 4);
  assert(!s.range.down.some(Boolean));
  assert(!s.range.wins.some(Boolean));
});
test("a selected stop waits for the player and a moving trader is resolved again at departure", () => {
  const { g, s } = begin(1);
  assert(T.append(g, { type: "npc", id: 0 }));
  assert(T.halt(g, 0));
  assert(!T.halt(g, 1));
  const previous = T.preview(g).legs[1].path.at(-1);
  assert(T.proceed(g));
  assert.deepEqual(
    walk(g).map((v) => v.id),
    [1]
  );
  assert.equal(O.spot(g).id, 1);
  for (let n = 0; n < 90; n++) g.step(0.025);
  assert(!g.target && !s.range.done[1]);
  assert(!T.running(g));
  assert(T.proceed(g));
  assert(R.gap(previous, g.range.goal) > 2);
  assert.equal(walk(g)[0].type, "npc");
  const vendor = O.spot(g);
  assert(vendor.npc && vendor.id === 0 && !s.wayfarers.order);
});
test("manual control, direct travel, a new target and clearing a paused list cannot steal each other's orders", () => {
  const { g } = begin(1, 2, 3),
    r = g.range;
  assert(T.proceed(g));
  for (let i = 0; i < 20; i++) g.step(0.04);
  g.direction(1, 0);
  assert(!T.running(g) && !g.target);
  for (let i = 0; i < 25; i++) g.step(0.04);
  g.direction(0, 0);
  const here = { x: g.h.x, z: g.h.z };
  assert.equal(r.trip.stops.length, 3);
  assert(T.proceed(g));
  const fresh = T.preview(g).legs[0].path[0];
  assert.equal(R.gap(here, fresh), 0);
  assert(T.remove(g, 1));
  assert(T.running(g));
  assert(T.remove(g, 0));
  assert(!g.target && !T.running(g));
  assert.equal(r.trip.stops[0].id, 3);
  const order = site(8);
  assert(O.travel(g, order));
  assert(T.clear(g));
  assert.equal(r.active, order);
  assert(g.target);
  assert(!T.clear(g));
});
test("hidden sites, unmarked packs, bad references and overlong lists never enter the chart", () => {
  const { g, s } = begin();
  const before = structuredClone(s);
  for (const v of [
    null,
    {},
    site(25),
    site("1"),
    { x: Infinity, z: 0 },
    { type: "camp", id: 11 },
    { type: "legend", id: 0 },
    { type: "tent", id: O.C.id },
    { type: "npc", id: 53 },
    { type: "lane", id: 0, x: 1, z: 1 },
  ]) {
    assert(!T.append(g, v), JSON.stringify(v));
  }
  assert(!T.preview(g));
  assert(!T.proceed(g));
  const p = R.sites[20];
  assert(T.append(g, { trace: p.id, x: p.x, z: p.z }));
  assert(!T.append(g, O.trail(g, p.id)));
  const end = T.preview(g).legs[0].path.at(-1);
  const separation = R.gap(p, end);
  assert(separation > 11 && separation < O.radius);
  assert(!T.halt(g, 0));
  for (const id of [1, 8, 7, 2, 3]) assert(T.append(g, site(id)));
  assert(!T.append(g, site(11)));
  for (const bad of [-1, 500, NaN, "1", 0.5]) {
    assert(!T.halt(g, bad));
    assert(!T.remove(g, bad));
  }
  assert.deepEqual(s, before);
});
test("finding a clue en route stops the search; later visits show a known site only after discovery", () => {
  const { g, s } = begin();
  const p = R.sites[21],
    pin = (g.range.pin = site(1));
  assert(T.append(g, O.trail(g, p.id)));
  assert(T.append(g, site(8)));
  assert(T.append(g, O.trail(g, 20)));
  assert(T.proceed(g));
  O.reveal(g, p);
  assert(!g.target && !g.range.active && !s.range.done[p.id]);
  assert.equal(g.range.arrival.id, p.id);
  assert.equal(g.range.trip.passed, 1);
  assert.equal(g.range.trip.stops[1].trace, 20);
  O.reveal(g, R.sites[20]);
  assert.equal(g.range.trip.stops[1].id, 20);
  assert.equal(g.range.pin, pin);
});
test("a paused trip survives a rescue and a chosen waystone but never persists across return to town", () => {
  const { g, s } = begin(11, 2);
  assert(T.proceed(g));
  O.recover(g);
  assert(O.aid(g));
  assert(!g.target && !T.running(g));
  assert.equal(g.range.trip.stops.length, 2);
  assert(T.proceed(g));
  assert(O.warp(g, 0));
  assert(!g.target && !T.running(g));
  assert.equal(g.range.trip.stops.length, 2);
  assert(!("trip" in s.range));
  assert(O.leave(g));
  assert(g.roam());
  assert(!g.range.trip);
});

test("a packed tent invalidates the whole itinerary until that visit is removed", () => {
  const { g, s } = begin(8);
  s.range.tent = O.C.proposal(g, O.C.plots(g)[0]);
  assert(T.append(g, { type: "tent", id: O.C.id }));
  assert(T.append(g, site(1)));
  assert.equal(T.preview(g).blocked, -1);
  assert(O.C.take(g));
  const plan = T.preview(g);
  assert.equal(plan.blocked, 1);
  assert.equal(plan.legs[1].path.length, 0);
  assert(!T.proceed(g));
  assert(!g.target);
  assert(T.remove(g, 1));
  assert(T.proceed(g));
  assert.deepEqual(
    walk(g).map((v) => v.id),
    [8, 1]
  );
});

test("a shore approach or skiff owns its own destination until landing and choosing to resume on foot", () => {
  const E = require("../../js/frost/estuary");
  const { g } = begin(8, 1);
  const trip = g.range.trip;
  assert(T.proceed(g));
  assert(E.approach(g, E.landing(g), E.A.sites[0]));
  assert(g.range.berth && !T.running(g));
  for (let i = 0; i < 1100 && g.range.active; i++) g.step(0.025);
  assert(E.bank(g));
  assert(!g.range.skiff);
  assert(E.launch(g));
  assert(g.range.skiff.goal);
  const boat = g.range.skiff.goal;
  assert(!T.proceed(g));
  assert(!T.preview(g));
  assert(!T.append(g, site(12)));
  assert.equal(g.range.skiff.goal, boat);
  assert(E.land(g, true));
  assert.equal(g.range.trip, trip);
  assert(!g.range.active && !g.target);
  assert(T.proceed(g));
  assert.deepEqual(
    walk(g).map((v) => v.id),
    [8, 1]
  );
});

test("a journal search remains a circle on manual takeover and becomes a landmark only after actually finding it", () => {
  const { g, s } = begin();
  const p = R.sites[21];
  assert(T.append(g, O.trail(g, p.id)));
  assert(T.append(g, site(8)));
  assert(T.proceed(g));
  walk(g);
  assert(!O.charted(s, p));
  assert.equal(g.range.pin.trace, p.id);
  const gap = R.gap(p, g.h);
  assert(gap > 11 && gap < O.radius);
  g.direction((p.x - g.h.x) / gap, (p.z - g.h.z) / gap);
  assert.equal(g.range.arrival, null);
  assert.equal(g.range.pin.trace, p.id);
  for (let step = 0; step < 90 && !R.seen(s, p.id); step++) g.step(0.025);
  g.direction(0, 0);
  assert(R.seen(s, p.id));
  assert.deepEqual(g.range.pin, site(p.id));
  assert(!R.done(s, p.id));
  assert(T.proceed(g));
  assert.equal(g.range.pin, null);
  assert.equal(walk(g)[0].id, 8);
});
