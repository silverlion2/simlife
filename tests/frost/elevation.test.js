"use strict";
// Exercise the same triangulation as a road patch. This reference shoots
// at each face inside the ray's bounding box; no grid traversal is shared
// with the fast picker.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const E = require("../../js/frost/elevation");
const R = require("../../js/frost/reach");
const { floor, ceil, min, max, hypot, abs } = Math;
const { y } = E;
function reference(o, d, length) {
  let best = Infinity;
  const tx = o.x + length * d.x,
    tz = o.z + length * d.z;
  for (let i = floor(min(o.x, tx)); i <= floor(max(o.x, tx)); i++) {
    for (let j = floor(min(o.z, tz)); j <= floor(max(o.z, tz)); j++) {
      const a = y(i, j),
        b = y(i + 1, j),
        c = y(i, j + 1),
        e = y(i + 1, j + 1);
      for (let side = 0; side < 2; side++) {
        const u = side ? e - c : b - a,
          v = side ? c - a : e - b;
        const approach = u * d.x + v * d.z - d.y;
        if (approach <= 0) continue;
        const t = (o.y - a - u * (o.x - i) - v * (o.z - j)) / approach;
        if (t < 0 || t >= best || t > length) continue;
        const x = o.x + t * d.x - i,
          z = o.z + t * d.z - j;
        if (min(x, z) < -1e-9 || max(x, z) > 1 + 1e-9) continue;
        if (side ? z >= x - 1e-9 : x >= z - 1e-9) best = t;
      }
    }
  }
  return Number.isFinite(best) ? { x: o.x + d.x * best, z: o.z + d.z * best } : null;
}

test("the survey stays continuous through every bridge, shingle, tile edge and summit", () => {
  const field = E.field();
  const { values, width, height, x0, z0 } = field;
  assert.equal(E.field().values, values, "shared by meshes, cameras and separate quality levels");
  assert.equal(values.length, width * height);
  assert.ok(values.byteLength < 256 * 1024);
  let peak = 0,
    grade = 0,
    bridge = 0,
    coast = 0;
  for (let z = -z0; z <= z0; z += 0.5) {
    for (let x = -x0; x <= x0; x += 0.5) {
      const h = y(x, z),
        b = y(x + 0.5, z),
        c = y(x, z + 0.5),
        e = y(x + 0.5, z + 0.5);
      assert.ok(h >= 0 && Number.isFinite(h));
      if (Number.isInteger(x) && Number.isInteger(z)) assert.equal(h, values[x + x0 + (z + z0) * width]);
      peak = max(peak, h);
      grade = max(grade, 2 * hypot(h - b, b - e), 2 * hypot(h - c, c - e));
      if (R.bridge(x, z, -0.43)) {
        assert.equal(h, 0);
        bridge++;
      }
      if (R.water(x, z) <= 0.46) {
        assert.equal(h, 0);
        coast++;
      }
    }
  }
  assert.ok(bridge > 1500 && coast > 50000);
  assert.ok(peak > 4.4 && peak < 5);
  assert.ok(grade < 0.21);
  assert.equal(y(0, 62), 0);
  assert.equal(y(1e9, -1e7), 0);
});
test("the exact cursor agrees with independent triangle intersections, even uphill or across a valley", () => {
  let seed = 0xf5ca1;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  let blocked = 0,
    hits = 0,
    uphill = 0;
  for (let i = 0; i < 2200; i++) {
    const x = i % 9 ? random() * 234 - 117 : (i % 7) - 63,
      z = i % 11 ? random() * 204 - 102 : (i % 9) - 4;
    const low = i % 2;
    const h = y(x, z) + (low ? 0.06 + random() : 2 + random() * 8);
    const dx = i % 13 === 0 ? 0 : random() - 0.5,
      dz = i % 7 === 0 ? dx : i % 5 === 0 ? 0 : random() - 0.5;
    const dy = low ? 0.11 * random() - 0.08 : -0.06 - random();
    const l = hypot(dx, dy, dz);
    const d = { x: dx / l, y: dy / l, z: dz / l },
      o = { x, y: h, z };
    const datum = random() * 5;
    const limit = 18 + random() * 36;
    const predicted = reference(o, d, limit);
    const actual = E.cast({ x, y: h - datum, z }, d, datum, limit);
    if (!predicted) {
      assert.equal(actual, null);
      continue;
    }
    assert.ok(actual);
    hits++;
    if (dy > 0) uphill++;
    if (y(actual.x, actual.z) > h + 0.024) blocked++;
    const error = hypot(predicted.x - actual.x, predicted.z - actual.z);
    assert.ok(error < 1e-7, `unexpected displacement ${error} at ${x}/${z}`);
  }
  assert.ok(hits > 850 && uphill > 30 && blocked > 15);
});
test("integer diagonals, horizon, overhead sight, malformed rays and a clipped far plane", () => {
  for (const sign of [-1, 1]) {
    const o = { x: -70, y: 7, z: -49 };
    const d = { x: sign * 0.5, y: -Math.SQRT1_2, z: sign * 0.5 };
    const hit = E.cast(o, d),
      expected = reference(o, d, 16);
    assert.ok(hit && expected && abs(hit.x - expected.x) < 1e-8 && abs(hit.z - expected.z) < 1e-8);
    assert.equal(E.cast(o, d, 0, 1), null);
    assert.deepEqual(E.cast(o, { x: 0, y: -1, z: 0 }), { x: o.x, z: o.z });
    assert.equal(E.cast(o, { x: sign, y: 0, z: 0 }), null);
    assert.equal(E.cast(o, { x: NaN, y: -1, z: 0 }), null);
    assert.equal(E.cast({ ...o, y: -1 }, d), null);
  }
});
