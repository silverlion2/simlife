"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  I = require("../../js/frost/impact"),
  D = require("../../js/frost/duel"),
  C = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal"),
  M = require("../../js/frost/melee"),
  T = require("../../js/frost/threat");
const hooks = [0, 1, 2, 5, 6];
function drill(id = 0, zone = 0, space = 1.293, turn = 0, elite = false, mode = 2) {
  const s = F.initial(11),
    events = [];
  s.equip[0] = A.styled(s.equip[0], id, 1, 4);
  s.wins = [1, 1, 1];
  const g = new F.World(
    s,
    (type, p) => events.push({ type, p }),
    () => 0.51,
  );
  C.practice(g, zone, mode);
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  g.enemies = [e];
  Object.assign(e, {
    x: space * Math.sin(turn),
    z: space * Math.cos(turn),
    angle: turn + Math.PI,
    kind: 0,
    stun: 0,
    strain: 0,
    elite: elite ? 1 : 0,
    cool: 0,
  });
  Object.assign(h, { x: 0, z: 0, angle: turn });
  g.art.valor = 0;
  I.prepare(g, e);
  const w = e.wind;
  const get = (type) => events.filter((item) => item.type === type).map((item) => item.p);
  return { g, e, h, w, get, events };
}
function trial(id = 0, zone = 0, ms = 160, hz = 60, d = 1.293, turn = 0, elite = false, combo = 0) {
  const run = drill(id, zone, d, turn, elite);
  let { g, h, e, w, get } = run;
  if (combo) {
    g.combo = 0.708;
    h.combo = combo - 1;
  }
  w.t = ms * 0.001;
  g.use(0);
  const c = g.art.cut;
  let t = 0;
  while (t < 0.37 && !get("bind").length) {
    g.step(1 / hz);
    t += 1 / hz;
  }
  return { ...run, c, hit: get("bind")[0] };
}
const windows = [
  [161, 174, 201, 202, 173],
  [202, 217, 234, 251, 209],
  [134, 145, 165, 168, 138],
];
test("bilateral segments handle parallel guards, genuine intersections, tips and very short thrusts", () => {
  const seg = { x: -0.5, y: 1, z: 0, dx: 1, dy: 0, dz: 0, r: 0.07 };
  for (const [b, expected] of [
    [{ x: -0.21, y: 1.09 }, -0.05],
    [{ x: 0.65 }, 0.01],
    [{ x: 0, dx: 0, dz: 0.5, z: -0.21 }, -0.14],
    [{ x: 1.2, dx: 0 }, 0.56],
    [{ x: 0, dx: 0 }, -0.14],
    [{ x: 0.13, dx: -1, z: 0.46 }, 0.32],
  ]) {
    const right = { ...seg, ...b };
    const hit = D.gap(seg, right);
    assert(Math.abs(hit.d - expected) < 1e-7);
    assert(Math.abs(hit.d - D.gap(right, seg).d) < 1e-7, "order independent distance");
    assert(hit.j >= 0 && hit.j <= 1 && hit.k >= 0 && hit.k <= 1);
  }
});
test("all five physical grips intercept three attacks before body contact with the same time at 7 to 240 Hz", () => {
  for (let i = 0; i < hooks.length; i++)
    for (let zone = 0; zone < 3; zone++) {
      const id = hooks[i],
        ms = windows[zone][i];
      let impact;
      for (const hz of [7, 20, 30, 60, 90, 144, 240]) {
        const { g, e, h, w, hit, get } = trial(id, zone, ms, hz);
        assert(hit, [id, zone, hz] + " missed");
        const { age, x, y, z, speed } = hit.record;
        assert(h.hp === g.attributes.hp && e.hp === e.max, "edges precede both bodies");
        assert(speed > 0.62 && y > 1 && y < 2.6);
        assert.equal(g.tally.binds, 1);
        assert.equal(g.tally.hits, 0);
        assert.equal(g.art.parried, 0);
        assert(h.inv <= 0, "guard does not grant invulnerability");
        assert(h.flex && e.flex && e.opening > 0 && e.turned);
        assert.equal(e.wind, null);
        assert.equal(get("counter").length, 0);
        const result = [age, x, y, z, speed];
        if (!impact) impact = result;
        result.forEach((v, n) =>
          assert(Math.abs(impact[n] - v) < (n === 4 ? 0.018 : 0.00019), [id, hz, zone, impact, result]),
        );
        assert(g.art.valor >= 13 && g.art.valor <= 24);
        for (let k = 0; k < 24; k++) g.step(1 / 60);
        assert.equal(get("bind").length, 1);
        assert.equal(g.tally.taken, 0);
      }
    }
});
test("turning the entire fight rotates the contact and preserves timing, power and impulse direction", () => {
  for (const id of hooks) {
    const ms = windows[1][hooks.indexOf(id)];
    const a = trial(id, 1, ms),
      p = a.hit.record;
    for (const angle of [-3.14, -1.19, 0.261, 2.35]) {
      const b = trial(id, 1, ms, 60, 1.293, angle);
      const q = b.hit.record;
      const x = p.x * Math.cos(angle) + p.z * Math.sin(angle);
      const z = p.z * Math.cos(angle) - p.x * Math.sin(angle);
      assert(Math.hypot(q.x - x, q.z - z, q.y - p.y) < 0.00008);
      assert(Math.abs(q.effort - p.effort) < 0.001);
      const { h, e } = b;
      assert(h.flex.vx * e.flex.vx + h.flex.vz * e.flex.vz < 0);
    }
  }
});
test("an immediate weapon return consumes the extra opening once and preserves a pending finisher", () => {
  for (const id of hooks) {
    const { g, e, h, get } = trial(id, 0, windows[0][hooks.indexOf(id)]);
    for (let i = 0; i < 28; i++) g.step(1 / 120);
    assert.equal(h.cd[0], 0);
    assert(e.turned);
    g.use(0);
    for (let i = 0; i < 46; i++) g.step(1 / 120);
    assert.equal(g.tally.returns, 1);
    assert.equal(g.tally.counters, 1);
    assert(!e.turned && !e.opening);
    const [result] = get("punish");
    assert(result.turned && result.damage > 0);
    g.hit(e, 7, "blade");
    assert.equal(get("punish").length, 1);
  }
  const a = trial(0, 1, 215, 60, 1.293, 0, false, 2);
  assert(a.hit);
  assert.equal(a.h.combo, 1);
  for (let i = 0; i < 25; i++) a.g.step(0.012);
  a.g.use(0);
  assert.equal(a.h.combo, 2);
});
test("body, cover and orientation have priority, missiles and boss moves cannot be caught by the blade", () => {
  const { g, h, e, w } = drill(0, 0);
  const c = { ...M.timeline(0, 0), angle: 0 };
  w.t = 0.161;
  const before = JSON.stringify(w);
  assert(D.predict(g, c));
  assert.equal(before, JSON.stringify(w));
  assert(!D.predict(g, { ...c, angle: Math.PI }));
  assert(!D.predict(g, { ...c, id: 3 }));
  assert(!D.predict(g, { ...c, id: 4 }));
  assert(!D.predict(g, { ...c, fixture: e }));
  w.t = 0.071;
  assert(T.trace(g, e, w, 0.02));
  assert(!D.predict(g, c));
  w.t = 0.161;
  e.shield = true;
  assert(!D.predict(g, c));
  e.shield = false;
  e.wind = { ranged: true, t: 0.11 };
  assert(!D.predict(g, c));
  e.wind = null;
  e.sweep = { angle: Math.PI };
  assert(!D.predict(g, c));
  e.wind = w;
  g.practice.mode = 5;
  h.z = -2.248;
  e.z = h.z + 1.293;
  assert(!g.clearSight(h, e));
  assert(!D.predict(g, c));
});
test("a predicted crossing can still fail if an enemy is displaced before contact or the player rolls", () => {
  for (const roll of [false, true]) {
    const { g, h, e, w, get } = drill(2, 2);
    w.t = 0.165;
    g.use(0);
    assert(g.art.cut.crossing);
    if (roll) g.use(4, { x: 5, z: 0 });
    else e.x = 3;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    assert.equal(get("bind").length, 0);
    assert.equal(g.tally.returns, 0);
    assert.equal(g.tally.slips, roll ? 0 : 1);
    assert(!g.art.cut);
  }
});
test("the first valid edge is selected irrespective of enemy insertion order and leaves other attacks live", () => {
  const { g, e, w } = drill();
  w.t = 0.176;
  const other = { ...e, x: 0.024, angle: Math.PI + 0.012 };
  I.prepare(g, other);
  other.wind.t = 0.163;
  g.enemies.push(other);
  const c = { ...M.timeline(0, 0), angle: 0 };
  const first = D.predict(g, c);
  g.enemies.reverse();
  assert.equal(first.enemy, D.predict(g, c).enemy);
  assert.equal(first.enemy, other);
  g.use(0);
  M.step(g, 0.074);
  assert.equal(g.tally.binds, 1);
  assert.equal(g.enemies.filter((q) => q.wind).length, 1);
});

