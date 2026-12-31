"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { B, G, J, clear, cape, roundTrip } = require("./hunt-fixture");
const W = require("../../js/frost/tidewall");
const Clock = require("../../js/frost/cadence");

const rates = [10, 24, 60, 144];
function edge(rank = 2, standard = 0) {
  const w = cape({ rank, standard });
  w.e.hp = 0.68 * w.e.max;
  w.g.step(0.025);
  assert.equal(w.r.phase, 1);
  return w;
}
function until({ g }, stop, hz = 60) {
  const clock = { game: g, hold: 0 };
  for (let i = 0; i < 8 * hz && !g.result && !stop(); i++)
    Clock.run(clock, 1 / hz, (dt) => {
      g.step(dt);
      return dt;
    });
  assert(stop(), JSON.stringify([g.result, g.time, g.gale.tide]));
}
function names({ events }) {
  return events.filter(([k, p]) => k === "gale" && p.motion === "tide").map(([, p]) => p.name);
}

test("tier one keeps its original rest, tier two crosses once on each phase change, tier three returns", () => {
  for (const rank of [1, 2, 3]) {
    const c = edge(rank),
      { r, g, e, h, s } = c;
    for (let i = 0; i < 2; i++) {
      if (i) {
        e.hp = e.max * 0.28;
        g.step(0.025);
      }
      assert.equal(r.phase, i + 1);
      assert.equal(!!r.tide, rank !== 1);
      let angle;
      for (let j = 1; j < rank; j++) {
        const w = r.tide;
        assert.equal(w.repeat, j > 1);
        assert.equal(G.cue(g).name, j > 1 ? "回潮" : "横海潮");
        if (j > 1) assert(Math.cos(w.angle - angle) < -0.8);
        angle = w.angle;
        Object.assign(h, W.at(w, 1, w.gap));
        assert(W.inside(w, h));
        assert.equal(W.aim(g), null);
        until(c, () => w.hit);
        assert.equal(w.through, "gate");
        assert.equal(G.cue(g).done, true);
        until(c, () => r.tide !== w);
        assert.equal(r.action, null);
      }
      assert.equal(r.tide, null);
      assert.equal(r.waves, (rank - 1) * (i + 1));
    }
    assert.equal(r.hits, 0);
    assert.deepEqual(names(c), Array(2 * (rank - 1)).fill("flood"));
    clear(g);
    const rec = J.readHunt(s.fights[0].hunt);
    assert.deepEqual([rec.waves, rec.splits, rec.sheltered], [2 * (rank - 1), 0, 0]);
    roundTrip(s);
  }
});
test("the foam, side gates and the pole all use the same rotated coordinates", () => {
  const { r } = edge(),
    w = r.tide;
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    const wr = { ...w, dx: Math.sin(a), dz: Math.cos(a), cut: -3.71 };
    for (const d of [-9, -1, 1, 7]) {
      for (const [lane, rad] of [
        [wr.gap, W.gate],
        [wr.cut, W.cleft],
      ]) {
        for (const dir of [-1, 1]) {
          const x = lane + dir * (rad - 0.001);
          const p = W.at(wr, d, x);
          assert(Math.abs(W.dot(wr, p) - d) < 1e-7 && Math.abs(W.side(wr, p) - x) < 1e-7);
          assert(W.inside(wr, p));
          assert(!W.inside(wr, W.at(wr, d, lane + dir * (rad + 0.001))));
        }
      }
    }
  }
  assert.equal(W.front(w), -W.reach);
  assert.equal(W.front({ ...w, time: 9 }), W.reach);
});
test("all three standards split the oncoming wall, reflect damage and give the sheltered knight 12 mana exactly once", () => {
  for (const standard of [0, 1, 2])
    for (const hz of rates) {
      const c = edge(2, standard),
        { g, h, m, e, r } = c,
        w = r.tide,
        life = h.hp;
      const p = G.intercept(g);
      assert(p && W.dot(w, p) < W.dot(w, h));
      assert.equal(B.cast(g), true);
      assert(m.field.flag.flying);
      h.mp = 2;
      until(c, () => w.cut !== null, hz);
      assert.equal(W.aim(g), null);
      assert(e.hp < e.max * 0.68 && m.damage > 0);
      assert(W.inside(w, h));
      assert(!w.hit);
      h.mp = 0;
      const start = g.time;
      until(c, () => w.hit, hz);
      assert(Math.abs(h.mp - (g.time - start) * g.attributes.gain - 12) < 1e-7);
      assert.equal(w.through, "cut");
      assert.equal(h.hp, life);
      until(c, () => !r.tide, hz);
      assert.deepEqual([r.waves, r.splits, r.sheltered, r.hits, m.casts], [1, 1, 1, 0, 1]);
      assert.deepEqual(names(c), ["flood", "split"]);
    }
});
test("the same planted pole can divide both directions but cannot shelter a knight it has already passed", () => {
  for (const hz of rates) {
    const c = edge(3),
      { g, s, r, m } = c;
    assert(B.cast(g));
    until(c, () => r.tide?.repeat, hz);
    assert.deepEqual([r.splits, r.sheltered, r.washed, m.field.lock], [1, 1, 0, 0]);
    until(c, () => !r.tide, hz);
    assert.deepEqual([r.waves, r.splits, r.sheltered, r.washed, m.casts], [2, 2, 1, 1, 1]);
    assert.deepEqual(names(c), ["flood", "split", "flood", "wash", "split"]);
    clear(g);
    const rec = s.fights[0],
      row = J.readHunt(rec.hunt);
    assert.deepEqual([row.waves, row.splits, row.sheltered], [2, 2, 1]);
    assert.deepEqual(
      row.picks.map((a) => a.id),
      m.learned
    );
    assert.equal(rec.hunt.length, 20);
    roundTrip(s);
    for (const fake of [
      [0, 0, 0],
      [5, 2, 1],
      [1, 2, 1],
      [2, 1, 2],
      [2, 2, -1],
      [1, 1.1, 1],
      [1, 1],
    ]) {
      const bad = { ...rec, hunt: [...rec.hunt.slice(0, -3), ...fake] };
      assert(!J.valid([bad]), JSON.stringify(fake));
    }
    assert(!J.valid([{ ...rec, tier: 1 }]));
  }
});
test("a late flag cannot erase a hit, passing offers no damage while airborne or set inside the existing gap", () => {
  for (const kind of ["late", "early", "flying", "gap", "in front", "behind", "same"]) {
    const c = edge(),
      { g, h, m, r } = c,
      w = r.tide;
    w.time = w.span / 2;
    const dt = 0.025,
      travel = (dt * 2 * W.reach) / w.span;
    Object.assign(h, W.at(w, W.half + travel * 0.5, 0));
    assert.equal(W.aim(g), null);
    const x = kind === "gap" ? w.gap : 0,
      z = W.half + travel * (kind === "in front" ? 0.37 : kind === "behind" ? 0.63 : 0.5);
    const age = 0.5 * dt + (kind === "late" ? -1 : 1) * 1e-4;
    m.casts = 1;
    m.field.flag = {
      ...W.at(w, z, x),
      age: kind === "early" || kind === "late" ? age : 0.7,
      flying: kind === "flying",
    };
    const hp = h.hp;
    W.advance(g, dt);
    const shielded = ["early", "in front", "same"].includes(kind);
    assert.equal(w.through, shielded ? "cut" : "wash", kind);
    assert.equal(w.spent, shielded || kind === "behind", kind);
    assert.equal(h.hp === hp, shielded, kind);
    assert(Math.abs(w.contact) < 1e-6);
    W.advance(g, dt);
    assert.equal(r.splits, Number(w.spent), kind);
    assert.equal(r.sheltered, Number(shielded), kind);
  }
});
test("crossing the lane during one slice samples the knight at contact, not where the frame ends", () => {
  for (const mode of ["enter", "leave"]) {
    const c = edge(),
      { g, h, r } = c,
      w = r.tide;
    const dt = 0.025,
      pre = W.half - (0.5 * dt * 2 * W.reach) / w.span;
    w.time = w.span / 2 - dt;
    const side = w.gap + W.gate;
    const f = mode === "enter" ? 1 : -1;
    const start = W.at(w, pre, side + f * 0.14);
    Object.assign(h, W.at(w, pre, side - f * 0.04));
    W.advance(g, dt, start);
    assert(Math.abs(w.contact - side - f * 0.05) < 1e-7);
    assert.equal(w.through, mode === "enter" ? "wash" : "gate", mode);
  }
});
test("a crest is spent against a dash even when the knight immediately exits invulnerability", () => {
  const c = edge(),
    { r, g, h } = c,
    w = r.tide,
    hp = h.hp;
  until(c, () => W.front(w) > W.dot(w, h) - 1.53);
  h.inv = 0.19;
  g.evading = 0.19;
  until(c, () => w.hit);
  assert.equal(w.through, "dodge");
  assert.equal(g.parries, 1);
  h.inv = 0;
  until(c, () => !r.tide);
  assert.deepEqual([h.hp, r.hits, r.washed], [hp, 0, 0]);
  assert.deepEqual(names(c), ["flood"]);
});
test("a moving wall samples invulnerability at the crest, between two steps", () => {
  for (const hz of [40, 120])
    for (const lead of [0.415, 0.42]) {
      const c = edge();
      const { r, g, h } = c;
      const w = r.tide;
      const z = 1.16;
      Object.assign(h, W.at(w, z + 3.96));
      const hit = g.time + ((z + W.reach - W.half) * w.span) / (2 * W.reach) - w.time;
      const input = hit - lead;
      while (g.time < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - g.time));
      g.direction(-w.dx, -w.dz);
      g.use(4);
      g.direction(0, 0);
      until(c, () => w.hit, hz);
      assert.equal(w.through, lead < 0.42 ? "dodge" : "wash");
      assert.equal(g.parries, Number(lead < 0.42));
    }
});

