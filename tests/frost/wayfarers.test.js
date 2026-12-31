"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const O = require("../../js/frost/outlands");
const W = require("../../js/frost/wayfarers");
const R = require("../../js/frost/reach");
const roundTrip = (s) => F.load(JSON.stringify(s), s.time);

function world(s = F.initial(0)) {
  const g = new F.World(
    s,
    () => {},
    () => 0.357,
  );
  assert(g.roam());
  return g;
}
function talk(g, id) {
  const p = W.list(g)[id];
  assert(O.travel(g, { type: "npc", id }));
  for (let i = 0; i < 1200 && R.gap(p, g.h) > 3.15; i++) g.step(0.025);
  assert(R.gap(p, g.h) <= 3.15, p.name);
  const v = O.spot(g);
  assert.equal(v.id, id);
  assert.equal(v.npc, true);
  const reply = O.interact(g, v);
  return reply.text;
}

test("old saves get two road clocks, but damaged orders, off-road phases and unearned receipts are rejected", () => {
  const s = F.initial(0);
  delete s.wayfarers;
  const loaded = roundTrip(s);
  assert.deepEqual(loaded.wayfarers, W.initial());
  for (const odd of [
    { v: 2 },
    { trips: -1 },
    { order: 0.5 },
    { order: 5 },
    { watch: [10] },
    { watch: [0, null] },
    { watch: [1e6, 1] },
    { watch: [2, 3, 4] },
    { watch: [-1, 2] },
    { trips: 1e9, order: 1 },
    { gear: [] },
  ]) {
    const altered = { ...loaded, wayfarers: { ...W.initial(), ...odd } };
    assert(!W.valid(altered));
    assert.throws(() => roundTrip(altered));
  }
});

for (const start of [0, 1]) {
  test(
    "a fresh hero can intercept both moving traders, starting on the " + (start ? "east" : "west") + " road",
    () => {
      const g = world();
      const old = g.s.stock.slice(),
        inventory = structuredClone(g.s.bag);
      assert.match(W.note(g), /温樵得木材 12.*白檀得铁矿 8/);
      assert.match(talk(g, start), start ? /铜灯芯/ : /松脂/);
      assert.equal(g.s.wayfarers.order, start + 1);
      assert.match(W.note(g), start ? /铁矿 8、符文 1、金币 16/ : /木材 12、符文 1、金币 16/);
      assert.equal(W.target(g).id, 1 - start);
      assert.match(talk(g, 1 - start), /晚榆/);
      assert.equal(W.target(g).id, 2);
      assert.deepEqual(g.s.stock, old);
      const reply = talk(g, 2);
      assert.match(reply, /灯|铜管/);
      assert.match(reply, start ? /铁矿 \+8/ : /木材 \+12/);
      assert.deepEqual(g.s.bag, inventory);
      const payment = start ? [0, 8, 1, 0, 16] : [12, 0, 1, 0, 16];
      assert.deepEqual(
        g.s.stock,
        old.map((n, i) => n + payment[i]),
      );
      assert.equal(g.s.wayfarers.trips, 1);
      assert.equal(g.s.wayfarers.order, 0);
      assert.match(W.note(g), /听潮/);
      assert.deepEqual(roundTrip(g.s), g.s);
    },
  );
}

