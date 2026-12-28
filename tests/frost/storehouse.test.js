"use strict";
// View from the quay, seasonal static shell and the separately
// batched ledger all refer to the same public store.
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
    "storehouse",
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
  { T, parcels: P, storehouse: Y } = A;
const Walk = vm.runInContext("FrostPromenade", ctx),
  Street = vm.runInContext("FrostQuayWalk", ctx);
const at = B.index(9, 3);
const lot = (r = 0, l = 1, c = 1) => ({ at, k: 20, r, l, c, h: 0, priority: 1, risk: 0 });

const near = (a, b) => assert(Math.abs(a - b) < 1e-5, a + " vs " + b);
function tracks() {
  const tiles = B.initial().tiles;
  for (const step of B.avenue(8, 0, 8, 6)) assert.equal(B.change(tiles, step, 3), "");
  return tiles;
}
const point = (x, y, z) => new T.Vector3(x, y, z);
const survey = (t, docks) => {
  const net = docks.userData.network;
  const u = { docks, net, work: B.crew(net, 13), life: A.procession.newLife(), zone: 2, mood: 0, sunZ: 0 };
  const w = { quay: u, camera: new T.PerspectiveCamera(), steady: true };
  const v = {
    landscape: docks,
    gate: new T.Group(),
    game: { s: { buildings: [] } },
    stroll: w,
    t: 0.21,
    mood: 0,
    sun: { position: point(0, 1, 0) },
    gl: { shadowMap: {} },
  };
  w.grid = Walk.survey(v);
  assert(Walk.quay(v, at));
  assert.equal(w.frontage, t.at);
  assert(Foot.clear(w.grid, w.x, w.z));
  w.camera.position.set(w.x, 1.941, w.z);
  let seen = false;
  Street.find(w, (p, hit, radius, bias, margin) => {
    if (hit.quay !== at || bias !== -8 || !Foot.visible(w.grid, w, p, margin)) return;
    const dx = w.x - p.x,
      dz = w.z - p.z,
      dist = Math.hypot(dx, dz);
    if (
      dist > radius ||
      (dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) / dist < Math.cos((0.69 * w.fov) / 61 + 0.109)
    )
      return;
    seen = true;
  });
  assert(seen, "J keeps at least one portion of the store within E range");
  return { w, v, u };
};

test("three warehouses and six dyed canopies clear both hands, the suspended scale and their plots", () => {
  const colours = new Set(),
    heights = [];
  for (let level = 1; level <= 3; level++)
    for (let c = 0; c < B.colors.length; c++) {
      const t = lot(0, level, c),
        obj = P.fitting(t);
      const bounds = new T.Box3().setFromObject(obj, true);
      assert(bounds.min.x >= -3.721 && bounds.max.x <= 3.721);
      assert(bounds.min.z >= -1.861 && bounds.max.z <= 1.861);
      assert(bounds.max.y <= A.survey.crown(t) && bounds.max.y > A.survey.crown(t) - 0.1);
      assert(obj.children.length <= 11);
      let shade = 0;
      for (const mesh of obj.children) {
        const { color, position: p } = mesh.geometry.attributes;
        for (const n of color.array) shade = (Math.imul(31, shade) + Math.round(n * 1000)) | 0;
        if (c || !mesh.material.depthWrite) continue;
        assert(p.array.every(Number.isFinite));
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          if (Math.abs(x) < 1.33 && z > -0.076 && z < 1.731)
            assert(y < 0.119 || y >= 2.32, "obstructed weighing platform " + [x, y, z]);
        }
      }
      colours.add(shade);
      if (!c) {
        obj.updateMatrixWorld();
        const hit = (x, y, z, dy = -1) =>
          new T.Raycaster(point(x, y, z), point(0, dy, 0)).intersectObject(obj, true)[0]?.point.y;
        near(hit(-0.746, 2.275, 0.883, 1), 2.39);
        for (const [x, z] of [
          [-0.262, 0.282],
          [0.662, 1.449],
          [0, 0.927],
        ])
          near(hit(x, 2.32, z), 0.068);
        heights.push(bounds.max.y);
      }
      A.release(obj);
    }
  assert.equal(colours.size, B.colors.length * 3);
  assert(heights[0] < heights[1] && heights[1] < heights[2]);
});

