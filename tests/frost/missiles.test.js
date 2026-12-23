"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  R = require("../../js/frost/formation"),
  B = require("../../js/frost/bulwark");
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
const M = require("../../js/frost/missiles"),
  I = require("../../js/frost/impact"),
  D = require("../../js/frost/fencing");
function lane(zone = 1, d = 5) {
  const f = field(zone);
  const { g, h, add } = f;
  h.z = d;
  h.angle = Math.PI;
  const mage = add(0, 0, 1);
  mage.squad = R.create(0);
  const guard = add(0, d + 1.54, 0, 0, 4);
  guard.stun = 2;
  const shoot = (high = false) => {
    mage.squad.loft = high;
    I.prepare(g, mage);
    const w = mage.wind;
    w.t = 0;
    I.step(g, mage, 0, true);
    return high ? g.danger.at(-1) : g.shots.at(-1);
  };
  return { ...f, mage, guard, shoot };
}
test("one in-flight frame is charged only the time left after releasing the staff", () => {
  for (const hz of [10, 15, 30, 60, 120, 240]) {
    const { g, mage, h, run } = lane(1, 6);
    I.prepare(g, mage);
    const orb = mage.wind.orb;
    const start = M.socket(mage, orb);
    run(0.6, hz);
    const p = g.shots[0];
    assert(p?.comet);
    assert(Math.abs(p.z - start.z - 5.5 * (0.6 - 0.401)) < 1e-7);
    assert(Math.abs(p.y - M.height(p.comet, 0.199)) < 1e-7);
    assert.equal(h.hp, 100000);
  }
});
test("a caster without a lane switches to a high shot. The warning is interruptible", () => {
  const { g, h, guard, mage, run, count } = lane();
  guard.z = 2.61;
  guard.stun = 6;
  mage.squad.held = 2.625;
  run(0.19);
  assert(mage.wind?.orb?.high);
  assert.equal(mage.wind.orb.z, h.z);
  mage.stun = 1;
  run(2);
  assert.equal(count("castHigh"), 0);
  assert.equal(count("blast"), 0);
  assert.equal(g.danger.length, 0);
  assert.equal(h.hp, 100000);
});
test("a high shot accelerates under gravity, lands on the announced point once, and may miss", () => {
  for (const zone of [0, 1, 2])
    for (const sidestep of [false, true]) {
      const { g, shoot, h, mage, run, count } = lane(zone);
      const lob = shoot(true);
      const start = M.path(lob),
        end = M.path(lob, lob.max);
      assert.equal(lob.shape, "lob");
      assert.equal(start.y, lob.start.y);
      assert(Math.abs(end.z - 5) < 1e-7 && Math.abs(end.y - 0.087) < 1e-7);
      const apex = M.path(lob, start.vy / 9.81);
      assert(apex.y > 2.9 && Math.abs(apex.vy) < 1e-6);
      assert(Math.abs(end.vy - start.vy + lob.max * 9.81) < 1e-7);
      if (sidestep) h.x = 1.6;
      mage.stun = 8;
      run(0.7);
      assert.equal(h.hp, 100000);
      assert.equal(g.danger.length, 1);
      run(1.1);
      assert.equal(g.danger.length, 0);
      assert.equal(count("blast"), 1);
      assert.equal(h.hp === 100000, sidestep);
    }
});
test("a sidestep can redirect an already released bolt to a moving ally of its owner", () => {
  for (const hz of [8, 20, 60, 120, 240]) {
    const { g, h, guard, run, shoot, count } = lane(0, 6.8);
    const p = shoot();
    guard.z = 4.02;
    guard.x = 1.41;
    h.x = -0.51;
    run(0.25, hz);
    const old = M.poses(g);
    // In this coarse tick the projectile and a blocking guard swap
    // sides. Neither of the two sampled endpoints is inside its body.
    guard.x = -1.41;
    assert.equal(M.fly(g, p, 0.492, old), false);
    assert.equal(g.tally.stray, 1);
    assert.equal(count("orbStop"), 1);
    assert.equal(g.tally.strayDamage, 890);
    assert.equal(g.tally.hits, 0);
    assert.equal(h.hp, 100000);
    assert.equal(g.tally.absorbed, 0);
  }
});
test("a successful dash earns one dodge and lets the shot through to the pursuer", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, h, guard, shoot, run, count } = lane(zone);
    const p = shoot();
    run(0.491);
    g.h.inv = 0.48;
    g.evading = 0.36;
    run(0.71);
    assert.equal(g.tally.stray, 1);
    assert.equal(count("parry"), 1);
    assert.equal(count("orbStop"), 1);
    assert.equal(h.hp, 100000);
    assert.equal(guard.hp, 4110);
    assert.equal(g.tally.hits, 0);
    assert.equal(g.tally.crits, 0);
    assert(g.tally.dealt.every((n) => n === 0));
    assert.equal(g.shots.length, 0);
    assert(p.comet.evaded);
  }
});
test("facing an incoming shot with a timed brace returns it before the body and consumes the missile", () => {
  const { g, h, mage, guard, run, shoot, count } = lane(2);
  shoot();
  run(0.37);
  assert(D.guard(g, mage));
  run(0.71);
  assert.equal(g.art.parried, 1);
  assert.equal(count("deflect"), 1);
  assert.equal(g.tally.stray, 0);
  assert.equal(guard.hp, guard.max);
  assert.equal(h.hp, 100000);
  assert(mage.hp < mage.max);
  assert.equal(g.shots.length, 0);
});
test("a shield turned toward its caster intercepts first across all three materials, even in one tick", () => {
  for (let zone = 0; zone < 3; zone++)
    for (const early of [true, false]) {
      const { g, guard, shoot, h, log } = lane(zone, 6.2);
      const p = shoot();
      delete p.comet.grace;
      guard.x = 0;
      guard.z = 4.49;
      guard.stun = 0;
      guard.angle = Math.PI;
      guard.buckler = B.create(zone, true);
      const before = guard.buckler.hp;
      const old = M.poses(g);
      if (!early) guard.z -= 0.31;
      assert.equal(M.fly(g, p, 1.3, old), false);
      assert.equal(guard.hp, guard.max);
      assert.equal(h.hp, 100000);
      assert(guard.buckler.hp < before);
      assert.equal(g.tally.stray, 1);
      assert.equal(g.tally.strayDamage, 0);
      assert.equal(g.tally.blockedByShield, 0);
      const event = log.find((p) => p.type === "shieldHit");
      assert(event.p.point.z < guard.z - 0.54);
      assert.equal(event.p.material, B.styles[zone].material);
    }
});
test("blockers are ordered in flight and one accidental kill grants only the regular kill reward", () => {
  for (const reverse of [false, true]) {
    const { g, h, add, guard, shoot, count } = lane(0, 7);
    const p = shoot();
    delete p.comet.grace;
    const first = add(0.11, 3.192);
    first.hp = 1;
    guard.z = 4.24;
    if (reverse) g.enemies.reverse();
    const old = g.s.kills;
    assert.equal(M.fly(g, p, 1.25, M.poses(g)), false);
    assert.equal(count("death"), 1);
    assert.equal(g.s.kills, old + 1);
    assert.equal(guard.hp, guard.max);
    assert.equal(h.hp, 100000);
    assert.equal(g.tally.strayDamage, 1);
    assert.equal(g.tally.hits, 0);
  }
});

