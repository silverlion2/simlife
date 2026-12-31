"use strict";
// Exercise the real Three geometry and moving shadow frustum, without
// creating a GL context. The companion WebGL rig checks actual visibility.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const R = require("../../js/frost/reach");
const createElement = () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
});
const realm = vm.createContext({ console, AbortController, document: { createElement }, FrostReach: R });
for (const name of [
  "vendor/three-180.min",
  "js/frost/daylight",
  "js/frost/art",
  "js/frost/sightline",
  "js/frost/fjord",
  "js/frost/river",
  "js/frost/elevation",
  "js/frost/weather",
  "js/frost/hills",
  "js/frost/front-art",
  "js/frost/highlands",
]) {
  const filename = path.resolve(__dirname, "../..", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), realm, { filename });
}
const { T, A, H } = vm.runInContext("({T:Art.T,A:Art,H:Art.highlands})", realm);
function start(h = R.spawn, software = true) {
  const top = new T.OrthographicCamera(-13, 13, 7.1, -7.1, 0.1, 105);
  const eye = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    rim = new T.DirectionalLight(),
    sky = new T.HemisphereLight();
  scene.fog = new T.Fog(0x172134, 34, 55);
  sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
  sun.shadow.camera.updateProjectionMatrix();
  const game = { h: { ...h }, time: 0, s: { range: {} } },
    gl = { shadowMap: { needsUpdate: true } };
  const view = { game, camera: top, sun, rim, sky, scene, gl, feedback: 2, software };
  const group = H.build(view),
    u = group.userData.highlands;
  const move = (x, z, follow, dt = 0.04) => {
    const cam = (view.camera = follow ? eye : top);
    game.h.x = x;
    game.h.z = z;
    game.time += dt;
    cam.position.set(x, follow ? 3.74 : 19, z + (follow ? 6 : 23));
    cam.lookAt(x, follow ? 1.52 : 0.77, z);
    cam.updateMatrixWorld();
    H.step(view, group, dt);
  };
  let releases = 0,
    fieldReleases = 0,
    depthReleases = 0;
  u.landHeight.value.addEventListener("dispose", () => fieldReleases++);
  u.shadowSoil.addEventListener("dispose", () => depthReleases++);
  const watched = u.tracks.value;
  watched.addEventListener("dispose", () => releases++);
  const close = () => {
    A.release(group);
    sun.shadow.dispose();
    assert.equal(releases, 1, "release the coastline sampler exactly once");
    assert.equal(fieldReleases, 1, "release the relief sampler");
    assert.equal(depthReleases, 1, "release the custom depth material");
  };
  function ready(x, z) {
    const here = u.chunks.find((q) => x >= q.west && x < q.west + 24 && z >= q.north && z < q.north + 24);
    assert.ok(here?.ready && here.group.visible && here.low && here.dry, "uncovered landing " + [x, z]);
    assert.equal(u.eye.value.x, x);
    assert.equal(u.eye.value.z, z);
    assert.ok(Math.hypot(sun.target.position.x - x, sun.target.position.z - z) < 2.4);
    assert.ok(
      Math.abs(sun.position.distanceTo(sun.target.position) - Math.hypot(12.67, 16.52, 9.41)) < 1e-6
    );
    assert.ok(Number.isFinite(view.scene.fog.color.r));
  }
  return { u, view, group, move, ready, close };
}
function measure(...groups) {
  let vertices = 0,
    total = 0,
    geometries = 0;
  const materials = new Set();
  for (const group of groups) {
    group.traverse((o) => {
      if (!o.geometry) return;
      const g = o.geometry;
      geometries++;
      vertices += g.attributes.position.count;
      materials.add(o.material);
      for (const a of Object.values(g.attributes)) total += a.array.byteLength;
      total += g.index?.array.byteLength || 0;
    });
  }
  return { vertices, total, geometries, materials: materials.size };
}

