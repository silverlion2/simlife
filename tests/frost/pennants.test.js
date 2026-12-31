"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = require("../../js/frost/pennants");
const H = require("../../js/frost/quarry");
const Q = require("../../js/frost/company");
const D = require("../../js/frost/dispatches");
const load = (s) => F.load(JSON.stringify(s), s.time);
const state = () => ({ ...F.initial(0), pennants: P.initial() });
function advance(g, n, away = false) {
  assert.equal(g.advance(g.s.time + Math.ceil((n - g.s.tick) * g.period * 1000), away), n);
}

test("standing and single commands do not restart combat or change the knight's temporary orders", () => {
  const s = state();
  s.laps = 4;
  s.tick = P.meet - 1e-6;
  assert.equal(P.active(s), -1);
  assert(P.choose(s, 1));
  assert(P.choose(s, 2, true));
  assert.equal(P.order(s), 1);
  assert.equal(P.active(s), 2);
  assert.equal(s.tick, P.meet - 1e-6);
  s.tick = P.meet;
  assert(P.locked(s));
  assert.equal(P.next(s).offset, 5);
  assert.equal(P.next(s).once, -1);
  assert(P.choose(s, 0, true));
  assert(P.choose(s, 2));
  assert.equal(P.active(s), 2);
  assert.equal(P.order(s), 2);
  assert.equal(P.next(s).id, 0);
  const old = structuredClone(s);
  for (const id of [-2, 3, 1.5, NaN, null, "1", true, {}, []]) assert(!P.choose(s, id));
  assert(!P.choose(s, 2));
  assert(!P.choose(s, 0, true));
  assert(!P.choose(s, 1, 1));
  assert.deepEqual(s, old);
  const next = P.snapshot(s, 0, 1);
  assert.equal(next.once, 0);
  assert.equal(next.locked, null);
  assert.equal(P.snapshot(s, 0, 6).once, -1);
  assert.deepEqual(s, old);
});

test("a captain with no order cannot be paid retroactively, even when a late choice crosses a route boundary", () => {
  const s = state();
  s.laps = 4;
  s.tick = 0.824;
  assert(P.choose(s, 2));
  assert.equal(P.active(s), -1);
  assert.equal(P.tally(s, 0, 1).cloth, 0);
  assert.equal(P.tally(s, 0, 6).cloth, 1);
  assert.equal(P.tally(s, 0, 6).issued, 1);
  assert(P.choose(s, 1, true));
  assert(P.choose(s, -1, true));
  assert.equal(P.next(s).id, 2);
  const game = new F.World(s);
  assert(game.setRoute(2));
  assert.equal(s.tick, 0);
  assert.equal(P.active(s), -1);
  assert.equal(P.next(s).offset, 5);
  assert.equal(P.tally(s, 2, 1).cloth, 0);
});

test("the next quote accounts for the captain still on stage without depositing twice", () => {
  const g = new F.World(F.initial(0)),
    s = g.s;
  advance(g, 4);
  s.pennants.scraps = 1;
  assert(P.choose(s, 0));
  assert.equal(P.preview(s, P.next(s)).cloth, 1);
  assert.equal(g.advance(s.time + Math.ceil(340 * g.period)), 0);
  assert(P.locked(s));
  assert(P.choose(s, 1, true));
  const live = structuredClone(s);
  const quote = P.preview(s, P.next(s));
  assert.equal(quote.cloth, 2);
  assert.equal(quote.bonus, 1);
  assert.deepEqual(s, live);
  advance(g, 5);
  assert.equal(s.pennants.cloth, 1);
  assert.equal(s.pennants.scraps, 2);
  assert.deepEqual(P.preview(s, P.next(s)), quote);
  advance(g, 1);
  assert.equal(s.pennants.cloth, 3);
  assert.equal(s.pennants.scraps, 0);
  assert.deepEqual(load(s), s);
});

test("a single knight can execute all three signals on real contacts, with no phantom turn in a quick bounty", () => {
  const s = state();
  for (const route of [0, 1, 2, 3]) {
    for (const tier of [0, 1, 4]) {
      s.quarry.tier[route] = tier;
      for (const party of [1, 4, 12]) {
        s.party = party;
        for (let j = 0; j < H.cycle; j++) {
          s.laps = 4 + j * 5;
          const plan = H.fight(s, route);
          const before = structuredClone(plan);
          for (const id of [0, 1, 2]) {
            P.choose(s, id);
            const event = P.encounter(s, route, plan);
            assert.equal(event.id, id);
            assert(plan.actors[event.lane] !== undefined);
            assert(
              plan.hits.some((h) => h.at === event.at) ||
                plan.counters.includes(event.at) ||
                plan.hunt?.responses.some((h) => h.at === event.at)
            );
            assert(event.at <= event.finish);
            const win = !tier || plan.hunt.win;
            assert.equal(event.cloth, +win);
            assert.equal(event.matched, Number(win && event.need === id));
            assert.equal(P.encounter(s, route, { ...plan, search: {} }), null);
          }
          assert.deepEqual(plan, before);
        }
      }
    }
  }
});

