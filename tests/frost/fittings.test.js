"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const F = require("../../js/frost/model");
const H = require("../../js/frost/hallmark");
const I = require("../../js/frost/impact");
const K = require("../../js/frost/kits");
const L = require("../../js/frost/livery");
const T = require("../../js/frost/fittings");
const { piece, locker } = require("./fittings-fixture");
const fresh = () => new F.World(F.initial(1));
const round = (s) => F.load(JSON.stringify(s), s.time);
const stock = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
const outside = (s) => {
  const { equip, bag, kits, ...other } = structuredClone(s);
  delete kits.chest;
  return { ...other, kits };
};
const trial = (g, settings = {}) => T.design(g, { family: 1, target: 2, ...settings });

test("a fresh or migrated hero can learn every source without receiving an item, win or commission", () => {
  const legacy = F.initial(1);
  legacy.equip.length = 4;
  delete legacy.arsenal;
  delete legacy.kits;
  for (const s of [F.initial(1), round(legacy)]) {
    const g = new F.World(s);
    const initial = structuredClone(s);
    for (let family = 1; family <= 4; family++) {
      const q = trial(g, { family });
      assert.equal(q.available.count, 0);
      assert.equal(q.available.next, 2);
      assert.equal(q.counted, 0);
      assert.equal(q.maximum, 0);
      assert.deepEqual(q.changes, []);
      assert.equal(T.apply(g, q), null);
      const r = T.route(g, q);
      assert.equal(r.zone, family - 1);
      assert.equal(r.slot, 0);
      assert.equal(r.open, false);
      assert.equal(r.available, family === 1);
      assert.equal(r.fee, H.fee(r.zone));
      assert.deepEqual(r.cost, A.craftCost(family));
    }
    assert.deepEqual(s, initial);
    assert.deepEqual(round(s), s);
  }
});

test("distinct coverage excludes duplicate parts and counts the private locker", () => {
  const g = fresh(),
    s = g.s;
  s.equip[9] = piece(9);
  s.bag.push(piece(3), piece(3, 1, 5), piece(9), piece(0, 2));
  s.kits.chest.push(piece(9), piece(9), piece(3), piece(5));
  const info = T.stock(s, 1);
  assert.deepEqual(info.held, [1, 3, 4]);
  assert.deepEqual(info.slots[3], [0, 2, 1]);
  assert.deepEqual(info.slots[9], [1, 1, 2]);
  assert.equal(info.count, 3);
  assert.equal(info.next, 2);
  const q = trial(g, { target: 6 });
  assert.equal(q.counted, 3);
  assert.equal(q.maximum, 3);
  assert.equal(q.after.counts[1], 3);
  assert.deepEqual(
    q.selected.filter((v) => v.family === 1).map((v) => v.slot),
    [3, 5, 9],
  );
  assert.equal(T.stock(s, 0), null);
  assert.equal(T.stock(s, 5), null);
});

test("a measured pair changes the set threshold together and reads every unchanged part", () => {
  const g = fresh(),
    s = g.s;
  s.equip[1] = piece(1, 2, 9);
  s.equip[3] = piece(3, 2, 2);
  s.equip[4] = piece(4, 2, 11);
  s.equip[7] = piece(7, 2, 8);
  s.equip[11] = piece(11, 3, 8);
  s.bag.push(piece(1, 3, 4));
  s.kits.chest.push(piece(3, 3, 7));
  const initial = structuredClone(s);
  const q = trial(g, { family: 3, target: 4, focus: 1, zone: 1 });
  assert.deepEqual(s, initial);
  assert.deepEqual(q.before, g.attributes);
  assert.equal(q.counted, 3);
  assert.equal(q.after.counts[2], 2);
  assert(q.effects.some((x) => !x.positive && x.text.includes("赤炉誓火 4 件")));
  assert(q.effects.some((x) => x.positive && x.text.includes("霜庭残卷 2 件")));
  const expect = s.equip.slice();
  expect[1] = s.bag[0];
  expect[3] = s.kits.chest[0];
  assert.deepEqual(q.after, g.assess(expect));
  assert.deepEqual(q.scores, T.scenario(s, 1).metrics(q.after));
  for (const row of q.selected) assert.equal(row.item, expect[row.slot]);
  const one = T.compareOne(g, q, q.worn[3]);
  expect[3] = s.equip[3];
  assert.deepEqual(one.after, g.assess(expect));
  assert.equal(one.after.counts[2], 3);
  assert.equal(one.after.counts[3], 2);
  assert.equal(one.equip[1], s.bag[0]);
  assert.deepEqual(s, initial);
  const ticket = T.apply(g, q);
  assert.equal(ticket.count, 2);
  assert.deepEqual(g.attributes, q.after);
  assert.equal(g.h.hp, q.after.hp);
  assert.equal(T.apply(g, q), null);
  assert.deepEqual(round(s), s);
  assert(T.undo(g, ticket));
  assert.deepEqual(s, initial);
  assert.equal(T.undo(g, ticket), false);
  assert.equal(T.apply(g, q), null);
});

