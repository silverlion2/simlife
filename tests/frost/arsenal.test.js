"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/arsenal");
const F = require("../../js/frost/model");
const { run } = require("./homecoming");
const reload = (s) => F.load(JSON.stringify(s), s.time);
function shop() {
  const g = run(11);
  g.s.stock.fill(45670);
  g.s.wins.fill(1);
  g.s.tide.kills = 1;
  g.s.tide.tower = 1;
  return g;
}
function item(slot, tier = 3, patch = {}) {
  const gear = { ...A.blank(slot), tier };
  return { ...gear, imprint: { ...A.profile(gear), ...patch } };
}
test("a four-slot save expands once with neutral gear and retains every original roll and lock", () => {
  const s = F.initial(0);
  delete s.arsenal;
  s.equip.length = 4;
  s.equip[0].plus = 7;
  s.equip[2].locked = true;
  s.bag.push({ ...s.equip[2] });
  const grown = reload(s);
  assert.equal(grown.equip.length, 12);
  assert.deepEqual(grown.equip.slice(0, 4), s.equip);
  assert.deepEqual(grown.bag, s.bag);
  assert.equal(new F.World(grown).attributes.attack, 41);
  assert.deepEqual(grown, reload(grown));
  assert.throws(() => reload({ ...s, equip: s.equip.slice(1) }));
  assert.throws(() => reload({ ...grown, equip: s.equip }));
});
test("tier, skin, socket, type and stat limits are enforced before any save reaches the model", () => {
  const s = F.initial(0);
  const valid = { id: 0, rank: 1, roll: 21 };
  s.equip[0] = item(0, 2, { mods: [valid] });
  assert.deepEqual(reload(s), s);
  for (const patch of [
    { mods: [valid, valid] },
    { mods: [{ ...valid, rank: 0 }] },
    { mods: [{ ...valid, id: 16 }] },
    { mods: [{ ...valid, roll: -1 }] },
    { mods: [{ ...valid, roll: 101 }] },
    { stones: [0] },
    { holes: 3, stones: [0, 1, 6] },
    { holes: 4 },
    { dye: 9 },
    { skin: -1 },
    { level: 0 },
    { rolls: 10000 },
    { family: 5 },
    { forged: 0 },
  ]) {
    const broken = structuredClone(s);
    Object.assign(broken.equip[0].imprint, patch);
    assert.throws(() => reload(broken), /存档/);
  }
  for (const patch of [
    { points: [0, 1, 0, 0] },
    { serial: -1 },
    { version: 2 },
    { stones: [1, 2, 3, 4, 5, -1] },
  ])
    assert.throws(() => reload({ ...s, arsenal: { ...s.arsenal, ...patch } }), /存档/);
});
test("every slot receives legal affixes at each tier with no duplicate stat, and replay keeps the same percentile", () => {
  const g = shop();
  const seen = new Set();
  for (let i = 0; i < 125; i++) {
    g.zone = i % 5;
    for (let slot = 0; slot < 12; slot++) {
      const gear = { ...A.blank(slot), tier: i % 4 };
      g.roll(gear);
      assert(A.validItem(gear));
      assert.equal(gear.imprint.skin >= 0 && gear.imprint.skin < A.names[slot].length, true);
      assert.equal(gear.imprint.mods.length >= gear.tier, true);
      for (const m of gear.imprint.mods) {
        assert(A.quality(m) >= A.quality(m, 0));
        assert(A.quality(m) <= A.quality(m, 100));
        seen.add(m.id);
      }
      g.s.equip[slot] = gear;
    }
  }
  assert.equal(seen.size, A.table.length);
  assert.deepEqual(reload(g.s), g.s);
});
test("all eight inscriptions obey exact order, only activate once and return stones on extraction", () => {
  for (const [i, w] of A.words.entries()) {
    const g = shop();
    for (const slot of [0, 1]) {
      for (let j = 0; j < w.code.length; j++) assert(A.temper(g, slot, "bore"));
      assert(A.temper(g, slot, "letter", i));
      const profile = g.s.equip[slot].imprint;
      assert.equal(A.word(profile), i);
      assert.equal(g.attributes.active[i], true);
      assert(!A.temper(g, slot, "letter", i));
      if (slot === 0) assert.deepEqual(reload(g.s), g.s);
    }
    assert.equal(g.attributes.active.filter(Boolean).length, 1);
    const count = g.s.arsenal.stones.reduce((a, b) => a + b, 0);
    for (let slot = 0; slot < 2; slot++) {
      for (let j = 0; j < w.code.length; j++) assert(A.temper(g, slot, "removeStone", 0));
      assert.equal(g.attributes.active[i], !slot);
    }
    assert.equal(
      g.s.arsenal.stones.reduce((a, b) => a + b, 0),
      count + 2 * w.code.length,
    );
  }
  assert.equal(A.word({ stones: [0, 3] }), -1);
});
test("reforging and socket changes are deterministic, town-only and transactional", () => {
  const g = shop();
  g.s.equip[0] = item(0, 2, { mods: [{ id: 0, rank: 2, roll: 99 }] });
  const before = structuredClone(g.s);
  const r = A.quote(g, 0, "refine", 0);
  assert.notEqual(r.next.mods[0].id, 0);
  assert.deepEqual(r, A.quote(g, 0, "refine", 0));
  assert.deepEqual(before, g.s);
  assert(A.temper(g, 0, "refine", 0));
  assert.deepEqual(g.s.equip[0].imprint, r.next);
  g.s.stock.fill(0);
  const snapshot = structuredClone(g.s);
  assert(!A.temper(g, 0, "bore"));
  assert(!A.temper(g, 0, "setStone", 0));
  assert(!A.temper(g, 0, "refine", 0));
  assert(!A.temper(g, 0, "refine", 5));
  assert(!A.temper(g, 0, "<script>"));
  assert.deepEqual(g.s, snapshot);
  g.s.stock.fill(100);
  assert(g.enter(0));
  for (const cmd of ["refine", "bore", "setStone", "letter", "removeStone"]) assert(!A.temper(g, 0, cmd));
  assert(!A.refit(g, 0, 2, 2));
  assert(!A.craft(g, 1, 1));
});
test("set crafting requires a victory and a free bag space, exact thresholds update on unequip", () => {
  const g = shop();
  g.s.wins[1] = 0;
  const before = structuredClone(g.s);
  assert(!A.craft(g, 0, 2));
  assert.deepEqual(g.s, before);
  g.s.wins[1] = 1;
  for (let i = 0; i < 6; i++) {
    assert(A.craft(g, i, 2));
    assert.equal(g.s.bag.at(-1).imprint.family, 2);
    g.equip(i);
    assert.equal(g.attributes.counts[2], i + 1);
    assert.equal(g.attributes.ignite, i >= 3);
  }
  assert(g.attributes.m.combo >= 55);
  assert.deepEqual(reload(g.s), g.s);
  g.equip(3);
  assert.equal(g.attributes.counts[2], 5);
  while (g.s.bag.length < 36) g.s.bag.push(A.blank(6));
  const full = structuredClone(g.s);
  assert(!A.craft(g, 2, 3));
  assert.deepEqual(g.s, full);
});
test("an inscribed item is safe in a full bag, bulk recycling skips it and explicit salvage returns stones exactly once", () => {
  const g = shop();
  assert(A.temper(g, 0, "bore"));
  assert(A.temper(g, 0, "setStone", 0));
  const stone = g.s.arsenal.stones[0];
  g.s.bag.push(A.blank(0));
  g.equip(0);
  const protectedItem = g.s.bag[0];
  assert(!g.salvage(-1));
  while (g.s.bag.length < 36) g.s.bag.push({ ...A.blank(2), locked: true });
  g.collect({ gear: item(2) });
  assert.equal(g.s.bag[0], protectedItem);
  assert(g.salvage(0));
  assert(!g.salvage(0));
  assert.equal(g.s.arsenal.stones[0], stone + 1);
});
test("all training paths consume earned points and return exactly those points on respec", () => {
  const g = shop();
  assert(!A.train(g, 0));
  g.s.level = 3;
  const baseline = g.attributes;
  for (let i = 0; i < 4; i++) assert(A.train(g, i));
  for (const key of ["hp", "attack", "crit", "haste", "gain", "armor"])
    assert(g.attributes[key] > baseline[key], key);
  assert.equal(A.free(g.s), 0);
  assert(!A.train(g, 4));
  assert(A.respec(g));
  assert.equal(A.free(g.s), 4);
  assert.deepEqual(g.attributes, baseline);
  assert.equal(A.respec(g), false);
});

