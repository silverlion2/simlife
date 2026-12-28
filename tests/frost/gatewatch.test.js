"use strict";
const { test } = require("node:test"), assert = require("node:assert/strict");
const W = require("../../js/frost/bastion"), M = require("../../js/frost/gatewatch");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const O = require("../../js/frost/ordinance"), Q = require("../../js/frost/quarrel");
const { run, duel } = require("./homecoming");
const days = require("./gatewatch-pc").train();
const city = (n = 6, emit = () => {}) => run(201, structuredClone(days[n]), emit);
const field = (g = city()) => {
  assert(g.enter(W.zone, 1));
  return g;
};
const reload = (s) => F.load(JSON.stringify(s), s.time);
const active = (g) => g.siege.muster?.lanes.flatMap((lane) => lane.crew) || [];
const wait = (g, dt = 1 / 60) => {
  while (g.intro > 0) g.step(dt);
};
const advance = (g, seconds, hz = 60) => {
  for (let k = 0; k < seconds * hz && !g.result; k++) g.step(1 / hz);
};
const duty = (g, role) => {
  for (let id = 0; id < 6; id++) M.equip(g, id, role);
  return g;
};
test("old saves gain orders only, duplicate or forged duty positions are rejected", () => {
  const s = F.initial(0), old = structuredClone(s);
  delete old.bastion.muster;
  assert.deepEqual(reload(old), s);
  assert.equal(M.count(s), 0);
  for (const patch of [
    null, { roles: [2] }, { order: [0, 1, 2, 3, 4, 4] }, { order: [0, 1, 2, 3, 4, 6] },
    { roles: [1, 2, -1, 0, 1, 2] }, { roles: [1, 2, 3, 0, 1, 2] }, { order: [0, 1, 2, 3, 4, 5, 6] },
    { order: [false, 1, 2, 3, 4, 5] }, { roles: [0.2, 1, 2, 2, 0, 1] },
  ]) {
    const changed = structuredClone(s);
    changed.bastion.muster = patch ? { ...M.initial(), ...patch } : null;
    assert.throws(() => reload(changed), /存档/);
  }
});
test("six city settlements train one at a time and only field the duty paid in bread and tax", () => {
  let cloth = 0, wages = 0, rations = 0;
  for (const [n, s] of days.entries()) {
    const g = field(city(n));
    assert.deepEqual(reload(s), s);
    assert.equal(M.count(s), n);
    assert.deepEqual(active(g).map((p) => p.id).sort(), M.initial().order.slice(0, n).sort());
    if (n) {
      const r = s.civic.edict.last;
      assert.equal(r.duty, n);
      cloth += r.stitched;
      wages += r.wage;
      rations += r.army[0] + r.army[1];
    } else {
      assert.equal(g.siege.muster, null);
      assert(!M.urge(g, 0));
    }
  }
  assert.deepEqual([cloth, wages, rations], [6, 12, 12]);
  const training = city();
  training.practice = { sluice: {} };
  assert.equal(M.begin(training, [], W.fronts[0]), null);
  const g = city();
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(g.s), watch: 0 }).ticket));
  assert.equal(field(g).siege.muster, null);
});
test("a watch follows the player priority, with one snapshot even across a civilian payday", () => {
  const g = city(1), s = g.s, before = structuredClone(s);
  for (const bad of [null, -1, 6, 7, 1.33, false, NaN]) {
    assert(!M.place(g, bad, 0) && !M.place(g, 0, bad));
    assert(!M.equip(g, bad, 0) && !M.equip(g, 0, bad));
  }
  assert(!M.place(g, 2, 0));
  assert(!M.equip(g, 2, 0));
  assert.deepEqual(s, before);
  assert(M.place(g, 5, 0));
  assert(M.equip(g, 5, 1));
  assert.deepEqual(s.civic, before.civic);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(reload(s), s);
  field(g);
  const [u] = active(g);
  assert.deepEqual([u.id, u.role, u.lane, u.priority], [5, 1, 2, 0]);
  g.advance(s.time + Math.ceil(g.period * 5000));
  assert.equal(O.muster(s), 2);
  assert.deepEqual(active(g), [u]);
  assert(!M.place(g, 0, 2) && !M.equip(g, 5, 0));
  wait(g);
  assert(!M.urge(g, 0) && !M.urge(g, 1) && M.urge(g, 2));
});
test("one gate can spend a quarter call, two can compete with the full emergency bell", () => {
  const g = field(), s = g.siege, q = s.muster;
  assert(!M.urge(g, 0));
  wait(g);
  const start = s.signal;
  const archer = q.lanes[1].crew[0];
  archer.recovery = 2;
  assert(!M.urge(g, -1) && !M.urge(g, 3) && !M.urge(g, 1.1));
  assert(M.urge(g, 1));
  assert.equal(archer.recovery, 0);
  assert(!M.urge(g, 1));
  assert.equal(s.signal, start - M.cost);
  assert.equal(q.lanes[1].flag, M.duration);
  assert(M.urge(g, 2));
  assert(!M.urge(g, 0));
  assert(!W.call(g));
  assert.equal(q.orders, 2);
  advance(g, 0.75);
  const regular = q.lanes[0].crew[1];
  assert(archer.recovery < regular.recovery - 0.31);
  advance(g, 3.5);
  assert.equal(q.lanes[1].flag, 0);
  const plain = field(city(0));
  wait(plain);
  advance(plain, 17);
  assert(W.call(plain));
  assert.equal(plain.siege.uses, 1);
});

