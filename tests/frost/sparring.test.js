"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const { piece, locker } = require("./fittings-fixture");
const S = require("../../js/frost/sparring"),
  A = require("../../js/frost/arsenal"),
  K = require("../../js/frost/kits"),
  D = require("../../js/frost/fencing"),
  T = require("../../js/frost/storm");
const runs = (s, gear, mode = 0, target = 0) =>
  Array.from({ length: S.bouts }, (_, i) => S.run(s, gear, mode, target, i).result);
test("a full ledger at 40 Hz equals actual training contacts, including a hit on tick 160", () => {
  const { g, s, events, calls } = world();
  const hero = g.h,
    first = structuredClone(s),
    rng = calls(),
    count = events.length;
  const impacts = [];
  const bow = S.blade(s.equip, 3);
  const trial = S.run(s, bow, 1, 0, 0, (type, p) => {
    if (type === "hit") impacts.push(p.n);
  });
  assert.equal(trial.tape.length, 161);
  assert.equal(trial.tape[0].total, 0);
  assert.equal(trial.result.tick, 160);
  assert.equal(trial.g.practice.mode, 0);
  assert.equal(trial.g.art.strikes, 1);
  assert.equal(trial.marks.at(-1).tick, 160);
  assert.deepEqual(
    trial.marks.map((m) => m.out),
    impacts
  );
  assert.equal(D.score(trial.g).total, trial.result.total);
  assert.equal(trial.g.tally.hits, trial.result.hits);
  assert.equal(trial.g.tally.peak, trial.result.peak);
  assert.equal(S.step(trial), false);
  assert.equal(trial.g.time.toFixed(3), "4.000");
  assert.equal(events.length, count);
  assert.equal(calls(), rng);
  assert.equal(g.h, hero);
  assert.deepEqual(s, first);
  assert.deepEqual(S.run(s, bow, 1).tape, trial.tape);
});
test("all seven grips use the normal arc, spell chain, spring, projectile and chase rules", () => {
  const s = F.initial(0),
    timing = new Set(),
    shapes = new Set();
  s.quarry.active = 0;
  s.kits.livery = { active: 0, pages: [{ parts: [] }] };
  for (const i of A.names[0].keys()) {
    const gear = S.blade(s.equip, i);
    assert.equal(A.profile(gear[0]).skin, i);
    for (let mode = 0; mode < 3; mode++) {
      const b = S.run(s, gear, mode);
      const { g, result: r } = b;
      assert.equal(g.s.kits.livery.active, -1);
      assert.equal(g.pet, null);
      assert.equal(g.tally.beastDamage, 0);
      assert.equal(g.s.quarry.active, -1);
      assert.equal(D.weapon(g.s), i);
      assert.notEqual(g.s.equip[0], gear[0]);
      assert(b.first.tick > 5);
      assert(r.total > 0 && r.hits >= 2 && r.peak > 0);
      assert.equal(
        b.marks.reduce((n, m) => n + m.out, 0),
        r.total
      );
      assert.equal(
        b.marks.reduce((n, m) => n + m.crits, 0),
        r.crits
      );
      assert.equal(g.art.strikes, Number(mode === 1));
      if (mode === 0) {
        timing.add(b.first.tick);
        shapes.add(r.hits);
        if (i === 4) assert.equal(r.total, r.dealt[3]);
      }
      if (mode === 2) {
        assert(r.shocks && r.arcs);
        assert(r.dealt.slice(1).every((n) => n > 0));
        assert(b.tape.some((p) => p.mp < 60));
      }
      const pushed = S.run(s, gear, mode, 1);
      assert.equal(pushed.g.practice.dummy, 1);
      assert(pushed.result.total > 0);
      const heavy = S.run(s, gear, mode, 2);
      assert.equal(heavy.g.enemies[0].elite, 1);
    }
  }
  assert(timing.size >= 4 && shapes.size >= 3);
  assert.equal(s.kits.livery.active, 0);
  assert.equal(s.quarry.active, 0);
});
test("enemy attacks follow the player's access, timing and real standing defenses", () => {
  const s = F.initial(0);
  assert.equal(S.targets(s, 3).length, 1);
  assert.equal(S.start(s, s.equip, 3, 1), null);
  assert.equal(S.start(s, s.equip, 3, 2), null);
  s.wins.fill(1);
  assert.equal(S.targets(s, 3).length, 3);
  for (let target = 0; target < 3; target++) {
    const b = S.run(s, s.equip, 3, target),
      r = b.result;
    assert.equal(b.g.enemies[0].creature, target + 1);
    assert.equal(r.total, 0);
    assert(r.taken > 0);
    assert.equal(r.taken, r.max - r.hp);
    assert.equal(
      r.wounds.reduce((s, n) => s + n, 0),
      r.taken
    );
    assert.equal(
      b.marks.reduce((n, m) => n + m.wound, 0),
      r.taken
    );
    assert.equal(r.taken, b.g.tally.taken);
    assert.equal(b.first.tick, b.tape.find((f) => f.taken).tick);
  }
});
test("different rolls can vary but reruns and paired ties are reproducible", () => {
  const s = locker(1),
    o = s.equip,
    b = s.equip.map((_, i) => piece(i, 1, i + 8));
  const unchanged = structuredClone([s, b]);
  const left = runs(s, o),
    right = runs(s, b);
  assert(new Set(left.map((r) => r.total)).size > 1);
  assert.deepEqual(runs(s, b), right);
  const tie = S.paired(left, left, 0);
  assert.equal(tie.ties, S.bouts);
  assert.equal(tie.benefit, 0);
  assert.equal(tie.percent, 0);
  const change = S.paired(left, right, 0);
  assert(change.b.mean > change.a.mean && change.benefit > 0);
  assert.equal(change.wins + change.ties + change.losses, S.bouts);
  assert.deepEqual([s, b], unchanged);
  assert.equal(S.paired([], [], 0), null);
  assert.equal(S.paired(left, [], 0), null);
  assert.equal(S.paired([{ total: 0 }], [{ total: 1 }], 0).percent, null);
  const defense = S.paired([{ taken: 15 }, { taken: 10 }], [{ taken: 10 }, { taken: 10 }], 3);
  assert.equal(defense.percent, -20);
  assert.equal(defense.wins, 1);
  assert.equal(defense.ties, 1);
  assert.equal(defense.benefit, 2.5);
});
test("bookmark trial uses the same passives as applying the full plan without a payment or transfer", () => {
  const { g, s } = world();
  s.level = 10;
  s.points = 28;
  s.stock.fill(1000);
  s.bag.push(piece(0, 2, 11));
  assert(A.refit(g, 0, 4, 6));
  assert(K.save(g, 0, "试锋"));
  assert(g.equip(0));
  const pr = K.preview(g, 0),
    picture = structuredClone(s);
  const detached = K.fitting(s, pr);
  const b = S.run(detached, detached.equip, 2);
  assert.deepEqual(s, picture);
  assert.deepEqual(detached.stock, s.stock);
  assert(K.apply(g, 0));
  assert.deepEqual(S.run(s, s.equip, 2).tape, b.tape);
  assert.equal(D.weapon(b.g.s), 4);
  assert.notEqual(b.g.s.equip[0], s.equip[0]);
});
test("all original and tempered guardian choices stay unclaimed and enter their actual slot", () => {
  const s = F.initial(0);
  for (let i = 0; i < 3; i++) {
    s.storm.offers[i] = { rank: 3, tier: 3, charged: true, echo: true, seed: 1024 + i };
    const hold = structuredClone(s);
    for (const slot of T.slots[i])
      for (let variant = 0; variant <= 1; variant++) {
        const item = T.preview(s, i, slot, variant),
          gear = s.equip.slice();
        gear[slot] = item;
        const b = S.run(s, gear, 0);
        assert(b.result.total > 0);
        assert.deepEqual(b.g.s.equip[slot], item);
        assert.deepEqual(s, hold);
      }
  }
});
test("reject malformed controls and incomplete proposals before creating either side", () => {
  const s = F.initial(0);
  for (const x of [-1, 9, NaN, null, 0.5, "1"]) {
    assert.equal(S.start(s, s.equip, x), null);
    assert.equal(S.start(s, s.equip, 0, x), null);
    assert.equal(S.start(s, s.equip, 0, 0, x), null);
    assert.equal(S.blade(s.equip, x), null);
  }
  for (const a of [[], undefined, [...s.equip].reverse(), Array(s.equip.length), s.equip.slice(2)])
    assert.equal(S.start(s, a), null);
});

