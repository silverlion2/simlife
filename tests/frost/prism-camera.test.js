"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("./looking-glass"),
  C = require("../../js/frost/chase");
const { cos, sin, hypot, abs, tan, PI, max, min } = Math;

// Projection follows the real pursuit camera. These bounds describe the
// centrelines of the torsos, not the silhouettes of the weapons or plumes.
function frame(m, h, aspect) {
  const p = C.pose(m, h),
    c = cos(m.azimuth),
    s = sin(m.azimuth);
  const D = hypot(p.x - p.tx, p.z - p.tz),
    H = p.y - p.ty,
    sz = hypot(D, H);
  const height = tan((max(49.5, min(71, 65 / aspect)) * PI) / 360);
  function project(unit, y) {
    const x = unit.x - p.x,
      z = unit.z - p.z,
      up = y - p.y,
      away = x * s + z * c;
    const size = (2 * height * (-D * away - H * up)) / sz;
    assert(size > 0);
    return [0.5 + (x * c - z * s) / size / aspect, 0.5 - (D * up - H * away) / sz / size];
  }
  return project;
}
test("chasing a mirror opponent separates the bodies without whipping the camera through dodge or recovery", () => {
  let count = 0,
    close = 0,
    overlap = 0,
    turn = 0,
    stroke = 0,
    hidden = 0;
  for (const [rank, direct, blade] of [
    [1, true, 0],
    [3, false, 6],
    [3, false, 2],
    [2, true, 3],
    [3, true, 5],
    [3, true, 0],
  ]) {
    const g = P.run(P.stage(3, rank, blade)),
      m = C.state(),
      hand = C.state();
    assert(g.enterPrism(rank));
    C.orbit(hand, -317, 41);
    const heading = hand.yaw;
    const step = g.step.bind(g);
    g.step = (dt) => {
      step(dt);
      const h = g.h,
        e = g.prism.owner;
      if (g.result || e.hp <= 0) return;
      const before = m.kicked ? m.azimuth : null;
      C.track(g, m, dt);
      if (before !== null) turn = max(turn, abs(C.wrap(m.azimuth - before)) / dt);
      C.track(g, hand, dt);
      assert.equal(hand.yaw, heading);
      count++;
      const project = frame(m, h, 16 / 9),
        hero = project(h, 1.116),
        foe = project(e, 1.38);
      for (const ratio of [16 / 9, 4 / 3]) {
        const camera = ratio === 16 / 9 ? project : frame(m, h, ratio);
        const [x, y] = camera(e, 2.91);
        assert(
          y > 0.12 && x > 0.055 && x < 0.945 && camera(h, 0)[1] < 0.855,
          "crown or boots behind the HUD",
        );
      }
      if (hypot(e.x - h.x, e.z - h.z) < 3.37) {
        close++;
        const tight = abs(hero[0] - foe[0]) < 0.049 && abs(hero[1] - foe[1]) < 0.152;
        if (tight) overlap++;
        if (g.prism.host) {
          stroke++;
          if (tight) hidden++;
        }
      }
    };
    P.duel(g, direct ? "stand" : "master");
  }
  assert(count > 6000 && close > 3500 && stroke > 700);
  assert(overlap < close * 0.035 && hidden < stroke * 0.042, [close, overlap, stroke, hidden].join(" / "));
  assert(turn < 4.7, "abrupt turn on auto-aim " + turn);
});
