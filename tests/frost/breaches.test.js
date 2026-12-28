"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict"), vm = require("node:vm"), path = require("node:path"), fs = require("node:fs");
const B = require("../../js/frost/borough"), C = require("../../js/frost/civic"), F = require("../../js/frost/model");
const S = require("../../js/frost/sally"), D = require("../../js/frost/sally-ground"), K = require("../../js/frost/sally-skirmish");
const { stronghold } = require("./curtain-pc"), { run } = require("./homecoming"), { sign } = require("./breadline-run");
const ctx = vm.createContext({
  AbortController, Frost: F, FrostCivic: C, FrostBorough: B,
  document: { createElement: () => ({ getContext: () => ({
    putImageData() {}, createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
    fillRect() {}, translate() {}, beginPath() {}, lineTo() {}, stroke() {}, arc() {}, fill() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }) }) },
});
for (const script of [
  "vendor/three-180.min",
  ...["daylight", "art", "contours", "smith", "patina", "town", "land", "curtain-art", "parcels",
    "breaches", "survey", "braziers", "watchfire"].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx), { T, breaches: H, parcels: P } = A;
const save = stronghold();
const town = run(1, save);
sign(town, { watch: 6, joint: 1 });
for (let i = 0; i < 4; i++) C.advance(save, F.route(save), C.pace);
assert.equal(S.need(save), "");
function setup(fast = false, extraGates = []) {
  const g = run(1, structuredClone(save));
  for (const at of extraGates)
    assert.equal(B.change(g.s.civic.south.tiles, B.place(at, B.curtain.gate), 6), "");
  const r = S.create(g);
  const docks = P.assemble(r.tiles, 2);
  const d = {
    sally: { r }, docks, net: docks.userData.network, cache: { key: "retained" },
    life: new T.Group(), view: { quality: fast ? "fast" : "fine", software: fast, feedback: 1 },
  };
  const step = (dt = 0) => H.step(d, r, dt);
  const part = (name) => d.life.getObjectByName(name);
  function fall(t) {
    t.hp = t.down = 0;
    t.fallen = r.time;
    K.event(r, t, "fall", 0, "shell");
    D.connect(r);
  }
  const done = () => {
    H.drop(d);
    assert.equal(d.life.children.length, 0);
    A.release(d.life);
    A.release(d.docks);
  };
  return { g, r, d, step, part, fall, done };
}
function inspect(root) {
  const result = [];
  root.traverseVisible((o) => {
    if (o.isMesh) result.push(o);
  });
  return result;
}
function snapshot(d) {
  const meshes = [];
  for (const { group } of d.docks.userData.blocks.values()) for (const mesh of group.children) {
    const { structures: spans = [], tall } = mesh.userData, g = mesh.geometry;
    if (!spans.length && tall === undefined) continue;
    for (let i = 0; i < spans.length; i += 3) {
      const [at, lo, hi] = spans.slice(i, i + 3);
      assert(lo % 3 === 0 && lo < hi && hi <= g.index.count);
      assert(g.index.array.subarray(lo, hi).every((v) => mesh.userData.owners[v] === at));
    }
    meshes.push({ g, spans, tall, index: g.index.array.slice(), rgb: g.attributes.color.array.slice() });
  }
  return meshes;
}
function restored(meshes, onDuty = false) {
  for (const { g, index, rgb, tall } of meshes) {
    assert.equal(g.drawRange.start, 0);
    assert.equal(g.drawRange.count, onDuty ? tall ?? Infinity : Infinity);
    assert.deepEqual(g.index.array, index);
    assert.deepEqual(g.attributes.color.array, rgb);
  }
}

test("a collapsed cell loses precisely its upper spans and cached shadow while paving and neighbours survive", () => {
  const { g, r, d, step, part, fall, done } = setup();
  assert(S.start(g, r));
  const before = structuredClone(g.s);
  const models = snapshot(d);
  const at = B.index(9, 5), house = r.by.get(at);
  const mill = r.sites.find((s) => s.k === 4);
  assert(house?.k === 1 && mill);
  step();
  assert(part("九齿落闸").count > 0);
  const block = d.docks.userData.blocks.get(5);
  house.hp = 4;
  K.event(r, house, "dent", 19, "strike");
  step(0.1);
  assert(models.some(({ g, rgb }) => rgb.some((c, i) => c !== g.attributes.color.array[i])));
  assert(part("崩口火星").count === 0);
  r.time += 0.13;
  step(0.13);
  assert(part("崩口火星").count > 0);
  K.repair(r, house, 1000);
  step();
  restored(models, true);
  d.cache.key = "must invalidate";
  fall(house);
  fall(mill);
  const adjacent = structuredClone([r.sites, r.events, r.guards, r.revision]);
  step();
  assert.deepEqual([r.sites, r.events, r.guards, r.revision], adjacent);
  assert.equal(d.cache.key, "");
  assert.equal(d.docks.userData.blocks.get(5), block);
  assert(!d.docks.userData.mills.get(mill.at).visible);
  let removed = 0;
  for (const { g, spans, index, tall } of models) {
    let loss = 0;
    for (let i = 0; i < spans.length; i += 3) {
      if (spans[i] === at || spans[i] === mill.at) loss += spans[i + 2] - spans[i + 1];
    }
    const count = Math.min(g.drawRange.count, g.index.count);
    assert.equal(count, (tall ?? index.length) - loss);
    removed += loss;
  }
  assert(removed > 1000);
  assert(part("坍塌 · " + at));
  assert.equal(part("崩落石块").count, (1 + mill.list.length) * 23);
  const dirty = d.serial;
  for (let i = 1; i <= 35; i++) {
    r.time += 0.1;
    step(0.1);
    assert.equal(d.serial, dirty);
  }
  assert(!part("坍塌 · " + at));
  assert(!part("灰泥尘烟").visible);
  const meshes = inspect(d.life);
  assert(meshes.length <= 4);
  const freed = new Set();
  for (const o of meshes) o.geometry.addEventListener("dispose", () => freed.add(o));
  H.drop(d);
  assert.equal(freed.size, meshes.length);
  assert(d.docks.userData.mills.get(mill.at).visible);
  restored(models);
  assert.deepEqual(g.s, before);
  done();
});
test("a fallen flank opens a real fourth crossing, extinguishes disconnected towers and admits friendly patrols", () => {
  const { r, d, step, part, fall, done } = setup(true);
  const source = r.by.get(B.index(8, 7));
  const west = r.by.get(B.index(7, 7)), east = r.by.get(B.index(9, 7));
  const copy = snapshot(d);
  d.pose = { h: 31 };
  d.view.mood = d.view.t = 1;
  const flames = () => {
    A.watchfire.step(d.view, d);
    return part("南堤烽火")?.children[0].count || 0;
  };
  step();
  const grate = part("九齿落闸");
  assert.equal(grate.count, 2);
  assert.equal(flames(), 3);
  const fire = d.sally.flameRevision;
  const user = r.guards[1], original = { ...user };
  Object.assign(user, { x: source.x, z: source.z + 1.329, y: 0.1 });
  step();
  assert.equal(grate.count, 1);
  Object.assign(user, original);
  step();
  assert.equal(grate.count, 2);
  const ray = new T.Raycaster(new T.Vector3(source.x - 2.63, P.worldY + 1.353, source.z), new T.Vector3(1, 0, 0), 0, 2.81);
  d.docks.updateMatrixWorld(true);
  assert(ray.intersectObject(d.docks).length);
  assert(K.turn(r, source));
  step();
  assert.equal(grate.count, 0);
  fall(west);
  step(0.05);
  assert.equal(flames(), 1);
  assert(d.sally.flameRevision > fire);
  const newWest = part("重开闸洞 · " + source.at);
  assert(newWest);
  d.life.updateMatrixWorld(true);
  const surviving = inspect(d.docks).concat(inspect(newWest));
  assert.equal(ray.intersectObjects(surviving, false).length, 0);
  assert(K.turn(r, source));
  step();
  assert.equal(grate.count, 3);
  fall(east);
  step(0.1);
  assert.equal(grate.count, 4);
  assert.equal(flames(), 0);
  assert(!newWest.parent);
  fall(source);
  step(0.1);
  assert.equal(grate.count, 0);
  assert(!part("重开闸洞 · " + source.at));
  H.drop(d);
  restored(copy);
  done();
});
test("the piece clock freezes in a tactical pause and cache refreshes never leave a second building", () => {
  const { g, r, d, step, part, fall, done } = setup(true);
  assert(S.start(g, r));
  step();
  const house = r.by.get(B.index(9, 5));
  fall(house);
  r.time += 0.34;
  house.down += 0.34;
  step(0.34);
  const shell = part("坍塌 · " + house.at);
  assert(shell);
  const shader = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  shell.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vec3 localPart/);
  assert.equal(shader.uniforms.age.value, 0.34);
  const clouds = part("灰泥尘烟");
  assert(clouds.count > 0);
  const data = clouds.instanceMatrix.array.slice();
  const count = d.serial;
  for (let j = 0; j < 240; j++) step();
  assert.deepEqual(data, clouds.instanceMatrix.array);
  assert.equal(d.serial, count);
  assert.equal(shader.uniforms.age.value, 0.34);
  assert.equal(d.life.children.length, 1);
  const first = d.life.children[0];
  P.assemble(r.tiles, 3, d.docks);
  step();
  assert(!first.parent);
  assert.equal(d.life.children.length, 1);
  assert.equal(part("崩落石块").count, 23);
  d.view.feedback = 0;
  r.time += 2;
  step(2);
  assert(!part("坍塌 · " + house.at));
  assert(!part("灰泥尘烟").visible);
  done();
});
test("heavy destruction stays batched and returns a playable town on repeated exits", () => {
  const { g, r, d, step, fall, done } = setup(true);
  assert(S.start(g, r));
  const copy = snapshot(d), s = structuredClone(g.s);
  step();
  for (const site of r.sites) if (site.k > 0) fall(site);
  r.time += 0.22;
  step(0.22);
  const meshes = inspect(d.life);
  const pieces = meshes.filter((m) => m.name.startsWith("坍塌"));
  assert(pieces.length > 0 && pieces.length <= 2);
  assert(meshes.length <= 9);
  for (const m of meshes) {
    assert(m.geometry.attributes.position.array.every(Number.isFinite));
    if (m.isInstancedMesh) {
      assert(m.instanceMatrix.array.every(Number.isFinite));
      assert(m.count <= m.instanceMatrix.count);
    }
  }
  r.time += 4;
  step(4);
  assert.equal(inspect(d.life).length, 3);
  H.drop(d);
  H.drop(d);
  restored(copy);
  const second = S.create(g);
  H.step(d, second, 0);
  assert.equal(inspect(d.life).length, 1);
  restored(copy, true);
  assert.deepEqual(g.s, s);
  done();
});
test("five adjoining gates release their own arches without moving any other portcullis", () => {
  const gates = [5, 6, 8, 9].map((row) => B.index(8, row));
  const { r, d, step, part, fall, done } = setup(true, gates);
  const copy = snapshot(d);
  step();
  const frame = part("九齿落闸");
  const a = r.by.get(gates[0]), b = r.by.get(gates[3]);
  assert.equal(frame.count, 18);
  const m = new T.Matrix4();
  function sides(gate) {
    let n = 0;
    for (let i = 0; i < frame.count; i++) {
      frame.getMatrixAt(i, m);
      if (Math.hypot(m.elements[12] - gate.x, m.elements[14] - gate.z) < 1.41) n++;
    }
    return n;
  }
  assert(K.turn(r, a));
  step();
  assert.equal(sides(a), 0);
  assert.equal(sides(b), 4);
  assert.equal(frame.count, 14);
  fall(b);
  step();
  assert.equal(sides(b), 0);
  assert.equal(frame.count, 10);
  H.drop(d);
  restored(copy);
  done();
});
test("a complete three-wave simulation can render, pause and leave without mutating a single city tile", () => {
  const { g, r, d, step, done } = setup(true);
  const before = structuredClone(g.s.civic.south);
  const meshes = snapshot(d);
  let samples = 0;
  step();
  for (let wave = 1; wave <= 3 && r.phase === "plan"; wave++) {
    assert(S.start(g, r));
    for (let i = 0; i < 1000 && r.phase === "live"; i++) {
      const dt = S.tick(g, r, 0.2);
      step(dt);
      assert(dt >= 0);
      if (i % 9 === 0) {
        const unchanged = structuredClone([r.sites, r.events, r.guards, r.foes, r.shots]);
        step(0);
        assert.deepEqual([r.sites, r.events, r.guards, r.foes, r.shots], unchanged);
      }
      samples++;
    }
  }
  assert(samples > 8 && ["won", "lost"].includes(r.phase));
  assert.equal(r.sites.filter((q) => !q.hp && q.k > 0).length, r.broken);
  assert.deepEqual(g.s.civic.south, before);
  H.drop(d);
  restored(meshes);
  done();
});
test("a lethal shot ending a wave does not freeze a roof across the next planning turn", () => {
  const { g, r, step, part, fall, done } = setup();
  assert(S.start(g, r));
  step();
  const mill = r.sites.find((s) => s.k === 4);
  fall(mill);
  r.time = mill.down = 0.20;
  step(0.2);
  const name = "坍塌 · " + mill.at;
  const fragment = part(name);
  assert(fragment && fragment.geometry.attributes.uv.count > 50);
  assert([...fragment.geometry.attributes.uv.array].some((n) => n > 0.3));
  r.paused = true;
  step(0);
  assert(part(name));
  r.phase = "plan";
  step(0);
  assert(!part(name) && !part("灰泥尘烟").visible);
  assert(part("崩落石块").count > 0);
  done();
});

