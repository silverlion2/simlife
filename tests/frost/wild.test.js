"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const T = require("../../js/frost/trail"),
  F = require("../../js/frost/model"),
  I = require("../../js/frost/impact"),
  P = require("../../js/frost/physics"),
  D = require("../../js/frost/fencing"),
  W = require("../../js/frost/wild");
function yard(id = 1) {
  const s = F.initial(0),
    events = [],
    g = new F.World(
      s,
      (name, e) => events.push(name),
      () => 0.63,
    );
  s.wins = [1, 1, 1];
  assert(D.practice(g, id - 1, 4));
  const e = g.enemies[0],
    h = g.h;
  assert.equal(e.creature, id);
  assert.equal(I.limit(e), W.beasts[id - 1].force);
  e.x = 0;
  e.z = -4;
  h.x = h.z = 0;
  g.intro = 0;
  return { g, e, h, events };
}
function wait(g, t, step = 0.0125) {
  while (t > 1e-8) {
    g.step(Math.min(step, t));
    t -= step;
  }
}
test("a locked pounce only bites once and never tracks a late sidestep", () => {
  for (const avoid of [false, true]) {
    const { g, e, h, events } = yard();
    const hp = h.hp;
    assert(W.begin(g, e));
    assert(!W.begin(g, e));
    wait(g, 0.51);
    assert.equal(h.hp, hp);
    assert.equal(e.z, -4);
    if (avoid) h.x += 0.87;
    wait(g, 0.66);
    assert.equal(events.filter((x) => x === "hurt").length, avoid ? 0 : 1);
    assert.equal(hp === h.hp, avoid);
    assert(e.cool > 0 && !e.hunt);
  }
  assert.equal(W.swept({ x: 0, z: -2 }, { x: 0, z: 1 }, { x: 1, z: 0 }), 1);
});
test("a braced knight can turn a leap back on the wolf", () => {
  const { g, e, h } = yard();
  const hp = h.hp;
  W.begin(g, e);
  wait(g, 0.74);
  assert(D.guard(g));
  wait(g, 0.22);
  assert.equal(g.art.parried, 1);
  assert.equal(h.hp, hp);
  assert(!e.hunt && e.stun > 0);
});
test("the outward furnace ring has an inner safe point, cannot be blocked and respects a dodge", () => {
  for (const [d, dodge, expected] of [
    [0.98, false, 0],
    [2.31, false, 1],
    [4.91, false, 1],
    [5.12, false, 0],
    [2.2, true, 0],
  ]) {
    const { g, h, e, events } = yard(2);
    e.z = -d;
    W.begin(g, e);
    wait(g, 1.16);
    assert.equal(events.filter((x) => x === "hurt").length, 0);
    if (dodge) g.use(4);
    else D.guard(g);
    wait(g, 0.8);
    assert.equal(g.art.parried, 0);
    assert.equal(events.filter((x) => x === "hurt").length, expected);
    assert.equal(h.hp < g.attributes.hp, !!expected);
  }
});
test("owl sends the announced fan once, each feather has the right owner and bearing", () => {
  const { g, e } = yard(3);
  W.begin(g, e);
  wait(g, 0.73);
  assert.equal(g.shots.length, 0);
  wait(g, 0.147);
  assert.equal(g.shots.length, 3);
  for (const [i, p] of g.shots.entries()) {
    assert.equal(p.owner, e);
    assert(Math.abs(Math.atan2(p.vx, p.vz) - W.volley[i]) < 1e-5);
  }
  wait(g, 0.32);
  assert.equal(g.shots.length, 3);
});
test("a guard break or hard freeze cancels each creature's wind-up", () => {
  for (let id = 1; id <= 3; id++)
    for (const action of ["frost", "break"]) {
      const { g, e, events } = yard(id);
      W.begin(g, e);
      wait(g, 0.334);
      if (action === "frost") g.use(1);
      else {
        e.strain = I.limit(e) - 1;
        g.hit(e, 12, "blade");
      }
      assert(!e.hunt && e.stun > 0);
      wait(g, 0.44);
      assert(!events.includes("pounce"));
      assert.equal(events.filter((x) => x === "disrupt").length, 1);
    }
});
test("ordinary arena waves and relic rooms use the regular kill and reward path", () => {
  for (let zone = 0; zone < 3; zone++) {
    const { g } = yard(zone + 1);
    g.home();
    assert(g.enter(zone));
    assert(!g.enemies.some((e) => e.creature));
    g.enemies.length = 0;
    g.spawn();
    const e = g.enemies.find((e) => e.creature);
    assert.equal(e.creature, zone + 1);
    W.begin(g, e);
    const kills = g.s.kills;
    g.hit(e, 1e9);
    g.hit(e, 1e9);
    assert.equal(g.s.kills, kills + 1);
    assert(!e.hunt);
    g.home();
    assert(g.explore(zone));
    const room = g.trail.rooms.find((r) => r.kind === "light");
    g.h.x = room.x;
    g.h.z = room.z;
    T.scout(g, 0.025);
    assert.equal(g.trail.active, room.id);
    const animal = g.enemies.find((x) => x.creature);
    assert.equal(animal.creature, zone + 1);
    assert(W.begin(g, animal));
    g.hit(animal, 1e8);
    assert(!animal.hunt);
    assert.equal(g.s.kills, kills + 2);
  }
});

