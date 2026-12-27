"use strict";
// CPU coverage of the actual watch geometry, camera masks and software
// framebuffer cutouts. No campaign rewards are needed for rendering tests.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.resolve(__dirname, "../..");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/alleys");
function canvas() {
  const c = {
    putImageData(image) {
      this.image = image;
    },
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return { getContext: () => c };
}
const context = vm.createContext({
  AbortController,
  console,
  document: { createElement: canvas },
  Frost: F,
  FrostAlleys: A,
  FrostCivic: require("../../js/frost/civic"),
  FrostNightfall: require("../../js/frost/nightfall"),
});
for (const name of [
  "vendor/three-180.min",
  ...["daylight", "art", "contours", "patina", "town", "workshop", "upworks", "guildroof", "fjord", "depthpass", "vigil-city"].map(
    (n) => "js/frost/" + n,
  ),
]) {
  const file = path.resolve(root, name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const Art = vm.runInContext("Art", context),
  T = Art.T,
  V = Art.vigilCity;
function fixture(buildings, software = true) {
  Art.configure(software);
  const game = {
    zone: 8,
    h: { x: 0, z: 5 },
    s: { buildings },
    vigil: { chapter: 1, rank: 2, night: 1, festive: true, map: A.make(buildings) },
  };
  const before = JSON.stringify(game);
  const scene = new T.Scene(),
    landscape = new T.Group(),
    terrain = V.scene(game);
  const v = {
    game,
    scene,
    landscape,
    software,
    quality: "auto",
    feedback: 1,
    camera: new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 120),
    sky: new T.HemisphereLight(),
    sun: new T.DirectionalLight(),
    rim: new T.DirectionalLight(),
  };
  scene.background = new T.Color();
  scene.fog = new T.Fog(0, 34, 55);
  scene.add(v.sky, v.sun, v.rim, landscape);
  landscape.add(terrain);
  const city = V.create(v, terrain);
  const roofs = terrain.children.filter((o) => o.name === "vigil-house");
  function check() {
    assert.equal(JSON.stringify(game), before, "the renderer must never rewrite the plan");
    city.dispose();
    city.dispose();
    assert.equal(scene.getObjectByName("vigil-cinders"), undefined);
    Art.release(scene);
  }
  return { v, city, game, terrain, roofs, check };
}
function above(camera, x, z) {
  camera.position.set(x, 19, z + 23);
  camera.lookAt(x, 0.77, z);
  camera.updateMatrixWorld(true);
  return camera;
}
// Raycast against the independent triangle meshes, including those the
// cutaway has hidden. An unobstructed sample must see both shoulders.
function cameraSweep(city, roofs, map) {
  const eye = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  const rnd = Art.random(637),
    to = new T.Vector3(),
    ray = new T.Raycaster();
  let crossings = 0;
  for (let i = 0; i < 64; i++) {
    const yaw = rnd() * 2 * Math.PI,
      pitch = 0.69 * rnd() - 0.367,
      zoom = 0.76 + 0.72 * rnd();
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const arm = (6.118 * Math.cos(pitch) - 3.334 * Math.sin(pitch)) / zoom;
    const rise = Math.max(1.83, 1.176 + (6.118 * Math.sin(pitch) + 3.334 * Math.cos(pitch)) / zoom);
    const hero = { x: 0, z: 0 };
    for (let sample = 0; sample < 20; sample++) {
      const x = rnd() * 33.22 - 16.61,
        z = rnd() * 38.66 - 19.33;
      if (A.open(map, x, z)) {
        hero.x = x;
        hero.z = z;
        break;
      }
    }
    eye.position.set(hero.x + s * arm, rise, hero.z + c * arm);
    eye.lookAt(hero.x, 1.1, hero.z);
    eye.updateMatrixWorld();
    city.mask(eye, hero, []);
    for (const [side, height] of [
      [-0.362, 1.13],
      [0.362, 1.13],
      [0, 0.268],
      [0, 1.72],
    ]) {
      to.set(hero.x + c * side, height, hero.z - s * side).sub(eye.position);
      ray.far = to.length() - 0.037;
      ray.set(eye.position, to.normalize());
      const hits = ray.intersectObjects(roofs, false);
      if (hits.length) crossings++;
      assert(
        hits.every((hit) => !hit.object.visible),
        "blocked view from camera " + i,
      );
    }
  }
  assert(crossings > 8);
}
test("market shutters and reefed sails are temporary and never replace the player's design", () => {
  Art.configure(false);
  function measure(b, closed) {
    const actor = Art.house(b, closed ? { shuttered: true } : undefined);
    const rotor = actor.userData.turns?.scale.x ?? 0;
    let vertices = 0;
    actor.traverse((o) => {
      if (o.isMesh) vertices += o.geometry.attributes.position.count;
    });
    Art.release(actor);
    return { rotor, vertices };
  }
  for (const type of [1, 8, 10, 13, 14]) {
    const design = Object.freeze({ site: 4, type, style: 2, level: 2, turn: 1, ornament: 3, skin: 0 });
    const open = measure(design, false),
      watch = measure(design, true);
    assert(watch.vertices < open.vertices);
    if (type === 8) assert(watch.rotor > 0 && watch.rotor < open.rotor);
    assert.deepEqual(measure(design, false), open);
  }
});
test("all trades respect the alleys, original facade, six sockets, camera caches and draw budget", () => {
  const plans = F.plots.map((p, i) => ({
    site: i,
    type: i % 15,
    style: i % 3,
    skin: i % 4,
    level: 3,
    turn: i % 4,
    ornament: i % 4,
    standing: 5,
  }));
  const { game, v, terrain, roofs, city, check } = fixture(plans);
  assert.equal(roofs.length, plans.length);
  let calls = 0,
    tri = 0;
  const sockets = Array.from({ length: 6 }, (_, i) => ({ ...context.FrostNightfall.pos(i), corners: 0 }));
  const p = new T.Vector3();
  v.scene.updateMatrixWorld(true);
  terrain.traverse((o) => {
    if (!o.isMesh) return;
    calls++;
    const { attributes, index } = o.geometry;
    tri += index.count / 3;
    for (const a of Object.values(attributes)) assert(a.array.every(Number.isFinite), o.name);
    const { site } = o.userData;
    if (site === undefined) {
      const corners = attributes.position;
      for (let i = 0; i < corners.count; i++) {
        p.fromBufferAttribute(corners, i).applyMatrix4(o.matrixWorld);
        if (p.y > 0.041 && A.open(game.vigil.map, p.x, p.z, 0.012))
          assert.fail("quay or foundation over an open alley at " + [p.x, p.y, p.z].join(","));
        if (Math.abs(corners.getY(i) - 0.019) > 0.00001) continue;
        for (const socket of sockets) {
          const d = Math.hypot(socket.x - corners.getX(i), socket.z - corners.getZ(i));
          if (Math.abs(d - 0.972) < 0.001) socket.corners++;
        }
      }
      return;
    }
    const b = plans[site],
      block = A.block(b);
    const yaw = (block.x < 0 ? 1 : -1) * (block.z > 0 ? 0.71 : 0.52) + (b.turn * Math.PI) / 2;
    assert.equal(o.rotation.y, yaw);
    assert.equal(o.position.x, block.x);
    assert.equal(o.position.z, block.z);
    const { position, nightTint } = attributes;
    assert.equal(position.count, nightTint.count);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      const extent = Math.max(Math.abs(p.x - block.x), Math.abs(p.z - block.z));
      if (extent > block.r + (p.y < 2.154 ? 0.001 : 0.191)) assert.fail("overhang at " + site);
      if (Math.abs(p.x) < 4.62) assert.fail("avenue blocked at " + site);
    }
  });
  assert(sockets.every((p) => p.corners === 4));
  assert(calls <= 27 && tri > 82000 && tri < 183000, { calls, tri });
  cameraSweep(city, roofs, game.vigil.map);
  let bytes = 0;
  terrain.traverse((o) => {
    if (!o.isMesh) return;
    for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) bytes += a.array.byteLength;
  });
  assert(bytes < 11.5 * 1024 * 1024, "packed landscape should remain under 11.5 MiB");
  const ash = v.scene.getObjectByName("vigil-cinders"),
    mist = v.scene.getObjectByName("vigil-mist");
  for (const flow of [ash, mist]) {
    const { origin, drift } = flow.geometry.attributes;
    const run = flow === ash ? 3.48 : 3.66,
      gust = flow === ash ? 0.45 : 0.58;
    for (let i = 0; i < origin.count; i++) {
      const dx = drift.getX(i),
        dz = drift.getY(i);
      for (const gustSide of [-gust, gust]) {
        const x = origin.getX(i) + gustSide * dz,
          z = origin.getZ(i) + gustSide * dx;
        const a = { x: x - run * dx, z: z - run * dz },
          b = { x: x + run * dx, z: z + run * dz };
        assert(A.open(game.vigil.map, a.x, a.z, 0.05));
        assert(A.clear(game.vigil.map, a, b, 0.05));
      }
    }
  }
  city.update(1.354, 0.016, v.camera);
  assert.equal(terrain.userData.seaTime.value, 1.354);
  const fleet = terrain.getObjectByName("vigil-fleet");
  const sail = { ...T.ShaderLib.phong, uniforms: {} };
  fleet.material.onBeforeCompile(sail);
  assert.equal(sail.uniforms.tide, terrain.userData.seaTime);
  const { berth, sailTint } = fleet.geometry.attributes,
    vessels = new Map();
  for (let i = 0; i < berth.count; i++) {
    const key = [berth.getX(i), berth.getY(i)].join("/");
    const ship = vessels.get(key) ?? { lines: 0, canvas: 0, anchors: 0 };
    vessels.set(key, ship);
    const free = berth.getW(i);
    assert(free >= -1 && free <= 1);
    if (free < 0) ship.lines++;
    if (sailTint.getW(i) === -1) {
      if (Math.abs(free) < 1e-6) ship.anchors++;
      else ship.canvas++;
    }
  }
  assert.equal(vessels.size, 3);
  for (const ship of vessels.values()) {
    assert(ship.lines > 20 && ship.canvas > 64 && ship.anchors > 16);
  }
  assert(ash.visible && mist.visible);
  const low = ash.geometry.instanceCount;
  v.quality = "fine";
  city.update(1.354, 0, v.camera);
  assert(ash.geometry.instanceCount > low);
  v.feedback = 0;
  city.update(1.354, 0, v.camera);
  assert(!ash.visible && !mist.visible);
  // The software follow-camera indexes its own view. A panorama or
  // screenshot after it must get the original, complete geometry back.
  const indices = roofs.map((o) => o.geometry.index.array.slice());
  const clip = Art.depthPass.create(v.landscape, v, false);
  const eye = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  eye.position.set(2, 4.7, 9);
  eye.lookAt(0, 1.1, 0);
  eye.updateMatrixWorld();
  clip.update(eye);
  clip.restore();
  roofs.forEach((o, i) => assert.deepEqual(o.geometry.index.array, indices[i]));
  clip.dispose();
  assert.equal(game.vigil.map.walls.length, 19);
  check();
});