test("the coached prompt is followed by a real hit for each unlocked weapon and region", () => {
  for (let zone = 0; zone < 3; zone++)
    for (const id of hooks) {
      const s = drill(id).g.s;
      const g = new F.World(
        s,
        () => {},
        () => 0.5,
      );
      assert(C.practice(g, zone, 6));
      assert(g.practice.slow);
      const hp = g.h.hp;
      let replied = false;
      for (let n = 0; n < 290 && !g.tally.returns; n++) {
        g.step(0.0125);
        if (!g.art.cut && C.intercept(g)) g.use(0);
        else if (g.tally.binds > 0 && g.h.cd[0] <= 0 && !replied) {
          g.use(0);
          replied = true;
        }
      }
      assert.equal(g.tally.binds, 1);
      assert.equal(g.tally.returns, 1);
      assert.equal(g.h.hp, hp);
      assert(C.practice(g, zone, 6, true));
      assert.equal(g.tally.binds, 0);
      assert.equal(g.tally.returns, 0);
    }
  const s = F.initial(1323);
  for (const id of [3, 4]) {
    s.equip[0] = A.styled(s.equip[0], id, 1, 4);
    const g = new F.World(s);
    assert(!C.practice(g, 0, 6));
    assert(C.practice(g, 0, 2));
  }
});
test("a returned blow has its own multiplier and spell damage cannot consume it", () => {
  function damage(turned, source = "blade") {
    const { g, h, e } = drill();
    e.wind = null;
    e.opening = 0.611;
    e.turned = turned;
    const before = e.hp;
    g.hit(e, 160, source, h);
    return { amount: before - e.hp, e, g };
  }
  const normal = damage(false),
    riposte = damage(true),
    spell = damage(true, "frost");
  assert(Math.abs(riposte.amount / normal.amount - 1.82 / 1.32) < 0.013);
  assert.equal(normal.g.tally.returns, 0);
  assert.equal(riposte.g.tally.returns, 1);
  assert(spell.e.turned && spell.e.opening);
  I.decay(spell.e, 0.722);
  assert(!spell.e.turned && !spell.e.opening);
});