test("feather widths and finite distances match the landing sites even when passing between feathers", () => {
  for (const [x, hit] of [
    [0.54, true],
    [0.612, false],
    [1.113, false],
    [1.84, true],
  ]) {
    const { g, e, h, events } = yard(3);
    e.z = -5;
    W.begin(g, e);
    const p = e.hunt;
    assert.equal(p.flights[1].length, p.length);
    h.x = x;
    wait(g, 0.892);
    assert(g.shots.every((b) => b.flight.r === p.r));
    wait(g, 2.27);
    assert.equal(events.includes("hurt"), hit);
    assert.equal(g.shots.length, 0);
  }
  const { g, e, h } = yard(3);
  h.z = 10.58;
  e.z = 7.1;
  W.begin(g, e);
  const p = e.hunt;
  assert(Math.abs(p.flights[1].length - 3.6) < 0.001);
  h.x = 2.1;
  h.z = 8.61;
  wait(g, 1.64);
  assert.equal(g.shots.length, 0);
});
test("a lunge cannot slide around the corners of a locked chamber", () => {
  for (const evade of [false, true]) {
    const { g, events } = yard(1);
    g.home();
    assert(g.explore(0));
    const room = g.trail.rooms.find((r) => r.kind === "light");
    g.h.x = room.x + 4;
    g.h.z = room.z + 2.41;
    T.scout(g, 0.011);
    const enemy = g.enemies.find((e) => e.creature);
    Object.assign(enemy, { x: room.x + 2.19, z: room.z + 3.88 });
    Object.assign(g.h, { x: room.x + 5.69, z: room.z + 5.39 });
    W.begin(g, enemy);
    const p = enemy.hunt;
    assert(p.length < 4.14);
    const dest = (radius) => [p.x + Math.sin(p.angle) * radius, p.z + Math.cos(p.angle) * radius];
    assert(g.combatFloor(...dest(p.length)));
    assert(!g.combatFloor(...dest(p.length + 0.001)));
    // Let the animal land at the clipped destination. A stationary
    // rider would intercept the muzzle before it reached the wall.
    const hp = g.h.hp;
    if (evade) g.h.x -= 2.31;
    for (let i = 0; i < 100; i++) W.step(g, enemy, 0.01);
    assert(g.combatFloor(enemy.x, enemy.z));
    assert.equal(events.filter((v) => v === "hurt").length, evade ? 0 : 1);
    if (evade) {
      assert.equal(g.h.hp, hp);
      assert(Math.hypot(enemy.x - dest(p.length)[0], enemy.z - dest(p.length)[1]) < 0.001);
    } else {
      assert(g.h.hp < hp);
      assert(Math.abs(Math.hypot(enemy.x - g.h.x, enemy.z - g.h.z) - 1.849) < 0.01);
      assert(Math.hypot(enemy.x - p.x, enemy.z - p.z) < p.length - 0.61);
    }
  }
});

test("windup forecasts use actual radial gait, without starting the animal's next attack", () => {
  for (const id of [1, 2, 3])
    for (const gap of [1.86, 3.19, 4.51]) {
      const { g, e, h } = yard(id);
      Object.assign(e, { walk: 0.23, swing: 0, z: h.z - gap, x: h.x, cool: 0.12, turn: 2 });
      g.intro = 0;
      const before = JSON.stringify(e);
      const rate = W.closing(g, e, 0.09) / 0.09;
      assert.equal(W.closing(g, e, 0.26), W.closing(g, e, e.cool));
      assert.equal(JSON.stringify(e), before);
      const start = e.z;
      W.step(g, e, 0.001);
      assert(Math.abs(e.z - start - rate * 0.001) < 0.000001);
      e.stun = 1;
      assert.equal(W.closing(g, e, 0.09), 0);
    }
});

