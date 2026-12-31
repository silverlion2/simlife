"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  F = require("../../js/frost/model"),
  D = require("../../js/frost/fencing"),
  T = require("../../js/frost/trail"),
  H = require("../../js/frost/quarry"),
  P = require("../../js/frost/partners");
function bonded(id, auto = true) {
  const s = F.initial(0);
  s.party = 6;
  const g = new F.World(
    s,
    () => {},
    () => 0.7799,
  );
  g.setRoute(id);
  assert(H.sign(g, id, 1));
  assert(g.advance(65000) >= 5);
  assert(H.train(g, id, 0));
  s.quarry.auto = auto;
  g.recall();
  assert.equal(g.pet.id, id);
  assert.deepEqual(s, F.load(JSON.stringify(s), s.time));
  return g;
}
function tick(g, n, dt = 0.01) {
  for (let i = 0; i < n; i++) g.step(dt);
}
test("a beast in the harbor follows the knight, cannot cast, build, wake rooms or take drops", () => {
  const g = bonded(0);
  const baseline = structuredClone(g.s);
  assert(!g.command());
  tick(g, 60);
  g.direction(1, 0);
  for (let i = 0; i < 97; i++) {
    tick(g, 1, 0.025);
    const { x, z } = g.pet;
    assert(Number.isFinite(x) && Number.isFinite(z));
    assert(F.townPaths.free(g.s, x, z), "the companion ran through a fixture");
    // Check the three starter houses independently in their local axes.
    // The old axis-aligned exclusion rectangle covered an open side street
    // but missed the masonry at the corners of the rotated plots.
    for (const b of g.s.buildings) {
      const f = F.plots[b.site], { w, d, angle } = F.townPaths.house(b);
      const u = Math.cos(angle) * (x - f.x) - Math.sin(angle) * (z - f.z);
      const v = Math.sin(angle) * (x - f.x) + Math.cos(angle) * (z - f.z);
      const gap = Math.hypot(Math.max(0, Math.abs(u) - w - .14), Math.max(0, Math.abs(v) - d - .137));
      assert(gap > .277, "the companion crossed the wall of plot " + b.site);
    }
  }
  g.direction(0, 0);
  tick(g, 112);
  assert(Math.hypot(g.pet.x - g.h.x, g.pet.z - g.h.z) < 1.77);
  assert.deepEqual(g.s, baseline);
  assert(H.equip(g, -1));
  tick(g, 1);
  assert(!g.pet);
  assert(H.equip(g, 0));
  tick(g, 1);
  assert(g.pet);
  g.s.wins[0] = 1;
  assert(g.explore(0));
  const r = g.trail,
    roomList = structuredClone(r.rooms),
    spot = { ...g.h };
  g.pet.x = 0;
  g.pet.z = -T.span;
  g.drops = [{ x: g.pet.x, z: g.pet.z, gear: g.s.equip[0] }];
  tick(g, 200);
  assert.equal(r.active, -1);
  assert.equal(g.enemies.length, 0);
  assert.deepEqual(r.rooms, roomList);
  assert(Math.hypot(spot.x - g.pet.x, spot.z - g.pet.z) < 1.77);
  assert(T.inside(r, g.pet.x, g.pet.z));
  assert.equal(g.drops.length, 1);
  assert.equal(g.tally.beastCasts, 0);
});
test("four bonds have distinct contacts, schools, control, reach and cooldowns", () => {
  for (let id = 0; id < 4; id++)
    for (const dt of [0.01, 1 / 30]) {
      const g = bonded(id);
      assert(D.practice(g, 0, 1));
      const a = g.art.valor;
      assert(g.command());
      assert(!g.command());
      tick(g, Math.floor(0.17 / dt), dt);
      assert(!g.tally.hits);
      tick(g, Math.ceil(0.41 / dt), dt);
      assert(g.pet.cd > 0);
      assert(!g.command());
      if (!id) {
        assert(g.enemies[0].breach > 0);
        assert.equal(g.breaks, 1);
      }
      if (id === 2) assert(g.enemies.every((e) => e.stun > 0));
      if (id === 3) assert(g.pet.shield > 0 && g.pet.expires > 0);
      tick(g, Math.ceil(1.82 / dt), dt);
      assert.equal(g.tally.beastCasts, 1);
      assert.equal(g.tally.hits, [1, 9, 3, 2][id]);
      assert.equal(g.tally.hits, g.tally.beastHits);
      assert.equal(g.tally.beastDamage, g.tally.dealt[[0, 1, 2, 0][id]]);
      assert.equal(g.art.valor, a);
      assert.equal(g.pet.hunt, null);
      assert.equal(g.pet.field, null);
      assert.equal(g.pet.plumes, null);
      tick(g, Math.ceil(6 / dt), dt);
      assert(!g.pet.cd && !g.pet.shield);
      assert(g.command());
      g.home();
      assert.equal(g.tally.beastDamage, 0);
      assert.equal(g.pet.target, null);
      assert(!g.pet.cd);
    }
});
test("iron tide takes a single landed blow before other wards, never a dodge", () => {
  const g = bonded(3);
  D.practice(g, 0, 1);
  assert(g.command());
  tick(g, 98);
  const ward = g.pet.shield;
  const h = g.h;
  h.ward = 20;
  g.art.barrier = 11;
  h.inv = 0.4;
  g.hurt(9);
  assert.equal(g.pet.shield, ward);
  h.inv = 0;
  g.hurt(ward + 3);
  assert.equal(g.tally.beastGuard, ward);
  assert.equal(g.tally.absorbed, ward + 3);
  assert.equal(g.art.barrier, 8);
  assert.equal(h.ward, 20);
  assert(!g.pet.expires && !g.pet.shield);
  h.inv = 0;
  g.hurt(9);
  assert.equal(g.tally.beastGuard, ward);
  assert.equal(h.ward, 19);
});
test("auto reacts to a knight's contact only, never to towers, passive damage or practice", () => {
  const g = bonded(0);
  D.practice(g, 0, 0);
  g.hit(g.enemies[0], 1, "blade");
  tick(g, 80);
  assert.equal(g.tally.beastCasts, 0);
  g.home();
  assert(g.enter(0));
  const e = g.enemies[0];
  e.max = e.hp = 10000;
  e.stun = 60;
  g.enemies = [e];
  g.sight = e;
  for (const source of [
    "bombGate",
    "arrowGate",
    "scorch",
    "reflect",
    "starFire",
    "sigil",
    "volley",
    "broadside",
    ...P.tags,
  ])
    g.hit(e, 1, source);
  tick(g, 900);
  assert.equal(g.tally.beastCasts, 0);
  g.hit(e, 1, "blade");
  tick(g, 93);
  assert.equal(g.tally.beastCasts, 1);
  tick(g, 815);
  assert.equal(g.tally.beastCasts, 1);
  g.s.quarry.auto = false;
  tick(g, 1);
  g.hit(e, 1, "chain");
  tick(g, 99);
  assert.equal(g.tally.beastCasts, 1);
  assert(g.command());
});
test("preparation retargets a fallen enemy, respects shields and never carries over a wave", () => {
  const g = bonded(1);
  g.enter(0);
  const [a, b] = g.enemies;
  g.sight = a;
  assert(g.command());
  assert.equal(g.pet.target, a);
  a.hp = 0;
  for (const e of g.enemies) if (e !== b) e.shield = true;
  tick(g, 1);
  assert.equal(g.pet.target, b);
  b.shield = true;
  tick(g, 5);
  assert(!g.pet.craft && !g.pet.cd);
  assert(!g.command());
  b.shield = false;
  assert(g.command());
  tick(g, 36);
  assert(g.pet.field);
  g.enemies = [];
  tick(g, 2);
  assert(!g.pet.field);
  assert(g.pet.cd > 0);
  assert.equal(g.tally.beastHits, 0);
  assert.equal(g.wave, 2);
});
test("manual attacks cannot cross closed thresholds, command does not reveal a room", () => {
  const g = bonded(2);
  g.s.wins[0] = 1;
  assert(g.explore(0));
  const t = g.trail;
  t.active = T.nearest(t, g.h.x, g.h.z).id;
  g.enemies = [{ hp: 1, max: 1, x: g.h.x + 8.1, z: g.h.z, kind: 0 }];
  assert(!T.line(t, g.pet, g.enemies[0]));
  assert(!g.command());
  assert.equal(g.tally.beastCasts, 0);
});
test("rank upgrades raise power, lower recovery and leave single-target exposure bounded", () => {
  for (let i = 0; i < 4; i++)
    for (let k = 1; k < 5; k++) {
      const a = P.power(i, k),
        b = P.power(i, k + 1);
      assert(a.force < b.force && a.wait > b.wait && b.wait > 3.75);
      assert(b.shield <= 0.16 && b.stun < 1);
      assert.match(P.describe(i, k), /冷却/);
    }
});

