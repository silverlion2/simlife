"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = C.wheel;
const D = require("../../js/frost/fencing");
const I = require("../../js/frost/itinerary");
const { run } = require("./homecoming");
const { workshop, wins } = require("./tidewheel-run");
const restore = (s) => F.load(JSON.stringify(s), s.time);
function first(double = false) {
  const g = run();
  assert(C.found(g));
  wins(g, 0, 3);
  assert(C.commissionWheel(g, 0, 0));
  if (double) {
    wins(g, 1, 3);
    assert(C.commissionWheel(g, 1, 0));
  }
  return g;
}

test("no silent grants or migration costs, even for a market opened before watermills", () => {
  const g = run(), s = g.s;
  delete s.civic.wheel;
  assert(!C.commissionWheel(g, 0, 0));
  assert(C.found(g));
  assert.deepEqual(restore(s), s);
  assert(!C.commissionWheel(g, 0, 0));
  wins(g, 0, 3);
  const before = structuredClone(s);
  const q = W.quote(s, C.roster(s), 0);
  assert(q.ready);
  assert.deepEqual(s, before);
  s.civic.goods[0] = 0;
  assert(!C.commissionWheel(g, 0, 0), "a stale estimate cannot spend unavailable grain");
  assert.deepEqual(s.stock, before.stock);
  s.civic.goods[0] = before.civic.goods[0];
  assert(C.commissionWheel(g, 0, 0));
  assert.equal(s.level, 1);
  assert.equal(s.stock[3], 0);
  assert.deepEqual(s.stock, before.stock.map((x, i) => x - q.charge.cost[i]));
  assert.equal(s.company.loot[0], before.company.loot[0] - 3);
  assert.equal(s.civic.goods[0], before.civic.goods[0] - 1);
  assert.deepEqual(s.equip, before.equip);
  assert.equal(W.total(s.civic.wheel), 0);
  const now = structuredClone(s);
  for (const i of [-1, 4, 1.25, NaN, Infinity, "0", undefined]) {
    assert(!C.commissionWheel(g, i, 0));
    assert(!W.arm(g, i));
    assert(!W.couple(g, i, -1));
    assert(!C.openWheel(g, i, 1));
    W.turn(s, C.roster(s), i, 5);
  }
  assert(!C.commissionWheel(g, 0, 0), "duplicate click");
  assert(!C.commissionWheel(g, 0, 1), "need a bakery, materials, soul and friendship");
  assert.deepEqual(s, now);
  assert.deepEqual(restore(s), now);
});

test("one selected route or two interlocked routes, conserving the original work on every switch", () => {
  const g = first(true), s = g.s, w = s.civic.wheel;
  wins(g, 1, 1);
  assert.deepEqual(w.turns, [0, 0, 0, 0]);
  wins(g, 0, 1);
  assert.deepEqual(w.turns, [12, 0, 0, 0]);
  assert(W.couple(g, 0, 1));
  for (const i of [0, 1, 2, 3]) wins(g, i, 1);
  assert.deepEqual(w.turns, [26, 10, 0, 0]);
  assert(!W.couple(g, 1, 1));
  assert(!W.couple(g, 0, 3));
  assert(W.couple(g, 1, 0));
  wins(g, 1, 1);
  assert.deepEqual(w.turns, [31, 17, 0, 0]);
  assert(W.couple(g, 1, -1));
  wins(g, 0, 1);
  wins(g, 1, 1);
  assert.deepEqual(w.turns, [31, 29, 0, 0]);
  assert.deepEqual(restore(s), s);
});

