"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const D = require("../../js/frost/dispatches");
const B = require("../../js/frost/ballads");
const W = require("../../js/frost/wayside");
const arrange = (s, i, plan = Q.encounter(s, i)) => W.arrange(s, i, plan, B.cast(s, i, plan));
function settle(g, n, away = false) {
  assert.equal(g.advance(g.s.time + Math.ceil((n - g.s.tick) * g.period * 1000), away), n);
}
test("route orders are a reversible preference compatible with a first-trip or pre-atlas city", () => {
  const s = F.initial(0);
  const original = JSON.stringify(s);
  assert.equal(Object.hasOwn(s.company, "drill"), false);
  const menu = W.menu(s);
  assert.equal((menu.match(/aria-pressed="true"/g) || []).length, 1);
  assert.match(menu, /收益不变/);
  assert.equal(arrange(s, 0).main.id, 0);
  for (const mode of [0, -1, 3, 2.5, NaN, Infinity, "1", false, null, {}, []]) {
    assert.equal(W.change(s, mode), false);
    assert.equal(JSON.stringify(s), original);
    const invalid = structuredClone(s);
    invalid.company.drill = mode;
    assert(!Q.valid(invalid));
    assert.throws(() => F.load(JSON.stringify(invalid), s.time));
  }
  for (const mode of [1, 2, 0]) {
    assert(W.change(s, mode));
    assert(!W.change(s, mode));
    assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
    if (mode) assert.equal(arrange(s, 0).mode, mode);
  }
  assert.equal(JSON.stringify(s), original);
});

test("live battles, the eight-hour cap, full storage and wear are unchanged under either order", () => {
  for (let i = 0; i < 4; i++)
    for (const capacity of [0, 999999994]) {
      const g = new F.World(F.initial(0));
      g.setRoute(i);
      if (capacity) {
        g.s.stock.fill(capacity);
        g.s.company.loot.fill(capacity);
        g.s.tide.glass = capacity;
      }
      const paths = [g, new F.World(structuredClone(g.s)), new F.World(structuredClone(g.s))];
      for (const [mode, r] of paths.entries()) W.change(r.s, mode);
      for (const r of paths) settle(r, 7);
      const reference = D.read(g).latest;
      for (const [mode, r] of paths.entries()) {
        const batch = D.read(r).latest;
        assert.deepEqual(batch.receipt, reference.receipt);
        const compare = D.frame(batch, 2);
        const event = arrange(compare.state, i, compare.plan);
        assert.equal(compare.state.company.drill, mode || undefined);
        if (mode) assert.equal(event.mode, mode);
        W.change(r.s, mode === 1 ? 2 : 1);
        const replay = D.frame(batch, 2);
        assert.deepEqual(arrange(replay.state, i, replay.plan), event);
        assert.deepEqual(replay.plan, D.frame(reference, 2).plan);
        W.change(r.s, mode);
      }
      for (const r of paths) r.advance(r.s.time + 9 * 3600000, true);
      for (const r of paths) {
        assert.deepEqual(D.read(r).offline.receipt, D.read(g).offline.receipt);
        W.change(r.s, 0);
        assert.deepEqual(r.s, g.s);
      }
    }
});

test("all twelve named passengers lead with their own kit and a distinct partner from the same road", () => {
  const unique = new Set();
  for (const [i, road] of W.roads.entries()) {
    for (const [variant, name] of road.roles.entries()) {
      const captain = W.row({ i, variant });
      const friend = W.row({ i, variant }, 1);
      assert.equal(W.passengers[captain], name);
      assert(!unique.has(captain));
      unique.add(captain);
      assert(road.roles.includes(W.passengers[friend]) && friend !== captain);
    }
  }
  assert.equal(unique.size, 12);
  assert.equal(unique.size, W.passengers.length);
});

test("the 192 local poses and 32 physical obstacles share one transparent sheet", () => {
  const file = fs.readFileSync(require.resolve("../../assets/frost/escorts.webp"));
  assert.equal(file.toString("ascii", 8, 16), "WEBPVP8X");
  assert(file[20] & 16);
  assert.equal(file.readUIntLE(24, 3) + 1, 204 * 16);
  assert.equal(file.readUIntLE(27, 3) + 1, 256 * (W.passengers.length + 2));
});

test("each escort lands on the same ground, carries a lit lamp and leaves a clear atlas gutter", async () => {
  const { data, info } = await require("sharp")(require.resolve("../../assets/frost/escorts.webp"))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < W.passengers.length + 2; i++) {
    for (let f = 0; f < 16; f++) {
      let foot = 0,
        occupied = 0,
        bright = 0,
        edge = 0;
      for (let y = 0; y < 256; y++) {
        let k = ((256 * i + y) * info.width + f * 204) * 4;
        for (let x = 0; x < 204; x++, k += 4) {
          if (data[k + 3] && (!x || !y || x === 203 || y === 255)) edge++;
          if (data[k + 3] <= 104) continue;
          occupied++;
          foot = y;
          if (y > 100 && data[k] > 235 && data[k + 1] > 182 && data[k + 2] > 69) bright++;
        }
      }
      const code = (W.passengers[i] || "cargo") + " frame " + f;
      assert(edge === 0 && occupied > 7200, code + " spills or missing surface");
      if (i < W.passengers.length) {
        assert(Math.abs(foot - 232) <= 2, code + " floats above ground");
        assert(bright >= 136, code + " lost lamp");
      }
    }
  }
});

