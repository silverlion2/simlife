"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal"),
  C = require("../../js/frost/civic");
const restore = (s) => F.load(JSON.stringify(s), s.time);
function scenario(mode = 0, weapon = 0) {
  const s = F.initial(0),
    events = [];
  const g = new F.World(
    s,
    (name, data) => events.push([name, data]),
    () => 0.5,
  );
  s.equip[0].imprint = A.profile(s.equip[0]);
  s.equip[0].imprint.skin = weapon;
  assert.equal(g.art.valor, D.cost);
  assert(D.practice(g, 0, mode));
  assert.equal(g.art.valor, 100);
  g.art.valor = D.cost;
  return { s, g, events, e: g.enemies[0], h: g.h, a: g.art };
}
function wait(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 100); i++) g.step(0.01);
}
const talent = (s, i, id) => {
  s.talents[i] = 5;
  s.discipline.path[i] = id;
};
test("early guard counters, late guard reduces, rear attacks and ground effects go through", () => {
  for (const type of ["front", "late", "rear", "ground", "expired"]) {
    const { g, h, e, a } = scenario();
    const hp = h.hp,
      before = e.hp;
    assert(D.guard(g));
    assert(!D.guard(g));
    if (type === "expired") wait(g, 0.47);
    if (type === "late") wait(g, 0.24);
    if (type === "rear") e.z = h.z + 1;
    g.hurt(30, e, type === "ground" ? "spell" : "claw");
    assert.equal(a.parried, type === "front" ? 1 : 0);
    if (type === "front") {
      assert.equal(h.hp, hp);
      assert(e.hp < before && e.stun > 0);
      assert.equal(a.valor, D.cost + 28);
      assert.equal(g.riposte, 1.8);
    } else if (type === "late") {
      assert.equal(hp - h.hp, 10);
      assert.equal(e.hp, before);
    } else assert.equal(hp - h.hp, 30);
  }
});
test("a committed magic bolt can be returned to its original caster", () => {
  const { g, e, h } = scenario();
  g.fire(e, 0, 8);
  g.shots[0].z = h.z - 0.72;
  const hp = h.hp,
    max = e.hp;
  assert(D.guard(g));
  wait(g, 0.01);
  assert.equal(hp, h.hp);
  assert(e.hp < max);
  assert.equal(g.shots.length, 0);
  assert.equal(g.art.parried, 1);
  assert.equal(g.tally.blocked, 1);
});
test("weapon shapes match their charge, do not hit outside and pay once even on automatic release", () => {
  for (let w = 0; w < 3; w++) {
    const { g, e, a, h } = scenario(1, w);
    assert(D.wind(g));
    assert(!D.wind(g));
    assert(!D.guard(g));
    const before = D.shape(g);
    assert.equal(before.charge, 0);
    assert.equal(before.id, w);
    wait(g, 0.29);
    const p = D.shape(g);
    assert(p.charge > 0 && p.charge < 1);
    assert(D.covers(p, e));
    assert(!D.covers(p, { x: 10, z: 0 }));
    assert.equal(D.covers(p, { x: h.x, z: h.z + 1 }), w === 1 || (w === 2 && p.r >= 3.26));
    const [_, second, third] = g.enemies;
    second.x = 0;
    second.z = -5.5;
    third.x = 0;
    third.z = 5.88;
    wait(g, 1.1);
    assert.equal(a.valor, 0);
    assert.equal(a.strikes, 1);
    assert(!D.release(g) && !D.wind(g));
    assert.equal(a.held, false);
    assert(e.hp < e.max);
    assert.equal(second.hp < second.max, w === 0);
    assert.equal(third.hp < third.max, w === 1);
    if (w === 1) assert.equal(g.tally.hits, 4);
    if (w === 2) assert(g.breaks > 0);
  }
});
test("canceling a wind-up, a dodge and returning to the port leave no latent charge", () => {
  const { g, a, h } = scenario();
  assert(D.wind(g));
  wait(g, 0.3);
  D.cancel(g);
  assert(!D.release(g));
  assert.equal(a.valor, D.cost);
  assert(D.wind(g));
  g.use(4);
  assert(h.dash > 0);
  assert(!a.held);
  wait(g, 0.45);
  assert(D.wind(g));
  g.home();
  assert(!D.release(g));
  assert(!D.wind(g));
  assert(!D.guard(g));
  assert.equal(g.art.strikes, 0);
});
test("each blade branch changes an actual attack", () => {
  const { g, s, h, e } = scenario(1);
  talent(s, 0, 1);
  g.combo = 1;
  h.combo = 1;
  g.use(0);
  assert(!e.scorch);
  wait(g, 0.22);
  assert(e.scorch);
  const other = g.enemies[1];
  other.x = 0;
  other.z = h.z + 1.8;
  h.cd[0] = 0;
  const before = other.hp;
  g.lock = e;
  g.use(0);
  wait(g, 0.22);
  assert.equal(other.hp, before);
  talent(s, 0, 2);
  h.cd[0] = 0;
  g.use(0);
  wait(g, 0.22);
  assert(other.hp < before);
  talent(s, 0, 3);
  h.hp = 45;
  e.hp = e.max * 0.25;
  h.cd[0] = 0;
  g.use(0);
  wait(g, 0.22);
  assert(h.hp > 45);
});
test("ice ward expires, suction moves enemies and a second frost pulse follows the caster", () => {
  const { g, h, e, s, a } = scenario();
  talent(s, 1, 1);
  g.use(1);
  assert(a.barrier > 0);
  let hp = h.hp;
  g.hurt(2);
  assert.equal(h.hp, hp);
  assert.equal(g.tally.absorbed, 2);
  wait(g, 6.02);
  assert.equal(a.barrier, 0);
  talent(s, 1, 3);
  g.use(1);
  const before = e.hp;
  wait(g, 1.02);
  assert(e.hp < before);
  assert.equal(g.tally.dealt[2], e.max - e.hp);
  const b = scenario(2);
  talent(b.s, 1, 2);
  b.e.z = -2;
  b.g.use(1);
  wait(b.g, 0.23);
  assert(b.e.z > 0.98);
});
test("three meteor paths, including afterburn keyed to fire, are deterministic and cancel on home", () => {
  for (let id = 1; id <= 3; id++) {
    const { g, e, s, a } = scenario();
    talent(s, 2, id);
    g.use(2, { x: e.x - 0.53, z: e.z });
    const first = e.hp;
    assert.equal(a.follow.length, [4, 3, 0][id - 1]);
    assert.equal(g.cooldown(2), id === 3 ? 6.25 : 5);
    wait(g, 2.1);
    assert.equal(a.follow.length, 0);
    if (id === 1) assert(e.hp < first);
    if (id === 3) assert(g.breaks > 0);
    assert.equal(g.tally.dealt[1], e.max - e.hp);
    g.home();
    assert(!g.art.follow.length);
  }
});
test("chain return, discharge and concentrated strike have distinct damage and mana effects", () => {
  for (let id = 1; id <= 3; id++) {
    const { g, h, e, a, s } = scenario(1);
    talent(s, 3, id);
    g.use(3);
    const before = g.tally.dealt[3];
    if (id === 1) {
      assert.equal(h.mp, 87);
      assert.equal(g.tally.hits, 3);
    }
    if (id === 2) {
      assert(e.mark > 0);
      g.use(0);
      assert(!a.marks);
      wait(g, 0.22);
      assert(a.marks > 0);
      assert(g.tally.dealt[3] > before);
      assert(!e.mark);
    }
    if (id === 3) {
      assert.equal(g.tally.hits, 2);
      wait(g, 0.37);
      assert.equal(g.tally.hits, 3);
      assert(g.tally.dealt[3] > before);
    }
  }
});
test("skill points, mutually exclusive branches, high level mastery and refund survive load", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const old = structuredClone(s);
  delete old.discipline;
  assert.deepEqual(restore(old), s);
  assert(!D.select(g, 0, 1));
  assert(D.advance(g, 0));
  assert(!D.advance(g, 1));
  assert(D.select(g, 0, 1));
  assert(!D.select(g, 0, 2));
  assert(!D.select(g, 4, 1));
  s.points = 28;
  for (let i = 1; i < 26; i++) assert(D.advance(g, 0));
  assert(!D.advance(g, 0));
  assert(D.select(g, 0, 3));
  assert.equal(D.refund(s), 26);
  assert.deepEqual(restore(s), s);
  assert(D.reset(g));
  assert.equal(s.points, 29);
  assert.equal(s.stock[4], 35);
  assert(!D.reset(g));
  assert.equal(s.stock[4], 35);
  for (const alter of [
    (d) => (d.path[0] = 1),
    (d) => (d.master[2] = 1),
    (d) => d.master.push(0),
    (d) => (d.version = null),
    (d) => (d.path = null),
  ]) {
    const b = structuredClone(s);
    alter(b.discipline);
    assert.throws(() => restore(b), /存档/);
  }
});
test("the yard has no drops, win credit or food cost even if its target or knight is defeated", () => {
  const g = new F.World(
      F.initial(0),
      () => {},
      () => 0.5,
    ),
    s = g.s;
  assert(C.found(g));
  assert(C.pack(g, 0));
  const hp = g.attributes.hp;
  const start = JSON.stringify(s);
  assert(!D.practice(g, 0, 3));
  assert(!D.practice(g, 2, 0));
  assert(D.practice(g, 0, 1));
  assert.equal(g.attributes.hp, hp);
  assert(!D.practice(g, 0, 1));
  assert(!D.reset(g));
  for (const e of g.enemies) g.hit(e, 999999);
  g.hurt(1e6);
  g.finish(true);
  wait(g, 0.54);
  assert.equal(g.result, null);
  assert.equal(g.h.hp, hp);
  assert.equal(g.practice.downs, 3);
  assert.equal(g.practice.resets, 1);
  assert.equal(D.score(g).total, 750000);
  assert.equal(JSON.stringify(s), start);
  assert(D.practice(g, 0, 2, true));
  assert.equal(D.score(g).total, 0);
  g.advance(s.time + 21000);
  assert.equal(s.laps, 2);
  assert.equal(s.company.loot[0], 2);
  g.home();
  assert.equal(g.practice, null);
  assert.equal(s.civic.packed, 0);
  assert(g.enter(0));
  assert.equal(s.civic.packed, -1);
});
test("the tooltips sample the real blade penalty and mastery, and boss drills reset in enrage", () => {
  const { g, s } = scenario();
  g.home();
  s.wins[0] = 1;
  s.saga.ship = 1;
  assert(D.practice(g, 0, 3));
  const e = g.enemies[0];
  assert.equal(g.charge, 2);
  assert(e.hp / e.max < F.enrageAt);
  g.hit(e, 1e7);
  assert.equal(e.hp / e.max, 0.4);
  g.home();
  const before = A.estimate(g.attributes, 8).dps;
  s.talents[0] = 8;
  assert(D.select(g, 0, 2));
  const sweep = A.estimate(g.attributes, D.preview(s)).dps;
  assert(sweep < before);
  s.discipline.master[0] = 18;
  assert(A.estimate(g.attributes, D.preview(s)).dps > before);
});

