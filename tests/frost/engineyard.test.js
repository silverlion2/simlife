"use strict";
// The rendered block owns one moving rig even when a district changes
// season, colour or orientation. A planning ghost must remain independent.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const B = require("../../js/frost/borough"),
  Foot = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: require("../../js/frost/model"),
  FrostCivic: require("../../js/frost/civic"),
  FrostFootways: Foot,
  FrostBorough: B,
  FrostNeighbors: require("../../js/frost/neighbors"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        translate() {},
        beginPath() {},
        lineTo() {},
        stroke() {},
        arc() {},
        fill() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const script of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "patina",
    "town",
    "traffic",
    "land",
    "curtain-art",
    "counterweight",
    "sling",
    "trebuchet",
    "engineyard",
    "parcels",
    "effects",
    "procession",
    "survey",
    "quaywalk",
    "promenade",
  ].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  { T, parcels: P, engineyard: Y } = A;
const Walk = vm.runInContext("FrostPromenade", ctx),
  Street = vm.runInContext("FrostQuayWalk", ctx);
const at = B.index(5, 4);
const lot = (r = 0, l = 1, c = 1) => ({ at, k: 19, r, l, c, h: 0, priority: 1, risk: 0 });
function tracks() {
  const tiles = B.initial().tiles;
  for (const step of [...B.avenue(8, 0, 8, 6), ...B.avenue(4, 6, 11, 6)]) {
    assert.equal(B.change(tiles, step, 3), "");
  }
  return tiles;
}
const near = (a, b) => assert(Math.abs(a - b) < 1e-5, a + " vs " + b);
function visitor(docks) {
  const net = docks.userData.network;
  const w = { quay: { docks, net, work: B.crew(net, 7), life: new T.Group() }, camera: new T.PerspectiveCamera() };
  const v = { landscape: docks, gate: new T.Group(), game: { s: { buildings: [] } }, stroll: w };
  w.grid = Walk.survey(v);
  assert(Walk.quay(v, at));
  assert(Foot.clear(w.grid, w.x, w.z));
  assert.equal(w.frontage, at);
  let seen = false;
  Street.find(w, (point, spot, radius, bias, margin) => {
    if (spot.quay !== at || bias !== -8 || !Foot.visible(w.grid, w, point, margin)) return;
    const dx = w.x - point.x,
      dz = w.z - point.z,
      dist = Math.hypot(dx, dz);
    if (
      dist > radius ||
      (dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) / dist < Math.cos((0.69 * w.fov) / 61 + 0.109)
    )
      return;
    seen = true;
  });
  assert(seen, "the displayed workshop is reachable with E");
  return w;
}

