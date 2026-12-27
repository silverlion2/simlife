"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const P = require("./homecoming");
const B = require("../../js/frost/fieldbook");
const K = require("../../js/frost/kits");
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
  assert.deepEqual(loaded.s.stock, s.stock.map((x, i) => x + [15, 15, 2, 0, 35][i]));
  assert.deepEqual(loaded.s.kits.chest, s.kits.chest);
  assert.notEqual(loaded.task[0], g.task[0]);

  // A previously visited locker, receipt or skin is not itself proof.
  const dismantled = reopen();
  assert(K.transfer(dismantled, true, [0]));
  assert(dismantled.salvage(dismantled.s.bag.length - 1));
  assert(!dismantled.claim());
  assert.equal(B.path(dismantled).primary.action, "forge");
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
  for (const i of [1, 2, 3, 4, 5]) {
    assert(B.bookmark(g, i));
    B.open(P.run(11, F.load(JSON.stringify(g.s), 0)), u);
    assert.equal(u.page, i);
    assert(B.ribbon(g.s));
    assert(B.sheet(g, u).primary);
    assert.deepEqual(g.task, task);
    assert(B.bookmark(g, i));
    assert.equal(g.s.bookmark, 0);
  }
  for (const i of ["2", 2.5, -1, 6]) {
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

test("A bookmarked road page returns to the earned stop after recall and points to the next undelivered letter",()=>{
  const C=require("../../js/frost/caravan"), post=require("./postman");
  const fresh=P.run(31),u=B.state();
  B.open(fresh,u,5);
  assert.equal(B.sheet(fresh,u).primary.action,"gates");
  const g=post.first(7);
  assert(B.bookmark(g,5));
  B.open(g,u);
  assert.equal(B.sheet(g,u).primary.origin,0);
  assert.equal(B.sheet(g,u).primary.action,"depot");
  assert(C.enter(g,0));
  post.play(g,[1,0],{until:g=>g.caravan.j.stage===1});
  g.home();
  const k=P.run(7,F.load(JSON.stringify(g.s),g.s.time));
  B.open(k,u);
  assert.equal(u.page,5);
  const place=C.stampName(k.s.road.journey);
  assert(B.ribbon(k.s).includes(place)&&B.sheet(k,u).title.includes(place));
  assert(C.resume(k));
  post.play(k,[1,1],{early:true,guard:true,repair:true});
  assert.equal(k.result,"victory");
  k.home();
  B.open(k,u);
  assert.match(B.sheet(k,u).shortage,/来信 1\/3/);
  assert.equal(B.sheet(k,u).side.origin,1);
});

test("the first dungeon's instructions follow the current weapon without changing progression", () => {
  const W = require("../../js/frost/writ");
  const g = P.run(11);
  assert(g.forge(0));
  assert(g.claim());
  for (const w of W.weapons) {
    const draft = W.open(g);
    draft.blade = w.id;
    assert(W.confirm(g,draft));
    const before = structuredClone(g.s);
    const p = B.path(g);
    assert(p.prose.startsWith(w.name));
    assert(p.prose.includes(w.tip));
    assert.equal(p.primary.action,"atlas");
    assert.equal(p.side.action,"yard");
    assert.deepEqual(g.s,before);
  }
});
