"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const A=require("../../js/frost/alleys"),F=require("../../js/frost/model");
const C=require("../../js/frost/civic");
const sides=[-1,1];
const point=(x,z)=>({x,z});
const full=offset=>C.plots.map((p,i)=>({site:i,type:(i+offset)%15}));
function seed(v){
  return ()=>(v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296;
}
const near=(v,b,w=1e-6)=>assert(Math.abs(v-b)<w,JSON.stringify({v,b}));
function travel(map,start,to,r){
  const route=A.route(map,start,to,r);
  assert(route.length>0,JSON.stringify({start,to,r}));
  const actor={...start};
  for(const p of route){
    assert(A.clear(map,actor,p,r));
    assert(A.clear(map,p,actor,r));
    const n=Math.ceil(Math.hypot(p.x-actor.x,p.z-actor.z)/.318);
    const vx=(p.x-actor.x)/n,vz=(p.z-actor.z)/n;
    for(let i=0;i<n;i++){
      A.move(map,actor,vx,vz,r);
      assert(A.open(map,actor.x,actor.z,r));
    }
    near(actor.x,p.x);near(actor.z,p.z);
  }
  return actor;
}
test("every one of 15 building bases at all 19 sites leaves a clear central avenue",()=>{
  for(let type=0;type<15;type++){
    const map=A.make(C.plots.map((_,site)=>({site,type})));
    for(const b of map.walls){
      assert(b.r>=1.9&&b.r<=2.72);
      assert(!A.open(map,b.x,b.z,0));
      assert(!A.clear(map,point(b.x-b.r-.032,b.z),point(b.x+b.r+.032,b.z)));
    }
    for(const x of [-4.41,0,4.41])
      assert.deepEqual(A.route(map,point(x,19),point(x,-19)),[point(x,-19)]);
  }
});
test("a grazing cast stays on its own side, a crossing bolt stops at the first face, a roll slides along it",()=>{
  const map=A.make([{site:0,type:0}]);
  const b=map.walls[0],r=A.reach;
  const a=point(0,b.z),q=point(-15,b.z);
  near(A.clip(map,a,q),b.maxX/q.x);
  near(A.clip(map,q,a),(b.minX-q.x)/-q.x);
  assert(A.clear(map,point(0,b.minZ),point(-12,b.minZ)));
  assert(!A.clear(map,point(0,b.minZ+.0001),point(-12,b.minZ+.0001)));
  A.move(map,a,-15,2);
  near(a.x,b.maxX+r);near(a.z,b.z+2);
  A.move(map,a,-.44,.51);near(a.x,b.maxX+r);
  A.move(map,a,.35,0);near(a.x,b.maxX+r+.35);
  A.move(map,a,100,0);near(a.x,A.bounds.x-r);
  A.move(map,a,1,-33);near(a.z,r-A.bounds.z);
  A.move(map,a,0,.327);near(a.z,r-A.bounds.z+.327);
});
test("rebuilding and input order have no effect on an active route",()=>{
  const city=F.initial(0).buildings;
  const map=A.make(city),other=A.make(city.slice().reverse());
  const start=point(0,0),q=point(-11.8,6.17);
  const result=A.route(map,start,q);
  assert.deepEqual(result,A.route(other,start,q));
  city[0].site=18;
  assert.deepEqual(A.route(map,start,q),result);
  assert.deepEqual(A.route(map,start,{x:Infinity,z:0}),[]);
  assert.deepEqual(A.route(map,start,null),[]);
});
test("hundreds of routes through densely developed neighborhoods stay walkable during each small step",()=>{
  const random=seed(1933194);
  for(const r of [A.reach,.47,.63]){
    for(const city of [F.initial(0).buildings,full(0),full(5),full(9),full(13).filter(()=>random()<.731)]){
      const map=A.make(city);
      let p=point(0,0);
      for(let j=0;j<50;j++){
        const q=point(random()*38-19,random()*45-22.5);
        p=travel(map,p,q,r);
        assert(A.open(map,p.x,p.z,r));
      }
      for(const side of sides)for(const z of [-5.8,1.7,9.2]){
        const q=point(side*3.42,z);
        p=travel(map,p,q,r);near(p.x,q.x);near(p.z,q.z);
      }
    }
  }
});
test("swept segments through tight corners never teleport behind an obstacle",()=>{
  const random=seed(43189);
  const map=A.make(full(3));
  for(const r of [A.reach,.43,.59]){
    const p=point(0,0);
    for(let j=0;j<8000;j++){
      const x=random()*50-25,z=random()*50-25;
      const before={...p};
      A.move(map,p,x,z,r);
      assert(A.open(map,p.x,p.z,r),JSON.stringify({before,x,z,p}));
      assert(Math.hypot(p.x-before.x,p.z-before.z)<=Math.hypot(x,z)+1e-5);
    }
  }
});
