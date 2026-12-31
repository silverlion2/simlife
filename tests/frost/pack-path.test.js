"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../../js/frost/reach");
const L = require("../../js/frost/lanes");
const { pose } = require("../../js/frost/pack-path");
const { abs, sin, cos, PI } = Math;
const wrap = (a) => Math.atan2(sin(a), cos(a));
const near = (a, b, tolerance = 1e-8) => assert(abs(a - b) <= tolerance, a + " vs " + b);
const line = (pins, tier) => ({
  nodes: pins.map((p) => L.fit(Array.isArray(p) ? R.point(...p) : R.sites[p])),
  dye: 0,
  tier,
});
const road = (pins, tier = 2) => {
  const lanes = L.initial();
  lanes.lines[0] = line(pins, tier);
  return L.list({ lanes })[0];
};

test("a parked mule faces away from the selected origin, even after many trips", () => {
  const route = road([0, 8, 1]);
  for (const back of [false, true]) {
    const origin = L.sample(route, back ? route.length : 0);
    const start = pose(route, back, 0);
    assert.deepEqual(pose(route, back, 809.7, true), { ...start, time: 809.7 });
    assert.deepEqual({ x: start.x, z: start.z }, route.nodes.at(back ? -1 : 0));
    assert(start.waiting && !start.loaded);
    assert.equal(start.distance, 0);
    assert.equal(start.speed, 0);
    assert.equal(start.turn, 0);
    near(wrap(start.angle - origin.angle - (back ? PI : 0)), 0);
    const first = pose(route, back, 806.4);
    const before = structuredClone(first);
    first.x = 999;
    for (const t of [0, 2.01, 150.55, 12, 3e6]) pose(route, !back, t);
    assert.deepEqual(pose(route, back, 806.4), before);
    assert.deepEqual(pose(road([0, 8, 1]), back, 806.4), before);
  }
});

test("brake, load at the far end, turn in place and walk back heavier on all three surfaces", () => {
  for (const [tier, pace] of [1.95, 2.45, 2.95].entries()) {
    const route = road([0, [0, 15]], tier);
    const leg = route.length / pace + pace / 2.6;
    const cycle = leg + leg / 0.9 + 6;
    for (const back of [false, true]) {
      const at = (time) => pose(route, back, time);
      const out = at(4);
      const stop = at(leg + 0.2);
      const pivot = at(leg + 1.55);
      const home = at(leg + 7);
      const end = at(cycle - 0.2);
      near(out.speed, pace);
      assert(!out.loaded && !out.waiting);
      assert(stop.waiting && !stop.loaded && pivot.waiting && pivot.loaded);
      near(R.gap(stop, route.nodes.at(back ? 0 : -1)), 0);
      near(R.gap(stop, pivot), 0);
      near(pivot.distance, route.length);
      near(abs(wrap(pivot.angle - out.angle)), PI / 2);
      assert(abs(pivot.turn) > 2);
      assert(home.loaded && !home.waiting);
      near(home.speed, pace * 0.9);
      near(abs(wrap(home.angle - out.angle)), PI);
      assert(end.waiting && !end.loaded);
      near(R.gap(end, at(0)), 0);
      near(R.gap(at(cycle * 17 + 4), out), 0);
      near(at(cycle * 17 + 4).distance, 34 * route.length + out.distance);
      for (let lap = 1; lap <= 32; lap++) near(at(cycle * lap).distance, 2 * lap * route.length);
    }
  }
});

function follow(route, back, step) {
  const first = pose(route, back, 0);
  const last = route.nodes.at(back ? 0 : -1);
  let prev = first,
    next = 0;
  const points = route.points.slice();
  if (back) points.reverse();
  for (let i = 1; i * step < 220; i++) {
    const q = pose(route, back, i * step);
    assert(R.free(q.x, q.z, 0.39));
    assert(L.near(route, q) <= 0.5);
    if (next < points.length && R.gap(q, points[next]) < 0.56) next++;
    const d = R.gap(prev, q);
    const walked = q.distance - prev.distance;
    assert(walked >= -1e-9 && walked <= 2.951 * step);
    assert(abs(q.speed - prev.speed) < 2.601 * step);
    assert(abs(wrap(q.angle - prev.angle)) < 2.62 * step);
    assert(abs(q.turn) <= 2.62);
    assert(abs(walked - d) < 0.0002);
    assert(abs(walked - ((prev.speed + q.speed) * step) / 2) < 0.001);
    if (d > 0.002) {
      const heading = Math.atan2(q.x - prev.x, q.z - prev.z);
      assert(abs(wrap(q.angle - heading)) < 2.62 * step);
    }
    if (q.loaded && !prev.loaded) {
      assert(q.waiting && R.gap(q, last) < 1e-7);
      assert.equal(next, points.length);
    }
    if (prev.loaded && !q.loaded) {
      assert(q.waiting && R.gap(q, first) < 1e-7);
      return;
    }
    prev = q;
  }
  assert.fail("never returned home");
}
test("all six sample roads visit every turn in order, riding both ways at different frame rates", () => {
  const sheets = [
    [0, [-10, 32], 8, 1],
    [1, [7, 13], 2],
    [2, 9, 3],
    [0, [21, 45], 12, 7],
    [8, [12, 30], 0],
    [0, [-29, 47], 11],
  ];
  const lines = sheets.map((pins, i) => line(pins, i % 3));
  for (const route of L.list({ lanes: { lines } })) {
    follow(route, false, 1 / 30);
    follow(route, true, 1 / 60);
  }
});
test("a soft corner keeps moving while a doubled-back trail needs a planted pivot", () => {
  const corner = road([0, [0, 14], [9, 14]]);
  const fork = road([0, [0, 14], 0]);
  let arc = false,
    pivot = false;
  for (let i = 0; i <= 2000; i++) {
    const p = pose(corner, false, i / 100);
    if (p.speed > 0 && abs(p.turn) > 0.1) {
      assert(p.speed < 2.95 && abs(p.turn * p.speed) <= 2.701);
      if (L.near(corner, p) > 0.1) arc = true;
    }
    const f = pose(fork, false, i / 100);
    if (f.waiting && abs(f.turn) > 0.1) {
      assert(!f.loaded);
      near(R.gap(f, fork.nodes[1]), 0);
      near(f.distance, 41);
      pivot = true;
    }
  }
  assert(arc && pivot);
});
test("tighten the corner instead of swinging through a trunk inside a legal ninety-degree bend", () => {
  const route = road([[25.25, -12], [25.25, -28.75], [5.5, -28.75]]);
  const corner = route.nodes[1];
  const cut = Math.SQRT1_2 * 0.5;
  // The default half-metre rounding would put the drover inside this tree.
  const tree = R.contact(corner.x - cut, corner.z + cut, 0.39);
  assert(tree);
  let nearest = Infinity;
  for (let i = 0; i < 1000; i++) {
    const p = pose(route, false, i / 60);
    assert(R.gap(p, tree) - tree.r >= 0.46);
    nearest = Math.min(nearest, R.gap(p, corner));
  }
  assert(nearest > 0 && nearest < 0.27);
});
test("all six bridge decks keep hooves above water on the out and return legs", () => {
  for (const { x, z } of R.bridges) {
    const route = road([[x - 16, z], [x, z], [x + 16, z]]);
    const across = new Set();
    for (let i = 0; i < 900; i++) {
      const p = pose(route, false, i / 25);
      if (R.water(p.x, p.z) > 0) continue;
      assert(R.bridge(p.x, p.z, 0.7));
      near(p.z, z);
      across.add(p.loaded);
    }
    assert.equal(across.size, 2);
  }
});
