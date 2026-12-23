"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  C = require("../../js/frost/catacomb");
test("all streets have a safe path, the final gate blocks approach until opened, motion and pursuit share one floor", () => {
  const sigs = new Set();
  for (let i = 0; i < 144; i++) {
    const s = C.make(i % 3, Math.imul(26388327, i) >>> 0),
      a = s.rooms[C.dock],
      b = s.rooms[C.keep];
    assert.equal(s.rooms.length, 14);
    const wheels = s.rooms.filter((r) => r.kind === "sluice");
    assert.equal(wheels.length, 2);
    assert(wheels[0].x * wheels[1].x < 0);
    assert(s.rooms.filter((r) => r.kind === "offering").length === 2);
    const p = C.field(s, a);
    for (const r of s.rooms) {
      assert.equal(p.d[C.index(r.x, r.z)] < 0, r === b);
      assert(C.inside(s, r.x, r.z));
    }
    assert.equal(C.path(s, a, b).length, 0);
    const gate = C.point(s.door[1]);
    assert(!C.inside(s, gate.x, gate.z));
    const test = { x: gate.x, z: gate.z + 2 };
    C.move(s, test, 0, -6);
    assert(test.z > gate.z);
    assert(C.unlock(s));
    assert(!C.unlock(s));
    const q = C.field(s, a);
    assert.notEqual(p, q);
    for (let j = 0; j < C.tiles; j++) if (C.free(s, j)) assert(q.d[j] >= 0);
    for (const r of s.rooms) {
      const path = C.path(s, a, r);
      const f = { x: a.x, z: a.z };
      assert(path.length > 0);
      for (const t of path) {
        assert(C.line(s, f, t, 0.232));
        C.move(s, f, t.x - f.x, t.z - f.z);
        assert(C.distance(f, t) < 0.01);
      }
      assert(C.distance(f, r) < 0.01);
    }
    sigs.add(s.rooms.map((r) => r.kind + r.links.join("")).join("/"));
  }
  assert.equal(sigs.size, 144);
});
test("a pursuit field routes around every buttress and can be reused by a pack", () => {
  for (let k = 0; k < 12; k++) {
    const s = C.make(k % 3, k + 17),
      a = s.rooms[C.dock];
    C.unlock(s);
    const cache = C.field(s, a);
    for (const r of s.rooms) {
      const mover = { x: r.x, z: r.z };
      let steps = 0;
      for (; steps < 1200 && C.distance(mover, a) > 0.31; steps++) {
        const p = C.steer(s, mover, a);
        assert(p);
        const d = Math.max(C.distance(mover, p), 0.285);
        C.move(s, mover, (0.285 * (p.x - mover.x)) / d, (0.285 * (p.z - mover.z)) / d);
      }
      assert(steps < 1200, JSON.stringify({ k, id: r.id, mover }));
      assert.equal(cache, C.field(s, a));
    }
  }
});
test("charting is local, seeded and stable and does not reveal the far side of a closed gate", () => {
  const s = C.make(0, 112),
    copy = C.make(0, 112);
  assert.deepEqual(s.tiles, copy.tiles);
  assert.deepEqual(s.columns, copy.columns);
  assert.deepEqual(s.rooms, copy.rooms);
  const door = C.point(s.door[1]),
    b = s.rooms[C.keep];
  const north = { x: door.x, z: door.z - 2 * C.world },
    south = { x: door.x, z: door.z + 2 * C.world };
  assert(!C.line(s, north, south));
  C.reveal(s, south);
  assert(!s.seen[C.index(north.x, north.z)]);
  assert(!b.known);
  const v = s.version;
  assert(!C.reveal(s, south));
  assert.equal(s.version, v);
  C.unlock(s);
  C.reveal(s, south);
  assert(C.line(s, north, south));
  assert(s.seen[C.index(north.x, north.z)]);
  assert(!C.inside(s, Infinity, 4));
  assert(!C.inside(s, 100, -100));
  assert.deepEqual(C.path(s, south, { x: NaN, z: 44 }), []);
});

test("every furnished station has a clear apron and every obstacle belongs to one station", () => {
  for (let seed = 0; seed < 213; seed++) {
    const m = C.make(seed % 3, Math.imul(seed, 2654435761) >>> 0);
    let total = 0;
    for (const room of m.rooms) {
      if (!room.fixture) continue;
      const { base, x, z } = room.fixture;
      assert.equal(C.index(x, z), base);
      assert.equal(C.furnishing(m, base).room, room.id);
      assert(!C.inside(m, x, z));
      assert(C.inside(m, room.x, room.z, 0.652));
      const size = ["trade", "prison"].includes(room.kind) ? 3 : 1;
      total += size;
      for (let i = 0; i < size; i++) assert.equal(C.furnishing(m, base + i - (size - 1) / 2).room, room.id);
    }
    assert.equal(total, 13);
    assert.equal(m.blocks.filter((n) => n === 2).length, total);
  }
});
