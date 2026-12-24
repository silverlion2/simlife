"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const A = require("../../js/frost/arsenal");
const M = require("../../js/frost/missiles");
const G = require("../../js/frost/guardface");

function field(skin = 0, edging = 0) {
  const initial = F.initial(11);
  initial.equip[9] = A.styled(initial.equip[9], skin, 1, 0);
  if (edging) initial.equip[9].imprint.edging = edging;
  const log = [];
  const g = new F.World(
    initial,
    (kind, p) => log.push({ kind, p }),
    () => 0.725,
  );
  assert(D.practice(g, 0, 2));
  const h = g.h,
    e = g.enemies[1];
  g.s.sigil = -1;
  g.intro = 0;
  Object.assign(h, { x: 0, z: 0, angle: 0, hp: 400 });
  Object.assign(e, { x: 0, z: 5.303, angle: Math.PI, kind: 1, stun: 18, cool: 18 });
  g.enemies = [e];
  assert(D.guard(g, { x: 0, z: 4 }, "keyShiftLeft"));
  for (let i = 0; i < 58; i++) g.step(1 / 120);
  assert(g.art.brace.raised);
  return { g, h, e, log };
}
function shoot(skin, x, shard = false, hz = 60) {
  const { g, h, e, log } = field(skin);
  e.x = x;
  if (shard) g.fire(e, Math.PI, 5.5);
  else {
    const wind = M.channel(g, e);
    wind.t = 0;
    M.loose(g, e, wind);
  }
  assert.equal(g.shots.length, 1);
  for (let j = 0; j < 3.9 * hz && g.shots.length; j++) g.step(1 / hz);
  const contact = log.filter((p) => p.kind === "deflect");
  assert.equal(g.shots.length, 0);
  assert.equal(contact.length, g.tally.braces);
  assert(contact.length <= 1);
  return { g, h, block: contact[0]?.p.block, cost: g.tally.taken };
}
test("a held plate catches the staff bolt on the metal and exposes the side outside its real outline", () => {
  for (const hz of [24, 60, 144]) {
    for (const i of [0, 1, 2]) {
      const hit = shoot(i, 0, false, hz);
      assert.equal(hit.cost, 4);
      assert.equal(hit.block.stop.skin, i);
      const { x, y } = hit.block.stop;
      // A low cast meets the lower face. The raised boss can stop it
      // above the bead centre, with the grip slightly to the right.
      assert(x < 0 && x > -0.12 && y < -0.085 && y > -0.31);
      assert(!hit.block.stop.rim);
      assert.equal(hit.g.tally.blocked, 1);
      const flank = shoot(i, -0.4, false, hz);
      assert.equal(flank.cost, i === 0 ? 13 : 4);
      assert.equal(flank.g.tally.braces, i === 0 ? 0 : 1);
      if (i) assert(flank.block.stop.rim && flank.block.side < -0.79 && flank.block.stop.x < -0.3);
      const wide = shoot(i, 0.65, false, hz);
      assert.equal(wide.cost, i === 1 ? 4 : 0);
      assert.equal(wide.g.tally.braces, i === 1 ? 1 : 0);
      const miss = shoot(i, -0.78, false, hz);
      assert.equal(miss.g.tally.braces, 0);
      assert.equal(miss.cost, 0);
    }
  }
});
test("low horizontal shards use their projecting tip and cannot re-block an unprotected wound", () => {
  for (const skin of [0, 1, 2]) {
    const direct = shoot(skin, 0, true);
    assert.equal(direct.cost, 4);
    assert(direct.block.stop.y < -0.2);
    const rim = shoot(skin, -0.4, true);
    assert.equal(rim.cost, skin === 1 ? 4 : 13);
    const gap = shoot(skin, 0.51, true);
    assert.equal(gap.cost, skin === 0 ? 13 : 4);
  }
});
test("a bolt behind the board, under the tip, over the crest or arriving from the rear cannot be retrieved", () => {
  for (const skin of [0, 1, 2]) {
    const { g, h } = field(skin);
    const cast = (z, vz, y) => G.flight(g, { x: 0, z, vx: 0, vz }, h, 0.7, 0.167, () => y, 0);
    assert(!cast(0.63, -5, 1.3));
    assert(!cast(2, -5, 0.36));
    assert(!cast(2, -5, 2.3));
    assert(!cast(-2, 5, 1.3));
    const hit = cast(2, -5, 1.33);
    assert(hit && hit.fraction > 0.18 && hit.fraction < 0.27);
    assert.equal(hit.stop.skin, skin);
    D.lower(g);
    assert(!cast(2, -5, 1.33));
  }
});
test("sweeps through a moving grip agree with thirty subdivisions, including grazing a raised point", () => {
  const { g, h } = field();
  const q = { start: { y: 1.844 } };
  function launch(steps, start, stop, x, z, vx, vz, span, radius, lateral, back, age = 0) {
    const ts = span / steps;
    for (let j = 0; j < steps; j++) {
      const t = j * ts;
      const prev = {
        x: (lateral * j) / steps,
        z: (back * j) / steps,
        angle: start + ((stop - start) * j) / steps,
      };
      Object.assign(h, {
        x: (lateral * (j + 1)) / steps,
        z: (back * (j + 1)) / steps,
        angle: start + ((stop - start) * (j + 1)) / steps,
      });
      const ray = { x: x + vx * t, z: z + vz * t, vx, vz };
      const hit = G.flight(
        g,
        ray,
        prev,
        ts,
        radius,
        (u) => M.height(q, age + t + u),
        (2 * (q.start.y - 1.095) * Math.max(0, 1 - (age + t) / 0.39)) / 0.39,
        1,
        (2 * (q.start.y - 1.095)) / 0.39 ** 2,
      );
      if (hit) return { t: t + ts * hit.fraction, stop: hit.stop };
    }
    return null;
  }

  let seed = 5632,
    hits = 0,
    misses = 0;
  const roll = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) + 0.5) / 4294967296;
  for (let skin = 0; skin < 3; skin++) {
    g.s.equip[9] = A.styled(g.s.equip[9], skin, 1, 0);
    const cases = [
      [
        0.432714, 0.089215, -0.653443, 1.40275, 0.38636, -5.5, 0.151678, 0.167, -0.368196, -0.14768,
        0.0376118,
      ],
      [
        -0.476353, -0.503293, -0.453309, 1.308196, -0.85875, -5.5, 0.140733, 0.167, 0.122253, -0.213229,
        0.197745,
      ],
      [
        0.313188, -0.038492, 0.074503, 1.55859, 2.214137, -5.5, 0.241134, 0.167, 0.032522, -0.505987,
        0.155215,
      ],
    ];
    for (let j = 0; j < 235; j++) {
      const span = 0.05 + roll() * 0.29,
        d = 1.147 * (roll() - 0.5);
      const stop = d + (roll() - 0.5) * span * 6.5;
      const lane = roll() - 0.5;
      cases.push([
        d,
        stop,
        (roll() - 0.5) * 1.74,
        1.22 + roll() * 0.92,
        4.5 * lane,
        -5.5,
        span,
        0.167,
        span * (roll() - 0.5) * 5,
        span * (roll() - 0.5) * 5,
        roll() * 0.26,
      ]);
    }
    for (const args of cases) {
      const first = launch(1, ...args),
        last = launch(30, ...args);
      assert.equal(!!first, !!last, "tunnelling " + [skin, ...args]);
      if (!first) {
        misses++;
        continue;
      }
      assert(Math.abs(first.t - last.t) < 0.00002);
      assert(
        Math.hypot(first.stop.x - last.stop.x, first.stop.y - last.stop.y, first.stop.z - last.stop.z) <
          0.00025,
      );
      hits++;
    }
  }
  assert(hits > 195 && misses > 265);
});