test("a batch evaluates seven real grips in four modes, with resumable independent targets", () => {
  const { g, s, calls } = world();
  s.wins.fill(1);
  const menu = S.options(g),
    ledger = S.ledger();
  assert.equal(menu.arms.items.length, 7);
  const before = structuredClone(s),
    count = calls();
  const runAll = (job) => {
    const start = job.done;
    let n = 0;
    while (job.next()) n++;
    assert.equal(n, job.total - start);
    assert.equal(job.done, job.total);
    return n;
  };
  const rows = menu.arms.items;
  const first = ledger.batch(rows, 0, 0, 1);
  for (let i = 0; i < 13; i++) assert.equal(first.next().mode, 1);
  assert.equal(first.done, 13);
  const second = ledger.batch(rows, 0, 0, 1);
  assert.equal(second.done, 13);
  assert.equal(runAll(second), 252 - 13);
  assert.equal(first.done, 252);
  assert.equal(first.next(), null);
  assert.equal(runAll(ledger.batch(rows, 0, 0, 1)), 0);
  for (const mode of [0, 1, 2, 3]) {
    const order = second.sorted(mode);
    for (const [i, entry] of order.entries()) {
      const cell = entry.cells[mode];
      if (i)
        assert((order[i - 1].cells[mode].summary.mean - cell.summary.mean) * (mode === 3 ? -1 : 1) >= 0);
      assert.deepEqual(cell.results[0], S.run(s, entry.item.s.equip, mode).result);
    }
  }
  const alt = ledger.batch(rows, 0, 2, 3);
  assert.equal(runAll(alt), 7 * S.bouts);
  assert.equal(runAll(ledger.batch(rows, 2, 2, 0)), 3 * 7 * S.bouts);
  assert.deepEqual(s, before);
  assert.equal(calls(), count);
});
test("a storage run compares one slot, keeps a sealed choice out of storage and snapshots gear once", () => {
  const s = locker(1),
    g = new F.World(s);
  const gear = s.equip.slice();
  gear[4] = s.bag.find((b) => b.slot === 4);
  const menu = S.options(g, { single: true, equip: gear, slot: 4, label: "预览" });
  assert.equal(menu.first.items.length, 9);
  assert.deepEqual(menu.right.s.equip, gear);
  assert(menu.first.items.includes(menu.right));
  const source = structuredClone(gear);
  gear[4].base++;
  assert.deepEqual(menu.right.s.equip, source);
  assert(menu.first.items.every((item) => item.slot === 4 && item.s.equip[0] === menu.base.s.equip[0]));
  s.storm.offers[2] = { rank: 3, tier: 3, charged: true, echo: true, seed: 9211 };
  const q = { storm: { id: 2, index: 3, variant: 1 } };
  const prizes = S.options(g, q);
  assert.equal(prizes.first.items.length, 8);
  assert.equal(prizes.right, prizes.first.items[7]);
  assert(prizes.right.label.includes("回火"));
  assert.equal(prizes.right.s.equip[prizes.right.slot].tier, 3);
  assert(prizes.first.items.every((entry) => entry.s.storm.offers[2]));
  assert(prizes.arms.items.every((entry) => entry.s.equip[4] === prizes.right.s.equip[4]));
  assert.equal(s.storm.offers[2].seed, 9211);
  s.storm.offers[2] = null;
  assert.equal(S.options(g, q), null);
});
test("a saved plan can be staged even before paying to reallocate talents", () => {
  const { s, g } = world();
  s.level = 9;
  s.stock.fill(2000);
  s.points = 24;
  assert(A.refit(g, 0, 6, 3));
  assert(K.save(g, 0, "双刃演练"));
  assert(A.refit(g, 0, 2, 6));
  s.stock.fill(0);
  const before = structuredClone(s);
  const menu = S.options(g, { plan: K.preview(g, 0) });
  assert.equal(menu.right.label, "双刃演练");
  assert.equal(menu.first.title, "完整配装");
  assert.deepEqual(menu.first.items, [menu.right]);
  const clothing = S.options(g, { plan: K.preview(g, 0, false) });
  assert.equal(clothing.right.label, "试搭 · 双刃演练");
  assert.equal(clothing.first.items[0].label, "双刃演练");
  assert.notEqual(clothing.first.items[0], clothing.right);
  assert.equal(D.weapon(menu.right.s), 6);
  assert.equal(D.weapon(menu.base.s), 2);
  assert.deepEqual(s, before);
});
