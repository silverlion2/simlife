"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  B = require("../../js/frost/borough"),
  S = require("../../js/frost/sally"),
  M = require("../../js/frost/gatewatch"),
  UI = require("../../js/frost/sally-ui"),
  T = require("../../js/frost/sally-charter");
const { city, beginner, town, build, play, cast } = require("./sally-run"),
  { run } = require("./homecoming");
const { ground: D, war: K } = S;
const ix = B.index;
const next = (g) => g.advance(g.s.time + Math.ceil(5000 * g.period));
function starter() {
  const g = run();
  build(g, D.quarterPlan(g.s));
  assert(T.apply(g, T.review(g, true).token));
  assert(T.apply(g, T.review(g).token));
  next(g);
  next(g);
  return g;
}
function shot(r) {
  return {
    phase: r.phase,
    wave: r.wave,
    kills: r.kills,
    time: r.time,
    remaining: r.core.hp,
    scars: r.scars,
    guards: r.guards.map((u) => [u.id, u.at, u.hp, u.damage, u.used, u.restored]),
    waves: r.waves,
    award: r.award,
  };
}
test("The optional granary draft pays every board, stone and coin, then runs the first shift on real wages", () => {
  const g = run(),
    before = structuredClone(g.s);
  assert.equal(S.create(g), null);
  const ops = D.quarterPlan(g.s),
    q = B.quote(g.s, ops);
  assert.deepEqual(q.payment, [74, 34, 0, 0, 57]);
  assert(q.afford);
  assert.deepEqual(before, g.s);
  build(g, ops);
  assert.equal(g.s.civic.open, true);
  assert.deepEqual(g.s.stock, [1, 18, 6, 0, 23]);
  assert.deepEqual(D.quarterPlan(g.s), []);
  const book = T.review(g, true);
  assert.deepEqual(
    [book.before.thirsty, book.before.hungry, book.after.thirsty, book.after.hungry],
    [1, 1, 0, 0]
  );
  assert(T.apply(g, book.token));
  assert(!T.apply(g, book.token));
  assert.equal(T.review(g, true), null);
  const salary = T.review(g);
  assert.deepEqual([salary.first.duty, salary.second.duty], [1, 2]);
  assert.equal(g.s.civic.edict, null);
  assert(T.apply(g, salary.token));
  assert(!T.apply(g, salary.token));
  assert.equal(M.count(g.s), 0);
  next(g);
  assert.equal(M.count(g.s), 1);
  assert.equal(S.create(g), null);
  next(g);
  assert.equal(M.count(g.s), 2);
  assert.equal(g.s.civic.goods[3], 0);
  assert.equal(g.s.civic.edict.last.changes.at(-1), -1);
  assert.deepEqual(g.s.civic.edict.last.end, [6, 4]);
  for (let i = 0; i < 10; i++) {
    assert(S.create(g));
    next(g);
    assert.equal(g.s.civic.south.last.lit, 0);
    assert.equal(g.s.civic.south.last.bread, 3);
  }
});
test("A clerk cannot sign for a second owner, spend yesterday's food, or silently rearrange a developed town", () => {
  const g = run(),
    other = run();
  for (const h of [g, other]) build(h, D.quarterPlan(h.s));
  const q = T.review(g),
    street = T.review(g, true);
  assert.equal(T.apply(other, q.token), false);
  next(g);
  const before = structuredClone(g.s);
  assert.equal(T.apply(g, street.token), false);
  assert.equal(T.apply(g, q.token), false);
  assert.deepEqual(g.s, before);
  const mature = city();
  assert.equal(T.review(mature, true), null);
  assert(!T.review(mature).changed);
});
test("Defence-only drawing fits a populated village without covering or displacing a single home", () => {
  const g = run();
  build(g, B.settlement());
  const original = structuredClone(g.s);
  assert.deepEqual(D.quarterPlan(g.s), []);
  const draft = D.gatePlan(g.s),
    plan = B.quote(g.s, draft);
  assert.equal(plan.error, "");
  assert.deepEqual([plan.removed, plan.displaced, plan.moved], [0, 0, 0]);
  assert.deepEqual(
    draft.map((o) => B.address(o.at)),
    ["I6", "J6", "K6"]
  );
  assert.deepEqual(g.s, original);
  assert(B.network(plan.tiles).fort.lanes.some((row) => row.power));
  assert.deepEqual(D.gatePlan(beginner().s), []);
  assert.deepEqual(D.gatePlan(city().s), []);
});
test("Paid posts, prior ranks and the supplied wall are required, and a new watch cannot join a live round", () => {
  const g = starter(),
    s = g.s,
    order = s.bastion.muster.order;
  assert(!S.need(s));
  assert(S.need(s, 2));
  assert(S.need(s, 3));
  for (const rank of [-1, 0, 1.5, 4, NaN, Infinity, null, "1"]) assert.equal(S.create(g, rank), null);
  const r = S.create(g);
  assert.deepEqual(
    r.guards.map((u) => u.id),
    order.slice(0, 2)
  );
  const n = r.guards.length,
    roles = r.guards.map((u) => u.role);
  assert(S.start(g, r));
  const O = require("../../js/frost/ordinance");
  assert(C.edictApply(g, C.edictQuote(g, { ...O.policy(s), watch: 0 }).ticket));
  assert(M.equip(g, order[0], 2));
  next(g);
  S.tick(g, r, 0.25);
  assert(r.clock > 0.24);
  assert.equal(r.guards.length, n);
  assert.deepEqual(
    r.guards.map((u) => u.role),
    roles
  );
  assert.equal(S.create(g), null);
  assert.equal(M.count(s), 0);
});
test("The map uses complete footprints, real streets and distinct breach routes with no phantom walls", () => {
  const r = S.create(starter()),
    farm = r.by.get(ix(6, 3));
  const bakery = r.by.get(ix(9, 3));
  assert.equal(farm.list.length, 4);
  assert.equal(bakery.list.length, 2);
  for (const j of farm.list) assert.equal(D.site(r, j), farm);
  for (const t of [0, 1, 2])
    for (const start of D.shore) {
      const path = D.trail(r, start, t);
      assert.equal(path[0], start);
      assert.equal(path.at(-1), B.gate);
      assert.equal(new Set(path).size, path.length);
      for (let i = 1; i < path.length; i++) assert(B.options[path[i - 1]].includes(path[i]));
    }
  const field = D.field(r, 2);
  const gate = r.by.get(ix(8, 1));
  assert.equal(D.blocked(r, gate.at), gate);
  assert(S.turn(r, gate.at));
  assert.equal(D.blocked(r, gate.at), null);
  assert.notEqual(field, D.field(r, 2));
  assert(D.trail(r, D.shore[1]).includes(gate.at));
  assert(S.turn(r, gate.at));
  farm.hp = 0;
  D.connect(r);
  for (const j of farm.list) assert.equal(D.site(r, j), null);
  const wall = r.by.get(ix(7, 1)),
    tower = r.by.get(ix(6, 1));
  assert(tower.active);
  wall.hp = 0;
  D.connect(r);
  assert(!tower.active);
  assert.equal(r.towers, 0);
});
test("An archer walks down the real wall, under the arch and back up the correct ladder even when retasked", () => {
  const g = beginner(),
    r = S.create(g),
    [u, v] = r.guards;
  const tower = ix(6, 1),
    wall = ix(7, 1),
    gate = ix(8, 1);
  assert.equal(u.at, tower);
  assert.equal(u.y, 5.46);
  assert(!S.assign(r, u.id, v.at));
  assert(!S.assign(r, u.id, -1));
  assert(S.start(g, r));
  assert(S.assign(r, u.id, ix(9, 1)));
  let changed = false,
    vertical = 0,
    under = false;
  for (let i = 0; i < 380 && u.path.length; i++) {
    const { x, y, z } = u;
    S.tick(g, r, 1 / 60);
    assert(Math.abs(y - u.y) < 0.065);
    assert(Math.hypot(x - u.x, z - u.z) < 0.152);
    if (u.climb) {
      vertical++;
      assert(Math.hypot(x - u.x, z - u.z) < 1e-8);
      assert(u.post === tower || u.post === wall);
      if (!changed) {
        changed = true;
        assert(S.assign(r, u.id, ix(9, 1)));
      }
    }
    if (u.at === gate && u.y < 0.2) under = true;
  }
  assert(vertical > 65 && under);
  assert.equal(u.at, ix(9, 1));
  assert.equal(u.y, D.foot);
  assert(S.assign(r, u.id, gate));
  for (let i = 0; i < 210 && u.path.length; i++) S.tick(g, r, 1 / 60);
  assert.equal(u.post, gate);
  assert.equal(u.y, 4.034);
  assert(S.assign(r, u.id, tower));
  for (let i = 0; i < 340 && u.path.length; i++) S.tick(g, r, 1 / 60);
  assert.equal(u.post, tower);
  assert.equal(u.y, 5.46);
});
test("A paid carpenter moves to the nearest accessible edge, never into a kiln or inside a tower", () => {
  const r = S.create(starter()),
    u = r.guards[1];
  const kiln = r.by.get(ix(9, 3));
  const legal = D.choices(r, u, kiln.at);
  assert(S.assign(r, u.id, kiln.list.at(-1)));
  assert(legal.includes(u.at));
  assert(!kiln.list.includes(u.at));
  assert.equal(u.y, D.foot);
  assert(S.assign(r, u.id, ix(6, 1)));
  assert.notEqual(u.at, ix(6, 1));
  assert.equal(u.y, D.foot);
});
test("Planning, pause, blur-sized deltas, stale owners and disposed sessions do not run the simulation", () => {
  const g = beginner(),
    r = S.create(g),
    other = town();
  assert.equal(S.tick(g, r, 12), 0);
  assert(!S.start(other, r));
  assert(S.start(g, r));
  assert(!S.start(g, r));
  assert.equal(S.tick(other, r, 99), 0);
  for (const dt of [-1, 0, NaN, Infinity]) assert.equal(S.tick(g, r, dt), 0);
  S.tick(g, r, 90);
  assert(Math.abs(r.time - 0.4) < 1e-8);
  r.paused = true;
  const old = structuredClone(r);
  S.tick(g, r, 0.33);
  assert.deepEqual(r, old);
  assert(S.assign(r, r.guards[1].id, ix(11, 2)));
  assert(r.guards[1].path.length);
  r.paused = false;
  S.dispose(r);
  assert(!S.current(g, r));
  assert(!S.active(r));
  assert(!S.assign(r, 2, 7));
  assert.equal(S.tick(g, r, 22), 0);
});
test("Fixed 60 Hz waves remain identical at 30 fps, 144 fps and mixed render cadence", () => {
  const clocks = [[1 / 30], [1 / 144], [0.001, 0.09, 0.23, 1 / 55, 1 / 4]];
  const runs = clocks.map((steps) => {
    const g = starter(),
      r = S.create(g);
    for (let i = 0; S.active(r) && i < 80000; i++) {
      if (r.phase === "plan") assert(S.start(g, r));
      S.tick(g, r, steps[i % steps.length]);
    }
    assert.equal(r.phase, "won");
    return shot(r);
  });
  assert.deepEqual(runs[0], runs[1]);
  assert.deepEqual(runs[1], runs[2]);
});
test("Breach reports point back to completed parcels. Damage does not overwrite live construction or residents", () => {
  const g = starter(),
    c = g.s.civic;
  const before = structuredClone(c),
    r = S.create(g);
  for (const p of r.sites) {
    assert.notEqual(
      p.tile,
      c.south.tiles.find((t) => t.at === p.at)
    );
    for (const j of p.list) assert.equal(r.lots[j], p);
  }
  play(g, r);
  assert.equal(r.phase, "won");
  assert.equal(r.kills, 11);
  assert.equal(r.waves.length, 3);
  assert(r.waves.every((w) => w.clear));
  assert.equal(r.scars.length, r.broken);
  assert.equal(new Set(r.scars.map((t) => t.at)).size, r.broken);
  assert.deepEqual(c.south, before.south);
  assert.deepEqual(c.goods, before.goods);
  assert.deepEqual(c.edict, before.edict);
  assert.deepEqual(c.sally.wins, [1, 0, 0]);
  assert.equal(c.seals, before.seals + 1 + Number(!r.broken));
  assert.equal(S.tick(g, r, 1), 0);
  assert.match(UI.result(g, r), /桥头耐久/);
  for (const p of r.scars) assert(UI.result(g, r).includes("locate:" + p.at));
  const fresh = S.create(g, 1);
  for (const { at } of r.scars) assert.equal(fresh.by.get(at).hp, fresh.by.get(at).max);
});
test("Ordinary walls and crossfire decide the second defence, followed by repeatable victory without repeat awards", () => {
  const g = beginner(),
    c = g.s.civic,
    start = c.seals;
  const first = play(g, S.create(g), { order: cast, step: 0.25 });
  assert(first.award.first && first.award.fresh);
  assert.equal(c.seals, start + 2);
  const best = c.sally.best[0];
  play(g, S.create(g), { step: 0.2 });
  assert(c.sally.best[0] <= best && c.sally.wins[0] === 2);
  assert.equal(c.seals, start + 2);
  const old = structuredClone(c.sally);
  const fail = play(g, S.create(g, 2), { order: cast, step: 0.25 });
  assert.equal(fail.phase, "lost");
  assert.equal(fail.award, null);
  assert.deepEqual(c.sally, old);
  assert.equal(S.create(g, 3), null);
  build(g, [B.place(26, 16), B.place(27, 18), B.place(10, 16), B.place(6, 16)]);
  const strong = S.create(g, 2);
  assert.equal(strong.towers, 2);
  play(g, strong, { order: cast, step: 0.25 });
  assert.equal(strong.phase, "won");
  assert(strong.core.hp > 0 && strong.kills === 15);
  assert.equal(strong.towers,strong.sites.filter(p=>p.active&&p.hp>0).length);
  for(const t of strong.sites.filter(p=>p.k===18&&!p.hp))assert(strong.scars.some(q=>q.at===t.at));
  assert(M.equip(g,4,0));
  const cross = play(g, S.create(g,2),{order:cast,step:.25});
  assert.equal(cross.phase,"won");
  assert(cross.towers===2&&cross.scars.length===0);
  assert(cross.time<strong.time);
  assert(S.create(g, 3));
});
test("A six-billet city can complete every difficulty with the wages, powers and real fortifications it has built", () => {
  const g = city(51, 6);
  for (const id of g.s.bastion.muster.order) M.equip(g, id, 0);
  assert.equal(M.count(g.s), 6);
  for (const k of [1, 2, 3]) {
    const r = S.create(g, k);
    assert.equal(new Set(r.guards.map((u) => u.at)).size, 6);
    play(g, r, { order: cast, step: 0.4 });
    assert.equal(r.phase, "won", "rank " + k + " wave " + r.wave);
    assert.equal(r.kills, [11, 15, 22][k - 1]);
    assert.deepEqual(
      r.guards.map((u) => u.role),
      Array(6).fill(0)
    );
  }
  assert.deepEqual(g.s.civic.sally.wins, [1, 1, 1]);
});
test("Food and cloth can only be taken from the current warehouse on explicit relief, twice per session", () => {
  const g = city(),
    other = city(82),
    goods = g.s.civic.goods,
    r = S.create(g),
    u = r.guards[0];
  const initial = goods.slice();
  assert.equal(S.supply(g, r), false);
  assert(!S.relief(g, r, 1));
  assert(S.start(g, r));
  S.tick(g, r, 0.25);
  assert(!S.relief(g, r, 6));
  u.hp = 0;
  r.core.hp -= 64;
  assert(S.supply(g, r));
  assert(!S.relief(other, r, 1));
  for (const i of [0, 2, 3, 4, 5, 7, 8, -1, null, undefined, "6"]) assert(!S.relief(g, r, i));
  assert.deepEqual(goods, initial);
  r.paused = true;
  assert(S.relief(g, r, 1));
  assert(u.hp > 0);
  assert.equal(r.core.hp, r.core.max - 24);
  assert(S.relief(g, r, 6));
  assert(!S.supply(g, r));
  assert.equal(r.core.hp, r.core.max);
  assert(!S.relief(g, r, 1));
  assert.deepEqual(
    goods,
    initial.map((n, i) => n - (i === 3 ? 2 : i === 6 || i === 1 ? 1 : 0))
  );
  const copy = C.outlook(g.s, F.route(g.s)).next;
  assert.notEqual(copy.civic.goods, goods);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  S.dispose(r);
  assert(!S.relief(g, r, 1));
});
test("Triage can be ordered in place, and a shield interrupts a nearby wind-up with a single paid cooldown", () => {
  const g = city(),
    r = S.create(g),
    helper = r.guards.find((a) => a.role === 1),
    shield = r.guards.find((a) => a.role === 2);
  assert(S.assign(r, helper.id, B.gate));
  assert(S.assign(r, shield.id, D.shore[0]));
  assert(S.start(g, r));
  S.tick(g, r, 0.1);
  assert(!S.special(r, helper.id));
  r.core.hp -= 60;
  assert(S.special(r, helper.id));
  assert.equal(r.core.hp, r.core.max - 12);
  assert(!S.special(r, helper.id));
  const target = r.foes[0],
    oldHp = target.hp;
  assert(S.target(r, shield.id, target.id));
  assert(!S.target(r, shield.id, -1));
  assert(S.special(r, shield.id));
  assert(!S.special(r, shield.id));
  assert(target.stun > 0 && target.hp < oldHp);
  assert(!target.action);
  assert(r.events.some((e) => e.kind === "knock"));
});
test("A save validates the three independent ledgers and future projection keeps their arrays detached", () => {
  const g = beginner(),
    s = g.s;
  assert.equal(s.civic.sally, undefined);
  assert(S.valid(s));
  play(g, S.create(g));
  const q = s.civic.sally,
    own = structuredClone(q);
  const x = C.outlook(s, F.route(s)).next.civic.sally;
  for (const k of ["wins", "intact", "best"]) assert.notEqual(q[k], x[k]);
  x.wins[0]++;
  assert.deepEqual(q, own);
  for (const bad of [
    null,
    false,
    {},
    [],
    { ...own, more: 0 },
    { ...own, wins: [1, 0] },
    { ...own, intact: [2, 0, 0] },
    { ...own, wins: [1, 0, 1], best: [100, 0, 120] },
    { ...own, best: [0, 0, 0] },
    { ...own, best: [540001, 0, 0] },
    { ...own, wins: [NaN, 0, 0] },
    { ...own, intact: Array(3) },
    { ...own, wins: [1.01, 0, 0] },
  ]) {
    const copy = structuredClone(s);
    copy.civic.sally = bad;
    assert(!S.valid(copy), JSON.stringify(bad));
    assert.throws(() => F.load(JSON.stringify(copy), s.time), /存档/);
  }
});
