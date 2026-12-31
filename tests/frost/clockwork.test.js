"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {world,F}=require("./hunt-fixture");
const C=require("../../js/frost/clockwork");
const O=require("../../js/frost/outlands");
const B=require("../../js/frost/borough");
const L=require("../../js/frost/lodge");
const A=B.architect;
const X=require("../../js/frost/folio");
const H=require("../../js/frost/hearth-tales");
const restored=s=>F.load(JSON.stringify(s),s.time);
const all=()=>({range:{done:Array(O.R.sites.length).fill(1)}});
const actions=[1,-1,2,-2];
function read(g,i) {
 const p=C.stones[i];
 Object.assign(g.h,O.R.door(p));
 O.remember(g);
 const target=O.spot(g);
 assert.equal(target.id,p.id);
 return O.interact(g,target);
}
function fit(s,i) {
 const q=C.tray(s,i);
 let j=0;
 while(!q.solved) {
   assert(++j<20);
   assert(C.turn(s,q,C.hint(q).key));
 }
 return q;
}
test("both dials can reach every mark and a hint always shortens the remaining route",()=>{
 const s=all();
 assert.equal(C.models.length,6);
 assert.equal(C.models.length,C.stones.length);
 for (const [i,m] of C.models.entries()){
   assert.equal(C.stones[i].id,i+20);
   assert.equal(m.name,L.fields[4][1][10+i]);
   assert.equal(C.hint(C.tray(s,i)).left,2+i);
   for(let h=0;h<12;h++) for(let k=0;k<12;k++){
     const q=C.tray(s,i);
     q.hands=[h,k];
     const {left,key}=C.hint(q);
     if(!key){
       assert.equal(left,0);assert.deepEqual(q.hands,m.target);
       continue;
     }
     const next=actions.map(n=>C.step(i,q.hands,n));
     assert.equal(Math.min(...next.map(hands=>C.hint({id:i,hands}).left)),left-1);
     assert(next.every((point,j)=>C.step(i,point,-actions[j]).join()===[h,k].join()));
     assert(C.turn(s,q,key));
     assert.equal(C.hint(q).left,left-1);
     assert.equal(q.solved,left===1);
     if(!q.solved){
       assert.equal(C.undo(q),-key);
       assert.deepEqual(q.hands,[h,k]);
       assert.equal(q.turns,0);
     }
   }
 }
 assert.equal(C.mark(-13),11);
 assert.equal(C.mark(-12),12);
 assert.equal(C.mark(36),12);
 assert(!s.range.clocks);
});
test("read six real stones in any order, keep repairs and no equipment, timing or resource changes",()=>{
 const {g,s}=world(3);
 assert(g.roam());
 for (const i of [4,0,2,1,5,3]) {
   const fresh=C.tray(s,i);
   assert.equal(C.turn(s,fresh,1),false);
   assert.equal(C.mend(s,fit(all(),i)),false);
   assert.match(read(g,i).text,new RegExp(C.models[i].name));
   const before=structuredClone(s);
   const q=fit(s,i);
   assert.deepEqual(s,before);
   assert.equal(C.mend(s,q),true);
   assert.equal(C.mend(s,q),false);
   assert(C.running(s,i));
   assert(!C.turn(s,q,2));
   const ref=structuredClone(s);
   if(!before.range.clocks)delete ref.range.clocks;
   else ref.range.clocks=before.range.clocks;
   assert.deepEqual(ref,before);
   assert.deepEqual(restored(s),s);
   assert(!read(g,i).text.includes("修「"));
   const replay=C.tray(s,i);
   assert(replay.solved);
   assert(C.reset(replay));
   while(!replay.solved)C.turn(s,replay,C.hint(replay).key);
   assert.equal(C.mend(s,replay),false);
   assert(C.running(s,i));
 }
 assert.equal(s.range.clocks,63);
 assert(O.leave(g));
 assert.equal(restored(s).range.clocks,63);
});
test("saves predating the clockmaker stay byte compatible, impossible or extra repairs are invalid",()=>{
 const {g,s}=world(12);
 assert(g.roam());read(g,0);
 assert.equal(JSON.stringify(restored(s)),JSON.stringify(s));
 for(const bad of [0,-1,1.5,"1",null,[1],2,3,64,65537,4294967297]){
   const a=structuredClone(s);
   a.range.clocks=bad;
   assert(!O.valid(a));
   assert.throws(()=>restored(a));
 }
 s.range.clocks=1;
 s.range.ticket=1;
 assert(!O.valid(s));
 assert.throws(()=>restored(s));
});
test("a house carries only the case over a plan transfer and existing pictures keep their codes",()=>{
 const template=L.template(0),s=all();
 for(let n=0;n<16;n++){
   const plan={...template,look:[3,2,0,1,n]};
   const raw=L.pack(plan);
   assert(raw.startsWith("~H13201"+n.toString(16).toUpperCase()));
   assert(raw.length<=L.max);
   assert.equal(L.pack(L.read(raw)),raw);
   const craft=A.furnish(A.empty||"000000000",plan);
   assert(A.valid(1,craft));
   const f=F.initial(0);
   const q=B.quote(f,[{...B.place(5,1),craft}]);
   assert.equal(q.error,"");
   const encoded=X.encode(X.bind(q.tiles));
   assert(!encoded.includes("clocks"));
   const list=X.read(encoded).draft;
   const t=list.find(t=>t.at===5);
   assert.deepEqual(A.room(t.craft),L.read(raw));
   assert.equal(X.details(list).frames,+(n>=4&&n<10));
   if(n<10)continue;
   const i=n-10;
   assert.equal(C.running(f,i),false);
   assert.match(H.tales(f,t,plan)[1].title,/停住/);
   C.mend(s,fit(s,i));
   const stories=H.tales(s,t,plan);
   assert.equal(stories[1].text,C.models[i].voice);
   assert.match(stories[1].title,/炉上/);
 }
});
test("long repairs cap undo, reject invalid inputs and reset independently of the save",()=>{
 const s=all(),q=C.tray(s,5);
 for(let j=0;j<5000;j++)assert(C.turn(s,q,j%2?1:-1));
 assert.equal(q.history.length,64);
 for(let j=0;j<64;j++)assert(C.undo(q));
 assert.equal(C.undo(q),0);
 for(const n of [NaN, 3, 0, -3, 1.5, "", true]) assert(!C.turn(s,q,n));
 for(const i of [-1,6,NaN,0.5,null,"1"]) assert.equal(C.tray(s,i),null);
 q.solved=true;
 assert(!C.mend(s,q));
 C.reset(q);
 assert.deepEqual(q,C.tray(s,5));
});

test("six distinct repairs deliver one editable pattern without changing the active arms",()=>{
 const s=all(),W=require("../../js/frost/stitch"),H=require("../../js/frost/heraldry");
 assert.equal(C.emblem,"归时翼");
 assert.equal(C.silk.length,W.size*W.size);
 assert.match(C.silk,/^[0-7]+$/);
 assert(!W.samples.includes(C.silk));
 assert.equal(C.tally(s),0);
 assert.equal(C.gift(s),null);
 for(const i of [3,1,5,2,4,0]){
   const q=fit(s,i),n=C.tally(s);
   assert.equal(C.gift(s),null);
   assert(C.mend(s,q));
   assert(!C.mend(s,q));
   assert.equal(C.tally(s),n+1);
 }
 assert.equal(C.gift(s),C.silk);
 for(let clocks=0;clocks<63;clocks++)assert.equal(C.gift({range:{clocks}}),null);
 const packet={...W.initial(),on:true,dots:C.gift(s)};
 assert.equal(W.decode(W.encode(packet)).dots,C.silk);
 assert.equal(H.read(H.encode({...H.initial(),dots:C.silk})).dots,C.silk);
});