const B = require("../../js/frost/brace"),
  Threat = require("../../js/frost/threat");

function swordField(zone, skin = 0, high = false, lord = false, edging = 0) {
  const { g, e, h, log } = field(skin, edging);
  g.zone = zone;
  Object.assign(e, { x: 0, z: lord ? 2.6 : 1.371, kind: lord ? 2 : 0, angle: Math.PI, elite: 0, stun: 0 });
  if (high) {
    assert(B.adjust(g, true));
    // Hold off any unrelated casts during the lift.
    e.stun = 3;
    for (let j = 0; j < 25; j++) g.step(1 / 120);
    e.stun = 0;
    assert.equal(g.art.brace.level, 1);
  }
  const w = (e.wind = lord ? Threat.challenge(g, e, false) : Threat.start(g, e));
  w.t = w.span;
  return { g, e, h, w, log };
}

test("a steel brow stops a falling maul, a hanging skirt reaches below a lifted grip and a leather edge yields", () => {
  for (const hz of [15, 30, 60, 144]) {
    const receive = (zone, id) => {
      const { g, h, e, w } = swordField(zone, 0, zone === 2, false, id);
      const forecast = Threat.forecast(g, e, w);
      const t = Threat.trace(g, e, w, w.span);
      assert.equal(g.tally.rimHits, 0);
      assert.equal(forecast?.board?.edging, t?.board?.edging);
      for (let i = 0; i < hz && e.wind; i++) g.step(1 / hz);
      const b = g.art.block;
      assert.equal(g.tally.rimHits, +!!b?.stop?.edging);
      assert.equal(b?.stop?.edging, forecast?.board?.edging);
      return { loss: g.tally.taken, b };
    };
    const sweep = receive(0, 0),
      wings = receive(0, 3),
      hide = receive(0, 4);
    assert.equal(wings.b.stop.edging, 3);
    assert.equal(hide.b.stop.edging, 4);
    assert(hide.b.paid < sweep.b.paid && sweep.b.paid < wings.b.paid);
    assert(hide.b.speed < sweep.b.speed && sweep.b.speed < wings.b.speed);
    for (let i = 0; i < 5; i++) {
      const hammer = receive(1, i),
        spear = receive(2, i);
      assert.equal(hammer.loss, i === 1 ? 4 : 13);
      assert.equal(spear.loss, i === 2 ? 5 : 16);
      if (i === 1) assert(hammer.b.stop.y > 0.612);
      if (i === 2) assert(spear.b.stop.y < -0.66);
    }
  }
});

