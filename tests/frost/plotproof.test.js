"use strict";
// The street receipt is a forecast, not a transaction. Check both against
// earned saves, with the actual work teams, party route and city ledger.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  A = require("../../js/frost/atelier"),
  I = require("../../js/frost/itinerary"),
  P = require("../../js/frost/plotproof"),
  B = require("../../js/frost/borough"),
  Watch = require("../../js/frost/watch");
const { metropolis } = require("./metropolis");
const fresh = () => new F.World(F.initial(0));
const reload = (s) => F.load(JSON.stringify(s), s.time);
const plot = (g, i) => g.s.buildings.find((b) => b.site === i);
const plan = (t) => ({ type: t, style: 2, turn: 3, skin: F.plans[t].roof, ornament: 2 });
const net = (a, b) => a.map((n, i) => n - (b[i] || 0));
let city;
function full() {
  if (!city) {
    const g = metropolis();
    assert(C.develop(g, B.quote(g.s, B.quarter())));
    city = structuredClone(g.s);
  }
  return new F.World(structuredClone(city));
}
function receipts(g, nights, away = false) {
  for (let i = 0; i < nights; i++) {
    const dt = Math.ceil(g.period * (1 - g.s.tick) * 1000);
    assert.equal(g.advance(g.s.time + dt, away), 1);
  }
}
function unchanged(g, before) {
  assert.deepEqual(g.s, before);
  assert.deepEqual(reload(g.s), g.s);
}
function validate(g, p) {
  assert.deepEqual(g.yield, p.after.gross);
  assert.deepEqual(g.shipment(F.route(g.s), 1).cargo, p.after.received);
  assert.deepEqual(F.district(g.s.buildings).links, p.after.links);
  assert.equal(g.period, p.after.period);
  for (const key of ["hp", "attack", "crit", "pots"]) {
    assert.equal(g.attributes[key], p.after[key]);
    assert.equal(g.attributes[key] - p.before[key], p.delta[key]);
  }
  const c = g.s.civic, day = p.after.office;
  if (!day) return;
  const cash = c.bank, stock = c.goods.slice();
  receipts(g, day.remaining);
  assert.equal(c.day, day.day);
  assert.equal(c.bank - cash, day.bank);
  assert.deepEqual(c.goods, day.stock);
  assert.deepEqual(net(c.goods, stock), day.goods);
  assert.deepEqual(c.last.harvest, day.harvest);
  assert.equal(c.last.happy, day.happy);
  assert.equal(c.last.served, day.served);
  assert.deepEqual(reload(g.s), g.s);
}

test("the first mine can move between both starter plots without discarding a single cut or charging twice", () => {
  const g = fresh(), before = structuredClone(g.s), d = A.open(g, 8, plan(4));
  assert.deepEqual(P.sites(g, true), [7, 8]);
  assert.equal(P.next(g, 7, -1, true), 8);
  assert.equal(P.next(g, 8, 1, true), 7);
  const a = P.quote(g, 8, 8, 4), b = P.quote(g, 8, 7, 4);
  assert.deepEqual(a.delta.gross, [0, 3, 0, 0, 0]);
  assert.deepEqual(b.delta.gross, [0, 5, 0, 0, 0]);
  assert.deepEqual(b.delta.trade, [0, 2, 0, 0, 0]);
  assert.deepEqual(b.here.links, [{ from: 7, to: 3, resource: 1, amount: 2 }]);
  assert.deepEqual(a.here.homes, [4]);
  assert.deepEqual(b.here.homes, []);
  assert(!a.after.office && !b.after.office);
  assert(A.change(d, "turn", 1));
  assert(A.change(d, 2, 1));
  for (let i = 0; i < 7; i++) assert(A.place(d, i % 2 ? 8 : 7));
  assert.equal(d.site, 7);
  assert.equal(A.model(d).site, 7);
  assert(A.undo(d));
  assert.equal(A.model(d).turn, 0);
  assert(!A.model(d).joinery);
  assert(A.undo(d, true));
  assert.deepEqual(A.model(d).joinery, [0, 0, 1, 0, 0]);
  assert(!P.upgrade(g, b, true));
  unchanged(g, before);
  assert(A.commit(g, d));
  assert(!A.commit(g, d));
  assert(!A.place(d, 8));
  assert.deepEqual(g.s.stock, net(before.stock, b.price));
  assert.deepEqual(plot(g, 7).joinery, [0, 0, 1, 0, 0]);
  validate(g, b);
  assert.deepEqual(reload(g.s), g.s);
});

