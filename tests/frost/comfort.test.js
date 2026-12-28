"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm");
const F = require("../../js/frost/model"), C = require("../../js/frost/civic");
const B = require("../../js/frost/borough"), G = require("../../js/frost/grainbook");
const O = require("../../js/frost/ordinance"), W = require("../../js/frost/wardplan");
const N = require("../../js/frost/neighbors"), R = require("../../js/frost/ration-roll");
const { market, sign } = require("./breadline-run"), { run } = require("./homecoming");
const { build } = require("./sally-run");
const H2 = B.index(7, 1), H3 = B.index(7, 2), I5 = B.index(8, 4);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const next = (g, route = F.route(g.s)) => C.advance(g.s, route, C.pace - g.s.civic.tick, true).ledger;
const at = (s, i) => s.civic.south.tiles.find((t) => t.at === i);
function town(on = true, ration = 1, stall = true) {
  const g = run();
  assert(g.recruit());
  build(g, G.site(g.s));
  assert(g.relocate(3, 4));
  if (stall) build(g, G.market(g.s));
  if (on) assert(C.comfort(g, true));
  sign(g, { quay: 1, menu: 2, ration });
  return g;
}
function advance(g, count, away = false) {
  const { s } = g;
  assert.equal(g.advance(s.time + Math.ceil((count - s.tick) * 1000 * g.period), away), count);
}
// Count unopened crates, private stores and the two non-tradable half meals.
function all(c, i) {
  const half = i === 1 ? 1 : 2;
  const stores = c.south.tiles.reduce((n, t) => n + B.larder.amount(t, half - 1), 0);
  return c.goods[i] + stores + Number(c.edict?.half === half) / 2 +
    Number(c.south.last.supper?.half === half) / 2;
}
function audit(g, route = F.route(g.s)) {
  const before = structuredClone(g.s.civic);
  const q = C.outlook(g.s, route);
  assert.deepEqual(g.s.civic, before);
  const day = next(g, route), c = g.s.civic, r = c.edict.last, bill = c.last;
  assert.deepEqual(c, q.next.civic);
  assert.deepEqual(reload(g.s), g.s);
  const homes = R.snapshot(day);
  assert.equal(homes.filter((p) => p.need > p.food).length, r.hungry + c.south.last.supper.hungry);
  assert.equal(bill.harvest[1], day.oldTown.baked + c.south.last.bread + (bill.relief || 0));
  assert.equal(bill.relief, r.relief);
  assert((bill.relief || 0) <= 2);
  for (const i of [1, 6]) {
    const eaten = homes.reduce((n, row) => n + (i === 1 ? row.bread : row.fish), 0);
    assert.equal(all(before, i) + q.incoming[i] + bill.harvest[i],
      all(c, i) + eaten + bill.sold[i] + r.army[i === 1 ? 0 : 1]);
  }
  return day;
}
test("comfort is optional on old saves and a town switch never pays out or rewrites the previous receipt", () => {
  const g = run(), s = g.s;
  assert.equal(s.civic.comfort, undefined);
  assert.deepEqual(reload(s), s);
  for (const bad of [0, 1, null, "true", {}, []]) {
    assert(!C.comfort(g, bad));
    assert(!C.valid({ ...s, civic: { ...s.civic, comfort: bad } }));
  }
  const old = structuredClone(s.civic);
  assert(C.comfort(g, true));
  assert(!C.comfort(g, true));
  assert.deepEqual(reload(s), s);
  assert(g.enter(0));
  assert(!C.comfort(g, false));
  g.home();
  assert(C.comfort(g, false));
  assert.deepEqual(s.civic, { ...old, comfort: false });
  const legacy = town(false), switched = town();
  assert(C.comfort(switched, false));
  for (let day = 1; day <= 20; day++) {
    const a = audit(legacy), b = audit(switched);
    assert.deepEqual(a.out, b.out);
    assert.deepEqual(switched.s.civic, { ...legacy.s.civic, comfort: false });
    if (day <= 4) assert.equal(day === 4, !!legacy.s.civic.south.last.supper.hungry);
  }
});