test("full outfits restore the equipped bond and assistance only, never rank or inventory", () => {
  const K = require("../../js/frost/kits"),
    g = bonded(3),
    s = g.s;
  assert(K.save(g, 0, "卫城"));
  s.quarry.auto = false;
  H.equip(g, -1);
  assert(K.save(g, 1, "独行"));
  const a = structuredClone(s.quarry);
  assert.equal(K.preview(g, 0, false).differs, false);
  assert(!K.apply(g, 0, false));
  assert.deepEqual(s.quarry, a);
  assert(K.apply(g, 0, true));
  assert.deepEqual(s.quarry, { ...a, active: 3, auto: true });
  assert.equal(g.pet.id, 3);
  assert(K.apply(g, 1));
  assert(!g.pet);
  assert.deepEqual(s.quarry, a);
  const saved = structuredClone(s);
  delete saved.kits.plans[0].bond;
  assert.deepEqual(F.load(JSON.stringify(saved), saved.time), saved);
  for (const bond of [
    null,
    { auto: false, active: 0 },
    { auto: 0, active: 3 },
    { auto: true, active: 4 },
    { active: -1 },
  ]) {
    const invalid = structuredClone(saved);
    invalid.kits.plans[0].bond = bond;
    assert.throws(() => F.load(JSON.stringify(invalid), s.time));
  }
});

test("a complete wipe during targeting spends neither the cooldown nor an assist on the next wave", () => {
  const g = bonded(0);
  assert(g.enter(0));
  const first = g.enemies[0];
  assert(g.command());
  for (const foe of g.enemies) g.hit(foe, 100000, "chain");
  assert.equal(first.hp <= 0, true);
  tick(g, 90);
  assert.equal(g.wave, 2);
  assert(!g.pet.cd && !g.pet.craft && !g.pet.order);
  assert.equal(g.tally.beastCasts, 0);
  assert(g.command());
});
test("a leaping companion clears the foe and parks near the shoulder after a command", () => {
  const g = bonded(0);
  assert(D.practice(g, 0, 0));
  assert(g.command());
  tick(g, 143);
  const { pet: p, h } = g;
  assert(Math.abs(p.x - h.x) > 1.12);
  assert(F.distance(p, g.enemies[0]) > 1.52);
  assert(F.distance(p, h) < 1.69);
});

