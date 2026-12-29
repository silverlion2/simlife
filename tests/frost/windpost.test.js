"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, hunt, cape, clear, roundTrip, M, P, F } = require("./hunt-fixture");
function complete() {
  const w = cape(),
    { g, s } = w;
  clear(g);
  g.home();
  s.flagstaff.level = 3;
  for (const i of [0, 1]) {
    s.roost.wins[i] = 1;
    s.roost.stars[i] = 3;
    s.roost.score[i] = 5260;
  }
  roundTrip(s);
  return w;
}
test("a first hunt without a single captured pennon can still pay for a first rare after replying", () => {
  const { g, s } = world();
  assert.deepEqual(M.goals(s, 0), [false, false, false]);
  assert(P.choose(s, 0));
  assert(!M.mail(g, 0));
  hunt(g);
  assert(!M.stamp(s));
  s.flagstaff.level = 1;
  assert.deepEqual(M.stamp(s), { marks: 1, cloth: 0 });
  const batch = s.moot.market;
  assert.equal(s.moot.marks, 1);
  assert(M.mail(g, 0));
  assert(!M.mail(g, 0));
  assert.equal(s.moot.marks, 2);
  assert(!M.buy(g, 0, batch));
  s.pennants.cloth++;
  assert(M.buy(g, 0, batch));
  assert.equal(s.moot.marks, 0);
  assert.equal(s.pennants.cloth, 0);
  roundTrip(s);
});
test("retired orders and spent cloth keep delivered replies, and a free route can start from the bird", () => {
  const { g, s } = world();
  s.flagstaff.level = 1;
  hunt(g);
  assert(!M.stamp(s));
  s.pennants.cloth = 1;
  assert(M.stamp(s));
  s.pennants.cloth = 0;
  assert(!M.stamp(s));
  s.roost.wins[0] = 1;
  s.roost.stars[0] = 2;
  s.roost.score[0] = 4303;
  assert(M.mail(g, 0));
  assert(!M.mail(g, 1));
  s.flagstaff.level = 2;
  assert(!M.mail(g, 1));
  hunt(g, { zone: 1 });
  assert.deepEqual(M.stamp(s), { marks: 2, cloth: 2 });
  assert(M.mail(g, 1));
  assert(!M.mail(g, 2));
  roundTrip(s);
});
test("seals are consumed in order at the square, once per career even across a reload", () => {
  const { g, s } = complete();
  const prior = structuredClone(s);
  for (const i of [1, 2, -1, -0.5, NaN, "0", false, 3]) assert(!M.mail(g, i));
  for (const fields of [{ town: false }, { result: "victory" }, { practice: {} }])
    assert(!M.mail(Object.assign({ town: true, s }, fields), 0));
  assert.deepEqual(s, prior);
  assert(M.mail(g, 0));
  const read = F.load(JSON.stringify(s), s.time),
    port = new F.World(read);
  assert(!M.mail(port, 0));
  assert(!M.mail(port, 2));
  assert(M.mail(port, 1));
  const batch = read.moot.market;
  assert(batch);
  const ware = M.quote(read, 0, batch),
    slot = ware.gear.slot === 1 ? 4 : 1;
  const original = M.quote(read, 0, batch, slot);
  assert.equal(original.cloth, ware.cloth + 1);
  assert(M.mail(port, 2));
  assert(!M.mail(port, 2));
  assert.equal(M.stamp(read), null);
  assert.equal(read.moot.marks, prior.moot.marks + 3);
  assert.equal(read.pennants.cloth, prior.pennants.cloth + 2);
  const reduced = M.quote(read, 0, batch, slot);
  assert.deepEqual(reduced, { ...original, cloth: ware.cloth });
  assert.deepEqual(M.quote(read, 0, batch), ware);
  read.pennants.cloth = ware.cloth;
  assert(M.buy(port, 0, batch, slot, true));
  assert.equal(read.pennants.cloth, 0);
  assert.equal(read.moot.marks, prior.moot.marks + 3 - original.marks);
  assert.deepEqual(read.kits.chest.at(-1), original.gear);
  roundTrip(read);
});
test("only available storage is credited and a letter cannot add a second payment later", () => {
  const { g, s } = complete();
  s.moot.marks = M.cap;
  s.pennants.cloth = P.capacity - 1;
  assert.deepEqual(M.stamp(s), { marks: 0, cloth: 0 });
  assert(M.mail(g, 0));
  s.moot.marks--;
  assert.deepEqual(M.stamp(s), { marks: 1, cloth: 1 });
  assert(M.mail(g, 1));
  assert.equal(s.moot.marks, M.cap);
  assert.equal(s.pennants.cloth, P.capacity);
  s.pennants.cloth -= 10;
  assert(!M.mail(g, 1));
  assert.equal(s.pennants.cloth, P.capacity - 10);
});
test("claimed letters need permanent milestones and reject invented claims on import", () => {
  const { g, s } = complete();
  for (const i of [0, 1, 2]) assert(M.mail(g, i));
  roundTrip(s);
  for (const mutate of [
    (b) => (b.moot.letters = 4),
    (b) => (b.moot.letters = -1),
    (b) => (b.moot.letters = 2.2),
    (b) => (b.moot.letters = "3"),
    (b) => (b.moot.marks += 1),
    (b) => (b.flagstaff.level = 2),
    (b) => (b.gale.wins[0] = 0),
    (b) => (b.roost.stars[1] = 2),
    (b) => (b.roost.wins[0] = 0),
    (b) => delete b.moot.letters,
  ]) {
    const saved = structuredClone(s);
    mutate(saved);
    assert.equal(M.valid(saved), false, String(mutate));
  }
  const w = world();
  w.s.moot.letters = 1;
  w.s.flagstaff.level = 1;
  assert.equal(M.valid(w.s), false);
});