const A = require("../../js/frost/arsenal"),
  B = require("../../js/frost/brace");
function wolf({ skin = 0, side = 0, level = 1, dist = 4, bearing = 0, hz = 60 } = {}) {
  const s = F.initial(1);
  s.wins = [1, 1, 1];
  s.equip[9] = A.styled(s.equip[9], skin, 0);
  const contacts = [];
  const g = new F.World(
    s,
    (k, p) => {
      if ((k === "contact" && p.defender) || k === "deflect") contacts.push(p);
    },
    () => 0.831,
  );
  assert(D.practice(g, 0, 4));
  const e = g.enemies[0],
    h = g.h;
  Object.assign(e, { x: 0, z: -dist });
  Object.assign(h, { x: 0, z: 0, angle: Math.PI });
  g.intro = 0;
  assert(W.begin(g, e));
  h.x = side;
  if (level) {
    assert(D.guard(g, { x: h.x, z: -5 }, "key"));
    if (level === 2) B.adjust(g, true);
  }
  h.angle = Math.PI + bearing;
  const hp = h.hp;
  for (let i = 0; e.hunt && i < hz * 1.4; i++) g.step(1 / hz);
  const results = g.practice.pounces;
  assert.equal(results.total, 1);
  assert.equal(results.last.loss, hp - h.hp);
  assert.equal(results.last.bite, e.landingBite ?? null);
  assert.equal(contacts.length, e.landingBite ? 1 : 0);
  return { g, h, e, contacts, results, last: results.last };
}

test("upper and lower teeth sweep to the first contact on a common clock across PC refresh rates", () => {
  const baseline = [];
  for (const hz of [12, 20, 30, 60, 120, 144]) {
    for (const level of [0, 1]) {
      const { e, g, last, results } = wolf({ hz, level });
      assert.equal(last.result, level ? "持盾" : "中招");
      assert.equal(last.loss, level ? 4 : 14);
      assert.equal(results.held, level);
      assert.equal(last.bite.held, !!level);
      assert.equal(last.bite.part, 0);
      assert.equal(last.paid, level ? 29 : 0);
      assert(Math.abs(last.distance - (level ? 2.406 : 1.847)) < 0.001);
      assert(e.knockZ < (level ? -2.82 : -1.21));
      baseline[level] ??= last;
      assert(Math.abs(last.bite.phase - baseline[level].bite.phase) < 1e-5);
      assert(Math.abs(last.distance - baseline[level].distance) < 1e-5);
      assert(!W.begin(g, e));
      wait(g, 0.43);
      assert(!e.landingBite && !e.hunt && e.cool > 0);
      assert.equal(results.total, 1);
    }
  }
});
test("a sidestep can change the tooth, scrape the rim or clear the actual silhouette", () => {
  for (const [skin, side, result, part, rim] of [
    [0, 0.55, "持盾", 1, true],
    [0, -0.44, "持盾", 0, true],
    [1, 0.55, "持盾", 1, false],
    [1, 0.68, "持盾", 1, true],
    [0, 0.68, "避开"],
    [2, 0.87, "避开"],
  ]) {
    const { last } = wolf({ skin, side });
    assert.equal(last.result, result);
    assert.equal(last.stop?.rim, rim);
    assert.equal(last.bite?.part, part);
    assert.equal(last.loss, part == null ? 0 : 4);
  }
  // The knight braces with one arm. The right and left reach differ.
  const flank = wolf({ side: -0.55 });
  assert.equal(flank.last.result, "漏防");
  assert.equal(flank.last.bite.part, 0);
  const rear = wolf({ bearing: Math.PI });
  assert.equal(rear.last.result, "漏防");
  assert.equal(rear.last.paid, 0);
  assert.equal(rear.last.loss, 14);
});
test("a close wolf sets back as it crouches and a low pounce passes under a raised guard", () => {
  for (const dist of [1.17, 1.9, 2.39]) {
    const flat = wolf({ dist }),
      high = wolf({ dist, level: 2 });
    assert.equal(flat.last.loss, 4);
    assert(flat.last.distance > 2.3 && flat.last.distance < 2.33);
    for (const { bite } of [flat.last, high.last]) {
      assert(bite.low);
      const low = W.pounce.jaw(bite.phase, true)[bite.part];
      const normal = W.pounce.jaw(bite.phase)[bite.part];
      assert(low.y < 1.12 && normal.y - low.y > 0.21);
    }
    assert.equal(high.last.result, "漏防");
    assert.equal(high.last.loss, 14);
    assert(!high.last.stop);
    assert.equal(high.last.paid, 0);
  }
  const { g, e, h } = yard();
  e.z = -1.54;
  W.begin(g, e);
  const p = e.hunt;
  assert(Math.abs(p.z + 2.64) < 1e-6 && p.teeth > p.length);
  wait(g, 0.49);
  assert(Math.abs(e.z - p.z) < 1e-6 && p.active === 0);
  h.x += 1.37;
  wait(g, 0.79);
  assert.equal(g.practice.pounces.last.result, "避开");
});
test("a dodge through both pairs of teeth is one clean escape, with no second bite", () => {
  const { g, e, h, events } = yard();
  W.begin(g, e);
  wait(g, 0.661);
  h.inv = 0.235;
  g.evading = 0.157;
  wait(g, 0.47);
  assert.equal(g.practice.pounces.total, 1);
  assert.equal(g.practice.pounces.last.result, "疾步");
  assert.equal(g.practice.pounces.last.loss, 0);
  assert(!events.includes("hurt") && !e.landingBite);
});

