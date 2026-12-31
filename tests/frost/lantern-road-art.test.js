"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const R = require("../../js/frost/reach"),
  A = require("../../js/frost/lanes"),
  O = require("../../js/frost/outlands");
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
  FrostLanes: A,
  FrostOutlands: O,
});
const modules = [
  "daylight",
  "art",
  "contours",
  "patina",
  "town",
  "flagstaff-art",
  "waystones-art",
  "lantern-road",
];
for (const src of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { Art, T, L } = vm.runInContext("({Art,T:Art.T,L:Art.lanternRoad})", context);

const route = (tier = 2, dye = 0, nodes = [R.spawn, A.fit(R.sites[1]), A.fit(R.sites[3])]) => ({
  tier,
  dye,
  nodes,
});
function setup(lines = []) {
  const lanes = A.initial();
  lines.forEach((line, i) => (lanes.lines[i] = line));
  const game = { h: { ...R.spawn }, s: { lanes, range: { tent: null } }, range: { sun: 0.75 }, time: 4.34 };
  const camera = new T.OrthographicCamera(-148, 148, 128, -128, 0.05, 214);
  const scene = new T.Scene();
  camera.position.set(0, 126, 0);
  camera.lookAt(0, 0, -0.003);
  const v = { camera, scene, game, feedback: 2 };
  const root = L.build(v);
  scene.add(root);
  function tick() {
    game.time += 0.036;
    L.step(v, root, 0.036);
  }
  return { game, lanes, v, camera, scene, root, tick, find: (n) => root.getObjectByName(n) };
}

function shader(mesh) {
  const source = T.ShaderLib[mesh.material.isMeshBasicMaterial ? "basic" : "phong"];
  const program = { uniforms: {}, vertexShader: source.vertexShader, fragmentShader: source.fragmentShader };
  mesh.material.onBeforeCompile(program);
  return program;
}
function instances(mesh) {
  const m = new T.Matrix4(),
    list = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    list.push(new T.Vector3().setFromMatrixPosition(m));
  }
  return list;
}
const north = [
  { x: 0, z: 54 },
  { x: 0, z: 31 },
  { x: 0, z: 18 },
];
const silhouettes = ["Trail pillars", "Banner pillars", "Lantern bow"];
test("upgrading the same road reuses the survey, opens a passage and releases each old fitting", () => {
  const { root, tick, lanes, find } = setup();
  assert.equal(root.children.length, 0);
  assert.equal(root.visible, false);
  const models = [];
  let disposed = 0,
    expected = 0,
    shared = 0;
  const atlas = [Art.contact, Art.maps[0], Art.haze];
  const track = () => shared++;
  for (const texture of atlas) texture.addEventListener("dispose", track);
  for (let tier = 0; tier < 3; tier++) {
    const line = route(tier, tier, north);
    lanes.lines = [line, ...Array(5).fill(null)];
    tick();
    assert.equal(disposed, expected);
    const gate = find(silhouettes[tier]);
    assert.ok(gate.isInstancedMesh && gate.count >= 2);
    const points = gate.geometry.attributes.position;
    models.push(points.count);
    for (let j = 0; j < points.count; j++) {
      if (Math.abs(points.getX(j)) < 1.341) assert.ok(points.getY(j) > 3.44, "low fixture over rider");
    }
    const glows = find("Lamp halos");
    assert.equal(!!glows, tier === 2);
    for (const m of root.children) {
      for (const a of Object.values(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
      for (const resource of [m.geometry, m.material, ...(m.isInstancedMesh ? [m] : [])]) {
        expected++;
        resource.addEventListener("dispose", () => disposed++);
      }
    }
    const version = gate.instanceMatrix.version;
    tick();
    tick();
    assert.ok(find(silhouettes[tier]) === gate);
    assert.equal(gate.instanceMatrix.version, version, "rebuilt a stationary road");
  }
  assert.ok(models[0] < models[1] && models[1] < models[2]);
  lanes.lines = A.initial().lines;
  tick();
  assert.equal(root.children.length, 0);
  assert.equal(root.visible, false);
  assert.equal(disposed, expected);
  assert.equal(shared, 0);
  for (const texture of atlas) texture.removeEventListener("dispose", track);
  Art.release(root);
});

test("six roads share eight draws and keep every shaft off the active roads, trees, water and clearings", () => {
  const stops = [
    [0, 1, 3],
    [3, 2, 7],
    [11, 12],
    [4, 5],
    [6, 13, 14],
    [10, 7],
  ];
  const lines = stops.map((list, i) =>
    route(
      i % 3,
      i % 4,
      list.map((id) => A.fit(R.sites[id])),
    ),
  );
  const { root, find, game } = setup(lines);
  const plans = A.list(game.s);
  assert.ok(plans.every(Boolean));
  assert.ok(root.children.filter((o) => o.visible).length <= 8);
  const bases = instances(find("Post shadows"));
  assert.ok(bases.length >= 44);
  for (const [i, p] of bases.entries()) {
    assert.ok(!R.contact(p.x, p.z, 1.04));
    assert.ok(R.water(p.x, p.z) > 0.92 && R.road(p.x, p.z) > 1.36);
    assert.ok(
      R.bridges.every((b) => Math.abs(p.x - b.x) > b.len / 2 + 1 || Math.abs(p.z - b.z) > b.width / 2 + 0.95),
    );
    assert.ok(R.clearings.every((q) => R.gap(p, q) > 9.1) && R.camps.every((q) => R.gap(p, q) > 6.1));
    assert.ok(plans.every((t) => A.near(t, p) > 1.57));
    assert.ok(bases.slice(0, i).every((q) => R.gap(p, q) > 2.75));
  }
  const palette = [0xbd5940, 0x75aa6c, 0xd0933e, 0x69b6c9];
  const pigments = new Set();
  for (const mesh of root.children) {
    if (!mesh.isInstancedMesh || mesh.material.transparent) continue;
    const { roadStake: key, roadInk: colors } = mesh.geometry.attributes;
    for (let i = 0; i < mesh.count; i++) {
      const dye = plans[key.getX(i) - 1].dye;
      const tint = new T.Color().fromBufferAttribute(colors, i);
      assert.equal(tint.getHex(), palette[dye]);
      pigments.add(dye);
    }
  }
  assert.equal(pigments.size, 4);
  Art.release(root);
});

test("overlapping roads share a verge while moving camp culls the attached lamps", () => {
  const upgraded = route(2, 2, north),
    reverse = route(0, 0, [...upgraded.nodes].reverse());
  const { game, root, tick, find } = setup([reverse, upgraded]);
  const bows = find("Lantern bow"),
    spots = find("Lamp halos");
  assert.ok(!find("Trail marker"));
  assert.ok(!find("Trail pillars"));
  const place = instances(bows)[0];
  const all = spots.count,
    arches = bows.count;
  game.range.pitch = { x: place.x, z: place.z, style: 0, dye: 1, angle: 0 };
  tick();
  assert.ok(bows.count < arches && spots.count <= all - 7);
  game.s.range.tent = game.range.pitch;
  game.range.pitch = null;
  tick();
  assert.ok(bows.count < arches);
  game.s.range.tent = null;
  tick();
  assert.equal(bows.count, arches);
  assert.equal(spots.count, all);
  assert.ok(find("Lamp halos") === spots);
  Art.release(root);
});

test("night, relay, cloak clearance and flight update uniforms without re-baking geometry", () => {
  const { root, game, v, tick, find } = setup([null, route(2, 1)]);
  const line = A.list(game.s)[1];
  const gate = find("Lantern bow"),
    cue = find("Courier stop");
  const original = gate.count;
  const body = shader(gate),
    lamp = shader(find("Lamp halos"));
  assert.ok(body.vertexShader.includes("instanceMatrix") && body.fragmentShader.includes("roadSky"));
  assert.ok(lamp.fragmentShader.includes("postCoverage()*vMark.z"));
  const { roadLeg, roadSky, roadAxis, roadRider } = body.uniforms;
  assert.ok(lamp.uniforms.roadSky === roadSky);
  assert.equal(roadSky.value.y, 0);
  assert.equal(roadLeg.value.x, 0);
  game.range.sun = 0.25;
  game.range.ride = { mix: 1 };
  const snapshot = JSON.stringify(game.s);
  for (const back of [false, true])
    for (let passed = 0; passed < line.nodes.length; passed++) {
      game.range.relay = { slot: 1, passed, back };
      tick();
      const index = back ? line.nodes.length - 1 - passed : passed;
      assert.equal(roadSky.value.y, 1);
      assert.ok(roadRider.value.y > 1.35);
      assert.equal(roadLeg.value.x, 2);
      assert.equal(roadLeg.value.y, index + 1);
      assert.equal(roadLeg.value.w, line.metres[line.stops[index]]);
      if (passed) assert.equal(roadLeg.value.z < roadLeg.value.w, !back);
      assert.ok(cue.visible && R.gap(cue.position, line.nodes[index]) < 1e-7);
    }
  game.range.relay = null;
  v.feedback = 0;
  v.camera = new T.PerspectiveCamera(50, 1.7, 0.095, 180);
  v.camera.position.set(0, 3, 60);
  v.camera.lookAt(0, 1, 38);
  tick();
  assert.ok(roadAxis.value.w > 0);
  assert.ok(!cue.visible && roadSky.value.x === 0 && roadSky.value.z === 0);
  assert.ok(gate.count < original);
  game.range.scout = { x: -10, y: 20, z: -45 };
  v.camera.position.set(-10, 24, -52);
  v.camera.lookAt(-10, 2, -39);
  tick();
  assert.equal(roadAxis.value.w, -1);
  assert.ok(find("Lantern bow") === gate);
  assert.equal(JSON.stringify(game.s), snapshot);
  Art.release(root);
});
