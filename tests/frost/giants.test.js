"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const T = require("../../js/frost/threat");
const A = require("../../js/frost/arsenal");
const P = require("../../js/frost/physics");
function arena(zone = 0, id = 0, d = 2.293, turn = 0, rage = false, ready = true) {
  const s = F.initial(11);
  s.wins = [1, 1, 1];
  s.sigil = -1;
  s.equip[0] = A.styled(s.equip[0], id, 1, 4);
  const events = [];
  const g = new F.World(
    s,
    (type, p) => events.push({ type, p }),
    () => 0.506,
  );
  D.practice(g, zone, 3);
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  Object.assign(e, { x: 0, z: 0, angle: turn, hp: (rage ? 0.4 : 0.975) * e.max, cool: 0 });
  Object.assign(h, { x: Math.sin(turn) * d, z: Math.cos(turn) * d, angle: turn + Math.PI });
  if (ready) g.ai(e, 0.001);
  const w = e.wind;
  const get = (type) => events.filter((item) => item.type === type).map((item) => item.p);
  return { g, h, e, w, get, events };
}

const zones = [0, 1, 2];
const melee = [0, 1, 2, 5, 6];
function step(g, seconds, hz = 90) {
  while (seconds > 1e-9) {
    const d = Math.min(1 / hz, seconds);
    g.step(d);
    seconds -= d;
  }
}
test("three giant weapons have bounded lanes, complete tells and different active intervals", () => {
  for (const zone of zones) {
    const { g, h, w, e, get } = arena(zone);
    assert(w.lord && w.move === T.lords[zone] && w.id === zone);
    assert.equal(w.max, w.move.duration);
    assert.equal(get("readyStrike").length, 1);
    assert.equal(e.turn, 0);
    assert.equal(g.shots.length + g.danger.length, 0);
    assert.equal(w.length + w.radius, w.range);
    assert.equal(T.reach(w, Math.PI), 0);
    assert.equal(T.reach(w, 0), w.range);
    assert(w.radius - P.profile(g, h)[0] > 0.09);
    const start = T.blade(w, 0),
      end = T.blade(w, 1);
    if (!zone) assert(start.x < -0.8 && end.x > 0.8 && start.l === end.l);
    if (zone === 1) assert(start.y > 3.5 && end.y < 0.6 && end.l > start.l);
    if (zone === 2) assert(end.l > start.l * 5 && end.y > 1 && start.y < 1.53);
    for (const d of [1.339, 2.14, w.range - 0.01, w.range + 0.01]) {
      h.z = d;
      w.z = d;
      const snap = JSON.stringify(w);
      const f = T.forecast(g, e, w);
      const hit = T.trace(g, e, w, w.max);
      assert.equal(JSON.stringify(w), snap);
      assert.equal(!!hit, d < w.range, "reach " + [zone, d]);
      assert.equal(!!hit, !!f);
      if (hit) assert(Math.abs(hit.time - f.eta) < 0.00036);
    }
    const exposed = arena(zone, 0, 2.31, 0.7, true);
    assert(exposed.w.max < w.max && exposed.w.span < w.span && exposed.w.recovery < w.recovery);
  }
});
test("close contact plants the feet, takes one wound and passes the correct impulse through armour", () => {
  for (const zone of zones) {
    let raw = 0;
    for (const hz of [20, 37, 60, 180]) {
      const { g, h, e, w, get } = arena(zone, 0, 2.291, -0.82);
      const origin = [e.x, e.z, e.angle],
        hp = h.hp;
      const eta = T.forecast(g, e, w).eta;
      step(g, eta - 0.003, hz);
      assert.equal(h.hp, hp);
      step(g, 0.004, hz);
      assert.equal(e.wind, null);
      assert.deepEqual([e.x, e.z, e.angle], origin);
      const hit = get("contact").find((v) => v.defender);
      assert(hit && hit.incoming.load === w.move.load && hit.heavy);
      assert.equal(hit.point.across, zone === 0);
      assert.equal(hit.point.drop, zone === 1);
      assert.equal(hit.point.thrust, zone === 2);
      assert(Math.hypot(h.knockX, h.knockZ) > 2.51);
      assert(!("striking" in e));
      step(g, 0.341, hz);
      assert.equal(get("hurt").length, 1);
      assert.equal(get("counter").length, 1);
      assert.equal(get("cutAir").length, 1);
      assert.equal(g.tally.openings, 0);
      if (raw) assert.equal(raw, hp - h.hp);
      raw = hp - h.hp;
    }
  }
});
test("a sidestep or a flank avoids the iron and spends its opening once, even on a heavy landing", () => {
  for (const zone of zones) {
    const { g, h, e, w, get } = arena(zone, 0, 2.31);
    const hp = h.hp;
    if (zone === 0) {
      h.z = -2.31;
      h.angle = 0;
    } else h.x = 1.296;
    step(g, w.max + 0.03);
    assert.equal(e.angle, w.angle);
    assert(e.opening > 0);
    assert.equal(h.hp, hp);
    assert.equal(get("obstacle").length, Number(zone === 1));
    if (zone === 1) {
      assert.equal(get("obstacle")[0].material, "stone");
      assert(get("obstacle")[0].point.y < 0.1);
    }
    assert.equal(g.tally.openings, 1);
    g.hit(e, 31, "blade");
    g.hit(e, 31, "blade");
    assert.equal(g.tally.counters, 1);
    assert.equal(g.tally.returns, 0);
    assert.equal(e.opening, 0);
    assert.equal(get("punish").length, 1);
    assert.equal(g.danger.length, 0);
    const far = arena(zone);
    far.h.z = 7;
    step(far.g, far.w.max + 0.003);
    assert(!far.e.opening && !far.get("hurt").length);
  }
});
test("a giant's finite attack accepts seven bracing styles, a late roll and early chip damage", () => {
  for (const zone of zones)
    for (let id = 0; id < 7; id++) {
      for (const mode of ["perfect", "early", "roll"]) {
        const { g, h, e, w, get } = arena(zone, id, 2.29, 0.3);
        const hp = h.hp,
          eta = T.forecast(g, e, w).eta;
        const lead = mode === "early" ? 0.259 : mode === "roll" ? 0.003 : 0.088;
        step(g, eta - lead);
        if (mode === "roll") g.use(4);
        else assert(D.guard(g, e));
        step(g, lead + 0.012);
        assert.equal(get("counter").length, 1, [zone, id, mode]);
        assert.equal(get("deflect").length, mode === "roll" ? 0 : 1);
        assert.equal(hp === h.hp, mode !== "early");
        assert.equal(g.art.parried, Number(mode === "perfect"));
        if (mode === "roll") assert.equal(g.parries, 1);
        else assert(g.art.block.boss);
        if (mode === "early") assert(Math.hypot(h.knockX, h.knockZ) < 1.7);
        if (mode === "perfect") assert(e.hp < 0.975 * e.max);
      }
    }
});

