"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = require("../../js/frost/physics");
const I = require("../../js/frost/impact");
const C = require("../../js/frost/catacomb");
const D = require("../../js/frost/delve");
const Cadence = require("../../js/frost/cadence");
const close = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, `${a} not within ${eps} of ${b}`);
function setup(count = 1) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (type, p) => events.push([type, p]),
    () => 0.557,
  );
  assert(g.enter(0));
  g.intro = 0;
  const h = g.h;
  Object.assign(h, { x: 0, z: 2, angle: Math.PI });
  const ref = g.enemies[0];
  const units = (g.enemies = Array.from({ length: count }, (_, i) => ({
    ...ref,
    x: 0,
    z: -i * 0.921,
    hp: 1e4,
    max: 1e4,
    kind: 0,
    stun: 0,
    cool: 9,
    angle: 0,
  })));
  const hits = () => events.filter(([t]) => t === "collision").map(([, p]) => p);
  return { g, h, units, e: units[0], b: units[1], hits, events };
}
test("a glancing blow slides along the wall, loses energy and rebounds once, without damage procs", () => {
  const { g, e, hits } = setup();
  Object.assign(e, { x: 10.681, z: 0, knockX: 7.8, knockZ: -4 });
  const report = JSON.stringify(g.tally);
  P.advance(g, 0.021);
  assert(e.knockX < 0 && e.knockZ < 0);
  assert(e.x < 10.7 && e.z < -0.025);
  assert(Math.hypot(e.knockX, e.knockZ) < 4.2);
  assert(e.stun > 0.075);
  assert.equal(hits()[0].material, "wood");
  assert(hits()[0].block);
  for (let i = 0; i < 15; i++) g.step(0.01);
  assert.equal(hits().length, 1);
  assert.equal(e.hp, e.max);
  assert.equal(g.kinetics.walls, 1);
  assert.equal(JSON.stringify(g.tally), report);
});
test("knockback chains through adjacent soldiers and neither borrows nor creates hit credit", () => {
  const { g, units, e, b, hits, events } = setup(3);
  e.strain = I.limit(e) - 0.1;
  g.hit(e, 10, "blade");
  assert(e.knockZ < -7);
  const ledger = JSON.stringify(g.tally);
  P.advance(g, 0.061);
  assert(b.z < -0.99 && units[2].z < -1.912);
  assert(units[2].knockZ < -1.01);
  assert.equal(b.hp, b.max);
  assert.equal(units[2].hp, units[2].max);
  assert.equal(g.kinetics.clashes, 2);
  assert.equal(hits().length, 2);
  assert.equal(hits()[0].block, false);
  assert.equal(events.filter(([t]) => t === "contact").length, 1);
  assert.equal(JSON.stringify(g.tally), ledger);
});
test("impulses conserve momentum, lighter casters slide further, anchors and committed bosses do not", () => {
  function transfer(vars) {
    const { g, e, b } = setup(2);
    b.z = -0.7;
    Object.assign(b, vars);
    e.knockZ = -7;
    P.separate(g, e, b, 0.025);
    return { e, b, z: (e.knockZ || 0) * P.profile(g, e)[1] + (b.knockZ || 0) * P.profile(g, b)[1] };
  }
  const light = transfer({ kind: 1 }),
    heavy = transfer({ elite: 1 });
  close(light.z, -7);
  close(heavy.z, -7);
  assert(light.b.knockZ < heavy.b.knockZ);
  for (const fix of [{ kind: 2 }, { anchor: true }, { deep: 3 }, { shield: true }, { order: {} }]) {
    const { e, b } = transfer(fix);
    assert.equal(b.z, -0.7);
    assert(!b.knockZ && e.knockZ > 0);
  }
});
test("two spawned bodies separate without inventing an impact, a dodge can pass through", () => {
  const { e, b, g, h, hits } = setup(2);
  b.z = e.z;
  Object.assign(h, { dash: 0.15, x: e.x, z: e.z });
  for (let i = 0; i < 20; i++) P.settle(g, 0.022);
  close(h.x, 0);
  close(h.z, 0);
  assert(Math.hypot(e.x - b.x, e.z - b.z) > 0.876);
  assert.equal(hits().length, 0);
});
test("running past the first guard glances off a shoulder without reversing the guard in one frame", () => {
  for (const pace of [[1 / 30], [1 / 120], [0.014, 0.064, 0.01, 0.048]]) {
    for (const click of [false, true]) {
      const g = new F.World(F.initial(0), () => {}, () => 0.557);
      assert(g.enter(0));
      const h = g.h, e = g.enemies[0], view = { game: g, hold: 0 };
      const yaw = Math.atan2(e.x - h.x, e.z - h.z);
      const x = Math.sin(yaw), z = Math.cos(yaw);
      if (click) g.click({ x: e.x + 1.8 * x, z: e.z + 1.8 * z });
      else g.direction(1, -1);
      let near = Infinity, passed = false;
      for (let i = 0; g.time < 2.2; i++) {
        const angle = e.angle;
        Cadence.run(view, pace[i % pace.length], (dt) => {
          g.step(dt);
          near = Math.min(near, F.distance(h, e));
          if ((h.x - e.x) * x + (h.z - e.z) * z > 0) passed = true;
          return dt;
        });
        const turn = e.angle - angle;
        assert(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 1);
      }
      assert(passed && near < 1 && near >= P.profile(g, h)[4] + P.profile(g, e)[4]);
      assert.equal(g.tally.hits, 0);
    }
  }
});
test("a close wall leaves the inner shoulder open, without dragging a retreat or stopping a dodge", () => {
  for (const sign of [-1, 1]) {
    const { g, h, e, hits } = setup();
    h.x = e.x = sign * 10.12;
    e.kind = 2;
    for (let i = 0; i < 60; i++) {
      P.walk(g, 0, -0.125, 1 / 60);
      P.settle(g, 1 / 60);
      assert(F.distance(h, e) >= P.profile(g, h)[4] + P.profile(g, e)[4]);
      assert(g.combatFloor(h.x, h.z));
    }
    assert(h.z < -1 && Math.abs(h.x) < Math.abs(e.x));
    assert.equal(hits().length, 0);
  }
  const { g, h } = setup();
  h.z = 0.15;
  P.walk(g, 0, 0.09, 1 / 60);
  close(h.x, 0);
  close(h.z, 0.24);
  g.evading = 0.2;
  P.walk(g, 0, -0.47, 1 / 60);
  close(h.x, 0);
  close(h.z, -0.23);
});
test("a guard cannot cross timber and masonry, even through a single long step", () => {
  const { g, h, e, hits } = setup();
  g.home();
  assert(D.camp(g));
  const map = g.delve.map;
  for (const kind of [1, 2]) {
    const column = map.columns.find((c) => c.kind === kind && C.inside(map, c.x - 1.142, c.z));
    assert(column);
    Object.assign(h, { x: column.x - 2.8, z: column.z });
    Object.assign(e, { x: column.x - 1.142, z: column.z, stun: 0, awake: true });
    g.enemies = [e];
    P.clear(e);
    e.knockX = 63;
    P.advance(g, 0.24);
    assert(C.inside(map, e.x, e.z));
    assert(e.x < column.x - 1);
    assert.equal(hits().at(-1).material, kind === 2 ? "wood" : "stone");
    assert.equal(hits().length, kind);
  }
});