const Missiles = require("../../js/frost/missiles");
const Plume = require("../../js/frost/plume");
function launchAt(z) {
  const g = bonded(2);
  D.practice(g, 0, 1);
  const p = g.pet,
    e = g.enemies[0];
  g.enemies = [e];
  Object.assign(p, { x: 0, z: 0, angle: 0 });
  Object.assign(g.h, { x: 0, z: -1.7 });
  Object.assign(e, { x: 0, z });
  assert(g.command());
  return { g, p, e };
}
test("fan leaves the two wrists and bill at three heights and freezes only once per victim", () => {
  for (const hz of [12, 20, 30, 60, 120, 240]) {
    const g = bonded(2);
    D.practice(g, 0, 1);
    const marks = [];
    g.emit = (k, v) => {
      if (k === "contact") marks.push(v.plume);
    };
    assert(g.command());
    tick(g, Math.ceil(0.61 * hz), 1 / hz);
    assert.deepEqual(
      marks.map((m) => [m.i, +m.y.toFixed(3)]),
      [
        [0, 0.964],
        [2, 0.709],
        [3, 0.829],
      ],
    );
    assert(marks.every((m) => m.ally && !m.outbound && m.vy < 0));
    assert.equal(g.tally.beastDamage, 56);
    assert.equal(g.tally.beastHits, 3);
    assert.equal(g.tally.beastCasts, 1);
    assert(g.enemies.every((e) => e.stun > 0));
    tick(g, hz, 1 / hz);
    assert(!g.pet.plumes);
    assert.equal(g.tally.beastHits, 3);
  }
  const { g, p } = launchAt(0.5);
  tick(g, 70);
  assert.equal(g.tally.beastHits, 1);
  assert.equal(p.plumes.met.size, 1);
});
test("first flight uses the remainder of the release tick and can cut a moving target", () => {
  const { g, p, e } = launchAt(3.812);
  assert.equal(Missiles.poses(g, 0.1), null);
  P.step(g, 0.28);
  const open = Missiles.poses(g, 0.083);
  assert(open.has(e));
  P.step(g, 0.083);
  P.feathers(g, 0.083, open);
  const fan = p.plumes,
    ray = fan.rays[2];
  assert(fan.rays.every((q) => Math.abs(q.plume.age - 0.08) < 1e-8));
  assert(Math.abs(ray.z - 0.256 - 0.08 * P.featherSpeed) < 1e-8);
  fan.rays = [ray];
  P.feathers(g, 0.02);
  e.x = 1.22;
  const old = Missiles.poses(g, 0.08);
  e.x = -1.22;
  assert(!Plume.sweep(g, ray, e, null, 0, 0.08, 0.08));
  P.feathers(g, 0.08, old);
  assert.equal(g.tally.beastHits, 1);
  assert.equal(e.stun, p.stats.stun);
  assert(fan.met.has(e));
});
test("a wall clips both launch and flight; a crossing after the stop cannot produce a hit", () => {
  const { g, p, e } = launchAt(4.4);
  const ice = [];
  g.emit = (k, v) => {
    if (k === "iceBreak") ice.push(v);
  };
  P.step(g, p.stats.wind);
  P.feathers(g, p.stats.wind);
  const ray = p.plumes.rays[2];
  p.plumes.rays = [ray];
  g.practice.mode = 5;
  const post = { x: 0, z: 1.049, w: 2, d: 0.31, y: 1.7, material: "bronze" };
  g.practice.posts = [post];
  Object.assign(e, { z: 0.675, x: 1.08 });
  const old = Missiles.poses(g, 0.08);
  e.x = -0.21;
  assert(Plume.sweep(g, ray, e, old, 0, 0.018, 0.018));
  P.feathers(g, 0.08, old);
  assert.equal(g.tally.beastHits, 0);
  assert(!p.plumes);
  assert.equal(ice.length, 1);
  assert.equal(ice[0].material, post.material);
  assert(Math.abs(ice[0].z - (post.z - post.d - Plume.radius)) < 1e-7);
  post.z = 0.719;
  const wrist = P.socket(p, 0, g);
  assert(wrist.z > 0 && wrist.z < post.z - post.d - Plume.radius);
  assert(P.socket(p, 0).z > post.z - post.d - Plume.radius);
});

