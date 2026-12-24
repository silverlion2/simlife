"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const A = require("../../js/frost/arsenal"),
  F = require("../../js/frost/model"),
  J = require("../../js/frost/journal"),
  K = require("../../js/frost/kits"),
  D = require("../../js/frost/fencing"),
  L = require("../../js/frost/lining");
function harbour(id = 0, random = 0.811) {
  const hits = [];
  const g = new F.World(
    F.initial(931),
    (event, p) => {
      if (event === "contact" && p.defender) hits.push(p);
    },
    () => random,
  );
  if (id) assert(A.temper(g, 1, "lining", id));
  return { g, hits };
}
const load = (s) => F.load(JSON.stringify(s), s.time);
function yard(id, random = 0.811) {
  const { g, hits } = harbour(id, random);
  assert(g.enter(0));
  g.h.angle = Math.PI;
  return { g, hits };
}
function impact(g, id = 1, overrides = {}, amount = 30, source = "claw") {
  const { h } = g;
  const normal = id === 0 ? Math.PI / 2 : 0;
  const edge = {
    id,
    normal,
    angle: id === 0 ? normal - 1.068 : 0,
    y: 1.53,
    load: 1,
    board: null,
    landing: { x: h.x, y: id === 1 ? 2.02 : 1.35, z: h.z, down: id === 1 ? 1 : 0 },
    ...overrides,
  };
  const before = h.hp;
  g.hurt(amount, { x: h.x, z: h.z - 1.68, striking: edge }, source);
  return { edge, loss: before - h.hp, push: Math.hypot(h.knockX || 0, h.knockZ || 0) };
}
test("the lining mount belongs to one cuirass, travels with a loadout and costs nothing to adjust", () => {
  const { g } = harbour();
  const s = g.s;
  const old = structuredClone(s.equip[1]);
  assert.deepEqual(load(s), s);
  assert(A.refit(g, 1, 2, 1, 4));
  assert(A.temper(g, 1, "bore"));
  assert(A.temper(g, 1, "setStone", 0));
  const paid = structuredClone(s);
  for (const n of [-1, 0, 5, 0.1, null, Infinity, NaN, "3"]) assert(!A.quote(g, 1, "lining", n));
  for (let i = 0; i < 12; i++) if (i !== 1) assert(!A.quote(g, i, "lining", 1));
  assert.deepEqual(A.quote(g, 1, "lining", 2).cost, L.cost);
  assert.deepEqual(paid, s);
  s.stock[2] = 0;
  const poor = structuredClone(s);
  assert(!A.temper(g, 1, "lining", 2));
  assert.deepEqual(s, poor);
  s.stock[2] = paid.stock[2];
  for (const id of [1, 2, 4, 0, 3]) {
    assert(A.temper(g, 1, "lining", id));
    assert(!A.temper(g, 1, "lining", id));
    assert.equal(g.attributes.lining, id);
    assert.deepEqual(s.equip[1].imprint, { ...paid.equip[1].imprint, lining: id });
    assert.deepEqual(
      s.stock,
      paid.stock.map((v, k) => v - L.cost[k]),
    );
    assert.deepEqual(load(s), s);
  }
  s.bag.push(old);
  assert(K.save(g, 0, "护侧"));
  assert(g.equip(0));
  assert.equal(L.worn(g), 0);
  assert.deepEqual(K.find(s.bag, 1, "叠鳞片", 0), [0]);
  assert.deepEqual(A.quote(g, 1, "lining", 4).cost, L.cost);
  assert(K.apply(g, 0));
  assert.equal(L.worn(g), 3);
  assert(A.refit(g, 1, 0, 3, 1));
  assert.equal(L.worn(g), 3);
  assert.deepEqual(load(s), s);
  const item = s.equip[1];
  for (const bad of [{ lining: 5 }, { lining: "3" }, { lining: null }, { lining: 0.1 }, { forged: false }]) {
    assert(!A.validItem({ ...item, imprint: { ...item.imprint, ...bad } }));
  }
  assert(!A.validItem({ ...item, slot: 4 }));
});
test("bench double strikes reproduce the world, including pad recovery and impulse along the full edge", () => {
  for (let attack = 0; attack < 3; attack++) {
    const base = impact(yard(0).g, attack);
    assert.equal(base.loss, 30);
    for (let i = 1; i < 5; i++) {
      const { g, hits } = yard(i);
      const start = JSON.stringify(g.s);
      const [a, b] = L.proof(i, attack);
      const first = impact(g, attack);
      assert.equal(first.loss, a.left);
      assert.equal(first.edge.padding.zone, a.zone);
      assert(first.push < base.push);
      assert(hits[0].incoming.padding === first.edge.padding);
      assert.equal(hits[0].n, first.loss);
      assert.equal(g.tally.cushioned, a.saved);
      assert.equal(g.tally.absorbed, 0);
      const extra = impact(g, attack);
      assert(!extra.edge.padding && extra.loss === 0);
      assert.deepEqual(g.h.padding, L.sample([a, b], 0));
      g.h.inv = 0;
      L.tick(g.h, L.delay);
      const again = impact(g, attack);
      assert.equal(again.loss, b.left);
      assert(again.loss > first.loss && again.push > first.push);
      assert(Math.abs(g.h.padding.stroke[a.zone] - b.press) < 1e-9);
      assert.equal(g.tally.cushioned + g.tally.taken, 60);
      assert.deepEqual(g.h.padding, L.sample([a, b], L.delay));
      assert.equal(JSON.stringify(g.s), start);
      g.h.inv = 0;
      L.tick(g.h, 4);
      assert.equal(g.h.padding, null);
      assert.equal(impact(g, attack).loss, first.loss);
      assert(!A.temper(g, 1, "lining", 0));
      g.home();
      assert.equal(g.h.padding, null);
      assert.equal(g.tally.cushioned, 0);
    }
  }
});
test("the other flank stays fresh, rear straps, heavy and grazing blows transfer more of the load", () => {
  const { g } = yard(1);
  const left = impact(g, 0);
  const side = left.edge.padding.zone;
  assert(side === 0 || side === 1);
  g.h.angle += Math.PI;
  L.tick(g.h, 0.31);
  g.h.inv = 0;
  const right = impact(g, 0);
  assert.equal(right.loss, left.loss);
  assert.notEqual(right.edge.padding.zone, side);
  assert(g.h.padding.stroke[0] > 0 && g.h.padding.stroke[1] > 0);
  assert.equal(L.locate({ normal: 0, id: 2 }, 0), 4);
  assert.equal(L.locate({ normal: 0, id: 2 }, Math.PI), 2);
  const rear = yard(3).g;
  rear.h.angle = 0;
  assert(impact(rear, 2).loss > impact(yard(3).g, 2).loss);
  const lord = impact(yard(2).g, 1, { load: 1.81 }),
    steel = impact(yard(2).g, 1);
  assert(lord.loss > steel.loss && lord.edge.padding.press === 1 && lord.push > steel.push);
  const graze = impact(yard(2).g, 1, { landing: { down: 0.31, y: 1.741, x: 0, z: 0 } });
  assert(graze.loss > steel.loss && graze.edge.padding.zone === 2);
  for (const dt of [1 / 20, 1 / 60, 1 / 144]) {
    const { g } = yard(4);
    impact(g, 2);
    for (let n = 0; n < Math.round(1 / dt); n++) L.tick(g.h, dt);
    assert(Math.abs(g.h.padding.stroke[2] - (0.78 - 1 / L.patterns[4].seconds)) < 1e-9);
  }
});
test("manual guard, passive blocks, spells, invincibility and evasions do not double up with pads", () => {
  for (const source of ["direct", "missile", "spell", "floor"]) {
    const { g } = yard(1);
    const hit = impact(g, 0, {}, 30, source);
    assert(!hit.edge.padding && hit.loss > 0);
    assert.equal(g.h.padding, null);
    assert.equal(g.tally.cushioned, 0);
  }
  const { g } = yard(2, 0);
  g.attributes.block = 0.5;
  const passive = impact(g);
  assert(g.tally.blocked === 1 && !passive.edge.padding && g.h.padding === null);
  const guard = yard(2).g;
  const origin = { x: guard.h.x, z: guard.h.z - 1.52 };
  assert(D.guard(guard, origin, "Shift"));
  const kept = impact(guard, 1, { board: undefined });
  assert.equal(kept.loss, 0);
  assert.equal(guard.art.parried, 1);
  assert.equal(guard.h.padding, null);
  const immune = yard(2).g;
  immune.h.inv = 0.28;
  assert.equal(impact(immune).loss, 0);
  assert.equal(immune.h.padding, null);
  const open = yard(1).g;
  open.hurt(30, origin, "claw");
  assert.equal(open.h.padding, null);
  const ward = yard(2).g;
  ward.h.ward = 20;
  assert.equal(impact(ward).loss, 0);
  assert.equal(ward.tally.cushioned, 13);
  assert.equal(ward.tally.absorbed, 17);
  assert.equal(ward.h.ward, 3);
  assert.equal(ward.tally.taken, 0);
});
test("all six contacts of a visitor drill use real directional pads without counting a manual stop", () => {
  for (let i = 1; i <= 4; i++)
    for (const hz of [20, 60, 120]) {
      const { g, hits } = harbour(i);
      const before = structuredClone(g.s);
      assert(D.rotation(g, 0));
      const r = g.practice.relay;
      for (let f = 0; f < 30 * hz && r.answers.length < 6; f++) g.step(1 / hz);
      assert.equal(r.answers.length, 6);
      assert.equal(r.defended, 0);
      assert.equal(hits.length, 6);
      for (const [k, a] of r.answers.entries()) {
        assert.equal(a.padding.id, i);
        assert.equal(a.loss + a.padding.saved + a.ward, 10);
        assert.equal(a.loss, i === 4 ? 8 : i - 1 === a.id ? 6 : 9);
        assert(!a.stopped);
        assert.equal(hits[k].incoming.padding, a.padding);
      }
      assert.equal(g.tally.cushioned, 12);
      assert.equal(g.tally.taken, 48);
      assert.equal(new Set(r.answers.map((a) => a.padding)).size, 6);
      g.home();
      assert.deepEqual(g.s, before);
    }
});
test("new journals distinguish physical cushioning, ward absorption and life, keeping old receipts unchanged", () => {
  const { g } = yard(3);
  g.h.ward = 5;
  assert.equal(impact(g, 2).loss, 13);
  g.finish(false);
  const first = g.s.fights[0];
  assert.deepEqual(first.padding, [3, 12]);
  assert.equal(first.absorbed, 5);
  assert.equal(J.loss(first), 13);
  assert.deepEqual(load(g.s).fights, g.s.fights);
  g.home();
  assert(A.temper(g, 1, "lining", 0));
  assert(g.enter(0));
  impact(g, 0);
  g.finish(true);
  assert(!Object.hasOwn(g.s.fights[0], "padding"));
  assert.deepEqual(g.s.fights[1].padding, [3, 12]);
  assert.deepEqual(load(g.s).fights, g.s.fights);
  for (const padding of [
    [1],
    [1, 2, 3],
    [0, 2],
    [2.8, 3],
    [-1, 309],
    [9, 101],
    [2, -3],
    [2, "3"],
    null,
    {},
    [3, Infinity],
  ]) {
    assert(!J.valid([{ ...first, padding }]));
  }
});