test("a dropped plate changes the material of the same shoulder, with independent coverage on the far side", () => {
  const { g, h, e } = setup();
  Object.assign(h, { x: -1.7, z: 1 });
  e.strain = I.limit(e) - 1;
  g.hit(e, 14, "blade");
  const first = e.reaction.hit;
  assert.equal(first.material, "wood");
  assert.equal(first.part, -1);
  e.reaction = null;
  g.hit(e, 14, "blade");
  assert.equal(e.reaction.hit.material, "hide");
  assert(e.reaction.hit.point.elastic < first.point.elastic);
  e.reaction = null;
  h.x = 1.7;
  g.hit(e, 14, "blade");
  assert.equal(e.reaction.hit.material, "wood");
  assert.equal(e.dents, 1);
});
test("contact moves with attack direction and height. Hammer, point and returning blade have distinct impulses", () => {
  const hits = [];
  for (const [skin, combo] of [
    [0, 0],
    [0, 1],
    [2, 2],
    [5, 0],
    [6, 1],
  ]) {
    const { g, e, h } = setup();
    g.s.equip[0].imprint = { ...require("../../js/frost/arsenal").profile(g.s.equip[0]), skin };
    h.combo = combo;
    g.hit(e, 2, "blade");
    hits.push(e.reaction.hit.point);
    assert(h.grip.force > 0);
    I.decay(h, 0.47);
    assert(!h.grip);
  }
  assert(hits[0].x * hits[1].x < 0);
  assert(hits[2].drop && hits[2].y > hits[1].y && hits[2].speed > hits[0].speed);
  assert(hits[3].thrust && hits[3].arm === 5);
  assert(hits[4].across && hits[4].arm === 6);
});
test("an unwalled shove and damped trunk spring have the same position at 30, 60 and 144 Hz", () => {
  const runs = [30, 60, 144].map((hz) => {
    const { e, g } = setup();
    Object.assign(e, { knockX: 4.82, knockZ: -3.89 });
    P.kick(e, 1.12, 1.72, 0.48, -0.27, 1.373);
    for (let i = 0; i < hz / 6; i++) {
      P.advance(g, 1 / hz);
      I.decay(e, 1 / hz);
    }
    return [e.x, e.z, e.flex.x, e.flex.y, e.flex.z, e.flex.r];
  });
  runs[0].forEach((x, i) => {
    close(runs[1][i], x);
    close(runs[2][i], x);
  });
});
test("physical blows nudge a knight, an invulnerable dodge ignores the impulse, town clears it", () => {
  const { g, h, e } = setup();
  g.hurt(18, e, "claw");
  assert(h.knockZ > 0);
  P.advance(g, 0.04);
  assert(h.z > 2);
  P.clear(h);
  h.inv = 0.4;
  g.hurt(18, e, "claw");
  assert(!h.knockZ && !h.flex);
  g.home();
  assert(!g.h.knockZ && !g.h.grip);
  assert.deepEqual(g.kinetics, { walls: 0, clashes: 0 });
});

