"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const R = require("../../js/frost/regalia");
const D = require("../../js/frost/fencing");
const P = require("../../js/frost/physics");
const T = require("../../js/frost/traction");
const A = require("../../js/frost/arsenal");
const rates = [10, 24, 60, 144, 240];
function fight(zone = 0, hz = 60, rank = 2, d = 5, angle = 0, weapon = 0) {
  const s = F.initial(0);
  s.wins = Array(3).fill(Math.max(2, rank - 1));
  if (weapon) {
    s.equip[0].imprint = A.profile(s.equip[0]);
    s.equip[0].imprint.skin = weapon;
  }
  const log = [];
  let draws = 0;
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "regalia") log.push({ key: p.kind, t: g.time, u: p.state.at, detail: p });
      else log.push({ key: k, t: g.time, detail: p });
    },
    () => {
      draws++;
      return 0.5;
    },
  );
  assert(g.enter(zone, rank));
  g.wave = 2;
  g.enemies = [];
  g.spawn();
  const e = g.enemies[0];
  Object.assign(g.h, { x: e.x + Math.sin(angle) * d, z: e.z + Math.cos(angle) * d, angle: angle + Math.PI });
  const step = () => g.step(1 / hz);
  const count = (k) => log.filter((q) => q.key === k).length;
  function until(f, n = 6) {
    for (let i = 0; i < hz * n && !f(); i++) step();
    assert(f(), "timeout in " + R.read(e)?.phase);
  }
  function move(p) {
    const dx = p.x - g.h.x,
      dz = p.z - g.h.z,
      d = Math.hypot(dx, dz);
    g.direction(dx / d, dz / d);
    until(
      () => (p.x - g.h.x) * dx + (p.z - g.h.z) * dz <= 0 || Math.hypot(p.x - g.h.x, p.z - g.h.z) < 0.075,
      2,
    );
    g.direction(0, 0);
  }
  const before = draws;
  if (rank > 1) until(() => count("tell"));
  return { g, e, a: R.read(e), step, count, until, log, move, draws: () => draws - before };
}
test("the original duel, relics, finale and drills have no armed mechanisms", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, e, until, count } = fight(zone, 60, 1);
    until(() => e.turn > 0, 8);
    assert(!R.read(e));
    assert.equal(count("tell"), 0);
    g.rank = 2;
    for (const key of ["practice", "trail", "wreck", "siege", "delve", "caravan", "finale"]) {
      const old = g[key];
      g[key] = {};
      assert.equal(R.step(g, e, 0.025), false);
      assert(!R.read(e));
      g[key] = old;
    }
  }
});
test("one opening manoeuvre keeps the second-rank health, turn order, loot stream and save state", () => {
  for (let z = 0; z < 3; z++) {
    const { g, e, a, count, until, draws } = fight(z);
    assert.equal(e.max, [2665, 3464, 4300][z]);
    assert.equal(g.enemies.length, 1);
    assert.equal(a.phase, "tell");
    assert.equal(draws(), 0);
    const saved = JSON.stringify(g.s);
    const age = a.age;
    assert(R.hint(e).includes(a.move.name));
    for (let i = 0; i < 90; i++) R.step(g, e, 0);
    assert.equal(a.age, age);
    assert.equal(draws(), 0);
    assert.equal(JSON.stringify(g.s), saved);
    assert(a.move.tell > 1.25);
    until(() => a.phase === "recover");
    assert.equal(e.turn, 0);
    assert(!e.wind && !g.danger.length);
    assert.equal(R.hint(e), "");
    until(() => e.turn === 1, 8);
    assert.equal(count("tell"), 1);
    assert.equal(count("release"), 1);
    assert(g.danger.length > 0);
    g.home();
    g.step(0.02);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});
test("standing in each marked region pays once, including the return and the opposing lip", () => {
  for (const hz of rates)
    for (let z = 0; z < 3; z++) {
      const { g, e, a, log, count, until } = fight(z, hz);
      until(() => a.phase === "recover");
      assert.equal(count("hurt"), 1);
      assert.equal(count("hit"), 1);
      const strike = log.find((p) => p.key === "contact" && p.detail.defender).detail;
      assert.equal(strike.source, z ? "spell" : "missile");
      if (z) {
        assert(strike.wave);
        assert.equal(strike.wave.material, T.paving(g, strike.wave.x, strike.wave.z));
        assert(strike.wave.load > 0);
      }
      assert(!e.opening && g.h.hp > 0);
    }
});
test("a lateral run and a shield turned toward the return can shatter a live thorn wheel", () => {
  for (const hz of rates)
    for (const turn of [true, false]) {
      const { g, e, a, log, count, until, move } = fight(0, hz);
      const start = R.wheel(a, 0),
        finish = R.wheel(a, 1);
      assert(Math.hypot(start.x - finish.x, start.y - finish.y, start.z - finish.z) < 1e-6);
      move({ x: 2.36, z: 1 });
      until(() => a.at >= 0.5 && Math.hypot(R.wheel(a).x - g.h.x, R.wheel(a).z - g.h.z) < 2.4);
      assert(!a.spent && count("hurt") === 0);
      const blade = R.wheel(a);
      const point = turn ? blade : { x: 2 * g.h.x - blade.x, z: 2 * g.h.z - blade.z };
      assert(D.guard(g, point));
      until(() => a.phase === "recover");
      assert.equal(count("break"), turn ? 1 : 0);
      assert.equal(count("deflect"), turn ? 1 : 0);
      assert.equal(count("hurt"), turn ? 0 : 1);
      if (turn) {
        assert(log.find((p) => p.key === "deflect").detail.block.stop);
        assert(e.opening > 1 && e.hp < e.max && a.at > 0.5);
        assert.equal(count("opening"), 1);
        g.hit(e, 2, "blade");
        g.hit(e, 2, "blade");
        assert.equal(count("punish"), 1);
      }
    }
});
test("the moving jaws have finite end caps and catch crossings between frames", () => {
  const s = { center: { x: 0, z: 0 }, s: 0, c: 1 };
  for (const sign of [-1, 1]) {
    const z = (R.half + R.jawRadius + P.knightRadius) * sign;
    const at = (x, d) => ({ x, z: z + d * sign });
    assert(!R.press(s, at(4, 0.001), at(-4, 0.001), 0, 1));
    const graze = R.press(s, at(4, -0.001), at(-4, -0.001), 0, 1);
    assert(graze && graze.at > 0 && graze.at < 0.5);
    const hit = R.press(s, at(0, -0.267), at(0, -0.262), 0, 1);
    assert(hit && hit.at > 0.7);
  }
});
test("the bright furnace flank can be vented with a starter sword, never a burn or frontal hit", () => {
  for (const hz of rates) {
    const { g, e, a, count, until, move } = fight(1, hz);
    move({ x: e.x + 2.13, z: e.z });
    assert(R.valveOpen(a));
    g.hit(e, 2, "scorch", g.h);
    g.hit(e, 2, "blade", { x: e.x, z: e.z + 1 });
    g.hit(e, 2, "arrow", { x: e.x - 2, z: e.z });
    assert(R.valveOpen(a));
    g.use(0);
    until(() => count("break") === 1);
    assert.equal(count("opening"), 1);
    assert.equal(count("release"), 0);
    assert.equal(count("hurt"), 0);
    assert(e.opening > 0 && !R.valveOpen(a));
  }
});
test("escaping along the open end is safe even when no vent is struck", () => {
  for (const hz of rates) {
    const { a, count, until, move } = fight(1, hz);
    move({ x: a.center.x, z: a.center.z - 2.791 });
    until(() => a.phase === "recover");
    assert.equal(a.outcome, "close");
    assert.equal(count("hurt"), 0);
    assert.equal(count("opening"), 0);
  }
});
test("the missing mirror unwraps across north, and its counter uses the actual crossing pose", () => {
  for (const hz of rates)
    for (const angle of [0, 2.679, -2.517]) {
      const { e, a, count, until, move } = fight(2, hz, 2, 5, angle);
      move({ x: e.x + Math.sin(a.gap) * 4, z: e.z + Math.cos(a.gap) * 4 });
      until(() => a.phase === "recover");
      assert.equal(a.outcome, "break");
      assert(e.opening > 0 && count("opening") === 1);
      assert.equal(count("hurt"), 0);
    }
});
test("the closing circle catches an inward dash from beyond the ring and a sideways crossing", () => {
  const s = { start: { x: 0, z: 0 }, inner: 1.16, outer: 8.469, gap: 2.962, arc: 0.432 };
  const pt = (d, k) => ({ x: Math.sin(k) * d, z: Math.cos(k) * d });
  assert(!R.mirror(s, pt(8.9, 0), pt(9, 0), 0, 1));
  for (const side of [-1, 1])
    for (const d of [-0.001, 0, 0.001]) {
      const p = pt(4, s.gap + side * (s.arc + d));
      const hit = R.mirror(s, p, p, 0, 1);
      assert.equal(hit.gap, d <= 0);
      assert(Math.abs(R.radius(s, hit.at) - 4 - R.frost) < 1e-7);
    }
  const inward = R.mirror(s, pt(8.9, 0), pt(1.6, 0), 0.26, 0.46);
  assert(inward && inward.at > 0.26 && inward.at < 0.46);
  const side = R.mirror(s, { x: 7, z: 1 }, { x: -7, z: 1 }, 0.46, 0.47);
  assert(side && side.x > 0);
});
test("defeating a keeper cancels any outstanding steel without a posthumous hit", () => {
  for (let z = 0; z < 3; z++) {
    const { g, e, a, count, until } = fight(z, 120);
    until(() => a.phase === "move");
    g.hit(e, e.max * 4, "blade");
    until(() => !!g.result);
    assert.equal(g.result, "victory");
    assert.equal(a.phase, "dead");
    assert.equal(count("hurt"), 0);
    assert.equal(count("opening"), 0);
    assert.equal(count("break"), 0);
    assert(!R.active(a));
  }
});

test("a spent blade finishes its orbit without a second warning or hit", () => {
  const { g, e, a, count, until } = fight(0, 120);
  const pace = (t) => {
    const p = R.wheel(a, t),
      q = R.wheel(a, t + 1 / 72);
    return Math.hypot(q.x - p.x, q.z - p.z);
  };
  assert(pace(0.5) < pace(0.67) * 0.08);
  until(() => count("hurt") === 1);
  assert(R.running(a) && !R.active(a) && a.at < 0.5);
  assert.equal(R.hint(e), "");
  until(() => a.phase === "recover");
  assert.equal(count("turn"), 0);
  assert.equal(count("hurt"), 1);
  assert.equal(g.tally.blocked, 0);
});

test("the flank indicator waits for the furnace to turn before exposing its valve", () => {
  const { g, e, a, count, until } = fight(1, 60, 2, 5, Math.PI);
  const p = R.world(a, 1.83, 0);
  until(() => a.age > 0.34);
  assert(!R.valveOpen(a));
  g.hit(e, 2, "blade", p);
  assert.equal(count("break"), 0);
  until(() => R.valveOpen(a));
  assert(Math.cos(a.angle - e.angle) > 0.996);
  g.hit(e, 2, "blade", p);
  assert.equal(count("break"), 1);
});

test("all seven weapon grips can catch the wheel and reach the furnace on a turned approach", () => {
  for (let weapon = 0; weapon < 7; weapon++) {
    for (const zone of [0, 1]) {
      const { g, e, a, count, until, move } = fight(zone, 24, 2, 5, 2.92, weapon);
      if (zone === 0) {
        move(R.world(a, 2.36, 5));
        until(() => a.at >= 0.5 && Math.hypot(R.wheel(a).x - g.h.x, R.wheel(a).z - g.h.z) < 2.4);
        assert(D.guard(g, R.wheel(a)));
      } else {
        const ranged = weapon === 3 || weapon === 4;
        move(R.world(a, ranged ? 4.421 : 2.13, 0));
        g.use(0, e);
      }
      until(() => a.phase === "recover");
      assert.equal(a.outcome, "break", "weapon " + weapon + " at " + a.move.name);
      assert.equal(count("hurt"), 0);
      assert.equal(count("opening"), 1);
    }
  }
});

test("only an un-aimed guard tap facing a real incoming wheel takes the return bearing", () => {
  for (const input of ["idle", "mouse", "move", "sight", "lock", "outside"]) {
    const { g, e, a, move, until, count } = fight();
    const outside = input === "outside";
    move({ x: outside ? 3.78 : 2.36, z: 1 });
    until(() => a.at >= 0.37);
    assert.equal(R.incomingWheel(g), null);
    until(() => a.at >= 0.5 && Math.hypot(R.wheel(a).x - g.h.x, R.wheel(a).z - g.h.z) < 2.4);
    const blade = R.wheel(a);
    assert.equal(g.art.guard, 0);
    assert.equal(!!R.incomingWheel(g), !outside);
    let point = null;
    if (input === "mouse") point = e;
    if (input === "move") g.direction(1, 0);
    if (input === "sight") g.sight = e;
    if (input === "lock") g.lock = e;
    const target = input === "idle" ? blade : e;
    const bearing = input === "move" ? Math.PI / 2 : Math.atan2(target.x - g.h.x, target.z - g.h.z);
    assert(D.guard(g, point));
    assert(Math.cos(g.h.angle - bearing) > 0.99999, "unexpected guard direction for " + input);
    g.direction(0, 0);
    until(() => a.phase === "recover");
    assert.equal(count("break"), input === "idle" ? 1 : 0, input);
  }
});

test("ten-shard warning reads the next spell without moving its release or consuming a roll", () => {
  const cadence = require("../../js/frost/cadence");
  const feedback = require("../../js/frost/counterplay");
  function volley(zone, hz, watch) {
    const { g, e, draws } = fight(zone, hz, 1, 1.74);
    if (zone !== 2) e.hp = Math.floor(e.max * (F.enrageAt - 0.03));
    const view = { game: g, hold: 0 };
    let first, last;
    for (let i = 0; i < hz * 8 && !g.shots.length; i++) {
      if (watch) {
        const cue = R.scatter(g, e);
        const visible = feedback.read(g, e, () => null, String);
        assert.equal(!!visible?.text.startsWith("散射 · "), !!cue);
        if (cue) {
          assert(cue.left >= 0 && cue.left <= cue.span);
          assert.equal(visible.fill, cue.fill);
          first ??= { clock: g.time, ...cue };
          assert(!last || last.fill <= cue.fill);
          last = cue;
        }
      }
      cadence.run(view, 1 / hz, (dt) => {
        g.step(dt);
        return dt;
      });
    }
    assert.equal(g.shots.length, 10);
    if (watch) {
      assert(first && last);
      assert(g.time - first.clock > 0.31, "warning too late");
      assert(Math.abs(g.time - first.clock - first.left) < 1 / hz + 1e-7);
      assert.equal(R.scatter(g, e), null);
      for (const [i, shot] of g.shots.entries()) {
        const a = e.angle + first.offset + (i * Math.PI) / 5;
        assert(Math.hypot(Math.sin(a) * 4.1 - shot.vx, Math.cos(a) * 4.1 - shot.vz) < 1e-7);
      }
    }
    return structuredClone({
      hero: g.h,
      life: e.hp,
      shots: g.shots,
      save: g.s,
      time: g.time,
      draws: draws(),
    });
  }
  for (const zone of [0, 1, 2])
    for (const hz of [20, 30, 60, 120]) assert.deepEqual(volley(zone, hz, true), volley(zone, hz, false));
});

test("shards vanish on a freeze, an opening, death or a change of scene", () => {
  const { g, e } = fight(0, 60, 1);
  g.intro = 0;
  Object.assign(e, { spellDue: true, cool: 0.28, hp: e.max * F.enrageAt });
  assert.equal(R.scatter(g, e), null, "the rage threshold is strict");
  e.hp -= 1;
  const cue = R.scatter(g, e);
  assert(cue);
  const read = () => require("../../js/frost/counterplay").read(g, e, () => null, String).text;
  assert.equal(read(), "散射 · 找空隙");
  g.h.z = e.z + 1.77;
  assert.equal(read(), "散射 · 迎弹闪");
  g.h.cd[4] = 1.5;
  assert.equal(read(), "散射 · 迎面挡");
  g.art.defense = 1;
  assert.equal(read(), "散射 · 拉开");
  assert.equal(R.scatter({ ...g, enemies: [] }, e), null, "removed owner");
  for (const key of ["stun", "staggered", "shield", "wind", "fall", "opening", "turned", "swing"]) {
    const old = e[key];
    e[key] = 1;
    assert.equal(R.scatter(g, e), null, key);
    e[key] = old;
    assert.deepEqual(R.scatter(g, e), cue);
  }
  for (const key of [
    "practice",
    "trail",
    "wreck",
    "siege",
    "delve",
    "caravan",
    "finale",
    "vigil",
    "boarding",
    "prism",
  ]) {
    const old = g[key];
    g[key] = {};
    assert.equal(R.scatter(g, e), null, key);
    g[key] = old;
  }
  e.spellDue = false;
  assert.equal(R.scatter(g, e), null);
  e.spellDue = true;
  e.hp = 0;
  assert.equal(R.scatter(g, e), null);
  g.home();
  assert.equal(R.scatter(g, e), null);
});

test("a successful opening response disables the rank IV follow-up in all three arenas", () => {
  for (const hz of [24, 60, 144])
    for (let z = 0; z < 3; z++) {
      const { g, e, a, move, count, until } = fight(z, hz, 4);
      assert(a.armed && !a.again);
      if (!z) {
        move(R.world(a, 2.36, 5));
        until(() => a.at >= 0.5 && Math.hypot(R.wheel(a).x - g.h.x, R.wheel(a).z - g.h.z) < 2.4);
        assert(D.guard(g, R.wheel(a)));
      } else if (z === 1) {
        move(R.world(a, 2.13, 0));
        g.use(0, e);
      } else move({ x: e.x + Math.sin(a.gap) * 4, z: e.z + Math.cos(a.gap) * 4 });
      until(() => a.phase === "spent");
      assert.equal(a.outcome, "break");
      assert.equal(count("hurt"), 0);
      g.h.inv = 30;
      e.hp = Math.floor(e.max * 0.5);
      until(() => e.turn >= 3, 24);
      assert.equal(count("tell"), 1);
      assert.equal(R.read(e), a);
    }
});

test("after a normal spell a missed counter can bring back the mechanism once, in a new direction", () => {
  for (const hz of [24, 60, 144])
    for (const z of [0, 1, 2]) {
      const { g, e, a, count, until, draws } = fight(z, hz, 4);
      g.h.inv = 60;
      until(() => a.phase === "spent");
      assert.equal(a.outcome, "close");
      assert.equal(e.turn, 0);
      e.hp = Math.floor(e.max * 0.51);
      until(() => count("tell") === 2, 16);
      const b = R.read(e);
      assert(b.again && !b.armed);
      assert.notEqual(a, b);
      assert.notEqual(b.move.name, a.move.name);
      assert(!e.wind && !e.spellDue && e.turn >= 1 && !g.danger.length);
      assert.equal(a.phase, "spent");
      const before = draws();
      for (let i = 0; i < 12; i++) assert(!R.step(g, e, 0));
      assert.equal(b.age, 1 / hz);
      assert.equal(draws(), before);
      if (!z) {
        const side = (s, k) => R.local(s, R.wheel(s, k)).x;
        assert(side(a, 0.75) > 1);
        assert(side(b, 0.75) < -1);
        assert(side(a, 0) > 0 && side(b, 0) > 0);
      } else if (z === 1) {
        assert(Math.abs(R.axis(b) - b.angle - Math.PI / 2) < 1e-8);
        // A point clear of the first press lies on the axis of the next.
        const q = R.world(b, 0, 2.75, b.center);
        const p = R.world(b, 2.75, 0, b.center);
        assert(!R.press({ ...b, again: false }, q, q, 0, 1));
        assert(R.press(b, q, q, 0, 1));
        assert(!R.press(b, p, p, 0, 1));
        assert(R.press({ ...b, again: false }, p, p, 0, 1));
      } else {
        assert((a.gap - a.angle) * (b.gap - b.angle) < 0);
        const safe = R.world(b, Math.sin(b.gap - b.angle) * 4, Math.cos(b.gap - b.angle) * 4);
        assert(R.mirror(b, safe, safe, 0, 1).gap);
      }
      until(() => b.phase === "spent");
      until(() => e.turn >= 4, 24);
      assert.equal(count("tell"), 2);
      assert.equal(count("release"), 2);
    }
});

test("all three return attacks are themselves counterable with starter controls", () => {
  for (const hz of [24, 60, 144])
    for (const angle of [0, 2.25, -2.91])
      for (const z of [0, 1, 2]) {
        const { g, e, a, move, count, until } = fight(z, hz, 4, 5, angle);
        g.h.inv = 60;
        until(() => a.phase === "spent");
        e.hp = Math.floor(e.max * 0.56);
        until(() => count("tell") === 2, 16);
        const b = R.read(e);
        g.h.inv = 0;
        if (!z) {
          move(R.wheel(b, 0.75));
          until(() => b.at >= 0.5 && Math.hypot(R.wheel(b).x - g.h.x, R.wheel(b).z - g.h.z) < 2.21);
          assert(D.guard(g, R.wheel(b)));
        } else if (z === 1) {
          move(R.world(b, 2.13, 0));
          g.use(0, e);
        } else move({ x: e.x + Math.sin(b.gap) * 4, z: e.z + Math.cos(b.gap) * 4 });
        until(() => b.phase === "recover");
        assert.equal(b.outcome, "break", [hz, angle, z].join("/"));
        assert.equal(count("hurt"), 0);
        assert.equal(count("break"), 1);
        assert.equal(count("opening"), 1);
      }
});

test("a reprise waits for incoming fire, exposed armour and committed windups, but not a distant departing shard", () => {
  const { g, e, a, until, count, draws } = fight(2, 60, 4);
  g.h.inv = 30;
  until(() => a.phase === "spent");
  Object.assign(e, { hp: e.max * 0.6, cool: 0.3, turn: 1 });
  const before = draws();
  const pending = () => {
    assert(!R.step(g, e, 0.025));
    assert.equal(R.read(e), a);
    assert.equal(count("tell"), 1);
    assert.equal(draws(), before);
  };
  for (const [key, hold, reset] of [
    ["hp", e.max * 0.601, e.hp],
    ["turn", 0, 1],
    ["cool", 0.46, 0.3],
    ["spellDue", true, false],
    ["wind", {}, null],
    ["stun", 0.15, 0],
    ["staggered", 0.012, 0],
    ["opening", 0.15, 0],
    ["swing", 0.09, 0],
  ]) {
    e[key] = hold;
    pending();
    e[key] = reset;
  }
  const q = { x: g.h.x, z: g.h.z + 4, vx: 0, vz: -1 };
  g.shots.push(q);
  pending();
  q.vz = 1;
  q.z = g.h.z + 0.23;
  pending();
  q.z = g.h.z + 4;
  g.area(g.h, 3, 1);
  pending();
  g.danger.length = 0;
  assert(R.step(g, e, 0.025));
  assert.equal(count("tell"), 2);
  assert(R.read(e).again);
  assert.equal(draws(), before);
});