test("the play-along drill follows both player cues, stops after the third cast and restarts cleanly", () => {
  for (const hz of [10, 30, 60, 120]) {
    const s = F.initial(1),
      g = new F.World(
        s,
        () => {},
        () => 0.542,
      );
    D.practice(g, 0, 8);
    let defended = false,
      slipped = false,
      after = false,
      tick = 0;
    for (; tick < 32 * hz; tick++) {
      const t = M.cue(g);
      if (!defended && t.approach && !t.task && t.eta < 0.144) {
        D.guard(g);
        defended = true;
      }
      if (!slipped && t.task === 1 && t.eta < 0.24) {
        g.use(4);
        slipped = true;
      }
      if (g.danger[0] && !after) {
        g.direction(0, 1);
        after = true;
      }
      if (g.h.z > 2) g.direction(0, 0);
      let left = 1 / hz;
      while (left > 1e-7) {
        const dt = Math.min(left, 0.025);
        g.step(dt * D.tempo(g));
        left -= dt;
      }
      if (g.tally.avoidedLobs) break;
    }
    assert.deepEqual([g.tally.stray, g.art.parried, g.tally.avoidedLobs, g.tally.taken], [1, 1, 1, 0]);
    assert(g.practice.finished > 0);
    g.direction(0, 0);
    for (let i = 0; i < 360; i++) g.step(0.025);
    assert.equal(g.enemies[0].turn, 3);
    assert.equal(D.score(g).elapsed, g.practice.finished - g.practice.started);
    assert.equal(g.s.kills, 0);
    assert.equal(g.tally.taken, 0);
    assert.equal(D.practice(g, 0, 8, true), true);
    assert.equal(g.practice.finished, undefined);
    assert.equal(g.enemies[0].turn, 0);
    assert.equal(g.tally.stray, 0);
    assert.equal(g.art.parried, 0);
    assert.equal(g.tally.avoidedLobs, 0);
    g.home();
    assert.equal(g.town, true);
  }
});
