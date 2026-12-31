"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const B = require("../../js/frost/borough");
const A = B.architect;
const L = require("../../js/frost/lodge");
const P = require("../../js/frost/quaypatterns");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const W = require("../../js/frost/stitch");
const { opening, nights } = require("./first-snow");
const chair = (at, k = 1, r = 0) => ({ at, k, r, c: 3 });
const design = (...items) => ({ ...L.blank(), items });
const only = (plan, n) => L.change(plan, -1, chair(n));
const bad = (q) => {
  assert(L.check(q));
  assert.equal(L.pack(q), "");
};
const plain = "000000000";
function home(g) {
  return B.ownerMap(g.s.civic.south.tiles)[24];
}
test("each starter room reserves the walk in from the door, is editable and canonically reversible", () => {
  assert.equal(L.styles.length, 5);
  for (let i = 0; i < L.styles.length; i++) {
    const p = L.template(i);
    const packed = L.pack(p);
    assert(!L.check(p));
    assert.equal(L.pack({ ...p, items: p.items.slice().reverse() }), packed);
    const out = L.read(packed);
    assert(Object.isFrozen(out.items));
    assert.equal(L.pack(out), packed);
    assert.equal(L.occupants(out)[L.entrance], -1);
    assert.equal(L.occupants(out)[L.hearth], -1);
    assert.equal(
      L.occupants(out).filter((i) => i !== -1).length,
      p.items.map((a) => L.area(a).length).reduce((a, b) => a + b, 0)
    );
    for (let j = 0; j < L.size; j++) {
      const { x, z } = L.center({ at: j });
      assert.equal(L.spot(x, z), j);
      if (L.item(p, j) >= 0) assert(!L.walkable(p, x, z));
      else if (j < 3 || j > 5) assert(L.walkable(p, x, z), [i, j, x, z].join());
    }
    for (const a of p.items) assert.equal(L.item(p, a.at), p.items.indexOf(a));
  }
});
// The player may design private alcoves. Only the supplied rooms promise
// a route to every open square and a good view of each cabinet front.
for (const [i, name] of L.styles.entries()) {
  test(name + " has a connected tour with the furniture facing the room", () => {
    const p = L.template(i);
    const steps = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const beyond = (at, [dx, dz]) => L.grid(at % L.width + dx, Math.floor(at / L.width) + dz);
    const open = (at) => {
      if (at < 0) return false;
      const { x, z } = L.center({ at });
      return L.walkable(p, x, z);
    };
    const seen = new Set([L.entrance]);
    for (const at of seen) {
      for (const step of steps) {
        const next = beyond(at, step);
        if (!open(next) || seen.has(next)) continue;
        const eye = L.center({ at }), dest = L.center({ at: next });
        L.walk(p, eye, dest.x - eye.x, dest.z - eye.z);
        assert.ok(Math.hypot(eye.x - dest.x, eye.z - dest.z) < 1e-6, "blocked from " + at + " to " + next);
        seen.add(next);
      }
    }
    for (let j = 0; j < L.size; j++) assert.equal(seen.has(j), open(j), "isolated square " + j);
    for (const a of p.items) {
      const label = L.names[a.k] + " at " + a.at;
      const adjacent = (dir) => L.area(a).map(at => beyond(at, dir));
      const reachable = (dir) => adjacent(dir).some(at => seen.has(at));
      assert.ok(steps.some(reachable), label + " is completely surrounded");
      if ([2, 5, 7].includes(a.k)) continue; // Round stool, tree and candelabrum.
      if (a.k === 1 || a.k === 14) {
        const hosts = adjacent(steps[a.r]).map(at => p.items[L.item(p, at)]?.k);
        assert.ok(hosts.some(k => k === 10 || k === 16), label + " faces away from its table");
      } else if (a.k === 10) {
        assert.ok(steps.some((dir, j) => (a.r + j) % 2 && reachable(dir)), label + " has no clear end");
      } else {
        assert.ok(reachable(steps[a.r]), label + " faces a wall or a blocked aisle");
      }
    }
  });
}

