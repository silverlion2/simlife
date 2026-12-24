"use strict";
// Use real World.step and authored detents. A deterministic patrol replaces
// only enemy steering so the same trajectory can be tried at different rates.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const M = require("../../js/frost/melee");
const D = require("../../js/frost/fencing");
const S = require("../../js/frost/sweep");
function trial(id, combo, dt, x, z, vx, vz, angle = 0, tuning = undefined, wide = false) {
  const s = F.initial(12);
  s.sigil = -1;
  s.equip[0] = A.styled(s.equip[0], id, 1);
  if (tuning !== undefined) s.equip[0].imprint.weight = tuning;
  s.wins.fill(1);
  s.discipline.path[0] = wide ? 2 : 0;
  const events = [];
  const g = new F.World(
    s,
    (type, p) => events.push({ type, p }),
    () => 0.5,
  );
  D.practice(g, 0, 0);
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  Object.assign(h, { x: 0, z: 0, angle, combo });
  h.cd[0] = g.cooldown(0);
  const c = M.start(g, id, 1);
  const sn = Math.sin(angle),
    cs = Math.cos(angle);
  const pose = (t) => {
    const side = x + (t - c.wind) * vx,
      depth = z + (t - c.wind) * vz;
    e.x = side * cs + depth * sn;
    e.z = depth * cs - side * sn;
    e.angle = angle + Math.PI;
  };
  pose(0);
  g.ai = () => pose(g.time);
  for (let t = 0; t < c.life + 0.012; t += dt) g.step(dt);
  const get = (key) => events.filter(({ type }) => type === key).map(({ p }) => p);
  return { g, e, h, c, get, hits: get("hit") };
}
test("moving targets crossing an edge at 5.7 m/s take one hit across different step sizes", () => {
  for (const [id, combo] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
    [5, 1],
    [6, 0],
  ]) {
    const v = combo === 1 && id !== 5 ? 5.7 : -5.7;
    for (const dt of [1 / 24, 0.025, 1 / 60, 1 / 90, 1 / 180]) {
      for (let i = -20; i <= 20; i += 4) {
        const x = i * 0.031;
        const q = trial(id, combo, dt, x, 2, v, 0);
        assert.equal(q.hits.length, 1, [id, combo, dt, i].join("/"));
        assert.equal(q.g.tally.hits, 1);
        assert.equal(q.c.taken.size, 1);
        const angle = q.hits[0].contact.angle;
        const p = q.c.parts?.[0],
          sign = p ? -p.hand : q.c.sign;
        const t = (q.c.half * angle * sign) / (p?.span ?? Math.acos(-0.18));
        assert(
          Math.abs(Math.tan(angle) * 2 - (x + v * t)) < 1e-7,
          "reaction should follow the actual crossing",
        );
      }
    }
  }
});
test("a rotating attack frame, late range entry and an exit at contact respect the same reach", () => {
  for (const dt of [1 / 24, 0.025, 1 / 90, 1 / 180])
    for (const id of [0, 1, 2, 6])
      for (const tuning of [0, 4]) {
        const reach = id === 6 ? 2.58 : 3.15;
        for (const dz of [-5.7, 5.7]) {
          const hit = trial(id, 0, dt, 0, reach - 0.002, 0, dz, 2.614, tuning);
          const miss = trial(id, 0, dt, 0, reach + 0.002, 0, dz, 2.614, tuning);
          assert.equal(hit.hits.length, 1, [id, dt, tuning, dz].join("/"));
          assert.equal(miss.hits.length, 0);
          assert.equal(miss.e.hp, miss.e.max);
          assert.equal(miss.c.taken.size, 0);
        }
      }
});
test("sweeping across the back seam cannot create a free hit, and an overhead checks both halves", () => {
  for (const dt of [1 / 24, 0.017, 0.003]) {
    for (const wide of [true, false]) {
      // Behind the back, the moving bearing flips at the centre of the
      // stroke. Both outer edges have already passed or are yet to arrive.
      const q = trial(0, 0, dt, 0, -2, -5, 0, 0, 4, wide);
      assert.equal(q.hits.length, 0);
    }
    for (const dir of [1, -1]) {
      const hit = trial(2, 2, dt, 0.76 * dir, 1.74, -5.3 * dir, 0, -1.886, 4);
      assert.equal(hit.hits.length, 1);
      assert.equal(hit.get("groundStrike").length, 0);
      const miss = trial(2, 2, dt, 3.44 * dir, 1, 0, 0);
      assert.equal(miss.hits.length, 0);
      assert.equal(miss.get("groundStrike").length, 1);
    }
  }
});
test("long point and paired finishers resolve their own times and the number of actual blade passes", () => {
  for (const dt of [1 / 24, 0.025, 1 / 60, 1 / 180])
    for (const n of [0, 4]) {
      const jab = trial(5, 0, dt, 0, 2.8, 0, 3.64, 0, n);
      assert.equal(jab.get("halberdTip").length, 1);
      const reverse = trial(5, 0, dt, 0, 2.832, 0, -4, 0, n);
      assert.equal(reverse.get("halberdTip").length, 0);
      assert.equal(reverse.hits.length, 1);
      const outside = trial(5, 0, dt, 1.87, 2.9, 0, 0, 0, n);
      assert.equal(outside.hits.length, 0);
      const paired = trial(6, 2, dt, 0, 1.62, 1.83, 0, 0, n);
      assert.deepEqual(
        paired.hits.map((v) => v.contact.source),
        ["blade", "cross"],
      );
      const escaped = trial(6, 2, dt, 0, 2.4, 0, 4.2, 0, n);
      assert.equal(escaped.hits.length, 1);
    }
});
test("contact checks line of sight at the actual crossing even if both endpoints were clear", () => {
  const h = { x: 1, z: 0 },
    e = { x: 1, z: 2 };
  const g = { h, trail: {}, zone: 0, combatFloor: (x, z) => !(Math.abs(x) < 0.19 && z > 0.74 && z < 1.26) };
  const p = { mode: "sweep", wind: 0.1, half: 0.05, hand: -1, span: 1.6, reach: 3.15 };
  const c = { age: 0.15, angle: 0 },
    previous = new Map([
      [h, { x: -1, z: 0 }],
      [e, { x: -1, z: 2 }],
    ]);
  assert.equal(S.trace(g, c, p, 0.05, e, previous), null);
  g.combatFloor = (x, z) => !(Math.abs(x) > 0.7 && z > 0.74 && z < 1.26);
  const q = S.trace(g, c, p, 0.05, e, previous);
  assert(q && q.at === p.wind && q.edge === 2);
  assert.deepEqual(q.origin, h);
  assert.deepEqual(e, { x: 1, z: 2 });
  assert.deepEqual(previous.get(e), { x: -1, z: 2 });
});
test("the same moving line and 67 subsegments agree on the earliest valid contact", () => {
  let seed = 0x801889;
  const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let met = 0;
  for (let i = 0; i < 650; i++) {
    const x = (r() - 0.5) * 10,
      z = (r() - 0.5) * 10,
      vx = (r() - 0.5) * 10 - x,
      vz = (r() - 0.5) * 10 - z;
    const angle = (r() - 0.5) * Math.PI * 2;
    const mode = ["sweep", "jab", "cleave", "drop"][Math.floor(i / 2) % 4];
    const p = {
      mode,
      wind: 0.14,
      half: 0.076,
      span: r() < 0.5 ? Math.PI : 1.75,
      reach: mode === "jab" || mode === "cleave" ? 4.41 : 3.15,
      hand: i % 2 ? -1 : 1,
    };
    const g = { h: { x: 0, z: 0 }, zone: r() < 0.35 ? 3 : 0 },
      e = { kind: 2 };
    const solve = (n) => {
      const old = new Map();
      for (let j = 0; j < n; j++) {
        old.set(e, { x: x + (vx * j) / n, z: z + (vz * j) / n });
        e.x = x + (vx * (j + 1)) / n;
        e.z = z + (vz * (j + 1)) / n;
        const q = S.trace(g, { angle, age: (0.25 * (j + 1)) / n }, p, (0.25 * j) / n, e, old);
        if (q) return q.at;
      }
      return 0;
    };
    const a = solve(1),
      b = solve(67);
    assert(Math.abs(a - b) < 1e-7, [i, mode, a, b].join("/"));
    if (a) met++;
  }
  assert(met > 150 && met < 500);
});
const B = require("../../js/frost/ballistics");
const Shield = require("../../js/frost/bulwark");
function arrow(zone = 0, shield = false) {
  const s = F.initial(12);
  s.sigil = -1;
  s.equip[0] = A.styled(s.equip[0], 3, 1);
  s.wins.fill(1);
  const events = [];
  const g = new F.World(
    s,
    (type, p) => events.push({ type, p }),
    () => 0.5,
  );
  D.practice(g, zone, shield ? 7 : 0);
  g.intro = 0;
  const e = g.enemies[0],
    h = g.h;
  h.x = h.z = h.angle = 0;
  Object.assign(e, { z: 6, x: 0, elite: 0, angle: Math.PI });
  const get = (key) => events.filter((q) => q.type === key).map((q) => q.p);
  return { g, h, e, get };
}
test("a lateral dodge sees one moving capsule in world time, including the partial release frame", () => {
  // Cover both the old patrol and one timed for the projecting
  // arrowhead. In each case the expected miss distance is analytic.
  for (const offset of [0, A.fletching.lead])
    for (const hz of [12, 24, 40, 60, 90, 180, 240]) {
      for (const x of [
        -0.9, -0.71, -0.67, -0.66, -0.645, -0.54, -0.1, 0.14, 0.51, 0.64, 0.65, 0.66, 0.67, 0.75, 0.9,
      ]) {
        const { g, e } = arrow();
        g.use(0, { x: 0, z: 9 });
        const t = g.art.volley.draw.span + (e.z - offset) / 27.4;
        const pose = () => {
          e.x = x + (g.time - t) * 7.09;
        };
        pose();
        g.ai = pose;
        for (let k = 0; k < 0.51; k += 1 / hz) g.step(1 / hz);
        // Perpendicular separation between the projectile and world-line
        // of the moving chest. For this shot the closest point is interior.
        const crossing = x + ((offset - A.fletching.lead) * 7.09) / 27.4;
        const separation = (Math.abs(crossing) * 27.4) / Math.hypot(27.4, 7.09);
        assert.equal(g.tally.hits, Number(separation <= 0.501 + 0.143), [hz, x, separation].join("/"));
      }
    }
});
test("a moving release starts at the interpolated wrist and never travels for the whole draw interval", () => {
  const { g, h } = arrow();
  g.use(0, { x: 0, z: 9 });
  const old = new Map([[h, { x: 0, z: 0 }]]);
  const duration = g.art.volley.draw.span;
  h.x = 0.6;
  B.step(g, 0.114, old);
  const [shot] = g.art.volley.flying;
  assert(Math.abs(shot.ox - (0.6 * duration) / 0.114) < 1e-7);
  assert.equal(shot.oz, 0);
  const fromWrist = 1.46 - 0.088;
  assert(Math.abs(shot.z - fromWrist - (0.114 - duration) * shot.speed) < 1e-7);
  assert(Math.abs(shot.left + shot.z - 13.21) < 1e-7);
});
test("moving shields keep the same local pin during lateral motion and a turn across pi", () => {
  for (const zone of [0, 1, 2]) {
    const marks = [];
    for (const hz of [12, 24, 40, 60, 120, 180]) {
      const { g, e, get } = arrow(zone, true);
      const place = () => {
        const t = g.time - 0.28;
        e.x = t * 3.719 - 0.082;
        e.z = 6 - t * 0.932;
        e.angle = Math.atan2(Math.sin(Math.PI + t * 0.715), Math.cos(Math.PI + t * 0.715));
      };
      place();
      g.ai = place;
      g.use(0, { x: 0, z: 9 });
      const hp = e.hp;
      for (let i = 0; i < hz / 2 && !get("shieldHit").length; i++) g.step(1 / hz);
      const hits = get("shieldHit");
      assert.equal(hits.length, 1, [zone, hz].join("/"));
      assert.equal(e.hp, hp);
      assert.equal(g.tally.hits, 0);
      const { x, y, z } = hits[0].point;
      const side = (x - e.x) * Math.cos(e.angle) - (z - e.z) * Math.sin(e.angle);
      const front = (x - e.x) * Math.sin(e.angle) + (z - e.z) * Math.cos(e.angle);
      const p = Shield.centre(e);
      const surface = p.z - p.curve * (((side - p.x) / p.w) ** 2 + ((y - p.y) / p.h) ** 2);
      assert(Math.abs(front - surface) < 0.00001, [hz, front, surface].join("/"));
      marks.push([side, front, y]);
    }
    for (const q of marks)
      q.forEach((v, i) =>
        assert(Math.abs(v - marks[0][i]) < 0.0001, [zone, i, JSON.stringify(marks)].join("/")),
      );
  }
});
test("a piercing arrow orders multiple hits in the same flight segment and spends one contact per target", () => {
  for (const reverse of [true, false]) {
    const { g, e, h, get } = arrow();
    const all = [e, { ...e }, { ...e }, { ...e }];
    all.forEach((u, i) => Object.assign(u, { x: 0, z: 2.638 + i * 0.018 }));
    g.enemies = reverse ? all.slice().reverse() : all;
    h.combo = 1;
    g.combo = 1;
    g.use(0, { x: 0, z: 9 });
    B.step(g, 0.244);
    assert.equal(get("hit").length, 3);
    assert.deepEqual(
      get("hit").map((q) => all.indexOf(q.unit)),
      [0, 1, 2],
    );
    assert.equal(all[3].hp, all[3].max);
    assert.equal(g.art.volley.flying.length, 0);
  }
});