test("fire risk accrues half as fast, lasts one missed shift and never applies to courtyards", () => {
  const old = town(false), g = town();
  for (const v of [old, g]) {
    const place = B.index(6, 1);
    build(v, [B.place(place, 21)]);
    next(v);
    next(v);
    assert.equal(at(v.s, place).risk, 0);
  }
  assert.equal(at(g.s, H2).risk * 2, at(old.s, H2).risk);
  assert.equal(at(g.s, H3).risk * 2, at(old.s, H3).risk);
  const home = at(g.s, H2);
  home.risk = 99;
  assert.equal(audit(g).south.by.get(H2).open, true);
  assert.equal(home.risk, 100);
  assert.equal(audit(g).south.by.get(H2).open, false);
  assert.equal(home.risk, 42);
  assert.equal(audit(g).south.by.get(H2).open, true);
  home.risk = 102;
  assert.equal(audit(g).south.by.get(H2).open, false);
  assert.equal(home.risk, 42);
});
test("a missed meal costs one standing instead of two on both banks, even without a viable delivery", () => {
  for (const enabled of [false, true]) {
    const g = town(enabled), s = g.s;
    for (let i = 0; i < 3; i++) audit(g);
    assert(g.relocate(3, 4));
    const home = s.buildings.find((b) => b.type === 2);
    build(g, [{ op: "priority", at: B.index(9, 2), priority: 0 }]);
    const prev = home.standing, before = at(s, H2).h;
    const day = audit(g);
    assert.equal(day.out.relief, undefined);
    assert.equal(day.out.hungry, 1);
    assert.equal(s.civic.south.last.supper.hungry, 2);
    assert.equal(prev - home.standing, enabled ? 1 : 2);
    assert.equal(before - at(s, H2).h, enabled ? 1 : 2);
  }
});
test("an old and a southern half loaf survive toggles, a closed market and reload without becoming freight", () => {
  const g = town(true, 0), { s } = g, c = s.civic;
  build(g, [{ op: "remove", at: H3 }]);
  c.goods[1] = c.goods[6] = 0;
  const first = audit(g);
  assert.equal(first.out.relief, 2);
  assert.equal(first.out.reliefCut, 3);
  assert.equal(first.ledgers[0].relief, 0.5);
  assert.equal(first.south.by.get(H2).plate.relief, 0.5);
  assert.equal(first.south.by.get(H2).plate.market, 0);
  assert.equal(c.south.last.supper.half, 1);
  assert.equal(c.edict.half, 1);
  const before = structuredClone(s);
  for (let i = 0; i < 15; i++) {
    assert(C.comfort(g, false));
    assert(C.comfort(g, true));
  }
  assert.deepEqual(before, s);
  for (const patch of [{ relief: 3 }, { relief: 0.5 }, { reliefCut: 4 }, { relief: 1 }]) {
    const copy = structuredClone(s);
    Object.assign(copy.civic.last, patch);
    assert.throws(() => reload(copy), /存档格式/);
  }
  assert(C.comfort(g, false));
  build(g, [{ op: "priority", at: B.index(9, 2), priority: 0 }]);
  const closed = audit(g);
  assert.equal(closed.out.reliefCut, 2);
  assert.equal(closed.out.relief, undefined);
  assert.equal(closed.ledgers[0].relief, 0.5);
  build(g, [{ op: "priority", at: B.index(9, 2), priority: 1 }]);
  const open = audit(g), p = open.south.by.get(H2).plate;
  assert.equal(p.market, 0);
  assert.equal(p.food, 0.5);
  assert.equal(p.relief, 0.5);
  assert.equal(c.goods[1] + c.goods[6], 0);
  assert.equal(open.out.reliefCut, undefined);
});
test("warehouse deliveries go first, paid meals alone unlock contracts and emergency bread cannot pay troops", () => {
  const g = town(true), s = g.s, c = s.civic;
  const order = (kind, i, n = 0) => {
    const quote = B.larder.quote(g, I5, kind, i, n);
    assert(quote && B.larder.sign(g, quote));
  };
  order("transfer", 0, 1);
  order("plan", 1);
  order("dest", 1);
  c.goods[1] = c.goods[6] = 0;
  sign(g, { watch: 2 });
  const a = audit(g);
  assert.equal(a.south.by.get(I5).granary.runs[0].amount, 1);
  assert.equal(c.south.last.served, 2);
  assert.equal(c.south.achieved & 1, 0);
  assert.equal(c.edict.last.duty, 0);
  assert.equal(c.edict.last.baked, 0);
  assert.equal(a.out.relief, 2);
  assert.equal(a.south.homes.filter((h) => h.plate.relief).length, 1);
  assert(a.south.homes.every((h) => !h.plate.market));
});