test("forecast, signed detours, paused company and eight hours away obey the same civic boundary", () => {
  const g = first(true), s = g.s;
  assert(W.couple(g, 1, 0));
  assert(I.sign(g, 1, [[0, 3], [2, 2]]));
  const before = structuredClone(s), expected = C.outlook(s, F.route(s), 8);
  const sim = C.sequence(s);
  sim.arrive(0, 3);
  sim.arrive(2, 2);
  sim.arrive(1, 3);
  assert.deepEqual(expected.next.civic, sim.next.civic);
  assert.deepEqual(expected.next.civic.wheel.turns, [30, 42, 0, 0]);
  assert.deepEqual(C.forecast(s, 0, 2).next.civic.wheel.turns, [10, 14, 0, 0]);
  assert.deepEqual(s, before, "no copy is allowed to turn the live gears");
  const b = run(2, restore(s));
  for (let j = 0; j < 8; j++) assert.equal(b.advance(b.s.time + 10000), 1);
  assert.equal(g.advance(140000, true), 8);
  assert.deepEqual(s.civic, expected.next.civic);
  assert.deepEqual(s.civic, b.s.civic);
  s.paused = true;
  assert.equal(g.advance(s.time + 5e6, true), 0);
  assert.deepEqual(s.civic, b.s.civic);
  s.paused = false;
  g.advance(s.time + 9 * 3600000, true);
  assert.deepEqual(s.civic.wheel.turns, [120, 120, 0, 0]);
  assert.deepEqual(restore(s), s);
});

test("capacity and a fresh quote protect city cargo, including a fractional crate and excess warehouse stock", () => {
  const g = first(), s = g.s, c = s.civic, w = c.wheel;
  wins(g, 0, 7);
  assert.equal(w.turns[0], 84);
  assert.equal(W.total(w), 1);
  c.goods[1] = C.room(s) - 1;
  const before = structuredClone(s);
  for (const n of [0, -1, 1, 2, 0.2, "1", NaN, Infinity]) assert(!C.openWheel(g, 0, n));
  assert.deepEqual(s, before);
  c.goods[1]--;
  assert(C.openWheel(g, 0, 1));
  assert.equal(c.goods[1], C.room(s));
  assert.equal(w.turns[0], 24);
  assert(!C.openWheel(g, 0, 1));
  wins(g, 0, 100);
  assert.equal(w.turns[0], 120);
  c.goods[1] = 1;
  assert(C.openWheel(g, 0, 2));
  assert.equal(c.goods[1], 5);
  assert.equal(w.turns[0], 0);
});

let campaign;
function town(emit) {
  if (!campaign) campaign = workshop().s;
  return run(3, restore(campaign), emit);
}
test("a real voyage, completed personal stories and a staffed shop change the mill on the next shipment", () => {
  const g = town(), s = g.s, w = s.civic.wheel;
  assert.deepEqual(w.levels, [3, 2, 3, 3]);
  assert.deepEqual(s.neighbors.rank, [1, 2, 0, 0, 2, 2]);
  assert(s.civic.last.happy);
  assert.deepEqual(W.drive(s, C.roster(s)).map((a) => a.rate), [9, 7]);
  const [mill, loom] = [w.turns[0], w.turns[2]];
  assert(C.staff(g, 9, 0));
  wins(g, 2, 1);
  assert.equal(w.turns[2], loom, "shutting down the loom also disengages its drive");
  assert.equal(w.turns[0], mill + 7);
  assert(C.staff(g, 9, 1));
  assert(g.relocate(9, 8));
  wins(g, 0, 1);
  assert(w.turns[2] > loom);
  const current = w.turns[2];
  assert(g.remove(s.buildings.find((b) => b.type === 12)));
  wins(g, 0, 1);
  assert.equal(w.turns[2], current);
  assert.deepEqual(restore(s), s);
  assert(C.openWheel(g, 2, 1), "already packed goods survive closing the workshop");
});

