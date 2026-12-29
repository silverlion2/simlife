"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const V = require("../../js/frost/voyage");
const I = require("../../js/frost/impact");
const C = require("../../js/frost/catacomb");
const H = require("../../js/frost/hollows");
const D = require("../../js/frost/delve");
const A = require("./fauna-rig")(["warden", "deepfolk", "striders", "founder"]);
A.configure(true);

const position = (p) => p.getWorldPosition(new A.T.Vector3());
const rotation = (p) => p.getWorldQuaternion(new A.T.Quaternion());
const world = () => new F.World(F.initial(0), () => {}, () => 0.332);
function clock() {
  const g = world();
  g.zone = 4;
  g.intro = 0;
  g.h.x = 0;
  g.h.z = 4;
  const u = V.sentinel(g);
  g.enemies = [u];
  return { g, u };
}
function boiler() {
  const g = world();
  D.camp(g);
  const r = g.delve.map.rooms[C.dock];
  const u = H.unit(g.delve, r, 4, r.x, r.z, 0);
  g.intro = 0;
  g.h.z = u.z + 4;
  g.h.x = u.x;
  g.enemies = [u];
  return { g, u };
}
function frozen(a, u, t, interrupt) {
  const { pose, hitSurface } = a.userData;
  const vertices = hitSurface.geom.attributes.position.array;
  const before = vertices.slice();
  interrupt();
  pose(u, t);
  for (let i = 0; i < before.length; i++)
    if (Math.abs(vertices[i] - before[i]) > 1e-6) assert.fail("contact moved at vertex " + i);
  const first = vertices.slice();
  pose(u, t);
  assert.deepEqual(vertices, first);
}
const key = (actor) => actor.children[0].children[6].children[0].children[0];

test("the Keeper finishes the downstroke at each cast and recovers with the key above the deck", () => {
  const a = A.keeper(), still = A.keeper(true);
  const hand = key(a), cog = hand.children[0];
  for (const [turn, hz] of [60, 30, 120].entries()) {
    const { g, u } = clock();
    const dt = 1 / hz;
    u.cool = 0;
    u.turn = turn;
    g.ai(u, dt);
    assert.equal(u.intent.shape, ["hands", "eclipse", "hour"][turn]);
    // Seek into a real telegraph. AI resolves before the end-of-tick
    // hazard countdown, as in World.step.
    u.intent.t = 0.437;
    a.userData.pose(u, 8);
    const start = position(cog);
    let previous = start, q = rotation(hand), travel = 0, peak = 0, angular = 0, casts = 0;
    for (let i = 1; i <= hz; i++) {
      const pending = !!u.intent, t = 8 + i * dt;
      g.ai(u, dt);
      if (u.intent) u.intent.t -= dt;
      a.userData.pose(u, t);
      const p = position(cog), w = rotation(hand);
      assert.ok(A.motion.support(a.userData.hitSurface.parts) > 0.036);
      travel = Math.max(travel, p.distanceTo(start));
      peak = Math.max(peak, hz * p.distanceTo(previous));
      angular = Math.max(angular, hz * w.angleTo(q));
      if (pending && !u.intent) {
        casts++;
        assert.equal(u.swing, 0.54);
        still.userData.pose(u, t);
        assert.ok(p.distanceTo(position(key(still).children[0])) < 1e-6);
      }
      previous = p;
      q = w;
    }
    assert.equal(casts, 1);
    assert.ok(travel > 1.4 && peak < 20 && angular < 13, JSON.stringify({ turn, travel, peak, angular }));
  }
  A.release(a);
  A.release(still);
});

test("the shell switches immediately but the dial, vanes and suspended body coast through a guard break", () => {
  const a = A.keeper();
  const body = a.children[0], dial = body.children[2], vane = body.children[4];
  const shell = a.children.find((o) => o.material?.wireframe);
  for (const hz of [30, 60, 120]) {
    const { g, u } = clock();
    u.cool = 8;
    const dt = 1 / hz;
    a.userData.pose(u, 51);
    let y = body.position.y, z = dial.rotation.z, r = rotation(vane);
    let top = y, low = y, speed = 0, rate = 0;
    for (let i = 1; i <= hz; i++) {
      if (i === 2) u.hp -= V.guard(g, u, u.max);
      if (i === hz / 2) for (const h of g.enemies) if (h.anchor) h.hp = 0;
      g.ai(u, dt);
      a.userData.pose(u, 51 + i * dt);
      assert.equal(shell.visible, u.shield);
      assert.equal(a.rotation.y, u.angle);
      assert.ok(A.motion.support(a.userData.hitSurface.parts) > 0.036);
      const delta = hz * (dial.rotation.z - z), q = rotation(vane);
      assert.ok(delta >= 0.147 && delta < 0.721, delta);
      speed = Math.max(speed, hz * Math.abs(body.position.y - y));
      rate = Math.max(rate, hz * q.angleTo(r));
      y = body.position.y;
      z = dial.rotation.z;
      r = q;
      top = Math.max(top, y);
      low = Math.min(low, y);
    }
    assert.ok(!u.shield && u.stun > 0 && top - low > 0.42);
    assert.ok(speed < 5.5 && rate < 8.2, JSON.stringify({ hz, speed, rate }));
  }
  const { g, u } = clock();
  a.userData.pose(u, 18);
  frozen(a, u, 18, () => {
    u.flash = 0.14;
    I.blow(g, u, g.h, "steel", 17, true, 0, 2.27, 1);
  });
  const rest = rotation(body);
  I.decay(u, 0.05);
  a.userData.pose(u, 18.05);
  assert.ok(rotation(body).angleTo(rest) > 0.04);
  frozen(a, u, 18.05, () => {});
  A.release(a);
});

