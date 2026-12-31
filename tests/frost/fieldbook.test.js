"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = require("./homecoming");
const B = require("../../js/frost/fieldbook");
const K = require("../../js/frost/kits");
const Civic = require("../../js/frost/civic");
const Quay = require("../../js/frost/borough");
const Threshold = require("../../js/frost/threshold");

test("the book and the objective agree before and after the first payout", () => {
  const g = P.run(8);
  const before = structuredClone(g.s);
  const home = B.path(g);
  assert.equal(home.primary.action, "forge");
  assert.equal(home.title, g.task[0]);
  assert.equal(B.progress(g.s), 0);
  assert.deepEqual(g.s, before);
  assert(g.forge(0));
  assert.equal(B.path(g).primary.action, "claim");
  assert.equal(B.path(g).primary.action, "claim");
  assert(!g.s.quest);
  assert(g.claim());
  assert.equal(B.progress(g.s), 1);
  assert.equal(B.path(g).primary.action, "atlas");
  assert.equal(B.path(g).primary.origin, 1);
});

test("the first forge claim follows a real upgrade into the locker and through a reload", () => {
  const g = P.run(3);
  assert(g.enter(0));
  assert.equal(P.duel(g, true), "victory");
  g.home();
  const s = g.s;
  const drop = s.bag[0];
  assert(K.transfer(g, false, [0]));
  assert(!g.claim());
  assert.match(Threshold.route(g)[3], /强化/);
  assert(K.transfer(g, true, [0]));
  const at = s.bag.indexOf(drop);
  const starter = s.equip[drop.slot];
  assert(g.forge(drop.slot));
  assert.match(Threshold.route(g)[3], /领取/);
  assert(g.equip(at));
  assert.equal(B.path(g).primary.action, "claim");
  assert(K.transfer(g, false, [at]));
  assert.strictEqual(s.kits.chest[0], starter);
  assert.equal(starter.plus, 1);
  assert(g.task[3]);
  const reopen = () => P.run(3, F.load(JSON.stringify(s), s.time));
  const loaded = reopen();
  assert.equal(B.path(loaded).primary.action, "claim");
  assert.match(Threshold.route(loaded)[3], /领取/);
  assert.deepEqual(loaded.s, s);
  assert(loaded.claim());
  assert.equal(loaded.s.quest, 1);
  assert.equal(loaded.s.points, s.points + 1);
  assert.deepEqual(
    loaded.s.stock,
    s.stock.map((x, i) => x + [15, 15, 2, 0, 35][i])
  );
  assert.deepEqual(loaded.s.kits.chest, s.kits.chest);
  assert.notEqual(loaded.task[0], g.task[0]);

  // A previously visited locker, receipt or skin is not itself proof.
  const dismantled = reopen();
  assert(K.transfer(dismantled, true, [0]));
  assert(dismantled.salvage(dismantled.s.bag.length - 1));
  assert(!dismantled.claim());
  assert.equal(B.path(dismantled).primary.action, "forge");
});

function afterFirstVictory() {
  const g = P.run(3);
  assert(g.forge(0));
  P.improve(g);
  assert(g.enter(0));
  assert.equal(P.duel(g, true), "victory");
  g.home();
  P.improve(g);
  assert.equal(g.s.quest, 2);
  return g;
}

test("the third stamp follows a furnished South Quay house through construction and reload", () => {
  const g = afterFirstVictory(),
    s = g.s,
    at = Quay.index(7, 1);
  assert.match(B.path(g).prose, /南堤.*民居.*「工坊」/);
  assert.equal(B.path(g).primary.action, "build");
  const craft = Quay.architect.furnish("000211112", require("../../js/frost/lodge").template(1));
  const plan = { ...Quay.place(at, 1), craft };
  const draft = Quay.quote(s, [plan]);
  assert(draft.afford);
  assert(!g.claim());
  const street = Quay.quote(s, [Quay.place(25), Quay.place(26, 2), Quay.place(7, 3)]);
  assert(Civic.develop(g, street));
  assert(!Civic.develop(g, draft));
  assert(!g.claim());
  assert(Civic.develop(g, Quay.quote(s, [plan])));
  assert.equal(s.buildings.length, 3);
  assert.equal(s.civic.south.tiles.find((t) => t.at === at).h, 0);
  assert.equal(B.path(g).primary.action, "claim");
  assert.match(Threshold.route(g)[3], /领取/);

  const reload = () => P.run(3, F.load(JSON.stringify(s), s.time));
  const cleared = reload();
  assert(Civic.develop(cleared, Quay.quote(cleared.s, [{ op: "remove", at }])));
  assert(!cleared.claim());

  const fire = reload();
  const house = fire.s.civic.south.tiles.find((t) => t.at === at);
  for (let i = 0; i < 50 && !Quay.danger(house); i++)
    fire.advance(fire.s.time + Math.ceil(Civic.pace * fire.period * 1000));
  assert(Quay.danger(house));
  assert(fire.claim());

  const loaded = reload();
  assert.deepEqual(loaded.s, s);
  assert(loaded.claim());
  assert(!loaded.claim());
  assert.equal(loaded.s.quest, 3);
  assert.equal(loaded.s.points, s.points + 1);
  assert.deepEqual(
    loaded.s.stock,
    s.stock.map((n, i) => n + [15, 15, 2, 0, 35][i])
  );
  assert.equal(B.path(loaded).primary.action, "party");
  assert.deepEqual(F.load(JSON.stringify(loaded.s), loaded.s.time), loaded.s);
});

