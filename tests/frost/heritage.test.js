"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  H = require("../../js/frost/heritage"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  K = require("../../js/frost/kits");
const save = (s) => F.load(JSON.stringify(s), s.time);
function city() {
  const s = F.initial(0);
  const events = [];
  const g = new F.World(
    s,
    (a, b) => events.push([a, b]),
    () => 0.72,
  );
  s.stock.fill(12000);
  s.tide.glass = 900;
  s.heritage.ore.fill(900);
  return { g, s, events };
}
function practice(ids, mode = 0, weapon = 0) {
  const { g, s, events } = city();
  for (const i of ids) {
    assert(H.kindle(g, i, H.quote(s, i)));
    assert.equal(H.equipped(s, i), 1);
  }
  s.equip[0] = A.styled(s.equip[0], weapon, 1);
  assert(D.practice(g, 0, mode));
  g.intro = 0;
  return { g, s, events, h: g.h, z: g.echo, e: g.enemies[0] };
}
function tick(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 100); i++) g.step(0.01);
}
const fires = (events, n) => events.filter(([a, v]) => a === "awaken" && v.id === n).length;
const contacts = (events, id) =>
  events.filter(([a, v]) => a === "contact" && v.source === "soul" + id).map((v) => v[1]);
test("twelve souls retain their own cap, reject stale confirmation and restore across save migration", () => {
  assert.deepEqual(
    H.bySlot.map((f) => f.slot),
    Array.from({ length: 12 }, (_, i) => i),
  );
  const { g, s } = city();
  const old = structuredClone(s);
  delete old.heritage;
  assert.deepEqual(save(old).heritage, H.initial());
  for (const f of H.forms) {
    const item = s.equip[f.slot];
    const q = H.quote(s, f.id),
      before = s.heritage.ore[f.school];
    assert(q.ready);
    if (f.school === 3) assert(q.glass > 0);
    else assert(q.cost[f.school] > 0);
    assert(!H.select(g, f.id));
    assert(H.kindle(g, f.id, q));
    assert.equal(s.heritage.ore[f.school], before - 1);
    assert.equal(H.quote(s, f.id), null);
    assert(!H.kindle(g, f.id, q));
    item.tier = 3;
    item.imprint = A.profile(item);
    for (let k = 2; k <= 4; k++) assert(H.kindle(g, f.id, H.quote(s, f.id)));
    assert.equal(H.quote(s, f.id), null);
    item.plus = 4;
    assert(H.kindle(g, f.id, H.quote(s, f.id)));
    assert.equal(item.soul, 5);
    assert.equal(H.value(item), 19);
    assert.equal(H.quote(s, f.id), null);
    assert.deepEqual(save(s), s);
  }
  assert.deepEqual(s.heritage.active, [0, 4, 8]);
  assert.deepEqual(
    H.forms.map((f) => H.equipped(s, f.id)),
    [5, 0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0],
  );
  assert(!H.select(g, 1, false) && H.select(g, 1));
  assert.equal(H.equipped(s, 0), 0);
  assert(H.select(g, 1, false));
  assert.equal(H.equipped(s, 1), 0);
  for (const patch of [
    { active: [4, 0, 9] },
    { active: [0, 4, 12] },
    { ore: [1, 2, 3, 4.5] },
    { ore: [1, 1, -1, 0] },
    { version: 2 },
  ]) {
    assert.throws(() => save({ ...s, heritage: { ...s.heritage, ...patch } }), /存档/);
  }
  for (const v of [0, -1, 1.5, 6, null, "5"]) {
    const hacked = structuredClone(s);
    hacked.equip[0].soul = v;
    assert.throws(() => save(hacked), /存档/);
  }
  s.equip[2].plus = 3;
  assert.throws(() => save(s), /存档/);
});
test("a stale item, exhausted expedition route and missing ore never partially charge", () => {
  const { g, s } = city();
  const q = H.quote(s, 0);
  s.equip[0] = { ...q.item };
  assert(!H.kindle(g, 0, q));
  for (const k of [0, 1, 2, 3, 4]) {
    const id = Math.min(3, k);
    const pending = H.quote(s, id);
    if (k === 3) s.tide.glass = 0;
    else s.stock[k] = 0;
    const before = structuredClone(s);
    assert(!H.kindle(g, id, pending));
    assert.deepEqual(s, before);
    s.stock.fill(900);
    s.tide.glass = 90;
  }
  s.heritage.ore.fill(0);
  assert(!H.kindle(g, 0, H.quote(s, 0)));
  for (const n of [null, false, -1, 1.25, 12]) {
    assert(!H.quote(s, n));
    assert(!H.select(g, n));
    assert.deepEqual(H.donors(s, n), []);
  }
  s.heritage.ore.fill(1);
  const ready = H.quote(s, 0);
  assert(g.enter(0));
  assert(!H.kindle(g, 0, ready));
  assert(!H.select(g, 0));
});

