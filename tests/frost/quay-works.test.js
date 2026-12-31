"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const G = require("../../js/frost/grainbook");
const W = require("../../js/frost/quay-works");
const P = require("../../js/frost/quaypatterns");
const { run } = require("./homecoming");
const { market, sign } = require("./breadline-run");
const { ground } = require("../../js/frost/sally");

const at = B.index,
  home = at(12, 9),
  gate = at(8, 2);
const distant = () => [
  ...B.settlement(),
  B.place(home, 1),
  B.place(gate, B.curtain.gate),
  { op: "finish", at: gate, k: B.curtain.gate, ...P.prime("street", 1) },
  { op: "rise", at: at(8, 3) },
];
function build(g, ops) {
  const q = B.quote(g.s, ops);
  assert(!q.error && q.changed && q.afford && C.develop(g, q), q.error || q.payment.join());
  return g;
}
function developed(ops) {
  const g = run();
  g.s.stock.fill(900);
  return build(g, ops);
}
function actual(s, prior, offer) {
  const g = run(1, structuredClone(s)),
    ops = prior.concat(offer.ops);
  const q = B.quote(g.s, ops),
    base = B.quote(s, prior);
  assert.equal(q.error, "");
  assert.deepEqual(
    q.cost.map((n, i) => n - base.cost[i]),
    offer.cost
  );
  assert.deepEqual(q.payment, offer.payment);
  assert.equal(q.afford, offer.afford);
  assert.equal(q.removed, base.removed);
  assert.equal(q.displaced, base.displaced);
  assert(offer.required <= g.s.buildings[0].level);
  assert(C.develop(g, q));
  assert(!C.develop(g, q));
  assert.deepEqual(
    g.s.stock,
    s.stock.map((n, i) => n - offer.payment[i])
  );
  const shift = C.advance(g.s, F.route(g.s), C.pace - g.s.civic.tick, true).ledger.south;
  const n = g.s.civic.south.last,
    a = offer.after;
  assert.equal(n.served, a.served);
  assert.equal(n.pop, a.pop);
  assert.equal(n.lit, a.fire);
  assert.equal(shift.homes.filter((l) => l.open && !B.supper.short(l)).length, a.fed);
  assert.equal(shift.homes.filter((l) => l.from[2]).length, a.water);
  assert.equal(shift.homes.filter((l) => l.warded).length, a.watch);
  assert.equal(shift.stages.filter((l) => !l.linked).length, a.cut);
  assert.equal(shift.left, a.spare);
  assert.equal(shift.workers - shift.left, a.hands);
  assert.equal(shift.vacancies, a.missing);
  return g;
}