test("the workshop stamp matches the construction tab, excluding utilities, yards and fortifications", () => {
  const g = afterFirstVictory();
  assert(g.upgrade(g.s.buildings[0]));
  const at = Quay.index(3, 0);
  for (const k of [0, 2, 3, 4, 5, 6, 7, 10, 11, 12, 19, 20, 21]) {
    const trial = P.run(3, structuredClone(g.s)),
      type = Quay.types[k];
    assert(Civic.develop(trial, Quay.quote(trial.s, [Quay.place(at, k)])), type.name);
    assert.equal(trial.claim(), Quay.sets[type.group] === "工坊", type.name);
  }
});

test("an affordable southern home avoids a false timber shortfall in the book", () => {
  const g = afterFirstVictory(),
    s = g.s;
  s.stock = Quay.types[1].cost.slice();
  s.stock[0]--;
  assert.match(B.path(g).shortage, /还差 1 木材/);
  assert.equal(B.path(g).side.action, "party");
  s.stock[0]++;
  const entry = B.path(g);
  assert.equal(entry.shortage, "");
  assert.equal(entry.primary.action, "houseDesign");
  assert.equal(entry.side.action, "build");
  assert(Civic.develop(g, Quay.quote(s, [Quay.place(24, 1)])));
  assert(g.claim());
});

test("the squad quest points to party training, including when the expedition is resting", () => {
  const g = afterFirstVictory();
  assert(g.build(7, { type: 3, style: 1, skin: 1, turn: 2 }));
  P.improve(g);
  assert.equal(B.path(g).primary.action, "party");
  assert.match(B.path(g).prose, /小队 Lv\.1\s+训练/);
  assert.doesNotMatch(B.path(g).prose, /招募队员/);
  g.s.paused = true;
  assert.match(B.path(g).prose, /继续远征」结束休整/);
  assert(g.recruit());
  assert.equal(B.path(g).primary.action, "claim");
});
test("a shortfall finds the right squad route or the required manual fight, without changing either", () => {
  const g = P.run(19);
  g.s.stock = [0, 0, 0, 0, 0];
  const start = structuredClone(g.s);
  assert.match(B.path(g).shortage, /铁矿.*沉铁矿道/);
  assert.deepEqual(B.needs(g, { cost: [0, 0, 25, 0, 0] }), ["符文", 25, 2]);
  assert.deepEqual(B.needs(g, { cost: [0, 0, 0, 2, 0] }), ["魂核", 2, -1]);
  assert.deepEqual(B.needs(g, F.tidePlans.tower[0]), ["潮晶", 4, 3]);
  assert.deepEqual(B.needs(g, { cost: [], scales: 3 }), ["龙鳞", 3, -2]);
  assert.deepEqual(g.s, start);
});
test("the ribbon persists across sessions and never changes the current quest", () => {
  const g = P.run(11),
    u = B.state();
  const task = g.task;
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) {
    assert(B.bookmark(g, i));
    B.open(P.run(11, F.load(JSON.stringify(g.s), 0)), u);
    assert.equal(u.page, i);
    assert(B.ribbon(g.s));
    assert(B.sheet(g, u).primary);
    assert.deepEqual(g.task, task);
    assert(B.bookmark(g, i));
    assert.equal(g.s.bookmark, 0);
  }
  for (const i of ["2", 2.5, -1, 9]) {
    assert(!B.bookmark(g, i));
    assert.throws(() => F.load(JSON.stringify({ ...g.s, bookmark: i }), 0));
  }
  B.open(g, u, 4);
  assert.equal(B.sheet(g, u).primary.action, "page");
  assert(g.enter(0));
  B.open(g, u);
  assert(!B.bookmark(g, 1));
  assert.equal(B.sheet(g, u).primary.action, "resume");
  assert.equal(g.s.quest, 0);
});
test("a completed campaign offers a voyage and the separate lighthouse coda", () => {
  const g = P.voyage(3, undefined, undefined, false, true),
    u = B.state();
  assert(g.s.saga.ending);
  assert.equal(B.progress(g.s), 16);
  B.open(g, u);
  assert.equal(u.page, 4);
  assert.equal(B.sheet(g, u).primary.action, "sail");
  assert.equal(B.path(g).primary.action, "voyage");
  const before = structuredClone(g.s);
  for (let i = 0; i < B.tabs.length; i++) {
    B.open(g, u, i);
    assert(B.sheet(g, u).line);
    assert(B.sheet(g, u).title);
    assert(B.sheet(g, u).prose);
  }
  assert.deepEqual(g.s, before);
});

