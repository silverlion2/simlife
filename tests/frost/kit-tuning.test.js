"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const D = require("../../js/frost/fencing");
const Records = require("../../js/frost/records");
const Vault = require("../../js/frost/vault");
const fixture = require("./tuning-fixture");
const { settings, read } = fixture;
let earned;
function fresh() {
  earned ??= fixture.paid();
  return new F.World(round(earned.s));
}
function round(s) {
  const copy = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(copy, s);
  return copy;
}
const ordinary = (s, slot) => s.bag.findIndex((p) => p.slot === slot && !p.kit && !p.imprint?.forged);
const holdings = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
function candidate(g, page, p) {
  const board = K.alternatives(g, page, p.slot);
  assert(board);
  const item = board.rows.find((x) => x.entry.piece === p);
  assert(item);
  const ticket = K.difference(g, board, item);
  assert.deepEqual(ticket.after.equip[p.slot].imprint?.weight, p.imprint?.weight);
  assert.deepEqual(item.scores[0], A.estimate(ticket.after.stat, D.preview(ticket.after)).dps);
  return ticket;
}

test("one earned outfit switches between three paid tactics without borrowing stats or spending twice", () => {
  const g = fresh(),
    s = g.s;
  const pieces = holdings(s),
    before = round(s);
  const numbers = [
    [321, 377, 1038],
    [277, 325, 1139],
    [255, 299, 922],
  ];
  for (const i of [0, 1, 2, 1, 0, 2]) {
    const actual = structuredClone(s);
    const v = K.preview(g, i);
    assert.equal(v.cost, 0);
    assert.equal(v.retune, 5);
    assert.equal(v.items, 0);
    assert.equal(v.looks, 0);
    assert.deepEqual(read(v.equip), settings[i]);
    assert.deepEqual(v.stat, earned.measurements[i]);
    const shot = A.estimate(v.stat, D.preview(v));
    assert.deepEqual([shot.min, shot.max, shot.dps], numbers[i]);
    assert.equal(K.preview(g, i, false).retune, 0);
    assert.deepEqual(K.preview(g, i, false).stat, g.attributes);
    assert(!K.apply(g, i, false));
    // A caller cannot send a preview back as replacement hardware.
    v.equip[0].imprint.weight = 99;
    v.tuning[0].to = "另一个配重";
    assert.deepEqual(s, actual);
    assert(K.apply(g, i));
    assert(!K.apply(g, i));
    assert.deepEqual(read(s.equip), settings[i]);
    assert.deepEqual(g.attributes, earned.measurements[i]);
    assert.equal(K.preview(g, i).retune, 0);
    assert.deepEqual(s.stock, before.stock);
    assert.deepEqual(s.kits, before.kits);
    assert(holdings(s).every((p, j) => p === pieces[j]));
    round(s);
  }
  assert.deepEqual(s, before);
});

test("tempering later does not roll back, duplicate a returned stone or renew a spent modifier", () => {
  const g = fresh(),
    s = g.s,
    main = s.equip[0];
  const oldLevel = main.plus;
  const oldHoles = main.imprint.holes;
  const oldRolls = main.imprint.rolls;
  assert(g.forge(0));
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 0));
  assert(K.save(g, 2, "镶石时记下"));
  assert(A.temper(g, 0, "refine", 0));
  const mods = structuredClone(main.imprint.mods);
  const check = (page) => {
    const before = structuredClone([s.stock, s.arsenal, main.imprint.stones]);
    assert(K.apply(g, page));
    assert.deepEqual(read(s.equip), settings[page]);
    assert.equal(main.plus, oldLevel + 1);
    assert.equal(main.imprint.holes, oldHoles + 1);
    assert.equal(main.imprint.rolls, oldRolls + 1);
    assert.deepEqual(main.imprint.mods, mods);
    assert.deepEqual([s.stock, s.arsenal, main.imprint.stones], before);
    round(s);
  };
  check(0);
  assert.deepEqual(main.imprint.stones, [0]);
  assert(A.temper(g, 0, "removeStone", 0));
  check(2);
  assert.deepEqual(main.imprint.stones, []);
  assert(A.temper(g, 0, "setStone", 1));
  check(1);
  check(2);
  assert.deepEqual(main.imprint.stones, [1]);
});

