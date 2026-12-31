"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const F = require("../../js/frost/model");
const X = require("../../js/frost/folio");
const P = require("../../js/frost/quaypatterns");
const at = B.index;
const gatehouse = at(8, 2),
  stone = at(8, 3),
  home = at(12, 9),
  door = at(12, 8);
const block = () => [
  ...B.settlement(),
  B.place(home, 1),
  B.place(gatehouse, B.curtain.gate),
  { op: "finish", at: gatehouse, k: B.curtain.gate, ...P.prime("street", 1) },
  { op: "rise", at: stone },
];
function build(ops) {
  const s = F.initial(0),
    g = new F.World(s);
  s.stock.fill(250);
  const q = B.quote(s, ops);
  assert.equal(q.error, "");
  assert(C.develop(g, q));
  return g;
}
function checkRoute(cells, path, stones = false) {
  assert.equal(new Set(path).size, path.length);
  for (const [i, pos] of path.entries()) {
    assert(B.land(pos));
    assert(B.curtain.road(cells[pos]) || (!stones && !cells[pos]));
    if (i) assert(B.options[path[i - 1]].includes(pos));
  }
}
// Independent price oracle. Each wave floods all streets available for
// free before paying for exactly one more empty square.
function leastGround(net, entry) {
  const doors = new Set(entry.taken.flatMap((i) => B.options[i]));
  const seen = new Set([B.gate]);
  let band = [B.gate];
  for (let cost = 0; band.length; cost++) {
    const next = [];
    for (const pos of band) {
      if (doors.has(pos)) return cost;
      for (const i of B.options[pos]) {
        if (seen.has(i)) continue;
        seen.add(i);
        if (!net.cells[i]) next.push(i);
        else if (B.curtain.road(net.cells[i])) band.push(i);
      }
    }
    band = next;
  }
  return null;
}

test("an isolated plot joins the bridge at minimum new ground in every orientation, including over a whole quay", () => {
  const g = build(B.settlement()),
    net = B.network(g.s.civic.south.tiles);
  const before = structuredClone(g.s);
  let tested = 0;
  for (const [j, i] of B.ground.entries()) {
    if (net.cells[i]) continue;
    for (const k of [1, 4, 5, 6, 20]) {
      const q = B.quote(g.s, [B.place(i, k, j % 4)]);
      if (q.error) continue;
      const next = B.network(q.tiles),
        lot = next.by.get(i);
      if (lot.linked) continue;
      const path = B.reconnect(next, i),
        price = leastGround(next, lot);
      if (price === null) {
        assert.deepEqual(path, []);
        continue;
      }
      tested++;
      checkRoute(next.cells, path);
      assert.equal(path[0], B.gate);
      assert(lot.taken.some((p) => B.options[p].includes(path.at(-1))));
      assert.equal(path.filter((p) => !next.cells[p]).length, price);
      assert.deepEqual(B.reconnect(next, lot.taken.at(-1)), path);
    }
  }
  assert(tested > 300);
  assert.deepEqual(g.s, before);
});

test("streets reuse a long detour before buying a shortcut and never cross sealed housing, walls, water or yards", () => {
  const g = build([
    ...B.avenue(8, 0, 8, 6),
    ...B.avenue(9, 6, 13, 6),
    ...B.avenue(13, 5, 13, 3),
    B.place(at(13, 1), 1),
    B.place(at(4, 4), 1),
    ...B.options[at(4, 4)].map((i) => B.place(i, 10)),
    B.place(at(6, 6), 21),
    B.place(at(6, 7), 16),
    B.place(at(6, 8), 18),
    B.place(at(11, 7)),
    B.place(at(11, 7), 17),
    B.place(at(6, 2)),
    B.place(at(6, 2), 17),
  ]);
  const net = B.network(g.s.civic.south.tiles);
  const path = B.reconnect(net, at(13, 1));
  assert.deepEqual(
    path.filter((i) => !net.cells[i]),
    [at(13, 2)]
  );
  assert(path.length > 10);
  assert.equal(B.reconnect(net, at(6, 2)).at(-1), at(6, 2));
  for (const i of [at(4, 4), at(6, 6), at(6, 7), at(6, 8), at(11, 7), B.gate, -1, 0, null, "8", Infinity]) {
    assert.deepEqual(B.reconnect(net, i), []);
  }
  assert.deepEqual(B.paving(net, B.gate, at(6, 2)), []);
});

test("equal construction budgets favor shorter walks, counting a stone as half a step", () => {
  const destination = at(8, 3);
  for (const fast of [7, 9]) {
    const g = build([
      ...B.avenue(7, 0, 7, 2),
      ...B.avenue(9, 0, 9, 2),
      B.place(at(8, 2), 21),
      B.place(destination, 1),
      { op: "rise", at: at(fast, 1) },
    ]);
    const net = B.network(g.s.civic.south.tiles);
    const route = B.reconnect(net, destination);
    assert.deepEqual(route, [B.gate, at(fast, 0), at(fast, 1), at(fast, 2), at(fast, 3)]);
  }
});

