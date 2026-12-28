"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { run, city, beginner, harbor } = require("./raid-run");
const Book = require("../../js/frost/grainbook"),
  C = require("../../js/frost/civic");
const G = require("../../js/frost/gatewatch"),
  R = require("../../js/frost/raid-combat");
const { Q, D } = R,
  { B, Watch: W } = Q;
const S = require("../../js/frost/raid-survey");

function desk(game, ops) {
  const s = game.s,
    b = s.civic.south || B.initial(),
    q = B.quote(s, ops);
  assert.equal(q.error, "");
  return { view: { game }, b, q, day: s.civic.day };
}
const source = (g) => Q.stores(g.s)[0];
test("An unsigned drawing predicts the same road, side landing, door and posts as a real paid construction", () => {
  for (const make of [beginner, run, city]) {
    const g = make(),
      s = g.s,
      old = structuredClone(s);
    const d = desk(g, Book.site(s)),
      at = d.q.ops.at(-1).at;
    assert(S.has(d));
    S.begin(d, at);
    const u = S.refresh(d);
    assert(u.map && u.run);
    assert(!u.before);
    assert.equal(u.from, -1);
    assert.equal(u.run.samples[0].z, D.start);
    assert(!Q.plan(s, at));
    assert(!g.enterRaid(at));
    assert.deepEqual(s, old);
    const draft = structuredClone(d.q);
    assert(S.act(d, "surveyTier", -1));
    assert.equal(u.level, 2);
    assert(!g.enterRaid(at, 2));
    assert.deepEqual(s, old);
    assert.deepEqual(d.q, draft);
    assert(C.develop(g, d.q));
    assert(!C.develop(g, d.q));
    const signed = Q.plan(s, at);
    for (const key of ["track", "door", "flank", "route", "stations", "towers", "snares"])
      assert.deepEqual(u.map[key], signed[key]);
    assert.deepEqual(u.run, R.rehearse(signed, 2));
    assert(!g.enterRaid(at, 2)); // Examining a tier cannot unlock it.
    assert(g.enterRaid(at));
  }
});
test("Timeline follows the signed third-wave ram to its exact first contact, with no extra hit or reward", () => {
  for (const make of [beginner, run, city]) {
    const g = harbor(make);
    assert(g.enterRaid(source(g)));
    const r = g.raid,
      old = structuredClone(g.s),
      door = { ...r.door },
      forecast = R.rehearse(r);
    assert.deepEqual(r.door, door);
    assert.equal(r.lost, 0);
    assert(!r.ram);
    assert.deepEqual(g.s, old);
    for (let k = 0; k < 60 * 65 && !r.ram && !g.result; k++) {
      if (g.enemies.length) {
        if (g.nearest(g.h, 4.6)) g.use(1);
        g.use(3);
        g.use(2);
        g.use(0);
      }
      if (g.h.hp < 0.55 * g.attributes.hp && g.h.pots) g.use(5);
      g.step(1 / 60);
    }
    assert.equal(g.wave, 3);
    assert(r.ram);
    // Let the authentic third-wave cart drive unopposed. No escort, shot
    // or hero may collide with it when checking the first strike clock.
    Object.assign(g.h, D.point(B.index(11, 9)));
    let frames = 0;
    for (; frames < 60 * 45 && !r.lost; frames++) {
      g.time += 1 / 60;
      g.intro -= 1 / 60;
      R.ai(g, r.ram, 1 / 60, null);
    }
    assert.equal(forecast.time, frames / 60);
    assert.equal(r.breaches, 1);
    assert(D.distance(forecast.samples.at(-1), r.ram) < 1e-5);
    assert(forecast.charges.length >= 1);
    for (const i of forecast.charges) {
      assert.equal(forecast.samples[i].phase, "wind");
      assert.equal(forecast.samples[i].move, "rush");
    }
  }
  assert.equal(R.rehearse(null), null);
  assert.equal(R.rehearse({}, 3), null);
});
test("Move history preserves the former warehouse, while a same-site replacement has no inherited credit", () => {
  const g = harbor(),
    at = source(g),
    shift = [
      { op: "move", from: at, at: 43, r: 0 },
      { op: "move", from: 43, at: 6, r: 2 },
    ];
  const d = desk(g, shift);
  S.begin(d, 6);
  const u = S.refresh(d);
  assert.equal(u.from, at);
  assert(u.before.time > u.run.time);
  const old = structuredClone(g.s);
  const fresh = desk(g, [{ op: "remove", at }, B.place(at, 20, 2)]);
  S.begin(fresh, at);
  const t = S.refresh(fresh);
  assert.equal(t.from, -1);
  assert.equal(t.before, null);
  const split = desk(g, [{ op: "remove", at: 42 }]);
  S.begin(split, at);
  const noRoute = S.refresh(split);
  assert(noRoute.before);
  assert.equal(noRoute.run, null);
  assert.equal(S.sight(noRoute), null);
  assert(!S.act(split, "surveyAim", 42));
  S.tick(split, 1);
  S.seek(split, 2);
  const another = desk(g, [B.place(6, 20, 2)]);
  S.begin(another, at);
  assert.equal(S.refresh(another).at, at);
  assert(S.act(another, "surveyStore", 1));
  assert.equal(another.survey.at, 6);
  assert(!another.survey.before);
  assert(S.act(another, "surveyStore", 1));
  assert.equal(another.survey.at, at);
  assert.deepEqual(g.s, old);
});
test("Clock scrubbing and single-tower sight are read-only, pause on a charge and rewind after impact", () => {
  const g = city(),
    d = desk(g, Book.site(g.s));
  S.begin(d, -1);
  const u = S.refresh(d),
    r = u.map,
    p = r.positions.at(-1);
  const old = structuredClone(g.s);
  assert(!S.act(d, "surveyAim", B.gate));
  S.tick(d, 0.5);
  assert.equal(u.run.samples[u.index].t, 1);
  S.act(d, "surveyRush");
  const first = u.index;
  assert.equal(first, u.run.charges[0]);
  assert(!u.playing);
  S.tick(d, 15);
  assert.equal(u.index, first);
  S.act(d, "surveyRush");
  assert.equal(u.index, u.run.charges[1]);
  const run = u.run;
  assert(S.act(d, "surveyAim", p.i));
  assert.deepEqual(
    S.sight(u).stations.map((t) => t.i),
    [p.i]
  );
  assert.notEqual(r.stations[0].i, p.i);
  assert(S.act(d, "surveyTower", 1));
  assert.equal(S.sight(u), r);
  assert.equal(u.run, run);
  S.act(d, "surveyPlay");
  S.tick(d, 200);
  assert.equal(u.index, u.run.samples.length - 1);
  S.seek(d, NaN);
  S.seek(d, -1);
  S.seek(d, u.run.samples.length);
  assert(!u.playing);
  assert.equal(u.index, u.run.samples.length - 1);
  S.act(d, "surveyPlay");
  assert.equal(u.index, 0);
  assert(u.playing);
  assert.deepEqual(g.s, old);
});
test("A requested tower overrides automatic coverage only with a paid archer and a supplied post", () => {
  const g = harbor(city),
    s = g.s,
    at = source(g),
    r = Q.plan(s, at);
  const ordered = r.positions.map((p) => p.i),
    post = ordered.at(-1);
  assert.equal(r.stations.length, 1);
  assert.equal(ordered.length, 3);
  assert.deepEqual(W.priority(r, post), [post]);
  assert.equal(W.priority(r, B.gate), null);
  const old = structuredClone(s);
  for (const bad of [
    null,
    {},
    [String(post)],
    [B.gate],
    [post, post],
    [post, ordered[0]],
    [post, -1],
    [1, 2, 3, 4, 5, 6, 7],
  ]) {
    assert(!g.enterRaid(at, 0, 2, bad));
    assert(g.town);
  }
  assert.deepEqual(s, old);
  assert(g.enterRaid(at, 0, 2, [post]));
  assert.deepEqual(g.raid.order, [post]);
  assert.equal(g.raid.stations[0].i, post);
  assert.equal(g.raid.stations[0].id, r.crew[0][0]);
  assert.deepEqual(W.priority(g.raid, post), []);
  g.home();
  assert.equal(Q.plan(s, at).stations[0].i, ordered[0]);
  for (const id of s.bastion.muster.order) G.equip(g, id, 0);
  assert(g.enterRaid(at, 0, 0, [post, ordered[1]]));
  assert.deepEqual(
    g.raid.stations.map((p) => p.i),
    ordered.slice().reverse()
  );
  assert.deepEqual(
    g.raid.stations.map((p) => p.id),
    s.bastion.muster.order.slice(0, 3)
  );
  g.home();
  for (const id of s.bastion.muster.order) G.equip(g, id, 1);
  const q = Q.plan(s, at, [post]);
  assert.deepEqual(q.order, []);
  assert.equal(W.priority(q, post), null);
  assert(!g.enterRaid(at, 0, 0, [post]));
  assert(g.enterRaid(at));
  assert.equal(g.raid.stations.length, 0);
});
