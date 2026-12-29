"use strict";
// Exercise the same assembled triangles, poses and anchors that are fed
// to Three.js, without requiring a renderer or writing a game save.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const Art = require("./fauna-rig")([]);
const FrostFlagstaff = require("../../js/frost/flagstaff");
const filename = require.resolve("../../js/frost/falcon");
const F = vm.runInNewContext(
  fs.readFileSync(filename, "utf8") + "\nFrostFalcon",
  { Art, FrostFlagstaff },
  { filename }
);
const { T } = Art;
const v = () => new T.Vector3();
const point = (node) => node.getWorldPosition(v());
const all = (node, name) => node.getObjectsByProperty("name", name);
const hull = (root) => root.userData.hitSurface;
const points = (root) => hull(root).geom.attributes.position.array;
const parts = (root, name) => hull(root).parts.filter((p) => p.joint.name === name);
const dim = (root) => new T.Box3().setFromArray(points(root)).getSize(v());
const near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) < t, a + " vs " + b);

test("a single batched draw at both budgets, four mantles and a distinct raven", () => {
  for (const low of [false, true]) {
    const signatures = new Set();
    for (let style = 0; style <= 4; style++) {
      const enemy = style === 4;
      const r = F.create({ low, style, enemy });
      const { draw, geom, base } = hull(r);
      const shape = dim(r);
      assert.equal(all(r, "Primary").length, low ? 14 : 20);
      assert.equal(all(r, "Eye").length, 2);
      assert.equal(all(r, "Hook").length, 8);
      assert.equal(all(r, "Sealed dispatch").length, enemy ? 0 : 1);
      let calls = 0;
      r.traverse((o) => {
        if (o.isMesh) calls++;
      });
      assert.equal(calls, 1);
      assert.ok(!draw.castShadow && geom.index.count / 3 < (low ? 3930 : 17600));
      assert.ok(geom.attributes.position.count < (low ? 4570 : 18000));
      assert.ok(shape.x > 1.8 && shape.x < 2.17, "outstretched span " + shape.x);
      assert.ok(enemy ? shape.z > 1.16 : shape.z > 0.97 && shape.z < 1.06);
      assert.ok(points(r).every(Number.isFinite));
      assert.ok(geom.attributes.normal.array.every(Number.isFinite));
      signatures.add(base.reduce((a, b) => a + b, 0).toFixed(3));
      let released = 0;
      geom.addEventListener("dispose", () => released++);
      const owner = new T.Group();
      owner.add(r);
      F.dispose(r);
      F.dispose(r);
      assert.equal(released, 1);
      assert.equal(owner.children.length, 0);
    }
    assert.equal(signatures.size, 5);
  }
});

test("all six dyes recolour the bridle and dispatch without changing the plumage", () => {
  const colors = new Set();
  let mantle = null;
  for (let i = 0; i < 6; i++) {
    const r = F.create({ style: 1, low: true, dye: i });
    const sum = (name) => {
      let value = 0;
      for (const p of parts(r, name))
        for (let j = p.offset; j < p.offset + p.p.length; j++) value += hull(r).base[j];
      return value;
    };
    const current = sum("Mantle and breast");
    mantle ??= current;
    assert.equal(current, mantle);
    colors.add(sum("Sealed dispatch").toFixed(5));
    F.dispose(r);
  }
  assert.equal(colors.size, 6);
});

test("the power and recovery strokes propagate from elbow to wrist to outer primary", () => {
  for (const low of [true, false]) {
    const r = F.create({ low });
    const arm = r.getObjectByName("Humerus"),
      elbow = arm.getObjectByName("Radius and ulna");
    const wrist = elbow.getObjectByName("Carpometacarpus");
    const tip = all(wrist, "Primary").at(-1).getObjectByName("Remex tip");
    const peaks = [elbow, wrist, tip].map((o) => ({ o, low: 1, high: -1, down: 0, up: 0 }));
    const previous = v();
    for (let i = 0; i <= 80; i++) {
      const time = i / 245;
      F.pose(r, { time });
      near(point(arm).distanceTo(point(elbow)), 0.207);
      near(point(elbow).distanceTo(point(wrist)), 0.267);
      const now = point(tip);
      if (i) assert.ok(now.distanceTo(previous) < 0.078);
      previous.copy(now);
      for (const a of peaks) {
        const { y } = point(a.o);
        if (y < a.low) {
          a.low = y;
          a.down = time;
        }
        if (y > a.high) {
          a.high = y;
          a.up = time;
        }
      }
    }
    for (const k of ["down", "up"]) {
      assert.ok(peaks[1][k] - peaks[0][k] > 0.009);
      assert.ok(peaks[2][k] - peaks[1][k] > 0.012);
    }
    assert.ok(peaks[2].high > 0.7 && peaks[2].low < -0.51);
    F.dispose(r);
  }
});