test("an idle overview prepares the first wide view without competing with movement or combat", () => {
  for (const software of [false, true]) {
    const { u, view, group, move, close } = start(R.spawn, software);
    const { game } = view, { x, z } = R.spawn;
    const tick = 1 / 60;
    view.rangeGround = group;
    game.range = { sun: 0, calm: 0 };
    Object.assign(game.h, { swing: -1, dash: 0 });
    const visible = () => u.chunks.filter((q) => q.group.visible).map((q) => q.key);
    // Finish the normal near ring while a threat is present.
    for (let i = 0; i < 60; i++) move(x, z, false, tick);
    const near = u.revision, outline = visible();
    for (let i = 0; i < 15; i++) move(x, z, false, tick);
    game.range.calm = 1;
    for (const dt of [0, 0.038, 0.057]) move(x, z, false, dt);
    move(x + 0.08, z, false, tick);
    move(x, z, false, tick);
    game.h.swing = 0.24;
    move(x, z, false, tick);
    game.h.swing = -1;
    assert.equal(u.revision, near, "spent the reserve budget during action or a slow frame");
    for (let i = 0; i < 80; i++) {
      const before = u.revision;
      move(x, z, false, tick);
      assert.ok(u.revision - before <= 1, "multiple distant sectors in a single frame");
      assert.deepEqual(visible(), outline, "preparing terrain changed the overview");
    }
    const ready = u.revision;
    assert.ok(ready > near, "no spare work prepared");
    for (let i = 0; i < 3; i++) {
      move(x, z, true, 0);
      assert.ok(visible().length > outline.length);
      move(x, z, false, 0);
      assert.equal(u.revision, ready, "first wider view blocked on fresh terrain");
    }
    close();
  }
});

test("inlaid gate stones face the three public roads and release with each expedition", (t) => {
  let pixels;
  for (const fast of [true, false]) {
    const { u, view, move, close } = start(R.spawn, fast);
    const shader = { ...(fast ? T.ShaderLib.lambert : T.ShaderLib.standard), uniforms: {} };
    u.trail.onBeforeCompile(shader);
    const { gate, arms, gateSpan, guildStone } = shader.uniforms;
    assert.deepEqual(Array.from(gate.value.toArray()), [R.spawn.x, R.spawn.z]);
    assert.equal(arms.value.length, 3);
    assert.ok(arms.value[0].x < -0.5 && Math.abs(arms.value[1].x) < 0.01 && arms.value[2].x > 0.5);
    const tex = guildStone.value;
    const { data, width, height } = tex.image;
    assert.equal(width, height);
    assert.ok(tex.generateMipmaps && data.byteLength <= 640 * 1024, "bounded minified relief atlas");
    if (pixels) assert.equal(data, pixels, "do not rasterize the same inlays twice");
    pixels = data;
    const [halfWidth, halfLength, radius] = gateSpan.value.toArray();
    const n = width / 2;
    for (let tile = 0; tile < 4; tile++) {
      const hub = tile === 3;
      const dir = arms.value[hub ? 1 : tile];
      assert.ok(Math.abs(Math.hypot(dir.x, dir.y) - 1) < 1e-6);
      let count = 0, lit = 0;
      const anchor = (tile % 2) * n + Math.floor(tile / 2) * n * width;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const k = 4 * (anchor + j * width + i);
          if (!data[k + 3]) continue;
          count++;
          if (data[k + 1] > 170) lit++;
          assert.ok(Math.min(i, j, n - i, n - j) >= 3, "keep a filter gutter between panels");
          if (hub || i % 13 || j % 13) continue;
          const side = ((i + 0.5) / n * 2 - 1) * halfWidth;
          const along = ((j + 0.5) / n * 2 - 1) * halfLength + dir.z;
          const x = gate.value.x + along * dir.x - side * dir.y;
          const z = gate.value.y + along * dir.y + side * dir.x;
          assert.ok(R.road(x, z) < 1.15 && R.free(x, z, 0.1), "inlay jumped the curb");
          for (const other of arms.value) {
            if (other === dir) continue;
            const dot = (x - R.spawn.x) * other.x + (z - R.spawn.z) * other.y;
            assert.ok(dot < along, "two signs overlap at a narrow fork");
          }
        }
      }
      assert.ok(count > 0.53 * n * n && lit > 0.04 * count && lit < 0.27 * count, "legible muted stone");
    }
    assert.ok(R.free(R.spawn.x, R.spawn.z, radius), "compass inside the approach");
    const version = tex.version;
    let disposals = 0;
    tex.addEventListener("dispose", () => disposals++);
    const show = () => Array.from(shader.uniforms.clearStones.value.toArray());
    const L = require("../../js/frost/lanes");
    realm.FrostLanes = L;
    try {
      const lanes = (view.game.s.lanes = L.initial());
      const path = { nodes: [R.spawn, R.point(0, 38)], dye: 2 };
      for (let tier = 0; tier <= 2; tier++) {
        lanes.lines = [{ ...path, tier }, null, null, null, null, null];
        move(0, 55, true);
        assert.deepEqual(show(), [1, 0, 1, 0], "lift just the two inlays under a new road");
      }
      lanes.lines = L.initial().lines;
      move(0, 55, false);
      assert.deepEqual(show(), [1, 1, 1, 1], "removing a road restores the original stones");
    } finally {
      delete realm.FrostLanes;
    }
    move(0, 38, true);
    move(R.spawn.x, R.spawn.z, false);
    assert.equal(tex.version, version, "travelling does not reupload the same inlays");
    close();
    assert.equal(disposals, 1);
  }
  t.diagnostic("shared inlay pixels " + pixels.byteLength);
});

