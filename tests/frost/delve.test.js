"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  A = require("../../js/frost/arsenal"),
  C = require("../../js/frost/catacomb"),
  D = require("../../js/frost/delve"),
  H = require("../../js/frost/hollows"),
  { start, leg } = require("./descent");
const point = (g, u) => {
  Object.assign(g.h, { x: u.x, z: u.z });
  D.scout(g);
};
function dive(seed = 11) {
  const g = start(seed, 5);
  assert(D.camp(g));
  return g;
}
function post(g, kind) {
  return g.delve.stations.find((u) => u.kind === kind);
}
test("three consecutive undercity districts, bonus objectives, concurrent squad income, all elevators and archive reload", () => {
  const g = start(1, 5);
  assert(!D.camp(g, 1) && !D.camp(g, 0, 2) && !D.camp(g, 0, 1, 1));
  assert(D.camp(g));
  assert(!D.camp(g) && !D.next(g));
  const state = g.s.delve;
  let wax = 0;
  for (let i = 0; i < 3; i++) {
    const d = g.delve,
      flags = d.boons;
    assert.equal(d.floor, i);
    assert.equal(d.depth, i + 1);
    const before = g.s.laps;
    const stats = leg(g, true);
    assert.equal(stats.win, true, JSON.stringify(stats));
    assert(g.s.laps > before);
    assert.equal(d.codeAt, 3);
    assert.equal(d.vaults, 1);
    assert.equal(d.rescues, 1);
    assert.equal(d.sluices, 2);
    assert.equal(d.won, true);
    assert.equal(state.best[i], 1);
    assert.equal(d.ledger.length, 3);
    assert(d.relic.imprint.holes >= 2);
    assert(d.banked >= 16 && d.cargo === d.banked);
    assert.equal(d.boons & flags, flags);
    assert.equal(d.boons.toString(2).replaceAll("0", "").length, (i + 1) * 2);
    wax += d.banked;
    assert.equal(state.wax, wax);
    assert.deepEqual(g.s.wins, [0, 0, 0]);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
    g.finish(true);
    assert.equal(state.wax, wax);
    assert.equal(D.next(g), i !== 2);
  }
  assert.equal(state.lore, 511);
  assert.equal(state.rescues, 3);
  g.home();
  assert(D.camp(g, 2, 2, 7));
  assert.equal(g.delve.boons, 0);
  assert.equal(g.delve.hard, 7);
});
test("all seven weapons can reach the keeper through actual corridors and earn a reward", () => {
  for (let i = 0; i < A.weapons.length; i++) {
    const g = start(2, i);
    assert(D.camp(g));
    assert(!D.walkTo(g, C.keep));
    g.finish(true);
    assert(!g.result);
    const r = leg(g);
    assert(r.win && r.kills >= 7 && r.wax >= 6 && r.gear > 0, JSON.stringify(r));
    assert(D.peak(g.s, 1) > 0);
    assert.equal(g.s.delve.victories[0], 1);
  }
});
test("the starting lift banks the entire haul, a field escape banks half and a death loses unbanked wax", () => {
  for (let i = 0; i < 3; i++) {
    const g = dive(),
      d = g.delve,
      v = g.s.delve;
    d.cargo = 11;
    assert(!D.walkTo(g, post(g, "sluice").id));
    if (i > 0) g.h.z -= 4.93;
    if (i < 2) assert(D.retreat(g));
    else g.hurt(1e6);
    assert(g.result);
    assert.equal(v.wax, [11, 5, 0][i]);
    assert.equal(v.retreats, Number(i < 2));
    assert(!D.retreat(g));
    assert.equal(v.victories[0], 0);
    g.home();
    assert(!g.delve && g.town && !g.enemies.length);
    assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  }
});
test("the merchant, spring, blessing, seal riddle and alarmed vault recheck their proximity, cost and state", () => {
  const g = dive(),
    d = g.delve,
    s = g.s;
  const p = post(g, "trade");
  assert(!D.choose(g, p.id, 1));
  point(g, p);
  s.stock.fill(0);
  assert(!D.choose(g, p.id, 2) && !p.done);
  s.stock.fill(200);
  assert(D.choose(g, p.id, 2));
  assert(d.stations.every((u) => u.room.known));
  assert(!D.choose(g, p.id, 2));
  const altar = post(g, "offering");
  point(g, altar);
  assert(!D.choose(g, altar.id, 17));
  assert(D.choose(g, altar.id, altar.choices[1]));
  assert(!D.choose(g, altar.id, altar.choices[0]));
  const font = post(g, "font");
  point(g, font);
  g.h.hp = 1;
  assert(D.choose(g, font.id));
  assert.equal(g.h.hp, g.attributes.hp);
  assert(!D.choose(g, font.id));
  const lock = post(g, "sanctum");
  point(g, lock);
  for (const e of [...lock.pack]) g.hit(e, 1e8);
  const wrong = lock.glyphs[d.code[1]];
  point(g, wrong);
  const count = d.fields.length;
  assert(D.choose(g, lock.id, wrong.id));
  assert.equal(d.fields.length, count + 1);
  assert.equal(d.codeAt, 0);
  for (const i of d.code) {
    point(g, lock.glyphs[i]);
    assert(D.choose(g, lock.id, i));
  }
  assert(lock.done);
  const vault = post(g, "vault");
  point(g, vault);
  assert(D.choose(g, vault.id));
  assert(!D.choose(g, vault.id));
  assert(!vault.done && vault.ambush && vault.pack.every((e) => g.enemies.includes(e)));
  for (const e of vault.pack) g.hit(e, 1e8);
  assert(vault.done);
  assert.equal(d.vaults, 1);
  assert(g.drops.some((x) => x.gear.imprint.holes >= 2));
});

