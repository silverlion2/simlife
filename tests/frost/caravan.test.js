"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const R=require("../../js/frost/postroad"),F=require("../../js/frost/model");
const C=require("../../js/frost/caravan"),A=require("../../js/frost/waylay");
const P=require("./homecoming"), pilot=require("./postman");
const saved=s=>F.load(JSON.stringify(s),s.time);
const port=pilot.first(5).s;
const start=()=>{
  const g=P.run(37,saved(port));
  assert(C.enter(g,0));
  return g;
};
const skilled={early:true,guard:true,repair:true};
const until=(g,condition,seconds=24)=>{
  for(let i=0;i<seconds*40&&!condition()&&!g.result;i++)pilot.next(g);
  assert(condition(),"checkpoint not reached "+JSON.stringify([g.time,g.caravan?.mode,g.target,g.h]));
};
function firstFork(g){
  until(g,()=>g.caravan.mode==="fork");
  assert.equal(g.s.road.journey.stage,1);
}
function direct(g){
  for(const e of g.enemies) g.hit(e,1e7);
  pilot.next(g);
}
function pastGate(g){
  firstFork(g);
  assert(C.choose(g,0));
  until(g,()=>g.caravan.mode==="battle");
}
test("a fresh harbor retains the original equipment, gates, city and starting resources",()=>{
  const s=F.initial(0);
  const old=structuredClone(s);
  delete old.road;
  delete old.gadgets;
  assert.deepEqual(saved(old),s);
  assert.equal(s.level,1);
  assert(s.equip.every(item=>item.plus===0));
  assert.deepEqual(s.stock,[75,52,6,0,80]);
  assert.deepEqual(s.gadgets.level,[0,0,0]);
  const g=P.run(1,s);
  assert(!C.enter(g,0));
  assert(!C.resume(g));
  assert(!R.fit(g,1));
  assert(!R.improve(g,0));
  assert.deepEqual(g.s,F.initial(0));
  const a=P.run(2,saved(port));
  assert(R.available(a.s,0));
  for(const z of [-1,.5,1,2,3,"0",null])assert(!C.enter(a,z));
  for(const r of [0,1.1,2,3,4,"1",Infinity])assert(!C.enter(a,0,r));
});

test("approaching each real sign and interacting chooses the matching road, manual input cancels an order",()=>{
  for(let i=0;i<=1;i++){
    const g=start(),c=g.caravan;
    assert(c.follow);
    g.direction(1,0);
    assert(!c.follow);
    g.direction(0,0);
    assert(C.use(g));
    firstFork(g);
    g.click(c.signs[i]);
    assert(c.arrange);
    g.direction(0,-1);
    assert(!c.arrange&&!g.target);
    g.direction(0,0);
    g.click(c.signs[i]);
    until(g,()=>c.mode==="road");
    assert.equal(c.j.choices[0],i);
    assert.equal(c.site.id,i+2);
    assert(!C.choose(g,1-i));
    assert.deepEqual(g.s.road.journey.choices,[-1,-1]);
  }
});

test("exiting mid-wave restores the prior fork and cannot duplicate kills, gold or equipment",()=>{
  const g=start();
  pastGate(g);
  const before=structuredClone(g.s);
  direct(g);
  assert(g.caravan.pending.length>0);
  for(const k of ["kills","bag","wins","level","xp","gadgets","road"])assert.deepEqual(g.s[k],before[k]);
  assert.equal(g.summary.gold,0);
  const restored=P.run(7,saved(g.s));
  assert(!C.enter(restored,0),"the old mission stays reserved until explicitly abandoned");
  assert(C.resume(restored));
  assert.equal(restored.caravan.mode,"fork");
  assert.equal(restored.enemies.length,0);
  assert(!C.resume(restored));
  restored.home();
  assert(R.abandon(restored));
  assert(!C.resume(restored));
  assert(C.enter(restored,0));
});

test("forewarning, a finite counter window, hull protection and destruction have independent outcomes",()=>{
  const g=start(),c=g.caravan,a=c.cart;
  firstFork(g); C.choose(g,1);
  until(g,()=>!!c.salvo);
  assert(!C.use(g));
  until(g,()=>c.salvo.alert);
  assert(C.use(g));
  assert(!C.use(g));
  until(g,()=>!c.salvo);
  assert.equal(c.defended,1);
  assert.equal(a.hp,a.max);
  assert.equal(a.ward,5);
  assert.equal(C.wound(g,3,a.x,a.z-5),0);
  assert(a.ward<5);
  const prior=structuredClone(g.s.road.journey);
  C.wound(g,1e7,a.x,a.z+5);
  assert.equal(g.result,"defeat");
  assert.equal(c.loss,"灯车损毁");
  assert(g.h.hp>0);
  assert(!C.settle(g));
  assert.deepEqual(g.s.road.journey,prior);
  assert.equal(g.s.fights[0].mode,7);
  assert.deepEqual(saved(g.s),g.s);
});