test("the rendered wheel ruts and strandline follow the walkable survey", () => {
  const { group, u, move, ready, view, close } = start();
  const { data, width, height } = u.tracks.value.image;
  for (let i = 0; i < width; i += 7)
    for (let j = 0; j < height; j += 9) {
      const x = (i - (width - 1) / 2) * 0.5,
        z = (j - (height - 1) / 2) * 0.5;
      const offset = (j * width + i) * 4;
      assert.ok(Math.abs(data[offset] / 51 - Math.min(5, R.road(x, z))) < 0.011);
      const shore = Math.max(-6.4, Math.min(6.35, R.water(x, z)));
      assert.ok(Math.abs((data[offset + 1] - 128) * 0.05 - shore) < 0.026);
    }
  assert.ok(measure(group).total < 16 * 1024 * 1024, "spawn shouldn't build the whole world");
  assert.ok(u.chunks.some((q) => !q.ready));
  for (const b of R.bridges) {
    move(b.x, b.z, true);
    ready(b.x, b.z);
    assert.equal(u.perspective.value, 1);
    assert.ok(R.bridge(b.x, b.z));
  }
  view.feedback = 0;
  move(R.spawn.x, R.spawn.z, false);
  assert.equal(u.perspective.value, 0);
  assert.equal(u.clock.value, 0);
  assert.equal(u.drift.visible, false);
  close();
});

test("opposite-coast warps, respawning and a ten-minute return journey reuse bounded scenery", (t) => {
  const { group, u, view, move, ready, close } = start();
  const destinations = R.sites.map((site) => R.door(site));
  assert.ok(destinations.every(Boolean));
  // Cross the largest horizontal separation in a single simulation step.
  const order = destinations.sort((a, b) => a.x - b.x);
  for (let i = 0; i < order.length; i++) {
    const { x, z } = order[i % 2 ? order.length - 1 - (i >> 1) : i >> 1];
    move(x, z, !!(i % 2));
    ready(x, z);
  }
  // Repeat three circuits at running speed on the 40ms clock. Toggle
  // both cameras, then rebuild after respawning on a different shore.
  let distance = 0;
  for (let lap = 0; lap < 12 && view.game.time < 612; lap++) {
    const follow = lap % 2 === 1;
    for (const path of R.roads.slice(0, 3)) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i],
          length = R.gap(a, b);
        const count = Math.ceil(length / 0.186);
        distance += length;
        for (let k = 1; k <= count; k++) {
          const t = k / count;
          move(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, follow);
        }
        ready(view.game.h.x, view.game.h.z);
      }
    }
  }
  assert.ok(view.game.time > 600, "ten simulated minutes");
  assert.ok(distance > 2700, "drive a full course");
  const travelled = measure(group);
  t.diagnostic(
    JSON.stringify({ seconds: view.game.time.toFixed(2), distance: distance.toFixed(1), travelled })
  );
  for (const point of [...destinations, ...destinations.slice().reverse(), R.spawn]) {
    move(point.x, point.z, true);
    ready(point.x, point.z);
  }
  const total = measure(group);
  assert.ok(total.total < 56 * 1024 * 1024, "combined terrain vertex + index memory");
  assert.ok(total.materials <= 11, "foliage and stones must share materials");
  assert.ok(total.geometries <= u.chunks.length * 9 + 2);
  assert.equal(total.materials, travelled.materials);
  t.diagnostic(JSON.stringify({ total }));
  for (const point of [...destinations, R.spawn]) move(point.x, point.z, true);
  assert.deepEqual(measure(group), total, "revisiting a harbour does not append new meshes");
  assert.ok(u.chunks.some((q) => q.ready && !q.group.visible));
  close();
  const again = start(order[0]);
  again.ready(order[0].x, order[0].z);
  again.move(R.spawn.x, R.spawn.z, false);
  again.ready(R.spawn.x, R.spawn.z);
  assert.notEqual(again.u.tracks.value, u.tracks.value);
  again.close();
});