test("a manual adjustment compares only that slot, locks the chosen physical part and can mix other sets", () => {
  const g = fresh(),
    s = g.s;
  s.bag.push(piece(0, 1, 4), piece(0, 2, 12), piece(1), piece(2));
  s.kits.chest.push(piece(0, 1, 1));
  const q = trial(g);
  const wanted = q.bySlot[0][2];
  const pins = T.choice(q, wanted);
  assert.equal(pins[0], wanted.id);
  const mixed = trial(g, { pins, focus: 2 });
  assert.equal(mixed.selected[0].item, wanted.item);
  assert.equal(mixed.counted, 2);
  assert.equal(mixed.held, 1);
  const keep = trial(g, { pins: T.choice(mixed, mixed.worn[0]) });
  assert.equal(keep.selected[0].item, s.equip[0]);
  assert.equal(keep.held, 1);
  assert.equal(keep.after.counts[1], 2);
  assert.equal(T.choice(keep, wanted), null);
  assert.equal(T.compareOne(g, keep, wanted), null);
  const single = T.compareOne(g, keep, keep.bySlot[0][2]);
  assert.equal(single.after.counts[2], 1);
  for (let i = 1; i < 12; i++) assert.equal(single.equip[i], keep.equip[i]);
});

test("pinning sets in sequence can build a genuine 6 + 4 + 2 combination from three stores", () => {
  const g = fresh(),
    s = g.s;
  for (let i = 0; i < 12; i++) {
    const family = i < 6 ? 1 : i < 10 ? 2 : 3;
    const item = piece(i, family, i + 1);
    if (i === 0) s.equip[i] = item;
    else if (i % 2) s.bag.push(item);
    else s.kits.chest.push(item);
  }
  s.kits.chest.push(piece(6, 1, 2), piece(4, 2, 6), piece(7, 3, 1));
  const pins = T.empty();
  const first = trial(g, { target: 6, pins });
  // Specify the precise first six pieces, including the currently worn blade.
  for (let i = 0; i < 6; i++) pins[i] = first.bySlot[i].find((v) => v.family === 1).id;
  const second = trial(g, { family: 2, target: 4, pins, focus: 0 });
  assert.equal(second.after.counts[1], 6);
  assert.equal(second.after.counts[2], 4);
  for (const v of second.selected) if (v.family === 2) pins[v.slot] = v.id;
  const third = trial(g, { family: 3, target: 2, pins, focus: 1 });
  assert.deepEqual(third.after.counts, [0, 6, 4, 2, 0]);
  assert.equal(third.held, 10);
  assert.equal(third.maximum, 2);
  const done = T.apply(g, third);
  assert.equal(done.count, 11);
  assert.deepEqual(g.attributes, third.after);
  assert.deepEqual(
    s.equip.map((x) => x.slot),
    Array.from({ length: 12 }, (_, i) => i),
  );
  assert.deepEqual(round(s), s);
  assert(T.undo(g, done));
});

test("the three estimates refer to the same boss, talent branch, cooldown and elemental mitigation", () => {
  const g = fresh(),
    s = g.s;
  s.discipline.path[2] = 3;
  s.talents = [2, 4, 7, 5];
  s.equip[0] = piece(0, 3, 4);
  s.equip[1] = piece(1, 3, 14);
  s.equip[6] = piece(6, 3, 3);
  s.equip[10] = piece(10, 3, 1);
  s.equip[3] = piece(3, 3, 11);
  s.equip[5] = piece(5, 3, 9);
  const stats = g.assess(s.equip);
  assert.equal(stats.counts[3], 6);
  for (let zone = 0; zone < 5; zone++) {
    const model = T.scenario(s, zone, 3),
      vs = model.metrics(stats);
    assert.equal(model.school, I.typeFor("spell", zone));
    assert.equal(vs[0], A.estimate(stats, D.preview(s), zone, 2).dps);
    const boss = { kind: 2, hp: 100, max: 100 };
    const crit = 1 + stats.crit * (stats.critDamage - 1);
    const raw = [1, 2, 3].map((skill, i) => {
      const foe = i ? boss : { ...boss, stun: 0.6, iceTime: 0.6 };
      const mod = A.factor(stats, zone, foe, [2, 1, 3][i], ["frost", "meteor", "chain"][i]);
      return (
        (stats.attack * D.strength(s, skill) * [1.65, 3.9 * 1.42, 2.5][i] * mod * crit) / g.cooldown(skill)
      );
    });
    assert.equal(vs[1], Math.round(raw.reduce((a, b) => a + b)));
    assert.equal(vs[2], Math.round(stats.hp / (1 - A.mitigation(stats, zone, 3, model.school))));
  }
});

