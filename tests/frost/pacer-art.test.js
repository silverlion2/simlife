"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const P = require("../../js/frost/pacesetter");
const Art = require("./fauna-rig")([]);
const { T } = Art;
const filename = require.resolve("../../js/frost/pacer-art");
const context = vm.createContext({ Art });
const A = vm.runInContext(fs.readFileSync(filename, "utf8") + "\nFrostPacerArt", context, { filename });
const v = () => new T.Vector3();

function route() {
  const points = [
    [0, -2, -5, 0, 1],
    [530, -2, -2.35, 0, 1],
    [1100, -2, 0.5, 0, 2],
    [1620, -1.42, 1.649, 1.53, 3],
    [2090, 0.27, 1.7, 1.564, 4],
    [2320, 2.948, 1.07, 2.02, 5],
    [2800, 3.31, 0.92, 3.077, 6],
    [3230, 3.31, 0.92, -3.06, 0],
    [3800, 3.31, 0.92, -1.88, 0],
  ].map(([ms, x, z, angle, move]) => ({ ms, x, z, angle, move }));
  return {
    points,
    flags: [{ x: 1.7, z: -3.8, ms: 301, until: 2175 }],
    duration: 3800,
    ends: [1400, 2650, 3800],
  };
}
function record(grip) {
  const suit = Array.from({ length: 12 }, (_, i) => [0, i ? grip % 3 : grip, 0, 0, 0, 3, 0, 0, 0, 0]);
  return { mode: 13, result: 1, grip, suit, hunt: [grip % 3] };
}
function view(grip = 0, line = route()) {
  const rival = { line, record: record(grip), hide: false };
  return {
    scene: new T.Scene(),
    quality: "fast",
    software: true,
    feedback: 1,
    game: { time: 0, h: { x: 5, z: 7 }, enemies: [], danger: [], moot: { rival, field: {} } },
  };
}
function sample(view, ms, dt = 1 / 60) {
  view.game.time = ms * 0.001;
  A.update(view, dt);
  return view.pacer;
}

test("script starts before the decoder and an ordinary encounter allocates nothing", () => {
  const game = { time: 0.378, moot: null };
  const scene = new T.Scene();
  A.update({ game, scene }, 0.3);
  game.moot = {};
  A.update({ game, scene }, 0.3);
  assert.equal(scene.children.length, 0);
  A.clear({ game, scene });
});
context.FrostPacesetter = P;

test("past gear, motion and pennon stay in a private transparent scene branch", () => {
  const names = ["Longsword", "Battleaxe", "Maul", "Longbow", "Wand", "Glaive", "Sabre"];
  for (let grip = 0; grip < names.length; grip++) {
    const w = view(grip),
      before = JSON.stringify(w.game);
    w.game.time = 0.92;
    const input = JSON.stringify(w.game);
    const { root, rider, flag } = sample(w, 920);
    assert.equal(w.scene.children.length, 1);
    assert.equal(w.scene.children[0], root);
    assert.equal(rider.weapon.name, names[grip]);
    assert.equal(root.getObjectsByProperty("name", "Sabre").length, grip === 6 ? 2 : 0);
    assert.equal(root.getObjectsByProperty("name", "Shield").length, +(grip <= 2 || grip === 4));
    const skin = rider.actor.userData.hitSurface;
    assert.ok(skin.geom.index.count < 3 * 5400);
    let calls = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      calls++;
      assert.ok(o.material.transparent && !o.material.depthWrite && o.material.depthTest);
      assert.ok(!o.castShadow && !o.receiveShadow);
    });
    assert.ok(calls <= 4);
    assert.equal(flag.pole.visible, true);
    assert.equal(JSON.stringify(w.game), input);
    const pts = skin.geom.attributes.position.array;
    for (let ms = 11; ms < 3800; ms += 43) {
      sample(w, ms);
      const p = P.at(w.game.moot.rival.line, ms);
      assert.ok(Math.hypot(rider.actor.position.x - p.x, rider.actor.position.z - p.z) < 1e-7);
      assert.ok(Math.abs(rider.actor.rotation.y - p.angle) < 1e-7);
      let lowest = Infinity;
      for (let i = 1; i < pts.length; i += 3) lowest = Math.min(lowest, pts[i]);
      assert.ok(
        lowest > 0.001 && lowest < (p.speed > 0.1 ? 0.226 : 0.026),
        JSON.stringify({ grip, ms, lowest })
      );
    }
    w.game.time = 0;
    assert.equal(JSON.stringify(w.game), before);
    A.clear(w);
    assert.equal(root.parent, null);
  }
});

