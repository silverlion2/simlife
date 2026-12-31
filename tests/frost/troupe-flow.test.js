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

// Project through the same mirrored, scaled stage transform as the
// adversary. A continuous shoulder alone can hide a weapon snapping up.
function fallen(id, hurt, force, feedback) {
  const dead = Crew.fallAge(hurt);
  const row = Crew.enemy(id, 0, false, 1, hurt, dead);
  const body = Crew.balance(id, row, { hurt, force, feedback, dead });
  const shift = 17 * force * (feedback ? 1 : 0.45) * Crew.recoil(hurt, false, true);
  const marks = [6, 8, 10].map((k) => {
    const [x, h] = point(body, row[k], row[k + 1]);
    return [shift - x * Crew.build[id], h * Crew.build[id]];
  });
  return { row, marks };
}
function distance([x, y], [u, v]) {
  return Math.hypot(x - u, y - v);
}

test("fatal hits continue the exact recoil grip until the knee joins the common fall", () => {
  const { fall, kneel } = Crew.timeline;
  assert.deepEqual(kneel, fall.slice(1, fall.indexOf(0.237)));
  assert.equal(Crew.fallAge(0.066), 0);
  close(Crew.fallAge(0.411), 1);
  for (let id = 6; id < 12; id++) {
    const { clips } = actors[id];
    const start = Crew.frame(id, "recoil", 0.057);
    const sequence = [start, ...clips.kneel, ...clips.fall.slice(fall.indexOf(0.237))];
    for (const [i, t] of fall.entries()) {
      const age = 0.066 + 0.345 * t;
      assert.equal(Crew.enemy(id, 0, false, 1, age, Crew.fallAge(age)), sequence[i]);
      if (age < 0.249) {
        const live = Crew.enemy(id, 0, false, 1, age, 0);
        assert(clips.recoil.includes(live) || clips.settle.includes(live));
      }
    }
    for (const feedback of [0, 1]) for (const force of [0.62, 1.34]) {
      const sample = (t) => fallen(id, 0.066 + 0.345 * t, force, feedback);
      const initial = sample(0);
      assert.equal(initial.row, start);
      assert.equal(sample(1e-8).row, start);
      for (const [k, p] of sample(1e-8).marks.entries()) assert(distance(initial.marks[k], p) < 0.0001);
      // Include both ends of the entry. Moving a grip jump to the
      // following exposure or the first shared frame is just as visible.
      for (let i = 1; i < fall.length; i++) {
        const mid = (fall[i - 1] + fall[i]) / 2;
        const a = sample(mid - 1e-8), b = sample(mid + 1e-8);
        const limits = fall[i] <= 0.237 ? [5, 13, 10] : [8, 35, 13];
        for (const [k, p] of b.marks.entries())
          assert(distance(a.marks[k], p) < limits[k], [id, i, k, feedback, force].join(" "));
      }
      assert.deepEqual(sample(0), initial);
    }
  }
});

test("the long polearm stays on its arc through hit-stop and the end of the fall", () => {
  const id = Crew.foe(2, false);
  const at = 3.713;
  const plan = { hits: [{ at, finish: true }], counters: [1.04, 2.96] };
  for (const hz of [30, 60]) {
    const dt = 1 / (10 * hz);
    for (let offset = 0; offset < 50; offset++) {
      let previous;
      const seen = new Set();
      for (let s = dt * offset / 50; s < 0.412 * 0.172; s += dt) {
        const hurt = Scenic.contact(plan, Scenic.beat(Scenic.tick(at) + s), 1) - at;
        const { row, marks } = fallen(id, hurt, 1.34, 1);
        if (Crew.fallAge(hurt)) seen.add(row);
        if (previous) assert(distance(previous, marks[1]) < (hz === 60 ? 27 : 50));
        previous = marks[1];
      }
      assert(seen.size >= (hz === 60 ? 20 : 15));
    }
  }
});

