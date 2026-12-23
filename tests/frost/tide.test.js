"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  World,
  initial,
  load,
  dangerAt,
  route,
  ringRadius,
  tidePlans,
  shore,
  enrageAt,
} = require("../../js/frost/model");
const campaign = require("./campaign");

function start(s = initial(0), listener = () => {}, seed = 456) {
  return new World(s, listener, () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}
function advance(g, seconds, clock = false) {
  for (let n = 0; n < Math.round(seconds * 40); n++) {
    g.step(0.025);
    if (clock) g.advance(g.s.time + 25);
  }
}
function fight(g, zone, rank = 1) {
  assert(g.enter(zone, rank));
  for (let j = 0; j < 4800 && !g.result; j++) {
    // Follow play.js. A shipment after the killing step belongs to the
    // online report, outside the frozen combat receipt.
    g.advance(g.s.time + 25);
    const h = g.h;
    if (h.hp < g.attributes.hp * 0.54 && h.pots) g.use(5);
    if (g.nearest(h, 4)) g.use(1);
    g.use(3);
    g.use(2);
    g.use(0);
    g.step(0.025);
  }
  assert.equal(g.result, "victory");
}
test("legacy saves keep old inventories, city, sea routes and clear counts without a version reset", () => {
  const s = campaign();
  s.route = 2;
  const time = s.time;
  delete s.tide;
  const restored = load(JSON.stringify(s), time);
  assert.deepEqual(restored.tide, initial(time).tide);
  assert.equal(route(restored), 2);
  const g = start(restored);
  assert.equal(g.enter(3, 1), false);
  const copy = structuredClone(restored);
  delete copy.tide;
  assert.deepEqual(copy, s);
  for (const patch of [
    { tower: -1 },
    { crest: 1 },
    { tower: 4 },
    { sailing: 1 },
    { glass: "9" },
    { style: 0.5 },
    { kills: -1 },
    { scales: 1.5 },
  ]) {
    const corrupt = { ...s, tide: { ...restored.tide, ...patch } };
    assert.throws(() => load(JSON.stringify(corrupt), time), /存档/);
  }
});
test("only the strait grants glass, with every fifth victory, no duplicated or paused time, eight hours at most", () => {
  const g = start(),
    s = g.s;
  assert.equal(g.advance(42000), 4);
  assert.equal(s.tide.glass, 0);
  assert(g.setRoute(3));
  assert.equal(s.tick, 0);
  assert.equal(route(s), 3);
  assert(!g.setRoute(-1));
  assert(!g.setRoute(4));
  assert(!g.setRoute(1.5));
  assert.equal(g.advance(52000), 1);
  assert.equal(s.tide.glass, 3);
  assert.equal(g.advance(53000), 0);
  assert.equal(g.advance(52000), 0);
  assert.equal(g.advance(53000), 0);
  assert.equal(s.tick, 0.1);
  assert(!g.setRoute(3));
  assert.equal(s.tick, 0.1);
  const copy = load(JSON.stringify(s), 53000);
  const offline = start(copy);
  assert.equal(offline.advance(90000000), 2880);
  assert.equal(copy.tide.glass, 3 + 2880 + 576 * 2);
  assert.equal(copy.tide.scales, 0);
  assert.equal(copy.stock[3], 0);
  assert.equal(offline.h.ward, 0);
  copy.paused = true;
  assert.equal(offline.advance(100000000), 0);
  copy.paused = false;
  assert(offline.setRoute(1));
  assert.equal(offline.advance(100050000), 5);
  assert.equal(copy.tide.glass, 3 + 2880 + 576 * 2);
  assert.equal(route(copy), 1);
});
test("building and engraving are atomic and use the existing city, not a second base", () => {
  const g = start(),
    s = g.s;
  const before = structuredClone(s);
  assert(!g.improveTide("tower"));
  assert(!g.improveTide("crest"));
  assert(!g.improveTide("glass"));
  assert.deepEqual(s, before);
  g.setRoute(3);
  g.advance(50000);
  const short = structuredClone(s);
  assert(!g.improveTide("tower"), "missing soul core");
  assert.deepEqual(s, short);
  fight(g, 0);
  assert.equal(g.summary.scales, 0);
  assert.equal(s.tide.scales, 0);
  assert(!g.improveTide("tower"), "no upgrade in a result scene");
  g.home();
  const stock = [...s.stock],
    glass = s.tide.glass;
  const { cost } = tidePlans.tower[0];
  assert(g.improveTide("tower"));
  assert.deepEqual(
    s.stock,
    stock.map((n, i) => n - cost[i]),
  );
  assert.equal(s.tide.glass, glass - 4);
  assert.deepEqual(s.buildings, before.buildings);
  assert.equal(g.accessible(3), false, "the original court must still be cleared");
  assert(g.dye(2));
  assert(!g.dye(3));
  assert(!g.dye("1"));
  assert.equal(s.tide.style, 2);
  assert.deepEqual(load(JSON.stringify(s), s.time), s);
});
test("a simultaneous sea expedition refreshes a capped ward, blocks damage and never duplicates rewards", () => {
  const log = [],
    g = start(campaign(), (type, p) => log.push([type, p]));
  assert(g.enter(0));
  assert.equal(g.h.ward, 0);
  g.advance(g.s.time + 100000);
  assert.equal(g.h.ward, 12);
  assert.equal(log.filter(([k]) => k === "ward").length, 1);
  g.advance(g.s.time + 100000);
  assert.equal(g.h.ward, 12);
  assert.equal(log.filter(([k]) => k === "ward").length, 1);
  const hp = g.h.hp;
  g.hurt(7);
  assert.equal(g.h.hp, hp);
  assert.equal(g.h.ward, 5);
  advance(g, 0.35);
  g.hurt(17);
  assert.equal(g.h.hp, hp - 12);
  assert.equal(g.h.ward, 0);
  assert.deepEqual(
    log.filter(([k]) => k === "absorb").map(([, n]) => n),
    [7, 5],
  );
  g.s.paused = true;
  g.advance(g.s.time + 21000);
  assert.equal(g.h.ward, 0);
  g.s.paused = false;
  g.setRoute(0);
  g.advance(g.s.time + 21000);
  assert.equal(g.h.ward, 0);
  g.home();
  g.setRoute(3);
  g.enter(3);
  assert.equal(g.h.ward, 0);
  g.hurt(9999);
  g.advance(g.s.time + 10000);
  assert.equal(g.result, "defeat");
  assert.equal(g.summary.glass, 0);
  assert.equal(g.h.ward, 0);
  g.finish(true);
  assert.equal(g.s.tide.kills, 0);
});
test("aim freezes at cast, the fan wraps through ±π and the ring has one damaging half-metre edge", () => {
  const p = { x: 2, z: -1, angle: Math.PI - 0.008, arc: 0.54, r: 11, t: 0.3, max: 1.4, shape: "fan" };
  assert(dangerAt(p, { x: 1.96, z: -9 }));
  assert(!dangerAt(p, { x: 9, z: -9 }));
  assert(!dangerAt(p, { x: 2, z: -12.1 }));
  assert(!dangerAt(p, { x: 2, z: 2 }));
  const ring = { ...p, shape: "ring", max: 3.06, t: 2.36, r: 16.5 };
  assert.equal(ringRadius(ring), 0);
  assert(!dangerAt(ring, ring));
  ring.t = (ring.max - 0.78) * 0.5;
  assert(Math.abs(ringRadius(ring) - 8.25) < 0.00001);
  assert(dangerAt(ring, { x: 2, z: 7.7 }));
  assert(!dangerAt(ring, { x: 2, z: 7.8 }));
  assert(!dangerAt(ring, { x: 2, z: 2.3 }));
  const g = start(campaign());
  assert(g.enter(3));
  assert.equal(g.wave, 3);
  assert.equal(g.enemies.length, 1);
  advance(g, 1.55);
  const locked = g.danger[0];
  assert.equal(locked.shape, "fan");
  assert(dangerAt(locked, g.h));
  assert.equal(g.enemies[0].intent, locked);
  const angle = locked.angle;
  const hp = g.h.hp;
  g.direction(1, 0);
  advance(g, 0.994);
  assert.equal(locked.angle, angle);
  assert(!dangerAt(locked, g.h));
  advance(g, 0.53);
  assert.equal(g.h.hp, hp);
  g.moveBy(g.h, 90, 90);
  assert.equal(g.h.x, shore.x);
  assert.equal(g.h.z, shore.z);
  g.moveBy(g.h, -90, -90);
  assert.equal(g.h.x, -shore.x);
  assert.equal(g.h.z, -shore.z);
});
test("dive locks its landing, side steps dodge it, rage speeds up the next casts and emits more bolts", () => {
  for (const rage of [false, true]) {
    const g = start(campaign());
    g.enter(3);
    const boss = g.enemies[0];
    boss.turn = 1;
    if (rage) boss.hp = boss.max * (enrageAt - 0.02);
    advance(g, 1.55);
    const dive = g.danger[0];
    assert.equal(dive.shape, "dive");
    assert.equal(dive.max, rage ? 1.65 * 0.88 : 1.65);
    const hp = g.h.hp,
      mark = { x: g.h.x, z: g.h.z };
    assert.deepEqual({ x: dive.x, z: dive.z }, mark);
    g.direction(1, 0);
    for (let j = 0; j < 80 && boss.intent; j++) g.step(0.025);
    assert.equal(boss.intent, null);
    assert.equal(boss.x, mark.x);
    assert.equal(boss.z, mark.z);
    assert.equal(g.h.hp, hp);
    assert.equal(g.shots.length, rage ? 12 : 8);
    assert(g.shots.every((p) => Number.isFinite(p.x + p.z + p.vx + p.vz)));
  }
});
test("dash invulnerability can cross a wall and the same wave cannot hit twice", () => {
  for (const dodge of [false, true]) {
    const g = start(campaign());
    g.enter(3);
    g.enemies[0].turn = 2;
    advance(g, 1.55);
    const wave = g.danger[0];
    assert.equal(wave.shape, "ring");
    const hp = g.h.hp;
    while (ringRadius(wave) < 5) g.step(0.025);
    if (dodge) {
      g.direction(0, -1);
      g.use(4);
    }
    advance(g, 0.366);
    assert.equal(wave.spent, true);
    assert.equal(g.h.hp === hp, dodge);
    const after = g.h.hp;
    g.direction(0, 0);
    g.h.inv = 0;
    g.h.z = wave.z + ringRadius(wave);
    advance(g, 0.025);
    assert.equal(g.h.hp, after);
  }
});
test("legitimate campaign progress unlocks the dragon, the lighthouse and a persistent third-strike shockwave", () => {
  const events = [];
  const g = start(campaign(), (type, p) => {
    if (type === "omen") events.push(p.shape);
  });
  const s = g.s,
    t = s.tide;
  assert.equal(g.task[2], "tide");
  assert(g.accessible(3));
  for (const rank of [0, 2, 10, 0.5, NaN]) assert(!g.enter(3, rank));
  const wins = s.wins.slice();
  let rank = 1;
  for (const kind of ["crest", "tower", "crest", "tower", "crest"]) {
    const plan = tidePlans[kind][t[kind]];
    while (t.scales < plan.scales) {
      const glass = t.glass,
        scales = t.scales;
      fight(g, 3, rank);
      assert.equal(g.summary.core, 4 * rank);
      assert.equal(g.summary.scales, rank);
      assert.equal(t.scales, scales + rank);
      assert.equal(t.glass - glass, g.summary.glass);
      assert.equal(g.support.glass, g.summary.glass);
      assert(g.summary.glass > 0);
      const snapshot = JSON.stringify(s);
      g.finish(true);
      g.step(0.025);
      assert.equal(JSON.stringify(s), snapshot);
      g.home();
      rank++;
    }
    g.advance(s.time + 152000);
    assert(g.improveTide(kind));
    assert.equal(route(s), 3);
  }
  assert.deepEqual(events.slice(0, 3), ["fan", "dive", "ring"]);
  assert.deepEqual(s.wins, wins);
  assert.equal(t.tower, 3);
  assert.equal(t.crest, 3);
  assert(!g.improveTide("tower"));
  assert(!g.improveTide("crest"));
  assert(g.dye(1));
  const clone = load(JSON.stringify(s), s.time),
    waves = [];
  const run = new World(
    clone,
    (k, p) => {
      if (k === "tidalCut") waves.push(p);
    },
    () => 0.93,
  );
  // Pin the melee variant. The campaign may now end with a ranged loot drop,
  // whose smaller wave starts at the projectile's destination.
  const A = require("../../js/frost/arsenal");
  if (A.profile(run.s.equip[0]).skin !== 2) assert(A.refit(run, 0, 2, 1));
  assert(run.enter(3));
  const enemy = run.enemies[0];
  enemy.z = run.h.z - 3;
  enemy.cool = 60;
  for (let j = 0; j < 3; j++) {
    run.use(0);
    // A heavy hammer has a longer recovery than the old starting sword.
    assert.equal(run.h.cd[0], run.cooldown(0));
    advance(run, Math.ceil(run.h.cd[0] * 40 + 1) / 40);
    assert.equal(waves.length, j === 2 ? 1 : 0);
  }
  assert.equal(waves[0].style, 1);
  assert(Math.abs(waves[0].r - 6.45) < 0.00001);
  assert.equal(run.s.tide.crest, 3);
  assert.equal(run.s.tide.tower, 3);
});
const frostVault = require("../../js/frost/vault");
function memory() {
  const store = new Map();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
}
test("file backups preserve campaign isolation and allow a safe undo after replacement", () => {
  const rules = require("../../js/frost/model"),
    slot = "game",
    normal = frostVault(rules, slot, false),
    demo = frostVault(rules, "demo", true);
  const storage = memory();
  const current = initial(2000),
    other = campaign(),
    now = other.time + 30021;
  storage.setItem(slot, JSON.stringify(current));
  const exported = normal.pack(other);
  assert.throws(() => demo.read(exported, now));
  assert.throws(() => normal.read(demo.pack(other), now));
  assert.throws(() => normal.read("", now));
  assert.throws(() => normal.read(" ".repeat(normal.maxBytes + 1), now));
  assert.throws(() => normal.read(normal.pack({ ...other, tide: { ...other.tide, scales: -3 } }), now));
  assert.equal(normal.prior(storage, now), null);
  const choice = normal.read(exported, now);
  assert.equal(storage.getItem(slot), JSON.stringify(current));
  const { data, idle } = normal.replace(storage, choice, current, now);
  assert.equal(storage.getItem(slot), JSON.stringify(data));
  assert.deepEqual(data.buildings, other.buildings);
  assert(idle > 0);
  assert.equal(data.laps - other.laps, idle);
  assert.equal(data.time, now);
  const previous = normal.prior(storage, now);
  assert.deepEqual(previous, current);
  const undone = normal.replace(storage, previous, data, now);
  assert.deepEqual(undone.data.buildings, current.buildings);
  assert.deepEqual(normal.prior(storage, now), data);
});
test("storage failure preserves current and rollback saves, corrupt saves are retained separately", () => {
  const v = frostVault(require("../../js/frost/model"), "game", false),
    store = memory();
  const current = initial(100);
  store.setItem("game", JSON.stringify(current));
  store.setItem("game.before-restore", "kept");
  const failing = {
    ...store,
    setItem: (k, s) => {
      if (k === "game") throw Error("quota");
      store.setItem(k, s);
    },
  };
  assert.throws(() => v.replace(failing, campaign(), current, 100), /quota/);
  assert.equal(store.getItem("game"), JSON.stringify(current));
  assert.equal(store.getItem("game.before-restore"), "kept");
  store.setItem("game", "bad bytes");
  v.replace(store, campaign(), current, 100, true);
  assert.equal(store.getItem("game.unreadable"), "bad bytes");
  assert.equal(store.getItem("game.before-restore"), "kept");
  assert.equal(JSON.parse(store.getItem("game")).time, 100);
});
