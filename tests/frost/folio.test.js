"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const P = require("../../js/frost/quaypatterns");
const L = require("../../js/frost/lodge");
const W = require("../../js/frost/stitch");
const X = require("../../js/frost/folio");

function glaze(page, i) {
  const dots = W.stroke(W.blank, i % 625, i % 625, 1 + (i % 7));
  return { ...page, craft: B.architect.decorate(page.craft, dots) };
}
function shelves() {
  const shelf = P.read(null);
  let i = 0;
  for (const id of P.families) {
    for (let k = 0; k < P.slots; k++) {
      const base = P.prime(id);
      if (id === "house") base.craft = B.architect.furnish(base.craft, L.template(k));
      shelf[id][k] = glaze(base, i++);
    }
  }
  return shelf;
}
function full() {
  const plain = B.initial().tiles[0],
    room = L.template(0);
  room.look[4] = 9;
  for (let j = 0; j < L.size && room.items.length < L.limit; j++) {
    const item = { k: 2, at: j, c: 3, r: 0 };
    if (!L.check({ ...room, items: [...room.items, item] })) room.items.push(item);
  }
  assert.equal(room.items.length, L.limit);
  const home = B.architect.furnish(P.prime("house").craft, room);
  return B.ground.map((at, i) =>
    glaze(
      at === B.gate
        ? { ...plain, craft: B.architect.empty }
        : { ...plain, at, k: 1, h: 14, l: 2, risk: 41, permit: 1, craft: home },
      i
    )
  );
}
const village = () => B.quote(F.initial(0), B.settlement()).tiles;
test("two full drawings, inlays, 18-piece interiors and all sixteen favourites fit in a portable case", () => {
  const tiles = full();
  const a = X.bind(tiles, tiles.slice().reverse(), shelves());
  const raw = X.encode(a);
  assert(raw && Buffer.byteLength(raw) < X.maxBytes);
  assert.deepEqual(X.read(raw), a);
  assert.deepEqual(X.details(a.draft), {
    buildings: 194,
    homes: 194,
    rooms: 194,
    signs: 195,
    items: 194 * L.limit,
    frames: 194,
  });
  assert.deepEqual(X.read(raw).patterns, shelves());
  assert.equal(X.count(a.patterns), 16);
  assert.equal(X.encode(X.read(raw)), raw);
  assert(!/["](s|gallery|h|risk|stock|permit|names|level|portrait|xp|ticks|hp)["]:/.test(raw));
  assert(a.saved.every((t) => t.l === 1));
  assert.equal(a.draft.length, 195);
  assert.equal(X.encode(X.bind(B.initial().tiles)), null);
  assert(X.read(X.encode(X.bind(null, null, shelves()))).patterns);
});
test("applying a drawing is reversible, respects existing unpaid buildings and charges only once", () => {
  const g = new F.World(F.initial(0), () => {});
  const h = village();
  const house = h.find((t) => t.k === 1);
  const room = L.template(1);
  house.craft = B.architect.furnish(glaze(P.prime("house"), 17).craft, room);
  const book = X.read(X.encode(X.bind(h)));
  const before = structuredClone(g.s);
  const prior = [B.place(h.find((t) => t.k === 0 && t.at !== B.gate).at, 0, 0, 3)];
  const snap = structuredClone(prior);
  const t = X.preview(g.s, [prior], book.draft);
  assert.equal(t.error, "");
  assert.equal(t.skipped, 1);
  assert.equal(t.added, 16);
  assert.deepEqual(t.bill.payment, [67, 24, 0, 0, 51]);
  assert.deepEqual(prior, snap);
  assert.deepEqual(g.s, before);
  assert(t.bill.afford);
  assert(B.commit(g, t.bill, () => true));
  assert(!B.commit(g, t.bill, () => true));
  assert.deepEqual(
    g.s.stock,
    before.stock.map((n, i) => n - t.bill.payment[i])
  );
  const after = g.s.civic.south.tiles;
  assert.equal(after.find((t) => t.at === prior[0].at).c, 3);
  const copied = after.find((t) => t.at === house.at);
  assert.equal(copied.craft, house.craft);
  assert.equal(L.pack(B.architect.room(copied.craft)), L.pack(room));
  assert.equal(X.preview(g.s, [], book.draft).ops.length, 0);
});
test("an unpayable or hall-locked plan has no way to commit extra stock or a town", () => {
  const g = new F.World(F.initial(0), () => {});
  const source = F.initial(0);
  source.buildings[0].level = 3;
  const big = B.quote(source, B.quarter());
  assert(!big.error);
  const a = X.bind(big.tiles);
  const t = X.preview(g.s, [], a.draft);
  assert(t.skipped > 0);
  assert(t.bill.tiles.every((o) => B.types[o.k].hall === 1));
  const q = X.preview(g.s, [], X.bind(full()).draft);
  assert(!q.bill.afford);
  const first = structuredClone(g.s);
  assert(!B.commit(g, q.bill, () => true));
  assert.deepEqual(g.s, first);
});
test("wrong files, crafted payloads, extra fields, overlaps and invalid rooms reject as a unit", () => {
  const a = X.bind(village(), null, shelves());
  for (const mutate of [
    (o) => (o.version = 2),
    (o) => (o.format = "frost"),
    (o) => (o.stock = []),
    (o) => (o.saved = []),
    (o) => o.draft.push(o.draft[1]),
    (o) => (o.draft[1].risk = 0),
    (o) => (o.draft[1].h = 15),
    (o) => (o.draft[1].at = 933),
    (o) => (o.draft.find((t) => t.k === 1).l = 2),
    (o) => o.patterns.street.push(null),
    (o) => (o.patterns.court[1].craft += "~H1oops"),
    (o) => (o.patterns.yard[1].c = 7),
    (o) => (o.patterns.house[0].extra = 1),
    (o) => (o.draft[1].craft = "<img>"),
    (o) => (o.draft[0].c = {}),
    (o) => (o.patterns.house[1].r = 0.5),
    (o) => (o.patterns.yard[2].craft = null),
  ]) {
    const o = structuredClone(a);
    mutate(o);
    assert.equal(X.read(JSON.stringify(o)), null, String(mutate));
  }
  for (const bad of [
    false,
    null,
    "[]",
    "null",
    " ",
    "{",
    JSON.stringify(F.initial(0)),
    " ".repeat(X.maxBytes) + X.encode(a),
    X.encode(a).replace('{"format"', '{"__proto__":{},"format"'),
  ])
    assert.equal(X.read(bad), null);
});
test("merging preserves occupied positions, skips exact duplicates, and lets a user request slot replacements", () => {
  const from = shelves(),
    local = P.read(null);
  local.house[0] = glaze(P.prime("house"), 44);
  local.court[0] = from.court[0];
  local.street[2] = from.street[3];
  from.yard[2] = null;
  from.house[3] = null;
  local.yard[2] = glaze(P.prime("yard"), 46);
  const before = structuredClone(local);
  const out = X.combine(local, from);
  assert.deepEqual(out.next.house[0], local.house[0]);
  assert.deepEqual(out.next.house[3], from.house[0]);
  assert.deepEqual(out.next.street[3], from.street[2]);
  assert.equal(out.kept, 2);
  assert.equal(out.overwritten, 0);
  const exact = X.combine(local, from, true);
  assert.deepEqual(exact.next.house[0], from.house[0]);
  assert.deepEqual(exact.next.yard[2], local.yard[2]);
  assert.equal(exact.overwritten, 2);
  assert.equal(X.combine(out.next, shelves()).skipped, 2);
  assert.deepEqual(local, before);
});
test("a file preview can write just one existing local key and detects a stale second window", () => {
  const map = new Map(),
    storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  const a = X.bind(village(), null, shelves());
  assert(!X.store(storage, "campaign", null, a.draft));
  assert(!X.store(storage, P.shelf, null, [{}]));
  assert(X.store(storage, P.shelf, null, a.patterns));
  assert(!X.store(storage, P.shelf, null, a.patterns));
  assert(X.store(storage, X.library, null, a.draft));
  assert.deepEqual(P.read(map.get(P.shelf)), a.patterns);
  assert.deepEqual(B.readDesign(JSON.parse(map.get(X.library))), a.draft);
  const before = new Map(map);
  storage.setItem = () => {
    throw Error("quota");
  };
  assert(!X.store(storage, P.shelf, map.get(P.shelf), a.patterns));
  assert.deepEqual(map, before);
});

