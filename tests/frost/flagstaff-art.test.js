"use strict";
// Street clearances and flag geometry use production math in metres. The
// real embroidered cloth and controls are covered by flagstaff-browser.js.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model"),
  S = require("../../js/frost/flagstaff");
const createElement = () => ({
  getContext: () =>
    new Proxy(
      {
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (o, k) => o[k] ?? (() => {}) }
    ),
});
const ctx = vm.createContext({
  console,
  AbortController,
  document: { createElement },
  Path2D: class {},
  Frost: F,
  FrostFlagstaff: S,
  FrostCivic: require("../../js/frost/civic"),
  FrostWatch: require("../../js/frost/watch"),
  FrostCanto: require("../../js/frost/canto"),
});
const parts = [
  "daylight",
  "art",
  "contours",
  "smith",
  "patina",
  "town",
  "workshop",
  "patrol",
  "traffic",
  "land",
  "rorqual",
  "lampwork",
  "vespers",
  "falcon",
  "courier-art",
  "flagstaff-art",
];
for (const src of ["vendor/three-180.min", ...parts.map((part) => "js/frost/" + part)]) {
  const file = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const { Art, T, A } = vm.runInContext("({Art, T: Art.T, A: FrostFlagstaffArt})", ctx);

function town() {
  const s = F.initial(Date.now());
  s.moot.wins = [1, 1, 1];
  s.moot.best = [3, 2, 3];
  return {
    game: { town: true, s, h: { x: 0, z: 0 } },
    scene: new T.Scene(),
    gl: { shadowMap: {} },
    t: 0,
    feedback: 1,
  };
}

test("all cuts stay sewn to the crossbar as elemental flags billow above the capture circle", () => {
  const { s } = town().game;
  for (let cut = 0; cut < S.styles.cut.length; cut++) {
    for (const school of [-1, 0, 1, 2]) {
      Object.assign(s.flagstaff, { level: 1, metal: cut % 3, cut });
      const saved = structuredClone(s.flagstaff);
      const group = A.banner(s, school);
      const b = new T.Box3().setFromObject(group, true);
      assert(Math.abs(b.min.y) < 1e-5 && Math.abs(b.max.y - 2.8) < 1e-5);
      assert(Math.max(Math.abs(b.min.x), b.max.x) < 0.67);
      const cloth = group.getObjectByName("Hunt cloth");
      const { position, uv, normal } = cloth.geometry.attributes;
      const before = position.array.slice();
      group.userData.wind(1.74);
      const version = position.version;
      group.userData.wind(1.74);
      assert.equal(position.version, version);
      let travel = 0;
      for (let i = 0; i < position.count; i++) {
        assert(position.getY(i) + cloth.position.y >= 1.1);
        for (let k = 3 * i; k < 3 * i + 3; k++) {
          const delta = Math.abs(position.array[k] - before[k]);
          if (uv.getY(i) === 1) assert.equal(delta, 0);
          travel = Math.max(travel, delta);
        }
      }
      assert(travel > 0.035 && travel < 0.18 && normal.array.every(Number.isFinite));
      let released = 0;
      cloth.material.map.addEventListener("dispose", () => released++);
      Art.release(group);
      assert.equal(released, 1);
      assert.deepEqual(s.flagstaff, saved);
    }
  }
});

test("only visible changes rebake the dais, folded and hidden versions take no clicks", () => {
  const v = town(),
    s = v.game.s;
  const { x, z } = A.site;
  v.w = 960;
  v.h = 600;
  v.camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 50);
  v.camera.position.set(x, 7, z + 9);
  v.camera.lookAt(x, 0.337, z);
  v.camera.updateMatrixWorld(true);
  A.install(v);
  const hit = () => A.hit(v, 480, 300);
  assert(hit());
  assert(!A.hit(v, 30, 30));
  s.flagstaff.level = 3;
  A.step(v);
  const old = v.flagstaff;
  s.moot.wins[0]++;
  s.moot.marks++;
  A.step(v);
  assert(v.flagstaff === old);
  s.moot.best[1]++;
  A.step(v);
  assert(old.parent === null && old !== v.flagstaff && v.scene.children.length === 1);
  v.game.h = { x, z: z - 2 };
  v.t += 0.1;
  A.step(v);
  assert(v.flagstaff.scale.x < 0.1 && !hit());
  v.game.h = { x: 0, z: 0 };
  v.t += 0.1;
  A.step(v);
  assert(hit());
  v.build = true;
  assert(!hit());
  v.build = false;
  v.game.town = false;
  assert(!hit());
  v.game.town = true;
  s.flagstaff = S.initial(true);
  A.step(v);
  assert(!hit() && !v.flagstaff && !v.scene.children.length);
});