test("every deployment plot stays visible through four seasons, then regrows after battle", () => {
  const { r, d, step, done } = setup(true);
  for (let season = 0; season < 4; season++) {
    const { docks } = d;
    P.assemble(r.tiles, season, docks);
    d.net = docks.userData.network;
    const before = snapshot(d), terrain = new Set();
    const heights = () => {
      const tops = new Map();
      for (const { group } of docks.userData.blocks.values()) for (const m of group.children) {
        const g = m.geometry, { position, route } = g.attributes;
        if (route) {
          terrain.add(m.material);
          assert.equal(m.material.defines.QUAY_SEASON, season);
        }
        const limit = Math.min(g.index.count, g.drawRange.count);
        for (let k = 0; k < limit; k++) {
          const j = g.index.getX(k), id = m.userData.owners[j];
          if (!d.net.cells[id]) tops.set(id, Math.max(tops.get(id) || 0, position.getY(j)));
        }
      }
      return tops;
    };
    const original = heights();
    assert.equal(original.size, B.ground.filter((id) => !d.net.cells[id]).length);
    assert(terrain.size > 4);
    const evergreens = B.index(10, 1);
    assert(original.get(evergreens) > 1);
    const version = d.serial || 0;
    step();
    const trimmed = heights();
    assert.equal(trimmed.size, original.size);
    assert([...trimmed.values()].some((h) => h > 0.11), "some gravel or short grass remains");
    for (const [i, h] of trimmed) assert(h < 0.38, B.address(i) + " grass at " + h);
    assert.equal(d.serial, version + 1);
    step();
    assert.equal(d.serial, version + 1);
    restored(before, true);
    H.drop(d);
    restored(before);
    assert.deepEqual(heights(), original);
  }
  done();
});

