"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const R = require("../../js/frost/rhythm");

function drive(weapon = 0) {
  const hits = [];
  const g = new F.World(
    F.initial(1),
    (n, e) => {
      if (n === "nock" || n === "backswing") hits.push({ clock: g.time, dash: g.h.dash, combo: e.combo });
    },
    () => 0.5
  );
  if (weapon) assert(A.refit(g, 0, weapon, 0));
  assert(D.practice(g, 0, 0));
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  Object.assign(g.enemies[0], { x: 0, z: 5.7, hp: 100000, max: 100000 });
  g.direction(0, 1);
  g.use(4);
  g.direction(0, 0);
  assert.equal(g.h.dash, 0.18);
  const tick = (dt = 1 / 60, rate = 1) => {
    if (rate) g.step(dt * rate);
    R.tick(g, dt, dt * rate);
  };
  const time = (target, dt = 1 / 60) => {
    while (g.time < target - 1e-8) tick(Math.min(target - g.time, dt));
  };
  return { g, tick, time, hits };
}
test("tap once on the last step of a dodge with every grip at 24–165 Hz, hold the pose until the whole distance clears", () => {
  for (let weapon = 0; weapon < 7; weapon++)
    for (const hz of [24, 30, 50, 60, 90, 120, 144, 165]) {
      const { g, tick, hits, time } = drive(weapon);
      const dt = 1 / hz;
      time(0.061, dt);
      const s = structuredClone(g.s);
      assert(R.read(g) === null);
      for (let j = 0; j < 3; j++) R.strike(g, null, true);
      assert.equal(g.combo <= 0, true);
      assert.deepEqual(g.s, s);
      assert.equal(g.h.cd[0], 0);
      assert.equal(hits.length, 0);
      for (let i = 0; i < 40; i++) tick(dt, 0);
      const q = R.read(g);
      assert(q && q.held && q.stage === 0 && q.next === 1 && !q.ready);
      time(0.41, dt);
      assert.equal(hits.length, 1, weapon + "/" + hz);
      assert(hits[0].clock >= 0.18 - 1e-9 && hits[0].clock <= 0.18 + dt + 1e-9);
      assert.equal(hits[0].dash, 0);
      assert.equal(R.read(g).stage, 1);
      assert(!R.read(g).held);
      assert(Math.abs(g.h.z - 3.96) < 0.00001, g.h.z);
    }
});
test("128 ms is inclusive without allowing an attack a microsecond early", () => {
  for (const dt of [0.052, 0.18 - R.advance, 0.051999, 0.052001]) {
    const { g, time, hits } = drive();
    time(dt, 0.013);
    R.strike(g, null, true);
    assert.equal(!!R.read(g)?.held, dt >= 0.052 - 1e-14, String(dt));
    time(0.36);
    assert.equal(hits.length, Number(dt >= 0.052 - 1e-14));
  }
});
test("the press waits for the slower recovery without granting combo time, reach or a fresh pursuit order", () => {
  for (const cd of [0, 0.085, 0.195, 0.228, 0.34]) {
    const { g, hits, time } = drive();
    g.h.cd[0] = cd;
    time(0.101);
    R.strike(g, null, true);
    const accepted = cd <= 0.101 + R.advance;
    time(0.179);
    assert.equal(hits.length, 0);
    time(0.48);
    assert.equal(hits.length, +accepted);
    if (accepted) assert(hits[0].clock >= Math.max(cd, 0.18) - 1e-8);
  }
  const { g, hits, time } = drive();
  time(0.105);
  R.strike(g, null, true);
  g.enemies[0].z = 9.77;
  time(0.199);
  assert.equal(hits.length, 0);
  assert.equal(g.lock, g.enemies[0]);
  assert.equal(g.target, g.enemies[0]);
  assert.equal(R.read(g), null);
});
test("a quick tap from an earlier render is checked at key-down and time in hit-stop never opens this window", () => {
  for (const { phases, delay, want } of [
    {
      phases: [
        [0.018, 1],
        [0.021, 1],
        [0.019, 1],
      ],
      delay: 0.057,
      want: 1,
    },
    {
      phases: [
        [0.018, 1],
        [0.021, 1],
        [0.019, 1],
      ],
      delay: 0.041,
      want: 0,
    },
    {
      phases: [
        [0.02, 1],
        [0.02, 0],
        [0.02, 1],
      ],
      delay: 0.058,
      want: 0,
    },
    {
      phases: [
        [0.03, 0.25],
        [0.03, 0.25],
      ],
      delay: 0.059,
      want: 0,
    },
  ]) {
    const { g, hits, tick, time } = drive();
    R.strike(g, null, true, delay);
    assert(!R.read(g)?.held);
    for (const [dt, rate] of phases) tick(dt, rate);
    assert.equal(!!R.read(g)?.held, !!want);
    time(0.38);
    assert.equal(hits.length, want);
  }
});
test("held input cannot manufacture taps, and cancellation, swapping, transport and end states still win", () => {
  for (const change of [
    (g) => R.clear(g),
    (g) => (g.h = { ...g.h }),
    (g) => (g.s.equip[0] = { ...g.s.equip[0] }),
    (g) => (g.art.change = {}),
    (g) => (g.art.guard = 0.2),
    (g) => (g.result = "victory"),
    (g) => (g.h.hp = 0),
    (g) => (g.range = { skiff: {} }),
    (g) => (g.range = { scout: {} }),
    (g) => (g.moot = { draft: [] }),
    (g) => (g.practice.shooting = {}),
    (g) => (g.time += 3),
  ]) {
    const { g, time, hits } = drive();
    time(0.101);
    R.strike(g, null, true);
    assert(R.read(g).held);
    change(g);
    assert(!R.tick(g));
    assert(!R.read(g)?.held);
    assert.equal(hits.length, 0);
  }
  for (const [dt, early] of [
    [0.084, false],
    [0.031, true],
    [0.051999, true],
  ]) {
    const { g, time, hits } = drive();
    time(dt);
    R.strike(g, null, early);
    assert(!R.read(g)?.held);
    time(0.37);
    assert.equal(hits.length, 0);
  }
});
test("a tap with the bow retains the aimed point, but a delayed held repeat cannot replace it or fire twice", () => {
  const { g, time, hits } = drive(3);
  time(0.13);
  const point = { x: 13, z: 3.96 };
  R.strike(g, point, true);
  point.x = -13;
  R.strike(g, point, false);
  time(0.196);
  assert.equal(hits.length, 1);
  assert(g.h.dash === 0 && g.h.cd[0] > 0);
  assert(Math.sin(g.h.angle) > 0.95);
  time(0.41);
  assert.equal(hits.length, 1);
});
