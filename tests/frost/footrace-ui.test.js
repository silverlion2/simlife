"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { world, cape, hunt, clear, roundTrip, J, B, M } = require("./hunt-fixture");
const P = require("../../js/frost/pacesetter");
const source = fs.readFileSync(require.resolve("../../js/frost/footrace-ui"), "utf8");
const A = vm.runInNewContext(source + "\nFrostFootraceUI", {
  FrostPacesetter: P,
  FrostBattleflag: B,
  FrostMoot: M,
  FrostJournal: J,
});
const steps = (g, n) => {
  for (let i = 0; i < n; i++) g.step(0.025);
};
const pick = (g) => assert(M.choose(g, g.moot.draft[0], g.moot.revision));

test("route study follows the recorded clock, can step among landed flags, and leaves the journal intact", () => {
  for (const flag of [0, 1, 2]) {
    const { g, s } = world();
    hunt(g);
    assert(g.enterMoot(0, 1, flag));
    assert(B.cast(g, { x: 4, z: 4 }));
    steps(g, 18);
    clear(g);
    pick(g);
    assert(B.cast(g, { x: 0, z: 2 }));
    g.direction(1, 0);
    g.use(4);
    steps(g, 29);
    clear(g);
    pick(g);
    assert(B.cast(g)); // The fight ends before the last flag lands.
    clear(g);
    const saved = structuredClone(s.fights);
    const u = A.state();
    assert(A.open(u, s.fights[0], s.fights[1]));
    assert.deepEqual(
      Array.from(u.ends, (e) => e.time),
      [475, 750, 25]
    );
    assert.equal(u.stats.length, 2);
    assert.match(u.stats[0], flag === 2 ? /雷线/ : /阵内/);
    const current = () => P.at(u.line, u.ms);
    assert.equal(current().flag, u.line.flags[0]);
    A.action(u, "frFlag", -1);
    assert.equal(current().flag, u.line.flags[1]);
    A.action(u, "frFlag", 1);
    assert.equal(current().flag, u.line.flags[0]);
    A.action(u, "frMove", 4);
    assert.equal(current().move, 4);
    A.action(u, "frSeek", 1e6);
    assert.equal(u.ms, u.record.ms);
    A.action(u, "frGo");
    assert(u.playing && u.overlay);
    assert.equal(u.ms, 0);
    A.action(u, "frLeg", 2);
    assert(!u.playing);
    assert.equal(u.ms, 1225);
    A.action(u, "frZoom");
    assert(u.zoom);
    assert(!A.open(u, { ...s.fights[0], pace: undefined }));
    assert.deepEqual(u, A.state());
    assert.deepEqual(s.fights, saved);
    roundTrip(s);
  }
});

test("early headland victories count time only in phases actually reached", () => {
  for (const phases of [0, 1, 2]) {
    const { g, s, e } = cape();
    steps(g, 22);
    for (let i = 0; i < phases; i++) {
      e.hp = e.max * [0.69, 0.35][i];
      steps(g, 1);
    }
    clear(g);
    const u = A.state();
    assert(A.open(u, s.fights[0], null));
    assert.deepEqual(
      Array.from(u.ends, (v) => v.time),
      [575, phases ? 25 : -1, phases > 1 ? 25 : -1]
    );
    assert.equal(u.ends[phases].final, phases < 2);
    assert.equal(
      u.ends.filter((v) => v.time > 0).reduce((a, v) => a + v.time, 0),
      u.record.ms
    );
    A.action(u, "frLeg", phases);
    assert.equal(u.ms, [0, 575, 600][phases]);
    A.action(u, "frLeg", 2);
    assert.equal(u.ms, [0, 575, 600][phases]);
  }
});

test("a defeat preserves the last playable leg but never awards a split, including at time zero", () => {
  for (let waves = 0; waves < 3; waves++) {
    const { g, s } = world();
    assert(g.enterMoot(0));
    for (let i = 0; i < waves; i++) {
      clear(g);
      pick(g);
    }
    g.finish(false);
    const u = A.state();
    assert(A.open(u, s.fights[0]));
    assert.deepEqual(
      Array.from(u.ends, (v) => v.time),
      [waves ? 25 : -1, waves > 1 ? 25 : -1, -1]
    );
    assert(u.ends[waves].lost);
    assert(!u.overlay && !u.stats.length);
    A.action(u, "frLeg", waves);
    assert.equal(u.ms, waves * 25);
    A.action(u, "frFlag", -1);
    assert.equal(u.ms, waves * 25);
    A.clear(u);
    assert(!A.action(u, "frGo"));
  }
});
