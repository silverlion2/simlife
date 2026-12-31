"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const R = require("../../js/frost/roadborn");
const C = require("../../js/frost/caravan");
const D = require("../../js/frost/fencing");
const P = require("../../js/frost/physics");
const rates = [10, 24, 60, 144, 240];
const attacks = [0, 1, 2, 3, 4, 5];
function fight(id = 0, hz = 60, angle = 0, threaten = false, rank = 1) {
  const zone = Math.floor(id / 2),
    d = id % 2 ? 2.721 : 4.51;
  const save = F.initial(0);
  save.wins = [3, 3, 3];
  save.road.wins = [2, 2, 2];
  save.road.tier = [2, 2, 2];
  const events = [];
  let draws = 0;
  const g = new F.World(
    save,
    (key, p) => {
      if (key === "roadborn") events.push({ kind: p.kind, t: g.time, action: p.action });
    },
    () => {
      draws++;
      return 0.5;
    },
  );
  assert(C.enter(g, zone, rank));
  const c = g.caravan,
    arena = c.arena;
  Object.assign(c.j, { stage: 5, choices: [0, 0] });
  c.site = arena;
  c.stopped = true;
  Object.assign(c.cart, { x: arena.x + (threaten ? 0 : 8), z: arena.z + (threaten ? 8 : 0), angle: Math.PI });
  Object.assign(g.h, {
    x: arena.x + Math.sin(angle) * d,
    z: arena.z + Math.cos(angle) * d,
    angle: angle + Math.PI,
  });
  C.arrive(g);
  g.intro = 0;
  c.cart.ward = 0;
  const e = g.enemies[0];
  assert.equal(e.roadborn, zone);
  Object.assign(e, { x: arena.x, z: arena.z, angle });
  const s = R.read(e),
    drawStart = draws;
  const a = R.prepare(g, s, id);
  const step = () => g.step(1 / hz);
  const until = (t) => {
    while (!g.result && g.time < t - 1e-10) step();
  };
  const finish = () => until(a.tell + a.span + 0.016);
  const count = (k) => events.filter((v) => v.kind === k).length;
  return { e, s, g, a, c, step, events, draws: () => draws - drawStart, until, finish, count };
}
test("all wardens enter through a real stop with a fixed mass and a deterministic warning", () => {
  for (const id of attacks)
    for (let rank = 1; rank <= 3; rank++) {
      const { g, e, s, a, until, draws } = fight(id, 60, 0.84, false, rank);
      assert.equal(s.zone, e.roadborn);
      assert.equal(e.kind, 2);
      assert(P.fixed(g, e));
      assert(P.profile(g, e)[1] > 3);
      assert.equal(e.max, e.hp);
      assert.equal(R.hint(e).split(" · ")[0], a.move.name);
      assert.equal(draws(), 0);
      until(a.tell - 0.1);
      assert.equal(s.phase, "tell");
      assert.equal(g.tally.taken, 0);
    }
});
test("each physical lane, crossing pair and arc charges one wound across frame rates", () => {
  for (const id of attacks) {
    let baseline;
    for (const hz of rates) {
      const { g, e, a, finish, count, events } = fight(id, hz, 0.719);
      const hit = R.first(a, 0, 1, g.h, g.h, P.knightRadius);
      assert(hit);
      finish();
      assert.equal(count("touch"), 1, id + " at " + hz);
      const touch = events.find((v) => v.kind === "touch");
      assert(touch.t >= a.tell);
      assert(Math.abs(touch.t - a.tell - a.span * hit.k) <= 1 / hz + 1e-5);
      assert(g.tally.taken > 0);
      baseline ??= g.tally.taken;
      assert.equal(g.tally.taken, baseline);
      assert(!R.active(R.read(e)));
    }
  }
});
test("a roadside blow reaches the hero before the end of a slow frame", () => {
  for (const id of attacks)
    for (const hz of [40, 60, 120])
      for (const lead of [0.175, 0.415, 0.425]) {
        if (id === 4 && lead < 0.2) continue; // The beam ignores shields.
        const { g, e, a, until } = fight(id, hz);
        const h = g.h;
        const hit = R.first(a, 0, 1, h, h, P.knightRadius);
        const contact = a.tell + a.span * hit.u;
        const input = contact - lead;
        const hp = h.hp;
        if (lead > 0.4) h.z += 3.96;
        while (g.time < input - 1e-8) g.step(Math.min(1 / hz, input - g.time));
        if (lead < 0.2) assert(D.guard(g, e));
        else {
          g.direction(0, -1);
          g.use(4);
          g.direction(0, 0);
        }
        until(contact + 0.03);
        const key = [id, hz, lead].join("/");
        assert.equal(a.heroDodged, lead === 0.415, key);
        assert.equal(g.art.parried, Number(lead === 0.175), key);
        assert.equal(h.hp < hp, lead === 0.425, key);
      }
});

