"use strict";
// Sample the production joints, knots and hazard uniforms in Node. Textures
// are not submitted to a GPU here. The PC test compiles the same shaders
// and drives the shipped DOM with real mouse and keyboard inputs.
const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const C=require("../../js/frost/canto");
const ctx=vm.createContext({
  AbortController, FrostCanto:C,
  FrostArmor:require("../../js/frost/armor"),
  FrostLoadpath:require("../../js/frost/loadpath"),
  FrostPhysics:require("../../js/frost/physics"),
  document:{createElement:()=>({getContext:()=>({
    fillRect(){},createRadialGradient:()=>({addColorStop(){}})
  })})}
});
for(const source of [
  "vendor/three-180.min",
  ...["daylight","art","contours","smith","plates","bindings","rorqual","skywhale",
      "shackles","polar","unchained"].map(n=>"js/frost/"+n)
]){
  const file=path.resolve(__dirname,"../..",source+".js");
  vm.runInContext(fs.readFileSync(file,"utf8"),ctx,{filename:file});
}
const A=vm.runInContext("Art",ctx), T=A.T;
const finite=a=>Array.from(a).every(Number.isFinite);
const eps=1e-6;
const mock=()=>{
  const g={wave:1,time:0,rank:1,enemies:[],finale:C.begin(),h:{x:0,z:4,mp:0},s:{saga:{}},emit(){},hurt(){},tally:{taken:0},art:{parried:0},parries:0};
  C.spawn(g);
  return g;
};
test("all whale vertices have finite unit weights on the real skeleton and each band drops independently",()=>{
  for(const fine of [false,true]){
    const whale=A.skywhale(fine);
    const body=whale.children.find(part=>part.isSkinnedMesh);
    assert(body);
    const {position,normal,skinWeight,skinIndex}=body.geometry.attributes;
    assert(finite(position.array)&&finite(normal.array)&&finite(skinWeight.array));
    for(let i=0;i<skinIndex.count;i++){
      let sum=0;
      for(let k=0;k<4;k++) {
        const j=4*i+k, v=skinWeight.array[j];
        assert(skinIndex.array[j]<body.skeleton.bones.length);
        assert(v>=0&&v<=1);
        sum+=v;
      }
      assert(Math.abs(sum-1)<eps);
    }
    assert(whale.userData.ties.length===3);
    const a=new T.Vector3(), b=new T.Vector3();
    const moving=[];
    for(let i=0;i<48;i++){
      const time=i/10;
      whale.userData.pose({active:0,bank:.25,strain:.43},time);
      whale.updateMatrixWorld(true);
      moving.push(body.skeleton.bones[11].getWorldPosition(a).y);
      for(const tie of whale.userData.ties)assert(finite(tie.getWorldPosition(b).toArray()));
    }
    assert(Math.max(...moving)-Math.min(...moving)>.25);
    for(let j=0;j<3;j++){
      whale.userData.pose({release:[0,1,2].map(k=>+(j===k))},3.681);
      for(const [k,tie] of whale.userData.ties.entries())assert.equal(tie.parent.visible,k!==j);
    }
    let freed=0;
    const dispose=body.skeleton.dispose.bind(body.skeleton);
    body.skeleton.dispose=()=>{freed++;dispose();};
    A.release(whale);
    assert.equal(freed,1);
  }
});
test("three distinct metal housings open, respond to a local hit and lose only the struck plates",()=>{
  const counts=[];
  for(let phase=0;phase<3;phase++){
    const g=mock();
    g.wave=phase+1;
    g.enemies=[];
    C.spawn(g);
    const foe=g.enemies[0],o=A.contours.actor(()=>A.bindings.make(foe));
    const d=o.userData, part=d.plates.get(-1).node,other=d.plates.get(1).node;
    g.time=1.06;
    d.pose(foe,1.21,g);
    const center=new T.Vector3(),hook=d.hook.getWorldPosition(new T.Vector3());
    assert(Math.abs(hook.x-foe.x)<.011);
    const first=part.getWorldPosition(center).x;
    g.finale.window=3;
    d.pose(foe,1.388,g);
    assert(part.getWorldPosition(center).x<first-.112);
    const live=o.children.find(m=>m.isMesh&&m.geometry.attributes.finish);
    counts.push(live.geometry.index.count);
    assert(finite(live.geometry.attributes.position.array));
    foe.flash=.116;
    foe.reaction={life:.1,span:.16,hit:{force:.731,angle:1.562}};
    // Sample the full oscillation, including its zero crossings and rest.
    let peak=0;
    for(let step=0;step<=12;step++){
      foe.flash=.116*(1-step/12);
      foe.reaction.life=.16*(1-step/12);
      d.pose(foe,1.445+step/75,g);
      peak=Math.max(peak,d.hook.getWorldPosition(center).distanceTo(hook));
    }
    assert(peak>.08);
    assert(d.hook.getWorldPosition(center).distanceTo(hook)<eps);
    assert.equal(o.position.x,foe.x);
    assert.equal(o.position.z,foe.z);
    foe.firstBreak=-1;
    for(let j=1;j<=3;j++){
      foe.dents=j;
      d.pose(foe,1.44+.08*j,g);
      assert(!part.visible);
      assert.equal(other.visible,j<2);
      assert.equal(d.plates.get(0).node.visible,j<3);
    }
    d.pose({...foe,hp:0,fall:.73},2.27);
    assert(finite(live.geometry.attributes.position.array));
    A.release(o);
  }
  assert.equal(new Set(counts).size,3);
});
test("each articulated stay follows its own endpoint until shear and the severed chain falls away",()=>{
  const game=mock(),[e]=game.enemies, c=game.finale;
  const view={game,scene:new T.Scene(),units:new Map(),pulse(){},sparks(){},t:0};
  const iron=A.bindings.make(e);
  view.units.set(e,iron);
  view.scene.add(iron);
  const song=A.unchained.create(view);
  const point=new T.Vector3();
  for(let i=0;i<28;i++){
    const t=1+i*.039;
    game.time=view.t=t;
    iron.userData.pose(e,t,game);
    song.draw(t);
    const [a]=song.strands;
    assert(a.knots[0].distanceTo(iron.userData.hook.getWorldPosition(point))<eps);
    for(const [k,d] of song.strands.entries()){
      assert(d.knots.at(-1).distanceTo(song.whale.userData.ties[k].getWorldPosition(point))<eps);
      assert(finite(d.inst.instanceMatrix.array));
    }
  }
  const start=view.t;
  song.event("sever",{x:e.x,z:e.z,phase:0});
  game.enemies.length=0;
  c.broken=1;
  for(let i=1;i<=72;i++){
    song.draw(start+i/36);
    for(const arm of song.strands)assert(finite(arm.inst.instanceMatrix.array));
  }
  assert.deepEqual(Array.from(song.strands,a=>a.inst.visible),[false,true,true]);
  assert(!song.whale.userData.ties[0].parent.visible);
  assert(song.whale.userData.ties[1].parent.visible);
  A.release(view.scene);
});
test("the four animated floor warnings share aim, windup, radius and travel with combat and dispose on expiry",()=>{
  const parent=new T.Group(), fields=A.polarFields.fields(parent);
  const g=mock(), c=g.finale, e=g.enemies[0];
  const seen=new Set();
  g.rank=3;
  for(let i=0;i<780;i++){
    C.step(g,.023);
    g.time+=.023;
    fields(g.time,c,e);
    const active=c.attacks.filter(p=>p.age>=0);
    assert.equal(parent.children.length,active.length);
    // A delayed wave can be enqueued before a ring that becomes
    // visible first. Do not conflate creation and activation order.
    const visible=parent.children.map(o=>o.children[0].material.uniforms);
    for(const cast of active){
      const u=visible.find(u=>u.mode.value===cast.kind && u.age.value===cast.age);
      assert(u,"each active cast owns a live indicator");
      seen.add(cast.kind);
      assert.equal(u.mode.value,cast.kind);
      assert.equal(u.r.value,cast.r);
      assert.equal(u.aim.value,cast.aim);
      assert.equal(u.age.value,cast.age);
      assert.equal(u.wind.value,cast.wind);
      assert.equal(u.travel.value,C.position(cast));
      assert.equal(u.goal.value,+C.aimed(cast,e));
      assert.equal(u.heading.value.x,cast.dx);
      assert.equal(u.heading.value.y,cast.dz);
    }
  }
  assert.deepEqual([...seen].sort(),[0,1,2,3]);
  let disposed=0;
  for(const child of parent.children)child.children[0].geometry.addEventListener("dispose",()=>disposed++);
  const n=parent.children.length;
  assert(n>0);
  fields(g.time,c,null);
  assert.equal(parent.children.length,0);
  assert.equal(disposed,n);
});
