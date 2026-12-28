"use strict";
const { test } = require("node:test"), assert = require("node:assert/strict");
const B = require("../../js/frost/watchbill"), M = require("../../js/frost/gatewatch");
const W = require("../../js/frost/bastion"), F = require("../../js/frost/model");
const { run, duel } = require("./homecoming");
const days = require("./gatewatch-pc").train();
const city = (n) => run(201, structuredClone(days[n]));
function defend(g, hz = 60, ring = false) {
  assert(g.enter(W.zone, 1));
  for (let i = 0; i < 155 * hz && !g.result; i++) {
    if (ring && g.siege.signal >= 100) W.call(g);
    g.step(1 / hz);
  }
  assert(g.result);
  return g;
}
function verify(g) {
  const s = g.siege;
  let saved = 0, healed = 0;
  for (const gate of s.gates) {
    const r = gate.account;
    assert.equal(r.lost, gate.max - gate.hp + r.healed);
    assert.equal(r.losses.reduce((sum, points) => sum + points), r.lost);
    assert(r.low <= gate.max && r.low >= gate.max - gate.hp);
    assert(r.wave <= g.wave);
    saved += r.saved;
    healed += r.healed;
  }
  assert.equal(saved, s.muster ? s.muster.saved + s.muster.plateSaved : 0);
  assert.equal(healed, s.repairs);
}

test("debrief loss, intercepted points and actual repairs reconcile at three frame rates", () => {
  for (const hz of [30, 60, 144]) {
    for (const n of [0, 1, 6]) {
      const g = defend(city(n), hz, n === 6);
      verify(g);
      assert(B.worst(g.siege));
      if (n === 6) assert(g.siege.repairs && g.siege.muster.saved);
    }
  }
});
test("lost gates break ties by time and lead to the appropriate workshop without any automatic spending", () => {
  const g = defend(city(0));
  assert.equal(g.result, "defeat");
  const gate = B.worst(g.siege);
  assert.equal(gate.fell, Math.min(...g.siege.gates.filter((q) => !q.hp).map((q) => q.fell)));
  const saved = structuredClone(g.s);
  const a = B.advice(g, gate.id);
  assert.equal(a.post, -1);
  assert.equal(a.kind, a.cause === 1 ? 2 : 1);
  assert.equal(a.damage, Math.max(...gate.account.losses));
  assert.deepEqual(g.s, saved);
  for (const i of [3, -1, 0.1, null, "0", true, NaN]) assert.equal(B.advice(g, i), null);
  g.home();
  assert.equal(B.advice(g, gate.id), null);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
});
test("when an empty gate suffered the worst loss, point to a useful reserve instead of changing deployment", () => {
  const g = defend(city(1));
  const gate = B.worst(g.siege), plan = B.advice(g, gate.id);
  assert.equal(plan.id, 2);
  assert.equal(plan.role, 1);
  assert.equal(plan.post, 4);
  assert(plan.promote && !plan.change);
  const old = g.siege;
  g.home();
  assert(M.place(g, plan.post, 0));
  assert(g.enter(W.zone, 1));
  assert.deepEqual(g.siege.muster.lanes[plan.id].crew.map((p) => p.id), [plan.post]);
  assert(g.siege.gates.every((q) => !q.account.lost));
  assert(B.worst(old)?.account.lost);
});
test("perfect defense has no fictitious weak point and a live siege cannot generate a return order", () => {
  const g = city(6);
  assert(g.enter(W.zone, 1));
  assert.equal(B.advice(g, 0), null);
  assert.equal(duel(g, true), "victory");
  verify(g);
  assert.equal(B.worst(g.siege), null);
  assert.equal(B.advice(g, 0), null);
});
test("a fresh payday can replace the recommended reserve without changing anyone from the previous battle", () => {
  const g = defend(city(1));
  const ids = (s) => s.muster.lanes.flatMap((lane) => lane.crew.map((p) => p.id));
  assert.deepEqual(ids(g.siege), [2]);
  assert(B.advice(g, 2).promote);
  g.advance(g.s.time + Math.ceil(5000 * g.period));
  assert.equal(M.count(g.s), 2);
  assert(!B.advice(g, 2).promote);
  assert.deepEqual(ids(g.siege), [2]);
});
test("direction of aid follows the largest actual source even if one ram hit was larger than a single claw", () => {
  const g = defend(city(3));
  for (const cause of [0, 1, 2]) {
    const gate = { id: 1, max: 200, hp: 200, account: B.account() };
    g.siege.gates[gate.id] = gate;
    for (const [source, points] of [[cause, 10], [(cause + 2) % 3, 23], [cause, 15]]) {
      const before = gate.hp;
      gate.hp -= points;
      B.record(g, gate, source, points, before);
    }
    const plan = B.advice(g, gate.id);
    assert.equal(plan.role, [1, 0, 2][cause]);
    assert.equal(plan.cause, cause);
    assert.equal(plan.damage, 25);
    assert.equal(plan.post, 2);
    assert(!plan.promote);
  }
});
test("a side plate intercepts a cannon round once and reports it separately from lost durability", () => {
  const S = require("../../js/frost/saddlery"), g = city(6);
  const order = S.quote(g);
  assert(S.perform(g, "order", order.ticket));
  g.advance(g.s.time + Math.ceil(5000 * order.days * g.period));
  assert(S.perform(g, "issue", S.quote(g).ticket));
  defend(g);
  verify(g);
  assert(g.siege.muster.plateSaved > 0);
  assert(!S.issued(g.s));
});
test("a blow exceeding the remaining durability cannot inflate damage or the intercepted amount", () => {
  const g = { siege: {}, wave: 2 };
  const gate = { account: B.account(), hp: 2, max: 9 };
  B.record(g, gate, 2, 100, 9);
  assert.equal(gate.account.lost, 7);
  assert.equal(gate.account.saved, 2);
  gate.hp = 0;
  B.record(g, gate, 0, 50, 2);
  assert.deepEqual(gate.account.losses, [2, 0, 7]);
  assert.equal(gate.account.saved, 2);
  assert.equal(gate.account.wave, 2);
});
