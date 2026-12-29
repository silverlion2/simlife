"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const FrostLimbs = require("../../js/frost/limbs");
const { G, cape } = require("./hunt-fixture");
const Art = require("./fauna-rig")([]);
const filename = require.resolve("../../js/frost/devourer");
const Ray = vm.runInNewContext(
  fs.readFileSync(filename, "utf8") + "\nFrostDevourer",
  { Art, FrostLimbs },
  { filename }
);
const { T } = Art;
const v = () => new T.Vector3();
const unit = () => ({
  gale: true,
  kind: 2,
  hp: 100,
  max: 100,
  x: -2.122,
  z: 2.457,
  angle: 0,
  phase: 0,
  motion: "idle",
  beat: "wind",
  u: 0,
  side: 1,
  walk: 0.57,
});
function actor(e = unit(), quality = "fast", studio = false) {
  const root = Ray.actor(e, { quality, software: false }, studio);
  const body = root.getObjectByName("Keel");
  const { pose, hitSurface, hooks, tailTip, wingTips, mouth } = root.userData;
  const p = hitSurface.geom.attributes.position.array;
  const at = (node) => root.worldToLocal(node.getWorldPosition(v()));
  const points = () => [tailTip, mouth, ...hooks, ...wingTips].map((node) => node.getWorldPosition(v()));
  function floor() {
    let h = Infinity;
    for (let i = 1; i < p.length; i += 3) h = Math.min(h, p[i]);
    return h;
  }
  // Verify that each socket touches the rendered strike geometry.
  function gap(node, name) {
    const origin = at(node),
      point = v();
    let d = Infinity;
    for (const part of hitSurface.parts) {
      if (part.joint.name !== name) continue;
      for (let i = part.offset; i < part.offset + part.p.length; i += 3)
        d = Math.min(d, origin.distanceTo(point.fromArray(p, i)));
    }
    return d;
  }
  return { root, e, body, pose, p, floor, at, gap, points, hitSurface, hooks, tailTip, wingTips, mouth };
}

test("the full rig and reduced rig share a sword-height keel, two membranes and three breakable fastenings", () => {
  let prior = 0;
  for (const quality of ["fast", "auto", "fine"]) {
    const e = Object.freeze(unit());
    const { root, body, pose, hitSurface: skin, p, floor, wingTips, at } = actor(e, quality);
    const count = skin.geom.index.count / 3;
    assert.ok(count > prior && count < { fast: 35000, auto: 57000, fine: 86000 }[quality]);
    prior = count;
    assert.ok(at(wingTips[0]).distanceTo(at(wingTips[1])) > 6.1);
    assert.ok(body.position.y > 1.23 && body.position.y < 1.47);
    assert.ok(floor() > 0.22);
    assert.ok(p.every(Number.isFinite) && skin.geom.attributes.normal.array.every(Number.isFinite));
    assert.ok(skin.parts.every((part) => part.site?.pivot && part.region));
    assert.equal(root.userData.plates.size, 3);
    const joints = new Set(skin.parts.filter((p) => p.region === "鳍膜").map((p) => p.joint));
    assert.equal(joints.size, 2);
    pose({ ...e, firstBreak: -1, dents: 1 }, 0.12);
    for (const [side, plate] of root.userData.plates) assert.equal(plate.node.visible, side !== -1);
    let draws = 0,
      release = 0;
    root.traverse((o) => {
      if (o.isMesh && !o.isSprite) draws++;
    });
    assert.ok(draws <= 3, "skin, shadow and landing spray should be the only meshes");
    skin.geom.addEventListener("dispose", () => release++);
    skin.draw.material.addEventListener("dispose", () => release++);
    Art.release(root);
    assert.equal(release, 2);
  }
});

