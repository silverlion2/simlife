"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const F=require("../../js/frost/model"),D=require("../../js/frost/nightfall");
const P=require("./nightwatch");
const clone=s=>F.load(JSON.stringify(s),s.time);
test("an old closed harbor has no watch prizes and all crews remain on their real routes",()=>{
  const s=F.initial(123);
  delete s.vigil;
  const x=clone(s);
  assert.deepEqual(x.vigil,D.initial());
  assert.equal(D.total(x),0);
  assert.match(D.need(x,0),/开市/);
  assert(!D.accessible(x,0,1));
  assert(!D.accessible(x,3,1));
  assert(!D.accessible(x,0,0));
  assert(!D.select({s:x,town:true},1));
  const before=structuredClone(x);
  for(let i=0;i<6;i++){
    const live=D.lamp(x,i);
    assert.equal(live.i,i);
    assert.equal(live.choice,0);
    assert.equal(live.visits,0);
    assert.equal(live.lit,false);
    assert(!D.owned(x.vigil,i)||!i);
  }
  assert.deepEqual(before,x);
});
test("a new hero can help both residents and enter the first watch before upgrading the hall",()=>{
  const g=P.opening();
  assert.equal(g.s.buildings[0].level,1);
  assert.equal(D.total(g.s),0);
  assert.equal(D.unlocked(g.s,0),true);
  assert.equal(D.accessible(g.s,0,1),true);
  assert.equal(D.accessible(g.s,0,2),false);
  assert.equal(D.need(g.s,0),"");
  assert.match(D.need(g.s,1),/炉火/);
  assert.deepEqual(clone(g.s),g.s);
  const older=structuredClone(g.s);
  delete older.vigil;
  delete older.neighbors.lamps;
  const x=clone(older);
  assert.equal(x.neighbors.rank[1],1);
  assert(!D.unlocked(x,0));
  for(const word of ["阿芙","洛岑"])assert(D.need(x,0).includes(word));
});
test("a lamp uses the closest existing service, with deterministic ties, without a detached income ledger",()=>{
  const g=P.opening(13),s=g.s;
  // The two central plots face their matching lantern.
  const west=D.lamp(s,2),east=D.lamp(s,3);
  assert.equal(west.site,3);assert.equal(east.site,4);
  const before=s.stock.slice();
  for(let type=0;type<15;type++){
    const variant={...s,buildings:[{site:3,type,level:3}]};
    const use=D.lamp(variant,2),none=D.lamp(variant,3);
    assert.equal(use.source,type);assert(use.desc&&use.grade===3);
    assert.equal(none.source,-1);
    assert.equal(none.heal,0);
    const effects=Number(use.power>none.power)+Number(use.reload<none.reload)+Number(use.heal>none.heal)+Number(use.maxLength>none.maxLength);
    assert.equal(effects,1);
  }
  assert.deepEqual(s.stock,before);
});
test("the three watches support challenge by chapter, one first mark, a separate sweep honor and late cosmetics",()=>{
  const g=P.advanced();
  const win=(chapter,rank,swept,honor)=>{
    const v=g.vigil={chapter,rank,swept,honor,finished:true,failed:false};
    g.time=46;g.result="defeat";
    assert(!D.settle(g));
    g.result="victory";v.finished=false;
    assert(!D.settle(g));
    v.finished=true;
    const before=g.s.civic.seals;
    assert(D.settle(g));
    assert.equal(g.s.civic.seals-before,v.granted.seals);
    assert(!D.settle(g));
    assert.deepEqual(clone(g.s),g.s);
    g.vigil=null;g.result=null;
    return v.granted;
  };
  for(let j=0;j<3;j++){
    assert.equal(D.accessible(g.s,j,1),true);
    assert.equal(D.accessible(g.s,j,2),false);
    const prize=win(j,1,1,true);
    assert.equal(prize.mark,j+1);
    assert(!prize.crown);
    assert(D.select(g,j+1));
    const repeat=win(j,1,5,true);
    assert(!repeat.mark&&repeat.crown&&!repeat.first&&!repeat.record);
    assert.equal(win(j,1,12,true).seals,0);
    assert.equal(D.heading(g.s.vigil,j),1);
    assert.equal(win(j,2,2,false).mark,0);
    assert.equal(win(j,3,9,true).mark,j===2?4:0);
    assert.equal(D.heading(g.s.vigil,j),3);
  }
  assert(D.select(g,4));
  assert.equal(D.total(g.s),15);
  assert.equal(g.s.vigil.crowns,7);
  assert.deepEqual(clone(g.s),g.s);
});
test("the loader rejects forged cosmetics, wins before a previous watch, times without wins and out-of-range counters",()=>{
  const g=P.opening(7);
  const edits=[
    s=>s.vigil.style=1,
    s=>s.vigil.crowns=1,
    s=>s.vigil.cuts[0]=9,
    s=>s.vigil.wins[0][0]=2,
    s=>s.vigil.best[1][2]=1,
    s=>s.vigil.best[0][1]=s.vigil.wins[0][1]=1,
    s=>s.vigil.best[1][0]=s.vigil.wins[1][0]=1,
    s=>s.vigil.extra=[],
    s=>s.vigil.wins[1]=null,
    s=>s.vigil.crowns=8,
    s=>s.vigil.cuts[0]=1e10,
    s=>s.vigil.wins[0].pop(),
    s=>s.vigil.version=0,
    s=>s.vigil=null
  ];
  for(const edit of edits){
    const s=structuredClone(g.s);edit(s);
    assert.throws(()=>clone(s),String(edit));
  }
});