test("the moving edge hits once in cut order in one large step or several tiny ones", () => {
  const M = require("../../js/frost/melee");
  for (const size of [0.005, 0.017, 0.2])
    for (const reverse of [false, true]) {
      const { g, h, a, events } = scenario(1);
      const e = g.enemies;
      const [center, left, right] = e;
      h.x = h.z = h.angle = 0;
      Object.assign(center, { x: 0, z: 1.6 });
      Object.assign(left, { x: -1.67, z: 0.6 });
      Object.assign(right, { x: 1.67, z: 0.6 });
      if (reverse) {
        g.combo = 0.55;
        h.combo = 0;
      }
      g.lock = center;
      g.use(0);
      assert(a.cut);
      assert.equal(g.tally.hits, 0);
      assert.equal(M.sample(a.cut, a.cut.wind).arc, reverse ? -0 : 0);
      for (let i = 0; i < Math.ceil(0.5 / size); i++) M.step(g, size);
      assert(!a.cut);
      assert.deepEqual(
        events.filter(([type]) => type === "hit").map(([, p]) => e.indexOf(p.unit)),
        reverse ? [2, 0, 1] : [1, 0, 2],
      );
    }
});
test("reach, empty space, obstructions, facing and impact time use current target positions", () => {
  const M = require("../../js/frost/melee");
  const delays = [];
  for (let id = 0; id < 3; id++) {
    const { g, h, e, a } = scenario(0, id);
    const before = e.hp;
    a.valor = 0;
    h.mp = 1;
    g.use(0);
    const { wind } = a.cut;
    delays.push(wind);
    M.step(g, wind - 0.001);
    assert.equal(e.hp, before);
    assert.equal(a.valor, 0);
    assert.equal(h.mp, 1);
    M.step(g, 0.001);
    assert(e.hp < before && a.valor > 0 && h.mp === 7);
  }
  assert(delays[0] < delays[1] && delays[1] < delays[2]);
  for (const reason of ["far", "back", "wall", "ward", "hidden", "late", "near"]) {
    const { g, h, e, a } = scenario();
    a.valor = 0;
    h.mp = 1;
    let rolls = 0;
    g.random = () => {
      rolls++;
      return 0.8;
    };
    g.use(0);
    if (reason === "far" || reason === "late") e.z = h.z - 3.2;
    if (reason === "back") e.z = h.z + 1;
    if (reason === "wall") {
      g.trail = {};
      g.combatFloor = (x, z) => Math.abs(z - 1.45) > 0.16;
    }
    if (reason === "ward") e.shield = true;
    if (reason === "hidden") g.enemies = [];
    if (reason === "near") e.z = h.z - 3.13;
    M.step(g, a.cut.wind + 0.001);
    if (reason === "late") e.z = h.z - 1;
    M.step(g, 0.6);
    assert.equal(rolls, reason === "near" ? 2 : 0, reason);
    assert.equal(a.valor > 0, reason === "near");
    assert.equal(h.mp, reason === "near" ? 7 : 1);
  }
});
test("guard, dodge, charge, new wave and town cancel a winding blow before it lands", () => {
  for (const how of ["guard", "roll", "wind", "home", "spawn"]) {
    const { g, e, h, a } = scenario();
    g.use(0);
    assert(a.cut);
    if (how === "guard") assert(D.guard(g));
    if (how === "roll") g.use(4);
    if (how === "wind") assert(D.wind(g));
    if (how === "home") g.home();
    if (how === "spawn") {
      g.enemies = [];
      g.spawn();
    }
    wait(g, 0.25);
    assert(!g.art.cut, how);
    assert.equal(e.hp, e.max);
    assert.equal(g.tally.hits, 0);
    if (how !== "home") assert(h.cd[0] > 0);
  }
});

