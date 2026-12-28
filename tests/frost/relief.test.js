"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { town, beginner } = require("./winter-run");
const W = require("../../js/frost/bastion"), R = require("../../js/frost/relief");
const O = require("../../js/frost/ordnance"), B = require("../../js/frost/breakwater");
const Winter = require("../../js/frost/winter"), UI = require("../../js/frost/relief-ui");
const F = require("../../js/frost/model");

function sortie(lead = 1, make = town) {
  const log = [];
  const g = make(71, (key, p) => {
    if (key === "relief") log.push({ ...p, load: p.cart.load, hp: p.cart.hp, z: p.cart.z });
  });
  assert(g.enterWinter(1, lead));
  return { g, log };
}
function settle(g, hz, until = () => !!g.result, orders = null, seconds = 105) {
  for (let i = 0; i < hz * seconds && !until() && !g.result; i++) {
    if (orders) orders(g, i);
    g.step(1 / hz);
  }
  assert(until(), "stalled on wave " + g.wave + " at " + g.time);
}
function escort(g) {
  const c = g.siege.relief.cart;
  const x = c.x + (c.x > 0 ? -1.39 : 1.39) - g.h.x, z = c.z - g.h.z + 0.18;
  const d = Math.hypot(x, z);
  const moving = R.pending(g) && d > 0.16;
  g.move.x = moving ? x / d : 0;
  g.move.z = moving ? z / d : 0;
  if (R.canRush(g)) assert(R.rush(g));
}
function fight(g) {
  if (g.enemies.length) {
    if (g.nearest(g.h, 4.6)) g.use(1);
    g.use(3);
    g.use(2);
    g.use(0);
  }
}
function rescue(g) {
  escort(g);
  fight(g);
}
function reconcile(g) {
  const q = g.siege.relief;
  const total = (pick) => q.carts.reduce((v, c) => v + pick(c), 0);
  assert.equal(q.saved, total(c => Number(c.outcome === "arrived")));
  assert.equal(q.lost, total(c => Number(c.outcome === "lost")));
  for (const key of ["guarded", "mended", "shoved", "orders"]) assert.equal(q[key], total(c => c[key]));
  assert.deepEqual(q.carts.map(c => c.lane), q.carts.map((c, i) => (q.lead + i) % 3));
  for (const c of q.carts) {
    assert.equal(c.hp, c.max + c.mended - c.lost.reduce((a, b) => a + b));
    assert(c.hp >= 0 && c.hp <= c.max);
    assert(c.mended >= 0 && c.mended <= R.rules.maxMend);
    assert(c.z >= R.start && c.z <= c.goal + 1e-8);
    assert.equal(c.moved, c.z - R.start);
    if (c.outcome === "arrived") assert(Math.abs(c.goal - c.z) < 1e-7 && c.hp);
  }
  assert.equal(g.siege.repairs, g.siege.gates.reduce((sum, q) => sum + q.account.healed, 0));
  assert.equal(g.siege.broken, g.siege.gates.filter(q => !q.hp).length);
}
test("no vehicle or supply for an ordinary defence, invalid lead, unsigned town or closed sortie", () => {
  const g = town();
  for (const bad of [-2, 3, 0.1, null, true, "2", NaN, Infinity]) {
    assert.equal(R.begin(bad), null);
    assert(!g.enterWinter(1, bad));
    assert(g.town);
  }
  assert(!new F.World(F.initial(0), () => {}, () => 0.4).enterWinter(1, 0));
  assert(g.enter(W.zone, 1));
  assert.equal(g.siege.relief, null);
  assert(!R.pending(g) && !R.rush(g));
  assert(g.enemies.every(e => !e.raider));
  assert.equal(UI.report(g), "");
  g.home();
  assert(g.enterWinter(1, 2));
  assert(!R.rush(g));
  const before = structuredClone(g.s.civic.winter);
  g.home();
  assert(!R.pending(g) && !R.rush(g));
  assert.deepEqual(g.s.civic.winter, before);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
});

