"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, clear, hunt, cape, roundTrip, F, M, G, B, P, J } = require("./hunt-fixture");
const Wake = require("../../js/frost/wake-log");
const Staff = require("../../js/frost/flagstaff");
const A = require("../../js/frost/arsenal");

test("pre-hunt saves get four independent empty ledgers and retain their existing square", () => {
  const { s, g } = world();
  g.forge(0);
  g.claim();
  assert(g.enter(0));
  g.finish(false);
  g.home();
  const old = structuredClone(s);
  for (const key of ["moot", "flagstaff", "pennants", "gale"]) delete old[key];
  const first = F.load(JSON.stringify(old), s.time);
  assert.deepEqual(first, { ...s, flagstaff: Staff.initial(true) });
  const second = F.load(JSON.stringify(old), s.time);
  assert.notEqual(first.moot.wins, second.moot.wins);
  assert.notEqual(first.gale.wins, first.gale.best);
  assert.deepEqual(new F.World(first).attributes, g.attributes);
  assert.equal(first.fights[0].mode, 0);
  assert(!("hunt" in first.fights[0]));
  roundTrip(first);
});
test("rank, region, keep and trial locks fail before spending a draw or resetting the town", () => {
  const { g, s, calls } = world();
  const start = structuredClone(s),
    before = calls();
  for (const q of [
    [-1],
    [1],
    [2],
    [3],
    [0, 2],
    [0, 1.5],
    [0, Infinity],
    [0, 1, -1],
    [0, 1, 3],
    [0, 1, 0, true],
    [0, 1, 0, "0"],
    [0, 1, 0, false, 0],
  ])
    assert.equal(g.enterMoot(...q), false);
  for (const q of [
    [-1, false, 1],
    [-1, true, -1],
    [1, false, -1],
  ])
    assert(!g.enter(0, 1, ...q, { hard: false, keep: -1, standard: 0 }));
  assert.equal(calls(), before);
  assert.deepEqual(s, start);
  assert(g.town && !g.moot);
  assert(g.enterMoot(0));
  const m = g.moot;
  assert(!g.enterMoot(0));
  assert(!M.resolve(g));
  g.finish(true);
  assert(!g.result);
  assert.equal(g.moot, m);
  assert(!M.camp(g));
  assert(!M.choose(g, 0, 0));
  assert(!M.reroll(g, 0));
  assert.equal(s.moot.marks, 0);
});
test("the camp consumes stale inputs and pauses the battlefield, while the signed expedition keeps running", () => {
  const { g, s, calls } = world();
  s.flagstaff.level = 2;
  assert(P.choose(s, 1));
  assert(g.enterMoot(0));
  const { h, moot: m } = g;
  assert(B.cast(g));
  g.direction(1, 1);
  g.use(0);
  clear(g);
  assert.equal(g.wave, 1);
  assert.deepEqual([m.stage, m.field, g.lock, g.target, g.sight], [null, null, null, null, null]);
  assert.equal(g.shots.length + g.danger.length, 0);
  assert.deepEqual(g.move, { x: 0, z: 0 });
  const list = [g.time, h.hp, h.mp, h.x, h.z, h.inv, h.cd.slice(), s.moot.marks];
  for (let i = 0; i < 240; i++) {
    g.hurt(1e5);
    g.use(i % 6);
    g.step(0.025);
  }
  assert.deepEqual([g.time, h.hp, h.mp, h.x, h.z, h.inv, h.cd.slice(), s.moot.marks], list);
  assert(g.advance(s.time + Math.ceil(g.period * 5001)) >= 5);
  assert(s.pennants.cloth >= 1);
  assert.equal(m.order, 1);
  assert(P.choose(s, 2));
  assert.equal(m.order, 1);
  assert(!B.cast(g) && !M.resolve(g));
  const paused = calls();
  for (let i = 0; i < 2; i++) {
    const before = m.draft.slice(),
      stamp = m.revision;
    assert(M.reroll(g, stamp));
    assert(!M.choose(g, before[0], stamp));
    assert(!M.reroll(g, stamp));
    assert(m.draft.every((id, j) => id !== before[j] && M.arts[id].school === j));
  }
  assert.equal(calls(), paused);
  assert(!M.reroll(g, m.revision));
  assert(!M.choose(g, 12, m.revision));
  h.mp = 3;
  const stamp = m.revision,
    id = m.draft[1];
  assert(M.choose(g, id, stamp));
  assert.equal(h.mp, 25);
  assert.equal(g.wave, 2);
  assert(h.inv >= 0.45);
  assert(!M.choose(g, id, stamp));
  clear(g);
  assert(!m.draft.includes(id));
  assert(!M.choose(g, m.draft[1], stamp));
  assert(M.choose(g, m.draft[0], m.revision));
  clear(g);
  assert.equal(g.result, "victory");
  assert.equal(s.fights[0].mode, 13);
  assert.deepEqual(
    J.readHunt(s.fights[0].hunt).picks.map((p) => p.id),
    m.learned
  );
  assert(!M.resolve(g));
  const receipt = JSON.stringify(s);
  g.finish(true);
  g.step(0.025);
  assert.equal(JSON.stringify(s), receipt);
  roundTrip(s);
});
test("draft streams cover every art without duplicates even with one known art and two reshuffles", () => {
  const seen = new Set();
  for (let seed = 0; seed < 72; seed++) {
    const { g, s, calls } = world(seed * 8101 + 34201);
    s.flagstaff.level = 3;
    s.moot.learned = 4095;
    const keep = seed % 12;
    assert(g.enterMoot(0, 1, keep % 3, false, keep));
    const m = g.moot;
    for (let wave = 1; wave <= 2; wave++) {
      g.enemies = [];
      const before = calls();
      assert(M.camp(g));
      for (let retry = 0; ; retry++) {
        assert(m.draft.every((id, i) => !m.learned.includes(id) && M.arts[id]?.school === i));
        m.draft.forEach((id) => seen.add(id));
        if (wave !== 2 || retry === 2) break;
        const old = m.draft;
        assert(M.reroll(g, m.revision));
        assert(m.draft.every((id) => !old.includes(id)));
      }
      assert.equal(calls(), before);
      assert(M.choose(g, m.draft[M.arts[keep].school], m.revision));
    }
    assert.equal(new Set(m.learned).size, 3);
  }
  assert.equal(seen.size, 12);
  assert.deepEqual(M.resonance({ standard: 0, learned: [1, 4] }, 8), [3, 0]);
  assert.deepEqual(M.resonance({ standard: 1, learned: [4, 9, 10] }), [1, 2]);
});
test("true clears advance normal doors, sell a single quoted piece and unlock trials per region", () => {
  const { g, s, calls } = world();
  const first = hunt(g, { standard: 1, flags: 3 });
  assert(first.first && first.record && !first.replaced);
  assert.equal(first.marks, 4);
  assert.equal(first.found, s.moot.learned);
  assert(g.accessible(1));
  assert(!g.enterMoot(1, 1, 1, true));
  assert.deepEqual(s.wins, [1, 0, 0]);
  assert.deepEqual(s.moot.colors, [2, 0, 0]);
  const quote = s.moot.market;
  const snapshot = JSON.stringify(s),
    before = calls();
  const rows = M.wares(s);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].gear.slot, 0);
  assert.equal(rows.filter((x) => x.gear.tier === 3).length, 1);
  assert(rows.every((x) => x.gear.imprint.family === 1));
  assert.deepEqual(M.wares(F.load(snapshot, s.time)), rows);
  assert.equal(calls(), before);
  const i = rows.findIndex((x) => x.gear.tier === 3);
  assert(!M.buy(g, i, quote));
  assert.equal(JSON.stringify(s), snapshot);
  s.pennants.cloth = 2;
  assert(!M.buy(g, i, { ...quote }));
  const bag = s.bag;
  s.bag = Array(36).fill(bag[0]);
  assert(!M.buy(g, i, quote));
  s.bag = bag;
  rows[i].gear.base = 0;
  const expected = M.wares(s)[i].gear;
  assert(M.buy(g, i, quote));
  assert.deepEqual(s.bag.at(-1), expected);
  assert.equal(s.pennants.cloth + s.moot.marks, 0);
  assert.equal(s.moot.market, null);
  assert(!M.buy(g, i, quote));
  assert.deepEqual(M.wares(s), []);
  assert.deepEqual(s.arsenal.serial, JSON.parse(snapshot).arsenal.serial);
  roundTrip(s);
  g.equip(s.bag.length - 1);
  assert.deepEqual(s.equip[expected.slot], expected);
  roundTrip(s);
  const second = hunt(g, { rank: 2, standard: 2, flags: 2, hard: true });
  assert.equal(second.marks, 4);
  assert.deepEqual(s.moot.trials, [2, 0, 0]);
  assert.deepEqual(s.moot.high, [2, 0, 0]);
  assert.equal(s.moot.colors[0], 6);
  assert.equal(M.wares(s).filter((x) => x.gear.tier === 3).length, 1);
  const last = s.moot.market;
  s.pennants.cloth = 10;
  assert(g.enterMoot(1));
  assert(!M.buy(g, 1, last));
  clear(g);
  assert(M.choose(g, g.moot.draft[1], g.moot.revision));
  const learned = s.moot.learned;
  g.finish(false);
  assert.equal(s.moot.market, last);
  assert.equal(s.moot.learned, learned);
  assert.equal(s.fights[0].mode, 13);
  assert.equal(J.readHunt(s.fights[0].hunt).marks, 0);
  assert(!M.buy(g, 1, last));
  g.home();
  assert(hunt(g, { zone: 1 }).replaced);
  assert(!M.buy(g, 1, last));
  roundTrip(s);
});
test("one quote spans all 12 equipment slots and all purchase conditions with no implicit reroll", () => {
  const { g, s } = world();
  const available = new Set();
  for (let zone = 0; zone < 3; zone++) {
    hunt(g, { zone, flags: 3 });
    hunt(g, { zone, flags: 3, hard: true });
    const m = s.moot;
    for (let seed = 0; seed < 90; seed++) {
      const hard = !!(seed % 2),
        flags = (seed >> 1) % 4;
      m.market = { zone, hard, flags, rank: 1, seed: (seed * 789131) >>> 0 };
      const rows = M.wares(s);
      assert.equal(rows.filter((x) => x.gear.tier === 3).length, flags >= 3 - Number(hard) ? 1 : 0);
      assert.equal(new Set(rows.map((x) => x.gear.slot)).size, 3);
      const old = s.bag;
      s.bag = rows.map(({ gear }) => gear);
      for (const gear of s.bag) {
        assert.equal(A.profile(gear).family, zone + 1);
        assert(gear.imprint.mods.length >= gear.tier);
        available.add(gear.slot);
      }
      if (seed % 9 === 0) roundTrip(s);
      s.bag = old;
    }
  }
  assert.equal(available.size, 12);
});
test("old and malformed books, currencies, receipts and pending offers cannot masquerade as earned unlocks", () => {
  const { s, g } = world();
  hunt(g, { flags: 1 });
  for (const mutate of [
    (b) => (b.version = 0),
    (b) => (b.spurious = true),
    (b) => (b.colors = [3, 0, 0]),
    (b) => (b.trials[0] = 1),
    (b) => (b.high[0] = 2),
    (b) => (b.wins[0] = 2),
    (b) => (b.best[0] = 4),
    (b) => (b.learned = 4096),
    (b) => (b.learned = 1),
    (b) => (b.learned = 7),
    (b) => (b.marks = 3),
    (b) => (b.marks = -1),
    (b) => (b.market.flags = 0),
    (b) => (b.market.rank = 0),
    (b) => (b.market.zone = 1),
    (b) => (b.market.hard = true),
    (b) => (b.market.seed = 2 ** 32),
    (b) => (b.market.gear = []),
  ]) {
    const broken = structuredClone(s);
    mutate(broken.moot);
    assert.throws(() => F.load(JSON.stringify(broken), 0), /存档格式/, String(mutate));
  }
  const r = s.fights[0];
  assert(r.hunt);
  for (const mutate of [
    (v) => (v.mode = 14),
    (v) => (v.mode = 0),
    (v) => delete v.hunt,
    (v) => v.hunt.push(1),
    (v) => (v.hunt[0] = 3),
    (v) => (v.hunt[2] = 8),
    (v) => (v.hunt[3] = 3),
    (v) => (v.hunt[5] = 1),
    (v) => (v.hunt[9] = 1),
    (v) => (v.hunt[10] = 4),
    (v) => (v.hunt[11] = 2),
    (v) => (v.hunt[12] = 1),
    (v) => (v.hunt[13] = 12),
    (v) => (v.hunt[13] = v.hunt[15]),
    (v) => (v.hunt[14] = -1),
  ]) {
    const v = structuredClone(r);
    mutate(v);
    assert(!J.valid([v]), String(mutate));
  }
  hunt(g, { hard: true });
  assert(!Wake.matching(s.fights[0], s.fights[1]));
  hunt(g, { hard: true, standard: 2 });
  assert(Wake.matching(s.fights[0], s.fights[1]));
  roundTrip(s);
});
test("the last mark saturates and never blocks the victory, a new offer or the next title", () => {
  const { s, g } = world();
  hunt(g, { flags: 3 });
  s.wins[0] = s.moot.wins[0] = 4000;
  s.moot.marks = M.cap - 1;
  assert.equal(hunt(g, { flags: 3 }).marks, 1);
  const quote = s.moot.market;
  assert.equal(hunt(g, { flags: 3, hard: true }).marks, 0);
  assert.notEqual(s.moot.market, quote);
  assert.equal(s.moot.marks, M.cap);
  assert.equal(s.fights[0].hunt[3], 0);
  roundTrip(s);
});