test("the first ten nights stretch ten founding meals, then a tenanted address still goes hungry", () => {
  const g = town(), c = g.s.civic;
  const calendar = W.edictYear(g, O.policy(g.s), 20, true);
  const week = G.week(g.s, F.route(g.s), I5);
  for (let i = 0; i < 20; i++) {
    const day = audit(g);
    const hungry = c.last.hungry + c.south.last.supper.hungry;
    assert.equal(hungry, Number(i >= 10));
    assert.equal(c.last.relief, 2);
    assert.equal(c.goods[1] + c.goods[6], Math.max(0, 9 - i));
    assert.equal(calendar.current[i].hungry + calendar.current[i].supper.hungry, hungry);
    assert.deepEqual(calendar.current[i].end, [c.goods[1], c.goods[6]]);
    assert.equal(calendar.current[i].relief, c.last.relief);
    assert.equal(calendar.roll.filter((row) => row.days[i].meal.food < row.days[i].meal.need).length, hungry);
    assert.equal(day.oldTown.baked, 0);
    if (i < week.length) {
      assert.equal(week[i].hungry, hungry);
      assert.equal(week[i].reserve, c.goods[1] + c.goods[6]);
    }
  }
  const normal = town(), away = town();
  let restarted = town();
  for (let i = 0; i < 20 * C.pace; i++) {
    advance(normal, 1);
    advance(restarted, 1);
    restarted = run(1, reload(restarted.s));
  }
  advance(away, 20 * C.pace, true);
  for (const v of [normal, away, restarted]) assert.deepEqual(v.s.civic, c);
});
test("no advance relief for a working bakery, rich pantry, double rations or a high reserve", () => {
  const g = town();
  advance(g, C.pace);
  for (const [site, type] of [[7, 8], [8, 9]]) assert(g.build(site, { type, turn: 0, style: 0, skin: 0 }));
  build(g, [B.place(B.index(7, 0), 7)]);
  for (let day = 2; day <= 20; day++) {
    const q = audit(g);
    assert.equal(q.out.relief, undefined);
    assert.equal(q.oldTown.baked, 3);
    assert.equal(g.s.civic.goods[1] + g.s.civic.goods[6], 9);
  }
  const many = town(), doubled = town(true, 2), locked = town();
  assert.equal(audit(many, 3).out.relief, undefined);
  assert.equal(audit(doubled).out.relief, undefined);
  assert(B.regulate(locked, 2));
  assert.equal(audit(locked).out.relief, undefined);
  locked.s.civic.goods[1] = 4;
  locked.s.civic.goods[6] = 0;
  audit(locked);
  assert.equal(locked.s.civic.last.relief, undefined);
  assert.equal(locked.s.civic.goods[1], 1);
  const lean = town(true, 2);
  lean.s.civic.goods[1] = lean.s.civic.goods[6] = 0;
  const day = audit(lean);
  assert.equal(day.ledgers[0].food, 1);
  assert.equal(day.ledgers[0].need, 2);
  assert.equal(lean.s.civic.south.last.supper.hungry, 2);
});
test("baker quests, real cargo and half servings never count the same relief twice", () => {
  const Art = { townKit: { canvas() {} }, traffic: {}, tile() {}, hide() {}, pelt() {}, alloy() {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../../js/frost/breadline"), "utf8"),
    { Art, FrostCivic: C, FrostOrdinance: O, Frost: F });
  for (const stage of [1, 2]) {
    const g = market(false), { s } = g;
    sign(g, { ration: 0 });
    s.neighbors.rank[1] = stage;
    assert(N.accept(g, 1, stage));
    s.civic.goods[1] = s.civic.goods[6] = 0;
    const before = Art.breadline.prepare(s, C.inspect(s), 8);
    assert(C.comfort(g, true));
    assert(Art.breadline.changed(s, before));
    for (let night = 0; night < 2; night++) {
      const report = Art.breadline.prepare(s, C.inspect(s), 8);
      assert.equal(report.served, 0.5);
      assert.equal(report.carts.find((c) => c.cargo?.kind === "food").cargo.total, 0);
      const ledger = next(g);
      assert.equal(ledger.out.happy, 1);
      assert.equal(ledger.ledgers[0].relief, 0.5);
      assert.equal(s.neighbors.progress[1], 0);
      assert.deepEqual(reload(s), s);
    }
  }
});

test("an active comfort drawing pauses nights only, not the expedition or its capped cargo", () => {
  const g = town(), { s } = g, c = s.civic;
  advance(g, 4);
  const pocket = structuredClone(s.stock), cargo = s.company.loot[0];
  const original = structuredClone(c);
  g.designing = true;
  advance(g, 45);
  assert.equal(c.day, 0);
  assert.equal(c.tick, 4);
  assert.equal(c.goods[2], C.room(s));
  assert.deepEqual(c, { ...original, goods: c.goods });
  assert.equal(g.online.delivered[2], C.room(s) - C.openingGoods()[2]);
  assert.equal(s.laps, 49);
  assert(s.stock[0] > pocket[0] && s.company.loot[0] > cargo);
  assert.equal(g.online.runs[0], s.laps);
  assert.equal(g.online.cityDays, 0);
  const resumed = run(1, reload(s));
  assert.equal(resumed.designing, false);
  g.designing = false;
  advance(g, 1);
  advance(resumed, 1);
  assert.equal(c.day, 1);
  assert.equal(c.tick, 0);
  assert.deepEqual(c, resumed.s.civic);
  assert.equal(g.online.cityDays, 1);
});
test("drawing cannot freeze standard, offline or in-dungeon settlement", () => {
  for (const mode of ["standard", "away", "battle"]) {
    const g = town(mode !== "standard");
    g.designing = true;
    if (mode === "battle") assert(g.enter(0));
    advance(g, 2 * C.pace + 1, mode === "away");
    assert.equal(g.s.civic.day, 2);
    assert.equal(g.s.civic.tick, 1);
    assert.equal((mode === "away" ? g.s.offline : g.online).cityDays, 2);
    assert.deepEqual(reload(g.s), g.s);
  }
});
