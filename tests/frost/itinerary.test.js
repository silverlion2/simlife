"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  Q = require("../../js/frost/company"),
  I = require("../../js/frost/itinerary"),
  C = require("../../js/frost/civic"),
  R = require("../../js/frost/relics"),
  H = require("../../js/frost/quarry"),
  D = require("../../js/frost/dispatches"),
  W = require("../../js/frost/tideworks"),
  V = require("../../js/frost/voyage"),
  Curfew = require("../../js/frost/curfew"),
  Records = require("../../js/frost/records"),
  Vault = require("../../js/frost/vault");
const campaign = require("./campaign"),
  Watch = require("./nightwatch");
const routes = [0, 1, 2, 3];
const read = (s) => F.load(JSON.stringify(s), s.time);
function* orders(prefix = [], other = routes) {
  if (!other.length) yield prefix;
  else
    for (const i of other)
      yield* orders(
        [...prefix, i],
        other.filter((j) => j !== i),
      );
}
const tol = (a, b) => assert(Math.abs(a - b) < 1e-8, `fraction ${a} vs ${b}`);
const receipt = (o) => {
  const { legs, seconds, end, ...single } = o;
  return { ...single, seconds: 0, end: 0 };
};
const duration = (world, n) => Math.ceil((n - world.s.tick) * world.period * 1000);
const copy = (s) => new F.World(structuredClone(s));