test("physical transfers exchange ranks, protect a saved or locked donor and refund only real metal on salvage", () => {
  const { g, s } = city();
  const to = s.equip[0],
    from = { ...to, tier: 2, imprint: A.profile(to), soul: 3 };
  s.kits.chest.push(from);
  to.soul = 1;
  assert(!H.donors(s, 0).length);
  to.tier = 2;
  to.imprint = A.profile(to);
  for (const flag of ["kit", "locked"]) {
    from[flag] = 1;
    assert(!H.donors(s, 0).length);
    assert(!H.transfer(g, 0, from, to, 3, 1));
    delete from[flag];
  }
  assert.equal(H.donors(s, 0)[0], from);
  assert(!H.transfer(g, 0, from, to, 2, 1));
  assert(!H.transfer(g, 0, from, to, 3, 0));
  assert(H.transfer(g, 0, from, to, 3, 1));
  assert.equal(to.soul, 3);
  assert.equal(from.soul, 1);
  assert(!H.transfer(g, 0, from, to, 3, 1));
  s.bag.push(s.kits.chest.pop());
  from.tier = 0;
  assert(A.saved(from));
  assert(!g.salvage(-1));
  const before = s.heritage.ore[0];
  assert(g.salvage(0));
  assert(!g.salvage(0));
  assert.equal(s.heritage.ore[0], before + 1);
  assert.deepEqual(save(s), s);
});
test("equipping a bare replacement suspends a soul, only full loadout recall restores selections", () => {
  const { g, s } = city();
  for (const id of [0, 1, 5, 10]) assert(H.kindle(g, id, H.quote(s, id)));
  assert(K.save(g, 0, "破浪"));
  assert(H.select(g, 1));
  s.bag.push({ ...s.equip[0] });
  delete s.bag.at(-1).soul;
  delete s.bag.at(-1).kit;
  assert(g.equip(0));
  assert.equal(H.wear(s, 0), 0);
  assert(K.apply(g, 0, false));
  assert.equal(H.equipped(s, 1), 1);
  assert(K.apply(g, 0, true));
  assert.equal(H.equipped(s, 0), 1);
  assert.equal(H.equipped(s, 1), 0);
  assert.deepEqual(save(s), s);
  s.kits.plans[0].seals = [0, 1, 3];
  assert.throws(() => save(s), /存档/);
});
test("only 3D leaders grant the matching materials, even with a full inventory", () => {
  const { g, s } = city();
  assert(g.enter(0));
  s.heritage.ore.fill(0);
  const e = g.enemies[0];
  H.earn(g, e);
  assert.equal(s.heritage.ore[0], 0);
  H.earn(g, { ...e, elite: 1 });
  assert.equal(s.heritage.ore[0], 1);
  const boss = { kind: 2 };
  H.earn(g, boss);
  assert.equal(s.heritage.ore[0], 3);
  s.bag = Array.from({ length: 36 }, () => ({ ...s.equip[0], locked: true }));
  const item = { ...s.equip[0], tier: 3 };
  H.roll(g, boss, item);
  assert.equal(item.soul, 2);
  g.collect({ gear: item });
  assert.equal(s.bag.length, 36);
  assert.equal(s.heritage.ore[0], 6);
  g.zone = 4;
  s.heritage.ore[3] = 999999998;
  H.earn(g, boss);
  assert.equal(g.echo.earned[3], 1);
  H.earn(g, boss);
  assert.equal(g.echo.earned[3], 1);
  const g2 = practice([0]).g;
  H.earn(g2, boss);
  assert.equal(g2.echo.earned[0], 0);
});
test("a returning blade has one swept hit per leg and cannot recurse, add star charge or pass walls", () => {
  const { g, e, h, z, events } = practice([0], 1);
  h.combo = 2;
  g.hit(e, 1, "blade");
  g.hit(e, 1, "blade");
  assert.equal(fires(events, 0), 1);
  tick(g, 1.2);
  assert.equal(contacts(events, 0).length, 2);
  assert.equal(
    z.damage[0],
    contacts(events, 0).reduce((n, c) => n + c.n, 0),
  );
  assert.equal(z.strikes[0], 1);
  assert.equal(z.effects.length, 0);
  const f = practice([0]);
  f.g.trail = {};
  f.g.combatFloor = (x, z) => z > 1.3;
  f.h.combo = 2;
  f.g.hit(f.e, 1, "blade");
  assert.equal(f.z.strikes[0], 0);
});
test("a fully wound weapon creates exactly three pulses, never a tap or a miss", () => {
  for (const weapon of [0, 3, 4]) {
    const { g, z, events } = practice([1], 0, weapon);
    assert(D.wind(g));
    assert(D.release(g));
    tick(g, 2.1);
    assert.equal(z.strikes[1], 0);
    g.art.wait = 0;
    g.art.valor = 100;
    assert(D.wind(g));
    tick(g, 4.9);
    assert.equal(fires(events, 1), 1, "charged " + weapon);
    assert.equal(contacts(events, 1).length, 3, "charged " + weapon);
  }
});

