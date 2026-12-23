"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const C = require("../../js/frost/catacomb"),
  D = require("../../js/frost/delve"),
  H = require("../../js/frost/hollows"),
  K = require("../../js/frost/fencing"),
  F = require("../../js/frost/model");
function testWorld(id = 0, z = 3.71) {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.332,
  );
  D.camp(g);
  const { map } = g.delve,
    r = map.rooms[C.dock],
    e = H.unit(g.delve, r, id, r.x, r.z, 0);
  g.h.z += z;
  g.h.angle = Math.PI;
  g.delve.stations[C.dock].pack = [e];
  g.delve.stations[C.dock].spawned = true;
  g.enemies = [e];
  return { g, h: g.h, e, d: g.delve };
}
test("every hollow telegraph commits to one angle and the same bounded geometry before contact", () => {
  for (let i = 0; i < 13; i++) {
    const { g, e, h } = testWorld(i < 3 ? i : i < 6 ? 3 : i < 9 ? 4 : 5, 4.21);
    H.begin(g, e, i);
    const o = e.order;
    assert(o.max >= 0.5 && o.marks.length > 0);
    assert(o.marks.every((m) => m.r > 0));
    const copy = structuredClone(o.marks);
    const theta = o.angle;
    h.x += 2.6;
    H.step(g, e, o.max * 0.9);
    assert.deepEqual(o.marks, copy);
    assert.equal(o.angle, theta);
    assert.equal(g.tally.taken, 0);
    H.step(g, e, o.max * 0.11);
    assert(!e.order);
    assert.equal(e.last.id, i);
  }
});
test("a hook can pull an exposed hero, miss a sidestep, or be parried and stun its owner", () => {
  for (const i of [0, 1, 2]) {
    const { g, e, h, d } = testWorld();
    H.begin(g, e, 0);
    const before = h.z;
    if (i === 1) h.x += 1.94;
    if (i === 2) assert(K.guard(g));
    H.step(g, e, 1);
    H.fields(g, 0.3);
    assert.equal(h.z < before - 0.51, i === 0);
    assert.equal(g.tally.taken > 0, i === 0);
    assert.equal(g.art.parried, Number(i === 2));
    assert.equal(e.stun > 0, i === 2);
    assert.equal(!!e.last.caught, i === 0);
    assert.equal(!!e.last.intercept, i !== 1);
    if (i === 2) {
      assert(e.last.intercept.covered);
      assert(e.last.intercept.z < h.z - 0.47);
      const point = { ...e.last.intercept };
      h.z -= 0.61;
      H.step(g, e, 0.081);
      assert.deepEqual(e.last.intercept, point);
    }
    assert(d.map);
  }
});
test("the dark ring is safe inside, overlapping beams damage once and a broken guard cancels a pending cast", () => {
  const { g, e, h } = testWorld(5, 1.88);
  H.begin(g, e, 10);
  H.step(g, e, 1.6);
  assert(!g.tally.taken);
  h.z = e.z + 0.601;
  H.begin(g, e, 11);
  H.step(g, e, 1.6);
  assert.equal(g.tally.taken, 28);
  H.begin(g, e, 11);
  e.strain = 429;
  g.hit(e, 1, "blade");
  assert(e.breach && !e.order);
});
test("a full charge never crosses an unopened sluice, and neither bolts nor spells pierce the closed gate", () => {
  const { g, d, e, h } = testWorld();
  const door = C.point(d.map.door[1]);
  Object.assign(h, { x: door.x, z: door.z + 3, angle: Math.PI });
  Object.assign(e, { x: door.x, z: door.z - 3 });
  assert(!g.clearSight(h, e));
  const a = e.hp;
  g.use(2, e);
  assert.equal(h.cd[2], 0);
  g.use(3);
  assert.equal(e.hp, a);
  g.hit(e, 99, "art");
  assert.equal(e.hp, a);
  const A = require("../../js/frost/arsenal"),
    T = require("../../js/frost/techniques");
  const sword = g.s.equip[0];
  g.s.equip[0] = A.styled(sword, 5, 1);
  g.combatStats = null;
  g.art.valor = 100;
  assert(K.wind(g, e));
  g.art.elapsed = K.forms[T.pole].wind;
  const reach = K.shape(g);
  assert.equal(reach.charge, 1);
  assert(reach.travel > 1.36 && reach.travel < 3);
  assert.equal(K.release(g), true);
  for (let i = 0; i < 35; i++) {
    T.step(g, 0.02);
    assert(C.inside(d.map, h.x, h.z));
    assert(h.z > door.z && e.hp === a);
  }
  assert(Math.abs(h.z - (door.z + 3 - reach.travel)) < 0.0001);
  h.z = door.z + 3;
  g.fire(e, 0, 7.312);
  e.stun = 3;
  for (let k = 0; k < 52; k++) g.step(0.025);
  assert.equal(g.shots.length, 0);
  assert.equal(g.tally.taken, 0);
  assert(C.unlock(d.map));
  assert(g.clearSight(h, e));
  g.hit(e, 9, "blade");
  assert(e.hp < a);
});
test("a shield protects the front, drops on guard break and leaves its back exposed", () => {
  const { e, h } = testWorld();
  e.elite = 1;
  e.angle = 0;
  assert(H.guard(e, h) < 1);
  assert.equal(H.guard(e, { x: h.x, z: e.z - 1 }), 1);
  e.breach = 0.4;
  assert.equal(H.guard(e, h), 1);
});

