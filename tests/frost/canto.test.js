"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const C = require("../../js/frost/canto");
const V = require("../../js/frost/voyage");
const P = require("./homecoming");

const restore = (s) => F.load(JSON.stringify(s), s.time);
const start = P.voyage(3, undefined, undefined, false, true).s;
const harbor = () => P.run(5, restore(start));

function atSea() {
  const g = harbor();
  assert(g.enter(C.zone));
  return g;
}
function until(g, pred, seconds = 10) {
  for (let n = 0; n < seconds * 40 && !pred() && !g.result; n++) g.step(0.025);
  assert(pred(), "event reached within " + seconds + "s");
}
function release(g) {
  const lock = g.enemies[0];
  g.hit(lock, 1e7, "direct");
  g.step(0.025);
  assert(!g.enemies.includes(lock));
}
function finish(g) {
  for (let i = 0; i < 3; i++) release(g);
  assert.equal(g.result, "victory");
}

test("existing harbors get an empty, locked coda with no gear, resource or level changes", () => {
  const s = F.initial(0);
  assert.equal(s.level, 1);
  assert.equal(s.buildings.length, 3);
  assert(s.equip.every((item) => !item.plus));
  for (const orig of [s, start]) {
    const q = structuredClone(orig);
    delete q.canto;
    assert.deepEqual(restore(q), orig);
  }
  const g = P.run(9, s);
  assert(!g.enter(C.zone));
  assert(!g.accessible(C.zone));
  for (const patch of [
    { wins: [1, 0, 0], best: [1, 0, 0] },
    { version: 2 },
    { honors: 1 },
    { lamp: 4 },
    { wins: [0, 0] },
    { best: [-1, 0, 0] },
    { broken: 2 },
  ])
    assert.throws(() => restore({ ...s, canto: { ...s.canto, ...patch } }));
});

test("the harbor must greet the fleet, then release its first whale before a revised route unlocks", () => {
  const g = harbor();
  g.s.saga.ending = false;
  assert(!g.enter(C.zone));
  assert(V.homecoming(g));
  for (const rank of [-1, 0, 1.4, "1", 2, 3, 4]) assert(!g.enter(C.zone, rank));
  assert(!g.enter(C.zone, 1, 1));
  assert(!g.explore(C.zone));
  assert(!g.equipSigil(C.zone));
  assert(g.enter(C.zone));
  assert(!g.enter(0));
  assert.equal(g.s.canto.lamp, 0);
  assert(!C.illuminate(g, 1));
});

test("a fresh campaign can reach the whale and break all three stays with normal abilities", () => {
  const g = harbor();
  assert(g.enter(C.zone));
  assert.equal(P.duel(g), "victory");
  assert.equal(g.finale.broken, 3);
  assert.equal(g.summary.kills, 1);
  assert(g.s.fights[0].zone === C.zone);
  assert(g.s.fights[0].mode === 6);
  assert.deepEqual(restore(g.s), g.s);
});

test("the shadow belongs to the far side of the stay, correct on either heading", () => {
  const e = { x: 1.1, z: -1.6 };
  for (const sign of [1, -1]) {
    const p = { x: 0, z: -sign * 10.7, dx: 0, dz: sign };
    assert(C.back(p, e, { x: e.x, z: e.z + sign * 2 }));
    assert(!C.back(p, e, { x: e.x + 2, z: e.z + sign * 2 }));
    assert(!C.back(p, e, { x: e.x, z: e.z - sign * 2 }));
  }
  const g = atSea();
  assert(!g.combatFloor(7, 7));
  assert(g.combatFloor(C.radius, 0));
  until(g, () => g.finale.openings === 1);
  assert.equal(g.finale.solved, 1);
  assert.equal(g.tally.taken, 0);
  assert(C.damage(g.finale, 100) > C.damage(C.begin(), 100) * 3);
  g.h.hp -= 72;
  const before = g.finale.window;
  assert(g.dispatch());
  assert.equal(g.finale.assists, 1);
  assert(g.finale.window > before);
  assert(!g.dispatch());
  assert.equal(g.finale.assists, 1);
});

test("a crossing sweep hits once away from the stay, with no frame-rate dependent protection", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const g = atSea();
    let hits = 0;
    g.h.x = 4;
    g.emit = (name) => {
      if (name === "hurt") hits++;
    };
    for (let t = 0; t < 5; t += dt) g.step(dt);
    assert.equal(hits, 1);
    assert.equal(g.finale.solved, 0);
  }
});

