"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../../js/frost/civic"),
  F = require("../../js/frost/model");
const { run } = require("./homecoming");
const reload = (s) => F.load(JSON.stringify(s), s.time);
const design = (type, extra = {}) => ({ type, style: 1, skin: 2, turn: 1, ...extra });
function block() {
  const g = run();
  assert(g.build(7, design(10)));
  assert(g.build(8, design(11)));
  return g;
}
function borough() {
  const g = block();
  const s = g.s;
  s.stock.fill(99999);
  for (let i = 1; i < 4; i++) assert(g.upgrade(s.buildings[0]));
  for (const [site, type] of [
    [6, 8],
    [10, 9],
    [5, 12],
    [9, 13],
    [16, 14],
    [1, 2],
    [17, 7],
    [12, 2],
    [15, 3],
    [11, 6],
    [13, 2],
    [2, 2],
    [18, 2],
  ])
    assert(g.build(site, design(type)));
  assert(C.pave(g, 4));
  return g;
}
test("unopened harbor and old saves do not grow a hidden economy", () => {
  const old = F.initial(0);
  delete old.civic;
  const g = run(5, reload(old));
  g.advance(3600000, true);
  assert.deepEqual(g.s.civic, C.initial());
  assert(C.found(g));
  const before = structuredClone(g.s);
  assert(!C.found(g));
  assert(!g.build(0, design(10)));
  assert(!g.build(8, design(15)));
  assert.deepEqual(before, g.s);
  assert.deepEqual(reload(g.s), g.s);
});
test("the original level-one lots can serve the first home, even without a previous arena win", () => {
  const g = block(),
    s = g.s;
  const { service, carriers } = C.inspect(s);
  assert.equal(service.water[4].site, 8);
  assert.equal(service.market[4].site, 7);
  assert.equal(service.market[4].cost, 12);
  assert(carriers.some((r) => r.kind === "food" && r.from === 7 && r.to === 4));
  g.advance(200000);
  assert.equal(C.band(s.buildings[2]), 1);
  assert.equal(s.civic.last.happy, 1);
  assert.equal(s.civic.last.tax, 4);
  assert.equal(s.civic.bank, 16);
  const gold = s.stock[4];
  assert.equal(C.collect(g), 16);
  assert.equal(C.collect(g), 0);
  assert.equal(s.stock[4], gold + 16);
});
test("bulk, offline and tick-by-tick shipments agree and do not relabel cargo on route switch", () => {
  const g = borough(),
    b = run(1, structuredClone(g.s)),
    bulk = run(1, structuredClone(g.s));
  const c = g.s.civic;
  const arrive = (route, n) => {
    for (const k of [g, b]) k.setRoute(route);
    assert.equal(g.advance(g.s.time + Math.ceil(1000 * n * g.period), true), n);
    for (let j = 0; j < n; j++) assert.equal(b.advance(b.s.time + Math.ceil(1000 * b.period)), 1);
    assert.deepEqual(g.s.civic, b.s.civic);
    assert.deepEqual(g.s.buildings, b.s.buildings);
    assert.deepEqual(g.s, reload(g.s));
  };
  const before = c.goods.slice();
  arrive(0, 2);
  arrive(1, 2);
  assert.equal(c.goods[2], before[2] + 2);
  assert.equal(c.goods[4], before[4] + 2);
  const check = structuredClone(g.s),
    expected = C.forecast(g.s, 1);
  assert.deepEqual(check, g.s);
  arrive(1, 1);
  assert.deepEqual(c, expected.next.civic);
  assert.deepEqual(g.s.buildings, expected.next.buildings);
  for (let i = 0; i < 6; i++) arrive(i % 4, 21 + i * 17);
  const t = bulk.s.time;
  const runs = bulk.advance(t + 9 * 3600 * 1000, true);
  assert.equal(runs, Math.floor(28800 / bulk.period));
  assert.equal(bulk.s.civic.day, Math.floor(runs / 5));
  bulk.s.paused = true;
  const prior = structuredClone(bulk.s.civic);
  assert.equal(bulk.advance(bulk.s.time + 999999), 0);
  assert.deepEqual(bulk.s.civic, prior);
});
test("shortest paths cross at corners, paving changes service radius and stays with the street after a swap", () => {
  const g = block(),
    s = g.s;
  const old = C.inspect(s);
  assert.equal(old.service.water[3].site, 0, "served by the small well before paving");
  assert.equal(old.roads.cost[8][3], 12);
  s.stock.fill(10000);
  assert(C.pave(g, 8));
  assert(C.pave(g, 7));
  assert(!C.pave(g, 8));
  assert(!C.pave(g, 9));
  const applied = C.inspect(s);
  assert.equal(applied.roads.cost[8][3], 7);
  assert.equal(applied.service.water[3].site, 8);
  for (let a = 0; a < 20; a++)
    for (let b = 0; b < 20; b++) {
      const route = applied.roads.route(a, b),
        path = C.path(route);
      assert.equal(route[0], a);
      assert.equal(route.at(-1), b);
      assert.equal(new Set(route).size, route.length);
      assert.deepEqual(path[0], C.curb(a));
      assert.deepEqual(path.at(-1), C.curb(b));
      assert.equal(applied.roads.cost[a][b], applied.roads.cost[b][a]);
      for (let i = 1; i < path.length; i++)
        assert(path[i].x === path[i - 1].x || path[i].z === path[i - 1].z);
    }
  C.advance(s, 0, 25);
  const points = s.buildings[2].standing;
  assert(g.relocate(4, 8));
  assert.equal(s.buildings[2].standing, points);
  assert.equal(s.civic.paving[4], 0);
  assert.equal(s.civic.paving[8], 1);
});
test("water, deliveries, cloth, pottery, spices and a pleasant street earn a merchant manor. Famine affects tenants, never deletes the home", () => {
  const g = block(),
    s = g.s,
    c = s.civic,
    house = s.buildings[2];
  c.goods.fill(23);
  C.advance(s, 0, 60);
  assert.equal(house.standing, 8);
  assert.equal(C.band(house), 2);
  assert(C.pave(g, 4));
  C.advance(s, 0, 25);
  assert.equal(C.band(house), 3);
  assert.equal(C.roster(s).guests, 3);
  assert(C.staff(g, 8, 0));
  C.advance(s, 0, 50);
  assert.equal(house.standing, 0);
  assert.equal(house.level, 1);
  assert.equal(g.population, 8);
  assert.equal(c.last.thirsty, 1);
  assert.equal(s.buildings.length, 5);
  assert(!C.staff(g, 3, 0));
  assert(!C.staff(g, 4, 2));
  assert(!C.staff(g, 99, 1));
});
test("a day pays harvest once and workshop batches require both inputs and shelf space", () => {
  const g = borough(),
    s = g.s,
    c = s.civic;
  c.goods.fill(0);
  C.advance(s, 0, 4);
  assert.equal(c.day, 0);
  assert.equal(c.goods[0], 0);
  C.advance(s, 0, 1);
  assert.equal(c.last.harvest[1], 3);
  assert.equal(c.last.used[0], 2);
  assert.equal(c.goods[0], 2);
  assert.equal(c.last.harvest[3], 2);
  assert.equal(c.last.harvest[5], 0);
  c.goods[5] = C.room(s);
  C.advance(s, 1, 5);
  assert.equal(c.last.used[4], 0);
  assert.equal(c.goods[4], 5);
  assert.equal(c.last.sold[5], 5);
  assert.equal(c.last.sales, 5 * C.quote(c, 5).sell);
  assert.equal(c.goods[5], C.room(s) - 5);
  assert(C.staff(g, 6, 0));
  assert(C.staff(g, 10, 0));
  C.advance(s, 0, 10);
  assert.equal(c.last.harvest[0], 0);
  assert.equal(c.last.harvest[1], 0);
});