test("three routes and three simulation rates let a real two-level settlement reach the gates", () => {
  for (const lead of [0, 1, 2]) for (const hz of [30, 60, 144]) {
    const { g, log } = sortie(lead, beginner);
    const seals = g.s.civic.seals;
    assert.equal(g.s.level, 2);
    settle(g, hz, undefined, rescue);
    assert.equal(g.result, "victory");
    const q = g.siege.relief;
    assert.equal(q.saved, 3);
    assert(q.orders);
    assert.equal(g.s.civic.winter.wins[0], 1);
    assert.equal(g.s.civic.winter.full[0], 1);
    assert.equal(g.s.civic.seals - seals, 3);
    assert.equal(g.s.bastion.wins[0], 1);
    assert.deepEqual(log.filter(p => p.kind === "depart").map(p => p.load), [0, 1, 2]);
    assert.deepEqual(log.filter(p => p.kind === "arrived").map(p => p.load), [0, 1, 2]);
    assert.equal(log.filter(p => p.kind === "rush").length, q.orders);
    assert(!R.rush(g) && !W.settle(g) && !Winter.settle(g));
    assert.match(UI.report(g), /运抵 3 \/ 3/);
    assert.equal((UI.report(g).match(/送达/g) || []).length, 3);
    reconcile(g);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});

test("a strong wall can win a normal defence but lose the shipment forever, with no bonus or flag", () => {
  const { g, log } = sortie(2);
  const seals = g.s.civic.seals;
  settle(g, 60);
  assert.equal(g.result, "victory");
  assert(g.siege.settled && g.s.bastion.wins[0]);
  assert.equal(g.siege.relief.saved, 0);
  assert.equal(g.s.civic.winter.wins[0], 0);
  assert.equal(g.s.civic.seals, seals);
  assert(!Winter.owns(g.s.civic.winter, 1));
  assert.equal(log.filter(p => p.kind === "lost").length, 3);
  assert.match(UI.report(g), /车毁/);
  reconcile(g);
  g.home();
  assert(g.enterWinter(1, 0));
  assert.equal(g.siege.relief.orders, 0);
  assert.equal(g.siege.relief.carts.length, 1);
  settle(g, 60, undefined, rescue);
  assert.equal(g.s.civic.winter.wins[0], 1);
  assert.equal(g.s.bastion.wins[0], 2);
});

test("losing the receiving gate fails its shipment even when the load itself is undamaged", () => {
  const { g, log } = sortie(0, beginner);
  assert.match(UI.report(g), /未入闸/);
  assert.match(UI.report(g), /未发车/);
  settle(g, 60);
  assert.equal(g.result, "defeat");
  const c = g.siege.relief.cart;
  assert.equal(c.hp, c.max);
  assert.equal(c.outcome, "lost");
  assert.equal(g.siege.gates[c.lane].hp, 0);
  assert.equal(log.filter(p => p.kind === "lost" && p.cart === c).length, 1);
  assert.match(UI.report(g), /闸门失守/);
  assert(!g.convoyPrize && !g.s.civic.winter.wins[0]);
  reconcile(g);
});

test("a two-cart tier clear, full rescue and replay award each charter exactly once across saves", () => {
  const { run, duel } = require("./homecoming");
  const setup = town(201);
  for (const rank of [1, 2, 3]) {
    assert(setup.enter(W.zone, rank));
    duel(setup, true);
    setup.home();
  }
  let next = setup.s;
  const seals = next.civic.seals;
  for (const [i, bonus] of [2, 1, 0].entries()) {
    const g = run(71, F.load(JSON.stringify(next), next.time));
    assert(g.enterWinter(4, 1));
    settle(g, 60, undefined, i ? rescue : fight);
    const q = g.siege.relief;
    assert.equal(g.result, "victory");
    assert.equal(q.saved, i ? 3 : 2);
    assert.equal(g.s.civic.winter.wins[3], i + 1);
    assert.equal(g.s.civic.winter.full[3], i);
    assert.equal(g.s.civic.seals - seals, i ? 3 : 2);
    assert.equal(g.convoyPrize.seals, bonus);
    assert(Winter.owns(g.s.civic.winter, 1));
    assert.equal(Winter.owns(g.s.civic.winter, 2), i > 0);
    if (!i) {
      const work = q.carts[1];
      assert.equal(work.outcome, "lost");
      assert(work.lost[0] > 0 && work.lost[1] > 0);
      assert.match(UI.report(g), /钳击 −/);
    }
    reconcile(g);
    g.home();
    next = g.s;
    assert.deepEqual(F.load(JSON.stringify(next), next.time), next);
  }
});

test("running the carts through without fighting is insufficient if two gates fall", () => {
  const { g } = sortie(1);
  settle(g, 60, undefined, escort);
  assert.equal(g.result, "defeat");
  assert.equal(g.siege.relief.saved, 3);
  assert.equal(g.siege.broken, 2);
  assert(!g.siege.settled && !g.s.bastion.wins[0] && !g.s.civic.winter.wins[0]);
  assert(g.siege.relief.shoved >= 2);
  reconcile(g);
});

test("the last enemy can fall before the cart reaches the gate, without spending settlement twice", () => {
  const { g } = sortie();
  const waiting = () => R.pending(g) && !g.enemies.length;
  for (const wave of [1, 2, 3]) {
    settle(g, 60, waiting, fight);
    const q = g.siege.relief, wagon = q.cart;
    assert.equal(g.wave, wave);
    assert(!W.settle(g) && !Winter.settle(g) && !g.result);
    assert(!g.s.bastion.wins[0]);
    settle(g, 60, () => wagon.outcome === "arrived", null, 6);
    assert.equal(q.saved, wave);
    assert.equal(q.carts.filter(c => c === wagon).length, 1);
    if (wave < 3) assert.equal(g.wave, wave + 1);
  }
  assert.equal(g.result, "victory");
  reconcile(g);
});

test("holding movement across a cleared lane cannot pin a driver between the player and the gate", () => {
  const times = [];
  for (const hz of [30, 60, 144]) {
    const { g } = sortie(1);
    const c = g.siege.relief.cart;
    let touched = false;
    settle(g, hz, () => g.wave === 2, () => {
      if (g.enemies.length) fight(g);
      else {
        g.move.x = Math.sign(c.x - g.h.x);
        g.move.z = 0;
      }
      if (c.yielding.has(g.h)) touched = true;
      assert(R.free(g, g.h.x, g.h.z, 0.3429));
    }, 8);
    assert(touched);
    assert.equal(c.outcome, "arrived");
    assert.equal(c.yielding.size, 0);
    times.push(g.time);
  }
  assert(Math.max(...times) - Math.min(...times) < 0.08);
});

test("the first real pincer stroke halts a blocked cart, which a nearby order frees exactly once", () => {
  for (const hz of [30, 60, 144]) {
    const { g, log } = sortie();
    const c = g.siege.relief.cart;
    settle(g, hz, () => c.hit > 0, null, 4);
    assert.equal(c.lost[0], 19);
    assert(c.stopped > 0 && c.blocker && !R.rush(g));
    const z = c.z, blocker = c.blocker;
    for (let i = 0; i < hz / 5; i++) g.step(1 / hz);
    assert.equal(c.z, z);
    g.moveBy(g.h, c.x - 1.54 - g.h.x, c.z - g.h.z);
    assert(R.rush(g) && !R.rush(g));
    assert.equal(c.cooldown, R.rules.cooldown);
    assert.equal(c.sprint, R.rules.duration);
    settle(g, hz, () => c.z - z > 3.85, null, 1.8);
    assert(c.z - blocker.z > 0.4);
    assert.equal(c.orders, 1);
    assert.equal(c.shoved, 1);
    assert.equal(log.filter(p => p.kind === "shove").length, 1);
    assert.equal(log.filter(p => p.kind === "hit").length, 1);
    assert(!R.rush(g));
    reconcile(g);
  }
});

test("a stationary load intercepts a real shell, sprinting out of its previous blast radius avoids it", () => {
  for (const hz of [30, 60, 144]) for (const ordered of [false, true]) {
    const { g, log } = sortie(0);
    settle(g, hz, () => g.wave === 2, fight);
    const c = g.siege.relief.cart, gun = g.enemies.find(e => e.kind === 1);
    g.moveBy(g.h, c.x - 1.68 - g.h.x, c.z - g.h.z);
    // Exercise this mounting, charge, barrel, flight, deck and hit
    // callback in isolation, without the rest of the second broadside.
    g.intro = -0.001;
    W.wind(g, gun, 1, c);
    const round = O.release(gun, gun.aim.guns[0], 17);
    if (ordered) assert(R.rush(g));
    let live = true;
    const dt = 1 / hz;
    for (let i = 0; i < 3 * hz && live; i++) {
      g.time += dt;
      g.intro -= dt;
      if (ordered) R.tick(g, dt, () => {});
      live = O.advance(g, round, dt, null, (world, target, n) => R.damage(world, target, n, 1));
    }
    assert(!live);
    assert.equal(round.contact.kind, ordered ? "land" : "gate");
    if (ordered) {
      assert(Math.hypot(round.x - c.x, round.z - c.z) > O.blast);
      assert.equal(c.lost[1], 0);
    } else {
      assert.equal(round.contact.wall, c);
      assert.equal(c.lost[1], 10);
      assert.equal(c.guarded, 7);
    }
    assert.equal(log.filter(p => p.kind === "hit" && p.load === 1).length, Number(!ordered));
    reconcile(g);
  }
});

test("the carrier's working ram hits the moving hull at the same cost across frame rates", () => {
  const marks = [];
  for (const hz of [30, 60, 144]) {
    const { g } = sortie(2);
    settle(g, hz, () => g.wave === 3, fight);
    const c = g.siege.relief.cart, boss = g.enemies.find(e => e.kind === 2);
    W.wind(g, boss, 2, c);
    settle(g, hz, () => !!g.siege.lastRam, null, 4);
    const m = g.siege.lastRam.wall;
    assert.equal(m.wall, c);
    assert(m.speed > 0 && m.cost >= 1);
    assert.equal(m.cost, c.lost[2]);
    assert.equal(c.shoved, 0);
    assert(g.siege.gates.every(q => q.account.losses[2] === 0));
    marks.push(m.cost);
    reconcile(g);
  }
  assert.equal(new Set(marks).size, 1);
});

test("an axle, deck and load have height-dependent swept contacts, and an empty corner stays clear", () => {
  const { g } = sortie(0);
  const c = g.siege.relief.cart, point = (x, y, z) => ({ x: x + c.x, y, z: z + c.z });
  const a = point(0, 1.15, 4), b = point(0, 1.15, -3);
  const front = B.gateFace(c, a, b, 0.1, 0, 1);
  assert(front.time > 0 && front.time < 1 && front.material === "wood");
  const wheel = B.gateFace(c, point(3, 0.4, 0), point(0, 0.4, 0), 0.052);
  assert(wheel.material === "plate" && wheel.nx > 0.9);
  assert(!B.gateFace(c, point(0, 2.3, 4), point(0, 2.3, -4), 0.15));
  assert(!B.gateFace(c, point(0.81, 1.15, 1), point(0.69, 1.15, 0.9), 0.088));
  assert(!R.free(g, c.x, c.z));
  assert(!R.free(g, c.x, c.z - 1.85, 0.2));
  assert(!g.combatFloor(c.x, c.z));
  const before = c.z;
  g.moveBy(g.h, c.x - g.h.x, 0);
  g.moveBy(g.h, 0, -22);
  assert(g.h.z > before + 1 && R.free(g, g.h.x, g.h.z, 0.342));
  g.moveBy(g.h, 2, 0);
  g.moveBy(g.h, 0, -22);
  assert(g.h.z < before);
});

test("proximity reduces actual damage, repairs are capped and the last grain cannot be counted twice", () => {
  const { g, log } = sortie(1);
  const q = g.siege.relief, c = q.cart;
  g.moveBy(g.h, c.x + 1.49 - g.h.x, c.z - g.h.z);
  assert(R.near(g, c));
  R.damage(g, c, 50, 0);
  assert.equal(c.hp, c.max - 29);
  assert.equal(c.guarded, 21);
  const old = c.hp;
  g.intro = -0.1;
  for (let i = 0; i < 320; i++) {
    g.time += 1 / 60;
    g.intro -= 1 / 60;
    g.moveBy(g.h, 0, c.z - g.h.z);
    R.tick(g, 1 / 60, () => {});
    if (i < 50) assert.equal(c.hp, old);
  }
  assert.equal(c.mended, R.rules.maxMend);
  assert.equal(log.filter(p => p.kind === "mend").reduce((sum, p) => sum + p.n, 0), c.mended);
  g.moveBy(g.h, 6, 0);
  assert(!R.near(g, c));
  R.damage(g, c, 1000, 2);
  R.damage(g, c, 1000, 2);
  assert.equal(c.hp, 0);
  assert.equal(c.lost[2], old + c.mended);
  assert.equal(log.filter(p => p.kind === "lost").length, 1);
  assert.equal(q.lost, 1);
  assert(!R.pending(g) && !R.canRush(g));
  assert(R.free(g, c.x, c.z));
  reconcile(g);
});