test("a rotated preview and a live flank impact share the combat sweep, hook and leading jaw", () => {
  for (const studio of [false, true]) {
    const { root, e, pose, at, gap, hooks, tailTip, mouth, floor } = actor(unit(), "fast", studio);
    const turntable = new T.Group();
    turntable.add(root);
    turntable.rotation.set(0.31, -1.15, 0.12);
    turntable.position.set(6.27, -1.44, 3.1);
    turntable.updateMatrixWorld();
    assert.equal(!!root.getObjectByName("Keel spray"), !studio);
    let t = 1;
    for (const side of [-1, 1]) {
      if (!studio) {
        e.flex = { x: 0.081 * side, y: -0.047, r: 0.043, z: -0.055 * side };
        e.reaction = {
          span: 0.214,
          life: 0.163,
          hit: { side, force: 1.58, yaw: 0.31, forward: -0.5, school: 2 },
        };
        FrostLimbs.collide(e, 0.981 * side, 2.31, 0.26, 4.6);
        FrostLimbs.step(e, 0.048);
      }
      const bearing = 2.681 * side;
      Object.assign(e, { side, motion: "tail", beat: "strike" });
      for (let i = 0; i <= 12; i++) {
        e.u = i / 12;
        e.angle = bearing + Math.PI * 2 * side * e.u;
        pose(e, (t += G.moves.tail.strike / 12));
        assert.equal(root.rotation.y, e.angle);
        assert.ok(root.position.distanceTo(v().set(e.x, 0, e.z)) < 1e-9);
        const point = turntable.worldToLocal(tailTip.getWorldPosition(v()));
        const expected = G.offset(e, e.angle, -2.82);
        assert.ok(point.distanceTo(v().set(expected.x, 0.97, expected.z)) < 1e-6);
        assert.ok(floor() >= 0.02);
      }
      assert.ok(gap(tailTip, "Tail strake") < 0.004);
      const hook = hooks[side < 0 ? 0 : 1];
      for (const u of [G.contact.bolt - 0.036, G.contact.bolt, G.contact.bolt + 0.036]) {
        pose({ ...e, motion: "bolt", angle: bearing, u }, (t += 0.06));
        assert.ok(at(hook).distanceTo(v().set(1.46 * side, 1.56, 0.52)) < 1e-6);
        assert.ok(gap(hook, "Lightning hook") < 0.04);
      }
      pose({ ...e, motion: "ram", angle: bearing, u: 0.71 }, (t += 0.051));
      assert.ok(at(mouth).distanceTo(v().set(0, 0.691, 1.48)) < 0.002);
      assert.ok(gap(mouth, "Anterior mask and upper teeth") < 0.029);
      assert.ok(floor() > 0.12);
    }
    Art.release(root);
  }
});

test("the hooked wing leads its edge and the two membranes yield independently", () => {
  const { root, e, pose, at, hooks, wingTips } = actor();
  const levels = [];
  for (let i = 0; i < 36; i++) {
    pose(e, 3.1 + i * 0.05);
    levels.push([...hooks, ...wingTips].map((o) => at(o).y));
  }
  for (let d = 0; d < 2; d++) {
    const highest = (k) => levels.indexOf(levels.reduce((a, b) => (a[k] > b[k] ? a : b)));
    const delay = (highest(d + 2) - highest(d)) * 0.05;
    assert.ok(delay > 0.12 && delay < 0.48, "membrane must trail the wing root");
    const ys = levels.map((p) => p[d + 2]);
    assert.ok(Math.max(...ys) - Math.min(...ys) > 1.69);
  }
  for (const side of [-1, 1]) {
    const raised = side < 0 ? 0 : 1;
    pose({ ...e, motion: "bolt", side, u: 1 }, 5);
    assert.ok(at(wingTips[raised]).y - at(wingTips[1 - raised]).y > 0.63);
    const glow = hooks.map((n) => n.getObjectByName("Charge").material.opacity);
    assert.ok(glow[raised] > 2.5 * glow[1 - raised]);
  }
  Art.release(root);
});

