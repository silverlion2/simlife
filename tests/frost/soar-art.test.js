"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const R = require("../../js/frost/reach"),
  A = require("../../js/frost/soar");
const S = require("../../js/frost/flagstaff");
const createElement = () => ({
  getContext: () =>
    new Proxy(
      {
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    ),
});
const context = vm.createContext({
  console,
  AbortController,
  document: { createElement },
  Path2D: class {},
  FrostReach: R,
  FrostFlagstaff: S,
});
const modules = ["daylight", "art", "contours", "falcon", "soar-art"];
for (const src of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { Art, T, L } = vm.runInContext("({Art,T:Art.T,L:Art.soar})", context);

function setup(ratio = 16 / 9) {
  const a = A.create({ ...R.spawn, angle: Math.PI });
  const game = { h: { ...R.spawn }, s: { roost: { style: 0 }, flagstaff: S.initial() }, range: { scout: a } };
  const c = new T.PerspectiveCamera(49.5, ratio, 0.093, 184);
  const v = { camera: c, w: 900 * ratio, h: 900, game, feedback: 2 };
  L.camera(v, a, 0);
  const group = L.build(v),
    scene = new T.Scene();
  scene.add(group);
  const bird = group.getObjectByName("信隼"),
    trails = group.getObjectByName("Condensation");
  function tick(input = {}, dt = 1 / 60) {
    A.fly(a, input, dt);
    L.camera(v, a, dt);
    L.step(v, group, dt);
  }
  return { v, game, a, c, group, bird, trails, tick };
}

test("launch puts the home kite above the scout and leads every marked approach", () => {
  const { v, a, c, game, group } = setup(),
    p = new T.Vector3();
  const hero = { ...game.h },
    save = JSON.stringify(game.s);
  p.copy(A.spots[8]).project(c);
  assert.ok(Math.abs(p.x) < 0.03 && p.y > 0.23 && p.y < 0.62);
  p.copy(a).project(c);
  assert.ok(Math.abs(p.x) < 0.03 && p.y < -0.17 && p.y > -0.34);
  for (const kite of A.spots) {
    Object.assign(a, A.create({ ...R.spawn, angle: Math.PI }));
    A.go(a, kite);
    L.camera(v, a, 0, true);
    let seen = 0;
    for (let i = 0; a.goal && i < 800; i++) {
      A.fly(a, {}, 1 / 45);
      L.camera(v, a, 1 / 45);
      const dx = kite.x - a.x,
        dz = kite.z - a.z,
        dist = Math.hypot(dx, dz);
      const ahead = dx * Math.sin(a.angle) + dz * Math.cos(a.angle);
      // Test while the target is in the forward cone, up to the catch.
      if (dist < 4 || ahead < 0.975 * dist) continue;
      p.copy(kite).project(c);
      assert.ok(p.z < 1 && Math.abs(p.x) < 0.39 && Math.abs(p.y) < 0.62, "lost kite " + kite.id);
      seen++;
    }
    assert.ok(seen > 48, "too little warning for kite " + kite.id);
  }
  assert.deepEqual(game.h, hero);
  assert.equal(JSON.stringify(game.s), save);
  Art.release(group);
});

test("changing mantle, banner dye and detail replaces one batched rig without leaking it", () => {
  const { v, a, game, group, tick, trails } = setup();
  const draw = () => group.getObjectByName("信隼").userData.hitSurface.draw;
  const initial = draw().geometry;
  let freed = 0;
  const shapes = [],
    colors = new Set();
  for (let i = 0; i < 5; i++) {
    game.s.roost.style = Math.min(i, 3);
    game.s.flagstaff.dye = i;
    v.quality = i < 2 ? "fine" : "fast";
    if (i > 0) draw().geometry.addEventListener("dispose", () => freed++);
    tick();
    assert.equal(freed, i);
    const geometry = draw().geometry;
    if (i === 0) assert.equal(geometry, initial);
    shapes.push(geometry.attributes.position.count);
    const pigment = geometry.attributes.color.array;
    colors.add(pigment.reduce((sum, value) => sum + value, 0));
    assert.equal(group.children.length, 2);
    assert.equal(group.getObjectByName("Condensation"), trails);
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(group.position.distanceTo(a) < 1e-6);
  }
  assert.ok(Math.max(...shapes.slice(2)) < Math.min(...shapes.slice(0, 2)) * 0.6);
  assert.equal(colors.size, 5);
  game.range.scout = null;
  L.step(v, group, 1 / 30);
  assert.equal(group.visible, false);
  game.range.scout = A.create(R.spawn);
  L.step(v, group, 0);
  assert.ok(group.visible && !trails.visible);
  Art.release(group);
});

test("slipstreams trace both real wingtips and remain in world space through a turn", () => {
  const { v, a, c, group, tick, bird, trails } = setup();
  const tips = [];
  bird.traverse((o) => {
    if (o.name === "Remex tip" && o.parent.name === "Primary") tips.push(o);
  });
  const ends = [tips[tips.length / 2 - 1], tips.at(-1)];
  const geom = trails.geometry;
  const p = new T.Vector3(),
    q = p.clone(),
    prior = p.clone();
  const at = (i) => p.fromBufferAttribute(geom.attributes.position, i).add(group.position);
  let flare = 0;
  for (let i = 0; i < 105; i++) {
    const dt = [0.012, 0.037, 0.019, 0.007, 0.025][i % 5];
    tick({ turn: 0.94, drive: 1, lift: i < 72 ? 1 : -1 }, dt);
    if (!trails.visible) continue;
    const size = geom.drawRange.count;
    assert.ok(size > 0 && size <= geom.index.count && size % 12 === 0);
    const mid = geom.attributes.color;
    flare = Math.max(flare, mid.getW(1));
    if (i < 27) continue;
    const last = Math.max(...geom.index.array.subarray(0, size));
    for (const o of ends) {
      q.setFromMatrixPosition(o.matrixWorld);
      let near = Infinity;
      for (let k = 1; k < last; k += 3) {
        if (mid.getW(k) > 0) near = Math.min(near, q.distanceToSquared(at(k)));
      }
      assert.ok(near < 1e-9, "vapour detached from a primary");
    }
  }
  assert.ok(flare > 0.29);
  assert.ok(geom.attributes.position.array.every(Number.isFinite));
  prior.copy(at(1));
  tick({ turn: 0.94, drive: 1 }, 1 / 60);
  let found = false;
  for (let k = 4; k <= 31; k += 3) if (prior.distanceTo(at(k)) < 0.009) found = true;
  assert.ok(found, "old condensation followed the bird");
  const frame = geom.attributes.position.array.slice(),
    look = c.matrixWorld.clone();
  const before = JSON.stringify(a);
  L.camera(v, a, 0);
  L.step(v, group, 0.05);
  assert.ok(c.matrixWorld.equals(look));
  assert.deepEqual(geom.attributes.position.array, frame);
  assert.equal(JSON.stringify(a), before);
  v.feedback = 0;
  L.camera(v, a, 0);
  L.step(v, group, 0);
  assert.equal(trails.visible, false);
  assert.equal(geom.drawRange.count, 0);
  assert.equal(c.rotation.z, 0);
  Art.release(group);
});

test("the orbit lens holds a paused frame, avoids the cape and keeps the wings inside narrow windows", () => {
  const { v, a, c, group, tick, bird } = setup(4 / 3);
  const draw = bird.userData.hitSurface.draw;
  const points = draw.geometry.attributes.position;
  const proj = new T.Matrix4(),
    p = new T.Vector3();
  for (let i = 0; i < 30; i++) {
    tick({ turn: 1, drive: 1, lift: 1 }, 1 / 30);
    if (i % 3) continue;
    group.updateMatrixWorld(true);
    const shot = c.matrixWorld.clone();
    a.orbit = Math.PI;
    a.tilt = 0.71;
    a.zoom = 1.3;
    L.camera(v, a, 0);
    assert.ok(shot.equals(c.matrixWorld));
    for (const orbit of [0, 1.57, -2.12, 3.14])
      for (const tilt of [-0.34, 0.96]) {
        Object.assign(a, { orbit, tilt });
        L.camera(v, a, 0, true);
        proj.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(draw.matrixWorld);
        for (let j = 0; j < points.count; j += 7) {
          p.fromBufferAttribute(points, j).applyMatrix4(proj);
          assert.ok(Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97 && p.z < 1, "clipped wing");
        }
      }
  }
  const cape = R.sites.find((q) => q.kind === "cape");
  Object.assign(a, A.create(cape), { orbit: 0, tilt: -0.34, zoom: 0.73, speed: 11, climb: 1 });
  v.w = 2100;
  for (const angle of [Math.PI - 0.016, -Math.PI + 0.017]) {
    a.angle = angle;
    L.camera(v, a, 0.016);
    assert.ok(c.position.y > 14.6);
    assert.equal(c.aspect, v.w / v.h);
    p.copy(a).project(c);
    assert.ok(Math.abs(p.x) < 0.1 && Math.abs(p.y) < 0.4);
  }
  Art.release(group);
});

test("the upper thermal gives a brief tip glint even after braking to a hover", () => {
  const { a, group, trails, tick } = setup();
  let seen = 0;
  for (let i = 0; i < 110; i++) {
    tick({ drive: -1, lift: 1 }, 0.04);
    if (a.y < 31.72 || !trails.visible) continue;
    assert.equal(a.speed, 0);
    assert.ok(trails.geometry.drawRange.count <= trails.geometry.index.count);
    seen++;
  }
  assert.ok(seen >= 7 && seen < 24);
  assert.equal(trails.visible, false);
  Art.release(group);
});