test("only seaward foundation faces reach up to the snow, never an internal edge", () => {
  const docks = P.assemble(B.initial().tiles, 3), half = B.cell * 0.5;
  const shore = new Map(), expected = new Map();
  // Count two triangles per outward bank. A buried land/land face
  // grazing the camera appears through the winter turf under MSAA.
  for (const i of B.ground) {
    const { x, z } = B.point(i);
    for (let side = 0; side < 4; side++) {
      if (B.land(B.around[i][side])) continue;
      const a = x + [0, half, 0, -half][side], c = z + [-half, 0, half, 0][side];
      expected.set(Math.round(a * 100) + "/" + Math.round(c * 100), 2);
    }
  }
  for (const m of inspect(docks.children[0])) {
    const { index, attributes: { position: p } } = m.geometry;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      const y = [p.getY(a), p.getY(b), p.getY(c)];
      if (Math.abs(Math.min(...y) + 0.821) > 0.00001 || Math.abs(Math.max(...y) + 0.031) > 0.00001) continue;
      const middle = (v) => Math.round((Math.min(...v) + Math.max(...v)) * 50);
      const key = middle([p.getX(a), p.getX(b), p.getX(c)]) + "/" + middle([p.getZ(a), p.getZ(b), p.getZ(c)]);
      assert(expected.has(key), "interior wall at " + key);
      shore.set(key, (shore.get(key) || 0) + 1);
    }
  }
  assert.deepEqual(shore, expected);
  A.release(docks);
});