function survivor(id, t, d, hurt, next = Infinity, feedback = 1) {
  const row = Crew.enemy(id, t, false, d, hurt, 0, next);
  const body = Crew.balance(id, row, { t, d, hurt, feedback });
  const step = Scenic.counterStep(d);
  const shift = 17 * (1 - step) * Crew.recoil(hurt, false) * (feedback ? 1 : 0.45);
  const marks = [6, 8, 10].map((i) => {
    const [x, h] = point(body, row[i], row[i + 1]);
    return [shift - x * Crew.build[id], h * Crew.build[id]];
  });
  return { row, marks };
}

test("a glancing blow settles at the original deadline or stays raised for a rapid second hit", () => {
  for (let id = 6; id < 12; id++) {
    const { clips } = actors[id];
    for (let phase = 0; phase < 18; phase++) {
      const t = phase / 8;
      let last = survivor(id, t, 1, 0.211);
      for (let n = 212; n <= 249; n++) {
        const current = survivor(id, t, 1, n / 1000);
        if (n === 242) assert.equal(current.row, clips.settle[0]);
        if (n === 249) assert.equal(current.row, Crew.travel(id, t, false));
        assert(distance(last.marks[1], current.marks[1]) < 18);
        last = current;
      }
    }
    const ready = survivor(id, 0, -0.181, 0.239, 0.001);
    const hit = survivor(id, 0, -0.18, 0);
    assert.equal(ready.row, Crew.frame(id, "recoil", 0.206));
    assert.equal(hit.row, clips.recoil[0]);
    assert(distance(ready.marks[1], hit.marks[1]) < 8);
    assert.equal(survivor(id, 0, -0.181, 0.239, 0.001).row, ready.row);
  }
});

test("a raised weapon joins the windup once and no late recoil interrupts a committed counter", () => {
  for (let id = 6; id < 12; id++) {
    for (const gap of [0.18, 0.31, 0.33, 0.34, 0.42]) {
      for (const feedback of [0, 1]) {
        let previous;
        for (let n = 0; n <= Math.min(250, (gap - 0.127) * 1000); n++) {
          const hurt = n / 1000, d = hurt - gap;
          const now = survivor(id, 0, d, hurt, Infinity, feedback);
          if (hurt <= 0.0034) assert.equal(now.row, actors[id].clips.recoil[0]);
          if (d >= -0.128 || hurt >= 0.249) assert.equal(now.row, Crew.frame(id, "attack", d));
          if (previous) {
            assert(distance(previous.marks[0], now.marks[0]) < 7, [id, gap, hurt].join(" "));
            assert(distance(previous.marks[1], now.marks[1]) < 40);
            assert(distance(previous.marks[2], now.marks[2]) < 25);
          }
          previous = now;
        }
      }
    }
    // The last lane hits just before the boss counters. The blow's
    // timer is still active at +.128, but that attack already landed.
    for (const gap of [0.07, 0.09, 0.1]) {
      for (let n = 0; n <= 249; n++) {
        const hurt = n / 1000, d = hurt - gap;
        const { row } = survivor(id, 0, d, hurt);
        assert.equal(row, Crew.frame(id, "attack", d));
        if (d === 0) held(row, Crew.balance(id, row, { d, hurt }));
      }
    }
  }
});

test("new recoil, brace and collapse poses break up the largest authored shoulder steps", () => {
  const peak = (frames) => {
    let max = 0;
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1], b = frames[i];
      max = Math.max(max, Math.hypot(a[6] - b[6], a[7] - b[7]));
    }
    return max;
  };
  for (const [key, stride, ratio, count] of [["recoil", 2, 0.60, 8], ["brace", 2, 0.56, 2], ["fall", 3, 0.39, 6]]) {
    let seen = 0;
    for (const [id, actor] of actors.entries()) {
      const frames = actor.clips[key];
      if (!frames) continue;
      seen++;
      // The original keyframes are still embedded at even intervals.
      const original = frames.filter((_, i) => i % stride === 0);
      assert(peak(frames) < peak(original) * ratio, `${key} jumped on actor ${id}`);
      for (const [i, age] of Crew.timeline[key].entries()) {
        assert.equal(Crew.frame(id, key, age), frames[i]);
        const options = key === "fall" ? { dead: age } : { hurt: age };
        check(frames[i], Crew.balance(id, frames[i], options));
      }
    }
    assert.equal(seen, count);
  }
});

