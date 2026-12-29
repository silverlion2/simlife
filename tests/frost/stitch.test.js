"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const W = require("../../js/frost/stitch");
const S = require("../../js/frost/flagstaff");
const T = require("../../js/frost/tour");

const restore = (s) => F.load(JSON.stringify(s), s.time);
const sample = (edge = 0, dots = W.samples[0]) => ({ v: 1, on: true, edge, dots });
const n = W.size,
  cells = n * n;
const index = (x, y) => y * n + x;
const sum = (dots) => dots.replaceAll("0", "").length;

test("a legacy dais stays untouched and either flag choice fits in a small local save", () => {
  const s = F.initial(Date.now()),
    initial = structuredClone(s);
  assert.deepEqual(s.stitch, W.initial());
  assert.equal(s.stitch.on, false);
  delete s.stitch;
  assert.deepEqual(restore(s), initial);
  delete s.flagstaff;
  const migrated = restore(s);
  assert.deepEqual(migrated.flagstaff, S.initial(true));
  assert.deepEqual(migrated.stitch, W.initial());
  for (const on of [false, true]) {
    for (const dots of [...W.samples, W.blank]) {
      const stitch = { ...sample(0, dots), on };
      assert(JSON.stringify(stitch).length < 1200);
      const current = { ...initial, stitch };
      assert.deepEqual(restore(current), current);
      assert.deepEqual(initial.stitch, W.initial());
      assert.equal(S.rerolls(current), S.rerolls(initial));
    }
  }
});
test("only a canonical weave or the empty default is accepted by the save decoder", () => {
  const s = F.initial(Date.now());
  const invalid = [
    null,
    false,
    0,
    [],
    {},
    W.blank,
    { ...W.initial(), on: true },
    { ...sample(), path: "M1 1" },
    { ...sample(), v: 2 },
    { ...sample(), on: 0 },
    { ...sample(), edge: 1 },
    { ...sample(), edge: 4, on: false },
  ];
  for (const dots of [
    null,
    1,
    [],
    W.blank.slice(1),
    W.blank + "0",
    "0".repeat(624) + "8",
    " ".repeat(cells),
    "<svg/>",
    W.blank.slice(1) + "\n",
  ]) {
    invalid.push({ ...sample(), dots });
    assert.equal(W.encode({ edge: 0, dots }), "");
  }
  for (const edge of [-1, 1.1, 5, "0", NaN, {}, false]) {
    invalid.push({ ...sample(), edge });
    assert.equal(W.encode(sample(edge)), "");
  }
  for (const stitch of invalid) {
    assert.equal(W.valid({ ...s, stitch }), false);
    assert.throws(() => restore({ ...s, stitch }));
  }
});

test("embroidery rewards follow individual first wins or any nine-light route, without altering progress", () => {
  const tour = T.initial(),
    s = { tour, stitch: sample() };
  assert.deepEqual(W.edges.slice(1), T.edges);
  for (let mask = 0; mask < 8; mask++) {
    tour.wins = [mask & 1, (mask >> 1) & 1, (mask >> 2) & 1];
    tour.best = tour.wins.map((a) => 8 * a);
    for (let edge = 0; edge <= 4; edge++) {
      s.stitch = sample(edge);
      const old = structuredClone(s);
      const allow = edge === 0 || (edge < 4 && tour.wins[edge - 1] > 0);
      assert.equal(W.unlocked(s, edge), allow);
      assert.equal(W.valid(s), allow);
      assert.deepEqual(s, old);
    }
  }
  for (let i = 0; i < 3; i++) {
    tour.best = [0, 0, 0];
    for (const score of [0, 8, 9, 10]) {
      tour.best[i] = score;
      assert.equal(W.valid(s), score >= 9);
    }
  }
});
test("optional sharing packs all 625 cells, rejects every single typo and never grants an edge", () => {
  const multicolor = Array.from({ length: cells }, (_, i) => i % 8).join("");
  assert.equal(new Set(W.samples).size, W.titles.length);
  for (const dots of [W.blank, ...W.samples, multicolor, "7".repeat(cells)]) {
    for (let edge = 0; edge < W.edges.length; edge++) {
      const f = sample(edge, dots),
        code = W.encode(f);
      assert.equal(code.length, W.length);
      assert.equal(code.length, 321);
      assert.match(code, /^WX1\.[0-4][\w-]+$/);
      assert.deepEqual(W.decode(" \n" + code + "\n"), f);
      assert.equal(W.valid({ stitch: W.decode(code), tour: T.initial() }), edge === 0);
      assert.equal(W.encode({ ...f, on: false }), code);
    }
  }
  const code = W.encode(sample(2, multicolor));
  for (let i = 0; i < code.length; i++) {
    const edit = code.slice(0, i) + (code[i] === "A" ? "B" : "A") + code.slice(i + 1);
    assert.equal(W.decode(edit), null);
  }
  for (const value of [
    "",
    null,
    7,
    [],
    {},
    code.repeat(2),
    code.slice(1),
    "WX1." + W.blank,
    "<svg/>",
    code + "<script>",
    code + " ".repeat(33),
  ]) {
    assert.equal(W.decode(value), null);
  }
});