test("committed misses land once on a real floor with no extra damage rolls, even over a single long frame", () => {
  const M = require("../../js/frost/melee");
  for (const id of [0, 1, 2, 5, 6]) {
    for (const dt of [1 / 180, 0.02, 0.791]) {
      const { g, h, a, events } = scenario(0, id);
      Object.assign(h, { x: 0, z: 0, angle: 0, combo: 2 });
      g.enemies.forEach((e) => {
        e.x = -2.8;
        e.z = -4;
      });
      let rolls = 0;
      g.random = () => {
        rolls++;
        return 0.5;
      };
      h.cd[0] = 0.41;
      M.start(g, id, 110);
      const c = a.cut;
      while (a.cut) M.step(g, dt);
      const hits = events.filter(([type]) => type === "groundStrike");
      assert.equal(hits.length, id === 6 ? 0 : 1);
      assert.equal(rolls, 0);
      assert.equal(g.tally.hits, 0);
      if (id === 6) continue;
      const p = hits[0][1];
      assert.equal(c.landed.at, c.wind + c.half);
      assert(p.z > 1.8 && p.force > 0.2 && p.point.arm === id && p.ground);
      assert(!c.bite && !c.wall && h.grip?.drop);
      const pose = (t) => (id === 5 ? require("../../js/frost/techniques").sample(c, 0, t) : M.sample(c, t));
      assert(pose(c.landed.at + 0.063).y > pose(c.landed.at).y);
    }
  }
});
test("a real hit, a blocked stroke, a horizontal sweep and the edge of the arena never duplicate a ground contact", () => {
  const M = require("../../js/frost/melee");
  for (const why of ["enemy", "fixture", "wide", "edge", "interrupted"]) {
    const { g, h, events, e } = scenario(0, 2);
    Object.assign(h, { x: 0, z: why === "edge" ? 10 : 0, angle: 0, combo: 2 });
    Object.assign(e, { x: 0, z: why === "enemy" ? 1.6 : -4 });
    h.cd[0] = 0.41;
    M.start(g, 2, 15);
    if (why === "wide") g.art.cut.wide = true;
    if (why === "fixture") g.art.cut.wall = 0.03;
    if (why === "interrupted") M.interrupt(g);
    M.step(g, 0.761);
    assert(!events.some(([name]) => name === "groundStrike"), why);
    if (why === "enemy") assert(events.some(([name]) => name === "hit"));
  }
});

