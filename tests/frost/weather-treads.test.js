"use strict";
// Exercise the live gait, weather, Three.js buffers and audio events on
// CPU. The canvas only supplies the existing shared atlas texture.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const W = require("../../js/frost/weather"),
  R = require("../../js/frost/reach");
const F = require("../../js/frost/footwork"),
  sound = require("../../js/frost/foley");
const ctx = vm.createContext({
  AbortController,
  atob,
  FrostFX: {},
  FrostReach: R,
  FrostWeather: W,
  FrostFootwork: F,
  FrostTraction: require("../../js/frost/traction"),
  FrostFoley: sound,
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          {
            createRadialGradient: () => ({ addColorStop() {} }),
            createLinearGradient: () => ({ addColorStop() {} }),
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          },
          { get: (obj, k) => obj[k] ?? (() => {}) },
        ),
    }),
  },
});
for (const src of [
  "vendor/three-180.min",
  ...["daylight", "art", "contours", "pose-stream", "hart", "treads"].map((p) => "js/frost/" + p),
]) {
  const filename = path.resolve(__dirname, "../..", src + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const Art = vm.runInContext("Art", ctx),
  T = Art.T;
const near = (a, b) => assert(Math.abs(a - b) < 1e-5, a + " != " + b);

function rig(x = 0.875, z = 55) {
  const ride = { on: true, mix: 1, angle: 0, speed: 9, turn: 0, distance: 0 };
  const g = {
    range: { sun: W.watch(x, z, 0, 1), ride },
    s: { range: { coat: 0 }, equip: [{}, {}, {}, { imprint: { sole: 3 } }] },
    h: { x, z, angle: 0, walk: 0, dash: 0, combo: 0, swing: 0 },
  };
  const sounds = [];
  const v = {
    game: g,
    scene: new T.Scene(),
    camera: new T.PerspectiveCamera(),
    feedback: 2,
    t: 0,
    footSound: (o) => sounds.push(o),
  };
  const p = (v.treads = ctx.FrostFX.treads.create(v)),
    mesh = p.mesh;
  const state = { steps: 1, feet: [{ stampX: x, stampZ: z, d: 1, heading: 0, strike: 0.92, kind: "step" }] };
  const actor = { userData: { footsteps: { state } }, scale: { y: 1 } };
  const boot = () => p.contact(actor, true),
    hoof = () => p.hoof(x, z, true, true);
  // Read actual vertex colours, corners and UVs rather than a second
  // implementation of the footprint planner.
  function draw(t) {
    v.t = t;
    p.update();
    if (!mesh.visible) return [];
    const { position: b, color: c, uv } = mesh.geometry.attributes;
    const quads = [];
    for (let i = 0; i < (mesh.geometry.drawRange.count / 6) * 4; i += 4) {
      const a = Array.from({ length: 4 }, (_, j) => new T.Vector3().fromBufferAttribute(b, i + j));
      const center = a.reduce((q, v) => q.add(v), new T.Vector3()).multiplyScalar(0.25);
      quads.push({ ...center, a, alpha: c.getW(i), u: uv.getX(i), v: uv.getY(i) });
    }
    return quads;
  }
  return { g, ride, v, p, state, actor, sounds, boot, hoof, draw, mesh };
}
const wave = (q) => q.u > 0.5 && q.v > 0.5;
const puff = (q) => q.u < 0.01 && q.v < 0.01;
const peak = (qs) => Math.max(...qs.flatMap((q) => q.a.map((v) => v.y)));
const width = (q) => q.a[0].distanceTo(q.a[1]);

test("boot and hoof strike real wheel ruts, retaining the substrate, sole and one panned sound", () => {
  for (const kind of ["boot", "hoof"]) {
    const r = rig();
    r.g.h.x -= 0.41;
    const before = structuredClone(r.g);
    r[kind]();
    if (kind === "boot") r.boot();
    assert.equal(r.sounds.length, 1);
    const [step] = r.sounds;
    assert.equal(step.material, "stone");
    assert.equal(sound.filmDepth(step.film), 1);
    assert(step.pan > 0 && step.right);
    if (kind === "boot") assert.equal(step.sole, 3);
    else assert(step.hoof && step.front);
    assert.deepEqual(r.g, before);
    const early = r.draw(0.034),
      high = r.draw(0.12),
      late = r.draw(0.37);
    const ring = high.find(wave);
    near(ring.x, step.x);
    near(ring.z, step.z);
    assert(width(early.find(wave)) < width(ring) && width(ring) < width(late.find(wave)));
    assert(ring.alpha > late.find(wave).alpha);
    assert(peak(high) > 0.13 && peak(high) < 0.65);
    const print = r.draw(1.24);
    if (kind === "boot") {
      assert.equal(print.length, 1);
      near(print[0].u, 0.002);
      near(print[0].v, 0.502);
      near(print[0].x, step.x);
      near(print[0].z, step.z + 0.06);
    } else {
      assert.equal(print.length, 2);
      near((print[0].x + print[1].x) / 2, step.x);
      for (const q of print) assert(width(q) > 2 * q.a[2].distanceTo(q.a[3]));
    }
    const fading = r.draw(2.64);
    assert(fading[0].alpha > 0 && fading[0].alpha < print[0].alpha * 0.4);
    assert.equal(r.draw(3).length, 0);
  }
});

test("a falling droplet sends up a second ring only on exposed water, even across a skipped frame", () => {
  for (const kind of ["boot", "hoof"]) {
    const r = rig();
    r[kind]();
    const a = r.draw(0).at(-1),
      b = r.draw(0.08).at(-1);
    // Recover the actual launch velocity from two rendered positions.
    const vy = (b.y - a.y + 4.9033 * 0.08 ** 2) / 0.08;
    const time = (vy + Math.sqrt(vy ** 2 + 19.6132 * (a.y - 0.018))) / 9.8066;
    const x = a.x + ((b.x - a.x) * time) / 0.08;
    const z = a.z + ((b.z - a.z) * time) / 0.08;
    const echo = (q) => wave(q) && Math.hypot(q.x - x, q.z - z) < 0.0001;
    assert(!r.draw(time - 0.002).some(echo));
    assert(r.draw(time + 0.002).some(echo));
    const skipped = rig(),
      sheltered = rig();
    sheltered.g.s.range.tent = { x, z: 55 + Math.sign(z - 55) * 1.9, angle: 0 };
    skipped[kind]();
    sheltered[kind]();
    assert(skipped.draw(time + 0.002).some(echo));
    assert.equal(sheltered.sounds[0].film, r.sounds[0].film);
    assert(!sheltered.draw(time + 0.002).some(echo));
  }
});

test("dry crowns, thin films, puddles after rain and harder landings remain distinct", () => {
  const shallow = rig(-3, 55),
    cleared = rig(),
    after = rig(),
    heavy = rig(),
    normal = rig();
  cleared.g.range.sun = W.watch(cleared.g.h.x, 55, 0, 0);
  after.g.range.sun += 0.07;
  assert.equal(W.at(after.g).rain, 0);
  heavy.state.feet[0].kind = "land";
  heavy.state.feet[0].strike = 1.27;
  for (const r of [shallow, cleared, after, heavy, normal]) r.boot();
  assert.equal(cleared.sounds[0].film, 0);
  assert.equal(cleared.draw(1).length, 0);
  assert(shallow.sounds[0].film > 0 && sound.filmDepth(shallow.sounds[0].film) === 0);
  assert(!shallow.draw(0.1).some(wave) && shallow.draw(1).length);
  assert(after.draw(0.1).some(wave) && after.sounds[0].film < normal.sounds[0].film);
  assert(heavy.draw(0.1).filter(wave).length > normal.draw(0.1).filter(wave).length);
  assert(peak(heavy.draw(0.14)) > peak(normal.draw(0.14)));
});

test("cover follows the planted foot at a rotated canvas, both roofs and all six bridges", () => {
  for (const kind of ["boot", "hoof"]) {
    const sheltered = rig();
    sheltered.g.s.range.tent = { x: 0.875, z: 56.5, angle: Math.PI / 2 };
    sheltered.g.h.z = 54;
    assert.equal(W.at(sheltered.g).shelter, 0);
    sheltered[kind]();
    assert.equal(sheltered.sounds[0].film, 0);
    assert(!sheltered.draw(0.11).some(wave));
    const open = rig();
    open.g.s.range.tent = { x: 0.875, z: 57.3, angle: 0 };
    open.g.h.z = 56.43;
    assert.equal(W.at(open.g).shelter, 1);
    open[kind]();
    assert(open.draw(0.11).some(wave));
    const corner = rig(4.2, 66.1);
    assert.equal(W.at(corner.g).shelter, 0);
    const lodge = { value: new T.Vector4(0, 62, 4.37, 4.37) };
    corner.v.rangeGround = { userData: { highlands: { showers: { uniforms: { lodge } } } } };
    corner[kind]();
    assert.equal(corner.sounds[0].film, 0);
    assert(!corner.draw(0.11).some(wave));
    for (const { x, z, kind: building } of [
      ...R.bridges,
      ...R.sites.filter((q) => q.kind === "inn" || q.kind === "harbor"),
    ]) {
      const r = rig(x, z);
      r[kind]();
      if (!building) assert.equal(r.sounds[0].material, "wood");
      assert.equal(r.sounds[0].film, 0);
      assert(!r.draw(0.11).some(wave));
    }
  }
});

test("storm fronts drive downwind powder without sliding the snow impressions or adding splash sounds", () => {
  for (const kind of ["boot", "hoof"]) {
    const r = rig(-1, -67),
      w = W.at(r.g);
    assert.equal(w.snow, 1);
    r[kind]();
    assert.equal(r.sounds[0].material, "stone");
    assert.equal(r.sounds[0].film, 0);
    const early = r.draw(0.1),
      later = r.draw(0.37);
    assert(!early.some(wave));
    const a = early.find(puff),
      b = later.find(puff);
    assert((b.x - a.x) * w.windX + (b.z - a.z) * w.windZ > 0.1);
    assert(b.alpha < a.alpha && b.y > a.y);
    const first = r.draw(1.01),
      second = r.draw(3.31);
    assert.equal(first.length, kind === "boot" ? 2 : 4);
    first.forEach((q, i) => {
      near(q.x, second[i].x);
      near(q.z, second[i].z);
    });
    assert.equal(r.draw(7).length, 0);
    const gale = rig();
    gale.g.range.gust = { mix: 1, front: w };
    gale[kind]();
    assert(gale.draw(0.1).some(puff));
    assert.equal(gale.sounds[0].film, 0);
  }
});

test("a skid issues one wet scrape and arena rain still disturbs only its own paving", () => {
  const r = rig(),
    f = r.state.feet[0];
  f.strike = 0;
  f.scuff = { x: f.stampX, z: f.stampZ, id: 12, speed: 5, dx: 0.11, dz: 0.04 };
  r.boot();
  r.boot();
  assert(r.sounds[0].scrape && r.sounds[0].film > 0.15);
  assert.equal(r.sounds.length, 1);
  assert(r.draw(0.05).some(wave));
  const arena = rig(0, 0);
  arena.g.range = null;
  arena.g.zone = 5;
  const disturbances = [];
  arena.v.paving = { depth: () => 0.91, disturb: (...args) => disturbances.push(args) };
  arena.boot();
  assert.equal(arena.sounds[0].film, 0.91);
  assert.equal(disturbances.length, 1);
  assert(arena.draw(0.1).some(wave));
});

test("reduced feedback keeps only static tracks, quality tiers share one fixed atlas and index budget", () => {
  for (const [x, z] of [
    [0.875, 55],
    [-16, -55],
  ])
    for (const kind of ["boot", "hoof"]) {
      const counts = [];
      for (const level of [0, 1, 2]) {
        const r = rig(x, z);
        r.v.feedback = level;
        r[kind]();
        const qs = r.draw(0.09);
        assert.equal(r.sounds.length, 1);
        counts.push(qs.length);
        if (!level) {
          assert(!qs.some(wave) && !qs.some(puff) && peak(qs) < 0.04);
          assert(qs.length > 0);
        }
      }
      assert(counts[0] < counts[1] && counts[1] < counts[2] && counts[2] <= 20);
    }
  // Four long-lived impression layers per hoof at a sustained gallop.
  // Leave room for a separate hit without replacing recent snow tracks.
  const snow = rig(-16, -55);
  snow.ride.speed = 13.2;
  let high = 0;
  for (let i = 0; i < 80; i++) {
    snow.v.t = i / 10;
    snow.hoof();
    snow.p.update();
    high = Math.max(high, snow.mesh.geometry.drawRange.count / 6);
  }
  assert(high > 150 && high <= 240);
  assert.equal(snow.draw(snow.v.t + 6).length, 0);
});

test("live running and galloping do not emit extra contacts on redraw or grow their draw buffers", () => {
  const r = rig(0.875, 55),
    { p, v, g, ride, actor, mesh, sounds } = r;
  const a = mesh.geometry.attributes,
    original = Object.values(a).map((q) => q.array);
  assert.equal(a.position.count, 4 * 256);
  assert.equal(mesh.geometry.index.count, 6 * 256);
  assert.equal(mesh.material.map, ctx.FrostFX.treads.atlasMap());
  assert(mesh.material.forceSinglePass && !mesh.material.depthWrite && mesh.material.depthTest);
  const gait = (actor.userData.footsteps.state = F.create());
  g.h.angle = ride.angle = Math.PI;
  F.advance(gait, g.h, 0);
  const hart = Art.hart.build(v);
  const dt = 1 / 60;
  let high = 0;
  for (let i = 1; i <= 420; i++) {
    v.t = i * dt;
    if (i <= 120) {
      g.h.walk += 12 * dt;
      g.h.z -= 4.1 * dt;
      F.advance(gait, g.h, v.t);
      r.boot();
      r.boot();
    } else {
      ride.distance += ride.speed * dt;
      g.h.z -= ride.speed * dt;
      Art.hart.step(v, hart, dt);
    }
    const n = sounds.length;
    p.update();
    p.update();
    assert.equal(sounds.length, n);
    if (!mesh.visible) continue;
    high = Math.max(high, mesh.geometry.drawRange.count / 6);
    assert(mesh.geometry.drawRange.count <= 256 * 6);
    assert(a.position.array.every(Number.isFinite) && a.color.array.every(Number.isFinite));
  }
  assert.equal(sounds.filter((o) => !o.hoof && !o.scrape).length, gait.steps);
  const hooves = sounds.filter((o) => o.hoof);
  assert(hooves.length > 20 && hooves.some((o) => o.film > 0.15));
  assert(high > 20 && high < 256);
  assert.equal(v.scene.children.length, 1);
  Object.values(a).forEach((q, i) => assert.equal(q.array, original[i]));
  assert.equal(r.draw(v.t + 8).length, 0);
});
