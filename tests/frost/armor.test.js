"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../../js/frost/armor"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  gear = require("../../js/frost/arsenal"),
  I = require("../../js/frost/impact"),
  S = require("../../js/frost/sweep");
const close = (a, b, d = 1e-7) => assert(Math.abs(a - b) <= d, a + " differs from " + b);
const yaw = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function dummy(weapon = 0, mode = 0, zone = 0) {
  const s = F.initial(12);
  s.sigil = -1;
  s.equip[0] = gear.styled(s.equip[0], weapon, 1);
  s.wins = [1, 1, 1];
  const hits = [];
  const g = new F.World(
    s,
    (t, p) => {
      if (t === "hit") hits.push(p.contact);
    },
    () => 0.5,
  );
  assert(D.practice(g, zone, mode));
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  Object.assign(e, { elite: 0, toughness: 1e5 });
  h.combo = 0;
  return { e, h, s, g, hits };
}
test("an isolated fastening yields to repeated hits on that side, with different weapon tradeoffs", () => {
  for (const [id, count] of [
    [0, 4],
    [1, 3],
    [2, 2],
    [3, 6],
    [5, 5],
    [6, 6],
  ]) {
    for (const d of [-1, 1]) {
      const { g, e, h, hits } = dummy(id);
      h.x = d * 2;
      h.z = e.z;
      const attack = () => g.hit(e, 100, id === 3 ? "arrow" : "blade");
      for (let k = 1; k <= count; k++) {
        attack();
        assert.equal(hits.at(-1).gap, 0);
        assert.equal(hits.at(-1).local, d);
        assert.equal(hits.at(-1).wear.part, d);
        assert.equal(A.left(e, -d), 100);
        assert.equal(A.left(e, 0), 100);
        assert.equal(!!e.dents, k === count);
      }
      assert.equal(g.breaks, 0);
      assert.equal(g.tally.chips, 1);
      assert.equal(g.tally.fatigueBreaks, 1);
      assert.equal(e.firstBreak, d);
      assert.equal(hits.at(-1).material, "wood");
      assert.equal(A.left(e, d), 0);
      attack();
      assert.equal(hits.at(-1).wear, null);
      assert.equal(hits.at(-1).material, "hide");
      assert.equal(hits.at(-1).gap, A.forms[id][1]);
      assert.equal(g.tally.gaps, 1);
      h.x *= -1;
      attack();
      assert.equal(hits.at(-1).gap, 0);
      assert.equal(hits.at(-1).material, "wood");
      assert(A.left(e, -d) < 100);
      assert.equal(g.tally.gaps, 1);
    }
  }
});
test("a locked chest distributes shock to both braces then the remaining brace and finally the centre", () => {
  const { g, e, h, hits } = dummy(2);
  h.combo = 2;
  const strike = () => g.hit(e, 1, "blade");
  strike();
  assert(hits[0].wear.split);
  close(A.left(e, -1), A.left(e, 1), 1);
  assert.equal(A.left(e, 0), 100);
  for (let n = 0; !e.dents && n < 10; n++) strike();
  assert.equal(e.dents, 1);
  assert(A.left(e, -e.firstBreak) > 0);
  assert.equal(A.left(e, 0), 100);
  strike();
  assert.equal(e.dents, 2);
  assert.equal(A.left(e, 0), 100);
  assert(!hits.at(-1).wear.split);
  strike();
  assert(A.left(e, 0) < 100);
  assert.equal(e.dents, 2);
  strike();
  assert.equal(e.dents, 3);
  assert.equal(hits.at(-1).part, 0);
  assert.equal(g.tally.gaps, 0);
  for (let k = 0; k < 5; k++) strike();
  assert.equal(g.tally.chips, 3);
  assert.equal(g.tally.gaps, 5);
  assert.equal(g.tally.fatigueBreaks, 3);
  assert.deepEqual(e.fasteners, [100, 100, 100]);
});
test("critical impacts, vulnerability, material and load affect fastenings without extra detachments", () => {
  const loss = (flags = {}, material = "plate", force = 1, crit = false, special = false) => {
    const e = { max: 100, ...flags };
    return A.strain(e, { arm: 0, part: -1, special, sign: 1 }, force, material, crit)?.wear || 0;
  };
  assert.equal(loss(), 22);
  assert(loss({ kind: 2 }) < loss({ elite: 1 }) && loss({ elite: 1 }) < loss());
  assert(loss({}, "scale") < loss() && loss({}, "wood") > loss());
  assert(loss({}, "plate", 1, true) > loss());
  assert(loss({}, "plate", 1, false, true) > loss());
  assert(loss({}, "plate", 1.9) > loss());
  for (const f of [{ anchor: true }, { shield: true }, { dents: 1, firstBreak: -1 }, { max: 0 }])
    assert.equal(loss(f), 0);
  assert.equal(loss({}, "wood", 0), 0);
  assert.equal(A.bonus(4, 99), 0);
  assert.equal(A.bonus(6, 24), 20);
  assert.equal(A.bonus(6, 85), 21);
  const { g, e, h, hits } = dummy(2);
  e.strain = I.limit(e) - 0.01;
  e.fasteners = [99, 0, 0];
  h.x = -1.5;
  h.z = e.z;
  g.random = () => 0;
  g.hit(e, 2, "blade");
  const p = hits.at(-1);
  assert(p.crit && p.broken && p.wear.broken);
  assert.equal(p.part, p.wear.part);
  assert.equal(g.tally.chips, 1);
  assert.equal(e.dents, 1);
});
test("piercing the exposed side amplifies only direct physical damage, never its primed elemental payload", () => {
  const sample = (d, source = "blade", withStar = false) => {
    const { g, e, h, hits } = dummy();
    Object.assign(e, { dents: 1, firstBreak: d });
    h.x = -2;
    h.z = e.z;
    if (withStar) {
      g.attributes.lattice.channels[2] = { power: 1000 };
      e.star = { id: 2, until: 10 };
    }
    g.hit(e, 5000, source);
    return { p: hits.at(-1), log: g.tally };
  };
  for (const star of [true, false]) {
    const a = sample(-1, "blade", star),
      b = sample(1, "blade", star);
    assert.equal(a.p.gap, 11);
    assert.equal(b.p.gap, 0);
    close(a.log.dealt[0] / b.log.dealt[0], 1.11, 0.001);
    if (star) assert(a.log.dealt[2] > 1);
    close(a.log.dealt[2], b.log.dealt[2], 1);
  }
  for (const source of [
    "frost",
    "meteor",
    "scorch",
    "spark",
    "starArc",
    "echo",
    "sigil",
    "direct",
    "stray",
  ]) {
    const a = sample(-1, source),
      b = sample(1, source);
    assert.equal(a.p.gap, 0);
    assert.equal(a.p.wear, null);
    assert.equal(a.p.n, b.p.n);
  }
});
test("a shield absorbs contact before armour and fixed practice dummies reset cleanly", () => {
  const { g, e, h, hits } = dummy(0, 7);
  g.hit(e, 1, "blade");
  assert.equal(hits.length, 0);
  assert.equal(e.fasteners, undefined);
  assert.equal(g.tally.gaps, 0);
  assert(D.practice(g, 0, 0, true));
  const t = g.enemies[0],
    angle = t.angle;
  g.h.x = 2;
  g.h.z = t.z;
  g.step(0.025);
  assert.equal(t.angle, angle);
  g.hit(t, 5, "blade");
  assert(t.fasteners && A.left(t, 1) < 100);
  g.hit(t, 1e7, "blade");
  assert.equal(t.fasteners, undefined);
  assert.equal(A.left(t, 1), 100);
  assert.equal(t.dents, 0);
  assert.equal(g.practice.downs, 1);
  assert(D.practice(g, 0, 0, true));
  assert.equal(g.tally.chips + g.tally.gaps + g.tally.fatigueBreaks, 0);
});
test("the hand frame uses the shortest angular arc through the seam at the actual blade crossing", () => {
  const h = { x: 0, z: 0, combo: 0 },
    e = { x: 0, z: 2, angle: -Math.PI + 0.8 },
    g = { h, zone: 0 };
  const old = { x: 0, z: 2, angle: Math.PI - 0.8 };
  const p = { mode: "sweep", wind: 0.1, half: 0.05, hand: -1, span: 1.6, reach: 3.15 };
  const q = S.trace(g, { angle: 0, age: 0.13 }, p, 0.07, e, new Map([[e, old]]));
  close(q.origin.facingAtHit, Math.PI);
  const c = A.frame(g, e, q.origin, "blade", 0, null, -1);
  close(c.side, 0.32);
  assert.equal(c.part, -1);
  assert.equal(A.facing(null, e, 0.5), e.angle);
  assert.equal(A.facing(old, e, -1), old.angle);
  close(yaw(A.facing(old, e, 2), e.angle), 0);
});
test("an offset arrow enters the same shoulder on a rotating crossing at six simulation frequencies", () => {
  for (const x of [-0.48, -0.31, 0, 0.31, 0.48]) {
    let first;
    for (const hz of [24, 30, 40, 60, 90, 180]) {
      const { g, e, h, hits } = dummy(3);
      Object.assign(h, { x: 0, z: 0, angle: 0 });
      const strike = () => g.use(0, { x: 0, z: 9 });
      Object.assign(e, { x, z: 6, angle: Math.PI });
      strike();
      assert(g.art.volley.draw);
      const t = g.art.volley.draw.span + (6 - gear.fletching.lead) / 27.4;
      const pose = () => {
        e.x = x + (g.time - t) * 3.18;
        e.angle = yaw(Math.PI + (g.time - t) * 4.9, 0);
      };
      pose();
      g.ai = pose;
      for (let i = 0; i < 0.47 * hz; i++) g.step(1 / hz);
      assert.equal(hits.length, 1);
      const p = hits[0],
        q = p.point;
      assert(p.entry);
      close(p.angle, 0);
      close(q.y, p.entry.height);
      assert(q.y > 1.04 && q.y < 1.4);
      const local = (q.x - p.x) * Math.cos(q.angle) - (q.z - p.z) * Math.sin(q.angle);
      close(local, -p.side * 0.392);
      if (first) {
        close(first.side, p.side);
        close(first.entry.height, p.entry.height);
        assert.equal(first.local, p.local);
        assert.equal(p.wear.part, first.wear.part);
      } else first = p;
    }
    assert.equal(first.local, Math.sign(x));
  }
});