test("successive watches reuse immutable vertices, own independent depth indexes and notice a redesign", () => {
  const designs = F.initial(0).buildings;
  const { game, roofs, check } = fixture(designs);
  const original = roofs[0];
  const next = V.scene(game);
  const repeat = next.getObjectByName("vigil-house");
  assert.equal(original.geometry.attributes.position.array, repeat.geometry.attributes.position.array);
  assert.notEqual(original.geometry.index.array, repeat.geometry.index.array);
  assert.notEqual(original.material, repeat.material);
  const previous = designs[0].skin;
  designs[0].skin = (previous + 1) % 4;
  const repaint = V.scene(game);
  designs[0].skin = previous;
  const revised = repaint.getObjectByName("vigil-house");
  assert.notDeepEqual(
    original.geometry.attributes.nightTint.array,
    revised.geometry.attributes.nightTint.array,
  );
  Art.release(next);
  Art.release(repaint);
  check();
});

test("masks clear the actual fighter and focus, stay stable through panorama passes and restore in F2", () => {
  const { v, city, roofs, check } = fixture(F.initial(0).buildings);
  // At this depth only the council's right spire crosses the hero.
  // A single bounding box would remove the whole hall in both lanes.
  const north = above(v.camera, -7.6, -15.19);
  assert.equal(city.mask(north, { x: -9.7, z: -15.19 }, []), "");
  assert.equal(city.mask(north, { x: -6.2, z: -15.19 }, []), "0");
  const cam = above(v.camera, 0, -2.2);
  const hero = { x: 0, z: -2.2 },
    enemy = { x: 7.6, z: -2.2, kind: 0, hp: 4 };
  assert.equal(city.mask(cam, hero, []), "");
  assert.equal(city.mask(cam, hero, [enemy]), "4");
  enemy.hp = 0;
  assert.equal(city.mask(cam, hero, [enemy]), "");
  assert.equal(city.mask(cam, enemy, []), "4");
  assert.equal(city.mask(cam, hero, [], enemy), "4");
  const hole = roofs.find((o) => o.userData.site === 4);
  assert(!hole.visible);
  const shader = { ...T.ShaderLib.phong, uniforms: {} };
  hole.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.vigilTag.value, 1);
  city.setRoofs(true);
  assert(roofs.every((o) => o.visible));
  assert.equal(shader.uniforms.vigilTag.value, 24 / 255);
  assert.equal(city.mask(cam, hero, []), "4");
  city.setRoofs(false);
  assert(roofs.every((o) => !o.visible));
  city.setRoofs();
  assert(!hole.visible);
  assert.equal(shader.uniforms.vigilTag.value, 1);
  const perspective = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  perspective.position.set(7.6, 2.71, 1.7);
  perspective.lookAt(7.6, 1, -2.2);
  perspective.updateMatrixWorld();
  assert.equal(city.mask(perspective, enemy, []), "4");
  perspective.position.set(7.6, 5.04, -8.4);
  perspective.lookAt(7.6, 1, -2.2);
  perspective.updateMatrixWorld();
  assert.equal(city.mask(perspective, enemy, []), "");
  assert(roofs.every((o) => o.visible));
  check();
});

