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

// Exponential travel in the physics solver. A hit has no walk cycle.
const P = require("../../js/frost/physics");
function shoveFixture(speed, yaw, hz, scale = 1, angle = 0, stop = Infinity) {
  const g = F.create(),
    u = unit();
  u.angle = angle;
  const hx = Math.sin(angle + yaw),
    hz0 = Math.cos(angle + yaw);
  F.advance(g, u, 0, scale);
  const stamps = [],
    scuffs = [];
  let planted = false,
    excursion = 0,
    lag = 0,
    phase = -1;
  for (let i = 1; i <= hz; i++) {
    const t = i / hz,
      v = speed * Math.exp(-t * P.drag);
    const dist = Math.min(stop, (speed - v) / P.drag);
    const prev = g.feet.map((f) => ({ ...f }));
    u.x = dist * scale * hx;
    u.z = dist * scale * hz0;
    u.knockX = dist >= stop ? 0 : v * hx * scale;
    u.knockZ = dist >= stop ? 0 : v * hz0 * scale;
    F.advance(g, u, t, scale);
    const down = g.feet.filter((f) => f.down);
    assert(down.length >= 1, "airborne pair");
    if (g.catch) {
      phase = Math.max(phase, i);
      for (const [j, f] of g.feet.entries()) {
        excursion = Math.max(excursion, f.clearance);
        const old = prev[j];
        assert(f.x * f.d >= 0.094 && Math.abs(f.z) < 0.49, "support crosses the hips");
        lag = Math.max(lag, Math.hypot(f.x - old.x, f.z - old.z));
        if (!f.down) continue;
        assert(f.locked && !f.clearance);
        if (t < 0.06 && old.down && Math.hypot(f.stampX - old.stampX, f.stampZ - old.stampZ) < 1e-7)
          planted = true;
        const x = u.x + scale * (f.x * Math.cos(angle) + f.z * Math.sin(angle));
        const z = u.z + scale * (f.z * Math.cos(angle) - f.x * Math.sin(angle));
        assert(Math.hypot(x - f.stampX, z - f.stampZ) < 1e-7);
      }
    }
    for (const [j, f] of g.feet.entries()) {
      if (f.kind === "plant" && f.strike) stamps.push([f.d, t, f.strike]);
      if (!f.scuff) continue;
      const a = f.scuff;
      assert(f.locked && f.down && a.speed > 0 && a.id === 1);
      assert(Math.hypot(a.x - prev[j].stampX, a.z - prev[j].stampZ) < 1e-7);
      assert(Math.hypot(a.x + a.dx - f.stampX, a.z + a.dz - f.stampZ) < 1e-7);
      assert(a.dx * hx + a.dz * hz0 > 0);
      scuffs.push(Math.hypot(a.dx, a.dz) / scale);
    }
  }
  assert(!g.catch && g.feet.every((f) => f.down && f.locked));
  return { planted, excursion, stamps, lag, phase, steps: g.steps, skid: scuffs.reduce((a, b) => a + b, 0) };
}
test("a heavy check lifts the falling-side boot, drags the support only at full reach, then plants twice", () => {
  for (const [yaw, first] of [
    [0, -1],
    [Math.PI, 1],
    [Math.PI / 2, 1],
    [-Math.PI / 2, -1],
    [2.133, 1],
    [-1.998, -1],
  ]) {
    for (const hz of [24, 30, 60, 120, 165]) {
      const k = shoveFixture(13.8, yaw, hz, 1.317, 2.411);
      assert.deepEqual(
        k.stamps.map((v) => v[0]),
        [first, -first],
      );
      assert.equal(k.steps, 2);
      assert(k.stamps[0][2] > k.stamps[1][2] && k.excursion > 0.135);
      assert(k.skid > 0.43 && k.skid < 0.94, "skid " + k.skid + " yaw " + yaw + " at " + hz);
      assert(k.stamps[0][1] >= 0.18 && k.stamps[1][1] < 0.399);
      if (hz >= 120) assert(k.planted && k.lag < 0.119);
    }
  }
});
test("a small shove or blocked impulse cannot stamp or score the surface", () => {
  const soft = shoveFixture(1.457, 0.013, 60),
    wall = shoveFixture(14, Math.PI, 60, 1, 0.627, 0.009);
  for (const k of [soft, wall]) assert(!k.skid && !k.stamps.length && k.phase < 0);
  const stop = shoveFixture(12.5, Math.PI, 120, 1, 1.331, 0.14);
  assert(!stop.skid && stop.steps === 2);
  const check = shoveFixture(5.2, Math.PI, 60);
  assert.equal(check.steps, 1);
});