test("the gaze stabilises, tail fans out, wrists fold and toes tuck on the dive", () => {
  const r = F.create();
  const up = (name) =>
    v().set(0, 1, 0).applyQuaternion(r.getObjectByName(name).getWorldQuaternion(new T.Quaternion()));
  const tail = all(r, "Tail tip");
  const width = () => point(tail[0]).distanceTo(point(tail.at(-1)));
  const normal = width();
  for (const bank of [1, -1]) {
    F.pose(r, { bank });
    const body = up("Keel"),
      head = up("Atlas");
    assert.ok(body.x * bank < -0.509);
    assert.ok(Math.abs(head.x) < Math.abs(body.x) * 0.48);
    assert.ok(width() > normal * 1.25);
  }
  F.pose(r, { dive: 1, boost: 1 });
  assert.ok(width() < normal * 0.581);
  assert.ok(dim(r).x < 0.507);
  const feet = all(r, "Foot");
  const rear = feet.map((o) => point(o));
  F.pose(r, { perch: 1 });
  assert.ok(dim(r).x < 0.426);
  for (let i = 0; i < feet.length; i++) {
    const at = point(feet[i]);
    assert.ok(at.z > rear[i].z + 0.169);
    assert.ok(at.y < rear[i].y - 0.163);
  }
  F.pose(r, { climb: 1 });
  assert.ok(r.getObjectByName("Keel").rotation.x < -0.202);
  F.pose(r, { climb: -1 });
  assert.ok(r.getObjectByName("Keel").rotation.x > 0.307);
  F.pose(r, { hit: 1 });
  assert.ok(r.getObjectByName("Lower bill").rotation.x > 0.19);
  assert.ok(r.userData.lightPulse > 0.437);
  F.dispose(r);
});

test("on straight and oblique rails the pads bear the load and all eight claws wrap outside", () => {
  for (const [low, railYaw] of [
    [false, 0],
    [true, 0],
    [true, -0.391],
  ]) {
    const r = F.create({ low, railYaw });
    const feet = all(r, "Foot"),
      pads = parts(r, "Pad"),
      hooks = parts(r, "Hook"),
      toes = parts(r, "Digit");
    const rail = railYaw ? 0.0225 / 0.674 : 0.031,
      z = low ? 0.029 * Math.cos(railYaw) : 0.035;
    const pts = points(r);
    const target = () => feet.map((q) => point(q));
    F.pose(r, { perch: 1 });
    const fixed = target();
    let sway = 0;
    const face = point(r.getObjectByName("Hood, cere and bill"));
    for (let i = 0; i < 64; i++) {
      F.pose(r, { time: i * 0.083, perch: 1 });
      target().forEach((p, k) => near(p.distanceTo(fixed[k]), 0));
      sway = Math.max(sway, point(r.getObjectByName("Hood, cere and bill")).distanceTo(face));
      for (const p of [...pads, ...hooks, ...toes]) {
        let bottom = Infinity;
        for (let j = p.offset; j < p.offset + p.p.length; j += 3) {
          const x = pts[j],
            y = pts[j + 1],
            along = pts[j + 2] * Math.cos(railYaw) + x * Math.sin(railYaw);
          bottom = Math.min(bottom, y);
          if (y < -0.28501) assert.ok(Math.abs(along - z) > rail - 0.0001, "claw enters timber");
        }
        if (p.joint.name === "Pad") near(bottom, -0.285, 0.00001);
        if (p.joint.name === "Hook") assert.ok(bottom < -0.31 && bottom > -0.331);
      }
    }
    assert.ok(sway > 0.006, "motionless head on perch");
    F.dispose(r);
  }
});