test("the empty bank offers the ordinary bridgehead at its actual price, with no grant or autosave", () => {
  const g = run(),
    before = structuredClone(g.s);
  const report = W.plan(g.s),
    offer = report.offers[0];
  assert.equal(offer.kind, "start");
  assert.equal(report.before.homes, 0);
  assert.equal(offer.after.served, 2);
  assert.deepEqual(offer.cost, B.quote(g.s, B.settlement()).cost);
  assert.deepEqual(B.quote(g.s, offer.ops).tiles, B.quote(g.s, B.settlement()).tiles);
  assert.deepEqual(g.s, before);
  assert.equal(W.plan(g.s, offer.ops).offers.length, 0);
  const built = actual(g.s, [], offer);
  assert.deepEqual(F.load(JSON.stringify(built.s), built.s.time), built.s);
  assert.deepEqual(g.s, before);
  const invalid = W.plan(g.s, [B.place(B.gate, 1)]);
  assert(invalid.issue && invalid.offers.length === 0);
  assert(W.plan(g.s, [], 5).issue);
});
test("one quote offers only a connection or the extra half-steps needed to supply M10", () => {
  const s = developed(distant()).s;
  C.advance(s, 0, 5, true);
  const before = structuredClone(s);
  const { offers } = W.plan(s);
  assert.deepEqual(
    offers.map((o) => o.kind),
    ["join", "road"]
  );
  const [both, road] = offers;
  assert.deepEqual(road.cost, [7, 0, 0, 0, 7]);
  assert.deepEqual(road.homes, [home]);
  assert.deepEqual([road.after.fed, road.after.water], [3, 2]);
  assert.deepEqual(both.cost, [7, 3, 0, 0, 10]);
  assert.equal(both.after.served, 3);
  assert.deepEqual(B.quote(s, both.ops).payment, both.payment);
  const next = W.plan(s, road.ops);
  const stone = next.offers.find((o) => o.kind === "pave");
  assert.deepEqual(stone.payment, both.payment);
  assert.deepEqual(stone.cost, [0, 3, 0, 0, 3]);
  assert(stone.ops.every((o) => o.op === "rise" && [0, 17].includes(o.k)));
  for (const op of stone.ops) {
    const less = road.ops.concat(stone.ops.filter((t) => t !== op));
    assert.equal(W.plan(s, less).before.served, 2, "one stone short cannot cover the last door");
  }
  const built = actual(s, road.ops, stone);
  const custom = built.s.civic.south.tiles.find((t) => t.at === gate);
  assert.equal(custom.craft, P.prime("street", 1).craft);
  assert.equal(custom.k, B.curtain.gate);
  assert.deepEqual(s, before);
  s.stock[4] = 7;
  const limited = W.plan(s).offers;
  assert.equal(limited[0].kind, "road");
  assert(limited[0].afford && !limited[1].afford);
});
test("a longer stone detour can cost less than paving the shortest road", () => {
  const detour = [...B.avenue(9, 0, 10, 0), ...B.avenue(10, 1, 10, 10), B.place(at(9, 10))];
  const s = developed([
    ...B.avenue(8, 0, 8, 10),
    ...detour,
    ...detour.slice(0, 11).map((o) => ({ op: "rise", at: o.at, k: 0 })),
    B.place(at(7, 0), 2),
    B.place(at(7, 10), 1),
  ]).s;
  const net = B.network(s.civic.south.tiles);
  assert.equal(B.paving(net, B.gate, at(8, 10)).length, 11);
  const choice = W.plan(s).offers.find((o) => o.kind === "pave");
  assert.deepEqual(choice.cost, [0, 1, 0, 0, 1], "the direct street would need four stones");
  assert.equal(choice.paths[0].length, 15);
  assert.equal(choice.after.water, 1);
  actual(s, [], choice);
});

