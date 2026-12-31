"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/spoor");
const W = require("../../js/frost/writ");
const Cadence = require("../../js/frost/cadence");
const Chase = require("../../js/frost/chase");
const Rhythm = require("../../js/frost/rhythm");

// The save is staged at a paired clearing. All motion, including the
// return through the gold mark and the actual strike, is player input.
function challenge(id, rank, blade, bearing = 0) {
  const it = world(8315);
  const { g, s } = it;
  const draft = W.open(g);
  draft.blade = blade;
  assert(W.confirm(g, draft));
  assert(g.roam());
  for (const p of O.R.sites)
    if (p.kind === "cairn" && p.zone === id) s.range.done[p.id] = s.range.seen[p.id] = 1;
  if (rank) s.range.stars[id] = 1;
  const l = S.lairs[id];
  Object.assign(g.h, { x: l.x + 3.9 * Math.sin(bearing), z: l.z + 3.9 * Math.cos(bearing) });
  O.remember(g);
  const hunt = S.begin(g, id, rank);
  assert(hunt);
  return { ...it, hunt };
}

// In the overhead view, starting south of the stone, leave the first
// warning by walking right (wolf/owl) or down (spider) for half a second.
// Wait to see gold, then dash up (wolf/spider) or left (owl) and hold J.
// Both reactions are delayed 200 ms, sampled only on displayed frames.
function fight(it, hz, { round = 1, follow = false, single = false } = {}) {
  const { g, hunt, events } = it;
  const view = { game: g, hold: 0 };
  const camera = follow ? Chase.state() : null;
  if (camera) Chase.track(g, camera, 0);
  const away = follow ? [-1, 0] : hunt.id === 1 ? [0, 1] : [1, 0];
  const back = follow ? [1, -1] : hunt.id === 2 ? [-1, 0] : [0, -1];
  let action = "";
  let warning = Infinity;
  let gold = Infinity;
  const seconds = round === 2 ? 18 : 4;
  for (let frame = 0; frame < seconds * hz; frame++) {
    const t = frame / hz;
    if (round && hunt.round === round && hunt.cast) {
      warning = Math.min(warning, t);
      if (S.signing(hunt.cast)) gold = Math.min(gold, t);
    }
    const next =
      !round || t >= gold + (single ? 0.31 : 0.38)
        ? "attack"
        : t >= gold + 0.2
          ? "dash"
          : t >= warning + 0.2 && t < warning + 0.7
            ? "walk"
            : "";
    const move = next === "walk" ? away : next === "dash" ? back : null;
    if (move) {
      const d = Chase.movement(camera, ...move);
      g.direction(d.x, d.z);
    } else if (next !== action) g.direction(0, 0);
    if (next !== action) {
      action = next;
      if (action === "dash") assert(g.use(4));
      if (action === "attack") {
        if (single) assert(g.h.dash > 0, "single click is during the return step");
        Rhythm.strike(g, null, true);
      }
    }
    const elapsed = Cadence.run(view, 1 / hz, (d) => {
      if (!single && action === "attack") Rhythm.strike(g, null, false);
      g.step(d);
      Rhythm.tick(g, d, d);
      return d;
    });
    if (camera) Chase.track(g, camera, elapsed);
  }
  return events.map(([key]) => key).filter((key) => key === "inkStep" || key === "inkCut");
}

test("all three guardian patterns can be answered by a delayed walk, dash and normal attack", () => {
  for (const { id } of S.lairs) {
    for (const [rank, hz, blades] of [
      [0, 24, [0, 3, 4]],
      [1, 120, [6, 2, 5]],
    ]) {
      const it = challenge(id, rank, blades[id]);
      const { hunt, g } = it;
      assert.deepEqual(fight(it, hz), ["inkStep", "inkCut"], "clearing " + id + ", rank " + rank);
      assert.equal(hunt.traced, 1);
      assert(hunt.ribbon.hit - hunt.ribbon.at < S.pursuit);
      assert(hunt.foe.hp < hunt.foe.max);
      assert.equal(g.tally.taken, 0);
    }
  }
});

test("in F2 follow, A then W+D+Space and J works from different approach directions", () => {
  for (const { id } of S.lairs) {
    const it = challenge(id, 1, 0, [2.7, -1.4, 1.1][id]);
    assert.deepEqual(fight(it, 40, { follow: true }), ["inkStep", "inkCut"]);
    assert.equal(it.g.tally.taken, 0);
  }
});

test("one tap 110 ms into the return step is enough, in both cameras and on every guardian", () => {
  let weapon = 0;
  for (const { id } of S.lairs)
    for (const follow of [false, true]) {
      for (const [rank, hz] of [
        [0, 24],
        [1, 144],
      ]) {
        const it = challenge(id, rank, weapon++ % 7, follow ? [2.7, -1.4, 1.1][id] : 0);
        const moves = fight(it, hz, { follow, single: true });
        assert.deepEqual(moves, ["inkStep", "inkCut"]);
        assert.equal(it.g.tally.taken, 0);
        assert.equal(it.hunt.traced, 1);
      }
    }
});

test("holding J at the opening does not automatically earn a return strike", () => {
  for (const { id } of S.lairs) {
    const it = challenge(id, 0, 0);
    assert.deepEqual(fight(it, 30, { round: 0 }), []);
    assert.equal(it.hunt.traced, 0);
    assert(it.hunt.foe.hp < it.hunt.foe.max);
  }
});

test("a missed owl pattern still allows a return strike on the next cast", () => {
  const it = challenge(2, 0, 1);
  assert.deepEqual(fight(it, 30, { round: 2 }), ["inkStep", "inkCut"]);
  assert(it.g.tally.taken > 0);
  assert.equal(it.hunt.traced, 1);
});
