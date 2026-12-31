"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {world,F}=require("./hunt-fixture");
const G=require("../../js/frost/arsenal");
const S=require("../../js/frost/spoor");
const O=require("../../js/frost/outlands");
const T=require("../../js/frost/storm");
const K=require("../../js/frost/kits");
const {R}=O;
function ready(id,rank=0) {
 const o=world(483),{g,s}=o;
 assert(g.roam());
 for(const p of R.sites) if (p.kind==="cairn"&&p.zone===id){
   Object.assign(g.h,R.door(p));
   assert(O.interact(g,{id:p.id}));
 }
 const l=S.lairs[id];
 Object.assign(g.h,{x:l.x,z:l.z+3.82});
 O.remember(g);
 if(rank){
   s.range.stars[id]=1;
   s.storm.wins[id]=s.storm.ranks[id]=rank-1;
   for(let j=0;j<rank-1;j++)s.storm.best[3*id+j]=30000;
 }
 const bond=S.begin(g,id,rank);
 assert(bond);
 for(let i=0;i<120&&!bond.cast;i++)g.step(.025);
 assert(bond.cast);
 return {...o,id,l,bond,e:bond.foe,c:bond.cast};
}
const until=({g,bond,c},time)=>{
 for(let i=0;i<220&&bond.cast&&c.age+1e-8<time;i++)g.step(Math.min(.025,time-c.age));
};
function points(o) {
 const {c,id}=o, p=c.zones[0];
 const visit=S.location(p,id===1?.75:.5,id===0?.791:id===1?.69:.52);
 const start=S.location(p,id===0?1.6:id===1?.75:1.16,id===0?.791:id===1?1.34:.52);
 assert(!S.safeInk(c,start));
 assert(S.safeInk(c,visit));
 return {visit,start};
}
function sign(o) {
 const {g,c,e,bond}=o;
 const {visit,start}=points(o);
 Object.assign(g.h,start);
 until(o,c.first+.061);
 assert(!c.hit);
 assert(S.signing(c));
 assert.match(S.cue(bond,g.h),/踏回/);
 Object.assign(g.h,visit);
 until(o,c.first+.108);
 assert(bond.ribbon&&e.opening>1.7&&e.turned);
 assert(!S.signing(c));
 assert.equal(g.tally.openings,1);
 assert.equal(bond.traced,0);
}
const claim=(o,raw=10)=>o.g.hit(o.e,raw,"blade");
function kill(o) {
 o.g.random=()=>.92;
 o.g.hit(o.e,o.e.max*10);
 assert.equal(o.g.range.spoor,null);
}
const load=s=>F.load(JSON.stringify(s),s.time);
test("the spent silhouette subtracts the second danger, including the centre of a wolf cross",()=>{
 for(let id=0;id<3;id++){
  const {c}=ready(id);
  let available=0,blocked=0;
  for(const zone of c.zones.filter(z=>z.time===c.first)){
    for(let i=0;i<=16;i++)for(let j=0;j<=32;j++){
       const p=S.location(zone,i/16,j/32);
       const danger=c.zones.some(z=>z.time===c.last&&S.covers(z,p));
       assert.equal(S.safeInk(c,p),!danger);
       if(danger)blocked++;
       else available++;
    }
  }
  assert(available>180);
  assert.equal(blocked>0,id===0);
 }
});
test("one real return, never a periodic burn or a copied foe, can secure the rare floor",()=>{
 for(let id=0;id<3;id++){
  const o=ready(id),{e,g,bond,s}=o;
  sign(o);
  S.pursue(g,{...e});
  assert.equal(bond.traced,0);
  g.hit(e,1,"scorch");
  assert(e.opening>0);
  assert.equal(bond.traced,0);
  claim(o);
  assert.equal(g.tally.returns,1);
  assert.equal(bond.traced,1);
  assert(!e.opening);
  assert.match(S.cue(bond,g.h),/追斩成功/);
  S.pursue(g,e);
  claim(o);
  assert.equal(bond.traced,1);
  kill(o);
  assert.equal(s.range.stars[id],1);
  assert.equal(load(s).bag.at(-1).tier,2);
  const ordinary=ready(id);sign(ordinary);kill(ordinary);
  assert.equal(load(ordinary.s).bag.at(-1).tier,0);
 }
});
test("standing in danger, missing the follow-up and walking out give no new prize",()=>{
 for(let id=0;id<3;id++){
  const o=ready(id),{g,e,c,bond}=o;
  Object.assign(g.h,points(o).visit);
  until(o,c.first+.31);
  assert(c.hit&&!S.signing(c));
  assert(!bond.ribbon);
  claim(o);
  assert.equal(bond.traced,0);
  assert.equal(e.turned??false,false);
  const late=ready(id);
  sign(late);
  for(let i=0;i<90;i++)late.g.step(.025);
  assert(!late.e.opening);
  claim(late);
  assert.equal(late.bond.traced,0);
  const lost=ready(id,1);
  sign(lost);claim(lost);
  Object.assign(lost.g.h,R.spawn);
  lost.g.step(.02);
  assert(!lost.g.range.spoor);
  assert(!load(lost.s).storm.offers[id]);
  assert(!S.fallen(lost.g,lost.e));
 }
});
test("storm echoes are sealed only by a real return, and survive save, full inventory and travel",()=>{
 for(let i=0;i<3;i++){
   const o=ready(i,1);
   const {g,s,l,bond}=o;
   sign(o);claim(o);kill(o);
   assert.equal(bond.traced,1);
   const ticket=s.storm.offers[i];
   assert.equal(ticket.echo,true);
   const before=structuredClone(s);
   const slot=T.slots[i][2],primary=T.preview(s,i,slot);
   const shadow=T.preview(s,i,slot,1);
   assert.notDeepEqual(primary,shadow);
   assert.deepEqual(s,before);
   assert(!T.claim(g,l,slot,ticket,2));
   assert(!T.claim(g,l,slot,{...ticket},1));
   s.bag=Array.from({length:K.carry},()=>structuredClone(primary));
   s.kits.chest=Array.from({length:K.capacity},()=>structuredClone(primary));
   assert(!T.claim(g,l,slot,ticket,1));
   assert.equal(s.storm.offers[i],ticket);
   const next=load(s);
   assert(next);
   const seen=next.storm.offers[i];
   assert.deepEqual(seen,ticket);
   const resume=new F.World(next);
   assert(resume.roam());
   next.kits.chest.pop();
   assert.deepEqual(T.claim(resume,l,slot,seen,1),shadow);
   assert.equal(next.storm.offers[i],null);
   assert(!T.claim(resume,l,slot,seen));
   assert.deepEqual(load(next).kits.chest.at(-1),shadow);
   for(const bad of [false,null,1,"yes",{}]){
     before.storm.offers[i].echo=bad;
     assert(!T.valid(before));
   }
 }
});
test("each temper pair keeps the same power, set, rarity and sockets while changing attribute and silhouette",()=>{
 for(let id=0;id<3;id++){
   const {s}=ready(id,3);
   for(const slot of T.slots[id])for(const rank of [1,2,3])for(const charged of [false,true]){
     for(const seed of [1,5,18521,883883,999999999]) {
       const item={rank,tier:rank===3?3:2,charged,seed};
       s.storm.offers[id]=item;
       const ord=T.preview(s,id,slot);
       assert(!T.preview(s,id,slot,1));
       item.echo=true;
       assert.deepEqual(T.preview(s,id,slot),ord);
       const alt=T.preview(s,id,slot,1);
       for(const invalid of [-1,2,"0",true,.5,NaN])assert(!T.preview(s,id,slot,invalid));
       assert(G.validItem(alt));
       for(const prop of ["slot","base","tier","bonus","plus"])assert.equal(ord[prop],alt[prop]);
       for(const prop of ["holes","family"])assert.equal(ord.imprint[prop],alt.imprint[prop]);
       assert.notEqual(ord.attr,alt.attr);
       assert.notEqual(ord.imprint.skin,alt.imprint.skin);
       assert.notDeepEqual(ord.imprint.mods,alt.imprint.mods);
       if(charged)assert.equal(alt.imprint.holes,alt.tier);
     }
   }
 }
});
