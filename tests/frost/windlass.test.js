"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const B = require("../../js/frost/bastion"),
  W = B.winch,
  Q = B.quarrel;
const crab = (z, x = 0, kind = 0) => ({ x, z, kind, carapace: true, hp: 1000 });
function bay(load, live, target = live[0], vx = 0, vy = 0) {
  const owner = { x: 0, z: -B.setback, ammo: load, tier: 2 };
  const g = {
    siege: { salvo: W.data(), damage: 0 },
    events: [],
    enemies: live,
    hit(e, n) {
      e.hp -= n;
    },
    emit(kind, event) {
      this.events.push({ kind, event });
    },
  };
  Q.frame(g.siege, live, 1 / 60);
  if (vx || vy) Object.assign(g.siege.motion.get(target), { vx, vz: vy });
  const q = Q.solution(g, owner, target, B.setback);
  const p = Q.loose(g.siege, owner, target, 100, q, 13.6);
  return { g, p, q, owner };
}
function sim(load, rate, live, target, drift = 0) {
  const { g, p, q } = bay(load, live, target);
  const dt = 1 / rate;
  for (let i = 0; i < rate * 2; i++) {
    if (drift) target.x += drift * dt;
    Q.frame(g.siege, live, dt);
    if (!Q.advance(g, p, dt)) break;
  }
  const strikes = g.events.filter((e) => e.kind === "quarrelStrike").map((o) => o.event);
  return { g, p, q, strikes };
}
const F = require("../../js/frost/model");
const { metropolis } = require("./metropolis"),
  { run } = require("./homecoming");