test("the guard carries the angle, mount, mass and room between bodies into one reaction", () => {
  for (const id of [0, 1, 2, 3, 4, 5, 6]) {
    for (const side of [-1, 1]) {
      const { g, h, e, events, s, a } = scenario(0, id);
      const heading = side * 2.79,
        impact = heading + 0.93 * side;
      Object.assign(e, { x: h.x + Math.sin(impact) * 1.26, z: h.z + Math.cos(impact) * 1.26 });
      s.equip[9] = A.styled(s.equip[9], id % 3, 0);
      const before = JSON.stringify(s.equip);
      assert(D.guard(g, { x: h.x + Math.sin(heading), z: h.z + Math.cos(heading) }));
      g.hurt(32, e, "claw");
      const hit = events.find(([type]) => type === "deflect")[1];
      const { block } = hit;
      assert.equal(block.strong, true);
      assert.equal(block.missile, false);
      assert(Math.abs(block.angle - 0.93 * side) < 1e-6);
      assert(block.load > 0);
      assert.equal(block.space, 0.782, "shield cannot fold into the chest");
      const mount = { x: h.x + Math.sin(impact) * 1.47, z: h.z + Math.cos(impact) * 1.47, kind: 0 };
      const next = D.incomingGuard({ ...g, art: { guard: D.brace } }, mount);
      assert(Math.abs(next.space - (1.47 - 0.449 * 1.09)) < 1e-7);
      assert.equal(block.shield, id % 3);
      assert.equal(block.id, id);
      assert.equal(D.pose(g).action.block, block);
      assert.equal(JSON.stringify(s.equip), before);
      assert.equal(D.pose(g).action.recoil, 1);
      D.step(g, 0.238);
      assert.equal(a.block, null);
      assert(!D.pose(g).action);
    }
  }
});
test("a parried shot cannot stun or zap a shooter who stepped behind the training wall", () => {
  const { g, h, e, events } = scenario(5);
  Object.assign(h, { x: 0, z: 1.2 });
  Object.assign(e, { x: 0, z: -3.3, hp: 1278, stun: 0 });
  const life = h.hp;
  assert(D.guard(g, e));
  g.hurt(18, { x: 0, z: 0.31 }, "missile", e);
  assert.equal(h.hp, life);
  assert.equal(g.art.parried, 1);
  assert.equal(e.hp, 1278);
  assert.equal(e.stun, 0);
  assert(!events.some(([type]) => type === "bolt"));
  assert(events.find(([type]) => type === "deflect")[1].block.missile);
});

