"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { F, J, M, G, B, P, cape, clear, hunt, world, roundTrip } = require("./hunt-fixture");
const R = require("../../js/frost/rival");
const T = require("../../js/frost/pacesetter");

function chapter(g, frames = 10) {
  for (let i = 0; i < frames; i++) g.step(0.025);
  clear(g);
}
function advance(g, frames) {
  chapter(g, frames);
  assert(M.choose(g, g.moot.draft[2], g.moot.revision));
}
function course(g, zone = 0, standard = 0, hard = false) {
  assert(g.enterMoot(zone, 1, standard, hard));
  assert(B.cast(g));
  advance(g, 25);
  advance(g, 40);
  chapter(g, 30);
  const record = g.s.fights[0];
  assert.equal(record.result, 1);
  g.home();
  return record;
}
test("a personal race follows the chosen hunt and difficulty but uses current equipment, orders and new loot rolls", () => {
  const { g, s } = world();
  course(g, 0);
  const r = course(g, 0, 2, true);
  assert(P.choose(s, 1));
  assert(g.forge(0));
  const kit = g.attributes.attack;
  const parcel = s.moot.market;
  const before = structuredClone(r);
  assert(R.start(g, r));
  assert.equal(g.attributes.attack, kit);
  assert.deepEqual([g.zone, g.rank, g.moot.standard, g.moot.hard, g.moot.order], [0, 1, 2, true, 1]);
  assert.notEqual(g.moot.seed, parcel.seed);
  assert.equal(s.moot.market, parcel);
  const c = R.board(g);
  assert.deepEqual(c.splits, [null, null, null]);
  assert.equal(c.target, 650);
  assert(!R.start(g, r));
  assert(!R.retry(g));
  assert(B.cast(g));
  chapter(g, 21);
  assert.equal(R.board(g).splits[0], -100);
  const hold = R.board(g);
  for (let i = 0; i < 12; i++) g.step(0.025);
  assert.deepEqual(R.board(g), hold);
  assert(M.choose(g, g.moot.draft[1], g.moot.revision));
  assert.equal(R.board(g).last, -100);
  advance(g, 53);
  assert.equal(R.board(g).last, 225);
  chapter(g, 29);
  assert.deepEqual(R.board(g).splits, [-100, 225, 200]);
  assert.notEqual(s.moot.market, parcel);
  assert.equal(s.fights[1], r);
  assert.deepEqual(r, before);
  assert(!("rival" in s.fights[0]));
  assert.equal(R.reference(s, 0, 2), r);
  roundTrip(s);
  g.home();
  assert.equal(R.board(g), null);
});
test("viewing and hiding the other knight never rolls damage, spawns an actor or changes a single reward", () => {
  const original = world(),
    record = course(original.g);
  const go = (race) => {
    let seed = 44391,
      draws = 0;
    const s = F.load(JSON.stringify(original.s), 0),
      g = new F.World(
        s,
        () => {},
        () => {
          draws++;
          return (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
        }
      );
    const before = s.fights[0];
    assert.deepEqual(before, record);
    assert(race ? R.start(g, before) : g.enterMoot(0, 1, 0));
    const counts = [];
    for (let j = 0; j < 3; j++) {
      B.cast(g);
      for (let i = 0; i < 55; i++) {
        if (race) {
          const b = R.board(g),
            r = g.moot.rival;
          r.hide = i % 2 === 0;
          const p = T.at(r.line, b.ms);
          assert(Number.isFinite(p.x + p.z + p.angle + p.speed));
        }
        counts.push(g.enemies.length);
        g.step(0.025);
      }
      clear(g);
      if (j < 2) assert(M.choose(g, g.moot.draft[j], g.moot.revision));
    }
    assert.equal(g.result, "victory");
    return { s, counts, draws };
  };
  assert.deepEqual(go(true), go(false));
});
test("a previous defeat is a route to improve, never displayed as a winning time", () => {
  const { g, s } = world();
  assert(g.enterMoot(0, 1, 1));
  advance(g, 4);
  g.h.inv = 0;
  g.hurt(g.h.hp * 10);
  assert.equal(g.result, "defeat");
  const failed = s.fights[0];
  g.home();
  assert(R.start(g, failed));
  assert(R.board(g).lost);
  advance(g, 9);
  assert(R.board(g).expired && R.board(g).target === -1);
  advance(g, 22);
  chapter(g, 12);
  assert.equal(g.result, "victory");
  assert.deepEqual(R.board(g).splits, [125, null, null]);
  roundTrip(s);
});
test("the sixth route survives in memory across retries until the player chooses to go home", () => {
  const { g, s } = world();
  const oldest = course(g);
  for (let i = 0; i < 5; i++) course(g, 0, i % 3);
  assert.equal(s.fights.at(-1), oldest);
  assert(R.start(g, oldest));
  const first = g.moot.rival.line;
  for (let i = 0; i < 4; i++) {
    g.step(0.025);
    g.h.inv = 0;
    g.hurt(g.h.hp * 4);
    assert(!s.fights.includes(oldest));
    assert.equal(g.result, "defeat");
    assert(R.retry(g));
    assert.equal(g.moot.rival.line, first);
  }
  g.home();
  assert(!R.start(g, oldest));
  assert.equal(s.fights.length, 6);
  roundTrip(s);
});
test("the ray race replays the chosen arts but reads the newly equipped weave, even when a burst skipped a phase", () => {
  const { g, s, picks } = cape({ rank: 3, standard: 2 });
  chapter(g, 9);
  g.home();
  const r = s.fights[0];
  assert.equal(r.mode, 14);
  assert(G.toggle(g, 2));
  assert(R.start(g, r));
  assert(g.moot.lace);
  assert.deepEqual(g.moot.learned, picks);
  assert.deepEqual(T.read(r).ends, [-1, -1, 250]);
  g.step(0.025);
  assert(R.board(g).lastStage);
  g.intro = 0;
  g.gale.owner.hp *= 0.35;
  g.step(0.025);
  assert.equal(g.gale.phase, 1);
  chapter(g, 4);
  assert.deepEqual(R.board(g).splits, [null, null, -75]);
  assert(R.retry(g));
  assert(g.moot.lace);
  assert.deepEqual(g.moot.learned, picks);
  roundTrip(s);
});
test("unavailable or legacy receipts can never arm a race or consume a campaign draw", () => {
  const { s, g, calls } = world();
  const r = course(g);
  const b = structuredClone(s),
    n = calls();
  assert(!R.start(g, null));
  assert(!R.start(g, structuredClone(r)));
  assert.equal(R.reference(s, 3), null);
  assert.equal(R.reference(s, 0), null);
  assert.deepEqual(s, b);
  const pace = r.pace;
  delete r.pace;
  assert(J.valid([r]));
  assert(!R.start(g, r));
  roundTrip(s);
  r.pace = { ...pace, track: "?" };
  assert(!R.start(g, r));
  r.pace = pace;
  assert.equal(n, calls());
  assert(g.town);
  assert.deepEqual(s, b);
});
test("six packed trails in a mature city still transfer with every inventory and storage slot occupied", () => {
  const g = require("./metropolis").metropolis(),
    s = g.s;
  const A = require("../../js/frost/arsenal"),
    K = require("../../js/frost/kits");
  const vault = require("../../js/frost/vault")(F, "rival-transfer", false);
  g.home();
  // Force the route to its byte limit on every outing. Use the
  // campaign's ordinary end, storage and portable export paths.
  for (let j = 0; j < 6; j++) {
    assert(g.enterMoot(j % 3, 1, (j + 1) % 3));
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 920; i++) {
        const a = i / 55 + j * 0.32;
        g.h.x = Math.sin(a) * 6;
        g.h.z = Math.cos(a) * 6;
        g.h.angle = a + Math.PI / 2;
        g.time += 0.05;
        if (i % 120 === 0) B.cast(g);
        B.tick(g, 0.05);
        J.mark(g);
      }
      clear(g);
      if (k < 2) assert(M.choose(g, g.moot.draft[k], g.moot.revision));
    }
    g.home();
  }
  assert.equal(s.fights.length, J.limit);
  assert(g.enter(4));
  for (const [store, max] of [
    [s.bag, K.carry],
    [s.kits.chest, K.capacity],
  ]) {
    while (store.length < max) {
      const i = store.length,
        slot = i % A.slots.length;
      const gear = g.roll({ ...A.blank(slot), tier: 3, plus: 20, base: 3100 + i, locked: true }, true);
      Object.assign(gear.imprint, { holes: 3, stones: [1, 2, 3], forged: true, polish: i % 5 });
      assert(A.validItem(gear));
      store.push(gear);
    }
    assert.equal(store.length, max);
  }
  g.home();
  const packet = vault.pack(s),
    n = Buffer.byteLength(packet);
  const sizes = s.fights.map((r) => Buffer.byteLength(JSON.stringify(r.pace)));
  console.log(
    "route receipt bytes",
    sizes,
    "portable bytes",
    n,
    "of",
    vault.maxBytes,
    "bag",
    s.bag.length,
    "chest",
    s.kits.chest.length
  );
  assert(sizes.every((x) => x > 1450 && x <= 1600));
  assert(n <= vault.maxBytes);
  assert.deepEqual(vault.read(packet, s.time), s);
});