const city = () => run(200, structuredClone(metropolis().s));
const rates = [10, 12, 20, 30, 45, 60, 90, 120, 165, 240];
const read = (s) => F.load(JSON.stringify(s), s.time);
test("each bolt rack uses a permanent shared pattern and three separate reversible fittings", () => {
  const g = city(),
    s = g.s,
    o = s.bastion;
  assert.deepEqual(o.rack, W.initial());
  const prior = structuredClone(s);
  delete prior.bastion.rack;
  assert.deepEqual(read(prior).bastion.rack, W.initial());
  s.company.loot = [4, 4, 0, 2];
  assert(!W.fit(g, 0, 1, true));
  o.wins[0] = 1;
  o.best[0] = 670;
  o.shells = 3;
  const fresh = structuredClone(s);
  for (const args of [
    [0, 1],
    [1, 2, true],
    [2, 1, true],
    [0, -1, true],
    [0, 3, true],
    [0, 0.5, true],
    [3, 2, true],
    [0, 0, true],
  ])
    assert.equal(W.fit(g, ...args), false);
  assert.deepEqual(s, fresh);
  assert(W.fit(g, 0, 1, true));
  assert.equal(o.shells, 2);
  assert.deepEqual(s.company.loot, [4, 0, 0, 2]);
  assert(!W.fit(g, 0, 1, true));
  assert(B.refit(g, 1, 0));
  assert(W.fit(g, 1, 1));
  assert(W.fit(g, 0, 0));
  assert(W.fit(g, 0, 2, true));
  assert.equal(o.shells, 0);
  assert.deepEqual(s.company.loot, [0, 0, 0, 0]);
  assert.deepEqual(read(s).bastion.rack, { forged: 3, load: [2, 1, 0] });
  assert(B.refit(g, 0, 3));
  assert(!W.fit(g, 0, 1));
  assert(B.refit(g, 0, 0));
  assert.equal(o.rack.load[0], 2);
  assert(g.enter(B.zone));
  assert(!W.fit(g, 0, 0));
  assert.deepEqual(
    g.siege.gates.map((g) => g.ammo),
    [2, 1, 0],
  );
  g.home();
  for (const patch of [
    { load: [1, 2] },
    { forged: 1 },
    { forged: -1 },
    { forged: 4 },
    { load: [0, -1, 0] },
    { load: [0, 1.2, 2] },
  ]) {
    const t = structuredClone(s);
    Object.assign(t.bastion.rack, patch);
    assert.throws(() => read(t), /存档/);
  }
});
test("grip, horn and axle lengths agree over the working stroke, brake and feed", () => {
  for (const h of W.heads) {
    let previous = W.tail;
    for (let i = 0; i <= 200; i++) {
      const t = (W.castTime(h.speed) * i) / 200,
        p = W.mechanism(t / 1.47, t, h.speed);
      assert(p.nock >= previous - 1e-7);
      assert(Math.abs(p.nock - W.tail - W.stroke * (1 - Math.cos((Math.PI * i) / 400))) < 0.0002);
      assert(!p.shaft);
      assert.equal(p.recoil, 0);
      previous = p.nock;
    }
    for (let tick = 0; tick <= 500; tick++) {
      const p = W.mechanism(tick / 500, (1.47 * tick) / 500, h.speed);
      assert(Math.abs(Math.hypot(p.x, p.z - p.nock) - W.sideLength) < 1e-9);
      assert(
        Math.abs(
          Math.hypot(p.x - W.pivot.x, p.z - W.pivot.z) -
            Math.hypot(W.hook.x - W.pivot.x, W.hook.z - W.pivot.z),
        ) < 1e-9,
      );
      if (p.shaft) assert(p.nock - W.tail < 1e-6);
    }
  }
});
test("pitch holds the muzzle, sight and first tangent on both sides of the deck", () => {
  let shots = 0;
  for (const load of [0, 1, 2])
    for (const d of [2.54, 3.617, 7.85, 11.38, 13.515])
      for (const angle of [-2.38, -0.117, 1.514, 2.842])
        for (const y of [0.47, 0.91, 1.571]) {
          const x = 4.3 + Math.sin(angle) * d,
            z = 2.65 + Math.cos(angle) * d;
          const goal = { x, y, z };
          const q = W.aim(4.3, 2.65, goal, load),
            at = W.at(q, q.duration);
          const first = W.at(q, 0.00021);
          assert(Math.hypot(at.x - x, at.z - z, at.y - y) < 0.0003);
          assert(
            Math.abs(
              Math.atan2(q.start.y - first.y, Math.hypot(q.start.x - first.x, q.start.z - first.z)) - q.pitch,
            ) < 0.00001,
          );
          assert(q.land > q.duration);
          shots++;
        }
  assert.equal(shots, 180);
});
test("a line of four shells is swept once in physical order and stops at three", () => {
  let reference;
  for (const hz of rates)
    for (const reverse of [false, true]) {
      const live = [crab(8.863), crab(10.111), crab(11.321), crab(12.61)];
      const { strikes, g, p } = sim(1, hz, reverse ? [...live].reverse() : live, live[0]);
      assert.equal(strikes.length, 3);
      assert.deepEqual(
        strikes.map((s) => live.indexOf(s.e)),
        [0, 1, 2],
      );
      assert.deepEqual(
        strikes.map((s) => Math.round(s.n * 100)),
        [10400, 8320, 6656],
      );
      assert.deepEqual(
        strikes.map((s) => s.pass),
        [true, true, false],
      );
      assert.equal(p.left, 0);
      assert.equal(p.bolt.seen.size, 3);
      assert.equal(g.siege.salvo.multi, 1);
      assert.equal(g.siege.salvo.through, 2);
      assert.equal(g.events.filter((t) => t.kind === "landGate").length, 1);
      if (!reference) reference = strikes;
      for (const [i, hit] of strikes.entries())
        assert(Math.hypot(hit.z - reference[i].z, hit.y - reference[i].y) < 0.001);
    }
});
test("pursuit bends after release, fixed tips must lead a moving shell", () => {
  for (const rate of rates)
    for (const load of [0, 1, 2]) {
      const c = crab(10.5),
        live = [c];
      const { strikes, q } = sim(load, rate, live, c, 4);
      assert.equal(strikes.length, load ? 0 : 1);
      if (!load) assert(strikes[0].x > 1);
      assert.equal(q.tx, 0);
      const d = crab(10.5),
        { g, p } = bay(load, [d], d, 4);
      if (load) assert(p.tx > 1);
      const dt = 1 / rate;
      for (let i = 0; i < rate * 2; i++) {
        d.x += dt * 4;
        Q.frame(g.siege, g.enemies, dt);
        if (!Q.advance(g, p, dt)) break;
      }
      assert.equal(p.bolt.hits, 1);
      const mark = g.events.find((item) => item.kind === "quarrelStrike").event;
      assert.equal(mark.e, d);
      assert(mark.x > 0);
    }
});
test("anchor eyes hold while the stakes are planted, can be replaced or overload and time out early on a leader", () => {
  for (const kind of [0, 1, 2]) {
    const c = crab(10, 0, kind),
      { g } = sim(2, 60, [c], c);
    const l = c.hobbled;
    assert(l && g.siege.salvo.ties === 1);
    assert.equal(l.age, 0);
    const fixed = structuredClone(l.posts);
    assert(Q.restraint(g, c, 0.01) > 0.97);
    c.z -= 0.46;
    assert(Math.abs(Q.restraint(g, c, 0.12) - (kind === 2 ? 0.542 : 0.17)) < 1e-6);
    assert.deepEqual(l.posts, fixed);
    assert(Math.abs(l.tension - 1) < 1e-6);
    assert.equal(l.life, (kind === 2 ? 0.84 : 1.756) + 0.128);
    for (let i = 0; i < 400 && c.hobbled; i++) Q.restraint(g, c, 1 / 120);
    assert(!c.hobbled);
    assert.equal(g.siege.salvo.parted, 1);
    assert.equal(g.events.at(-1).event.reason, "strain");
    assert(Math.abs(g.siege.salvo.held - l.life) < 1e-6);
    for (const reason of ["overload", "fall", "swap"]) {
      const f = crab(10, 0, kind),
        { g } = sim(2, 24, [f], f);
      if (reason === "swap") {
        const p = bay(2, [f]).p;
        for (let i = 0; i < 20 && Q.advance(g, p, 0.033); i++) Q.restraint(g, f, 0.033);
        assert(g.siege.salvo.ties === 2);
        assert(f.hobbled);
        assert.equal(g.events.filter((e) => e.kind === "cutMooring").at(-1).event.reason, reason);
      } else {
        if (reason === "overload") f.x += 1.38;
        else f.hp = 0;
        assert.equal(Q.restraint(g, f, 0.016), 1);
        assert(!f.hobbled);
        assert.equal(g.events.at(-1).event.reason, reason);
      }
      assert.equal(g.siege.salvo.parted, 1);
    }
  }
});
test("fort shot uses the swept point and preserves the loaded direction while a shell turns", () => {
  for (const load of [0, 1, 2]) {
    const g = city();
    const o = g.s.bastion;
    o.wins[0] = 1;
    o.best[0] = 501;
    o.rack.forged = 3;
    o.rack.load[0] = load;
    assert(g.enter(B.zone));
    const events = [];
    g.emit = (type, p) => events.push([type, p]);
    g.intro = 0;
    const s = g.siege,
      [owner] = s.gates,
      [c] = g.enemies;
    g.enemies = [c];
    for (const gate of s.gates) gate.clock = 20;
    owner.clock = 0;
    Object.assign(c, { hp: 900, max: 900, x: owner.x, z: 0.05, cool: 30, stun: 0, angle: 0, lane: 0 });
    g.step(0.01);
    const yaw = owner.angle,
      pitch = owner.pitch;
    c.x += 0.238;
    for (let i = 0; i < 6; i++) {
      g.step(0.01);
      assert.equal(owner.angle, yaw);
      assert.equal(owner.pitch, pitch);
    }
    for (let i = 0; i < 80 && !s.salvo.strikes; i++) g.step(0.01);
    const hit = events.find(([type, p]) => type === "contact" && p.source === "boltGate")?.[1];
    const mark = events.find(([type]) => type === "quarrelStrike")?.[1];
    assert(mark && hit && hit.entry);
    assert.equal(hit.entry.quarrel, mark.spot);
    assert(Math.abs(hit.point.x - mark.x) < 0.0001);
    assert(Math.abs(hit.point.y - mark.y) < 0.0001);
    assert(Math.abs(hit.point.z - mark.z) < 0.0001);
    assert.equal(hit.point.push, mark.angle);
    assert(s.damage > 0 && s.salvo.shots === 1);
    assert.equal(s.salvo.ties, Number(load === 2));
    if (load === 2) {
      for (let i = 0; i < 49; i++) g.step(0.01);
      assert(s.salvo.denied > 0.21);
      g.hit(c, 1e6);
      assert(!c.hobbled && s.salvo.parted === 1);
    }
    g.home();
  }
});
const Trial = require("../../js/frost/proof");
test("a full draw keeps true horizontal range and separates spring travel from gravity", () => {
  for (const id of [0, 1, 2])
    for (const d of [2.491, 3.721, 8.22, 12.9]) {
      const q = W.aim(0, 0, { x: 0, z: d, y: 0.771 }, id);
      const start = q.start;
      for (let j = 0; j < 120; j++) {
        const t = (q.release * j) / 120;
        const p = W.at(q, t);
        const ds = W.stroke * (1 - Math.cos((j * Math.PI) / 240));
        assert(Math.abs(p.z - start.z - ds * Math.cos(q.pitch)) < 1e-7);
        assert(Math.abs(p.y - start.y + ds * Math.sin(q.pitch)) < 1e-7);
        assert(Math.abs(t - W.when(p.z - start.reach, q.speed, q.pitch)) < 1e-7);
      }
      const stop = W.at(q, q.land);
      assert(Math.abs(stop.y - 0.062) < 1e-6);
      const p = W.at(q, q.release + 0.009);
      assert(Math.abs(p.z - start.z - W.stroke * Math.cos(q.pitch) - q.speed * 0.009) < 1e-7);
    }
});
test("the proof pier uses independent, reversible shots and the three formation counters", () => {
  for (const id of [0, 1, 2])
    for (const mode of [0, 1, 2])
      for (const tier of [1, 4]) {
        const run = Trial.throwBolt(id, tier, 100, mode);
        const count = [
          [1, 1, 1],
          [3, 0, 1],
          [1, 0, 1],
        ][id][mode];
        assert.equal(run.shots.length, count);
        const final = run.read(1);
        assert.equal(final.recent.length, count);
        const worth =
          count === 3 ? 253.76 : count * 100 * W.heads[id].weight * (mode === 2 ? W.heads[id].leader : 1);
        assert(Math.abs(worth - final.damage) < 0.01);
        assert(!final.round.live && !final.tied && final.gate.clock === 0);
        assert.equal(final.denied > 0, id === 2 && mode !== 1);
        const clips = [0.129, 0.217, 0.358, 0.49, 0.571, 0.61, 0.699, 0.819, 0.857, 0.965].map((u) =>
          run.read(u),
        );
        for (const clip of clips.reverse()) {
          assert(Math.abs(run.phase(clip.t) - clip.u) < 1e-7);
          assert.deepEqual(clip, run.read(clip.u));
          assert(clip.units.every((e) => e.gait >= 0 && e.gait <= 1));
        }
        for (const m of run.shots) {
          assert.equal(run.read(run.phase(m.time - 0.001)).recent.length, m.order - 1);
          assert.equal(run.read(run.phase(m.time + 0.001)).recent.length, m.order);
        }
        assert.equal(run.read(0).recent.length, 0);
        assert.deepEqual(run.read(1), final);
      }
});
test("range starts at the pivot, and a bell signal cannot spawn a second bolt on the same cable", () => {
  const g = city();
  assert(g.enter(B.zone));
  const s = g.siege,
    [gate] = s.gates,
    [e] = g.enemies;
  g.enemies = [e];
  g.intro = 0;
  Object.assign(e, {
    x: gate.x,
    z: gate.z + B.setback - B.engines[0].reach - 0.21,
    stun: 3,
    hp: 10000,
    max: 10000,
  });
  for (const v of s.gates) v.clock = 90;
  gate.clock = 0;
  g.step(0.01);
  assert.equal(s.salvo.shots, 0);
  e.z += 0.38;
  g.step(0.01);
  assert.equal(s.salvo.shots, 1);
  // Preserve the original entry threshold. Once the cable is committed,
  // allow the second shot room for recoil even on a critical first bolt.
  e.z += 0.2;
  s.signal = 100;
  assert(B.call(g));
  for (let j = 0; j < 10; j++) g.step(0.01);
  assert.equal(s.salvo.shots, 1);
  for (let j = 0; j < 80; j++) g.step(0.01);
  assert.equal(s.salvo.shots, 2);
  assert.equal(gate.fire.shots, 2);
  g.home();
});
