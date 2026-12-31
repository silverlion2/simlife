"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { F, world } = require("./hunt-fixture");
const O = require("../../js/frost/outlands");
const K = require("../../js/frost/kites");
const S = require("../../js/frost/road-silk");
const W = require("../../js/frost/stitch");
const { R } = O;
test("every landmark belongs to one course, including border crossings and the two halves of an oath", () => {
  assert.deepEqual(
    S.places.map((row) => row.length),
    [8, 7, 9, 4, 3, 4]
  );
  const all = S.places.flat().sort((a, b) => a.id - b.id);
  assert.equal(all.length, R.sites.length);
  all.forEach((p, i) => assert.equal(p, R.sites[i]));
  const { g, s } = world();
  assert(g.roam());
  assert.equal(S.progress(s, 4).seen, 1);
  assert.equal(
    S.places.reduce((n, group) => n + group.filter((p) => O.charted(s, p)).length, 0),
    14
  );
  for (const i of [-1, 6, null, NaN, "1", 0.5]) assert.equal(S.take(s, i), null);
  for (const area of S.places.keys()) assert(!S.take(s, area));
  assert(!S.discover(g, { ...R.sites[31] }));
  assert(!R.seen(s, 31));
});

test("forest, forge, peaks, cutter, gate and wheat are editable and portable ordinary embroidery", () => {
  const s = F.initial(0);
  assert.equal(new Set([...W.samples, ...S.patterns]).size, W.samples.length + 6);
  assert.equal(new Set(S.names).size, 6);
  for (const [id, dots] of S.patterns.entries()) {
    assert.match(dots, /^[0-7]{625}$/);
    assert.match(S.colors[id], /^#[0-9a-f]{6}$/);
    assert(dots.replaceAll("0", "").length > 120);
    const art = { v: 1, on: true, edge: 0, dots };
    assert(W.valid({ stitch: art, tour: s.tour }));
    assert.deepEqual(W.decode(W.encode(art)), art);
    const copy = { ...s, stitch: art };
    assert.deepEqual(F.load(JSON.stringify(copy), s.time).stitch, art);
    assert.equal(S.take(s, id), null);
  }
});

test("six exploration rewards need no combat, fee, prior flag, claim transaction or extra save state", () => {
  const { g, s } = world();
  assert(g.roam());
  const before = structuredClone({ stock: s.stock, stitch: s.stitch, bag: s.bag, equip: s.equip });
  const notes = [];
  g.say = (message) => notes.push(message);
  for (const [id, row] of S.places.entries()) {
    const pending = row.filter((p) => !R.seen(s, p.id));
    while (pending.length > 1) {
      const p = pending.shift();
      assert(!S.discover(g, p));
      assert(!S.take(s, id));
    }
    const last = pending[0];
    assert(S.discover(g, last));
    assert.equal(notes.length, id + 1);
    assert(notes.at(-1).includes(S.names[id]));
    assert.equal(S.take(s, id), S.patterns[id]);
    assert(!S.discover(g, last));
    assert.deepEqual(S.progress(s, id), { seen: row.length, total: row.length, earned: true });
  }
  assert.equal(notes.length, 6);
  assert.deepEqual({ stock: s.stock, stitch: s.stitch, bag: s.bag, equip: s.equip }, before);
  assert(!s.range.stars.some(Boolean));
  assert(O.leave(g));
  const copy = F.load(JSON.stringify(s), s.time);
  for (let i = 0; i < 6; i++) assert.equal(S.take(copy, i), S.patterns[i]);
  assert.deepEqual(Object.keys(copy).sort(), Object.keys(F.initial(0)).sort());
});

test("both actual falcon survey and ground survey reveal the last site and announce the same pattern once", () => {
  for (const bird of [false, true]) {
    const { g, s } = world();
    assert(g.roam());
    const notes = [];
    g.say = (message) => notes.push(message);
    const a = S.places[4];
    for (const site of a.slice(0, -1)) S.discover(g, site);
    const p = a.at(-1);
    const at = R.door(p);
    if (bird) {
      assert(K.launch(g));
      Object.assign(g.range.scout, at, { fog: 0 });
    } else {
      Object.assign(g.h, at);
      g.range.survey = 0;
    }
    for (let k = 0; k < 18; k++) g.step(0.025);
    assert.equal(S.take(s, 4), S.patterns[4]);
    assert.equal(notes.filter((t) => t.includes(S.names[4])).length, 1);
    assert(!R.done(s, p.id));
  }
});

test("every uncharted entry leads within walking distance, never issues commands or opens its reward", () => {
  let hidden=0,early=0;
  for (const p of R.sites) {
    const {s,g}=world();
    assert(g.roam());
    const original=structuredClone(s);
    const mark=O.trail(g,p.id);
    assert.deepEqual(s,original);
    assert.equal(g.target,null);
    if(O.charted(s,p)){
      assert.deepEqual(mark,{type:"site",id:p.id});
      continue;
    }
    hidden++;
    assert.equal(mark.trace,p.id);
    assert(!O.to(g,{type:"site",id:p.id}));
    assert.equal(R.biome(mark.x,mark.z),R.biome(p.x,p.z));
    assert(R.gap(mark,p)<O.radius && R.gap(mark,p)>11.5);
    assert(R.free(mark.x,mark.z,.5));
    assert(R.clear(mark,R.door(p),.4));
    if(p.id%2)assert(O.ride(g));
    assert(O.travel(g,mark));
    g.range.pin=mark;
    for(let n=0;g.range.active&&n<2100;n++)g.step(.025);
    assert(!g.range.active && !g.target,p.name);
    assert(R.gap(g.h,p)<O.radius,p.name);
    if(R.seen(s,p.id)){
      // Passing the actual stone on the way resolves the order once.
      early++;
      const site={type:"site",id:p.id};
      assert.deepEqual(g.range.arrival,site);
      assert.deepEqual(g.range.pin,site);
      assert.deepEqual(O.trail(g,p.id),site);
    }else{
      assert.equal(g.range.arrival,mark);
      assert.equal(g.range.pin,mark);
      const n=R.gap(g.h,p);
      const goal={x:p.x+(g.h.x-p.x)*5/n,z:p.z+(g.h.z-p.z)*5/n};
      assert(R.clear(g.h,goal,.39),p.name);
      g.direction(p.x-g.h.x,p.z-g.h.z,true);
      for(let k=0;k<140&&!R.seen(s,p.id);k++)g.step(.025);
      g.direction(0,0,true);
      assert(R.seen(s,p.id),p.name);
      assert.deepEqual(g.range.pin,{type:"site",id:p.id});
    }
    assert.deepEqual(s.range.done,original.range.done);
    assert.deepEqual(s.bag,original.bag);
    assert.deepEqual(s.range.gather,original.range.gather);
  }
  assert.equal(hidden,21);
  assert(early>0&&early<hidden);
});
test("manual steering, a new pin, direct survey and falcon recall cannot resurrect the old search",()=>{
  const {g,s}=world();
  assert.equal(O.trail(g,22),null);
  assert(g.roam());
  for(const v of [null,-1,35,NaN,1.25,"14"])assert.equal(O.trail(g,v),null);
  const a=O.trail(g,23),b=O.trail(g,28);
  assert(O.travel(g,a));
  g.range.pin=a;
  g.direction(1,0);
  assert.equal(g.range.active,null);
  assert.equal(g.target,null);
  assert.equal(g.range.pin,a);
  g.direction(0,0);
  assert(O.travel(g,b));
  g.range.pin=b;
  O.reveal(g,{...R.sites[23]});
  assert(!R.seen(s,23));
  O.reveal(g,R.sites[23]);
  assert(g.range.active===b&&g.range.pin===b);
  g.direction(0,0,true);
  assert(K.launch(g));
  assert(!O.trail(g,28));
  Object.assign(g.range.scout,R.door(R.sites[28]),{fog:0});
  for(let i=0;i<15;i++)g.step(.025);
  assert(R.seen(s,28));
  assert(K.recall(g));
  assert.deepEqual(g.range.pin,{type:"site",id:28});
  assert.equal(g.target,null);
  assert.equal(g.range.active,null);
  assert(!s.range.done[28]);
  assert(O.leave(g));
  assert(g.roam());
  assert(!g.range.pin && !g.range.arrival);
  assert.deepEqual(O.trail(g,28),{type:"site",id:28});
});

test("the gold alternative bypasses active dens, survives real walking and never alters the normal road cache",()=>{
  const {s,g}=world();
  assert(g.roam());
  Object.assign(g.h,R.door(R.sites[3]));
  const v=O.trail(g,32);
  const q=O.to(g,v);
  const old=O.B.path(g.h,q);
  const state=structuredClone(s);
  const near=O.route(g,{...v,quiet:false},q,true);
  assert(!near.quiet);
  assert.deepEqual(near.way,old);
  assert(near.other?.length);
  const detour=O.route(g,v,q,true);
  assert(detour.quiet);
  assert.deepEqual(detour.way,near.other);
  assert.deepEqual(detour.other,old);
  assert.deepEqual(O.B.path(g.h,q),old);
  assert.deepEqual(s,state);
  let last=g.h;
  for(const node of detour.way){
    assert(R.clear(last,node,.39,.14));
    const steps=Math.ceil(R.gap(last,node)*3);
    for(let i=0;i<steps;i++){
      const t=i/steps;
      const p={x:last.x+(node.x-last.x)*t,z:last.z+(node.z-last.z)*t};
      for(const camp of R.camps)assert(R.gap(p,camp)>=O.B.margin-.01);
    }
    last=node;
  }
  assert(O.travel(g,v));
  assert.deepEqual([g.target,...g.range.path],detour.way);
  for(let n=0;g.range.active&&n<2200;n++){
    g.step(.025);
    assert(!g.range.anger,"steering crossed the pack's detection circle");
  }
  assert(!g.range.active);
  assert(R.gap(g.h,R.sites[32])<O.radius);
  assert.deepEqual(s.range.down,state.range.down);
  assert(!s.range.done[32]);
});
test("a cleared den or deliberate approach to a pack does not block its route",()=>{
  const {s,g}=world();
  assert(g.roam());
  const v=O.trail(g,18),q=O.to(g,v);
  const before=O.route(g,v,q,true);
  assert(before.other?.length);
  const camp=R.camps[0],direct=O.B.path(g.h,camp);
  assert.equal(O.B.detour(g.h,camp,direct,[camp]),null);
  s.range.down=R.camps.map(O.full);
  const after=O.route(g,v,q,true);
  assert(!after.quiet&&!after.other);
  assert.deepEqual(after.way,before.other);
  assert.equal(O.B.detour(g.h,camp,[],R.camps),null);
});
