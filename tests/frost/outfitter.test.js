"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const O = require("../../js/frost/outfitter");
const K = require("../../js/frost/kits");
const T = require("../../js/frost/fittings");
const S = require("../../js/frost/sparring");
const { piece, locker } = require("./fittings-fixture");
const worn = (...extra) => {
  const s = F.initial(0);
  s.bag.push(...extra);
  return new F.World(s);
};
function finish(run) {
  let step;
  do {
    step = run.next();
  } while (!step.done);
  return step.value;
}
const round = (s) => assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
const layout = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
test("the tailor cannot offer imaginary equipment, leave town, or accept a forged note", () => {
  const g = worn();
  assert.equal(O.open(g), null);
  const item = piece(1);
  g.s.bag.push(item);
  const book = O.open(g);
  assert(book);
  assert.equal(finish(O.search({ ...book })), null);
  for (const flag of [-1, 4096, 0.5, "1", NaN]) assert.equal(finish(O.search(book, flag)), null);
  assert.equal(finish(O.search(book, 1, null)), null);
  const { plans } = finish(O.search(book));
  assert.equal(plans.length, 1);
  assert.deepEqual(plans[0].gear[1], item);
  assert.notEqual(plans[0].gear[1], item);
  assert.equal(O.prepare(g, { ...plans[0] }), null);
  const other = new F.World(structuredClone(g.s));
  assert.equal(O.prepare(other, plans[0]), null);
  assert(g.enter(0));
  assert.equal(O.open(g), null);
  assert.equal(O.prepare(g, plans[0]), null);
});
test("every feasible set participates when the wardrobe is small, including an exact duplicate", () => {
  const a = piece(1, 3, 3),
    b = structuredClone(a),
    other = piece(4, 3, 6);
  const g = worn(a, b);
  g.s.kits.chest.push(other);
  const book = O.open(g),
    result = finish(O.search(book));
  assert(result.exact);
  assert.equal(result.plans.length, 5);
  assert.equal(result.visits, 6);
  assert.equal(result.parts, 2);
  assert.equal(new Set(result.plans.map((p) => JSON.stringify(p.details))).size, 5);
  for (const r of result.plans) {
    const plan = O.prepare(g, r);
    assert(plan);
    for (const row of plan.changes)
      assert.equal(row.item, [null, g.s.bag, g.s.kits.chest][row.from][row.at]);
    assert.deepEqual(plan.equip, r.gear);
  }
  assert.equal(finish(O.search(book, 1 << 4)).plans.length, 2);
  assert.equal(finish(O.search(book, 1 << 1)).plans.length, 1);
  assert.equal(finish(O.search(book, 4095)).plans.length, 0);
  assert.equal(finish(O.search(book, 0, false)).plans.length, 2);
});
test("pause a large search, change parameters, discard it and reproduce all finalists", () => {
  const g = new F.World(locker(1));
  const starting = structuredClone(g.s),
    physical = layout(g.s);
  const book = O.open(g);
  const selection = O.search(book);
  assert(!selection.next().done);
  const pinned = finish(O.search(book, (1 << 0) | (1 << 9), false));
  assert(pinned.plans.every((p) => p.details.every((m) => m.slot !== 0 && m.slot !== 9 && m.from === 1)));
  selection.return();
  const result = finish(O.search(book));
  assert.equal(result.plans.length, O.finalists - 1);
  assert(result.visits > 1000 && result.visits < 6000);
  assert.equal(result.exact, false);
  assert.deepEqual(finish(O.search(book)), result);
  assert(result.plans.some((r) => r.details.some((row) => row.from === 2)));
  assert(
    result.plans.every((p) => p.details.every((m) => ![null, g.s.bag, g.s.kits.chest][m.from][m.at].locked))
  );
  assert(result.plans.every((r) => O.prepare(g, r)));
  for (const [i, ref] of layout(g.s).entries()) assert.equal(ref, physical[i]);
  assert.deepEqual(g.s, starting);
});
test("locked pieces on either side, and part-specific pins survive a refit", () => {
  const first = piece(4, 1, 5),
    second = piece(9, 3, 4),
    third = piece(0, 3, 8);
  first.locked = true;
  const g = worn(first, second, third);
  g.s.equip[9].locked = true;
  const book = O.open(g);
  const ordinary = finish(O.search(book));
  assert.equal(ordinary.plans.length, 1);
  assert.equal(ordinary.plans[0].details[0].slot, 0);
  assert.equal(finish(O.search(book, 1)).plans.length, 0);
  const all = finish(O.search(book, 0, true, false));
  assert.equal(all.plans.length, 7);
  const full = all.plans.find((r) => r.details.length === 3);
  const q = O.prepare(g, full);
  const old = layout(g.s);
  const ticket = T.apply(g, q);
  assert(ticket);
  assert.equal(g.s.equip[4], first);
  assert.equal(g.s.equip[4].locked, true);
  assert(g.s.bag.some((item) => item.locked));
  assert(T.undo(g, ticket));
  assert(layout(g.s).every((item, i) => item === old[i]));
});
test("bound hand slots compete for a single free bag position, including when a chest row is pinned", () => {
  const g = worn(),
    s = g.s;
  assert(K.save(g, 0, "双手"));
  assert(s.equip[0].kit && s.equip[9].kit);
  s.kits.chest.push(piece(0), piece(9));
  while (s.bag.length < K.carry - 1) s.bag.push(piece(1));
  const hands = 4095 ^ (1 << 0) ^ (1 << 9);
  const book = O.open(g);
  const result = finish(O.search(book, hands));
  assert(result.exact);
  assert.equal(result.plans.length, 2);
  for (const p of result.plans) {
    const q = O.prepare(g, p);
    assert.equal(q.changes.length, 1);
    assert(q.changes[0].reserve);
  }
  s.bag.push(piece(1));
  assert.equal(O.prepare(g, result.plans[0]), null);
  const blocked = finish(O.search(O.open(g), hands));
  assert.equal(blocked.plans.length, 0);
});
test("the proposed items, physical item identities and wearer must all still match", () => {
  for (const mutate of [
    (g, p) => {
      p.gear[1].plus++;
    },
    (g) => {
      g.s.bag[0] = structuredClone(g.s.bag[0]);
    },
    (g) => {
      g.s.bag[0].locked = true;
    },
    (g) => {
      g.s.bag.reverse();
    },
    (g) => {
      g.s.equip[2].plus++;
    },
    (g) => {
      g.s.talents[0]++;
    },
    (g) => {
      g.home();
    },
  ]) {
    const g = worn(piece(1), piece(4));
    const p = finish(O.search(O.open(g))).plans[0];
    assert(O.prepare(g, p));
    mutate(g, p);
    assert.equal(O.prepare(g, p), null, String(mutate));
  }
});
test("wearing and undoing the chosen earned outfit preserves position, book, rolls and simulated score", () => {
  const s = require("./fittings-browser")(),
    g = new F.World(s);
  const before = structuredClone(s),
    refs = layout(s),
    book = O.open(g);
  const result = finish(O.search(book, 0, true, false));
  assert.deepEqual(s, before);
  const plan = result.plans.find((r) => r.details.some((row) => row.from === 2));
  assert(plan);
  const rehearsal = S.run(s, plan.gear, 2);
  s.stock[4]++;
  const q = O.prepare(g, plan);
  assert(q);
  const receipt = T.apply(g, q);
  assert(receipt);
  assert.equal(T.apply(g, q), null);
  assert.equal(O.prepare(g, plan), null);
  assert.deepEqual(s.equip, plan.gear);
  assert.deepEqual(S.run(s, s.equip, 2).tape, rehearsal.tape);
  round(s);
  assert(T.undo(g, receipt));
  assert.equal(T.undo(g, receipt), false);
  before.stock[4]++;
  assert.deepEqual(s, before);
  assert(layout(s).every((item, i) => item === refs[i]));
  round(s);
});