test("a planted kite can take an axe on its edge, lift over the visor or leave the belly uncovered", () => {
  for (const zone of [0, 1, 2])
    for (const high of [true, false])
      for (const hz of [24, 60, 144]) {
        const { g, e, h, w, log } = swordField(zone, 0, high);
        const defend = (zone === 1) === high;
        const forecast = Threat.forecast(g, e, w);
        assert.equal(!!forecast?.board, defend);
        const spent = g.art.brace.spent;
        const previous = { ...w };
        const impact = Threat.trace(g, e, w, w.span);
        assert.deepEqual(w, previous);
        assert.equal(g.art.brace.spent, spent);
        assert.equal(g.tally.braces, 0);
        assert(Math.abs(forecast.eta - impact.time) < 1e-6);
        for (let i = 0; i < hz && e.wind; i++) g.step(1 / hz);
        assert(!e.wind);
        assert.equal(g.tally.taken, (defend ? [3, 4, 5] : [10, 13, 16])[zone]);
        assert.equal(g.tally.braces, +defend);
        assert.equal(log.filter((p) => p.kind === "counter").length, 1);
        assert.equal(g.art.parried, 0);
        assert(!e.striking);
        if (defend) {
          const stop = g.art.block.stop;
          assert.equal(stop.stroke, zone);
          assert.equal(stop.high, high);
          assert.equal(stop.rim, zone !== 2);
          assert(Math.abs(impact.board.reach - stop.reach) < 0.002);
          assert(h.knockZ < -1.96);
          if (zone === 0) assert(h.knockX < -0.66);
          if (zone === 1) assert(h.flex.vy < -1.85);
          if (zone === 2) assert(Math.abs(h.knockX) < 0.03);
        } else {
          assert.equal(g.art.block, null);
          const hit = log.find((p) => p.kind === "contact" && p.p.defender);
          assert(hit?.p.throughGuard);
          assert(Math.hypot(h.knockX, h.knockZ) > 1, "a bypass is not softened as a manual block");
        }
      }
});

test("the long tower extends over the helmet while a shorter guard needs to lift", () => {
  for (const skin of [0, 1, 2]) {
    const { g, e, w } = swordField(1, skin);
    const hit = Threat.trace(g, e, w, w.span);
    assert.equal(!!hit?.board, skin === 2);
    Threat.advance(g, e, w, w.span);
    assert.equal(g.tally.braces, skin === 2 ? 1 : 0);
    if (skin === 2) assert(g.art.block.stop.y > 0.59 && g.art.block.stop.rim);
    const lifted = swordField(1, skin, true, true);
    const boss = Threat.trace(lifted.g, lifted.e, lifted.w, lifted.w.span);
    assert(boss?.board?.high && boss.board.rim);
    Threat.advance(lifted.g, lifted.e, lifted.w, lifted.w.span);
    assert.equal(lifted.g.tally.braces, 1);
    assert(lifted.g.art.block.boss);
    assert(lifted.h.flex.vy < -2.5 && lifted.h.knockZ < -2.5);
  }
});

