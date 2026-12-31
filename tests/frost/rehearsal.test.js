"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const F = require("../../js/frost/model"),
  R = require("../../js/frost/rehearsal"),
  A = require("../../js/frost/auto-battle"),
  S = require("../../js/frost/sorties");
const P = require("./homecoming");

function boot(s = F.initial(0)) {
  const fail = () => assert.fail("No live dice or events during a trial");
  return new F.World(s, fail, fail);
}
test("every recommendation can be replayed on the regular world with the same gear and party", () => {
  const g = boot(),
    o = S.offer(g, 0, 1);
  const snapshot = structuredClone(g.s),
    h = g.h;
  const t = R.start(g, o, {});
  assert.equal(t.total, 20);
  assert.equal(R.step(t, 0), false);
  assert.equal(t.done, 0);
  assert(R.step(t, Infinity));
  assert.equal(t.done, t.total);
  assert.equal(t.failed, false);
  assert.equal(R.step(t, Infinity), false);
  assert(R.valid(g, o, {}, t));
  assert.deepEqual(g.s, snapshot);
  assert.equal(g.h, h);
  assert(g.town);
  for (const [i, seed] of R.seeds.entries())
    for (const [mode, row] of t.rows.entries()) {
      const manual = P.run(seed, structuredClone(snapshot));
      manual.s.tick = i / 5;
      assert(manual.enter(0, 1, -1, true));
      assert(A.start(manual, { mode }));
      let floor = 1;
      for (let j = 0; !manual.result && j < 6000; j++) {
        A.step(manual);
        manual.step(0.025);
        manual.advance(manual.s.time + 25);
        floor = Math.min(floor, manual.h.hp / manual.attributes.hp);
      }
      const record = manual.s.fights[0],
        sample = row.samples[i];
      assert.equal(record.result, 1);
      assert.deepEqual(sample, {
        win: true,
        ms: record.ms,
        life: Math.floor(1000 * floor),
        lights: manual.kindling.count,
        bottles: record.orders.potions,
        expired: false,
      });
      assert.equal(record.orders.ms[mode], record.ms);
    }
  assert(t.rows.every((r) => r.lit === 5 && r.wins === 5));
  assert.notEqual(t.choice, R.pick(t.rows, 1));
  assert.equal(R.pick(t.rows, 9), -1);
  assert.equal(R.select(t, NaN), false);
  const rows = structuredClone(t.rows);
  assert(R.select(t, 2));
  assert.deepEqual(rows, t.rows);
  assert.deepEqual(g.s, snapshot);
});
test("five paired party phases remove menu timing, without rolling back the actual party", () => {
  const g = P.run(17),
    o = S.offer(g, 0, 1);
  const start = () => {
    const r = R.start(g, o, {});
    assert(R.step(r, Infinity));
    return r;
  };
  const a = start();
  g.advance(g.s.time + g.period * 850);
  assert(g.s.tick > 0.8 && g.s.tick < 0.9);
  const time = g.s.time,
    tick = g.s.tick;
  const b = start();
  assert.deepEqual(a.rows, b.rows);
  assert.equal(g.s.time, time);
  assert.equal(g.s.tick, tick);
  g.s.paused = true;
  const paused = start();
  assert(paused.paused);
  assert.notDeepEqual(paused.rows, b.rows);
  assert.equal(g.s.tick, tick);
});
test("drafts, expired lists and cancellation cannot consume the packed meal or mint real loot", () => {
  const g = boot(require("./fittings-fixture").locker(1));
  g.s.civic.packed = 0;
  const o = S.offer(g, 0, 1),
    options = { guard: false, dodge: false, light: false, aid: false, medicine: 0 };
  const t = R.start(g, o, options);
  const saved = structuredClone(g.s);
  while (t.done === 0) assert(!R.step(t, 0));
  assert.equal(t.done, 1);
  assert(R.cancel(t));
  assert(!R.valid(g, o, options, t));
  assert(!R.step(t, Infinity));
  assert(!R.select(t, 0));
  assert(!A.current(g));
  assert(!S.current(g));
  const b = R.start(g, o, options);
  assert(R.step(b, Infinity));
  assert(!b.light);
  assert(b.rows.every((x) => x.bottles === 0));
  assert(!R.valid(g, o, { ...options, dodge: true }, b));
  assert(!R.valid(g, S.offer(g, 0, 1), options, b));
  assert(R.valid(g, o, options, b));
  assert.deepEqual(g.s, saved);
  assert(!A.current(g));
  assert(!S.current(g));
  g.s.equip[1].plus++;
  assert(!R.valid(g, o, options, b));
  g.s.civic.packed = -1;
  assert.equal(R.start(g, o, options), null);
});
test("losses never lower the median time, fewer victories cannot buy a recommendation", () => {
  const win = (ms, life, lights, bottles) => ({ win: true, ms, life, bottles, lights });
  const loss = { win: false, life: 0, lights: 0, bottles: 0, ms: 0 };
  const pair = R.summarize(1, [win(800, 200, 2, 2), loss, win(1799, 330, 1, 1), loss, loss]);
  assert.equal(pair.ms, 1300);
  assert.equal(pair.wins, 2);
  assert.equal(pair.lit, 1);
  assert.equal(pair.fast, 800);
  assert.equal(pair.slow, 1799);
  assert.equal(pair.life, 0);
  assert.equal(pair.bottles, 3);
  const rows = [
    [1100, 550, 2, 1],
    [1300, 900, 2, 2],
    [2300, 320, 2, 0],
    [100, 1000, 1, 0],
  ].map(([ms, life, lit, n], mode) => R.summarize(mode, Array(5).fill(win(ms, life, lit, n))));
  for (const i of [0, 1, 2]) assert.equal(R.pick(rows, i, true), i);
  for (const i of [0, 1, 2]) assert.equal(R.pick(rows, i, false), 3);
  rows[3] = pair;
  for (const i of [0, 1, 2]) assert.equal(R.pick(rows, i, false), i);
  assert.equal(
    R.pick(
      rows.map((_, i) => R.summarize(i, Array(5).fill(loss))),
      0
    ),
    -1
  );
});

test("with equal potion use compare the slowest win rather than silently duplicating the health target", () => {
  const row = (mode, life, times, price = 0) =>
    R.summarize(
      mode,
      times.map((ms) => ({ win: true, lights: 2, life, ms, bottles: price }))
    );
  const rows = [
    row(0, 880, [9100, 9300, 9500, 9990, 17000]),
    row(1, 940, [13000, 12100, 14500, 14100, 14000]),
    row(2, 760, [11500, 11100, 10900, 11700, 12300]),
    row(3, 650, [11200, 11100, 11100, 10500, 11400], 1),
  ];
  assert.deepEqual(
    [0, 1, 2].map((k) => R.pick(rows, k)),
    [0, 1, 2]
  );
  rows[3].bottles = 0;
  assert.equal(R.pick(rows, 2), 3);
});
