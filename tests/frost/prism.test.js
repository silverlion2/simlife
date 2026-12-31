"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const P = require("./looking-glass"),
  L = require("./lightkeeper"),
  F = require("../../js/frost/model"),
  J = require("../../js/frost/journal"),
  R = require("../../js/frost/prism"),
  S = require("../../js/frost/facets");
const restore = (s) => F.load(JSON.stringify(s), s.time);
const records = [];
const preparation = (rank) => (records[rank] ??= P.stage(3, rank));
const enter = (rank, emit = () => {}) => {
  const g = P.run(preparation(rank), 3, emit);
  assert(g.enterPrism(rank));
  return g;
};
test("three earned lamps admit one new fighter, prior campaigns receive neither a win nor a pendant", () => {
  const s = F.initial(0),
    old = structuredClone(s);
  delete old.prism;
  assert.deepEqual(restore(old), s);
  const q = P.run(s);
  for (const tier of [-1, 0, 0.1, 1, 2, 3, 4, Infinity, NaN, null, "1"]) assert(!q.enterPrism(tier));
  for (let n = 1; n <= 4; n++) assert(!R.wear(q, n));
  assert.deepEqual(q.s, s);
  const normal = preparation(1),
    g = P.run(normal);
  assert(R.can(g.s, 1));
  assert(!R.can(g.s, 2));
  assert(!R.can(g.s, 3));
  assert(!g.enterPrism(1.5));
  assert(g.enterPrism());
  assert(!g.enterPrism());
  assert(!R.wear(g, 0));
  g.finish(true);
  assert.equal(g.result, null);
  assert.deepEqual(g.s, normal);
  g.home();
  assert.deepEqual(g.s, normal);
  assert.equal(g.prism, null);
});
test("a rejected or unfinished fight cannot leak XP or a drop into a save", () => {
  const g = enter(1),
    p = g.prism,
    s = structuredClone(g.s);
  g.finish(true);
  g.reward(p.owner);
  R.down(g, p.owner);
  assert(!p.finished);
  assert(!R.settle(g));
  assert.deepEqual(g.s, s);
  g.step(0.025);
  g.finish(false);
  assert.equal(g.result, "defeat");
  g.finish(true);
  g.reward(p.owner);
  g.home();
  assert.deepEqual(g.s.prism, s.prism);
  assert.deepEqual(g.s.bag, s.bag);
  assert.equal(g.s.xp, s.xp);
  assert.deepEqual(g.s.wins, s.wins);
  assert.equal(g.s.fights[0].mode, 10);
  assert.equal(g.s.fights[0].result, 0);
  assert.deepEqual(restore(g.s), g.s);
});
test("the mirror reads only a landed personal strike and keeps the actual contact intact", () => {
  const events = [],
    g = enter(1, (n, p) => {
      if (n === "mirror") events.push(p.event);
    }),
    p = g.prism;
  for (let i = 0; i < 10; i++) g.step(0.025);
  for (const source of ["scorch", "beastFrost", "beastFire", "starFire", "direct", "sigil", "echo"]) {
    g.hit(p.owner, 1, source);
    assert.equal(p.copy, null, source);
  }
  g.hit(p.owner, 3, "blade", g.h);
  assert(p.copy);
  const a = p.copy;
  assert.equal(a.sample.source, "blade");
  assert.equal(a.sample.i, 0);
  assert.equal(a.equip[0], g.s.equip[0]);
  const previous = structuredClone(a.sample);
  for (let i = 0; i < 3; i++) g.hit(p.owner, 1, ["chain", "frost", "meteor"][i]);
  assert.deepEqual(a.sample, previous);
  assert.equal(p.copies, 1);
  assert.deepEqual(events, ["capture"]);
  const light = R.nearest(p, g.h);
  g.click(light);
  assert.equal(g.target, light);
  assert.equal(g.lock, null);
  for (let i = 0; i < 120 && !p.copy.locked; i++) g.step(0.025);
  assert.equal(a.lit, light.index);
  assert.deepEqual(a.mark, { x: light.x, z: light.z });
  const locked = structuredClone(a.shape);
  g.direction(1, 0);
  for (let i = 0; i < 84 && p.copy; i++) g.step(0.025);
  assert.deepEqual(a.shape, locked);
  assert(p.turnedDamage > 0);
  assert.equal(p.returned, 1);
  assert.equal(p.mask, 1 << light.index);
  assert.notEqual(R.nearest(p, g.h), light);
  assert.equal(events.filter((n) => n === "return").length, 1);
  const r = p.r;
  g.advance(g.s.time + 24000, true);
  assert(!p.help);
  assert.equal(p.r, r);
  g.advance(g.s.time + 24000);
  assert(p.help);
  assert(p.r > r);
  const assisted = p.r;
  g.advance(g.s.time + 24000);
  assert.equal(p.r, assisted);
});
test("a mark freezes at the exact substep, not at the end of the displayed frame", () => {
  const s = enter(1),
    p = s.prism;
  p.age = 1;
  const hit = { source: "chain", angle: 0, combo: 1, school: 3, n: 12, force: 0.96 };
  const here = p.stations[1];
  const a = { x: -4, z: here.z };
  assert(R.capture(s, p.owner, hit, 4));
  p.copy.t = p.copy.wait - 0.06;
  s.h.x = 4;
  s.h.z = here.z;
  R.tick(s, 0.12, a);
  assert.equal(p.copy.lit, 1);
  assert.equal(p.copy.mark.x, 0);
  assert.equal(p.copy.sample.style, "line");
  assert.equal(p.copy.sample.i, 4);
});
test("frost, cleaves, ballistic paths and their returning edges agree from 12 to 240 Hz", () => {
  const origin = { x: 1, z: 1 },
    ang = 0.28;
  const shapes = [S.fan(origin, ang, 3, 1.36), S.line(origin, ang, 5, 0.32), S.circle(origin, 2.63)];
  const movement = (t) => S.polar(origin, ang + 0.61 * t - 0.23, 1.879 - t * 0.39);
  for (const a of shapes.concat(shapes.map(S.reverse))) {
    function first(fps) {
      let time = -1;
      for (let k = 0; k < fps; k++) {
        const u = k / fps,
          v = (k + 1) / fps;
        const q = S.touch(a, u, v, movement(u), movement(v));
        if (q >= 0) {
          time = u + (v - u) * q;
          break;
        }
      }
      return time;
    }
    const reference = first(240);
    assert(reference > 0 && reference < 1, a.form);
    for (const hz of [12, 15, 24, 30, 59, 90, 120, 144])
      assert(Math.abs(first(hz) - reference) < 0.002, a.form);
    const clear = { x: 8, z: 9 };
    assert.equal(S.touch(a, 0, 1, clear, clear), -1);
  }
  const line = S.line({ x: -3, z: 0 }, Math.PI / 2, 6, 0.2);
  assert(S.touch(line, 0, 1, { x: 0, z: 3 }, { x: 0, z: -3 }) > 0);
});
test("all seven weapon families can draw a legal apparition and hit the marked point at the rim", () => {
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 3; j++)
      for (let t = 0; t < 64; t++) {
        const a = (t * Math.PI) / 32;
        const p = {
          source: i === 3 ? "arrow" : i === 4 ? "spark" : "blade",
          combo: j,
          angle: -a * 0.7,
          n: 24,
          school: i === 4 ? 3 : 0,
          force: 1,
          range: 9.2,
          point: { arm: i, thrust: i === 5, drop: i === 2 },
        };
        const snap = S.history(p, i),
          at = S.polar({ x: 0, z: 0 }, a, 9.875);
        assert.equal(snap.i, i);
        assert.equal(snap.combo, j);
        const { shape, stand } = S.image(snap, at, R.inside);
        assert(R.inside(stand.x, stand.z));
        assert(S.gap(shape, at) <= 0);
        assert(S.touch(shape, 0, 1, at, at) >= 0);
        assert(S.touch(S.reverse(shape), 0, 1, at, at) >= 0);
      }
});
test("win and defeat remain in their own history, with no mantle, record or skill gifted", () => {
  const g = enter(1);
  const before = structuredClone(g.s),
    w = g.s.wins.slice();
  const row = P.duel(g, "guide");
  assert(row.won);
  assert.equal(row.lit, 3);
  assert.deepEqual(g.s.wins, w);
  assert.deepEqual(g.s.prism.wins, [1, 0, 0]);
  assert(!g.s.prism.mantle);
  assert.equal(g.s.prism.best[0], Math.round(g.time * 1000));
  assert.equal(g.summary.core, 6);
  assert.equal(g.summary.kills, 1);
  assert.equal(g.s.kills, before.kills + 1);
  assert(!g.drops.length);
  const packed = JSON.stringify(g.s);
  g.finish(true);
  g.reward(g.prism.owner);
  assert(!R.settle(g));
  assert.equal(JSON.stringify(g.s), packed);
  g.home();
  const stats = structuredClone(g.attributes);
  assert(R.wear(g, 1));
  assert.deepEqual(structuredClone(g.attributes), stats);
  assert(!R.wear(g, 3));
  assert(!R.wear(g, 4));
  assert.equal(restore(g.s).prism.mantle, 1);
  const first = g.s.fights[0];
  for (const delta of [
    { mode: 9 },
    { mode: 0 },
    { zone: 1 },
    { tier: 4 },
    { prism: [1, 2, 0, 0, 0, 0] },
    { prism: [3, 2, 0, 0, 70, 1] },
    { prism: [5, 3, 0, 99, 1, 7] },
    { prism: undefined },
  ]) {
    assert(!J.valid([{ ...first, ...delta }]));
  }
  for (const bad of [
    { mantle: 2 },
    { wins: [1, 1, 0], best: [120, 129, 0] },
    { perfect: [true, true, false] },
    { wins: [1, 0] },
    { best: [0, 0, 0] },
    { perfect: {} },
    { wins: [-1, 0, 0] },
    { mantle: 2.5 },
    { perfect: [1, 0, 0] },
  ])
    assert.throws(() => restore({ ...g.s, prism: { ...g.s.prism, ...bad } }));
});
test("one natural voyage earns the late halls and all four optional pendants", () => {
  const s = preparation(3);
  assert(s.saga.ending && s.canto.wins[0]);
  assert.deepEqual(s.prism.wins, [1, 1, 0]);
  const g = enter(3),
    row = P.duel(g, "guide");
  assert(row.won);
  assert.equal(row.lit, 3);
  assert.deepEqual(g.s.prism.perfect, [true, true, true]);
  g.home();
  for (let i = 0; i <= 4; i++) assert(R.wear(g, i));
  assert.deepEqual(restore(g.s).prism, g.s.prism);
});