test("aiming a backswing is read-only and a moving target can still evade it", () => {
  let calls = 0;
  const g = new F.World(
    F.initial(0),
    () => {},
    () => {
      calls++;
      return 0.561;
    },
  );
  assert(D.practice(g, 0, 0));
  g.intro = 0;
  const [e] = g.enemies;
  Object.assign(g.h, { x: 0, z: 0, angle: 0, combo: 0 });
  Object.assign(e, { x: 0, z: 1.88, angle: Math.PI });
  g.h.cd[0] = g.cooldown(0);
  const c = M.start(g, 0, 1);
  const old = JSON.stringify([e, g.h, g.s, g.tally, c]),
    before = calls;
  for (let i = 0; i < 4; i++) {
    const hit = M.anticipate(g, c);
    assert.equal(hit.e, e);
    assert(Math.abs(hit.at - c.wind) < 1e-7);
  }
  assert.equal(calls, before);
  assert.equal(JSON.stringify([e, g.h, g.s, g.tally, c]), old);
  assert.equal(c.taken.size, 0);
  e.z = 4;
  assert.equal(M.anticipate(g, c), null);
  M.step(g, c.wind + c.half);
  assert.equal(c.taken.size, 0);
  assert.equal(e.hp, e.max);
  assert(!c.bite);
});
test("a forehand prepares for the first crossed unshielded target, leaving a duel or wide sweep free", () => {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.52,
  );
  assert(D.practice(g, 0, 1));
  g.intro = 0;
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  const [a, b, c] = g.enemies;
  Object.assign(a, { x: 0, z: 1.67 });
  Object.assign(b, { x: -0.41, z: 2.11 });
  Object.assign(c, { x: -0.59, z: 1.93, shield: true });
  const cut = { ...M.timeline(0, 0), angle: 0 };
  assert.equal(M.anticipate(g, cut).e, b);
  assert.equal(M.anticipate(g, { ...cut, sign: -1 }).e, a);
  b.x = 0;
  assert.equal(M.anticipate(g, cut).e, a);
  for (const id of [1, 2]) assert.equal(M.anticipate(g, { ...M.timeline(id, 0), angle: 0 }).e, a);
  for (const extra of [{ id: 3 }, { id: 6 }, { fixture: {} }, { wide: true }, { crossing: {} }])
    assert.equal(M.anticipate(g, { ...cut, ...extra }), null);
});

