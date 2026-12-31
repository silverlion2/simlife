"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const S = require("../../js/frost/spoor");
const O = require("../../js/frost/outlands");
const D = require("../../js/frost/fencing");
const Cadence = require("../../js/frost/cadence");
const { R } = O;
function clearing(id, d = 3.9, both = true) {
  const it = world(9447);
  const { g, s } = it;
  assert.ok(g.roam());
  const l = S.lairs[id];
  Object.assign(g.h, R.point(l.x, l.z + d));
  O.remember(g);
  const stones = R.sites.filter((p) => p.kind === "cairn" && p.zone === id);
  for (const site of both ? stones : stones.slice(0, 1)) s.range.seen[site.id] = s.range.done[site.id] = 1;
  return { ...it, l, stones };
}
function call(id, d = 3.9) {
  const it = clearing(id, d);
  const hunt = S.begin(it.g, id);
  assert.ok(hunt);
  return { ...it, hunt, e: hunt.foe };
}
function windup(id, dt = 0.025) {
  const it = call(id);
  for (let i = 0; i < 140 && !it.hunt.cast; i++) it.g.step(dt);
  assert.ok(it.hunt.cast);
  return { ...it, c: it.hunt.cast };
}
function until(g, c, age, dt = 0.025) {
  let n = 0;
  while (c.age < age && g.range.spoor?.cast === c && n++ < 420) g.step(dt);
  assert.ok(n < 420);
}
test("only a paired oath in its own clearing can summon a guardian", () => {
  for (const l of S.lairs) {
    const { id } = l;
    assert.equal(l.x, R.clearings[id].x);
    assert.equal(l.z, R.clearings[id].z);
    for (let k = 0; k < 64; k++) {
      const a = (k * Math.PI) / 32;
      assert.ok(R.clear(l, { x: l.x + 8.01 * Math.sin(a), z: l.z + 8.01 * Math.cos(a) }, 0.44));
    }
    const { g, s, stones } = clearing(id, 0, false);
    assert.equal(S.begin(g, id), null);
    s.range.done[stones[1].id] = s.range.seen[stones[1].id] = 1;
    assert.equal(S.begin(g, (id + 1) % 3), null);
    assert.equal(S.begin(g, "" + id), null);
    g.h.x = l.x + l.reach + 0.01;
    assert.equal(S.begin(g, id), null);
    g.h.x = l.x;
    g.range.anger = true;
    assert.equal(S.begin(g, id), null);
    g.range.anger = false;
    assert.ok(O.ride(g));
    const count = g.enemies.length;
    const h = S.begin(g, id);
    assert.ok(h && h.foe.legend === id);
    assert.equal(h.foe.creature, id + 1);
    assert.equal(h.foe.nest, undefined);
    assert.equal(g.range.ride.on, false);
    assert.equal(O.ride(g), false);
    assert.ok(O.active(h.foe));
    assert.ok(R.gap(h.foe, g.h) > 4);
    assert.ok(R.free(h.foe.x, h.foe.z, 0.62));
    assert.equal(S.begin(g, id), null);
    assert.equal(g.enemies.length, count + 1);
  }
});
test("the route from the Raven cairn leaves its pursuers before offering the owl challenge", () => {
  const { g, stones, l } = clearing(2);
  Object.assign(g.h, R.door(stones[0]));
  function walkTo(order) {
    assert(O.travel(g, order));
    for (let i = 0; i < 1000 && g.range.active; i++) g.step(0.025);
    assert.equal(g.range.arrival, order);
  }
  walkTo({ type: "site", id: stones[1].id });
  assert(g.range.anger);
  walkTo({ type: "legend", id: l.id });
  assert(!g.range.anger && !g.range.rescue);
  assert.equal(O.interact(g, O.spot(g)).busy, false);
  assert(S.begin(g, l.id));
});

test("opening frost uses boss duration and the first full warning waits for thaw", () => {
  const dt = 0.025;
  for (const { id, reach } of S.lairs) {
    // A manual challenge can still start at the outer edge of the prompt.
    for (const [start, charge] of [[0, 0], [20, 1]]) {
      const { g, e, hunt } = call(id, reach);
      const initial = hunt.next;
      for (let i = 0; i < start; i++) g.step(dt);
      g.use(1, null, charge);
      const ice = D.freezeWindow(g.attributes, true, charge);
      assert.equal(e.iceTime, ice);
      const ready = Math.max(initial, g.time + ice);
      while (!hunt.cast && g.time < ready + 0.2) g.step(dt);
      assert(hunt.cast && hunt.cast.age === 0 && e.stun === 0);
      assert(Math.abs(g.time - ready) <= dt + 1e-7);
      assert(hunt.cast.first > 1);
    }
    const { g, e, hunt } = windup(id);
    g.use(1);
    g.step(dt);
    assert.equal(hunt.cast, null);
    const recovery = hunt.next;
    for (let j = 0; j < 8; j++) g.step(dt);
    assert(e.stun > 0 && recovery > 0 && hunt.next === recovery);
  }
});

