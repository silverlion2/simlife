"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const T = require("../../js/frost/tiller");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const B = require("../../js/frost/ballistics");
const C = A.fletching;

test("the two horns close under tension without stretching the served cord", () => {
  const [x, y, z] = T.cordMarker;
  const rest = T.ties({ x, y: 0, z });
  assert.equal(rest[0], y);
  assert.equal(rest[1], z);
  let last = y;
  for (let i = 0; i <= 512; i++) {
    const at = { x: -0.079, y: 0.147, z: -0.369 - (i * 0.465) / 512 };
    const [h, d] = T.ties(at);
    const length = Math.hypot(at.x, h - at.y, d - at.z) + Math.hypot(at.x, h + at.y, d - at.z);
    assert(Math.abs(length - 2 * y) < 1e-7);
    assert(h < last && h > 0.972);
    last = h;
    assert(d < z && d > -0.47);
  }
  assert(last < 0.973);
});
test("a decorated bow bends about its grip without sharing deformed arrays with another actor", () => {
  const line = { position: { z: -0.361 } },
    bow = { userData: { lines: [line] } };
  const p = new Float32Array([0.08, 1.043, -0.361, 0, -1.043, -0.361, 0, 0.1, 0.196]);
  const n = new Float32Array([0, 1, 0, 0, -1, 0, 0, 0, 1]);
  const part = { joint: bow, p, n },
    other = { joint: {}, p, n };
  const refresh = T.bind(bow, [part, other]);
  let check;
  for (let iteration = 0; iteration < 128; iteration++) {
    const [y, z] = T.ties({ x: -0.079, y: 0.147, z: -0.834 });
    line.position.z = z;
    refresh();
    assert(Math.abs(part.p[1] - y) < 1e-6);
    assert(Math.abs(part.p[4] + y) < 1e-6);
    assert(Math.abs(part.p[5] - z) < 1e-6);
    assert.equal(part.p[0], p[0]);
    assert.deepEqual(part.p.slice(6), p.slice(6));
    assert.deepEqual(part.n.slice(6), n.slice(6));
    assert.equal(part.n[2], part.n[5]);
    assert(part.n[2] < -0.19);
    assert(Math.abs(Math.hypot(...part.n.slice(0, 3)) - 1) < 0.00002);
    assert.notEqual(part.p, p);
    assert.equal(other.p, p);
    assert.equal(other.n, n);
    if (!check) check = part.p.slice();
    assert.deepEqual(part.p, check);
    line.position.z = -0.361;
    refresh();
    assert.equal(part.p, p);
    assert.equal(part.n, n);
  }
});
function fixture(id) {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.87,
  );
  assert(A.refit(g, 0, 3, 2));
  if (id) {
    g.s.stock = g.s.stock.map((n) => n + 20);
    assert(A.temper(g, 0, "head", id));
  }
  assert(D.practice(g, 0, 1));
  g.intro = 0;
  // Use a clear lane so an immediate strike cannot consume the shaft.
  g.enemies.length = 0;
  Object.assign(g.h, { x: 0, z: 0, angle: 0, swing: 0, cast: 0, combo: 0 });
  return g;
}
test("a sub-frame release keeps the flight, nock and tangent on one clock", () => {
  for (const frame of [12, 24, 30, 60, 90, 120, 240])
    for (const head of [0, 1, 2, 3, 4]) {
      const g = fixture(head);
      const v = g.art.volley;
      B.draw(g, 3, { x: 0.34, z: 8.9 }, 12);
      const wind = v.draw.span,
        dt = 1 / frame;
      let total = 0;
      while (v.draw) {
        total += dt;
        B.step(g, dt);
      }
      assert(Math.abs(v.snap.age - (total - wind)) < 1e-7);
      const central = v.flying[0];
      assert.equal(central.head, head);
      const s = B.recovery(g);
      const pitch = Math.atan(B.slope(central.t, central.speed, central));
      assert(Math.abs(s.age + C.lead / central.speed - central.t) < 1e-7);
      assert(Math.abs(s.tail.y - (B.height(3, central.t, central) + C.shaft * Math.sin(pitch))) < 1e-7);
      assert(Math.abs(s.tail.z - (central.t * central.speed + C.nose - C.shaft * Math.cos(pitch))) < 1e-7);
      B.step(g, 0.32);
      assert.equal(v.snap, null);
      assert.equal(B.recovery(g), null);
    }
});
test("a second draw, guard and dodge each interrupt residual bow vibration", () => {
  for (const interrupt of [
    (g) => B.draw(g, 3, { x: 0, z: 8 }, 9),
    (g) => D.guard(g, { x: 0, z: 8 }),
    (g) => g.use(4),
    (g) => D.wind(g, { x: 0, z: 8 }),
  ]) {
    const g = fixture(1);
    B.draw(g, 3, { x: 0, z: 8 }, 9);
    B.step(g, g.art.volley.draw.span + 0.01);
    assert(D.pose(g).bowSnap);
    interrupt(g);
    assert.equal(g.art.volley.snap, null);
    assert(!D.pose(g).bowSnap);
  }
});