test("the nun and the winged warden commit the muzzle, lanes and end caps to their warned fan", () => {
  for (const [id, fierce, n] of [
    [1, 0, 3],
    [9, 0, 7],
    [9, 1, 11],
  ]) {
    for (const inside of [false, true]) {
      const { g, h, e } = testWorld(id === 1 ? 1 : 5, 2.31);
      e.phase = fierce;
      H.begin(g, e, id);
      const o = e.order;
      e.x += 0.271;
      H.step(g, e, o.max * 1.03);
      assert.equal(g.shots.length, n);
      const m = o.marks[0];
      for (const [i, p] of g.shots.entries()) {
        assert.equal(p.x, m.x);
        assert.equal(p.z, m.z);
        assert.equal(p.flight.left, m.r);
        assert.equal(p.flight.limit, m);
        assert(Math.abs(Math.atan2(p.vx, p.vz) - o.flights[i].angle) < 0.00001);
      }
      // Check the last 10 cm in open ground. Sweeping a disk alone
      // would let its tip extend through the circular end of the warning.
      const p = g.shots[Math.floor(n / 2)];
      const dock = e.home;
      p.z = dock.z - 0.1;
      p.flight.left = 0.1;
      p.flight.limit = { ...m, z: dock.z - m.r };
      g.shots = [p];
      h.z = dock.z + (inside ? -0.04 : 0.08);
      e.stun = 2;
      g.step(0.04);
      assert.equal(g.shots.length, 0);
      assert.equal(g.tally.taken, inside ? 13 : 0);
    }
  }
});

test("the iron sickle crosses each angle in order, hits once and can be caught mid-swing", () => {
  for (const side of [-1, 0, 1]) {
    const { e, h, g } = testWorld(3, 3.12);
    H.begin(g, e, 3);
    const o = e.order;
    h.x = e.x + Math.sin(side * 1.132) * 3.12;
    h.z = e.z + Math.cos(side * 1.132) * 3.12;
    H.step(g, e, 1);
    assert.equal(g.tally.taken, 0);
    H.step(g, e, 0.099);
    assert.equal(g.tally.taken, side === -1 ? 23 : 0);
    if (!side) assert(K.guard(g));
    H.step(g, e, 0.073);
    if (!side) {
      assert.equal(g.art.parried, 1);
      assert(o.checked > 0.423 && o.checked < 0.5);
      assert(!e.sweep);
    }
    assert.equal(g.tally.taken, side === -1 ? 23 : 0);
    H.step(g, e, 0.193);
    assert.equal(g.tally.taken, side === 0 ? 0 : 23);
    assert(!e.sweep);
    if (!side) assert.equal(o.progress, o.checked);
  }
});
test("a break during the sickle's active turn prevents the remaining arc from hitting", () => {
  const { e, g } = testWorld(3);
  H.begin(g, e, 3);
  H.step(g, e, 1);
  H.step(g, e, 0.088);
  assert(e.sweep);
  H.contact(g, e, { broken: true });
  H.step(g, e, 0.307);
  assert(!e.sweep);
  assert.equal(g.tally.taken, 0);
});

test("a shove across a corner repairs the route without abandoning its original fountain or crossing walls", () => {
  const { g, h } = testWorld();
  const d = (g.delve = D.create(2, 1, 0, 1147662018, [], 0));
  const fountain = d.stations.find((s) => s.kind === "font");
  Object.assign(h, { x: -41.04, z: -21.815419586611327 });
  assert(C.inside(d.map, h.x, h.z) && !C.line(d.map, h, fountain));
  // Reproduce the stale final waypoint after displacement.
  g.lock = null;
  g.target = { x: fountain.x, z: fountain.z };
  d.path = [];
  d.goal = fountain.id;
  let turns = 0;
  for (let i = 0; i < 300 && g.target; i++) {
    const old = g.target;
    D.redirect(g);
    if (g.target !== old) turns++;
    assert(g.target);
    const r = C.distance(h, g.target);
    if (r < 0.18) {
      g.target = d.path.shift() || null;
      continue;
    }
    const t = Math.min(1, 0.16 / r);
    C.move(d.map, h, (g.target.x - h.x) * t, (g.target.z - h.z) * t);
    assert(C.inside(d.map, h.x, h.z));
  }
  assert(turns > 0 && turns < 7);
  assert(C.distance(fountain, h) < 0.18);
  assert.equal(d.goal, fountain.id);
});

