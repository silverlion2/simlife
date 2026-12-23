"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  R = require("../../js/frost/formation"),
  Gr = require("../../js/frost/bulwark");
function field(zone = 0, rank = 1) {
  const s = F.initial(1);
  s.wins = [4, 4, 4];
  const log = [];
  const g = new F.World(
    s,
    (type, p) => {
      log.push({ time: g.time, type, p });
    },
    () => 0.5,
  );
  if (!g.enter(zone, rank)) throw Error("bad field");
  Object.assign(g.h, { x: 0, z: 0, hp: 100000, angle: 0 });
  g.intro = 0;
  const [e, m] = g.enemies;
  g.enemies = [];
  function add(x, z, kind = 0, angle = 0, cool = 0) {
    let foe = { ...(kind ? m : e), kind, x, z, angle, cool, hp: 5000, max: 5000 };
    g.enemies.push(foe);
    return foe;
  }
  function run(t, hz = 120) {
    for (let i = 0; i < Math.round(t * hz); i++) g.step(1 / hz);
  }
  const count = (a) => log.filter((b) => b.type === a).length;
  return { g, h: g.h, log, add, run, count };
}

test("sentries look over their shoulder before their planted feet can turn, from 10 to 240 Hz", () => {
  for (let zone = 0; zone < 3; zone++) {
    const angles = [];
    for (const hz of [10, 15, 30, 60, 120, 240]) {
      const { h, add, run, log } = field(zone);
      const a = add(0, 1.24);
      run(0.2, hz);
      assert(a.squad.gaze > 0.88);
      assert(a.angle > 0 && a.angle < 0.71);
      angles.push(a.angle);
      assert(R.behind(a, h));
      assert(!a.wind);
      run(0.9, hz);
      const warn = log.find((m) => m.type === "readyStrike");
      assert(warn.time > 0.621 && warn.time <= 1.1);
      assert(!R.behind(a, h));
      assert(Math.abs(a.angle - Math.PI) < 0.18);
    }
    assert(Math.max(...angles) - Math.min(...angles) < 0.002);
  }
});
test("a step around a planted guard earns just one physical rear strike before the guard reacquires", () => {
  const { g, h, add, run, count } = field();
  const e = add(0, 1.24, 0, 0, 4);
  run(0.01);
  function strike(type) {
    const old = e.hp;
    g.hit(e, 100, type, h);
    return old - e.hp;
  }
  assert.equal(strike("blade"), 126);
  const first = e.strain;
  assert.equal(strike("blade"), 100);
  assert(first > 1.36 * (e.strain - first));
  assert.equal(g.tally.ambushes, 1);
  assert.equal(count("blindside"), 1);
  run(1.268);
  assert(!e.squad.turned);
  h.x = e.x + Math.sin(e.angle) * -1.21;
  h.z = e.z + Math.cos(e.angle) * -1.21;
  assert(R.behind(e, h));
  strike("meteor");
  assert.equal(g.tally.ambushes, 1);
  e.opening = 0.43;
  strike("blade");
  assert.equal(g.tally.ambushes, 1);
  assert.equal(g.tally.counters, 1);
  strike("arrow");
  assert.equal(g.tally.ambushes, 2);
});
test("a committed stance has a flank reward instead of a second rear multiplier", () => {
  const { g, h, add, run } = field(0, 2);
  const e = add(0, -1.23);
  run(0.355);
  assert(Gr.ready(e));
  h.z = -2.7;
  const old = e.hp;
  g.hit(e, 100, "blade", h);
  assert.equal(old - e.hp, 145);
  assert.equal(g.tally.ambushes, 0);
  assert.equal(g.tally.flanks, 1);
});
test("a guard cannot snap to the hero to raise a shield after a dash", () => {
  const { add, run } = field(1, 2);
  const e = add(0, 1.315);
  run(0.335);
  assert(!Gr.ready(e) && e.buckler.lift === 0);
  run(1.22);
  assert(Gr.ready(e));
  assert(Math.cos(e.angle) < -0.99);
});
test("a column splits into separate angles. A caster waits until it can see past allies", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, add, run, log } = field(zone);
    const a = add(0, -4),
      b = add(0, -5),
      m = add(0, -6, 1);
    run(0.26);
    assert(m.squad.blocked && !m.wind);
    assert(b.x < 0 && m.x > 0);
    assert(!R.obstruction(g, a, 0, 4));
    // The committed direction matters at windup. The front guard and
    // knight can move back into this lane while the bolt is airborne.
    let sawClearCast = false;
    for (let i = 0; i < 325; i++) {
      const casting = !!m.wind;
      run(1 / 120);
      if (!casting && m.wind) {
        assert(!m.squad.blocked);
        assert.equal(R.obstruction(g, m, m.wind.angle, m.squad.range), 0);
        sawClearCast = true;
      }
    }
    const strikes = log.filter((a) => a.type === "readyStrike");
    assert.equal(new Set(strikes.map((a) => a.p)).size, 3);
    assert(Math.cos(a.angle - b.angle) < 0.67);
    assert(Math.abs(m.x) > 1.22);
    assert(sawClearCast);
  }
});
test("a caster backs up during recovery and can change lanes against the edge of the arena", () => {
  const { g, h, add, run } = field();
  const m = add(0, -2, 1, 0, 2);
  run(0.48);
  assert(m.z < -2.395 && m.squad.retreat && m.walk > 0);
  Object.assign(h, { x: 10.32, z: 1.8 });
  Object.assign(m, { x: 10.32, z: -1.8 });
  const a = add(10.21, -0.41);
  a.stun = 2;
  run(0.56);
  assert(m.x < 10.1);
  assert(g.combatFloor(m.x, m.z));
});
test("movement decisions agree for reversed observation order, and a hard stagger suppresses rotation", () => {
  const { g, h, add, run } = field();
  const a = add(0, -4),
    b = add(0, -5),
    m = add(0, -6, 1);
  run(0.1);
  const t = g.enemies.map((e) => ({ ...e.squad }));
  const walk = () => {
    R.arrange(g, 1 / 60);
    return [a, b, m].map((e) => [e.squad.dx, e.squad.dz, e.squad.attack]);
  };
  const result = walk();
  for (const [i, e] of [a, b, m].entries()) e.squad = t[i];
  g.enemies.reverse();
  assert.deepEqual(walk(), result);
  const view = b.angle;
  h.x = -6;
  b.stun = 1.1;
  run(0.6);
  assert.equal(view, b.angle);
  assert.equal(b.squad.rate, 0);
  assert.equal(b.squad.vx, 0);
});
test("an in-place pivot alternates soles with at least one fixed foot at all times", () => {
  const Footwork = require("../../js/frost/footwork");
  const rates = [8, 10, 12, 15, 18, 20, 25, 30, 48, 60, 75, 90, 120, 144, 165, 240];
  for (let zone = 0; zone < 3; zone++)
    for (const hz of rates)
      for (const turn of [-1, 1])
        for (const kind of [0, 1]) {
          const g = { zone, h: { x: 0, z: 0 }, combatFloor: () => true };
          const e = { kind, x: 0, z: 1.17, walk: 0, angle: turn * 0.001, stun: 0, cool: 2, hp: 30, swing: 0 };
          g.enemies = [e];
          const gait = Footwork.create();
          Footwork.advance(gait, e, 0);
          let last = gait.feet.map((f) => ({ ...f }));
          let prev = 0;
          for (let i = 1; i < 2 * hz; i++) {
            // Isolate the turn in place from voluntary movement and attacks.
            R.arrange(g, 1 / hz);
            Footwork.advance(gait, e, i / hz);
            let fixed = false;
            for (const [j, f] of gait.feet.entries()) {
              if (f.strike) {
                assert(f.down && f.locked && f.d !== prev);
                prev = f.d;
              }
              assert(Math.abs(f.turn) < 0.93);
              const o = last[j];
              if (f.locked && o.locked && Math.hypot(o.stampX - f.stampX, o.stampZ - f.stampZ) < 0.001)
                fixed = true;
              Object.assign(o, f);
            }
            assert(fixed, "lost support " + [zone, hz, turn, kind, i]);
          }
          assert(gait.steps >= 3 && gait.steps < 9);
          assert(gait.feet.every((f) => f.down && f.locked));
          assert.equal(gait.swivel, null);
          assert.equal(gait.hip, 0);
        }
});