test("campfire time changes blend the sky, sea and key light across the day boundary", () => {
  const { u, group, view, move, close } = start();
  const sky = H.backdrop(view.game);
  const air = sky.userData.air;
  const { game, sun, scene } = view;
  const anchor = R.bridges[1];
  game.range = {};
  view.chase = { sky };
  function sample(hour) {
    game.range.sun = hour;
    sky.userData.advance(game.time);
    move(anchor.x, anchor.z, true);
    assert.ok(Math.abs(air.sun.value.length() - 1) < 1e-7);
    assert.ok(air.sun.value.equals(u.bearing.value));
    // Allow the maximum angular error before a software shadow refresh.
    // Only the elevation may be lifted, keeping the light on this finite map.
    const disc = air.sun.value;
    const key = sun.position.clone().sub(sun.target.position);
    assert.ok(Math.abs(key.length() - Math.hypot(12.67, 16.52, 9.41)) < 1e-6);
    key.normalize();
    assert.ok(key.y > 0.39 && key.x * disc.x + key.z * disc.z > 0);
    assert.ok(Math.abs(key.x * disc.z - key.z * disc.x) < 0.0048);
    assert.ok(sun.target.position.distanceTo(new T.Vector3(anchor.x, 0, anchor.z)) < 1.9);
    assert.ok(air.fogColor.value.equals(scene.fog.color));
    assert.ok(air.light.value.equals(u.solar.value));
    assert.ok(air.night.value >= 0 && air.night.value <= 1);
    assert.ok(view.sky.intensity >= 1 && sun.intensity >= 1.5 && view.rim.intensity >= 1);
    return [
      air.night.value,
      air.dusk.value,
      ...air.sun.value.toArray(),
      ...air.zenith.value.toArray(),
      ...air.horizon.value.toArray(),
      ...u.sea.toArray(),
      ...view.sky.color.toArray(),
      ...scene.fog.color.toArray(),
      ...sun.color.toArray(),
      sun.intensity,
    ];
  }
  const startColor = sample(undefined);
  assert.deepEqual(startColor, sample(0));
  assert.deepEqual(startColor, sample(1));
  assert.equal(sample(0.25)[0], 1);
  assert.ok(sun.color.b > sun.color.r);
  assert.ok(u.sea.b > u.sea.r);
  const skyKeys = [0, 0.25, 0.5, 0.75].map((h) => sample(h).join());
  assert.equal(new Set(skyKeys).size, 4);
  let last = startColor;
  // Fill the bounded prefetch ring before comparing retained geometry.
  for (let i = 0; i < u.chunks.length; i++) sample(0);
  const initial = measure(group);
  for (let i = 1; i <= 1024; i++) {
    const v = sample(i / 1024);
    assert.ok(
      v.every((n, k) => Math.abs(n - last[k]) < 0.026),
      "continuous colour and solar motion"
    );
    last = v;
  }
  assert.deepEqual(measure(group), initial);
  view.feedback = 0;
  sample(0.5);
  assert.equal(air.clock.value, 0);
  A.release(sky);
  close();
});

