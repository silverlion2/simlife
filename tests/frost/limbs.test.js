"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const L = require("../../js/frost/limbs");
const P = require("../../js/frost/physics");
const F = require("../../js/frost/model");
const near = (a, b) => assert(Math.abs(a - b) < 1e-10, a + " vs " + b);
const strike = (part = -1, surface = "plate", point = {}, extra = {}) => ({
  local: part,
  yaw: -part,
  point: {
    angle: 0,
    vertical: 0,
    push: Math.PI,
    speed: 1.03,
    elastic: P.surfaces[surface][0],
    mass: 1,
    ...point,
  },
  ...extra,
});
function at(p, t, n = 1) {
  const u = {};
  L.strike(u, p);
  for (let i = 0; i < n; i++) L.step(u, t / n);
  return L.sample(u);
}
function peaks(p) {
  const u = {},
    marks = ["pitch", "flex", "wrist"];
  L.strike(u, p);
  const data = {};
  for (let ms = 1; ms < L.lifetime * 1000; ms++) {
    L.step(u, 0.001);
    const a = L.sample(u).arms[0];
    for (const k of marks) {
      const amount = Math.abs(a[k]);
      if (!data[k] || data[k].amount < amount) data[k] = { ms, amount };
    }
  }
  return data;
}
test("shock runs down one shoulder, elbow and wrist before settling, with a slower soft backing", () => {
  const rigid = peaks(strike()),
    soft = peaks(strike(-1, "hide"));
  for (const p of [rigid, soft]) {
    assert(p.pitch.ms > 20 && p.pitch.ms < 55);
    assert(p.flex.ms - p.pitch.ms >= 17);
    assert(p.wrist.ms - p.flex.ms >= 17);
    for (const a of Object.values(p)) assert(a.amount > 0.14 && a.amount < 0.57);
  }
  for (const k of ["pitch", "flex", "wrist"]) {
    assert(rigid[k].ms < soft[k].ms);
    assert(rigid[k].amount < soft[k].amount);
  }
  const heavy = peaks(strike(-1, "plate", { mass: 4.08 }));
  assert(heavy.pitch.ms > rigid.pitch.ms && heavy.pitch.amount < rigid.pitch.amount);
  assert(peaks(strike(-1, "hide", {}, { gap: 1 })).pitch.amount > soft.pitch.amount);
});
test("facing at contact pins the direction to the struck shoulder through a turn", () => {
  for (const t of [0.02, 0.039, 0.07, 0.105, 0.21, 0.37, 0.7]) {
    const a = at(strike(-1, "plate", { push: Math.PI - 0.38, angle: 1.14 }, { facing: 0 }), t);
    const b = at(strike(1, "plate", { push: Math.PI + 0.38 }), t);
    near(a.nod, b.nod);
    near(a.yaw, -b.yaw);
    near(a.bank, -b.bank);
    for (const i of [0, 1])
      for (const k of ["pitch", "roll", "turn", "flex", "forearm", "wrist", "tilt"]) {
        const sign = ["pitch", "flex", "wrist"].includes(k) ? 1 : -1;
        near(a.arms[i][k], b.arms[1 - i][k] * sign);
      }
  }
  const initial = at(strike(), 0.012);
  assert(initial.arms[0].pitch > 0.09);
  near(initial.arms[0].wrist, 0);
  for (const q of Object.values(initial.arms[1])) near(q, 0);
  assert(at(strike(-1, "plate", { push: 0 }), 0.03).arms[0].pitch < 0);
  const front = at(strike(0), 0.05);
  near(front.arms[0].pitch, front.arms[1].pitch);
});
test("joint response is independent of polling, pause and tick subdivision and has an exact rest", () => {
  const u = {};
  L.strike(u, strike());
  for (const v of Object.values(L.sample(u).arms[0])) near(v, 0);
  for (const t of [0.021, 0.067, 0.097, 0.218, 0.54, 0.711]) {
    const first = at(strike(), t);
    for (const n of [2, 3, 6, 12, 30, 60, 90, 144, 240]) {
      const each = at(strike(), t, n);
      for (const i of [0, 1]) for (const k in first.arms[i]) near(first.arms[i][k], each.arms[i][k]);
    }
  }
  P.decay(u, 0.098);
  const sample = L.sample(u);
  assert.deepEqual(L.sample(u), sample);
  L.step(u, 0);
  assert.deepEqual(L.sample(u), sample);
  u.fall = 0.06;
  assert.equal(L.sample(u), null);
  u.fall = 0;
  L.step(u, L.lifetime);
  assert.equal(u.shocks, null);
  assert.equal(L.sample(u), null);
  L.strike(u, strike());
  P.clear(u);
  assert.equal(L.sample(u), null);
});
test("rapid sequences are bounded, preserve a new heavy hit and free expired shocks", () => {
  const u = {};
  L.strike(u, strike(-1, "hide", { speed: 2.4 }));
  for (let i = 0; i < 256; i++) {
    L.strike(u, strike(i % 2 ? 1 : -1, "plate", { speed: 0.35 }));
    assert(u.shocks.length <= L.cap);
    L.step(u, 0.0001);
  }
  assert(u.shocks.some((q) => q.force > 2));
  for (let i = 0; i < 45; i++) {
    L.strike(u, strike(-1, "cloth", { speed: 18, vertical: -1.6 }));
    L.step(u, 0.018);
    for (const a of L.sample(u).arms)
      for (const k in a) assert(Number.isFinite(a[k]) && Math.abs(a[k]) <= 0.571);
  }
  L.step(u, 0.695);
  assert(u.shocks.length < 3);
  L.step(u, 0.1);
  assert.equal(L.sample(u), null);
});
function field() {
  let calls = 0;
  const g = new F.World(
    F.initial(0),
    () => {},
    () => {
      calls++;
      return 0.57;
    },
  );
  assert(g.enter(0));
  g.intro = 0;
  Object.assign(g.h, { x: 0, z: 2, angle: Math.PI });
  const e = g.enemies[0];
  Object.assign(e, { hp: 1e4, max: 1e4, x: 0, z: 0, angle: 0, kind: 0, cool: 9 });
  g.enemies = [e];
  return { g, e, rolls: () => calls };
}
test("real weapon contact and wall impacts excite the same chain without replaying damage or rolls", () => {
  const { g, e, rolls } = field();
  g.hit(e, 10, "blade");
  assert.equal(e.shocks.length, 1);
  assert.equal(e.shocks[0].part, e.reaction.hit.local);
  const before = rolls();
  const state = () => JSON.stringify([g.s, g.tally, e.hp]);
  const record = state();
  for (let i = 0; i < 270; i++) {
    P.decay(e, 0.003);
    L.sample(e);
  }
  assert.equal(e.shocks, null);
  Object.assign(e, { x: 10.681, z: 0, knockX: 7.8, knockZ: -4 });
  P.advance(g, 0.021);
  assert.equal(e.shocks.length, 1);
  assert.equal(e.shocks[0].part, 1);
  assert.equal(rolls(), before);
  assert.equal(state(), record);
});
test("secondary damage, zero-force, muted and dead units cannot spawn a new limb wave", () => {
  const { g, e } = field();
  g.hit(e, 3, "direct");
  assert(!e.shocks);
  P.respond(g, e, { ...e.reaction.hit, source: "blade" }, true);
  assert(!e.shocks);
  L.strike(e, strike(-1, "hide", { speed: 0 }));
  e.fall = 0.4;
  L.strike(e, strike());
  assert(!e.shocks);
});
