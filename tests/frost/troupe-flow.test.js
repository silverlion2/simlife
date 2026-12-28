"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Crew = require("../../js/frost/troupe");
const Scenic = require("../../js/frost/scenic");
const { actors, point } = Crew;

function close(a, b) {
  assert(Math.abs(a - b) < 1e-7, a + " vs " + b);
}
function check(row, body) {
  const [a, h, b, k] = Crew.guide(row);
  const near = point(body, a, h), far = point(body, b, k);
  close(Math.min(near[1], far[1]), Math.min(h, k));
  close(body.c ** 2 + body.s ** 2, 1);
  const [x, y] = point(body, row[8], row[9]), [u, v] = point(body, row[10], row[11]);
  close(Math.hypot(x - u, y - v), Math.hypot(row[8] - row[10], row[9] - row[11]));
}
function shoulder(row, body) {
  return point(body, row[6], row[7]);
}
function held(row, body) {
  check(row, body);
  for (let k = 6; k < 14; k += 2) assert.deepEqual(point(body, row[k], row[k + 1]), row.slice(k, k + 2));
}

test("both loaded soles stay planted between uneven exposures, including reverse travel and wraps", () => {
  for (const [id, actor] of actors.entries()) {
    for (const back of [false, true]) {
      const visited = new Set();
      let prior;
      for (let n = -510; n <= 510; n++) {
        const d = (back ? -n : n) / 4;
        const pace = Scenic.pace(d);
        assert.equal(pace.index, Scenic.march(d));
        assert(Math.abs(pace.fraction) <= 0.500001);
        const row = actor.clips.run[pace.index];
        const pins = Crew.guide(row);
        const body = Crew.stride(id, pace, back);
        check(row, body);
        const foot = pace.index < 12 ? 0 : 2;
        const [x] = point(body, pins[foot], pins[foot + 1]);
        if (pace.index % 12 === 11) {
          assert(pins[1] > 1 && pins[3] > 1, "runner must release both soles between strides");
          close(x, pins[foot]);
        } else close(x + pace.delta, pins[foot]);
        if (prior) {
          const increment = (body.phase - prior.phase) * (back ? -1 : 1);
          assert(increment > 0 || increment < -23);
          assert(Math.abs(body.s - prior.s) < 0.09);
        }
        prior = body;
        visited.add(pace.index);
      }
      assert.equal(visited.size, 24);
    }
  }
});

test("the shoulder loads, crosses the blade and recovers without changing hand or projectile contact", () => {
  const before = JSON.stringify(actors);
  for (const [id, actor] of actors.entries()) {
    let prev, raw, rawJump = 0, turnJump = 0;
    for (let n = -380; n <= 425; n++) {
      const d = n / 1000;
      const row = Crew.frame(id, "attack", d);
      const body = Crew.balance(id, row, { d });
      check(row, body);
      const [x] = shoulder(row, body);
      if (prev !== undefined) {
        rawJump = Math.max(rawJump, Math.abs(row[6] - raw));
        turnJump = Math.max(turnJump, Math.abs(x - prev));
      }
      prev = x;
      raw = row[6];
      if (Math.abs(d) <= 0.012 || d === -0.38 || d === 0.425) held(row, body);
    }
    assert(turnJump < rawJump * 0.22 && turnJump < 1.2, id + " " + turnJump);
    const tilt = (d) => Crew.balance(id, Crew.frame(id, "attack", d), { d }).s;
    assert(id === 4 ? tilt(-0.155) > 0 : tilt(-0.155) < 0);
    assert(id === 1 || id === 4 ? tilt(0.085) < 0 : tilt(0.085) > 0);
    if (id !== 0 && id !== 3) continue;
    for (const shift of [0, 0.033, 0.068]) {
      const i = Crew.timeline.attack.indexOf(shift);
      for (const d of [0, 0.0034]) {
        const pose = Scenic.swing(d, shift, Crew.timeline.attack[i - 1]);
        const row = Crew.lead(id, 0, pose, -1, false);
        assert.equal(row, actor.clips.attack[i]);
        held(row, Crew.balance(id, row, { d, pose }));
      }
    }
  }
  assert.equal(JSON.stringify(actors), before);
});

test("the receiving shoulder gives way before the hips and a held guard takes less weight", () => {
  for (const [id, actor] of actors.entries()) {
    if (!actor.clips.recoil) continue;
    for (const guard of actor.clips.brace ? [true, false] : [false]) {
      const sample = (hurt, feedback = 1) => {
        const row = Crew.frame(id, guard ? "brace" : "recoil", hurt);
        const body = Crew.balance(id, row, { hurt, feedback });
        check(row, body);
        if (hurt <= 0.0034) held(row, body);
        const [x] = shoulder(row, body);
        return x - row[6];
      };
      const values = [0, 0.0034, 0.042, 0.168, 0.21].map((age) => sample(age));
      assert(values[2] < -3 && values[3] > 0);
      assert(Math.abs(sample(0.042, 0)) < Math.abs(values[2]));
      if (guard) assert(Math.abs(values[2]) < 6);
      // The other canvas can seek away and back without changing this pose.
      sample(0.205);
      close(sample(0.042), values[2]);
    }
  }
  assert.equal(Crew.recoil(0.0034, false), 0);
  assert(Crew.recoil(0.055, true) > Crew.recoil(0.055, false));
  assert(Crew.recoil(0.081, false) > Crew.recoil(0.081, true));
  assert(Crew.recoil(0.2, false) < 0);
  assert.equal(Crew.recoil(0.24, false), 0);
});

test("a finishing blow carries the body away, then settles on the authored final pose", () => {
  for (const [id, actor] of actors.entries()) {
    if (!actor.clips.fall) continue;
    for (const force of [0.62, 1.34]) {
      let prior, distance = 0;
      for (let step = 0; step <= 500; step++) {
        const dead = step / 500;
        const hurt = 0.066 + dead * 0.345;
        const row = Crew.enemy(id, 0, false, 1, hurt, dead);
        const body = Crew.balance(id, row, { hurt, force, dead });
        check(row, body);
        const next = Crew.recoil(hurt, false, true);
        assert(next >= distance);
        distance = next;
        const current = shoulder(row, body);
        if (prior) {
          assert(Math.abs(current[0] - prior[0]) < 4, id + " horizontal at " + dead);
          assert(Math.abs(current[1] - prior[1]) < 17, id + " vertical at " + dead);
        }
        if (dead === 1) held(row, body);
        prior = current;
      }
    }
  }
});
