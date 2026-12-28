"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { build, play, town, city, cast } = require("./sally-run");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  S = require("../../js/frost/sally"),
  W = require("../../js/frost/counterweight"),
  A = require("../../js/frost/sally-battery");
const D = S.ground,
  K = S.war,
  M = K.bombard,
  E = B.engine;
const place = (g) => {
  const ops = D.yardPlan(g.s);
  build(g, ops);
  return ops.at(-1).at;
};
function order(g, i) {
  if (i === 2) assert(C.trade(g, 2, 5, C.quote(g.s.civic, 2).buy));
  assert(E.commit(g, E.quote(g, i)), E.reason(g.s, i));
}
function day(g, n) {
  C.advance(g.s, F.route(g.s), C.pace * n);
}
function setup(kind = 0, level = 1, number = 1) {
  const g = town(),
    at = place(g);
  for (let n = 1; n < number; n++) place(g);
  for (let i = 1; i < level; i++) build(g, [{ op: "rise", at }]);
  order(g, kind);
  day(g, Math.ceil(E.plans[kind].total / level));
  const r = S.create(g),
    gun = r.guns.find((t) => t.at === at);
  const point = B.point(B.index(0, kind ? 4 : 3));
  const fire = (x = point.x, z = point.z) => S.fire(g, r, at, kind, x, z);
  return { g, s: g.s, r, at, gun, point, fire };
}
function tick(g, r, n) {
  for (let i = 0; i < n; i++) S.tick(g, r, 1 / 60);
}
test("A dry run cannot spend player ammunition. Only a live, in-range shot from this town can", () => {
  const { g, s, r, at, gun, point, fire } = setup();
  const mag = s.civic.engine;
  const other = town();
  const before = structuredClone(s);
  assert(!fire());
  assert(S.start(g, r));
  assert(!S.fire(other, r, at, 0, point.x, point.z));
  for (const bad of [NaN, Infinity, undefined, 1, -1, 2.3, [], false, "0"]) {
    assert(!S.fire(g, r, at, bad, point.x, point.z));
  }
  for (const [x, z] of [
    [NaN, 42],
    [3, Infinity],
    [0, -77],
    [gun.x, gun.z],
    [gun.x + 7.999, gun.z],
    [gun.x, gun.z + 37.1],
  ]) {
    assert(!fire(x, z));
    assert(M.sight(r, at, 0, x, z).error);
  }
  assert.deepEqual(s, before);
  assert(fire());
  assert.equal(mag.bins[0], 2);
  assert(!fire());
  S.dispose(r);
  assert.equal(S.tick(g, r, 0.1), 0);
  assert(!fire());
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});
test("The workshop wind-up, airborne body and contact marker agree to a fixed step", () => {
  const { g, s, r, gun, point, fire } = setup();
  S.start(g, r);
  assert(fire());
  r.paused = true;
  tick(g, r, 1000);
  assert.equal(gun.action.t, 0);
  r.paused = false;
  tick(g, r, W.wind * 60 - 1);
  assert.equal(r.salvos.length, 0);
  tick(g, r, 1);
  const q = r.salvos[0];
  const p = W.at(q, q.flight);
  assert.equal(q.t, 0);
  assert(Math.abs(p.y - (D.foot + 0.025)) < 1e-7);
  assert(Math.abs(p.x - point.x) + Math.abs(p.z - point.z) < 1e-7);
  tick(g, r, Math.ceil(q.flight * 60));
  assert.equal(r.salvos.length, 0);
  assert.equal(r.zones[0].kind, 0);
  assert.equal(gun.kills, 1);
  assert.equal(gun.damage, 44);
  const hit = r.events.find((e) => e.source === "boulder");
  assert(hit && hit.vy < 0);
  assert.equal(gun.fired[0], 1);
  assert.equal(s.civic.engine.used[0], 1);
  assert.equal(r.kills, 1);
});
test("Campaign days continue to restock the paused siege, but cannot advance its cooldown", () => {
  const { g, r, gun, fire } = setup();
  order(g, 1);
  S.start(g, r);
  assert(fire());
  tick(g, r, 36);
  r.paused = true;
  const saved = structuredClone(gun);
  day(g, 3);
  S.tick(g, r, 0.3);
  assert.deepEqual(r.ammo, [2, 2, 0]);
  assert.deepEqual(gun, saved);
  r.ammo[1] = 70;
  assert.deepEqual(g.s.civic.engine.bins, [2, 2, 0]);
  S.tick(g, r, 0);
  assert.deepEqual(r.ammo, [2, 2, 0]);
  assert(!fire());
});
test("A moving squad walks into the spill and keeps burning after the two initial victims", () => {
  const { g, r, gun, fire } = setup(1);
  S.start(g, r);
  assert(fire());
  tick(g, r, 264);
  assert.equal(gun.damage, 38);
  assert.equal(r.zones.length, 1);
  assert.equal(r.foes[2].hp, r.foes[2].max);
  tick(g, r, 168);
  assert(gun.damage > 70 && r.foes[2].hp < r.foes[2].max);
  tick(g, r, 135);
  assert.equal(r.zones.length, 0);
  const damage = gun.damage;
  tick(g, r, 30);
  assert.equal(gun.damage, damage);
});
test("Nets slow all bodies in their footprint and make simultaneous impacts hit harder without stacking", () => {
  const { g, r, gun, fire } = setup(2);
  S.start(g, r);
  assert(fire());
  tick(g, r, 312);
  const e = r.foes[0];
  assert(e.snared);
  assert(Math.abs(e.speed - K.enemyStats[0].speed * 0.28) < 0.0001);
  const record = r.zones[0];
  const proxy = { ...record, id: 801, kind: 1, t: 0, span: 0.03, next: 0.01 };
  r.zones.push({ ...record, id: 800 });
  r.zones.unshift(proxy, { ...proxy, id: 802 });
  tick(g, r, 1);
  assert.equal(e.hp, e.max - 9);
  assert(gun.damage > 0);
  tick(g, r, 219);
  assert(r.foes.every((e) => !e.snared));
  assert(gun.delayed > 9 && gun.delayed <= 12.001);
});
test("Ballistic sight follows movement without warming or rewriting the simulation's path cache", () => {
  const { g, r, at, point } = setup();
  S.start(g, r);
  tick(g, r, 24);
  const q = M.sight(r, at, 0, point.x, point.z);
  const e = r.foes[0];
  r.fields.clear();
  const copy = structuredClone(e);
  const line = A.lead(r, e, W.wind + q.line.until);
  assert(line.length >= 3);
  assert.equal(r.fields.size, 0);
  assert.deepEqual(e, copy);
  const p = line.at(-1);
  assert(D.length(p, point) < 3);
});
test("A broken gate disconnects the far yard. It cannot stop a stone already in the air", () => {
  for (const released of [true, false]) {
    const { g, r, at, fire, gun } = setup();
    S.start(g, r);
    assert(fire());
    tick(g, r, released ? 142 : 111);
    assert.equal(r.salvos.length, +released);
    const gate = r.sites.find((s) => s.k === 17);
    gate.hp = 0;
    D.connect(r);
    assert(!gun.online);
    assert(M.status(r, gun, 0).includes("中断"));
    tick(g, r, 138);
    assert.equal(gun.action, null);
    assert.equal(gun.kills, +released);
    assert.equal(r.by.get(at).hp, r.by.get(at).max);
    assert.equal(g.s.civic.engine.used[0], 1);
    assert(!fire());
  }
});
test("Upgrading trades extra workers for range and reload. Two yards share the last round", () => {
  const { g, s, r, gun, point, fire } = setup(0, 3, 2);
  const second = r.guns.find((t) => t !== gun);
  assert.equal(gun.team, 4);
  assert.equal(second.team, 2);
  assert.deepEqual([gun.near, gun.far, gun.delay], [8, 45, 6]);
  assert.deepEqual([second.far, second.delay], [37, 9]);
  S.start(g, r);
  assert(fire());
  assert(S.fire(g, r, second.at, 0, point.x, point.z));
  tick(g, r, 367);
  assert.equal(r.ammo[0], 1);
  assert(fire());
  assert.equal(r.ammo[0], 0);
  assert.equal(s.civic.engine.used[0], 3);
  const award = play(g, r, { order: cast, step: 0.25 });
  assert.equal(award.phase, "won");
  assert.equal(r.waves.length, 3);
  assert.deepEqual(s.civic.engine.bins, [0, 0, 0]);
  assert.deepEqual(S.create(g).ammo, [0, 0, 0]);
});
test("The same real order and crew reproduce the same campaign at 60 Hz and 4 Hz", () => {
  const results = [];
  for (const per of [1 / 60, 0.25]) {
    const g = city(),
      at = place(g);
    order(g, 1);
    day(g, 3);
    const r = S.create(g);
    S.start(g, r);
    const p = B.point(B.index(2, 6));
    assert(S.fire(g, r, at, 1, p.x, p.z));
    play(g, r, { step: per });
    results.push([r.wave, r.time, r.phase, r.kills, r.scars, r.waves, r.guns, r.award, g.s.civic.engine]);
  }
  assert.deepEqual(...results);
});
