"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../../js/frost/sparks");
const P = require("../../js/frost/physics");
const stone = { zone: 1 },
  ice = { zone: 2 },
  sea = { zone: 3 };
const drill = { zone: 1, practice: { mode: 5 } };
const close = (a, b, e = 1e-7) => assert(Math.abs(a - b) < e, a + " differs from " + b);
const down = { dx: 2, dy: -5, dz: 0 };
const origin = { x: 0, y: 1.32, z: 0 };
const speed = ({ dx, dy, dz }) => Math.hypot(dx, dy, dz);
const at = (t, age) => S.sample(t, age, {});
test("a measured facet sends filings back into the exposed half-space", () => {
  const incoming = { dx: 3, dy: -8, dz: 4 },
    normal = { nx: 0, ny: 1, nz: 0 };
  const metal = S.scatter(incoming, normal, "plate"),
    wet = S.scatter(incoming, normal, "hide");
  assert(metal.dy > wet.dy && wet.dy > 0);
  assert(speed(incoming) > speed(metal) && speed(metal) > speed(wet));
  assert.equal(S.scatter(metal, normal, "plate"), metal);
  assert.equal(S.scatter(metal, {}, "stone"), metal);
  const n = { nx: -2, ny: 0, nz: -3 };
  const angled = S.scatter(incoming, n, "crystal");
  assert(angled.dx * n.nx + angled.dz * n.nz > 0);
  assert.deepEqual(incoming, { dx: 3, dy: -8, dz: 4 });
});
test("hot filings skip across ice, slow on stone, cool on planks and die on snow or water", () => {
  const jump = (g, p = origin) => S.trace(g, p, down, 0.69, true);
  const paved = jump(stone),
    frozen = jump(ice),
    deck = jump({ wreck: {} }),
    water = jump(sea);
  const snow = jump(ice, { ...origin, x: 9 });
  for (const t of [paved, frozen, deck, snow, water]) close(t.path[0].end, water.path[0].end);
  assert(frozen.path[1].dx > paved.path[1].dx && paved.path[1].dx > deck.path[1].dx);
  assert(paved.path[1].dy > deck.path[1].dy);
  assert(paved.path[1].heat > deck.path[1].heat);
  assert(at(frozen, 0.41).x > at(paved, 0.41).x);
  for (const t of [snow, water]) {
    assert.equal(t.path.length, 1);
    assert.equal(at(t, t.rest.at).heat, 0);
    assert.equal(at(t, 0.6).y, S.floor);
  }
});
test("the firing lane deflects below its rim and lets a high spray clear it", () => {
  const start = { x: 3.5, y: 1.54, z: 0 },
    vel = { dx: 8, dy: -2, dz: 0 };
  const low = S.trace(drill, start, vel, 0.7, true);
  const wall = low.path[0];
  assert(wall.wall && wall.material === "bronze");
  const after = at(low, wall.end);
  assert(after.vx < 0 && after.flash === 1);
  const post = P.posts(drill).at(-1);
  assert(after.x < post.x - post.w);
  assert(low.path[1].material === "stone");
  const above = S.trace(drill, { ...start, y: 3.62 }, { dx: 13, dy: 2, dz: 0 }, 0.43, true);
  assert.equal(above.path.length, 1);
  assert(at(above, 0.39).x > post.x + post.w);
  assert(!above.path[0].wall);
});
test("an iron chip landing on a crate meets its lid, not the paving below it", () => {
  const box = { x: 1, z: 2, w: 0.72, d: 0.71, y: 1.22, hp: 4, material: "wood" };
  const g = { zone: 1, practice: { mode: 5, posts: [], freight: [box] } };
  const fall = () => S.trace(g, { x: 0, y: 2, z: 2 }, { dx: 4, dy: -1, dz: 0 }, 0.433, true);
  const t = fall();
  assert.equal(t.path[0].material, "wood");
  assert(!t.path[0].wall);
  close(at(t, t.path[0].end).y, box.y + S.floor);
  const vertical = S.trace(g, { x: 1, y: 2, z: 2 }, { dx: 0, dy: -3, dz: 0 }, 0.441, true);
  assert.equal(vertical.path[0].material, "wood");
  close(at(vertical, vertical.path[0].end).y, box.y + S.floor);
  assert.equal(box.hp, 4);
  box.hp = 0;
  assert.equal(fall().path[0].material, "stone");
  assert.equal(t.path[0].material, "wood");
});
test("sampling a bounce after pause or slow motion cannot leak energy or tunnel through the floor", () => {
  for (let i = 0; i < 120; i++) {
    const speed0 = { dx: Math.cos(i) * 12.8, dy: (i % 19) - 10, dz: Math.sin(i) * 11.7 };
    const t = S.trace(
      i % 3 ? drill : stone,
      { x: (i % 6) - 3, y: (i % 5) * 0.31, z: 0 },
      speed0,
      0.791,
      i % 2 === 0,
    );
    const values = [];
    assert(t.path.length <= 4);
    for (let j = 0; j <= 128; j++) {
      const age = (0.791 * j) / 128,
        x = at(t, age);
      values.push(x);
      assert(x.y >= S.floor && x.heat >= 0 && x.heat <= 1);
      assert(Object.values(x).every(Number.isFinite));
      if (j) assert(x.heat <= values[j - 1].heat + 1e-6);
      const energy = 23.4 * x.y + (x.vx * x.vx + x.vy * x.vy + x.vz * x.vz) / 2;
      assert(energy <= 23.4 * values[0].y + speed(speed0) ** 2 / 2 + 0.002);
    }
    assert.equal(values.at(-1).heat, 0);
    for (let j = 128; j >= 0; j -= 5) assert.deepEqual(at(t, (0.791 * j) / 128), values[j]);
  }
});

test("filing sounds use the physical contact time, speed, material and point", () => {
  for (const [game, material] of [
    [stone, "stone"],
    [ice, "ice"],
    [sea, "water"],
  ]) {
    const track = S.trace(game, origin, down, 0.615, true);
    const first = track.path[0],
      hit = track.path[1] ?? track.rest;
    const events = S.landings([{ track, chip: true }]);
    assert(events.length > 0 && events.length <= 3);
    assert.equal(events[0].material, material);
    close(events[0].at, first.end);
    close(events[0].x, hit.x);
    close(events[0].z, hit.z);
    close(events[0].y, hit.y);
    assert(first.strike > 0 && events[0].energy > 0);
  }
});
test("crowd the effects clock without inventing contacts or doubling the same ping", () => {
  const high = S.trace(stone, { x: 0, y: 2, z: 0 }, { dx: 0, dy: 9, dz: 0 }, 0.1);
  assert.deepEqual(S.landings([{ track: high, chip: true }]), []);
  const rows = Array.from({ length: 31 }, (_, i) => ({
    track: S.trace(stone, { x: 0, z: 0, y: 0.28 + 0.13 * i }, down, 0.62, i % 2 === 0),
    chip: i % 2 === 0,
  }));
  const heard = S.landings(rows);
  assert.equal(heard.length, 3);
  for (let i = 0; i < heard.length; i++) {
    if (i) assert(heard[i].at - heard[i - 1].at > 0.049);
    assert(
      rows.some(({ track }) =>
        track.path.some((f) => f.end === heard[i].at && f.material === heard[i].material),
      ),
    );
  }
  assert.deepEqual(heard, S.landings(rows));
  assert.equal(
    S.landings(Array(8).fill({ track: S.trace(sea, origin, down, 0.6, true), chip: true })).length,
    1,
  );
});