// Stand-in for Canvas2D's unscaled source-over on opaque RGB. Assert the
// actual alpha tags, interleaved silhouettes and reversal of a fade.
function image(w, h, data) {
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {
      this.globalAlpha = 1;
    },
    drawImage(sprite, sx, sy, width, height, x, y) {
      const src = sprite.getContext("2d").image.data;
      for (let row = 0; row < height; row++)
        for (let col = 0; col < width; col++) {
          const from = ((row + sy) * sprite.width + col + sx) * 4,
            to = ((row + y) * w + col + x) * 4;
          if (!src[from + 3]) continue;
          for (let k = 0; k < 3; k++) data[to + k] += this.globalAlpha * (src[from + k] - data[to + k]);
        }
    },
  };
  return { width: w, height: h, getContext: () => ctx };
}
test("software cuts alter only the frontmost tagged house, never the sea or adjacent roof", () => {
  const { v, city, check } = fixture(F.initial(0).buildings);
  const w = 5,
    h = 4,
    rgba = new Uint8ClampedArray(w * h * 4),
    base = new Uint8ClampedArray(w * h * 4);
  const tags = [8, 8, 255, 128, 127, 8, 24, 8, 24, 255, 8, 8, 24, 24, 127, 255, 23, 128, 255, 24];
  for (const [i, tag] of tags.entries()) {
    rgba.set([104, 87, 52, tag], i * 4);
    base.set([14, 26, 39, 255], i * 4);
  }
  const cuts = city.capture(rgba, base, w, h);
  assert.equal(cuts.tiles.length, 2);
  assert.equal(cuts.pixels, (3 * 3 + 4 * 3) * 2);
  const current = rgba.slice(),
    canvas = image(w, h, current);
  const h0 = { x: 0, z: -2.2 },
    h1 = { x: 7.6, z: -2.2 };
  const cam = above(v.camera, 0, -2.2);
  city.mask(cam, h0, []);
  city.updateBackdrop(canvas, cuts, 0);
  assert.deepEqual(current, rgba);
  city.mask(cam, h1, []);
  city.updateBackdrop(canvas, cuts, 0.04);
  const first = current[6 * 4];
  assert(first > 14 && first < 104);
  city.mask(cam, h0, []);
  city.updateBackdrop(canvas, cuts, 0.055);
  assert(current[6 * 4] > first && current[6 * 4] < 104);
  city.updateBackdrop(canvas, cuts, 0.193);
  assert.deepEqual(current, rgba);
  v.feedback = 0;
  city.mask(cam, h1, []);
  city.updateBackdrop(canvas, cuts, 0.205);
  tags.forEach((tag, i) => {
    const red = current[4 * i];
    assert.equal(red, tag === 24 || tag === 23 ? 14 : 104, "pixel " + i);
  });
  city.mask(cam, h0, []);
  city.updateBackdrop(canvas, cuts, 0.211);
  assert.deepEqual(current, rgba);
  check();
});
test("the three watches move the phase, keep a fixed moon bearing and release sky and street resources", () => {
  const { v, city, game, terrain, roofs, check } = fixture(F.initial(0).buildings, false);
  let bearing,
    disposed = 0;
  const phases = [];
  for (let chapter = 0; chapter < 3; chapter++) {
    const sky = V.backdrop({ vigil: { ...game.vigil, chapter } });
    const mat = sky.children.find((o) => o.material.side === T.BackSide).material;
    mat.uniforms.grain.value.addEventListener("dispose", () => disposed++);
    sky.userData.advance(3.27, undefined);
    assert.equal(mat.uniforms.clock.value, 3.27);
    assert.equal(mat.uniforms.night.value, 1);
    assert.equal(mat.uniforms.sun.value.length().toFixed(6), "1.000000");
    if (bearing) assert.deepEqual(mat.uniforms.sun.value.toArray(), bearing);
    bearing = mat.uniforms.sun.value.toArray();
    phases.push(mat.uniforms.uncovered.value);
    Art.release(sky);
  }
  assert(phases[0] < phases[1] && phases[1] < phases[2]);
  const m = terrain.getObjectByName("vigil-street").material;
  const shader = { ...T.ShaderLib.phong, uniforms: {} };
  m.onBeforeCompile(shader);
  const declare = shader.fragmentShader.indexOf("#include <map_pars_fragment>");
  assert(declare >= 0 && declare < shader.fragmentShader.indexOf("vec3 cutStone"));
  assert.equal(shader.uniforms.drizzle, terrain.userData.seaTime);
  assert.equal(shader.uniforms.swell.value, terrain.getObjectByName("vigil-sea").material.map);
  shader.uniforms.sills.value.addEventListener("dispose", () => disposed++);
  shader.uniforms.swell.value.addEventListener("dispose", () => disposed++);
  for (const roof of roofs) roof.material.addEventListener("dispose", () => disposed++);
  city.setRoofs(true);
  assert(roofs.every((o) => o.material.userData.vigilTag.value === 1));
  city.setRoofs();
  check();
  assert.equal(disposed, 5 + roofs.length);
});
test("a lifted foreground roof reveals the neighbour behind, even if both reverse partway through a fade", () => {
  const house = { ...F.initial(0).buildings[0], level: 3 };
  // Deliberately reverse depth order in the save.
  const { v, city, roofs, check } = fixture([{ ...house, site: 3 }, house]);
  v.scene.updateMatrixWorld(true);
  const w = 240,
    h = 180,
    camera = above(new T.OrthographicCamera(-24, 24, 18, -18, 0.1, 120), 0, 0);
  const rgba = new Uint8ClampedArray(w * h * 4),
    base = rgba.slice();
  for (let i = 0; i < base.length; i += 4) base.set([16, 32, 48, 255], i);
  city.setRoofs(true);
  const gl = { getRenderTarget: () => ({ width: w, height: h }) };
  roofs[0].onBeforeRender(gl, v.scene, camera);
  const cells = roofs.map((o) => {
    const shift = o.material.userData.vigilCell.value;
    assert(shift.w < 0);
    const point = new T.Vector3(),
      p = o.geometry.getAttribute("position");
    let lo = h,
      hi = 0;
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera);
      lo = Math.min(lo, ((point.y + 1) * h) / 2);
      hi = Math.max(hi, ((point.y + 1) * h) / 2);
    }
    return {
      site: o.userData.site,
      dx: Math.round((shift.x * w) / 2),
      dy: Math.round((shift.y * h) / 2),
      lo,
      hi,
    };
  });
  const x = Math.round(((new T.Vector3(-7.6, 0, 0).project(camera).x + 1) * w) / 2);
  const lo = Math.ceil(Math.max(...cells.map((o) => o.lo))),
    hi = Math.floor(Math.min(...cells.map((o) => o.hi)));
  assert(hi > lo);
  const y = Math.floor((lo + hi) / 2);
  const sample = (x, y) => 4 * (x + w * y);
  // A low-alpha particle from a different pass must not become a fake
  // building when there is no corresponding plot in this plan.
  rgba.set([45, 57, 77, 80], sample(w - 1, 0));
  for (const { site, dx, dy } of cells) {
    const pixels = site ? [x - 1, x] : [x, x + 1];
    for (const i of pixels) rgba.set([site ? 232 : 128, 30, 49, 8 + 4 * site], sample(i + dx, y + dy));
  }
  city.setRoofs(false);
  city.setRoofs();
  for (const roof of roofs)
    assert.deepEqual([...roof.material.userData.vigilCell.value.toArray()], [0, 0, 1, 0]);
  const cuts = city.capture(rgba, base, w, h);
  assert.equal(cuts.tiles.length, 2);
  const current = rgba.slice(),
    canvas = image(w, h, current);
  const read = () => [x - 1, x, x + 1].map((i) => current[sample(i, y)]);
  const clear = { x: 0, z: 0 },
    front = { x: -7.6, z: -2.13 },
    behind = { x: -7.6, z: -9.72 };
  assert.deepEqual(read(), [232, 232, 128]);
  city.mask(camera, clear, []);
  city.updateBackdrop(canvas, cuts, 0);
  assert.equal(city.mask(camera, front, []), "3");
  city.updateBackdrop(canvas, cuts, 0.11);
  assert.deepEqual(read(), [16, 128, 128]);
  city.mask(camera, front, [], behind);
  city.updateBackdrop(canvas, cuts, 0.22);
  assert.deepEqual(read(), [16, 16, 16]);
  city.mask(camera, clear, []);
  city.updateBackdrop(canvas, cuts, 0.275);
  const middle = read();
  assert(Math.abs(middle[1] - 152) <= 1);
  city.mask(camera, front, [], behind);
  city.updateBackdrop(canvas, cuts, 0.3);
  assert(read()[1] < middle[1]);
  city.mask(camera, clear, []);
  city.updateBackdrop(canvas, cuts, 0.41);
  assert.deepEqual(read(), [232, 232, 128]);
  assert.deepEqual(current, rgba);
  check();
});
