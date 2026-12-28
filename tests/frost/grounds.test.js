"use strict";
// Build the real merged plot buffers in the Three runtime. No renderer,
// private material registry, save overrides or overseas network is needed.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/architect"),
  Foot = require("../../js/frost/footways");
const { harbor, beginner } = require("./raid-run");
const { build } = require("./sally-run");
const Siege = require("../../js/frost/sally"),
  Ground = require("../../js/frost/sally-ground"),
  Road = require("../../js/frost/raid-road"),
  Raid = require("../../js/frost/raid");
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostCivic: C,
  FrostFootways: Foot,
  FrostBorough: B,
  FrostNeighbors: require("../../js/frost/neighbors"),
  FrostChase: require("../../js/frost/chase"),
  FrostGatewatch: require("../../js/frost/gatewatch"),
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
for (const src of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "townsfolk",
    "visage",
    "parapet",
    "patina",
    "town",
    "traffic",
    "land",
    "curtain-art",
    "storehouse",
    "grounds",
    "parcels",
    "effects",
    "procession",
    "survey",
    "quaywalk",
    "promenade",
    "breaches",
    "fjord",
    "aurora",
    "depthpass",
    "pursuit",
    "raid-harbor",
    "raid-posts",
    "raid-city",
  ].map((n) => "js/frost/" + n),
]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const A = vm.runInContext("Art", ctx),
  { T, grounds: G, parcels: P } = A,
  Walk = vm.runInContext("FrostPromenade", ctx),
  Visit = vm.runInContext("FrostQuayWalk", ctx);
const designs = D.families.court.designs,
  at = B.index(9, 6);
