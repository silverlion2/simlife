"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const B = require("../../js/frost/borough");
const designs = B.architect.families.house.designs;

function load(lights) {
  const drawing = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  const ctx = vm.createContext({
    AbortController,
    FrostBorough: B,
    Frost: require("../../js/frost/model"),
    FrostCivic: require("../../js/frost/civic"),
    Path2D: class {},
    document: { createElement: () => ({ getContext: () => drawing }) },
  });
  const modules = [
    "daylight", "art", "contours", "smith", "patina", ...(lights ? ["windowlight"] : []),
    "town", "land", "curtain-art", "manor", "grounds", "parcels",
  ];
  for (const f of ["vendor/three-180.min", ...modules.map((s) => "js/frost/" + s)]) {
    const filename = path.resolve(__dirname, "../..", f + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
  }
  return vm.runInContext("Art", ctx);
}
const A = load(true), prior = load(false);
const lot = (craft, h = 12, permit = 1) => ({
  k: 1, at: B.index(7, 2), h, l: 3, permit, r: 0, c: 1, priority: 1, risk: 0, craft,
});
const mesh = (g) => g.children.find((m) => m.geometry?.attributes.lodging);
function rooms(g) {
  const panes = mesh(g);
  if (!panes) return [];
  const { lodging, pane, position } = panes.geometry.attributes;
  assert.equal(lodging.count, position.count);
  assert.equal(lodging.itemSize, 4);
  assert.equal(lodging.array.BYTES_PER_ELEMENT, 1);
  const list = [];
  for (let i = 0; i < lodging.count; i++) {
    const tag = lodging.getX(i);
    if (!tag) continue;
    for (let j = 0; j < 4; j++) {
      assert.equal(lodging.getX(i + j), tag);
      assert.equal(lodging.getY(i + j), lodging.getY(i));
      assert.equal(pane.getX(i + j), +(j === 1 || j === 2));
      assert.equal(pane.getY(i + j), +(j >= 2));
    }
    assert((tag & 15) >= 1 && (tag & 15) <= 8 && (tag >> 4) < 8);
    assert(lodging.getZ(i) >= 26 && lodging.getW(i) >= 31);
    list.push({
      scene: (tag & 15) - 1, trim: tag >> 4, phase: lodging.getY(i) & 63, grade: lodging.getY(i) >> 6,
      owner: panes.userData.owners?.[i],
    });
    i += 3;
  }
  return list;
}
function match(a, b) {
  assert.equal(a.children.length, b.children.length);
  a.children.forEach((o, i) => {
    const old = b.children[i].geometry;
    assert.equal(o.geometry.index.count, old.index.count);
    for (const key of ["position", "normal", "color", "pane"]) {
      const bytes = (g) => g.attributes[key] && Buffer.from(g.attributes[key].array.buffer);
      assert.equal(Buffer.compare(bytes(o.geometry) ?? Buffer.alloc(0), bytes(old) ?? Buffer.alloc(0)), 0);
    }
  });
}

test("The five custom window frames and ordinary houses keep their silhouette, glass and occupancy", () => {
  for (const craft of [undefined, ...Array.from({ length: 5 }, (_, i) => "22212" + i + "000")]) {
    for (const h of [0, 1, 15]) {
      const t = lot(craft, h);
      const live = A.parcels.fitting(t, 1), old = prior.parcels.fitting(t, 1);
      match(live, old);
      const windows = rooms(live);
      assert.equal(!!windows.length, !!h, [craft, h].join("/"));
      if (h) assert(windows.some((r) => r.scene === 2), "ground-floor workshop");
      A.release(live);
      prior.release(old);
    }
  }
  for (const k of [0, 2, 7, 10, 21]) {
    const sample = A.parcels.fitting({ ...lot(undefined), k, l: 1 });
    assert.equal(rooms(sample).length, 0, "outdoor lamps are not rooms");
    A.release(sample);
  }
});

test("Trade frontage and prosperity distinguish occupied lots without changing a family's furniture", () => {
  // A bakery, fishery, school, tailor, pottery shop and counting house.
  for (const [k, scene] of [[5, 0], [6, 7], [9, 1], [11, 4], [12, 5], [13, 3]]) {
    const t = { ...lot(undefined, 0, 0), k, l: 1 };
    const g = A.parcels.fitting(t), old = prior.parcels.fitting(t);
    match(g, old);
    assert(rooms(g).some((room) => room.scene === scene), "workroom " + k);
    A.release(g);
    prior.release(old);
  }
  let home;
  for (const h of [1, 4, 5, 9, 10, 14, 15]) {
    const g = A.parcels.fitting(lot("234124321", h, 2));
    const panes = rooms(g);
    assert(panes.some((r) => r.scene === 3));
    assert(panes.every((r) => r.grade === B.grade(h)));
    const { lodging, normal, position } = mesh(g).geometry.attributes;
    const upstairs = new Set();
    for (let i = 0; i < lodging.count; i++) {
      if (!lodging.getX(i)) continue;
      if (normal.getZ(i) > 0.82 && position.getY(i) > 1.58) upstairs.add(lodging.getX(i) & 15);
      i += 3;
    }
    assert.equal(upstairs.size, 4, "four upstairs windows on the same front, four different scenes");
    const decor = panes.map(({ scene, trim, phase }) => [scene, trim, phase]);
    if (home) assert.deepEqual(decor, home);
    home = decor;
    A.release(g);
  }
  // Vacant standard homes can still have a lit charter by the door,
  // but never a glowing dormer above it.
  const empty = A.parcels.fitting(lot(undefined, 0));
  for (const o of empty.children) if (o.geometry?.attributes.pane) {
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) assert(p.getY(i) < 1.9);
  }
  A.release(empty);
});

