"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const D = require("../../js/frost/fencing");
const H = require("../../js/frost/hallmark");
const L = require("../../js/frost/livery");
const P = require("./homecoming");
const vault = require("../../js/frost/vault")(F, "test.livery", false);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const economical = (s) => {
  const v = structuredClone(s);
  delete v.kits.livery;
  return v;
};
const gear = (s) => [...s.equip, ...s.bag, ...s.kits.chest];

test("a new knight can try and save either starter palette without advancing or touching equipment", () => {
  const g = P.run(),
    s = g.s;
  const first = structuredClone(s),
    stats = g.attributes;
  assert.deepEqual(
    L.recipes.map((_, i) => L.unlocked(s, i)),
    [true, true, false, false, false, false, false],
  );
  assert.deepEqual(
    L.palette.map((_, i) => L.pigment(s, i)),
    L.palette.map((_, i) => i < A.dyes.length),
  );
  assert.equal(L.active(s), null);
  assert.equal(L.wear(s), s.equip);
  assert.equal(L.index(s), -1);
  assert(!s.kits.livery);
  assert.equal(s.level, 1);
  assert.equal(s.bag.length, 0);
  for (let i = 0; i < L.recipes.length; i++) {
    const look = L.sample(i),
      next = L.wear(s, s.equip, look);
    assert.deepEqual(g.assess(next), stats);
    assert.equal(L.validLook(s, look), i < 2);
    if (i >= 2) assert(!L.save(g, 0, look));
  }
  assert.deepEqual(s, first);
  assert(L.save(g, 0, L.sample(0)));
  assert(!L.save(g, 0, L.sample(1), false, L.active(s)));
  assert.deepEqual(L.active(s), L.sample(0));
  assert(L.save(g, 1, L.sample(1), false));
  assert.equal(L.index(s), 0);
  assert(L.select(g, 1));
  assert.equal(L.cloakDye(s), 2);
  assert.deepEqual(economical(s), first);
  assert.deepEqual(g.attributes, stats);
  assert.deepEqual(reload(s), s);
  assert.deepEqual(vault.read(vault.pack(s), s.time), s);
  assert(L.select(g, -1));
  assert.equal(L.wear(s), s.equip);
  assert.equal(L.cloakDye(s), 0);
  assert.deepEqual(economical(s), first);
});
test("style references cannot store rewards or resurrect a consumed item", () => {
  const g = P.run(),
    s = g.s,
    look = L.sample(1);
  assert(L.save(g, 1, look));
  const saved = L.page(s, 1);
  look.parts[3].polish = 4;
  assert.notEqual(saved.parts[3].polish, look.parts[3].polish);
  assert(!L.save(g, 1, look));
  assert(!L.save(g, 1, look, true, L.clone(saved)));
  assert(L.save(g, 1, look, true, saved));
  assert(!L.remove(g, 1, saved));
  assert(!L.remove(g, 1));
  assert(L.remove(g, 1, L.page(s, 1)));
  assert.equal(s.kits.livery, undefined);
  assert.deepEqual(s, F.initial(0));
  assert.equal(L.remove(g, 1, null), false);
});
test("regional dyes and stitches come from real first clears and never from an idle delivery or a trial", () => {
  const g = P.run(87),
    s = g.s;
  g.advance(60 * 60 * 1000);
  assert(!L.pigment(s, 8));
  assert(!L.stitches(s, 3));
  assert(!L.save(g, 2, L.sample(2)));
  for (let n = 0; n < 2; n++) {
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    assert.equal(L.first(g), n === 0 ? 2 : -1);
    g.home();
  }
  assert(L.stitches(s, 3));
  assert(L.pigment(s, 8));
  assert(!L.stitches(s, 4));
  assert(!L.pigment(s, 9));
  assert(L.save(g, 2, L.sample(2)));
  assert.deepEqual(reload(s), s);
  const mock = { result: "victory", zone: 0, clears: () => 1 };
  for (const key of ["trail", "leg", "siege", "finale", "practice", "delve", "wreck", "caravan", "vigil"])
    assert.equal(L.first({ ...mock, [key]: {} }), -1);
});
test("an ordinary victory's loot, timers, health and damage are independent of the active outfit", () => {
  const a = P.run(87),
    b = P.run(87);
  assert(L.save(b, 2, L.sample(1)));
  for (const g of [a, b]) {
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
  }
  assert.deepEqual(a.h, b.h);
  assert.deepEqual(a.summary, b.summary);
  assert.deepEqual(a.trophies, b.trophies);
  assert.deepEqual(a.s, economical(b.s));
});
test("the projection preserves all seven weapon types, three shield collision profiles and effective stats", () => {
  const g = P.run(),
    s = g.s;
  for (const blade of A.names[0].keys())
    for (const shield of A.names[9].keys()) {
      A.refit(g, 0, blade, 3, 2);
      A.refit(g, 9, shield, 4, 3);
      const baseline = structuredClone(s);
      for (const i of L.recipes.keys()) {
        const next = L.wear(s, s.equip, L.sample(i));
        assert.equal(D.weapon({ equip: next }), blade);
        assert.equal(next[9].imprint.skin, shield);
        assert.deepEqual(g.assess(next), g.attributes);
        assert.deepEqual(
          next.map((q) => A.saved(q)),
          s.equip.map((q) => A.saved(q)),
        );
        assert(next.every((q) => A.portrait(q, s.tide) < A.portraits.columns * A.portraits.rows));
      }
      assert.deepEqual(s, baseline);
    }
});
test("mixed slots may track the physical piece or retain colour alone while changing equipment", () => {
  const g = P.run(),
    s = g.s;
  const personal = L.actual(s, "银冬");
  const base = L.paint(s, personal, -1, { dye: 5, cloth: 2, edge: 4, gem: 7 });
  assert.notEqual(base.parts[4], personal.parts[4]);
  assert.equal(personal.parts[4].cloth, 0);
  const look = L.paint(s, L.paint(s, base, 1, null), 4, { skin: -1 });
  assert(L.save(g, 0, look));
  assert(A.refit(g, 1, 1, 6, 4));
  assert(A.refit(g, 4, 2, 3, 1));
  assert(A.refit(g, 5, 1, 1, 2));
  const q = L.wear(s);
  assert.equal(q[1], s.equip[1]);
  assert.equal(q[4].imprint.skin, 2);
  assert.equal(q[4].imprint.dye, 5);
  assert.equal(q[5].imprint.skin, 0);
  assert.equal(L.cloakDye(s), 2);
  assert.equal(L.wear(s, s.equip, L.active(s), 5)[5], s.equip[5]);
  assert.deepEqual(reload(s), s);
  assert(!L.paint(s, look, 0, { skin: 1 }));
  assert(!L.paint(s, look, 9, { skin: 1 }));
  assert(!L.paint(s, look, -1, { skin: 1 }));
  assert(!L.paint(s, look, 8, { dye: 8 }));
  assert(!L.paint(s, look, 8, { hem: 3 }));
  assert(!L.paint(s, look, 11, { hem: 2 }));
  assert(!L.validLook(s, L.paint(s, look, -1, null)));
});
test("bag, chest, real kit plans and mid-fight handovers retain one independent look", () => {
  const g = P.run(),
    s = g.s;
  assert(K.save(g, 0, "实战甲"));
  assert(L.save(g, 0, L.sample(1)));
  const snapshot = structuredClone(s.kits.livery);
  s.bag.push(...[0, 4, 9].map((i) => A.styled(A.blank(i), i ? 1 : 3, 6, 2)));
  for (let i = 0; i < 3; i++) assert(g.equip(i));
  assert(K.save(g, 1, "实战乙"));
  const before = new Set(gear(s));
  assert(K.transfer(g, false, [1]));
  assert(K.apply(g, 0));
  assert.equal(L.wear(s)[4].imprint.skin, 1);
  assert.equal(A.profile(s.equip[4]).skin, 0);
  assert.equal(D.weapon({ equip: L.wear(s) }), 0);
  assert(g.enter(0));
  assert(K.draw(g, 1));
  g.step(0.2);
  g.step(0.2);
  for (let n = 0; n < 10 && D.weapon(s) !== 3; n++) g.step(0.03);
  assert.equal(D.weapon(s), 3);
  assert.equal(D.weapon({ equip: L.wear(s) }), 3);
  assert.equal(L.wear(s)[9].imprint.skin, 1);
  assert.deepEqual(s.kits.livery, snapshot);
  assert.deepEqual(new Set(gear(s)), before);
  assert.equal(gear(s).length, before.size);
  assert(!gear(s).some((item) => item.livery));
  assert.deepEqual(reload(s), s);
});
test("combat and the victory screen only permit read-only fitting", () => {
  const g = P.run(87),
    s = g.s;
  assert(L.save(g, 0, L.sample(0)));
  assert(g.enter(0));
  const before = s.kits.livery;
  for (let i = 0; i < 2; i++) {
    assert.equal(L.select(g, -1), false);
    assert.equal(L.save(g, 1, L.sample(1)), false);
    assert.equal(L.remove(g, 0, L.active(s)), false);
    assert.equal(s.kits.livery, before);
    if (!i) assert.equal(P.duel(g, true), "victory");
  }
});
test("the player can earn a hallmark, wear a custom appearance, dismantle the item and never recall that mark", () => {
  const g = P.run(87),
    s = g.s;
  const quest = { slot: 8, zone: 0, mod: H.options(8)[0].id };
  for (let n = 0; n < 3; n++) {
    if (n === 1) assert(H.sign(g, quest));
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    g.home();
  }
  const prize = s.bag.findIndex((x) => x.imprint?.hallmark);
  assert(prize >= 0);
  assert(g.equip(prize));
  assert(L.save(g, 1, L.sample(2)));
  assert(L.save(g, 2, L.actual(s, "藏衣"), false));
  const worn = L.wear(s)[8];
  assert.equal(worn.imprint.hallmark, 1);
  assert.equal(worn.imprint.huntWin, 3);
  assert.equal(worn.locked, true);
  assert.equal(worn.soul, s.equip[8].soul);
  assert.deepEqual(worn.imprint.mods, s.equip[8].imprint.mods);
  assert.deepEqual(worn.imprint.stones, s.equip[8].imprint.stones);
  assert(g.equip(prize));
  assert(g.lockItem(prize));
  assert(g.salvage(prize));
  assert(L.select(g, 2));
  assert(!L.wear(s)[8].imprint.hallmark);
  assert(!gear(s).some((x) => x.imprint?.hallmark));
  assert.deepEqual(reload(s), s);
});
test("legacy saves round-trip, while malformed looks and spent privileges invalidate only the import", () => {
  const g = P.run(),
    s = g.s;
  assert.deepEqual(reload(s), s);
  assert(L.save(g, 0, L.sample(0)));
  for (const alter of [
    (x) => (x.active = 1),
    (x) => (x.version = 2),
    (x) => (x.active = 0.1),
    (x) => (x.active = "0"),
    (x) => x.pages.push(null),
    (x) => x.pages[0].parts.pop(),
    (x) => (x.pages[0].parts[2] = false),
    (x) => (x.pages[0].name = "<script>"),
    (x) => (x.pages[0].name = " "),
    (x) => (x.pages[0].name = "一二三四五六七八九十一"),
    (x) => (x.pages[0].parts[8].hem = "1"),
    (x) => (x.pages[0].parts[8].hem = 3),
    (x) => (x.pages[0].parts[2].hem = 2),
    (x) => (x.pages[0].parts[9].skin = 1),
    (x) => (x.pages[0].parts[0].skin = 0),
    (x) => (x.pages[0].parts[1].skin = 3),
    (x) => (x.pages[0].parts[11].polish = -1),
    (x) => (x.pages[0].parts[5].dye = 8),
    (x) => (x.pages[0].parts[5].edge = 9),
    (x) => (x.pages[0].parts[5].gem = 10),
    (x) => (x.pages[0].parts[8].cloth = 11),
    (x) => (x.pages[0].parts[0].stones = [1]),
    (x) => (x.pages[0].parts[0].hallmark = 1),
    (x) => x.pages[0].parts.fill(null),
    (x) => (x.pages[0].parts[4].soul = 1),
    (x) => (x.pages[0].parts[3].polish = 1.5),
    (x) => (x.dye = 7),
  ]) {
    const broken = structuredClone(s);
    alter(broken.kits.livery);
    assert.equal(L.valid(broken), false);
    assert.throws(() => reload(broken), /存档/);
  }
  assert.deepEqual(reload(s), s);
});
test("a full voyage unlocks all five regional looks, three reusable pages and no additional items", () => {
  const g = P.voyage(3, undefined, undefined, false, true),
    s = g.s,
    old = economical(s);
  for (const i of L.recipes.keys()) {
    const at = i % 3,
      prior = L.page(s, at);
    assert(L.unlocked(s, i));
    assert(L.save(g, at, L.sample(i), true, prior));
    assert.deepEqual(reload(s), s);
    assert.equal(L.active(s).name, L.recipes[i].name);
    assert.equal(L.cloakDye(s), L.recipes[i].tones[2]);
    assert.equal(L.detail(L.wear(s)[8]).hem, i + 1);
    assert.deepEqual(economical(s), old);
  }
  assert.deepEqual(
    s.kits.livery.pages.map((p) => p.name),
    [6, 4, 5].map((i) => L.recipes[i].name),
  );
  assert(!L.select(g, 3));
  assert(!L.save(g, -1, L.sample(0)));
  assert(!L.save(g, 1, L.sample(0), 0, L.page(s, 1)));
});
test("render-only tints cannot be introduced by imported item metadata or mutate the original rolls", () => {
  const g = P.run(),
    s = g.s;
  const gear = A.styled(A.blank(0), 2, 1, 3);
  const overlay = L.sample(0).parts[0];
  const original = structuredClone(gear);
  const rendered = L.project(gear, overlay);
  const bogus = { ...gear, livery: { ...overlay, dye: 12, hem: 7 } };
  assert.equal(L.detail(bogus), undefined);
  assert.equal(L.detail(JSON.parse(JSON.stringify(rendered))), undefined);
  assert.deepEqual(L.detail(rendered), overlay);
  assert.notEqual(L.detail(rendered), overlay);
  L.detail(rendered).edge = 1;
  rendered.imprint.mods.push({ id: 0, rank: 1, roll: 53 });
  rendered.imprint.stones.push(3);
  assert.deepEqual(gear, original);
  assert.equal(overlay.edge, 4);
  const look = L.paint(s, L.sample(0), 3, null);
  const changed = L.paint(s, look, -1, { dye: 4 });
  assert.equal(changed.parts[3], null);
  assert.equal(changed.parts[5].dye, 4);
});
