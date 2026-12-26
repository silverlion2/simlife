"use strict";
// The map is a what-if tool. Only a single revalidated receipt is allowed
// to publish; compare the forecast with the real 2D clock, including old
// saves, split itineraries, live contracts and the evening after a feast.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  W = require("../../js/frost/wardplan");
const A = require("../../js/frost/atelier"),
  B = require("../../js/frost/borough"),
  I = require("../../js/frost/itinerary");
const V = require("../../js/frost/convoy"),
  Watch = require("../../js/frost/watch");
const { metropolis } = require("./metropolis");
const fresh = () => new F.World(F.initial(0));
const reload = (s) => F.load(JSON.stringify(s), s.time);
const terms = (g, d, edits) =>
  edits.forEach(([op, ...args]) => assert.equal(W.edit(g, d, op, ...args), "", op + " " + args));
const step = (g, n, away = false) => {
  const delta = (n - g.s.tick) * g.period * 1000;
  assert.equal(g.advance(g.s.time + Math.ceil(delta), away), n);
};
let city;
function full() {
  if (!city) {
    const g = metropolis();
    assert(C.develop(g, B.quote(g.s, B.quarter())));
    city = structuredClone(g.s);
  }
  return new F.World(structuredClone(city));
}
function same(g, trace) {
  assert.deepEqual(g.s.civic, trace.final.civic);
  assert.deepEqual(g.s.buildings, trace.final.buildings);
  assert.deepEqual(g.s.tideworks, trace.final.tideworks);
  assert.deepEqual(g.s, reload(g.s));
}
test("unsigned charter is a copy, even after trying construction or a different route", () => {
  const g = fresh(),
    d = W.start(g),
    before = JSON.stringify(g.s);
  const { next } = W.compare(g, d, 20);
  assert.equal(next.summary.short, 20);
  assert.equal(next.history[0].homes[0].water.active, false);
  assert.deepEqual(next.before.goods, C.openingGoods());
  assert(!W.commit(g, d, W.quote(g, d), true));
  terms(g, d, [
    ["swap", 4, 3],
    ["build", 7, 11],
    ["build", 8, 10],
    ["pave", 7],
    ["tax", 0],
    ["staff", 8, 2],
  ]);
  const q = W.compare(g, d, 20, 3).q;
  assert.deepEqual(q.cost, [50, 34, 2, 0, 15]);
  assert.equal(q.diff.built.length, 2);
  assert.equal(q.diff.moved.length, 2);
  assert.equal(q.diff.paved.length, 1);
  assert.equal(q.diff.staff.length, 1);
  assert.equal(q.diff.tax, 0);
  assert(q.opens && q.afford);
  assert(!W.commit(g, d, q));
  assert.equal(JSON.stringify(g.s), before);
  const signed = W.quote(g, d);
  signed.copy.civic.goods.fill(999);
  signed.copy.buildings.length = 0;
  signed.cost.fill(0);
  signed.diff.built.length = 0;
  assert(W.commit(g, d, signed, true));
  assert(!W.commit(g, d, signed, true));
  assert(!W.commit(g, d, q, true));
  assert(!W.live(g, d));
  assert(!W.step(g, d, -1));
  assert.equal(g.s.buildings.length, 5);
  assert.deepEqual(g.s.stock, [25, 18, 4, 0, 65]);
  assert.equal(g.s.buildings[4].priority, 2);
  assert.equal(g.s.buildings[4].style, 0);
  assert.equal(g.s.buildings[4].skin, F.plans[10].roof);
  assert.equal(g.s.civic.paving[7], 1);
  assert.equal(g.s.civic.tax, 0);
  assert.equal(g.s.civic.day, 0);
  assert.deepEqual(g.s.civic.goods, C.openingGoods());
  assert.deepEqual(reload(g.s), g.s);
});
test("draft permits a price shortfall, never partial construction or a lost charter", () => {
  const g = fresh(),
    d = W.start(g);
  terms(g, d, [
    ["pave", 0],
    ["pave", 3],
    ["pave", 4],
    ["build", 7, 14],
    ["build", 8, 11],
  ]);
  const q = W.quote(g, d),
    before = JSON.stringify(g.s);
  assert.deepEqual(q.short, [0, 4, 0, 1, 0]);
  q.short.fill(0);
  q.afford = true;
  assert(!W.commit(g, d, q, true));
  assert.equal(JSON.stringify(g.s), before);
  assert(W.step(g, d, -1));
  assert(W.step(g, d, -1));
  const payable = W.quote(g, d);
  const balance = structuredClone(g.s);
  assert(C.fits(g.s.stock, payable.cost));
  g.s.stock[4] = 1;
  assert(!W.commit(g, d, payable, true));
  balance.stock[4] = 1;
  assert.deepEqual(g.s, balance);
});
test("invalid and stale receipts cannot bypass slots, gates, hands, edit ownership or the clock", () => {
  const g = fresh(),
    d = W.start(g),
    x = fresh(),
    other = W.start(x);
  for (const a of [
    ["swap", 4, 4],
    ["swap", 4, 1],
    ["swap", 8, 4],
    ["swap", 4, 19],
    ["staff", 4, 2],
    ["pave", 1],
    ["tax", 9],
    ["build", 4, 8],
    ["build", 7, 0],
    ["build", 7, "11"],
    ["build", 7, 1],
    ["build", 7.2, 11],
    ["assign", 7, 1],
  ]) {
    assert(W.edit(g, d, ...a), a.join(" "));
  }
  assert.equal(d.count, 0);
  terms(g, d, [["swap", 3, 4]]);
  terms(x, other, [["swap", 3, 4]]);
  const q = W.quote(g, d);
  assert(!W.commit(x, d, q, true));
  assert(!W.commit(x, other, q, true));
  assert(!W.commit(g, d, { ...q }, true));
  assert(!W.step(x, d, -1));
  const s = g.s;
  g.s = structuredClone(s);
  assert.equal(W.quote(g, d), null);
  assert(!W.commit(g, d, q, true));
  g.s = s;
  assert(W.step(g, d, -1));
  assert(W.step(g, d, 1));
  assert(!W.commit(g, d, q, true));
  const ticket = W.quote(g, d);
  step(g, 1);
  assert(!W.commit(g, d, ticket, true));
  assert(W.live(g, d));
  g.s.buildings[0].style = 2;
  assert(!W.live(g, d));
  assert(!W.compare(g, d));
  const short = fresh();
  short.s.buildings[0].level = 2;
  const a = W.start(short);
  terms(
    short,
    a,
    [1, 2, 5, 6, 7].map((site) => ["build", site, 11]),
  );
  assert.match(W.edit(short, a, "build", 8, 10), /人手/);
});
test("undo, redo, no-op cycles and a replacement branch cannot authorize a charge", () => {
  const g = fresh(),
    d = W.start(g),
    before = JSON.stringify(g.s);
  terms(g, d, [
    ["tax", 2],
    ["tax", 1],
    ["swap", 3, 4],
    ["swap", 4, 3],
  ]);
  const q = W.quote(g, d);
  assert(!q.diff.changed);
  assert(!W.commit(g, d, q, true));
  assert(W.step(g, d, -1));
  assert(W.step(g, d, -1));
  assert.equal(d.count, 2);
  assert.equal(d.ahead, 2);
  terms(g, d, [["tax", 0]]);
  assert(!W.step(g, d, 1));
  while (d.count < W.maximum) terms(g, d, [["swap", 3, 4]]);
  assert(W.edit(g, d, "pave", 0));
  assert.equal(JSON.stringify(g.s), before);
});
test("a household, its tenants, live watch risk and the architect's rollback move together", () => {
  const g = full();
  assert(Watch.charter(g, -1));
  const site = 11,
    target = 0,
    b = g.s.buildings.find((o) => o.site === site);
  const studio = A.open(g, site);
  assert(A.apply(studio, { skin: 2, style: 2, ornament: 3, joinery: [3, 1, 2, 2, 1] }));
  assert(A.commit(g, studio));
  const d = W.start(g);
  terms(g, d, [
    ["swap", site, target],
    ["tax", 2],
  ]);
  const stale = W.quote(g, d);
  step(g, C.pace - g.s.civic.tick);
  assert(W.live(g, d));
  assert(!W.commit(g, d, stale));
  const before = structuredClone(b);
  const q = W.quote(g, d);
  assert(W.commit(g, d, q));
  assert.equal(
    g.s.buildings.find((o) => o.site === target),
    b,
  );
  assert.deepEqual(b, { ...before, site: target });
  assert(A.open(g, target).previous);
  assert.deepEqual(reload(g.s), g.s);
});
test("new settlement has a real cross-avenue delivery gap; a free swap fixes it without taking southern wages", () => {
  const g = fresh();
  assert(C.develop(g, B.quote(g.s, B.settlement())));
  const d = W.start(g);
  terms(g, d, [["swap", 3, 4]]);
  const { old, next, q } = W.compare(g, d, 20);
  assert.equal(old.summary.short, 20);
  assert.equal(next.summary.short, 0);
  assert.equal(next.summary.south, 0);
  assert(next.profit > old.profit);
  assert.deepEqual(q.cost, [0, 0, 0, 0, 0]);
  assert(W.commit(g, d, q));
  step(g, 20 * C.pace, true);
  same(g, next);
});
test("the end of a feast exposes a real cultural gap; exports and neighborhood income favor different swaps", () => {
  const g = full(),
    d = W.start(g);
  terms(g, d, [["swap", 0, 12]]);
  const { old, next } = W.compare(g, d, 20);
  assert(old.history.slice(0, 6).every((day) => day.feast && day.homes.every((h) => !h.missing.length)));
  assert(!old.history[6].feast);
  assert(old.history[6].homes.some((h) => h.site === 11 && h.missing.includes("宜居度 3")));
  assert(next.summary.improve < old.summary.improve);
  assert(next.profit > old.profit);
  assert(next.trade.income[4] < old.trade.income[4]);
  assert(W.step(g, d, -1));
  terms(g, d, [["swap", 0, 6]]);
  const trade = W.compare(g, d, 20).next;
  assert(trade.trade.income[4] > old.trade.income[4]);
  assert(trade.profit < next.profit);
});
test("legacy saves and current routes keep fractional progress, including three changes on one morning", () => {
  const x = fresh();
  assert(C.found(x));
  step(x, 1);
  const legacy = structuredClone(x.s);
  delete legacy.civic.watch;
  delete legacy.civic.south;
  delete legacy.civic.convoy;
  const g = new F.World(reload(legacy));
  assert.deepEqual(g.s, x.s);
  assert(
    I.sign(g, 0, [
      [1, 1],
      [2, 1],
      [3, 1],
    ]),
  );
  g.advance(g.s.time + Math.round(g.period * 430));
  assert(g.s.tick > 0.4 && g.s.tick < 0.5);
  g.s.paused = true;
  const d = W.start(g),
    initial = JSON.stringify(g.s);
  terms(g, d, [
    ["swap", 3, 4],
    ["tax", 2],
  ]);
  const { q, next } = W.compare(g, d, 5);
  assert.equal(g.s.paused, true);
  assert.equal(JSON.stringify(g.s), initial);
  assert.deepEqual(
    next.history[0].incoming.map((j) => [j.route, j.runs]),
    [
      [1, 1],
      [2, 1],
      [3, 1],
      [0, 1],
    ],
  );
  const sea = W.compare(g, d, 20, 3);
  assert.equal(sea.next.summary.short, 0);
  assert.equal(sea.next.history[0].incoming.length, 1);
  assert.equal(JSON.stringify(g.s), initial);
  assert(W.commit(g, d, q));
  assert.equal(g.s.paused, true);
  g.s.paused = false;
  const one = new F.World(reload(g.s)),
    whole = new F.World(reload(g.s));
  let span = 0;
  for (let j = 0; j < 24; j++) {
    const time = one.s.time;
    step(one, 1);
    span += one.s.time - time;
  }
  assert.equal(whole.advance(whole.s.time + span, true), 24);
  same(one, next);
  same(whole, next);
});
test("late-game forecast replays the live clock, storm response and schedules; muted watch stays dormant", () => {
  for (const active of [true, false]) {
    const g = full(),
      s = g.s;
    assert(Watch.charter(g, -1));
    if (!active) assert(Watch.charter(g, 1));
    const trip = V.proposal(s.civic, C.pier(s), 0, 0, 1);
    assert(C.sail(g, trip));
    assert(C.schedule(g, 0, 0));
    assert(
      I.sign(g, 2, [
        [3, 7],
        [1, 9],
        [0, 31],
      ]),
    );
    step(g, 4);
    const d = W.start(g);
    terms(g, d, [
      ["swap", 0, 12],
      ["staff", 7, 0],
      ["staff", 8, 2],
      ["tax", 0],
    ]);
    const { q, next } = W.compare(g, d, 20);
    const experiment = W.compare(g, d, 20, 3);
    assert(experiment.next.history.every((day) => day.incoming.every((p) => p.route === 3)));
    assert(W.commit(g, d, q));
    const before = structuredClone(s.civic);
    for (const [i, day] of next.history.entries()) {
      assert.equal(day.feast, i < before.festival);
      assert.equal(!!day.watch, active);
      const n = C.pace - s.civic.tick;
      for (let j = 0; j < n; j++) step(g, 1, j % 2 === 0);
      assert.deepEqual(day.goods, s.civic.goods);
      assert.deepEqual(day.out, s.civic.last);
      assert.deepEqual(day.south, s.civic.south.last);
      if (active) assert.deepEqual(day.watch, s.civic.watch.yesterday);
      for (const home of day.homes) assert.equal(home.grade, C.band(s.buildings[home.id]));
    }
    assert.equal(next.profit, s.civic.bank - before.bank);
    assert.equal(next.seals, s.civic.seals - before.seals);
    same(g, next);
  }
});
test("empty shelves, filled stores and a returning fishing crew recover on the right day", () => {
  const g = fresh();
  assert(C.found(g));
  assert(g.relocate(3, 4));
  assert(I.sign(g, 3, [[0, 58]]));
  g.s.civic.goods[2] = C.room(g.s);
  const draft = W.start(g);
  const { next } = W.compare(g, draft, 20);
  assert.equal(next.history[0].lost, 5);
  assert(next.history[10].homes[0].short);
  assert(!next.history[11].homes[0].short);
  assert(!next.history[19].homes[0].short);
  const initial = reload(g.s);
  step(g, 58, true);
  step(g, 42, true);
  same(g, next);
  const resumed = new F.World(initial);
  step(resumed, 13, true);
  const returned = new F.World(reload(resumed.s));
  step(returned, 45, true);
  step(returned, 42, true);
  same(returned, next);
});
test("the guild shift and seven-day southern report include partial legs, capped arrivals and scheduled cargo", () => {
  const g = full(),
    s = g.s;
  assert(Watch.charter(g, -1));
  assert(C.sail(g, V.proposal(s.civic, C.pier(s), 0, 0, 1)));
  // Leave four more victories to settle this morning.
  step(g, C.pace - s.civic.tick + 1);
  s.civic.goods[2] = C.room(s);
  assert(
    I.sign(g, 1, [
      [0, 1],
      [3, 1],
      [2, 1],
    ]),
  );
  const before = JSON.stringify(s);
  const today = C.outlook(s, 0),
    week = C.outlook(s, 0, C.pace * 7 - s.civic.tick);
  assert.equal(today.lost, 1);
  assert.deepEqual(today.incoming, [0, 0, 0, 0, 1, 0, 1, 1]);
  assert.equal(today.result.days, 1);
  assert.equal(week.result.days, 7);
  assert.equal(JSON.stringify(s), before);
  const { next } = W.compare(g, W.start(g), 20);
  assert.deepEqual(today.next.civic.goods, next.history[0].goods);
  assert.deepEqual(today.next.civic.last, next.history[0].out);
  assert.deepEqual(week.next.civic.goods, next.history[6].goods);
  assert.deepEqual(week.next.civic.south.last, next.history[6].south);
  for (let n = 0; n < 4; n++) step(g, 1);
  assert.deepEqual(s.civic, today.next.civic);
  step(g, 30, true);
  assert.deepEqual(s.civic, week.next.civic);
  assert.deepEqual(reload(s), s);
});
test("an itinerary comparison keeps a real baseline and cannot authorize a test-route purchase", () => {
  const g = fresh();
  assert(C.found(g));
  assert(g.relocate(3, 4));
  const d = W.start(g);
  const normal = W.compare(g, d, 20);
  const fish = W.compare(g, d, 20, 3);
  assert.equal(fish.old, normal.old);
  assert.equal(fish.next.summary.short, 0);
  assert(fish.old.summary.short > fish.next.summary.short);
  terms(g, d, [["pave", 3]]);
  const trial = W.compare(g, d, 5, 1);
  assert(!W.commit(g, d, trial.q));
  assert(W.commit(g, d, W.compare(g, d).q));
  assert.equal(F.route(g.s), 0);
});
test("adjacency highlights use the same noise and culture as settlement, even with a kiln on strike", () => {
  const g = full(),
    s = g.s,
    d = W.start(g);
  terms(g, d, [
    ["staff", 5, 0],
    ["swap", 0, 12],
  ]);
  const { copy } = W.quote(g, d);
  const info = C.inspect(copy);
  for (const [i, amenity] of info.service.amenities.entries()) {
    const around = C.surroundings(copy.buildings, i);
    assert.equal(around.noise.length, amenity.noise);
    assert.equal(around.culture.length, amenity.culture);
    assert(!around.noise.some((b) => b.site === 5));
  }
  assert.equal(C.surroundings(s.buildings, 11).culture.length, 0);
  assert.equal(C.surroundings(copy.buildings, 11).culture[0].type, 7);
});
test("moving the mill changes bridge freight speed and orders never enter the live bridge until actual travel", () => {
  const T = require("../../js/frost/tideworks");
  const g = full(),
    s = g.s;
  for (const n of [0, 1]) assert(T.build(g, n, 0));
  assert(T.adjust(g, 4, 2));
  assert(T.commission(g, 0, 4, 2));
  const before = structuredClone(s.tideworks);
  const d = W.start(g);
  terms(g, d, [["swap", 10, 18]]);
  const { old, next, q } = W.compare(g, d, 5);
  assert.equal(next.bridge[0].pace, old.bridge[0].pace + 1);
  assert(!old.bridge[0].paved && next.bridge[0].paved);
  assert.deepEqual(s.tideworks, before);
  assert(W.commit(g, d, q));
  assert.deepEqual(s.tideworks, before);
  step(g, 5 * C.pace - s.civic.tick, true);
  same(g, next);
});
