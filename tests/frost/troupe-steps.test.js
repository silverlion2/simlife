"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const make = require("../../scripts/frost-troupe/actor");
const { kit } = require("../../scripts/render-frost-ballads");
const { project } = require("../../scripts/frost-troupe/pose");
const Crew = require("../../js/frost/troupe");
const Scenic = require("../../js/frost/scenic");
const attack = Crew.timeline.attack;
const strike = attack.indexOf(0);
const almost = (a, b, tolerance) => assert(Math.abs(a - b) <= tolerance, a + " vs " + b);

// Follow material points, not an ankle proxy. A toe remains on the
// ground when the heel rises. The spread roots use a different mesh.
function sole(foot, scale) {
  const near = [],
    nodes = [];
  foot.updateMatrix();
  const m = foot.matrix.elements;
  let low = Infinity,
    key = 0;
  for (const child of foot.children) {
    const a = child.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3, key++) {
      const y = (m[1] * a[i] + m[5] * a[i + 1] + m[9] * a[i + 2] + m[13]) * scale;
      low = Math.min(low, y);
      const x = (m[0] * a[i] + m[4] * a[i + 1] + m[8] * a[i + 2] + m[12]) * scale;
      nodes.push({ x, y });
      if (y <= 0.38) near.push({ key, x, y });
    }
  }
  const sole = nodes.filter(({ y }) => y <= low + 0.35 * scale).map(({ x }) => x);
  return { low, near, centre: (Math.max(...sole) + Math.min(...sole)) / (2 * scale) };
}

function solve(A, id) {
  const body = make(A, id),
    scale = Crew.build[id];
  const { guides, clips } = Crew.actors[id];
  const previous = [];
  const poses = [];
  for (const k of attack.keys()) {
    body.pose(["attack", k]);
    const { anchors, tool, lengths } = body.data;
    // A rebake must include the rolled boots and match the original
    // skeleton, including hand, blade contact, and leading shoulder.
    for (const n of Object.values(lengths)) almost(n, 1, 0.00001);
    [...anchors, project(tool.muzzle || tool.tip)]
      .flat()
      .forEach((n, i) => almost(n, clips.attack[k][6 + i], 0.00501));
    const pair = [-1, 1].map((side, i) => {
      const upper = body.root.getObjectByName("thigh" + side);
      const lower = body.root.getObjectByName("shin" + side);
      const up = new A.T.Vector3(0, 1, 0);
      const angle = up
        .clone()
        .applyQuaternion(upper.quaternion)
        .angleTo(up.applyQuaternion(lower.quaternion));
      if (k) {
        almost(angle, previous[i].angle, (24 * Math.PI) / 180);
        assert(upper.position.distanceTo(previous[i].knee) < 8.2);
      }
      previous[i] = { angle, knee: upper.position.clone() };
      const foot = sole(body.root.getObjectByName("boot" + side), scale);
      assert(foot.low > -0.05 && foot.low < 19);
      almost(foot.centre, guides.attack[k][2 * i], 0.051);
      almost(Math.max(0, foot.low / scale), guides.attack[k][2 * i + 1], 0.051);
      return foot;
    });
    assert(Math.min(pair[0].low, pair[1].low) < 0.31, "unplanned lift in the rig");
    poses.push(pair);
  }
  assert(
    poses[attack.indexOf(-0.124)][0].low > 6 && poses[attack.indexOf(0.121)][1].low > 3,
    "legs no longer take turns",
  );
  return poses;
}

