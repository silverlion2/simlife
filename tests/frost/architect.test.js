"use strict";
const assert = require("node:assert/strict"),
  { test } = require("node:test");
const B = require("../../js/frost/borough"),
  A = B.architect,
  P = require("../../js/frost/quaypatterns"),
  F = require("../../js/frost/model"),
  C = require("../../js/frost/civic");
const { opening, nights } = require("./first-snow");
const id = (s) => B.index(s.charCodeAt(0) - 65, Number(s.slice(1)) - 1);
const site = (g, s) => B.ownerMap(g.s.civic.south.tiles)[id(s)];
const newLot = (s, k = 0) => B.place(id(s), k);
const rise = (s) => ({ op: "rise", at: id(s) });
const noCharge = [0, 0, 0, 0, 0];
function commit(g, ops, expected = noCharge) {
  const q = B.quote(g.s, ops);
  assert.deepEqual(q.payment, expected);
  assert(q.afford && q.changed && C.develop(g, q), q.error || "draft rejected");
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return q;
}
function board(g, start = null) {
  const q = B.quote(g.s, []);
  return { q, net: B.network(q.tiles), selected: start ? id(start) : -1, mode: "inspect" };
}
function stamp(g, brush, start, end, preset = 0) {
  const page = P.prime(brush, preset);
  const d = {
    ...board(g),
    mode: "stamp",
    brush,
    ...page,
    color: page.c,
    drag: { road: true, start: id(start) },
  };
  return P.stamp(d, id(end));
}
test("visual codes are a complete, bounded family, including reserved slots and old bare parcels", () => {
  for (const [family, group] of Object.entries(A.families)) {
    assert.equal(A.family(group.k), family);
    assert.equal(A.valid(group.k, undefined), true);
    for (const bad of [
      null,
      12,
      ["000000000"],
      {},
      false,
      "01",
      "a00000000",
      "0000000000",
      "000000000\n",
      "x<script>",
    ]) {
      assert.equal(A.valid(group.k, bad), false);
    }
    for (const [name, craft, c] of group.designs) {
      assert(A.valid(group.k, craft), name);
      assert.equal(A.label({ k: group.k, craft }), name);
      assert(P.good(family, { craft, c, r: 0 }));
    }
    for (let i = 0; i < 9; i++) {
      const size = group.fields[i]?.[1].length || 1;
      assert(A.valid(group.k, A.set(A.empty, i, size - 1)));
      assert(!A.valid(group.k, A.set(A.empty, i, size)));
    }
  }
  for (const k of [-1, 4, 10, 16, 18, 22, "2"]) assert(!A.valid(k, A.empty));
});
test("local favourite drawers are inert, capped, validated independently, and keep their undo history separate", () => {
  const d = board(opening({ farm: true }), "H2");
  const a = P.begin(d);
  const original = structuredClone(a.pages.house);
  const page = P.prime("house", 3);
  P.edit(a, "house", page);
  P.edit(a, "court", P.prime("court", 3));
  assert.equal(a.undo.length, 2);
  P.recall(a, true);
  P.recall(a, true);
  assert.deepEqual(a.pages.house, original);
  P.recall(a, false);
  assert.deepEqual(a.pages.house, page);
  assert(!d.q.changed);
  const idx = P.read(
    JSON.stringify({
      house: [{ ...page, l: 4, h: 19, permit: 1 }, null, { ...page, r: 10 }, page, page],
      yard: [{ ...page, craft: A.empty, r: 1 }],
    })
  );
  assert.deepEqual(idx.house, [page, null, null, page]);
  assert.deepEqual(idx.yard, [null, null, null, null]);
  for (const raw of [undefined, "{", null, "null", "[]", " ".repeat(5000)]) {
    assert.deepEqual(P.read(raw).house, [null, null, null, null]);
  }
  for (let n = 0; n < 150; n++) P.edit(a, "house", P.prime("house", n % 3));
  assert.equal(a.undo.length, 80);
  assert.equal(a.redo.length, 0);
});
test("a rectangle skips houses, farm, bridge and occupied ground, charges for bare ground once", () => {
  const g = opening({ farm: true });
  nights(g);
  const untouched = structuredClone(g.s.civic.south.tiles);
  const q = stamp(g, "court", "F1", "J4", 5);
  assert(!q.error);
  assert.equal(q.ops.length, 9);
  assert.deepEqual(
    q.ops.map((o) => B.address(o.at)),
    ["F1", "G1", "F2", "G2", "F3", "G3", "F4", "G4", "H4"]
  );
  commit(g, q.ops, [9, 0, 0, 0, 9]);
  const cells = B.ownerMap(g.s.civic.south.tiles);
  for (const old of untouched) assert.deepEqual(old, cells[old.at]);
  assert.equal(stamp(g, "court", "F1", "J4", 5).ops.length, 0);
  const changed = stamp(g, "court", "G4", "F1", 3);
  assert.equal(changed.ops.length, 8);
  commit(g, changed.ops);
  const model = board(g, "H2");
  model.studio = P.begin(model);
  assert.equal(P.lot(model).h, site(g, "H2").h);
  assert.equal(P.target(model).at, id("H2"));
  model.studio.id = "court";
  assert.equal(P.target(model), null);
  assert.equal(P.lot(model).k, 21);
  assert(stamp(g, "yard", "F1", "G4").error);
});
test("public designation buys the exact standard garden services and price and can be replanted", () => {
  const g = opening({ farm: true });
  nights(g);
  const bonus = () => B.crew(B.network(g.s.civic.south.tiles), 0).by.get(id("H3")).score;
  const before = bonus();
  commit(g, stamp(g, "court", "H4", "H4", 2).ops, [1, 0, 0, 0, 1]);
  assert.equal(bonus(), before);
  commit(g, [rise("H4")], [3, 1, 0, 0, 2]);
  assert.equal(bonus(), before + 1);
  assert.equal(site(g, "H4").l, 2);
  const plan = B.design(g.s.civic.south.tiles);
  assert(
    B.quote(F.initial(0), B.applyDesign(B.initial().tiles, plan, 1).ops).tiles.some(
      (t) => t.k === 21 && t.l === 2
    )
  );
  commit(g, [P.finish(site(g, "H4"), {}, true)]);
  assert.equal(site(g, "H4").k, 10);
  assert.equal(bonus(), before + 1);
  const d = board(g, "H4");
  d.studio = P.begin(d);
  assert.equal(P.lot(d).l, 2);
  commit(g, [P.finish(P.target(d), P.prime("court", 3))]);
  assert.equal(bonus(), before + 1);
  assert.equal(site(g, "H4").k, 21);
  commit(g, [{ op: "move", from: id("H4"), at: id("G3"), r: 1 }]);
  assert.equal(bonus(), before);
  assert(!B.network(g.s.civic.south.tiles).by.get(id("G3")).linked);
  assert(B.quote(g.s, [rise("G3")]).error);
  assert.deepEqual(B.quote(g.s, [{ op: "remove", at: id("G3") }]).credit, [2, 0, 0, 0, 1]);
});
test("aprons touch each existing workshop once; a painted gate remains paved after dismantling", () => {
  const g = opening({ farm: true });
  nights(g, 3);
  const q = stamp(g, "yard", "I1", "J6", 1);
  assert.deepEqual(
    q.ops.map((o) => B.address(o.at)),
    ["J1", "J2", "J5"]
  );
  commit(g, q.ops);
  assert.equal(site(g, "J6").craft, P.prime("yard", 1).craft);
  assert.equal(site(g, "J3").craft, undefined);
  const b = () => B.network(g.s.civic.south.tiles).bridge.cost[id("I6")];
  commit(g, [rise("I3")], [0, 1, 0, 0, 1]);
  const steps = b();
  commit(g, stamp(g, "street", "I1", "I6", 2).ops);
  assert.equal(b(), steps);
  const prev = structuredClone(site(g, "I3"));
  const gate = newLot("I3", 17);
  commit(g, [gate], B.types[17].cost);
  assert.equal(site(g, "I3").craft, prev.craft);
  assert.equal(site(g, "I3").c, prev.c);
  commit(
    g,
    [{ op: "remove", at: id("I3") }],
    B.types[17].cost.map((n) => (Math.floor(n / 2) ? -Math.floor(n / 2) : 0))
  );
  assert.deepEqual(site(g, "I3"), prev);
  assert.equal(b(), steps);
  assert(stamp(g, "street", "I1", "H2").error);
});
test("finishes cannot invent a workshop, move a pantry, switch footprint or smuggle levels", () => {
  const g = opening({ farm: true });
  nights(g, 3);
  const q = P.finish(site(g, "J5"), P.prime("yard"));
  const before = structuredClone(g.s);
  for (const fake of [
    { k: 1 },
    { k: 21 },
    { r: 1 },
    { craft: undefined },
    { craft: "000000001" },
    { at: id("J6") },
    { at: id("F4") },
    { c: -1 },
  ]) {
    const draft = B.quote(g.s, [{ ...q, ...fake }]);
    assert(draft.error);
    assert(!C.develop(g, draft));
    assert.deepEqual(g.s, before);
  }
  const old = site(g, "J5");
  commit(g, [{ ...q, h: 19, l: 3, permit: 1, loaves: 200, ale: 200 }]);
  assert.deepEqual(site(g, "J5"), { ...old, c: q.c, craft: q.craft });
  const bad = structuredClone(g.s);
  bad.civic.south.tiles.find((t) => t.k === 20).craft = "111111111";
  assert(!B.valid(bad.civic.south, 1, true));
  assert.throws(() => F.load(JSON.stringify(bad), bad.time));
});