test("simultaneous strikes meet the centred threat regardless of spawn order, heading or grip", () => {
  for (const [id, zone, ms] of [
    [0, 0, 143],
    [1, 0, 143],
    [2, 2, 143],
    [5, 1, 172],
    [6, 0, 143],
  ]) {
    for (const turn of [0, 1.959, -2.393]) {
      const { g, h, e } = drill(id, zone, 1.293, turn);
      const front = { ...e };
      for (const [u, bearing] of [
        [e, turn - 0.77],
        [front, turn - 0.05],
      ]) {
        u.x = 1.293 * Math.sin(bearing);
        u.z = 1.293 * Math.cos(bearing);
        u.angle = bearing + Math.PI;
        u.wind = T.start(g, u);
        u.wind.t = ms / 1000;
      }
      g.enemies.push(front);
      const c = { ...M.timeline(id, 0), angle: h.angle };
      const age = (u) => D.touch(g, c, u, u.wind, 0, D.windowFor(c).end)?.age;
      assert(age(front) > 0);
      assert.equal(age(e), age(front));
      assert.equal(D.predict(g, c)?.enemy, front);
      g.enemies.reverse();
      assert.equal(D.predict(g, c)?.enemy, front);
    }
  }
});

test("a crossing near either edge of a fixture is reachable from both combatants", () => {
  const P = require("../../js/frost/physics");
  let obscured = 0,
    accepted = 0;
  for (const [zone, id] of [
    [0, 0],
    [1, 5],
    [2, 6],
  ]) {
    const { g, h, e } = drill(id, zone);
    g.practice.mode = 5;
    for (const b of P.yard)
      for (const x of [-1, 1])
        for (const angle of [0, Math.PI / 4, Math.PI * 0.5, Math.PI * 0.75, Math.PI]) {
          for (const s of [-0.59, -0.47, -0.35, 0, 0.35, 0.475, 0.59])
            for (const z of [-0.62, 0, 0.82, 1.23]) {
              h.x = b.x + x * (b.w + s);
              h.z = b.z + z;
              e.x = h.x + 1.293 * Math.sin(angle);
              e.z = h.z + 1.293 * Math.cos(angle);
              h.angle = angle;
              e.angle = angle + Math.PI;
              if (P.drills(h.x, h.z, 0.391) || P.drills(e.x, e.z, 0.398)) continue;
              const covered = !!P.obstacle(g, h, e, 0.119);
              if (covered) obscured++;
              const c = { ...M.timeline(id, 0), angle };
              e.wind = T.start(g, e);
              e.wind.t = windows[zone][hooks.indexOf(id)] / 1000;
              if (!D.predict(g, c)) continue;
              assert(!covered);
              const a = D.touch(g, c, e, e.wind, 0, D.windowFor(c).end);
              assert(a);
              assert(!P.obstacle(g, h, a, 0.119) && !P.obstacle(g, e, a, 0.119));
              accepted++;
            }
        }
  }
  assert(obscured > 0 && accepted > 100);
});

test("a slow lesson leaves time to read the cue on long display frames without widening the live window", () => {
  for (const id of hooks)
    for (let zone = 0; zone < 3; zone++) {
      const g = new F.World(
        drill(id).g.s,
        () => {},
        () => 0.51,
      );
      assert(C.practice(g, zone, 6));
      let first = 0,
        press = 0;
      for (let frame = 1; frame <= 42 && !g.tally.binds; frame++) {
        if (!first && C.intercept(g)) first = frame;
        if (first && frame === first + 4) {
          assert(C.intercept(g), "lost window " + [id, zone]);
          g.practice.slow = false;
          assert.equal(C.tempo(g), 1);
          g.practice.slow = true;
          g.use(0);
          press++;
        }
        for (let k = 0; k < 8; k++) g.step(0.0225 * C.tempo(g));
      }
      assert.equal(press, 1);
      assert.equal(g.tally.binds, 1, "no contact " + [id, zone]);
    }
});