const Kiln = require("../../js/frost/brazier");
function bombLane(distance = 6.32, shield = 1.362, at = 3) {
  const g = bonded(1);
  D.practice(g, 0, 1);
  const p = g.pet,
    e = g.enemies[0];
  g.enemies = [e];
  Object.assign(g.h, { x: 1.81, z: distance });
  Object.assign(p, { x: 0, z: 0, angle: 0 });
  Object.assign(e, { x: 0, z: distance });
  g.practice.mode = 5;
  g.practice.posts = [{ x: 0, z: at, w: 1.2, d: 0.369, y: shield, material: "wood" }];
  return { g, p, e };
}
test("the spring mortar points along its launch vector and lands on the target after gravity", () => {
  for (const range of [0, 0.01, 0.26, 0.95, 2.1, 6.23, 9.79, 14.799]) {
    for (const yaw of [-2.67, -0.766, 0, 1.143, Math.PI]) {
      const p = { x: 4.5, z: -2.68, angle: yaw };
      const x = p.x + Math.sin(yaw) * range,
        z = p.z + Math.cos(yaw) * range;
      const s = Kiln.solve(p, { x, z }),
        q = Kiln.point(s, 0),
        end = Kiln.point(s, s.span);
      assert(Math.abs(Math.atan2(q.vy, Math.hypot(q.vx, q.vz)) - s.angle) < 1e-8);
      assert(Math.hypot(end.x - x, end.z - z, end.y - Kiln.ball) < 1e-8);
      const mid = Kiln.point(s, s.span * 0.5);
      assert(mid.y > Kiln.ball && mid.vy < q.vy);
      assert(end.vy < 0);
    }
  }
});
test("can lob over low cover, never fire through the tall gong, or let a late step drag the landing", () => {
  for (const [distance, y, z, allowed] of [
    [6.32, 1.362, 3, true],
    [6.32, 2.061, 3, false],
    [6.32, 1.362, 5.67, false],
    [8.85, 1.838, 3.58, true],
  ]) {
    const { g, p, e } = bombLane(distance, y, z);
    assert.equal(g.command(), allowed);
    if (!allowed) {
      assert.equal(p.cd, 0);
      continue;
    }
    P.step(g, p.stats.wind);
    const shot = p.field;
    assert(shot);
    P.waves(g, p.stats.wind);
    assert.equal(shot.age, 0);
    e.z -= 3.45;
    P.waves(g, shot.span - 0.001);
    assert(!shot.count && g.tally.beastHits === 0);
    P.waves(g, 0.003);
    assert.equal(shot.count, 1);
    assert.equal(shot.z, distance);
    P.waves(g, 0.281);
    assert.equal(g.tally.beastHits, 0);
  }
});
test("three expanding fronts clip to their active windows at every supported simulation rate", () => {
  for (const hz of [12, 20, 30, 60, 120, 240]) {
    const g = bonded(1);
    D.practice(g, 0, 1);
    const fires = [],
      contacts = [];
    g.emit = (k, o) => {
      if (k === "pactBurn") fires.push(o);
      if (k === "contact") contacts.push(o);
    };
    assert(g.command());
    tick(g, Math.ceil(2.2 * hz), 1 / hz);
    assert.deepEqual(
      fires.map((v) => v.count),
      [1, 2, 3],
    );
    assert.equal(g.tally.beastHits, 9);
    assert.equal(g.tally.beastDamage, 135);
    assert.deepEqual(
      contacts.map((p) => Math.round(p.heat.at * 10000)),
      [4237, 5482, 5573, 8977, 10222, 10313, 13717, 14962, 15053],
    );
    assert(contacts.every((p) => p.point.y < 0.25 && p.point.vertical > 0 && p.point.push === p.heat.angle));
    assert.equal(g.pet.field, null);
    assert(!g.h.grip);
  }
});

test("the heat crest catches a fast crossing and the cold centre is safe until the next pulse", () => {
  const { g, e, p } = bombLane();
  assert(g.command());
  P.step(g, p.stats.wind);
  const s = p.field;
  P.waves(g, p.stats.wind);
  e.x = 3;
  P.waves(g, s.span + 0.087);
  assert.equal(g.tally.beastHits, 0);
  const history = Missiles.poses(g, 0.063);
  assert(history.has(e));
  e.x = 0;
  P.waves(g, 0.063, history);
  assert.equal(g.tally.beastHits, 1);
  assert(s.met.has(e));
  e.x = 2.1;
  P.waves(g, 0.067);
  assert.equal(g.tally.beastHits, 1);
  e.x = 0;
  P.waves(g, 0.247);
  assert.equal(g.tally.beastHits, 1);
  P.waves(g, 0.03);
  assert.equal(g.tally.beastHits, 2);
  // A solid between the third front and a target shadows the floor.
  e.x = 1.6;
  g.practice.posts.push({ x: 0.8, z: e.z, w: 0.143, d: 1.12, y: 2.1, material: "bronze" });
  for (let n = 0; n < 14; n++) P.waves(g, 0.064);
  assert.equal(g.tally.beastHits, 2);
  assert.equal(s.count, 3);
  assert(!p.field);
});
test("a round shell grazes a corner without filling its square bounds", () => {
  const s = Kiln.solve({ x: 0, z: 0, angle: 0 }, { x: 0, z: 9 });
  const peak = s.vy / Kiln.gravity;
  const q = Kiln.point(s, peak);
  const side = 0.1 + Kiln.ball * 0.8,
    top = q.y - Kiln.ball * 0.8;
  assert(Kiln.clears(s, side, q.z, 0.1, 0.006, top));
  assert(!Kiln.clears(s, side - 0.037, q.z, 0.1, 0.006, top));
  assert(!Kiln.clears(s, 0, q.z, 0.1, 0.006, q.y - Kiln.ball));
});
test("carried charge cannot arc through the lintel of a closed room", () => {
  const Cave = require("../../js/frost/catacomb");
  const { g, p, e } = bombLane(9, 1, 4);
  g.practice = null;
  const id = Cave.index(0, 3.04);
  const m = { tiles: new Uint8Array(Cave.tiles).fill(1), blocks: new Uint8Array(Cave.tiles) };
  const q = { ...Cave.point(id), y: 1.838, id, hp: 35 };
  g.delve = { map: m, freight: [q] };
  assert(Kiln.open(g, p, e));
  m.tiles[id] = 0;
  q.hp = 0;
  assert(!Kiln.open(g, p, e));
  m.tiles[id] = 1;
  m.blocks[id] = 3;
  assert(!Kiln.open(g, p, e));
  m.blocks[id] = 1;
  q.hp = 35;
  const mid = Kiln.solve(p, e);
  assert(Kiln.point(mid, (q.z - mid.start.z) / mid.vz).y - Kiln.ball > q.y);
  assert(!Kiln.open(g, p, e)); // The leading edge is still too tall.
  e.z = 11.68;
  assert(Kiln.open(g, p, e));
  q.y = 2.87;
  assert(!Kiln.open(g, p, e));
});
test("press impulses vary with terrain on the same movable target and never turn toward the player", () => {
  const runs = [];
  for (const [zone, z] of [
    [0, 0],
    [1, 0],
    [1, -7.92],
    [2, 0],
    [2, -7.92],
  ]) {
    const g = bonded(1);
    g.s.wins = [1, 1, 1];
    D.practice(g, zone, 0, false, false, false, 1);
    const e = g.enemies[0];
    Object.assign(e, { x: 0, z });
    Object.assign(g.pet, { x: 0, z: 1 });
    g.intro = 0;
    const stamps = [];
    g.emit = (k, o) => {
      if (k === "contact") stamps.push([o.heat.material, Math.hypot(e.knockX, e.knockZ)]);
    };
    assert(g.command());
    tick(g, 230);
    assert.equal(stamps.length, 3);
    assert(stamps[0][1] > stamps[1][1]);
    assert(Math.abs(e.x) < 1e-5);
    runs.push([stamps[0][0], Math.round((z - e.z) * 100)]);
  }
  assert.deepEqual(runs, [
    ["earth", 34],
    ["stone", 41],
    ["ash", 28],
    ["ice", 43],
    ["snow", 30],
  ]);
});