test("exploration orders reach only a neighboring unknown street, not its prize or a locked gate", () => {
  for (let seed = 0; seed < 45; seed++) {
    const g = dive(71 + seed),
      d = g.delve,
      s = d.map;
    for (const site of d.stations) {
      const id = site.id;
      if (id === C.dock) continue;
      assert(!site.room.known);
      const p = D.destination(g, id);
      if (!s.rooms[C.dock].links.includes(id)) {
        assert.equal(p, null);
        assert(!D.approach(g, id));
        continue;
      }
      assert(p && C.inside(s, p.x, p.z, 0.289));
      assert.equal(s.owners[C.index(p.x, p.z)], id);
      assert(C.distance(site, p) > 2.1);
      assert(!D.walkTo(g, id));
      assert(D.approach(g, id));
      const target = d.path.at(-1) || g.target;
      assert(C.distance(target, p) < 0.1);
      assert(!site.room.visited && !site.done && !site.room.known);
      g.direction(0, -1);
      assert.equal(d.goal, -1);
      assert.equal(g.target, null);
    }
    for (const site of d.stations) site.room.known = true;
    assert(!D.approach(g, C.keep));
    for (const site of d.stations)
      if (!site.sealed) {
        assert(D.approach(g, site.id));
        assert(C.distance(site, d.path.at(-1) || g.target) < 0.1);
      }
  }
});

test("off-centre orders cross the threshold before the movement tolerance stops the hero", () => {
  for (let seed = 0; seed < 56; seed++) {
    const g = dive(7 + seed),
      d = g.delve,
      s = d.map,
      from = d.stations[C.dock];
    const id = from.room.links[seed % from.room.links.length];
    const x = from.x + Math.sin(seed * 0.32) * 1.68,
      z = from.z + Math.cos(seed * 0.32) * 1.68;
    if (C.inside(s, x, z, 0.48)) point(g, { x, z });
    assert(D.approach(g, id));
    for (let n = 0; n < 510 && g.target && !g.result && !s.rooms[id].visited; n++) g.step(0.025);
    assert(s.rooms[id].visited, "Never entered " + id + " on seed " + seed);
    assert(!d.stations[id].done);
  }
});
test("a walk to a glyph stops at the selected stone without touching it or accepting another action", () => {
  const g = dive(93),
    d = g.delve,
    u = post(g, "sanctum");
  assert(!D.walkTo(g, u.id, 0));
  C.visit(d.map, u.room);
  for (const p of u.glyphs) {
    assert(D.walkTo(g, u.id, p.id));
    assert(C.distance(p, d.path.at(-1) || g.target) < 0.01);
  }
  assert.equal(d.codeAt, 0);
  assert(!D.walkTo(g, C.dock, 0));
  assert(!D.walkTo(g, u.id, 3));
  u.done = true;
  assert(!D.walkTo(g, u.id, 0));
});