test("three distinct decks clear the full rotation, forge bed and two working positions", () => {
  const counts = [],
    colours = new Set();
  for (let level = 1; level <= 3; level++)
    for (let c = 0; c < B.colors.length; c++) {
      const shell = P.fitting(lot(0, level, c));
      const rig = shell.children.at(-1);
      near(rig.position.y, Y.deck);
      assert(rig.userData.artillery);
      let vertices = 0,
        tiers = 0,
        shade = 0;
      for (const mesh of shell.children) {
        if (!mesh.isMesh) continue;
        const { position: pos, color } = mesh.geometry.attributes;
        vertices += pos.count;
        for (const x of color.array) shade = (Math.imul(31, shade) + Math.round(x * 1000)) | 0;
        if (c) continue;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i);
          assert(Math.max(Math.abs(x), Math.abs(z)) <= 3.721, "outside footprint " + [x, y, z]);
          if (y > 3.38) {
            tiers++;
            assert(Math.hypot(x, z) > 3.17, "launcher overlap " + [x, y, z]);
          }
          if (y > 0.14 && y < 2.43 && z > 1.59 && z < 3.491) {
            assert(Math.abs(x) > 2.92, "occupied work bay " + [x, y, z]);
          }
        }
      }
      // Verify the actual surfaces reached by the forge workers and rig,
      // not just a free bounding box in the bay.
      if (!c) {
        shell.remove(rig);
        shell.updateMatrixWorld();
        const hit = (x, y, z) => {
          const ray = new T.Raycaster(new T.Vector3(x, y, z), new T.Vector3(0, -1, 0));
          return ray.intersectObject(shell, true)[0]?.point.y;
        };
        near(hit(0, 4, 0), Y.deck);
        for (const dx of [-0.41, 0, 0.41]) near(hit(-1.64 + dx, 1.34, 1.28), 1.015);
        for (const x of [-2.43, -0.369, 1.177, 2.388]) near(hit(x, 2.26, 2.738), 0.068);
        assert(tiers > 0);
        shell.add(rig);
        counts.push(vertices);
      }
      colours.add(shade);
      A.release(shell);
    }
  assert.equal(colours.size, B.colors.length * 3);
  assert(counts[0] < counts[1] && counts[1] < counts[2], counts);
});
test("eye, lot and engine share all four bearings; a blocked street falls back to the access road", () => {
  const t = lot(0, 3);
  const tiles = tracks().concat(t);
  const docks = P.assemble(tiles);
  const engine = docks.userData.trebuchets.get(at);
  const center = P.center(t);
  assert(engine && engine.parent === docks);
  for (let turn = 0; turn < 4; turn++) {
    t.r = turn;
    P.assemble(tiles, 0, docks);
    assert.equal(engine, docks.userData.trebuchets.get(at));
    const a = (turn * Math.PI) / 2;
    near(engine.position.x, center.x);
    near(engine.position.z, center.z);
    near(engine.position.y, P.worldY + Y.deck);
    near(engine.rotation.y, a);
    near(engine.userData.yaw, a);
    const w = visitor(docks);
    near(w.x - center.x, 0.79 * Math.cos(a) + 6.45 * Math.sin(a));
    near(w.z - center.z, 6.45 * Math.cos(a) - 0.79 * Math.sin(a));
    const cursor = new T.Raycaster(new T.Vector3(center.x, 12, center.z), new T.Vector3(0, -1, 0));
    const hit = cursor.intersectObject(docks, true)[0];
    assert.equal(hit.object.userData.lot, at);
  }
  t.r = 2;
  const walls = [5, 6].map((x) => ({ ...t, k: 1, r: 0, l: 1, at: B.index(x, 3) }));
  P.assemble(tiles.concat(walls), 0, docks);
  const back = visitor(docks);
  assert(back.z > center.z, "the north apron is blocked, arrive on the southern street");
  A.release(docks);
});
test("moving, rebuilding, shading or removing a yard never leaves duplicate engines or tinted stock", () => {
  const t = lot(),
    tiles = tracks().concat(t);
  const docks = P.assemble(tiles);
  const cache = docks.userData.trebuchets;
  const first = cache.get(at);
  const material = new Map();
  first.traverse((o) => {
    if (o.isMesh) material.set(o.material, o.material.color.getHex());
  });
  const other = P.fitting(t, 2, 0, true);
  other.traverse((o) => {
    if (!o.isMesh) return;
    assert(!material.has(o.material));
    o.material.color.set(0xff0000);
    o.material.opacity = 0.29;
  });
  A.release(other);
  for (const [materialRef, color] of material) {
    assert.equal(materialRef.color.getHex(), color);
    assert.equal(materialRef.opacity, 1);
  }
  P.assemble(tiles, 1, docks, { veil: new Set([at]) });
  assert(!first.visible);
  t.c = 4;
  P.assemble(tiles, 2, docks);
  assert.equal(first, cache.get(at));
  assert(first.visible);
  let freed = 0;
  first.traverse((o) => o.geometry?.addEventListener("dispose", () => freed++));
  t.l = 2;
  P.assemble(tiles, 2, docks);
  assert(freed > 0 && !first.parent);
  const next = cache.get(at);
  assert.notEqual(next, first);
  t.at = B.index(9, 4);
  P.assemble(tiles, 2, docks);
  assert.equal(cache.size, 1);
  assert(!cache.has(at) && !next.parent);
  assert.equal(cache.get(t.at).position.x, P.center(t).x);
  P.assemble(tracks(), 2, docks);
  assert.equal(cache.size, 0);
  assert(!docks.children.some((o) => o.userData.artillery));
  A.release(docks);
});
test("a quiet shop collapses alongside its assigned neighbour and leaves its old bearing on return", () => {
  const east = B.index(9, 4);
  const first = lot(3, 3),
    second = { ...lot(1, 1), at: east };
  const docks = P.assemble(tracks().concat(first, second)),
    cache = docks.userData.trebuchets;
  const d = { docks, life: new T.Group() };
  const r = {
    by: new Map([
      [at, { hp: 10 }],
      [east, { hp: 0 }],
    ]),
    guns: [{ at, yaw: 1.826 }],
  };
  const table = cache.get(at).userData.artillery.table;
  const start = table.rotation.y;
  A.trebuchet.step(d, r, 0);
  near(table.rotation.y + cache.get(at).rotation.y, 1.826);
  assert(cache.get(at).visible && !cache.get(east).visible);
  r.by.get(at).hp = 0;
  A.trebuchet.step(d, r, 1 / 30);
  assert(!cache.get(at).visible && !cache.get(east).visible);
  A.trebuchet.drop(d);
  assert(cache.get(at).visible && cache.get(east).visible);
  near(table.rotation.y, start);
  A.release(docks);
  A.release(d.life);
});