test("arrow navigation follows street rows, skipping the city gate, occupied and sealed lots", () => {
  const g = fresh(), town = full();
  assert.equal(P.step(g, 7, "ArrowLeft", true), 8);
  assert.equal(P.step(g, 8, "ArrowUp", true), 8);
  assert.equal(P.step(g, 7, "ArrowRight", true), 8);
  assert.equal(P.step(g, 7, "ArrowUp", false), 3);
  assert.equal(P.step(g, 3, "ArrowUp", false), 0);
  assert.equal(P.step(g, 0, "ArrowUp", false), 7);
  assert.equal(P.step(g, 0, "ArrowLeft", true), 0);
  assert.equal(P.step(g, 8, "Enter", true), 8);
  assert(g.relocate(0, 7));
  assert.equal(P.step(g, 0, "ArrowDown", true), 8);
  assert.equal(P.step(g, 8, "ArrowUp", true), 0);
  assert.equal(P.step(town, 4, "ArrowUp", false), 2);
  assert.equal(P.step(town, 13, "ArrowUp", false), 17);
  const order = [13, 11, 12, 14, 1, 0, 2, 5, 3, 4, 6, 9, 7, 8, 10, 17, 15, 16, 18];
  order.forEach((a, i) => {
    const b = order[(i + 1) % order.length];
    assert.equal(P.step(town, a, "ArrowRight", false), b);
    assert.equal(P.step(town, b, "ArrowLeft", false), a);
  });
});

test("gold bars signal real contracts including parcel zero, swaps, competing neighbors and locked lots", () => {
  const g = fresh();
  assert(g.relocate(0, 7));
  const mine = P.quote(g, 8, 8, 4);
  assert.deepEqual(P.offers(g, mine), new Map([[0, { amount: 2, resource: 1 }]]));
  assert.equal(P.offers(g, P.quote(g, 8, 0, 4)).size, 0);
  for (const town of [g, full()]) {
    const before = structuredClone(town.s);
    for (const from of P.sites(town, false)) {
      const type = plot(town, from) ? undefined : 4;
      const q = P.quote(town, from, from, type);
      assert(q);
      const expected = new Map();
      for (let to = 0; to < F.plots.length; to++) {
        if (to === from) continue;
        const links = P.quote(town, from, to, type)?.here.links;
        if (links?.length) expected.set(to, {
          amount: links.reduce((n, k) => n + k.amount, 0),
          resource: links[0].resource,
        });
      }
      assert.deepEqual(P.offers(town, q), expected);
    }
    unchanged(town, before);
  }
});

test("locked parcels, occupied parcels, foreign saves and renovations cannot acquire transfer rights", () => {
  const g = fresh(), before = structuredClone(g.s), d = A.open(g, 8, plan(5));
  for (const n of [-1, NaN, null, "7", 2.5, 19, 15, 13, 3, 4, 0, 1]) {
    assert(!A.place(d, n));
    assert.equal(P.quote(g, 8, n, 5), null);
  }
  assert.equal(P.quote(g, 3, 8, 5), null);
  assert.equal(P.quote(g, 8), null);
  for (const n of [0, 15, -1, NaN, "3"]) assert.equal(P.quote(g, 8, 7, n), null);
  assert(!A.place(A.open(g, 3), 7));
  const old = g.s;
  g.s = reload(g.s);
  assert(!A.place(d, 7));
  assert(!A.commit(g, d));
  unchanged(g, before);
  g.s = old;
  assert(A.place(d, 7));
  assert(g.build(7, plan(2)));
  assert(!A.commit(g, d));
  assert.equal(plot(g, 7).type, 2);
});

test("opening is previewed without issuing the opening goods. Net is the first actual five-victory city day", () => {
  for (let t = 8; t < F.plans.length; t++) {
    const g = fresh(), before = structuredClone(g.s);
    const p = P.quote(g, 7, 8, t);
    assert(p.opens && !p.before.office);
    assert.equal(p.after.office.remaining, C.pace);
    assert.deepEqual(p.delta.office.goods, net(p.after.office.stock, C.openingGoods()));
    unchanged(g, before);
    const d = A.open(g, 7, plan(t));
    assert(A.place(d, 8));
    if (!p.can) {
      assert(p.short.some(Boolean));
      assert(!A.commit(g, d));
      unchanged(g, before);
      continue;
    }
    assert(A.commit(g, d));
    assert.deepEqual(g.s.civic.goods, C.openingGoods());
    validate(g, p);
    const next = P.quote(g, 7, 7, 10);
    assert(!next.opens);
    assert.deepEqual(next.before.office.goods, P.quote(g, 8).before.office.goods);
  }
});

