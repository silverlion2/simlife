"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { opening, nights } = require("./first-snow");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/stitch");
const R = require("../../js/frost/road-silk");
const P = require("../../js/frost/quaypatterns");
const A = B.architect;
const samples = [...W.samples, ...R.patterns];
const glazed = (id, n = 0, i = n) => {
  const p = P.prime(id, n % A.families[id].designs.length);
  return { ...p, craft: A.decorate(p.craft, samples[i % samples.length]) };
};
const site = (g, i) => B.ownerMap(g.s.civic.south.tiles)[i];
test("each of the four building sheets can frame any banner or regional motif without changing the nine component digits", () => {
  for (const [id, v] of Object.entries(A.families)) {
    for (const [, base] of v.designs)
      for (const art of samples) {
        const craft = A.decorate(base, art);
        assert(A.valid(v.k, craft), id);
        assert.equal(A.pattern(craft), art);
        assert.equal(A.decorate(craft, W.blank), base);
        assert.equal(A.decorate(craft, art), craft);
        assert.equal(A.decorate(craft, "8".repeat(625)), craft);
        assert.match(A.label({ k: v.k, craft }), /釉/);
        assert.equal(craft.length, W.length + 10);
        for (let i = 0; i < 9; i++) {
          const edited = A.set(craft, i, 0);
          assert(A.valid(v.k, edited));
          assert.equal(A.pattern(edited), art);
          assert.equal(A.decorate(edited, W.blank), A.set(base, i, 0));
        }
      }
  }
  assert.equal(
    A.height({ k: 21, craft: A.decorate(A.empty, samples[0]) }),
    A.height({ k: 21, craft: A.empty })
  );
});
test("reject malformed suffixes, blank or framed fabric, invalid component digits and broken saves before repricing the street", () => {
  const craft = glazed("house").craft;
  const base = craft.slice(0, 9) + ".";
  const g = opening({ farm: true });
  const before = structuredClone(g.s);
  const original = site(g, 24);
  for (const bad of [
    craft.slice(0, -1),
    craft + " ",
    craft + "<",
    craft.replace(".", "!"),
    "9" + craft.slice(1),
    base + W.encode({ dots: samples[0], edge: 1 }),
    base + W.encode({ dots: W.blank, edge: 0 }),
    base + W.encode({ dots: W.samples[1], edge: 0 }).slice(0, -3) + "!!!",
    craft + craft.slice(9),
    base + "000000000",
  ]) {
    assert(!A.valid(original.k, bad));
    assert(!P.good("house", { ...glazed("house"), craft: bad }));
    const op = P.finish(original, { ...glazed("house"), craft: bad });
    const q = B.quote(g.s, [op]);
    assert(q.error && !C.develop(g, q));
    const copy = structuredClone(g.s);
    B.ownerMap(copy.civic.south.tiles)[24].craft = bad;
    assert.equal(B.readDesign(copy.civic.south.tiles), null);
    assert.throws(() => F.load(JSON.stringify(copy), copy.time));
  }
  assert.deepEqual(g.s, before);
});
test("a full set of 16 visual drawers survives JSON and cross-sheet undo without storing a household or its stock", () => {
  const drawers = Object.fromEntries(
    P.families.map((id, j) => [id, Array.from({ length: P.slots }, (_, i) => glazed(id, i, i + j * 2))])
  );
  const raw = JSON.stringify(drawers);
  assert(raw.length > 4096);
  assert.deepEqual(P.read(raw), drawers);
  const spoiled = structuredClone(drawers);
  spoiled.street[1].craft += "?";
  spoiled.house[2].l = 100;
  drawers.street[1] = null;
  assert.deepEqual(P.read(JSON.stringify(spoiled)), drawers);
  assert.deepEqual(P.read(" ".repeat(8193) + raw), P.read(""));
  const s = P.begin({ net: { cells: [] }, selected: -1 });
  for (const id of P.families) P.edit(s, id, drawers[id][0]);
  assert.equal(s.undo.length, 4);
  for (const id of [...P.families].reverse()) {
    P.recall(s, true);
    assert.equal(A.pattern(s.pages[id].craft), null);
  }
  for (const id of P.families) {
    P.recall(s, false);
    assert.deepEqual(s.pages[id], drawers[id][0]);
  }
});
test("195 individual street pictures survive the largest legal plan and player save; replay still owes every road", () => {
  const plain = B.initial().tiles[0];
  const tiles = B.ground.map((at, i) => ({
    ...plain,
    at,
    craft: A.decorate(A.empty, W.stroke(W.blank, i, i, 1 + (i % 7))),
  }));
  assert.equal(new Set(tiles.map((t) => t.craft)).size, 195);
  const list = B.design(tiles);
  const raw = JSON.stringify(list);
  assert(raw.length > 64000 && raw.length < 128000);
  assert.deepEqual(B.readDesign(JSON.parse(raw)), list);
  const g = opening({ farm: true });
  const s = g.s;
  s.civic.south = { ...B.initial(), tiles };
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  const replay = B.applyDesign([plain], list, 1);
  assert.equal(replay.skipped, 0);
  const prices = (b) => B.quote({ ...s, civic: { ...s.civic, south: B.initial() } }, b);
  const q = prices(replay.ops);
  assert.equal(q.error, "");
  assert.deepEqual(B.design(q.tiles), list);
  const simple = prices(B.ground.filter((at) => at !== B.gate).map((at) => B.place(at)));
  assert.deepEqual(q.payment, simple.payment);
  assert(q.payment.some(Boolean));
  assert(!q.afford);
  assert.equal(B.applyDesign(q.tiles, list, 1).ops.length, 0);
});
test("a saved street, sign and shop keep separate pictures, services and residents after a new banner, another night and restoration", () => {
  const painted = opening({ farm: true }),
    plain = opening({ farm: true });
  const pages = [
    [24, "house"],
    [25, "street"],
    [77, "yard"],
  ];
  for (const g of [painted, plain]) {
    nights(g, 3);
    const ops = pages.map(([at, id], i) => {
      const p = g === painted ? glazed(id, 0, i) : P.prime(id);
      return { ...P.finish(site(g, at), p), permit: 1, h: 18, l: 3, ale: 200, loaves: 999 };
    });
    const stock = g.s.stock.slice();
    const q = B.quote(g.s, ops);
    assert.deepEqual(q.payment, [0, 0, 0, 0, 0]);
    assert(q.changed && C.develop(g, q));
    assert.deepEqual(g.s.stock, stock);
    g.s.stitch = { v: 1, on: true, dots: samples[7], edge: 0 };
    nights(g, 1);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
  for (const [i, [at]] of pages.entries()) {
    const t = site(painted, at);
    assert.equal(A.pattern(t.craft), samples[i]);
    assert.deepEqual({ ...t, craft: A.decorate(t.craft, W.blank) }, site(plain, at));
  }
  assert.deepEqual(painted.s.stock, plain.s.stock);
  assert.deepEqual(painted.s.civic.south.last, plain.s.civic.south.last);
});
