"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/auto-battle");
const S = require("../../js/frost/sorties");
const { run } = require("./homecoming");
const { carry } = require("../../js/frost/kits");
const five = { count: 5, quality: 0, slot: -1 };
function start(seed = 1, plan = five, saved = true) {
  const g = run(seed, undefined, (e) => {
    if (e === "end") assert(S.finish(g, saved));
  });
  assert(g.enter(0, 1, -1, true));
  assert(A.start(g));
  assert(S.configure(g, plan));
  return g;
}
function one(g) {
  for (let i = 0; i < 6000 && !g.result; i++) {
    A.step(g);
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  assert(g.result);
  assert(!A.current(g));
  const r = g.s.fights[0];
  assert.equal(r.result, +(g.result === "victory"));
  assert(r.orders);
  assert.equal(
    r.orders.ms.reduce((a, b) => a + b, 0),
    r.ms
  );
}
function advance(g) {
  const b = S.current(g);
  const t = g.trace;
  assert(S.depart(g, () => true));
  assert.notEqual(g.trace, t);
  assert(!S.depart(g, () => true));
  assert.equal(S.current(g), b);
  assert.equal(g.zone, 0);
  assert.equal(g.rank, 1);
  assert(g.kindling);
  assert(A.current(g));
}
test("five live arenas pay and record the same as five manually started identical fights", () => {
  const g = start(),
    m = run(1),
    b = S.current(g);
  for (let n = 0; n < 5; n++) {
    assert.equal(b.rows.length, n);
    if (n) {
      m.home();
      advance(g);
    }
    assert(m.enter(0, 1, -1, true));
    assert(A.start(m));
    one(g);
    one(m);
    assert.deepEqual(g.s, m.s);
    assert.equal(g.s.fights.length, n + 1);
    assert(!S.finish(g, true));
    assert.equal(b.phase, n === 4 ? "stop" : "wait");
  }
  const x = S.totals(b);
  assert.equal(x.wins, 5);
  assert.equal(x.kills, 50);
  assert.equal(x.gear, 24);
  assert.equal(x.legends, 3);
  assert.equal(
    x.core,
    g.s.fights.reduce((v, r) => v + r.core, 0)
  );
  assert.equal(
    x.gold,
    g.s.fights.reduce((v, r) => v + r.gold, 0)
  );
  assert.equal(b.reason, "quota");
  assert(!S.depart(g, () => true));
  assert(g.s.laps > 0);
  const s = F.load(JSON.stringify(g.s), g.s.time);
  assert.equal(s.fights.length, 5);
  assert.deepEqual(s.stock, g.s.stock);
  assert(!S.current(new F.World(s)));
});
test("a legendary helmet stops the same sequence precisely after its fourth boss", () => {
  const g = start(1, { count: 5, quality: 3, slot: 4 }),
    b = S.current(g);
  for (let i = 0; i < 4; i++) {
    if (i) advance(g);
    one(g);
    if (i < 3) {
      assert.equal(b.phase, "wait");
      assert(!b.match);
    }
  }
  assert.equal(b.reason, "goal");
  assert.equal(b.rows.length, 4);
  assert(g.s.bag.includes(b.match));
  assert.equal(b.match.slot, 4);
  assert.equal(b.match.tier, 3);
  assert.equal(S.totals(b).legends, 1);
  assert(!S.depart(g, () => true));
});
test("a target is a stop rule, never a request for a reroll or an old item", () => {
  const g = start(3, { count: 3, slot: -1, quality: 3 });
  one(g);
  const b = S.current(g);
  assert.equal(b.reason, "goal");
  assert.equal(b.match.slot, 0);
  const other = start(1, { count: 3, slot: 0, quality: 3 });
  other.s.bag.push(structuredClone(b.match));
  one(other);
  assert(!S.current(other).match);
  assert.equal(S.current(other).phase, "wait");
});
test("only rendered result time counts and a player's stop cannot be undone by a stale tick", () => {
  const g = start();
  assert(!S.tick(g, 1000));
  assert(!S.depart(g, () => true));
  one(g);
  const b = S.current(g);
  for (const t of [NaN, Infinity, -1, 0]) assert(!S.tick(g, t));
  assert.equal(b.left, 6);
  assert(!S.tick(g, 86400));
  assert.equal(b.left, 5.8);
  for (let i = 0; i < 57; i++) assert(!S.tick(g, 0.1));
  assert(S.tick(g, 0.1));
  assert(S.halt(g));
  assert(!S.halt(g));
  assert(!S.depart(g, () => true));
  assert.equal(b.reason, "manual");
  assert(!S.tick(g, 8));
  assert(g.result);
});
test("a failed result save or failed preflight save leaves the paid receipt in place", () => {
  for (const saved of [true, false]) {
    const g = start(1, five, saved);
    one(g);
    const a = structuredClone(g.s);
    const b = S.current(g);
    if (saved) assert.equal(b.phase, "wait");
    assert(!S.depart(g, () => false));
    assert.equal(b.reason, "save");
    assert(!S.depart(g, () => true));
    assert.equal(g.result, "victory");
    assert.deepEqual(g.s, a);
  }
});
test("the next room never depends on dismantling, spare locker slots or selling loot", () => {
  const g = start();
  one(g);
  const before = S.reserve(g);
  assert.equal(before.room, 10);
  const b = S.current(g);
  while (g.s.bag.length < carry - before.room + 1) g.s.bag.push(structuredClone(g.s.bag[0]));
  const prior = structuredClone(g.s);
  assert(!S.depart(g, () => true));
  assert.equal(b.reason, "room");
  assert.equal(g.result, "victory");
  assert.deepEqual(g.s, prior);
  assert.deepEqual(g.s.kits.chest, []);
  const other = start();
  for (let i = 0; i < 23; i++) other.s.bag.push(structuredClone(other.s.equip[0]));
  one(other);
  assert.equal(S.current(other).reason, "room");
  for (const [zone, room] of [10, 12, 14, 1, 1].entries())
    assert.equal(S.reserve({ zone, rank: 1, s: g.s }).room, room);
});
test("first loss, ordinary return, manual handover and a changed character all invalidate repeats", () => {
  const defeat = start();
  A.step(defeat);
  defeat.step(0.1);
  defeat.finish(false);
  assert.equal(S.current(defeat).reason, "defeat");
  assert(!S.depart(defeat, () => true));
  const g = start();
  one(g);
  g.home();
  assert(!S.current(g));
  assert(!S.depart(g, () => true));
  const hand = start();
  assert(A.stop(hand));
  S.close(hand);
  assert(!S.current(hand));
  assert(!S.depart(hand, () => true));
  const swapped = start();
  one(swapped);
  swapped.s = structuredClone(swapped.s);
  assert(!S.depart(swapped, () => true));
  assert(!S.current(swapped));
});
test("changing the battle plan mid-series preserves the count and options and never extends a shortened order", () => {
  const g = start();
  one(g);
  advance(g);
  const b = S.current(g);
  assert.equal(b.rows.length, 1);
  assert(A.revise(g, { ...A.defaults(), mode: 2 }));
  assert(S.configure(g, { ...five, count: 3 }));
  one(g);
  advance(g);
  assert.equal(A.current(g).options.mode, 2);
  assert(S.configure(g, S.defaults()));
  assert.equal(b.rows.length, 2);
  one(g);
  assert.equal(b.reason, "quota");
  assert.equal(b.rows.length, 3);
});
test("invalid preferences, non-automatic fights and a default single fight cannot create a queue", () => {
  const g = run();
  assert(!S.configure(g, five));
  assert(g.enter(0));
  assert(!S.configure(g, five));
  assert(A.start(g));
  for (const p of [
    null,
    {},
    { ...five, count: 0 },
    { ...five, count: 4 },
    { ...five, slot: 1.5 },
    { ...five, quality: 1 },
    { ...five, slot: 12 },
  ]) {
    assert(!S.configure(g, p));
    assert(!S.current(g));
  }
  assert(S.configure(g, S.defaults()));
  one(g);
  assert(!S.current(g));
  assert(!S.finish(g, true));
  assert(!S.tick(g, 9999));
  assert(!S.depart(g, () => true));
});

function crowded(p = { ...five, store: true }, space = 72) {
  const g = start(1, p);
  for (let i = 0; i < 23; i++) g.s.bag.push(structuredClone(g.s.equip[0]));
  for (let i = 0; i < 72 - space; i++) g.s.kits.chest.push(structuredClone(g.s.equip[0]));
  one(g);
  return g;
}
test("an opted-in trip moves only the exact minimum of its own unprotected drops, in pickup order", () => {
  const g = crowded(),
    s = g.s,
    b = S.current(g);
  const old = s.bag.slice(0, 23);
  assert.equal(b.phase, "wait");
  assert.equal(s.kits.chest.length, 0);
  assert.equal(b.upcoming.length, 3);
  const first = g.trophies.slice();
  assert.deepEqual(first.slice(0, 3), b.upcoming);
  const kept = s.stock.slice();
  advance(g);
  assert.deepEqual(kept, s.stock);
  assert.equal(b.stored, 3);
  for (let i = 0; i < 3; i++) assert.equal(s.kits.chest[i], first[i]);
  for (let i = 0; i < 23; i++) assert.equal(s.bag[i], old[i]);
  assert.equal(S.reserve(g).free, 10);
  one(g);
  advance(g);
  assert.equal(s.kits.chest[3], first[3]);
  assert.equal(s.bag.length, 26);
  for (let i = 0; i < 23; i++) assert.equal(s.bag[i], old[i]);
  const backup = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(backup.kits.chest, s.kits.chest);
  assert.deepEqual(backup.bag, s.bag);
});
test("storage is opt-in and rejects a full locker, cancelled run, save failure or a later lock", () => {
  for (const [p, n] of [
    [five, 72],
    [{ ...five, store: true }, 2],
  ]) {
    const g = crowded(p, n);
    assert.equal(S.current(g).reason, "room");
    assert(!S.depart(g, () => true));
    assert.equal(g.s.kits.chest.length, 72 - n);
  }
  for (const type of ["stop", "write", "lock", "kit", "stale"]) {
    const g = crowded(),
      b = S.current(g);
    const first = b.upcoming[0];
    if (type === "stop") assert(S.halt(g));
    if (type === "lock") first.locked = true;
    if (type === "kit") first.kit = 1;
    if (type === "stale") g.s.bag[g.s.bag.indexOf(first)] = structuredClone(first);
    const state = structuredClone(g.s);
    assert(!S.depart(g, () => type !== "write"));
    assert.equal(g.result, "victory");
    assert.deepEqual(g.s, state);
  }
  assert(!S.valid({ ...five, store: 1 }));
});
test("finding a selected piece or ending the series leaves all its new gear in place", () => {
  const g = crowded({ count: 5, slot: 0, quality: 2, store: true });
  assert.equal(S.current(g).reason, "goal");
  assert.equal(g.s.kits.chest.length, 0);
  assert(!S.depart(g, () => true));
  assert(g.s.bag.includes(S.current(g).match));
});

test("a shorter order cannot end in the past or retain a cancelled stop target and locker consent", () => {
  const g = start();
  const b = S.current(g);
  for (let i = 0; i < 3; i++) {
    one(g);
    advance(g);
  }
  assert.equal(b.rows.length, 3);
  assert(!S.configure(g, { ...five, count: 3 }));
  assert.equal(b.plan.count, 5);
  assert(S.configure(g, { count: 1, quality: 3, slot: 4, store: true }));
  assert.deepEqual(b.plan, S.defaults());
  one(g);
  assert(g.trophies.some((p) => p.slot === 4 && p.tier === 3));
  assert.equal(b.reason, "quota");
  assert.equal(b.match, null);
  assert.equal(b.stored, 0);
  assert.equal(b.upcoming.length, 0);
  assert.equal(b.rows.length, 4);
  assert(!S.depart(g, () => true));
});

test("gate preview spends nothing, matches entry stats and takes the very first tick at the requested tier", () => {
  const hero = require("./homecoming").voyage(3);
  hero.home();
  for (const zone of [0, 1, 2])
    for (const rank of [1, 2])
      for (const seek of [false, true]) {
        const g = run(11, structuredClone(hero.s)),
          manual = run(11, structuredClone(hero.s));
        g.s.kindling.follow = manual.s.kindling.follow = seek;
        const prior = structuredClone(g.s);
        const o = S.offer(g, zone, rank);
        assert(S.validOffer(g, o));
        assert.equal(o.kindling, seek);
        assert(!A.current(g));
        assert(!S.current(g));
        assert.deepEqual(g.s, prior);
        assert(manual.enter(zone, rank, -1, seek));
        assert(A.start(manual, { mode: 1 }));
        assert(S.launch(g, o, { mode: 1 }, five));
        assert(!S.launch(g, o, { mode: 1 }, five));
        assert.equal(g.h.hp, o.attributes.hp);
        assert.equal(g.h.pots, o.h.pots);
        assert.equal(g.time, 0);
        assert.equal(A.current(g).since, 0);
        assert.equal(S.current(g).plan.count, 5);
        assert.equal(g.zone, zone);
        assert.equal(g.rank, rank);
        assert.equal(!!g.kindling, seek);
        for (let n = 0; n < 40; n++)
          for (const team of [g, manual]) {
            A.step(team);
            team.step(0.025);
            team.advance(team.s.time + 25);
          }
        assert.deepEqual(g.s, manual.s);
        assert.deepEqual(g.summary, manual.summary);
        assert.deepEqual(g.h, manual.h);
        assert.deepEqual(
          g.enemies.map(({ x, z, hp }) => [x, z, hp]),
          manual.enemies.map(({ x, z, hp }) => [x, z, hp])
        );
      }
});
test("gate orders reject a stale bag, tier, ration or world and need a separate overflow acknowledgement", () => {
  for (const [zone, tier] of [
    [0, 2],
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 1],
    [6, 1],
    [-1, 1],
    [0, 0],
    [0, 0.5],
    ["0", 1],
  ])
    assert.equal(S.offer(run(), zone, tier), null);
  for (const change of [
    (g) => g.home(),
    (g) => (g.s = structuredClone(g.s)),
    (g) => (g.s.kindling.follow = !g.s.kindling.follow),
    (g) => (g.s.civic.packed = 0),
    (g) => (g.s.equip[1] = structuredClone(g.s.equip[1])),
    (g) => g.s.kits.chest.push(structuredClone(g.s.equip[1])),
    (g) => g.s.bag.push(structuredClone(g.s.equip[1])),
  ]) {
    const g = run(),
      o = S.offer(g, 0, 1);
    change(g);
    const prior = structuredClone(g.s);
    assert(!S.validOffer(g, o));
    assert(!S.launch(g, o, {}, five, true));
    assert(g.town);
    assert.deepEqual(g.s, prior);
  }
  const g = run(2, require("./fittings-fixture").locker());
  const o = S.offer(g, 0, 1);
  assert(S.validOffer(g, o));
  assert(!S.launch(g, o, {}, five));
  assert(!S.launch(g, o, {}, five, 1));
  assert(!S.launch(g, o, {}, { ...five, count: 4 }, true));
  assert(g.town);
  assert(S.launch(g, o, {}, S.defaults(), true));
  assert(A.current(g));
  assert(!S.current(g));
});

