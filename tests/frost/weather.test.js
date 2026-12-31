"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../js/frost/weather");
const O = require("../../js/frost/outlands");
const { world, F } = require("./hunt-fixture");
const { R } = O;
const wrap = (t) => t - Math.floor(t);
function start() {
  const o = world(429);
  assert(o.g.roam());
  return o;
}
const precipitation = (w) => w.rain + w.snow + w.ash;
test("the weather dial wraps with daylight and a moving air mass crosses every region smoothly", () => {
  const regions = new Set(),
    named = new Set();
  let clear = 0,
    covered = 0;
  for (let x = -112; x <= 112; x += 7) {
    for (let z = -91; z < 96; z += 8) {
      const zone = R.biome(x, z);
      const phase = 0.187;
      const peak = W.watch(x, z, phase, 1),
        dry = W.watch(x, z, phase, 0);
      const here = W.sample(x, z, peak);
      assert(precipitation(here) > 0.999);
      assert.equal(precipitation(W.sample(x, z, dry)), 0);
      assert.equal(W.name(W.sample(x, z, dry)), "晴");
      regions.add(zone);
      named.add(W.name(here));
      for (let i = 0; i < 36; i++) {
        const t = i / 36;
        const a = W.sample(x, z, t),
          b = W.sample(x, z, t + 1);
        const c = W.sample(x + 0.01, z - 0.01, t + 1 / 6000);
        assert(precipitation(a) <= 1 + 1e-12);
        const { seconds, now, next, time } = W.forecast(x, z, t);
        assert.equal(now, W.name(a));
        if (["阵雨", "小雨", "飞雪", "风雪", "灰烬风", "浮灰"].includes(now)) assert.equal(next, "晴");
        assert.equal(next, W.name(W.sample(x, z, time)));
        assert(seconds >= 1 && seconds <= Math.ceil(0.44 * W.cycle));
        assert.equal(Math.ceil(wrap(time - t) * W.cycle), seconds);
        for (const k of Object.keys(a)) {
          assert(Number.isFinite(a[k]) && a[k] <= 1 && a[k] >= (k.startsWith("wind") ? -1 : 0));
          assert(Math.abs(a[k] - b[k]) < 1e-11, "day seam " + k);
          assert(Math.abs(a[k] - c[k]) < 0.022, "jolt at a climate boundary " + k);
        }
        if (precipitation(a) > 0.5) covered++;
        else if (a.cloud === 0) clear++;
      }
    }
  }
  assert.equal(regions.size, 6);
  for (const sky of ["阵雨", "风雪", "灰烬风"]) assert(named.has(sky));
  assert(clear > covered && covered > 4000);
});
test("weather follows the scout and real shelter, then returns to the player", () => {
  const { g } = start(),
    h = g.h,
    r = g.range;
  r.sun = W.watch(h.x, h.z, 0, 1);
  assert.equal(W.at(g).rain, 1);
  const q = (r.scout = { x: -15, y: 19, z: -54 });
  r.sun = W.watch(q.x, q.z, 0, 1);
  assert.equal(W.at(g).snow, 1);
  q.x = 63;
  q.z = -38;
  r.sun = W.watch(q.x, q.z, 0, 1);
  assert.equal(W.at(g).ash, 1);
  r.scout = null;
  const p = R.sites.find((s) => s.kind === "inn");
  Object.assign(h, { x: p.x, z: p.z });
  assert.equal(W.at(g).shelter, 1);
  Object.assign(h, { x: 14, z: -74 });
  const tent = (g.s.range.tent = { x: h.x, z: h.z, angle: Math.PI * 0.5 });
  h.z += 1.51;
  assert.equal(W.at(g).shelter, 1);
  tent.angle = 0;
  assert(W.at(g).shelter > 0 && W.at(g).shelter < 1);
  h.z += 2;
  assert.equal(W.at(g).shelter, 0);
});
test("resting until a shower or until it clears never credits a journey, respawn or idle delivery", () => {
  const { g, s } = start();
  for (const id of [0, 1, 2, 3, 11, 12, 13]) {
    Object.assign(g.h, R.door(R.sites[id]));
    O.remember(g);
    const at = O.spot(g);
    assert.equal(at.id, id);
    assert(O.interact(g, at));
    const baseline = structuredClone(s);
    const time = g.time;
    for (const sky of [1, 0, 1]) {
      assert(O.waitForWeather(g, sky));
      assert.equal(g.time, time);
      assert.equal(precipitation(W.at(g)), sky);
      assert.equal(s.range.sun, g.range.sun);
      baseline.range.sun = s.range.sun;
      assert.deepEqual(s, baseline);
      const save = F.load(JSON.stringify(s), s.time);
      assert.deepEqual(save.range, s.range);
    }
  }
  const before = structuredClone(s);
  for (const bad of [-1, 2, 0.1, "1", null, true]) assert(!O.waitForWeather(g, bad));
  for (const key of ["scout", "skiff", "anger", "spoor", "rescue"]) {
    const was = g.range[key];
    g.range[key] = true;
    assert(!O.waitForWeather(g, 0));
    g.range[key] = was;
  }
  Object.assign(g.h, R.spawn);
  assert(!O.waitForWeather(g, 0), "not at the active fire");
  assert.deepEqual(s, before);
});

