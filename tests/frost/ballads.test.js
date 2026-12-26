"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const D = require("../../js/frost/dispatches");
const S = require("../../js/frost/seaway");
const B = require("../../js/frost/ballads");
const Scenic = require("../../js/frost/scenic");

function settle(g, n, offline = false) {
  assert.equal(g.advance(g.s.time + Math.ceil((n - g.s.tick) * g.period * 1000), offline), n);
}
function pilot(s) {
  s.saga.ship = 1;
  s.saga.flag = 3;
  s.pilot.wins.forEach((a) => a.fill(1));
  s.pilot.marks.forEach((a) => a.fill(7));
  s.pilot.proa = 2;
}
function company(rank = 3) {
  const s = F.initial(0);
  s.party = 4;
  s.company.wins.fill(21);
  s.company.rank.fill(rank);
  return s;
}
const line = (n) => Q.lanes.map((_, lane) => lane + 3 * ((n >> lane) & 1));

test("a new player earns the first story through existing play, without a separate claim or save field", () => {
  const s = F.initial(0),
    g = new F.World(s);
  assert.equal(B.threshold, 5);
  const fields = Object.keys(s).sort();
  for (let i = 0; i < 4; i++) assert.equal(B.chapter(s, i), null);
  settle(g, 4);
  assert.equal(B.ready(s, 0), false);
  const live = B.decorate(s, 0, Q.encounter(s, 0));
  assert.equal(live.name, B.books[0].name);
  settle(g, 1);
  const frame = D.frame(D.read(g).latest, 0);
  assert.deepEqual(frame.plan, live);
  assert(B.ready(s, 0));
  const after = JSON.stringify(s);
  const chapter = B.chapter(s, 0);
  assert.equal(chapter.plan.elite, true);
  assert.equal(chapter.state.wakeSignal, null);
  assert.deepEqual(chapter.plan.actors, [0]);
  for (const t of [0, 20, 13, 5, 11, 22]) B.sample(chapter, t);
  assert.equal(JSON.stringify(s), after);
  assert.deepEqual(Object.keys(s).sort(), fields);
  const loaded = F.load(after, s.time);
  assert.deepEqual(loaded, s);
  assert(B.ready(loaded, 0));
  assert.equal(B.ready(loaded, 1), false);
});

test("cosmetic captains preserve every hit, counter, receipt and defeat rule", () => {
  for (let i = 0; i < 4; i++) {
    const s = company();
    for (let n = 0; n < 24; n++) {
      s.laps = n;
      const real = Q.encounter(s, i),
        saved = structuredClone(real);
      const dressed = B.decorate(s, i, real);
      assert.equal(!!dressed.elite, n % 10 === 4);
      if (dressed.elite) {
        const { name, elite, ...rest } = dressed;
        assert.equal(name, B.books[i].name);
        assert.deepEqual({ ...rest, name: real.name }, real);
        assert.equal(B.decorate(s, i, dressed), dressed);
      } else assert.equal(dressed, real);
      assert.deepEqual(real, saved);
    }
    s.laps = 4;
    s.quarry.tier[i] = 4;
    const hunt = H.fight(s, i);
    assert(hunt.hunt);
    assert.equal(B.decorate(s, i, hunt), hunt);
    s.laps = 3;
    Object.assign(s.relics.sites[i], { running: true, level: 2, at: 3, light: 14 });
    const search = R.battle(s, i);
    assert(search.search);
    assert.equal(B.decorate(s, i, search), search);
  }
});

test("offline archive preserves the actual chapter gate, roster, ship fittings and capped storage", () => {
  for (let i = 0; i < 4; i++) {
    const s = F.initial(0),
      g = new F.World(s);
    if (i === 3) s.tide.sailing = true;
    else s.route = i;
    pilot(s);
    s.company.wins[i] = 1;
    s.company.loot[i] = 999999996;
    s.laps = 4;
    const start = structuredClone(s);
    settle(g, 27, true);
    const item = D.read(g).offline;
    s.company.wins.fill(999999999);
    s.pilot.proa = 0;
    s.saga.flag = 0;
    s.pilot.marks[0][0] = 0;
    let total = 0;
    for (let off = 0; off < item.count; off++) {
      const { plan, state, spoils } = D.frame(item, off);
      const point = { ...start, laps: start.laps + off };
      point.company.wins[i] = 1 + off;
      assert.equal(state.company.wins[i], 1 + off);
      assert.deepEqual(plan, B.decorate(point, i, Q.encounter(point, i)));
      assert.equal(!!plan.elite, off === 10 || off === 20);
      const cast = B.cast(state, i, plan);
      assert.deepEqual(cast.wake, { wake: 7, flag: 3, route: i, proa: 2, marks: 63 });
      assert.equal(cast.call, S.calls[i]);
      total += spoils;
    }
    assert.equal(total, item.receipt.spoils[i]);
    assert.equal(total, 3);
  }
});

