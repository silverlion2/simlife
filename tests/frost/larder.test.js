"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { run } = require("./homecoming");
const { city, town, build } = require("./sally-run");
const { market, sign } = require("./breadline-run");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  I = require("../../js/frost/itinerary"),
  R = require("../../js/frost/sally-charter"),
  G = require("../../js/frost/grainbook"),
  L = B.larder;
const tile = (s, at) => s.civic.south.tiles.find((q) => q.at === at);
const restore = (s) => F.load(JSON.stringify(s), s.time);
const night = (g, n = 1, route = F.route(g.s)) =>
  C.advance(g.s, route, n * C.pace - g.s.civic.tick, true).ledger.south;
const p = (x, y, k = 0, r = 0) => B.place(B.index(x, y), k, r);
function plan(g, ops = G.site(g.s)) {
  assert(ops.length);
  build(g, ops);
  return ops.at(-1).at;
}
function order(g, at, action, value, n = 0) {
  const ticket = L.quote(g, at, action, value, n);
  assert(ticket, action + " " + value + " " + n);
  assert(L.sign(g, ticket));
  return ticket;
}
const move = (g, at, i, n) => order(g, at, "transfer", i, n);
const choose = (g, at, plan = 1, dest = 0, keep = 0) => order(g, at, "policy", { plan, dest, keep });
function drain(g, at, leave = 0) {
  for (const i of [0, 1]) while (L.balance(g.s.civic, i) > (i ? leave : 0)) move(g, at, i, 1);
}
function swap(g) {
  const fix = R.review(g, true);
  assert(fix && R.apply(g, fix.token));
}
test("A founding ledger offers two paid streets, or a single occupied-town infill without displacing residents", () => {
  for (const g of [run(), town(), city()]) {
    const s = g.s,
      original = structuredClone(s);
    const ops = G.site(s),
      q = B.quote(s, ops);
    assert(q.afford);
    assert.deepEqual(ops, G.site(s));
    assert.deepEqual(original, s);
    const have = !!s.civic.south;
    const before = s.civic.south?.tiles.slice() ?? [];
    assert.equal(ops.length, have ? 1 : 7);
    if (!have) assert.deepEqual(q.payment, [35, 13, 0, 0, 25]);
    const at = plan(g, ops);
    for (const t of before) assert.deepEqual(tile(s, t.at), t);
    const l = L.hours(s, at);
    assert.equal(l.t.k, 20);
    assert.equal(l.taken.length, 2);
    assert(l.linked && l.open && l.walk[0] === B.gate);
    assert.equal(l.team, 1);
    assert.deepEqual(G.policy(l.t), { plan: 0, dest: 0, keep: 0 });
    assert.equal(L.total(l.t), 0);
    assert.deepEqual(
      s.stock,
      original.stock.map((n, i) => n - q.payment[i])
    );
    assert.deepEqual(restore(s), s);
    assert.deepEqual(G.homestead(s), []);
  }
});
test("From starting resources the mill, market and fire patrol feed both shores across 112 real settlements", () => {
  const g = run(),
    s = g.s,
    c = s.civic;
  const ops = G.homestead(s);
  assert.deepEqual(B.quote(s, ops).payment, [73, 29, 0, 0, 54]);
  const at = plan(g, ops);
  swap(g);
  choose(g, at, 2);
  for (let n = 0; n < 112; n++) {
    const town = night(g);
    assert.equal(town.vacancies, 0);
    assert.equal(c.south.last.lit, 0);
    assert.equal(c.last.hungry + c.south.last.unhealthy, 0);
    assert.equal(c.south.last.served, 2);
    assert.equal(c.south.last.bread, 3);
    assert.equal(c.goods[1] + c.goods[6] + L.food(tile(s, at)), 10);
  }
  assert.equal(L.food(tile(s, at)), 7);
  assert.deepEqual(restore(s), s);
});
test("Shared shelves have one food cap and separate casks, signed quantities cannot be replayed, forged or transferred", () => {
  const g = town(),
    s = g.s,
    c = s.civic,
    at = plan(g);
  const fresh = structuredClone(s),
    page = L.issue(g, at);
  assert(page);
  const deposit = page.prepare("transfer", 0, 5),
    sibling = page.prepare("transfer", 1, 5);
  assert(Object.isFrozen(deposit));
  assert(!L.sign(g, { ...deposit, n: 99 }));
  assert(!L.sign(town(), sibling));
  assert(!L.sign(g, sibling));
  const other = page.prepare("transfer", 1, 1);
  assert(L.sign(g, deposit));
  assert(!L.sign(g, deposit));
  assert(!L.sign(g, other));
  assert.equal(c.goods[1], fresh.civic.goods[1] - 5);
  const t = tile(s, at);
  assert.equal(L.food(t), 5);
  move(g, at, 1, 5);
  move(g, at, 1, 1);
  move(g, at, 0, 1);
  assert.equal(L.food(t), L.cap(t));
  assert.equal(L.quote(g, at, "transfer", 1, 1), null);
  assert.equal(L.quote(g, at, "transfer", 0, 1), null);
  const stale = L.quote(g, at, "transfer", 0, -1);
  night(g);
  assert(!L.sign(g, stale));
  assert.equal(L.food(t), 12);
  const old = c.goods[6];
  const back = L.quote(g, at, "transfer", 1, -1);
  c.goods[6] = C.room(s);
  assert(!L.sign(g, back));
  assert.equal(L.quote(g, at, "transfer", 1, -1), null);
  c.goods[6] = old;
  for (const i of [0, 1]) for (const n of [-5, -1]) move(g, at, i, n);
  assert.equal(L.total(t), 0);
  for (const bad of [
    [-1, 1],
    [3, 1],
    [0, 2],
    [0, -1],
    [0, 0],
    [1, "5"],
    [1, -5],
  ])
    assert.equal(L.quote(g, at, "transfer", ...bad), null);
  for (const bad of [
    { plan: 3, dest: 2, keep: 0 },
    { plan: 1, dest: 4, keep: 0 },
    { plan: 1, dest: 0 },
    { plan: "0", dest: 1, keep: 0 },
  ])
    assert.equal(L.quote(g, at, "policy", bad), null);
  assert.deepEqual(restore(s), s);
});
test("Blocked roads, idle hands and fire seal a warehouse. A move carries its stock and a saved blueprint never does", () => {
  const g = run(),
    s = g.s,
    at = plan(g);
  const quote = B.quote(s, [{ op: "remove", at }]);
  move(g, at, 0, 5);
  choose(g, at);
  assert(!C.develop(g, quote));
  assert.match(B.quote(s, [{ op: "remove", at: at + 1 }]).error, /储备/);
  const planRows = B.design(s.civic.south.tiles);
  assert.equal(planRows.find((q) => q.at === at).loaves, undefined);
  const clone = run();
  build(clone, B.applyDesign(B.initial().tiles, planRows, clone.hall).ops);
  assert.equal(L.total(tile(clone.s, at)), 0);
  const moved = B.index(5, 3);
  build(g, [{ op: "move", at: moved, from: at, r: 2 }]);
  for (const fault of ["road", "job", "fire"]) {
    if (fault === "job") build(g, [p(7, 3), { op: "priority", at: moved, priority: 0 }]);
    if (fault === "fire") {
      build(g, [{ op: "priority", at: moved, priority: 1 }]);
      tile(s, moved).risk = 101;
    }
    assert.equal(L.quote(g, moved, "transfer", 0, -1), null);
    const l = night(g).by.get(moved);
    assert(!l.open && l.need.length);
    assert.equal(L.food(l.t), 5);
    assert.deepEqual(l.granary.runs, []);
  }
  tile(s, moved).risk = 0;
  assert(L.hours(s, moved).open);
  move(g, moved, 0, -5);
  build(g, [{ op: "remove", at: moved }]);
  assert(!tile(s, moved));
  assert.deepEqual(restore(s), s);
});
test("The nearest reachable relief warehouse takes the road to a front door exactly once, including after a gate upgrade", () => {
  const g = town(),
    s = g.s;
  const first = plan(g, [
    p(8, 2),
    p(8, 3),
    p(8, 4),
    p(8, 5),
    ...[9, 10, 11, 12, 13].map((x) => p(x, 5)),
    p(13, 4, 1),
    p(12, 4, 2),
    p(9, 3, 20),
  ]);
  move(g, first, 0, 5);
  choose(g, first, 1, 1);
  const resident = B.index(13, 4);
  const w = C.outlook(s, F.route(s)).result.ledger.south;
  const run = w.by.get(first).granary.runs[0];
  assert.deepEqual(run.path, [59, 76, 93, 94, 95, 96, 97, 98]);
  assert.equal(run.to, resident);
  assert.equal(run.way, "home");
  assert.equal(w.by.get(resident).from[20].at, first);
  assert.equal(L.food(tile(s, first)), 5);
  assert.equal(L.food(w.by.get(first).t), 4);
  const near = plan(g, [p(11, 5, B.curtain.gate), p(12, 6, 20, 2)]);
  move(g, near, 1, 5);
  choose(g, near, 1, 1);
  const a = night(g);
  const end = a.by.get(resident);
  assert.equal(end.from[20].at, near);
  assert.equal(end.meal, 6);
  assert.equal(L.food(tile(s, near)), 4);
  assert.equal(L.food(tile(s, first)), 5);
  assert.equal(a.by.get(first).granary.runs.length, 0);
  assert.equal(a.by.get(near).granary.runs[0].path.length, 1);
  build(g, [p(11, 4, 3)]);
  const served = night(g).by.get(resident);
  assert(served.from[3] && !served.from[20]);
  assert.equal(L.food(tile(s, near)), 4);
  assert.deepEqual(restore(s), s);
});