test("the sole vacant frontage stays open for the second service and both changes can sit on a personal drawing", () => {
  const s = run().s;
  const prior = [B.place(at(7, 0), 1, 1, 4), B.place(at(9, 0), 1, 3, 1)];
  const untouched = structuredClone(prior);
  const report = W.plan(s, prior);
  assert.deepEqual(new Set(report.offers.map((o) => o.k)), new Set([2, 3]));
  const first = report.offers[0];
  assert.deepEqual(first.ops[0], B.place(at(8, 1)));
  const combo = prior.concat(first.ops),
    second = W.plan(s, combo).offers[0];
  assert.notEqual(first.k, second.k);
  assert.equal(second.after.served, 2);
  const built = actual(s, combo, second);
  const homes = built.s.civic.south.tiles.filter((t) => t.k === 1);
  assert.deepEqual(
    homes.map((t) => [t.r, t.c]),
    [
      [1, 4],
      [3, 1],
    ]
  );
  assert.deepEqual(prior, untouched);
  assert(!s.civic.south);
});
test("firefighters avoid real incidents and later services respect existing hall unlocks", () => {
  const s = developed(B.settlement().filter((op) => op.k !== 7)).s;
  const homes = s.civic.south.tiles.filter((t) => t.k === 1);
  for (const t of homes) t.risk = 99;
  const report = W.plan(s),
    watch = report.offers.find((o) => o.k === 7);
  assert.equal(report.before.fire, 2);
  assert.equal(watch.after.fire, 0);
  assert.equal(watch.after.risk, 0);
  assert.deepEqual(
    watch.homes,
    homes.map((t) => t.at)
  );
  actual(s, [], watch);
  for (const t of homes) {
    t.risk = 0;
    t.h = 11;
  }
  const locked = W.plan(s);
  assert.deepEqual(locked.locks, [8, 9]);
  assert(!locked.offers.some((o) => o.required > 1));
  s.buildings[0].level = 2;
  const unlocked = W.plan(s);
  assert.deepEqual(unlocked.locks, []);
  for (const k of [8, 9]) {
    const o = unlocked.offers.find((o) => o.k === k);
    assert.equal(o.required, 2);
    assert.equal(o.after[k === 8 ? "bath" : "school"], 2);
    actual(s, [], o);
  }
});
test("the existing town's small treasury, a deliberately closed shop and a scarce worker are distinct limits", () => {
  const poor = market();
  build(poor, G.site(poor.s));
  const offer = W.plan(poor.s).offers.find((o) => o.k === 3);
  assert.equal(poor.s.stock[0], 4);
  assert.equal(offer.cost[0], 8);
  assert.equal(offer.afford, false);
  const before = structuredClone(poor.s);
  assert(!C.develop(poor, B.quote(poor.s, offer.ops)));
  assert.deepEqual(poor.s, before);
  const g = run();
  build(g, G.site(g.s));
  const closed = W.plan(g.s, [B.place(at(9, 2), 3), { op: "priority", at: at(9, 2), priority: 0 }]);
  assert.deepEqual(closed.idle, [at(9, 2)]);
  assert(!closed.offers.length);
  sign(g, { watch: 6 });
  build(g, [
    B.place(at(7, 0)),
    B.place(at(6, 0)),
    ...[
      [5, 0],
      [9, 0],
      [9, 2],
      [9, 3],
      [7, 3],
    ].map(([x, y]) => B.place(at(x, y), 2)),
  ]);
  const staffed = W.plan(g.s);
  assert.equal(staffed.before.spare, 0);
  assert(staffed.blocked > 0 && !staffed.offers.some((o) => o.k === 3));
  sign(g, { watch: 4 });
  assert(W.plan(g.s).offers.some((o) => o.k === 3));
});
test("a meal forecast cannot take food out of a garrison's joint payroll", () => {
  const g = market(false),
    s = g.s,
    store = at(8, 4);
  build(g, G.site(s));
  build(g, ground.gatePlan(s));
  sign(g, { watch: 2, joint: 1 });
  const transfer = (item, n) => assert(B.larder.sign(g, B.larder.quote(g, store, "transfer", item, n)));
  transfer(0, 5);
  transfer(0, 1);
  transfer(1, 1);
  assert.equal(C.outlook(s, F.route(s)).next.civic.edict.ready, 1);
  const shortage = W.plan(s).offers;
  assert(!shortage.some((o) => o.kind === "build" && o.k === 3));
  const safe = shortage.find((o) => o.kind === "supply");
  assert(safe && !safe.afford);
  assert.deepEqual(
    safe.ops.map((o) => o.k),
    [3, 6]
  );
  const richer = structuredClone(s);
  richer.stock[0] += 2;
  const solution = W.plan(richer).offers.find((o) => o.kind === "supply");
  const protectedTown = actual(richer, [], solution);
  assert.equal(protectedTown.s.civic.edict.ready, 1);
  assert.equal(protectedTown.s.civic.south.last.served, 2);
  transfer(1, -1);
  const offer = W.plan(s).offers.find((o) => o.k === 3);
  assert(offer);
  const built = actual(s, [], offer);
  assert.equal(built.s.civic.edict.ready, 1);
  assert.equal(built.s.civic.last.hungry, 0);
});

test("a street with no wheat requires a working food chain, with no idle second oven or surplus market", () => {
  for (const closed of [
    [4, 5],
    [3, 4, 5],
  ]) {
    const s = developed(B.settlement().filter((op) => !closed.includes(op.k))).s;
    s.civic.goods.fill(0);
    s.civic.comfort = false;
    const report = W.plan(s);
    assert.equal(report.before.fed, 0);
    const o = report.offers.find((o) => o.kind === "supply");
    assert(o);
    assert.equal(o.after.served, 2);
    assert.deepEqual(
      o.ops.map((p) => p.k),
      closed
    );
    actual(s, [], o);
    s.civic.goods[0] = 5;
    const cheaper = W.plan(s).offers[0];
    assert(!cheaper.ops.some((op) => op.k === 4), "public grain is available");
    assert.equal(cheaper.after.fed, 2);
    assert(cheaper.cost[0] < o.cost[0]);
    actual(s, [], cheaper);
  }
});