test("the mark measures the danger to the rider, including the last low tooth on withdrawal", () => {
  for (const sign of [-1, 1]) {
    const { g, h, e } = yard();
    assert(W.begin(g, e));
    const lane = e.hunt;
    assert(lane.jawStart > 1.1 && lane.jawStart < 1.3);
    assert(Math.abs(lane.r - 0.613) < 1e-5);
    assert(Math.abs(lane.teeth - 5.816) < 0.001);
    h.x = sign * 0.18;
    h.z = 2.255;
    for (let i = 0; e.hunt && i < 130; i++) g.step(1 / 120);
    assert.equal(e.landingBite.part, sign < 0 ? 2 : 3);
    assert(e.landingBite.phase > 0.91);
    assert.equal(wolf({ side: sign * (lane.r - 0.001), level: 0 }).last.result, "中招");
    assert.equal(wolf({ side: sign * (lane.r + 0.001), level: 0 }).last.result, "避开");
  }
});
test("a moving target can cross both tooth rays between samples and still take one bite", () => {
  const { g, e } = yard();
  W.begin(g, e);
  const p = e.hunt;
  g.h.x = 1.32;
  const before = W.pounce.snap(g);
  before.x = -1.32;
  const a = 0.43,
    b = 0.64;
  const origin = (k) => ({ x: 0, z: p.z + p.length * k * k * (3 - 2 * k) });
  const contact = W.pounce.trace(g, p, a, b, origin(a), origin(b), before, 0, 1);
  assert(contact && contact.phase > a && contact.phase < b);
  assert(!W.pounce.trace(g, p, a, b, origin(a), origin(b), null, 0, 1));
  assert.equal(g.tally.taken, 0);
});

const Q = require("../../js/frost/quake");
function shock({ d = 3.2, shoe = 0, x = 0, block = false, hz = 60, evade = false, ward = 0 } = {}) {
  const s = F.initial(1);
  s.wins = [1, 1, 1];
  s.equip[3] = A.styled(s.equip[3], 0, 1);
  s.equip[3].imprint.sole = shoe;
  const events = [];
  const g = new F.World(
    s,
    (k, p) => {
      if ((k === "contact" && p.defender) || k === "deflect") events.push(p);
    },
    () => 0.831,
  );
  D.practice(g, 1, 4);
  const e = g.enemies[0],
    h = g.h;
  Object.assign(e, { x, z: -d });
  Object.assign(h, { x, z: 0, angle: Math.PI, ward });
  g.intro = 0;
  W.begin(g, e);
  if (block) D.guard(g, { x: h.x, z: -5 }, "Shift");
  const hp = h.hp;
  let i = 0,
    v = 0;
  while (i < hz * 2.12) {
    if (evade && e.hunt?.fired && !e.hunt.spent) {
      h.inv = 1;
      g.evading = 0.758;
    }
    g.step(1 / hz);
    v = Math.max(v, h.knockZ || 0);
    i++;
  }
  const p = g.practice.waves.last,
    q = p.wave;

  return { g, h, e, events, p, q, v, damage: hp - h.hp };
}