test("A full block retains one glow pass and the original owners across rotations, sales and vacancy", () => {
  const tiles = B.initial().tiles;
  for (let i = 0; i < 25; i++) {
    const [, craft, c] = designs[i % 5];
    tiles.push({ ...lot(craft, 12, i % 2 + 1), at: B.index(5 + i % 5, 5 + Math.floor(i / 5)), r: i % 4, c });
  }
  const city = A.parcels.assemble(tiles, 2), before = prior.parcels.assemble(tiles, 2);
  const area = (g) => g.userData.blocks.get(5).group;
  const first = area(city);
  match(first, area(before));
  assert.equal(first.children.filter((m) => m.geometry.attributes.lodging).length, 1);
  const lights = rooms(first);
  assert.equal(new Set(lights.map((a) => a.owner)).size, 25);
  assert.equal(new Set(lights.map((a) => a.scene)).size, 8);
  for (const t of tiles.slice(1, 6)) {
    const isolated = A.parcels.fitting(t, 2, 0, true);
    const joined = lights.filter((a) => a.owner === t.at);
    assert.deepEqual(rooms(isolated).map((a) => ({ ...a, owner: t.at })), joined);
    assert(joined.some((r) => r.scene === t.permit + 1));
    A.release(isolated);
  }
  const served = tiles[1];
  let retired = 0;
  mesh(first).material.addEventListener("dispose", () => retired++);
  A.parcels.assemble(tiles, 2, city);
  assert.equal(area(city), first);
  served.h = 0;
  A.parcels.assemble(tiles, 2, city);
  assert.equal(retired, 1);
  assert(!rooms(area(city)).some((a) => a.owner === served.at));
  A.release(city);
  prior.release(before);
});

test("Shared room art keeps the original glass shader, static previews, accessibility controls and independent materials", () => {
  const original = A.townKit.glass.material;
  const decorate = original.onBeforeCompile;
  const sample = (isolated) => {
    const g = A.parcels.fitting(lot(designs[1][1]), 2, 0, isolated);
    const m = mesh(g).material;
    assert.notEqual(m, original);
    const { vertexShader, fragmentShader } = A.T.ShaderLib.basic;
    const shader = { vertexShader, fragmentShader, uniforms: {} };
    m.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /lead=pane/);
    assert.match(shader.fragmentShader, /outgoingLight=windowView/);
    assert.match(shader.fragmentShader, /float candle=/);
    return { g, m, ...shader.uniforms };
  };
  const city = sample(false), model = sample(true);
  const atlas = city.roomBook.value;
  assert(atlas.isCanvasTexture && atlas.image.width === 1024 && atlas.image.height === 1024);
  assert.equal(atlas, model.roomBook.value);
  assert.notEqual(city.m, model.m);
  assert.notEqual(city.m.customProgramCacheKey(), original.customProgramCacheKey());
  const uniforms = city.roomClock.value;
  A.windowlight.step({ t: 14, mood: 2, feedback: 2 });
  assert.equal(uniforms.x, 14);
  assert.equal(uniforms.y, 1);
  assert.equal(uniforms.z, 1);
  A.windowlight.step({ t: 23, mood: 1, feedback: 1 });
  assert(uniforms.z > 0 && uniforms.z < 1 && uniforms.y < 1);
  for (const mode of [{ feedback: 0 }, { frozen: true }]) {
    A.windowlight.step({ t: 42, mood: 0, ...mode });
    assert.equal(uniforms.x, 0);
    assert.equal(uniforms.z, 0);
  }
  assert.equal(model.roomClock.value.z, 0);
  let disposed = 0;
  atlas.addEventListener("dispose", () => disposed++);
  A.release(model.g);
  A.release(city.g);
  assert.equal(disposed, 0);
  assert.equal(original.onBeforeCompile, decorate);
});
