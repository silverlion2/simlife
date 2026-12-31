"use strict";
// Exercise the actual street and parcel buffers. The canvas stub supplies
// the texture interface, the same Three geometry is used without WebGL.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const F = require("../../js/frost/model"), B = require("../../js/frost/borough");
const ctx = vm.createContext({
  AbortController, Frost: F, FrostBorough: B,
  FrostCivic: require("../../js/frost/civic"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  FrostCompany: require("../../js/frost/company"),
  FrostConvoy: require("../../js/frost/convoy"),
  FrostGatewatch: require("../../js/frost/gatewatch"),
  document: { createElement: () => ({
    getContext: () => new Proxy({
      createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    }, { get: (o, k) => o[k] ?? (() => {}) }),
  }) },
});
const modules = ["daylight", "art", "contours", "smith", "townsfolk", "visage", "parapet", "patina", "town",
  "quarterwork", "workshop", "traffic", "seasonal", "land", "curtain-art", "storehouse", "grounds", "manor", "parcels"];
for (const file of ["vendor/three-180.min", ...modules.map((m) => "js/frost/" + m)]) {
  const filename = path.resolve(__dirname, "../..", file + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const A = vm.runInContext("Art", ctx), T = A.T;
A.configure(false);

function intersections(root, building) {
  const { site, type } = building, { x, z } = F.plots[site];
  const { angle, w, d } = F.townPaths.house(building);
  const inverse = new T.Matrix4().makeRotationY(-angle).multiply(new T.Matrix4().makeTranslation(-x, 0, -z));
  const box = (u, y, v, a, h, b) =>
    new T.Box3().setFromCenterAndSize(new T.Vector3(u, y, v), new T.Vector3(a, h, b));
  const volumes = [
    box(0, 1.47, 0, w * 2, 2.3, d * 2),
    box(0, 0.545, d + 0.442, 2.07, 1.07, 0.807), // door and step
    box(0, 1.461, d + 0.371, 2 * w - 0.35, 1.734, 0.51), // lit window bay
    box(0, 1.47, -d - 0.146, 2 * w - 0.029, 1.608, 0.253),
  ];
  if (type === 1) volumes.push(
    box(-1.676, 0.714, d + 0.901, 1.16, 1.32, 1.117),
    box(1.629, 0.956, d + 0.928, 1.892, 1.97, 1.603),
  );
  const tri = new T.Triangle();
  let hits = 0;
  root.traverse((m) => {
    if (!m.isMesh || (m.material.map !== A.maps[2] && m.material !== A.orchard)) return;
    const { index, attributes, drawRange } = m.geometry, p = attributes.position;
    for (let i = 0; i < Math.min(index.count, drawRange.count); i += 3) {
      if (Math.abs(p.getX(index.array[i]) - x) > 8 || Math.abs(p.getZ(index.array[i]) - z) > 8) continue;
      tri.a.fromBufferAttribute(p, index.array[i]).applyMatrix4(inverse);
      tri.b.fromBufferAttribute(p, index.array[i + 1]).applyMatrix4(inverse);
      tri.c.fromBufferAttribute(p, index.array[i + 2]).applyMatrix4(inverse);
      if (volumes.some((v) => v.intersectsTriangle(tri))) hits++;
    }
  });
  return hits;
}
test("building and moving a forge clear the step, reuse the batch and restore the original lawn", () => {
  const terrain = A.terrain(-1, true);
  const g = terrain.children.find((m) => m.material?.map === A.maps[2]).geometry;
  const { index, attributes } = g, material = A.leaf(2).material;
  const before = index.array.slice(), colours = attributes.color.array.slice();
  const v = { game: new F.World(F.initial(0)), landscape: new T.Group() };
  v.landscape.add(terrain);
  const s = v.game.s, smith = s.buildings[1];
  assert(intersections(terrain, smith) > 0, "the vacant lot includes the real threshold tufts");
  const saved = JSON.stringify(s);
  A.seasonal.install(v);
  assert.equal(JSON.stringify(s), saved);
  assert.equal(intersections(terrain, smith), 0);
  assert(g.drawRange.count > 0.91 * before.length && g.drawRange.count < before.length);
  const version = index.version;
  A.seasonal.install(v);
  assert.equal(index.version, version, "unchanged placement does not request a GPU upload");
  for (const site of [4, 2, 1]) for (let turn = 0; turn < 4; turn++) {
    const moved = { ...smith, site, turn, level: 4, ornament: 2 };
    s.buildings = [moved];
    A.seasonal.install(v);
    assert.equal(intersections(terrain, moved), 0);
  }
  s.buildings = [];
  A.seasonal.install(v);
  assert.equal(index, g.index);
  assert.deepEqual(index.array, before);
  assert.equal(g.drawRange.count, before.length);
  assert.deepEqual(attributes.color.array, colours);
  assert.equal(material, A.leaf(2).material);
  A.release(terrain);
});
test("pine forks and orchard leaves stay outside windows, the anvil and the firebox in all seasons", () => {
  const outline = A.grove([{ site: 0 }]);
  outline.traverse((m) => {
    if (m.isMesh) assert(m.geometry.attributes.position.array.every(Number.isFinite));
  });
  A.release(outline);
  for (const season of [-1, 0, 1, 2, 3]) {
    const lots = F.initial(0).buildings;
    const trees = A.grove(lots, season);
    assert(trees.children.some((o) => o.position.x === -8.83 && o.position.z === -1.83),
      "keep the alley spruce beside the clear glass");
    for (const lot of lots) assert.equal(intersections(trees, lot), 0);
    A.release(trees);
  }
  for (let turn = 0; turn < 4; turn++) {
    const lots = F.initial(0).buildings.map((b) => ({ ...b, turn, level: 4, ornament: 2 }));
    const trees = A.grove(lots, turn);
    for (const lot of lots) assert.equal(intersections(trees, lot), 0);
    A.release(trees);
  }
});
test("every vacant South Quay parcel keeps its canopy clear of neighboring roofs", () => {
  const tiles = B.initial().tiles;
  let docks;
  for (let season = 0; season < 4; season++) {
    docks = A.parcels.assemble(tiles, season, docks);
    let sprays = 0, oaks = 0;
    for (const { group } of docks.userData.blocks.values()) group.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.material.alphaTest) return;
      const { owners } = mesh.userData, { position } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const lot = owners[i];
        if (lot === B.gate) continue;
        const p = B.point(lot);
        assert(Math.abs(position.getX(i) - p.x) < B.cell / 2);
        assert(Math.abs(position.getZ(i) - p.z) < B.cell / 2);
        if (lot === B.index(14, 10) && position.getY(i) > 1.1) oaks++;
        sprays++;
      }
    });
    assert(oaks > 12 && sprays > 1000, "keep the O11 tree and the natural canopy");
  }
  A.release(docks);
});

