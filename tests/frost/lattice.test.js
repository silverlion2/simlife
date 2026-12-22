"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  L = require("../../js/frost/lattice"),
  K = require("../../js/frost/kits");
const clone = (x) => JSON.parse(JSON.stringify(x));
const start = () =>
  new F.World(
    F.initial(1),
    () => {},
    () => 0.5,
  );
test("twelve charms rotate about their pivots without ever wrapping, overlapping, or covering the lamp", () => {
  const o = L.initial();
  assert(L.valid(o));
  const blank = L.blank();
  assert.deepEqual(o.poses, blank);
  assert(!L.move(o, blank, 4, 1));
  o.ranks.fill(3);
  for (let i = 0; i < L.count; i++) {
    for (let turn = 0; turn < 4; turn++) {
      for (let j = 0; j < 25; j++) {
        // Independent check of the projected bounds and cell count.
        const p = L.move(o, blank, i, j, turn);
        const xy = L.pieces[i].shape.map(([x, y]) => {
          const [a, b] = [
            [x, y],
            [-y, x],
            [-x, -y],
            [y, -x],
          ][turn];
          return [(j % 5) + a, Math.floor(j / 5) + b];
        });
        const safe = xy.every(([x, y]) => x >= 0 && y >= 0 && x < 5 && y < 5 && !(x === 2 && y === 2));
        assert.equal(!!p, safe);
        if (!safe) continue;
        assert.deepEqual(
          L.cells(i, p[i]),
          xy.map(([x, y]) => 5 * y + x),
        );
        assert.equal(L.read(o, p).board.filter((n) => n === i).length, xy.length);
        assert(!L.move(o, p, (i + 1) % 12, j, turn));
        assert.deepEqual(L.move(o, p, i, -1), blank);
      }
    }
  }
  assert.deepEqual(o.poses, blank);
});
test("only paths to the heart conduct and the last cell determines the socket color", () => {
  const o = L.initial(),
    p = L.cross(),
    before = clone(o);
  assert.deepEqual(
    L.read(o, p).channels.map((c) => c.power),
    [67, 78, 131, 89],
  );
  assert.equal(L.read(o, p).powered, 4);
  assert.deepEqual(o, before);
  [p[0], p[1]] = [p[1], p[0]];
  let plan = L.read(o, p);
  assert.equal(plan.channels[0], null);
  assert.equal(plan.channels[1], null);
  assert.equal(plan.stats.steel, 3);
  assert.equal(plan.stats.fire, 4);
  const isolated = L.move(o, L.blank(), 0, 0);
  assert.equal(L.read(o, isolated).dormant, 1);
  assert.deepEqual(L.read(o, isolated).stats, {});
  const bridge = L.move(o, isolated, 1, 6, 1);
  assert.equal(L.read(o, bridge).powered, 2);
  o.ranks[4] = 2;
  const linked = L.move(o, L.cross(), 4, 5, 3);
  // Pivot 5 + turn 3 occupies 5,0,6, touching the steel point on both squares.
  plan = L.read(o, linked);
  assert.equal(plan.channels[0].boost, 21);
  assert.equal(plan.channels[0].size, 2);
  assert.equal(plan.stats.force, 11);
  assert.equal(plan.stats.armor, 18);
  assert(!L.move(o, linked, 1, 0));
});
test("forge quotes recheck victories, both campaigns and seal balances, including duplicate submissions", () => {
  const g = start(),
    s = g.s;
  assert(!L.refine(g, 4, 0));
  assert(!L.price(s, 14));
  const before = clone(s);
  s.wins[0] = 1;
  s.wins[1] = 1;
  for (let i = 0; i < L.count; i++) {
    const first = i < 4 ? 1 : 0;
    for (let j = first; j <= 2; j++) {
      const q = L.price(s, i);
      assert.equal(q.rank, j);
      assert.equal(q.route, i % 4);
      assert(!q.afford);
      s.stock[3] = q.core;
      s.stock[4] = q.gold;
      s.company.loot[q.route] = q.loot - 1;
      s.civic.seals = q.seals;
      const poor = clone(s);
      assert(!L.refine(g, i, j));
      assert.deepEqual(s, poor);
      s.company.loot[q.route]++;
      if (q.seals) {
        s.civic.seals = 0;
        assert(!L.refine(g, i, j));
        s.civic.seals = q.seals;
      }
      assert(L.refine(g, i, j));
      assert.deepEqual(s.stock.slice(3), [0, 0]);
      assert.equal(s.civic.seals + s.company.loot[q.route], 0);
      assert.equal(s.lattice.ranks[i], j + 1);
      s.stock[3] = s.stock[4] = s.civic.seals = s.company.loot[q.route] = 100;
      assert(!L.refine(g, i, j));
      s.stock[3] = s.stock[4] = s.civic.seals = s.company.loot[q.route] = 0;
    }
    assert.equal(L.price(s, i), null);
  }
  assert.deepEqual(s.lattice.poses, before.lattice.poses);
  assert.deepEqual(F.load(JSON.stringify(s), 1), s);
  assert(g.enter(0));
  assert(!L.apply(g, L.cross()));
});
test("full loadouts store poses but never restore old ranks. Legacy loadouts do not move the board", () => {
  const g = start(),
    s = g.s;
  const old = clone(s);
  delete old.lattice;
  assert.deepEqual(F.load(JSON.stringify(old), 1), s);
  const p = L.cross();
  assert(L.apply(g, p));
  p[0] = -1;
  assert(!L.apply(g, L.cross()));
  assert(K.save(g, 0, "星火"));
  s.lattice.ranks[1] = 3;
  const prior = g.attributes.m.fire;
  assert.equal(prior, 8);
  assert(L.apply(g, L.blank()));
  assert.equal(K.preview(g, 0, false).differs, false);
  assert.equal(K.preview(g, 0, true).stat.m.fire, 8);
  assert(K.apply(g, 0, true));
  assert.equal(g.attributes.m.fire, 8);
  assert.notEqual(s.lattice.poses, s.kits.plans[0].poses);
  assert.deepEqual(s.lattice.poses, L.cross());
  assert.deepEqual(F.load(JSON.stringify(s), 1), s);
  const reject = (f) => {
    const v = clone(s);
    f(v);
    assert.throws(() => F.load(JSON.stringify(v), 1));
  };
  reject((v) => (v.lattice.ranks[1] = 4));
  reject((v) => (v.lattice.poses[8] = 0));
  reject((v) => (v.lattice.poses[8] = 100));
  reject((v) => (v.lattice.poses[0] = 12));
  reject((v) => (v.lattice.poses[3] = 0.2));
  reject((v) => (v.lattice.poses[0] = 13));
  reject((v) => (v.lattice.ranks[3] = 0));
  reject((v) => (v.kits.plans[0].poses[1] = 61));
  delete s.kits.plans[0].poses;
  assert(L.apply(g, L.blank()));
  assert(!K.preview(g, 0, true).differs);
});
function field(n = 1) {
  const events = [],
    g = new F.World(
      F.initial(1),
      (k, p) => events.push([k, p]),
      () => 0.5,
    );
  assert(L.apply(g, L.cross()));
  assert(g.enter(0));
  g.intro = 0;
  const es = Array.from({ length: n }, (_, i) => ({
    ...g.enemies[0],
    x: i,
    z: 0,
    angle: 0,
    hp: 10000,
    max: 10000,
    kind: 0,
    cool: 2,
  }));
  g.enemies = es;
  return { g, e: es[0], es, events };
}
test("different attacks discharge exactly one primer, split actual damage and can prime the next link", () => {
  const { g, e, events } = field();
  g.hit(e, 10, "blade");
  assert(!e.star);
  g.h.combo = 2;
  g.hit(e, 10, "blade");
  assert.equal(e.star.id, 0);
  g.hit(e, 10, "blade");
  assert.equal(e.star.id, 0);
  g.hit(e, 10, "meteor");
  assert.equal(e.star.id, 1);
  assert.equal(g.breaks, 1);
  assert.equal(e.dents, 1);
  g.hit(e, 10, "frost");
  assert.equal(e.star.id, 2);
  g.hit(e, 10, "chain");
  assert.equal(e.star.id, 3);
  assert(e.stun >= 0.8);
  g.hit(e, 10, "spark", g.h, 1, 0);
  assert(!e.star);
  assert.equal(g.tally.hits, 7);
  assert.equal(
    g.tally.dealt.reduce((s, n) => s + n),
    e.max - e.hp,
  );
  assert.deepEqual(g.tally.bursts, [1, 1, 1, 1]);
  assert(g.tally.released > 30 && g.tally.released < e.max - e.hp);
  assert.deepEqual(
    events.filter(([k]) => k === "starBurst").map(([, p]) => p.id),
    [0, 1, 2, 3],
  );
  g.home();
  assert.equal(g.tally.released, 0);
});
test("blasts and arcs respect phase gates, range, repeat windows and existing adjacent primers", () => {
  const { g, es } = field(8);
  const [e, a, b, c, d, f, h, k] = es;
  h.shield = true;
  b.anchor = true;
  g.hit(e, 10, "meteor");
  g.hit(a, 10, "chain");
  g.hit(e, 10, "art");
  assert(a.hp < 9980 && c.hp < 10000);
  assert.equal(d.hp, 10000);
  assert.equal(b.hp, 10000);
  assert.equal(a.star.id, 3);
  const before = c.hp;
  g.hit(e, 10, "meteor");
  g.hit(e, 10, "salvo");
  assert.equal(c.hp, before);
  g.time += 0.13;
  g.hit(a, 10, "arrow", g.h, 1, 2);
  assert.equal(a.star.id, 0);
  assert.equal(h.hp, 10000);
  assert.equal(f.hp, 10000);
  assert.equal(k.hp, 10000);
  assert.equal(g.tally.bursts[3], 1);
  for (const source of ["sigil", "echo", "discharge", "splash", "gravity", "starFire", "starArc", "scorch"])
    g.hit(a, 1, source);
  assert.equal(a.star.id, 0);
  assert.equal(g.tally.bursts[0], 1);
  g.hit(b, 1, "frost");
  g.hit(h, 1, "frost");
  assert(!b.star && !h.star);
  g.time += L.life;
  g.hit(a, 1, "frost");
  assert.equal(g.tally.bursts[0], 1);
  a.shield = true;
  L.expire(g, a);
  assert(!a.star);
});
test("one lethal reaction yields one reward, counts real HP lost and leaves no reusable primer", () => {
  const { g, e } = field();
  g.hit(e, 1, "frost");
  const dealt = g.tally.dealt.reduce((a, b) => a + b);
  e.hp = 1;
  g.hit(e, 500, "arrow", g.h, 1, 2);
  assert.equal(g.s.kills, 1);
  assert.equal(g.summary.kills, 1);
  assert.equal(
    g.tally.dealt.reduce((a, b) => a + b),
    dealt + 1,
  );
  assert(!e.star);
  g.hit(e, 1, "blade");
  assert.equal(g.s.kills, 1);
  assert.equal(g.tally.bursts[2], 1);
});