test("leverage is evaluated at blade contact in the moving frame, never at either simulation endpoint", () => {
  for (const dt of [1 / 24, 1 / 60, 1 / 180])
    for (const id of [0, 1, 2])
      for (const seat of [0, 2, 4]) {
        const b = A.balance(id, seat).bandRange;
        for (const [radius, bonus] of [
          [b.low - 0.002, 0],
          [b.low, b.pressure],
          [b.high, b.pressure],
          [b.high + 0.002, 0],
        ])
          for (const speed of [-4.71, 4.71]) {
            const { hits, g } = trial(id, 0, dt, 0, radius, 0, speed, 1.37, seat);
            assert.equal(hits.length, 1);
            assert(Math.abs(hits[0].contact.range - radius) < 1e-6);
            assert.equal(hits[0].contact.leverage, bonus, [dt, id, seat, radius, speed].join("/"));
            assert.equal(g.tally.measuredHits, 1);
            assert.equal(g.tally.sweetHits, Number(!!bonus));
          }
      }
  for (const id of [5, 6]) {
    const { hits, g } = trial(id, 0, 1 / 60, 0, 2.13, 0, 0, 1, 4);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].contact.leverage, 0);
    assert.equal(g.tally.measuredHits, 0);
  }
});
test("the strike band improves strain and fastener wear while raw health damage stays constant", () => {
  for (const id of [0, 1, 2]) {
    const { low, pressure } = A.balance(id).bandRange;
    const a = trial(id, 0, 1 / 90, 0, low - 0.041, 0, 0);
    const b = trial(id, 0, 1 / 90, 0, low + 0.041, 0, 0);
    assert.equal(a.hits[0].n, b.hits[0].n);
    assert(Math.abs(a.e.strain * (1 + pressure / 100) - b.e.strain) < 0.001);
    const wears = (o) => o.e.fasteners.reduce((n, x) => n + x, 0);
    assert(Math.abs(wears(b) - wears(a) * (1 + pressure / 100)) <= 1.1);
    assert(wears(b) > wears(a));
  }
});

