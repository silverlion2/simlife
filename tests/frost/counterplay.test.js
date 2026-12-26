"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const F=require("../../js/frost/model"),T=require("../../js/frost/threat");
const I=require("../../js/frost/impact"),D=require("../../js/frost/fencing");
const P=require("../../js/frost/counterplay");
const M=require("../../js/frost/marionette"),W=require("../../js/frost/curfew");
const hot=i=>i===6?"F6Test":"Attack";
function scene(zone=0,major=true,rage=false){
  const events=[];
  const g=new F.World(F.initial(0),(kind,data)=>events.push({kind,data}),()=>.5);
  // Focus the combat fixture on a single attack from a newly spawned
  // opponent. Neither the player nor any equipment needs a boost.
  g.enter(0);g.enemies=[];g.zone=zone;g.wave=major?3:1;g.spawn();g.intro=0;
  const e=g.enemies[0];
  Object.assign(g.h,{x:0,z:major?1.8:1.061,angle:Math.PI,inv:0});
  Object.assign(e,{x:0,z:0,angle:0});
  g.enemies=[e];
  e.wind=major?T.challenge(g,e,rage):T.start(g,e);
  g.lock=e;
  return {g,e,events,read:(aim=null)=>P.read(g,e,()=>aim,hot)};
}
test("a live read never changes the actor, the sweep, or the save",()=>{
  for(const zone of [0,1,2])for(const major of [true,false]){
    const {g,e,read}=scene(zone,major);
    const snapshot=()=>structuredClone([g.s,g.h,g.art,e,g.tally]);
    const before=snapshot(),v=read();
    assert(v&&v.left>0&&v.fill>=0&&v.fill<=1);
    assert.deepEqual(v,read());
    assert.deepEqual(snapshot(),before);
    g.h.x+=8;
    assert.equal(read().tone,"clear");
    g.h.x-=8;
    assert.deepEqual(read(),v);
    assert.equal(read({x:0,z:10}).tone,"danger");
    assert.match(read({x:0,z:10}).text,/转身迎刃/);
    assert.deepEqual(snapshot(),before);
  }
});
test("a stationary contact predicted from each frame reaches the live blade, including enrage",()=>{
  let checked=0;
  for(const zone of [0,1,2])for(const major of [true,false])
    for(const angry of major?[true,false]:[false])
      for(const hz of [12,30,60,144,240]){
        const {g,e,read}=scene(zone,major,angry);
        let time=0;
        const eta=read().left;
        const remap=hot(6);
        let hint=false,strokes=0;
        while(e.wind){
          const cue=read();
          assert(cue);
          if(cue.tone==="counter"){
            assert(cue.left<=D.perfect-.025+1e-7);
            assert(cue.text.includes(remap));
            hint=true;
          }
          assert(cue.fill>=0&&cue.fill<=1&&cue.guard>=0&&cue.guard<=1);
          assert(Math.abs(time+cue.left-eta)<.001,"time to blade drift");
          const dt=Math.min(1/hz,e.wind.t);
          time+=dt;I.step(g,e,dt,true);
          strokes++;assert(strokes<600);
          checked++;
        }
        assert(hint);
        assert(Math.abs(time-eta)<1/hz+.001);
        assert(g.h.hp<g.attributes.hp);
      }
  assert(checked>1200);
});
test("the prompt follows actual input eligibility and never raises the guard itself",()=>{
  for(const zone of [0,1,2]){
    const {g,e,read}=scene(zone);
    const eta=read().left;
    I.step(g,e,eta-.099,true);
    assert.equal(read().tone,"counter");
    for(const [a,key]of [[g.art,"defense"],[g.art,"held"],[g.art,"released"],[g.h,"dash"]]){
      const prior=a[key];a[key]=1;
      assert.equal(read().tone,"danger");assert(!D.guard(g));
      a[key]=prior;
    }
    assert(!g.art.guard);
    assert(D.guard(g));
    assert.equal(read().tone,"held");
    g.intro=1;assert.equal(read(),null);g.intro=0;
    g.result="death";assert.equal(read(),null);
  }
});
test("the returning shear and falling lamps follow physical blade and drop phases",()=>{
  for(const move of [0,1,2]){
    const {g,read}=scene();
    Object.assign(g,{zone:8,enemies:[],lock:null,vigil:W.state(g.s,2,1)});
    Object.assign(g.h,{x:0,z:-1.179,angle:Math.PI});
    const e=M.spawn(g,27543),s=M.read(e);
    M.prepare(g,s,move);
    let marks=0;
    for(let i=0;i<200&&M.running(s);i++){
      const mark=P.read(g,e,()=>null,hot);
      if(mark){marks++;assert(Number.isFinite(mark.fill));assert(mark.left>=0);}
      if(move===0){
        const target=M.parry(g,s.action);
        if(target&&!s.action.frayed)assert.equal(mark.left,target.until);
      }
      M.step(g,e,.01);
    }
    assert(marks>0);
    assert.notEqual(read()?.text,"NaN");
  }
});