function fangLane(z = 4.62) {
  const g = bonded(0);
  D.practice(g, 0, 1);
  const p = g.pet,
    e = g.enemies[0];
  Object.assign(p, { x: 0, z: 0, angle: 0 });
  Object.assign(e, { x: 0, z, angle: Math.PI });
  Object.assign(g.h, { x: 2.18, z });
  g.sight = e;
  g.enemies = [e];
  const contacts = [];
  g.emit = (k, v) => {
    if (k === "contact") contacts.push(v);
  };
  return { g, p, e, contacts };
}

test("all four bonded canines sweep independently and a moving body can cross a tick", () => {
  for (const [height, side, part] of [
    [2.8, -1, 0],
    [2.8, 1, 1],
    [2.33, -1, 2],
    [2.33, 1, 3],
  ]) {
    const { g, p, e, contacts } = fangLane();
    assert(g.command());
    P.step(g, p.stats.wind);
    P.step(g, 0.115);
    P.fangs(g, null);
    assert.equal(contacts.length, 0);
    // Both endpoints are clear. The opponent crosses the mouth from
    // one side to the other, behind or in front of the incisors.
    e.z = height;
    e.x = side * 1.24;
    const previous = Missiles.poses(g, 0.094);
    P.step(g, 0.094);
    e.x *= -1;
    P.fangs(g, previous);
    assert.equal(contacts.length, 1);
    assert.equal(p.landingBite.part, part);
    assert(p.landingBite.phase > 0.44 && p.landingBite.phase < 0.49);
    assert(p.cd > 0 && !p.craft && !p.flight);
    assert.equal(contacts[0].fang, p.landingBite);
    assert.equal(contacts[0].point.y, p.landingBite.landing.y);
    assert.equal(
      contacts[0].point.push,
      p.landingBite.angle +
        Math.atan2(
          Math.sin(p.landingBite.normal - p.landingBite.angle),
          Math.cos(p.landingBite.normal - p.landingBite.angle),
        ) *
          0.38,
    );
  }
});
// A wolf sees the position at the start of each simulation interval.
// Move the prey after the animal, in the same order as World.step.
function crossing(hz, side, change = "run", dist = 6.4) {
  const { g, e, p, contacts } = fangLane(dist);
  const dt = 1 / hz;
  const velocity = 2.47 * side;
  e.x = -velocity * p.stats.wind;
  assert(g.command());
  const c = p.craft;
  let fixed = null;
  for (let i = 0; i < hz && p.craft; i++) {
    const old = Missiles.poses(g, dt);
    P.step(g, dt);
    if (c.released && !fixed) {
      fixed = { ...c.end, angle: c.angle, length: c.length };
      const radius = (o) => Math.hypot(o.x - c.start.x, o.z - c.start.z);
      assert(Math.abs(radius(e) - radius(c.end)) < 1e-8);
      // Every change of direction from here on is a real dodge.
      if (change === "post") {
        g.practice.mode = 5;
        g.practice.posts = [{ x: 0.22 * side, z: 2.55, w: 0.69, d: 0.22, y: 1.7, material: "wood" }];
      }
    }
    const direction = !fixed || change === "run" || change === "post" ? 1 : change === "stop" ? 0 : -1;
    e.x += velocity * dt * direction;
    if (p.flight) P.fangs(g, old);
    if (fixed) assert.deepEqual({ ...c.end, angle: c.angle, length: c.length }, fixed);
  }
  assert(fixed);
  return { g, p, e, c, contacts, fixed };
}
test("a companion reads a running start before committing the four teeth to a fixed lane", () => {
  for (const side of [-1, 1]) {
    for (const hz of [12, 20, 24, 40, 60, 120, 240]) {
      for (const change of ["run", "stop", "turn", "post"]) {
        const { g, p, contacts, fixed } = crossing(hz, side, change);
        assert(fixed.x * side > 0.55);
        assert.equal(g.tally.beastCasts, 1);
        const expected = change === "run" ? 1 : 0;
        assert.equal(g.tally.beastHits, expected, [hz, side, change, fixed.x].join("/"));
        assert.equal(contacts.length, expected);
        if (expected) assert(contacts[0].fang && contacts[0].point);
        if (change === "post") assert(p.z < 2.55 - 0.22);
      }
    }
  }
});
test("loss of a reliable track cancels the wolf's lead during preparation", () => {
  for (const change of ["stop", "new prey", "knockback", "obstacle", "turn"]) {
    const { g, p, e } = fangLane(6);
    e.x = -0.5;
    assert(g.command());
    const c = p.craft;
    for (let n = 0; n <= 8; n++) {
      e.x = (n - 8) / 16;
      P.step(g, 0.02);
    }
    assert(c.time > 0 && c.end.x > 0.75 && c.end.x <= 0.86);
    const before = [c.time, c.end.x, c.end.z, p.angle];
    P.step(g, 0);
    P.step(g, 0);
    assert.deepEqual([c.time, c.end.x, c.end.z, p.angle], before);
    if (change === "new prey") {
      g.enemies.push({ ...e, x: 0.0625 });
      e.hp = 0;
    }
    if (change === "turn") e.x = -0.0625;
    if (change === "knockback") e.x = 1;
    if (change === "obstacle") {
      e.x = 0.0625;
      g.practice.mode = 5;
      g.practice.posts = [{ x: 0.76, z: 5.17, w: 0.11, d: 0.17, y: 1.7, material: "wood" }];
    }
    P.step(g, c.time);
    assert(c.released);
    if (change === "turn") {
      assert(c.end.x < e.x && Math.abs(c.end.x - e.x) < 0.09);
    } else {
      assert.equal(c.end.x, p.target.x, change);
      assert.equal(c.end.z, p.target.z, change);
    }
  }
});
test("a pounce can be sidestepped, screened or obstructed after takeoff", () => {
  for (const kind of ["side", "screen", "cover", "dead", "shield"]) {
    const { g, p, e, contacts } = fangLane(6);
    assert(g.command());
    P.step(g, p.stats.wind);
    const c = p.craft;
    if (kind === "side") e.x = 0.64;
    if (kind === "shield") e.shield = true;
    if (kind === "dead") e.hp = 0;
    if (kind === "cover") {
      g.practice.mode = 5;
      g.practice.posts = [{ x: 0, z: 2.4, w: 0.63, d: 0.22, y: 1.707, material: "wood" }];
    }
    const other = { ...e, x: 0, z: 3.16 };
    const base = e.hp;
    if (kind === "screen") g.enemies.push(other);
    const previous = Missiles.poses(g, 0.5);
    P.step(g, 0.5);
    P.fangs(g, previous);
    assert.equal(e.hp, base);
    assert.equal(g.tally.beastCasts, 1);
    assert.equal(g.tally.beastHits, kind === "screen" ? 1 : 0);
    assert.equal(contacts.length, g.tally.beastHits);
    if (kind === "screen") assert(other.hp < base && p.z < 2.6);
    if (kind === "cover") assert(p.z < 2.4 - 0.22 - 0.4);
    assert.equal(c.end.x, 0);
    assert.equal(p.x, 0);
    assert.equal(p.angle, 0);
    assert(!p.craft && !p.flight);
  }
});
test("short and long pounces conserve the tooth, phase, location and cooldown across simulation rates", () => {
  for (const range of [1.84, 2.93, 4.7, 8.33]) {
    let ref;
    for (const hz of [12, 20, 30, 60, 120, 240]) {
      const { g, p, contacts } = fangLane(range);
      assert(g.command());
      tick(g, Math.ceil(hz * 1.5), 1 / hz);
      assert.equal(contacts.length, 1);
      assert.equal(g.tally.beastHits, 1);
      const hit = contacts[0];
      assert.equal(hit.fang.low, range < 3.22);
      assert.equal(hit.fang.part, 0);
      assert.equal(hit.broken, true);
      assert.equal(hit.part, null);
      assert(!p.hunt && !p.landingBite && !p.flight);
      assert(p.cd > 3.6 && p.cd < 4.01);
      ref ??= hit;
      assert(Math.abs(ref.fang.phase - hit.fang.phase) < 0.0005);
      assert(Math.abs(ref.fromZ - hit.fromZ) < 0.002);
      assert(Math.abs(ref.point.y - hit.point.y) < 0.001);
      assert.equal(hit.n, ref.n);
    }
  }
});
test("a low bite withdraws only the clipped boot and leaves the shoulder fasteners intact", () => {
  const Walk = require("../../js/frost/footwork");
  for (const side of [-1, 1]) {
    const { g, p, e, contacts } = fangLane(2.4);
    // Practice opponents turn toward the knight. Keep that facing
    // down the lane, so the actor's right is negative world X.
    Object.assign(g.h, { x: 0, z: 0 });
    Object.assign(p, { x: -1.64 * side, z: 0.17 });
    const state = Walk.create();
    assert(g.command());
    let peak = 0;
    for (let i = 0; i < 126; i++) {
      g.step(0.01);
      Walk.advance(state, e, g.time);
      const boot = state.feet[side > 0 ? 1 : 0];
      if (boot.clearance > peak && state.flinch * side > 0.55) {
        peak = boot.clearance;
        const support = state.feet[side > 0 ? 0 : 1];
        assert(support.down && !support.clearance);
      }
    }
    assert.equal(contacts.length, 1);
    assert.equal(contacts[0].fang.leg, side);
    assert.equal(e.dents || 0, 0);
    assert(!e.fasteners);
    assert(peak > 0.118 && peak < 0.19);
    assert(!state.flinch && state.feet.every((f) => f.down));
  }
});
test("the rotating head can intercept between two clear poses but soft antlers do not", () => {
  const Body = require("../../js/frost/physics");
  const a = { x: 0, z: 0, angle: -1.15 },
    b = { ...a, angle: 1.15 };
  const wolf = { ...a, creature: 1 };
  const tip = { x: 0, z: 1.32 };
  const radius = 0.501 + 0.014 * P.sizes[0];
  for (const pose of [a, b]) assert(Body.distanceToBody(tip, wolf, pose.angle) > radius);
  const t = Body.spineSweep(wolf, tip, tip, a, b, radius);
  assert(t > 0.37 && t < 0.39);
  assert(Math.abs(Body.distanceToBody(tip, wolf, a.angle + (b.angle - a.angle) * t) - radius) < 0.0001);
  const wide = { x: 0, z: 1.44 };
  assert.equal(Body.spineSweep(wolf, wide, wide, a, b, radius), Infinity);
  const ends = [];
  for (const angle of [Math.PI, 0, Math.PI / 2]) {
    const { g, p, e, contacts } = fangLane(6);
    Object.assign(e, { creature: 1, angle });
    assert(g.command());
    P.step(g, p.stats.wind);
    P.step(g, p.stats.span);
    P.fangs(g, null);
    assert.equal(contacts.length, 1);
    ends.push(p.z);
  }
  assert(ends[0] + 0.5 < ends[1] && ends[1] + 0.33 < ends[2]);
});

