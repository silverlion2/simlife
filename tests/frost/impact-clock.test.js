"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world } = require("./hunt-fixture");
const C = require("../../js/frost/cadence");
const D = require("../../js/frost/fencing");
const F = require("../../js/frost/formation");
const I = require("../../js/frost/impact");
const M = require("../../js/frost/missiles");
const P = require("../../js/frost/physics");
const Q = require("../../js/frost/regalia");
const Ray = require("../../js/frost/trajectory");
const T = require("../../js/frost/threat");

// Stage a single real attacker. Leave release, steering, status timers,
// defensive inputs, contact resolution and recovery to World.step.
function room(kind, id, hz, z) {
  const { g, s, events } = world(91826);
  s.wins = [2, 2, 2];
  const boss = kind === "lord" || kind === "regalia";
  const mage = kind === "orb" || kind === "lob";
  assert(g.enter(id, kind === "regalia" ? 2 : 1));
  if (boss) {
    g.wave = 2;
    g.enemies = [];
    g.spawn();
  }
  const e = g.enemies.find((e) => e.kind === (boss ? 2 : mage ? 1 : 0));
  assert(e);
  g.enemies = [e];
  const h = g.h;
  Object.assign(e, { angle: 0, x: 0, z: 0 });
  Object.assign(h, { x: 0, z, angle: Math.PI });
  g.intro = kind === "regalia" ? 0 : 1;
  if (mage) {
    e.squad ??= F.create(0);
    e.squad.loft = kind === "lob";
  }
  const view = { game: g, hold: 0 };
  const tick = (dt = 1 / hz) =>
    C.run(view, dt, (span) => {
      g.step(span);
      return span;
    });
  const until = (time) => {
    while (g.time < time - 1e-8 && !g.result) tick(Math.min(1 / hz, time - g.time));
  };
  return { g, h, e, events, tick, until };
}

// Find first touch on the locked path independently of the live tick
// subdivision. Time the input relative to the contact, never to a paint.
function blade(w, d) {
  const gap = (q) => T.distance(w, T.blade(w, q), 0, d);
  for (let i = 1; i <= 256; i++) {
    let right = i / 256;
    if (gap(right) > 0) continue;
    let left = (i - 1) / 256;
    for (let j = 0; j < 30; j++) {
      const q = (left + right) / 2;
      if (gap(q) > 0) left = q;
      else right = q;
    }
    return w.max - (1 - right) * w.span;
  }
  assert.fail("blade missed");
}
function relic(q, goal) {
  if (q.zone === 1) return Q.press(q, goal, goal, 0, 1).at;
  if (q.zone === 2) return Q.mirror(q, goal, goal, 0, 1).at;
  for (let i = 1; i < q.path.length; i++) {
    const f = Ray.capsule(q.path[i - 1], q.path[i], goal, goal, P.knightRadius + Q.rim);
    if (f <= 1) return (i - 1 + f) / (q.path.length - 1);
  }
  assert.fail("wheel missed");
}
function defend(kind, id, hz, lead, tap = false) {
  const back = kind === "lob" || (kind === "regalia" && id === 1);
  const out = kind === "regalia" && id === 2;
  const d = out ? 7.1 : kind === "lord" ? 2.19 : kind === "blade" ? 1.29 : back ? 4.1 : 3.14;
  const { g, h, e, events, tick, until } = room(kind, id, hz, tap || back ? d : d + (out ? -3.96 : 3.96));
  const hp = h.hp;
  let hit,
    release = 0;
  if (kind === "blade" || kind === "lord") {
    const contact = blade(kind === "blade" ? T.start(g, e) : T.challenge(g, e, false), d);
    // Some short enemy tells start after the player's dodge has begun.
    release = Math.max(0, lead - contact);
    hit = contact + release;
  } else if (kind === "regalia") {
    tick();
    const q = Q.read(e);
    assert.equal(q.phase, "tell");
    hit = q.move.tell + q.span * relic(q, { x: 0, z: d });
  } else {
    const w = M.channel(g, e);
    const travel = d - M.socket(e, w.orb).z - (tap ? 1.09 : P.knightRadius) - 0.167;
    hit = w.max + (kind === "orb" ? travel / 5.5 : w.orb.t);
  }
  if (!release && kind !== "regalia") I.prepare(g, e);
  const input = hit - lead;
  if (back) {
    // The hammer press and high lob lock the player's starting position.
    // Walk away while the tell is lit and dodge back onto the mark.
    g.direction(0, 1);
    while (h.z < d + 3.96 - (g.attributes.speed * 0.48) / hz && g.time < input - 0.08) tick();
    g.direction(0, 0);
  }
  until(input);
  if (tap) assert(D.guard(g, e));
  else {
    g.direction(0, out ? 1 : -1);
    g.use(4);
    assert(h.dash > 0);
    g.direction(0, 0);
  }
  if (release) {
    until(release);
    I.prepare(g, e);
  }
  if (!tap && lead > 0.5) {
    until(input + 0.32);
    assert(D.guard(g, e, "Shift"));
  }
  while (g.time < hit + 0.14 && !g.result) tick();
  const caught = events.filter(([k]) => k === "deflect");
  assert(caught.length <= 1);
  assert(g.parries + caught.length <= 1);
  if (g.parries || g.art.parried) assert.equal(h.hp, hp);
  else assert(h.hp < hp, [kind, id, hz, lead].join("/"));
  return g.parries ? "dodge" : g.art.parried ? "counter" : caught.length ? "block" : "hit";
}