test("the Keeper settles on its casing and pivots the long key without dropping it through the deck", () => {
  const a = A.keeper(), { pose, hitSurface } = a.userData, grip = key(a);
  const { u } = clock();
  u.stun = 1.47;
  pose(u, 11);
  u.hp = 0;
  const start = a.children[0].position.y;
  let q = rotation(grip);
  for (let i = 1; i <= 42; i++) {
    u.fall = i / 60;
    pose(u, 11 + u.fall);
    const next = rotation(grip);
    assert.ok(next.angleTo(q) < 0.22, "wrist jump at " + i);
    assert.ok(A.motion.support(hitSurface.parts) > 0.035);
    q = next;
  }
  assert.ok(start - a.children[0].position.y > 0.6);
  u.fall = 0.961;
  pose(u, 11 + u.fall);
  assert.ok(A.motion.support(hitSurface.parts) < -3, "the corpse still needs to sink");
  A.release(a);
});

test("the founder pivots on the chassis, then seats six or eight burners on the committed rays", () => {
  const a = A.founder(), { pose, emitter, vents } = a.userData, body = emitter.parent;
  for (const phase of [0, 1]) {
    const { g, u } = boiler();
    const hz = phase ? 60 : 30;
    const dt = 1 / hz;
    pose(u, 2);
    const rest = rotation(body);
    let previous = rest, peak = 0, nozzle = rotation(vents[5]), rate = 0;
    g.h.z = u.z - 4;
    u.phase = phase;
    H.begin(g, u, 7);
    const order = u.order;
    for (let i = 0; u.order && i <= Math.ceil(order.max * hz); i++) {
      H.step(g, u, dt);
      const left = order.t;
      pose(u, 2 + order.max - left);
      assert.equal(order.t, left);
      assert.equal(a.rotation.y, u.angle);
      const current = rotation(body), head = rotation(vents[5]);
      peak = Math.max(peak, current.angleTo(previous) * hz);
      rate = Math.max(rate, head.angleTo(nozzle) * hz);
      previous = current;
      nozzle = head;
      if (left > 0.123) continue;
      assert.equal(vents.filter((p) => p.scale.x > 0.05).length, phase ? 8 : 6);
      for (const [j, ray] of order.marks.entries()) {
        const p = position(vents[j]);
        const off = (p.x - u.x) * Math.cos(ray.angle) - (p.z - u.z) * Math.sin(ray.angle);
        assert.ok(Math.abs(off) < 1e-6 && p.y > 1.72, [j, off, p.y]);
      }
    }
    assert.equal(u.last, order);
    assert.ok(previous.angleTo(rest) > 2.97 && peak < 8.5 && rate < 14, JSON.stringify({ peak, rate }));
  }
  A.release(a);
});

test("a broken order vents the loaded cylinders without snapping the fists on the impact frame", () => {
  const a = A.founder(), { emitter, pose } = a.userData;
  const body = emitter.parent, fist = body.children[1].children[0].children[0];
  for (const [id, hz] of [[6, 60], [7, 30], [8, 120]]) {
    const { g, u } = boiler();
    const dt = 1 / hz;
    H.begin(g, u, id);
    u.order.t = 0.178;
    pose(u, 10);
    const sample = () => position(fist).sub(a.position);
    let last = sample(), q = rotation(fist), y = body.position.y;
    let step = 0, spin = 0, speed = 0, total = 0;
    const count = id === 8 ? Math.floor(hz * 0.3) : 3;
    for (let i = 1; i < hz * 0.85; i++) {
      const t = 10 + i * dt;
      I.decay(u, dt);
      H.step(g, u, dt);
      pose(u, t);
      if (i === count) {
        if (id === 8) assert.ok(u.rush && u.rush.age > 0.05);
        else assert.equal(u.order.id, id);
        frozen(a, u, t, () => {
          u.stun = 0.65;
          H.contact(g, u, { broken: true });
          I.blow(g, u, g.h, "steel", 17, true, 0, 2.27, 1);
        });
      }
      const next = sample(), cur = rotation(fist);
      total += next.distanceTo(last);
      step = Math.max(step, hz * next.distanceTo(last));
      spin = Math.max(spin, hz * cur.angleTo(q));
      speed = Math.max(speed, hz * Math.abs(body.position.y - y));
      assert.ok(A.motion.support(a.userData.hitSurface.parts) > 0);
      last = next;
      q = cur;
      y = body.position.y;
    }
    assert.ok(!u.rush && !u.order && total > 0.95);
    assert.ok(step < 16 && speed < 4.6 && spin < 17, JSON.stringify({ id, step, speed, spin }));
  }
  A.release(a);
});