test("ordinary elite beasts keep their full freeze window", () => {
  for (const camp of R.camps.filter((p) => O.members(p) === 3)) {
    const { g } = world();
    assert(g.roam());
    Object.assign(g.h, R.point(camp.x, camp.z));
    g.step(0.025);
    const beast = g.enemies.find((e) => e.nest === camp.id && e.elite);
    assert(beast);
    g.use(1);
    assert.equal(beast.iceTime, D.freezeWindow(g.attributes, false));
  }
});

test("the marked strike areas stay locked and one volley deals at most one hit", () => {
  for (const { id } of S.lairs)
    for (const dt of [0.0125, 0.025, 0.05]) {
      const { g, c, hunt } = windup(id, dt);
      assert.equal(c.zones.length, id === 2 ? 6 : 2);
      assert.ok(c.first > 1 && c.last > c.first + 0.63);
      const before = g.h.hp;
      const saved = structuredClone(c.zones);
      for (const p of c.zones) {
        for (const u of [0, 0.195, 0.5, 1])
          for (const v of [0, 0.2, 0.69, 1]) assert.ok(S.covers(p, S.location(p, u, v)));
        assert.ok(!S.covers(p, S.location(p, 0.5, 1.04)));
      }
      until(g, c, c.first - 0.081, dt);
      assert.equal(before, g.h.hp);
      until(g, c, c.last + 0.12, dt);
      assert.equal(c.hit, true);
      assert.ok(g.h.hp < before);
      assert.ok(before - g.h.hp <= S.lairs[id].damage);
      assert.deepEqual(saved, c.zones);
      assert.equal(hunt.round, 1);
    }
});
test("normal movement avoids the crosscut, double ring and alternating feather gaps", () => {
  for (let id = 0; id < 3; id++) {
    const { g, c } = windup(id);
    const start = g.h.hp;
    const run = (angle, end) => {
      g.direction(Math.sin(angle), Math.cos(angle));
      until(g, c, end);
      g.direction(0, 0);
    };
    if (id === 0) run(c.angle + Math.PI / 2, 0.53);
    if (id === 1) {
      run(c.angle, 0.47);
      until(g, c, c.first + 0.05);
      run(c.angle + Math.PI, 2.11);
    }
    if (id === 2) run(c.angle + Math.PI, 0.77);
    until(g, c, c.last + 0.15);
    assert.equal(c.hit, false);
    assert.equal(g.h.hp, start);
    assert.ok(g.range.spoor);
  }
});
test("breaking a load cancels its hit, leaving the clearing cancels owner projectiles but preserves bystanders", () => {
  for (let id = 0; id < 3; id++) {
    const { s, g, c, e, hunt, l } = windup(id);
    const health = g.h.hp;
    e.stun = 1.41;
    g.step(0.04);
    assert.equal(hunt.cast, null);
    for (let n = 0; n < 29; n++) g.step(0.04);
    assert.ok(!c.hit && g.h.hp === health);
    g.lock = g.target = g.sight = e;
    g.relic.marked = e;
    g.relic.timer = 6;
    const stray = { owner: {}, x: l.x, z: l.z },
      arrow = { owner: e, x: l.x, z: l.z };
    g.shots = [stray, arrow];
    g.danger = [arrow, stray];
    Object.assign(g.h, R.spawn);
    S.tick(g, 0.02);
    assert.equal(g.range.spoor, null);
    assert.ok(!g.enemies.includes(e));
    assert.equal(g.lock, null);
    assert.equal(g.target, null);
    assert.equal(g.sight, null);
    assert.equal(g.relic.marked, null);
    assert.deepEqual(g.shots, [stray]);
    assert.deepEqual(g.danger, [stray]);
    e.hp = 0;
    O.fallen(g, e);
    assert.equal(s.kills, 0);
    assert.equal(s.range.stars[id], 0);
    Object.assign(g.h, R.point(l.x, l.z + 2.6));
    const rematch = S.begin(g, id);
    assert.ok(rematch && rematch.foe !== e);
    assert.equal(S.fallen(g, e), false);
    assert.equal(g.range.spoor, rematch);
  }
});
test("a one-shot guardian delivers the actual trophy at its save event after other kills", () => {
  for (const { id } of S.lairs) {
    const { g, s, e } = call(id);
    g.summary.kills = 2;
    g.random = () => 0.93;
    const beside = { x: e.x + 3, z: e.z };
    g.drops.push(beside);
    const receipts = [];
    const emit = g.emit.bind(g);
    g.emit = (name, data) => {
      if (name === "rangeClear") receipts.push(F.load(JSON.stringify(s), s.time));
      return emit(name, data);
    };
    const count = s.bag.length;
    g.hit(e, e.hp * 500);
    O.fallen(g, e);
    assert.deepEqual(g.drops, [beside]);
    assert.equal(receipts.length, 1);
    const [settled] = receipts;
    assert.equal(settled.range.stars[id], 1);
    assert.equal(settled.bag.length, count + 1);
    assert.deepEqual(settled.bag.at(-1), g.trophies.at(-1));
    g.drops.length = 0;
    assert(O.leave(g));
    assert.deepEqual(s.bag, settled.bag);
  }
});

