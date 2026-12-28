"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/flail");
const zero = { x: 0, z: 0 };
const approx = (x, y) => assert(Math.abs(x - y) < 1e-7, x + " versus " + y);

test("a fast head and a crossing foot can meet between two rendered frames", () => {
  const s = F.stroke(0, 0.2, 0.01, 1, (t) => ({ x: 10 * t - 5, y: 1, z: 0 }), 1);
  const a = { x: 0, z: -4.1 }, b = { x: 0, z: 3.9 };
  assert(F.touch(s, 0, 0.4, a, b) > 0.2);
  assert.equal(F.touch(s, 0, 0.4, a, a), -1);
  assert.equal(F.touch(s, 0, 0.19, a, b), -1);
  const t = F.touch(s, 0.2, 0.21, zero);
  approx(t, 0.2 + (5 - F.body.r - F.iron) / 1000);
  const p = F.pos(s, t);
  approx(p.x, -(F.body.r + F.iron));
  assert(F.source(s, t, zero).x < p.x);
});

test("the top of a capsule rejects a passing head but catches its descent", () => {
  const aim = { x: 0, z: 2 };
  const high = F.stroke(2, 0.1, 0.1, 1, (u) => ({ x: 0, z: 2 + u, y: 3 }), 1);
  assert.equal(F.touch(high, 0, 1, aim), -1);
  const drop = F.stroke(2, 0, 1, 1, (u) => ({ ...aim, y: 3 - 3 * u }), 1);
  approx(F.touch(drop, 0, 1, aim), (3 - F.body.high - F.body.r - F.iron) / 3);
  assert.equal(F.touch(drop, 0, 0.221, aim), -1);
  const [overhead] = F.plan(zero, 0, 2, 2, 1, 1, 1, false);
  const t = F.touch(overhead, 0, 2, aim);
  assert(t > 1.2 && t < overhead.end);
  assert.equal(F.touch(overhead, 0, 2, zero), -1);
});

test("every sweep leaves a pocket at the handle and a beat before the reverse", () => {
  for (const side of [-1, 1]) {
    const [out, back] = F.plan(zero, 0, 3.7, 1, side, 0.82, 1.135, true);
    for (const leg of [out, back]) {
      assert.equal(F.touch(leg, 0, 5, { x: 0, z: 1.52 }), -1);
      assert(F.touch(leg, 0, 5, { x: 0, z: 3.56 }) > 0);
    }
    assert(back.t - out.end > 0.4);
    assert.equal(Math.sign(out.points[0].x), Math.sign(back.points.at(-1).x));
    assert.equal(F.touch(back, out.end, back.t - 1e-5, back.points[0]), -1);
  }
});

test("the nearest upright drum stops a cast before the next one, independent of array order", () => {
  const legs = F.plan(zero, 0, 11.21, 0, 1, 0.72, 1, false);
  const front = { x: 0, z: 4.7 }, far = { x: 0, z: 9.4 };
  const a = F.catchAt(legs, [far, front]);
  assert.equal(a.post, front);
  assert.equal(a.leg, legs[0]);
  front.broken = true;
  const b = F.catchAt(legs, [front, far]);
  assert.equal(b.post, far);
  assert(b.t > a.t);
  far.broken = true;
  assert.equal(F.catchAt(legs, [far, front]), null);
});

test("continuous sweeps agree under arbitrary frame subdivision, moving targets included", () => {
  let seed = 413, intercepted = 0;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let j = 0; j < 1100; j++) {
    const kind = j % 3, r = [10, 4, 2][kind], sign = rand() < 0.5 ? -1 : 1;
    const a = rand() * Math.PI - Math.PI / 2;
    const legs = F.plan(zero, a, r, kind, sign, 1, 0.94, true);
    const l = legs[j % legs.length], base = F.pos(l, l.t + rand() * (l.end - l.t));
    const from = F.point(base, rand() * 6.28, rand() * 4.9);
    const to = F.point(base, rand() * 6.28, rand() * 4.9);
    const span = l.end + 0.214;
    const first = F.touch(l, 0, span, from, to);
    if (first >= 0) intercepted++;
    let split = -1;
    for (let i = 0; i < 31 && split < 0; i++) {
      const u = i / 31, v = (i + 1) / 31;
      split = F.touch(l, u * span, v * span, F.lerp(from, to, u), F.lerp(from, to, v));
    }
    approx(split, first);
  }
  assert(intercepted > 140 && intercepted < 850);
});
