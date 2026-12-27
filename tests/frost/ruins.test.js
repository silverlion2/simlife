"use strict";
// Mesh-level checks use the game's indexed buffers, real navigation and
// both camera paths. No saved game, editor-only entrance or GL is needed.
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const F = require("../../js/frost/model"),
  B = require("../../js/frost/trail"),
  K = require("../../js/frost/knell");
const { min, max, abs, floor, ceil } = Math;
const root = path.resolve(__dirname, "../..");
function canvas() {
  const gradient = () => ({ addColorStop() {} });
  return {
    getContext: () => ({
      createImageData: (width, height) => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
      createRadialGradient: gradient,
      createLinearGradient: gradient,
      putImageData() {},
      fillRect() {},
    }),
  };
}
const context = vm.createContext({
  AbortController,
  console,
  document: { createElement: canvas },
  Frost: F,
  FrostTrail: B,
  FrostKnell: K,
  FrostChase: require("../../js/frost/chase"),
});
for (const name of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "land",
    "fjord",
    "aurora",
    "vespers",
    "depthpass",
    "knell-art",
    "bell-wake",
    "ruins",
    "crossing",
    "pursuit",
  ].map((s) => "js/frost/" + s),
]) {
  const filename = path.join(root, name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const A = vm.runInContext("Art", context),
  T = A.T;
const C = vm.runInContext("FrostPursuit", context);
function enter(zone, night = true, seed = 1725469) {
  const t = B.make(zone, seed);
  if (night) t.night = K.create(t, 0);
  const software = zone !== 1;
  A.configure(software);
  A.detail = software ? "fast" : "fine";
  const scene = new T.Scene(),
    landscape = new T.Group();
  const game = {
    trail: t,
    zone,
    time: 0,
    nearest: () => null,
    h: { x: 0, z: 16, angle: 0 },
    s: {},
    enemies: [],
    danger: [],
  };
  const v = {
    scene,
    game,
    software,
    landscape,
    quality: A.detail,
    t: 0,
    feedback: 1,
    sky: new T.HemisphereLight(),
    sun: new T.DirectionalLight(),
    rim: new T.DirectionalLight(),
    camera: new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 120),
    gl: { shadowMap: {}, getPixelRatio: () => 1, setPixelRatio() {} },
    w: 960,
    h: 600,
    frozen: true,
    lens3: { zoom: 1 },
    focus: { x: 0, z: 16 },
  };
  scene.background = new T.Color();
  scene.fog = new T.Fog(0, 34, 55);
  scene.add(v.sun, v.sky, v.rim, landscape);
  const renderOnly = JSON.stringify(t);
  const m = (v.monuments = A.toll(t, v));
  const terrain = A.crossing(t);
  v.seaTime = terrain.userData.seaTime;
  scene.add(m);
  landscape.add(terrain);
  A.ruins.light(v, (...p) => {
    const [x, y, z, tint, w, d] = p;
    const torch = new T.PointLight(tint, w, d);
    torch.position.set(x, y, z);
    scene.add(torch);
  });
  assert.equal(JSON.stringify(t), renderOnly, "building the road should not reveal any rooms");
  function frame(time, hero = game.h) {
    game.h = hero;
    game.time = v.t = time;
    const before = JSON.stringify(t);
    m.userData.advance(time, hero, v.chase ? v.camera.position : null);
    assert.equal(JSON.stringify(t), before, "only the simulation owns these switches");
  }
  frame(1);
  return { t, m, v, terrain, scene, frame };
}
function count(group) {
  let triangles = 0,
    draws = 0;
  group.traverse((o) => {
    if (o.material) draws++;
    if (o.isMesh) {
      const g = o.geometry;
      const n = g.index?.count ?? g.attributes.position.count;
      triangles += min(n, g.drawRange.count) / 3;
    }
  });
  return { triangles, draws };
}
function shader(mat) {
  const base = mat.isMeshPhongMaterial ? T.ShaderLib.phong : T.ShaderLib.basic;
  const variant = { ...base, uniforms: {} };
  mat.onBeforeCompile(variant);
  return variant;
}
function projection() {
  const camera = new T.OrthographicCamera(-10, 10, 7, -7, 0.05, 140);
  const { rise, run } = A.vespers.view({ town: false, trail: {} });
  camera.position.set(0, rise, run);
  camera.lookAt(0, 0.77, 0);
  return camera;
}

const step = 0.221,
  extent = 22.25,
  N = floor((2 * extent) / step) + 1;
const sig = (x) => +x.toFixed(3);
function audit(t, terrain, cam) {
  const zratio = cam.position.z / (cam.position.y - 0.77);
  const half = B.half,
    link = B.link,
    span = B.span,
    landing = span / 2 - half;
  const tests = [
    ...t.rooms.map((r) => [r.x, r.z, half, half, 1.33]),
    ...t.spans.map((b) => [b.x, b.z, b.vertical ? link : landing, b.vertical ? landing : link, 0]),
  ];
  const floorField = new Float64Array(N * N).fill(-Infinity);
  const collisions = {},
    overlaps = {};
  function hit(path, margin) {
    let ax = Infinity,
      bx = -ax,
      az = Infinity,
      bz = -az;
    for (const [x, z] of path) {
      ax = min(x, ax);
      bx = max(x, bx);
      az = min(z, az);
      bz = max(z, bz);
    }
    const box = (x, z, u, v, w) => {
      if (bx < x - u + margin || ax > x + u - margin || bz < z - v + margin || az > z + v - margin)
        return false;
      const separated = (nx, nz) => {
        if (nx * nx + nz * nz < 1e-10) return false;
        const radius = (u - margin) * abs(nx) + (v - margin) * abs(nz) - w * min(abs(nx), abs(nz));
        let lo = Infinity,
          hi = -lo;
        for (const [a, b] of path) {
          const d = (a - x) * nx + (b - z) * nz;
          lo = min(lo, d);
          hi = max(hi, d);
        }
        return hi < -radius || lo > radius;
      };
      if (w && (separated(1, 1) || separated(1, -1))) return false;
      for (let i = 0; i < path.length; i++) {
        const a = path[i],
          b = path[(i + 1) % path.length];
        if (separated(b[1] - a[1], a[0] - b[0])) return false;
      }
      return true;
    };
    return tests.some((q) => box(...q));
  }
  function scan(o, A, B, C, level, projection, margin, bucket) {
    const top = max(A[1], B[1], C[1]);
    if (top < level) return;
    const path = [];
    const points = [A, B, C];
    for (let i = 0; i < 3; i++) {
      const a = points[i],
        b = points[(i + 1) % 3];
      if (a[1] >= level) path.push([a[0], a[2] - (a[1] - level) * projection]);
      if ((a[1] - level) * (b[1] - level) < 0) {
        const t = (level - a[1]) / (b[1] - a[1]);
        path.push([a[0] + t * (b[0] - a[0]), a[2] + t * (b[2] - a[2])]);
      }
    }
    if (!path.length || !hit(path, margin)) return;
    const key = o.parent.name + "/" + o.material.name;
    const row = (bucket[key] ??= { n: 0, y: 0 });
    row.n++;
    if (top > row.y) {
      row.y = sig(top);
      row.p = points.map((v) => v.map(sig));
    }
  }
  function floorSample(a, b, c) {
    if (max(a[1], b[1], c[1]) < -0.2 || min(a[1], b[1], c[1]) > 0.033) return;
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      ex = c[0] - a[0],
      ey = c[1] - a[1],
      ez = c[2] - a[2];
    const det = dx * ez - dz * ex;
    if (abs(det) < 1e-10) return;
    const i0 = max(0, ceil((min(a[0], b[0], c[0]) + extent) / step)),
      i1 = min(N - 1, floor((max(a[0], b[0], c[0]) + extent) / step));
    const j0 = max(0, ceil((min(a[2], b[2], c[2]) + extent) / step)),
      j1 = min(N - 1, floor((max(a[2], b[2], c[2]) + extent) / step));
    for (let j = j0; j <= j1; j++) {
      const z = j * step - extent - a[2];
      for (let i = i0; i <= i1; i++) {
        const x = i * step - extent - a[0];
        const u = (x * ez - z * ex) / det,
          v = (dx * z - dz * x) / det;
        if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8)
          floorField[j * N + i] = max(floorField[j * N + i], a[1] + dy * u + ey * v);
      }
    }
  }
  terrain.updateMatrixWorld();
  terrain.traverseVisible((o) => {
    if (!o.isMesh || o.material.transparent) return;
    const I = o.geometry.index?.array,
      P = o.geometry.attributes.position;
    const points = Array.from({ length: P.count }, (_, k) =>
      new T.Vector3().fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld).toArray(),
    );
    for (let i = 0; i < (I?.length || P.count); i += 3) {
      const a = points[I ? I[i] : i],
        b = points[I ? I[i + 1] : i + 1],
        c = points[I ? I[i + 2] : i + 2];
      floorSample(a, b, c);
      scan(o, a, b, c, 0.024, 0, 0.008, collisions);
      scan(o, a, b, c, 1.19, zratio, 0.092, overlaps);
    }
  });
  const floorInfo = { ok: 0, low: 0, high: 0, y: [Infinity, -Infinity], sample: [] };
  for (let i = 0; i < floorField.length; i++) {
    const x = (i % N) * step - extent,
      z = floor(i / N) * step - extent;
    if (!B.inside(t, x, z)) continue;
    const y = floorField[i];
    floorInfo.y[0] = min(floorInfo.y[0], sig(y));
    floorInfo.y[1] = max(floorInfo.y[1], sig(y));
    if (y < -0.021 || y > 0.024) {
      if (y < -0.021) floorInfo.low++;
      else floorInfo.high++;
      if (floorInfo.sample.length < 6) floorInfo.sample.push([sig(x), sig(z), sig(y)]);
    } else floorInfo.ok++;
  }
  return { floorInfo, collisions, overlaps };
}