test("each fresh level-one kit can finish its guardian by ordinary lock-on and earn just one trophy", (t) => {
  for (const { id } of S.lairs) {
    const { g, s, e, hunt } = call(id, 4.82);
    const gold = s.stock[4],
      marks = s.stock[2],
      before = structuredClone(s.range.down);
    const start = g.time;
    O.fallen(g, { ...e, hp: 0 });
    assert.equal(s.range.stars[id], 0);
    g.click(e);
    let normal = false;
    for (let n = 0; n < 1300 && g.range.spoor; n++) {
      g.step(0.025);
      normal ||= !!e.hunt;
    }
    assert.equal(g.range.spoor, null);
    assert.ok(g.h.hp > 0 && !g.range.rescue);
    assert.ok(hunt.round > 0);
    assert.equal(s.range.stars[id], 1);
    assert.equal(s.kills, 1);
    assert.ok(s.stock[4] >= gold + 25 && s.stock[2] >= marks + 2);
    const loot = s.stock.slice();
    O.fallen(g, e);
    assert.deepEqual(s.stock, loot);
    assert.deepEqual(s.range.down, before);
    assert.equal(S.begin(g, id), null);
    const loaded = F.load(JSON.stringify(s), s.time);
    assert.deepEqual(loaded.range.stars, s.range.stars);
    t.diagnostic(
      JSON.stringify({
        id,
        seconds: (g.time - start).toFixed(2),
        volleys: hunt.round,
        normal,
        health: g.h.hp,
      })
    );
  }
});

test("the guardian's normal bite, shock wave and ice shot use the same dash deadline as the marked cuts", () => {
  for (const id of [0, 1, 2])
    for (const hz of [40, 120])
      for (const lead of id === 2 ? [0.415, 0.425, 0.488] : [0.415, 0.425]) {
        const { g, e } = call(id, 4.8);
        const h = g.h;
        const view = { game: g, hold: 0 };
        const tick = (dt = 1 / hz) =>
          Cadence.run(view, dt, (step) => {
            g.step(step);
            return step;
          });
        const advance = (t) => {
          while (g.time < t - 1e-8) tick(Math.min(1 / hz, t - g.time));
        };
        if (id !== 1) {
          g.direction(0, 1);
          advance(0.634);
          g.direction(0, 0);
        }
        while (!e.hunt && g.time < 7) tick();
        const p = e.hunt;
        assert.equal(p.id, id + 1);
        // Walk the same route before each attack. Dash into the bite
        // at release, across the wave or towards the approaching quill.
        const travel = [0, 0.306, 0.447][id];
        const bearing = Math.atan2(p.x - h.x, p.z - h.z) - (id === 1 ? Math.PI * 0.32 : 0);
        advance(g.time + p.time + travel - lead);
        g.direction(Math.sin(bearing), Math.cos(bearing));
        g.use(4);
        g.direction(0, 0);
        assert(h.dash > 0);
        const before = h.hp;
        const end = g.time + 0.49;
        const guard = lead === 0.488;
        if (guard) {
          // The guard overlaps the quill 5 ms before the dash runs out.
          // It may catch the quill on expiry, without also using the dodge.
          advance(g.time + 0.32);
          assert(D.guard(g, e, "Shift"));
        }
        while (g.time < end) tick();
        const info = JSON.stringify({ id, hz, lead });
        assert.equal(h.hp < before, !guard && lead > 0.42, info);
        assert.equal(g.parries, Number(lead < 0.42), info);
        assert.equal(g.art.parried, Number(guard), info);
        if (guard) assert(g.shots.some((s) => s.plume?.outbound));
      }
});