test("the small search checks every feasible alternative against the chosen metric", () => {
  const g = fresh(),
    s = g.s;
  const parts = [0, 1, 6, 8, 10];
  for (const slot of parts) {
    s.bag.push(piece(slot, 1, slot + 8));
    s.kits.chest.push(piece(slot, 1, slot + 27));
  }
  const winners = new Set();
  const score = T.scenario(s, 2).metrics;
  for (const focus of [0, 1, 2]) {
    const q = trial(g, { focus, zone: 2 });
    assert(q.exact);
    assert.equal(q.visits, 40);
    let high = 0;
    for (let i = 0; i < parts.length - 1; i++)
      for (let j = i + 1; j < parts.length; j++)
        for (const left of [s.bag, s.kits.chest])
          for (const right of [s.bag, s.kits.chest]) {
            const load = s.equip.slice();
            load[parts[i]] = left[i];
            load[parts[j]] = right[j];
            high = Math.max(high, score(g.assess(load))[focus]);
          }
    assert.equal(q.scores[focus], high);
    winners.add(q.changes.map((x) => x.id).join());
  }
  assert(winners.size >= 2, "changing the goal must be able to recommend different gear");
});

test("a saved outfit, three talent presets, locked seals, hunt marks and sockets follow the actual items", () => {
  const g = fresh(),
    s = g.s;
  s.equip[0] = piece(0, 2, 2);
  s.equip[0].soul = 2;
  s.heritage.active[0] = 0;
  s.equip[6] = piece(6, 2, 9);
  s.equip[6].locked = true;
  s.equip[6].plus = 3;
  s.wins[0] = 5;
  const trophy = H.sample(piece(0, 1, 4), 0);
  trophy.imprint.huntWin = 4;
  trophy.locked = true;
  s.kits.chest.push(trophy, piece(9, 1, 4), piece(6, 1, 2));
  s.bag.push(piece(1, 1, 2));
  for (let i = 0; i < 3; i++) assert(K.save(g, i, ["莽林", "赤金", "白雪"][i]));
  assert(L.save(g, 0, L.sample(0)));
  assert.deepEqual(round(s), s);
  const before = structuredClone(s),
    others = outside(s),
    originals = stock(s);
  const q = trial(g, { target: 4 });
  assert.equal(q.counted, 4);
  assert.equal(q.changes.filter((row) => row.reserve).length, 2);
  assert(q.effects.some((x) => !x.positive && x.text.includes("魂印 · 回猎")));
  const eq = s.equip.slice(),
    done = T.apply(g, q);
  assert.equal(done.count, 4);
  assert.equal(s.equip[0], trophy);
  assert.equal(s.equip[0].imprint.huntWin, 4);
  assert(s.equip[0].locked);
  assert(s.kits.chest.includes(eq[6]));
  assert(eq[6].locked);
  assert.equal(eq[6].plus, 3);
  for (const slot of [0, 9]) assert(s.bag.includes(eq[slot]));
  for (let i = 0; i < 3; i++) {
    assert.equal(K.hands(s, i).locked, false);
    assert.deepEqual(K.preview(g, i).equip, eq);
  }
  assert.deepEqual(outside(s), others);
  assert.deepEqual(round(s), s);
  assert.equal(new Set(stock(s)).size, originals.length);
  for (const item of originals) assert(stock(s).includes(item));
  assert(T.undo(g, done));
  assert.deepEqual(s, before);
  stock(s).forEach((x, i) => assert.equal(x, originals[i]));
});

test("a full bag cannot strand a combat shortcut in the private locker", () => {
  for (const free of [0, 1, 2]) {
    const g = fresh(),
      s = g.s;
    assert(K.save(g, 2, "风剑"));
    for (let i = 0; i < K.carry - free; i++) s.bag.push(piece(5, 3, i + 1));
    s.kits.chest.push(piece(0), piece(9), piece(1));
    const initial = structuredClone(s);
    const q = trial(g, { target: 4 });
    assert.equal(q.maximum, free + 1);
    assert.equal(q.available.reachable, q.maximum);
    assert.equal(q.blocked, 2 - free);
    assert.equal(q.counted, free + 1);
    assert.equal(q.changes.filter((row) => row.reserve).length, free);
    assert.equal(q.room, free);
    const first = q.bySlot[0][1];
    if (!free) assert.equal(T.choice(q, first), null);
    else {
      const m = trial(g, { pins: T.choice(q, first) });
      assert.equal(!!T.choice(m, m.bySlot[9][1]), free >= 2);
      assert.equal(T.compareOne(g, m, m.bySlot[9][1]).fits, free >= 2);
    }
    assert.deepEqual(s, initial);
    const done = T.apply(g, q);
    assert(done);
    assert.equal(s.bag.length, K.carry);
    assert.equal(K.hands(s, 2).locked, false);
    assert.deepEqual(round(s), s);
    assert(T.undo(g, done));
    assert.deepEqual(s, initial);
  }
});

