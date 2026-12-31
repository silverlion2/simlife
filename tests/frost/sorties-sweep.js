"use strict";
// Compare the full save after every encounter with the same actions in
// the same order, manually opening each subsequent gate. No headless
// shortcut is permitted to change the drop stream or the expedition clock.
const assert = require("node:assert/strict");
const { run, voyage } = require("./homecoming");
const F = require("../../js/frost/model");
const A = require("../../js/frost/auto-battle");
const S = require("../../js/frost/sorties");
const Arms = require("../../js/frost/arsenal");
const D = require("../../js/frost/fencing");
const K = require("../../js/frost/kits");
const matrix = process.argv.includes("--matrix");
const store = process.argv.includes("--store");
const porter = process.argv.includes("--porter");
let oldMoved = 0;
let moved = 0,
  shipments = 0;
let plans = 0,
  fights = 0,
  leaders = 0,
  legends = 0,
  total = 0,
  kit = 0,
  cases = 0;
const stops = {},
  depth = [0, 0, 0, 0, 0];
function duel(g, hz) {
  const dt = 1 / hz;
  for (let step = 0; step < hz * 145 && !g.result; step++) {
    A.step(g);
    g.step(dt);
    g.advance(g.s.time + dt * 1000);
  }
  assert(g.result);
  assert.equal(
    g.s.fights[0].orders.ms.reduce((a, b) => a + b),
    g.s.fights[0].ms
  );
}
function compare(template, zone, rank, weapon, mode, plan, seed, hz) {
  const make = (auto) => {
    const g = run(seed, structuredClone(template), (e) => {
      if (auto && e === "end") assert(S.finish(g, true));
    });
    Arms.refit(g, 0, weapon, 1);
    assert.equal(D.weapon(g.s), weapon);
    return g;
  };
  const auto = make(true),
    manual = make(false);
  const seek = zone < 3 && seed % 3 !== 0;
  const enter = (g) => {
    assert(g.enter(zone, rank, -1, seek));
    assert(A.start(g, { mode }));
  };
  let prepared = 0;
  if (porter) {
    for (const team of [auto, manual]) team.s.kindling.follow = seek;
    const o = S.offer(auto, zone, rank),
      ticket = S.packing(o);
    const before = manual.s.bag.slice();
    // Independent ranking from the bag. The kit flag wins over score.
    const ordered = before
      .filter((p) => !p.soul && !p.kit && !p.locked && !p.imprint?.hallmark)
      .sort((x, y) => x.tier - y.tier || x.plus - y.plus || x.base - y.base);
    const need = before.length + 10 + zone * 2 - K.carry;
    const ids = ordered.slice(0, need).map((x) => before.indexOf(x));
    assert.equal(ids.length, need);
    assert.deepEqual(ticket.indices, ids);
    assert(S.launchPacked(auto, o, { mode }, plan, ticket));
    assert(K.transfer(manual, false, ids));
    prepared = ids.length;
    oldMoved += prepared;
    assert.equal(S.reserve(auto).free, 10 + zone * 2);
  } else {
    enter(auto);
    assert(S.configure(auto, plan));
  }
  enter(manual);
  if (porter) assert.deepEqual(auto.s, manual.s);
  const state = S.current(auto);
  const acquired = [];
  plans++;
  for (let i = 1; i <= plan.count; i++) {
    if (i > 1) {
      const { room, free } = S.reserve(auto);
      const gap = Math.max(0, room - free);
      assert.equal(state.upcoming.length, gap);
      assert(S.depart(auto, () => true));
      manual.home();
      if (gap) {
        assert(store);
        const eligible = acquired
          .filter((p) => manual.s.bag.includes(p) && !p.locked && !p.kit)
          .slice(0, gap);
        assert.equal(eligible.length, gap);
        assert(
          K.transfer(
            manual,
            false,
            eligible.map((p) => manual.s.bag.indexOf(p))
          )
        );
        moved += gap;
        shipments++;
      }
      assert.equal(state.stored, manual.s.kits.chest.length - template.kits.chest.length - prepared);
      assert(S.reserve(auto).free >= room);
      enter(manual);
    }
    duel(auto, hz);
    duel(manual, hz);
    const s = manual.s;
    assert.deepEqual(auto.s, s);
    assert.deepEqual(auto.summary, manual.summary);
    assert.equal(i, state.rows.length);
    assert.equal(state.rows.at(-1).ms, s.fights[0].ms);
    if (i > 1 || porter) assert(!auto.recycled);
    const restored = F.load(JSON.stringify(s), s.time);
    // Saved coordinates rounded to -0 are represented by 0 in JSON.
    assert.deepEqual(restored.fights, JSON.parse(JSON.stringify(s.fights)));
    assert.deepEqual(restored.stock, s.stock);
    if (porter) {
      assert.deepEqual(restored.kits, s.kits);
      assert.deepEqual(restored.bag, s.bag);
    }
    const hit = manual.trophies.find(
      (p) =>
        plan.quality &&
        p.tier >= plan.quality &&
        (plan.slot === -1 || plan.slot === p.slot) &&
        (s.bag.includes(p) || s.kits.chest.includes(p) || s.equip.includes(p))
    );
    const need = zone < 3 ? 10 + zone * 2 : 1;
    acquired.push(...manual.trophies);
    const must = Math.max(0, s.bag.length + need - K.carry);
    const possible = store
      ? Math.min(
          K.capacity - s.kits.chest.length,
          acquired.filter((p) => !p.locked && !p.kit && s.bag.includes(p)).length
        )
      : 0;
    const stop =
      manual.result !== "victory"
        ? "defeat"
        : hit
          ? "goal"
          : manual.recycled
            ? "recycle"
            : i === plan.count
              ? "quota"
              : must > possible
                ? "room"
                : "";
    assert.equal(state.reason, stop);
    if (hit)
      assert(
        state.match &&
          (state.match.slot === plan.slot || plan.slot === -1) &&
          state.match.tier >= plan.quality
      );
    fights++;
    leaders += manual.result === "victory" ? 1 : 0;
    if (stop) {
      depth[i - 1]++;
      stops[stop] = (stops[stop] || 0) + 1;
      const rows = s.fights.slice(0, i);
      const t = S.totals(state);
      assert.equal(t.wins, rows.filter((x) => x.result === 1).length);
      for (const k of ["ms", "core", "gold", "kills"])
        assert.equal(
          t[k],
          rows.reduce((sum, r) => sum + r[k], 0)
        );
      kit += t.gear;
      legends += t.legends;
      total += s.laps - template.laps;
      assert(!S.depart(auto, () => true));
      cases++;
      return;
    }
    assert.equal(state.phase, "wait");
    // Six seconds of the side-scroll party while looking at the receipt.
    // The ordinary PC time step updates this clock outside the controller.
    for (let step = 1; step <= 60; step++) {
      assert.equal(S.tick(auto, 0.1), step === 60);
      for (const g of [auto, manual]) g.advance(g.s.time + 100);
    }
  }
  assert.fail("Order was not finite");
}
const begin = performance.now();
const veteran = voyage(3, undefined, undefined, true, true);
assert(veteran.town);
veteran.s.saga.aid = false;
if (porter) {
  for (let i = 0; i < 3; i++) {
    assert(veteran.enter(0));
    assert(A.start(veteran));
    duel(veteran, 40);
    assert(!veteran.recycled);
    veteran.home();
  }
  assert.equal(veteran.s.bag.length, 31);
}
for (const [base, zones, ranks] of [
  [porter ? require("./sorties-fixture")(6).s : F.initial(0), [0], [1]],
  [veteran.s, porter ? [0, 1, 2] : [0, 1, 2, 3, 4], matrix ? [1, 2] : [1]],
]) {
  for (const rank of ranks)
    for (const zone of zones) {
      for (const weapon of matrix ? [0, 1, 2, 3, 4, 5, 6] : [0, 4]) {
        for (const mode of matrix ? [0, 1, 2, 3] : [0, 2]) {
          const seed = 1 + (plans % 29);
          const goal = {
            count: seed % 2 ? 3 : 5,
            quality: seed % 2 ? 2 : 3,
            slot: seed % 3 ? plans % 12 : -1,
          };
          for (const p of [{ count: 5, quality: 0, slot: -1 }, goal])
            compare(
              base,
              zone,
              rank,
              weapon,
              mode,
              { ...p, store },
              seed,
              [24, 40, 60, 90, 144][plans % 5]
            );
        }
      }
      console.log("area", zone, "tier", rank, { plans, fights, depth, stops });
    }
}
assert.equal(cases, plans);
console.log(
  JSON.stringify({
    plans,
    fights,
    leaders,
    depth,
    stops,
    store,
    moved,
    oldMoved,
    shipments,
    retained: kit,
    legends,
    expeditions: total,
    ms: Math.round(performance.now() - begin),
  })
);