const plan = (craft, c = 2, site = at, r = 0) => ({
  k: 21,
  at: site,
  r,
  c,
  l: 1,
  priority: 1,
  h: 0,
  risk: 0,
  craft,
});
function meshList(docks) {
  return Array.from(docks.userData.blocks.values()).flatMap((b) => b.group.children);
}
function inspect(t, season = 0) {
  const group = P.fitting(t, season),
    b = new T.Box3().setFromObject(group);
  assert(
    b.min.x >= -1.8601 && b.min.z >= -1.8601 && b.max.x <= 1.8601 && b.max.z <= 1.8601,
    t.craft + " overhang " + JSON.stringify(b),
  );
  assert(b.max.y >= 0.023 && b.max.y < 3.95, t.craft + " height " + b.max.y);
  assert(group.children.length <= 9);
  let triangles = 0;
  for (const m of group.children) {
    const g = m.geometry;
    assert.equal(g.index.count % 3, 0);
    triangles += g.index.count / 3;
    for (const a of Object.values(g.attributes)) {
      assert.equal(a.count, g.attributes.position.count);
      assert(a.array.every(Number.isFinite), t.craft + " finite " + a.name);
    }
    if (g.attributes.court) {
      assert(!g.userData.polish);
      assert(g.attributes.court.array.every((k) => k >= 1 && k <= 6));
      assert.equal(m.material.defines.COURT_SEASON, season);
      const s = { ...T.ShaderLib.phong, uniforms: {} };
      m.material.onBeforeCompile(s);
      assert.equal(s.uniforms.groundsTime, G.time);
      assert(s.vertexShader.includes("position,court"));
      assert(s.fragmentShader.includes("graniteNoise") && s.fragmentShader.includes("edgeLight"));
    }
  }
  A.release(group);
  assert(triangles > 0 && triangles <= 6800, t.craft + " triangles " + triangles);
  return triangles;
}
test("all nine controls alter the fitted parcel; presets stay within their tile in all seasons", () => {
  A.detail = "fine";
  for (const [, craft, c] of designs) for (let s = 0; s < 4; s++) inspect(plan(craft, c), s);
  for (let slot = 0; slot < 9; slot++) {
    const values = D.families.court.fields[slot][1];
    const set = new Set();
    for (let k = 0; k < values.length; k++) {
      const craft = D.set(D.empty, slot, k),
        t = plan(craft);
      const obj = P.fitting(t, 1);
      // A change of stone or planting may keep the same vertex count.
      set.add(
        obj.children
          .map((m) => {
            const g = m.geometry;
            return [g.index.count, g.attributes.court?.array[0], g.attributes.color.array[0]].join(":");
          })
          .join("/"),
      );
      A.release(obj);
    }
    assert.equal(set.size, values.length, "field " + slot);
  }
  const dry = inspect(plan(undefined));
  assert.equal(dry, inspect(plan(D.empty)));
  for (const craft of [
    "411111111",
    "424222222",
    "433333333",
    "444444444",
    "455555555",
    "460666666",
    "471777777",
  ]) {
    A.detail = "fine";
    const full = inspect(plan(craft), 1);
    A.detail = "fast";
    assert(inspect(plan(craft), 1) <= full);
  }
  A.detail = "fine";
});
test("four rotations join a four-way pond across block borders and restore the bank on removal", () => {
  const t = plan("400000000");
  const ring = B.around[at].map((i, j) => plan("400000000", 2, i, j));
  for (let r = 0; r < 4; r++)
    for (let s = 0; s < 4; s++) {
      const cells = B.ownerMap([{ ...t, r }, ring[s]]);
      assert.equal(G.links(cells[at], cells), 1 << (s + r) % 4);
      assert.equal(G.links(ring[s], cells), 1 << (s + 2 + ring[s].r) % 4);
    }
  const all = B.initial().tiles.concat(t, ring),
    real = P.assemble(all, 1);
  function top(docks, i) {
    let y = -1;
    for (const m of meshList(docks)) {
      const g = m.geometry,
        owners = m.userData.owners;
      for (let j = 0; j < owners.length; j++)
        if (owners[j] === i) y = Math.max(y, g.attributes.position.getY(j));
    }
    return y;
  }
  // A fully submerged intersection is one uninterrupted quad. It has
  // no rails, floating pebbles or lily patches in the middle.
  assert(top(real, at) < 0.025);
  const v = real.userData.version;
  assert.equal(P.assemble(all, 1, real), real);
  assert.equal(real.userData.version, v);
  const changed = all.filter((x) => x !== ring[1]);
  P.assemble(changed, 1, real);
  assert(real.userData.version >= v + 2);
  assert(top(real, at) > 0.09);
  P.assemble(all, 3, real);
  assert(top(real, at) < 0.025);
  for (const m of meshList(real).filter((m) => m.geometry.attributes.court)) {
    assert.equal(m.material.defines.COURT_SEASON, 3);
    assert.equal(m.geometry.attributes.court.count, m.userData.owners.length);
  }
  A.release(real);
});
test("a complete courtyard block shares its materials, sheds no batches and retires its water shader", () => {
  const tiles = B.initial().tiles;
  for (let i = 0; i < 25; i++) {
    const [, craft, c] = designs[i % designs.length];
    const p = B.index(5 + (i % 5), 5 + Math.floor(i / 5));
    assert.equal(B.change(tiles, { ...B.place(p, 21, i % 4, c), craft }, 1), "");
  }
  const docks = P.assemble(tiles, 1),
    section = () => docks.userData.blocks.get(5).group;
  const first = section(),
    draws = first.children;
  assert(draws.length <= 10 && draws.length >= 5);
  assert(draws.reduce((sum, m) => sum + m.geometry.index.count / 3, 0) < 95000);
  const water = draws.find((m) => m.geometry.attributes.court);
  assert(water);
  assert.equal(draws.filter((m) => m.geometry.attributes.court).length, 1);
  let retired = 0;
  water.material.addEventListener("dispose", () => retired++);
  const ghost = P.fitting(plan("343404707", 1), 1, 3, true);
  const stamp = ghost.children.find((m) => m.geometry.attributes.court);
  assert.notEqual(stamp.material, water.material);
  stamp.material.color.setHex(0x000000);
  assert.equal(water.material.color.getHex(), 0xffffff);
  A.release(ghost);
  assert.equal(retired, 0);
  const site = tiles.find((t) => t.at === B.index(9, 9));
  site.craft = "434000000";
  P.assemble(tiles, 1, docks);
  assert.notEqual(section(), first);
  assert.equal(retired, 1);
  A.release(docks);
});
test("street walkers pass through an arch, respect solid posts and can walk the frozen pond", () => {
  const tiles = B.initial().tiles;
  const district = [
    ["120000000", 5],
    ["430515000", 7],
    ["400000000", 9],
    ["153646303", 11],
    ["100000000", 12],
  ];
  for (const [craft, x] of district)
    assert.equal(B.change(tiles, { ...B.place(B.index(x, 5), 21), craft }, 1), "");
  const docks = P.assemble(tiles, 1),
    net = docks.userData.network;
  const visitor = {
    landscape: docks,
    gate: new T.Group(),
    stroll: { quay: { net, docks, work: B.crew(net, 7) } },
    game: { s: { buildings: [], civic: { day: 0 } } },
  };
  function street(season) {
    visitor.game.s.civic.day = C.quarter * season;
    P.assemble(tiles, season, docks);
    const grid = Walk.survey(visitor);
    return (x, u = 0, v = 0) => {
      const p = B.point(B.index(x, 5));
      return Foot.clear(grid, p.x + u, p.z + v);
    };
  }
  const summer = street(1);
  for (let j = -18; j <= 18; j++) assert(summer(5, 0, j * 0.1), "open entrance " + j);
  assert(!summer(5, 0.808) && !summer(5, -0.808));
  assert(!summer(9));
  assert(summer(12));
  const winter = street(3);
  assert(winter(9));
  assert(!winter(7));
  const text = Visit.describe(visitor.stroll, { quay: B.index(11, 5) });
  assert.match(text[0], /观潮亭/);
  assert.match(text[1], /砂岩砖.*八角亭.*石栏.*摆件 5 处/);
  A.release(docks);
});
test("street arrival favours the chosen front in all rotations and falls back if blocked", () => {
  const grid = Foot.make(B.walking).finish();
  const site = plan("153646303"),
    center = B.point(site.at);
  const tiles = B.initial().tiles.concat(site);
  const net = B.network(tiles),
    work = B.crew(net, 7);
  const target = work.by.get(site.at);
  const visitor = { grid, quay: { net, work } };
  for (let r = 0; r < 4; r++) {
    target.t.r = r;
    const p = Visit.arrival(visitor, site.at),
      x = p.x - center.x,
      z = p.z - center.z;
    assert(Foot.clear(grid, p.x, p.z));
    assert(Foot.visible(grid, p, center, 2.337));
    assert(x * Math.sin((r * Math.PI) / 2) + z * Math.cos((r * Math.PI) / 2) > 4.7);
    assert(p.fov >= 47 && p.fov <= 75);
    assert(Math.abs(Math.atan2(x, z) - p.yaw) < 1e-6);
  }
  target.t.r = 0;
  // Block the garden frontage with another building.
  const wall = Foot.make(B.walking);
  wall.block(center.x, center.z + 4.51, 1.85, 1.54);
  visitor.grid = wall.finish();
  const p = Visit.arrival(visitor, site.at);
  assert(Foot.clear(visitor.grid, p.x, p.z));
});
// Occupy every free step of the chosen flanking party's approach. This is
// also a siege map: an existing gate, tower and wall share a block with
// these yards. Use the normal first watch, real quotes and signed costs.
function harborGardens() {
  const g = harbor(beginner),
    store = Raid.stores(g.s)[0];
  const before = Raid.plan(g.s, store),
    map = Ground.map(g.s);
  const sites = before.flank.walk.filter((i) => !before.net.cells[i]);
  assert(sites.length >= 4);
  const options = ["153646303", "430515000", "343404707", "165707303", "012212131"];
  build(
    g,
    sites.map((site, j) => ({ ...B.place(site, 21, j % 4), craft: options[j % options.length] })),
  );
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return { g, store, before, map, sites };
}
// Height from the *current* index range. Hidden vertices remain owned by
// their original lot in the CPU buffer until the player leaves defence.
function heights(docks, sites) {
  const rows = new Map(sites.map((i) => [i, -Infinity]));
  for (const m of meshList(docks)) {
    const g = m.geometry,
      index = g.index.array,
      owners = m.userData.owners;
    const end = Math.min(index.length, g.drawRange.start + g.drawRange.count);
    for (let j = g.drawRange.start; j < end; j++) {
      const n = index[j],
        site = owners[n];
      if (rows.has(site)) rows.set(site, Math.max(rows.get(site), g.attributes.position.getY(n)));
    }
  }
  return [...rows.values()];
}
test("siege uses open ground, with reversible scenery even if the neighbouring wall collapses", () => {
  const { g, map, sites } = harborGardens();
  const original = structuredClone(g.s.civic.south);
  const r = Siege.create(g);
  assert(r);
  Ground.connect(map);
  for (let kind = 0; kind < 3; kind++) assert.deepEqual(Ground.field(r, kind), Ground.field(map, kind));
  for (const i of sites) {
    assert(!r.by.has(i));
    assert.equal(Ground.site(r, i), null);
    assert.equal(Ground.blocked(r, i), null);
    assert.equal(Ground.toll(r, i), 1);
  }
  const docks = P.assemble(original.tiles, 0);
  const d = {
    docks,
    sally: { r },
    life: new T.Group(),
    view: { software: false, feedback: 0 },
    net: docks.userData.network,
  };
  const visible = heights(docks, sites);
  assert(visible.every((y) => y > 1));
  const shared = meshList(docks).filter((m) =>
    m.userData.structures?.some((x, i) => i % 3 === 0 && sites.includes(x)),
  );
  const before = shared.map((m) => m.geometry.index.array.slice());
  const open = () => assert(heights(docks, sites).every((y) => y >= 0.023 && y < 0.19));
  A.breaches.step(d, r, 0);
  open();
  const wall = r.sites.find((p) => p.k === 16);
  wall.hp = 0;
  Ground.connect(r);
  A.breaches.step(d, r, 0.12);
  open();
  A.breaches.drop(d);
  assert.deepEqual(heights(docks, sites), visible);
  for (let i = 0; i < shared.length; i++) assert.deepEqual(shared[i].geometry.index.array, before[i]);
  assert.deepEqual(g.s.civic.south, original);
  A.release(d.life);
  A.release(docks);
});
test("black sails still land on a landscaped quay; collision, routing and rendering agree", () => {
  const { g, store, before, sites } = harborGardens();
  const original = structuredClone(g.s.civic.south);
  assert(g.enterRaid(store, 0));
  const r = g.raid;
  assert.deepEqual(r.route, before.route);
  assert.deepEqual(r.flank, before.flank);
  assert.deepEqual(r.map.walls, before.map.walls);
  for (const i of sites) {
    const p = Road.point(i);
    assert.equal(r.net.cells[i].k, 21);
    assert(Road.free(r.map, p.x, p.z, 0.73));
    assert(r.map.seen[i]);
    assert.deepEqual(r.map.edges[i], before.map.edges[i]);
  }
  const scene = A.raidCity.scene(g);
  const dock = scene.children.find((o) => o.userData.blocks);
  assert(dock);
  assert(heights(dock, sites).every((y) => y >= 0.023 && y < 0.19));
  assert.deepEqual(g.s.civic.south, original);
  A.release(scene);
});
test("public enamel lies below the walking slice on every surface and is stored with the benches", () => {
  for (let floor = 0; floor < 6; floor++) {
    const t = plan(floor + "00000000");
    const plain = P.fitting(t, 1),
      marked = P.fitting({ ...t, l: 2 }, 1);
    const box = new T.Box3().setFromObject(marked, true);
    const count = (o) => o.children.reduce((n, m) => n + m.geometry.index.count, 0);
    assert(count(marked) > count(plain));
    assert(box.max.y > 0.201 && box.max.y < 0.228);
    assert(box.max.x < 1.861 && box.max.z < 1.861);
    A.release(plain);
    A.release(marked);
  }
  const t = { ...plan("000000000"), l: 2 };
  const tiles = B.initial().tiles.concat(t);
  const docks = P.assemble(tiles, 1);
  assert(heights(docks, [at])[0] > 0.2);
  P.assemble(tiles, 1, docks, { veil: new Set([at]) });
  assert(heights(docks, [at])[0] < 0.18);
  const site = (entry) => ({ quay: { work: { by: new Map([[at, { t, entry }]]) } } });
  assert.match(Visit.describe(site(-1), { quay: at })[1], /未通桥头/);
  const [title, detail] = Visit.describe(site(B.gate), { quay: at });
  assert.match(title, /公共庭园/);
  assert.match(detail, /景观范围 2 格/);
  A.release(docks);
});
test("paid opening survives reloading the first morning and serves a home two plots away", () => {
  const g = new F.World(F.initial(0)),
    s = g.s;
  const craft = "153646303",
    site = B.index(9, 0),
    home = B.index(7, 0);
  build(g, [B.place(home, 1), { ...B.place(site, 21), craft }]);
  const score = (state) => B.crew(B.network(state.civic.south.tiles), 0).by.get(home).score;
  const before = score(s);
  const q = B.quote(s, [{ op: "rise", at: site, k: 21 }]);
  assert.deepEqual(q.cost, [3, 1, 0, 0, 2]);
  assert(q.afford && C.develop(g, q));
  const loaded = F.load(JSON.stringify(s), s.time);
  assert.deepEqual(loaded, s);
  assert.equal(score(loaded), before + 1);
  const parcel = loaded.civic.south.tiles.find((t) => t.at === site);
  assert.equal(parcel.craft, craft);
  assert.equal(parcel.l, 2);
});
