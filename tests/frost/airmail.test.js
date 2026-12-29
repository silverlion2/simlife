"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/airmail");
const tick = 1 / A.hz;
const zones = [0, 1, 2];

// A real input surface only. Follow the next visible hoop; brake based on
// current velocity. Tap J once when the visible sentry's cue is lit.
function fly(zone, hard, keys, rate = 60, novice = false) {
  const a = A.create(zone, hard),
    pressed = new Set();
  let aim = 360,
    axis = 0;
  for (let i = 0; i < rate * (a.duration + 1) && !a.end; i++) {
    if (!novice || i % (rate / 4) === 0) {
      const gate = a.objects.find((o) => o.visible && !o.done && o.kind === "ring");
      if (gate && gate.eta <= 1.55) aim = gate.y + (novice ? 30 * Math.sin(i * 0.31) : 0);
      const diff = aim - a.bird.y - a.bird.vy * 0.065;
      axis = keys && Math.abs(diff) > 15 ? Math.sign(diff) : 0;
    }
    const threat =
      !novice && a.objects.find((o) => o.visible && o.open && o.eta <= 0.36 && !pressed.has(o.id));
    if (threat) pressed.add(threat.id);
    A.step(a, 1 / rate, { axis, aim: keys ? null : aim, strike: !!threat });
  }
  return a;
}

test("six courses can be flown perfectly on either input, including the closest pairs", () => {
  for (const z of zones)
    for (const hard of [false, true]) {
      let best;
      for (const [keys, rate] of [
        [false, 24],
        [true, 60],
        [true, 144],
      ]) {
        const a = fly(z, hard, keys, rate);
        assert.equal(a.end, "win");
        assert.equal(a.stars, 3);
        assert.equal(a.time, A.routes[z].duration);
        assert.equal(a.distance, a.duration * a.speed);
        assert.equal(a.progress, 1);
        assert.deepEqual([a.rings, a.letters, a.crows, a.blocks, a.hits], [a.total, 3, a.foes, a.bolts, 0]);
        assert.equal(a.best, a.objects.length);
        assert.equal(
          a.score,
          a.events.reduce((s, e) => s + e.value, 0)
        );
        assert.equal(a.score, (best ??= a.score));
        assert.equal(a.events.filter((e) => e.type === "pounce").length, a.foes + a.bolts);
        assert(a.events.every((e, i, arr) => !i || arr[i - 1].time <= e.time));
        assert(a.objects.every((o) => o.done && o.when <= a.time && !o.open));
        const before = structuredClone(a);
        A.step(a, 20, { axis: 1, strike: true });
        assert.deepEqual(a, before);
      }
    }
});

test("the valley forgives late steering without J, and urgent mail repairs damage", () => {
  for (const keys of [true, false]) {
    const a = fly(0, false, keys, 60, true);
    assert.equal(a.stars, 2);
    assert(a.hits && a.hp > 0 && !a.blocks && !a.crows);
    const repaired = a.events.filter((e) => e.type === "mail" && e.repair);
    assert(repaired.length > 0);
    assert.equal(a.hp, a.maxHp - a.hits + repaired.length);
    assert(a.events.every((e) => !e.repair || e.type === "mail"));
    assert(a.events.every((e) => !["hurt", "miss"].includes(e.type) || !e.combo));
    for (const o of a.objects.filter((o) => o.done && o.done !== "dodge")) {
      const hit = a.events.find((e) => e.id === o.id && e.type === o.done);
      assert.deepEqual([o.fromX, o.fromY, o.when, o.repair], [hit.x, hit.y, hit.time, hit.repair]);
    }
  }
});

test("one resting altitude cannot collect a delivery, hard courses add mirrored encounters", () => {
  for (const z of zones) {
    const regular = A.create(z),
      hard = A.create(z, true);
    assert(hard.speed > regular.speed && hard.bolts > regular.bolts && hard.foes > regular.foes);
    for (const o of regular.objects) {
      assert(hard.objects.some((q) => q.at === o.at && q.kind === o.kind && q.target + o.target === 720));
    }
    for (const a of [regular, hard]) {
      const gates = a.objects.filter((o) => o.kind === "ring");
      assert.equal(gates.filter((o) => o.mail).length, 3);
      for (let y = 95; y <= 625; y++) {
        assert(gates.filter((o) => Math.abs(y - o.target) <= o.r).length < a.required);
      }
      A.step(a, 100);
      assert.equal(a.end, "lost");
      assert.equal(a.stars, 0);
      assert.equal(a.reason, a.hp ? "short" : "hurt");
      assert.equal(a.events.at(-1).type, "lost");
      assert.equal(a.events.filter((e) => e.type === "lost").length, 1);
    }
  }
});

test("steering has acceleration, coast, braking and continuous bank limits", () => {
  const a = A.create(0),
    b = a.bird;
  A.step(a, tick, { axis: -1, aim: 600 });
  assert(b.y < 360 && b.y > 359 && b.vy < 0 && b.tilt < 0);
  A.step(a, 0.2, { axis: -1 });
  const { y, vy } = b;
  A.step(a, 0.1);
  assert(b.y < y && b.vy > vy && b.vy < 0);
  A.step(a, 0.7, { axis: -1 });
  assert.equal(b.y, 95);
  assert.equal(b.vy, 0);
  for (let i = 0; i < 2 * A.hz; i++) {
    const old = b.y;
    A.step(a, tick, { aim: 1200 });
    assert(b.y >= old && b.y <= 625 && b.y - old <= 501 * tick + 1e-7);
  }
  assert(Math.abs(b.y - 625) < 1);
});