test("orders have a permanent destination, at most three distinct real detours and no spendable payload", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const old = JSON.stringify(s);
  assert.equal(I.current(s), undefined);
  assert.deepEqual(read(s), s);
  for (const [home, order] of [
    [0, []],
    [0, null],
    [1, [[1, 5]]],
    [1, [[4, 5]]],
    [3, [[0, -1]]],
    [2, [[0, 1.5]]],
    [
      1,
      [
        [2, 5],
        [2, 3],
      ],
    ],
    [1, [[0, 0]]],
    [2, [[0, 5001]]],
    [
      3,
      [
        [0, 1],
        [2, 5],
        [3, 4],
        [1, 4],
      ],
    ],
    [null, [[3, 5]]],
    [0, [[2, "7"]]],
    [1, [[2, 5, 1]]],
    [3, Array(2)],
  ]) {
    assert.equal(I.sign(g, home, order), false);
    assert.equal(JSON.stringify(s), old);
  }
  const stops = [
    [0, 5000],
    [2, 50],
    [3, 1],
  ];
  s.tick = 0.37;
  assert(I.sign(g, 1, stops));
  stops[0][1] = 122;
  assert.equal(I.current(s).legs[0][1], 5000);
  assert.equal(s.tick, 0.37);
  assert.deepEqual(read(s), s);
  const posted = structuredClone(s);
  assert(!I.sign(g, 1, [[0, 5]]));
  assert(!g.setRoute(9));
  assert(!g.setRoute(0));
  assert.deepEqual(s, posted);
  for (const edit of [
    (b) => b.legs.push([1, 50, 50]),
    (b) => (b.legs.length = 0),
    (b) => (b.legs[0][0] = 1),
    (b) => (b.legs[0][1] = 5001),
    (b) => (b.legs[1][2] = 49),
    (b) => (b.legs[2][2] = 0),
    (b) => (b.legs[1] = null),
    (b) => b.legs[0].push("0"),
    (b) => (b.home = 2),
    (b) => (b.home = 8),
    (b) => (b.legs[0][2] = "1"),
    (b) => (b.payment = 1),
  ]) {
    const malformed = structuredClone(s);
    edit(malformed.company.itinerary);
    assert(!I.valid(malformed));
    assert(!Q.valid(malformed));
    assert.throws(() => read(malformed), /存档/);
  }
  for (const value of [null, false, [], 1, {}]) {
    const malformed = structuredClone(s);
    malformed.company.itinerary = value;
    assert.throws(() => read(malformed), /存档/);
  }
  const mismatch = structuredClone(s);
  mismatch.tide.sailing = true;
  assert.throws(() => read(mismatch), /存档/);
  assert(I.stop(s));
  assert(!I.stop(s));
  assert.equal(s.tick, 0.37);
  assert(!Object.hasOwn(s.company, "itinerary"));
  assert(I.sign(g, 1, [[2, 1]]));
  assert.equal(F.route(s), 2);
  assert.equal(s.tick, 0);
  assert(g.setRoute(3));
  assert(!I.current(s));
  assert(g.enter(0));
  assert(!I.sign(g, 0, [[1, 5]]));
});
test("a suspended order, partial battle, old clock and manual choice each retain their original semantics", () => {
  const s = F.initial(1200),
    g = new F.World(s);
  assert(
    I.sign(g, 3, [
      [0, 3],
      [1, 8],
    ]),
  );
  const period = g.period;
  const stamp = s.time + period * 1000 * (3 - 0.031);
  assert.equal(g.advance(stamp), 2);
  tol(s.tick, 0.969);
  assert.equal(I.current(s).legs[0][2], 1);
  s.paused = true;
  const before = structuredClone(s);
  assert.equal(g.advance(s.time + 86400000, true), 0);
  assert.deepEqual({ ...s, time: before.time }, before);
  assert.equal(g.advance(0, true), 0);
  s.paused = false;
  assert.equal(g.advance(s.time), 0);
  const t = s.time + (1 - s.tick) * period * 1000;
  assert.equal(g.advance(t - 0.01), 0);
  assert.equal(g.advance(t + 0.01), 1);
  assert.equal(F.route(s), 1);
  tol(s.tick, 0.01 / (1000 * g.period));
  assert.deepEqual(I.current(s), { home: 3, legs: [[1, 8, 8]] });
  assert.equal(g.advance(s.time + duration(g, 2)), 2);
  assert.equal(I.current(s).legs[0][2], 6);
  assert(g.setRoute(3));
  assert(!I.current(s));
  assert.equal(g.advance(s.time + duration(g, 30)), 30);
  assert.deepEqual(s.company.wins, [3, 2, 0, 30]);
});
function training(order, z) {
  const s = F.initial(0),
    g = new F.World(s);
  s.party = 4 + (z % 9);
  s.company.rank.fill(3 + (z % 6));
  s.company.formation = z % 4;
  s.company.trait.fill(z % 2);
  s.company.active = [0, 1, 2].map((i) => i + 3 * ((z >> i) & 1));
  s.laps = 2000 + (z % 5);
  s.company.wins.fill(340);
  s.company.pennants.fill(1 + (z % 5));
  s.company.banner = z % 4;
  for (const i of routes) {
    assert(R.configure(g, i, 1, [0, 1, 2]));
    if ((z + i) % 2) assert(H.sign(g, i, 1));
  }
  if (z % 4) {
    const amount = [0, 999999981, 999999999, 1000000000][z % 4];
    s.stock.fill(amount);
    s.company.loot.fill(Math.min(amount, 999999999));
    s.tide.glass = Math.min(amount, 999999999);
  }
  g.setRoute(order[0]);
  s.tick = [0.7, 0, 0.0712, 0.91, 0.925][z % 5];
  const rows = order.slice(0, 3).map((i, k) => [i, 1 + ((z * 7 + k * 13) % 21)]);
  assert(I.sign(g, order[3], rows));
  return g;
}
test("all 24 schedules agree across five captain phases, unlike periods, caps and a single offline receipt", () => {
  let cases = 0;
  for (const order of orders())
    for (let phase = 0; phase < 5; phase++) {
      const g = training(order, cases++),
        s = g.s,
        begin = structuredClone(s);
      const plan = I.forecast(g, I.current(s));
      assert.deepEqual(s, begin);
      assert.equal(F.runCount(g.online), 0);
      const finish = copy(s);
      assert.equal(
        finish.advance(plan.duration * 1000, true),
        plan.legs.reduce((n, l) => n + l.remaining, 0),
      );
      assert.equal(F.route(finish.s), order[3]);
      tol(finish.s.tick, 0);
      assert(!I.current(finish.s));
      const live = copy(s);
      const end = Math.ceil((plan.duration + 3.426 * g.periodAt(order[3])) * 1000);
      const offline = g.advance(end, true);
      let online = 0;
      for (let t = 0; t < end; t += 1763) online += live.advance(Math.min(end, t + 1763));
      assert.equal(online, offline);
      tol(s.tick, live.s.tick);
      assert.deepEqual({ ...s, tick: 0, offline: null }, { ...live.s, tick: 0, offline: null });
      assert.deepEqual(receipt(s.offline), live.online);
      assert.deepEqual(
        s.offline.legs.map((row) => row.runs.findIndex(Boolean)),
        order,
      );
      assert.equal(s.offline.leaders, Math.floor((phase + offline) / 5));
      assert.equal(s.offline.legs.length, 4);
      for (const [k, leg] of plan.legs.entries()) {
        assert.equal(leg.route, order[k]);
        assert.deepEqual(s.offline.legs[k], leg.amount);
      }
      assert.equal(F.runCount(g.online), 0);
      assert.deepEqual(read(s), s);
      assert.equal(D.read(g).offline.start.route, order[3]);
      assert(!Object.hasOwn(D.read(g).offline.start.company, "itinerary"));
    }
  assert.equal(cases, 120);
});
test("actual civic days, the tide span, 3D support and a single sea ward agree with ordinary separate legs", () => {
  const g = new F.World(campaign()),
    s = g.s;
  s.stock.fill(500);
  s.company.loot.fill(120);
  s.tide.glass = 34;
  assert(C.found(g));
  assert(W.build(g, 0, 0));
  assert(W.build(g, 1, 0));
  assert(W.adjust(g, 4, 2));
  assert(W.commission(g, 0, 4, 2));
  assert(V.commission(g, 0, 0, true));
  assert(Q.train(g, "member", 3, 0));
  assert(Q.choose(g, "active", 3));
  assert(Q.choose(g, "formation", 1));
  g.setRoute(0);
  s.tick = 0.411;
  const other = copy(s);
  assert(
    I.sign(g, 2, [
      [0, 4],
      [3, 7],
      [1, 6],
    ]),
  );
  for (const x of [g, other]) {
    assert(x.enter(0));
    x.charge = 0;
  }
  const sheet = I.forecast(g, I.current(s));
  const begin = s.time;
  const count = g.advance(begin + Math.ceil((sheet.duration + 2.26 * g.periodAt(2)) * 1000), true);
  assert.equal(count, 19);
  for (const [i, n] of [
    [0, 4],
    [3, 7],
    [1, 6],
    [2, 2],
  ]) {
    other.setRoute(i);
    assert.equal(other.advance(other.s.time + duration(other, n)), n);
  }
  assert.equal(g.charge, V.reload(g));
  assert.equal(s.offline.wards, 1);
  assert.equal(g.support.wards, 1);
  assert.equal(g.h.ward, 12 * s.tide.tower);
  assert.deepEqual(g.summary, other.summary);
  assert.deepEqual(g.support, other.support);
  assert.deepEqual(g.support, receipt(s.offline));
  assert.deepEqual(s.civic, other.s.civic);
  assert.deepEqual(s.tideworks, other.s.tideworks);
  assert.deepEqual(s.stock, other.s.stock);
  assert.deepEqual(read(s), s);
  g.result = "victory";
  const paid = structuredClone(g.support);
  g.advance(s.time + 40000);
  assert.deepEqual(g.support, paid);
});
test("the deployed watch keeps its real roster while detours deliver through the night", () => {
  const g = Watch.opening(),
    s = g.s;
  assert(
    I.sign(g, 3, [
      [0, 1],
      [2, 2],
    ]),
  );
  const total = I.forecast(g, I.current(s)).duration;
  assert(Curfew.start(g, 0, 1));
  const guard = structuredClone(g.vigil.crew);
  assert(!I.sign(g, 1, [[3, 1]]));
  assert.equal(g.advance(s.time + Math.ceil(1000 * total)), 3);
  assert.equal(F.route(s), 3);
  assert.deepEqual(g.vigil.crew, guard);
  assert.deepEqual(g.support.runs, [1, 0, 2, 0]);
  assert.deepEqual(read(s), s);
});
test("manual formation, hunt and crew changes do not consume an unplayed fight or persist stale estimates", () => {
  const g = training([3, 2, 0, 1], 6),
    s = g.s;
  const old = I.current(s),
    before = structuredClone(old);
  const expectation = I.forecast(g, old).duration;
  assert(Q.choose(g, "formation", 1));
  assert.equal(s.tick, 0);
  assert.deepEqual(I.current(s), before);
  assert(Q.choose(g, "active", 3));
  assert(H.sign(g, 3, 0));
  assert.deepEqual(I.current(s), before);
  const next = I.forecast(g, I.current(s));
  assert.notEqual(next.duration, expectation);
  assert.equal(
    g.advance(Math.ceil(next.duration * 1000), true),
    next.legs.reduce((n, k) => n + k.remaining, 0),
  );
  assert.equal(F.route(s), 1);
  assert(!I.current(s));
  assert.deepEqual(
    s.offline.legs,
    next.legs.map((l) => l.amount),
  );
  const proposed = I.chart(2, [
      [3, 6],
      [0, 9],
      [1, 11],
    ]),
    frozen = structuredClone(s);
  assert(I.forecast(g, proposed));
  assert.deepEqual(s, frozen);
});
test("an eight-hour backup is previewed without credit and restored exactly once across all four routes", () => {
  const data = new Map(),
    store = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    };
  const name = "harbor",
    vault = Vault(F, name, false),
    file = Records.create(name, vault),
    s = F.initial(1130);
  const g = new F.World(s);
  assert(
    I.sign(g, 1, [
      [3, 7],
      [2, 49],
      [0, 18],
    ]),
  );
  file.read(store);
  file.prepare(s, s.time);
  assert.equal(g.advance(s.time + duration(g, 3)), 3);
  file.put(store, s);
  assert(file.pin(store, s, s.time, file.pinInfo(store)));
  const now = s.time + 19 * 3600000,
    entry = file.history(store, now)[0];
  const snapshot = structuredClone(s);
  const preview = file.choose(store, entry, now);
  assert.deepEqual(preview, snapshot);
  assert.deepEqual(s, snapshot);
  const raw = vault.pack(s);
  assert.deepEqual(vault.read(raw, now), s);
  const control = copy(s);
  const count = control.advance(s.time + 8 * 3600000, true);
  const { data: paid, idle } = file.replace(store, preview, s, now);
  assert.equal(idle, count);
  assert.equal(paid.offline.seconds, 28800);
  assert.equal(paid.offline.end, now);
  assert.equal(paid.offline.legs.length, 4);
  assert.deepEqual(
    { ...paid, time: 0, offline: receipt(paid.offline) },
    { ...control.s, time: 0, offline: receipt(control.s.offline) },
  );
  assert.equal(F.route(paid), 1);
  assert(!I.current(paid));
  assert.equal(paid.laps - s.laps, count);
  assert.deepEqual(vault.prior(store, now), snapshot);
  assert.deepEqual(vault.read(vault.pack(paid), now), paid);
  assert.deepEqual(file.history(store, now)[0].data, snapshot);
  const imported = new F.World(F.load(store.getItem(name), now));
  const credited = structuredClone(imported.s);
  assert.equal(imported.advance(now, true), 0);
  assert.deepEqual(imported.s, credited);
});
test("a multi-leg receipt cannot disguise an invalid single route or an invented total", () => {
  const g = training([0, 1, 2, 3], 0),
    s = g.s;
  const duration = I.forecast(g, I.current(s)).duration;
  assert(g.advance(Math.ceil((duration + 4 * g.periodAt(3)) * 1000), true) > 0);
  assert.deepEqual(read(s), s);
  for (const corrupt of [
    (o) => delete o.legs,
    (o) => (o.legs = []),
    (o) => (o.legs[0] = null),
    (o) => o.legs.push(o.legs[0]),
    (o) => (o.legs[0].end = 1),
    (o) => (o.legs[0].seconds = 2),
    (o) => (o.legs[0].legs = []),
    (o) => (o.legs[1] = o.legs[0]),
    (o) => o.legs[0].cargo[3]++,
    (o) => o.legs[1].runs[2]++,
    (o) => o.legs[1].marks[0]++,
    (o) => (o.legs[1].spoils[1] = -7),
    (o) => (o.legs[2].shards[3] = 1),
    (o) => (o.capped = !o.capped),
    (o) => o.trade[1]++,
    (o) => (o.wards = 2),
    (o) => (o.seconds = 28801),
    (o) => (o.end = NaN),
    (o) => o.revenue++,
    (o) => (o.legs[3].unclaimed = true),
    (o) => o.glass++,
    (o) => o.runs[0]++,
  ]) {
    const broken = structuredClone(s);
    corrupt(broken.offline);
    assert.throws(() => read(broken), /存档/);
  }
  const old = F.initial(0);
  delete old.company;
  delete old.offline;
  const migrated = read(old);
  assert.deepEqual(migrated.company, Q.initial());
  assert.equal(migrated.offline, null);
});