test("an item turns around its first square, never wraps a row and must leave a walkable hearth", () => {
  for (let k = 1; k < L.names.length; k++)
    for (let r = 0; r < 4; r++)
      for (let j = 0; j < L.size; j++) {
        const a = chair(j, k, r),
          p = design(a);
        const expected =
          (j % 9) + L.wide(k, r) <= 9 &&
          Math.floor(j / 9) + L.length(k, r) <= 7 &&
          !L.area(a).some(L.reserved);
        assert.equal(!L.check(p), expected, [k, r, j].join());
        if (expected) {
          const { x, z } = L.center(a),
            corners = L.area(a).map((at) => L.center({ at }));
          for (const c of corners) assert(Math.hypot(c.x - x, c.z - z) <= L.cell / 2 + 0.0001);
        }
      }
  const wall = Array.from({ length: L.width }, (_, i) => chair(i + 18));
  bad(design(...wall));
  const opening = design(...wall.slice(1));
  assert.equal(L.check(opening), "");
  bad(only(opening, 18));
  bad(design(chair(22, 9), chair(23)));
  bad(design(chair(28, 15), chair(29, 15)));
  bad(design(chair(26, 16)));
  bad(design(chair(44, 19)));
  bad(design(chair(20, 5, 4)));
  bad(design({ k: 3, at: 6, r: 1, c: 6 }));
  bad(design(chair(null)));
  bad(design(...Array.from({ length: 19 }, (_, i) => chair(19 + i))));
  assert.equal(L.spot(5, -2), -1);
});
test("first-person steps preserve the floor and slide along obstructions even over one long frame", () => {
  const p = design(chair(21, 11));
  const eye = L.center({ at: L.entrance });
  L.walk(p, eye, 0, -7);
  assert(eye.z > -0.33 && eye.z < -0.2);
  L.walk(p, eye, 3, -0.4);
  assert(eye.x > 2.96 && eye.z < -0.36);
  L.walk(p, eye, 9, 0);
  assert(eye.x < 4 && eye.x > 3.6);
  L.walk(p, eye, 0, -7);
  assert(eye.z > -3 && eye.z < -2.7);
  const at = { ...eye };
  L.walk(p, eye, NaN, 3);
  L.walk(p, eye, 1e9, 0);
  assert.deepEqual(eye, at);
  assert(!L.walkable(p, 0, -2.6) && !L.walkable(p, NaN, 0));
});
test("interiors never swallow an existing mural or leak into a non-home lot", () => {
  const blank = L.pack(L.blank());
  for (const plain of A.families.house.designs.map((q) => q[1])) {
    const pattern = A.decorate(plain, W.samples[1]);
    const code = A.furnish(pattern, L.template(3));
    assert.equal(A.furnish(code, null), pattern);
    assert.equal(A.pattern(code), W.samples[1]);
    assert.deepEqual(A.room(A.decorate(code, W.samples[3])), A.room(code));
    assert.deepEqual(A.room(A.set(code, 2, 3)), A.room(code));
    assert.equal(A.pattern(A.decorate(code, W.blank)), null);
    assert.equal(A.decorate(code, W.blank), A.furnish(plain, L.template(3)));
    assert.equal(L.pack(A.room(code)), L.pack(L.template(3)));
    assert(A.valid(1, code));
    for (const fake of [
      code + "x",
      code + "~",
      code.slice(0, -1),
      code.slice(0, -2) + "!!",
      code + blank,
      plain + "_" + blank,
      plain + "~H1004",
      plain + blank + pattern.slice(9),
    ]) {
      assert(!A.valid(1, fake), fake);
    }
  }
  for (let k = 0; k < B.types.length; k++) assert.equal(A.valid(k, plain + blank), k === 1);
  assert.equal(A.furnish(plain, design(chair(13))), plain);
  assert.equal(L.read("~H1not-a-room"), null);
});
test("copying a room is a visual zero-cost finish and survives repainting, a house permit and a save transfer", () => {
  const g = opening({ farm: true });
  nights(g, 4);
  const t = home(g),
    reserve = structuredClone(g.s.stock),
    worn = structuredClone(g.s.equip);
  const first = P.prime("house", 1);
  const craft = A.furnish(A.decorate(first.craft, W.samples[3]), L.template(3));
  const drawing = P.finish(t, { ...first, craft });
  const q = B.quote(g.s, [{ ...drawing, items: [{ weapon: "legend" }], l: 4, permit: 1, stock: [100] }]);
  assert(q.afford && q.changed);
  assert.deepEqual(q.payment, [0, 0, 0, 0, 0]);
  assert(C.develop(g, q));
  assert.deepEqual(g.s.stock, reserve);
  assert.deepEqual(g.s.equip, worn);
  assert.equal(home(g).craft, craft);
  assert(!home(g).items);
  assert.equal(home(g).l, 1);
  const up = B.quote(g.s, [{ op: "rise", at: t.at, permit: 1 }]);
  assert(C.develop(g, up));
  const restored = F.load(JSON.stringify(g.s), g.s.time);
  assert.deepEqual(restored, g.s);
  assert.equal(home(g).l, 2);
  assert.equal(home(g).craft, craft);
  assert.equal(B.readDesign(B.design(restored.civic.south.tiles)).find((a) => a.at === t.at).craft, craft);
  const forged = structuredClone(restored);
  forged.civic.south.tiles.find((a) => a.at === t.at).craft = craft + "-";
  assert.throws(() => F.load(JSON.stringify(forged), g.s.time));
});
test("a drawer with full rooms and pictures remains below the same shelf limit", () => {
  const d = P.read("");
  for (const id of P.families) {
    for (let i = 0; i < P.slots; i++) {
      const p = P.prime(id, i);
      const base = A.decorate(p.craft, W.samples[i]);
      p.craft = id === "house" ? A.furnish(base, L.template(i)) : base;
      d[id][i] = p;
    }
  }
  assert.deepEqual(P.read(JSON.stringify(d)), d);
});
