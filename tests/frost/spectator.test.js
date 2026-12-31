"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const C = require("../../js/frost/chase");
const V = require("../../js/frost/spectator");
const F = require("../../js/frost/model");
const A = require("../../js/frost/auto-battle");
const P = require("./homecoming");

test("one camera cut per boss approach, deferred on a dash, superseded by manual framing", () => {
  for (const zone of [0, 1, 2, 3, 4]) {
    const h = { x: 0, z: 0, dash: 0 },
      g = { time: 0, zone, h, wave: 2, enemies: [{ kind: 2, x: 10, z: 0, hp: 100 }] };
    const session = { hero: h },
      s = V.begin(session, null);
    assert(!V.shot(s, g));
    assert.equal(s.at, null);
    g.wave = 3;
    assert(!V.shot(s, g));
    g.time = 2;
    assert(!V.shot(s, g));
    g.time = 2.5;
    h.dash = 0.15;
    assert(!V.shot(s, g));
    h.dash = 0;
    assert(V.shot(s, g));
    assert(!V.shot(s, g));
    const free = V.begin(session, true);
    assert(!V.shot(free, g));
    g.time = 8;
    assert(!V.shot(free, g));
    const held = V.begin(session, false);
    assert(!V.shot(held, g));
    g.time = 9.5;
    g.enemies[0].x = 2;
    assert(!V.shot(held, { ...g, result: "victory" }));
    assert(!V.shot(held, { ...g, h: { ...h } }));
    assert(!V.shot(held, { ...g, town: true }));
    held.manual = true;
    assert(!V.shot(held, g));
  }
});
test("the late close camera leaves actual attacks, drops, time and party income unchanged", () => {
  const v = P.voyage(3, undefined, undefined, true, true);
  assert(v.town);
  for (const zone of [0, 1, 2, 3, 4]) {
    const s = zone ? v.s : F.initial(0);
    for (const hz of [24, 40, 120]) {
      const seed = 100 + zone * 31 + hz;
      function play(watched) {
        const g = P.run(seed, structuredClone(s));
        assert(g.enter(zone, 1, -1, zone < 3));
        assert(A.start(g, { mode: zone % 3 }));
        const session = A.current(g),
          guard = V.begin(session, false);
        const lens = C.state(),
          dt = 1 / hz;
        let cuts = 0;
        for (let n = 0; n < 160 * hz && !g.result; n++) {
          A.step(g);
          g.step(dt);
          g.advance(g.s.time + 1000 * dt);
          if (!watched) continue;
          if (V.shot(guard, g)) {
            assert.equal(g.wave, 3);
            cuts++;
          }
          if (cuts) {
            C.track(g, lens, dt, 1, null, g.arena ? { w: 960, h: 540 } : null);
            for (const k of ["yaw", "arm", "aim", "offset", "lead"]) assert(Number.isFinite(lens[k]));
          }
        }
        assert.equal(g.result, "victory");
        assert.equal(cuts, Number(watched), "camera cuts in zone " + zone + " at " + hz + " Hz");
        return { s: g.s, h: g.h, summary: g.summary, tally: g.tally, time: g.time };
      }
      assert.deepEqual(play(true), play(false));
    }
  }
});
