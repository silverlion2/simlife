"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../../js/frost/ordinance");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const { run } = require("./homecoming");
const { metropolis } = require("./metropolis");
const reload = (s) => F.load(JSON.stringify(s), s.time);
function street() {
  const g = run();
  assert(g.relocate(3, 4));
  assert(C.found(g));
  return g;
}
const draft = (g, changes = {}) => ({ ...O.policy(g.s), ...changes });
function sign(g, changes = {}) {
  const q = C.edictQuote(g, draft(g, changes));
  assert(q?.changed && C.edictApply(g, q.ticket));
  return q;
}
function day(g, route = 0) {
  C.advance(g.s, route, 5);
  assert(C.valid(g.s));
  return g.s.civic.edict.last;
}
test("pre-charter cities load with no payroll, hunger rule, troops or migration change", () => {
  const g = street();
  const old = structuredClone(g.s);
  delete old.civic.edict;
  delete old.bastion.muster;
  assert.deepEqual(reload(old), g.s);
  const s = structuredClone(g.s);
  assert.equal(O.muster(s), 0);
  C.advance(s, 0, 5);
  assert.equal(s.civic.bank, 4);
  assert.deepEqual(s.civic.goods, [6,5,9,2,4,2,4,3]);
  assert.equal(s.civic.edict, null);
  const first = sign(g);
  day(g);
  assert.deepEqual(first.next, g.s.civic.edict.last);
  assert.deepEqual(g.s.civic.last, s.civic.last);
  assert.deepEqual(g.s.buildings, s.buildings);
  assert.deepEqual(g.s.civic.goods, s.civic.goods);
  assert.deepEqual(reload(g.s), g.s);
});
test("only a live signature enacts projected changes and the city never receives the projected supplies", () => {
  const g = street();
  const h = street();
  const p = { tax: 0, ration: 2, menu: 2, tap: 2, watch: 2 };
  const prior = structuredClone(g.s);
  const q = C.edictQuote(g, p);
  assert(q && q.changed);
  assert.deepEqual(prior, g.s);
  assert(!C.edictApply(g, { ...q.ticket }));
  assert(!C.edictApply(h, q.ticket));
  q.prediction.next.civic.goods.fill(0);
  q.next.favor = 98;
  q.team.housing[0].standing = 15;
  p.watch = 6;
  assert(C.edictApply(g, q.ticket));
  assert(!C.edictApply(g, q.ticket));
  assert.equal(g.s.civic.edict.watch, 2);
  assert.equal(g.s.civic.edict.favor, 50);
  assert.equal(g.s.civic.tax, 0);
  assert.equal(O.muster(g.s), 0);
  assert.deepEqual(g.s.civic.goods, prior.civic.goods);
  assert.deepEqual(g.s.buildings, prior.buildings);
  assert(!C.edictQuote(g, draft(g)).changed);
  const note = C.edictQuote(g, p);
  C.advance(g.s, 0, 1);
  assert(!C.edictApply(g, note.ticket));
  const dirty = C.edictQuote(g, p);
  assert(C.setTax(g, 2));
  assert(!C.edictApply(g, dirty.ticket));
  assert.equal(O.policy(g.s).tax, 2);
  const borrowed = C.edictQuote(g, p);
  g.enter(0, 1);
  assert(!C.edictApply(g, borrowed.ticket));
  assert(!C.edictQuote(g, p));
  assert(!C.edictQuote(run(), p));
});
test("malformed policies and impossible bills fail closed, including an edited guard assignment", () => {
  const g = street();
  for (const q of [{ ration: -1 }, { menu: 3 }, { tax: "1" }, { tap: 1.5 }, { watch: 5 }, { watch: 8 }])
    assert.equal(C.edictQuote(g, draft(g, q)), null);
  sign(g, { watch: 4 });
  day(g);
  const reject = (fn) => {
    const s = structuredClone(g.s);
    fn(s.civic.edict);
    assert.throws(() => reload(s), /存档格式/);
  };
  for (const q of [{ ready: 7 }, { ready: 2 }, { trained: -1 }, { settlers: 999 },
    { watch: null }, { favor: 14 }, { half: 3 }, { brew: 0.22 }, { last: null }])
    reject((o) => Object.assign(o, q));
  for (const q of [{ day: 4 }, { watch: 1 }, { hungry: 6 }, { army: [0, 0] },
    { duty: 3 }, { changes: [] }, { start: [4, -1] }, { wage: 0 }])
    reject((o) => Object.assign(o.last, q));
});
test("half rations keep the other half across saves and menu changes, even with empty shelves", () => {
  let g = street();
  sign(g, { ration: 0 });
  const c = g.s.civic;
  c.goods[1] = 1;
  c.goods[6] = 0;
  const a = C.advance(g.s, 0, 5, true);
  assert.deepEqual(a.ledger.ledgers.map((h) => [h.food,h.need,h.bread,h.fish]), [[0.5,0.5,0.5,0]]);
  assert.equal(c.edict.half, 1);
  assert.equal(c.goods[1], 0);
  assert.deepEqual(c.edict.last.civil, [1, 0]);
  g = run(1, reload(g.s));
  sign(g, { menu: 1 });
  const b = day(g);
  assert.deepEqual(b.civil, [0, 0]);
  assert.equal(b.halfBefore, 1);
  assert.equal(b.half, 0);
  assert.equal(b.hungry, 0);
  assert.equal(day(g).hungry, 1);
  g.s.civic.goods[6] = 3;
  assert.equal(day(g).half, 2);
  sign(g, { ration: 2, menu: 0 });
  const d = day(g);
  assert.equal(d.half, 2);
  assert.deepEqual(d.civil, [0, 2]);
  assert.equal(d.hungry, 0);
});
test("last civil meal wins over the watch, wages are capped by this day's actual old-town tax", () => {
  const g = street();
  sign(g, { watch: 6 });
  const c = g.s.civic;
  c.goods[1] = 14;
  c.goods[3] = 8;
  for (let d = 1; d <= 4; d++) {
    const r = day(g);
    assert.equal(r.trained, d);
    assert.equal(r.duty, d);
    assert.equal(r.wage, Math.ceil(d / 2));
    assert.equal(r.net, r.gross - r.wage);
    assert.equal(O.muster(g.s), d);
    assert.equal(c.goods[3], 8 - d);
  }
  assert.equal(c.goods[1], 4);
  const bank = c.bank;
  c.goods[1] = 1;
  c.goods[6] = 0;
  const last = day(g);
  assert.deepEqual(last.civil, [1,0]);
  assert.deepEqual(last.army, [0,0]);
  assert(!last.hungry && !last.stitched && !last.duty);
  assert.equal(O.muster(g.s), 0);
  assert.equal(c.bank, bank + last.gross);
  assert.equal(day(g).wage, 0);
  assert.equal(c.edict.trained, 4);
  c.goods[6] = 7;
  assert(day(g).duty >= 4);
  sign(g, { watch: 0 });
  assert.equal(O.muster(g.s), 0);
  assert.equal(C.roster(g.s).watch, 0);
  assert.equal(day(g).duty, 0);
  sign(g, { watch: 6 });
  assert.equal(O.muster(g.s), 0);
});
test("meals and trained guards compete for cloth and food but never re-spend the bank", () => {
  const g = street();
  const c = g.s.civic;
  sign(g, { watch: 6, tax: 0 });
  c.goods[3] = 7;
  c.goods[1] = 32;
  const reports = [];
  for (let i = 0; i < 6; i++) reports.push(day(g));
  assert.equal(reports[5].trained, 6);
  assert.equal(reports[5].duty, 6);
  assert.equal(reports[5].wage, 3);
  const paid = reports.reduce((n,r) => n + r.wage, 0);
  assert.equal(c.bank + paid, reports.reduce((n,r) => n + r.gross, 0));
  assert.equal(c.goods[3] + 6, 7);
  assert.equal(c.goods[1] + paid + 6, 32);
});
test("light taxes, mixed meals and beer can attract tenants, unpaid shortages can drive them away", () => {
  const g = street();
  const c = g.s.civic;
  sign(g, { ration: 2, tax: 0, menu: 2, tap: 2 });
  const a = day(g);
  assert.deepEqual(a.civil, [1,1]);
  assert.equal(a.both, 1);
  assert.equal(a.grain, 2);
  assert.equal(a.jars, 1);
  assert.equal(a.brewed, 2);
  assert.equal(a.served, 1);
  assert.equal(a.brew, 1);
  assert.equal(a.favor, 60);
  assert.equal(day(g).settlers, 1);
  const team = C.roster(g.s);
  assert.equal(team.guests, 1); // first upgraded household
  assert.equal(team.population, team.settled + team.guests + 1);
  day(g);
  assert.equal(C.roster(g.s).settlers, 2);
  assert.equal(O.assess(c, 4), 4); // higher-tier household now wants a market
  day(g);
  assert.equal(O.assess(c, 4), 5);
  sign(g, { tax: 2, tap: 0 });
  c.goods[1] = c.goods[6] = 0;
  for (let i = 0; i < 11; ++i) day(g);
  assert(c.edict.favor < 35);
  assert.equal(O.assess(c, 4), 2);
  assert.equal(C.roster(g.s).settlers, -2);
  assert.equal(g.s.buildings[2].level, 1);
});
test("a working bakery bakes first, levy only competes for surplus hands and food reserves", () => {
  const g = street(), c = g.s.civic;
  for (const [site, type] of [[7,8],[8,9]]) assert(g.build(site, { type, style:1,skin:2,turn:1 }));
  sign(g, { watch: 6, tap: 1 });
  assert.equal(C.roster(g.s).watch, 2);
  c.goods[0] = 0;
  const d = C.advance(g.s, 0, 5, true).ledger;
  assert.deepEqual(d.oldTown, { wheat: 4, milled: 2, baked: 3 });
  assert.equal(c.edict.last.grain, 2);
  assert.equal(c.goods[0], 0);
  assert.equal(c.edict.brew, 2);
  assert.equal(c.edict.last.hands, 2);
  assert(C.staff(g, 7, 0));
  assert.equal(C.roster(g.s).watch, 4);
  c.goods[0] = 0;
  day(g);
  assert.equal(c.edict.last.grain, 0);
  assert.equal(c.edict.last.brewed, 0);
});
test("all 324 menus, levies and taxes agree with the actual first settlement and survive a reload", () => {
  for (const watch of O.watches) for (let tax = 0; tax < 3; tax++) for (let ration = 0; ration < 3; ration++)
    for (let menu = 0; menu < 3; menu++) for (let tap = 0; tap < 3; tap++) {
      const g = street();
      const q = sign(g, { tax, ration, menu, tap, watch });
      const today = day(g);
      assert.deepEqual(q.next, today);
      assert.deepEqual(q.prediction.next.civic, g.s.civic);
      assert.deepEqual(reload(g.s), g.s);
    }
});
test("eight hours in a mature port agree in bulk, in forecasts and in individual deliveries", () => {
  const g = metropolis();
  sign(g, { watch: 6, tap: 2, menu: 2, ration: 0, tax: 2 });
  const h = run(1, structuredClone(g.s));
  const v = run(1, structuredClone(g.s));
  const t = g.s.time;
  const n = h.advance(t + 9 * 3600 * 1000, true);
  const snapshot = structuredClone(g.s);
  const next = C.outlook(g.s, F.route(g.s), n);
  assert.deepEqual(g.s, snapshot);
  assert.deepEqual(next.next.civic, h.s.civic);
  assert.deepEqual(next.next.buildings, h.s.buildings);
  for (let i = 0; i < n; i++) C.advance(v.s, F.route(v.s), 1);
  assert.deepEqual(v.s.civic, h.s.civic);
  assert.deepEqual(v.s.buildings, h.s.buildings);
  assert.deepEqual(reload(h.s), h.s);
  const after = structuredClone(h.s.civic);
  h.s.paused = true;
  h.advance(h.s.time + 720000, true);
  assert.deepEqual(h.s.civic, after);
});