test("a gate that falls cannot start another shot, bolts already loosed still land", () => {
  for (const hz of [30, 60, 144]) {
    const impacts = [];
    const g = field(city(1, (key, p) => {
      if (key === "watchStrike") impacts.push(p);
    }));
    const s = g.siege, q = s.muster, gate = s.gates[1];
    for (const a of s.gates) a.clock = 90;
    for (let k = 0; k < hz * 3 && !q.flights.length; k++) g.step(1 / hz);
    assert.equal(q.flights.length, 1);
    const bolt = q.flights[0];
    assert.equal(bolt.age, 0);
    assert(Math.abs(Math.hypot(bolt.vx, bolt.vy, bolt.vz) - 26.6) < 1e-8);
    gate.hp = 0;
    assert(!M.urge(g, 1));
    advance(g, 4, hz);
    assert.equal(q.flights.length, 0);
    assert.equal(q.bolts, 1);
    assert.equal(q.hits, 1);
    assert.equal(impacts.length, 1);
    assert(q.damage > 0);
  }
});
test("a real defensive action can spend a loaded shutter only once and records the HP protected", () => {
  const g = field(duty(city(), 2)), s = g.siege, q = s.muster, lane = q.lanes[0];
  const gate = lane.gate;
  wait(g);
  assert.equal(M.block(g, gate, 100), 100);
  s.flights.push({ kind: 4, target: gate, arrival: 1, elapsed: 0.59, returning: true });
  M.step(g, 0.21);
  assert.equal(lane.crew[0].lift, 0);
  s.flights.at(-1).returning = false;
  M.step(g, 0.07);
  assert.equal(M.block(g, gate, 100), 100);
  M.step(g, 0.08);
  assert.equal(M.block(g, gate, 100), 45);
  assert.equal(M.block(g, gate, 100), 100);
  assert.deepEqual([q.blocks, q.saved], [1, 55]);
  assert(M.urge(g, 0));
  M.step(g, 0.17);
  assert.equal(M.block(g, gate, 100), 25);
  assert.deepEqual([q.blocks, q.saved], [2, 130]);
});