test("full display fits between lamp and fountain and keeps the southern wagon turn clear", () => {
  const v = town();
  const { x, z } = A.site;
  const p = new T.Vector3(),
    bounds = new T.Box3();
  let radius = 0;
  for (let level = 0; level < 4; level++) {
    for (let frame = 0; frame < 3; frame++) {
      Object.assign(v.game.s.flagstaff, { level, frame, base: frame, metal: frame });
      A.install(v);
      let calls = 0,
        triangles = 0;
      v.flagstaff.updateMatrixWorld(true);
      v.flagstaff.traverse((mesh) => {
        if (!mesh.isMesh) return;
        calls++;
        const points = mesh.geometry.attributes.position;
        triangles += (mesh.geometry.index?.count ?? points.count) / 3;
        if (mesh.material.transparent) return;
        for (let i = 0; i < points.count; i++) {
          p.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld);
          bounds.expandByPoint(p);
          if (p.y < 1.7) radius = Math.max(radius, Math.hypot(p.x - x, p.z - z));
        }
      });
      assert(calls <= 7 && triangles < 10000);
    }
  }
  Art.release(v.flagstaff);
  assert(bounds.min.y <= 0 && bounds.max.y < 3);
  assert(bounds.min.z > 3.318 + 0.882 && bounds.max.z < 5.51 - 0.245);
  assert(bounds.min.x > 1.441 + 0.347);
  assert(radius > 0.6);
  // Include both the axle with tread, and the longer, narrower cart bed.
  const turns = [
    [3, 4, 8],
    [4, 8],
    [8, 4, 3],
    [5, 3, 4, 8],
    [6, 4, 8],
  ];
  for (const [i, nodes] of turns.entries()) {
    const group = new T.Group(),
      probe = {};
    Art.traffic.journey(group, { nodes, kind: "food" }, i);
    const haul = group.userData.haul;
    for (let t = 0; t < haul.cycle; t += 0.02) {
      haul.probe(t, probe);
      const dx = x - probe.x1,
        dz = z - probe.z1;
      const X = Math.abs(dx * probe.cos - dz * probe.sin),
        Z = dx * probe.sin + dz * probe.cos;
      const axle = Math.hypot(Math.max(0, X - 0.495), Math.max(0, Math.abs(Z - 0.012) - 0.333));
      const bed = Math.hypot(Math.max(0, X - 0.382), Math.max(0, Math.abs(Z + 0.07) - 0.52));
      const driver = Math.hypot(x - probe.x, z - probe.z) - 0.352;
      assert(Math.min(axle, bed, driver) > radius + 0.04);
    }
    Art.release(group);
  }
});

test("raising a standard keeps the old lamp feet, moves one lens, its whale and the wet reflection", () => {
  const v = town(),
    { s } = v.game;
  let stamps = 0;
  v.stampHarbor = () => stamps++;
  v.landscape = new T.Group();
  v.lamps = [];
  const terrain = Art.terrain(-1, true);
  v.water = terrain.userData.water;
  const ground = terrain.children.find((o) => o.userData.pasture);
  const shader = { uniforms: {}, fragmentShader: "#include <opaque_fragment>" };
  ground.material.onBeforeCompile(shader);
  const reflected = shader.uniforms.eastLamp.value;
  assert.equal(reflected, v.water.eastLamp);
  const original = [2.83, 5.51];
  const geometry = (filter) => {
    const row = [];
    v.portLights.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (filter(x, y, z, o.material)) row.push(x, y, z);
      }
    });
    return row;
  };
  const retained = (x, y, z, material) => material !== Art.spill && (x < 0 || z < 0 || y < 0.8);
  const oldLens = (x, y, z) => y > 2.3 && Math.hypot(x - original[0], z - original[1]) < 0.24;
  const movedLens = (x, y, z) => y > 2.3 && Math.hypot(x - reflected.x, z - reflected.y) < 0.24;
  s.flagstaff = S.initial(true);
  Art.lampwork.install(v);
  const old = v.portLights,
    feet = geometry(retained),
    head = geometry(oldLens);
  assert(head.length > 100 && feet.length > head.length * 3);
  assert.deepEqual([...reflected.toArray()], original);
  s.flagstaff.hidden = false;
  A.install(v);
  assert(v.portLights === old);
  assert.equal(stamps, 0);
  s.flagstaff.level = 1;
  A.step(v);
  const lamp = v.portLights;
  assert(old.parent === null && old !== lamp);
  assert.equal(stamps, 1);
  assert(reflected.x > 3.8 && reflected.y < original[1]);
  assert.deepEqual(geometry(retained), feet);
  const pool = geometry((x, y, z, material) => material === Art.spill && x > 0 && z > 0);
  assert.equal(pool.length, 12);
  assert(Math.abs((pool[0] + pool[6]) / 2 - reflected.x) < 1e-5);
  assert(Math.abs((pool[2] + pool[8]) / 2 - reflected.y) < 1e-5);
  assert.equal(geometry(oldLens).length, 0);
  const moved = geometry(movedLens);
  assert.equal(moved.length, head.length);
  const shift = [reflected.x - original[0], 0, reflected.y - original[1]];
  for (let i = 0; i < moved.length; i++) assert(Math.abs(moved[i] - head[i] - shift[i % 3]) < 1e-5);
  s.flagstaff.level = 2;
  A.step(v);
  assert(v.portLights === lamp);
  assert.equal(stamps, 1);
  s.canto.lamp = 1;
  Art.lampwork.install(v);
  const whale = geometry((x, y, z) => x > 0 && z > 0 && y > 3);
  assert(whale.length > 300 && whale.every((n, i) => i % 3 || n > 3.25));
  const orb = v.portLights.children.find(
    (o) => o.isSprite && o.position.x === reflected.x && o.position.y === 2.49
  );
  assert(orb && Math.abs(orb.position.z - reflected.y - 0.169) < 1e-5);
  s.canto.lamp = 0;
  s.flagstaff = S.initial(true);
  A.step(v);
  assert.equal(stamps, 2);
  assert.deepEqual([...reflected.toArray()], original);
  assert.deepEqual(geometry(oldLens), head);
  assert.deepEqual(geometry(retained), feet);
  assert.equal(v.landscape.children.length, 1);
  Art.release(v.portLights);
  Art.release(terrain);
});