function held(rank = 3, source = "arrow", i = 3) {
  const g = enter(rank),
    p = g.prism;
  p.age = 2;
  g.intro = 0;
  g.h.x = g.h.z = 0;
  const hit = { source, angle: Math.PI, combo: 0, n: 72, school: 1, range: 3.5, force: 1 };
  assert(R.capture(g, p.owner, hit, i));
  const a = p.copy;
  R.tick(g, a.wait + 0.132, g.h);
  assert(a.locked && a.lit === -1);
  return { a, p, g };
}
function through(g, a, dt = 0.015) {
  const p = g.prism;
  for (let i = 0; i < 200 && !a.returning && p.copy; i++) R.tick(g, dt, g.h);
}
test("only uncaught mirror blows retrace, in order, never applying a third hit", () => {
  const one = held(1);
  through(one.g, one.a);
  assert(!one.a.returning);
  const two = held(2);
  through(two.g, two.a);
  assert(!two.a.returning);
  const s = two.g,
    q = two.p;
  q.age = q.ready;
  s.h.x = s.h.z = 0;
  assert(R.capture(s, q.owner, { source: "frost", angle: 0.782, n: 1, force: 0.7, school: 2 }, 4));
  const next = q.copy;
  R.tick(s, next.wait + 0.132, s.h);
  through(s, next);
  assert(next.returning && !next.retrace);
  assert.equal(next.shape.form, "tide");
  for (const [source, weapon, form] of [
    ["blade", 2, "fan"],
    ["arrow", 3, "line"],
    ["meteor", 4, "tide"],
  ]) {
    const { a, g, p } = held(3, source, weapon);
    let blows = 0;
    g.hurt = () => {
      blows++;
    };
    const first = a.shape;
    through(g, a);
    assert(a.returning);
    assert.equal(a.shape.form, form);
    assert.deepEqual(a.shape, S.reverse(first));
    for (let i = 0; i < 200; i++) R.tick(g, 0.01, g.h);
    assert.equal(blows, 2);
    assert.equal(p.copy, null);
    assert.equal(p.copies, 1);
    assert.equal(p.missed, 0);
  }
});
test("a mirror and its keeper agree with the indicated time on both defence boundaries", () => {
  const D = require("../../js/frost/fencing");
  for (const source of ["copy", "fan", "line"])
    for (const hz of [40, 120])
      for (const lead of [0.18, 0.415, 0.42, 0.46]) {
        const g = enter(1);
        g.intro = 0;
        const p = g.prism;
        const h = g.h;
        if (source === "copy") {
          p.age = 2;
          h.x = h.z = 0;
          p.owner.stun = 9;
          const hit = { source: "arrow", angle: Math.PI, n: 72, school: 1, range: 3.5, force: 1 };
          assert(R.capture(g, p.owner, hit, 3));
          while (!p.copy.locked && g.time < 4) g.step(0.025);
        } else {
          Object.assign(p.owner, { x: 0, z: 0, cool: 0, angle: 0, turn: Number(source === "line") });
          h.z = 2.4;
          g.step(0.025);
        }
        const cue = R.cue(g);
        assert(cue && !cue.clear);
        const hit = g.time + cue.eta;
        const input = hit - lead;
        const tap = lead === 0.18 || lead === 0.46;
        if (!tap) h.x += 3.96;
        while (g.time < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - g.time));
        if (tap) assert(D.guard(g, cue.source));
        else {
          g.direction(-1, 0);
          g.use(4);
          g.direction(0, 0);
        }
        while (g.time < hit + 0.04 && !g.result) g.step(1 / hz);
        const tag = [source, hz, lead].join("/");
        assert.equal(g.parries, Number(lead === 0.415), tag);
        assert.equal(g.art.parried, Number(lead === 0.18), tag);
        assert.equal(g.tally.blocked, Number(lead === 0.18), tag);
      }
});