test("traders wait for visitors and resume; a save, a return or a stale conversation cannot duplicate parcels", () => {
  const g = world(),
    p = W.list(g)[0];
  const snapshot = structuredClone(g.s);
  assert.equal(W.interact(g, 2), "");
  assert.equal(W.interact(g, 3), "");
  assert.equal(W.interact(g, 0.1), "");
  assert.deepEqual(g.s, snapshot);
  assert.match(talk(g, 2), /松脂/);
  assert.equal(g.s.wayfarers.order, 0);
  talk(g, 0);
  for (let i = 0; i < 20; i++) W.step(g, 0.05);
  const stopped = { x: p.x, z: p.z };
  for (let i = 0; i < 75; i++) W.step(g, 0.05);
  assert.equal(R.gap(p, stopped), 0);
  const order = structuredClone(g.s.wayfarers);
  assert.match(W.interact(g, 0), /已经/);
  assert.deepEqual(g.s.wayfarers, order);
  assert.equal(W.interact(g, 2), "");
  g.home();
  assert.equal(W.target(g), null);
  assert.deepEqual(W.list(g), []);
  const loaded = world(roundTrip(g.s));
  const trader = W.list(loaded)[0];
  assert(R.gap(trader, stopped) < 0.0003);
  assert.equal(W.target(loaded).id, 1);
  talk(loaded, 1);
  assert(R.gap(trader, stopped) > 1);
  const restored = world(roundTrip(loaded.s));
  assert.equal(W.target(restored).id, 2);
  talk(restored, 2);
  const now = structuredClone(restored.s);
  W.interact(restored, 2);
  assert.deepEqual(restored.s, now);
  assert.equal(W.target(restored).id < 2, true);
});

test("a completed road lamp stays lit, repeat jobs change cargo and report only what fits at home", () => {
  const g = world(),
    start = g.s.stock.slice();
  const npc = (id) => {
    const p = W.list(g)[id];
    g.h.x = p.x;
    g.h.z = p.z;
    return W.interact(g, id);
  };
  const names = [];
  for (let j = 0; j < 7; j++) {
    names.push(W.note(g).split(" · ")[0]);
    const first = j % 2;
    assert.match(W.prompt(g, first), /接过/);
    npc(first);
    assert.match(W.prompt(g, first), /问路/);
    npc(1 - first);
    assert.match(W.prompt(g, 2), j ? /交付/ : /点亮/);
    const text = npc(2);
    assert.match(text, j < 3 ? /金币 \+16/ : /金币 \+9/);
    assert.equal(g.s.wayfarers.trips, j + 1);
  }
  assert.deepEqual(names, ["野灯", "听潮", "归巢", "早市", "补辙", "迎雪", "早市"]);
  assert.equal(g.s.stock[2] - start[2], 3);
  npc(0);
  npc(1);
  g.s.stock = [999999998, 999999999, 999999999, 999999999, 999999999];
  const text = npc(2);
  assert.match(text, /木材 \+1/);
  assert.doesNotMatch(text, /金币/);
  assert.equal(g.s.stock[0], 999999999);
  npc(0);
  npc(1);
  assert.match(npc(2), /仓库已满/);
  assert.equal(g.s.wayfarers.trips, 9);
  assert.deepEqual(roundTrip(g.s), g.s);
});

test("both complete circuits clear forests and rivers with room for the wheels, donkey and walking merchant", () => {
  const g = world();
  const laps = [0, 0],
    bridge = [false, false];
  // Keeping the visitor in the port leaves both paths unobstructed.
  for (let frame = 0; frame < 2000; frame++) {
    const watch = g.s.wayfarers.watch.slice();
    W.step(g, 0.1);
    for (const p of W.list(g)) {
      if (!p.haul) continue;
      const { x, z, yaw } = p.haul,
        dx = Math.sin(yaw),
        dz = Math.cos(yaw);
      assert(p.speed < 1.8);
      if (g.s.wayfarers.watch[p.id] < watch[p.id]) laps[p.id]++;
      bridge[p.id] ||= R.water(x, z) < -1;
      assert(R.free(p.x, p.z, 0.42), p.name);
      for (const [side, advance] of [
        [-0.44, 0],
        [0.44, 0],
        [0, 1.52],
        [0, -0.38],
      ]) {
        assert(R.free(x + dz * side + dx * advance, z + dz * advance - dx * side, 0.42));
      }
    }
  }
  assert(laps.every((n) => n >= 1));
  assert(bridge.every(Boolean));
  assert(W.valid(g.s));
});
