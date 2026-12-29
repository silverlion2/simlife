"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { F, M, J, hunt, world, roundTrip } = require("./hunt-fixture");
const T = require("../../js/frost/tour");
const { open, journey, arrive } = require("./tour-fixture");
const R = require("../../js/frost/rival");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const permutations = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
test("no new save activity, region progress or ticket until a valid expedition actually wins a stop", () => {
  const { g, s } = world();
  const serial = structuredClone(s.tour);
  for (let zone = 0; zone < 3; zone++) {
    assert(!T.allowed(g, s.tour, 1, zone, 0, []));
    hunt(g, { zone });
  }
  assert.deepEqual(s.tour, serial);
  assert(T.rankOpen(g, 1));
  assert(!T.rankOpen(g, 2));
  for (const value of [null, false, true, NaN, 1.1, -1, 4, "0", undefined]) {
    assert(!T.launch(g, s.tour, value, 0, 0, []));
    assert(!T.launch(g, s.tour, 1, value, 0, []));
    assert(!T.launch(g, s.tour, 1, 0, value, []));
    assert(!T.launch(g, s.tour, 1, 0, 0, value));
    assert(!T.launch(g, s.tour, 1, 0, 0, [value]));
  }
  assert(!T.launch(g, { ...s.tour }, 1, 1, 1, []));
  assert(!T.launch(g, s.tour, 1, 3, 1, T.choices(s).slice(0, 2)));
  assert(!T.launch(g, s.tour, 1, 1, 1, T.choices(s).slice(0, 1)));
  assert(T.launch(g, s.tour, 1, 1, 0, []));
  g.finish(true);
  assert(!g.result);
  assert(!T.finish(g));
  g.home();
  assert.deepEqual(s.tour, serial);
  roundTrip(s);
});
test("all 36 route and standard permutations, ten seals, and a three-station skill pool", () => {
  let seed = 0;
  for (const order of permutations)
    for (const flags of permutations) {
      const { g, s } = open(1717 + seed++);
      if (seed % 2) s.flagstaff.level = 3;
      const last = journey(g, 1, 10, order, flags);
      assert.equal(T.total(last), 10);
      assert.deepEqual(
        last.legs.slice(0, 3).map((l) => l[0]),
        order
      );
      assert.deepEqual(
        last.legs.slice(0, 3).map((l) => l[1]),
        flags
      );
      const pool = new Set(last.legs.slice(0, 3).flatMap((l) => l.slice(5)));
      assert(last.legs[3].slice(5).every((a) => pool.has(a)));
      assert.equal(T.elapsed(last), s.tour.fast[0]);
      assert.equal(T.available(s.tour, 1), 1);
      assert.equal(T.tickets(s.tour), 1);
      assert.deepEqual(s.tour.wins, [1, 0, 0]);
    }
});
test("a restart, ordinary victory, real death, successful replay and retired route cannot displace a checkpoint", () => {
  let { g, s } = open();
  assert(T.launch(g, s.tour, 1, 2, 1, []));
  arrive(g, 3);
  s = F.load(JSON.stringify(s), s.time);
  g = new F.World(s);
  const checkpoint = s.tour,
    first = s.fights[0];
  hunt(g, { zone: 0 });
  assert.equal(s.tour, checkpoint);
  for (const [z, q] of [
    [2, 1],
    [1, 1],
    [2, 0],
    [3, 1],
  ])
    assert(!T.launch(g, checkpoint, 1, z, q, []));
  assert(T.launch(g, checkpoint, 1, 0, 0, []));
  g.finish(false);
  assert.equal(s.tour, checkpoint);
  const loss = s.fights[0];
  assert(!T.retire(g, checkpoint));
  assert(R.retry(g));
  assert.equal(g.zone, 0);
  assert.equal(g.moot.tour.leg, 1);
  assert(!g.moot.tour.echo);
  arrive(g, 1);
  const prior = s.tour;
  assert.equal(prior.run.legs.length, 2);
  assert(!T.allowed(g, prior, 1, 3, 2, T.choices(s).slice(0, 2)));
  for (const race of [first, loss]) {
    assert(R.start(g, race));
    assert(g.moot.tour.echo);
    arrive(g, 3);
    assert.equal(s.tour, prior);
    assert.equal(T.tickets(prior), 0);
    assert(R.retry({ result: null }) === false);
    roundTrip(s);
  }
  assert(T.retire(g, prior));
  assert(!T.retire(g, prior));
  assert.equal(s.tour.run, null);
  assert.equal(T.tickets(s.tour), 0);
  roundTrip(s);
});
test("tiers lock in order, only drafted arts reach the cape, and even a three-slot comparison cannot mint another voucher", () => {
  const { s, g } = open();
  s.flagstaff.level = 3;
  for (const rank of [1, 2, 3]) {
    if (rank < 3) assert(!T.rankOpen(g, rank + 1));
    assert(T.rankOpen(g, rank));
    journey(g, rank, rank === 1 ? 5 : 6);
  }
  assert.deepEqual(s.tour.wins, [1, 1, 1]);
  assert.deepEqual(s.tour.best, [5, 6, 6]);
  s.stitch = { v: 1, on: true, edge: 3, dots: require("../../js/frost/stitch").samples[0] };
  roundTrip(s);
  assert.deepEqual(s.tour.gold, [0, 1, 1]);
  assert.equal(T.tickets(s.tour), 3);
  for (let z = 0; z < 3; z++) {
    assert(T.launch(g, s.tour, 1, z, z, []));
    arrive(g, 0);
  }
  const book = s.tour,
    ids = T.choices(s),
    unknown = M.arts.find((a) => !ids.includes(a.id));
  assert(unknown);
  const two = ids.slice(0, 2);
  assert(!T.launch(g, book, 1, 3, 1, []));
  assert(!T.launch(g, book, 1, 3, 1, [...two, two[0]]));
  assert(!T.launch(g, book, 1, 3, 1, [...two, unknown.id]));
  assert(!T.launch(g, book, 2, 3, 1, two));
  assert(T.launch(g, book, 1, 3, 1, ids.slice(0, 3)));
  g.finish(false);
  assert.equal(s.tour, book);
  assert(R.retry(g));
  const cape = arrive(g, 1);
  const after = s.tour;
  assert.equal(T.tickets(after), 4);
  assert(R.start(g, cape));
  assert(g.moot.tour.echo);
  arrive(g, 1);
  assert.equal(s.tour, after);
  assert.equal(T.tickets(s.tour), 4);
  roundTrip(s);
});
test("three sets and twelve slots cost one exact voucher, permanent across reloads and never spent on full storage", () => {
  const { s, g } = open();
  journey(g, 1, 5);
  journey(g, 1, 6);
  const { tour: b } = s;
  assert.equal(T.tickets(b), 2);
  for (const i of [0, 1])
    for (let family = 0; family < 3; family++)
      for (let slot = 0; slot < 12; slot++) {
        const item = T.pattern(b, i, family, slot);
        assert.deepEqual(item, T.pattern(structuredClone(b), i, family, slot));
        assert.equal(item.slot, slot);
        assert.equal(item.imprint.family, family + 1);
        assert.equal(item.tier, i + 2);
        assert(!item.plus && A.validItem(item));
      }
  for (const n of [-1, 2.5, false, "0", null, NaN, Infinity, 14]) {
    assert(!T.claim(g, b, n, 0, 1));
    assert(!T.claim(g, b, 0, n, 1));
    assert(!T.claim(g, b, 0, 1, n));
  }
  const bag = s.bag,
    chest = s.kits.chest;
  s.bag = Array(K.carry).fill(bag[0]);
  s.kits.chest = Array(K.capacity).fill(bag[0]);
  assert(!T.claim(g, b, 1, 2, 1));
  assert(!T.claim(g, b, 1, 2, 1, true));
  assert.equal(T.tickets(s.tour), 2);
  s.bag = bag;
  s.kits.chest = chest;
  const wanted = T.pattern(b, 1, 1, 5);
  const loaded = F.load(JSON.stringify(s), s.time),
    port = new F.World(loaded),
    stock = loaded.tour;
  assert(!T.claim(port, b, 1, 1, 5, true));
  assert(!T.claim(port, stock, 1, 1, 5, "chest"));
  assert(T.claim(port, stock, 1, 1, 5, true));
  assert.deepEqual(loaded.kits.chest.at(-1), wanted);
  assert(!T.claim(port, stock, 0, 0, 0, true));
  assert(!T.claim(port, loaded.tour, 1, 1, 5, true));
  assert(T.claim(port, loaded.tour, 0, 0, 0, true));
  assert.equal(T.tickets(loaded.tour), 0);
  roundTrip(loaded);
});
test("route receipts and impossible embroidery, quota, region and replay records are rejected", () => {
  const { g, s } = open();
  journey(g, 1, 3);
  assert(T.launch(g, s.tour, 1, 1, 2, []));
  arrive(g, 1);
  for (const mutate of [
    (b) => (b.best[0] = 10),
    (b) => (b.fast[0] = 0),
    (b) => (b.run.rank = 2),
    (b) => (b.run.legs[0][3] = 4),
    (b) => (b.run.legs[0][4] = 0),
    (b) => (b.last.legs[1][1] = b.last.legs[0][1]),
    (b) => (b.last.legs[3][5] = 12),
    (b) => (b.last.legs[2][0] = 3),
    (b) => (b.claimed[1] = 1),
    (b) => (b.claimed[0] = 2),
    (b) => (b.wins[2] = 1),
    (b) => (b.seed = -1),
    (b) => (b.gold[0] = 1),
    (b) => (b.version = 3),
    (b) => b.last.legs[1].push(1),
    (b) => b.run.legs.push(b.run.legs[0]),
    (b) => (b.run.legs[0] = null),
  ]) {
    const bad = structuredClone(s);
    mutate(bad.tour);
    assert.equal(T.valid(bad), false, String(mutate));
    assert.throws(() => F.load(JSON.stringify(bad), s.time));
  }
  for (const bad of [[3, 0, 0], [0, 4, 1], [0, 0, 2], [], [1], [-1, 2, 0], null, {}]) {
    const b = structuredClone(s.fights[0]);
    b.tour = bad;
    assert(!J.valid([b]));
  }
  const legacy = F.initial(0);
  delete legacy.stitch;
  delete legacy.tour;
  const old = F.load(JSON.stringify(legacy), legacy.time);
  assert.deepEqual(old.tour, T.initial());
  assert(!old.stitch.on);
  roundTrip(old);
});

