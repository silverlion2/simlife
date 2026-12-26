"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const I = require("../../js/frost/impact");
const L = require("../../js/frost/loadpath");
const { cos, sin, PI, hypot } = Math;
function strike(age = 0.093, x = 0.317, y = 1.441, heading = 0, mass = 1) {
  return {
    span: 0.43,
    life: 0.43 - age,
    hit: {
      source: "blade",
      force: 1.15,
      x: 0,
      z: 0,
      angle: heading + PI,
      local: 1,
      yaw: 1,
      facing: heading,
      wear: { part: 1, wear: 41 },
      point: {
        x: x * cos(heading) + 0.291 * sin(heading),
        y,
        z: 0.291 * cos(heading) - x * sin(heading),
        vertical: 0,
        speed: 1.27,
        push: heading + PI,
        mass,
        elastic: 0.327,
      },
    },
  };
}
const near = (v, t) => assert(Math.abs(v - t) < 1e-10, v + " differs from " + t);
test("horizontal impulse carries the waist while the actual lever selects pitch, roll and yaw", () => {
  const right = L.support(strike(), 0),
    left = L.support(strike(0.093, -0.317), 0);
  assert(right.z < -0.083 && left.z < -0.083);
  near(right.z, left.z);
  near(right.yaw, -left.yaw);
  assert(right.pitch < 0 && right.yaw > 0.081);
  const shin = L.support(strike(0.093, 0.317, 0.17), 0);
  assert(shin.pitch > 0 && shin.y < right.y);
  const giant = L.support(strike(0.093, 0.317, 1.441, 0, 5.5), 0);
  assert(Math.abs(giant.z) < Math.abs(right.z) * 0.76);
  for (const a of [PI / 4, -0.491, 1.338, PI * 2 - 0.07]) {
    const q = L.support(strike(0.093, 0.317, 1.441, a), a);
    for (const k of Object.keys(q)) near(q[k], right[k]);
  }
  const turned = L.support(strike(), PI / 2);
  assert(turned.x > 0 && Math.abs(turned.z) < 1e-6);
});
test("stopped contacts stay planted and the delayed load is independent of step size", () => {
  assert.equal(L.support(strike(0), 0), null);
  assert.equal(L.support(strike(0.43), 0), null);
  const direct = strike();
  direct.hit.source = "direct";
  assert.equal(L.support(direct, 0), null);
  const at = L.support(strike(0.1), 0);
  for (const n of [1, 2, 4, 6, 12, 24, 60]) {
    const r = strike(0);
    for (let step = 0; step < n; step++) r.life -= 0.1 / n;
    const q = L.support(r, 0);
    for (const k of Object.keys(q)) near(q[k], at[k]);
  }
  const early = L.support(strike(0.013), 0);
  near(early.x, 0);
  near(early.y, 0);
  near(early.z, 0);
  assert(early.pitch < 0);
  const late = L.support(strike(0.42999), 0);
  assert(Math.abs(late.pitch) + Math.abs(late.z) < 1e-7);
});
test("remaining rivets yield after contact; opposite side follows later", () => {
  const instant = L.panel(strike(0), 1, 0.71);
  near(instant.pitch, 0);
  near(instant.slack, 0.3);
  const q = strike(0.013);
  const nearPlate = L.panel(q, 1, 0.71),
    remote = L.panel(q, -1, 0.31);
  assert(nearPlate.pitch > 0.042 && nearPlate.slack > 0.301);
  near(remote.pitch, 0);
  const later = L.panel(strike(0.041), -1, 0.31);
  assert(Math.abs(later.pitch) > 0.007);
  const spent = L.panel(strike(0.43), 1, 0.71);
  near(spent.pitch, 0);
  near(spent.slack, 0.71);
  const loose = L.panel(strike(0.048), 1, 0.954);
  const newFit = L.panel(strike(0.048), 1, 0.41);
  assert(loose.pitch > newFit.pitch);
});
test("detachment responds to handedness, twist, mass and downward blows without changing a hit", () => {
  const shell = { x: 0, y: 1.47, z: 0.4, radius: 0.282, invI: 32.91 };
  const unit = { knockX: 0, knockZ: -1.95 };
  const r = strike(),
    h = r.hit;
  h.part = 1;
  const original = JSON.stringify({ shell, unit, h });
  const cast = (x, y = 0.046, size = 1, hit = h) =>
    L.separate(shell, unit, hit, { x, y: y + shell.y, z: shell.z }, size, 0, 0.327);
  const west = cast(-0.189),
    east = cast(0.189);
  assert(west.wy < 0 && east.wy > 0);
  assert(cast(0.146, 0.172).wx < cast(0.146, -0.172).wx);
  const weight = cast(0.19, 0, 2.3);
  assert(weight.vz < east.vz && weight.vy < east.vy);
  const hammer = cast(0.146, 0.046, 1, { ...h, point: { ...h.point, vertical: -1.31 } });
  assert(hammer.vy < east.vy - 0.6);
  assert.equal(JSON.stringify({ shell, unit, h }), original);
  const high = { ...unit, knockX: 13, knockZ: -12 };
  for (const size of [0.37, 0.88, 1.18, 2.231]) {
    for (let k = 0; k < 330; k++) {
      const out = k * 0.31453;
      const point = { ...h.point, speed: (k % 7) + 0.04, vertical: 1.47 * sin(3 * out), push: out * 0.531 };
      const v = L.separate(shell, high, { ...h, point }, point, size, out, 0.327);
      assert(Object.values(v).every(Number.isFinite));
      assert(v.vx * sin(out) + v.vz * cos(out) > 1.485);
      assert(hypot(v.vx, v.vz) < 7.17 && v.vy > 0);
      assert(hypot(v.wx, v.wy, v.wz) < 31);
    }
  }
});
test("the live contact sampler leaves combat, stun timers, save data and random draws untouched", () => {
  function run(sample) {
    let draws = 0;
    const g = new F.World(
      F.initial(0),
      () => {},
      () => {
        draws++;
        return 0.583;
      },
    );
    g.enter(0, 1);
    g.intro = 0;
    const e = g.enemies[0];
    g.enemies = [e];
    Object.assign(e, { kind: 0, x: 0, z: 0, angle: 0, hp: 1000, max: 1000, buckler: null });
    Object.assign(g.h, { x: 0, z: 1.69, angle: PI });
    I.prepare(g, e);
    e.strain = I.limit(e) - 0.003;
    g.hit(e, 13, "blade", g.h, 1);
    assert(!e.wind && e.reaction.hit.broken && e.stun > 0.4);
    for (let i = 0; i < 120; i++) {
      g.step(1 / 120);
      if (sample)
        for (let k = 0; k < 4; k++) {
          L.support(e.reaction, e.angle, 0.91);
          for (const side of [-1, 0, 1]) L.panel(e.reaction, side, (e.fasteners?.[side + 1] || 0) * 0.01);
        }
    }
    return {
      save: g.s,
      tally: g.tally,
      draws,
      position: [e.x, e.z],
      armor: [e.dents, e.fasteners],
      hp: e.hp,
      clock: g.time,
    };
  }
  assert.deepEqual(run(true), run(false));
});
test("linked saber and pole cuts keep both ends on their measured contact surface", () => {
  for (const arm of [5, 6]) {
    const impact = strike();
    impact.hit.point.arm = arm;
    for (const source of ["blade", "cross"]) {
      impact.hit.source = source;
      assert.equal(L.support(impact, 0), null);
      assert.equal(L.panel(impact, 1, 0.24), null);
    }
    impact.hit.source = "riposte";
    assert(L.support(impact, 0)?.yaw > 0);
    assert(L.panel(impact, 1, 0.24)?.pitch);
  }
});