test("surveyed roads cross sectors, stop at bridge decks and relight without repainting", () => {
  const L = require("../../js/frost/lanes");
  const { view, u, move, close } = start();
  const { s } = view.game;
  let reads = 0,
    releases = 0;
  realm.FrostLanes = {
    list(save) {
      reads++;
      return L.list(save);
    },
  };
  try {
    const lanes = u.lanes;
    assert.equal(lanes.map.value, null);
    s.lanes = L.initial();
    move(R.spawn.x, R.spawn.z, false);
    assert.equal(lanes.map.value, null, "empty saves need no additional texture");
    const field = u.field.slice();
    const b = R.bridges[0];
    const inland = { nodes: [R.spawn, L.fit(R.sites[1]), L.fit(R.sites[3])], tier: 0, dye: 1 };
    const bridge = { nodes: [-11, 11].map((dx) => L.fit({ x: b.x + dx, z: b.z })), tier: 2, dye: 3 };
    s.lanes.lines = [inland, bridge, null, null, null, null];
    move(R.spawn.x, R.spawn.z, false);
    const texture = lanes.map.value;
    texture.addEventListener("dispose", () => releases++);
    const { data, width, height } = texture.image;
    assert.ok(data.byteLength < 5 * 1024 * 1024);
    const key = (x, z) =>
      4 * (Math.round(x * 4 + (width - 1) / 2) + Math.round(z * 4 + (height - 1) / 2) * width);
    const { version } = texture;
    const [line, deck] = L.list(s);
    assert.ok(line.length > 100 && deck);
    // Compare the road shader's arc length against actual riding distance.
    // The nearest texel can be up to sqrt(2)/8 metres off the centreline.
    let checks = 0;
    for (let d = 0; d < line.length; d += 0.7) {
      const { x, z } = L.sample(line, d);
      if (R.bridge(x, z, -0.4) || R.water(x, z) < 0.6) continue;
      const k = key(x, z);
      assert.ok(data[k] <= 19);
      assert.equal(data[k + 1], 1);
      const phase = Math.atan2(data[k + 3] - 127.5, data[k + 2] - 127.5);
      assert.ok(Math.cos(phase - (d * Math.PI * 2) / 2.4) > 0.8, "paver spacing follows the waypoints");
      checks++;
    }
    assert.ok(checks > 100);
    for (let x = b.x - 8.5; x < b.x + 8.5; x += 0.25)
      for (let z = b.z - 2.5; z < b.z + 2.5; z += 0.25)
        assert.equal(data[key(x, z)], 255, "no paint on the deck or water");
    assert.equal(data[key(deck.points[0].x, deck.points[0].z) + 1], 11);
    assert.ok(lanes.lamp.value > 0 && lanes.lamp.value < 1, "late daylight");
    view.game.range = { sun: 0.25 };
    move(b.x, b.z, true);
    assert.equal(lanes.lamp.value, 1);
    view.game.range.sun = 0.75;
    move(R.spawn.x, R.spawn.z, false);
    assert.equal(lanes.lamp.value, 0);
    assert.equal(texture.version, version);
    assert.equal(reads, 2, "consult the route planner only on edits");
    // The last slot can share the first slot's approach. Higher-tier
    // paving wins on the shared section, irrespective of line ordering.
    const trim = { ...inland, tier: 2, dye: 2 },
      kerb = { ...inland, tier: 1 };
    for (const [lines, code] of [
      [[kerb, bridge, null, null, null, null], 5],
      [[kerb, bridge, null, null, null, trim], 10],
      [[trim, bridge, null, null, null, kerb], 10],
    ]) {
      s.lanes.lines = lines;
      move(R.spawn.x, R.spawn.z, false);
      assert.equal(data[key(R.spawn.x, R.spawn.z) + 1], code);
      assert.equal(lanes.map.value, texture);
    }
    assert.equal(texture.version, version + 3);
    assert.deepEqual(u.field, field, "never change another campaign's land survey");
  } finally {
    delete realm.FrostLanes;
    close();
  }
  assert.equal(releases, 1);
});