test("defeat in the first tide suppresses the counterwave, rewards and further contacts", () => {
  const c = edge(3),
    { r, g, h, s, m } = c,
    w = r.tide;
  const before = structuredClone([s.moot, s.gale]);
  h.hp = 1;
  until(c, () => !!g.result);
  assert.equal(g.result, "defeat");
  assert(r.failed && !r.finished && !r.granted);
  assert.deepEqual(names(c), ["flood", "wash"]);
  const stamp = w.time;
  W.advance(g, 6);
  assert.equal(w.time, stamp);
  assert.equal(W.begin(g, w), undefined);
  assert(!B.cast(g));
  assert.deepEqual([s.moot, s.gale], before);
  assert.equal(m.marks, 0);
  assert.deepEqual(s.fights[0].hunt.slice(-3), [1, 0, 0]);
  roundTrip(s);
  g.home();
  assert.equal(g.gale, null);
  assert.equal(W.aim(g), null);
});
test("a lethal reflection resolves a single kill and prevents any later contact, even in the same step", () => {
  const c = edge(3),
    { e, r, g, h, s, m } = c,
    w = r.tide,
    before = h.hp;
  w.time = w.span / 2;
  Object.assign(h, W.at(w, W.half + 0.19));
  m.casts = 1;
  m.field.flag = { ...W.at(w, W.half + 0.08), age: 0.4, flying: false, pulse: 0.54 };
  e.hp = 1;
  g.step(0.025);
  assert(r.finished);
  assert(!w.hit);
  assert.equal(r.tide, null);
  assert.equal(h.hp, before);
  assert.deepEqual([r.waves, r.splits, r.sheltered], [1, 1, 0]);
  until(c, () => g.result);
  assert.equal(g.result, "victory");
  assert.deepEqual(names(c), ["split"]);
  assert.equal(s.gale.wins[2], 1);
  assert.deepEqual(s.fights[0].hunt.slice(-3), [1, 1, 0]);
  roundTrip(s);
});