test("a pre-feature page does not store or restore a knob until it is explicitly saved again", () => {
  const s = fresh().s;
  for (const piece of s.equip) delete piece.tuning;
  const g = new F.World(round(s));
  const main = g.s.equip[0];
  assert(A.temper(g, 0, "weight", 1));
  assert(A.temper(g, 0, "head", 0));
  assert(A.refit(g, 0, 4, 1));
  assert.equal(K.preview(g, 0).tuning.length, 0);
  assert(K.apply(g, 0));
  assert.deepEqual(read(g.s.equip), [1, 0, 4, 4, 4]);
  assert(g.s.equip.every((piece) => !Object.hasOwn(piece, "tuning")));
  assert(K.save(g, 1, "归航"));
  assert.deepEqual(main.tuning, [null, { weight: 1, head: 0 }, null]);
  assert(A.temper(g, 0, "head", 1));
  assert(!K.apply(g, 2));
  assert(K.apply(g, 1));
  assert.equal(main.imprint.head, 0);
  assert(K.remove(g, 1));
  assert(g.s.equip.every((p) => p.kit === 5 && !Object.hasOwn(p, "tuning")));
  round(g.s);
});

test("a new piece pays its own price, and a saved sword cannot set a bow-only arrowhead", () => {
  const g = fresh(),
    s = g.s;
  const at = ordinary(s, 0);
  assert(g.equip(at));
  assert(A.refit(g, 0, 3, 1));
  const item = s.equip[0];
  assert(K.save(g, 1, "轻弓"));
  assert.equal(item.tuning, undefined);
  const start = [...s.stock];
  for (const [mode, id] of [
    ["weight", 0],
    ["head", 4],
  ]) {
    const q = A.quote(g, 0, mode, id);
    assert(q.cost.some(Boolean));
    assert(A.temper(g, 0, mode, id));
  }
  const paid = [...s.stock];
  assert.notDeepEqual(paid, start);
  assert(K.save(g, 2, "破甲"));
  assert(A.refit(g, 0, 0, 1));
  assert(K.save(g, 0, "近战"));
  assert.deepEqual(item.tuning, [{ weight: 0 }, null, { weight: 0, head: 4 }]);
  assert(A.refit(g, 0, 3, 1));
  assert(A.temper(g, 0, "weight", 4));
  assert(A.temper(g, 0, "head", 2));
  assert(K.apply(g, 0));
  assert.equal(item.imprint.skin, 0);
  assert.equal(item.imprint.weight, 0);
  assert.equal(item.imprint.head, 2);
  assert.equal(g.attributes.head, 0);
  assert(A.temper(g, 0, "weight", 3));
  assert(K.apply(g, 1));
  assert.equal(item.imprint.weight, 3);
  assert.equal(item.imprint.head, 2);
  assert(K.apply(g, 2));
  assert.equal(item.imprint.head, 4);
  assert.equal(item.imprint.weight, 0);
  assert.deepEqual(paid, s.stock);
  assert(!s.bag[at].tuning && !s.bag[at].kit);
  round(s);
});

test("the page follows its locked bow through chest storage and returns the replaced piece to its source", () => {
  const g = fresh(),
    s = g.s;
  const at = ordinary(s, 0),
    next = s.bag[at],
    old = s.equip[0];
  assert(g.equip(at));
  assert(g.lockItem(at));
  assert(K.transfer(g, false, [at]));
  assert(K.hands(s, 0).locked);
  assert.equal(K.preview(g, 0).parts[0].piece, old);
  assert.equal(s.kits.chest[0], old);
  const loaded = new F.World(round(s));
  for (const world of [g, loaded]) {
    const data = world.s,
      weapon = data.kits.chest[0];
    assert(K.apply(world, 0, false));
    assert.equal(data.equip[0], weapon);
    assert.deepEqual(read(data.equip), settings[2]);
    assert(K.apply(world, 0));
    assert.equal(data.equip[0], weapon);
    assert.equal(weapon.locked, true);
    assert.deepEqual(read(data.equip), settings[0]);
    assert(!K.hands(data, 0).locked);
    assert.deepEqual(world.attributes, earned.measurements[0]);
    round(data);
  }
  assert.equal(s.kits.chest[0], next);
  assert.deepEqual(s, loaded.s);
});

test("a filled bag and chest preserve paid bindings, identity and lock through undo, exchange and reload", () => {
  const g = fresh(),
    s = g.s;
  const at = ordinary(s, 0);
  const bow = s.equip[0];
  assert(g.equip(at));
  assert(g.lockItem(at));
  assert(K.transfer(g, false, [at]));
  const { bag, kits } = require("./fittings-fixture").locker(1);
  s.bag.push(...bag.slice(s.bag.length));
  s.kits.chest.push(...kits.chest.slice(s.kits.chest.length));
  const before = round(s);
  const all = new Set(holdings(s));
  assert.equal(all.size, 120);
  const other = s.equip[0];
  const proof = K.replace(g, candidate(g, 0, other));
  assert(proof);
  assert(K.undo(g, proof));
  assert.deepEqual(s, before);
  assert(K.apply(g, 0));
  assert.equal(s.equip[0], bow);
  assert.equal(bow.locked, true);
  assert.equal(s.kits.chest[0], other);
  const again = new F.World(round(s));
  for (const i of [1, 2, 0]) {
    assert(K.apply(g, i));
    assert(K.apply(again, i));
    assert.deepEqual(s, again.s);
    assert.deepEqual(read(s.equip), settings[i]);
    assert.equal(s.bag.length, 36);
    assert.equal(s.kits.chest.length, 72);
    const held = new Set(holdings(s));
    assert.equal(held.size, all.size);
    assert([...all].every((q) => held.has(q)));
    assert.deepEqual(s.stock, before.stock);
  }
  round(s);
});