test("a bounded cycle of orders, substitutions and hunt losses pays exactly the individually seen cargo", () => {
  let won = 0,
    lost = 0;
  for (const route of [0, 1, 2, 3])
    for (const tier of [0, 1, 2, 4]) {
      const s = state();
      s.route = route === 3 ? 0 : route;
      s.tide.sailing = route === 3;
      s.party = [1, 2, 4, 8][route];
      s.quarry.tier[route] = tier;
      s.laps = 4 + route * 5;
      s.pennants.scraps = (route + 2) % 3;
      s.pennants.cloth = route ? 13 : 997;
      P.choose(s, route % 3, true);
      s.tick = 0.44;
      P.choose(s, (route + 1) % 3, true);
      P.choose(s, (route + 2) % 3);
      const sim = structuredClone(s);
      const before = structuredClone(s);
      const n = 241;
      for (let j = 0; j < n; j++) {
        if (sim.laps % 5 === 4) {
          const plan = H.fight(sim, route);
          const row = P.encounter(sim, route, plan);
          assert.equal(row.id, j === 0 ? route % 3 : j === 5 ? (route + 1) % 3 : (route + 2) % 3);
          if (row.win) won++;
          else lost++;
          assert.equal(P.deposit(sim, route, 1).cloth, row.cloth);
        }
        sim.laps++;
      }
      const projected = P.snapshot(s, route, n);
      assert.deepEqual(projected, sim.pennants);
      const batch = { leaders: Math.floor((4 + n) / 5), marks: [0, 0, 0, 0] };
      H.settle(batch, s, route);
      assert.deepEqual(P.tally(s, route, n, batch), P.tally(s, route, n));
      assert.deepEqual(s, before);
      P.deposit(s, route, n, false, batch);
      assert.deepEqual(s.pennants, sim.pennants);
    }
  assert(won > 0 && lost > 0);
});

test("old saves opt out, invalid orders and receipts fail, and reloading never pays a dispatch", () => {
  const legacy = F.initial(0);
  delete legacy.pennants;
  const s = load(legacy);
  assert.deepEqual(s.pennants, P.initial());
  const g = new F.World(s);
  advance(g, 5, true);
  assert.deepEqual(s.pennants, P.initial());
  P.choose(s, 1);
  advance(g, 10, true);
  assert.equal(s.pennants.away.issued, 2);
  assert.equal(s.pennants.away.cloth, 2);
  const restored = new F.World(load(s));
  assert.equal(restored.advance(s.time, true), 0);
  assert.deepEqual(restored.s, s);
  for (const patch of [
    { order: 3 },
    { once: -2 },
    { scraps: 3 },
    { cloth: P.capacity + 1 },
    { locked: 1 },
    { away: {} },
    { away: { ...s.pennants.away, end: 0 } },
    { away: { ...s.pennants.away, cloth: 45 } },
    { away: { ...s.pennants.away, won: 1, cloth: 1 } },
    { away: { ...s.pennants.away, cloth: 0 } },
  ])
    assert.throws(() => load({ ...s, pennants: { ...s.pennants, ...patch } }));
  assert(P.choose(s, -1));
  advance(g, 1, true);
  assert.equal(s.pennants.away, null);
  assert.deepEqual(load(s), s);
});