test("the large locker stays bounded, stable and lossless through repeated swaps and reloads", () => {
  for (const mode of [0, 1, 2]) {
    const s = locker(mode),
      g = new F.World(s);
    assert.equal(s.bag.length, K.carry);
    assert.equal(s.kits.chest.length, K.capacity);
    assert(K.save(g, 0, "北风"));
    const originals = stock(s),
      keys = new Set(originals),
      prior = structuredClone(s);
    assert.equal(keys.size, 120);
    for (const focus of [0, 1, 2])
      for (const target of [2, 4, 6]) {
        const q = trial(g, { target, focus }),
          repeated = trial(g, { target, focus });
        assert.deepEqual(
          q.selected.map((v) => v.id),
          repeated.selected.map((v) => v.id),
        );
        assert.equal(q.counted, mode === 2 ? 1 : target);
        assert(q.visits <= 340, "search must stay bounded by physical inventory, even at 120 pieces");
        if (mode === 0) assert(!q.exact);
        assert.deepEqual(s, prior);
        const done = T.apply(g, q);
        assert(done);
        assert.equal(s.bag.length, K.carry);
        assert.equal(s.kits.chest.length, K.capacity);
        assert.equal(K.hands(s, 0).locked, false);
        assert.equal(T.apply(g, repeated), null);
        assert.equal(stock(s).length, 120);
        assert.equal(new Set(stock(s)).size, keys.size);
        for (const item of stock(s)) assert(keys.has(item));
        assert.deepEqual(g.attributes, q.after);
        assert.deepEqual(round(s), s);
        assert(T.undo(g, done));
        assert.equal(T.apply(g, repeated), null);
        assert.deepEqual(s, prior);
        stock(s).forEach((item, i) => assert.equal(item, originals[i]));
      }
  }
});

test("all worn slots may have competing duplicates even above the final threshold", () => {
  const g = new F.World(locker());
  const s = g.s;
  for (let i = 0; i < 12; i++) s.equip[i] = piece(i, 1, i + 1);
  const q = trial(g, { focus: 0, target: 6 });
  assert.equal(q.counted, 12);
  assert(q.scores[0] >= q.current[0]);
  assert(!q.exact);
  assert(q.visits <= 120);
  const pins = q.selected.map((v) => v.id);
  const fixed = trial(g, { pins, focus: 1, target: 2 });
  assert.equal(fixed.held, 12);
  assert.equal(fixed.visits, 1);
  assert.deepEqual(
    fixed.selected.map((v) => v.id),
    pins,
  );
  assert.equal(fixed.exact, true);
});

test("bad requests, broken ownership and duplicate references fail closed", () => {
  const g = fresh(),
    s = g.s;
  s.bag.push(piece(0), piece(1));
  const source = structuredClone(s);
  for (const options of [
    { family: 0 },
    { family: 1.5 },
    { family: 5 },
    { target: 0 },
    { target: 5 },
    { focus: "1" },
    { zone: -1 },
    { zone: 5 },
    { rank: 0 },
    { rank: Infinity },
    { pins: [] },
    { pins: new Array(12) },
    { pins: T.empty().fill(0) },
    { pins: T.empty().fill(1, 0, 1) },
    { pins: T.empty().fill(999, 0, 1) },
  ])
    assert.equal(trial(g, options), null);
  assert.equal(T.apply(g, {}), null);
  assert.equal(T.undo(g, {}), false);
  assert.deepEqual(s, source);
  s.bag.push(s.bag[1]);
  assert.equal(trial(g), null);
  s.bag.pop();
  s.kits.chest.push(s.equip[0]);
  assert.equal(trial(g), null);
  s.kits.chest.pop();
  s.equip[1].kit = 2;
  assert.equal(trial(g), null);
  delete s.equip[1].kit;
  s.bag[0].soul = 999;
  assert.equal(trial(g), null);
  delete s.bag[0].soul;
  const q = trial(g);
  const forged = { ...q };
  assert.equal(T.apply(g, forged), null);
  q.selected[0] = { ...q.selected[0], item: q.worn[0].item };
  assert.equal(T.apply(g, q), null);
  assert.deepEqual(s, source);
});

test("stale previews and old undo handles never overwrite later play", () => {
  for (const after of [false, true]) {
    for (const action of [
      (g) => g.s.bag.reverse(),
      (g) => {
        g.s.bag[0] = structuredClone(g.s.bag[0]);
      },
      (g) => {
        g.s.kits.chest[0].plus++;
      },
      (g) => {
        g.s.equip[0].locked = true;
      },
      (g) => {
        g.s.level++;
      },
      (g) => {
        g.s.heritage.active[0] = 1;
      },
      (g) => {
        g.s.talents[1]++;
      },
      (g) => g.home(),
      (g) => {
        g.practice = {};
      },
      (g) => {
        g.result = "victory";
      },
      (g) => assert(g.enter(0)),
    ]) {
      const g = fresh(),
        s = g.s;
      s.bag.push(piece(0), piece(6));
      s.kits.chest.push(piece(1), piece(2));
      const q = trial(g);
      assert(q.changes.length);
      const ticket = after ? T.apply(g, q) : null;
      action(g);
      const unchanged = structuredClone(s);
      if (ticket) assert.equal(T.undo(g, ticket), false);
      else assert.equal(T.apply(g, q), null);
      assert.deepEqual(s, unchanged);
    }
  }
});

