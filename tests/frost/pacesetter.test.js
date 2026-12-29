"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, clear, hunt, cape, roundTrip, F, M, B, J } = require("./hunt-fixture");
const P = require("../../js/frost/pacesetter");
const size = (pace) => Buffer.byteLength(JSON.stringify({ pace }));
const advance = (g, n) => {
  for (let i = 0; i < n; i++) g.step(0.025);
};
const pick = (g, i) => assert(M.choose(g, g.moot.draft[i], g.moot.revision));

function run() {
  const w = world(),
    { g } = w;
  assert(g.enterMoot(0, 1, 1));
  assert(B.cast(g, { x: 4, z: 4 }));
  advance(g, 18);
  clear(g);
  assert.deepEqual(P.ends(g), [475, -1, -1]);
  const before = structuredClone(g.moot.spool);
  advance(g, 150);
  assert.deepEqual(g.moot.spool, before);
  pick(g, 0);
  assert(B.cast(g, { x: 0, z: 2 }));
  g.direction(1, 0);
  g.use(4);
  advance(g, 29);
  assert(B.cast(g));
  clear(g);
  assert.deepEqual(P.ends(g), [475, 1225, -1]);
  pick(g, 1);
  assert(B.cast(g)); // This last throw never lands.
  clear(g);
  return w;
}

test("three real waves, frozen drafts, flight, recall, a live dash and an unspent throw", () => {
  const { g, s, calls } = run();
  const r = s.fights[0],
    count = calls();
  assert.equal(J.readHunt(r.hunt).casts, 3);
  assert.equal(r.pace.v, 1);
  assert.equal(r.pace.flags, "qFQAEnAHbgEoALWASw");
  assert(P.valid(r));
  const line = P.read(r);
  assert.deepEqual(line.ends, [475, 1225, 1250]);
  assert.deepEqual(P.ends(g), line.ends);
  assert.deepEqual(line.flags, [
    { ms: 295, until: 475, x: 4, z: 4 },
    { ms: 726, until: 1200, x: 0, z: 2 },
  ]);
  for (const f of line.flags) {
    assert.equal(P.at(line, f.ms - 1).flag, null);
    assert.equal(P.at(line, f.ms).flag, f);
    assert.equal(P.at(line, f.until - 0.1).flag, f);
    assert.equal(P.at(line, f.until).flag, null);
  }
  const dash = P.at(line, 550);
  assert.equal(dash.move, 4);
  assert(Math.abs(dash.x - 1.65) < 0.06 && Math.abs(dash.speed - 22) < 0.5);
  assert.equal(P.at(line, -1).ms, 0);
  assert.equal(P.at(line, 1e6).ms, r.ms);
  assert.equal(P.at(line, r.ms).speed, 0);
  const saved = JSON.stringify(r),
    route = structuredClone(line);
  for (let i = 0; i < 100; i++) {
    const ms = (i * 197) % r.ms;
    const pose = P.at(line, ms);
    P.at(line, r.ms - ms);
    assert.deepEqual(P.at(line, ms), pose);
  }
  assert.deepEqual(line, route);
  assert.deepEqual(P.receipt(g), r.pace);
  line.ends[0] = -1;
  line.flags[0].x = 42;
  assert.deepEqual(P.read(r), route);
  assert.equal(JSON.stringify(r), saved);
  assert.equal(calls(), count);
  roundTrip(s);
  g.home();
  assert.deepEqual(P.ends(g), [-1, -1, -1]);
  assert(g.enterMoot(0));
  assert.deepEqual(P.ends(g), [-1, -1, -1]);
});

function lifted(atSea = false, to = { x: 1, z: 0 }) {
  const w = atSea ? cape() : world(),
    { s, g } = w;
  s.flagstaff.level = 1;
  s.roost.wins[0] = s.roost.stars[0] = 1;
  s.roost.score[0] = 1200;
  if (!atSea) assert(g.enterMoot(0));
  assert(B.cast(g, { x: 4, z: 4 }));
  advance(g, atSea ? 22 : 28);
  assert(B.lift(g, to));
  return w;
}