test("a fresh solo pass retains the chosen armour, sight and stance but clears motion and score", () => {
  const { s, g } = scenario(0, 5);
  const saved = JSON.stringify(s);
  assert(D.practice(g, 0, 0, true));
  g.lock = g.enemies[0];
  assert.equal(g.practice.dummy, 0);
  for (const n of [-1, 3, 0.5, NaN, "1", 0]) assert(!D.switchTarget(g, n));
  assert(D.switchTarget(g, 1));
  const e = g.enemies[0];
  assert.equal(g.lock, e);
  assert(!g.sight);
  assert(!e.elite);
  assert(!D.switchTarget(g, 1));
  g.intro = 0;
  g.use(0, e);
  wait(g, 0.82);
  assert(g.practice.displacement.distance > 0);
  assert(g.tally.hits);
  assert(D.switchTarget(g, 2));
  assert.equal(g.lock, g.enemies[0]);
  assert(g.enemies[0].elite);
  assert.equal(g.tally.hits, 0);
  assert(!g.practice.displacement);
  const reset = g.enemies[0].x;
  g.enemies[0].x += 1;
  assert(D.practice(g, 0, 0, true));
  assert.equal(g.practice.dummy, 2);
  assert(g.enemies[0].elite);
  assert.equal(g.enemies[0].x, reset);
  assert.equal(g.lock, g.enemies[0]);
  g.lock = null;
  g.sight = g.enemies[0];
  assert(D.switchTarget(g, 1));
  assert.equal(g.sight, g.enemies[0]);
  assert(!g.lock);
  wait(g, 2);
  assert(!g.tally.hits);
  assert(D.practice(g, 0, 1, true));
  assert(!D.switchTarget(g, 1));
  assert(!g.practice.dummy);
  g.home();
  assert(!D.switchTarget(g, 2));
  const snapshot = JSON.parse(saved);
  for (const key of ["equip", "bag", "gold", "xp", "wins", "party", "kits"])
    assert.deepEqual(s[key], snapshot[key]);
  assert(!("dummy" in s || "displacement" in s));
});

