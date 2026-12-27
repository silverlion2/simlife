"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const F=require("../../js/frost/model"), P=require("../../js/frost/parley"),
  C=require("../../js/frost/civic"),N=require("../../js/frost/neighbors");
const route=require("./homecoming");
function view(g,i,session=P.begin(g,i)){
  const read=()=>P.card(g,session);
  const option=key=>{
    const m=read(),v=m.choices.find(c=>c.key===key);
    assert(v,"missing "+key+" in "+JSON.stringify(m));
    return v;
  };
  const choose=key=>{
    const q=option(key),r=P.answer(g,session,q);
    assert(r);
    assert.equal(P.answer(g,session,q),null,"repeated click "+key);
    return r;
  };
  return {session,read,option,choose};
}
test("the first two residents can talk before the charter, with explicit confirmation and a way out",()=>{
  for(const i of [0,1]){
    const g=route.run(15),start=structuredClone(g.s);
    const {choose,read}=view(g,i);
    assert(read().text);
    choose("tale");
    choose("charter");
    assert.match(read().text,/远征小队每胜五场，城里就过一天/);
    assert.match(read().foot,/每日生产/);
    assert.match(read().foot,/赠货仅一次，不计入产量/);
    choose("meet");
    assert.deepEqual(g.s,start);
    choose("charter");choose("found");
    assert(g.s.civic.open);
    assert.equal(g.s.civic.goods[0],6);
    const preview=structuredClone(g.s);
    assert.equal(C.advance(preview,0,4).days,0);
    assert.equal(C.advance(preview,0,1).days,1);
    choose("offer");choose("accept");
    assert(g.s.neighbors.active[i]);
    assert.equal(g.s.neighbors.post,-1);
    assert(!N.accept(g,i,0));
    assert(!P.begin(g,2));
    for(const bad of [-1,"1",2.4,12,null,undefined])assert.equal(P.begin(g,bad),null);
    assert(g.enter(0));
    assert(!P.begin(g,0));
  }
});
test("pending choices are rechecked if another window or a daily settlement changed the goods or post",()=>{
  const g=route.run(33);
  C.found(g);
  const a=view(g,1);
  a.choose("offer");a.choose("accept");a.choose("meet");a.choose("offer");
  const delivery=a.option("deliver");
  const wheat=g.s.civic.goods[0];
  g.s.civic.goods[0]=0;
  assert.equal(P.answer(g,a.session,delivery),null);
  assert.equal(g.s.neighbors.rank[1],0);
  assert.equal(g.s.civic.goods[0],0);
  g.s.civic.goods[0]=wheat;
  a.choose("deliver");
  assert.equal(g.s.civic.goods[0],wheat-4);
  assert.equal(g.s.neighbors.rank[1],1);
  a.choose("duty");
  const offer=a.option("watch");
  N.appoint(g,1);
  assert.equal(P.answer(g,a.session,offer),null);
  assert.equal(g.s.neighbors.post,1);
});
test("six residents share all 18 council jobs, real costs and geometry-independent lamp choices",()=>{
  const g=route.voyage(3,undefined,undefined,false,true);
  C.found(g);const s=g.s;
  g.h.x=1.21;g.h.z=4.55;g.h.angle=1.18;
  const lights=new Set();
  for(let i=0;i<6;i++){
    const {choose,read}=view(g,i);
    assert(P.badge(s,i));
    choose("tale"); assert.equal(read().text,P.stories[i].last);choose("meet");
    for(let n=0;n<3;n++){
      const j=N.mission(s,i);
      if(n%2){
        assert(N.accept(g,i,n));
      }else{
        choose("offer");choose("tip");choose("accept");choose("meet");
      }
      const what=N.supply(s,j);
      if(what)what[j[5]]=j[4]+2;
      else N.record(s,j[3],j[4]);
      assert(N.ready(s,i));
      const before=s.stock[4],seals=s.civic.seals;
      choose("offer");choose("deliver");
      if(what)assert.equal(what[j[5]],2);
      assert.equal(s.stock[4]-before,N.gold[n]);
      assert.equal(s.civic.seals-seals,N.seals[n]);
      assert.equal(s.neighbors.rank[i],n+1);
      assert(!N.claim(g,i,n));
      assert.equal(read().text,P.stories[i].reply[n]);
      choose("meet");
      if(n===0){
        choose("duty");choose("watch");choose("meet");
        assert.equal(s.neighbors.post,i);
      }
      assert.deepEqual([g.h.x,g.h.z,g.h.angle],[1.21,4.55,1.18]);
      for(const k of [1,2]){
        const before=g.attributes;
        choose("kindle");
        choose("keep"+k);
        assert.equal(s.neighbors.lamps[i],k);
        assert.equal(read().text,P.stories[i].engraving[k-1]);
        assert.deepEqual(g.attributes,before);
        lights.add(P.stories[i].tones[k-1]);
        choose("meet");
      }
    }
    choose("end");assert.equal(P.count(s),i+1);
  }
  assert.equal(lights.size,12);
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
});
test("legacy jobs migrate without lights, malformed or unearned lamp marks are not accepted",()=>{
  const s=F.initial(0);
  const historic=structuredClone(s);
  delete historic.neighbors.lamps;
  assert.deepEqual(F.load(JSON.stringify(historic),0),s);
  for(const bad of [[1,0,0,0,0,0],[],0,["0",0,0,0,0,0],[1.6,0,0,0,0,0],[0,0,0,0,0,0,0],null]){
    const next=structuredClone(s);next.neighbors.lamps=bad;
    assert.throws(()=>F.load(JSON.stringify(next),0));
  }
});