test("a slow weapon hits harder and breaks more guard, a cosmetic finish never changes stats", () => {
  const g = shop();
  const base = g.attributes;
  assert(A.refit(g, 0, 0, 4));
  assert.deepEqual(g.attributes, base);
  const out = [];
  for (let skin = 0; skin < 3; skin++) {
    g.home();
    A.refit(g, 0, skin, 3);
    g.random = () => 0.5;
    g.enter(0);
    const e = g.enemies[0];
    Object.assign(e, { x: 0, z: g.h.z - 1.5, hp: 5000, max: 5000 });
    g.use(0);
    const recovery = g.h.cd[0];
    assert.equal(e.hp, e.max);
    for (let k = 0; k < 8; k++) g.step(0.025);
    out.push([e.max - e.hp, e.strain, recovery]);
    const d = A.estimate(g.attributes, g.s.talents[0]);
    assert(d.min <= out[skin][0] && d.max >= out[skin][0]);
  }
  for (let k = 0; k < 3; k++) assert(out[0][k] < out[1][k] && out[1][k] < out[2][k]);
});
test("physical armor, elemental resistance, block and melee reflection apply in the defender frame", () => {
  const g = shop();
  const q = (id) => ({ id, rank: 5, roll: 100 });
  g.s.equip[1] = item(1, 3, { mods: [q(16), q(17), q(18), q(28)] });
  g.random = () => 0;
  g.enter(1);
  const e = g.enemies[0],
    life = g.h.hp;
  const res = A.mitigation(g.attributes, 1, 1, 0);
  assert(res > 0.12);
  g.hurt(40, e, "claw");
  assert.equal(g.tally.blocked, 1);
  assert.equal(life - g.h.hp, Math.round(40 * 1.3 * (1 - res) * 0.39));
  assert(e.hp < e.max);
  const blocked = life - g.h.hp;
  g.h.inv = 0;
  g.hurt(23, e, "spell");
  const fire = A.mitigation(g.attributes, 1, 1, 1);
  assert.equal(life - g.h.hp - blocked, Math.round(23 * 1.3 * (1 - fire) * 0.39));
  assert.notEqual(res, fire);
  assert.equal(g.tally.taken, life - g.h.hp);
});
test("ignite ticks expire and are excluded from their own trigger and guard pressure", () => {
  const g = shop();
  g.s.equip[0] = item(0, 2, { holes: 2, stones: [3, 0] });
  g.random = () => 0.5;
  g.enter(0);
  const e = g.enemies[0];
  g.enemies = [e];
  g.intro = 7;
  Object.assign(e, { hp: 5000, max: 5000 });
  g.h.combo = 2;
  g.hit(e, 100, "blade");
  const hp = e.hp;
  assert.equal(e.scorch.left, 3);
  for (let i = 0; i < 128; i++) g.step(0.025);
  assert.equal(e.scorch, undefined);
  assert.equal(hp - e.hp, g.tally.dealt[1]);
  assert(g.tally.dealt[1] > 0);
  assert.equal(g.breaks, 0);
});
test("all resistances and rates have explicit caps, set transitions and elements drive different builds", () => {
  const g = shop();
  g.s.equip = Array.from({ length: 12 }, (_, i) =>
    item(i, 3, { family: i < 6 ? 3 : 4, holes: 3, stones: [4, 5, 4] }),
  );
  const stat = g.attributes;
  assert(
    A.factor(stat, 1, { hp: 60, max: 80, kind: 0 }, 2, "frost") >
      A.factor(stat, 1, { hp: 60, max: 80, kind: 0 }, 1, "meteor"),
  );
  const baseline = A.factor(stat, 1, { hp: 60, max: 80, kind: 2 }, 2, "frost");
  assert.equal(A.factor(stat, 1, { hp: 60, max: 80, kind: 2, stun: 1 }, 2, "frost"), baseline);
  assert.equal(
    A.factor(stat, 1, { hp: 60, max: 80, kind: 2, stun: 1, iceTime: 1 }, 2, "frost"),
    baseline * 1.4,
  );
  assert(stat.crit <= 0.8 && stat.haste <= 1.85 && stat.cooldown >= 0.45 - 1e-10);
  assert(stat.block <= 0.5 && stat.leech <= 0.16 && stat.resistances.every((x) => x <= 75));
  assert.deepEqual(reload(g.s), g.s);
});
test("comparison reports full equipment changes including lost set, recipe, armor and slower weapon", () => {
  const g = shop();
  const equipped = g.s.equip;
  equipped[0] = item(0, 3, { family: 1, stones: [2, 3], holes: 2 });
  equipped[1] = item(1, 3, { family: 1 });
  const next = equipped.slice();
  next[0] = item(0, 1, { skin: 2 });
  const changes = A.compare(g.assess(equipped), g.assess(next), 1);
  for (const present of ["失去棘林守誓 2 件", "失去「鸣雷」", "失去传说", "出手间隔", "护甲 -35"]) {
    assert(
      changes.some((x) => x.text.includes(present) && !x.positive),
      present,
    );
  }
  assert(changes.some((x) => x.text.includes("破防力") && x.positive));
  assert.deepEqual(A.compare(g.assess(next), g.assess(next), 1), []);
});
test("a maximally long legacy name still reloads after every cosmetic", () => {
  const g = shop();
  for (let slot = 0; slot < 12; slot++) {
    const piece = g.s.equip[slot];
    piece.name = "霜".repeat(16) + "·剑";
    for (const skin of [1, 2, 0])
      for (let dye = 0; dye < 8; dye++) {
        assert(A.refit(g, slot, skin, dye));
        assert.equal(piece.imprint.skin, skin);
        assert.equal(piece.imprint.dye, dye);
        assert.deepEqual(reload(g.s), g.s);
      }
  }
});
test("combat record uses actual health, splits shield absorption, and clears after returning to port", () => {
  const g = run(1);
  assert(g.enter(0));
  const h = g.h;
  h.ward = 5;
  h.inv = 0;
  g.hurt(12, null, "claw");
  assert.equal(g.tally.absorbed, 5);
  assert.equal(g.tally.taken, 7);
  assert.equal(g.tally.wounds[0], 7);
  g.heal(1000);
  assert.equal(g.tally.healed, 7);
  const target = { x: 0, z: 0, max: 5, hp: 5, kind: 0, angle: 0, anchor: true };
  g.hit(target, 900, "meteor");
  assert.equal(g.tally.hits, 1);
  assert.equal(g.tally.dealt[1], 5);
  assert(g.tally.peak > 5);
  g.home();
  assert.equal(g.tally.hits + g.tally.peak + g.tally.taken + g.tally.absorbed + g.tally.healed, 0);
});