test("moving inside the arc after it went past does not rewind it into a parry", () => {
  for (const id of [5, 6]) {
    const { g, e, w } = arena(0, id, 1.372, 0);
    const stop = T.forecast(g, e, w).eta;
    while (e.wind && w.max - w.t < stop - 1e-6) {
      assert(!D.intercept(g));
      g.step(1 / 144);
    }
    assert(!e.wind);
    assert.equal(g.tally.binds, 0);
    assert(g.tally.taken > 0);
  }
  const far = arena(1, 6, 2.581);
  while (far.e.wind) {
    assert(!D.intercept(far.g));
    far.g.step(1 / 90);
  }
});
test("the five live melee families can catch all three bosses at real time or in a furious drill", () => {
  // Stop the clock only at actual button presses. Never jump past the
  // opposing edge and test a slice that could not occur in combat.
  const marks = [
    [
      [302, 322, 346, 326, 290],
      [262, 282, 306, 310, 262],
      [221, 241, 265, 273, 225],
    ],
    [
      [268, 284, 312, 296, 260],
      [232, 252, 276, 280, 236],
      [198, 218, 246, 250, 202],
    ],
  ];
  for (const zone of zones)
    for (const enraged of [false, true])
      for (const [i, id] of melee.entries())
        for (const hz of [24, 60, 180]) {
          const { g, h, e, w, get } = arena(zone, id, 2.293, 0.361, enraged);
          const key = [zone, enraged, id, hz].join(":");
          const hp = h.hp;
          step(g, w.max - marks[+enraged][zone][i] / 1e3, hz);
          assert.equal(D.intercept(g), e, key);
          assert.equal(D.tempo(g), 1);
          g.practice.slow = true;
          assert(D.tempo(g) < 0.11);
          g.use(0);
          assert(g.art.cut.crossing, key);
          step(g, w.t + 0.016, hz);
          assert.equal(get("bind").length, 1, key);
          assert.equal(get("counter").length, 0, key);
          assert.equal(g.tally.binds, 1);
          assert.equal(h.hp, hp);
          assert.equal(e.turn, 0);
          assert.equal(e.knockX || 0, 0);
          assert.equal(e.knockZ || 0, 0);
          assert(e.turned && e.opening > 0);
          g.hit(e, 10, "blade");
          g.hit(e, 10, "blade");
          assert.equal(g.tally.returns, 1);
          assert.equal(g.tally.counters, 1);
          assert(!e.turned && !e.opening);
          g.home();
          assert.equal(D.tempo(g), 1);
        }
});
test("turn rate, spell sequence and planted recovery remain separate from the new edge", () => {
  for (const zone of zones) {
    const { g, e, h, get } = arena(zone, 0, 2.29, 0, true, false);
    e.angle = Math.PI;
    g.ai(e, 0.016);
    assert(Math.abs(e.angle - Math.PI) < 0.078);
    assert(!e.wind && !e.turn);
    assert.equal(e.walk > 0, true);
    assert.equal(g.danger.length, 0);
    for (let n = 0; n < 130 && !e.wind; n++) g.ai(e, 0.016);
    assert(e.wind && e.spellDue && e.turn === 0);
    h.z = -h.z;
    const angle = e.angle;
    g.ai(e, e.wind.t);
    assert.equal(e.angle, angle);
    assert(e.opening > 0);
    for (let n = 0; n < 17; n++) g.ai(e, 0.016);
    assert.equal(e.angle, angle);
    h.z = 2.293;
    for (let n = 0; n < 160 && !e.turn; n++) g.ai(e, 0.015);
    assert.equal(e.turn, 1);
    assert(!e.wind && !e.spellDue);
    assert(g.shots.length >= 10);
    assert(g.danger.some((p) => Math.abs(p.x - h.x) < 1e-6 && Math.abs(p.z - h.z) < 1e-6));
    for (let n = 0; n < 160 && !e.wind; n++) g.ai(e, 0.015);
    assert(e.wind?.lord && e.turn === 1);
    assert.equal(get("readyStrike").length, 2);
    e.stun = 0.38;
    g.ai(e, 0.01);
    assert(!e.wind && e.spellDue);
    assert.equal(get("counter").length, 1);
    const far = arena(zone, 0, 7.15, 0, false);
    assert(!far.e.wind && far.e.turn === 1 && far.g.danger.length);
  }
});
test("a route still opens with its stolen instrument and alternates the numbered spells", () => {
  for (const zone of zones) {
    const { g, e, h, get } = arena(zone, 0, 2.293, 0, true, false);
    g.practice = null;
    g.trail = { active: 0, rooms: [{ x: 0, z: 0 }], lamps: 0 };
    g.ai(e, 0.02);
    assert.equal(get("instrument").length, 1);
    assert(e.castTime > 0 && e.turn === 1 && !e.wind);
    e.breach = 1.66;
    g.ai(e, 0.02);
    assert.equal(get("silenced").length, 1);
    for (let i = 0; i < 160 && !e.wind; i++) g.ai(e, 0.02);
    assert(e.wind?.lord && e.turn === 1);
    h.z = -2.293;
    g.ai(e, e.wind.t + 0.01);
    h.z = 2.293;
    for (let i = 0; i < 160 && e.turn === 1; i++) g.ai(e, 0.02);
    assert.equal(e.turn, 2);
    assert.equal(get("instrument").length, 1);
  }
});

test("outrunning a turn cannot pin the boss in place or cause a backwards swing", () => {
  for (const zone of zones) {
    const { g, h, e, get } = arena(zone, 0, 1.47, 0, false, false);
    for (let n = 0; n < 110 && !e.turn; n++) {
      const theta = e.angle + Math.PI;
      h.x = e.x + 1.47 * Math.sin(theta);
      h.z = e.z + 1.47 * Math.cos(theta);
      g.ai(e, 0.016);
      assert(!e.wind);
    }
    assert.equal(e.turn, 1);
    assert.equal(get("readyStrike").length, 0);
    assert(g.danger.length > 0);
  }
});
test("an unfinished hand change is never offered as a parry by the tutorial", () => {
  const { g, e, w } = arena(0);
  step(g, w.max - 0.311);
  assert.equal(D.intercept(g), e);
  g.art.change = { ready: true };
  assert.equal(D.intercept(g), null);
  assert(D.guard(g, e));
  assert.equal(g.art.change, null);
  g.practice.slow = true;
  assert(D.practice(g, 1, 3, true));
  assert(g.practice.slow);
  g.home();
  assert(D.practice(g, 1, 3));
  assert(!g.practice.slow);
});
