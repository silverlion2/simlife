"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../../js/frost/hearth-seat");
const L = require("../../js/frost/lodge");
const B = require("../../js/frost/borough");
const G = require("../../js/frost/harbor-drawings");

const dirs = [0, 1, 2, 3];
const put = (at, k = 1, r = 0, c = 3) => ({ at, k, r, c });
const room = (...items) => ({ ...L.blank(), items });
const next = (at, r) => L.grid(at % L.width + [0, 1, 0, -1][r], Math.floor(at / L.width) + [1, 0, -1, 0][r]);
const middle = (at) => L.center({ at });
function local(seat, side, fore) {
  const a = seat.r * Math.PI / 2;
  return {
    x: seat.x + side * Math.cos(a) + fore * Math.sin(a),
    z: seat.z - side * Math.sin(a) + fore * Math.cos(a),
  };
}

// The companion rig keeps shoulders inside .4 m and the extended boot
// pair inside .29 m. Test against whole furniture cells, including a tall
// candle stand on the other side of the bench's narrow centre seam.
function clearance(p, seat) {
  const host = p.items.find(a => a.at === seat.at);
  assert.ok(host && host.k === seat.kind && host.c === seat.dye);
  assert.ok(L.area(host).includes(seat.cell));
  assert.equal(seat.front, next(seat.cell, seat.r));
  assert.ok(!L.reserved(seat.front) && seat.front >= 0);
  const q = L.center(host);
  const distance = Math.hypot(q.x - seat.x, q.z - seat.z);
  assert.ok(Math.abs(distance - (host.k === 14 ? .344 : 0)) < 1e-6);
  if (host.k === 14) assert.equal(seat.r % 2, host.r % 2);
  if (host.k === 1) assert.equal(seat.r, host.r);
  for (const [half, rear, tip] of [[.4, -.3, .44], [.29, .44, .82]]) {
    for (const side of [-half, half]) for (const fore of [rear, tip]) {
      const { x, z } = local(seat, side, fore);
      const at = L.spot(x, z);
      assert.ok(at >= 0 && !L.reserved(at));
      assert.ok(at === seat.front || L.area(host).includes(at), "pose out of its reserved space");
      const other = p.items[L.item(p, at)];
      assert.ok(!other || other === host, "touching another piece");
      assert.ok(!H.walkable(p, seat, x, z));
    }
  }
}

function travel(p, seat) {
  function reach(from, to) {
    const feet = { ...from };
    H.walk(p, seat, feet, to.x - from.x, to.z - from.z);
    assert.ok(Math.hypot(feet.x - to.x, feet.z - to.z) < 1e-6, JSON.stringify({ seat, from, to, feet }));
  }
  const door = { x: 0, z: 2.572 };
  assert.ok(H.walkable(p, seat, door.x, door.z));
  reach(door, middle(L.entrance));
  const seen = new Set([L.entrance]);
  for (const at of seen) for (const r of dirs) {
    const j = next(at, r);
    if (j < 0) continue;
    const q = middle(j);
    if (!L.walkable(p, q.x, q.z)) continue;
    // Exercise both directions of every original connection, not just
    // one path or the nearest reachable point in each cell.
    reach(middle(at), q);
    seen.add(j);
  }
  assert.ok(seen.has(L.hearth));
  assert.ok(seen.has(seat.front));
  for (const side of [-.12, 0, .12]) {
    const eye = local(seat, side, .94);
    assert.ok(H.walkable(p, seat, eye.x, eye.z));
    reach(middle(seat.front), eye);
    reach(eye, middle(seat.front));
  }
}