test("When a scheduled market meal runs short, relief replaces its empty cart and never duplicates a serving", () => {
  const g = run(),
    s = g.s,
    c = s.civic,
    at = plan(g);
  build(g, [p(9, 0, 3)]);
  drain(g, at, 1);
  choose(g, at, 1, 1);
  const work = night(g, 1, 0);
  assert.equal(c.south.last.served, 2);
  assert.equal(c.south.last.used, 2);
  const aided = work.homes.filter((h) => h.from[20]);
  assert.equal(aided.length, 1);
  assert.equal(aided[0].meal, 1);
  assert(!aided[0].from[3]);
  assert.equal(work.walks.filter((q) => q.k === 3).length, 1);
  assert(!work.walks.some((q) => q.k === 3 && q.to === aided[0].at));
  assert.equal(work.by.get(B.index(9, 0)).targets.length, 1);
  assert.equal(work.by.get(at).granary.runs[0].to, aided[0].at);
  assert.equal(c.goods[6], 0);
  assert.equal(L.food(tile(s, at)), 8);
  assert.deepEqual(restore(s), s);
});
test("Halves already on the old city's counter satisfy the second night, and a missing delivery is never charged", () => {
  const g = market(false),
    s = g.s,
    c = s.civic,
    at = plan(g);
  sign(g, { ration: 0 });
  drain(g, at);
  choose(g, at, 1, 2);
  const old = structuredClone(s);
  const rows = G.week(s, 0, at, null);
  assert.deepEqual(
    rows.slice(0, 4).map((q) => q.delivered[0]),
    [1, 0, 1, 0]
  );
  assert.deepEqual(s, old);
  for (let i = 0; i < 4; i++) {
    night(g, 1, 0);
    assert.equal(c.edict.half, Number(i % 2 === 0));
    assert.equal(c.last.hungry, 0);
    assert.equal(L.food(tile(s, at)), rows[i].stock);
    assert.deepEqual(restore(s), s);
  }
  const newGame = run(),
    a = plan(newGame);
  drain(newGame, a);
  choose(newGame, a, 1, 2);
  assert.equal(night(newGame).by.get(a).granary.runs.length, 0);
  assert.equal(newGame.s.civic.last.hungry, 1);
  assert.equal(L.food(tile(newGame.s, a)), 10);
});
test("Guard-only food pays for a real trained hand once. Tomorrow the unfed levy brings no pay and takes nothing", () => {
  const g = market(false),
    s = g.s,
    c = s.civic,
    at = plan(g);
  sign(g, { watch: 2 });
  drain(g, at, 1);
  choose(g, at, 1, 3);
  const a = night(g, 1, 0).by.get(at);
  assert.equal(c.edict.ready, 1);
  assert.equal(c.edict.last.wage, 1);
  assert.equal(c.edict.last.stitched, 1);
  assert.equal(c.edict.last.gross, 4);
  assert.deepEqual(c.edict.last.civil, [0, 1]);
  assert.deepEqual(c.edict.last.army, [1, 0]);
  assert.deepEqual(L.stats(a.t), [0, 0, 1, 0, 0]);
  assert.equal(L.food(a.t), 8);
  const b = night(g, 1, 0).by.get(at);
  assert.equal(c.edict.ready, 0);
  assert.equal(c.edict.last.gross, 0);
  assert.equal(L.food(b.t), 8);
  assert.deepEqual(restore(s), s);
});
test("Ale reserves and manual returns preserve the signed receipt. A local cask replaces a failed tap only once", () => {
  const g = market(false),
    s = g.s,
    c = s.civic,
    at = plan(g);
  assert.equal(L.quote(g, at, "transfer", 2, 1), null);
  sign(g, { tap: 1 });
  assert.equal(L.quote(g, at, "transfer", 2, 1), null);
  night(g, 2, 0);
  const receipt = structuredClone(c.edict.last);
  assert.equal(c.edict.brew, 4);
  move(g, at, 2, 1);
  assert.equal(c.edict.casks, -1);
  assert.deepEqual(c.edict.last, receipt);
  assert.deepEqual(restore(s), s);
  move(g, at, 2, -1);
  assert(!Object.hasOwn(c.edict, "casks"));
  for (let i = 0; i < 3; i++) move(g, at, 2, 1);
  assert.equal(L.quote(g, at, "transfer", 2, 1), null);
  assert.equal(c.edict.brew, 1);
  assert.deepEqual(c.edict.last, receipt);
  choose(g, at, 1, 2);
  sign(g, { tap: 2 });
  for (let i = 0; i < 5; i++) {
    const l = night(g, 1, 0).by.get(at);
    assert.equal(c.edict.brew, 0);
    assert.equal(c.edict.last.served, Number(i < 4));
    assert.equal(L.stats(l.t)[3], Number(i > 0 && i < 4));
    assert.equal(L.amount(l.t, 2), Math.max(0, 3 - i));
    assert(!Object.hasOwn(c.edict, "casks"));
    assert.deepEqual(restore(s), s);
  }
});
test("The granary actually protects the signed public reserve, even with multiple stores seeking the same surplus", () => {
  for (const [keep, amounts] of [
    [0, [2, 2]],
    [1, [1, 0]],
    [2, [0, 0]],
  ]) {
    const g = run(),
      s = g.s,
      c = s.civic,
      first = plan(g);
    const next = plan(g, [p(9, 2, 20, 3)]);
    choose(g, first, 2, 3, keep);
    choose(g, next, 2, 3, keep);
    const before = c.goods[1] + c.goods[6];
    const w = night(g, 1, 0);
    const stores = [next, first].map((at) => w.by.get(at));
    assert.deepEqual(
      stores.map((l) => L.food(l.t)),
      amounts
    );
    for (const l of stores) {
      for (const run of l.granary.runs) {
        assert.equal(run.way, "load");
        assert.equal(run.path[0], B.gate);
      }
    }
    assert.equal(c.goods[1] + c.goods[6] + L.food(stores[0].t) + L.food(stores[1].t), before);
    assert.deepEqual(restore(s), s);
  }
});
test("Seven-night preview matches a live itinerary one victory at a time, an offline batch and an actual season change", () => {
  const g = run(),
    s = g.s,
    c = s.civic,
    at = plan(g);
  swap(g);
  assert(
    I.sign(g, 3, [
      [0, 3],
      [1, 4],
      [2, 11],
    ])
  );
  move(g, at, 0, 5);
  move(g, at, 1, 1);
  assert.equal(g.advance(s.time + Math.ceil(g.period * 2000)), 2);
  assert.equal(c.tick, 2);
  const old = structuredClone(s),
    draft = { plan: 2, dest: 0, keep: 0 };
  const forecast = G.week(s, F.route(s), at, draft),
    base = G.week(s, F.route(s), at, null);
  assert.deepEqual(s, old);
  assert(G.activity(forecast).hungry < G.activity(base).hungry);
  assert.deepEqual(
    forecast.map((d) => d.season),
    [0, 0, 0, 0, 0, 1, 1]
  );
  const token = order(g, at, "policy", draft);
  assert(Object.isFrozen(token.value));
  draft.plan = 0;
  assert.equal(tile(s, at).plan, 2);
  assert.deepEqual(forecast, G.week(s, F.route(s), at, null));
  assert.deepEqual(G.week(s, -1, at, null), []);
  const batch = run(1, structuredClone(s));
  const victories = 7 * C.pace - c.tick;
  assert.equal(batch.advance(s.time + Math.ceil(victories * g.period * 1000), true), victories);
  for (let i = 0; i < forecast.length; i++) {
    const row = forecast[i];
    const left = C.pace - c.tick;
    for (let j = 0; j < left; j++) assert.equal(g.advance(s.time + Math.ceil(g.period * 1000)), 1);
    const t = tile(s, at);
    assert.equal(row.day, c.day);
    assert.equal(row.stock, L.food(t));
    assert.equal(row.reserve, c.goods[1] + c.goods[6]);
    assert.deepEqual(row.delivered, L.stats(t));
    assert.equal(row.serving, c.south.last.served);
    assert.deepEqual(restore(s), s);
  }
  assert.deepEqual(batch.s.civic, c);
  assert.deepEqual(batch.s.buildings, s.buildings);
});
test("Invalid ledgers fail save validation without forcing new fields into old warehouses", () => {
  const g = run(),
    s = g.s;
  const old = structuredClone(s);
  assert.deepEqual(restore(s), old);
  const at = plan(g);
  for (const patch of [
    { plan: 3 },
    { dest: -1 },
    { keep: 1.5 },
    { loaves: 10, brine: 3 },
    { loaves: NaN },
    { brine: -1 },
    { ale: 1 },
    { ale: 4 },
    { aidOld: 1 },
    { received: 1, aidWatch: 1 },
    { aidAle: 2 },
    { aidHome: 3 },
  ]) {
    const copy = structuredClone(s);
    Object.assign(tile(copy, at), patch);
    assert.throws(() => restore(copy), /存档/);
  }
  const fake = structuredClone(s);
  tile(fake, B.gate).plan = 1;
  assert.throws(() => restore(fake), /存档/);
  assert.deepEqual(restore(s), s);
});