test("tax policy, festivals and commercial prestige buy city works only with actual delivery", () => {
  const g = borough(),
    s = g.s,
    c = s.civic;
  c.goods.fill(45);
  assert(C.setTax(g, 0));
  assert(!C.setTax(g, 3));
  assert(C.celebrate(g));
  assert(!C.celebrate(g));
  assert.equal(c.festival, 4);
  assert(!C.construct(g, 2));
  assert(!C.construct(g, 3));
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const order = C.order(s, j);
      assert(order.ready);
      const old = structuredClone(c);
      assert(!C.fulfill(g, j, order.id + 1));
      assert.deepEqual(old, c);
      assert(C.fulfill(g, j, order.id));
      assert.equal(c.bank, old.bank + order.payout);
      assert(!C.fulfill(g, j, order.id));
    }
  assert.equal(c.seals, 24);
  const prices = C.quote(c, 5);
  for (const i of [0, 1, 2]) {
    assert(C.construct(g, i));
    assert(!C.construct(g, i));
  }
  assert(C.quote(c, 5).sell > prices.sell);
  assert.equal(c.seals, 5);
  assert.equal(C.inspect(s).service.water[4].range, 12);
  assert.deepEqual(reload(s), s);
});
test("real purchases cap inventory and balances, require a staffed market and reject expired prices", () => {
  const g = block(),
    s = g.s,
    c = s.civic;
  const now = C.quote(c, 3);
  assert(C.trade(g, 3, 1, now.buy));
  assert(!C.trade(g, 3, -1, now.buy));
  assert(!C.trade(g, 3, 1, now.buy - 1));
  assert(!C.trade(g, 3, 42, now.buy));
  assert(C.trade(g, 3, -1, now.sell));
  c.day = 15;
  assert(!C.trade(g, 3, 1, now.buy));
  s.stock[4] = 999999999;
  assert(!C.trade(g, 3, -1, C.quote(c, 3).sell));
  c.bank = 10;
  assert.equal(C.collect(g), 0);
  assert.equal(c.bank, 10);
  c.goods[0] = C.room(s);
  assert(!C.trade(g, 0, 1, C.quote(c, 0).buy));
  assert(C.staff(g, 7, 0));
  assert(!C.trade(g, 3, 1, C.quote(c, 3).buy));
  assert(!C.order(s, 1).open);
  assert(!C.order(s, 2).open);
  const before = structuredClone(s);
  assert(!C.fulfill(g, 2, 2));
  assert.deepEqual(before, s);
});
test("rations survive cancel and reload. Successful departures spend once, including ruin exploration", () => {
  for (let i = 0; i < 4; i++) {
    const g = block(),
      s = g.s,
      c = s.civic;
    c.goods.fill(12);
    const old = structuredClone(s),
      base = g.attributes;
    assert(C.pack(g, i));
    assert(!C.pack(g, i));
    assert(C.unpack(g));
    assert(!C.unpack(g));
    assert.deepEqual(old, s);
    assert(C.pack(g, i));
    assert(!g.enter(1));
    assert(!g.explore(0));
    assert.equal(c.packed, i);
    const h = run(3, reload(s));
    h.s.wins[0] = 1;
    assert(i % 2 ? h.explore(0) : h.enter(0));
    assert.equal(h.s.civic.packed, -1);
    assert.equal(h.provision, C.recipes[i]);
    assert.equal(h.h.hp, h.attributes.hp);
    assert.equal(h.attributes.hp, base.hp + (i === 0 ? 60 : 0));
    if (i === 1) assert.equal(h.attributes.armor, base.armor + 32);
    if (i === 2) assert.equal(h.attributes.m.magic, 20);
    if (i === 3) assert(h.cooldown(0) < 0.46);
    assert(!C.pack(h, i));
    assert(!C.unpack(h));
    assert(!C.pave(h, 3));
    assert(!C.setTax(h, 2));
    h.home();
    assert.equal(h.provision, undefined);
    assert.equal(h.attributes.hp, base.hp);
  }
});
test("senior workshops compete for extra shifts without displacing the ironworks", () => {
  const g = block(),
    s = g.s;
  s.stock.fill(999);
  assert(g.upgrade(s.buildings[0]));
  const market = s.buildings[3],
    tower = s.buildings[4];
  assert(g.upgrade(market));
  assert(g.upgrade(tower));
  for (const i of [1, 2, 5]) assert(g.build(i, design(8)));
  assert.equal(C.roster(s).free, 0);
  assert.equal(C.roster(s).level(11), 1);
  assert(C.staff(g, 1, 0));
  assert(C.staff(g, 8, 2));
  assert.equal(C.roster(s).level(11), 2);
  assert.equal(C.roster(s).trades, 2);
  assert(!g.remove(s.buildings[2]));
  assert.deepEqual(s, reload(s));
});
test("save validation rejects invalid quantities, unauthorized unlocks and street metadata", () => {
  const g = block();
  C.advance(g.s, 2, 6);
  for (const damage of [
    (c) => (c.tick = 5),
    (c) => (c.bank = -1),
    (c) => (c.seals = 3.14),
    (c) => (c.tax = 4),
    (c) => (c.paving[1] = 1),
    (c) => c.paving.pop(),
    (c) => (c.goods[3] = 1e7),
    (c) => (c.open = false),
    (c) => (c.packed = null),
    (c) => (c.packed = 4),
    (c) => (c.last.used = []),
    (c) => c.orders.push(1),
    (c) => (c.works[2] = 1),
    (c) => (c.festival = 99),
    (_, b) => (b[3].standing = 10),
    (_, b) => (b[2].standing = -1),
    (_, b) => (b[2].priority = 1),
    (_, b) => (b[3].priority = 3),
  ]) {
    const s = structuredClone(g.s);
    damage(s.civic, s.buildings);
    assert.throws(() => reload(s), /存档/);
  }
  const s = structuredClone(g.s);
  delete s.civic;
  assert.throws(() => reload(s), /存档/);
});