test("a timely guard before the wagon stops body, charges one opening and saves the cargo", () => {
  for (const hz of rates)
    for (const id of attacks) {
      const { e, s, g, a, c, until, finish } = fight(id, hz, 0, true);
      const hit = R.first(a, 0, 1, g.h, g.h, P.knightRadius);
      until(a.tell + a.span * hit.k - 0.116);
      assert(D.guard(g, e));
      const hp = g.h.hp;
      until(a.tell + a.span * hit.k + 0.032);
      if (id === 4) {
        assert.equal(g.art.parried, 0);
        assert(g.h.hp < hp);
        continue;
      }
      assert.equal(g.h.hp, hp);
      assert.equal(g.art.parried, 1);
      assert.equal(s.reason, "parry");
      assert(e.opening > 0);
      assert.equal(g.tally.openings, 1);
      finish();
      assert.equal(c.j.wounds, 0);
    }
});
test("passing through a warned cart pays once; an unmarked wagon never pays", () => {
  for (const id of [0, 2, 4]) {
    for (const armed of [false, true]) {
      const { a, g, c, until, finish, count } = fight(id, 60, 0, armed);
      assert.equal(a.cartThreat, armed);
      until(a.tell - 0.01);
      assert.equal(c.j.wounds, 0);
      Object.assign(c.cart, { x: c.arena.x, z: c.arena.z + 8 });
      Object.assign(g.h, { x: c.arena.x - 4, z: c.arena.z - 3 });
      finish();
      assert.equal(count("cart"), armed ? 1 : 0);
      assert.equal(c.j.wounds > 0, armed);
      assert.equal(g.tally.taken, 0);
    }
  }
});
test("a back-facing furnace is locked by two direct strikes or one heavy weapon, never by passive fire", () => {
  for (const source of ["blade", "arrow", "snare", "shuttle", "art"]) {
    const { s, g, e, a, until, finish, count } = fight(3, 60, 0.71);
    const rear = R.world(a, 0, -2);
    g.hit(e, 12, "blade", rear);
    until(0.64);
    assert(R.vent(s));
    g.hit(e, 12, "scorch", rear);
    g.hit(e, 12, "art", g.h);
    assert.equal(a.pins, 0);
    g.hit(e, 12, source, rear);
    if (source !== "art") {
      assert.equal(a.pins, 1);
      assert.equal(count("pin"), 1);
      g.hit(e, 12, source, rear);
    }
    assert.equal(s.reason, "vent");
    assert.equal(count("vent"), 1);
    assert.equal(g.tally.openings, 1);
    finish();
    assert.equal(count("release"), 0);
  }
});
test("a missed charge or wing pass leaves the normal follow-up window", () => {
  for (const id of [0, 5]) {
    const { e, g, a, s, finish } = fight(id);
    Object.assign(g.h, R.world(a, -4, -2));
    finish();
    assert.equal(e.opening > 0, true);
    assert.equal(s.reason, id === 0 ? "wall" : "landing");
    assert.equal(g.tally.taken, 0);
    g.hit(e, 12, "blade", g.h);
    assert.equal(e.opening, 0);
  }
});
test("a real breach or a lethal blow cancels a strike before and after release", () => {
  for (const id of attacks)
    for (const delta of [-0.21, 0.032])
      for (const lethal of [true, false]) {
        const { g, s, e, a, until, count, c } = fight(id, 60, 0.1, true);
        until(a.tell + delta);
        e.strain = e.toughness - 0.01;
        g.hit(e, lethal ? e.hp * 20 : 7, "blade", g.h, 1);
        assert(!R.running(s));
        assert.equal(R.hint(e), "");
        assert.equal(count(lethal ? "dead" : "break"), 1);
        assert.equal(g.tally.openings, lethal ? 0 : 1);
        if (!lethal) {
          assert(e.breach > 0 && e.opening > 0);
          g.hit(e, 11, "art", g.h);
          assert.equal(g.tally.openings, 1);
        }
        until(a.tell + a.span + 0.04);
        assert.equal(c.j.wounds, 0);
        assert.equal(count("touch"), 0);
        assert.equal(count("release"), Number(delta > 0));
      }
});
test("an actual shield facet stops physical tracks; angle the plate into a side blade", () => {
  for (const hz of [24, 60, 144])
    for (const id of attacks) {
      for (const offset of id === 3 ? [0, 0.8] : [0]) {
        const { e, g, a, until, finish } = fight(id, hz, 0);
        until(a.tell - 0.571);
        assert(D.guard(g, { x: g.h.x + Math.sin(offset), z: g.h.z - Math.cos(offset) }, "KeyV"));
        until(a.tell - 0.2);
        assert(g.art.brace.raised);
        const body = R.first(a, 0, 1, g.h, g.h, P.knightRadius);
        const steel = R.first(a, 0, 1, g.h, g.h, P.knightRadius, false, id === 4 ? null : g);
        const guarded = id !== 4 && (id !== 3 || offset > 0);
        assert.equal(!!steel.board, guarded);
        assert.equal(steel.k < body.k, guarded);
        finish();
        assert.equal(g.tally.blocked, Number(guarded));
        assert.equal(g.art.brace.hits, Number(guarded));
        assert.equal(g.art.parried, 0);
        assert(g.h.hp > 0 && e.hp === e.max);
      }
    }
});
test("a coach stops the auger and antlers before either can catch a hero behind it", () => {
  for (const id of [0, 2])
    for (const hz of rates) {
      const { e, g, a, c, finish, s } = fight(id, hz, 0, true);
      assert(a.arrest > 0 && a.arrest < 1);
      Object.assign(g.h, { x: c.cart.x, z: c.cart.z + 2.316 });
      finish();
      assert.equal(s.reason, "wagon");
      assert(Math.abs(a.at - a.arrest) < 1e-7);
      const stop = R.body(a, a.arrest);
      assert(Math.hypot(e.x - stop.x, e.z - stop.z) < 1e-7);
      assert.equal(g.tally.taken, 0);
      assert(c.j.wounds > 0);
    }
});
test("even a grazing drill carriage or the high side of a wing clears the actual axle", () => {
  const coach = require("../../js/frost/teamster");
  let seed = 284253;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
  let switched = 0,
    checked = 0;
  for (const id of [0, 2, 5]) {
    const { s, e, g, c } = fight(id);
    const x = c.arena.x,
      z = c.arena.z;
    const at = (r) => {
      const angle = 2 * Math.PI * random(),
        rad = r * Math.sqrt(random());
      return { x: x + Math.sin(angle) * rad, z: z + Math.cos(angle) * rad };
    };
    function distance(p) {
      const b = coach.axle(c.cart, p);
      return Math.hypot(b.x - p.x, b.z - p.z);
    }
    for (let sample = 0; sample < 240; sample++) {
      Object.assign(e, at(11));
      Object.assign(c.cart, at(10), { angle: 2 * Math.PI * random() });
      Object.assign(g.h, at(12));
      if (distance(e) < 1.9701 || distance(g.h) < 1.34) continue;
      s.beat = 0;
      const a = R.prepare(g, s, id);
      if (a.side < 0) switched++;
      for (let i = 0; i <= 16; i++) {
        const u = (i * a.arrest) / 16,
          p = R.body(a, u);
        assert(distance(p) >= 1.97 - 1e-7);
        if (id === 2) {
          const t = R.segment(a.tracks[0], u);
          assert(Math.hypot(t.xx - x, t.zz - z) <= 13);
        }
        checked++;
      }
    }
  }
  assert(checked > 9400 && switched > 0);
});
test("one unarmed backstroke makes a close beam readable without kiting a pursuing knight forever", () => {
  for (const hz of rates)
    for (const wall of [false, true])
      for (const chase of [false, true]) {
        const { e, g, c, count, step } = fight(4, hz);
        if (wall) e.z = c.arena.z - 10.88;
        const close = () => Object.assign(g.h, { x: e.x, z: e.z + 1.72 });
        close();
        R.spawn(g, e);
        const s = R.read(e);
        while (g.time < 1.31 && s.phase === "walk") {
          if (chase) close();
          step();
          assert(Math.hypot(e.x - c.arena.x, e.z - c.arena.z) <= c.arena.r - 1.96);
        }
        assert.equal(count("backstroke"), 1);
        assert.equal(s.action?.id, 4);
        assert(s.action.prep === 0 && g.tally.taken === 0);
        if (chase) close();
        assert.equal(!!R.first(s.action, 0, 1, g.h, g.h, P.knightRadius), !chase);
      }
});
