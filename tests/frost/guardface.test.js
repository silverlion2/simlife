"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const F = require("../../js/frost/model");
const D = require("../../js/frost/fencing");
const A = require("../../js/frost/arsenal");
const M = require("../../js/frost/missiles");
const G = require("../../js/frost/guardface");

function field(skin = 0) {
  const initial = F.initial(11);
  initial.equip[9] = A.styled(initial.equip[9], skin, 1, 0);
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
