"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const C = require("../../js/frost/chase"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  A = require("../../js/frost/arsenal");
function field() {
  const s = F.initial(12),
    g = new F.World(s);
  assert(A.refit(g, 0, 3, 6));
  assert(D.practice(g, 0, 1));
  const m = C.state();
  C.track(g, m, 0);
  return { s, g, m, all: g.enemies, h: g.h };
}
test("overhead Tab starts at nearest, moves independently and releases a shielded target", () => {
  const { g, all } = field();
  assert.equal(C.cycle(g, null), all[0]);
  g.direction(0.51, 0.33);
  g.step(0.025);
  assert.equal(g.sight, all[0]);
  assert(!g.lock && !g.target);
  const next = C.cycle(g, null);
  assert.notEqual(next, all[0]);
  next.shield = true;
  g.step(0.025);
  assert(!g.sight);
  assert.equal(g.tally.hits, 0);
  assert(C.cycle(g, null));
  g.click({ x: 6, z: 5 });
  assert(!g.sight);
});
test("device camera settings can't inject simulation state or invalid scale", () => {
  for (const p of [
    { enabled: true, zoom: -12 },
    { enabled: 0, zoom: 1 },
    null,
    { enabled: false, zoom: 1.56 },
    { zoom: 1.25 },
  ]) {
    assert.deepEqual(C.read(JSON.stringify(p)), C.prefs());
  }
  assert.deepEqual(C.read("bad"), C.prefs());
  assert.deepEqual(C.read('{"enabled":true,"zoom":1.51,"units":5}'), { enabled: true, zoom: 1.51 });
});
test("Tab switches viable enemies without attacking, movement or save changes; released shots follow the selected opponent", () => {
  const { g, m, all, h, s } = field();
  const before = JSON.stringify(s);
  const first = m.follow;
  assert.equal(first, all[0]);
  all[2].shield = true;
  const second = C.cycle(g, m);
  assert.equal(second, all[1]);
  assert.equal(g.opponent, second);
  assert(!g.target && !g.lock);
  for (let j = 0; j < 28; j++) {
    g.step(0.025);
    C.track(g, m, 0.025);
  }
  assert.equal(h.z, 2.55);
  assert.equal(g.tally.hits, 0);
  assert.equal(JSON.stringify(s), before);
  g.direction(0.25, 1);
  g.use(0);
  assert.equal(g.art.volley.draw.target, second);
  g.direction(0, 0);
  for (let j = 0; j < 28; j++) g.step(0.025);
  assert(second.hp < second.max && first.hp === first.max);
  second.shield = true;
  C.track(g, m, 0.1);
  assert.equal(m.follow, first);
  assert.equal(g.sight, null);
  assert.equal(g.opponent, first);
  second.shield = false;
  g.click(second);
  assert.equal(g.lock, second);
  C.cycle(g, m);
  assert.equal(g.sight, first);
  assert(!g.target && !g.lock);
  g.click({ x: 4, z: 4 });
  assert.equal(g.sight, null);
  g.home();
  assert(!g.sight);
});
test("rotated keyboard vectors always agree with the projected camera axes, including both pitch limits", () => {
  const { g, m, h } = field();
  for (const d of [-6000, 0, 6000]) {
    for (let i = 0; i < 38; i++) {
      C.orbit(m, 129, d);
      C.track(g, m, 0.212, 0.62 + i / 41);
      const p = C.pose(m, h),
        front = C.movement(m, 0, -1),
        right = C.movement(m, 1, 0);
      const dx = p.tx - p.x,
        dz = p.tz - p.z;
      assert(Math.hypot(p.x - h.x, p.z - h.z) > 1);
      assert(p.y > 1.65);
      assert(Math.abs(C.wrap(Math.atan2(dx, dz) - Math.atan2(front.x, front.z))) < 1e-7);
      assert(Math.abs(front.x * right.x + front.z * right.z) < 1e-7);
      assert(Math.abs(Math.hypot(front.x, front.z) - 1) < 1e-7);
      assert(Math.abs(C.indicator(m, h, { x: h.x + front.x, z: h.z + front.z })) < 1e-7);
      assert(Math.abs(C.indicator(m, h, { x: h.x + right.x, z: h.z + right.z }) - Math.PI / 2) < 1e-7);
    }
  }
  assert.deepEqual(C.movement(null, 1, -1), { x: 1, z: -1 });
});
test("stable follow does not ping-pong across equal-distance foes, turn in free orbit or jump on a kill", () => {
  const { g, m, h, all } = field();
  all[1].x = 2;
  all[1].z = h.z;
  C.track(g, m, 0.02);
  assert.equal(m.follow, all[0]);
  all[0].hp = 0;
  const yaw = m.yaw;
  C.track(g, m, 0.02);
  assert.equal(m.follow, all[1]);
  assert(Math.abs(C.wrap(yaw - m.yaw)) < 0.078);
  C.orbit(m, 242, 0);
  const bearing = m.yaw;
  for (let j = 0; j < 20; j++) {
    all[1].z = j * 0.55;
    C.track(g, m, 0.04);
  }
  assert.equal(m.yaw, bearing);
  C.cycle(g, m);
  assert(!m.free);
  g.enemies = [];
  C.track(g, m, 0.12);
  assert(!m.follow);
  assert.equal(C.cycle(g, m), null);
});

