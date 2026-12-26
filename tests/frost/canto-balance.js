"use strict";
// Both pilots receive the same earned equipment, resources, map and RNG.
// Steering and when a button is pressed are the only differences.
const assert = require("node:assert/strict");
const P=require('./homecoming'), F=require('../../js/frost/model'), C=require('../../js/frost/canto');
function careful(g) {
  let h=g.h,c=g.finale;
  for(let n=0;n<8000&&!g.result;n++){
    const foe=g.enemies[0],p=c.attacks.find(p=>p.age>=0&&!p.spent&&p.age<p.wind+p.flight);
    g.direction(0,0);
    let safe=true;
    if(h.hp<g.attributes.hp*0.48&&h.pots)g.use(5);
    if(h.hp<g.attributes.hp*0.68||(!g.s.tide.sailing&&c.window>0))g.dispatch();
    if(p&&foe){
      let x=0,z=0;
      if(p.kind===2 && p.age>=p.aim && p.wind>p.age) {
        if(Math.hypot(p.x-h.x,p.z-h.z)<p.r+0.24){
          x=-Math.sign(p.x||1);z=0.4;
          g.direction(x,z);
          g.use(4);safe=false;
        }
      }else if(p.kind===2 && p.age<p.aim){
        if(Math.hypot(h.x-foe.x,h.z-foe.z)>1.96){x=foe.x-h.x;z=foe.z-h.z;}
      }else if(p.kind===3){
        if(C.position(p)>Math.hypot(p.x-h.x,p.z-h.z)-1.7 && p.age>p.wind){
          x=p.x-h.x;z=p.z-h.z;
          g.direction(x,z);g.use(4);
        }
      }else if(p.kind===1){
        if(p.age<p.aim){
          let d=Math.hypot(p.x-foe.x,p.z-foe.z);
          const dx=foe.x-h.x+(foe.x-p.x)*1.76/d,dz=foe.z-h.z+(foe.z-p.z)*1.76/d;
          if(Math.hypot(dx,dz)>0.28){x=dx;z=dz;}
        }else if(!(C.aimed(p,foe)&&C.along(p,h)>C.along(p,foe))&&Math.abs(C.across(p,h))<1){
           z=h.z>0?-1:1;
        }
      }else if(p.kind===0&&!C.back(p,foe,h)){
        x=foe.x-h.x;z=foe.z-h.z+p.dz*1.62;
      }
      if(x||z){g.direction(x,z);safe=false;}
    }
    if(foe&&safe){
      if(g.nearest(h,4.6))g.use(1);
      g.use(3);g.use(2);g.use(0);
    }
    g.step(.025);g.advance(g.s.time+25);
  }
  return g.result;
}

function sample(n){
  assert(Number.isInteger(n)&&n>0&&n<=1000);
  let prepared=0;
  const reports={};
  function record(g,kind){
    const r=reports[kind]??={count:0,wins:0,seconds:0,wounds:0,pots:0,openings:0,solved:0};
    r.count++;
    r.wins+=Number(g.result==="victory");
    r.seconds+=g.time;
    r.wounds+=g.tally.taken;
    r.pots+=g.h.pots;
    r.openings+=g.finale.openings;
    r.solved+=Number(g.finale.solved===7);
    assert.equal(g.finale.openings,g.finale.links.reduce((a,b)=>a+b,0));
    assert(g.finale.links.every((num,i)=>num<=g.finale.calls[i]));
    assert(Math.abs(g.finale.wounds.reduce((a,b)=>a+b,0)-g.tally.taken)<1e-6);
  }
  for(let seed=1;seed<=n;seed++){
    const trip=P.voyage(seed,undefined,undefined,false,true);
    if(!trip.town)continue;
    prepared++;
    let s=trip.s;
    for(let i=1;i<=3;i++){
      const raw=JSON.stringify(s);
      let victory=null;
      for(const plan of ["attack","read"]){
        const world=P.run(seed,F.load(raw,s.time));
        assert(!world.s.saga.aid);
        assert(world.enter(C.zone,i));
        const status=plan==="attack"?P.duel(world):careful(world);
        assert(["victory","defeat"].includes(status));
        record(world,"tier"+i+"-"+plan);
        const restored=F.load(JSON.stringify(world.s),world.s.time);
        assert.deepEqual(restored,world.s);
        assert.equal(restored.canto.wins[i-1],Number(status==="victory"));
        if(status==="victory")victory=restored;
      }
      // Carry the outcome of one real win into both attempts at the next tier.
      if(!victory)break;
      s=victory;
    }
  }
  for(const r of Object.values(reports))for(const k of ["seconds","wounds","pots","openings"])r[k]=+(r[k]/r.count).toFixed(1);
  return {prepared,reports};
}
if(require.main===module) {
  const runs=Number(process.argv[2]||32);
  const {prepared,reports}=sample(runs);
  console.log({runs,prepared});
  console.table(reports);
  assert(prepared>0);
  for(let tier=1;tier<=3;tier++)assert(reports["tier"+tier+"-read"].wins>0);
}
module.exports={sample,careful};
