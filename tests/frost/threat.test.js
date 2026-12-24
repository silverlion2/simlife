"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const T = require("../../js/frost/threat");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const I = require("../../js/frost/impact");

function drill(id = 0, x = 0, z = 1.168, elite = false, mode = 2) {
  const events = [];
  const g = new F.World(
    F.initial(11),
    (type, p) => events.push({ type, p }),
    () => 0.51,
  );
  g.s.wins = [1, 1, 1];
  assert(D.practice(g, id, mode));
  g.intro = 0;
  const h = g.h,
    e = g.enemies[0];
  Object.assign(h, { x, z, angle: Math.PI });
  Object.assign(e, { x: 0, z: 0, kind: 0, angle: 0, elite: elite ? 1 : 0, strain: 0, stun: 0 });
  g.enemies = [e];
  I.prepare(g, e);
  const w = e.wind;
  const get = (type) => events.filter((x) => x.type === type).map((item) => item.p);
  const run = (rate = 60, move = () => {}) => {
    let t = 0;
    for (; t < w.max - 1e-10 && e.wind; ) {
      const step = Math.min(1 / rate, w.max - t);
      t += step;
      const progress = (t - w.max + w.span) / w.span;
      move(progress);
      I.step(g, e, step, true);
    }
    assert(!e.wind);
    return get("counter")[0];
  };
  return { h, g, w, e, run, get };
}

test("a fixed guard, chop and thrust resolve at the first actual touch, independent of tick size", () => {
  for (let id = 0; id < 3; id++)
    for (const elite of [false, true]) {
      let first;
      for (const hz of [7, 120, 48, 30, 9, 240]) {
        const { g, h, e, w, run, get } = drill(id, 0, 1.222, elite);
        const hp = h.hp,
          impact = run(hz);
        assert.equal(impact.struck, true);
        assert(h.hp < hp && !e.striking && !e.opening);
        assert.equal(get("cutAir").length, 1);
        assert.equal(get("contact").length, 1);
        const { point } = get("contact")[0];
        assert.equal(point.drop, id === 1);
        assert.equal(point.thrust, id === 2);
        assert.equal(point.across, id === 0);
        const q = impact.mark.q;
        assert(q > 0 && q < 1);
        first ??= q;
        assert(Math.abs(q - first) < 0.001);
        for (let i = 0; i < q - 0.001; i += 0.0004) assert(T.distance(w, T.blade(w, i), 0, 1.222) > 0);
        assert(T.distance(w, T.blade(w, q), 0, 1.222) < 1e-9);
        I.step(g, e, 0.35, true);
        assert.equal(get("contact").length, 1);
        assert(Math.hypot(h.knockX, h.knockZ) > 0);
      }
    }
});
test("the moving edge can intercept a runner between frames but cannot strike behind the swing", () => {
  for (const hz of [5, 12, 30, 80, 144]) {
    const { h, run } = drill(2, -1, 1.038);
    const hit = run(hz, (q) => {
      h.x = -1 + 2 * q;
    });
    assert(hit.struck, "miss at " + hz);
    const a = drill(0, -1.222, -0.465);
    const cut = a.run(hz, (q) => {
      // Only move into the original swept area after the edge is past it.
      a.h.z = -0.465 + Math.max(0, q) * 1.718;
    });
    assert(!cut.struck, "backtracking edge " + hz);
  }
});
test("different edges agree with the ground warning at the sides and ends of each path", () => {
  for (const elite of [false, true])
    for (let id = 0; id < 3; id++) {
      const { w } = drill(id, 0, 1.31, elite);
      for (let k = -60; k <= 60; k++) {
        const a = (k * Math.PI) / 60;
        const edge = T.reach(w, a);
        for (const d of [edge + 0.002, edge - 0.002, 1.5]) {
          if (d < 1.07) continue;
          const x = Math.sin(a) * d,
            z = Math.cos(a) * d;
          let actual = false;
          for (let n = 0; n <= 280; n++)
            if (T.distance(w, T.blade(w, n / 280), x, z) <= 0) {
              actual = true;
              break;
            }
          assert.equal(actual, d < edge, "id " + id + " d " + d + " angle " + a);
        }
      }
    }
});
test("the weapon checks its stroke on the first barricade, with no through-wall hit or free counter", () => {
  for (let i = 0; i < 3; i++) {
    const { e, h, g, get } = drill(i, 0, -2.508, false, 5);
    e.z = -0.672;
    e.angle = Math.PI;
    I.prepare(g, e);
    const hp = h.hp;
    I.step(g, e, 0.55, true);
    const p = get("counter")[0];
    assert.equal(hp, h.hp);
    assert(p.blocked && !p.struck);
    const strike = get("obstacle")[0];
    assert(strike.defender && strike.material === "wood");
    assert.equal(get("opening").length, 0);
  }
});
test("stepping outside a straight attack opens one counter per miss, spell damage and ticks leave it intact", () => {
  for (const id of [0, 1, 2]) {
    const { e, g, run, get } = drill(id, 0.925, 1.239);
    const hit = run();
    if (id === 0) {
      assert(hit.struck);
      continue;
    }
    assert(!hit.struck);
    assert(T.opened(e));
    assert.equal(get("opening").length, 1);
    g.hit(e, 10, "chain");
    g.hit(e, 10, "scorch");
    assert(T.opened(e));
    g.hit(e, 100, "blade");
    const first = get("contact").at(-1);
    const initial = e.strain;
    assert.equal(get("punish").length, 1);
    assert(!T.opened(e));
    assert.deepEqual([g.tally.openings, g.tally.counters], [1, 1]);
    g.hit(e, 100, "blade");
    const normal = get("contact").at(-1);
    assert(Math.abs(first.n / normal.n - 1.32) < 0.034);
    assert.equal(get("punish").length, 1);
    assert(initial > e.strain - initial);
  }
  const a = drill(2, 1.12, 1.514);
  a.run();
  I.decay(a.e, T.moves[2].opening + 0.002);
  assert(!T.punish(a.e, "blade"));
  const b = drill(2, 0, 4.006);
  b.run();
  assert(!T.opened(b.e));
});
test("a late guard meets a travelling edge, a freeze or death ends it, and a dash cannot double-claim an opening", () => {
  for (const id of [0, 1, 2]) {
    for (const action of [0, 1, 2, 3]) {
      const { g, h, e, w, get } = drill(id);
      const hp = h.hp;
      I.step(g, e, w.max - w.span + 0.001, true);
      if (action === 0) assert(D.guard(g, e));
      else if (action === 1) e.stun = 0.3;
      else if (action === 2) {
        h.inv = 0.277;
        g.evading = 0.28;
      } else e.hp = 0;
      I.step(g, e, 0.2, true);
      assert(!e.wind && !T.opened(e));
      assert.equal(h.hp, hp);
      assert.equal(get("deflect").length, action === 0 ? 1 : 0);
      assert.equal(get("counter").length, action % 2 ? 0 : 1);
      assert.equal(g.parries, action === 2 ? 1 : 0);
    }
  }
});

