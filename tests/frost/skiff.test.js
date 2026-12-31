"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  R = require("../../js/frost/reach"),
  B = require("../../js/frost/bridle"),
  S = require("../../js/frost/skiff");
const { point, gap, channel } = R;
const pos = (side, z) => point(channel(side, z), z);
function aboard(p, angle = 0) {
  const skiff = S.create({ water: p, angle });
  assert(skiff, `not navigable at ${p.x}, ${p.z}`);
  return { h: { x: p.x, z: p.z, angle }, range: { skiff }, move: point(0, 0) };
}
function frame(g, dt) {
  const h = g.h,
    b = g.range.skiff,
    from = point(h.x, h.z),
    before = b.distance;
  assert(S.step(g, dt));
  assert(S.wet(h.x, h.z));
  assert(!R.contact(h.x, h.z, S.length / 2));
  assert.equal(h.angle, b.angle);
  assert(Number.isFinite(b.turn));
  assert(b.speed >= 0 && b.speed <= S.speed + 1e-8);
  assert(b.distance <= before + S.speed * dt + 1e-6);
  assert(b.distance >= before + gap(h, from) - 1e-6);
  assert.equal(b.cover, S.cover(h.x, h.z));
  for (const s of [-1, 1]) {
    const tip = (s * S.length) / 2;
    assert(R.water(h.x + Math.sin(b.angle) * tip, h.z + Math.cos(b.angle) * tip) < 0);
  }
  return b;
}
function sail(g, dest, dt = 0.033) {
  const b = g.range.skiff;
  assert(S.travel(g, dest), `no route to ${dest.x},${dest.z}`);
  assert.deepEqual(b.goal, dest);
  assert.deepEqual(b.path.at(-1), dest);
  let arches = 0,
    hidden = false;
  for (let i = 0; b.goal && i < 135 / dt; i++) {
    const opaque = frame(g, dt).cover === 1;
    if (opaque && !hidden) arches++;
    hidden = opaque;
  }
  assert.equal(b.goal, null);
  assert.equal(b.path.length, 0);
  assert(gap(g.h, dest) < 1e-6, `stopped at ${g.h.x}, ${g.h.z}`);
  return arches;
}
test("the sea chart circles both headlands and the remote north coast in either direction", () => {
  const loop = [
    [2, 90],
    [78, 82],
    [122, -2],
    [88, -76],
    [2, -105],
    [-82, -78],
    [-122.1, -5.9],
    [-90, 72],
    [2, 90],
  ].map(([x, z]) => point(x, z));
  for (const points of [loop, loop.toReversed()]) {
    const g = aboard(points[0]);
    for (const p of points.slice(1)) assert.equal(sail(g, p), 0);
    assert(g.range.skiff.distance > 630);
    assert(g.range.skiff.distance < 820);
  }
});
test("plotted river courses and unassisted straight strokes can cross all six arches in either direction", () => {
  for (const side of [-1, 1])
    for (const dir of [-1, 1]) {
      const a = pos(side, -79 * dir),
        b = pos(side, 79 * dir);
      const g = aboard(a);
      assert.equal(sail(g, b), 3);
      assert(g.range.skiff.distance < 180);
      const pilot = aboard(a, dir > 0 ? 0 : Math.PI);
      pilot.move.z = dir;
      let arches = 0,
        under = false;
      for (let i = 0; i < 1200 && pilot.h.z * dir < 79; i++) {
        const cover = frame(pilot, 0.025).cover;
        if (cover === 1 && !under) {
          arches++;
          under = true;
        }
        if (!cover) under = false;
      }
      assert(pilot.h.z * dir >= 79);
      assert.equal(arches, 3);
    }
});
test("cancelling at a concealed midspan carries the crew to the far side without parking under the bridge", () => {
  for (const p of R.bridges) {
    assert.equal(S.cover(p.x, p.z), 1);
    assert.equal(S.dock(p), null);
    assert.equal(S.launch(p), null);
    const edge = S.fit(p);
    assert(edge && gap(p, edge) <= 5);
    assert.equal(S.cover(edge.x, edge.z), 0);
    for (const dir of [-1, 1]) {
      const bank = (dz) => pos(Math.sign(p.x), p.z + dir * dz);
      const g = aboard(bank(-8)),
        b = g.range.skiff;
      assert(S.travel(g, bank(8)));
      for (let i = 0; i < 260 && (g.h.z - p.z) * dir < 0; i++) frame(g, 0.025);
      assert.equal(b.cover, 1);
      assert(S.cancel(g));
      assert.equal(b.goal, null);
      for (let i = 0; i < 180; i++) frame(g, 0.025);
      assert.equal(b.cover, 0);
      assert((g.h.z - p.z) * dir >= 4.8);
      assert(b.speed < 0.01);
    }
  }
});
test("a narrow cusp at the western river mouth cannot strand a plotted passage", () => {
  const a = point(-63.4967, 82.6906),
    b = point(-38.4357, -77.3439);
  let prev = a;
  const path = S.path(a, b);
  for (const p of path) {
    const n = Math.ceil(gap(prev, p) / 0.041);
    for (let i = 1; i <= n; i++)
      assert(S.wet(prev.x + ((p.x - prev.x) * i) / n, prev.z + ((p.z - prev.z) * i) / n));
    prev = p;
  }
  assert.equal(sail(aboard(a), b, 0.021), 3);
});
test("map-assisted approaches from every landmark leave room to embark, beach and re-launch", () => {
  assert.equal(S.port(R.spawn, 1), null);
  for (const start of [R.spawn, ...R.sites.map(R.door)]) {
    const pair = S.port(start, 52);
    assert(pair && gap(pair.land, start) <= 52);
    const { land, water } = pair;
    assert(R.free(land.x, land.z, 0.39));
    assert(S.wet(water.x, water.z));
    assert(gap(land, water) <= 4.7);
    assert.equal(S.cover(water.x, water.z), 0);
    assert(S.launch(land));
    const pin = S.fit(land);
    assert(pin && S.dock(pin));
    const dry = S.dock(water);
    assert(dry && R.free(dry.x, dry.z, 0.39) && !R.bridge(dry.x, dry.z));
    assert(S.launch(dry));
    if (gap(start, land) < 0.55) continue;
    const trail = B.path(start, land);
    assert(trail.length);
    const before = trail.at(-2) || start,
      d = gap(before, land);
    if (d > 0.55) {
      const t = 0.549 / d;
      const near = point(land.x + t * (before.x - land.x), land.z + t * (before.z - land.z));
      assert(S.launch(near));
    }
  }
});
test("keyboard steering overrides orders, builds speed over strokes, then coasts and settles", () => {
  const g = aboard(point(2, 90), Math.PI / 2),
    b = g.range.skiff;
  assert(S.travel(g, point(-82, -78)));
  assert(!S.travel(g, R.spawn));
  assert(b.goal);
  g.move.x = 1;
  frame(g, 0.05);
  assert.equal(b.goal, null);
  assert.equal(b.path.length, 0);
  assert(b.speed > 0 && b.speed < 0.5);
  for (let i = 0; i < 42; i++) frame(g, 0.04);
  assert(b.speed > 8);
  assert(g.h.x > 9);
  g.move.x = 0;
  const p = point(g.h.x, g.h.z);
  frame(g, 0.04);
  assert(b.speed > 5);
  for (let i = 0; i < 36; i++) frame(g, 0.04);
  assert(b.speed < 0.01);
  assert(gap(p, g.h) > 1 && gap(p, g.h) < 4);
  const stopped = point(g.h.x, g.h.z);
  frame(g, 0.25);
  assert.equal(gap(stopped, g.h), 0);
});
test("land, out-of-map and invalid orders cannot create a voyage", () => {
  const valid = point(2, 90),
    g = aboard(valid);
  for (const p of [R.spawn, point(156, 23), point(1, NaN), point(Infinity, 31)]) {
    assert(!S.wet(p.x, p.z));
    assert.equal(S.fit(p), null);
    assert.equal(S.dock(p), null);
    assert.equal(S.launch(p), null);
    assert.equal(S.create({ water: p, angle: 0 }), null);
    assert.deepEqual(S.path(p, valid), []);
    assert.deepEqual(S.path(valid, p), []);
    assert(!S.travel(g, p));
  }
  assert(!S.step(g, NaN));
  assert(!S.step({}, 0.1));
  assert(!S.travel({}, valid));
  assert.equal(gap(g.h, valid), 0);
});

