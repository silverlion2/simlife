"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { market, sign } = require("./breadline-run");
const { city, build } = require("./sally-run");
const G = require("../../js/frost/grainbook"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  B = require("../../js/frost/borough"),
  L = B.larder,
  O = require("../../js/frost/ordinance"),
  W = require("../../js/frost/wardplan");
const reload = (s) => F.load(JSON.stringify(s), s.time),
  night = (g, route = F.route(g.s)) => C.advance(g.s, route, C.pace - g.s.civic.tick, true).ledger;
function town(fn, patch = {}) {
  const g = market(false);
  build(g, fn(g.s));
  sign(g, patch);
  return g;
}
function tx(g, op, k, n = 0) {
  const t = L.quote(g, B.index(8, 4), op, k, n);
  assert(t && L.sign(g, t));
}
const inventory = (c, k) =>
  c.goods[k] + c.south.tiles.reduce((total, t) => total + L.amount(t, k === 1 ? 0 : 1), 0);
test("A pre-charter town keeps a single southern meal until a signed, still-live switch changes future shifts", () => {
  const g = town(G.homestead, { ration: 0 }),
    s = g.s,
    c = s.civic;
  const a = night(g);
  assert.equal(a.ledgers[0].food, 0.5);
  assert.deepEqual(
    a.south.homes.map((l) => l.plate.food),
    [1, 1]
  );
  delete c.edict.quay;
  delete c.edict.last.quay;
  delete c.south.last.supper;
  assert.deepEqual(reload(s), s);
  const before = structuredClone(s);
  const draft = { ...O.policy(s), quay: 1 };
  assert(!C.edictQuote(g, { ...draft, quay: -1 }));
  assert(!C.edictQuote(g, { ...draft, quay: 2 }));
  assert(!C.edictQuote(g, { ...draft, quay: true }));
  const q = C.edictQuote(g, draft);
  assert(q.changed);
  assert.deepEqual(s, before);
  q.prediction.next.civic.south.last.supper.half = 2;
  C.advance(s, F.route(s), 1);
  assert(!C.edictApply(g, q.ticket));
  sign(g, { quay: 1 });
  assert.deepEqual(c.edict.last, before.civic.edict.last);
  assert.deepEqual(reload(s), s);
  const ledger = night(g);
  assert.deepEqual(
    ledger.south.homes.map((l) => l.plate.food),
    [0.5, 0.5]
  );
  assert.equal(c.south.last.used, 1);
  assert.equal(c.south.last.supper.half, 0);
  assert.deepEqual(reload(s), s);
});
test("One issued warehouse loaf supplies two half-rations and uses a single dispatch slot", () => {
  const g = town(G.site, { quay: 1, ration: 0 }),
    s = g.s,
    c = s.civic;
  tx(g, "transfer", 0, 1);
  tx(g, "plan", 1);
  tx(g, "dest", 1);
  const before = inventory(c, 1),
    ledger = night(g),
    l = ledger.south.by.get(B.index(8, 4));
  assert.equal(l.granary.runs.length, 1);
  assert.equal(l.granary.left, 1);
  assert.equal(l.granary.runs[0].amount, 1);
  assert.equal(l.granary.runs[0].way, "home");
  assert.deepEqual(
    ledger.south.homes.map((l) => [l.plate.food, l.plate.pickup, l.plate.aid]),
    [
      [0.5, 0, 1],
      [0.5, 1, 0],
    ]
  );
  assert.equal(inventory(c, 1), before - 2); // One whole for the old town, one for the south.
  assert.equal(c.edict.half, 1);
  assert.equal(c.south.last.supper.aid, 1);
  assert.equal(c.south.last.supper.half, 0);
  assert.equal(c.south.last.served, 2);
  assert.equal(l.t.loaves, 0);
  assert.deepEqual(reload(s), s);
});
test("Ration and recipe changes keep both separate half-portions off the market, even through an overnight closure", () => {
  const g = town(B.settlement, { ration: 0, quay: 1, menu: 1 }),
    s = g.s,
    c = s.civic;
  build(g, [{ op: "remove", at: 26 }]);
  const a = night(g);
  assert.equal(a.south.homes[0].plate.marketFish, 0.5);
  assert.equal(c.south.last.supper.half, 2);
  assert.equal(c.edict.half, 2);
  const old = structuredClone(c.south.last);
  const copy = C.forecast(s, F.route(s));
  copy.next.civic.south.last.supper.half = 0;
  assert.deepEqual(c.south.last, old);
  sign(g, { quay: 0, menu: 0 });
  build(g, [{ op: "priority", at: 43, priority: 0 }]);
  const shut = night(g);
  assert.equal(shut.south.homes[0].plate.food, 0);
  assert.equal(c.south.last.supper.half, 2);
  assert.equal(c.south.last.supper.cut, 1);
  assert.deepEqual(reload(s), s);
  build(g, [{ op: "priority", at: 43, priority: 1 }]);
  const p = night(g).south.homes[0].plate;
  assert.equal(p.marketFish, 0.5);
  assert.equal(p.marketBread, 0.5);
  assert.equal(p.market, 66);
  assert.equal(c.south.last.supper.half, 1);
  sign(g, { quay: 1 });
  const end = night(g).south.homes[0].plate;
  assert.equal(end.marketBread, 0.5);
  assert.equal(c.south.last.supper.half, 0);
  assert.equal(c.south.last.used, 0);
  assert.deepEqual(reload(s), s);
});
test("In a double issue, everyone gets a first portion before seconds. Two partial deliveries are two hungry households", () => {
  const g = town(G.site, { quay: 1, ration: 2 }),
    s = g.s,
    c = s.civic;
  tx(g, "transfer", 0, 5);
  tx(g, "plan", 1);
  tx(g, "dest", 1);
  const first = C.edictQuote(g, O.policy(s)).prediction;
  const year = W.edictYear(g, O.policy(s));
  assert.equal(year.trial[0].supper.hungry, 2);
  const a = night(g);
  assert.deepEqual(
    a.south.homes.map((l) => [l.plate.food, l.plate.need, l.levy]),
    [
      [1, 2, 0],
      [1, 2, 0],
    ]
  );
  assert.equal(c.south.last.served, 0);
  assert.equal(c.south.last.supper.aid, 2);
  assert.deepEqual(c.south.last, first.next.civic.south.last);
  assert.equal(c.edict.last.changes[2], -4);
  assert.equal(c.edict.last.changes[0], 0);
  assert.deepEqual(reload(s), s);
  const d = structuredClone(c.edict.last);
  const calls = [];
  const supply = { goods: [0, 2, 0, 0, 0, 0, 0], edict: { half: 0 }, day: 0 };
  const portions = O.courses(
    supply,
    d,
    (k, n) => {
      const q = Math.min(n, supply.goods[k]);
      supply.goods[k] -= q;
      calls.push(q);
      return q;
    },
    [
      { site: 2, level: 1 },
      { site: 3, level: 1 },
    ],
    [null, null, {}, {}],
    0
  );
  assert.deepEqual(
    portions.map((m) => m.food),
    [1, 1]
  );
  assert.equal(
    calls.reduce((x, y) => x + y, 0),
    2
  );
});
test("Sufficient double meals raise favour and settlement progress. A changed menu sends two real foods", () => {
  const g = town(G.homestead, { quay: 1, ration: 2, menu: 2 }),
    s = g.s,
    c = s.civic;
  const ledger = night(g);
  for (const h of ledger.south.homes) {
    assert.equal(h.plate.market, 66);
    assert.equal(h.plate.marketBread, 1);
    assert.equal(h.plate.marketFish, 1);
    assert.equal(h.t.h, 2);
    assert.equal(h.levy, 2);
  }
  assert.equal(c.edict.last.changes[0], 3);
  assert.equal(c.edict.last.changes[3], 1);
  assert.equal(c.south.last.supper.hungry, 0);
  assert.equal(c.south.last.used, 4);
  assert.deepEqual(reload(s), s);
});

test("Winter, the seven-night book, the per-house ledger and offline catch-up agree to the last half portion", () => {
  for (const quay of [0, 1])
    for (const ration of [0, 1, 2])
      for (const menu of [0, 1, 2]) {
        const g = town(G.site, { quay, ration, menu }),
          s = g.s;
        tx(g, "transfer", 0, 5);
        tx(g, "transfer", 1, 1);
        tx(g, "plan", 2);
        tx(g, "dest", 1);
        const route = F.route(s),
          recipe = O.policy(s),
          old = structuredClone(s);
        const compare = W.edictYear(g, { ...recipe, quay: 1 - quay });
        const year = W.edictYear(g, recipe),
          week = G.week(s, route, 76, null);
        assert.notEqual(year.trial[0].supper.quay, compare.trial[0].supper.quay);
        const fast = C.outlook(s, route, C.quarter * 4 * C.pace);
        assert.deepEqual(s, old);
        const history = year.trial;
        for (let i = 0; i < history.length; i++) {
          const ledger = night(g),
            c = s.civic,
            receipt = c.south.last.supper;
          assert.deepEqual(receipt, history[i].supper);
          assert.equal(c.edict.last.favor, history[i].favor);
          assert.equal(c.edict.last.net, history[i].net);
          assert.equal(receipt.hungry, ledger.south.homes.filter(B.supper.short).length);
          assert.equal(
            receipt.loaves + receipt.fish,
            ledger.south.homes.reduce((n, l) => n + 2 * l.plate.food, 0)
          );
          if (i < week.length) {
            assert.equal(week[i].hungry, receipt.hungry + c.edict.last.hungry);
            assert.equal(week[i].serving, c.south.last.served);
          }
          assert.deepEqual(reload(s), s);
        }
        assert.deepEqual(fast.next.civic, s.civic);
      }
});
test("An isolated southern street cannot disappear from the winter ledger when the old port has enough", () => {
  const g = town(G.site, { quay: 1 }),
    s = g.s,
    plan = W.edictYear(g, O.policy(s));
  assert.equal(plan.trial[0].hungry, 0);
  assert.equal(plan.trial[0].supper.cut, 2);
  assert.equal(
    plan.trial.reduce((n, r) => n + r.supper.hungry, 0),
    40
  );
  assert.equal(plan.trial[0].changes[2], -4);
  const normal = W.edictYear(g, { ...O.policy(s), quay: 0 });
  assert.equal(normal.trial[0].changes[2], 0);
  assert.equal(normal.trial[0].supper.hungry, 2);
  assert.equal(plan.trial[0].supper.quay, 1);
});
test("Civic validation rejects invented servings and orphaned halves, without comparing a receipt to tomorrow's law", () => {
  const g = town(B.settlement, { ration: 0, quay: 1 }),
    s = g.s;
  build(g, [{ op: "remove", at: 26 }]);
  night(g);
  sign(g, { quay: 0, menu: 1 });
  assert.deepEqual(reload(s), s);
  for (const [k, n] of [
    ["quay", 2],
    ["quay", 0],
    ["homes", 9],
    ["units", 2],
    ["loaves", 2],
    ["loaves", 0],
    ["aid", 3],
    ["half", 2],
    ["half", 0],
    ["cut", 1],
    ["dry", 1],
    ["fish", 0.5],
  ]) {
    const copy = structuredClone(s);
    copy.civic.south.last.supper[k] = n;
    assert.throws(() => reload(copy), /存档格式/, "invalid " + k + " " + n);
  }
  const empty = structuredClone(s);
  delete empty.civic.south.last.supper;
  assert.throws(() => reload(empty), /存档格式/, "a missing counter would lose the saved half");
  delete empty.civic.edict.last.quay;
  delete empty.civic.edict.quay;
  assert.deepEqual(reload(empty), empty, "pre-mandate day receipt");
  const t = structuredClone(s);
  t.civic.edict.quay = -1;
  assert.throws(() => reload(t), /存档格式/);
});
test("South production lists real credited batches only, and the two-bank mandate cannot mint food over a year", () => {
  const g = city(),
    s = g.s,
    c = s.civic;
  sign(g, { quay: 1, ration: 2, menu: 2, joint: 1, watch: 6 });
  for (let i = 0; i < 4 * C.quarter; i++) {
    const next = C.outlook(s, F.route(s)),
      prior = structuredClone(c.south.last);
    const f = next.result.ledger.south;
    for (const l of f.stages)
      for (const p of l.production) {
        assert(p.amount > 0);
        assert(l.cargo & (1 << p.kind));
        assert(l.made.includes(B.provisions[p.kind] + " +" + p.amount));
      }
    const current = night(g);
    assert.deepEqual(current.out, next.result.ledger.out);
    assert.deepEqual(next.next.civic, c);
    const b = c.south.last;
    assert.equal(b.supper.before, prior.supper?.half || 0);
    assert.equal(
      b.supper.loaves + b.supper.fish,
      b.used * 2 + Number(!!b.supper.before) - Number(!!b.supper.half)
    );
    assert.deepEqual(reload(s), s);
  }
});
