"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const B=require("../../js/frost/borough");
const G=require("../../js/frost/harbor-drawings");
const X=require("../../js/frost/folio");
const F=require("../../js/frost/model");
const T=require("../../js/frost/hearth-tales");
const C=require("../../js/frost/civic");
const L=require("../../js/frost/lodge");
const roomAt=(s,at)=>s.civic.south.tiles.find(t=>t.at===at);
const load=s=>F.load(JSON.stringify(s),s.time);
const lots=B.ground.filter(at=>at!==B.gate);
const move=(from,at,r=0)=>({op:"move",from,at,r});
function build(g,ops){
  const q=B.quote(g.s,ops);
  assert.equal(q.error,"");
  assert(q.afford);
  assert(C.develop(g,q));
}
function start(){
  const g=new F.World(F.initial(0),()=>{});
  build(g,X.preview(g.s,[],G.make(0).draft).ops);
  C.advance(g.s,F.route(g.s),C.pace*4);
  return g;
}
test("every household has its own full name and all six hosts have original histories",()=>{
 const names=new Set(),stories=new Set(),ids=new Set();
 for(const at of lots){
   const t={at,k:1,c:1},h=T.resident(t);
   ids.add(h.id);
   const full=h.family+"·"+h.name;
   assert(!names.has(full));
   names.add(full);
   const a=T.tales(F.initial(0),t,L.template(0));
   assert.equal(a.length,3);
   stories.add(a[0].text);
   assert(new Set(a.flatMap(i=>[i.text,i.reply])).size===6);
   assert(a.every(({text,reply})=>text&&reply&&!/[<>&]/.test(text+reply)));
 }
 assert.equal(names.size,194);
 assert.equal(stories.size,6);
 assert.equal(ids.size,6);
});
test("current room objects, empty shelves and the six player picture slots affect the story without writing a save",()=>{
 const g=start(),snap=structuredClone(g.s),t=roomAt(g.s,5),memories=new Set();
 for(let k=1;k<L.names.length;k++){
   const a=T.tales(g.s,t,{look:[0,0,0,0,0],items:[{k,at:0,c:0,r:0}]});
   assert.equal(a[1].title,"屋里的"+L.names[k]);
   memories.add(a[1].text);
 }
 assert.equal(memories.size,16);
 const room=L.blank();
 assert.equal(T.tales(g.s,t,room).length,2);
 for(let j=0;j<6;j++){
   room.look[4]=4+j;
   assert.equal(T.tales(g.s,t,room).length,2);
   const works=[];
   works[j]={};
   assert.match(T.tales({gallery:{works}},t,room)[1].title,/风景/);
 }
 assert.deepEqual(g.s,snap);
});
test("renovating, moving, refilling the old plot and switching computers keep the original family",()=>{
 const g=start(),s=g.s;
 const family=T.resident(roomAt(s,5));
 assert.equal(roomAt(s,5).kin,undefined);
 const before=structuredClone(s);
 assert(!B.quote(s,[move(5,53)]).error);
 assert.deepEqual(s,before);
 // New construction, just enough stock to pay for it.
 s.stock[0]+=6;
 build(g,[move(5,53),B.place(5,1)]);
 const shifted=roomAt(s,53),next=roomAt(s,5);
 assert.equal(shifted.kin,5);
 assert.equal(T.door(before.civic.south.tiles,5),5);
 assert.equal(T.door(s.civic.south.tiles,5),53);
 assert.equal(T.door(s.civic.south.tiles,B.household(next)),5);
 assert.equal(T.door(s.civic.south.tiles,null),-1);
 assert.equal(T.door(s.civic.south.tiles.filter(t=>t!==shifted),5),-1);
 assert.deepEqual(T.resident(shifted),family);
 assert.notDeepEqual(T.resident(next),family);
 build(g,[{op:"finish",at:53,k:1,craft:"203122211",c:3,r:2}]);
 assert.deepEqual(T.resident(roomAt(s,53)),family);
 assert.deepEqual(load(s),s);
 assert(!X.encode(X.bind(s.civic.south.tiles)).includes('"kin"'));
 build(g,[move(5,54),move(53,5),move(54,53)]);
 assert.deepEqual(T.resident(roomAt(s,5)),family);
 assert.equal(roomAt(s,5).kin,undefined);
 assert.deepEqual(load(s),s);
});
test("neither an address collision nor a craft with an invalid tenant can enter a loaded campaign",()=>{
 const {s}=start();
 for(const [at,id] of [[5,38],[5,B.gate],[5,0],[5,.3],[5,-1],[5,221],[5,null],[5,"5"],[B.gate,5]]) {
   const bad=structuredClone(s);
   roomAt(bad,at).kin=id;
   assert.equal(B.valid(bad.civic.south,1,true),false);
   assert.throws(()=>load(bad));
 }
});
test("rebooking all 194 homes despite a chain of earlier moves assigns everyone once",()=>{
 const s=F.initial(0);
 s.civic.south=B.initial();
 const slot=lots[0];
 s.civic.south.tiles.push(...lots.slice(1).map((at,k)=>({
    at,k:1,h:5,risk:0,l:1,priority:1,c:0,r:0,kin:lots[k]
 })));
 assert(B.valid(s.civic.south,1,true));
 const q=B.quote(s,[B.place(slot,1)]);
 assert.equal(q.error,"");
 assert(B.valid({...s.civic.south,tiles:q.tiles},1,true));
 assert.equal(q.tiles.find(t=>t.at===slot).kin,lots.at(-1));
 const keys=q.tiles.filter(t=>t.k===1).map(B.household);
 assert.deepEqual(new Set(keys),new Set(lots));
 for (const t of q.tiles) if(t.k===1) assert.equal(T.door(q.tiles,B.household(t)),t.at);
});