test("one throw has two grounded intervals with neither end active during the flight", () => {
  const { s, g } = lifted();
  for (let i = 0; i < 28; i++) {
    P.note(g);
    P.note(g);
    g.step(0.025);
  }
  assert(B.cast(g)); // Recall at 1400 ms
  advance(g, 2);
  g.finish(false);
  const r = s.fights[0],
    hunt = J.readHunt(r.hunt),
    line = P.read(r);
  assert.deepEqual([hunt.casts, hunt.relays, hunt.recalls], [1, 1, 1]);
  assert.equal(r.pace.v, 2);
  assert.equal(r.pace.flags.length, 18);
  assert.deepEqual(line.flags, [
    { x: 4, z: 4, ms: 295, until: 700 },
    { x: 1, z: 0, ms: 1200, until: 1400 },
  ]);
  for (const t of [700, 1199.99, 1400, 0, 899, 1450]) assert.equal(P.at(line, t).flag, null);
  for (const f of line.flags) {
    assert.equal(P.at(line, f.ms).flag, f);
    assert.equal(P.at(line, f.until - 0.01).flag, f);
  }
  assert.deepEqual(P.receipt(g), r.pace);
  roundTrip(s);
});

test("an immediate recall after landing preserves a shorter-than-one-frame interval", () => {
  const { s, g } = lifted(false, { x: 1, z: 0.5 });
  advance(g, 20);
  assert(B.cast(g));
  assert.equal(g.moot.field.flag, null);
  g.finish(false);
  const line = P.read(s.fights[0]);
  assert.deepEqual(line.flags, [
    { x: 4, z: 4, ms: 295, until: 700 },
    { x: 1, z: 0.5, ms: 1186, until: 1200 },
  ]);
  assert.equal(P.at(line, 1199).flag, line.flags[1]);
  assert.equal(P.at(line, 1200).flag, null);
  roundTrip(s);
});

test("an interrupted carry stops at lift-off, while headland phases allow a later landing", () => {
  for (const defeat of [true, false]) {
    const { s, g } = lifted();
    advance(g, 2);
    if (defeat) g.finish(false);
    else {
      clear(g);
      pick(g, 0);
      clear(g);
      pick(g, 0);
      clear(g);
    }
    const r = s.fights[0];
    assert.equal(r.pace.v, 1);
    assert.equal(J.readHunt(r.hunt).relays, 1);
    assert.deepEqual(P.read(r).flags, [{ x: 4, z: 4, ms: 295, until: 700 }]);
    roundTrip(s);
  }
  const { g, s, e } = lifted(true);
  for (const health of [0.69, 0.35]) {
    e.hp = e.max * health;
    advance(g, 1);
  }
  advance(g, 24);
  clear(g);
  const line = P.read(s.fights[0]);
  assert.deepEqual(line.ends, [575, 600, 1225]);
  assert.deepEqual(line.flags, [
    { x: 4, z: 4, ms: 296, until: 550 },
    { x: 1, z: 0, ms: 1050, until: 1225 },
  ]);
  roundTrip(s);
});

test("a second landing cannot be forged from a reversed ordinary interval, overlap or repeated move", () => {
  const { g, s } = lifted();
  advance(g, 32);
  g.finish(false);
  const original = s.fights[0];
  assert(P.valid(original));
  const a = original.pace.flags.slice(0, 9),
    b = original.pace.flags.slice(9);
  for (const edit of [
    (r) => (r.pace.v = 1),
    (r) => (r.pace.flags = b),
    (r) => (r.pace.flags = a),
    (r) => (r.pace.flags = a + b.slice(0, 3) + b.slice(6) + b.slice(3, 6)),
    (r) => (r.pace.flags = a + a.slice(0, 3) + b.slice(3)), // no movement
    (r) => (r.pace.flags = a + b.slice(0, 6) + a.slice(6)), // no airborne gap
    (r) => (r.pace.flags = a + b.slice(0, 6) + a.slice(3, 6)),
    (r) => {
      r.hunt[4] = 2;
      r.hunt[r.hunt.length - 1] = 2;
      r.pace.flags += b;
    },
    (r) => {
      r.hunt[0] -= 3;
      r.hunt.pop();
    },
    (r) => (r.hunt[r.hunt.length - 1] = 0),
    (r) => (r.hunt[r.hunt.length - 1] = 2),
    (r) => {
      r.hunt.splice(-1, 0, 3, 0);
      r.pace.ends[0] = 925;
    }, // crosses a mainland draft
  ]) {
    const copy = structuredClone(original);
    edit(copy);
    assert.equal(P.read(copy), null, String(edit));
    assert(!J.valid([copy]), String(edit));
    assert.throws(() => F.load(JSON.stringify({ ...s, fights: [copy] }), 0), /存档格式/);
  }
});

