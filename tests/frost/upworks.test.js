"use strict";
// Street-level clearance and production roof budgets use the actual mesh.
// No game, save, animation loop, browser or renderer is needed.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.resolve(__dirname, "../..");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/alleys");
const context = vm.createContext({
  AbortController,
  console,
  Frost: F,
  FrostAlleys: A,
  FrostCivic: require("../../js/frost/civic"),
  FrostCompany: require("../../js/frost/company"),
  FrostFootways: require("../../js/frost/footways"),
  FrostNeighbors: require("../../js/frost/neighbors"),
  FrostNightfall: require("../../js/frost/nightfall"),
  document: {
    createElement: () => ({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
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
    "patina",
    "town",
    "workshop",
    "upworks",
    "guildroof",
    "automata",
    "joinery",
    "drafting",
    "seasonal",
    "siteview",
    "traffic",
    "promenade",
    "fjord",
    "depthpass",
    "vigil-city",
    "vespers",
    "view",
  ].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(root, name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const [Art, P] = vm.runInContext("[Art,FrostPromenade]", context),
  T = Art.T;

const roofs = Art.guildRoof, additions = Art.upworks, Foot = context.FrostFootways;
const homes = (level, joinery = 0, turn = 0) => F.plans.map((plan, type) => ({
  site: type, type, level,
  turn: (type + turn) % 4,
  style: type % 3,
  skin: plan.roof,
  ornament: (type + 1) % 4,
  standing: 15,
  ...(joinery ? { joinery: Array(5).fill(joinery) } : {}),
}));

function stats(root) {
  const p = new T.Vector3();
  let calls = 0, triangles = 0, low = Infinity, high = -Infinity, reach = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return;
    const g = o.geometry, vertices = g.attributes.position;
    calls++;
    triangles += (g.index?.count ?? vertices.count) / 3;
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(o.matrixWorld);
      const x = p.x - root.position.x, z = p.z - root.position.z;
      reach = Math.max(reach, x * x + z * z);
      low = Math.min(low, p.y);
      high = Math.max(high, p.y);
    }
  });
  assert(Number.isFinite(low + high + reach));
  return { calls, triangles, low, high, reach: Math.sqrt(reach) };
}

function street(buildings, enabled) {
  const view = {
    game: { s: { buildings } },
    landscape: new T.Group(),
    machines: new T.Group(),
    gate: { userData: {} },
  };
  const before = structuredClone(buildings);
  try {
    Art.guildRoof = enabled ? roofs : undefined;
    Art.upworks = enabled ? additions : undefined;
    const sizes = buildings.map((b) => {
      const house = Art.house(b);
      view.landscape.add(house);
      const shape = stats(house);
      if (house.userData.turns) view.machines.add(house.userData.turns);
      Art.automata.mount(view, house, b);
      return shape;
    });
    const cells = P.survey(view);
    const sight = [];
    for (const p of F.plots) for (const q of F.plots)
      sight.push(Foot.sight(cells, { x: p.x + 3.5, z: p.z }, { x: q.x, z: q.z + 3.5 }, 0.25));
    return { sizes, map: Buffer.from(cells), sight };
  } finally {
    Art.guildRoof = roofs;
    Art.upworks = additions;
    Art.release(view.landscape);
    Art.release(view.machines);
    assert.deepEqual(buildings, before);
  }
}

test("the 45 actual floor fixtures sit above walkers and only one rotor may animate per building", () => {
  Art.configure(false);
  const names = new Set();
  for (let level = 2; level <= 4; level++) {
    for (const b of homes(level)) {
      const t = b.type;
      const title = additions.caption(t, level);
      assert(title && !names.has(title));
      names.add(title);
      const h = (t === 0 ? 3.71 : t === 1 ? 2.533 : 2.654) + 0.583 * (level - 1);
      const f = new Art.Form();
      // The production loom already has its own working flywheel.
      if (t === 12) f.group.userData.turns = new T.Group();
      additions.improve(f, b, h);
      const parts = f.bake(), size = stats(parts);
      const id = title + " / " + t + " / " + level;
      assert(size.low > 2.24, id + " walking height " + size.low);
      assert(size.triangles > 72 && size.triangles <= 1800, id + " triangles " + size.triangles);
      assert(size.reach <= 3.811, id + " reach " + size.reach);
      const spin = parts.userData.turns;
      const active = t === 11 || t === 14 || (level >= 3 && [1, 3, 4].includes(t));
      if (t !== 12) assert.equal(!!spin, active, id);
      if (active) {
        assert.equal(stats(spin).calls, 1);
        const hub = new T.Group();
        hub.add(spin);
        hub.userData.speed = 1.532;
        const start = spin.rotation.z;
        Art.automata.advance(hub, 0.512);
        assert.notEqual(spin.rotation.z, start);
        const stop = spin.rotation.z;
        hub.userData.stopped = true;
        Art.automata.advance(hub, 2.553);
        assert.equal(spin.rotation.z, stop);
        Art.release(hub);
      }
      Art.release(parts);
      const closed = new Art.Form();
      closed.shuttered = true;
      additions.improve(closed, b, h);
      const still = closed.bake();
      assert(!still.userData.turns);
      assert(stats(still).low > 2.24);
      Art.release(still);
    }
  }
  assert.equal(names.size, 45);
  assert.equal(additions.caption(7, 1), "");
  assert.equal(additions.lift(1), 0);
  assert(additions.lift(4) > additions.lift(3));
});

test("old saves and mixed custom lots retain the exact walk map, sight lines and occupied radius", () => {
  for (const [level, custom] of [[1, 0], [4, 3]]) {
    Art.configure(level === 1);
    const buildings = homes(level, custom);
    const old = street(buildings, false);
    const town = street(buildings, true);
    assert(town.map.equals(old.map), "walkable street at level " + level);
    assert.deepEqual(town.sight, old.sight);
    for (const [i, b] of town.sizes.entries()) {
      const prev = old.sizes[i], id = i + " / " + level;
      assert(b.reach <= prev.reach + 0.028, id + " radius " + b.reach + " vs " + prev.reach);
      assert(b.calls <= prev.calls + 1, id + " draw calls " + b.calls + " vs " + prev.calls);
      assert(b.triangles <= prev.triangles + 1900, id + " triangles " + b.triangles + " vs " + prev.triangles);
      if (level > 1 || [0, 1, 3, 4, 6, 9, 12, 13, 14].includes(i)) assert.notEqual(b.triangles, prev.triangles);
      if (level === 1 && i === 2) assert.deepEqual(b, prev);
    }
  }
});


test("old-city comparison preserves scale and keeps grade-four silhouettes clear in every street view", () => {
  Art.configure(false);
  const g = new F.World(F.initial(0)), before = homes(3, 1), after = homes(4, 3);
  g.s.buildings = before;
  const view = { game: g, seasonal: { quarter: 3 } };
  const p = new T.Vector3();
  for (const b of after) {
    const q = { to: b.site, b, buildings: after, before: { links: [] }, after: { links: [] } };
    const sample = Art.siteview.section(view, q, b, false, 0);
    const old = Art.siteview.section(view, q, undefined, true, 0);
    const house = Art.house(b);
    house.position.set(0, 0, 0);
    assert.equal(sample.lots.find((v) => v.active).b.level, 4);
    assert.equal(old.lots.find((v) => v.active).b.level, 3);
    const shape = Art.drafting.profile(house);
    for (const orbit of [0, 1, 2, 3]) {
      old.orbit = sample.orbit = orbit;
      const camera = Art.siteview.vantage(sample, 1.57);
      const origin = Art.siteview.vantage(old, 1.57);
      assert(camera.projectionMatrix.equals(origin.projectionMatrix));
      assert(camera.matrixWorld.equals(origin.matrixWorld));
      let top = 0, bottom = 0;
      const matrix = camera.matrixWorld.elements;
      for (const [y, r] of shape.bands) {
        if (y < -0.1) continue;
        for (const s of [-1, 1]) {
          const d = r * s / Math.hypot(matrix[8], matrix[10]);
          const v = p.set(d * matrix[8], y, d * matrix[10]).project(camera);
          top = Math.max(top, v.y);
          bottom = Math.min(bottom, v.y);
        }
      }
      assert(top < 0.783 && bottom > -0.811, b.type + " reserved controls " + top + " / " + bottom);
      assert(top - bottom > 1.064, "readable central model " + b.type);
    }
    Art.release(house);
  }
});

test("the opening street corner follows the turned wall carrying the shields, side clock and pit crane", () => {
  for (let turn = 0; turn < 4; turn++) {
    const side = (type, level) => (4 + Art.siteview.entry({ type, level, turn }) - turn) % 4;
    assert.equal(side(6, 2), 1);
    assert.equal(side(7, 4), 1);
    assert.equal(side(4, 2), 3);
    assert.equal(side(10, 4), 0);
    assert.equal(side(0, 2), 0);
  }
});

test("a real street preview connects the smith to its proposed mine, caches only the still and releases every mesh", () => {
  Art.configure(true);
  const g = new F.World(F.initial(0));
  const quote = require("../../js/frost/plotproof").quote(g, 8, 7, 4);
  assert(quote?.here?.links.length);
  const retained = new Set();
  let draws = 0, width = 370;
  const canvas = {
    getBoundingClientRect: () => ({ width, height: 340 }),
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      clearRect() {}, drawImage() {}, save() {}, restore() {}, scale() {}, fillRect() {},
    }),
  };
  const view = {
    game: g, software: true,
    studioScene: (_, root) => {
      const scene = new T.Scene();
      scene.add(root, new T.DirectionalLight(), new T.DirectionalLight(), new T.HemisphereLight());
      return scene;
    },
    studio: { render(scene, camera) {
      assert(camera.isOrthographicCamera);
      scene.traverse((o) => {
        const mesh = o.geometry;
        if (!mesh || o.isSprite || o.userData.surfaceCopy) return;
        retained.add(mesh);
        mesh.addEventListener("dispose", () => retained.delete(mesh));
      });
      assert(retained.size > 3);
      draws++;
    } },
  };
  const paint = (now, night) => {
    const sample = Art.siteview.section(view, quote, undefined, now, 0);
    Art.siteview.draw(view, canvas, sample, night);
    assert(!retained.size);
    return sample.lots;
  };
  assert(!paint(true, false).find((p) => p.active).b);
  const proposal = paint(false, false);
  assert.equal(proposal.find((p) => p.linked).b.type, 1);
  assert.equal(proposal.find((p) => p.active).b.type, 4);
  paint(false, false);
  assert.equal(draws, 2);
  paint(false, true);
  width = 421;
  paint(false, true);
  assert.equal(draws, 4);
  assert.equal(g.s.buildings.length, 3);
});

