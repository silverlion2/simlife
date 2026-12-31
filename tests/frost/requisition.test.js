"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const P = require("./homecoming");
const { market } = require("./breadline-run");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const I = require("../../js/frost/itinerary");
const R = require("../../js/frost/requisition");
const heard = (g, p) => g.s.stock.every((n, i) => n >= p[i]);
function verify(g, p, expected, away = false) {
  const s = g.s,
    record = structuredClone(s);
  const before = R.plan(g, p);
  assert.deepEqual(s, record);
  if (expected) assert.equal(before.status, expected);
  if (before.signable) assert(R.send(g, p, before.stamp));
  const { forecast: q } = before;
  assert(q);
  const end = s.time + q.seconds * 1000;
  const count = s.laps;
  g.advance(end - 1, away);
  assert(!heard(g, p));
  assert.equal(s.laps - count, q.count - 1);
  assert.deepEqual(F.load(JSON.stringify(s), s.time).stock, s.stock);
  // The world clock is in milliseconds. Allow the time of the proposed
  // deposit to fall between two frames, with different periods per leg.
  g.advance(end + 0.01, away);
  assert(heard(g, p));
  assert.equal(s.laps - count, q.count);
  assert.deepEqual(s.stock, q.stock);
  assert.equal(R.plan(g, p).status, "ready");
  assert.deepEqual(F.load(JSON.stringify(s), s.time).stock, s.stock);
  return before;
}
test("a two-material shortage is satisfied on the predicted fight, then the home patrol continues", () => {
  for (const away of [false, true]) {
    const g = P.run(),
      p = [200, 220, 1, 0, 350];
    const plan = verify(g, p, "send", away);
    assert.equal(plan.stay.count, 84);
    assert.equal(plan.forecast.count, 54);
    assert.deepEqual(plan.order, [[1, 15]]);
    assert.equal(plan.forecast.leaders, 10);
    assert.equal(I.here(g.s), 0);
    assert.equal(I.current(g.s), undefined);
  }
});
test("a real, unaffordable borough plan can stay on the table until its final delivery", () => {
  const g = market();
  assert(g.setRoute(1));
  g.designing = true;
  const plan = B.quote(g.s, B.settlement());
  assert(plan.changed && !plan.afford && !plan.error);
  assert(!C.develop(g, plan));
  const before = g.s.civic.south?.tiles;
  const result = verify(g, plan.payment, "send");
  assert(!I.current(g.s));
  assert.equal(I.here(g.s), 1);
  assert.deepEqual(g.s.civic.south?.tiles, before);
  assert(C.develop(g, plan));
  assert(!C.develop(g, plan));
  assert.deepEqual(
    g.s.stock,
    result.forecast.stock.map((n, i) => n - plan.payment[i])
  );
});
test("do not reset a partial fight without a time saving, count a captain across a switch", () => {
  const g = P.run();
  g.advance(9850);
  const p = [81, 54, 7, 0, 85];
  const same = R.plan(g, p);
  assert.equal(same.status, "stay");
  assert.equal(same.signable, false);
  assert(Math.abs(same.stay.seconds - 0.15) < 1e-5);
  assert(!R.send(g, p, same.stamp));
  verify(g, p, "stay");
  g.advance(g.s.time + 30000);
  assert.equal(g.s.laps, 4);
  const v = g.s.stock.slice();
  v[1] += 6;
  v[2] += 2;
  const b = verify(g, v, "send");
  assert.equal(b.forecast.count, 1);
  assert.equal(b.forecast.leaders, 1);
});
test("a signed itinerary, partial quota, rest state and in-progress captain survive inspection", () => {
  const g = P.run();
  g.s.paused = true;
  assert(
    I.sign(g, 0, [
      [3, 3],
      [1, 9],
      [2, 10],
    ])
  );
  const s = g.s,
    old = structuredClone(s),
    p = [95, 103, 12, 0, 106];
  const b = R.plan(g, p);
  assert.equal(b.status, "book");
  assert.deepEqual(s, old);
  assert(R.send(g, p, b.stamp));
  assert.equal(s.paused, false);
  assert(!R.send(g, p, b.stamp));
  assert.deepEqual(I.current(s), I.current(old));
  g.advance(15100);
  const prior = structuredClone(I.current(s));
  const partial = R.plan(g, p);
  assert.equal(partial.status, "book");
  assert(!partial.signable);
  assert(!R.send(g, p, partial.stamp));
  assert.deepEqual(prior, I.current(s));
  verify(g, p, "book", true);
  assert(I.current(s), "hitting the target must not cancel a longer signed itinerary");
});
test("a stale preview, bad bill, completed target or missing soul core cannot start an order", () => {
  const g = P.run();
  const p = [80, 112, 10, 0, 100];
  const a = R.plan(g, p);
  assert(a.signable);
  for (const bad of [
    [],
    null,
    [1, 2, 3],
    p.concat(3),
    [1, 2, 3, 4, NaN],
    [1, 2, 3, 4, 0.7],
    Array(5),
    [1, 1e10, 0, 0, 0],
  ]) {
    assert.equal(R.plan(g, bad), null);
    assert(!R.send(g, bad, a.stamp));
  }
  assert.equal(R.plan(g, [90, 35, 2, 1, 0]).status, "core");
  assert.equal(R.plan(g, [-50, -4, 0, 0, -27]).status, "ready");
  assert.equal(R.plan(g, [950000, 100, 0, 0, 0]).status, "long");
  assert(!R.send(g, [88, 68, 0, 0, 100], a.stamp));
  g.advance(g.s.time + 10000);
  assert(!R.send(g, p, a.stamp));
  assert(!I.current(g.s));
  assert.equal(I.here(g.s), 0);
  const b = R.plan(g, p);
  g.s.paused = true;
  assert(!R.send(g, p, b.stamp));
  assert(g.s.paused);
  assert(!I.current(g.s));
  g.enter(0);
  assert(!R.plan(g, p));
  assert(!R.send(g, p, b.stamp));
});
test("trade goods and hall levels do not leak from an unbuilt draft into the estimate", () => {
  const g = P.voyage(3, undefined, undefined, true, true);
  assert(g.town);
  for (const route of [1, 2, 3, 0]) {
    g.setRoute(route);
    g.advance(g.s.time + 1100);
    const request = g.s.stock.map((v, i) => v + [71, 140, 12, 0, 60][i]);
    const b = verify(g, request, null, true);
    assert.equal(I.here(g.s), route);
    assert(!I.current(g.s));
    assert(b.forecast.seconds <= b.stay.seconds);
  }
});