test("single-slot rebinding captures only the candidate's hardware and undo restores both prior receipts", () => {
  const g = fresh(),
    s = g.s;
  const at = ordinary(s, 0),
    next = s.bag[at],
    old = s.equip[0];
  assert(g.equip(at));
  assert(A.refit(g, 0, 3, 1));
  assert(A.temper(g, 0, "weight", 2));
  assert(A.temper(g, 0, "head", 2));
  assert(K.save(g, 2, "第二把弓"));
  assert(A.temper(g, 0, "weight", 1));
  assert(A.temper(g, 0, "head", 0));
  assert(g.equip(at));
  assert(g.lockItem(at));
  assert(K.transfer(g, false, [at]));
  const before = round(s);
  const objects = holdings(s);
  const ticket = candidate(g, 0, next);
  const undo = K.replace(g, ticket);
  assert(undo && K.reversible(g, undo));
  assert.deepEqual(old.tuning, [null, { weight: 0, head: 2 }, null]);
  assert.deepEqual(next.tuning, [{ weight: 1, head: 0 }, null, { weight: 2, head: 2 }]);
  assert.deepEqual(K.preview(g, 0).stat, ticket.after.stat);
  assert.deepEqual(K.preview(g, 0).tuning, ticket.after.tuning);
  assert.deepEqual(K.preview(g, 1).stat, earned.measurements[1]);
  assert.deepEqual(K.preview(g, 2).equip[0].imprint.head, 2);
  assert.equal(next.locked, true);
  round(s);
  assert(K.undo(g, undo));
  assert(!K.undo(g, undo));
  assert(holdings(s).every((piece, i) => piece === objects[i]));
  assert.deepEqual(s, before);
  const newer = K.replace(g, candidate(g, 0, next));
  assert(K.apply(g, 0));
  assert(!K.undo(g, newer));
  assert.equal(s.equip[0], next);
  assert.equal(s.kits.chest[0], old);
  assert.deepEqual(g.attributes, ticket.after.stat);
  round(s);
});

test("a bare replacement never learns the removed part and subsequent changes invalidate undo", () => {
  const g = fresh(),
    s = g.s;
  const at = ordinary(s, 0),
    spare = s.bag[at];
  const ticket = candidate(g, 0, spare);
  const undo = K.replace(g, ticket);
  assert(undo);
  assert.equal(spare.tuning, undefined);
  assert(K.undo(g, undo));
  const again = K.replace(g, candidate(g, 0, spare));
  assert(A.temper(g, 0, "weight", 0));
  assert(!K.undo(g, again));
  assert(K.apply(g, 0));
  assert.equal(spare.tuning, undefined);
  assert.equal(spare.imprint.head, undefined);
  assert.equal(spare.imprint.weight, undefined);
  for (const [mode, id] of [
    ["weight", 2],
    ["head", 2],
  ])
    assert(A.quote(g, 0, mode, id).cost.some(Boolean));
  assert.deepEqual(g.attributes, K.preview(g, 0).stat);
  round(s);
});

test("field handover stays physical, even when two pages would restore different positions in port", () => {
  const g = fresh(),
    s = g.s;
  assert(A.refit(g, 0, 0, 1));
  const weapon = s.equip[0],
    before = round(s);
  assert(g.enter(0));
  assert(!K.apply(g, 0));
  assert(!K.save(g, 0, "未付"));
  assert(!A.temper(g, 0, "head", 1));
  assert(K.draw(g, 0));
  K.drawStep(g, 0.18);
  assert.equal(weapon.imprint.skin, 0);
  K.drawStep(g, 0.03);
  assert.equal(weapon.imprint.skin, 3);
  assert.deepEqual(read(s.equip), settings[2]);
  assert.equal(g.tally.draws, 1);
  K.drawStep(g, 2);
  assert(K.hands(s, 0).worn && K.hands(s, 0).keepTuning);
  assert(!K.hands(s, 2).keepTuning);
  assert(!K.draw(g, 0));
  assert(!K.draw(g, 1));
  assert.equal(g.tally.draws, 1);
  assert.deepEqual(s.stock, before.stock);
  assert.deepEqual(s.kits, before.kits);
  assert.deepEqual(read(s.equip), settings[2]);
  g.home();
  assert(K.apply(g, 0));
  assert.deepEqual(read(s.equip), settings[0]);
  round(s);
});