test("holding forward from the windup never crosses the press, and every approach avoids its travelling wave", () => {
  for (const hz of [12, 20, 30, 60, 144, 240])
    for (const angle of [0, 0.786, -1.837]) {
      const s = F.initial(238);
      s.wins = [1, 1, 1];
      const g = new F.World(
        s,
        () => {},
        () => 0.731,
      );
      assert(D.practice(g, 1, 4));
      const e = g.enemies[0],
        h = g.h;
      g.intro = 0;
      const a = Math.sin(angle),
        b = Math.cos(angle);
      Object.assign(h, { x: a * 2.76, z: b * 2.76, angle: Math.PI + angle });
      Object.assign(e, { x: 0, z: 0, angle, cool: 8 });
      assert(W.begin(g, e));
      g.move = { x: -a, z: -b };
      const deadline = g.time + 1.9;
      while (e.hunt && g.time < deadline) {
        g.step(1 / hz);
        assert(h.x * a + h.z * b > 0.885);
      }
      const last = g.practice.waves.last;
      assert.equal(last.result, "进入内圈");
      assert(Math.abs(last.radius - 0.886) < 1e-6);
      assert.equal(last.loss, 0);
      assert.equal(g.tally.taken, 0);
    }
});
test("moving furnace band sees both crossings, tangency and parallel travel, with clipped edges", () => {
  const at = (x, z, dx, dz, a = 2, b = 3) => Q.entry(x, z, dx, dz, 1.08, 4.96, a, b);
  const near = (v, expected) => assert.ok(Math.abs(v - expected) < 1e-7, v + " vs " + expected);
  near(at(-4, 0, 8, 0), (2 - Q.half) / 9);
  near(at(2 + Q.half, -3, 0, 6, 2, 2), 0.5);
  assert.equal(at(2 + Q.half + 0.0001, -3, 0, 6, 2, 2), Infinity);
  assert.equal(at(2.5, 0, 1, 0), Infinity);
  near(at(1.5, 0, -1, 0, 1.08, 2.08), (0.42 - Q.half) / 2);
  near(at(0.94, 0, 0.3, 0, 1.08, 1.15), 0.14 / 0.3);
  near(at(5.14, 0, -0.32, 0, 4.89, 4.96), 0.18 / 0.32);
  const p = { x: 5, z: -3, inner: 1.08, r: 4.96 };
  const earlier = { x: -1, z: -3 },
    later = { x: 11, z: -3 };
  const first = Q.crossing(p, earlier, later, 0, 0.2, 0, 0.1);
  assert.equal(first, null);
  const q = Q.crossing(p, earlier, later, 0.25, 0.75, 0.25, 0.75);
  near(q.radius, q.front + Q.half);
  near(q.angle, -Math.PI / 2);
  near(q.x, p.x - q.radius);
  near(q.front, p.inner + q.at * (p.r - p.inner));
});
test("a boot takes one radial impulse at the front edge, independently of frame rate", () => {
  for (const hz of [12, 20, 30, 60, 120, 144]) {
    const { g, h, e, events, p, q, damage } = shock({ hz });
    assert.equal(e.quake, undefined);
    assert.equal(g.practice.waves.total, 1);
    assert.equal(g.practice.waves.clear, 0);
    assert.equal(events.length, 1);
    const hit = events[0];
    assert.equal(hit.wave, q);
    assert.equal(hit.point.y, 0.042);
    assert.equal(hit.material, "leather");
    assert.equal(hit.point.push, 0);
    assert.ok(hit.point.vertical > 1.52);
    assert.equal(p.loss, damage);
    assert.equal(damage, 21);
    assert.equal(p.radius, 3.2);
    assert.ok(Math.abs(q.front + Q.half - p.radius) < 1e-7);
    assert.equal(q.material, "stone");
    assert.ok(Math.abs(h.z - 0.256) < 0.001);
    assert.ok(Math.abs(q.drift.distance - h.z) < 1e-8);
    assert.equal(q.drift.speed, 0);
  }
});
test("ash catches the blow and different soles brake it without granting extra armour", () => {
  const stone = shock({ block: true }),
    ash = shock({ x: 7.15 });
  const spring = shock({ shoe: 4 }),
    iron = shock({ shoe: 3 });
  assert.equal(stone.p.result, "震波命中");
  assert.equal(ash.q.material, "ash");
  for (const [shoe, expected] of ["leather", "plate", "cloth", "plate", "plate"].entries()) {
    const {
      events: [strike],
    } = shock({ shoe });
    assert.equal(strike.point.material, expected);
    assert.equal(strike.material, expected);
  }
  for (const result of [stone, ash, spring, iron]) assert.equal(result.damage, 21);
  assert.ok(Math.abs(ash.v / stone.v - 0.657) < 1e-7);
  assert.equal(spring.v, stone.v);
  assert.equal(iron.v, stone.v);
  assert.ok(ash.h.z < 0.17 && iron.h.z < 0.17 && spring.h.z > 0.3);
  assert.equal(iron.q.sole, 3);
  assert.equal(spring.q.sole, 4);
  assert.ok(shock({ d: 1.08 }).v > stone.v && shock({ d: 4.96 }).v < stone.v);
});
test("refuge, withdrawal and invulnerable step count as escapes, ward absorbs without a shove", () => {
  for (const [options, outcome, clear] of [
    [{ d: 0.78 }, "进入内圈", 1],
    [{ d: 6.2 }, "退到圈外", 1],
    [{ evade: true }, "疾步穿过", 1],
    [{ ward: 40 }, "护盾吸收", 0],
  ]) {
    const { g, h, v, p, damage, q } = shock(options);
    assert.equal(damage, 0);
    assert.equal(p.result, outcome);
    assert.equal(q?.drift, undefined);
    // The old refuge fixture starts inside the solid brass collar.
    // Projection ends at its exact rim. A correction cannot add velocity.
    const shift = options.d === 0.78 ? Q.hub + P.knightRadius - options.d : 0;
    assert(Math.abs(h.z - shift) < 1e-7);
    assert.equal(v, 0);
    assert.equal(g.practice.waves.total, 1);
    assert.equal(g.practice.waves.clear, clear);
  }
  const down = Q.ram(1, 0),
    raised = Q.ram(0.845, 0);
  assert.ok(raised.gap > 0.53 && down.gap < 0.005);
  assert.equal(down.compression, 1);
  assert.equal(Q.ram(1, 0.047).gap, down.gap);
  assert.deepEqual(Q.ram(1, 1), Q.ram(0, 0));
});