test("cropping over a corner lifts the entire footprint, with its insignia and interior; rotations preserve addresses", () => {
  const plan = X.bind(village()).draft;
  const farm = plan.find((t) => t.k === 4);
  const corner = B.footprint(farm.at, farm.k, farm.r).at(-1);
  const one = X.cut(plan, corner, corner);
  assert.equal(one.chosen[0].at, farm.at);
  assert.equal(one.chosen.length, 1);
  assert.equal(X.cut(plan, B.gate, B.gate), null);
  const house = plan.find((t) => t.k === 1);
  house.craft = B.architect.furnish(glaze(P.prime("house"), 30).craft, L.template(2));
  const block = X.cut(plan, 0, B.size - 1);
  const start = structuredClone(plan);
  const lifted = block.chosen.flatMap((t) => B.footprint(t.at, t.k, t.r));
  assert(!lifted.includes(B.gate));
  for (let i = 0; i < 4; i++) {
    const q = X.place(block, 3, 4, i);
    assert.equal(q.reason, "");
    assert.deepEqual(X.read(X.encode(X.bind(q.sheet))).draft, q.sheet);
    assert.equal(q.tiles.find((t) => t.craft === house.craft).r, (house.r + i) % 4);
    const fitted = q.tiles.flatMap((t) => B.footprint(t.at, t.k, t.r));
    assert.equal(fitted.length, lifted.length);
    assert.equal(fitted.length, new Set(fitted).size);
    const next = X.cut(q.sheet, 0, B.size - 1);
    assert.deepEqual(X.place(next, block.left, block.top, -i).tiles, block.chosen);
    const trial = X.preview(F.initial(0), [], q.sheet);
    assert.equal(trial.added, 17);
    assert.equal(trial.error, "");
    assert.deepEqual(trial.bill.payment, [67, 24, 0, 0, 51]);
  }
  assert.deepEqual(start, plan);
  const gate = X.place(one, 8, 0, 1);
  assert(gate.bad.has(gate.tiles[0].at));
  assert(!gate.sheet);
  const coast = X.place(one, 0, 0, 1);
  assert(!coast.sheet && coast.bad.size);
});
test("a moved fragment cannot carry fish inland or let a new defence skip the hall check", () => {
  const g = F.initial(0);
  g.buildings[0].level = 3;
  const plan = B.quote(g, B.quarter()).tiles;
  const fish = plan.find((t) => B.types[t.k].waterfront);
  assert(fish);
  const one = X.cut(plan, fish.at, fish.at);
  for (let i = 0; i < 4; i++) {
    const inland = X.place(one, 5, 5, i);
    assert.match(inland.reason, /靠海/);
    assert(!inland.sheet);
  }
  const tower = { ...B.design(B.initial().tiles)[0], at: B.index(6, 6), k: 18 };
  const block = X.cut([tower], tower.at, tower.at);
  const rotated = X.place(block, 8, 7, 1);
  assert.equal(rotated.tiles[0].r, 0);
  assert(rotated.sheet);
  const works = { ...tower, k: 19 };
  const moved = X.place(X.cut([works], works.at, works.at), 7, 6, 2);
  const t = X.preview(F.initial(0), [], moved.sheet);
  assert.equal(t.ops.length, 0);
  assert.equal(t.skipped, 1);
});

