"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const cadence = require("../../js/frost/cadence");
const fencing = require("../../js/frost/fencing");
const arsenal = require("../../js/frost/arsenal");
const same = (a, b) => assert(Math.abs(a - b) < 1e-8, a + " != " + b);
const plate = { source: "blade", force: 0.92 };
function setup() {
  return { game: {}, hold: 0, feedback: 1 };
}
test("a long display frame stops on the substep of a hit and only charges elapsed stop once", () => {
  const view = setup();
  let count = 0;
  const run = (dt) =>
    cadence.run(view, dt, (span) => {
      assert(span <= 0.025);
      if (++count === 2) {
        same(view.elapsed, 0.025);
        cadence.contact(view, plate);
        view.hold = 0.014;
      }
      return span;
    });
  same(run(0.113), 0.05);
  assert.equal(count, 2);
  same(view.carry, 0.049);
  same(view.hold, 0);
  same(view.elapsed, 0);
  same(run(0.031), 0.08);
  same(view.carry, 0);
  assert.equal(count, 6);
});
test("a stop lasting multiple frames consumes wall time independent of practice speed", () => {
  const view = setup();
  let first = true;
  const run = (dt) =>
    cadence.run(view, dt, (span) => {
      if (first) {
        first = false;
        cadence.contact(view, plate);
        view.hold = 0.066;
      }
      return span * 0.25;
    });
  same(run(0.04), 0.00625);
  same(view.hold, 0.051);
  same(view.carry, 0);
  same(run(0.017), 0);
  same(run(0.041), 0.00175);
  same(view.elapsed, 0);
  same(run(0.016), 0.004);
});
test("a real blade, axe and hammer all reach their measured contact before the recovery on slow displays", () => {
  for (const id of [0, 1, 2]) {
    const view = setup();
    let touch = 0;
    const g = (view.game = new F.World(
      F.initial(0),
      (type, p) => {
        if (type !== "contact") return;
        touch++;
        cadence.contact(view, p);
      },
      () => 0.594,
    ));
    g.s.wins[0] = g.s.wins[1] = 1;
    arsenal.refit(g, 0, id, 3);
    fencing.practice(g, 1, 0);
    const e = g.enemies[0];
    Object.assign(e, { x: 0, z: 1.792, angle: Math.PI + 0.224, elite: 0, ward: 0 });
    Object.assign(g.h, { x: 0, z: 0, angle: 0 });
    g.intro = 0;
    g.sight = e;
    g.use(0, e);
    for (let j = 0; j < 8 && !touch; j++)
      cadence.run(view, 0.18, (dt) => {
        g.step(dt);
        return dt;
      });
    assert.equal(touch, 1);
    const c = g.art.cut;
    assert(c && c.bite, "no actual weapon contact " + id);
    same(c.age, c.bite.at);
    cadence.run(view, 0.016, (dt) => {
      g.step(dt);
      return dt;
    });
    assert(c.age > c.bite.at);
    assert.equal(touch, 1);
  }
});
test("disabled feedback and ambient strikes do not slow ordinary play, reset clears a pending substep", () => {
  const view = setup();
  view.feedback = 0;
  const run = (dt) =>
    cadence.run(view, dt, (span) => {
      cadence.contact(view, plate);
      return span;
    });
  same(run(0.105), 0.105);
  view.game.practice = {};
  same(run(0.105), 0.025);
  same(view.carry, 0.08);
  cadence.reset(view);
  same(view.carry, 0);
  view.feedback = 2;
  same(
    cadence.run(view, 0.165, (span) => {
      cadence.contact(view, { source: "groundStrike", bump: true });
      return span;
    }),
    0.165,
  );
  same(
    cadence.run(view, 2, (span) => span),
    0.18,
  );
});
