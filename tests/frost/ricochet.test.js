"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  K = require("../../js/frost/fencing"),
  R = require("../../js/frost/ricochet"),
  B = require("../../js/frost/ballistics"),
  D = require("../../js/frost/delve"),
  P = require("../../js/frost/physics"),
  C = require("../../js/frost/catacomb");
const close = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + " differs from " + b);
function setup(bow = 3, lesson = true) {
  const events = [];
  const g = new F.World(
    F.initial(0),
    (type, p) => events.push([type, p]),
    () => 0.8,
  );
  A.refit(g, 0, bow, 1);
  assert(K.practice(g, 0, 5, false, lesson));
  return {
    g,
    h: g.h,
    e: g.enemies[0],
    q: g.practice.freight[0],
    events,
    hits: (type) => events.filter(([t]) => t === type).map(([, p]) => p),
    run: (hz = 60) => {
      for (let i = 0; i < hz; i++) g.step(1 / hz);
    },
  };
}
test("normal and tangent velocities lose the surface-specific share of momentum", () => {
  const ray = (material, dot) => R.reflect({ material, nx: 0, nz: 1, at: 2 }, Math.acos(dot));
  const copper = ray("bronze", 0.371),
    stone = ray("stone", 0.371);
  assert(copper.energy > stone.energy);
  assert(0 < stone.energy && copper.energy < 1);
  for (const material of ["stone", "bronze", "crystal"]) {
    for (const d of [0.011, 0.126, 0.369, 0.421]) {
      const r = ray(material, d),
        [elastic, , friction] = P.surfaces[material];
      close(Math.cos(r.angle) * r.ratio, -elastic * d);
      close(Math.sin(r.angle) * r.ratio, (0.949 - friction * 0.416) * Math.sqrt(1 - d * d));
      close(r.energy, r.ratio * r.ratio);
      assert(r.ratio > 0 && r.ratio < 1);
    }
    for (const d of [-0.6, -0.1, 0, 0.001, 0.765, 1]) assert.equal(ray(material, d), null);
  }
  for (const m of ["wood", "leather", "cloth", undefined]) assert.equal(ray(m, 0.171), null);
  assert.equal(ray("stone", 0.515), null);
  assert(ray("bronze", 0.515));
});
test("the first bank shot and its predicted crossing agree, one strike on the far side of solid cover", () => {
  let expected = 0;
  for (const hz of [20, 24, 30, 48, 60, 90, 144, 240]) {
    const { g, h, e, q, run, hits } = setup();
    assert(!g.clearSight(h, e));
    const sight = R.guide(g, h.angle);
    assert(sight.at && sight.energy);
    assert(P.obstacle(g, h, e).crate === q);
    const saved = JSON.stringify(g.s);
    g.click(R.board);
    run(hz);
    const p = hits("redirectArrow")[0];
    assert.equal(hits("redirectArrow").length, 1);
    assert.equal(hits("obstacle").length, 1);
    assert.equal(hits("bankHit").length, 1);
    assert.equal(g.tally.hits, 1);
    assert.equal(g.tally.bankHits, 1);
    assert.equal(q.hp, 100);
    close(p.x, sight.at.x, 0.0003);
    close(p.z, sight.at.z, 0.0003);
    close(p.energy, sight.energy);
    const length = Math.hypot(h.x - sight.at.x, h.z - sight.at.z);
    close(p.age, length / 27.4);
    if (!expected) expected = e.hp;
    assert.equal(e.hp, expected);
    assert.equal(hits("arrowFall").length, 0);
    assert(K.practice(g, 0, 5, true));
    assert(g.practice.range);
    assert.equal(g.tally.bankHits, 0);
    assert.equal(JSON.stringify(g.s), saved);
  }
});
test("a straight shot hits the load, while holding the panel square sheds a shaft instead of reflecting", () => {
  const { g, h, e, q, run, hits } = setup();
  g.use(0, e);
  run();
  assert.equal(q.hp, 81);
  assert.equal(g.tally.hits, 0);
  assert.equal(hits("arrowFall").length, 0);
  Object.assign(h, { x: -1.487, z: 1.419, angle: Math.PI });
  g.use(0, { x: h.x, z: -4 });
  run();
  assert.equal(g.tally.bankShots, 0);
  assert.equal(hits("arrowFall").length, 1);
  assert(hits("arrowFall")[0].split);
  assert.equal(g.art.volley.flying.length, 0);
});
test("a ricochet can graze at most once and cannot pierce, extend its budget or hit a previous target", () => {
  const { g, h, e, hits } = setup();
  g.h.combo = 1;
  g.combo = 1;
  g.use(0, R.board);
  B.step(g, 0.33);
  const arrow = g.art.volley.flying[0];
  assert(arrow.after);
  assert.equal(arrow.penetrate, 1);
  const rest = 13.21 - 27.4 * arrow.after.age;
  close(arrow.speed, 27.4 * arrow.after.ratio);
  close(arrow.left, rest * arrow.after.ratio - (arrow.t - arrow.after.age) * arrow.speed);
  assert(!R.skip(g, arrow, { material: "bronze", nx: 1, nz: 0, at: 1 }, h, 8, 0.49));
  assert.equal(hits("redirectArrow").length, 1);
  arrow.taken.add(e);
  B.step(g, 0.68);
  assert.equal(hits("hit").length, 0);
  assert.equal(g.art.volley.flying.length, 0);
});
test("the specialist bay never permanently equips a bow, never admits staves and resets cleanly", () => {
  for (const arm of [0, 1, 2, 4, 5, 6]) {
    const { g } = setup(arm, false);
    assert(!K.practice(g, 0, 5, true, true));
    assert.equal(K.weapon(g.s), arm);
    assert(!g.practice.range);
    assert.equal(P.posts(g), P.yard);
  }
  const { g } = setup();
  g.home();
  assert.equal(P.posts(g), P.yard);
  assert(K.practice(g, 0, 5));
  assert(!g.practice.range);
});
// Build a sightline next to an actual generated pillar. Start from the
// angle of incidence, never change the map to accommodate a trajectory.
function stoneLane(hz) {
  const { g, e, hits } = setup();
  g.home();
  assert(D.camp(g));
  const m = g.delve.map,
    rise = 1.678,
    span = 4.45,
    run = 3.83;
  const yaw = Math.atan2(span, -rise);
  const slope = ((rise / span) * P.surfaces.stone[0]) / (0.949 - P.surfaces.stone[2] * 0.416);
  for (const c of m.columns) {
    if (c.kind !== 1 || m.blocks[c.id] !== 1) continue;
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        const cross = { x: c.x, z: c.z + j * (C.world * 0.5 + R.margin) };
        const start = { x: c.x - i * span, z: cross.z + j * rise };
        const target = { x: c.x + run * i, z: cross.z + j * run * slope };
        if (!C.inside(m, start.x, start.z) || !C.inside(m, target.x, target.z)) continue;
        if (!C.line(m, start, cross, 0.056) || !C.line(m, cross, target, 0.056)) continue;
        const ray = P.obstacle(
          g,
          start,
          { x: cross.x + i * 0.31, z: cross.z - (j * 0.31 * rise) / span },
          R.margin,
        );
        if (!ray || ray.material !== "stone" || Math.abs(ray.nz + j) > 0.01) continue;
        Object.assign(g.h, start);
        Object.assign(e, target);
        g.enemies = [e];
        g.use(0, cross);
        for (let k = 0; k < hz; k++) B.step(g, 1 / hz);
        assert.equal(hits("redirectArrow").length, 1);
        const r = hits("redirectArrow")[0];
        close(r.x, cross.x, 0.001);
        close(r.z, cross.z, 0.001);
        close(Math.abs(r.prior), j === 1 ? yaw : Math.PI - yaw);
        assert.equal(hits("bankHit").length, 1);
        return [e.hp, r.energy];
      }
  }
  assert.fail("no clear stone face");
}
test("four simulation rates agree on a glancing hit along the stone side of a generated street", () => {
  const base = stoneLane(60);
  for (const hz of [20, 39, 144]) {
    const [hp, energy] = stoneLane(hz);
    assert.equal(hp, base[0]);
    close(energy, base[1]);
  }
});
test("a second hard surface drops the same shaft and never sends a second bank into an enemy", () => {
  const { g, hits, run } = setup();
  g.practice.posts.push({ x: 2.68, z: -0.627, w: 0.61, d: 0.21, y: 1.77, material: "stone" });
  g.click(R.board);
  run();
  assert.equal(hits("redirectArrow").length, 1);
  assert.equal(hits("arrowFall").length, 1);
  assert.equal(hits("bankHit").length, 0);
  assert.equal(g.art.volley.flying.length, 0);
});
test("an aimed staff does not make a physical shaft when its bolt hits bronze", () => {
  const { g, hits, run } = setup(4, false);
  g.click(P.yard[2]);
  run();
  assert.equal(hits("redirectArrow").length, 0);
  assert.equal(hits("arrowFall").length, 0);
  assert.equal(hits("obstacle").length, 1);
});
