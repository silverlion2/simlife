"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../../js/frost/raid-combat");
const { Q, D, A } = R,
  { B } = Q;
const { city, harbor, run } = require("./raid-run");
const abs = Math.abs,
  dist = D.distance;
const close = (a, b, margin = 1e-5) => assert(Math.abs(a - b) < margin, a + " ≠ " + b);
const plot = (x, y) => B.index(x, y);
const plan = (make = run) => {
  const { s } = harbor(make);
  return Q.plan(s, Q.stores(s)[0]);
};
function enter(make = run) {
  const g = harbor(make);
  assert(g.enterRaid(Q.stores(g.s)[0]));
  return g;
}
test("Grid projections preserve north, the stepped coast, and every paid plot in both compact and occupied towns", () => {
  for (const r of [plan(), plan(city)]) {
    const m = r.map;
    for (let i = 0; i < B.size; i++) {
      const q = r.net.cells[i],
        p = D.point(i);
      assert.equal(D.cell(p), i);
      const open = B.land(i) && (!q || B.curtain.road(q));
      assert.equal(D.free(m, p.x, p.z), open, "parcel " + i);
      assert.equal(!!m.seen[i], m.reachable.includes(i));
      if (m.seen[i]) assert(open);
      const t = D.fit(m, p);
      assert(t && D.free(m, t.x, t.z) && m.seen[D.cell(t)]);
    }
    const first = D.point(B.gate),
      last = D.point(r.route.at(-1));
    assert.deepEqual(first, { x: 0, z: 0 });
    close(dist(last, r.door), B.cell / 2);
    close(dist(A.project(r.door, B.cell / 2), last), 0);
    const front = A.project(r.door, 0.535);
    assert(D.free(m, front.x, front.z));
    assert(!D.free(m, r.door.x, r.door.z));
    assert.equal(D.fit(m, { x: Infinity, z: 0 }), null);
    assert.equal(D.fit(m, null), null);
  }
});
test("A siege road shares exactly the courier turns; a chain cannot be set behind the front wheel", () => {
  for (const r of [plan(), plan(city)]) {
    const a = r.track;
    close(a.length, -D.start + (r.route.length - 1) * B.cell);
    for (const [k, i] of r.route.entries()) {
      const s = D.station(a, -D.start + k * B.cell);
      close(dist(s, D.point(i)), 0);
    }
    for (let d = 0; d < a.length; d += 0.083) {
      const p = D.station(a, d);
      assert(D.free(r.map, p.x, p.z, 1.03));
      const trap = D.cable(a, D.point(B.gate), d);
      if (!trap) continue;
      assert(trap.d >= d + 1.698);
      close(dist(trap, D.station(a, trap.d)), 0);
      assert(D.free(r.map, trap.x, trap.z, 0.51));
    }
    assert.equal(D.cable(a, r.door, a.length), null);
  }
});
test("A knockback, long click or high-speed shot cannot cross a sealed house, the pier rail or the shoreline", () => {
  const r = plan(),
    m = r.map;
  const p = { x: 0, z: -9 };
  D.move(m, p, 12, 1);
  close(p.x, 1.8 - 0.368);
  close(p.z, -8);
  assert(D.free(m, p.x, p.z));
  D.move(m, p, 0, -42);
  close(p.z, -14.98 + 0.368);
  D.move(m, p, -141, 0);
  close(p.x, -1.8 + 0.368);
  const q = { x: 0, z: B.cell };
  const wall = D.obstacle(m, q, { x: -43, z: q.z }, 0.015);
  assert(wall && wall.i === plot(7, 1) && wall.material === "wood");
  assert.equal(wall.nx, -1);
  D.move(m, q, -30, 2.31);
  close(q.x, -B.cell / 2 + 0.368);
  close(q.z, B.cell + 2.31);
  D.move(m, q, 0, 4.24);
  assert(D.free(m, q.x, q.z));
  for (let i = 0; i < 200; i++) {
    const a = i * 17.19;
    D.move(m, q, Math.sin(a) * 27, Math.cos(a) * 19);
    assert(D.free(m, q.x, q.z), "moved outside " + i);
  }
});
test("Line-of-sight steering rounds the last occupied corner to reach every walkable target, without a free teleport", () => {
  for (const r of [plan(), plan(city)]) {
    const m = r.map;
    for (const goal of m.reachable) {
      const p = D.point(goal),
        u = { x: 0, z: -7 };
      for (let i = 0; i < 430 && dist(u, p) > 0.003; i++) {
        const q = D.steer(m, u, p),
          d = dist(q, u);
        assert(d > 1e-6, "wedged on route to " + goal);
        const t = Math.min(1, 0.34 / d);
        D.move(m, u, t * (q.x - u.x), t * (q.z - u.z));
        assert(D.free(m, u.x, u.z));
      }
      close(dist(u, p), 0, 0.004);
    }
    assert(m.steps.size <= B.size + 1);
  }
});
test("An open north berth must have a route to the gate; sealing all exposed stations forces the entire convoy to the bridge", () => {
  const r = plan(),
    f = r.flank;
  assert(f && !B.land(f.i - B.width) && abs(f.x) >= 11.15 && r.map.seen[f.i]);
  assert.equal(f.walk[0], f.i);
  assert.equal(f.walk.at(-1), r.route.at(-1));
  assert(f.walk.length > 3);
  for (let j = 1; j < f.walk.length; j++) assert(B.options[f.walk[j - 1]].includes(f.walk[j]));
  const all = r.tiles.slice();
  for (const i of B.ground) {
    if (!B.land(i - B.width) && abs(D.point(i).x) > 10 && !r.net.cells[i])
      all.push({ at: i, k: 16, l: 1, r: 0, c: 0 });
  }
  const m = D.make(B.network(all));
  assert.equal(D.flank(m, r.route), null);
});
test("A real Home command walks inland, turns beside a road building and can be interrupted by manual movement", () => {
  const g = enter(city),
    goal = D.point(g.raid.route.at(-1));
  assert(R.rally(g));
  assert.equal(dist(g.target, goal), 0);
  const old = { x: g.h.x, z: g.h.z };
  g.step(0.02);
  assert(dist(old, g.h) < 0.35);
  g.direction(1, 0);
  assert(!g.target && !g.lock);
  g.direction(0, 0);
  assert(R.rally(g));
  for (let i = 0; i < 800 && dist(g.h, goal) > 0.22; i++) {
    g.step(0.02);
    assert(D.free(g.raid.map, g.h.x, g.h.z));
  }
  assert(dist(g.h, goal) < 0.23);
  g.home();
  assert(!R.rally(g));
});
