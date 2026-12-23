"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  W = require("../../js/frost/wreck"),
  C = require("../../js/frost/civic"),
  V = require("../../js/frost/convoy"),
  A = require("../../js/frost/arsenal"),
  D = require("../../js/frost/fencing"),
  I = require("../../js/frost/impact");
const clock = (g, n) => {
  for (let i = 0; i < Math.round(n * 40) && !g.result; i++) g.step(0.025);
};
const restore = (s) => F.load(JSON.stringify(s), s.time);
function crew(port = 0, prepared = false) {
  const s = prepared ? require("./homecoming").voyage(3, undefined, undefined, false, true).s : F.initial(0);
  let seed = 77;
  const events = [];
  const g = new F.World(
    s,
    (type, p) => events.push({ type, p }),
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  const c = s.civic;
  s.buildings[0].level = Math.max(2, g.hall);
  if (!c.open) assert(C.found(g));
  c.goods.fill(20);
  const q = V.proposal(c, C.pier(s), port, 2, 1);
  assert(C.sail(g, q));
  const id = q.leg.id;
  return { s, g, c, q, id, events, depart: (rank = 1) => g.rescue(port, id, rank) };
}
function boss(port = 0, rank = 1) {
  const env = crew(port, rank > 1),
    { g } = env;
  assert(env.depart(rank));
  const w = g.wreck;
  for (const b of w.boxes) {
    Object.assign(g.h, { x: b.x, z: b.z });
    clock(g, 0.1);
  }
  for (const e of g.enemies) g.hit(e, 1e6);
  clock(g, 0.8);
  assert.equal(g.wave, 3);
  const [a, b, heart] = w.body;
  return { ...env, w, a, b, heart };
}
test("a rescue is tied to exactly one distressed trade route and is repeatable after failure", () => {
  const { s, g, c, id, depart } = crew(1);
  assert.equal(V.phase(c.convoy.legs[1]), 1);
  assert(!g.accessible(W.zone));
  assert(!g.enter(W.zone));
  assert(!g.rescue(0, id));
  assert(!g.rescue(1, id - 1));
  assert(!g.rescue(1, id, 1.2));
  assert(!g.rescue(1, id, 2));
  assert(!g.rescue(1, id, 0));
  assert(depart());
  assert.equal(g.zone, W.zone);
  assert(!depart());
  assert(!C.unload(g, 1, id, V.receipt(c, c.convoy.legs[1], C.room(s), true), true));
  g.finish(true);
  assert.equal(g.result, null);
  g.hurt(1e6);
  assert.equal(g.result, "defeat");
  g.home();
  assert.equal(g.wreck, null);
  assert.equal(V.phase(c.convoy.legs[1]), 1);
  assert(depart());
  g.home();
  const copied = restore(s);
  assert(new F.World(copied).rescue(1, id, 1));
});
test("recovered cargo heals, protects and weakens both armored limbs once", () => {
  const { g, events, depart } = crew();
  assert(depart());
  const w = g.wreck,
    h = g.h;
  h.hp = 1;
  h.mp = 0;
  for (const b of w.boxes) {
    Object.assign(h, { x: b.x, z: b.z });
    clock(g, 0.1);
  }
  assert.equal(w.mask, 7);
  assert.equal(w.count, 3);
  assert.equal(events.filter((e) => e.type === "haul").length, 3);
  assert(h.hp > 25 && h.mp >= 35 && h.ward > 20);
  for (const e of g.enemies) g.hit(e, 1e6);
  clock(g, 0.7);
  assert.equal(w.body.length, 3);
  for (const e of w.body.slice(0, 2)) {
    assert.equal(e.dents, 1);
    assert.equal(e.hp, Math.ceil(e.max * 0.82));
  }
});
test("all crates are optional and the boarding phase cannot stall after the last raider", () => {
  const { g, depart } = crew();
  assert(depart());
  for (const e of g.enemies) g.hit(e, 1e6);
  clock(g, 1);
  assert.equal(g.wreck.count, 0);
  assert.equal(g.wave, 1);
  clock(g, 7);
  assert.equal(g.wave, 3);
  assert(g.enemies.every((e) => e.max === e.hp));
});
test("anchor and mortar are fixed separate targets that can be interrupted independently", () => {
  const { g, w, a, b, heart } = boss();
  assert(heart.shield);
  const before = heart.hp;
  g.hit(heart, 1e6);
  assert.equal(heart.hp, before);
  assert.notEqual(g.nearest(heart), heart);
  const origin = { x: a.x, z: a.z };
  g.moveBy(a, 10, 10);
  assert.equal(a.x, origin.x);
  assert.equal(a.z, origin.z);
  g.intro = 0;
  a.cool = b.cool = 0;
  clock(g, 0.025);
  assert(a.cast && b.cast);
  a.strain = I.limit(a) - 1;
  g.hit(a, 1, "blade", g.h, 3);
  assert(!a.cast);
  assert.equal(w.stops, 1);
  assert(b.cast && b.cast.id === 3);
  assert(a.breach > 0);
  g.hit(b, 1e6);
  assert(heart.shield);
  assert.equal(w.downs, 1);
  g.hit(a, 1e6);
  assert(!heart.shield);
  assert(heart.breach > 2.8 && w.open);
  assert.equal(w.downs, 2);
  assert.equal(w.hazards.length, 0);
});
test("a frontal brace can throw an incoming shell back into the arm", () => {
  const { g, w, b } = boss();
  g.intro = 0;
  const h = g.h;
  h.inv = 0;
  h.ward = 0;
  h.x = b.x;
  h.z = b.z + 6;
  h.angle = Math.PI;
  w.hazards.push({ x: h.x, z: h.z, t: 0.02, max: 0.9, r: 1.7, id: 3, owner: b });
  const before = h.hp;
  assert(D.guard(g, b));
  clock(g, 0.05);
  assert.equal(h.hp, before);
  assert.equal(g.art.parried, 1);
  assert(b.hp < Math.ceil(b.max * 0.82));
});
test("swept telegraphs share their dimensions with the damage resolver", () => {
  assert(W.ribbon({ x: 3, z: 0.3 }, 0, 0, Math.PI / 2, 5, 0.45));
  assert(!W.ribbon({ x: 3, z: 1 }, 0, 0, Math.PI / 2, 5, 0.45));
  assert(!W.ribbon({ x: 6, z: 0 }, 0, 0, Math.PI / 2, 5, 0.45));
  const { g, w, heart } = boss();
  const h = g.h;
  h.inv = 0;
  h.ward = 0;
  h.x = 0;
  h.z = 0;
  const wash = () => ({ id: 6, x: 0, z: 0, r: 3.5, safe: 0, along: true, t: 0.01 });
  w.hazards.push(wash());
  clock(g, 0.025);
  const safe = h.hp;
  h.z = 7;
  w.hazards.push(wash());
  clock(g, 0.025);
  assert(h.hp < safe);
  h.inv = 0;
  const hp = h.hp;
  w.hazards.push({ id: 4, x: 0, z: 0, owner: heart, t: 0, r: 5, speed: 60, spent: false });
  W.tick(g, 0.088);
  assert(h.hp < hp);
  const hit = h.hp;
  h.inv = 0;
  W.tick(g, 0.088);
  assert.equal(hit, h.hp);
});
test("retrieved goods and boss rewards settle once, with route-specific legendary slots", () => {
  for (const port of [0, 1, 2, 3]) {
    const { g, s, c, w, a, b, heart, id } = boss(port, 3);
    const l = c.convoy.legs[port];
    assert.equal(V.phase(l), 1);
    g.hit(a, 1e6);
    g.hit(b, 1e6);
    g.hit(heart, 1e6);
    const item = g.drops.at(-1).gear;
    assert(W.slots[port].includes(item.slot));
    assert.equal(item.tier, 3);
    assert.equal(A.profile(item).holes, 3);
    clock(g, 0.1);
    assert.equal(g.result, "victory");
    assert(w.settled);
    assert.equal(V.phase(l), 2);
    assert.equal(l.saved, 3);
    assert.equal(c.convoy.gold, 0);
    assert(!W.settle(g));
    const summary = structuredClone(g.summary);
    g.finish(true);
    assert.deepEqual(g.summary, summary);
    assert.deepEqual(restore(s), s);
    g.home();
    assert(!g.rescue(port, id, 3));
    C.advance(s, 1, 5 * V.terms(l).back);
    assert.equal(c.convoy.saves[port], 1);
    assert.equal(c.convoy.best[port], 3);
    assert.equal(W.peak(s, port), 7);
    assert.deepEqual(restore(s), s);
  }
});

test("rescue grants the actual rolled item to the chest when the pack is full and reserves the last space otherwise", () => {
  const K = require("../../js/frost/kits");
  for (const [bag, locker, place] of [
    [36, 71, "装备箱"],
    [35, 72, "背包"],
    [36, 72, "背包与装备箱均满 · 已分解"],
  ]) {
    const { s, g, w, a, b, heart } = boss(2, 3);
    const fill = (n) => Array.from({ length: n }, () => ({ ...A.blank(8), locked: true }));
    s.bag = fill(bag);
    s.kits.chest = fill(locker);
    g.collect({ gear: A.blank(3) });
    g.hit(a, 1e6);
    g.hit(b, 1e6);
    g.hit(heart, 1e6);
    clock(g, 0.05);
    assert.equal(g.result, "victory");
    assert.equal(w.destination, place);
    assert(A.profile(w.prize).holes === 3);
    assert.equal(s.bag.includes(w.prize), place === "背包");
    assert.equal(s.kits.chest.includes(w.prize), place === "装备箱");
    assert.equal(s.bag.length, K.carry);
    assert.equal(s.kits.chest.length, K.capacity);
    assert.deepEqual(restore(s), s);
  }
});
test("deck corners clip all movement inputs and safe currents agree exactly with the painted band", () => {
  const { g, w } = boss(2);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p = { x: 0, z: 0 };
      W.move(p, x * 80, z * 80);
      assert(W.inside(p.x, p.z));
      W.move(p, x * 7, z * 7);
      assert(W.inside(p.x, p.z));
      W.move(p, 0, -z * 29);
      assert(W.inside(p.x, p.z) && Math.sign(p.z) === -z);
    }
  for (const along of [true, false])
    for (const safe of [-2.921, 2.921]) {
      const r = 3.697;
      for (const sign of [-1, 1])
        for (const off of [-0.001, 0.001]) {
          const p = safe + sign * (r + off);
          const h = g.h;
          Object.assign(h, { x: along ? 0 : p, z: along ? p : 0, inv: 0, ward: 0, hp: g.attributes.hp });
          w.hazards = [{ id: 6, x: 0, z: 0, safe, t: 0.01, along, r }];
          W.tick(g, 0.025);
          assert.equal(h.hp < g.attributes.hp, off > 0);
        }
    }
});
test("the bestiary shares actual break thresholds and elemental armor with all harbors", () => {
  for (const port of [0, 1, 2, 3]) {
    const { w } = boss(port, 3);
    for (const e of w.body) {
      const specimen = W.profile(e.deep, port);
      assert.equal(I.limit(e), I.limit(specimen));
      for (let j = 0; j < 4; j++)
        assert.equal(A.resistance(W.zone, e, j), A.resistance(W.zone, { ...specimen, dents: e.dents }, j));
    }
  }
});

test("each severed arm releases only its matching clasp, and fury follows the actual heart threshold", () => {
  for (const first of [0, 1]) {
    const { g, w, heart } = boss(3, 3);
    assert.equal(heart.clasps, 3);
    g.hit(w.body[first], 1e6);
    assert.equal(heart.clasps, 1 << (1 - first));
    assert(heart.shield);
    g.hit(w.body[1 - first], 1e6);
    assert.equal(heart.clasps, 0);
    assert(!heart.shield);
    heart.hp = Math.floor(heart.max * 0.51);
    assert(!heart.red);
    clock(g, 2.311);
    assert(heart.red && w.fury);
  }
});
