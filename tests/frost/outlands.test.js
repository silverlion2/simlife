"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, F } = require("./hunt-fixture");
const K = require("../../js/frost/kits");
const O = require("../../js/frost/outlands");
const { R, B, W } = O;
const Fo = require("../../js/frost/foley");
const T = require("../../js/frost/traction");
const saved = (s) => F.load(JSON.stringify(s), s.time);
function start(seed = 420) {
  const o = world(seed);
  assert(o.g.roam());
  return o;
}
const ground = (p) => R.free(p.x, p.z, 0.38);
const site = (id) => ({ type: "site", id });
function walk(g, v, max = 1900, dt = 0.033) {
  assert(O.travel(g, v), JSON.stringify(v));
  for (let i = 0; g.range.active && i < max; i++) g.step(dt);
  assert(!g.range.active, `stuck near (${g.h.x},${g.h.z}) on the way to ${JSON.stringify(v)}`);
  assert(ground(g.h));
}
function approach(g, id) {
  const p = R.sites[id];
  Object.assign(g.h, R.door(p));
  O.remember(g);
  const v = O.spot(g);
  assert(v && !v.npc && v.id === id, p.name + " wrong prompt");
  return O.interact(g, v);
}

test("the original campaign can enter the Reach without any progress prerequisite and keep its one port", () => {
  const stock = F.initial(0);
  const city = structuredClone(stock.buildings);
  delete stock.range;
  delete stock.wayfarers;
  const s = saved(stock),
    g = new F.World(s);
  assert.deepEqual(s.range, O.initial());
  assert.deepEqual(s.wayfarers, W.initial());
  assert(!g.roam(1));
  assert(g.roam());
  assert(!g.town);
  assert(!g.roam());
  assert(!g.enter(0, 1));
  assert.equal(O.spot(g).name, "霜港北门");
  assert.deepEqual(s.range.where, [0, 55]);
  assert(!O.warp(g, 1));
  assert(!O.warp(g, 4));
  assert.equal(O.count(s), 1);
  assert(O.leave(g));
  assert(g.town);
  assert.equal(g.range, null);
  assert.deepEqual(s.buildings, city);
  assert.equal(s.level, 1);
  assert(!s.wins.some(Boolean));
  assert.deepEqual(s, saved(s));
  assert(g.enter(0, 1));
  assert(!g.roam());
});

test("unearned fire access, corrupt fog, receipt arrays and out-of-world positions cannot be loaded", () => {
  const { s } = start();
  for (const mutate of [
    (a) => (a.sun = 1),
    (a) => (a.sun = -0.1),
    (a) => (a.v = 0),
    (a) => (a.unknown = 1),
    (a) => (a.hearth = 1),
    (a) => (a.hearth = 4),
    (a) => (a.where = null),
    (a) => (a.where = [0]),
    (a) => (a.where = [0, 999]),
    (a) => (a.where = ["0", 2]),
    (a) => (a.mist.length = 320),
    (a) => (a.mist[4] = 2),
    (a) => (a.gather[2] = 15),
    (a) => (a.down[1] = 7),
    (a) => (a.down[3] = 7),
    (a) => (a.wins[4] = 1),
    (a) => (a.done[14] = 1),
    (a) => (a.due[8] = 1),
    (a) => (a.seen[0] = 0),
    (a) => (a.done[26] = 1),
    (a) => (a.where[1] = null),
    (a) => (a.gather[1] = 1.2),
  ]) {
    const q = structuredClone(s);
    mutate(q.range);
    assert(!O.valid(q), String(mutate));
    assert.throws(() => saved(q));
  }
  assert.deepEqual(saved(s), s);
});