test("upgrade rechecks its actual owner, actual target, current hall and the original cost", () => {
  const g = full(), before = structuredClone(g.s), active = plot(g, 4);
  const q = P.quote(g, 4, 3);
  assert(q.can && q.move && q.swap && !q.opens);
  assert(!P.upgrade(g, q));
  assert(!P.upgrade(g, q, "true"));
  assert(!P.upgrade(full(), q, true));
  assert(!P.upgrade(g, { ...q }, true));
  g.s = reload(g.s);
  assert(!P.upgrade(g, q, true));
  unchanged(g, before);
  const again = P.quote(g, 4, 3);
  const item = plot(g, 3);
  g.s.buildings[g.s.buildings.indexOf(item)] = { ...item };
  assert(!P.upgrade(g, again, true));
  unchanged(g, before);
  const short = P.quote(g, 4, 3);
  g.s.stock[0] = 0;
  const guarded = structuredClone(g.s);
  assert(!P.upgrade(g, short, true));
  unchanged(g, guarded);
  assert.equal(plot(g, 4).level, active.level);
  const starter = fresh();
  assert.equal(P.quote(starter, 4).hall, 2);
  assert(!P.upgrade(starter, P.quote(starter, 4)));
  assert.equal(P.quote(starter, 0).short[3], 1);
  assert(!P.upgrade(starter, P.quote(starter, 0)));
});

test("an old residence keeps its standing, pending alarm and previous remodel through a confirmed exchange", () => {
  const g = full(), house = plot(g, 4), other = plot(g, 3);
  assert(Watch.charter(g, -1));
  // A pending closure is house state. Its crew's post is lot state.
  house.risk = [0, 0, 100];
  assert.deepEqual(reload(g.s), g.s);
  const draft = A.open(g, house.site), old = structuredClone(house);
  assert(A.change(draft, 3, 2));
  assert(A.change(draft, "turn", -1));
  assert(A.commit(g, draft));
  const before = structuredClone(g.s);
  const q = P.quote(g, 4, 3), cost = g.upgradeCost(house);
  q.price.fill(0);
  q.b.joinery.fill(0);
  q.b.level = 1;
  q.swap.site = 18;
  q.to = 13;
  q.before.office.team.housing[0].standing = 0;
  q.buildings.length = 0;
  unchanged(g, before);
  assert(P.upgrade(g, q, true));
  assert(!P.upgrade(g, q, true));
  assert.equal(house, plot(g, 3));
  assert.equal(other, plot(g, 4));
  assert.deepEqual(g.s.stock, net(before.stock, cost));
  assert.deepEqual(plot(g, 3), {
    ...before.buildings.find((b) => b.site === 4),
    level: old.level + 1, site: 3,
  });
  assert.deepEqual(plot(g, 4), { ...before.buildings.find((b) => b.site === 3), site: 4 });
  const reopened = A.open(g, 3);
  assert(A.reset(reopened, true));
  assert(A.matches(A.model(reopened), old));
  assert.deepEqual(reload(g.s), g.s);
});


test("all four real neighbour contracts use the lower level and the strongest acceptable partner", () => {
  for (const { producer, partner, resource, rate } of F.trades) {
    const g = full();
    // Free three contiguous inner lots and keep the non-demolishable
    // partner by moving it to the north end of the block.
    const anchor = g.s.buildings.find((b) => b.type === partner);
    if (anchor.site !== 0) assert(g.relocate(anchor.site, 0));
    for (const site of [3, 7]) {
      const b = plot(g, site);
      if (b?.type === 0 || (b?.type === 1 && g.count(1) === b.level)) {
        assert(g.relocate(site, 18));
      }
      assert(g.remove(plot(g, site)));
    }
    const q = P.quote(g, 7, 3, producer);
    assert(q.can);
    assert(q.here.links.some((k) => k.from === 3 && k.to === 0 && k.resource === resource && k.amount === rate));
    assert(g.build(3, plan(producer)));
    validate(g, q);
    if (partner) {
      assert(g.build(7, plan(partner)));
      const contract = F.district(g.s.buildings).links.find((k) => k.from === 3);
      assert.equal(contract.to, 0);
    }
    const upgrade = P.quote(g, 3);
    assert(P.upgrade(g, upgrade));
    const signed = F.district(g.s.buildings).links.find((k) => k.from === 3);
    assert.equal(signed.amount, Math.min(plot(g, 0).level, 2) * rate);
    validate(g, upgrade);
  }
});