test("the room drawings and all four gifted homes keep the entire visit possible", () => {
  const gifts = G.names.flatMap((_, i) => G.make(i).draft.filter(a => a.k === 1));
  assert.equal(gifts.length, 4);
  const featured = new Set();
  const layouts = [...L.styles.map((_, i) => L.template(i)), ...gifts.map(a => B.architect.room(a.craft))];
  for (const [i, p] of layouts.entries()) {
    const original = JSON.stringify(p);
    const seat = H.choose(p);
    assert.equal(JSON.stringify(p), original);
    if (i === 4) {
      assert.equal(seat, null, "empty room");
      continue;
    }
    assert.ok(seat, "missing seat in drawing " + i);
    if (i >= L.styles.length) featured.add(seat.kind);
    assert.deepEqual(H.choose(L.read(L.pack(p))), seat);
    assert.deepEqual(H.choose({ ...p, items: p.items.slice().reverse() }), seat);
    for (const rug of [0, 1, 2, 3]) {
      const look = p.look.slice();
      look[2] = rug;
      assert.deepEqual(H.choose({ ...p, look }), seat);
    }
    clearance(p, seat);
    travel(p, seat);
  }
  assert.deepEqual(featured, new Set([1, 2, 14]));
});

test("every valid single seat orientation along a wall, hearth and threshold respects its available fronts", () => {
  for (const k of [1, 2, 14]) for (const r of dirs) for (let at = 0; at < L.size; at++) {
    const item = put(at, k, r);
    const p = room(item);
    const seat = H.choose(p);
    if (L.check(p)) {
      assert.equal(seat, null);
      continue;
    }
    const fronts = k === 1 ? [r] : k === 2 ? dirs : [r, (r + 2) % 4];
    const possible = L.area(item).some(i => fronts.some(d => {
      const j = next(i, d);
      return j >= 0 && !L.reserved(j);
    }));
    assert.equal(!!seat, possible, JSON.stringify(item));
    if (seat) clearance(p, seat);
  }
});

test("a single open aisle selects one cushion and one direction without displacing anything", () => {
  for (const r of dirs) for (const k of [1, 2, 14]) {
    const seat = put(L.grid(2, 3), k, k === 2 ? (r + 2) % 4 : r, 5);
    for (const cell of L.area(seat)) {
      const front = next(cell, r);
      const pad = L.area(seat);
      const edges = new Set(pad.flatMap(i => dirs.map(d => next(i, d))));
      const blocks = [...edges].filter(i => i !== front && !pad.includes(i)).map(i => put(i, 7));
      const p = room(seat, ...blocks);
      const s = H.choose(p);
      assert.ok(s && s.r === r && s.cell === cell && s.front === front);
      clearance(p, s);
      travel(p, s);
      assert.equal(H.choose(room(...p.items, put(front, 4))), null);
    }
  }
});

test("a host cannot sit in a sealed alcove or against a neighbouring table", () => {
  const wall = Array.from({ length: L.depth }, (_, row) => put(L.grid(1, row), 3));
  const sealed = room(put(18), ...wall);
  assert.equal(L.check(sealed), "");
  assert.equal(H.choose(sealed), null);
  const alternate = room(...sealed.items, put(24, 2));
  assert.equal(H.choose(alternate).at, 24);
  assert.equal(H.choose(room(put(20), put(29, 10))), null);
  assert.equal(H.choose(room(put(20, 7), put(29, 14), put(29))), null);
  assert.equal(H.choose(null), null);
});

test("visitors slide past the boots at speed and use unmodified walking in empty rooms", () => {
  const p = room(put(21));
  const seat = H.choose(p);
  for (const hz of [1, 24, 30, 60, 120]) {
    const feet = local(seat, 0, 2);
    for (let j = 0; j < hz; j++) H.walk(p, seat, feet, 0, -4 / hz);
    assert.ok(feet.z - seat.z >= .89 && feet.z - seat.z < .97);
    H.walk(p, seat, feet, 1.3, -.32);
    assert.ok(feet.x - seat.x > 1.29 && feet.z - seat.z < .82);
    const before = { ...feet };
    H.walk(p, seat, feet, 13, 5);
    H.walk(p, seat, feet, NaN, 0);
    assert.deepEqual(feet, before);
  }
  const a = middle(L.entrance), b = { ...a };
  for (const [x, z] of [[-1, -5], [3, 2], [0, 8], [-6, -3]]) {
    H.walk(p, null, a, x, z);
    L.walk(p, b, x, z);
    assert.deepEqual(a, b);
  }
});