test("raising takes finite time, costs arm strength and cannot restart the perfect counter", () => {
  for (const hz of [24, 60, 144]) {
    const { g, h } = field();
    const step = (t) => {
      for (let j = 0; j < Math.ceil(t * hz); j++) g.step(Math.min(1 / hz, t - j / hz));
    };
    const before = G.frame(g),
      s = g.art.brace,
      start = s.spent;
    assert(B.adjust(g, true));
    step(B.lifting / 2);
    const middle = G.frame(g);
    assert(Math.abs(middle.y - before.y - B.high.y / 2) < 1e-6);
    for (let j = 0; j < 8; j++) assert(B.adjust(g, true));
    step(B.lifting / 2 + 0.3);
    const held = G.frame(g);
    assert(held.y > 1.75 && held.pitch < -0.59);
    assert(
      Math.abs(s.spent - start - 2.5 - B.overhead * (B.lifting / 2 + 0.3) - B.drain * (B.lifting + 0.3)) <
        1e-5,
    );
    assert(g.art.guard === B.steady && s.raised);
    const ray = { x: 0, z: 2, vx: 0, vz: -8 };
    assert(!G.flight(g, ray, h, 0.23, 0.093, () => 1.09, 0));
    assert(G.flight(g, ray, h, 0.23, 0.093, () => 2.125, 0));
    assert(B.adjust(g, false));
    step(B.settling + 0.001);
    assert.deepEqual(G.frame(g), before);
    assert(G.flight(g, ray, h, 0.23, 0.093, () => 1.09, 0));
    assert(!G.flight(g, ray, h, 0.23, 0.093, () => 2.125, 0));
    D.lower(g);
    assert(!B.adjust(g, true));
    assert(!G.frame(g));
    assert(!s.high);
  }
});

test("rotating boards resolve the same stroke over one interval or twenty-six steps", () => {
  const counts = [0, 0, 0, 0];
  for (const zone of [0, 1, 2])
    for (const skin of [0, 1, 2])
      for (const high of [false, true])
        for (const lord of [false, true]) {
          const { g, e, h, w } = swordField(zone, skin, high, lord);
          const pose = Threat.priorPose(g);
          function run(n, steps) {
            // Include the tangent of the sun point (161) and the hammer that
            // reaches the kite and helm only a few microseconds apart (1444).
            e.z = (lord ? 1.87 : 1.14) + (((n * 17) % 101) / 100) * (lord ? 2.64 : 1.42);
            e.x = (((n * 29) % 97) / 96 - 0.5) * 2.46;
            const angle = (((n * 3) % 91) / 90 - 0.5) * 2.45;
            const time = w.span / steps;
            const place = (t) => {
              h.x = 0.271 * Math.sin(2 * n) * (1 - t);
              h.z = 0.138 * Math.cos(1.65 * n) * (1 - t);
              h.angle = angle + 0.367 * Math.sin(n) * (1 - t);
            };
            place(0);
            for (let j = 0; j < steps; j++) {
              w.x = h.x - e.x;
              w.z = h.z - e.z;
              w.t = w.span - time * j;
              const old = { angle: h.angle, board: pose.board };
              place((j + 1) / steps);
              const hit = Threat.trace(g, e, w, time, old);
              if (hit) return { kind: hit.board ? (hit.board.rim ? 3 : 2) : 1, time: hit.time + j * time };
            }
            return { kind: 0, time: 0 };
          }
          for (const n of [
            ...Array(29).keys(),
            48,
            101,
            129,
            136,
            158,
            161,
            176,
            189,
            200,
            233,
            597,
            1444,
            1476,
            2485,
          ]) {
            const once = run(n, 1),
              fine = run(n, 26);
            const label = [zone, skin, high, lord, n].join("/");
            assert.equal(once.kind, fine.kind, label);
            assert(Math.abs(once.time - fine.time) < 0.00002, label);
            counts[once.kind]++;
          }
        }
  assert(
    counts.every((n) => n > 70),
    counts.join("/"),
  );
});

test("guard height is local to one hold, and an opposed board stays on its original grip", () => {
  const { g } = field();
  B.adjust(g, true);
  for (let i = 0; i < 14; i++) g.step(1 / 120);
  const saved = G.frame(g);
  assert(saved.y > 1.45);
  const before = g.art.brace.level;
  D.lower(g);
  assert(!G.frame(g));
  assert.equal(g.art.brace.level, before);
  for (let i = 0; i < 300; i++) g.step(1 / 120);
  assert.equal(g.art.brace.level, 0);
  assert(D.guard(g, { x: 0, z: 5 }, "bar"));
  for (let i = 0; i < 50; i++) g.step(1 / 120);
  assert(G.frame(g).y < 1.4 && !g.art.brace.high);
  assert(D.practice(g, 0, 7, true));
  const foe = g.enemies[0];
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  Object.assign(foe, { x: 0, z: 1.756, angle: Math.PI });
  g.intro = 0;
  assert(D.guard(g, foe, "bar"));
  assert(g.art.press);
  assert(!B.adjust(g, true));
  assert(!g.art.brace.high);
});