test("a busy wharf compares actual deliveries over multiple layers, including a new house still on paper", () => {
  const rows = [
    ...B.avenue(8, 0, 8, 10),
    ...B.avenue(2, 2, 14, 2),
    ...B.avenue(2, 6, 14, 6),
    ...B.avenue(2, 10, 14, 10),
  ];
  for (const y of [1, 5, 9])
    for (const x of [3, 4, 5, 6, 10, 11, 12, 13]) rows.push(B.place(at(x, y), 1, 0, (x + y) % 6));
  for (const y of [3, 7, 11])
    for (const x of [5, 7, 9, 11]) rows.push(B.place(at(x, y), x === 5 ? 3 : x === 9 ? 2 : 10));
  const s = developed(rows).s;
  C.advance(s, 0, 38, true);
  assert.equal(s.civic.south.tiles.length, 83);
  const stored = structuredClone(s),
    draft = [B.place(at(15, 4), 1)];
  let next = W.plan(s, draft);
  assert.equal(next.before.homes, 25);
  assert.equal(next.before.cut, 1);
  assert(next.offers.some((o) => o.kind === "road"));
  assert(next.offers.some((o) => o.k === 2));
  assert(next.offers.some((o) => [5, 6].includes(o.k)));
  const start = next.before;
  for (let i = 0; i < 4; i++) {
    assert.equal(next.issue, "");
    assert(next.offers.length);
    assert.deepEqual(W.plan(s, draft), next);
    for (const o of next.offers) {
      assert(o.ops.every((op) => ["place", "rise"].includes(op.op)));
      assert(o.after.served >= next.before.served && o.after.fed >= next.before.fed);
      actual(s, draft, o);
    }
    const first = next.offers[0];
    draft.push(...first.ops);
    next = W.plan(s, draft);
    assert.deepEqual(first.after, next.before);
  }
  assert(next.before.served > start.served);
  assert.deepEqual(s, stored);
});