test("working attachments pack into the original watch walls without opening a lane over a hero", () => {
  Art.configure(true);
  const buildings = homes(4, 3, 1);
  const vigil = { chapter: 1, rank: 2, night: 1, map: A.make(buildings) };
  const game = { zone: 8, s: { buildings }, vigil };
  const stage = Art.vigilCity.scene(game);
  const slots = stage.children.filter((o) => o.name === "vigil-house");
  assert.equal(slots.length, buildings.length);
  stage.updateMatrixWorld(true);
  const p = new T.Vector3();
  for (const roof of slots) {
    const b = buildings[roof.userData.site], wall = A.block(b);
    const P = roof.geometry.attributes.position;
    for (let j = 0; j < P.count; j++) {
      const { x, y, z } = p.fromBufferAttribute(P, j).applyMatrix4(roof.matrixWorld);
      const edge = wall.r + (y > 2.186 ? 0.191 : 0);
      if (Math.abs(x - wall.x) > edge || Math.abs(z - wall.z) > edge)
        assert.fail("watch lane obstructed by " + b.type + " at " + [x, y, z].join("/"));
    }
  }
  Art.release(stage);
});

test("the two market canopies meet their shared gutter without crossing each other", () => {
  const roof = Art.guildRoof;
  for (const direction of [-1, 1]) {
    const x = 1.221 * direction;
    for (let i = 0; i < 16; i++) {
      const span = 1.56 * Math.sin(i * Math.PI / 8);
      const rib = roof.marketRib(x, span);
      const inward = direction * span < -1;
      if (!inward) assert.equal(rib, span);
      for (const k of [0, 0.333, 0.635, 0.909, 1]) {
        const edge = direction * (x + k * rib);
        assert(edge >= 0.073);
        if (inward && k === 1) assert(edge <= 0.137);
      }
    }
  }
});

