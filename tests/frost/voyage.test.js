"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const V = require("../../js/frost/voyage");
const T = require("../../js/frost/trail");
const profile = require("./campaign");
const { run, voyage, duel, improve } = require("./homecoming");

function launched(emit, seed = 65) {
  const g = run(seed, profile.elite(), emit);
  assert(V.commission(g, 2, 1, true));
  return g;
}
const check = (s) => F.load(JSON.stringify(s), s.time);
function complete() {
  const g = voyage(3, undefined, undefined, false, true);
  assert(g.s.saga.ending);
  return g;
}

test("old captains keep every item, talent and clock tick plus a clean log", () => {
  const s = profile.elite();
  delete s.saga;
  const old = check(s);
  assert.deepEqual(old, { ...s, saga: V.initial() });
  assert(!new F.World(old).accessible(4));
  for (const patch of [
    { ship: 4 },
    { flag: 5 },
    { crest: 3 },
    { aid: 0 },
    { school: 3 },
    { voyage: {} },
    { ending: true },
    { wins: 1 },
    { gems: [1, 0, 0, 0] },
    { dust: -1 },
    { crew: 2 },
    { recovered: [2, 0] },
    { boons: [], completed: 1 },
    { voyage: { seed: 1, depth: 1, lives: 2, path: [], boons: [] } },
  ])
    assert.throws(() => check({ ...old, saga: { ...old.saga, ...patch } }), /存档/);
});
test("each purchase checks all three ledgers before spending and keeps the plots intact", () => {
  const fresh = run();
  const before = structuredClone(fresh.s);
  assert(!V.commission(fresh, 1, 1, true));
  assert.deepEqual(fresh.s, before);
  const g = launched(),
    s = g.s;
  const buildings = structuredClone(s.buildings);
  assert(V.commission(g, 1, 2, false));
  assert(!V.commission(g, 1, 2, false));
  for (const bad of [-1, 0.1, 4, "1", null, NaN]) assert(!V.commission(g, bad, 0, false));
  assert.equal(s.saga.flag, 1);
  const start = s.stock.slice(),
    plan = V.shipPlans[1];
  assert(V.commission(g, 0, 0, true));
  assert.deepEqual(
    s.stock,
    start.map((v, i) => v - plan.cost[i]),
  );
  const saved = structuredClone(s);
  assert(!V.commission(g, 0, 0, true));
  assert.deepEqual(s, saved);
  assert(g.enter(3, 2));
  assert(!V.commission(g, 3, 1, false));
  assert.equal(duel(g, true), "victory");
  g.home();
  assert(V.commission(g, 3, 1, true));
  assert.equal(s.saga.ship, 3);
  assert.deepEqual(s.buildings, buildings);
  assert.deepEqual(check(s), s);
});
test("one dispatch uses the selected route and charges through real settlements, never through a paused clock", () => {
  for (let i = 0; i < 4; i++) {
    const log = [];
    const g = launched((type, p) => log.push([type, p])),
      s = g.s;
    g.setRoute(i);
    assert(!g.dispatch());
    assert(g.enter(2));
    const enemies = g.enemies;
    if (i === 3) {
      g.advance(s.time + 15000);
      assert.equal(g.h.ward, 36);
      assert(!g.dispatch());
      g.h.hp = 50;
    }
    if (i === 2) g.h.mp = 8;
    assert(g.dispatch());
    assert.equal(g.charge, 0);
    assert.equal(g.salutes, 1);
    assert(!g.dispatch());
    if (i === 0) assert(enemies.every((e) => e.hp < e.max));
    if (i === 1) assert.equal(enemies.filter((e) => e.hp < e.max).length, 1);
    if (i === 2) {
      assert.equal(g.h.mp, 100);
      assert(enemies.every((e) => e.stun > 0));
    }
    if (i === 3) {
      assert(g.h.hp > 50);
      assert.equal(g.h.ward, 36);
    }
    s.paused = true;
    g.advance(s.time + 48000);
    assert.equal(g.charge, 0);
    s.paused = false;
    g.advance(s.time + 60000);
    assert.equal(g.charge, 2);
    assert(!g.dispatch(), "cooldown remains independent of party time");
    assert.deepEqual(
      log.filter((x) => x[0] === "signal").map((x) => x[1]),
      [i],
    );
  }
});
test("all pairs of chambers connect across the generated spans, without walking off an edge", () => {
  for (let seed = 0; seed < 180; seed++) {
    const t = T.make(seed % 3, seed * 78293);
    assert.equal(t.rooms.filter((r) => r.kind === "light").length, 2);
    assert.equal(t.rooms.filter((r) => r.kind === "rescue").length, 1);
    assert.equal(t.rooms.filter((r) => r.kind === "spring").length, 1);
    assert.equal(t.spans.length, 10);
    for (const a of t.rooms)
      for (const b of t.rooms) {
        let p = a;
        for (const q of T.path(t, a, b)) {
          for (let i = 0; i <= 16; i++)
            assert(T.inside(t, p.x + ((q.x - p.x) * i) / 16, p.z + ((q.z - p.z) * i) / 16));
          p = q;
        }
        assert(F.distance(p, b) < 0.02);
      }
  }
});
test("the seals gate only the observatory. Surviving the vault restores one artifact and pays once", () => {
  assert(!run().explore(0));
  const g = launched();
  assert(!g.explore(3));
  for (let i = 0; i < 3; i++) {
    const before = g.s.wins.slice();
    assert(!g.enter(4));
    assert(g.explore(i));
    const t = g.trail;
    assert(!g.explore(i));
    assert.equal(t.lamps, 0);
    assert(!T.inside(t, 8, 8));
    assert(
      T.travel(
        g,
        t.rooms.find((r) => r.kind === "light"),
      ),
    );
    assert(g.target);
    g.direction(1, 0);
    assert.equal(t.path.length, 0);
    g.direction(0, 0);
    assert.equal(duel(g, true), "victory");
    assert.equal(t.lamps, 2);
    assert(t.rooms[1].cleared);
    assert.deepEqual(g.s.wins, before);
    assert.equal(g.s.saga.recovered[i], 1);
    assert.equal(g.summary.core, i + 2);
    const persisted = check(g.s);
    g.finish(true);
    assert.deepEqual(g.s, persisted);
    g.home();
  }
  assert(g.accessible(4));
});
test("clock safety, windup and aim agree on the four hands and outer eclipse", () => {
  const p = {
    shape: "hands",
    x: 0,
    z: 0,
    angle: 0,
    arc: Math.PI / 2,
    r: 11,
    inner: 1.45,
    width: 0.53,
    max: 4,
    t: 4,
  };
  assert(!F.dangerAt(p, { x: 0, z: 5 }));
  p.t = p.max - V.handDelay - 0.01;
  for (const h of [
    { x: 0, z: 4 },
    { x: -7, z: 0 },
    { x: 0, z: -4 },
    { x: 8, z: 0 },
  ])
    assert(F.dangerAt(p, h));
  assert(!F.dangerAt(p, { x: 0, z: 0 }));
  p.t = (p.max - V.handDelay) / 2;
  assert(F.dangerAt(p, { x: 4, z: 4 }));
  assert(!F.dangerAt(p, { x: 4, z: 0 }));
  const shadow = { shape: "eclipse", x: 0, z: 0, inner: 3.7, r: 11 };
  assert(!F.dangerAt(shadow, { x: 2, z: 1 }));
  assert(F.dangerAt(shadow, { x: -3, z: 3 }));
});
test("both shield breaks survive a single huge hit and a second hit neither damages nor duplicates anchors", () => {
  const g = complete();
  assert(g.enter(4));
  const e = g.enemies[0];
  for (let i = 0; i < 2; i++) {
    g.hit(e, 1e7);
    const hp = e.hp;
    assert(hp > 0 && e.shield);
    g.hit(e, 1e7);
    assert.equal(e.hp, hp);
    g.step(0.025);
    assert.equal(g.enemies.length, 3 + i);
    assert(g.nearest(e).anchor);
    for (const other of g.enemies.slice(1)) g.hit(other, 1e7);
    g.step(0.025);
    assert(!e.shield);
    assert.equal(g.enemies.length, 1);
  }
  g.hit(e, 1e7);
  g.step(0.025);
  assert.equal(g.result, "victory");
  assert.equal(g.summary.kills, 1);
  assert.equal(g.summary.core, 5);
});
test("a fresh playthrough has an ending, reachable across varied maps, and can continue in the same city", () => {
  for (const seed of [1, 3, 8, 11, 55, 96]) {
    const shields = [];
    const g = voyage(
      seed,
      (type, n) => {
        if (type === "barrier") shields.push(n);
      },
      undefined,
      false,
      true,
    );
    assert(g.town);
    assert.deepEqual(shields, [1, 0, 2, 0]);
    assert.equal(g.s.saga.dust, 4);
    assert(!V.homecoming(g));
    const saved = check(g.s);
    assert(V.socket(g, 0));
    assert.equal(g.s.saga.dust, 1);
    assert(!V.socket(g, 1));
    assert.equal(g.s.saga.gems[0], 1);
    assert.equal(saved.saga.gems[0], 0);
    assert.equal(g.s.quest, 6);
    assert(g.s.laps > 20);
  }
});
test("voyage choices survive saves, the same cache cannot be drawn twice and choices stay within their own leg", () => {
  let g = complete();
  let a = g.s.saga;
  assert(!V.start(g, 2));
  assert(V.start(g, 1));
  assert(!V.start(g, 1));
  const first = V.choices(a.voyage);
  let dust = 4;
  for (let i = 0; i < 3; i++) {
    const options = V.choices(a.voyage);
    assert.equal(options.length, 2);
    if (i === 1) assert(options.every((c) => c.zone !== first[0].zone));
    assert(!g.sail(2));
    assert(g.sail(0));
    assert.equal(g.leg.step, i);
    assert(!V.abandon(g));
    assert.equal(duel(g, true), "victory");
    dust += options[0].dust;
    g.finish(true);
    assert.equal(a.dust, dust);
    g.home();
    improve(g);
    if (i < 2) {
      const choices = V.offers(a.voyage);
      assert.equal(choices.length, 3);
      assert(!g.sail(1));
      assert(!V.choose(g, 30));
      g = run(44, check(g.s));
      a = g.s.saga;
      assert.deepEqual(choices, V.offers(a.voyage));
      assert(V.choose(g, choices[1]));
      assert(!V.choose(g, choices[1]));
      assert.deepEqual(check(g.s), g.s);
    }
  }
  assert.equal(a.voyage, null);
  assert.equal(a.best, 1);
  assert.equal(a.completed, 1);
  assert(V.start(g, 2));
  assert(V.abandon(g));
  assert.equal(a.dust, dust);
});
test("ordinary play does not advance a voyage, a defeat loses one life, an invalid draft cannot load", () => {
  const g = complete();
  assert(V.start(g, 1));
  const a = g.s.saga,
    initial = structuredClone(a.voyage);
  assert(g.enter(0));
  g.finish(true);
  g.home();
  assert.deepEqual(initial, a.voyage);
  for (const patch of [
    { depth: 5 },
    { lives: 0 },
    { path: [3] },
    { path: [1, 1] },
    { path: [1], boons: [1234] },
    { boons: [1] },
  ]) {
    const copy = check(g.s);
    Object.assign(copy.saga.voyage, patch);
    assert.throws(() => check(copy), /存档/);
  }
  for (let i = 0; i < 2; i++) {
    assert(g.sail(1));
    g.hurt(100000);
    g.finish(false);
    assert.equal(g.result, "defeat");
    assert.equal(a.voyage?.lives || 0, 1 - i);
    g.home();
  }
  assert.equal(a.voyage, null);
  assert.deepEqual(check(g.s), g.s);
});