function desk(game) {
  const view = { game, gl: { domElement: { style: {}, hasPointerCapture: () => false } } };
  const survey = {
    enter(d) {
      view.south = d;
      d.viewport = true;
      d.pose = { x: 2, z: 43, a: 0.66, pitch: 0.7, h: 18 };
    },
    fit(d, mode) {
      d.fitMode = mode;
    },
    update() {},
    position() {},
    paint() {},
  };
  let saves = 0;
  const env = {
    Frost: F,
    FrostBorough: B,
    FrostCivic: C,
    FrostQuayWorks: W,
    FrostFolio: require("../../js/frost/folio"),
    FrostQuayside: { setup() {}, render() {} },
    Art: { survey },
    document: { querySelector: () => ({}) },
    localStorage: { getItem: () => null },
    performance,
  };
  const code = fs.readFileSync(require.resolve("../../js/frost/south"), "utf8");
  const S = vm.runInNewContext(code + "\nFrostSouth", env);
  S.start(view, {
    say() {},
    note() {},
    chime() {},
    save() {
      saves++;
      return true;
    },
  });
  const d = view.south;
  return {
    d,
    key: (code, ctrlKey = false) => S.key(view, { code, ctrlKey, preventDefault() {}, target: {} }),
    refresh: () => S.draw(view, 0.01),
    designing: () => S.designing(d),
    saves: () => saves,
    act: (code) => S.act(d, code),
  };
}
test("I and arrows never apply a drawing, Esc restores the camera and a multi-part job takes one undo", () => {
  const game = developed(distant()),
    before = structuredClone(game.s);
  const { d, key, designing, saves } = desk(game);
  const view = { ...d.pose };
  assert(!designing());
  key("KeyI");
  assert(designing());
  const original = d.works.pick;
  key("ArrowRight");
  assert.equal(d.works.pick.kind, "road");
  key("ArrowLeft");
  assert.deepEqual(d.works.pick, original);
  key("Escape");
  assert.equal(d.dialog, "");
  assert.equal(d.history.length, 0);
  assert(!designing());
  assert.deepEqual({ ...d.pose }, view);
  key("KeyI");
  key("Enter");
  assert.equal(d.history.length, 1);
  assert.equal(d.dialog, "");
  assert(designing());
  assert.equal(d.future.south.last.served, 3);
  const stamp = d.q.stamp;
  key("KeyZ", true);
  assert(!designing() && !d.q.changed);
  key("KeyY", true);
  assert.equal(d.q.stamp, stamp);
  key("Enter");
  assert.equal(d.dialog, "confirm");
  key("Escape");
  assert.equal(d.q.stamp, stamp);
  assert.deepEqual(game.s, before);
  assert.equal(saves(), 0);
  key("Enter");
  key("Enter");
  assert.equal(saves(), 1);
  assert.equal(d.history.length, 0);
  assert.deepEqual(
    game.s.stock,
    before.stock.map((v, i) => v - original.payment[i])
  );
});
test("a stock change between selection and acceptance never silently replaces the proposed job", () => {
  const g = developed(distant());
  const { d, key, refresh, saves, act } = desk(g);
  key("KeyI");
  assert(d.works.pick.afford);
  g.s.stock[4] = 0;
  key("Enter");
  assert.equal(d.dialog, "works");
  assert.equal(d.history.length, 0);
  assert(d.works.changed && !d.works.pick.afford);
  key("Enter");
  assert.equal(d.history.length, 0);
  g.s.stock[4] = 10;
  refresh();
  assert(d.works.pick.afford);
  C.advance(g.s, 0, 5, true);
  key("Enter");
  assert.equal(d.history.length, 0);
  assert.equal(d.works.report.day, g.s.civic.day);
  refresh();
  key("Enter");
  assert.equal(d.history.length, 1);
  act("worksUse");
  assert.equal(d.history.length, 1);
  key("Enter");
  g.s.stock[4] = 0;
  key("Enter");
  assert.equal(d.history.length, 1);
  assert.equal(saves(), 0);
  assert.equal(g.s.stock[4], 0);
});

test("a signed route changing mid-shift delivers fish before night and avoids redundant food construction", () => {
  const I = require("../../js/frost/itinerary");
  const s = require("./campaign")(),
    g = new F.World(s);
  s.stock.fill(500);
  build(
    g,
    B.settlement().filter((op) => ![3, 4, 5].includes(op.k))
  );
  s.civic.goods.fill(0);
  s.civic.comfort = false;
  g.setRoute(0);
  const ordinary = W.plan(s).offers[0];
  assert.equal(ordinary.kind, "supply");
  assert(I.sign(g, 3, [[0, 1]]));
  assert.equal(F.route(s), 0);
  const signed = structuredClone(s);
  const withFish = W.plan(s).offers[0];
  const projection = W.week(s, withFish.ops);
  assert.deepEqual(s, signed);
  assert.deepEqual(
    withFish.ops.map((op) => op.k),
    [3]
  );
  assert(withFish.cost[0] < ordinary.cost[0]);
  build(g, withFish.ops);
  const count = g.advance(s.time + Math.ceil(1000 * (g.periodAt(0) + 4 * g.periodAt(3))));
  assert.equal(count, 5);
  assert.equal(s.civic.south.last.served, 2);
  assert.equal(s.civic.south.last.served, withFish.after.served);
  for (const [i, row] of projection.entries()) {
    if (i) assert.equal(g.advance(s.time + Math.ceil(5000 * g.periodAt(3))), 5);
    assert.equal(s.civic.south.last.served, row.served);
    assert.equal(s.civic.goods[6], row.fish);
    assert.equal(s.civic.day, row.day);
  }
});
test("personal yards never become a public shortcut and only an explicit existing removal offsets the bill", () => {
  const blocked = run().s,
    prior = [...B.options[B.gate].map((i) => B.place(i, 21)), B.place(home, 1)];
  const sealed = W.plan(blocked, prior);
  assert.equal(sealed.before.cut, 1);
  assert.equal(sealed.offers.length, 0);
  const s = developed([...G.site(blocked), B.place(at(14, 6), 10)]).s;
  s.stock[0] = 6;
  const intact = structuredClone(s);
  const standalone = W.plan(s).offers.find((o) => o.k === 3);
  assert(!standalone.afford);
  const remove = [{ op: "remove", at: at(14, 6) }];
  const revised = W.plan(s, remove).offers.find((o) => o.k === 3);
  assert(revised.afford);
  assert.deepEqual(revised.cost, [8, 3, 0, 0, 6]);
  assert.deepEqual(revised.payment, [6, 3, 0, 0, 5]);
  assert(revised.ops.every((op) => op.op === "place"));
  actual(s, remove, revised);
  assert.deepEqual(s, intact);
});