test("an eight-hour order pays only successful bounties and never consumes scraps in a full store", () => {
  const g = new F.World(F.initial(0)),
    s = g.s;
  s.party = 4;
  assert(H.sign(g, 0, 1));
  advance(g, 5);
  assert(H.sign(g, 0, 2));
  assert(P.choose(s, 0));
  assert(P.choose(s, 1, true));
  const signed = structuredClone(s);
  g.advance(s.time + 8 * 3600000, true);
  const row = s.pennants.away;
  assert(row.won > 0 && row.won < row.issued);
  assert.equal(row.issued, s.offline.hunts);
  assert.equal(row.won, s.offline.catches);
  assert.equal(row.cloth, Math.min(P.capacity, row.won + row.bonus));
  assert.deepEqual(load(s), s);
  const count = 5 * H.cycle * 6;
  for (const room of [0, 1, 2, 3, 8, 31])
    for (const scraps of [0, 1, 2]) {
      const short = structuredClone(signed);
      short.pennants.cloth = P.capacity - room;
      short.pennants.scraps = scraps;
      const batch = new F.World(structuredClone(short));
      advance(batch, count, true);
      assert.deepEqual(load(batch.s), batch.s);
      const once = new F.World(short);
      for (let j = 0; j < count; j += 5) advance(once, 5);
      assert.equal(short.pennants.cloth, P.capacity);
      assert.equal(batch.s.pennants.cloth, short.pennants.cloth);
      assert.equal(batch.s.pennants.scraps, short.pennants.scraps);
      if (!room) assert.equal(short.pennants.scraps, scraps);
      assert.deepEqual({ ...batch.s.pennants.away, end: 0 }, P.online(short));
    }
});

test("real deliveries keep existing rewards, respect rest and capacity, and freeze the signal in each replay", () => {
  const g = new F.World(F.initial(0));
  const s = g.s;
  const clean = new F.World(structuredClone(s));
  s.paused = clean.s.paused = true;
  P.choose(s, 0);
  const waiting = structuredClone(s.pennants);
  for (const game of [g, clean]) {
    assert.equal(game.advance(30000, true), 0);
    game.s.paused = false;
  }
  assert.deepEqual(s.pennants, waiting);
  s.pennants.cloth = 997;
  s.pennants.scraps = 2;
  P.choose(s, 0, true);
  advance(g, 15);
  advance(clean, 15);
  assert.deepEqual(g.online, clean.online);
  assert.equal(P.online(s).cloth, 2);
  assert.equal(s.pennants.cloth, 999);
  assert.equal(s.pennants.scraps, 0);
  const item = D.read(g).latest;
  const replay = (offset) => {
    const row = D.frame(item, offset);
    return P.encounter(row.state, row.state.route, row.plan);
  };
  const shot = replay(4);
  assert.equal(shot.cloth, 2);
  assert.equal(replay(9).cloth, 0);
  assert.equal(replay(3), null);
  P.choose(s, 2);
  s.pennants.cloth -= 4;
  const expected = structuredClone(s);
  g.forecast(0);
  assert.deepEqual(replay(4), shot);
  assert.deepEqual(s, expected);
  assert.deepEqual({ ...s, pennants: null }, { ...clean.s, pennants: null });
});

test("the signed itinerary carries a single override across its legs, with one eight-hour receipt", () => {
  const g = new F.World(F.initial(0));
  const s = g.s;
  assert(
    Q.itinerary.sign(g, 0, [
      [1, 2],
      [2, 3],
      [3, 4],
    ])
  );
  assert.equal(P.next(s).route, 2);
  P.choose(s, 1);
  P.choose(s, 2, true);
  const start = structuredClone(s);
  const n = g.advance(9 * 3600000, true);
  assert.equal(s.offline.seconds, 28800);
  assert.equal(s.offline.legs.length, 4);
  assert.equal(s.pennants.away.issued, Math.floor(n / 5));
  assert.equal(s.pennants.away.cloth, s.pennants.cloth);
  assert.equal(s.pennants.once, -1);
  assert.deepEqual(load(s), s);
  const one = new F.World(start);
  advance(one, 5);
  assert.equal(one.s.pennants.scraps, 1);
  assert.equal(one.s.pennants.once, -1);
  assert.equal(P.next(one.s).route, 0);
  const first = D.crossing(g)[1];
  const row = D.frame(first.item, first.offset);
  assert.equal(P.encounter(row.state, 2, row.plan).id, 2);
});

test("a clock correction can end a second expedition on the previous receipt's stamp", () => {
  const s = state(),
    g = new F.World(s);
  const now = 1777788880000;
  assert(P.choose(s, 0));
  assert(g.advance(now, true) > 100);
  assert(s.pennants.away.issued > 100);
  const restored = F.load(JSON.stringify(s), now - 60000),
    next = new F.World(restored);
  const old = structuredClone(restored.pennants.away);
  assert.equal(next.advance(restored.time, true), 0);
  assert.deepEqual(restored.pennants.away, old);
  assert(next.advance(now, true) > 0);
  assert.equal(restored.offline.end, now);
  assert(restored.offline.leaders > 0);
  assert.equal(restored.pennants.away.issued, restored.offline.leaders);
  assert.deepEqual(load(restored), restored);
});
