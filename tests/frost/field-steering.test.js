"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const R = O.R;
const S = require("../../js/frost/spoor");
const P = require("../../js/frost/physics");
const Cadence = require("../../js/frost/cadence");
const Wild = require("../../js/frost/wild");
const near = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) < tol, x + " / " + y);
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const play = (x, z) => {
  const w = world(928364);
  assert.ok(w.g.roam());
  Object.assign(w.g.h, { x, z, inv: 0 });
  return w;
};

test("body impact solves the actual contact normal, surface and rebound at low and high frame rates", () => {
  const { g, events } = play(0, 54);
  let count = 0;
  for (const o of [...R.trees, ...R.rocks]) {
    const b = R.rockProfile(o);
    const z = o.z - o.r - 0.64;
    if (!R.free(o.x, z, 0.54)) continue;
    let ref = null;
    for (const hz of [12, 60, 165]) {
      const h = g.h;
      events.length = 0;
      Object.assign(h, { x: o.x, z, knockX: 2.3, knockZ: 11.6, bruise: 0, scrape: 0 });
      for (let i = 0; i < hz / 3; i++) {
        const time = Math.min(1 / hz, 1 / 3 - i / hz);
        P.travel(g, h, time);
        assert.ok(R.free(h.x, h.z, R.bodyRadius));
      }
      const calls = events.filter(([t]) => t === "collision");
      assert.equal(calls.length, 1);
      const p = calls[0][1];
      assert.equal(p.material, b.material);
      assert.ok(p.block && p.defender && p.heavy);
      near(R.gap(o, p), o.r - 0.002);
      near(Math.sin(p.angle), (p.x - o.x) / R.gap(o, p));
      near(Math.cos(p.angle), (p.z - o.z) / R.gap(o, p));
      assert.ok(p.y <= b.height && p.y > 0);
      assert.ok(h.z < o.z - o.r - R.bodyRadius && h.x > o.x);
      const row = [p.x, p.z, p.speed, p.force, h.x, h.z];
      ref ??= row;
      row.forEach((v, i) => near(v, ref[i], 0.00008));
    }
    ++count;
  }
  assert.ok(count > 565, String(count));
});

function isolate(c, j, d, hz) {
  const w = play(c.x, c.z + 3.5);
  const { g } = w;
  g.range.inv = 2;
  g.step(1 / hz);
  const enemy = g.enemies.find((e) => e.nest === c.id && e.member === j);
  g.enemies = [enemy];
  Object.assign(g.h, { x: c.x, z: c.z + d });
  Object.assign(enemy, { x: c.x, z: c.z, angle: Math.PI, cool: 0, stun: 0, walk: 0, knockX: 0, knockZ: 0 });
  if (enemy.squad) enemy.squad.rate = 0;
  enemy.pivoting = null;
  g.range.inv = 0;
  O.stir(g, enemy);
  return { ...w, enemy };
}

test("all 27 roving opponents plant to reverse before swinging and cannot turn during a tell", () => {
  let total = 0;
  for (const c of R.camps) {
    for (let j = 0; j < O.members(c); j++) {
      const turns = [];
      for (const hz of [15, 60, 144]) {
        const { g, enemy: e } = isolate(c, j, j === 0 ? 3 : 1.25, hz);
        let time = 0;
        for (let tick = 0; tick < hz * 3; tick++) {
          const a = e.angle;
          g.step(1 / hz);
          assert.ok(Math.abs(angle(a, e.angle)) <= 6.02 / hz, "spin " + c.id + " " + j + " " + e.angle);
          if (e.wind || e.hunt) {
            time = (tick + 1) / hz;
            break;
          }
        }
        const info = `nest ${c.id} member ${j} at ${hz}Hz`;
        assert.ok(time >= 0.47 && time < 2, info + " took " + time);
        const at = e.angle;
        const aim = Math.atan2(g.h.x - e.x, g.h.z - e.z);
        assert.ok(Math.abs(angle(at, aim)) < 0.2, info + " aligned");
        const locked = (e.wind || e.hunt).angle;
        Object.assign(g.h, { x: c.x - 2.7, z: c.z });
        for (let t = 0; t < Math.ceil(hz * 0.23); t++) {
          g.step(1 / hz);
          near(angle(at, e.angle), 0);
          near(angle(locked, (e.wind || e.hunt).angle), 0);
        }
        turns.push(time);
      }
      assert.ok(Math.max(...turns) - Math.min(...turns) < 0.136, String(turns));
      total++;
    }
  }
  assert.equal(total, 27);
});

test("a distant traveller cannot steer a sentry or pre-load a high spell during a patrol", () => {
  for (const c of R.camps) {
    const pairs = [-1, 1].map((side) => {
      const w = play(c.x + side * 9, c.z);
      w.g.range.inv = 20;
      return w;
    });
    for (let t = 0; t < 130; t++) {
      for (const { g } of pairs) g.step(1 / 40);
      const [a, b] = pairs.map(({ g }) => g.enemies.filter((e) => e.nest === c.id));
      assert.equal(a.length, O.members(c));
      assert.equal(a.length, b.length);
      for (let i = 0; i < a.length; i++) {
        const u = a[i],
          v = b[i];
        assert.ok(!u.awake && !u.wind && !u.hunt && !u.squad?.loft && !u.squad?.moving);
        near(R.gap(u, v), 0);
        near(angle(u.angle, v.angle), 0);
      }
    }
  }
});