test("a planted heel stays on its world mark, including through dropped frames", () => {
  const w = view(0, {
    points: [
      { ms: 0, x: 0, z: -5, angle: 0, move: 1 },
      { ms: 2000, x: 0, z: 5, angle: 0, move: 1 },
    ],
    flags: [],
    duration: 2000,
  });
  // At 5 m/s on a straight course the first sabaton should carry
  // the weight from 512 ms through roughly 680 ms.
  const heel = (ms) => {
    const rig = sample(w, ms).rider;
    const foot = rig.soles[0].leg.ankle;
    const p = foot.getWorldPosition(v());
    return { p, other: rig.soles[1].leg.ankle.getWorldPosition(v()) };
  };
  const a = heel(523),
    b = heel(601),
    c = heel(672);
  assert.ok(a.p.distanceTo(b.p) < 0.009 && a.p.distanceTo(c.p) < 0.009);
  assert.ok(a.other.distanceTo(c.other) > 1.06);
  assert.ok(heel(795).p.y > a.p.y + 0.164);
  A.clear(w);
});

test("seeking, switching camera and reducing feedback never desynchronise the race", () => {
  const w = view(5),
    { root, rider } = sample(w, 890);
  const ghost = rider.actor.userData.hitSurface.geom;
  const trail = root.getObjectByName("Silk wake");
  const read = () => [
    ghost.attributes.position.array.slice(),
    ghost.attributes.normal.array.slice(),
    trail.geometry.attributes.position.array.slice(),
    trail.geometry.attributes.color.array.slice(),
  ];
  const p = read();
  sample(w, 890, 0.4);
  assert.deepEqual(read(), p);
  sample(w, 3094, 1);
  w.chase = {};
  sample(w, 890, 0);
  assert.deepEqual(read(), p);
  assert.ok(trail.visible);
  w.feedback = 0;
  sample(w, 890);
  assert.ok(!trail.visible && rider.actor.visible);
  assert.deepEqual(read()[0], p[0]);
  A.clear(w);
});

test("yield to live hazards and the current hero, clear markers on recall, discard on reset", () => {
  const w = view(),
    g = w.game,
    m = g.moot;
  const { rider, root, flag } = sample(w, 299);
  assert.ok(!flag.pole.visible);
  sample(w, 883);
  assert.ok(flag.pole.visible);
  const opacity = () => rider.material.uniforms.pulse.value.y;
  const p = P.at(m.rival.line, 883),
    bright = opacity();
  m.field.flag = { x: p.flag.x, z: p.flag.z };
  sample(w, 883);
  assert.ok(!flag.pole.visible);
  m.field.flag = null;
  g.enemies.push({ x: p.x, z: p.z, kind: 2 });
  sample(w, 883);
  assert.ok(opacity() < bright * 0.5);
  g.enemies.length = 0;
  g.danger.push({ x: p.x, z: p.z, r: 2.5 });
  sample(w, 883);
  assert.ok(opacity() < bright * 0.5);
  g.danger.length = 0;
  Object.assign(g.h, { x: p.x, z: p.z });
  sample(w, 883);
  assert.ok(!rider.actor.visible && flag.pole.visible);
  sample(w, 2175);
  assert.ok(!flag.pole.visible);
  for (const [obj, key] of [
    [m.rival, "hide"],
    [w, "frozen"],
    [m, "draft"],
    [g, "result"],
    [g, "town"],
  ]) {
    obj[key] = true;
    sample(w, 1770);
    assert.equal(root.visible, false, key);
    obj[key] = false;
    sample(w, 1770);
    assert.equal(root.visible, true, key);
  }
  sample(w, 3800);
  assert.ok(!root.visible);
  let disposed = 0,
    owners = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    owners++;
    o.geometry.addEventListener("dispose", () => disposed++);
    o.material.addEventListener("dispose", () => disposed++);
  });
  m.rival.line = route();
  sample(w, 413);
  assert.equal(disposed, owners * 2);
  assert.notEqual(w.pacer.root, root);
  assert.equal(w.scene.children.length, 1);
  m.rival = null;
  A.update(w, 0);
  A.clear(w);
  assert.equal(w.scene.children.length, 0);
  assert.equal(w.pacer, null);
});

test("a 25 ms about-face has an unbroken turn, including scrubbing through the ±π seam", () => {
  for (const [start, end] of [
    [0, Math.PI],
    [0, -Math.PI],
    [3.08, -3.09],
    [-3.08, 3.09],
  ]) {
    const points = [0, 500, 525, 1100].map((ms) => ({
      ms,
      x: 2,
      z: 1,
      move: 0,
      angle: ms < 525 ? start : end,
    }));
    const line = { points, flags: [], duration: 1100 };
    const w = view(0, line);
    const look = (ms) => {
      const { actor, pivot } = sample(w, ms).rider;
      assert.ok(Math.abs(actor.rotation.y - P.at(line, ms).angle) < 1e-7);
      return pivot.getWorldDirection(v());
    };
    const mid = look(533);
    let previous = look(324),
      turn = 0;
    for (let ms = 340; ms < 768; ms += 16) {
      const next = look(ms),
        angle = Math.atan2(previous.z * next.x - previous.x * next.z, previous.dot(next));
      assert.ok(Math.abs(angle) < 0.253);
      turn += angle;
      previous = next;
    }
    const delta = end - start;
    const wanted = delta - 2 * Math.PI * Math.round(delta / (2 * Math.PI));
    assert.ok(Math.abs(turn - wanted) < 1e-7);
    look(255);
    assert.ok(mid.distanceTo(look(533)) < 1e-7);
    A.clear(w);
  }
});

