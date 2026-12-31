"use strict";
// CPU-only Three. Exercise the exact model data paired with the room grid.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const L = require("../../js/frost/lodge");
const B = require("../../js/frost/borough");

function load() {
  const pen = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    },
    { get: (target, k) => target[k] ?? (() => {}) }
  );
  const env = vm.createContext({
    AbortController,
    FrostBorough: B,
    FrostLodge: L,
    Path2D: class {},
    document: { createElement: () => ({ getContext: () => pen }) },
  });
  const scripts = ["daylight", "art", "contours", "patina", "town", "furnishings", "lodge-kit"];
  for (const file of ["vendor/three-180.min", ...scripts.map((s) => "js/frost/" + s)]) {
    const filename = path.resolve(__dirname, "../..", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), env, { filename });
  }
  return vm.runInContext("Art", env);
}
const A = load();
const T = A.T;
const directions = [0, 1, 2, 3];

test("each furnishing rests inside the rotated grid and dye changes retain the shared materials", () => {
  const finishes = new Set();
  let disposed = 0;
  for (let k = 1; k <= 14; k++) {
    const name = L.names[k];
    const hues = new Set();
    let shape;
    for (let dye = 0; dye < B.colors.length; dye++) {
      const g = A.furnishings.build(k, dye);
      assert.ok(g.isGroup && g.children.length > 0 && g.children.length <= 4, name);
      let freed = 0;
      const pigment = [0, 0, 0];
      for (const m of g.children) {
        assert.ok(m.isMesh && m.geometry.index.count > 0, name);
        if (!finishes.has(m.material)) {
          finishes.add(m.material);
          m.material.addEventListener("dispose", () => disposed++);
        }
        m.geometry.addEventListener("dispose", () => freed++);
        const { position, normal, color } = m.geometry.attributes;
        assert.equal(position.count, normal.count);
        assert.equal(position.count, color.count);
        assert.ok(m.geometry.index.array.every(i => i < position.count), name);
        for (const attr of Object.values(m.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite), name);
        for (let j = 0; j < color.array.length; j++) pigment[j % 3] += color.array[j];
      }
      hues.add(pigment.join(","));
      for (const r of directions) {
        g.rotation.y = r * Math.PI / 2;
        const b = new T.Box3().setFromObject(g);
        const x = L.cell * L.wide(k, r) / 2, z = L.cell * L.length(k, r) / 2;
        assert.ok(b.min.x > -x && b.max.x < x && b.min.z > -z && b.max.z < z, name);
        assert.ok(Math.abs(b.min.y) < 1e-6 && b.max.y > 0 && b.max.y < 2.35, name);
        if (!r) {
          if (shape) assert.ok(shape.equals(b), name);
          shape = b;
        }
      }
      const count = g.children.length;
      A.release(g);
      assert.equal(freed, count, name);
    }
    assert.equal(hues.size, B.colors.length, name);
  }
  assert.equal(disposed, 0);
});

test("the drawer pulls, lock, spout and vice face the indicated front after a quarter turn", () => {
  for (const [k, x, y] of [[3, -0.178, 0.233], [4, 0.04, 0.354], [6, 0, 0.336], [11, -0.54, 0.72]]) {
    const g = A.furnishings.build(k, 2);
    for (const r of directions) {
      const p = L.center({ k, r, at: L.grid(1, 3) });
      g.position.set(p.x, 0, p.z);
      g.rotation.y = r * Math.PI / 2;
      g.updateMatrixWorld(true);
      const eye = new T.Vector3(x, y, 1).applyMatrix4(g.matrixWorld);
      const ray = new T.Raycaster(eye, new T.Vector3(0, 0, -1).transformDirection(g.matrixWorld));
      const [hit] = ray.intersectObject(g, true);
      assert.ok(hit && hit.distance < 1 && hit.object.material === A.townKit.trim.material, L.names[k]);
    }
    A.release(g);
  }
});

test("curtains, skirting, hearth and rafters preserve the placeable space", () => {
  const p = L.template(0), t = { c: 1, l: 3, craft: "000002000" };
  const bounds = (group) => {
    const b = new T.Box3();
    group.updateMatrixWorld(true);
    group.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent) b.expandByObject(o, true);
    });
    A.release(group);
    return b;
  };
  const [north, west, south, east] = [0, 1, 2, 3].map(i => bounds(A.lodgeKit.wall(t, p, i, 1)));
  const w = L.cell * L.width / 2, d = L.cell * L.depth / 2;
  assert.ok(north.max.z < -d && south.min.z > d);
  assert.ok(west.max.x < -w && east.min.x > w);
  assert.ok(bounds(A.lodgeKit.rafters()).min.y > 2.35);
  const hearth = bounds(A.lodgeKit.hearth(p));
  const block = new T.Vector3(L.cell, 2.35, L.cell);
  for (let at = 0; at < L.size; at++) {
    if (L.reserved(at)) continue;
    const { x, z } = L.center({ at });
    const cell = new T.Box3().setFromCenterAndSize(new T.Vector3(x, 1.175, z), block);
    assert.equal(hearth.intersectsBox(cell), false, "hearth overlaps cell " + at);
  }
});

test("the walking camera can pass between occupied rows and slide around a double-width corner", () => {
  const cell = (x, z) => L.center({ at: L.grid(x, z) });
  for (let k = 1; k < L.names.length; k++) for (const r of directions) {
    const aisle = 1 + L.length(k, r);
    const p = { ...L.blank(), items: [
      { k, r, c: 0, at: L.grid(1, 1) },
      { k: 16, r, c: 1, at: L.grid(1, aisle + 1) },
    ] };
    assert.equal(L.check(p), "", L.names[k]);
    const eye = cell(0, aisle);
    for (const point of [cell(3, aisle), cell(3, 1)]) {
      L.walk(p, eye, point.x - eye.x, point.z - eye.z);
      assert.ok(Math.hypot(eye.x - point.x, eye.z - point.z) < 1e-6, L.names[k]);
    }
    const start = cell(1, aisle), moving = { ...start };
    L.walk(p, moving, 0, -L.cell);
    assert.ok(moving.z >= start.z - L.cell * 0.35 && moving.z < start.z, L.names[k]);
    L.walk(p, moving, L.cell * (0.5 + L.wide(k, r)), -L.cell);
    assert.ok(L.walkable(p, moving.x, moving.z) && moving.z < start.z - L.cell * 0.5, L.names[k]);
  }
});