// Collect the real 2D plaque outlines, including the vacant diamonds.
// Canvas text width is conservatively one em per Chinese character.
function signboard() {
  const plaques = [];
  let x = 0, y = 0, edges = [];
  function vertex(dx, dy) {
    edges.push([x + dx, y + dy]);
  }
  const ink = {
    save() { x = y = 0; },
    translate(u, v) { x += u; y += v; },
    measureText(value) { return { width: parseFloat(this.font.slice(5)) * value.length }; },
    beginPath() { edges = []; },
    moveTo: vertex,
    lineTo: vertex,
    closePath() { plaques.push(edges); },
    clearRect() {}, fillRect() {}, stroke() {}, fill() {}, arc() {},
    restore() {}, roundRect() {}, fillText() {},
  };
  return { plaques, ink };
}

test("the last production street clears PC planning controls and every label selects its own lot", () => {
  const screen = require("../../js/frost/viewport");
  const View = vm.runInContext("FrostView", context);
  context.FrostFX = { contact: { camera: (v) => v.focus } };
  const sizes = [
    [960, 600], [1024, 640], [1280, 720], [1280, 1024], [1366, 768],
    [1600, 900], [1920, 1080], [3440, 1440], [3840, 2160],
  ];
  const lots = F.plots.map((p, site) => ({ site, type: site ? 14 : 0, level: 4 }));
  for (const [width, height] of sizes) for (const partial of [false, true]) {
    const { w, h, scale } = screen.fit(width, height);
    const { plaques, ink } = signboard();
    const buildings = partial ? lots.filter((b) => b.site % 2 === 0) : lots;
    const game = { town: true, hall: 4, s: { buildings, zoom: 1 }, enemies: [], h: { x: 0, z: 0 } };
    const v = Object.assign(Object.create(View.prototype), {
      game, w, h, uiScale: scale, ctx: ink, selected: 15, build: true, focus: { x: 0, z: 1 },
      scene: { fog: {} }, camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 200),
      cast: new T.Raycaster(), floor: new T.Plane(new T.Vector3(0, 1, 0), 0),
    });
    v.cameraStep(1);
    v.labels(0);
    assert.equal(plaques.length, lots.length);
    for (const [site, outline] of plaques.entries()) {
      const mark = width + "×" + height + " / " + site;
      const vacancy = partial && site % 2;
      assert.equal(outline.length, vacancy ? 4 : 6);
      for (const [x, y] of outline) {
        assert(y <= h - 58 && y >= 60, mark + " control band " + y);
        assert.equal(v.siteAt(x, y), site, mark + " hit at " + [x, y]);
      }
    }
  }
});