test("map routes follow the walked spans, including skipped centres and optional cleared detours", () => {
  let detours = 0,
    shortcuts = 0,
    noBypass = 0;
  // Check twelve different progress states per coastline, with and
  // without two collinear bridges compressed into a single command.
  for (let seed = 0; seed < 60; seed++) {
    const t = T.make(seed % 3, seed * 83723);
    const quiet = (start, end) => {
      const queue = [start],
        seen = new Set(queue);
      for (const k of queue) {
        if (k === end) return true;
        for (const j of t.rooms[k].links)
          if (!seen.has(j) && (j === end || t.rooms[j].cleared)) {
            seen.add(j);
            queue.push(j);
          }
      }
      return false;
    };
    for (let step = 0; step < 12; step++) {
      for (const r of t.rooms) r.cleared = (r.id * 17 + seed + step * 7) % 13 < step;
      const from = t.rooms[(step * 5 + seed) % 9];
      const before = JSON.stringify(t);
      for (const to of t.rooms) {
        const direct = T.journey(t, from, to);
        const via = T.journey(t, from, to, true);
        assert.deepEqual(direct.points, T.path(t, from, to));
        const risky = direct.ids.slice(1, -1).some((k) => !t.rooms[k].cleared);
        assert.equal(via.diverted, risky && quiet(from.id, to.id));
        if (risky && !via.diverted) noBypass++;
        if (via.diverted) detours++;
        else assert.deepEqual(via, direct);
        if (direct.ids.length > direct.points.length + 1) shortcuts++;
        if (quiet(from.id, to.id)) assert(via.ids.slice(1, -1).every((k) => t.rooms[k].cleared));
        for (const route of [direct, via]) {
          assert.equal(route.ids[0], from.id);
          assert.equal(route.ids.at(-1), to.id);
          for (let i = 1; i < route.ids.length; i++)
            assert(t.rooms[route.ids[i - 1]].links.includes(route.ids[i]));
          let u = from;
          for (const v of route.points) {
            assert(T.line(t, u, v));
            u = v;
          }
        }
        const g = { trail: t, h: from, emit() {} };
        assert(T.travel(g, to, true));
        assert.deepEqual([g.target, ...t.path], via.points);
        t.path = [];
      }
      assert.equal(JSON.stringify(t), before);
    }
  }
  assert(detours > 50 && noBypass > 100 && shortcuts > 100);
});
test("a crossing can be replanned in either direction until a room closes", () => {
  const t = T.make(2, 62);
  for (const s of t.spans)
    for (const u of [-0.46, 0.05, 0.49]) {
      const from = { x: s.x + (s.vertical ? 0 : u), z: s.z + (s.vertical ? u : 0) };
      for (const r of t.rooms) {
        let p = from;
        const walk = T.journey(t, from, r, true);
        for (const q of walk.points) {
          assert(T.line(t, p, q));
          p = q;
        }
        assert.equal(walk.ids.at(-1), r.id);
      }
    }
  t.active = 6;
  const g = {
    trail: t,
    h: t.rooms[6],
    emit() {
      throw Error("travelled while sealed");
    },
  };
  assert.equal(T.travel(g, t.rooms[7], true), false);
});