function suitcase(seed = 1) {
  const g = run(seed, require("./fittings-fixture").locker(1));
  g.s.kits.chest.length = 9;
  return g;
}
test("a porter's list prefers low tiers, untouched gear and then low power, never protected pieces", () => {
  const g = suitcase();
  // Certificates cover the full physical item rather than roll equality.
  for (const p of g.s.bag) {
    delete p.locked;
    delete p.soul;
  }
  const rows = g.s.bag;
  for (let i = 0; i < rows.length; i++) Object.assign(rows[i], { tier: 1, base: 3, plus: 0 });
  rows[0].kit = 1;
  rows[1].imprint.hallmark = 1;
  rows[2].soul = 1;
  rows[3].locked = true;
  rows[4].tier = 2;
  rows[5].plus = 1;
  rows[6].base = 5;
  rows[7].base = 2;
  rows[35].tier = 0;
  rows[35].base = 9;
  const before = structuredClone(g.s),
    o = S.offer(g, 0, 1);
  const m = S.packing(o);
  assert.deepEqual(m.indices, [35, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(g.s, before);
  rows.forEach((p, i) => {
    if (i < 28) p.locked = true;
  });
  assert.equal(S.packing(o), null);
  assert.equal(S.packing(S.offer(run(), 0, 1)), null);
  assert.equal(S.packing(S.offer(run(9, require("./fittings-fixture").locker(1)), 0, 1)), null);
});
test("preflight can never execute a different offer, partial list or a newly protected identical item", () => {
  for (const change of [
    (g, t) => t.indices.pop(),
    (g, t) => t.indices.reverse(),
    (g, t) => (g.s.bag[t.indices[0]].locked = true),
    (g, t) => (g.s.bag[t.indices[0]].kit = 4),
    (g, t) => (g.s.bag[t.indices[0]].imprint.hallmark = 2),
    (g, t) => (g.s.bag[t.indices[0]].soul = 1),
    (g, t) => g.s.bag[t.indices[0]].bonus++,
    (g, t) => (g.s.bag[t.indices[0]] = structuredClone(g.s.bag[t.indices[0]])),
    (g, t) => g.s.kits.chest.unshift(g.s.kits.chest.pop()),
    (g, t) => (g.s.civic.packed = 0),
    (g) => (g.enter = () => false),
  ]) {
    const g = suitcase(),
      o = S.offer(g, 0, 1),
      t = S.packing(o);
    assert(!S.launchPacked(g, o, {}, five, null));
    assert(!S.launchPacked(g, S.offer(g, 0, 1), {}, five, t));
    assert(!S.launchPacked(g, o, {}, { ...five, count: -5 }, t));
    change(g, t);
    const before = structuredClone(g.s),
      ids = [...g.s.bag, ...g.s.kits.chest];
    assert(!S.launchPacked(g, o, {}, five, t));
    assert(g.town);
    assert.deepEqual(g.s, before);
    assert([...g.s.bag, ...g.s.kits.chest].every((p, i) => p === ids[i]));
    assert(!A.current(g));
  }
});
test("packing is the same physical transaction as a regular transfer, one-time consent never applies to later runs", () => {
  const K = require("../../js/frost/kits");
  const g = suitcase(91),
    o = S.offer(g, 0, 1),
    ticket = S.packing(o);
  const normal = run(91, structuredClone(g.s));
  const bag = g.s.bag.slice(),
    chest = g.s.kits.chest.slice();
  assert(K.transfer(normal, false, ticket.indices));
  assert(normal.enter(0, 1, -1, o.kindling));
  assert(A.start(normal));
  assert(S.launchPacked(g, o, {}, five, ticket));
  assert(!S.launchPacked(g, o, {}, five, ticket));
  assert.equal(S.reserve(g).free, 10);
  assert(!S.current(g).plan.store);
  assert.deepEqual(g.s, normal.s);
  const moved = ticket.indices.map((i) => bag[i]);
  assert(g.s.kits.chest.every((p, i) => p === [...chest, ...moved][i]));
  const kept = bag.filter((p) => !moved.includes(p));
  assert(g.s.bag.every((p, i) => p === kept[i]));
  for (const team of [g, normal]) one(team);
  assert(S.finish(g, true));
  assert.equal(S.current(g).reason, "room");
  assert.deepEqual(g.s, normal.s);
  assert.deepEqual(g.summary, normal.summary);
  assert.equal(g.recycled, 0);
  const restored = F.load(JSON.stringify(g.s), g.s.time);
  assert.deepEqual(restored.bag, g.s.bag);
  assert.deepEqual(restored.kits, g.s.kits);
});

function desk() {
  const source = require("node:fs").readFileSync(require.resolve("../../js/frost/sorties-ui"), "utf8");
  const ui = require("node:vm").runInNewContext(source + "\nFrostSortiesUI", {
    FrostSorties: S,
    FrostAutoBattle: A,
    Frost: F,
  });
  const clock = { textContent: "" },
    label = { textContent: "" },
    bar = { style: {} };
  const scope = {
    querySelector(selector) {
      if (selector === "[data-sr-label]") return label;
      if (selector === "[data-sr-time]") return clock;
      if (selector === ".sr-track i") return bar;
      if (selector === '#srReceipt[data-reason="wait"]') return scope;
      throw Error("unknown selector " + selector);
    },
  };
  return { ui, scope, clock, label };
}
test("an unfocused result holds the remaining seconds, including blur before the receipt mounts", () => {
  const { ui, scope, clock, label } = desk();
  const g = start();
  one(g);
  const b = S.current(g);
  assert.equal(b.phase, "wait");
  assert(!ui.continues(g));
  ui.focus(g, { querySelector: () => null }, false);
  assert(ui.paused(g));
  assert.match(ui.receipt(g), /已暂停/);
  for (let i = 0; i < 900; i++) assert(!ui.frame(g, scope, 0.1));
  assert.equal(b.left, S.delay);
  ui.focus(g, scope, true);
  assert(!ui.paused(g));
  assert.equal(label.textContent, "下一场");
  for (let i = 0; i < 17; i++) assert(!ui.frame(g, scope, 0.1));
  const left = b.left;
  assert.equal(clock.textContent, "5");
  ui.focus(g, scope, false);
  assert.equal(label.textContent, "已暂停");
  assert(!ui.frame(g, scope, 0.2));
  assert.equal(b.left, left);
  ui.focus(g, scope, true);
  for (let i = 0; i < 42; i++) assert(!ui.frame(g, scope, 0.1));
  assert(ui.frame(g, scope, 0.1));
  advance(g);
  assert.equal(g.s.fights.length, 1);
});
test("only the opted-in visible order may run past blur. Takeover and a new pilot forget it", () => {
  const { ui, scope } = desk();
  const g = start();
  const state = {};
  ui.open(g, state);
  assert.equal(state.across, false);
  state.across = true;
  assert(!ui.continues(g));
  ui.apply(g, state);
  assert(ui.continues(g));
  one(g);
  assert(ui.continues(g));
  ui.focus(g, scope, false);
  assert(!ui.paused(g));
  assert(!ui.frame(g, scope, 0.125));
  assert.equal(S.current(g).left, S.delay - 0.125);
  advance(g);
  assert(ui.continues(g));
  ui.open(g, state);
  assert.equal(state.across, true);
  assert(A.stop(g));
  S.close(g);
  assert(!ui.continues(g));
  assert(A.start(g));
  ui.open(g, state);
  assert.equal(state.across, false);
  ui.apply(g, { across: true });
  assert(ui.continues(g));
  ui.apply(g, { across: false });
  assert(!ui.continues(g));
  ui.apply(g, { across: true });
  assert(A.stop(g));
  assert(A.start(g));
  assert(!ui.continues(g));
  assert(!JSON.stringify(g.s).includes("across"));
});
