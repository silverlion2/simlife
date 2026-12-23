"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/footwork");
const unit = () => ({ x: 0, z: 0, angle: 0, walk: 0, dash: 0, combo: 0, swing: 0 });
function run(dir, speed, hz, scale = 1) {
  const h = unit(),
    g = F.create();
  F.advance(g, h, 0, scale);
  let last = g.feet.map((f) => ({ ...f })),
    lift = 0,
    pitched = false,
    contacts = 0;
  for (let i = 1; i <= hz * 3; i++) {
    h.walk += 12 / hz;
    h.z += (speed * scale * Math.cos(dir)) / hz;
    h.x += (speed * scale * Math.sin(dir)) / hz;
    F.advance(g, h, i / hz, scale);
    for (const [j, f] of g.feet.entries()) {
      lift = Math.max(f.clearance, lift);
      if (f.pitch > 0.36) pitched = true;
      assert.ok(f.x * f.d > 0.08 && Math.abs(f.z) < 0.621 && Number.isFinite(f.turn));
      assert(f.clearance >= 0 && f.clearance < 0.341);
      if (!f.down) continue;
      assert(f.locked && f.clearance === 0);
      const old = last[j];
      if (i > 2 && old.down && hz >= 48) {
        assert.equal(f.stampX, old.stampX, "support foot slid sideways");
        assert.equal(f.stampZ, old.stampZ, "support foot slid in depth");
        contacts++;
      }
      assert(Math.abs(h.x + f.x * scale - f.stampX) < 0.0001);
      assert(Math.abs(h.z + f.z * scale - f.stampZ) < 0.0001);
    }
    last = g.feet.map((f) => ({ ...f }));
  }
  return { lift, contacts, pitched, n: g.steps };
}
test("walk, backpedal, sidestep and diagonal steps land once, with an immobile world-space contact", () => {
  for (const speed of [1, 2.6, 6.1, 9.6]) {
    for (const dir of [0, Math.PI / 2, Math.PI, Math.PI / 4]) {
      const { lift, contacts, n } = run(dir, speed, 72);
      assert(lift > 0.074 && contacts > 12 && n > 3 && n < 24);
    }
  }
});
test("footfalls and clearance follow displacement across world scales and frame rates", () => {
  const a = run(0, 6.1, 120, 1.68),
    b = run(0, 6.1, 48, 0.91);
  assert(Math.abs(a.n - b.n) <= 1 && Math.abs(a.lift - b.lift) < 0.015 && a.pitched && b.pitched);
  assert(run(0, 2, 60).n < b.n);
});
test("holding movement against a wall, teleport, idle turn and hit stop do not generate repeated heel strikes", () => {
  const h = unit(),
    g = F.create();
  F.advance(g, h, 0);
  for (let i = 1; i <= 222; i++) {
    h.walk += 0.2;
    F.advance(g, h, i / 60);
  }
  assert.equal(g.steps, 0);
  assert.equal(g.run, 0);
  h.z = 52;
  h.angle = -2.5;
  F.advance(g, h, 4.3);
  assert.equal(g.steps, 0);
  for (let i = 1; i <= 60; i++) F.advance(g, h, 4.3);
  assert.equal(g.freeze, true);
  const p = JSON.stringify(g);
  F.advance(g, h, 4.3);
  assert.equal(p, JSON.stringify(g));
  h.angle = 2.84;
  for (let i = 1; i <= 145; i++) F.advance(g, h, 4.3 + i / 80);
  assert(g.steps <= 2 && g.feet.every((q) => q.down && q.locked));
});
test("a dash releases both anchors and braces on landing, the front knee leads a stationary heavy strike", () => {
  const h = unit(),
    g = F.create();
  F.advance(g, h, 0);
  const land = [];
  for (let i = 1; i <= 128; i++) {
    h.dash = Math.max(0, 0.18 - i / 80);
    if (h.dash) h.z += 0.275;
    F.advance(g, h, i / 80);
    if (h.dash) assert(g.feet.every((q) => !q.locked && q.clearance > 0.04));
    for (const f of g.feet) if (f.strike && f.kind === "land") land.push(f.d);
  }
  assert.deepEqual(land.sort(), [-1, 1]);
  h.combo = 2;
  for (let i = 1; i <= 13; i++) {
    h.swing = 0.32 - i / 80;
    F.advance(g, h, (128 + i) / 80);
  }
  assert(g.feet[0].z - g.feet[1].z > 0.281);
});
