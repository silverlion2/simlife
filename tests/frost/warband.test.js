"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const W = require("../../js/frost/warband");
const P = require("../../js/frost/physics");
function field(zone = 0, hz = 60) {
  const s = F.initial(0);
  s.wins = [3, 3, 3];
  const log = [];
  const g = new F.World(
    s,
    (name, event) => {
      if (name === "warband") log.push({ name: event.kind, time: g.time });
      else log.push({ name, event, time: g.time });
    },
    () => 0.5,
  );
  assert(g.enter(zone));
  const clear = () => {
    g.enemies = [];
    g.spawn();
  };
  const step = () => g.step(1 / hz);
  const advance = (time) => {
    for (let i = 0; i < Math.round(time * hz); i++) step();
  };
  const until = (predicate, duration = 5) => {
    for (let i = 0; i < hz * duration; i++) {
      if (predicate()) return;
      step();
    }
    assert(predicate(), "timeout in " + (W.current(g)?.phase || "unarmed"));
  };
  const pair = () => {
    clear();
    const [leader, herald, wolf, extra, mage] = g.enemies;
    Object.assign(g.h, { x: 0, z: 0, angle: Math.PI });
    Object.assign(leader, { x: 0, z: -5, angle: 0 });
    Object.assign(herald, { x: 4, z: -1, angle: 0 });
    g.enemies = [leader, herald];
    g.intro = 0.08;
    return { leader, herald, wolf, extra, mage };
  };
  const count = (name) => log.filter((p) => p.name === name).length;
  return { g, log, step, advance, until, count, clear, pair };
}
test("a normal second wave gives exactly one readable order and no extra enemies", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, advance, until, count, clear } = field(zone);
    advance(1.2);
    assert(!W.current(g));
    clear();
    const before = g.enemies.map((e) => [e.kind, e.max]);
    advance(0.62);
    assert.equal(count("signal"), 0);
    until(() => count("signal") === 1);
    const b = W.current(g);
    assert.equal(b.leader.kind, 0);
    assert.equal(b.herald.kind, 1);
    assert(b.span >= 1.38);
    assert.deepEqual(
      g.enemies.map((e) => [e.kind, e.max]),
      before,
    );
    assert(W.occupied(b.herald));
    assert.equal(b.herald.wind, undefined);
    advance(6);
    assert.equal(count("signal"), 1);
    assert.equal(count("release"), 1);
    assert(!W.occupied(b.herald) && !W.occupied(b.leader));
    g.home();
    assert.equal(W.current(g), null);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});
