"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const E = require("../../js/frost/edging"),
  A = require("../../js/frost/arsenal"),
  F = require("../../js/frost/model"),
  J = require("../../js/frost/journal"),
  K = require("../../js/frost/kits"),
  B = require("../../js/frost/brace"),
  R = require("../../js/frost/shieldrush"),
  G = require("../../js/frost/guardface");
const load = (s) => F.load(JSON.stringify(s), s.time);
test("a paid bracket stays with its own shield through storage, dye, replacement and an old save", () => {
  const g = new F.World(F.initial(2386)),
    s = g.s;
  const old = structuredClone(s.equip[9]);
  assert.deepEqual(load(s), s);
  assert(A.refit(g, 9, 2, 1, 2));
  const plan = structuredClone(s);
  for (let i = 0; i < 12; i++) if (i !== 9) assert(!A.quote(g, i, "edging", 2));
  for (const id of [-1, 5, 0, 0.5, "2", null, NaN, Infinity]) assert(!A.quote(g, 9, "edging", id));
  assert.deepEqual(A.quote(g, 9, "edging", 1).cost, E.cost);
  assert(!A.temper(g, 9, "edging", 1));
  assert.deepEqual(plan, s);
  s.stock[3] = 1;
  const paid = s.stock.map((v, i) => v - E.cost[i]);
  for (const id of [2, 0, 1, 4, 3]) {
    assert(A.temper(g, 9, "edging", id));
    assert(!A.temper(g, 9, "edging", id));
    assert.equal(g.attributes.edging, id);
    assert.equal(E.worn(g), id);
    assert.deepEqual(s.equip[9].imprint, { ...plan.equip[9].imprint, edging: id });
    assert.deepEqual(s.stock, paid);
    assert.deepEqual(load(s), s);
  }
  assert(K.save(g, 0, "护舷"));
  s.bag.push(old);
  assert(g.equip(0));
  assert.equal(E.worn(g), 0);
  assert.deepEqual(K.find(s.bag, 9, "舷侧翼板", 0), [0]);
  assert.deepEqual(A.quote(g, 9, "edging", 2).cost, E.cost);
  assert(K.apply(g, 0));
  assert.equal(E.worn(g), 3);
  assert(A.refit(g, 9, 1, 4, 1));
  assert.equal(E.worn(g), 3);
  assert.deepEqual(load(s), s);
  const piece = s.equip[9];
  for (const bad of [{ edging: "1" }, { edging: 0.5 }, { edging: null }, { edging: 5 }, { forged: false }])
    assert(!A.validItem({ ...piece, imprint: { ...piece.imprint, ...bad } }));
  assert(!A.validItem({ ...piece, slot: 4 }));
  assert(g.enter(0));
  assert(!A.temper(g, 9, "edging", 4));
  assert.equal(E.worn(g), 3);
});
test("a normal shot on the workbench is a physical strike on the right fold, including the unmodified boss", () => {
  for (let s = 0; s < 3; s++) {
    assert(!G.fitting(s, 0));
    for (let id = 0; id < 5; id++) {
      const actual = G.gauges[s]
        .map((point) => {
          const hit = G.proof(s, id, point);
          if (!hit) return ".";
          if (hit.edging) {
            assert(hit.rim);
            assert.equal(hit.edging, id);
          }
          assert(hit.z > 0 && Number.isFinite(hit.y + hit.x));
          return hit.edging || "b";
        })
        .join("");
      assert.equal(actual, ["....b", "1...b", ".2..b", "..33b", "...4b"][id]);
      assert(!G.proof(s, id, [0.86, 0.94]));
      const shape = G.fitting(s, id);
      if (!shape) continue;
      assert.equal(G.fitting(s, id), shape);
      assert(shape.width > 0.67 && shape.width < 1.3);
      // Each panel has a back. Reuse identical seams on neighbouring
      // triangles to avoid cracks or invisible, one-sided extensions.
      const edges = new Map();
      for (const { a, b, c } of shape.triangles) {
        assert([a, b, c].flat().every(Number.isFinite));
        for (const [v, w] of [
          [a, b],
          [b, c],
          [c, a],
        ]) {
          const key = [v.join(","), w.join(",")].sort().join("/");
          assert.notDeepEqual(v, w);
          edges.set(key, (edges.get(key) || 0) + 1);
        }
      }
      assert([...edges.values()].every((c) => c === 2));
    }
    assert.equal(B.form(s, 1).drain, B.form(s).drain + 2);
    assert(B.form(s, 3).arc > B.form(s).arc);
    assert(R.face(s, 1, 3).w > R.face(s, 1).w);
    assert.equal(R.face(s, 1, 2).w, R.face(s, 1).w);
  }
});
test("only the edge transmits the new effort and velocity, without changing the perfect block", () => {
  for (const id of [1, 2, 3, 4]) {
    const g = new F.World(F.initial(431));
    g.s.stock[3] = 1;
    assert(A.temper(g, 9, "edging", id));
    assert(g.enter(0));
    const ordinary = { missile: false, boss: false, side: 0.91, load: 1, angle: 0, stop: { rim: true } };
    const caught = { ...ordinary, stop: { rim: true, edging: id } };
    const brace = g.art.brace;
    assert.equal(B.absorb(g, { ...caught, strong: true }), 0);
    assert.equal(brace.spent, 0);
    assert.equal(B.cost(ordinary), 29);
    brace.raised = true;
    assert.equal(B.absorb(g, ordinary), 0.32);
    assert.equal(B.absorb(g, caught), 0.32);
    assert(Math.abs(caught.speed - ordinary.speed * E.patterns[id].push) < 1e-6);
    assert.equal(caught.paid, B.cost(caught));
    assert.equal(caught.paid < ordinary.paid, id === 4);
  }
});
test("the journal retains the starting bracket and actual flange count without expanding old entries", () => {
  const g = new F.World(F.initial(931));
  g.s.stock[3] = 3;
  assert(A.temper(g, 9, "edging", 2));
  assert(g.enter(0));
  g.tally.blocked = 3;
  g.tally.rimHits = 2;
  g.finish(false);
  const r = g.s.fights[0];
  assert.deepEqual(r.edging, [2, 2]);
  assert.deepEqual(load(g.s).fights, [r]);
  for (const edging of [[1], [1, 2, 3], [0, 0], [3, 4], [1, -1], [5, 0], ["3", 2], null, {}, [1, 0.1]])
    assert(!J.valid([{ ...r, edging }]));
  g.home();
  assert(A.temper(g, 9, "edging", 0));
  assert(g.enter(0));
  g.finish(false);
  assert(!Object.hasOwn(g.s.fights[0], "edging"));
  assert.deepEqual(load(g.s).fights, g.s.fights);
});