test("the four different consignments aid a real battle once and only when useful", () => {
  for (let i = 0; i < 4; i++) {
    const events = [], g = town((name, data) => {
      if (name === "wheelAid") events.push(data);
    });
    const s = g.s, w = s.civic.wheel;
    W.couple(g, i, -1);
    W.arm(g, i);
    wins(g, i, 12);
    g.setRoute((i + 1) % 4);
    const crate = w.turns[i], amount = W.plans[i].strength[w.levels[i] - 1];
    assert(g.enter(0));
    const wait = (away = false) => g.advance(s.time + Math.ceil(g.period * 1000), away);
    wait();
    assert.equal(w.turns[i], crate, "no charge for a full bar");
    assert(!C.openWheel(g, i, 1));
    assert(!W.couple(g, i, (i + 1) % 4));
    assert(!W.arm(g, -1));
    const empty = () => {
      g.h.hp = Math.floor(g.attributes.hp * 0.5);
      g.art.brace.spent = 42;
      g.h.mp = 33;
      g.art.valor = 0;
    };
    const bars = () => [g.h.hp, 42 - g.art.brace.spent, g.h.mp, g.art.valor];
    empty();
    const before = bars();
    wait(true);
    assert.equal(w.turns[i], crate);
    wait();
    assert.equal(w.turns[i], crate - 60);
    const after = before.slice();
    after[i] += i ? amount : Math.ceil(g.attributes.hp * amount / 100);
    assert.deepEqual(bars(), after);
    assert.equal(events.length, 1);
    assert.equal(events[0].i, i);
    assert(events[0].text.includes(W.plans[i].stat));
    empty();
    wait();
    assert.deepEqual(bars(), before);
    assert.equal(events.length, 1);
    g.home();
    assert(!g.wheelAid);
    assert.deepEqual(restore(s), s);
    assert(g.enter(0));
    empty();
    wait();
    assert.equal(events.length, 2);
  }
});

test("practice, a dead player, a closed battle and cancelled support cannot consume the next run's delivery", () => {
  const g = first(), s = g.s, w = s.civic.wheel;
  assert(W.arm(g, 0));
  assert(D.practice(g, 0, 0));
  g.h.hp = 1;
  wins(g, 0, 8);
  assert.equal(w.turns[0], 96);
  assert(!g.wheelAid);
  g.home();
  assert(W.arm(g, -1));
  assert(g.enter(0));
  g.h.hp = 1;
  wins(g, 1, 1);
  assert.equal(w.turns[0], 96);
  g.home();
  assert(W.arm(g, 0));
  assert(g.enter(0));
  g.h.hp = 0;
  wins(g, 1, 1);
  assert.equal(w.turns[0], 96);
  g.finish(false);
  wins(g, 1, 1);
  assert.equal(w.turns[0], 96);
});

test("a crate sealed during the current fight can be sent on that same delivery", () => {
  const g = first();
  assert(W.arm(g, 0));
  wins(g, 0, 4);
  assert(g.enter(0));
  g.h.hp = 1;
  wins(g, 0, 1);
  assert.equal(g.wheelAid.i, 0);
  assert.equal(g.s.civic.wheel.turns[0], 0);
  assert(g.h.hp > 1);
});

test("reject malformed wheel state, impossible levels and assignments to unbuilt machines", () => {
  const s = first().s;
  for (const patch of [
    {}, [], 0, { version: 2 }, { active: 1 }, { active: "0" }, { mate: 2 }, { mate: 0 },
    { aid: -2 }, { aid: 3 }, { levels: [2, 0, 0, 0] }, { levels: [1, 0, 0, 1] },
    { levels: [1] }, { levels: [1.2, 0, 0, 0] }, { turns: [121, 0, 0, 0] },
    { turns: [1, 1, 0, 0] }, { turns: [-1, 0, 0, 0] }, { turns: ["1", 0, 0, 0] }, { unknown: 1 },
  ]) {
    const b = structuredClone(s);
    if (typeof patch !== "object" || !Object.keys(patch).length) b.civic.wheel = patch;
    else Object.assign(b.civic.wheel, patch);
    assert.throws(() => restore(b), /存档/);
  }
});