// One sample per 2/1000 beat. Evaluate whole runs of contact to catch
// gradual gliding that a per-frame velocity bound would miss.
function crossing(id, poses, travel, cut) {
  const clip = Crew.actors[id].clips.attack;
  const pin = clip[cut],
    shift = attack[cut];
  const plant = [new Map(), new Map()];
  let airStart,
    longest = 0,
    slip = 0;
  for (let sample = -380; sample <= 420; sample += 2) {
    const age = sample / 1000;
    const pose = Scenic.swing(age, shift, attack[cut - 1]);
    const frame = id < 6 ? Crew.lead(id, 0, pose, -1, false) : Crew.enemy(id, 0, false, age, -1, 0);
    const feet = poses[clip.indexOf(frame)];
    const progress = Scenic.counterStep(age);
    const { stride, air } =
      id < 6
        ? Scenic.lunge(id, travel + pin[8], pin[9], age, pin)
        : { stride: progress * travel, air: Scenic.spring(progress, travel) };
    if (!sample) {
      assert.equal(frame, pin);
      almost(stride, travel, 1e-9);
      assert.equal(air, 0);
    }
    if (sample === -380 || sample === 420) {
      almost(stride, 0, 1e-9);
      assert.equal(air, 0);
    }
    let standing = false;
    for (const [i, shoe] of feet.entries()) {
      if (shoe.low + air > 0.38) continue;
      standing = true;
      for (const { key, x, y } of shoe.near) {
        if (y + air > 0.38) continue;
        const mark = plant[i].get(key);
        if (mark?.sample === sample - 2) {
          slip = Math.max(slip, Math.abs(x + stride - mark.start));
          mark.sample = sample;
        } else plant[i].set(key, { sample, start: x + stride });
      }
    }
    if (standing) airStart = undefined;
    else {
      airStart ??= sample;
      longest = Math.max(longest, sample - airStart);
    }
  }
  const detail = [id, travel, cut, longest, slip].join(" ");
  assert(slip < 3.1, "sliding shoe " + detail);
  assert(longest < 183, "hanging between exposures " + detail);
}

test("a pivoting boot plants through high and low cuts, steps back and recovers without dragging its toes", () => {
  const A = kit();
  for (const id of [0, 3, 6, 7, 8, 9, 10, 11]) {
    const poses = solve(A, id);
    const travel =
      id < 6 ? [-8, 0, 18, 42, 57, 74, 76, 91, 124, 142] : [-44, -19, 0, 4, 13, 26, 43, 62, 89, 103];
    for (const x of travel)
      for (let k = strike; k <= strike + (id < 6 ? 2 : 0); k++) crossing(id, poses, x, k);
  }
});

test("stride length follows projected contact points in both directions for the troupe and sentries", () => {
  const A = kit();
  for (const [id, { guides }] of Crew.actors.entries()) {
    const rig = make(A, id),
      scale = Crew.build[id];
    const steps = guides.run.map((row, k) => {
      rig.pose(["run", k]);
      return [-1, 1].map((side, i) => {
        const foot = sole(rig.root.getObjectByName("boot" + side), scale);
        // The original rolled heel compresses by less than one unit.
        assert(foot.low > -1 && foot.low < 20);
        almost(foot.centre, row[i * 2], 0.051);
        almost(Math.max(0, foot.low / scale), row[i * 2 + 1], 0.051);
        return foot;
      });
    });
    // Recheck all original material points. Then measure the new
    // half-steps separately, including toe-off and the airborne sample.
    for (const leg of [0, 1]) {
      let x = 0,
        previous = new Map();
      for (let i = 0; i < 6; i++) {
        const k = leg * 12 + 2 * i;
        const points = steps[k][leg].near;
        // Measure translation from common points rather than moving
        // centres. A rolling heel changes the loaded part of the sole.
        const distances = points
          .filter((v) => previous.has(v.key))
          .map((v) => previous.get(v.key) - v.x)
          .sort((a, b) => a - b);
        if (i) {
          if (distances.length) {
            const advance = distances[Math.floor(distances.length / 2)];
            assert(advance > 5 * scale && advance < 14.5 * scale);
            for (const dx of distances) almost(dx, advance, 0.15);
            x += advance / scale;
          } else {
            // The root's spread heel and toe switch material points.
            assert.equal(id, 8);
            assert.equal(i, 1);
            x += 6;
          }
        }
        for (const turn of [-1, 0, 1]) assert.equal(Scenic.march(60 * leg + x + 120 * turn), k);
        previous = new Map(points.map((v) => [v.key, v.x]));
      }
      const stride = [0, 3.41, 5.98, 9.56, 16.4, 24.13, 30.41, 32.87, 37.51, 45.3, 48.16, 54.08];
      for (let i = 1; i < 12; i++) {
        const k = leg * 12 + i;
        const d = 60 * leg + stride[i];
        assert.equal(Scenic.march(d), k);
        almost(Scenic.pace(d).delta, 0, 1e-7);
        if (i === 11) {
          for (const foot of steps[k]) assert(foot.low > 1.5 && foot.low < 4);
          continue;
        }
        const last = new Map(steps[k - 1][leg].near.map((v) => [v.key, v.x]));
        const common = steps[k][leg].near.filter((v) => last.has(v.key));
        if (!common.length) {
          assert.equal(id, 8);
          assert.equal(i, 2);
        }
        for (const v of common) almost(last.get(v.key) - v.x, (stride[i] - stride[i - 1]) * scale, 0.15);
      }
    }
  }
  // Marching backwards visits the same exposures in reverse order.
  for (const dir of [-1, 1]) {
    let prior = 0,
      changes = 0;
    for (let i = 1; i <= 960; i++) {
      const next = Scenic.march((dir * i) / 4);
      if (next === prior) continue;
      assert.equal(next, (prior + 24 + dir) % 24);
      prior = next;
      changes++;
    }
    assert.equal(changes, 48);
  }
});