function owl({
  edging = 0,
  d = 5,
  x = 0,
  level = 0,
  skin = 0,
  hz = 60,
  facing = 0,
  evade = false,
  shift = false,
  blocker = false,
} = {}) {
  const s = F.initial(1);
  s.wins = [1, 1, 1];
  s.equip[9] = A.styled(s.equip[9], skin, 0);
  if (edging) s.equip[9].imprint = { ...A.profile(s.equip[9]), edging, forged: true };
  const events = [],
    hits = [];
  const g = new F.World(
    s,
    (k, p) => {
      if (k === "contact" || k === "deflect" || k === "iceBreak" || k === "bolt")
        events.push({ k, p, t: g.time });
      if (k === "contact" || k === "deflect") hits.push({ k, p, t: g.time });
    },
    () => 0.831,
  );
  D.practice(g, 2, 4);
  const e = g.enemies[0],
    h = g.h;
  Object.assign(e, { x: 0, z: -d });
  Object.assign(h, { x: 0, z: 0, angle: Math.PI });
  g.intro = 0;
  W.begin(g, e);
  h.x = x;
  const guard = () => {
    D.guard(g, { x: h.x, z: -5 }, "Shift");
    if (level === 2) B.adjust(g, true);
    h.angle = Math.PI + facing;
  };
  if (level === 1 || level === 2) guard();
  const hp = h.hp,
    ehp = e.hp;
  let spent = false,
    miss = false,
    early,
    other;
  for (let i = 0; i < hz * 3.3; i++) {
    if (level === 3 && !spent && g.time >= 0.759 + (d - 0.519 - 1.151) / 5.871 - 0.069) {
      guard();
      spent = true;
    }
    if (evade && g.time >= 0.759 + (d - 0.519 - 0.571) / 5.871 - 0.071 && !spent) {
      h.inv = 0.25;
      g.evading = 0.2;
      spent = true;
    }
    g.step(1 / hz);
    if (g.shots.some((p) => p.plume?.outbound) && !miss) {
      early = ehp - e.hp;
      if (shift) e.x = 3.17;
      if (blocker) {
        other = {
          ...e,
          kind: 0,
          creature: 0,
          stun: 30,
          hp: 800,
          max: 800,
          x: 0,
          z: -3,
          angle: 0,
          hunt: null,
        };
        g.enemies.push(other);
      }
      miss = true;
    }
  }
  const book = g.practice.fan,
    last = book.last;
  return { g, e, h, events, hits, book, last, early, other, hp, ehp };
}