test("all eight mages can release from their staff against a stationary close or distant target", () => {
  let hits = 0;
  for (const c of R.camps) {
    if (c.id % 3 === 0) continue;
    for (const hz of [15, 60, 144])
      for (const d of [0.82, 2.65, 6.8]) {
        const { g, enemy: e, events } = isolate(c, 1, d, hz);
        e.angle = 0;
        const hp = g.h.hp;
        for (let i = 0; i < 1.82 * hz && g.h.hp === hp; i++) g.step(1 / hz);
        const label = `nest ${c.id} range ${d} rate ${hz}`;
        assert.equal(events.filter(([t]) => t === "castLow").length, 1, label);
        assert.equal(events.filter(([t]) => t === "orbStop").length, 1, label);
        assert.ok(g.h.hp < hp, label);
        hits++;
      }
  }
  assert.equal(hits, 72);
});

test("none of the three guardians can spin through a player or swing the locked warning behind them", () => {
  for (const l of S.lairs)
    for (const hz of [15, 60, 165]) {
      const { g, s } = play(l.x, l.z + 3.57);
      for (const p of R.sites)
        if (p.kind === "cairn" && p.zone === l.id) s.range.seen[p.id] = s.range.done[p.id] = 1;
      const state = S.begin(g, l.id),
        e = state.foe;
      state.next = 0.001;
      e.angle = Math.PI;
      for (let t = 0; t < 2 * hz && !state.cast; t++) {
        const a = e.angle;
        g.step(1 / hz);
        assert.ok(Math.abs(angle(a, e.angle)) < 6.02 / hz);
      }
      assert.ok(state.cast && state.age > 0.47);
      const a = e.angle;
      near(state.cast.angle, a);
      const zones = JSON.stringify(state.cast.zones);
      Object.assign(g.h, { x: l.x, z: l.z - 3.24 });
      for (let t = 0; t < hz * 0.44; t++) {
        g.step(1 / hz);
        near(angle(a, e.angle), 0);
        assert.equal(JSON.stringify(state.cast.zones), zones);
      }
    }
});

const yaw = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const offset = (p, a, d) => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d });

test("both sides of a real trunk protect a retreating player from the locked pounce and released fan", () => {
  for (const id of [0, 2])
    for (const hz of [24, 120])
      for (const side of [-1, 0, 1]) {
        const l = S.lairs[id];
        const tree = [...R.trees].sort((a, b) => R.gap(a, l) - R.gap(b, l))[0];
        const start = offset(l, yaw(l, tree), 4.8);
        const { g, s, events } = play(start.x, start.z);
        const view = { game: g, hold: 0 };
        const { h } = g;
        for (const p of R.sites)
          if (p.kind === "cairn" && p.zone === id) s.range.seen[p.id] = s.range.done[p.id] = 1;
        const { foe } = S.begin(g, id);
        let frames = 0;
        const tick = () =>
          Cadence.run(view, 1 / hz, (dt) => {
            assert(++frames < 14 * Math.max(hz, 48));
            g.step(dt);
            assert(R.free(h.x, h.z, R.bodyRadius));
            assert(R.free(foe.x, foe.z, R.bodyRadius));
            return dt;
          });
        const walk = (q) => {
          const a = yaw(h, q);
          g.direction(Math.sin(a), Math.cos(a));
          tick();
        };
        // Lead the animal to the rim on foot. No pose changes once
        // summoned, including while the hero rounds the trunk.
        while (!foe.hunt && g.time < 8) {
          const q = offset(tree, yaw(tree, foe), id ? 2.16 : 1.04);
          if (R.gap(q, h) > (g.attributes.speed * 0.6) / hz) walk(q);
          else {
            g.direction(0, 0);
            tick();
          }
        }
        g.direction(0, 0);
        const p = foe.hunt;
        assert.equal(p.id, id + 1);
        const radius = id ? Wild.plume.radius : Wild.pounce.radius;
        const hit = R.obstacle(p, offset(p, p.angle, 11), radius);
        const d = id ? p.flights[1].length : p.teeth;
        near(d, hit.at, 2e-6);
        const hp = h.hp;
        const end = g.time + (id ? 2.72 : 1);
        if (id) {
          while (!p.fired && g.time < end) tick();
          const shot = g.shots.find((q) => q.plume?.i === 1);
          near(shot.flight.left + R.gap(p, shot), d);
          assert.equal(Wild.plume.incoming(g).i, 1);
        }
        if (side) {
          const a = yaw(p, tree);
          const path = [0.72, 0, -0.73].map((b) =>
            offset(tree, a + side * (Math.PI / 2 + b), id ? 1.017 : 0.975)
          );
          path.push(offset(tree, a, id ? 0.819 : tree.r + 0.418));
          for (const q of path)
            while (R.gap(h, q) > Math.max(0.078, (g.attributes.speed * 0.52) / hz) && g.time < end) walk(q);
          g.direction(0, 0);
          assert(!g.clearSight(p, h));
          if (id) {
            assert(g.shots.some((q) => q.plume?.i === 1));
            assert.equal(Wild.plume.incoming(g), null);
          } else assert(p.time > 0);
        }
        while (g.time < end) tick();
        assert.equal(hp - h.hp, side ? 0 : id ? 13 : 14);
        if (id && side) {
          const target = offset(p, p.angle, d);
          const shatters = events.filter(([key, q]) => key === "iceBreak" && R.gap(target, q) < 1e-6);
          assert.equal(shatters.length, 1);
          assert.equal(shatters[0][1].material, "wood");
        }
        if (!id && side) assert(R.gap(foe, tree) > tree.r + 1.3);
      }
});
