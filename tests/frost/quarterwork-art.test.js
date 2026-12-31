"use strict";
// Use the real town mesh assembler and street grid. No WebGL context.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model");
const root = path.resolve(__dirname, "../..");
const context = vm.createContext({
  AbortController,
  console,
  Frost: F,
  FrostCivic: require("../../js/frost/civic"),
  FrostCompany: require("../../js/frost/company"),
  FrostConvoy: require("../../js/frost/convoy"),
  FrostFootways: require("../../js/frost/footways"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          {
            createLinearGradient: () => ({ addColorStop() {} }),
            createRadialGradient: () => ({ addColorStop() {} }),
            createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
          },
          { get: (o, key) => o[key] ?? (() => {}) }
        ),
    }),
  },
});
const modules = [
  "daylight",
  "art",
  "contours",
  "patina",
  "town",
  "quarterwork",
  "workshop",
  "upworks",
  "guildroof",
  "automata",
  "joinery",
  "drafting",
  "traffic",
  "promenade",
  "land",
  "harborlife",
];
for (const file of ["vendor/three-180.min", ...modules.map((name) => "js/frost/" + name)])
  vm.runInContext(fs.readFileSync(path.join(root, file + ".js"), "utf8"), context, { filename: file });
const [Art, Street] = vm.runInContext("[Art,FrostPromenade]", context);
const Q = Art.quarterwork,
  T = Art.T;
function cost(group) {
  let calls = 0,
    triangles = 0;
  group.traverse((o) => {
    if (!(o.isMesh || o.isSprite)) return;
    calls++;
    if (!o.isMesh) return;
    const g = o.geometry;
    triangles += (g.index?.count ?? g.attributes.position.count) / 3;
    for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite));
  });
  return { calls, triangles };
}
function sample(withCarvings, buildings, terrain = false) {
  const original = JSON.stringify(buildings);
  const v = { game: { s: { buildings } }, gate: { userData: {} }, landscape: new T.Group() };
  Art.quarterwork = withCarvings ? Q : undefined;
  try {
    for (const b of buildings) v.landscape.add(Art.house(b));
    if (terrain) v.landscape.add(Art.terrain(-1, true));
    return {
      map: Buffer.from(Street.survey(v)),
      costs: v.landscape.children.map(cost),
    };
  } finally {
    Art.quarterwork = Q;
    Art.release(v.landscape);
    assert.equal(JSON.stringify(buildings), original);
  }
}

