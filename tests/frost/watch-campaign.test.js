"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const P=require("./homecoming"),start=require("./nightwatch");
const {play}=require("./watch-play");
const F=require("../../js/frost/model"),D=require("../../js/frost/nightfall");
const W=require("../../js/frost/curfew"),J=require("../../js/frost/journal");
const read=s=>F.load(JSON.stringify(s),s.time);
test("an earned nine-watch journey, town and real expedition, carries its marks and receipts across loads",()=>{
  let g=start.opening(5);
  assert(!g.enter(8,1));
  assert(!W.start(g,2,3));
  assert(!W.start(g,0,4));
  assert(!W.start(g,0,-1));
  assert(!W.start(g,0,NaN));
  assert(!D.select(g,4));
  let count=0,helped=0,echoes=0;
  for(let rank=1;rank<=3;rank++){
    for(let i=0;i<3;i++){
      if(i&&rank===1)start.continueTo(g,i);
      const s=g.s,style=s.vigil.style,seals=s.civic.seals,buildings=structuredClone(s.buildings);
      const wins=s.wins.slice(),laps=s.laps,port=JSON.stringify(s.road);
      assert(W.start(g,i,rank));
      assert(!W.start(g,i,rank));
      assert.equal(g.zone,D.zone);
      assert.equal(g.lootZone,Math.min(4,i+rank-1));
      assert(!D.select(g,(style+1)%4));
      const v=g.vigil;
      const record=play(g,{plan:"lamps",validate:true,rightFirst:!!(i%2),deliberate:.263});
      assert.equal(g.result,"victory",JSON.stringify(record));
      assert(v.finished&&!v.failed);
      assert.deepEqual(record.map(p=>p.phase),["arrive0","battle1","arrive1","battle2","gather2","boss3","victory"]);
      assert.deepEqual(v.kept.slice().sort(),D.anchors(i));
      assert.deepEqual(s.wins,wins);
      assert.deepEqual(s.buildings,buildings);
      assert.equal(JSON.stringify(s.road),port);
      assert(s.laps>laps);
      assert.equal(v.granted.mark,rank===1?i+1:i===2&&rank===3?4:0);
      assert.equal(v.granted.seals,i+rank+Number(v.granted.crown));
      assert.equal(s.civic.seals,seals+v.granted.seals);
      assert.equal(s.vigil.style,style);
      assert.equal(g.clears(8),++count);
      assert.equal(s.fights[0].mode,8);
      assert.equal(s.fights[0].zone,8);
      assert.equal(s.fights[0].tier,rank);
      assert.deepEqual(s.fights[0].night,[i,v.swept,v.calls,v.reveals,v.strings?.count||0,v.embers.repels]);
      assert.equal(s.fights[0].result,1);
      assert.equal(s.fights[0].kills,g.summary.kills);
      assert.equal(g.summary.gear,g.trophies.length+g.recycled);
      assert(D.valid(s)&&J.valid(s.fights));
      if(i===2){
        assert(v.strings.owner.marionette);
        assert(v.strings.turns.every(n=>n>0));
      }
      helped+=v.calls;echoes+=v.embers.repels;
      const settled=JSON.stringify(s);
      assert(!D.settle(g));g.finish(true);g.finish(false);g.step(.08);
      assert.equal(JSON.stringify(s),settled);
      g.home();
      if(v.granted.mark)assert(D.select(g,v.granted.mark));
      assert.equal(D.owned(s.vigil,4),count===9);
      P.improve(g);
      g=P.run(1783+i*23+rank,read(s));
      assert.deepEqual(g.s,s);
      assert(!g.vigil);
    }
  }
  const s=g.s;
  assert(helped>0&&echoes>0);
  assert.equal(s.vigil.style,4);
  const old={seals:s.civic.seals,wins:s.vigil.wins[2][2]};
  assert(W.start(g,2,3));
  play(g,{plan:"lamps",validate:true,deliberate:.283});
  assert.equal(g.result,"victory");
  assert.equal(g.vigil.granted.mark,0);
  assert.equal(s.vigil.wins[2][2],old.wins+1);
  assert(!g.vigil.granted.first);
  assert.equal(s.civic.seals,old.seals+Number(g.vigil.granted.crown));
  assert.equal(J.similar(s.fights,0),1);
  for(const bad of [null,[],[3,0,0,0,0,0],[0,1,3,0,0,0],[2,4,1,1,0,0],[2,-1,0,0,0,1],[2,0,0,0,4,0]]){
    const q=read(s);
    q.fights[0].night=bad;
    assert(!J.valid(q.fights));
  }
});