test("passive income remains credited across confirmation and rollback without re-running a shipment", () => {
  const g = fresh(),
    s = g.s;
  s.bag.push(piece(0), piece(1));
  const q = trial(g);
  g.advance(s.time + 16000);
  const issued = outside(s);
  assert(issued.laps > 0);
  const ticket = T.apply(g, q);
  assert(ticket);
  assert.deepEqual(outside(s), issued);
  g.advance(s.time + 22000);
  const late = outside(s);
  assert(late.laps > issued.laps);
  assert(T.undo(g, ticket));
  assert.deepEqual(outside(s), late);
  assert.deepEqual(round(s), s);
});

test("extra percentages show only the portion beyond effective combat limits", () => {
  const g = fresh(),
    a = g.attributes;
  assert.deepEqual(T.waste(a), []);
  const stat = {
    ...a,
    excessCrit: 0.128,
    excessSpeed: 6.1 * 0.1,
    m: { ...a.m, haste: 85, tempo: 70, leech: 28, resist: 55, resFire: 40, resIce: 2, resStorm: 30 },
  };
  assert.deepEqual(T.waste(stat), [
    { name: "暴击", extra: 12.8 },
    { name: "移速", extra: 10 },
    { name: "冷却", extra: 15 },
    { name: "吸血", extra: 12 },
    { name: "火焰抗性", extra: 20 },
    { name: "雷霆抗性", extra: 10 },
  ]);
});

test("every target and physical slot suggests an allowed line without spending or cancelling a hunt", () => {
  const g = fresh(),
    s = g.s;
  s.wins[0] = 2;
  s.arsenal.hunt = { zone: 0, slot: 6, mod: H.options(6)[0].id, wins: 1 };
  const before = structuredClone(s);
  for (const focus of [0, 1, 2])
    for (const family of [1, 2, 3, 4]) {
      const q = trial(g, { family, focus });
      for (let i = 0; i < 12; i++) {
        const route = T.route(g, q, i);
        assert.equal(route.open, family === 1);
        assert.equal(route.slot, i);
        assert(route.mod.allowed.includes(i));
        assert.equal(route.family, A.sets[family]);
        assert.equal(route.fee, H.fee(family - 1));
      }
    }
  assert.deepEqual(s, before);
});

test("accepting a single recommendation keeps all eleven other items exactly as compared", () => {
  const g = new F.World(locker(1)),
    s = g.s;
  const q = trial(g, { target: 6 });
  const row = q.changes[0],
    current = q.worn[row.slot];
  const expected = T.compareOne(g, q, current);
  const next = T.tailor(g, q, current);
  assert(next.manual);
  assert.equal(next.held, 1);
  assert.equal(next.counted, q.counted - 1);
  assert.equal(next.pins[row.slot], current.id);
  for (const v of next.selected) assert.equal(v.item, expected.equip[v.slot]);
  assert.deepEqual(next.after, expected.after);
  assert.deepEqual(next.scores, expected.scores);
  assert.deepEqual(g.attributes, q.before);
  const planned = T.design(g, next);
  assert.equal(planned.selected[row.slot].item, current.item);
  assert.equal(planned.counted, 6);
  assert(!planned.manual);
  assert.equal(
    T.design(
      g,
      next,
      q.selected.map((v) => v.id),
    ),
    null,
  );
  assert.equal(T.design(g, q, [1]), null);
  assert.equal(T.design(g, q, new Array(12)), null);
  s.bag.reverse();
  assert.equal(T.tailor(g, q, current), null);
  assert.equal(T.fresh(g, q), false);
});