test("specified pieces are the exact bag or chest copy, even for a pair with identical rolls", () => {
  const left = piece(0),
    right = structuredClone(left);
  const g = worn(left, piece(1)),
    s = g.s;
  s.kits.chest.push(right, piece(4));
  const book = O.open(g),
    pick = O.loose(),
    inventory = O.describe(book);
  assert.equal(inventory.room, 34);
  assert.notEqual(O.identify(book, left), O.identify(book, right));
  assert.equal(O.identify(book, structuredClone(left)), -1);
  assert.equal(O.identify(book, s.equip[0]), -1);
  assert.equal(O.describe({ ...book }), null);
  pick[0] = O.identify(book, right);
  const before = structuredClone(s);
  const results = finish(O.search(book, 0, true, true, pick));
  assert(results.exact);
  assert.equal(results.plans.length, 4);
  assert.equal(results.parts, 2);
  assert.equal(results.plans[0].details.length, 1);
  assert.deepEqual(
    results.plans[0].details.map((r) => [r.slot, r.from, r.at]),
    [[0, 2, 0]]
  );
  assert.deepEqual(before, s);
  for (const tested of results.plans) {
    const q = O.prepare(g, tested);
    assert.equal(q.equip[0], right);
    assert.notEqual(q.equip[0], left);
  }
  const ticket = T.apply(g, O.prepare(g, results.plans[0]));
  assert(ticket);
  assert.equal(s.equip[0], right);
  assert.equal(s.bag[0], left);
  round(s);
  assert(T.undo(g, ticket));
  assert.equal(s.kits.chest[0], right);
  assert.deepEqual(s, before);
  round(s);
  // An equal roll inserted in place of the original no longer owns this offer.
  s.kits.chest[0] = structuredClone(right);
  assert.equal(O.prepare(g, results.plans[0]), null);
});
test("the constrained shortlist retains the requested-only baseline across both passes and all slots", () => {
  const g = new F.World(locker(1)),
    s = g.s;
  const book = O.open(g),
    pick = O.loose();
  const before = structuredClone(s);
  pick[5] = O.identify(book, s.kits.chest[5]);
  pick[7] = O.identify(book, s.bag[7]);
  const run = O.search(book, 1 << 11, true, false, pick);
  assert(!run.next().done);
  // A change in the UI draft cannot affect the already submitted job.
  const sent = pick.slice();
  pick[5] = -1;
  const result = finish(run);
  assert(!result.exact);
  assert.equal(result.plans.length, 12 - 1);
  assert.equal(result.plans[0].details.length, 2);
  assert.deepEqual(result, finish(O.search(book, 1 << 11, true, false, sent)));
  for (const plan of result.plans) {
    const prepared = O.prepare(g, plan);
    assert(prepared);
    assert.equal(prepared.equip[5], s.kits.chest[5]);
    assert.equal(prepared.equip[7], s.bag[7]);
    assert.equal(prepared.equip[11], s.equip[11]);
  }
  assert.deepEqual(s, before);
  const all = s.bag.slice(0, 12).map((p) => O.identify(book, p));
  const locked = finish(O.search(book, 0, false, false, all));
  assert(locked.exact);
  assert.equal(locked.plans.length, 1);
  assert.equal(locked.plans[0].details.length, 12);
  const transfer = T.apply(g, O.prepare(g, locked.plans[0]));
  assert(transfer);
  assert.deepEqual(s.equip, before.bag.slice(0, 12));
  round(s);
  assert(T.undo(g, transfer));
  assert.deepEqual(s, before);
});
test("an invalid request, locked gear, closed locker or competing pins can never fall back to another item", () => {
  const g = worn(piece(0), piece(4));
  g.s.bag[0].locked = true;
  g.s.equip[4].locked = true;
  g.s.kits.chest.push(piece(1));
  const book = O.open(g),
    pick = O.loose();
  for (const [slot, source, why] of [
    [0, g.s.bag[0], "locked"],
    [4, g.s.bag[1], "worn"],
    [1, g.s.kits.chest[0], "chest"],
  ]) {
    const lock = why !== "chest";
    pick.fill(-1);
    pick[slot] = O.identify(book, source);
    assert.equal(O.validate(book, 0, lock, true, pick).issue, why);
    assert.equal(finish(O.search(book, 0, lock, true, pick)), null);
    assert.equal(O.validate(book, 1 << slot, true, false, pick).issue, "pin");
    assert.equal(finish(O.search(book, 1 << slot, true, false, pick)), null);
    assert(finish(O.search(book, 0, true, false, pick)).plans.length);
  }
  for (const bogus of [0, () => {}, null, {}, [], Array(12), pick.slice(1), pick.concat(-1)]) {
    assert.equal(finish(O.search(book, 0, true, false, bogus)), null);
  }
  for (const n of [null, "12", -2, NaN, Infinity, {}, 1, 12.5, 13, 14, 120]) {
    const arr = O.loose();
    arr[0] = n;
    assert.equal(finish(O.search(book, 0, true, false, arr)), null);
  }
});
test("a fixed off-hand is costed before choosing a private weapon and cannot consume a second reserved space", () => {
  const g = worn(),
    s = g.s;
  assert(K.save(g, 0, "战斗手位"));
  while (s.bag.length < K.carry - 1) s.bag.push(piece(1));
  s.kits.chest.push(piece(0), piece(9));
  const book = O.open(g),
    pick = O.loose();
  pick[9] = O.identify(book, s.kits.chest[1]);
  assert.equal(O.validate(book, 0, true, true, pick).reserved, 1);
  const preferred = finish(O.search(book, 1 << 1, true, true, pick));
  assert(preferred.exact);
  assert.equal(preferred.plans.length, 1);
  assert.equal(preferred.plans[0].details[0].slot, 9);
  pick[0] = O.identify(book, s.kits.chest[0]);
  assert.equal(O.validate(book, 0, true, true, pick).issue, "space");
  assert.equal(finish(O.search(book, 0, true, true, pick)), null);
  const before = structuredClone(s),
    old = s.equip[9];
  const ticket = T.apply(g, O.prepare(g, preferred.plans[0]));
  assert(ticket);
  assert.equal(s.bag.at(-1), old);
  round(s);
  assert(T.undo(g, ticket));
  assert.deepEqual(s, before);
});