test("the hanging skirt rescues a low off-axis feather that slips past the original kite", () => {
  for (const hz of [12, 20, 30, 60, 120, 240])
    for (let edging = 0; edging < 5; edging++) {
      const { g, last, hits } = owl({ level: 1, x: 0.394, hz, edging });
      assert.equal(last.loss, edging === 2 ? 7 : 21);
      assert.equal(last.lanes[1].result, edging === 2 ? "裙甲截羽" : "漏防");
      assert.equal(g.tally.rimHits, edging === 2 ? 1 : 0);
      if (edging === 2) {
        assert.equal(hits[0].p.block.stop.edging, 2);
        assert(Math.abs(hits[0].p.block.stop.y + 0.51) < 0.001);
      }
    }
});
test("the low centre feather catches the rim and passes under a high shield at different frame rates", () => {
  for (const hz of [12, 20, 24, 30, 48, 60, 120, 144, 240]) {
    const low = owl({ level: 1, hz }),
      high = owl({ level: 2, hz });
    assert.equal(low.hits.length, 1);
    assert.equal(low.hits[0].k, "deflect");
    const { block } = low.hits[0].p;
    assert.ok(block.stop.rim);
    assert.equal(block.plume.i, 1);
    assert.ok(Math.abs(block.stop.y + 0.467) < 0.001);
    assert.equal(low.last.lanes[1].result, "盾缘截羽");
    assert.equal(low.last.loss, 7);
    assert.equal(high.book.stops, 0);
    assert.equal(high.last.lanes[1].result, "漏防");
    assert.equal(high.hits.length, 1);
    assert.equal(high.hits[0].p.throughGuard, true);
    assert.equal(high.hits[0].p.point.y, 0.812);
    assert.equal(high.hits[0].p.point.thrust, true);
    assert.equal(high.last.loss, 21);
    for (const r of [low, high]) {
      assert.equal(r.book.total, 1);
      assert.equal(r.book.clear, 0);
      assert.equal(r.last.remaining, 0);
      assert.equal(r.g.shots.length, 0);
    }
  }
});
test("one moving rebound can hit the owl, be caught by a different guard or fly wide", () => {
  for (const hz of [12, 30, 60, 144]) {
    const trial = owl({ level: 3, hz });
    const { book, early, hits, events, e, ehp } = trial;
    assert.equal(early, 0);
    assert.equal(hits.length, 2);
    assert.ok(hits[1].t - hits[0].t > 0.23);
    assert.equal(hits[1].p.source, "riposte");
    assert.equal(hits[1].p.plume.outbound, true);
    assert.ok(!events.some((e) => e.k === "bolt"));
    assert.equal(book.returns, 1);
    assert.equal(book.stops, 1);
    assert.equal(book.clear, 1);
    assert.equal(book.last.lanes[1].dealt, ehp - e.hp);
    assert.equal(ehp - e.hp, 39);
    const miss = owl({ level: 3, hz, shift: true });
    assert.equal(miss.last.lanes[1].result, "反击落空");
    assert.equal(miss.ehp, miss.e.hp);
    assert.equal(miss.hits.length, 1);
    const changed = owl({ level: 3, hz, blocker: true });
    assert.ok(changed.other.hp < 800);
    assert.equal(changed.ehp, changed.e.hp);
    assert.equal(changed.book.returns, 1);
  }
});
test("the two wing feathers travel higher. Gaps, shield shape and a dash all matter", () => {
  const left = owl({ x: -2.01 }),
    right = owl({ x: 2.01 });
  assert.equal(left.last.last.i, 0);
  assert.equal(right.last.last.i, 2);
  assert.equal(left.last.last.y, 1.459);
  assert.equal(right.last.last.y, 1.459);
  const clean = owl({ x: 1.11 });
  assert.equal(clean.book.clear, 1);
  assert.equal(clean.last.hits, 0);
  assert.equal(clean.events.filter((x) => x.k === "iceBreak").length, 3);
  const dash = owl({ evade: true });
  assert.equal(dash.g.parries, 1);
  assert.equal(dash.last.lanes[1].result, "疾步穿过");
  assert.equal(dash.book.clear, 1);
  assert.equal(dash.events.filter((x) => x.k === "iceBreak").length, 3);
  for (const [skin, stops] of [0, 1, 1].entries()) {
    const { book } = owl({ x: 0.394, skin, level: 1 });
    assert.equal(book.stops, stops);
  }
  assert.equal(owl({ level: 1, skin: 2 }).last.lanes[1].result, "盾面截羽");
});
test("the first and final fractions of a shot only see movement while it is airborne", () => {
  const { g, e, h } = yard(3);
  e.z = -5;
  W.begin(g, e);
  const hunt = e.hunt;
  wait(g, hunt.time - 0.011);
  g.step(0.081);
  assert.equal(g.shots.length, 3);
  const p = g.shots[1];
  assert.ok(Math.abs(p.plume.age - 0.07) < 1e-7);
  assert.equal(W.plume.incoming(g).i, 1);
  assert.ok(W.plume.incoming(g).eta > 0.33);
  assert.ok(Math.abs(p.z - (hunt.z + W.plume.socket(1).d + 0.07 * W.plume.speed)) < 1e-7);
  const map = new Map([[h, { x: 1.71, z: 0, angle: 0 }]]);
  Object.assign(h, { x: -1.71, z: 0, angle: 0 });
  Object.assign(p, { x: 0, z: -0.336 });
  p.plume.age = 0.711;
  const c = W.plume.sweep(g, p, h, map, 0, 0.114, 0.114);
  assert.ok(c && c.f > 0.1 && c.f < 0.5);
  assert.equal(W.plume.sweep(g, p, h, map, 0.105, 0.009, 0.114), null);
  assert.equal(W.plume.sweep(g, p, h, map, 0, 0.009, 0.114), null);
  assert.equal(W.plume.incoming(g).i, 0);
  h.x = -1.11;
  assert.equal(W.plume.incoming(g), null);
  W.interrupt(g, e);
  e.cool = 8;
  wait(g, 2.1);
  assert.equal(g.practice.fan.total, 1);
  assert.equal(g.shots.length, 0);
});

