"use strict";
// Real purchases and persisted drawings. A drawing may carry materials
// across the port, never the authority to move, upgrade or sell a house.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  C = require("../../js/frost/civic"),
  A = require("../../js/frost/atelier");
const oldPort = () => new F.World(F.initial(12));
let saved;
function returning() {
  const P = require("./homecoming");
  if (!saved) {
    const g = P.run(3);
    assert(g.forge(0));
    P.improve(g);
    g.advance(12000);
    for (let i = 0; i < 2; i++) {
      assert(g.enter(0));
      assert.equal(P.duel(g), "victory");
      g.home();
      P.improve(g);
    }
    g.advance(g.s.time + 780000);
    saved = structuredClone(g.s);
  }
  return P.run(1, structuredClone(saved));
}
const plan = (type) => ({ type, style: 0, turn: 0, skin: F.plans[type].roof });
const brass = { skin: 2, style: 2, ornament: 3, joinery: [3, 1, 2, 2, 1] };
const snow = { skin: 1, style: 1, ornament: 0, joinery: [2, 2, 3, 1, 2] };
const roundtrip = (s) => F.load(JSON.stringify(s), s.time);
const state = (g) => {
  const data = structuredClone(g.s);
  delete data.folios;
  for (const b of data.buildings)
    for (const key of ["skin", "style", "ornament", "turn", "joinery"]) delete b[key];
  return data;
};

test("the untouched save and cancelled construction stay byte-for-byte unchanged", () => {
  const g = oldPort(),
    s = g.s,
    previous = JSON.stringify(s);
  assert(!("folios" in s));
  assert.equal(JSON.stringify(roundtrip(s)), previous);
  for (const site of [0, 3, 4]) {
    const desk = A.open(g, site),
      b = s.buildings.find((b) => b.site === site);
    assert(desk.existing && !desk.changed);
    assert.equal(A.model(desk).type, b.type);
    assert.equal(A.model(desk).level, b.level);
    assert(A.commit(g, desk));
    assert(!A.commit(g, desk));
  }
  for (const type of [1, 2, 5, 8, 11, 14]) {
    const desk = A.open(g, 8, plan(type));
    assert(desk && !desk.existing);
    assert(A.apply(desk, brass));
    assert(A.change(desk, "turn", -1));
    assert.equal(A.model(desk).turn, 3);
    assert.equal(A.model(desk, true).turn, 0);
    A.close(desk);
    assert.equal(A.model(desk), null);
    assert(!A.commit(g, desk));
    assert(!A.file(desk, 0));
  }
  for (const invalid of [undefined, null, 0, {}, -1, 99, 1.2, "7"])
    assert.equal(A.open(g, invalid, plan(3)), null);
  assert.equal(A.open(g, 7), null);
  assert.equal(A.open(g, 1, plan(1)), null, "locked lot");
  assert.equal(A.open(g, 7, plan(0)), null, "cannot draw a second hall");
  assert.equal(A.open(g, 7, { ...plan(3), type: 15 }), null);
  assert.equal(A.open(g, 7, { ...plan(3), joinery: [4, 0, 0, 0, 0] }), null);
  assert.equal(JSON.stringify(s), previous);
});

test("edits are reversible snapshots, including a multi-part drawing, reset and a previous remodel", () => {
  const g = oldPort(),
    desk = A.open(g, 3),
    b = g.s.buildings[1],
    old = structuredClone(b);
  assert.equal(desk.canUndo, false);
  assert.equal(desk.canRedo, false);
  const recipe = structuredClone(brass);
  assert(A.apply(desk, recipe));
  recipe.joinery[1] = 0;
  assert.deepEqual(desk.current.joinery, brass.joinery);
  assert.throws(() => (desk.current.joinery[0] = 2));
  assert.throws(() => (desk.current.turn = 3));
  assert(A.change(desk, 0, 1));
  assert(!A.change(desk, 0, 1), "no duplicate undo step");
  assert(A.change(desk, "turn", -1));
  assert(A.change(desk, "turn", -1));
  assert.equal(desk.current.turn, 2);
  assert(A.undo(desk));
  assert.equal(desk.current.turn, 3);
  assert(A.undo(desk, true));
  assert(A.undo(desk));
  assert(A.change(desk, "ornament", 2));
  assert(!A.undo(desk, true), "a fresh edit replaces stale redo notes");
  assert(A.reset(desk));
  assert(!desk.changed && !A.reset(desk));
  assert(A.undo(desk));
  assert.deepEqual(b, old);
  const before = state(g),
    shown = A.model(desk);
  shown.joinery[0] = 2;
  assert(A.commit(g, desk));
  assert.equal(b.joinery[0], 1);
  assert.deepEqual(state(g), before);
  const back = A.open(g, 3);
  assert(back.previous);
  assert(A.reset(back, true));
  assert(!A.model(back).joinery);
  assert.equal(b.joinery[0], 1, "undo before saving is a preview");
  assert(A.commit(g, back));
  assert(!("joinery" in b));
  assert.equal(b.turn, old.turn);
  assert(A.matches(b, old));
  assert.deepEqual(state(g), before);
  const long = A.open(g, 3);
  for (let i = 0; i < 110; i++) assert(A.change(long, "turn", 1));
  for (let i = 0; i < 32; i++) assert(A.undo(long));
  assert(!A.undo(long));
  assert(A.reset(long));
  assert(!long.changed);
});