test("a sub-tick J tap survives; only a late second tap queues a new lunge", () => {
  const a = A.create(0);
  A.step(a, tick / 2, { strike: true });
  assert.equal(a.frame, 0);
  A.step(a, tick / 2);
  assert.equal(a.events[0].type, "pounce");
  A.step(a, 0.05, { strike: true });
  assert(a.bird.x < 300 && !a.bird.active);
  A.step(a, 0.2);
  assert(a.bird.x > 360 && a.bird.active);
  A.step(a, 1.2);
  assert.equal(a.bird.x, 300);
  assert.equal(a.events.splice(0).length, 1);
  A.step(a, 0.2, { strike: true });
  assert.deepEqual(
    a.events.map((e) => e.type),
    ["pounce"]
  );
  assert(a.events[0].time >= A.cooldown);
});

function encounter(kind) {
  const a = A.create(0);
  const foe = a.objects.find((o) => o.kind === kind);
  a.objects = [foe];
  a.bird.y = foe.target;
  return a;
}

test("the wing flare marks only a centred crossing with the 25 point bonus", () => {
  for (const mail of [false, true])
    for (const offset of [-76, -22.1, -22, 0, 22, 22.1, 76]) {
      const a = encounter("ring"),
        [o] = a.objects;
      assert.equal(o.perfect, false);
      o.mail = mail;
      a.bird.y += offset;
      A.step(a, o.at);
      const centred = Math.abs(offset) <= 22;
      assert.equal(o.perfect, centred);
      assert.equal(a.score, (mail ? 350 : 100) + (centred ? 25 : 0));
      assert.equal(a.events[0].value, a.score);
    }
  const a = encounter("ring"),
    [o] = a.objects;
  a.bird.y += o.r + 1;
  A.step(a, o.at);
  assert.equal(o.done, "");
  A.step(a, 0.1, { axis: -1 });
  assert.equal(o.done, "ring");
  assert.equal(o.perfect, false);
  assert.equal(a.score, 100);
});

test("every lit tick is actionable, early lunges get hit once, level changes can evade", () => {
  for (const kind of ["crow", "bolt"]) {
    const a = encounter(kind),
      [o] = a.objects;
    const shot = kind === "bolt";
    A.step(a, o.at - 0.7);
    let ticks = 0;
    while (a.time < o.at) {
      if (o.open) {
        assert(o.visible);
        const run = structuredClone(a);
        A.step(run, 1, { strike: true });
        assert.equal(run.objects[0].done, shot ? "block" : "strike");
        assert.equal(run.hits, 0);
        assert.equal(run.bird.cool, 0);
        ticks++;
      }
      A.step(a, tick);
    }
    assert(ticks >= (shot ? 0.31 : 0.38) * A.hz);
    const early = encounter(kind);
    A.step(early, o.at - 0.85);
    A.step(early, 1, { strike: true });
    assert.equal(early.hits, 1);
    assert(early.bird.hurt > 0 && early.bird.inv > 0);
    const dodge = encounter(kind);
    A.step(dodge, o.at + 0.5, { axis: -1 });
    assert.equal(dodge.objects[0].done, "dodge");
    assert.equal(dodge.hits, 0);
    assert.equal(dodge.score, 0);
  }
});

test("bolts warn before release and each collider resolves once across slow frames", () => {
  const a = fly(2, true, false, 10);
  assert.equal(a.blocks, a.bolts);
  for (const o of a.objects.filter((o) => o.kind === "bolt")) {
    const cues = a.events.filter((e) => e.id === o.id);
    assert.deepEqual(
      cues.map((e) => e.type),
      ["warn", "fire", "block"]
    );
    const [warn, fire, block] = cues;
    assert.equal(warn.x, 1510);
    assert(Math.abs(fire.time - warn.time - 0.74) < tick);
    assert(Math.abs(o.at - fire.time - 0.76) < tick);
    assert(block.time < o.at && block.x < 490);
  }
});

test("coalescing identical inputs over many ticks preserves the exact event stream", () => {
  function trace(rate) {
    const a = A.create(1, true);
    for (let i = 0; i < 2 * a.duration && !a.end; i++) {
      for (let n = 0; n < rate / 2; n++) {
        A.step(a, 1 / rate, { aim: 360 + 88 * Math.sin(i * 1.7), strike: !n && i % 4 === 0 });
      }
    }
    assert(a.end);
    return a;
  }
  const whole = trace(2);
  for (const rate of [24, 60, 144, 240]) assert.deepEqual(trace(rate), whole);
  for (const bad of [-1, 3, 1.2, "0", null]) assert.equal(A.create(bad), null);
  assert.equal(A.create(0, "true"), null);
  const a = A.create(0);
  for (const bad of [0, -1, NaN, Infinity]) A.step(a, bad, { strike: true });
  assert.deepEqual(a, A.create(0));
});