const TideShell = require("../../js/frost/pincer");
function drillCrab(n = 3) {
  const g = bonded(3);
  D.practice(g, 0, 1);
  const p = g.pet,
    e = g.enemies[0];
  g.enemies = g.enemies.slice(0, n);
  const contacts = [],
    wards = [];
  g.emit = (type, p) => {
    if (type === "contact" && p.pincer) contacts.push(p);
    if (type === "pactGuard") wards.push(p);
  };
  g.sight = e;
  assert(g.command());
  return { g, p, e, contacts, wards };
}
test("the two articulated claws hit separate fronts or share one victim across six tick rates", () => {
  for (const n of [1, 3]) {
    let ref;
    for (const hz of [12, 20, 30, 60, 120, 240]) {
      const { g, p, contacts } = drillCrab(n);
      tick(g, Math.ceil(0.621 * hz), 1 / hz);
      const grip = p.claws;
      assert(grip && grip.contacts.every(Boolean));
      assert.equal(grip.paired, n === 3);
      assert.equal(grip.struck.size, n === 3 ? 2 : 1);
      assert.equal(contacts.length, grip.struck.size);
      assert.equal(g.tally.beastHits, contacts.length);
      assert.equal(g.tally.beastDamage, 19 * contacts.length);
      assert.equal(g.tally.beastCasts, 1);
      ref ??= grip.contacts;
      for (const [i, mark] of grip.contacts.entries()) {
        assert.equal(mark.d, i === 0 ? -1 : 1);
        assert(Math.abs(mark.phase - ref[i].phase) < 0.0007);
        assert(Math.abs(mark.landing.y - ref[i].landing.y) < 0.001);
        assert(mark.landing.y > 0.295 && mark.landing.y < 0.85);
      }
      assert(grip.contacts[1].phase > grip.contacts[0].phase);
      assert(contacts.every((c) => !c.part && Math.hypot(c.fromX - p.x, c.fromZ - p.z) < 0.001));
      tick(g, Math.ceil(0.7 * hz), 1 / hz);
      assert(!p.claws && !p.pinch && !p.craft);
      assert(p.shield > 0);
    }
  }
});
test("a sidestep can clear both tips, expose one serration, or stop a running charge", () => {
  for (const [side, expected] of [
    [0.8, 0],
    [1.01, 6],
    [1.61, -1],
  ]) {
    const { g, p, e, contacts } = drillCrab(1);
    P.step(g, p.stats.wind);
    e.x = side;
    tick(g, 32);
    assert.equal(g.tally.beastHits, expected < 0 ? 0 : 1);
    if (expected >= 0) {
      assert(p.claws.stopped);
      assert.equal(contacts[0].pincer.part, expected);
      assert.equal(contacts[0].fromX, p.x);
      assert.equal(contacts[0].fromZ, p.z);
      assert.equal(p.claws.contacts[1], null);
    }
    assert(p.shield);
  }
});
test("a newly blocked lane stops a charge, while a missed clamp keeps its one-use ward", () => {
  const { g, p, e } = drillCrab(1);
  Object.assign(p, { x: 0, z: 5.88 });
  Object.assign(g.h, { x: 2, z: 0.6 });
  Object.assign(e, { x: 0, z: 0.67 });
  g.practice.mode = 5;
  g.practice.posts = [];
  P.step(g, p.stats.wind);
  g.practice.posts = [{ x: 0, z: 2.48, w: 1.24, d: 0.32, y: 1.5, material: "wood" }];
  const prev = Missiles.poses(g, 1);
  P.step(g, 1);
  P.pinch(g, prev);
  assert(p.z >= 3.2);
  assert(p.shield > 0 && p.cd > 0);
  assert.equal(g.tally.beastHits, 0);
  assert.equal(g.tally.beastCasts, 1);
});
test("a curved ward chooses the incoming sector before spreading compression to its neighbours", () => {
  const C = TideShell;
  const g = { time: 21, h: { x: 2.13, z: -3.7, angle: -2.917 } };
  for (let j = 0; j < C.panelCount; j++)
    for (const v of [-0.417, 0, 0.417]) {
      const ward = C.form(g);
      g.time += 1.731;
      const yaw = C.vane(ward, j, g.time).angle + v * C.arc;
      const p = { x: g.h.x + Math.sin(yaw), z: g.h.z + Math.cos(yaw) };
      const hit = C.intercept(g, ward, p, 9, 24, 9);
      assert.equal(hit.index, j);
      assert(Math.abs(hit.offset - v * C.arc) < 1e-8);
      assert(hit.partial && hit.amount === 9);
      const wave = (step, age) => C.vane(ward, (j + step + 9) % 9, g.time + age);
      assert(Math.abs(wave(0, 0).r - 0.629) < 1e-8);
      for (const d of [-1, 1]) {
        assert.equal(wave(d, 0.033).r, 0.792);
        assert(wave(d, 0.035).r < 0.71);
        assert.equal(wave(d * 3, 0.101).r, 0.792);
      }
      for (let k = 0; k < 9; k++) assert.equal(wave(k, C.guardTime).fade, 0);
    }
});
test("a perfect dodge does not spend a panel, overflow reaches the knight once and pressure dissipates", () => {
  const { g, p, wards } = drillCrab();
  tick(g, 83);
  const strength = p.shield;
  const spot = { x: g.h.x - 3, z: g.h.z - 0.42 };
  g.h.inv = 0.11;
  g.hurt(5, spot);
  assert(!wards.length && p.shield === strength);
  g.h.inv = 0;
  g.hurt(strength + 4, spot);
  assert.equal(wards.length, 1);
  assert.equal(g.tally.beastGuard, strength);
  assert.equal(g.tally.taken, 4);
  assert(!p.shield && p.ward.hit);
  assert.equal(wards[0].index, p.ward.hit.index);
  tick(g, 48);
  assert(!p.ward);
  g.hurt(5, spot);
  assert.equal(wards.length, 1);
  assert.equal(g.tally.taken, 9);
});

