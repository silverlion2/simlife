"use strict";
// Real Three geometry and the centimetre street grid. The VM replaces
// only the texture canvas; the campaign, calendar and rigs run unmodified.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const C = require("../../js/frost/civic"),
  F = require("../../js/frost/model"),
  P = require("../../js/frost/footways");
const ctx = vm.createContext({
  AbortController,
  Frost: F,
  FrostCivic: C,
  FrostFootways: P,
  FrostWatch: require("../../js/frost/watch"),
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
for (const name of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "townsfolk",
    "visage",
    "patina",
    "obelisk",
    "town",
    "workshop",
    "patrol",
    "traffic",
    "citizens",
    "seasonal",
    "promenade",
    "land",
  ].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const [A, W] = vm.runInContext("[Art,FrostPromenade]", ctx),
  T = A.T,
  Q = A.seasonal;
function scene() {
  const view = {
    game: new F.World(F.initial(0)),
    landscape: new T.Group(),
    scene: new T.Group(),
    camera: new T.PerspectiveCamera(61, 1.6, 0.058, 176),
    mood: 0,
    feedback: 1,
  };
  view.scene.add(view.landscape);
  return view;
}
function scan(group) {
  let draws = 0,
    tris = 0,
    colour = 0;
  group.traverseVisible((o) => {
    if (o.isSprite) {
      draws++;
      return;
    }
    if (!o.isMesh) return;
    draws++;
    const { attributes, index, drawRange } = o.geometry,
      p = attributes.position,
      c = attributes.color;
    const count = Math.min(drawRange.count, index?.count ?? p.count);
    tris += (count / 3) * (o.isInstancedMesh ? o.count : 1);
    assert(p.array.every(Number.isFinite), "invalid vertex on " + o.name);
    if (c) {
      assert(c.array.every(Number.isFinite), "invalid tint on " + o.name);
      for (const value of c.array) colour = (Math.imul(31, colour) + Math.round(value * 237)) | 0;
    }
    if (o.isInstancedMesh) assert(o.instanceMatrix.array.every(Number.isFinite));
  });
  return { draws, tris, colour };
}
// The real refresh and readback paths run with no GL context. Substitute
// small empty lots for the meshes and count transfers of the static layer.
function softwareHarbor() {
  const group = () => new T.Group();
  const units = {
    ...A,
    patina: null,
    ship() {},
    flotilla: group,
    grove: group,
    traffic: { streets: group },
    house: group,
    lampwork: { install() {} },
    tributes: { install() {} },
    automata: { mount() {} },
    residents: Object.assign(() => {
      const people = group();
      people.userData.refresh = () => false;
      return people;
    }, { paving() {} }),
  };
  const canvas = () => ({
    style: {},
    replaceWith() {},
    setAttribute() {},
    getContext: () => ({ putImageData() {} }),
  });
  const scope = vm.createContext({
    THREE: T,
    Art: units,
    Frost: F,
    FrostCivic: C,
    FrostFlagstaff: require("../../js/frost/flagstaff"),
    FrostHeraldry: require("../../js/frost/heraldry"),
    FrostWatch: require("../../js/frost/watch"),
    FrostCompany: require("../../js/frost/company"),
    FrostKnell: require("../../js/frost/knell"),
    FrostTidewheel: require("../../js/frost/tidewheel"),
    FrostTideworks: require("../../js/frost/tideworks"),
    FrostPostroad: require("../../js/frost/postroad"),
    FrostSeaway: require("../../js/frost/seaway"),
    document: { createElement: canvas },
    ImageData: class {},
    devicePixelRatio: 1,
  });
  for (const name of ["lockspan", "posthouse", "picket", "carillon", "tidewheel-art", "crosswind", "vespers", "flagstaff-art", "view"]) {
    const file = path.resolve(__dirname, "../../js/frost", name + ".js");
    vm.runInContext(fs.readFileSync(file, "utf8"), scope, { filename: file });
  }
  const View = vm.runInContext("FrostView", scope);
  let reads = 0;
  const v = Object.assign(Object.create(View.prototype), scene(), {
    software: true, quality: "fast", w: 96, h: 60, build: false, vantage: 0, flagCode: -1,
    surfaces: new Map(), backdrop: canvas(), lens: { mag: 1, x: 0, y: 0 },
    focus: { x: 0, z: 0 }, origin: { x: 0, z: 0 },
    cityLight() {},
    camera: new T.OrthographicCamera(-9, 9, 6, -6, 0.1, 105),
    gl: {
      shadowMap: {}, capabilities: { maxTextureSize: 512 },
      setRenderTarget() {}, render() {}, readRenderTargetPixels() { reads++; },
    },
  });
  const { rise, run } = units.vespers.view(v.game);
  v.camera.position.set(0, rise, run);
  v.camera.lookAt(0, 0.77, 0);
  v.camera.updateMatrixWorld();
  v.scene.fog = new T.Fog(0x888888, 34, 55);
  v.city();
  v.flags();
  function frame(expected, note) {
    assert.equal(v.needsBackdrop, expected, note);
    const before = reads;
    v.drawCached();
    assert.equal(v.needsBackdrop, false, "cannot invalidate its own frame");
    v.drawCached();
    assert.equal(reads - before, Number(expected), note);
  }
  return { v, s: v.game.s, units, frame, scope };
}

test("one software panorama per season, not per civic receipt, including the fourth change in one visit", () => {
  const { v, s, frame, units } = softwareHarbor();
  const pass = require("../../js/frost/harbor-pass");
  assert.equal(v.planSignature, pass.design);
  assert.equal(units.vespers.profile(), pass.projection);
  assert(v.fitsHarborPass());
  frame(true, "starter scene");
  assert(C.found(v.game));
  for (let day = 0; day <= C.quarter * 4; day++) {
    if (day) C.advance(s, 0, C.pace, true);
    v.refreshCity();
    const season = Q.stamp(s);
    assert(v.planSignature.includes(season), season + " missing after bridge installation");
    frame(day % C.quarter === 0, "day " + day);
    // Re-entering the same harbor rebuilds the meshes, not the readback.
    v.city();
    frame(false, "revisit on day " + day);
  }
  A.release(v.scene);
});

test("an active ship, lamp grades and coastal landmarks survive independent scenery edits", () => {
  const { v, s, frame } = softwareHarbor();
  frame(true);
  s.pilot.marks[0].fill(7);
  v.city();
  frame(false, "a harbor loaner has no installed lamp");
  s.saga.ship = 1;
  v.city();
  frame(true, "flagship");
  s.pilot.proa = 1;
  v.city();
  frame(true, "figurehead");
  s.pilot.marks[1].fill(7);
  v.city();
  frame(false, "new marks within one lamp grade");
  s.pilot.marks[2][0] = 7;
  v.city();
  frame(true, "next lamp");
  s.road.wins[0] = 1;
  v.stampHarbor();
  frame(true, "posthouse");
  s.saga.bells.wins[0] = 1;
  v.stampHarbor();
  frame(true, "first bell");
  s.tideworks.stage = 1;
  v.stampHarbor();
  frame(true, "bridge");
  s.saga.bells.answered[0] = true;
  v.stampHarbor();
  frame(true, "answered bell");
  assert.match(v.planSignature, /\/bridge\/.+\/post\/1\/bells\/200\/fleet\/1\/2$/);
  A.release(v.scene);
});

test("the pilot returns a visual refresh only for an installed prow or a new grade of harbor lamps", () => {
  const { v, s, scope } = softwareHarbor();
  Object.assign(scope, {
    AbortController,
    window: new EventTarget(),
    FrostLatitude: { fresh: () => ({ tab: "map", chapter: 0 }), page: () => "" },
    FrostLeadline: { clamp: F.clamp },
    FrostHelm: {},
    FrostBinnacle: {},
  });
  const file = path.resolve(__dirname, "../../js/frost/pilotage.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), scope, { filename: file });
  const pilot = vm.runInContext("FrostPilotage", scope);
  const box = Object.assign(new EventTarget(), { dataset: {}, focus() {} });
  function marks(total) {
    for (const row of s.pilot.marks) {
      for (let i = 0; i < row.length; i++) {
        const n = Math.min(3, total);
        row[i] = (1 << n) - 1;
        total -= n;
      }
    }
  }
  function returnFrom(before, after, change, prow = 0) {
    marks(before);
    const changes = [];
    const trip = pilot.create(v.game, { clearStudio() {} }, box, {
      done: (_, refreshShip) => changes.push(refreshShip),
    });
    marks(after);
    s.pilot.proa = prow;
    const snap = structuredClone(s);
    trip.stop("");
    trip.stop("");
    assert.deepEqual(changes, [change], before + " to " + after);
    assert.deepEqual(s, snap, "closing the chart may not pay again");
  }
  returnFrom(6, 7, false); // a borrowed pilot boat
  s.saga.ship = 1;
  for (const step of [7, 21, 42, 63]) {
    returnFrom(step - 2, step - 1, false);
    returnFrom(step - 1, step, true);
    returnFrom(step, step, false);
  }
  returnFrom(63, 63, true, 2);
  returnFrom(63, 63, false, 2);
  returnFrom(63, 63, true, 0);
  A.release(v.scene);
});

test("warning lamps update a fixed street view while the live town reuses its terrain", () => {
  const { v, s, frame } = softwareHarbor();
  frame(true);
  v.build = true;
  frame(true, "planning table");
  v.vantage = 1;
  frame(true, "first overlook");
  const house = s.buildings.find(b => b.type === 2);
  house.risk = [55, 0, 0];
  house.standing = 3;
  v.city();
  frame(false, "progress before a visual threshold");
  const lamp = new T.Group();
  v.people.add(lamp);
  v.people.userData.refresh = () => true;
  for (const n of [75, 100]) {
    house.risk[0] = n;
    lamp.userData.route = ["alert", house.site, A.patrol.warning(house), ctx.FrostWatch.closed(house)].join("/");
    v.refreshCity();
    frame(true, "warning or closure visible");
    v.vantage = 0;
    frame(false, "no people incorporated by planning view");
    v.build = false;
    frame(false, "no people incorporated by overhead view");
    v.build = true;
    v.vantage = 1;
  }
  v.city();
  frame(true, "no closed street from the previous visit");
  v.harborlife = {};
  frame(true, "berth occupied");
  v.harborlife = null;
  frame(true, "no old signal after loading a harbor with empty berths");
  house.standing = 4;
  v.refreshCity();
  frame(true, "new tenancy band");
  A.release(v.scene);
});

test("closed ports preserve original grass, opening follows settled quarters and revisiting does not compound the tint", () => {
  const v = scene(),
    s = v.game.s,
    closed = structuredClone(s.civic);
  const terrain = A.terrain(-1, true);
  v.landscape.add(terrain);
  const ground = terrain.children.find((m) => m.userData.pasture);
  const turf = terrain.children.find((m) => m.material?.map === A.maps[2]).geometry.attributes.color;
  const shader = { uniforms: {}, fragmentShader: "#include <map_fragment>\n#include <normal_fragment_maps>" };
  ground.material.onBeforeCompile(shader);
  const field = shader.uniforms.oldHarborGrass;
  assert.equal(field, ground.userData.pasture);
  // The selected lens reaches the street via a per-ground uniform. It
  // survives the season change, switches with L, and can be restored.
  const wet = shader.uniforms.wetLamp.value;
  const restored = wet.clone();
  terrain.userData.water.streetGlow(0x53efeb, 1.12);
  const teal = wet.clone();
  assert(teal.g > teal.r && teal.b > teal.r);
  terrain.userData.water.streetGlow(0x53efeb, 0.21);
  assert(teal.g > wet.g);
  terrain.userData.water.streetGlow(0, 1);
  assert(wet.equals(restored));
  assert.deepEqual([...field.value.toArray()], [0.61, 0.78, 0.62, 0]);
  const neutral = turf.array.slice();
  assert.equal(Q.stamp({}), "");
  Q.install(v);
  assert(!v.seasonal);
  assert.equal(v.scene.children.length, 1);
  assert.equal(Q.plan(v, s.buildings[0]), s.buildings[0]);
  assert(C.found(v.game));
  const stamps = new Set(),
    seen = new Set();
  let spring, old;
  for (let season = 0; season <= 4; season++) {
    const q = season % 4;
    assert(Q.changed(v));
    const snapshot = JSON.stringify(s);
    Q.install(v);
    assert.equal(JSON.stringify(s), snapshot);
    if (old) assert(!old.parent);
    assert.equal(v.scene.children.length, 2);
    assert.equal(v.seasonal.quarter, q);
    assert(!Q.changed(v));
    assert.equal(field.value.w > 0, q === 3);
    stamps.add(Q.stamp(s));
    seen.add(field.value.toArray().join("/"));
    if (!season) spring = turf.array.slice();
    if (season === 4) assert.deepEqual(turf.array, spring);
    assert.notDeepEqual(turf.array, neutral);
    old = v.seasonal.live;
    C.advance(s, 0, C.pace * C.quarter - 1);
    Q.install(v);
    assert.equal(v.seasonal.live, old, "no daily weather reset");
    C.advance(s, 0, 1);
  }
  assert.equal(stamps.size, 4);
  assert.equal(seen.size, 4);
  s.civic = closed;
  Q.install(v);
  assert(!v.seasonal && !old.parent);
  assert.deepEqual(turf.array, neutral);
  assert.deepEqual([...field.value.toArray()], [0.61, 0.78, 0.62, 0]);
  A.release(v.scene);
});

test("the four old-town harvests keep every lookout and delivery crossing open even with festoons", () => {
  const v = scene(),
    g = v.game,
    s = g.s,
    c = s.civic;
  v.gate = A.gate();
  v.landscape.add(A.terrain(-1, true), v.gate, ...s.buildings.map(A.house));
  assert(C.found(g));
  assert(C.celebrate(g));
  const colours = [8, 10, 14].map(() => new Set()),
    leaved = new Set();
  for (let q = 0; q < 4; q++) {
    c.day = q * C.quarter;
    const saved = structuredClone(s);
    Q.install(v);
    const temp = new T.Group(),
      grove = A.grove(s.buildings, q),
      lane = A.traffic.streets(g);
    temp.add(grove, lane);
    v.landscape.add(temp);
    const trees = scan(grove),
      street = scan(lane);
    assert(trees.tris < 19000 && trees.draws < 41);
    assert(street.tris < 8200 && street.draws < 21);
    leaved.add(trees.colour);
    const grid = W.survey(v);
    for (const [name, x, z] of P.lookouts) assert(P.clear(grid, x, z), name);
    for (let x = -1; x <= 1; x += 0.25)
      for (let z = -18; z < 18; z += 0.125) assert(P.clear(grid, x, z), "central avenue");
    for (const z of [-9.55, 12.97])
      for (let x = -5; x <= 5; x += 0.1) assert(P.clear(grid, x, z), "parapet gap");
    for (const [i, type] of [8, 10, 14].entries()) {
      const design = Object.freeze({ site: 8, type, style: 2, turn: 0, skin: 1, level: 3 });
      const house = A.house(Q.plan(v, design));
      assert(!("harborQuarter" in design));
      colours[i].add(scan(house).colour);
      A.release(house);
    }
    assert.deepEqual(s, saved);
    A.release(temp);
  }
  for (const tints of [...colours, leaved]) assert.equal(tints.size, 4);
  A.release(v.scene);
});

test("the pin touches each coat through a stride, high-detail portraits replace it once, midnight preserves the speaker", () => {
  const v = scene(),
    g = v.game,
    s = g.s,
    c = s.civic;
  v.people = A.residents(g);
  v.scene.add(v.people);
  const original = v.people.children[0];
  assert(!original.userData.clasp);
  assert(C.found(g));
  assert(C.celebrate(g));
  Q.install(v);
  function refresh() {
    const old = v.people;
    v.people = A.residents(g, old);
    A.release(old);
    v.scene.add(v.people);
    assert.equal(v.people.children[0], original);
  }
  refresh();
  const badge = original.userData.clasp;
  assert(badge.parent);
  original.userData.walk(1.27, null, 0.098);
  const rest = original.position.clone();
  original.userData.walk(1.366, null, 0.096);
  assert.equal(rest.distanceTo(original.position), 0, "stops to cheer");
  const portrait = A.neighbor(0, undefined, true);
  Q.dress(portrait, c);
  v.parley = { actor: original, portrait, age: 1.17, camera: v.camera };
  Q.advance(v, 1.7);
  assert(!badge.visible && portrait.userData.clasp.visible);
  v.parley = null;
  Q.advance(v, 1.8);
  assert(badge.visible);
  A.release(portrait);
  refresh();
  assert.equal(original.userData.clasp, badge);
  C.advance(s, 0, C.pace * C.quarter);
  Q.install(v);
  refresh();
  assert(!badge.parent);
  assert.equal(original.userData.clasp.userData.quarter, 1);
  assert(!original.userData.festival);

  for (const detail of [false, true])
    for (let i = 0; i < 6; i++) {
      const actor = A.neighbor(i, undefined, detail),
        u = actor.userData;
      Q.dress(actor, c);
      const pin = u.clasp;
      assert.equal(pin.parent, u.coat);
      const fit = scan(pin);
      assert(fit.draws === 1 && fit.tris < 490);
      const path = [];
      for (const phase of [0, 1.4, 3.78, 5.13]) {
        u.stride(phase + 0.184, phase, 1, 0.15, 0.8);
        actor.updateMatrixWorld(true);
        const origin = pin.localToWorld(new T.Vector3(0, 0, 0.089));
        const tail = pin.localToWorld(new T.Vector3(0, 0, -0.094));
        path.push(origin);
        const ray = new T.Raycaster(origin, tail.clone().sub(origin).normalize(), 0, origin.distanceTo(tail));
        const hits = ray.intersectObject(u.hitSurface.draw, false);
        assert(hits.length, "floating badge on resident " + i + " in pose " + phase);
      }
      assert(path[0].distanceTo(path[1]) > 0.017);
      Q.dress(actor, { open: false });
      assert(!u.clasp && !pin.parent);
      A.release(actor);
    }
  A.release(v.scene);
});

test("weather remains world anchored and covers the south bank while preserving clear sky and motion controls", () => {
  const v = scene(),
    s = v.game.s,
    c = s.civic;
  assert(C.found(v.game));
  assert(C.celebrate(v.game));
  const cam = v.camera;
  const east = () => {
    cam.position.set(18.82, 2.526, 3.77);
    cam.rotation.set(-0.04, -1.29, 0, "YXZ");
    cam.updateMatrixWorld();
  };
  v.stroll = { camera: cam, age: 1.12 };
  v.build = true;
  const frames = new Set();
  for (let q = 0; q < 4; q++) {
    c.day = q * C.quarter;
    const old = structuredClone(s);
    Q.install(v);
    east();
    const state = v.seasonal;
    v.feedback = 1;
    v.mood = 2;
    Q.advance(v, 1.57);
    const { weather, sky, live } = state;
    assert(live.visible && sky.group.visible);
    const batch = sky.group.children[0];
    const sparks = batch.geometry;
    assert(sparks.drawRange.count > 480);
    // Project the east pair from the shipyard lookout. The great sail
    // conceals the middle of this view, so the bursts should be above
    // the headland on its right, below the top edge of the picture.
    const position = sparks.getAttribute("position"),
      point = new T.Vector3();
    let eastward = 0,
      clear = 0;
    for (let i = 0; i < sparks.drawRange.count / 6; i++) {
      point.fromBufferAttribute(position, i * 4);
      if (point.x < 38 || point.y < 3 || point.z < -4 || point.z > 19) continue;
      eastward++;
      point.project(cam);
      if (point.x > 0.262 && point.x < 0.93 && point.y < 0.93 && point.y > -0.071) clear++;
    }
    assert(eastward > 160 && clear > eastward * 0.92);
    frames.add(scan(live).colour);
    assert(scan(live).draws <= 3);
    // An indexed stream reuses spare capacity. Only the current draw
    // range is rendered, irrespective of the preceding frame's density.
    const rendered = (attr) => attr.array.slice(0, weather.count * 4 * attr.itemSize);
    const fixed = rendered(weather.xyz);
    const tints = rendered(weather.rgba);
    Q.advance(v, 2.68);
    assert.notDeepEqual(rendered(weather.xyz), fixed);
    Q.advance(v, 1.57);
    assert.deepEqual(rendered(weather.xyz), fixed);
    assert.deepEqual(rendered(weather.rgba), tints);
    const bright = weather.count;
    assert(bright > 50);
    v.feedback = 0;
    Q.advance(v, 1.57);
    assert(!sky.group.visible && weather.count < bright * 0.74);
    v.feedback = 1;
    v.mood = 1;
    Q.advance(v, 1.57);
    assert(!live.visible);
    v.mood = 0;
    v.parley = { camera: cam, age: 0.5 };
    Q.advance(v, 2.3);
    assert(live.visible && !sky.group.visible);
    v.parley = null;
    v.stroll.quay = {};
    cam.position.set(1.75, 1.84, 64.3);
    cam.rotation.set(0, -1.48, 0, "YXZ");
    cam.updateMatrixWorld();
    Q.advance(v, 5.07);
    assert(live.visible && sky.group.visible);
    assert(weather.count > 50);
    for (let j = 0; j < weather.count * 4; j++) assert(Math.abs(weather.xyz.getZ(j) - 64.3) < 18);
    for (let i = 0; i < 37; i++) {
      v.stroll.age = i * 0.314;
      Q.advance(v, v.stroll.age);
      assert(sparks.drawRange.count <= sparks.index.count);
      assert(weather.count * 4 <= weather.xyz.count);
    }
    assert(scan(live).tris < 4200);
    v.stroll.quay = null;
    v.stroll.age = 1.12;
    assert.deepEqual(s, old);
  }
  assert.equal(frames.size, 4);
  const last = v.seasonal.live;
  v.stroll = null;
  Q.advance(v, 3);
  assert(!last.visible, "construction mode");
  v.build = false;
  Q.advance(v, 3);
  assert(last.visible && !v.seasonal.sky.group.visible);
  C.advance(s, 0, C.pace * c.festival);
  Q.install(v);
  assert(!v.seasonal.festival && !last.parent);
  assert(!v.seasonal.sky);
  A.release(v.scene);
});

test("the waterfront pines fill the street-level canopy in a single pass and preserve the forest seed stream", () => {
  for (const snow of [false, true]) {
    const grow = (quay) => {
      const f = new A.Form(),
        rand = A.random(883);
      A.pine(f, 0, 0, 5.33, snow, rand, 0, false, quay);
      const tree = f.bake();
      const result = { ...scan(tree), seed: rand() };
      A.release(tree);
      return result;
    };
    const field = grow(false),
      port = grow(true);
    assert.equal(port.seed, field.seed);
    assert.equal(port.draws, field.draws);
    assert(port.tris > field.tris && port.tris <= field.tris + 84);
  }
});

test("street herbs share buried, crossed roots and a local shader without changing fir tips or field materials", () => {
  const shared = A.leaf(3).material;
  const land = A.terrain(-1, true);
  const grass = land.children.filter((m) => m.material?.map === A.maps[2]);
  assert.equal(grass.length, 1);
  const { geometry, material } = grass[0];
  assert.notEqual(material, shared);
  assert.equal(material.map, shared.map);
  const snippet = "#include <map_fragment>";
  const shader = { fragmentShader: snippet };
  material.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes("vMapUv.y<.5"));
  const other = { fragmentShader: snippet };
  shared.onBeforeCompile(other);
  assert.equal(other.fragmentShader, snippet);
  function rooted(g) {
    const groups = [],
      { position: p, uv } = g.attributes;
    for (let j = 0; j < p.count; j += 4) {
      if (uv.getY(j) >= 0.5) continue;
      assert(p.getY(j) < 0 && p.getY(j + 1) < 0);
      const x = (p.getX(j) + p.getX(j + 1)) * 0.5,
        z = (p.getZ(j) + p.getZ(j + 1)) * 0.5;
      const last = groups.at(-1);
      if (!last || Math.hypot(x - last.x, z - last.z) > 0.00001) groups.push({ x, z, arms: [] });
      groups.at(-1).arms.push(Math.atan2(p.getZ(j) - z, p.getX(j) - x));
    }
    for (const { arms } of groups) {
      assert(arms.length >= 2 && arms.length <= 3);
      assert(Math.abs(Math.cos(arms[0] - arms[1])) < 0.225, "no cross leaf when seen edge-on");
    }
    return groups.length;
  }
  assert(rooted(geometry) > 250);
  const grove = A.grove(F.initial(0).buildings);
  let bushes = 0;
  grove.traverse((m) => {
    if (m.material?.map === A.maps[2]) bushes += rooted(m.geometry);
  });
  assert(bushes > 100);
  A.release(grove);
  let local = 0,
    global = 0;
  material.addEventListener("dispose", () => local++);
  const listener = () => global++;
  shared.addEventListener("dispose", listener);
  A.release(land);
  shared.removeEventListener("dispose", listener);
  assert.equal(local, 1);
  assert.equal(global, 0);
});

test("the paired fountains arc into their basins and only moving street views request droplets", () => {
  const v = scene(),
    g = v.game,
    s = g.s,
    cam = v.camera;
  assert(C.found(g));
  Q.install(v);
  v.stroll = { camera: cam, age: 2, quay: {} };
  cam.position.set(0, 1.611, 5.23);
  cam.updateMatrixWorld();
  Q.advance(v, 0.22);
  assert(!v.seasonal.spray);
  s.civic.seals = C.works[0].seals;
  s.civic.goods = C.works[0].cost.slice();
  assert(C.construct(g, 0));
  const before = structuredClone(s);
  const streets = A.traffic.streets(g);
  v.landscape.add(streets);
  const budget = scan(streets);
  assert(budget.draws <= 14 && budget.tris < 4900);
  v.feedback = 0;
  Q.advance(v, 0.419);
  assert(!v.seasonal.spray);
  v.feedback = 1;
  Q.advance(v, 0.419);
  const { spray } = v.seasonal;
  assert(spray.count >= 36 && spray.count <= 48, "faded droplets leave the draw range");
  assert.equal(scan(spray.mesh).draws, 1);
  const drawn = () => spray.xyz.array.slice(0, spray.count * 12);
  const fixed = drawn();
  Q.advance(v, 0.562);
  assert.notDeepEqual(fixed, drawn());
  Q.advance(v, 0.419);
  assert.deepEqual(fixed, drawn());
  const p = new T.Vector3();
  for (let step = 0; step < 22; step++) {
    Q.advance(v, step * 0.047);
    for (let i = 0; i < 4 * spray.count; i++) {
      p.fromBufferAttribute(spray.xyz, i);
      assert(p.y > 0.38 && p.y < 1.39, "drops remain below the finial");
      assert(Math.hypot(Math.abs(p.x) - 2.782, p.z - 3.318) < 0.657, "splash misses the water");
    }
  }
  for (const [feedback, z] of [[0, 3.4], [1, 51]]) {
    v.feedback = feedback;
    cam.position.z = z;
    Q.advance(v, 0.6633);
    assert(!spray.mesh.visible);
  }
  assert.deepEqual(s, before);
  A.release(v.scene);
});