test("street notice distinguishes a paid order, idle shift, suspension and a fire", () => {
  const t = lot(0, 3);
  const net = B.network(tracks().concat(t)),
    work = B.crew(net, 7);
  const label = () => Street.describe({ quay: { work } }, { quay: at })[1];
  assert.match(label(), /暂无工单/);
  const c = {
    engine: {
      queue: [
        { kind: 0, progress: 0 },
        { kind: 2, progress: 0 },
      ],
      bins: [0, 0, 0],
      made: [0, 0, 0],
    },
  };
  B.engine.shift(c, work);
  const snap = structuredClone(c.engine);
  assert.match(label(), /今夜 石弹 \+3 · 绳网弹 1\/3 工.*当班 4 人/);
  assert.deepEqual(c.engine, snap);
  const sheet = work.by.get(at);
  sheet.open = false;
  sheet.need.push("已停工");
  assert.equal(label(), "已停工");
  t.risk = 100;
  assert.equal(label(), "火情停用");
});

test("draft comes out of the highest cowl in every orientation and stops when idle", () => {
  const life = A.procession.newLife(),
    tiles = tracks(),
    t = lot();
  const net = B.network(tiles.concat(t));
  const work = B.crew(net, 7),
    row = work.by.get(at);
  const mark = P.center(t),
    update = (veil = null) => life.userData.update(net, work, at, veil);
  const camera = new T.PerspectiveCamera();
  for (let level = 1; level <= 3; level++) {
    t.l = level;
    const shell = P.fitting(t);
    shell.updateMatrixWorld();
    const [x, y, z] = Y.vent(level);
    const rim = level === 1 ? 0.34 : 0.215;
    const top = new T.Raycaster(new T.Vector3(x + rim, 9, z), new T.Vector3(0, -1, 0)).intersectObject(
      shell,
      true,
    )[0].point.y;
    assert(top >= y && top - y < 0.06, [level, y, top]);
    A.release(shell);
    for (let turn = 0; turn < 4; turn++) {
      t.r = turn;
      const a = (turn * Math.PI) / 2;
      row.workshop = null;
      update();
      assert.equal(life.children.length, 0);
      row.workshop = { kind: 1 };
      update(new Set([at]));
      assert.equal(life.children.length, 0);
      update();
      assert.equal(life.children.length, 1);
      const plume = life.children[0].children[0];
      life.userData.advance(0.05, 0.48, camera, { userData: { mills: new Map() } });
      life.updateMatrixWorld();
      assert(plume.geometry.attributes.position.array.every(Number.isFinite));
      const pos = plume.getWorldPosition(new T.Vector3());
      near(pos.x, mark.x + x * Math.cos(a) + z * Math.sin(a));
      near(pos.z, mark.z + z * Math.cos(a) - x * Math.sin(a));
      near(pos.y, P.worldY + 0.012 + y);
      row.open = false;
      t.risk = 102;
      update();
      assert.equal(life.children[0].children.length, 2);
      assert(life.children[0].children.every((o) => o.position.distanceTo(plume.position) < 1e-5));
      t.risk = 0;
      update();
      assert.equal(life.children.length, 0);
      row.open = true;
    }
  }
  A.release(life);
});