test("opposite feet carry the furnace around a curve without dragging a loaded pad", () => {
  const a = A.founder(), { pose, hitSurface } = a.userData;
  const { u } = boiler();
  pose(u, 1);
  const feet = [...new Set(hitSurface.parts.map((p) => p.joint))].filter(
    (o) => Math.abs(o.position.y - 0.192) < 1e-6,
  );
  assert.equal(feet.length, 4);
  const pads = feet.map((o) => hitSurface.parts.filter((p) => p.joint === o));
  const previous = [], stamps = [0, 0, 0, 0];
  let slip = 0, count = 0;
  for (let i = 1; i <= 91; i++) {
    const step = H.stats[4][1] / 60;
    u.angle += 1.9 / 60;
    u.walk += 3.376 * step;
    u.x += Math.sin(u.angle) * step;
    u.z += Math.cos(u.angle) * step;
    pose(u, 1 + i / 60);
    let support = 0;
    for (const [j, foot] of feet.entries()) {
      const height = A.motion.support(pads[j]);
      assert.ok(height > 0);
      if (height > 0.006) {
        previous[j] = null;
        continue;
      }
      const p = position(foot);
      if (!previous[j]) stamps[j]++;
      else if (i > 18) {
        slip += 60 * p.distanceTo(previous[j]);
        count++;
      }
      previous[j] = p;
      support++;
    }
    assert.ok(support >= 2);
  }
  assert.ok(stamps.every((n) => n >= 3) && count > 100 && slip / count < 0.02);
  A.release(a);
});

test("a boss breach loads the suspension after contact and a wall recovery never fires the rams again", () => {
  const a = A.founder(), { pose, emitter } = a.userData;
  const body = emitter.parent, hand = body.children[1].children[0].children[0];
  const { g, u } = boiler();
  H.begin(g, u, 7);
  u.order.t = 0.086;
  u.strain = I.limit(u) - 0.01;
  pose(u, 1);
  const before = position(hand), y = body.position.y;
  const hit = I.blow(g, u, g.h, "steel", 17, true, 0, 2.27, 1);
  H.contact(g, u, hit);
  assert.ok(hit.broken && u.breach > 0 && !u.stun && !u.order);
  pose(u, 1);
  assert.ok(position(hand).distanceTo(before) < 1e-6);
  for (let i = 1; i <= 15; i++) {
    const old = body.position.y;
    g.ai(u, 1 / 60);
    pose(u, 1 + i / 60);
    assert.ok(Math.abs(body.position.y - old) < 0.092);
  }
  assert.ok(y - body.position.y > 0.24);

  const { g: run, u: engine } = boiler();
  H.begin(run, engine, 8);
  const order = engine.order;
  order.t = 0.086;
  run.h.x += 3.24;
  pose(engine, 9);
  let woke = false;
  for (let i = 1; i <= 80; i++) {
    const stunned = engine.stun > 0, previous = rotation(hand);
    run.ai(engine, 1 / 60);
    pose(engine, 9 + i / 60);
    if (stunned && !engine.stun) {
      assert.ok(order.crash && engine.recover > 0.27);
      woke = true;
    }
    if (woke) assert.ok(rotation(hand).angleTo(previous) < 0.061);
  }
  assert.ok(woke && !engine.rush && !engine.order);
  A.release(a);
});

test("a founder turntable matches real travel while a wall stops the same walk clock in combat", () => {
  const { g, u } = boiler();
  const actors = Array.from({ length: 4 }, () => A.hollow(4));
  const [preview, moving, blocked, idle] = actors.map((a) => a.userData);
  for (let i = 0; i < 9; i++) {
    const t = i * 0.043;
    const sample = { ...u, walk: 0.56 * i, stun: -0.03 };
    preview.pose(sample, t);
    moving.pose({ ...sample, z: u.z + sample.walk / 3.376 }, t, g);
    blocked.pose(sample, t, g);
    idle.pose(u, t, g);
    assert.equal(actors[0].position.z, u.z);
    assert.equal(actors[2].position.z, u.z);
  }
  const vertices = (d) => d.hitSurface.geom.attributes.position.array;
  const a = vertices(preview), b = vertices(moving), rest = vertices(idle);
  assert.deepEqual(vertices(blocked), rest);
  let changed = 0, error = 0;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - rest[i]) > 0.02) changed++;
    error = Math.max(error, Math.abs(a[i] - b[i]));
  }
  assert.ok(changed > a.length * 0.5 && error < 1e-5, JSON.stringify({ changed, error }));
  for (const actor of actors) A.release(actor);
});