test("the same paving drag works both ways and ties favor an existing stone street", () => {
  const g = build([
    ...B.avenue(8, 0, 8, 2),
    ...B.avenue(9, 0, 9, 2),
    { op: "rise", at: at(9, 0) },
    { op: "rise", at: at(9, 1) },
  ]);
  const net = B.network(g.s.civic.south.tiles);
  assert.deepEqual(B.paving(net, B.gate, at(9, 2)), [B.gate, at(9, 0), at(9, 1), at(9, 2)]);
  for (const a of net.roads)
    for (const b of net.roads) {
      const route = B.paving(net, a, b);
      assert.equal(route[0], a);
      assert.equal(route.at(-1), b);
      assert.deepEqual(route, B.paving(net, b, a).reverse());
      checkRoute(net.cells, route, true);
      assert.equal(
        route.length,
        1 + Math.abs((a % 17) - (b % 17)) + Math.abs(Math.floor(a / 17) - Math.floor(b / 17))
      );
    }
  for (const i of [-1, 0, 8.5, "8", undefined, at(3, 3)]) {
    assert.deepEqual(B.paving(net, i, B.gate), []);
    assert.deepEqual(B.paving(net, B.gate, i), []);
  }
});

function drawing(ops = block(), lot = (_, x) => Math.round(x / 32)) {
  const game = build(ops),
    canvas = { style: {}, setPointerCapture() {}, hasPointerCapture: () => false };
  const view = { game, gl: { domElement: canvas } };
  const survey = {
    enter(d) {
      view.south = d;
      d.viewport = true;
    },
    update() {},
    focus() {},
    lot,
  };
  const env = {
    Frost: F,
    FrostBorough: B,
    FrostCivic: C,
    FrostFolio: X,
    FrostQuayside: { setup() {}, render() {}, plotName: (t) => B.types[t.k].name },
    Art: { survey },
    document: { querySelector: () => ({}) },
    localStorage: { getItem: () => null },
    performance,
  };
  const src = fs.readFileSync(require.resolve("../../js/frost/south"), "utf8");
  const S = vm.runInNewContext(src + "\nFrostSouth", env);
  S.start(view, { note() {}, save: () => true, say() {}, chime() {} });
  const d = view.south,
    act = (k) => S.act(d, k);
  const event = (kind, x) =>
    S[kind === "cancel" ? "up" : kind](view, {
      type: "pointer" + kind,
      clientX: x,
      clientY: 0,
      button: 0,
      pointerId: 4,
      preventDefault() {},
    });
  const press = (k, ctrlKey = false) => S.key(view, { code: k, ctrlKey, target: {}, preventDefault() {} });
  const click = (i) => {
    event("down", i * 32);
    event("up", i * 32);
  };
  return { g: game, s: game.s, d, act, event, press, click, designing: () => S.designing(d) };
}

test("a one-click connection and a single U drag bring supplies to a distant new home without touching its gate or inlay", () => {
  const { s, d, act, event, press, click } = drawing();
  const before = structuredClone(s);
  act("place:0");
  event("move", home * 32);
  assert.equal(d.preview.marks.length, 7);
  assert.match(d.preview.label, /接路 7 格 · 木 7 金 7/);
  assert(!d.q.changed);
  click(home);
  const link = d.q.stamp;
  assert.deepEqual(d.q.payment, [7, 0, 0, 0, 7]);
  assert(d.work.by.get(home).from[3]);
  assert(!d.work.by.get(home).from[2]);
  assert.equal(d.future.south.last.served, 2);
  click(home);
  assert.equal(d.history.length, 1);
  press("KeyU");
  event("down", B.gate * 32);
  event("move", door * 32);
  assert.match(d.preview.label, /铺石 12 格 · 铁 12 金 12/);
  assert.equal(d.preview.route.length, 13);
  assert(!d.preview.marks.includes(stone));
  assert(d.preview.marks.includes(gatehouse));
  assert.equal(d.q.stamp, link);
  event("up", door * 32);
  const final = d.q.stamp;
  assert.deepEqual(d.q.payment, [7, 12, 0, 0, 19]);
  assert(d.work.by.get(home).from[2]);
  assert.equal(d.future.south.last.served, 3);
  press("KeyZ", true);
  assert.equal(d.q.stamp, link);
  press("KeyZ", true);
  assert(!d.q.changed);
  press("KeyY", true);
  press("KeyY", true);
  assert.equal(d.q.stamp, final);
  assert.deepEqual(s, before);
  press("Enter");
  assert.equal(d.estimate.stamp, final);
  press("Enter");
  assert.deepEqual(
    s.stock,
    before.stock.map((v, i) => v - [7, 12, 0, 0, 19][i])
  );
  const gate = s.civic.south.tiles.find((t) => t.at === gatehouse);
  assert.deepEqual([gate.k, gate.craft, gate.l], [17, P.prime("street", 1).craft, 2]);
  assert.equal(d.history.length, 0);
  C.advance(s, 0, 5, true);
  assert.equal(s.civic.south.last.served, 3);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});