for (const voyage of [false, true])
  test(
    (voyage ? "tour" : "standalone") +
      " cape loot never consumes a court order or drops a pending hallmark",
    () => {
      const H = require("../../js/frost/hallmark");
      const { clear } = require("./hunt-fixture");
      const { s, g } = open();
      g.advance(60000, true);
      if (voyage)
        for (const z of [0, 1]) {
          assert(T.launch(g, s.tour, 1, z, z, []));
          arrive(g);
        }
      assert(H.sign(g, { zone: 2, slot: 3, mod: H.options(3)[0].id }));
      if (voyage) {
        assert(T.launch(g, s.tour, 1, 2, 2, []));
        arrive(g);
      } else hunt(g, { zone: 2 });
      assert.equal(s.arsenal.hunt.wins, 1);
      const order = structuredClone(s.arsenal.hunt),
        wins = s.wins.slice();
      const gear = [];
      for (const signed of [true, false]) {
        const copy = F.load(JSON.stringify(s), s.time);
        if (!signed) delete copy.arsenal.hunt;
        const events = [];
        const world = new F.World(
          copy,
          (name) => events.push(name),
          () => 0.321
        );
        const choices = T.choices(copy).slice(0, 2);
        if (voyage) assert(T.launch(world, copy.tour, 1, 3, 0, choices));
        else assert(world.enterGale(1, 0, choices));
        assert(!H.standard(world));
        const bag = copy.bag.length;
        assert(bag < K.carry);
        clear(world);
        assert.equal(world.result, "victory");
        assert.equal(events.filter((k) => k === "drop").length, 1);
        assert.equal(events.filter((k) => k === "loot").length, 1);
        assert.equal(copy.bag.length, bag + 1);
        assert.equal(world.summary.gear, 1);
        assert.deepEqual(copy.wins, wins);
        assert.equal(T.tickets(copy.tour), Number(voyage));
        if (signed) assert.deepEqual(copy.arsenal.hunt, order);
        gear.push(copy.bag.at(-1));
        roundTrip(copy);
        if (signed) {
          world.home();
          hunt(world, { zone: 2 });
          assert(!copy.arsenal.hunt);
          assert(copy.bag.some((p) => p.imprint?.hallmark === 3));
          roundTrip(copy);
        }
      }
      assert.deepEqual(gear[0], gear[1]);
    }
  );