test("a full island can ship a dozen orders, fund all landmarks and maintain a food supply", () => {
  const { metropolis } = require("./metropolis");
  const g = metropolis(),
    s = g.s,
    c = s.civic;
  assert.equal(s.buildings.length, 19);
  assert.deepEqual(c.works, [1, 1, 1]);
  assert.deepEqual(c.orders, [4, 4, 4]);
  assert.equal(c.festival, 6);
  assert.equal(C.inspect(s).team.housing.filter((b) => C.band(b) === 3).length, 3);
  const before = JSON.stringify(s);
  for (let i = 0; i < 4; i++) {
    const batch = g.forecast(i);
    assert.equal(JSON.stringify(s), before);
    const copy = new F.World(reload(s));
    copy.setRoute(i);
    copy.advance(s.time + 3600000);
    assert.deepEqual(copy.online, batch);
    assert.equal(copy.s.civic.day - c.day, batch.cityDays);
    assert.equal(copy.s.civic.bank - c.bank, batch.revenue);
  }
});
test("town deliveries appear exactly once in offline and combat receipts", () => {
  const g = block(),
    s = g.s;
  assert(g.enter(0));
  const count = g.advance(s.time + 70000, true);
  assert(count > 4);
  assert.equal(s.offline.delivered[2], count);
  assert.equal(s.offline.cityDays, Math.floor(count / 5));
  assert.equal(s.offline.revenue, s.civic.bank);
  assert.deepEqual(s.offline.delivered, g.support.delivered);
  assert.deepEqual(reload(s), s);
  const old = structuredClone(s);
  for (const k of ["delivered", "cityDays", "revenue"]) delete old.offline[k];
  assert.equal(reload(old).offline.cityDays, 0);
  const broken = structuredClone(s);
  broken.offline.delivered[3] = 1;
  assert.throws(() => reload(broken), /存档/);
});