test("the timber spans the middle gate, rolls downhill and hits each crossed shell only once", () => {
  for (const hz of [30, 60, 144]) {
    const g = field(duty(city(1), 1)), s = g.siege, q = s.muster;
    const [u] = active(g), gate = s.gates[u.lane];
    const [a, b, outside] = g.enemies;
    const targets = [[a, -0.93, 5.87], [b, 1.02, 4.83], [outside, 3.716, 3.377]];
    g.intro = 0;
    for (const [e, dx, z] of targets) { e.x = gate.x + dx; e.z = z; }
    for (let i = 0; i < hz && !q.flights.length; i++) M.step(g, 1 / hz);
    const log = q.flights[0];
    assert(log.log && log.u === u);
    const rest = M.at(log, log.life);
    assert(Math.abs(rest.y - M.timber.radius) < 1e-8);
    assert(Math.abs(rest.z - (log.sz - M.roles[1].reach)) < 1e-8);
    const initial = targets.map(([e]) => e.hp);
    for (let i = 0; i < hz * 3; i++) {
      Q.frame(s, g.enemies, 1 / hz);
      M.step(g, 1 / hz);
    }
    assert.deepEqual([q.swept, q.logs, log.seen.size], [2, 1, 2]);
    assert(a.hp < initial[0] && b.hp < initial[1]);
    assert.equal(outside.hp, initial[2]);
    assert(a.slow >= 1.28 && b.slow >= 1.28);
    assert.equal(q.damage, initial[0] + initial[1] - a.hp - b.hp);
  }
});
test("a priority archer leads its moving mark, a nearer carapace can intercept the shot", () => {
  for (const hz of [30, 60, 144]) {
    const g = field(city(1)), s = g.siege, q = s.muster;
    const [u] = active(g);
    const [mark, near] = g.enemies;
    g.enemies = [mark];
    g.intro = 0;
    Object.assign(mark, { x: u.x + 0.3, z: u.z - 10 });
    for (let k = 0; k < hz && !q.flights.length; k++) {
      mark.x += 2.5 / hz;
      Q.frame(s, g.enemies, 1 / hz);
      M.step(g, 1 / hz);
    }
    const p = q.flights[0], age = (mark.z - p.sz) / p.vz;
    assert(Math.abs(M.at(p, age).x - mark.x - 2.5 * age) < 0.01);
    const point = M.at(p, age * 0.73);
    Object.assign(near, { x: point.x, z: point.z, kind: 2 });
    g.enemies.push(near);
    const old = mark.hp;
    for (let k = 0; k < hz; k++) {
      mark.x += 2.5 / hz;
      Q.frame(s, g.enemies, 1 / hz);
      M.step(g, 1 / hz);
    }
    assert.equal(q.hits, 1);
    assert.equal(mark.hp, old);
    assert(p.seen.has(near));
  }
});
test("an actual three-wave defense uses all three roles, rewards are unchanged, duty is not re-billed", () => {
  const g = field(), s = g.siege, q = s.muster;
  const previous = structuredClone(g.s.civic.edict);
  advance(g, 144);
  assert.equal(g.result, "victory");
  assert.equal(s.award, 3 + Number(s.broken === 0));
  assert(q.bolts > 0 && q.hits > 0 && q.logs > 0 && q.swept > 0 && q.blocks > 0 && q.saved > 0);
  assert(q.hits <= q.bolts && q.damage > q.saved);
  assert(!M.urge(g, 1));
  assert.deepEqual(g.s.civic.edict, previous);
  g.home();
  assert.deepEqual(reload(g.s), g.s);
  field(g);
  assert.equal(g.siege.muster.damage, 0);
  assert.equal(duel(g, true), "victory");
});

test("an issued side plate absorbs one actual cannon hit on an occupied gate, never a melee blow or drill", () => {
  const S = require("../../js/frost/saddlery");
  const deflections = [];
  const g = city(6, (key, mark) => {
    if (key === "braceGate" && mark.plate) deflections.push({ saved: mark.saved, wave: g.wave });
  });
  const s = g.s, order = S.quote(g);
  assert(S.perform(g, "order", order.ticket));
  g.advance(s.time + Math.ceil(g.period * 5000 * order.days));
  assert(S.perform(g, "issue", S.quote(g).ticket));
  const saved = reload(s);
  assert(M.armed(s));
  assert.equal(M.begin({ ...g, practice: {}, zone: 5 }, [], W.fronts[0]), null);
  assert(M.armed(s));
  const standDown = run(201, structuredClone(saved));
  assert(C.edictApply(standDown, C.edictQuote(standDown, { ...O.policy(standDown.s), watch: 0 }).ticket));
  assert.equal(field(standDown).siege.muster, null);
  assert(M.armed(standDown.s));
  const retreat = field(run(201, saved));
  assert(retreat.siege.muster.plate);
  retreat.home();
  assert(!M.armed(retreat.s));
  assert(!field(retreat).siege.muster.plate);
  field(g);
  const q = g.siege.muster;
  assert(q.plate && !M.armed(s));
  assert.equal(M.block(g, g.siege.gates[1], 21), 21);
  assert(q.plate && !q.plateSaved);
  advance(g, 144);
  assert.equal(deflections.length, 1);
  assert.equal(deflections[0].wave, 2);
  assert.equal(q.plateSaved, deflections[0].saved);
  assert(q.plateSaved > 0 && !q.plate);
});

test("a pennant honors a direct attack order before camera aim without granting automatic focus", () => {
  for (const mode of ["auto", "camera", "click", "unguided"]) {
    const g = field(city(1));
    const [u] = active(g), [click, gun, focus] = g.enemies;
    g.intro = 0;
    Object.assign(click, { x: u.x + 3, z: u.z - 9 });
    Object.assign(gun, { x: u.x, z: u.z - 9, kind: 1 });
    Object.assign(focus, { x: u.x - 3, z: u.z - 9 });
    if (mode !== "unguided") assert(M.urge(g, 1));
    if (mode !== "auto") g.sight = focus;
    if (mode === "click" || mode === "unguided") g.click(click);
    M.step(g, 0.01);
    const expected = mode === "camera" ? -3 : mode === "click" ? 3 : 0;
    assert(Math.abs(u.yaw - Math.atan2(expected, -9)) < 1e-6, mode);
  }
});