test("standards clear the hanging lamp and canopy braces land on the posts or the stone arch", () => {
  for (const type of [0, 1, 2, 9]) for (let level = 1; level <= 4; level++) {
    const b = { type, site: 0, turn: 0, level, style: 2, skin: 1, standing: level >= 3 ? 8 : 0 };
    const { w, d } = F.townPaths.house(b);
    const h = (type === 0 ? 3.71 : type === 1 ? 2.533 : 2.654) + 0.583 * (level - 1);
    const f = new A.Form(), poles = [], struts = [], mounts = [];
    // Capture the actual socket centers before the assembler batches
    // them with the brass, iron and wood elsewhere in the building.
    for (const [method, list] of [["turn", poles], ["beam", struts], ["box", mounts]]) {
      const draw = f[method].bind(f);
      f[method] = (...args) => {
        list.push(args);
        return draw(...args);
      };
    }
    f.quarter = b;
    if (type === 9) A.workshop.make(f, b, w, d, h, A.roofs[1]);
    else A.townKit.lodge(f, b, w, d, h, 1.96, A.roofs[1]);
    const mast = poles.filter(([, , , z, rows]) => z > d && rows[0][1] === 0.0335);
    assert.equal(mast.length, type === 0 ? 1 : 2);
    for (const [, x, y, z, rows] of mast) {
      const base = y + rows[0][0];
      assert(base > 2.24);
      if (type === 9 && x < 0) assert(base > 2.834);
      if (type === 2 && b.standing) assert(Math.abs(x) > 1.86);
      assert(mounts.some(([, u, a, v]) => u === x && v === z && a === base));
    }
    const lamp = poles.filter(([, x, , z]) => x === -0.93 && z === d + 0.54);
    const apex = Math.max(...lamp.flatMap(([, , y, , rows]) => rows.map(([dy]) => y + dy)));
    assert(mounts.some(([, x, y, z, , span]) =>
      x === -0.93 && z === d + 0.54 && y - span / 2 <= apex && y + span / 2 > 2.27));
    if (type === 2 || type === 9) {
      const braces = struts.filter(([, from, to, width]) => width === 0.077 && from[2] > d && to[2] > d + 1);
      assert.equal(braces.length, 2);
      for (const [, [u, y]] of braces) {
        const r = Math.hypot(u, Math.max(0, y - 1.418));
        assert((r > 0.617 && r < 0.761) || Math.abs(u) === w * 0.95, "clear the moving door and its glass");
      }
    }
    A.release(f.bake());
  }
});
