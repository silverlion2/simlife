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

test("subframe capture preserves hit stop, total time and pose offsets on a slow desktop", () => {
  const simulate = (practice, record, scale = 1) => {
    const view = setup();
    view.game = { practice, pet: { craft: { time: 0.28 } } };
    const events = [],
      samples = [],
      paints = [];
    let poses = 0,
      tick = 0;
    for (const dt of [0.18, 0.14, 0.18, 0.016, 0.11]) {
      const time = cadence.run(
        view,
        dt,
        (span) => {
          tick++;
          events.push([tick, span, poses + view.elapsed]);
          if (tick === 4 || tick === 12) {
            cadence.contact(view, plate);
            view.hold = 0.041;
          }
          return span * scale;
        },
        record
          ? (part) => {
              same(view.elapsed, 0);
              poses += part;
              samples.push(tick);
            }
          : undefined,
      );
      poses += time;
      paints.push([tick, poses, view.hold, view.carry]);
    }
    return { events, samples, paints };
  };
  for (const scale of [1, 0.5, 0.25]) {
    const a = simulate(true, false, scale);
    const b = simulate(true, true, scale);
    assert.equal(b.events.length, a.events.length);
    a.events.forEach((entry, j) => entry.forEach((v, k) => same(v, b.events[j][k])));
    a.paints.forEach((entry, j) => entry.forEach((v, k) => same(v, b.paints[j][k])));
    assert(b.samples.length > 2);
    assert(!b.samples.includes(4) && !b.samples.includes(12));
    assert.equal(simulate(false, true, scale).samples.length, 0);
  }
});
test("a live three-target fan has flight poses before the impact even across a 180 ms display gap", () => {
  const view = setup();
  const state = F.initial(4);
  state.quarry.active = 2;
  state.quarry.rank[2] = 1;
  const hits = [];
  const g = (view.game = new F.World(
    state,
    (type, p) => {
      if (type === "contact") {
        hits.push(g.time);
        cadence.contact(view, p);
      }
    },
    () => 0.7799,
  ));
  fencing.practice(g, 0, 1);
  assert(g.command());
  const samples = [];
  let time = 0;
  for (let i = 0; i < 5; i++) {
    const last = cadence.run(
      view,
      0.18,
      (dt) => {
        g.step(dt);
        return dt;
      },
      (dt) => {
        time += dt;
        if (g.pet.plumes) samples.push([time, g.pet.plumes.rays[2].plume.age]);
      },
    );
    time += last;
    // The last slice is recorded by the normal draw.
    if (g.pet.plumes) samples.push([time, g.pet.plumes.rays[2].plume.age]);
    same(g.time, time);
  }
  assert.equal(hits.length, 3);
  const first = samples.filter(([at]) => at < hits[0]);
  assert(first.length >= 2);
  for (const [at, age] of first) same(at - g.pet.stats.wind, age);
  assert(hits[0] - first.at(-1)[0] < 0.04);
});
test("a bonded bite retains both the jaw release and the knee catch between slow paints", () => {
  const view = setup(),
    s = F.initial(4);
  s.quarry.active = 0;
  s.quarry.rank[0] = 1;
  const samples = [];
  let hit;
  const g = (view.game = new F.World(
    s,
    (event, p) => {
      if (event === "contact") {
        hit = g.time;
        cadence.contact(view, p);
        view.hold = 0.019;
      }
    },
    () => 0.7799,
  ));
  fencing.practice(g, 0, 1);
  g.command();
  const record = () => {
    const b = g.pet.landingBite,
      r = g.enemies[0].reaction;
    if (!b) return;
    assert(r && b === r.hit.fang);
    samples.push([g.time, b.age]);
  };
  for (let j = 0; j < 7; j++) {
    cadence.run(
      view,
      0.18,
      (dt) => {
        g.step(dt);
        return dt;
      },
      record,
    );
    record();
  }
  assert(samples.length >= 10);
  assert.equal(samples[0][1], 0);
  for (const [at, age] of samples) same(at - hit, age);
  const near = samples.find(([at]) => at > hit + 0.09);
  assert(near && near[0] < hit + 0.121);
  assert(!g.pet.landingBite);
});

test("expedition display clocks do not drift on 60, 75, 120, 144 or 240 Hz screens", () => {
  for (const hz of [60, 75, 120, 144, 240]) {
    const stage = cadence.canvasClock(60), inset = cadence.canvasClock(30);
    let large = 0, small = 0;
    for (let i = 0; i < hz * 10; i++) {
      const now = i * 1000 / hz;
      large += stage(now);
      small += inset(now);
    }
    assert.equal(large, 600, "stage at " + hz);
    assert.equal(small, 300, "overlay at " + hz);
  }
});

test("an expensive dungeon frame can defer the inset but cannot conceal a contact", () => {
  const step = cadence.canvasClock(30);
  let count = 0;
  for (let i = 0; i < 60; i++) count += step(i * 1000 / 60, false, true);
  assert.equal(count, 15);
  assert.equal(step(999.5, true, true), true);
  assert.equal(step(999.5, true, true), false);
  assert.equal(step(1000), false);
  assert.equal(step(1033), true);
  assert.equal(step(98765), true);
  assert.equal(step(98769), false);
  assert.equal(step(1), true);
  assert.equal(step(14), false);
});