const Dueling = require("../../js/frost/fencing");
const A = require("../../js/frost/arsenal");
function yard(id = 0) {
  const f = setup();
  const { g } = f;
  g.home();
  A.refit(g, 0, id, 1);
  assert(Dueling.practice(g, 0, 5));
  return { ...f, h: g.h, e: g.enemies[0], b: g.enemies[1] };
}
test("the impact drill demonstrates one chain, one wall bounce and one hit from fresh equipment at every tested rate", () => {
  for (const hz of [30, 60, 75, 120, 144]) {
    const { g, hits, e, b, events } = yard();
    assert(P.training(g));
    const saved = JSON.stringify(g.s);
    g.use(0);
    for (let i = 0; i < hz; i++) g.step(1 / hz);
    assert.equal(g.tally.hits, 1);
    assert.equal(b.hp, b.max);
    assert.equal(e.dents, 1);
    assert.equal(g.kinetics.latest, "wood");
    assert.equal(events.filter(([type]) => type === "obstacle").length, 0, "forward attack clipped a post");
    assert.deepEqual(
      hits().map((p) => p.block),
      [false, true],
    );
    assert(Dueling.practice(g, 0, 5, true));
    assert.equal(g.kinetics.clashes + g.kinetics.walls, 0);
    assert.equal(g.tally.hits, 0);
    assert.equal(JSON.stringify(g.s), saved);
  }
});
test("a swept blade, a shot, a spell and a dash cannot cross a practice fixture", () => {
  for (const skin of [0, 1, 2, 3, 4, 5, 6]) {
    const { g, h, e, events } = yard(skin);
    const target = skin % 2 ? P.yard[2] : P.yard[1];
    g.enemies = [e];
    Object.assign(h, { x: target.x, z: target.z + 1.41, angle: Math.PI });
    Object.assign(e, { x: target.x, z: target.z - 1.374 });
    assert(!g.clearSight(h, e));
    const probe = P.obstacle(g, h, e);
    close(probe.z, target.z + target.d + 0.029);
    assert.equal(probe.material, target.material);
    g.hit(e, 123, "frost");
    assert.equal(e.hp, e.max);
    g.use(0, e);
    for (let i = 0; i < 60; i++) g.step(1 / 90);
    assert.equal(g.tally.hits, 0);
    const collisions = events.filter(([type]) => type === "obstacle");
    assert.equal(collisions.length, 1, "weapon " + skin);
    assert.equal(collisions[0][1].material, target.material);
    g.move = { x: 0, z: -1 };
    g.use(4);
    g.step(0.22);
    assert(g.combatFloor(h.x, h.z));
    assert(h.z > target.z);
  }
});

