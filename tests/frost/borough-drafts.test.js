"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm");
const B = require("../../js/frost/borough"), C = require("../../js/frost/civic");
const F = require("../../js/frost/model"), X = require("../../js/frost/folio");
const G = require("../../js/frost/harbor-drawings"), L = require("../../js/frost/lodge");
const at = B.index;
const move = (from, at, r = 0) => ({ op: "move", from, at, r });
const remove = (at) => ({ op: "remove", at });

// Rebuild ownership from the entire drawing after every individual edit.
// Every prefix of the batched replay must give the same lots and error,
// including the partial layout when an edit is rejected.
function compare(s, ops) {
  const before = structuredClone(s);
  const tiles = (s.civic.south || B.initial()).tiles.map(t => ({ ...t, base: t.at }));
  const shapes = (list) => list.map(({ base, kin, ...t }) => t).sort((a, b) => a.at - b.at);
  let q;
  for (const [n, op] of ops.entries()) {
    const issue = B.change(tiles, op, s.buildings[0].level);
    q = B.quote(s, ops.slice(0, n + 1));
    assert.equal(q.error, issue);
    assert.deepEqual(shapes(q.tiles), shapes(tiles));
    assert.ok(B.ownerMap(q.tiles));
    if (n + 1 < ops.length) assert.equal(issue, "", JSON.stringify(op));
  }
  assert.deepEqual(s, before);
  return q;
}

test("an edit can occupy a freed square immediately, including after a pivot or a gate conversion", () => {
  const s = F.initial(0);
  const a = at(5, 4), b = a + 1, c = a + B.width, d = b + B.width;
  const path = [
    B.place(a, 5), move(a, a, 1), B.place(b, 1), move(a, c, 0), B.place(a),
    B.place(a, B.curtain.gate), remove(a), { op: "rise", at: a }, B.place(a, B.curtain.gate),
    remove(d), B.place(d, 10), B.place(c, 2),
    { op: "finish", at: d, k: 10, c: 3, r: 1, craft: B.architect.empty },
    { op: "finish", at: d, k: 21, c: 0, r: 2, craft: null },
  ];
  const q = compare(s, path);
  assert.equal(q.error, "");
  assert.equal(q.built, 4);
  assert.equal(q.tiles.find(t => t.at === a).l, 2);
  assert.equal(q.tiles.find(t => t.at === d).k, 10);
  assert.match(compare(s, [...path, move(b, a)]).error, /占用/);
  assert.match(compare(s, [B.place(a, 4), B.place(d)]).error, /占用/);
  assert.match(compare(s, [B.place(a, 6)]).error, /沿海堤/);
  assert.equal(compare(s, [B.place(a, 4), remove(d), B.place(a, 4)]).error, "");
});

test("a gifted house retains its family and furniture when moved twice and rebuilt at the old address", () => {
  const s = F.initial(0), g = new F.World(s);
  s.stock.fill(5000);
  const gift = G.make(0).draft;
  assert.ok(C.develop(g, X.preview(s, [], gift).bill));
  C.advance(s, 0, C.pace, true);
  const old = s.civic.south.tiles.find(t => t.k === 1);
  const from = old.at, via = at(4, 8), to = at(5, 9);
  const room = L.template(2), craft = B.architect.furnish(old.craft, room);
  const ops = [
    move(from, via, 2), B.place(from, 1), move(via, to, 1), B.place(via, 1),
    { op: "finish", at: to, k: 1, craft, r: 3, c: 2 },
  ];
  const q = compare(s, ops);
  assert.equal(q.error, "");
  assert.equal(q.displaced, 0);
  const again = X.preview(s, [ops], gift);
  assert.equal(again.added, 0);
  assert.deepEqual(again.bill, q);
  assert.ok(C.develop(g, q));
  const homes = s.civic.south.tiles.filter(t => t.k === 1);
  assert.equal(new Set(homes.map(B.household)).size, homes.length);
  assert.notEqual(B.household(homes.find(t => t.at === from)), from);
  const resident = homes.find(t => t.at === to);
  assert.deepEqual(resident, { ...old, at: to, kin: from, r: 3, c: 2, craft });
  assert.deepEqual(B.architect.room(resident.craft), L.read(L.pack(room)));
  assert.ok(C.develop(g, compare(s, [remove(from), move(to, from, 3)])));
  assert.deepEqual(s.civic.south.tiles.find(t => t.at === from), { ...old, r: 3, c: 2, craft });
});

