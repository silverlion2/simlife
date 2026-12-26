"use strict";
const {test} = require("node:test");
const assert=require("node:assert/strict");
const F=require("../../js/frost/model");
const A=require("../../js/frost/arsenal");
const D=require("../../js/frost/fencing");
const Bank=require("../../js/frost/ricochet");
const R=require("../../js/frost/rhythm");
const Channel=require("../../js/frost/channel");

function yard(id) {
 const calls=[];
 const g=new F.World(F.initial(1),(n,e)=>{if(n==="nock"||n==="backswing")calls.push([n,e.combo]);},()=>.5);
 if(id)assert(A.refit(g,0,id,0));
 assert(D.practice(g,0,0));
 Object.assign(g.h,{x:0,z:0,angle:0});
 Object.assign(g.enemies[0],{x:0,z:1.83,hp:100000,max:100000});
 function step(dt=.025) {
   g.step(dt);
   return R.tick(g);
 }
 function cool(how,dt=.025) {
   let n=128;
   while(g.h.cd[0]>how&&n--)step(dt);
   assert(n>0);
 }
 R.strike(g,null,true);
 assert.equal(calls.length,1);
 return {g,calls,cool,step};
}

test("three taps branch on the real cooldown of seven weapons at three simulation rates",()=>{
 for(let id=0;id<7;id++)for(const dt of [.025,1/60,1/120]) {
   const {g,calls,cool,step}=yard(id);
   assert.equal(R.read(g).stage,1);
   for(let part=1;part<=2;part++) {
    cool(.102,dt);
    const before=g.h.cd[0],clock=g.time;
    const snapshot=structuredClone(g.s);
    R.strike(g,null,true);R.strike(g,null,true);R.strike(g,null,true);
    assert.equal(g.h.cd[0],before);
    assert.equal(calls.length,part);
    assert.deepEqual(g.s,snapshot);
    assert(R.read(g).held);
    for(let n=0;n<20&&calls.length===part;n++)step(dt);
    assert(g.time>=clock+before-1e-9);
    assert(g.time<clock+before+dt+.00001);
    assert(!R.read(g).held);
    assert.equal(R.read(g).stage,part+1);
    assert.equal(R.read(g).next,part===2?1:3);
    assert.equal(calls.length,part+1);
   }
   for(let i=0;i<F.comboTime/dt+1;i++)step(dt);
   assert.equal(R.read(g),null);
   assert.equal(calls.length,3);
 }
});

test("automatic hold, cancelled input and early taps never store extra strikes",()=>{
 const {g,calls,step,cool}=yard(1);
 R.strike(g,null,true);
 assert(!R.read(g).held);
 cool(.1);
 R.strike(g,null,false);
 assert(!R.read(g).held);
 R.strike(g,null,true);
 R.clear(g);
 for(let i=0;i<10;i++)step();
 assert.equal(calls.length,1);
 R.strike(g,null,false);
 assert.equal(calls.length,2);
 cool(0);
 assert(R.read(g).ready);
});

test("a guard, dash, skill, replaced weapon, interrupted chain or change of actor invalidates a tap",()=>{
 for(const change of [
    g=>assert(D.guard(g)),g=>g.use(4),g=>assert(Channel.begin(g,1)),
    g=>{g.s.equip[0]={...g.s.equip[0]};},
    g=>{g.h={...g.h};},g=>{g.combo=0;},g=>{g.result="defeat";},g=>{g.time+=.3;}
 ]) {
   const {g,calls,cool}=yard(0);cool(.095);
   R.strike(g,null,true);assert(R.read(g).held);
   change(g);
   assert(!R.tick(g));
   assert(!R.read(g)?.held);
   assert.equal(calls.length,1);
 }
});