test("ice break splinters stagger ordinary enemies, bosses stay mobile", () => {
  const { g, e, z, events } = practice([2], 1);
  const boss = g.enemies[1];
  boss.kind = 2;
  g.hit(e, 10, "art", g.h, 5);
  assert.equal(z.strikes[2], 1);
  tick(g, 0.29);
  assert(e.stun > 0.7);
  assert(!(boss.stun > 0));
  assert.equal(contacts(events, 2).length, 3);
  assert.equal(z.strikes[2], 1);
});
test("three school hits must share a window; pursuit thunder lands on a moving target", () => {
  const { g, e, z, events } = practice([3]);
  const spell = (name) => g.hit(e, 1, name);
  spell("scorch");
  spell("frost");
  spell("chain");
  spell("echo");
  assert.equal(z.mask, 12);
  tick(g, 5.03);
  spell("meteor");
  spell("frost");
  assert.equal(z.strikes[3], 0);
  spell("chain");
  e.x += 4;
  tick(g, 0.85);
  assert.equal(contacts(events, 3).length, 3);
  assert.equal(z.strikes[3], 1);
  assert.equal(z.mask, 0);
});
test("thorn burst needs damage and a target and scales off actual missing health", () => {
  const { g, e, h, z } = practice([4]);
  h.inv = 0;
  g.hurt(25, e, "direct");
  const hp = h.hp;
  assert.equal(z.strikes[4], 1);
  tick(g, 0.2);
  assert(h.hp > hp);
  assert(z.damage[4] > 0);
  assert.equal(z.restored[4], h.hp - hp);
  h.inv = 0;
  g.hurt(25, e, "direct");
  assert.equal(z.strikes[4], 1);
  tick(g, 3.4);
  e.x = 15;
  h.inv = 0;
  g.hurt(20, e, "direct");
  const wounded = h.hp;
  tick(g, 0.1);
  assert.equal(h.hp, wounded);
});
test("the phoenix triggers below forty percent after a surviving hit and accounts for effective absorption", () => {
  const { g, e, h, z } = practice([5]);
  h.inv = 0;
  h.hp = Math.floor(0.39 * g.attributes.hp);
  g.hurt(1, e, "direct");
  assert(z.shield > 0);
  assert.equal(z.strikes[5], 1);
  const hp = h.hp,
    before = z.shield;
  h.inv = 0;
  g.hurt(5, e, "direct");
  assert.equal(h.hp, hp);
  assert.equal(z.spent[5], 5);
  assert.equal(z.shield, before - 5);
  tick(g, 3.1);
  assert(h.hp > hp);
  assert.equal(z.restored[5], h.hp - hp);
  tick(g, 3);
  assert.equal(z.shield, 0);
  const b = practice([5]);
  b.h.inv = 0;
  b.g.hurt(100000, b.e, "direct");
  assert.equal(b.z.strikes[5], 0);
  assert.equal(b.z.shield, 0);
});
test("the mirrored counter is directional, requires perfect timing, never double absorbs", () => {
  const { g, e, h, z, events } = practice([6], 1);
  g.enemies[2].z = h.z + 2;
  assert(D.guard(g));
  g.hurt(12, e, "claw");
  assert.equal(z.strikes[6], 1);
  assert(z.shield > 0);
  tick(g, 0.21);
  assert.equal(contacts(events, 6).length, 2);
  h.inv = 0;
  const a = h.hp,
    limit = z.shield;
  g.hurt(limit + 4, e, "direct");
  assert.equal(g.tally.absorbed, limit);
  assert.equal(z.spent[6], limit);
  assert.equal(h.hp, a - 4);
  const b = practice([6]);
  assert(D.guard(b.g));
  tick(b.g, 0.25);
  b.g.hurt(12, b.e, "claw");
  assert.equal(b.z.strikes[6], 0);
});
test("the afterimage stays at dash origin and refunds cooldown once per explosion", () => {
  const { g, h, z } = practice([7], 1);
  g.use(4);
  const cd = h.cd[4];
  assert.equal(z.strikes[7], 1);
  tick(g, 0.57);
  assert(z.damage[7] > 0);
  assert(Math.abs(h.cd[4] - Math.max(0, cd - 1.37)) < 0.01);
});
test("a real beast strike calls one wolf, while collateral damage cannot command the beast", () => {
  const { g, h, e, z, s } = practice([8]);
  s.quarry.rank[0] = 1;
  s.quarry.active = 0;
  g.recall();
  h.angle = Math.PI;
  assert(g.command());
  tick(g, 1.95);
  assert.equal(z.strikes[8], 1);
  assert.equal(g.tally.beastCasts, 1);
  assert(z.damage[8] > 0);
  assert(g.pet.cd < g.pet.stats.wait - 1);
  g.hit(e, 10, "soul8");
  assert.equal(z.strikes[8], 1);
});
test("solar ring binds only the first target and requires the knight to follow through", () => {
  const { g, e, h, z, events } = practice([9], 1);
  const a = g.enemies[1];
  h.mp = 0;
  g.hit(e, 10, "meteor");
  g.hit(a, 10, "meteor");
  g.hit(a, 1, "arrow");
  g.hit(e, 1, "scorch");
  assert.equal(z.strikes[9], 0);
  g.hit(e, 1, "blade");
  assert.equal(h.mp, 10);
  tick(g, 0.15);
  assert.equal(contacts(events, 9).length, 3);
});
test("frost burial follows the target until death and never follows a replacement", () => {
  const { g, e, z, events } = practice([10], 1);
  g.use(1);
  assert.equal(z.strikes[10], 1);
  tick(g, 0.23);
  assert.equal(contacts(events, 10).length, 0);
  e.hp = 0;
  tick(g, 0.07);
  assert.equal(contacts(events, 10).length, 2);
  tick(g, 1.5);
  assert.equal(contacts(events, 10).length, 2);
});
test("dash and primary attack send exactly three stars, remaining shots clear on restart", () => {
  const { g, e, z, events } = practice([11], 1);
  g.use(4);
  tick(g, 0.39);
  g.hit(e, 1, "arrow");
  tick(g, 0.6);
  assert.equal(contacts(events, 11).length, 3);
  assert.equal(z.wing, 0);
  const b = practice([11]);
  b.g.use(4);
  b.g.hit(b.e, 1, "arrow");
  assert.equal(b.z.effects.length, 3);
  assert(D.practice(b.g, 0, 0, true));
  tick(b.g, 1.6);
  assert.equal(b.g.echo.effects.length, 0);
  assert.equal(contacts(b.events, 11).length, 0);
});

test("search combines soul name, role, item slot, rank and material without matching bare equipment", () => {
  const { s } = city();
  const sword = { ...s.equip[0], soul: 1 },
    belt = { ...s.equip[7], soul: 1 };
  const items = [s.equip[0], sword, belt];
  assert.deepEqual(K.find(items, -1, "铸魂", 0), [1, 2]);
  assert.deepEqual(K.find(items, -1, "回猎 武锋 魂阶1", 0), [1]);
  assert.deepEqual(K.find(items, 7, "赤炉心 不熄", 0), [2]);
  assert.deepEqual(K.find(items, 0, "守誓", 0), []);
});