test("the full port projects one real city day through short shifts, a festival and an interrupted itinerary", () => {
  for (const [source, target] of [[8, 1], [7, 3], [6, 4], [9, 5], [14, 6], [10, 18], [2, 0]]) {
    const g = full(), s = g.s;
    assert(Watch.charter(g, -1));
    assert(C.staff(g, 7, 0));
    assert(C.staff(g, 8, 2));
    assert(I.sign(g, 0, [[1, 1], [2, 1], [3, 1]]));
    g.advance(s.time + Math.round(g.period * 400));
    assert(s.tick > 0.38 && s.tick < 0.42);
    const old = structuredClone(s);
    const q = P.quote(g, source, target);
    assert(q?.can && q.swap && q.move);
    const unchangedWorld = new F.World(reload(s));
    const unbuiltStock = s.civic.goods.slice();
    const unbuiltBank = s.civic.bank;
    receipts(unchangedWorld, C.pace - s.civic.tick, true);
    unchanged(g, old);
    assert(P.upgrade(g, q, true));
    validate(g, q);
    assert.deepEqual(q.delta.office.goods, net(s.civic.goods, unchangedWorld.s.civic.goods));
    assert.equal(q.delta.office.bank, s.civic.bank - unchangedWorld.s.civic.bank);
    assert.equal(q.before.office.bank, unchangedWorld.s.civic.bank - unbuiltBank);
    assert.deepEqual(q.before.office.goods, net(unchangedWorld.s.civic.goods, unbuiltStock));
  }
});

test("the receipt follows both original households through their swap, including roads and mains", () => {
  const g = full(), s = g.s;
  const families = s.buildings.filter((b) => b.type === 2);
  const before = C.inspect(s).service.amenities;
  const start = families.map((b) => ({ from: b.site, was: before[b.site].score }));
  const q = P.quote(g, 4, 2);
  assert(q.can && q.swap.type === 2 && q.b.type === 2);
  assert(q.housing.some((e) => e.change < 0));
  assert(q.housing.some((e) => e.change > 0));
  assert(P.upgrade(g, q, true));
  const current = C.inspect(s).service.amenities;
  const expected = families.flatMap((b, i) => {
    const to = b.site, now = current[to].score;
    const change = now - start[i].was;
    return change ? [{ ...start[i], to, now, change }] : [];
  });
  assert.deepEqual(q.housing, expected);
  assert.equal(q.here.score, current[2].score);
  validate(g, q);
});

test("a closed historical market, shortage of workers and full inventory never create a partial purchase", () => {
  const source = fresh().s;
  delete source.civic.watch;
  delete source.civic.south;
  delete source.civic.convoy;
  const g = new F.World(reload(source));
  assert(P.quote(g, 7, 8, 8).opens);
  // A shortage is a hard block even when all assets can be afforded.
  const crowded = full();
  for (const site of [2, 15, 11]) assert(crowded.remove(plot(crowded, site)));
  const empty = P.sites(crowded, true);
  assert(crowded.population === crowded.workers && empty.length);
  const lack = P.quote(crowded, empty[0], empty[0], 9);
  assert.equal(lack.hands, 2);
  assert(!lack.can);
  const before = structuredClone(crowded.s);
  assert(!A.commit(crowded, A.open(crowded, empty[0], plan(9))));
  unchanged(crowded, before);

  // The mine price frees ten iron slots. At the old storage limit this can
  // clip a supply even if the party would normally produce the full amount.
  g.s.stock[1] = 999999999;
  g.setRoute(1);
  const q = P.quote(g, 8, 7, 4);
  assert.equal(q.delta.gross[1], 5);
  assert.equal(q.after.received[1], 10);
  assert(q.delta.received[1] < q.delta.gross[1]);
  assert(g.build(7, plan(4)));
  validate(g, q);
});

test("barracks, clock and apothecary use equipped hero values, including the crit ceiling", () => {
  for (const [site, type] of [[14, 6], [12, 7], [16, 5]]) {
    const g = full(), building = plot(g, site);
    assert.equal(building.type, type);
    if (type === 7) {
      // Model an old account with enough clocks to hit the global 80% cap.
      for (const t of [1, 2, 3, 5]) Object.assign(plot(g, t), { type: 7, level: 4 });
      assert.equal(g.attributes.crit, 0.8);
    }
    const q = P.quote(g, site);
    assert(q.can);
    if (type === 7) {
      assert(q.delta.hp > 0);
      assert.equal(q.delta.crit, 0);
    } else if (type === 6) {
      assert(q.delta.attack > 0);
      assert(q.delta.period < 0);
    } else assert.equal(q.delta.pots, 1);
    assert(P.upgrade(g, q));
    for (const k of ["hp", "attack", "crit", "pots"]) assert.equal(g.attributes[k], q.after[k]);
  }
});
