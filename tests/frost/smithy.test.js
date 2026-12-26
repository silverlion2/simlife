"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const reload = (s) => F.load(JSON.stringify(s), s.time);
const first = () => F.initial(0);
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + " != " + b);

test("a quote covers each independent stroke, including item bonuses, set thresholds and rounding", () => {
  const s = first();
  for (const [i, item] of s.equip.entries()) {
    item.tier = 2;
    item.bonus = 7 + i;
    item.attr = i === 7 ? 1 : i % 4;
    item.imprint = { ...A.profile(item), family: i < 6 ? 1 : 2 };
  }
  s.equip[0].locked = true;
  const g = new F.World(
    reload(s),
    () => {},
    () => {
      throw Error("forecast spent randomness");
    },
  );
  assert.deepEqual(g.attributes.counts, [0, 6, 6, 0, 0]);
  const checkpoint = structuredClone(g.s);
  const worn = g.s.equip.slice();
  const views = A.forgeOutlook(g);
  assert.deepEqual(A.forgeOutlook(g), views);
  assert.equal(views.length, 12);
  const extract = [
    (a) => a.attack,
    (a) => a.hp,
    (a) => a.crit * 100,
    (a) => a.speed,
    (a) => a.armor,
    (a) => a.m.steel,
    (a) => (a.haste - 1) * 100,
    (a) => a.hp,
    (a) => a.resistances[1],
    (a) => a.block * 100,
    (a) => a.m.magic,
    (a) => a.armor,
  ];
  for (const [slot, q] of views.entries()) {
    assert.equal(q.slot, slot);
    const actual = new F.World(reload(checkpoint));
    const read = extract[slot];
    assert.deepEqual(q.cost, actual.forgeCost(actual.s.equip[slot]));
    const id = actual.s.equip[slot];
    close(q.lines[0].from, read(actual.attributes));
    assert(actual.forge(slot));
    close(q.lines[0].to, read(actual.attributes));
    assert.equal(id, actual.s.equip[slot]);
    assert.deepEqual(actual.s.equip[slot], { ...checkpoint.equip[slot], plus: 1 });
    assert.equal(g.s.equip[slot], worn[slot]);
  }
  assert.deepEqual(g.s, checkpoint);
});

test("capped rolls stay flat, partial gains stop at the cap and a staff warns about physical attacks", () => {
  const s = first();
  for (const i of [2, 3, 4, 6, 8, 9, 11]) s.equip[i].base = 600;
  s.equip[0] = A.styled(s.equip[0], 4, 0);
  const g = new F.World(reload(s));
  const quotes = A.forgeOutlook(g);
  for (const i of [2, 3, 6, 8, 9]) {
    const view = quotes[i];
    assert(view.cost && view.unchanged);
    assert(view.lines[0].capped);
    close(view.lines[0].from, view.lines[0].to);
  }
  for (const i of [4, 11]) {
    assert(!quotes[i].unchanged);
    assert.match(quotes[i].conditional, /物理减伤已满/);
  }
  assert.match(quotes[5].conditional, /星杖/);
  g.s.equip[2].base = 164;
  const crit = A.forgeOutlook(g)[2];
  assert(!crit.unchanged && crit.lines[0].capped);
  close(crit.lines[0].from, 79.8);
  close(crit.lines[0].to, 80);
  assert(g.forge(2));
  close(g.attributes.crit, 0.8);
});

test("mixed resistance gains report all three schools and never count excess fire resist", () => {
  const s = first();
  const cape = s.equip[8];
  cape.tier = 2;
  cape.base = 340;
  cape.imprint = {
    ...A.profile(cape),
    mods: [{ id: A.table.findIndex((line) => line.key === "resFire"), rank: 2, roll: 96 }],
  };
  const g = new F.World(reload(s));
  const { lines, unchanged } = A.forgeOutlook(g)[8];
  assert.equal(unchanged, false);
  assert.equal(lines.length, 3);
  assert.deepEqual(
    lines.map((line) => line.capped),
    [true, false, false],
  );
  assert.deepEqual(
    lines.map((line) => line.from),
    g.attributes.resistances.slice(1),
  );
  assert(g.forge(8));
  assert.deepEqual(
    lines.map((line) => line.to),
    g.attributes.resistances.slice(1),
  );
});

test("local workshop limits, inherited stronger items and maximum rolls never present a false next step", () => {
  const s = first();
  for (const [slot, plus] of [2, 5, 12, 20].entries()) s.equip[slot].plus = plus;
  const g = new F.World(reload(s));
  assert.equal(g.forgeLimit, 2);
  const old = structuredClone(g.s);
  for (const row of A.forgeOutlook(g).slice(0, 4)) {
    assert.equal(row.cost, null);
    assert.equal(row.unchanged, false);
    assert.equal(row.lines[0].to, null);
    assert.equal(g.forge(row.slot), false);
  }
  assert.deepEqual(g.s, old);
  g.gain([100, 100, 5, 1]);
  assert(g.upgrade(g.s.buildings[0]));
  assert(g.upgrade(g.s.buildings[1]));
  const after = A.forgeOutlook(g);
  assert.equal(g.forgeLimit, 4);
  assert.deepEqual(after[0].cost, [0, 18, 3, 1, 36]);
  assert.equal(after[1].cost, null);
  assert.equal(reload(g.s).equip[3].plus, 20);
});

test("a failed upgrade consumes nothing and an automatic shipment can pay for exactly one new level", () => {
  const g = new F.World(first());
  for (let i = 0; i < 5; i++) assert(g.forge(i));
  const before = structuredClone(g.s);
  const q = A.forgeOutlook(g)[0];
  assert.equal(g.forge(0), false);
  assert.deepEqual(g.s, before);
  assert.equal(g.advance(10001), 1);
  assert.deepEqual(A.forgeOutlook(g)[0], q);
  assert(g.forge(0));
  assert.deepEqual(g.s.stock, [81, 12, 0, 0, 1]);
  assert.equal(g.attributes.attack, q.lines[0].to);
  assert.equal(g.s.equip[0].plus, 2);
  assert.equal(A.forgeOutlook(g)[0].cost, null);
});
