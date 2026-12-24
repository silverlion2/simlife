"use strict";
const { test } = require("node:test");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  B = require("../../js/frost/ballistics"),
  C = A.fletching;
const assert = require("node:assert/strict");
function archer(id, mode = 0) {
  const s = F.initial(0),
    hits = [],
    effects = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "hit") hits.push(p);
      if (["contact", "redirectArrow", "shieldHit", "obstacle", "arrowFall"].includes(k))
        effects.push({ k, p });
    },
    () => 0.87,
  );
  assert(A.refit(g, 0, 3, 1));
  if (id) {
    s.stock = s.stock.map((a) => a + 20);
    assert(A.temper(g, 0, "head", id));
  }
  assert.equal(g.attributes.head, id);
  if (mode >= 0) assert(D.practice(g, 0, mode));
  return { g, e: g.enemies[0], h: g.h, s, hits, effects };
}

const Q = D.archery;
function runCourse(id = 0, hz = 60, snap = true) {
  const { g, s } = archer(id, -1);
  assert(D.shoot(g, 0));
  g.intro = 0;
  const r = g.practice.shooting;
  let n = 0;
  for (; n < hz * 25 && !r.finished; n++) {
    if (!g.h.cd[0] && Q.target(g) && !g.art.volley.draw && !g.art.volley.flying.length) {
      const p = snap ? Q.predict(g) : Q.target(g);
      if (!p.blocked) g.use(0, p);
    }
    g.step(1 / hz);
  }
  return { g, r, s, n };
}
test("leading six moving targets beats aiming at their current positions at nine time steps", () => {
  for (const hz of [12, 24, 30, 48, 60, 90, 120, 144, 240]) {
    for (const id of C.styles.keys()) {
      const { g, r } = runCourse(id, hz, true);
      assert(r.finished);
      assert.equal(r.trials.length, 6);
      assert.deepEqual(
        r.trials.map((p) => p.runner),
        Q.order,
      );
      assert.equal(Q.tally(r), 600, [id, hz].join(" "));
      assert.equal(r.records[id], 600);
      assert(r.trials.every((t) => t.contacts > 0 && t.points === 100 && t.settled));
      assert.equal(g.trace.arrows.shots, 6);
      assert.equal(g.s.fights.length, 0);
      const slowShot = runCourse(id, hz, false);
      assert(slowShot.r.finished);
      assert(Q.tally(slowShot.r) < 400);
    }
  }
});
test("a practice quiver never changes the worn arm, a preset, a trophy or a receipt", () => {
  const { g, r } = runCourse(4);
  const equipped = JSON.stringify(g.s);
  g.practice.slow = false;
  r.guided = false;
  assert.equal(D.tempo(g), 1);
  for (const id of [-1, 5, 0.5, NaN, "4", null]) assert.equal(D.shoot(g, 0, id), false);
  assert.equal(D.shoot(g, 1, 2), false);
  assert.equal(g.practice.shooting, r);
  for (const id of C.styles.keys()) {
    assert(D.shoot(g, 0, id));
    assert.equal(g.h.cd[0], 0);
    assert.equal(g.practice.shooting.trials.length, 0);
    assert.equal(g.practice.shooting.head, id);
    assert(!g.practice.slow && !g.practice.shooting.guided);
    assert.equal(g.attributes.head, id);
    const gear = Q.outfit(g);
    assert.equal(gear[0].imprint.head, id);
    assert.notEqual(gear[0], g.s.equip[0]);
    assert.equal(g.s.equip[0].imprint.head, 4);
    assert(D.practice(g, 0, 1, true));
    assert.equal(g.practice.shooting.records[4], 600);
    assert.equal(g.attributes.head, id);
    assert.equal(JSON.stringify(g.s), equipped);
  }
  assert(!require("../../js/frost/kits").draw(g, 1));
  g.home();
  assert.equal(g.attributes.head, 4);
  assert.equal(Q.outfit(g), g.s.equip);
  assert.equal(JSON.stringify(g.s), equipped);
  assert(D.practice(g, 0, 1));
  assert.equal(g.practice.shooting, undefined);
});
test("a fan may hit several guards but can score its designated runner only once", () => {
  const { g } = archer(4, -1);
  assert(D.shoot(g, 0));
  const r = g.practice.shooting;
  const t = Q.release(g, 101);
  Q.strike(t, g.enemies[2], { angle: 0, c: 1 });
  assert.equal(Q.tally(r), 0);
  Q.strike(t, g.enemies[0], { angle: 60, c: 0.5 });
  assert.equal(Q.tally(r), 55);
  Q.strike(t, g.enemies[0], { angle: 0, c: 1 });
  assert.equal(Q.tally(r), 55);
  assert.equal(t.contacts, 3);
  for (let i = 1; i < 6; i++) Q.release(g, i);
  assert.equal(Q.release(g, 8), null);
  assert.equal(Q.predict(g), null);
  const v = g.art.volley;
  v.flying.push({ trial: t });
  Q.settle(g);
  assert(!r.finished);
  v.flying.length = 0;
  Q.settle(g);
  assert(r.finished);
  assert.equal(r.records[4], 55);
  assert.equal(g.h.cd[0], 0);
  assert.equal(D.wind(g), false);
  g.use(0);
  assert.equal(v.draw, null);
  assert.equal(Q.tally(r), 55);
});
test("a real nine-arrow salvo has one trial and one clock even across weapon skill cooldowns", () => {
  const { g } = archer(4, -1);
  assert(D.shoot(g, 0));
  const q = g.practice.shooting;
  const target = Q.predict(g, 1);
  g.h.angle = target.angle;
  g.intro = 0;
  const shape = B.shape(g, 3, 1);
  B.unleash(g, shape, 20, 1);
  assert.equal(g.art.volley.flying.length, 9);
  assert.equal(q.trials.length, 1);
  assert(g.art.volley.flying.every((a) => a.trial === q.trials[0]));
  for (let i = 0; i < 120; i++) g.step(1 / 120);
  assert.equal(g.trace.arrows.shots, 9);
  assert.equal(Q.tally(q), 100);
  assert.equal(q.trials[0].contacts, g.tally.hits);
  assert(q.trials[0].settled);
});
test("lane speed and heading follow continuous foot travel through a turnaround", () => {
  for (const t of [0, 0.5, 0.8, 1.15, 4.2, 10, 33]) {
    for (const [i] of Q.rails.entries()) {
      const p = Q.path(i, t),
        next = Q.path(i, t + 0.0001);
      const vx = (next.x - p.x) * 10000,
        vz = (next.z - p.z) * 10000;
      assert(vx * Math.sin(p.angle) + vz * Math.cos(p.angle) > 0);
      assert(Math.abs(vx * Math.cos(p.angle) - vz * Math.sin(p.angle)) < 0.0003);
      assert(Math.hypot(p.x, p.z) < 9.6);
    }
  }
});
test("signed clearance is measured at closest approach and kept after a miss", () => {
  for (const dir of [-1, 1]) {
    for (const sign of [-1, 1]) {
      const r = {};
      const drift = dir * 0.15;
      // Relative motion projected along a level shot, 1 m cross-track
      // offset at z=4. Measure perpendicular to the moving capsule.
      const dx = sign * dir - 4 * drift;
      Q.pass(r, 0, 1, dx, 4, drift, 0, 8, 0.52);
      const hint = sign === 1 ? "落后" : "超前";
      assert.equal(r.near.hint, hint);
      assert.equal(r.near.cm, 47);
      assert.equal(Q.feedback(r), "飞行中");
      Q.pass(r, 0, 1, -3, 20, -drift, 0, 2, 0.52);
      r.settled = true;
      Q.pass(r, 0, 1, 0, 0, drift, 0, 4, 0.52);
      assert.equal(Q.feedback(r), hint + " 47 厘米");
      r.contacts = 1;
      assert.equal(Q.feedback(r), "误中他靶");
    }
  }
  const r = {};
  Q.pass(r, 0, 1, 0, 5, 0, 0, 2, 0.5);
  r.settled = true;
  assert.equal(Q.feedback(r), "偏离 2.5 米");
});
test("the lane sight tracks release speed, envelope and blockers from an early tap to a full hold", () => {
  for (let id = 0; id < 5; id++)
    for (const weight of [0, 0.42, 0.998, 1]) {
      const { g } = archer(id, -1);
      assert(D.shoot(g, 0));
      const r = g.practice.shooting;
      r.guided = false;
      assert.equal(D.lead(g), null);
      r.guided = true;
      const tap = D.lead(g, true);
      const basic = D.lead(g);
      assert(tap.dt < basic.dt);
      assert(D.wind(g, tap));
      assert.deepEqual(D.lead(g), tap);
      g.art.elapsed = weight * D.forms[3].wind;
      const sight = D.lead(g);
      g.art.aim = sight;
      g.h.angle = sight.angle;
      assert(D.release(g));
      const arrows = g.art.volley.flying;
      const arrow = arrows[0];
      assert.equal(sight.passes, arrow.penetrate);
      assert.equal(arrow.speed, sight.speed);
      assert.equal(arrow.r, sight.radius);
      assert.equal(arrow.yaw, sight.angle);
      assert.equal(arrows.length, weight < 0.999 ? 7 : 9);
      for (let i = 0; i < 60; i++) g.step(1 / 120);
      assert.equal(Q.tally(r), 100);
    }
});