test("trail ages follow the actual low cut back through windup without moving the edge through the victim early", () => {
  for (const cut of [strike, strike + 1, strike + 2]) {
    const shift = attack[cut];
    for (const pose of attack) {
      const age = Scenic.swingAge(pose, shift);
      almost(Scenic.swing(age, shift, attack[cut - 1]), pose, 1e-9);
    }
    const justBefore = Scenic.swing(-1e-8, shift, attack[cut - 1]);
    assert.equal(Crew.frame(0, "attack", justBefore), Crew.actors[0].clips.attack[cut - 1]);
  }
});

test("each enemy keeps its own weapon, elbow reach and loaded soles through both recoil exits", () => {
  const A = kit();
  assert.deepEqual(Crew.timeline, require("../../scripts/frost-troupe/pose").timeline);
  const { kneel, fall, recoil } = Crew.timeline;
  for (let id = 6; id < 12; id++) {
    const rig = make(A, id);
    const { clips, guides } = Crew.actors[id];
    const entry = [
      ["recoil", recoil.indexOf(0.057)],
      ...kneel.map((_, i) => ["kneel", i]),
      ["fall", fall.indexOf(0.237)],
      ["recoil", recoil.indexOf(0.252)],
      ["settle", 0],
      ["idle", 2],
    ];
    let previous;
    for (const [mode, i] of entry) {
      rig.pose([mode, i]);
      const { anchors, tool, lengths } = rig.data;
      for (const n of Object.values(lengths)) almost(n, 1, 0.00001);
      [...anchors, project(tool.tip)].flat().forEach((n, j) => almost(n, clips[mode][i][6 + j], 0.00501));
      const elbows = [-1, 1].map((side, j) => {
        const foot = sole(rig.root.getObjectByName("boot" + side), 1);
        // The rooted sentinel has a 0.2-unit sole clearance. Preserve
        // the planted height of that actual rig throughout the entry.
        almost(foot.low, guides.recoil[recoil.indexOf(0.057)][2 * j + 1], 0.05);
        almost(foot.low, guides[mode][i][2 * j + 1], 0.051);
        almost(foot.centre, guides[mode][i][2 * j], 0.051);
        const elbow = rig.root.getObjectByName("upper" + side).position.clone();
        if (previous && mode !== "recoil")
          assert(elbow.distanceTo(previous[j]) < 6, [id, mode, i, j].join(" "));
        return elbow;
      });
      previous = elbows;
    }
  }
});