test("the inner trailing edge stays on the flank when the wing sweeps past a spar", () => {
  const { root, e, pose, hitSurface } = actor();
  const seam = [],
    free = [];
  for (const part of hitSurface.parts) {
    if (part.region !== "鳍膜") continue;
    for (let j = 0; j < part.p.length; j += 3) {
      const x = Math.abs(part.p[j]),
        z = part.p[j + 2];
      if (x < 0.482 && z < -0.67) seam.push({ part, j, start: v().fromArray(part.p, j) });
      if (x > 2.89 && z < -0.41) free.push({ part, j, start: v().fromArray(part.p, j) });
    }
  }
  assert.equal(new Set(seam.map(({ part }) => part.joint)).size, 2);
  const point = v();
  const travel = (row) =>
    Math.max(...row.map(({ part, j, start }) => point.fromArray(part.p, j).distanceTo(start)));
  let t = 1;
  for (const motion of ["ram", "vortex", "breach"]) {
    let reach = 0;
    for (let j = 0; j <= 24; j++) {
      pose({ ...e, motion, beat: "strike", u: j / 24, angle: j / 4 }, (t += 1 / 24));
      assert.ok(travel(seam) < 0.0001, motion + " pulled a root through the saddle");
      reach = Math.max(reach, travel(free));
    }
    assert.ok(reach > 1.27, motion + " pinned the outer wing");
  }
  Art.release(root);
});

test("the two ensigns hold at their lashings and pass each gust out to the ragged edge", () => {
  const { root, e, pose, hitSurface } = actor();
  const sails = hitSurface.parts.filter(({ joint }) => joint.name === "Torn ensign");
  assert.equal(sails.length, 2);
  const traces = [[], []],
    point = v();
  for (let j = 0; j < 50; j++) {
    pose(e, 2 + j * 0.025);
    for (const [i, { joint, p }] of sails.entries()) {
      const cuff = point.fromArray(p, 0);
      assert.ok(cuff.distanceTo(v().set(0, -0.088, 0)) < 1e-6, "slipped off a lashing");
      for (let k = 0; k < p.length; k += 3) {
        point.fromArray(p, k).applyMatrix4(joint.matrix);
        assert.ok(Math.hypot(point.x, point.z) > 0.104, "cloth passed through its spar");
      }
      // Sample the centre seam four folds aft, then a free corner.
      traces[i].push([p[(4 * 7 + 3) * 12], p[p.length - 6]]);
    }
  }
  for (const side of traces) {
    const peak = (i) => side.indexOf(side.reduce((a, b) => (a[i] > b[i] ? a : b)));
    const delay = (peak(1) - peak(0)) * 0.025;
    assert.ok(delay > 0.106 && delay < 0.35, "free end did not follow the nearer fold");
    const tips = side.map((row) => row[1]);
    assert.ok(Math.max(...tips) - Math.min(...tips) > 0.185);
  }
  Art.release(root);
});

test("a rapid turn and a heading crossing ±π agree across PC and slow capture rates", () => {
  const { e, pose, root, body, points } = actor();
  let expected;
  for (const hz of [120, 60, 30, 20, 10]) {
    const frames = [];
    for (let j = 0; j <= hz * 1.3; j++) {
      const u = j / hz;
      const a = 2.871 + Math.min(0.42, u) * 3.12 + (u >= 0.6 ? 2.96 : 0);
      const t = 7 + u;
      e.angle = Math.atan2(Math.sin(a), Math.cos(a));
      pose(e, t);
      assert.equal(root.rotation.y, e.angle);
      if (u <= 0.42) assert.ok(Math.abs(body.rotation.y) < 0.01, "spun across the angle boundary");
      if (Math.abs(u - 0.6) < 1e-6) assert.ok(body.rotation.y < -2.89, "lost inertia on sudden pivot");
      if (j % (hz / 10)) continue;
      const p = points();
      pose(e, t);
      for (const [k, q] of points().entries()) {
        assert.ok(q.distanceTo(p[k]) < 1e-8, "motion integrated twice");
        if (expected) {
          const err = q.distanceTo(expected[frames.length][k]);
          assert.ok(err < 0.025, JSON.stringify({ hz, u, k, err }));
        }
      }
      frames.push(p);
    }
    assert.ok(Math.abs(body.rotation.y) < 0.012, "did not settle");
    expected ??= frames;
  }
  Art.release(root);
});

