"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const G = require("../../js/frost/gatewatch");
const Civic = require("../../js/frost/civic");
const J = require("../../js/frost/journal");
const { Q, D } = require("../../js/frost/raid-combat");
const W = Q.Watch,
  B = Q.B,
  L = B.larder;
const { run, beginner, city, harbor, play } = require("./raid-run");
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
const at = (g) => Q.stores(g.s)[0];
const start = (g) => {
  assert(g.enterRaid(at(g)));
  return g.raid;
};
function stand(make = beginner, role = -1) {
  const g = harbor(make);
  if (role >= 0) for (const id of g.s.bastion.muster.order) G.equip(g, id, role);
  start(g);
  return g;
}
function wait(g, done, seconds = 45) {
  for (let i = 0; i < seconds * 60 && !done() && !g.result; i++) g.step(1 / 60);
  assert(done(), "expected encounter event within " + seconds + "s");
}
function retreat(g) {
  g.click(D.point(B.index(11, 9)));
}
test("One post per paid archer, one archer per supplied tower, even with reserve orders", () => {
  const g = stand(run, 0),
    r = g.raid;
  assert.equal(r.guards, 0);
  assert.deepEqual(r.hand, [0, 0, 0]);
  assert.deepEqual(r.crew, [[], [], []]);
  assert.equal(r.stations.length, 0);
  assert.equal(r.snares, 1);
  assert.equal(W.shield(g, 24), 24);
  const b = stand(beginner, 0),
    s = b.raid;
  assert.deepEqual(s.hand, [2, 0, 0]);
  assert.deepEqual(s.crew[0], b.s.bastion.muster.order.slice(0, 2));
  assert.equal(s.stations.length, 1);
  assert.equal(s.stations[0].id, s.crew[0][0]);
  assert.equal(s.stations[0].i, 23);
  assert.equal(s.towers, 1);
  assert.equal(s.snares, 3);
  assert.equal(W.coverage(s).lanes, 1);
  assert.deepEqual(W.coverage(s).pier, [1, 2, 3]);
  assert(!G.equip(b, s.crew[0][0], 2));
  b.home();
  assert(G.equip(b, s.crew[0][0], 2));
  const again = start(b);
  assert.equal(again.stations[0].id, s.crew[0][1]);
  assert.deepEqual(again.hand, [1, 0, 1]);
  assert.deepEqual(s.hand, [2, 0, 0]);
});
test("The moving archer, stock and arrow share a firing axis and a frozen release angle", () => {
  const g = stand(),
    r = g.raid,
    u = r.stations[0],
    q = r.watch;
  retreat(g);
  wait(g, () => u.draw > 0);
  assert(u.target && u.pitch < 0);
  close(D.distance(u, { x: u.ax, z: u.az }), 1.432);
  assert.equal(q.flights.length, 0);
  assert(u.last < 0);
  wait(g, () => q.flights.length);
  const p = q.flights[0];
  assert.equal(p.u, u);
  assert.equal(q.shots, 1);
  close(u.last, g.time);
  close(p.sx, u.ax + G.platform.stock * Math.cos(u.pitch) * Math.sin(u.yaw));
  close(p.sz, u.az + G.platform.stock * Math.cos(u.pitch) * Math.cos(u.yaw));
  close(p.sy, u.y + G.platform.stock * Math.sin(u.pitch));
  const ray = W.ray(p);
  assert(ray.pitch > 0);
  close(ray.angle, u.yaw);
  close(ray.pitch, -u.pitch);
  const velocity = [p.vx, p.vy, p.vz];
  wait(g, () => !q.flights.length);
  assert.deepEqual([p.vx, p.vy, p.vz], velocity);
  assert.equal(q.hits, 1);
  assert(q.damage > 0);
  assert(u.cool > 0 && u.draw === 0);
  const time = u.last;
  wait(g, () => q.shots > 1);
  assert(u.last - time >= G.roles[0].period);
  wait(g, () => g.result);
  assert.equal(g.result, "defeat");
  assert(q.hits <= q.shots);
  assert.equal(g.summary.kills, 0);
  assert.deepEqual(g.s.fights[0].raid.slice(10), [1, 1, 0, q.shots, q.hits, q.damage, 0, 0]);
});
test("A roof, the bridge railing and tower height are tested in 3D on both slopes", () => {
  const m = { walls: [{ x0: 4, x1: 6, z0: -3, z1: 3, height: 5.4, i: 7 }] };
  const cross = (y, h, i = 3) => D.obstacle(m, { x: 0, y, z: 0 }, { x: 10, y: h, z: 0 }, 0.028, i);
  assert(!cross(3, 10));
  assert(!cross(10, 3));
  assert(!cross(3, 4, 7));
  assert(cross(1, 6));
  assert(cross(6, 1));
  const drop = cross(7.691, 3);
  close(drop.at, (10 * (7.691 - 5.428)) / (7.691 - 3));
  const g = stand(city, 0),
    r = g.raid;
  assert.equal(r.stations.length, 3);
  assert.equal(W.coverage(r).lanes, 0);
  assert.deepEqual(W.coverage(r).pier, []);
  assert.equal(play(g), "victory");
  assert.equal(r.watch.shots, 0);
  assert.equal(r.watch.damage, 0);
  assert(r.lost > 0);
});
test("Shield crews take turns and consume no recovery on overkill that would save nothing", () => {
  const g = stand(beginner, 2),
    r = g.raid,
    q = r.watch;
  assert.equal(r.stations.length, 0);
  assert.deepEqual(q.shields, [0, 0]);
  assert.equal(W.shield(g, 24), 11);
  assert.equal(W.shield(g, 6), 3);
  assert.equal(W.shield(g, 4), 4);
  assert.equal(q.blocks, 2);
  assert.equal(q.saved, 16);
  g.time += G.roles[2].period;
  r.door.hp = 1;
  assert.equal(W.shield(g, 24), 11);
  assert.equal(q.blocks, 2);
  r.door.hp = 13;
  assert.equal(W.shield(g, 24), 11);
  assert.equal(q.blocks, 3);
  assert.equal(q.saved, 18);
});
test("Two paid carpenters cap the increase at six and work from actual food in the selected store", () => {
  const g = harbor(city),
    id = at(g);
  for (const i of g.s.bastion.muster.order) G.equip(g, i, 1);
  for (let i = 0; i < 2; i++) assert(L.sign(g, L.quote(g, id, "transfer", 1, 1)));
  const r = start(g);
  assert.equal(r.hand[1], 4);
  retreat(g);
  wait(g, () => r.lost >= 34, 90);
  const hp = r.door.hp;
  assert.equal(Q.menu(g).value, 34);
  assert(Q.repair(g));
  assert.equal(r.door.hp, hp + 34);
  assert.deepEqual(r.paid, [0, 1]);
  assert.equal(Q.menu(g).food, 1);
  assert(!Q.repair(g));
  g.home();
  assert.equal(L.food(L.hours(g.s, id).t), 1);
});
test("A staffed warehouse can close at midnight in the middle of a defense without losing a reserved ration", () => {
  for (const [make, why] of [
    [run, /火情/],
    [city, /缺工/],
  ]) {
    const g = harbor(make),
      s = g.s,
      id = at(g);
    assert(L.sign(g, L.quote(g, id, "transfer", 0, 5)));
    for (let t = 0; t < 100; t++) {
      const day = JSON.stringify(s);
      Civic.advance(s, F.route(s), Civic.pace);
      if (L.hours(s, id).open) continue;
      Object.assign(s, F.load(day, s.time));
      break;
    }
    const r = start(g);
    retreat(g);
    wait(g, () => r.lost > 0, 90);
    const before = Q.menu(g);
    assert.equal(before.why, "");
    Civic.advance(s, F.route(s), Civic.pace);
    assert.match(Q.menu(g).closed, why);
    assert(!Q.repair(g));
    assert.equal(Q.menu(g).food, before.food);
    assert.equal(r.repairs, 0);
  }
});
test("After-action receipts preserve real crew hits, accept earlier records and reject impossible duty", () => {
  const g = stand(),
    r = g.raid;
  assert.equal(play(g), "victory");
  const log = g.s.fights[0];
  assert(r.watch.damage && r.watch.hits && r.watch.shots);
  assert.deepEqual(log.raid.slice(10), [1, 1, 0, r.watch.shots, r.watch.hits, r.watch.damage, 0, 0]);
  assert(J.valid([log]));
  assert(J.valid([{ ...log, raid: log.raid.slice(0, 10) }]));
  for (const [i, n] of [
    [10, 0],
    [11, 9],
    [12, 1],
    [13, 0],
    [14, log.raid[13] + 1],
    [15, 0],
    [16, 2],
    [17, 2],
  ]) {
    const bad = structuredClone(log);
    bad.raid[i] = n;
    assert(!J.valid([bad]), "column " + i);
  }
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
});