test("the finale and independent combat modes never reserve a pair", () => {
  for (const key of ["finale", "delve", "siege", "wreck", "practice"]) {
    const { g, pair } = field();
    const { leader, herald } = pair();
    g[key] = {};
    W.step(g, 0.15);
    assert(!W.role(leader) && !W.role(herald));
  }
});
test("a deliberate hit to the standard bearer opens one regular counter without stacking", () => {
  for (const zone of [0, 1, 2]) {
    const { g, pair, until, count, advance } = field(zone);
    const { leader, herald } = pair();
    until(() => W.current(g)?.phase === "signal");
    g.hit(herald, 2, "scorch");
    assert(W.occupied(leader));
    g.hit(herald, 2, "arrow");
    assert.equal(count("sever"), 1);
    assert(!W.occupied(leader) && !W.occupied(herald));
    assert(leader.opening > 1 && leader.stun > 0);
    assert(!leader.breach);
    assert.equal(g.tally.openings, 1);
    g.hit(leader, 2, "blade");
    g.hit(leader, 2, "blade");
    assert.equal(g.tally.counters, 1);
    assert.equal(count("punish"), 1);
    advance(3);
    assert.equal(count("release"), 0);
  }
});
test("forest run commits to the marked axe edge and only the moving blade can wound", () => {
  for (const hz of [10, 30, 60, 144, 240]) {
    for (const sidestep of [false, true]) {
      const { g, pair, until, count, log } = field(0, hz);
      const { leader } = pair();
      until(() => W.current(g)?.phase === "signal");
      const b = W.current(g);
      if (sidestep) g.h.x = 2.34;
      until(() => !!leader.wind);
      assert.equal(count("hurt"), 0);
      assert(Math.abs(leader.x) < 1e-6);
      assert(Math.abs(leader.z + 1.19) < 1e-5);
      assert.equal(leader.wind.angle, b.angle);
      assert.equal(leader.wind.id, 0);
      until(() => !leader.wind);
      const strike = log.find((x) => x.name === "counter").event;
      assert.equal(strike.struck, !sidestep);
      assert.equal(count("hurt"), sidestep ? 0 : 1);
      assert.equal(leader.opening > 0, sidestep);
    }
  }
});
test("drawing a charging officer into a solid ally transfers momentum and leaves a punishable opening", () => {
  const { g, pair, until, count } = field();
  const { leader, extra } = pair();
  Object.assign(extra, { x: 0, z: -2.76, stun: 6 });
  g.enemies.push(extra);
  until(() => count("clash") === 1);
  assert(leader.opening > 0 && !leader.wind);
  assert(leader.z < extra.z);
  assert(extra.knockZ > 0);
  assert.equal(g.kinetics.clashes, 1);
  assert.equal(g.tally.taken, 0);
});
test("the advancing forge front clips both boundaries of the fan in the moving frame", () => {
  const arc = { x: 0, z: 0, inner: 1.912, r: 7.59, half: 0.596, angle: 0 };
  const at = (a, d) => ({ x: d * Math.sin(a), z: d * Math.cos(a) });
  for (const sign of [-1, 1]) {
    const f = at(0.597 * sign, 4);
    assert(!W.crossing(arc, f, f, 0, 1));
    const crossing = W.crossing(arc, at(0.828 * sign, 4.5), at(0.154 * sign, 4.5), 0, 1);
    assert(crossing && crossing.at > 0 && crossing.at < 1 && Math.abs(crossing.angle) < arc.half);
  }
  const before = at(0, 5),
    after = at(0, 1);
  assert(W.crossing(arc, before, after, 0, 1));
  assert(!W.crossing(arc, before, after, 0, 0.12, 0.1));
});
test("the forge emits at most one armoured floor strike and has a safe rear", () => {
  for (const hz of [10, 60, 144])
    for (const rear of [false, true]) {
      const { g, pair, until, count, log } = field(1, hz);
      const { leader } = pair();
      until(() => W.current(g)?.phase === "signal");
      if (rear) g.h.z = -7.5;
      until(() => W.current(g)?.phase === "pulse");
      assert.equal(count("hurt"), 0);
      assert(!leader.wind);
      until(() => W.current(g)?.phase === "spent");
      assert.equal(count("pulse"), 1);
      assert.equal(count("hurt"), rear ? 0 : 1);
      if (!rear) {
        const hit = log.find((x) => x.name === "contact" && x.event.defender).event;
        assert.equal(hit.source, "spell");
        assert.equal(hit.school, 1);
        assert(hit.wave.radius >= 4.95 && hit.wave.radius <= 5.1);
        assert(P.surfaces[hit.wave.material]);
      }
    }
});
test("stepping back onto the forge fan uses the advancing ring's contact time", () => {
  for (const hz of [40, 120])
    for (const lead of [0.415, 0.42]) {
      const { g, pair, until } = field(1, hz);
      pair();
      until(() => W.current(g)?.phase === "signal");
      g.h.z = 4.96;
      until(() => W.current(g)?.phase === "pulse");
      const b = W.current(g);
      const goal = { x: 0, z: 1 };
      const touch = W.crossing(b.arc, goal, goal, 0, 1);
      const input = g.time + touch.at * b.span - lead;
      const hp = g.h.hp;
      while (g.time < input - 1e-8) g.step(Math.min(1 / hz, input - g.time));
      g.direction(0, -1);
      g.use(4);
      g.direction(0, 0);
      until(() => b.arc.spent);
      assert.equal(g.parries, Number(lead < 0.42));
      assert.equal(g.h.hp === hp, lead < 0.42);
    }
});