test("both routes reach the lift, give distinct cargo and grant an earned plan exactly once",()=>{
  const g=start(),s=g.s;
  for(const i of [0,1]){
    if(i){
      g.home();P.improve(g);
      const q=s.road;
      assert(R.fit(g,1));
      assert(!R.fit(g,2));
      const price=R.cost(s,0);
      const old=q.rivets;
      if(g.canPay?.(price.materials)||s.stock[1]>=price.materials[1]&&s.stock[4]>=price.materials[4]){
        assert(R.improve(g,0));
        assert.equal(q.rivets,old-price.rivets);
      }
      assert(C.enter(g,0));
    }
    const main=s.wins.slice();
    const c=g.caravan;
    pilot.play(g,[i,i],{...skilled,verify:true});
    assert.equal(g.result,"victory");
    assert.deepEqual(s.wins,main);
    assert(c.cart.hp>0);
    assert.equal(c.bridge,1);
    assert.equal(c.j.help,1-i);
    assert.equal(c.j.goods,i*2);
    assert.equal(s.road.journey,null);
    assert.equal(s.road.wins[0],1+i);
    assert.equal(s.road.paths[0],i?9:1);
    assert.equal(s.road.rescues[0],1);
    assert.equal(c.paid.first,!i);
    assert.equal(c.paid.device,i?"":"棘索匣");
    assert.equal(g.summary.core,3);
    assert(c.defended===5);
    assert.deepEqual(s.gadgets.level,[1,0,0]);
    assert.equal(s.gadgets.active,-1);
    const after=structuredClone(s);
    assert(!C.settle(g));
    g.finish(true);
    assert.deepEqual(saved(s),after);
  }
});

test("a service stop survives closing and resuming at every leg with no second ingredient charge",()=>{
  let g=start();
  const stop=(stage)=>g.caravan.j.stage===stage&&g.caravan.stopped&&!g.caravan.fighting&&g.caravan.mode!=="help";
  for(let stage=1;stage<=5;stage++){
    pilot.play(g,[0,0],{...skilled,until:()=>stop(stage)});
    assert(stop(stage),JSON.stringify([stage,g.caravan.mode,g.caravan.j]));
    const q=g.s.road.journey;
    assert.equal(q.stage,stage);
    const original=saved(g.s);
    const old=structuredClone(original);
    g=P.run(100+stage,original);
    assert(C.resume(g));
    assert.deepEqual(g.s,old);
    assert.equal(g.caravan.j.ration,q.ration);
    assert.equal(g.caravan.j.kits,q.kits);
    assert.equal(g.caravan.j.duration,q.duration);
    assert.equal(g.caravan.map.stations[g.caravan.route?.from.id??g.caravan.site.id].id,C.siteId(q));
    assert(!R.improve(g,0));
    assert(!R.fit(g,1));
  }
  pilot.play(g,[0,0],skilled);
  assert.equal(g.result,"victory");
  assert.equal(g.s.road.record[0],g.caravan.j.duration);
  assert.deepEqual(saved(g.s),g.s);
});

test("the saw, fire and ice warnings test the same oriented footprint as the model",()=>{
  const q={x:1,z:-72,r:1.1,angle:Math.PI/2,span:3};
  assert(A.covers(q,{x:5,z:-72}));
  assert(!A.covers(q,{x:5,z:-72.72}));
  assert(!A.covers(q,{x:1,z:-73.2}));
  q.span=0;
  assert(!A.covers(q,{x:4,z:-72}));
  assert(A.covers(q,{x:2.2,z:-72},.14));
});

test("invalid route, resource and out-of-order checkpoint shapes never become a live save",()=>{
  const g=start(),s=g.s;
  firstFork(g);
  for(const v of [
    {version:2},{wins:[1,0,0]},{tier:[3,0,0]},{bay:1},{rivets:20},{levels:[1,2,3]},
    {levels:[0,0,4]},{paths:[16,0,0]},{finest:[901,0,0]},{record:[7,0,0]},{inFlight:true}
  ])assert.throws(()=>saved({...s,road:{...s.road,...v}}));
  for(const q of [
    {zone:1},{stage:7},{stage:4},{choices:[0,-1]},{stage:2,choices:[0,0]},
    {stage:4,choices:[1,-1],help:1},{ration:"1"},{cart:false},{goods:2},
    {kits:7},{condition:0},{duration:-1},{ratchets:3}
  ])assert.throws(()=>saved({...s,road:{...s.road,journey:{...s.road.journey,...q}}}));
});

test("the single action key goes to both winches after a raid even beside a damaged cart",()=>{
  const g=start(),c=g.caravan;
  pilot.play(g,[0,0],{...skilled,until:()=>c.mode==="help"&&c.j.stage===2});
  assert.equal(c.mode,"help");
  assert(c.j.kits);
  A.wound(g,6,c.cart.x,c.cart.z);
  assert(c.cart.hp<c.cart.max);
  // Walk beside the axle without issuing a repair order.
  for(let i=0;i<250&&F.distance(c.cart,g.h)>1.2;i++){
    g.direction(c.cart.x-g.h.x,c.cart.z-g.h.z);
    pilot.next(g);
  }
  g.direction(0,0);
  assert(F.distance(c.cart,g.h)<1.9);
  assert(C.interactable(c).includes(c.cart));
  const kits=c.j.kits;
  for(let n=0;n<2;n++){
    assert.equal(C.nearest(g).type,"gear");
    assert(C.use(g));
    until(g,()=>c.mode==="camp"||c.todo.filter(q=>q.done).length>n);
  }
  assert.equal(c.mode,"camp");
  assert.equal(c.j.kits,kits+1); // The bridge supplies one spare kit.
});
