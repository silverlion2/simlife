"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const feet = require("../../js/frost/footwork");

// The visual solver reads a world sample. Advancing this sample must
// never move the character, even on the frame that releases a heel.
function fixture(hz, speed, scale = 1, paved = false) {
  const g = feet.create();
  const u = { x: 0, z: 0, angle: 0, walk: 0, swing: 0 };
  let n = 0;
  feet.advance(g, u, 0, scale, paved);
  function tick(moving = true) {
    if (moving) {
      u.walk += 12 / hz;
      u.x += speed * scale * Math.sin(u.angle) / hz;
      u.z += speed * scale * Math.cos(u.angle) / hz;
    }
    feet.advance(g, u, ++n / hz, scale, paved);
    for (const k of ["launch", "brake", "push", "absorb", "stanceLoad"])
      assert(g[k] >= (k === "stanceLoad" ? -1 : 0) && g[k] <= 1, k + " outside its range");
  }
  return { g, u, tick };
}

test("first push, loaded knee and toe-off follow the contact on either side at sprint speed", () => {
  for (const hz of [24, 30, 60, 120, 165]) {
    const { g, tick } = fixture(hz, 6.16, 1.32);
    const origin = g.feet[0].stampZ;
    let launch = 0, load = 0, toe = 0, stamped = 0;
    for (let n = 1; n <= hz * 2; n++) {
      tick();
      if (n / hz < 0.066) {
        assert(g.feet[0].down && !g.feet[1].down && g.stanceLoad > 0);
        assert.equal(g.feet[0].stampZ, origin);
      }
      if (n / hz < 0.1) launch = Math.max(launch, g.launch);
      if (n / hz > 0.23) assert.equal(g.launch, 0);
      if (n / hz < 0.26) continue;
      for (const f of g.feet) {
        if (f.strike) stamped++;
        if (!f.down) continue;
        if (g.absorb > 0.72) {
          assert(f.d * g.stanceLoad < -0.62);
          assert(g.drop > 0.121 && g.push < 0.21, "impact precedes extension");
          load++;
        }
        if (g.push > 0.719) {
          assert(f.pitch > 0.216 && g.absorb < 0.36, "support should roll over the toe");
          toe++;
        }
      }
    }
    assert(launch > 0.72 && load >= 3 && toe >= 3 && stamped >= 7, [hz, launch, load, toe, stamped]);
  }
});

test("braking throughout a cycle keeps a loaded shoe fixed and catches a flight one boot at a time", () => {
  for (const hz of [24, 30, 60, 120, 165]) for (const speed of [1.37, 2.36, 6.16, 9.6]) {
    let inFlight = 0;
    for (let j = 0; j < 17; j++) {
      const { g, u, tick } = fixture(hz, speed, 0.91);
      for (let n = 0; n < Math.round((0.48 + j * 0.022) * hz); n++) tick();
      const stop = { ...u };
      const starts = g.feet.map((f) => f.down && [f.stampX, f.stampZ]);
      if (!starts.some(Boolean)) inFlight++;
      const settled = new Set();
      let brake = 0;
      for (let n = 1; n <= hz * 0.45; n++) {
        tick(false);
        brake = Math.max(brake, g.brake);
        if (n / hz >= 0.045) assert(g.feet.some((f) => f.down), "late first support");
        if (n / hz >= 0.2) assert(g.feet.every((f) => f.down), "late second support");
        assert(g.feet.filter((f) => f.strike).length <= 1, "double stomp");
        for (const [index, f] of g.feet.entries()) {
          if (f.strike) {
            assert(f.down && f.kind === "plant" && !settled.has(f.d));
            settled.add(f.d);
          }
          if (starts[index]) {
            assert(f.down && f.locked);
            assert.equal(f.stampX, starts[index][0]);
            assert.equal(f.stampZ, starts[index][1]);
          }
          if (f.down && !starts[index]) starts[index] = [f.stampX, f.stampZ];
        }
      }
      assert(brake > Math.min(speed / 8, 0.81));
      assert.equal(g.brake, 0);
      assert.deepEqual(u, stop);
    }
    if (speed > 6) assert(inFlight >= 2, "exercise both boots in flight");
  }
});

test("cutback transfers weight, freezes exactly and yields to a dash or teleport", () => {
  for (const angle of [Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) for (const hz of [30, 60, 144]) {
    const { u, g, tick } = fixture(hz, 2.36);
    for (let n = 0; n < Math.round(0.9 * hz); n++) tick();
    u.angle = angle;
    const start = g.t;
    let landed = 0, peak = 0;
    for (let n = 0; n <= 0.19 * hz; n++) {
      tick();
      if (g.feet.some((f) => f.strike)) landed++;
      peak = Math.max(peak, g.brake);
      const old = g.feet.map((f) => [f.x, f.z, f.pitch, f.clearance]);
      feet.advance(g, u, g.t);
      assert(g.freeze && g.feet.every((f) => !f.strike));
      assert.deepEqual(g.feet.map((f) => [f.x, f.z, f.pitch, f.clearance]), old);
      if (g.t - start > 0.11) assert.equal(landed, 1);
    }
    assert(peak > 0.315);
    tick(false);
    u.dash = 0.17;
    tick();
    assert.equal(g.brake, 0);
    assert(g.feet.every((f) => !f.down && !f.locked));
    u.dash = 0;
    u.x += 47;
    tick(false);
    assert.equal(g.launch + g.brake + g.absorb + g.push + g.stanceLoad, 0);
    assert(g.feet.every((f) => !f.strike && f.down && f.locked));
  }
});

test("a short recovery step clears the planted leg, then returns to cadence outside town", () => {
  for (const hz of [24, 30, 60, 120, 165]) {
    for (const paved of [false, true]) {
      const { g, u, tick } = fixture(hz, 2.36, 1, paved);
      for (let n = 0; n < Math.round(hz * 0.8); n++) tick();
      u.angle = Math.PI / 2;
      const hits = [];
      for (let n = 1; n <= hz * 1.2; n++) {
        tick();
        for (const f of g.feet) {
          if (!f.strike) continue;
          assert(f.down && f.locked);
          assert.notEqual(hits.at(-1)?.side, f.d);
          hits.push({ side: f.d, time: n / hz });
        }
      }
      assert(hits.length >= 4);
      const follow = hits[1].time - hits[0].time;
      const stride = hits[3].time - hits[2].time;
      assert(stride > 0.26 && stride < 0.36, "failed to resume the walk");
      if (paved) assert(Math.abs(follow - stride) <= 1.01 / hz, "cut across a stair");
      else assert(follow > 0.115 && follow < 0.19, "late or duplicated corrective contact");
      assert.equal(g.shortStep, 0);
    }
  }
});

test("repeated reversals cannot continually postpone the incoming foot", () => {
  for (const hz of [30, 60, 144]) {
    const { g, u, tick } = fixture(hz, 4.5);
    let air = 0;
    for (let n = 1; n <= hz * 2; n++) {
      u.angle = Math.floor(24 * n / hz) % 2 ? Math.PI : 0;
      tick();
      air = g.feet.some((f) => f.down) ? 0 : air + 1;
      assert(air / hz < 0.104, "held in the air by repeated retargets");
    }
    assert(g.steps >= 7 && g.steps <= 19, "held or duplicated contacts");
  }
});