function relays(t, scene, terrain, m) {
  // Compare the actual transformed vertices of the dark sockets with
  // their lit cores. A reversed E/W span would otherwise light the far
  // end of a bridge that has no beacon at all.
  scene.updateMatrixWorld(true);
  const posts = new Set(),
    handles = new Set();
  function locate(node, lit) {
    const position = new T.Vector3();
    const apex = (t.region === 2 ? 0.881 : 0.829) + (lit ? 0.121 : 0.109);
    node.traverse((o) => {
      if (!o.isMesh) return;
      const points = o.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        if (abs(points.getY(i) - apex) > 0.0001) continue;
        position.fromBufferAttribute(points, i).applyMatrix4(o.matrixWorld);
        const tag = [position.x, position.z].map((x) => Math.round(1000 * x)).join(",");
        (lit ? handles : posts).add(tag);
      }
    });
  }
  locate(terrain.getObjectByName("causeways"), false);
  let count = 0;
  for (const room of t.rooms) {
    if (room.kind !== "vault" && room.kind !== "light") continue;
    const root = m.getObjectByName(room.kind + "-" + room.id);
    locate(root.getObjectByName(room.kind === "vault" ? "open-threshold" : "amber-glass"), true);
    count += room.links.length * 2;
  }
  assert.equal(posts.size, count);
  assert.deepEqual(handles, posts);
}