test("a click across either river brings the skiff within stepping distance of the requested bank", () => {
  for (const side of [-1, 1])
    for (const z of [-56, -31, -13, 57])
      for (const sign of [-1, 1]) {
        const bank = (t) => point(channel(side, z) + t * (R.width(side, z) + 1), z);
        const start = S.launch(bank(-sign)),
          target = bank(sign);
        assert(start);
        const g = aboard(start.water, start.angle),
          b = g.range.skiff;
        assert(S.travel(g, target));
        for (let i = 0; i < 150 && b.goal; i++) frame(g, 0.04);
        assert(!b.goal);
        const land = S.dock(g.h);
        assert(land && R.free(land.x, land.z, 0.39));
        assert(sign * (land.x - channel(side, land.z)) > 0);
        assert(gap(land, target) < 1.35);
      }
});
test("sustained outward input stops at the sea boundary and charting a return still works", () => {
  for (const sign of [-1, 1]) {
    const g = aboard(point(122.05 * sign, sign > 0 ? -2 : -5.9), (sign * Math.PI) / 2);
    g.move.x = sign;
    for (let i = 0; i < 140; i++) frame(g, 0.025);
    assert(Math.abs(g.h.x) <= 122.3);
    assert(g.range.skiff.speed < 0.01);
    g.move.x = 0;
    sail(g, point(2, 90));
  }
});

test("a boulder rooted on a steep tidal bank keeps its overhang even past the waterline", () => {
  for (const rock of R.rocks) {
    const d = rock.r + S.length / 2 - 0.01;
    for (let i = 0; i < 32; i++) {
      const t = (i * Math.PI) / 16;
      assert(!S.wet(rock.x + Math.sin(t) * d, rock.z + Math.cos(t) * d));
    }
  }
  const pin = point(26.15, -97.48);
  const target = S.fit(pin);
  assert(target && !R.contact(target.x, target.z, S.length / 2));
  const g = aboard(point(2, -105));
  sail(g, target);
});

test("a full turn at each narrow confluence keeps bow and stern clear of the spits", () => {
  for (const p of [point(-37.82, -91.76), point(32.9, -98.48), point(38.34, -94)]) {
    const target = S.fit(p);
    assert(target && gap(p, target) < 0.4);
    for (let i = 0; i < 192; i++) {
      const t = (i * Math.PI) / 96;
      assert(R.water(target.x + (Math.sin(t) * S.length) / 2, target.z + (Math.cos(t) * S.length) / 2) < 0);
    }
  }
});