test("an explicit fixture order approaches the right target with each of seven weapons", () => {
  for (let i = 0; i < 7; i++) {
    for (const b of P.yard.slice(1)) {
      const { g, events } = yard(i);
      g.click(b);
      for (let j = 0; j < 172; j++) g.step(1 / 60);
      assert.equal(g.kinetics.latest, b.material);
      assert.equal(g.target, null);
      assert.equal(events.filter(([type]) => type === "obstacle").length, 1);
      assert.equal(g.tally.hits, 0);
    }
  }
});

test("lethal force moves only a visual remnant, loses lift to gravity, and braces against a solid wall", () => {
  for (const edge of [false, true]) {
    const { g, h, e } = setup();
    Object.assign(h, { x: 0, z: edge ? -8.19 : 2.19, combo: 2 });
    if (edge) e.z = -10.38;
    const anchor = { x: e.x, z: e.z };
    g.hit(e, 1e6, "blade");
    const track = P.fall(g, e);
    assert(track);
    const at = (t) => {
      const pose = {};
      P.tumble(track, t, pose);
      return pose;
    };
    const early = at(0.11),
      end = at(0.62),
      again = at(0.11);
    assert(early.height >= 0 && end.height < 0.0001);
    assert(end.z < anchor.z);
    assert(end.z > -10.7);
    if (edge) assert(end.pressure > 0.82);
    else assert.equal(end.pressure, 0);
    for (let j = 0; j < 90; j++) {
      const q = at(j / 90);
      assert(g.combatFloor(q.x, q.z) && Number.isFinite(q.angle));
    }
    assert.deepEqual(early, again);
    assert.equal(g.tally.hits, 1);
    assert.deepEqual({ x: e.x, z: e.z }, anchor);
    assert.equal(P.fall(g, { ...e, kind: 2 }), null);
  }
});

test("a grazing missile and a glancing shoulder pick the same fixture face and material", () => {
  const { g, h, e, hits } = setup();
  g.home();
  assert(D.camp(g));
  const map = g.delve.map;
  g.enemies = [e];
  for (const [kind, expected] of Object.entries({
    trade: "wood",
    prison: "plate",
    vault: "bronze",
    font: "stone",
    sluice: "bronze",
    offering: "bronze",
    memoir: "wood",
  })) {
    const q = map.rooms.find((r) => r.kind === kind).fixture;
    const start = { x: q.x, z: q.z + 1.681 };
    const end = { x: q.x, z: q.z + 0.824 };
    // Neither endpoint enters the furnishing.
    assert(C.inside(map, end.x, end.z, 0));
    assert.equal(P.obstacle(g, start, end, 0.057), null);
    const contact = P.obstacle(g, start, end, 0.071);
    assert.equal(contact.material, expected);
    close(contact.z, q.z + 0.758);
    assert.equal(C.index(contact.x, contact.z), q.base);
    Object.assign(h, { x: q.x, z: q.z + 4.231 });
    Object.assign(e, start, { awake: true, stun: 0 });
    P.clear(e);
    const n = hits().length;
    e.knockZ = -29;
    e.knockX = 5;
    P.advance(g, 0.052);
    assert.equal(hits().length, n + 1);
    const p = hits().at(-1);
    assert.equal(p.material, expected);
    close(p.z, q.z + 0.758);
    assert(e.z >= q.z + 0.76 + P.profile(g, e)[0] * 0.873);
    assert(e.x > q.x + 0.081 && e.knockX > 0 && e.knockZ > 0);
    assert(e.stun > 0 && C.inside(map, e.x, e.z));
  }
});
test("swept contacts respect both edges of the portcullis until unlock, never sparking on empty canal cells", () => {
  const { g } = setup();
  g.home();
  D.camp(g);
  const map = g.delve.map;
  for (const [i, id] of map.door.entries()) {
    const q = C.point(id);
    const edge = { x: q.x + 0.738 * (i - 1), z: q.z + 1.577 };
    assert.equal(P.obstacle(g, edge, { ...edge, z: q.z + 0.763 }).material, "bronze");
  }
  C.unlock(map);
  for (const id of map.door) {
    const q = C.point(id);
    assert.equal(P.obstacle(g, { x: q.x, z: q.z + 1.572 }, q), null);
  }
  const index = map.tiles.findIndex((v, i) => v && !map.blocks[i] && !map.tiles[i - 1]);
  assert(index > 0);
  assert.equal(P.obstacle(g, C.point(index), C.point(index - 1)), null);
});

