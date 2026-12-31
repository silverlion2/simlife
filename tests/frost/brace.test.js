"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  B = require("../../js/frost/brace"),
  cadence = require("../../js/frost/cadence"),
  P = require("../../js/frost/physics");
function arena(zone = 0, id = 0, sole = 0) {
  const s = F.initial(19);
  s.wins = [2, 2, 2];
  s.equip[0] = A.styled(s.equip[0], id, 1, 0);
  const events = [];
  const g = new F.World(
    s,
    (k, p) => events.push([k, p]),
    () => 0.718,
  );
  if (!D.practice(g, zone, 7)) throw Error("yard");
  g.intro = 0;
  g.h.hp = 5000;
  const e = g.enemies[0];
  Object.assign(g.h, { x: 0, z: 0.04, angle: Math.PI });
  Object.assign(e, { x: 0, z: -2.025, angle: 0 });
  if (sole) g.s.equip[3].imprint = { ...g.s.equip[3].imprint, sole, forged: true };
  const wait = (t, hz = 120) => {
    for (let i = 0; i < Math.ceil(t * hz); i++) g.step(Math.min(1 / hz, t - i / hz));
  };
  const brace = () => D.guard(g, e, "Shift");
  const hit = () => g.hurt(30, e, "claw", e);
  return { g, e, a: g.art, h: g.h, brace, wait, hit, events };
}

test("a completed roll preserves the full high-guard lowering pose without extending cover", () => {
  for (const frames of [[1 / 60], [1 / 120], [0.014, 0.016, 0.03, 0.048, 0.064, 0.024]]) {
    const g = new F.World(F.initial(0));
    assert(g.roam());
    const view = { game: g, hold: 0, feedback: 1 };
    const h = g.h, x = h.x;
    let frame = 0;
    function paint() {
      cadence.run(view, frames[frame++ % frames.length], (dt) => {
        g.step(dt);
        return dt;
      });
    }
    g.direction(1, 0);
    g.use(4);
    g.direction(0, 0);
    while (g.time < 0.54) paint();
    assert(Math.abs(h.x - x - 22 * 0.18) < 1e-8);
    assert.equal(h.dash, 0);
    const ahead = { x: h.x + 6, z: h.z };
    assert(D.guard(g, ahead, "Shift") && B.adjust(g, true));
    while (g.time < 1.2) paint();
    assert.equal(B.elevation(g.art.brace), 1);
    D.lower(g, "Shift");
    const start = g.time;
    do {
      const progress = (g.time - start) / B.lowering;
      assert(Math.abs(D.pose(g).action.ease - (1 - progress)) < 1e-8);
      assert(!D.incomingGuard(g, ahead));
      paint();
    } while (g.time < start + B.lowering - 1e-8);
    assert(!D.pose(g).action?.ease);
  }
});

test("drinking a potion cannot turn a raised shield or change its interception arc", () => {
  const { g, h, e, a, wait } = arena();
  h.hp = g.attributes.hp - 13;
  const other = { x: h.x, z: h.z + 2 };
  assert(D.guard(g, other, "Shift"));
  wait(0.56);
  const { angle, pots } = h, spent = a.brace.spent;
  assert(a.brace.raised && g.opponent === e);
  assert(!D.incomingGuard(g, e));
  assert(g.use(5));
  assert.equal(h.hp, g.attributes.hp);
  assert.equal(h.pots, pots - 1);
  assert(h.cd[5] > 0);
  assert.equal(h.angle, angle);
  assert.equal(a.brace.spent, spent);
  assert(!D.incomingGuard(g, e));
  assert(D.incomingGuard(g, other));
});