test("the racing archer nocks, draws and releases a continuous string between the stave tips", () => {
  const line = {
    duration: 2000,
    flags: [],
    points: [
      { ms: 0, x: 1, z: 4, angle: 1, move: 2 },
      { ms: 2000, x: -3, z: -3, angle: 3, move: 1 },
    ],
  };
  const w = view(3, line);
  function read(ms) {
    const { weapon, arms } = sample(w, ms).rider;
    const ends = weapon.children.map((c) => c.localToWorld(v().set(0, 1, 0)));
    assert.equal(ends.length, 2);
    assert.ok(ends[0].distanceTo(ends[1]) < 1e-6);
    const nock = ends[0];
    const rear = arms[0].hand.getWorldPosition(v()),
      fore = arms[1].hand.getWorldPosition(v());
    return { grip: nock.distanceTo(rear), pull: nock.distanceTo(fore) };
  }
  const rest = read(0);
  assert.ok(rest.pull < 0.23 && rest.grip > 0.17);
  for (let ms = 82; ms <= 278; ms += 7) assert.ok(read(ms).grip < 1e-6);
  const held = read(251);
  assert.ok(held.pull > 0.958 && held.grip < 1e-6);
  const loose = read(331);
  assert.ok(loose.pull < 0.23 && loose.grip > 0.52);
  assert.deepEqual(read(251), held);
  A.clear(w);
});

test("the forward hand slides along the glaive throughout a moving thrust", () => {
  const line = {
    duration: 1900,
    flags: [],
    points: [
      { ms: 0, x: 0, z: 4, angle: 0, move: 2 },
      { ms: 1900, x: 0, z: -4, angle: 0, move: 1 },
    ],
  };
  const w = view(5, line);
  let close = Infinity,
    wide = 0;
  for (let ms = 0; ms < line.duration; ms += 11) {
    const { weapon, arms } = sample(w, ms).rider;
    const grip = weapon.worldToLocal(arms[1].hand.getWorldPosition(v()));
    assert.ok(Math.hypot(grip.x, grip.z) < 1e-6);
    close = Math.min(close, grip.y);
    wide = Math.max(wide, grip.y);
  }
  assert.ok(close > 0.302 && wide - close > 0.232);
  A.clear(w);
});

test("a one-tick interruption cannot squeeze a complete sword cut, thrust or shot into that frame", () => {
  for (const grip of [0, 3, 5]) {
    const line = {
      duration: 1200,
      flags: [],
      points: [0, 400, 425, 1200].map((ms) => ({
        ms,
        x: 0,
        z: 0,
        angle: 0,
        move: ms === 400 ? 2 : 0,
      })),
    };
    const w = view(grip, line);
    const read = (ms) => {
      const { weapon, arms } = sample(w, ms).rider;
      return [weapon.localToWorld(v().set(0, 1, 0)), ...arms.map((arm) => arm.hand.getWorldPosition(v()))];
    };
    const start = read(398);
    for (let ms = 400; ms < 430; ms += 3) {
      read(ms).forEach((p, i) => assert.ok(p.distanceTo(start[i]) < 0.076));
    }
    A.clear(w);
  }
});

test("in shoulder view the ghost yields an enemy's sightline even across a wide gap", () => {
  const w = view(),
    { game: g } = w;
  const p = P.at(g.moot.rival.line, 712);
  const look = new T.PerspectiveCamera(39, 1.6, 0.1, 110);
  look.position.set(p.x, 1.235, p.z + 4);
  look.lookAt(p.x, 1.235, p.z);
  look.updateMatrixWorld();
  w.camera = look;
  const opacity = () => sample(w, 712).rider.material.uniforms.pulse.value.y;
  const initial = opacity();
  const boss = { x: p.x, z: p.z - 6, kind: 2 };
  g.enemies = [boss];
  assert.ok(opacity() < initial * 0.32);
  boss.x += 4;
  assert.equal(opacity(), initial);
  boss.x = p.x;
  boss.z = p.z + 3;
  assert.equal(opacity(), initial);
  A.clear(w);
});
