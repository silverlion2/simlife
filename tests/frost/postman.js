"use strict";
// Pilots for timing and challenge comparisons. Only public movement,
// combat controls, winches, forks, purchase and provisioning actions.
const assert=require("node:assert/strict");
const P=require("./homecoming"),F=require("../../js/frost/model");
const C=require("../../js/frost/caravan"),R=require("../../js/frost/postroad");
function first(seed){
  const g=P.run(seed);
  assert(g.forge(0));
  P.improve(g);
  assert(g.enter(0));
  assert.equal(P.duel(g),"victory");
  g.home();
  P.improve(g);
  return g;
}
const next=(g,dt=.025)=>{
  g.step(dt);g.advance(g.s.time+dt*1000);
};
function play(g,choices=[0,0],options={}){
  const c=g.caravan;
  let key="",record=[];
  const h=g.h;
  const dt=options.dt||.025;
  // A sampled controller reacts only on a decision tick. Holding basic
  // attack is continuous, but let go briefly at each new task or cast.
  const ordinary=options.reaction!==undefined;
  let seed=options.reaction??1;
  const dice=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let decision=0,press=0,bell=null,skip=false,intercept=0,seeWagon=0;
  const alertness=.31+dice()*.39;
  for(let i=0;i*dt<480&&!g.result;i++){
    if(options.until?.(g))return record;
    if(key!==c.mode+"/"+c.j.stage){
      key=c.mode+"/"+c.j.stage;
      record.push({t:+g.time.toFixed(1),phase:key,hp:h.hp,pots:h.pots,cart:c.cart.hp,kits:c.j.kits,kills:g.summary.kills});
      if(options.verify){
        assert(R.valid(g.s),JSON.stringify(g.s.road));
        assert.deepEqual(F.load(JSON.stringify(g.s),g.s.time),g.s);
      }
    }
    const react=!ordinary||g.time>=decision;
    if(ordinary){
      if(c.salvo&&c.salvo!==bell){
        bell=c.salvo;
        skip=dice()<.28;
        intercept=bell.window-(.17+.72*dice());
      }
      if(c.cart.hp>=c.cart.max*.56)seeWagon=g.time+alertness+dice();
      if(react)decision=g.time+alertness*(.64+.6*dice());
    }
    if(options.guard&&c.salvo&&!skip&&c.salvo.t<(ordinary?intercept:c.salvo.window*.72)&&!c.salvo.parried)C.use(g);
    if(react&&h.hp<=g.attributes.hp*.47&&h.pots)g.use(5);
    const points=c.todo.filter(t=>!t.done);
    let busy=!!c.action||!!c.arrange;
    if(react&&c.mode==="fork")C.choose(g,choices[C.forkId(c)]);
    else if(react&&c.mode==="camp"&&!busy&&c.bridge>=(c.j.stage===3?1:0))C.use(g);
    else if(react&&c.mode==="help"&&points.length&&!busy){
      const q=points[0];
      if(q.type==="gear"&&F.distance(h,q)<3.2&&options.aim&&!C.sweet(c,q)){
        next(g,dt);
        continue;
      }
      C.serve(g,q);
    }else if(c.fighting){
      if(react&&!busy&&c.j.stage===1&&points.length&&options.early&&(!ordinary||dice()<.44)){
        C.serve(g,points[0]);
        busy=true;
      }else if(react&&!busy&&g.time>=seeWagon&&c.cart.hp<c.cart.max*(ordinary?.56:.64)&&c.j.kits&&c.repair<=0&&options.repair){
        C.serve(g,c.cart);busy=true;
      }
      if(g.enemies.length){
        if(react){
          if(h.hp<=g.attributes.hp*.68||!g.s.tide.sailing)g.dispatch();
          if(!ordinary){
            if(g.nearest(h,4.6))g.use(1);
            g.use(3);g.use(2);
          }else if(dice()<.87){
            const id=1+Math.floor(dice()*3);
            if(id!==1||g.nearest(h,4.6)){
              g.use(id);
              press=g.time+.08;
            }
          }
        }
        if(!busy){
          if(react&&options.guard&&(!ordinary||dice()<.7)){
            const danger=c.storms.find(q=>q.t<.23&&F.distance(q,g.h)<2.2);
            if(danger||g.danger.some(p=>p.t<.21&&F.dangerAt(p,h)))g.use(4);
            const target=g.enemies.find(e=>e.raider&&e.hp>0);
            if(target&&!g.lock)g.click(target);
          }
          if(g.time>=press)g.use(0);
        }
      }
    }
    next(g,dt);
  }
  if(!g.result)throw Error("Caravan did not reach a conclusion "+JSON.stringify([record.at(-1),g.h,g.target,c.cart,c.action,c.arrange,c.todo,g.enemies.map(e=>[e.hp,e.x,e.z])]));
  record.push({t:+g.time.toFixed(1),phase:g.result,hp:h.hp,pots:h.pots,cart:c.cart.hp,kits:c.j.kits,kills:g.summary.kills});
  return record;
}
if(require.main===module){
  const g=first(1);
  console.log("Earned attacking power & HP",g.attributes.attack,g.attributes.hp);
  for(let i=0;i<2;i++){
    if(i&&g.s.road.journey)R.abandon(g);
    assert(C.enter(g,0));
    console.table(play(g,[i,i],{verify:true,early:true,repair:true,guard:true}));
    console.log(g.s.road,g.summary,g.caravan.paid);
    assert.deepEqual(F.load(JSON.stringify(g.s),g.s.time),g.s);
    g.home();
    P.improve(g);
  }
}
module.exports={first,play,next};
