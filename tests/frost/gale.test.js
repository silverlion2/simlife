"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, clear, hunt, cape, roundTrip, F, M, G, B, J } = require("./hunt-fixture");
const D = require("../../js/frost/fencing");
const Clock = require("../../js/frost/cadence");
const K = require("../../js/frost/physics");
const Impact = require("../../js/frost/impact");
const rates = [10, 24, 60, 144];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (a) => ({ x: a.x, z: a.z });
const sequence = ["ram", "tail", "vortex", "breach", "bolt"];
// All five attacks are part of the first phase. Skip only the initial
// closing swim to make the position of a single contact reproducible.
function attack(w, key, d = 5) {
  const { r, e, h, g } = w;
  Object.assign(e, { x: 0, z: 0, angle: 0, cool: 0, motion: "idle", opening: 0, turned: false });
  Object.assign(h, { x: 0, z: d, inv: 0, dash: 0 });
  r.turn = sequence.indexOf(key);
  r.action = null;
  G.ai(g, e, 0.001, at(h));
  assert.equal(r.action.motion, key);
  return r.action;
}
function until(w, end, hz = 60, steps = 12) {
  const { g } = w;
  let ticks = 0;
  const clock = { game: g, hold: 0 };
  while (!end() && ticks++ < steps * hz && !g.result)
    Clock.run(clock, 1 / hz, (dt) => {
      g.step(dt);
      return dt;
    });
  assert(end(), JSON.stringify([g.result, g.gale?.action, g.time]));
}
function finishStrike(w, a, hz) {
  until(w, () => a.beat === 2 || w.r.action !== a, hz);
}
test("the headland requires a win in each hunt, two different known arts, and the preceding tier", () => {
  const { s, g, calls } = world();
  for (let i = 0; i < 3; ++i) {
    assert(!G.unlocked(s));
    assert(!g.enterGale(1, 0, [1, 2]));
    hunt(g, { zone: i });
  }
  assert(G.available(s, 1));
  const ids = M.arts
      .filter((a) => M.has(s, a.id))
      .map((a) => a.id)
      .slice(0, 2),
    unknown = M.arts.find((a) => !M.has(s, a.id)).id;
  const before = calls();
  for (const pair of [
    [],
    [ids[0]],
    Array(2),
    [...ids, unknown],
    [ids[0], ids[0]],
    [0, 12],
    [unknown, ids[0]],
    null,
  ]) {
    assert(!g.enterGale(1, 1, pair));
  }
  for (const rank of [-1, 0, 1.2, 2, 3, 4, NaN]) assert(!g.enterGale(rank, 1, ids));
  assert(!g.enterGale(1, 3, ids));
  assert.equal(before, calls());
  assert(g.enterGale(1, 1, ids));
  ids.length = 0;
  assert.equal(g.moot.learned.length, 2);
  assert(!g.enterGale(1, 1, g.moot.learned));
  assert(!G.settle(g));
  g.finish(true);
  assert(!g.result);
  assert.equal(s.gale.colors, 0);
  roundTrip(s);
});
test("an unchanged career, market and seal book survive a retreat, death and a retried boss", () => {
  const { g, m, s, r, e, picks } = cape({ standard: 2 });
  const before = structuredClone(s.moot),
    plot = structuredClone(s.wins),
    kills = s.kills;
  g.reward(e, true);
  assert.equal(s.kills, kills);
  g.hurt(1e7);
  assert.equal(g.result, "defeat");
  assert(r.failed && !r.granted);
  assert.deepEqual(s.moot, before);
  assert.deepEqual(s.gale, G.initial());
  assert.equal(s.fights[0].mode, 14);
  assert.equal(s.fights[0].result, 0);
  assert.equal(J.readHunt(s.fights[0].hunt).marks, 0);
  assert(!G.toggle(g, 2));
  g.home();
  assert(g.enterGale(1, 2, picks));
  assert.notEqual(g.moot, m);
  assert.equal(G.toggle(g, 1), false);
  g.home();
  assert.deepEqual(s.moot, before);
  assert(g.enterGale(1, 2, picks));
  g.step(0.1);
  clear(g);
  assert.equal(g.result, "victory");
  assert.deepEqual(s.wins, plot);
  assert.equal(s.kills, kills + 1);
  assert.equal(g.summary.core, 4);
  assert.equal(s.gale.fast[0], 125);
  assert.equal(s.gale.fast[0], s.fights[0].ms);
  assert.deepEqual(s.moot, { ...before, marks: before.marks + 2 });
  assert.equal(s.gale.colors, 4);
  assert(!G.knitted(s, 2));
  assert(!G.toggle(g, 2));
  const final = structuredClone(s);
  assert(!G.settle(g));
  g.reward(g.gale.owner, true);
  g.finish(true);
  g.finish(false);
  assert.deepEqual(s, final);
  g.home();
  assert(G.available(s, 2) && !G.available(s, 3));
  assert(!G.toggle(g, 1));
  assert(!G.toggle(g, 3));
  assert(G.toggle(g, 2) && G.knitted(s, 2));
  assert(g.enterMoot(0, 1, 2));
  assert(g.moot.lace);
  assert(!G.toggle(g, 2));
  g.home();
  assert(g.enterGale(2, 2, picks));
  assert(g.moot.lace);
  clear(g);
  assert.equal(s.fights[0].hunt[11], 1);
  assert.equal(s.gale.active, 4);
  assert(G.available(s, 3));
  roundTrip(s);
});
test("first collision decides a charge, so a banner cannot safely shelter the player from behind", () => {
  for (const hz of rates)
    for (const d of [2.54, 5.82]) {
      const w = cape(),
        { g, h, r, e, m } = w;
      const a = attack(w, "ram", 5);
      const before = h.hp;
      assert(B.cast(g, { x: 0, z: d }));
      finishStrike(w, a, hz);
      if (d < 5) {
        assert.equal(e.motion, "break");
        assert(m.score[0]);
        assert.equal(h.hp, before);
        assert(Math.abs(e.z + 1.48 + G.range.ram - d) < 0.0001 || e.z === 0);
        assert.equal(r.breaks, 1);
        assert.equal(m.field.lock, 0);
      } else {
        assert(a.hit);
        assert(h.hp < before);
        assert(!r.breaks);
        assert(!m.score[0]);
        assert.equal(r.hits, 1);
      }
    }
});
test("a tap leads an advancing ram, an aimed throw can miss and a last-instant airborne flag cannot parry", () => {
  for (const scenario of ["tap", "aim", "late"]) {
    const w = cape({ rank: 3 });
    const { g, h, e, r } = w;
    const a = attack(w, "ram", 6);
    const point = G.intercept(g);
    assert(point.z > e.z + 1.48 && point.z < h.z);
    assert.deepEqual(B.target(g, null), point);
    assert.deepEqual(B.target(g, { x: 4, z: 3 }), { x: 4, z: 3 });
    if (scenario === "late") until(w, () => a.beat === 1 && a.t > 0.07);
    assert(B.cast(g, scenario === "aim" ? { x: 4, z: 3 } : null));
    finishStrike(w, a, 60);
    assert.equal(r.breaks, Number(scenario === "tap"));
    assert.equal(r.hits, Number(scenario !== "tap"));
    assert.equal(G.intercept(g), null);
  }
});
test("vortex must catch the returning pole, checks range at recall and cannot be cancelled once it hit", () => {
  for (const [d, when, success] of [
    [3.77, "wind", true],
    [3.79, "wind", false],
    [2, "strike", true],
    [2, "late", false],
  ]) {
    const w = cape(),
      { g, r, m, h, e } = w;
    const a = attack(w, "vortex", 4.3);
    assert(B.cast(g, { x: 0, z: d }));
    const start = h.z;
    until(w, () => (when === "wind" ? a.t > 0.69 : when === "late" ? a.fired : a.beat === 1 && a.t > 0.28));
    if (when !== "wind") assert(h.z < start);
    assert(B.cast(g));
    assert.equal(m.score[1], success);
    assert.equal(r.breaks, +success);
    assert.equal(e.motion === "break", success);
    assert.equal(m.recalls, 1);
    if (success) {
      assert.equal(m.field.lock, 0);
      assert.equal(r.pause, 2.14);
    }
  }
});
test("the warning runs straight through takeoff into a roll or precision guard", () => {
  for (const key of sequence)
    for (const hz of [40, 60, 120])
      for (const lead of [0.18, 0.415, 0.42]) {
        if (lead === 0.18 && key === "vortex") continue;
        const w = cape();
        const { g, h, events } = w;
        const d = key === "tail" ? 3.14 : key === "vortex" ? 2.65 : key === "breach" ? 4 : 5;
        const a = attack(w, key, d);
        // The clock includes both the tell and the active approach.
        // For the tail the hero meets the outside cap of its sweep.
        let travel = G.contact[key] * a.meta.strike;
        if (key === "tail") {
          const delta = Math.acos((d * d + 2.82 ** 2 - 0.65 ** 2) / (2 * d * 2.82));
          travel = (0.5 - delta / (2 * Math.PI)) * a.meta.strike;
        } else if (key === "ram") {
          const length = dist(a.start, a.end);
          let lo = 0, hi = 1;
          for (let i = 0; i < 34; i++) {
            const u = (lo + hi) / 2;
            if (u * u * (3 - 2 * u) * length + 1.48 + G.range.ram < d) lo = u;
            else hi = u;
          }
          travel = hi * Math.max(0.57, length / 13.6);
        }
        const end = g.time + a.span + travel;
        const input = end - lead;
        const hp = h.hp;
        const tap = lead === 0.18;
        if (!tap) h.x = 3.96;
        let audible;
        const tick = (dt) => {
          g.step(dt);
          if (key === "bolt" && a.beat === 1 && !audible) {
            const [, strike] = events.find(([k, p]) => k === "gale" && p.name === "strike");
            audible = g.time + strike.delay;
          }
        };
        while (g.time < input - 1e-8 && !g.result) tick(Math.min(input - g.time, 1 / hz));
        if (tap) assert(D.guard(g, key === "bolt" ? a.origin : a.start));
        else {
          g.direction(-1, 0);
          g.use(4);
          g.direction(0, 0);
        }
        while (g.time < end + 0.04 && !g.result) tick(1 / hz);
        const tag = [key, hz, lead].join("/");
        assert.equal(g.parries, Number(lead === 0.415), tag);
        assert.equal(g.art.parried, Number(tap), tag);
        assert.equal(h.hp < hp, lead === 0.42, tag);
        if (key === "bolt") assert(Math.abs(audible - end) < 1e-8, tag);
      }
});