test("winter projection follows a partial day, a multileg itinerary and the same twenty settlements", () => {
  const W = require("../../js/frost/wardplan");
  const g = metropolis(), s = g.s, c = s.civic;
  C.advance(s, F.route(s), 3);
  s.company.itinerary = { home: 2, legs: [[1, 2, 1], [0, 4, 4], [3, 18, 18]] };
  const d = draft(g, { tax: 1, ration: 2, tap: 2, menu: 2, watch: 6 });
  const before = structuredClone(s);
  const y = W.edictYear(g, d);
  assert.deepEqual(s, before);
  assert(!y.current && y.unsigned.length === 20 && y.trial.length === 20);
  assert.equal(y.trial[0].season, C.season(c));
  assert.equal(y.unsigned[0].net, C.outlook(s, F.route(s)).next.civic.last.tax);
  assert(!W.edictYear(g, d, 25));
  assert(!W.edictYear(g, { ...d, tax: -1 }));
  assert.deepEqual(y.trial[0].changes, sign(g, d).next.changes);
  const b = W.edictYear(g, d);
  assert.equal(b.unsigned, null);
  assert.deepEqual(b.current, y.trial);
  assert.deepEqual(b.current, b.trial);
  b.trial[0].changes.fill(0);
  assert.deepEqual(W.edictYear(g, d).trial, y.trial);
  const legs = C.deliveries(s, F.route(s));
  for (const entry of y.trial) {
    const { season, profit, ...report } = entry;
    const bank = c.bank;
    assert.equal(C.season(c), season);
    do {
      const leg = legs[0], n = Math.min(leg.remaining, C.pace - c.tick);
      C.advance(s, leg.route, n);
      leg.remaining -= n;
      if (!leg.remaining) legs.shift();
    } while (c.tick);
    assert.deepEqual(c.edict.last, report);
    assert.equal(c.bank - bank, profit);
  }
  assert.equal(W.edictYear(g, d).current[0].day, c.day + 1);
});