test("a full-length drawing reads untouched footprints once and never trusts an earlier quote at commit", () => {
  const s = F.initial(0), g = new F.World(s);
  assert.ok(C.develop(g, B.quote(s, B.settlement())));
  const bakery = B.types[5], home = at(7, 1);
  const ops = Array.from({ length: 1200 }, (_, i) => move(home, home, (i + 1) % 4));
  ops[1199] = remove(home);
  let count = 0, q;
  // The bakery is not touched by any edit. Count dimension reads to test
  // the cost independently of CPU speed and VM warmup.
  B.types[5] = new Proxy(bakery, {
    get(item, key) {
      if (key === "w") count++;
      return item[key];
    },
  });
  try {
    q = B.quote(s, ops);
    assert.equal(q.error, "");
    assert.equal(count, 1);
  } finally {
    B.types[5] = bakery;
  }
  assert.ok(B.quote(s, [...ops, B.place(home)]).error);
  C.advance(s, 0, C.pace, true);
  assert.ok(B.quote(s, ops).displaced > q.displaced);
  assert.equal(C.develop(g, q), false);
});

test("F6 reuses the current drag only and reprices on undo, redo, and confirmation", () => {
  const g = new F.World(F.initial(0));
  const view = { game: g, gl: { domElement: { style: {}, setPointerCapture() {}, hasPointerCapture: () => false } } };
  const survey = {
    enter(d) { d.view.south = d; d.viewport = true; },
    update() {}, focus() {}, lot: (d, x) => x,
  };
  let routes = 0, quotes = 0;
  const env = {
    Frost: F, FrostCivic: C, FrostQuayside: { setup() {}, render() {} },
    FrostBorough: {
      ...B,
      quote(...args) { quotes++; return B.quote(...args); },
      stroke(...args) { routes++; return B.stroke(...args); },
    },
    Art: { survey }, document: { querySelector: () => ({}) }, localStorage: { getItem: () => null }, FrostFolio: X,
  };
  const src = fs.readFileSync(require.resolve("../../js/frost/south"), "utf8");
  const S = vm.runInNewContext(src + "\nFrostSouth", env);
  S.start(view, { note() {}, save: () => true, say() {}, chime() {} });
  const d = view.south, act = key => S.act(d, key);
  const press = (type, x) => S[type](view, {
    clientX: x, clientY: 0, pointerId: 1, button: 0, type: "pointer" + type, preventDefault() {},
  });
  act("place:0");
  const end = at(8, 4);
  press("down", B.gate);
  routes = quotes = 0;
  for (let i = 0; i < 120; i++) press("move", end);
  assert.equal(routes, 1);
  assert.deepEqual(d.preview.marks, B.stroke(d.q.tiles, B.gate, end));
  press("up", end);
  assert.equal(quotes, 1);
  const first = d.q.stamp;
  press("down", end);
  press("move", at(6, 4));
  press("up", at(6, 4));
  const second = d.q.stamp;
  assert.equal(d.q.built, 6);
  assert.equal(quotes, 2);
  act("undo");
  assert.equal(d.q.stamp, first);
  act("redo");
  assert.equal(d.q.stamp, second);
  assert.equal(quotes, 4);
  assert.equal(g.s.civic.south, null);
  act("confirm");
  assert.equal(quotes, 5);
  assert.equal(d.estimate.stamp, second);
  act("build");
  assert.equal(g.s.civic.south.tiles.length, 7);
  assert.equal(d.history.length, 0);
});