test("all twelve physical mill configurations clear the walk, animate at tooth pitch and freeze with reduced motion", () => {
  const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
  const ctx = vm.createContext({
    AbortController, Frost: F, FrostCivic: C, FrostTidewheel: W,
    document: { createElement: () => ({ getContext: () => ({
      fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }),
    }) }) },
  });
  for (const name of [
    "vendor/three-180.min", "js/frost/daylight", "js/frost/art", "js/frost/patina", "js/frost/town", "js/frost/tidewheel-art",
  ]) {
    const file = path.resolve(__dirname, "../..", name + ".js");
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  }
  const art = vm.runInContext("Art", ctx), Caster = art.tidewheel, T = art.T;
  const g = town(), s = g.s, w = s.civic.wheel;
  const view = { game: g, landscape: new T.Group(), feedback: 1, stroll: { x: -18.5, z: -2 } };
  const keys = new Set();
  for (let id = 0; id < 4; id++) {
    w.active = id;
    w.mate = (id + 1) % 4;
    g.setRoute(id);
    for (let level = 1; level <= 3; level++) {
      w.turns.fill(0);
      w.levels[id] = level;
      const previous = view.tidewheel;
      const snapshot = JSON.stringify(s);
      Caster.install(view);
      const row = view.tidewheel;
      assert(row.live.parent && !previous?.live.parent);
      assert.equal(view.landscape.children.length, 1);
      assert.equal(row.tool.name, W.plans[id].name);
      keys.add(Caster.stamp(s));
      Caster.install(view);
      assert.equal(row, view.tidewheel);
      Caster.advance(view, 1);
      Caster.advance(view, 1.1);
      assert(row.phase > 0.12);
      assert(row.drops.visible);
      assert.equal(row.phase, row.shaft);
      const spin = row.wheels.map((o) => o.rotation.z);
      assert(Math.abs(spin[0] * 24 + spin[1] * 16 - Math.PI) < 1e-6);
      assert(Math.abs(spin[1] * 16 + spin[2] * 10 - Math.PI) < 1e-6);
      view.feedback = 0;
      Caster.advance(view, 1.2);
      assert.equal(row.phase, spin[0]);
      assert(!row.drops.visible);
      view.feedback = 1;
      assert.equal(JSON.stringify(s), snapshot);
      const old = row.crate.position.y;
      w.turns[id] = 91;
      Caster.advance(view, 1.3);
      assert(row.crate.position.y > old && row.rope.scale.y > 0);
      assert.equal(row.bank.drawRange.count, row.pitch);
      assert(!Caster.changed(view));
      const toolPhase = row.shaft, crank = row.phase;
      w.turns[id] = W.teeth * W.limit(level);
      Caster.advance(view, 1.4);
      assert.equal(row.shaft, toolPhase, "a full primary bin disengages the upper machine");
      assert(row.phase > crank, "the secondary drive continues turning");
      const box = new T.Box3(), pos = new T.Vector3();
      let draws = 0, triangles = 0;
      row.live.updateWorldMatrix(true, true);
      row.live.traverse((o) => {
        if (!o.isMesh) return;
        draws++;
        const mesh = o.geometry, p = mesh.attributes.position;
        assert(p.array.every(Number.isFinite));
        triangles += mesh.index.count / 3;
        for (let i = 0; i < p.count; i++) box.expandByPoint(pos.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      });
      assert(box.min.x > -25 && box.max.x < -20, "clear of both the flagship berth and the shoreline");
      assert(box.max.z < -0.36 && box.min.z > -4.2, "clear of the middle jetty");
      assert(box.min.y < -0.119 && box.max.y < 5.4);
      assert(triangles < 18000 && draws <= 22, "mill costs " + draws + " mesh draws and " + triangles + " triangles");
    }
  }
  assert.equal(keys.size, 12);
  s.civic.wheel = null;
  Caster.install(view);
  assert(!view.tidewheel && !Caster.lookout(view) && !view.landscape.children.length);
});