test("a tap keeps the counter window, never restarting it while held", () => {
  for (let id = 0; id < 7; id++)
    for (const sustain of [false, true]) {
      const { a, g, h, e, wait, hit, brace } = arena(0, id);
      assert(brace());
      if (!sustain) D.lower(g, "Shift");
      wait(0.132);
      const hp = h.hp;
      hit();
      assert.equal(h.hp, hp);
      assert.equal(a.parried, 1);
      if (sustain && [0, 1, 2, 4].includes(id)) {
        assert(a.brace.follow && a.guard > 0 && a.guard < D.brace - D.perfect);
        D.lower(g, "Shift");
      }
      assert.equal(a.brace.trigger, null);
      wait(0.68);
      assert(!a.guard && !a.brace.raised);
      assert.equal(a.brace.spent, 0);
      assert(!D.guard(g, e, "bar6"), "cannot skip the recovery");
      wait(0.101);
      assert(D.guard(g, e, "bar6"));
      wait(0.053);
      if (!sustain) D.lower(g, "bar6");
      wait(0.67);
      assert.equal(!!a.guard, sustain && [0, 1, 2, 4].includes(id));
      if (!a.guard) continue;
      hit();
      assert(h.hp < hp);
      assert.equal(a.parried, 1);
      assert.equal(g.tally.braces, 1);
      assert(a.guard > 0 && !a.block.strong);
      D.lower(g, "bar1");
      assert(a.brace.raised);
      D.lower(g, "bar6");
      assert(!a.guard && !a.brace.raised);
    }
});
test("sustained pressure keeps its time, rear and stamina gates across tick rates", () => {
  const readings = [];
  for (const hz of [24, 30, 60, 120, 240]) {
    const { a, g, e, h, wait, brace } = arena();
    assert(brace());
    wait(1.471, hz);
    const spent = (1.471 - B.lowerAfter) * B.drain;
    assert(Math.abs(spent - a.brace.spent) < 1e-6);
    assert(!D.incomingGuard(g, { ...e, z: h.z + 1 }));
    assert(!D.incomingGuard(g, { ...e, x: h.x + 1.8, z: h.z - 0.427 }));
    assert(D.incomingGuard(g, e));
    g.hurt(32, { ...e, z: h.z + 1 }, "claw");
    assert.equal(g.tally.taken, 32);
    assert.equal(g.tally.braces, 0);
    wait(0.5, hz);
    D.lower(g, "Shift");
    assert.equal(a.guard, 0);
    const left = B.read(g).left;
    wait(0.52, hz);
    assert.equal(B.read(g).left, left);
    wait(0.9, hz);
    readings.push(B.read(g).left);
    wait(4, hz);
    assert.equal(a.brace.spent, 0);
    assert(brace());
    wait(6.04, hz);
    assert(!a.guard);
    assert.equal(g.tally.exhausted, 1);
    assert.equal(a.brace.trigger, null);
    wait(4.6, hz);
    assert(!a.guard && !a.brace.spent);
  }
  assert(Math.max(...readings) - Math.min(...readings) < 1e-6);
});
test("the third hit overcomes a fresh arm and drives the same impulse into different soles", () => {
  const readings = [];
  for (const sole of [0, 1, 3, 4]) {
    const { a, g, h, wait, hit, brace, events } = arena(2, 0, sole);
    assert(brace());
    wait(0.65);
    const distance = [],
      loss = [],
      speed = [];
    for (let j = 0; j < 3; j++) {
      const z = h.z,
        hp = h.hp;
      hit();
      speed.push(h.knockZ);
      assert.equal(h.knockZ, a.block.speed);
      assert(a.block.endure);
      assert.equal(a.block.exhausted, j === 2);
      wait(0.36);
      distance.push(h.z - z);
      loss.push(hp - h.hp);
    }
    assert(Math.abs(distance[0] - distance[1]) < 0.0001);
    assert(distance[2] > distance[0] * 1.95);
    assert(loss[0] === loss[1] && loss[2] > loss[0]);
    assert(!a.guard && a.defense > 0);
    assert.equal(g.tally.blocked, 3);
    assert.equal(g.tally.braces, 3);
    assert.equal(g.tally.exhausted, 1);
    assert.equal(events.filter(([k]) => k === "guardSpent").length, 1);
    readings.push({ distance, loss, speed });
  }
  for (const q of readings.slice(1)) {
    assert.deepEqual(q.speed, readings[0].speed);
    assert.deepEqual(q.loss, readings[0].loss);
  }
  for (let i = 0; i < 3; i++) {
    const [flat, spiked, iron, spring] = readings.map((q) => q.distance[i]);
    assert(spiked < iron && iron < flat && flat < spring);
    assert(Math.abs(spiked / flat - 0.56) < 0.009);
    assert(Math.abs(spring / flat - 1.28) < 0.027);
  }
});
test("absorbed blows push once, a dash and a shield drive cannot leave the hold latched", () => {
  const { g, e, h, a, brace, hit, wait } = arena();
  assert(brace());
  wait(0.512);
  h.ward = 300;
  hit();
  assert.equal(g.tally.taken, 0);
  assert(h.knockZ > 3 && a.block.endure && a.brace.raised);
  const speed = h.knockZ;
  wait(0.06);
  assert(h.z > 0.1 && h.knockZ < speed);
  g.use(4);
  assert(h.dash > 0 && !a.brace.raised);
  wait(0.39);
  assert(!a.guard && a.brace.trigger === null);
  const q = arena();
  q.h.z = q.e.z + 1.56;
  assert(q.brace());
  q.wait(0.55);
  assert(q.a.brace.raised);
  assert(D.drive(q.g));
  q.wait(0.29);
  assert.equal(q.g.tally.bashes, 1);
  assert(!q.a.brace.raised && !q.a.guard && q.a.brace.trigger === null);
});
test("the live two-enemy drill measures a real hold and releases all fatigue on reset", () => {
  for (const zone of [0, 1, 2]) {
    const { g, wait } = arena(zone);
    assert(D.practice(g, zone, 2, true));
    wait(0.36);
    assert(D.guard(g, g.enemies[0], "keyShiftRight"));
    if (zone === 1) assert(B.adjust(g, true));
    wait(2.2);
    assert(g.tally.braces >= 1 && g.practice.displacement?.player);
    assert(g.practice.displacement.distance > 0.18);
    assert(Math.abs(g.practice.displacement.distance - Math.hypot(g.h.x, g.h.z - 2.55)) < 0.02);
    if (zone === 0) assert(g.h.x > 0.04, "a sweep carries the raised board sideways");
    const d = g.practice.displacement.distance;
    D.lower(g);
    g.direction(1, 0);
    wait(0.21);
    assert.equal(g.practice.displacement.distance, d);
    assert(D.practice(g, zone, 2, true));
    assert(!g.practice.displacement && !g.art.brace.spent);
    assert.equal(g.tally.braces, 0);
    assert.equal(g.tally.exhausted, 0);
  }
});
test("greater armor, block and impact affixes increase the shield reserve", () => {
  const { g } = arena(),
    s = g.attributes;
  const baseline = B.capacity(s);
  assert.equal(baseline, 72);
  assert(B.capacity({ ...s, armor: s.armor + 49 }) > baseline);
  assert(B.capacity({ ...s, block: s.block + 0.18 }) > baseline);
  assert(B.capacity({ ...s, m: { ...s.m, force: 32 } }) > baseline);
});
test("kite, sun and tower grips trade pivot speed, coverage and transfer, not a second passive block", () => {
  const report = [];
  for (const skin of [0, 1, 2]) {
    const { g, a, h, hit, wait, brace } = arena();
    const b = B.form(skin);
    g.s.equip[9] = A.styled(g.s.equip[9], skin, 1, 0);
    assert(brace());
    wait(0.665);
    assert(a.brace.raised);
    assert.equal(B.plate(g), b);
    assert(Math.abs(a.brace.spent - 0.4 * b.drain) < 0.00001);
    for (const s of [1, -1]) {
      assert(B.covers(g, s * (b.half - 0.0001)));
      assert(!B.covers(g, s * (b.half + 0.0001)));
    }
    hit();
    const speed = h.knockZ,
      life = h.hp;
    g.direction(1, 0);
    wait(0.2);
    assert.equal(h.angle, Math.PI, "do not pivot on recoil");
    g.direction(0, 0);
    wait(0.22);
    const z = h.z;
    const spent = a.brace.spent;
    g.direction(1, 0);
    wait(0.25);
    assert(Math.abs(((Math.PI - h.angle) * 180) / Math.PI - b.turn / 4) < 1e-6);
    assert(Math.abs(a.brace.spent - spent - 0.25 * b.drain - (Math.PI - h.angle) * 2.5) < 0.00001);
    wait(0.5);
    assert(Math.abs(Math.PI / 2 - h.angle) < 0.000001);
    assert(Math.hypot(h.x, h.z - z) < 0.002, "turn on the spot");
    D.lower(g);
    assert(!a.guard && D.pose(g).action.ease > 0);
    assert(!D.incomingGuard(g, { x: h.x + 1, z: h.z }));
    wait(0.265);
    assert.equal(a.brace.ease, 0);
    report.push({ speed, life, b });
  }
  const [kite, sun, tower] = report;
  assert(kite.b.turn > sun.b.turn && sun.b.turn > tower.b.turn);
  assert(sun.b.half > tower.b.half && tower.b.half > kite.b.half);
  assert(kite.speed > sun.speed && sun.speed > tower.speed);
  assert(kite.life === tower.life && tower.life === sun.life);
  assert(Math.abs(tower.speed / kite.speed - 0.735) < 0.0001);
});
test("an early interception keeps the held key after the one counter window", () => {
  for (const age of [0.006, 0.14, 0.194, 0.25]) {
    const { a, brace, wait, hit, h, g } = arena();
    assert(brace());
    wait(age);
    hit();
    assert(a.brace.follow && !a.brace.raised);
    assert.equal(a.parried, age < 0.18 ? 1 : 0);
    assert(a.guard > 0 && a.guard < D.brace - D.perfect);
    wait(0.422);
    assert(a.brace.raised && a.guard > 0);
    const life = h.hp;
    hit();
    assert.equal(g.tally.braces, 1);
    assert.equal(a.parried, age < 0.18 ? 1 : 0);
    assert(h.hp < life);
    assert(!h.reaction && h.flex, "chip must not enter a second body hit");
    D.lower(g);
    assert(!a.guard && !a.brace.follow);
  }
});