test("continuous lines include both ends, mirror on the centre seam and clip wide brushes to the grid", () => {
  for (const [x, y] of [
    [0, 0],
    [3, 22],
    [10, 6],
    [12, 12],
    [21, 24],
    [24, 7],
    [24, 24],
  ]) {
    const first = index(x, y);
    for (let last = 0; last < cells; last += 7) {
      const one = W.stroke(W.blank, first, last, 7),
        dx = Math.abs(x - (last % n)),
        dy = Math.abs(y - Math.floor(last / n));
      assert.equal(sum(one), Math.max(dx, dy) + 1);
      assert.equal(one[first] + one[last], "77");
      assert.equal(W.stroke(one, last, first, 0), W.blank);
      const both = W.stroke(W.blank, first, last, 4, true, true);
      for (let row = 0; row < n; row++) {
        const run = both.slice(row * n, (row + 1) * n);
        assert.equal(run, run.split("").reverse().join(""));
      }
    }
  }
  assert.equal(sum(W.stroke(W.blank, 0, 0, 1, true)), 3);
  assert.equal(sum(W.stroke(W.blank, 12, 12, 1, false, true)), 1);
  assert.equal(sum(W.stroke(W.blank, 0, 0, 1, true, true)), 6);
  assert.equal(W.stroke(W.blank, -1, 0, 1), W.blank);
  assert.equal(W.stroke(W.blank, 0, cells, 1), W.blank);
  assert.equal(W.stroke(W.blank, 0, 0, 8), W.blank);
});

test("flood fill respects diagonals and row ends and reflects only the changed patch", () => {
  const cross = W.stroke(W.blank, 0, cells - 1, 1);
  const north = W.fill(cross, n - 1, 2),
    south = W.fill(north, cells - n, 3);
  for (let i = 0; i < cells; i++) {
    const delta = (i % n) - Math.floor(i / n);
    assert.equal(south[i], delta > 0 ? "2" : delta < 0 ? "3" : "1");
  }
  assert.equal(sum(north), (n * (n + 1)) / 2);
  assert.equal(W.fill(north, 0, 1), north);
  assert.equal(W.fill(W.blank, 0, 2), "2".repeat(cells));
  const stripe = W.stroke(W.blank, 0, n, 1);
  assert.equal(sum(W.fill(stripe, 0, 4, true)), 4);
  assert.equal(W.fill(stripe, 0, 0, true), W.blank);
  assert.equal(W.fill(stripe, 0, null), stripe);
});

test("each published harbour pattern can be worn and shared again by a new character", () => {
  const markdown = require("node:fs").readFileSync(require.resolve("../../docs/weaves.md"), "utf8");
  const codes = markdown.split(/\r?\n/).filter((line) => line.startsWith("WX1."));
  assert.equal(codes.length, 3);
  assert.equal(new Set(codes).size, codes.length);
  const s = F.initial(0);
  for (const code of codes) {
    const stitch = W.decode(code);
    assert.ok(stitch && stitch.on && W.unlocked(s, stitch.edge));
    assert.ok(sum(stitch.dots) > 0 && !W.samples.includes(stitch.dots));
    const loaded = restore({ ...s, stitch });
    assert.deepEqual(loaded, { ...s, stitch });
    assert.equal(W.encode(loaded.stitch), code);
  }
});