test("road edits trim new and loaded grass sectors and restore their original geometry", () => {
  const L = require("../../js/frost/lanes");
  const { view, u, move, close } = start();
  realm.FrostLanes = L;
  try {
    const { s } = view.game;
    s.lanes = L.initial();
    const origin = R.spawn;
    const west = [origin, L.fit(R.sites[1]), L.fit(R.sites[3])];
    const east = [origin, L.fit({ x: 11, z: 37 })];
    const rebuild = (nodes) => {
      s.lanes.lines = [{ nodes, dye: 0, tier: 1 }, null, null, null, null, null];
      move(origin.x, origin.z, false);
    };
    const drawn = (g) => g.index.array.slice(0, g.drawRange.count);
    const clipped = () =>
      u.chunks
        .filter((q) => q.trimmed)
        .flatMap((q) => q.low.children.map((m) => m.geometry))
        .filter((g) => g.userData.verge);
    rebuild(west);
    const first = new Map();
    for (const g of clipped()) {
      const indices = drawn(g);
      assert.ok(indices.length < g.index.count && indices.length % 3 === 0);
      first.set(g, indices);
    }
    assert.ok(first.size > 0);
    rebuild(east);
    assert.ok(clipped().length > 0);
    rebuild(west);
    for (const [g, expected] of first)
      assert.deepEqual(drawn(g), expected, "moving and redrawing must not erase extra plants");
    const end = west[2];
    move(end.x, end.z, true);
    const touched = clipped();
    assert.ok(touched.length > first.size, "the far end loaded with grass already trimmed");
    const originals = touched.map((g) => g.userData.verge);
    s.lanes.lines = L.initial().lines;
    move(origin.x, origin.z, false);
    assert.equal(u.lanes.active.value, 0);
    assert.equal(clipped().length, 0);
    for (const [i, g] of touched.entries()) {
      assert.equal(g.userData.verge, undefined);
      assert.equal(g.drawRange.count, Infinity);
      assert.deepEqual(g.index.array, originals[i]);
    }
  } finally {
    delete realm.FrostLanes;
    close();
  }
});

test("a trip owns one meadow sampler, shares its illustrated sheet and freezes wind on request", () => {
  const { u, view, move, close } = start();
  const map = u.meadow.map;
  assert.equal(map.colorSpace, T.SRGBColorSpace);
  assert.equal(map.minFilter, T.LinearMipmapLinearFilter);
  const { data, width, height } = map.image;
  const tile = height / 2;
  assert.equal(width, tile * 6);
  assert.ok(data.byteLength <= 2 * 1024 * 1024);
  for (let id = 0; id < 12; id++) {
    const ox = (id % 6) * tile;
    const oy = id < 6 ? tile : 0;
    let lit = 0,
      tip = 0,
      edge = 0;
    for (let y = 0; y < tile; y++) {
      for (let x = 0; x < tile; x++) {
        const a = data[((oy + y) * width + ox + x) * 4 + 3];
        if (a < u.meadow.alphaTest * 255) continue;
        lit++;
        if (y > 0.56 * tile) tip++;
        if (Math.min(x, y, tile - x - 1, tile - y - 1) < 2) edge++;
      }
    }
    const area = tile * tile;
    assert.ok(lit > area * 0.12 && lit < area * 0.54, "open silhouette for plant " + id);
    assert.ok(tip > area * 0.011, "visible tips on plant " + id);
    assert.equal(edge, 0, "clear atlas gutter on plant " + id);
  }
  for (const material of [u.meadow, u.leaves, u.needles]) {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.breeze, u.clock, "all layers share the same gust phase");
  }
  move(R.spawn.x, R.spawn.z, true);
  assert.equal(u.clock.value, view.game.time);
  view.feedback = 0;
  move(R.spawn.x, R.spawn.z, false);
  assert.equal(u.clock.value, 0);
  let released = 0;
  map.addEventListener("dispose", () => released++);
  close();
  assert.equal(released, 1);
  const next = start();
  assert.notEqual(next.u.meadow.map, map, "a new trip has a fresh GPU sampler");
  assert.equal(next.u.meadow.map.image.data, data, "CPU artwork is not regenerated on respawn");
  next.close();
});

