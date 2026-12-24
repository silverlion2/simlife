"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  R = require("../../js/frost/relay"),
  B = require("../../js/frost/brace"),
  I = require("../../js/frost/impact");

function yard(zone = 0, skin = 0, id = 0, random = 0.716) {
  const s = F.initial(19);
  s.wins = [1, 1, 1];
  s.equip[0] = A.styled(s.equip[0], id, 0, 0);
  s.equip[9] = A.styled(s.equip[9], skin, 0, 0);
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "readyStrike") events.push(p.wind.id);
    },
    () => random,
  );
  const before = JSON.stringify(s);
  assert(D.rotation(g, zone));
  return { g, r: g.practice.relay, before, events };
}
function advance(g, ready, seconds = 6, hz = 60) {
  for (let i = 0; !ready(); i++) {
    assert(i < hz * seconds, "sentry stalled");
    g.step(1 / hz);
  }
}
function exercise(run, style = "swap", hz = 60) {
  const { g, r } = run;
  for (const [i, id] of R.order.entries()) {
    const e = R.active(g);
    assert(e && e.tutor === id);
    advance(g, () => (style === "tap" ? e.wind?.t < 0.17 : !r.wait && F.distance(g.h, e) < 2.51), 7, hz);
    if (style !== "none") {
      assert(D.guard(g, e, "Shift"));
      if (style === "swap" && id === 1) assert(B.adjust(g, true));
    }
    advance(g, () => r.answers.length > i, 3, hz);
    D.lower(g);
    assert(
      g.enemies.every((o) => !o.wind),
      "two overlapping blows",
    );
  }
  const at = g.practice.finished;
  for (let i = 0; i < 3 * hz; i++) g.step(1 / hz);
  assert(!R.active(g) && g.practice.finished === at && r.answers.length === 6);
  assert.deepEqual(run.events, R.order);
  assert(g.enemies.every((e, i) => Math.hypot(e.x - R.posts[i][1], e.z - R.posts[i][2]) < 0.01));
  assert.equal(D.tempo(g), 1);
  return r.answers.map((a) => a.result);
}

test("a visit from each yard brings its own material and blade, without touching the campaign", () => {
  for (let zone = 0; zone < 3; zone++) {
    const run = yard(zone),
      { g, r } = run;
    assert(g.practice.slow);
    assert.deepEqual(
      g.enemies.map((e) => I.armour(g, e)),
      ["wood", "plate", "crystal"],
    );
    assert.deepEqual(exercise(run, "none"), Array(6).fill("中招"));
    assert.equal(r.defended, 0);
    assert.equal(
      r.answers.reduce((s, a) => s + a.loss, 0),
      g.tally.taken,
    );
    assert.equal(g.zone, zone);
    assert.equal(g.result, null);
    assert.equal(g.drops.length, 0);
    g.home();
    assert.equal(JSON.stringify(g.s), run.before);
  }
});
test("the six blows use actual shield geometry, arm costs and independent, settling displacement records", () => {
  for (const hz of [20, 60, 120]) {
    for (let skin = 0; skin < 3; skin++) {
      const run = yard(0, skin);
      assert.deepEqual(exercise(run, "swap", hz), ["平架", "高架", "平架", "高架", "平架", "平架"]);
      const { g, r } = run;
      assert.equal(g.tally.braces, 6);
      assert.equal(r.defended, 6);
      assert.equal(new Set(r.answers.map((a) => a.drift)).size, 6);
      assert(r.answers.every((a) => a.drift.distance > 0.048 && a.paid > 10 && a.edge));
      assert(r.answers[1].edge.y > r.answers[2].edge.y + 0.24);
      const low = yard(0, skin);
      const result = exercise(low, "level", hz);
      for (const i of [1, 3]) assert.equal(result[i], skin === 2 ? "平架" : "越盾");
      assert.equal(low.r.defended, skin === 2 ? 6 : 4);
    }
  }
});
test("late parries retain their real counter window and cannot double score", () => {
  const run = yard(0, 1, 1);
  assert.deepEqual(exercise(run, "tap"), Array(6).fill("架反"));
  assert.equal(run.r.defended, 6);
  assert.equal(run.g.art.parried, 6);
  assert.equal(run.g.tally.taken, 0);
  assert(run.r.answers.every((a) => !a.drift));
});
test("an interrupted preparation repeats without credit and a sidestep stays separate", () => {
  const { g, r } = yard();
  const e = R.active(g);
  advance(g, () => !!e.wind);
  assert(D.tempo(g) < 0.5);
  e.stun = 0.4;
  g.step(1 / 60);
  assert(r.interrupted && !r.pending && !r.answers.length);
  assert.equal(R.active(g), e);
  advance(g, () => !!e.wind);
  g.h.x += 4.1;
  advance(g, () => r.answers.length === 1);
  assert.equal(r.answers[0].result, "避开");
  assert.equal(r.defended, 0);
});
test("a random block, full absorption, a dash and a failed arm each have a distinct receipt", () => {
  for (const [event, label] of [
    ["chance", "被动格挡"],
    ["ward", "中招"],
    ["roll", "疾步"],
    ["spent", "力竭"],
  ]) {
    const { g, r } = yard(0, 0, 0, event === "chance" ? 0 : 0.72);
    const e = R.active(g);
    if (event === "chance") g.combatStats = { ...g.attributes, block: 0.3 };
    if (event === "ward") g.h.ward = 100;
    advance(g, () => F.distance(g.h, e) < 2.44);
    if (event === "spent") {
      assert(D.guard(g, e, "Shift"));
      g.art.brace.spent = 54;
    }
    advance(g, () => e.wind?.t < 0.146);
    if (event === "roll") g.h.inv = g.evading = 0.198;
    advance(g, () => r.answers.length > 0);
    assert.equal(r.answers[0].result, label, event);
    assert.equal(r.defended, 0);
    if (event === "ward") assert(r.answers[0].loss === 0 && r.answers[0].ward === 10);
    if (event === "spent") assert(g.tally.exhausted > 0 && r.answers[0].paid > 0);
  }
});
test("restart preserves pace, clears receipts, and leaves open practice and weapon restrictions intact", () => {
  const { g, r } = yard();
  g.practice.slow = false;
  advance(g, () => !!r.pending);
  assert.equal(D.tempo(g), 1);
  assert(D.practice(g, g.zone, 2, true));
  assert.notEqual(r, g.practice.relay);
  assert.equal(g.practice.slow, false);
  assert(!g.practice.relay.pending);
  g.home();
  assert(D.practice(g, 1, 2));
  assert(!g.practice.relay && g.enemies.length === 2);
  g.home();
  for (const id of [3, 5, 6]) {
    g.s.equip[0] = A.styled(g.s.equip[0], id, 0, 0);
    assert(!D.rotation(g, 0));
    assert(g.town);
  }
  const fresh = new F.World(F.initial(8));
  assert(!D.rotation(fresh, 1));
  assert(D.rotation(fresh, 0));
});
