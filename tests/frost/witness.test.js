"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/spoor");
const U = require("../../js/frost/witness");
const R = require("../../js/frost/rhythm");
function trial(id, rank = 0) {
  const { g, s } = world(8315);
  assert(g.roam());
  for (const p of O.R.sites)
    if (p.kind === "cairn" && p.zone === id) s.range.done[p.id] = s.range.seen[p.id] = 1;
  if (rank) {
    s.range.stars[id] = 1;
    s.storm.ranks[id] = s.storm.wins[id] = rank - 1;
    for (let k = 0; k < rank - 1; k++) s.storm.best[3 * id + k] = 35000;
  }
  const l = S.lairs[id];
  Object.assign(g.h, { x: l.x, z: l.z + 3.9, angle: Math.PI });
  O.remember(g);
  const hunt = S.begin(g, id, rank);
  assert(hunt);
  const view = { game: g, hero: {} };
  view.rewind = { keeper: true, encounter: hunt, hero: view.hero };
  return { view, g, s, hunt, l };
}
function take(id, dodge, rank = 0, n = 141) {
  const { view, g, s, hunt, l } = trial(id, rank);
  let warning = 1e9,
    gold = 1e9;
  const clips = [];
  const before = [];
  for (let i = 0; i < n; i++) {
    if (hunt.cast) warning = Math.min(i, warning);
    if (S.signing(hunt.cast)) gold = Math.min(i, gold);
    if (dodge) {
      if (i === warning + 8) g.direction(id === 1 ? 0 : 1, id === 1 ? 1 : 0);
      if (i === warning + 28) g.direction(0, 0);
      if (i === gold + 8) {
        g.direction(id === 2 ? -1 : 0, id === 2 ? 0 : -1);
        assert(g.use(4));
      }
      if (i === gold + 13) {
        g.direction(0, 0);
        R.strike(g, null, true);
      }
    }
    g.step(0.025);
    R.tick(g, 0.025, 0.025);
    if (!g.range.spoor) break;
    const witness = U.sample(view, hunt);
    const clip = { time: g.time, witness };
    clips.push(clip);
    before.push(JSON.stringify(clip));
  }
  const phases = U.phases(clips);
  assert.deepEqual(
    clips.map((c) => JSON.stringify(c)),
    before,
    "mutable future leaked into the past"
  );
  const digest = JSON.stringify(s);
  for (const { witness: w } of clips) {
    assert.doesNotMatch(U.describe(w), /NaN|Infinity|undefined/);
    if (w.storm) assert.notEqual(w.storm.pulse, hunt.storm.pulse);
    if (w.cast) assert.notEqual(w.cast, hunt.cast);
    if (w.ribbon) assert.notEqual(w.ribbon, hunt.ribbon);
  }
  assert.equal(JSON.stringify(s), digest);
  return { view, g, s, hunt, l, phases, clips };
}
test("witness stamps the real first volley, return step and single attack from the displayed frames", () => {
  for (const l of S.lairs) {
    const { clips, phases, hunt } = take(l.id, true);
    assert.equal(hunt.traced, 1);
    assert.deepEqual(
      phases.map((p) => p.label),
      ["起手", "金纹", "踏印", "追斩"]
    );
    const [warn, gold, step, cut] = phases.map((p) => clips[p.i].witness);
    assert(!warn.cast.hit && !warn.cast.traced);
    assert(S.signing(gold.cast));
    assert.equal(step.ribbon.hit, null);
    assert.equal(step.ribbon.at, cut.ribbon.at);
    assert.match(U.describe(gold), /金纹/);
    assert.match(U.describe(step), /还可追斩/);
    assert.match(U.describe(cut), /追斩命中/);
    for (const aspect of [1.25, 16 / 9, 32 / 9]) {
      const pose = U.lens(clips, aspect);
      assert(Object.values(pose).every(Number.isFinite));
      for (const { witness: s } of clips)
        for (const p of [s.foe, s.hero]) {
          assert(Math.abs(p.x - pose.x) < pose.radius * 0.37 * aspect);
          assert(Math.abs(p.z - pose.z) < pose.radius * 0.37);
        }
    }
  }
});
test("a missed opening has no return marker; a partial recording never invents a pursuit", () => {
  const { phases, clips } = take(0, false);
  assert.deepEqual(
    phases.map((p) => p.label),
    ["起手", "初击"]
  );
  assert.match(U.describe(clips[phases[1].i].witness), /没有金纹/);
  assert.deepEqual(U.phases(clips.slice(0, 7)), []);
  const { clips: successful } = take(2, true);
  assert.deepEqual(U.phases(successful.slice(-4)), []);
});
test("current, failed, cleared, changed and abandoned clearings have distinct lifetimes", () => {
  for (const id of [0, 1, 2]) {
    const { view, g, hunt, l } = trial(id);
    assert.equal(U.encounter(view), hunt);
    g.hit(hunt.foe, 1e8);
    g.step(0.025);
    assert(!g.range.spoor);
    assert.equal(g.s.range.stars[id], 1);
    assert.equal(U.encounter(view), hunt);
    for (const [key, value] of [
      ["rescue", true],
      ["anger", true],
      ["skiff", {}],
      ["scout", {}],
      ["ride", { on: true }],
    ]) {
      const current = g.range[key];
      g.range[key] = value;
      assert(!U.encounter(view), key);
      g.range[key] = current;
    }
    assert.equal(U.encounter(view), hunt);
    const old = view.hero;
    view.hero = {};
    assert(!U.encounter(view));
    view.hero = old;
    g.h.z = l.z + l.escape + 0.01;
    assert(!U.encounter(view));
    const second = trial(id);
    second.g.h.z = l.z + l.escape + 0.01;
    second.g.step(0.025);
    assert(!second.g.range.spoor && second.hunt.foe.hp > 0);
    assert(!U.encounter(second.view));
  }
});
test("moving, locked and falling lightning retain their own positions, even after a different storm", () => {
  const { phases, clips } = take(1, true, 3, 310);
  for (const key of ["落雷", "回雷"])
    assert(
      phases.some((p) => p.label === key),
      key
    );
  assert(clips.some((c) => c.witness.storm?.pulse.latched));
  assert(clips.some((c) => c.witness.storm?.pulse.landed));
});