test("fine foliage clears the water and flight lanes throughout all six biomes", (t) => {
  const { u, group, move, close } = start(R.spawn, false);
  assert.equal(u.cheap, false);
  for (const q of u.chunks) move(q.x, q.z, true);
  const atlas = new Set();
  let minBranch = Infinity,
    maxBranch = -Infinity;
  let shore = Infinity,
    maxGrass = -Infinity;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const { position: pos, uv } = o.geometry.attributes;
    if (o.material === u.needles || o.material === u.leaves) {
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        minBranch = Math.min(minBranch, y);
        maxBranch = Math.max(maxBranch, y);
      }
    } else if (o.material === u.meadow) {
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        atlas.add(Math.floor(uv.getX(i) * 6) + (uv.getY(i) < 0.5 ? 6 : 0));
        maxGrass = Math.max(maxGrass, y);
        if (y > 0.2) shore = Math.min(shore, R.water(pos.getX(i), pos.getZ(i)));
      }
    }
  });
  assert.equal(atlas.size, 12, "every species occurs in the actual wilderness");
  assert.ok(minBranch > 0.6 && maxBranch < 11, "clear trunks and overhead flight");
  assert.ok(shore > -0.5 && maxGrass < 1.12, "rowable banks and unobstructed sight");
  const total = measure(...u.chunks.map((q) => q.group));
  assert.ok(total.total < 56 * 1024 * 1024, "fine tier geometry across all terrain sectors");
  assert.ok(total.materials <= 7, "no per-species draw materials");
  t.diagnostic(JSON.stringify({ total, minBranch, maxBranch, shore, maxGrass }));
  close();
});

test("a cancelled photo restores pinned arrows, shared trails, actors, lamps and all camera matrices", () => {
  const { u, view, group, move, close } = start();
  const { game, sun, scene } = view;
  const E = require("../../js/frost/elevation");
  view.rangeGround = group;
  game.range = {};
  move(-48, -31, true);
  const x = -64,
    z = -58;
  const local = E.y(x, z),
    base = E.y(game.h.x, game.h.z);
  assert.ok(local - base > 1.7);
  const hero = (view.hero = new T.Group()),
    foe = new T.Group();
  const armour = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), new T.MeshBasicMaterial());
  armour.castShadow = true;
  armour.position.y = 1;
  foe.add(armour);
  foe.position.set(x, 0, z);
  hero.position.set(game.h.x, 0, game.h.z);
  const pin = new T.Group();
  pin.matrixAutoUpdate = false;
  pin.userData.terrainPin = { x, z };
  const tent = (view.rangeTent = new T.Group());
  tent.position.set(-55, 0, -39);
  tent.rotation.y = 0.67;
  const trail = new T.BufferGeometry();
  const p = new T.Float32BufferAttribute([x, 0.031, z, -80, 0.5, -72], 3);
  trail.setAttribute("position", p);
  const stored = p.array.slice();
  const tint = new T.LineBasicMaterial();
  const left = new T.Line(trail, tint),
    right = new T.Line(trail, tint);
  scene.add(hero, foe, pin, tent, left, right, sun, sun.target);
  const lens = view.camera;
  lens.position.set(x, 5, z + 5);
  lens.lookAt(x, 1 + local - base, z);
  lens.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const pose = (o) => o.matrixWorld.toArray();
  const before = [lens, hero, foe, pin, tent, sun, sun.target].map(pose);
  const signal = new Error("missing mirror");
  const closeTo = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `expected ${a} ≃ ${b}`);
  for (let i = 0; i < 3; i++) {
    assert.throws(
      () =>
        A.hills.render(view, lens, () => {
          scene.updateMatrixWorld(true);
          closeTo(hero.position.y, base);
          closeTo(foe.position.y, local);
          closeTo(pin.matrixWorld.elements[13], local);
          closeTo(p.getY(0), local + 0.031);
          closeTo(p.getY(1), E.y(-80, -72) + 0.5);
          closeTo(lens.position.y, 5 + base);
          closeTo(sun.target.position.y, u.shadowY);
          assert.ok(!tent.matrixAutoUpdate);
          closeTo(tent.matrixWorld.elements[13], E.y(-55, -39));
          throw signal;
        }),
      (e) => e === signal
    );
    assert.equal(tent.matrixAutoUpdate, true);
    assert.deepEqual(p.array, stored);
    assert.deepEqual([lens, hero, foe, pin, tent, sun, sun.target].map(pose), before);
  }
  const caster = (view.cast = new T.Raycaster());
  caster.setFromCamera({ x: 0, y: 0 }, lens);
  assert.equal(caster.intersectObject(armour).length, 0, "an unraised foe would fall below the pointer");
  const eye = caster.ray.origin.clone();
  assert.ok(Number.isFinite(A.hills.probe(view, foe)));
  assert.ok(eye.equals(caster.ray.origin));
  assert.throws(
    () =>
      A.hills.probe(view, foe, () => {
        throw signal;
      }),
    (e) => e === signal
  );
  assert.ok(eye.equals(caster.ray.origin));
  close();
});
test("crossing a slope preserves a stable, texel-snapped shadow projection", () => {
  for (const cheap of [true, false]) {
    const { u, view, move, close } = start(undefined, cheap);
    const { sun, game } = view;
    const { camera, mapSize } = sun.shadow;
    game.range = { sun: 0.26 };
    for (let i = 0; i < 90; i++) {
      const x = -63.1 + i * 0.0489,
        z = -29.3 - i * 0.269;
      move(x, z, true);
      const target = sun.target.position.clone();
      target.y += u.shadowY;
      const right = new T.Vector3(u.shadowRay.z, 0, -u.shadowRay.x).normalize();
      const up = new T.Vector3().crossVectors(u.shadowRay, right);
      const dx = (target.dot(right) * mapSize.x) / (camera.right - camera.left);
      const dy = (target.dot(up) * mapSize.y) / (camera.top - camera.bottom);
      assert.ok(Math.abs(dx - Math.round(dx)) < 1e-6);
      assert.ok(Math.abs(dy - Math.round(dy)) < 1e-6);
      assert.ok(Math.abs(target.y - u.altitude(x, z)) < (cheap ? 1.53 : 0.16));
    }
    close();
  }
});