test("an edge, a low or high cast and all three moving relics use the actual dodge deadline", () => {
  for (const kind of ["blade", "lord", "orb", "lob", "regalia"]) {
    const zones = kind === "orb" || kind === "lob" ? [1] : [0, 1, 2];
    for (const id of zones)
      for (const hz of [30, 40, 120]) {
        assert.equal(defend(kind, id, hz, 0.415), "dodge", [kind, id, hz].join("/"));
        assert.equal(defend(kind, id, hz, 0.425), "hit", [kind, id, hz].join("/"));
      }
  }
  for (const hz of [24, 40, 120]) {
    assert.equal(defend("blade", 0, hz, 0.419999), "dodge");
    assert.equal(defend("blade", 0, hz, 0.42), "hit");
    assert.equal(defend("orb", 1, hz, 0.517), "counter", "shot entering the guard at dash expiry");
  }
});

test("the 180ms counter boundary is inclusive and a tap ends at 460ms even inside a slow frame", () => {
  for (const [kind, id] of [
    ["blade", 0],
    ["lord", 1],
    ["orb", 1],
  ])
    for (const hz of [30, 40, 120]) {
      assert.equal(defend(kind, id, hz, 0.18, true), "counter");
      assert.equal(defend(kind, id, hz, 0.18001, true), "block");
      assert.equal(defend(kind, id, hz, 0.45999, true), "block");
      assert.equal(defend(kind, id, hz, 0.46, true), "hit");
    }
});

test("the wheel clips the raised plate before release even if the tick ends later", () => {
  // The thorn wheel reaches the plate 33 ms before the chest at 3.14 m.
  for (const hz of [40, 120]) {
    assert.equal(defend("regalia", 0, hz, 0.488, true), "block");
    assert.equal(defend("regalia", 0, hz, 0.498, true), "hit");
  }
});

test("two hits at the end of a tap cannot spend its last millisecond twice", () => {
  const { g, e, until } = room("blade", 1, 40, 1.29);
  assert(D.guard(g, e));
  until(0.448);
  g.step(0.025);
  assert.equal(g.art.guard, 0);
  // Check the shield itself, independent of immunity granted on taking damage.
  assert(D.defend(g, e, "claw", e, 0.459) < 1);
  assert.equal(D.defend(g, e, "claw", e, 0.4598), 1);
  assert.equal(g.tally.blocked, 1);
});

test("a crystal leaves at release and the caster, radial volley and bounded shots share one clock", () => {
  for (const kind of ["cast", "radial", "limited"])
    for (const hz of [30, 40, 120])
      for (const lead of [0.415, 0.42, 0.175, 0.185, 0.455, 0.46]) {
        const tap = lead < 0.2 || lead > 0.45;
        const caster = kind === "cast";
        const d = 3.14;
        const { g, h, e, until, tick } = room(
          caster ? "orb" : "lord",
          caster ? 0 : 2,
          hz,
          d + (tap ? 0 : 3.96)
        );
        const hp = h.hp;
        const speed = caster ? 5.5 : 4.1;
        const limit = kind === "limited" ? { r: 0.626, left: 5 } : undefined;
        if (caster) {
          delete e.squad;
          delete e.province;
          I.prepare(g, e);
          assert(!e.wind.orb);
        } else g.fire(e, 0, speed, limit);
        const touch = (e.wind?.max ?? 0) + (d - (limit?.r ?? 0.7)) / speed;
        until(touch - lead);
        if (tap) assert(D.guard(g, e));
        else {
          g.direction(0, -1);
          g.use(4);
          assert(h.dash > 0);
          g.direction(0, 0);
        }
        while (g.time < touch + 0.06) tick();
        const key = [kind, hz, lead].join("/");
        assert.equal(g.parries, Number(!tap && lead < 0.42), key);
        assert.equal(g.art.parried, Number(tap && lead <= 0.18), key);
        assert.equal(g.tally.blocked, Number(tap && lead < 0.46), key);
        assert.equal(h.hp === hp, !!(g.parries + g.art.parried), key);
      }
});

test("a dungeon crystal stops its relative sweep when the last 14mm of its lane are spent", () => {
  for (const sign of [-1, 1])
    for (const hz of [24, 40, 120]) {
      const { g, e, h, until, tick } = room("lord", 2, hz, 3.14);
      const hp = h.hp;
      g.direction(sign, 0);
      until(0.4);
      const shot = { r: 0.626, left: 0.014 };
      h.x = shot.r - sign * 0.032;
      g.fire(e, 0, 4.1, shot);
      g.shots[0].z = h.z - shot.left;
      tick();
      assert.equal(g.shots.length, 0);
      assert.equal(h.hp < hp, sign > 0);
      assert.equal(h.x < shot.r, sign < 0);
    }
});

test("stepping across a high cast's rim after impact cannot change the result or the drill tally", () => {
  for (const sign of [-1, 1])
    for (const hz of [24, 40, 120]) {
      const { g, h, e, tick, until } = room("lob", 1, hz, 4.1);
      const hp = h.hp;
      I.prepare(g, e);
      const end = e.wind.max + e.wind.orb.t;
      until(end - 0.32);
      g.direction(sign, 0);
      until(end - 0.004);
      const p = g.danger[0];
      h.x = p.r - sign * 0.062;
      tick();
      assert.equal(h.hp < hp, sign > 0);
      assert.equal(g.tally.avoidedLobs, sign < 0 ? 1 : 0);
    }
});
