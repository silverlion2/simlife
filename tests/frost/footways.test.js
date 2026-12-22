"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../../js/frost/footways");
const transform = (x = 0, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
test("all six gangways and the two timber piers connect to land, never to open water", () => {
  const grid = P.make().finish();
  for (const side of [1, -1]) {
    for (const z of P.berths) {
      const p = { x: 17 * side, z };
      P.move(grid, p, 12 * side, 0);
      assert(Math.abs(p.x) > 24.39 && Math.abs(p.x) <= 24.47);
      assert(P.clear(grid, p.x, p.z));
      assert(!P.deck(p.x, z + 0.87));
      assert(P.floor(p.x, p.z) > 0.36);
    }
    const p = { x: 0.33 * side, z: 16 * side };
    P.move(grid, p, 0, 26 * side);
    assert(Math.abs(p.z) > 27.55 && Math.abs(p.z) <= 27.62);
    assert(!P.deck(2, p.z));
    assert(P.floor(p.x, p.z) > 0.5);
  }
  for (const [, x, z] of P.lookouts) assert(P.clear(grid, x, z));
  assert.equal(P.floor(0, 0), 0);
  assert(!P.deck(23.1, 6.36));
});
test("a sprint cannot jump a thin wall. Glancing movement slides along it", () => {
  const map = P.make();
  map.block(1, 0, 0.01, 3);
  const grid = map.finish(),
    p = { x: -1, z: 0 };
  P.move(grid, p, 12, 1.7);
  assert(p.x > 0.66 && p.x < 0.8);
  assert(Math.abs(p.z - 1.7) < 1e-8);
  assert(!P.visible(grid, p, { x: 2, z: 1.7 }));
  P.move(grid, p, 0, 2);
  assert(P.visible(grid, p, { x: 4, z: 3.7 }));
  P.move(grid, p, 2, 0);
  assert(p.x > 2.64);
});
test("collision follows world-space masonry but leaves a traversable arch and low paving", () => {
  const map = P.make();
  const beam = new Float32Array([0, 0, 0, 3, 0, 0, 3, 1, 0, 0, 1, 0]);
  const pairs = [0, 1, 2, 0, 2, 3];
  map.mesh(beam, pairs, transform(3, 0, -5));
  map.mesh(beam, pairs, transform(-1.5, 3, -5));
  map.mesh(beam, pairs, transform(-1.5, -0.5, -5));
  const turn = transform(7, 0, -5);
  turn[0] = turn[10] = 0;
  turn[2] = 1;
  turn[8] = -1;
  map.mesh(beam, pairs, turn);
  const grid = map.finish();
  assert(!P.clear(grid, 4.5, -5));
  assert(!P.clear(grid, 7, -3.7));
  assert(P.clear(grid, 8, -5));
  assert(P.visible(grid, { x: 0, z: 0 }, { x: 0, z: -13 }));
  assert.deepEqual(P.nearest(grid, 1, 4), { x: 1, z: 4 });
  const p = P.nearest(grid, 4, -5);
  assert(P.clear(grid, p.x, p.z));
  assert(Math.hypot(p.x - 4, p.z + 5) <= 0.36);
});
test("a rotated triangle leaves the open corner of its bounding rectangle accessible", () => {
  const map = P.make();
  map.mesh([0, 1, 0, 4, 1, 4, 3, 1, 4], null, transform());
  const grid = map.finish();
  assert(!P.clear(grid, 1.7, 2));
  assert(P.clear(grid, 3.6, 0.46));
  assert(P.clear(grid, 0.22, 3.57));
  const pos = { x: 0, z: 9.21 };
  assert.equal(P.move(grid, pos, 0, 0), 0);
});