test("business at the counter uses actual stock only, rehanging the same shelves in all orientations", () => {
  const t = Object.assign(lot(0, 3), { loaves: 11, brine: 13, ale: 9, plan: 1, dest: 1 });
  const life = A.procession.newLife();
  const d = { net: B.network(tracks().concat(t)), life, pose: { ...P.center(t), h: 10 } };
  const show = () => {
    Y.step(d, 0.016);
    assert.equal(life.children.length, 1);
    return life.children[0];
  };
  const first = show();
  assert(first.visible);
  assert.deepEqual({ ...first.userData.shelf }, { at, loaves: 11, brine: 13, ale: 9 });
  assert(first.children.length <= 4);
  assert(first.children.reduce((a, m) => a + m.geometry.index.count / 3, 0) < 9500);
  const copy = P.fitting(t, 2, 0, true);
  const materials = new Set(first.children.map((m) => m.material));
  for (const m of copy.children) {
    assert(!materials.has(m.material), "ghost has its own tint");
    m.material.color.set(0xff2255);
  }
  A.release(copy);
  d.work = {
    by: new Map([
      [
        at,
        {
          open: true,
          need: [],
          t: { ...t, loaves: 3, brine: 0, ale: 0 },
          granary: { runs: [{ kind: 8, amount: 9 }] },
        },
      ],
    ]),
  };
  const notice = Street.describe({ quay: d }, { quay: at });
  assert.match(notice[0], /常平仓.*周济.*邻里/);
  assert.match(notice[1], /面包 11.*腌鱼 13.*麦酒 9/);
  for (let r = 0; r < 4; r++) {
    t.r = r;
    d.net = B.network(tracks().concat(t));
    const obj = show(),
      p = P.center(t);
    assert.equal(obj, first);
    near(obj.rotation.y, (r * Math.PI) / 2);
    near(obj.position.x, p.x);
    near(obj.position.z, p.z);
    near(obj.getWorldPosition(point()).y, P.worldY);
  }
  d.veil = new Set([at]);
  assert(!show().visible);
  d.veil = null;
  assert(show().visible);
  let freed = 0;
  for (const m of first.children) m.geometry.addEventListener("dispose", () => freed++);
  --t.loaves;
  const next = show();
  assert(!first.parent && freed === first.children.length);
  assert.equal(next.userData.shelf.loaves, 10);
  const snap = structuredClone(t);
  d.pose.h = 36;
  const far = show();
  assert(!next.parent && far.children.length === 1);
  assert.equal(far.children[0].geometry.index.count / 36, t.loaves + t.brine + t.ale);
  d.sally = { r: {} };
  Y.step(d, 0.1);
  assert.equal(life.children.length, 0);
  d.sally = null;
  show();
  assert.deepEqual(t, snap);
  d.net = B.network(tracks());
  Y.step(d, 0.1);
  assert.equal(life.children.length, 0);
  Y.drop(d);
  A.release(life);
});

test("both apertures, empty stock, full stock and a removed store share no mutable batches", () => {
  const a = lot(),
    b = { ...lot(0, 2), at: B.index(9, 5), loaves: 18, ale: 4 };
  const life = A.procession.newLife(),
    d = { net: B.network(tracks().concat(a, b)), life, pose: { ...P.center(a), h: 9 } };
  Y.step(d, 0);
  const root = (at) => life.children.find((o) => o.userData.shelf?.at === at);
  const empty = root(a.at),
    full = root(b.at);
  assert.equal(empty.userData.shelf.loaves, 0);
  assert.equal(full.userData.shelf.loaves, 18);
  a.ale = 3;
  Y.step(d, 0.04);
  assert(!empty.parent);
  assert.equal(root(b.at), full);
  const changed = root(a.at);
  assert.equal(changed.userData.shelf.ale, 3);
  d.net = B.network(tracks().concat(b));
  Y.step(d, 0.04);
  assert(!changed.parent);
  assert.equal(root(b.at), full);
  assert.equal(life.children.length, 1);
  d.life = A.procession.newLife();
  Y.step(d, 0.04);
  assert(!full.parent);
  assert.equal(life.children.length, 0);
  Y.drop(d);
  Y.drop(d);
  assert.equal(d.life.children.length, 0);
  A.release(life);
  A.release(d.life);
});