test("animal spines turn with the body and walking can slide along their sides", () => {
  for (const [animal, nose, back, width] of [
    [1, 0.917, 0.369, 0.501],
    [2, 0.539, 0.416, 0.638],
    [3, 0.277, 0.096, 0.489],
  ]) {
    for (const yaw of [0, 0.921, Math.PI, -1.893]) {
      const { g, h, e } = setup();
      e.creature = animal;
      e.angle = yaw;
      const z = Math.cos(yaw),
        x = Math.sin(yaw),
        sum = width + P.profile(g, h)[0];
      const check = (dx, dz, distance, n) => {
        h.x = dx * 2.41;
        h.z = dz * 2.41;
        for (let i = 0; i < n; i++) P.stride(g, (-dx * 2.35) / n, (-dz * 2.35) / n);
        close(h.x, dx * distance, 0.0001);
        close(h.z, dz * distance, 0.0001);
        close(P.distanceToBody(h, e), sum, 0.0001);
      };
      check(x, z, sum + nose, 1);
      check(x, z, sum + nose, 30);
      check(-x, -z, sum + back, 1);
      check(z, -x, sum, 1);
      // Approach at an angle. The normal motion stops, tangent remains.
      P.stride(g, 0.195 * x - 0.21 * z, 0.195 * z + 0.21 * x);
      close(P.distanceToBody(h, e), sum, 0.001);
      assert(h.x * x + h.z * z > 0.162);
    }
  }
});

