"use strict";
// Use production world clocks, projected joint coordinates and the real
// banner geometry. The painted crest itself belongs to the browser test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const F = require("../../js/frost/model");
const B = require("../../js/frost/battleflag");
const Art = require("./fauna-rig")([]);
const { T } = Art;
const createElement = () => ({
  getContext: () =>
    new Proxy(
      {
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) }
    ),
});
const env = vm.createContext({
  Art,
  Frost: F,
  FrostBattleflag: B,
  FrostFlagstaff: require("../../js/frost/flagstaff"),
  document: { createElement },
  Path2D: class {},
});
for (const name of ["effects", "flagstaff-art", "falcon", "flag-relay-art", "battleflag-art"]) {
  const filename = require.resolve("../../js/frost/" + name);
  vm.runInContext(fs.readFileSync(filename, "utf8"), env, { filename });
}
const { R, A } = vm.runInContext("({R:FrostFlagRelayArt,A:FrostBattleflagArt})", env);
const V = () => new T.Vector3();
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + " vs " + b);
function board({
  level = 1,
  trained = true,
  style = 0,
  dye = 0,
  quality = "fast",
  side = 0,
  gale = false,
} = {}) {
  const s = F.initial(0);
  s.best = 1;
  s.wins = [1, 1, 1];
  Object.assign(s.moot, { wins: [1, 1, 1], high: [1, 1, 1], colors: [1, 1, 1], learned: 7 });
  Object.assign(s.flagstaff, { level, dye });
  Object.assign(s.roost, {
    style,
    perch: false,
    wins: Array(6).fill(+trained),
    stars: Array(6).fill(+trained * 3),
    score: Array(6).fill(+trained * 500),
  });
  const game = new F.World(
    s,
    () => {},
    () => 0.431
  );
  assert(gale ? game.enterGale(1, side, [0, 1]) : game.enterMoot(0, 1, side));
  const view = { game, scene: new T.Scene(), quality, feedback: 2 };
  A.mount(view);
  return view;
}
function move(view, dt, hz = 60) {
  while (dt > 1e-8) {
    const tick = Math.min(dt, 1 / hz);
    view.game.step(tick);
    A.update(view);
    dt -= tick;
  }
}
function launch(view, p = { x: -2.5, z: 1 }, q = { x: 2.5, z: 1 }) {
  assert(B.cast(view.game, p));
  move(view, 0.68, 20);
  assert(B.lift(view.game, q));
  A.update(view);
  return view.game.moot.field.lift;
}