test("no foreground incident replaces a captain, quarry or active relic section", () => {
  for (let i = 0; i < 4; i++) {
    const s = F.initial(0);
    s.laps = 4;
    assert.equal(arrange(s, i), null);
    s.quarry.tier[i] = 2;
    const hunt = H.fight(s, i);
    assert(hunt.hunt);
    assert.equal(arrange(s, i, hunt), null);
    s.laps = 2;
    Object.assign(s.relics.sites[i], { running: true, level: 2, at: 3, light: 31 });
    const search = R.battle(s, i);
    assert(search.search);
    assert.equal(arrange(s, i, search), null);
  }
});

test("four-episode incidents use actual attackers and formations through the twelve story arcs", () => {
  const s = F.initial(0);
  s.party = 4;
  s.company.rank.fill(6);
  s.company.wins.fill(14);
  const titles = new Set(),
    pairs = new Set(),
    solo = new Set(),
    automatic = new Set();
  for (let i = 0; i < 4; i++) {
    for (let formation = 0; formation < 4; formation++)
      for (let roster = 0; roster < 8; roster++) {
        s.company.formation = formation;
        s.company.active = [0, 1, 2].map((k) => k + 3 * ((roster >> k) & 1));
        const episodes = new Set();
        for (let n = 0; n < 15; n++) {
          if (n % 5 === 4) continue;
          s.laps = n;
          const plan = Q.encounter(s, i),
            cast = B.cast(s, i, plan);
          const { health, hits } = plan;
          for (const mode of [0, 1, 2]) {
            W.change(s, mode);
            const e = W.arrange(s, i, plan, cast);
            assert(e);
            assert.equal(e.act, n % 5);
            assert.equal(e.escort, e.act < 2 ? 1 : 2);
            assert.equal(e.at, e.main.at);
            assert(plan.hits.includes(e.main));
            assert(plan.actors.includes(e.main.id));
            assert(e.skill.length && e.line.length <= 16 && e.detail.length <= 14);
            assert.equal(plan.hits, hits);
            assert.equal(plan.health, health);
            assert.equal(e.cover, e.mode === 2);
            if (mode) assert.equal(e.mode, mode);
            else automatic.add(e.mode);
            if (e.pair) {
              pairs.add(e.pair.index);
              assert(cast.pairs.includes(e.pair));
              assert(Q.bonds[e.pair.index].pair.every((id) => plan.actors.includes(id)));
              assert.equal(e.main, e.pair.to);
            } else solo.add(e.main.id);
            titles.add(e.title);
            episodes.add(e.title + "·" + e.act);
          }
        }
        assert.equal(episodes.size, 12);
      }
  }
  assert.equal(titles.size, 12);
  assert.equal(pairs.size, Q.bonds.length);
  assert.equal(solo.size, Q.party.length);
  assert.equal(automatic.size, 2);
});

test("the chain, intercept, recoil and evacuation use the hit clock and support arbitrary seeks", () => {
  const s = F.initial(0),
    front = 540,
    enemy = 719;
  s.party = 4;
  s.company.rank.fill(4);
  for (let i = 0; i < 4; i++)
    for (let n = 0; n < 15; n++) {
      if (n % 5 === 4) continue;
      s.laps = n;
      for (const mode of [1, 2]) {
        W.change(s, mode);
        const event = arrange(s, i);
        const sample = (d) => W.sample(event, event.at + d, front, enemy, [402, 356, 373, 362][i]);
        const block = sample(event.cover ? 0 : -0.288),
          strike = sample(0);
        assert(Math.abs(block.x - block.tx) < 0.0001 && Math.abs(block.y - block.ty) < 0.0001);
        assert(Math.abs(strike.x - (event.cover ? block.tx : enemy)) < 0.0001);
        assert.equal(strike.impulse, 0);
        assert.equal(sample(0.31).impulse > 0, !event.cover);
        assert.equal(strike.ward > 0, event.cover);
        for (let rider = 0; rider < event.escort; rider++) {
          const crossing = W.runner(event, strike, rider);
          assert(event.cover ? crossing.x < front : crossing.x > enemy);
          const gone = W.runner(event, sample(2.1), rider);
          assert(event.cover ? gone.x < 0 : gone.x > 1200);
        }
        for (let j = -48; j <= 62; j++) {
          const frame = sample(j / 28);
          assert(Object.values(frame).every(Number.isFinite));
          for (let k = 0; k < event.escort; k++) {
            const runner = W.runner(event, frame, k);
            assert(Object.values(runner).every(Number.isFinite));
          }
        }
        assert.deepEqual(sample(0), strike);
      }
    }
});