test("guard cues predict actual edge contact and an unaimed parry cuts the echo short", () => {
  const D = require("../../js/frost/fencing"),
    B = require("../../js/frost/counterplay");
  for (const [s, i] of [
    ["arrow", 3],
    ["frost", 4],
    ["blade", 1],
  ]) {
    const { p, g, a } = held(3, s, i);
    g.h.angle = S.bearing(g.h, a.stand) + Math.PI;
    const current = R.cue(g);
    assert(current && !current.clear && current.a === a);
    assert(current.eta >= R.remaining(a) && current.eta < R.remaining(a) + a.duration);
    if (s !== "frost") assert(current.eta > R.remaining(a));
    for (let j = 0; j < 200 && R.cue(g).eta > 0.105; j++) R.tick(g, 0.01, g.h);
    const b = B.read(
      g,
      p.owner,
      () => null,
      () => "[G]",
    );
    assert.equal(b.tone, "counter");
    const hp = g.h.hp;
    assert(D.guard(g));
    assert(D.faces(g, a.stand));
    through(g, a);
    assert.equal(g.h.hp, hp);
    assert.equal(p.parries, 1);
    assert.equal(g.art.parried, 1);
    assert(!p.copy && !a.returning);
    assert.equal(R.cue(g), null);
  }
});
test("an outgoing echo fired away from a lantern has its own bearing on the return", () => {
  const { g, p, a } = held();
  g.h.x = 5;
  assert(R.cue(g).clear);
  through(g, a);
  assert(a.returning);
  g.h.x = 0;
  const c = R.cue(g);
  assert.equal(c.source, a.shape);
  assert(!c.clear);
  assert(S.distance(a.stand, c.source) > 4);
  g.h.x = 5;
  for (let i = 0; i < 123; i++) R.tick(g, 0.01, g.h);
  assert(!p.copy);
  assert.equal(p.missed, 1);
});

test("old contacts cannot reach this mirror, a later voyage or an ordinary hunt", () => {
  const g = enter(1),
    orphan = g.prism.owner,
    hp = orphan.hp;
  const B = require("../../js/frost/boarding"),
    Livery = require("../../js/frost/livery");
  g.home();
  g.rank = 1;
  g.zone = 2;
  const { captain, gunner } = B.begin(g);
  g.home();
  for (const entry of [() => g.enter(2, 1), () => g.enterPrism(1)]) {
    assert(entry());
    const summary = JSON.stringify([g.tally, g.summary, g.s]);
    for (const old of [orphan, captain, gunner]) {
      const hp = old.hp;
      g.hit(old, hp * 100, "blade", g.h);
      assert.equal(old.hp, hp);
      g.reward(old);
      assert.equal(JSON.stringify([g.tally, g.summary, g.s]), summary);
    }
    assert(!g.drops.length);
    g.home();
  }
  assert.equal(orphan.hp, hp);
  assert(g.enterPrism(1));
  assert(P.duel(g, "guide").won);
  assert.equal(Livery.first(g), -1);
});