test("only an actual live handover sends the courier, with no fresh event from signing, loading, pausing or a forecast", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const step = (n, offline = false) => g.advance(s.time + Math.ceil((n - s.tick) * g.period * 1000), offline);
  assert(
    I.sign(g, 0, [
      [3, 2],
      [2, 1],
      [1, 3],
    ]),
  );
  assert.equal(I.trail(s), "210");
  I.forecast(g, I.current(s));
  assert.equal(I.handoff(s), undefined);
  assert.equal(step(1), 1);
  assert.equal(I.handoff(s), undefined);
  assert.equal(step(1), 1);
  assert.deepEqual(I.handoff(s), { from: 3, route: 2, home: false });
  assert.equal(I.trail(s), "10");
  assert.equal(I.handoff(F.load(JSON.stringify(s), s.time)), undefined);
  s.paused = true;
  assert.equal(step(12), 0);
  assert.equal(I.trail(s), "10");
  s.paused = false;
  assert.equal(step(1, true), 1);
  assert.equal(I.handoff(s), undefined);
  assert.equal(I.trail(s), "0");
  assert.equal(step(3), 3);
  assert.deepEqual(I.handoff(s), { from: 1, route: 0, home: true });
  assert(!I.trail(s));
  assert(g.setRoute(2));
  assert.equal(I.handoff(s), undefined);
  assert(
    I.sign(g, 0, [
      [3, 1],
      [1, 1],
    ]),
  );
  assert(g.advance(s.time + 120000) > 2);
  assert.equal(I.handoff(s), undefined);
});
