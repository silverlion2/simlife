"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const J = require("../../js/frost/journal");
const H = require("../../js/frost/hallmark");
const Kit = require("../../js/frost/kits");
const R = require("../../js/frost/raid-combat");
const { Q, D } = R,
  { B } = Q,
  L = B.larder;
const { run, city, beginner, harbor, play, medals } = require("./raid-run");
const at = (g) => Q.stores(g.s)[0];
const reload = (s) => F.load(JSON.stringify(s), s.time);
function enter(g = harbor(), level = 0, reward = 0) {
  assert(g.enterRaid(at(g), level, reward));
  return g;
}
function stock(g, i = 0, n = 1) {
  const b = L.quote(g, at(g), "transfer", i, n);
  assert(b && L.sign(g, b));
}
function wait(g, t, act = null) {
  for (let i = 0; i < t * 40 && !g.result; i++) {
    if (act) act(g, i);
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
}
test("A watch is signed in town by a staffed warehouse, never by a loose road tile or a forged rank", () => {
  const s = run().s;
  assert(!s.civic.raid);
  const old = reload(s);
  assert.deepEqual(old, s);
  assert(!Q.need(s, -1, 0).includes("undefined"));
  assert.equal(Q.plan(s, B.gate), null);
  const g = harbor(),
    i = at(g);
  const before = structuredClone(g.s);
  for (const args of [
    [-1],
    [B.gate],
    [i, 1],
    [i, 2],
    [i, "0"],
    [i, -1],
    [i, 1.5],
    [i, 3],
    [i, 0, -1],
    [i, 0, 3],
    [i, 0, NaN],
    [i, 0, "1"],
  ]) {
    assert.equal(g.enterRaid(...args), false);
    assert.deepEqual(g.s, before);
  }
  enter(g);
  const r = g.raid;
  assert(!g.enterRaid(i));
  assert.equal(g.raid, r);
  assert(!Q.equip(g, 1));
  assert.equal(r.door.hp, 100);
  assert.equal(r.snares, 1);
  assert.notEqual(r.tiles, g.s.civic.south.tiles);
  assert.notEqual(r.tiles[0], g.s.civic.south.tiles[0]);
  assert.deepEqual(r.tiles, g.s.civic.south.tiles);
});
test("An actual first-level playthrough keeps the company running and awards the chosen piece without a campaign clear", () => {
  const g = enter(harbor(), 0, 2),
    s = g.s,
    r = g.raid;
  const start = { wins: s.wins.slice(), laps: s.laps, kills: s.kills, seals: s.civic.seals };
  assert.equal(s.level, 1);
  assert.equal(play(g), "victory");
  assert(s.laps > start.laps);
  assert.deepEqual(s.wins, start.wins);
  assert.equal(r.fell.length, 8);
  assert.equal(g.summary.kills, 8);
  assert.equal(s.kills, start.kills + 8);
  assert.equal(g.summary.core, 2);
  assert.equal(s.civic.seals, start.seals + 1 + Number(!r.lost));
  assert.equal(r.prize.slot, Q.slots[2]);
  assert(r.prize.tier >= 2);
  assert(s.bag.includes(r.prize));
  assert.equal(g.trophies[0], r.prize);
  assert.equal(s.fights[0].mode, 12);
  assert.deepEqual(s.fights[0].raid, [
    r.at,
    r.door.hp,
    r.door.max,
    r.lost,
    r.tripped,
    ...r.paid,
    r.parries,
    2,
    8,
    ...r.hand,
    0,
    0,
    0,
    0,
    0,
  ]);
  assert.deepEqual(s.civic.raid.wins, [1, 0, 0]);
  assert.equal(s.civic.raid.best[0], Math.round(g.time * 1000));
  const paid = structuredClone(s);
  g.down(r.ram);
  g.reward(r.ram);
  g.finish(true);
  g.step(0.025);
  assert(!R.settle(g));
  assert.deepEqual(s, paid);
  assert.deepEqual(reload(s), paid);
  g.home();
  assert.match(Q.need(s, r.at, 1), /暮林遗迹/);
  assert(Q.equip(g, 1));
  assert(!Q.equip(g, 2));
  assert(!Q.equip(g, 1));
  assert.equal(reload(s).civic.raid.insignia, 1);
  assert(Q.equip(g, 0));
  assert(!Q.equip(g, 0));
});
test("Three earned chapters permit three separate city warrants; a win never satisfies a paid hunt", () => {
  const f = () => {
    const g = city();
    assert(H.sign(g, { zone: 0, slot: 7, mod: H.options(7)[0].id }));
    return g;
  };
  const g = medals(f, (game, i) => {
    assert.equal(game.raid.prize.slot, Q.slots[i]);
    assert.equal(game.summary.kills, [8, 10, 12][i]);
    assert.equal(game.s.fights[0].tier, i + 1);
    assert.equal(game.s.fights[0].mode, 12);
    assert.equal(game.s.arsenal.hunt.wins, 0);
    assert(!game.hunt);
  });
  const s = g.s;
  assert.deepEqual(s.wins, [1, 1, 1]);
  assert.deepEqual(s.civic.raid.wins, [1, 1, 1]);
  assert.equal(s.civic.raid.insignia, 3);
  const copy = Q.clone(Q.record(s));
  copy.wins[0]++;
  assert.equal(s.civic.raid.wins[0], 1);
  const seals = s.civic.seals,
    best = s.civic.raid.best[0],
    last = s.civic.raid.clean[0];
  enter(g);
  assert.equal(play(g), "victory");
  assert(!g.raid.award.first);
  assert.equal(s.civic.seals - seals, Number(!last && !g.raid.lost));
  assert.equal(s.civic.raid.best[0], Math.min(best, g.raid.award.ms));
  assert.equal(s.civic.raid.wins[0], 2);
  assert.deepEqual(reload(s), s);
});
test("The locker's free slot protects the selected drop even if every pack slot is already occupied", () => {
  const g = harbor();
  while (g.s.bag.length < Kit.carry) g.s.bag.push(structuredClone(g.s.equip[0]));
  assert.deepEqual(reload(g.s), g.s);
  enter(g, 0, 1);
  assert.equal(play(g), "victory");
  assert.equal(g.raid.destination, "装备箱");
  assert(g.s.kits.chest.includes(g.raid.prize));
  assert.equal(g.raid.prize.slot, Q.slots[1]);
  assert.equal(g.trophies[0], g.raid.prize);
  assert.deepEqual(reload(g.s), g.s);
});

test("Neither a full chest nor a later common drop can displace the signed piece from its final bag space", () => {
  for (const [full, locked] of [
    [false, true],
    [true, false],
    [true, true],
  ]) {
    const g = harbor(),
      s = g.s;
    while (s.bag.length < Kit.carry - Number(!full)) s.bag.push(structuredClone(s.equip[0]));
    while (s.kits.chest.length < Kit.capacity) s.kits.chest.push(structuredClone(s.equip[0]));
    assert.deepEqual(reload(s), s);
    if (locked) for (const piece of s.bag) piece.locked = true;
    const old = s.kits.chest.slice();
    enter(g, 0, 1);
    assert.equal(play(g), "victory");
    assert.equal(g.raid.prize.slot, Q.slots[1]);
    assert.equal(s.bag.length, Kit.carry);
    assert.deepEqual(s.kits.chest, old);
    if (full && locked) {
      assert(!s.bag.includes(g.raid.prize));
      assert.match(g.raid.destination, /已分解/);
    } else {
      assert(s.bag.includes(g.raid.prize));
      assert.equal(g.raid.destination, "背包");
    }
    assert.deepEqual(reload(s), s);
  }
});
test("Taking no actions risks the knight while leaving the district abandons the gate; neither spends supplies", () => {
  for (const escape of [false, true]) {
    const g = harbor(),
      s = g.s;
    stock(g);
    const plots = structuredClone(s.civic.south.tiles);
    enter(g);
    if (escape) g.click(D.point(B.index(11, 9)));
    wait(g, 65);
    assert.equal(g.result, "defeat");
    assert.equal(g.h.hp === 0, !escape);
    assert.equal(g.raid.door.hp === 0, escape);
    assert.equal(s.fights[0].mode, 12);
    assert.equal(s.fights[0].result, 0);
    assert.equal(g.summary.kills, 0);
    assert.equal(g.summary.gear, 0);
    assert(!s.civic.raid);
    assert.equal(g.raid.repairs, 0);
    assert.deepEqual(s.civic.south.tiles, plots);
    assert.deepEqual(reload(s), s);
    assert(!R.line(g));
    assert(!R.rally(g));
    assert(!Q.repair(g));
    g.home();
    enter(g);
    assert.equal(g.raid.door.hp, 100);
    assert.equal(g.raid.repairs, 0);
    assert.equal(g.raid.tripped, 0);
    assert(!s.civic.raid);
  }
});
test("Carpenters come from the signed lot and spend bread before fish, with a real cooldown and no retreat refund", () => {
  const g = harbor(),
    s = g.s;
  stock(g, 1);
  stock(g, 0);
  enter(g);
  const r = g.raid,
    local = Q.fresh(g, r);
  assert(!Q.repair(g));
  assert.equal(L.food(local), 2);
  g.click(D.point(B.index(11, 9)));
  wait(g, 60, (g) => {
    if (r.repairs === 0 && r.lost >= 32) {
      const hp = r.door.hp,
        before = s.civic.goods.slice();
      assert.equal(Q.menu(g).i, 0);
      assert(Q.repair(g));
      assert.equal(r.door.hp, hp + 28);
      assert(!Q.repair(g));
      assert.deepEqual(r.paid, [1, 0]);
      assert.equal(L.food(local), 1);
      assert.deepEqual(s.civic.goods, before);
    }
    if (r.repairs === 1 && r.joinery === 0 && r.door.hp <= 70) {
      assert.equal(Q.menu(g).i, 1);
      assert(Q.repair(g));
      assert.deepEqual(r.paid, [1, 1]);
      assert.equal(L.food(local), 0);
      assert.deepEqual(reload(s), s);
    }
  });
  assert.equal(g.result, "defeat");
  assert.equal(r.lost, 156);
  assert.deepEqual(s.fights[0].raid.slice(5, 7), [1, 1]);
  assert.deepEqual(reload(s), s);
  g.home();
  assert.equal(L.food(L.hours(s, r.at).t), 0);
  assert(!s.civic.raid);
});
test("A retired defense can be left with no paid kills or equipment, but a real emergency ration stays paid", () => {
  const g = harbor(),
    s = g.s;
  stock(g, 1);
  enter(g);
  const r = g.raid;
  g.click(D.point(164));
  for (let i = 0; i < 1600 && !g.result && !r.lost; i++) g.step(0.025);
  assert(Q.repair(g));
  assert(r.door.hp > 0);
  g.home();
  assert(!g.raid);
  assert(!s.civic.raid);
  assert(!s.kills);
  assert.equal(L.food(L.hours(s, r.at).t), 0);
  assert.equal(s.fights.length, 0);
  assert.deepEqual(reload(s), s);
});
test("A daily settlement may run during combat, with no stale purchase or second free inventory", () => {
  const g = harbor(city);
  stock(g, 0, 5);
  enter(g);
  const r = g.raid,
    s = g.s,
    day = s.civic.day,
    old = s.laps;
  assert.equal(r.snares, 3);
  assert.equal(r.door.max, 116);
  C.advance(s, F.route(s), C.pace * 2);
  assert.equal(s.civic.day, day + 2);
  assert(Q.fresh(g, r));
  assert.equal(Q.menu(g).food, L.food(L.hours(s, r.at).t));
  assert.equal(play(g), "victory");
  assert(s.laps > old);
  assert.deepEqual(reload(s), s);
});
test("The signed troop roster cannot be replaced by a lookalike, a repeated kill or an early finish", () => {
  const g = enter(),
    r = g.raid,
    s = g.s,
    first = g.enemies[0];
  const before = structuredClone(s);
  g.finish(true);
  g.reward(first);
  assert(!g.result && !r.award);
  assert(!R.own(g, { ...first }));
  assert(R.own(g, first));
  R.down(g, first);
  R.down(g, { ...first, hp: 0 });
  assert.equal(r.fell.length, 0);
  r.finished = true;
  const next = r.next;
  r.next = 3;
  g.wave = 3;
  r.fell = Array.from({ length: 8 }, () => ({ ...first, hp: 0 }));
  r.ram = r.fell[0];
  assert(!R.settle(g));
  g.finish(true);
  assert(!g.result && !r.granted && r.award === null);
  assert.deepEqual(s, before);
  r.finished = false;
  r.next = next;
  g.wave = 1;
  r.fell = [];
  r.ram = null;
  assert.equal(play(g), "victory");
  assert.equal(s.kills, 8);
});
test("Ledger and history reject invented colors, clears out of sequence, impossible costs and mixed record types", () => {
  const g = enter(),
    s = g.s;
  assert.equal(play(g), "victory");
  assert.deepEqual(reload(s), s);
  for (const field of [
    { insignia: 3 },
    { insignia: 1.5 },
    { wins: [1, 0, 1], best: [9, 0, 1] },
    { wins: [1, 1, 0], best: [9, 1, 0] },
    { wins: [1, 1] },
    { clean: [2, 0, 0] },
    { best: [0, 0, 0] },
    { best: [100, 100, 0] },
    { bonus: 1 },
  ]) {
    const changed = structuredClone(s);
    Object.assign(changed.civic.raid, field);
    assert(!Q.valid(changed));
    assert.throws(() => reload(changed));
  }
  const receipt = s.fights[0];
  assert(J.valid([receipt]));
  for (const [i, v] of [
    [0, 221],
    [1, 0],
    [2, 190],
    [3, 1000],
    [4, 4],
    [5, 3],
    [6, 9],
    [7, 91233],
    [8, 3],
    [9, 5],
  ]) {
    const forged = structuredClone(receipt);
    forged.raid[i] = v;
    assert(!J.valid([forged]), "field " + i);
  }
  assert(!J.valid([{ ...receipt, mode: 0 }]));
  assert(!J.valid([{ ...receipt, tier: 2 }]));
});