test("the PC profile drill rotates the pair together, preserving reach and restoring the chosen stance", () => {
  const { g, e, h } = dummy();
  const distance = F.distance(e, h);
  for (const fromSide of [true, false]) {
    g.home();
    assert(D.practice(g, 0, 0, false, false, fromSide));
    for (const reset of [false, true]) {
      if (reset) assert(D.practice(g, 0, 0, true));
      const a = g.h,
        b = g.enemies[0];
      close(F.distance(a, b), distance);
      close(yaw(a.angle, b.angle + Math.PI), 0);
      assert.equal(!!g.practice.profile, fromSide);
      assert.equal(Math.abs(a.x - b.x) > 1.9, fromSide);
      close(yaw(Math.atan2(b.x - a.x, b.z - a.z), a.angle), 0);
      g.intro = 0;
      g.use(0);
      for (let i = 0; i < 20; i++) g.step(0.025);
      assert.equal(g.tally.hits, 1);
    }
  }
});

test("the score and target bars both follow the camera's current right axis", () => {
  const e = { angle: 0, fasteners: [53, 0, 0] };
  const show = (m) => A.order(e, m).map((i) => A.left(e, i));
  assert.deepEqual(show([1, 0, 0]), [47, 100, 100]);
  assert.deepEqual(show([-1, 0, 0]), [100, 100, 47]);
  e.angle = Math.PI / 2;
  assert.deepEqual(show([0, 0, -1]), [47, 100, 100]);
  assert.deepEqual(show([0, 0, 1]), [100, 100, 47]);
});