const G = require("../../js/frost/harbor-drawings");
const C = require("../../js/frost/civic");
const fs = require("node:fs"),
  path = require("node:path");
const drawings = ["fisher", "sheaf"].map((name) =>
  fs.readFileSync(path.join(__dirname, "../../docs/blueprints/" + name + ".json"), "utf8")
);
test("both published street designs are byte-identical to an in-game export and use all four drawers", () => {
  const list = drawings.map((raw, i) => {
    const book = G.make(i);
    assert.equal(X.encode(book), raw);
    assert.deepEqual(X.read(raw), book);
    assert.equal(X.count(book.patterns), 8);
    const marks = new Set(book.draft.map((t) => B.architect.pattern(t.craft)).filter(Boolean));
    assert.equal(marks.size, 1);
    assert.equal(X.details(book.draft).items, 35);
    const homes = book.draft.filter((t) => t.k === 1);
    assert.equal(homes.length, 2);
    for (const t of homes) {
      assert(marks.has(B.architect.pattern(t.craft)));
      const floor = B.architect.room(t.craft);
      assert.equal(L.check(floor), "");
      assert(!floor.items.some((t) => L.area(t).some((at) => at % 9 === 4)));
    }
    return book;
  });
  const both = X.combine(list[0].patterns, list[1].patterns);
  assert.equal(both.added, 8);
  assert.equal(X.count(both.next), 16);
  const trip = X.encode(X.bind(list[0].draft, list[1].draft, both.next));
  assert.deepEqual(X.read(trip).patterns, both.next);
  assert.equal(X.combine(both.next, list[0].patterns).added, 0);
});
for (const chosen of [[0], [1], [0, 1], [1, 0]]) {
  const together = chosen.length === 2;
  const bill = together ? [126, 45, 0, 0, 93] : chosen[0] ? [71, 25, 0, 0, 54] : [71, 26, 0, 0, 51];
  test(
    "south pier gifts feed and protect all homes for 80 nights with winter and reloads • " +
      chosen.map((i) => G.names[i]).join(" + "),
    () => {
      const g = new F.World(F.initial(0), () => {});
      const ops = [];
      for (const i of chosen) {
        const preview = X.preview(g.s, [ops], X.read(drawings[i]).draft);
        assert.equal(preview.error, "");
        assert.equal(preview.skipped, ops.length ? 4 : 0);
        if (ops.length) assert(!preview.bill.afford);
        ops.push(...preview.ops);
      }
      if (together) {
        // A seasoned player's treasury, exactly enough for both plans.
        // Each standalone case uses the ordinary starting stock.
        g.s.stock = bill.slice();
      }
      const start = g.s.stock.slice();
      const q = B.quote(g.s, ops);
      assert.deepEqual(q.payment, bill);
      assert(q.afford && C.develop(g, q));
      assert.deepEqual(
        g.s.stock,
        start.map((n, i) => n - bill[i])
      );
      assert(B.network(g.s.civic.south.tiles).sites.every((s) => s.linked));
      for (let day = 0; day < 80; day++) {
        C.advance(g.s, F.route(g.s), C.pace);
        const r = g.s.civic.south.last;
        assert.deepEqual(
          [r.homes, r.watched, r.served],
          [2, 2, 2].map((n) => n * chosen.length)
        );
        assert.deepEqual([r.unfilled, r.unhealthy, r.lit], [0, 0, 0]);
        if (day === 0) {
          assert.equal(r.fish, chosen.includes(0) ? 4 : 0);
          assert.equal(r.bread, chosen.includes(1) ? 3 : 0);
        }
        if (day % 10 === 9) {
          const save = F.load(JSON.stringify(g.s), g.s.time);
          assert.deepEqual(save, g.s);
          g.s = save;
        }
      }
      assert(g.s.civic.south.tiles.filter((t) => t.k === 1).every((t) => t.h >= 4));
      for (const i of chosen) assert.equal(X.preview(g.s, [], G.make(i).draft).added, 0);
    }
  );
}