function measure(view, e, hz) {
  const { root, pole, relay: r } = view.battleflag;
  const { bird, ring, draw, wake } = r,
    p = draw.geometry.attributes.position;
  const q = V(),
    rel = new T.Matrix4(),
    spindle = new T.Matrix4();
  const feet = bird.getObjectsByProperty("name", "Foot");
  let lock = 0,
    clearance = Infinity,
    reach = 0,
    low = 1,
    high = -1,
    stride = 0,
    clasp = Infinity,
    passes = 0;
  assert.equal(feet.length, 2);
  assert.equal(wake.tips.length, 2);
  const previous = wake.tips.map((t) => t.getWorldPosition(V()));
  const steps = Math.ceil(e.duration * hz),
    dt = e.duration / steps;
  for (let i = 1; i <= steps + Math.floor(0.111 / dt); i++) {
    move(view, dt, hz);
    root.updateMatrixWorld(true);
    const free = e.t - e.duration;
    const tip = pole.localToWorld(q.set(0, 2.8, 0));
    const center = ring.getWorldPosition(V());
    near(tip.x, center.x);
    near(tip.z, center.z);
    near(center.y - tip.y, 0.043 * bird.scale.x);
    const held = e.t >= 0.068 && free <= 1e-7;
    spindle.copy(ring.matrixWorld).invert();
    if (held) {
      passes++;
      for (const f of feet) {
        const { x, y, z } = f.getWorldPosition(q).applyMatrix4(spindle);
        lock = Math.max(lock, Math.abs(Math.abs(x) - 0.064), Math.abs(y - 0.0465), Math.abs(z));
      }
    }
    rel.copy(pole.matrixWorld).invert().multiply(bird.matrixWorld);
    spindle.multiply(bird.matrixWorld);
    for (let j = 0; j < p.count; j++) {
      const { x, y, z } = q.fromBufferAttribute(p, j).applyMatrix4(rel);
      if (y < 2.98) {
        const cap = Math.max(y - 2.8, 2.5 - y, Math.hypot(x, z) - 0.09);
        const bar = Math.max(y - 2.51, 2.38 - y, Math.abs(x) - 0.665, z - 0.16, -z - 0.011);
        const cloth = Math.max(y - 2.389, 1.1 - y, Math.abs(x) - 0.515, z - 0.258, -z - 0.081);
        clearance = Math.min(clearance, cap, bar, cloth);
      }
      if (ring.visible) {
        q.fromBufferAttribute(p, j).applyMatrix4(spindle);
        if (Math.abs(q.x) < 0.123) {
          const d = Math.hypot(q.y, q.z) - 0.031;
          clasp = Math.min(clasp, d);
        }
      }
    }
    for (const [k, o] of wake.tips.entries()) {
      o.getWorldPosition(q);
      const offset = wake.start + 4 * k * (wake.steps + 1);
      near(
        q.distanceTo(V().fromBufferAttribute(wake.p, offset).applyMatrix4(r.root.matrixWorld)),
        0,
        0.00001
      );
      stride = Math.max(stride, q.distanceTo(previous[k]));
      previous[k].copy(q);
      const y = q.y - bird.position.y;
      if (held) {
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    if (held) reach = Math.max(reach, previous[0].distanceTo(previous[1]));
  }
  assert(passes >= 5 && lock < 1e-6, `unseated pad at ${hz} Hz, drift ${lock}`);
  assert(clearance > 0.018, `wing struck the pole or cloth, clearance ${clearance}`);
  near(clasp, 0);
  assert(reach > 2.6 && low < -0.81 && high > 0.98);
  assert(stride / dt < 32, `wingtip speed ${stride / dt} m/s`);
}

test("flight training and a built standard unlock the actor even if the player hid the town bird", () => {
  for (const [trained, level] of [
    [false, 0],
    [true, 0],
    [false, 1],
    [true, 1],
  ]) {
    const v = board({ trained, level });
    const { root, relay } = v.battleflag;
    assert.equal(!!relay, trained && !!level);
    if (relay) {
      assert.equal(relay.root.parent, root);
      assert.equal(R.snapshot(relay), null);
      assert(!relay.root.visible);
    }
    Art.release(root);
  }
});

test("the eight claws straddle the swivel through a loaded stroke, at all bearings and both budgets", () => {
  for (const [style, d, yaw, hz] of [
    [0, 0.48, 0, 120],
    [1, 5, Math.PI / 2, 120],
    [2, 7.7, -Math.PI / 2, 120],
    [3, 4.1, 2.23, 120],
    [2, 5.3, 0.623, 40],
    [3, 5, Math.PI, 30],
    [0, 5, 0, 15],
  ]) {
    const v = board({ style, side: style % 3, quality: style === 3 ? "fine" : "fast" });
    const p = { x: -d * 0.5 * Math.sin(yaw), z: -d * 0.5 * Math.cos(yaw) };
    const e = launch(v, p, { x: -p.x, z: -p.z });
    measure(v, e, hz);
    Art.release(v.battleflag.root);
  }
});

test("the falcon pushes clear before its toes can catch the moving spindle on release", () => {
  const v = board(),
    e = launch(v);
  const { relay: r, root } = v.battleflag;
  const { bird, ring } = r,
    h = bird.userData.hitSurface;
  const toes = h.parts.filter((p) => ["Digit", "Hook", "Pad"].includes(p.joint.name));
  assert.equal(toes.filter((p) => p.joint.name === "Hook").length, 8);
  const q = V(),
    rel = new T.Matrix4();
  let clearance = Infinity;
  for (const d of [0.46, 7.7]) {
    e.duration = 0.32 + d * 0.036;
    for (let i = 0; i < 8; i++) {
      const yaw = (i * Math.PI) / 4;
      e.to = { x: e.from.x + d * Math.sin(yaw), z: e.from.z + d * Math.cos(yaw) };
      for (let j = 1; j <= 12; j++) {
        // The first two 60 Hz frames, sampled every 2.5 milliseconds.
        e.t = e.duration + j / 400;
        R.update(r, v);
        root.updateMatrixWorld(true);
        rel.copy(ring.matrixWorld).invert().multiply(bird.matrixWorld);
        for (const { offset, p } of toes)
          for (let k = offset; k < offset + p.length; k += 3) {
            q.fromArray(h.geom.attributes.position.array, k).applyMatrix4(rel);
            clearance = Math.min(clearance, Math.max(Math.abs(q.x) - 0.13, Math.hypot(q.y, q.z) - 0.031));
          }
      }
    }
  }
  assert(clearance > 0.001);
  Art.release(root);
});

test("one immutable clock restores the carry, release and departure after the field has been recalled", () => {
  const v = board({ gale: true, style: 3, side: 1 }),
    e = launch(v);
  const { relay: r, root } = v.battleflag;
  const { draw, light, ring, bird, wake } = r;
  const { position, normal } = draw.geometry.attributes;
  const capture = () => [
    ...r.root.position,
    ...r.root.quaternion,
    ...bird.position,
    ...bird.quaternion,
    ...ring.position,
    ...ring.quaternion,
    ring.visible,
    light.material.opacity,
    draw.material.opacity,
    position.array.slice(),
    normal.array.slice(),
    wake.p.array.slice(),
    wake.c.array.slice(),
  ];
  move(v, 0.23);
  const during = R.snapshot(r),
    first = capture();
  assert(Object.isFrozen(during) && JSON.stringify(during).length < 150);
  const version = position.version;
  R.update(r, v);
  assert.equal(position.version, version);
  assert.equal(R.snapshot(r), during);
  move(v, e.duration - e.t + 0.01);
  const after = R.snapshot(r),
    second = capture();
  assert(B.cast(v.game) && !v.game.moot.field.flag);
  move(v, 0.235);
  const away = R.snapshot(r),
    third = capture();
  assert(!ring.visible && r.root.visible && bird.visible && bird.position.y > 3.44);
  assert.notDeepEqual(position.array, first.at(-4));
  move(v, 0.41);
  assert(!r.root.visible && !v.game.moot.field.lift);
  assert.equal(R.snapshot(r), null);
  const review = new T.Group();
  review.add(r.root);
  for (const [state, data] of [
    [after, second],
    [during, first],
    [away, third],
    [during, first],
  ]) {
    R.restore(r, state);
    assert.deepEqual(capture(), data);
    assert.equal(R.snapshot(r), state);
  }
  root.add(r.root);
  R.restore(r, null);
  assert(!r.root.visible);
  Art.release(root);
});

test("the four liveries batch, dim and release independently of the live standard", () => {
  const colours = new Set();
  for (const style of [0, 1, 2, 3]) {
    const low = style < 3;
    const v = board({ style, dye: 5 - style, quality: low ? "fast" : "fine" });
    launch(v);
    move(v, 0.263);
    const { root, relay: r } = v.battleflag;
    const { draw, bird, light, wake } = r;
    let calls = 0,
      tris = 0,
      released = 0;
    assert(draw.material === r.material && !draw.castShadow && r.root.visible);
    r.root.traverseVisible((o) => {
      if (!o.material) return;
      assert(o.userData.relay);
      calls++;
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      if (!o.isSprite) o.geometry.addEventListener("dispose", () => released++);
    });
    assert(calls === 4 && tris < (low ? 4500 : 16600));
    const h = bird.userData.hitSurface;
    const mantle = h.parts.find((p) => p.joint.name === "Mantle and breast");
    colours.add(
      h.base
        .subarray(mantle.offset, mantle.offset + mantle.p.length)
        .reduce((a, b) => a + b, 0)
        .toFixed(3)
    );
    const live = R.snapshot(r);
    const before = draw.geometry.attributes.position.array.slice();
    v.feedback = 0;
    R.update(r, v);
    assert(!light.visible && !wake.mesh.visible && bird.visible);
    assert.deepEqual(draw.geometry.attributes.position.array, before);
    R.restore(r, live);
    assert(light.visible && wake.mesh.visible);
    Art.release(root);
    assert.equal(released, 3);
  }
  assert.equal(colours.size, 4);
});