test("A bookmarked road page returns to the earned stop after recall and points to the next undelivered letter", () => {
  const C = require("../../js/frost/caravan"),
    post = require("./postman");
  const fresh = P.run(31),
    u = B.state();
  B.open(fresh, u, 5);
  assert.equal(B.sheet(fresh, u).primary.action, "gates");
  const g = post.first(7);
  assert(B.bookmark(g, 5));
  B.open(g, u);
  assert.equal(B.sheet(g, u).primary.origin, 0);
  assert.equal(B.sheet(g, u).primary.action, "depot");
  assert(C.enter(g, 0));
  post.play(g, [1, 0], { until: (g) => g.caravan.j.stage === 1 });
  g.home();
  const k = P.run(7, F.load(JSON.stringify(g.s), g.s.time));
  B.open(k, u);
  assert.equal(u.page, 5);
  const place = C.stampName(k.s.road.journey);
  assert(B.ribbon(k.s).includes(place) && B.sheet(k, u).title.includes(place));
  assert(C.resume(k));
  post.play(k, [1, 1], { early: true, guard: true, repair: true });
  assert.equal(k.result, "victory");
  k.home();
  B.open(k, u);
  assert.match(B.sheet(k, u).shortage, /来信 1\/3/);
  assert.equal(B.sheet(k, u).side.origin, 1);
});

test("the first dungeon's instructions follow the current weapon without changing progression", () => {
  const W = require("../../js/frost/writ");
  const g = P.run(11);
  assert(g.forge(0));
  assert(g.claim());
  for (const w of W.weapons) {
    const draft = W.open(g);
    draft.blade = w.id;
    assert(W.confirm(g, draft));
    const before = structuredClone(g.s);
    const p = B.path(g);
    assert(p.prose.startsWith(w.name));
    assert(p.prose.includes(w.tip));
    assert.equal(p.primary.action, "atlas");
    assert.equal(p.side.action, "yard");
    assert.deepEqual(g.s, before);
  }
});

test("wandering, homemaking and the flag letters follow current progress without buying, claiming or playing", () => {
  const g = P.run(11),
    s = g.s;
  const tab = (n) => {
    const before = structuredClone(s);
    const u = B.state();
    B.open(g, u, n - 1);
    const m = B.sheet(g, u);
    assert.deepEqual(s, before);
    return m;
  };
  const routes = (m) => [m.primary.action, m.side.action, m.extra.action];
  assert.deepEqual(routes(tab(7)), ["wild", "wildLog", "wildRoad"]);
  assert.match(tab(7).prose, /按 Z 上鹿/);
  assert.match(B.sheet(g, { page: 6 }, "N5").prose, /按 N5 上鹿/);
  assert.deepEqual(routes(tab(8)), ["houseDesign", "housePlans", "houseTown"]);
  assert.deepEqual(routes(tab(9)), ["windpost", "moot", "courier"]);
  const silk = require("../../js/frost/road-silk");
  for (let i = 0; i < silk.places.length; i++) {
    for (const p of silk.places[i]) s.range.seen[p.id] = 1;
    assert(tab(7).shortage.includes("针稿 " + (i + 1) + " / 6"));
  }
  assert.equal(tab(7).side.action, "stitch");
  s.packtrain.boxes[2] = 2;
  assert.equal(tab(7).extra.action, "packtrain");
  assert.match(tab(7).shortage, /货箱 2 \/ 6/);
  s.paused = true;
  assert.match(tab(7).line, /休整/);
  s.flagstaff.level = 1;
  s.roost.wins[0] = 1;
  assert.match(tab(9).prose, /赢一场会猎/);
  s.moot.wins[0] = 1;
  assert.match(tab(9).primary.label, /回信/);
  assert.equal(s.moot.letters, 0);
  s.moot.letters = 1;
  assert.match(tab(9).prose, /第二地会猎/);
  s.moot.letters = 2;
  assert.match(tab(9).prose, /海岬/);
  s.moot.letters = 3;
  assert.deepEqual(routes(tab(9)), ["mootTour", "moot", "stitch"]);
});
test("a south quay shortcut retargets the last live address without storing a tile index in the ribbon", () => {
  const g = require("./first-snow").opening({ farm: true });
  const A = require("../../js/frost/borough").architect;
  const L = require("../../js/frost/lodge");
  const lots = g.s.civic.south.tiles.filter((a) => a.k === 1);
  assert(lots.length >= 2);
  const u = B.state();
  B.open(g, u, 7);
  assert(B.bookmark(g, 7));
  const address = () => B.sheet(g, u);
  assert.equal(address().primary.origin, lots[0].at);
  lots[1].craft = A.furnish(lots[1].craft || "000211112", L.template(3));
  assert.equal(address().side.action, "houseDoor");
  assert.equal(address().primary.action, "houseInside");
  assert.equal(address().side.origin, lots[1].at);
  assert.match(address().shortage, /自选内装 1 户/);
  g.s.civic.south = null;
  assert.equal(address().side.action, "housePlans");
  assert.equal(address().primary.origin, -1);
  assert.equal(g.s.bookmark, 7);
});