test("deposits take the same time to settle and thaw at 24–240 Hz, even across midnight", () => {
  const dry = { rain: 0, snow: 0, ash: 0, damp: 0, shelter: 0, windX: 0.2, windZ: -0.13 };
  const exposures = [
    { ...dry, snow: 1, windX: 0.8 },
    { ...dry, snow: 1, shelter: 1 },
    { ...dry, ash: 0.9, windZ: 0.43 },
    { ...dry, rain: 1, damp: 1 },
    { ...dry, shelter: 1 },
    dry,
  ];
  const at = (hz) => {
    const list = [];
    const d = W.deposits({}, dry, 0, 0.998);
    let frame = 0;
    for (const w of exposures) {
      for (let j = 0; j < 4 * hz; j++) {
        const t = ++frame / hz;
        W.deposits(d, w, t, wrap(0.998 + t / W.cycle));
        assert(Object.values(d).every(Number.isFinite));
        for (const key of ["water", "snow", "ash"]) assert(d[key] >= 0 && d[key] <= 1);
      }
      list.push({ ...d });
    }
    return list;
  };
  const expected = at(60);
  const [snow, inside, ash, wet, covered, clear] = expected;
  assert(snow.snow > 0.7 && snow.snow < 0.9);
  assert(inside.snow < snow.snow * 0.55 && inside.snow > 0);
  assert(ash.ash > 0.58 && ash.snow < inside.snow);
  assert(wet.ash < 0.06 && wet.water > 0.96);
  assert(covered.water > 0 && covered.water < wet.water * 0.54 && clear.water < covered.water);
  for (const hz of [24, 30, 40, 90, 120, 144, 240]) {
    const trail = at(hz);
    expected.forEach((p, i) => {
      for (const k in p) assert(Math.abs(p[k] - trail[i][k]) < 1e-11, k + " diverged at " + hz);
    });
  }
});
test("a cold flight does not move a sheltered rider or advance his armor clock", () => {
  const { g } = start();
  const tent = { x: -19, z: 5, angle: 0 };
  Object.assign(g.h, tent);
  g.s.range.tent = tent;
  g.range.scout = { x: -22, z: -68, y: 12 };
  g.range.sun = W.watch(-22, -68, 0, 1);
  const fromBird = W.at(g);
  const fromBoots = W.at(g, true);
  assert(fromBird.snow > 0.99 && fromBird.shelter === 0);
  assert.equal(fromBoots.snow, 0);
  assert.equal(fromBoots.shelter, 1);
  const coat = W.deposits({}, fromBoots, 0, g.range.sun);
  assert.equal(coat.cover, 1);
  const still = { ...coat };
  for (let n = 0; n < 50; n++) W.deposits(coat, fromBird, 0, g.range.sun);
  assert.deepEqual(coat, still);
  W.deposits(coat, fromBird, 0, wrap(g.range.sun + 0.25));
  assert.equal(coat.snow, 1);
  assert.equal(coat.cover, 0);
  W.deposits(coat, fromBoots, 0, wrap(g.range.sun + 0.5));
  assert.equal(coat.snow, 0);
  assert.equal(coat.water, 0);
});