const Outlands = require("../../js/frost/outlands");
test("all four bonded beasts follow the knight around both ends of the eastern bridge on foot", () => {
  const { R } = Outlands;
  for (const [id, dt] of [[0, 0.025], [1, 1 / 60], [2, 0.03], [3, 0.016]]) {
    const g = bonded(id, false);
    assert(g.roam());
    const cross = (goal, arrived) => {
      assert(Outlands.travel(g, goal));
      let bridge = false;
      for (let t = 0; t < 18 && !arrived(g.pet); t += dt) {
        const { x, z } = g.pet;
        g.step(dt);
        assert.equal(g.pet.id, id);
        assert(R.free(g.pet.x, g.pet.z, 0.39));
        assert(R.gap(g.pet, { x, z }) <= dt * 11.3 + 1e-6, "pet teleported");
        assert(R.gap(g.h, g.pet) < 4, "pet stuck on the bank");
        if (R.water(g.pet.x, g.pet.z) < 0) {
          assert(R.bridge(g.pet.x, g.pet.z, 0.39));
          bridge = true;
        }
      }
      assert(bridge && arrived(g.pet));
    };
    cross({ type: "camp", id: 7 }, (p) => p.x > 49);
    cross(R.spawn, (p) => p.x < 34);
    g.direction(0, 0, true);
    tick(g, 96, dt);
    assert(Math.abs(R.gap(g.h, g.pet) - 1.5) < 0.08);
  }
});

test("a separated beast goes around the gate and takes a shoulder when the knight hugs the wall", () => {
  const { R } = Outlands;
  const g = bonded(0, false);
  assert(g.roam());
  const gate = R.sites[0];
  Object.assign(g.h, { x: gate.x, z: gate.z + gate.r + 0.4, walk: 0, angle: Math.PI });
  Object.assign(g.pet, { x: gate.x, z: gate.z - gate.r - 0.5 });
  assert(!g.clearSight(g.h, g.pet));
  g.enemies = [{ hp: 5, x: g.h.x, z: g.h.z + 0.6 }];
  assert(!g.command(), "pet should not charge through the gate");
  for (let i = 0; i < 250; i++) {
    const { x, z } = g.pet;
    P.step(g, 0.02);
    assert(R.gap(g.pet, { x, z }) <= 11.3 * 0.02 + 1e-6);
    assert(R.free(g.pet.x, g.pet.z, 0.39));
  }
  assert(g.clearSight(g.h, g.pet));
  assert(Math.abs(R.gap(g.h, g.pet) - 1.5) < 0.08);
  assert(g.command());
});