// Sample the same rigid transformation as the theatre. Apply its
// formation offset before checking a foot or the head of a weapon.
function landmarks(id, row, body, travel) {
  check(row, body);
  const pins = Crew.guide(row);
  const scale = Crew.build[id] * 1.5;
  return [row.slice(6, 8), row.slice(8, 10), row.slice(10, 12), pins.slice(0, 2), pins.slice(2, 4)]
    .map(([x, h]) => {
      const [u, v] = point(body, x, h);
      return [(u + travel) * scale, v * scale];
    });
}

test("the last running stride and the first charge meet the new atlas on a planted sole", () => {
  for (const [id, { clips }] of actors.entries()) {
    // A formation offset changes when each character switches sheets.
    // Find the displayed handoff without copying the selection formula.
    const sample = (d) => {
      const { frame, body, offset } = Crew.march(id, d, Scenic.pace, { back: false, feedback: 1 });
      return { frame, marks: landmarks(id, frame, body, d + offset) };
    };
    for (const braking of clips.depart ? [true, false] : [true]) {
      let left = braking ? -48 : 0, right = braking ? -0.001 : 38;
      for (let j = 0; j < 16; j++) {
        const mid = (left + right) / 2;
        if (clips.run.includes(sample(mid).frame) === braking) left = mid;
        else right = mid;
      }
      const a = sample(left), b = sample(right);
      assert.equal(a.frame, braking ? clips.run[14] : clips.depart.at(-1));
      assert.equal(b.frame, braking ? clips.arrive[0] : clips.run[6]);
      assert.notEqual(Crew.sheet(a.frame), Crew.sheet(b.frame));
      const sole = braking ? 4 : 3;
      assert(distance(a.marks[sole], b.marks[sole]) < 0.25, "sliding boot " + id);
      assert(distance(a.marks[0], b.marks[0]) < 0.9, "rolling shoulder " + id);
      assert(distance(a.marks[1], b.marks[1]) < 6, "swinging weapon " + id);
    }
  }
});

test("a last stride hands off to the opening guard without a sword, shoulder or heel jump", () => {
  for (const [id, actor] of actors.entries()) {
    const sample = (d) => {
      const { frame, body, offset } = Crew.march(id, d, Scenic.pace, { back: false, feedback: 1 });
      return { frame, marks: landmarks(id, frame, body, d + offset) };
    };
    let before;
    const seen = new Set();
    for (let i = -380; i < 0; i++) {
      const { frame, marks } = sample(i / 10);
      if (!actor.clips.arrive.includes(frame)) continue;
      seen.add(frame);
      if (before) {
        assert(distance(marks[0], before[0]) < 3.2, "shoulder " + id);
        assert(distance(marks[1], before[1]) < 21, "weapon " + id);
        assert(Math.abs(marks[4][0] - before[4][0]) < 0.24, "rear sole " + id);
      }
      before = marks;
    }
    assert.equal(seen.size, 7);
    // Test before and after with no playback history. A former cut
    // put the blade 178 px away on an 1800-wide theatre.
    const d = Crew.opening(0, -0.34);
    close(d, -0.38);
    const last = sample(-0.001).marks;
    for (const t of [0, 1.664, 4.735, 35.2]) {
      const first = id === 0 || id === 3 ? Crew.lead(id, t, d, -1, false) : Crew.travel(id, t, false);
      const body = Crew.balance(id, first, { t, d, feedback: 1 });
      const marks = landmarks(id, first, body, 0);
      const bound = [6.1, 8.4, 6.5, 1.7, 1.7];
      for (const [k, pt] of marks.entries())
        assert(distance(pt, last[k]) < bound[k], [id, k, distance(pt, last[k])].join(" "));
    }
    for (const d of [-0.22, -0.09, -0.019, 0, 0.033, 0.068, 0.135])
      close(Crew.opening(0.34 + d, d), d);
  }
});