test("the three folios have independent copies, guarded replacement and portable finishes but no facing", () => {
  const g = oldPort(),
    s = g.s,
    before = state(g),
    u = A.open(g, 0);
  assert(A.change(u, "turn", 1));
  assert(A.apply(u, brass));
  for (let i = 0; i < 3; i++) assert(A.file(u, i));
  assert(!A.file(u, -1));
  assert(!A.file(u, 3));
  assert(!A.file(u, 1, null, true));
  assert.deepEqual(s.folios, [brass, brass, brass]);
  assert.notEqual(s.folios[0].joinery, s.folios[1].joinery);
  const copied = A.folio(u, 1);
  copied.joinery[0] = 0;
  assert.deepEqual(s.folios[1], brass);
  assert(A.apply(u, snow));
  assert(!A.file(u, 1), "blind overwrite");
  assert(!A.file(u, 1, copied), "stale save prompt");
  assert(A.file(u, 1, A.folio(u, 1)));
  assert(!A.file(u, 1, brass, true), "stale erase prompt");
  assert(A.file(u, 2, brass, true));
  assert.deepEqual(s.folios, [brass, snow, null]);
  assert.deepEqual(state(g), before);
  const loaded = new F.World(roundtrip(s));
  const shop = A.open(loaded, 3);
  assert(A.apply(shop, A.folio(shop, 0)));
  assert.equal(shop.current.turn, 0);
  assert(A.commit(loaded, shop));
  assert(A.matches(loaded.s.buildings[1], brass));
  assert.notEqual(loaded.s.buildings[1].joinery, loaded.s.folios[0].joinery);
  const erase = A.open(loaded, 4);
  assert(A.file(erase, 0, brass, true));
  assert(A.file(erase, 1, snow, true));
  assert(!("folios" in loaded.s));
  assert.deepEqual(state(loaded), before);
  assert.deepEqual(roundtrip(loaded.s), loaded.s);
});

test("invalid joinery or authority in a drawing fails before any spending or market opening", () => {
  const g = oldPort(),
    u = A.open(g, 7, plan(8)),
    original = structuredClone(g.s);
  const invalid = [
    null,
    {},
    -1,
    [[1], 1, 0, 0, 0],
    [1, 2, 3, 0, -1],
    [0, 0, 0, NaN, 0],
    [0, 0, 0, 0.5, 0],
    [1, 2, 3, 0, "0"],
    [0, 0, 0, 0, 4],
    new Array(5),
    [1, 2, 3, 0],
    [0, 0, 0, 0, 0, 0],
  ];
  for (const joinery of invalid) {
    assert(!g.build(7, { ...plan(8), joinery }));
    assert(!A.apply(u, { ...brass, joinery }));
    const tampered = structuredClone(original);
    tampered.buildings[0].joinery = joinery;
    assert(!A.valid(tampered));
    assert.throws(() => roundtrip(tampered));
  }
  for (const [key, value] of [
    ["site", 2],
    ["turn", 1],
    ["type", 1],
    ["level", 4],
    ["standing", 4],
    ["staff", 2],
    ["skin", 99],
    ["style", 3],
    ["ornament", null],
  ]) {
    const q = { ...brass, [key]: value };
    assert(!A.apply(u, q));
    assert.throws(() => roundtrip({ ...original, folios: [q, null, null] }));
  }
  for (const folios of [
    new Array(3),
    [brass],
    {},
    true,
    null,
    [brass, null, null, snow],
    [false, null, null],
  ])
    assert(!A.valid({ ...original, folios }));
  for (const [k, n] of [
    ["type", 1],
    ["site", 4],
    ["level", 3],
    ["turn", 0],
    ["turn", 4],
    ["style", 3],
    [5, 2],
    [1.2, 1],
    [0, -1],
    [0, 4],
    [0, "1"],
  ])
    assert(!A.change(u, k, n));
  assert.deepEqual(g.s, original);
});

