"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");

const reload = (s) => F.load(JSON.stringify(s), s.time);
const make = (s = F.initial(0), seed = 87) =>
  new F.World(
    s,
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
const order = (slot = 0, zone = 0) => ({ zone, slot, mod: H.options(slot)[0].id });
function fight(g, zone = 0, rank = 1) {
  assert(g.enter(zone, rank));
  for (let i = 0; i < 1500 && !g.result; i++) {
    if (g.hero.hp < g.attributes.hp * 0.55) g.use(5);
    if (g.nearest(g.hero, 4)) g.use(1);
    for (const key of [3, 2, 0]) g.use(key);
    g.step(0.025);
    g.advance(g.s.time + 25);
  }
  assert.equal(g.result, "victory");
}
function hall() {
  const g = make();
  g.s.wins[0] = 1;
  return g;
}
// Advance wave boundaries through the public simulation. No call to finish()
// or direct edits of progress, the item inventory or any earned resource.
function leader(g) {
  assert(g.enter(0));
  while (g.wave < 3) {
    for (const e of g.enemies) {
      e.hp = 0;
      g.down(e);
    }
    g.step(0.02);
  }
  assert.equal(g.enemies.length, 1);
  const boss = g.enemies[0];
  boss.x = g.hero.x;
  boss.z = g.hero.z;
  boss.hp = 0;
  g.down(boss);
  return g.drops.at(-1);
}
function clear(g) {
  const drop = leader(g);
  g.step(0.02);
  assert.equal(g.result, "victory");
  return drop.gear;
}
test("a new knight can earn a hallmark with real ordinary fights, no initial bonuses and no free order", () => {
  const g = make();
  const before = structuredClone(g.s);
  assert.equal(g.s.level, 1);
  assert.equal(g.s.bag.length, 0);
  assert.equal(g.s.arsenal.hunt, undefined);
  assert(!H.sign(g, order(7)));
  assert.deepEqual(g.s, before);
  fight(g);
  assert(g.trophies.some((x) => x.slot === 0 && x.tier >= 2));
  assert(!g.trophies.some((x) => x.imprint.hallmark));
  g.home();
  const old = g.s.stock.slice();
  assert(H.sign(g, order(7)));
  assert.equal(g.s.stock[2], old[2] - 4);
  fight(g);
  assert.equal(g.s.arsenal.hunt.wins, 1);
  assert.equal(g.hunt.step, 1);
  assert(!g.hunt.gear.imprint.hallmark);
  const fresh = make(reload(g.s));
  fight(fresh);
  const reward = fresh.hunt.gear;
  assert.equal(reward.slot, 7);
  assert.equal(reward.imprint.hallmark, 1);
  assert.equal(reward.imprint.huntWin, 3);
  assert(fresh.s.bag.includes(reward));
  assert.equal(fresh.s.arsenal.hunt, undefined);
  assert(reward.locked);
  assert(reward.imprint.mods.some((m) => m.id === order(7).mod));
  assert.deepEqual(reload(fresh.s), fresh.s);
});
test("the contract is opt-in, charged once, and rejects stale edits, inaccessible regions and illegal affixes", () => {
  const g = hall(),
    s = g.s,
    q = order();
  const wrong = A.table.find((m) => !m.allowed.includes(0)).id;
  const old = structuredClone(s);
  for (const p of [
    null,
    {},
    order(0, 1),
    { ...q, zone: -1 },
    { ...q, zone: 1.4 },
    { ...q, zone: "0" },
    { ...q, slot: -1 },
    { ...q, slot: 12 },
    { ...q, mod: null },
    { ...q, mod: wrong },
    { ...q, mod: A.table.length },
  ]) {
    assert(!H.sign(g, p));
  }
  assert.deepEqual(s, old);
  assert(H.sign(g, q));
  const first = s.arsenal.hunt;
  assert(!H.sign(g, q, first));
  assert(!H.sign(g, order(1)));
  assert(!H.sign(g, order(1), first));
  g.advance(5500000);
  assert.equal(first.wins, 0);
  assert.equal(s.bag.length, 0);
  assert.equal(g.trophies.length, 0);
  assert(H.sign(g, order(1), first));
  assert(!H.sign(g, order(2), first));
  assert.equal(s.arsenal.hunt.slot, 1);
  assert(g.enter(0));
  assert(!H.sign(g, order(2), s.arsenal.hunt));
  assert.deepEqual(reload(s), s);
});
test("only the selected standard boss can progress a bounty, victory without a boss kill cannot", () => {
  const g = hall();
  assert(H.sign(g, order()));
  g.enter(0);
  assert(!H.target(g));
  g.finish(true);
  assert.equal(g.s.arsenal.hunt.wins, 0);
  g.home();
  g.enter(0);
  g.wave = 3;
  assert(H.target(g));
  for (const key of [
    "leg",
    "trail",
    "siege",
    "wreck",
    "delve",
    "practice",
    "caravan",
    "vigil",
    "boarding",
    "prism",
    "finale",
    "hunt",
    "result",
  ]) {
    const previous = g[key];
    g[key] = {};
    assert(!H.target(g), key);
    g[key] = previous;
  }
  g.zone = 1;
  assert(!H.target(g));
  g.zone = 0;
  g.s.wins[0] = 0;
  assert(!H.target(g));
});
test("a marked drop is sealed until the win, cannot be banked on defeat, and resolves once on a later clear", () => {
  const g = hall();
  assert(H.sign(g, order(9)));
  clear(g);
  g.home();
  const fallen = leader(g);
  assert.equal(fallen.gear.imprint.hallmark, 1);
  g.collect(fallen);
  g.collect(fallen, true);
  H.settle(g);
  assert(!g.hunt.settled);
  assert(!g.s.bag.includes(fallen.gear));
  assert(!g.trophies.includes(fallen.gear));
  g.finish(false);
  assert.equal(g.s.arsenal.hunt.wins, 1);
  assert(!g.s.bag.includes(fallen.gear));
  g.collect(fallen, true);
  H.settle(g);
  assert(!g.hunt.settled);
  g.home();
  g.collect(fallen, true);
  assert(!g.s.bag.includes(fallen.gear));
  const after = make(reload(g.s));
  after.collect(fallen, true);
  after.collect({ gear: structuredClone(fallen.gear) }, true);
  assert.deepEqual(after.s, g.s);
  const piece = clear(after);
  const earned = structuredClone(after.s);
  after.finish(true);
  after.collect({ gear: piece });
  H.settle(after);
  assert.deepEqual(after.s, earned);
  assert.equal(after.s.bag.filter((p) => p === piece).length, 1);
  assert(!after.s.arsenal.hunt);
  assert(!after.s.bag.some((p) => p === fallen.gear));
});
test("a court order and a worn lamp survive withdrawing, relighting, loading and defeating the mirror", () => {
  const P = require("./looking-glass"),
    L = require("./lightkeeper"),
    R = require("../../js/frost/prism");
  const g = P.run(P.stage(3, 1));
  assert(H.sign(g, order(8, 2)));
  const departure = structuredClone(g.s);
  assert(g.enterPrism());
  assert(!H.standard(g));
  assert(!H.target(g));
  g.home();
  assert.deepEqual(g.s, departure);
  assert(g.enterPrism());
  assert(P.duel(g, "master").won);
  assert(!g.hunt);
  assert.deepEqual(g.s.arsenal.hunt, departure.arsenal.hunt);
  g.home();
  const plain = structuredClone(g.attributes);
  assert(R.wear(g, 1));
  assert.deepEqual(structuredClone(g.attributes), plain);
  assert(g.enter(2, 1, -1, true));
  assert(H.standard(g));
  assert(L.fight(g).won);
  assert.equal(g.s.arsenal.hunt.wins, 1);
  g.home();
  const next = P.run(g.s);
  assert.equal(next.s.prism.mantle, 1);
  const module = require("node:fs").readFileSync(require.resolve("../../js/frost/hallmark-ui"), "utf8");
  const ui = require("node:vm").runInNewContext(module + "\nFrostHallmarkUI", {
    Frost: F,
    FrostArsenal: A,
    FrostHallmark: H,
    FrostPrism: R,
  });
  const wardrobe = { hunt: ui.draft(next) };
  const act = (command, slot) => ui.act(next, wardrobe, command, slot, { say() {}, chime() {} });
  const before = structuredClone(next.s);
  act("markSlot", 0);
  act("markSign");
  assert.equal(wardrobe.hunt.ask, next.s.arsenal.hunt);
  act("markCancel");
  act("markReplace");
  act("markBack");
  assert.equal(wardrobe.hunt, null);
  assert.deepEqual(next.s, before);
  assert(next.enterPrism());
  assert.equal(ui.boss(next, 2), R.boss);
  assert(!H.target(next));
  assert(!H.reserve(next, A.blank(8)));
  assert(!R.wear(next, 0));
  assert(P.duel(next, "master").won);
  assert(!next.hunt);
  assert.equal(next.s.arsenal.hunt.wins, 1);
  assert(!next.trophies.some((p) => p.imprint?.hallmark));
  next.home();
  assert(next.enter(2));
  assert.equal(ui.boss(next, 2), F.zones[2].boss);
  assert(L.fight(next).won);
  const prize = next.hunt.gear;
  assert.equal(prize.slot, 8);
  assert.equal(prize.imprint.hallmark, 3);
  assert.equal(prize.imprint.huntWin, next.s.wins[2]);
  assert.equal(next.s.arsenal.hunt, undefined);
  assert.equal(next.s.prism.mantle, 1);
  assert.deepEqual(reload(next.s), next.s);
});
test("the second clear preserves ordinary rarity, main stats, slot level, percentile, sockets and set roll", () => {
  const baseline = hall(),
    guided = hall();
  assert(H.sign(guided, order(6)));
  const first = clear(guided);
  assert.deepEqual(first, clear(baseline));
  guided.home();
  baseline.home();
  const earned = clear(guided),
    standard = clear(baseline);
  for (const key of ["base", "tier", "bonus", "attr", "plus"]) assert.equal(earned[key], standard[key], key);
  for (const key of ["level", "holes", "family", "rolls", "forged"])
    assert.equal(earned.imprint[key], standard.imprint[key], key);
  const rolls = (p) => p.imprint.mods.map(({ rank, roll }) => [rank, roll]);
  assert.deepEqual(rolls(earned), rolls(standard));
  assert.equal(guided.s.arsenal.serial, baseline.s.arsenal.serial);
  assert.equal(guided.trophies.length, baseline.trophies.length);
  assert.equal(guided.random(), baseline.random());
});
test("all 12 slots and 5 regions retain natural mod bounds, identity and viable affix pools through refits", () => {
  const g = hall(),
    tiers = new Set();
  let id = 0;
  for (const zone of H.marks.keys())
    for (const rank of [1, 2, 5, 10, 60])
      for (const slot of A.slots.keys()) {
        g.zone = zone;
        g.rank = rank;
        const options = H.options(slot);
        assert(options.length > 1);
        for (const mod of options) {
          const gear = g.roll({ ...A.blank(slot), tier: 2 + (id++ % 2), base: 8 }, false, id);
          const remap = id % 2 === 1;
          const wanted = remap ? mod.id : gear.imprint.mods.at(-1).id;
          const before = structuredClone(gear);
          H.mark(g, { zone, slot, mod: wanted, wins: 1 }, gear);
          if (!remap) assert.deepEqual(gear.imprint.mods, before.imprint.mods);
          const picked = gear.imprint.mods.filter((m) => m.id === wanted);
          assert.equal(picked.length, 1);
          const { low, high, min, max } = H.range(zone, rank, wanted),
            n = A.quality(picked[0]);
          assert(picked[0].rank >= low && picked[0].rank <= high);
          assert(n >= min && n <= max);
          tiers.add(picked[0].rank);
          assert(A.validItem({ ...gear, imprint: { ...gear.imprint, huntWin: 3 } }));
          const other = A.styled(gear, (gear.imprint.skin + 1) % A.names[slot].length, 7, 3);
          assert.equal(other.imprint.hallmark, zone + 1);
          assert.equal(other.name.split("·")[0], H.marks[zone].name);
        }
      }
  assert.deepEqual([...tiers].sort(), [1, 2, 3, 4, 5]);
});
test("signed equipment persists across dye, profile, container and lock changes and cannot be forged by a copied receipt", () => {
  const g = hall(),
    s = g.s;
  assert(H.sign(g, order(7)));
  clear(g);
  g.home();
  const piece = clear(g);
  g.home();
  const stash = s.bag.indexOf(piece);
  assert(g.equip(stash));
  assert(A.refit(g, 7, (piece.imprint.skin + 1) % 3, 3, 3));
  assert(K.save(g, 0, "守夜"));
  assert(g.equip(stash));
  assert(K.transfer(g, false, [stash]));
  assert(K.apply(g, 0, true));
  assert.equal(s.equip[7].imprint.hallmark, 1);
  assert.deepEqual(reload(s), s);
  const copy = structuredClone(s.equip[7]);
  delete copy.kit;
  s.bag.push(copy);
  assert.throws(() => reload(s), /存档/);
  s.bag.pop();
  for (const patch of [
    { hallmark: 6 },
    { hallmark: 0 },
    { huntWin: 99 },
    { huntWin: null },
    { huntWin: 1 },
  ]) {
    const f = structuredClone(s);
    Object.assign(f.equip[7].imprint, patch);
    assert.throws(() => reload(f), /存档/);
  }
});
test("old saves do not require a bounty, malformed or impossible active contracts fail validation", () => {
  const s = F.initial(0);
  assert.deepEqual(reload(s), s);
  const q = { ...order(), wins: 0 };
  s.arsenal.hunt = q;
  assert.throws(() => reload(s), /存档/);
  s.wins[0] = 1;
  assert.deepEqual(reload(s), s);
  for (const v of [
    null,
    [],
    false,
    4,
    {},
    { ...q, wins: 1 },
    { ...q, wins: 3 },
    { ...q, wins: -1 },
    { ...q, slot: 99 },
    { ...q, zone: 5 },
    { ...q, mod: 999 },
  ]) {
    s.arsenal.hunt = v;
    assert.throws(() => reload(s), /存档/);
  }
});
test("pack overflow banks inscribed rares and the selected boss trophy, without also recycling them", () => {
  const g = hall(),
    s = g.s;
  assert(H.sign(g, order(3)));
  clear(g);
  g.home();
  s.bag = Array.from({ length: K.carry }, () => ({ ...A.blank(1), locked: true }));
  const full = s.bag.slice();
  const prize = clear(g);
  assert.deepEqual(s.bag, full);
  assert.equal(s.kits.chest.filter((x) => x === prize).length, 1);
  assert(g.trophies.includes(prize));
  assert.equal(g.summary.gear, g.trophies.length);
  assert(!s.arsenal.hunt);
  assert.deepEqual(s, reload(s));
  const earned = structuredClone(s);
  g.collect({ gear: prize });
  assert.deepEqual(s, earned);
  g.home();
  assert(
    K.find(s.kits.chest, -1, "追猎令 战徽 T" + prize.imprint.mods[0].rank, 0).includes(
      s.kits.chest.indexOf(prize),
    ),
  );
  assert(g.lockItem(s.kits.chest.indexOf(prize), true));
  assert(!prize.locked);
  assert(A.saved(prize));
});
test("a packed locker never overwrites protected gear or takes a paid second step, and cannot grant a second reward", () => {
  const g = hall(),
    s = g.s;
  assert(H.sign(g, order(0)));
  clear(g);
  g.home();
  s.bag = Array.from({ length: K.carry }, () => ({ ...A.blank(2), locked: true }));
  s.kits.chest = Array.from({ length: K.capacity }, () => ({ ...A.blank(10), locked: true }));
  const bag = s.bag.slice(),
    locker = s.kits.chest.slice();
  const lost = clear(g);
  assert(!g.trophies.includes(lost));
  assert.equal(s.arsenal.hunt.wins, 1);
  assert.deepEqual(s.bag, bag);
  assert.deepEqual(s.kits.chest, locker);
  g.home();
  s.kits.chest.pop();
  // Simulate an entirely full pack up to the encounter, then make space for
  // exactly one trophy without consuming the existing target's paid charge.
  const drop = leader(g);
  g.drops = [drop];
  g.step(0.02);
  assert.equal(g.result, "victory");
  assert.equal(s.kits.chest.at(-1), drop.gear);
  assert(!s.arsenal.hunt);
  assert.deepEqual(s, reload(s));
});
test("the overflow rule preserves a rare already in the pack", () => {
  const g = hall();
  g.enter(0);
  const roll = (tier) => g.roll({ ...A.blank(1), tier, base: 20 });
  const rare = roll(2);
  rare.imprint.family = 0;
  g.s.bag = [rare, ...Array.from({ length: K.carry - 1 }, () => ({ ...A.blank(1), locked: true }))];
  const added = roll(3);
  const stock = g.s.stock.slice();
  g.collect({ gear: added });
  assert.deepEqual(g.s.stock, stock);
  assert.equal(g.recycled, 0);
  assert.equal(g.s.bag[0], rare);
  assert.equal(g.s.kits.chest[0], added);
  assert(H.stow(g, roll(3), rare));
});
const fill = (count) => Array.from({ length: count }, () => ({ ...A.blank(2), locked: true }));
const special = ["ordinary", "leg", "trail", "siege", "delve", "finale", "caravan", "vigil", "wreck", "boarding", "prism"];
for (const key of special) {
  test(key + " – rare drops use free space once and never overwrite full locked storage", () => {
    for (const [bag, chest] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [0, 2],
      [1, 1],
    ]) {
      const g = hall(),
        s = g.s;
      assert(g.enter(0));
      if (key !== "ordinary") g[key] = { chapter: 0 };
      s.bag = fill(K.carry - bag);
      s.kits.chest = fill(K.capacity - chest);
      const kept = s.bag.slice(),
        stored = s.kits.chest.slice();
      const issue = (slot) => g.roll({ ...A.blank(slot), tier: 3, base: 14 }, true);
      const first = issue(5),
        prize = issue(6);
      if (g.wreck) g.wreck.prize = prize;
      const collect = (gear) => {
        g.collect({ gear });
        const once = structuredClone({ s, m: g.summary, d: g.recycled });
        // Physical pickup, advance-to-next-wave and end of battle can
        // each see the same drop, even when salvage discarded it.
        g.collect({ gear }, true);
        assert.deepEqual({ s, m: g.summary, d: g.recycled }, once);
      };
      collect(first);
      const n = Number(bag + chest > Number(!!g.wreck));
      assert.equal(g.trophies.length, n);
      assert.equal(g.summary.gear, n);
      assert.equal(g.recycled, 1 - n);
      assert.equal(s.bag.length, kept.length + Math.min(n, bag));
      assert.equal(s.kits.chest.length, stored.length + Math.max(0, n - bag));
      if (g.wreck) {
        collect(prize);
        assert.equal(g.trophies.includes(prize), bag + chest > 0);
        assert.equal(g.recycled, Math.max(0, 2 - bag - chest));
        assert.equal(
          g.wreck.destination,
          bag + chest === 0 ? "背包与装备箱均满 · 已分解" : bag > n ? "背包" : "装备箱",
        );
      }
      const physical = [...s.bag, ...s.kits.chest];
      assert(kept.every((p, i) => p.locked && p === s.bag[i]));
      assert(stored.every((p, i) => p.locked && p === s.kits.chest[i]));
      assert.equal(new Set(physical).size, physical.length);
      assert.deepEqual(s, reload(s));
      // Removing the historical trophy list at home must not allow
      // a stale drop to duplicate a retained item or its proceeds.
      g.home();
      assert(g.enter(0));
      const before = structuredClone(s);
      for (const gear of [kept[0], stored[0], s.equip[0], first]) g.collect({ gear });
      assert.deepEqual(s, before);
      assert.equal(g.summary.gear, 0);
      assert.equal(g.recycled, 0);
    }
  });
}
test("the last legal hunt may retry at the counter limit without invalidating the save", () => {
  const g = hall(),
    s = g.s;
  s.wins[0] = 1e9 - 2;
  assert(H.sign(g, order()));
  clear(g);
  g.home();
  s.bag = fill(K.carry);
  s.kits.chest = fill(K.capacity);
  clear(g);
  assert.equal(s.wins[0], 1e9);
  assert.equal(s.arsenal.hunt.wins, 1);
  assert.deepEqual(s, reload(s));
  g.home();
  s.kits.chest.pop();
  const prize = clear(g);
  assert.equal(prize.imprint.huntWin, 1e9);
  assert.equal(s.kits.chest.at(-1), prize);
  g.home();
  const before = structuredClone(s);
  assert(!H.sign(g, order()));
  assert.deepEqual(s, before);
  assert.deepEqual(s, reload(s));
});
test("arrowheads and boss forecasts model each rescue port and night with a fresh enemy", () => {
  const g = hall();
  assert(g.enter(0));
  const bow = { ...g.attributes, weapon: A.weapons[3], head: 1 };
  const check = (zone, target) => {
    g.zone = zone;
    const p = H.forecast(g, bow);
    const foe = H.opponent(g, zone);
    assert.equal(foe.hp, foe.max);
    for (const [key, value] of Object.entries(target)) assert.equal(foe[key], value, key);
    assert.equal(
      p.after.dps,
      A.estimate(bow, D.preview(g.s), zone, 2, { kind: 2, hp: 1, max: 1, ...target }).dps,
    );
    return p.after.dps;
  };
  const scores = [];
  for (let port = 0; port < 4; port++) {
    g.wreck = { port };
    scores.push(check(6, { deep: 4, armor: port, material: "bell" }));
  }
  assert(scores[3] > scores[2]);
  g.wreck = null;
  check(5, { carapace: true, material: "plate" });
  g.vigil = { chapter: 0 };
  const a = check(8, { marionette: false });
  g.vigil.chapter = 1;
  assert.equal(check(8, { marionette: false }), a);
  g.vigil.chapter = 2;
  assert.notEqual(check(8, { marionette: true, material: "bronze" }), a);
  g.vigil = null;
  check(2, { material: "crystal" });
  assert.equal(H.forecast(g, bow).school, 2);
  g.prism = {};
  check(2, { material: "crystal" });
  assert.equal(H.forecast(g, bow).school, 0);
  g.prism = null;
  g.boarding = {};
  check(2, { boarder: 0, material: "bronze" });
  assert.equal(H.forecast(g, bow).school, 0);
});
test("battle forecasts use the active boss, stance and capped mitigation from the complete candidate build", () => {
  const g = hall(),
    s = g.s;
  const q = order(4, 1);
  s.wins[1] = 1;
  s.stock[2] = 10;
  assert(H.sign(g, q));
  const current = g.attributes;
  const armor = { ...A.blank(4), tier: 2, base: 33, imprint: A.profile({}) };
  armor.imprint.mods = [{ id: A.table.find((m) => m.key === "resFire").id, rank: 4, roll: 50 }];
  const worn = [...s.equip];
  worn[4] = armor;
  const after = g.assess(worn);
  const snapshot = structuredClone(s),
    p = H.forecast(g, after);
  assert.equal(p.zone, 1);
  assert.equal(p.school, 1);
  assert.equal(p.before.dps, A.estimate(current, D.preview(s), 1, 2).dps);
  assert.equal(p.after.life, Math.round(after.hp / (1 - A.mitigation(after, 1, 1, 1))));
  assert(p.after.life > p.before.life);
  assert.deepEqual(s, snapshot);
});
test("batch salvage previews the filtered originals and returns the exact capped amount once", () => {
  const g = hall(),
    s = g.s;
  const piece = (tier, x = {}) => ({ ...A.blank(0), tier, ...x });
  s.bag = [
    piece(0),
    piece(1),
    piece(2),
    piece(3),
    piece(0, { plus: 1 }),
    piece(2, { locked: true }),
    piece(1, { kit: 1 }),
    piece(2, { soul: 1 }),
    piece(2, { imprint: { ...A.profile({}), family: 1 } }),
    piece(2, { imprint: { ...A.profile({}), forged: true } }),
    piece(1, { imprint: { ...A.profile({}), holes: 1, stones: [2] } }),
  ];
  s.stock[4] = 999999995;
  const pieces = s.bag.slice(),
    ids = [10, 9, 8, 7, 6, 5, 4, 3, 2, 0],
    b = H.batch(g, ids);
  assert.deepEqual(H.quote(g, b).targets, pieces.slice(0, 2));
  b.filtered = true;
  assert.deepEqual(H.quote(g, b).targets, [pieces[0]]);
  assert.equal(H.quote(g, b).rares, 1);
  b.rare = true;
  assert.deepEqual(H.quote(g, b).targets, [pieces[2], pieces[0]]);
  b.keep.add(pieces[0]);
  const q = H.quote(g, b);
  assert.deepEqual(q.targets, [pieces[2]]);
  assert.deepEqual(q.income, [0, 4, 0, 0, 4]);
  assert(q.capped);
  const stock = s.stock.slice();
  assert(H.dismantle(g, b));
  assert.deepEqual(
    s.stock.map((n, i) => n - stock[i]),
    q.income,
  );
  assert.deepEqual(
    s.bag,
    pieces.filter((_, i) => i !== 2),
  );
  const result = structuredClone(s);
  assert(!H.dismantle(g, b));
  assert.deepEqual(s, result);
});
test("batch confirmations cannot cross a stale lock, replacement, re-order, new affix, or changed tier", () => {
  const g = hall();
  g.s.bag = [A.blank(0), A.blank(1)];
  for (const ids of [[0, 0], [1, 2], ["0"], [-1]]) assert.equal(H.batch(g, ids), null);
  for (const edit of [
    (bag) => bag.reverse(),
    (bag) => bag.push(A.blank(2)),
    (bag) => (bag[0] = structuredClone(bag[0])),
    (bag) => (bag[0].locked = true),
    (bag) => (bag[1].tier = 1),
    (bag) => (bag[1].imprint = A.profile({})),
  ]) {
    g.s.bag = [A.blank(0), A.blank(1)];
    const b = H.batch(g, [1]);
    edit(g.s.bag);
    const before = structuredClone(g.s);
    assert(H.quote(g, b).stale);
    assert(!H.dismantle(g, b));
    assert.deepEqual(g.s, before);
  }
});
test("the final available locker or pack space survives the approach to a signed boss", () => {
  for (const reserved of ["pack", "locker"]) {
    const g = hall();
    assert(H.sign(g, order(1)));
    clear(g);
    g.home();
    g.s.bag = Array.from({ length: K.carry - Number(reserved === "pack") }, () => ({
      ...A.blank(10),
      locked: true,
    }));
    g.s.kits.chest = Array.from({ length: K.capacity - Number(reserved === "locker") }, () => ({
      ...A.blank(2),
      locked: true,
    }));
    assert(g.enter(0));
    const mob = g.roll({ ...A.blank(2), tier: 3, base: 50 });
    assert(H.reserve(g, mob));
    g.collect({ gear: mob });
    assert(!g.s.bag.includes(mob));
    assert(!g.s.kits.chest.includes(mob));
    g.home();
    const reward = clear(g);
    const bag = reserved === "locker" ? g.s.kits.chest : g.s.bag;
    assert.equal(bag.at(-1), reward);
    assert(g.trophies.includes(reward));
    assert(!g.s.arsenal.hunt);
    assert.deepEqual(reload(g.s), g.s);
  }
});
test("the selected order never holds space for a voyage, rehearsal, different boss or unearned first step", () => {
  const g = hall();
  assert(H.sign(g, order(1)));
  assert(!H.reserve(g, A.blank(2)));
  clear(g);
  g.home();
  assert(g.enter(1));
  assert(!H.reserve(g, A.blank(2)));
  g.home();
  assert(g.enter(0));
  assert(H.reserve(g, A.blank(2)));
  for (const field of special.slice(1).concat("practice")) {
    const previous = g[field];
    g[field] = {};
    assert(!H.reserve(g, A.blank(2)));
    g[field] = previous;
  }
});
test("sorting by boss damage or effective life uses true complete build metrics and stable original indices", () => {
  const g = hall();
  const item = (slot, base) => ({ ...A.blank(slot), base });
  const giants = item(0, 6);
  giants.imprint = A.profile({});
  giants.imprint.mods = [{ id: A.table.find((m) => m.key === "giant").id, rank: 5, roll: 95 }];
  const guarded = item(1, 24);
  const bag = [item(0, 7), item(1, 3), guarded, giants, item(0, 7)];
  const copy = structuredClone(bag);
  const indexes = [4, 3, 0, 2];
  const dps = H.ranked(g, bag, indexes, "dps");
  const life = H.ranked(g, bag, indexes, "life");
  assert.equal(dps[0], 3);
  assert.equal(life[0], 2);
  assert(dps.indexOf(4) < dps.indexOf(0));
  assert.deepEqual(bag, copy);
  assert.deepEqual(indexes, [4, 3, 0, 2]);
  for (const [ranked, key] of [
    [dps, "dps"],
    [life, "life"],
  ]) {
    const values = ranked.map((i) => {
      const worn = g.s.equip.slice();
      worn[bag[i].slot] = bag[i];
      return H.forecast(g, g.assess(worn)).after[key];
    });
    assert.deepEqual(
      values,
      values.slice().sort((a, b) => b - a),
    );
  }
});
test("the finale keeps its own fire vulnerability and plate losses without becoming a sixth contract", () => {
  const intact = { kind: 2, dents: 0 },
    torn = { kind: 2, dents: 3 };
  assert.deepEqual(
    [0, 1, 2, 3].map((k) => A.resistance(7, intact, k)),
    [15, -7, 14, 9],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((k) => A.resistance(7, torn, k)),
    [6, -10, 11, 6],
  );
  assert(!H.sign(hall(), order(0, 7)));
});
test("a fresh full campaign can earn all five settings with normal keyboard actions and reload between wins", () => {
  const P = require("./homecoming");
  let g = P.voyage(3, undefined, undefined, false, true);
  const pieces = [];
  for (const zone of [4, 3, 2, 1, 0]) {
    const slot = [1, 6, 4, 8, 10][zone];
    const mod = H.options(slot).at(-1).id;
    const start = g.clears(zone);
    assert(H.sign(g, { zone, slot, mod }));
    for (let n = 0; n < 2; n++) {
      assert(g.enter(zone));
      assert.equal(P.duel(g, true), "victory");
      const reward = g.hunt.gear;
      assert.equal(g.hunt.step, n + 1);
      if (!n) {
        assert.equal(g.s.arsenal.hunt.wins, 1);
        assert(!reward.imprint.hallmark);
      } else {
        assert.equal(reward.slot, slot);
        assert.equal(reward.imprint.hallmark, zone + 1);
        assert.equal(reward.imprint.huntWin, start + 2);
        assert(reward.imprint.mods.some((q) => q.id === mod));
        assert(reward.locked);
        assert.equal(g.s.arsenal.hunt, undefined);
        pieces.push(reward.name);
      }
      g.home();
      g = P.run(444 + zone * 21 + n, reload(g.s));
    }
  }
  const all = [...g.s.bag, ...g.s.equip, ...g.s.kits.chest];
  assert.equal(all.filter((item) => item.imprint?.hallmark).length, 5);
  assert(pieces.every((name) => all.some((item) => item.name === name)));
});
test("a cosmetic preview cannot carry a claim receipt or stale aliases to stones and affixes", () => {
  const g = hall();
  assert(H.sign(g, order(1)));
  clear(g);
  g.home();
  const reward = clear(g);
  const copy = structuredClone(reward);
  const sample = H.sample(reward, 4);
  assert.equal(sample.imprint.hallmark, 5);
  assert.equal(sample.imprint.huntWin, undefined);
  assert(!A.validItem(sample));
  sample.imprint.mods[0].roll = 101;
  sample.imprint.stones.push(0);
  assert.deepEqual(reward, copy);
});
test("the comparison target follows active special encounters without crediting them as contracts", () => {
  const g = hall();
  assert(H.sign(g, order(0)));
  for (const zone of [5, 6, 7]) {
    g.zone = zone;
    g.rank = 2;
    g.wave = 3;
    assert(!H.target(g));
    const f = H.forecast(g, g.attributes);
    assert.equal(f.zone, zone);
    assert(Number.isFinite(f.before.dps) && Number.isFinite(f.before.life));
  }
});
test("malformed selection data cannot escape the inventory or invoke the all-bag salvage shortcut", () => {
  const g = hall();
  g.s.bag = [A.blank(1), A.blank(2)];
  assert(!H.batch(g, null));
  for (const forged of [
    null,
    {},
    { all: g.s.bag },
    { ...H.batch(g, [1]), shown: [g.s.equip[0]] },
    { ...H.batch(g, [1]), shown: [g.s.bag[0], g.s.bag[0]] },
  ]) {
    const before = structuredClone(g.s);
    assert(!H.dismantle(g, forged));
    assert.deepEqual(g.s, before);
  }
});
test("a fallen enemy issues XP, equipment and kill credit at most once, including delayed caravan grants", () => {
  for (const mode of ["direct", "night", "delayed"]) {
    const g = hall();
    assert(g.enter(0));
    const unit = g.enemies[0];
    unit.hp = 0;
    if (mode === "night") {
      g.vigil = { chapter: 0 };
      g.zone = 8;
    }
    const emit = mode === "delayed" ? () => g.reward(unit, true) : () => g.down(unit);
    emit();
    assert.equal(g.drops.length, 1);
    const before = structuredClone({ s: g.s, m: g.summary, d: g.drops });
    emit();
    g.reward(unit);
    assert.deepEqual({ s: g.s, m: g.summary, d: g.drops }, before);
    // Same stats are not the same enemy.
    g.reward({ ...unit }, true);
    assert.equal(g.summary.kills, 2);
    g.vigil = null;
    g.zone = 0;
    g.finish(false);
    const done = structuredClone(g.s);
    g.reward({ ...unit }, false);
    assert.deepEqual(g.s, done);
    g.home();
    const home = structuredClone(g.s);
    g.reward({ ...unit }, false);
    assert.deepEqual(g.s, home);
    assert(g.enter(0));
    g.practice = {};
    g.reward({ ...unit }, false);
    assert.equal(g.summary.kills, 0);
  }
});
