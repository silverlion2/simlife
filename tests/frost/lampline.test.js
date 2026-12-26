"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const A=require("../../js/frost/alleys"),L=require("../../js/frost/lampline");
const T=require("../../js/frost/firethief"),W=require("../../js/frost/curfew");
const D=require("../../js/frost/nightfall"),B=require("../../js/frost/fencing");
const P=require("./homecoming"),Harbor=require("./nightwatch");
const F=require("../../js/frost/model");
const p=(x,z)=>({x,z});
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+" vs "+b);
const seed=Harbor.opening().s;
function fresh(){
  const g=P.run(3,structuredClone(seed));
  assert(W.start(g,0));
  return g;
}
function actor(x,z){
  return {x,z,hp:5000,max:5000,kind:0,cool:0,tutor:0,flash:0,swing:0,angle:0,stun:0,walk:0,turn:0};
}
function service(){
  const g=fresh(),v=g.vigil;
  Object.assign(g.h,p(-2.79,9.17));
  const source=v.lamps[0];
  assert(L.tie(g,source));
  g.h.x=2.31;
  g.h.z=9.2;
  const e=actor(0,9.2);
  g.enemies=[e];
  return {g,v,h:g.h,source,e};
}
test("the rope sweeps a crossing enemy as well as a running knight between ticks",()=>{
  const map=A.make([]);
  const origin={...p(0,0),maxLength:10.4};
  assert(L.swept(map,origin,p(6,0),p(6,0),p(4,-3),p(4,3),.41));
  assert(L.swept(map,origin,p(4,-4),p(4,4),p(3,0),p(3,0),.33));
  assert(L.swept(map,origin,p(4,-3),p(6,4),p(3,2),p(3,-3),.41));
  for(const [a,b,e]of [
    [p(7,2),p(7,4),p(4,.3)],
    [p(7,0),p(7,3),p(-1,0)],
    [p(1,0),p(.02,0),p(.5,0)],
    [p(3,0),p(3,0),p(4,0)],
    [p(11,0),p(11,3),p(3,0)]
  ])assert.equal(L.swept(map,origin,a,b,e,e,.4),null);
  const wall=A.make([{site:0,type:0}]);
  const lamp={...p(-3.42,-5.8),maxLength:14};
  const target=p(-11.83,-5.8),foot=p(-13.5,-5.8);
  assert(L.swept(map,lamp,foot,foot,target,target,.7));
  assert.equal(L.swept(wall,lamp,foot,foot,target,target,.7),null);
});
test("holding still cannot farm contact, shopping for another lamp cannot reset the first",()=>{
  const {g,h,e,v,source}=service();
  L.step(g,.025);
  assert(e.hp<e.max);
  const amount=e.hp;
  assert.equal(v.swept,1);
  for(let i=0;i<90;i++)L.step(g,.025),g.time+=.025;
  assert.equal(e.hp,amount);
  assert.equal(v.swept,1);
  h.z-=.35;L.step(g,.025);
  assert(e.hp<amount);
  assert.equal(v.swept,2);
  assert(!L.tie(g,source));
  assert(L.tie(g,v.lamps[1]));
  assert.equal(source.cooldown,source.reload);
  assert(!L.available(v,source));
  g.h.x=source.x+.44;
  assert(!L.tie(g,source));
  L.step(g,source.reload+.01);
  assert(L.tie(g,source));
  g.h.z=-6;
  L.step(g,.03);
  assert(v.tie.blocked>0);
  L.step(g,.1);
  assert(!v.tie);
});
test("the live 2D route primes one assist per line, preserving its own loot and cap",()=>{
  const {g,v,h}=service();
  assert.equal(v.stores,0);
  const before=g.s.laps;
  g.advance(g.s.time+Math.ceil(g.period*5600));
  assert(g.s.laps-before>=5);
  const stock=g.s.stock.slice();
  L.step(g,.025);
  assert.deepEqual(g.s.stock,stock);
  assert.equal(v.stores,2);
  assert.equal(v.calls,1);
  assert.equal(v.support.id,v.crew[0].id);
  g.time+=1.5;h.z+=.172;
  L.step(g,.025);
  assert.equal(v.swept,2);
  assert.equal(v.stores,2);
  assert.equal(v.calls,1);
  g.home();
  assert(W.start(g,0));
  L.refresh(g);
  assert.equal(g.vigil.stores,0);
});
test("walking and attacks stay on the correct side of the actual town footprint",()=>{
  const g=fresh(),m=g.vigil.map,h=g.h;
  Object.assign(h,p(-3.76,-5.8));
  const e=actor(-12.5,-5.8);
  g.enemies=[e];
  assert(!g.clearSight(h,e));
  g.hit(e,190,"arrow");
  g.hit(e,440,"blade");
  g.hit(e,170,"beastFire");
  assert.equal(e.hp,e.max);
  g.fire(e,Math.PI/2,221);
  g.step(.052);
  assert.equal(g.shots.length,0);
  assert.equal(h.hp,g.attributes.hp);
  g.direction(-1,0);g.use(4);
  for(let i=0;i<12;i++)g.step(.026);
  assert(A.open(m,h.x,h.z));
  assert(h.x>m.walls[0].maxX);
  g.direction(0,0);
  g.enemies=[];
  W.click(g,p(-12.3,-6));
  assert(g.vigil.path.length);
  for(let i=0;i<360&&g.target;i++){
    g.step(.031);
    assert(A.open(m,h.x,h.z));
  }
  assert(F.distance(h,p(-12.3,-6))<.3);
  W.click(g,p(3,-6));
  assert(g.vigil.path.length);
  g.direction(0,1);
  assert(!g.target);
  assert.equal(g.vigil.path.length,0);
});
function flare(rank=2){
  const g=fresh(),v=g.vigil;
  // Isolated flight; full progression and entitlement are tested separately.
  Object.assign(g.h,p(.08,2));
  v.source=actor(0,-1);g.enemies=[v.source];
  v.rank=g.rank=rank;v.phase="boss";
  assert(T.launch(g));
  return {g,v,h:g.h,f:v.embers.flare};
}
test("reverse fire commits to one landing and lets the player leave it",()=>{
  const {g,v,h,f}=flare();
  const life=h.hp;
  const target={x:h.x,z:h.z};
  T.step(g,f.delay*.91,target);
  assert.equal(f.fraction,0);
  assert.deepEqual(f.land,target);
  Object.assign(h,p(-3.46,-2.63));
  T.step(g,f.delay*.09,target);
  T.step(g,f.duration+.01,h);
  assert.equal(v.embers.flare,null);
  assert.equal(v.embers.misses,1);
  assert.equal(h.hp,life);
  const other=flare();
  T.step(other.g,2.7,other.h);
  assert(other.h.hp<life);
  assert(!other.v.embers.flare);
  const lost=other.h.hp;
  T.step(other.g,.38,other.h);
  assert.equal(other.h.hp,lost);
  near(T.when(p(0,0),p(10,0),p(10,0),p(0,0),1),.45);
  assert.equal(T.when(p(0,0),p(10,0),p(10,1.8),p(0,1.8),1),null);
});
test("a forward guard returns a flare, a reversed guard fails, a taut line intercepts before the body",()=>{
  for(const facing of [true,false]){
    const {g,h,v,f}=flare(3),life=h.hp;
    T.step(g,f.delay+.73*f.duration,h);
    assert(B.guard(g,facing?f.origin:p(h.x*2-f.origin.x,h.z*2-f.origin.z)));
    T.step(g,f.duration*.302,h);
    assert.equal(v.embers.repels,Number(facing));
    assert.equal(h.hp===life,facing);
    assert.equal(v.embers.flare,null);
    if(facing)assert(v.source.hp<v.source.max);
  }
  const {g,v,h,f}=flare();
  const here={x:h.x,z:h.z};
  Object.assign(h,f.origin);
  assert(L.tie(g,v.lamps[f.i]));
  Object.assign(h,here);
  const life=h.hp;
  for(let i=0;i<159&&v.embers.flare;i++)T.step(g,.029,h);
  assert.equal(v.embers.repels,1);
  assert.equal(h.hp,life);
  assert.equal(v.embers.flare,null);
  assert(v.source.hp<v.source.max);
});
test("a failed or prematurely finished watch never grants a chapter, an honor or a town payment",()=>{
  const g=fresh(),s=g.s;
  const before=structuredClone([s.vigil,s.stock,s.buildings,s.civic.seals,s.wins]);
  g.finish(true);
  assert(!g.result);
  assert(!W.use(g));
  assert(!g.enter(8));
  assert(!D.select(g,1));
  g.finish(false);
  assert.equal(g.result,"defeat");
  assert.deepEqual([s.vigil,s.stock,s.buildings,s.civic.seals,s.wins],before);
  assert.equal(s.fights[0].mode,8);
  assert.deepEqual(s.fights[0].night,[0,0,0,0,0,0]);
  g.finish(true);
  assert(!D.settle(g));
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  g.home();
  assert(!g.vigil);
});
