"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const T = require("../../js/frost/traction"),
  A = require("../../js/frost/arsenal"),
  K = require("../../js/frost/kits"),
  P = require("../../js/frost/physics"),
  F = require("../../js/frost/model");
function demo(id = 0) {
  const s = F.initial(1),
    g = new F.World(s);
  s.stock.fill(3212);
  s.wins = [2, 1, 2];
  if (id) assert(A.temper(g, 3, "sole", id));
  return g;
}
const stored = (s) => F.load(JSON.stringify(s), s.time);
test("a reversible fitting is paid for once per pair, retains appearance and stones, and survives old and new saves", () => {
  const g = demo(),
    s = g.s;
  assert.deepEqual(stored(s), s);
  const second = structuredClone(s.equip[3]);
  assert(A.refit(g, 3, 2, 3, 1));
  assert(A.temper(g, 3, "bore"));
  assert(A.temper(g, 3, "setStone", 0));
  const gear = structuredClone(s.equip[3]);
  const original = structuredClone(s);
  for (const n of [-1, null, 0, 0.5, "1", 5, NaN, Infinity]) assert(!A.quote(g, 3, "sole", n));
  for (let i = 0; i < 12; i++) if (i !== 3) assert(!A.temper(g, i, "sole", 1));
  const trial = A.quote(g, 3, "sole", 2);
  assert.deepEqual(s, original);
  assert.deepEqual(trial.cost, T.cost);
  assert.deepEqual(trial.next, { ...gear.imprint, sole: 2 });
  s.stock[3] = 0;
  assert(!A.temper(g, 3, "sole", 2));
  assert.deepEqual(s.equip[3], gear);
  s.stock[3] = original.stock[3];
  for (const n of [2, 3, 4, 1, 0, 4]) {
    assert(A.temper(g, 3, "sole", n));
    assert(!A.temper(g, 3, "sole", n));
    assert.equal(T.worn(g), n);
    assert.deepEqual(s.equip[3], { ...gear, imprint: { ...gear.imprint, sole: n } });
    assert.deepEqual(
      s.stock,
      original.stock.map((v, j) => v - T.cost[j]),
    );
    assert.deepEqual(stored(s), s);
  }
  assert(A.refit(g, 3, 0, 4));
  assert.equal(T.worn(g), 4);
  s.bag.push(second);
  assert(K.save(g, 0, "游击"));
  assert(g.equip(0));
  assert.equal(T.worn(g), 0);
  assert.deepEqual(K.find(s.bag, 3, "靴底 叶簧跟", 0), [0]);
  assert.deepEqual(A.quote(g, 3, "sole", 4).cost, T.cost);
  assert(A.temper(g, 3, "sole", 2));
  assert(K.apply(g, 0));
  assert.equal(T.worn(g), 4);
  assert.equal(s.bag[0].imprint.sole, 2);
  assert.deepEqual(stored(s), s);
});
test("a sole on the wrong piece, an invalid seat or an unpaid sole fails the item validator", () => {
  const g = demo(1);
  const good = g.s.equip[3];
  assert(A.validItem(good));
  for (const sole of [null, "2", 8, -1, 0.317])
    assert(!A.validItem({ ...good, imprint: { ...good.imprint, sole } }));
  assert(!A.validItem({ ...good, imprint: { ...good.imprint, forged: false } }));
  const sword = g.s.equip[0];
  assert(!A.validItem({ ...sword, imprint: { ...A.profile(sword), forged: true, sole: 2 } }));
});
test("surface profile predicts walk, glide and dash, without moving enemies or charging for field previews", () => {
  for (const id of [0, 1, 2, 3, 4]) {
    for (const [zone, x, z, material] of [
      [1, 0, 0, "stone"],
      [2, 0, 0, "ice"],
      [2, 7, 0, "snow"],
      [1, 8, 0, "ash"],
      [0, 0, 0, "earth"],
      [3, 0, 0, "water"],
      [4, 0, 0, "bronze"],
    ]) {
      const g = demo(id),
        s = g.s,
        h = g.h;
      g.zone = zone;
      g.intro = 0;
      g.enemies = [];
      Object.assign(h, { x, z });
      assert.equal(T.paving(g, x, z), material);
      const row = T.row(id, T.group(material));
      assert.deepEqual(T.sample(g), row);
      const [, slide, wait] = row;
      assert(Math.abs(g.cooldown(4) - 2.1 * T.factor(wait)) < 1e-8);
      const save = JSON.stringify(s);
      assert(!A.temper(g, 3, "sole", (id + 1) % 5));
      assert.equal(JSON.stringify(s), save);
      // The unclipped open-floor drift follows the integral of real velocity.
      // Use stable patches and a straight-line probe for the terminal test.
      h.knockZ = 6;
      h.knockX = 0;
      g.moveBy = (e, x, z) => {
        e.x += x;
        e.z += z;
      };
      P.travel(g, h, 0.017);
      assert(Math.abs(h.knockZ - 6 * Math.exp((-0.017 * P.drag) / T.factor(slide))) < 1e-7);
      if (zone !== 0) {
        for (let n = 0; n < 100; n++) P.travel(g, h, 1 / 96);
        assert(Math.abs(h.z - z - (6 / P.drag) * T.factor(slide)) < 0.005);
      }
      const other = { x, z, knockX: 0, knockZ: 6 };
      P.travel(g, other, 0.013);
      assert(Math.abs(other.knockZ - 6 * Math.exp(-0.013 * P.drag)) < 1e-7);
      assert(Math.abs(T.dash(g) - T.factor(wait)) < 1e-8 || zone === 0);
    }
  }
});
test("walking from ice to powder retains footing, changing terrain affects the next step and never lengthens a dash", () => {
  for (const id of [0, 1, 2, 3, 4]) {
    const g = demo(id);
    assert(g.enter(2));
    g.intro = 0;
    const h = g.h;
    Object.assign(h, { x: 0, z: 0, angle: 0 });
    g.enemies = [{ ...g.enemies[0], x: 8, z: -4, cool: 5 }];
    g.direction(0, 1);
    g.step(0.016);
    assert(Math.abs(h.z - 0.016 * g.attributes.speed * T.step(g)) < 1e-7);
    assert.equal(T.paving(g, h.x, h.z), "ice");
    const start = h.z;
    const cd = g.cooldown(4);
    g.use(4, h);
    assert(Math.abs(h.cd[4] - cd) < 1e-7);
    for (let i = 0; i < 9; i++) g.step(0.02);
    assert(Math.abs(h.z - start - 3.96) < 1e-7);
    h.z = 7;
    assert.equal(T.paving(g, h.x, h.z), "snow");
    assert.equal(T.group("snow"), T.group("ice"));
    assert.equal(T.label("snow"), "积雪");
    h.z = 0;
    g.zone = 1;
    const x = h.x;
    const hard = T.step(g);
    h.z = 8;
    assert.equal(T.paving(g, x, h.z), "ash");
    if (id === 2) assert(T.step(g) > hard);
    g.wreck = {};
    assert.equal(T.paving(g, x, h.z), "deck");
    assert.equal(T.group("wood"), T.group("deck"));
    assert.deepEqual(T.sample(g), T.row(id, T.group("deck")));
  }
});