function quay(v, w = 960, h = 600) {
  const { rise, run } = Art.vespers.quay;
  const dy = Art.vespers.townHeight / 2,
    dx = (dy * w) / h;
  v.w = w;
  v.h = h;
  v.camera = new T.OrthographicCamera(-dx, dx, dy, -dy, 0.1, 110);
  v.camera.position.set(0, rise, run);
  v.camera.lookAt(0, 0.77, 0);
  v.camera.updateMatrixWorld(true);
}

test("the letter is pickable on either rail and yields to the tailor, streets and the passing hero", () => {
  const v = town(),
    s = v.game.s;
  const draw = (t) => {
    v.t = 931.4 + t;
    A.step(v);
  };
  quay(v);
  draw(0);
  const bird = v.flagstaff.userData.courier;
  assert(bird.visible && bird.userData.perched && bird.getObjectByName("Invitation"));
  assert(A.courier(v, 587, 388));
  assert(A.hit(v, 593, 434) && !A.courier(v, 593, 434));
  const p = bird.userData.hitSurface.geom.attributes.position;
  const nest = bird.position.clone();
  draw(8.64);
  const wings = p.array.slice(),
    up = bird.position.clone(),
    version = p.version;
  assert(!bird.userData.perched && bird.visible && up.y > nest.y + 0.68);
  draw(8.64);
  assert.equal(p.version, version);
  draw(9.12);
  assert(!A.courier(v, 532, 221) && !A.hit(v, 532, 221));
  draw(12.6);
  assert(!bird.visible && !A.courier(v, 587, 388));
  draw(17.72);
  assert(bird.visible && !bird.userData.perched && !A.courier(v, 570, 351));
  draw(18.1);
  assert(bird.position.equals(nest) && A.courier(v, 587, 388));
  draw(8.64);
  assert.deepEqual(p.array, wings);
  assert(bird.position.equals(up));
  for (const mode of ["build", "stroll", "feedback"]) {
    const old = v[mode];
    v[mode] = mode === "feedback" ? 0 : true;
    draw(10);
    assert(bird.position.equals(nest) && bird.userData.perched);
    assert.equal(A.courier(v, 587, 388), mode === "feedback");
    v[mode] = old;
  }
  let disposed = 0;
  bird.userData.hitSurface.geom.addEventListener("dispose", () => disposed++);
  s.flagstaff.level = 3;
  draw(26);
  assert.equal(disposed, 1);
  assert(A.courier(v, 581, 366));
  quay(v, 1440, 900);
  assert(A.hit(v, 889, 567) && !A.courier(v, 889, 567));
  quay(v);
  const { x, z } = A.site;
  v.game.h = { x, z: z - 2 };
  draw(26.2);
  assert(v.flagstaff.scale.x < 0.1 && !A.courier(v, 581, 366));
  s.flagstaff = S.initial(true);
  draw(27);
  assert(!v.flagstaff && !A.courier(v, 581, 366));
});