test("relative motion on the release frame can intercept a rush without taking contact damage", () => {
  const { g, pair, until, step, count } = field(0, 10);
  const { leader } = pair();
  until(() => W.current(g)?.phase === "signal");
  const b = W.current(g);
  // The knight crosses the very first step. Neither end of the knight's
  // move is touching the captain and the aim predates this manoeuvre.
  b.before = { x: -1.63, z: -4.78, angle: 1.57 };
  b.age = b.span - 0.002;
  Object.assign(g.h, { x: 1.63, z: -4.78, angle: 1.57 });
  step();
  assert(leader.wind && !W.occupied(leader));
  assert.equal(leader.wind.angle, b.angle);
  assert.equal(count("hurt"), 0);
  assert(Math.abs(leader.z + 5) < 0.04);
});
test("ice crossfire passes the marked point together even at uneven distances, after a nudge or a sidestep", () => {
  for (const hz of [10, 24, 60, 144, 240])
    for (const sidestep of [false, true]) {
      const { g, pair, until, count, advance } = field(2, hz);
      const { leader, herald } = pair();
      until(() => W.current(g)?.phase === "signal");
      const b = W.current(g);
      const lanes = b.lanes;
      assert(lanes[0].travel > lanes[1].travel);
      assert(lanes[1].delay > 0);
      assert(lanes[0].angle !== lanes[1].angle);
      // Their arms may track fixed sockets, never a moving hero.
      leader.x += 0.062;
      herald.z += 0.113;
      if (sidestep) Object.assign(g.h, { x: 2.38, z: 2.09 });
      until(() => count("castLow") === 2);
      assert.equal(g.shots.length, 2);
      const time = [];
      for (const p of lanes) {
        const q = g.shots.find((s) => s.owner === p.owner);
        assert(q);
        const start = q.comet.start;
        assert(Math.hypot(start.x - p.start.x, start.z - p.start.z) < 1e-7);
        assert(Math.abs(start.y - p.y) < 1e-7);
        const x = b.target.x - q.x,
          z = b.target.z - q.z;
        assert(Math.abs(x * q.vz - z * q.vx) < 1e-7);
        time.push((x * q.vx + z * q.vz) / 5.5 ** 2);
      }
      assert(Math.abs(time[0] - time[1]) < 1e-7);
      advance(0.78);
      assert.equal(count("hurt"), sidestep ? 0 : 1);
      assert.equal(count("orbStop"), sidestep ? 0 : 2);
    }
});
test("a late obstruction catches one real projectile while a timed shield can return the other", () => {
  const D = require("../../js/frost/fencing");
  const { g, pair, until, count } = field(2, 120);
  const { leader, extra } = pair();
  until(() => W.current(g)?.phase === "signal");
  Object.assign(extra, { x: 2.21, z: -0.5525, stun: 4.72 });
  g.enemies.push(extra);
  until(() => g.shots.some((p) => p.owner === leader && Math.hypot(p.x, p.z) < 1.89));
  assert(D.guard(g, leader));
  until(() => count("orbStop") === 2);
  assert.equal(g.tally.stray, 1);
  assert(extra.hp < extra.max);
  assert.equal(g.art.parried, 1);
  assert.equal(count("deflect"), 1);
  assert(leader.hp < leader.max);
  assert.equal(count("hurt"), 0);
});
test("freezing a delayed caster cancels their unspent shot without erasing one already loose", () => {
  const { g, pair, until, count } = field(2);
  const { leader, herald } = pair();
  until(() => count("castLow") === 1);
  assert(W.occupied(herald) && !W.occupied(leader));
  const shot = g.shots[0];
  assert.equal(shot.owner, leader);
  herald.stun = 0.556;
  until(() => W.current(g)?.phase === "spent");
  assert(!W.occupied(herald));
  assert.equal(g.shots[0], shot);
  until(() => count("orbStop") === 1);
  assert.equal(count("castLow"), 1);
});
test("the vault keeper plays the stolen instrument before the first joint attack", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g, until, log, count } = field(zone);
    g.home();
    assert(g.explore(zone));
    const t = g.trail;
    const room = t.rooms.find((r) => r.kind === "vault");
    t.lamps = 2;
    Object.assign(g.h, { x: room.x, z: room.z + 1.93 });
    until(() => count("instrument") > 0);
    assert.equal(count("signal"), 0);
    until(() => count("signal") > 0);
    const b = W.current(g);
    const first = log.find((p) => p.name === "instrument");
    assert.equal(first.event, b.leader);
    assert.equal(b.leader.kind, 2);
    assert(b.leader.turn && !b.leader.castTime);
    assert(g.time - first.time >= b.leader.castLength);
    assert.equal(b.room, t.active);
    assert.equal(b.herald.kind, 1);
    assert.equal(g.danger.length, 0);
    assert.equal(g.enemies.length, 3);
    assert.equal(g.h.hp > 0, true);
  }
});
test("a perfect parry at the forge smothers even the keeper's wave and rewards one counter", () => {
  const D = require("../../js/frost/fencing");
  for (const hz of [10, 30, 60, 144, 240])
    for (const keeper of [false, true]) {
      const { g, pair, until, count, advance } = field(1, hz);
      const { leader } = pair();
      if (keeper) Object.assign(leader, { kind: 2, turn: 1 });
      until(() => W.current(g)?.phase === "signal");
      g.h.z = keeper ? -2.66 : -3.48;
      until(() => leader.wind?.t < (keeper ? 0.26 : 0.22));
      assert(D.guard(g, leader));
      until(() => count("stop") > 0);
      assert.equal(g.art.parried, 1);
      assert.equal(g.tally.openings, 1);
      assert(leader.opening > 0);
      assert(!leader.wind);
      advance(0.32);
      assert.equal(count("hurt"), 0);
      assert.equal(count("pulse"), 0);
    }
});
test("the hound flanks outside the rush, infantry yields and the mage holds its fire", () => {
  for (const key of ["wolf", "extra", "mage"]) {
    const { g, pair, until, count, advance } = field();
    const group = pair();
    const ally = group[key];
    until(() => W.current(g)?.phase === "signal");
    Object.assign(ally, { x: 0.183, z: -3.14, angle: 0, cool: 0 });
    g.enemies.push(ally);
    advance(0.18);
    // Steering uses ordinary acceleration. There is no one-frame jump.
    assert(ally.x > 0.183 && ally.x < 0.818);
    until(() => W.current(g)?.phase === "run");
    assert.equal(count("castLow"), 0);
    assert(!ally.wind && !ally.hunt);
    if (key === "wolf") {
      assert(Math.abs(ally.x - 2.52) < 0.01);
      assert(Math.abs(ally.z + 1.19) < 0.01);
    } else {
      assert(ally.squad.waiting && ally.x > 1);
    }
    until(() => W.current(g)?.phase === "spent");
    assert.equal(count("clash"), 0);
    until(() => !!(ally.hunt || ally.wind), 1.1);
  }
});
test("losing the leading officer frees the survivor and never recruits a replacement pair", () => {
  const { g, pair, until, count, advance } = field(1);
  const { leader, herald, extra } = pair();
  until(() => W.current(g)?.phase === "signal");
  g.enemies.push(extra);
  g.hit(leader, leader.max * 3, "blade");
  assert.equal(count("sever"), 1);
  assert(leader.hp <= 0 && herald.opening > 0);
  assert.equal(W.hint(herald), "");
  assert.equal(count("opening"), 1);
  advance(3.4);
  assert.equal(count("signal"), 1);
  assert.equal(count("pulse"), 0);
  assert(!W.role(extra));
});