test("walking into a planted press arrests both soles, leaving a safe shelf and letting lateral motion through", () => {
  const Q = require("../../js/frost/quake");
  const R = Q.hub + P.knightRadius;
  assert(R < 1.08 && R > 0.85);
  for (const n of [1, 12, 60, 197])
    for (const theta of [0, 0.31, 1.762, -2.097]) {
      const { g, h, e } = setup();
      e.creature = 2;
      e.hunt = { id: 2, time: 0.6, max: 1, active: 0 };
      const x = Math.sin(theta),
        z = Math.cos(theta);
      Object.assign(h, { x: 2 * x, z: 2 * z, angle: theta + Math.PI });
      for (let i = 0; i < n; i++) P.walk(g, (-x * 3.73) / n, (-z * 3.73) / n, 0.7 / n);
      close(h.x, x * R, 1e-6);
      close(h.z, z * R, 1e-6);
      const stride = h.walk;
      for (let i = 0; i < 24; i++) P.walk(g, -x * 0.071, -z * 0.071, 1 / 60);
      close(h.walk, stride);
      assert(-h.resistance.x * x - h.resistance.z * z > 0.99);
      P.walk(g, z * 0.273 - x * 0.11, -x * 0.273 - z * 0.11, 0.05);
      assert(h.x * z - h.z * x > 0.24);
      assert(Math.hypot(h.x, h.z) >= R - 0.0001);
      assert(Math.hypot(h.x, h.z) < 1.08);
      for (let i = 0; i < 28; i++) P.walk(g, 0, 0, 1 / 60);
      assert(!h.resistance);
      assert(!h.walk);
    }
});
test("a landing inside a locked press follows the approach out, an incoming knock strikes its bronze band once", () => {
  const Q = require("../../js/frost/quake");
  for (const hz of [12, 30, 60, 144])
    for (const side of [0, 0.827, Math.PI]) {
      for (const impact of [true, false]) {
        const { g, h, e, hits } = setup();
        const x = Math.sin(side),
          z = Math.cos(side);
        e.creature = 2;
        e.hunt = { id: 2, time: 0.629, max: 1.176, active: 0 };
        const d = impact ? 1.098 : 0;
        Object.assign(h, {
          x: d * x,
          z: d * z,
          angle: side + Math.PI,
          knockX: impact ? -x * 8 : 0,
          knockZ: impact ? -z * 8 : 0,
        });
        for (let t = 0; t < 0.25; t += 1 / hz) {
          P.advance(g, 1 / hz);
          P.settle(g, 1 / hz);
        }
        assert.equal(g.tally.taken, 0);
        assert.equal(hits().length, impact ? 1 : 0);
        if (impact) {
          const first = hits()[0];
          close(Math.hypot(first.x, first.z), Q.hub);
          close(first.y, Q.ram(1 - 0.629 / 1.176, 0).gap + 0.066);
          assert.equal(first.material, "bronze");
          assert(first.defender);
          assert(h.x * x + h.z * z >= Q.hub + P.knightRadius);
        } else {
          close(h.x, -x * (Q.hub + P.knightRadius), 0.00001);
          close(h.z, -z * (Q.hub + P.knightRadius), 0.00001);
        }
        close(e.x, 0);
        close(e.z, 0);
      }
    }
});
test("the spine cannot close the spider's inner ring or catch an evading hero", () => {
  for (const key of ["hunt", "dash", "dead", "roll"]) {
    const { g, h, e } = setup();
    e.creature = 2;
    if (key === "hunt") e.hunt = { id: 2, time: 0.6 };
    if (key === "dash") h.dash = 0.1;
    if (key === "dead") e.hp = 0;
    if (key === "roll") g.evading = 0.2;
    P.stride(g, 0, -1.03);
    close(h.z, 0.97);
  }
});

test("a blow arriving at a long animal's head transfers momentum before its centre touches", () => {
  const { g, e, b, hits, h } = setup(2);
  h.x = 5;
  Object.assign(e, { x: 0, z: 0, angle: 0, creature: 1 });
  Object.assign(b, { x: 0, z: 1.84, angle: Math.PI, knockZ: -6 });
  assert.equal(hits().length, 0);
  P.separate(g, e, b, 0.002);
  assert(e.knockZ < 0);
  assert(b.knockZ > -6);
  assert.equal(hits().length, 1);
  assert(hits()[0].z > 1.35 && hits()[0].z < 1.46);
});

test("two finite spines separate symmetrically at the ends and on a flank", () => {
  for (const [x, z, a] of [
    [0, 2.51, Math.PI],
    [0.953, 0, 0],
    [1.26, 0.493, -Math.PI / 2],
    [0, 1.459, 0],
  ]) {
    function solve(reverse) {
      const { g, e, b } = setup(2);
      Object.assign(e, { creature: 1, x: 0, z: 0, angle: 0 });
      Object.assign(b, { creature: 2, x, z, angle: a });
      for (let i = 0; i < 28; i++) P.separate(g, reverse ? b : e, reverse ? e : b, 1 / 60, true);
      assert(Math.hypot(e.x, e.z) > 0.023);
      close(e.x * 0.941 + (b.x - x) * 1.384, 0, 0.0001);
      close(e.z * 0.941 + (b.z - z) * 1.384, 0, 0.0001);
      return e;
    }
    const p = solve(false),
      q = solve(true);
    close(p.x, q.x, 0.001);
    close(p.z, q.z, 0.001);
  }
});