test("a stationary gear preview predicts the right impact, crossing a bearing invalidates it", () => {
  for (const elite of [false, true])
    for (let j = 0; j < 3; j++)
      for (const x of [0, 0.26, -0.314, 0.439, -0.49, 0.593, 1.137, 1.622, -1.3]) {
        const { g, w, e, get, run, h } = drill(j, x, 1.221, elite);
        const start = JSON.stringify(w);
        const hp = h.hp;
        const p = T.forecast(g, e, w);
        assert.equal(JSON.stringify(w), start);
        assert.equal(h.hp, hp);
        assert(!get("cutAir").length);
        const s = run(76);
        assert.equal(!!p, s.struck);
        if (p) {
          assert(Math.abs(p.edge.q - s.mark.q) < 0.002);
          assert(Math.abs(p.eta - (w.max - w.span * (1 - s.mark.q))) < 0.001);
        }
      }
  const { e, h, g, w, run } = drill(1, 0, 1);
  assert(T.forecast(g, e, w));
  h.x = -1.368;
  assert(!T.forecast(g, e, w));
  assert(!run().struck);
});

test("a new suit cannot receive an old opening or complete the previous wearer's strike", () => {
  for (const spent of [true, false]) {
    const { g, e, get, run } = drill(1, 1.234, 1.192);
    if (spent) {
      run();
      assert(T.opened(e));
    } else assert(e.wind);
    g.hit(e, 2e6, "direct");
    assert.equal(e.hp, e.max);
    assert(!e.wind && !T.opened(e));
    I.step(g, e, 0.56, true);
    assert.equal(get("counter").length, spent ? 1 : 0);
  }
});

test("a falling edge approaches the rounded helmet from above and descends to shoulder height on a graze", () => {
  for (const elite of [false, true]) {
    const heights = [];
    for (const x of [0, 0.171, 0.325, 0.464]) {
      const rows = [];
      for (const hz of [12, 30, 120]) {
        // At 0.909 m the descending blade extends past the centre
        // line even on the lighter guard. A longer reach can hit tip first.
        const { h, g, e, w, run, get } = drill(1, x, 0.909, elite);
        const read = T.forecast(g, e, w);
        assert(read);
        const prediction = T.landing(g, w, read.edge, read.normal);
        run(hz);
        const p = get("contact")[0].point;
        assert(p.down > 0 && p.down <= 1);
        assert(Math.hypot(p.x - prediction.x, p.z - prediction.z, p.y - prediction.y) < 0.002);
        const offset = Math.hypot(p.x - h.x, p.z - h.z);
        if (x === 0) assert(p.y > 2 && offset < 0.002);
        else assert(offset > 0.1 && p.x < h.x);
        rows.push(p.y);
      }
      assert(Math.max(...rows) - Math.min(...rows) < 0.0002);
      heights.push(rows[0]);
    }
    assert(heights.every((height, i) => i === 0 || height < heights[i - 1]));
  }
});