test("the two river channels are solid outside their bridges, including for high-speed dashes", () => {
  assert.equal(R.bridges.length, 6);
  assert.equal(new Set(R.sites.map((p) => R.biome(p.x, p.z))).size, 6);
  for (const b of R.bridges) {
    const v = R.point(b.x - 7.3, b.z);
    assert(R.clear(v, R.point(b.x + 7.3, b.z), 0.39));
    R.move(v, 14.6, 0);
    assert(Math.abs(v.x - b.x - 7.3) < 0.0001);
    assert.equal(T.paving({ range: {} }, b.x, b.z), "wood");
  }
  for (const side of [-1, 1]) {
    const z = 22,
      bank = R.channel(side, z);
    const p = R.point(bank - side * 7, z);
    assert(!R.land(bank, z));
    assert(!R.clear(p, R.point(bank + side * 7, z), 0.39));
    R.move(p, 19 * side, 0);
    assert((p.x - bank) * side < 0);
  }
  assert(!B.fit({ x: Infinity, z: 0 }));
  assert(!B.path({ x: 0, z: 0 }, { x: 400, z: 1 }).length);
  for (const p of R.sites) assert(ground(R.door(p)));
});

test("a step from the last centimetres on the bank is routed toward land before turning onto a bridge", () => {
  const { g } = start();
  Object.assign(g.h, { x: 41.708, z: 44.295 });
  assert(ground(g.h));
  const dest = R.point(26, 42);
  const route = B.path(g.h, dest);
  assert(route[0].x > g.h.x);
  walk(g, dest);
  assert(R.gap(g.h, dest) < 0.56);
  const qa = R.point(-39.594, -46.382),
    qb = R.point(-30.841, -45.9);
  const next = B.path(qa, qb)[0];
  assert(next && R.clear(qa, next, 0.39, 0.02));
  assert(next.x < qa.x);
});