test("the owl circles before locking, and the shield hint predicts the player's chosen bearing", () => {
  for (const waitForCommit of [false, true]) {
    const g = new F.World(
      F.initial(1),
      () => {},
      () => 0.831,
    );
    g.s.wins = [1, 1, 0];
    assert(D.practice(g, 2, 4));
    const e = g.enemies[0],
      hints = new Set();
    let raised = false;
    for (let i = 0; i < 211; i++) {
      if (!raised && (!waitForCommit || e.hunt)) {
        assert(D.guard(g, null, "key"));
        raised = true;
      }
      g.step(1 / 60);
      const shot = W.plume.incoming(g, true);
      if (shot) hints.add(shot.stop);
    }
    assert.deepEqual([...hints], [waitForCommit ? "盾缘" : "漏防"]);
    assert.equal(g.practice.fan.last.lanes[1].result, waitForCommit ? "盾缘截羽" : "漏防");
  }
});

test("a last-frame tap catches teeth or ice at the plate and drops before a later strike", () => {
  // Measured along the centre line at the shield, before torso contact.
  for (const [id, distance, plate] of [
    [1, 5.6, 0.78927],
    [3, 7.65, 1.806],
  ])
    for (const hz of [40, 120])
      for (const lead of [0.455, 0.465]) {
        const { g, h, e, events } = yard(id);
        e.z = -distance;
        h.angle = Math.PI;
        assert(W.begin(g, e));
        wait(g, plate - lead, 1 / hz);
        assert(D.guard(g, e));
        wait(g, lead + 0.115, 1 / hz);
        const result = g.practice.pounces?.last.result ?? g.practice.fan?.last.lanes[1].result;
        const info = JSON.stringify({ id, hz, lead, result });
        assert.equal(events.filter((k) => k === "deflect").length, Number(lead < 0.46), info);
        assert.notEqual(result, "漏防", info);
        assert.equal(g.art.guard, 0);
      }
});

test("dash expiry agrees with the beast drill's actual collision, readout and single riposte", () => {
  const quake = require("../../js/frost/quake");
  for (const id of [1, 2, 3])
    for (const hz of [40, 120])
      for (const lead of [0.415, 0.42, 0.425]) {
        const { g, e, h } = yard(id);
        const d = [5.6, 1.6, 7.65][id - 1];
        e.z = -d;
        assert(W.begin(g, e));
        const p = e.hunt;
        const angle = id === 2 ? 0.68 * Math.PI : Math.PI;
        // At this distance the dash ends within the initial bite.
        // The furnace and ice shot must travel to the landing point.
        const x = 3.96 * Math.sin(angle);
        const z = d + 3.96 * Math.cos(angle);
        const travel = [
          0,
          ((Math.hypot(x, z) - p.inner - quake.half) * p.span) / (p.r - p.inner),
          (z - W.plume.socket(1).d - p.r) / W.plume.speed,
        ][id - 1];
        wait(g, p.time + travel - lead, 1 / hz);
        const hp = h.hp;
        g.direction(Math.sin(angle), Math.cos(angle));
        g.use(4);
        g.direction(0, 0);
        wait(g, 0.52, 1 / hz);
        const record = g.practice;
        const text =
          record.pounces?.last.result ?? record.waves?.last.result ?? record.fan?.last.lanes[1].result;
        const info = JSON.stringify({ id, hz, lead, text });
        assert.equal(text.startsWith("疾步"), lead < 0.42, info);
        assert.equal(g.parries, Number(lead < 0.42), info);
        assert.equal(h.hp < hp, lead >= 0.42, info);
      }
});
