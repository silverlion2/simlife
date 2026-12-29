"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, clear, hunt, F, M, B, P } = require("./hunt-fixture");
const D = require("../../js/frost/fencing");
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tick = (g, t, hz = 60) => {
  const n = Math.ceil(t * hz);
  for (let i = 0; i < n; ++i) B.tick(g, t / n);
};
// Target dummies are real wave actors placed outside one another's hit
// areas. Isolate the pole clock so pathfinding doesn't move the probes.
function field({ standard = 0, order = -1, learned = [], lace = false, hard = false } = {}) {
  const w = world();
  const { g, s, events } = w;
  if (hard) hunt(g);
  if (order >= 0) assert(P.choose(s, order));
  assert(g.enterMoot(0, 1, standard, hard));
  events.length = 0;
  const { moot: m, h } = g;
  Object.assign(h, { x: 0, z: 0, hp: g.attributes.hp, mp: 15, inv: 0 });
  g.intro = 0;
  m.learned = learned;
  m.lace = lace;
  B.start(g);
  for (const [i, e] of g.enemies.entries()) {
    Object.assign(e, { x: i ? 9 : 0, z: i ? 0 : 3, hp: 100000, max: 100000, stun: 0 });
  }
  const names = () => events.filter(([t]) => t === "flagArt").map(([, p]) => p.name);
  return { ...w, m, h, e: g.enemies[0], f: m.field, names };
}
test("tap and hold share a clipped aim point, reject stale releases and never spend a cooldown on a failed shot", () => {
  const { g, m, f, h, e } = field();
  const before = JSON.stringify(f);
  for (const point of [{ x: NaN, z: 1 }, { x: Infinity, z: 0 }, { x: "4", z: 3 }, {}]) {
    assert(!B.cast(g, point));
  }
  assert.equal(JSON.stringify(f), before);
  const p = B.press(g, "KeyZ", 350);
  assert(B.aim(g, p, 503, e));
  assert(!p.show);
  assert.deepEqual(p.point, { x: e.x, z: e.z });
  assert(B.aim(g, p, 504, { x: 100, z: -80 }));
  assert(p.show);
  assert(Math.abs(gap(h, p.point) - B.range) < 1e-7);
  const dest = p.point;
  assert(B.cast(g, p.point));
  assert(!B.aim(g, p, 510, h));
  assert.equal(gap(f.flag, dest), 0);
  assert.equal(m.casts, 1);
  assert(!B.cast(g));
  tick(g, f.flag.flight + 0.17);
  assert(!B.cast(g));
  tick(g, 0.02);
  assert.equal(B.press(g, "KeyZ", 900), null);
  assert(!f.flag && m.recalls === 1);
  assert(!B.cast(g));
  tick(g, B.cooldown);
  h.z = 9;
  assert.deepEqual(B.target(g, { x: 0, z: 200 }), { x: 0, z: 10.46 });
  const stale = B.press(g, "KeyZ", 2200);
  clear(g);
  assert(!B.aim(g, stale, 2900, h));
  assert(M.choose(g, m.draft[0], m.revision));
  assert(!B.aim(g, stale, 3100, h));
  assert.notEqual(f, m.field);
  g.finish(false);
  assert(!B.cast(g));
  assert.equal(B.press(g, "KeyZ", 4100), null);
});
test("duration, flight and pulse count are invariant at 10–144 Hz, with no manual aftershock on expiry", () => {
  const totals = [];
  for (const hz of [10, 24, 60, 144]) {
    const { g, m, e, f, names } = field({ learned: [3, 9] });
    assert(B.cast(g, e));
    tick(g, 6, hz);
    assert.equal(m.pulses, 8);
    assert.equal(m.recalls, 0);
    assert.equal(f.flag, null);
    assert.equal(f.lock, 0);
    assert.equal(m.damage, e.max - e.hp);
    assert.equal(names().filter((x) => x === "return").length, 1);
    assert(!names().includes("blast"));
    assert(!names().includes("sickle"));
    assert(!names().includes("volcano"));
    totals.push(m.damage);
  }
  assert.equal(new Set(totals).size, 1);
});
test("each order supports the first landing, never the second or an interrupted throw", () => {
  for (const order of [-1, 0, 1, 2]) {
    const { g, m, f, e, names } = field({ order });
    assert(B.cast(g, e));
    assert.equal(m.aid, 0);
    tick(g, 0.84);
    assert.equal(m.aid, order < 0 ? 0 : 1);
    assert.equal(names().includes("arrows"), order === 0);
    assert.equal(!!f.shell, order === 1);
    assert.equal(!!e.iceTime, order === 2);
    if (order === 1) {
      const shield = f.shell;
      assert.equal(B.absorb(g, -30), 0);
      assert.equal(B.absorb(g, 1), 1);
      assert.equal(B.absorb(g, 1e6), shield - 1);
      assert.equal(B.absorb(g, 1e6), 0);
      assert.equal(m.shielded, shield);
    }
    assert(B.cast(g));
    tick(g, 6);
    assert(B.cast(g, e));
    tick(g, 0.84);
    assert.equal(m.aid, order < 0 ? 0 : 1);
    assert.deepEqual(m.order, order);
    clear(g);
    assert(M.choose(g, m.draft[0], m.revision));
    assert(B.cast(g, g.h));
    tick(g, 0.34);
    assert.equal(m.aid, order < 0 ? 0 : 2);
  }
});
test("frost healing depends on the hero's final position and the unlocked stitch", () => {
  for (const lace of [false, true])
    for (const far of [true, false]) {
      const { g, m, h, e } = field({ standard: 1, lace });
      h.hp = 1;
      assert(B.cast(g, e));
      tick(g, 0.6);
      assert(e.iceTime > 0);
      if (far) h.z = -6;
      const mana = h.mp;
      assert(B.cast(g));
      const amount = Math.ceil(g.attributes.hp * (lace ? 0.07 : far ? 0 : 0.12));
      assert.equal(h.hp, 1 + amount);
      assert.equal(h.mp, mana + (amount ? 20 : 0));
      assert.equal(m.heals, amount);
    }
});
test("moving a tether crosses a target, length boosts recall and the storm stitch trades it for a chain", () => {
  const scores = [];
  for (const [d, lace] of [
    [3, false],
    [8, false],
    [8, true],
  ]) {
    const { g, m, h, e, names } = field({ standard: 2, lace });
    e.x = 4;
    e.z = d / 2;
    h.x = 4;
    assert(B.cast(g, { x: 4, z: d }));
    tick(g, 0.38);
    const before = m.damage;
    h.x = -2;
    tick(g, 0.6);
    assert.equal(m.damage, before);
    h.x = 4;
    tick(g, 0.54);
    assert(m.damage > before);
    const crest = e.hp;
    assert(B.cast(g));
    assert.equal(names().includes("jump"), lace);
    scores.push(crest - e.hp);
  }
  assert(scores[1] > scores[0]);
  assert(scores[1] > scores[2]);
  assert.equal(B.segment({ x: 1, z: 2 }, { x: 1, z: 2 }, { x: 4, z: 6 }), 5);
});
test("a narrow fire recall leaves five pulses on the locked return path while a normal one catches the wide target", () => {
  for (const lace of [false, true]) {
    const { g, h, e, names } = field({ lace });
    e.x = 3.8;
    e.z = 6;
    assert(B.cast(g, { x: 0, z: 6 }));
    tick(g, 0.65);
    assert.equal(e.hp, e.max);
    assert(B.cast(g));
    assert.equal(e.hp === e.max, lace);
    e.x = 0;
    e.z = 2;
    h.x = 8;
    const old = e.hp;
    tick(g, 2.29);
    assert.equal(names().filter((n) => n === "firepath").length, lace ? 5 : 0);
    assert.equal(e.hp < old, lace);
  }
});
test("all twelve arts can actually be triggered from real casts, hits, perfect guards, dives and recalls", () => {
  const scenarios = [
    { ids: [0, 4, 8], signals: ["meteor", "spring", "jump"] },
    { ids: [1, 7, 10], signals: ["blade", "falcon", "hammer"] },
    { ids: [2, 5, 6], signals: ["firepath", "glass", "floe"] },
    { ids: [3, 9, 11], signals: ["volcano", "sickle", "echo"] },
  ];
  for (const { ids, signals } of scenarios) {
    const { g, m, f, e, h, names } = field({ learned: ids });
    h.hp = 30;
    assert(B.cast(g, e));
    tick(g, 0.68);
    assert(B.cast(g));
    if (ids.includes(5)) {
      assert(D.guard(g, e));
      g.hurt(40, e, "claw", e);
      assert.equal(g.art.parried, 1);
      g.art.recoil = 0;
      g.use(4);
      assert(h.dash > 0);
      h.dash = 0;
      h.x = 1.5;
    }
    if (ids.includes(1)) {
      h.combo = 1;
      g.hit(e, 1, "blade");
      assert(!f.pending.some((a) => a.kind === 1 || a.kind === 10));
      h.combo = 2;
      g.hit(e, 1, "blade");
      g.hit(e, 1, "blade");
    }
    if (ids.includes(7) || ids.includes(11)) {
      g.hit(e, 1, "frost");
      g.hit(e, 1, "chain");
    }
    tick(g, 3.25);
    assert.deepEqual(
      m.effects.map((n, i) => (n ? [i, n] : null)).filter(Boolean),
      ids.map((i) => [i, 1])
    );
    assert(!f.pending.length);
    for (const key of signals) assert(names().includes(key), key);
    assert.equal(m.damage <= Object.values(g.tally.dealt).reduce((a, b) => a + b, 0), true);
    assert(m.damage > 0);
  }
});
test("a fire vent follows until it telegraphs, then stays put and punishes creatures left behind", () => {
  const damage = [];
  for (const dodge of [true, false]) {
    const { g, m, h, e, f, names } = field({ hard: true });
    h.x = 1;
    tick(g, 2.56);
    assert(!f.flare);
    h.x = 3;
    tick(g, 0.02);
    assert.equal(f.flare.x, 3);
    const life = h.hp;
    e.x = h.x;
    e.z = h.z;
    if (dodge) h.x = -2;
    tick(g, 1.36);
    assert.equal(g.h.hp === life, dodge);
    assert(!f.flare);
    assert.equal(names().filter((n) => n === "vent").length, 1);
    assert(m.damage > 0 && e.hp < e.max);
    damage.push(m.damage);
    tick(g, 3.27);
    assert.equal(f.flare.x, h.x);
  }
  assert(damage[0] > damage[1] * 2.3);
});
test("resonance is chosen by the actual colours, and one capture refreshes exactly one cooldown", () => {
  for (const [standard, learned, expected] of [
    [0, [1], "flame"],
    [1, [5], "crystal"],
    [2, [10], "jump"],
    [0, [5, 10], "crown"],
  ]) {
    const { g, h, e, f, m, names } = field({ standard, learned });
    assert(B.cast(g, e));
    tick(g, 0.75);
    assert(B.cast(g));
    tick(g, 0.14);
    assert(names().includes(expected), expected);
    assert(f.lock > 0);
    const mp = h.mp;
    m.score[0] = true;
    tick(g, 0.05);
    assert.equal(h.mp, mp + 12);
    assert.equal(m.flags, 1);
    assert.equal(f.lock, 0);
    assert(B.cast(g, e));
    tick(g, 0.24);
    assert(f.lock > 0);
    assert.equal(m.flags, 1);
    assert.equal(h.mp, mp + 12);
  }
});