test("all wind-ups and releases meet without stepping, including a direct switch to idle", () => {
  const { e, pose, p, root, floor } = actor();
  let t = 0.21,
    peak = 0;
  for (const motion of Object.keys(G.moves)) {
    for (const [from, to] of [
      ["wind", "strike"],
      ["strike", "recover"],
      ["recover", "idle"],
    ]) {
      const angle = 0.964;
      t += 0.086;
      pose({ ...e, angle, motion, beat: from, u: 1 }, t);
      const before = p.slice();
      pose({ ...e, angle, motion: to === "idle" ? "idle" : motion, beat: to, u: 0 }, t);
      for (let k = 0; k < p.length; k++) peak = Math.max(peak, Math.abs(before[k] - p[k]));
      assert.ok(peak < 0.00001 && floor() >= 0.02, JSON.stringify({ motion, from, to, peak }));
    }
  }
  Art.release(root);
});

test("the breach crosses its lowest point on impact and splashes only after contact", () => {
  const { e, pose, root, body, floor } = actor();
  const mist = root.getObjectByName("Keel spray");
  const at = (u) => {
    pose({ ...e, motion: "breach", beat: "strike", u }, 1.181 + u * G.moves.breach.strike);
    return body.position.y;
  };
  const impact = G.contact.breach;
  assert.ok(at(0) > 2.86);
  const down = at(impact - 0.08);
  assert.ok(!mist.visible);
  const lowest = at(impact);
  assert.ok(lowest < 0.59 && down > lowest + 0.084);
  assert.ok(floor() > 0.024 && floor() < 0.06);
  const bounce = at(impact + 0.149);
  assert.ok(mist.visible && bounce > lowest + 0.274);
  assert.ok(mist.geometry.attributes.position.array.some((x) => x > 1.03));
  assert.ok(at(1) > lowest + 0.034);
  pose({ ...e, motion: "breach", beat: "recover", u: 0.22 }, 2.22);
  assert.ok(!mist.visible);
  Art.release(root);
});

test("a real flank strike shifts the keel, rebounds once and settles without changing combat coordinates", () => {
  const { root, pose, p, floor, body, at, wingTips } = actor();
  const trace = (side) => {
    const { g, e } = cape();
    const start = e.z;
    const origin = { x: e.x + side * 1.53, z: e.z + 0.127 };
    if (side) {
      g.hit(e, 12, "blade", origin);
      assert.ok(e.reaction && e.shocks?.length);
    }
    const before = JSON.stringify(e);
    pose(e, 1);
    pose(e, 1);
    assert.equal(JSON.stringify(e), before);
    const frames = [];
    for (let j = 0; j < 22; j++) {
      g.step(0.025);
      const live = [e.x, e.z, e.angle];
      pose(e, 1 + (j + 1) * 0.025, g);
      assert.deepEqual([root.position.x, root.position.z, root.rotation.y], live);
      assert.ok(floor() >= 0.02);
      if (j === 0 && side) assert.ok(p.every(Number.isFinite) && root.userData.lightPulse > 0);
      frames.push({ roll: body.rotation.z, x: body.position.x, tips: wingTips.map((n) => at(n).y) });
    }
    assert.ok(start !== e.z && e.hp > 0, "did not test the live approach");
    return frames;
  };
  const idle = trace(0),
    left = trace(-1),
    right = trace(1);
  // Compare the initial displacement and the return, not just one
  // sample at the point where the opposing reactions cross at 75 ms.
  assert.ok(left[0].x - right[0].x > 0.026);
  assert.ok(right[0].roll - left[0].roll > 0.054);
  assert.ok(left[4].roll - right[4].roll > 0.074);
  assert.ok(idle[4].tips[0] - left[4].tips[0] > 0.23);
  assert.ok(idle[4].tips[1] - right[4].tips[1] > 0.18);
  for (const hit of [left, right]) assert.ok(Math.abs(hit.at(-1).roll - idle.at(-1).roll) < 0.003);
  Art.release(root);
});

