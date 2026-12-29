"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../js/frost/wild"),
  P = require("../../js/frost/partners");
const A = require("./fauna-rig")(["paws", "hydraulics", "creatures"]);
const { T } = A;
const vector = () => new T.Vector3();
const rates = [30, 60, 120];

function rig(id, bonded = false) {
  const actor = A.creature(id),
    data = actor.userData,
    body = data.press?.frame ?? data.tack,
    legs = data.paws ?? data.press?.legs ?? [];
  const pads = legs.map((l) => data.hitSurface.parts.filter((p) => p.joint === l.foot));
  const scale = bonded ? P.sizes[id - 1] : 1;
  const parent = new T.Group();
  actor.scale.setScalar(scale);
  parent.add(actor);
  const at = { x: 1, z: -3 };
  const unit = { hp: 1, max: 1, x: 0, z: 0, angle: 0, walk: 0, creature: id, bonded };
  if (bonded) unit.footOrigin = at;
  function pose(t) {
    if (bonded) parent.position.set(at.x, 0, at.z);
    else Object.assign(unit, at);
    data.pose(unit, t);
    parent.updateMatrixWorld(true);
    assert.equal(actor.rotation.y, unit.angle);
    assert.equal(actor.position.x, unit.x);
    assert.equal(actor.position.z, unit.z);
  }
  const sole = (i) => A.motion.support(pads[i]) / scale;
  return { unit, at, actor, data, body, legs, scale, pose, sole, close: () => A.release(actor) };
}

function reverse(id, hz, pet) {
  const r = rig(id, pet);
  const readings = [];
  let last,
    peak = 0,
    airborne = 0;
  for (let i = 0; i <= hz * 1.2; i++) {
    if (i) r.unit.angle = Math.PI;
    r.pose(1 + i / hz);
    const q = r.body.getWorldQuaternion(new T.Quaternion());
    if (last) peak = Math.max(peak, q.angleTo(last) * hz);
    last = q;
    if (r.legs.length && r.legs.every((_, j) => r.sole(j) > 0.006)) airborne++;
    if ([0.1, 0.2, 0.4, 0.6, 1.2].includes(i / hz)) {
      const aim = vector().set(0, 0, 1).applyQuaternion(q);
      readings.push(Math.atan2(aim.x, aim.z));
    }
  }
  const tag = JSON.stringify({ id, hz, pet, peak, airborne, readings });
  assert.ok(peak < 14.5 && peak > 5, tag);
  assert.equal(airborne, 0, tag);
  assert.ok(readings[0] > 0.14 && readings[0] < 1.1 && Math.abs(readings.at(-1)) > 3.02, tag);
  r.close();
  return readings;
}
test("reversing through 180 degrees keeps support and consistent world bearings at PC frame rates", () => {
  for (const id of [1, 2, 3]) {
    const ref = reverse(id, 60, false);
    for (const hz of rates) {
      const angles = reverse(id, hz, hz === 60);
      assert.ok(
        angles.every((a, i) => Math.abs(a - ref[i]) < 0.006),
        JSON.stringify({ id, hz, angles }),
      );
    }
  }
});

