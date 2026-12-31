"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const C = require("../../js/frost/channel");
const cold = require("../../js/frost/conditions");
const A = require("../../js/frost/arsenal");

function ring(mode = 1, weapon = 0) {
  const events = [];
  const g = new F.World(
    F.initial(1),
    (type, p) => events.push([type, p]),
    () => 0.5,
  );
  g.s.equip[0] = A.styled(g.s.equip[0], weapon, 0);
  g.s.wins[0] = g.s.wins[1] = 1;
  assert(D.practice(g, 1, mode));
  g.intro = 0;
  const casts = () => events.filter(([t]) => t === "cast").map(([, v]) => v);
  function advance(seconds, dt = 0.0125) {
    for (let a = 0; a < seconds - 1e-8; a += dt) g.step(Math.min(dt, seconds - a));
  }
  return { g, h: g.h, es: g.enemies, casts, advance };
}

test("a lost mouse capture cancels only an unreleased request from that pointer", () => {
  const { g, casts, advance } = ring();
  assert(C.begin(g, 1, "KeyQ"));
  assert(C.lift(g, "KeyQ"));
  assert(C.begin(g, 2, "right1"));
  C.clear(g, "bar1");
  assert.equal(g.art.casting.pending.length, 2);
  C.clear(g, "right1");
  assert.equal(g.art.casting.pending.length, 1);
  assert.equal(g.art.casting.pending[0].source, "KeyQ");
  advance(0.6);
  assert.equal(casts().length, 1);
  assert(C.begin(g, 2, "right1"));
  assert(C.lift(g, "right1"));
  C.clear(g, "right1");
  advance(0.6);
  assert.equal(casts().length, 2);
});

test("a school has a timed opening, a tap, a committed impact and a bounded recovery", () => {
  for (const id of [1, 2, 3]) {
    const { g, h, casts, advance } = ring();
    assert(C.begin(g, id, "key"));
    assert(!C.begin(g, id, "repeat"));
    assert(!C.lift(g, "other"));
    assert(C.lift(g, "key"));
    assert(!C.lift(g, "key"));
    const f = C.forms[id];
    advance(f.wind * 0.5);
    const m = D.pose(g).spell;
    assert.equal(m.id, id);
    assert(Math.abs(m.opening - 0.5) < 1e-7);
    assert.equal(m.age, -1);
    assert(!h.cd[id] && h.mp === 100);
    assert.equal(g.tally.hits, 0);
    advance(f.wind * 0.5);
    assert.equal(casts().length, 1);
    assert.equal(casts()[0].charge, 0);
    assert.equal(D.pose(g).spell.age, 0);
    assert(C.resting(g));
    assert.equal(h.cd[id], g.cooldown(id));
    assert(h.mp >= 100 - g.skillCost(id) && h.mp < 100 - g.skillCost(id) + 0.2);
    assert(!C.begin(g, id, "repeat"));
    advance(f.rest + 0.001);
    assert(!C.occupied(g));
    assert(D.pose(g).spell);
    advance(0.2);
    assert(!D.pose(g).spell);
    assert.equal(casts().length, 1);
  }
});
test("a rolled E Q R queue honours key order through hit stops without duplicate casts", () => {
  for (const dt of [0.025, 0.0125, 0.005]) {
    const { g, advance, casts } = ring();
    for (const id of [2, 1, 3]) {
      assert(C.begin(g, id, "k" + id));
      assert(C.lift(g, "k" + id));
      assert(!C.begin(g, id, "repeat"));
      g.use(0);
    }
    assert.equal(g.art.casting.pending.length, 3);
    advance(1.1, dt);
    assert.deepEqual(
      casts().map((c) => c.i),
      [2, 1, 3],
    );
    assert.equal(g.tally.hits, 9);
    assert.equal(g.tally.quenches, 3);
    assert.equal(g.tally.conducted, 3);
    assert(g.h.mp > 32 && g.h.mp < 40);
    assert(!C.occupied(g));
    assert(!C.begin(g, 0) && !C.begin(g, 4));
  }
});
test("full channel costs one cast and applies the school bonus once, including the end of a lightning chain", () => {
  for (const id of [1, 2, 3]) {
    for (const fraction of [0, 0.5, 1]) {
      const { g, h, es, advance, casts } = ring();
      const hits = [],
        direct = g.hit.bind(g);
      g.hit = (...args) => {
        hits.push({ amount: args[1], source: args[2], force: args[4] });
        return direct(...args);
      };
      assert(C.begin(g, id, "k"));
      const f = C.forms[id];
      const hold = 0.185 + fraction * (f.full - 0.185);
      advance(hold);
      if (fraction < 1) {
        assert.equal(casts().length, 0);
        assert(Math.abs(C.gather(C.active(g)) - fraction) < 1e-8);
        C.lift(g, "k");
        advance(0.002);
      }
      assert.equal(casts().length, 1);
      assert(Math.abs(casts()[0].charge - fraction) < 1e-7);
      assert(h.mp >= 100 - g.skillCost(id) && h.mp < 100 - g.skillCost(id) + 0.2);
      assert.equal(hits.length, 3);
      const expected = g.attributes.attack * [0, 1.65, 3.9, 2.5][id] * (1 + fraction * f.bonus);
      assert(Math.abs(hits[0].amount - expected) < 1e-6);
      if (id === 1) assert(Math.abs(cold.ice(es[0]) - (2 + fraction)) < 0.029);
      if (id === 2) assert(Math.abs(hits[0].force - (1 + 0.75 * fraction)) < 1e-6);
      if (id === 3) assert(Math.abs(hits[2].amount - expected * (0.84 + 0.16 * fraction) ** 2) < 1e-6);
      advance(0.8);
      assert.equal(casts().length, 1);
    }
  }
});
test("guard, dash, weapon charge, loss of focus and training reset discard the unspent queue", () => {
  for (const cancel of [
    (g) => D.guard(g),
    (g) => g.use(4),
    (g) => D.wind(g),
    (g) => C.clear(g),
    (g) => D.practice(g, 1, 1, true),
  ]) {
    const { g, advance, casts } = ring();
    assert(C.begin(g, 1, "q"));
    advance(0.3);
    assert(C.begin(g, 2, "e"));
    cancel(g);
    assert(!C.occupied(g));
    advance(0.25);
    assert(!casts().some((c) => c.i >= 1 && c.i <= 3));
    assert.equal(g.h.mp, 100);
    assert(!g.h.cd[1] && !g.h.cd[2]);
  }
});
test("changing the ground mark and stepping behind cover are resolved at release time", () => {
  const { g, es, h, advance, casts } = ring(5);
  Object.assign(h, { x: 0, z: 0.9 });
  const [rear, side] = es;
  Object.assign(rear, { x: 0, z: -2.5 });
  Object.assign(side, { x: 3.67, z: 0.1 });
  assert(!C.begin(g, 2, "right", { x: NaN, z: 1 }));
  assert(C.begin(g, 2, "right", side));
  advance(0.27);
  assert(!C.blocked(g, C.active(g)));
  C.pointAt(g, "right", rear);
  assert(C.blocked(g, C.active(g)));
  C.lift(g, "right");
  C.pointAt(g, "right", side);
  advance(0.15);
  assert.equal(casts().length, 0);
  assert.equal(h.mp, 100);
  assert(!h.cd[2]);
  assert(C.begin(g, 2, "right", rear));
  C.pointAt(g, "other", side);
  assert(C.blocked(g, C.active(g)));
  C.pointAt(g, "right", side);
  C.lift(g, "right");
  advance(0.25);
  assert.equal(casts().length, 1);
  assert.equal(casts()[0].x, 3.67);
  assert(side.hp < side.max && rear.hp === rear.max);
});