test("the short halberd chain has real displacement on two masses and can continue at the point", () => {
  const drill = (kind) => {
    const { g, events } = scenario(0, 5);
    if (kind) assert(D.switchTarget(g, kind));
    g.intro = 0;
    const e = g.enemies[0],
      h = g.h;
    const distance = () => Math.hypot(e.x - h.x, e.z - h.z);
    g.lock = e;
    const start = distance();
    for (let i = 0; i < 3; i++) {
      g.use(0, e);
      wait(g, 0.81);
    }
    const contacts = events.filter(([k]) => k === "contact").map(([, p]) => p);
    assert.equal(contacts.length, 3);
    assert(contacts.every((c) => c.pommel));
    const shift = g.practice.displacement;
    if (!kind) {
      assert(!shift);
      assert.equal(distance(), start);
      return null;
    }
    assert.equal(events.filter(([k]) => k === "targetDrift").length, 3);
    assert.equal(shift.speed, 0);
    assert(Math.abs(shift.distance - Math.hypot(e.x - shift.x, e.z - shift.z)) < 1e-9);
    assert(distance() >= 2.81);
    g.use(0, e);
    wait(g, 0.63);
    assert.equal(events.filter(([k]) => k === "halberdTip").length, 1);
    return shift;
  };
  drill(0);
  const light = drill(1),
    heavy = drill(2);
  assert(light.distance > 0.94 && heavy.distance > 0.74);
  assert(light.distance > heavy.distance * 1.22);
  assert(light.initial > heavy.initial * 1.22);
});

test("the yard ruler records net travel after a wall rebound", () => {
  const { g } = scenario(0, 5);
  assert(D.switchTarget(g, 1));
  g.intro = 0;
  const h = g.h,
    e = g.enemies[0];
  Object.assign(h, { x: 0, z: 8.421, angle: 0, combo: 1 });
  Object.assign(e, { x: 0, z: 10.54, angle: Math.PI });
  g.combo = 0.72;
  g.lock = e;
  g.use(0, e);
  wait(g, 0.92);
  const drift = g.practice.displacement;
  assert(g.kinetics.walls > 0);
  assert.equal(drift.speed, 0);
  assert(drift.initial > 11 && drift.distance < 0.27);
  assert(Math.abs(drift.distance - Math.hypot(e.x - drift.x, e.z - drift.z)) < 1e-9);
  const still = drift.distance;
  g.moveBy(e, 0, -0.42);
  wait(g, 0.2);
  assert.equal(drift.distance, still);
});