test("stale, unpaid, out-of-scope and malformed positions cannot be restored or imported", () => {
  for (const mutate of [
    (p) => {
      p.tuning = null;
    },
    (p) => {
      p.tuning = [];
    },
    (p) => {
      p.tuning = [null, null, null];
    },
    (p) => {
      p.tuning.push(null);
    },
    (p) => {
      p.tuning[0] = [];
    },
    (p) => {
      p.tuning[0] = {};
    },
    (p) => {
      p.tuning[0] = { weight: 2.5 };
    },
    (p) => {
      p.tuning[0] = { weight: "3" };
    },
    (p) => {
      p.tuning[0].head = -1;
    },
    (p) => {
      p.tuning[0].weight = 5;
    },
    (p) => {
      p.tuning[0].head = 99;
    },
    (p) => {
      p.tuning[0].lining = 1;
    },
    (p) => {
      p.tuning[0].stones = [2];
    },
    (p) => {
      p.tuning[0].forged = true;
    },
    (p) => {
      delete p.imprint.head;
    },
    (p) => {
      delete p.imprint.weight;
    },
    (p) => {
      p.imprint.forged = false;
    },
    (p, s) => {
      s.kits.plans[0].looks[0][0] = 4;
    },
    (p, s) => {
      s.kits.plans[0].tuning = { head: 2 };
    },
    (p, s) => {
      s.equip[1].tuning[0].lining = 5;
    },
    (p, s) => {
      s.equip[9].tuning[0].edging = null;
    },
    (p, s) => {
      s.equip[3].tuning[0].sole = NaN;
    },
    (p, s) => {
      s.equip[2].tuning = [{ weight: 2 }, null, null];
    },
    (p, s) => {
      s.bag[0].tuning = structuredClone(p.tuning);
    },
    (p, s) => {
      p.kit = 6;
      s.bag[0].kit = 1;
    },
  ]) {
    const g = fresh(),
      s = g.s;
    mutate(s.equip[0], s);
    const before = structuredClone(s);
    assert(!K.valid(s, F.validGear));
    assert.throws(() => F.load(JSON.stringify(s), s.time));
    assert(!K.preview(g, 0));
    assert(!K.hands(s, 0));
    assert(!K.apply(g, 0));
    assert.deepEqual(s, before);
  }
});

test("read-only receipts and armor abort before a page write, swap, debit or partial retune", () => {
  const g = fresh(),
    s = g.s;
  const before = round(s);
  const item = s.bag[ordinary(s, 0)];
  const ticket = candidate(g, 0, item);
  Object.defineProperty(s.equip[0], "tuning", { writable: false });
  assert(!K.replace(g, ticket));
  assert(!K.remove(g, 0));
  assert(!K.save(g, 1, "未提交"));
  Object.freeze(s.equip[9]);
  assert(!K.apply(g, 0));
  assert.deepEqual(s, before);
});

test("the standard interchange file and both local backup types keep all three pages on another machine", () => {
  const g = fresh(),
    s = g.s,
    key = "campaign.test";
  const vault = Vault(F, key, false);
  const store = () => {
    const data = new Map();
    return {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    };
  };
  const storage = store(),
    first = Records.create(key, vault);
  assert.equal(first.read(storage), null);
  first.prepare(s, s.time);
  assert(first.put(storage, s));
  assert(first.pin(storage, s, s.time, first.pinInfo(storage)));
  assert(first.automatic(storage, s, s.time + Records.span));
  const history = first.history(storage, s.time + Records.span);
  assert.equal(history.length, 2);
  const copy = store(),
    other = Records.create(key, vault);
  assert.equal(other.read(copy), null);
  const transferred = other.replace(copy, vault.read(vault.pack(s), s.time), null, s.time);
  assert.deepEqual(transferred.data, s);
  const actual = F.load(other.read(copy), s.time);
  for (const data of [
    actual,
    ...history.map((entry) => first.choose(storage, entry, s.time + Records.span)),
  ]) {
    const clone = new F.World(data);
    for (const page of [0, 1, 2]) {
      assert(K.apply(clone, page));
      assert.deepEqual(read(clone.s.equip), settings[page]);
      assert.deepEqual(clone.attributes, earned.measurements[page]);
    }
    assert.deepEqual(clone.s.stock, s.stock);
    round(clone.s);
  }
  const broken = structuredClone(s);
  delete broken.equip[0].imprint.head;
  const original = copy.getItem(key);
  assert.throws(() => other.replace(copy, broken, actual, s.time));
  assert.equal(copy.getItem(key), original);
  assert.equal(vault.prior(copy, s.time), null);
});