test("all seven weapon attacks resolve before a queued spell and held attack cannot displace it", () => {
  for (let skin = 0; skin <= 6; skin++) {
    const { g, h, advance, casts } = ring(1, skin);
    g.use(0);
    assert(g.art.cut || g.art.volley.draw, "weapon " + skin);
    assert(C.begin(g, 1, "q"));
    assert(!C.active(g));
    C.lift(g, "q");
    const edge = g.art.cut;
    const draw = g.art.volley.draw;
    for (let i = 0; i < 85; i++) {
      g.use(0);
      if (i === 0) {
        assert.equal(edge, g.art.cut);
        assert.equal(draw, g.art.volley.draw);
      }
      advance(0.0125);
      if (casts().some((c) => c.i === 1)) break;
    }
    assert(h.cd[1] > 0, "did not cast after weapon " + skin);
    assert.equal(casts().filter((c) => c.i === 1).length, 1);
    advance(0.5);
    assert(g.tally.hits > 3, "lost hit for " + skin);
  }
});
test("queued spells recheck mana without spending or advancing their cooldown on failure", () => {
  const { g, h, casts, advance } = ring();
  h.mp = 29;
  assert(C.begin(g, 2, "e"));
  assert(C.begin(g, 1, "q"));
  C.lift(g, "q");
  advance(0.87);
  assert.equal(casts().length, 1);
  assert.equal(casts()[0].i, 2);
  assert(h.cd[1] === 0 && h.mp > 6 && h.mp < 17);
  assert(!C.begin(g, 1, "q"));
  assert(!C.occupied(g));
});
test("predicting lightning keeps the same legal order as the cast and cannot trigger on-hit effects", () => {
  for (const branch of [0, 1, 2, 3]) {
    const { g, h, advance, es } = ring();
    g.s.discipline.path[3] = branch;
    g.lock = es[1];
    assert(C.begin(g, 3, "r"));
    advance(0.32);
    const route = require("../../js/frost/temper").route(g);
    assert.equal(h.mp, 100);
    assert(!g.tally.hits && !h.cd[3]);
    assert.equal(route.length, branch === 3 ? 2 : 3);
    assert.equal(route[0], es[1]);
    const seen = [];
    const hit = g.hit.bind(g);
    g.hit = (...args) => {
      if (args[2] === "chain") seen.push(args[0]);
      return hit(...args);
    };
    C.lift(g, "r");
    advance(0.023);
    assert.deepEqual(seen, route);
  }
});