test("thinning long carries keeps complete pairs, even across unsampled flights and coarse clocks", () => {
  const g = { h: { x: 0, z: 0, angle: 0 }, time: 0, moot: { field: {}, casts: 0, relays: 0 } };
  function sample(time, flag) {
    g.time = time;
    g.moot.field.flag = flag;
    P.note(g);
    assert(g.moot.spool.flags.length <= 48);
  }
  function receipt(seconds) {
    g.time = seconds;
    P.note(g, true);
    const m = g.moot,
      pace = P.receipt(g);
    const hunt = [3, 0, 0, 0, m.casts, 0, 0, 0, 0, 0, 0, 0, 0, m.relays];
    assert(size(pace) <= 1600);
    return P.read({ mode: 13, result: 0, ms: seconds * 1000, hunt, pace });
  }
  for (let i = 0; i < 400; i++) {
    const now = 6 * i;
    const from = { x: 4, z: 4 },
      to = { x: 1, z: 0 };
    const wing = { from, to, duration: 0.5, start: 0.4, t: 0.2 };
    g.moot.casts++;
    if (i % 3) sample(now + 0.4, { ...from, age: 0.1, flying: false });
    g.moot.relays++;
    if (i % 2) sample(now + 0.9, { x: 2.8, z: 2.4, age: 0.6, flying: true, wing });
    sample(now + 1.38, { ...to, age: 1.08, flying: false, wing: { ...wing, t: 0.5 } });
    sample(now + 2.3, null);
  }
  const line = receipt(2400);
  assert(line.flags.length > 20 && line.flags.length <= 49);
  assert.equal(line.flags[0].ms, 300);
  assert.equal(line.flags.at(-1).ms, 399 * 6000 + 1200);
  for (let i = 0; i < line.flags.length; i += 2) {
    const f = line.flags[i],
      t = line.flags[i + 1];
    assert.deepEqual([f.x, f.z, t.x, t.z], [4, 4, 1, 0]);
    assert.deepEqual([f.until - f.ms, t.ms - f.until, t.until - t.ms], [400, 500, 1100]);
  }
  // Even if one clock tick exceeds the entire flight, the route still loads.
  const coarse = receipt(1e6);
  assert.equal(coarse.points.at(-1).ms, 1e9);
});

test("a finishing blow can skip one or both headland splits without erasing a planted flag", () => {
  for (const phases of [0, 1, 2]) {
    const { g, s, e } = cape();
    assert(B.cast(g, { x: 2, z: 3 }));
    advance(g, 22);
    for (let i = 0; i < phases; i++) {
      e.hp = e.max * [0.69, 0.35][i];
      advance(g, 1);
    }
    clear(g);
    const r = s.fights[0],
      line = P.read(r);
    assert.equal(r.mode, 14);
    assert.deepEqual(line.ends, [phases ? 575 : -1, phases > 1 ? 600 : -1, 575 + phases * 25]);
    assert.deepEqual(line.ends, P.ends(g));
    assert.equal(line.flags.length, 1);
    assert.equal(line.flags[0].until, r.ms);
    assert(!("keep" in r.pace));
    roundTrip(s);
  }
});

test("defeats retain only completed splits and distinguish a starting skill from a draft", () => {
  for (const carry of [true, false]) {
    const { s, g } = world();
    hunt(g);
    const keep = carry ? J.readHunt(s.fights[0].hunt).picks[0].id : -1;
    s.flagstaff.level = 3;
    assert(g.enterMoot(0, 1, 0, false, keep));
    clear(g);
    assert(g.moot.draft);
    g.finish(false);
    const interrupted = s.fights[0];
    assert.equal(interrupted.result, 0);
    assert.deepEqual(P.read(interrupted).ends, [25, -1, -1]);
    assert.equal(interrupted.pace.keep ?? -1, keep);
    g.home();
    for (let n = 0; n < 3; n++) {
      assert(g.enterMoot(0, 1, 0, false, keep));
      for (let i = 0; i < n; i++) {
        clear(g);
        pick(g, i);
      }
      g.finish(false);
      const r = s.fights[0],
        line = P.read(r);
      assert.equal(r.result, 0);
      assert.equal(r.pace.keep ?? -1, keep);
      assert.deepEqual(line.ends, [n ? 25 : -1, n > 1 ? 50 : -1, -1]);
      assert.deepEqual(line.ends, P.ends(g));
      assert.equal(line.points.at(-1).ms, r.ms);
      if (!n) assert.equal(line.points.length, 1);
      assert.equal(P.at(line, 1000).ms, r.ms);
      g.home();
    }
    hunt(g, { keep });
    const r = s.fights[0];
    assert.equal(r.pace.keep ?? -1, keep);
    if (carry) {
      const copy = structuredClone(r);
      delete copy.pace.keep;
      assert(!P.valid(copy));
    }
    roundTrip(s);
  }
});