test("departure and retreat transfer weight between actual soles, including held and broken guards", () => {
  for (let id = 0; id < 6; id++) {
    const { clips } = actors[id];
    const depart = new Set();
    let stride;
    for (let i = 0; i < 250; i++) {
      const d = i / 10;
      const { frame, body, offset } = Crew.march(id, d, Scenic.pace, { back: false, feedback: 1 });
      if (!clips.depart.includes(frame)) continue;
      const marks = landmarks(id, frame, body, d + offset);
      if (stride) {
        assert(Math.abs(stride[3][0] - marks[3][0]) < 0.24);
        assert(distance(stride[1], marks[1]) < 22);
      }
      stride = marks;
      depart.add(frame);
    }
    assert.equal(depart.size, 5);
    for (const guard of clips.brace ? [null, false, true] : [null]) {
      const steps = new Set(), heels = [];
      let before, loaded;
      for (let i = 0; i < 1310; i++) {
        const d = i / 10;
        const hurt = guard == null ? -1 : 0.064 + (d * 0.51) / 131;
        const { frame, body, heel } = Crew.march(id, -d, Scenic.pace, { back: true, feedback: 1, hurt, guard });
        if (!i && guard != null) {
          const hit = Crew.lead(id, 0, 2, hurt, guard);
          const pose = Crew.balance(id, hit, { d: 2, hurt, feedback: 1 });
          before = landmarks(id, hit, pose, -Crew.recoil(hurt, guard) * (guard ? 8 : 19));
        }
        const marks = landmarks(id, frame, body, -d);
        if (before) {
          assert(distance(before[1], marks[1]) < 37, "backstep weapon " + id);
          assert(distance(before[0], marks[0]) < 10.7, "backstep shoulder " + id);
        }
        if (heel) {
          const p = marks[3 + heel.foot / 2];
          if (!loaded || heel.foot !== heels.at(-1)) {
            loaded = p;
            heels.push(heel.foot);
          }
          assert(Math.abs(p[0] - loaded[0]) < 0.24);
          assert(Crew.guide(frame)[heel.foot + 1] < 0.51);
        } else loaded = null;
        before = marks;
        steps.add(frame);
      }
      assert.equal(steps.size, 15);
      assert.deepEqual(heels, [0, 2, 0]);
      const idle = clips.idle[2], body = Crew.balance(id, idle, { t: 1.664 });
      const settled = landmarks(id, idle, body, -131);
      for (const [i, pt] of settled.entries()) assert(distance(before[i], pt) < 5.8);
    }
  }
});
test("each companion clasp follows its 3D shoulder fitting through the approach, strike and escape", () => {
  const { kit } = require("../../scripts/render-frost-ballads");
  const make = require("../../scripts/frost-troupe/actor");
  const { dye, clasp } = require("../../scripts/frost-troupe/garb");
  const { project } = require("../../scripts/frost-troupe/pose");
  const art = kit();
  let sockets = 0;
  for (const [id, actor] of actors.entries()) {
    const rig = id < 6 ? make(art, id) : null;
    for (const [mode, rows] of Object.entries(actor.clips)) {
      for (const [k, frame] of rows.entries()) {
        const pin = Crew.clasp(frame);
        if (!rig) {
          assert.equal(pin, undefined);
          continue;
        }
        sockets++;
        const [x, h, u, v, facing] = pin;
        assert(pin.every(Number.isFinite));
        assert(Math.abs(Math.hypot(u, v, facing) - 1) < 0.009);
        assert(Math.hypot(x - frame[6], h - frame[7]) < 16);
        if (k !== (rows.length >> 1)) continue;
        rig.pose([mode, k]);
        const arm = rig.root.getObjectByName("upper1");
        const centre = arm.localToWorld(new art.T.Vector3(...clasp(dye(art, id))));
        const axis = new art.T.Vector3(0, 0, 1).applyQuaternion(arm.quaternion);
        assert(distance([x, h], project(centre.toArray())) < 0.0071);
        assert(distance([u, v], project(axis.toArray())) < 0.0071);
        for (const stretch of Object.values(rig.data.lengths)) assert(Math.abs(stretch - 1) < 0.005);
      }
    }
  }
  assert.equal(sockets, 574);
});