// Trigger from a moving approach. The partner uses its shorter command
// window, scaled parent and the position supplied by the companion path.
function strike(id, hz, bonded, sample) {
  const r = rig(id, bonded);
  const b = bonded ? P.power(id - 1, 1) : W.beasts[id - 1];
  const hunt = Object.assign(W.demo(id, 0).hunt, { span: b.span, max: b.wind });
  const distance = (p) => 5 * r.scale * p * p * (3 - 2 * p);
  let last = 0;
  for (let i = 0; i <= hz * (1 + b.wind + b.span); i++) {
    const t = i / hz,
      age = t - 0.6,
      active = age - b.wind;
    if (age < 0) {
      const step = W.beasts[id - 1].speed / hz;
      r.unit.walk += step * (bonded ? 3.14 : id === 2 ? 4.11 : 3.71);
      r.at.z += step;
    } else {
      r.unit.hunt = active < b.span ? hunt : null;
      hunt.time = Math.max(0, -active);
      hunt.active = Math.max(0, active);
      hunt.fired = active >= 0;
      if (id === 1) {
        const z = distance(W.progress(hunt));
        r.at.z += z - last;
        last = z;
      }
    }
    r.pose(1 + t);
    if (age >= 0) sample(r, active / b.span, W.charge(hunt));
  }
  r.close();
}
test("a missed pounce reaches down on both forepaws before the hocks and absorbs the landing", () => {
  for (const bonded of [false, true])
    for (const hz of rates) {
      const land = [];
      let low = 2,
        high = 0;
      strike(1, hz, bonded, (r, p) => {
        for (const [j] of r.legs.entries()) {
          const sole = r.sole(j);
          assert.ok(sole > 0.0039);
          if (p > 0.5 && sole < 0.006) land[j] ??= p;
        }
        if (p >= 1) {
          low = Math.min(low, r.body.position.y);
          high = Math.max(high, r.body.position.y);
        }
      });
      const tag = JSON.stringify({ hz, bonded, land, low, high });
      assert.ok(Math.max(land[0], land[1]) < Math.min(land[2], land[3]), tag);
      assert.ok(land.every((p) => p > 0.82 && p < 1.12) && low < 0.94 && high > 1.05, tag);
    }
});
test("a cocking press keeps three grounded toes and six fixed supports through the return stroke", () => {
  for (const bonded of [false, true])
    for (const hz of rates) {
      const anchor = [];
      let peak = 0,
        checks = 0;
      strike(2, hz, bonded, (r, p, charge) => {
        let grounded = 0;
        for (const [j, l] of r.legs.entries()) {
          const sole = r.sole(j);
          assert.ok(sole > 0.0039);
          if (sole < 0.006) grounded++;
          peak = Math.max(peak, sole);
          if (charge < 0.41 || p >= 0.75) continue;
          const q = l.foot.getWorldPosition(vector());
          anchor[j] ??= q;
          assert.ok(q.distanceTo(anchor[j]) < 1e-5);
          checks++;
        }
        assert.ok(grounded >= 3, JSON.stringify({ hz, bonded, p, charge, grounded }));
      });
      assert.ok(peak > 0.1 && checks > 72);
    }
});
test("owl dive leads with the shoulder, catches with the wrist and keeps the primaries off the floor", () => {
  for (const bonded of [false, true])
    for (const hz of rates) {
      let shoulder,
        wrist,
        bottom,
        low = 3,
        gap = 2;
      strike(3, hz, bonded, (r, p) => {
        gap = Math.min(gap, A.motion.support(r.data.hitSurface.parts) / r.scale);
        if (p < 0 || p > 1) return;
        const hand = r.data.pinion[2];
        if (hand.parent.rotation.z < 0) shoulder ??= p;
        if (hand.rotation.y < -0.18) wrist ??= p;
        if (r.body.position.y < low) {
          low = r.body.position.y;
          bottom = p;
        }
      });
      const tag = JSON.stringify({ hz, bonded, shoulder, wrist, bottom, gap });
      assert.ok(shoulder < wrist && wrist < bottom && bottom < 0.73 && gap > 0.075, tag);
    }
});

test("a side impulse loads a hip or wrist, reverses and settles on the same combat root", () => {
  for (const id of [1, 2, 3]) {
    const left = rig(id),
      right = rig(id);
    const joint = (r) =>
      r.data.paws?.[1].a.position.y ?? r.data.press?.legs[3].hip.position.y ?? r.data.pinion[2].rotation.z;
    let rebound = 0,
      load = 0,
      last = 0;
    for (let i = 0; i <= 36; i++) {
      for (const r of [left, right]) {
        r.unit.flex = i && i <= 3 ? { x: r === left ? -0.14 : 0.14, z: 0, y: 0, r: 0 } : null;
        r.pose(1 + i / 60);
      }
      const roll = left.body.rotation.z - right.body.rotation.z;
      if (i === 2) load = Math.abs(joint(left) - joint(right));
      if (i > 6) rebound = Math.min(rebound, roll);
      last = Math.abs(roll) + Math.abs(joint(left) - joint(right));
    }
    assert.ok(load > 0.035 && rebound < -0.004 && last < 0.0004, JSON.stringify({ id, load, rebound, last }));
    left.close();
    right.close();
  }
});

test("interrupting wind-up or flight preserves every contact vertex at the hit-stop timestamp", () => {
  for (const id of [1, 2, 3])
    for (const phase of [0.49, 0.7, 0.82]) {
      const r = rig(id);
      r.unit.hunt = W.demo(id, phase).hunt;
      r.pose(1);
      const pos = r.data.hitSurface.geom.attributes.position.array;
      const old = pos.slice();
      r.unit.stun = 0.27;
      W.interrupt({ emit() {} }, r.unit);
      for (let i = 0; i < 2; i++) {
        r.pose(1);
        assert.ok(
          old.every((v, j) => Math.abs(v - pos[j]) < 1e-6),
          "contact shifted " + [id, phase],
        );
      }
      for (let i = 1; i <= 17; i++) r.pose(1 + i / 60);
      assert.ok(
        old.some((v, j) => Math.abs(v - pos[j]) > 0.08),
        "no recovery " + [id, phase],
      );
      r.close();
    }
});