test("ribbons stay joined and the swinging case stays clear of the proximal wing", () => {
  const r = F.create({ style: 3 }),
    pts = points(r);
  const sail = parts(r, "Silk pennon").filter((o) => o.p.length === 12);
  const nearWing = ["Propatagium", "Secondary", "Primary", "Coverts"].flatMap((n) => parts(r, n));
  const box = r.getObjectByName("Sealed dispatch"),
    inv = new T.Matrix4(),
    pos = v();
  const strands = all(r, "Ribbon loop").map((root) => {
    const pieces = [];
    for (let node = root.children[0]; node; node = node.children[0]) {
      // Pick the full-width cloth, excluding the narrow gilded selvage.
      pieces.push(sail.find((o) => o.joint === node && o.p[0] < 0 && o.p[3] > 0));
    }
    return pieces;
  });
  assert.equal(strands.length, 2);
  for (const line of strands) assert.equal(line.length, 6);
  for (let i = 0; i < 84; i++) {
    const time = i / 41;
    F.pose(r, {
      time,
      perch: i > 65 ? 1 : 0,
      bank: Math.cos(time * 7),
      climb: Math.sin(time * 6),
      hit: 0.184,
      boost: 0.7,
    });
    inv.copy(box.matrixWorld).invert();
    for (const part of nearWing)
      for (let j = part.offset; j < part.offset + part.p.length; j += 3) {
        pos.fromArray(pts, j).applyMatrix4(inv);
        if (Math.abs(pos.z) < 0.095)
          assert.ok(pos.x ** 2 + pos.y ** 2 > 0.034 ** 2, "wing inside the sealed dispatch");
      }
    for (const pieces of strands)
      for (let i = 1; i < pieces.length; i++) {
        const a = pieces[i - 1].offset,
          b = pieces[i].offset;
        near(
          v()
            .fromArray(pts, a + 6)
            .distanceTo(v().fromArray(pts, b + 3)),
          0
        );
        near(
          v()
            .fromArray(pts, a + 9)
            .distanceTo(v().fromArray(pts, b)),
          0
        );
      }
  }
  F.dispose(r);
});

test("the flight route owns placement, seeking and skipped frames leave no animation residue", () => {
  for (const low of [true, false]) {
    const r = F.create({ low, style: 2 });
    r.position.set(13.23, 4.92, -0.308);
    r.scale.setScalar(0.817);
    r.rotation.set(0.514, -1.28, 0.174, "ZXY");
    r.updateMatrix();
    const start = r.matrix.clone(),
      g = hull(r).geom;
    const sample = Object.freeze({ time: 2.67, bank: 0.462, boost: 0.668, climb: -0.419, hit: 0.719 });
    const snapshot = () => [
      g.attributes.position.array.slice(),
      g.attributes.normal.array.slice(),
      g.attributes.color.array.slice(),
    ];
    F.pose(r, sample);
    const a = snapshot();
    F.pose(r, sample);
    assert.deepEqual(snapshot(), a);
    F.pose(r, { time: 276, perch: 1 });
    F.pose(r, { time: 1.8, boost: 1, dive: 0.19 });
    F.pose(r, sample);
    assert.deepEqual(snapshot(), a);
    assert.deepEqual(r.matrix, start);
    F.pose(r, { time: 0 });
    const b = snapshot()[0];
    F.pose(r, { time: 0, beat: 0.14 });
    assert.ok(snapshot()[0].some((value, i) => Math.abs(value - b[i]) > 0.16));
    F.dispose(r);
  }
});