test("a harpoon tracks, locks, then stops at the metal in front of its target", () => {
  const g = atSea();
  release(g);
  const e = g.enemies[0];
  g.h.x = e.x - 1.95;
  g.h.z = e.z;
  until(g, () => g.finale.attacks[0]?.age >= 1.52);
  const p = g.finale.attacks[0];
  assert(C.aimed(p, e));
  const aim = [p.dx, p.dz];
  g.h.z += 0.12;
  until(g, () => g.finale.openings === 1);
  assert.deepEqual([p.dx, p.dz], aim);
  assert.equal(g.finale.solved, 2);
  assert.equal(g.tally.taken, 0);
});

test("a lightning strike opens the last wheel only if baited then evaded", () => {
  for (const exit of [false, true]) {
    const g = atSea();
    release(g);
    release(g);
    const e = g.enemies[0];
    g.h.x = e.x;
    g.h.z = e.z + 1.68;
    until(g, () => g.finale.attacks[0]?.age >= 1.31);
    if (exit) g.direction(0, 1);
    until(g, () => g.finale.attacks[0]?.spent);
    assert.equal(g.finale.solved, exit ? 4 : 0);
    assert.equal(g.tally.taken > 0, !exit);
  }
});

test("retreat, death and a mid-run save cannot claim loot or debit an unfinished voyage", () => {
  const g = harbor();
  assert(V.start(g, 1));
  const a = structuredClone(g.s.saga);
  const before = structuredClone(g.s.canto);
  const kills = g.s.kills;
  assert(g.enter(C.zone));
  release(g);
  assert(!C.settle(g));
  release(g);
  const partial = restore(g.s);
  assert.deepEqual(partial.canto, before);
  assert.deepEqual(partial.saga, a);
  assert.equal(g.s.kills, kills);
  g.finish(false);
  assert.equal(g.result, "defeat");
  assert.deepEqual(g.s.saga, a);
  assert.deepEqual(g.s.canto, before);
  assert.equal(g.s.fights[0].result, 0);
  g.home();
  assert.equal(g.finale, null);
  assert(g.enter(C.zone));
  assert.equal(g.wave, 1);
  finish(g);
  assert.deepEqual(g.s.saga.voyage, a.voyage);
  assert.equal(g.s.saga.wins, a.wins);
  assert.equal(g.s.kills, kills + 1);
});

test("first clear, replay, difficulty and light choices settle atomically and exactly once", () => {
  const g = harbor();
  const originals = structuredClone(g.s.wins);
  const a = g.s.saga,
    clock = a.wins;
  let dust = a.dust;
  for (const rank of [1, 1, 2, 3]) {
    const first = !g.s.canto.wins[rank - 1];
    assert(g.enter(C.zone, rank));
    finish(g);
    assert(g.finale.first === first);
    const reward = rank + (first ? 2 : 0);
    dust += reward;
    assert.equal(a.dust, dust);
    assert.equal(g.s.saga.wins, clock);
    assert.deepEqual(g.s.wins, originals);
    assert.equal(g.summary.core, rank * 5);
    const snapshot = structuredClone(g.s);
    assert(!C.settle(g));
    g.finish(true);
    g.step(0.025);
    assert.deepEqual(restore(g.s), snapshot);
    g.home();
    if (rank === 1) {
      assert.equal(g.s.canto.lamp, 1);
      assert(!C.illuminate(g, 2));
    }
  }
  assert(!g.enter(C.zone, 4));
  assert.equal(g.clears(C.zone), 4);
  assert.deepEqual(g.s.canto.wins, [2, 1, 1]);
  assert(!C.illuminate(g, 4));
  assert(C.illuminate(g, 3));
  assert(!C.illuminate(g, 3));
  assert(C.illuminate(g, 0));
  assert.deepEqual(restore(g.s), g.s);
});

test("two honors can be earned on separate crossings and unlock the pale ceremonial metal", () => {
  const g = atSea();
  finish(g);
  assert.equal(g.s.canto.honors, 2);
  g.home();
  assert(g.enter(C.zone));
  until(g, () => g.finale.solved === 1);
  release(g);
  Object.assign(g.h, { x: -4.77, z: -0.46 });
  until(g, () => g.finale.solved === 3);
  release(g);
  Object.assign(g.h, { x: 2.25, z: 0.41 });
  until(g, () => g.finale.attacks[0]?.age >= 1.29);
  g.direction(0, 1);
  until(g, () => g.finale.solved === 7);
  g.hurt(10);
  release(g);
  assert.equal(g.s.canto.honors, 3);
  assert.equal(g.finale.honors, 1);
  g.home();
  assert(C.illuminate(g, 4));
  assert.deepEqual(restore(g.s), g.s);
});