test("corrupt routes are rejected at load, old and ordinary receipts still work", () => {
  const { s, g } = run();
  const row = s.fights[0],
    original = structuredClone(row.pace);
  const broken = [
    (p) => {
      p.v++;
    },
    (p) => {
      p.gold = 10;
    },
    (p) => {
      p.step = 0;
    },
    (p) => {
      p.step = 2.5;
    },
    (p) => {
      p.ends[0] = -1;
    },
    (p) => {
      p.ends.reverse();
    },
    (p) => {
      p.ends[1] = row.ms + 1;
    },
    (p) => {
      p.ends[1] = null;
    },
    (p) => {
      p.track = "";
    },
    (p) => {
      p.track += "a";
    },
    (p) => {
      p.track = p.track.repeat(300);
    },
    (p) => {
      p.track = p.track.slice(6);
    },
    (p) => {
      p.track = p.track.slice(0, -6);
    },
    (p) => {
      p.track = "AAA" + p.track.slice(3);
    },
    (p) => {
      p.track = "💧a" + p.track.slice(3);
    },
    (p) => {
      p.track = p.track.slice(0, 3) + "AcA" + p.track.slice(6);
    }, // move = 7
    (p) => {
      p.flags += "_";
    },
    (p) => {
      p.flags += p.flags.slice(9);
    },
    (p) => {
      p.flags = p.flags.slice(9) + p.flags.slice(0, 9);
    },
    (p) => {
      p.flags = p.flags.slice(0, 6) + "___" + p.flags.slice(9);
    },
    (p) => {
      p.flags = "AAA" + p.flags.slice(3);
    },
    (p) => {
      p.keep = row.hunt[13];
    },
    (p) => {
      p.keep = 12;
    },
  ];
  for (const mutate of broken) {
    const copy = structuredClone(row);
    mutate(copy.pace);
    assert.equal(P.read(copy), null, String(mutate));
    assert(!P.valid(copy) && !J.valid([copy]), String(mutate));
    assert.throws(() => F.load(JSON.stringify({ ...s, fights: [copy] }), 1), /存档格式/);
  }
  assert(!P.valid({ ...row, pace: null }));
  assert(!P.valid({ ...row, mode: 0 }));
  delete row.pace;
  assert.equal(P.read(row), null);
  assert(J.valid([row]));
  g.home();
  assert(g.enter(0));
  g.finish(false);
  assert(!("pace" in s.fights[0]));
  assert(!J.valid([{ ...s.fights[0], pace: original }]));
  roundTrip(s);
});

// A moving path with a 180 ms dash, reversal, stop, cast, guard and wound
// every six seconds. The source is independent of the codec and renderer.
function sample(duration, hz) {
  const g = { h: {}, art: {}, moot: { field: {}, casts: 0, keep: 2 }, time: 0 };
  const actual = [];
  const count = duration * hz;
  for (let i = 0; i <= count; i++) {
    const t = (g.time = i / hz),
      s = t % 6,
      spin = t * 0.76 + 3.12;
    const advance = Math.floor(t / 6) * 4.7 + Math.min(4.7, s);
    const leap = Math.max(0, Math.min((s - 1) * 22, 3.96 - (s - 1.18) * 4.18));
    g.h = {
      x: 4.38 * Math.sin(advance * 0.86) + leap,
      z: 4.58 * Math.cos(advance * 0.75),
      angle: Math.atan2(Math.sin(spin), Math.cos(spin)),
      walk: s > 4.7 ? 0 : t * 12,
      dash: +(s > 1 && s < 1.18),
      hp: 110,
      cast: s >= 2.77 ? 2 : 0,
      swing: +((s >= 2.3 && s < 2.62) || (s >= 2.77 && s < 3.1)),
      reaction: s >= 3.6 && s < 3.8 ? { life: 0.1 } : null,
    };
    g.art.guard = +(s >= 4.25 && s < 4.45);
    g.moot.casts = Math.floor(t / 6) + 1;
    g.moot.field.flag =
      s >= 0.3 && s < 1.81 ? { x: 3.8, z: 4.5, age: Math.max(0, s - 0.68), flying: s < 0.68 } : null;
    if (i === count / 3) P.split(g, 1);
    if (i === (2 * count) / 3) P.split(g, 2);
    P.note(g);
    const p = g.moot.spool;
    if (p.points.length > 960 || p.flags.length > 48) assert.fail("unbounded recording");
    if (duration < 100) actual.push(g.h);
  }
  g.result = "victory";
  P.note(g, true);
  const hunt = [0, 0, 0, 1, g.moot.casts, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 3, 0, 4, 0];
  const pace = P.receipt(g);
  const r = { mode: 13, ms: duration * 1000, result: 1, hunt, pace };
  assert(P.valid(r));
  assert(size(pace) <= 1600);
  const line = P.read(r);
  assert.deepEqual(line.ends, P.ends(g));
  assert.equal(line.points[0].ms, 0);
  assert.equal(line.points.at(-1).ms, r.ms);
  return { line, actual };
}