test("a change of weapon reflects the real attack, branch, sustained shield and throw range", () => {
  const B = require("../../js/frost/ballistics"),
    R = require("../../js/frost/shieldrush");
  const C = require("../../js/frost/brace"),
    J = require("../../js/frost/techniques");
  for (let id = 0; id < A.weapons.length; id++) {
    const g = fresh(),
      s = g.s;
    s.points = 15;
    for (const i of [0, 3]) {
      for (let n = 0; n < 3; n++) assert(D.advance(g, i));
      assert(D.select(g, i, 2));
    }
    s.equip[0] = piece(0, 2, 7);
    const main = piece(0, 1, id + 7);
    main.imprint.weight = id % 5;
    main.imprint.forged = true;
    s.bag.push(main);
    s.kits.chest.push(piece(5));
    assert(K.save(g, 0, "轮换"));
    assert(L.save(g, 0, L.sample(0)));
    const prior = structuredClone(s);
    const q = trial(g, { zone: 1 });
    const next = q.style;
    assert.equal(q.changes.length, 2);
    assert.equal(next.id, id);
    assert.equal(next.style, D.forms[id].name);
    assert.equal(next.cooldown, D.forms[id].cool * q.after.cooldown);
    assert.equal(next.wind, D.forms[id].wind);
    assert.equal(next.distance, B.reach(id) || J.lock(id));
    assert.equal(next.stamina, R.freeHand(id) ? C.capacity(q.after) : 0);
    assert.equal(next.guard, R.freeHand(id));
    assert.equal(next.strike[0], B.ranged(id) ? "散射" : "环刃");
    if (B.ranged(id)) assert.equal(next.chain[0], "引雷");
    assert.equal(next.weight, A.stations[id % 5]);
    assert.equal(next.step, A.interval(q.after, 0, F.skills[0].cd));
    assert.equal(!!next.tipMin, id === 5);
    assert.equal(!!next.reach, id <= 2);
    const comparison = T.compareOne(g, q, q.selected[0], q.worn[0]);
    assert.equal(comparison.baseline, q.worn[0]);
    assert.deepEqual(comparison.style, next);
    const original = q.equip.slice();
    original[0] = q.worn[0].item;
    assert.deepEqual(comparison.before, g.assess(original));
    assert.deepEqual(comparison.current, T.scenario(s, 1).metrics(g.assess(original)));
    assert.equal(T.compareOne(g, q, q.selected[0], q.worn[3]), null);
    const done = T.apply(g, q);
    assert(done);
    assert.equal(D.weapon(s), id);
    assert.equal(next.attack, D.skill(s, 0, F.skills[0]).name);
    assert.deepEqual(next.strike, D.variant(s, 0));
    assert.deepEqual(next.chain, D.variant(s, 3));
    assert.deepEqual(g.attributes, q.after);
    assert.deepEqual(s.discipline, prior.discipline);
    assert.equal(L.index(s), 0);
    assert.deepEqual(round(s), s);
    assert(T.undo(g, done));
    assert.deepEqual(s, prior);
  }
});

test("excess is measured in both layers once, never used as a buff to absorb a later penalty", () => {
  const g = fresh(),
    s = g.s;
  s.equip[2].base = 200;
  s.equip[3].base = 400;
  s.arsenal.points[1] = 6;
  s.level = 8;
  s.bag.push(piece(2), piece(3));
  const before = structuredClone(s);
  for (let i = 0; i < 5; i++) {
    const stats = g.attributes;
    assert.equal(stats.crit, 0.8);
    assert.equal(stats.speed, 6.1 * 1.7);
    const q = trial(g);
    assert.deepEqual(q.oldWaste, [
      { name: "暴击", extra: 19 },
      { name: "移速", extra: 18 },
    ]);
    assert(q.after.crit < 0.8);
    assert(q.after.speed < 6.1 * 1.7);
    assert.deepEqual(q.waste, []);
  }
  assert.deepEqual(s, before);
  const debuff = A.derive(s.equip, [0, 0, 0, 0], {
    rawLife: 100,
    lifeRate: 1,
    rawAttack: 10,
    attackRate: 1,
    crit: 0.8,
    speed: 6.1 * 1.7,
    excessCrit: 0.25,
    excessSpeed: 1.22,
    standard: { crit: -10, wind: -12 },
  });
  assert.equal(debuff.crit, 0.8 - 0.1);
  assert.equal(debuff.speed, 6.1 * 1.7 + 6.1 * -12 * 0.01);
  assert.deepEqual(T.waste(debuff), [
    { name: "暴击", extra: 25 },
    { name: "移速", extra: 20 },
  ]);
});

test("elemental penetration beyond the resistance floor is specific to this boss and school", () => {
  const g = fresh(),
    a = g.attributes;
  const stat = { ...a, m: { ...a.m, pierce: 50 } };
  const samples = [];
  for (let zone = 0; zone < H.marks.length; zone++) {
    const rows = T.waste(stat, zone);
    samples.push(JSON.stringify(rows));
    const foe = { kind: 2, hp: 1, max: 1 };
    for (let k = 1; k <= 3; k++) {
      const over = rows.find((q) => q.name === A.schools[k] + "穿透")?.extra || 0;
      const source = ["", "meteor", "frost", "chain"][k];
      const capped = { ...stat, m: { ...stat.m, pierce: 50 - over } };
      assert.equal(A.factor(stat, zone, foe, k, source), A.factor(capped, zone, foe, k, source));
      const under = { ...stat, m: { ...stat.m, pierce: 49 - over } };
      assert(A.factor(stat, zone, foe, k, source) > A.factor(under, zone, foe, k, source));
    }
  }
  assert(new Set(samples).size >= 4);
});

