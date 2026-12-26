"use strict";
// The walker aims with the map, lamps and live enemies. It never spawns
// units or moves an actor directly. The cautious version reaches for lamps,
// dodges visible casts and reacts to the opponent's committed downswing.
const assert=require("node:assert/strict");
const P=require("./homecoming");
const F=require("../../js/frost/model");
const W=require("../../js/frost/curfew");
const M=require("../../js/frost/marionette");
const D=require("../../js/frost/nightfall");
const B=require("../../js/frost/fencing");
const d=F.distance;
const pick=(v,p)=>Math.hypot(v.x-p.x,v.z-p.z);
const lane=(a,b,h)=>d(a,h)+d(b,h)-d(a,b);
const order=(g,p)=>W.click(g,p);
function cross(g,v,u){
  const p=u.lamp;
  const near=g.enemies.filter(e=>e.hp>0&&g.clearSight(e,p)&&d(e,p)<p.maxLength-1.4);
  const e=near.sort((a,b)=>+!!b.veiled-+!!a.veiled||d(a,g.h)-d(b,g.h))[0];
  if(!e)return false;
  const gap=d(p,e);
  const r=1+1.37/Math.max(.1,gap);
  const dest={x:p.x+(e.x-p.x)*r,z:p.z+(e.z-p.z)*r};
  if(!g.combatFloor(dest.x,dest.z))return false;
  if(pick(g.h,dest)<.35||lane(p,g.h,e)<.035)return false;
  g.direction(dest.x-g.h.x,dest.z-g.h.z);
  return true;
}
function play(g,options={}){
  const v=g.vigil,h=g.h,dt=options.dt??.025,limit=options.limit??235;
  assert(v);
  const phases=[];
  const active=options.plan==="lamps",normal=options.plan==="skills";
  let phase="",wait=0,next=0,lastUse=-8,used=0,until=0;
  const decision=options.deliberate??.206;
  const outlook=()=>({phase:g.result||v.phase+g.wave,seconds:+g.time.toFixed(2),
    hp:h.hp,level:g.s.level,pots:h.pots,kills:g.summary.kills,swept:v.swept,calls:v.calls,cuts:v.strings?.count||0,
    falls:v.strings?.turns.join(".")||"-",peak:g.tally.peak,received:g.tally.wounds.reduce((a,b)=>a+b,0)});
  const mark=()=>{const info=outlook();phases.push(info);options.log?.(info);};
  for(let ticks=0;ticks*dt<limit&&!g.result;ticks++){
    if(options.until?.(g))return phases;
    if(phase!==v.phase+g.wave){
      phase=v.phase+g.wave;
      mark();wait=0;next=0;
      if(options.validate)assert.deepEqual(F.load(JSON.stringify(g.s),g.s.time),g.s);
    }
    if(!W.battle(v)){
      if(h.hp>0&&!g.target){
        g.direction(0,0);
        const p=W.aims(v)[+!!options.rightFirst]??W.aims(v)[0];
        assert(p);
        order(g,p);
      }
    }else{
      if(wait>0)wait-=dt;
      if(next>0)next-=dt;
      const strike=next<=0;
      if(strike)next=decision;
      if(strike&&h.hp<=g.attributes.hp*.47&&h.pots)g.use(5);
      const foe=g.nearest(h);
      let stopping=false;
      if(active&&foe){
        const a=v.strings?.action;
        const snip=foe.marionette&&a?.id===0&&M.running(v.strings)&&
          a.tracks.some(t=>!t.spent&&Math.abs(a.tell+t.first*a.span-v.strings.age-.056)<.031);
        if((snip||foe.wind&&!foe.wind.ranged&&foe.wind.t<.241)&&d(foe,h)<3.74){
          if(!g.art.guard)B.guard(g,foe);
          stopping=true;
        }
        const risk=g.danger.some(p=>p.t<.237&&F.dangerAt(p,h))||
          v.strings&&M.running(v.strings)&&a.falls.some(f=>!f.spent&&f.land-v.strings.age<.182&&d(h,f)<2);
        if(risk)g.use(4);
        if(v.strings&&M.running(v.strings)&&a.id===1&&!a.frayed&&!a.falls[0].locked){
          const n=d(a.anvil,h);
          g.direction(n<.23?0:a.anvil.x-h.x,n<.23?0:a.anvil.z-h.z);
          wait=.126;stopping=true;
        }else if(v.strings&&M.running(v.strings)&&a.id===2&&!a.frayed){
          const p=M.world(a,a.side*1.53,.966);
          if(d(h,p)>.36){
            g.direction(p.x-h.x,p.z-h.z);
            wait=.066;stopping=true;
          }
        }
        const tied=v.tie;
        if(strike&&!tied&&g.time-lastUse>.6&&!stopping){
          if(W.use(g)){lastUse=g.time;used++;}
          else if(v.phase==="boss"){
            const target=W.aims(v).sort((a,b)=>d(foe,a)-d(foe,b))[0];
            if(target&&d(h,target)<9.61&&(v.chapter!==2||v.swept<3)){
              order(g,target);until=g.time+1.71;
            }
          }
        }
        if(strike&&v.tie&&!stopping){
          if(v.tie.hits<1&&v.tie.left>v.tie.lamp.duration-2.29&&cross(g,v,v.tie))wait=decision;
          else g.direction(0,0);
        }
      }
      const busy=wait>0||until>g.time&&v.order;
      if(!busy)g.direction(0,0);
      if((normal||active)&&strike&&!stopping){
        if(h.hp<g.attributes.hp*.68||!g.s.tide.sailing)g.dispatch();
        if(g.nearest(h,4.6))g.use(1);
        g.use(3);g.use(2);
      }
      if(!busy&&!stopping&&v.starting<=0){
        if(!foe&&g.enemies.length&&!g.target)g.click(g.enemies[0]);
        else g.use(0);
      }
    }
    g.step(dt);g.advance(g.s.time+1000*dt);
  }
  if(!g.result&&options.benchmark){mark();return phases;}
  if(!g.result)throw Error("no end "+JSON.stringify([outlook(),g.target&&[g.target.x,g.target.z],h.hp,h.x,h.z,used,g.enemies.map(e=>[e.name,e.x,e.z,e.hp])]));
  mark();
  if(options.validate){
    assert(D.valid(g.s));
    assert.deepEqual(F.load(JSON.stringify(g.s),g.s.time),g.s);
  }
  return phases;
}
if(require.main===module){
  const crew=require("./nightwatch");
  for(const name of ["opening","advanced"]){
    const g=crew[name]();
    for(const i of name==="opening"?[0]:[0,1,2]){
      assert(W.start(g,i));
      console.log(name,i,g.attributes.hp,g.attributes.attack);
      console.table(play(g,{plan:process.argv[2]||"lamps",validate:true}));
      console.log(g.result,g.vigil.granted);
      if(g.result!=="victory")break;
      g.home();P.improve(g);
    }
  }
}
module.exports={play};
