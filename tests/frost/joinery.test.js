"use strict";
// The actual town, its first-person collision grid and the night shelter
// assembler run here without a WebGL context or a campaign save.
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
    "traffic",
    "promenade",
    "fjord",
    "depthpass",
    "vigil-city",
  ].map((n) => "js/frost/" + n),
]) {
  const file = path.resolve(root, name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const [Art, P] = vm.runInContext("[Art,FrostPromenade]", context),
  T = Art.T;
const homes = Array.from({ length: 15 }, (_, type) => ({
  site: type,
  type,
  level: 1 + ((type * 2) % 3),
  style: type % 3,
  turn: type % 4,
  skin: (type + 1) % 4,
  ornament: type === 10 ? 1 : (type + 1) % 4,
  standing: 5,
}));
function cost(house) {
  let calls = 0,
    triangles = 0;
  house.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return;
    calls++;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    assert.ok(Number.isFinite(o.geometry.boundingBox.max.length()));
  });
  return { calls, triangles };
}
function footprint(buildings) {
  const before = JSON.stringify(buildings);
  const view = {
    game: { s: { buildings } },
    landscape: new T.Group(),
    gate: { userData: {} },
    machines: new T.Group(),
  };
  try {
    const budget = buildings.map((b) => {
      const house = Art.house(b);
      view.landscape.add(house);
      const summary = cost(house);
      if (house.userData.turns) house.userData.turns.removeFromParent();
      Art.automata.mount(view, house, b);
      return summary;
    });
    return { budget, map: Buffer.from(P.survey(view)) };
  } finally {
    Art.release(view.landscape);
    Art.release(view.machines);
    assert.equal(JSON.stringify(buildings), before);
  }
}
test("all three fittings on all fifteen trades leave the first-person map unchanged", () => {
  Art.configure(true);
  const original = footprint(homes);
  for (let recipe = 1; recipe <= 3; recipe++) {
    const next = footprint(homes.map((b) => ({ ...b, joinery: Array(5).fill(recipe) })));
    assert.ok(original.map.equals(next.map), "no additional blocked cell for finish " + recipe);
    for (let i = 0; i < homes.length; i++) {
      const delta = next.budget[i].triangles - original.budget[i].triangles;
      assert.ok(delta !== 0 && delta <= 1500, "triangle delta " + delta + " in trade " + i);
      const draws = next.budget[i].calls - original.budget[i].calls;
      assert.ok(draws <= (recipe === 3 ? (i === 10 ? 3 : 1) : 0), "draw budget of trade " + i);
    }
  }
});
test("each trade has an operating roof sign, closed trades freeze it, shutters stow it", () => {
  Art.configure(false);
  assert.equal(new Set(Art.automata.names).size, homes.length);
  for (const plan of homes) {
    const b = { ...plan, joinery: [3, 2, 1, 3, 2] };
    const house = Art.house(b),
      view = { machines: new T.Group() };
    const sign = house.userData.clockwork;
    assert.equal(sign.parent, house);
    house.updateMatrixWorld(true);
    const origin = sign.matrixWorld.clone();
    Art.automata.mount(view, house, { ...b, priority: 0 });
    assert.equal(view.machines.children.length, 0);
    Art.automata.mount(view, house, b);
    Art.automata.mount(view, house, b);
    assert.equal(view.machines.children.length, 1);
    const hub = view.machines.children[0];
    assert.equal(hub.userData.site, b.site);
    hub.updateMatrixWorld(true);
    assert.ok(origin.equals(sign.matrixWorld), "rotated house keeps its bearing");
    let changed = false;
    for (let i = 0; i < 68; i++) {
      Art.automata.advance(hub, i / 11);
      hub.updateMatrixWorld(true);
      changed ||= !origin.equals(sign.matrixWorld);
      assert.ok(Number.isFinite(sign.matrixWorld.determinant()));
    }
    assert.ok(changed, Art.automata.names[b.type]);
    hub.userData.stopped = true;
    const stopped = sign.matrixWorld.clone();
    Art.automata.advance(hub, 73.12);
    hub.updateMatrixWorld(true);
    assert.ok(stopped.equals(sign.matrixWorld));
    const shelter = Art.house(b, { shuttered: true });
    assert.equal(shelter.userData.clockwork, undefined);
    assert.equal(shelter.getObjectByName("trade-sign"), undefined);
    Art.release(house);
    Art.release(view.machines);
    Art.release(shelter);
  }
  const hub = new T.Group();
  hub.add(new T.Group());
  hub.userData.speed = 0.491;
  Art.automata.advance(hub, 2);
  assert.equal(hub.children[0].rotation.z, 0.633 + 2 * 0.491);
});
test("custom shelters stay within the real alley collision bounds and invalidate only edited caches", () => {
  Art.configure(true);
  const buildings = homes.map((b) => ({ ...b, joinery: [1 + (b.type % 3), 3, 2, 1, 2] }));
  const game = {
    zone: 8,
    s: { buildings },
    vigil: { chapter: 1, rank: 2, night: 1, map: A.make(buildings) },
  };
  const scene = () => Art.vigilCity.scene(game);
  const first = scene(),
    roofs = first.children.filter((o) => o.name === "vigil-house");
  assert.equal(roofs.length, buildings.length);
  first.updateMatrixWorld(true);
  const p = new T.Vector3();
  for (const roof of roofs) {
    const b = buildings[roof.userData.site],
      wall = A.block(b),
      vertices = roof.geometry.attributes.position;
    let height = 0;
    for (let j = 0; j < vertices.count; j++) {
      p.fromBufferAttribute(vertices, j).applyMatrix4(roof.matrixWorld);
      const r = wall.r + (p.y > 2.186 ? 0.191 : 0);
      if (Math.abs(p.x - wall.x) > r || Math.abs(p.z - wall.z) > r) assert.fail("alley blocked by " + b.type);
      height = Math.max(height, p.y);
    }
    assert.ok(height > 2.5);
  }
  buildings[0].joinery[0] = 3;
  const next = scene();
  for (const prior of roofs) {
    const fresh = next.children.find(
      (o) => o.userData.site === prior.userData.site && o.name === "vigil-house",
    );
    const same = fresh.geometry.attributes.position.array === prior.geometry.attributes.position.array;
    assert.equal(same, prior.userData.site !== 0);
  }
  Art.release(first);
  Art.release(next);
});

