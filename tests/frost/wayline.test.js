"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const W=require("../../js/frost/wayline"),D=require("../../js/frost/teamster");

test("both forks have distinct physical approaches with one continuous central bridge",()=>{
  for(let i=0;i<3;i++){
    const map=W.make(i);
    assert.equal(map.roads.length,10);
    const used=new Set();
    for(const choices of [[0,0],[0,1],[1,0],[1,1]]){
      let id=0,total=0;
      for(let stage=0;stage<6;stage++){
        const l=W.road(map,stage,choices);
        used.add(l);
        assert.equal(l.from.id,id);
        id=l.to.id;
        total+=l.total;
        for(const e of l.edges){
          assert(e.p.z>e.q.z);
          assert(Math.abs(W.turn(e.p.a,e.q.a))<.35);
        }
        for(let d=0;d<l.total;d+=.14){
          const p=W.sample(l,d);
          const q=W.closest(l,p);
          assert(Math.abs(d-q.d)<.0001);
          for(const r of [-1,1]){
            const t=W.point(p,p.a+Math.PI/2,2.28*r);
            assert(W.covers(l,t.x,t.z,.49));
          }
          if(stage===3)assert(Math.abs(map.bridge.x-p.x)<.001);
        }
      }
      assert.equal(id,8);
      assert(total>235&&total<345);
    }
    assert.equal(used.size,10);
  }
});

test("orders through bends stay on the chosen road and terminate inside a clearing",()=>{
  for(let i=0;i<3;i++)for(const l of W.make(i).roads){
    const c={route:l,stopped:false,site:l.to};
    for(let k=0;k<45;k++){
      const a=W.point(l.from,k*2.033,l.from.r-.22);
      const b=W.point(l.to,k,30);
      const path=W.navigate(c,a,b);
      let prev=a;
      for(const p of path){
        assert(W.line(c,prev,p),JSON.stringify({i,k,from:l.from.id,to:l.to.id,prev,p}));
        prev=p;
      }
      assert(W.inside(c,prev.x,prev.z));
    }
  }
});

test("the coach travels at the same speed regardless of rendering rate and the escort clears both sides",()=>{
  const results=[];
  for(const tick of [1/20,1/60,1/120]){
    let elapsed=0;
    for(let i=0;i<3;i++)for(const side of [-1,1])for(const l of W.make(i).roads){
      const stage=[0,1,1,2,2,3,4,4,5,5][W.make(i).roads.findIndex(v=>v.from.id===l.from.id&&v.to.id===l.to.id)];
      const c={map:W.make(i),spec:{max:300,speed:5.7},side,j:{stage,condition:1000}};
      c.cart=D.init(c,l.from);
      let boards=0;
      const g={h:W.point(l.from,Math.PI/2,-side*2),caravan:c,emit(name,p){
        if(name!=="coach"||p.type!=="axle")return;
        const b=c.map.bridge;
        assert(p.meters>0&&p.speed>=0);
        if(p.bridge){
          assert.equal(stage,3);
          assert(Math.abs(b.z-p.z)<=b.length/2+1.11);
          boards++;
        }else assert(Math.abs(b.z-p.z)>=b.length/2);
      }};
      D.depart(c,l);
      let t=0;
      for(;t<23;t+=tick){
        if(D.escort(g,tick))break;
        if(g.target&&W.distance(g.h,g.target)>.14){
          const scale=Math.min(1,tick*6.1/W.distance(g.h,g.target));
          D.move(c,g.h,(g.target.x-g.h.x)*scale,(g.target.z-g.h.z)*scale);
        }
        assert(W.inside(c,g.h.x,g.h.z));
        assert(W.distance(D.axle(c.cart,g.h),g.h)>1.28);
      }
      assert(c.stopped,JSON.stringify({i,stage,side,q:c.cart,h:g.h}));
      assert(Math.abs(c.cart.meters-c.end)<.015);
      if(stage===3)assert(boards>=9&&boards<=11);
      elapsed+=t;
    }
    results.push(elapsed);
  }
  assert(Math.max(...results)-Math.min(...results)<6,results.join());
});

test("head-on dash slides past the axle without ending inside the body",()=>{
  const c={site:{x:0,z:0,r:12},stopped:true,cart:{x:0,z:0,angle:0}};
  for(let k=0;k<88;k++){
    c.cart.angle=Math.PI*k/44;
    const h=W.point(c.cart,Math.PI/2,3.32);
    for(let i=0;i<24;i++){
      D.move(c,h,-.38,0);
      assert(W.distance(h,D.axle(c.cart,h))>1.3);
    }
    assert(h.x<-.42,"stuck at "+k);
  }
});