test("the locked bolt is avoidable by lateral movement, perfect guard or a timed dodge across its line", () => {
  for (const hz of rates)
    for (const tactic of ["step", "hit", "dive", "guard"]) {
      const w = cape(),
        { g, h, e, r, m } = w;
      const a = attack(w, "bolt", 5);
      const end = at(a.end),
        origin = at(a.origin);
      assert(Math.abs(dist(origin, e) - Math.hypot(1.46, 0.52)) < 1e-7);
      until(w, () => a.beat === 1, hz);
      if (tactic === "step") h.x += 2;
      if (tactic === "guard") assert(D.guard(g, a.origin));
      if (tactic === "dive") {
        g.direction(1, 0);
        g.use(4);
        assert(h.dash > 0);
      }
      finishStrike(w, a, hz);
      assert.deepEqual(a.end, end);
      assert.deepEqual(a.origin, origin);
      assert.equal(r.hits, Number(tactic === "hit"), hz + " " + tactic);
      assert.equal(r.parries, Number(tactic === "guard"), hz + " " + tactic);
      assert.equal(r.dives, Number(tactic === "dive"), hz + " " + tactic);
      assert.equal(m.score[2], tactic === "guard" || tactic === "dive");
    }
});
test("the rotating tail and the landing circle are swept exactly once even on a slow computer", () => {
  for (const hz of rates)
    for (const key of ["tail", "breach"])
      for (const inside of [true, false]) {
        const w = cape(),
          { r, h, e } = w;
        const a = attack(w, key, key === "tail" ? (inside ? 3.14 : 3.52) : 4);
        const p = at(a.end);
        if (key === "breach") h.x = inside ? 3.52 : 4.1;
        finishStrike(w, a, hz);
        assert.equal(r.hits, +inside, hz + " " + key + " " + inside);
        assert.equal(a.hit, inside);
        assert.equal(r.breaks, 0);
        assert.deepEqual(at(a.end), p);
        assert(dist(e, p) < 1e-7);
      }
});
test("directional bronze, unarmoured flanks and the flattened broken pose use the same physical surface", () => {
  const { g, h, e } = cape();
  const front = G.offset(e, e.angle, 2),
    side = G.offset(e, e.angle, 0, 2),
    rear = G.offset(e, e.angle, -2);
  assert(G.plated(e, front));
  assert.equal(G.damage(e, 100, front), 65);
  assert.equal(Impact.armour(g, e, front), "bronze");
  assert.equal(K.profile(g, e)[2], 1.34);
  for (const p of [rear, side, e]) {
    assert(!G.plated(e, p));
    assert.equal(G.damage(e, 100, p), 100);
    assert.equal(Impact.armour(g, e, p), "scale");
  }
  e.motion = "break";
  e.opening = 2;
  assert.equal(K.profile(g, e)[2], 0.82);
  assert.equal(Impact.armour(g, e, h), "scale");
  g.hit(e, 110, "blade", h);
  assert.equal(e.opening, 0);
  assert(!G.plated(e, h));
  assert.equal(Impact.armour(g, e, front), "scale");
  e.motion = "tail";
  e.breach = 0;
  assert(G.plated(e, h));
});
test("a repeated clasp gives a shorter opening, and crossing two phase gates cannot erase the first one", () => {
  const w = cape(),
    { g, r, m, e } = w;
  let a = attack(w, "vortex", 3);
  assert(B.cast(g, e));
  until(w, () => m.field.flag.age > 0.25 && !m.field.flag.flying);
  assert(B.cast(g));
  assert.equal(r.pause, 2.14);
  e.hp = Math.floor(e.max * 0.31);
  g.step(0.1);
  assert.equal(e.phase, 0);
  assert.equal(e.motion, "break");
  assert(G.cue(g).done);
  until(w, () => e.phase === 1);
  assert(e.motion !== "break");
  until(w, () => e.phase === 2);
  assert.equal(e.phase, 2);
  // Track a second capture of the same clasp in a new phase.
  r.phase = e.phase = 1;
  e.hp = Math.round(0.54 * e.max);
  e.cool = 0;
  r.turn = 0;
  until(w, () => !!r.action);
  a = r.action;
  assert.equal(a.motion, "vortex");
  assert(B.cast(g, a.start));
  until(w, () => m.field.flag.age > 0.25 && !m.field.flag.flying);
  assert(B.cast(g));
  assert.equal(r.pause, 1.21);
  assert.equal(r.breaks, 2);
  assert.equal(M.count(m), 1);
  assert(m.field.lock > 0);
  clear(g);
  assert.equal(g.summary.core, 5);
  assert.equal(g.s.gale.best[0], 1);
  assert.equal(g.moot.marks, 3);
  const row = J.readHunt(g.s.fights[0].hunt);
  assert.deepEqual([row.mask, row.flags, row.breaks], [2, 1, 2]);
  roundTrip(g.s);
});
test("countering three different attacks pays exactly once per clasp and records the flag and support used", () => {
  const w = cape({ rank: 3, standard: 1, order: 0 });
  const { s, g, r, m, h, e } = w;
  const before = structuredClone(s.moot);
  const ram = attack(w, "ram", 6);
  assert(B.cast(g));
  finishStrike(w, ram, 30);
  assert(m.score[0]);
  assert(B.cast(g));
  attack(w, "vortex", 4);
  assert(B.cast(g, e));
  until(w, () => m.field.flag.age > 0.2 && !m.field.flag.flying);
  assert(B.cast(g));
  assert(m.score[1]);
  const bolt = attack(w, "bolt", 6);
  until(w, () => bolt.beat === 1);
  assert(D.guard(g, bolt.origin));
  finishStrike(w, bolt, 60);
  assert(m.score[2]);
  clear(g);
  assert(r.granted && r.record);
  assert.equal(s.gale.best[2], 3);
  assert.equal(g.summary.core, 15);
  assert.equal(m.marks, 7);
  assert.deepEqual(s.moot, { ...before, marks: before.marks + 7 });
  const receipt = s.fights[0],
    rec = J.readHunt(receipt.hunt);
  assert.equal(receipt.mode, 14);
  assert.deepEqual([rec.flags, rec.mask, rec.marks, rec.breaks, rec.order, rec.aid], [3, 7, 7, 3, 0, 1]);
  assert.equal(rec.standard, 1);
  const bad = structuredClone(receipt);
  bad.hunt[12] = 2;
  assert(!J.valid([bad]));
  roundTrip(s);
});
test("forged difficulty jumps, unknown weaves and impossible best times do not load", () => {
  const { g, s } = cape();
  clear(g);
  for (const change of [
    (r) => (r.wins[2] = 1),
    (r) => (r.wins[0] = 0),
    (r) => (r.fast[0] = 0),
    (r) => (r.fast[1] = 10),
    (r) => (r.colors = 0),
    (r) => (r.colors = 3),
    (r) => (r.active = 2),
    (r) => (r.active = 8),
    (r) => (r.best[2] = 1),
    (r) => (r.fast[0] = 1.5),
    (r) => (r.extras = []),
    (r) => (r.fast = null),
  ]) {
    const v = structuredClone(s);
    change(v.gale);
    assert.throws(() => F.load(JSON.stringify(v), v.time), /存档格式/, String(change));
  }
});