test("the courier and falling ravens remain in their individual side-view atlas cells", () => {
  const t = new T.Matrix4(),
    e = new T.Euler();
  for (const enemy of [false, true]) {
    const r = F.create({ enemy, low: enemy }),
      xyz = points(r);
    let extent = 0;
    for (let j = 0; j < 120; j++) {
      const time = j / 36;
      const lift = Math.sin(time * 4),
        dive = 0.5 + 0.5 * Math.sin(time * 8),
        slope = Math.cos(time * 3);
      const fall = 0.5 + 0.5 * Math.cos(time * 7);
      if (enemy) {
        F.pose(r, {
          time,
          climb: -slope * 0.66,
          dive: dive * 0.69,
          bank: Math.sin(time * 2.65) * 0.28,
          hit: Math.min(1, fall * 3),
        });
        e.set(0.42, -1.31, 0.21 * slope + fall * 2.83, "ZXY");
      } else {
        F.pose(r, {
          time,
          climb: lift,
          bank: 0.19 * Math.sin(time * 2.2) - lift * 0.33,
          dive,
          boost: Math.min(1, dive * 1.24),
        });
        e.set(0.44 + 0.14 * Math.sin(time * 1.52), 1.33, (lift * 0.43) / 1.62, "ZXY");
      }
      const q = t.makeRotationFromEuler(e).elements,
        size = enemy ? 1.04 + 0.082 * dive : 1;
      for (let i = 0; i < xyz.length; i += 3) {
        const x = xyz[i],
          y = xyz[i + 1],
          z = xyz[i + 2];
        extent = Math.max(
          extent,
          size * Math.abs(q[0] * x + q[4] * y + q[8] * z),
          size * Math.abs(q[1] * x + q[5] * y + q[9] * z)
        );
      }
    }
    assert.ok(extent < 1.205 && extent > 0.722, "half width " + extent);
    F.dispose(r);
  }
});

test("the flight atlas unfolds a raven after a strike, graze or dodge without a one-frame pop", () => {
  const path = require.resolve("../../js/frost/courier-art");
  const empty = () => {};
  const sky = vm.runInNewContext(
    fs.readFileSync(path, "utf8") + "\nFrostCourierArt",
    {
      Art,
      FrostFalcon: F,
      FrostSkyway: { create: empty, paint: empty, front: empty, dispose: empty },
    },
    { filename: path }
  );
  // Keep the production pose and slot projection, stub only the drawing.
  let root;
  const view = {
    quality: "fast",
    studio: { domElement: {}, setSize: empty, render: empty },
    studioScene(_, group) {
      root = group;
      return { children: [new T.DirectionalLight(), new T.HemisphereLight()] };
    },
  };
  const ink = {
    save: empty,
    restore: empty,
    drawImage: empty,
    fillRect: empty,
    setTransform: empty,
    createRadialGradient: () => ({ addColorStop: empty }),
  };
  const cover = { getContext: () => ink, getBoundingClientRect: () => ({ width: 0 }) };
  const s = { flagstaff: { dye: 0 }, roost: { style: 0 } };
  const flight = { zone: 1, bird: { attack: -1, tilt: 0, hurt: 0, inv: 0, x: 300, y: 360 } };
  const renderer = sky.sky(view, cover, s, {}, flight);
  const slot = root.children[1],
    bird = slot.children[0];
  const read = (time, enemy) => {
    renderer.draw({ ...flight, time, objects: [Object.freeze(enemy)] });
    slot.updateMatrix();
    const q = slot.matrix.elements,
      xyz = points(bird),
      pixel = [];
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2];
      pixel.push(121 * (q[0] * x + q[4] * y + q[8] * z), 121 * (q[1] * x + q[5] * y + q[9] * z));
    }
    return pixel;
  };
  for (const [done, id, at, when] of [
    ["strike", 22, 18.35, 18.133333],
    ["dodge", 2, 4.1, 4.25],
    ["hurt", 43, 41.3, 41.308333],
  ]) {
    const row = { kind: "crow", visible: true, vy: 0, x: 342, y: 356, id, at };
    const after = { ...row, done, when, tell: 0 };
    const before = read(when - 1 / 60, { ...row, tell: 1 });
    const now = read(when, after);
    near(slot.scale.x, 1.122);
    let jump = 0;
    for (let i = 0; i < now.length; i += 2)
      jump = Math.max(jump, Math.hypot(before[i] - now[i], before[i + 1] - now[i + 1]));
    assert.ok(jump < 10, done + " tip moved " + jump + " pixels");
    const half = read(when + 0.085, after);
    near(slot.scale.x, 1.081);
    read(when + 0.2, after);
    near(slot.scale.x, 1.04);
    assert.deepEqual(read(when + 0.085, after), half);
  }
  for (const group of root.children) F.dispose(group.children[0]);
});