test("later crossings reverse fronts, pair harpoons and leave shock rings after lightning", () => {
  const g = atSea();
  finish(g);
  g.home();
  assert(g.enter(C.zone, 2));
  finish(g);
  g.home();
  assert(g.enter(C.zone, 3));
  const c = g.finale;
  until(g, () => c.attacks[0]?.kind === 0);
  assert.equal(c.attacks[0].dz, 1);
  until(g, () => c.attacks.some((p) => p.kind === 1));
  assert.equal(c.attacks.filter((p) => p.kind === 1).length, 2);
  until(g, () => c.attacks.some((p) => p.kind === 0 && p.dz < 0));
  release(g);
  release(g);
  until(g, () => c.attacks.some((p) => p.kind === 3));
  assert(c.attacks.some((p) => p.kind === 0));
});

test("a shielded bolt terminates even if the knight stands forward and wide, then returns to its lane", () => {
  for (const dt of [1/10,1/30,1/60,1/144]) {
    const g=atSea();
    release(g);
    const e=g.enemies[0], c=g.finale;
    Object.assign(g.h,{x:e.x-1.94,z:e.z});
    until(g,()=>c.attacks[0]?.age>=1.5);
    const shot=c.attacks[0];
    assert(C.sheltered(shot,e,g.h));
    assert.equal(C.guide(g).tone,"clear");
    Object.assign(g.h,{x:e.x+2,z:e.z+3});
    const cap=g.time+2;
    while(!shot.caught&&g.time<cap)g.step(dt);
    assert(shot.caught&&shot.spent);
    Object.assign(g.h,{x:e.x-4,z:e.z});
    for(let t=0;t<0.33;t+=dt)g.step(dt);
    assert.equal(g.tally.taken,0);
    assert.deepEqual(c.calls,[0,1,0,0]);
    assert.deepEqual(c.links,[0,1,0]);
    assert.deepEqual(c.wounds,[0,0,0,0]);
  }
});

test("crossing in front of an aligned bolt is dangerous, with no double hit on the lock",()=>{
  for(const dt of [1/10,1/30,1/120]){
    const g=atSea();
    release(g);
    const e=g.enemies[0],c=g.finale;
    // Force collinearity with the starboard battery and leave enough room
    // for the hero to take a body hit before the shot reaches metal.
    const x=e.x+2.2,z=e.z+(-1.82-e.z)*2.2/(10.7-e.x);
    Object.assign(g.h,{x,z});
    until(g,()=>c.attacks[0]?.age>=1.5);
    const shot=c.attacks[0];
    assert(C.aimed(shot,e)&&!C.sheltered(shot,e,g.h));
    assert.equal(C.guide(g).tone,"risk");
    for(let t=0;t<1.75;t+=dt)g.step(dt);
    assert(shot.spent&&!shot.caught);
    assert.equal(c.last,1);
    assert.deepEqual(c.links,[0,0,0]);
    assert(g.tally.taken>0);
    assert.deepEqual(c.wounds,[0,g.tally.taken,0,0]);
    assert.match(C.lesson(c),/弩箭/);
  }
});
test("dual warnings choose the imminent collision, then the remaining shot",()=>{
  const g=atSea();
  finish(g);
  g.home();
  assert(g.enter(C.zone,2));
  finish(g);
  g.home();
  assert(g.enter(C.zone,3));
  release(g);
  const c=g.finale,e=g.enemies[0];
  Object.assign(g.h,{x:e.x+2,z:e.z});
  until(g,()=>c.attacks.length===2&&c.attacks[1].age>0.02);
  assert.match(C.guide(g).text,/双弩/);
  assert.equal(C.guide(g).tone,"clear");
  until(g,()=>c.attacks[0]?.spent&&c.attacks.length>1);
  assert.match(C.guide(g).text,/弩炮/);
  until(g,()=>c.attacks.length===0);
  assert.equal(c.calls[1],2);
  assert.equal(c.links[1],1);
  assert.equal(c.last,1);
});
test("a lethal strike reports the actual wound, even after the encounter closes",()=>{
  const g=atSea();
  g.h.x=4;
  g.h.hp=1;
  until(g,()=>g.result==="defeat");
  assert.equal(g.finale.last,0);
  assert.equal(g.finale.wounds[0],1);
  assert.match(C.lesson(g.finale),/潮墙/);
  assert.equal(C.total(g.s),0);
});