test("a photograph finds a clear flank without issuing a camera or unit order", () => {
  const { g, h } = field();
  g.enemies.length = 1;
  const e = g.enemies[0];
  e.angle = 0;
  h.x = e.x;
  h.z = e.z + 1.6;
  const before = [h.x, h.z, e.x, e.z];
  const clear = C.portrait(g, e, 0, 4, 1.28);
  assert(Math.abs(clear.yaw) > 0.62);
  assert.deepEqual(before, [h.x, h.z, e.x, e.z]);
  assert(!g.sight && !g.lock && !g.target);
  h.z = e.z - 1.6;
  assert.deepEqual(C.portrait(g, e, 0, 4, 1.28), { yaw: 0, pitch: 0.205 });
});

test("the camera clears a low reliquary without redirecting attacks, changing orbit or flipping shoulders", () => {
  const g = new F.World(F.initial(12));
  const D = require("../../js/frost/delve");
  D.camp(g);
  const m = C.state(),
    p = g.delve.map.rooms.find((r) => r.kind === "vault").fixture;
  g.enemies = [];
  Object.assign(g.h, { x: p.x + 0.53, z: p.z + 2.1, angle: 1.074 });
  C.track(g, m, 0.1);
  assert(m.shoulder < -0.82);
  let cam = C.pose(m, g.h);
  assert(cam.x < g.h.x - 2 && cam.y > 5.2);
  assert(Math.abs(Math.atan2(cam.x - cam.tx, cam.z - cam.tz) - m.azimuth) < 1e-7);
  g.h.x = p.x - 0.439;
  C.track(g, m, 1);
  assert(m.shoulder < -0.82 && g.h.angle === 1.074 && !m.follow);
  g.enemies = [{ x: p.x - 2, z: p.z + 2, hp: 7, kind: 0 }];
  C.track(g, m, 1);
  assert(m.follow === g.enemies[0] && Math.abs(m.shoulder) < 0.01);
  g.enemies = [];
  C.orbit(m, 22, -10);
  const yaw = m.yaw;
  C.track(g, m, 1);
  assert(m.yaw === yaw && Math.abs(m.shoulder) < 0.001);
});

test("the opening stance faces the mainland guards and returns to the harbor portrait after exiting", () => {
  const g = new F.World(F.initial(0));
  const harbor = g.h.angle;
  assert(g.enter(0));
  assert(g.enemies.length > 0);
  for (const e of g.enemies) {
    const towards = (e.x - g.h.x) * Math.sin(g.h.angle) + (e.z - g.h.z) * Math.cos(g.h.angle);
    assert(towards > 0);
  }
  g.home();
  assert.equal(g.h.angle, harbor);
});

test("switching to pursuit inside the first flanking attack leaves a clear view of the knight and target", () => {
  let seed = 3;
  const g = new F.World(
    F.initial(0),
    () => {},
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  assert(g.enter(0, 1, -1, true));
  for (let i = 0; i <= 329; i++) g.step(1 / 60);
  const h = g.h,
    people = [h, ...g.enemies];
  assert.equal(g.enemies.filter((e) => F.distance(h, e) < 2).length, 3);
  const m = C.state();
  const seen = JSON.stringify(g.s);
  const nearest = g.nearest(h);
  const take = C.track(g, m, 1);
  const p = C.pose(m, h);
  assert.equal(take, nearest);
  assert.equal(JSON.stringify(g.s), seen);
  assert(!g.lock && !g.sight);
  // Independent view rays to the visor, centre of the chest and belt.
  // Project onto each other body column with actual actor positions.
  for (const q of [h, take]) {
    const dx = p.x - q.x,
      dz = p.z - q.z;
    const d2 = dx * dx + dz * dz;
    for (const b of people) {
      if (b === q) continue;
      const x = b.x - q.x,
        z = b.z - q.z;
      const t = (x * dx + z * dz) / d2;
      if (t < 0 || t > 1) continue;
      for (const y of [2.15, 1.76, 1.31]) {
        if (y + (p.y - y) * t > 2.42) continue;
        assert(Math.hypot(x - t * dx, z - t * dz) > 0.402, "foreground soldier covers the hand or head");
      }
    }
  }
});
test("a press of shields cannot flick the camera from side to side or take the manual orbit", () => {
  for (const fps of [30, 60, 144]) {
    const { g, all, h } = field();
    const m = C.state(),
      [aim, left, right] = all;
    g.lock = aim;
    Object.assign(aim, { x: h.x - 0.94, z: h.z - 0.93 });
    Object.assign(left, { x: h.x + 0.99, z: h.z - 0.84 });
    Object.assign(right, { x: h.x + 0.14, z: h.z - 1.36 });
    C.track(g, m, 1 / fps);
    const first = m.yaw;
    let sway = 0;
    for (let i = 0; i < fps * 2; i++) {
      const prev = m.yaw;
      left.z = h.z - 0.84 + Math.sin((i / fps) * 13) * 0.017;
      aim.x = h.x - 0.94 + Math.cos((i / fps) * 11) * 0.012;
      C.track(g, m, 1 / fps);
      sway += Math.abs(C.wrap(m.yaw - prev));
      assert(Math.abs(C.wrap(m.yaw - first)) < 0.075);
    }
    assert(sway < 0.13);
    aim.z = h.z + 1.17;
    right.z = h.z + 1.57;
    for (let i = 0; i < fps; i++) {
      const prev = m.yaw,
        dt = (i % 2 ? 0.667 : 1.333) / fps;
      C.track(g, m, dt);
      assert(Math.abs(C.wrap(m.yaw - prev)) < 2.44 * dt);
      assert.equal(m.follow, aim);
    }
    C.orbit(m, 115, 44);
    const own = [m.pitch, m.yaw];
    for (let i = 0; i < fps; i++) C.track(g, m, 1 / fps);
    assert.deepEqual([m.pitch, m.yaw], own);
    assert.equal(m.spin, 0);
  }
});