test("island and hidden sectors do not retrace every transform for each reflection and camera draw", () => {
  const { view, group, move, close } = start();
  const { scene } = view;
  const E = require("../../js/frost/elevation");
  view.game.range = {};
  view.rangeGround = group;
  view.landscape = new T.Group().add(group);
  view.rangeSites = new T.Group();
  const site = new T.Group();
  site.position.set(-64, 0, -58);
  site.updateMatrix();
  site.matrixAutoUpdate = false;
  const lamp = new T.Group();
  site.add(lamp);
  view.rangeSites.add(site);
  scene.add(view.landscape, view.rangeSites, view.sun, view.sun.target);
  const calls = (o) => {
    let n = 0;
    const fn = o.updateMatrixWorld;
    o.updateMatrixWorld = function (force) {
      n++;
      return fn.call(this, force);
    };
    return () => n;
  };
  const ground = calls(group);
  const building = calls(site);
  const ocean = group.children.find((o) => o.position.y === -0.4);
  const check = (shift = 0) => {
    A.hills.render(view, view.camera, () => {
      assert.equal(scene.matrixWorldAutoUpdate, false);
      assert.equal(ocean.matrixWorld.elements[13], -0.4 + shift);
      if (site.visible) {
        assert.ok(Math.abs(lamp.matrixWorld.elements[13] - (E.y(-64, -58) + lamp.position.y)) < 1e-6);
      }
    });
    assert.equal(scene.matrixWorldAutoUpdate, true);
    if (site.visible) assert.equal(lamp.matrixWorld.elements[13], lamp.position.y);
  };
  site.visible = false;
  check();
  check();
  assert.equal(ground(), 1);
  assert.equal(building(), 0);
  site.visible = true;
  move(-64, -58, true, 0);
  lamp.position.y = 3.7;
  check();
  assert.equal(ground(), 2);
  assert.equal(building(), 2);
  lamp.position.y = 4.8;
  check();
  assert.equal(ground(), 2);
  assert.equal(building(), 4);
  view.landscape.position.y = 0.45;
  check(0.45);
  assert.equal(ground(), 3);
  close();
});
