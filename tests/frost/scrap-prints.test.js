"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const E = require("../../js/frost/engram");
const H = require("../../js/frost/hallmark");
const journey = require("./print-fixture");

const L = vm.runInNewContext(
  fs.readFileSync(require.resolve("../../js/frost/loot"), "utf8") + "\nFrostLoot",
  {
    Frost: F,
    FrostArsenal: A,
    FrostHallmark: H,
    FrostSalvage: require("../../js/frost/salvage"),
    FrostHeritage: require("../../js/frost/heritage"),
  },
);
function show(g, id) {
  let html;
  L.quote(g, id, {
    title: (_, body) => (html = body),
    btn: (key, text) => key + text,
    row: (name, action) => name + action,
    resource: () => "",
    gear: F.gearName,
  });
  return html;
}

const batch = (g) =>
  H.batch(
    g,
    g.s.bag.map((_, j) => j),
  );
const plan = (g, b) => H.printPlan(g.s, H.quote(g, b).rows, b.keep);
const mod = (id, rank = 2, roll = 30) => ({ id, rank, roll });
const piece = (...mods) => {
  const p = A.blank(0);
  p.tier = mods.length;
  p.imprint = { ...A.profile(p), mods };
  return p;
};

test("the voyage bag retains nine best hosts, then a real rubbing costs one lamp marrow and that host", () => {
  const g = journey();
  const { s } = g;
  const b = batch(g);
  const inventory = [...s.bag];
  const before = structuredClone(s);
  const [glove, boot, shoulder] = [s.bag[7], s.bag[22], s.bag[25]];
  assert.equal(H.quote(g, b).targets.length, 18);
  assert.equal(s.delve.wax, 23);
  const slot = plan(g, b);
  assert.equal(slot.available.size, 10);
  assert.equal(slot.choice.get(glove), 6);
  assert.equal(slot.choice.get(shoulder), 1);
  assert(!slot.choice.has(boot));
  const html = show(g, b);
  assert.match(html, /本次留拓印 9 件/);
  assert.match(html, /荐 近战吸血 \+2% · 未收录/);
  assert.match(html, /荐 生命 \+19/);
  assert(!html.includes("荐 生命 +18"));
  assert(L.adjust(g, b, "printScrap"));
  assert(!L.adjust(g, b, "printScrap"));
  assert.equal(L.confirm(g, b), "stale", "the original confirmation no longer describes the targets");
  assert.equal(b.keep.size, slot.choice.size);
  for (const item of b.keep) assert(slot.choice.has(item));
  assert.match(show(g, b), /已留 9 件待拓印/);
  const quote = H.quote(g, b);
  assert.deepEqual(quote.income, [0, 19, 0, 0, 82]);
  assert.equal(quote.targets.length, 9);
  assert.deepEqual(s, before);
  assert.equal(L.confirm(g, b), "complete");
  assert.equal(L.confirm(g, b), "stale");
  assert.deepEqual(
    s.stock,
    before.stock.map((n, i) => n + quote.income[i]),
  );
  assert.deepEqual(s.delve, before.delve);
  assert.deepEqual(
    s.bag,
    inventory.filter((p) => !quote.targets.includes(p)),
  );
  for (const p of b.keep) assert(s.bag.includes(p));
  const at = s.bag.indexOf(glove);
  assert.notEqual(at, 7);
  const q = E.source(g, at, 0);
  assert(q && E.record(g, q));
  assert(!E.record(g, q));
  assert(!s.bag.includes(glove));
  assert.equal(s.delve.wax, 22);
  assert.equal(E.known(s), 1);
  assert.deepEqual(s.delve.prints[6], glove.imprint.mods[0]);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
});

test("a tied host can be reassigned so each strongest line can be extracted separately", () => {
  const s = F.initial(0);
  const a = piece(mod(0), mod(1)),
    b = piece(mod(0)),
    c = piece(mod(0));
  const d = piece(mod(1, 1)),
    e = piece(mod(0, 4));
  e.locked = true;
  const f = piece(mod(1, 3));
  f.kit = 1;
  const pick = H.printPlan(s, [d, a, b, c, e, f], new Set([c, d]));
  assert.equal(pick.available.size, 5);
  assert.equal(pick.choice.get(a), 1);
  assert.equal(pick.choice.get(c), 0);
  assert.deepEqual(pick.add, [a]);
  const unique = H.printPlan(s, [a]);
  assert.equal(unique.choice.size, 1);
  assert.equal(unique.available.size, 2);
  assert.deepEqual(unique.add, [a]);
  assert.equal(s.delve.wax, 0);
});

