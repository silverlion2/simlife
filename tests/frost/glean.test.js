"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const G = require("../../js/frost/glean");
const H = require("../../js/frost/hallmark");
const K = require("../../js/frost/kits");
function field() {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.145,
  );
  assert(g.enter(0, 1, -1, true));
  return g;
}
function piece(slot = 0, tier = 1, base = 19) {
  return { slot, base, tier, attr: 1, bonus: tier, name: "守誓·灰烬" + F.slots[slot], plus: 0 };
}
function drop(g, gear, x = 2, z = 3) {
  const item = { x, z, gear };
  g.drops.push(item);
  return item;
}

test("field book reads the real swap and keeps identical pieces distinct", () => {
  const g = field(),
    u = G.state();
  const a = drop(g, piece(), 4),
    b = drop(g, piece(), 2),
    c = drop(g, piece(3, 3, 28), 5);
  const original = structuredClone(g.s);
  assert.equal(G.open(g, u, true).piece, c.gear);
  assert(G.change(g, u, "glSort"));
  G.open(g, u);
  assert.equal(u.order, 1);
  assert.deepEqual(
    u.lines.map((a) => a.item),
    [b, a, c],
  );
  assert(G.change(g, u, "glPick", 1));
  assert(G.change(g, u, "glMark"));
  assert.equal(G.get(g), a.gear);
  assert.equal(G.route(g, u), a);
  assert.equal(G.visible(g, a.gear, 3), true);
  assert.equal(G.visible(g, b.gear, 3), false);
  assert.equal(G.visible(g, c.gear, 3), false);
  assert.equal(G.visible(g, b.gear, 1), false);
  assert.equal(G.visible(g, c.gear, 2), true);
  for (const n of [2, 3]) {
    assert(G.change(g, u, "glSort"));
    const row = G.open(g, u);
    assert.equal(u.order, n);
    assert.equal(row.item, a);
    const all = g.s.equip.slice();
    all[0] = a.gear;
    assert.deepEqual(row.metrics, H.forecast(g, g.assess(all)));
    assert.equal(row.trial[0], a.gear);
    assert(Number.isFinite(row.life + row.dps));
    const key = n === 2 ? "dps" : "life";
    assert(u.lines[0][key] >= u.lines.at(-1)[key]);
  }
  assert(!G.change(g, u, "glPick", 3));
  assert(!G.change(g, u, "glStep", 0));
  assert.deepEqual(g.s, original);
  assert.deepEqual(g.drops, [a, b, c]);
});
test("walk to the physical drop, mark it once, inspect it in the bag, forget it at home", () => {
  const g = field(),
    u = G.state(),
    item = drop(g, piece());
  G.open(g, u);
  assert(G.mark(g, item.gear));
  g.click(G.route(g, u));
  assert.equal(g.target, item);
  assert.equal(g.s.bag.length, 0);
  for (let i = 0; i < 200 && g.drops.length; i++) g.step(0.025);
  assert.deepEqual(g.drops, []);
  assert.equal(G.held(g, item.gear), "背包");
  assert.equal(G.route(g, u), null);
  assert.equal(G.open(g, u, true).piece, item.gear);
  assert.equal(G.get(g), item.gear);
  assert(G.change(g, u, "glFrom", 1));
  assert.equal(G.open(g, u), null);
  assert(G.change(g, u, "glFrom", 2));
  assert.equal(G.open(g, u).location, "背包");
  assert(G.mark(g, item.gear));
  assert.equal(G.get(g), undefined);
  g.home();
  assert(!G.on(g));
  assert(!G.mark(g, item.gear));
  assert(!G.change(g, u, "glBody"));
  assert.deepEqual(G.list(g), []);
});
test("overflow quotes match actual collection, including a protected full pack and locker", () => {
  for (const full of [false, true])
    for (const locked of [false, true])
      for (const quality of [0, 3]) {
        const g = field(),
          u = G.state(),
          s = g.s;
        for (let i = 0; i < K.carry; i++) s.bag.push({ ...piece(i % 4, 0, 7), locked });
        if (full) for (let i = 0; i < K.capacity; i++) s.kits.chest.push(piece(1, 1, 12));
        const t = piece(0, quality, quality ? 80 : 3);
        const item = drop(g, t);
        const snapshot = structuredClone(s);
        const q = G.open(g, u);
        assert.deepEqual(s, snapshot);
        assert.equal(G.route(g, u), item);
        const prize = q.plan.path;
        g.collect(item);
        assert.equal(
          G.held(g, t),
          { recycle: "", locker: "私库", replace: "背包" }[prize],
          JSON.stringify({ full, locked, quality, prize }),
        );
        if (q.cost) assert(!s.bag.includes(q.cost));
        assert(s.bag.length <= K.carry);
        assert(s.kits.chest.length <= K.capacity);
        assert.equal(s.bag.length, K.carry);
        if (locked) assert.deepEqual(s.bag, snapshot.bag);
      }
});
test("reserved hunt rewards and stale pick requests cannot be collected early", () => {
  const g = field(),
    u = G.state(),
    d = drop(g, piece(1));
  G.open(g, u);
  g.hunt = { step: 2, gear: d.gear };
  assert.equal(G.route(g, u), null);
  assert(G.open(g, u).waiting);
  g.collect(d);
  assert(!g.s.bag.includes(d.gear));
  assert(g.drops.includes(d));
  g.hunt = null;
  g.drops = [];
  drop(g, { ...d.gear });
  assert.equal(G.route(g, u), null);
  assert(!G.mark(g, d.gear));
  assert(!G.mark(g, null));
});
test("label mode accepts only a single valid local preference", () => {
  for (const invalid of [null, "", false, "-1", 3, "03", "1 ", "4", "*", undefined])
    assert.equal(G.prefs(invalid), 0);
  for (let i = 0; i < 4; i++) assert.equal(G.prefs(String(i)), i);
  const g = field();
  const p = piece(1, 0);
  assert(G.visible(g, p, 0));
  assert(!G.visible(g, p, 1));
  assert(G.visible(g, { ...p, imprint: { hallmark: 1 } }, 2));
});
