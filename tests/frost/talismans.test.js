"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const root = "../../js/frost/";
const F = require(root + "model"),
  T = require(root + "talismans"),
  R = require(root + "relics"),
  K = require(root + "kits"),
  P = require(root + "physics"),
  C = require(root + "conditions"),
  D = require(root + "fencing");
function world(id, form = 0, tier = 3) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (name, p) => events.push([name, p]),
    () => 0.55,
  );
  const s = g.s;
  for (const site of s.relics.sites) Object.assign(site, { tier, won: tier, best: tier, last: 8 });
  if (id !== -1) assert(R.equip(g, id, form));
  return { g, s, events };
}
function setup(id, form = 0, tier = 3) {
  const w = world(id, form, tier);
  const { g } = w;
  assert(g.enter(0));
  g.intro = 0;
  const h = g.h;
  Object.assign(h, { x: 0, z: 2, angle: Math.PI });
  const ref = g.enemies[0];
  const [e, b, c] = (g.enemies = [0, 1, 2].map((i) => ({
    ...ref,
    x: 0,
    z: -i * 1.42,
    hp: 1e4,
    max: 1e4,
    kind: 0,
    stun: 0,
    cool: 9,
    angle: 0,
    knockX: 0,
    knockZ: 0,
  })));
  return { ...w, h, e, b, c };
}
function wait(g, n) {
  for (let i = 0; i < n; i++) g.step(0.01);
}
function dodge(g) {
  g.h.inv = 0.24;
  g.evading = 0.171;
  g.hurt(10, g.enemies[0], "claw");
}
test("the living lamp heals and replenishes only on one perfect evade or a weapon punish and respects cooldown", () => {
  for (let tier = 1; tier <= 3; tier++) {
    const { g, h, e } = setup(0, 0, tier);
    const p = T.values(0, tier),
      max = h.hp;
    h.hp = 12;
    h.mp = 10;
    h.inv = 0.1;
    g.hurt(12, e, "claw");
    assert.equal(g.relic.uses, 0);
    dodge(g);
    assert.equal(h.mp, 10 + p.mp);
    assert.equal(h.hp, 12 + Math.ceil(max * p.life * 0.01));
    dodge(g);
    assert.equal(g.relic.uses, 1);
    T.step(g, 3.41);
    e.opening = 0.4;
    g.hit(e, 15, "frost");
    assert.equal(g.relic.uses, 1);
    g.hit(e, 15, "blade");
    assert.equal(g.relic.uses, 2);
    assert.equal(g.relic.healed, h.hp - 12);
    assert.equal(g.relic.mana, h.mp - 10);
  }
});
test("one pursuit charge is spent after a punish, never by passive procs or a blocked strike", () => {
  const { g, e, b, c } = setup(0, 1);
  e.opening = 0.41;
  g.hit(e, 24, "blade");
  assert.equal(g.relic.extra, 0);
  assert.equal(g.relic.timer, 3);
  b.shield = true;
  g.hit(b, 30, "arrow");
  g.hit(e, 10, "astral");
  g.hit(c, 11, "reflect");
  assert.equal(g.relic.timer, 3);
  g.hit(c, 100, "spark");
  assert.equal(g.relic.extra, 1);
  const n = c.max - c.hp - 11;
  assert(n > 165);
  assert.equal(g.relic.timer, 0);
  g.hit(c, 100, "spark");
  assert(c.max - c.hp - 11 - n < n);
  T.step(g, 3.1);
  dodge(g);
  assert(g.relic.timer > 0);
  T.step(g, 3.01);
  g.hit(b, 30, "art");
  assert.equal(g.relic.extra, 1);
});
test("contact drill uses real normal speed and deals exactly one non-recursive shockwave, independent of display rate", () => {
  for (const hz of [24, 30, 60, 90, 144, 240]) {
    const { g, s, events } = world(1, 0);
    assert(D.practice(g, 0, 5));
    const start = JSON.stringify(s);
    g.use(0);
    for (let i = 0; i < hz; i++) g.step(1 / hz);
    assert.equal(g.relic.uses, 1);
    assert.equal(g.relic.hits, 2);
    assert.equal(g.tally.hits, 3);
    assert(g.relic.damage > 0);
    assert.deepEqual(
      events.filter(([name]) => name === "talisman").map(([, q]) => q.phase),
      ["trigger", "release"],
    );
    const damage = g.relic.damage;
    wait(g, 90);
    assert.equal(g.relic.damage, damage);
    assert(D.practice(g, 0, 5, true));
    assert.deepEqual(g.relic, T.state());
    assert.equal(JSON.stringify(s), start);
  }
});
test("wall speed is capped and spark damage is confined to a visible radius at the recorded impact", () => {
  const { g, h, e, b, c } = setup(1, 0, 2);
  g.relicCollision(h, e, 7);
  g.relicCollision(e, h, 7);
  g.relicCollision(e, null, 2.97);
  assert.equal(g.relic.uses, 0);
  Object.assign(e, { x: 10.681, z: 0, knockX: 7.8, knockZ: -4 });
  Object.assign(b, { x: 9, z: 0 });
  P.advance(g, 0.021);
  assert(g.relic.pending);
  assert.equal(g.relic.pending.damage, 2 * T.values(1, 2, 0).damage);
  assert.equal(g.relic.hits, 0);
  g.clearSight = (a, target) => target !== b;
  T.step(g, 0.09);
  assert.equal(g.relic.hits, 1);
  assert.equal(e.max - e.hp, g.relic.damage);
  assert.equal(b.hp, b.max);
  assert.equal(c.hp, c.max);
  g.relicCollision(e, null, 9);
  assert.equal(g.relic.uses, 1);
});
test("a kinetic mark belongs to exactly one fighter, and the follow-up loads actual armour pressure", () => {
  const { g, e, b } = setup(1, 1, 3);
  g.relicCollision(e, b, 6);
  assert.equal(g.relic.marked, e);
  g.hit(b, 10, "blade");
  g.hit(e, 10, "meteor", g.h, 0);
  assert.equal(g.relic.marked, e);
  g.hit(e, 10, "blade");
  assert.equal(g.relic.marked, null);
  assert.equal(g.relic.extra, 1);
  assert(e.breach > 0);
  assert.equal(g.breaks, 1);
  T.step(g, 2.5);
  g.relicCollision(e, null, 3);
  g.hit(e, 99999);
  assert.equal(g.relic.marked, null);
  assert.equal(g.relic.timer, 0);
});
test("astral instrument refunds half or full channels once and never a tap, failed cast or an empty lightning route", () => {
  for (let i = 1; i <= 3; i++) {
    const { g, e, h } = setup(2, 0);
    const cost = g.skillCost(i),
      cd = g.cooldown(i);
    h.mp = 0;
    assert(!g.use(i, e, 0.9));
    assert.equal(g.relic.uses, 0);
    h.mp = 80;
    assert(g.use(i, e, 0.49));
    assert.equal(g.relic.uses, 0);
    assert.equal(h.cd[i], cd);
    h.cd[i] = 0;
    h.mp = 80;
    assert(g.use(i, e, 0.5));
    assert.equal(g.relic.uses, 1);
    assert.equal(h.cd[i], cd * 0.74);
    assert.equal(h.mp, 80 - cost + 14);
    h.cd[i] = 0;
    h.mp = 80;
    g.use(i, e, 0.81);
    assert.equal(h.cd[i], cd);
    assert.equal(g.relic.uses, 1);
  }
  const { g } = setup(2, 0);
  g.enemies = [];
  assert(g.use(3, g.h, 1));
  assert.equal(g.relic.uses, 0);
});
test("the thunder echo snapshots the primed target, respects cover, and cannot follow a player home", () => {
  for (const i of [1, 2, 3]) {
    const { g, e, b, c, h, events } = setup(2, 1);
    g.lock = e;
    assert(g.use(i, e, 1));
    const q = g.relic.pending;
    assert(q);
    assert.equal(q.z, i === 1 ? h.z : e.z);
    assert.equal(q.x, 0);
    h.x = 8;
    b.shield = true;
    e.x = 9;
    c.x = 0;
    c.z = q.z + 0.6;
    g.clearSight = () => false;
    T.step(g, T.echo - 0.01);
    assert.equal(g.relic.hits, 0);
    assert(g.relic.pending);
    g.clearSight = () => true;
    T.step(g, 0.01);
    assert(!g.relic.pending);
    assert.equal(g.relic.hits, 1);
    assert.equal(
      events.filter(([name, p]) => name === "hit" && p.contact.source === "astral" && p.contact.school === 3)
        .length,
      1,
    );
    g.home();
    assert.deepEqual(g.relic, T.state());
  }
  const { g, e } = setup(2, 1);
  g.use(2, e, 1);
  assert(g.relic.pending);
  g.finish(false);
  assert.equal(g.relic.pending, null);
  assert(!g.relic.hits);
});
test("only a perfect frontal parry triggers slow tide, bosses resist and a wall stops the wave", () => {
  for (const how of ["front", "late", "ground", "rear"]) {
    const { g, e, b, c } = setup(3);
    b.kind = 2;
    g.clearSight = (a, d) => d !== c;
    assert(D.guard(g, e));
    if (how === "late") wait(g, 23);
    if (how === "rear") e.z = 3;
    g.hurt(12, e, how === "ground" ? "spell" : "claw", e);
    assert.equal(g.relic.uses, Number(how === "front"));
    if (how === "front") {
      assert.equal(C.ice(e), 1.8);
      assert.equal(C.ice(b), 0.54);
      assert.equal(C.ice(c), 0);
    }
  }
});
test("absorbing tide supplies a non-stacking ward and valor without consuming a larger ward", () => {
  for (const old of [0, 8, 200]) {
    const { g, h, e } = setup(3, 1);
    h.ward = old;
    g.art.valor = 0;
    assert(D.guard(g, e));
    g.hurt(12, e, "claw", e);
    const target = Math.ceil(g.attributes.hp * 0.12);
    assert.equal(h.ward, Math.max(target, old));
    assert.equal(g.relic.guard, h.ward - old);
    assert.equal(g.art.valor, 46);
    T.step(g, 3.5);
    T.parry(g);
    assert.equal(h.ward, Math.max(target, old));
    assert.equal(g.art.valor, 64);
  }
});
test("a full physical kit remembers the relic and facet but can never refund shards, change its rank or unlock one", () => {
  const { g, s } = world(0, 1, 2);
  assert(K.save(g, 0, "猎手"));
  assert.deepEqual(s.kits.plans[0].talisman, { id: 0, form: 1 });
  assert(R.equip(g, 2, 0));
  s.relics.sites[0].tier = s.relics.sites[0].best = s.relics.sites[0].won = 3;
  const r = s.relics.sites[0];
  r.shards = 378;
  assert(!K.preview(g, 0, false).differs);
  assert(K.preview(g, 0, true).differs);
  assert(!K.apply(g, 0, false));
  assert.equal(s.relics.active, 2);
  const next = new F.World(F.load(JSON.stringify(s), s.time));
  assert(K.apply(next, 0, true));
  assert.deepEqual(T.outfit(next.s), { id: 0, form: 1, tier: 3 });
  assert.equal(next.s.relics.sites[0].shards, 378);
  assert(R.equip(next, -1));
  assert(K.save(next, 1, "空手"));
  assert(R.equip(next, 1, 1));
  assert(K.apply(next, 1, true));
  assert.equal(T.outfit(next.s), null);
  const plan = s.kits.plans[0];
  for (const q of [
    null,
    { id: -1, form: 1 },
    { id: 1, form: 2 },
    { id: 2.4, form: 0 },
    { id: 5, form: 0 },
    false,
  ]) {
    plan.talisman = q;
    assert(!K.preview(g, 0));
    assert.throws(() => F.load(JSON.stringify(s), s.time));
  }
  plan.talisman = { id: 3, form: 1 };
  s.relics.sites[3].tier = 1;
  assert(!K.preview(g, 0));
  delete plan.talisman;
  assert.deepEqual(K.preview(g, 0).talisman, T.pick(s));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
