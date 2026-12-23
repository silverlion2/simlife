"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/fabric");
function rig(cut = 0, w = 16, h = 10) {
  const rest = new Float32Array(3 * (w + 1) * (h + 1));
  for (let i = 0; i <= w; i++)
    for (let j = 0; j <= h; j++) {
      const k = (i / w) * 2 - 1,
        d = j / h,
        ix = 3 * (i + j * (w + 1));
      const trim =
        cut === 1
          ? Math.max(0, 0.59 - 1.51 * Math.abs(k))
          : cut === 2
            ? 0.112 + 0.141 * (i % 3 ? 1 : 0) + 0.076 * Math.abs(k)
            : 0;
      rest[ix] = k * 0.58 * (0.55 + 0.53 * Math.sqrt(d));
      rest[ix + 1] = 1.8 - d * (1.46 - 0.17 * Math.abs(k) - 0.14 * d * d * Math.abs(k)) + d * d * trim;
      rest[ix + 2] = -0.19 - 0.11 * Math.sin(Math.PI * d) - d * 0.44 + 0.049 * Math.sin(k * 13);
    }
  return { f: F.create(w, h, rest), rest };
}
const frame = (x = 0, z = 0, angle = 0) => [
  Math.cos(angle),
  0,
  -Math.sin(angle),
  0,
  0,
  1,
  0,
  0,
  Math.sin(angle),
  0,
  Math.cos(angle),
  0,
  x,
  0,
  z,
  1,
];
const still = frame(),
  none = [],
  ground = [0, 1, 0, 0.02];
const hem = (f, i = 0) => {
  let value = 0;
  for (let j = f.points.length - 3 * (f.width + 1); j < f.points.length; j += 3) value += f.points[j + i];
  return value / (f.width + 1);
};
function regular(f, rest, dt = 1 / 72, m = still) {
  F.step(f, dt, m, rest, none, ground);
}
test("a pinned collar holds while the hem swings against a turn then settles under its own weight", () => {
  for (let cut = 0; cut < 3; cut++) {
    const { f, rest } = rig(cut);
    for (let i = 0; i < 180; i++) regular(f, rest);
    const origin = hem(f);
    for (let n = 0; n < 7; n++) regular(f, rest, 1 / 72, frame(0, 0, -0.063));
    assert(hem(f) > origin + 0.091);
    assert.deepEqual(f.points.slice(0, f.first), rest.slice(0, f.first));
    for (let n = 0; n < 298; n++) regular(f, rest);
    assert(Math.abs(hem(f) - origin) < 0.009);
    assert(f.points.every(Number.isFinite));
  }
});
test("a blow bends cloth in the direction of impact without altering its pattern or advancing on hit stop", () => {
  const { f: a, rest } = rig(),
    { f: b } = rig(),
    copy = rest.slice();
  F.impulse(a, 1, -0.71, 1.27);
  F.impulse(b, -1, -0.71, 1.27);
  F.step(a, 0, frame(0.4), rest, none, ground);
  assert.deepEqual(a.points, rest);
  for (let i = 0; i < 7; i++) {
    regular(a, rest);
    regular(b, rest);
  }
  assert(hem(a) - hem(b) > 0.11);
  assert(a.shock.every((n) => n === 0));
  assert.deepEqual(rest, copy);
  F.reset(a, rest);
  assert.deepEqual(a.points, rest);
  assert(a.velocity.every((n) => n === 0));
});
test("dashes, sudden stops and variable frame intervals retain finite cloth, intact seams and ground clearance", () => {
  for (let i = 0; i < 3; i++) {
    const { f, rest } = rig(i);
    let stretch = 0;
    for (let j = 0; j < 205; j++) {
      const dt = [1 / 144, 1 / 90, 1 / 48, 1 / 60][j % 4];
      if (j % 71 === 29) F.impulse(f, 1, -0.3, 1.8);
      regular(
        f,
        rest,
        dt,
        frame((j % 89 < 24 ? -4 : 0) * dt, j % 78 < 16 ? -0.138 : 0, j % 104 < 7 ? 0.054 : 0),
      );
      assert(
        f.points.every((n, k) => Number.isFinite(n) && Math.abs(n) < 3.81 && (k % 3 !== 1 || n >= 0.019)),
      );
      for (let k = f.first; k < f.points.length; k += 3) {
        const p = k - f.first;
        const dist = (x) => Math.hypot(x[p] - x[k], x[p + 1] - x[k + 1], x[p + 2] - x[k + 2]);
        stretch = Math.max(stretch, dist(f.points) / dist(rest));
      }
    }
    assert(stretch < 1.071, "vertical seam overextended " + stretch);
  }
});
test("a shin or wrist presses the hanging panel outward without unpinning its collar", () => {
  const { f, rest } = rig();
  const skin = new Float32Array(8);
  F.capsule(skin, 0, { x: 0, y: 1.24, z: -0.41 }, { x: 0, y: 0.28, z: -0.41 }, 0.231);
  for (let i = 0; i < 90; i++) F.step(f, 1 / 72, still, rest, skin, ground);
  for (let i = f.first; i < f.points.length; i += 3) {
    const x = f.points[i],
      y = f.points[i + 1],
      z = f.points[i + 2];
    assert(Math.hypot(x, y - Math.min(1.24, Math.max(0.28, y)), z + 0.41) > 0.2309);
  }
  assert.deepEqual(f.points.slice(0, f.first), rest.slice(0, f.first));
});