test("dragging onto a roof, even across the click threshold, never upgrades the building; cancellation discards the entire stroke", () => {
  const { d, s, event, press } = drawing(block(), (_, x, y, face) =>
    face ? home : x <= 20 ? B.gate : x < 60 ? at(6, 4) : door
  );
  const before = structuredClone(s);
  press("KeyU");
  event("down", 20);
  event("move", 22);
  event("move", 28);
  assert.equal(d.preview.ops.length, 0);
  assert.match(d.preview.error, /街道/);
  event("up", 28);
  assert(!d.q.changed);
  assert.equal(d.selected, -1);
  assert.equal(d.dialog, "");
  event("down", 20);
  event("move", 70);
  event("cancel", 70);
  assert.equal(d.preview, null);
  assert.equal(d.history.length, 0);
  event("down", 20);
  event("move", 42);
  press("Escape");
  event("up", 42);
  assert.equal(d.history.length, 0);
  assert.deepEqual(s, before);
});

test("stock loss after confirmation declines the whole street while preserving the editable quote", () => {
  const { s, d, event, press } = drawing();
  press("KeyU");
  event("down", B.gate * 32);
  event("up", at(10, 3) * 32);
  const plan = d.q.stamp;
  press("Enter");
  s.stock[1] = 0;
  const before = structuredClone(s);
  press("Enter");
  assert.deepEqual(s, before);
  assert.equal(d.history.length, 1);
  assert(!d.q.afford);
  assert.equal(d.q.stamp, plan);
  assert.equal(d.dialog, "");
});

test("when the net drawing is empty, returning to inspection resumes nights and keeps the undo stack", () => {
  const { g, s, d, act, click, designing } = drawing();
  C.comfort(g, true);
  const advance = () => {
    g.designing = designing();
    g.advance(s.time + Math.ceil(5010 * g.period));
  };
  act("place:0");
  click(at(6, 6));
  act("clear");
  assert(d.q.changed && designing());
  advance();
  assert.equal(s.civic.day, 0);
  assert.equal(s.laps, 5);
  act("wreck");
  click(at(6, 6));
  assert(!d.q.changed && designing());
  act("clear");
  assert.equal(d.history.length, 2);
  assert(!designing());
  advance();
  assert.equal(s.civic.day, 1);
  assert.equal(s.laps, 10);
  act("undo");
  assert(d.q.changed && designing());
  act("redo");
  assert(!d.q.changed && !designing());
  advance();
  assert.equal(s.civic.day, 2);
});

test("the street alert focuses a stranded resident rather than an earlier fort; private yards do not buy streets", () => {
  const wall = at(4, 0),
    yard = at(11, 4);
  const { act, click, d } = drawing([B.place(wall, 16), B.place(home, 1), B.place(yard, 21)]);
  act("issue:road");
  assert.equal(d.selected, home);
  act("place:0");
  for (const i of [wall, yard]) {
    click(i);
    assert(!d.q.changed);
    assert.equal(d.history.length, 0);
  }
  click(home);
  assert(d.net.by.get(home).linked);
  assert(!d.net.by.get(wall).linked);
  assert.equal(d.history.length, 1);
});

test("repairing a gatehouse restores the full curtain's supply in the forecast only until confirmed", () => {
  const wall = at(7, 2),
    tower = at(6, 2);
  const { act, click, d, event, s } = drawing([
    B.place(gatehouse),
    B.place(gatehouse, B.curtain.gate),
    B.place(wall, B.curtain.wall),
    B.place(tower, B.curtain.tower),
  ]);
  const before = structuredClone(s);
  assert.equal(d.net.fort.live, 0);
  act("place:0");
  event("move", tower * 32);
  assert.match(d.preview.error, /墙段/);
  click(gatehouse);
  assert.deepEqual(d.q.payment, [1, 0, 0, 0, 1]);
  assert.equal(d.net.fort.live, 3);
  assert.deepEqual(d.net.fort.lanes[1], { hp: 4, power: 5 });
  for (const i of [tower, wall, gatehouse]) {
    event("move", i * 32);
    assert.equal(d.preview.error, "");
    assert.equal(d.preview.ops.length, 0);
  }
  act("undo");
  assert.equal(d.net.fort.live, 0);
  assert.deepEqual(s, before);
});

test("an enclosed building and a direct street stroke have distinct outcomes without replacing a single wall", () => {
  const center = at(7, 4);
  const { act, click, d, event } = drawing([
    B.place(center, 1),
    ...B.options[center].map((i) => B.place(i, 16)),
  ]);
  act("place:0");
  event("move", center * 32);
  assert.match(d.preview.error, /通道/);
  click(center);
  assert(!d.q.changed);
  const end = at(7, 8);
  event("down", B.gate * 32);
  event("move", end * 32);
  assert.deepEqual(d.preview.marks, B.stroke(d.q.tiles, B.gate, end));
  event("up", end * 32);
  assert.equal(d.q.removed, 0);
  assert.equal(d.q.moved, 0);
  assert(!d.net.by.get(center).linked);
  assert(B.options[center].every((i) => d.net.cells[i].k === 16));
});