test("a ranged tap retains the chosen point through a freeze and uses normal ammo and draw logic",()=>{
 const {g,calls,step,cool}=yard(3);cool(.11);
 const point={x:4,z:0};
 const ammo=g.h.mp;
 R.strike(g,point,true);
 point.x=-4;
 for(let j=0;j<200;j++)assert(!R.tick(g));
 assert.equal(g.h.mp,ammo);
 assert.equal(calls.length,1);
 for(let j=0;j<8&&calls.length<2;j++)step();
 assert.equal(calls.length,2);
 assert.equal(g.art.volley.draw.yaw,Math.PI/2);
 assert.equal(g.art.volley.draw.combo,1);
});

test("the fixed bank-shot guide keeps the real board object, while scored rounds never queue a shot",()=>{
 for(const scored of [false,true]){
   const {g,cool}=yard(3);cool(.1);
   if(scored)g.practice.shooting={};
   else g.practice.range=true;
   let value;
   g.use=(id,p)=>{value=p};
   R.strike(g,Bank.board,true);
   assert.equal(R.read(g).held,!scored);
   g.h.cd[0]=0;
   value=null;
   R.tick(g);
   assert.equal(value,scored?null:Bank.board);
 }
});

const Cadence=require("../../js/frost/cadence");
// A sword has 180 ms left at the last painted step. A 180 ms frame
// can otherwise jump across the complete 128 ms pre-input period.
function provision(){
 const {g,calls,step}=yard(0);
 for(let i=0;i<14;i++)step(.02);
 assert.ok(Math.abs(g.h.cd[0]-.18)<1e-8);
 const view={hold:0,carry:0,game:g,feedback:1};
 const end=g.time+g.h.cd[0];
 const run=(dt,speed=1,impact=false)=>{
    const advance=wall=>{
      const active=wall*speed;
      g.step(active);
      if(impact){
        Cadence.contact(view,{force:1});
        view.hold=.081;
        impact=false;
      }
      R.tick(g,wall,active);
      return active;
    };
    return Cadence.run(view,dt,advance,undefined,held=>R.tick(g,held,0));
 };
 const press=stamp=>R.strike(g,null,true,Cadence.since(view,1000,stamp));
 return {press,g,calls,run,view,end};
}
test("a real sub-frame timestamp preserves the input window without borrowing attack speed",()=>{
 for(const speed of [1,.56,.38])for(const mark of [-5,0,27,50,51,52,53,70,87,92,95,110,130,136,137,142,165,180,540]){
  const {press,g,calls,run,end}=provision();
  press(1e3+mark);
  assert.equal(calls.length,1);
  assert(!R.read(g).held);
  const within=Math.min(180,mark)*speed>=52;
  for(let n=0;n<40;n++){
    run(n===0?.18: .022,speed);
    if(calls.length>1)assert(g.time+1e-8>=end,"accelerated the blade");
  }
  assert.equal(calls.length,within?2:1,"speed "+speed+", key at "+mark);
 }
});
test("hit-stop, deferred poses, pauses and guards invalidate unearned sub-frame input",()=>{
 for(const scenario of ["already-frozen","contact","carry","cleared","guard","frozen-edge"]){
   const {press,g,calls,run,view}=provision();
   if(scenario==="carry")view.carry=.09;
   if(scenario==="already-frozen"||scenario==="frozen-edge")view.hold=.04;
   press(scenario==="carry"?1003:scenario==="frozen-edge"?1093:1075);
   if(scenario==="cleared")R.clear(g);
   if(scenario==="guard")assert(D.guard(g));
   run(.18,1,scenario==="contact");
   for(let n=0;n<25;n++)run(.025);
   assert.equal(calls.length,scenario==="carry"||scenario==="frozen-edge"?2:1,scenario);
 }
 assert.equal(Cadence.since({carry:.16},1000,999),0);
 assert.equal(Cadence.since({carry:.16},1000,NaN),0);
 assert.equal(Cadence.since({carry:.16},1000,5500),.18);
});

test("a decimal recovery cannot display zero before a skill is ready",()=>{
 for(const [time,label] of [[-.04,""],[0,""],[1e-16,"0.1"],[.049,"0.1"],[.10000000001,"0.1"],
   [.101,"0.2"],[.92,"1.0"],[1.02,"1.1"],[12.8,"12.8"]])assert.equal(R.countdown(time),label);
});