function controls(g, family = 1) {
  const fs = require("node:fs"),
    vm = require("node:vm");
  const marks = { draft: (g, slot) => ({ zone: 0, slot, mod: H.options(slot)[0].id, ...g.s.arsenal.hunt }) };
  const file = fs.readFileSync(require.resolve("../../js/frost/fittings-ui"), "utf8");
  const ui = vm.runInNewContext(file + "\nFrostFittingsUI", {
    FrostArsenal: A,
    Frost: F,
    FrostFittings: T,
    FrostLivery: L,
    FrostHallmark: H,
    FrostHallmarkUI: marks,
    document: { activeElement: null },
  });
  const state = { family, slot: 0, original: false, fitting: null };
  const count = { save: 0, dress: 0, hunt: null };
  const view = {
    dress() {
      count.dress++;
    },
  };
  const env = {
    display() {},
    chime() {},
    say() {},
    save() {
      count.save++;
    },
    hunt(draft) {
      count.hunt = draft;
    },
    content: { scrollTop: 0, querySelector: () => null, querySelectorAll: () => [] },
  };
  const act = (...steps) => {
    for (const key of steps) {
      const [cmd, n] = key.split(":");
      ui.act(g, view, state, cmd, Number(n), env);
    }
  };
  return { act, count, state, key: ui.key };
}
test("trial controls require an exact confirmation, cancel freely and allow one rollback", () => {
  const g = fresh(),
    s = g.s;
  s.bag.push(piece(0), piece(3));
  s.kits.chest.push(piece(6));
  const initial = structuredClone(s);
  const { act, count, state } = controls(g);
  act("tailorOpen", "tailorApply", "tailorHold", "tailorCheck", "outfit:0", "tailorFamily:4", "tailorGoal:6");
  assert.equal(state.fitting.stage, "check");
  assert.equal(state.fitting.q.family, 1);
  assert.equal(state.fitting.q.target, 2);
  act("tailorBack", "tailorApply");
  assert.equal(state.fitting.stage, "main");
  assert.deepEqual(s, initial);
  assert.equal(count.save, 0);
  act("tailorCheck", "tailorApply", "tailorApply", "tailorCheck");
  assert.equal(count.save, 1);
  assert.equal(count.dress, 1);
  assert.deepEqual(g.attributes, state.fitting.q.after);
  act("tailorUndo", "tailorUndo", "tailorApply");
  assert.equal(count.save, 2);
  assert.equal(count.dress, 2);
  assert.deepEqual(s, initial);
  assert.equal(state.fitting, null);
  act("tailorOpen", "tailorCheck");
  s.bag.reverse();
  const moved = structuredClone(s);
  act("tailorApply");
  assert.equal(count.save, 2);
  assert.deepEqual(s, moved);
  assert.equal(state.fitting, null);
});
test("all 109 items of a crowded slot are reachable with keyboard, including the held one", () => {
  const g = new F.World(locker(2)),
    initial = structuredClone(g.s);
  const { act, state, key, count } = controls(g);
  act("tailorOpen", "outfit:4");
  const seen = new Set();
  const e = { code: "ArrowRight", preventDefault() {} };
  for (let i = 0; i < 109; i++) {
    const row = state.fitting.row;
    seen.add(row.item);
    assert.equal(row.slot, 4);
    assert(key(e, state.fitting, act));
  }
  assert.equal(seen.size, 109);
  const index = state.fitting.row.id;
  assert(key({ ...e, code: "PageUp" }, state.fitting, act));
  assert(key({ ...e, shiftKey: true }, state.fitting, act));
  assert.equal(state.fitting.row.id, index);
  assert.equal(key({ ...e, altKey: true }, state.fitting, act), false);
  assert.equal(key({ ...e, target: { closest: () => true } }, state.fitting, act), false);
  act("tailorTurn:-1", "tailorKeep", "tailorBack");
  assert.equal(count.save, 0);
  assert.deepEqual(g.s, initial);
});
test("source controls distinguish unearned craft patterns, an unsigned suggestion and an existing order", () => {
  const g = fresh(),
    s = g.s;
  const { act, count, state } = controls(g);
  const initial = structuredClone(s);
  act("tailorOpen", "tailorFamily:4", "tailorSource:3", "tailorHunt");
  assert.equal(count.hunt, null);
  act("tailorForge");
  assert.equal(state.slot, 3);
  assert.equal(state.family, 4);
  assert.deepEqual(s, initial);
  s.wins[0] = 2;
  const open = structuredClone(s);
  act("tailorOpen", "tailorFamily:1", "tailorSource:8", "tailorHunt");
  assert.equal(count.hunt.slot, 8);
  assert.equal(count.hunt.zone, 0);
  assert(H.options(8).some((x) => x.id === count.hunt.mod));
  assert.deepEqual(s, open);
  s.arsenal.hunt = { zone: 0, slot: 0, mod: H.options(0)[0].id, wins: 1 };
  const paid = structuredClone(s);
  act("tailorOpen", "tailorFamily:3", "tailorSource:10", "tailorHunt");
  assert.deepEqual(count.hunt, s.arsenal.hunt);
  assert.deepEqual(s, paid);
  assert.equal(count.save, 0);
});