test("low front elevations frame the full movement of the rising hammer, ore skip and oven peel", () => {
  const D = Art.drafting;
  const point = new T.Vector3();
  for (const type of [1, 4, 9])
    for (const level of [1, 2, 4]) {
      const b = { ...homes[type], level, style: 0, ornament: 3, turn: 0, joinery: [3, 3, 3, 3, 3] };
      const h = Art.house(b);
      h.position.set(0, 0, 0);
      h.rotation.y = 0;
      const sign = h.userData.clockwork;
      sign.userData.animate(0.19);
      h.updateMatrixWorld(true);
      const matrix = sign.matrixWorld.clone();
      const shape = D.profile(h);
      assert(sign.matrixWorld.equals(matrix), "the preview preserves its mechanical phase");
      const pitch = 0.046;
      const frame = D.frame(shape, { ...D.lens(), pitch }, 1.732);
      let highest = -Infinity;
      for (let n = 0; n < 78; n++) {
        sign.userData.animate(n / 30);
        sign.updateMatrixWorld(true);
        sign.traverse((o) => {
          if (!o.isMesh) return;
          const a = o.geometry.attributes.position;
          for (let j = 0; j < a.count; j++) {
            point.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld);
            // A radial bound covers every possible angle in the turntable.
            const top = point.y * Math.cos(pitch) + Math.hypot(point.x, point.z) * Math.sin(pitch);
            highest = Math.max(highest, top);
          }
        });
      }
      assert(highest + 0.1 < frame.top, "leave a full guard band above " + Art.automata.names[type]);
      Art.release(h);
    }
});
test("all 48 split standards keep the plain battle pole's footprint and its draw budget", () => {
  const Q = require("../../js/frost/company"),
    a = Q.initial();
  a.pennants.fill(5);
  a.weave = { pairs: 63, ties: [0, 0, 0, 0] };
  for (let i = 0; i < 4; i++) {
    a.banner = i;
    const plain = Art.traffic.standard(a);
    const ref = cost(plain),
      box = new T.Box3().setFromObject(plain);
    for (let code = 1; code <= 16; code++) {
      a.weave.ties[i] = code;
      if (!Q.fitting(a)) continue;
      const flag = Art.traffic.standard(a);
      const current = cost(flag),
        bounds = new T.Box3().setFromObject(flag);
      assert.equal(current.calls, ref.calls);
      assert(current.triangles < ref.triangles + 890);
      assert(bounds.max.distanceTo(box.max) < 0.02 && bounds.min.distanceTo(box.min) < 0.02);
      Art.release(flag);
    }
    Art.release(plain);
  }
});