test("construction charges exactly once and uses the actual opening, labor and stock rules", () => {
  for (let type = 1; type < F.plans.length; type++) {
    const g = returning(),
      plain = returning(),
      u = A.open(g, 7, plan(type));
    assert(A.apply(u, brass));
    const ok = plain.build(7, plan(type));
    assert.equal(A.commit(g, u), ok);
    assert.deepEqual(state(g), state(plain));
    assert(ok);
    const b = g.s.buildings.at(-1);
    assert.equal(b.type, type);
    assert.equal(b.level, 1);
    assert(A.matches(b, brass));
    assert(!A.commit(g, u));
    assert.deepEqual(roundtrip(g.s), g.s);
    assert.deepEqual(state(g), state(plain));
    assert(g.relocate(7, 8) && plain.relocate(7, 8));
    assert(A.matches(g.s.buildings.at(-1), brass));
    assert.equal(A.model(A.open(g, 8)).site, 8);
    assert(g.remove(g.s.buildings.at(-1)) && plain.remove(plain.s.buildings.at(-1)));
    assert.deepEqual(state(g), state(plain));
  }
  const g = returning(),
    s = g.s;
  assert(g.upgrade(s.buildings[0]));
  for (const site of [1, 2, 5, 6]) assert(g.build(site, plan(3)));
  const first = A.open(g, 7, plan(3)),
    stale = A.open(g, 7, plan(2)),
    busy = A.open(g, 8, plan(4));
  assert(A.commit(g, first));
  assert(!A.commit(g, stale));
  const spent = structuredClone(s);
  assert(!A.commit(g, busy), "no spare hands");
  assert.deepEqual(s, spent);
  const source = [1, 2, 3, 1, 0];
  assert(g.build(8, { ...plan(2), joinery: source }));
  source[0] = 3;
  assert.equal(s.buildings.at(-1).joinery[0], 1);
  const broke = oldPort(),
    waiting = A.open(broke, 7, plan(8));
  broke.s.stock.fill(0);
  assert(!A.commit(broke, waiting));
  assert(!broke.s.civic.open && broke.s.buildings.length === 3);
});

test("a remodel never reverts production, trade or an upgrade that occurred while inspecting the house", () => {
  const g = returning(),
    plain = returning();
  for (const game of [g, plain]) assert(game.build(7, plan(8)));
  const mill = A.open(g, 7);
  assert(A.apply(mill, snow));
  for (const game of [g, plain]) {
    game.setRoute(0);
    game.advance(game.s.time + 720000);
    assert(game.upgrade(game.s.buildings[0]));
    assert(game.upgrade(game.s.buildings[3]));
  }
  assert.equal(A.model(mill).level, 2);
  assert(A.commit(g, mill));
  assert.deepEqual(state(g), state(plain));
  assert.deepEqual(g.yield, plain.yield);
  assert.deepEqual(C.forecast(g.s).next.civic, C.forecast(plain.s).next.civic);
  for (const game of [g, plain]) game.advance(game.s.time + 670000);
  assert.deepEqual(state(g), state(plain));
  assert.deepEqual(roundtrip(g.s), g.s);
});

test("a second editor, a moved building, a different slot and a live battle cannot authorize a stale confirmation", () => {
  const g = oldPort();
  let stale = A.open(g, 4),
    fresh = A.open(g, 4);
  assert(A.apply(stale, brass) && A.apply(fresh, snow) && A.commit(g, fresh));
  assert(!A.commit(g, stale));
  assert(!A.file(stale, 1));
  assert(A.matches(g.s.buildings[2], snow));
  stale = A.open(g, 3);
  assert(g.relocate(3, 4));
  assert(!A.commit(g, stale));
  const active = A.open(g, 4),
    other = oldPort();
  assert(A.apply(active, brass));
  assert(!A.commit(other, active));
  assert(g.enter(0));
  assert(!A.commit(g, active));
  assert(!A.file(active, 0));
  assert(!A.open(g, 4));
});
