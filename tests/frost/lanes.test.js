"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  L = require("../../js/frost/lanes"),
  B = require("../../js/frost/bridle"),
  R = require("../../js/frost/reach");
const { point, gap, spawn } = R;
const plot = (...pairs) => pairs.map(([x, z]) => point(x, z));
const road = () => ({ nodes: plot([0, 55], [0, 31], [0, 4]), tier: 1, dye: 2 });
function world() {
  const s = { lanes: L.initial(), range: { where: [0, 55] } };
  s.lanes.lines[1] = road();
  return s;
}
function check(line, step = 0.14) {
  assert(line);
  const { nodes, points, metres, length, stops } = line;
  assert.equal(points.length, metres.length);
  assert.equal(nodes.length, stops.length);
  assert.equal(stops[0], 0);
  assert.equal(stops.at(-1), points.length - 1);
  assert.equal(metres[0], 0);
  assert.equal(length, metres.at(-1));
  assert(length >= 7 && length <= L.maxLength);
  for (let i = 0; i < stops.length; i++) {
    assert.deepEqual(points[stops[i]], nodes[i]);
    assert(gap(L.sample(line, metres[stops[i]]), nodes[i]) < 1e-8);
  }
  for (let i = 1; i < points.length; i++) {
    assert(metres[i] > metres[i - 1]);
    assert(Math.abs(metres[i] - metres[i - 1] - gap(points[i], points[i - 1])) < 1e-8);
  }
  for (let d = 0; d < length; d += step) {
    const p = L.sample(line, d);
    assert(Number.isFinite(p.angle));
    assert(R.free(p.x, p.z, 0.39), `unsafe at ${p.x}, ${p.z}`);
    assert(L.near(line, p) < 1e-7);
  }
}
test("site markers choose their doors, tree and boulder clicks find stable quarter-metre footholds", () => {
  for (const site of R.sites) {
    const p = L.fit(site);
    assert(p && gap(p, R.door(site)) <= 0.18);
    assert.deepEqual(p, L.fit(point(site.x, site.z)));
  }
  for (const obstacle of [...R.sites, ...R.trees, ...R.rocks]) {
    const p = L.fit(obstacle);
    assert(p && R.free(p.x, p.z, 0.39));
    assert(Number.isInteger(4 * p.x) && Number.isInteger(4 * p.z));
    assert.deepEqual(L.fit(p), p);
    assert(gap(p, obstacle) > obstacle.r);
  }
  assert.deepEqual(L.fit(R.sites[0]), spawn);
  assert.deepEqual(L.fit(point(0.08, 54.9)), spawn);
  for (const p of [
    null,
    point(2, NaN),
    point(Infinity, 0),
    point(250, 50),
    point(2, 90),
    point(R.channel(1, 20), 20),
  ])
    assert.equal(L.fit(p), null);
});
test("all six bridge decks can be staked and carry both directions without marking water", () => {
  for (const bridge of R.bridges) {
    const a = L.fit(point(bridge.x - 10, bridge.z)),
      b = L.fit(point(bridge.x + 10, bridge.z)),
      middle = L.fit(bridge);
    assert(R.water(middle.x, middle.z) < 0);
    assert(R.bridge(middle.x, middle.z, 0.39));
    for (const ends of [
      [a, middle, b],
      [b, middle, a],
    ]) {
      const line = L.plan(ends);
      check(line);
      assert.deepEqual(line.nodes, ends);
      assert.equal(line.length, 20);
    }
  }
});
test("diagonal routes leave the side of a bridge only when the bank is dry, including the last few centimetres", () => {
  const [p, q] = plot([-34.75, -44], [-43, -47.75]);
  const t = (-46.23 - p.z) / (q.z - p.z);
  assert(!R.free(p.x + t * (q.x - p.x), -46.23, 0.39));
  for (const [a, b] of [
    [p, q],
    [q, p],
  ]) {
    const steps = B.path(a, b);
    assert(steps.length > 1);
    const plan = L.plan([a, b]);
    let prior = a;
    for (const end of steps) {
      const n = Math.ceil(gap(prior, end) / 0.003);
      for (let i = 0; i <= n; i++)
        assert(R.free(prior.x + ((end.x - prior.x) * i) / n, prior.z + ((end.z - prior.z) * i) / n, 0.39));
      prior = end;
    }
    check(plan, 0.003);
  }
});
test("routing bends around a trunk, a boulder and a stone cairn without moving the survey pins", () => {
  const paths = [
    plot([-0.25, 3], [9.75, 3]),
    plot([-10.25, -3.75], [-0.25, -3.75]),
    plot([-23, -19], [-13, -19]),
  ];
  for (const [a, b] of paths) {
    assert(!R.clear(a, b, 0.39, 0.05));
    const line = L.plan([a, b]);
    assert(line.length > gap(a, b));
    assert(line.points.length > 2);
    assert.deepEqual(line.nodes, [a, b]);
    check(line, 0.02);
  }
});
test("distances follow the full polyline with clamped endpoints and outgoing bearings on corners", () => {
  const line = L.plan(plot([0, 28], [0, 14], [9, 14]));
  check(line);
  assert.deepEqual(line.metres, [0, 14, 23]);
  assert.deepEqual(line.stops, [0, 1, 2]);
  assert.deepEqual(L.sample(line, -2), { x: 0, z: 28, angle: Math.PI });
  assert.deepEqual(L.sample(line, 14), { x: 0, z: 14, angle: Math.PI / 2 });
  assert.deepEqual(L.sample(line, 16.5), { x: 2.5, z: 14, angle: Math.PI / 2 });
  assert.deepEqual(L.sample(line, 99), { x: 9, z: 14, angle: Math.PI / 2 });
  assert.equal(L.near(line, point(2, 26)), 2);
  assert.equal(L.near(line, point(8, 15)), 1);
  assert.equal(L.near(line, point(12, 18)), 5);
  assert.equal(L.near(null, spawn), Infinity);
  assert.equal(L.near(line, point(0, NaN)), Infinity);
  assert.equal(L.sample(null, 4), null);
  assert.equal(L.sample(line, NaN), null);
});
test("each landmark accepts a continuous path from the gate, including unrounded doorstep coordinates", () => {
  for (const site of R.sites.slice(1)) {
    const door = R.door(site);
    const line = L.plan([spawn, door]);
    check(line);
    assert.deepEqual(line.points.at(-1), door);
  }
  const tour = [spawn, L.fit(R.sites[1]), L.fit(R.sites[3])];
  const line = L.plan(tour);
  assert(line.length > 150 && line.points.length > 8);
  check(line);
});
test("survey limits apply to the routed length, preserve loops, and allow short intermediate legs", () => {
  assert.deepEqual([L.count, L.maxNodes, L.maxLength], [6, 6, 250]);
  const tight = plot([0, 55], [0, 51.5], [0, 48]);
  assert.equal(L.plan(tight).length, 7);
  const top = plot([0, 55], [0, 5], [0, 55], [0, 5], [0, 55], [0, 5]);
  assert.equal(L.plan(top).length, 250);
  assert.equal(L.plan([...top.slice(0, 5), point(0, 4.75)]), null);
  const [a, b] = plot([-48, -22], [-28, -22]);
  assert.equal(gap(a, b), 20);
  assert(L.plan([a, b]).length > 50);
  check(L.plan([a, b, a, b, a]));
  assert.equal(L.plan([a, b, a, b, a, b]), null);
  for (const bad of [
    null,
    {},
    [],
    [spawn],
    Array(2),
    [spawn, spawn],
    [spawn, point(0, 48.25)],
    [spawn, point(0, 51.75), point(0, 30)],
    [...top, spawn],
    [spawn, point(NaN, 4)],
    [spawn, point(-150, 0)],
    [spawn, R.sites[2]],
    [spawn, point(2, 90)],
  ])
    assert.equal(L.plan(bad), null);
});
test("the six slots and region stamps survive removal and serialization without storing derived turns", () => {
  const fresh = L.initial();
  assert.deepEqual(fresh, { v: 1, lines: Array(6).fill(null), stamps: 0 });
  assert(L.valid({ lanes: fresh }));
  const s = world();
  for (let i = 0; i < L.count; i++) s.lanes.lines[i] = { ...road(), dye: i % 4, tier: i % 3 };
  s.lanes.stamps = 63;
  const text = JSON.stringify(s);
  assert(L.valid(s));
  assert(L.list(s).every(Boolean));
  assert.equal(JSON.stringify(s), text);
  assert(L.valid(JSON.parse(text)));
  s.lanes.lines = Array(6).fill(null);
  assert(L.valid(s));
  s.range.where = null;
  assert(!L.valid(s));
  s.lanes.stamps = 0;
  assert(L.valid(s));
  s.lanes.lines[0] = road();
  assert(!L.valid(s));
});
test("strict save validation rechecks changed objects even after preview and leaves player data mutable", () => {
  for (const edit of [
    (a) => (a.extra = true),
    (a) => (a.v = 2),
    (a) => (a.stamps = -1),
    (a) => (a.stamps = 64),
    (a) => (a.stamps = 1.5),
    (a) => a.lines.pop(),
    (a) => a.lines.push(null),
    (a) => delete a.lines[3],
    (a) => (a.lines[3] = undefined),
    (a, r) => (r.dye = 4),
    (a, r) => (r.dye = -1),
    (a, r) => (r.tier = 3),
    (a, r) => (r.tier = "1"),
    (a, r) => (r.points = []),
    (a, r) => (r.nodes.length = 1),
    (a, r) => (r.nodes[1].x = 0.3),
    (a, r) => (r.nodes[1].z = Infinity),
    (a, r) => (r.nodes[1].fake = 2),
    (a, r) => delete r.nodes[1],
    (a, r) => (r.nodes[1] = point(2, 90)),
    (a, r) => (r.nodes[1] = point(0, 54)),
    (a, r) => (r.nodes = plot([-48, -22], [-28, -22], [-48, -22], [-28, -22], [-48, -22], [-28, -22])),
  ]) {
    const s = world(),
      a = s.lanes,
      line = a.lines[1];
    assert(L.valid(s));
    const snapshot = L.list(s)[1];
    edit(a, line);
    assert(!L.valid(s), String(edit));
    assert.deepEqual(snapshot.nodes, road().nodes);
  }
});
test("terrain shares a stable immutable list and reuses unchanged roads across replacements", () => {
  const s = world();
  s.lanes.lines[4] = { nodes: plot([0, 18], [0, 4], [9, 4]), tier: 2, dye: 1 };
  const before = L.list(s);
  assert.equal(before.length, 6);
  assert.equal(before[0], null);
  assert.equal(before, L.list(s));
  assert(Object.isFrozen(before) && Object.isFrozen(before[1].points));
  assert(Object.isFrozen(before[1].nodes[0]));
  s.lanes.lines = s.lanes.lines.slice();
  s.lanes.lines[4] = { ...s.lanes.lines[4], tier: 1 };
  const after = L.list(s);
  assert.notEqual(before, after);
  assert.equal(before[1], after[1]);
  assert.notEqual(before[4], after[4]);
  assert.equal(after[4].tier, 1);
  assert.equal(before[4].tier, 2);
  const draft = s.lanes.lines[4];
  draft.nodes[2] = point(11, 4);
  s.lanes.lines = s.lanes.lines.slice();
  assert(L.valid(s));
  assert.deepEqual(L.list(s)[4].nodes[2], draft.nodes[2]);
  assert.equal(after[4].nodes[2].x, 9);
});