test("four routes x four orders x eight casts use real voices, legal partners and individual endings", () => {
  const s = company(8);
  pilot(s);
  const original = structuredClone(s);
  const all = new Set();
  for (let i = 0; i < 4; i++)
    for (let f = 0; f < 4; f++)
      for (let n = 0; n < 8; n++) {
        const actors = line(n);
        const chapter = B.chapter(s, i, { formation: f, actors });
        assert(chapter);
        const { plan, state, script } = chapter;
        assert.equal(state.laps, 4);
        assert.equal(F.route(state), i);
        assert.deepEqual(plan.actors, actors);
        assert.deepEqual(plan.orders, Q.orders[f]);
        assert.deepEqual(
          script.slice(1, 4).map((c) => c.id),
          actors,
        );
        for (const c of script) {
          assert(c.who && c.line);
          assert.equal(B.sample(chapter, c.at), c);
          if (c.id !== undefined) assert.equal(c.who, Q.party[c.id].name);
        }
        assert.equal(script.at(-1).line, B.books[i].orders[f][2]);
        assert.equal(script[4].line, B.books[i].orders[f][1]);
        all.add(script.at(-1).line);
        const cast = B.cast(state, i, plan);
        const links = Q.measure(state, i).links;
        assert.equal(cast.pairs.length, links.filter(Boolean).length);
        assert.equal(new Set(cast.pairs.map((a) => a.turn)).size, cast.pairs.length);
        for (const { from, to, turn, at, end, index, name } of cast.pairs) {
          assert(plan.hits.includes(from) && plan.hits.includes(to));
          assert.equal(from.turn, turn);
          assert.equal(to.turn, turn);
          assert(links[index]);
          assert.equal(name, Q.bonds[index].name);
          assert(at <= from.launch && from.at < to.at && to.at <= end);
        }
        const crew = S.crew(state);
        assert.equal(cast.wake.route, i);
        assert.equal(cast.call, crew.call);
        assert.equal(cast.pair, crew.pair);
        assert.equal(cast.pair, actors.includes(S.calls[i].hero));
        const stamp = JSON.stringify(B.sample(chapter, 8.67));
        B.sample(chapter, 22);
        assert.equal(JSON.stringify(B.sample(chapter, 8.67)), stamp);
        state.company.wins[i] = 0;
        state.company.trait[0] = 1;
        state.wakeSignal.flag = 0;
      }
  assert.equal(all.size, 16);
  assert.deepEqual(s, original);
});

test("untrained actors, locked lanes and unknown orders cannot enter the detached cast", () => {
  const s = F.initial(0);
  s.company.wins[0] = 5;
  const original = structuredClone(s);
  for (const args of [
    null,
    {},
    { actors: [], formation: 0 },
    { actors: [3], formation: 0 },
    { actors: [0, 1], formation: 0 },
    { actors: [0], formation: 1 },
    { actors: [1], formation: 0 },
    { actors: [0], formation: NaN },
  ])
    assert.equal(B.chapter(s, 0, args), null);
  for (const route of [-1, 1, 4, NaN, "0"]) assert.equal(B.chapter(s, route), null);
  assert.deepEqual(s, original);
  s.party = 2;
  const two = B.chapter(s, 0);
  assert.deepEqual(two.plan.actors, [0, 1]);
  assert.deepEqual(B.cast(two.state, 0, two.plan).pairs, []);
  s.company.rank[0] = s.company.rank[1] = 2;
  const next = B.chapter(s, 0);
  assert.equal(B.cast(next.state, 0, next.plan).pairs[0].name, "风林");
});

test("clock, physical counter and hit poses remain synchronized on replay or seeking", () => {
  const chapter = B.chapter(company(), 0, { actors: [3, 4, 2], formation: 3 });
  const plan = chapter.plan;
  const cells = new Set();
  let prev = -3;
  const sounds = [];
  for (let k = 0; k <= 2200; k++) {
    const t = k * 0.01;
    B.sample(chapter, t);
    const p = Scenic.beat(chapter.state.tick);
    assert(p >= prev);
    const last = plan.hits.filter((h) => h.at <= p).at(-1);
    const cell = B.posture(plan, p, t, last, last ? p - last.at : 1);
    assert(Number.isInteger(cell) && cell >= 0 && cell < 24);
    cells.add(cell);
    const sound = B.sound(plan, prev, p);
    if (sound) sounds.push(sound);
    prev = p;
  }
  assert.equal(chapter.state.tick, 1);
  assert.equal(cells.size, 24);
  assert.equal(sounds.filter((a) => a.id >= 0).length, plan.hits.length);
  assert.equal(sounds.filter((a) => a.id === -2).length, plan.hits.filter((h) => h.id === 4).length);
  assert.equal(sounds.filter((a) => a.id === -1).length, plan.counters.length);
  assert.equal(sounds.filter((a) => a.finish).length, 1);
  assert.equal(B.sound(plan, 2.86, 0.36), null);
  assert.equal(B.sound(plan, 0.3, 3), null);
  for (const at of plan.counters) assert.equal(B.posture(plan, at, 4, null, 1), 11);
  assert.equal(B.posture(plan, 0.38, 1, plan.hits[0], 0.04), 16);
  assert.equal(B.posture(plan, 4.1, 1, plan.hits.at(-1), 0.392), 23);
  B.sample(chapter, Infinity);
  assert.equal(chapter.state.tick, 0);
});

test("all 96 independently baked silhouettes ship in four transparent WebP strips", () => {
  for (let i = 0; i < 4; i++) {
    const data = fs.readFileSync(require.resolve("../../assets/frost/ballad" + i + ".webp"));
    assert.equal(data.toString("ascii", 8, 16), "WEBPVP8X");
    assert(data[20] & 16);
    assert.equal(data.readUIntLE(24, 3) + 1, 432 * 6);
    assert.equal(data.readUIntLE(27, 3) + 1, 320 * 4);
  }
});