test("the seven-night strip distinguishes sufficient meals from water, wheat shortage and a kept reserve", () => {
  const s = developed(B.settlement().filter((op) => ![2, 4].includes(op.k))).s;
  s.civic.goods.fill(0);
  s.civic.goods[0] = 2;
  s.civic.comfort = false;
  const saved = structuredClone(s);
  const rows = W.week(s);
  assert.deepEqual(
    rows.map((r) => r.fed),
    [2, 1, 0, 0, 0, 0, 0]
  );
  assert(rows.every((r) => r.served === 0 && r.dry === 2));
  assert.equal(rows[0].issue, "");
  assert.match(rows[1].issue, /J5 面包窑缺小麦/);
  assert.deepEqual(s, saved);
  s.civic.south.rules = 2;
  const hold = W.week(s);
  assert.equal(hold[0].fed, 0);
  assert.equal(hold[0].wheat, 2);
  assert.match(hold[0].issue, /小麦已预留/);
  assert.doesNotMatch(hold[0].issue, /缺小麦/);
  assert.deepEqual(W.week(s, [B.place(B.gate, 1)]), []);
  assert.deepEqual(W.week(s, [], 5), []);
});
test("the granary ledger and the improvement desk share a calendar, including partial nights and seasonal turnover", () => {
  const g = run();
  build(g, G.homestead(g.s));
  const s = g.s,
    store = s.civic.south.tiles.find((t) => t.k === 20).at;
  C.advance(s, 0, 5 * C.pace + 4, true);
  const saved = structuredClone(s);
  const grain = G.week(s, F.route(s), store);
  const district = W.week(s);
  assert.equal(district.length, 7);
  assert.deepEqual(
    grain.map((r) => [r.day, r.season, r.serving, r.reserve]),
    district.map((r) => [r.day, r.season, r.served, r.bread + r.fish])
  );
  assert(new Set(district.map((r) => r.season)).size >= 2);
  assert.deepEqual(s, saved);
});
test("a late delivery that changes only a future night invalidates acceptance and the view cache", () => {
  const g = developed(distant().filter((o) => o.k !== 4)),
    s = g.s;
  s.civic.goods.fill(0);
  s.civic.goods[0] = 2;
  s.civic.comfort = false;
  const { d, key, refresh, saves } = desk(g);
  key("KeyI");
  assert.equal(d.works.weeks.size, 1, "only the displayed offer is forecast");
  const original = d.works.week;
  assert.equal(original[0].fed, 3);
  assert.equal(original[6].fed, 0);
  key("ArrowRight");
  assert.equal(d.works.weeks.size, 2);
  key("ArrowLeft");
  assert.equal(d.works.week, original);
  s.civic.goods[0] = 18;
  key("Enter");
  assert.equal(d.history.length, 0);
  assert(d.works.changed);
  assert.equal(d.works.week[0].fed, original[0].fed);
  assert(d.works.week[6].fed > 0);
  assert.equal(d.works.weeks.size, 1);
  s.civic.goods[0] = 2;
  refresh();
  assert.equal(d.works.week[6].fed, 0);
  assert.equal(saves(), 0);
});