test("the standard's hem and braids move in wind while its cuff, sockets and shaft stay fixed", () => {
  const a = require("../../js/frost/company").initial();
  a.banner = 2;
  a.pennants.fill(5);
  a.weave = { pairs: 63, ties: [0, 0, 7, 0] };
  for (const software of [true, false]) {
    Art.configure(software);
    const flag = Art.traffic.standard(a);
    const meshes = flag.children.filter((o) => o.isMesh && !o.material.transparent);
    const read = () => meshes.map((o) => o.geometry.attributes.position.array.slice());
    const base = read();
    const { wind } = flag.userData;
    wind(1.32);
    const sample = read();
    let hem = 0,
      turned = 0;
    const seam = new Map();
    for (const [k, mesh] of meshes.entries()) {
      const rest = base[k],
        moved = sample[k],
        { normal } = mesh.geometry.attributes;
      for (let j = 0; j < moved.length; j += 3) {
        const x = rest[j],
          y = rest[j + 1],
          z = rest[j + 2];
        const dx = moved[j] - x,
          dy = moved[j + 1] - y,
          dz = moved[j + 2] - z;
        const d = Math.hypot(dx, dy, dz);
        assert(d < 0.25 && Math.abs(dx) < 0.12 && dz >= -0.01);
        const length = Math.hypot(normal.array[j], normal.array[j + 1], normal.array[j + 2]);
        assert(length > 0.8 && length < 1.22);
        if (y >= 2.8 || y < 0.94 || x * x + z * z < 0.049 ** 2) assert.equal(d, 0);
        if (y < 1.29 && d > 0.1) hem++;
        if (d > 0) {
          const key = x.toFixed(4) + "/" + y.toFixed(4);
          if (seam.has(key)) {
            assert(Math.abs(seam.get(key) - dz) < 0.0001);
            turned++;
          } else seam.set(key, dz);
        }
      }
    }
    assert(hem > 200 && turned > 400);
    wind(84.5);
    assert.notDeepEqual(read()[0], sample[0]);
    wind(1.32);
    assert.deepEqual(read(), sample);
    wind(NaN);
    assert.deepEqual(read(), sample);
    Art.release(flag);
  }
});

test("embroidered emblems stay above the cloth, even where the handle crosses folds", () => {
  Art.configure(true);
  const Q = require("../../js/frost/company"),
    a = Q.initial();
  a.pennants.fill(5);
  a.weave = { pairs: 63, ties: [0, 0, 0, 0] };
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1));
  for (let id = 0; id < 4; id++)
    for (const mixed of [false, true]) {
      a.banner = id;
      a.weave.ties[id] = mixed ? Q.tie((id + 1) % 4, 2) : 0;
      const flag = Art.traffic.standard(a);
      flag.userData.wind(0.13 + id * 0.76);
      flag.updateMatrixWorld(true);
      const cloth = flag.children.find((o) => o.isMesh && o.material.map);
      const trim = flag.children.find((o) => o.isMesh && o.material.isMeshPhongMaterial);
      const index = trim.geometry.index.array,
        p = trim.geometry.attributes.position;
      const used = new Uint8Array(p.count);
      for (const k of index) used[k]++;
      let badges = 0;
      for (let i = 0; i < index.length; i += 3) {
        const start = index[i],
          middle = index[i + 1],
          end = index[i + 2];
        // Flat metal appliqués are separate triangular faces. Ignore the
        // rounded shaft, seam studs and volumetric gold binding.
        if (used[start] !== 1 || used[middle] !== 1 || used[end] !== 1) continue;
        const centroid = (attr) => (attr.call(p, start) + attr.call(p, middle) + attr.call(p, end)) / 3;
        const x = centroid(p.getX),
          y = centroid(p.getY),
          z = centroid(p.getZ);
        if (y < 1.34 || y > 2.82 || (mixed && Math.abs(x - Q.fitting(a).seam * 0.053) < 0.106)) continue;
        ray.ray.origin.set(x, y, 1);
        const back = ray.intersectObject(cloth, false)[0];
        assert(
          back && z > back.point.z + 0.009 && z < back.point.z + 0.043,
          "inlaid at " + [id, mixed, x, y],
        );
        badges++;
      }
      assert(badges > 45);
      Art.release(flag);
    }
});