function pillar(d, e, sx, sz, kind = 1) {
  const id = C.index(e.x + sx * C.world, e.z + sz * C.world);
  const p = { ...C.point(id), id, kind };
  d.map.columns.push(p);
  d.map.blocks[id] = 1;
  return p;
}
test("a swept hull catches a rounded pier corner, allows grazing escape and has a unit normal", () => {
  const { e, d } = testWorld(4);
  const p = pillar(d, e, 1, 3);
  const hit = C.sweep(d.map, e, 0, 7, 1.011);
  const r = 1.011,
    x = C.world / 2;
  const z = Math.sqrt(r * r - x * x);
  assert(hit);
  assert(Math.abs(hit.distance - (C.world * 2.5 - z)) < 1e-7);
  assert(Math.abs(hit.x - p.x + x) < 1e-7 && Math.abs(hit.z - p.z + x) < 1e-7);
  assert(Math.abs(hit.nx - x / r) < 1e-7 && Math.abs(hit.nz - z / r) < 1e-7);
  const at = { x: e.x, z: e.z + hit.distance };
  assert.equal(C.sweep(d.map, at, Math.PI, 2, r), null);
  assert.equal(C.sweep(d.map, at, 0, 2, r).distance, 0);
  assert.equal(C.sweep(d.map, e, 0, 5, 0.52), null);
});
test("a braced charge strikes a real wall only once and cannot leave pools or hit a hero behind cover", () => {
  for (const frame of [0.011, 0.039, 0.327, 0.581])
    for (const id of [2, 8]) {
      const { e, g, h, d } = testWorld(id === 8 ? 4 : 2, 5.74);
      const block = pillar(d, e, 0, 3, id === 8 ? 1 : 2);
      const events = [];
      g.emit = (type, p) => events.push([type, p]);
      e.phase = 1;
      H.begin(g, e, id);
      const o = e.order,
        q = o.marks[0];
      assert(!H.covers(q, h));
      H.step(g, e, 1);
      let count = 0;
      while (e.rush && count++ < 64) H.step(g, e, frame);
      assert(o.crash && e.stun > 0.41 && e.cool > e.stun);
      assert(Math.abs(e.z - q.z - q.travel) < 1e-7);
      assert(e.z < block.z - C.world * 0.5 - 0.44);
      assert.equal(g.tally.taken, 0);
      assert.equal(events.filter((x) => x[0] === "hollowCrash").length, 1);
      const hits = events.filter((x) => x[0] === "collision");
      assert.equal(hits.length, 1);
      assert.equal(hits[0][1].material, id === 8 ? "stone" : "wood");
      assert.equal(d.fields.length, id === 8 ? 1 : 0);
      assert(d.fields.every((f) => f.z < e.z));
    }
});
test("a counter stops the beetle in front of the guard even when one step spans the whole charge", () => {
  const { g, e, h } = testWorld(2, 3.325);
  H.begin(g, e, 2);
  H.step(g, e, 1);
  assert(K.guard(g));
  H.step(g, e, 0.491);
  assert.equal(g.art.parried, 1);
  assert.equal(g.tally.taken, 0);
  assert(e.z < h.z - 0.887 && !e.rush && e.stun > 0);
  assert(!e.last.crash);
});
test("a pier stops the iron sickle mid-turn, preserving the near segment and clearing the shadow side", () => {
  for (const side of [-1, 1]) {
    const { g, e, h, d } = testWorld(3, 3.46);
    pillar(d, e, 0, 2);
    H.begin(g, e, 3);
    const o = e.order,
      m = o.marks[0],
      hits = [];
    assert(m.extent > 1 && m.extent < m.span && m.block);
    h.x = e.x + side * 2.772;
    h.z = e.z + 1.215;
    g.emit = (type, p) => {
      if (type === "obstacle") hits.push(p);
    };
    assert.equal(H.covers(m, h), side < 0);
    H.step(g, e, 1);
    H.step(g, e, 0.33);
    assert(!e.sweep);
    assert.equal(hits.length, 1);
    assert.equal(g.tally.taken, side < 0 ? 23 : 0);
    assert(Math.abs(H.blade(m, o.checked) - m.angle + m.span - m.extent) < 0.001);
  }
});