test("surface reads include ash, snow and earth, and gallop samples have a separate planted contact", () => {
  const surfaces = new Set();
  for (let i = -20; i < 20; i++)
    for (let j = -16; j < 16; j++)
      if (R.land(i * 5, j * 5)) surfaces.add(T.paving({ range: {} }, i * 5, j * 5));
  for (const key of ["wood", "earth", "stone", "snow", "ash"]) {
    assert(surfaces.has(key), key);
    const rows = new Set();
    for (const right of [true, false])
      for (const front of [true, false]) {
        const pcm = Fo.hoof(24000, key, right, front);
        assert(pcm.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
        assert.equal(Math.abs(pcm.at(-1)), 0);
        const rms = Math.sqrt(pcm.reduce((s, v) => s + v * v, 0) / pcm.length);
        assert(rms > 0.018 && rms < 0.23);
        rows.add(Math.round(rms * 1e8));
      }
    assert.equal(rows.size, 4);
  }
});

test("a targeted merchant wins the interaction when the animal stops on a gathering site", () => {
  const { g, s } = world();
  s.wayfarers.watch[0] = 500000;
  assert(g.roam());
  walk(g, { type: "npc", id: 0 }, 1900, 0.04);
  assert.equal(O.spot(g).npc, true);
  assert.equal(O.spot(g).id, 0);
  assert(W.list(g)[0].hail > 4.5);
  assert(O.interact(g, O.spot(g)));
  assert.equal(s.wayfarers.order, 1);
  assert.deepEqual(saved(s), s);
});

test("direct steering takes over from a long route and reloading resumes from the last safe spot", () => {
  const { g, s } = start();
  assert(O.travel(g, site(3)));
  for (let i = 0; i < 17; i++) g.step(0.04);
  assert(g.target);
  g.direction(1, 0);
  g.step(0.04);
  assert.equal(g.target, null);
  assert.equal(g.range.active, null);
  assert.equal(g.range.path.length, 0);
  assert.equal(g.range.arrival, null);
  const desired = [g.h.x, g.h.z];
  assert(O.leave(g));
  const cold = new F.World(saved(s));
  assert(cold.roam());
  assert.deepEqual([cold.h.x, cold.h.z], desired);
  assert.equal(cold.range.active, null);
  assert.equal(cold.target, null);
});

test("shelter lights, rescue, clock and shortcuts do not create a dungeon win or advance the idle squad", () => {
  const { g, s, events } = start();
  const before = s.laps;
  assert(!O.rest(g, 4));
  for (let id of [2, 1, 3, 11, 12, 13]) {
    assert.equal(O.canWarp(g, id), false);
    const first = approach(g, id);
    assert.match(first.text, /新驿火/);
    assert.equal(s.range.hearth, id);
    const stock = s.stock.slice();
    approach(g, id);
    assert.deepEqual(s.stock, stock);
    assert(O.canWarp(g, id));
  }
  for (let n of [1, 3, 2, 0]) {
    assert(O.rest(g, n));
    assert.equal(O.phase(g.range.sun), n);
    assert(O.warp(g, 1));
    assert.equal(s.range.sun, n / 4);
    assert(R.gap(g.h, R.door(R.sites[1])) < 0.01);
  }
  assert(O.warp(g, 12));
  g.range.anger = true;
  assert(!O.warp(g, 0));
  assert(!O.rest(g, 3));
  g.h.hp = 0;
  O.recover(g);
  g.step(0.05);
  assert.equal(g.h.hp, g.attributes.hp);
  assert(R.gap(g.h, R.door(R.sites[12])) < 0.01);
  assert.equal(events.filter((e) => e[0] === "rangeRest").length, 1);
  assert.equal(s.laps, before);
  assert.equal(g.result, null);
  assert(!s.wins.some(Boolean));
  assert(O.warp(g, 0));
  assert.deepEqual(saved(s), s);
});

test("paired oath stones reveal the intended caches and their region, slot and set survive cold reload", () => {
  const { g, s } = start();
  const slots = [3, 6, 5, 7, 10, 8];
  const old = s.stock.slice();
  for (let z = 0; z < 3; z++) {
    for (let d = 0; d < 2; d++) assert(!O.charted(s, R.sites[14 + 2 * z + d]));
    for (let d = 0; d < 2; d++) {
      const stone = 20 + 2 * z + d;
      assert.match(approach(g, stone).text, /符文/);
      assert.equal(O.ward(s, z), d + 1);
      const before = structuredClone(s);
      assert(!approach(g, stone).text.includes("符文"));
      assert.deepEqual(s, before);
      assert(O.charted(s, R.sites[14 + 2 * z]));
      assert(O.charted(s, R.sites[15 + 2 * z]));
    }
    for (let d = 0; d < 2; d++) {
      const i = 2 * z + d;
      const chest = 14 + i;
      assert.match(approach(g, chest).text, /稀有/);
      const gear = s.bag.at(-1);
      assert.equal(gear.slot, slots[i]);
      assert.equal(gear.imprint.family, z + 1);
      assert.equal(gear.tier, 2);
      assert(gear.imprint.mods.length >= 2);
      const bag = structuredClone(s.bag),
        serial = s.arsenal.serial;
      assert.match(approach(g, chest).text, /已经取走/);
      assert.equal(s.arsenal.serial, serial);
      assert.deepEqual(s.bag, bag);
      assert.deepEqual(saved(s), s);
    }
  }
  assert.equal(s.stock[2] - old[2], 6);
  assert.equal(s.stock[4] - old[4], 60);
  assert.equal(O.count(s, "cache"), 6);
  assert.equal(s.bag.length, 6);
});

test("a full bag does not burn a one-time find or mutate the kit or roll counter", () => {
  const { g, s } = start();
  while (s.bag.length < K.carry) s.bag.push({ ...s.equip[0] });
  const serial = s.arsenal.serial;
  assert.match(approach(g, 14).text, /已满/);
  assert(!R.done(s, 14));
  assert(R.seen(s, 14));
  assert.equal(s.arsenal.serial, serial);
  s.bag.pop();
  assert.match(approach(g, 14).text, /取得/);
  assert.equal(s.bag.length, K.carry);
  assert.equal(s.arsenal.serial, serial + 1);
  assert(R.done(s, 14));
  assert.deepEqual(saved(s), s);
});

test("a flower, a mineral seam and a beach pearl use idle expeditions for regrowth, never a map switch", () => {
  const { g, s } = start();
  const before = s.stock.slice();
  for (const i of [26, 29, 32]) {
    const old = (g.h.hp = g.attributes.hp / 2);
    approach(g, i);
    if (i === 26) assert(g.h.hp > old);
    assert.equal(O.next(s, i), 12);
    assert(O.warp(g, 0));
    const stock = s.stock.slice();
    assert.match(approach(g, i).text, /12 轮/);
    assert.deepEqual(s.stock, stock);
    assert.deepEqual(saved(s), s);
  }
  assert.deepEqual(
    s.stock.map((n, i) => n - before[i]),
    [4, 3, 2, 0, 9]
  );
  s.laps += 11;
  assert.match(approach(g, 26).text, /1 轮/);
  s.laps++;
  for (let i = 0; i < 12; i++) g.step(0.033);
  assert.match(approach(g, 26).text, /野薄荷/);
  assert.equal(O.next(s, 26), 12);
  assert.deepEqual(saved(s), s);
});

test("an expedition renews a herb before the first frame after closing a map or dialogue", () => {
  const { g, s } = start();
  const lap = g.period * 1000;
  approach(g, 26);
  assert.equal(g.advance(11 * lap), 11);
  assert.equal(O.spot(g).verb, "1 轮后再生");
  s.paused = true;
  assert.equal(g.advance(s.time + 205000), 0);
  assert.equal(O.next(s, 26), 1);
  assert(R.taken(g, 26));
  s.paused = false;
  assert.equal(g.advance(s.time + lap), 1);
  assert.equal(g.range.time, 0);
  assert.equal(O.spot(g).verb, "采集");
  assert(!R.taken(g, 26));
  const wood = s.stock[0];
  assert.match(approach(g, 26).text, /野薄荷/);
  assert(R.taken(g, 26));
  assert.match(approach(g, 26).text, /12 轮/);
  assert.equal(s.stock[0], wood + 4);
  assert.deepEqual(saved(s), s);
});

test("expedition clocks refresh in place without replacing receipts, waypoints or sea charts", () => {
  const { readFileSync } = require("node:fs");
  const scripts = ["reach-chart", "field-notes", "roam-ui"].map((name) =>
    readFileSync(require.resolve("../../js/frost/" + name), "utf8")
  );
  const ui = require("node:vm").runInNewContext(scripts.join("\n") + "\nFrostRoamUI", {
    FrostOutlands: O,
    FrostReach: R,
    FrostRoadSilk: require("../../js/frost/road-silk"),
    FrostSpoor: O.legend(),
    FrostStorm: require("../../js/frost/storm"),
    FrostWatersUI: {},
  });
  const { g, s } = start();
  const p = site(26);
  const received = approach(g, 26);
  const waiting = approach(g, 26);
  const story = { textContent: received.text };
  const map = { textContent: "海图" };
  const note = { dataset: { rnDue: "26" } };
  const page = Object.freeze({
    querySelector: (q) => (q === ".rw-story > p" ? story : q === ".rw-entry > p" ? map : null),
    querySelectorAll: (q) => (q === "[data-rn-due]" ? [note] : []),
  });
  const read = () => {
    ui.supply(g, { reply: received }, page);
    assert.equal(story.textContent, received.text);
    ui.supply(g, { reply: waiting }, page);
    ui.supply(g, { journal: true }, page);
    ui.supply(g, { picked: p }, page);
  };
  const lap = 1000 * g.period;
  g.advance(11 * lap);
  ui.supply(g, { picked: p, sea: {} }, page);
  assert.equal(map.textContent, "海图");
  read();
  assert.match(map.textContent, /1 轮/);
  assert.match(story.textContent, /1 轮/);
  assert.equal(note.textContent, "再等 1 轮");
  story.textContent = received.text;
  g.advance(s.time + lap);
  read();
  assert.match(map.textContent, /^可采集/);
  assert.match(story.textContent, /已再生/);
  assert.equal(note.textContent, "可采集");
});

test("regrowth and pack deadlines survive capped counters, save import and genuine offline rounds", () => {
  for (const from of [999999995, 999999999, 1e9]) {
    const { g, s } = start();
    s.laps = from;
    approach(g, 29);
    const camp = R.camps[0];
    Object.assign(g.h, camp);
    g.step(0.03);
    for (const e of g.enemies) if (e.nest === camp.id) g.hit(e, 9999999);
    assert.equal(s.range.down[0], O.full(camp));
    assert.equal(s.range.due[0] - s.laps, 18);
    assert.equal(O.next(s, 29), 12);
    assert(O.leave(g));
    for (const [key, i] of [["gather", 3], ["due", 0]]) {
      const bad = structuredClone(s);
      bad.range[key][i]++;
      assert.throws(() => saved(bad));
    }
    const next = new F.World(saved(s));
    const a = next.s;
    const lap = next.period * 1000;
    assert.equal(next.advance(11 * lap, true), 11);
    assert.equal(a.laps, Math.max(999999999, from));
    assert.equal(O.next(a, 29), 1);
    assert.equal(a.range.due[0] - a.laps, 7);
    assert(next.roam());
    assert.match(approach(next, 29).text, /1 轮/);
    assert.equal(next.advance(a.time + lap), 1);
    assert.match(approach(next, 29).text, /焰晶矿/);
    assert(O.warp(next, 0));
    assert.match(approach(next, 29).text, /12 轮/);
    assert.equal(next.advance(a.time + 5 * lap), 5);
    assert(O.warp(next, 0));
    assert.equal(a.range.down[0], O.full(camp));
    assert.equal(next.advance(a.time + lap), 1);
    assert.equal(a.range.down[0], O.full(camp));
    assert(O.warp(next, 0));
    assert.equal(a.range.down[0], 0);
    assert.equal(O.next(a, 29), 6);
    assert.deepEqual(saved(a), a);
  }
});

test("a capped legacy save settles only finished legs and never banks extra harvests", () => {
  const { g, s } = start();
  const lap = g.period * 1000;
  s.laps = 999999999;
  approach(g, 32);
  s.range.gather[6] = 1e9;
  assert(O.leave(g));
  const away = new F.World(saved(s));
  const a = away.s;
  assert.equal(away.advance(lap - 1, true), 0);
  assert.equal(O.next(a, 32), 1);
  assert.equal(away.advance(lap + 1, true), 1);
  assert(away.roam());
  assert.match(approach(away, 32).text, /潮汐珠/);
  assert(O.leave(away));
  const itinerary = require("../../js/frost/itinerary");
  assert(itinerary.sign(away, 0, [[1, 4], [2, 6]]));
  assert(away.advance(a.time + 36000000, true) > 12);
  assert.equal(a.offline.seconds, 28800);
  assert.equal(a.offline.legs.length, 3);
  assert.equal(a.laps, 999999999);
  const back = new F.World(saved(a));
  assert(back.roam());
  assert.match(approach(back, 32).text, /潮汐珠/);
  assert.match(approach(back, 32).text, /12 轮/);
});

test("the mount builds speed, brakes for a reversal, can cross a bridge and dismounts at an encounter", () => {
  const { g, s } = start();
  assert(O.ride(g));
  const a = g.range.ride;
  g.direction(0, -1);
  for (let i = 0; i < 38; i++) g.step(0.025);
  assert(a.on && a.mix === 1);
  assert(a.distance > 3 && a.speed > 9);
  const before = a.speed;
  g.direction(0, 1);
  g.step(0.025);
  assert(a.pace < before);
  assert(Math.cos(a.angle) < -0.9);
  for (let i = 0; i < 64; i++) g.step(0.025);
  assert(Math.cos(a.angle) > 0.96);
  g.direction(0, 0);
  const stop = { ...g.h };
  for (let i = 0; i < 21; i++) g.step(0.025);
  assert(a.speed < 0.1);
  assert(R.gap(g.h, stop) < 1.85);
  Object.assign(g.h, R.point(-29, 42));
  walk(g, R.point(-47, 42));
  assert(a.on);
  assert(g.h.x < -46);
  g.direction(0, 0, true);
  Object.assign(g.h, R.camps[0]);
  g.range.inv = 0;
  for (let i = 0; i < 24; i++) g.step(0.025);
  assert(g.range.anger);
  assert(!a.on && a.mix === 0);
  assert(!O.ride(g));
  assert(!O.canWarp(g, 0));
  assert(O.leave(g));
  assert(!O.ride(g));
  assert.deepEqual(saved(s), s);
});

test("arriving at every large door always leaves the player in interaction range", () => {
  for (const mounted of [false, true]) {
    for (const p of R.sites.filter((p) => p.r > 2.5 || p.kind === "watch")) {
      const { g } = start();
      g.s.range.seen[p.id] = 1;
      const dest = R.door(p);
      const angle = Math.atan2(dest.x - p.x, dest.z - p.z);
      Object.assign(g.h, R.point(dest.x + 0.805 * Math.sin(angle), dest.z + 0.805 * Math.cos(angle)));
      if (mounted) assert(O.ride(g));
      walk(g, site(p.id), 300, 1 / 60);
      const here = O.spot(g);
      assert(here && !here.npc && here.id === p.id, p.name);
    }
  }
});

test("an unreachable sea click drops the previous land order and its remaining steering", () => {
  const { g } = start();
  const sea = R.point(1.4, 94.2);
  assert(!O.to(g, sea));
  assert(O.travel(g, R.point(1, 65)));
  assert(g.target);
  const { x, z } = g.h;
  g.click(sea);
  assert(!g.target && !g.range.active && !g.range.relay);
  for (let i = 0; i < 120; i++) g.step(1 / 60);
  assert(R.gap(g.h, { x, z }) < 0.04);
});

test("ground clicks stop on the near bank or beside a rock without repeating the order", () => {
  const rock = R.rocks.slice().sort((a, b) => R.gap(a, R.spawn) - R.gap(b, R.spawn))[0];
  for (const p of [rock, R.point(R.channel(1, 60), 60), R.point(2, 86)]) {
    const { g } = start();
    const goal = O.to(g, p);
    assert(goal && R.gap(p, goal) > 0.55);
    const marks = [];
    const emit = g.emit.bind(g);
    g.emit = (event, data) => {
      if (event === "mark") marks.push(data);
      return emit(event, data);
    };
    g.click(R.point(p.x, p.z));
    assert(g.range.active);
    for (let i = 0; i < 840; i++) g.step(0.025);
    assert(g.range.arrival && !g.range.active && !g.target, JSON.stringify(p));
    assert(R.gap(g.h, goal) < 0.6);
    assert.equal(marks.length, 1);
  }
  const { g } = start();
  const v = { type: "camp", id: 0 };
  walk(g, v);
  assert.equal(g.range.arrival, v);
});

test("the travelling camera ignores sleeping packs, steers along a route and yields to the user", () => {
  const C = require("../../js/frost/chase");
  const { g } = start();
  const guard = { x: 4, z: 45, hp: 100, kind: 0, awake: false };
  g.enemies.push(guard);
  const c = C.state();
  assert(O.travel(g, R.point(-21, 48)));
  for (let i = 0; i < 50; i++) C.track(g, c, 0.025);
  assert.equal(c.follow, null);
  assert(Math.abs(c.yaw) > 0.5);
  C.orbit(c, 50, 2);
  const free = c.yaw;
  for (let i = 0; i < 12; i++) C.track(g, c, 0.025);
  assert.equal(c.yaw, free);
  g.sight = guard;
  C.track(g, c, 0.025);
  assert.equal(c.follow, guard);
  g.sight = null;
  guard.awake = true;
  C.track(g, c, 0.025);
  assert.equal(c.follow, guard);
});

test("each pack persists partial kills, pays once, then can be hunted after eighteen idle rounds", () => {
  const { g, s } = start();
  const c = R.camps[3],
    i = c.id;
  function enter() {
    Object.assign(g.h, c);
    g.range.survey = 0;
    g.step(0.03);
    return g.enemies.filter((e) => e.nest === i && e.hp > 0);
  }
  const pack = enter();
  assert.equal(pack.length, 3);
  g.hit(pack[0], 9999999);
  assert.equal(s.range.down[i], 1);
  assert.equal(s.range.wins[i], 0);
  assert.deepEqual(saved(s), s);
  assert(O.leave(g));
  assert(g.roam());
  const rest = enter();
  assert.deepEqual(
    rest.map((e) => e.member),
    [1, 2]
  );
  for (const e of rest) g.hit(e, 9999999);
  assert.equal(s.range.down[i], 7);
  assert.equal(s.range.wins[i], 1);
  assert.equal(s.range.due[i], s.laps + 18);
  const stock = s.stock.slice(),
    kills = s.kills;
  O.fallen(g, rest[0]);
  O.fallen(g, rest[1]);
  assert.equal(s.kills, kills);
  assert.deepEqual(s.stock, stock);
  assert.equal(s.range.wins[i], 1);
  assert.deepEqual(saved(s), s);
  assert(O.leave(g));
  s.laps += 17;
  assert(g.roam());
  assert.equal(enter().length, 0);
  assert(O.leave(g));
  s.laps++;
  assert(g.roam());
  const receipts = [];
  const emit = g.emit.bind(g);
  g.emit = (name, data) => {
    if (name === "rangeClear") receipts.push(saved(s));
    return emit(name, data);
  };
  const beside = { nest: 11, x: g.h.x + 3, z: g.h.z };
  g.random = () => 0.22;
  const fresh = enter();
  assert.equal(fresh.length, 3);
  assert.equal(s.range.down[i], 0);
  g.drops.push(beside);
  const carried = s.bag.length;
  g.hit(fresh[0], 9999999);
  assert.equal(g.drops.length, 2);
  for (const e of fresh.slice(1)) g.hit(e, 9999999);
  assert.equal(s.range.wins[i], 2);
  assert.deepEqual(g.drops, [beside]);
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].bag.length, carried + 3);
  assert.deepEqual(receipts[0], s);
  assert(!s.wins.some(Boolean));
  assert.equal(g.result, null);
  assert.deepEqual(saved(s), s);
});

test("the opening drop follows a pack, even when a player returns to port between kills", () => {
  const { g, s } = start();
  g.random = () => 0.94;
  function find(id, part) {
    Object.assign(g.h, R.camps[id]);
    g.range.survey = 0;
    g.step(0.03);
    return g.enemies.find((e) => e.nest === id && e.member === part && e.hp > 0);
  }
  // The first victim need not be member zero.
  g.hit(find(3, 2), 999999);
  assert.equal(g.drops.length, 1);
  assert(O.leave(g) && g.roam());
  g.hit(find(3, 0), 999999);
  assert.equal(g.drops.length, 0);
  const carried = s.bag.length;
  g.hit(find(3, 1), 999999);
  assert.equal(s.bag.length, carried);
  g.hit(find(4, 1), 999999);
  assert.equal(g.drops.length, 1);
  assert.equal(g.drops[0].nest, 4);
  assert.deepEqual(saved(s), s);
});