test("all three-host ties preserve every best line while minimizing extra items to retain", () => {
  const s = F.initial(0);
  const pieceWith = (mask) => piece(...[0, 1, 2].filter((id) => mask & (1 << id)).map((id) => mod(id)));
  for (let a = 1; a <= 7; a++)
    for (let b = 1; b <= 7; b++)
      for (let c = 1; c <= 7; c++) {
        const rows = [a, b, c].map(pieceWith);
        for (let manual = 0; manual <= 7; manual++) {
          const held = new Set(rows.filter((_, i) => manual & (1 << i)));
          let top = 0;
          let fewest = 0;
          function choices(i, used, count, added) {
            if (i === rows.length) {
              if (count > top || (count === top && added < fewest)) {
                top = count;
                fewest = added;
              }
              return;
            }
            choices(i + 1, used, count, added);
            for (const m of rows[i].imprint.mods)
              if (!(used & (1 << m.id)))
                choices(i + 1, used | (1 << m.id), count + 1, added + Number(!held.has(rows[i])));
          }
          choices(0, 0, 0, 0);
          const { choice, add } = H.printPlan(s, rows, held);
          assert.equal(choice.size, top);
          assert.equal(new Set(choice.values()).size, top);
          assert.equal(add.length, fewest);
          for (const [item, id] of choice) assert(item.imprint.mods.some((m) => m.id === id));
          const keep = [...held, ...add];
          for (const m of rows.flatMap((row) => row.imprint.mods))
            assert(keep.some((row) => row.imprint.mods.some((n) => n.id === m.id)));
        }
      }
});

test("a filter cannot sacrifice hidden rows or silently enable rares, and manual choices can override", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const one = piece(mod(0)),
    two = piece(mod(0, 3), mod(1)),
    hidden = piece(mod(4));
  s.bag.push(one, two, hidden);
  const b = H.batch(g, [1, 0]);
  assert(L.adjust(g, b, "scopeScrap", 1));
  assert.deepEqual(plan(g, b).add, [one]);
  assert(L.adjust(g, b, "rareScrap"));
  assert.deepEqual(plan(g, b).add, [two]);
  assert(L.adjust(g, b, "printScrap"));
  assert.deepEqual(H.quote(g, b).targets, [one]);
  assert(L.adjust(g, b, "scopeScrap", 0));
  assert.equal(b.rare, false);
  assert.deepEqual(H.quote(g, b).targets, [one, hidden]);
  assert(b.keep.has(two));
  assert(L.adjust(g, b, "printScrap"));
  assert(L.adjust(g, b, "keepScrap", 0));
  assert.match(show(g, b), /本次留拓印 1 件/);
  assert.equal(L.confirm(g, b), "complete");
  assert.deepEqual(s.bag, [two, hidden]);
  assert.equal(two.locked, undefined);
  const retry = batch(g);
  assert.equal(retry.keep.size, 0);
  assert.deepEqual(H.quote(g, retry).targets, [hidden]);
});

test("ordinary salvage offers a warning without forcing an imprint or requiring lamp marrow", () => {
  const s = F.initial(0),
    g = new F.World(s);
  const a = piece(mod(4)),
    b = piece(mod(4, 2, 31));
  s.bag.push(a, b);
  s.delve.prints[4] = mod(4);
  assert(!show(g, 0).includes("拓印"));
  assert.match(show(g, 1), /可提升/);
  assert.match(show(g, 1), /失去拓印机会/);
  assert(!show(g, 1).includes("printScrap"));
  assert.deepEqual(plan(g, batch(g)).add, [b]);
  assert.equal(L.confirm(g, 1), "complete");
  assert.deepEqual(s.bag, [a]);
  assert.equal(E.known(s), 1);
  assert.deepEqual(s.delve.prints[4], mod(4));
  const pending = batch(g);
  assert.equal(H.printPlan(s, s.bag).available.size, 0);
  assert(!L.adjust(g, pending, "printScrap"));
  s.delve.prints[4] = null;
  assert(g.enter(0));
  assert(!g.town);
  assert.match(show(g, pending), /回城后/);
  assert(L.adjust(g, pending, "printScrap"));
  assert(!E.source(g, 0, 0));
  assert.equal(s.delve.wax, 0);
});

test("new locks, bag replacement and changed archives invalidate the displayed sale", () => {
  for (const change of ["lock", "new", "book", "roll"]) {
    const s = F.initial(0),
      g = new F.World(s);
    s.bag.push(piece(mod(4)), piece(mod(1)));
    const b = batch(g);
    show(g, b);
    if (change === "lock") assert(g.lockItem(0));
    if (change === "new") s.bag[0] = structuredClone(s.bag[0]);
    if (change === "book") s.delve.prints[4] = mod(4, 4);
    if (change === "roll") s.bag[0].imprint.mods[0].roll++;
    const before = structuredClone(s);
    if (change !== "book") assert(!L.adjust(g, b, "printScrap"));
    assert.equal(L.confirm(g, b), "stale");
    assert.deepEqual(s, before);
  }
});