test("30, 60 and 144 Hz preserve short actions, wrapped turns and at least five samples/s", () => {
  for (const hz of [30, 60, 144]) {
    const { line, actual } = sample(42, hz);
    assert(line.points.length >= 5 * 42);
    assert.deepEqual(new Set(line.points.map((p) => p.move)), new Set([0, 1, 2, 3, 4, 5, 6]));
    const errors = actual
      .map((p, i) => {
        const q = P.at(line, (1000 * i) / hz);
        assert(Number.isFinite(q.speed) && q.speed >= 0);
        assert(Math.cos(p.angle - q.angle) > 0.999);
        return Math.hypot(p.x - q.x, p.z - q.z);
      })
      .sort((a, b) => a - b);
    assert(errors[Math.floor(errors.length * 0.95)] < 0.11);
    assert(errors.at(-1) < 0.39);
    assert.equal(line.flags.length, 7);
    for (const [i, f] of line.flags.entries()) assert.equal(f.ms, i * 6000 + 680);
  }
});

test("forty minutes with 400 throws stay bounded and retain both ends of the clock", () => {
  const { line } = sample(2400, 40);
  assert(line.points.length < 250);
  assert(line.flags.length > 20 && line.flags.length <= 49);
  assert(Math.abs(line.flags[0].ms - 680) <= 5);
  assert(Math.abs(line.flags.at(-1).ms - 2394680) <= 5);
  for (let i = 1; i < line.points.length; i++) {
    const dt = line.points[i].ms - line.points[i - 1].ms;
    assert(dt > 0 && dt < 60000, String(dt));
  }
  for (const f of line.flags) {
    assert.equal(P.at(line, f.ms).flag, f);
    assert.equal(P.at(line, f.until).flag, null);
  }
});

test("interpolation holds an actual stop, takes the short turn and does not anticipate a pose", () => {
  const line = {
    duration: 800,
    flags: [],
    points: [
      { ms: 0, x: -2, z: 0, angle: 3.08, move: 1 },
      { ms: 300, x: 1, z: 0, angle: -3.08, move: 0 },
      { ms: 535, x: 1, z: 0, angle: -3.08, move: 2 },
      { ms: 800, x: -1, z: 2, angle: 0, move: 1 },
    ],
  };
  assert(Math.abs(P.at(line, 150).angle - Math.PI) < 1e-6);
  assert.equal(P.at(line, 299.9).move, 1);
  assert.equal(P.at(line, 535).move, 2);
  for (let ms = 0; ms <= 800; ms++) {
    const p = P.at(line, ms);
    assert(p.x >= -2 && p.x <= 1 && p.z >= 0 && p.z <= 2);
    if (ms >= 300 && ms < 535) assert.deepEqual([p.x, p.z, p.speed, p.move], [1, 0, 0, 0]);
  }
});

test("long clock digits do not wrap or break the serialized route budget", () => {
  for (const ms of [262143, 262144, 10 ** 9, Number.MAX_SAFE_INTEGER]) {
    const g = { time: 0, moot: { keep: 11, casts: 0 } };
    for (let i = 0; i <= 500; i++) {
      g.time = (ms / 1000) * (i / 500);
      g.h = { x: 4 * Math.cos(i), z: 4 * Math.sin(i), angle: i, walk: i };
      P.note(g);
      P.note(g); // duplicate paint
      if (i === 125 || i === 375) P.split(g, i === 125 ? 1 : 2);
    }
    P.note(g, true);
    const pace = P.receipt(g);
    assert(size(pace) <= 1600);
    const hunt = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11, 0, 3, 0, 6, 0];
    const line = P.read({ ms, pace, mode: 13, result: 1, hunt });
    assert.equal(line.points.at(-1).ms, ms);
    assert.equal(line.ends[2], ms);
    for (const p of line.points) assert(Number.isSafeInteger(p.ms));
  }
});