function exercise(t, m, frame, v) {
  const lamps = t.rooms.filter((r) => r.kind === "light").sort((a, b) => a.x - b.x);
  const fittings = (r) => m.getObjectByName(r.kind + "-" + r.id);
  const mark = (r, name) => fittings(r).getObjectByName(name);
  const vault = t.rooms[1];
  const doors = m.children.filter((o) => o.name.startsWith("bars-"));
  assert.equal(doors.length, 4);
  const links = doors.map((o) => o.children[0].geometry);
  assert.equal(new Set(links).size, 1, "reuse the portcullis buffers");
  // A closed south gate is closest to the overhead lens. Every plate
  // must end outside the room and below the ray from the fighter's belt.
  for (const o of doors[0].children) {
    if (!o.isMesh || o.material.transparent) continue;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const out = p.getZ(i) + 0.066;
      assert(out >= -1e-6, "the chain crosses into the active room");
      assert(p.getY(i) - out * A.vespers.gallery.floor / A.vespers.gallery.standing < 0.72, "the post hides the fighter");
    }
  }
  for (const r of t.rooms) {
    t.active = r.id;
    frame(1 + r.id);
    frame(1.33 + r.id);
    if (fittings(r)) assert(!fittings(r).visible);
    const closed = doors.filter((o) => o.visible);
    assert.equal(closed.length, r.links.length);
    for (const id of r.links) {
      const e = t.rooms[id],
        dx = (e.x - r.x) / B.span,
        dz = (e.z - r.z) / B.span;
      const door = closed.find((o) => {
        const p = o.position;
        return (
          Math.abs((p.x - r.x) * dx + (p.z - r.z) * dz - B.half) < 0.1 &&
          Math.abs((p.z - r.z) * dx - (p.x - r.x) * dz) < 0.001
        );
      });
      assert(door, "missing gate to chamber " + id);
      assert(Math.abs(door.rotation.x) < 0.01, "gates reach the upright pose");
    }
  }
  t.active = -1;
  frame(12);
  assert(doors.every((o) => !o.visible));
  for (const lamp of lamps) {
    assert(mark(lamp, "shuttered").visible);
    assert(!mark(lamp, "amber-glass").visible);
  }
  if (t.night) t.night.state = "hunt";
  const shutter = (lamp) => mark(lamp, "louvres").children[0].geometry.attributes.position;
  const cold = shutter(lamps[1]).array.slice();
  lamps[1].cleared = true;
  t.lamps = 1;
  frame(12.4, lamps[1]);
  assert(mark(vault, "bell-lock").visible);
  assert(mark(vault, "lock-lamp-1").visible);
  assert(!mark(vault, "lock-lamp--1").visible, "east lamp can be first");
  assert(mark(lamps[1], "lamp-pool").visible && !mark(lamps[1], "shuttered").visible);
  if (t.night) {
    const ring = mark(lamps[1], "call-distance");
    assert(ring.visible);
    const tips = ring.children.find((o) => o.material === A.lit(0).material).geometry.attributes;
    const colors = tips.color;
    const count = colors.version;
    const old = colors.array.slice();
    for (let i = 0; i < tips.position.count; i++) {
      const p = tips.position;
      const range = Math.hypot(p.getX(i), p.getZ(i));
      assert(range <= 2.44 && range > 2.1 && p.getY(i) < 0.033);
    }
    t.night.goal = lamps[1].id;
    t.night.hurry = true;
    frame(12.437, lamps[1]);
    assert(colors.getX(0) > old[0]);
    frame(12.533, lamps[1]);
    assert.equal(colors.version, count + 1, "a steady lure is never reuploaded");
    t.night.goal = lamps[0].id;
    frame(12.61, lamps[0]);
    assert.deepEqual(colors.array, old, "only the lamp the pursuer has answered lights up");
    t.night.hurry = false;
  } else assert.equal(mark(lamps[1], "call-distance"), undefined);
  frame(12.671);
  assert.notDeepEqual(shutter(lamps[1]).array, cold);
  assert.deepEqual(shutter(lamps[0]).array, cold, "the other shutters remain closed");
  lamps[0].cleared = true;
  t.lamps = 2;
  frame(13.1);
  assert.equal(mark(vault, "open-threshold").visible, B.vaultOpen(t));
  if (t.night) {
    assert(mark(vault, "last-holder").visible);
    assert(mark(vault, "bell-lock").visible);
    t.night.state = "quiet";
    frame(14);
    assert(!mark(lamps[0], "call-distance").visible);
  }
  frame(15);
  const hot = shutter(lamps[1]);
  const version = hot.version;
  frame(15.27);
  assert.equal(hot.version, version, "a steady lamp must not upload any geometry");
  assert.deepEqual(shutter(lamps[0]).array, hot.array);
  assert(!mark(vault, "last-holder").visible && !mark(vault, "bell-lock").visible);
  for (const side of [-1, 1]) assert(abs(mark(vault, "hinge-" + side).rotation.y) > 1.4);
  const [chest, font, cage] = ["chest", "spring", "rescue"].map((kind) =>
    t.rooms.find((r) => r.kind === kind),
  );
  assert(mark(chest, "unclaimed").visible && mark(font, "flow").visible && mark(cage, "survivor").visible);
  const yaw = mark(cage, "captives-gaze");
  frame(17, { x: cage.x + 5.825, z: cage.z });
  assert(yaw.rotation.y > 0.319);
  chest.cleared = font.cleared = cage.cleared = true;
  v.feedback = 0;
  frame(18);
  assert(!mark(chest, "unclaimed").visible && abs(mark(chest, "lid").rotation.x) > 1.6);
  assert(!mark(font, "flow").visible && !mark(cage, "survivor").visible);
  assert(!mark(cage, "taper").visible && abs(mark(cage, "latch").rotation.y) > 1.446);
  assert.equal(v.seaTime.value, 0);
  const air = m.getObjectByName(["sea-drizzle", "kiln-smoke", "loose-pages"][t.region]);
  assert(!air.visible, "reduce motion disables all extra weather");
  v.feedback = 1;
  frame(19, { x: 0, z: 0, angle: 0 });
  assert.equal(v.seaTime.value, 19);
  assert.equal(air.visible, t.region !== 1);
}
// An overlay uses the real bell clock and bearing, including both safe
// openings in the archive and the delayed second strike at the foundry.
function wake(t, m, frame) {
  const n = t.night;
  const z = t.region,
    r = t.rooms[4],
    profile = K.regions[z];
  const hunter = m.userData.hunter;
  assert(hunter);
  n.state = "duel";
  t.active = n.room = r.id;
  for (let i = 0; i < (z === 1 ? 2 : 1); i++) {
    const wind = profile.wind + i * 1.426;
    const wave = {
      x: r.x - 0.742,
      z: r.z + 0.691,
      zone: z,
      index: i,
      turn: 1,
      angle: 0.661 + i * Math.PI,
      arc: profile.arc,
      speed: profile.speed,
      age: wind * 0.42,
      wind,
      life: wind + 16.34 / profile.speed,
      spent: false,
      contact: -1,
    };
    n.waves.push(wave);
    frame(21 + i);
    const mark = hunter.children.find(
      (o) => o.material?.uniforms?.bearing && o.visible && o.material.uniforms.guide.value,
    );
    assert(mark);
    const uniforms = mark.material.uniforms;
    assert(Math.abs(uniforms.bearing.value.x - Math.sin(K.aperture(wave))) < 1e-6);
    assert(Math.abs(uniforms.bearing.value.y - Math.cos(K.aperture(wave))) < 1e-6);
    assert.equal(uniforms.both.value, +(z === 2));
    assert(mark.position.y > 0.025);
    assert(!mark.children[0].visible);
    wave.age = wind + 0.212;
    frame(21.6 + i);
    assert.equal(uniforms.wave.value, K.radius(wave));
    assert(mark.children[0].visible);
    wave.spent = true;
    wave.contact = wave.age;
  }
  n.state = "quiet";
  t.active = -1;
  frame(24);
  assert(hunter.children.every((o) => !o.visible));
}
function chase(v, terrain, frame) {
  const borrowed = new Set();
  const track = (data) => {
    if (!data || borrowed.has(data)) return;
    borrowed.add(data);
    data.addEventListener("dispose", () => borrowed.delete(data));
  };
  const old = new Map();
  for (const root of [v.landscape, v.monuments])
    root.traverse((o) => {
      if (o.isMesh) old.set(o, [o.material, o.geometry, o.geometry.drawRange.count]);
    });
  const flags = terrain.children[0].children.find((m) => m.material?.name === "flags");
  const cut = v.monuments.getObjectByName("lampstand").children.find((m) => m.material?.name === "iron");
  const time = shader(flags.material).uniforms.tideClock;
  assert.equal(time, v.seaTime);
  const before = shader(cut.material);
  assert(before.uniforms.pilot && before.uniforms.hearth && before.uniforms.taper);
  const ortho = v.camera;
  // A depth texture selects the inexpensive moving-camera coating.
  // F3 restores the original materials and has its own sight-line cut.
  // Exercise both paths with a real (unallocated) render target.
  const depth = v.software ? new T.WebGLRenderTarget(1, 1) : null;
  const sight = () => {
    v.scene.updateMatrixWorld(true);
    const seen = new Set();
    let clipped = 0;
    const box = new T.Box3();
    for (const [mesh] of old) {
      const mat = mesh.material;
      if (mat.transparent) continue;
      if (mesh.userData.solidGround) {
        box.setFromObject(mesh, true);
        assert(box.max.y < 0.03, "an always-solid object rises into the player's line of sight");
        continue;
      }
      if (seen.has(mat)) continue;
      seen.add(mat);
      if (mat.isShaderMaterial) {
        assert.equal(mat.defines?.DISTRICT, 1);
        assert(mat.uniforms.eye);
        clipped++;
      } else {
        const u = shader(mat).uniforms;
        assert(u.knight && u.district?.value === 1, "missed a foreground surface: " + mat.name);
      }
    }
    return clipped;
  };
  C.start(v);
  try {
    const c = v.chase;
    assert(c && c.sky.getObjectByName("distant-nave"));
    // The outer slopes have uneven radial spacing and overlap in plan.
    // Follow each actual foot course once and insist it closes below water.
    const { position: edge, face } = c.sky.getObjectByName("falling-coast").geometry.attributes;
    const rings = [new Map(), new Map(), new Map()];
    for (let i = 0; i < edge.count; i += 3) {
      const bottom = [];
      for (let j = i; j < i + 3; j++) {
        if (edge.getY(j) < -6.6) bottom.push(edge.getX(j) + "/" + edge.getZ(j));
      }
      if (bottom.length !== 2) continue;
      const ring = rings[Math.round(face.getZ(i) / 0.43)];
      assert(!ring.has(bottom[0]));
      ring.set(bottom[0], bottom[1]);
    }
    for (const ring of rings) {
      assert.equal(ring.size, 512, "sky can leak under a headland");
      const start = ring.keys().next().value;
      let p = start;
      do {
        assert(ring.has(p), "broken foot course");
        const next = ring.get(p);
        ring.delete(p);
        p = next;
      } while (p !== start);
      assert.equal(ring.size, 0, "shoreline cannot be split");
    }
    track(c.sky.userData.air.grain.value);
    c.sky.traverse((o) => {
      if (!o.isMesh) return;
      track(o.geometry);
      track(o.material);
    });
    for (const [o, [material]] of old) if (o.material !== material) track(o.material);
    assert(c.sky.userData.air.fogColor.value.equals(v.scene.fog.color));
    const flock = c.sky.getObjectByName("jackdaws");
    assert.equal(!!flock, v.game.zone === 0);
    if (flock) {
      const tag = flock.geometry.attributes.migration;
      assert.equal(tag.count, flock.geometry.attributes.position.count);
      assert.equal(shader(flock.material).uniforms.flightTime, v.seaTime);
      v.feedback = 0;
      frame(24);
      C.step(v, 0);
      assert(!flock.visible);
      v.feedback = 1;
      frame(24.1);
      C.step(v, 0);
      assert(flock.visible);
    }
    if (v.game.zone === 1) {
      const smoke = v.monuments.getObjectByName("kiln-smoke");
      assert(smoke.visible, "a still can open directly from plan");
      const origins = smoke.geometry.attributes.position;
      const version = origins.version;
      const stacks = c.sky.userData.flues;
      assert(stacks.length > 0 && stacks.some(([x, y, z]) => Math.hypot(x, z) > 44 && y > 14));
      assert.equal(new Set(stacks.map((x) => x.join(","))).size, stacks.length);
      assert.equal(smoke.geometry.drawRange.count, stacks.length * 6 * 6);
      for (let i = 0; i < Math.min(stacks.length, smoke.geometry.drawRange.count / 6); i++) {
        const [x, y, z] = stacks[i];
        assert(Math.abs(x - origins.getX(i * 4)) < 0.0001 && Math.abs(z - origins.getZ(i * 4)) < 0.0001);
        assert(Math.abs(y - origins.getY(i * 4)) < 0.0001);
      }
      frame(24.2);
      assert.equal(origins.version, version, "steady smoke must not reupload the stacks");
    }
    const clipped = shader(cut.material).uniforms;
    assert.equal(clipped.district.value, 1);
    assert.equal(clipped.pilot, before.uniforms.pilot);
    assert.equal(sight(), 0);
    if (depth) v.sun.shadow.map = depth;
    for (const [i, r] of v.game.trail.rooms.entries()) {
      frame(25 + i, { x: r.x, z: r.z, angle: i });
      c.yaw = i;
      c.free = true;
      C.step(v, 0.075);
      c.clipped?.update(v.camera);
      if (i === 0 && depth) assert(sight() > 0, "the software moving-camera material never engaged");
      assert.equal(flags.material, old.get(flags)[0], "floor is never cut away");
      assert(v.camera.position.toArray().every(Number.isFinite));
      if (v.game.zone === 1) assert(v.monuments.getObjectByName("kiln-smoke").visible);
    }
  } finally {
    C.stop(v);
    if (depth) {
      depth.dispose();
      v.sun.shadow.map = null;
    }
  }
  assert.deepEqual(
    [...borrowed].map((o) => o.type),
    [],
    "the sky and every temporary cutaway should be released",
  );
  if (v.game.zone === 1)
    assert(!v.monuments.getObjectByName("kiln-smoke").visible, "plan can resume while paused");
  frame(37);
  if (v.game.zone === 1) assert(!v.monuments.getObjectByName("kiln-smoke").visible);
  assert.equal(v.camera, ortho);
  for (const [o, [material, geometry, count]] of old) {
    assert.equal(o.material, material);
    assert.equal(o.geometry, geometry);
    assert.equal(o.geometry.drawRange.count, count);
  }
}
for (const [zone, seed] of [
  [0, 1725469],
  [1, 7],
  [2, 4294967295],
]) {
  test("nine rooms preserve every floor and signal in " + B.regions[zone].name, () => {
    const { t, v, m, scene, terrain, frame } = enter(zone, true, seed);
    const old = count(terrain),
      movable = count(m);
    const released = new Set(),
      owned = new Set();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const attrs = o.geometry.attributes;
      for (const name of Object.keys(attrs)) assert(attrs[name].array.every(Number.isFinite));
      for (const data of [o.geometry, o.material]) {
        if (owned.has(data)) continue;
        if (
          data.isMaterial &&
          !["flags", "ashlar", "iron", "drowned-shaft", "windlass", "rivergrass", "fireglass"].includes(
            data.name,
          )
        )
          continue;
        owned.add(data);
        data.addEventListener("dispose", () => released.add(data));
      }
    });
    assert(old.triangles < [154500, 159000, 138500][zone]);
    assert(old.draws <= 80);
    assert(movable.triangles < 34000);
    let axles = 0;
    terrain.traverse((o) => {
      if (o.material?.name !== "windlass") return;
      const a = o.geometry.attributes;
      assert.equal(a.position.count, a.spindle.count);
      assert.equal(o.geometry.drawRange.count, o.geometry.index.count);
      assert.equal(shader(o.material).uniforms.machineTime, v.seaTime);
      axles++;
    });
    assert.equal(axles, zone === 1 ? 5 : 0);
    try {
      const { floorInfo, collisions, overlaps } = audit(t, terrain, projection());
      assert.deepEqual(collisions, {}, "a permanent obstacle touches a playable chamber");
      assert.deepEqual(overlaps, {}, "a structure blocks an upper torso in plan");
      assert(floorInfo.ok > 30000);
      assert.deepEqual(floorInfo.sample, [], "every walkable sample has real paving");
      relays(t, scene, terrain, m);
      exercise(t, m, frame, v);
      wake(t, m, frame);
      chase(v, terrain, frame);
      assert.deepEqual(count(terrain), old);
      assert.deepEqual(count(m), movable);
    } finally {
      A.release(scene);
    }
    assert.equal(released.size, owned.size, "every private geometry and painted surface was released");
  });
}
test("the original trail needs only the two beacons", () => {
  const { t, v, m, scene, frame } = enter(0, false, 211);
  assert.equal(m.userData.hunter, undefined);
  exercise(t, m, frame, v);
  const sky = A.ruins.backdrop(v.game);
  assert(sky.userData.air.fogColor.value.equals(scene.fog.color));
  assert.equal(sky.userData.air.night.value, 0);
  A.release(sky);
  A.release(scene);
});
test("re-entering the view keeps the lit door and occupied bridges in their live poses", () => {
  const t = B.make(0, 9221);
  t.lamps = 2;
  const lamps = t.rooms.filter((r) => r.kind === "light");
  const chest = t.rooms.find((r) => r.kind === "chest"),
    cell = t.rooms.find((r) => r.kind === "rescue");
  for (const r of [...lamps, chest, cell]) r.cleared = true;
  t.active = t.rooms.find((r) => r.kind === "guard").id;
  const source = JSON.stringify(t);
  const v = { game: { trail: t, h: { x: 0, z: 0, angle: 0 } }, feedback: 1, quality: "fast" };
  const objects = A.toll(t, v);
  const mark = (name) => objects.getObjectByName(name);
  try {
    const check = () => {
      assert(mark("open-threshold").visible && !mark("bell-lock").visible);
      assert(abs(mark("hinge-1").rotation.y) > 1.4);
      assert(abs(mark("lid").rotation.x) > 1.6);
      assert(abs(mark("latch").rotation.y) > 1.446);
      assert(mark("bars-0").visible && abs(mark("bars-0").rotation.x) < 0.01);
      assert.equal(JSON.stringify(t), source);
    };
    objects.userData.advance(13.35, v.game.h);
    check();
    const shutters = mark("louvres").children[0].geometry.attributes.position;
    const version = shutters.version;
    for (const [time, feedback] of [
      [13.4, 0],
      [13.401, 1],
      [0.06, 1],
    ]) {
      v.feedback = feedback;
      objects.userData.advance(time, v.game.h);
      check();
      assert.equal(shutters.version, version);
    }
  } finally {
    A.release(objects);
  }
});
