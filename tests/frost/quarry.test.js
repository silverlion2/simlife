"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  F = require("../../js/frost/model"),
  Q = require("../../js/frost/quarry"),
  C = require("../../js/frost/company");
const copy = (s) => F.load(JSON.stringify(s), s.time);
const world = (level = 4) => {
  const s = F.initial(0);
  s.party = level;
  return new F.World(s);
};
function march(g, n, offline = false) {
  assert.equal(g.advance(g.s.time + Math.ceil(1000 * n * g.period), offline), n);
}
test("ordinary expeditions keep their cadence, old saves also recover offline receipts", () => {
  const g = world(1),
    s = g.s;
  assert(!Q.sign(g, 0, 1));
  assert.equal(g.period, 10);
  g.advance(51250, true);
  const old = structuredClone(s);
  delete old.quarry;
  delete old.offline.marks;
  delete old.offline.hunts;
  delete old.offline.catches;
  assert.deepEqual(copy(old), s);
  assert.deepEqual(Q.fight(s, 0), C.encounter(s, 0));
  assert.deepEqual(s.quarry, Q.initial());
  assert.equal(s.tick, 0.125);
});
test("only the active line starts over, a signed hunt never costs an ordinary captain", () => {
  const g = world(),
    s = g.s;
  const pace = g.period;
  g.advance(3600);
  const tick = s.tick;
  for (const [i, k] of [
    [4, 1],
    [-1, 0],
    [0, 2],
    [0, 4],
    [1, 1.7],
    [1, NaN],
  ])
    assert(!Q.sign(g, i, k));
  assert(Q.sign(g, 2, 1));
  assert.equal(s.tick, tick);
  assert(Q.sign(g, 0, 1));
  assert.equal(s.tick, 0);
  assert.equal(g.period, pace * 1.12);
  assert(!Q.sign(g, 0, 1));
  march(g, 4);
  let plan = Q.fight(s, 0);
  assert(plan.boss && plan.hunt.win);
  assert.equal(s.quarry.marks[0], 0);
  march(g, 1);
  assert.deepEqual(s.quarry.best, [1, 0, 0, 0]);
  assert.deepEqual(s.quarry.marks, [plan.hunt.prize, 0, 0, 0]);
  assert.equal(g.online.catches, 1);
  assert.equal(s.company.loot[0], 4 + plan.bounty);
  assert(Q.sign(g, 0, 2));
  assert(!Q.sign(g, 0, 3));
  assert(Q.sign(g, 0, 0));
  assert.equal(g.period, pace);
  assert.deepEqual(copy(s), s);
});
test("frames, poise, morale and payout use the same contacts in every party and variant", () => {
  const g = world(8),
    s = g.s,
    a = s.company;
  a.rank.fill(4);
  const outcomes = new Set();
  for (let i = 0; i < 4; i++)
    for (let k = 1; k <= 4; k++)
      for (let j = 0; j < 8; j++) {
        a.active = [0, 1, 2].map((id) => id + (j & (1 << id) ? 3 : 0));
        a.formation = (j + i) % 4;
        let n = 0;
        for (let cycle = 0; cycle < Q.cycle; cycle++) {
          const plan = Q.duel(s, i, k, cycle);
          const { health, hits, actors, counters, hunt } = plan;
          let hp = health,
            prev = 0;
          for (const h of hits) {
            assert(h.launch > 0 && h.at >= h.launch && h.at > prev && h.at < 4);
            assert.equal(h.id, actors[h.lane]);
            assert(h.amount > 0);
            hp = Math.max(0, hp - h.amount);
            assert.equal(h.hp, hp);
            assert.equal(h.finish, !hp);
            assert(h.poise >= 0 && h.poise <= hunt.armor);
            prev = h.at;
          }
          for (const q of hunt.responses) {
            assert.equal(counters.includes(q.at), !q.broken);
            if (q.broken || q.parry) assert(!q.amount);
            if (q.broken) outcomes.add("break");
          }
          assert.equal(hp, hunt.hp);
          assert.equal(hunt.win, !hp);
          assert.equal(hunt.prize, hunt.win ? Q.yieldTable[k] : 0);
          if (hunt.win) n++;
          outcomes.add(hunt.win ? "win" : hunt.resolve ? "flee" : "rout");
        }
        assert.equal(Q.estimate(s, i, k, 12).wins, n);
      }
  assert.deepEqual(outcomes, new Set(["win", "flee", "rout", "break"]));
});
test("one-hour forecasts, single encounters and an offline batch agree over the 12-captain cycle", () => {
  for (let i = 0; i < 4; i++) {
    const g = world(4),
      s = g.s;
    g.setRoute(i);
    Q.sign(g, i, 1);
    march(g, 7);
    assert(Q.sign(g, i, 2));
    const before = structuredClone(s),
      forecast = g.forecast(i);
    assert.deepEqual(s, before);
    const offline = new F.World(copy(s)),
      live = new F.World(copy(s)),
      online = new F.World(copy(s));
    offline.advance(s.time + 3600000, true);
    online.advance(s.time + 3600000);
    assert.deepEqual(online.online, forecast);
    let marks = 0;
    for (let j = 0; j < F.runCount(forecast); j++) {
      const p = Q.fight(live.s, i);
      if (p.hunt) marks += p.hunt.prize;
      march(live, 1);
    }
    assert.equal(marks, forecast.marks[i]);
    assert.deepEqual(live.online, online.online);
    assert.deepEqual(live.s.quarry, offline.s.quarry);
    assert.deepEqual(copy(offline.s).offline, offline.s.offline);
    assert.equal(offline.s.offline.catches, forecast.catches);
    assert.equal(offline.s.offline.hunts, forecast.leaders);
  }
});
test("a live stable quote follows the selected beast, flags shortages, and locks outside town", () => {
  const g = world();
  const marks = [0, 1, 2, 3].map((prints) => ({ dataset: { prints } }));
  const prices = [0, 1, 2].map((huntPrice) => ({
    dataset: { huntPrice },
    classList: { toggle: (name, on) => (prices[huntPrice][name] = on) },
  }));
  const button = {};
  const root = {
    querySelectorAll: (key) => (key === "[data-prints]" ? marks : prices.slice(0, rows)),
    querySelector: (key) => (key.includes("huntTrain:") ? button : { classList: { toggle() {} } }),
  };
  const code = require("node:fs").readFileSync(require.resolve("../../js/frost/bounties"), "utf8");
  const board = require("node:vm").runInNewContext(code + "\nFrostBounties", {
    FrostQuarry: Q,
    FrostCompany: C,
    document: { querySelector: () => root },
  });
  let rows = 2;
  const ui = { ...board.state(), tab: 1 };
  const refresh = (index) => {
    ui.index = index;
    const before = structuredClone(g.s);
    board.refresh(g, ui);
    assert.deepEqual(g.s, before);
    return prices.slice(0, rows).map((p) => p.textContent);
  };
  for (const i of [2, 1, 3, 0]) {
    assert.deepEqual(refresh(i), [Q.beasts[i].mark + " 0 / 2", C.names[i] + " 0 / 4"]);
    assert(button.disabled && prices[0].warning && prices[1].warning);
  }
  assert(Q.sign(g, 0, 1));
  march(g, 26);
  refresh(0);
  assert.equal(marks[0].textContent, String(g.s.quarry.marks[0]));
  assert(!button.disabled && !prices[0].warning && !prices[1].warning);
  assert(Q.train(g, 0, 0));
  rows = 3;
  assert.deepEqual(refresh(0), [
    "棘牙 " + g.s.quarry.marks[0] + " / 8",
    "松珀 " + g.s.company.loot[0] + " / 11",
    "魂核 0 / 1",
  ]);
  assert(button.disabled && prices[2].warning);
  g.s.stock[3] = 1;
  assert.equal(refresh(0)[2], "魂核 1 / 1");
  assert(!button.disabled && !prices[2].warning);
  assert(g.enter(0));
  refresh(0);
  assert(button.disabled);
});
test("rank costs are atomic, held in both inventories, and never re-spent by a stale click", () => {
  const g = world(),
    s = g.s;
  assert(!Q.equip(g, 0));
  assert(!Q.train(g, 0, 0));
  assert(Q.sign(g, 0, 1));
  march(g, 26);
  const m = s.quarry.marks[0],
    a = s.company.loot[0];
  assert(Q.train(g, 0, 0));
  assert.equal(s.quarry.active, 0);
  assert.equal(s.quarry.marks[0], m - 2);
  assert.equal(s.company.loot[0], a - 4);
  const after = structuredClone(s);
  assert(!Q.train(g, 0, 0));
  assert(!Q.train(g, 0, 1));
  assert(!Q.equip(g, 1));
  assert.deepEqual(s, after);
  s.stock[3] = 1;
  assert(Q.train(g, 0, 1));
  assert(!s.stock[3]);
  assert(Q.equip(g, -1));
  assert(g.enter(0));
  assert(!Q.sign(g, 0, 0));
  assert(!Q.equip(g, 0));
  march(g, 5);
  assert.equal(g.support.hunts, 1);
  assert.equal(g.support.catches, 1);
  g.home();
  assert(Q.equip(g, 0));
  assert.deepEqual(copy(s), s);
});
test("pause, time caps, clipping, invalid saves and damaged receipts", () => {
  const g = world(),
    s = g.s;
  Q.sign(g, 3, 1);
  g.setRoute(3);
  s.paused = true;
  march(g, 0);
  assert.equal(g.advance(1e6), 0);
  assert.equal(s.quarry.attempts[3], 0);
  s.paused = false;
  g.advance(s.time + 9 * 3600000, true);
  assert.equal(s.offline.seconds, 8 * 3600);
  assert.equal(s.offline.hunts, s.offline.leaders);
  assert.deepEqual(copy(s), s);
  const altered = [
    (a) => (a.tier[0] = 2),
    (a) => (a.wins[0] = 1),
    (a) => (a.best[3] = 5),
    (a) => (a.auto = 1),
    (a) => (a.attempts[1] = -1),
    (a) => (a.active = 0),
    (a) => (a.rank[3] = 5),
    (a) => (a.marks[0] = 1),
    (a) => (a.marks[3] = 1e9),
    (a) => a.rank.pop(),
  ];
  for (const change of altered) {
    const b = structuredClone(s);
    change(b.quarry);
    assert.throws(() => copy(b));
  }
  for (const change of [
    (o) => (o.hunts += 1),
    (o) => (o.catches = -4),
    (o) => (o.marks[0] = 1),
    (o) => (o.marks[3] = 19 * o.hunts),
  ]) {
    const b = structuredClone(s);
    change(b.offline);
    assert.throws(() => copy(b));
  }
  s.quarry.marks[3] = 999999998;
  const limited = g.shipment(3, 10);
  assert(limited.capped);
  assert.equal(limited.marks[3], 1);
});