test("the baked harbour matches a new save and only a visible change invalidates the scene", () => {
  const harbor = require("../../js/frost/harbor-pass");
  const H = require("../../js/frost/heraldry");
  const s = F.initial(1);
  const expected = harbor.design;
  assert.equal(C.panorama(s), expected, "run npm run build:frost:harbor when the starter scene changes");
  assert.equal(C.panorama(reload(s)), expected);
  s.stock[0] += 10;
  s.bastion.device = H.encode({ ...H.initial(), apply: H.cloth | H.shield });
  assert.equal(C.panorama(s), expected);
  s.bastion.device = H.encode({ ...H.initial(), apply: H.gate });
  assert.notEqual(C.panorama(s), expected);
  s.bastion.device = 0;
  assert.equal(C.panorama(s), expected);
  s.buildings.push({ site: 7, type: 3, style: 1, level: 1, skin: 1, turn: 0 });
  assert.notEqual(C.panorama(s), expected);
});

test("a software first frame anticipates only an imminent seasonal or festival boundary",()=>{
 const s=F.initial(0), c=s.civic;
 assert(!C.changing(s,5));
 Object.assign(c,{open:true,day:C.quarter-1,tick:C.pace-1});
 const before=structuredClone(s);
 assert(C.changing(s,7.58));
 assert(!C.changing(s,11));
 assert(!C.changing(s,NaN));
 assert(!C.changing({...s,paused:true},7.58));
 assert.deepEqual(s,before);
 c.tick--;
 assert(!C.changing(s,5));
 s.tick=.42;
 assert(C.changing(s,5));
 c.day++;
 assert(!C.changing(s,5));
 c.festival=1;
 assert(C.changing(s,5));
 c.festival=2;
 assert(!C.changing(s,5));
});