test("a twin finisher forecasts its hands independently and never spends a live hit", () => {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.52,
  );
  assert(D.practice(g, 0, 1));
  g.intro = 0;
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  const [middle, left, right] = g.enemies;
  Object.assign(middle, { x: 0, z: 1.27 });
  Object.assign(left, { x: -0.81, z: 1.91 });
  Object.assign(right, { x: 0.81, z: 1.91 });
  const cut = { ...M.timeline(6, 2), angle: 0, taken: new Set() };
  const before = structuredClone(cut);
  const [a, b] = cut.parts.map((p) => M.anticipate(g, cut, p));
  assert.equal(a.e, left);
  assert.equal(b.e, right);
  assert(a.at < b.at && a.at < cut.parts[0].wind && b.at < cut.parts[1].wind);
  assert.equal(M.anticipate(g, cut), null);
  assert.equal(M.anticipate(g, cut, { ...cut.parts[1] }), null);
  for (const skip of [{ crossing: {} }, { fixture: {} }, { wide: true }])
    assert.equal(M.anticipate(g, { ...cut, ...skip }, cut.parts[0]), null);
  right.shield = true;
  assert.equal(M.anticipate(g, cut, cut.parts[1]).e, middle);
  assert.deepEqual(cut, before);
});

test("a polearm forecast belongs to the current stroke and leaves the shaft available to the live sweep", () => {
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.557,
  );
  assert(D.practice(g, 0, 0));
  g.intro = 0;
  Object.assign(g.h, { x: 0, z: 0, angle: 0 });
  const target = g.enemies[0];
  Object.assign(target, { x: 0, z: 3.917 });
  for (const combo of [0, 1, 2]) {
    const c = { ...M.timeline(5, combo), angle: 0, taken: new Set() };
    const part = c.parts[0],
      prev = structuredClone(c);
    const forecast = M.anticipate(g, c, part);
    assert.equal(forecast.e, target);
    assert(forecast.at >= part.wind - part.half && forecast.at <= part.wind + part.half);
    assert(forecast.edge > 2.81);
    assert.equal(M.anticipate(g, c), null);
    assert.equal(M.anticipate(g, c, { ...part }), null);
    for (const flag of ["special", "fixture", "wide", "crossing"])
      assert.equal(M.anticipate(g, { ...c, [flag]: true }, part), null);
    assert.deepEqual(c, prev);
  }
});