test("the opening table projects both hit orders with the real cold, rune and talent rules", () => {
  const Ice = require("../../js/frost/conditions");
  const Stars = require("../../js/frost/lattice");
  for (const zone of [0, 1, 2, 3, 4])
    for (const set of [0, 4, 6])
      for (const sigil of [false, true]) {
        const s = F.initial(0);
        const hit = [];
        const g = new F.World(
          s,
          (name, event) => {
            if (name === "hit") hit.push([event.contact.source, event.n]);
          },
          () => 0.5,
        );
        for (let i = 1; i <= set; i++) s.equip[i] = piece(i, 3, i + 9);
        if (sigil) {
          const m = A.profile(s.equip[0]);
          s.equip[0].imprint = { ...m, holes: 3, stones: A.words[4].code.slice(), forged: true };
          assert(Stars.apply(g, Stars.cross()));
        }
        s.talents = [1, 3, 5, 4];
        s.discipline.path[2] = sigil ? 3 : 1;
        const before = structuredClone(s);
        const stats = g.attributes;
        const opener = T.opening(s, { ...stats, crit: 0 }, zone);
        assert.equal(opener.cost, 68);
        assert.equal(opener.interval, 0.5);
        assert.equal(opener.duration, Number(D.freezeWindow(stats, true).toFixed(3)));
        assert.equal(opener.bonus, sigil ? (set === 6 ? 103 : 45) : set === 6 ? 40 : 0);
        assert.deepEqual(s, before);
        assert(!g.enemies.length);
        assert(stats.crit < 0.5);
        for (const order of ["fire", "frost"]) {
          const route = opener[order];
          assert(D.practice(g, 0, 0));
          const e = g.enemies[0];
          e.kind = 2;
          g.zone = zone;
          hit.length = 0;
          for (const [i, row] of route.hits.entries()) {
            if (i) {
              // Take a fresh, unbroken armour reading for each independent hit.
              g.time += opener.interval;
              Ice.step(e, opener.interval);
              e.breach = e.dents = e.strain = 0;
            }
            g.use(row.id);
            assert.equal(!!Ice.ice(e), row.frozen);
            const [source, n] = hit.at(-1);
            assert.equal(source, ["", "frost", "meteor", "chain"][row.id]);
            assert.equal(row.damage, n, [zone, set, sigil, order, row.id].join("/"));
          }
          assert.equal(hit.length, 3);
          assert.equal(
            route.total,
            hit.reduce((sum, [, n]) => sum + n, 0),
          );
          assert.equal(g.tally.conducted, 1);
          assert.equal(g.tally.quenches, 1);
          assert(Math.abs(route.burst - g.tally.released) <= 2);
          assert.equal(route.hits[2].frozen, order === "fire");
          g.home();
        }
        assert.deepEqual(s, before);
      }
});

test("reversing two star releases can change rounding, never promise an ice bonus from that difference", () => {
  const g = fresh();
  const Stars = require("../../js/frost/lattice");
  assert(Stars.apply(g, Stars.cross()));
  const before = structuredClone(g.s);
  const examples = new Set();
  for (const zone of [0, 1, 2, 3, 4]) {
    const q = T.opening(g.s, g.attributes, zone);
    const gap = q.frost.total - q.fire.total;
    assert.equal(q.bonus, 0);
    assert(q.frost.burst === q.fire.burst && q.fire.burst > 0);
    assert(Math.abs(gap) <= 2);
    assert.match(q.tip, gap ? /取整后仅差/ : /持平/);
    assert.doesNotMatch(q.tip, /增伤/);
    examples.add(Math.sign(gap));
  }
  assert.equal(examples.size, 3);
  assert.deepEqual(g.s, before);
});

test("the ice-first recommendation follows the actual proposed outfit and reverts on undo", () => {
  const g = fresh(),
    s = g.s;
  for (let i = 1; i <= 6; i++) s.bag.push(piece(i, 3, i + 8));
  const item = s.bag[0];
  item.imprint.stones = A.words[4].code.slice();
  item.imprint.holes = 3;
  const baseline = structuredClone(s);
  const q = trial(g, { family: 3, target: 6 });
  assert.equal(q.familiar.frost.total, q.familiar.fire.total);
  assert.equal(q.familiar.best, "fire");
  assert.equal(q.proposed.best, "frost");
  assert.match(q.proposed.tip, /天陨增伤 103%/);
  assert.equal(q.proposed.bonus, 103);
  assert(q.proposed.frost.total > q.proposed.fire.total);
  assert(T.opening(s, g.attributes, 0).frost.total > 0);
  for (const z of [-1, 5, NaN, undefined]) assert.equal(T.opening(s, g.attributes, z), null);
  assert.deepEqual(s, baseline);
  const receipt = T.apply(g, q);
  assert(receipt);
  assert.deepEqual(T.opening(s, g.attributes, q.zone), q.proposed);
  assert(T.undo(g, receipt));
  assert.deepEqual(T.opening(s, g.attributes, q.zone), q.familiar);
  assert.deepEqual(s, baseline);
});
