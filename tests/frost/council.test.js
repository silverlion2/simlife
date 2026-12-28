"use strict";
// Real four-season pricing and deliveries, including the unsigned charter.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/wardplan");
const S = require("../../js/frost/council");
const A = require("../../js/frost/atelier");
const { run } = require("./homecoming");
const { metropolis } = require("./metropolis");
const { workshop, wins } = require("./tidewheel-run");

test("first household compares three different streets before opening the market", () => {
  const g = run(), before = JSON.stringify(g.s);
  const draft = W.start(g), sheet = S.offer(g, draft, 4);
  assert.equal(sheet.base.next.summary.short, 20);
  assert.deepEqual(sheet.choices.map((a) => a.kind), ["move", "oven", "square"]);
  assert.deepEqual(sheet.choices.map((a) => a.result.cost), [
    [0, 0, 0, 0, 0], [36, 18, 0, 0, 0], [44, 30, 2, 0, 0],
  ]);
  assert.deepEqual(sheet.choices.map((a) => a.forecast.summary.short), [10, 0, 10]);
  assert.deepEqual(sheet.choices.map((a) => a.forecast.profit), [88, 208, 104]);
  assert.equal(S.offer(g, draft, 4), sheet);
  assert.equal(draft.count, 0);
  assert.equal(JSON.stringify(g.s), before);
  const proposal = S.accept(g, draft, sheet, 1, 3, 1);
  assert.equal(proposal.count, 3);
  assert(!S.accept(g, draft, sheet, 1));
  assert.equal(JSON.stringify(g.s), before);
  const forecast = W.compare(g, proposal, 20);
  assert.deepEqual(forecast.next.summary, sheet.choices[1].forecast.summary);
  assert(W.commit(g, proposal, forecast.q, true));
  assert.equal(g.s.level, 1);
  assert.deepEqual(g.s.stock, [39, 34, 6, 0, 80]);
  assert.equal(g.s.buildings[2].site, 3);
  for (const b of g.s.buildings.slice(3)) {
    assert(A.matches(b, S.drawing(g.s, 3)));
    assert.equal(b.turn, 1);
  }
  wins(g, 0, 100);
  assert.deepEqual(g.s.civic, forecast.next.final.civic);
  assert.deepEqual(g.s.buildings, forecast.next.final.buildings);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
});

test("a prior undo survives discarded sheets, and adopted edits can be undone separately", () => {
  const g = run(), d = W.start(g);
  assert.equal(W.edit(g, d, "tax", 0), "");
  assert.equal(W.edit(g, d, "tax", 2), "");
  assert(W.step(g, d, -1));
  const sheet = S.offer(g, d, 4);
  assert.equal(d.ahead, 1);
  const plan = S.accept(g, d, sheet, 1);
  assert.equal(d.ahead, 1);
  assert.equal(plan.ahead, 0);
  assert.equal(plan.count, 4);
  assert(W.step(g, plan, -1));
  assert.equal(W.quote(g, plan).diff.built.length, 1);
  assert(W.step(g, plan, -1));
  assert.equal(W.quote(g, plan).diff.built.length, 0);
  assert(W.step(g, plan, -1));
  assert.deepEqual(W.quote(g, plan).copy, W.quote(g, d).copy);
  assert(W.step(g, plan, 1));
  assert.equal(W.quote(g, plan).diff.moved.length, 2);
});

test("a saved drawing dresses only proposed new buildings, leaving old joinery and labels intact", () => {
  const g = run(), old = g.s.buildings[2], studio = A.open(g, old.site);
  const art = { style: 2, skin: 3, ornament: 3, joinery: [2, 0, 1, 2, 1] };
  assert(A.apply(studio, art));
  assert(A.file(studio, 1));
  assert(A.commit(g, studio));
  const d = W.start(g), paper = S.offer(g, d, 4);
  assert(!S.accept(g, d, paper, 1, 4));
  assert(!S.accept(g, d, paper, 1, 2, -1));
  const plan = S.accept(g, d, paper, 1, 5, 2);
  assert(W.commit(g, plan, W.quote(g, plan), true));
  assert.equal(g.s.buildings[2], old);
  assert(A.matches(old, art));
  assert.equal(old.turn, 0);
  assert.equal(g.s.buildings[3].turn, 2);
  assert.equal(S.title(g.s, g.s.buildings[3]), "图纸 Ⅱ · 180°");
  assert.notEqual(old.joinery, g.s.buildings[3].joinery);
  assert.notEqual(g.s.folios[1].joinery, g.s.buildings[3].joinery);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
});

test("stale, partial, fabricated and unaffordable proposals cannot publish a building", () => {
  const a = run(), b = run(), d = W.start(a);
  const sheet = S.offer(a, d, 4);
  for (const value of [null, { ...sheet }, {}]) assert(!S.accept(a, d, value, 1));
  assert(!S.accept(b, d, sheet, 1));
  for (const id of [-1, 3, 1.3, NaN, "1"]) assert(!S.accept(a, d, sheet, id));
  wins(a, 0, 1);
  assert(!S.accept(a, d, sheet, 1));
  const before = JSON.stringify(a.s);
  const stale = S.offer(a, d, 4);
  assert.equal(W.edit(a, d, "tax", 0), "");
  assert(!S.accept(a, d, stale, 1));
  for (const args of [
    [["build", 7, 10], ["build", 7, 9]],
    [["build", 7, 10, { style: 3, skin: 0, turn: 0 }]],
    [["build", 7, 8, { style: 1, skin: 0, turn: 0, joinery: {} }]],
    [["build", 7, 7, { type: 9 }]], [["swap", 4, 3, {}]], [false], [],
  ]) assert(!W.branch(a, d, args));
  assert.equal(d.count, 1);
  assert.equal(JSON.stringify(a.s), before);
  const sheet2 = S.offer(a, d, 4);
  sheet2.choices[1].steps[1][2] = 0;
  const copy = S.accept(a, d, sheet2, 1);
  const q = W.quote(a, copy);
  assert.equal(q.diff.built[0].type, 8);
  a.s.stock[0] = 0;
  const low = structuredClone(a.s);
  assert(!W.commit(a, copy, q, true));
  assert.deepEqual(a.s, low);
});

test("a full city can still improve on its occupied lots, using real assignments and cargo", () => {
  for (const g of [metropolis(), workshop()]) {
    const before = JSON.stringify(g.s), d = W.start(g);
    const paper = S.offer(g, d, 4);
    assert(paper.choices.length > 0 && paper.choices.length <= 3);
    assert.equal(JSON.stringify(g.s), before);
    const choice = paper.choices[0];
    assert(choice.forecast.summary.short <= paper.base.next.summary.short);
    const result = S.accept(g, d, paper, 0);
    const ticket = W.compare(g, result, 20);
    assert.deepEqual(ticket.next.final, choice.forecast.final);
    assert(W.commit(g, result, ticket.q));
    wins(g, F.route(g.s), C.pace * S.year - g.s.civic.tick);
    assert.deepEqual(g.s.civic, ticket.next.final.civic);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});