function compare(buildings, withGate = false) {
  const plain = sample(false, buildings, withGate);
  const plus = sample(true, buildings, withGate);
  assert(plain.map.equals(plus.map), "walkable cells changed");
  for (const [i, after] of plus.costs.entries()) {
    const before = plain.costs[i];
    assert.equal(after.calls, before.calls, "a carving added a separate draw");
    const extra = after.triangles - before.triangles;
    assert(extra < (i === buildings.length ? 3400 : 2450), "triangle budget exceeded");
    if (withGate) assert(extra > 200, "starter frontage or port absent");
  }
}
test("the north gate and three starting trades keep the street grid and mesh budget", () => {
  Art.configure(true);
  compare(F.initial(0).buildings, true);
});
test("all fifteen trades, owner-selected finishes and upgraded frontages keep walking clearance", () => {
  Art.configure(false);
  const buildings = Array.from({ length: 15 }, (_, type) => ({
    type,
    site: type,
    skin: type % 4,
    level: 1 + (type % 3),
    style: type % 3,
    turn: type % 4,
    ornament: type === 10 ? 1 : type % 4,
  }));
  compare(buildings);
  compare(
    buildings.map((b, i) => ({
      ...b,
      level: 4,
      turn: 3 - (i % 4),
      joinery: Array.from({ length: 5 }, (_, k) => 1 + ((k + i) % 3)),
    }))
  );
});
function gate() {
  const f = new Art.Form();
  f.quayPennants = true;
  for (const k of [-1, 1]) Art.tower(f, k * 3.84, -11.2, 4.75, Art.roofs[1], 1, false, true);
  Q.arch(f);
  return Art.patina.bake(f);
}
function animated(group) {
  const flags = group.children.find((o) => o.geometry?.attributes.sails);
  const light = group.children.find(
    (o) => o.geometry?.attributes.pane || o.material === Art.townKit.glass.material
  );
  return {
    cloth: flags.geometry.attributes.position,
    color: light.geometry.attributes.color,
    flame: light.geometry.attributes.position,
  };
}
function changed(base, attr) {
  const ranges = attr.updateRanges;
  let count = 0;
  for (let i = 0; i < attr.array.length; i++) {
    const v = attr.array[i];
    if (v === base[i]) continue;
    assert(Number.isFinite(v) && Math.abs(base[i] - v) < 0.164);
    assert(
      ranges.some((r) => i >= r.start && i < r.start + r.count),
      "an update escaped its upload range"
    );
    count++;
  }
  assert(count > 8);
}
test("the harbour update touches only the flagged vertices, with bounded uploads and no drift", () => {
  const starter = F.initial(0).buildings;
  const v = {
    game: { s: { buildings: starter, civic: { open: false } } },
    cityTerrain: gate(),
    houses: new T.Group(),
    landscape: new T.Group(),
    feedback: 1,
    quality: "fine",
    frozen: false,
  };
  v.gate = v.cityTerrain;
  v.landscape.add(v.cityTerrain, v.houses);
  const hall = Art.house(starter[0]);
  const smith = Art.house(starter[1]);
  const home = Art.house(starter[2]);
  v.houses.add(hall, smith, home);
  const port = animated(v.cityTerrain),
    forge = animated(smith);
  const attrs = [
    port.cloth,
    port.color,
    animated(hall).cloth,
    animated(hall).color,
    forge.flame,
    forge.color,
    animated(home).color,
  ];
  const snapshot = () => attrs.map((a) => a.array.slice());
  const versions = () => attrs.map((a) => a.version);
  const tick = (t) => Art.harborlife.update(v, t);
  const before = snapshot();
  try {
    const clearance = Buffer.from(Street.survey(v));
    tick(1);
    for (const [i, attr] of attrs.entries()) changed(before[i], attr);
    const uploaded = attrs.reduce((sum, a) => sum + a.updateRanges.reduce((n, r) => n + r.count * 4, 0), 0);
    assert(uploaded < 27000);
    for (const range of port.cloth.updateRanges) {
      const x0 = before[0][range.start];
      let pinned = 0;
      for (let j = range.start; j < range.start + range.count; j += 3) {
        if (before[0][j] !== x0) continue;
        assert.equal(before[0][j + 1], port.cloth.array[j + 1]);
        assert.equal(before[0][j + 2], port.cloth.array[j + 2]);
        pinned++;
      }
      assert(pinned >= 4);
    }
    const first = snapshot();
    const stamp = versions();
    tick(1.002);
    assert.deepEqual(versions(), stamp);
    tick(1.652);
    assert(versions().every((n, i) => n === stamp[i] + 1));
    assert(clearance.equals(Buffer.from(Street.survey(v))));
    tick(1);
    assert.deepEqual(snapshot(), first);
    const restored = versions();
    for (const state of [
      { feedback: 0 },
      { frozen: true },
      { south: true },
      { landscape: { visible: false } },
      { stroll: { steady: true } },
      { software: true },
    ]) {
      Art.harborlife.update({ ...v, ...state }, 3);
      assert.deepEqual(versions(), restored);
    }
    v.houses.visible = v.cityTerrain.visible = false;
    tick(4);
    assert.deepEqual(versions(), restored);
    v.houses.visible = v.cityTerrain.visible = true;
    Art.harborlife.update({ ...v, software: true, stroll: {} }, 5);
    assert(versions().every((n, i) => n === restored[i] + 1));
  } finally {
    let expected = 0,
      released = 0;
    v.landscape.traverse((o) => {
      if (!o.isMesh) return;
      expected++;
      o.geometry.addEventListener("dispose", () => released++);
    });
    Art.release(v.landscape);
    assert.equal(released, expected);
  }
});
test("a shuttered watch keeps its original mesh, without the living town animation", () => {
  for (const b of F.initial(0).buildings) {
    const watch = () => Art.house(b, { shuttered: true });
    const group = watch(),
      batch = animated(group);
    Art.quarterwork = undefined;
    const previous = watch();
    Art.quarterwork = Q;
    try {
      assert.deepEqual(cost(group), cost(previous));
      const versions = () => [batch.cloth.version, batch.color.version, batch.flame.version];
      const before = versions();
      Q.update({ houses: { visible: true, children: [group] }, feedback: 1 }, 9);
      assert.deepEqual(versions(), before);
    } finally {
      Art.release(group);
      Art.release(previous);
    }
  }
});
