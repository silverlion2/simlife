"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const S = require("../../js/frost/saddlery");
const { run } = require("./homecoming");

const reload = (s) => F.load(JSON.stringify(s), s.time);
function town(mill = true) {
  const g = run();
  assert(g.relocate(3, 4));
  assert(C.found(g));
  if (mill) assert(g.build(7, { type: 12, skin: 0, style: 0, turn: 0 }));
  return g;
}
function patrol(g, n) {
  assert.equal(g.advance(g.s.time + Math.ceil(n * g.period * 1000)), n);
}
function accept(g, tag) {
  const q = S.quote(g);
  assert(q[tag] && S.perform(g, tag, q.ticket), tag);
  const after = JSON.stringify(g.s);
  assert(!S.perform(g, tag, q.ticket), "ticket replay");
  assert.equal(after, JSON.stringify(g.s));
  assert.deepEqual(reload(g.s), g.s);
}
function completed() {
  const g = town();
  patrol(g, 1);
  accept(g, "order");
  const policy = C.edictQuote(g, { tax: 1, ration: 1, menu: 0, tap: 0, watch: 2 });
  assert(C.edictApply(g, policy.ticket));
  patrol(g, 4);
  assert(S.quote(g).frame.ready && S.guards(g.s) === 1);
  return g;
}
test("the curing frame uses the city day, current roster and an up-front, single debit", () => {
  const g = town(), s = g.s, c = s.civic;
  assert(!S.quote(g).order);
  assert(!Object.hasOwn(c, "saddlery"));
  patrol(g, 1);
  const q = S.quote(g);
  assert.equal(q.days, 1);
  assert(C.staff(g, 7, 0));
  assert(!S.perform(g, "order", q.ticket));
  assert.equal(S.quote(g).days, 2);
  const before = S.quote(g).bill;
  accept(g, "order");
  const after = S.quote(g).bill;
  for (const k of Object.keys(before)) assert.equal(before[k] - after[k], S.costs[k]);
  assert(C.staff(g, 7, 1));
  assert.equal(S.quote(g).days, 2, "a replacement shift cannot shorten a signed term");
  s.paused = true;
  assert.equal(g.advance(s.time + 90000), 0);
  assert.equal(S.progress(c).left, 2);
  s.paused = false;
  patrol(g, 8);
  assert.equal(S.progress(c).left, 1);
  assert(!S.perform(g, "fit", S.quote(g).ticket));
  const copy = run(3, reload(s));
  patrol(copy, 1);
  assert(S.progress(copy.s.civic).ready);
  patrol(copy, 15);
  assert(!S.quote(copy).issue, "no paid guard");
  accept(copy, "fit");
  assert(S.worn(copy.s));
  assert(!S.progress(copy.s.civic));
  assert(!S.progress(c).ready);
});
test("a changed stock, target, or town cannot reuse the old order", () => {
  for (const empty of [(s) => s.company.loot[0] = 0, (s) => s.stock[1] = 1,
    (s) => s.civic.goods[5] = 0, (s) => s.civic.goods[3] = 1]) {
    const g = town(false);
    patrol(g, 1);
    const quote = S.quote(g);
    empty(g.s);
    const before = JSON.stringify(g.s);
    assert(!S.perform(g, "order", quote.ticket));
    assert.equal(JSON.stringify(g.s), before);
  }
  const g = completed();
  const before = S.quote(g);
  assert(!S.perform(run(1, reload(g.s)), "fit", before.ticket), "same town in another game");
  assert(A.refit(g, 5, 2, 4));
  assert(!S.perform(g, "fit", before.ticket));
  const q = S.quote(g);
  assert(g.enter(0));
  assert(!S.perform(g, "fit", q.ticket));
  assert(!S.perform(g, "issue", q.ticket));
});
test("a pair belongs to one real shoulder, workbench or crate, including after a restyle", () => {
  const g = completed(), s = g.s, item = s.equip[5];
  const inventory = () => Object.values(S.quote(g).bill);
  const count = () => Number(!!S.progress(s.civic)) + Number(S.worn(s)) + Number(S.issued(s));
  const before = inventory();
  for (const tag of ["issue", "return", "fit", "pick", "fit"]) {
    accept(g, tag);
    assert.equal(count(), 1);
    assert.deepEqual(inventory(), before);
  }
  assert.equal(item, s.equip[5]);
  assert(A.saved(item));
  assert(A.refit(g, 5, 2, 4, 2));
  assert(S.worn(s) && g.attributes.rivet);
  const styled = structuredClone(item.imprint);
  const orphan = reload(s);
  delete orphan.civic.saddlery;
  assert.throws(() => reload(orphan));
  accept(g, "pick");
  delete styled.rivet;
  assert.deepEqual(item.imprint, styled);
  assert(!g.attributes.rivet);
  assert(!S.issued(s));
  accept(g, "issue");
  const data = JSON.stringify(s);
  for (const bad of [{ zone: 4 }, { zone: 5, practice: {} }, { zone: -1 }])
    assert(!S.deploy({ ...bad, s }));
  assert.equal(JSON.stringify(s), data);
  assert(S.deploy({ zone: 5, s }));
  assert(!S.deploy({ zone: 5, s }));
  assert.equal(count(), 0);
});
test("malformed records reject impossible work days, stacks and gear positions", () => {
  const s = completed().s;
  for (const job of [false, [], {}, { start: -1, days: 1 }, { start: 0, days: 0 }, { start: 0, days: 3 },
    { start: 2, days: 1 }, { start: 1, days: 1.5 }, { start: 0, days: 1, extra: 1 }]) {
    const broken = structuredClone(s);
    broken.civic.saddlery.job = job;
    assert(!C.valid(broken));
    assert.throws(() => reload(broken));
  }
  const item = s.equip[5];
  for (const [slot, forged, rivet] of [[6, true, true], [5, false, true], [5, true, 1], [5, true, false]])
    assert(!A.validItem({ ...item, slot, imprint: { ...A.profile(item), forged, rivet } }));
});
test("both side sectors rotate with the actor and only unguarded projectiles load them", () => {
  const g = completed(), h = g.h;
  accept(g, "fit");
  for (const facing of [0, 0.341, -1.93, Math.PI, 12 * Math.PI]) {
    h.angle = facing;
    for (let deg = -180; deg < 180; deg++) {
      const a = facing + deg * Math.PI / 180;
      const p = { x: h.x + Math.sin(a), z: h.z + Math.cos(a) };
      const n = S.engage(g, p, "missile", 1, false, 100);
      if (Math.abs(Math.abs(deg) - 90) > 30) assert.equal(n, 100);
      else {
        assert.equal(h.rivet.side, Math.sign(deg));
        assert(n >= 68 && n <= 84);
        if (Math.abs(deg) === 90) assert.equal(n, 68);
        for (const args of [["claw", 1, false], ["starFire", 1, false], ["direct", 1, false],
          ["missile", 0.4, false], ["missile", 1, true]])
          assert.equal(S.engage(g, p, ...args, 100), 100);
        assert.equal(S.engage(g, { ...p, board: {} }, "missile", 1, false, 100), 100);
      }
    }
  }
  for (const p of [null, {}, h, { x: Infinity, z: h.z }]) assert.equal(S.deflection(h, p), null);
});
test("the real wound path deflects before wards and keeps melee padding totals separate", () => {
  const losses = [];
  for (const wear of [false, true]) {
    const g = completed(), hits = [];
    if (wear) accept(g, "fit");
    const arena = new F.World(reload(g.s), (e, p) => {
      if (e === "padding") hits.push(p);
    }, () => 0.94);
    assert(arena.enter(0));
    const h = arena.h, hp = h.hp;
    h.ward = 4;
    h.angle = 0;
    arena.hurt(32, { x: h.x - 1, z: h.z }, "missile");
    assert.equal(h.ward, 0);
    assert.equal(arena.tally.cushioned, 0);
    assert.equal(hits.length, +wear);
    assert.equal(arena.tally.taken, hp - h.hp);
    losses.push(hp - h.hp);
    if (wear) {
      assert.equal(h.rivet.side, -1);
      assert.equal(hits[0].saved, Math.round((losses[0] + 4) * 0.32));
      assert.equal(losses[1], losses[0] - hits[0].saved);
    }
  }
});