test("all three freestanding shop banners stay on the turntable, clear of the walking lane", () => {
  Art.configure(true);
  for (const type of [8, 10, 11]) {
    const b = { ...homes[type], level: 1, style: 0, ornament: 3, joinery: [3, 1, 3, 2, 1] };
    const house = Art.house(b);
    if (house.userData.turns) house.userData.turns.removeFromParent();
    house.updateMatrixWorld(true);
    const box = new T.Box3();
    for (const mesh of house.children)
      if (mesh.isMesh && !mesh.material.transparent) box.expandByObject(mesh, true);
    assert(box.min.y > -0.29, "a buried decoration would hang out below the " + type + " preview");
    Art.release(house);
  }
});
test("a folded or lowered party marker never changes the street map", () => {
  const Q = require("../../js/frost/company"),
    a = Q.initial();
  a.banner = 1;
  a.pennants.fill(5);
  a.weave = { pairs: 63, ties: [0, Q.tie(0, 3), 0, 0] };
  const standard = Art.traffic.standard(a);
  standard.position.set(0.933, 0.065, -3.295);
  standard.rotation.y = 0.285;
  const view = { standard, game: { s: { buildings: [] } }, landscape: new T.Group(), gate: { userData: {} } };
  const reference = P.survey(view);
  const roads = require("../../js/frost/footways");
  assert(!roads.clear(reference, 0.933, -3.295));
  assert(roads.clear(reference, -0.49, -3.295));
  for (const scale of [0.047, 0.442, 1]) {
    standard.scale.setScalar(scale);
    standard.userData.wind(3.113 * scale);
    assert.deepEqual(P.survey(view), reference);
    assert.equal(standard.scale.y, scale);
  }
  Art.release(standard);
});

test("one shared atlas dresses panes, ironwork and sewn canvas without new draws or material leaks", () => {
  const boards = Art.tile(0).material,
    iron = Art.alloy(0).material,
    glow = Art.lit(0).material;
  const shared = [boards, iron, glow, boards.map];
  const released = new Set(),
    watch = (event) => released.add(event.target);
  const original = shared.map((m) => m.onBeforeCompile);
  const programs = new Set();
  for (const m of shared) m.addEventListener("dispose", watch);
  try {
    for (const software of [false, true]) {
      Art.configure(software);
      const f = new Art.Form();
      Art.flag(f, 0, 0, 3.7);
      Art.lantern(f, 2, 0, 2.23);
      const expected = new Set(f.parts.keys()).size;
      const group = Art.patina.bake(f, true);
      const meshes = group.children.filter((o) => o.isMesh);
      assert.equal(meshes.length, expected);
      assert.equal(meshes.filter((o) => !o.material.transparent).length, 3);
      for (const { geometry, material } of meshes) {
        if (material.transparent) continue;
        assert(!shared.includes(material));
        const name = material.isMeshStandardMaterial
          ? "standard"
          : material.isMeshBasicMaterial
            ? "basic"
            : "phong";
        const stage = { ...T.ShaderLib[name], uniforms: {} };
        material.onBeforeCompile(stage);
        programs.add(material.customProgramCacheKey());
        const { position, sails, pane } = geometry.attributes;
        assert(!geometry.userData.polish, "the sparse paint marks were packed and released");
        assert(position.array.every(Number.isFinite));
        if (name === "standard") {
          assert.equal(material.map, boards.map);
          assert.equal(sails.count, position.count);
          assert(sails.array.some(Boolean));
          assert.match(stage.fragmentShader, /dockCover/);
          assert.match(stage.vertexShader, /attribute float sails/);
        } else if (name === "basic") {
          assert.equal(pane.count, position.count);
          assert(pane.array.every(Number.isFinite));
          assert.match(stage.vertexShader, /attribute vec2 pane/);
          assert.match(stage.fragmentShader, /interior/);
        } else {
          assert(material.shininess >= 30, "watch shelters recognise the iron");
          assert.equal(stage.uniforms.smithScale.value, boards.map);
          assert.match(stage.fragmentShader, /casting/);
          assert.match(stage.fragmentShader, /reflected/);
        }
        material.addEventListener("dispose", watch);
      }
      Art.release(group);
      assert(meshes.every((o) => o.material.transparent || released.has(o.material)));
    }
    assert.equal(programs.size, 3);
    assert(!shared.some((m) => released.has(m)));
    assert.deepEqual(
      shared.map((m) => m.onBeforeCompile),
      original,
    );
  } finally {
    for (const m of shared) m.removeEventListener("dispose", watch);
    Art.configure(true);
  }
});