test("each visible unit sits completely within its own rack, with no clipping against either sign", () => {
  for (const k of [1, 6, 8])
    for (const [nearby, level] of [
      [true, 1],
      [true, 3],
      [false, 3],
    ]) {
      const n = level * 3,
        f = new A.Form(),
        t = { ...lot(0, level), [k === 1 ? "loaves" : k === 6 ? "brine" : "ale"]: k === 8 ? n : 6 * (level + 1) };
      Y.display(f, t, nearby);
      const shelf = f.bake();
      for (const m of shelf.children) {
        assert(m.geometry.index.array.every(Number.isFinite));
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i);
          if (z > 1.4 && y > 1.95) continue;
          assert(Math.abs(x) > 1.54 && Math.abs(x) < 3.15 && z > 0.35 && z < 1.38, "rack " + [k, x, y, z]);
          assert(y >= 0.442 && y <= 1.93, "top shelf " + [k, x, y, z]);
        }
      }
      A.release(shelf);
    }
});

test("four bearings and a rear-street fallback keep the current store reachable from J", () => {
  const t = lot();
  const tiles = tracks().concat(t),
    docks = P.assemble(tiles, 2);
  for (let i = 0; i < 4; i++) {
    t.r = i;
    P.assemble(tiles, 2, docks);
    const { w, u } = survey(t, docks);
    const center = P.center(t),
      a = (i * Math.PI) / 2;
    const depth = (w.x - center.x) * Math.sin(a) + (w.z - center.z) * Math.cos(a);
    assert(depth > 3 && depth < 5.5, "outward gaze " + i + " " + depth);
    A.release(u.life);
  }
  t.r = 0;
  const houses = [9, 10].map((x) => ({ ...lot(), at: B.index(x, 4), k: 1 }));
  P.assemble(tiles.concat(houses), 2, docks);
  const back = survey(t, docks);
  assert(back.w.x < B.point(at).x, "a blocked apron arrives on the western street");
  A.release(back.u.life);
  A.release(docks);
});

test("J clears only unbuilt foreground trees, restores exact indices when walking, and keeps freight accessible", () => {
  const t = lot();
  const docks = P.assemble(tracks().concat(t), 2);
  const { w, v, u } = survey(t, docks);
  const snapshot = [];
  for (const { group } of docks.userData.blocks.values())
    for (const o of group.children) {
      const { owners, tall } = o.userData;
      if (tall == null) continue;
      const buffer = o.geometry.index.array;
      snapshot.push({ buffer, before: buffer.slice(), owners, tall });
    }
  const r = new T.Group();
  r.userData.supply = { at, kind: 8, to: B.gate, way: "load", amount: 2 };
  r.userData.haul = { returning: false, transfer: 0 };
  r.position.set(w.x, 0, w.z - 2.111);
  u.life.add(r);
  const advance = () => Street.advance(v, w, 1 / 30);
  advance();
  assert(u.clearing?.edits.length > 0);
  const cells = new Set();
  for (const { buffer, before, owners, tall } of snapshot) {
    for (let i = 0; i < buffer.length; i++)
      if (buffer[i] !== before[i]) {
        assert(i >= tall);
        cells.add(owners[before[i]]);
      }
  }
  assert.deepEqual([...cells].sort(), [B.index(9, 4), B.index(10, 4)].sort());
  assert(!r.visible, "no donkey muzzle crosses the camera lens");
  w.frontage = null;
  r.position.z -= 0.741;
  advance();
  for (const { buffer, before } of snapshot) assert.deepEqual(buffer, before);
  assert(r.visible);
  let spots = [];
  Street.find(w, (p, h) => {
    if (h.supply) spots.push(h);
  });
  assert.equal(spots.length, 2);
  const [hit] = spots;
  assert.equal(hit.quay, at);
  const detail = (properties = {}) => Street.describe(w, { ...hit, ...properties });
  assert.match(detail()[1], /公库 → J4.*麦酒 ×2/);
  assert.match(detail({ returning: true })[1], /J4 → 公库/);
  assert.match(detail({ transfer: 1 })[0], /装车/);
  assert.match(detail({ transfer: -1 })[0], /卸货/);
  assert.match(
    detail({ supply: { at, to: B.index(11, 2), kind: 6, amount: 1, way: "home" } })[1],
    /J4 → L3.*腌鱼 ×1/,
  );
  r.userData.transit = { queued: true };
  advance();
  assert(!r.visible);
  w.frontage = at;
  advance();
  assert(u.clearing);
  Object.assign(v, { water: { reflection: { embankment: {} } } });
  Object.assign(v.sun, { target: { position: point() }, shadow: { camera: { updateProjectionMatrix() {} } } });
  Street.stop(v, w);
  for (const { buffer, before } of snapshot) assert.deepEqual(buffer, before);
});