test("breaking a charge and killing a diving ray both carry the previous pose into a grounded recovery", () => {
  const { root, e, pose, p, body, points, floor } = actor();
  let t = 0;
  for (const motion of ["ram", "vortex", "bolt", "tail", "breach"]) {
    const fatal = motion === "tail" || motion === "breach";
    const enter = { ...e, motion, beat: "strike", u: fatal ? 0.052 : 0.346, phase: 2 };
    pose(enter, (t += 0.56));
    const prior = points();
    const sample = (u) =>
      fatal
        ? { ...enter, hp: 0, fall: u }
        : { ...enter, motion: "break", beat: "recover", opening: 1.21 * (1 - u), u };
    pose(sample(0), t);
    const moved = points().map((q, i) => q.distanceTo(prior[i]));
    assert.ok(Math.max(...moved) < 0.001, JSON.stringify({ motion, moved }));
    const mist = root.getObjectByName("Keel spray");
    let previous,
      motionPeak = 0,
      wet = false;
    for (let j = 1; j <= 40; j++) {
      const part = sample(j / 40);
      pose(part, (t += 0.031));
      const h = floor();
      assert.ok(h >= 0.019, JSON.stringify({ motion, j, h }));
      wet ||= mist.visible;
      const next = points();
      if (previous)
        for (const [i, q] of next.entries()) motionPeak = Math.max(motionPeak, q.distanceTo(previous[i]));
      previous = next;
      if (j === 3 || j === 14 || j === 28) {
        const before = p.slice();
        pose(part, t);
        assert.deepEqual(p, before);
      }
    }
    assert.ok(motionPeak > 0.04 && motionPeak < 1.05, JSON.stringify({ motion, motionPeak }));
    assert.equal(wet, fatal);
    assert.equal(mist.visible, false);
    if (fatal) {
      assert.ok(body.position.y < 0.56 && floor() < 0.048);
      assert.ok(root.getObjectByName("Iris").scale.y < 0.076);
      const last = p.slice();
      pose(sample(0.91), t + 0.04);
      assert.deepEqual(p, last, "a settled ray must stay down");
    } else assert.ok(body.position.y > 1.2);
  }
  Art.release(root);
});

test("switching exhibit rank at the same clock poses each plate and closing an opening retracts both", () => {
  const { e, pose, root } = actor(unit(), "fine", true);
  const rails = root.getObjectsByProperty("name", "Split gunwale");
  assert.equal(rails.length, 2);
  for (const phase of [0, 1, 2, 0]) {
    pose({ ...e, phase }, 0.76);
    for (const [i, rail] of rails.entries()) assert.equal(Math.abs(rail.position.x) > 0.02, i < phase);
  }
  pose({ ...e, motion: "break", u: 0.87, opening: 0.41 }, 0.76);
  for (const rail of rails) assert.ok(Math.abs(rail.position.x) > 0.06);
  pose({ ...e, motion: "break", u: 1, opening: 0 }, 0.76);
  for (const rail of rails) assert.equal(Math.abs(rail.position.x), 0);
  Art.release(root);
});

test("software display indices save work without simplifying hit queries or photos", () => {
  const software = Art.software,
    quality = Art.detail;
  try {
    Art.configure(true);
    Art.detail = "fast";
    const root = Art.contours.actor(() => Ray.actor(unit(), { quality: "fast", software: true }));
    const { geom, draw } = root.userData.hitSurface;
    const compact = draw.geometry;
    assert.ok(compact.index.count < 0.81 * geom.index.count);
    assert.equal(compact.attributes.position, geom.attributes.position);
    assert.ok(compact.index.array.every((index) => index < geom.attributes.position.count));
    const restore = Art.contours.photo(root);
    assert.equal(draw.geometry, geom);
    restore();
    assert.equal(draw.geometry, compact);
    Art.release(root);
  } finally {
    Art.configure(software);
    Art.detail = quality;
  }
});