test("the arrival and departure clear the cloth, mast, and both positions of the whale lantern", () => {
  const q = new T.Vector3();
  for (const level of [0, 3]) {
    const v = town();
    Object.assign(v.game.s.flagstaff, { level, frame: 2, base: 2 });
    A.install(v);
    const root = v.flagstaff,
      bird = root.userData.courier;
    const p = bird.userData.hitSurface.geom.attributes.position;
    const [lampX, lampZ] = level ? [3.964, 5.083] : [2.83, 5.51];
    let gap = Infinity,
      spread = 0;
    for (const t0 of [8.08, 16.72]) {
      for (let i = 0; i <= 96; i++) {
        v.t = t0 + i / 60;
        A.step(v);
        root.updateMatrixWorld(true);
        assert(bird.visible);
        let left = Infinity,
          right = -Infinity;
        for (let j = 0; j < p.count; j++) {
          q.fromBufferAttribute(p, j);
          left = Math.min(left, q.x);
          right = Math.max(right, q.x);
          const { x, y, z } = q.applyMatrix4(bird.matrix);
          if (level) {
            gap = Math.min(
              gap,
              Math.max(y - 2.717, 1.496 - y, Math.abs(x) - 0.524, z - 0.18, -0.044 - z),
              Math.max(y - 3.154, Math.abs(x) - 0.131, z + 0.092, -0.313 - z),
              Math.max(y - 2.99, Math.abs(Math.abs(x) - 0.668) - 0.118, z - 0.18, -0.199 - z)
            );
          } else {
            gap = Math.min(
              gap,
              Math.max(y - 1.393, Math.abs(x) - 0.064, z + 0.042, -0.156 - z),
              Math.max(y - 1.245, 0.927 - y, Math.abs(x) - 0.468, z + 0.028, -0.119 - z)
            );
          }
          q.applyMatrix4(root.matrixWorld);
          if (q.y < 3.714) gap = Math.min(gap, Math.hypot(q.x - lampX, q.z - lampZ) - 0.509);
        }
        spread = Math.max(spread, right - left);
      }
    }
    assert(spread > 1.8 && gap > 0.02, `level ${level}, spread ${spread}, clear ${gap}`);
    Art.release(root);
  }
});

test("six, twelve and eighteen stars hang distinct gold feathers only on a raised standard", () => {
  const v = town(),
    { s } = v.game,
    r = s.roost;
  const stars = (n) => {
    r.stars = r.stars.map((_, i) => Math.min(3, Math.max(0, n - 3 * i)));
    r.wins = r.stars.map((k) => +(k > 0));
    r.score = r.stars.map((k) => k * 100);
    A.step(v);
    return v.flagstaff;
  };
  stars(0);
  assert(v.flagstaff.userData.courier);
  stars(1);
  assert(!v.flagstaff.userData.courier);
  s.flagstaff.level = 3;
  quay(v);
  for (const n of [6, 12, 18]) {
    const prior = stars(n - 1),
      tier = stars(n);
    assert.equal(prior.parent, null);
    assert.equal(tier.userData.goldFeathers, n / 6);
    assert(!tier.userData.courier.getObjectByName("Invitation"));
    assert(A.courier(v, 581, 366));
    if (n < 18) assert(stars(n + 1) === tier);
  }
  const q = new T.Vector3();
  for (const style of [0, 1, 2, 3]) {
    r.style = style;
    s.flagstaff.frame = 2;
    A.step(v);
    let calls = 0,
      triangles = 0;
    v.flagstaff.traverse((o) => {
      if (o.isMesh) {
        calls++;
        triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      }
    });
    assert(calls <= 7 && triangles < 10000);
    const bird = v.flagstaff.userData.courier;
    const p = bird.userData.hitSurface.geom.attributes.position;
    let margin = Infinity;
    for (let i = 0; i < 16; i++) {
      v.t += 0.87;
      A.step(v);
      v.flagstaff.updateMatrixWorld(true);
      assert(bird.visible && bird.userData.perched);
      for (let j = 0; j < p.count; j++) {
        q.fromBufferAttribute(p, j).applyMatrix4(bird.matrixWorld);
        margin = Math.min(margin, q.x - 1.788, q.z - 4.2, 5.265 - q.z);
      }
    }
    assert(margin > 0);
  }
  r.perch = false;
  A.step(v);
  const keeper = v.flagstaff;
  assert(!keeper.userData.courier && !A.courier(v, 581, 366));
  assert.equal(keeper.userData.goldFeathers, 3);
  r.style = 0;
  A.step(v);
  assert(v.flagstaff === keeper);
  s.flagstaff = S.initial(false);
  A.step(v);
  assert(!v.flagstaff.userData.goldFeathers && !v.flagstaff.userData.courier);
  s.flagstaff = S.initial(true);
  A.step(v);
  assert(!v.flagstaff && !v.scene.children.length);
});