test("built roads protect their shoulders and pass between bridge lamps without changing ordinary walking paths", () => {
  const first = L.fit(R.sites[1]),
    second = L.fit(R.sites[3]);
  const walk = B.path(spawn, first);
  const line = L.plan([spawn, first, second]);
  assert.deepEqual(B.path(spawn, first), walk);
  for (const item of [...R.trees, ...R.rocks]) {
    assert(L.near(line, item) >= item.r + 1.24);
  }
  for (const bridge of R.bridges.filter((v) => v.x < 0 && v.z > 0)) {
    let crossing = 0;
    for (let m = 0; m < line.length; m += 0.1) {
      const q = L.sample(line, m);
      if (Math.abs(q.x - bridge.x) > bridge.len / 2 || Math.abs(q.z - bridge.z) > 4) continue;
      crossing++;
      assert(Math.abs(q.z - bridge.z) < 1.35);
    }
    assert(crossing > 160);
  }
});
test("a long layout may narrow individual legs to keep all the chosen pins in budget", () => {
  const pins = [spawn, L.fit(R.sites[1]), L.fit(R.sites[3]), point(80, -43)];
  const full = pins.slice(1).reduce((sum, q, i) => sum + L.plan([pins[i], q]).length, 0);
  assert(full > 250);
  const line = L.plan(pins);
  check(line);
  assert.deepEqual(line.nodes, pins);
  assert(line.length <= 250 && line.length > 240);
});
